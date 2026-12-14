import React, { useState } from 'react';
import { Stamp } from 'lucide-react';
import type { HogwartsHouse } from '../types/journal';
import { getHouseWaxColors, type WaxSealRecord } from '../utils/hogwartsExtras';
import { getHogwartsHouseDef } from '../utils/hogwarts';

interface WaxSealEmblemSvgProps {
  house: HogwartsHouse;
  size?: 'sm' | 'md' | 'lg';
  animated?: boolean;
  className?: string;
}

const SIZE_PX: Record<'sm' | 'md' | 'lg', number> = {
  sm: 18,
  md: 26,
  lg: 46,
};

/**
 * Reusable scalloped melted-wax Hogwarts House medallion SVG.
 * Renders cleanly at 18px (Calendar cells), 26px (Archive & readouts), and 46px (Today ritual stamp).
 */
export const WaxSealEmblemSvg: React.FC<WaxSealEmblemSvgProps> = ({
  house,
  size = 'md',
  animated = false,
  className = '',
}) => {
  const palette = getHouseWaxColors(house);
  const px = SIZE_PX[size];
  const gradId = `wax-grad-${house}-${size}`;

  return (
    <svg
      width={px}
      height={px}
      viewBox="0 0 48 48"
      fill="none"
      aria-hidden="true"
      className={`${animated ? 'hogwarts-wax-seal--stamped' : ''} ${className}`.trim()}
    >
      <defs>
        <radialGradient id={gradId} cx="35%" cy="30%" r="72%">
          <stop offset="0%" stopColor={palette.waxHighlight} />
          <stop offset="55%" stopColor={palette.waxMain} />
          <stop offset="100%" stopColor={palette.waxDeep} />
        </radialGradient>
      </defs>

      {/* Organic melted-wax scalloped outer perimeter */}
      <path
        d="M24 3 C27.8 2.8 30.8 5.2 34.4 6.2 C37.9 7.2 41.2 10.1 42.1 13.8 C43 17.4 45.2 20.5 44.8 24.3 C44.4 28 42.2 31.1 41.2 34.6 C40.1 38.2 36.8 40.9 33.2 42 C29.6 43.1 26.8 45.2 23 44.8 C19.3 44.4 16.4 42.2 12.8 41.1 C9.2 40 6.5 36.7 5.5 33.1 C4.5 29.5 2.7 26.4 3.2 22.6 C3.7 18.9 5.9 15.8 7 12.3 C8.1 8.8 11.4 6.3 15 5.2 C18.5 4.2 20.4 3.2 24 3 Z"
        fill={`url(#${gradId})`}
        stroke={palette.waxDeep}
        strokeWidth="1.2"
      />

      {/* Pressed inner wax rim */}
      <circle
        cx="24"
        cy="24"
        r="15.2"
        fill="none"
        stroke={palette.waxDeep}
        strokeWidth="1.6"
        opacity="0.58"
      />
      <circle
        cx="24"
        cy="24"
        r="13.6"
        fill="none"
        stroke={palette.crestMetal}
        strokeWidth="1.1"
        strokeDasharray={size === 'sm' ? undefined : '2.2 1.8'}
        opacity="0.72"
      />

      {/* Embossed House Crest Initial */}
      <text
        x="24"
        y="29.2"
        textAnchor="middle"
        fill={palette.crestMetal}
        fontSize="16"
        fontWeight="700"
        fontFamily="Cinzel, Georgia, serif"
      >
        {palette.initial}
      </text>
    </svg>
  );
};

interface HouseWaxSealControlProps {
  house: HogwartsHouse;
  seal: WaxSealRecord | null;
  onToggleSeal: () => void;
}

/**
 * Interactive Day-End Wax Seal ritual control rendered at the bottom of Today's Check-In Rail
 * when the Hogwarts Archive theme is active.
 */
export const HouseWaxSealControl: React.FC<HouseWaxSealControlProps> = ({
  house,
  seal,
  onToggleSeal,
}) => {
  const [justStamped, setJustStamped] = useState(false);
  const activeHouse = seal?.house ?? house;
  const houseDef = getHogwartsHouseDef(activeHouse);

  const handleClick = () => {
    if (!seal) {
      setJustStamped(true);
      window.setTimeout(() => setJustStamped(false), 650);
    }
    onToggleSeal();
  };

  return (
    <div
      className="pt-3 border-t border-[var(--rule)]"
      data-testid="house-wax-seal-control"
    >
      <div className="flex items-center justify-between gap-2 mb-2">
        <span className="text-[12px] font-medium text-[var(--ink-2)]">
          Day-end wax seal
        </span>
        <span className="font-mono text-[10px] text-[var(--ink-3)]">
          {seal ? '+10 pts earned' : '+10 House pts'}
        </span>
      </div>

      {seal ? (
        <div
          className="flex items-center justify-between gap-2.5 px-3 py-2 border"
          style={{
            background: 'var(--paper-subtle)',
            borderColor: 'color-mix(in srgb, var(--house-metal) 55%, var(--rule))',
          }}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <WaxSealEmblemSvg house={seal.house} size="md" animated={justStamped} />
            <div className="min-w-0">
              <p className="text-[12.5px] font-semibold m-0 text-[var(--ink)] truncate">
                Sealed · {houseDef.name}
              </p>
              <p className="text-[11px] m-0 text-[var(--ink-3)] truncate">
                Stamped in archive &amp; calendar
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleClick}
            className="text-[11px] text-[var(--ink-3)] hover:text-[var(--ink)] underline cursor-pointer shrink-0 bg-transparent border-0"
            data-testid="wax-seal-remove-btn"
          >
            Remove
          </button>
        </div>
      ) : (
        <button
          type="button"
          onClick={handleClick}
          className="w-full flex items-center justify-center gap-2 py-2 px-3 border text-[12px] font-medium cursor-pointer transition-colors hover:bg-[var(--paper-subtle)]"
          style={{
            borderColor: 'color-mix(in srgb, var(--house-metal) 65%, var(--rule))',
            color: 'var(--ink)',
            background: 'transparent',
          }}
          data-testid="wax-seal-stamp-btn"
        >
          <Stamp className="w-3.5 h-3.5 text-[var(--violet-ink)]" aria-hidden="true" />
          <span>Stamp {houseDef.name} wax seal</span>
        </button>
      )}
    </div>
  );
};
