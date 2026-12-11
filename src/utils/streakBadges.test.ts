import test from 'node:test';
import assert from 'node:assert/strict';
import type { JournalEntry } from '../types/journal';
import { shiftIsoDate } from './analytics';
import { computeStreakAchievements, getEmblemPalette, STREAK_BADGES } from './streakBadges';

function makeEntry(date: string): JournalEntry {
  return {
    date,
    title: `Entry ${date}`,
    body: 'Daily reflection text.',
    highlight: '',
    prompt: '',
    mood: 4,
    energy: 4,
    sleepHours: 7.5,
    completedHabits: ['Reading'],
    tags: [],
    isMilestone: false,
  };
}

function makeConsecutiveEntries(endIso: string, count: number): JournalEntry[] {
  const result: JournalEntry[] = [];
  for (let i = 0; i < count; i += 1) {
    result.push(makeEntry(shiftIsoDate(endIso, -i)));
  }
  return result;
}

test('computeStreakAchievements handles empty journal cleanly', () => {
  const summary = computeStreakAchievements([], '2026-12-11');
  assert.equal(summary.currentStreak, 0);
  assert.equal(summary.longestStreak, 0);
  assert.equal(summary.loggedToday, false);
  assert.equal(summary.unlockedCount, 0);
  assert.equal(summary.totalCount, STREAK_BADGES.length);
  assert.equal(summary.nextMilestone?.id, 'three-day-spark');
  assert.equal(summary.nextMilestone?.daysRemaining, 3);
});

test('computeStreakAchievements unlocks 3d, 7d, 14d with exact earned dates and yesterday grace', () => {
  // 14 consecutive days ending yesterday (2026-11-27 .. 2026-12-10)
  const entries = makeConsecutiveEntries('2026-12-10', 14);
  const summary = computeStreakAchievements(entries, '2026-12-11');

  assert.equal(summary.currentStreak, 14);
  assert.equal(summary.longestStreak, 14);
  assert.equal(summary.loggedToday, false);
  assert.equal(summary.unlockedCount, 3);

  const byId = new Map(summary.badges.map((b) => [b.id, b]));
  assert.equal(byId.get('three-day-spark')?.unlocked, true);
  assert.equal(byId.get('three-day-spark')?.earnedOn, '2026-11-29');
  assert.equal(byId.get('seven-day-cadence')?.unlocked, true);
  assert.equal(byId.get('seven-day-cadence')?.earnedOn, '2026-12-03');
  assert.equal(byId.get('fourteen-day-fortnight')?.unlocked, true);
  assert.equal(byId.get('fourteen-day-fortnight')?.earnedOn, '2026-12-10');

  assert.equal(summary.nextMilestone?.id, 'thirty-day-edition');
  assert.equal(summary.nextMilestone?.daysRemaining, 16);
});

test('computeStreakAchievements preserves historical unlocked badges when current streak is shorter', () => {
  const olderWeek = makeConsecutiveEntries('2026-11-10', 7);
  const recentThree = makeConsecutiveEntries('2026-12-11', 3);
  const summary = computeStreakAchievements([...olderWeek, ...recentThree], '2026-12-11');

  assert.equal(summary.currentStreak, 3);
  assert.equal(summary.longestStreak, 7);
  assert.equal(summary.loggedToday, true);
  assert.equal(summary.unlockedCount, 2);

  const spark = summary.badges.find((b) => b.id === 'three-day-spark');
  const week = summary.badges.find((b) => b.id === 'seven-day-cadence');
  assert.equal(spark?.activeInCurrent, true);
  assert.equal(week?.unlocked, true);
  assert.equal(week?.activeInCurrent, false);
  assert.equal(week?.earnedOn, '2026-11-10');
});

test('computeStreakAchievements unlocks all milestones at 100 consecutive days', () => {
  const entries = makeConsecutiveEntries('2026-12-11', 100);
  const summary = computeStreakAchievements(entries, '2026-12-11');

  assert.equal(summary.currentStreak, 100);
  assert.equal(summary.unlockedCount, STREAK_BADGES.length);
  assert.equal(summary.nextMilestone, null);
});

test('getEmblemPalette returns distinct theme-aware unlocked and soft-tinted locked palettes for all tiers', () => {
  const unlockedPairs = new Set<string>();
  for (const badge of STREAK_BADGES) {
    const unlocked = getEmblemPalette(badge.id, true);
    const locked = getEmblemPalette(badge.id, false);

    assert.ok(unlocked.primary.includes('var(--emblem-'));
    assert.ok(unlocked.accent.includes('var(--emblem-'));
    assert.ok(unlocked.tileFill.includes('color-mix'));
    assert.ok(locked.primary.includes('color-mix'));
    assert.ok(locked.tileFill.includes('var(--emblem-locked-tile-mix)'));
    assert.ok(unlocked.accentFillOpacity > locked.accentFillOpacity);
    unlockedPairs.add(`${unlocked.primary}|${unlocked.accent}`);
  }
  assert.equal(unlockedPairs.size, STREAK_BADGES.length);
});
