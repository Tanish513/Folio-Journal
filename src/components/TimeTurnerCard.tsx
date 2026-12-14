import React, { useEffect, useState } from 'react';
import { ChevronDown, ChevronUp, Pause, Play, RotateCcw } from 'lucide-react';
import type { HogwartsHouse } from '../types/journal';
import {
  TIME_TURNER_PRESETS,
  formatTimerClock,
  type TimeTurnerPreset,
} from '../utils/hogwartsExtras';
import { getHogwartsHouseDef } from '../utils/hogwarts';

interface TimeTurnerCardProps {
  house: HogwartsHouse;
  completedSessions: number;
  onSessionComplete: (minutes: number) => void;
}

export const TimeTurnerCard: React.FC<TimeTurnerCardProps> = ({
  house,
  completedSessions,
  onSessionComplete,
}) => {
  const [expanded, setExpanded] = useState(false);
  const [preset, setPreset] = useState<TimeTurnerPreset>(TIME_TURNER_PRESETS[2]); // 25m default
  const [remainingSeconds, setRemainingSeconds] = useState(TIME_TURNER_PRESETS[2].minutes * 60);
  const [running, setRunning] = useState(false);
  const [justCompleted, setJustCompleted] = useState(false);

  const totalSeconds = preset.minutes * 60;
  const progress = totalSeconds > 0 ? Math.max(0, Math.min(1, 1 - remainingSeconds / totalSeconds)) : 0;
  const houseDef = getHogwartsHouseDef(house);

  useEffect(() => {
    if (!running) return;
    const id = window.setInterval(() => {
      setRemainingSeconds((prev) => {
        if (prev <= 1) {
          window.clearInterval(id);
          setRunning(false);
          setJustCompleted(true);
          onSessionComplete(preset.minutes);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [running, onSessionComplete, preset.minutes]);

  const handleSelectPreset = (next: TimeTurnerPreset) => {
    setRunning(false);
    setJustCompleted(false);
    setPreset(next);
    setRemainingSeconds(next.minutes * 60);
  };

  const handleToggleRun = () => {
    if (remainingSeconds === 0) {
      setRemainingSeconds(preset.minutes * 60);
      setJustCompleted(false);
      setRunning(true);
      return;
    }
    setJustCompleted(false);
    setRunning((prev) => !prev);
  };

  const handleReset = () => {
    setRunning(false);
    setJustCompleted(false);
    setRemainingSeconds(preset.minutes * 60);
  };

  // Dynamic sand heights inside the miniature hourglass (0..18px)
  const topSandHeight = Math.max(1, (1 - progress) * 16);
  const bottomSandHeight = Math.max(1, progress * 16);

  return (
    <section
      className="border border-[var(--rule)] bg-[var(--paper-raised)] p-4 sm:p-5 hogwarts-timeturner-card"
      aria-label="Time-Turner focus timer"
      data-testid="time-turner-card"
    >
      {/* Compact Header Row (always visible) */}
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => setExpanded((prev) => !prev)}
          className="flex items-center gap-2.5 text-left min-w-0 group focus:outline-none"
          aria-expanded={expanded}
          data-testid="time-turner-toggle"
        >
          <span
            className={`w-8 h-8 rounded-full border border-[var(--house-metal)]/60 bg-[var(--paper-subtle)] flex items-center justify-center shrink-0 transition-transform ${
              running ? 'hogwarts-timeturner-ring--active' : ''
            }`}
            aria-hidden="true"
          >
            <svg viewBox="0 0 32 32" className="w-5 h-5" fill="none">
              <circle cx="16" cy="16" r="13" stroke="var(--house-metal)" strokeWidth="1.4" />
              <circle cx="16" cy="16" r="9.5" stroke="var(--house-metal)" strokeWidth="1" strokeDasharray="2 1.8" />
              <path
                d="M12.5 10h7l-2.6 5.2a1.2 1.2 0 000 1.6L19.5 22h-7l2.6-5.2a1.2 1.2 0 000-1.6L12.5 10z"
                stroke="var(--house-metal)"
                strokeWidth="1.2"
                fill="color-mix(in srgb, var(--house-metal) 18%, transparent)"
              />
            </svg>
          </span>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <h3 className="text-[14px] font-medium text-[var(--ink)] truncate">
                Time-Turner Focus
              </h3>
              <span className="text-[var(--ink-3)] group-hover:text-[var(--ink)] transition-colors">
                {expanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
              </span>
            </div>
            <p className="font-mono text-[10px] text-[var(--ink-3)] truncate">
              {running
                ? `${preset.subtitle} · Turning`
                : `${completedSessions} ${completedSessions === 1 ? 'sprint' : 'sprints'} · +25 pts each`}
            </p>
          </div>
        </button>

        <div className="flex items-center gap-1.5 shrink-0">
          <span
            className="font-mono text-[14px] font-semibold tabular-nums text-[var(--ink)]"
            data-testid="time-turner-clock"
          >
            {formatTimerClock(remainingSeconds)}
          </span>
          <button
            type="button"
            onClick={handleToggleRun}
            className={`w-7 h-7 flex items-center justify-center border transition-colors ${
              running
                ? 'border-[var(--vermilion)] bg-[var(--vermilion)] text-[var(--on-vermilion)]'
                : 'border-[var(--house-metal)]/70 bg-[var(--paper-subtle)] text-[var(--ink)] hover:border-[var(--house-metal)]'
            }`}
            title={running ? 'Pause focus timer' : 'Start focus timer'}
            aria-label={running ? 'Pause focus timer' : 'Start focus timer'}
            data-testid="time-turner-quick-play"
          >
            {running ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5 ml-0.5" />}
          </button>
        </div>
      </div>

      {/* Subtle thin progress rail when active or partially elapsed */}
      {(running || progress > 0) && (
        <div className="mt-3 h-1 bg-[var(--rule)] overflow-hidden" aria-hidden="true">
          <div
            className="h-full bg-[var(--house-metal)] transition-[width] duration-700"
            style={{ width: `${Math.round(progress * 100)}%` }}
          />
        </div>
      )}

      {/* Celebratory completion notice */}
      {justCompleted && (
        <div
          className="mt-3 px-3 py-2 border border-[var(--house-metal)]/60 bg-[var(--paper-subtle)] flex items-center justify-between gap-2 text-[12px]"
          role="status"
          data-testid="time-turner-complete-banner"
        >
          <span className="text-[var(--ink)]">
            Sprint complete · <strong className="text-[var(--violet-ink)]">+25 {houseDef.name} pts</strong>
          </span>
          <button
            type="button"
            onClick={handleReset}
            className="font-mono text-[10px] uppercase tracking-wider text-[var(--ink-2)] hover:text-[var(--ink)] underline"
          >
            Reset
          </button>
        </div>
      )}

      {/* Expanded Time-Turner Dial & Presets */}
      {expanded && (
        <div className="mt-4 pt-4 border-t border-[var(--rule)] space-y-4">
          <div className="flex items-center gap-4">
            {/* Brass Gimbal Time-Turner SVG */}
            <div className="relative w-24 h-24 shrink-0 flex items-center justify-center" aria-hidden="true">
              <svg viewBox="0 0 112 112" className="w-24 h-24 overflow-visible" fill="none">
                <defs>
                  <linearGradient id="tt-brass" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stopColor="#F0CF7A" />
                    <stop offset="50%" stopColor="var(--house-metal)" />
                    <stop offset="100%" stopColor="#8E6723" />
                  </linearGradient>
                  <clipPath id="tt-top-bulb">
                    <path d="M44 34 L68 34 L57.5 53 L54.5 53 Z" />
                  </clipPath>
                  <clipPath id="tt-bottom-bulb">
                    <path d="M54.5 59 L57.5 59 L68 78 L44 78 Z" />
                  </clipPath>
                </defs>

                {/* Outer gimbal ring */}
                <g className={running ? 'hogwarts-timeturner-outer' : ''} style={{ transformOrigin: '56px 56px' }}>
                  <circle cx="56" cy="56" r="50" stroke="url(#tt-brass)" strokeWidth="2.6" />
                  <circle cx="56" cy="56" r="45.5" stroke="url(#tt-brass)" strokeWidth="0.9" strokeDasharray="3 3" opacity="0.7" />
                  {/* Four cardinal brass rivets */}
                  <circle cx="56" cy="6" r="2.2" fill="url(#tt-brass)" />
                  <circle cx="56" cy="106" r="2.2" fill="url(#tt-brass)" />
                  <circle cx="6" cy="56" r="2.2" fill="url(#tt-brass)" />
                  <circle cx="106" cy="56" r="2.2" fill="url(#tt-brass)" />
                </g>

                {/* Inner counter-rotating ring */}
                <g className={running ? 'hogwarts-timeturner-inner' : ''} style={{ transformOrigin: '56px 56px' }}>
                  <circle cx="56" cy="56" r="36" stroke="url(#tt-brass)" strokeWidth="1.9" />
                  <circle cx="56" cy="56" r="31.5" stroke="url(#tt-brass)" strokeWidth="0.7" opacity="0.55" />
                </g>

                {/* Hourglass frame */}
                <path
                  d="M42 32 H70 M42 80 H70"
                  stroke="url(#tt-brass)"
                  strokeWidth="2.4"
                  strokeLinecap="round"
                />
                <path
                  d="M44 34 L68 34 L57.5 53 C56.8 54.4 56.8 57.6 57.5 59 L68 78 L44 78 L54.5 59 C55.2 57.6 55.2 54.4 54.5 53 Z"
                  fill="color-mix(in srgb, var(--paper-subtle) 75%, transparent)"
                  stroke="url(#tt-brass)"
                  strokeWidth="1.4"
                />

                {/* Top sand chamber */}
                <rect
                  x="43"
                  y={52 - topSandHeight}
                  width="26"
                  height={topSandHeight + 2}
                  fill="#E8C266"
                  opacity="0.88"
                  clipPath="url(#tt-top-bulb)"
                />
                {/* Bottom sand chamber */}
                <rect
                  x="43"
                  y={78 - bottomSandHeight}
                  width="26"
                  height={bottomSandHeight + 2}
                  fill="#D6A43F"
                  opacity="0.92"
                  clipPath="url(#tt-bottom-bulb)"
                />
                {/* Flowing sand thread while running */}
                {running && (
                  <line
                    x1="56"
                    y1="53"
                    x2="56"
                    y2="77"
                    stroke="#F4D788"
                    strokeWidth="1.2"
                    strokeDasharray="2 2"
                  />
                )}
              </svg>
            </div>

            <div className="min-w-0 flex-1 space-y-2.5">
              <div>
                <div className="font-mono text-[10px] uppercase tracking-[0.14em] text-[var(--ink-3)]">
                  {preset.subtitle}
                </div>
                <div className="font-mono text-[26px] leading-tight font-semibold tabular-nums text-[var(--ink)]">
                  {formatTimerClock(remainingSeconds)}
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleToggleRun}
                  className="folio-btn-primary text-[11px] py-1.5 px-3 flex-1 justify-center"
                  data-testid="time-turner-start-btn"
                >
                  {running ? (
                    <>
                      <Pause className="w-3.5 h-3.5" />
                      Pause
                    </>
                  ) : remainingSeconds < totalSeconds && remainingSeconds > 0 ? (
                    <>
                      <Play className="w-3.5 h-3.5" />
                      Resume
                    </>
                  ) : (
                    <>
                      <Play className="w-3.5 h-3.5" />
                      Start sprint
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={handleReset}
                  className="folio-btn-outline text-[11px] !min-h-[34px] py-1.5 px-2.5"
                  title="Reset timer"
                  aria-label="Reset timer"
                  data-testid="time-turner-reset-btn"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>

          {/* Preset selector row */}
          <div className="grid grid-cols-4 border border-[var(--rule)] divide-x divide-[var(--rule)]">
            {TIME_TURNER_PRESETS.map((item) => {
              const active = item.id === preset.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleSelectPreset(item)}
                  aria-pressed={active}
                  className={`py-1.5 font-mono text-[11px] transition-colors ${
                    active
                      ? 'bg-[var(--violet)] text-[var(--on-violet)] font-semibold'
                      : 'bg-transparent text-[var(--ink-2)] hover:text-[var(--ink)] hover:bg-[var(--paper-subtle)]'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </div>

          <p className="text-[11px] text-[var(--ink-3)] leading-relaxed">
            Finish a focused sprint to award <span className="font-mono text-[var(--ink-2)]">+25 pts</span> to {houseDef.name}’s Great Hall hourglass.
          </p>
        </div>
      )}
    </section>
  );
};
