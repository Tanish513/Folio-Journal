import React, { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Plus } from 'lucide-react';
import type { DecryptedDiaryEntry } from '../types';
import { getEntryFirstLine } from '../browse';

interface DiaryCalendarProps {
  entries: DecryptedDiaryEntry[];
  onOpenEntry: (entryId: string) => void;
  onCreateEntryForDate: (dateStr: string) => void;
}

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export const DiaryCalendar: React.FC<DiaryCalendarProps> = ({
  entries,
  onOpenEntry,
  onCreateEntryForDate,
}) => {
  const now = new Date();
  const [viewYear, setViewYear] = useState(now.getFullYear());
  const [viewMonth, setViewMonth] = useState(now.getMonth()); // 0-indexed
  const [selectedDate, setSelectedDate] = useState<string | null>(null);

  const entriesByDate = useMemo(() => {
    const map = new Map<string, DecryptedDiaryEntry[]>();
    for (const entry of entries) {
      const list = map.get(entry.date) || [];
      list.push(entry);
      map.set(entry.date, list);
    }
    return map;
  }, [entries]);

  const monthLabel = new Date(viewYear, viewMonth, 1).toLocaleDateString(undefined, {
    month: 'long',
    year: 'numeric',
  });

  const firstDayOfWeek = new Date(viewYear, viewMonth, 1).getDay();
  const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();

  const cells: (null | { day: number; dateStr: string; count: number; hasShared: boolean })[] = [];
  for (let i = 0; i < firstDayOfWeek; i++) cells.push(null);
  for (let d = 1; d <= daysInMonth; d++) {
    const dateStr = `${viewYear}-${String(viewMonth + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    const list = entriesByDate.get(dateStr) || [];
    cells.push({
      day: d,
      dateStr,
      count: list.length,
      hasShared: list.some((e) => e.visibility !== 'private'),
    });
  }

  const prevMonth = () => {
    if (viewMonth === 0) {
      setViewYear((y) => y - 1);
      setViewMonth(11);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const nextMonth = () => {
    if (viewMonth === 11) {
      setViewYear((y) => y + 1);
      setViewMonth(0);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const selectedList = selectedDate ? entriesByDate.get(selectedDate) || [] : [];

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
      <div className="lg:col-span-8 border border-[var(--rule)] bg-[var(--paper-raised)] p-5 sm:p-6">
        <div className="flex items-center justify-between gap-4 pb-4 mb-4 border-b border-[var(--rule)]">
          <h2 className="font-display text-2xl font-normal tracking-[-0.02em] text-[var(--ink)]">
            {monthLabel}
          </h2>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              className="folio-btn-outline"
              onClick={prevMonth}
              aria-label="Previous month"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              className="folio-btn-outline"
              onClick={nextMonth}
              aria-label="Next month"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="grid grid-cols-7 gap-px bg-[var(--rule)] border border-[var(--rule)]">
          {WEEKDAYS.map((wd) => (
            <div
              key={wd}
              className="bg-[var(--paper-subtle)] py-2 text-center font-mono-tabular text-[11px] uppercase tracking-[0.07em] text-[var(--ink-3)]"
            >
              {wd}
            </div>
          ))}

          {cells.map((cell, idx) => {
            if (!cell) {
              return <div key={`empty-${idx}`} className="bg-[var(--paper)] min-h-[68px]" />;
            }
            const isSelected = selectedDate === cell.dateStr;
            return (
              <button
                key={cell.dateStr}
                type="button"
                onClick={() => setSelectedDate(cell.dateStr)}
                className={`min-h-[68px] p-2 text-left flex flex-col justify-between transition-colors cursor-pointer ${
                  isSelected
                    ? 'bg-[var(--ink)] text-[var(--paper)]'
                    : cell.count > 0
                      ? 'bg-[var(--paper-raised)] hover:bg-[var(--paper-subtle)] text-[var(--ink)]'
                      : 'bg-[var(--paper)] hover:bg-[var(--paper-subtle)] text-[var(--ink-3)]'
                }`}
              >
                <span className="font-mono-tabular text-[12px]">{cell.day}</span>
                {cell.count > 0 && (
                  <div className="flex items-center gap-1">
                    <span
                      className="w-2 h-2 inline-block"
                      style={{
                        background: isSelected
                          ? 'var(--paper)'
                          : cell.hasShared
                            ? 'var(--band)'
                            : 'var(--violet)',
                      }}
                    />
                    <span className="font-mono-tabular text-[10px]">
                      {cell.count} {cell.count === 1 ? 'page' : 'pages'}
                    </span>
                  </div>
                )}
              </button>
            );
          })}
        </div>
      </div>

      <aside className="lg:col-span-4 border border-[var(--rule)] bg-[var(--paper-raised)] p-5">
        <div className="flex items-center justify-between gap-2 pb-3 border-b border-[var(--rule)]">
          <span className="font-mono-tabular text-[11px] uppercase tracking-[0.08em] text-[var(--ink-3)]">
            {selectedDate ? selectedDate : 'Select a date'}
          </span>
          {selectedDate && (
            <button
              type="button"
              className="folio-btn-outline"
              onClick={() => onCreateEntryForDate(selectedDate)}
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              New page
            </button>
          )}
        </div>

        {!selectedDate ? (
          <p className="mt-4 text-[14px] text-[var(--ink-2)]">
            Click any day on the calendar to read diary pages from that date or begin a new page.
          </p>
        ) : selectedList.length === 0 ? (
          <p className="mt-4 text-[14px] text-[var(--ink-2)]">
            No diary pages written on {selectedDate} yet.
          </p>
        ) : (
          <div className="mt-4 space-y-3">
            {selectedList.map((entry) => (
              <button
                key={entry.id}
                type="button"
                onClick={() => onOpenEntry(entry.id)}
                className="w-full text-left border border-[var(--rule)] bg-[var(--paper)] p-3.5 hover:border-[var(--ink)] transition-colors cursor-pointer"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-display text-[16px] text-[var(--ink)] truncate">
                    {entry.title.trim() || 'Untitled page'}
                  </span>
                  {entry.visibility !== 'private' && (
                    <span className="font-mono-tabular text-[10px] uppercase tracking-[0.06em] border border-[var(--band)] px-1.5 py-0.5 text-[var(--ink)]">
                      {entry.isOwn ? 'Shared' : entry.ownerName}
                    </span>
                  )}
                </div>
                <p className="mt-1 text-[13px] text-[var(--ink-2)] line-clamp-2">
                  {getEntryFirstLine(entry.blocks)}
                </p>
              </button>
            ))}
          </div>
        )}
      </aside>
    </div>
  );
};
