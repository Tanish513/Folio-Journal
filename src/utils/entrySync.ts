import { BLUEPRINT_LIMITS, type JournalEntry } from '../types/journal';
import { sanitizeEntry } from './analytics';

/**
 * Safely parse a JSON string of JournalEntry records from storage.
 * Malformed individual items are skipped rather than discarding valid entries.
 * Duplicates by date are collapsed (personal entries win over samples, newer wins on ties).
 */
export function parseStoredEntries(raw: string | null): JournalEntry[] | null {
  if (!raw) return null;
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!Array.isArray(parsed)) return null;

  const byDate = new Map<string, JournalEntry>();
  for (const item of parsed) {
    if (!item || typeof item !== 'object') continue;
    const clean = sanitizeEntry(item as JournalEntry);
    if (!BLUEPRINT_LIMITS.DATE_PATTERN.test(clean.date)) continue;

    const existing = byDate.get(clean.date);
    if (!existing) {
      byDate.set(clean.date, clean);
      continue;
    }

    // Prefer personal entry over sample; otherwise prefer newer updatedAtMs
    if (existing.isSample && !clean.isSample) {
      byDate.set(clean.date, clean);
    } else if (!existing.isSample && clean.isSample) {
      continue;
    } else if ((clean.updatedAtMs ?? 0) >= (existing.updatedAtMs ?? 0)) {
      byDate.set(clean.date, clean);
    }
  }

  return Array.from(byDate.values()).sort((a, b) => b.date.localeCompare(a.date));
}

/**
 * Insert or replace a saved entry by date and return a freshly sorted list (newest first).
 */
export function upsertEntryInList(
  entries: JournalEntry[],
  saved: JournalEntry
): JournalEntry[] {
  const normalized: JournalEntry = {
    ...sanitizeEntry(saved),
    isSample: false,
  };
  const others = entries.filter((e) => e.date !== normalized.date);
  return [normalized, ...others].sort((a, b) => b.date.localeCompare(a.date));
}

export interface ReconcileCloudHydrationParams {
  cloudEntries: JournalEntry[];
  currentStateEntries: JournalEntry[];
  sessionSavedDates: ReadonlySet<string>;
  failedUploadEntries?: JournalEntry[];
}

/**
 * Reconciles freshly fetched Firestore entries with any entries saved during the
 * current session while cloud hydration was in flight, plus any local personal entries
 * that failed to upload so user-written entries are never silently dropped from UI state.
 */
export function reconcileCloudHydration({
  cloudEntries,
  currentStateEntries,
  sessionSavedDates,
  failedUploadEntries = [],
}: ReconcileCloudHydrationParams): JournalEntry[] {
  const byDate = new Map<string, JournalEntry>();

  for (const entry of cloudEntries) {
    byDate.set(entry.date, { ...entry, isSample: false });
  }

  // Keep any local personal entries that failed to upload on sign-in so they stay visible
  for (const entry of failedUploadEntries) {
    if (!entry.isSample && !byDate.has(entry.date)) {
      byDate.set(entry.date, { ...entry, isSample: false });
    }
  }

  // Preserve entries saved in this session during an in-flight sync so stale snapshots cannot clobber them
  for (const entry of currentStateEntries) {
    if (!sessionSavedDates.has(entry.date)) continue;
    const cloudVersion = byDate.get(entry.date);
    if (!cloudVersion || (entry.updatedAtMs ?? 0) >= (cloudVersion.updatedAtMs ?? 0)) {
      byDate.set(entry.date, { ...entry, isSample: false });
    }
  }

  return Array.from(byDate.values()).sort((a, b) => b.date.localeCompare(a.date));
}

export interface OfflineFallbackParams {
  cachedCloudEntries: JournalEntry[];
  localEntries: JournalEntry[];
  currentStateEntries: JournalEntry[];
  sessionSavedDates: ReadonlySet<string>;
}

/**
 * Builds the fallback entry list when a signed-in user cannot reach Firestore.
 * Prefers cached cloud entries + personal local entries + session saves so saved work
 * remains visible instead of falling back to starter samples alone.
 */
export function buildCloudOfflineFallback({
  cachedCloudEntries,
  localEntries,
  currentStateEntries,
  sessionSavedDates,
}: OfflineFallbackParams): JournalEntry[] {
  const byDate = new Map<string, JournalEntry>();

  for (const entry of cachedCloudEntries) {
    byDate.set(entry.date, { ...entry, isSample: false });
  }

  for (const entry of localEntries) {
    if (!entry.isSample && !byDate.has(entry.date)) {
      byDate.set(entry.date, { ...entry, isSample: false });
    }
  }

  for (const entry of currentStateEntries) {
    if (!entry.isSample || sessionSavedDates.has(entry.date)) {
      const existing = byDate.get(entry.date);
      if (!existing || (entry.updatedAtMs ?? 0) >= (existing.updatedAtMs ?? 0)) {
        byDate.set(entry.date, { ...entry, isSample: false });
      }
    }
  }

  return Array.from(byDate.values()).sort((a, b) => b.date.localeCompare(a.date));
}

/**
 * Removes personal entries whose dates have been confirmed synced (or deleted in cloud)
 * from the anonymous local storage list so they aren't resurrected on subsequent sign-ins.
 */
export function removeSyncedDatesFromLocal(
  localEntries: JournalEntry[],
  datesToRemove: ReadonlySet<string>
): JournalEntry[] {
  if (datesToRemove.size === 0) return localEntries;
  return localEntries.filter((entry) => entry.isSample || !datesToRemove.has(entry.date));
}
