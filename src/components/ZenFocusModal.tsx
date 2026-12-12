import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Check, Volume2, VolumeX, Wind, X } from 'lucide-react';
import { BLUEPRINT_LIMITS, type JournalEntry } from '../types/journal';
import { formatLongDate } from '../utils/analytics';
import {
  AmbientSoundEngine,
  SOUNDSCAPES,
  type SoundscapeId,
} from '../utils/ambientAudio';

interface ZenFocusModalProps {
  open: boolean;
  draft: JournalEntry;
  saving: boolean;
  onChangeField: <K extends keyof JournalEntry>(key: K, value: JournalEntry[K]) => void;
  onSave: () => Promise<boolean>;
  onClose: () => void;
}

type BreathPhase = 'inhale' | 'hold' | 'exhale';

const BREATH_CYCLE: { phase: BreathPhase; label: string; seconds: number; scale: number }[] = [
  { phase: 'inhale', label: 'Inhale gently', seconds: 4, scale: 1.24 },
  { phase: 'hold', label: 'Hold softly', seconds: 7, scale: 1.24 },
  { phase: 'exhale', label: 'Exhale slowly', seconds: 8, scale: 0.84 },
];

export const ZenFocusModal: React.FC<ZenFocusModalProps> = ({
  open,
  draft,
  saving,
  onChangeField,
  onSave,
  onClose,
}) => {
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const soundRef = useRef<AmbientSoundEngine | null>(null);

  const [soundMode, setSoundMode] = useState<SoundscapeId>('off');
  const [volume, setVolume] = useState(0.42);
  const [showBreath, setShowBreath] = useState(false);
  const [breathActive, setBreathActive] = useState(false);
  const [phaseIdx, setPhaseIdx] = useState(0);
  const [secondsLeft, setSecondsLeft] = useState(BREATH_CYCLE[0].seconds);
  const [completedCycles, setCompletedCycles] = useState(0);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  // Manage native dialog open/close + silence audio on close
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      dialog.showModal();
      setSavedNotice(null);
    } else if (!open && dialog.open) {
      dialog.close();
      setSoundMode('off');
      setBreathActive(false);
      soundRef.current?.setMode('off');
    }
  }, [open]);

  // Clean up Web Audio context on unmount
  useEffect(() => {
    return () => {
      soundRef.current?.dispose();
      soundRef.current = null;
    };
  }, []);

  // 4-7-8 calm breathing countdown loop
  useEffect(() => {
    if (!open || !showBreath || !breathActive) return;
    const timer = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev > 1) return prev - 1;
        setPhaseIdx((currIdx) => {
          const nextIdx = (currIdx + 1) % BREATH_CYCLE.length;
          if (nextIdx === 0) {
            setCompletedCycles((c) => c + 1);
          }
          setSecondsLeft(BREATH_CYCLE[nextIdx].seconds);
          return nextIdx;
        });
        return prev;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [open, showBreath, breathActive]);

  const handleSelectSound = (next: SoundscapeId) => {
    if (!soundRef.current) {
      soundRef.current = new AmbientSoundEngine();
    }
    soundRef.current.setVolume(volume);
    soundRef.current.setMode(next);
    setSoundMode(next);
  };

  const handleVolumeChange = (nextVol: number) => {
    setVolume(nextVol);
    soundRef.current?.setVolume(nextVol);
  };

  const handleToggleBreathPanel = () => {
    setShowBreath((prev) => {
      const next = !prev;
      if (next) {
        setPhaseIdx(0);
        setSecondsLeft(BREATH_CYCLE[0].seconds);
        setBreathActive(true);
      } else {
        setBreathActive(false);
      }
      return next;
    });
  };

  const handleSaveInsideZen = async () => {
    const ok = await onSave();
    if (ok) {
      setSavedNotice('Page saved');
      window.setTimeout(() => setSavedNotice(null), 2400);
    }
  };

  const wordCount = useMemo(
    () => (draft.body.trim() ? draft.body.trim().split(/\s+/).length : 0),
    [draft.body]
  );
  const readingMinutes = Math.max(1, Math.round(wordCount / 200));
  const currentBreath = BREATH_CYCLE[phaseIdx] ?? BREATH_CYCLE[0];

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="zen-focus-title"
      className="folio-dialog !max-w-none !w-screen !h-[100dvh] !max-h-[100dvh] !m-0 !border-0"
      style={{ background: 'var(--paper)', color: 'var(--ink)' }}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
    >
      <div className="h-full flex flex-col">
        {/* Serene Top Sanctuary Bar */}
        <header
          className="px-4 sm:px-8 h-14 border-b flex items-center justify-between gap-3 shrink-0"
          style={{ borderColor: 'var(--rule)', background: 'var(--paper-raised)' }}
        >
          <div className="flex items-center gap-3 min-w-0">
            <h2
              id="zen-focus-title"
              className="font-display text-base sm:text-lg truncate"
              style={{ color: 'var(--ink)' }}
            >
              Zen Focus Studio
            </h2>
            <span aria-hidden="true" className="hidden sm:inline" style={{ color: 'var(--ink-3)' }}>
              ·
            </span>
            <span className="hidden sm:inline text-xs truncate" style={{ color: 'var(--ink-3)' }}>
              {formatLongDate(draft.date)}
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleToggleBreathPanel}
              aria-pressed={showBreath}
              className="folio-btn-outline !min-h-[34px] text-xs"
              style={
                showBreath
                  ? {
                      borderColor: 'var(--violet)',
                      background: 'var(--violet)',
                      color: 'var(--on-violet)',
                    }
                  : undefined
              }
            >
              <Wind className="w-3.5 h-3.5" aria-hidden="true" />
              <span>4-7-8 Breath</span>
            </button>

            <button
              type="button"
              onClick={() => void handleSaveInsideZen()}
              disabled={saving}
              className="folio-btn-primary !min-h-[34px] !px-3.5 text-xs"
            >
              <Check className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{saving ? 'Saving…' : savedNotice ?? 'Save page'}</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              className="folio-btn-outline !min-h-[34px] !px-2.5 text-xs"
              aria-label="Exit Zen Focus Studio"
            >
              <X className="w-3.5 h-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">Exit</span>
            </button>
          </div>
        </header>

        {/* Ambient Soundscape Bar */}
        <div
          className="px-4 sm:px-8 py-2.5 border-b flex flex-wrap items-center justify-between gap-3 shrink-0"
          style={{ borderColor: 'var(--rule)', background: 'var(--paper-subtle)' }}
        >
          <div className="flex flex-wrap items-center gap-2">
            <span
              className="inline-flex items-center gap-1.5 text-xs font-medium mr-1"
              style={{ color: 'var(--ink-2)' }}
            >
              {soundMode === 'off' ? (
                <VolumeX className="w-3.5 h-3.5" aria-hidden="true" />
              ) : (
                <Volume2 className="w-3.5 h-3.5" style={{ color: 'var(--violet-ink)' }} aria-hidden="true" />
              )}
              <span>Ambience</span>
            </span>

            <div className="folio-seg-group" role="group" aria-label="Ambient soundscape">
              {SOUNDSCAPES.map((scape) => (
                <button
                  key={scape.id}
                  type="button"
                  aria-pressed={soundMode === scape.id}
                  onClick={() => handleSelectSound(scape.id)}
                  className="folio-seg-btn !min-h-[30px] !px-2.5 text-xs"
                  title={scape.description}
                >
                  {scape.label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center gap-4 text-xs" style={{ color: 'var(--ink-3)' }}>
            {soundMode !== 'off' && (
              <label className="inline-flex items-center gap-2">
                <span>Level</span>
                <input
                  type="range"
                  min={0.05}
                  max={1}
                  step={0.05}
                  value={volume}
                  onChange={(e) => handleVolumeChange(Number(e.target.value))}
                  aria-label="Ambience volume"
                  className="folio-range w-24"
                />
              </label>
            )}
            <span className="font-mono-tabular">
              {wordCount} {wordCount === 1 ? 'word' : 'words'} · {readingMinutes} min read
            </span>
          </div>
        </div>

        {/* Centered Calm Writing Canvas */}
        <div className="flex-1 overflow-y-auto px-5 sm:px-8 py-8 sm:py-10">
          <div className="max-w-2xl mx-auto flex flex-col gap-6">
            {/* Optional 4-7-8 Guided Breathing Pacer */}
            {showBreath && (
              <section
                aria-label="Guided 4-7-8 breathing exercise"
                className="p-5 border flex flex-col sm:flex-row items-center justify-between gap-5"
                style={{
                  background: 'var(--paper-raised)',
                  borderColor: 'var(--rule)',
                  borderRadius: '10px',
                }}
              >
                <div className="flex items-center gap-5">
                  <div className="w-16 h-16 flex items-center justify-center shrink-0">
                    <div
                      aria-hidden="true"
                      className="w-11 h-11 rounded-full flex items-center justify-center transition-transform duration-1000 ease-in-out"
                      style={{
                        background: 'color-mix(in srgb, var(--violet) 16%, transparent)',
                        border: '2px solid var(--violet)',
                        transform: breathActive ? `scale(${currentBreath.scale})` : 'scale(1)',
                      }}
                    >
                      <span
                        className="font-mono-tabular text-sm font-semibold"
                        style={{ color: 'var(--violet-ink)' }}
                      >
                        {secondsLeft}
                      </span>
                    </div>
                  </div>
                  <div>
                    <p className="font-display text-lg leading-snug" style={{ color: 'var(--ink)' }}>
                      {breathActive ? currentBreath.label : 'Paused'}
                    </p>
                    <p className="text-xs mt-0.5" style={{ color: 'var(--ink-3)' }}>
                      4s inhale · 7s hold · 8s exhale
                      {completedCycles > 0
                        ? ` · ${completedCycles} ${completedCycles === 1 ? 'cycle' : 'cycles'} complete`
                        : ''}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setBreathActive((v) => !v)}
                    className="folio-btn-outline !min-h-[32px] text-xs"
                  >
                    {breathActive ? 'Pause' : 'Resume'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setPhaseIdx(0);
                      setSecondsLeft(BREATH_CYCLE[0].seconds);
                      setCompletedCycles(0);
                      setBreathActive(true);
                    }}
                    className="folio-btn-outline !min-h-[32px] text-xs"
                  >
                    Restart
                  </button>
                </div>
              </section>
            )}

            {/* Distraction-free Headline + Open Reflection */}
            <div className="flex flex-col gap-5">
              <div>
                <label htmlFor="zen-entry-title" className="sr-only">
                  Headline for the day
                </label>
                <input
                  id="zen-entry-title"
                  type="text"
                  maxLength={BLUEPRINT_LIMITS.TITLE_MAX}
                  value={draft.title}
                  onChange={(e) => onChangeField('title', e.target.value)}
                  placeholder="Give today a quiet headline…"
                  className="w-full bg-transparent border-0 border-b pb-3 font-display text-2xl sm:text-3xl leading-tight focus:outline-none"
                  style={{
                    borderColor: 'var(--rule)',
                    color: 'var(--ink)',
                  }}
                />
              </div>

              <div>
                <label htmlFor="zen-entry-body" className="sr-only">
                  Daily reflection
                </label>
                <textarea
                  id="zen-entry-body"
                  rows={12}
                  maxLength={BLUEPRINT_LIMITS.BODY_MAX}
                  value={draft.body}
                  onChange={(e) => onChangeField('body', e.target.value)}
                  placeholder="Let the page hold whatever is on your mind today—unhurried, private, and completely yours…"
                  className="folio-textarea px-4 py-3.5 min-h-[320px] resize-y text-base leading-relaxed"
                />
              </div>

              <div>
                <label
                  htmlFor="zen-entry-highlight"
                  className="block text-xs font-medium mb-1.5"
                  style={{ color: 'var(--ink-3)' }}
                >
                  One highlight worth keeping
                </label>
                <input
                  id="zen-entry-highlight"
                  type="text"
                  maxLength={BLUEPRINT_LIMITS.HIGHLIGHT_MAX}
                  value={draft.highlight}
                  onChange={(e) => onChangeField('highlight', e.target.value)}
                  placeholder="A small moment of gratitude or clarity from today…"
                  className="folio-input px-3.5 py-2.5 text-sm"
                />
              </div>
            </div>
          </div>
        </div>
      </div>
    </dialog>
  );
};
