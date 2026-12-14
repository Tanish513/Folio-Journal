import React, { useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Bookmark,
  Download,
  FileText,
  Newspaper,
  PenLine,
  RotateCcw,
  Search,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { MOOD_LABELS, type JournalEntry } from '../types/journal';
import {
  countPersonalEntries,
  exportEntriesToCsv,
  exportEntriesToMarkdown,
  extractArchiveTags,
  filterAndSortEntries,
  type ArchiveSortKey,
} from '../utils/analytics';
import { getHogwartsHouseDef } from '../utils/hogwarts';
import type { WaxSealMap } from '../utils/hogwartsExtras';
import { computeTaskSummary } from '../utils/rollups';
import { EntryReaderModal } from './EntryReaderModal';
import { HogwartsCornerFiligree, HogwartsSpreadFootnote } from './HogwartsMarginalia';
import { WaxSealEmblemSvg } from './HouseWaxSeal';
import { PensieveBasinView } from './PensieveBasinView';

interface ArchiveSpreadProps {
  entries: JournalEntry[];
  habits: string[];
  hasSampleEntries: boolean;
  discreetMode: boolean;
  isHogwarts?: boolean;
  waxSeals?: WaxSealMap;
  onOpenDailyProphet?: () => void;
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
  discreetMode,
  isHogwarts = false,
  waxSeals = {},
  onOpenDailyProphet,
  onSelectDateAndFocus,
  onDeleteEntry,
  onClearSampleEntries,
  onLoadSampleEntries,
}) => {
  const [archiveView, setArchiveView] = useState<'table' | 'pensieve'>('table');
  const [searchQuery, setSearchQuery] = useState('');
  const [moodBucket, setMoodBucket] = useState<'all' | 'elevated' | 'steady' | 'low'>('all');
  const [milestonesOnly, setMilestonesOnly] = useState(false);
  const [personalOnly, setPersonalOnly] = useState(false);
  const [selectedTag, setSelectedTag] = useState<string | null>(null);
  const [sortBy, setSortBy] = useState<ArchiveSortKey>('date');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');
  const [confirmDeleteDate, setConfirmDeleteDate] = useState<string | null>(null);
  const [readingDate, setReadingDate] = useState<string | null>(null);

  const personalCount = useMemo(() => countPersonalEntries(entries), [entries]);

  const milestoneCount = useMemo(
    () => entries.filter((e) => e.isMilestone).length,
    [entries]
  );

  const topTags = useMemo(() => extractArchiveTags(entries).slice(0, 12), [entries]);

  const filtered = useMemo(
    () =>
      filterAndSortEntries(entries, searchQuery, moodBucket, sortBy, sortDir, {
        milestonesOnly,
        personalOnly,
        selectedTag,
      }),
    [entries, searchQuery, moodBucket, milestonesOnly, personalOnly, selectedTag, sortBy, sortDir]
  );

  const readingIndex = useMemo(() => {
    if (!readingDate) return -1;
    return filtered.findIndex((e) => e.date === readingDate);
  }, [filtered, readingDate]);

  const readingEntry = useMemo(() => {
    if (!readingDate) return null;
    if (readingIndex >= 0) return filtered[readingIndex];
    return entries.find((e) => e.date === readingDate) ?? null;
  }, [filtered, entries, readingDate, readingIndex]);

  const hasActiveFilters =
    searchQuery.trim().length > 0 ||
    moodBucket !== 'all' ||
    milestonesOnly ||
    personalOnly ||
    selectedTag !== null;

  const resetAllFilters = () => {
    setSearchQuery('');
    setMoodBucket('all');
    setMilestonesOnly(false);
    setPersonalOnly(false);
    setSelectedTag(null);
  };

  const toggleTag = (tag: string) => {
    setSelectedTag((prev) =>
      prev && prev.toLowerCase() === tag.toLowerCase() ? null : tag
    );
  };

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
      className="folio-spread folio-spread--first"
    >
      <div className="folio-container flex flex-col gap-6">
        {isHogwarts && <HogwartsCornerFiligree />}
        {/* Header & Data Portability Actions */}
        <div className="flex flex-wrap items-end justify-between gap-6">
          <div>
            <p className="text-xs font-medium mb-2" style={{ color: 'var(--ink-3)' }}>
              04 — Journal archive &amp; reading room
            </p>
            <h2
              id="archive-heading"
              className="font-display text-3xl sm:text-4xl leading-[1.08] tracking-[-0.025em]"
              style={{ color: 'var(--ink)', textWrap: 'balance' }}
            >
              Every page, ready to read, filter, and keep.
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {isHogwarts && (
              <div className="folio-seg-group" role="group" aria-label="Archive view mode">
                <button
                  type="button"
                  className="folio-seg-btn !min-h-[34px] text-xs whitespace-nowrap"
                  aria-pressed={archiveView === 'table'}
                  onClick={() => setArchiveView('table')}
                  data-testid="archive-view-table-btn"
                >
                  Table view
                </button>
                <button
                  type="button"
                  className="folio-seg-btn !min-h-[34px] text-xs whitespace-nowrap"
                  aria-pressed={archiveView === 'pensieve'}
                  onClick={() => setArchiveView('pensieve')}
                  data-testid="archive-view-pensieve-btn"
                >
                  <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Pensieve basin</span>
                </button>
              </div>
            )}

            {isHogwarts && onOpenDailyProphet && (
              <button
                type="button"
                onClick={onOpenDailyProphet}
                className="folio-btn-outline text-xs whitespace-nowrap"
                data-testid="archive-daily-prophet-btn"
              >
                <Newspaper className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Daily Prophet</span>
              </button>
            )}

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
              className="folio-btn-outline text-xs disabled:opacity-40 whitespace-nowrap"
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
              className="folio-btn-outline text-xs disabled:opacity-40 whitespace-nowrap"
            >
              <FileText className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Export Markdown</span>
            </button>

            {hasSampleEntries ? (
              <button
                type="button"
                onClick={() => void onClearSampleEntries()}
                className="folio-btn-outline text-xs whitespace-nowrap"
              >
                <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Clear sample days</span>
              </button>
            ) : entries.length === 0 ? (
              <button
                type="button"
                onClick={() => void onLoadSampleEntries()}
                className="folio-btn-outline text-xs whitespace-nowrap"
              >
                <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Load sample days</span>
              </button>
            ) : null}
          </div>
        </div>

        <hr className="border-0 border-t m-0" style={{ borderColor: 'var(--ink)' }} />

        {/* Filter Toolbar */}
        <div className="flex flex-col gap-3">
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
                  className="folio-seg-btn !min-h-[34px] text-xs whitespace-nowrap"
                  aria-pressed={moodBucket === 'all'}
                  onClick={() => setMoodBucket('all')}
                >
                  All
                </button>
                <button
                  type="button"
                  className="folio-seg-btn !min-h-[34px] text-xs whitespace-nowrap"
                  aria-pressed={moodBucket === 'elevated'}
                  onClick={() => setMoodBucket('elevated')}
                >
                  Good &amp; Radiant
                </button>
                <button
                  type="button"
                  className="folio-seg-btn !min-h-[34px] text-xs whitespace-nowrap"
                  aria-pressed={moodBucket === 'steady'}
                  onClick={() => setMoodBucket('steady')}
                >
                  Steady
                </button>
                <button
                  type="button"
                  className="folio-seg-btn !min-h-[34px] text-xs whitespace-nowrap"
                  aria-pressed={moodBucket === 'low'}
                  onClick={() => setMoodBucket('low')}
                >
                  Low
                </button>
              </div>

              <button
                type="button"
                aria-pressed={personalOnly}
                onClick={() => setPersonalOnly((v) => !v)}
                className="folio-btn-outline !min-h-[34px] text-xs whitespace-nowrap"
                style={
                  personalOnly
                    ? {
                        background: 'var(--ink)',
                        borderColor: 'var(--ink)',
                        color: 'var(--paper)',
                      }
                    : undefined
                }
              >
                <PenLine className="w-3.5 h-3.5" aria-hidden="true" />
                <span>
                  My entries only ({personalCount})
                </span>
              </button>

              <button
                type="button"
                aria-pressed={milestonesOnly}
                onClick={() => setMilestonesOnly((v) => !v)}
                className="folio-btn-outline !min-h-[34px] text-xs whitespace-nowrap"
                style={
                  milestonesOnly
                    ? {
                        background: 'var(--ink)',
                        borderColor: 'var(--ink)',
                        color: 'var(--paper)',
                      }
                    : undefined
                }
              >
                <Bookmark className="w-3.5 h-3.5" aria-hidden="true" />
                <span>
                  Milestones
                  {milestoneCount > 0 ? ` (${milestoneCount})` : ''}
                </span>
              </button>
            </div>

            <div className="flex items-center gap-3">
              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={resetAllFilters}
                  className="text-xs underline underline-offset-4 bg-transparent border-0 p-0 cursor-pointer whitespace-nowrap"
                  style={{ color: 'var(--violet-ink)' }}
                >
                  Clear filters
                </button>
              )}
              <p
                className="font-mono-tabular text-xs m-0"
                style={{ color: 'var(--ink-3)' }}
                aria-live="polite"
              >
                Showing {filtered.length} of {entries.length}{' '}
                {entries.length === 1 ? 'page' : 'pages'}
              </p>
            </div>
          </div>

          {/* Topic Tag Index */}
          {topTags.length > 0 && (
            <div
              className="flex flex-wrap items-center gap-x-2 gap-y-1.5 pt-2 border-t text-xs"
              style={{ borderColor: 'var(--rule)' }}
              role="group"
              aria-label="Filter archive by topic tag"
            >
              <span className="font-medium mr-1" style={{ color: 'var(--ink-3)' }}>
                Topics:
              </span>
              {topTags.map((item) => {
                const isActive =
                  selectedTag !== null &&
                  selectedTag.toLowerCase() === item.tag.toLowerCase();
                return (
                  <button
                    key={item.tag}
                    type="button"
                    aria-pressed={isActive}
                    onClick={() => toggleTag(item.tag)}
                    className="folio-hover-lift px-2 py-1 font-mono-tabular text-xs border cursor-pointer whitespace-nowrap"
                    style={
                      isActive
                        ? {
                            background: 'var(--ink)',
                            borderColor: 'var(--ink)',
                            color: 'var(--paper)',
                          }
                        : {
                            background: 'transparent',
                            borderColor: 'var(--rule)',
                            color: 'var(--ink-2)',
                          }
                    }
                  >
                    #{item.tag}{' '}
                    <span className="opacity-70">{item.count}</span>
                  </button>
                );
              })}
              {selectedTag && (
                <button
                  type="button"
                  onClick={() => setSelectedTag(null)}
                  className="inline-flex items-center gap-1 ml-1 bg-transparent border-0 p-0 text-xs underline underline-offset-4 cursor-pointer whitespace-nowrap"
                  style={{ color: 'var(--ink-3)' }}
                >
                  <X className="w-3 h-3" aria-hidden="true" />
                  <span>All topics</span>
                </button>
              )}
            </div>
          )}
        </div>

        {/* Pensieve Basin View (Hogwarts Mode) or Standard Entries Table */}
        {isHogwarts && archiveView === 'pensieve' ? (
          <PensieveBasinView
            entries={filtered}
            waxSeals={waxSeals}
            onOpenEntry={onSelectDateAndFocus}
            onOpenReader={(date) => setReadingDate(date)}
          />
        ) : filtered.length === 0 ? (
          <div
            className="py-12 px-6 border text-center"
            style={{ borderColor: 'var(--rule)', background: 'var(--paper-raised)' }}
          >
            <p className="font-display text-xl mb-1.5" style={{ color: 'var(--ink)' }}>
              {entries.length === 0
                ? 'Your archive is clean and ready'
                : personalOnly && personalCount === 0
                  ? 'No personal entries saved yet'
                  : 'No pages match these filters'}
            </p>
            <p className="text-sm mb-4" style={{ color: 'var(--ink-3)' }}>
              {entries.length === 0
                ? 'Write your first daily page above, or load starter sample days to preview the charts.'
                : personalOnly && personalCount === 0
                  ? 'Save a daily reflection on Today’s spread and it will appear here right away.'
                  : 'Try clearing your search, personal-only toggle, milestone filter, or topic selection.'}
            </p>
            {entries.length > 0 && (
              <button
                type="button"
                onClick={resetAllFilters}
                className="folio-btn-outline text-xs"
              >
                {personalOnly && personalCount === 0 ? 'Show starter sample days' : 'Reset filters'}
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
                  <th className="text-left py-2.5 px-3 font-medium">Page &amp; highlight</th>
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
                  <th className="text-right py-2.5 px-3 font-medium whitespace-nowrap">Tasks &amp; logs</th>
                  <th className="text-right py-2.5 px-3 font-medium whitespace-nowrap">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((entry) => {
                  const isConfirming = confirmDeleteDate === entry.date;
                  const taskSummary = computeTaskSummary(entry.tasks);
                  const logCount = entry.logs?.length ?? 0;
                  return (
                    <tr
                      key={entry.date}
                      className="transition-colors hover:bg-[var(--paper-raised)]"
                      style={{ borderBottom: '1px solid var(--rule)' }}
                    >
                      <td className="py-3 px-3 font-mono-tabular text-xs whitespace-nowrap align-top">
                        <div className="inline-flex items-center gap-1.5">
                          <span style={{ color: 'var(--ink)' }}>{entry.date}</span>
                          {isHogwarts && waxSeals[entry.date] && (
                            <span
                              title={`Sealed · ${getHogwartsHouseDef(waxSeals[entry.date].house).name} wax`}
                            >
                              <WaxSealEmblemSvg house={waxSeals[entry.date].house} size="sm" />
                            </span>
                          )}
                        </div>
                        {entry.isMilestone && (
                          <span
                            className="flex items-center gap-1 text-[11px] mt-0.5 font-sans font-medium"
                            style={{ color: 'var(--violet-ink)' }}
                          >
                            <Bookmark className="w-2.5 h-2.5" aria-hidden="true" />
                            <span>Milestone</span>
                          </span>
                        )}
                        {entry.isSample && (
                          <span className="block text-[11px]" style={{ color: 'var(--ink-3)' }}>
                            Sample
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-3 align-top max-w-md">
                        <button
                          type="button"
                          onClick={() => setReadingDate(entry.date)}
                          data-discreet={discreetMode ? 'true' : 'false'}
                          className={`text-left font-medium bg-transparent border-0 p-0 cursor-pointer hover:underline underline-offset-4 ${discreetMode ? 'folio-discreet-veil' : ''}`}
                          style={{ color: 'var(--ink)' }}
                        >
                          {entry.title || 'Untitled page'}
                        </button>
                        {entry.highlight && (
                          <p
                            className={`text-xs mt-0.5 line-clamp-1 ${discreetMode ? 'folio-discreet-veil' : ''}`}
                            style={{ color: 'var(--ink-2)' }}
                          >
                            {entry.highlight}
                          </p>
                        )}
                        {entry.tags.length > 0 && (
                          <div
                            className={`flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] font-mono-tabular mt-1 ${discreetMode ? 'folio-discreet-veil' : ''}`}
                          >
                            {entry.tags.map((t) => {
                              const tagActive =
                                selectedTag !== null &&
                                selectedTag.toLowerCase() === t.toLowerCase();
                              return (
                                <button
                                  key={t}
                                  type="button"
                                  onClick={() => toggleTag(t)}
                                  className="bg-transparent border-0 p-0 font-mono-tabular text-[11px] cursor-pointer hover:underline underline-offset-4"
                                  style={{
                                    color: tagActive ? 'var(--violet-ink)' : 'var(--ink-3)',
                                    fontWeight: tagActive ? 600 : 400,
                                  }}
                                  aria-label={`Filter archive by tag ${t}`}
                                >
                                  #{t}
                                </button>
                              );
                            })}
                          </div>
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
                      <td
                        className="py-3 px-3 text-right font-mono-tabular text-xs whitespace-nowrap align-top"
                        style={{ color: 'var(--ink-2)' }}
                      >
                        {entry.energy}/5
                      </td>
                      <td
                        className="py-3 px-3 text-right font-mono-tabular text-xs whitespace-nowrap align-top"
                        style={{ color: 'var(--ink-2)' }}
                      >
                        {entry.sleepHours.toFixed(1)}h
                      </td>
                      <td
                        className="py-3 px-3 text-right font-mono-tabular text-xs whitespace-nowrap align-top"
                        style={{ color: 'var(--ink-2)' }}
                      >
                        {entry.completedHabits.length}/{habits.length}
                      </td>
                      <td
                        className="py-3 px-3 text-right font-mono-tabular text-xs whitespace-nowrap align-top"
                        style={{ color: 'var(--ink-2)' }}
                      >
                        {taskSummary.total > 0 ? (
                          <span
                            style={{
                              color:
                                taskSummary.rate === 100
                                  ? 'var(--violet-ink)'
                                  : 'var(--ink)',
                            }}
                          >
                            {taskSummary.completed}/{taskSummary.total} tasks
                          </span>
                        ) : (
                          <span style={{ color: 'var(--ink-3)' }}>—</span>
                        )}
                        {logCount > 0 && (
                          <span className="block text-[11px]" style={{ color: 'var(--ink-3)' }}>
                            {logCount} {logCount === 1 ? 'log' : 'logs'}
                          </span>
                        )}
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
                          <div className="inline-flex items-center gap-2.5">
                            <button
                              type="button"
                              onClick={() => setReadingDate(entry.date)}
                              className="text-xs font-medium underline underline-offset-4 bg-transparent border-0 p-0 cursor-pointer"
                              style={{ color: 'var(--violet-ink)' }}
                              aria-label={`Read entry for ${entry.date}`}
                            >
                              Read
                            </button>
                            <button
                              type="button"
                              onClick={() => onSelectDateAndFocus(entry.date)}
                              className="text-xs underline underline-offset-4 bg-transparent border-0 p-0 cursor-pointer"
                              style={{ color: 'var(--ink-2)' }}
                              aria-label={`Edit entry for ${entry.date}`}
                            >
                              Edit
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

        {isHogwarts && <HogwartsSpreadFootnote variant="archive" />}
      </div>

      <EntryReaderModal
        entry={readingEntry}
        habits={habits}
        discreetMode={discreetMode}
        currentIndex={readingIndex}
        totalCount={filtered.length}
        hasNewer={readingIndex > 0}
        hasOlder={readingIndex >= 0 && readingIndex < filtered.length - 1}
        onClose={() => setReadingDate(null)}
        onStepNewer={() => {
          if (readingIndex > 0) setReadingDate(filtered[readingIndex - 1].date);
        }}
        onStepOlder={() => {
          if (readingIndex >= 0 && readingIndex < filtered.length - 1) {
            setReadingDate(filtered[readingIndex + 1].date);
          }
        }}
        onEditEntry={onSelectDateAndFocus}
        onSelectTag={(tag) => setSelectedTag(tag)}
      />
    </section>
  );
};
