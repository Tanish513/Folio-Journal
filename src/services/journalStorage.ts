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
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import {
  BLUEPRINT_LIMITS,
  DEFAULT_HABITS,
  type JournalEntry,
  type ThemeId,
  type UserProfile,
} from '../types/journal';
import { sanitizeEntry, sanitizeStringList } from '../utils/analytics';
import { parseStoredEntries, removeSyncedDatesFromLocal } from '../utils/entrySync';
import {
  decryptJournalEntryPayload,
  encryptJournalEntryPayload,
  isEncryptedJournalDoc,
  type StoredLocalEncryptedJournalRecord,
} from '../utils/journalCrypto';
import { buildSampleEntries } from '../utils/seedData';
import { DEFAULT_THEME, isThemeId } from '../utils/themes';

const LOCAL_ENTRIES_KEY = 'folio.journal.entries.v1';
const LOCAL_ENCRYPTED_ENTRIES_KEY = 'folio.journal.encrypted.v1';
const LOCAL_HABITS_KEY = 'folio.journal.habits.v1';
const LOCAL_SEEDED_KEY = 'folio.journal.seeded.v1';
const CLOUD_CACHE_PREFIX = 'folio.journal.cloudCache.v1.';

export interface CloudEntriesFetchResult {
  entries: JournalEntry[];
  encryptedCount: number;
  plaintextCount: number;
  lockedEncryptedCount: number;
  failedDecryptCount: number;
}

// ---- Local Preview Persistence (for instant use before Google sign-in) ----

export function loadLocalHabits(): string[] {
  try {
    const raw = localStorage.getItem(LOCAL_HABITS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        const cleaned = sanitizeStringList(parsed.map(String), BLUEPRINT_LIMITS.HABITS_MAX);
        if (cleaned.length > 0) return cleaned;
      }
    }
  } catch {
    // Fallback to defaults
  }
  return [...DEFAULT_HABITS];
}

export function saveLocalHabits(habits: string[]): string[] {
  const cleaned = sanitizeStringList(habits, BLUEPRINT_LIMITS.HABITS_MAX);
  try {
    localStorage.setItem(LOCAL_HABITS_KEY, JSON.stringify(cleaned));
  } catch {
    // Ignore quota errors
  }
  return cleaned;
}

/**
 * Pure read-only lookup of plaintext entries currently stored in anonymous localStorage.
 * Never mutates localStorage or seeds sample entries (safe for render/useMemo and sign-in sync checks).
 */
export function readStoredLocalEntries(): JournalEntry[] {
  try {
    const raw = localStorage.getItem(LOCAL_ENTRIES_KEY);
    return parseStoredEntries(raw) ?? [];
  } catch {
    return [];
  }
}

export function loadLocalEntries(todayIso: string): JournalEntry[] {
  try {
    const raw = localStorage.getItem(LOCAL_ENTRIES_KEY);
    const wasSeeded = localStorage.getItem(LOCAL_SEEDED_KEY) === '1';
    const parsed = parseStoredEntries(raw);
    if (parsed !== null) {
      return parsed;
    }
    // If the user already has local E2EE records, do not re-seed plaintext sample entries
    if (loadLocalEncryptedRecords().length > 0) {
      return [];
    }
    if (!wasSeeded) {
      const seeded = buildSampleEntries(todayIso);
      try {
        localStorage.setItem(LOCAL_ENTRIES_KEY, JSON.stringify(seeded));
        localStorage.setItem(LOCAL_SEEDED_KEY, '1');
      } catch {
        // Ignore storage write errors in restricted browsing modes
      }
      return seeded;
    }
  } catch {
    return buildSampleEntries(todayIso);
  }
  return [];
}

export function saveLocalEntries(entries: JournalEntry[]): boolean {
  try {
    localStorage.setItem(LOCAL_ENTRIES_KEY, JSON.stringify(entries));
    localStorage.setItem(LOCAL_SEEDED_KEY, '1');
    return true;
  } catch {
    return false;
  }
}

export function clearLocalPlaintextEntries(): void {
  try {
    localStorage.removeItem(LOCAL_ENTRIES_KEY);
    localStorage.setItem(LOCAL_SEEDED_KEY, '1');
  } catch {
    // Ignore storage errors
  }
}

// ---- Local End-to-End Encrypted Journal Records (AES-256-GCM on-device) ----

export function loadLocalEncryptedRecords(): StoredLocalEncryptedJournalRecord[] {
  try {
    const raw = localStorage.getItem(LOCAL_ENCRYPTED_ENTRIES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is StoredLocalEncryptedJournalRecord =>
        Boolean(
          item &&
            typeof item === 'object' &&
            typeof (item as StoredLocalEncryptedJournalRecord).date === 'string' &&
            BLUEPRINT_LIMITS.DATE_PATTERN.test((item as StoredLocalEncryptedJournalRecord).date) &&
            isEncryptedJournalDoc(item as Record<string, unknown>)
        )
    );
  } catch {
    return [];
  }
}

export function saveLocalEncryptedRecords(records: StoredLocalEncryptedJournalRecord[]): boolean {
  try {
    localStorage.setItem(LOCAL_ENCRYPTED_ENTRIES_KEY, JSON.stringify(records));
    localStorage.setItem(LOCAL_SEEDED_KEY, '1');
    return true;
  } catch {
    return false;
  }
}

export function clearLocalEncryptedRecords(): void {
  try {
    localStorage.removeItem(LOCAL_ENCRYPTED_ENTRIES_KEY);
  } catch {
    // Ignore storage errors
  }
}

/**
 * Removes personal entries whose dates are already persisted (or deleted) in cloud
 * from anonymous localStorage so they are not re-uploaded on subsequent sign-ins.
 */
export function pruneLocalSyncedEntries(dates: string[]): void {
  if (dates.length === 0) return;
  try {
    const raw = localStorage.getItem(LOCAL_ENTRIES_KEY);
    const current = parseStoredEntries(raw);
    if (current && current.length > 0) {
      const next = removeSyncedDatesFromLocal(current, new Set(dates));
      if (next.length !== current.length) {
        localStorage.setItem(LOCAL_ENTRIES_KEY, JSON.stringify(next));
        localStorage.setItem(LOCAL_SEEDED_KEY, '1');
      }
    }
    const enc = loadLocalEncryptedRecords();
    if (enc.length > 0) {
      const dateSet = new Set(dates);
      const nextEnc = enc.filter((r) => !dateSet.has(r.date));
      if (nextEnc.length !== enc.length) {
        saveLocalEncryptedRecords(nextEnc);
      }
    }
  } catch {
    // Ignore storage errors
  }
}

// ---- Per-user local cache of signed-in cloud entries (disabled when E2EE is enabled) ----

export function loadCloudCacheEntries(uid: string): JournalEntry[] {
  if (!uid) return [];
  try {
    const raw = localStorage.getItem(`${CLOUD_CACHE_PREFIX}${uid}`);
    const parsed = parseStoredEntries(raw);
    return parsed ? parsed.map((e) => ({ ...e, isSample: false })) : [];
  } catch {
    return [];
  }
}

export function saveCloudCacheEntries(uid: string, entries: JournalEntry[]): boolean {
  if (!uid) return false;
  try {
    const clean = entries.filter((e) => !e.isSample && !e.isEncrypted);
    if (clean.length === 0) {
      localStorage.removeItem(`${CLOUD_CACHE_PREFIX}${uid}`);
      return true;
    }
    localStorage.setItem(`${CLOUD_CACHE_PREFIX}${uid}`, JSON.stringify(clean));
    return true;
  } catch {
    return false;
  }
}

export function clearCloudCacheEntries(uid?: string): void {
  try {
    if (uid) {
      localStorage.removeItem(`${CLOUD_CACHE_PREFIX}${uid}`);
      return;
    }
    const keysToRemove: string[] = [];
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (key && key.startsWith(CLOUD_CACHE_PREFIX)) {
        keysToRemove.push(key);
      }
    }
    for (const key of keysToRemove) {
      localStorage.removeItem(key);
    }
  } catch {
    // Ignore storage errors
  }
}

export function clearAllLocalJournalData(options: { keepSeedSentinel?: boolean } = {}): void {
  try {
    localStorage.removeItem(LOCAL_ENTRIES_KEY);
    localStorage.removeItem(LOCAL_ENCRYPTED_ENTRIES_KEY);
    localStorage.removeItem(LOCAL_HABITS_KEY);
    clearCloudCacheEntries();
    if (options.keepSeedSentinel) {
      localStorage.setItem(LOCAL_SEEDED_KEY, '1');
    } else {
      localStorage.removeItem(LOCAL_SEEDED_KEY);
    }
  } catch {
    // Ignore storage errors
  }
}

// ---- Firestore Cloud Persistence (Owner-only private sync with optional zero-knowledge E2EE) ----

export async function ensureUserProfile(
  uid: string,
  displayName: string,
  preferredTheme: ThemeId
): Promise<UserProfile> {
  const path = `users/${uid}`;
  const ref = doc(db, 'users', uid);
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      const data = snap.data();
      return {
        uid,
        displayName: typeof data.displayName === 'string' ? data.displayName : displayName,
        theme: isThemeId(data.theme) ? data.theme : DEFAULT_THEME,
        habits: Array.isArray(data.habits)
          ? sanitizeStringList(data.habits.map(String), BLUEPRINT_LIMITS.HABITS_MAX)
          : [...DEFAULT_HABITS],
        demoSeeded: Boolean(data.demoSeeded),
      };
    }

    const safeDisplayName = displayName.trim().slice(0, BLUEPRINT_LIMITS.DISPLAY_NAME_MAX);
    const initialHabits = loadLocalHabits();
    const safeTheme: ThemeId = isThemeId(preferredTheme) ? preferredTheme : DEFAULT_THEME;

    await setDoc(ref, {
      uid,
      displayName: safeDisplayName,
      theme: safeTheme,
      habits: initialHabits,
      demoSeeded: false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    return {
      uid,
      displayName: safeDisplayName,
      theme: safeTheme,
      habits: initialHabits,
      demoSeeded: false,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function updateUserProfileFields(
  uid: string,
  updates: Partial<Pick<UserProfile, 'theme' | 'habits' | 'displayName' | 'demoSeeded'>>
): Promise<void> {
  const path = `users/${uid}`;
  const ref = doc(db, 'users', uid);
  const payload: Record<string, unknown> = { updatedAt: serverTimestamp() };

  if (updates.theme !== undefined && isThemeId(updates.theme)) {
    payload.theme = updates.theme;
  }
  if (updates.habits !== undefined) {
    payload.habits = sanitizeStringList(updates.habits, BLUEPRINT_LIMITS.HABITS_MAX);
  }
  if (updates.displayName !== undefined) {
    payload.displayName = updates.displayName.trim().slice(0, BLUEPRINT_LIMITS.DISPLAY_NAME_MAX);
  }
  if (updates.demoSeeded !== undefined) {
    payload.demoSeeded = Boolean(updates.demoSeeded);
  }

  try {
    await updateDoc(ref, payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

function hydratePlaintextDoc(
  docId: string,
  d: Record<string, unknown>
): JournalEntry {
  const createdAtMs = d.createdAt instanceof Timestamp ? d.createdAt.toMillis() : undefined;
  const updatedAtMs = d.updatedAt instanceof Timestamp ? d.updatedAt.toMillis() : undefined;
  return sanitizeEntry({
    date: typeof d.date === 'string' ? d.date : docId,
    title: typeof d.title === 'string' ? d.title : '',
    body: typeof d.body === 'string' ? d.body : '',
    highlight: typeof d.highlight === 'string' ? d.highlight : '',
    prompt: typeof d.prompt === 'string' ? d.prompt : '',
    mood: typeof d.mood === 'number' ? d.mood : 3,
    energy: typeof d.energy === 'number' ? d.energy : 3,
    sleepHours: typeof d.sleepHours === 'number' ? d.sleepHours : 7,
    completedHabits: Array.isArray(d.completedHabits) ? d.completedHabits.map(String) : [],
    tags: Array.isArray(d.tags) ? d.tags.map(String) : [],
    logs: Array.isArray(d.logs) ? (d.logs as JournalEntry['logs']) : [],
    tasks: Array.isArray(d.tasks) ? (d.tasks as JournalEntry['tasks']) : [],
    isMilestone: Boolean(d.isMilestone),
    isSample: false,
    isEncrypted: false,
    createdAtMs,
    updatedAtMs,
  });
}

export async function fetchCloudEntries(
  uid: string,
  dmk?: CryptoKey | null
): Promise<CloudEntriesFetchResult> {
  const path = `users/${uid}/entries`;
  try {
    const q = query(
      collection(db, 'users', uid, 'entries'),
      where('uid', '==', uid),
      limit(365)
    );
    const snapshot = await getDocs(q);
    const results: JournalEntry[] = [];
    let encryptedCount = 0;
    let plaintextCount = 0;
    let lockedEncryptedCount = 0;
    let failedDecryptCount = 0;

    for (const docSnap of snapshot.docs) {
      const d = docSnap.data() as Record<string, unknown>;
      const date = typeof d.date === 'string' ? d.date : docSnap.id;
      const createdAtMs = d.createdAt instanceof Timestamp ? d.createdAt.toMillis() : undefined;
      const updatedAtMs = d.updatedAt instanceof Timestamp ? d.updatedAt.toMillis() : undefined;

      if (isEncryptedJournalDoc(d)) {
        encryptedCount += 1;
        if (!dmk) {
          lockedEncryptedCount += 1;
          continue;
        }
        try {
          const decrypted = await decryptJournalEntryPayload(d, uid, date, dmk, {
            createdAtMs,
            updatedAtMs,
          });
          results.push(decrypted);
        } catch {
          failedDecryptCount += 1;
        }
      } else {
        plaintextCount += 1;
        results.push(hydratePlaintextDoc(docSnap.id, d));
      }
    }

    return {
      entries: results.sort((a, b) => b.date.localeCompare(a.date)),
      encryptedCount,
      plaintextCount,
      lockedEncryptedCount,
      failedDecryptCount,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function upsertCloudEntry(
  uid: string,
  entry: JournalEntry,
  dmk?: CryptoKey | null
): Promise<JournalEntry> {
  const clean = sanitizeEntry(entry);
  const path = `users/${uid}/entries/${clean.date}`;
  const ref = doc(db, 'users', uid, 'entries', clean.date);

  try {
    const existingSnap = await getDoc(ref);

    if (dmk) {
      const envelope = await encryptJournalEntryPayload(clean, uid, dmk);
      if (existingSnap.exists()) {
        const existingData = existingSnap.data() as Record<string, unknown>;
        if (isEncryptedJournalDoc(existingData)) {
          await updateDoc(ref, {
            encVersion: envelope.encVersion,
            ciphertext: envelope.ciphertext,
            iv: envelope.iv,
            updatedAt: serverTimestamp(),
          });
        } else {
          // One-way E2EE migration replacing legacy plaintext document while preserving immutable createdAt
          await setDoc(ref, {
            uid,
            date: clean.date,
            encrypted: true,
            encVersion: envelope.encVersion,
            ciphertext: envelope.ciphertext,
            iv: envelope.iv,
            createdAt: existingData.createdAt ?? serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
      } else {
        await setDoc(ref, {
          uid,
          date: clean.date,
          encrypted: true,
          encVersion: envelope.encVersion,
          ciphertext: envelope.ciphertext,
          iv: envelope.iv,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      return { ...clean, isSample: false, isEncrypted: true, updatedAtMs: Date.now() };
    }

    // Legacy plaintext mode (only when no unlocked E2EE Vault key is active)
    if (existingSnap.exists()) {
      await updateDoc(ref, {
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
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        uid,
        date: clean.date,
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
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    return { ...clean, isSample: false, isEncrypted: false, updatedAtMs: Date.now() };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

/**
 * Re-encrypts all existing legacy plaintext cloud Journal entries in-place using AES-256-GCM,
 * replacing plaintext fields with zero-knowledge ciphertext envelopes while preserving createdAt.
 */
export async function migratePlaintextCloudEntriesToEncrypted(
  uid: string,
  dmk: CryptoKey
): Promise<{ migratedCount: number; failedCount: number }> {
  const path = `users/${uid}/entries`;
  try {
    const q = query(
      collection(db, 'users', uid, 'entries'),
      where('uid', '==', uid),
      limit(365)
    );
    const snapshot = await getDocs(q);
    let migratedCount = 0;
    let failedCount = 0;

    for (const docSnap of snapshot.docs) {
      const d = docSnap.data() as Record<string, unknown>;
      if (isEncryptedJournalDoc(d)) continue;
      try {
        const entry = hydratePlaintextDoc(docSnap.id, d);
        const envelope = await encryptJournalEntryPayload(entry, uid, dmk);
        await setDoc(docSnap.ref, {
          uid,
          date: entry.date,
          encrypted: true,
          encVersion: envelope.encVersion,
          ciphertext: envelope.ciphertext,
          iv: envelope.iv,
          createdAt: d.createdAt ?? serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        migratedCount += 1;
      } catch (err) {
        console.error('Failed to encrypt legacy cloud entry:', docSnap.id, err);
        failedCount += 1;
      }
    }

    return { migratedCount, failedCount };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteCloudEntry(uid: string, date: string): Promise<void> {
  const path = `users/${uid}/entries/${date}`;
  const ref = doc(db, 'users', uid, 'entries', date);
  try {
    await deleteDoc(ref);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function deleteAllCloudEntries(uid: string): Promise<number> {
  const path = `users/${uid}/entries`;
  try {
    const q = query(
      collection(db, 'users', uid, 'entries'),
      where('uid', '==', uid),
      limit(400)
    );
    const snapshot = await getDocs(q);
    if (snapshot.empty) return 0;
    const batch = writeBatch(db);
    for (const docSnap of snapshot.docs) {
      batch.delete(docSnap.ref);
    }
    await batch.commit();
    return snapshot.size;
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function seedCloudSampleEntries(
  uid: string,
  todayIso: string,
  dmk?: CryptoKey | null
): Promise<JournalEntry[]> {
  const samples = buildSampleEntries(todayIso).slice(0, 10); // Quota-efficient <= 10 docs
  const path = `users/${uid}/entries`;
  try {
    const batch = writeBatch(db);
    const savedSamples: JournalEntry[] = [];
    for (const raw of samples) {
      const clean = sanitizeEntry(raw);
      const ref = doc(db, 'users', uid, 'entries', clean.date);
      if (dmk) {
        const envelope = await encryptJournalEntryPayload(clean, uid, dmk);
        batch.set(ref, {
          uid,
          date: clean.date,
          encrypted: true,
          encVersion: envelope.encVersion,
          ciphertext: envelope.ciphertext,
          iv: envelope.iv,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        savedSamples.push({ ...clean, isSample: false, isEncrypted: true });
      } else {
        batch.set(ref, {
          uid,
          date: clean.date,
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
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        savedSamples.push({ ...clean, isSample: false, isEncrypted: false });
      }
    }
    batch.update(doc(db, 'users', uid), {
      demoSeeded: true,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
    return savedSamples;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}
