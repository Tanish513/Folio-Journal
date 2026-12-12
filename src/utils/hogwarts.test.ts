import test from 'node:test';
import assert from 'node:assert/strict';
import type { JournalEntry } from '../types/journal';
import {
  computeHouseCupStandings,
  computeSortedHouse,
  getWizardingEpigraphForDate,
  HOGWARTS_HOUSES,
  HOUSE_POINTS_WEIGHTS,
  WIZARDING_EPIGRAPHS,
} from './hogwarts';

function makeEntry(overrides: Partial<JournalEntry>): JournalEntry {
  return {
    date: '2026-04-10',
    title: 'Study in the library',
    body: 'Quiet evening by candlelight.',
    highlight: 'Finished transfiguration essay',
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

test('HOGWARTS_HOUSES defines all four houses with unique IDs and gems', () => {
  assert.equal(HOGWARTS_HOUSES.length, 4);
  const ids = new Set(HOGWARTS_HOUSES.map((h) => h.id));
  assert.deepEqual(ids, new Set(['gryffindor', 'slytherin', 'ravenclaw', 'hufflepuff']));
});

test('computeSortedHouse returns majority house and breaks ties deterministically by last answer', () => {
  assert.equal(
    computeSortedHouse({ q1: 'ravenclaw', q2: 'ravenclaw', q3: 'gryffindor' }),
    'ravenclaw'
  );
  assert.equal(
    computeSortedHouse({ q1: 'slytherin', q2: 'hufflepuff', q3: 'slytherin' }),
    'slytherin'
  );
  // 3-way tie: last question answer wins
  assert.equal(
    computeSortedHouse({ q1: 'gryffindor', q2: 'ravenclaw', q3: 'hufflepuff' }),
    'hufflepuff'
  );
  // Empty answers fallback cleanly
  assert.equal(computeSortedHouse({}), 'gryffindor');
});

test('computeHouseCupStandings totals real points from entries, tasks, habits, logs, milestones, and streak', () => {
  const habits = ['Read 20m', 'Walk'];
  const entries: JournalEntry[] = [
    makeEntry({
      date: '2026-04-10',
      completedHabits: ['Read 20m', 'Walk'],
      isMilestone: true,
      logs: [
        { id: 'l1', time: '09:00', note: 'Morning review', mood: 4, energy: 4 },
        { id: 'l2', time: '14:30', note: 'Deep focus', mood: 5, energy: 4 },
      ],
      tasks: [
        { id: 't1', text: 'Ship chapter draft', done: true },
        { id: 't2', text: 'Review notes', done: false },
        { id: 't3', text: 'Organize desk', done: true },
      ],
    }),
    makeEntry({
      date: '2026-04-09',
      completedHabits: ['Read 20m'],
      isMilestone: false,
      tasks: [{ id: 't4', text: 'Send owl post', done: true }],
    }),
  ];

  const summary = computeHouseCupStandings(entries, habits, '2026-04-10', 'ravenclaw');

  // 2 entries * 15 = 30
  // 3 completed tasks * 10 = 30
  // 3 completed habits * 5 = 15
  // 2 intraday logs * 5 = 10
  // 1 milestone * 20 = 20
  // 2-day streak * 15 = 30
  // Total = 135
  const expectedTotal =
    2 * HOUSE_POINTS_WEIGHTS.ENTRY_LOGGED +
    3 * HOUSE_POINTS_WEIGHTS.TASK_COMPLETED +
    3 * HOUSE_POINTS_WEIGHTS.HABIT_COMPLETED +
    2 * HOUSE_POINTS_WEIGHTS.INTRADAY_LOG +
    1 * HOUSE_POINTS_WEIGHTS.MILESTONE_PIN +
    2 * HOUSE_POINTS_WEIGHTS.STREAK_DAY;

  assert.equal(summary.breakdown.totalPoints, expectedTotal);
  assert.equal(summary.breakdown.tasksDoneCount, 3);
  assert.equal(summary.breakdown.habitsDoneCount, 3);
  assert.equal(summary.breakdown.logsCount, 2);
  assert.equal(summary.breakdown.milestonesCount, 1);
  assert.equal(summary.breakdown.streakDays, 2);
  assert.equal(summary.userHouse.id, 'ravenclaw');
  assert.equal(summary.rank.title, 'First-Year');
  assert.equal(summary.standings.length, 4);
  assert.ok(summary.standings.every((s) => s.fillPercent >= 8 && s.fillPercent <= 100));
});

test('computeHouseCupStandings promotes user house to #1 and elevates Wizarding Rank when points exceed rivals', () => {
  const habits = ['Read', 'Move', 'Plan', 'Journal'];
  const entries: JournalEntry[] = Array.from({ length: 12 }, (_, idx) => {
    const day = String(12 - idx).padStart(2, '0');
    return makeEntry({
      date: `2026-04-${day}`,
      completedHabits: habits,
      isMilestone: idx % 3 === 0,
      logs: [{ id: `l-${idx}`, time: '10:00', note: 'Steady progress', mood: 5, energy: 4 }],
      tasks: [
        { id: `t1-${idx}`, text: 'Task A', done: true },
        { id: `t2-${idx}`, text: 'Task B', done: true },
      ],
    });
  });

  const summary = computeHouseCupStandings(entries, habits, '2026-04-12', 'slytherin');
  assert.equal(summary.userRankPosition, 1);
  assert.equal(summary.pointsToLead, 0);
  assert.equal(summary.standings[0].house.id, 'slytherin');
  assert.equal(summary.rank.title, 'Head Student');
});

test('getWizardingEpigraphForDate is deterministic per date and cycles cleanly with offset', () => {
  const q1 = getWizardingEpigraphForDate('2026-04-10', 0);
  const q1Again = getWizardingEpigraphForDate('2026-04-10', 0);
  const qNext = getWizardingEpigraphForDate('2026-04-10', 1);
  const qWrap = getWizardingEpigraphForDate('2026-04-10', WIZARDING_EPIGRAPHS.length);

  assert.deepEqual(q1, q1Again);
  assert.notEqual(q1.text, qNext.text);
  assert.deepEqual(q1, qWrap);
});
