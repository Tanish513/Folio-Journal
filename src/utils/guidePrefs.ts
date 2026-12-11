export const INTRO_DISMISSED_STORAGE_KEY = 'folio.journal.introDismissed.v1';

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
