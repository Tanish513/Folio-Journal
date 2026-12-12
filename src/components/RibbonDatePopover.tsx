import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Bookmark, Calendar, ChevronLeft, ChevronRight, X } from 'lucide-react';
import type { JournalEntry } from '../types/journal';
import { formatShortDate, shiftIsoDate } from '../utils/analytics';
import {
  buildMonthGrid,
  getYearMonthFromIso,
  isMonthAtOrAfter,
  shiftMonth,
} from '../utils/calendarMonth';

interface RibbonDatePopoverProps {
  open: boolean;
  selectedDate: string;
  todayIso: string;
  isPinned: boolean;
  saving: boolean;
  entries: JournalEntry[];
  onClose: () => void;
  onSelectDate: (iso: string) => void;
  onTogglePin: () => Promise<void>;
}

const WEEKDAYS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'] as const;

export const RibbonDatePopover: React.FC<RibbonDatePopoverProps> = ({
  open,
  selectedDate,
  todayIso,
  isPinned,
  saving,
  entries,
  onClose,
  onSelectDate,
  onTogglePin,
}) => {
  const initialYM = getYearMonthFromIso(selectedDate || todayIso);
  const [viewYear, setViewYear] = useState(initialYM.year);
  const [viewMonth, setViewMonth] = useState(initialYM.monthIndex);
  const [openUpward, setOpenUpward] = useState(false);
  const popoverRef = useRef<HTMLDivElement>(null);

  // Sync displayed month and choose upward/downward placement when opening
  useEffect(() => {
    if (open) {
      const ym = getYearMonthFromIso(selectedDate || todayIso);
      setViewYear(ym.year);
      setViewMonth(ym.monthIndex);

      const trigger = document.querySelector('.folio-ribbon-toggle');
      if (trigger) {
        const rect = trigger.getBoundingClientRect();
        const spaceBelow = window.innerHeight - rect.bottom;
        const spaceAbove = rect.top;
        setOpenUpward(spaceBelow < 430 && spaceAbove > spaceBelow);
      } else {
        setOpenUpward(false);
      }
    }
  }, [open, selectedDate, todayIso]);

  // Close on Escape or outside click
  useEffect(() => {
    if (!open) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };

    const handlePointerDown = (e: MouseEvent) => {
      const target = e.target as Node | null;
      if (!target) return;
      if (popoverRef.current?.contains(target)) return;
      // Ignore clicks on the toggle button itself so it handles its own toggle cleanly
      if (target instanceof Element && target.closest('.folio-ribbon-toggle')) return;
      onClose();
    };

    document.addEventListener('keydown', handleKeyDown);
    document.addEventListener('mousedown', handlePointerDown);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('mousedown', handlePointerDown);
    };
  }, [open, onClose]);

  const entryByDate = useMemo(() => {
    const map = new Map<string, JournalEntry>();
    for (const entry of entries) {
      map.set(entry.date, entry);
    }
    return map;
  }, [entries]);

  const recentPinned = useMemo(() => {
    return entries
      .filter((e) => e.isMilestone)
      .sort((a, b) => (a.date < b.date ? 1 : -1))
      .slice(0, 3);
  }, [entries]);

  const grid = useMemo(
    () => buildMonthGrid(viewYear, viewMonth, todayIso),
    [viewYear, viewMonth, todayIso]
  );

  const canGoNext = !isMonthAtOrAfter(viewYear, viewMonth, todayIso);
  const yesterdayIso = shiftIsoDate(todayIso, -1);

  if (!open) return null;

  const handleJump = (iso: string) => {
    if (!iso || iso > todayIso) return;
    onSelectDate(iso);
    onClose();
  };

  return (
    <div
      ref={popoverRef}
      id="ribbon-date-popover"
      role="dialog"
      aria-label="Quick date picker and reflection bookmark"
      data-placement={openUpward ? 'top' : 'bottom'}
      className="folio-ribbon-popover"
    >
      {/* Top Pin Action Bar */}
      <div
        className="flex items-center justify-between gap-2 px-3 py-2.5 border-b"
        style={{ borderColor: 'var(--rule)', background: 'var(--paper-subtle)' }}
      >
        <button
          type="button"
          disabled={saving}
          onClick={() => void onTogglePin()}
          aria-pressed={isPinned}
          className="inline-flex items-center gap-1.5 text-xs font-semibold bg-transparent border-0 p-0 cursor-pointer disabled:opacity-50"
          style={{ color: isPinned ? 'var(--vermilion-ink)' : 'var(--ink)' }}
        >
          <Bookmark
            className="w-3.5 h-3.5 shrink-0"
            fill={isPinned ? 'currentColor' : 'none'}
            strokeWidth={2.2}
            aria-hidden="true"
          />
          <span>{isPinned ? 'Pinned reflection · Unpin' : 'Pin this reflection'}</span>
        </button>

        <button
          type="button"
          onClick={onClose}
          aria-label="Close quick date picker"
          className="bg-transparent border-0 p-1 cursor-pointer inline-flex items-center"
          style={{ color: 'var(--ink-3)' }}
        >
          <X className="w-3.5 h-3.5" aria-hidden="true" />
        </button>
      </div>

      {/* Interactive Month Calendar */}
      <div className="p-3 flex flex-col gap-2.5">
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => {
              const prev = shiftMonth(viewYear, viewMonth, -1);
              setViewYear(prev.year);
              setViewMonth(prev.monthIndex);
            }}
            className="folio-btn-outline !min-h-[28px] !px-2"
            aria-label="Previous month"
          >
            <ChevronLeft className="w-3.5 h-3.5" aria-hidden="true" />
          </button>

          <span
            className="font-display text-sm font-medium tracking-[-0.01em]"
            style={{ color: 'var(--ink)' }}
          >
            {grid.monthLabel}
          </span>

          <button
            type="button"
            disabled={!canGoNext}
            onClick={() => {
              const next = shiftMonth(viewYear, viewMonth, 1);
              setViewYear(next.year);
              setViewMonth(next.monthIndex);
            }}
            className="folio-btn-outline !min-h-[28px] !px-2 disabled:opacity-35"
            aria-label="Next month"
          >
            <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>

        {/* Weekday Headers */}
        <div className="grid grid-cols-7 gap-1 text-center" aria-hidden="true">
          {WEEKDAYS.map((day) => (
            <span
              key={day}
              className="text-[10px] font-medium uppercase tracking-wider py-0.5"
              style={{ color: 'var(--ink-3)' }}
            >
              {day}
            </span>
          ))}
        </div>

        {/* Day Cells */}
        <div className="grid grid-cols-7 gap-1" role="grid" aria-label={grid.monthLabel}>
          {grid.cells.map((cell) => {
            const entry = entryByDate.get(cell.iso);
            const isSelected = cell.iso === selectedDate;
            const hasEntry = Boolean(entry);
            const isCellPinned = Boolean(entry?.isMilestone);

            return (
              <button
                key={cell.iso}
                type="button"
                disabled={cell.isFuture}
                onClick={() => handleJump(cell.iso)}
                aria-label={`${cell.iso}${cell.isToday ? ', Today' : ''}${isCellPinned ? ', Pinned reflection' : hasEntry ? ', Logged entry' : ''}`}
                aria-current={isSelected ? 'date' : undefined}
                className="folio-ribbon-cal-day"
                data-selected={isSelected ? 'true' : 'false'}
                data-today={cell.isToday ? 'true' : 'false'}
                data-outside={cell.inCurrentMonth ? 'false' : 'true'}
                data-logged={hasEntry ? 'true' : 'false'}
                data-pinned={isCellPinned ? 'true' : 'false'}
              >
                <span className="font-mono-tabular text-[11px] leading-none">
                  {cell.dayNumber}
                </span>
                <span
                  aria-hidden="true"
                  className="folio-ribbon-cal-dot"
                  data-state={isCellPinned ? 'pinned' : hasEntry ? 'logged' : 'empty'}
                />
              </button>
            );
          })}
        </div>

        {/* Quick Jump Shortcuts & Direct Date Input */}
        <div
          className="pt-2 border-t flex items-center justify-between gap-2"
          style={{ borderColor: 'var(--rule)' }}
        >
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => handleJump(todayIso)}
              className="folio-btn-outline !min-h-[26px] !px-2 text-[11px]"
            >
              Today
            </button>
            <button
              type="button"
              onClick={() => handleJump(yesterdayIso)}
              className="folio-btn-outline !min-h-[26px] !px-2 text-[11px]"
            >
              Yesterday
            </button>
          </div>

          <label className="inline-flex items-center gap-1 text-[11px] shrink-0" style={{ color: 'var(--ink-3)' }}>
            <Calendar className="w-3 h-3 shrink-0 hidden sm:inline" aria-hidden="true" />
            <span className="sr-only">Jump to specific date</span>
            <input
              type="date"
              value={selectedDate}
              max={todayIso}
              onChange={(e) => {
                if (e.target.value) handleJump(e.target.value);
              }}
              aria-label="Jump directly to any calendar date"
              className="folio-input !w-[138px] !h-[26px] px-1.5 text-[11px] font-mono-tabular"
            />
          </label>
        </div>

        {/* Recent Pinned Reflections Quick Jump */}
        {recentPinned.length > 0 && (
          <div
            className="pt-2 border-t flex flex-col gap-1"
            style={{ borderColor: 'var(--rule)' }}
          >
            <span
              className="text-[10px] font-medium uppercase tracking-wider"
              style={{ color: 'var(--ink-3)' }}
            >
              Pinned reflections
            </span>
            {recentPinned.map((pinnedEntry) => (
              <button
                key={pinnedEntry.date}
                type="button"
                onClick={() => handleJump(pinnedEntry.date)}
                className="folio-ribbon-pinned-row"
              >
                <span
                  className="font-mono-tabular text-[11px] shrink-0"
                  style={{ color: 'var(--vermilion-ink)' }}
                >
                  {formatShortDate(pinnedEntry.date)}
                </span>
                <span className="text-xs truncate" style={{ color: 'var(--ink)' }}>
                  {pinnedEntry.title || 'Untitled reflection'}
                </span>
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
