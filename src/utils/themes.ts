import type { ThemeDefinition, ThemeId } from '../types/journal';

export const THEME_STORAGE_KEY = 'folio.journal.theme.v1';
export const DEFAULT_THEME: ThemeId = 'night-edition';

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
