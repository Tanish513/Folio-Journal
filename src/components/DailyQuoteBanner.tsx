import React, { useEffect, useState } from 'react';
import { ChevronDown, ChevronUp, PenLine, RefreshCw, RotateCcw } from 'lucide-react';
import { formatQuoteAsPrompt, getQuoteForDate } from '../utils/dailyQuotes';
import { getWizardingEpigraphForDate } from '../utils/hogwarts';

interface DailyQuoteBannerProps {
  selectedDate: string;
  isToday: boolean;
  collapsed: boolean;
  isHogwarts?: boolean;
  onToggleCollapsed: () => void;
  onUseAsPrompt?: (promptText: string) => void;
}

export const DailyQuoteBanner: React.FC<DailyQuoteBannerProps> = ({
  selectedDate,
  isToday,
  collapsed,
  isHogwarts = false,
  onToggleCollapsed,
  onUseAsPrompt,
}) => {
  const [offset, setOffset] = useState(0);

  // Reset manual cycling whenever the user opens a different calendar date
  useEffect(() => {
    setOffset(0);
  }, [selectedDate]);

  const quote = isHogwarts
    ? getWizardingEpigraphForDate(selectedDate, offset)
    : getQuoteForDate(selectedDate, offset);
  const isCustomOffset = offset !== 0;

  if (collapsed) {
    return (
      <div
        aria-label="Daily epigraph"
        className="mb-5 py-2.5 border-b flex items-center justify-between gap-4"
        style={{ borderColor: 'var(--rule)' }}
      >
        <div className="min-w-0 flex items-baseline gap-2.5 text-xs">
          <span
            className="font-medium whitespace-nowrap shrink-0"
            style={{ color: 'var(--violet-ink)' }}
          >
            {isHogwarts
              ? isToday
                ? 'Wizarding epigraph'
                : 'Chronicle epigraph'
              : isToday
                ? 'Daily epigraph'
                : 'Day’s epigraph'}
          </span>
          <span aria-hidden="true" className="shrink-0" style={{ color: 'var(--ink-3)' }}>
            ·
          </span>
          <span
            className="font-display italic text-sm truncate"
            style={{ color: 'var(--ink-2)' }}
          >
            “{quote.text}” — {quote.author}
          </span>
        </div>

        <button
          type="button"
          onClick={onToggleCollapsed}
          aria-expanded={false}
          className="inline-flex items-center gap-1 bg-transparent border-0 p-0 text-xs font-medium underline underline-offset-4 cursor-pointer whitespace-nowrap shrink-0"
          style={{ color: 'var(--ink-2)' }}
        >
          <span>Expand</span>
          <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
        </button>
      </div>
    );
  }

  return (
    <figure
      aria-label="Daily epigraph"
      className="mb-6 py-4 border-y flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4"
      style={{ borderColor: 'var(--rule)' }}
    >
      <div className="space-y-1.5 max-w-3xl">
        <div
          className="flex flex-wrap items-center gap-2 text-xs"
          style={{ color: 'var(--ink-3)' }}
        >
          <span className="font-medium" style={{ color: 'var(--violet-ink)' }}>
            {isHogwarts
              ? isToday
                ? 'Wizarding epigraph'
                : 'Chronicle epigraph'
              : isToday
                ? 'Daily epigraph'
                : 'Day’s epigraph'}
          </span>
          <span aria-hidden="true">·</span>
          <span>{quote.theme}</span>
          {isCustomOffset && (
            <>
              <span aria-hidden="true">·</span>
              <span>{isHogwarts ? 'Hogwarts Library' : 'Reading room archive'}</span>
            </>
          )}
        </div>

        <blockquote className="m-0">
          <p
            className="font-display italic text-lg sm:text-[21px] leading-snug m-0"
            style={{ color: 'var(--ink)', textWrap: 'balance' }}
          >
            “{quote.text}”
          </p>
        </blockquote>

        <figcaption className="text-xs m-0" style={{ color: 'var(--ink-2)' }}>
          — {quote.author}
        </figcaption>
      </div>

      <div className="flex flex-wrap items-center gap-2.5 lg:flex-col lg:items-end lg:gap-2 shrink-0">
        <div className="flex items-center gap-2">
          {onUseAsPrompt && (
            <button
              type="button"
              onClick={() => onUseAsPrompt(formatQuoteAsPrompt(quote))}
              className="folio-btn-outline !min-h-[34px] text-xs whitespace-nowrap"
            >
              <PenLine className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Use as prompt</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => setOffset((prev) => prev + 1)}
            className="folio-btn-outline !min-h-[34px] text-xs whitespace-nowrap"
            aria-label="Show another epigraph"
          >
            <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Another</span>
          </button>
        </div>

        <div className="flex items-center gap-4">
          {isCustomOffset && (
            <button
              type="button"
              onClick={() => setOffset(0)}
              className="inline-flex items-center gap-1 bg-transparent border-0 p-0 text-xs underline underline-offset-4 cursor-pointer whitespace-nowrap"
              style={{ color: 'var(--ink-3)' }}
            >
              <RotateCcw className="w-3 h-3" aria-hidden="true" />
              <span>{isToday ? "Today's epigraph" : 'Day’s epigraph'}</span>
            </button>
          )}
          <button
            type="button"
            onClick={onToggleCollapsed}
            aria-expanded={true}
            className="inline-flex items-center gap-1 bg-transparent border-0 p-0 text-xs underline underline-offset-4 cursor-pointer whitespace-nowrap"
            style={{ color: 'var(--ink-3)' }}
          >
            <span>Collapse</span>
            <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>
      </div>
    </figure>
  );
};
