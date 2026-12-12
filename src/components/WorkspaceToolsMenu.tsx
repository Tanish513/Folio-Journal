import React, { useEffect, useRef, useState } from 'react';
import {
  BookOpen,
  Eye,
  EyeOff,
  Library,
  Lock,
  Moon,
  MoreHorizontal,
  Shield,
  SlidersHorizontal,
  Sparkles,
  Sun,
  Trophy,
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
  onOpenMyEntries: () => void;
  onOpenControlPanel: () => void;
  onOpenPrivacy: () => void;
  onOpenMemoryJar: () => void;
  onOpenGuide: () => void;
  onToggleDiscreet: () => void;
  onLockNow: () => void;
  onLockVault?: () => void;
  onOpenHouseCup?: () => void;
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
  onOpenMyEntries,
  onOpenControlPanel,
  onOpenPrivacy,
  onOpenMemoryJar,
  onOpenGuide,
  onToggleDiscreet,
  onLockNow,
  onLockVault,
  onOpenHouseCup,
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
          className="absolute right-0 top-[calc(100%+6px)] z-40 w-56 border py-1.5 shadow-lg"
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

          {isHogwarts && (onOpenHouseCup || onToggleWizardingLight) && (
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
