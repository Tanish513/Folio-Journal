import React, { useState } from 'react';
import { Check, Plus, Trash2, X } from 'lucide-react';
import {
  BLUEPRINT_LIMITS,
  ENERGY_LABELS,
  MOOD_LABELS,
  type HogwartsHouse,
  type JournalEntry,
} from '../types/journal';
import type { WaxSealRecord } from '../utils/hogwartsExtras';
import type { DailyPulseSummary } from '../utils/rollups';
import type { DayStampRecord, ThemeCraftConfig } from '../utils/themeCraft';
import { DayStampControl } from './DayStampBadge';
import { HouseWaxSealControl } from './HouseWaxSeal';

interface CompactCheckInRailProps {
  draft: JournalEntry;
  habits: string[];
  dailyPulse: DailyPulseSummary;
  hasExistingEntry: boolean;
  selectedDate: string;
  onUpdateMood: (mood: number) => void;
  onUpdateEnergy: (energy: number) => void;
  onSyncPulseFromLogs?: () => void;
  onUpdateSleep: (sleepHours: number, immediate?: boolean) => void;
  onCommitSleep?: () => void;
  onToggleHabit: (habit: string) => void;
  onAddHabit: (habitName: string) => Promise<void>;
  onAddTag: (tag: string) => void;
  onRemoveTag: (tag: string) => void;
  onDeleteEntry: () => Promise<void>;
  isHogwarts?: boolean;
  hogwartsHouse?: HogwartsHouse;
  waxSeal?: WaxSealRecord | null;
  onToggleWaxSeal?: () => void;
  themeCraft?: ThemeCraftConfig | null;
  dayStamp?: DayStampRecord | null;
  onToggleDayStamp?: () => void;
}

export const CompactCheckInRail: React.FC<CompactCheckInRailProps> = ({
  draft,
  habits,
  dailyPulse,
  hasExistingEntry,
  selectedDate,
  onUpdateMood,
  onUpdateEnergy,
  onSyncPulseFromLogs,
  onUpdateSleep,
  onCommitSleep,
  onToggleHabit,
  onAddHabit,
  onAddTag,
  onRemoveTag,
  onDeleteEntry,
  isHogwarts = false,
  hogwartsHouse = 'gryffindor',
  waxSeal = null,
  onToggleWaxSeal,
  themeCraft = null,
  dayStamp = null,
  onToggleDayStamp,
}) => {
  const [showQuickHabit, setShowQuickHabit] = useState(false);
  const [quickHabitName, setQuickHabitName] = useState('');
  const [tagInput, setTagInput] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);

  const completedCount = draft.completedHabits.filter((h) => habits.includes(h)).length;
  const pulseDiffersFromLogs =
    dailyPulse.isDerivedFromLogs &&
    (draft.mood !== dailyPulse.moodInt || draft.energy !== dailyPulse.energyInt);

  const handleQuickAddHabit = async () => {
    const trimmed = quickHabitName.trim().slice(0, BLUEPRINT_LIMITS.ITEM_TEXT_MAX);
    if (!trimmed) return;
    await onAddHabit(trimmed);
    setQuickHabitName('');
    setShowQuickHabit(false);
  };

  const handleCommitTag = () => {
    const cleaned = tagInput.trim().replace(/^#/, '').slice(0, BLUEPRINT_LIMITS.ITEM_TEXT_MAX);
    if (!cleaned) return;
    onAddTag(cleaned);
    setTagInput('');
  };

  const handleConfirmDelete = async () => {
    await onDeleteEntry();
    setConfirmDelete(false);
  };

  return (
    <aside
      aria-labelledby="checkin-rail-heading"
      data-testid="compact-checkin-rail"
      className="hogwarts-levitate-card border p-4 flex flex-col gap-3.5"
      style={{
        borderColor: 'var(--rule)',
        background: 'var(--paper-subtle)',
        ['--leviosa-delay' as string]: '140ms',
      }}
    >
      <div className="flex items-baseline justify-between gap-2 pb-2 border-b" style={{ borderColor: 'var(--rule)' }}>
        <h2
          id="checkin-rail-heading"
          className="font-display text-lg leading-tight m-0"
          style={{ color: 'var(--ink)' }}
        >
          Daily check-in
        </h2>
        <span className="font-mono-tabular text-xs" style={{ color: 'var(--ink-3)' }}>
          {completedCount}/{habits.length} habits
        </span>
      </div>

      {/* Mood 1..5 */}
      <div>
        <div className="flex items-baseline justify-between gap-2 mb-1">
          <span className="text-xs font-medium" style={{ color: 'var(--ink-2)' }}>
            Mood
          </span>
          <span
            data-testid="checkin-mood-readout"
            className="font-mono-tabular text-xs"
            style={{ color: 'var(--violet-ink)' }}
          >
            {`${draft.mood}/5 · ${MOOD_LABELS[draft.mood]}`}
          </span>
        </div>
        <div className="folio-seg-group w-full" role="group" aria-label="Daily mood rating">
          {[1, 2, 3, 4, 5].map((level) => (
            <button
              key={level}
              type="button"
              className="folio-seg-btn !min-h-[30px] !px-2 flex-1 font-mono-tabular text-xs"
              aria-pressed={draft.mood === level}
              title={`Mood ${level}: ${MOOD_LABELS[level]}`}
              onClick={() => onUpdateMood(level)}
            >
              {level}
            </button>
          ))}
        </div>
      </div>

      {/* Energy 1..5 */}
      <div>
        <div className="flex items-baseline justify-between gap-2 mb-1">
          <span className="text-xs font-medium" style={{ color: 'var(--ink-2)' }}>
            Energy
          </span>
          <span
            data-testid="checkin-energy-readout"
            className="font-mono-tabular text-xs"
            style={{ color: 'var(--vermilion-ink)' }}
          >
            {`${draft.energy}/5 · ${ENERGY_LABELS[draft.energy]}`}
          </span>
        </div>
        <div className="folio-seg-group w-full" role="group" aria-label="Daily energy rating">
          {[1, 2, 3, 4, 5].map((level) => (
            <button
              key={level}
              type="button"
              className="folio-seg-btn !min-h-[30px] !px-2 flex-1 font-mono-tabular text-xs"
              aria-pressed={draft.energy === level}
              title={`Energy ${level}: ${ENERGY_LABELS[level]}`}
              onClick={() => onUpdateEnergy(level)}
            >
              {level}
            </button>
          ))}
        </div>
      </div>

      {dailyPulse.isDerivedFromLogs && (
        <div
          data-testid="work-log-pulse-sync"
          className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-1 text-[11px] font-mono-tabular -mt-2"
          style={{ color: 'var(--ink-3)' }}
        >
          <span>
            Log avg · Mood {dailyPulse.moodAvg.toFixed(1)} · Energy {dailyPulse.energyAvg.toFixed(1)}
          </span>
          {pulseDiffersFromLogs && onSyncPulseFromLogs && (
            <button
              type="button"
              onClick={onSyncPulseFromLogs}
              className="bg-transparent border-0 p-0 text-[11px] font-medium underline underline-offset-4 cursor-pointer whitespace-nowrap"
              style={{ color: 'var(--violet-ink)' }}
            >
              Match log avg
            </button>
          )}
        </div>
      )}

      {/* Sleep Hours */}
      <div className="pb-3 border-b" style={{ borderColor: 'var(--rule)' }}>
        <div className="flex items-baseline justify-between mb-1">
          <label htmlFor="sleep-slider" className="text-xs font-medium" style={{ color: 'var(--ink-2)' }}>
            Sleep
          </label>
          <span
            data-testid="checkin-sleep-readout"
            className="font-mono-tabular text-xs font-medium"
            style={{ color: 'var(--ink)' }}
          >
            {draft.sleepHours.toFixed(1)} hrs
          </span>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() =>
              onUpdateSleep(Math.max(0, Number((draft.sleepHours - 0.5).toFixed(1))), true)
            }
            className="folio-btn-outline !min-h-[30px] !px-2 font-mono-tabular text-xs"
            aria-label="Decrease sleep by 0.5 hours"
          >
            −
          </button>
          <input
            id="sleep-slider"
            type="range"
            min={0}
            max={14}
            step={0.5}
            value={Math.min(14, draft.sleepHours)}
            aria-valuetext={`${draft.sleepHours.toFixed(1)} hours`}
            onChange={(e) => onUpdateSleep(Number(e.target.value), false)}
            onPointerUp={() => onCommitSleep?.()}
            onKeyUp={() => onCommitSleep?.()}
            className="folio-range flex-1"
          />
          <button
            type="button"
            onClick={() =>
              onUpdateSleep(Math.min(24, Number((draft.sleepHours + 0.5).toFixed(1))), true)
            }
            className="folio-btn-outline !min-h-[30px] !px-2 font-mono-tabular text-xs"
            aria-label="Increase sleep by 0.5 hours"
          >
            +
          </button>
        </div>
      </div>

      {/* Daily Habits Checklist (compact 2-column tactile grid) */}
      <div>
        <div className="flex items-center justify-between gap-2 mb-2">
          <span className="text-xs font-medium" style={{ color: 'var(--ink-2)' }}>
            Habits
          </span>
          {habits.length < BLUEPRINT_LIMITS.HABITS_MAX && (
            <button
              type="button"
              onClick={() => setShowQuickHabit((v) => !v)}
              className="inline-flex items-center gap-1 text-xs font-medium bg-transparent border-0 p-0 cursor-pointer"
              style={{ color: 'var(--violet-ink)' }}
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Add</span>
            </button>
          )}
        </div>

        {showQuickHabit && (
          <div className="flex items-center gap-1.5 mb-2">
            <label htmlFor="quick-habit-input" className="sr-only">
              New habit name
            </label>
            <input
              id="quick-habit-input"
              type="text"
              value={quickHabitName}
              maxLength={BLUEPRINT_LIMITS.ITEM_TEXT_MAX}
              onChange={(e) => setQuickHabitName(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  void handleQuickAddHabit();
                }
              }}
              placeholder="e.g. Meditate 10m"
              className="folio-input px-2.5 py-1.5 text-xs flex-1 min-w-0"
            />
            <button
              type="button"
              onClick={() => void handleQuickAddHabit()}
              className="folio-btn-outline !min-h-[30px] !px-2.5 text-xs shrink-0"
            >
              Save
            </button>
          </div>
        )}

        <div
          data-testid="habits-checklist-grid"
          className="grid grid-cols-2 gap-1.5"
        >
          {habits.map((habit) => {
            const checked = draft.completedHabits.includes(habit);
            return (
              <button
                key={habit}
                type="button"
                role="checkbox"
                aria-checked={checked}
                title={habit}
                onClick={() => onToggleHabit(habit)}
                className="flex items-center justify-between gap-1.5 py-1.5 px-2 min-h-[34px] text-left text-xs border cursor-pointer transition-colors min-w-0"
                style={{
                  borderColor: checked
                    ? 'color-mix(in srgb, var(--violet) 48%, var(--rule))'
                    : 'var(--rule)',
                  background: checked
                    ? 'color-mix(in srgb, var(--violet) 11%, var(--paper-raised))'
                    : 'var(--paper-raised)',
                  color: checked ? 'var(--ink)' : 'var(--ink-2)',
                }}
              >
                <span className={`truncate ${checked ? 'font-medium' : ''}`}>{habit}</span>
                <span
                  aria-hidden="true"
                  className="w-3.5 h-3.5 shrink-0 border flex items-center justify-center transition-colors"
                  style={{
                    borderColor: checked ? 'var(--violet)' : 'var(--ink-3)',
                    background: checked ? 'var(--violet)' : 'transparent',
                    color: 'var(--on-violet)',
                  }}
                >
                  {checked && <Check className="w-2.5 h-2.5 stroke-[3]" />}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Compact Tags & Day Cleanup */}
      <div className="pt-2.5 border-t flex flex-col gap-2.5" style={{ borderColor: 'var(--rule)' }}>
        <div className="flex items-center gap-1.5">
          <label htmlFor="entry-tag-input" className="sr-only">
            Add topic tag
          </label>
          <input
            id="entry-tag-input"
            type="text"
            value={tagInput}
            maxLength={BLUEPRINT_LIMITS.ITEM_TEXT_MAX}
            onChange={(e) => setTagInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                handleCommitTag();
              }
            }}
            placeholder="Add #tag…"
            className="folio-input px-2.5 py-1.5 text-xs flex-1 min-w-0"
          />
          <button
            type="button"
            onClick={handleCommitTag}
            disabled={tagInput.trim().length === 0}
            className="folio-btn-outline !min-h-[30px] !px-2.5 text-xs shrink-0"
          >
            Tag
          </button>
        </div>

        {draft.tags.length > 0 && (
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
            {draft.tags.map((tag) => (
              <span
                key={tag}
                className="inline-flex items-center gap-1 font-mono-tabular"
                style={{ color: 'var(--violet-ink)' }}
              >
                <span>#{tag}</span>
                <button
                  type="button"
                  onClick={() => onRemoveTag(tag)}
                  aria-label={`Remove tag ${tag}`}
                  className="bg-transparent border-0 p-0.5 cursor-pointer inline-flex items-center"
                  style={{ color: 'var(--ink-3)' }}
                >
                  <X className="w-3 h-3" aria-hidden="true" />
                </button>
              </span>
            ))}
          </div>
        )}

        {hasExistingEntry && (
          <div className="pt-2 border-t flex items-center justify-between gap-2" style={{ borderColor: 'var(--rule)' }}>
            {confirmDelete ? (
              <div className="flex items-center gap-2 w-full justify-between">
                <button
                  type="button"
                  onClick={() => void handleConfirmDelete()}
                  className="folio-btn-outline !min-h-[30px] !px-2.5 text-xs"
                  style={{ borderColor: 'var(--vermilion)', color: 'var(--vermilion-ink)' }}
                >
                  Confirm delete
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmDelete(false)}
                  className="bg-transparent border-0 p-0 text-xs underline underline-offset-4 cursor-pointer"
                  style={{ color: 'var(--ink-3)' }}
                >
                  Cancel
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmDelete(true)}
                aria-label={`Delete entry for ${selectedDate}`}
                className="inline-flex items-center gap-1.5 bg-transparent border-0 p-0 text-xs cursor-pointer opacity-75 hover:opacity-100"
                style={{ color: 'var(--ink-3)' }}
              >
                <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Clear this day</span>
              </button>
            )}
          </div>
        )}
      </div>
      {isHogwarts && onToggleWaxSeal && (
        <HouseWaxSealControl
          house={hogwartsHouse}
          seal={waxSeal}
          onToggleSeal={onToggleWaxSeal}
        />
      )}
      {!isHogwarts && themeCraft && onToggleDayStamp && (
        <DayStampControl
          craft={themeCraft}
          stamp={dayStamp}
          onToggleStamp={onToggleDayStamp}
        />
      )}
    </aside>
  );
};
