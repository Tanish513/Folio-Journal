import React, { useEffect, useRef, useState } from 'react';
import { ArrowRight, BookOpen, X } from 'lucide-react';

export type GuideSectionTarget = 'today' | 'calendar' | 'trends' | 'archive';

interface SiteGuideModalProps {
  open: boolean;
  introDismissed: boolean;
  onClose: () => void;
  onJumpToSection: (sectionId: GuideSectionTarget) => void;
  onToggleIntroBanner: (dismissed: boolean) => void;
}

type GuideTab = 'all' | 'workflow' | 'analytics';

export const SiteGuideModal: React.FC<SiteGuideModalProps> = ({
  open,
  introDismissed,
  onClose,
  onJumpToSection,
  onToggleIntroBanner,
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

  return (
    <dialog
      ref={dialogRef}
      className="folio-dialog"
      style={{ maxWidth: '680px' }}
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
              How Folio Journal works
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
            Two-minute overview of your daily notebook and live charts.
          </p>
          <div
            className="folio-seg-group !flex-nowrap w-full sm:w-auto"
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
              <span className="sm:hidden">01 Workflow</span>
              <span className="hidden sm:inline">01 Daily workflow</span>
            </button>
            <button
              type="button"
              className="folio-seg-btn !min-h-[30px] !px-2 sm:!px-2.5 text-xs whitespace-nowrap flex-1 sm:flex-initial"
              aria-pressed={activeTab === 'analytics'}
              onClick={() => setActiveTab('analytics')}
            >
              <span className="sm:hidden">02 Charts</span>
              <span className="hidden sm:inline">02 Calendar &amp; charts</span>
            </button>
          </div>
        </div>

        {/* Scrollable Editorial Body */}
        <div className="p-4 sm:p-6 overflow-y-auto flex flex-col gap-7">
          {/* Chapter 01: Daily Writing, Check-In & Streak Workflow */}
          {showWorkflow && (
            <section aria-labelledby="guide-ch1-heading" className="flex flex-col gap-4">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <div>
                  <p className="font-mono-tabular text-xs mb-1" style={{ color: 'var(--violet-ink)' }}>
                    01 — Writing, check-in &amp; streaks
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
                Each calendar date gets one dedicated editorial spread. Write on the left, check in on the right, and hit <strong>Save entry</strong>—every counter and chart across the page updates immediately.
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
                    Freeform diary, prompts &amp; milestones
                  </p>
                  <p className="text-xs leading-relaxed" style={{ color: 'var(--ink-2)' }}>
                    Use the date picker to log today or revisit any earlier day. Add a headline, reflection, one-line highlight, and topic tags—or tick <strong>Mark as timeline milestone</strong> to pin meaningful days beneath your mood curve.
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
                    Rate mood and energy from <span className="font-mono-tabular">1–5</span>, log sleep in half-hour steps, and check off completed habits. You can add or remove habits right from Today’s checklist or in <strong>Themes &amp; habits</strong>.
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
                  Your streak counts consecutive calendar days with a saved entry. If you logged yesterday and haven’t written today’s page yet, a <strong>yesterday grace window</strong> keeps your streak alive until you finish checking in tonight.
                </p>
              </div>
            </section>
          )}

          {/* Chapter 02: Calendar, Trends & Sleep Correlation */}
          {showAnalytics && (
            <section
              aria-labelledby="guide-ch2-heading"
              className={`flex flex-col gap-4 ${showWorkflow ? 'pt-6 border-t' : ''}`}
              style={{ borderColor: 'var(--rule)' }}
            >
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <div>
                  <p className="font-mono-tabular text-xs mb-1" style={{ color: 'var(--violet-ink)' }}>
                    02 — Calendar, trends &amp; correlations
                  </p>
                  <h3 id="guide-ch2-heading" className="font-display text-2xl leading-tight">
                    Reading your live charts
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
                </div>
              </div>

              <div className="flex flex-col border-t" style={{ borderColor: 'var(--rule)' }}>
                {/* Item 1: 84-Day Calendar */}
                <div className="py-4 border-b flex flex-col gap-1.5" style={{ borderColor: 'var(--rule)' }}>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-sm font-medium" style={{ color: 'var(--ink)' }}>
                      84-day unit calendar &amp; habit table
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
                    Every square equals one of the last twelve weeks. Toggle between <strong>By mood</strong> and <strong>By habits</strong> to scan colour intensity, hover to preview a date, or click any square to open that day straight in the editor.
                  </p>
                </div>

                {/* Item 2: Mood & Energy Trajectory */}
                <div className="py-4 border-b flex flex-col gap-1.5" style={{ borderColor: 'var(--rule)' }}>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-sm font-medium" style={{ color: 'var(--ink)' }}>
                      Mood &amp; energy trajectory + milestones
                    </span>
                    <div className="flex items-center gap-3 text-[11px] font-mono-tabular" style={{ color: 'var(--ink-3)' }} aria-hidden="true">
                      <span className="inline-flex items-center gap-1">
                        <span className="w-3.5 h-0.5 inline-block" style={{ background: 'var(--violet)' }} />
                        Mood
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <span className="w-3.5 h-0.5 inline-block border-t-2 border-dashed" style={{ borderColor: 'var(--vermilion)' }} />
                        Energy
                      </span>
                    </div>
                  </div>
                  <p className="text-xs leading-relaxed" style={{ color: 'var(--ink-2)' }}>
                    Tracks your latest logged days across both ratings at once. Click any date button along the <strong>Milestones &amp; highlights</strong> rail beneath the chart to read what stood out on that day, or jump straight into editing it.
                  </p>
                </div>

                {/* Item 3: Rotated-Numeral Mood Distribution */}
                <div className="py-4 border-b flex flex-col gap-1.5" style={{ borderColor: 'var(--rule)' }}>
                  <span className="text-sm font-medium" style={{ color: 'var(--ink)' }}>
                    Mood distribution bars
                  </span>
                  <p className="text-xs leading-relaxed" style={{ color: 'var(--ink-2)' }}>
                    Groups your logged days into <strong>Good &amp; Radiant</strong> (<span className="font-mono-tabular">4–5</span>), <strong>Steady</strong> (<span className="font-mono-tabular">3</span>), and <strong>Low &amp; Worn</strong> (<span className="font-mono-tabular">1–2</span>). Switch between <strong>7 days</strong>, <strong>30 days</strong>, and <strong>All time</strong> to compare recent weeks against your long-run baseline.
                  </p>
                </div>

                {/* Item 4: Sleep / Habits vs. Mood OLS Scatter */}
                <div className="py-4 flex flex-col gap-1.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-sm font-medium" style={{ color: 'var(--ink)' }}>
                      Sleep &amp; habits vs. mood scatter (OLS trend)
                    </span>
                    <span className="font-mono-tabular text-[11px]" style={{ color: 'var(--violet-ink)' }}>
                      Slope · R²
                    </span>
                  </div>
                  <p className="text-xs leading-relaxed" style={{ color: 'var(--ink-2)' }}>
                    Plots every logged day as a point—switch the horizontal axis between <strong>Sleep hours</strong> and <strong>Habits done</strong>. The dashed amber line calculates a live ordinary least-squares (OLS) trend:
                  </p>
                  <ul className="m-0 pl-4 text-xs leading-relaxed flex flex-col gap-1" style={{ color: 'var(--ink-2)' }}>
                    <li>
                      <strong>OLS Slope</strong>: Average mood shift for each additional hour of sleep (or extra habit completed). For example, <span className="font-mono-tabular">+0.50</span> means two extra hours of sleep typically coincide with one full mood point higher.
                    </li>
                    <li>
                      <strong>Goodness of fit (R²)</strong>: Runs from <span className="font-mono-tabular">0.00</span> (no clear linear link) to <span className="font-mono-tabular">1.00</span> (tightly aligned along the trend line).
                    </li>
                  </ul>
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
          <span>Sample days are preloaded to preview the charts—edit or clear them anytime in Archive.</span>
          <button
            type="button"
            onClick={() => onToggleIntroBanner(!introDismissed)}
            className="underline underline-offset-4 bg-transparent border-0 p-0 cursor-pointer whitespace-nowrap"
            style={{ color: 'var(--violet-ink)' }}
          >
            {introDismissed ? 'Show intro banner' : 'Hide intro banner'}
          </button>
        </div>
      </div>
    </dialog>
  );
};
