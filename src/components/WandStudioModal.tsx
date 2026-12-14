import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Check, RotateCcw, Sparkles, Wand2, X } from 'lucide-react';
import type { HogwartsHouse } from '../types/journal';
import {
  WAND_CEREMONY_QUESTIONS,
  WAND_CORES,
  WAND_FLEXIBILITIES,
  WAND_LENGTHS,
  WAND_SPARK_COLORS,
  WAND_WOODS,
  computeCeremonyWand,
  getEffectiveWandProfile,
  type CustomWandConfig,
  type WandCeremonyQuestion,
} from '../utils/hogwartsExtras';
import { getHogwartsHouseDef } from '../utils/hogwarts';

interface WandStudioModalProps {
  open: boolean;
  house: HogwartsHouse;
  currentConfig: CustomWandConfig | null;
  onSave: (config: CustomWandConfig | null) => void;
  onClose: () => void;
}

export const WandStudioModal: React.FC<WandStudioModalProps> = ({
  open,
  house,
  currentConfig,
  onSave,
  onClose,
}) => {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [mode, setMode] = useState<'craft' | 'ceremony'>('craft');
  const [answers, setAnswers] = useState<Partial<Record<WandCeremonyQuestion['id'], string>>>({});
  const [ceremonyComplete, setCeremonyComplete] = useState(false);

  const initialDraft = useMemo<CustomWandConfig>(() => {
    if (currentConfig) return currentConfig;
    const base = getEffectiveWandProfile(house, null);
    const matchingWood = WAND_WOODS.find(
      (w) => w.name.toLowerCase() === base.wood.toLowerCase()
    );
    const matchingCore = WAND_CORES.find(
      (c) => c.name.toLowerCase() === base.core.toLowerCase()
    );
    return {
      woodId: matchingWood?.id ?? WAND_WOODS[0].id,
      coreId: matchingCore?.id ?? WAND_CORES[0].id,
      length: WAND_LENGTHS.includes(base.length) ? base.length : '11″',
      flexibility: base.flexibility,
      sparkHex: base.tipGlowHex,
    };
  }, [currentConfig, house]);

  const [draft, setDraft] = useState<CustomWandConfig>(initialDraft);

  useEffect(() => {
    if (open) {
      setDraft(initialDraft);
      setAnswers({});
      setCeremonyComplete(false);
    }
  }, [open, initialDraft]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  const previewProfile = useMemo(
    () => getEffectiveWandProfile(house, draft),
    [house, draft]
  );
  const houseDef = getHogwartsHouseDef(house);

  const allQuestionsAnswered = WAND_CEREMONY_QUESTIONS.every((q) => Boolean(answers[q.id]));

  const handleRunCeremony = () => {
    if (!allQuestionsAnswered) return;
    const matched = computeCeremonyWand(answers, house);
    setDraft(matched);
    setCeremonyComplete(true);
  };

  const handleSave = () => {
    onSave(draft);
    onClose();
  };

  const handleResetToHouseDefault = () => {
    onSave(null);
    onClose();
  };

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="wand-studio-title"
      className="folio-dialog !max-w-[720px]"
      onClose={onClose}
      onClick={(e) => {
        if (e.target === dialogRef.current) onClose();
      }}
      data-testid="wand-studio-modal"
    >
      <div className="flex flex-col max-h-[calc(100dvh-48px)]">
        {/* Header */}
        <div
          className="flex items-start justify-between gap-4 px-6 py-4 border-b shrink-0"
          style={{ borderColor: 'var(--rule)', background: 'var(--paper-raised)' }}
        >
          <div>
            <p
              className="text-[11px] uppercase tracking-[0.14em] font-medium m-0 mb-1"
              style={{ color: 'var(--violet-ink)' }}
            >
              Ollivanders · Makers of Fine Wands since 382 B.C.
            </p>
            <h2
              id="wand-studio-title"
              className="font-display text-2xl leading-tight m-0"
              style={{ color: 'var(--ink)' }}
            >
              Custom Wand Studio
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close Wand Studio"
            className="folio-btn-outline !min-h-[34px] !px-2.5"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {/* Scrollable body */}
        <div className="overflow-y-auto px-6 py-5 space-y-5">
          {/* Live Interactive Wand Showcase */}
          <div
            className="p-5 border relative overflow-hidden"
            style={{
              background:
                'linear-gradient(135deg, var(--house-cover-deep) 0%, var(--band) 100%)',
              borderColor: 'color-mix(in srgb, var(--house-metal) 55%, var(--rule))',
              color: '#FAF3E3',
            }}
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
              <div>
                <p
                  className="text-[11px] uppercase tracking-[0.14em] m-0"
                  style={{ color: 'var(--house-metal-soft)' }}
                >
                  {previewProfile.wood} wood · {previewProfile.core}
                </p>
                <p className="text-sm font-medium m-0 mt-0.5 text-[#FAF3E3]">
                  {previewProfile.length} · {previewProfile.flexibility}
                </p>
              </div>
              <span
                className="font-mono text-[11px] opacity-90"
                style={{ color: 'var(--house-metal-soft)' }}
              >
                {houseDef.name} registry
              </span>
            </div>

            {/* Detailed Horizontal SVG Wand */}
            <div className="py-2 flex items-center justify-center">
              <svg
                viewBox="0 0 560 76"
                className="w-full max-w-[500px] h-[64px] overflow-visible"
                role="img"
                aria-label={`${previewProfile.wood} wand with ${previewProfile.core} core`}
              >
                <defs>
                  <radialGradient id="wand-studio-spark-glow" cx="50%" cy="50%" r="50%">
                    <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.95" />
                    <stop offset="40%" stopColor={previewProfile.tipGlowHex} stopOpacity="0.72" />
                    <stop offset="100%" stopColor={previewProfile.tipGlowHex} stopOpacity="0" />
                  </radialGradient>
                  <linearGradient id="wand-studio-shaft" x1="0%" y1="0%" x2="0%" y2="100%">
                    <stop offset="0%" stopColor={previewProfile.shaftHex} />
                    <stop offset="55%" stopColor={previewProfile.shaftHex} />
                    <stop offset="100%" stopColor={previewProfile.handleHex} />
                  </linearGradient>
                </defs>

                {/* Pommel & Carved Grip */}
                <ellipse cx="44" cy="38" rx="9" ry="7.5" fill={previewProfile.handleHex} />
                <path
                  d="M44 31 C68 30 112 31 152 33 L152 43 C112 45 68 46 44 45 Z"
                  fill={previewProfile.handleHex}
                />
                {/* Fine grip carving lines */}
                <line x1="70" y1="31.5" x2="70" y2="44.5" stroke="var(--house-metal-soft)" strokeOpacity="0.35" strokeWidth="1.2" />
                <line x1="94" y1="31.8" x2="94" y2="44.2" stroke="var(--house-metal-soft)" strokeOpacity="0.35" strokeWidth="1.2" />
                <line x1="118" y1="32.2" x2="118" y2="43.8" stroke="var(--house-metal-soft)" strokeOpacity="0.35" strokeWidth="1.2" />

                {/* Metallic Collar Ring */}
                <rect
                  x="148"
                  y="31.5"
                  width="11"
                  height="13"
                  rx="2.5"
                  fill="var(--house-metal)"
                />
                <rect
                  x="151"
                  y="31.5"
                  width="3"
                  height="13"
                  fill="var(--house-metal-soft)"
                  opacity="0.75"
                />

                {/* Tapered Wooden Shaft */}
                <path
                  d="M159 33.2 L488 36.2 C492 36.3 494 37 494 38 C494 39 492 39.7 488 39.8 L159 42.8 Z"
                  fill="url(#wand-studio-shaft)"
                />
                {/* Subtle shaft highlight */}
                <line
                  x1="164"
                  y1="35.3"
                  x2="482"
                  y2="37.2"
                  stroke="#FFFFFF"
                  strokeOpacity="0.22"
                  strokeWidth="1.1"
                  strokeLinecap="round"
                />

                {/* Wand Tip Spark Glow */}
                <circle cx="496" cy="38" r="28" fill="url(#wand-studio-spark-glow)" />
                <path
                  d="M496 20 L499.5 34.5 L514 38 L499.5 41.5 L496 56 L492.5 41.5 L478 38 L492.5 34.5 Z"
                  fill="#FFF9E6"
                />
                <circle cx="516" cy="27" r="2" fill={previewProfile.tipGlowHex} opacity="0.85" />
                <circle cx="523" cy="44" r="1.5" fill="#FFFFFF" opacity="0.75" />
                <circle cx="481" cy="24" r="1.4" fill={previewProfile.tipGlowHex} opacity="0.7" />
              </svg>
            </div>

            <p className="text-xs m-0 mt-2 opacity-90 leading-relaxed">
              {previewProfile.woodLore} {previewProfile.coreLore}
            </p>
          </div>

          {/* Mode Toggle: Manual Craft vs. Wand Ceremony */}
          <div
            className="grid grid-cols-2 border"
            style={{ borderColor: 'var(--rule)' }}
            role="tablist"
            aria-label="Wand studio mode"
          >
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'craft'}
              onClick={() => setMode('craft')}
              className="py-2 px-3 text-xs font-medium cursor-pointer transition-colors"
              style={{
                background: mode === 'craft' ? 'var(--violet)' : 'var(--paper-raised)',
                color: mode === 'craft' ? 'var(--on-violet)' : 'var(--ink-2)',
              }}
              data-testid="wand-tab-craft"
            >
              Craft manually
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'ceremony'}
              onClick={() => setMode('ceremony')}
              className="py-2 px-3 text-xs font-medium cursor-pointer transition-colors border-l"
              style={{
                borderColor: 'var(--rule)',
                background: mode === 'ceremony' ? 'var(--violet)' : 'var(--paper-raised)',
                color: mode === 'ceremony' ? 'var(--on-violet)' : 'var(--ink-2)',
              }}
              data-testid="wand-tab-ceremony"
            >
              Let the wand choose you
            </button>
          </div>

          {mode === 'craft' ? (
            <div className="space-y-5">
              {/* Wood Selection */}
              <div>
                <p className="text-xs font-semibold m-0 mb-2" style={{ color: 'var(--ink)' }}>
                  Wand Wood
                </p>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {WAND_WOODS.map((wood) => {
                    const selected = draft.woodId === wood.id;
                    return (
                      <button
                        key={wood.id}
                        type="button"
                        onClick={() => setDraft((prev) => ({ ...prev, woodId: wood.id }))}
                        aria-pressed={selected}
                        className="text-left px-3 py-2 border cursor-pointer transition-colors"
                        style={{
                          background: selected ? 'var(--paper-raised)' : 'var(--paper)',
                          borderColor: selected ? 'var(--violet)' : 'var(--rule)',
                        }}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-semibold" style={{ color: 'var(--ink)' }}>
                            {wood.name}
                          </span>
                          <span
                            className="w-3.5 h-3.5 border shrink-0"
                            style={{
                              background: `linear-gradient(135deg, ${wood.shaftHex} 50%, ${wood.handleHex} 50%)`,
                              borderColor: 'var(--rule)',
                            }}
                            aria-hidden="true"
                          />
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Core Selection */}
              <div>
                <p className="text-xs font-semibold m-0 mb-2" style={{ color: 'var(--ink)' }}>
                  Magical Core
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {WAND_CORES.map((core) => {
                    const selected = draft.coreId === core.id;
                    return (
                      <button
                        key={core.id}
                        type="button"
                        onClick={() =>
                          setDraft((prev) => ({
                            ...prev,
                            coreId: core.id,
                            sparkHex: core.defaultSparkHex,
                          }))
                        }
                        aria-pressed={selected}
                        className="text-left px-3 py-2.5 border cursor-pointer transition-colors"
                        style={{
                          background: selected ? 'var(--paper-raised)' : 'var(--paper)',
                          borderColor: selected ? 'var(--violet)' : 'var(--rule)',
                        }}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-semibold" style={{ color: 'var(--ink)' }}>
                            {core.name}
                          </span>
                          {selected && (
                            <Check className="w-3.5 h-3.5" style={{ color: 'var(--violet-ink)' }} />
                          )}
                        </div>
                        <p className="text-[11px] m-0 mt-1" style={{ color: 'var(--ink-3)' }}>
                          {core.lore}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Length & Flexibility */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="wand-length-select"
                    className="block text-xs font-semibold mb-1.5"
                    style={{ color: 'var(--ink)' }}
                  >
                    Length
                  </label>
                  <select
                    id="wand-length-select"
                    value={draft.length}
                    onChange={(e) => setDraft((prev) => ({ ...prev, length: e.target.value }))}
                    className="w-full px-3 py-2 text-xs border bg-[var(--paper)] text-[var(--ink)]"
                    style={{ borderColor: 'var(--rule)' }}
                  >
                    {WAND_LENGTHS.map((len) => (
                      <option key={len} value={len}>
                        {len}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="wand-flexibility-select"
                    className="block text-xs font-semibold mb-1.5"
                    style={{ color: 'var(--ink)' }}
                  >
                    Flexibility
                  </label>
                  <select
                    id="wand-flexibility-select"
                    value={draft.flexibility}
                    onChange={(e) =>
                      setDraft((prev) => ({ ...prev, flexibility: e.target.value }))
                    }
                    className="w-full px-3 py-2 text-xs border bg-[var(--paper)] text-[var(--ink)]"
                    style={{ borderColor: 'var(--rule)' }}
                  >
                    {WAND_FLEXIBILITIES.map((flex) => (
                      <option key={flex} value={flex}>
                        {flex}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Tip Spark Glow Color */}
              <div>
                <p className="text-xs font-semibold m-0 mb-2" style={{ color: 'var(--ink)' }}>
                  Wand-Tip Spark &amp; Cursor Glow
                </p>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {WAND_SPARK_COLORS.map((spark) => {
                    const selected =
                      draft.sparkHex.toLowerCase() === spark.hex.toLowerCase();
                    return (
                      <button
                        key={spark.id}
                        type="button"
                        onClick={() => setDraft((prev) => ({ ...prev, sparkHex: spark.hex }))}
                        aria-pressed={selected}
                        className="flex items-center gap-2 px-3 py-2 border cursor-pointer text-left"
                        style={{
                          background: selected ? 'var(--paper-raised)' : 'var(--paper)',
                          borderColor: selected ? 'var(--violet)' : 'var(--rule)',
                        }}
                      >
                        <span
                          className="w-3.5 h-3.5 rounded-full shrink-0 border"
                          style={{
                            background: spark.hex,
                            borderColor: 'rgba(0,0,0,0.2)',
                          }}
                          aria-hidden="true"
                        />
                        <span className="text-xs" style={{ color: 'var(--ink)' }}>
                          {spark.name}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              <p className="text-xs m-0 leading-relaxed" style={{ color: 'var(--ink-2)' }}>
                Answer three brief questions from Ollivander’s fitting room. Your answers match a wood, core, length, and spark tint tailored to your craft.
              </p>

              {WAND_CEREMONY_QUESTIONS.map((q, qIdx) => (
                <fieldset
                  key={q.id}
                  className="p-3.5 border m-0 space-y-2"
                  style={{ borderColor: 'var(--rule)', background: 'var(--paper-raised)' }}
                >
                  <legend className="text-xs font-semibold px-1" style={{ color: 'var(--ink)' }}>
                    {qIdx + 1}. {q.prompt}
                  </legend>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {q.options.map((opt) => {
                      const picked = answers[q.id] === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => {
                            setAnswers((prev) => ({ ...prev, [q.id]: opt.id }));
                            setCeremonyComplete(false);
                          }}
                          aria-pressed={picked}
                          className="text-left px-3 py-2 border text-xs cursor-pointer transition-colors"
                          style={{
                            background: picked ? 'var(--paper-subtle)' : 'var(--paper)',
                            borderColor: picked ? 'var(--violet)' : 'var(--rule)',
                            color: 'var(--ink)',
                          }}
                          data-testid={`ceremony-${q.id}-${opt.id}`}
                        >
                          {opt.label}
                        </button>
                      );
                    })}
                  </div>
                </fieldset>
              ))}

              <div className="flex flex-wrap items-center justify-between gap-3">
                <button
                  type="button"
                  disabled={!allQuestionsAnswered}
                  onClick={handleRunCeremony}
                  className="folio-btn-primary text-xs disabled:opacity-45 disabled:cursor-not-allowed"
                  data-testid="wand-ceremony-reveal"
                >
                  <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Reveal my wand</span>
                </button>

                {ceremonyComplete && (
                  <p
                    className="text-xs font-medium m-0"
                    style={{ color: 'var(--violet-ink)' }}
                    role="status"
                  >
                    Matched: {previewProfile.wood}, {previewProfile.core}, {previewProfile.length} ({previewProfile.flexibility})
                  </p>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div
          className="px-6 py-3.5 border-t flex flex-wrap items-center justify-between gap-3 shrink-0"
          style={{ borderColor: 'var(--rule)', background: 'var(--paper-raised)' }}
        >
          <button
            type="button"
            onClick={handleResetToHouseDefault}
            className="folio-btn-outline text-xs"
          >
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Use House default</span>
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="folio-btn-outline text-xs"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleSave}
              className="folio-btn-primary text-xs"
              data-testid="wand-studio-save"
            >
              <Wand2 className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Save wand</span>
            </button>
          </div>
        </div>
      </div>
    </dialog>
  );
};
