import test from 'node:test';
import assert from 'node:assert/strict';
import { generateAesKey } from '../diary/crypto';
import type { JournalEntry } from '../types/journal';
import {
  decryptJournalEntriesFromLocalVault,
  decryptJournalEntryPayload,
  encryptJournalEntriesForLocalVault,
  encryptJournalEntryPayload,
  isEncryptedJournalDoc,
  JOURNAL_ENC_VERSION,
} from './journalCrypto';

const SAMPLE_ENTRY: JournalEntry = {
  date: '2026-05-14',
  title: 'Ship zero-knowledge journal encryption',
  body: 'Private work reflection that must never appear in plaintext.',
  highlight: 'All subtasks and markdown notes encrypted cleanly.',
  prompt: '',
  mood: 5,
  energy: 4,
  sleepHours: 7.5,
  completedHabits: ['Deep Work', 'Reading'],
  tags: ['security', 'engineering'],
  logs: [
    {
      id: 'log-1',
      time: '09:45',
      note: 'Finished AES-GCM AAD verification.',
      mood: 5,
      energy: 4,
    },
  ],
  tasks: [
    {
      id: 'task-1',
      text: 'Audit Firestore rules for encrypted envelopes',
      done: false,
      priority: 'high',
      category: 'Work',
      subtasks: [
        { id: 'sub-1', text: 'Verify ciphertext size bounds', done: true },
        { id: 'sub-2', text: 'Block encrypted-to-plaintext downgrade', done: false },
      ],
      notes: '## Key checks\n- **AAD** binds `uid` and `date`\n- Zero plaintext keys stored',
    },
  ],
  isMilestone: true,
  createdAtMs: 1715670000000,
  updatedAtMs: 1715673600000,
};

test('encryptJournalEntryPayload and decryptJournalEntryPayload round-trip full entry including subtasks & markdown notes', async () => {
  const dmk = await generateAesKey();
  const uid = 'user_abc123';

  const envelope = await encryptJournalEntryPayload(SAMPLE_ENTRY, uid, dmk);
  assert.equal(envelope.encrypted, true);
  assert.equal(envelope.encVersion, JOURNAL_ENC_VERSION);
  assert.ok(envelope.ciphertext.length >= 16);
  assert.ok(envelope.iv.length >= 8);

  // Ciphertext opacity: zero plaintext strings leak into serialized envelope
  const rawEnvelopeJson = JSON.stringify(envelope);
  assert.equal(rawEnvelopeJson.includes('zero-knowledge'), false);
  assert.equal(rawEnvelopeJson.includes('Audit Firestore'), false);
  assert.equal(rawEnvelopeJson.includes('Block encrypted-to-plaintext'), false);
  assert.equal(rawEnvelopeJson.includes('Private work reflection'), false);
  assert.equal(rawEnvelopeJson.includes('Deep Work'), false);

  const decrypted = await decryptJournalEntryPayload(envelope, uid, SAMPLE_ENTRY.date, dmk, {
    createdAtMs: SAMPLE_ENTRY.createdAtMs,
    updatedAtMs: SAMPLE_ENTRY.updatedAtMs,
  });

  assert.equal(decrypted.date, SAMPLE_ENTRY.date);
  assert.equal(decrypted.title, SAMPLE_ENTRY.title);
  assert.equal(decrypted.body, SAMPLE_ENTRY.body);
  assert.equal(decrypted.highlight, SAMPLE_ENTRY.highlight);
  assert.equal(decrypted.mood, SAMPLE_ENTRY.mood);
  assert.equal(decrypted.energy, SAMPLE_ENTRY.energy);
  assert.equal(decrypted.sleepHours, SAMPLE_ENTRY.sleepHours);
  assert.deepEqual(decrypted.completedHabits, SAMPLE_ENTRY.completedHabits);
  assert.deepEqual(decrypted.tags, SAMPLE_ENTRY.tags);
  assert.equal(decrypted.isMilestone, true);
  assert.equal(decrypted.isEncrypted, true);
  assert.equal(decrypted.logs?.length, 1);
  assert.equal(decrypted.logs?.[0].note, 'Finished AES-GCM AAD verification.');
  assert.equal(decrypted.tasks?.length, 1);
  assert.equal(decrypted.tasks?.[0].priority, 'high');
  assert.equal(decrypted.tasks?.[0].subtasks?.length, 2);
  assert.equal(decrypted.tasks?.[0].subtasks?.[0].done, true);
  assert.equal(decrypted.tasks?.[0].notes, SAMPLE_ENTRY.tasks?.[0].notes);
});

test('repeated encryptions of the same entry produce distinct random IVs and ciphertexts', async () => {
  const dmk = await generateAesKey();
  const uid = 'user_abc123';

  const first = await encryptJournalEntryPayload(SAMPLE_ENTRY, uid, dmk);
  const second = await encryptJournalEntryPayload(SAMPLE_ENTRY, uid, dmk);

  assert.notEqual(first.iv, second.iv);
  assert.notEqual(first.ciphertext, second.ciphertext);
});

test('decryption rejects wrong key, wrong uid, wrong date (AAD mismatch), and tampered ciphertext', async () => {
  const dmk = await generateAesKey();
  const wrongKey = await generateAesKey();
  const uid = 'user_owner_1';

  const envelope = await encryptJournalEntryPayload(SAMPLE_ENTRY, uid, dmk);

  await assert.rejects(() =>
    decryptJournalEntryPayload(envelope, uid, SAMPLE_ENTRY.date, wrongKey)
  );
  await assert.rejects(() =>
    decryptJournalEntryPayload(envelope, 'user_other_2', SAMPLE_ENTRY.date, dmk)
  );
  await assert.rejects(() =>
    decryptJournalEntryPayload(envelope, uid, '2026-05-15', dmk)
  );

  // Flip a character in the middle of the base64 ciphertext
  const mid = Math.floor(envelope.ciphertext.length / 2);
  const flippedChar = envelope.ciphertext[mid] === 'A' ? 'B' : 'A';
  const tampered = {
    ...envelope,
    ciphertext:
      envelope.ciphertext.slice(0, mid) + flippedChar + envelope.ciphertext.slice(mid + 1),
  };
  await assert.rejects(() =>
    decryptJournalEntryPayload(tampered, uid, SAMPLE_ENTRY.date, dmk)
  );
});

test('isEncryptedJournalDoc distinguishes encrypted envelopes from legacy plaintext documents', () => {
  assert.equal(
    isEncryptedJournalDoc({
      uid: 'u1',
      date: '2026-05-14',
      encrypted: true,
      encVersion: 1,
      ciphertext: 'AAAAAAAAAAAAAAAAAAAAAA==',
      iv: 'BBBBBBBBBBBBBBBB',
    }),
    true
  );

  assert.equal(
    isEncryptedJournalDoc({
      uid: 'u1',
      date: '2026-05-14',
      title: 'Legacy plaintext entry',
      body: 'Readable',
    }),
    false
  );

  assert.equal(isEncryptedJournalDoc(null), false);
});

test('local vault batch helpers encrypt personal entries, skip sample entries, and round-trip cleanly', async () => {
  const dmk = await generateAesKey();
  const uid = 'local-diary-owner';

  const sampleIgnored: JournalEntry = {
    ...SAMPLE_ENTRY,
    date: '2026-05-10',
    title: 'Sample entry should not enter vault',
    isSample: true,
  };

  const records = await encryptJournalEntriesForLocalVault(
    [SAMPLE_ENTRY, sampleIgnored],
    uid,
    dmk
  );
  assert.equal(records.length, 1);
  assert.equal(records[0].date, SAMPLE_ENTRY.date);
  assert.equal(JSON.stringify(records).includes(SAMPLE_ENTRY.title), false);

  const hydrated = await decryptJournalEntriesFromLocalVault(records, uid, dmk);
  assert.equal(hydrated.failedCount, 0);
  assert.equal(hydrated.entries.length, 1);
  assert.equal(hydrated.entries[0].title, SAMPLE_ENTRY.title);
  assert.equal(hydrated.entries[0].isEncrypted, true);
});
