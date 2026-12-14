import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Newspaper, Sparkles, X } from 'lucide-react';
import type { HogwartsHouse, JournalEntry } from '../types/journal';
import {
  buildDailyProphetEdition,
  type ProphetEditionWindow,
  type WaxSealMap,
} from '../utils/hogwartsExtras';
import { getHogwartsHouseDef, type HouseCupSummary } from '../utils/hogwarts';
import { WaxSealEmblemSvg } from './HouseWaxSeal';

interface DailyProphetModalProps {
  open: boolean;
  entries: JournalEntry[];
  habits: string[];
  todayIso: string;
  house: HogwartsHouse;
  houseCupSummary: HouseCupSummary;
  waxSeals: WaxSealMap;
  focusSessionsCount: number;
  onOpenDate?: (date: string) => void;
  onClose: () => void;
}

export const DailyProphetModal: React.FC<DailyProphetModalProps> = ({
  open,
  entries,
  habits,
  todayIso,
  house,
  houseCupSummary,
  waxSeals,
  focusSessionsCount,
  onOpenDate,
  onClose,
}) => {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [period, setPeriod] = useState<ProphetEditionWindow>('week');

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  const edition = useMemo(
    () =>
      buildDailyProphetEdition({
        entries,
        habits,
        todayIso,
        house,
        houseCupSummary,
        period,
        waxSeals,
        focusSessionsCount,
      }),
    [entries, habits, todayIso, house, houseCupSummary, period, waxSeals, focusSessionsCount]
  );

  const houseDef = getHogwartsHouseDef(house);
  const firstLetter = edition.leadBody.charAt(0);
  const remainingLead = edition.leadBody.slice(1);

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="daily-prophet-masthead"
      className="folio-dialog !max-w-[840px]"
      onClose={onClose}
      onClick={(e) => {
        if (e.target === dialogRef.current) onClose();
      }}
      data-testid="daily-prophet-modal"
    >
      <div className="flex flex-col max-h-[calc(100dvh-48px)]">
        {/* Top Control Bar */}
        <div
          className="flex flex-wrap items-center justify-between gap-3 px-6 py-3 border-b shrink-0"
          style={{ borderColor: 'var(--rule)', background: 'var(--paper-raised)' }}
        >
          <div className="flex items-center gap-2 text-xs" style={{ color: 'var(--ink-2)' }}>
            <Newspaper className="w-4 h-4" style={{ color: 'var(--violet-ink)' }} aria-hidden="true" />
            <span className="font-medium">Daily Prophet Summary</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono text-[11px]" style={{ color: 'var(--ink-3)' }}>
              {edition.dateRangeLabel}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <div className="inline-flex border" style={{ borderColor: 'var(--rule)' }}>
              <button
                type="button"
                onClick={() => setPeriod('week')}
                aria-pressed={period === 'week'}
                className="px-2.5 py-1 text-xs cursor-pointer transition-colors"
                style={{
                  background: period === 'week' ? 'var(--violet)' : 'transparent',
                  color: period === 'week' ? 'var(--on-violet)' : 'var(--ink-2)',
                }}
                data-testid="prophet-window-week"
              >
                7-Day Edition
              </button>
              <button
                type="button"
                onClick={() => setPeriod('month')}
                aria-pressed={period === 'month'}
                className="px-2.5 py-1 text-xs cursor-pointer transition-colors border-l"
                style={{
                  borderColor: 'var(--rule)',
                  background: period === 'month' ? 'var(--violet)' : 'transparent',
                  color: period === 'month' ? 'var(--on-violet)' : 'var(--ink-2)',
                }}
                data-testid="prophet-window-month"
              >
                30-Day Edition
              </button>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close Daily Prophet"
              className="folio-btn-outline !min-h-[32px] !px-2"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Broadsheet Newspaper Body */}
        <div
          className="overflow-y-auto px-6 sm:px-8 py-6 hogwarts-prophet-sheet"
          style={{ background: 'var(--paper)' }}
        >
          {/* Broadsheet Masthead */}
          <header
            className="text-center pb-4 border-b-2"
            style={{ borderColor: 'var(--ink)' }}
          >
            <div
              className="flex flex-wrap items-center justify-between gap-2 text-[10px] font-mono uppercase tracking-[0.16em] pb-2 mb-2 border-b"
              style={{ borderColor: 'var(--rule)', color: 'var(--ink-3)' }}
            >
              <span>No. {edition.issueNumber}</span>
              <span>The Wizard World’s Personal Chronicle</span>
              <span>{edition.periodLabel} · 5 Knuts</span>
            </div>

            <h2
              id="daily-prophet-masthead"
              className="m-0 text-3xl sm:text-5xl tracking-[0.12em] uppercase leading-none"
              style={{ fontFamily: 'var(--font-hogwarts, Georgia, serif)', color: 'var(--ink)' }}
            >
              The Daily Prophet
            </h2>

            <p
              className="font-mono text-[10px] uppercase tracking-[0.18em] m-0 mt-2"
              style={{ color: 'var(--ink-3)' }}
            >
              {edition.dateRangeLabel} · {houseDef.name} Archival Edition
            </p>
          </header>

          {/* Dynamic Banner Headline */}
          <section className="py-4 border-b text-center" style={{ borderColor: 'var(--rule)' }}>
            <h3
              className="font-display text-2xl sm:text-3xl leading-tight font-bold m-0 tracking-tight"
              style={{ color: 'var(--ink)' }}
              data-testid="prophet-headline"
            >
              {edition.headline}
            </h3>
            <p
              className="text-xs sm:text-sm m-0 mt-2 max-w-[64ch] mx-auto leading-relaxed"
              style={{ color: 'var(--ink-2)' }}
            >
              {edition.subheadline}
            </p>
          </section>

          {/* Broadsheet Multi-Column Editorial Spread */}
          <div className="grid grid-cols-1 md:grid-cols-12 gap-6 py-5 border-b" style={{ borderColor: 'var(--rule)' }}>
            {/* Lead Column (7 cols) */}
            <article className="md:col-span-7 md:pr-5 md:border-r space-y-3" style={{ borderColor: 'var(--rule)' }}>
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-[10px] uppercase tracking-[0.14em]" style={{ color: 'var(--violet-ink)' }}>
                  Front-Page Dispatch
                </span>
                <span className="font-mono text-[10px]" style={{ color: 'var(--ink-3)' }}>
                  {edition.byline}
                </span>
              </div>

              <h4 className="font-display text-xl font-semibold m-0" style={{ color: 'var(--ink)' }}>
                {edition.leadTitle}
              </h4>

              <p className="text-[14px] leading-relaxed m-0" style={{ color: 'var(--ink-2)' }}>
                <span
                  className="float-left font-display text-4xl leading-[0.82] pr-2 pt-1 font-bold"
                  style={{ color: 'var(--ink)' }}
                  aria-hidden="true"
                >
                  {firstLetter}
                </span>
                {remainingLead}
              </p>

              {edition.leadHighlight && (
                <blockquote
                  className="m-0 pt-2 pl-3.5 border-l text-[13.5px] italic"
                  style={{ borderColor: 'var(--house-metal)', color: 'var(--ink)' }}
                >
                  “{edition.leadHighlight}”
                </blockquote>
              )}

              {/* Compact Key Ledger Strip */}
              <div
                className="grid grid-cols-2 sm:grid-cols-4 border-t border-l mt-4"
                style={{ borderColor: 'var(--rule)' }}
              >
                {[
                  { label: 'Pages', val: String(edition.metrics.daysLogged) },
                  {
                    label: 'Tasks Done',
                    val: `${edition.metrics.tasksCompleted}/${edition.metrics.tasksTotal}`,
                  },
                  {
                    label: 'Avg Mood',
                    val: edition.metrics.avgMood !== null ? `${edition.metrics.avgMood}/5` : '—',
                  },
                  {
                    label: 'Words',
                    val: edition.metrics.totalWords.toLocaleString(),
                  },
                ].map((stat) => (
                  <div
                    key={stat.label}
                    className="p-2.5 border-r border-b text-center"
                    style={{ borderColor: 'var(--rule)', background: 'var(--paper-raised)' }}
                  >
                    <p className="font-mono text-[15px] font-semibold m-0 tabular-nums" style={{ color: 'var(--ink)' }}>
                      {stat.val}
                    </p>
                    <p className="font-mono text-[9.5px] uppercase tracking-wider m-0 mt-0.5" style={{ color: 'var(--ink-3)' }}>
                      {stat.label}
                    </p>
                  </div>
                ))}
              </div>
            </article>

            {/* Right Broadsheet Column (5 cols): Living Crest Box + Spotlights */}
            <aside className="md:col-span-5 space-y-4">
              {/* "Moving" Wizarding Portrait Box */}
              <div
                className="p-4 border text-center relative overflow-hidden hogwarts-prophet-portrait"
                style={{
                  borderColor: 'var(--ink)',
                  background: 'var(--paper-subtle)',
                }}
              >
                <div className="flex justify-center mb-2">
                  <WaxSealEmblemSvg house={house} size="lg" />
                </div>
                <p
                  className="font-display text-sm font-semibold m-0"
                  style={{ color: 'var(--ink)' }}
                >
                  {houseDef.name} · {houseCupSummary.rank.title}
                </p>
                <p className="font-mono text-[11px] m-0 mt-0.5" style={{ color: 'var(--violet-ink)' }}>
                  {edition.metrics.housePoints} {houseDef.gemName} · Rank #{houseCupSummary.userRankPosition}
                </p>
                <p className="text-[11px] italic m-0 mt-1" style={{ color: 'var(--ink-3)' }}>
                  “{houseDef.motto}”
                </p>
              </div>

              {/* Best Energy Day Spotlight */}
              <div
                className="p-3.5 border space-y-1.5"
                style={{ borderColor: 'var(--rule)', background: 'var(--paper-raised)' }}
              >
                <p className="font-mono text-[10px] uppercase tracking-[0.14em] m-0" style={{ color: 'var(--ink-3)' }}>
                  Peak Energy Day
                </p>
                {edition.bestEnergyDay ? (
                  <>
                    <p className="font-display text-sm font-semibold m-0" style={{ color: 'var(--ink)' }}>
                      {edition.bestEnergyDay.label} — {edition.bestEnergyDay.title}
                    </p>
                    <p className="font-mono text-[11px] m-0" style={{ color: 'var(--ink-2)' }}>
                      Mood {edition.bestEnergyDay.mood}/5 · Energy {edition.bestEnergyDay.energy}/5
                    </p>
                    {onOpenDate && (
                      <button
                        type="button"
                        onClick={() => {
                          onOpenDate(edition.bestEnergyDay!.date);
                          onClose();
                        }}
                        className="text-[11px] underline bg-transparent border-0 p-0 cursor-pointer"
                        style={{ color: 'var(--violet-ink)' }}
                      >
                        Inspect this day’s page
                      </button>
                    )}
                  </>
                ) : (
                  <p className="text-xs m-0" style={{ color: 'var(--ink-3)' }}>
                    No logged pages in this edition window yet.
                  </p>
                )}
              </div>

              {/* Top Habit Spotlight */}
              <div
                className="p-3.5 border space-y-1"
                style={{ borderColor: 'var(--rule)', background: 'var(--paper-raised)' }}
              >
                <p className="font-mono text-[10px] uppercase tracking-[0.14em] m-0" style={{ color: 'var(--ink-3)' }}>
                  Top Habit Spotlight
                </p>
                {edition.topHabit ? (
                  <>
                    <p className="font-display text-sm font-semibold m-0" style={{ color: 'var(--ink)' }}>
                      {edition.topHabit.name}
                    </p>
                    <p className="font-mono text-[11px] m-0" style={{ color: 'var(--ink-2)' }}>
                      {edition.topHabit.rate}% completion · {edition.topHabit.completedDays}/{edition.topHabit.eligibleDays} days
                    </p>
                  </>
                ) : (
                  <p className="text-xs m-0" style={{ color: 'var(--ink-3)' }}>
                    Check off habits on Today’s spread to track your strongest ritual.
                  </p>
                )}
              </div>
            </aside>
          </div>

          {/* Owl Post Briefs Footer */}
          <footer className="pt-4">
            <div className="flex items-center gap-1.5 mb-2">
              <Sparkles className="w-3.5 h-3.5" style={{ color: 'var(--violet-ink)' }} aria-hidden="true" />
              <p className="font-mono text-[10px] uppercase tracking-[0.16em] m-0" style={{ color: 'var(--ink-2)' }}>
                Owl Post Dispatches
              </p>
            </div>
            <ul className="m-0 pl-4 space-y-1 text-xs" style={{ color: 'var(--ink-2)' }}>
              {edition.owlPostBriefs.map((brief, idx) => (
                <li key={idx} className="leading-relaxed">
                  {brief}
                </li>
              ))}
            </ul>
          </footer>
        </div>
      </div>
    </dialog>
  );
};
