import type {
  HogwartsHouse,
  HogwartsHouseDefinition,
  JournalEntry,
} from '../types/journal';
import type { DailyQuote } from './dailyQuotes';
import { computeKpis } from './analytics';

export const HOGWARTS_HOUSES: HogwartsHouseDefinition[] = [
  {
    id: 'gryffindor',
    name: 'Gryffindor',
    founder: 'Godric Gryffindor',
    animal: 'Lion',
    motto: 'Where dwell the brave at heart',
    gemName: 'Rubies',
    commonRoom: 'Gryffindor Tower',
    bannerHex: '#7D1B21',
    metalHex: '#D4A13E',
    gemHex: '#C62828',
    gemGlowHex: '#EF5350',
    traits: 'Courage, nerve & chivalry',
  },
  {
    id: 'slytherin',
    name: 'Slytherin',
    founder: 'Salazar Slytherin',
    animal: 'Serpent',
    motto: 'Those cunning folk use any means',
    gemName: 'Emeralds',
    commonRoom: 'Black Lake Dungeons',
    bannerHex: '#144D36',
    metalHex: '#A7BAC4',
    gemHex: '#1B8A5A',
    gemGlowHex: '#4ED397',
    traits: 'Ambition, poise & resourcefulness',
  },
  {
    id: 'ravenclaw',
    name: 'Ravenclaw',
    founder: 'Rowena Ravenclaw',
    animal: 'Eagle',
    motto: 'Wit beyond measure is man’s greatest treasure',
    gemName: 'Sapphires',
    commonRoom: 'Ravenclaw Tower',
    bannerHex: '#1D3E73',
    metalHex: '#C78C4E',
    gemHex: '#2558B0',
    gemGlowHex: '#6395F2',
    traits: 'Wit, curiosity & quiet wisdom',
  },
  {
    id: 'hufflepuff',
    name: 'Hufflepuff',
    founder: 'Helga Hufflepuff',
    animal: 'Badger',
    motto: 'Just and loyal, unafraid of toil',
    gemName: 'Yellow Diamonds',
    commonRoom: 'Barrel Basement',
    bannerHex: '#282118',
    metalHex: '#E2B13C',
    gemHex: '#D49A1A',
    gemGlowHex: '#F3CA52',
    traits: 'Patience, loyalty & steady craft',
  },
];

export function getHogwartsHouseDef(house: HogwartsHouse): HogwartsHouseDefinition {
  return HOGWARTS_HOUSES.find((h) => h.id === house) ?? HOGWARTS_HOUSES[0];
}

export interface SortingQuizOption {
  id: string;
  label: string;
  house: HogwartsHouse;
}

export interface SortingQuizQuestion {
  id: string;
  prompt: string;
  options: SortingQuizOption[];
}

export const SORTING_QUIZ_QUESTIONS: SortingQuizQuestion[] = [
  {
    id: 'q1',
    prompt: 'When you open your journal at dawn, what calls to you first?',
    options: [
      { id: 'q1-g', label: 'A bold challenge I want to conquer today', house: 'gryffindor' },
      { id: 'q1-r', label: 'An intriguing question or idea to untangle', house: 'ravenclaw' },
      { id: 'q1-s', label: 'The strategic move that shifts my long-term path', house: 'slytherin' },
      { id: 'q1-h', label: 'The small rituals and people I want to care for', house: 'hufflepuff' },
    ],
  },
  {
    id: 'q2',
    prompt: 'Which quiet corner of the castle would you choose for evening reflection?',
    options: [
      { id: 'q2-r', label: 'The Astronomy Tower with star charts & ink', house: 'ravenclaw' },
      { id: 'q2-h', label: 'A sunlit corner of the Herbology greenhouses', house: 'hufflepuff' },
      { id: 'q2-g', label: 'By the crackling hearth in a high scarlet tower', house: 'gryffindor' },
      { id: 'q2-s', label: 'Beneath emerald-lit windows overlooking the Black Lake', house: 'slytherin' },
    ],
  },
  {
    id: 'q3',
    prompt: 'What gives you the deepest pride when reviewing a finished month?',
    options: [
      { id: 'q3-s', label: 'Seeing decisive milestones achieved ahead of schedule', house: 'slytherin' },
      { id: 'q3-h', label: 'Unbroken daily consistency through ordinary days', house: 'hufflepuff' },
      { id: 'q3-g', label: 'Moments I stepped outside my comfort zone', house: 'gryffindor' },
      { id: 'q3-r', label: 'Discovering a clear pattern in my mood, sleep & thought', house: 'ravenclaw' },
    ],
  },
];

const HOUSE_TIE_ORDER: HogwartsHouse[] = ['gryffindor', 'ravenclaw', 'hufflepuff', 'slytherin'];

/**
 * Computes the sorted Hogwarts House from Sorting Hat quiz answers.
 * Tie-breaks deterministically by the last selected answer if tied, otherwise by house order.
 */
export function computeSortedHouse(answers: Record<string, HogwartsHouse>): HogwartsHouse {
  const counts: Record<HogwartsHouse, number> = {
    gryffindor: 0,
    slytherin: 0,
    ravenclaw: 0,
    hufflepuff: 0,
  };

  let lastHouse: HogwartsHouse | null = null;
  for (const question of SORTING_QUIZ_QUESTIONS) {
    const picked = answers[question.id];
    if (picked && picked in counts) {
      counts[picked] += 1;
      lastHouse = picked;
    }
  }

  let bestScore = -1;
  let leaders: HogwartsHouse[] = [];
  for (const house of HOUSE_TIE_ORDER) {
    const score = counts[house];
    if (score > bestScore) {
      bestScore = score;
      leaders = [house];
    } else if (score === bestScore) {
      leaders.push(house);
    }
  }

  if (leaders.length === 1) return leaders[0];
  if (lastHouse && leaders.includes(lastHouse)) return lastHouse;
  return leaders[0] ?? 'gryffindor';
}

export interface WizardingRank {
  title: string;
  minPoints: number;
  nextPoints: number | null;
  description: string;
}

export const WIZARDING_RANKS: WizardingRank[] = [
  {
    title: 'First-Year',
    minPoints: 0,
    nextPoints: 150,
    description: 'Fresh quill and unrolled parchment in the Great Hall.',
  },
  {
    title: 'O.W.L. Scholar',
    minPoints: 150,
    nextPoints: 350,
    description: 'Consistent entries and disciplined daily study.',
  },
  {
    title: 'Prefect',
    minPoints: 350,
    nextPoints: 650,
    description: 'Trusted keeper of habits, tasks, and evening reflection.',
  },
  {
    title: 'Head Student',
    minPoints: 650,
    nextPoints: 1050,
    description: 'Leading your House hourglass with poise and momentum.',
  },
  {
    title: 'Order Archivist',
    minPoints: 1050,
    nextPoints: 1600,
    description: 'Master of the chronicle, memory, and daily craft.',
  },
  {
    title: 'Headmaster’s Laureate',
    minPoints: 1600,
    nextPoints: null,
    description: 'An enduring volume worthy of the Restricted Section.',
  },
];

export const HOUSE_POINTS_WEIGHTS = {
  ENTRY_LOGGED: 15,
  TASK_COMPLETED: 10,
  HABIT_COMPLETED: 5,
  INTRADAY_LOG: 5,
  MILESTONE_PIN: 20,
  STREAK_DAY: 15,
  FOCUS_SPRINT: 25,
  WAX_SEAL: 10,
} as const;

export interface HousePointsBreakdown {
  entriesCount: number;
  entriesPoints: number;
  tasksDoneCount: number;
  tasksPoints: number;
  habitsDoneCount: number;
  habitsPoints: number;
  logsCount: number;
  logsPoints: number;
  milestonesCount: number;
  milestonesPoints: number;
  streakDays: number;
  streakPoints: number;
  focusSessionsCount: number;
  focusPoints: number;
  waxSealsCount: number;
  waxSealsPoints: number;
  totalPoints: number;
}

export interface HouseCupExtras {
  focusSessionsCount?: number;
  waxSealsCount?: number;
}

export interface HouseCupStanding {
  house: HogwartsHouseDefinition;
  points: number;
  isUserHouse: boolean;
  rank: number;
  fillPercent: number;
}

export interface HouseCupSummary {
  userHouse: HogwartsHouseDefinition;
  breakdown: HousePointsBreakdown;
  rank: WizardingRank;
  standings: HouseCupStanding[];
  userRankPosition: number;
  pointsToLead: number;
  maxPoints: number;
}

/**
 * Computes real House Cup points from actual journal records (entries, completed tasks,
 * completed habits, timestamped work logs, pinned milestones, active writing streak,
 * Time-Turner focus sprints, and stamped House wax seals).
 * Rival houses hold deterministic term benchmarks scaled to keep the House Cup exciting and motivating.
 */
export function computeHouseCupStandings(
  entries: JournalEntry[],
  habits: string[],
  todayIso: string,
  selectedHouse: HogwartsHouse,
  extras?: HouseCupExtras
): HouseCupSummary {
  const activeHabitSet = new Set(habits);
  let tasksDoneCount = 0;
  let habitsDoneCount = 0;
  let logsCount = 0;
  let milestonesCount = 0;

  for (const entry of entries) {
    if (entry.isMilestone) milestonesCount += 1;
    for (const h of entry.completedHabits) {
      if (activeHabitSet.size === 0 || activeHabitSet.has(h)) {
        habitsDoneCount += 1;
      }
    }
    if (entry.logs) {
      logsCount += entry.logs.length;
    }
    if (entry.tasks) {
      for (const task of entry.tasks) {
        if (task.done) tasksDoneCount += 1;
      }
    }
  }

  const kpis = computeKpis(entries, habits, todayIso);
  const streakDays = kpis.currentStreak;
  const entriesCount = entries.length;
  const focusSessionsCount = Math.max(0, Math.floor(extras?.focusSessionsCount ?? 0));
  const waxSealsCount = Math.max(0, Math.floor(extras?.waxSealsCount ?? 0));

  const entriesPoints = entriesCount * HOUSE_POINTS_WEIGHTS.ENTRY_LOGGED;
  const tasksPoints = tasksDoneCount * HOUSE_POINTS_WEIGHTS.TASK_COMPLETED;
  const habitsPoints = habitsDoneCount * HOUSE_POINTS_WEIGHTS.HABIT_COMPLETED;
  const logsPoints = logsCount * HOUSE_POINTS_WEIGHTS.INTRADAY_LOG;
  const milestonesPoints = milestonesCount * HOUSE_POINTS_WEIGHTS.MILESTONE_PIN;
  const streakPoints = streakDays * HOUSE_POINTS_WEIGHTS.STREAK_DAY;
  const focusPoints = focusSessionsCount * HOUSE_POINTS_WEIGHTS.FOCUS_SPRINT;
  const waxSealsPoints = waxSealsCount * HOUSE_POINTS_WEIGHTS.WAX_SEAL;

  const totalPoints =
    entriesPoints +
    tasksPoints +
    habitsPoints +
    logsPoints +
    milestonesPoints +
    streakPoints +
    focusPoints +
    waxSealsPoints;

  const breakdown: HousePointsBreakdown = {
    entriesCount,
    entriesPoints,
    tasksDoneCount,
    tasksPoints,
    habitsDoneCount,
    habitsPoints,
    logsCount,
    logsPoints,
    milestonesCount,
    milestonesPoints,
    streakDays,
    streakPoints,
    focusSessionsCount,
    focusPoints,
    waxSealsCount,
    waxSealsPoints,
    totalPoints,
  };

  let currentRank = WIZARDING_RANKS[0];
  for (const tier of WIZARDING_RANKS) {
    if (totalPoints >= tier.minPoints) {
      currentRank = tier;
    }
  }

  // Deterministic term benchmarks for the 3 rival houses scaled to the user's current
  // term tier so all four Great Hall hourglasses stay visually rich and competitive.
  const tierFloor = Math.max(300, Math.floor(totalPoints / 350) * 300);
  const rivalOffsets: Record<HogwartsHouse, number> = {
    gryffindor: tierFloor + 45,
    slytherin: tierFloor + 85,
    ravenclaw: tierFloor + 20,
    hufflepuff: tierFloor - 15,
  };

  const rawRows = HOGWARTS_HOUSES.map((houseDef) => {
    const isUserHouse = houseDef.id === selectedHouse;
    const points = isUserHouse ? totalPoints : rivalOffsets[houseDef.id];
    return { house: houseDef, points, isUserHouse };
  });

  const sorted = [...rawRows].sort((a, b) => {
    if (b.points !== a.points) return b.points - a.points;
    if (a.isUserHouse !== b.isUserHouse) return a.isUserHouse ? -1 : 1;
    return HOUSE_TIE_ORDER.indexOf(a.house.id) - HOUSE_TIE_ORDER.indexOf(b.house.id);
  });

  const maxPoints = Math.max(400, ...sorted.map((s) => s.points));

  const standings: HouseCupStanding[] = sorted.map((row, index) => ({
    ...row,
    rank: index + 1,
    fillPercent: Math.max(8, Math.min(100, Math.round((row.points / maxPoints) * 100))),
  }));

  const userStanding = standings.find((s) => s.isUserHouse) ?? standings[0];
  const leaderPoints = standings[0]?.points ?? totalPoints;
  const pointsToLead = Math.max(0, leaderPoints - totalPoints);

  return {
    userHouse: getHogwartsHouseDef(selectedHouse),
    breakdown,
    rank: currentRank,
    standings,
    userRankPosition: userStanding.rank,
    pointsToLead,
    maxPoints,
  };
}

export const WIZARDING_EPIGRAPHS: DailyQuote[] = [
  {
    id: 1001,
    text: 'Happiness can be found, even in the darkest of times, if one only remembers to turn on the light.',
    author: 'Albus Dumbledore · Great Hall Archive',
    theme: 'Light & Resilience',
  },
  {
    id: 1002,
    text: 'It is our choices, far more than our abilities, that show what we truly are.',
    author: 'Albus Dumbledore · Chamber Notes',
    theme: 'Character & Choice',
  },
  {
    id: 1003,
    text: 'Books! And cleverness! There are more important things—friendship and bravery.',
    author: 'Hermione Granger · Library Folio',
    theme: 'Courage & Friendship',
  },
  {
    id: 1004,
    text: 'Working hard is important, but there is something that matters even more: believing in yourself.',
    author: 'Harry Potter · Room of Requirement',
    theme: 'Steady Resolve',
  },
  {
    id: 1005,
    text: 'Things we lose have a way of coming back to us in the end, if not always in the way we expect.',
    author: 'Luna Lovegood · Ravenclaw Tower',
    theme: 'Patience & Wonder',
  },
  {
    id: 1006,
    text: 'We’ve all got both light and dark inside us. What matters is the part we choose to act on.',
    author: 'Sirius Black · Grimmauld Letters',
    theme: 'Self-Awareness',
  },
  {
    id: 1007,
    text: 'Worrying means you suffer twice.',
    author: 'Newt Scamander · Field Notebook',
    theme: 'Calm Focus',
  },
  {
    id: 1008,
    text: 'Wit beyond measure is man’s greatest treasure.',
    author: 'Rowena Ravenclaw · Diadem Inscription',
    theme: 'Curiosity',
  },
  {
    id: 1009,
    text: 'What’s comin’ will come, an’ we’ll meet it when it does.',
    author: 'Rubeus Hagrid · Hut by the Forest',
    theme: 'Steadiness',
  },
  {
    id: 1010,
    text: 'One simply siphons the excess thoughts from one’s mind, pours them into the basin, and examines them at one’s leisure.',
    author: 'Pensieve Treatise · Headmaster’s Study',
    theme: 'Clear Reflection',
  },
  {
    id: 1011,
    text: 'It takes a great deal of bravery to stand up to our enemies, but just as much to stand up to our friends.',
    author: 'Albus Dumbledore · House Cup Feast',
    theme: 'Integrity',
  },
  {
    id: 1012,
    text: 'Words are, in my not-so-humble opinion, our most inexhaustible source of magic.',
    author: 'Albus Dumbledore · King’s Cross',
    theme: 'The Craft of Writing',
  },
];

export function getWizardingEpigraphForDate(isoDate: string, offset = 0): DailyQuote {
  let hash = 0;
  for (let i = 0; i < isoDate.length; i++) {
    hash = (hash * 31 + isoDate.charCodeAt(i)) >>> 0;
  }
  const len = WIZARDING_EPIGRAPHS.length;
  const index = (((hash + offset) % len) + len) % len;
  return WIZARDING_EPIGRAPHS[index];
}
