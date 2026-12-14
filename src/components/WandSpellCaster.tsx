import React, { useEffect, useRef, useState } from 'react';
import {
  Eye,
  EyeOff,
  Feather,
  KeyRound,
  Moon,
  Shield,
  Sparkles,
  Sun,
  Volume2,
  VolumeX,
  Wand2,
  X,
} from 'lucide-react';
import type { HogwartsHouse, WizardingLightMode } from '../types/journal';
import {
  HOGWARTS_AMBIENCE_OPTIONS,
  getHogwartsAmbienceDef,
} from '../utils/ambientAudio';
import {
  type EffectiveWandProfile,
  type HogwartsAmbienceSetting,
} from '../utils/hogwartsExtras';
import {
  HOGWARTS_SPELLS,
  type HogwartsSpellId,
} from '../utils/hogwartsSpells';

interface WandSpellCasterProps {
  house: HogwartsHouse;
  wandProfile: EffectiveWandProfile;
  wizardingLight: WizardingLightMode;
  wandLightOn: boolean;
  discreetMode: boolean;
  levitating: boolean;
  ambience: HogwartsAmbienceSetting;
  sfxEnabled: boolean;
  lastAnnouncement: string | null;
  spellsCastCount: number;
  onCastSpell: (spellId: HogwartsSpellId, origin?: { x: number; y: number }) => void;
  onToggleWandLight: () => void;
  onSelectAmbience: (setting: HogwartsAmbienceSetting) => void;
  onToggleSfx: () => void;
  onOpenWandStudio: () => void;
}

const SPELL_ICONS: Record<HogwartsSpellId, React.ReactNode> = {
  lumos: <Sun className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />,
  nox: <Moon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />,
  leviosa: <Feather className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />,
  patronum: <Shield className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />,
  alohomora: <KeyRound className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />,
  mischief: <EyeOff className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />,
};

export const WandSpellCaster: React.FC<WandSpellCasterProps> = ({
  house,
  wandProfile,
  wizardingLight,
  wandLightOn,
  discreetMode,
  levitating,
  ambience,
  sfxEnabled,
  lastAnnouncement,
  spellsCastCount,
  onCastSpell,
  onToggleWandLight,
  onSelectAmbience,
  onToggleSfx,
  onOpenWandStudio,
}) => {
  const [open, setOpen] = useState(false);
  const [recentSpellId, setRecentSpellId] = useState<HogwartsSpellId | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  const activeAmbienceDef =
    ambience !== 'off' ? getHogwartsAmbienceDef(ambience) : getHogwartsAmbienceDef(house);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    const onPointerDown = (e: PointerEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('pointerdown', onPointerDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('pointerdown', onPointerDown);
    };
  }, [open]);

  const handleSpellClick = (
    spellId: HogwartsSpellId,
    e: React.MouseEvent<HTMLButtonElement>
  ) => {
    const rect = e.currentTarget.getBoundingClientRect();
    setRecentSpellId(spellId);
    onCastSpell(spellId, {
      x: rect.left + rect.width * 0.5,
      y: rect.top + rect.height * 0.4,
    });
  };

  return (
    <div
      ref={containerRef}
      className="hogwarts-wand-dock"
      data-wand-light={wandLightOn ? 'on' : 'off'}
      data-levitating={levitating ? 'true' : 'false'}
    >
      {open && (
        <section
          id="hogwarts-spell-caster-panel"
          aria-label="Hogwarts wand and spell caster"
          className="hogwarts-spell-panel"
        >
          {/* Grimoire Header */}
          <div
            className="flex items-start justify-between gap-3 px-4 py-3 border-b"
            style={{
              background: 'linear-gradient(180deg, var(--band) 0%, var(--house-cover-deep) 100%)',
              borderColor: 'color-mix(in srgb, var(--house-metal) 60%, transparent)',
              color: '#FAF3E3',
            }}
          >
            <div className="min-w-0">
              <h2
                className="text-sm font-semibold m-0 leading-tight"
                style={{ fontFamily: 'var(--font-hogwarts)', color: 'var(--house-metal-soft)' }}
              >
                Wand &amp; Spells
              </h2>
              <p className="text-[11px] m-0 mt-0.5 opacity-90 truncate">
                {wandProfile.wood} &amp; {wandProfile.core} · {wandProfile.length}
              </p>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => {
                  setOpen(false);
                  onOpenWandStudio();
                }}
                aria-label="Customize wand at Ollivanders"
                className="inline-flex items-center gap-1 h-7 px-2 text-[11px] bg-transparent border cursor-pointer"
                style={{
                  borderColor: 'rgba(255, 255, 255, 0.28)',
                  color: 'var(--house-metal-soft)',
                }}
                data-testid="wand-dock-customize-btn"
              >
                <Wand2 className="w-3 h-3" aria-hidden="true" />
                <span>Studio</span>
              </button>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close wand spell caster"
                className="inline-flex items-center justify-center w-7 h-7 bg-transparent border cursor-pointer"
                style={{
                  borderColor: 'rgba(255, 255, 255, 0.25)',
                  color: '#FAF3E3',
                }}
              >
                <X className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>

          <div className="p-3.5 space-y-3">
            {/* Direct Wand Light Toggle Row */}
            <div
              className="flex items-center justify-between gap-3 px-3 py-2 border"
              style={{
                background: 'var(--paper-subtle)',
                borderColor: 'var(--rule)',
              }}
            >
              <div className="min-w-0">
                <p className="text-xs font-semibold m-0" style={{ color: 'var(--ink)' }}>
                  Wand Light
                </p>
                <p className="text-[11px] m-0 mt-0.5" style={{ color: 'var(--ink-3)' }}>
                  Luminous wand-tip beam &amp; stardust cursor
                </p>
              </div>
              <button
                type="button"
                aria-pressed={wandLightOn}
                onClick={onToggleWandLight}
                className="folio-btn-outline !min-h-[30px] !px-2.5 text-xs whitespace-nowrap"
                style={
                  wandLightOn
                    ? {
                        background: 'var(--violet)',
                        borderColor: 'var(--violet)',
                        color: 'var(--on-violet)',
                      }
                    : undefined
                }
              >
                <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{wandLightOn ? 'Light On' : 'Light Off'}</span>
              </button>
            </div>

            {/* Common Room Ambience & Soundscapes */}
            <div
              className="px-3 py-2.5 border space-y-2"
              style={{
                background: 'var(--paper-subtle)',
                borderColor: 'var(--rule)',
              }}
              data-testid="hogwarts-ambience-panel"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-xs font-semibold m-0" style={{ color: 'var(--ink)' }}>
                    Common Room Ambience
                  </p>
                  <p className="text-[10.5px] m-0 mt-0.5 truncate" style={{ color: 'var(--ink-3)' }}>
                    {ambience === 'off'
                      ? 'Off · Click a House room to listen'
                      : `${activeAmbienceDef.roomName} · ${activeAmbienceDef.label}`}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={onToggleSfx}
                  aria-pressed={sfxEnabled}
                  className="folio-btn-outline !min-h-[26px] !px-2 text-[11px] whitespace-nowrap shrink-0"
                  title="Toggle subtle spell and task chimes"
                  data-testid="hogwarts-sfx-toggle"
                >
                  {sfxEnabled ? (
                    <Volume2 className="w-3 h-3" aria-hidden="true" />
                  ) : (
                    <VolumeX className="w-3 h-3" aria-hidden="true" />
                  )}
                  <span>Chimes {sfxEnabled ? 'On' : 'Off'}</span>
                </button>
              </div>

              <div className="grid grid-cols-5 gap-1" role="group" aria-label="Select common room soundscape">
                <button
                  type="button"
                  aria-pressed={ambience === 'off'}
                  onClick={() => onSelectAmbience('off')}
                  className="py-1 px-1 text-[10.5px] border cursor-pointer transition-colors"
                  style={{
                    background: ambience === 'off' ? 'var(--violet)' : 'var(--paper)',
                    borderColor: ambience === 'off' ? 'var(--violet)' : 'var(--rule)',
                    color: ambience === 'off' ? 'var(--on-violet)' : 'var(--ink-2)',
                  }}
                >
                  Quiet
                </button>
                {HOGWARTS_AMBIENCE_OPTIONS.map((opt) => {
                  const active = ambience === opt.id;
                  const shortLabel =
                    opt.id === 'gryffindor'
                      ? 'Gryff'
                      : opt.id === 'slytherin'
                        ? 'Slyth'
                        : opt.id === 'ravenclaw'
                          ? 'Raven'
                          : 'Huff';
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      aria-pressed={active}
                      onClick={() => onSelectAmbience(active ? 'off' : opt.id)}
                      title={`${opt.roomName} — ${opt.label}`}
                      className="py-1 px-1 text-[10.5px] border cursor-pointer transition-colors truncate"
                      style={{
                        background: active ? 'var(--violet)' : 'var(--paper)',
                        borderColor: active ? 'var(--violet)' : 'var(--rule)',
                        color: active ? 'var(--on-violet)' : 'var(--ink-2)',
                      }}
                      data-testid={`ambience-${opt.id}`}
                    >
                      {shortLabel}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 6 Interactive Spells */}
            <div className="grid grid-cols-2 gap-2" role="group" aria-label="Cast a Hogwarts spell">
              {HOGWARTS_SPELLS.map((spell) => {
                const isActiveState =
                  (spell.id === 'lumos' && wizardingLight === 'lumos' && wandLightOn) ||
                  (spell.id === 'nox' && wizardingLight === 'nox') ||
                  (spell.id === 'leviosa' && levitating) ||
                  (spell.id === 'mischief' && discreetMode);
                const isRecent = recentSpellId === spell.id;

                const isMischiefActive = spell.id === 'mischief' && discreetMode;
                const displayTitle = isMischiefActive ? 'I Solemnly Swear' : spell.incantation;
                const displaySubtitle = isMischiefActive
                  ? 'Reveal veiled parchment ink'
                  : spell.effectLabel;

                return (
                  <button
                    key={spell.id}
                    type="button"
                    aria-pressed={isActiveState}
                    data-testid={`spell-btn-${spell.id}`}
                    onClick={(e) => handleSpellClick(spell.id, e)}
                    aria-label={`Cast ${displayTitle} — ${displaySubtitle}`}
                    className="folio-hover-lift text-left px-2.5 py-2 border cursor-pointer flex flex-col gap-0.5"
                    style={{
                      background: isActiveState ? 'var(--paper-raised)' : 'var(--paper)',
                      borderColor: isActiveState || isRecent ? 'var(--violet)' : 'var(--rule)',
                      color: 'var(--ink)',
                    }}
                  >
                    <span
                      className="inline-flex items-center gap-1 text-[11.5px] font-semibold leading-tight whitespace-nowrap"
                      style={{ color: isActiveState ? 'var(--violet-ink)' : 'var(--ink)' }}
                    >
                      <span style={{ color: 'var(--violet-ink)' }}>
                        {isMischiefActive ? (
                          <Eye className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        ) : (
                          SPELL_ICONS[spell.id]
                        )}
                      </span>
                      <span>{displayTitle}</span>
                    </span>
                    <span
                      className="text-[11px] leading-snug"
                      style={{ color: 'var(--ink-3)' }}
                    >
                      {displaySubtitle}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Live Spell Echo Readout */}
            <div
              role="status"
              aria-live="polite"
              className="px-3 py-2 border text-[11px] leading-relaxed flex items-center justify-between gap-2"
              style={{
                background: 'var(--paper-subtle)',
                borderColor: 'var(--rule)',
                color: 'var(--ink-2)',
              }}
            >
              <span className="italic">
                {lastAnnouncement ?? 'Tap any charm to cast it across your parchment.'}
              </span>
              {spellsCastCount > 0 && (
                <span
                  className="font-mono-tabular shrink-0 text-[10px]"
                  style={{ color: 'var(--ink-3)' }}
                >
                  {spellsCastCount} cast
                </span>
              )}
            </div>
          </div>
        </section>
      )}

      {/* Compact Floating Wand Trigger */}
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-controls="hogwarts-spell-caster-panel"
        aria-label={open ? 'Close Wand & Spells caster' : 'Open Wand & Spells caster'}
        className="hogwarts-wand-trigger"
        data-testid="wand-dock-trigger"
      >
        <svg
          width="20"
          height="20"
          viewBox="0 0 24 24"
          fill="none"
          aria-hidden="true"
          className="shrink-0"
        >
          {/* Hand-carved wooden wand */}
          <path
            d="M3.5 20.5L17.2 6.8"
            stroke={wandProfile.shaftHex}
            strokeWidth="2.8"
            strokeLinecap="round"
          />
          <path
            d="M3.5 20.5L8.2 15.8"
            stroke={wandProfile.handleHex}
            strokeWidth="3.8"
            strokeLinecap="round"
          />
          <path
            d="M7.6 14.9L9.1 16.4"
            stroke="var(--house-metal-soft)"
            strokeWidth="1.2"
            strokeLinecap="round"
          />
          {/* Wand tip lumos spark */}
          <path
            d="M18.8 2.6L19.4 4.6L21.4 5.2L19.4 5.8L18.8 7.8L18.2 5.8L16.2 5.2L18.2 4.6Z"
            fill={wandLightOn ? '#FFF3C4' : 'var(--house-metal-soft)'}
          />
          {wandLightOn && (
            <circle cx="18.8" cy="5.2" r="4.2" fill={wandProfile.tipGlowHex} fillOpacity="0.42" />
          )}
        </svg>
        <span className="whitespace-nowrap">
          {ambience !== 'off' ? 'Wand · Audio' : 'Cast spell'}
        </span>
      </button>
    </div>
  );
};

