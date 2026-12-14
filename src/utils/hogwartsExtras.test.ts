import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import type { JournalEntry } from '../types/journal';
import { computeHouseCupStandings, HOUSE_POINTS_WEIGHTS } from './hogwarts';
import {
  buildDailyProphetEdition,
  buildPensieveStrands,
  computeCeremonyWand,
  formatTimerClock,
  getEffectiveWandProfile,
  getHouseWaxColors,
  WAND_CORES,
  WAND_WOODS,
  type WaxSealMap,
} from './hogwartsExtras';
import { HOGWARTS_AMBIENCE_OPTIONS, getHogwartsAmbienceDef } from './ambientAudio';

function makeEntry(overrides: Partial<JournalEntry> = {}): JournalEntry {
  return {
    date: '2026-05-10',
    title: 'Focused afternoon in the library',
    body: 'Completed deep work chapters and walked by the lake.',
    highlight: 'Finished the milestone draft before sunset.',
    prompt: '',
    mood: 4,
    energy: 4,
    sleepHours: 7.5,
    completedHabits: ['Deep Work', 'Read 20m'],
    tags: ['study'],
    logs: [],
    tasks: [
      { id: 't1', text: 'Draft notes', done: true },
      { id: 't2', text: 'Review metrics', done: false },
    ],
    isMilestone: false,
    ...overrides,
  };
}

describe('Hogwarts Extras: Ollivanders Custom Wand Studio', () => {
  it('produces deterministic custom wands from ceremony answers', () => {
    const first = computeCeremonyWand(
      { temperament: 'analytical', craft: 'vial', hour: 'midnight' },
      'ravenclaw'
    );
    const second = computeCeremonyWand(
      { temperament: 'analytical', craft: 'vial', hour: 'midnight' },
      'ravenclaw'
    );
    assert.deepEqual(first, second);
    assert.equal(first.woodId, 'walnut');
    assert.equal(first.coreId, 'thestral');
    assert.equal(first.length, '13½″');
    assert.equal(first.sparkHex, '#C8E6FF');
  });

  it('merges custom wand overrides cleanly and falls back to House default when null', () => {
    const houseDefault = getEffectiveWandProfile('slytherin', null);
    assert.equal(houseDefault.isCustom, false);
    assert.equal(houseDefault.house, 'slytherin');

    const custom = getEffectiveWandProfile('slytherin', {
      woodId: WAND_WOODS[4].id, // elder
      coreId: WAND_CORES[0].id, // phoenix
      length: '12¾″',
      flexibility: 'Swishy',
      sparkHex: '#78AEFF',
    });
    assert.equal(custom.isCustom, true);
    assert.equal(custom.wood, 'Elder');
    assert.equal(custom.core, 'Phoenix Feather');
    assert.equal(custom.length, '12¾″');
    assert.equal(custom.flexibility, 'Swishy');
    assert.equal(custom.tipGlowHex, '#78AEFF');
  });
});

describe('Hogwarts Extras: Time-Turner & House Wax Seals', () => {
  it('formats timer clock cleanly across edge values', () => {
    assert.equal(formatTimerClock(1500), '25:00');
    assert.equal(formatTimerClock(65), '01:05');
    assert.equal(formatTimerClock(0), '00:00');
    assert.equal(formatTimerClock(-10), '00:00');
  });

  it('returns distinct wax seal palettes for all four houses', () => {
    const houses = ['gryffindor', 'slytherin', 'ravenclaw', 'hufflepuff'] as const;
    const initials = new Set(houses.map((h) => getHouseWaxColors(h).initial));
    assert.equal(initials.size, 4);
    assert.equal(getHouseWaxColors('gryffindor').initial, 'G');
    assert.equal(getHouseWaxColors('hufflepuff').initial, 'H');
  });

  it('awards +25 pts per focus sprint and +10 pts per wax seal in House Cup standings', () => {
    const entries = [makeEntry({ date: '2026-05-10' })];
    const base = computeHouseCupStandings(entries, ['Deep Work'], '2026-05-10', 'gryffindor');
    const boosted = computeHouseCupStandings(entries, ['Deep Work'], '2026-05-10', 'gryffindor', {
      focusSessionsCount: 2,
      waxSealsCount: 3,
    });

    assert.equal(boosted.breakdown.focusSessionsCount, 2);
    assert.equal(boosted.breakdown.focusPoints, 2 * HOUSE_POINTS_WEIGHTS.FOCUS_SPRINT);
    assert.equal(boosted.breakdown.waxSealsCount, 3);
    assert.equal(boosted.breakdown.waxSealsPoints, 3 * HOUSE_POINTS_WEIGHTS.WAX_SEAL);
    assert.equal(
      boosted.breakdown.totalPoints - base.breakdown.totalPoints,
      2 * 25 + 3 * 10
    );
  });
});

describe('Hogwarts Extras: The Pensieve & Daily Prophet', () => {
  it('arranges Pensieve strands within circular basin bounds and prioritizes milestones & seals', () => {
    const entries = [
      makeEntry({ date: '2026-05-01', title: 'Ordinary day', highlight: '', mood: 3 }),
      makeEntry({ date: '2026-05-02', title: 'Milestone breakthrough', isMilestone: true, mood: 5 }),
      makeEntry({ date: '2026-05-03', title: 'Sealed evening', mood: 4 }),
    ];
    const seals: WaxSealMap = {
      '2026-05-03': { date: '2026-05-03', house: 'ravenclaw', sealedAtMs: 123456 },
    };

    const strands = buildPensieveStrands(entries, seals);
    assert.equal(strands.length, 3);
    // Milestone should rank #1
    assert.equal(strands[0].entry.date, '2026-05-02');
    assert.equal(strands[0].luminosity, 3);
    // Sealed day should rank #2
    assert.equal(strands[1].entry.date, '2026-05-03');
    assert.equal(strands[1].isSealed, true);
    // All coordinates strictly inside the circular basin (10..90%)
    for (const s of strands) {
      assert.ok(s.xPct >= 10 && s.xPct <= 90, `xPct out of bounds: ${s.xPct}`);
      assert.ok(s.yPct >= 10 && s.yPct <= 90, `yPct out of bounds: ${s.yPct}`);
    }
  });

  it('builds Weekly and Monthly Daily Prophet broadsheet editions from real entries', () => {
    const entries = [
      makeEntry({ date: '2026-05-10', mood: 5, energy: 5, isMilestone: true }),
      makeEntry({ date: '2026-05-09', mood: 4, energy: 4 }),
      makeEntry({ date: '2026-04-20', mood: 3, energy: 3 }),
    ];
    const seals: WaxSealMap = {
      '2026-05-10': { date: '2026-05-10', house: 'gryffindor', sealedAtMs: 1 },
    };
    const cup = computeHouseCupStandings(entries, ['Deep Work', 'Read 20m'], '2026-05-10', 'gryffindor', {
      focusSessionsCount: 1,
      waxSealsCount: 1,
    });

    const weekly = buildDailyProphetEdition({
      entries,
      habits: ['Deep Work', 'Read 20m'],
      todayIso: '2026-05-10',
      house: 'gryffindor',
      houseCupSummary: cup,
      period: 'week',
      waxSeals: seals,
      focusSessionsCount: 1,
    });

    const monthly = buildDailyProphetEdition({
      entries,
      habits: ['Deep Work', 'Read 20m'],
      todayIso: '2026-05-10',
      house: 'gryffindor',
      houseCupSummary: cup,
      period: 'month',
      waxSeals: seals,
      focusSessionsCount: 1,
    });

    assert.equal(weekly.metrics.daysLogged, 2);
    assert.equal(monthly.metrics.daysLogged, 3);
    assert.equal(weekly.bestEnergyDay?.date, '2026-05-10');
    assert.equal(weekly.metrics.sealedCount, 1);
    assert.equal(weekly.metrics.focusSessions, 1);
    assert.ok(weekly.headline.length > 10);
    assert.ok(weekly.owlPostBriefs.length >= 2);
  });

  it('defines all four Hogwarts common room ambient soundscapes', () => {
    assert.equal(HOGWARTS_AMBIENCE_OPTIONS.length, 4);
    assert.equal(getHogwartsAmbienceDef('slytherin').roomName, 'Black Lake Dungeons');
    assert.equal(getHogwartsAmbienceDef('ravenclaw').roomName, 'Ravenclaw Tower');
  });
});
