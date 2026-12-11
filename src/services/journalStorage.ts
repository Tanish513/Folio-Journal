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
import { buildSampleEntries } from '../utils/seedData';
import { DEFAULT_THEME, isThemeId } from '../utils/themes';

const LOCAL_ENTRIES_KEY = 'folio.journal.entries.v1';
const LOCAL_HABITS_KEY = 'folio.journal.habits.v1';
const LOCAL_SEEDED_KEY = 'folio.journal.seeded.v1';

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

export function loadLocalEntries(todayIso: string): JournalEntry[] {
  try {
    const raw = localStorage.getItem(LOCAL_ENTRIES_KEY);
    const wasSeeded = localStorage.getItem(LOCAL_SEEDED_KEY) === '1';
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        return parsed.map((item) => sanitizeEntry(item as JournalEntry));
      }
    }
    if (!wasSeeded) {
      const seeded = buildSampleEntries(todayIso);
      localStorage.setItem(LOCAL_ENTRIES_KEY, JSON.stringify(seeded));
      localStorage.setItem(LOCAL_SEEDED_KEY, '1');
      return seeded;
    }
  } catch {
    return buildSampleEntries(todayIso);
  }
  return [];
}

export function saveLocalEntries(entries: JournalEntry[]): void {
  try {
    localStorage.setItem(LOCAL_ENTRIES_KEY, JSON.stringify(entries));
    localStorage.setItem(LOCAL_SEEDED_KEY, '1');
  } catch {
    // Ignore storage write errors
  }
}

export function clearAllLocalJournalData(options: { keepSeedSentinel?: boolean } = {}): void {
  try {
    localStorage.removeItem(LOCAL_ENTRIES_KEY);
    localStorage.removeItem(LOCAL_HABITS_KEY);
    if (options.keepSeedSentinel) {
      localStorage.setItem(LOCAL_SEEDED_KEY, '1');
    } else {
      localStorage.removeItem(LOCAL_SEEDED_KEY);
    }
  } catch {
    // Ignore storage errors
  }
}

// ---- Firestore Cloud Persistence (Owner-only private sync) ----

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

export async function fetchCloudEntries(uid: string): Promise<JournalEntry[]> {
  const path = `users/${uid}/entries`;
  try {
    const q = query(
      collection(db, 'users', uid, 'entries'),
      where('uid', '==', uid),
      limit(365)
    );
    const snapshot = await getDocs(q);
    const results: JournalEntry[] = snapshot.docs.map((docSnap) => {
      const d = docSnap.data();
      const createdAtMs = d.createdAt instanceof Timestamp ? d.createdAt.toMillis() : undefined;
      const updatedAtMs = d.updatedAt instanceof Timestamp ? d.updatedAt.toMillis() : undefined;
      return sanitizeEntry({
        date: typeof d.date === 'string' ? d.date : docSnap.id,
        title: typeof d.title === 'string' ? d.title : '',
        body: typeof d.body === 'string' ? d.body : '',
        highlight: typeof d.highlight === 'string' ? d.highlight : '',
        prompt: typeof d.prompt === 'string' ? d.prompt : '',
        mood: typeof d.mood === 'number' ? d.mood : 3,
        energy: typeof d.energy === 'number' ? d.energy : 3,
        sleepHours: typeof d.sleepHours === 'number' ? d.sleepHours : 7,
        completedHabits: Array.isArray(d.completedHabits) ? d.completedHabits.map(String) : [],
        tags: Array.isArray(d.tags) ? d.tags.map(String) : [],
        isMilestone: Boolean(d.isMilestone),
        createdAtMs,
        updatedAtMs,
      });
    });
    return results.sort((a, b) => b.date.localeCompare(a.date));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function upsertCloudEntry(uid: string, entry: JournalEntry): Promise<JournalEntry> {
  const clean = sanitizeEntry(entry);
  const path = `users/${uid}/entries/${clean.date}`;
  const ref = doc(db, 'users', uid, 'entries', clean.date);

  try {
    const existingSnap = await getDoc(ref);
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
        isMilestone: clean.isMilestone,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    return { ...clean, isSample: false, updatedAtMs: Date.now() };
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

export async function seedCloudSampleEntries(uid: string, todayIso: string): Promise<JournalEntry[]> {
  const samples = buildSampleEntries(todayIso).slice(0, 10); // Quota-efficient <= 10 docs
  const path = `users/${uid}/entries`;
  try {
    const batch = writeBatch(db);
    for (const raw of samples) {
      const clean = sanitizeEntry(raw);
      const ref = doc(db, 'users', uid, 'entries', clean.date);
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
        isMilestone: clean.isMilestone,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    batch.update(doc(db, 'users', uid), {
      demoSeeded: true,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
    return samples;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}
