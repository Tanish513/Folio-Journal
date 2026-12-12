import React, { useEffect, useState } from 'react';
import {
  Bookmark,
  BookOpen,
  Check,
  ChevronLeft,
  ChevronRight,
  Eye,
  Library,
  Lock,
  Plus,
  RefreshCw,
  Shield,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  Wind,
  X,
} from 'lucide-react';
import {
  BLUEPRINT_LIMITS,
  ENERGY_LABELS,
  MOOD_LABELS,
  WRITING_PROMPTS,
  type JournalEntry,
  type JournalKpis,
} from '../types/journal';
import {
  countWords,
  formatLongDate,
  shiftIsoDate,
  validateEntry,
} from '../utils/analytics';
import { DailyQuoteBanner } from './DailyQuoteBanner';
import { ZenFocusModal } from './ZenFocusModal';

interface TodaySpreadProps {
  selectedDate: string;
  todayIso: string;
  existingEntry: JournalEntry | null;
  habits: string[];
  kpis: JournalKpis;
  themeName: string;
  syncModeLabel: string;
  saving: boolean;
  introDismissed: boolean;
  epigraphCollapsed: boolean;
  discreetMode: boolean;
  hasPasscodeLock: boolean;
  personalEntryCount: number;
  onSelectDate: (iso: string) => void;
  onSaveEntry: (entry: JournalEntry) => Promise<{ ok: boolean; error?: string }>;
  onDeleteEntry: (date: string) => Promise<void>;
  onAddHabit: (habitName: string) => Promise<void>;
  onOpenControlPanel: () => void;
  onOpenGuide: () => void;
  onOpenPrivacy: () => void;
  onOpenMyEntries: () => void;
  onOpenMemoryJar: () => void;
  onToggleDiscreet: () => void;
  onLockNow: () => void;
  onDismissIntro: () => void;
  onToggleEpigraph: () => void;
  onWriteInDiary: (dateIso: string) => void;
}

function createDraft(date: string, existing: JournalEntry | null): JournalEntry {
  if (existing) {
    return {
      ...existing,
      completedHabits: [...existing.completedHabits],
      tags: [...existing.tags],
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
    isMilestone: false,
  };
}

export const TodaySpread: React.FC<TodaySpreadProps> = ({
  selectedDate,
  todayIso,
  existingEntry,
  habits,
  kpis,
  themeName,
  syncModeLabel,
  saving,
  introDismissed,
  epigraphCollapsed,
  discreetMode,
  hasPasscodeLock,
  personalEntryCount,
  onSelectDate,
  onSaveEntry,
  onDeleteEntry,
  onAddHabit,
  onOpenControlPanel,
  onOpenGuide,
  onOpenPrivacy,
  onOpenMyEntries,
  onOpenMemoryJar,
  onToggleDiscreet,
  onLockNow,
  onDismissIntro,
  onToggleEpigraph,
  onWriteInDiary,
}) => {
  const [draft, setDraft] = useState<JournalEntry>(() => createDraft(selectedDate, existingEntry));
  const [tagInput, setTagInput] = useState('');
  const [promptIndex, setPromptIndex] = useState(0);
  const [showPrompt, setShowPrompt] = useState(false);
  const [showQuickHabit, setShowQuickHabit] = useState(false);
  const [quickHabitName, setQuickHabitName] = useState('');
  const [errors, setErrors] = useState<string[]>([]);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [zenOpen, setZenOpen] = useState(false);

  useEffect(() => {
    setDraft(createDraft(selectedDate, existingEntry));
    setShowPrompt(Boolean(existingEntry?.prompt));
    setErrors([]);
    setConfirmDelete(false);
    setDirty(false);
  }, [selectedDate, existingEntry]);

  const updateDraft = <K extends keyof JournalEntry>(key: K, value: JournalEntry[K]) => {
    setDraft((prev) => ({ ...prev, [key]: value }));
    setDirty(true);
    setStatusMessage(null);
    if (errors.length > 0) setErrors([]);
  };

  const toggleHabit = (habit: string) => {
    setDraft((prev) => {
      const exists = prev.completedHabits.includes(habit);
      const next = exists
        ? prev.completedHabits.filter((h) => h !== habit)
        : [...prev.completedHabits, habit].slice(0, BLUEPRINT_LIMITS.HABITS_MAX);
      return { ...prev, completedHabits: next };
    });
    setDirty(true);
    setStatusMessage(null);
    if (errors.length > 0) setErrors([]);
  };

  const handleAddTag = () => {
    const cleaned = tagInput.trim().replace(/^#/, '').slice(0, BLUEPRINT_LIMITS.ITEM_TEXT_MAX);
    if (!cleaned) return;
    if (draft.tags.length >= BLUEPRINT_LIMITS.TAGS_MAX) {
      setErrors([`You can add up to ${BLUEPRINT_LIMITS.TAGS_MAX} tags per entry.`]);
      return;
    }
    if (!draft.tags.some((t) => t.toLowerCase() === cleaned.toLowerCase())) {
      updateDraft('tags', [...draft.tags, cleaned]);
    }
    setTagInput('');
  };

  const handleRemoveTag = (tagToRemove: string) => {
    updateDraft(
      'tags',
      draft.tags.filter((t) => t !== tagToRemove)
    );
  };

  const handleCyclePrompt = () => {
    const nextIdx = (promptIndex + 1) % WRITING_PROMPTS.length;
    setPromptIndex(nextIdx);
    setShowPrompt(true);
    updateDraft('prompt', WRITING_PROMPTS[nextIdx]);
  };

  const handleTogglePrompt = () => {
    if (showPrompt) {
      setShowPrompt(false);
      updateDraft('prompt', '');
    } else {
      setShowPrompt(true);
      updateDraft('prompt', draft.prompt || WRITING_PROMPTS[promptIndex]);
    }
  };

  const handleUseQuoteAsPrompt = (promptText: string) => {
    setShowPrompt(true);
    updateDraft('prompt', promptText.slice(0, BLUEPRINT_LIMITS.PROMPT_MAX));
  };

  const handleQuickAddHabit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = quickHabitName.trim().slice(0, BLUEPRINT_LIMITS.ITEM_TEXT_MAX);
    if (!trimmed) return;
    await onAddHabit(trimmed);
    setQuickHabitName('');
    setShowQuickHabit(false);
  };

  const handleSaveFromZen = async (): Promise<boolean> => {
    const check = validateEntry(draft);
    if (!check.valid) {
      setErrors(check.errors);
      return false;
    }
    setErrors([]);
    const result = await onSaveEntry(draft);
    if (!result.ok) {
      setStatusMessage(null);
      setErrors([result.error || 'Could not save entry. Please try again.']);
      return false;
    }
    setDirty(false);
    setStatusMessage(existingEntry ? 'Entry updated' : 'Entry saved');
    return true;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await handleSaveFromZen();
  };

  const handleConfirmDelete = async () => {
    await onDeleteEntry(selectedDate);
    setConfirmDelete(false);
    setStatusMessage('Entry deleted');
  };

  const handleTogglePin = async () => {
    const nextPinned = !draft.isMilestone;
    const nextDraft: JournalEntry = { ...draft, isMilestone: nextPinned };
    setDraft(nextDraft);
    setErrors([]);

    if (existingEntry && !dirty) {
      const check = validateEntry(nextDraft);
      if (check.valid) {
        const result = await onSaveEntry(nextDraft);
        if (result.ok) {
          setDirty(false);
          setStatusMessage(nextPinned ? 'Reflection pinned' : 'Pin removed');
          return;
        }
        setErrors([result.error || 'Could not update pinned state. Please try again.']);
        return;
      }
    }

    setDirty(true);
    setStatusMessage(nextPinned ? 'Pinned — save page to keep' : null);
  };

  const isToday = selectedDate === todayIso;
  const wordCount = countWords(draft.body);
  const completedCount = draft.completedHabits.filter((h) => habits.includes(h)).length;

  return (
    <section
      id="today"
      aria-labelledby="today-heading"
      className="folio-spread folio-spread--first"
    >
      <div className="folio-container">
        {/* Compact editorial masthead strip */}
        <div
          className="flex flex-wrap items-center justify-between gap-3 pb-3 mb-4 border-b"
          style={{ borderColor: 'var(--rule)' }}
        >
          <div className="flex flex-wrap items-center gap-2 text-xs" style={{ color: 'var(--ink-3)' }}>
            <span className="font-medium" style={{ color: 'var(--ink)' }}>
              Daily Journal
            </span>
            <span aria-hidden="true">·</span>
            <span>{themeName}</span>
            <span aria-hidden="true">·</span>
            <span>{syncModeLabel}</span>
          </div>

          <div className="flex flex-wrap items-center gap-2 sm:gap-2.5">
            <nav aria-label="Jump to section" className="flex md:hidden items-center gap-3 text-xs">
              <a href="#calendar" className="no-underline hover:underline underline-offset-4" style={{ color: 'var(--ink-2)' }}>Calendar</a>
              <span aria-hidden="true" style={{ color: 'var(--ink-3)' }}>·</span>
              <a href="#trends" className="no-underline hover:underline underline-offset-4" style={{ color: 'var(--ink-2)' }}>Trends</a>
              <span aria-hidden="true" style={{ color: 'var(--ink-3)' }}>·</span>
              <a href="#archive" className="no-underline hover:underline underline-offset-4" style={{ color: 'var(--ink-2)' }}>Archive</a>
            </nav>
            {discreetMode && (
              <button
                type="button"
                onClick={onToggleDiscreet}
                className="folio-btn-outline !min-h-[32px] text-xs whitespace-nowrap"
                style={{ borderColor: 'var(--violet-ink)', color: 'var(--violet-ink)' }}
              >
                <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Reveal text</span>
              </button>
            )}
            {hasPasscodeLock && (
              <button
                type="button"
                onClick={onLockNow}
                className="folio-btn-outline !min-h-[32px] text-xs whitespace-nowrap"
                aria-label="Lock journal now"
              >
                <Lock className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Lock</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => setZenOpen(true)}
              className="folio-btn-outline !min-h-[32px] text-xs whitespace-nowrap"
              style={{ borderColor: 'var(--violet-ink)', color: 'var(--violet-ink)' }}
            >
              <Wind className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Zen studio</span>
            </button>
            <button
              type="button"
              onClick={onOpenMemoryJar}
              className="folio-btn-outline !min-h-[32px] text-xs whitespace-nowrap"
            >
              <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Memory jar</span>
            </button>
            <button
              type="button"
              onClick={onOpenMyEntries}
              className="folio-btn-outline !min-h-[32px] text-xs whitespace-nowrap"
              style={{ borderColor: 'var(--ink)', color: 'var(--ink)' }}
            >
              <Library className="w-3.5 h-3.5" aria-hidden="true" />
              <span>
                My entries
                <span className="font-mono-tabular opacity-75"> ({personalEntryCount})</span>
              </span>
            </button>
            <button
              type="button"
              onClick={onOpenPrivacy}
              className="folio-btn-outline !min-h-[32px] text-xs whitespace-nowrap"
            >
              <Shield className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Privacy</span>
            </button>
            <button
              type="button"
              onClick={onOpenGuide}
              className="folio-btn-outline !min-h-[32px] text-xs whitespace-nowrap"
            >
              <BookOpen className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Guide</span>
            </button>
            <button
              type="button"
              onClick={onOpenControlPanel}
              className="folio-btn-outline !min-h-[32px] text-xs whitespace-nowrap"
            >
              <SlidersHorizontal className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Themes &amp; habits</span>
            </button>
          </div>
        </div>

        {/* Dismissible Edition Note */}
        {!introDismissed && (
          <aside
            aria-label="About Folio Journal"
            className="mb-4 px-4 py-3 border flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3"
            style={{
              background: 'var(--paper-raised)',
              borderColor: 'var(--rule)',
            }}
          >
            <div className="space-y-1 max-w-3xl">
              <p className="text-sm leading-snug m-0" style={{ color: 'var(--ink)' }}>
                <strong className="font-semibold">Folio</strong> pairs this structured{' '}
                <strong className="font-medium">Daily Journal</strong>—quick check-ins, 84-day
                rhythm, and sleep trends—with a separate, end-to-end encrypted{' '}
                <strong className="font-medium">Diary</strong> for long-form private writing.
              </p>
              <p
                className="text-xs leading-relaxed m-0 flex flex-wrap items-center gap-x-2 gap-y-1"
                style={{ color: 'var(--ink-3)' }}
              >
                <span className="tabular-nums">
                  <strong className="font-medium" style={{ color: 'var(--ink-2)' }}>01</strong>{' '}
                  Write &amp; check in
                </span>
                <span aria-hidden="true">·</span>
                <span className="tabular-nums">
                  <strong className="font-medium" style={{ color: 'var(--ink-2)' }}>02</strong>{' '}
                  Read patterns &amp; archive
                </span>
                <span aria-hidden="true">·</span>
                <span className="tabular-nums">
                  <strong className="font-medium" style={{ color: 'var(--ink-2)' }}>03</strong>{' '}
                  Open the encrypted Diary
                </span>
              </p>
            </div>

            <div className="flex items-center gap-3 shrink-0">
              <button
                type="button"
                onClick={onOpenGuide}
                className="folio-btn-outline !min-h-[32px] text-xs whitespace-nowrap"
              >
                <BookOpen className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Read guide</span>
              </button>
              <button
                type="button"
                onClick={onDismissIntro}
                aria-label="Dismiss site introduction"
                className="inline-flex items-center gap-1 bg-transparent border-0 px-1 py-1.5 text-xs underline underline-offset-4 cursor-pointer whitespace-nowrap"
                style={{ color: 'var(--ink-3)' }}
              >
                <X className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Dismiss</span>
              </button>
            </div>
          </aside>
        )}

        {/* Collapsible Daily Epigraph */}
        <DailyQuoteBanner
          selectedDate={selectedDate}
          isToday={isToday}
          collapsed={epigraphCollapsed}
          onToggleCollapsed={onToggleEpigraph}
          onUseAsPrompt={handleUseQuoteAsPrompt}
        />

        {/* Two-Page Spined Editorial Spread */}
        <form onSubmit={handleSubmit} noValidate className="folio-ribbon-spread pt-2">
          <div className="folio-spine-grid folio-spine-grid--spined">
            {/* LEFT PAGE: Writing & Reflection */}
            <div className="col-span-12 lg:col-span-6 lg:pr-5 flex flex-col gap-5">
              {/* Date Navigation & Heading */}
              <div>
                <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
                  <p className="text-xs font-medium" style={{ color: 'var(--ink-3)' }}>
                    01 — {isToday ? "Today's page" : 'Journal page'}
                    {existingEntry ? ' · Logged' : ' · New page'}
                  </p>

                  <div className="flex items-center gap-1">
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
                        className="folio-btn-outline !min-h-[32px] !px-2.5 text-xs ml-1"
                      >
                        Today
                      </button>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap items-baseline justify-between gap-3">
                  <h1
                    id="today-heading"
                    className="font-display text-3xl sm:text-4xl lg:text-[42px] leading-[1.08] tracking-[-0.025em] text-balance"
                    style={{ color: 'var(--ink)' }}
                  >
                    {formatLongDate(selectedDate)}
                  </h1>
                  <button
                    type="button"
                    onClick={() => onWriteInDiary(selectedDate)}
                    className="bg-transparent border-0 p-0 text-xs font-medium underline underline-offset-4 cursor-pointer whitespace-nowrap"
                    style={{ color: 'var(--violet-ink)' }}
                  >
                    Write in diary →
                  </button>
                </div>
              </div>

              <hr className="border-0 border-t m-0" style={{ borderColor: 'var(--ink)' }} />

              {/* Optional gentle writing prompt */}
              <div className="flex flex-col gap-2">
                <div className="flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={handleTogglePrompt}
                    className="text-xs font-medium underline underline-offset-4 cursor-pointer bg-transparent border-0 p-0"
                    style={{ color: 'var(--violet-ink)' }}
                  >
                    {showPrompt ? 'Hide prompt' : 'Need a writing prompt?'}
                  </button>
                  {showPrompt && (
                    <button
                      type="button"
                      onClick={handleCyclePrompt}
                      className="inline-flex items-center gap-1.5 text-xs bg-transparent border-0 p-0 cursor-pointer"
                      style={{ color: 'var(--ink-3)' }}
                    >
                      <RefreshCw className="w-3 h-3" aria-hidden="true" />
                      <span>Another prompt</span>
                    </button>
                  )}
                </div>

                {showPrompt && (
                  <p
                    className={`font-display italic text-base py-2.5 px-3.5 border ${discreetMode ? 'folio-discreet-veil' : ''}`}
                    style={{
                      background: 'var(--paper-subtle)',
                      borderColor: 'var(--rule)',
                      color: 'var(--ink-2)',
                    }}
                  >
                    {draft.prompt || WRITING_PROMPTS[promptIndex]}
                  </p>
                )}
              </div>

              {/* Headline */}
              <div>
                <label
                  htmlFor="entry-title"
                  className="block text-xs font-medium mb-1.5"
                  style={{ color: 'var(--ink-2)' }}
                >
                  Headline for the day
                </label>
                <input
                  id="entry-title"
                  type="text"
                  maxLength={BLUEPRINT_LIMITS.TITLE_MAX}
                  value={draft.title}
                  onChange={(e) => updateDraft('title', e.target.value)}
                  placeholder="Give today a short title…"
                  data-discreet={discreetMode ? 'true' : 'false'}
                  className={`folio-input px-3.5 py-2.5 font-display text-lg ${discreetMode ? 'folio-discreet-veil' : ''}`}
                />
              </div>

              {/* Freeform Reflection with interactive Ribbon Bookmark pin toggle */}
              <div className="relative">
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <label
                    htmlFor="entry-body"
                    className="text-xs font-medium"
                    style={{ color: 'var(--ink-2)' }}
                  >
                    Daily reflection
                  </label>
                  <div className="flex items-center gap-3">
                    <span className="font-mono-tabular text-xs" style={{ color: 'var(--ink-3)' }}>
                      {wordCount} {wordCount === 1 ? 'word' : 'words'}
                    </span>
                    <button
                      type="button"
                      onClick={() => void handleTogglePin()}
                      disabled={saving}
                      aria-pressed={draft.isMilestone}
                      aria-label={
                        draft.isMilestone
                          ? 'Unpin this daily reflection'
                          : 'Pin this daily reflection as an important milestone'
                      }
                      title={
                        draft.isMilestone
                          ? 'Pinned reflection — click to unpin'
                          : 'Pin this important reflection'
                      }
                      className="folio-ribbon-toggle"
                    >
                      <Bookmark
                        className="w-3 h-3 shrink-0"
                        fill={draft.isMilestone ? 'currentColor' : 'none'}
                        strokeWidth={2.2}
                        aria-hidden="true"
                      />
                      <span>{draft.isMilestone ? 'Pinned' : 'Pin'}</span>
                      <span className="folio-ribbon-toggle__tail" aria-hidden="true" />
                    </button>
                  </div>
                </div>
                <textarea
                  id="entry-body"
                  rows={7}
                  maxLength={BLUEPRINT_LIMITS.BODY_MAX}
                  value={draft.body}
                  onChange={(e) => updateDraft('body', e.target.value)}
                  placeholder="Write freely about how the day unfolded—thoughts, moments, lessons, or loose notes…"
                  data-discreet={discreetMode ? 'true' : 'false'}
                  className={`folio-textarea px-3.5 py-3 pr-11 resize-y min-h-[176px] ${discreetMode ? 'folio-discreet-veil' : ''}`}
                />
              </div>

              {/* Daily Highlight / Gratitude */}
              <div>
                <label
                  htmlFor="entry-highlight"
                  className="block text-xs font-medium mb-1.5"
                  style={{ color: 'var(--ink-2)' }}
                >
                  Highlight or gratitude
                </label>
                <input
                  id="entry-highlight"
                  type="text"
                  maxLength={BLUEPRINT_LIMITS.HIGHLIGHT_MAX}
                  value={draft.highlight}
                  onChange={(e) => updateDraft('highlight', e.target.value)}
                  placeholder="One moment worth keeping from today…"
                  data-discreet={discreetMode ? 'true' : 'false'}
                  className={`folio-input px-3.5 py-2 text-sm ${discreetMode ? 'folio-discreet-veil' : ''}`}
                />
              </div>

              {/* Tags & Milestone Toggle */}
              <div
                className="flex flex-col gap-3 pt-3 border-t"
                style={{ borderColor: 'var(--rule)' }}
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2 flex-1 min-w-[200px]">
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
                          handleAddTag();
                        }
                      }}
                      placeholder="Add tag (e.g. focus, calm)"
                      className="folio-input px-3 py-1.5 text-xs flex-1 sm:max-w-[240px]"
                    />
                    <button
                      type="button"
                      onClick={handleAddTag}
                      className="folio-btn-outline !min-h-[32px] !px-3 text-xs"
                    >
                      Add tag
                    </button>
                  </div>

                  <label className="inline-flex items-center gap-2 text-xs cursor-pointer select-none" style={{ color: 'var(--ink-2)' }}>
                    <input
                      type="checkbox"
                      checked={draft.isMilestone}
                      onChange={(e) => updateDraft('isMilestone', e.target.checked)}
                      className="w-4 h-4 accent-[var(--violet)]"
                    />
                    <Bookmark className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Mark as timeline milestone</span>
                  </label>
                </div>

                {draft.tags.length > 0 && (
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs">
                    {draft.tags.map((tag) => (
                      <span
                        key={tag}
                        className="inline-flex items-center gap-1 font-mono-tabular"
                        style={{ color: 'var(--violet-ink)' }}
                      >
                        <span>#{tag}</span>
                        <button
                          type="button"
                          onClick={() => handleRemoveTag(tag)}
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
              </div>
            </div>

            {/* RIGHT PAGE: Daily Check-In (Mood, Energy, Sleep, Habits) */}
            <div className="col-span-12 lg:col-span-6 lg:pl-5 flex flex-col gap-6">
              <div>
                <p className="text-xs font-medium mb-1" style={{ color: 'var(--ink-3)' }}>
                  Daily Check-In
                </p>
                <h2 className="font-display text-2xl leading-tight" style={{ color: 'var(--ink)' }}>
                  Mood, energy, sleep &amp; habits
                </h2>
              </div>

              {/* Mood 1..5 */}
              <div>
                <div className="flex items-baseline justify-between mb-2">
                  <span className="text-xs font-medium" style={{ color: 'var(--ink-2)' }}>
                    Mood
                  </span>
                  <span className="font-mono-tabular text-xs" style={{ color: 'var(--violet-ink)' }}>
                    {draft.mood} / 5 · {MOOD_LABELS[draft.mood]}
                  </span>
                </div>
                <div className="folio-seg-group w-full" role="group" aria-label="Daily mood rating">
                  {[1, 2, 3, 4, 5].map((level) => (
                    <button
                      key={level}
                      type="button"
                      className="folio-seg-btn flex-1"
                      aria-pressed={draft.mood === level}
                      onClick={() => updateDraft('mood', level)}
                    >
                      <span className="font-mono-tabular">{level}</span>
                      <span className="hidden sm:inline">{MOOD_LABELS[level]}</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Energy 1..5 */}
              <div>
                <div className="flex items-baseline justify-between mb-2">
                  <span className="text-xs font-medium" style={{ color: 'var(--ink-2)' }}>
                    Energy
                  </span>
                  <span className="font-mono-tabular text-xs" style={{ color: 'var(--vermilion-ink)' }}>
                    {draft.energy} / 5 · {ENERGY_LABELS[draft.energy]}
                  </span>
                </div>
                <div className="folio-seg-group w-full" role="group" aria-label="Daily energy rating">
                  {[1, 2, 3, 4, 5].map((level) => (
                    <button
                      key={level}
                      type="button"
                      className="folio-seg-btn flex-1"
                      aria-pressed={draft.energy === level}
                      onClick={() => updateDraft('energy', level)}
                    >
                      <span className="font-mono-tabular">{level}</span>
                      <span className="hidden sm:inline">{ENERGY_LABELS[level]}</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Sleep Hours */}
              <div className="pb-5 border-b" style={{ borderColor: 'var(--rule)' }}>
                <div className="flex items-baseline justify-between mb-2">
                  <label htmlFor="sleep-slider" className="text-xs font-medium" style={{ color: 'var(--ink-2)' }}>
                    Sleep last night
                  </label>
                  <span className="font-mono-tabular text-sm font-medium" style={{ color: 'var(--ink)' }}>
                    {draft.sleepHours.toFixed(1)} hrs
                  </span>
                </div>
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => updateDraft('sleepHours', Math.max(0, Number((draft.sleepHours - 0.5).toFixed(1))))}
                    className="folio-btn-outline !min-h-[32px] !px-2.5 font-mono-tabular"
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
                    onChange={(e) => updateDraft('sleepHours', Number(e.target.value))}
                    className="folio-range flex-1"
                  />
                  <button
                    type="button"
                    onClick={() => updateDraft('sleepHours', Math.min(24, Number((draft.sleepHours + 0.5).toFixed(1))))}
                    className="folio-btn-outline !min-h-[32px] !px-2.5 font-mono-tabular"
                    aria-label="Increase sleep by 0.5 hours"
                  >
                    +
                  </button>
                </div>
              </div>

              {/* Daily Habits Checklist */}
              <div>
                <div className="flex items-center justify-between gap-2 mb-3">
                  <div>
                    <span className="text-xs font-medium" style={{ color: 'var(--ink-2)' }}>
                      Daily habits
                    </span>
                    <span className="ml-2 font-mono-tabular text-xs" style={{ color: 'var(--ink-3)' }}>
                      {completedCount} of {habits.length} done
                    </span>
                  </div>
                  {habits.length < BLUEPRINT_LIMITS.HABITS_MAX && (
                    <button
                      type="button"
                      onClick={() => setShowQuickHabit((v) => !v)}
                      className="inline-flex items-center gap-1 text-xs font-medium bg-transparent border-0 p-0 cursor-pointer"
                      style={{ color: 'var(--violet-ink)' }}
                    >
                      <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Add habit</span>
                    </button>
                  )}
                </div>

                {showQuickHabit && (
                  <div className="flex items-center gap-2 mb-3">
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
                          void handleQuickAddHabit(e);
                        }
                      }}
                      placeholder="e.g. Meditate 10m"
                      className="folio-input px-3 py-1.5 text-xs flex-1"
                    />
                    <button
                      type="button"
                      onClick={(e) => void handleQuickAddHabit(e)}
                      className="folio-btn-outline !min-h-[32px] !px-3 text-xs"
                    >
                      Save habit
                    </button>
                  </div>
                )}

                <div
                  className="grid grid-cols-1 sm:grid-cols-2 border-t border-l"
                  style={{ borderColor: 'var(--rule)' }}
                >
                  {habits.map((habit) => {
                    const checked = draft.completedHabits.includes(habit);
                    return (
                      <button
                        key={habit}
                        type="button"
                        role="checkbox"
                        aria-checked={checked}
                        onClick={() => toggleHabit(habit)}
                        className="folio-hover-lift flex items-center justify-between gap-2 px-3.5 py-3 text-left text-sm border-r border-b cursor-pointer"
                        style={{
                          borderColor: 'var(--rule)',
                          background: checked ? 'var(--paper-raised)' : 'transparent',
                          color: checked ? 'var(--ink)' : 'var(--ink-2)',
                        }}
                      >
                        <span className="truncate font-medium">{habit}</span>
                        <span
                          aria-hidden="true"
                          className="w-4 h-4 shrink-0 border flex items-center justify-center"
                          style={{
                            borderColor: checked ? 'var(--violet)' : 'var(--rule)',
                            background: checked ? 'var(--violet)' : 'transparent',
                            color: 'var(--on-violet)',
                          }}
                        >
                          {checked && <Check className="w-3 h-3 stroke-[3]" />}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Validation Errors */}
              {errors.length > 0 && (
                <div
                  role="alert"
                  className="p-3 border text-xs"
                  style={{
                    borderColor: 'var(--vermilion)',
                    background: 'var(--paper-raised)',
                    color: 'var(--vermilion-ink)',
                  }}
                >
                  {errors.map((err) => (
                    <p key={err} className="m-0">
                      {err}
                    </p>
                  ))}
                </div>
              )}

              {/* Primary Save & Delete Controls */}
              <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                <div className="flex items-center gap-3">
                  <button
                    type="submit"
                    disabled={saving}
                    className="folio-btn-primary"
                  >
                    <Check className="w-4 h-4" aria-hidden="true" />
                    <span>
                      {saving
                        ? 'Saving…'
                        : existingEntry
                          ? 'Update entry'
                          : 'Save entry'}
                    </span>
                  </button>

                  {statusMessage && (
                    <span
                      role="status"
                      aria-live="polite"
                      className="inline-flex items-center gap-2 text-xs font-medium"
                      style={{ color: 'var(--violet-ink)' }}
                    >
                      <span>{statusMessage}</span>
                      {statusMessage !== 'Entry deleted' && (
                        <button
                          type="button"
                          onClick={onOpenMyEntries}
                          className="underline underline-offset-4 bg-transparent border-0 p-0 text-xs font-medium cursor-pointer"
                          style={{ color: 'var(--ink)' }}
                        >
                          View in My entries
                        </button>
                      )}
                    </span>
                  )}

                  {!statusMessage && dirty && (
                    <span className="text-xs" style={{ color: 'var(--ink-3)' }}>
                      Unsaved changes
                    </span>
                  )}
                </div>

                {existingEntry && (
                  <div className="flex items-center gap-2">
                    {confirmDelete ? (
                      <>
                        <button
                          type="button"
                          onClick={handleConfirmDelete}
                          className="folio-btn-outline !min-h-[34px] text-xs"
                          style={{ borderColor: 'var(--vermilion)', color: 'var(--vermilion-ink)' }}
                        >
                          Confirm delete
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDelete(false)}
                          className="folio-btn-outline !min-h-[34px] text-xs"
                        >
                          Cancel
                        </button>
                      </>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDelete(true)}
                        className="folio-btn-outline !min-h-[34px] text-xs"
                        aria-label={`Delete entry for ${selectedDate}`}
                      >
                        <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Delete</span>
                      </button>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>
        </form>

        {/* Full-Width 4-Column Editorial KPI Strip */}
        <div
          aria-label="Journal summary metrics"
          className="grid grid-cols-2 lg:grid-cols-4 mt-12 border-t border-b"
          style={{ borderTopColor: 'var(--ink)', borderBottomColor: 'var(--rule)' }}
        >
          <div
            className="py-5 pr-4 lg:pr-6 border-b lg:border-b-0 border-r"
            style={{ borderColor: 'var(--rule)' }}
          >
            <span
              className="block font-display text-4xl sm:text-5xl tabular-nums leading-none mb-2"
              style={{ color: 'var(--ink)' }}
            >
              {kpis.totalEntries}
            </span>
            <span className="block text-xs font-medium" style={{ color: 'var(--ink-2)' }}>
              logged journal days
            </span>
            <span className="block text-xs font-mono-tabular mt-1" style={{ color: 'var(--ink-3)' }}>
              {kpis.totalWords.toLocaleString()} words written
            </span>
          </div>

          <div
            className="py-5 pl-4 lg:px-6 border-b lg:border-b-0 lg:border-r"
            style={{ borderColor: 'var(--rule)' }}
          >
            <span
              className="block font-display text-4xl sm:text-5xl tabular-nums leading-none mb-2"
              style={{ color: 'var(--ink)' }}
            >
              {kpis.currentStreak}
              <span className="text-xl ml-1" style={{ color: 'var(--ink-3)' }}>
                d
              </span>
            </span>
            <span className="block text-xs font-medium" style={{ color: 'var(--ink-2)' }}>
              current writing streak
            </span>
            <span className="block text-xs font-mono-tabular mt-1" style={{ color: 'var(--violet-ink)' }}>
              Best streak: {kpis.longestStreak} days
            </span>
          </div>

          <div
            className="py-5 pr-4 lg:px-6 border-r"
            style={{ borderColor: 'var(--rule)' }}
          >
            <span
              className="block font-display text-4xl sm:text-5xl tabular-nums leading-none mb-2"
              style={{ color: 'var(--ink)' }}
            >
              {kpis.avgMood30d !== null ? kpis.avgMood30d.toFixed(1) : '—'}
              {kpis.avgMood30d !== null && (
                <span className="text-xl ml-1" style={{ color: 'var(--ink-3)' }}>
                  /5
                </span>
              )}
            </span>
            <span className="block text-xs font-medium" style={{ color: 'var(--ink-2)' }}>
              30-day average mood
            </span>
            <span className="block text-xs font-mono-tabular mt-1" style={{ color: 'var(--ink-3)' }}>
              Avg sleep: {kpis.avgSleep30d !== null ? `${kpis.avgSleep30d.toFixed(1)}h` : '—'}
            </span>
          </div>

          <div className="py-5 pl-4 lg:pl-6">
            <span
              className="block font-display text-4xl sm:text-5xl tabular-nums leading-none mb-2"
              style={{ color: 'var(--ink)' }}
            >
              {kpis.habitRate30d !== null ? `${kpis.habitRate30d}%` : '—'}
            </span>
            <span className="block text-xs font-medium" style={{ color: 'var(--ink-2)' }}>
              30-day habit completion
            </span>
            <span className="block text-xs font-mono-tabular mt-1" style={{ color: 'var(--ink-3)' }}>
              Across {habits.length} daily habits
            </span>
          </div>
        </div>
      </div>

      <ZenFocusModal
        open={zenOpen}
        draft={draft}
        saving={saving}
        onChangeField={updateDraft}
        onSave={handleSaveFromZen}
        onClose={() => setZenOpen(false)}
      />
    </section>
  );
};
