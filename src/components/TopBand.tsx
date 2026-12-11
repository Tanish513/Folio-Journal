import React, { useEffect, useState } from 'react';
import type { User } from 'firebase/auth';

interface TopBandProps {
  user: User | null;
  authLoading: boolean;
  onSignIn: () => void;
  onOpenControlPanel: () => void;
}

const NAV_ITEMS = [
  { id: 'today', label: 'Today' },
  { id: 'calendar', label: 'Calendar' },
  { id: 'trends', label: 'Trends' },
  { id: 'archive', label: 'Archive' },
] as const;

export const TopBand: React.FC<TopBandProps> = ({
  user,
  authLoading,
  onSignIn,
  onOpenControlPanel,
}) => {
  const [scrollPct, setScrollPct] = useState(0);

  useEffect(() => {
    const onScroll = () => {
      const max = document.documentElement.scrollHeight - window.innerHeight;
      setScrollPct(max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 0);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const shortName = user?.displayName?.split(' ')[0] || 'Account';

  return (
    <header
      className="fixed top-0 left-0 right-0 z-50 h-11 flex items-center"
      style={{ background: 'var(--band)', color: 'var(--white)' }}
    >
      <div className="folio-container w-full flex items-center justify-between gap-6">
        {/* Zone 1: Single-line brand wordmark */}
        <a
          href="#today"
          className="font-display text-[17px] font-semibold tracking-tight whitespace-nowrap shrink-0 no-underline"
          style={{ color: 'var(--white)' }}
        >
          Folio Journal
        </a>

        {/* Zone 2: 4 concise single-line navigation links */}
        <nav aria-label="Journal sections" className="hidden md:flex items-center gap-7">
          {NAV_ITEMS.map((item) => (
            <a
              key={item.id}
              href={`#${item.id}`}
              className="text-xs font-medium whitespace-nowrap shrink-0 no-underline hover:underline underline-offset-4 transition-opacity"
              style={{ color: 'var(--white)' }}
            >
              {item.label}
            </a>
          ))}
        </nav>

        {/* Zone 3: 1 primary action */}
        <div className="flex items-center shrink-0">
          {user ? (
            <button
              type="button"
              onClick={onOpenControlPanel}
              className="h-7 px-3 text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer border transition-opacity hover:opacity-85"
              style={{
                borderColor: 'var(--band-hairline)',
                background: 'transparent',
                color: 'var(--white)',
              }}
              aria-label={`Account and settings for ${shortName}`}
            >
              {shortName}
            </button>
          ) : (
            <button
              type="button"
              onClick={onSignIn}
              disabled={authLoading}
              className="h-7 px-3 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer border transition-opacity hover:opacity-85 disabled:opacity-50"
              style={{
                borderColor: 'var(--white)',
                background: 'var(--white)',
                color: 'var(--band)',
              }}
            >
              {authLoading ? 'Loading…' : 'Sign in'}
            </button>
          )}
        </div>
      </div>

      {/* Subtle hairline scroll depth indicator */}
      <div
        aria-hidden="true"
        className="absolute left-0 right-0 bottom-0 h-[2px] origin-left pointer-events-none"
        style={{
          background: 'var(--band-hairline)',
          transform: `scaleX(${scrollPct})`,
        }}
      />
    </header>
  );
};
