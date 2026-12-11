import { BLUEPRINT_LIMITS, type JournalEntry } from '../types/journal';
import { sanitizeEntry, sanitizeStringList } from './analytics';

export type AutoLockMinutes = 0 | 2 | 5 | 15;

export interface PrivacySettings {
  discreetMode: boolean;
  autoLockMinutes: AutoLockMinutes;
  lockOnTabHide: boolean;
  clearLocalOnSignOut: boolean;
}

export interface StoredLockCredential {
  version: 1;
  algorithm: 'PBKDF2-SHA256';
  iterations: number;
  saltBase64: string;
  hashBase64: string;
  createdAtMs: number;
}

export interface EncryptedJournalBackup {
  format: 'folio-encrypted-backup';
  version: 1;
  algorithm: 'AES-256-GCM';
  kdf: 'PBKDF2-SHA256';
  iterations: number;
  saltBase64: string;
  ivBase64: string;
  ciphertextBase64: string;
  exportedAtIso: string;
  entryCount: number;
}

export interface DecryptedBackupPayload {
  entries: JournalEntry[];
  habits: string[];
  exportedAtIso: string;
}

const PRIVACY_SETTINGS_KEY = 'folio.journal.privacy.v1';
const LOCK_CREDENTIAL_KEY = 'folio.journal.lock.v1';

const PBKDF2_ITERATIONS = 210_000;
const SALT_BYTES = 16;
const IV_BYTES = 12;
const KEY_BITS = 256;

export const PASSCODE_MIN_LENGTH = 4;
export const PASSCODE_MAX_LENGTH = 64;

export const DEFAULT_PRIVACY_SETTINGS: PrivacySettings = {
  discreetMode: false,
  autoLockMinutes: 5,
  lockOnTabHide: false,
  clearLocalOnSignOut: false,
};

function getWebCrypto(): Crypto {
  if (typeof globalThis.crypto !== 'undefined' && globalThis.crypto.subtle) {
    return globalThis.crypto;
  }
  throw new Error('Web Crypto API is not available in this environment.');
}

function bytesToBase64(bytes: Uint8Array): string {
  if (typeof Buffer !== 'undefined') {
    return Buffer.from(bytes).toString('base64');
  }
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function base64ToBytes(base64: string): Uint8Array {
  if (typeof Buffer !== 'undefined') {
    return new Uint8Array(Buffer.from(base64, 'base64'));
  }
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function constantTimeEqual(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) {
    diff |= a[i] ^ b[i];
  }
  return diff === 0;
}

async function derivePbkdf2Bits(
  passcode: string,
  salt: Uint8Array,
  iterations: number
): Promise<Uint8Array> {
  const cryptoApi = getWebCrypto();
  const encoder = new TextEncoder();
  const keyMaterial = await cryptoApi.subtle.importKey(
    'raw',
    encoder.encode(passcode),
    'PBKDF2',
    false,
    ['deriveBits']
  );
  const derived = await cryptoApi.subtle.deriveBits(
    {
      name: 'PBKDF2',
      salt: salt as BufferSource,
      iterations,
      hash: 'SHA-256',
    },
    keyMaterial,
    KEY_BITS
  );
  return new Uint8Array(derived);
}

async function deriveAesKey(
  passphrase: string,
  salt: Uint8Array,
  iterations: number,
  usages: KeyUsage[]
): Promise<CryptoKey> {
  const cryptoApi = getWebCrypto();
  const encoder = new TextEncoder();
  const keyMaterial = await cryptoApi.subtle.importKey(
    'raw',
    encoder.encode(passphrase),
    'PBKDF2',
    false,
    ['deriveKey']
  );
  return cryptoApi.subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt: salt as BufferSource,
      iterations,
      hash: 'SHA-256',
    },
    keyMaterial,
    { name: 'AES-GCM', length: KEY_BITS },
    false,
    usages
  );
}

export function validatePasscodeStrength(passcode: string): { valid: boolean; error: string | null } {
  if (passcode.length < PASSCODE_MIN_LENGTH) {
    return {
      valid: false,
      error: `Use at least ${PASSCODE_MIN_LENGTH} characters for your passcode.`,
    };
  }
  if (passcode.length > PASSCODE_MAX_LENGTH) {
    return {
      valid: false,
      error: `Keep your passcode under ${PASSCODE_MAX_LENGTH} characters.`,
    };
  }
  return { valid: true, error: null };
}

export async function hashPasscode(passcode: string): Promise<StoredLockCredential> {
  const check = validatePasscodeStrength(passcode);
  if (!check.valid) {
    throw new Error(check.error || 'Invalid passcode.');
  }
  const cryptoApi = getWebCrypto();
  const salt = new Uint8Array(SALT_BYTES);
  cryptoApi.getRandomValues(salt);
  const hash = await derivePbkdf2Bits(passcode, salt, PBKDF2_ITERATIONS);

  return {
    version: 1,
    algorithm: 'PBKDF2-SHA256',
    iterations: PBKDF2_ITERATIONS,
    saltBase64: bytesToBase64(salt),
    hashBase64: bytesToBase64(hash),
    createdAtMs: Date.now(),
  };
}

export async function verifyPasscode(
  passcode: string,
  credential: StoredLockCredential
): Promise<boolean> {
  if (
    !passcode ||
    credential.version !== 1 ||
    credential.algorithm !== 'PBKDF2-SHA256' ||
    !Number.isInteger(credential.iterations) ||
    credential.iterations < 10_000
  ) {
    return false;
  }
  try {
    const salt = base64ToBytes(credential.saltBase64);
    const expectedHash = base64ToBytes(credential.hashBase64);
    const candidateHash = await derivePbkdf2Bits(passcode, salt, credential.iterations);
    return constantTimeEqual(candidateHash, expectedHash);
  } catch {
    return false;
  }
}

export function computeLockoutMs(failedAttempts: number): number {
  if (failedAttempts < 3) return 0;
  const exponent = Math.min(failedAttempts - 3, 5);
  return 5_000 * Math.pow(2, exponent); // 5s, 10s, 20s, 40s, 80s, 160s cap
}

// ---- AES-256-GCM Encrypted Journal Backup ----

export async function encryptJournalBackup(
  entries: JournalEntry[],
  habits: string[],
  passphrase: string
): Promise<EncryptedJournalBackup> {
  const check = validatePasscodeStrength(passphrase);
  if (!check.valid) {
    throw new Error(check.error || 'Passphrase is too short.');
  }
  const cryptoApi = getWebCrypto();
  const salt = new Uint8Array(SALT_BYTES);
  const iv = new Uint8Array(IV_BYTES);
  cryptoApi.getRandomValues(salt);
  cryptoApi.getRandomValues(iv);

  const key = await deriveAesKey(passphrase, salt, PBKDF2_ITERATIONS, ['encrypt']);
  const exportedAtIso = new Date().toISOString();
  const cleanEntries = entries.map((e) => sanitizeEntry(e));
  const cleanHabits = sanitizeStringList(habits, BLUEPRINT_LIMITS.HABITS_MAX);
  const plaintext = JSON.stringify({
    entries: cleanEntries,
    habits: cleanHabits,
    exportedAtIso,
  });

  const cipherBuf = await cryptoApi.subtle.encrypt(
    { name: 'AES-GCM', iv: iv as BufferSource },
    key,
    new TextEncoder().encode(plaintext)
  );

  return {
    format: 'folio-encrypted-backup',
    version: 1,
    algorithm: 'AES-256-GCM',
    kdf: 'PBKDF2-SHA256',
    iterations: PBKDF2_ITERATIONS,
    saltBase64: bytesToBase64(salt),
    ivBase64: bytesToBase64(iv),
    ciphertextBase64: bytesToBase64(new Uint8Array(cipherBuf)),
    exportedAtIso,
    entryCount: cleanEntries.length,
  };
}

export async function decryptJournalBackup(
  rawJson: string,
  passphrase: string
): Promise<DecryptedBackupPayload> {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch {
    throw new Error('This file is not a valid JSON backup.');
  }

  if (!parsed || typeof parsed !== 'object') {
    throw new Error('Backup format not recognized.');
  }
  const envelope = parsed as Partial<EncryptedJournalBackup>;
  if (
    envelope.format !== 'folio-encrypted-backup' ||
    envelope.version !== 1 ||
    envelope.algorithm !== 'AES-256-GCM' ||
    envelope.kdf !== 'PBKDF2-SHA256' ||
    typeof envelope.saltBase64 !== 'string' ||
    typeof envelope.ivBase64 !== 'string' ||
    typeof envelope.ciphertextBase64 !== 'string' ||
    typeof envelope.iterations !== 'number' ||
    envelope.iterations < 10_000 ||
    envelope.iterations > 1_000_000
  ) {
    throw new Error('Unrecognized or unsupported Folio encrypted backup file.');
  }

  const salt = base64ToBytes(envelope.saltBase64);
  const iv = base64ToBytes(envelope.ivBase64);
  const ciphertext = base64ToBytes(envelope.ciphertextBase64);
  const key = await deriveAesKey(passphrase, salt, envelope.iterations, ['decrypt']);

  let plainBuf: ArrayBuffer;
  try {
    plainBuf = await getWebCrypto().subtle.decrypt(
      { name: 'AES-GCM', iv: iv as BufferSource },
      key,
      ciphertext as BufferSource
    );
  } catch {
    throw new Error('Incorrect passphrase or tampered backup file.');
  }

  let payload: unknown;
  try {
    payload = JSON.parse(new TextDecoder().decode(plainBuf));
  } catch {
    throw new Error('Decrypted backup payload is corrupted.');
  }

  if (!payload || typeof payload !== 'object') {
    throw new Error('Decrypted backup payload is invalid.');
  }

  const obj = payload as { entries?: unknown; habits?: unknown; exportedAtIso?: unknown };
  const rawEntries = Array.isArray(obj.entries) ? obj.entries : [];
  const entries = rawEntries
    .filter((item): item is JournalEntry => Boolean(item && typeof item === 'object' && typeof (item as JournalEntry).date === 'string'))
    .map((item) => sanitizeEntry({ ...item, isSample: false }))
    .filter((item) => BLUEPRINT_LIMITS.DATE_PATTERN.test(item.date))
    .slice(0, 1000);

  const habits = Array.isArray(obj.habits)
    ? sanitizeStringList(obj.habits.map(String), BLUEPRINT_LIMITS.HABITS_MAX)
    : [];

  return {
    entries,
    habits,
    exportedAtIso: typeof obj.exportedAtIso === 'string' ? obj.exportedAtIso : envelope.exportedAtIso || '',
  };
}

// ---- Storage Helpers ----

function isAutoLockMinutes(val: unknown): val is AutoLockMinutes {
  return val === 0 || val === 2 || val === 5 || val === 15;
}

export function loadPrivacySettings(storage?: Pick<Storage, 'getItem'>): PrivacySettings {
  try {
    const store = storage ?? (typeof localStorage !== 'undefined' ? localStorage : undefined);
    if (!store) return { ...DEFAULT_PRIVACY_SETTINGS };
    const raw = store.getItem(PRIVACY_SETTINGS_KEY);
    if (!raw) return { ...DEFAULT_PRIVACY_SETTINGS };
    const parsed = JSON.parse(raw) as Partial<PrivacySettings>;
    return {
      discreetMode: Boolean(parsed.discreetMode),
      autoLockMinutes: isAutoLockMinutes(parsed.autoLockMinutes)
        ? parsed.autoLockMinutes
        : DEFAULT_PRIVACY_SETTINGS.autoLockMinutes,
      lockOnTabHide: Boolean(parsed.lockOnTabHide),
      clearLocalOnSignOut: Boolean(parsed.clearLocalOnSignOut),
    };
  } catch {
    return { ...DEFAULT_PRIVACY_SETTINGS };
  }
}

export function savePrivacySettings(
  settings: PrivacySettings,
  storage?: Pick<Storage, 'setItem'>
): PrivacySettings {
  try {
    const store = storage ?? (typeof localStorage !== 'undefined' ? localStorage : undefined);
    store?.setItem(PRIVACY_SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // Ignore storage quota errors
  }
  return settings;
}

export function loadLockCredential(storage?: Pick<Storage, 'getItem'>): StoredLockCredential | null {
  try {
    const store = storage ?? (typeof localStorage !== 'undefined' ? localStorage : undefined);
    if (!store) return null;
    const raw = store.getItem(LOCK_CREDENTIAL_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<StoredLockCredential>;
    if (
      parsed &&
      parsed.version === 1 &&
      parsed.algorithm === 'PBKDF2-SHA256' &&
      typeof parsed.iterations === 'number' &&
      typeof parsed.saltBase64 === 'string' &&
      typeof parsed.hashBase64 === 'string'
    ) {
      return parsed as StoredLockCredential;
    }
    return null;
  } catch {
    return null;
  }
}

export function saveLockCredential(
  credential: StoredLockCredential | null,
  storage?: Pick<Storage, 'setItem' | 'removeItem'>
): void {
  try {
    const store = storage ?? (typeof localStorage !== 'undefined' ? localStorage : undefined);
    if (!store) return;
    if (credential === null) {
      store.removeItem(LOCK_CREDENTIAL_KEY);
    } else {
      store.setItem(LOCK_CREDENTIAL_KEY, JSON.stringify(credential));
    }
  } catch {
    // Ignore storage errors
  }
}
