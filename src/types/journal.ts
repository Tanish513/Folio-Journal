export type ThemeId =
  | 'night-edition'
  | 'leather-journal'
  | 'kyoto-mist'
  | 'newsprint'
  | 'lavender-press'
  | 'forest-ochre'
  | 'gazette-mono'
  | 'swiss-poster'
  | 'riso-pastel';

export interface ThemeDefinition {
  id: ThemeId;
  name: string;
  tagline: string;
  bandHex: string;
  paperHex: string;
  isDark: boolean;
}

export type InkNibWeight = 'fine' | 'medium' | 'broad';

export interface InkNibDefinition {
  id: InkNibWeight;
  label: string;
  code: 'F' | 'M' | 'B';
  tipWidth: string;
  strokePx: number;
  description: string;
}

export type LeatherFinish = 'cognac' | 'racing-green' | 'espresso';

export interface LeatherFinishDefinition {
  id: LeatherFinish;
  label: string;
  coverHex: string;
  stitchHex: string;
  inkHex: string;
  tagline: string;
}

export interface JournalEntry {
  date: string; // YYYY-MM-DD (serves as document ID)
  title: string;
  body: string;
  highlight: string;
  prompt: string;
  mood: number; // integer 1..5
  energy: number; // integer 1..5
  sleepHours: number; // 0..24
  completedHabits: string[]; // <= 12
  tags: string[]; // <= 8
  isMilestone: boolean;
  isSample?: boolean;
  createdAtMs?: number;
  updatedAtMs?: number;
}

export interface UserProfile {
  uid: string;
  displayName: string;
  theme: ThemeId;
  habits: string[];
  demoSeeded: boolean;
}

export interface JournalKpis {
  totalEntries: number;
  currentStreak: number;
  longestStreak: number;
  avgMood30d: number | null;
  avgSleep30d: number | null;
  habitRate30d: number | null;
  totalWords: number;
}

export interface CalendarCell {
  date: string;
  dayOfWeek: number; // 0 = Sun .. 6 = Sat
  entry: JournalEntry | null;
  habitRatio: number; // 0..1
  mood: number; // 0 if no entry, else 1..5
  isToday: boolean;
}

export interface HabitStat {
  habit: string;
  completedDays: number;
  eligibleDays: number;
  rate: number; // 0..100
  streak: number;
}

export interface MoodSplit {
  elevated: number; // mood 4-5 (%)
  steady: number;   // mood 3 (%)
  low: number;      // mood 1-2 (%)
  counts: { elevated: number; steady: number; low: number };
  total: number;
}

export interface OlsResult {
  slope: number;
  intercept: number;
  r2: number;
  n: number;
}

export interface ValidationResult {
  valid: boolean;
  errors: string[];
}

export const MOOD_LABELS: Record<number, string> = {
  1: 'Low',
  2: 'Worn',
  3: 'Steady',
  4: 'Good',
  5: 'Radiant',
};

export const ENERGY_LABELS: Record<number, string> = {
  1: 'Drained',
  2: 'Quiet',
  3: 'Balanced',
  4: 'Focused',
  5: 'Charged',
};

// Verbatim constraints synchronized with firebase-blueprint.json & firestore.rules
export const BLUEPRINT_LIMITS = {
  UID_MAX: 128,
  UID_PATTERN: /^[a-zA-Z0-9_-]+$/,
  DATE_PATTERN: /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/,
  DISPLAY_NAME_MAX: 100,
  TITLE_MAX: 160,
  BODY_MAX: 12000,
  HIGHLIGHT_MAX: 400,
  PROMPT_MAX: 240,
  HABITS_MAX: 12,
  TAGS_MAX: 8,
  ITEM_TEXT_MAX: 60,
  MOOD_MIN: 1,
  MOOD_MAX: 5,
  ENERGY_MIN: 1,
  ENERGY_MAX: 5,
  SLEEP_MIN: 0,
  SLEEP_MAX: 24,
} as const;

export const DEFAULT_HABITS: string[] = [
  'Deep Work',
  'Movement',
  'Reading',
  'Hydration',
  'Sunlight Walk',
  'Screen-Free Wind Down',
];

export const WRITING_PROMPTS: string[] = [
  'What moment today deserves to be remembered a year from now?',
  'Where did your energy rise today, and what quietly drained it?',
  'What is one small win you almost overlooked?',
  'Which conversation or idea stayed with you after it ended?',
  'What would make tomorrow feel calm, focused, and unhurried?',
  'What did you notice today when you slowed down for a minute?',
];
