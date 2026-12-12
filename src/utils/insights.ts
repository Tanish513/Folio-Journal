import type { JournalEntry } from '../types/journal';

export interface WeekdayInsight {
  weekdayIndex: number;
  label: string;
  avgMood: number;
  count: number;
}

export interface HabitLiftInsight {
  habit: string;
  lift: number;
  withAvg: number;
  withoutAvg: number;
  doneDays: number;
}

export interface SleepMoodInsight {
  restedAvgMood: number;
  shortAvgMood: number;
  lift: number;
  restedDays: number;
  shortDays: number;
}

export interface PersonalInsightsSummary {
  bestWeekday: WeekdayInsight | null;
  topMoodHabit: HabitLiftInsight | null;
  sleepComparison: SleepMoodInsight | null;
  avgWordsPerEntry: number;
  milestoneCount: number;
  personalCount: number;
  analyzedCount: number;
  usingSamples: boolean;
}

const WEEKDAY_NAMES = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
] as const;

function parseIsoWeekday(dateIso: string): number | null {
  const parts = dateIso.split('-').map(Number);
  if (parts.length !== 3 || parts.some((n) => !Number.isFinite(n))) return null;
  const [y, m, d] = parts;
  const dt = new Date(Date.UTC(y, m - 1, d));
  if (Number.isNaN(dt.getTime())) return null;
  return dt.getUTCDay();
}

function countEntryWords(entry: JournalEntry): number {
  const combined = `${entry.title} ${entry.body} ${entry.highlight}`.trim();
  if (!combined) return 0;
  return combined.split(/\s+/).filter(Boolean).length;
}

/**
 * Picks a memorable past journal page for the Memory Jar.
 * Prioritizes personal written entries when present, and avoids repeating the
 * currently displayed date whenever another candidate is available.
 */
export function pickRandomMemory(
  entries: JournalEntry[],
  excludeDate?: string,
  randomFn: () => number = Math.random
): JournalEntry | null {
  if (entries.length === 0) return null;

  const personalWithText = entries.filter(
    (e) => !e.isSample && (e.highlight.trim() || e.body.trim() || e.title.trim())
  );
  const allWithText = entries.filter(
    (e) => e.highlight.trim() || e.body.trim() || e.title.trim()
  );

  const basePool =
    personalWithText.length > 0
      ? personalWithText
      : allWithText.length > 0
        ? allWithText
        : entries;

  const filteredPool =
    excludeDate && basePool.length > 1
      ? basePool.filter((e) => e.date !== excludeDate)
      : basePool;

  const raw = randomFn();
  const safeRatio = Number.isFinite(raw) ? Math.max(0, Math.min(0.999999, raw)) : 0;
  const index = Math.floor(safeRatio * filteredPool.length);
  return filteredPool[index] ?? filteredPool[0] ?? null;
}

/**
 * Computes real mathematical journaling patterns (best weekday, strongest
 * mood-lifting habit, and rested vs short sleep comparison) without any AI or
 * mock data. Uses exclusively personal entries once at least 3 personal entries
 * exist; otherwise analyzes the full journal archive transparently.
 */
export function computePersonalInsights(
  entries: JournalEntry[],
  habits: string[]
): PersonalInsightsSummary {
  const personalEntries = entries.filter((e) => !e.isSample);
  const usingSamples = personalEntries.length < 3 && entries.some((e) => e.isSample);
  const scoped = usingSamples ? entries : personalEntries;

  if (scoped.length === 0) {
    return {
      bestWeekday: null,
      topMoodHabit: null,
      sleepComparison: null,
      avgWordsPerEntry: 0,
      milestoneCount: 0,
      personalCount: personalEntries.length,
      analyzedCount: 0,
      usingSamples: false,
    };
  }

  // 1. Best weekday by average mood
  const weekdayBuckets = new Map<number, { sum: number; count: number }>();
  for (const entry of scoped) {
    const dow = parseIsoWeekday(entry.date);
    if (dow === null) continue;
    const prev = weekdayBuckets.get(dow) ?? { sum: 0, count: 0 };
    weekdayBuckets.set(dow, { sum: prev.sum + entry.mood, count: prev.count + 1 });
  }

  let bestWeekday: WeekdayInsight | null = null;
  for (const [dow, bucket] of weekdayBuckets.entries()) {
    const avg = bucket.sum / bucket.count;
    if (
      !bestWeekday ||
      avg > bestWeekday.avgMood ||
      (avg === bestWeekday.avgMood && bucket.count > bestWeekday.count)
    ) {
      bestWeekday = {
        weekdayIndex: dow,
        label: WEEKDAY_NAMES[dow],
        avgMood: Number(avg.toFixed(1)),
        count: bucket.count,
      };
    }
  }

  // 2. Top mood-lifting habit (requires >= 2 days done and >= 2 days not done)
  let topMoodHabit: HabitLiftInsight | null = null;
  for (const habit of habits) {
    let withSum = 0;
    let withCount = 0;
    let withoutSum = 0;
    let withoutCount = 0;

    for (const entry of scoped) {
      const done = entry.completedHabits.includes(habit);
      if (done) {
        withSum += entry.mood;
        withCount += 1;
      } else {
        withoutSum += entry.mood;
        withoutCount += 1;
      }
    }

    if (withCount >= 2 && withoutCount >= 2) {
      const withAvg = withSum / withCount;
      const withoutAvg = withoutSum / withoutCount;
      const lift = Number((withAvg - withoutAvg).toFixed(2));
      if (!topMoodHabit || lift > topMoodHabit.lift) {
        topMoodHabit = {
          habit,
          lift,
          withAvg: Number(withAvg.toFixed(1)),
          withoutAvg: Number(withoutAvg.toFixed(1)),
          doneDays: withCount,
        };
      }
    }
  }

  // 3. Sleep sweet spot (>= 7.5h vs < 7.5h)
  let restedSum = 0;
  let restedCount = 0;
  let shortSum = 0;
  let shortCount = 0;

  for (const entry of scoped) {
    if (entry.sleepHours >= 7.5) {
      restedSum += entry.mood;
      restedCount += 1;
    } else if (entry.sleepHours > 0) {
      shortSum += entry.mood;
      shortCount += 1;
    }
  }

  const sleepComparison: SleepMoodInsight | null =
    restedCount >= 1 && shortCount >= 1
      ? {
          restedAvgMood: Number((restedSum / restedCount).toFixed(1)),
          shortAvgMood: Number((shortSum / shortCount).toFixed(1)),
          lift: Number((restedSum / restedCount - shortSum / shortCount).toFixed(1)),
          restedDays: restedCount,
          shortDays: shortCount,
        }
      : null;

  const totalWords = scoped.reduce((acc, e) => acc + countEntryWords(e), 0);
  const avgWordsPerEntry = Math.round(totalWords / scoped.length);
  const milestoneCount = scoped.filter((e) => e.isMilestone).length;

  return {
    bestWeekday,
    topMoodHabit,
    sleepComparison,
    avgWordsPerEntry,
    milestoneCount,
    personalCount: personalEntries.length,
    analyzedCount: scoped.length,
    usingSamples,
  };
}
