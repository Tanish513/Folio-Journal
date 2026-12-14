import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Bookmark,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  RotateCw,
} from 'lucide-react';
import {
  BLUEPRINT_LIMITS,
  type DailyTask,
  type HogwartsHouse,
  type IntradayLog,
  type JournalEntry,
  type RollupPeriod,
  type WizardingLightMode,
} from '../types/journal';
import type { WaxSealRecord } from '../utils/hogwartsExtras';
import type { DayStampRecord, ThemeCraftConfig } from '../utils/themeCraft';
import {
  formatLongDate,
  shiftIsoDate,
  validateEntry,
} from '../utils/analytics';
import {
  computePeriodRollup,
  deriveDailyPulse,
  hasMeaningfulEntryContent,
  serializeEntryForAutosave,
} from '../utils/rollups';
import { CompactCheckInRail } from './CompactCheckInRail';
import { DailyReflectionCard } from './DailyReflectionCard';
import { DailyTasksCard } from './DailyTasksCard';
import { FocusSprintCard } from './FocusSprintCard';
import { HogwartsCornerFiligree, HogwartsTodayMarginalia } from './HogwartsMarginalia';
import { IntradayTimeline } from './IntradayTimeline';
import { RibbonDatePopover } from './RibbonDatePopover';
import { TimeTurnerCard } from './TimeTurnerCard';
import { WorkspaceToolsMenu } from './WorkspaceToolsMenu';

interface TodaySpreadProps {
  selectedDate: string;
  todayIso: string;
  existingEntry: JournalEntry | null;
  entries: JournalEntry[];
  habits: string[];
  isSignedIn: boolean;
  saving: boolean;
  discreetMode: boolean;
  hasPasscodeLock: boolean;
  hasEncryptedVault?: boolean;
  isVaultUnlocked?: boolean;
  personalEntryCount: number;
  isHogwarts?: boolean;
  hogwartsHouse?: HogwartsHouse;
  hogwartsHouseName?: string;
  houseCupPoints?: number;
  wizardingLight?: WizardingLightMode;
  hogwartsNoteOffset?: number;
  waxSeal?: WaxSealRecord | null;
  focusSessionsCount?: number;
  themeCraft?: ThemeCraftConfig | null;
  dayStamp?: DayStampRecord | null;
  focusTimerOpen?: boolean;
  ambienceActive?: boolean;
  onToggleFocusTimer?: () => void;
  onToggleThemeAmbience?: () => void;
  onToggleDayStamp?: () => void;
  onToggleWaxSeal?: () => void;
  onFocusSessionComplete?: (minutes: number) => void;
  onTaskCompleted?: () => void;
  onCycleHogwartsNote?: () => void;
  onSelectDate: (iso: string) => void;
  onSaveEntry: (entry: JournalEntry) => Promise<{ ok: boolean; error?: string }>;
  onDeleteEntry: (date: string) => Promise<void>;
  onAddHabit: (habitName: string) => Promise<void>;
  onOpenControlPanel: () => void;
  onOpenGuide: () => void;
  onOpenPrivacy: () => void;
  onOpenMyEntries: () => void;
  onOpenMemoryJar: () => void;
  onOpenHouseCup?: () => void;
  onOpenWandStudio?: () => void;
  onOpenDailyProphet?: () => void;
  onToggleWizardingLight?: () => void;
  onToggleDiscreet: () => void;
  onLockNow: () => void;
  onLockVault?: () => void;
  onWriteInDiary: (dateIso: string) => void;
}

type AutosaveState = 'idle' | 'pending' | 'saving' | 'saved' | 'error';

function createDraft(date: string, existing: JournalEntry | null): JournalEntry {
  if (existing) {
    return {
      ...existing,
      completedHabits: [...existing.completedHabits],
      tags: [...existing.tags],
      logs: existing.logs ? existing.logs.map((log) => ({ ...log })) : [],
      tasks: existing.tasks
        ? existing.tasks.map((task) => ({
            ...task,
            subtasks: task.subtasks ? task.subtasks.map((sub) => ({ ...sub })) : undefined,
          }))
        : [],
    };
  }
  return {
    date,
    title: '',
    body: '',
    highlight: '',
    prompt: '',
    mood: 4,
    energy: 4,
    sleepHours: 7.5,
    completedHabits: [],
    tags: [],
    logs: [],
    tasks: [],
    isMilestone: false,
  };
}

export const TodaySpread: React.FC<TodaySpreadProps> = ({
  selectedDate,
  todayIso,
  existingEntry,
  entries,
  habits,
  isSignedIn,
  saving,
  discreetMode,
  hasPasscodeLock,
  hasEncryptedVault = false,
  isVaultUnlocked = false,
  personalEntryCount,
  isHogwarts = false,
  hogwartsHouse = 'gryffindor',
  hogwartsHouseName = 'Gryffindor',
  houseCupPoints = 0,
  wizardingLight = 'lumos',
  hogwartsNoteOffset = 0,
  waxSeal = null,
  focusSessionsCount = 0,
  themeCraft = null,
  dayStamp = null,
  focusTimerOpen = false,
  ambienceActive = false,
  onToggleFocusTimer,
  onToggleThemeAmbience,
  onToggleDayStamp,
  onToggleWaxSeal,
  onFocusSessionComplete,
  onTaskCompleted,
  onCycleHogwartsNote,
  onSelectDate,
  onSaveEntry,
  onDeleteEntry,
  onAddHabit,
  onOpenControlPanel,
  onOpenGuide,
  onOpenPrivacy,
  onOpenMyEntries,
  onOpenMemoryJar,
  onOpenHouseCup,
  onOpenWandStudio,
  onOpenDailyProphet,
  onToggleWizardingLight,
  onToggleDiscreet,
  onLockNow,
  onLockVault,
  onWriteInDiary,
}) => {
  const [draft, setDraft] = useState<JournalEntry>(() => createDraft(selectedDate, existingEntry));
  const [autosaveState, setAutosaveState] = useState<AutosaveState>(
    existingEntry ? 'saved' : 'idle'
  );
  const [saveError, setSaveError] = useState<string | null>(null);
  const [ribbonMenuOpen, setRibbonMenuOpen] = useState(false);
  const [rollupPeriod, setRollupPeriod] = useState<RollupPeriod>('day');

  // Coalesced instant auto-save coordinator refs
  const draftRef = useRef<JournalEntry>(draft);
  draftRef.current = draft;
  const activeDateRef = useRef<string>(selectedDate);
  const lastSavedFingerprintRef = useRef<string>(
    existingEntry ? serializeEntryForAutosave(createDraft(selectedDate, existingEntry)) : ''
  );
  const hasPersistedRef = useRef<boolean>(Boolean(existingEntry));
  const autosaveTimerRef = useRef<number | null>(null);
  const pendingDraftRef = useRef<JournalEntry | null>(null);
  const inFlightSavesRef = useRef<number>(0);
  const editSeqRef = useRef<number>(0);
  const localDirtyRef = useRef<boolean>(false);

  const clearAutosaveTimer = useCallback(() => {
    if (autosaveTimerRef.current !== null) {
      window.clearTimeout(autosaveTimerRef.current);
      autosaveTimerRef.current = null;
    }
  }, []);

  const persistDraftNow = useCallback(
    async (candidate: JournalEntry, allowBlankForExisting?: boolean) => {
      clearAutosaveTimer();
      pendingDraftRef.current = null;

      const isPersistedDay =
        allowBlankForExisting ??
        (hasPersistedRef.current && candidate.date === activeDateRef.current);

      if (!isPersistedDay && !hasMeaningfulEntryContent(candidate)) {
        if (activeDateRef.current === candidate.date) {
          localDirtyRef.current = false;
          setAutosaveState('idle');
          setSaveError(null);
        }
        return;
      }

      const fingerprint = serializeEntryForAutosave(candidate);
      if (fingerprint === lastSavedFingerprintRef.current) {
        if (
          activeDateRef.current === candidate.date &&
          !pendingDraftRef.current &&
          inFlightSavesRef.current === 0
        ) {
          localDirtyRef.current = false;
          setAutosaveState('saved');
          setSaveError(null);
        }
        return;
      }

      const check = validateEntry(candidate, { allowBlankCheckIn: isPersistedDay });
      if (!check.valid) {
        if (activeDateRef.current === candidate.date) {
          setSaveError(check.errors[0] || 'Could not save entry.');
          setAutosaveState('error');
        }
        return;
      }

      const seqAtStart = editSeqRef.current;
      inFlightSavesRef.current += 1;
      if (activeDateRef.current === candidate.date) {
        setAutosaveState('saving');
        setSaveError(null);
      }

      try {
        const result = await onSaveEntry(candidate);
        if (result.ok) {
          if (activeDateRef.current === candidate.date) {
            hasPersistedRef.current = true;
            lastSavedFingerprintRef.current = fingerprint;
            // Only mark clean/saved if no newer local edit happened while save was in flight
            if (editSeqRef.current === seqAtStart && !pendingDraftRef.current) {
              localDirtyRef.current = false;
              setAutosaveState('saved');
            }
          }
        } else if (activeDateRef.current === candidate.date) {
          localDirtyRef.current = true;
          setAutosaveState('error');
          setSaveError(result.error || 'Could not save changes.');
        }
      } finally {
        inFlightSavesRef.current = Math.max(0, inFlightSavesRef.current - 1);
      }
    },
    [clearAutosaveTimer, onSaveEntry]
  );

  const scheduleAutosave = useCallback(
    (nextDraft: JournalEntry, mode: 'discrete' | 'slider' | 'text') => {
      clearAutosaveTimer();
      const isPersistedDay =
        hasPersistedRef.current && nextDraft.date === activeDateRef.current;

      if (!isPersistedDay && !hasMeaningfulEntryContent(nextDraft)) {
        pendingDraftRef.current = null;
        localDirtyRef.current = false;
        setAutosaveState('idle');
        setSaveError(null);
        return;
      }

      const nextFingerprint = serializeEntryForAutosave(nextDraft);
      if (nextFingerprint === lastSavedFingerprintRef.current && inFlightSavesRef.current === 0) {
        pendingDraftRef.current = null;
        localDirtyRef.current = false;
        setAutosaveState('saved');
        return;
      }

      pendingDraftRef.current = nextDraft;
      localDirtyRef.current = true;
      setAutosaveState('pending');
      setSaveError(null);

      // Coalesce rapid clicks/slider drags while still feeling instant
      const delayMs =
        mode === 'text'
          ? 1100
          : mode === 'slider'
            ? isSignedIn
              ? 650
              : 400
            : isSignedIn
              ? 750
              : 300;
      autosaveTimerRef.current = window.setTimeout(() => {
        autosaveTimerRef.current = null;
        const latest = pendingDraftRef.current;
        if (latest) {
          void persistDraftNow(latest);
        }
      }, delayMs);
    },
    [clearAutosaveTimer, isSignedIn, persistDraftNow]
  );

  // Sync draft cleanly when date switches or when an external hydration updates existingEntry
  useEffect(() => {
    const dateChanged = activeDateRef.current !== selectedDate;
    if (dateChanged) {
      if (pendingDraftRef.current && pendingDraftRef.current.date === activeDateRef.current) {
        void persistDraftNow(pendingDraftRef.current, hasPersistedRef.current);
      }
      clearAutosaveTimer();
      activeDateRef.current = selectedDate;
      editSeqRef.current += 1;
      localDirtyRef.current = false;
      hasPersistedRef.current = Boolean(existingEntry);
      const fresh = createDraft(selectedDate, existingEntry);
      draftRef.current = fresh;
      setDraft(fresh);
      lastSavedFingerprintRef.current = existingEntry
        ? serializeEntryForAutosave(fresh)
        : '';
      setAutosaveState(existingEntry ? 'saved' : 'idle');
      setSaveError(null);
      return;
    }

    // Same date: NEVER clobber active, queued, or in-flight local edits
    if (
      pendingDraftRef.current !== null ||
      inFlightSavesRef.current > 0 ||
      localDirtyRef.current
    ) {
      return;
    }

    const incomingDraft = createDraft(selectedDate, existingEntry);
    const incomingFingerprint = existingEntry
      ? serializeEntryForAutosave(incomingDraft)
      : '';
    const currentFingerprint = serializeEntryForAutosave(draftRef.current);

    if (
      incomingFingerprint !== lastSavedFingerprintRef.current &&
      incomingFingerprint !== currentFingerprint
    ) {
      draftRef.current = incomingDraft;
      setDraft(incomingDraft);
      hasPersistedRef.current = Boolean(existingEntry);
      lastSavedFingerprintRef.current = incomingFingerprint;
      setAutosaveState(existingEntry ? 'saved' : 'idle');
      setSaveError(null);
    }
  }, [selectedDate, existingEntry, clearAutosaveTimer, persistDraftNow]);

  // Flush any queued edit on unmount (e.g., switching to Calendar/Trends/Archive tab)
  useEffect(() => {
    return () => {
      if (autosaveTimerRef.current !== null) {
        window.clearTimeout(autosaveTimerRef.current);
        autosaveTimerRef.current = null;
      }
      if (pendingDraftRef.current) {
        void onSaveEntry(pendingDraftRef.current);
        pendingDraftRef.current = null;
      }
    };
  }, [onSaveEntry]);

  const commitDraftMutation = (
    updater: (prev: JournalEntry) => JournalEntry,
    mode: 'discrete' | 'slider' | 'text' = 'discrete'
  ) => {
    editSeqRef.current += 1;
    localDirtyRef.current = true;
    const next = updater(draftRef.current);
    draftRef.current = next;
    setDraft(next);
    scheduleAutosave(next, mode);
  };

  const handleChangeTitle = (nextTitle: string) => {
    commitDraftMutation((prev) => ({ ...prev, title: nextTitle }), 'text');
  };

  const handleChangeHighlight = (nextHighlight: string) => {
    commitDraftMutation((prev) => ({ ...prev, highlight: nextHighlight }), 'text');
  };

  const handleChangeBody = (nextBody: string) => {
    commitDraftMutation((prev) => ({ ...prev, body: nextBody }), 'text');
  };

  const handleFlushAutosave = () => {
    if (pendingDraftRef.current) {
      void persistDraftNow(pendingDraftRef.current);
    }
  };

  const handleBlurTitle = () => {
    handleFlushAutosave();
  };

  const handleChangeTasks = (nextTasks: DailyTask[], mode: 'discrete' | 'text' = 'discrete') => {
    commitDraftMutation((prev) => ({ ...prev, tasks: nextTasks }), mode);
  };

  const handleChangeLogs = (nextLogs: IntradayLog[]) => {
    // Keep Daily check-in Mood/Energy under the user's explicit control; never overwrite on log edits
    commitDraftMutation((prev) => ({ ...prev, logs: nextLogs }), 'discrete');
  };

  const handleToggleHabit = (habit: string) => {
    commitDraftMutation((prev) => {
      const exists = prev.completedHabits.includes(habit);
      const next = exists
        ? prev.completedHabits.filter((h) => h !== habit)
        : [...prev.completedHabits, habit].slice(0, BLUEPRINT_LIMITS.HABITS_MAX);
      return { ...prev, completedHabits: next };
    }, 'discrete');
  };

  const handleAddTag = (cleaned: string) => {
    if (draftRef.current.tags.length >= BLUEPRINT_LIMITS.TAGS_MAX) return;
    if (draftRef.current.tags.some((t) => t.toLowerCase() === cleaned.toLowerCase())) return;
    commitDraftMutation((prev) => ({ ...prev, tags: [...prev.tags, cleaned] }), 'discrete');
  };

  const handleRemoveTag = (tagToRemove: string) => {
    commitDraftMutation(
      (prev) => ({ ...prev, tags: prev.tags.filter((t) => t !== tagToRemove) }),
      'discrete'
    );
  };

  const handleTogglePin = async () => {
    editSeqRef.current += 1;
    localDirtyRef.current = true;
    const nextDraft: JournalEntry = {
      ...draftRef.current,
      isMilestone: !draftRef.current.isMilestone,
    };
    draftRef.current = nextDraft;
    setDraft(nextDraft);
    await persistDraftNow(nextDraft);
  };

  const handleDeleteCurrentDay = async () => {
    clearAutosaveTimer();
    pendingDraftRef.current = null;
    editSeqRef.current += 1;
    localDirtyRef.current = false;
    hasPersistedRef.current = false;
    await onDeleteEntry(selectedDate);
    const blank = createDraft(selectedDate, null);
    draftRef.current = blank;
    setDraft(blank);
    lastSavedFingerprintRef.current = '';
    setAutosaveState('idle');
    setSaveError(null);
  };

  const isToday = selectedDate === todayIso;
  const dailyPulse = useMemo(
    () => deriveDailyPulse(draft.logs, draft.mood, draft.energy),
    [draft.logs, draft.mood, draft.energy]
  );
  const periodRollup = useMemo(
    () => computePeriodRollup(entries, habits, rollupPeriod, selectedDate, todayIso, draft),
    [entries, habits, rollupPeriod, selectedDate, todayIso, draft]
  );

  const isE2eeActive = hasEncryptedVault && isVaultUnlocked;
  const saveStatusText =
    autosaveState === 'saving' || saving
      ? 'Saving…'
      : autosaveState === 'pending'
        ? 'Saving…'
        : autosaveState === 'saved'
          ? isSignedIn
            ? isE2eeActive
              ? 'Saved to cloud (E2EE)'
              : 'Saved to cloud'
            : isE2eeActive
              ? 'Saved (E2EE)'
              : 'Saved'
          : autosaveState === 'error'
            ? 'Save failed'
            : null;

  return (
    <section
      id="today"
      aria-labelledby="today-heading"
      className="folio-spread folio-spread--first"
    >
      <div className="folio-container">
        {isHogwarts && <HogwartsCornerFiligree />}

        {/* Clean Single-Row Day Header */}
        <div
          className="folio-today-masthead pb-4 mb-5 border-b"
          style={{ borderColor: 'var(--rule)' }}
        >
          {/* Top Utility Strip: Date Stepper on left, Save Status + Pin + Tools + Diary on right */}
          <div className="flex flex-wrap items-center justify-between gap-3 mb-5 sm:mb-3.5">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => onSelectDate(shiftIsoDate(selectedDate, -1))}
                className="folio-btn-outline !min-h-[32px] !px-2"
                aria-label="Previous day"
              >
                <ChevronLeft className="w-4 h-4" aria-hidden="true" />
              </button>
              <label className="sr-only" htmlFor="entry-date-picker">
                Select journal date
              </label>
              <input
                id="entry-date-picker"
                type="date"
                value={selectedDate}
                max={todayIso}
                onChange={(e) => {
                  if (e.target.value) onSelectDate(e.target.value);
                }}
                className="folio-input !w-auto !h-[32px] px-2.5 text-xs font-mono-tabular"
              />
              <button
                type="button"
                onClick={() => {
                  const next = shiftIsoDate(selectedDate, 1);
                  if (next <= todayIso) onSelectDate(next);
                }}
                disabled={selectedDate >= todayIso}
                className="folio-btn-outline !min-h-[32px] !px-2 disabled:opacity-40"
                aria-label="Next day"
              >
                <ChevronRight className="w-4 h-4" aria-hidden="true" />
              </button>
              {!isToday && (
                <button
                  type="button"
                  onClick={() => onSelectDate(todayIso)}
                  className="folio-btn-outline !min-h-[32px] !px-2.5 text-xs ml-1 whitespace-nowrap"
                >
                  Today
                </button>
              )}
            </div>

            <div className="flex items-center gap-2.5 sm:gap-3">
              {saveStatusText && (
                <span
                  role="status"
                  aria-live="polite"
                  data-testid="autosave-status"
                  className="text-xs font-mono-tabular whitespace-nowrap"
                  style={{
                    color: autosaveState === 'error' ? 'var(--vermilion-ink)' : 'var(--ink-3)',
                  }}
                >
                  {saveStatusText}
                </span>
              )}

              {autosaveState === 'error' && (
                <button
                  type="button"
                  onClick={() => void persistDraftNow(draftRef.current)}
                  className="inline-flex items-center gap-1 bg-transparent border-0 p-0 text-xs font-medium underline underline-offset-4 cursor-pointer whitespace-nowrap"
                  style={{ color: 'var(--vermilion-ink)' }}
                >
                  <RotateCw className="w-3 h-3" aria-hidden="true" />
                  <span>Retry</span>
                </button>
              )}

              <div className="relative">
                <button
                  type="button"
                  onClick={() => setRibbonMenuOpen((prev) => !prev)}
                  aria-pressed={draft.isMilestone}
                  aria-haspopup="dialog"
                  aria-expanded={ribbonMenuOpen}
                  aria-controls="ribbon-date-popover"
                  aria-label={
                    draft.isMilestone
                      ? 'Pinned day — open quick date picker and bookmark menu'
                      : 'Open quick date picker and bookmark menu'
                  }
                  title="Pin day or jump to another date"
                  className="folio-ribbon-toggle"
                >
                  <Bookmark
                    className="w-3 h-3 shrink-0"
                    fill={draft.isMilestone ? 'currentColor' : 'none'}
                    strokeWidth={2.2}
                    aria-hidden="true"
                  />
                  <span>{draft.isMilestone ? 'Pinned' : 'Pin'}</span>
                  <ChevronDown
                    className={`w-3 h-3 shrink-0 transition-transform duration-200 ${ribbonMenuOpen ? 'rotate-180' : ''}`}
                    aria-hidden="true"
                  />
                  <span className="folio-ribbon-toggle__tail" aria-hidden="true" />
                </button>

                <RibbonDatePopover
                  open={ribbonMenuOpen}
                  selectedDate={selectedDate}
                  todayIso={todayIso}
                  isPinned={draft.isMilestone}
                  saving={saving}
                  entries={entries}
                  onClose={() => setRibbonMenuOpen(false)}
                  onSelectDate={onSelectDate}
                  onTogglePin={handleTogglePin}
                />
              </div>

              <WorkspaceToolsMenu
                personalEntryCount={personalEntryCount}
                discreetMode={discreetMode}
                hasPasscodeLock={hasPasscodeLock}
                hasEncryptedVault={hasEncryptedVault}
                isVaultUnlocked={isVaultUnlocked}
                isHogwarts={isHogwarts}
                houseCupPoints={houseCupPoints}
                wizardingLight={wizardingLight}
                focusTimerOpen={focusTimerOpen}
                ambienceActive={ambienceActive}
                ambienceLabel={themeCraft?.soundscapeLabel ?? 'Theme ambience'}
                onToggleFocusTimer={onToggleFocusTimer}
                onToggleThemeAmbience={onToggleThemeAmbience}
                onOpenMyEntries={onOpenMyEntries}
                onOpenControlPanel={onOpenControlPanel}
                onOpenPrivacy={onOpenPrivacy}
                onOpenMemoryJar={onOpenMemoryJar}
                onOpenGuide={onOpenGuide}
                onToggleDiscreet={onToggleDiscreet}
                onLockNow={onLockNow}
                onLockVault={onLockVault}
                onOpenHouseCup={onOpenHouseCup}
                onOpenWandStudio={onOpenWandStudio}
                onOpenDailyProphet={onOpenDailyProphet}
                onToggleWizardingLight={onToggleWizardingLight}
              />

              <button
                type="button"
                onClick={() => onWriteInDiary(selectedDate)}
                className="hidden sm:inline-block bg-transparent border-0 p-0 text-xs font-medium underline underline-offset-4 cursor-pointer whitespace-nowrap"
                style={{ color: 'var(--violet-ink)' }}
              >
                Open diary →
              </button>
            </div>
          </div>

          {/* Date Display Heading + Inline Focus Headline */}
          <div className="flex flex-col gap-2.5">
            <h1
              id="today-heading"
              className="font-display text-3xl sm:text-4xl leading-[1.08] tracking-[-0.025em] text-balance m-0"
              style={{ color: 'var(--ink)' }}
            >
              {formatLongDate(selectedDate)}
            </h1>

            <div className="hogwarts-levitate-card max-w-2xl" style={{ ['--leviosa-delay' as string]: '0ms' }}>
              <label htmlFor="entry-title" className="sr-only">
                Main focus or headline for the day
              </label>
              <input
                id="entry-title"
                type="text"
                maxLength={BLUEPRINT_LIMITS.TITLE_MAX}
                value={draft.title}
                onChange={(e) => handleChangeTitle(e.target.value)}
                onBlur={handleBlurTitle}
                placeholder="Set your main focus for today…"
                data-discreet={discreetMode ? 'true' : 'false'}
                className={`w-full bg-transparent border-0 border-b border-transparent focus:border-[var(--violet)] px-0 py-1 font-display text-lg focus:outline-none transition-colors ${discreetMode ? 'folio-discreet-veil' : ''}`}
                style={{
                  color: 'var(--ink)',
                }}
              />
            </div>

            {saveError && (
              <p
                role="alert"
                className="text-xs m-0"
                style={{ color: 'var(--vermilion-ink)' }}
              >
                {saveError}
              </p>
            )}
          </div>
        </div>

        {/* Balanced Asymmetric Work Desk: Tasks, Work Logs & Reflection (~67%) + Compact Check-In Rail (~33%) */}
        <div className="grid grid-cols-12 gap-5 items-start">
          {/* Left Primary Work Desk */}
          <div
            data-testid="today-desk-left"
            className="col-span-12 lg:col-span-8 flex flex-col gap-4 min-w-0"
          >
            <DailyTasksCard
              selectedDate={selectedDate}
              entries={entries}
              tasks={draft.tasks ?? []}
              discreetMode={discreetMode}
              onChangeTasks={handleChangeTasks}
              onFlushAutosave={handleFlushAutosave}
              onTaskCompleted={onTaskCompleted}
            />

            <IntradayTimeline
              logs={draft.logs ?? []}
              defaultMood={draft.mood}
              defaultEnergy={draft.energy}
              discreetMode={discreetMode}
              onChangeLogs={handleChangeLogs}
            />

            <DailyReflectionCard
              highlight={draft.highlight}
              body={draft.body}
              tasks={draft.tasks ?? []}
              discreetMode={discreetMode}
              onChangeHighlight={handleChangeHighlight}
              onChangeBody={handleChangeBody}
              onFlushAutosave={handleFlushAutosave}
            />
          </div>

          {/* Right Compact Check-In Side Strip */}
          <div
            data-testid="today-desk-right"
            className="col-span-12 lg:col-span-4 lg:sticky lg:top-16 min-w-0 flex flex-col gap-3.5"
          >
            <CompactCheckInRail
              draft={draft}
              habits={habits}
              dailyPulse={dailyPulse}
              hasExistingEntry={Boolean(existingEntry)}
              selectedDate={selectedDate}
              onUpdateMood={(mood) => commitDraftMutation((prev) => ({ ...prev, mood }), 'discrete')}
              onUpdateEnergy={(energy) =>
                commitDraftMutation((prev) => ({ ...prev, energy }), 'discrete')
              }
              onSyncPulseFromLogs={() => {
                if (!dailyPulse.isDerivedFromLogs) return;
                commitDraftMutation(
                  (prev) => ({
                    ...prev,
                    mood: dailyPulse.moodInt,
                    energy: dailyPulse.energyInt,
                  }),
                  'discrete'
                );
              }}
              onUpdateSleep={(sleepHours, immediate) =>
                commitDraftMutation(
                  (prev) => ({ ...prev, sleepHours }),
                  immediate ? 'discrete' : 'slider'
                )
              }
              onCommitSleep={handleFlushAutosave}
              onToggleHabit={handleToggleHabit}
              onAddHabit={onAddHabit}
              onAddTag={handleAddTag}
              onRemoveTag={handleRemoveTag}
              onDeleteEntry={handleDeleteCurrentDay}
              isHogwarts={isHogwarts}
              hogwartsHouse={hogwartsHouse}
              waxSeal={waxSeal}
              onToggleWaxSeal={onToggleWaxSeal}
              themeCraft={themeCraft}
              dayStamp={dayStamp}
              onToggleDayStamp={onToggleDayStamp}
            />

            {isHogwarts && onFocusSessionComplete && (
              <TimeTurnerCard
                house={hogwartsHouse}
                completedSessions={focusSessionsCount}
                onSessionComplete={onFocusSessionComplete}
              />
            )}

            {!isHogwarts && focusTimerOpen && onFocusSessionComplete && onToggleFocusTimer && (
              <FocusSprintCard
                completedSessions={focusSessionsCount}
                onSessionComplete={onFocusSessionComplete}
                onClose={onToggleFocusTimer}
              />
            )}
          </div>
        </div>

        {/* Live Day / Week / Month / All-Time Rollup Strip */}
        <div className="mt-6">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-3">
            <p className="text-xs font-medium m-0" style={{ color: 'var(--ink-2)' }}>
              Live rollup ·{' '}
              <span className="font-mono-tabular" style={{ color: 'var(--violet-ink)' }}>
                {periodRollup.label}
              </span>
            </p>

            <div className="folio-seg-group" role="group" aria-label="KPI rollup period">
              {(
                [
                  { id: 'day', label: isToday ? 'Today' : 'Day' },
                  { id: 'week', label: 'Week' },
                  { id: 'month', label: 'Month' },
                  { id: 'all', label: 'All time' },
                ] as const
              ).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  className="folio-seg-btn !min-h-[30px] !px-3 text-xs whitespace-nowrap"
                  aria-pressed={rollupPeriod === item.id}
                  onClick={() => setRollupPeriod(item.id)}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>

          <div
            aria-label="Journal summary metrics"
            data-testid="period-rollup-strip"
            className="grid grid-cols-2 lg:grid-cols-4 border-t border-b"
            style={{ borderTopColor: 'var(--ink)', borderBottomColor: 'var(--rule)' }}
          >
            {/* KPI 1: Tasks Completed */}
            <div
              className="py-4 pr-4 lg:pr-6 border-b lg:border-b-0 border-r"
              style={{ borderColor: 'var(--rule)' }}
            >
              <p className="text-xs m-0 mb-1" style={{ color: 'var(--ink-3)' }}>
                Tasks completed
              </p>
              <p
                className="font-mono-tabular text-2xl sm:text-3xl font-medium m-0 leading-none"
                style={{ color: 'var(--ink)' }}
              >
                {periodRollup.tasksTotal > 0
                  ? `${periodRollup.tasksCompleted}/${periodRollup.tasksTotal}`
                  : '—'}
              </p>
              <p className="font-mono-tabular text-xs m-0 mt-1.5" style={{ color: 'var(--ink-3)' }}>
                {periodRollup.taskRate !== null
                  ? `${periodRollup.taskRate}% completion`
                  : 'No tasks logged'}
              </p>
            </div>

            {/* KPI 2: Work Logs / Active Days */}
            <div
              className="py-4 pl-4 lg:px-6 border-b lg:border-b-0 lg:border-r"
              style={{ borderColor: 'var(--rule)' }}
            >
              <p className="text-xs m-0 mb-1" style={{ color: 'var(--ink-3)' }}>
                {rollupPeriod === 'day' ? 'Work logs' : 'Days logged'}
              </p>
              <p
                className="font-mono-tabular text-2xl sm:text-3xl font-medium m-0 leading-none"
                style={{ color: 'var(--ink)' }}
              >
                {rollupPeriod === 'day' ? periodRollup.totalLogs : periodRollup.daysLogged}
              </p>
              <p className="font-mono-tabular text-xs m-0 mt-1.5" style={{ color: 'var(--ink-3)' }}>
                {rollupPeriod === 'day'
                  ? periodRollup.totalWords > 0
                    ? `${periodRollup.totalWords} words today`
                    : 'Add logs above'
                  : `${periodRollup.totalLogs} timestamped logs`}
              </p>
            </div>

            {/* KPI 3: Mood & Energy Average */}
            <div
              className="py-4 pr-4 lg:px-6 border-r"
              style={{ borderColor: 'var(--rule)' }}
            >
              <p className="text-xs m-0 mb-1" style={{ color: 'var(--ink-3)' }}>
                Mood &amp; energy
              </p>
              <p
                className="font-mono-tabular text-2xl sm:text-3xl font-medium m-0 leading-none"
                style={{ color: 'var(--ink)' }}
              >
                {periodRollup.avgMood !== null ? `${periodRollup.avgMood.toFixed(1)}` : '—'}
                <span className="text-base font-normal" style={{ color: 'var(--ink-3)' }}>
                  {' '}/ 5
                </span>
              </p>
              <p className="font-mono-tabular text-xs m-0 mt-1.5" style={{ color: 'var(--ink-3)' }}>
                {periodRollup.avgEnergy !== null
                  ? `Energy ${periodRollup.avgEnergy.toFixed(1)} · Sleep ${periodRollup.avgSleep?.toFixed(1) ?? '—'}h`
                  : 'No check-in yet'}
              </p>
            </div>

            {/* KPI 4: Habit Consistency */}
            <div className="py-4 pl-4 lg:pl-6">
              <p className="text-xs m-0 mb-1" style={{ color: 'var(--ink-3)' }}>
                Habit consistency
              </p>
              <p
                className="font-mono-tabular text-2xl sm:text-3xl font-medium m-0 leading-none"
                style={{ color: 'var(--ink)' }}
              >
                {periodRollup.habitRate !== null ? `${periodRollup.habitRate}%` : '—'}
              </p>
              <p className="font-mono-tabular text-xs m-0 mt-1.5" style={{ color: 'var(--ink-3)' }}>
                {periodRollup.daysLogged > 0
                  ? `${periodRollup.daysLogged} ${periodRollup.daysLogged === 1 ? 'day' : 'days'} in window`
                  : 'Check habits on right'}
              </p>
            </div>
          </div>
        </div>

        {isHogwarts && (
          <HogwartsTodayMarginalia
            houseName={hogwartsHouseName}
            selectedDate={selectedDate}
            noteOffset={hogwartsNoteOffset}
            onCycleNote={onCycleHogwartsNote ?? (() => {})}
          />
        )}
      </div>
    </section>
  );
};
