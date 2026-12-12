import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildMonthGrid,
  getYearMonthFromIso,
  isMonthAtOrAfter,
  shiftMonth,
} from './calendarMonth';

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
});

test('isMonthAtOrAfter blocks navigating into future months beyond todayIso', () => {
  assert.equal(isMonthAtOrAfter(2026, 10, '2026-12-12'), false);
  assert.equal(isMonthAtOrAfter(2026, 11, '2026-12-12'), true);
  assert.equal(isMonthAtOrAfter(2027, 0, '2026-12-12'), true);
});
