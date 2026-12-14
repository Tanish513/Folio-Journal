import React, { useMemo, useState } from 'react';
import { Newspaper } from 'lucide-react';
import {
  MOOD_LABELS,
  type GroupedTrendPoint,
  type JournalEntry,
} from '../types/journal';
import {
  computeMoodDistribution,
  computeOlsRegression,
  formatShortDate,
} from '../utils/analytics';
import { computeGroupedTrendPoints, computeTaskSummary } from '../utils/rollups';
import { HogwartsCornerFiligree, HogwartsSpreadFootnote } from './HogwartsMarginalia';
import { StreakMilestonesSection } from './StreakMilestonesSection';

interface TrendsSpreadProps {
  entries: JournalEntry[];
  habits: string[];
  todayIso: string;
  selectedDate: string;
  isHogwarts?: boolean;
  onOpenDailyProphet?: () => void;
  onSelectDateAndFocus: (iso: string) => void;
}

export const TrendsSpread: React.FC<TrendsSpreadProps> = ({
  entries,
  habits,
  todayIso,
  selectedDate,
  isHogwarts = false,
  onOpenDailyProphet,
  onSelectDateAndFocus,
}) => {
  const [trendGranularity, setTrendGranularity] = useState<'day' | 'week' | 'month'>('day');
  const [moodWindow, setMoodWindow] = useState<7 | 30 | null>(30);
  const [scatterAxis, setScatterAxis] = useState<'sleep' | 'habits' | 'tasks'>('sleep');
  const [showTrendLine, setShowTrendLine] = useState(true);
  const [hoveredTrendPoint, setHoveredTrendPoint] = useState<GroupedTrendPoint | null>(null);
  const [selectedMilestoneDate, setSelectedMilestoneDate] = useState<string | null>(null);
  const [hoveredScatter, setHoveredScatter] = useState<JournalEntry | null>(null);

  const chronoEntries = useMemo(
    () => [...entries].sort((a, b) => a.date.localeCompare(b.date)),
    [entries]
  );

  const groupedTrend = useMemo(
    () => computeGroupedTrendPoints(entries, trendGranularity, selectedDate),
    [entries, trendGranularity, selectedDate]
  );
  const trendPoints = groupedTrend.points;

  const recentTrajectory = useMemo(() => chronoEntries.slice(-24), [chronoEntries]);

  const milestones = useMemo(
    () => recentTrajectory.filter((e) => e.isMilestone || e.highlight.length > 0).slice(-8),
    [recentTrajectory]
  );

  const activeMilestone = useMemo(() => {
    if (selectedMilestoneDate) {
      const found = milestones.find((m) => m.date === selectedMilestoneDate);
      if (found) return found;
    }
    return milestones[milestones.length - 1] ?? null;
  }, [milestones, selectedMilestoneDate]);

  const moodSplit = useMemo(
    () => computeMoodDistribution(entries, moodWindow, todayIso),
    [entries, moodWindow, todayIso]
  );

  // Scatter points & OLS regression
  const scatterData = useMemo(() => {
    const habitSet = new Set(habits);
    if (scatterAxis === 'tasks') {
      return chronoEntries
        .filter((entry) => (entry.tasks?.length ?? 0) > 0)
        .map((entry) => {
          const ts = computeTaskSummary(entry.tasks);
          return { entry, x: ts.rate ?? 0, y: entry.mood };
        });
    }
    return chronoEntries.map((entry) => {
      const x =
        scatterAxis === 'sleep'
          ? entry.sleepHours
          : entry.completedHabits.filter((h) => habitSet.has(h)).length;
      return { entry, x, y: entry.mood };
    });
  }, [chronoEntries, habits, scatterAxis]);

  const ols = useMemo(
    () => computeOlsRegression(scatterData.map((d) => ({ x: d.x, y: d.y }))),
    [scatterData]
  );

  // SVG dimensions for Trend Chart
  const trendW = 620;
  const trendH = 220;
  const padL = 34;
  const padR = 16;
  const padT = 18;
  const padB = 34;
  const plotW = trendW - padL - padR;
  const plotH = trendH - padT - padB;

  const xPosTrend = (index: number, count: number) =>
    count <= 1 ? padL + plotW / 2 : padL + (index / (count - 1)) * plotW;
  const yPosRating = (rating: number) =>
    padT + plotH - ((rating - 1) / 4) * plotH;

  const moodPath = useMemo(() => {
    if (trendPoints.length === 0) return '';
    return trendPoints
      .map((p, i) => `${i === 0 ? 'M' : 'L'} ${xPosTrend(i, trendPoints.length).toFixed(1)} ${yPosRating(p.mood).toFixed(1)}`)
      .join(' ');
  }, [trendPoints]);

  const energyPath = useMemo(() => {
    if (trendPoints.length === 0) return '';
    return trendPoints
      .map((p, i) => `${i === 0 ? 'M' : 'L'} ${xPosTrend(i, trendPoints.length).toFixed(1)} ${yPosRating(p.energy).toFixed(1)}`)
      .join(' ');
  }, [trendPoints]);

  // SVG dimensions for Scatter Plot
  const scW = 540;
  const scH = 260;
  const scPadL = 40;
  const scPadR = 18;
  const scPadT = 20;
  const scPadB = 38;
  const scPlotW = scW - scPadL - scPadR;
  const scPlotH = scH - scPadT - scPadB;

  const xDomainMax =
    scatterAxis === 'sleep'
      ? Math.max(10, ...scatterData.map((d) => d.x))
      : scatterAxis === 'tasks'
        ? 100
        : Math.max(habits.length, 4);
  const xDomainMin = scatterAxis === 'sleep' ? 4 : 0;

  const xPosScatter = (x: number) => {
    const clamped = Math.max(xDomainMin, Math.min(xDomainMax, x));
    const span = Math.max(1, xDomainMax - xDomainMin);
    return scPadL + ((clamped - xDomainMin) / span) * scPlotW;
  };
  const yPosScatter = (y: number) =>
    scPadT + scPlotH - ((Math.max(1, Math.min(5, y)) - 1) / 4) * scPlotH;

  const trendLineCoords = useMemo(() => {
    if (!ols || !showTrendLine) return null;
    const x1 = xDomainMin;
    const x2 = xDomainMax;
    const y1 = Math.max(1, Math.min(5, ols.slope * x1 + ols.intercept));
    const y2 = Math.max(1, Math.min(5, ols.slope * x2 + ols.intercept));
    return {
      x1: xPosScatter(x1),
      y1: yPosScatter(y1),
      x2: xPosScatter(x2),
      y2: yPosScatter(y2),
    };
  }, [ols, showTrendLine, xDomainMin, xDomainMax]);

  const bars = [
    {
      label: 'Good & Radiant (4–5)',
      pct: moodSplit.elevated,
      count: moodSplit.counts.elevated,
      bg: 'var(--violet)',
      fg: 'var(--on-violet)',
    },
    {
      label: 'Steady (3)',
      pct: moodSplit.steady,
      count: moodSplit.counts.steady,
      bg: 'var(--neutral-data)',
      fg: 'var(--ink)',
    },
    {
      label: 'Low & Worn (1–2)',
      pct: moodSplit.low,
      count: moodSplit.counts.low,
      bg: 'var(--vermilion)',
      fg: 'var(--on-vermilion)',
    },
  ];

  return (
    <section
      id="trends"
      aria-labelledby="trends-heading"
      className="folio-spread folio-spread--first"
    >
      <div className="folio-container flex flex-col gap-14">
        {isHogwarts && <HogwartsCornerFiligree />}
        {/* ROW 1: Mood & Energy Trajectory + Highlight Milestones */}
        <div className="folio-spine-grid folio-spine-grid--spined">
          <div className="col-span-12 lg:col-span-6 lg:pr-5 flex flex-col gap-5">
            <div>
              <p className="text-xs font-medium mb-2" style={{ color: 'var(--ink-3)' }}>
                03 — Trends &amp; patterns
              </p>
              <h2
                id="trends-heading"
                className="font-display text-3xl sm:text-4xl leading-[1.08] tracking-[-0.025em] text-balance"
                style={{ color: 'var(--ink)' }}
              >
                See how sleep, habits, and highlights shape your days.
              </h2>
            </div>

            <hr className="border-0 border-t m-0" style={{ borderColor: 'var(--ink)' }} />

            <p className="text-sm leading-relaxed max-w-prose" style={{ color: 'var(--ink-2)' }}>
              Your mood and energy lines update immediately with every entry saved. Select any milestone marker beneath the trajectory to read the moment you bookmarked from that day.
            </p>

            {isHogwarts && onOpenDailyProphet && (
              <div>
                <button
                  type="button"
                  onClick={onOpenDailyProphet}
                  className="folio-btn-outline text-xs"
                  data-testid="trends-daily-prophet-btn"
                >
                  <Newspaper className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Read Daily Prophet edition</span>
                </button>
              </div>
            )}

            {/* Milestone Detail Excerpt */}
            <div
              className="mt-2 pt-5 border-t"
              style={{ borderColor: 'var(--ink)' }}
              aria-live="polite"
            >
              {activeMilestone ? (
                <div className="flex flex-col gap-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono-tabular text-xs" style={{ color: 'var(--violet-ink)' }}>
                      Milestone · {activeMilestone.date} · Mood {activeMilestone.mood}/5
                    </span>
                    <button
                      type="button"
                      onClick={() => onSelectDateAndFocus(activeMilestone.date)}
                      className="text-xs font-medium underline underline-offset-4 bg-transparent border-0 p-0 cursor-pointer"
                      style={{ color: 'var(--ink)' }}
                    >
                      Open in editor
                    </button>
                  </div>
                  <h3 className="font-display text-xl" style={{ color: 'var(--ink)' }}>
                    {activeMilestone.title || 'Untitled milestone'}
                  </h3>
                  {activeMilestone.highlight && (
                    <p className="text-sm font-medium" style={{ color: 'var(--ink-2)' }}>
                      “{activeMilestone.highlight}”
                    </p>
                  )}
                  {activeMilestone.body && (
                    <p className="text-xs leading-relaxed line-clamp-3" style={{ color: 'var(--ink-3)' }}>
                      {activeMilestone.body}
                    </p>
                  )}
                </div>
              ) : (
                <p className="text-sm" style={{ color: 'var(--ink-3)' }}>
                  Log an entry with a highlight or mark it as a milestone to pin memorable days here.
                </p>
              )}
            </div>
          </div>

          <div className="col-span-12 lg:col-span-6 lg:pl-5 flex flex-col gap-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h3 className="font-display text-lg">Mood &amp; energy trajectory</h3>
                <p className="text-xs font-mono-tabular mt-0.5" style={{ color: 'var(--ink-3)' }}>
                  {groupedTrend.mode === 'intraday'
                    ? `Intraday curve for ${formatShortDate(selectedDate)} (${trendPoints.length} logs)`
                    : groupedTrend.mode === 'weekly'
                      ? `Weekly rollups across ${trendPoints.length} weeks`
                      : groupedTrend.mode === 'monthly'
                        ? `Monthly rollups across ${trendPoints.length} months`
                        : `Daily pulse across ${trendPoints.length} logged days`}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <div className="folio-seg-group" role="group" aria-label="Trajectory rollup granularity">
                  {(
                    [
                      { id: 'day', label: 'Day' },
                      { id: 'week', label: 'Week' },
                      { id: 'month', label: 'Month' },
                    ] as const
                  ).map((g) => (
                    <button
                      key={g.id}
                      type="button"
                      className="folio-seg-btn !min-h-[28px] !px-2.5 text-xs"
                      aria-pressed={trendGranularity === g.id}
                      onClick={() => {
                        setTrendGranularity(g.id);
                        setHoveredTrendPoint(null);
                      }}
                    >
                      {g.label}
                    </button>
                  ))}
                </div>
                <div className="flex items-center gap-3 text-xs font-mono-tabular" style={{ color: 'var(--ink-3)' }}>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-3.5 h-0.5 inline-block" style={{ background: 'var(--violet)' }} />
                    Mood
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span
                      className="w-3.5 h-0.5 inline-block border-t-2 border-dashed"
                      style={{ borderColor: 'var(--vermilion)' }}
                    />
                    Energy
                  </span>
                </div>
              </div>
            </div>

            {trendPoints.length === 0 ? (
              <div
                className="p-8 border text-center text-sm"
                style={{ borderColor: 'var(--rule)', background: 'var(--paper-raised)', color: 'var(--ink-3)' }}
              >
                Save your first daily entry to plot your mood and energy line.
              </div>
            ) : (
              <div
                className="p-4 border"
                style={{ borderColor: 'var(--rule)', background: 'var(--paper-raised)' }}
              >
                <svg
                  viewBox={`0 0 ${trendW} ${trendH}`}
                  role="img"
                  aria-label="Mood and energy trajectory over recent journal days"
                  className="w-full h-auto block overflow-visible"
                >
                  {[1, 2, 3, 4, 5].map((tick) => {
                    const y = yPosRating(tick);
                    return (
                      <g key={tick}>
                        <line
                          x1={padL}
                          x2={trendW - padR}
                          y1={y}
                          y2={y}
                          stroke="var(--rule)"
                          strokeOpacity={0.5}
                          strokeDasharray={tick === 3 ? '3 3' : undefined}
                        />
                        <text
                          x={padL - 8}
                          y={y + 4}
                          textAnchor="end"
                          fontSize="11"
                          fill="var(--ink-3)"
                          fontFamily="var(--font-mono)"
                        >
                          {tick}
                        </text>
                      </g>
                    );
                  })}

                  {/* Energy line (dashed vermilion) */}
                  <path
                    d={energyPath}
                    fill="none"
                    stroke="var(--vermilion)"
                    strokeWidth="2"
                    strokeDasharray="5 4"
                    opacity={0.85}
                  />

                  {/* Mood line (solid violet) */}
                  <path
                    d={moodPath}
                    fill="none"
                    stroke="var(--violet)"
                    strokeWidth="2.5"
                  />

                  {/* Interactive points */}
                  {trendPoints.map((point, idx) => {
                    const cx = xPosTrend(idx, trendPoints.length);
                    const cy = yPosRating(point.mood);
                    const showLabel =
                      trendPoints.length <= 6 ||
                      idx === 0 ||
                      idx === trendPoints.length - 1 ||
                      idx === Math.floor(trendPoints.length / 2);
                    return (
                      <g key={point.key}>
                        <circle
                          cx={cx}
                          cy={cy}
                          r={point.isMilestone ? 5 : 3.5}
                          fill={point.isMilestone ? 'var(--band)' : 'var(--violet)'}
                          stroke="var(--paper-raised)"
                          strokeWidth="1.5"
                          className="cursor-pointer"
                          onMouseEnter={() => setHoveredTrendPoint(point)}
                          onMouseLeave={() => setHoveredTrendPoint(null)}
                          onClick={() => {
                            if (point.focusDate) onSelectDateAndFocus(point.focusDate);
                          }}
                        />
                        {showLabel && (
                          <text
                            x={cx}
                            y={trendH - 8}
                            textAnchor={
                              trendPoints.length === 1
                                ? 'middle'
                                : idx === 0
                                  ? 'start'
                                  : idx === trendPoints.length - 1
                                    ? 'end'
                                    : 'middle'
                            }
                            fontSize="10"
                            fill="var(--ink-3)"
                            fontFamily="var(--font-mono)"
                          >
                            {point.label}
                          </text>
                        )}
                      </g>
                    );
                  })}
                </svg>

                {/* Hover readout */}
                <div className="min-h-[20px] mt-2 text-xs font-mono-tabular" style={{ color: 'var(--ink-2)' }}>
                  {hoveredTrendPoint ? (
                    <span>
                      {hoveredTrendPoint.label}
                      {hoveredTrendPoint.sublabel ? ` · ${hoveredTrendPoint.sublabel}` : ''} · Mood{' '}
                      {hoveredTrendPoint.mood.toFixed(1)}/5 · Energy{' '}
                      {hoveredTrendPoint.energy.toFixed(1)}/5
                      {hoveredTrendPoint.tasksTotal > 0
                        ? ` · ${hoveredTrendPoint.tasksCompleted}/${hoveredTrendPoint.tasksTotal} tasks`
                        : ''}
                      {hoveredTrendPoint.logCount > 0 && groupedTrend.mode !== 'intraday'
                        ? ` · ${hoveredTrendPoint.logCount} logs`
                        : ''}
                    </span>
                  ) : (
                    <span style={{ color: 'var(--ink-3)' }}>
                      Hover any point to inspect · Click to open page in editor
                    </span>
                  )}
                </div>

                {/* Clickable Milestone Track */}
                {milestones.length > 0 && (
                  <div className="mt-4 pt-3 border-t" style={{ borderColor: 'var(--rule)' }}>
                    <p className="text-xs font-medium mb-2" style={{ color: 'var(--ink-3)' }}>
                      Milestones &amp; highlights
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {milestones.map((m) => {
                        const isSelected = activeMilestone?.date === m.date;
                        return (
                          <button
                            key={m.date}
                            type="button"
                            aria-pressed={isSelected}
                            onClick={() => setSelectedMilestoneDate(m.date)}
                            className="folio-seg-btn !min-h-[28px] !px-2.5 text-xs font-mono-tabular"
                          >
                            {formatShortDate(m.date)}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        {/* ROW 2: Signature Rotated-Numeral Mood Split + Sleep/Habits vs Mood OLS Scatter */}
        <div
          className="folio-spine-grid folio-spine-grid--spined pt-12 border-t"
          style={{ borderColor: 'var(--rule)' }}
        >
          {/* LEFT PAGE: Folio Signature Rotated-Numeral KPI Bars */}
          <div className="col-span-12 lg:col-span-6 lg:pr-5 flex flex-col gap-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="font-display text-lg">Mood distribution</h3>
                <p className="text-xs font-mono-tabular" style={{ color: 'var(--ink-3)' }}>
                  Share of logged days (n = {moodSplit.total})
                </p>
              </div>
              <div className="folio-seg-group" role="group" aria-label="Mood distribution timeframe">
                <button
                  type="button"
                  className="folio-seg-btn !min-h-[30px] !px-2.5 text-xs"
                  aria-pressed={moodWindow === 7}
                  onClick={() => setMoodWindow(7)}
                >
                  7 days
                </button>
                <button
                  type="button"
                  className="folio-seg-btn !min-h-[30px] !px-2.5 text-xs"
                  aria-pressed={moodWindow === 30}
                  onClick={() => setMoodWindow(30)}
                >
                  30 days
                </button>
                <button
                  type="button"
                  className="folio-seg-btn !min-h-[30px] !px-2.5 text-xs"
                  aria-pressed={moodWindow === null}
                  onClick={() => setMoodWindow(null)}
                >
                  All time
                </button>
              </div>
            </div>

            {/* Lead stat callout */}
            <div className="pb-4 border-b" style={{ borderColor: 'var(--rule)' }}>
              <span className="font-display text-4xl sm:text-5xl tabular-nums block leading-none mb-1.5">
                {moodSplit.total > 0 ? `${moodSplit.elevated}%` : '—'}
              </span>
              <p className="text-sm" style={{ color: 'var(--ink-2)' }}>
                {moodSplit.total > 0
                  ? `of logged days felt Good or Radiant (${moodSplit.counts.elevated} of ${moodSplit.total}), while ${moodSplit.steady}% felt Steady and ${moodSplit.low}% felt Low or Worn.`
                  : 'Log entries to reveal your mood split.'}
              </p>
            </div>

            {/* 3 Signature Folio Rotated-Numeral Bars */}
            <div>
              <div
                className="grid grid-cols-3 items-end h-[260px] border-b"
                style={{ borderBottomColor: 'var(--ink)' }}
              >
                {bars.map((bar) => {
                  const barHeight = moodSplit.total > 0 ? Math.max(bar.pct, bar.pct > 0 ? 12 : 0) : 0;
                  return (
                    <div
                      key={bar.label}
                      className="relative h-full overflow-hidden border-r last:border-r-0"
                      style={{ borderColor: 'var(--rule)' }}
                    >
                      <div
                        className="absolute inset-x-0 bottom-0 transition-all duration-500"
                        style={{
                          height: `${barHeight}%`,
                          background: bar.bg,
                        }}
                      />
                      <div
                        className="absolute left-2 bottom-2 pointer-events-none"
                        style={{ width: 0, height: 0, overflow: 'visible', zIndex: 2 }}
                      >
                        <span
                          className="rot-num-text"
                          style={{ color: 'var(--ink)' }}
                        >
                          {bar.pct}%
                        </span>
                      </div>
                      <div
                        aria-hidden="true"
                        className="absolute inset-0 pointer-events-none transition-all duration-500"
                        style={{
                          zIndex: 3,
                          clipPath: `inset(${100 - barHeight}% 0 0 0)`,
                        }}
                      >
                        <div
                          className="absolute left-2 bottom-2"
                          style={{ width: 0, height: 0, overflow: 'visible' }}
                        >
                          <span
                            className="rot-num-text"
                            style={{ color: bar.fg }}
                          >
                            {bar.pct}%
                          </span>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
              <div className="grid grid-cols-3 pt-2.5 gap-2">
                {bars.map((bar) => (
                  <div key={bar.label}>
                    <span className="block text-xs font-medium" style={{ color: 'var(--ink)' }}>
                      {bar.label}
                    </span>
                    <span className="block text-xs font-mono-tabular" style={{ color: 'var(--ink-3)' }}>
                      {bar.count} {bar.count === 1 ? 'day' : 'days'}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* RIGHT PAGE: Sleep / Habits vs. Mood Scatter & Live OLS Regression */}
          <div className="col-span-12 lg:col-span-6 lg:pl-5 flex flex-col gap-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="font-display text-lg">
                  {scatterAxis === 'sleep'
                    ? 'Sleep vs. mood'
                    : scatterAxis === 'tasks'
                      ? 'Tasks completed vs. mood'
                      : 'Habits vs. mood'}
                </h3>
                <p className="text-xs font-mono-tabular" style={{ color: 'var(--ink-3)' }}>
                  Live OLS trend across {scatterData.length} logged days
                </p>
              </div>
              <div className="folio-seg-group" role="group" aria-label="Scatter plot horizontal axis">
                <button
                  type="button"
                  className="folio-seg-btn !min-h-[30px] !px-2.5 text-xs"
                  aria-pressed={scatterAxis === 'sleep'}
                  onClick={() => setScatterAxis('sleep')}
                >
                  Sleep
                </button>
                <button
                  type="button"
                  className="folio-seg-btn !min-h-[30px] !px-2.5 text-xs"
                  aria-pressed={scatterAxis === 'habits'}
                  onClick={() => setScatterAxis('habits')}
                >
                  Habits
                </button>
                <button
                  type="button"
                  className="folio-seg-btn !min-h-[30px] !px-2.5 text-xs"
                  aria-pressed={scatterAxis === 'tasks'}
                  onClick={() => setScatterAxis('tasks')}
                >
                  Tasks %
                </button>
              </div>
            </div>

            <div
              className="p-4 border"
              style={{ borderColor: 'var(--rule)', background: 'var(--paper-raised)' }}
            >
              {scatterData.length < 2 ? (
                <p className="text-sm py-10 text-center" style={{ color: 'var(--ink-3)' }}>
                  Log at least two days to compute correlations and an OLS trend line.
                </p>
              ) : (
                <>
                  <svg
                    viewBox={`0 0 ${scW} ${scH}`}
                    role="img"
                    aria-label={`Scatter plot comparing ${scatterAxis} to daily mood`}
                    className="w-full h-auto block overflow-visible"
                  >
                    {/* Y grid lines (mood 1..5) */}
                    {[1, 2, 3, 4, 5].map((m) => {
                      const y = yPosScatter(m);
                      return (
                        <g key={m}>
                          <line
                            x1={scPadL}
                            x2={scW - scPadR}
                            y1={y}
                            y2={y}
                            stroke="var(--rule)"
                            strokeOpacity={0.5}
                          />
                          <text
                            x={scPadL - 8}
                            y={y + 4}
                            textAnchor="end"
                            fontSize="11"
                            fill="var(--ink-3)"
                            fontFamily="var(--font-mono)"
                          >
                            {m}
                          </text>
                        </g>
                      );
                    })}

                    {/* X axis baseline and ticks */}
                    <line
                      x1={scPadL}
                      x2={scW - scPadR}
                      y1={scH - scPadB}
                      y2={scH - scPadB}
                      stroke="var(--ink-3)"
                    />
                    {(scatterAxis === 'sleep'
                      ? [4, 6, 8, 10]
                      : scatterAxis === 'tasks'
                        ? [0, 25, 50, 75, 100]
                        : [0, 2, 4, Math.max(habits.length, 6)]
                    ).map(
                      (tick, idx) => (
                        <text
                          key={`${tick}-${idx}`}
                          x={xPosScatter(tick)}
                          y={scH - 12}
                          textAnchor="middle"
                          fontSize="11"
                          fill="var(--ink-3)"
                          fontFamily="var(--font-mono)"
                        >
                          {scatterAxis === 'sleep'
                            ? `${tick}h`
                            : scatterAxis === 'tasks'
                              ? `${tick}%`
                              : tick}
                        </text>
                      )
                    )}

                    {/* OLS Regression Line */}
                    {trendLineCoords && (
                      <line
                        x1={trendLineCoords.x1}
                        y1={trendLineCoords.y1}
                        x2={trendLineCoords.x2}
                        y2={trendLineCoords.y2}
                        stroke="var(--band)"
                        strokeWidth="2"
                        strokeDasharray="6 4"
                      />
                    )}

                    {/* Multi-shape markers: circle for Good/Radiant, square for Steady, diamond for Low */}
                    {scatterData.map(({ entry, x, y }) => {
                      const cx = xPosScatter(x);
                      const cy = yPosScatter(y);
                      if (entry.mood >= 4) {
                        return (
                          <circle
                            key={entry.date}
                            cx={cx}
                            cy={cy}
                            r={5}
                            fill="var(--violet)"
                            fillOpacity={0.85}
                            stroke="var(--paper-raised)"
                            strokeWidth="1.2"
                            className="cursor-pointer"
                            onMouseEnter={() => setHoveredScatter(entry)}
                            onMouseLeave={() => setHoveredScatter(null)}
                            onClick={() => onSelectDateAndFocus(entry.date)}
                          />
                        );
                      }
                      if (entry.mood === 3) {
                        return (
                          <rect
                            key={entry.date}
                            x={cx - 4.5}
                            y={cy - 4.5}
                            width={9}
                            height={9}
                            fill="var(--magenta)"
                            fillOpacity={0.85}
                            stroke="var(--paper-raised)"
                            strokeWidth="1.2"
                            className="cursor-pointer"
                            onMouseEnter={() => setHoveredScatter(entry)}
                            onMouseLeave={() => setHoveredScatter(null)}
                            onClick={() => onSelectDateAndFocus(entry.date)}
                          />
                        );
                      }
                      return (
                        <polygon
                          key={entry.date}
                          points={`${cx},${cy - 6} ${cx + 6},${cy} ${cx},${cy + 6} ${cx - 6},${cy}`}
                          fill="var(--vermilion)"
                          fillOpacity={0.9}
                          stroke="var(--paper-raised)"
                          strokeWidth="1.2"
                          className="cursor-pointer"
                          onMouseEnter={() => setHoveredScatter(entry)}
                          onMouseLeave={() => setHoveredScatter(null)}
                          onClick={() => onSelectDateAndFocus(entry.date)}
                        />
                      );
                    })}
                  </svg>

                  <div className="flex flex-wrap items-center justify-between gap-3 mt-3 pt-3 border-t text-xs" style={{ borderColor: 'var(--rule)' }}>
                    <label className="inline-flex items-center gap-2 cursor-pointer" style={{ color: 'var(--ink-2)' }}>
                      <input
                        type="checkbox"
                        checked={showTrendLine}
                        onChange={(e) => setShowTrendLine(e.target.checked)}
                        className="w-3.5 h-3.5 accent-[var(--violet)]"
                      />
                      <span>Show OLS trend line</span>
                    </label>
                    <span className="font-mono-tabular" style={{ color: 'var(--ink-3)' }}>
                      {hoveredScatter
                        ? `${hoveredScatter.date} · ${hoveredScatter.sleepHours}h · ${MOOD_LABELS[hoveredScatter.mood]}`
                        : 'Click any point to open day'}
                    </span>
                  </div>
                </>
              )}
            </div>

            {/* OLS Slope & Fit Readouts */}
            {ols && (
              <div
                className="grid grid-cols-2 gap-4 pt-3 border-t"
                style={{ borderColor: 'var(--rule)' }}
              >
                <div>
                  <span className="block text-xs font-mono-tabular" style={{ color: 'var(--ink-3)' }}>
                    OLS Slope
                  </span>
                  <span className="font-display text-xl tabular-nums" style={{ color: 'var(--ink)' }}>
                    {ols.slope >= 0 ? '+' : ''}
                    {scatterAxis === 'tasks'
                      ? `${(ols.slope * 10).toFixed(2)} mood pts / 10% tasks`
                      : `${ols.slope.toFixed(2)} mood pts / ${scatterAxis === 'sleep' ? 'hr' : 'habit'}`}
                  </span>
                </div>
                <div>
                  <span className="block text-xs font-mono-tabular" style={{ color: 'var(--ink-3)' }}>
                    Goodness of fit
                  </span>
                  <span className="font-display text-xl tabular-nums" style={{ color: 'var(--violet-ink)' }}>
                    R² {ols.r2.toFixed(2)}
                  </span>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* ROW 3: Writing Streak Achievements & Milestone Badges */}
        <StreakMilestonesSection
          entries={entries}
          todayIso={todayIso}
          onSelectDateAndFocus={onSelectDateAndFocus}
        />

        {isHogwarts && <HogwartsSpreadFootnote variant="trends" />}
      </div>
    </section>
  );
};
