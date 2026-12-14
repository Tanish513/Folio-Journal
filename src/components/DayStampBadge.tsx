import React from 'react';
import type { DayStampRecord, ThemeCraftConfig, ThemeStampKind } from '../utils/themeCraft';

interface DayStampEmblemSvgProps {
  kind: ThemeStampKind;
  size?: 'sm' | 'md';
  animated?: boolean;
}

export const DayStampEmblemSvg: React.FC<DayStampEmblemSvgProps> = ({
  kind,
  size = 'sm',
  animated = false,
}) => {
  const dim = size === 'md' ? 18 : 13;
  const cls = `shrink-0 ${animated ? 'folio-day-stamp--pressed' : ''}`;

  if (kind === 'hanko') {
    // Minimalist vermilion square Hanko seal chop
    return (
      <svg
        width={dim}
        height={dim}
        viewBox="0 0 18 18"
        fill="none"
        aria-hidden="true"
        className={cls}
        style={{ color: 'var(--vermilion-ink)' }}
      >
        <rect x="2" y="2" width="14" height="14" rx="1.5" stroke="currentColor" strokeWidth="1.6" />
        <path
          d="M6.2 6.5H11.8M9 6.5V12.2M6.8 9.6H11.2"
          stroke="currentColor"
          strokeWidth="1.4"
          strokeLinecap="square"
        />
      </svg>
    );
  }

  if (kind === 'bookmark') {
    // Embossed notched folio ribbon bookmark
    return (
      <svg
        width={dim}
        height={dim}
        viewBox="0 0 18 18"
        fill="none"
        aria-hidden="true"
        className={cls}
        style={{ color: 'var(--vermilion-ink)' }}
      >
        <path
          d="M4.5 2.5H13.5V15.5L9 12.6L4.5 15.5V2.5Z"
          fill="color-mix(in srgb, currentColor 18%, transparent)"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinejoin="round"
        />
      </svg>
    );
  }

  if (kind === 'botanical') {
    // Pressed botanical leaf mark
    return (
      <svg
        width={dim}
        height={dim}
        viewBox="0 0 18 18"
        fill="none"
        aria-hidden="true"
        className={cls}
        style={{ color: 'var(--violet-ink)' }}
      >
        <path
          d="M14.2 3.8C9.2 4 5.2 6.8 4.4 13.6C11.2 12.8 14 8.8 14.2 3.8Z"
          fill="color-mix(in srgb, currentColor 16%, transparent)"
          stroke="currentColor"
          strokeWidth="1.45"
          strokeLinejoin="round"
        />
        <path d="M4.4 13.6L11.4 6.6" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" />
      </svg>
    );
  }

  if (kind === 'proof-mark') {
    // Crisp print registration target mark
    return (
      <svg
        width={dim}
        height={dim}
        viewBox="0 0 18 18"
        fill="none"
        aria-hidden="true"
        className={cls}
        style={{ color: 'var(--violet-ink)' }}
      >
        <circle cx="9" cy="9" r="4.8" stroke="currentColor" strokeWidth="1.4" />
        <path
          d="M9 2V5.2M9 12.8V16M2 9H5.2M12.8 9H16"
          stroke="currentColor"
          strokeWidth="1.35"
          strokeLinecap="round"
        />
        <circle cx="9" cy="9" r="1.4" fill="currentColor" />
      </svg>
    );
  }

  if (kind === 'dusk-mark') {
    // Meridian dusk crescent mark
    return (
      <svg
        width={dim}
        height={dim}
        viewBox="0 0 18 18"
        fill="none"
        aria-hidden="true"
        className={cls}
        style={{ color: 'var(--band)' }}
      >
        <path
          d="M12.8 11.4A5.4 5.4 0 0 1 6.6 5.2a5.5 5.5 0 1 0 6.2 6.2Z"
          fill="color-mix(in srgb, currentColor 20%, transparent)"
          stroke="currentColor"
          strokeWidth="1.45"
          strokeLinejoin="round"
        />
      </svg>
    );
  }

  // press-date: Crisp archival filed mark
  return (
    <svg
      width={dim}
      height={dim}
      viewBox="0 0 18 18"
      fill="none"
      aria-hidden="true"
      className={cls}
      style={{ color: 'var(--violet-ink)' }}
    >
      <rect x="2.2" y="2.2" width="13.6" height="13.6" stroke="currentColor" strokeWidth="1.45" />
      <path
        d="M5.6 9.2L7.9 11.5L12.6 6.6"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
};

interface DayStampControlProps {
  craft: ThemeCraftConfig;
  stamp: DayStampRecord | null;
  onToggleStamp: () => void;
}

export const DayStampControl: React.FC<DayStampControlProps> = ({
  craft,
  stamp,
  onToggleStamp,
}) => {
  const isStamped = Boolean(stamp);

  return (
    <div
      className="pt-3 border-t flex items-center justify-between gap-2.5"
      style={{ borderColor: 'var(--rule)' }}
    >
      <div className="min-w-0 flex items-center gap-2">
        <DayStampEmblemSvg
          key={isStamped ? `stamped-${stamp?.stampedAtMs ?? 1}` : 'unstamped'}
          kind={stamp?.stampKind ?? craft.stampKind}
          size="md"
          animated={isStamped}
        />
        <div className="min-w-0">
          <span className="block text-xs font-medium truncate" style={{ color: 'var(--ink)' }}>
            {isStamped ? 'Day marked complete' : 'Wrap up today'}
          </span>
          <span className="block text-[11px] truncate" style={{ color: 'var(--ink-3)' }}>
            {isStamped ? `${craft.stampLabel} · shown on Calendar` : 'Adds a subtle archival mark'}
          </span>
        </div>
      </div>

      <button
        type="button"
        aria-pressed={isStamped}
        data-testid="day-stamp-toggle"
        onClick={onToggleStamp}
        className="folio-btn-outline !min-h-[32px] !px-2.5 text-xs whitespace-nowrap shrink-0"
        style={
          isStamped
            ? {
                borderColor: 'var(--violet)',
                color: 'var(--violet-ink)',
                background: 'color-mix(in srgb, var(--violet) 10%, var(--paper-raised))',
              }
            : undefined
        }
      >
        {isStamped ? 'Remove mark' : 'Mark complete'}
      </button>
    </div>
  );
};
