import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import {
  encryptForOwner,
  encryptInteractionContent,
  encryptSharedCopy,
  generateAesKey,
  generateRsaIdentityKeyPair,
} from './crypto';
import type {
  DiaryAutoLockMinutes,
  DiaryEntryPayload,
  DiaryFriend,
  DiaryInviteCard,
  DiaryVaultRecord,
  EncryptedDiaryInteraction,
  EncryptedDiaryRecord,
} from './types';

const LS_VAULT_PREFIX = 'folio.diary.v1.vault.';
const LS_ENTRIES_PREFIX = 'folio.diary.v1.entries.';
const LS_FRIENDS_PREFIX = 'folio.diary.v1.friends.';
const LS_INTERACTIONS_PREFIX = 'folio.diary.v1.interactions.';
const LS_INVITES_KEY = 'folio.diary.v1.invites';
const LS_SEEN_SHARED_PREFIX = 'folio.diary.v1.seenShared.';
const LS_AUTOLOCK_KEY = 'folio.diary.v1.autoLockMinutes';

export const LOCAL_DIARY_UID = 'local-diary-owner';

function tsToMs(value: unknown, fallback: number): number {
  if (typeof value === 'number') return value;
  if (value instanceof Timestamp) return value.toMillis();
  if (value && typeof value === 'object' && 'toMillis' in value && typeof (value as { toMillis: () => number }).toMillis === 'function') {
    return (value as { toMillis: () => number }).toMillis();
  }
  return fallback;
}

function safeReadJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function safeWriteJson(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function normalizeInviteCode(input: string): string {
  const trimmed = input.trim();
  const match = trimmed.match(/FOLIO-[A-Za-z0-9]{4}-[A-Za-z0-9]{4}/i);
  if (match) return match[0].toUpperCase();
  return trimmed.toUpperCase();
}

export function buildDiaryInviteLink(inviteCode: string): string {
  const url = new URL(window.location.href);
  url.search = '';
  url.hash = '';
  url.searchParams.set('diaryInvite', inviteCode);
  return url.toString();
}

export function getDiaryAutoLockMinutes(): DiaryAutoLockMinutes {
  try {
    const stored = localStorage.getItem(LS_AUTOLOCK_KEY);
    if (stored === null) return 15;
    const raw = Number(stored);
    if (raw === 0 || raw === 5 || raw === 15 || raw === 30) return raw;
    return 15;
  } catch {
    return 15;
  }
}

export function setDiaryAutoLockMinutes(minutes: DiaryAutoLockMinutes): void {
  try {
    localStorage.setItem(LS_AUTOLOCK_KEY, String(minutes));
  } catch {
    // Ignore storage error
  }
}

export function loadSeenSharedMap(uid: string): Record<string, number> {
  return safeReadJson<Record<string, number>>(`${LS_SEEN_SHARED_PREFIX}${uid}`, {});
}

export function markSharedEntrySeen(uid: string, entryId: string, updatedAtMs: number): Record<string, number> {
  const current = loadSeenSharedMap(uid);
  const next = { ...current, [entryId]: Math.max(current[entryId] || 0, updatedAtMs) };
  safeWriteJson(`${LS_SEEN_SHARED_PREFIX}${uid}`, next);
  return next;
}

// ---------- Vault ----------

export async function loadDiaryVault(uid: string, isCloud: boolean): Promise<DiaryVaultRecord | null> {
  if (!isCloud) {
    return safeReadJson<DiaryVaultRecord | null>(`${LS_VAULT_PREFIX}${uid}`, null);
  }
  const path = `diaryVaults/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'diaryVaults', uid));
    if (!snap.exists()) return null;
    const d = snap.data();
    return {
      uid: String(d.uid),
      displayName: String(d.displayName || ''),
      publicKeySpki: String(d.publicKeySpki),
      encryptedPrivateKey: String(d.encryptedPrivateKey),
      privateKeyIv: String(d.privateKeyIv),
      passphraseWrappedDmk: String(d.passphraseWrappedDmk),
      passphraseSalt: String(d.passphraseSalt),
      passphraseIv: String(d.passphraseIv),
      passphraseIterations: Number(d.passphraseIterations),
      recoveryWrappedDmk: String(d.recoveryWrappedDmk),
      recoverySalt: String(d.recoverySalt),
      recoveryIv: String(d.recoveryIv),
      inviteCode: String(d.inviteCode),
      createdAtMs: tsToMs(d.createdAt, Date.now()),
      updatedAtMs: tsToMs(d.updatedAt, Date.now()),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function saveDiaryVault(
  vault: DiaryVaultRecord,
  isCloud: boolean,
  isUpdate = false
): Promise<void> {
  // Always keep local mirror for offline reliability on current device
  safeWriteJson(`${LS_VAULT_PREFIX}${vault.uid}`, vault);
  if (!isCloud) {
    const invites = safeReadJson<Record<string, DiaryInviteCard>>(LS_INVITES_KEY, {});
    invites[vault.inviteCode] = {
      uid: vault.uid,
      displayName: vault.displayName || 'Folio Writer',
      publicKeySpki: vault.publicKeySpki,
      inviteCode: vault.inviteCode,
    };
    safeWriteJson(LS_INVITES_KEY, invites);
    return;
  }

  const vaultPath = `diaryVaults/${vault.uid}`;
  try {
    if (isUpdate) {
      await updateDoc(doc(db, 'diaryVaults', vault.uid), {
        passphraseWrappedDmk: vault.passphraseWrappedDmk,
        passphraseSalt: vault.passphraseSalt,
        passphraseIv: vault.passphraseIv,
        passphraseIterations: vault.passphraseIterations,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(doc(db, 'diaryVaults', vault.uid), {
        uid: vault.uid,
        displayName: vault.displayName,
        publicKeySpki: vault.publicKeySpki,
        encryptedPrivateKey: vault.encryptedPrivateKey,
        privateKeyIv: vault.privateKeyIv,
        passphraseWrappedDmk: vault.passphraseWrappedDmk,
        passphraseSalt: vault.passphraseSalt,
        passphraseIv: vault.passphraseIv,
        passphraseIterations: vault.passphraseIterations,
        recoveryWrappedDmk: vault.recoveryWrappedDmk,
        recoverySalt: vault.recoverySalt,
        recoveryIv: vault.recoveryIv,
        inviteCode: vault.inviteCode,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, isUpdate ? OperationType.UPDATE : OperationType.CREATE, vaultPath);
  }

  // Publish non-PII invite card so friends can look up this user's RSA public key by code
  const invitePath = `diaryInvites/${vault.inviteCode}`;
  try {
    const existingInvite = await getDoc(doc(db, 'diaryInvites', vault.inviteCode));
    if (existingInvite.exists()) {
      await updateDoc(doc(db, 'diaryInvites', vault.inviteCode), {
        displayName: vault.displayName || 'Folio Writer',
        publicKeySpki: vault.publicKeySpki,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(doc(db, 'diaryInvites', vault.inviteCode), {
        uid: vault.uid,
        displayName: vault.displayName || 'Folio Writer',
        publicKeySpki: vault.publicKeySpki,
        inviteCode: vault.inviteCode,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, invitePath);
  }
}

// ---------- Friend Circle & Invites ----------

export async function lookupDiaryInvite(rawCode: string, isCloud: boolean): Promise<DiaryInviteCard | null> {
  const code = normalizeInviteCode(rawCode);
  if (!/^FOLIO-[A-Z0-9]{4}-[A-Z0-9]{4}$/.test(code)) return null;

  if (isCloud) {
    const path = `diaryInvites/${code}`;
    try {
      const snap = await getDoc(doc(db, 'diaryInvites', code));
      if (snap.exists()) {
        const d = snap.data();
        return {
          uid: String(d.uid),
          displayName: String(d.displayName),
          publicKeySpki: String(d.publicKeySpki),
          inviteCode: String(d.inviteCode),
        };
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.GET, path);
    }
  }

  const localInvites = safeReadJson<Record<string, DiaryInviteCard>>(LS_INVITES_KEY, {});
  return localInvites[code] ?? null;
}

export async function loadDiaryFriends(uid: string, isCloud: boolean): Promise<DiaryFriend[]> {
  const localFriends = safeReadJson<DiaryFriend[]>(`${LS_FRIENDS_PREFIX}${uid}`, []);
  if (!isCloud) return localFriends;

  const path = `users/${uid}/diaryFriends`;
  try {
    const snap = await getDocs(query(collection(db, 'users', uid, 'diaryFriends'), limit(50)));
    const cloudFriends: DiaryFriend[] = snap.docs.map((docSnap) => {
      const d = docSnap.data();
      return {
        friendUid: String(d.friendUid),
        displayName: String(d.displayName),
        publicKeySpki: String(d.publicKeySpki),
        inviteCode: String(d.inviteCode),
        addedAtMs: tsToMs(d.addedAt, Date.now()),
      };
    });
    // Merge any locally-added sample friend if still kept
    const sampleOnly = localFriends.filter(
      (f) => f.isSample && !cloudFriends.some((c) => c.friendUid === f.friendUid)
    );
    return [...cloudFriends, ...sampleOnly].sort((a, b) => a.displayName.localeCompare(b.displayName));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function addDiaryFriend(
  uid: string,
  invite: DiaryInviteCard,
  isCloud: boolean,
  isSample = false
): Promise<DiaryFriend> {
  const friend: DiaryFriend = {
    friendUid: invite.uid,
    displayName: invite.displayName,
    publicKeySpki: invite.publicKeySpki,
    inviteCode: invite.inviteCode,
    addedAtMs: Date.now(),
    isSample,
  };

  const current = safeReadJson<DiaryFriend[]>(`${LS_FRIENDS_PREFIX}${uid}`, []);
  const next = [...current.filter((f) => f.friendUid !== friend.friendUid), friend];
  safeWriteJson(`${LS_FRIENDS_PREFIX}${uid}`, next);

  if (isCloud && !isSample) {
    const path = `users/${uid}/diaryFriends/${friend.friendUid}`;
    try {
      await setDoc(doc(db, 'users', uid, 'diaryFriends', friend.friendUid), {
        friendUid: friend.friendUid,
        displayName: friend.displayName,
        publicKeySpki: friend.publicKeySpki,
        inviteCode: friend.inviteCode,
        addedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, path);
    }
  }

  return friend;
}

export async function removeDiaryFriend(
  uid: string,
  friendUid: string,
  isCloud: boolean,
  isSample = false
): Promise<void> {
  const current = safeReadJson<DiaryFriend[]>(`${LS_FRIENDS_PREFIX}${uid}`, []);
  safeWriteJson(
    `${LS_FRIENDS_PREFIX}${uid}`,
    current.filter((f) => f.friendUid !== friendUid)
  );

  if (isCloud && !isSample) {
    const path = `users/${uid}/diaryFriends/${friendUid}`;
    try {
      await deleteDoc(doc(db, 'users', uid, 'diaryFriends', friendUid));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, path);
    }
  }
}

// ---------- Encrypted Diary Entries ----------

function mapFirestoreEntry(d: Record<string, unknown>): EncryptedDiaryRecord {
  return {
    id: String(d.id),
    ownerUid: String(d.ownerUid),
    ownerName: String(d.ownerName || 'Friend'),
    date: String(d.date),
    visibility: (d.visibility as EncryptedDiaryRecord['visibility']) || 'private',
    shareScope: (d.shareScope as EncryptedDiaryRecord['shareScope']) || 'none',
    sharedBlockIds: Array.isArray(d.sharedBlockIds) ? (d.sharedBlockIds as string[]) : [],
    ownerCiphertext: String(d.ownerCiphertext || ''),
    ownerIv: String(d.ownerIv || ''),
    ownerWrappedKey: String(d.ownerWrappedKey || ''),
    sharedCiphertext: String(d.sharedCiphertext || ''),
    sharedIv: String(d.sharedIv || ''),
    recipientUids: Array.isArray(d.recipientUids) ? (d.recipientUids as string[]) : [],
    recipientWrappedKeys:
      d.recipientWrappedKeys && typeof d.recipientWrappedKeys === 'object'
        ? (d.recipientWrappedKeys as Record<string, string>)
        : {},
    hasPhotos: Boolean(d.hasPhotos),
    hasVoice: Boolean(d.hasVoice),
    hasSketches: Boolean(d.hasSketches),
    createdAtMs: tsToMs(d.createdAt, Date.now()),
    updatedAtMs: tsToMs(d.updatedAt, Date.now()),
  };
}

export async function loadEncryptedDiaryEntries(
  uid: string,
  isCloud: boolean
): Promise<EncryptedDiaryRecord[]> {
  const localRecords = safeReadJson<EncryptedDiaryRecord[]>(`${LS_ENTRIES_PREFIX}${uid}`, []);
  if (!isCloud) return localRecords;

  const byId = new Map<string, EncryptedDiaryRecord>();
  // Include any local sample shared letter for preview continuity
  for (const r of localRecords) {
    if (r.ownerUid.startsWith('sample-friend-')) {
      byId.set(r.id, r);
    }
  }

  try {
    const ownSnap = await getDocs(
      query(collection(db, 'diaryEntries'), where('ownerUid', '==', uid), limit(250))
    );
    for (const s of ownSnap.docs) {
      byId.set(s.id, mapFirestoreEntry(s.data() as Record<string, unknown>));
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'diaryEntries(own)');
  }

  try {
    const sharedSnap = await getDocs(
      query(collection(db, 'diaryEntries'), where('recipientUids', 'array-contains', uid), limit(250))
    );
    for (const s of sharedSnap.docs) {
      byId.set(s.id, mapFirestoreEntry(s.data() as Record<string, unknown>));
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'diaryEntries(shared)');
  }

  return Array.from(byId.values());
}

export async function saveEncryptedDiaryEntry(
  uid: string,
  record: EncryptedDiaryRecord,
  isCloud: boolean,
  isExisting: boolean
): Promise<void> {
  const localRecords = safeReadJson<EncryptedDiaryRecord[]>(`${LS_ENTRIES_PREFIX}${uid}`, []);
  const nextLocal = [...localRecords.filter((r) => r.id !== record.id), record];
  safeWriteJson(`${LS_ENTRIES_PREFIX}${uid}`, nextLocal);

  if (!isCloud) return;

  const path = `diaryEntries/${record.id}`;
  try {
    if (isExisting) {
      await updateDoc(doc(db, 'diaryEntries', record.id), {
        date: record.date,
        visibility: record.visibility,
        shareScope: record.shareScope,
        sharedBlockIds: record.sharedBlockIds,
        ownerCiphertext: record.ownerCiphertext,
        ownerIv: record.ownerIv,
        ownerWrappedKey: record.ownerWrappedKey,
        sharedCiphertext: record.sharedCiphertext,
        sharedIv: record.sharedIv,
        recipientUids: record.recipientUids,
        recipientWrappedKeys: record.recipientWrappedKeys,
        hasPhotos: record.hasPhotos,
        hasVoice: record.hasVoice,
        hasSketches: record.hasSketches,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(doc(db, 'diaryEntries', record.id), {
        id: record.id,
        ownerUid: record.ownerUid,
        ownerName: record.ownerName,
        date: record.date,
        visibility: record.visibility,
        shareScope: record.shareScope,
        sharedBlockIds: record.sharedBlockIds,
        ownerCiphertext: record.ownerCiphertext,
        ownerIv: record.ownerIv,
        ownerWrappedKey: record.ownerWrappedKey,
        sharedCiphertext: record.sharedCiphertext,
        sharedIv: record.sharedIv,
        recipientUids: record.recipientUids,
        recipientWrappedKeys: record.recipientWrappedKeys,
        hasPhotos: record.hasPhotos,
        hasVoice: record.hasVoice,
        hasSketches: record.hasSketches,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, isExisting ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function deleteEncryptedDiaryEntry(
  uid: string,
  entryId: string,
  isCloud: boolean
): Promise<void> {
  const localRecords = safeReadJson<EncryptedDiaryRecord[]>(`${LS_ENTRIES_PREFIX}${uid}`, []);
  safeWriteJson(
    `${LS_ENTRIES_PREFIX}${uid}`,
    localRecords.filter((r) => r.id !== entryId)
  );

  if (!isCloud) return;
  const path = `diaryEntries/${entryId}`;
  try {
    await deleteDoc(doc(db, 'diaryEntries', entryId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ---------- Encrypted Shared-Entry Interactions (Reactions & Short Replies) ----------

export async function loadEntryInteractions(
  uid: string,
  entryId: string,
  isCloud: boolean,
  isLocalSampleEntry = false
): Promise<EncryptedDiaryInteraction[]> {
  const allLocal = safeReadJson<Record<string, EncryptedDiaryInteraction[]>>(
    `${LS_INTERACTIONS_PREFIX}${uid}`,
    {}
  );
  if (!isCloud || isLocalSampleEntry) {
    return allLocal[entryId] || [];
  }

  const path = `diaryEntries/${entryId}/interactions`;
  try {
    const snap = await getDocs(
      query(collection(db, 'diaryEntries', entryId, 'interactions'), limit(100))
    );
    return snap.docs.map((s) => {
      const d = s.data();
      return {
        id: String(d.id),
        entryId: String(d.entryId),
        authorUid: String(d.authorUid),
        authorName: String(d.authorName),
        kind: d.kind === 'reply' ? 'reply' : 'reaction',
        ciphertext: String(d.ciphertext),
        iv: String(d.iv),
        createdAtMs: tsToMs(d.createdAt, Date.now()),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveEncryptedInteraction(
  uid: string,
  interaction: EncryptedDiaryInteraction,
  isCloud: boolean,
  isLocalSampleEntry = false
): Promise<void> {
  const allLocal = safeReadJson<Record<string, EncryptedDiaryInteraction[]>>(
    `${LS_INTERACTIONS_PREFIX}${uid}`,
    {}
  );
  const existing = allLocal[interaction.entryId] || [];
  allLocal[interaction.entryId] = [...existing, interaction];
  safeWriteJson(`${LS_INTERACTIONS_PREFIX}${uid}`, allLocal);

  if (!isCloud || isLocalSampleEntry) return;

  const path = `diaryEntries/${interaction.entryId}/interactions/${interaction.id}`;
  try {
    await setDoc(doc(db, 'diaryEntries', interaction.entryId, 'interactions', interaction.id), {
      id: interaction.id,
      entryId: interaction.entryId,
      authorUid: interaction.authorUid,
      authorName: interaction.authorName,
      kind: interaction.kind,
      ciphertext: interaction.ciphertext,
      iv: interaction.iv,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

// ---------- Local Preview Sample Circle Friend (Real E2EE with User's Public Key) ----------

export async function seedSampleCircleFriendIfNeeded(
  ownerUid: string,
  ownerPublicKeySpki: string
): Promise<void> {
  const friends = safeReadJson<DiaryFriend[]>(`${LS_FRIENDS_PREFIX}${ownerUid}`, []);
  if (friends.length > 0) return;

  // Generate a genuine RSA-OAEP keypair for sample friend Maya Lin so sharing encryption is 100% real
  const mayaRsa = await generateRsaIdentityKeyPair();
  const mayaPublicSpki = mayaRsa.publicKeySpki;
  const mayaDmk = await generateAesKey();

  const mayaFriend: DiaryFriend = {
    friendUid: 'sample-friend-maya',
    displayName: 'Maya Lin (Sample friend)',
    publicKeySpki: mayaPublicSpki,
    inviteCode: 'FOLIO-MAYA-8421',
    addedAtMs: Date.now() - 86_400_000,
    isSample: true,
  };
  safeWriteJson(`${LS_FRIENDS_PREFIX}${ownerUid}`, [mayaFriend]);

  // Create one real E2EE shared letter from Maya encrypted for the user's real RSA public key
  const yesterday = new Date(Date.now() - 86_400_000);
  const dateStr = `${yesterday.getFullYear()}-${String(yesterday.getMonth() + 1).padStart(2, '0')}-${String(yesterday.getDate()).padStart(2, '0')}`;
  const letterPayload: DiaryEntryPayload = {
    title: 'Postcard from the late train',
    date: dateStr,
    createdTimeIso: yesterday.toISOString(),
    blocks: [
      {
        id: 'maya-block-1',
        type: 'text',
        content:
          '## Quiet evening notes\n\nI finally got a window seat on the 7:40 train and watched the streetlights blur into long amber threads across the wet glass.\n\n> Funny how a twenty-minute ride with your phone tucked away can feel like an entire afternoon.\n\n- Bought two cardamom buns for tomorrow morning\n- Finished the chapter we talked about last Sunday',
      },
      {
        id: 'maya-block-2',
        type: 'text',
        content:
          'Thought you might enjoy this little note on your **Shared with me** shelf. Everything here was encrypted in your browser with your public key—feel free to leave a reaction or a short reply below, or remove me from your Circle whenever you add real friends.',
      },
    ],
  };

  const ownerEnc = await encryptForOwner(letterPayload, mayaDmk);
  const sharedEnc = await encryptSharedCopy({
    payload: letterPayload,
    ownerUid: mayaFriend.friendUid,
    ownerPublicKeySpki: mayaPublicSpki,
    recipients: [{ uid: ownerUid, publicKeySpki: ownerPublicKeySpki }],
  });

  const letterId = 'sample-letter-maya-1';
  const record: EncryptedDiaryRecord = {
    id: letterId,
    ownerUid: mayaFriend.friendUid,
    ownerName: 'Maya Lin',
    date: dateStr,
    visibility: 'specific',
    shareScope: 'all',
    sharedBlockIds: letterPayload.blocks.map((b) => b.id),
    ownerCiphertext: ownerEnc.ownerCiphertext,
    ownerIv: ownerEnc.ownerIv,
    ownerWrappedKey: ownerEnc.ownerWrappedKey,
    sharedCiphertext: sharedEnc.sharedCiphertext,
    sharedIv: sharedEnc.sharedIv,
    recipientUids: [ownerUid],
    recipientWrappedKeys: sharedEnc.recipientWrappedKeys,
    hasPhotos: false,
    hasVoice: false,
    hasSketches: false,
    createdAtMs: yesterday.getTime(),
    updatedAtMs: yesterday.getTime(),
  };

  const entries = safeReadJson<EncryptedDiaryRecord[]>(`${LS_ENTRIES_PREFIX}${ownerUid}`, []);
  if (!entries.some((e) => e.id === letterId)) {
    safeWriteJson(`${LS_ENTRIES_PREFIX}${ownerUid}`, [...entries, record]);
  }

  // Add one initial encrypted reaction from Maya using the same real shareKey
  const initialReactionEnc = await encryptInteractionContent(
    { emoji: '☕' },
    sharedEnc.shareKeyBase64
  );
  const allInteractions = safeReadJson<Record<string, EncryptedDiaryInteraction[]>>(
    `${LS_INTERACTIONS_PREFIX}${ownerUid}`,
    {}
  );
  if (!allInteractions[letterId]) {
    allInteractions[letterId] = [
      {
        id: 'sample-react-1',
        entryId: letterId,
        authorUid: mayaFriend.friendUid,
        authorName: 'Maya Lin',
        kind: 'reaction',
        ciphertext: initialReactionEnc.ciphertext,
        iv: initialReactionEnc.iv,
        createdAtMs: yesterday.getTime() + 60_000,
      },
    ];
    safeWriteJson(`${LS_INTERACTIONS_PREFIX}${ownerUid}`, allInteractions);
  }
}
