import React, { useEffect, useMemo, useRef, useState } from 'react';
import { BookOpen, Shuffle, Sparkles, X } from 'lucide-react';
import { MOOD_LABELS, type JournalEntry } from '../types/journal';
import { formatLongDate } from '../utils/analytics';
import { computePersonalInsights, pickRandomMemory } from '../utils/insights';

interface MemoryJarModalProps {
  open: boolean;
  entries: JournalEntry[];
  habits: string[];
  isHogwarts?: boolean;
  onClose: () => void;
  onOpenEntry: (date: string) => void;
}

export const MemoryJarModal: React.FC<MemoryJarModalProps> = ({
  open,
  entries,
  habits,
  isHogwarts = false,
  onClose,
  onOpenEntry,
}) => {
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const [memory, setMemory] = useState<JournalEntry | null>(null);

  const insights = useMemo(
    () => computePersonalInsights(entries, habits),
    [entries, habits]
  );

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      dialog.showModal();
      setMemory((prev) => {
        if (prev && entries.some((e) => e.date === prev.date)) return prev;
        return pickRandomMemory(entries);
      });
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open, entries]);

  const handleDrawAnother = () => {
    setMemory(pickRandomMemory(entries, memory?.date));
  };

  return (
    <dialog
      ref={dialogRef}
      className="folio-dialog !max-w-[660px]"
      aria-labelledby="memory-jar-title"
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
          <h2 id="memory-jar-title" className="text-xs font-semibold tracking-wide">
            {isHogwarts ? 'The Pensieve & Personal Patterns' : 'Memory Jar & Personal Patterns'}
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

        {/* Scrollable Content */}
        <div className="p-6 overflow-y-auto flex flex-col gap-6">
          {/* 1. Memory Jar Draw */}
          <section aria-labelledby="memory-draw-heading" className="flex flex-col gap-3">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h3 id="memory-draw-heading" className="font-display text-xl" style={{ color: 'var(--ink)' }}>
                  Revisit a past page
                </h3>
                <p className="text-xs mt-0.5" style={{ color: 'var(--ink-3)' }}>
                  Pull a meaningful highlight or reflection from your journal archive.
                </p>
              </div>
              {entries.length > 1 && (
                <button
                  type="button"
                  onClick={handleDrawAnother}
                  className="folio-btn-outline !min-h-[34px] text-xs"
                >
                  <Shuffle className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Draw another</span>
                </button>
              )}
            </div>

            {memory ? (
              <article
                className="p-5 border flex flex-col gap-3"
                style={{
                  background: isHogwarts
                    ? 'linear-gradient(180deg, color-mix(in srgb, #7EB8F0 9%, var(--paper-raised)) 0%, var(--paper-raised) 100%)'
                    : 'var(--paper-raised)',
                  borderColor: isHogwarts
                    ? 'color-mix(in srgb, #7EB8F0 45%, var(--rule))'
                    : 'var(--rule)',
                  borderRadius: '10px',
                }}
              >
                <div className="flex flex-wrap items-center gap-2 text-xs" style={{ color: 'var(--ink-3)' }}>
                  <span className="font-mono-tabular font-medium" style={{ color: 'var(--violet-ink)' }}>
                    {formatLongDate(memory.date)}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono-tabular">
                    Mood {memory.mood}/5 ({MOOD_LABELS[memory.mood]})
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono-tabular">{memory.sleepHours.toFixed(1)}h sleep</span>
                  {memory.isSample && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span>Starter sample</span>
                    </>
                  )}
                </div>

                <h4 className="font-display text-2xl leading-snug" style={{ color: 'var(--ink)' }}>
                  {memory.title || 'Untitled journal page'}
                </h4>

                {memory.highlight && (
                  <p
                    className="font-display italic text-base leading-relaxed py-2 px-3.5 border"
                    style={{
                      background: 'var(--paper-subtle)',
                      borderColor: 'var(--rule)',
                      color: 'var(--ink)',
                    }}
                  >
                    “{memory.highlight}”
                  </p>
                )}

                {memory.body && (
                  <p className="text-sm leading-relaxed line-clamp-4" style={{ color: 'var(--ink-2)' }}>
                    {memory.body}
                  </p>
                )}

                <div className="pt-2 flex items-center justify-between gap-3 border-t" style={{ borderColor: 'var(--rule)' }}>
                  <span className="text-xs" style={{ color: 'var(--ink-3)' }}>
                    {memory.completedHabits.length > 0
                      ? `Completed: ${memory.completedHabits.slice(0, 3).join(', ')}${memory.completedHabits.length > 3 ? ` +${memory.completedHabits.length - 3}` : ''}`
                      : 'No habits checked on this day'}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenEntry(memory.date);
                    }}
                    className="folio-btn-primary !min-h-[34px] !px-3.5 text-xs"
                  >
                    <BookOpen className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Open full page</span>
                  </button>
                </div>
              </article>
            ) : (
              <div
                className="p-6 border text-center"
                style={{ background: 'var(--paper-raised)', borderColor: 'var(--rule)' }}
              >
                <p className="text-sm" style={{ color: 'var(--ink-2)' }}>
                  Save your first journal page and it will appear here to revisit anytime.
                </p>
              </div>
            )}
          </section>

          {/* 2. Personal Mathematical Patterns */}
          <section aria-labelledby="personal-patterns-heading" className="flex flex-col gap-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4" style={{ color: 'var(--violet-ink)' }} aria-hidden="true" />
                <h3 id="personal-patterns-heading" className="font-display text-xl" style={{ color: 'var(--ink)' }}>
                  Quiet patterns in your pages
                </h3>
              </div>
              <span className="font-mono-tabular text-xs" style={{ color: 'var(--ink-3)' }}>
                {insights.analyzedCount} {insights.analyzedCount === 1 ? 'page' : 'pages'}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {/* Best Weekday */}
              <div
                className="p-4 border flex flex-col gap-1"
                style={{
                  background: 'var(--paper-raised)',
                  borderColor: 'var(--rule)',
                  borderRadius: '10px',
                }}
              >
                <span className="text-xs" style={{ color: 'var(--ink-3)' }}>
                  Brightest weekday
                </span>
                <span className="font-display text-xl" style={{ color: 'var(--ink)' }}>
                  {insights.bestWeekday ? insights.bestWeekday.label : '—'}
                </span>
                <span className="font-mono-tabular text-xs" style={{ color: 'var(--violet-ink)' }}>
                  {insights.bestWeekday
                    ? `${insights.bestWeekday.avgMood}/5 avg (${insights.bestWeekday.count}d)`
                    : 'Log more days'}
                </span>
              </div>

              {/* Strongest Habit Lift */}
              <div
                className="p-4 border flex flex-col gap-1"
                style={{
                  background: 'var(--paper-raised)',
                  borderColor: 'var(--rule)',
                  borderRadius: '10px',
                }}
              >
                <span className="text-xs" style={{ color: 'var(--ink-3)' }}>
                  Top mood catalyst
                </span>
                <span className="font-display text-xl truncate" style={{ color: 'var(--ink)' }}>
                  {insights.topMoodHabit ? insights.topMoodHabit.habit : '—'}
                </span>
                <span className="font-mono-tabular text-xs" style={{ color: 'var(--violet-ink)' }}>
                  {insights.topMoodHabit
                    ? `${insights.topMoodHabit.lift >= 0 ? '+' : ''}${insights.topMoodHabit.lift.toFixed(1)} mood on days done`
                    : 'Need 2+ days each'}
                </span>
              </div>

              {/* Sleep vs Mood */}
              <div
                className="p-4 border flex flex-col gap-1"
                style={{
                  background: 'var(--paper-raised)',
                  borderColor: 'var(--rule)',
                  borderRadius: '10px',
                }}
              >
                <span className="text-xs" style={{ color: 'var(--ink-3)' }}>
                  Rest &amp; clarity
                </span>
                <span className="font-display text-xl" style={{ color: 'var(--ink)' }}>
                  {insights.sleepComparison
                    ? `${insights.sleepComparison.lift >= 0 ? '+' : ''}${insights.sleepComparison.lift.toFixed(1)} mood`
                    : '—'}
                </span>
                <span className="font-mono-tabular text-xs" style={{ color: 'var(--vermilion-ink)' }}>
                  {insights.sleepComparison
                    ? `${insights.sleepComparison.restedAvgMood}/5 with 7.5h+ sleep`
                    : 'Track varied sleep'}
                </span>
              </div>
            </div>

            <p className="text-xs" style={{ color: 'var(--ink-3)' }}>
              {insights.usingSamples
                ? `Showing starter-journal patterns until you have 3 personal entries (you currently have ${insights.personalCount}).`
                : `Computed privately in your browser from ${insights.personalCount} personal ${insights.personalCount === 1 ? 'page' : 'pages'} · avg ${insights.avgWordsPerEntry} words/entry · ${insights.milestoneCount} milestones.`}
            </p>
          </section>
        </div>
      </div>
    </dialog>
  );
};
