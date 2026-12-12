export type ThemeId =
  | 'night-edition'
  | 'leather-journal'
  | 'kyoto-mist'
  | 'hogwarts-archive'
  | 'newsprint'
  | 'lavender-press'
  | 'forest-ochre'
  | 'gazette-mono'
  | 'swiss-poster'
  | 'riso-pastel';

export type HogwartsHouse = 'gryffindor' | 'slytherin' | 'ravenclaw' | 'hufflepuff';

export type WizardingLightMode = 'lumos' | 'nox';

export interface HogwartsHouseDefinition {
  id: HogwartsHouse;
  name: string;
  founder: string;
  animal: string;
  motto: string;
  gemName: string;
  commonRoom: string;
  bannerHex: string;
  metalHex: string;
  gemHex: string;
  gemGlowHex: string;
  traits: string;
}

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

export interface IntradayLog {
  id: string;
  time: string; // HH:MM (24-hour)
  note: string;
  mood: number; // integer 1..5
  energy: number; // integer 1..5
}

export type TaskPriority = 'high' | 'medium' | 'low';

export const TASK_PRIORITIES: readonly TaskPriority[] = ['high', 'medium', 'low'] as const;

export const TASK_PRIORITY_LABELS: Record<TaskPriority, string> = {
  high: 'High',
  medium: 'Medium',
  low: 'Low',
};

export const DEFAULT_TASK_CATEGORIES: readonly string[] = [
  'Work',
  'Focus',
  'Meetings',
  'Admin',
  'Personal',
] as const;

export type JournalTabId = 'today' | 'calendar' | 'trends' | 'archive';

export interface TaskSubtask {
  id: string;
  text: string;
  done: boolean;
}

export interface DailyTask {
  id: string;
  text: string;
  done: boolean;
  priority?: TaskPriority;
  category?: string;
  carriedFromDate?: string; // YYYY-MM-DD of original day if carried over
  subtasks?: TaskSubtask[]; // <= 15 checklist items
  notes?: string; // <= 2500 chars rich markdown notes
}

export type RollupPeriod = 'day' | 'week' | 'month' | 'all';

export interface PeriodRollup {
  period: RollupPeriod;
  label: string;
  daysLogged: number;
  totalLogs: number;
  tasksCompleted: number;
  tasksTotal: number;
  taskRate: number | null;
  avgMood: number | null;
  avgEnergy: number | null;
  avgSleep: number | null;
  habitRate: number | null;
  totalWords: number;
}

export interface GroupedTrendPoint {
  key: string;
  label: string;
  sublabel: string;
  mood: number;
  energy: number;
  tasksCompleted: number;
  tasksTotal: number;
  logCount: number;
  daysCount: number;
  focusDate?: string;
  isMilestone?: boolean;
}

export interface JournalEntry {
  date: string; // YYYY-MM-DD (serves as document ID)
  title: string;
  body: string;
  highlight: string;
  prompt: string;
  mood: number; // integer 1..5 (auto-derived from logs avg when logs exist)
  energy: number; // integer 1..5 (auto-derived from logs avg when logs exist)
  sleepHours: number; // 0..24
  completedHabits: string[]; // <= 12
  tags: string[]; // <= 8
  logs?: IntradayLog[]; // <= 24 timestamped intraday check-ins
  tasks?: DailyTask[]; // <= 30 daily work/to-do tasks
  isMilestone: boolean;
  isSample?: boolean;
  isEncrypted?: boolean;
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
  taskRatio: number; // 0..1
  tasksCompleted: number;
  tasksTotal: number;
  logCount: number;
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
  TIME_PATTERN: /^([01]\d|2[0-3]):[0-5]\d$/,
  ID_MAX: 64,
  DISPLAY_NAME_MAX: 100,
  TITLE_MAX: 160,
  BODY_MAX: 12000,
  HIGHLIGHT_MAX: 400,
  PROMPT_MAX: 240,
  HABITS_MAX: 12,
  TAGS_MAX: 8,
  LOGS_MAX: 24,
  LOG_NOTE_MAX: 1200,
  TASKS_MAX: 30,
  TASK_TEXT_MAX: 160,
  TASK_CATEGORY_MAX: 24,
  SUBTASKS_MAX: 15,
  SUBTASK_TEXT_MAX: 140,
  TASK_NOTES_MAX: 2500,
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
