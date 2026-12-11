import {
  DIARY_LIMITS,
  type DiaryEntryPayload,
  type DiaryVaultRecord,
  type UnlockedDiarySession,
} from './types';

const SALT_BYTES = 16;
const IV_BYTES = 12;
const AES_KEY_BITS = 256;
const CROCKFORD_ALPHABET = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';

function getCrypto(): Crypto {
  if (typeof globalThis.crypto !== 'undefined' && globalThis.crypto.subtle) {
    return globalThis.crypto;
  }
  throw new Error('Web Crypto API is unavailable in this browser.');
}

export function bytesToBase64(bytes: Uint8Array): string {
  if (typeof Buffer !== 'undefined') {
    return Buffer.from(bytes).toString('base64');
  }
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const slice = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...slice);
  }
  return btoa(binary);
}

export function base64ToBytes(base64: string): Uint8Array {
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

export function randomBytes(length: number): Uint8Array {
  const buf = new Uint8Array(length);
  getCrypto().getRandomValues(buf);
  return buf;
}

export function generateDiaryId(prefix = 'd'): string {
  const bytes = randomBytes(12);
  let out = `${prefix}_`;
  for (let i = 0; i < bytes.length; i += 1) {
    out += CROCKFORD_ALPHABET[bytes[i] & 31];
  }
  return out;
}

export function generateInviteCode(): string {
  const bytes = randomBytes(8);
  let raw = '';
  for (let i = 0; i < bytes.length; i += 1) {
    raw += CROCKFORD_ALPHABET[bytes[i] & 31];
  }
  return `FOLIO-${raw.slice(0, 4)}-${raw.slice(4, 8)}`;
}

/**
 * Generates a high-entropy 32-character recovery key formatted as 8 hyphenated groups.
 * Shown once on Diary setup; required alongside passphrase for zero-knowledge recovery.
 */
export function generateRecoveryKey(): string {
  const bytes = randomBytes(32);
  let chars = '';
  for (let i = 0; i < 32; i += 1) {
    chars += CROCKFORD_ALPHABET[bytes[i] & 31];
  }
  const groups: string[] = [];
  for (let i = 0; i < 32; i += 4) {
    groups.push(chars.slice(i, i + 4));
  }
  return groups.join('-');
}

export function normalizeRecoveryKey(input: string): string {
  return input.trim().toUpperCase().replace(/[^0-9A-Z]/g, '');
}

async function deriveWrappingKey(
  secret: string,
  salt: Uint8Array,
  iterations: number
): Promise<CryptoKey> {
  const cryptoApi = getCrypto();
  const keyMaterial = await cryptoApi.subtle.importKey(
    'raw',
    new TextEncoder().encode(secret),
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
    { name: 'AES-GCM', length: AES_KEY_BITS },
    false,
    ['encrypt', 'decrypt']
  );
}

async function encryptRawWithAesKey(
  key: CryptoKey,
  plaintext: Uint8Array
): Promise<{ ciphertext: string; iv: string }> {
  const iv = randomBytes(IV_BYTES);
  const cipherBuf = await getCrypto().subtle.encrypt(
    { name: 'AES-GCM', iv: iv as BufferSource },
    key,
    plaintext as BufferSource
  );
  return {
    ciphertext: bytesToBase64(new Uint8Array(cipherBuf)),
    iv: bytesToBase64(iv),
  };
}

async function decryptRawWithAesKey(
  key: CryptoKey,
  ciphertextBase64: string,
  ivBase64: string
): Promise<Uint8Array> {
  const plainBuf = await getCrypto().subtle.decrypt(
    { name: 'AES-GCM', iv: base64ToBytes(ivBase64) as BufferSource },
    key,
    base64ToBytes(ciphertextBase64) as BufferSource
  );
  return new Uint8Array(plainBuf);
}

export async function generateAesKey(): Promise<CryptoKey> {
  return getCrypto().subtle.generateKey(
    { name: 'AES-GCM', length: AES_KEY_BITS },
    true,
    ['encrypt', 'decrypt']
  );
}

export async function exportAesKeyRaw(key: CryptoKey): Promise<Uint8Array> {
  const raw = await getCrypto().subtle.exportKey('raw', key);
  return new Uint8Array(raw);
}

export async function importAesKeyRaw(raw: Uint8Array): Promise<CryptoKey> {
  return getCrypto().subtle.importKey(
    'raw',
    raw as BufferSource,
    { name: 'AES-GCM', length: AES_KEY_BITS },
    true,
    ['encrypt', 'decrypt']
  );
}

export async function generateRsaIdentityKeyPair(): Promise<{
  publicKey: CryptoKey;
  privateKey: CryptoKey;
  publicKeySpki: string;
  privateKeyPkcs8: Uint8Array;
}> {
  const cryptoApi = getCrypto();
  const pair = await cryptoApi.subtle.generateKey(
    {
      name: 'RSA-OAEP',
      modulusLength: 2048,
      publicExponent: new Uint8Array([1, 0, 1]),
      hash: 'SHA-256',
    },
    true,
    ['encrypt', 'decrypt']
  );
  const spki = new Uint8Array(await cryptoApi.subtle.exportKey('spki', pair.publicKey));
  const pkcs8 = new Uint8Array(await cryptoApi.subtle.exportKey('pkcs8', pair.privateKey));
  return {
    publicKey: pair.publicKey,
    privateKey: pair.privateKey,
    publicKeySpki: bytesToBase64(spki),
    privateKeyPkcs8: pkcs8,
  };
}

export async function importPublicKeySpki(spkiBase64: string): Promise<CryptoKey> {
  return getCrypto().subtle.importKey(
    'spki',
    base64ToBytes(spkiBase64) as BufferSource,
    { name: 'RSA-OAEP', hash: 'SHA-256' },
    true,
    ['encrypt']
  );
}

export async function importPrivateKeyPkcs8(pkcs8: Uint8Array): Promise<CryptoKey> {
  return getCrypto().subtle.importKey(
    'pkcs8',
    pkcs8 as BufferSource,
    { name: 'RSA-OAEP', hash: 'SHA-256' },
    false,
    ['decrypt']
  );
}

export function validateDiaryPassphrase(passphrase: string): { valid: boolean; error: string | null } {
  if (passphrase.length < 8) {
    return { valid: false, error: 'Use at least 8 characters for your Diary passphrase.' };
  }
  if (passphrase.length > 128) {
    return { valid: false, error: 'Keep your Diary passphrase under 128 characters.' };
  }
  return { valid: true, error: null };
}

/**
 * Sets up a brand-new end-to-end encrypted Diary vault in the browser.
 * Generates:
 *  - Random 256-bit Diary Master Key (DMK)
 *  - Random 2048-bit RSA-OAEP public/private key pair for friend sharing
 *  - Random 32-char Recovery Key
 * Wraps the DMK with both the user's passphrase (PBKDF2 600,000 iterations) and the Recovery Key.
 * Encrypts the RSA private key with the DMK.
 */
export async function createDiaryVault(params: {
  uid: string;
  displayName: string;
  passphrase: string;
  iterations?: number;
}): Promise<{
  vault: DiaryVaultRecord;
  session: UnlockedDiarySession;
  recoveryKey: string;
}> {
  const check = validateDiaryPassphrase(params.passphrase);
  if (!check.valid) {
    throw new Error(check.error || 'Invalid Diary passphrase.');
  }

  const iterations = Math.max(
    DIARY_LIMITS.PBKDF2_ITERATIONS,
    params.iterations ?? DIARY_LIMITS.PBKDF2_ITERATIONS
  );

  const dmk = await generateAesKey();
  const dmkRaw = await exportAesKeyRaw(dmk);
  const rsa = await generateRsaIdentityKeyPair();
  const recoveryKey = generateRecoveryKey();
  const inviteCode = generateInviteCode();

  // Wrap DMK with user's Diary passphrase (600,000 iterations PBKDF2-SHA256)
  const passphraseSalt = randomBytes(SALT_BYTES);
  const passphraseKek = await deriveWrappingKey(params.passphrase, passphraseSalt, iterations);
  const passphraseWrapped = await encryptRawWithAesKey(passphraseKek, dmkRaw);

  // Wrap DMK with one-time Recovery Key
  const recoverySalt = randomBytes(SALT_BYTES);
  const recoveryKek = await deriveWrappingKey(
    normalizeRecoveryKey(recoveryKey),
    recoverySalt,
    iterations
  );
  const recoveryWrapped = await encryptRawWithAesKey(recoveryKek, dmkRaw);

  // Encrypt RSA private key with DMK
  const encPriv = await encryptRawWithAesKey(dmk, rsa.privateKeyPkcs8);

  // Best-effort zeroing of sensitive raw key buffers
  dmkRaw.fill(0);
  rsa.privateKeyPkcs8.fill(0);

  const now = Date.now();
  const vault: DiaryVaultRecord = {
    uid: params.uid,
    displayName: params.displayName,
    publicKeySpki: rsa.publicKeySpki,
    encryptedPrivateKey: encPriv.ciphertext,
    privateKeyIv: encPriv.iv,
    passphraseWrappedDmk: passphraseWrapped.ciphertext,
    passphraseSalt: bytesToBase64(passphraseSalt),
    passphraseIv: passphraseWrapped.iv,
    passphraseIterations: iterations,
    recoveryWrappedDmk: recoveryWrapped.ciphertext,
    recoverySalt: bytesToBase64(recoverySalt),
    recoveryIv: recoveryWrapped.iv,
    inviteCode,
    createdAtMs: now,
    updatedAtMs: now,
  };

  const session: UnlockedDiarySession = {
    dmk,
    privateKey: rsa.privateKey,
    publicKey: rsa.publicKey,
    publicKeySpki: rsa.publicKeySpki,
    inviteCode,
  };

  return { vault, session, recoveryKey };
}

export async function unlockDiaryVaultWithPassphrase(
  vault: DiaryVaultRecord,
  passphrase: string
): Promise<UnlockedDiarySession> {
  const iterations = vault.passphraseIterations || DIARY_LIMITS.PBKDF2_ITERATIONS;
  const kek = await deriveWrappingKey(
    passphrase,
    base64ToBytes(vault.passphraseSalt),
    iterations
  );
  let dmkRaw: Uint8Array;
  try {
    dmkRaw = await decryptRawWithAesKey(kek, vault.passphraseWrappedDmk, vault.passphraseIv);
  } catch {
    throw new Error('Incorrect diary passphrase.');
  }

  const dmk = await importAesKeyRaw(dmkRaw);
  dmkRaw.fill(0);

  const privBytes = await decryptRawWithAesKey(dmk, vault.encryptedPrivateKey, vault.privateKeyIv);
  const privateKey = await importPrivateKeyPkcs8(privBytes);
  privBytes.fill(0);

  const publicKey = await importPublicKeySpki(vault.publicKeySpki);

  return {
    dmk,
    privateKey,
    publicKey,
    publicKeySpki: vault.publicKeySpki,
    inviteCode: vault.inviteCode,
  };
}

export async function unlockDiaryVaultWithRecoveryKey(
  vault: DiaryVaultRecord,
  recoveryKeyInput: string,
  newPassphrase?: string
): Promise<{ session: UnlockedDiarySession; updatedVault: DiaryVaultRecord | null }> {
  const normalized = normalizeRecoveryKey(recoveryKeyInput);
  if (normalized.length < 16) {
    throw new Error('Enter your full recovery key.');
  }

  const iterations = vault.passphraseIterations || DIARY_LIMITS.PBKDF2_ITERATIONS;
  const recoveryKek = await deriveWrappingKey(
    normalized,
    base64ToBytes(vault.recoverySalt),
    iterations
  );
  let dmkRaw: Uint8Array;
  try {
    dmkRaw = await decryptRawWithAesKey(
      recoveryKek,
      vault.recoveryWrappedDmk,
      vault.recoveryIv
    );
  } catch {
    throw new Error('Recovery key did not match this diary.');
  }

  const dmk = await importAesKeyRaw(dmkRaw);
  const privBytes = await decryptRawWithAesKey(dmk, vault.encryptedPrivateKey, vault.privateKeyIv);
  const privateKey = await importPrivateKeyPkcs8(privBytes);
  privBytes.fill(0);
  const publicKey = await importPublicKeySpki(vault.publicKeySpki);

  let updatedVault: DiaryVaultRecord | null = null;
  if (newPassphrase !== undefined) {
    const check = validateDiaryPassphrase(newPassphrase);
    if (!check.valid) {
      dmkRaw.fill(0);
      throw new Error(check.error || 'Invalid new passphrase.');
    }
    const nextSalt = randomBytes(SALT_BYTES);
    const nextKek = await deriveWrappingKey(newPassphrase, nextSalt, DIARY_LIMITS.PBKDF2_ITERATIONS);
    const wrapped = await encryptRawWithAesKey(nextKek, dmkRaw);
    updatedVault = {
      ...vault,
      passphraseWrappedDmk: wrapped.ciphertext,
      passphraseSalt: bytesToBase64(nextSalt),
      passphraseIv: wrapped.iv,
      passphraseIterations: DIARY_LIMITS.PBKDF2_ITERATIONS,
      updatedAtMs: Date.now(),
    };
  }
  dmkRaw.fill(0);

  return {
    session: {
      dmk,
      privateKey,
      publicKey,
      publicKeySpki: vault.publicKeySpki,
      inviteCode: vault.inviteCode,
    },
    updatedVault,
  };
}

// ---- Per-Entry AES-256-GCM Encryption + Key Wrapping ----

export async function encryptForOwner(
  payload: DiaryEntryPayload,
  ownerDmk: CryptoKey
): Promise<{
  ownerCiphertext: string;
  ownerIv: string;
  ownerWrappedKey: string;
}> {
  const entryKey = await generateAesKey();
  const entryKeyRaw = await exportAesKeyRaw(entryKey);

  const plaintext = new TextEncoder().encode(JSON.stringify(payload));
  const encryptedBody = await encryptRawWithAesKey(entryKey, plaintext);

  // Wrap per-entry key with owner's DMK (iv + ciphertext concatenated as JSON envelope)
  const wrapped = await encryptRawWithAesKey(ownerDmk, entryKeyRaw);
  entryKeyRaw.fill(0);

  return {
    ownerCiphertext: encryptedBody.ciphertext,
    ownerIv: encryptedBody.iv,
    ownerWrappedKey: `${wrapped.iv}.${wrapped.ciphertext}`,
  };
}

export async function decryptForOwner(
  ownerCiphertext: string,
  ownerIv: string,
  ownerWrappedKey: string,
  ownerDmk: CryptoKey
): Promise<DiaryEntryPayload> {
  const dotIdx = ownerWrappedKey.indexOf('.');
  if (dotIdx <= 0) {
    throw new Error('Malformed wrapped entry key.');
  }
  const keyIv = ownerWrappedKey.slice(0, dotIdx);
  const keyCipher = ownerWrappedKey.slice(dotIdx + 1);

  const entryKeyRaw = await decryptRawWithAesKey(ownerDmk, keyCipher, keyIv);
  const entryKey = await importAesKeyRaw(entryKeyRaw);
  entryKeyRaw.fill(0);

  const plainBytes = await decryptRawWithAesKey(entryKey, ownerCiphertext, ownerIv);
  return JSON.parse(new TextDecoder().decode(plainBytes)) as DiaryEntryPayload;
}

/**
 * Encrypts either the full entry or only the author's selected blocks with a fresh random
 * shareKey, then wraps shareKey individually with each recipient's RSA-OAEP public key
 * (plus the author's own public key so the author can also decrypt replies/reactions!).
 */
export async function encryptSharedCopy(params: {
  payload: DiaryEntryPayload;
  ownerUid: string;
  ownerPublicKeySpki: string;
  recipients: Array<{ uid: string; publicKeySpki: string }>;
}): Promise<{
  sharedCiphertext: string;
  sharedIv: string;
  recipientWrappedKeys: Record<string, string>;
  shareKeyBase64: string;
}> {
  const shareKey = await generateAesKey();
  const shareKeyRaw = await exportAesKeyRaw(shareKey);
  const shareKeyBase64 = bytesToBase64(shareKeyRaw);

  const plaintext = new TextEncoder().encode(JSON.stringify(params.payload));
  const enc = await encryptRawWithAesKey(shareKey, plaintext);

  const recipientWrappedKeys: Record<string, string> = {};
  const targets = [
    { uid: params.ownerUid, publicKeySpki: params.ownerPublicKeySpki },
    ...params.recipients,
  ];

  const cryptoApi = getCrypto();
  const seen = new Set<string>();
  for (const target of targets) {
    if (seen.has(target.uid)) continue;
    seen.add(target.uid);
    const pubKey = await importPublicKeySpki(target.publicKeySpki);
    const wrappedBuf = await cryptoApi.subtle.encrypt(
      { name: 'RSA-OAEP' },
      pubKey,
      shareKeyRaw as BufferSource
    );
    recipientWrappedKeys[target.uid] = bytesToBase64(new Uint8Array(wrappedBuf));
  }

  shareKeyRaw.fill(0);

  return {
    sharedCiphertext: enc.ciphertext,
    sharedIv: enc.iv,
    recipientWrappedKeys,
    shareKeyBase64,
  };
}

export async function unwrapShareKeyForRecipient(
  wrappedKeyBase64: string,
  recipientPrivateKey: CryptoKey
): Promise<string> {
  const unwrapped = await getCrypto().subtle.decrypt(
    { name: 'RSA-OAEP' },
    recipientPrivateKey,
    base64ToBytes(wrappedKeyBase64) as BufferSource
  );
  return bytesToBase64(new Uint8Array(unwrapped));
}

export async function decryptSharedCopy(
  sharedCiphertext: string,
  sharedIv: string,
  wrappedKeyBase64: string,
  recipientPrivateKey: CryptoKey
): Promise<{ payload: DiaryEntryPayload; shareKeyBase64: string }> {
  const shareKeyBase64 = await unwrapShareKeyForRecipient(wrappedKeyBase64, recipientPrivateKey);
  const shareKeyRaw = base64ToBytes(shareKeyBase64);
  const shareKey = await importAesKeyRaw(shareKeyRaw);
  shareKeyRaw.fill(0);

  const plainBytes = await decryptRawWithAesKey(shareKey, sharedCiphertext, sharedIv);
  const payload = JSON.parse(new TextDecoder().decode(plainBytes)) as DiaryEntryPayload;
  return { payload, shareKeyBase64 };
}

// ---- Encrypted Reactions & Replies on Shared Entries ----

export async function encryptInteractionContent(
  data: { emoji?: string; text?: string },
  shareKeyBase64: string
): Promise<{ ciphertext: string; iv: string }> {
  const rawKey = base64ToBytes(shareKeyBase64);
  const key = await importAesKeyRaw(rawKey);
  rawKey.fill(0);
  return encryptRawWithAesKey(key, new TextEncoder().encode(JSON.stringify(data)));
}

export async function decryptInteractionContent(
  ciphertext: string,
  iv: string,
  shareKeyBase64: string
): Promise<{ emoji?: string; text?: string }> {
  const rawKey = base64ToBytes(shareKeyBase64);
  const key = await importAesKeyRaw(rawKey);
  rawKey.fill(0);
  const bytes = await decryptRawWithAesKey(key, ciphertext, iv);
  return JSON.parse(new TextDecoder().decode(bytes)) as { emoji?: string; text?: string };
}
