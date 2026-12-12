import { BLUEPRINT_LIMITS, type JournalEntry } from '../types/journal';
import { sanitizeEntry } from './analytics';
import { base64ToBytes, bytesToBase64, randomBytes } from '../diary/crypto';

export const JOURNAL_ENC_VERSION = 1 as const;
const JOURNAL_IV_BYTES = 12;

export const JOURNAL_E2EE_LIMITS = {
  CIPHERTEXT_MIN: 16,
  CIPHERTEXT_MAX: 900_000,
  IV_MIN: 8,
  IV_MAX: 64,
} as const;

export interface EncryptedJournalEnvelope {
  encrypted: true;
  encVersion: typeof JOURNAL_ENC_VERSION;
  ciphertext: string;
  iv: string;
}

export interface StoredLocalEncryptedJournalRecord extends EncryptedJournalEnvelope {
  date: string;
  createdAtMs: number;
  updatedAtMs: number;
}

function getCryptoApi(): Crypto {
  if (typeof globalThis.crypto !== 'undefined' && globalThis.crypto.subtle) {
    return globalThis.crypto;
  }
  throw new Error('Web Crypto API is unavailable in this browser.');
}

function buildJournalAad(uid: string, date: string): Uint8Array {
  return new TextEncoder().encode(`folio-journal:v${JOURNAL_ENC_VERSION}:${uid}:${date}`);
}

/**
 * Type guard identifying an encrypted JournalEntry document from Firestore or local vault storage.
 */
export function isEncryptedJournalDoc(
  data: Record<string, unknown> | null | undefined
): data is Record<string, unknown> & EncryptedJournalEnvelope {
  if (!data || typeof data !== 'object') return false;
  return (
    data.encrypted === true &&
    data.encVersion === JOURNAL_ENC_VERSION &&
    typeof data.ciphertext === 'string' &&
    data.ciphertext.length >= JOURNAL_E2EE_LIMITS.CIPHERTEXT_MIN &&
    typeof data.iv === 'string' &&
    data.iv.length >= JOURNAL_E2EE_LIMITS.IV_MIN
  );
}

/**
 * Encrypts a sanitized JournalEntry payload on-device with AES-256-GCM using the user's
 * unlocked Folio Vault Master Key (DMK). Additional Authenticated Data (AAD) binds the
 * ciphertext strictly to the owner UID and calendar date to prevent cross-date or cross-user replay.
 */
export async function encryptJournalEntryPayload(
  entry: JournalEntry,
  uid: string,
  dmk: CryptoKey
): Promise<EncryptedJournalEnvelope> {
  const clean = sanitizeEntry(entry);
  if (!BLUEPRINT_LIMITS.DATE_PATTERN.test(clean.date)) {
    throw new Error('Invalid journal entry date.');
  }

  const payload = {
    title: clean.title,
    body: clean.body,
    highlight: clean.highlight,
    prompt: clean.prompt,
    mood: clean.mood,
    energy: clean.energy,
    sleepHours: clean.sleepHours,
    completedHabits: clean.completedHabits,
    tags: clean.tags,
    logs: clean.logs ?? [],
    tasks: clean.tasks ?? [],
    isMilestone: clean.isMilestone,
  };

  const iv = randomBytes(JOURNAL_IV_BYTES);
  const aad = buildJournalAad(uid, clean.date);
  const plaintextBytes = new TextEncoder().encode(JSON.stringify(payload));

  const cipherBuf = await getCryptoApi().subtle.encrypt(
    {
      name: 'AES-GCM',
      iv: iv as BufferSource,
      additionalData: aad as BufferSource,
    },
    dmk,
    plaintextBytes as BufferSource
  );

  const ciphertext = bytesToBase64(new Uint8Array(cipherBuf));
  if (ciphertext.length > JOURNAL_E2EE_LIMITS.CIPHERTEXT_MAX) {
    throw new Error('Encrypted journal entry exceeds the maximum document size.');
  }

  return {
    encrypted: true,
    encVersion: JOURNAL_ENC_VERSION,
    ciphertext,
    iv: bytesToBase64(iv),
  };
}

/**
 * Decrypts an AES-256-GCM JournalEntry envelope on-device, verifying AAD (uid + date)
 * and GCM authentication tag, then passing the decrypted payload through sanitizeEntry.
 */
export async function decryptJournalEntryPayload(
  envelope: EncryptedJournalEnvelope,
  uid: string,
  date: string,
  dmk: CryptoKey,
  timestamps?: { createdAtMs?: number; updatedAtMs?: number }
): Promise<JournalEntry> {
  if (envelope.encrypted !== true || envelope.encVersion !== JOURNAL_ENC_VERSION) {
    throw new Error('Unsupported encrypted journal entry version.');
  }

  const aad = buildJournalAad(uid, date);
  const ivBytes = base64ToBytes(envelope.iv);
  const cipherBytes = base64ToBytes(envelope.ciphertext);

  const plainBuf = await getCryptoApi().subtle.decrypt(
    {
      name: 'AES-GCM',
      iv: ivBytes as BufferSource,
      additionalData: aad as BufferSource,
    },
    dmk,
    cipherBytes as BufferSource
  );

  const decoded = JSON.parse(new TextDecoder().decode(plainBuf)) as Record<string, unknown>;

  return sanitizeEntry({
    date,
    title: typeof decoded.title === 'string' ? decoded.title : '',
    body: typeof decoded.body === 'string' ? decoded.body : '',
    highlight: typeof decoded.highlight === 'string' ? decoded.highlight : '',
    prompt: typeof decoded.prompt === 'string' ? decoded.prompt : '',
    mood: typeof decoded.mood === 'number' ? decoded.mood : 3,
    energy: typeof decoded.energy === 'number' ? decoded.energy : 3,
    sleepHours: typeof decoded.sleepHours === 'number' ? decoded.sleepHours : 7,
    completedHabits: Array.isArray(decoded.completedHabits)
      ? decoded.completedHabits.map(String)
      : [],
    tags: Array.isArray(decoded.tags) ? decoded.tags.map(String) : [],
    logs: Array.isArray(decoded.logs) ? (decoded.logs as JournalEntry['logs']) : [],
    tasks: Array.isArray(decoded.tasks) ? (decoded.tasks as JournalEntry['tasks']) : [],
    isMilestone: Boolean(decoded.isMilestone),
    isSample: false,
    isEncrypted: true,
    createdAtMs: timestamps?.createdAtMs,
    updatedAtMs: timestamps?.updatedAtMs,
  });
}

/**
 * Encrypts an array of JournalEntry items into local encrypted records (for zero-plaintext
 * localStorage persistence when E2EE is enabled before cloud sign-in).
 */
export async function encryptJournalEntriesForLocalVault(
  entries: JournalEntry[],
  uid: string,
  dmk: CryptoKey
): Promise<StoredLocalEncryptedJournalRecord[]> {
  const results: StoredLocalEncryptedJournalRecord[] = [];
  const now = Date.now();
  for (const entry of entries) {
    if (entry.isSample) continue;
    const clean = sanitizeEntry(entry);
    if (!BLUEPRINT_LIMITS.DATE_PATTERN.test(clean.date)) continue;
    const envelope = await encryptJournalEntryPayload(clean, uid, dmk);
    results.push({
      date: clean.date,
      ...envelope,
      createdAtMs: clean.createdAtMs ?? now,
      updatedAtMs: clean.updatedAtMs ?? now,
    });
  }
  return results.sort((a, b) => b.date.localeCompare(a.date));
}

/**
 * Decrypts local encrypted vault records into in-memory JournalEntry objects.
 * Skips any corrupted record gracefully while counting failures.
 */
export async function decryptJournalEntriesFromLocalVault(
  records: StoredLocalEncryptedJournalRecord[],
  uid: string,
  dmk: CryptoKey
): Promise<{ entries: JournalEntry[]; failedCount: number }> {
  const entries: JournalEntry[] = [];
  let failedCount = 0;

  for (const rec of records) {
    if (!isEncryptedJournalDoc(rec as unknown as Record<string, unknown>)) {
      failedCount += 1;
      continue;
    }
    try {
      const dec = await decryptJournalEntryPayload(rec, uid, rec.date, dmk, {
        createdAtMs: rec.createdAtMs,
        updatedAtMs: rec.updatedAtMs,
      });
      entries.push(dec);
    } catch {
      failedCount += 1;
    }
  }

  return {
    entries: entries.sort((a, b) => b.date.localeCompare(a.date)),
    failedCount,
  };
}
