import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeCalendarMatrix,
  computeHabitStats,
  computeKpis,
  computeMoodDistribution,
  computeOlsRegression,
  exportEntriesToCsv,
  exportEntriesToMarkdown,
  filterAndSortEntries,
  sanitizeEntry,
  validateEntry,
} from './analytics';
import type { JournalEntry } from '../types/journal';

function makeEntry(overrides: Partial<JournalEntry> = {}): JournalEntry {
  return {
    date: '2026-12-10',
    title: 'Quiet winter morning',
    body: 'Finished a focused block before breakfast and walked along the river.',
    highlight: 'Crisp dawn air on the bridge.',
    prompt: '',
    mood: 4,
    energy: 4,
    sleepHours: 7.5,
    completedHabits: ['Deep Work', 'Movement', 'Reading'],
    tags: ['focus', 'morning'],
    isMilestone: false,
    ...overrides,
  };
}

test('validateEntry rejects empty entries and out-of-range values', () => {
  const empty = makeEntry({ title: '', body: '', highlight: '', completedHabits: [] });
  assert.equal(validateEntry(empty).valid, false);

  const badMood = makeEntry({ mood: 6 });
  assert.equal(validateEntry(badMood).valid, false);

  const badDate = makeEntry({ date: '12/10/2026' });
  assert.equal(validateEntry(badDate).valid, false);

  const good = makeEntry();
  assert.equal(validateEntry(good).valid, true);
});

test('sanitizeEntry clamps numbers and deduplicates bounded lists', () => {
  const dirty = makeEntry({
    mood: 12,
    energy: -3,
    sleepHours: 40,
    tags: ['Focus', 'focus', '  calm  ', ''],
  });
  const clean = sanitizeEntry(dirty);
  assert.equal(clean.mood, 5);
  assert.equal(clean.energy, 1);
  assert.equal(clean.sleepHours, 24);
  assert.deepEqual(clean.tags, ['Focus', 'calm']);
});

test('computeKpis calculates current streak (including yesterday grace), longest streak, and averages', () => {
  const habits = ['Deep Work', 'Movement', 'Reading', 'Hydration'];
  const entries = [
    makeEntry({ date: '2026-12-09', mood: 5, sleepHours: 8, completedHabits: ['Deep Work', 'Movement', 'Reading', 'Hydration'] }),
    makeEntry({ date: '2026-12-08', mood: 3, sleepHours: 7, completedHabits: ['Deep Work', 'Movement'] }),
    makeEntry({ date: '2026-12-07', mood: 4, sleepHours: 7.5, completedHabits: ['Deep Work', 'Reading'] }),
    makeEntry({ date: '2026-12-01', mood: 2, sleepHours: 6, completedHabits: [] }),
  ];

  // Today (2026-12-10) not logged yet -> yesterday grace preserves 3-day streak
  const kpis = computeKpis(entries, habits, '2026-12-10');
  assert.equal(kpis.totalEntries, 4);
  assert.equal(kpis.currentStreak, 3);
  assert.equal(kpis.longestStreak, 3);
  assert.equal(kpis.avgMood30d, 3.5);
  assert.equal(kpis.avgSleep30d, 7.1);
  assert.equal(kpis.habitRate30d, 50); // 8 completed out of 16 possible
});

test('computeCalendarMatrix produces exact day count ending on today', () => {
  const entries = [makeEntry({ date: '2026-12-10', mood: 5, completedHabits: ['Deep Work', 'Movement'] })];
  const cells = computeCalendarMatrix(entries, ['Deep Work', 'Movement'], '2026-12-10', 84);
  assert.equal(cells.length, 84);
  assert.equal(cells[cells.length - 1].date, '2026-12-10');
  assert.equal(cells[cells.length - 1].isToday, true);
  assert.equal(cells[cells.length - 1].mood, 5);
  assert.equal(cells[cells.length - 1].habitRatio, 1);
});

test('computeMoodDistribution sums to 100% and splits elevated/steady/low accurately', () => {
  const entries = [
    makeEntry({ date: '2026-12-10', mood: 5 }),
    makeEntry({ date: '2026-12-09', mood: 4 }),
    makeEntry({ date: '2026-12-08', mood: 3 }),
    makeEntry({ date: '2026-12-07', mood: 2 }),
  ];
  const dist = computeMoodDistribution(entries, 30, '2026-12-10');
  assert.equal(dist.elevated, 50);
  assert.equal(dist.steady, 25);
  assert.equal(dist.low, 25);
  assert.equal(dist.elevated + dist.steady + dist.low, 100);
});

test('computeHabitStats computes completion rate and streak', () => {
  const entries = [
    makeEntry({ date: '2026-12-10', completedHabits: ['Deep Work', 'Reading'] }),
    makeEntry({ date: '2026-12-09', completedHabits: ['Deep Work'] }),
    makeEntry({ date: '2026-12-08', completedHabits: [] }),
  ];
  const stats = computeHabitStats(entries, ['Deep Work', 'Reading'], 30, '2026-12-10');
  assert.equal(stats[0].habit, 'Deep Work');
  assert.equal(stats[0].rate, 67);
  assert.equal(stats[0].streak, 2);
  assert.equal(stats[1].habit, 'Reading');
  assert.equal(stats[1].rate, 33);
  assert.equal(stats[1].streak, 1);
});

test('computeOlsRegression computes exact linear slope and R^2', () => {
  const pts = [
    { x: 5, y: 2 },
    { x: 6, y: 3 },
    { x: 7, y: 4 },
    { x: 8, y: 5 },
  ];
  const ols = computeOlsRegression(pts);
  assert.ok(ols);
  assert.equal(ols.slope, 1);
  assert.equal(ols.intercept, -3);
  assert.equal(ols.r2, 1);
});

test('filterAndSortEntries filters by keyword and mood bucket', () => {
  const entries = [
    makeEntry({ date: '2026-12-10', title: 'River walk', mood: 5, tags: ['outdoors'] }),
    makeEntry({ date: '2026-12-09', title: 'Rainy desk day', mood: 2, tags: ['work'] }),
  ];
  const found = filterAndSortEntries(entries, 'river', 'elevated', 'date', 'desc');
  assert.equal(found.length, 1);
  assert.equal(found[0].date, '2026-12-10');
});

test('exportEntriesToCsv and exportEntriesToMarkdown format quotes and entries cleanly', () => {
  const entries = [makeEntry({ title: 'Notes, "draft"', highlight: 'Quiet evening' })];
  const csv = exportEntriesToCsv(entries);
  assert.match(csv, /^Date,Title,Mood \(1-5\)/);
  assert.ok(csv.includes('"Notes, ""draft"""'));

  const md = exportEntriesToMarkdown(entries);
  assert.match(md, /# Folio Daily Journal Export/);
  assert.ok(md.includes('## 2026-12-10 — Notes, "draft"'));
});
