import test from 'node:test';
import assert from 'node:assert/strict';
import type { JournalEntry } from '../types/journal';
import {
  buildMonthGrid,
  classifyCalendarDayStatus,
  computeMonthSummary,
  formatMonthKey,
  getYearMonthFromIso,
  isMonthAtOrAfter,
  shiftMonth,
} from './calendarMonth';

function makeEntry(overrides: Partial<JournalEntry> = {}): JournalEntry {
  return {
    date: '2026-12-10',
    title: 'Steady workday',
    body: '',
    highlight: '',
    prompt: '',
    mood: 4,
    energy: 4,
    sleepHours: 7.5,
    completedHabits: [],
    tags: [],
    logs: [],
    tasks: [],
    isMilestone: false,
    ...overrides,
  };
}

test('buildMonthGrid aligns Sunday-Saturday weeks and marks today and future days accurately', () => {
  const grid = buildMonthGrid(2026, 11, '2026-12-12'); // December 2026
  assert.equal(grid.monthLabel, 'December 2026');
  assert.equal(grid.cells.length % 7, 0);
  assert.ok(grid.cells.length === 35 || grid.cells.length === 42);

  // Dec 1, 2026 is a Tuesday (index 2)
  const dec1 = grid.cells.find((c) => c.iso === '2026-12-01');
  assert.ok(dec1);
  assert.equal(dec1.inCurrentMonth, true);
  assert.equal(dec1.isFuture, false);
  assert.equal(grid.cells.indexOf(dec1), 2);

  const today = grid.cells.find((c) => c.iso === '2026-12-12');
  assert.ok(today);
  assert.equal(today.isToday, true);
  assert.equal(today.isFuture, false);

  const tomorrow = grid.cells.find((c) => c.iso === '2026-12-13');
  assert.ok(tomorrow);
  assert.equal(tomorrow.isFuture, true);
  assert.equal(tomorrow.isToday, false);
});

test('shiftMonth wraps cleanly across year boundaries', () => {
  assert.deepEqual(shiftMonth(2026, 0, -1), { year: 2025, monthIndex: 11 });
  assert.deepEqual(shiftMonth(2026, 11, 1), { year: 2027, monthIndex: 0 });
  assert.deepEqual(getYearMonthFromIso('2026-02-28'), { year: 2026, monthIndex: 1 });
  assert.equal(formatMonthKey(2026, 0), '2026-01');
});

test('isMonthAtOrAfter blocks navigating into future months beyond todayIso', () => {
  assert.equal(isMonthAtOrAfter(2026, 10, '2026-12-12'), false);
  assert.equal(isMonthAtOrAfter(2026, 11, '2026-12-12'), true);
  assert.equal(isMonthAtOrAfter(2027, 0, '2026-12-12'), true);
});

test('classifyCalendarDayStatus distinguishes milestone, complete, in-progress, logged, empty, and future', () => {
  const habits = ['Deep Work', 'Movement', 'Reading', 'Hydration'];

  assert.equal(classifyCalendarDayStatus({ isFuture: true }, null, habits).status, 'future');
  assert.equal(classifyCalendarDayStatus({ isFuture: false }, null, habits).status, 'empty');

  const pinned = classifyCalendarDayStatus(
    { isFuture: false },
    makeEntry({ isMilestone: true, tasks: [{ id: 't1', text: 'Open', done: false }] }),
    habits
  );
  assert.equal(pinned.status, 'milestone');
  assert.equal(pinned.shortLabel, 'Pinned');

  const openTasks = classifyCalendarDayStatus(
    { isFuture: false },
    makeEntry({
      tasks: [
        { id: 't1', text: 'Done', done: true },
        { id: 't2', text: 'Todo', done: false },
      ],
    }),
    habits
  );
  assert.equal(openTasks.status, 'in-progress');
  assert.equal(openTasks.shortLabel, '1/2');

  const completeByTasks = classifyCalendarDayStatus(
    { isFuture: false },
    makeEntry({ tasks: [{ id: 't1', text: 'Shipped', done: true }] }),
    habits
  );
  assert.equal(completeByTasks.status, 'complete');
  assert.equal(completeByTasks.shortLabel, 'Done');

  const completeByHabits = classifyCalendarDayStatus(
    { isFuture: false },
    makeEntry({ completedHabits: ['Deep Work', 'Movement', 'Reading'] }),
    habits
  );
  assert.equal(completeByHabits.status, 'complete');

  const basicLogged = classifyCalendarDayStatus(
    { isFuture: false },
    makeEntry({ completedHabits: ['Deep Work'] }),
    habits
  );
  assert.equal(basicLogged.status, 'logged');
  assert.equal(basicLogged.shortLabel, 'Logged');
});

test('computeMonthSummary aggregates strictly in-month past/today entries and ignores overflow padding days', () => {
  const habits = ['Deep Work', 'Movement', 'Reading', 'Hydration'];
  const grid = buildMonthGrid(2026, 11, '2026-12-10'); // Dec 1..10 eligible (10 days)
  const entries: JournalEntry[] = [
    // Overflow day from November — must NOT be counted in December summary
    makeEntry({ date: '2026-11-30', mood: 5, isMilestone: true }),
    // In-month entries
    makeEntry({ date: '2026-12-01', mood: 5, isMilestone: true, completedHabits: ['Deep Work', 'Movement', 'Reading', 'Hydration'] }),
    makeEntry({ date: '2026-12-02', mood: 4, tasks: [{ id: 't1', text: 'All done', done: true }], completedHabits: ['Deep Work', 'Movement'] }),
    makeEntry({ date: '2026-12-03', mood: 3, tasks: [{ id: 't2', text: 'WIP', done: false }], completedHabits: [] }),
    makeEntry({ date: '2026-12-04', mood: 4, completedHabits: ['Deep Work'] }),
  ];

  const summary = computeMonthSummary(grid, entries, habits);
  assert.equal(summary.monthKey, '2026-12');
  assert.equal(summary.eligibleDays, 10);
  assert.equal(summary.loggedDays, 4);
  assert.equal(summary.milestoneCount, 1);
  assert.equal(summary.completeCount, 1);
  assert.equal(summary.inProgressCount, 1);
  assert.equal(summary.loggedOnlyCount, 1);
  assert.equal(summary.avgMood, 4.0);
  // Habit ratios: 1.0, 0.5, 0.0, 0.25 => avg 0.4375 => 44%
  assert.equal(summary.avgHabitRate, 44);
});
