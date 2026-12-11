import React, { useMemo, useState } from 'react';
import { ArrowRight, Check } from 'lucide-react';
import type { JournalEntry } from '../types/journal';
import { formatShortDate } from '../utils/analytics';
import {
  computeStreakAchievements,
  getEmblemPalette,
  type StreakBadgeId,
} from '../utils/streakBadges';

interface StreakMilestonesSectionProps {
  entries: JournalEntry[];
  todayIso: string;
  onSelectDateAndFocus: (iso: string) => void;
}

type BadgeFilter = 'all' | 'unlocked' | 'upcoming';

/**
 * Bespoke geometric editorial emblem per writing-streak milestone.
 * Draws distinct tier colors from the active theme's editorial palette,
 * softening smoothly for in-progress milestones and maintaining high contrast in Gazette Mono.
 */
const MilestoneEmblem: React.FC<{ id: StreakBadgeId; unlocked: boolean }> = ({
  id,
  unlocked,
}) => {
  const palette = getEmblemPalette(id, unlocked);
  const stroke = palette.primary;
  const accent = palette.accent;

  return (
    <svg
      width="36"
      height="36"
      viewBox="0 0 36 36"
      fill="none"
      aria-hidden="true"
      className="shrink-0"
    >
      <rect
        x="1"
        y="1"
        width="34"
        height="34"
        stroke={palette.tileBorder}
        fill={palette.tileFill}
      />
      {id === 'three-day-spark' && (
        <>
          <line x1="11" y1="24" x2="11" y2="16" stroke={stroke} strokeWidth="2" />
          <line x1="18" y1="24" x2="18" y2="12" stroke={stroke} strokeWidth="2" />
          <line x1="25" y1="24" x2="25" y2="16" stroke={accent} strokeWidth="2" />
        </>
      )}
      {id === 'seven-day-cadence' && (
        <>
          <circle cx="18" cy="18" r="9" stroke={stroke} strokeWidth="1.75" />
          <circle cx="18" cy="9" r="2" fill={accent} />
          <circle cx="25.5" cy="14" r="1.5" fill={stroke} />
          <circle cx="25.5" cy="22" r="1.5" fill={stroke} />
          <circle cx="18" cy="27" r="1.5" fill={stroke} />
          <circle cx="10.5" cy="22" r="1.5" fill={stroke} />
          <circle cx="10.5" cy="14" r="1.5" fill={stroke} />
        </>
      )}
      {id === 'fourteen-day-fortnight' && (
        <>
          <polygon
            points="18,7 28,18 18,29 8,18"
            stroke={stroke}
            strokeWidth="1.75"
          />
          <polygon
            points="18,12.5 23,18 18,23.5 13,18"
            fill={accent}
            fillOpacity={palette.accentFillOpacity}
            stroke={accent}
            strokeWidth="1.5"
          />
        </>
      )}
      {id === 'thirty-day-edition' && (
        <>
          <circle cx="18" cy="18" r="9.5" stroke={stroke} strokeWidth="1.75" />
          <path
            d="M18 8.5 A9.5 9.5 0 0 1 18 27.5 A5.5 9.5 0 0 0 18 8.5 Z"
            fill={accent}
            fillOpacity={palette.accentFillOpacity}
            stroke={accent}
            strokeWidth="1.2"
          />
        </>
      )}
      {id === 'sixty-day-volume' && (
        <>
          <rect
            x="9"
            y="10"
            width="9"
            height="16"
            fill={stroke}
            fillOpacity={palette.accentFillOpacity * 0.45}
            stroke={stroke}
            strokeWidth="1.6"
          />
          <rect
            x="18"
            y="10"
            width="9"
            height="16"
            fill={accent}
            fillOpacity={palette.accentFillOpacity * 0.45}
            stroke={accent}
            strokeWidth="1.6"
          />
          <line x1="12" y1="14" x2="15" y2="14" stroke={stroke} strokeWidth="1.3" />
          <line x1="21" y1="14" x2="24" y2="14" stroke={accent} strokeWidth="1.3" />
          <line x1="21" y1="18" x2="24" y2="18" stroke={accent} strokeWidth="1.3" />
        </>
      )}
      {id === 'hundred-day-folio' && (
        <>
          <circle cx="18" cy="18" r="10" stroke={stroke} strokeWidth="1.75" />
          <polygon
            points="18,10 20.4,15.6 26,18 20.4,20.4 18,26 15.6,20.4 10,18 15.6,15.6"
            fill={accent}
            fillOpacity={palette.accentFillOpacity}
            stroke={accent}
            strokeWidth="1.5"
          />
        </>
      )}
    </svg>
  );
};

export const StreakMilestonesSection: React.FC<StreakMilestonesSectionProps> = ({
  entries,
  todayIso,
  onSelectDateAndFocus,
}) => {
  const [filter, setFilter] = useState<BadgeFilter>('all');

  const summary = useMemo(
    () => computeStreakAchievements(entries, todayIso),
    [entries, todayIso]
  );

  const visibleBadges = useMemo(() => {
    if (filter === 'unlocked') return summary.badges.filter((b) => b.unlocked);
    if (filter === 'upcoming') return summary.badges.filter((b) => !b.unlocked);
    return summary.badges;
  }, [summary.badges, filter]);

  const nextTarget = summary.nextMilestone;
  const overallProgressPct = nextTarget
    ? Math.min(99, Math.round((summary.currentStreak / nextTarget.targetDays) * 100))
    : 100;

  return (
    <div
      aria-labelledby="streak-milestones-heading"
      className="pt-12 border-t flex flex-col gap-6"
      style={{ borderColor: 'var(--rule)' }}
    >
      {/* Header & Interactive Filter */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h3 id="streak-milestones-heading" className="font-display text-xl sm:text-2xl leading-tight mb-1">
            Writing streak &amp; milestones
          </h3>
          <p className="text-xs font-mono-tabular m-0" style={{ color: 'var(--ink-3)' }}>
            {summary.unlockedCount} of {summary.totalCount} unlocked · Current streak{' '}
            {summary.currentStreak}d · Longest {summary.longestStreak}d
          </p>
        </div>

        <div
          className="folio-seg-group !flex-nowrap"
          role="group"
          aria-label="Filter writing streak milestones"
        >
          <button
            type="button"
            className="folio-seg-btn !min-h-[30px] !px-2.5 text-xs whitespace-nowrap"
            aria-pressed={filter === 'all'}
            onClick={() => setFilter('all')}
          >
            All ({summary.totalCount})
          </button>
          <button
            type="button"
            className="folio-seg-btn !min-h-[30px] !px-2.5 text-xs whitespace-nowrap"
            aria-pressed={filter === 'unlocked'}
            onClick={() => setFilter('unlocked')}
          >
            Unlocked ({summary.unlockedCount})
          </button>
          <button
            type="button"
            className="folio-seg-btn !min-h-[30px] !px-2.5 text-xs whitespace-nowrap"
            aria-pressed={filter === 'upcoming'}
            onClick={() => setFilter('upcoming')}
          >
            In progress ({summary.totalCount - summary.unlockedCount})
          </button>
        </div>
      </div>

      {/* Active Streak & Next-Milestone Progress Strip */}
      <div
        className="p-4 sm:px-5 sm:py-4 border flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4"
        style={{
          background: 'var(--paper-raised)',
          borderColor: 'var(--rule)',
        }}
      >
        <div className="flex items-baseline gap-4 shrink-0">
          <div>
            <span
              className="font-display text-3xl sm:text-4xl leading-none tabular-nums block"
              style={{ color: 'var(--ink)' }}
            >
              {summary.currentStreak}d
            </span>
            <span className="text-xs block mt-1" style={{ color: 'var(--ink-3)' }}>
              consecutive writing
            </span>
          </div>
        </div>

        <div className="flex-1 max-w-2xl flex flex-col gap-2">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span style={{ color: 'var(--ink)' }}>
              {nextTarget ? (
                <>
                  Next milestone: <strong className="font-semibold">{nextTarget.title}</strong>
                </>
              ) : (
                <strong className="font-semibold">All six writing milestones unlocked</strong>
              )}
            </span>
            <span className="font-mono-tabular" style={{ color: 'var(--ink-3)' }}>
              {nextTarget
                ? `${summary.currentStreak} / ${nextTarget.targetDays} days · ${nextTarget.daysRemaining} ${nextTarget.daysRemaining === 1 ? 'day' : 'days'} to go`
                : `${summary.longestStreak}d personal best`}
            </span>
          </div>

          <div
            className="h-1.5 w-full overflow-hidden"
            style={{ background: 'var(--rule)' }}
            role="progressbar"
            aria-label={
              nextTarget
                ? `Progress toward ${nextTarget.title}`
                : 'All writing streak milestones complete'
            }
            aria-valuenow={overallProgressPct}
            aria-valuemin={0}
            aria-valuemax={100}
          >
            <div
              className="h-full transition-all duration-500"
              style={{
                width: `${overallProgressPct}%`,
                background: 'var(--band)',
              }}
            />
          </div>

          {!summary.loggedToday && summary.currentStreak > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs pt-0.5">
              <span style={{ color: 'var(--ink-2)' }}>
                Yesterday’s grace window is active — save today’s entry to reach{' '}
                <span className="font-mono-tabular">{summary.currentStreak + 1}</span> days.
              </span>
              <button
                type="button"
                onClick={() => onSelectDateAndFocus(todayIso)}
                className="inline-flex items-center gap-1 bg-transparent border-0 p-0 text-xs font-medium underline underline-offset-4 cursor-pointer whitespace-nowrap"
                style={{ color: 'var(--violet-ink)' }}
              >
                <span>Write today’s page</span>
                <ArrowRight className="w-3 h-3" aria-hidden="true" />
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Milestone Badges Grid */}
      {visibleBadges.length === 0 ? (
        <div
          className="p-6 border text-center text-sm"
          style={{
            borderColor: 'var(--rule)',
            background: 'var(--paper-raised)',
            color: 'var(--ink-3)',
          }}
        >
          {filter === 'unlocked'
            ? 'Save three consecutive daily entries to unlock your first writing milestone.'
            : 'Every writing milestone is already unlocked — keep your folio going.'}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {visibleBadges.map((badge) => (
            <article
              key={badge.id}
              className="p-4 border flex flex-col justify-between gap-4"
              style={{
                background: badge.unlocked ? 'var(--paper-raised)' : 'transparent',
                borderColor: badge.unlocked ? 'var(--rule)' : 'var(--rule)',
                opacity: badge.unlocked ? 1 : 0.82,
              }}
            >
              <div className="flex flex-col gap-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <MilestoneEmblem id={badge.id} unlocked={badge.unlocked} />
                    <div>
                      <p
                        className="font-mono-tabular text-xs m-0"
                        style={{
                          color: badge.unlocked ? 'var(--violet-ink)' : 'var(--ink-3)',
                        }}
                      >
                        {badge.targetDays}d · {badge.subtitle}
                      </p>
                      <h4
                        className="font-display text-lg leading-snug m-0"
                        style={{ color: 'var(--ink)' }}
                      >
                        {badge.title}
                      </h4>
                    </div>
                  </div>

                  {badge.unlocked && (
                    <span
                      className="inline-flex items-center gap-1 text-xs font-mono-tabular shrink-0"
                      style={{ color: 'var(--violet-ink)' }}
                      aria-label={`${badge.title} unlocked`}
                    >
                      <Check className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Earned</span>
                    </span>
                  )}
                </div>

                <p className="text-xs leading-relaxed m-0" style={{ color: 'var(--ink-2)' }}>
                  {badge.description}
                </p>
              </div>

              {/* Footer: Earned date + jump OR Progress bar */}
              <div className="pt-3 border-t" style={{ borderColor: 'var(--rule)' }}>
                {badge.unlocked ? (
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-mono-tabular" style={{ color: 'var(--ink-3)' }}>
                      {badge.earnedOn
                        ? `Unlocked ${formatShortDate(badge.earnedOn)}`
                        : 'Unlocked'}
                    </span>
                    {badge.earnedOn && (
                      <button
                        type="button"
                        onClick={() => onSelectDateAndFocus(badge.earnedOn!)}
                        className="inline-flex items-center gap-1 bg-transparent border-0 p-0 text-xs font-medium underline underline-offset-4 cursor-pointer whitespace-nowrap"
                        style={{ color: 'var(--ink)' }}
                      >
                        <span>View page</span>
                        <ArrowRight className="w-3 h-3" aria-hidden="true" />
                      </button>
                    )}
                  </div>
                ) : (
                  <div className="flex flex-col gap-1.5">
                    <div className="flex items-center justify-between text-xs font-mono-tabular">
                      <span style={{ color: 'var(--ink-3)' }}>
                        {badge.currentProgress} / {badge.targetDays} days
                      </span>
                      <span style={{ color: 'var(--ink-3)' }}>
                        {badge.daysRemaining} to go
                      </span>
                    </div>
                    <div className="h-1 w-full overflow-hidden" style={{ background: 'var(--rule)' }}>
                      <div
                        className="h-full transition-all duration-500"
                        style={{
                          width: `${badge.progressPct}%`,
                          background: 'var(--violet)',
                        }}
                      />
                    </div>
                  </div>
                )}
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
};
