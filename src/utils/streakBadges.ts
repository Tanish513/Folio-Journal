import type { JournalEntry } from '../types/journal';
import { computeStreaks, daysBetweenIso } from './analytics';

export type StreakBadgeId =
  | 'three-day-spark'
  | 'seven-day-cadence'
  | 'fourteen-day-fortnight'
  | 'thirty-day-edition'
  | 'sixty-day-volume'
  | 'hundred-day-folio';

export interface StreakBadgeDefinition {
  id: StreakBadgeId;
  targetDays: number;
  title: string;
  subtitle: string;
  description: string;
}

export interface StreakBadgeStatus extends StreakBadgeDefinition {
  unlocked: boolean;
  activeInCurrent: boolean;
  earnedOn: string | null;
  currentProgress: number;
  bestProgress: number;
  daysRemaining: number;
  progressPct: number;
}

export interface StreakAchievementSummary {
  currentStreak: number;
  longestStreak: number;
  loggedToday: boolean;
  unlockedCount: number;
  totalCount: number;
  nextMilestone: StreakBadgeStatus | null;
  badges: StreakBadgeStatus[];
}

export const STREAK_BADGES: readonly StreakBadgeDefinition[] = [
  {
    id: 'three-day-spark',
    targetDays: 3,
    title: '3-Day Spark',
    subtitle: 'First rhythm',
    description: 'Three consecutive days of writing — clearing the opening friction.',
  },
  {
    id: 'seven-day-cadence',
    targetDays: 7,
    title: '7-Day Cadence',
    subtitle: 'Full week',
    description: 'One unbroken week of reflections across shifting energy and sleep.',
  },
  {
    id: 'fourteen-day-fortnight',
    targetDays: 14,
    title: '14-Day Fortnight',
    subtitle: 'Living habit',
    description: 'Two consecutive weeks — journaling has settled into daily muscle memory.',
  },
  {
    id: 'thirty-day-edition',
    targetDays: 30,
    title: '30-Day Edition',
    subtitle: 'Full month',
    description: 'Thirty straight days logged — enough depth to reveal real personal patterns.',
  },
  {
    id: 'sixty-day-volume',
    targetDays: 60,
    title: '60-Day Volume',
    subtitle: 'Two months',
    description: 'Sixty consecutive pages capturing seasons, routines, and steady craft.',
  },
  {
    id: 'hundred-day-folio',
    targetDays: 100,
    title: '100-Day Folio',
    subtitle: 'Centurion archive',
    description: 'One hundred consecutive days — a lasting monograph of your own life.',
  },
];

/**
 * Finds the first ISO date on which each consecutive-day threshold was reached.
 */
function computeFirstEarnedDates(
  entries: JournalEntry[],
  thresholds: number[]
): Map<number, string> {
  const earned = new Map<number, string>();
  if (entries.length === 0) return earned;

  const uniqueDatesAsc = Array.from(new Set(entries.map((e) => e.date))).sort();
  let run = 0;
  let prev: string | null = null;

  for (const date of uniqueDatesAsc) {
    if (prev && daysBetweenIso(prev, date) === 1) {
      run += 1;
    } else {
      run = 1;
    }

    for (const target of thresholds) {
      if (run >= target && !earned.has(target)) {
        earned.set(target, date);
      }
    }
    prev = date;
  }

  return earned;
}

/**
 * Evaluates consecutive writing-day achievements and next-milestone progress.
 */
export function computeStreakAchievements(
  entries: JournalEntry[],
  todayIso: string
): StreakAchievementSummary {
  const { current: currentStreak, longest: longestStreak } = computeStreaks(entries, todayIso);
  const loggedToday = entries.some((e) => e.date === todayIso);
  const earnedDates = computeFirstEarnedDates(
    entries,
    STREAK_BADGES.map((b) => b.targetDays)
  );

  const badges: StreakBadgeStatus[] = STREAK_BADGES.map((def) => {
    const unlocked = longestStreak >= def.targetDays;
    const activeInCurrent = currentStreak >= def.targetDays;
    const currentProgress = Math.min(def.targetDays, currentStreak);
    const bestProgress = Math.min(def.targetDays, longestStreak);
    const daysRemaining = unlocked ? 0 : Math.max(0, def.targetDays - currentStreak);
    const progressPct = unlocked
      ? 100
      : Math.min(99, Math.round((currentProgress / def.targetDays) * 100));

    return {
      ...def,
      unlocked,
      activeInCurrent,
      earnedOn: unlocked ? (earnedDates.get(def.targetDays) ?? null) : null,
      currentProgress,
      bestProgress,
      daysRemaining,
      progressPct,
    };
  });

  const unlockedCount = badges.filter((b) => b.unlocked).length;
  const nextMilestone = badges.find((b) => !b.unlocked) ?? null;

  return {
    currentStreak,
    longestStreak,
    loggedToday,
    unlockedCount,
    totalCount: badges.length,
    nextMilestone,
    badges,
  };
}

export interface EmblemPalette {
  tileFill: string;
  tileBorder: string;
  primary: string;
  accent: string;
  accentFillOpacity: number;
}

const EMBLEM_TIER_TOKENS: Record<StreakBadgeId, { primary: string; accent: string }> = {
  'three-day-spark': { primary: 'var(--emblem-b)', accent: 'var(--emblem-a)' },
  'seven-day-cadence': { primary: 'var(--emblem-a)', accent: 'var(--emblem-c)' },
  'fourteen-day-fortnight': { primary: 'var(--emblem-c)', accent: 'var(--emblem-b)' },
  'thirty-day-edition': { primary: 'var(--emblem-a)', accent: 'var(--emblem-b)' },
  'sixty-day-volume': { primary: 'var(--emblem-b)', accent: 'var(--emblem-c)' },
  'hundred-day-folio': { primary: 'var(--emblem-crest)', accent: 'var(--emblem-a)' },
};

/**
 * Resolves theme-aware SVG colors for a milestone emblem.
 * Unlocked emblems use full theme tier colors on a softly tinted seal plate;
 * in-progress emblems use a calmer muted tint of the same theme tier color.
 */
export function getEmblemPalette(id: StreakBadgeId, unlocked: boolean): EmblemPalette {
  const tier = EMBLEM_TIER_TOKENS[id];

  if (unlocked) {
    return {
      tileFill: `color-mix(in srgb, ${tier.primary} var(--emblem-tile-mix), var(--paper))`,
      tileBorder: `color-mix(in srgb, ${tier.primary} var(--emblem-border-mix), var(--rule))`,
      primary: tier.primary,
      accent: tier.accent,
      accentFillOpacity: 0.32,
    };
  }

  return {
    tileFill: `color-mix(in srgb, ${tier.primary} var(--emblem-locked-tile-mix), var(--paper))`,
    tileBorder: `color-mix(in srgb, ${tier.primary} var(--emblem-locked-border-mix), var(--rule))`,
    primary: `color-mix(in srgb, ${tier.primary} var(--emblem-locked-stroke-mix), var(--ink-3))`,
    accent: `color-mix(in srgb, ${tier.accent} var(--emblem-locked-accent-mix), var(--ink-3))`,
    accentFillOpacity: 0.16,
  };
}
