export const INTRO_DISMISSED_STORAGE_KEY = 'folio.journal.introDismissed.v1';
export const EPIGRAPH_COLLAPSED_STORAGE_KEY = 'folio.journal.epigraphCollapsed.v1';

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export function loadIntroDismissed(storage?: StorageLike | null): boolean {
  const target = storage ?? (typeof localStorage !== 'undefined' ? localStorage : null);
  if (!target) return false;
  try {
    return target.getItem(INTRO_DISMISSED_STORAGE_KEY) === '1';
  } catch {
    return false;
  }
}

export function saveIntroDismissed(dismissed: boolean, storage?: StorageLike | null): boolean {
  const target = storage ?? (typeof localStorage !== 'undefined' ? localStorage : null);
  if (target) {
    try {
      target.setItem(INTRO_DISMISSED_STORAGE_KEY, dismissed ? '1' : '0');
    } catch {
      // Ignore storage quota or private-browsing errors
    }
  }
  return dismissed;
}

export function loadEpigraphCollapsed(storage?: StorageLike | null): boolean {
  const target = storage ?? (typeof localStorage !== 'undefined' ? localStorage : null);
  if (!target) return true;
  try {
    const raw = target.getItem(EPIGRAPH_COLLAPSED_STORAGE_KEY);
    // Default to compact collapsed epigraph ribbon so Today's writing spread sits above the fold
    if (raw === null) return true;
    return raw === '1';
  } catch {
    return true;
  }
}

export function saveEpigraphCollapsed(collapsed: boolean, storage?: StorageLike | null): boolean {
  const target = storage ?? (typeof localStorage !== 'undefined' ? localStorage : null);
  if (target) {
    try {
      target.setItem(EPIGRAPH_COLLAPSED_STORAGE_KEY, collapsed ? '1' : '0');
    } catch {
      // Ignore storage quota or private-browsing errors
    }
  }
  return collapsed;
}
