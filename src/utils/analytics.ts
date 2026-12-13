import {
  BLUEPRINT_LIMITS,
  MOOD_LABELS,
  type CalendarCell,
  type HabitStat,
  type JournalEntry,
  type JournalKpis,
  type MoodSplit,
  type OlsResult,
  type ValidationResult,
} from '../types/journal';
import {
  computeTaskSummary,
  countEntryWords,
  hasMeaningfulEntryContent,
  sanitizeDailyTasks,
  sanitizeIntradayLogs,
} from './rollups';

export function getTodayIso(now: Date = new Date()): string {
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function parseIsoDate(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1, 12, 0, 0, 0);
}

export function shiftIsoDate(iso: string, deltaDays: number): string {
  const dt = parseIsoDate(iso);
  dt.setDate(dt.getDate() + deltaDays);
  return getTodayIso(dt);
}

export function daysBetweenIso(earlierIso: string, laterIso: string): number {
  const a = parseIsoDate(earlierIso).getTime();
  const b = parseIsoDate(laterIso).getTime();
  return Math.round((b - a) / 86_400_000);
}

export function formatLongDate(iso: string): string {
  if (!BLUEPRINT_LIMITS.DATE_PATTERN.test(iso)) return iso;
  const dt = parseIsoDate(iso);
  return new Intl.DateTimeFormat('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  }).format(dt);
}

export function formatShortDate(iso: string): string {
  if (!BLUEPRINT_LIMITS.DATE_PATTERN.test(iso)) return iso;
  const dt = parseIsoDate(iso);
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
  }).format(dt);
}

export function countWords(text: string): number {
  const trimmed = text.trim();
  if (!trimmed) return 0;
  return trimmed.split(/\s+/).length;
}

export function stripControlChars(input: string, allowNewlines = false): string {
  // Strip C0/C1 control characters and NULL bytes while optionally preserving newlines/tabs
  const pattern = allowNewlines
    ? /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F-\u009F]/g
    : /[\u0000-\u001F\u007F-\u009F]/g;
  return input.replace(pattern, '');
}

export function sanitizeStringList(items: string[], maxItems: number): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const raw of items) {
    const cleaned = stripControlChars(raw, false).trim().slice(0, BLUEPRINT_LIMITS.ITEM_TEXT_MAX);
    if (!cleaned) continue;
    const key = cleaned.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(cleaned);
    if (result.length >= maxItems) break;
  }
  return result;
}

export function sanitizeEntry(entry: JournalEntry): JournalEntry {
  const logs = sanitizeIntradayLogs(entry.logs);
  const tasks = sanitizeDailyTasks(entry.tasks);
  const rawMood = Math.round(Number(entry.mood));
  const mood = Number.isFinite(rawMood)
    ? Math.min(BLUEPRINT_LIMITS.MOOD_MAX, Math.max(BLUEPRINT_LIMITS.MOOD_MIN, rawMood))
    : 4;
  const rawEnergy = Math.round(Number(entry.energy));
  const energy = Number.isFinite(rawEnergy)
    ? Math.min(BLUEPRINT_LIMITS.ENERGY_MAX, Math.max(BLUEPRINT_LIMITS.ENERGY_MIN, rawEnergy))
    : 4;
  const rawSleep = Number(entry.sleepHours);
  const sleepHours = Number.isFinite(rawSleep)
    ? Math.round(Math.min(BLUEPRINT_LIMITS.SLEEP_MAX, Math.max(BLUEPRINT_LIMITS.SLEEP_MIN, rawSleep)) * 2) / 2
    : 7.5;

  return {
    date: stripControlChars(entry.date || '', false).trim().slice(0, 10),
    title: stripControlChars(entry.title || '', false).trim().slice(0, BLUEPRINT_LIMITS.TITLE_MAX),
    body: stripControlChars(entry.body || '', true).trim().slice(0, BLUEPRINT_LIMITS.BODY_MAX),
    highlight: stripControlChars(entry.highlight || '', false).trim().slice(0, BLUEPRINT_LIMITS.HIGHLIGHT_MAX),
    prompt: stripControlChars(entry.prompt || '', false).trim().slice(0, BLUEPRINT_LIMITS.PROMPT_MAX),
    mood,
    energy,
    sleepHours,
    completedHabits: sanitizeStringList(entry.completedHabits || [], BLUEPRINT_LIMITS.HABITS_MAX),
    tags: sanitizeStringList(entry.tags || [], BLUEPRINT_LIMITS.TAGS_MAX),
    logs,
    tasks,
    isMilestone: Boolean(entry.isMilestone),
    isSample: entry.isSample,
    isEncrypted: entry.isEncrypted,
    createdAtMs: entry.createdAtMs,
    updatedAtMs: entry.updatedAtMs,
  };
}

export function validateEntry(
  entry: JournalEntry,
  options?: { allowBlankCheckIn?: boolean }
): ValidationResult {
  const errors: string[] = [];
  if (!BLUEPRINT_LIMITS.DATE_PATTERN.test(entry.date)) {
    errors.push('Date must be in YYYY-MM-DD format.');
  }
  const hasContent = Boolean(options?.allowBlankCheckIn) || hasMeaningfulEntryContent(entry);

  if (!hasContent) {
    errors.push('Add a check-in, headline, task, work log, or habit before saving.');
  }
  if (entry.title.length > BLUEPRINT_LIMITS.TITLE_MAX) {
    errors.push(`Headline must be ${BLUEPRINT_LIMITS.TITLE_MAX} characters or fewer.`);
  }
  if (entry.body.length > BLUEPRINT_LIMITS.BODY_MAX) {
    errors.push(`Reflection must be ${BLUEPRINT_LIMITS.BODY_MAX} characters or fewer.`);
  }
  if (!Number.isInteger(entry.mood) || entry.mood < BLUEPRINT_LIMITS.MOOD_MIN || entry.mood > BLUEPRINT_LIMITS.MOOD_MAX) {
    errors.push('Mood must be an integer between 1 and 5.');
  }
  if (!Number.isInteger(entry.energy) || entry.energy < BLUEPRINT_LIMITS.ENERGY_MIN || entry.energy > BLUEPRINT_LIMITS.ENERGY_MAX) {
    errors.push('Energy must be an integer between 1 and 5.');
  }
  if (!Number.isFinite(entry.sleepHours) || entry.sleepHours < BLUEPRINT_LIMITS.SLEEP_MIN || entry.sleepHours > BLUEPRINT_LIMITS.SLEEP_MAX) {
    errors.push('Sleep hours must be between 0 and 24.');
  }
  return { valid: errors.length === 0, errors };
}

export function computeStreaks(entries: JournalEntry[], todayIso: string): { current: number; longest: number } {
  if (entries.length === 0) return { current: 0, longest: 0 };
  const dateSet = new Set(entries.map((e) => e.date));
  const sortedAsc = Array.from(dateSet).sort();

  // Longest consecutive run
  let longest = 0;
  let run = 0;
  let prev: string | null = null;
  for (const date of sortedAsc) {
    if (prev && daysBetweenIso(prev, date) === 1) {
      run += 1;
    } else {
      run = 1;
    }
    if (run > longest) longest = run;
    prev = date;
  }

  // Current streak: anchored at today, or yesterday if today hasn't been logged yet
  let anchor = todayIso;
  if (!dateSet.has(anchor)) {
    const yesterday = shiftIsoDate(todayIso, -1);
    if (dateSet.has(yesterday)) {
      anchor = yesterday;
    } else {
      return { current: 0, longest };
    }
  }

  let current = 0;
  let cursor = anchor;
  while (dateSet.has(cursor)) {
    current += 1;
    cursor = shiftIsoDate(cursor, -1);
  }
  return { current, longest };
}

export function filterEntriesByWindow(
  entries: JournalEntry[],
  windowDays: number | null,
  todayIso: string
): JournalEntry[] {
  if (windowDays === null) return entries;
  const cutoff = shiftIsoDate(todayIso, -(windowDays - 1));
  return entries.filter((e) => e.date >= cutoff && e.date <= todayIso);
}

export function computeKpis(
  entries: JournalEntry[],
  habits: string[],
  todayIso: string
): JournalKpis {
  const { current, longest } = computeStreaks(entries, todayIso);
  const recent = filterEntriesByWindow(entries, 30, todayIso);

  const avgMood30d =
    recent.length > 0
      ? Number((recent.reduce((sum, e) => sum + e.mood, 0) / recent.length).toFixed(1))
      : null;

  const avgSleep30d =
    recent.length > 0
      ? Number((recent.reduce((sum, e) => sum + e.sleepHours, 0) / recent.length).toFixed(1))
      : null;

  let habitRate30d: number | null = null;
  if (recent.length > 0 && habits.length > 0) {
    const habitSet = new Set(habits);
    const totalPossible = recent.length * habits.length;
    const totalCompleted = recent.reduce(
      (sum, e) => sum + e.completedHabits.filter((h) => habitSet.has(h)).length,
      0
    );
    habitRate30d = Math.round((totalCompleted / totalPossible) * 100);
  }

  const totalWords = entries.reduce((sum, e) => sum + countEntryWords(e), 0);

  return {
    totalEntries: entries.length,
    currentStreak: current,
    longestStreak: longest,
    avgMood30d,
    avgSleep30d,
    habitRate30d,
    totalWords,
  };
}

export function computeCalendarMatrix(
  entries: JournalEntry[],
  habits: string[],
  todayIso: string,
  days = 84
): CalendarCell[] {
  const byDate = new Map(entries.map((e) => [e.date, e]));
  const habitSet = new Set(habits);
  const cells: CalendarCell[] = [];

  for (let offset = -(days - 1); offset <= 0; offset += 1) {
    const date = shiftIsoDate(todayIso, offset);
    const entry = byDate.get(date) ?? null;
    const completedCount = entry
      ? entry.completedHabits.filter((h) => habitSet.has(h)).length
      : 0;
    const habitRatio =
      entry && habits.length > 0 ? Math.min(1, completedCount / habits.length) : 0;
    const taskSummary = computeTaskSummary(entry?.tasks);
    const taskRatio =
      entry && taskSummary.total > 0 ? Math.min(1, taskSummary.completed / taskSummary.total) : 0;

    cells.push({
      date,
      dayOfWeek: parseIsoDate(date).getDay(),
      entry,
      habitRatio,
      taskRatio,
      tasksCompleted: taskSummary.completed,
      tasksTotal: taskSummary.total,
      logCount: entry?.logs?.length ?? 0,
      mood: entry ? entry.mood : 0,
      isToday: date === todayIso,
    });
  }
  return cells;
}

export function computeHabitStats(
  entries: JournalEntry[],
  habits: string[],
  windowDays: number | null,
  todayIso: string
): HabitStat[] {
  const scoped = filterEntriesByWindow(entries, windowDays, todayIso);
  const sortedDesc = [...entries].sort((a, b) => b.date.localeCompare(a.date));

  return habits.map((habit) => {
    const completedDays = scoped.filter((e) => e.completedHabits.includes(habit)).length;
    const eligibleDays = scoped.length;
    const rate = eligibleDays > 0 ? Math.round((completedDays / eligibleDays) * 100) : 0;

    let streak = 0;
    let prevDate: string | null = null;
    for (const entry of sortedDesc) {
      if (!entry.completedHabits.includes(habit)) {
        if (entry.date === todayIso && streak === 0) continue;
        break;
      }
      if (prevDate && daysBetweenIso(entry.date, prevDate) > 1) break;
      streak += 1;
      prevDate = entry.date;
    }

    return { habit, completedDays, eligibleDays, rate, streak };
  });
}

export function computeMoodDistribution(
  entries: JournalEntry[],
  windowDays: number | null,
  todayIso: string
): MoodSplit {
  const scoped = filterEntriesByWindow(entries, windowDays, todayIso);
  const total = scoped.length;
  if (total === 0) {
    return { elevated: 0, steady: 0, low: 0, counts: { elevated: 0, steady: 0, low: 0 }, total: 0 };
  }

  let elevatedCount = 0;
  let steadyCount = 0;
  let lowCount = 0;
  for (const e of scoped) {
    if (e.mood >= 4) elevatedCount += 1;
    else if (e.mood === 3) steadyCount += 1;
    else lowCount += 1;
  }

  const elevated = Math.round((elevatedCount / total) * 100);
  const steady = Math.round((steadyCount / total) * 100);
  const low = Math.max(0, 100 - elevated - steady);

  return {
    elevated,
    steady,
    low,
    counts: { elevated: elevatedCount, steady: steadyCount, low: lowCount },
    total,
  };
}

export function computeOlsRegression(points: Array<{ x: number; y: number }>): OlsResult | null {
  const n = points.length;
  if (n < 2) return null;

  const meanX = points.reduce((s, p) => s + p.x, 0) / n;
  const meanY = points.reduce((s, p) => s + p.y, 0) / n;

  let sxx = 0;
  let sxy = 0;
  let syy = 0;
  for (const p of points) {
    const dx = p.x - meanX;
    const dy = p.y - meanY;
    sxx += dx * dx;
    sxy += dx * dy;
    syy += dy * dy;
  }

  if (sxx === 0) {
    return { slope: 0, intercept: meanY, r2: 0, n };
  }

  const slope = sxy / sxx;
  const intercept = meanY - slope * meanX;
  const r2 = syy === 0 ? 1 : Math.max(0, Math.min(1, (sxy * sxy) / (sxx * syy)));

  return {
    slope: Number(slope.toFixed(3)),
    intercept: Number(intercept.toFixed(3)),
    r2: Number(r2.toFixed(2)),
    n,
  };
}

export type ArchiveSortKey = 'date' | 'mood' | 'energy' | 'sleepHours' | 'habits';

export interface ArchiveFilterOptions {
  milestonesOnly?: boolean;
  personalOnly?: boolean;
  selectedTag?: string | null;
}

export function countPersonalEntries(entries: JournalEntry[]): number {
  return entries.reduce((count, entry) => (entry.isSample ? count : count + 1), 0);
}

export interface ArchiveTagSummary {
  tag: string;
  count: number;
}

export function extractArchiveTags(entries: JournalEntry[]): ArchiveTagSummary[] {
  const counts = new Map<string, { display: string; count: number }>();
  for (const entry of entries) {
    const seenInEntry = new Set<string>();
    for (const raw of entry.tags) {
      const trimmed = raw.trim();
      if (!trimmed) continue;
      const key = trimmed.toLowerCase();
      if (seenInEntry.has(key)) continue;
      seenInEntry.add(key);
      const existing = counts.get(key);
      if (existing) {
        existing.count += 1;
      } else {
        counts.set(key, { display: trimmed, count: 1 });
      }
    }
  }
  return Array.from(counts.values())
    .map((item) => ({ tag: item.display, count: item.count }))
    .sort((a, b) => b.count - a.count || a.tag.localeCompare(b.tag));
}

export function estimateReadingMinutes(entry: JournalEntry): number {
  const totalWords = countEntryWords(entry);
  return Math.max(1, Math.ceil(totalWords / 200));
}

export function filterAndSortEntries(
  entries: JournalEntry[],
  searchQuery: string,
  moodBucket: 'all' | 'elevated' | 'steady' | 'low',
  sortBy: ArchiveSortKey,
  sortDir: 'asc' | 'desc',
  options: ArchiveFilterOptions = {}
): JournalEntry[] {
  const q = searchQuery.trim().toLowerCase();
  const tagNeedle = options.selectedTag ? options.selectedTag.trim().toLowerCase() : '';

  const filtered = entries.filter((entry) => {
    if (moodBucket === 'elevated' && entry.mood < 4) return false;
    if (moodBucket === 'steady' && entry.mood !== 3) return false;
    if (moodBucket === 'low' && entry.mood > 2) return false;
    if (options.milestonesOnly && !entry.isMilestone) return false;
    if (options.personalOnly && entry.isSample) return false;
    if (tagNeedle && !entry.tags.some((t) => t.trim().toLowerCase() === tagNeedle)) {
      return false;
    }

    if (!q) return true;
    const haystack = [
      entry.date,
      entry.title,
      entry.body,
      entry.highlight,
      MOOD_LABELS[entry.mood] || '',
      ...entry.tags,
      ...entry.completedHabits,
      ...(entry.logs ?? []).map((l) => `${l.time} ${l.note}`),
      ...(entry.tasks ?? []).map(
        (t) => `${t.text} ${t.notes ?? ''} ${(t.subtasks ?? []).map((s) => s.text).join(' ')}`
      ),
    ]
      .join(' ')
      .toLowerCase();
    return haystack.includes(q);
  });

  const dir = sortDir === 'asc' ? 1 : -1;
  return [...filtered].sort((a, b) => {
    switch (sortBy) {
      case 'mood':
        return (a.mood - b.mood) * dir || b.date.localeCompare(a.date);
      case 'energy':
        return (a.energy - b.energy) * dir || b.date.localeCompare(a.date);
      case 'sleepHours':
        return (a.sleepHours - b.sleepHours) * dir || b.date.localeCompare(a.date);
      case 'habits':
        return (a.completedHabits.length - b.completedHabits.length) * dir || b.date.localeCompare(a.date);
      case 'date':
      default:
        return a.date.localeCompare(b.date) * dir;
    }
  });
}

function escapeCsvCell(value: string | number | boolean): string {
  let str = String(value);
  // Prevent CSV formula injection in spreadsheet software (=, +, -, @, tab, CR)
  if (typeof value === 'string' && /^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export interface ExportOptions {
  redactText?: boolean;
}

export function exportEntriesToCsv(
  entries: JournalEntry[],
  options: ExportOptions = {}
): string {
  const redact = Boolean(options.redactText);
  const header = [
    'Date',
    'Title',
    'Mood (1-5)',
    'Mood Label',
    'Energy (1-5)',
    'Sleep Hours',
    'Completed Habits',
    'Tasks Completed',
    'Intraday Logs',
    'Tags',
    'Highlight',
    'Milestone',
    'Reflection',
  ];
  const rows = [...entries]
    .sort((a, b) => b.date.localeCompare(a.date))
    .map((e) => {
      const taskSummary = computeTaskSummary(e.tasks);
      const taskCol = taskSummary.total > 0 ? `${taskSummary.completed}/${taskSummary.total}` : '';
      const logsCol = redact
        ? `${e.logs?.length ?? 0} logs`
        : (e.logs ?? []).map((l) => `[${l.time} M${l.mood}/E${l.energy}] ${l.note}`).join(' | ');
      return [
        e.date,
        redact ? '[Redacted]' : e.title,
        e.mood,
        MOOD_LABELS[e.mood] || '',
        e.energy,
        e.sleepHours,
        e.completedHabits.join('; '),
        taskCol,
        logsCol,
        redact ? '' : e.tags.join('; '),
        redact ? '[Redacted]' : e.highlight,
        e.isMilestone ? 'Yes' : 'No',
        redact ? '[Redacted]' : e.body,
      ]
        .map(escapeCsvCell)
        .join(',');
    });
  return [header.join(','), ...rows].join('\n');
}

export function exportEntriesToMarkdown(
  entries: JournalEntry[],
  options: ExportOptions = {}
): string {
  const redact = Boolean(options.redactText);
  const sorted = [...entries].sort((a, b) => b.date.localeCompare(a.date));
  const sections = sorted.map((e) => {
    const taskSummary = computeTaskSummary(e.tasks);
    const lines: string[] = [
      `## ${e.date} — ${redact ? 'Redacted Entry' : e.title || 'Daily Entry'}`,
      '',
      `- **Mood:** ${e.mood}/5 (${MOOD_LABELS[e.mood] || ''})`,
      `- **Energy:** ${e.energy}/5`,
      `- **Sleep:** ${e.sleepHours}h`,
      `- **Habits:** ${e.completedHabits.length > 0 ? e.completedHabits.join(', ') : 'None logged'}`,
    ];
    if (taskSummary.total > 0) {
      lines.push(`- **Tasks:** ${taskSummary.completed}/${taskSummary.total} completed`);
    }
    if (!redact && e.tags.length > 0) {
      lines.push(`- **Tags:** ${e.tags.join(', ')}`);
    }
    if (!redact && e.highlight) {
      lines.push('', `> **Highlight:** ${e.highlight}`);
    }
    if (!redact && (e.logs?.length ?? 0) > 0) {
      lines.push('', '### Intraday check-ins');
      for (const l of e.logs ?? []) {
        lines.push(`- **${l.time}** (Mood ${l.mood}/5 · Energy ${l.energy}/5): ${l.note}`);
      }
    }
    if (!redact && (e.tasks?.length ?? 0) > 0) {
      lines.push('', '### Daily tasks');
      for (const t of e.tasks ?? []) {
        lines.push(`- [${t.done ? 'x' : ' '}] ${t.text}`);
        for (const sub of t.subtasks ?? []) {
          lines.push(`  - [${sub.done ? 'x' : ' '}] ${sub.text}`);
        }
        if (t.notes && t.notes.trim().length > 0) {
          lines.push(
            ...t.notes
              .trim()
              .split('\n')
              .map((line) => `  > ${line}`)
          );
        }
      }
    }
    if (!redact && e.body) {
      lines.push('', e.body);
    }
    lines.push('', '---');
    return lines.join('\n');
  });

  const subtitle = redact ? ' (Metrics Only — Text Redacted)' : '';
  return `# Folio Daily Journal Export${subtitle}\n\nTotal entries: ${sorted.length}\n\n${sections.join('\n\n')}`;
}
