import React, { useEffect, useState } from 'react';
import type { User } from 'firebase/auth';
import type { JournalTabId } from '../types/journal';

interface TopBandProps {
  user: User | null;
  authLoading: boolean;
  activeSection: 'journal' | 'diary';
  activeJournalTab: JournalTabId;
  unreadDiarySharedCount: number;
  onSelectJournalSection: (id: JournalTabId) => void;
  onSelectDiary: () => void;
  onSignIn: () => void;
  onOpenControlPanel: () => void;
}

const NAV_ITEMS: ReadonlyArray<{ id: JournalTabId; label: string }> = [
  { id: 'today', label: 'Today' },
  { id: 'calendar', label: 'Calendar' },
  { id: 'trends', label: 'Trends' },
  { id: 'archive', label: 'Archive' },
];

export const TopBand: React.FC<TopBandProps> = ({
  user,
  authLoading,
  activeSection,
  activeJournalTab,
  unreadDiarySharedCount,
  onSelectJournalSection,
  onSelectDiary,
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
      <div className="folio-container w-full flex items-center justify-between gap-4 sm:gap-6">
        {/* Zone 1: Single-line brand wordmark */}
        <a
          href="#today"
          onClick={(e) => {
            e.preventDefault();
            onSelectJournalSection('today');
          }}
          className="font-display text-[17px] font-semibold tracking-tight whitespace-nowrap shrink-0 no-underline"
          style={{ color: 'var(--white)' }}
        >
          Folio Journal
        </a>

        {/* Zone 2: Focused Journal tab links + separate Diary tab */}
        <nav aria-label="Folio sections" className="hidden md:flex items-center gap-7">
          {NAV_ITEMS.map((item) => {
            const isActive = activeSection === 'journal' && activeJournalTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                aria-current={isActive ? 'page' : undefined}
                onClick={() => onSelectJournalSection(item.id)}
                className="bg-transparent border-0 p-0 text-xs whitespace-nowrap shrink-0 cursor-pointer hover:underline underline-offset-4 transition-opacity"
                style={{
                  color: 'var(--white)',
                  fontWeight: isActive ? 600 : 400,
                  opacity: isActive ? 1 : 0.78,
                  textDecoration: isActive ? 'underline' : undefined,
                  textUnderlineOffset: '5px',
                }}
              >
                {item.label}
              </button>
            );
          })}
          <span
            aria-hidden="true"
            className="h-3.5 w-px"
            style={{ background: 'var(--band-hairline)' }}
          />
          <button
            type="button"
            onClick={onSelectDiary}
            aria-current={activeSection === 'diary' ? 'page' : undefined}
            className="inline-flex items-center gap-1.5 bg-transparent border-0 p-0 text-xs whitespace-nowrap shrink-0 cursor-pointer hover:underline underline-offset-4 transition-opacity"
            style={{
              color: 'var(--white)',
              fontWeight: activeSection === 'diary' ? 600 : 500,
              opacity: activeSection === 'diary' ? 1 : 0.86,
              textDecoration: activeSection === 'diary' ? 'underline' : undefined,
              textUnderlineOffset: '5px',
            }}
          >
            <span>Diary</span>
            {unreadDiarySharedCount > 0 && (
              <span
                className="w-1.5 h-1.5 inline-block"
                style={{ background: 'var(--white)' }}
                aria-label={`${unreadDiarySharedCount} unread shared diary pages`}
              />
            )}
          </button>
        </nav>

        {/* Zone 3: Mobile Diary/Journal switch + Account action */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() =>
              activeSection === 'diary' ? onSelectJournalSection(activeJournalTab) : onSelectDiary()
            }
            className="md:hidden h-7 px-2.5 text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer border"
            style={{
              borderColor: 'var(--band-hairline)',
              background: activeSection === 'diary' ? 'var(--white)' : 'transparent',
              color: activeSection === 'diary' ? 'var(--band)' : 'var(--white)',
            }}
          >
            {activeSection === 'diary' ? '← Journal' : 'Diary'}
          </button>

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
