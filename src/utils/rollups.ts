import {
  BLUEPRINT_LIMITS,
  type DailyTask,
  type GroupedTrendPoint,
  type IntradayLog,
  type JournalEntry,
  type PeriodRollup,
  type RollupPeriod,
  type TaskPriority,
  type TaskSubtask,
} from '../types/journal';

const VALID_PRIORITIES = new Set<TaskPriority>(['high', 'medium', 'low']);
const PRIORITY_RANK: Record<TaskPriority, number> = {
  high: 0,
  medium: 1,
  low: 2,
};

function parseIso(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1, 12, 0, 0, 0);
}

function toIso(dt: Date): string {
  const y = dt.getFullYear();
  const m = String(dt.getMonth() + 1).padStart(2, '0');
  const d = String(dt.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function shiftDate(iso: string, deltaDays: number): string {
  const dt = parseIso(iso);
  dt.setDate(dt.getDate() + deltaDays);
  return toIso(dt);
}

function formatShort(iso: string): string {
  if (!BLUEPRINT_LIMITS.DATE_PATTERN.test(iso)) return iso;
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
  }).format(parseIso(iso));
}

function formatMonthLabel(ym: string): string {
  const [y, m] = ym.split('-').map(Number);
  if (!y || !m) return ym;
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    year: '2-digit',
  }).format(new Date(y, m - 1, 1, 12, 0, 0, 0));
}

function countTextWords(text: string): number {
  const trimmed = text.trim();
  if (!trimmed) return 0;
  return trimmed.split(/\s+/).length;
}

function stripCtrl(input: string, allowNewlines = false): string {
  const pattern = allowNewlines
    ? /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F-\u009F]/g
    : /[\u0000-\u001F\u007F-\u009F]/g;
  return input.replace(pattern, '');
}

function clampInt(value: unknown, min: number, max: number, fallback: number): number {
  const n = Math.round(Number(value));
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

export function getCurrentTimeHHMM(now: Date = new Date()): string {
  const hh = String(now.getHours()).padStart(2, '0');
  const mm = String(now.getMinutes()).padStart(2, '0');
  return `${hh}:${mm}`;
}

export function createClientItemId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8);
  const stamp = Date.now().toString(36);
  return `${prefix}-${stamp}-${rand}`.slice(0, BLUEPRINT_LIMITS.ID_MAX);
}

export function sanitizeIntradayLogs(rawLogs: unknown): IntradayLog[] {
  if (!Array.isArray(rawLogs)) return [];
  const seenIds = new Set<string>();
  const cleaned: IntradayLog[] = [];

  for (let i = 0; i < rawLogs.length; i += 1) {
    const item = rawLogs[i];
    if (!item || typeof item !== 'object') continue;
    const obj = item as Record<string, unknown>;
    const rawNote = typeof obj.note === 'string' ? stripCtrl(obj.note, true).trim() : '';
    const note = rawNote.slice(0, BLUEPRINT_LIMITS.LOG_NOTE_MAX);
    if (!note) continue;

    const rawTime = typeof obj.time === 'string' ? obj.time.trim() : '';
    const time = BLUEPRINT_LIMITS.TIME_PATTERN.test(rawTime) ? rawTime : '09:00';

    const rawId = typeof obj.id === 'string' ? obj.id.replace(/[^a-zA-Z0-9_-]/g, '') : '';
    let id = rawId.slice(0, BLUEPRINT_LIMITS.ID_MAX) || `log-${i + 1}`;
    while (seenIds.has(id)) {
      id = `${id.slice(0, 56)}-${i + 1}`;
    }
    seenIds.add(id);

    cleaned.push({
      id,
      time,
      note,
      mood: clampInt(obj.mood, BLUEPRINT_LIMITS.MOOD_MIN, BLUEPRINT_LIMITS.MOOD_MAX, 3),
      energy: clampInt(obj.energy, BLUEPRINT_LIMITS.ENERGY_MIN, BLUEPRINT_LIMITS.ENERGY_MAX, 3),
    });

    if (cleaned.length >= BLUEPRINT_LIMITS.LOGS_MAX) break;
  }

  return cleaned.sort((a, b) => a.time.localeCompare(b.time) || a.id.localeCompare(b.id));
}

export function sanitizeTaskSubtasks(rawSubtasks: unknown): TaskSubtask[] {
  if (!Array.isArray(rawSubtasks)) return [];
  const seenIds = new Set<string>();
  const cleaned: TaskSubtask[] = [];

  for (let i = 0; i < rawSubtasks.length; i += 1) {
    const item = rawSubtasks[i];
    if (!item || typeof item !== 'object') continue;
    const obj = item as Record<string, unknown>;
    const rawText = typeof obj.text === 'string' ? stripCtrl(obj.text, false).trim() : '';
    const text = rawText.slice(0, BLUEPRINT_LIMITS.SUBTASK_TEXT_MAX);
    if (!text) continue;

    const rawId = typeof obj.id === 'string' ? obj.id.replace(/[^a-zA-Z0-9_-]/g, '') : '';
    let id = rawId.slice(0, BLUEPRINT_LIMITS.ID_MAX) || `sub-${i + 1}`;
    while (seenIds.has(id)) {
      id = `${id.slice(0, 56)}-${i + 1}`;
    }
    seenIds.add(id);

    cleaned.push({
      id,
      text,
      done: Boolean(obj.done),
    });

    if (cleaned.length >= BLUEPRINT_LIMITS.SUBTASKS_MAX) break;
  }

  return cleaned;
}

export function sanitizeDailyTasks(rawTasks: unknown): DailyTask[] {
  if (!Array.isArray(rawTasks)) return [];
  const seenIds = new Set<string>();
  const cleaned: DailyTask[] = [];

  for (let i = 0; i < rawTasks.length; i += 1) {
    const item = rawTasks[i];
    if (!item || typeof item !== 'object') continue;
    const obj = item as Record<string, unknown>;
    const rawText = typeof obj.text === 'string' ? stripCtrl(obj.text, false).trim() : '';
    const text = rawText.slice(0, BLUEPRINT_LIMITS.TASK_TEXT_MAX);
    if (!text) continue;

    const rawId = typeof obj.id === 'string' ? obj.id.replace(/[^a-zA-Z0-9_-]/g, '') : '';
    let id = rawId.slice(0, BLUEPRINT_LIMITS.ID_MAX) || `task-${i + 1}`;
    while (seenIds.has(id)) {
      id = `${id.slice(0, 56)}-${i + 1}`;
    }
    seenIds.add(id);

    const carriedRaw = typeof obj.carriedFromDate === 'string' ? obj.carriedFromDate.trim() : '';
    const priorityRaw = typeof obj.priority === 'string' ? obj.priority.trim().toLowerCase() : '';
    const categoryRaw =
      typeof obj.category === 'string'
        ? stripCtrl(obj.category, false).trim().slice(0, BLUEPRINT_LIMITS.TASK_CATEGORY_MAX)
        : '';
    const subtasks = sanitizeTaskSubtasks(obj.subtasks);
    const notesRaw =
      typeof obj.notes === 'string'
        ? stripCtrl(obj.notes, true).replace(/\r\n/g, '\n').slice(0, BLUEPRINT_LIMITS.TASK_NOTES_MAX)
        : '';

    const task: DailyTask = {
      id,
      text,
      done: Boolean(obj.done),
    };
    if (VALID_PRIORITIES.has(priorityRaw as TaskPriority)) {
      task.priority = priorityRaw as TaskPriority;
    }
    if (categoryRaw.length > 0) {
      task.category = categoryRaw;
    }
    if (BLUEPRINT_LIMITS.DATE_PATTERN.test(carriedRaw)) {
      task.carriedFromDate = carriedRaw;
    }
    if (subtasks.length > 0) {
      task.subtasks = subtasks;
    }
    if (notesRaw.trim().length > 0) {
      task.notes = notesRaw;
    }

    cleaned.push(task);
    if (cleaned.length >= BLUEPRINT_LIMITS.TASKS_MAX) break;
  }

  return cleaned;
}

export function getEffectiveTaskPriority(task: Pick<DailyTask, 'priority'>): TaskPriority {
  return task.priority && VALID_PRIORITIES.has(task.priority) ? task.priority : 'medium';
}

export function getEffectiveTaskCategory(task: Pick<DailyTask, 'category'>): string {
  const cleaned = task.category?.trim();
  return cleaned && cleaned.length > 0 ? cleaned : 'Work';
}

export function cycleTaskPriority(current?: TaskPriority): TaskPriority {
  const effective = current && VALID_PRIORITIES.has(current) ? current : 'medium';
  if (effective === 'high') return 'medium';
  if (effective === 'medium') return 'low';
  return 'high';
}

export type TaskStatusFilter = 'all' | 'open' | 'done';

/**
 * Sorts daily tasks for the work desk: open items first, then by priority (High -> Medium -> Low),
 * preserving user insertion order within each group.
 */
export function sortTasksForDesk(tasks: DailyTask[]): DailyTask[] {
  return tasks
    .map((task, index) => ({ task, index }))
    .sort((a, b) => {
      if (a.task.done !== b.task.done) return a.task.done ? 1 : -1;
      const pa = PRIORITY_RANK[getEffectiveTaskPriority(a.task)];
      const pb = PRIORITY_RANK[getEffectiveTaskPriority(b.task)];
      if (pa !== pb) return pa - pb;
      return a.index - b.index;
    })
    .map((item) => item.task);
}

/**
 * Filters and sorts daily tasks by completion status and optional category filter ('all' shows all).
 */
export function filterTasksForDesk(
  tasks: DailyTask[],
  statusFilter: TaskStatusFilter,
  categoryFilter: string
): DailyTask[] {
  const normalizedCat = categoryFilter.trim().toLowerCase();
  const filtered = tasks.filter((task) => {
    if (statusFilter === 'open' && task.done) return false;
    if (statusFilter === 'done' && !task.done) return false;
    if (normalizedCat && normalizedCat !== 'all') {
      if (getEffectiveTaskCategory(task).toLowerCase() !== normalizedCat) return false;
    }
    return true;
  });
  return sortTasksForDesk(filtered);
}

export const DEFAULT_CHECKIN_MOOD = 4;
export const DEFAULT_CHECKIN_ENERGY = 4;
export const DEFAULT_CHECKIN_SLEEP = 7.5;

/**
 * Checks whether the user changed Daily check-in ratings away from fresh-day defaults.
 */
export function hasCustomCheckInValues(
  entry: Pick<JournalEntry, 'mood' | 'energy' | 'sleepHours'>
): boolean {
  return (
    entry.mood !== DEFAULT_CHECKIN_MOOD ||
    entry.energy !== DEFAULT_CHECKIN_ENERGY ||
    entry.sleepHours !== DEFAULT_CHECKIN_SLEEP
  );
}

/**
 * Checks whether a JournalEntry draft has meaningful user content worth persisting.
 */
export function hasMeaningfulEntryContent(entry: JournalEntry): boolean {
  return (
    entry.title.trim().length > 0 ||
    entry.body.trim().length > 0 ||
    entry.highlight.trim().length > 0 ||
    entry.completedHabits.length > 0 ||
    entry.tags.length > 0 ||
    Boolean(entry.isMilestone) ||
    (entry.logs?.length ?? 0) > 0 ||
    (entry.tasks?.length ?? 0) > 0 ||
    hasCustomCheckInValues(entry)
  );
}

/**
 * Produces a deterministic fingerprint of persistable entry fields so instant auto-save
 * skips no-op writes while still detecting any task, log, habit, or check-in change.
 */
export function serializeEntryForAutosave(entry: JournalEntry): string {
  return JSON.stringify({
    date: entry.date,
    title: entry.title.trim(),
    body: entry.body.trim(),
    highlight: entry.highlight.trim(),
    prompt: entry.prompt.trim(),
    mood: entry.mood,
    energy: entry.energy,
    sleepHours: entry.sleepHours,
    completedHabits: entry.completedHabits,
    tags: entry.tags,
    logs: entry.logs ?? [],
    tasks: entry.tasks ?? [],
    isMilestone: Boolean(entry.isMilestone),
  });
}

export interface DailyPulseSummary {
  moodAvg: number;
  energyAvg: number;
  moodInt: number;
  energyInt: number;
  logCount: number;
  isDerivedFromLogs: boolean;
}

/**
 * Derives a day's exact and integer mood/energy pulse.
 * When timestamped intraday logs exist, mood & energy automatically average across all logs.
 */
export function deriveDailyPulse(
  logs: IntradayLog[] | undefined,
  fallbackMood: number,
  fallbackEnergy: number
): DailyPulseSummary {
  const safeMood = clampInt(fallbackMood, BLUEPRINT_LIMITS.MOOD_MIN, BLUEPRINT_LIMITS.MOOD_MAX, 3);
  const safeEnergy = clampInt(fallbackEnergy, BLUEPRINT_LIMITS.ENERGY_MIN, BLUEPRINT_LIMITS.ENERGY_MAX, 3);
  if (!logs || logs.length === 0) {
    return {
      moodAvg: safeMood,
      energyAvg: safeEnergy,
      moodInt: safeMood,
      energyInt: safeEnergy,
      logCount: 0,
      isDerivedFromLogs: false,
    };
  }

  const moodSum = logs.reduce((s, l) => s + l.mood, 0);
  const energySum = logs.reduce((s, l) => s + l.energy, 0);
  const moodAvg = Number((moodSum / logs.length).toFixed(1));
  const energyAvg = Number((energySum / logs.length).toFixed(1));

  return {
    moodAvg,
    energyAvg,
    moodInt: clampInt(moodSum / logs.length, BLUEPRINT_LIMITS.MOOD_MIN, BLUEPRINT_LIMITS.MOOD_MAX, safeMood),
    energyInt: clampInt(energySum / logs.length, BLUEPRINT_LIMITS.ENERGY_MIN, BLUEPRINT_LIMITS.ENERGY_MAX, safeEnergy),
    logCount: logs.length,
    isDerivedFromLogs: true,
  };
}

export interface TaskSummary {
  total: number;
  completed: number;
  remaining: number;
  rate: number | null;
}

export function computeTaskSummary(tasks: DailyTask[] | undefined): TaskSummary {
  if (!tasks || tasks.length === 0) {
    return { total: 0, completed: 0, remaining: 0, rate: null };
  }
  const completed = tasks.filter((t) => t.done).length;
  const total = tasks.length;
  return {
    total,
    completed,
    remaining: total - completed,
    rate: Math.round((completed / total) * 100),
  };
}

export function computeSubtaskSummary(subtasks: TaskSubtask[] | undefined): TaskSummary {
  if (!subtasks || subtasks.length === 0) {
    return { total: 0, completed: 0, remaining: 0, rate: null };
  }
  const completed = subtasks.filter((s) => s.done).length;
  const total = subtasks.length;
  return {
    total,
    completed,
    remaining: total - completed,
    rate: Math.round((completed / total) * 100),
  };
}

export interface CarryOverCandidate {
  sourceDate: string;
  tasks: DailyTask[];
}

/**
 * Finds unfinished tasks from the most recent prior journal day (within lookbackDays)
 * that are not already present on targetDate (case-insensitive text deduplication).
 */
export function findCarryOverTasks(
  entries: JournalEntry[],
  targetDate: string,
  currentTasks: DailyTask[] = [],
  lookbackDays = 14
): CarryOverCandidate | null {
  if (!BLUEPRINT_LIMITS.DATE_PATTERN.test(targetDate)) return null;
  const earliestAllowed = shiftDate(targetDate, -lookbackDays);
  const existingTexts = new Set(currentTasks.map((t) => t.text.trim().toLowerCase()));

  const priorDays = entries
    .filter((e) => e.date < targetDate && e.date >= earliestAllowed && (e.tasks?.length ?? 0) > 0)
    .sort((a, b) => b.date.localeCompare(a.date));

  for (const day of priorDays) {
    const unfinished = (day.tasks ?? []).filter(
      (t) => !t.done && !existingTexts.has(t.text.trim().toLowerCase())
    );
    if (unfinished.length > 0) {
      return {
        sourceDate: day.date,
        tasks: unfinished,
      };
    }
  }

  return null;
}

export function createCarriedTaskCopies(
  unfinishedTasks: DailyTask[],
  sourceDate: string,
  existingCount: number
): DailyTask[] {
  const remainingSlots = Math.max(0, BLUEPRINT_LIMITS.TASKS_MAX - existingCount);
  return unfinishedTasks.slice(0, remainingSlots).map((task, idx) => {
    const copy: DailyTask = {
      id: createClientItemId(`carry-${idx}`),
      text: task.text,
      done: false,
      carriedFromDate: task.carriedFromDate || sourceDate,
    };
    if (task.priority) copy.priority = task.priority;
    if (task.category) copy.category = task.category;
    if (task.subtasks && task.subtasks.length > 0) {
      copy.subtasks = task.subtasks.slice(0, BLUEPRINT_LIMITS.SUBTASKS_MAX).map((sub, subIdx) => ({
        id: createClientItemId(`csub-${idx}-${subIdx}`),
        text: sub.text,
        done: Boolean(sub.done),
      }));
    }
    if (task.notes && task.notes.trim().length > 0) {
      copy.notes = task.notes;
    }
    return copy;
  });
}

/**
 * Formats completed tasks into a compact checklist snippet and appends only
 * items not already present in the journal reflection body.
 */
export function appendCompletedTasksToReflection(
  currentBody: string,
  tasks: DailyTask[],
  maxLength: number = BLUEPRINT_LIMITS.BODY_MAX
): string {
  const doneTasks = tasks.filter((t) => t.done && t.text.trim().length > 0);
  if (doneTasks.length === 0) return currentBody;

  const normalizedBody = currentBody.toLowerCase();
  const linesToAdd = doneTasks
    .filter((t) => !normalizedBody.includes(t.text.trim().toLowerCase()))
    .map((t) => `✓ ${t.text.trim()}`);

  if (linesToAdd.length === 0) return currentBody;

  const trimmed = currentBody.trimEnd();
  const block = linesToAdd.join('\n');
  const combined = trimmed.length > 0 ? `${trimmed}\n\n${block}` : block;
  return combined.slice(0, maxLength);
}

export function countEntryWords(entry: JournalEntry): number {
  const logWords = (entry.logs ?? []).reduce((sum, l) => sum + countTextWords(l.note), 0);
  const taskNoteWords = (entry.tasks ?? []).reduce(
    (sum, t) => sum + (t.notes ? countTextWords(t.notes) : 0),
    0
  );
  return (
    countTextWords(entry.title) +
    countTextWords(entry.body) +
    countTextWords(entry.highlight) +
    logWords +
    taskNoteWords
  );
}

/**
 * Computes dynamic Day / Week / Month / All-Time rollups across entries, intraday logs, tasks, and habits.
 */
export function computePeriodRollup(
  entries: JournalEntry[],
  habits: string[],
  period: RollupPeriod,
  selectedDate: string,
  todayIso: string,
  activeDraft?: JournalEntry | null
): PeriodRollup {
  // Overlay unsaved activeDraft for selectedDate so Day/Week/Month KPIs respond live as the user logs!
  const entryMap = new Map<string, JournalEntry>(entries.map((e) => [e.date, e]));
  if (activeDraft && BLUEPRINT_LIMITS.DATE_PATTERN.test(activeDraft.date)) {
    const hasDraftActivity = hasMeaningfulEntryContent(activeDraft);
    if (hasDraftActivity || entryMap.has(activeDraft.date)) {
      entryMap.set(activeDraft.date, activeDraft);
    }
  }

  const allEntries = Array.from(entryMap.values());
  let scoped: JournalEntry[] = [];
  let label = 'All time';

  if (period === 'day') {
    const found = entryMap.get(selectedDate);
    scoped = found ? [found] : [];
    label = selectedDate === todayIso ? 'Today' : formatShort(selectedDate);
  } else if (period === 'week') {
    const cutoff = shiftDate(todayIso, -6);
    scoped = allEntries.filter((e) => e.date >= cutoff && e.date <= todayIso);
    label = 'Last 7 days';
  } else if (period === 'month') {
    const cutoff = shiftDate(todayIso, -29);
    scoped = allEntries.filter((e) => e.date >= cutoff && e.date <= todayIso);
    label = 'Last 30 days';
  } else {
    scoped = allEntries;
    label = 'All time';
  }

  const daysLogged = scoped.length;
  let totalLogs = 0;
  let tasksCompleted = 0;
  let tasksTotal = 0;
  let moodWeightedSum = 0;
  let energyWeightedSum = 0;
  let pulseWeight = 0;
  let sleepSum = 0;
  let totalWords = 0;

  for (const entry of scoped) {
    const logs = entry.logs ?? [];
    const tasks = entry.tasks ?? [];
    totalLogs += logs.length;
    tasksTotal += tasks.length;
    tasksCompleted += tasks.filter((t) => t.done).length;
    sleepSum += entry.sleepHours;
    totalWords += countEntryWords(entry);

    if (logs.length > 0) {
      // Every intraday pulse contributes directly to the period's true mood & energy average
      for (const log of logs) {
        moodWeightedSum += log.mood;
        energyWeightedSum += log.energy;
        pulseWeight += 1;
      }
    } else {
      moodWeightedSum += entry.mood;
      energyWeightedSum += entry.energy;
      pulseWeight += 1;
    }
  }

  let habitRate: number | null = null;
  if (daysLogged > 0 && habits.length > 0) {
    const habitSet = new Set(habits);
    const totalPossible = daysLogged * habits.length;
    const totalDone = scoped.reduce(
      (sum, e) => sum + e.completedHabits.filter((h) => habitSet.has(h)).length,
      0
    );
    habitRate = Math.round((totalDone / totalPossible) * 100);
  }

  return {
    period,
    label,
    daysLogged,
    totalLogs,
    tasksCompleted,
    tasksTotal,
    taskRate: tasksTotal > 0 ? Math.round((tasksCompleted / tasksTotal) * 100) : null,
    avgMood: pulseWeight > 0 ? Number((moodWeightedSum / pulseWeight).toFixed(1)) : null,
    avgEnergy: pulseWeight > 0 ? Number((energyWeightedSum / pulseWeight).toFixed(1)) : null,
    avgSleep: daysLogged > 0 ? Number((sleepSum / daysLogged).toFixed(1)) : null,
    habitRate,
    totalWords,
  };
}

/**
 * Returns the Monday ISO date (YYYY-MM-DD) for the week containing the given ISO date.
 */
export function getWeekStartIso(iso: string): string {
  const dt = parseIso(iso);
  const dow = dt.getDay(); // 0=Sun..6=Sat
  const diffToMonday = dow === 0 ? -6 : 1 - dow;
  dt.setDate(dt.getDate() + diffToMonday);
  return toIso(dt);
}

/**
 * Builds chart trajectory points aggregated by Day (intraday or daily), Week (Mon-Sun), or Month (YYYY-MM).
 */
export function computeGroupedTrendPoints(
  entries: JournalEntry[],
  granularity: 'day' | 'week' | 'month',
  selectedDate?: string
): { mode: 'intraday' | 'daily' | 'weekly' | 'monthly'; points: GroupedTrendPoint[] } {
  const chrono = [...entries].sort((a, b) => a.date.localeCompare(b.date));

  if (granularity === 'day') {
    const selectedEntry = selectedDate ? chrono.find((e) => e.date === selectedDate) : undefined;
    if (selectedEntry && (selectedEntry.logs?.length ?? 0) >= 2) {
      const taskSummary = computeTaskSummary(selectedEntry.tasks);
      return {
        mode: 'intraday',
        points: (selectedEntry.logs ?? []).map((log) => ({
          key: `${selectedEntry.date}-${log.id}`,
          label: log.time,
          sublabel: log.note.slice(0, 64),
          mood: log.mood,
          energy: log.energy,
          tasksCompleted: taskSummary.completed,
          tasksTotal: taskSummary.total,
          logCount: 1,
          daysCount: 1,
          focusDate: selectedEntry.date,
          isMilestone: selectedEntry.isMilestone,
        })),
      };
    }

    // Daily view across recent 24 days
    return {
      mode: 'daily',
      points: chrono.slice(-24).map((entry) => {
        const pulse = deriveDailyPulse(entry.logs, entry.mood, entry.energy);
        const taskSummary = computeTaskSummary(entry.tasks);
        return {
          key: entry.date,
          label: formatShort(entry.date),
          sublabel: entry.title || 'Logged day',
          mood: pulse.moodAvg,
          energy: pulse.energyAvg,
          tasksCompleted: taskSummary.completed,
          tasksTotal: taskSummary.total,
          logCount: pulse.logCount,
          daysCount: 1,
          focusDate: entry.date,
          isMilestone: entry.isMilestone,
        };
      }),
    };
  }

  const buckets = new Map<
    string,
    {
      label: string;
      entries: JournalEntry[];
    }
  >();

  for (const entry of chrono) {
    const bucketKey = granularity === 'week' ? getWeekStartIso(entry.date) : entry.date.slice(0, 7);
    const label =
      granularity === 'week'
        ? `Wk ${formatShort(bucketKey)}`
        : formatMonthLabel(bucketKey);

    const existing = buckets.get(bucketKey);
    if (existing) {
      existing.entries.push(entry);
    } else {
      buckets.set(bucketKey, { label, entries: [entry] });
    }
  }

  const sortedKeys = Array.from(buckets.keys()).sort();
  const points: GroupedTrendPoint[] = sortedKeys.map((key) => {
    const bucket = buckets.get(key)!;
    let moodSum = 0;
    let energySum = 0;
    let weight = 0;
    let tasksCompleted = 0;
    let tasksTotal = 0;
    let logCount = 0;
    let hasMilestone = false;

    for (const e of bucket.entries) {
      const logs = e.logs ?? [];
      logCount += logs.length;
      if (e.isMilestone) hasMilestone = true;
      if (logs.length > 0) {
        for (const l of logs) {
          moodSum += l.mood;
          energySum += l.energy;
          weight += 1;
        }
      } else {
        moodSum += e.mood;
        energySum += e.energy;
        weight += 1;
      }
      const ts = computeTaskSummary(e.tasks);
      tasksCompleted += ts.completed;
      tasksTotal += ts.total;
    }

    const latestInBucket = bucket.entries[bucket.entries.length - 1];
    return {
      key,
      label: bucket.label,
      sublabel: `${bucket.entries.length} ${bucket.entries.length === 1 ? 'day' : 'days'}`,
      mood: Number((moodSum / Math.max(1, weight)).toFixed(1)),
      energy: Number((energySum / Math.max(1, weight)).toFixed(1)),
      tasksCompleted,
      tasksTotal,
      logCount,
      daysCount: bucket.entries.length,
      focusDate: latestInBucket?.date,
      isMilestone: hasMilestone,
    };
  });

  return {
    mode: granularity === 'week' ? 'weekly' : 'monthly',
    points: points.slice(-16),
  };
}
