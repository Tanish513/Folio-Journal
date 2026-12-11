import React, { useEffect, useRef, useState } from 'react';
import { ArrowRight, BookOpen, Lock, X } from 'lucide-react';

export type GuideSectionTarget = 'today' | 'calendar' | 'trends' | 'archive' | 'diary';

interface SiteGuideModalProps {
  open: boolean;
  introDismissed: boolean;
  epigraphCollapsed: boolean;
  onClose: () => void;
  onJumpToSection: (sectionId: GuideSectionTarget) => void;
  onToggleIntroBanner: (dismissed: boolean) => void;
  onToggleEpigraph: (collapsed: boolean) => void;
}

type GuideTab = 'all' | 'workflow' | 'analytics' | 'diary';

export const SiteGuideModal: React.FC<SiteGuideModalProps> = ({
  open,
  introDismissed,
  epigraphCollapsed,
  onClose,
  onJumpToSection,
  onToggleIntroBanner,
  onToggleEpigraph,
}) => {
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const [activeTab, setActiveTab] = useState<GuideTab>('all');

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  const handleJump = (target: GuideSectionTarget) => {
    onClose();
    onJumpToSection(target);
  };

  const showWorkflow = activeTab === 'all' || activeTab === 'workflow';
  const showAnalytics = activeTab === 'all' || activeTab === 'analytics';
  const showDiary = activeTab === 'all' || activeTab === 'diary';

  return (
    <dialog
      ref={dialogRef}
      className="folio-dialog"
      style={{ maxWidth: '700px' }}
      aria-labelledby="site-guide-title"
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        if (e.target === dialogRef.current) onClose();
      }}
    >
      <div className="flex flex-col max-h-[calc(100dvh-48px)]">
        {/* Band Header */}
        <div
          className="h-11 px-5 flex items-center justify-between shrink-0"
          style={{ background: 'var(--band)', color: 'var(--white)' }}
        >
          <div className="flex items-center gap-2">
            <BookOpen className="w-3.5 h-3.5" aria-hidden="true" />
            <h2 id="site-guide-title" className="text-xs font-semibold tracking-wide">
              Reader’s Guide to Folio
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="h-7 px-2.5 text-xs font-medium border inline-flex items-center gap-1.5 cursor-pointer"
            style={{
              borderColor: 'var(--band-hairline)',
              background: 'transparent',
              color: 'var(--white)',
            }}
          >
            <span>Close</span>
            <X className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>

        {/* Chapter Switcher Toolbar */}
        <div
          className="px-4 sm:px-6 py-3.5 border-b flex flex-wrap items-center justify-between gap-3 shrink-0"
          style={{ borderColor: 'var(--rule)', background: 'var(--paper-subtle)' }}
        >
          <p className="text-xs m-0" style={{ color: 'var(--ink-2)' }}>
            How the Daily Journal, live charts, and encrypted Diary fit together.
          </p>
          <div
            className="folio-seg-group !flex-nowrap w-full sm:w-auto overflow-x-auto"
            role="group"
            aria-label="Guide chapter filter"
          >
            <button
              type="button"
              className="folio-seg-btn !min-h-[30px] !px-2 sm:!px-2.5 text-xs whitespace-nowrap flex-1 sm:flex-initial"
              aria-pressed={activeTab === 'all'}
              onClick={() => setActiveTab('all')}
            >
              All
            </button>
            <button
              type="button"
              className="folio-seg-btn !min-h-[30px] !px-2 sm:!px-2.5 text-xs whitespace-nowrap flex-1 sm:flex-initial"
              aria-pressed={activeTab === 'workflow'}
              onClick={() => setActiveTab('workflow')}
            >
              <span className="sm:hidden">01 Journal</span>
              <span className="hidden sm:inline">01 Daily Journal</span>
            </button>
            <button
              type="button"
              className="folio-seg-btn !min-h-[30px] !px-2 sm:!px-2.5 text-xs whitespace-nowrap flex-1 sm:flex-initial"
              aria-pressed={activeTab === 'analytics'}
              onClick={() => setActiveTab('analytics')}
            >
              <span className="sm:hidden">02 Charts</span>
              <span className="hidden sm:inline">02 Charts &amp; Archive</span>
            </button>
            <button
              type="button"
              className="folio-seg-btn !min-h-[30px] !px-2 sm:!px-2.5 text-xs whitespace-nowrap flex-1 sm:flex-initial"
              aria-pressed={activeTab === 'diary'}
              onClick={() => setActiveTab('diary')}
            >
              <span className="sm:hidden">03 Diary</span>
              <span className="hidden sm:inline">03 Encrypted Diary</span>
            </button>
          </div>
        </div>

        {/* Scrollable Editorial Body */}
        <div className="p-4 sm:p-6 overflow-y-auto flex flex-col gap-7">
          {/* Chapter 01: Daily Journal Workflow */}
          {showWorkflow && (
            <section aria-labelledby="guide-ch1-heading" className="flex flex-col gap-4">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <div>
                  <p className="font-mono-tabular text-xs mb-1" style={{ color: 'var(--violet-ink)' }}>
                    01 — Daily Journal &amp; check-in
                  </p>
                  <h3 id="guide-ch1-heading" className="font-display text-2xl leading-tight">
                    Your daily two-page spread
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => handleJump('today')}
                  className="inline-flex items-center gap-1 text-xs font-medium underline underline-offset-4 bg-transparent border-0 p-0 cursor-pointer"
                  style={{ color: 'var(--ink)' }}
                >
                  <span>Go to Today’s page</span>
                  <ArrowRight className="w-3 h-3" aria-hidden="true" />
                </button>
              </div>

              <p className="text-sm leading-relaxed" style={{ color: 'var(--ink-2)' }}>
                Each calendar date receives one structured spread. Capture a brief headline and
                reflection on the left, log your mood, energy, sleep, and habits on the right, and
                press <strong>Save entry</strong>—every metric and chart updates at once.
              </p>

              <div
                className="grid grid-cols-1 sm:grid-cols-2 border-t border-l"
                style={{ borderColor: 'var(--rule)' }}
              >
                <div
                  className="p-4 border-r border-b flex flex-col gap-1.5"
                  style={{ borderColor: 'var(--rule)', background: 'var(--paper-raised)' }}
                >
                  <span className="font-mono-tabular text-xs" style={{ color: 'var(--ink-3)' }}>
                    Left page · Reflection
                  </span>
                  <p className="text-sm font-medium" style={{ color: 'var(--ink)' }}>
                    Headline, highlight, tags &amp; milestones
                  </p>
                  <p className="text-xs leading-relaxed" style={{ color: 'var(--ink-2)' }}>
                    Move across dates with the calendar selector, expand the daily epigraph for a
                    prompt, add topic tags, or tick <strong>Mark as timeline milestone</strong> to
                    pin turning points along your mood curve and in the Archive.
                  </p>
                </div>

                <div
                  className="p-4 border-r border-b flex flex-col gap-1.5"
                  style={{ borderColor: 'var(--rule)', background: 'var(--paper-raised)' }}
                >
                  <span className="font-mono-tabular text-xs" style={{ color: 'var(--ink-3)' }}>
                    Right page · Check-In
                  </span>
                  <p className="text-sm font-medium" style={{ color: 'var(--ink)' }}>
                    Mood, energy, sleep &amp; daily habits
                  </p>
                  <p className="text-xs leading-relaxed" style={{ color: 'var(--ink-2)' }}>
                    Rate mood and energy from <span className="font-mono-tabular">1–5</span>, log
                    sleep in half-hour increments, and check off daily routines. Customize your
                    habit roster inline or inside <strong>Themes &amp; habits</strong>.
                  </p>
                </div>
              </div>

              <div
                className="p-4 border flex flex-col gap-1"
                style={{ borderColor: 'var(--rule)', background: 'var(--paper-subtle)' }}
              >
                <span className="text-xs font-medium" style={{ color: 'var(--ink)' }}>
                  How your writing streak stays fair
                </span>
                <p className="text-xs leading-relaxed" style={{ color: 'var(--ink-2)' }}>
                  Your streak counts consecutive calendar days with a saved Journal page. If you
                  logged yesterday and haven’t written today yet, a <strong>yesterday grace
                  window</strong> holds your streak steady until you check in tonight.
                </p>
              </div>
            </section>
          )}

          {/* Chapter 02: Calendar, Trends & Archive Reading Room */}
          {showAnalytics && (
            <section
              aria-labelledby="guide-ch2-heading"
              className={`flex flex-col gap-4 ${showWorkflow ? 'pt-6 border-t' : ''}`}
              style={{ borderColor: 'var(--rule)' }}
            >
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <div>
                  <p className="font-mono-tabular text-xs mb-1" style={{ color: 'var(--violet-ink)' }}>
                    02 — Calendar, trends &amp; reading archive
                  </p>
                  <h3 id="guide-ch2-heading" className="font-display text-2xl leading-tight">
                    Reading your patterns &amp; past pages
                  </h3>
                </div>
                <div className="flex items-center gap-4">
                  <button
                    type="button"
                    onClick={() => handleJump('calendar')}
                    className="inline-flex items-center gap-1 text-xs font-medium underline underline-offset-4 bg-transparent border-0 p-0 cursor-pointer"
                    style={{ color: 'var(--ink)' }}
                  >
                    <span>Calendar</span>
                    <ArrowRight className="w-3 h-3" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleJump('trends')}
                    className="inline-flex items-center gap-1 text-xs font-medium underline underline-offset-4 bg-transparent border-0 p-0 cursor-pointer"
                    style={{ color: 'var(--ink)' }}
                  >
                    <span>Trends</span>
                    <ArrowRight className="w-3 h-3" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleJump('archive')}
                    className="inline-flex items-center gap-1 text-xs font-medium underline underline-offset-4 bg-transparent border-0 p-0 cursor-pointer"
                    style={{ color: 'var(--ink)' }}
                  >
                    <span>Archive</span>
                    <ArrowRight className="w-3 h-3" aria-hidden="true" />
                  </button>
                </div>
              </div>

              <div className="flex flex-col border-t" style={{ borderColor: 'var(--rule)' }}>
                <div className="py-4 border-b flex flex-col gap-1.5" style={{ borderColor: 'var(--rule)' }}>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-sm font-medium" style={{ color: 'var(--ink)' }}>
                      84-day unit calendar &amp; habit ledger
                    </span>
                    <div className="flex items-center gap-1.5" aria-hidden="true">
                      <span className="w-2.5 h-2.5 inline-block" style={{ background: 'var(--neutral-data)' }} />
                      <span className="w-2.5 h-2.5 inline-block" style={{ background: 'var(--vermilion)' }} />
                      <span className="w-2.5 h-2.5 inline-block" style={{ background: 'var(--violet-300)' }} />
                      <span className="w-2.5 h-2.5 inline-block" style={{ background: 'var(--violet-500)' }} />
                      <span className="w-2.5 h-2.5 inline-block" style={{ background: 'var(--violet-600)' }} />
                    </div>
                  </div>
                  <p className="text-xs leading-relaxed" style={{ color: 'var(--ink-2)' }}>
                    Every square represents one of the past twelve weeks. Switch between{' '}
                    <strong>By mood</strong> and <strong>By habits</strong>, or click any square to
                    revisit that day.
                  </p>
                </div>

                <div className="py-4 border-b flex flex-col gap-1.5" style={{ borderColor: 'var(--rule)' }}>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-sm font-medium" style={{ color: 'var(--ink)' }}>
                      Mood trajectory, sleep scatter &amp; streak emblems
                    </span>
                    <span className="font-mono-tabular text-[11px]" style={{ color: 'var(--violet-ink)' }}>
                      Slope · R²
                    </span>
                  </div>
                  <p className="text-xs leading-relaxed" style={{ color: 'var(--ink-2)' }}>
                    Follow mood alongside energy, inspect how sleep or daily habits correlate with
                    your mood via live OLS regression (<span className="font-mono-tabular">Slope</span>{' '}
                    and <span className="font-mono-tabular">R²</span>), and earn print-inspired
                    emblems as your writing streak grows.
                  </p>
                </div>

                <div className="py-4 flex flex-col gap-1.5">
                  <span className="text-sm font-medium" style={{ color: 'var(--ink)' }}>
                    Archive reading room, milestones &amp; topic tags
                  </span>
                  <p className="text-xs leading-relaxed" style={{ color: 'var(--ink-2)' }}>
                    Filter past pages by keyword, mood, <strong>Milestones</strong>, or any{' '}
                    <span className="font-mono-tabular">#tag</span>. Click any entry headline to
                    open the print-styled <strong>Reader’s Edition</strong>—then step through pages
                    calmly or jump to Today’s spread to revise.
                  </p>
                </div>
              </div>
            </section>
          )}

          {/* Chapter 03: The Separate Encrypted Diary */}
          {showDiary && (
            <section
              aria-labelledby="guide-ch3-heading"
              className={`flex flex-col gap-4 ${showWorkflow || showAnalytics ? 'pt-6 border-t' : ''}`}
              style={{ borderColor: 'var(--rule)' }}
            >
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <div>
                  <p className="font-mono-tabular text-xs mb-1" style={{ color: 'var(--violet-ink)' }}>
                    03 — The Encrypted Diary
                  </p>
                  <h3 id="guide-ch3-heading" className="font-display text-2xl leading-tight">
                    Long-form private pages &amp; circle letters
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => handleJump('diary')}
                  className="inline-flex items-center gap-1 text-xs font-medium underline underline-offset-4 bg-transparent border-0 p-0 cursor-pointer"
                  style={{ color: 'var(--ink)' }}
                >
                  <span>Open the Diary</span>
                  <ArrowRight className="w-3 h-3" aria-hidden="true" />
                </button>
              </div>

              <p className="text-sm leading-relaxed" style={{ color: 'var(--ink-2)' }}>
                <strong>The Diary</strong> is a completely separate workspace from your Daily
                Journal—built for unhurried essays, photos, voice notes, and ink sketches whenever
                inspiration strikes. Diary entries never flow into your Journal analytics and never
                touch any AI service.
              </p>

              <div
                className="grid grid-cols-1 sm:grid-cols-2 border-t border-l"
                style={{ borderColor: 'var(--rule)' }}
              >
                <div
                  className="p-4 border-r border-b flex flex-col gap-1.5"
                  style={{ borderColor: 'var(--rule)', background: 'var(--paper-raised)' }}
                >
                  <span className="font-mono-tabular text-xs inline-flex items-center gap-1.5" style={{ color: 'var(--ink-3)' }}>
                    <Lock className="w-3 h-3" aria-hidden="true" />
                    End-to-end encrypted · Zero AI
                  </span>
                  <p className="text-sm font-medium" style={{ color: 'var(--ink)' }}>
                    Separate passphrase &amp; recovery key
                  </p>
                  <p className="text-xs leading-relaxed" style={{ color: 'var(--ink-2)' }}>
                    Every page is encrypted in your browser with its own AES-256-GCM key before
                    storage. Locking the Diary clears decrypted pages and keys from memory.
                  </p>
                </div>

                <div
                  className="p-4 border-r border-b flex flex-col gap-1.5"
                  style={{ borderColor: 'var(--rule)', background: 'var(--paper-raised)' }}
                >
                  <span className="font-mono-tabular text-xs" style={{ color: 'var(--ink-3)' }}>
                    Private by default · Optional circle
                  </span>
                  <p className="text-sm font-medium" style={{ color: 'var(--ink)' }}>
                    Whole pages or selected blocks
                  </p>
                  <p className="text-xs leading-relaxed" style={{ color: 'var(--ink-2)' }}>
                    Keep pages <strong>Only me</strong>, or share a whole page—or just selected
                    paragraphs and photos—with trusted friends via invite code. Export everything
                    decrypted as ZIP or printable PDF anytime.
                  </p>
                </div>
              </div>
            </section>
          )}
        </div>

        {/* Footer Utility Bar */}
        <div
          className="px-4 sm:px-6 py-3.5 border-t flex flex-wrap items-center justify-between gap-3 shrink-0 text-xs"
          style={{ borderColor: 'var(--rule)', background: 'var(--paper-raised)', color: 'var(--ink-3)' }}
        >
          <span>Starter sample days preview the charts—clear them anytime in Archive.</span>
          <div className="flex flex-wrap items-center gap-4">
            <button
              type="button"
              onClick={() => onToggleEpigraph(!epigraphCollapsed)}
              className="underline underline-offset-4 bg-transparent border-0 p-0 cursor-pointer whitespace-nowrap"
              style={{ color: 'var(--ink-2)' }}
            >
              {epigraphCollapsed ? 'Expand daily epigraph' : 'Collapse daily epigraph'}
            </button>
            <button
              type="button"
              onClick={() => onToggleIntroBanner(!introDismissed)}
              className="underline underline-offset-4 bg-transparent border-0 p-0 cursor-pointer whitespace-nowrap"
              style={{ color: 'var(--violet-ink)' }}
            >
              {introDismissed ? 'Show edition note' : 'Hide edition note'}
            </button>
          </div>
        </div>
      </div>
    </dialog>
  );
};
