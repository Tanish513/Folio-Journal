import React, { useEffect, useMemo, useState } from 'react';
import { BookOpen, Sparkles, Star } from 'lucide-react';
import type { JournalEntry } from '../types/journal';
import { formatLongDate, formatShortDate } from '../utils/analytics';
import {
  buildPensieveStrands,
  type PensieveMemoryStrand,
  type WaxSealMap,
} from '../utils/hogwartsExtras';
import { WaxSealEmblemSvg } from './HouseWaxSeal';

interface PensieveBasinViewProps {
  entries: JournalEntry[];
  waxSeals: WaxSealMap;
  onOpenEntry: (date: string) => void;
  onOpenReader?: (date: string) => void;
}

export const PensieveBasinView: React.FC<PensieveBasinViewProps> = ({
  entries,
  waxSeals,
  onOpenEntry,
  onOpenReader,
}) => {
  const [filter, setFilter] = useState<'all' | 'prized'>('all');

  const filteredEntries = useMemo(() => {
    if (filter === 'prized') {
      return entries.filter(
        (e) => e.isMilestone || Boolean(waxSeals[e.date]) || e.highlight.trim().length > 0
      );
    }
    return entries;
  }, [entries, filter, waxSeals]);

  const strands = useMemo(
    () => buildPensieveStrands(filteredEntries, waxSeals, 14),
    [filteredEntries, waxSeals]
  );

  const [selectedDate, setSelectedDate] = useState<string | null>(
    strands[0]?.entry.date ?? null
  );

  useEffect(() => {
    if (strands.length === 0) {
      setSelectedDate(null);
      return;
    }
    if (!selectedDate || !strands.some((s) => s.entry.date === selectedDate)) {
      setSelectedDate(strands[0].entry.date);
    }
  }, [strands, selectedDate]);

  const activeStrand: PensieveMemoryStrand | null =
    strands.find((s) => s.entry.date === selectedDate) ?? strands[0] ?? null;

  return (
    <div
      className="border border-[var(--rule)] bg-[var(--paper-raised)] p-5 sm:p-6 space-y-5"
      data-testid="pensieve-basin-view"
    >
      {/* Header & Filter */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--rule)] pb-4">
        <div>
          <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-[var(--violet-ink)] m-0">
            Headmaster’s Study · Silvery Memory Basin
          </p>
          <h3 className="font-display text-[20px] font-medium text-[var(--ink)] m-0 mt-0.5">
            The Pensieve
          </h3>
        </div>

        <div className="inline-flex border border-[var(--rule)]" role="group" aria-label="Filter Pensieve strands">
          <button
            type="button"
            onClick={() => setFilter('all')}
            aria-pressed={filter === 'all'}
            className="px-3 py-1.5 text-xs cursor-pointer transition-colors"
            style={{
              background: filter === 'all' ? 'var(--violet)' : 'transparent',
              color: filter === 'all' ? 'var(--on-violet)' : 'var(--ink-2)',
            }}
          >
            All memories ({entries.length})
          </button>
          <button
            type="button"
            onClick={() => setFilter('prized')}
            aria-pressed={filter === 'prized'}
            className="px-3 py-1.5 text-xs cursor-pointer transition-colors border-l border-[var(--rule)]"
            style={{
              background: filter === 'prized' ? 'var(--violet)' : 'transparent',
              color: filter === 'prized' ? 'var(--on-violet)' : 'var(--ink-2)',
            }}
          >
            Milestones &amp; sealed
          </button>
        </div>
      </div>

      {strands.length === 0 ? (
        <div className="py-12 text-center space-y-2">
          <Sparkles className="w-6 h-6 mx-auto text-[var(--ink-3)]" aria-hidden="true" />
          <p className="text-sm text-[var(--ink-2)] m-0">
            The basin is still and clear. Write or pin a milestone entry to pour silvery memory strands into the Pensieve.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
          {/* Circular Carved-Stone Pensieve Basin */}
          <div className="lg:col-span-6 flex flex-col items-center">
            <div
              className="hogwarts-pensieve-basin relative w-full max-w-[360px] aspect-square rounded-full flex items-center justify-center select-none"
              role="listbox"
              aria-label="Floating memory strands"
            >
              {/* Swirling Mist Layer */}
              <div className="hogwarts-pensieve-swirl" aria-hidden="true" />

              {/* Subtle Concentric Rune Orbits */}
              <svg
                viewBox="0 0 360 360"
                className="absolute inset-0 w-full h-full pointer-events-none"
                aria-hidden="true"
              >
                <circle
                  cx="180"
                  cy="180"
                  r="164"
                  fill="none"
                  stroke="rgba(186, 218, 255, 0.25)"
                  strokeWidth="1.2"
                  strokeDasharray="4 6"
                />
                <circle
                  cx="180"
                  cy="180"
                  r="128"
                  fill="none"
                  stroke="rgba(186, 218, 255, 0.16)"
                  strokeWidth="1"
                />
                <circle
                  cx="180"
                  cy="180"
                  r="76"
                  fill="none"
                  stroke="rgba(186, 218, 255, 0.18)"
                  strokeWidth="1"
                  strokeDasharray="2 5"
                />
              </svg>

              {/* Floating Memory Strands */}
              {strands.map((strand) => {
                const isSelected = activeStrand?.entry.date === strand.entry.date;
                const dotSize =
                  strand.luminosity === 3 ? 18 : strand.luminosity === 2 ? 14 : 11;

                return (
                  <button
                    key={strand.entry.date}
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    onClick={() => setSelectedDate(strand.entry.date)}
                    title={`${formatShortDate(strand.entry.date)} — ${strand.entry.title || 'Journal entry'}`}
                    className={`hogwarts-pensieve-wisp ${isSelected ? 'is-selected' : ''}`}
                    style={{
                      left: `${strand.xPct}%`,
                      top: `${strand.yPct}%`,
                      width: `${dotSize + 14}px`,
                      height: `${dotSize + 14}px`,
                      animationDelay: `${strand.floatDelaySec}s`,
                    }}
                    data-testid={`pensieve-strand-${strand.entry.date}`}
                  >
                    <span
                      className="block rounded-full transition-transform duration-200"
                      style={{
                        width: `${dotSize}px`,
                        height: `${dotSize}px`,
                        background: isSelected
                          ? 'radial-gradient(circle, #FFFFFF 0%, #D9EEFF 55%, #7DBBFF 100%)'
                          : 'radial-gradient(circle, #F5FAFF 0%, #A9D4FF 65%, rgba(125,187,255,0.2) 100%)',
                        boxShadow: isSelected
                          ? '0 0 18px 4px rgba(173, 218, 255, 0.85)'
                          : '0 0 10px 2px rgba(162, 210, 255, 0.45)',
                      }}
                    />
                    <span className="sr-only">
                      {formatShortDate(strand.entry.date)}: {strand.entry.title || 'Entry'}
                    </span>
                  </button>
                );
              })}

              {/* Center Basin Counter */}
              <div className="pointer-events-none text-center z-10 px-4">
                <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#CFE6FF]/75 block">
                  {strands.length} strands
                </span>
              </div>
            </div>
            <p className="font-mono text-[10px] text-[var(--ink-3)] mt-3 m-0">
              Select any glowing memory strand to inspect it
            </p>
          </div>

          {/* Illuminated Memory Inspection Panel */}
          <div className="lg:col-span-6">
            {activeStrand && (
              <div
                className="p-5 border space-y-4"
                style={{
                  background: 'var(--paper-raised)',
                  borderColor: 'color-mix(in srgb, #7BB6F0 45%, var(--rule))',
                }}
                data-testid="pensieve-active-preview"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono text-[var(--ink-3)]">
                      <span>{formatLongDate(activeStrand.entry.date)}</span>
                      <span aria-hidden="true">·</span>
                      <span>Mood {activeStrand.entry.mood}/5</span>
                      <span aria-hidden="true">·</span>
                      <span>Energy {activeStrand.entry.energy}/5</span>
                    </div>
                    <h4 className="font-display text-[22px] leading-snug text-[var(--ink)] m-0 mt-1.5">
                      {activeStrand.entry.title || 'Untitled Chronicle'}
                    </h4>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    {activeStrand.entry.isMilestone && (
                      <Star
                        className="w-4 h-4 text-[var(--violet-ink)] fill-[var(--violet-ink)]"
                        aria-label="Pinned milestone"
                      />
                    )}
                    {waxSeals[activeStrand.entry.date] && (
                      <WaxSealEmblemSvg
                        house={waxSeals[activeStrand.entry.date].house}
                        size="md"
                      />
                    )}
                  </div>
                </div>

                {activeStrand.entry.highlight.trim() && (
                  <blockquote
                    className="m-0 pl-3.5 py-1 border-l text-[14px] italic text-[var(--ink)]"
                    style={{ borderColor: 'var(--house-metal)' }}
                  >
                    “{activeStrand.entry.highlight.trim()}”
                  </blockquote>
                )}

                <p className="text-[13.5px] leading-relaxed text-[var(--ink-2)] m-0">
                  {activeStrand.excerpt}
                </p>

                <div className="pt-3 border-t border-[var(--rule)] flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onOpenEntry(activeStrand.entry.date)}
                    className="folio-btn-primary text-xs"
                  >
                    Open in Today
                  </button>
                  {onOpenReader && (
                    <button
                      type="button"
                      onClick={() => onOpenReader(activeStrand.entry.date)}
                      className="folio-btn-outline text-xs"
                    >
                      <BookOpen className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Read full page</span>
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
