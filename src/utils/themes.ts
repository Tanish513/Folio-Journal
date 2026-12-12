import type {
  HogwartsHouse,
  InkNibDefinition,
  InkNibWeight,
  LeatherFinish,
  LeatherFinishDefinition,
  ThemeDefinition,
  ThemeId,
  WizardingLightMode,
} from '../types/journal';

export const THEME_STORAGE_KEY = 'folio.journal.theme.v1';
export const DEFAULT_THEME: ThemeId = 'night-edition';

export const INK_NIB_STORAGE_KEY = 'folio.journal.inkNib.v1';
export const DEFAULT_INK_NIB: InkNibWeight = 'medium';

export const LEATHER_FINISH_STORAGE_KEY = 'folio.journal.leatherFinish.v1';
export const DEFAULT_LEATHER_FINISH: LeatherFinish = 'cognac';

export const HOGWARTS_HOUSE_STORAGE_KEY = 'folio.journal.hogwartsHouse.v1';
export const DEFAULT_HOGWARTS_HOUSE: HogwartsHouse = 'gryffindor';

export const WIZARDING_LIGHT_STORAGE_KEY = 'folio.journal.wizardingLight.v1';
export const DEFAULT_WIZARDING_LIGHT: WizardingLightMode = 'lumos';

export const LEATHER_FINISHES: LeatherFinishDefinition[] = [
  {
    id: 'cognac',
    label: 'Saddle Cognac',
    coverHex: '#4D2414',
    stitchHex: '#D8A858',
    inkHex: '#5E2A16',
    tagline: 'Hand-burnished chestnut leather, warm sepia ink & oxblood silk',
  },
  {
    id: 'racing-green',
    label: 'Racing Green',
    coverHex: '#183628',
    stitchHex: '#D6AA5B',
    inkHex: '#1B4935',
    tagline: 'Heritage botanical bridle leather, pine ink & oxblood ribbon',
  },
  {
    id: 'espresso',
    label: 'Dark Espresso',
    coverHex: '#2C1C14',
    stitchHex: '#CFA362',
    inkHex: '#3D2418',
    tagline: 'Roast calfskin binding, umber ink & burnished bronze accents',
  },
];

export const INK_NIBS: InkNibDefinition[] = [
  {
    id: 'fine',
    label: 'Fine',
    code: 'F',
    tipWidth: '0.4mm',
    strokePx: 1.15,
    description: 'Crisp hairline stroke for tight, detailed notes',
  },
  {
    id: 'medium',
    label: 'Medium',
    code: 'M',
    tipWidth: '0.7mm',
    strokePx: 2.0,
    description: 'Balanced everyday fountain-pen flow',
  },
  {
    id: 'broad',
    label: 'Broad',
    code: 'B',
    tipWidth: '1.1mm',
    strokePx: 3.1,
    description: 'Rich, wet calligraphic ink on ivory stock',
  },
];

export const THEMES: ThemeDefinition[] = [
  {
    id: 'night-edition',
    name: 'Night Edition',
    tagline: 'Obsidian paper, warm amber masthead, soft violet and coral ink',
    bandHex: '#F2B84B',
    paperHex: '#121318',
    isDark: true,
  },
  {
    id: 'leather-journal',
    name: 'Leather-Bound Journal',
    tagline: 'Stitched leather desk folio, cotton ivory paper, warm sepia ink & oxblood silk ribbon',
    bandHex: '#4D2414',
    paperHex: '#FAF6EE',
    isDark: false,
  },
  {
    id: 'kyoto-mist',
    name: 'Kyoto Mist',
    tagline: 'Airy celadon porcelain, morning mist canvas, deep jade ink & warm persimmon spark',
    bandHex: '#184A47',
    paperHex: '#F3F7F5',
    isDark: false,
  },
  {
    id: 'hogwarts-archive',
    name: 'Hogwarts Archive',
    tagline: 'Great Hall parchment, four Hogwarts Houses, live House Cup hourglasses & Lumos / Nox candlelight',
    bandHex: '#6E161C',
    paperHex: '#F7EFE0',
    isDark: false,
  },
  {
    id: 'newsprint',
    name: 'Newsprint',
    tagline: 'Warm archival paper, deep ink header, slate blue and rust accents',
    bandHex: '#1A1714',
    paperHex: '#F0EADB',
    isDark: false,
  },
  {
    id: 'lavender-press',
    name: 'Lavender Press',
    tagline: 'Cool editorial lilac paper, vivid violet band, vermilion highlights',
    bandHex: '#6C50F6',
    paperHex: '#E8E6EF',
    isDark: false,
  },
  {
    id: 'forest-ochre',
    name: 'Forest & Ochre',
    tagline: 'Botanical parchment, deep pine band, moss and warm ochre series',
    bandHex: '#24432E',
    paperHex: '#EAE6D6',
    isDark: false,
  },
  {
    id: 'gazette-mono',
    name: 'Gazette Mono',
    tagline: 'High-contrast monochrome print on crisp white stock',
    bandHex: '#0A0A0A',
    paperHex: '#FFFFFF',
    isDark: false,
  },
  {
    id: 'swiss-poster',
    name: 'Swiss Poster',
    tagline: 'Off-white poster stock, signal red header, cobalt secondary ink',
    bandHex: '#D7141A',
    paperHex: '#F3F1EC',
    isDark: false,
  },
  {
    id: 'riso-pastel',
    name: 'Riso Pastel',
    tagline: 'Warm cream risograph paper, magenta band, cerulean and teal inks',
    bandHex: '#D6246E',
    paperHex: '#F7F2E8',
    isDark: false,
  },
];

export function isThemeId(value: unknown): value is ThemeId {
  return typeof value === 'string' && THEMES.some((t) => t.id === value);
}

export function loadStoredTheme(): ThemeId {
  try {
    const saved = localStorage.getItem(THEME_STORAGE_KEY);
    if (isThemeId(saved)) return saved;
  } catch {
    // Ignore storage access errors in restricted environments
  }
  return DEFAULT_THEME;
}

export function applyThemeToDocument(themeId: ThemeId, persist = true): void {
  const safeId: ThemeId = isThemeId(themeId) ? themeId : DEFAULT_THEME;
  const theme = THEMES.find((t) => t.id === safeId) ?? THEMES[0];
  document.documentElement.setAttribute('data-theme', safeId);

  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) {
    meta.setAttribute('content', theme.paperHex);
  }

  if (persist) {
    try {
      localStorage.setItem(THEME_STORAGE_KEY, safeId);
    } catch {
      // Ignore storage access errors
    }
  }
}

export function isInkNibWeight(value: unknown): value is InkNibWeight {
  return value === 'fine' || value === 'medium' || value === 'broad';
}

export function loadStoredInkNib(): InkNibWeight {
  try {
    const saved = localStorage.getItem(INK_NIB_STORAGE_KEY);
    if (isInkNibWeight(saved)) return saved;
  } catch {
    // Ignore storage access errors in restricted environments
  }
  return DEFAULT_INK_NIB;
}

export function applyInkNibToDocument(nib: InkNibWeight, persist = true): void {
  const safeNib: InkNibWeight = isInkNibWeight(nib) ? nib : DEFAULT_INK_NIB;
  document.documentElement.setAttribute('data-ink-nib', safeNib);
  if (persist) {
    try {
      localStorage.setItem(INK_NIB_STORAGE_KEY, safeNib);
    } catch {
      // Ignore storage access errors
    }
  }
}

export const PAPER_AGING_STORAGE_KEY = 'folio.journal.paperAging.v1';
export const DEFAULT_PAPER_AGING = 45;

export interface PaperAgingTokens {
  intensity: number;
  ratio: number;
  grainOpacity: number;
  vignetteAlpha: number;
  warmthTintAlpha: number;
  edgeWarmthAlpha: number;
}

export function clampPaperAging(value: unknown): number {
  const num = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(num)) return DEFAULT_PAPER_AGING;
  return Math.max(0, Math.min(100, Math.round(num)));
}

export function getPaperAgingLabel(intensity: number): string {
  const clamped = clampPaperAging(intensity);
  if (clamped === 0) return 'Fresh cotton';
  if (clamped <= 30) return 'Lightly pressed';
  if (clamped <= 65) return 'Archival ivory';
  if (clamped <= 85) return 'Aged parchment';
  return 'Heirloom patina';
}

export function computePaperAgingTokens(intensity: number): PaperAgingTokens {
  const clamped = clampPaperAging(intensity);
  const ratio = clamped / 100;
  return {
    intensity: clamped,
    ratio: Number(ratio.toFixed(3)),
    grainOpacity: Number((ratio * 0.16).toFixed(4)),
    vignetteAlpha: Number((ratio * 0.24).toFixed(4)),
    warmthTintAlpha: Number((ratio * 0.14).toFixed(4)),
    edgeWarmthAlpha: Number((ratio * 0.32).toFixed(4)),
  };
}

export function loadStoredPaperAging(): number {
  try {
    const saved = localStorage.getItem(PAPER_AGING_STORAGE_KEY);
    if (saved !== null) return clampPaperAging(saved);
  } catch {
    // Ignore storage access errors in restricted environments
  }
  return DEFAULT_PAPER_AGING;
}

export function applyPaperAgingToDocument(intensity: number, persist = true): number {
  const tokens = computePaperAgingTokens(intensity);
  const root = document.documentElement;
  root.setAttribute('data-paper-aging', String(tokens.intensity));
  root.style.setProperty('--paper-aging', String(tokens.ratio));
  root.style.setProperty('--paper-grain-opacity', String(tokens.grainOpacity));
  root.style.setProperty('--paper-vignette-alpha', String(tokens.vignetteAlpha));
  root.style.setProperty('--paper-warmth-alpha', String(tokens.warmthTintAlpha));
  root.style.setProperty('--paper-edge-alpha', String(tokens.edgeWarmthAlpha));

  if (persist) {
    try {
      localStorage.setItem(PAPER_AGING_STORAGE_KEY, String(tokens.intensity));
    } catch {
      // Ignore storage access errors
    }
  }
  return tokens.intensity;
}

export function isLeatherFinish(value: unknown): value is LeatherFinish {
  return value === 'cognac' || value === 'racing-green' || value === 'espresso';
}

export function loadStoredLeatherFinish(): LeatherFinish {
  try {
    const saved = localStorage.getItem(LEATHER_FINISH_STORAGE_KEY);
    if (isLeatherFinish(saved)) return saved;
  } catch {
    // Ignore storage access errors in restricted environments
  }
  return DEFAULT_LEATHER_FINISH;
}

export function applyLeatherFinishToDocument(
  finish: LeatherFinish,
  persist = true
): LeatherFinish {
  const safeFinish: LeatherFinish = isLeatherFinish(finish)
    ? finish
    : DEFAULT_LEATHER_FINISH;
  document.documentElement.setAttribute('data-leather-finish', safeFinish);
  if (persist) {
    try {
      localStorage.setItem(LEATHER_FINISH_STORAGE_KEY, safeFinish);
    } catch {
      // Ignore storage access errors
    }
  }
  return safeFinish;
}

export function isHogwartsHouse(value: unknown): value is HogwartsHouse {
  return (
    value === 'gryffindor' ||
    value === 'slytherin' ||
    value === 'ravenclaw' ||
    value === 'hufflepuff'
  );
}

export function loadStoredHogwartsHouse(): HogwartsHouse {
  try {
    const saved = localStorage.getItem(HOGWARTS_HOUSE_STORAGE_KEY);
    if (isHogwartsHouse(saved)) return saved;
  } catch {
    // Ignore storage access errors in restricted environments
  }
  return DEFAULT_HOGWARTS_HOUSE;
}

export function applyHogwartsHouseToDocument(
  house: HogwartsHouse,
  persist = true
): HogwartsHouse {
  const safeHouse: HogwartsHouse = isHogwartsHouse(house) ? house : DEFAULT_HOGWARTS_HOUSE;
  document.documentElement.setAttribute('data-hogwarts-house', safeHouse);
  if (persist) {
    try {
      localStorage.setItem(HOGWARTS_HOUSE_STORAGE_KEY, safeHouse);
    } catch {
      // Ignore storage access errors
    }
  }
  return safeHouse;
}

export function isWizardingLightMode(value: unknown): value is WizardingLightMode {
  return value === 'lumos' || value === 'nox';
}

export function loadStoredWizardingLightMode(): WizardingLightMode {
  try {
    const saved = localStorage.getItem(WIZARDING_LIGHT_STORAGE_KEY);
    if (isWizardingLightMode(saved)) return saved;
  } catch {
    // Ignore storage access errors in restricted environments
  }
  return DEFAULT_WIZARDING_LIGHT;
}

export function applyWizardingLightModeToDocument(
  mode: WizardingLightMode,
  persist = true
): WizardingLightMode {
  const safeMode: WizardingLightMode = isWizardingLightMode(mode) ? mode : DEFAULT_WIZARDING_LIGHT;
  document.documentElement.setAttribute('data-wizarding-light', safeMode);
  if (persist) {
    try {
      localStorage.setItem(WIZARDING_LIGHT_STORAGE_KEY, safeMode);
    } catch {
      // Ignore storage access errors
    }
  }
  return safeMode;
}
