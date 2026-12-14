import React, { useEffect, useState } from 'react';
import { Pause, Play, RotateCcw, Timer, X } from 'lucide-react';

interface FocusSprintCardProps {
  completedSessions: number;
  onSessionComplete: (minutes: number) => void;
  onClose: () => void;
}

const PRESETS = [15, 25, 45] as const;

export const FocusSprintCard: React.FC<FocusSprintCardProps> = ({
  completedSessions,
  onSessionComplete,
  onClose,
}) => {
  const [durationMinutes, setDurationMinutes] = useState<number>(25);
  const [remainingSeconds, setRemainingSeconds] = useState<number>(25 * 60);
  const [running, setRunning] = useState<boolean>(false);

  const totalSeconds = durationMinutes * 60;
  const elapsedFraction =
    totalSeconds > 0 ? Math.min(1, Math.max(0, (totalSeconds - remainingSeconds) / totalSeconds)) : 0;

  useEffect(() => {
    if (!running) return;
    const id = window.setInterval(() => {
      setRemainingSeconds((prev) => {
        if (prev <= 1) {
          window.clearInterval(id);
          setRunning(false);
          onSessionComplete(durationMinutes);
          return durationMinutes * 60;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [running, durationMinutes, onSessionComplete]);

  const mins = Math.floor(remainingSeconds / 60);
  const secs = remainingSeconds % 60;
  const formatted = `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;

  const handleSelectPreset = (minutes: number) => {
    setRunning(false);
    setDurationMinutes(minutes);
    setRemainingSeconds(minutes * 60);
  };

  const handleReset = () => {
    setRunning(false);
    setRemainingSeconds(durationMinutes * 60);
  };

  return (
    <aside
      aria-label="Focus sprint timer"
      data-testid="focus-sprint-card"
      className="border p-4 flex flex-col gap-3.5"
      style={{
        background: 'var(--paper-raised)',
        borderColor: 'var(--rule)',
      }}
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <Timer className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--violet-ink)' }} aria-hidden="true" />
          <h3 className="font-display text-base m-0 leading-tight" style={{ color: 'var(--ink)' }}>
            Focus timer
          </h3>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {completedSessions > 0 && (
            <span className="font-mono-tabular text-[11px]" style={{ color: 'var(--ink-3)' }}>
              {completedSessions} done
            </span>
          )}
          <button
            type="button"
            onClick={onClose}
            aria-label="Hide focus timer"
            className="bg-transparent border-0 p-1 cursor-pointer inline-flex items-center"
            style={{ color: 'var(--ink-3)' }}
          >
            <X className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Countdown Readout */}
      <div className="flex items-baseline justify-between gap-3">
        <span
          data-testid="focus-timer-readout"
          className="font-mono-tabular text-3xl font-medium tracking-tight leading-none"
          style={{ color: 'var(--ink)' }}
        >
          {formatted}
        </span>
        <span className="text-xs font-mono-tabular" style={{ color: 'var(--ink-3)' }}>
          {running ? 'In session' : `${durationMinutes}m sprint`}
        </span>
      </div>

      {/* Minimal Hairline Progress */}
      <div
        aria-hidden="true"
        className="w-full h-1 overflow-hidden"
        style={{ background: 'var(--neutral-data)' }}
      >
        <div
          className="h-full origin-left transition-transform duration-300"
          style={{
            background: 'var(--violet)',
            transform: `scaleX(${elapsedFraction})`,
          }}
        />
      </div>

      {/* Preset Selector */}
      <div className="folio-seg-group w-full" role="group" aria-label="Focus sprint duration">
        {PRESETS.map((minutes) => (
          <button
            key={minutes}
            type="button"
            aria-pressed={durationMinutes === minutes}
            onClick={() => handleSelectPreset(minutes)}
            className="folio-seg-btn flex-1 !min-h-[30px] !px-2 text-xs font-mono-tabular"
          >
            {minutes}m
          </button>
        ))}
      </div>

      {/* Primary Controls */}
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => setRunning((prev) => !prev)}
          className="folio-btn-primary flex-1 !min-h-[34px] text-xs"
        >
          {running ? (
            <>
              <Pause className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Pause</span>
            </>
          ) : (
            <>
              <Play className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Start focus</span>
            </>
          )}
        </button>

        <button
          type="button"
          onClick={handleReset}
          aria-label="Reset focus timer"
          className="folio-btn-outline !min-h-[34px] !px-2.5 text-xs"
        >
          <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Reset</span>
        </button>
      </div>
    </aside>
  );
};
