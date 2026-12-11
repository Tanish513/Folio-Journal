import {
  DIARY_LIMITS,
  type DecryptedDiaryEntry,
  type DiaryBlock,
  type DiaryBrowseFilter,
} from './types';

/**
 * Extracts a clean first-line preview from a decrypted entry's blocks.
 */
export function getEntryFirstLine(blocks: DiaryBlock[]): string {
  for (const b of blocks) {
    if (b.type === 'text') {
      const lines = b.content
        .split('\n')
        .map((line) =>
          line
            .replace(/^#{1,3}\s+/, '')
            .replace(/^>\s+/, '')
            .replace(/^[-*]\s+/, '')
            .replace(/\*\*(.*?)\*\*/g, '$1')
            .replace(/\*(.*?)\*/g, '$1')
            .trim()
        )
        .filter(Boolean);
      if (lines.length > 0) return lines[0].slice(0, 160);
    } else if (b.type === 'photo' && b.caption.trim()) {
      return b.caption.trim().slice(0, 160);
    } else if (b.type === 'sketch' && b.caption.trim()) {
      return b.caption.trim().slice(0, 160);
    } else if (b.type === 'voice' && b.label.trim()) {
      return b.label.trim().slice(0, 160);
    }
  }
  return 'Untitled page';
}

export function getEntrySearchText(entry: DecryptedDiaryEntry): string {
  const parts: string[] = [entry.title, entry.date, entry.ownerName, ...entry.recipientNames];
  for (const b of entry.blocks) {
    if (b.type === 'text') parts.push(b.content);
    else if (b.type === 'photo') parts.push(b.caption);
    else if (b.type === 'sketch') parts.push(b.caption);
    else if (b.type === 'voice') parts.push(b.label);
  }
  return parts.join(' ').toLowerCase();
}

export function filterDiaryEntries(
  entries: DecryptedDiaryEntry[],
  filter: DiaryBrowseFilter,
  query: string
): DecryptedDiaryEntry[] {
  const q = query.trim().toLowerCase();

  return entries
    .filter((entry) => {
      switch (filter) {
        case 'private':
          if (!entry.isOwn || entry.visibility !== 'private') return false;
          break;
        case 'shared-by-me':
          if (!entry.isOwn || entry.visibility === 'private') return false;
          break;
        case 'shared-with-me':
          if (entry.isOwn) return false;
          break;
        case 'has-photos':
          if (!entry.hasPhotos) return false;
          break;
        case 'has-voice':
          if (!entry.hasVoice) return false;
          break;
        case 'has-sketches':
          if (!entry.hasSketches) return false;
          break;
        case 'all':
        default:
          break;
      }

      if (!q) return true;
      return getEntrySearchText(entry).includes(q);
    })
    .sort((a, b) => b.date.localeCompare(a.date) || b.createdAtMs - a.createdAtMs);
}

export interface DiaryMonthGroup {
  monthKey: string; // YYYY-MM
  label: string; // e.g. "December 2026"
  entries: DecryptedDiaryEntry[];
}

export function groupDiaryEntriesByMonth(entries: DecryptedDiaryEntry[]): DiaryMonthGroup[] {
  const map = new Map<string, DecryptedDiaryEntry[]>();
  const sorted = [...entries].sort(
    (a, b) => b.date.localeCompare(a.date) || b.createdAtMs - a.createdAtMs
  );

  for (const entry of sorted) {
    const monthKey = entry.date.slice(0, 7);
    const list = map.get(monthKey);
    if (list) list.push(entry);
    else map.set(monthKey, [entry]);
  }

  return Array.from(map.entries()).map(([monthKey, list]) => {
    const [y, m] = monthKey.split('-').map(Number);
    const dt = new Date(y || 2026, (m || 1) - 1, 1, 12, 0, 0);
    const label = new Intl.DateTimeFormat('en-US', {
      month: 'long',
      year: 'numeric',
    }).format(dt);
    return { monthKey, label, entries: list };
  });
}

/**
 * Finds entries written on the same day-of-month in previous months or years.
 * Runs entirely in the browser on decrypted entries.
 */
export function findOnThisDayEntries(
  entries: DecryptedDiaryEntry[],
  todayIso: string
): Array<{ entry: DecryptedDiaryEntry; relationLabel: string }> {
  const [todayY, todayM, todayD] = todayIso.split('-').map(Number);
  if (!todayY || !todayM || !todayD) return [];

  const matches: Array<{ entry: DecryptedDiaryEntry; relationLabel: string }> = [];

  for (const entry of entries) {
    if (entry.date >= todayIso) continue;
    const [y, m, d] = entry.date.split('-').map(Number);
    if (d !== todayD) continue;

    if (y < todayY && m === todayM) {
      const years = todayY - y;
      matches.push({
        entry,
        relationLabel: years === 1 ? '1 year ago' : `${years} years ago`,
      });
    } else {
      const monthsDiff = (todayY - y) * 12 + (todayM - m);
      if (monthsDiff >= 1) {
        matches.push({
          entry,
          relationLabel: monthsDiff === 1 ? '1 month ago' : `${monthsDiff} months ago`,
        });
      }
    }
  }

  return matches.sort((a, b) => b.entry.date.localeCompare(a.entry.date));
}

export function summarizeMediaFlags(blocks: DiaryBlock[]): {
  hasPhotos: boolean;
  hasVoice: boolean;
  hasSketches: boolean;
} {
  let hasPhotos = false;
  let hasVoice = false;
  let hasSketches = false;
  for (const b of blocks) {
    if (b.type === 'photo') hasPhotos = true;
    else if (b.type === 'voice') hasVoice = true;
    else if (b.type === 'sketch') hasSketches = true;
  }
  return { hasPhotos, hasVoice, hasSketches };
}

export function formatDurationMmSs(seconds: number): string {
  const safe = Math.max(0, Math.min(DIARY_LIMITS.MAX_VOICE_SECONDS, Math.round(seconds)));
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

export function computeImageResizeDimensions(
  origWidth: number,
  origHeight: number,
  maxLongEdge: number = DIARY_LIMITS.MAX_PHOTO_LONG_EDGE
): { width: number; height: number } {
  if (origWidth <= 0 || origHeight <= 0) return { width: 1, height: 1 };
  const longEdge = Math.max(origWidth, origHeight);
  if (longEdge <= maxLongEdge) {
    return { width: Math.round(origWidth), height: Math.round(origHeight) };
  }
  const scale = maxLongEdge / longEdge;
  return {
    width: Math.max(1, Math.round(origWidth * scale)),
    height: Math.max(1, Math.round(origHeight * scale)),
  };
}
