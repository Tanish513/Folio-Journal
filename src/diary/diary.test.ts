import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createDiaryVault,
  decryptForOwner,
  decryptInteractionContent,
  decryptSharedCopy,
  encryptForOwner,
  encryptInteractionContent,
  encryptSharedCopy,
  unlockDiaryVaultWithPassphrase,
  unlockDiaryVaultWithRecoveryKey,
} from './crypto';
import {
  computeImageResizeDimensions,
  filterDiaryEntries,
  findOnThisDayEntries,
  formatDurationMmSs,
  getEntryFirstLine,
  groupDiaryEntriesByMonth,
} from './browse';
import { buildPrintableDiaryHtml, exportDiaryToZipBytes } from './export';
import { DIARY_PROMPTS, pickRandomDiaryPrompt } from './prompts';
import { DIARY_LIMITS, type DecryptedDiaryEntry, type DiaryEntryPayload } from './types';

test('DIARY_PROMPTS contains ~50 unique hand-written prompts and pickRandomDiaryPrompt avoids repeats', () => {
  assert.ok(DIARY_PROMPTS.length >= 50);
  const unique = new Set(DIARY_PROMPTS);
  assert.equal(unique.size, DIARY_PROMPTS.length);
  const first = DIARY_PROMPTS[0];
  const next = pickRandomDiaryPrompt(first);
  assert.notEqual(next, first);
});

test('Diary vault E2EE: 600k PBKDF2 setup, passphrase unlock, recovery key unlock & reset', async () => {
  const { vault, session, recoveryKey } = await createDiaryVault({
    uid: 'alice-uid',
    displayName: 'Alice',
    passphrase: 'autumn-pages-passphrase',
  });

  assert.ok(vault.passphraseIterations >= DIARY_LIMITS.PBKDF2_ITERATIONS);
  assert.equal(vault.passphraseIterations, 600_000);
  assert.match(recoveryKey, /^[0-9A-Z]{4}(-[0-9A-Z]{4}){7}$/);
  assert.equal(JSON.stringify(vault).includes('autumn-pages-passphrase'), false);

  // Unlock with correct passphrase
  const unlocked = await unlockDiaryVaultWithPassphrase(vault, 'autumn-pages-passphrase');
  assert.equal(unlocked.publicKeySpki, session.publicKeySpki);

  // Reject wrong passphrase
  await assert.rejects(
    () => unlockDiaryVaultWithPassphrase(vault, 'wrong-passphrase'),
    /Incorrect diary passphrase/
  );

  // Unlock with recovery key & re-wrap with a new passphrase
  const recovered = await unlockDiaryVaultWithRecoveryKey(
    vault,
    recoveryKey,
    'winter-pages-new-pass'
  );
  assert.ok(recovered.updatedVault);
  const unlockedWithNew = await unlockDiaryVaultWithPassphrase(
    recovered.updatedVault,
    'winter-pages-new-pass'
  );
  assert.equal(unlockedWithNew.inviteCode, vault.inviteCode);
});

test('Per-entry AES-GCM encryption, selective block RSA-OAEP sharing, and encrypted interactions', async () => {
  const alice = await createDiaryVault({
    uid: 'alice-uid',
    displayName: 'Alice',
    passphrase: 'alice-strong-passphrase',
  });
  const bob = await createDiaryVault({
    uid: 'bob-uid',
    displayName: 'Bob',
    passphrase: 'bob-strong-passphrase',
  });
  const carol = await createDiaryVault({
    uid: 'carol-uid',
    displayName: 'Carol',
    passphrase: 'carol-strong-passphrase',
  });

  const fullPayload: DiaryEntryPayload = {
    title: 'Late train north',
    date: '2026-12-10',
    createdTimeIso: '2026-12-10T21:15:00.000Z',
    blocks: [
      { id: 'b1', type: 'text', content: 'Public paragraph for friends.' },
      { id: 'b2', type: 'text', content: 'Strictly private secret reflection.' },
    ],
  };

  // Owner encrypts full entry
  const ownerEnc = await encryptForOwner(fullPayload, alice.session.dmk);
  assert.equal(ownerEnc.ownerCiphertext.includes('Strictly private'), false);

  const ownerDec = await decryptForOwner(
    ownerEnc.ownerCiphertext,
    ownerEnc.ownerIv,
    ownerEnc.ownerWrappedKey,
    alice.session.dmk
  );
  assert.equal(ownerDec.blocks.length, 2);
  assert.equal(ownerDec.blocks[1].type === 'text' ? ownerDec.blocks[1].content : '', 'Strictly private secret reflection.');

  // Share ONLY block b1 with Bob
  const sharedPayload: DiaryEntryPayload = {
    ...fullPayload,
    blocks: [fullPayload.blocks[0]],
  };
  const sharedEnc = await encryptSharedCopy({
    payload: sharedPayload,
    ownerUid: 'alice-uid',
    ownerPublicKeySpki: alice.vault.publicKeySpki,
    recipients: [{ uid: 'bob-uid', publicKeySpki: bob.vault.publicKeySpki }],
  });

  assert.ok(sharedEnc.recipientWrappedKeys['bob-uid']);
  assert.equal(sharedEnc.recipientWrappedKeys['carol-uid'], undefined);

  // Bob decrypts shared copy -> sees ONLY block b1, never block b2
  const bobView = await decryptSharedCopy(
    sharedEnc.sharedCiphertext,
    sharedEnc.sharedIv,
    sharedEnc.recipientWrappedKeys['bob-uid'],
    bob.session.privateKey
  );
  assert.equal(bobView.payload.blocks.length, 1);
  assert.equal(
    bobView.payload.blocks[0].type === 'text' ? bobView.payload.blocks[0].content : '',
    'Public paragraph for friends.'
  );

  // Carol cannot decrypt Bob's wrapped key with Carol's private key
  await assert.rejects(() =>
    decryptSharedCopy(
      sharedEnc.sharedCiphertext,
      sharedEnc.sharedIv,
      sharedEnc.recipientWrappedKeys['bob-uid'],
      carol.session.privateKey
    )
  );

  // Bob leaves an encrypted reply using the shared entry key; Alice decrypts it
  const encReply = await encryptInteractionContent(
    { text: 'Sounds peaceful!' },
    bobView.shareKeyBase64
  );
  assert.equal(encReply.ciphertext.includes('peaceful'), false);
  const aliceShareView = await decryptSharedCopy(
    sharedEnc.sharedCiphertext,
    sharedEnc.sharedIv,
    sharedEnc.recipientWrappedKeys['alice-uid'],
    alice.session.privateKey
  );
  const decReply = await decryptInteractionContent(
    encReply.ciphertext,
    encReply.iv,
    aliceShareView.shareKeyBase64
  );
  assert.equal(decReply.text, 'Sounds peaceful!');
});

test('Diary client-side browsing: filters, search, month grouping, On-This-Day, and resize math', () => {
  const base = (overrides: Partial<DecryptedDiaryEntry>): DecryptedDiaryEntry => ({
    id: 'e1',
    ownerUid: 'me',
    ownerName: 'Me',
    isOwn: true,
    date: '2026-12-10',
    title: 'Winter Walk',
    createdTimeIso: '2026-12-10T10:00:00Z',
    blocks: [{ id: 't1', type: 'text', content: '## Morning\nCrisp **frost** on the river.' }],
    visibility: 'private',
    shareScope: 'none',
    sharedBlockIds: [],
    recipientUids: [],
    recipientNames: [],
    hasPhotos: false,
    hasVoice: false,
    hasSketches: false,
    createdAtMs: 1000,
    updatedAtMs: 1000,
    reactions: [],
    replies: [],
    ...overrides,
  });

  const list = [
    base({ id: 'e1', date: '2026-12-10', title: 'Private note', visibility: 'private' }),
    base({
      id: 'e2',
      date: '2026-11-10',
      title: 'Shared photo essay',
      visibility: 'specific',
      hasPhotos: true,
    }),
    base({
      id: 'e3',
      date: '2025-12-10',
      ownerUid: 'maya',
      ownerName: 'Maya Lin',
      isOwn: false,
      title: 'Letter from Kyoto',
      visibility: 'circle',
      hasSketches: true,
    }),
  ];

  assert.equal(getEntryFirstLine(list[0].blocks), 'Morning');
  assert.equal(filterDiaryEntries(list, 'private', '').length, 1);
  assert.equal(filterDiaryEntries(list, 'shared-by-me', '').length, 1);
  assert.equal(filterDiaryEntries(list, 'shared-with-me', '').length, 1);
  assert.equal(filterDiaryEntries(list, 'has-photos', '').length, 1);
  assert.equal(filterDiaryEntries(list, 'has-sketches', '').length, 1);
  assert.equal(filterDiaryEntries(list, 'all', 'kyoto').length, 1);

  const grouped = groupDiaryEntriesByMonth(list);
  assert.equal(grouped.length, 3);
  assert.equal(grouped[0].monthKey, '2026-12');

  const onThisDay = findOnThisDayEntries(list, '2026-12-10');
  assert.equal(onThisDay.length, 2);
  assert.equal(onThisDay[0].relationLabel, '1 month ago');
  assert.equal(onThisDay[1].relationLabel, '1 year ago');

  assert.deepEqual(computeImageResizeDimensions(3200, 1600, 1600), { width: 1600, height: 800 });
  assert.deepEqual(computeImageResizeDimensions(800, 600, 1600), { width: 800, height: 600 });
  assert.equal(formatDurationMmSs(125), '2:05');
});

test('Diary export builds valid ZIP archive with Markdown + media and escapes HTML in printable PDF', () => {
  const png1x1 =
    'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
  const entry: DecryptedDiaryEntry = {
    id: 'exp1',
    ownerUid: 'me',
    ownerName: 'Me',
    isOwn: true,
    date: '2026-12-10',
    title: 'Sketch & <script>alert(1)</script>',
    createdTimeIso: '2026-12-10T10:00:00Z',
    blocks: [
      { id: 't1', type: 'text', content: 'Hello **world**' },
      { id: 's1', type: 'sketch', dataUrl: png1x1, width: 1, height: 1, caption: 'Tiny doodle' },
    ],
    visibility: 'private',
    shareScope: 'none',
    sharedBlockIds: [],
    recipientUids: [],
    recipientNames: [],
    hasPhotos: false,
    hasVoice: false,
    hasSketches: true,
    createdAtMs: 1000,
    updatedAtMs: 1000,
    reactions: [],
    replies: [],
  };

  const zip = exportDiaryToZipBytes([entry]);
  // ZIP local file header magic bytes: PK\x03\x04
  assert.equal(zip[0], 0x50);
  assert.equal(zip[1], 0x4b);
  assert.equal(zip[2], 0x03);
  assert.equal(zip[3], 0x04);
  const zipText = new TextDecoder().decode(zip);
  assert.ok(zipText.includes('README.txt'));
  assert.ok(zipText.includes('entries/2026-12-10-'));
  assert.ok(zipText.includes('media/exp1-sketch-1.png'));

  const html = buildPrintableDiaryHtml([entry]);
  assert.equal(html.includes('<script>alert(1)</script>'), false);
  assert.ok(html.includes('&lt;script&gt;alert(1)&lt;/script&gt;'));
  assert.ok(html.includes('<strong>world</strong>'));
});
