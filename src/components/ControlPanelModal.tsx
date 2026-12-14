import React, { useEffect, useRef, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  Award,
  BookMarked,
  Feather,
  Layers,
  LogIn,
  LogOut,
  Moon,
  Palette,
  Plus,
  RotateCcw,
  Shield,
  Sun,
  Trash2,
  Volume2,
  VolumeX,
  Wand2,
  X,
} from 'lucide-react';
import {
  BLUEPRINT_LIMITS,
  DEFAULT_HABITS,
  type HogwartsHouse,
  type InkNibWeight,
  type LeatherFinish,
  type ThemeId,
  type WizardingLightMode,
} from '../types/journal';
import {
  DEFAULT_PAPER_AGING,
  DEFAULT_THEME,
  getPaperAgingLabel,
  INK_NIBS,
  LEATHER_FINISHES,
  THEMES,
} from '../utils/themes';
import { getHogwartsHouseDef, HOGWARTS_HOUSES } from '../utils/hogwarts';
import { HOGWARTS_AMBIENCE_OPTIONS, WORKSPACE_SOUNDSCAPES } from '../utils/ambientAudio';
import {
  getThemeCraftConfig,
  PAPER_RULING_OPTIONS,
  resolveActiveVariant,
  type PaperRulingId,
  type ThemeAmbienceMode,
} from '../utils/themeCraft';
import type {
  EffectiveWandProfile,
  HogwartsAmbienceSetting,
} from '../utils/hogwartsExtras';
import { SortingHatQuiz } from './SortingHatQuiz';

interface ControlPanelModalProps {
  open: boolean;
  theme: ThemeId;
  themeVariants: Partial<Record<ThemeId, string>>;
  paperRuling: PaperRulingId;
  workspaceAmbience: ThemeAmbienceMode;
  workspaceChimes: boolean;
  inkNib: InkNibWeight;
  paperAging: number;
  leatherFinish: LeatherFinish;
  hogwartsHouse: HogwartsHouse;
  wizardingLight: WizardingLightMode;
  wandProfile?: EffectiveWandProfile;
  ambience?: HogwartsAmbienceSetting;
  sfxEnabled?: boolean;
  habits: string[];
  user: User | null;
  authLoading: boolean;
  localUnsyncedCount: number;
  onClose: () => void;
  onSelectTheme: (theme: ThemeId) => void;
  onSelectThemeVariant: (theme: ThemeId, variantId: string) => void;
  onSelectPaperRuling: (ruling: PaperRulingId) => void;
  onSelectWorkspaceAmbience: (mode: ThemeAmbienceMode) => void;
  onToggleWorkspaceChimes: () => void;
  onSelectInkNib: (nib: InkNibWeight) => void;
  onChangePaperAging: (intensity: number) => void;
  onSelectLeatherFinish: (finish: LeatherFinish) => void;
  onSelectHogwartsHouse: (house: HogwartsHouse) => void;
  onSelectWizardingLight: (mode: WizardingLightMode) => void;
  onSelectAmbience?: (setting: HogwartsAmbienceSetting) => void;
  onToggleSfx?: () => void;
  onOpenWandStudio?: () => void;
  onAddHabit: (habit: string) => Promise<void>;
  onRemoveHabit: (habit: string) => Promise<void>;
  onResetHabits: () => Promise<void>;
  onSignIn: () => void;
  onSignOut: () => void;
  onImportLocalToCloud: () => Promise<void>;
  onOpenPrivacy: () => void;
}

export const ControlPanelModal: React.FC<ControlPanelModalProps> = ({
  open,
  theme,
  themeVariants,
  paperRuling,
  workspaceAmbience,
  workspaceChimes,
  inkNib,
  paperAging,
  leatherFinish,
  hogwartsHouse,
  wizardingLight,
  wandProfile,
  ambience = 'off',
  sfxEnabled = true,
  habits,
  user,
  authLoading,
  localUnsyncedCount,
  onClose,
  onSelectTheme,
  onSelectThemeVariant,
  onSelectPaperRuling,
  onSelectWorkspaceAmbience,
  onToggleWorkspaceChimes,
  onSelectInkNib,
  onChangePaperAging,
  onSelectLeatherFinish,
  onSelectHogwartsHouse,
  onSelectWizardingLight,
  onSelectAmbience,
  onToggleSfx,
  onOpenWandStudio,
  onAddHabit,
  onRemoveHabit,
  onResetHabits,
  onSignIn,
  onSignOut,
  onImportLocalToCloud,
  onOpenPrivacy,
}) => {
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const [newHabit, setNewHabit] = useState('');
  const [habitError, setHabitError] = useState<string | null>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newHabit.trim().slice(0, BLUEPRINT_LIMITS.ITEM_TEXT_MAX);
    if (!trimmed) {
      setHabitError('Enter a habit name first.');
      return;
    }
    if (habits.length >= BLUEPRINT_LIMITS.HABITS_MAX) {
      setHabitError(`You can track up to ${BLUEPRINT_LIMITS.HABITS_MAX} daily habits.`);
      return;
    }
    if (habits.some((h) => h.toLowerCase() === trimmed.toLowerCase())) {
      setHabitError('That habit is already on your list.');
      return;
    }
    setHabitError(null);
    await onAddHabit(trimmed);
    setNewHabit('');
  };

  return (
    <dialog
      ref={dialogRef}
      className="folio-dialog"
      aria-labelledby="control-panel-title"
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        if (e.target === dialogRef.current) onClose();
      }}
    >
      <div className="flex flex-col max-h-[calc(100dvh-48px)]">
        {/* Band Header */}
        <div
          className="h-11 px-5 flex items-center justify-between shrink-0"
          style={{ background: 'var(--band)', color: 'var(--white)' }}
        >
          <h2 id="control-panel-title" className="text-xs font-semibold tracking-wide">
            Journal settings · Themes &amp; habits
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="h-7 px-2.5 text-xs font-medium border inline-flex items-center gap-1.5 cursor-pointer"
            style={{
              borderColor: 'var(--band-hairline)',
              background: 'transparent',
              color: 'var(--white)',
            }}
          >
            <span>Close</span>
            <X className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="p-6 overflow-y-auto flex flex-col gap-7">
          {/* 1. Colour Themes */}
          <section aria-labelledby="cp-themes-heading">
            <div className="flex items-baseline justify-between mb-1">
              <h3 id="cp-themes-heading" className="font-display text-lg">
                Colour theme
              </h3>
              {theme !== DEFAULT_THEME && (
                <button
                  type="button"
                  onClick={() => onSelectTheme(DEFAULT_THEME)}
                  className="text-xs underline underline-offset-4 bg-transparent border-0 p-0 cursor-pointer"
                  style={{ color: 'var(--violet-ink)' }}
                >
                  Reset to Night Edition
                </button>
              )}
            </div>
            <p className="text-xs mb-3" style={{ color: 'var(--ink-3)' }}>
              Recolours every spread, chart, and control across 10 WCAG AA palettes—including Hogwarts Archive, Kyoto Mist, and the Leather-Bound Journal.
            </p>

            <div className="grid grid-cols-1 gap-2" role="radiogroup" aria-label="Journal colour theme">
              {THEMES.map((t) => {
                const selected = t.id === theme;
                const activeNibDef = INK_NIBS.find((n) => n.id === inkNib) ?? INK_NIBS[1];
                return (
                  <div key={t.id} className="flex flex-col">
                    <button
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      onClick={() => onSelectTheme(t.id)}
                      className="folio-hover-lift flex items-center justify-between gap-3 px-3.5 py-2.5 border text-left cursor-pointer"
                      style={{
                        borderColor: selected ? 'var(--ink)' : 'var(--rule)',
                        background: selected ? 'var(--paper-raised)' : 'transparent',
                      }}
                    >
                      <div className="min-w-0">
                        <span className="block text-sm font-medium" style={{ color: 'var(--ink)' }}>
                          {t.name}
                          {t.id === DEFAULT_THEME ? ' (Default)' : ''}
                        </span>
                        <span className="block text-xs truncate" style={{ color: 'var(--ink-3)' }}>
                          {t.tagline}
                        </span>
                      </div>

                      <div
                        data-swatch={t.id}
                        aria-hidden="true"
                        className="flex items-center shrink-0 border"
                        style={{ borderColor: 'var(--rule)' }}
                      >
                        <span className="w-5 h-5 block" style={{ background: 'var(--paper)' }} />
                        <span className="w-5 h-5 block" style={{ background: 'var(--band)' }} />
                        <span className="w-5 h-5 block" style={{ background: 'var(--violet)' }} />
                        <span className="w-5 h-5 block" style={{ background: 'var(--vermilion)' }} />
                      </div>
                    </button>

                    {/* Leather-Bound Craft Controls (Leather Finish, Fountain Nib, Paper Aging) */}
                    {t.id === 'leather-journal' && selected && (
                      <div
                        className="border border-t-0 px-3.5 py-3 flex flex-col gap-3"
                        style={{
                          borderColor: 'var(--ink)',
                          background: 'var(--paper-subtle)',
                        }}
                      >
                        {/* Leather Binding Finish Swatches */}
                        <div className="flex flex-col gap-2 pb-2.5 border-b" style={{ borderColor: 'var(--rule)' }}>
                          <div className="flex items-center justify-between gap-2">
                            <span
                              className="inline-flex items-center gap-1.5 text-xs font-medium"
                              style={{ color: 'var(--ink)' }}
                            >
                              <BookMarked className="w-3.5 h-3.5" style={{ color: 'var(--violet-ink)' }} aria-hidden="true" />
                              <span>Leather binding</span>
                            </span>
                            <span className="text-[11px]" style={{ color: 'var(--ink-2)' }}>
                              {(LEATHER_FINISHES.find((f) => f.id === leatherFinish) ?? LEATHER_FINISHES[0]).label}
                            </span>
                          </div>

                          <div
                            className="grid grid-cols-3 gap-1.5"
                            role="group"
                            aria-label="Leather binding finish"
                          >
                            {LEATHER_FINISHES.map((fin) => {
                              const active = fin.id === leatherFinish;
                              return (
                                <button
                                  key={fin.id}
                                  type="button"
                                  aria-pressed={active}
                                  onClick={() => onSelectLeatherFinish(fin.id)}
                                  className="folio-hover-lift px-2 py-2 border text-left cursor-pointer flex flex-col gap-1.5"
                                  style={{
                                    borderColor: active ? 'var(--ink)' : 'var(--rule)',
                                    background: active ? 'var(--paper-raised)' : 'transparent',
                                    color: 'var(--ink)',
                                  }}
                                >
                                  <span
                                    aria-hidden="true"
                                    className="block w-full h-3.5 border"
                                    style={{
                                      background: fin.coverHex,
                                      borderColor: fin.stitchHex,
                                      boxShadow: `inset 0 0 0 1px ${fin.stitchHex}`,
                                    }}
                                  />
                                  <span className="text-[11px] font-medium leading-tight block truncate">
                                    {fin.label}
                                  </span>
                                </button>
                              );
                            })}
                          </div>
                        </div>

                        <div className="flex items-center justify-between gap-2">
                          <span
                            className="inline-flex items-center gap-1.5 text-xs font-medium"
                            style={{ color: 'var(--ink)' }}
                          >
                            <Feather className="w-3.5 h-3.5" style={{ color: 'var(--violet-ink)' }} aria-hidden="true" />
                            <span>Fountain ink nib</span>
                          </span>
                          <span
                            className="font-mono-tabular text-[11px]"
                            style={{ color: 'var(--ink-2)' }}
                          >
                            {activeNibDef.label} ({activeNibDef.code}) · {activeNibDef.tipWidth}
                          </span>
                        </div>

                        <div
                          className="folio-seg-group w-full"
                          role="group"
                          aria-label="Fountain ink nib weight"
                        >
                          {INK_NIBS.map((nib) => {
                            const active = nib.id === inkNib;
                            return (
                              <button
                                key={nib.id}
                                type="button"
                                aria-pressed={active}
                                onClick={() => onSelectInkNib(nib.id)}
                                className="folio-seg-btn flex-1 !min-h-[38px] !px-2.5 flex-col !gap-1 py-1.5"
                              >
                                <span className="inline-flex items-center gap-1.5 text-xs">
                                  <span>{nib.label}</span>
                                  <span className="font-mono-tabular text-[10px] opacity-75">
                                    {nib.code}
                                  </span>
                                </span>
                                <svg
                                  width="44"
                                  height="6"
                                  viewBox="0 0 44 6"
                                  aria-hidden="true"
                                  className="block"
                                >
                                  <path
                                    d="M 2 3.4 Q 14 2.2, 22 3 T 42 2.8"
                                    fill="none"
                                    stroke="currentColor"
                                    strokeWidth={nib.strokePx}
                                    strokeLinecap="round"
                                  />
                                </svg>
                              </button>
                            );
                          })}
                        </div>

                        {/* Paper Aging Intensity Slider */}
                        <div
                          className="pt-2.5 border-t flex flex-col gap-2"
                          style={{ borderColor: 'var(--rule)' }}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <label
                              htmlFor="cp-paper-aging"
                              className="inline-flex items-center gap-1.5 text-xs font-medium cursor-pointer"
                              style={{ color: 'var(--ink)' }}
                            >
                              <Layers
                                className="w-3.5 h-3.5"
                                style={{ color: 'var(--violet-ink)' }}
                                aria-hidden="true"
                              />
                              <span>Paper aging</span>
                            </label>
                            <span
                              className="font-mono-tabular text-[11px]"
                              style={{ color: 'var(--ink-2)' }}
                            >
                              {getPaperAgingLabel(paperAging)} · {paperAging}%
                            </span>
                          </div>

                          <input
                            id="cp-paper-aging"
                            type="range"
                            min={0}
                            max={100}
                            step={1}
                            value={paperAging}
                            aria-label="Paper aging intensity"
                            aria-valuetext={`${paperAging}%, ${getPaperAgingLabel(paperAging)}`}
                            onChange={(e) => onChangePaperAging(Number(e.target.value))}
                            className="folio-range w-full m-0"
                          />

                          <div className="flex items-center justify-between gap-2 text-[11px]">
                            <button
                              type="button"
                              onClick={() => onChangePaperAging(0)}
                              className="bg-transparent border-0 p-0 cursor-pointer hover:underline underline-offset-4"
                              style={{
                                color: paperAging === 0 ? 'var(--ink)' : 'var(--ink-3)',
                                fontWeight: paperAging === 0 ? 600 : 400,
                              }}
                            >
                              Fresh (0%)
                            </button>
                            <button
                              type="button"
                              onClick={() => onChangePaperAging(DEFAULT_PAPER_AGING)}
                              className="bg-transparent border-0 p-0 cursor-pointer hover:underline underline-offset-4"
                              style={{
                                color:
                                  paperAging === DEFAULT_PAPER_AGING
                                    ? 'var(--ink)'
                                    : 'var(--ink-3)',
                                fontWeight: paperAging === DEFAULT_PAPER_AGING ? 600 : 400,
                              }}
                            >
                              Archival ({DEFAULT_PAPER_AGING}%)
                            </button>
                            <button
                              type="button"
                              onClick={() => onChangePaperAging(100)}
                              className="bg-transparent border-0 p-0 cursor-pointer hover:underline underline-offset-4"
                              style={{
                                color: paperAging === 100 ? 'var(--ink)' : 'var(--ink-3)',
                                fontWeight: paperAging === 100 ? 600 : 400,
                              }}
                            >
                              Heirloom (100%)
                            </button>
                          </div>
                        </div>

                        {/* Paper Ruling Mode */}
                        <div
                          className="pt-2.5 border-t flex flex-col gap-2"
                          style={{ borderColor: 'var(--rule)' }}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-medium" style={{ color: 'var(--ink)' }}>
                              Page ruling
                            </span>
                            <span className="text-[11px]" style={{ color: 'var(--ink-2)' }}>
                              {PAPER_RULING_OPTIONS.find((r) => r.id === paperRuling)?.label ?? 'Plain'}
                            </span>
                          </div>
                          <div className="folio-seg-group w-full" role="group" aria-label="Paper ruling style">
                            {PAPER_RULING_OPTIONS.map((opt) => (
                              <button
                                key={opt.id}
                                type="button"
                                aria-pressed={paperRuling === opt.id}
                                onClick={() => onSelectPaperRuling(opt.id)}
                                className="folio-seg-btn flex-1 !min-h-[30px] !px-2 text-xs"
                              >
                                {opt.label}
                              </button>
                            ))}
                          </div>
                        </div>

                        {/* Ambience & Subtle Chimes */}
                        <div
                          className="pt-2.5 border-t flex flex-col gap-2"
                          style={{ borderColor: 'var(--rule)' }}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-medium" style={{ color: 'var(--ink)' }}>
                              Theme ambience
                            </span>
                            <button
                              type="button"
                              onClick={onToggleWorkspaceChimes}
                              aria-pressed={workspaceChimes}
                              className="inline-flex items-center gap-1 text-[11px] bg-transparent border-0 p-0 cursor-pointer"
                              style={{ color: 'var(--violet-ink)' }}
                            >
                              {workspaceChimes ? (
                                <Volume2 className="w-3.5 h-3.5" aria-hidden="true" />
                              ) : (
                                <VolumeX className="w-3.5 h-3.5" aria-hidden="true" />
                              )}
                              <span>Subtle chimes: {workspaceChimes ? 'On' : 'Off'}</span>
                            </button>
                          </div>
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              aria-pressed={workspaceAmbience === 'off'}
                              onClick={() => onSelectWorkspaceAmbience('off')}
                              className="folio-btn-outline !min-h-[30px] !px-2.5 text-xs"
                              style={
                                workspaceAmbience === 'off'
                                  ? { borderColor: 'var(--ink)', background: 'var(--paper-raised)' }
                                  : undefined
                              }
                            >
                              Quiet
                            </button>
                            <button
                              type="button"
                              aria-pressed={workspaceAmbience === 'auto'}
                              onClick={() => onSelectWorkspaceAmbience('auto')}
                              className="folio-btn-outline !min-h-[30px] !px-2.5 text-xs"
                              style={
                                workspaceAmbience === 'auto'
                                  ? { borderColor: 'var(--ink)', background: 'var(--paper-raised)' }
                                  : undefined
                              }
                            >
                              Study Hearth
                            </button>
                            <label htmlFor="cp-leather-soundscape" className="sr-only">
                              Choose ambient soundscape
                            </label>
                            <select
                              id="cp-leather-soundscape"
                              value={workspaceAmbience === 'off' || workspaceAmbience === 'auto' ? '' : workspaceAmbience}
                              onChange={(e) => {
                                if (e.target.value) {
                                  onSelectWorkspaceAmbience(e.target.value as ThemeAmbienceMode);
                                }
                              }}
                              className="folio-input !h-[30px] px-2 text-xs flex-1 min-w-0"
                            >
                              <option value="">More soundscapes…</option>
                              {WORKSPACE_SOUNDSCAPES.map((sc) => (
                                <option key={sc.id} value={sc.id}>
                                  {sc.label}
                                </option>
                              ))}
                            </select>
                          </div>
                        </div>

                        {/* Live Cotton Paper & Fountain Ink Preview Swatch */}
                        <div
                          data-ruling={paperRuling}
                          className="folio-aged-swatch folio-ruling-preview px-3 py-2.5 border flex flex-col gap-0.5"
                          style={{
                            borderColor: 'var(--rule)',
                          }}
                        >
                          <p
                            className="folio-nib-preview relative text-sm leading-snug m-0"
                            style={{ color: 'var(--ink-nib-color, var(--ink))' }}
                          >
                            Ink settles softly into warm ivory cotton stock.
                          </p>
                          <span className="relative text-[11px]" style={{ color: 'var(--ink-3)' }}>
                            {activeNibDef.description} · {getPaperAgingLabel(paperAging)} grain &amp; vignette
                          </span>
                        </div>
                      </div>
                    )}

                    {/* Unified Craft Controls for All Other 8 Non-Hogwarts Themes */}
                    {t.id !== 'leather-journal' &&
                      t.id !== 'hogwarts-archive' &&
                      selected && (() => {
                        const craft = getThemeCraftConfig(t.id);
                        if (!craft) return null;
                        const activeVariant =
                          resolveActiveVariant(t.id, themeVariants) ?? craft.variants[0];
                        return (
                          <div
                            data-testid={`theme-craft-panel-${t.id}`}
                            className="border border-t-0 px-3.5 py-3 flex flex-col gap-3"
                            style={{
                              borderColor: 'var(--ink)',
                              background: 'var(--paper-subtle)',
                            }}
                          >
                            {/* 3 Sub-Variants */}
                            <div
                              className="flex flex-col gap-2 pb-2.5 border-b"
                              style={{ borderColor: 'var(--rule)' }}
                            >
                              <div className="flex items-center justify-between gap-2">
                                <span
                                  className="inline-flex items-center gap-1.5 text-xs font-medium"
                                  style={{ color: 'var(--ink)' }}
                                >
                                  <Palette
                                    className="w-3.5 h-3.5"
                                    style={{ color: 'var(--violet-ink)' }}
                                    aria-hidden="true"
                                  />
                                  <span>{craft.variantSectionLabel}</span>
                                </span>
                                <span className="text-[11px]" style={{ color: 'var(--ink-2)' }}>
                                  {activeVariant.label}
                                </span>
                              </div>

                              <div
                                className="grid grid-cols-3 gap-1.5"
                                role="group"
                                aria-label={`${t.name} ${craft.variantSectionLabel.toLowerCase()}`}
                              >
                                {craft.variants.map((variant) => {
                                  const isActive = variant.id === activeVariant.id;
                                  return (
                                    <button
                                      key={variant.id}
                                      type="button"
                                      aria-pressed={isActive}
                                      data-testid={`variant-btn-${variant.id}`}
                                      onClick={() => onSelectThemeVariant(t.id, variant.id)}
                                      className="folio-hover-lift px-2 py-2 border text-left cursor-pointer flex flex-col gap-1.5"
                                      style={{
                                        borderColor: isActive ? 'var(--ink)' : 'var(--rule)',
                                        background: isActive ? 'var(--paper-raised)' : 'transparent',
                                        color: 'var(--ink)',
                                      }}
                                    >
                                      <span
                                        aria-hidden="true"
                                        className="grid grid-cols-4 w-full h-3.5 border overflow-hidden"
                                        style={{ borderColor: 'var(--rule)' }}
                                      >
                                        <span style={{ background: variant.paperHex }} />
                                        <span style={{ background: variant.bandHex }} />
                                        <span style={{ background: variant.accentHex }} />
                                        <span style={{ background: variant.secondaryHex }} />
                                      </span>
                                      <span className="text-[11px] font-medium leading-tight block truncate">
                                        {variant.label}
                                      </span>
                                    </button>
                                  );
                                })}
                              </div>
                            </div>

                            {/* Optional Paper Ruling for Stationery/Editorial Themes */}
                            {craft.supportsRuling && (
                              <div
                                className="flex flex-col gap-2 pb-2.5 border-b"
                                style={{ borderColor: 'var(--rule)' }}
                              >
                                <div className="flex items-center justify-between gap-2">
                                  <span className="text-xs font-medium" style={{ color: 'var(--ink)' }}>
                                    Page ruling
                                  </span>
                                  <span className="text-[11px]" style={{ color: 'var(--ink-2)' }}>
                                    {PAPER_RULING_OPTIONS.find((r) => r.id === paperRuling)?.label ??
                                      'Plain'}
                                  </span>
                                </div>
                                <div
                                  className="folio-seg-group w-full"
                                  role="group"
                                  aria-label="Paper ruling style"
                                >
                                  {PAPER_RULING_OPTIONS.map((opt) => (
                                    <button
                                      key={opt.id}
                                      type="button"
                                      aria-pressed={paperRuling === opt.id}
                                      onClick={() => onSelectPaperRuling(opt.id)}
                                      className="folio-seg-btn flex-1 !min-h-[30px] !px-2 text-xs"
                                    >
                                      {opt.label}
                                    </button>
                                  ))}
                                </div>
                              </div>
                            )}

                            {/* Theme Ambience & Subtle Chimes */}
                            <div className="flex flex-col gap-2">
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-xs font-medium" style={{ color: 'var(--ink)' }}>
                                  Theme ambience
                                </span>
                                <button
                                  type="button"
                                  onClick={onToggleWorkspaceChimes}
                                  aria-pressed={workspaceChimes}
                                  className="inline-flex items-center gap-1 text-[11px] bg-transparent border-0 p-0 cursor-pointer"
                                  style={{ color: 'var(--violet-ink)' }}
                                >
                                  {workspaceChimes ? (
                                    <Volume2 className="w-3.5 h-3.5" aria-hidden="true" />
                                  ) : (
                                    <VolumeX className="w-3.5 h-3.5" aria-hidden="true" />
                                  )}
                                  <span>Subtle chimes: {workspaceChimes ? 'On' : 'Off'}</span>
                                </button>
                              </div>

                              <div className="flex flex-wrap items-center gap-1.5">
                                <button
                                  type="button"
                                  aria-pressed={workspaceAmbience === 'off'}
                                  onClick={() => onSelectWorkspaceAmbience('off')}
                                  className="folio-btn-outline !min-h-[30px] !px-2.5 text-xs"
                                  style={
                                    workspaceAmbience === 'off'
                                      ? { borderColor: 'var(--ink)', background: 'var(--paper-raised)' }
                                      : undefined
                                  }
                                >
                                  Quiet
                                </button>
                                <button
                                  type="button"
                                  aria-pressed={workspaceAmbience === 'auto'}
                                  onClick={() => onSelectWorkspaceAmbience('auto')}
                                  className="folio-btn-outline !min-h-[30px] !px-2.5 text-xs"
                                  style={
                                    workspaceAmbience === 'auto'
                                      ? { borderColor: 'var(--ink)', background: 'var(--paper-raised)' }
                                      : undefined
                                  }
                                >
                                  Match theme
                                </button>
                                <label htmlFor={`cp-soundscape-${t.id}`} className="sr-only">
                                  Choose ambient soundscape
                                </label>
                                <select
                                  id={`cp-soundscape-${t.id}`}
                                  value={
                                    workspaceAmbience === 'off' || workspaceAmbience === 'auto'
                                      ? ''
                                      : workspaceAmbience
                                  }
                                  onChange={(e) => {
                                    if (e.target.value) {
                                      onSelectWorkspaceAmbience(e.target.value as ThemeAmbienceMode);
                                    }
                                  }}
                                  className="folio-input !h-[30px] px-2 text-xs flex-1 min-w-[130px]"
                                >
                                  <option value="">{craft.soundscapeLabel}…</option>
                                  {WORKSPACE_SOUNDSCAPES.map((sc) => (
                                    <option key={sc.id} value={sc.id}>
                                      {sc.label}
                                    </option>
                                  ))}
                                </select>
                              </div>
                            </div>

                            {/* Live Typeface & Paper Contrast Preview */}
                            <div
                              data-ruling={craft.supportsRuling ? paperRuling : 'plain'}
                              className="folio-ruling-preview px-3 py-2 border flex flex-col gap-0.5"
                              style={{
                                backgroundColor: 'var(--paper-raised)',
                                borderColor: 'var(--rule)',
                              }}
                            >
                              <p
                                className="font-display text-sm leading-snug m-0"
                                style={{ color: 'var(--ink)' }}
                              >
                                {activeVariant.tagline}
                              </p>
                              <span className="text-[11px]" style={{ color: 'var(--ink-3)' }}>
                                {craft.mastheadNote}
                              </span>
                            </div>
                          </div>
                        );
                      })()}

                    {/* Hogwarts Archive Controls (4 Houses, Lumos/Nox Lighting, Sorting Hat Quiz) */}
                    {t.id === 'hogwarts-archive' && selected && (
                      <div
                        className="border border-t-0 px-3.5 py-3 flex flex-col gap-3"
                        style={{
                          borderColor: 'var(--ink)',
                          background: 'var(--paper-subtle)',
                        }}
                      >
                        {/* Four Hogwarts Houses */}
                        <div className="flex flex-col gap-2 pb-2.5 border-b" style={{ borderColor: 'var(--rule)' }}>
                          <div className="flex items-center justify-between gap-2">
                            <span
                              className="inline-flex items-center gap-1.5 text-xs font-medium"
                              style={{ color: 'var(--ink)' }}
                            >
                              <Award className="w-3.5 h-3.5" style={{ color: 'var(--violet-ink)' }} aria-hidden="true" />
                              <span>Hogwarts House</span>
                            </span>
                            <span className="text-[11px]" style={{ color: 'var(--ink-2)' }}>
                              {getHogwartsHouseDef(hogwartsHouse).name} · {getHogwartsHouseDef(hogwartsHouse).commonRoom}
                            </span>
                          </div>

                          <div
                            className="grid grid-cols-2 gap-1.5"
                            role="group"
                            aria-label="Hogwarts House palette"
                          >
                            {HOGWARTS_HOUSES.map((house) => {
                              const active = house.id === hogwartsHouse;
                              return (
                                <button
                                  key={house.id}
                                  type="button"
                                  aria-pressed={active}
                                  onClick={() => onSelectHogwartsHouse(house.id)}
                                  className="folio-hover-lift px-2.5 py-2 border text-left cursor-pointer flex flex-col gap-1"
                                  style={{
                                    borderColor: active ? 'var(--ink)' : 'var(--rule)',
                                    background: active ? 'var(--paper-raised)' : 'transparent',
                                    color: 'var(--ink)',
                                  }}
                                >
                                  <span
                                    aria-hidden="true"
                                    className="block w-full h-3 border"
                                    style={{
                                      background: `linear-gradient(90deg, ${house.bannerHex} 0%, ${house.bannerHex} 76%, ${house.metalHex} 76%, ${house.metalHex} 100%)`,
                                      borderColor: house.metalHex,
                                    }}
                                  />
                                  <span className="text-xs font-semibold leading-tight block">
                                    {house.name}
                                  </span>
                                  <span className="text-[10px] leading-tight block truncate" style={{ color: 'var(--ink-3)' }}>
                                    {house.traits}
                                  </span>
                                </button>
                              );
                            })}
                          </div>
                        </div>

                        {/* Lumos / Nox Candlelight Switch */}
                        <div className="flex flex-col gap-2 pb-2.5 border-b" style={{ borderColor: 'var(--rule)' }}>
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-medium" style={{ color: 'var(--ink)' }}>
                              Castle lighting
                            </span>
                            <span className="text-[11px]" style={{ color: 'var(--ink-2)' }}>
                              {wizardingLight === 'lumos'
                                ? 'Lumos · Sunlit Great Hall parchment'
                                : 'Nox · Midnight Astronomy Tower & wand light'}
                            </span>
                          </div>
                          <div className="folio-seg-group w-full" role="group" aria-label="Castle lighting mode">
                            <button
                              type="button"
                              className="folio-seg-btn flex-1 !min-h-[32px] text-xs"
                              aria-pressed={wizardingLight === 'lumos'}
                              onClick={() => onSelectWizardingLight('lumos')}
                            >
                              <Sun className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>Lumos (Parchment)</span>
                            </button>
                            <button
                              type="button"
                              className="folio-seg-btn flex-1 !min-h-[32px] text-xs"
                              aria-pressed={wizardingLight === 'nox'}
                              onClick={() => onSelectWizardingLight('nox')}
                            >
                              <Moon className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>Nox (Candlelight)</span>
                            </button>
                          </div>
                        </div>

                        {/* Common Room Ambience & Chimes */}
                        {onSelectAmbience && (
                          <div className="flex flex-col gap-2 pb-2.5 border-b" style={{ borderColor: 'var(--rule)' }}>
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-xs font-medium" style={{ color: 'var(--ink)' }}>
                                Common Room Ambience
                              </span>
                              {onToggleSfx && (
                                <button
                                  type="button"
                                  onClick={onToggleSfx}
                                  aria-pressed={sfxEnabled}
                                  className="inline-flex items-center gap-1 text-[11px] bg-transparent border-0 p-0 cursor-pointer"
                                  style={{ color: 'var(--violet-ink)' }}
                                >
                                  {sfxEnabled ? (
                                    <Volume2 className="w-3.5 h-3.5" aria-hidden="true" />
                                  ) : (
                                    <VolumeX className="w-3.5 h-3.5" aria-hidden="true" />
                                  )}
                                  <span>Spell &amp; task chimes: {sfxEnabled ? 'On' : 'Off'}</span>
                                </button>
                              )}
                            </div>
                            <div className="grid grid-cols-5 gap-1">
                              <button
                                type="button"
                                aria-pressed={ambience === 'off'}
                                onClick={() => onSelectAmbience('off')}
                                className="py-1.5 text-[11px] border cursor-pointer"
                                style={{
                                  borderColor: ambience === 'off' ? 'var(--ink)' : 'var(--rule)',
                                  background: ambience === 'off' ? 'var(--paper-raised)' : 'transparent',
                                  color: 'var(--ink)',
                                }}
                              >
                                Quiet
                              </button>
                              {HOGWARTS_AMBIENCE_OPTIONS.map((opt) => {
                                const active = ambience === opt.id;
                                return (
                                  <button
                                    key={opt.id}
                                    type="button"
                                    aria-pressed={active}
                                    onClick={() => onSelectAmbience(active ? 'off' : opt.id)}
                                    title={`${opt.roomName} — ${opt.label}`}
                                    className="py-1.5 px-1 text-[11px] border cursor-pointer truncate"
                                    style={{
                                      borderColor: active ? 'var(--ink)' : 'var(--rule)',
                                      background: active ? 'var(--paper-raised)' : 'transparent',
                                      color: 'var(--ink)',
                                    }}
                                  >
                                    {opt.id.charAt(0).toUpperCase() + opt.id.slice(1, 5)}
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                        )}

                        {/* Ollivanders Wand Summary & Studio Trigger */}
                        {wandProfile && onOpenWandStudio && (
                          <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b" style={{ borderColor: 'var(--rule)' }}>
                            <div className="min-w-0">
                              <span className="block text-xs font-medium" style={{ color: 'var(--ink)' }}>
                                Ollivanders Wand
                              </span>
                              <span className="block text-[11px] truncate" style={{ color: 'var(--ink-3)' }}>
                                {wandProfile.wood} · {wandProfile.core} · {wandProfile.length}
                              </span>
                            </div>
                            <button
                              type="button"
                              onClick={() => {
                                onClose();
                                onOpenWandStudio();
                              }}
                              className="folio-btn-outline !min-h-[30px] !px-2.5 text-xs"
                            >
                              <Wand2 className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>Customize wand</span>
                            </button>
                          </div>
                        )}

                        {/* Interactive Sorting Hat Mini-Quiz */}
                        <SortingHatQuiz
                          currentHouse={hogwartsHouse}
                          onSortedHouse={onSelectHogwartsHouse}
                        />
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </section>

          {/* 2. Daily Habits */}
          <section
            aria-labelledby="cp-habits-heading"
            className="pt-6 border-t"
            style={{ borderColor: 'var(--rule)' }}
          >
            <div className="flex items-baseline justify-between mb-1">
              <h3 id="cp-habits-heading" className="font-display text-lg">
                Daily habits ({habits.length}/{BLUEPRINT_LIMITS.HABITS_MAX})
              </h3>
              <button
                type="button"
                onClick={() => void onResetHabits()}
                className="inline-flex items-center gap-1 text-xs bg-transparent border-0 p-0 cursor-pointer"
                style={{ color: 'var(--ink-3)' }}
              >
                <RotateCcw className="w-3 h-3" aria-hidden="true" />
                <span>Defaults ({DEFAULT_HABITS.length})</span>
              </button>
            </div>
            <p className="text-xs mb-3" style={{ color: 'var(--ink-3)' }}>
              Customize the checklist that appears on Today’s page and in your consistency metrics.
            </p>

            <form onSubmit={handleAdd} className="flex items-center gap-2 mb-3">
              <label htmlFor="cp-new-habit" className="sr-only">
                Add daily habit
              </label>
              <input
                id="cp-new-habit"
                type="text"
                value={newHabit}
                maxLength={BLUEPRINT_LIMITS.ITEM_TEXT_MAX}
                onChange={(e) => {
                  setNewHabit(e.target.value);
                  if (habitError) setHabitError(null);
                }}
                placeholder="Add a habit (e.g. Morning stretch)"
                className="folio-input px-3 py-2 text-xs flex-1"
              />
              <button type="submit" className="folio-btn-outline !min-h-[36px] text-xs">
                <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Add</span>
              </button>
            </form>

            {habitError && (
              <p role="alert" className="text-xs mb-2" style={{ color: 'var(--vermilion-ink)' }}>
                {habitError}
              </p>
            )}

            <ul className="list-none p-0 m-0 border-t" style={{ borderColor: 'var(--rule)' }}>
              {habits.map((habit) => (
                <li
                  key={habit}
                  className="flex items-center justify-between gap-2 py-2 border-b text-sm"
                  style={{ borderColor: 'var(--rule)' }}
                >
                  <span>{habit}</span>
                  <button
                    type="button"
                    onClick={() => void onRemoveHabit(habit)}
                    disabled={habits.length <= 1}
                    aria-label={`Remove habit ${habit}`}
                    className="bg-transparent border-0 p-1 cursor-pointer disabled:opacity-30"
                    style={{ color: 'var(--ink-3)' }}
                  >
                    <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </li>
              ))}
            </ul>
          </section>

          {/* 3. Cloud Sync Account */}
          <section
            aria-labelledby="cp-sync-heading"
            className="pt-6 border-t"
            style={{ borderColor: 'var(--rule)' }}
          >
            <h3 id="cp-sync-heading" className="font-display text-lg mb-1">
              Private cloud sync
            </h3>
            {user ? (
              <div className="flex flex-col gap-3">
                <p className="text-xs" style={{ color: 'var(--ink-2)' }}>
                  Signed in as <strong>{user.displayName || 'Google user'}</strong>. Your entries and habits sync privately to your Firestore account.
                </p>
                <div className="flex flex-wrap items-center gap-2">
                  {localUnsyncedCount > 0 && (
                    <button
                      type="button"
                      onClick={() => void onImportLocalToCloud()}
                      className="folio-btn-outline text-xs"
                    >
                      Import {localUnsyncedCount} local entries to cloud
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={onSignOut}
                    className="folio-btn-outline text-xs"
                  >
                    <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Sign out</span>
                  </button>
                </div>
              </div>
            ) : (
              <div className="flex flex-col gap-3">
                <p className="text-xs" style={{ color: 'var(--ink-2)' }}>
                  Currently saving on this device. Sign in with Google to back up your journal privately across sessions and devices.
                </p>
                <div>
                  <button
                    type="button"
                    onClick={onSignIn}
                    disabled={authLoading}
                    className="folio-btn-primary text-xs"
                  >
                    <LogIn className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{authLoading ? 'Signing in…' : 'Sign in with Google'}</span>
                  </button>
                </div>
              </div>
            )}

            <div className="mt-4 pt-4 border-t flex items-center justify-between gap-3" style={{ borderColor: 'var(--rule)' }}>
              <span className="text-xs" style={{ color: 'var(--ink-3)' }}>
                Passcode lock, discreet mode &amp; encrypted backups
              </span>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenPrivacy();
                }}
                className="folio-btn-outline !min-h-[32px] text-xs"
              >
                <Shield className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Security &amp; privacy</span>
              </button>
            </div>
          </section>
        </div>
      </div>
    </dialog>
  );
};
