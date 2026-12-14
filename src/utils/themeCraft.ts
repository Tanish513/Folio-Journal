import type { HogwartsHouse, LeatherFinish, ThemeId } from '../types/journal';
import type { SoundscapeId, ThemeChimeProfile } from './ambientAudio';
import { LEATHER_FINISHES } from './themes';

export type NonHogwartsThemeId = Exclude<ThemeId, 'hogwarts-archive'>;

export type PaperRulingId = 'plain' | 'ruled' | 'dot-grid';

export type ThemeStampKind =
  | 'dusk-mark'
  | 'bookmark'
  | 'hanko'
  | 'botanical'
  | 'proof-mark'
  | 'press-date';

export type ThemeAmbienceMode = 'off' | 'auto' | SoundscapeId;

export interface ThemeSubVariantDef {
  id: string;
  label: string;
  tagline: string;
  paperHex: string;
  bandHex: string;
  accentHex: string;
  secondaryHex: string;
}

export interface ThemeCraftConfig {
  themeId: NonHogwartsThemeId;
  variantSectionLabel: string;
  supportsRuling: boolean;
  defaultSoundscape: SoundscapeId;
  soundscapeLabel: string;
  chimeProfile: ThemeChimeProfile;
  stampKind: ThemeStampKind;
  stampLabel: string;
  mastheadNote: string;
  variants: [ThemeSubVariantDef, ThemeSubVariantDef, ThemeSubVariantDef];
}

export interface DayStampRecord {
  date: string;
  stampedAtMs: number;
  themeId: NonHogwartsThemeId;
  variantId: string;
  stampKind: ThemeStampKind;
}

export type DayStampMap = Record<string, DayStampRecord>;

export const THEME_VARIANTS_STORAGE_KEY = 'folio.journal.themeVariants.v1';
export const PAPER_RULING_STORAGE_KEY = 'folio.journal.paperRuling.v1';
export const WORKSPACE_AMBIENCE_STORAGE_KEY = 'folio.journal.workspaceAmbience.v1';
export const WORKSPACE_CHIMES_STORAGE_KEY = 'folio.journal.workspaceChimes.v1';
export const DAY_STAMPS_STORAGE_KEY = 'folio.journal.dayStamps.v1';

export const PAPER_RULING_OPTIONS: ReadonlyArray<{
  id: PaperRulingId;
  label: string;
  description: string;
}> = [
  { id: 'plain', label: 'Plain', description: 'Clean unlined paper' },
  { id: 'ruled', label: 'Soft ruled', description: 'Subtle horizontal writing guides' },
  { id: 'dot-grid', label: 'Dot grid', description: 'Fine 24px archival dot matrix' },
];

export const THEME_CRAFT_REGISTRY: Record<NonHogwartsThemeId, ThemeCraftConfig> = {
  'night-edition': {
    themeId: 'night-edition',
    variantSectionLabel: 'Desk light',
    supportsRuling: false,
    defaultSoundscape: 'night-desk',
    soundscapeLabel: 'Late-night desk rain',
    chimeProfile: 'soft-bell',
    stampKind: 'dusk-mark',
    stampLabel: 'Day closed',
    mastheadNote: 'Obsidian study desk · Fraunces optical serif',
    variants: [
      {
        id: 'amber-desk',
        label: 'Amber Desk',
        tagline: 'Obsidian paper with warm brass masthead and crisp violet ink',
        paperHex: '#121318',
        bandHex: '#F2B84B',
        accentHex: '#8FA2FF',
        secondaryHex: '#FF7A59',
      },
      {
        id: 'midnight-slate',
        label: 'Midnight Slate',
        tagline: 'Cool slate-black canvas with moonlit silver band and ice-blue ink',
        paperHex: '#10141C',
        bandHex: '#C6D4E8',
        accentHex: '#7CC0FF',
        secondaryHex: '#F29D6B',
      },
      {
        id: 'obsidian-pine',
        label: 'Obsidian Pine',
        tagline: 'Deep charcoal-spruce canvas with soft sage-gold band and mint ink',
        paperHex: '#101614',
        bandHex: '#D7C48A',
        accentHex: '#6FD1A8',
        secondaryHex: '#F08E68',
      },
    ],
  },
  'leather-journal': {
    themeId: 'leather-journal',
    variantSectionLabel: 'Leather binding',
    supportsRuling: true,
    defaultSoundscape: 'study-hearth',
    soundscapeLabel: 'Study hearth & room warmth',
    chimeProfile: 'fountain',
    stampKind: 'bookmark',
    stampLabel: 'Bookmarked',
    mastheadNote: 'Cotton desk folio · Cormorant Garamond book serif',
    variants: [
      {
        id: LEATHER_FINISHES[0].id,
        label: LEATHER_FINISHES[0].label,
        tagline: LEATHER_FINISHES[0].tagline,
        paperHex: '#FAF6EE',
        bandHex: '#4A2213',
        accentHex: '#5E2A16',
        secondaryHex: '#8F2426',
      },
      {
        id: LEATHER_FINISHES[1].id,
        label: LEATHER_FINISHES[1].label,
        tagline: LEATHER_FINISHES[1].tagline,
        paperHex: '#FAF6EE',
        bandHex: '#163326',
        accentHex: '#1B4935',
        secondaryHex: '#912628',
      },
      {
        id: LEATHER_FINISHES[2].id,
        label: LEATHER_FINISHES[2].label,
        tagline: LEATHER_FINISHES[2].tagline,
        paperHex: '#FAF6EE',
        bandHex: '#2B1B13',
        accentHex: '#3D2418',
        secondaryHex: '#8E4A16',
      },
    ],
  },
  'kyoto-mist': {
    themeId: 'kyoto-mist',
    variantSectionLabel: 'Porcelain & season',
    supportsRuling: true,
    defaultSoundscape: 'kyoto-garden',
    soundscapeLabel: 'Kyoto bowl & courtyard drizzle',
    chimeProfile: 'ceramic',
    stampKind: 'hanko',
    stampLabel: 'Hanko sealed',
    mastheadNote: 'Handmade washi stock · Source Serif 4',
    variants: [
      {
        id: 'morning-celadon',
        label: 'Morning Celadon',
        tagline: 'Airy celadon porcelain, deep jade ink & warm persimmon spark',
        paperHex: '#F3F7F5',
        bandHex: '#184A47',
        accentHex: '#1A635B',
        secondaryHex: '#B84426',
      },
      {
        id: 'sakura-washi',
        label: 'Sakura Washi',
        tagline: 'Whisper blossom ivory paper, deep plum-ink band & muted vermilion',
        paperHex: '#FAF5F6',
        bandHex: '#4E2A3A',
        accentHex: '#6F344C',
        secondaryHex: '#B84A39',
      },
      {
        id: 'bamboo-rain',
        label: 'Bamboo Rain',
        tagline: 'Cool misty moss paper, slate-indigo band & deep cedar ink',
        paperHex: '#F1F5F3',
        bandHex: '#243B4A',
        accentHex: '#2B5B52',
        secondaryHex: '#9D5327',
      },
    ],
  },
  'forest-ochre': {
    themeId: 'forest-ochre',
    variantSectionLabel: 'Field press',
    supportsRuling: true,
    defaultSoundscape: 'forest-wind',
    soundscapeLabel: 'Pine canopy breeze & brook',
    chimeProfile: 'wood-tap',
    stampKind: 'botanical',
    stampLabel: 'Pressed',
    mastheadNote: 'Botanical field ledger · Source Serif 4',
    variants: [
      {
        id: 'pine-ochre',
        label: 'Pine & Ochre',
        tagline: 'Botanical parchment, deep pine band, moss & warm ochre series',
        paperHex: '#ECE8DA',
        bandHex: '#22402C',
        accentHex: '#2A633A',
        secondaryHex: '#875405',
      },
      {
        id: 'cedar-clay',
        label: 'Cedar & Clay',
        tagline: 'Warm bark parchment, deep cedar header, forest moss & kiln clay',
        paperHex: '#EFE9DE',
        bandHex: '#3B2B22',
        accentHex: '#365F3E',
        secondaryHex: '#9A4322',
      },
      {
        id: 'lichen-fog',
        label: 'Lichen & Fog',
        tagline: 'Cool sage-stone stock, dark spruce header & muted amber ink',
        paperHex: '#E9EEE8',
        bandHex: '#1E3834',
        accentHex: '#2D6056',
        secondaryHex: '#8E5A14',
      },
    ],
  },
  'lavender-press': {
    themeId: 'lavender-press',
    variantSectionLabel: 'Studio ink',
    supportsRuling: false,
    defaultSoundscape: 'print-studio',
    soundscapeLabel: 'Print studio warmth',
    chimeProfile: 'studio-chime',
    stampKind: 'proof-mark',
    stampLabel: 'Proofed',
    mastheadNote: 'Letterpress studio sheet · Bricolage Grotesque',
    variants: [
      {
        id: 'electric-violet',
        label: 'Electric Violet',
        tagline: 'Cool lilac stock, rich violet masthead & high-contrast indigo ink',
        paperHex: '#ECEAF3',
        bandHex: '#5639DE',
        accentHex: '#5436DC',
        secondaryHex: '#B8341B',
      },
      {
        id: 'iris-plum',
        label: 'Iris & Plum',
        tagline: 'Soft dusty-mauve paper, deep plum band & crisp berry-crimson ink',
        paperHex: '#F2ECF2',
        bandHex: '#522854',
        accentHex: '#663268',
        secondaryHex: '#B33548',
      },
      {
        id: 'periwinkle-proof',
        label: 'Periwinkle Proof',
        tagline: 'Cool editorial blue-lilac paper, slate-cobalt header & rust proof ink',
        paperHex: '#EAEFF6',
        bandHex: '#2A3F8F',
        accentHex: '#2D47A6',
        secondaryHex: '#B53E24',
      },
    ],
  },
  'riso-pastel': {
    themeId: 'riso-pastel',
    variantSectionLabel: 'Ink plates',
    supportsRuling: false,
    defaultSoundscape: 'riso-atelier',
    soundscapeLabel: 'Atelier afternoon drizzle',
    chimeProfile: 'marimba',
    stampKind: 'proof-mark',
    stampLabel: 'Edition proofed',
    mastheadNote: 'Two-plate risograph print · Bricolage Grotesque',
    variants: [
      {
        id: 'fluoro-pink-blue',
        label: 'Pink & Blue',
        tagline: 'Warm cream riso stock, berry-magenta plate & crisp cerulean ink',
        paperHex: '#F8F3EA',
        bandHex: '#B91C5E',
        accentHex: '#005F9E',
        secondaryHex: '#B51A5B',
      },
      {
        id: 'sunflower-teal',
        label: 'Ochre & Teal',
        tagline: 'Cream cotton sheet, deep teal plate & warm marigold-ochre highlights',
        paperHex: '#F9F5EB',
        bandHex: '#0D5C58',
        accentHex: '#0E6B66',
        secondaryHex: '#A65D08',
      },
      {
        id: 'coral-indigo',
        label: 'Coral & Indigo',
        tagline: 'Soft cream print paper, deep indigo plate & crisp risograph coral',
        paperHex: '#FAF4EE',
        bandHex: '#25326B',
        accentHex: '#2C3D82',
        secondaryHex: '#BE3A2B',
      },
    ],
  },
  newsprint: {
    themeId: 'newsprint',
    variantSectionLabel: 'Press edition',
    supportsRuling: true,
    defaultSoundscape: 'quiet-library',
    soundscapeLabel: 'Quiet archival library',
    chimeProfile: 'press-click',
    stampKind: 'press-date',
    stampLabel: 'Filed',
    mastheadNote: 'Archival broadsheet · Playfair Display',
    variants: [
      {
        id: 'morning-broadsheet',
        label: 'Morning Sheet',
        tagline: 'Warm archival paper, ink-black masthead, slate blue & rust accents',
        paperHex: '#F1ECE0',
        bandHex: '#181613',
        accentHex: '#254782',
        secondaryHex: '#9E3118',
      },
      {
        id: 'sunday-archival',
        label: 'Sunday Archival',
        tagline: 'Crisper cream stock, deep charcoal masthead & claret editorial ink',
        paperHex: '#F7F3EA',
        bandHex: '#221E1C',
        accentHex: '#7A2332',
        secondaryHex: '#355070',
      },
      {
        id: 'financial-salmon',
        label: 'Financial Salmon',
        tagline: 'Classic subtle salmon-tinted broadsheet, slate ink & teal highlights',
        paperHex: '#F5E7DD',
        bandHex: '#1D2228',
        accentHex: '#1E5B63',
        secondaryHex: '#9A3820',
      },
    ],
  },
  'gazette-mono': {
    themeId: 'gazette-mono',
    variantSectionLabel: 'Paper stock',
    supportsRuling: false,
    defaultSoundscape: 'quiet-library',
    soundscapeLabel: 'Quiet archival library',
    chimeProfile: 'press-click',
    stampKind: 'press-date',
    stampLabel: 'Filed',
    mastheadNote: 'Monochrome press proof · Playfair Display',
    variants: [
      {
        id: 'pure-stock',
        label: 'Pure Stock',
        tagline: 'High-contrast monochrome print on crisp pure white gallery stock',
        paperHex: '#FFFFFF',
        bandHex: '#0A0A0A',
        accentHex: '#1F1F1F',
        secondaryHex: '#4A4A4A',
      },
      {
        id: 'warm-rag',
        label: 'Warm Rag',
        tagline: 'Soft cotton off-white paper with deep charcoal ink and subtle tone',
        paperHex: '#F7F5F0',
        bandHex: '#161513',
        accentHex: '#2C2A26',
        secondaryHex: '#59554E',
      },
      {
        id: 'inverted-proof',
        label: 'Inverted Proof',
        tagline: 'Crisp darkroom charcoal stock with stark white typography and rules',
        paperHex: '#111112',
        bandHex: '#F4F4F5',
        accentHex: '#E4E4E7',
        secondaryHex: '#A1A1AA',
      },
    ],
  },
  'swiss-poster': {
    themeId: 'swiss-poster',
    variantSectionLabel: 'Grid accent',
    supportsRuling: false,
    defaultSoundscape: 'quiet-library',
    soundscapeLabel: 'Quiet design studio',
    chimeProfile: 'press-click',
    stampKind: 'press-date',
    stampLabel: 'Filed',
    mastheadNote: 'International typographic grid · Plus Jakarta Sans',
    variants: [
      {
        id: 'signal-red',
        label: 'Signal Red',
        tagline: 'Off-white poster stock, Swiss signal red header & cobalt ink',
        paperHex: '#F4F2ED',
        bandHex: '#C81218',
        accentHex: '#B81016',
        secondaryHex: '#1A46BA',
      },
      {
        id: 'international-blue',
        label: 'Klein Cobalt',
        tagline: 'Crisp exhibition stock, International Klein blue header & vermilion rule',
        paperHex: '#F3F4F6',
        bandHex: '#1640B0',
        accentHex: '#143BA3',
        secondaryHex: '#C2281D',
      },
      {
        id: 'bauhaus-ochre',
        label: 'Bauhaus Ochre',
        tagline: 'Warm architectural stock, true black masthead & ochre-cobalt signals',
        paperHex: '#F5F2EA',
        bandHex: '#141414',
        accentHex: '#946200',
        secondaryHex: '#1B49B5',
      },
    ],
  },
};

export function isNonHogwartsTheme(themeId: ThemeId): themeId is NonHogwartsThemeId {
  return themeId !== 'hogwarts-archive' && themeId in THEME_CRAFT_REGISTRY;
}

export function getThemeCraftConfig(themeId: ThemeId): ThemeCraftConfig | null {
  if (!isNonHogwartsTheme(themeId)) return null;
  return THEME_CRAFT_REGISTRY[themeId];
}

export function getDefaultVariantId(themeId: ThemeId): string {
  const cfg = getThemeCraftConfig(themeId);
  return cfg ? cfg.variants[0].id : '';
}

export function isValidVariantForTheme(themeId: ThemeId, variantId: unknown): variantId is string {
  if (typeof variantId !== 'string') return false;
  const cfg = getThemeCraftConfig(themeId);
  if (!cfg) return false;
  return cfg.variants.some((v) => v.id === variantId);
}

export function resolveActiveVariant(
  themeId: ThemeId,
  variantMap: Partial<Record<ThemeId, string>>,
  leatherFinish?: LeatherFinish
): ThemeSubVariantDef | null {
  const cfg = getThemeCraftConfig(themeId);
  if (!cfg) return null;

  if (themeId === 'leather-journal' && leatherFinish) {
    const leatherMatch = cfg.variants.find((v) => v.id === leatherFinish);
    if (leatherMatch) return leatherMatch;
  }

  const candidate = variantMap[themeId];
  const matched = cfg.variants.find((v) => v.id === candidate);
  return matched ?? cfg.variants[0];
}

export function isPaperRuling(value: unknown): value is PaperRulingId {
  return value === 'plain' || value === 'ruled' || value === 'dot-grid';
}

export function resolveEffectiveSoundscape(
  themeId: ThemeId,
  mode: ThemeAmbienceMode,
  hogwartsHouse?: HogwartsHouse
): SoundscapeId {
  if (mode === 'off') return 'off';
  if (mode === 'auto') {
    if (themeId === 'hogwarts-archive') {
      return hogwartsHouse ?? 'gryffindor';
    }
    const cfg = getThemeCraftConfig(themeId);
    return cfg ? cfg.defaultSoundscape : 'rain';
  }
  return mode;
}

export function loadThemeVariantMap(): Partial<Record<ThemeId, string>> {
  try {
    const raw = localStorage.getItem(THEME_VARIANTS_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    if (!parsed || typeof parsed !== 'object') return {};
    const clean: Partial<Record<ThemeId, string>> = {};
    for (const [k, v] of Object.entries(parsed)) {
      const themeId = k as ThemeId;
      if (isValidVariantForTheme(themeId, v)) {
        clean[themeId] = v;
      }
    }
    return clean;
  } catch {
    return {};
  }
}

export function saveThemeVariantMap(map: Partial<Record<ThemeId, string>>): void {
  try {
    localStorage.setItem(THEME_VARIANTS_STORAGE_KEY, JSON.stringify(map));
  } catch {
    // ignore storage errors
  }
}

export function applyThemeVariantToDocument(themeId: ThemeId, variantId: string): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  const cfg = getThemeCraftConfig(themeId);
  if (!cfg) {
    root.removeAttribute('data-theme-variant');
    return;
  }
  const active = cfg.variants.find((v) => v.id === variantId) ?? cfg.variants[0];
  root.setAttribute('data-theme-variant', active.id);
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) {
    meta.setAttribute('content', active.paperHex);
  }
}

export function loadPaperRuling(): PaperRulingId {
  try {
    const saved = localStorage.getItem(PAPER_RULING_STORAGE_KEY);
    if (isPaperRuling(saved)) return saved;
  } catch {
    // ignore storage errors
  }
  return 'plain';
}

export function applyPaperRulingToDocument(
  ruling: PaperRulingId,
  persist = true
): PaperRulingId {
  const safe: PaperRulingId = isPaperRuling(ruling) ? ruling : 'plain';
  if (typeof document !== 'undefined') {
    document.documentElement.setAttribute('data-paper-ruling', safe);
  }
  if (persist) {
    try {
      localStorage.setItem(PAPER_RULING_STORAGE_KEY, safe);
    } catch {
      // ignore storage errors
    }
  }
  return safe;
}

const VALID_AMBIENCE_MODES: ReadonlySet<string> = new Set<string>([
  'off',
  'auto',
  'rain',
  'hearth',
  'chimes',
  'night-desk',
  'study-hearth',
  'kyoto-garden',
  'forest-wind',
  'print-studio',
  'riso-atelier',
  'quiet-library',
]);

export function loadWorkspaceAmbiencePref(): ThemeAmbienceMode {
  try {
    const saved = localStorage.getItem(WORKSPACE_AMBIENCE_STORAGE_KEY);
    if (saved && VALID_AMBIENCE_MODES.has(saved)) {
      return saved as ThemeAmbienceMode;
    }
  } catch {
    // ignore storage errors
  }
  return 'off';
}

export function saveWorkspaceAmbiencePref(mode: ThemeAmbienceMode): void {
  try {
    localStorage.setItem(WORKSPACE_AMBIENCE_STORAGE_KEY, mode);
  } catch {
    // ignore storage errors
  }
}

export function loadWorkspaceChimesPref(): boolean {
  try {
    const saved = localStorage.getItem(WORKSPACE_CHIMES_STORAGE_KEY);
    if (saved === '0') return false;
    if (saved === '1') return true;
  } catch {
    // ignore storage errors
  }
  return false;
}

export function saveWorkspaceChimesPref(enabled: boolean): void {
  try {
    localStorage.setItem(WORKSPACE_CHIMES_STORAGE_KEY, enabled ? '1' : '0');
  } catch {
    // ignore storage errors
  }
}

export function toggleDayStampInMap(
  current: DayStampMap,
  date: string,
  themeId: NonHogwartsThemeId,
  variantId: string,
  nowMs = Date.now()
): { next: DayStampMap; stamped: boolean; record: DayStampRecord | null } {
  const next: DayStampMap = { ...current };
  if (next[date]) {
    delete next[date];
    return { next, stamped: false, record: null };
  }
  const cfg = THEME_CRAFT_REGISTRY[themeId];
  const safeVariant = isValidVariantForTheme(themeId, variantId)
    ? variantId
    : cfg.variants[0].id;
  const record: DayStampRecord = {
    date,
    stampedAtMs: nowMs,
    themeId,
    variantId: safeVariant,
    stampKind: cfg.stampKind,
  };
  next[date] = record;
  return { next, stamped: true, record };
}

export function loadDayStamps(): DayStampMap {
  try {
    const raw = localStorage.getItem(DAY_STAMPS_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    if (!parsed || typeof parsed !== 'object') return {};
    const clean: DayStampMap = {};
    for (const [date, value] of Object.entries(parsed)) {
      if (!/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(date) || !value || typeof value !== 'object') {
        continue;
      }
      const rec = value as Partial<DayStampRecord>;
      if (rec.themeId && isNonHogwartsTheme(rec.themeId)) {
        const cfg = THEME_CRAFT_REGISTRY[rec.themeId];
        clean[date] = {
          date,
          stampedAtMs: typeof rec.stampedAtMs === 'number' ? rec.stampedAtMs : Date.now(),
          themeId: rec.themeId,
          variantId: isValidVariantForTheme(rec.themeId, rec.variantId)
            ? rec.variantId
            : cfg.variants[0].id,
          stampKind: cfg.stampKind,
        };
      }
    }
    return clean;
  } catch {
    return {};
  }
}

export function saveDayStamps(map: DayStampMap): void {
  try {
    localStorage.setItem(DAY_STAMPS_STORAGE_KEY, JSON.stringify(map));
  } catch {
    // ignore storage errors
  }
}
