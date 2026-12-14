import React, { useEffect, useMemo, useRef } from 'react';
import { Award, Check, Sparkles, X } from 'lucide-react';
import type { HogwartsHouse, JournalEntry } from '../types/journal';
import {
  computeHouseCupStandings,
  HOGWARTS_HOUSES,
  HOUSE_POINTS_WEIGHTS,
  type HouseCupStanding,
} from '../utils/hogwarts';

interface HouseCupModalProps {
  open: boolean;
  entries: JournalEntry[];
  habits: string[];
  todayIso: string;
  selectedHouse: HogwartsHouse;
  focusSessionsCount?: number;
  waxSealsCount?: number;
  onSelectHouse: (house: HogwartsHouse) => void;
  onOpenSorting: () => void;
  onClose: () => void;
}

const HouseHourglassSvg: React.FC<{ standing: HouseCupStanding }> = ({ standing }) => {
  const { house, fillPercent, isUserHouse } = standing;
  const clipId = `hourglass-lower-${house.id}`;
  // Lower bulb spans y=66..118 (height 52)
  const bulbBottom = 118;
  const bulbHeight = 52;
  const fillH = Math.max(6, Math.round((fillPercent / 100) * bulbHeight));
  const fillY = bulbBottom - fillH;

  return (
    <svg
      viewBox="0 0 80 134"
      className="w-16 h-[108px] mx-auto block"
      aria-hidden="true"
    >
      <defs>
        <clipPath id={clipId}>
          <path d="M40 66 C48 73 61 85 61 103 C61 113 52 118 40 118 C28 118 19 113 19 103 C19 85 32 73 40 66 Z" />
        </clipPath>
        <linearGradient id={`gem-grad-${house.id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={house.gemGlowHex} />
          <stop offset="55%" stopColor={house.gemHex} />
          <stop offset="100%" stopColor={house.bannerHex} />
        </linearGradient>
      </defs>

      {/* Ornate top & bottom brass/silver finials */}
      <rect x="14" y="6" width="52" height="5" rx="1.5" fill={house.metalHex} />
      <rect x="20" y="11" width="40" height="3" fill={house.bannerHex} />
      <rect x="14" y="123" width="52" height="5" rx="1.5" fill={house.metalHex} />
      <rect x="20" y="120" width="40" height="3" fill={house.bannerHex} />

      {/* Twin slender side pillars */}
      <line x1="18" y1="12" x2="18" y2="122" stroke={house.metalHex} strokeWidth="2.2" opacity="0.82" />
      <line x1="62" y1="12" x2="62" y2="122" stroke={house.metalHex} strokeWidth="2.2" opacity="0.82" />

      {/* Upper & lower glass chambers */}
      <path
        d="M19 16 C19 36 32 51 40 60 C48 51 61 36 61 16 Z"
        fill="color-mix(in srgb, var(--paper-raised) 40%, transparent)"
        stroke={house.metalHex}
        strokeWidth="1.3"
        opacity="0.72"
      />
      <path
        d="M40 66 C48 73 61 85 61 103 C61 113 52 118 40 118 C28 118 19 113 19 103 C19 85 32 73 40 66 Z"
        fill="color-mix(in srgb, var(--paper-raised) 36%, transparent)"
        stroke={house.metalHex}
        strokeWidth={isUserHouse ? '1.8' : '1.3'}
      />

      {/* Neck jewel trickle */}
      <line
        x1="40"
        y1="58"
        x2="40"
        y2={Math.max(68, fillY + 4)}
        stroke={house.gemGlowHex}
        strokeWidth="1.5"
        strokeDasharray="2 3"
        opacity="0.85"
      />

      {/* Jewel fill clipped inside lower bulb */}
      <g clipPath={`url(#${clipId})`}>
        <rect
          x="16"
          y={fillY}
          width="48"
          height={fillH + 4}
          fill={`url(#gem-grad-${house.id})`}
        />
        {/* Faceted gem highlights */}
        <polygon
          points={`30,${fillY + 6} 36,${fillY + 2} 42,${fillY + 7} 35,${fillY + 11}`}
          fill="#FFFFFF"
          opacity="0.32"
        />
        <polygon
          points={`45,${fillY + 12} 51,${fillY + 8} 55,${fillY + 14} 49,${fillY + 17}`}
          fill="#FFFFFF"
          opacity="0.24"
        />
        <circle cx="34" cy={Math.min(112, fillY + 18)} r="2.2" fill="#FFFFFF" opacity="0.28" />
        <circle cx="48" cy={Math.min(114, fillY + 24)} r="1.8" fill="#FFFFFF" opacity="0.22" />
      </g>

      {/* Subtle glass specular highlight */}
      <path
        d="M25 22 C25 34 31 44 36 51"
        fill="none"
        stroke="#FFFFFF"
        strokeWidth="1.4"
        strokeLinecap="round"
        opacity="0.4"
      />
      <path
        d="M24 98 C24 89 29 81 35 74"
        fill="none"
        stroke="#FFFFFF"
        strokeWidth="1.4"
        strokeLinecap="round"
        opacity="0.35"
      />
    </svg>
  );
};

export const HouseCupModal: React.FC<HouseCupModalProps> = ({
  open,
  entries,
  habits,
  todayIso,
  selectedHouse,
  focusSessionsCount = 0,
  waxSealsCount = 0,
  onSelectHouse,
  onOpenSorting,
  onClose,
}) => {
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  const summary = useMemo(
    () =>
      computeHouseCupStandings(entries, habits, todayIso, selectedHouse, {
        focusSessionsCount,
        waxSealsCount,
      }),
    [entries, habits, todayIso, selectedHouse, focusSessionsCount, waxSealsCount]
  );

  const nextRankSpan = summary.rank.nextPoints
    ? Math.max(1, summary.rank.nextPoints - summary.rank.minPoints)
    : 1;
  const rankProgressPct = summary.rank.nextPoints
    ? Math.min(
        100,
        Math.round(((summary.breakdown.totalPoints - summary.rank.minPoints) / nextRankSpan) * 100)
      )
    : 100;

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="house-cup-title"
      className="folio-dialog !max-w-[740px]"
      onClose={onClose}
      onClick={(e) => {
        if (e.target === dialogRef.current) onClose();
      }}
    >
      <div className="flex flex-col max-h-[calc(100dvh-48px)]">
        {/* Header */}
        <div
          className="flex items-start justify-between gap-4 px-6 py-4 border-b shrink-0"
          style={{ borderColor: 'var(--rule)', background: 'var(--paper-raised)' }}
        >
          <div>
            <p
              className="text-[11px] uppercase tracking-[0.14em] font-medium m-0 mb-1"
              style={{ color: 'var(--violet-ink)' }}
            >
              Great Hall Hourglasses · Live Chronicle Tally
            </p>
            <h2
              id="house-cup-title"
              className="font-display text-2xl leading-tight m-0"
              style={{ color: 'var(--ink)' }}
            >
              The House Cup
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close House Cup"
            className="folio-btn-outline !min-h-[34px] !px-2.5"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {/* Scrollable body */}
        <div className="overflow-y-auto px-6 py-5 space-y-6">
          {/* Active House & Wizarding Rank Header */}
          <div
            className="p-4 border flex flex-col sm:flex-row sm:items-center justify-between gap-4"
            style={{
              background: 'var(--paper-raised)',
              borderColor: 'var(--rule)',
            }}
          >
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2 text-xs" style={{ color: 'var(--ink-3)' }}>
                <Award className="w-3.5 h-3.5" style={{ color: 'var(--violet-ink)' }} aria-hidden="true" />
                <span className="font-semibold" style={{ color: 'var(--ink)' }}>
                  {summary.userHouse.name}
                </span>
                <span aria-hidden="true">·</span>
                <span>{summary.rank.title}</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono-tabular">Rank #{summary.userRankPosition} of 4</span>
              </div>
              <p className="text-sm m-0" style={{ color: 'var(--ink-2)' }}>
                {summary.pointsToLead === 0
                  ? `${summary.userHouse.name} currently leads the Great Hall hourglasses!`
                  : `${summary.pointsToLead} more points for ${summary.userHouse.name} to claim the House Cup lead.`}
              </p>
              <p className="text-xs italic m-0" style={{ color: 'var(--ink-3)' }}>
                “{summary.userHouse.motto}”
              </p>
            </div>

            <div className="sm:text-right shrink-0">
              <p
                className="font-display text-3xl leading-none font-semibold m-0 font-mono-tabular"
                style={{ color: 'var(--violet-ink)' }}
              >
                {summary.breakdown.totalPoints}
              </p>
              <p className="text-[11px] m-0 mt-1" style={{ color: 'var(--ink-3)' }}>
                {summary.userHouse.gemName} earned
              </p>
            </div>
          </div>

          {/* Rank Progression Hairline */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2 text-xs">
              <span style={{ color: 'var(--ink-2)' }}>
                Standing: <strong style={{ color: 'var(--ink)' }}>{summary.rank.title}</strong> —{' '}
                {summary.rank.description}
              </span>
              <span className="font-mono-tabular shrink-0" style={{ color: 'var(--ink-3)' }}>
                {summary.rank.nextPoints
                  ? `${summary.breakdown.totalPoints} / ${summary.rank.nextPoints} pts`
                  : 'Highest honour'}
              </span>
            </div>
            <div
              className="h-1.5 w-full overflow-hidden"
              style={{ background: 'var(--paper-subtle)' }}
            >
              <div
                className="h-full transition-[width] duration-300"
                style={{
                  width: `${rankProgressPct}%`,
                  background: 'var(--violet)',
                }}
              />
            </div>
          </div>

          {/* Four Great Hall Hourglasses */}
          <div>
            <p className="text-xs font-medium m-0 mb-3" style={{ color: 'var(--ink-2)' }}>
              Four Great Hall Hourglasses
            </p>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {summary.standings.map((standing) => (
                <div
                  key={standing.house.id}
                  className="p-3 border text-center flex flex-col justify-between gap-2"
                  style={{
                    background: standing.isUserHouse ? 'var(--paper-raised)' : 'var(--paper-subtle)',
                    borderColor: standing.isUserHouse ? 'var(--violet)' : 'var(--rule)',
                  }}
                >
                  <div className="flex items-center justify-between text-[11px] font-mono-tabular">
                    <span style={{ color: 'var(--ink-3)' }}>#{standing.rank}</span>
                    {standing.isUserHouse && (
                      <span className="font-semibold" style={{ color: 'var(--violet-ink)' }}>
                        Your House
                      </span>
                    )}
                  </div>

                  <HouseHourglassSvg standing={standing} />

                  <div>
                    <p
                      className="font-display text-sm font-semibold m-0"
                      style={{ color: 'var(--ink)' }}
                    >
                      {standing.house.name}
                    </p>
                    <p
                      className="font-mono-tabular text-base font-semibold m-0 mt-0.5"
                      style={{ color: standing.isUserHouse ? 'var(--violet-ink)' : 'var(--ink-2)' }}
                    >
                      {standing.points} pts
                    </p>
                    <p className="text-[11px] m-0" style={{ color: 'var(--ink-3)' }}>
                      {standing.house.gemName}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Real Points Ledger */}
          <div>
            <p className="text-xs font-medium m-0 mb-2.5" style={{ color: 'var(--ink-2)' }}>
              How your real journal entries award points
            </p>
            <div
              className="grid grid-cols-2 sm:grid-cols-4 border-t border-l"
              style={{ borderColor: 'var(--rule)' }}
            >
              {[
                {
                  label: 'Pages written',
                  detail: `${summary.breakdown.entriesCount} × +${HOUSE_POINTS_WEIGHTS.ENTRY_LOGGED}`,
                  pts: summary.breakdown.entriesPoints,
                },
                {
                  label: 'Tasks completed',
                  detail: `${summary.breakdown.tasksDoneCount} × +${HOUSE_POINTS_WEIGHTS.TASK_COMPLETED}`,
                  pts: summary.breakdown.tasksPoints,
                },
                {
                  label: 'Daily habits',
                  detail: `${summary.breakdown.habitsDoneCount} × +${HOUSE_POINTS_WEIGHTS.HABIT_COMPLETED}`,
                  pts: summary.breakdown.habitsPoints,
                },
                {
                  label: 'Intraday work logs',
                  detail: `${summary.breakdown.logsCount} × +${HOUSE_POINTS_WEIGHTS.INTRADAY_LOG}`,
                  pts: summary.breakdown.logsPoints,
                },
                {
                  label: 'Pinned milestones',
                  detail: `${summary.breakdown.milestonesCount} × +${HOUSE_POINTS_WEIGHTS.MILESTONE_PIN}`,
                  pts: summary.breakdown.milestonesPoints,
                },
                {
                  label: 'Writing streak',
                  detail: `${summary.breakdown.streakDays}d × +${HOUSE_POINTS_WEIGHTS.STREAK_DAY}`,
                  pts: summary.breakdown.streakPoints,
                },
                {
                  label: 'Time-Turner sprints',
                  detail: `${summary.breakdown.focusSessionsCount} × +${HOUSE_POINTS_WEIGHTS.FOCUS_SPRINT}`,
                  pts: summary.breakdown.focusPoints,
                },
                {
                  label: 'House wax seals',
                  detail: `${summary.breakdown.waxSealsCount} × +${HOUSE_POINTS_WEIGHTS.WAX_SEAL}`,
                  pts: summary.breakdown.waxSealsPoints,
                },
              ].map((row) => (
                <div
                  key={row.label}
                  className="p-3 border-r border-b"
                  style={{ borderColor: 'var(--rule)', background: 'var(--paper-raised)' }}
                >
                  <p className="text-xs m-0" style={{ color: 'var(--ink-3)' }}>
                    {row.label}
                  </p>
                  <p
                    className="font-mono-tabular text-lg font-semibold m-0 mt-0.5"
                    style={{ color: 'var(--ink)' }}
                  >
                    +{row.pts}
                  </p>
                  <p className="font-mono-tabular text-[11px] m-0" style={{ color: 'var(--ink-3)' }}>
                    {row.detail}
                  </p>
                </div>
              ))}
            </div>
          </div>

          {/* Quick House Switcher */}
          <div className="pt-3 border-t flex flex-wrap items-center justify-between gap-3" style={{ borderColor: 'var(--rule)' }}>
            <div className="flex flex-wrap items-center gap-2">
              {HOGWARTS_HOUSES.map((h) => {
                const active = h.id === selectedHouse;
                return (
                  <button
                    key={h.id}
                    type="button"
                    onClick={() => onSelectHouse(h.id)}
                    aria-pressed={active}
                    className="folio-btn-outline !min-h-[32px] !px-2.5 text-xs"
                    style={{
                      borderColor: active ? 'var(--violet)' : 'var(--rule)',
                      background: active ? 'var(--paper-raised)' : 'transparent',
                    }}
                  >
                    <span
                      aria-hidden="true"
                      className="w-2.5 h-2.5 inline-block border"
                      style={{ background: h.bannerHex, borderColor: h.metalHex }}
                    />
                    <span>{h.name}</span>
                    {active && <Check className="w-3 h-3" aria-hidden="true" />}
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenSorting();
              }}
              className="folio-btn-outline !min-h-[32px] text-xs"
              style={{ borderColor: 'var(--violet-ink)', color: 'var(--violet-ink)' }}
            >
              <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Sorting Hat quiz</span>
            </button>
          </div>
        </div>
      </div>
    </dialog>
  );
};
