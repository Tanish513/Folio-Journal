import React from 'react';
import { getHogwartsMarginNote } from '../utils/hogwartsSpells';

/**
 * Four subtle engraved antique-brass corner brackets decorating each illuminated
 * Hogwarts parchment spread container. Pointer-events: none and aria-hidden.
 */
export const HogwartsCornerFiligree: React.FC = () => (
  <div className="hogwarts-corner-filigree" aria-hidden="true">
    <svg className="hogwarts-corner hogwarts-corner--tl" width="24" height="24" viewBox="0 0 24 24" fill="none">
      <path d="M2 22V5C2 3.3 3.3 2 5 2H22" stroke="currentColor" strokeWidth="1.25" />
      <path d="M5.5 14V6.5C5.5 5.95 5.95 5.5 6.5 5.5H14" stroke="currentColor" strokeWidth="0.85" opacity="0.72" />
      <circle cx="5.5" cy="5.5" r="1.4" fill="currentColor" />
    </svg>
    <svg className="hogwarts-corner hogwarts-corner--tr" width="24" height="24" viewBox="0 0 24 24" fill="none">
      <path d="M2 22V5C2 3.3 3.3 2 5 2H22" stroke="currentColor" strokeWidth="1.25" />
      <path d="M5.5 14V6.5C5.5 5.95 5.95 5.5 6.5 5.5H14" stroke="currentColor" strokeWidth="0.85" opacity="0.72" />
      <circle cx="5.5" cy="5.5" r="1.4" fill="currentColor" />
    </svg>
    <svg className="hogwarts-corner hogwarts-corner--bl" width="24" height="24" viewBox="0 0 24 24" fill="none">
      <path d="M2 22V5C2 3.3 3.3 2 5 2H22" stroke="currentColor" strokeWidth="1.25" />
      <path d="M5.5 14V6.5C5.5 5.95 5.95 5.5 6.5 5.5H14" stroke="currentColor" strokeWidth="0.85" opacity="0.72" />
      <circle cx="5.5" cy="5.5" r="1.4" fill="currentColor" />
    </svg>
    <svg className="hogwarts-corner hogwarts-corner--br" width="24" height="24" viewBox="0 0 24 24" fill="none">
      <path d="M2 22V5C2 3.3 3.3 2 5 2H22" stroke="currentColor" strokeWidth="1.25" />
      <path d="M5.5 14V6.5C5.5 5.95 5.95 5.5 6.5 5.5H14" stroke="currentColor" strokeWidth="0.85" opacity="0.72" />
      <circle cx="5.5" cy="5.5" r="1.4" fill="currentColor" />
    </svg>
  </div>
);

interface HogwartsTodayMarginaliaProps {
  selectedDate: string;
  noteOffset: number;
  houseName: string;
  onCycleNote: () => void;
}

/**
 * Hand-drawn sepia-ink marginalia, Half-Blood Prince style margin graffiti,
 * Platform 9¾ stamp, Golden Snitch sketch, Deathly Hallows glyph, round spectacles,
 * and Marauder's Map footsteps rendered along Today's Hogwarts parchment spread.
 */
export const HogwartsTodayMarginalia: React.FC<HogwartsTodayMarginaliaProps> = ({
  selectedDate,
  noteOffset,
  houseName,
  onCycleNote,
}) => {
  const note = getHogwartsMarginNote(selectedDate, noteOffset);

  return (
    <div
      className="hogwarts-marginalia-strip mt-6 pt-4 border-t flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4"
      style={{ borderColor: 'color-mix(in srgb, var(--house-metal) 45%, var(--rule))' }}
    >
      {/* Left: Handwritten Half-Blood Prince style textbook margin note (clickable to cycle) */}
      <div className="flex items-start gap-3 max-w-2xl">
        {/* Hand-drawn Deathly Hallows + Spectacles + Lightning Bolt ink sketch */}
        <svg
          width="46"
          height="32"
          viewBox="0 0 46 32"
          fill="none"
          aria-hidden="true"
          className="shrink-0 mt-0.5 hogwarts-ink-doodle"
        >
          {/* Deathly Hallows glyph */}
          <path d="M12 4L21 20H3L12 4Z" stroke="currentColor" strokeWidth="1.25" strokeLinejoin="round" />
          <circle cx="12" cy="14.6" r="4.9" stroke="currentColor" strokeWidth="1.15" />
          <path d="M12 4.5V20" stroke="currentColor" strokeWidth="1.15" />
          {/* Tiny lightning bolt & round spectacles doodle */}
          <path d="M31.5 3.5L28.8 8.4H31.8L29.6 12.6" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" />
          <circle cx="28.5" cy="19.5" r="4" stroke="currentColor" strokeWidth="1.15" />
          <circle cx="38.5" cy="19.5" r="4" stroke="currentColor" strokeWidth="1.15" />
          <path d="M32.5 19.5C33.1 18.6 33.9 18.6 34.5 19.5" stroke="currentColor" strokeWidth="1.15" />
        </svg>

        <div className="min-w-0">
          <p
            className="font-display italic text-xs sm:text-[13px] leading-relaxed m-0"
            style={{ color: 'var(--ink-2)' }}
          >
            {note.inscription}
          </p>
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 mt-1 text-[11px]" style={{ color: 'var(--ink-3)' }}>
            <span>{note.attribution}</span>
            <span aria-hidden="true">·</span>
            <button
              type="button"
              onClick={onCycleNote}
              className="bg-transparent border-0 p-0 text-[11px] underline underline-offset-4 cursor-pointer"
              style={{ color: 'var(--violet-ink)' }}
            >
              Another margin note
            </button>
          </div>
        </div>
      </div>

      {/* Right: Platform 9¾ stamp + Golden Snitch doodle + Marauder's Map footsteps */}
      <div className="flex flex-wrap items-center gap-4 shrink-0">
        {/* Marauder's Map tiny ink footsteps */}
        <svg
          width="74"
          height="22"
          viewBox="0 0 74 22"
          fill="currentColor"
          aria-hidden="true"
          className="hogwarts-ink-doodle hogwarts-footsteps"
        >
          <g opacity="0.45" transform="translate(4,12) rotate(-14)">
            <ellipse cx="0" cy="0" rx="3.4" ry="1.8" />
            <ellipse cx="4.8" cy="0.3" rx="1.6" ry="1.3" />
          </g>
          <g opacity="0.58" transform="translate(20,6) rotate(-8)">
            <ellipse cx="0" cy="0" rx="3.4" ry="1.8" />
            <ellipse cx="4.8" cy="0.3" rx="1.6" ry="1.3" />
          </g>
          <g opacity="0.72" transform="translate(36,13) rotate(-6)">
            <ellipse cx="0" cy="0" rx="3.4" ry="1.8" />
            <ellipse cx="4.8" cy="0.3" rx="1.6" ry="1.3" />
          </g>
          <g opacity="0.88" transform="translate(53,7) rotate(-10)">
            <ellipse cx="0" cy="0" rx="3.4" ry="1.8" />
            <ellipse cx="4.8" cy="0.3" rx="1.6" ry="1.3" />
          </g>
        </svg>

        {/* Golden Snitch winged doodle */}
        <svg
          width="54"
          height="24"
          viewBox="0 0 54 24"
          fill="none"
          aria-hidden="true"
          className="hogwarts-ink-doodle"
        >
          <path d="M21 12C15 6 8 4 2 6C6 9 10 10 16 11.5" stroke="currentColor" strokeWidth="1.1" strokeLinecap="round" />
          <path d="M19.5 13.5C13.5 12 9 12.5 5 15C10 15.5 14.5 15 19.5 14" stroke="currentColor" strokeWidth="0.95" strokeLinecap="round" />
          <path d="M33 12C39 6 46 4 52 6C48 9 44 10 38 11.5" stroke="currentColor" strokeWidth="1.1" strokeLinecap="round" />
          <path d="M34.5 13.5C40.5 12 45 12.5 49 15C44 15.5 39.5 15 34.5 14" stroke="currentColor" strokeWidth="0.95" strokeLinecap="round" />
          <circle cx="27" cy="13" r="4.6" stroke="currentColor" strokeWidth="1.3" />
          <path d="M23.5 11.5C26 12.6 28 12.6 30.5 11.5" stroke="currentColor" strokeWidth="0.9" />
          <path d="M24 15C26.2 14 27.8 14 30 15" stroke="currentColor" strokeWidth="0.9" />
        </svg>

        {/* Platform 9¾ Archival Stamp */}
        <div
          className="hogwarts-parchment-stamp"
          aria-label={`Hogwarts Express Platform 9 and three quarters · ${houseName} Ledger`}
        >
          <span className="font-mono-tabular text-[11px] font-semibold tracking-wider">9¾</span>
          <span className="text-[10px] leading-none opacity-80">{houseName}</span>
        </div>
      </div>
    </div>
  );
};

interface HogwartsSpreadFootnoteProps {
  variant: 'calendar' | 'trends' | 'archive';
}

/**
 * Tailored hand-drawn ink marginalia & Harry Potter lore sketches decorating
 * the Calendar (Time-Turner), Trends (Astronomy Astrolabe), and Archive (Restricted Section) spreads.
 */
export const HogwartsSpreadFootnote: React.FC<HogwartsSpreadFootnoteProps> = ({ variant }) => {
  if (variant === 'calendar') {
    return (
      <div
        className="hogwarts-marginalia-strip mt-6 pt-3.5 border-t flex flex-wrap items-center justify-between gap-3"
        style={{ borderColor: 'color-mix(in srgb, var(--house-metal) 40%, var(--rule))' }}
      >
        <div className="flex items-center gap-3">
          {/* Time-Turner nested rings & hourglass sketch */}
          <svg width="34" height="34" viewBox="0 0 34 34" fill="none" aria-hidden="true" className="shrink-0 hogwarts-ink-doodle">
            <circle cx="17" cy="17" r="14" stroke="currentColor" strokeWidth="1.15" />
            <circle cx="17" cy="17" r="10.2" stroke="currentColor" strokeWidth="0.9" strokeDasharray="2 2" />
            <path d="M13.5 11H20.5L17 17L20.5 23H13.5L17 17L13.5 11Z" stroke="currentColor" strokeWidth="1.15" strokeLinejoin="round" />
            <path d="M3 17H6.8M27.2 17H31" stroke="currentColor" strokeWidth="1.1" />
          </svg>
          <p className="font-display italic text-xs m-0" style={{ color: 'var(--ink-2)' }}>
            “Three turns should do it.” — Time-Turner Chronology Margin · 84 Days of Hogwarts Term
          </p>
        </div>
        <span className="font-mono-tabular text-[11px]" style={{ color: 'var(--ink-3)' }}>
          Folio II · Dept. of Mysteries Time Room
        </span>
      </div>
    );
  }

  if (variant === 'trends') {
    return (
      <div
        className="hogwarts-marginalia-strip mt-6 pt-3.5 border-t flex flex-wrap items-center justify-between gap-3"
        style={{ borderColor: 'color-mix(in srgb, var(--house-metal) 40%, var(--rule))' }}
      >
        <div className="flex items-center gap-3">
          {/* Astronomy Tower Star Chart & Astrolabe sketch */}
          <svg width="36" height="34" viewBox="0 0 36 34" fill="none" aria-hidden="true" className="shrink-0 hogwarts-ink-doodle">
            <circle cx="18" cy="17" r="12.5" stroke="currentColor" strokeWidth="1.1" />
            <ellipse cx="18" cy="17" rx="15.5" ry="5.5" transform="rotate(-24 18 17)" stroke="currentColor" strokeWidth="0.95" />
            <path d="M18 3V31M5 17H31" stroke="currentColor" strokeWidth="0.75" opacity="0.55" />
            <path d="M27.5 6.5L28.1 8.1L29.7 8.7L28.1 9.3L27.5 10.9L26.9 9.3L25.3 8.7L26.9 8.1Z" fill="currentColor" />
            <circle cx="12" cy="12" r="1.3" fill="currentColor" />
            <circle cx="22.5" cy="22" r="1.2" fill="currentColor" />
          </svg>
          <p className="font-display italic text-xs m-0" style={{ color: 'var(--ink-2)' }}>
            Astronomy Tower Celestial Chart · Track sleep tides, energy orbits, and daily constellations.
          </p>
        </div>
        <span className="font-mono-tabular text-[11px]" style={{ color: 'var(--ink-3)' }}>
          Folio III · O.W.L. Astronomy &amp; Arithmancy
        </span>
      </div>
    );
  }

  return (
    <div
      className="hogwarts-marginalia-strip mt-6 pt-3.5 border-t flex flex-wrap items-center justify-between gap-3"
      style={{ borderColor: 'color-mix(in srgb, var(--house-metal) 40%, var(--rule))' }}
    >
      <div className="flex items-center gap-3">
        {/* Owl Post Feather Quill & Sealed Envelope sketch */}
        <svg width="38" height="32" viewBox="0 0 38 32" fill="none" aria-hidden="true" className="shrink-0 hogwarts-ink-doodle">
          <rect x="3" y="10" width="21" height="15" rx="1.2" stroke="currentColor" strokeWidth="1.15" />
          <path d="M3.5 10.8L13.5 18.2L23.5 10.8" stroke="currentColor" strokeWidth="1.05" />
          <circle cx="13.5" cy="18.2" r="2.2" fill="currentColor" opacity="0.78" />
          <path d="M26 26C28 19 31 11 35 5C30 7.5 27 12 26 17.5" stroke="currentColor" strokeWidth="1.15" strokeLinecap="round" />
          <path d="M26 26L23.5 28" stroke="currentColor" strokeWidth="1.1" strokeLinecap="round" />
        </svg>
        <p className="font-display italic text-xs m-0" style={{ color: 'var(--ink-2)' }}>
          Restricted Section · Signed pass from Madam Pince on file · All memories preserved in ink.
        </p>
      </div>
      <div className="hogwarts-parchment-stamp" aria-hidden="true">
        <span className="text-[10px] font-semibold tracking-wider">RESTRICTED</span>
        <span className="text-[9px] opacity-80">SECTION</span>
      </div>
    </div>
  );
};
