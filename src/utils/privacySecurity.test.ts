import test from 'node:test';
import assert from 'node:assert/strict';
import type { JournalEntry } from '../types/journal';
import {
  computeLockoutMs,
  decryptJournalBackup,
  DEFAULT_PRIVACY_SETTINGS,
  encryptJournalBackup,
  hashPasscode,
  loadLockCredential,
  loadPrivacySettings,
  saveLockCredential,
  savePrivacySettings,
  validatePasscodeStrength,
  verifyPasscode,
} from './privacySecurity';

const SAMPLE_ENTRIES: JournalEntry[] = [
  {
    date: '2026-12-10',
    title: 'Quiet evening reflection',
    body: 'Wrote two pages before sleep.',
    highlight: 'Warm tea and silence.',
    prompt: 'What slowed you down today?',
    mood: 5,
    energy: 4,
    sleepHours: 8,
    completedHabits: ['Reading', 'Deep Work'],
    tags: ['calm', 'evening'],
    isMilestone: true,
  },
];

test('validatePasscodeStrength enforces minimum and maximum lengths', () => {
  assert.equal(validatePasscodeStrength('123').valid, false);
  assert.equal(validatePasscodeStrength('1234').valid, true);
  assert.equal(validatePasscodeStrength('a'.repeat(65)).valid, false);
});

test('hashPasscode and verifyPasscode use salted PBKDF2-SHA256 and reject wrong inputs', async () => {
  const cred1 = await hashPasscode('folio-secret-42');
  const cred2 = await hashPasscode('folio-secret-42');

  assert.equal(cred1.algorithm, 'PBKDF2-SHA256');
  assert.notEqual(cred1.saltBase64, cred2.saltBase64);
  assert.notEqual(cred1.hashBase64, cred2.hashBase64);

  assert.equal(await verifyPasscode('folio-secret-42', cred1), true);
  assert.equal(await verifyPasscode('wrong-passcode', cred1), false);
  assert.equal(await verifyPasscode('', cred1), false);
});

test('computeLockoutMs applies exponential backoff after 3 failed attempts', () => {
  assert.equal(computeLockoutMs(0), 0);
  assert.equal(computeLockoutMs(2), 0);
  assert.equal(computeLockoutMs(3), 5000);
  assert.equal(computeLockoutMs(4), 10000);
  assert.equal(computeLockoutMs(5), 20000);
  assert.equal(computeLockoutMs(12), 160000); // capped
});

test('encryptJournalBackup and decryptJournalBackup round-trip entries and habits safely', async () => {
  const backup = await encryptJournalBackup(SAMPLE_ENTRIES, ['Reading', 'Deep Work'], 'vault-key-99');
  assert.equal(backup.format, 'folio-encrypted-backup');
  assert.equal(backup.algorithm, 'AES-256-GCM');
  assert.equal(backup.entryCount, 1);

  const rawJson = JSON.stringify(backup);
  // Plaintext diary content must never appear in ciphertext JSON
  assert.equal(rawJson.includes('Quiet evening reflection'), false);
  assert.equal(rawJson.includes('Warm tea'), false);

  const restored = await decryptJournalBackup(rawJson, 'vault-key-99');
  assert.equal(restored.entries.length, 1);
  assert.equal(restored.entries[0].title, 'Quiet evening reflection');
  assert.equal(restored.entries[0].mood, 5);
  assert.deepEqual(restored.habits, ['Reading', 'Deep Work']);
});

test('decryptJournalBackup rejects wrong passphrase, tampered ciphertext, and invalid JSON', async () => {
  const backup = await encryptJournalBackup(SAMPLE_ENTRIES, ['Reading'], 'correct-passphrase');
  const rawJson = JSON.stringify(backup);

  await assert.rejects(
    () => decryptJournalBackup(rawJson, 'wrong-passphrase'),
    /Incorrect passphrase/
  );

  // Tamper with ciphertext
  const tampered = {
    ...backup,
    ciphertextBase64: `${backup.ciphertextBase64.slice(0, -4)}AAAA`,
  };
  await assert.rejects(
    () => decryptJournalBackup(JSON.stringify(tampered), 'correct-passphrase'),
    /Incorrect passphrase or tampered/
  );

  await assert.rejects(
    () => decryptJournalBackup('not-json', 'correct-passphrase'),
    /not a valid JSON/
  );
});

test('privacy settings and lock credential persist and fall back safely on storage errors', async () => {
  const map = new Map<string, string>();
  const mockStorage = {
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => {
      map.set(k, v);
    },
    removeItem: (k: string) => {
      map.delete(k);
    },
  };

  assert.deepEqual(loadPrivacySettings(mockStorage), DEFAULT_PRIVACY_SETTINGS);

  savePrivacySettings(
    {
      discreetMode: true,
      autoLockMinutes: 2,
      lockOnTabHide: true,
      clearLocalOnSignOut: true,
    },
    mockStorage
  );

  assert.deepEqual(loadPrivacySettings(mockStorage), {
    discreetMode: true,
    autoLockMinutes: 2,
    lockOnTabHide: true,
    clearLocalOnSignOut: true,
  });

  const cred = await hashPasscode('9876');
  saveLockCredential(cred, mockStorage);
  assert.equal(loadLockCredential(mockStorage)?.hashBase64, cred.hashBase64);
  saveLockCredential(null, mockStorage);
  assert.equal(loadLockCredential(mockStorage), null);

  const brokenStorage = {
    getItem: () => {
      throw new Error('Blocked');
    },
  };
  assert.deepEqual(loadPrivacySettings(brokenStorage), DEFAULT_PRIVACY_SETTINGS);
  assert.equal(loadLockCredential(brokenStorage), null);
});
