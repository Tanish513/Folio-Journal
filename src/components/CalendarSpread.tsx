import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Bookmark,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  PenLine,
} from 'lucide-react';
import { MOOD_LABELS, type CalendarCell, type JournalEntry } from '../types/journal';
import {
  computeCalendarMatrix,
  computeHabitStats,
  formatShortDate,
} from '../utils/analytics';
import {
  buildMonthGrid,
  classifyCalendarDayStatus,
  computeMonthSummary,
  formatMonthKey,
  getYearMonthFromIso,
  isMonthAtOrAfter,
  shiftMonth,
  type CalendarDayBadgeInfo,
  type CalendarEntryStatus,
} from '../utils/calendarMonth';
import { getHogwartsHouseDef } from '../utils/hogwarts';
import type { WaxSealMap } from '../utils/hogwartsExtras';
import { getThemeCraftConfig, type DayStampMap } from '../utils/themeCraft';
import { DayStampEmblemSvg } from './DayStampBadge';
import { HogwartsCornerFiligree, HogwartsSpreadFootnote } from './HogwartsMarginalia';
import { WaxSealEmblemSvg } from './HouseWaxSeal';

interface CalendarSpreadProps {
  entries: JournalEntry[];
  habits: string[];
  todayIso: string;
  selectedDate: string;
  isHogwarts?: boolean;
  waxSeals?: WaxSealMap;
  dayStamps?: DayStampMap;
  onSelectDateAndFocus: (iso: string) => void;
}

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;

type CalendarViewMode = 'month' | 'matrix';
type CalendarMatrixMode = 'mood' | 'habits' | 'tasks';
type MonthTransitionDir = 'prev' | 'next' | 'jump';
type StatusFilter = 'all' | 'milestone' | 'complete' | 'in-progress' | 'logged';

function getCellFill(
  mood: number,
  habitRatio: number,
  tasksTotal: number,
  taskRatio: number | null,
  hasEntry: boolean,
  mode: CalendarMatrixMode
): string {
  if (!hasEntry) return 'var(--neutral-data)';
  if (mode === 'mood') {
    switch (mood) {
      case 5:
        return 'var(--violet-600)';
      case 4:
        return 'var(--violet-500)';
      case 3:
        return 'var(--violet-300)';
      case 2:
        return 'var(--vermilion)';
      default:
        return 'var(--vermilion)';
    }
  }
  if (mode === 'tasks') {
    if (tasksTotal === 0 || taskRatio === null) return 'var(--neutral-data)';
    if (taskRatio >= 0.85) return 'var(--violet-600)';
    if (taskRatio >= 0.65) return 'var(--violet-500)';
    if (taskRatio >= 0.4) return 'var(--violet-300)';
    if (taskRatio > 0) return 'var(--violet-200)';
    return 'var(--vermilion)';
  }
  // Habits mode
  if (habitRatio >= 0.85) return 'var(--violet-600)';
  if (habitRatio >= 0.65) return 'var(--violet-500)';
  if (habitRatio >= 0.4) return 'var(--violet-300)';
  if (habitRatio > 0) return 'var(--violet-200)';
  return 'var(--violet-100)';
}

function renderStatusIcon(status: CalendarEntryStatus, sizeClass = 'w-2.5 h-2.5 shrink-0') {
  switch (status) {
    case 'milestone':
      return <Bookmark className={sizeClass} fill="currentColor" strokeWidth={2.2} aria-hidden="true" />;
    case 'complete':
      return <Check className={sizeClass} strokeWidth={2.75} aria-hidden="true" />;
    case 'in-progress':
      return <Clock className={sizeClass} strokeWidth={2.2} aria-hidden="true" />;
    case 'logged':
      return <PenLine className={sizeClass} strokeWidth={2.1} aria-hidden="true" />;
    default:
      return null;
  }
}

interface ActiveDaySnapshot {
  date: string;
  isToday: boolean;
  entry: JournalEntry | null;
  badge: CalendarDayBadgeInfo;
}

export const CalendarSpread: React.FC<CalendarSpreadProps> = ({
  entries,
  habits,
  todayIso,
  selectedDate,
  isHogwarts = false,
  waxSeals = {},
  dayStamps = {},
  onSelectDateAndFocus,
}) => {
  const initialYM = getYearMonthFromIso(selectedDate || todayIso);
  const [viewMode, setViewMode] = useState<CalendarViewMode>('month');
  const [matrixMode, setMatrixMode] = useState<CalendarMatrixMode>('mood');
  const [habitWindow, setHabitWindow] = useState<7 | 30 | null>(30);
  const [viewYear, setViewYear] = useState(initialYM.year);
  const [viewMonth, setViewMonth] = useState(initialYM.monthIndex);
  const [transitionDir, setTransitionDir] = useState<MonthTransitionDir>('jump');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [hoveredDate, setHoveredDate] = useState<string | null>(null);
  const [showTable, setShowTable] = useState(false);

  const prevSelectedDateRef = useRef(selectedDate);
  useEffect(() => {
    if (prevSelectedDateRef.current !== selectedDate) {
      prevSelectedDateRef.current = selectedDate;
      const ym = getYearMonthFromIso(selectedDate || todayIso);
      setViewYear(ym.year);
      setViewMonth(ym.monthIndex);
      setTransitionDir('jump');
      setHoveredDate(null);
    }
  }, [selectedDate, todayIso]);

  const entryByDate = useMemo(() => {
    const map = new Map<string, JournalEntry>();
    for (const entry of entries) {
      map.set(entry.date, entry);
    }
    return map;
  }, [entries]);

  // Monthly grid & summary
  const monthGrid = useMemo(
    () => buildMonthGrid(viewYear, viewMonth, todayIso),
    [viewYear, viewMonth, todayIso]
  );

  const monthSummary = useMemo(
    () => computeMonthSummary(monthGrid, entries, habits),
    [monthGrid, entries, habits]
  );

  const monthCellsWithStatus = useMemo(() => {
    return monthGrid.cells.map((cell, index) => {
      const entry = entryByDate.get(cell.iso) ?? null;
      const badge = classifyCalendarDayStatus(cell, entry, habits);
      const taskRatio =
        badge.tasksTotal > 0 ? Math.min(1, badge.tasksCompleted / badge.tasksTotal) : null;
      return {
        cell,
        entry,
        badge,
        taskRatio,
        rowIndex: Math.floor(index / 7),
      };
    });
  }, [monthGrid.cells, entryByDate, habits]);

  const canGoNextMonth = !isMonthAtOrAfter(viewYear, viewMonth, todayIso);
  const todayYM = useMemo(() => getYearMonthFromIso(todayIso), [todayIso]);
  const isViewingCurrentMonth =
    viewYear === todayYM.year && viewMonth === todayYM.monthIndex;

  const handleShiftMonth = (delta: -1 | 1) => {
    if (delta === 1 && !canGoNextMonth) return;
    const next = shiftMonth(viewYear, viewMonth, delta);
    setTransitionDir(delta > 0 ? 'next' : 'prev');
    setViewYear(next.year);
    setViewMonth(next.monthIndex);
    setHoveredDate(null);
  };

  const handleJumpCurrentMonth = () => {
    const isBefore =
      viewYear < todayYM.year || (viewYear === todayYM.year && viewMonth < todayYM.monthIndex);
    setTransitionDir(isBefore ? 'next' : 'jump');
    setViewYear(todayYM.year);
    setViewMonth(todayYM.monthIndex);
    setHoveredDate(null);
  };

  // 84-day unit matrix data (preserved for 12-week overview mode)
  const matrixCells = useMemo(
    () => computeCalendarMatrix(entries, habits, todayIso, 84),
    [entries, habits, todayIso]
  );

  const weeks = useMemo(() => {
    const cols: CalendarCell[][] = [];
    for (let w = 0; w < 12; w += 1) {
      cols.push(matrixCells.slice(w * 7, w * 7 + 7));
    }
    return cols;
  }, [matrixCells]);

  const loggedInWindow = useMemo(
    () => matrixCells.filter((c) => c.entry !== null).length,
    [matrixCells]
  );

  const habitStats = useMemo(
    () => computeHabitStats(entries, habits, habitWindow, todayIso).sort((a, b) => b.rate - a.rate),
    [entries, habits, habitWindow, todayIso]
  );

  // Active day readout (works across both Month view and 12-week matrix)
  const activeDay: ActiveDaySnapshot | null = useMemo(() => {
    const buildSnapshot = (iso: string): ActiveDaySnapshot => {
      const entry = entryByDate.get(iso) ?? null;
      const badge = classifyCalendarDayStatus({ isFuture: iso > todayIso }, entry, habits);
      return {
        date: iso,
        isToday: iso === todayIso,
        entry,
        badge,
      };
    };

    if (hoveredDate) {
      return buildSnapshot(hoveredDate);
    }

    if (viewMode === 'month') {
      const selectedInMonth = monthCellsWithStatus.find(
        (item) => item.cell.inCurrentMonth && item.cell.iso === selectedDate
      );
      if (selectedInMonth) return buildSnapshot(selectedInMonth.cell.iso);

      const latestLoggedInMonth = [...monthCellsWithStatus]
        .reverse()
        .find((item) => item.cell.inCurrentMonth && item.entry !== null);
      if (latestLoggedInMonth) return buildSnapshot(latestLoggedInMonth.cell.iso);

      const fallbackInMonth =
        monthCellsWithStatus.find((item) => item.cell.isToday) ??
        monthCellsWithStatus.find((item) => item.cell.inCurrentMonth && !item.cell.isFuture) ??
        monthCellsWithStatus.find((item) => item.cell.inCurrentMonth);
      return fallbackInMonth ? buildSnapshot(fallbackInMonth.cell.iso) : null;
    }

    const fallbackMatrix =
      matrixCells.find((c) => c.date === selectedDate) ??
      [...matrixCells].reverse().find((c) => c.entry !== null) ??
      matrixCells[matrixCells.length - 1];
    return fallbackMatrix ? buildSnapshot(fallbackMatrix.date) : null;
  }, [hoveredDate, viewMode, monthCellsWithStatus, selectedDate, todayIso, entryByDate, habits, matrixCells]);

  const tableRows = useMemo(() => {
    if (viewMode === 'month') {
      return monthCellsWithStatus
        .filter((item) => item.cell.inCurrentMonth && item.entry !== null)
        .reverse();
    }
    return matrixCells
      .filter((c) => c.entry !== null)
      .reverse()
      .slice(0, 14)
      .map((c) => ({
        cell: {
          iso: c.date,
          dayNumber: Number(c.date.slice(8, 10)),
          inCurrentMonth: true,
          isToday: c.isToday,
          isFuture: false,
        },
        entry: c.entry,
        badge: classifyCalendarDayStatus({ isFuture: false }, c.entry, habits),
      }));
  }, [viewMode, monthCellsWithStatus, matrixCells, habits]);

  const monthKey = formatMonthKey(viewYear, viewMonth);

  const filterButtons: Array<{
    id: StatusFilter;
    label: string;
    count: number;
    iconStatus?: CalendarEntryStatus;
  }> = [
    { id: 'all', label: 'All', count: monthSummary.loggedDays },
    { id: 'milestone', label: 'Pinned', count: monthSummary.milestoneCount, iconStatus: 'milestone' },
    { id: 'complete', label: 'Done', count: monthSummary.completeCount, iconStatus: 'complete' },
    { id: 'in-progress', label: 'In progress', count: monthSummary.inProgressCount, iconStatus: 'in-progress' },
    { id: 'logged', label: 'Logged', count: monthSummary.loggedOnlyCount, iconStatus: 'logged' },
  ];

  return (
    <section
      id="calendar"
      aria-labelledby="calendar-heading"
      className="folio-spread folio-spread--first"
    >
      <div className="folio-container">
        {isHogwarts && <HogwartsCornerFiligree />}
        <div className="folio-spine-grid folio-spine-grid--spined">
          {/* LEFT PAGE: Monthly Calendar with Entry Status Badges + 12-Week Matrix */}
          <div className="col-span-12 lg:col-span-6 lg:pr-5 flex flex-col gap-5">
            {/* Top View & Color Controls */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="folio-seg-group" role="group" aria-label="Calendar layout view">
                <button
                  type="button"
                  className="folio-seg-btn !min-h-[32px] !px-3 text-xs whitespace-nowrap"
                  aria-pressed={viewMode === 'month'}
                  onClick={() => {
                    setViewMode('month');
                    setHoveredDate(null);
                  }}
                >
                  Month view
                </button>
                <button
                  type="button"
                  className="folio-seg-btn !min-h-[32px] !px-3 text-xs whitespace-nowrap"
                  aria-pressed={viewMode === 'matrix'}
                  onClick={() => {
                    setViewMode('matrix');
                    setHoveredDate(null);
                  }}
                >
                  12-week grid
                </button>
              </div>

              <div className="folio-seg-group" role="group" aria-label="Calendar colour mode">
                <button
                  type="button"
                  className="folio-seg-btn !min-h-[32px] !px-2.5 text-xs whitespace-nowrap"
                  aria-pressed={matrixMode === 'mood'}
                  onClick={() => setMatrixMode('mood')}
                >
                  By mood
                </button>
                <button
                  type="button"
                  className="folio-seg-btn !min-h-[32px] !px-2.5 text-xs whitespace-nowrap"
                  aria-pressed={matrixMode === 'habits'}
                  onClick={() => setMatrixMode('habits')}
                >
                  By habits
                </button>
                <button
                  type="button"
                  className="folio-seg-btn !min-h-[32px] !px-2.5 text-xs whitespace-nowrap"
                  aria-pressed={matrixMode === 'tasks'}
                  onClick={() => setMatrixMode('tasks')}
                >
                  By tasks
                </button>
              </div>
            </div>

            {viewMode === 'month' ? (
              <div
                className="p-4 border"
                style={{ background: 'var(--paper-raised)', borderColor: 'var(--rule)' }}
              >
                {/* Month Switcher Header */}
                <div className="pb-3.5 mb-3.5 border-b" style={{ borderColor: 'var(--rule)' }}>
                  <div className="flex items-center justify-between gap-2">
                    <h3
                      key={`title-${monthKey}`}
                      data-testid="calendar-month-label"
                      data-dir={transitionDir}
                      className="folio-cal-month-title font-display text-xl leading-tight m-0 truncate"
                      style={{ color: 'var(--ink)' }}
                    >
                      {monthGrid.monthLabel}
                    </h3>

                    <div className="flex items-center gap-1.5 shrink-0">
                      {!isViewingCurrentMonth && (
                        <button
                          type="button"
                          onClick={handleJumpCurrentMonth}
                          className="folio-btn-outline !min-h-[32px] !px-2.5 text-xs whitespace-nowrap"
                        >
                          This month
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => handleShiftMonth(-1)}
                        className="folio-btn-outline !min-h-[32px] !px-2"
                        aria-label="Previous month"
                      >
                        <ChevronLeft className="w-4 h-4" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        disabled={!canGoNextMonth}
                        onClick={() => handleShiftMonth(1)}
                        className="folio-btn-outline !min-h-[32px] !px-2 disabled:opacity-35"
                        aria-label="Next month"
                      >
                        <ChevronRight className="w-4 h-4" aria-hidden="true" />
                      </button>
                    </div>
                  </div>

                  <p
                    key={`summary-${monthKey}`}
                    data-testid="calendar-month-summary"
                    className="folio-cal-summary-fade text-xs font-mono-tabular m-0 mt-1.5"
                    style={{ color: 'var(--ink-3)' }}
                  >
                    {monthSummary.loggedDays} of {monthSummary.eligibleDays} days logged
                    {monthSummary.avgMood !== null ? ` · Avg mood ${monthSummary.avgMood.toFixed(1)}` : ''}
                    {monthSummary.avgHabitRate !== null ? ` · ${monthSummary.avgHabitRate}% habits` : ''}
                  </p>
                </div>

                {/* Weekday Column Headers */}
                <div className="grid grid-cols-7 gap-1.5 mb-1.5" aria-hidden="true">
                  {WEEKDAYS.map((day) => (
                    <span
                      key={day}
                      className="text-[11px] font-mono-tabular text-center py-0.5"
                      style={{ color: 'var(--ink-3)' }}
                    >
                      {day}
                    </span>
                  ))}
                </div>

                {/* Animated Month Grid Stage (steady height across 5-week and 6-week months) */}
                <div className="min-h-[354px] sm:min-h-[414px]">
                  <div
                    key={`grid-${monthKey}`}
                    data-testid="calendar-month-grid"
                    data-month={monthKey}
                    data-dir={transitionDir}
                    role="grid"
                    aria-label={`${monthGrid.monthLabel} journal calendar`}
                    className="folio-cal-month-stage grid grid-cols-7 gap-1.5"
                  >
                  {monthCellsWithStatus.map(({ cell, entry, badge, taskRatio, rowIndex }) => {
                    const isSelected = cell.iso === selectedDate;
                    const matchesFilter =
                      statusFilter === 'all' || badge.status === statusFilter;
                    const isDimmed =
                      statusFilter !== 'all' && !matchesFilter && cell.inCurrentMonth && !cell.isFuture;
                    const accentBarColor = getCellFill(
                      badge.mood,
                      badge.habitRatio,
                      badge.tasksTotal,
                      taskRatio,
                      Boolean(entry),
                      matrixMode
                    );

                    const accessibleLabel = entry
                      ? `${cell.iso}: ${entry.title || 'Logged'}, ${badge.label}, mood ${badge.mood}/5, ${badge.completedHabitsCount}/${habits.length} habits`
                      : cell.isFuture
                        ? `${cell.iso}: Upcoming date`
                        : `${cell.iso}: No entry logged`;

                    return (
                      <button
                        key={cell.iso}
                        type="button"
                        disabled={cell.isFuture}
                        onClick={() => onSelectDateAndFocus(cell.iso)}
                        onMouseEnter={() => {
                          if (!cell.isFuture) setHoveredDate(cell.iso);
                        }}
                        onFocus={() => {
                          if (!cell.isFuture) setHoveredDate(cell.iso);
                        }}
                        aria-label={accessibleLabel}
                        aria-current={isSelected ? 'date' : undefined}
                        title={accessibleLabel}
                        className="folio-cal-day-cell"
                        data-status={badge.status}
                        data-selected={isSelected ? 'true' : 'false'}
                        data-today={cell.isToday ? 'true' : 'false'}
                        data-outside={cell.inCurrentMonth ? 'false' : 'true'}
                        data-future={cell.isFuture ? 'true' : 'false'}
                        data-dimmed={isDimmed ? 'true' : 'false'}
                      >
                        {entry && (
                          <span
                            aria-hidden="true"
                            className="folio-cal-day-bar"
                            style={{ background: accentBarColor }}
                          />
                        )}

                        <span className="flex items-baseline justify-between gap-1 w-full">
                          <span
                            className={`font-mono-tabular text-xs leading-none ${
                              cell.isToday || isSelected ? 'font-semibold' : 'font-medium'
                            }`}
                            style={{
                              color: isSelected
                                ? 'var(--violet-ink)'
                                : cell.inCurrentMonth
                                  ? 'var(--ink)'
                                  : 'var(--ink-3)',
                            }}
                          >
                            {cell.dayNumber}
                          </span>

                          <span className="inline-flex items-center gap-1 shrink-0">
                            {isHogwarts && waxSeals[cell.iso] && (
                              <span
                                title={`Sealed · ${getHogwartsHouseDef(waxSeals[cell.iso].house).name} wax`}
                                data-testid={`calendar-wax-seal-${cell.iso}`}
                              >
                                <WaxSealEmblemSvg house={waxSeals[cell.iso].house} size="sm" />
                              </span>
                            )}
                            {!isHogwarts && dayStamps[cell.iso] && (
                              <span
                                title={
                                  getThemeCraftConfig(dayStamps[cell.iso].themeId)?.stampLabel ||
                                  'Day marked complete'
                                }
                                data-testid={`calendar-day-stamp-${cell.iso}`}
                              >
                                <DayStampEmblemSvg kind={dayStamps[cell.iso].stampKind} size="sm" />
                              </span>
                            )}
                            {cell.isToday && (
                              <span
                                className="hidden sm:inline font-mono-tabular text-[9px] leading-none"
                                style={{ color: 'var(--violet-ink)' }}
                              >
                                Now
                              </span>
                            )}
                          </span>
                        </span>

                        {entry ? (
                          <span
                            data-testid={`day-badge-${cell.iso}`}
                            data-status={badge.status}
                            className="folio-cal-status-badge mt-auto self-start"
                            style={{
                              ['--badge-delay' as string]: `${Math.min(rowIndex * 18, 90)}ms`,
                            }}
                          >
                            {renderStatusIcon(badge.status)}
                            <span className="hidden sm:inline truncate">{badge.shortLabel}</span>
                          </span>
                        ) : (
                          <span
                            aria-hidden="true"
                            className="mt-auto block h-[16px]"
                          />
                        )}
                      </button>
                    );
                  })}
                  </div>
                </div>

                {/* Interactive Status Badge Filter Bar */}
                <div
                  className="flex flex-wrap items-center justify-between gap-2 mt-4 pt-3 border-t"
                  style={{ borderColor: 'var(--rule)' }}
                >
                  <div
                    className="flex flex-wrap items-center gap-1.5"
                    role="group"
                    aria-label="Filter calendar days by entry status"
                  >
                    {filterButtons.map((btn) => (
                      <button
                        key={btn.id}
                        type="button"
                        aria-pressed={statusFilter === btn.id}
                        onClick={() =>
                          setStatusFilter((prev) =>
                            prev === btn.id && btn.id !== 'all' ? 'all' : btn.id
                          )
                        }
                        className="folio-cal-filter-btn font-mono-tabular"
                      >
                        {btn.iconStatus && renderStatusIcon(btn.iconStatus, 'w-3 h-3 shrink-0')}
                        <span>{btn.label}</span>
                        <span style={{ opacity: 0.72 }}>{btn.count}</span>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            ) : (
              /* 12-Week Unit Matrix View (Preserved Companion) */
              <div
                key="matrix-view"
                data-dir="jump"
                className="folio-cal-month-stage p-4 border overflow-x-auto"
                style={{ background: 'var(--paper-raised)', borderColor: 'var(--rule)' }}
              >
                <div className="flex items-baseline justify-between gap-2 pb-3 mb-3 border-b" style={{ borderColor: 'var(--rule)' }}>
                  <h3 className="font-display text-lg m-0" style={{ color: 'var(--ink)' }}>
                    84-day unit calendar
                  </h3>
                  <span className="text-xs font-mono-tabular" style={{ color: 'var(--ink-3)' }}>
                    {loggedInWindow} of 84 days logged
                  </span>
                </div>

                <div className="flex gap-2 min-w-[440px]">
                  <div className="flex flex-col justify-between py-0.5 pr-1 shrink-0">
                    {weeks[0]?.map((cell, rowIdx) => (
                      <span
                        key={rowIdx}
                        className="text-[11px] font-mono-tabular h-6 flex items-center"
                        style={{ color: 'var(--ink-3)' }}
                      >
                        {WEEKDAYS[cell.dayOfWeek]}
                      </span>
                    ))}
                  </div>

                  <div className="grid grid-cols-12 gap-1.5 flex-1">
                    {weeks.map((week, wIdx) => (
                      <div key={wIdx} className="flex flex-col gap-1.5">
                        {week.map((cell) => {
                          const isSelected = cell.date === selectedDate;
                          const label = cell.entry
                            ? `${cell.date}: ${cell.entry.title || 'Logged'}, mood ${cell.mood}/5, ${cell.tasksCompleted}/${cell.tasksTotal} tasks, ${cell.logCount} logs, ${cell.entry.completedHabits.length} habits`
                            : `${cell.date}: No entry logged`;
                          return (
                            <button
                              key={cell.date}
                              type="button"
                              onClick={() => onSelectDateAndFocus(cell.date)}
                              onMouseEnter={() => setHoveredDate(cell.date)}
                              onFocus={() => setHoveredDate(cell.date)}
                              aria-label={label}
                              title={label}
                              className="w-full aspect-square max-h-6 cursor-pointer border-0 p-0 transition-transform hover:scale-110"
                              style={{
                                background: getCellFill(
                                  cell.mood,
                                  cell.habitRatio,
                                  cell.tasksTotal,
                                  cell.taskRatio,
                                  Boolean(cell.entry),
                                  matrixMode
                                ),
                                outline: isSelected
                                  ? '2px solid var(--band)'
                                  : cell.isToday
                                    ? '1px solid var(--ink)'
                                    : 'none',
                                outlineOffset: isSelected ? '1px' : '0px',
                              }}
                            />
                          );
                        })}
                      </div>
                    ))}
                  </div>
                </div>

                {/* Scale Legend */}
                <div
                  className="flex flex-wrap items-center justify-between gap-3 mt-4 pt-3 border-t text-xs"
                  style={{ borderColor: 'var(--rule)', color: 'var(--ink-3)' }}
                >
                  <div className="flex items-center gap-3">
                    <span>
                      {matrixMode === 'mood'
                        ? 'Mood scale:'
                        : matrixMode === 'tasks'
                          ? 'Task completion:'
                          : 'Habit completion:'}
                    </span>
                    {matrixMode === 'mood' ? (
                      <div className="flex items-center gap-2 font-mono-tabular text-[11px]">
                        <span className="inline-flex items-center gap-1">
                          <span className="w-2.5 h-2.5 inline-block" style={{ background: 'var(--neutral-data)' }} />
                          None
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <span className="w-2.5 h-2.5 inline-block" style={{ background: 'var(--vermilion)' }} />
                          1–2
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <span className="w-2.5 h-2.5 inline-block" style={{ background: 'var(--violet-300)' }} />
                          3
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <span className="w-2.5 h-2.5 inline-block" style={{ background: 'var(--violet-500)' }} />
                          4
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <span className="w-2.5 h-2.5 inline-block" style={{ background: 'var(--violet-600)' }} />
                          5
                        </span>
                      </div>
                    ) : (
                      <div className="flex items-center gap-2 font-mono-tabular text-[11px]">
                        <span className="inline-flex items-center gap-1">
                          <span className="w-2.5 h-2.5 inline-block" style={{ background: 'var(--neutral-data)' }} />
                          0%
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <span className="w-2.5 h-2.5 inline-block" style={{ background: 'var(--violet-200)' }} />
                          25%
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <span className="w-2.5 h-2.5 inline-block" style={{ background: 'var(--violet-300)' }} />
                          50%
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <span className="w-2.5 h-2.5 inline-block" style={{ background: 'var(--violet-500)' }} />
                          75%
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <span className="w-2.5 h-2.5 inline-block" style={{ background: 'var(--violet-600)' }} />
                          100%
                        </span>
                      </div>
                    )}
                  </div>

                  <span className="font-mono-tabular text-[11px]">
                    {formatShortDate(matrixCells[0]?.date || todayIso)} — {formatShortDate(todayIso)}
                  </span>
                </div>
              </div>
            )}

            {/* Live Selected/Hovered Day Readout */}
            {activeDay && (
              <div
                key={`readout-${activeDay.date}`}
                data-testid="calendar-day-readout"
                className="folio-cal-readout-panel flex flex-wrap items-center justify-between gap-3 py-3 px-4 border"
                style={{ borderColor: 'var(--rule)', background: 'var(--paper-subtle)' }}
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2 mb-1">
                    <span className="font-mono-tabular text-xs" style={{ color: 'var(--violet-ink)' }}>
                      {activeDay.date}
                      {activeDay.isToday ? ' · Today' : ''}
                    </span>
                    {activeDay.entry && (
                      <span
                        data-testid="readout-status-badge"
                        data-status={activeDay.badge.status}
                        className="folio-cal-status-badge folio-cal-status-badge--lg"
                      >
                        {renderStatusIcon(activeDay.badge.status, 'w-3 h-3 shrink-0')}
                        <span>{activeDay.badge.label}</span>
                      </span>
                    )}
                    {isHogwarts && waxSeals[activeDay.date] && (
                      <span className="inline-flex items-center gap-1 text-xs font-mono-tabular" style={{ color: 'var(--violet-ink)' }}>
                        <WaxSealEmblemSvg house={waxSeals[activeDay.date].house} size="sm" />
                        <span>Sealed · {getHogwartsHouseDef(waxSeals[activeDay.date].house).name}</span>
                      </span>
                    )}
                    {!isHogwarts && dayStamps[activeDay.date] && (
                      <span
                        data-testid="readout-day-stamp"
                        className="inline-flex items-center gap-1 text-xs font-mono-tabular"
                        style={{ color: 'var(--violet-ink)' }}
                      >
                        <DayStampEmblemSvg kind={dayStamps[activeDay.date].stampKind} size="sm" />
                        <span>
                          {getThemeCraftConfig(dayStamps[activeDay.date].themeId)?.stampLabel ||
                            'Marked complete'}
                        </span>
                      </span>
                    )}
                  </div>
                  <p className="text-sm font-medium truncate m-0" style={{ color: 'var(--ink)' }}>
                    {activeDay.entry
                      ? activeDay.entry.title || 'Untitled entry'
                      : 'No entry logged yet for this date'}
                  </p>
                  {activeDay.entry && (
                    <p className="text-xs font-mono-tabular mt-0.5 m-0" style={{ color: 'var(--ink-3)' }}>
                      Mood {activeDay.badge.mood}/5 ({MOOD_LABELS[activeDay.badge.mood]}) · Sleep{' '}
                      {activeDay.entry.sleepHours.toFixed(1)}h ·{' '}
                      {activeDay.badge.tasksTotal > 0
                        ? `${activeDay.badge.tasksCompleted}/${activeDay.badge.tasksTotal} tasks · `
                        : ''}
                      {activeDay.badge.logCount > 0
                        ? `${activeDay.badge.logCount} ${activeDay.badge.logCount === 1 ? 'log' : 'logs'} · `
                        : ''}
                      {activeDay.badge.completedHabitsCount}/{habits.length} habits
                    </p>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => onSelectDateAndFocus(activeDay.date)}
                  className="folio-btn-outline !min-h-[32px] text-xs whitespace-nowrap shrink-0"
                >
                  {activeDay.entry ? 'Open entry' : 'Write for this day'}
                </button>
              </div>
            )}

            {/* Expandable Accessible Data Table */}
            <div className="flex items-center justify-between pt-2 border-t" style={{ borderColor: 'var(--rule)' }}>
              <span className="text-xs" style={{ color: 'var(--ink-3)' }}>
                {viewMode === 'month'
                  ? `Figure 01 · ${monthGrid.monthLabel} ledger`
                  : 'Figure 01 · Twelve-week daily matrix'}
              </span>
              <button
                type="button"
                className="folio-btn-outline !min-h-[32px] text-xs whitespace-nowrap"
                aria-expanded={showTable}
                onClick={() => setShowTable((v) => !v)}
              >
                {showTable ? 'Hide data table' : 'Show data table'}
              </button>
            </div>

            {showTable && (
              <div className="overflow-x-auto border" style={{ borderColor: 'var(--rule)' }}>
                {tableRows.length === 0 ? (
                  <p className="text-xs py-4 px-3 m-0" style={{ color: 'var(--ink-3)' }}>
                    No entries logged in {viewMode === 'month' ? monthGrid.monthLabel : 'this window'} yet.
                  </p>
                ) : (
                  <table className="w-full border-collapse text-xs">
                    <thead>
                      <tr style={{ background: 'var(--paper-raised)', borderBottom: '1px solid var(--ink)' }}>
                        <th className="text-left py-2 px-3 font-medium">Date</th>
                        <th className="text-left py-2 px-3 font-medium">Status</th>
                        <th className="text-left py-2 px-3 font-medium">Title</th>
                        <th className="text-right py-2 px-3 font-medium">Mood</th>
                        <th className="text-right py-2 px-3 font-medium">Tasks</th>
                        <th className="text-right py-2 px-3 font-medium">Habits</th>
                      </tr>
                    </thead>
                    <tbody>
                      {tableRows.map(({ cell, entry, badge }) => (
                        <tr key={cell.iso} style={{ borderBottom: '1px solid var(--rule)' }}>
                          <td className="py-2 px-3 font-mono-tabular whitespace-nowrap">{cell.iso}</td>
                          <td className="py-2 px-3 whitespace-nowrap">{badge.shortLabel}</td>
                          <td className="py-2 px-3">{entry?.title || 'Untitled'}</td>
                          <td className="py-2 px-3 text-right font-mono-tabular">{badge.mood}/5</td>
                          <td className="py-2 px-3 text-right font-mono-tabular">
                            {badge.tasksTotal > 0 ? `${badge.tasksCompleted}/${badge.tasksTotal}` : '—'}
                          </td>
                          <td className="py-2 px-3 text-right font-mono-tabular">
                            {Math.round(badge.habitRatio * 100)}%
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            )}
          </div>

          {/* RIGHT PAGE: Editorial Headline & Habit Consistency Table */}
          <div className="col-span-12 lg:col-span-6 lg:pl-5 flex flex-col gap-6">
            <div>
              <p className="text-xs font-medium mb-2" style={{ color: 'var(--ink-3)' }}>
                02 — Calendar &amp; habits
              </p>
              <h2
                id="calendar-heading"
                className="font-display text-3xl sm:text-4xl leading-[1.08] tracking-[-0.025em] text-balance"
                style={{ color: 'var(--ink)' }}
              >
                Daily rhythm across every month of pages.
              </h2>
            </div>

            <hr className="border-0 border-t m-0" style={{ borderColor: 'var(--ink)' }} />

            <p className="text-sm leading-relaxed max-w-prose" style={{ color: 'var(--ink-2)' }}>
              Step smoothly between months to review pinned milestones, completed days, and open work tasks at a glance. Switch colour bars between mood, habits, and tasks—or toggle the 12-week grid to spot longer streaks.
            </p>

            {/* Habit Consistency Breakdown */}
            <div className="flex flex-col gap-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-display text-lg m-0">Habit consistency</h3>
                <div className="folio-seg-group" role="group" aria-label="Habit consistency timeframe">
                  <button
                    type="button"
                    className="folio-seg-btn !min-h-[30px] !px-2.5 text-xs whitespace-nowrap"
                    aria-pressed={habitWindow === 7}
                    onClick={() => setHabitWindow(7)}
                  >
                    7 days
                  </button>
                  <button
                    type="button"
                    className="folio-seg-btn !min-h-[30px] !px-2.5 text-xs whitespace-nowrap"
                    aria-pressed={habitWindow === 30}
                    onClick={() => setHabitWindow(30)}
                  >
                    30 days
                  </button>
                  <button
                    type="button"
                    className="folio-seg-btn !min-h-[30px] !px-2.5 text-xs whitespace-nowrap"
                    aria-pressed={habitWindow === null}
                    onClick={() => setHabitWindow(null)}
                  >
                    All time
                  </button>
                </div>
              </div>

              {habitStats.length === 0 ? (
                <p className="text-sm py-4" style={{ color: 'var(--ink-3)' }}>
                  No habits configured yet. Add habits in Themes &amp; habits to track consistency.
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full border-collapse text-sm">
                    <thead>
                      <tr
                        className="text-xs"
                        style={{
                          background: 'var(--paper-raised)',
                          borderTop: '1px solid var(--ink)',
                          borderBottom: '1px solid var(--ink)',
                          color: 'var(--ink-2)',
                        }}
                      >
                        <th className="text-left py-2.5 px-3 font-medium">Habit</th>
                        <th className="text-right py-2.5 px-3 font-medium">Logged</th>
                        <th className="text-right py-2.5 px-3 font-medium">Streak</th>
                        <th className="text-right py-2.5 px-3 font-medium">Completion</th>
                      </tr>
                    </thead>
                    <tbody>
                      {habitStats.map((stat) => (
                        <tr key={stat.habit} style={{ borderBottom: '1px solid var(--rule)' }}>
                          <td className="py-2.5 px-3 font-medium" style={{ color: 'var(--ink)' }}>
                            {stat.habit}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono-tabular text-xs" style={{ color: 'var(--ink-2)' }}>
                            {stat.completedDays}/{stat.eligibleDays}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono-tabular text-xs" style={{ color: 'var(--ink-2)' }}>
                            {stat.streak}d
                          </td>
                          <td className="py-2.5 px-3 text-right">
                            <div className="inline-flex items-center justify-end gap-2.5">
                              <span
                                className="w-20 h-1.5 block relative overflow-hidden"
                                style={{ background: 'var(--neutral-data)' }}
                              >
                                <span
                                  className="h-full block transition-all duration-300"
                                  style={{
                                    width: `${stat.rate}%`,
                                    background: stat.rate >= 65 ? 'var(--violet)' : 'var(--vermilion)',
                                  }}
                                />
                              </span>
                              <span className="font-mono-tabular text-xs w-9 text-right" style={{ color: 'var(--ink)' }}>
                                {stat.rate}%
                              </span>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        </div>

        {isHogwarts && <HogwartsSpreadFootnote variant="calendar" />}
      </div>
    </section>
  );
};
