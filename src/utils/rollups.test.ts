import test from 'node:test';
import assert from 'node:assert/strict';
import type { JournalEntry } from '../types/journal';
import {
  appendCompletedTasksToReflection,
  computeGroupedTrendPoints,
  computePeriodRollup,
  computeSubtaskSummary,
  computeTaskSummary,
  createCarriedTaskCopies,
  cycleTaskPriority,
  deriveDailyPulse,
  filterTasksForDesk,
  findCarryOverTasks,
  getWeekStartIso,
  hasMeaningfulEntryContent,
  sanitizeDailyTasks,
  sanitizeIntradayLogs,
  sanitizeTaskSubtasks,
  serializeEntryForAutosave,
  sortTasksForDesk,
} from './rollups';

function makeEntry(overrides: Partial<JournalEntry> = {}): JournalEntry {
  return {
    date: '2026-12-10',
    title: 'Workday log',
    body: 'Focused afternoon sprint.',
    highlight: 'Wrapped release notes.',
    prompt: '',
    mood: 4,
    energy: 3,
    sleepHours: 7.5,
    completedHabits: ['Deep Work', 'Hydration'],
    tags: ['work'],
    logs: [],
    tasks: [],
    isMilestone: false,
    ...overrides,
  };
}

test('deriveDailyPulse averages intraday mood and energy and falls back cleanly without logs', () => {
  const empty = deriveDailyPulse([], 4, 2);
  assert.equal(empty.isDerivedFromLogs, false);
  assert.equal(empty.moodAvg, 4);
  assert.equal(empty.energyAvg, 2);
  assert.equal(empty.moodInt, 4);
  assert.equal(empty.energyInt, 2);

  const derived = deriveDailyPulse(
    [
      { id: 'l1', time: '09:15', note: 'Morning kickoff', mood: 5, energy: 5 },
      { id: 'l2', time: '14:30', note: 'Post-lunch dip', mood: 2, energy: 2 },
      { id: 'l3', time: '17:45', note: 'Wrapped PR', mood: 4, energy: 3 },
    ],
    1,
    1
  );
  assert.equal(derived.isDerivedFromLogs, true);
  assert.equal(derived.logCount, 3);
  assert.equal(derived.moodAvg, 3.7);
  assert.equal(derived.energyAvg, 3.3);
  assert.equal(derived.moodInt, 4);
  assert.equal(derived.energyInt, 3);
});

test('sanitizeIntradayLogs sorts chronologically, clamps ratings, and drops blank notes', () => {
  const sanitized = sanitizeIntradayLogs([
    { id: 'b', time: '16:40', note: 'Wrap up', mood: 9, energy: 0 },
    { id: 'a', time: '08:30', note: 'Standup', mood: 4, energy: 4 },
    { id: 'empty', time: '10:00', note: '   ', mood: 3, energy: 3 },
    { id: 'bad-time', time: '99:99', note: 'Fallback time', mood: 3, energy: 5 },
  ]);
  assert.equal(sanitized.length, 3);
  assert.equal(sanitized[0].time, '08:30');
  assert.equal(sanitized[1].time, '09:00'); // invalid time normalized
  assert.equal(sanitized[2].time, '16:40');
  assert.equal(sanitized[2].mood, 5);
  assert.equal(sanitized[2].energy, 1);
});

test('sanitizeDailyTasks preserves valid priority, category, carriedFromDate and filters blank tasks', () => {
  const tasks = sanitizeDailyTasks([
    {
      id: 't1',
      text: '  Review PR #42  ',
      done: false,
      priority: 'high',
      category: '  Focus  ',
      carriedFromDate: '2026-12-09',
    },
    { id: 't2', text: '', done: true },
    {
      id: 't3',
      text: 'Ship docs',
      done: true,
      priority: 'urgent' as unknown as 'high',
      category: 'A'.repeat(40),
      carriedFromDate: 'invalid',
    },
  ]);
  assert.equal(tasks.length, 2);
  assert.equal(tasks[0].text, 'Review PR #42');
  assert.equal(tasks[0].priority, 'high');
  assert.equal(tasks[0].category, 'Focus');
  assert.equal(tasks[0].carriedFromDate, '2026-12-09');
  assert.equal(tasks[1].priority, undefined);
  assert.equal(tasks[1].category?.length, 24);
  assert.equal(tasks[1].carriedFromDate, undefined);
});

test('sortTasksForDesk and filterTasksForDesk prioritize open high-priority tasks and preserve carry-over metadata', () => {
  const tasks = [
    { id: 't1', text: 'Done high', done: true, priority: 'high' as const, category: 'Work' },
    { id: 't2', text: 'Open low', done: false, priority: 'low' as const, category: 'Admin' },
    { id: 't3', text: 'Open high', done: false, priority: 'high' as const, category: 'Focus' },
    { id: 't4', text: 'Open default', done: false },
  ];

  const sorted = sortTasksForDesk(tasks);
  assert.deepEqual(
    sorted.map((t) => t.id),
    ['t3', 't4', 't2', 't1']
  );

  const openFocus = filterTasksForDesk(tasks, 'open', 'Focus');
  assert.deepEqual(
    openFocus.map((t) => t.id),
    ['t3']
  );

  assert.equal(cycleTaskPriority('high'), 'medium');
  assert.equal(cycleTaskPriority('medium'), 'low');
  assert.equal(cycleTaskPriority('low'), 'high');

  const carried = createCarriedTaskCopies([tasks[2]], '2026-12-10', 0);
  assert.equal(carried[0].priority, 'high');
  assert.equal(carried[0].category, 'Focus');
  assert.equal(carried[0].carriedFromDate, '2026-12-10');
});

test('autosave helpers detect meaningful content (including check-in edits) and produce stable fingerprints', () => {
  const empty = makeEntry({
    title: '  ',
    body: '',
    highlight: '',
    mood: 4,
    energy: 4,
    sleepHours: 7.5,
    completedHabits: [],
    tags: [],
    logs: [],
    tasks: [],
  });
  assert.equal(hasMeaningfulEntryContent(empty), false);

  // Adjusting sleep, mood, energy, or tags on an otherwise blank day should persist cleanly
  assert.equal(hasMeaningfulEntryContent({ ...empty, sleepHours: 5.0 }), true);
  assert.equal(hasMeaningfulEntryContent({ ...empty, mood: 2 }), true);
  assert.equal(hasMeaningfulEntryContent({ ...empty, energy: 5 }), true);
  assert.equal(hasMeaningfulEntryContent({ ...empty, tags: ['deep-work'] }), true);

  const withTask = makeEntry({
    ...empty,
    tasks: [{ id: 't1', text: 'Draft brief', done: false, priority: 'high', category: 'Work' }],
  });
  assert.equal(hasMeaningfulEntryContent(withTask), true);
  assert.notEqual(serializeEntryForAutosave(empty), serializeEntryForAutosave(withTask));
  assert.equal(
    serializeEntryForAutosave({ ...withTask, title: '  Draft  ' }),
    serializeEntryForAutosave({ ...withTask, title: 'Draft' })
  );
});

test('findCarryOverTasks locates most recent prior day with unfinished tasks and deduplicates existing', () => {
  const entries: JournalEntry[] = [
    makeEntry({
      date: '2026-12-10',
      tasks: [
        { id: 't1', text: 'Draft roadmap', done: true },
        { id: 't2', text: 'Review design specs', done: false },
        { id: 't3', text: 'Send client invoice', done: false },
      ],
    }),
    makeEntry({
      date: '2026-12-09',
      tasks: [{ id: 't0', text: 'Older task', done: false }],
    }),
  ];

  const candidate = findCarryOverTasks(entries, '2026-12-11', [
    { id: 'today-1', text: 'review design specs', done: false },
  ]);
  assert.ok(candidate);
  assert.equal(candidate.sourceDate, '2026-12-10');
  assert.equal(candidate.tasks.length, 1);
  assert.equal(candidate.tasks[0].text, 'Send client invoice');

  const copies = createCarriedTaskCopies(candidate.tasks, candidate.sourceDate, 1);
  assert.equal(copies.length, 1);
  assert.equal(copies[0].done, false);
  assert.equal(copies[0].carriedFromDate, '2026-12-10');
});

test('computeTaskSummary calculates counts and completion percentage', () => {
  assert.deepEqual(computeTaskSummary([]), { total: 0, completed: 0, remaining: 0, rate: null });
  assert.deepEqual(
    computeTaskSummary([
      { id: '1', text: 'A', done: true },
      { id: '2', text: 'B', done: true },
      { id: '3', text: 'C', done: false },
    ]),
    { total: 3, completed: 2, remaining: 1, rate: 67 }
  );
});

test('computePeriodRollup rolls up Day, Week, Month, and All-Time accurately with intraday weighting', () => {
  const today = '2026-12-11';
  const habits = ['Deep Work', 'Hydration'];
  const entries: JournalEntry[] = [
    makeEntry({
      date: '2026-12-11',
      mood: 4,
      energy: 4,
      sleepHours: 8,
      completedHabits: ['Deep Work', 'Hydration'],
      logs: [
        { id: 'l1', time: '09:00', note: 'Morning start', mood: 5, energy: 5 },
        { id: 'l2', time: '15:00', note: 'Afternoon check', mood: 3, energy: 3 },
      ],
      tasks: [
        { id: 't1', text: 'Ship feature', done: true },
        { id: 't2', text: 'Write tests', done: false },
      ],
    }),
    makeEntry({
      date: '2026-12-08',
      mood: 2,
      energy: 2,
      sleepHours: 6,
      completedHabits: ['Deep Work'],
      logs: [],
      tasks: [{ id: 't3', text: 'Audit rules', done: true }],
    }),
    makeEntry({
      date: '2026-11-20',
      mood: 5,
      energy: 5,
      sleepHours: 8,
      completedHabits: ['Deep Work', 'Hydration'],
      logs: [],
      tasks: [{ id: 't4', text: 'Plan Q4', done: true }],
    }),
  ];

  const day = computePeriodRollup(entries, habits, 'day', today, today);
  assert.equal(day.daysLogged, 1);
  assert.equal(day.totalLogs, 2);
  assert.equal(day.tasksCompleted, 1);
  assert.equal(day.tasksTotal, 2);
  assert.equal(day.taskRate, 50);
  assert.equal(day.avgMood, 4.0);
  assert.equal(day.avgEnergy, 4.0);
  assert.equal(day.habitRate, 100);

  const week = computePeriodRollup(entries, habits, 'week', today, today);
  assert.equal(week.daysLogged, 2);
  assert.equal(week.totalLogs, 2);
  assert.equal(week.tasksCompleted, 2);
  assert.equal(week.tasksTotal, 3);
  assert.equal(week.taskRate, 67);
  // 2 intraday pulses (5, 3) + 1 day pulse (2) => 10/3 = 3.3
  assert.equal(week.avgMood, 3.3);
  assert.equal(week.avgSleep, 7.0);
  assert.equal(week.habitRate, 75);

  const month = computePeriodRollup(entries, habits, 'month', today, today);
  assert.equal(month.daysLogged, 3);
  assert.equal(month.tasksCompleted, 3);
  assert.equal(month.tasksTotal, 4);
  assert.equal(month.taskRate, 75);
});

test('computeGroupedTrendPoints supports intraday day view, ISO week buckets, and monthly rollups', () => {
  assert.equal(getWeekStartIso('2026-12-11'), '2026-12-07'); // Friday -> Monday

  const entries: JournalEntry[] = [
    makeEntry({
      date: '2026-11-28',
      mood: 3,
      energy: 3,
      tasks: [{ id: 't0', text: 'Nov task', done: true }],
    }),
    makeEntry({
      date: '2026-12-08',
      mood: 4,
      energy: 4,
      tasks: [{ id: 't1', text: 'Tue task', done: true }],
    }),
    makeEntry({
      date: '2026-12-11',
      mood: 4,
      energy: 3,
      logs: [
        { id: 'l1', time: '09:00', note: 'Morning focus', mood: 5, energy: 4 },
        { id: 'l2', time: '16:30', note: 'Wrap up', mood: 3, energy: 2 },
      ],
      tasks: [
        { id: 't2', text: 'Fri task 1', done: true },
        { id: 't3', text: 'Fri task 2', done: false },
      ],
    }),
  ];

  const dayIntraday = computeGroupedTrendPoints(entries, 'day', '2026-12-11');
  assert.equal(dayIntraday.mode, 'intraday');
  assert.equal(dayIntraday.points.length, 2);
  assert.equal(dayIntraday.points[0].label, '09:00');
  assert.equal(dayIntraday.points[1].mood, 3);

  const weekly = computeGroupedTrendPoints(entries, 'week', '2026-12-11');
  assert.equal(weekly.mode, 'weekly');
  assert.equal(weekly.points.length, 2);
  assert.equal(weekly.points[1].daysCount, 2);
  assert.equal(weekly.points[1].tasksCompleted, 2);
  assert.equal(weekly.points[1].tasksTotal, 3);

  const monthly = computeGroupedTrendPoints(entries, 'month', '2026-12-11');
  assert.equal(monthly.mode, 'monthly');
  assert.equal(monthly.points.length, 2);
  assert.equal(monthly.points[0].key, '2026-11');
  assert.equal(monthly.points[1].key, '2026-12');
});

test('appendCompletedTasksToReflection appends only done tasks not already in prose', () => {
  const tasks = [
    { id: 't1', text: 'Ship Q4 report', done: true },
    { id: 't2', text: 'Call design lead', done: false },
    { id: 't3', text: 'Review metrics', done: true },
  ];
  const first = appendCompletedTasksToReflection('Strong morning flow.', tasks);
  assert.equal(first, 'Strong morning flow.\n\n✓ Ship Q4 report\n✓ Review metrics');
  // Re-running does not duplicate already-inserted tasks
  const second = appendCompletedTasksToReflection(first, tasks);
  assert.equal(second, first);
});

test('sanitizeDailyTasks, computeSubtaskSummary, and carry-over preserve subtasks and markdown notes safely', () => {
  const rawSubtasks = Array.from({ length: 18 }, (_, i) => ({
    id: `sub-${i + 1}`,
    text: i === 0 ? '  Draft checklist  ' : `Step ${i + 1}`,
    done: i < 2,
  }));
  const sanitizedSubs = sanitizeTaskSubtasks(rawSubtasks);
  assert.equal(sanitizedSubs.length, 15);
  assert.equal(sanitizedSubs[0].text, 'Draft checklist');
  assert.deepEqual(computeSubtaskSummary(sanitizedSubs.slice(0, 4)), {
    total: 4,
    completed: 2,
    remaining: 2,
    rate: 50,
  });

  const tasks = sanitizeDailyTasks([
    {
      id: 't1',
      text: 'Prepare deck',
      done: false,
      priority: 'high',
      category: 'Work',
      subtasks: [
        { id: 's1', text: 'Slide 1', done: true },
        { id: 's2', text: '   ', done: false },
        { id: 's3', text: 'Slide 2', done: false },
      ],
      notes: '## Notes\n\n- Keep **tight**',
    },
    {
      id: 't2',
      text: 'Blank notes task',
      done: false,
      notes: '   \n  ',
    },
  ]);

  assert.equal(tasks[0].subtasks?.length, 2);
  assert.equal(tasks[0].notes, '## Notes\n\n- Keep **tight**');
  assert.equal(tasks[1].notes, undefined);

  const carried = createCarriedTaskCopies([tasks[0]], '2026-12-11', 0);
  assert.equal(carried[0].subtasks?.length, 2);
  assert.equal(carried[0].subtasks?.[0].done, true);
  assert.notEqual(carried[0].subtasks?.[0].id, 's1');
  assert.equal(carried[0].notes, '## Notes\n\n- Keep **tight**');
});

