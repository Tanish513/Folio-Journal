import type { HogwartsHouse, WizardingLightMode } from '../types/journal';

export type HogwartsSpellId =
  | 'lumos'
  | 'nox'
  | 'leviosa'
  | 'patronum'
  | 'alohomora'
  | 'mischief';

export type SpellParticleShape = 'spark' | 'star' | 'feather' | 'footprint' | 'wisp';

export interface HogwartsSpellDefinition {
  id: HogwartsSpellId;
  incantation: string;
  subtitle: string;
  effectLabel: string;
  whisper: string;
  accentHex: string;
  secondaryHex: string;
  particleShape: SpellParticleShape;
  particleCount: number;
  durationMs: number;
}

export interface HouseWandProfile {
  house: HogwartsHouse;
  wood: string;
  core: string;
  length: string;
  patronus: string;
  handleHex: string;
  shaftHex: string;
  tipGlowHex: string;
}

export interface SpellParticle {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  rotation: number;
  vr: number;
  alpha: number;
  lifeMs: number;
  maxLifeMs: number;
  gravity: number;
  swayAmp: number;
  swayFreq: number;
  phase: number;
  color: string;
  shape: SpellParticleShape;
}

export interface SpellStateInput {
  wizardingLight: WizardingLightMode;
  wandLightOn: boolean;
  discreetMode: boolean;
}

export interface SpellEffectOutcome {
  wizardingLight: WizardingLightMode;
  wandLightOn: boolean;
  discreetMode: boolean;
  levitateMs: number;
  cycleMarginNote: boolean;
  announcement: string;
  bannerTitle?: string;
}

export const HOUSE_WAND_PROFILES: Record<HogwartsHouse, HouseWandProfile> = {
  gryffindor: {
    house: 'gryffindor',
    wood: 'Holly',
    core: 'Phoenix Feather',
    length: '11″',
    patronus: 'Silver Stag',
    handleHex: '#5A1B1E',
    shaftHex: '#8E532E',
    tipGlowHex: '#F7C95B',
  },
  slytherin: {
    house: 'slytherin',
    wood: 'Hawthorn',
    core: 'Dragon Heartstring',
    length: '10″',
    patronus: 'Silver Lynx',
    handleHex: '#103B2A',
    shaftHex: '#4E5D55',
    tipGlowHex: '#7BE3B5',
  },
  ravenclaw: {
    house: 'ravenclaw',
    wood: 'Willow',
    core: 'Unicorn Hair',
    length: '10¼″',
    patronus: 'Silver Owl',
    handleHex: '#16315B',
    shaftHex: '#6E513A',
    tipGlowHex: '#8AB8FF',
  },
  hufflepuff: {
    house: 'hufflepuff',
    wood: 'Ash',
    core: 'Unicorn Hair',
    length: '12″',
    patronus: 'Silver Badger',
    handleHex: '#2C2217',
    shaftHex: '#946B37',
    tipGlowHex: '#F5CE62',
  },
};

export const HOGWARTS_SPELLS: HogwartsSpellDefinition[] = [
  {
    id: 'lumos',
    incantation: 'Lumos',
    subtitle: 'Wand-Lighting Charm',
    effectLabel: 'Sunlit parchment & wand light',
    whisper: 'A warm golden glow blossoms from the tip of your wand.',
    accentHex: '#F7CE5B',
    secondaryHex: '#FFF6D1',
    particleShape: 'star',
    particleCount: 44,
    durationMs: 1750,
  },
  {
    id: 'nox',
    incantation: 'Nox',
    subtitle: 'Extinguishing Charm',
    effectLabel: 'Midnight Astronomy candlelight',
    whisper: 'Candlelight settles over the parchment as stars wake overhead.',
    accentHex: '#96B2FF',
    secondaryHex: '#FCE29B',
    particleShape: 'star',
    particleCount: 40,
    durationMs: 1850,
  },
  {
    id: 'leviosa',
    incantation: 'Wingardium Leviosa',
    subtitle: 'Levitation Charm',
    effectLabel: 'Levitate pages with feathers',
    whisper: 'Swish and flick — the parchment drifts weightlessly upward.',
    accentHex: '#FFF6DC',
    secondaryHex: '#E5B44A',
    particleShape: 'feather',
    particleCount: 34,
    durationMs: 3200,
  },
  {
    id: 'patronum',
    incantation: 'Expecto Patronum',
    subtitle: 'Patronus Charm',
    effectLabel: 'Silver stardust & guardian mist',
    whisper: 'Incandescent silver mist sweeps softly across the archive.',
    accentHex: '#D2ECFF',
    secondaryHex: '#FFFFFF',
    particleShape: 'wisp',
    particleCount: 48,
    durationMs: 2600,
  },
  {
    id: 'alohomora',
    incantation: 'Alohomora',
    subtitle: 'Unlocking Charm',
    effectLabel: 'Reveal ink & secret margin note',
    whisper: 'Hidden ink unlocks and a fresh textbook annotation appears.',
    accentHex: '#F0BE52',
    secondaryHex: '#7AD4A6',
    particleShape: 'star',
    particleCount: 38,
    durationMs: 1950,
  },
  {
    id: 'mischief',
    incantation: 'Mischief Managed',
    subtitle: 'Marauder’s Concealment',
    effectLabel: 'Conceal parchment ink from view',
    whisper: 'Ink footprints scatter as the parchment hides its secrets.',
    accentHex: '#5C2E12',
    secondaryHex: '#E6B668',
    particleShape: 'footprint',
    particleCount: 28,
    durationMs: 2600,
  },
];

export function getHogwartsSpell(id: HogwartsSpellId): HogwartsSpellDefinition {
  return HOGWARTS_SPELLS.find((s) => s.id === id) ?? HOGWARTS_SPELLS[0];
}

export function getSpellStageOverlayDurationMs(id: HogwartsSpellId): number {
  switch (id) {
    case 'leviosa':
      return 4200;
    case 'patronum':
      return 3400;
    case 'alohomora':
      return 4600;
    case 'mischief':
      return 3000;
    case 'lumos':
    case 'nox':
      return 2600;
  }
}

export function getHouseWandProfile(house: HogwartsHouse): HouseWandProfile {
  return HOUSE_WAND_PROFILES[house] ?? HOUSE_WAND_PROFILES.gryffindor;
}

/**
 * Resolves the state transitions caused by casting a spell so UI components
 * stay declarative and every spell effect is unit-tested.
 */
export function resolveSpellEffect(
  spellId: HogwartsSpellId,
  current: SpellStateInput,
  house: HogwartsHouse
): SpellEffectOutcome {
  const wand = getHouseWandProfile(house);

  switch (spellId) {
    case 'lumos':
      return {
        wizardingLight: 'lumos',
        wandLightOn: true,
        discreetMode: current.discreetMode,
        levitateMs: 0,
        cycleMarginNote: false,
        announcement: 'Lumos cast — illuminated parchment & wand light active.',
      };
    case 'nox':
      return {
        wizardingLight: 'nox',
        wandLightOn: true,
        discreetMode: current.discreetMode,
        levitateMs: 0,
        cycleMarginNote: false,
        announcement: 'Nox cast — Astronomy Tower candlelight & wand spotlight active.',
      };
    case 'leviosa':
      return {
        wizardingLight: current.wizardingLight,
        wandLightOn: current.wandLightOn,
        discreetMode: current.discreetMode,
        levitateMs: 4200,
        cycleMarginNote: false,
        announcement: 'Wingardium Leviosa — swish and flick! Parchment levitating.',
      };
    case 'patronum':
      return {
        wizardingLight: current.wizardingLight,
        wandLightOn: true,
        discreetMode: current.discreetMode,
        levitateMs: 0,
        cycleMarginNote: false,
        announcement: `Expecto Patronum — a ${wand.patronus} shimmer guards your pages.`,
      };
    case 'alohomora':
      return {
        wizardingLight: current.wizardingLight,
        wandLightOn: current.wandLightOn,
        discreetMode: false,
        levitateMs: 0,
        cycleMarginNote: true,
        announcement: current.discreetMode
          ? 'Alohomora — ink revealed and a new Half-Blood Prince margin note unlocked.'
          : 'Alohomora — unlocked a new margin annotation in the parchment.',
      };
    case 'mischief': {
      const nextDiscreet = !current.discreetMode;
      return {
        wizardingLight: current.wizardingLight,
        wandLightOn: current.wandLightOn,
        discreetMode: nextDiscreet,
        levitateMs: 0,
        cycleMarginNote: false,
        bannerTitle: nextDiscreet ? 'Mischief Managed!' : 'I Solemnly Swear…',
        announcement: nextDiscreet
          ? 'Mischief Managed — parchment text veiled from prying eyes.'
          : 'I Solemnly Swear That I Am Up to No Good — ink revealed.',
      };
    }
  }
}

/** Deterministic PRNG (Mulberry32) so particle bursts are reproducible in tests. */
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

let particleIdCounter = 1;

/**
 * Generates an initial burst of spell-specific particles radiating from (originX, originY)
 * and sweeping across the visible viewport so every spell reads unmistakably on screen.
 */
export function generateSpellParticles(
  spellId: HogwartsSpellId,
  originX: number,
  originY: number,
  seed: number = Date.now(),
  viewport?: { width: number; height: number }
): SpellParticle[] {
  const spell = getHogwartsSpell(spellId);
  const rand = mulberry32(seed);
  const particles: SpellParticle[] = [];
  const vw = viewport?.width ?? 1280;
  const vh = viewport?.height ?? 800;

  for (let i = 0; i < spell.particleCount; i += 1) {
    const ratio = i / Math.max(1, spell.particleCount);
    let angle = ratio * Math.PI * 2 + (rand() - 0.5) * 0.45;
    let speed = 110 + rand() * 290;
    let gravity = 45;
    let size = 6 + rand() * 8;
    let swayAmp = 0;
    let swayFreq = 0;
    let startX = i % 2 === 0 ? originX : vw * (0.18 + rand() * 0.64);
    let startY = i % 2 === 0 ? originY : vh * (0.2 + rand() * 0.55);

    if (spellId === 'leviosa') {
      // Large white-gold feathers rising weightlessly across the full width of the parchment
      angle = -Math.PI / 2 + (rand() - 0.5) * 0.72;
      speed = 85 + rand() * 145;
      gravity = -24;
      size = 13 + rand() * 11;
      swayAmp = 34 + rand() * 44;
      swayFreq = 2.0 + rand() * 1.9;
      startX = vw * (0.08 + ratio * 0.84) + (rand() - 0.5) * 70;
      startY = vh * (0.48 + rand() * 0.45);
    } else if (spellId === 'nox') {
      // Twinkling starlight & midnight motes drifting gracefully down from the Astronomy ceiling
      angle = Math.PI * 0.5 + (rand() - 0.5) * 1.6;
      speed = 45 + rand() * 120;
      gravity = 26;
      size = 5 + rand() * 7;
      startX = vw * (0.06 + rand() * 0.88);
      startY = vh * (0.04 + rand() * 0.42);
    } else if (spellId === 'lumos') {
      // Radiant golden star burst from center & wand illuminating the page
      const fromCenter = i % 3 !== 0;
      startX = fromCenter ? vw * 0.5 + (rand() - 0.5) * 160 : originX;
      startY = fromCenter ? vh * 0.36 + (rand() - 0.5) * 120 : originY;
      angle = ratio * Math.PI * 2 + (rand() - 0.5) * 0.35;
      speed = 135 + rand() * 290;
      gravity = 18;
      size = 6 + rand() * 9;
    } else if (spellId === 'patronum') {
      // Luminous silver Patronus mist ribbons sweeping left-to-right across mid-screen
      angle = -0.18 + (rand() - 0.5) * 0.75;
      speed = 165 + rand() * 260;
      gravity = -8;
      size = 9 + rand() * 14;
      swayAmp = 22 + rand() * 26;
      swayFreq = 2.8 + rand() * 2.1;
      startX = vw * (0.12 + rand() * 0.42);
      startY = vh * (0.28 + rand() * 0.44);
    } else if (spellId === 'mischief') {
      // Marauder's Map footprints stepping diagonally in alternating left/right pairs across the spread
      angle = -Math.PI * 0.22 + (rand() - 0.5) * 0.14;
      speed = 68 + rand() * 88;
      gravity = 0;
      size = 13 + rand() * 5;
      startX = vw * (0.1 + ratio * 0.72);
      startY = vh * (0.74 - ratio * 0.42) + (i % 2 === 0 ? -15 : 15);
    } else if (spellId === 'alohomora') {
      // Spiraling brass & emerald unlock stars radiating from center keyhole & wand
      const fromCenter = i < spell.particleCount * 0.7;
      startX = fromCenter ? vw * 0.5 : originX;
      startY = fromCenter ? vh * 0.42 : originY;
      angle = ratio * Math.PI * 4;
      speed = 120 + ratio * 230;
      gravity = 18;
      size = 6 + rand() * 7;
    }

    const color = i % 3 === 0 ? spell.secondaryHex : spell.accentHex;
    const maxLifeMs = Math.round(spell.durationMs * (0.76 + rand() * 0.42));

    particles.push({
      id: particleIdCounter++,
      x: startX,
      y: startY,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      size,
      rotation: rand() * Math.PI * 2,
      vr: (rand() - 0.5) * 3.4,
      alpha: 1,
      lifeMs: 0,
      maxLifeMs,
      gravity,
      swayAmp,
      swayFreq,
      phase: rand() * Math.PI * 2,
      color,
      shape: spell.particleShape,
    });
  }

  return particles;
}

export interface HogwartsMarginNote {
  id: string;
  inscription: string;
  attribution: string;
}

export const HOGWARTS_MARGIN_NOTES: HogwartsMarginNote[] = [
  {
    id: 'hbp-stir',
    inscription: '“Crush with the flat side of a silver dagger—better still, write three honest lines before midnight.”',
    attribution: 'Property of the Half-Blood Prince · Margin Note',
  },
  {
    id: 'marauder-oath',
    inscription: '“Messrs. Moony, Wormtail, Padfoot & Prongs offer their compliments to diligent chroniclers.”',
    attribution: 'Marauder’s Parchment · Corridor Ink',
  },
  {
    id: 'flitwick-leviosa',
    inscription: '“Swish and flick! It is Levi-O-sa, not Levio-SA—and check off one task before tea.”',
    attribution: 'Charms Class Marginalia · Prof. F. Flitwick',
  },
  {
    id: 'hogwarts-motto',
    inscription: '“Draco Dormiens Nunquam Titillandus — Never tickle a sleeping dragon (or skip your sleep log).”',
    attribution: 'Great Hall Archival Seal · Room 9¾',
  },
  {
    id: 'pensieve-note',
    inscription: '“Siphon tangled thoughts onto parchment; clarity always follows ink.”',
    attribution: 'Headmaster’s Pensieve Treatise · Folio IV',
  },
  {
    id: 'felix-note',
    inscription: '“A single drop of steady habit outperforms a cauldron of Felix Felicis.”',
    attribution: 'Advanced Potion-Making · Page 214',
  },
];

export function getHogwartsMarginNote(isoDate: string, offset = 0): HogwartsMarginNote {
  let hash = 0;
  for (let i = 0; i < isoDate.length; i += 1) {
    hash = (hash * 31 + isoDate.charCodeAt(i)) >>> 0;
  }
  const len = HOGWARTS_MARGIN_NOTES.length;
  const idx = (((hash + offset) % len) + len) % len;
  return HOGWARTS_MARGIN_NOTES[idx];
}
