import React, { useMemo, useState } from 'react';
import { MOOD_LABELS, type CalendarCell, type JournalEntry } from '../types/journal';
import {
  computeCalendarMatrix,
  computeHabitStats,
  formatShortDate,
} from '../utils/analytics';
import { HogwartsCornerFiligree, HogwartsSpreadFootnote } from './HogwartsMarginalia';

interface CalendarSpreadProps {
  entries: JournalEntry[];
  habits: string[];
  todayIso: string;
  selectedDate: string;
  isHogwarts?: boolean;
  onSelectDateAndFocus: (iso: string) => void;
}

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

type CalendarMatrixMode = 'mood' | 'habits' | 'tasks';

function getCellFill(cell: CalendarCell, mode: CalendarMatrixMode): string {
  if (!cell.entry) return 'var(--neutral-data)';
  if (mode === 'mood') {
    switch (cell.mood) {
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
    if (cell.tasksTotal === 0 || cell.taskRatio === null) return 'var(--neutral-data)';
    if (cell.taskRatio >= 0.85) return 'var(--violet-600)';
    if (cell.taskRatio >= 0.65) return 'var(--violet-500)';
    if (cell.taskRatio >= 0.4) return 'var(--violet-300)';
    if (cell.taskRatio > 0) return 'var(--violet-200)';
    return 'var(--vermilion)';
  }
  // Habits mode
  if (cell.habitRatio >= 0.85) return 'var(--violet-600)';
  if (cell.habitRatio >= 0.65) return 'var(--violet-500)';
  if (cell.habitRatio >= 0.4) return 'var(--violet-300)';
  if (cell.habitRatio > 0) return 'var(--violet-200)';
  return 'var(--violet-100)';
}

export const CalendarSpread: React.FC<CalendarSpreadProps> = ({
  entries,
  habits,
  todayIso,
  selectedDate,
  isHogwarts = false,
  onSelectDateAndFocus,
}) => {
  const [matrixMode, setMatrixMode] = useState<CalendarMatrixMode>('mood');
  const [habitWindow, setHabitWindow] = useState<7 | 30 | null>(30);
  const [hoveredCell, setHoveredCell] = useState<CalendarCell | null>(null);
  const [showTable, setShowTable] = useState(false);

  const cells = useMemo(
    () => computeCalendarMatrix(entries, habits, todayIso, 84),
    [entries, habits, todayIso]
  );

  // Organize 84 days into 12 vertical week columns (7 rows each)
  const weeks = useMemo(() => {
    const cols: CalendarCell[][] = [];
    for (let w = 0; w < 12; w += 1) {
      cols.push(cells.slice(w * 7, w * 7 + 7));
    }
    return cols;
  }, [cells]);

  const habitStats = useMemo(
    () => computeHabitStats(entries, habits, habitWindow, todayIso).sort((a, b) => b.rate - a.rate),
    [entries, habits, habitWindow, todayIso]
  );

  const loggedInWindow = useMemo(
    () => cells.filter((c) => c.entry !== null).length,
    [cells]
  );

  const activeCell =
    hoveredCell ??
    cells.find((c) => c.date === selectedDate) ??
    [...cells].reverse().find((c) => c.entry !== null) ??
    cells[cells.length - 1];

  return (
    <section
      id="calendar"
      aria-labelledby="calendar-heading"
      className="folio-spread folio-spread--first"
    >
      <div className="folio-container">
        {isHogwarts && <HogwartsCornerFiligree />}
        <div className="folio-spine-grid folio-spine-grid--spined">
          {/* LEFT PAGE: 84-Day Unit Matrix Calendar */}
          <div className="col-span-12 lg:col-span-6 lg:pr-5 flex flex-col gap-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="font-display text-lg" style={{ color: 'var(--ink)' }}>
                  84-day unit calendar
                </h3>
                <p className="text-xs font-mono-tabular" style={{ color: 'var(--ink-3)' }}>
                  {loggedInWindow} of 84 days logged · Click any square to open
                </p>
              </div>

              <div className="folio-seg-group" role="group" aria-label="Calendar colour mode">
                <button
                  type="button"
                  className="folio-seg-btn"
                  aria-pressed={matrixMode === 'mood'}
                  onClick={() => setMatrixMode('mood')}
                >
                  By mood
                </button>
                <button
                  type="button"
                  className="folio-seg-btn"
                  aria-pressed={matrixMode === 'habits'}
                  onClick={() => setMatrixMode('habits')}
                >
                  By habits
                </button>
                <button
                  type="button"
                  className="folio-seg-btn"
                  aria-pressed={matrixMode === 'tasks'}
                  onClick={() => setMatrixMode('tasks')}
                >
                  By tasks
                </button>
              </div>
            </div>

            {/* Matrix Grid */}
            <div
              className="p-4 border overflow-x-auto"
              style={{ background: 'var(--paper-raised)', borderColor: 'var(--rule)' }}
            >
              <div className="flex gap-2 min-w-[440px]">
                {/* Day-of-week rail */}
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

                {/* 12 Week Columns */}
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
                            onMouseEnter={() => setHoveredCell(cell)}
                            onFocus={() => setHoveredCell(cell)}
                            aria-label={label}
                            title={label}
                            className="w-full aspect-square max-h-6 cursor-pointer border-0 p-0 transition-transform hover:scale-110"
                            style={{
                              background: getCellFill(cell, matrixMode),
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
                  {formatShortDate(cells[0]?.date || todayIso)} — {formatShortDate(todayIso)}
                </span>
              </div>
            </div>

            {/* Live Selected/Hovered Day Readout */}
            {activeCell && (
              <div
                className="flex flex-wrap items-center justify-between gap-3 py-3 px-4 border"
                style={{ borderColor: 'var(--rule)', background: 'var(--paper-subtle)' }}
              >
                <div className="min-w-0">
                  <p className="font-mono-tabular text-xs" style={{ color: 'var(--violet-ink)' }}>
                    {activeCell.date}
                    {activeCell.isToday ? ' · Today' : ''}
                  </p>
                  <p className="text-sm font-medium truncate" style={{ color: 'var(--ink)' }}>
                    {activeCell.entry
                      ? activeCell.entry.title || 'Untitled entry'
                      : 'No entry logged yet for this date'}
                  </p>
                  {activeCell.entry && (
                    <p className="text-xs font-mono-tabular mt-0.5" style={{ color: 'var(--ink-3)' }}>
                      Mood {activeCell.mood}/5 ({MOOD_LABELS[activeCell.mood]}) · Sleep{' '}
                      {activeCell.entry.sleepHours.toFixed(1)}h ·{' '}
                      {activeCell.tasksTotal > 0
                        ? `${activeCell.tasksCompleted}/${activeCell.tasksTotal} tasks · `
                        : ''}
                      {activeCell.logCount > 0
                        ? `${activeCell.logCount} ${activeCell.logCount === 1 ? 'log' : 'logs'} · `
                        : ''}
                      {activeCell.entry.completedHabits.length}/{habits.length} habits
                    </p>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => onSelectDateAndFocus(activeCell.date)}
                  className="folio-btn-outline !min-h-[32px] text-xs"
                >
                  {activeCell.entry ? 'Open entry' : 'Write for this day'}
                </button>
              </div>
            )}

            {/* Expandable Accessible Data Table */}
            <div className="flex items-center justify-between pt-2 border-t" style={{ borderColor: 'var(--rule)' }}>
              <span className="text-xs" style={{ color: 'var(--ink-3)' }}>
                Figure 01 · Twelve-week daily matrix
              </span>
              <button
                type="button"
                className="folio-btn-outline !min-h-[32px] text-xs"
                aria-expanded={showTable}
                onClick={() => setShowTable((v) => !v)}
              >
                {showTable ? 'Hide data table' : 'Show data table'}
              </button>
            </div>

            {showTable && (
              <div className="overflow-x-auto border" style={{ borderColor: 'var(--rule)' }}>
                <table className="w-full border-collapse text-xs">
                  <thead>
                    <tr style={{ background: 'var(--paper-raised)', borderBottom: '1px solid var(--ink)' }}>
                      <th className="text-left py-2 px-3 font-medium">Date</th>
                      <th className="text-left py-2 px-3 font-medium">Title</th>
                      <th className="text-right py-2 px-3 font-medium">Mood</th>
                      <th className="text-right py-2 px-3 font-medium">Tasks</th>
                      <th className="text-right py-2 px-3 font-medium">Logs</th>
                      <th className="text-right py-2 px-3 font-medium">Habits</th>
                    </tr>
                  </thead>
                  <tbody>
                    {cells
                      .filter((c) => c.entry)
                      .reverse()
                      .slice(0, 14)
                      .map((c) => (
                        <tr key={c.date} style={{ borderBottom: '1px solid var(--rule)' }}>
                          <td className="py-2 px-3 font-mono-tabular">{c.date}</td>
                          <td className="py-2 px-3">{c.entry?.title || 'Untitled'}</td>
                          <td className="py-2 px-3 text-right font-mono-tabular">{c.mood}/5</td>
                          <td className="py-2 px-3 text-right font-mono-tabular">
                            {c.tasksTotal > 0 ? `${c.tasksCompleted}/${c.tasksTotal}` : '—'}
                          </td>
                          <td className="py-2 px-3 text-right font-mono-tabular">
                            {c.logCount}
                          </td>
                          <td className="py-2 px-3 text-right font-mono-tabular">
                            {Math.round(c.habitRatio * 100)}%
                          </td>
                        </tr>
                      ))}
                  </tbody>
                </table>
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
                Daily rhythm across twelve weeks of pages.
              </h2>
            </div>

            <hr className="border-0 border-t m-0" style={{ borderColor: 'var(--ink)' }} />

            <p className="text-sm leading-relaxed max-w-prose" style={{ color: 'var(--ink-2)' }}>
              Every square on the left corresponds to one calendar day. Switch between mood intensity, daily habit completion, and work task completion to spot steady streaks, productive sprints, and where small routines quietly hold the week together.
            </p>

            {/* Habit Consistency Breakdown */}
            <div className="flex flex-col gap-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-display text-lg">Habit consistency</h3>
                <div className="folio-seg-group" role="group" aria-label="Habit consistency timeframe">
                  <button
                    type="button"
                    className="folio-seg-btn !min-h-[30px] !px-2.5 text-xs"
                    aria-pressed={habitWindow === 7}
                    onClick={() => setHabitWindow(7)}
                  >
                    7 days
                  </button>
                  <button
                    type="button"
                    className="folio-seg-btn !min-h-[30px] !px-2.5 text-xs"
                    aria-pressed={habitWindow === 30}
                    onClick={() => setHabitWindow(30)}
                  >
                    30 days
                  </button>
                  <button
                    type="button"
                    className="folio-seg-btn !min-h-[30px] !px-2.5 text-xs"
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
