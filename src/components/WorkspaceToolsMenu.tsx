import React, { useEffect, useRef, useState } from 'react';
import {
  BookOpen,
  Eye,
  EyeOff,
  Library,
  Lock,
  Moon,
  MoreHorizontal,
  Newspaper,
  Shield,
  SlidersHorizontal,
  Sparkles,
  Sun,
  Timer,
  Trophy,
  Volume2,
  VolumeX,
  Wand2,
} from 'lucide-react';
import type { WizardingLightMode } from '../types/journal';

interface WorkspaceToolsMenuProps {
  personalEntryCount: number;
  discreetMode: boolean;
  hasPasscodeLock: boolean;
  hasEncryptedVault?: boolean;
  isVaultUnlocked?: boolean;
  isHogwarts: boolean;
  houseCupPoints: number;
  wizardingLight: WizardingLightMode;
  focusTimerOpen?: boolean;
  ambienceActive?: boolean;
  ambienceLabel?: string;
  onToggleFocusTimer?: () => void;
  onToggleThemeAmbience?: () => void;
  onOpenMyEntries: () => void;
  onOpenControlPanel: () => void;
  onOpenPrivacy: () => void;
  onOpenMemoryJar: () => void;
  onOpenGuide: () => void;
  onToggleDiscreet: () => void;
  onLockNow: () => void;
  onLockVault?: () => void;
  onOpenHouseCup?: () => void;
  onOpenWandStudio?: () => void;
  onOpenDailyProphet?: () => void;
  onToggleWizardingLight?: () => void;
}

export const WorkspaceToolsMenu: React.FC<WorkspaceToolsMenuProps> = ({
  personalEntryCount,
  discreetMode,
  hasPasscodeLock,
  hasEncryptedVault = false,
  isVaultUnlocked = false,
  isHogwarts,
  houseCupPoints,
  wizardingLight,
  focusTimerOpen = false,
  ambienceActive = false,
  ambienceLabel = 'Theme ambience',
  onToggleFocusTimer,
  onToggleThemeAmbience,
  onOpenMyEntries,
  onOpenControlPanel,
  onOpenPrivacy,
  onOpenMemoryJar,
  onOpenGuide,
  onToggleDiscreet,
  onLockNow,
  onLockVault,
  onOpenHouseCup,
  onOpenWandStudio,
  onOpenDailyProphet,
  onToggleWizardingLight,
}) => {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  const runAndClose = (fn: () => void) => {
    setOpen(false);
    fn();
  };

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label="Open workspace tools"
        className="folio-btn-outline !min-h-[32px] !px-2.5 text-xs whitespace-nowrap"
      >
        <MoreHorizontal className="w-3.5 h-3.5" aria-hidden="true" />
        <span>Tools</span>
      </button>

      {open && (
        <div
          role="menu"
          aria-label="Workspace tools"
          className="absolute right-0 top-[calc(100%+6px)] z-40 w-60 border py-1.5 shadow-lg"
          style={{
            background: 'var(--paper-raised)',
            borderColor: 'var(--rule)',
          }}
        >
          <button
            type="button"
            role="menuitem"
            onClick={() => runAndClose(onOpenMyEntries)}
            className="w-full flex items-center justify-between gap-2 px-3.5 py-2 text-left text-xs bg-transparent border-0 cursor-pointer hover:opacity-80"
            style={{ color: 'var(--ink)' }}
          >
            <span className="inline-flex items-center gap-2">
              <Library className="w-3.5 h-3.5" aria-hidden="true" />
              <span>My entries</span>
            </span>
            <span className="font-mono-tabular" style={{ color: 'var(--ink-3)' }}>
              {personalEntryCount}
            </span>
          </button>

          <button
            type="button"
            role="menuitem"
            onClick={() => runAndClose(onOpenControlPanel)}
            className="w-full flex items-center gap-2 px-3.5 py-2 text-left text-xs bg-transparent border-0 cursor-pointer hover:opacity-80"
            style={{ color: 'var(--ink)' }}
          >
            <SlidersHorizontal className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Themes &amp; habits</span>
          </button>

          {!isHogwarts && (onToggleFocusTimer || onToggleThemeAmbience) && (
            <>
              <div className="my-1.5 border-t" style={{ borderColor: 'var(--rule)' }} />
              {onToggleFocusTimer && (
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => runAndClose(onToggleFocusTimer)}
                  className="w-full flex items-center justify-between gap-2 px-3.5 py-2 text-left text-xs bg-transparent border-0 cursor-pointer hover:opacity-80"
                  style={{ color: focusTimerOpen ? 'var(--violet-ink)' : 'var(--ink)' }}
                >
                  <span className="inline-flex items-center gap-2">
                    <Timer className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Focus timer</span>
                  </span>
                  <span className="font-mono-tabular text-[11px]" style={{ color: 'var(--ink-3)' }}>
                    {focusTimerOpen ? 'Shown' : 'Off'}
                  </span>
                </button>
              )}
              {onToggleThemeAmbience && (
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => runAndClose(onToggleThemeAmbience)}
                  className="w-full flex items-center justify-between gap-2 px-3.5 py-2 text-left text-xs bg-transparent border-0 cursor-pointer hover:opacity-80"
                  style={{ color: ambienceActive ? 'var(--violet-ink)' : 'var(--ink)' }}
                >
                  <span className="inline-flex items-center gap-2 min-w-0">
                    {ambienceActive ? (
                      <Volume2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    ) : (
                      <VolumeX className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    )}
                    <span className="truncate">{ambienceLabel}</span>
                  </span>
                  <span className="font-mono-tabular text-[11px] shrink-0" style={{ color: 'var(--ink-3)' }}>
                    {ambienceActive ? 'On' : 'Off'}
                  </span>
                </button>
              )}
            </>
          )}

          <div className="my-1.5 border-t" style={{ borderColor: 'var(--rule)' }} />

          <button
            type="button"
            role="menuitem"
            onClick={() => runAndClose(onOpenPrivacy)}
            className="w-full flex items-center gap-2 px-3.5 py-2 text-left text-xs bg-transparent border-0 cursor-pointer hover:opacity-80"
            style={{ color: 'var(--ink)' }}
          >
            <Shield className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Privacy &amp; backups</span>
          </button>

          <button
            type="button"
            role="menuitem"
            onClick={() => runAndClose(onToggleDiscreet)}
            className="w-full flex items-center gap-2 px-3.5 py-2 text-left text-xs bg-transparent border-0 cursor-pointer hover:opacity-80"
            style={{ color: discreetMode ? 'var(--violet-ink)' : 'var(--ink)' }}
          >
            {discreetMode ? (
              <>
                <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{isHogwarts ? 'I Solemnly Swear (reveal)' : 'Reveal text'}</span>
              </>
            ) : (
              <>
                <EyeOff className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{isHogwarts ? 'Mischief Managed (hide)' : 'Discreet mode'}</span>
              </>
            )}
          </button>

          {hasEncryptedVault && isVaultUnlocked && onLockVault && (
            <button
              type="button"
              role="menuitem"
              onClick={() => runAndClose(onLockVault)}
              className="w-full flex items-center gap-2 px-3.5 py-2 text-left text-xs bg-transparent border-0 cursor-pointer hover:opacity-80"
              style={{ color: 'var(--violet-ink)' }}
            >
              <Lock className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Lock encrypted vault</span>
            </button>
          )}

          {hasPasscodeLock && (
            <button
              type="button"
              role="menuitem"
              onClick={() => runAndClose(onLockNow)}
              className="w-full flex items-center gap-2 px-3.5 py-2 text-left text-xs bg-transparent border-0 cursor-pointer hover:opacity-80"
              style={{ color: 'var(--ink)' }}
            >
              <Lock className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Lock journal now</span>
            </button>
          )}

          <div className="my-1.5 border-t" style={{ borderColor: 'var(--rule)' }} />

          <button
            type="button"
            role="menuitem"
            onClick={() => runAndClose(onOpenMemoryJar)}
            className="w-full flex items-center gap-2 px-3.5 py-2 text-left text-xs bg-transparent border-0 cursor-pointer hover:opacity-80"
            style={{ color: 'var(--ink-2)' }}
          >
            <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Memory jar</span>
          </button>

          <button
            type="button"
            role="menuitem"
            onClick={() => runAndClose(onOpenGuide)}
            className="w-full flex items-center gap-2 px-3.5 py-2 text-left text-xs bg-transparent border-0 cursor-pointer hover:opacity-80"
            style={{ color: 'var(--ink-2)' }}
          >
            <BookOpen className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Workspace guide</span>
          </button>

          {isHogwarts &&
            (onOpenHouseCup ||
              onOpenWandStudio ||
              onOpenDailyProphet ||
              onToggleWizardingLight) && (
            <>
              <div className="my-1.5 border-t" style={{ borderColor: 'var(--rule)' }} />
              {onOpenHouseCup && (
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => runAndClose(onOpenHouseCup)}
                  className="w-full flex items-center justify-between gap-2 px-3.5 py-2 text-left text-xs bg-transparent border-0 cursor-pointer hover:opacity-80"
                  style={{ color: 'var(--violet-ink)' }}
                >
                  <span className="inline-flex items-center gap-2">
                    <Trophy className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>House Cup</span>
                  </span>
                  <span className="font-mono-tabular">{houseCupPoints}</span>
                </button>
              )}
              {onOpenDailyProphet && (
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => runAndClose(onOpenDailyProphet)}
                  className="w-full flex items-center gap-2 px-3.5 py-2 text-left text-xs bg-transparent border-0 cursor-pointer hover:opacity-80"
                  style={{ color: 'var(--ink)' }}
                >
                  <Newspaper className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Daily Prophet edition</span>
                </button>
              )}
              {onOpenWandStudio && (
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => runAndClose(onOpenWandStudio)}
                  className="w-full flex items-center gap-2 px-3.5 py-2 text-left text-xs bg-transparent border-0 cursor-pointer hover:opacity-80"
                  style={{ color: 'var(--ink)' }}
                >
                  <Wand2 className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Ollivanders Wand Studio</span>
                </button>
              )}
              {onToggleWizardingLight && (
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => runAndClose(onToggleWizardingLight)}
                  className="w-full flex items-center gap-2 px-3.5 py-2 text-left text-xs bg-transparent border-0 cursor-pointer hover:opacity-80"
                  style={{ color: 'var(--ink)' }}
                >
                  {wizardingLight === 'lumos' ? (
                    <>
                      <Moon className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Cast Nox (night candlelight)</span>
                    </>
                  ) : (
                    <>
                      <Sun className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Cast Lumos (sunlit parchment)</span>
                    </>
                  )}
                </button>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
};
