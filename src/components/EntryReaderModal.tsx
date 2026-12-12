import React, { useEffect, useRef, useState } from 'react';
import {
  Bookmark,
  BookOpen,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  Eye,
  PenLine,
  X,
} from 'lucide-react';
import { ENERGY_LABELS, MOOD_LABELS, type JournalEntry } from '../types/journal';
import {
  estimateReadingMinutes,
  formatLongDate,
  formatShortDate,
} from '../utils/analytics';
import { computeTaskSummary, countEntryWords } from '../utils/rollups';

interface EntryReaderModalProps {
  entry: JournalEntry | null;
  habits: string[];
  discreetMode: boolean;
  currentIndex: number;
  totalCount: number;
  hasNewer: boolean;
  hasOlder: boolean;
  onClose: () => void;
  onStepNewer: () => void;
  onStepOlder: () => void;
  onEditEntry: (dateIso: string) => void;
  onSelectTag: (tag: string) => void;
}

export const EntryReaderModal: React.FC<EntryReaderModalProps> = ({
  entry,
  habits,
  discreetMode,
  currentIndex,
  totalCount,
  hasNewer,
  hasOlder,
  onClose,
  onStepNewer,
  onStepOlder,
  onEditEntry,
  onSelectTag,
}) => {
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const bodyRef = useRef<HTMLDivElement | null>(null);
  const [revealLocally, setRevealLocally] = useState(false);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (entry && !dialog.open) {
      dialog.showModal();
    } else if (!entry && dialog.open) {
      dialog.close();
    }
  }, [entry]);

  useEffect(() => {
    setRevealLocally(false);
    if (bodyRef.current) {
      bodyRef.current.scrollTop = 0;
    }
  }, [entry?.date]);

  useEffect(() => {
    if (!entry) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft' && hasNewer) {
        e.preventDefault();
        onStepNewer();
      } else if (e.key === 'ArrowRight' && hasOlder) {
        e.preventDefault();
        onStepOlder();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [entry, hasNewer, hasOlder, onStepNewer, onStepOlder]);

  if (!entry) {
    return (
      <dialog ref={dialogRef} className="folio-dialog" aria-hidden="true" />
    );
  }

  const veiled = discreetMode && !revealLocally;
  const words = countEntryWords(entry);
  const readingMins = estimateReadingMinutes(entry);
  const paragraphs = entry.body
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean);
  const completedInRoster = entry.completedHabits.filter((h) => habits.includes(h));
  const habitsTotal = Math.max(habits.length, completedInRoster.length);
  const entryLogs = entry.logs ?? [];
  const entryTasks = entry.tasks ?? [];
  const taskSummary = computeTaskSummary(entryTasks);

  return (
    <dialog
      ref={dialogRef}
      className="folio-dialog"
      style={{ maxWidth: '760px' }}
      aria-labelledby="reader-edition-headline"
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
          className="h-11 px-5 flex items-center justify-between gap-3 shrink-0"
          style={{ background: 'var(--band)', color: 'var(--white)' }}
        >
          <div className="flex items-center gap-2 text-xs min-w-0">
            <BookOpen className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span className="font-semibold tracking-wide whitespace-nowrap">
              Reader’s Edition
            </span>
            {totalCount > 0 && currentIndex >= 0 && (
              <>
                <span aria-hidden="true" className="opacity-50">
                  ·
                </span>
                <span className="font-mono-tabular opacity-80 whitespace-nowrap">
                  Page {currentIndex + 1} of {totalCount}
                </span>
              </>
            )}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                const targetDate = entry.date;
                onClose();
                onEditEntry(targetDate);
              }}
              className="h-7 px-2.5 text-xs font-medium border inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              style={{
                borderColor: 'var(--band-hairline)',
                background: 'transparent',
                color: 'var(--white)',
              }}
            >
              <PenLine className="w-3 h-3" aria-hidden="true" />
              <span>Edit page</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="h-7 px-2.5 text-xs font-medium border inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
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
        </div>

        {/* Scrollable Editorial Reading Sheet */}
        <div
          ref={bodyRef}
          className="folio-ribbon-sheet relative px-6 sm:px-10 py-7 sm:py-9 overflow-y-auto flex-1"
          style={{ background: 'var(--paper)' }}
        >
          <article className="max-w-prose mx-auto flex flex-col gap-6">
            {/* Dateline & Unboxed Metadata Kicker */}
            <header className="flex flex-col gap-3">
              <div
                className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs"
                style={{ color: 'var(--ink-3)' }}
              >
                <time dateTime={entry.date} className="font-mono-tabular font-medium" style={{ color: 'var(--ink-2)' }}>
                  {formatLongDate(entry.date)}
                </time>
                <span aria-hidden="true">·</span>
                <span className="font-mono-tabular">{readingMins} min read</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono-tabular">
                  {words} {words === 1 ? 'word' : 'words'}
                </span>
                {entry.isMilestone && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span
                      className="inline-flex items-center gap-1 font-medium"
                      style={{ color: 'var(--violet-ink)' }}
                    >
                      <Bookmark className="w-3 h-3" aria-hidden="true" />
                      <span>Milestone</span>
                    </span>
                  </>
                )}
                {entry.isSample && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span>Starter sample</span>
                  </>
                )}
              </div>

              <h1
                id="reader-edition-headline"
                className={`font-display text-3xl sm:text-4xl leading-[1.12] tracking-[-0.025em] m-0 ${veiled ? 'folio-discreet-veil' : ''}`}
                style={{ color: 'var(--ink)', textWrap: 'balance' }}
              >
                {entry.title || 'Untitled daily page'}
              </h1>

              {veiled && (
                <div className="pt-1">
                  <button
                    type="button"
                    onClick={() => setRevealLocally(true)}
                    className="folio-btn-outline !min-h-[30px] text-xs whitespace-nowrap"
                    style={{ borderColor: 'var(--violet-ink)', color: 'var(--violet-ink)' }}
                  >
                    <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Reveal text while reading</span>
                  </button>
                </div>
              )}
            </header>

            <hr className="border-0 border-t m-0" style={{ borderColor: 'var(--ink)' }} />

            {/* Prompt context if present */}
            {entry.prompt && (
              <p
                className={`text-xs italic m-0 ${veiled ? 'folio-discreet-veil' : ''}`}
                style={{ color: 'var(--ink-3)' }}
              >
                Prompt: {entry.prompt}
              </p>
            )}

            {/* Pull-quote highlight framed by top/bottom hairline rules */}
            {entry.highlight && (
              <blockquote
                className={`m-0 py-4 border-y ${veiled ? 'folio-discreet-veil' : ''}`}
                style={{ borderColor: 'var(--rule)' }}
              >
                <p
                  className="font-mono-tabular text-[11px] uppercase tracking-[0.08em] mb-1.5"
                  style={{ color: 'var(--violet-ink)' }}
                >
                  Highlight of the day
                </p>
                <p
                  className="font-display italic text-xl sm:text-2xl leading-snug m-0"
                  style={{ color: 'var(--ink)', textWrap: 'balance' }}
                >
                  “{entry.highlight}”
                </p>
              </blockquote>
            )}

            {/* Main Reflection Prose */}
            {paragraphs.length > 0 ? (
              <div
                className={`folio-reader-prose flex flex-col gap-4 text-[16px] leading-[1.8] ${veiled ? 'folio-discreet-veil' : ''}`}
                style={{ color: 'var(--ink)' }}
              >
                {paragraphs.map((para, idx) => (
                  <p
                    key={idx}
                    className={`m-0 whitespace-pre-line ${
                      idx === 0 && para.length >= 40
                        ? 'first-letter:font-display first-letter:text-5xl first-letter:leading-[0.82] first-letter:float-left first-letter:mr-3 first-letter:mt-1'
                        : ''
                    }`}
                  >
                    {para}
                  </p>
                ))}
              </div>
            ) : entryLogs.length === 0 && entryTasks.length === 0 ? (
              <p className="text-sm italic m-0" style={{ color: 'var(--ink-3)' }}>
                No long-form reflection was recorded on this page—only check-in notes.
              </p>
            ) : null}

            {/* Intraday Timestamped Work Timeline */}
            {entryLogs.length > 0 && (
              <section
                aria-label="Timestamped work logs"
                className="pt-5 border-t flex flex-col gap-3"
                style={{ borderColor: 'var(--rule)' }}
              >
                <div className="flex items-center justify-between gap-2">
                  <span
                    className="inline-flex items-center gap-1.5 text-xs font-medium"
                    style={{ color: 'var(--ink-2)' }}
                  >
                    <Clock className="w-3.5 h-3.5" style={{ color: 'var(--violet-ink)' }} aria-hidden="true" />
                    <span>Timeline work logs</span>
                  </span>
                  <span className="font-mono-tabular text-xs" style={{ color: 'var(--ink-3)' }}>
                    {entryLogs.length} {entryLogs.length === 1 ? 'entry' : 'entries'}
                  </span>
                </div>
                <ol
                  className="list-none m-0 p-0 border-l-2 pl-4 flex flex-col gap-2.5"
                  style={{ borderColor: 'var(--rule)' }}
                >
                  {entryLogs.map((log) => (
                    <li key={log.id} className="flex flex-col gap-0.5">
                      <div className="flex items-center gap-2.5 text-xs font-mono-tabular">
                        <span className="font-medium" style={{ color: 'var(--violet-ink)' }}>
                          {log.time}
                        </span>
                        <span style={{ color: 'var(--ink-3)' }}>
                          Mood {log.mood}/5 · Energy {log.energy}/5
                        </span>
                      </div>
                      <p
                        className={`text-sm leading-relaxed m-0 ${veiled ? 'folio-discreet-veil' : ''}`}
                        style={{ color: 'var(--ink)' }}
                      >
                        {log.note}
                      </p>
                    </li>
                  ))}
                </ol>
              </section>
            )}

            {/* Daily Work & To-Do Checklist */}
            {entryTasks.length > 0 && (
              <section
                aria-label="Daily tasks"
                className="pt-5 border-t flex flex-col gap-3"
                style={{ borderColor: 'var(--rule)' }}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-medium" style={{ color: 'var(--ink-2)' }}>
                    Daily work tasks
                  </span>
                  <span className="font-mono-tabular text-xs" style={{ color: 'var(--violet-ink)' }}>
                    {taskSummary.completed}/{taskSummary.total} done ({taskSummary.rate}%)
                  </span>
                </div>
                <ul className="list-none m-0 p-0 flex flex-col gap-2">
                  {entryTasks.map((task) => (
                    <li key={task.id} className="flex items-start gap-2.5 text-sm">
                      <span
                        aria-hidden="true"
                        className="w-4 h-4 mt-0.5 shrink-0 border flex items-center justify-center"
                        style={{
                          borderColor: task.done ? 'var(--violet)' : 'var(--rule)',
                          background: task.done ? 'var(--violet)' : 'transparent',
                          color: 'var(--on-violet)',
                        }}
                      >
                        {task.done && <Check className="w-3 h-3 stroke-[3]" />}
                      </span>
                      <span
                        className={`${task.done ? 'line-through opacity-75' : ''} ${veiled ? 'folio-discreet-veil' : ''}`}
                        style={{ color: task.done ? 'var(--ink-3)' : 'var(--ink)' }}
                      >
                        {task.text}
                        {task.carriedFromDate && (
                          <span
                            className="ml-2 font-mono-tabular text-[11px]"
                            style={{ color: 'var(--ink-3)' }}
                          >
                            (from {formatShortDate(task.carriedFromDate)})
                          </span>
                        )}
                      </span>
                    </li>
                  ))}
                </ul>
              </section>
            )}

            {/* Editorial Check-In Ledger */}
            <section
              aria-label="Daily check-in summary"
              className="mt-2 pt-5 border-t flex flex-col gap-4"
              style={{ borderColor: 'var(--rule)' }}
            >
              <dl
                className="grid grid-cols-2 sm:grid-cols-4 gap-4 m-0 pb-4 border-b"
                style={{ borderColor: 'var(--rule)' }}
              >
                <div>
                  <dt className="text-[11px] font-medium mb-1" style={{ color: 'var(--ink-3)' }}>
                    Mood
                  </dt>
                  <dd
                    className="m-0 font-mono-tabular text-sm font-medium"
                    style={{
                      color:
                        entry.mood >= 4
                          ? 'var(--violet-ink)'
                          : entry.mood <= 2
                            ? 'var(--vermilion-ink)'
                            : 'var(--ink)',
                    }}
                  >
                    {entry.mood}/5 · {MOOD_LABELS[entry.mood]}
                  </dd>
                </div>

                <div>
                  <dt className="text-[11px] font-medium mb-1" style={{ color: 'var(--ink-3)' }}>
                    Energy
                  </dt>
                  <dd className="m-0 font-mono-tabular text-sm" style={{ color: 'var(--ink)' }}>
                    {entry.energy}/5 · {ENERGY_LABELS[entry.energy]}
                  </dd>
                </div>

                <div>
                  <dt className="text-[11px] font-medium mb-1" style={{ color: 'var(--ink-3)' }}>
                    Sleep
                  </dt>
                  <dd className="m-0 font-mono-tabular text-sm" style={{ color: 'var(--ink)' }}>
                    {entry.sleepHours.toFixed(1)} hrs
                  </dd>
                </div>

                <div>
                  <dt className="text-[11px] font-medium mb-1" style={{ color: 'var(--ink-3)' }}>
                    Habits completed
                  </dt>
                  <dd className="m-0 font-mono-tabular text-sm" style={{ color: 'var(--ink)' }}>
                    {entry.completedHabits.length} of {habitsTotal}
                  </dd>
                </div>
              </dl>

              {entry.completedHabits.length > 0 && (
                <div className="text-xs leading-relaxed" style={{ color: 'var(--ink-2)' }}>
                  <span className="font-medium mr-2" style={{ color: 'var(--ink-3)' }}>
                    Routines kept:
                  </span>
                  <span>{entry.completedHabits.join(' · ')}</span>
                </div>
              )}

              {entry.tags.length > 0 && (
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
                  <span className="font-medium" style={{ color: 'var(--ink-3)' }}>
                    Topics:
                  </span>
                  {entry.tags.map((tag) => (
                    <button
                      key={tag}
                      type="button"
                      onClick={() => {
                        onClose();
                        onSelectTag(tag);
                      }}
                      className="font-mono-tabular bg-transparent border-0 p-0 cursor-pointer hover:underline underline-offset-4"
                      style={{ color: 'var(--violet-ink)' }}
                    >
                      #{tag}
                    </button>
                  ))}
                </div>
              )}
            </section>
          </article>
        </div>

        {/* Footer Page-Turning Bar */}
        <div
          className="px-5 py-3 border-t flex items-center justify-between gap-3 shrink-0"
          style={{ borderColor: 'var(--rule)', background: 'var(--paper-raised)' }}
        >
          <button
            type="button"
            onClick={onStepNewer}
            disabled={!hasNewer}
            className="folio-btn-outline !min-h-[32px] text-xs whitespace-nowrap disabled:opacity-40"
          >
            <ChevronLeft className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Newer page</span>
          </button>

          <button
            type="button"
            onClick={() => {
              const targetDate = entry.date;
              onClose();
              onEditEntry(targetDate);
            }}
            className="text-xs font-medium underline underline-offset-4 bg-transparent border-0 p-0 cursor-pointer whitespace-nowrap"
            style={{ color: 'var(--ink-2)' }}
          >
            Edit on Today’s spread
          </button>

          <button
            type="button"
            onClick={onStepOlder}
            disabled={!hasOlder}
            className="folio-btn-outline !min-h-[32px] text-xs whitespace-nowrap disabled:opacity-40"
          >
            <span>Older page</span>
            <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>
      </div>
    </dialog>
  );
};
