import type { HogwartsHouse, JournalEntry } from '../types/journal';
import {
  computeHabitStats,
  countWords,
  formatLongDate,
  formatShortDate,
  shiftIsoDate,
} from './analytics';
import { getHogwartsHouseDef, type HouseCupSummary } from './hogwarts';
import { getHouseWandProfile, type HouseWandProfile } from './hogwartsSpells';

// ============================================================================
// 1. Ollivanders Custom Wand Studio
// ============================================================================

export interface WandWoodOption {
  id: string;
  name: string;
  shaftHex: string;
  handleHex: string;
  lore: string;
}

export interface WandCoreOption {
  id: string;
  name: string;
  defaultSparkHex: string;
  lore: string;
}

export interface WandSparkColorOption {
  id: string;
  name: string;
  hex: string;
}

export interface CustomWandConfig {
  woodId: string;
  coreId: string;
  length: string;
  flexibility: string;
  sparkHex: string;
}

export interface EffectiveWandProfile extends HouseWandProfile {
  flexibility: string;
  isCustom: boolean;
  woodLore: string;
  coreLore: string;
}

export const WAND_WOODS: WandWoodOption[] = [
  {
    id: 'holly',
    name: 'Holly',
    shaftHex: '#8E532E',
    handleHex: '#5A1B1E',
    lore: 'Protective and bright; chooses those on daring quests.',
  },
  {
    id: 'hawthorn',
    name: 'Hawthorn',
    shaftHex: '#5A665C',
    handleHex: '#173A2B',
    lore: 'Complex and decisive; thrives in periods of focus and change.',
  },
  {
    id: 'willow',
    name: 'Willow',
    shaftHex: '#7A5B40',
    handleHex: '#1D3964',
    lore: 'Graceful and restorative; favours thoughtful, quiet minds.',
  },
  {
    id: 'ash',
    name: 'Ash',
    shaftHex: '#9A7240',
    handleHex: '#3A2C1B',
    lore: 'Steadfast and loyal; clings faithfully to one true owner.',
  },
  {
    id: 'elder',
    name: 'Elder',
    shaftHex: '#463C35',
    handleHex: '#1F1B18',
    lore: 'Rare and storied; rewards rare discipline and clarity of intent.',
  },
  {
    id: 'vine',
    name: 'Vine',
    shaftHex: '#6F4E37',
    handleHex: '#35261A',
    lore: 'Seeks those with vision who look beyond the ordinary surface.',
  },
  {
    id: 'walnut',
    name: 'Walnut',
    shaftHex: '#5E3D26',
    handleHex: '#2E1C11',
    lore: 'Prize of innovators, strategists, and sharp problem-solvers.',
  },
  {
    id: 'yew',
    name: 'Yew',
    shaftHex: '#7B3424',
    handleHex: '#361611',
    lore: 'Fierce protector of endurance and lasting legacy.',
  },
];

export const WAND_CORES: WandCoreOption[] = [
  {
    id: 'phoenix',
    name: 'Phoenix Feather',
    defaultSparkHex: '#F7C95B',
    lore: 'Capable of the widest range of magic and quiet initiative.',
  },
  {
    id: 'dragon',
    name: 'Dragon Heartstring',
    defaultSparkHex: '#F2706B',
    lore: 'Produces the strongest output and learns new charms quickly.',
  },
  {
    id: 'unicorn',
    name: 'Unicorn Hair',
    defaultSparkHex: '#C8E6FF',
    lore: 'Yields the most consistent, steady magic day after day.',
  },
  {
    id: 'thestral',
    name: 'Thestral Tail Hair',
    defaultSparkHex: '#C99BFF',
    lore: 'Uncommon and perceptive; attuned to deep reflection.',
  },
];

export const WAND_LENGTHS: readonly string[] = [
  '9½″',
  '10″',
  '10¼″',
  '10¾″',
  '11″',
  '11½″',
  '12″',
  '12¾″',
  '13½″',
  '14″',
] as const;

export const WAND_FLEXIBILITIES: readonly string[] = [
  'Supple',
  'Springy',
  'Reasonably pliant',
  'Swishy',
  'Unyielding',
  'Rigid',
] as const;

export const WAND_SPARK_COLORS: WandSparkColorOption[] = [
  { id: 'gold', name: 'Phoenix Gold', hex: '#F7C95B' },
  { id: 'emerald', name: 'Emerald Spark', hex: '#4ED397' },
  { id: 'silver', name: 'Patronus Silver', hex: '#C8E6FF' },
  { id: 'sapphire', name: 'Sapphire Flame', hex: '#78AEFF' },
  { id: 'crimson', name: 'Crimson Ember', hex: '#F2706B' },
  { id: 'amethyst', name: 'Amethyst Mist', hex: '#C99BFF' },
];

export interface WandCeremonyQuestion {
  id: 'temperament' | 'craft' | 'hour';
  prompt: string;
  options: Array<{ id: string; label: string }>;
}

export const WAND_CEREMONY_QUESTIONS: WandCeremonyQuestion[] = [
  {
    id: 'temperament',
    prompt: 'When tackling a demanding piece of work, what guides you?',
    options: [
      { id: 'bold', label: 'Bold momentum and decisive leaps' },
      { id: 'methodical', label: 'Patient craft and quiet consistency' },
      { id: 'analytical', label: 'Sharp inquiry and elegant structure' },
      { id: 'intuitive', label: 'Deep reflection and imaginative leaps' },
    ],
  },
  {
    id: 'craft',
    prompt: 'Which keepsake would you carry in your cloak pocket?',
    options: [
      { id: 'compass', label: 'A brass compass set to true north' },
      { id: 'quill', label: 'A silver-nibbed self-inking quill' },
      { id: 'vial', label: 'A vial of silvery Pensieve mist' },
      { id: 'seal', label: 'An heirloom signet ring for sealing letters' },
    ],
  },
  {
    id: 'hour',
    prompt: 'Which hour of the day feels most unmistakably yours?',
    options: [
      { id: 'dawn', label: 'First amber light before the castle wakes' },
      { id: 'noon', label: 'Crisp midday focus at the library table' },
      { id: 'dusk', label: 'Lantern-lit dusk over the Black Lake' },
      { id: 'midnight', label: 'Midnight clarity beneath the Astronomy dome' },
    ],
  },
];

export function computeCeremonyWand(
  answers: Partial<Record<WandCeremonyQuestion['id'], string>>,
  house: HogwartsHouse
): CustomWandConfig {
  const temp = answers.temperament ?? 'bold';
  const craft = answers.craft ?? 'quill';
  const hour = answers.hour ?? 'dawn';

  const woodByTemp: Record<string, string> = {
    bold: house === 'slytherin' ? 'yew' : 'holly',
    methodical: 'ash',
    analytical: house === 'ravenclaw' ? 'walnut' : 'hawthorn',
    intuitive: hour === 'midnight' ? 'elder' : 'vine',
  };

  const coreByCraft: Record<string, string> = {
    compass: 'phoenix',
    quill: 'unicorn',
    vial: 'thestral',
    seal: 'dragon',
  };

  const lengthByHour: Record<string, string> = {
    dawn: '11″',
    noon: '10¾″',
    dusk: '12″',
    midnight: '13½″',
  };

  const flexByTemp: Record<string, string> = {
    bold: 'Springy',
    methodical: 'Reasonably pliant',
    analytical: 'Unyielding',
    intuitive: 'Supple',
  };

  const coreId = coreByCraft[craft] ?? 'phoenix';
  const coreDef = WAND_CORES.find((c) => c.id === coreId) ?? WAND_CORES[0];

  const sparkByHouseFallback: Record<HogwartsHouse, string> = {
    gryffindor: '#F7C95B',
    slytherin: '#4ED397',
    ravenclaw: '#78AEFF',
    hufflepuff: '#F7C95B',
  };

  const sparkHex =
    craft === 'vial'
      ? '#C8E6FF'
      : craft === 'seal'
        ? '#F2706B'
        : coreDef.defaultSparkHex || sparkByHouseFallback[house];

  return {
    woodId: woodByTemp[temp] ?? 'holly',
    coreId,
    length: lengthByHour[hour] ?? '11″',
    flexibility: flexByTemp[temp] ?? 'Supple',
    sparkHex,
  };
}

export function getEffectiveWandProfile(
  house: HogwartsHouse,
  customWand: CustomWandConfig | null
): EffectiveWandProfile {
  const base = getHouseWandProfile(house);
  if (!customWand) {
    const baseWood = WAND_WOODS.find(
      (w) => w.name.toLowerCase() === base.wood.toLowerCase()
    );
    const baseCore = WAND_CORES.find(
      (c) => c.name.toLowerCase() === base.core.toLowerCase()
    );
    return {
      ...base,
      flexibility: 'Reasonably pliant',
      isCustom: false,
      woodLore: baseWood?.lore ?? 'Matched to your sorted Hogwarts House.',
      coreLore: baseCore?.lore ?? 'Balanced daily spellwork.',
    };
  }

  const wood = WAND_WOODS.find((w) => w.id === customWand.woodId) ?? WAND_WOODS[0];
  const core = WAND_CORES.find((c) => c.id === customWand.coreId) ?? WAND_CORES[0];
  const length = WAND_LENGTHS.includes(customWand.length) ? customWand.length : base.length;
  const flexibility = WAND_FLEXIBILITIES.includes(customWand.flexibility)
    ? customWand.flexibility
    : 'Supple';
  const sparkHex =
    WAND_SPARK_COLORS.find((s) => s.hex.toLowerCase() === customWand.sparkHex.toLowerCase())
      ?.hex ?? core.defaultSparkHex;

  return {
    house,
    wood: wood.name,
    core: core.name,
    length,
    patronus: base.patronus,
    handleHex: wood.handleHex,
    shaftHex: wood.shaftHex,
    tipGlowHex: sparkHex,
    flexibility,
    isCustom: true,
    woodLore: wood.lore,
    coreLore: core.lore,
  };
}

const CUSTOM_WAND_STORAGE_KEY = 'folio_hogwarts_custom_wand_v1';

export function loadCustomWandConfig(): CustomWandConfig | null {
  try {
    const raw = window.localStorage.getItem(CUSTOM_WAND_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<CustomWandConfig>;
    if (!parsed || typeof parsed.woodId !== 'string' || typeof parsed.coreId !== 'string') {
      return null;
    }
    return {
      woodId: parsed.woodId,
      coreId: parsed.coreId,
      length: typeof parsed.length === 'string' ? parsed.length : '11″',
      flexibility: typeof parsed.flexibility === 'string' ? parsed.flexibility : 'Supple',
      sparkHex: typeof parsed.sparkHex === 'string' ? parsed.sparkHex : '#F7C95B',
    };
  } catch {
    return null;
  }
}

export function saveCustomWandConfig(config: CustomWandConfig | null): void {
  try {
    if (!config) {
      window.localStorage.removeItem(CUSTOM_WAND_STORAGE_KEY);
      return;
    }
    window.localStorage.setItem(CUSTOM_WAND_STORAGE_KEY, JSON.stringify(config));
  } catch {
    // Ignore localStorage quota or private-mode errors
  }
}

// ============================================================================
// 2. Common Room Ambience & Sound-Effects Preferences
// ============================================================================

export type HogwartsAmbienceSetting = 'off' | HogwartsHouse;

const AMBIENCE_STORAGE_KEY = 'folio_hogwarts_ambience_v1';
const SFX_STORAGE_KEY = 'folio_hogwarts_sfx_v1';

export function loadHogwartsAmbiencePref(): HogwartsAmbienceSetting {
  try {
    const raw = window.localStorage.getItem(AMBIENCE_STORAGE_KEY);
    if (
      raw === 'gryffindor' ||
      raw === 'slytherin' ||
      raw === 'ravenclaw' ||
      raw === 'hufflepuff'
    ) {
      return raw;
    }
    return 'off';
  } catch {
    return 'off';
  }
}

export function saveHogwartsAmbiencePref(pref: HogwartsAmbienceSetting): void {
  try {
    window.localStorage.setItem(AMBIENCE_STORAGE_KEY, pref);
  } catch {
    // Ignore storage errors
  }
}

export function loadHogwartsSfxPref(): boolean {
  try {
    const raw = window.localStorage.getItem(SFX_STORAGE_KEY);
    return raw === null ? true : raw === '1';
  } catch {
    return true;
  }
}

export function saveHogwartsSfxPref(enabled: boolean): void {
  try {
    window.localStorage.setItem(SFX_STORAGE_KEY, enabled ? '1' : '0');
  } catch {
    // Ignore storage errors
  }
}

// ============================================================================
// 3. House Wax Seals & Ritual Finish
// ============================================================================

export interface WaxSealRecord {
  date: string;
  house: HogwartsHouse;
  sealedAtMs: number;
}

export type WaxSealMap = Record<string, WaxSealRecord>;

const WAX_SEALS_STORAGE_KEY = 'folio_hogwarts_wax_seals_v1';

export function loadWaxSeals(): WaxSealMap {
  try {
    const raw = window.localStorage.getItem(WAX_SEALS_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    if (!parsed || typeof parsed !== 'object') return {};
    const clean: WaxSealMap = {};
    for (const [dateKey, val] of Object.entries(parsed)) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(dateKey) || !val || typeof val !== 'object') continue;
      const rec = val as Partial<WaxSealRecord>;
      if (
        rec.house === 'gryffindor' ||
        rec.house === 'slytherin' ||
        rec.house === 'ravenclaw' ||
        rec.house === 'hufflepuff'
      ) {
        clean[dateKey] = {
          date: dateKey,
          house: rec.house,
          sealedAtMs: typeof rec.sealedAtMs === 'number' ? rec.sealedAtMs : Date.now(),
        };
      }
    }
    return clean;
  } catch {
    return {};
  }
}

export function saveWaxSeals(seals: WaxSealMap): void {
  try {
    window.localStorage.setItem(WAX_SEALS_STORAGE_KEY, JSON.stringify(seals));
  } catch {
    // Ignore storage errors
  }
}

export function getHouseWaxColors(house: HogwartsHouse): {
  waxMain: string;
  waxDeep: string;
  waxHighlight: string;
  crestMetal: string;
  initial: string;
  emblemLabel: string;
} {
  switch (house) {
    case 'slytherin':
      return {
        waxMain: '#1B6647',
        waxDeep: '#0E3B28',
        waxHighlight: '#36996E',
        crestMetal: '#D8E5EC',
        initial: 'S',
        emblemLabel: 'Serpent',
      };
    case 'ravenclaw':
      return {
        waxMain: '#214A8A',
        waxDeep: '#122952',
        waxHighlight: '#4778C4',
        crestMetal: '#E0AE72',
        initial: 'R',
        emblemLabel: 'Eagle',
      };
    case 'hufflepuff':
      return {
        waxMain: '#B98416',
        waxDeep: '#7A530B',
        waxHighlight: '#E3B64B',
        crestMetal: '#241B10',
        initial: 'H',
        emblemLabel: 'Badger',
      };
    case 'gryffindor':
    default:
      return {
        waxMain: '#981F25',
        waxDeep: '#5C0F14',
        waxHighlight: '#C94248',
        crestMetal: '#F2C96B',
        initial: 'G',
        emblemLabel: 'Lion',
      };
  }
}

// ============================================================================
// 4. Time-Turner Focus Timer
// ============================================================================

export interface TimeTurnerPreset {
  id: string;
  label: string;
  minutes: number;
  subtitle: string;
}

export const TIME_TURNER_PRESETS: TimeTurnerPreset[] = [
  { id: '5m', label: '5m', minutes: 5, subtitle: 'Quick Charm' },
  { id: '15m', label: '15m', minutes: 15, subtitle: 'Study Sprint' },
  { id: '25m', label: '25m', minutes: 25, subtitle: 'O.W.L. Focus' },
  { id: '45m', label: '45m', minutes: 45, subtitle: 'N.E.W.T. Deep Work' },
];

export function formatTimerClock(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

const FOCUS_SESSIONS_STORAGE_KEY = 'folio_hogwarts_focus_sessions_v1';

export function loadFocusSessionsCount(): number {
  try {
    const raw = window.localStorage.getItem(FOCUS_SESSIONS_STORAGE_KEY);
    const num = raw ? Number.parseInt(raw, 10) : 0;
    return Number.isFinite(num) && num >= 0 ? num : 0;
  } catch {
    return 0;
  }
}

export function saveFocusSessionsCount(count: number): void {
  try {
    window.localStorage.setItem(FOCUS_SESSIONS_STORAGE_KEY, String(Math.max(0, Math.floor(count))));
  } catch {
    // Ignore storage errors
  }
}

// ============================================================================
// 5. The Pensieve (Orbital Memory Strands)
// ============================================================================

export interface PensieveMemoryStrand {
  entry: JournalEntry;
  /** Percentage X position inside circular basin (16..84) */
  xPct: number;
  /** Percentage Y position inside circular basin (16..84) */
  yPct: number;
  /** Orbit ring index (0 = inner, 1 = middle, 2 = outer) */
  ring: number;
  /** Animation phase delay in seconds */
  floatDelaySec: number;
  /** Visual glow prominence (1..3) */
  luminosity: 1 | 2 | 3;
  excerpt: string;
  isSealed: boolean;
}

/**
 * Arranges pinned milestones and rich journal memories into concentric silvery orbits
 * inside the Pensieve basin using golden-angle spacing so strands never collide.
 */
export function buildPensieveStrands(
  entries: JournalEntry[],
  waxSeals: WaxSealMap = {},
  maxCount = 14
): PensieveMemoryStrand[] {
  if (entries.length === 0) return [];

  // Prioritize pinned milestones, sealed days, and entries with highlights/body
  const ranked = [...entries].sort((a, b) => {
    const scoreA =
      (a.isMilestone ? 40 : 0) +
      (waxSeals[a.date] ? 20 : 0) +
      (a.highlight.trim().length > 0 ? 15 : 0) +
      a.mood * 3;
    const scoreB =
      (b.isMilestone ? 40 : 0) +
      (waxSeals[b.date] ? 20 : 0) +
      (b.highlight.trim().length > 0 ? 15 : 0) +
      b.mood * 3;
    if (scoreB !== scoreA) return scoreB - scoreA;
    return b.date.localeCompare(a.date);
  });

  const selected = ranked.slice(0, maxCount);
  const goldenAngle = 2.399963229728653; // ~137.508 deg in radians

  return selected.map((entry, idx) => {
    const ring = idx < 4 ? 0 : idx < 9 ? 1 : 2;
    const radiusPct = ring === 0 ? 18 : ring === 1 ? 28.5 : 37;
    const angle = idx * goldenAngle + 0.45;
    const xPct = Number((50 + Math.cos(angle) * radiusPct).toFixed(2));
    const yPct = Number((50 + Math.sin(angle) * radiusPct).toFixed(2));
    const luminosity: 1 | 2 | 3 =
      entry.isMilestone || entry.mood >= 5 ? 3 : entry.mood >= 4 || Boolean(waxSeals[entry.date]) ? 2 : 1;
    const rawExcerpt = entry.highlight.trim() || entry.body.trim() || entry.title.trim();
    const excerpt =
      rawExcerpt.length > 130 ? `${rawExcerpt.slice(0, 127).trimEnd()}…` : rawExcerpt;

    return {
      entry,
      xPct,
      yPct,
      ring,
      floatDelaySec: Number(((idx * 0.43) % 3.2).toFixed(2)),
      luminosity,
      excerpt: excerpt || 'A quiet reflection preserved in silvery mist.',
      isSealed: Boolean(waxSeals[entry.date]),
    };
  });
}

// ============================================================================
// 6. Daily Prophet Weekly / Monthly Broadsheet Edition
// ============================================================================

export type ProphetEditionWindow = 'week' | 'month';

export interface DailyProphetEdition {
  period: ProphetEditionWindow;
  periodLabel: string;
  dateRangeLabel: string;
  issueNumber: number;
  headline: string;
  subheadline: string;
  byline: string;
  leadTitle: string;
  leadBody: string;
  leadHighlight: string | null;
  bestEnergyDay: {
    date: string;
    label: string;
    title: string;
    mood: number;
    energy: number;
  } | null;
  topHabit: {
    name: string;
    rate: number;
    completedDays: number;
    eligibleDays: number;
  } | null;
  metrics: {
    daysLogged: number;
    tasksCompleted: number;
    tasksTotal: number;
    avgMood: number | null;
    avgSleep: number | null;
    totalWords: number;
    sealedCount: number;
    milestoneCount: number;
    focusSessions: number;
    housePoints: number;
  };
  owlPostBriefs: string[];
}

export function buildDailyProphetEdition(params: {
  entries: JournalEntry[];
  habits: string[];
  todayIso: string;
  house: HogwartsHouse;
  houseCupSummary: HouseCupSummary;
  period: ProphetEditionWindow;
  waxSeals: WaxSealMap;
  focusSessionsCount: number;
}): DailyProphetEdition {
  const {
    entries,
    habits,
    todayIso,
    house,
    houseCupSummary,
    period,
    waxSeals,
    focusSessionsCount,
  } = params;

  const daysBack = period === 'week' ? 6 : 29;
  const startIso = shiftIsoDate(todayIso, -daysBack);
  const houseDef = getHogwartsHouseDef(house);

  const windowEntries = entries
    .filter((e) => e.date >= startIso && e.date <= todayIso)
    .sort((a, b) => b.date.localeCompare(a.date));

  const daysLogged = windowEntries.length;
  let tasksCompleted = 0;
  let tasksTotal = 0;
  let moodSum = 0;
  let sleepSum = 0;
  let totalWords = 0;
  let sealedCount = 0;
  let milestoneCount = 0;

  let bestDay: JournalEntry | null = null;
  let bestScore = -1;

  for (const entry of windowEntries) {
    moodSum += entry.mood;
    sleepSum += entry.sleepHours;
    totalWords += countWords(entry.body) + countWords(entry.highlight);
    if (entry.isMilestone) milestoneCount += 1;
    if (waxSeals[entry.date]) sealedCount += 1;

    const doneInEntry = entry.tasks ? entry.tasks.filter((t) => t.done).length : 0;
    const totalInEntry = entry.tasks ? entry.tasks.length : 0;
    tasksCompleted += doneInEntry;
    tasksTotal += totalInEntry;

    const dayScore =
      entry.energy * 3 +
      entry.mood * 3 +
      (entry.isMilestone ? 4 : 0) +
      doneInEntry * 1.5 +
      (entry.highlight ? 2 : 0);
    if (dayScore > bestScore) {
      bestScore = dayScore;
      bestDay = entry;
    }
  }

  const avgMood = daysLogged > 0 ? Number((moodSum / daysLogged).toFixed(1)) : null;
  const avgSleep = daysLogged > 0 ? Number((sleepSum / daysLogged).toFixed(1)) : null;

  const habitStats = computeHabitStats(
    entries,
    habits,
    period === 'week' ? 7 : 30,
    todayIso
  ).sort((a, b) => b.rate - a.rate || b.completedDays - a.completedDays);
  const topHabitStat = habitStats[0] ?? null;

  // Deterministic issue number based on calendar date
  const dateSeed = Number(todayIso.replace(/-/g, '')) || 20260101;
  const issueNumber = (dateSeed % 8900) + 101;

  // Dynamic editorial headline based on real journal performance
  let headline: string;
  if (daysLogged === 0) {
    headline = `${houseDef.name.toUpperCase()} DESK AWAITS FRESH INK THIS ${period === 'week' ? 'WEEK' : 'MONTH'}`;
  } else if (houseCupSummary.breakdown.streakDays >= 5) {
    headline = `${houseDef.name.toUpperCase()} SURGES ON ${houseCupSummary.breakdown.streakDays}-DAY CHRONICLE STREAK`;
  } else if (tasksCompleted >= 6) {
    headline = `${tasksCompleted} TASKS CONQUERED AS ${houseDef.name.toUpperCase()} CLAIMS ${houseCupSummary.breakdown.totalPoints} POINTS`;
  } else if (avgMood !== null && avgMood >= 4) {
    headline = `BRIGHT SPIRITS PREVAIL ACROSS ${houseDef.commonRoom.toUpperCase()}`;
  } else {
    headline = `STEADY CRAFT RECORDED ACROSS ${daysLogged} ${daysLogged === 1 ? 'DAY' : 'DAYS'} OF PARCHMENT`;
  }

  const periodNoun = period === 'week' ? 'seven-day' : 'thirty-day';
  const subheadline =
    daysLogged > 0
      ? `Covering ${formatShortDate(startIso)} to ${formatShortDate(todayIso)}: ${tasksCompleted} of ${tasksTotal} tasks completed, ${avgMood?.toFixed(1) ?? '—'}/5 average mood, and ${houseCupSummary.rank.title} standing in the Great Hall.`
      : `Special Owl Post edition covering ${formatShortDate(startIso)} to ${formatShortDate(todayIso)}. Record an entry on Today’s spread to fill the next broadsheet.`;

  const leadTitle = bestDay
    ? bestDay.title.trim() || `Standout Chronicle on ${formatShortDate(bestDay.date)}`
    : `Quiet Calm Before the Next Chapter`;

  const leadBody = bestDay
    ? `Across the ${periodNoun} window, ${houseDef.name}’s chronicler logged ${daysLogged} ${daysLogged === 1 ? 'page' : 'pages'} totaling ${totalWords.toLocaleString()} words. Momentum peaked on ${formatLongDate(bestDay.date)}, reaching ${bestDay.mood}/5 mood and ${bestDay.energy}/5 energy${bestDay.sleepHours > 0 ? ` following ${bestDay.sleepHours.toFixed(1)} hours of rest` : ''}.${
        topHabitStat && topHabitStat.completedDays > 0
          ? ` Steady devotion to “${topHabitStat.habit}” (${topHabitStat.rate}% completion) anchored the routine throughout the term.`
          : ''
      }`
    : `No pages have been inscribed in the ${periodNoun} ledger yet. Open Today’s work desk to add tasks, log a check-in, or turn the Time-Turner to begin filling this edition with real milestones.`;

  const owlPostBriefs: string[] = [];
  if (houseCupSummary.pointsToLead === 0) {
    owlPostBriefs.push(
      `${houseDef.name} holds #1 in the Great Hall with ${houseCupSummary.breakdown.totalPoints} ${houseDef.gemName.toLowerCase()}.`
    );
  } else {
    owlPostBriefs.push(
      `${houseDef.name} sits #${houseCupSummary.userRankPosition} in the House Cup — ${houseCupSummary.pointsToLead} pts shy of the lead.`
    );
  }
  if (sealedCount > 0) {
    owlPostBriefs.push(
      `${sealedCount} ${sealedCount === 1 ? 'page' : 'pages'} stamped with an official ${houseDef.name} wax seal this ${period}.`
    );
  }
  if (focusSessionsCount > 0) {
    owlPostBriefs.push(
      `${focusSessionsCount} Time-Turner focus ${focusSessionsCount === 1 ? 'sprint' : 'sprints'} completed (+${focusSessionsCount * 25} House pts).`
    );
  }
  if (milestoneCount > 0) {
    owlPostBriefs.push(
      `${milestoneCount} pinned ${milestoneCount === 1 ? 'milestone' : 'milestones'} preserved for the Pensieve basin.`
    );
  }
  if (owlPostBriefs.length < 3 && avgSleep !== null) {
    owlPostBriefs.push(
      `Average rest stood at ${avgSleep.toFixed(1)} hours per logged night across ${daysLogged} ${daysLogged === 1 ? 'entry' : 'entries'}.`
    );
  }

  return {
    period,
    periodLabel: period === 'week' ? 'Weekly Edition' : 'Monthly Edition',
    dateRangeLabel: `${formatShortDate(startIso)} – ${formatShortDate(todayIso)}`,
    issueNumber,
    headline,
    subheadline,
    byline: `By the ${houseDef.name} Archival Desk · ${houseDef.commonRoom}`,
    leadTitle,
    leadBody,
    leadHighlight: bestDay?.highlight?.trim() ? bestDay.highlight.trim() : null,
    bestEnergyDay: bestDay
      ? {
          date: bestDay.date,
          label: formatShortDate(bestDay.date),
          title: bestDay.title || 'Logged day',
          mood: bestDay.mood,
          energy: bestDay.energy,
        }
      : null,
    topHabit: topHabitStat
      ? {
          name: topHabitStat.habit,
          rate: topHabitStat.rate,
          completedDays: topHabitStat.completedDays,
          eligibleDays: topHabitStat.eligibleDays,
        }
      : null,
    metrics: {
      daysLogged,
      tasksCompleted,
      tasksTotal,
      avgMood,
      avgSleep,
      totalWords,
      sealedCount,
      milestoneCount,
      focusSessions: focusSessionsCount,
      housePoints: houseCupSummary.breakdown.totalPoints,
    },
    owlPostBriefs,
  };
}
