import type { JournalEntry } from '../types/journal';
import { getTodayIso, parseIsoDate } from './analytics';
import { computeTaskSummary } from './rollups';

export interface MonthGridCell {
  iso: string;
  dayNumber: number;
  inCurrentMonth: boolean;
  isToday: boolean;
  isFuture: boolean;
}

export interface MonthGrid {
  year: number;
  monthIndex: number; // 0..11
  monthLabel: string;
  cells: MonthGridCell[];
}

export type CalendarEntryStatus =
  | 'milestone'
  | 'complete'
  | 'logged'
  | 'in-progress'
  | 'empty'
  | 'future';

export interface CalendarDayBadgeInfo {
  status: CalendarEntryStatus;
  label: string;
  shortLabel: string;
  mood: number;
  habitRatio: number;
  completedHabitsCount: number;
  tasksCompleted: number;
  tasksTotal: number;
  logCount: number;
  isPinned: boolean;
}

export interface MonthSummary {
  monthKey: string;
  eligibleDays: number;
  loggedDays: number;
  milestoneCount: number;
  completeCount: number;
  inProgressCount: number;
  loggedOnlyCount: number;
  avgMood: number | null;
  avgHabitRate: number | null;
}

export function getYearMonthFromIso(iso: string): { year: number; monthIndex: number } {
  const dt = parseIsoDate(iso);
  return {
    year: dt.getFullYear(),
    monthIndex: dt.getMonth(),
  };
}

export function formatMonthKey(year: number, monthIndex: number): string {
  return `${year}-${String(monthIndex + 1).padStart(2, '0')}`;
}

export function shiftMonth(
  year: number,
  monthIndex: number,
  deltaMonths: number
): { year: number; monthIndex: number } {
  const dt = new Date(year, monthIndex + deltaMonths, 1, 12, 0, 0, 0);
  return {
    year: dt.getFullYear(),
    monthIndex: dt.getMonth(),
  };
}

export function isMonthAtOrAfter(
  year: number,
  monthIndex: number,
  limitIso: string
): boolean {
  const limit = getYearMonthFromIso(limitIso);
  if (year > limit.year) return true;
  if (year === limit.year && monthIndex >= limit.monthIndex) return true;
  return false;
}

export function buildMonthGrid(
  year: number,
  monthIndex: number,
  todayIso: string
): MonthGrid {
  const firstOfMonth = new Date(year, monthIndex, 1, 12, 0, 0, 0);
  const startWeekday = firstOfMonth.getDay(); // 0 = Sun
  const daysInMonth = new Date(year, monthIndex + 1, 0, 12, 0, 0, 0).getDate();

  // Compute complete weeks (35 or 42 cells) so the grid stays balanced
  const totalSlots = startWeekday + daysInMonth;
  const cellCount = Math.ceil(totalSlots / 7) * 7;

  const cells: MonthGridCell[] = [];
  for (let i = 0; i < cellCount; i++) {
    const dt = new Date(year, monthIndex, 1 - startWeekday + i, 12, 0, 0, 0);
    const iso = getTodayIso(dt);
    cells.push({
      iso,
      dayNumber: dt.getDate(),
      inCurrentMonth: dt.getMonth() === monthIndex && dt.getFullYear() === year,
      isToday: iso === todayIso,
      isFuture: iso > todayIso,
    });
  }

  const monthLabel = new Intl.DateTimeFormat('en-US', {
    month: 'long',
    year: 'numeric',
  }).format(firstOfMonth);

  return {
    year,
    monthIndex,
    monthLabel,
    cells,
  };
}

/**
 * Classifies a calendar day's journal entry into a clear, accessible status badge tier.
 */
export function classifyCalendarDayStatus(
  cell: Pick<MonthGridCell, 'isFuture'>,
  entry: JournalEntry | null | undefined,
  habits: string[]
): CalendarDayBadgeInfo {
  if (cell.isFuture) {
    return {
      status: 'future',
      label: 'Upcoming',
      shortLabel: '',
      mood: 0,
      habitRatio: 0,
      completedHabitsCount: 0,
      tasksCompleted: 0,
      tasksTotal: 0,
      logCount: 0,
      isPinned: false,
    };
  }

  if (!entry) {
    return {
      status: 'empty',
      label: 'No entry',
      shortLabel: '',
      mood: 0,
      habitRatio: 0,
      completedHabitsCount: 0,
      tasksCompleted: 0,
      tasksTotal: 0,
      logCount: 0,
      isPinned: false,
    };
  }

  const habitSet = new Set(habits);
  const completedHabitsCount = entry.completedHabits.filter((h) => habitSet.has(h)).length;
  const habitRatio = habits.length > 0 ? Math.min(1, completedHabitsCount / habits.length) : 0;
  const taskSummary = computeTaskSummary(entry.tasks);
  const logCount = entry.logs?.length ?? 0;
  const isPinned = Boolean(entry.isMilestone);

  let status: CalendarEntryStatus = 'logged';
  let label = 'Logged';
  let shortLabel = 'Logged';

  if (isPinned) {
    status = 'milestone';
    label = 'Pinned milestone';
    shortLabel = 'Pinned';
  } else if (taskSummary.total > 0 && taskSummary.completed < taskSummary.total) {
    status = 'in-progress';
    label = `${taskSummary.completed}/${taskSummary.total} tasks done`;
    shortLabel = `${taskSummary.completed}/${taskSummary.total}`;
  } else if (
    (taskSummary.total > 0 && taskSummary.completed === taskSummary.total) ||
    (habits.length > 0 && habitRatio >= 0.75)
  ) {
    status = 'complete';
    label = 'Day complete';
    shortLabel = 'Done';
  }

  return {
    status,
    label,
    shortLabel,
    mood: entry.mood,
    habitRatio,
    completedHabitsCount,
    tasksCompleted: taskSummary.completed,
    tasksTotal: taskSummary.total,
    logCount,
    isPinned,
  };
}

/**
 * Computes summary counts and averages strictly for in-month days (excluding overflow padding cells).
 */
export function computeMonthSummary(
  grid: MonthGrid,
  entries: JournalEntry[],
  habits: string[]
): MonthSummary {
  const byDate = new Map(entries.map((e) => [e.date, e]));
  let eligibleDays = 0;
  let loggedDays = 0;
  let milestoneCount = 0;
  let completeCount = 0;
  let inProgressCount = 0;
  let loggedOnlyCount = 0;
  let moodSum = 0;
  let habitRatioSum = 0;

  for (const cell of grid.cells) {
    if (!cell.inCurrentMonth || cell.isFuture) continue;
    eligibleDays += 1;
    const entry = byDate.get(cell.iso) ?? null;
    if (!entry) continue;

    const info = classifyCalendarDayStatus(cell, entry, habits);
    loggedDays += 1;
    moodSum += entry.mood;
    habitRatioSum += info.habitRatio;

    if (info.status === 'milestone') milestoneCount += 1;
    else if (info.status === 'complete') completeCount += 1;
    else if (info.status === 'in-progress') inProgressCount += 1;
    else if (info.status === 'logged') loggedOnlyCount += 1;
  }

  return {
    monthKey: formatMonthKey(grid.year, grid.monthIndex),
    eligibleDays,
    loggedDays,
    milestoneCount,
    completeCount,
    inProgressCount,
    loggedOnlyCount,
    avgMood: loggedDays > 0 ? Number((moodSum / loggedDays).toFixed(1)) : null,
    avgHabitRate:
      loggedDays > 0 && habits.length > 0
        ? Math.round((habitRatioSum / loggedDays) * 100)
        : null,
  };
}
