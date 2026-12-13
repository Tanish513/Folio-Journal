import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeCalendarMatrix,
  computeHabitStats,
  computeKpis,
  computeMoodDistribution,
  computeOlsRegression,
  countPersonalEntries,
  estimateReadingMinutes,
  exportEntriesToCsv,
  exportEntriesToMarkdown,
  extractArchiveTags,
  filterAndSortEntries,
  sanitizeEntry,
  validateEntry,
} from './analytics';
import {
  clampPaperAging,
  computePaperAgingTokens,
  DEFAULT_INK_NIB,
  DEFAULT_LEATHER_FINISH,
  DEFAULT_PAPER_AGING,
  getPaperAgingLabel,
  INK_NIBS,
  isInkNibWeight,
  isLeatherFinish,
  isThemeId,
  LEATHER_FINISHES,
  THEMES,
} from './themes';
import { computePersonalInsights, pickRandomMemory } from './insights';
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

test('validateEntry rejects untouched empty entries and out-of-range values, while accepting check-in edits', () => {
  const empty = makeEntry({
    title: '',
    body: '',
    highlight: '',
    mood: 4,
    energy: 4,
    sleepHours: 7.5,
    completedHabits: [],
    tags: [],
  });
  assert.equal(validateEntry(empty).valid, false);
  assert.equal(validateEntry(empty, { allowBlankCheckIn: true }).valid, true);

  // Check-in-only edits (e.g. changing Sleep or Mood on a new day) are valid to persist
  assert.equal(validateEntry({ ...empty, sleepHours: 5.0 }).valid, true);
  assert.equal(validateEntry({ ...empty, mood: 2 }).valid, true);
  assert.equal(validateEntry({ ...empty, tags: ['calm'] }).valid, true);

  const badMood = makeEntry({ mood: 6 });
  assert.equal(validateEntry(badMood).valid, false);

  const badDate = makeEntry({ date: '12/10/2026' });
  assert.equal(validateEntry(badDate).valid, false);

  const good = makeEntry();
  assert.equal(validateEntry(good).valid, true);
});

test('sanitizeEntry clamps numbers, deduplicates lists, and never resets explicit mood/energy to work log averages', () => {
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

  // Explicit check-in Mood/Energy must NOT be overwritten when Work logs have a different average
  const withLogs = makeEntry({
    mood: 2,
    energy: 5,
    sleepHours: 5.0,
    logs: [
      { id: 'log-1', time: '09:30', note: 'Morning sync', mood: 4, energy: 4 },
      { id: 'log-2', time: '14:00', note: 'Code review', mood: 4, energy: 4 },
    ],
  });
  const sanitizedWithLogs = sanitizeEntry(withLogs);
  assert.equal(sanitizedWithLogs.mood, 2);
  assert.equal(sanitizedWithLogs.energy, 5);
  assert.equal(sanitizedWithLogs.sleepHours, 5.0);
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

test('exportEntriesToCsv neutralizes spreadsheet formula injection and supports text redaction', () => {
  const entries = [
    makeEntry({
      title: '=HYPERLINK("https://example.com")',
      highlight: '+1+1',
      body: '@SUM(A1:A5)',
      tags: ['-risk'],
    }),
  ];
  const csv = exportEntriesToCsv(entries);
  assert.ok(csv.includes(`"'=HYPERLINK(""https://example.com"")"`));
  assert.ok(csv.includes("'+1+1"));
  assert.ok(csv.includes("'@SUM(A1:A5)"));
  assert.ok(csv.includes("'-risk"));

  const redactedCsv = exportEntriesToCsv(entries, { redactText: true });
  assert.equal(redactedCsv.includes('HYPERLINK'), false);
  assert.equal(redactedCsv.includes('SUM'), false);
  assert.ok(redactedCsv.includes('[Redacted]'));

  const redactedMd = exportEntriesToMarkdown(entries, { redactText: true });
  assert.equal(redactedMd.includes('HYPERLINK'), false);
  assert.ok(redactedMd.includes('Redacted Entry'));
});

test('sanitizeEntry strips dangerous control characters while preserving reflection newlines', () => {
  const clean = sanitizeEntry(
    makeEntry({
      title: 'Morning\u0000\u0007 Notes',
      body: 'Line one\nLine two\u0000',
    })
  );
  assert.equal(clean.title, 'Morning Notes');
  assert.equal(clean.body, 'Line one\nLine two');
});

test('filterAndSortEntries supports milestonesOnly and case-insensitive selectedTag filtering', () => {
  const entries = [
    makeEntry({ date: '2026-12-10', title: 'Summit day', isMilestone: true, tags: ['Focus', 'outdoors'] }),
    makeEntry({ date: '2026-12-09', title: 'Steady draft', isMilestone: false, tags: ['focus', 'craft'] }),
    makeEntry({ date: '2026-12-08', title: 'Quiet rest', isMilestone: true, tags: ['rest'] }),
  ];

  const milestones = filterAndSortEntries(entries, '', 'all', 'date', 'desc', { milestonesOnly: true });
  assert.deepEqual(
    milestones.map((e) => e.date),
    ['2026-12-10', '2026-12-08']
  );

  const focusTag = filterAndSortEntries(entries, '', 'all', 'date', 'desc', { selectedTag: 'FOCUS' });
  assert.deepEqual(
    focusTag.map((e) => e.date),
    ['2026-12-10', '2026-12-09']
  );

  const combined = filterAndSortEntries(entries, '', 'all', 'date', 'desc', {
    milestonesOnly: true,
    selectedTag: 'focus',
  });
  assert.deepEqual(
    combined.map((e) => e.date),
    ['2026-12-10']
  );
});

test('extractArchiveTags counts unique tags case-insensitively and sorts by frequency', () => {
  const entries = [
    makeEntry({ date: '2026-12-10', tags: ['focus', 'calm', 'Focus'] }),
    makeEntry({ date: '2026-12-09', tags: ['Focus', 'reading'] }),
    makeEntry({ date: '2026-12-08', tags: ['calm'] }),
  ];
  const tags = extractArchiveTags(entries);
  assert.deepEqual(tags, [
    { tag: 'calm', count: 2 },
    { tag: 'focus', count: 2 },
    { tag: 'reading', count: 1 },
  ]);
});

test('estimateReadingMinutes returns at least 1 minute and scales cleanly for longer reflections', () => {
  const shortEntry = makeEntry({ body: 'Brief morning reflection.' });
  assert.equal(estimateReadingMinutes(shortEntry), 1);

  const longBody = Array.from({ length: 450 }, () => 'word').join(' ');
  const longEntry = makeEntry({ body: longBody });
  assert.equal(estimateReadingMinutes(longEntry), 3);
});

test('filterAndSortEntries personalOnly excludes starter samples and composes with other filters', () => {
  const entries = [
    makeEntry({ date: '2026-12-10', title: 'My morning page', isSample: false, isMilestone: true, tags: ['focus'] }),
    makeEntry({ date: '2026-12-09', title: 'Sample starter day', isSample: true, isMilestone: true, tags: ['focus'] }),
    makeEntry({ date: '2026-12-08', title: 'My quiet evening', isSample: undefined, isMilestone: false, tags: ['calm'] }),
  ];

  assert.equal(countPersonalEntries(entries), 2);

  const personal = filterAndSortEntries(entries, '', 'all', 'date', 'desc', { personalOnly: true });
  assert.deepEqual(
    personal.map((e) => e.date),
    ['2026-12-10', '2026-12-08']
  );

  const personalMilestones = filterAndSortEntries(entries, 'morning', 'all', 'date', 'desc', {
    personalOnly: true,
    milestonesOnly: true,
    selectedTag: 'focus',
  });
  assert.deepEqual(
    personalMilestones.map((e) => e.date),
    ['2026-12-10']
  );
});

test('Leather-Bound Journal theme is registered in THEMES and recognized by isThemeId', () => {
  assert.equal(isThemeId('leather-journal'), true);
  assert.equal(isThemeId('nonexistent-theme'), false);
  const leather = THEMES.find((t) => t.id === 'leather-journal');
  assert.ok(leather);
  assert.equal(leather.name, 'Leather-Bound Journal');
  assert.equal(leather.isDark, false);
});

test('Fountain ink nib selector exposes fine, medium, and broad stroke weights cleanly', () => {
  assert.equal(DEFAULT_INK_NIB, 'medium');
  assert.deepEqual(
    INK_NIBS.map((n) => n.id),
    ['fine', 'medium', 'broad']
  );
  assert.equal(isInkNibWeight('fine'), true);
  assert.equal(isInkNibWeight('medium'), true);
  assert.equal(isInkNibWeight('broad'), true);
  assert.equal(isInkNibWeight('extra-bold'), false);
  assert.ok(INK_NIBS[0].strokePx < INK_NIBS[1].strokePx);
  assert.ok(INK_NIBS[1].strokePx < INK_NIBS[2].strokePx);
});

test('Paper aging intensity clamps safely, maps labels, and scales grain and vignette monotonically', () => {
  assert.equal(DEFAULT_PAPER_AGING, 45);
  assert.equal(clampPaperAging(-20), 0);
  assert.equal(clampPaperAging(140), 100);
  assert.equal(clampPaperAging(44.6), 45);
  assert.equal(clampPaperAging('not-a-number'), DEFAULT_PAPER_AGING);

  assert.equal(getPaperAgingLabel(0), 'Fresh cotton');
  assert.equal(getPaperAgingLabel(20), 'Lightly pressed');
  assert.equal(getPaperAgingLabel(45), 'Archival ivory');
  assert.equal(getPaperAgingLabel(75), 'Aged parchment');
  assert.equal(getPaperAgingLabel(100), 'Heirloom patina');

  const fresh = computePaperAgingTokens(0);
  const archival = computePaperAgingTokens(45);
  const heirloom = computePaperAgingTokens(100);

  assert.equal(fresh.grainOpacity, 0);
  assert.equal(fresh.vignetteAlpha, 0);
  assert.equal(fresh.warmthTintAlpha, 0);
  assert.equal(fresh.edgeWarmthAlpha, 0);

  assert.ok(fresh.grainOpacity < archival.grainOpacity && archival.grainOpacity < heirloom.grainOpacity);
  assert.ok(fresh.vignetteAlpha < archival.vignetteAlpha && archival.vignetteAlpha < heirloom.vignetteAlpha);
  assert.ok(fresh.warmthTintAlpha < archival.warmthTintAlpha && archival.warmthTintAlpha < heirloom.warmthTintAlpha);
  assert.ok(fresh.edgeWarmthAlpha < archival.edgeWarmthAlpha && archival.edgeWarmthAlpha < heirloom.edgeWarmthAlpha);
});

test('Leather binding finishes expose cognac, racing-green, and espresso with valid guards', () => {
  assert.equal(DEFAULT_LEATHER_FINISH, 'cognac');
  assert.deepEqual(
    LEATHER_FINISHES.map((f) => f.id),
    ['cognac', 'racing-green', 'espresso']
  );
  assert.equal(isLeatherFinish('cognac'), true);
  assert.equal(isLeatherFinish('racing-green'), true);
  assert.equal(isLeatherFinish('espresso'), true);
  assert.equal(isLeatherFinish('neon-pink'), false);
});

test('Kyoto Mist theme is registered cleanly in THEMES and accepted by isThemeId', () => {
  const kyoto = THEMES.find((t) => t.id === 'kyoto-mist');
  assert.ok(kyoto, 'Kyoto Mist should exist in THEMES');
  assert.equal(kyoto?.name, 'Kyoto Mist');
  assert.equal(kyoto?.isDark, false);
  assert.equal(isThemeId('kyoto-mist'), true);
});

test('pickRandomMemory prioritizes personal entries and avoids repeating excludeDate', () => {
  const sampleEntry = makeEntry({
    date: '2026-12-01',
    title: 'Sample',
    body: 'Sample body',
    isSample: true,
  });
  const personalA = makeEntry({
    date: '2026-12-05',
    title: 'Morning hike',
    body: 'Fresh cedar air',
    isSample: false,
  });
  const personalB = makeEntry({
    date: '2026-12-06',
    title: 'Evening tea',
    body: 'Calm dusk reading',
    isSample: false,
  });

  const firstPick = pickRandomMemory([sampleEntry, personalA, personalB], undefined, () => 0);
  assert.equal(firstPick?.date, '2026-12-05');

  const secondPick = pickRandomMemory([sampleEntry, personalA, personalB], '2026-12-05', () => 0);
  assert.equal(secondPick?.date, '2026-12-06');
});

test('computePersonalInsights calculates best weekday, habit mood lift, and sleep sweet spot', () => {
  const dataset: JournalEntry[] = [
    // Sunday (2026-12-06) mood 5, Reading done, 8.0h sleep
    makeEntry({ date: '2026-12-06', mood: 5, sleepHours: 8.0, completedHabits: ['Reading'], isMilestone: true }),
    // Sunday (2026-11-29) mood 5, Reading done, 8.5h sleep
    makeEntry({ date: '2026-11-29', mood: 5, sleepHours: 8.5, completedHabits: ['Reading'] }),
    // Monday (2026-12-07) mood 2, no Reading, 6.0h sleep
    makeEntry({ date: '2026-12-07', mood: 2, sleepHours: 6.0, completedHabits: [] }),
    // Tuesday (2026-12-08) mood 3, no Reading, 6.5h sleep
    makeEntry({ date: '2026-12-08', mood: 3, sleepHours: 6.5, completedHabits: [] }),
  ];

  const insights = computePersonalInsights(dataset, ['Reading', 'Movement']);
  assert.equal(insights.usingSamples, false);
  assert.equal(insights.bestWeekday?.label, 'Sunday');
  assert.equal(insights.bestWeekday?.avgMood, 5);
  assert.equal(insights.topMoodHabit?.habit, 'Reading');
  assert.equal(insights.topMoodHabit?.lift, 2.5);
  assert.equal(insights.sleepComparison?.restedAvgMood, 5);
  assert.equal(insights.sleepComparison?.shortAvgMood, 2.5);
  assert.equal(insights.sleepComparison?.lift, 2.5);
  assert.equal(insights.milestoneCount, 1);
});





