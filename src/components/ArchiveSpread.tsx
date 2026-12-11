import React, { useMemo, useState } from 'react';
import { ArrowDown, ArrowUp, Download, FileText, RotateCcw, Search, Trash2 } from 'lucide-react';
import { MOOD_LABELS, type JournalEntry } from '../types/journal';
import {
  exportEntriesToCsv,
  exportEntriesToMarkdown,
  filterAndSortEntries,
  type ArchiveSortKey,
} from '../utils/analytics';

interface ArchiveSpreadProps {
  entries: JournalEntry[];
  habits: string[];
  hasSampleEntries: boolean;
  onSelectDateAndFocus: (iso: string) => void;
  onDeleteEntry: (date: string) => Promise<void>;
  onClearSampleEntries: () => Promise<void>;
  onLoadSampleEntries: () => Promise<void>;
}

function triggerDownload(filename: string, content: string, mime: string): void {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export const ArchiveSpread: React.FC<ArchiveSpreadProps> = ({
  entries,
  habits,
  hasSampleEntries,
  onSelectDateAndFocus,
  onDeleteEntry,
  onClearSampleEntries,
  onLoadSampleEntries,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [moodBucket, setMoodBucket] = useState<'all' | 'elevated' | 'steady' | 'low'>('all');
  const [sortBy, setSortBy] = useState<ArchiveSortKey>('date');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');
  const [confirmDeleteDate, setConfirmDeleteDate] = useState<string | null>(null);

  const filtered = useMemo(
    () => filterAndSortEntries(entries, searchQuery, moodBucket, sortBy, sortDir),
    [entries, searchQuery, moodBucket, sortBy, sortDir]
  );

  const toggleSort = (key: ArchiveSortKey) => {
    if (sortBy === key) {
      setSortDir((prev) => (prev === 'desc' ? 'asc' : 'desc'));
    } else {
      setSortBy(key);
      setSortDir('desc');
    }
  };

  const renderSortIcon = (key: ArchiveSortKey) => {
    if (sortBy !== key) return null;
    return sortDir === 'desc' ? (
      <ArrowDown className="w-3 h-3 inline ml-1" aria-hidden="true" />
    ) : (
      <ArrowUp className="w-3 h-3 inline ml-1" aria-hidden="true" />
    );
  };

  return (
    <section
      id="archive"
      aria-labelledby="archive-heading"
      className="folio-spread"
    >
      <div className="folio-container flex flex-col gap-6">
        {/* Header & Data Portability Actions */}
        <div className="flex flex-wrap items-end justify-between gap-6">
          <div>
            <p className="text-xs font-medium mb-2" style={{ color: 'var(--ink-3)' }}>
              04 — Journal archive &amp; export
            </p>
            <h2
              id="archive-heading"
              className="font-display text-3xl sm:text-4xl leading-[1.08] tracking-[-0.025em]"
              style={{ color: 'var(--ink)' }}
            >
              Every page, searchable and yours to keep.
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={filtered.length === 0}
              onClick={() =>
                triggerDownload(
                  'folio-journal-export.csv',
                  exportEntriesToCsv(filtered),
                  'text/csv;charset=utf-8'
                )
              }
              className="folio-btn-outline text-xs disabled:opacity-40"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Export CSV</span>
            </button>

            <button
              type="button"
              disabled={filtered.length === 0}
              onClick={() =>
                triggerDownload(
                  'folio-journal-export.md',
                  exportEntriesToMarkdown(filtered),
                  'text/markdown;charset=utf-8'
                )
              }
              className="folio-btn-outline text-xs disabled:opacity-40"
            >
              <FileText className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Export Markdown</span>
            </button>

            {hasSampleEntries ? (
              <button
                type="button"
                onClick={() => void onClearSampleEntries()}
                className="folio-btn-outline text-xs"
              >
                <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Clear sample days</span>
              </button>
            ) : entries.length === 0 ? (
              <button
                type="button"
                onClick={() => void onLoadSampleEntries()}
                className="folio-btn-outline text-xs"
              >
                <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Load sample days</span>
              </button>
            ) : null}
          </div>
        </div>

        <hr className="border-0 border-t m-0" style={{ borderColor: 'var(--ink)' }} />

        {/* Filter Toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-3 flex-1 min-w-[260px]">
            <div className="relative flex-1 max-w-sm">
              <Search
                className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                style={{ color: 'var(--ink-3)' }}
                aria-hidden="true"
              />
              <label htmlFor="archive-search" className="sr-only">
                Search journal entries
              </label>
              <input
                id="archive-search"
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search headlines, notes, tags…"
                className="folio-input pl-9 pr-3 py-2 text-xs"
              />
            </div>

            <div className="folio-seg-group" role="group" aria-label="Filter archive by mood">
              <button
                type="button"
                className="folio-seg-btn !min-h-[34px] text-xs"
                aria-pressed={moodBucket === 'all'}
                onClick={() => setMoodBucket('all')}
              >
                All
              </button>
              <button
                type="button"
                className="folio-seg-btn !min-h-[34px] text-xs"
                aria-pressed={moodBucket === 'elevated'}
                onClick={() => setMoodBucket('elevated')}
              >
                Good &amp; Radiant
              </button>
              <button
                type="button"
                className="folio-seg-btn !min-h-[34px] text-xs"
                aria-pressed={moodBucket === 'steady'}
                onClick={() => setMoodBucket('steady')}
              >
                Steady
              </button>
              <button
                type="button"
                className="folio-seg-btn !min-h-[34px] text-xs"
                aria-pressed={moodBucket === 'low'}
                onClick={() => setMoodBucket('low')}
              >
                Low
              </button>
            </div>
          </div>

          <p className="font-mono-tabular text-xs" style={{ color: 'var(--ink-3)' }} aria-live="polite">
            Showing {filtered.length} of {entries.length} {entries.length === 1 ? 'entry' : 'entries'}
          </p>
        </div>

        {/* Entries Table or Empty State */}
        {filtered.length === 0 ? (
          <div
            className="py-12 px-6 border text-center"
            style={{ borderColor: 'var(--rule)', background: 'var(--paper-raised)' }}
          >
            <p className="font-display text-xl mb-1.5" style={{ color: 'var(--ink)' }}>
              {entries.length === 0 ? 'Your journal is clean and ready' : 'No matching entries'}
            </p>
            <p className="text-sm mb-4" style={{ color: 'var(--ink-3)' }}>
              {entries.length === 0
                ? 'Write your first daily page above, or load sample days to explore the charts.'
                : 'Try clearing your search or switching the mood filter back to All.'}
            </p>
            {entries.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setMoodBucket('all');
                }}
                className="folio-btn-outline text-xs"
              >
                Reset filters
              </button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-sm">
              <thead>
                <tr
                  className="text-xs"
                  style={{
                    background: 'var(--paper-raised)',
                    borderTop: '1px solid var(--ink)',
                    borderBottom: '1px solid var(--ink)',
                    color: 'var(--ink-2)',
                  }}
                >
                  <th className="text-left py-2.5 px-3 font-medium whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => toggleSort('date')}
                      className="bg-transparent border-0 p-0 font-inherit text-inherit cursor-pointer"
                    >
                      Date{renderSortIcon('date')}
                    </button>
                  </th>
                  <th className="text-left py-2.5 px-3 font-medium">Entry &amp; highlight</th>
                  <th className="text-right py-2.5 px-3 font-medium whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => toggleSort('mood')}
                      className="bg-transparent border-0 p-0 font-inherit text-inherit cursor-pointer"
                    >
                      Mood{renderSortIcon('mood')}
                    </button>
                  </th>
                  <th className="text-right py-2.5 px-3 font-medium whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => toggleSort('energy')}
                      className="bg-transparent border-0 p-0 font-inherit text-inherit cursor-pointer"
                    >
                      Energy{renderSortIcon('energy')}
                    </button>
                  </th>
                  <th className="text-right py-2.5 px-3 font-medium whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => toggleSort('sleepHours')}
                      className="bg-transparent border-0 p-0 font-inherit text-inherit cursor-pointer"
                    >
                      Sleep{renderSortIcon('sleepHours')}
                    </button>
                  </th>
                  <th className="text-right py-2.5 px-3 font-medium whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => toggleSort('habits')}
                      className="bg-transparent border-0 p-0 font-inherit text-inherit cursor-pointer"
                    >
                      Habits{renderSortIcon('habits')}
                    </button>
                  </th>
                  <th className="text-right py-2.5 px-3 font-medium whitespace-nowrap">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((entry) => {
                  const isConfirming = confirmDeleteDate === entry.date;
                  return (
                    <tr
                      key={entry.date}
                      className="transition-colors hover:bg-[var(--paper-raised)]"
                      style={{ borderBottom: '1px solid var(--rule)' }}
                    >
                      <td className="py-3 px-3 font-mono-tabular text-xs whitespace-nowrap align-top">
                        <span style={{ color: 'var(--ink)' }}>{entry.date}</span>
                        {entry.isSample && (
                          <span className="block text-[11px]" style={{ color: 'var(--ink-3)' }}>
                            Sample
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-3 align-top max-w-md">
                        <button
                          type="button"
                          onClick={() => onSelectDateAndFocus(entry.date)}
                          className="text-left font-medium bg-transparent border-0 p-0 cursor-pointer hover:underline underline-offset-4"
                          style={{ color: 'var(--ink)' }}
                        >
                          {entry.title || 'Untitled page'}
                        </button>
                        {entry.highlight && (
                          <p className="text-xs mt-0.5 line-clamp-1" style={{ color: 'var(--ink-2)' }}>
                            {entry.highlight}
                          </p>
                        )}
                        {entry.tags.length > 0 && (
                          <p className="text-[11px] font-mono-tabular mt-1" style={{ color: 'var(--ink-3)' }}>
                            {entry.tags.map((t) => `#${t}`).join(' · ')}
                          </p>
                        )}
                      </td>
                      <td className="py-3 px-3 text-right font-mono-tabular text-xs whitespace-nowrap align-top">
                        <span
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
                        </span>
                      </td>
                      <td className="py-3 px-3 text-right font-mono-tabular text-xs whitespace-nowrap align-top" style={{ color: 'var(--ink-2)' }}>
                        {entry.energy}/5
                      </td>
                      <td className="py-3 px-3 text-right font-mono-tabular text-xs whitespace-nowrap align-top" style={{ color: 'var(--ink-2)' }}>
                        {entry.sleepHours.toFixed(1)}h
                      </td>
                      <td className="py-3 px-3 text-right font-mono-tabular text-xs whitespace-nowrap align-top" style={{ color: 'var(--ink-2)' }}>
                        {entry.completedHabits.length}/{habits.length}
                      </td>
                      <td className="py-3 px-3 text-right whitespace-nowrap align-top">
                        {isConfirming ? (
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={async () => {
                                await onDeleteEntry(entry.date);
                                setConfirmDeleteDate(null);
                              }}
                              className="folio-btn-outline !min-h-[26px] !px-2 text-xs"
                              style={{ borderColor: 'var(--vermilion)', color: 'var(--vermilion-ink)' }}
                            >
                              Delete
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteDate(null)}
                              className="folio-btn-outline !min-h-[26px] !px-2 text-xs"
                            >
                              Cancel
                            </button>
                          </div>
                        ) : (
                          <div className="inline-flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => onSelectDateAndFocus(entry.date)}
                              className="text-xs font-medium underline underline-offset-4 bg-transparent border-0 p-0 cursor-pointer"
                              style={{ color: 'var(--violet-ink)' }}
                            >
                              Open
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteDate(entry.date)}
                              aria-label={`Delete entry for ${entry.date}`}
                              className="bg-transparent border-0 p-1 cursor-pointer"
                              style={{ color: 'var(--ink-3)' }}
                            >
                              <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </section>
  );
};
