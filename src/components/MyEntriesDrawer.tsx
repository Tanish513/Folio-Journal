import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Bookmark,
  BookOpen,
  Lock,
  PenLine,
  Search,
  X,
} from 'lucide-react';
import { MOOD_LABELS, type JournalEntry } from '../types/journal';
import {
  countPersonalEntries,
  estimateReadingMinutes,
  filterAndSortEntries,
  formatLongDate,
} from '../utils/analytics';
import { computeTaskSummary } from '../utils/rollups';

interface MyEntriesDrawerProps {
  open: boolean;
  entries: JournalEntry[];
  todayIso: string;
  discreetMode: boolean;
  onClose: () => void;
  onReadEntry: (dateIso: string, scopePersonalOnly: boolean) => void;
  onEditEntry: (dateIso: string) => void;
  onOpenDiary: () => void;
  onJumpToArchive: () => void;
}

export const MyEntriesDrawer: React.FC<MyEntriesDrawerProps> = ({
  open,
  entries,
  todayIso,
  discreetMode,
  onClose,
  onReadEntry,
  onEditEntry,
  onOpenDiary,
  onJumpToArchive,
}) => {
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const [scope, setScope] = useState<'personal' | 'all'>('personal');
  const [searchQuery, setSearchQuery] = useState('');

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  const personalCount = useMemo(() => countPersonalEntries(entries), [entries]);
  const sampleCount = entries.length - personalCount;

  const visibleEntries = useMemo(
    () =>
      filterAndSortEntries(entries, searchQuery, 'all', 'date', 'desc', {
        personalOnly: scope === 'personal',
      }),
    [entries, searchQuery, scope]
  );

  return (
    <dialog
      ref={dialogRef}
      className="folio-drawer"
      aria-labelledby="my-entries-drawer-title"
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        if (e.target === dialogRef.current) onClose();
      }}
    >
      <div className="flex flex-col h-full">
        {/* Band Header */}
        <div
          className="h-11 px-5 flex items-center justify-between gap-3 shrink-0"
          style={{ background: 'var(--band)', color: 'var(--white)' }}
        >
          <div className="flex items-center gap-2 min-w-0">
            <BookOpen className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <h2
              id="my-entries-drawer-title"
              className="text-xs font-semibold tracking-wide m-0 whitespace-nowrap"
            >
              My Journal Entries
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="h-7 px-2.5 text-xs font-medium border inline-flex items-center gap-1.5 cursor-pointer shrink-0 whitespace-nowrap"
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

        {/* Scope Toggle & Live Search */}
        <div
          className="px-5 py-4 border-b flex flex-col gap-3 shrink-0"
          style={{ borderColor: 'var(--rule)', background: 'var(--paper-raised)' }}
        >
          <div
            className="folio-seg-group w-full"
            role="group"
            aria-label="Filter journal entries scope"
          >
            <button
              type="button"
              className="folio-seg-btn flex-1 !min-h-[34px] text-xs"
              aria-pressed={scope === 'personal'}
              onClick={() => setScope('personal')}
            >
              <span>My entries</span>
              <span className="font-mono-tabular opacity-75">({personalCount})</span>
            </button>
            <button
              type="button"
              className="folio-seg-btn flex-1 !min-h-[34px] text-xs"
              aria-pressed={scope === 'all'}
              onClick={() => setScope('all')}
            >
              <span>All incl. samples</span>
              <span className="font-mono-tabular opacity-75">({entries.length})</span>
            </button>
          </div>

          <div className="relative">
            <Search
              className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              style={{ color: 'var(--ink-3)' }}
              aria-hidden="true"
            />
            <label htmlFor="my-entries-search" className="sr-only">
              Search saved journal entries
            </label>
            <input
              id="my-entries-search"
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search headlines, notes, or #tags…"
              className="folio-input pl-9 pr-3 py-2 text-xs"
            />
          </div>
        </div>

        {/* Scrollable Editorial Entry Index */}
        <div
          className="flex-1 overflow-y-auto px-5 py-3"
          style={{ background: 'var(--paper)' }}
        >
          {visibleEntries.length === 0 ? (
            <div className="py-10 px-2 text-center flex flex-col items-center gap-3">
              {scope === 'personal' && personalCount === 0 ? (
                <>
                  <p className="font-display text-xl m-0" style={{ color: 'var(--ink)' }}>
                    Your personal pages will gather here
                  </p>
                  <p
                    className="text-xs leading-relaxed m-0 max-w-xs"
                    style={{ color: 'var(--ink-2)' }}
                  >
                    You haven&apos;t saved your own journal entry yet. Save a note on
                    Today&apos;s page and it will appear right here—separate from the{' '}
                    {sampleCount > 0 ? `${sampleCount} starter sample days` : 'sample archive'}.
                  </p>
                  <div className="flex flex-wrap items-center justify-center gap-2 pt-2">
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onEditEntry(todayIso);
                      }}
                      className="folio-btn-primary !min-h-[34px] text-xs"
                    >
                      <PenLine className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Start today&apos;s page</span>
                    </button>
                    {sampleCount > 0 && (
                      <button
                        type="button"
                        onClick={() => setScope('all')}
                        className="folio-btn-outline !min-h-[34px] text-xs"
                      >
                        Browse starter samples ({sampleCount})
                      </button>
                    )}
                  </div>
                </>
              ) : (
                <>
                  <p className="font-display text-lg m-0" style={{ color: 'var(--ink)' }}>
                    No matching entries
                  </p>
                  <p className="text-xs m-0" style={{ color: 'var(--ink-3)' }}>
                    No journal pages matched &ldquo;{searchQuery.trim()}&rdquo;.
                  </p>
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    className="folio-btn-outline !min-h-[32px] text-xs mt-1"
                  >
                    Clear search
                  </button>
                </>
              )}
            </div>
          ) : (
            <ol className="list-none p-0 m-0 divide-y" style={{ borderColor: 'var(--rule)' }}>
              {visibleEntries.map((entry) => {
                const readingMins = estimateReadingMinutes(entry);
                const taskSummary = computeTaskSummary(entry.tasks);
                const logCount = entry.logs?.length ?? 0;
                const latestLog = logCount > 0 ? entry.logs![logCount - 1] : null;
                const excerpt =
                  entry.body.trim() ||
                  entry.highlight.trim() ||
                  (latestLog ? `${latestLog.time} — ${latestLog.note}` : '');
                return (
                  <li
                    key={entry.date}
                    className="py-4 flex flex-col gap-2"
                    style={{ borderColor: 'var(--rule)' }}
                  >
                    {/* Unboxed Metadata Dateline */}
                    <div
                      className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px]"
                      style={{ color: 'var(--ink-3)' }}
                    >
                      <time
                        dateTime={entry.date}
                        className="font-mono-tabular font-medium"
                        style={{ color: 'var(--ink-2)' }}
                      >
                        {formatLongDate(entry.date)}
                      </time>
                      <span aria-hidden="true">·</span>
                      <span
                        className="font-mono-tabular"
                        style={{
                          color:
                            entry.mood >= 4
                              ? 'var(--violet-ink)'
                              : entry.mood <= 2
                                ? 'var(--vermilion-ink)'
                                : 'var(--ink-2)',
                        }}
                      >
                        {entry.mood}/5 {MOOD_LABELS[entry.mood]}
                      </span>
                      {taskSummary.total > 0 && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono-tabular" style={{ color: 'var(--ink-2)' }}>
                            {taskSummary.completed}/{taskSummary.total} tasks
                          </span>
                        </>
                      )}
                      {logCount > 0 && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono-tabular">
                            {logCount} {logCount === 1 ? 'log' : 'logs'}
                          </span>
                        </>
                      )}
                      <span aria-hidden="true">·</span>
                      <span className="font-mono-tabular">{readingMins} min read</span>
                      {entry.isMilestone && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span
                            className="inline-flex items-center gap-0.5 font-medium"
                            style={{ color: 'var(--vermilion-ink)' }}
                          >
                            <Bookmark className="w-2.5 h-2.5" aria-hidden="true" />
                            <span>Milestone</span>
                          </span>
                        </>
                      )}
                      {entry.isSample && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>Sample</span>
                        </>
                      )}
                    </div>

                    {/* Headline */}
                    <button
                      type="button"
                      onClick={() => onReadEntry(entry.date, scope === 'personal')}
                      data-discreet={discreetMode ? 'true' : 'false'}
                      className={`text-left font-display text-lg leading-snug bg-transparent border-0 p-0 cursor-pointer hover:underline underline-offset-4 ${discreetMode ? 'folio-discreet-veil' : ''}`}
                      style={{ color: 'var(--ink)' }}
                    >
                      {entry.title || 'Untitled daily page'}
                    </button>

                    {/* 2-line Excerpt */}
                    {excerpt && (
                      <p
                        className={`text-xs leading-relaxed line-clamp-2 m-0 ${discreetMode ? 'folio-discreet-veil' : ''}`}
                        style={{ color: 'var(--ink-2)' }}
                      >
                        {excerpt}
                      </p>
                    )}

                    {/* Row Actions */}
                    <div className="flex items-center justify-between gap-3 pt-1">
                      <div className="flex items-center gap-4 text-xs">
                        <button
                          type="button"
                          onClick={() => onReadEntry(entry.date, scope === 'personal')}
                          className="font-medium underline underline-offset-4 bg-transparent border-0 p-0 cursor-pointer"
                          style={{ color: 'var(--violet-ink)' }}
                          aria-label={`Read journal entry for ${entry.date}`}
                        >
                          Read
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            onClose();
                            onEditEntry(entry.date);
                          }}
                          className="underline underline-offset-4 bg-transparent border-0 p-0 cursor-pointer"
                          style={{ color: 'var(--ink-2)' }}
                          aria-label={`Open ${entry.date} in Today editor`}
                        >
                          Open in Today
                        </button>
                      </div>

                      {entry.tags.length > 0 && (
                        <span
                          className={`font-mono-tabular text-[11px] truncate max-w-[160px] ${discreetMode ? 'folio-discreet-veil' : ''}`}
                          style={{ color: 'var(--ink-3)' }}
                        >
                          {entry.tags.slice(0, 2).map((t) => `#${t}`).join(' ')}
                        </span>
                      )}
                    </div>
                  </li>
                );
              })}
            </ol>
          )}
        </div>

        {/* Quiet Footer Shortcuts (Full Archive + Separate Encrypted Diary) */}
        <div
          className="px-5 py-3.5 border-t flex flex-col gap-2 shrink-0 text-xs"
          style={{ borderColor: 'var(--rule)', background: 'var(--paper-raised)' }}
        >
          <div className="flex items-center justify-between gap-3">
            <span className="inline-flex items-center gap-1.5" style={{ color: 'var(--ink-2)' }}>
              <Lock className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--violet-ink)' }} aria-hidden="true" />
              <span>Long-form private writing?</span>
            </span>
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenDiary();
              }}
              className="inline-flex items-center gap-1 font-medium underline underline-offset-4 bg-transparent border-0 p-0 cursor-pointer whitespace-nowrap"
              style={{ color: 'var(--violet-ink)' }}
            >
              <span>Open Encrypted Diary</span>
              <ArrowRight className="w-3 h-3" aria-hidden="true" />
            </button>
          </div>
          <div className="flex items-center justify-between gap-3">
            <span style={{ color: 'var(--ink-3)' }}>
              Need CSV/Markdown export or full filters?
            </span>
            <button
              type="button"
              onClick={() => {
                onClose();
                onJumpToArchive();
              }}
              className="underline underline-offset-4 bg-transparent border-0 p-0 cursor-pointer whitespace-nowrap"
              style={{ color: 'var(--ink-2)' }}
            >
              View full Archive ↓
            </button>
          </div>
        </div>
      </div>
    </dialog>
  );
};
