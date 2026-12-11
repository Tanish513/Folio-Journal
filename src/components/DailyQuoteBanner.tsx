import React, { useEffect, useState } from 'react';
import { PenLine, RefreshCw, RotateCcw } from 'lucide-react';
import { formatQuoteAsPrompt, getQuoteForDate } from '../utils/dailyQuotes';

interface DailyQuoteBannerProps {
  selectedDate: string;
  isToday: boolean;
  onUseAsPrompt: (promptText: string) => void;
}

export const DailyQuoteBanner: React.FC<DailyQuoteBannerProps> = ({
  selectedDate,
  isToday,
  onUseAsPrompt,
}) => {
  const [offset, setOffset] = useState(0);

  // Reset manual cycling whenever the user opens a different calendar date
  useEffect(() => {
    setOffset(0);
  }, [selectedDate]);

  const quote = getQuoteForDate(selectedDate, offset);
  const isCustomOffset = offset !== 0;

  return (
    <figure
      aria-label="Daily inspirational quote"
      className="mb-8 py-4 sm:py-5 border-y flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4"
      style={{ borderColor: 'var(--rule)' }}
    >
      <div className="space-y-2 max-w-3xl">
        <div
          className="flex flex-wrap items-center gap-2 text-xs"
          style={{ color: 'var(--ink-3)' }}
        >
          <span className="font-medium" style={{ color: 'var(--violet-ink)' }}>
            {isToday ? 'Daily wisdom' : 'Wisdom for this day'}
          </span>
          <span aria-hidden="true">·</span>
          <span>{quote.theme}</span>
          {isCustomOffset && (
            <>
              <span aria-hidden="true">·</span>
              <span>Browsing archive</span>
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
          <button
            type="button"
            onClick={() => onUseAsPrompt(formatQuoteAsPrompt(quote))}
            className="folio-btn-outline !min-h-[34px] text-xs whitespace-nowrap"
          >
            <PenLine className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Use as prompt</span>
          </button>
          <button
            type="button"
            onClick={() => setOffset((prev) => prev + 1)}
            className="folio-btn-outline !min-h-[34px] text-xs whitespace-nowrap"
            aria-label="Show another inspirational quote"
          >
            <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Another</span>
          </button>
        </div>

        {isCustomOffset && (
          <button
            type="button"
            onClick={() => setOffset(0)}
            className="inline-flex items-center gap-1 bg-transparent border-0 p-0 text-xs underline underline-offset-4 cursor-pointer whitespace-nowrap"
            style={{ color: 'var(--ink-3)' }}
          >
            <RotateCcw className="w-3 h-3" aria-hidden="true" />
            <span>{isToday ? "Back to today's wisdom" : 'Back to day’s wisdom'}</span>
          </button>
        )}
      </div>
    </figure>
  );
};
