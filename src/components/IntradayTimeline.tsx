import React, { useEffect, useState } from 'react';
import { ChevronDown, Plus, Trash2 } from 'lucide-react';
import {
  BLUEPRINT_LIMITS,
  ENERGY_LABELS,
  MOOD_LABELS,
  type IntradayLog,
} from '../types/journal';
import {
  createClientItemId,
  deriveDailyPulse,
  getCurrentTimeHHMM,
} from '../utils/rollups';

interface IntradayTimelineProps {
  logs: IntradayLog[];
  defaultMood: number;
  defaultEnergy: number;
  discreetMode: boolean;
  onChangeLogs: (nextLogs: IntradayLog[]) => void;
}

export const IntradayTimeline: React.FC<IntradayTimelineProps> = ({
  logs,
  defaultMood,
  defaultEnergy,
  discreetMode,
  onChangeLogs,
}) => {
  const [timeInput, setTimeInput] = useState<string>(() => getCurrentTimeHHMM());
  const [noteInput, setNoteInput] = useState('');
  const [moodInput, setMoodInput] = useState<number>(defaultMood || 4);
  const [energyInput, setEnergyInput] = useState<number>(defaultEnergy || 4);
  const [showPulseControls, setShowPulseControls] = useState(false);

  useEffect(() => {
    setMoodInput(defaultMood || 4);
    setEnergyInput(defaultEnergy || 4);
  }, [defaultMood, defaultEnergy]);

  const canAddMore = logs.length < BLUEPRINT_LIMITS.LOGS_MAX;
  const pulse = deriveDailyPulse(logs, defaultMood, defaultEnergy);

  const handleAddLog = () => {
    const cleanedNote = noteInput.trim().slice(0, BLUEPRINT_LIMITS.LOG_NOTE_MAX);
    if (!cleanedNote || !canAddMore) return;
    const validTime = BLUEPRINT_LIMITS.TIME_PATTERN.test(timeInput.trim())
      ? timeInput.trim()
      : getCurrentTimeHHMM();

    const newLog: IntradayLog = {
      id: createClientItemId('log'),
      time: validTime,
      note: cleanedNote,
      mood: moodInput,
      energy: energyInput,
    };

    const nextLogs = [...logs, newLog].sort(
      (a, b) => a.time.localeCompare(b.time) || a.id.localeCompare(b.id)
    );
    onChangeLogs(nextLogs);
    setNoteInput('');
    setTimeInput(getCurrentTimeHHMM());
  };

  const handleDeleteLog = (id: string) => {
    onChangeLogs(logs.filter((l) => l.id !== id));
  };

  return (
    <section
      aria-labelledby="journal-work-logs-heading"
      data-testid="journal-work-logs"
      className="hogwarts-levitate-card folio-ruled-surface border p-4 sm:p-5"
      style={{
        borderColor: 'var(--rule)',
        backgroundColor: 'var(--paper-raised)',
        ['--leviosa-delay' as string]: '180ms',
      }}
    >
      {/* Header */}
      <div className="flex flex-wrap items-baseline justify-between gap-2 mb-3">
        <div className="flex items-baseline gap-2.5">
          <h2
            id="journal-work-logs-heading"
            className="font-display text-xl leading-tight m-0"
            style={{ color: 'var(--ink)' }}
          >
            Work log
          </h2>
          <span className="font-mono-tabular text-xs" style={{ color: 'var(--ink-3)' }}>
            {logs.length} {logs.length === 1 ? 'entry' : 'entries'}
          </span>
        </div>

        {pulse.isDerivedFromLogs && (
          <span className="font-mono-tabular text-xs" style={{ color: 'var(--violet-ink)' }}>
            Day avg · Mood {pulse.moodAvg.toFixed(1)} · Energy {pulse.energyAvg.toFixed(1)}
          </span>
        )}
      </div>

      {/* Always-Ready Quick Log Bar */}
      {canAddMore && (
        <div className="mb-3">
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
            <label htmlFor="intraday-log-time" className="sr-only">
              Entry time
            </label>
            <input
              id="intraday-log-time"
              type="time"
              value={timeInput}
              onChange={(e) => setTimeInput(e.target.value)}
              className="folio-input sm:!w-[140px] !h-[38px] px-2.5 text-xs font-mono-tabular shrink-0"
            />

            <label htmlFor="intraday-log-note" className="sr-only">
              Timestamped work log note
            </label>
            <input
              id="intraday-log-note"
              type="text"
              value={noteInput}
              maxLength={BLUEPRINT_LIMITS.LOG_NOTE_MAX}
              onChange={(e) => setNoteInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleAddLog();
                }
              }}
              placeholder="Log a work update, decision, or checkpoint (press Enter)…"
              className="folio-input px-3 py-2 text-sm flex-1 min-w-0"
            />

            <button
              type="button"
              onClick={handleAddLog}
              disabled={noteInput.trim().length === 0}
              className="folio-btn-outline !min-h-[38px] !px-3.5 text-xs whitespace-nowrap shrink-0"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Log</span>
            </button>
          </div>

          <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
            <button
              type="button"
              aria-expanded={showPulseControls}
              onClick={() => setShowPulseControls((prev) => !prev)}
              className="inline-flex items-center gap-1 bg-transparent border-0 p-0 text-xs cursor-pointer"
              style={{ color: 'var(--ink-3)' }}
            >
              <span className="font-mono-tabular">
                Pulse for next log: Mood {moodInput}/5 · Energy {energyInput}/5
              </span>
              <ChevronDown
                className={`w-3.5 h-3.5 transition-transform duration-200 ${showPulseControls ? 'rotate-180' : ''}`}
                aria-hidden="true"
              />
            </button>
          </div>

          {showPulseControls && (
            <div
              className="mt-2 pt-2.5 border-t flex flex-wrap items-center gap-x-5 gap-y-2"
              style={{ borderColor: 'var(--rule)' }}
            >
              <div className="flex items-center gap-2">
                <span className="text-xs" style={{ color: 'var(--ink-3)' }}>
                  Mood
                </span>
                <div className="folio-seg-group" role="group" aria-label="Entry mood rating">
                  {[1, 2, 3, 4, 5].map((level) => (
                    <button
                      key={level}
                      type="button"
                      aria-pressed={moodInput === level}
                      title={`Mood ${level}: ${MOOD_LABELS[level]}`}
                      onClick={() => setMoodInput(level)}
                      className="folio-seg-btn !min-h-[28px] !px-2.5 text-xs font-mono-tabular"
                    >
                      {level}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex items-center gap-2">
                <span className="text-xs" style={{ color: 'var(--ink-3)' }}>
                  Energy
                </span>
                <div className="folio-seg-group" role="group" aria-label="Entry energy rating">
                  {[1, 2, 3, 4, 5].map((level) => (
                    <button
                      key={level}
                      type="button"
                      aria-pressed={energyInput === level}
                      title={`Energy ${level}: ${ENERGY_LABELS[level]}`}
                      onClick={() => setEnergyInput(level)}
                      className="folio-seg-btn !min-h-[28px] !px-2.5 text-xs font-mono-tabular"
                    >
                      {level}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Chronological Work Log Feed (clean hairline rows, no thick left border) */}
      {logs.length === 0 ? (
        <p className="text-xs m-0 pt-1" style={{ color: 'var(--ink-3)' }}>
          Capture quick updates throughout the day—daily, weekly, and monthly mood &amp; energy rollups update automatically.
        </p>
      ) : (
        <ol
          aria-label="Timestamped work entries for this day"
          className="list-none m-0 p-0 border-t"
          style={{ borderColor: 'var(--rule)' }}
        >
          {logs.map((log) => (
            <li
              key={log.id}
              className="flex items-start justify-between gap-3 py-2.5 border-b"
              style={{ borderColor: 'var(--rule)' }}
            >
              <div className="flex items-start gap-3 min-w-0 flex-1">
                <span
                  className="font-mono-tabular text-xs font-medium pt-0.5 w-11 shrink-0"
                  style={{ color: 'var(--violet-ink)' }}
                >
                  {log.time}
                </span>

                <div className="min-w-0 flex-1">
                  <p
                    data-discreet={discreetMode ? 'true' : 'false'}
                    className={`text-sm leading-relaxed m-0 break-words ${
                      discreetMode ? 'folio-discreet-veil' : ''
                    }`}
                    style={{ color: 'var(--ink)' }}
                  >
                    {log.note}
                  </p>
                  <span
                    className="block font-mono-tabular text-xs mt-0.5"
                    style={{ color: 'var(--ink-3)' }}
                  >
                    Mood {log.mood}/5 · Energy {log.energy}/5
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={() => handleDeleteLog(log.id)}
                aria-label={`Delete ${log.time} work entry`}
                className="bg-transparent border-0 p-1.5 cursor-pointer shrink-0 opacity-65 hover:opacity-100"
                style={{ color: 'var(--ink-3)' }}
              >
                <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
};
