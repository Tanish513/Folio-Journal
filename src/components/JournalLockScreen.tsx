import React, { useEffect, useState } from 'react';
import { Eye, EyeOff, KeyRound, ShieldAlert, Unlock } from 'lucide-react';
import {
  computeLockoutMs,
  verifyPasscode,
  type StoredLockCredential,
} from '../utils/privacySecurity';

interface JournalLockScreenProps {
  credential: StoredLockCredential;
  isSignedIn: boolean;
  onUnlock: () => void;
  onEmergencyReset: () => void;
}

export const JournalLockScreen: React.FC<JournalLockScreenProps> = ({
  credential,
  isSignedIn,
  onUnlock,
  onEmergencyReset,
}) => {
  const [passcode, setPasscode] = useState('');
  const [showPasscode, setShowPasscode] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [failedAttempts, setFailedAttempts] = useState(0);
  const [lockoutUntilMs, setLockoutUntilMs] = useState<number>(0);
  const [remainingSeconds, setRemainingSeconds] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [showResetConfirm, setShowResetConfirm] = useState(false);

  useEffect(() => {
    if (lockoutUntilMs <= Date.now()) {
      setRemainingSeconds(0);
      return;
    }
    const tick = () => {
      const diff = Math.max(0, Math.ceil((lockoutUntilMs - Date.now()) / 1000));
      setRemainingSeconds(diff);
    };
    tick();
    const timer = window.setInterval(tick, 250);
    return () => window.clearInterval(timer);
  }, [lockoutUntilMs]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (remainingSeconds > 0 || verifying) return;
    if (!passcode.trim()) {
      setError('Enter your journal passcode to unlock.');
      return;
    }

    setVerifying(true);
    setError(null);
    try {
      const ok = await verifyPasscode(passcode, credential);
      if (ok) {
        setPasscode('');
        setFailedAttempts(0);
        setLockoutUntilMs(0);
        onUnlock();
      } else {
        const nextAttempts = failedAttempts + 1;
        setFailedAttempts(nextAttempts);
        const waitMs = computeLockoutMs(nextAttempts);
        if (waitMs > 0) {
          setLockoutUntilMs(Date.now() + waitMs);
          setError(`Incorrect passcode. Wait ${Math.ceil(waitMs / 1000)}s before trying again.`);
        } else {
          setError('Incorrect passcode. Please try again.');
        }
        setPasscode('');
      }
    } finally {
      setVerifying(false);
    }
  };

  return (
    <div
      className="min-h-screen flex flex-col"
      style={{ background: 'var(--paper)', color: 'var(--ink)' }}
    >
      <header
        className="h-11 flex items-center"
        style={{ background: 'var(--band)', color: 'var(--white)' }}
      >
        <div className="folio-container w-full flex items-center justify-between gap-4">
          <span className="font-display text-[17px] font-semibold tracking-tight">
            Folio Journal
          </span>
          <span className="font-mono-tabular text-xs opacity-90">
            Session locked
          </span>
        </div>
      </header>

      <main className="flex-1 flex items-center justify-center p-6">
        <div
          className="w-full max-w-md border p-6 sm:p-8 flex flex-col gap-6"
          style={{
            background: 'var(--paper-raised)',
            borderColor: 'var(--rule)',
          }}
        >
          {/* Editorial lock crest */}
          <div className="flex items-start gap-4">
            <div
              className="w-11 h-11 shrink-0 border flex items-center justify-center"
              style={{
                borderColor: 'var(--ink)',
                background: 'var(--paper)',
                color: 'var(--ink)',
              }}
              aria-hidden="true"
            >
              <KeyRound className="w-5 h-5" />
            </div>
            <div>
              <p className="font-mono-tabular text-[11px] uppercase tracking-wider mb-1" style={{ color: 'var(--ink-3)' }}>
                Private journal lock
              </p>
              <h1 className="font-display text-2xl sm:text-3xl leading-tight m-0" style={{ color: 'var(--ink)' }}>
                Unlock your pages
              </h1>
            </div>
          </div>

          <p className="text-sm leading-relaxed m-0" style={{ color: 'var(--ink-2)' }}>
            Your diary entries are hidden while locked. Enter your local passcode to resume reading and writing.
          </p>

          <form onSubmit={handleSubmit} className="flex flex-col gap-4" noValidate>
            <div>
              <label
                htmlFor="journal-unlock-input"
                className="block text-xs font-medium mb-1.5"
                style={{ color: 'var(--ink-2)' }}
              >
                Passcode
              </label>
              <div className="relative flex items-center">
                <input
                  id="journal-unlock-input"
                  type={showPasscode ? 'text' : 'password'}
                  autoComplete="current-password"
                  autoFocus
                  value={passcode}
                  disabled={remainingSeconds > 0 || verifying}
                  onChange={(e) => {
                    setPasscode(e.target.value);
                    if (error) setError(null);
                  }}
                  placeholder="Enter your passcode…"
                  className="folio-input pl-3.5 pr-10 py-2.5 text-sm"
                />
                <button
                  type="button"
                  onClick={() => setShowPasscode((v) => !v)}
                  aria-label={showPasscode ? 'Hide passcode' : 'Show passcode'}
                  className="absolute right-2 bg-transparent border-0 p-1.5 cursor-pointer"
                  style={{ color: 'var(--ink-3)' }}
                >
                  {showPasscode ? (
                    <EyeOff className="w-4 h-4" aria-hidden="true" />
                  ) : (
                    <Eye className="w-4 h-4" aria-hidden="true" />
                  )}
                </button>
              </div>
            </div>

            {error && (
              <p
                role="alert"
                className="text-xs m-0 px-3 py-2 border"
                style={{
                  borderColor: 'var(--vermilion)',
                  color: 'var(--vermilion-ink)',
                  background: 'var(--paper)',
                }}
              >
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={verifying || remainingSeconds > 0}
              className="folio-btn-primary w-full justify-center"
            >
              <Unlock className="w-4 h-4" aria-hidden="true" />
              <span>
                {verifying
                  ? 'Verifying…'
                  : remainingSeconds > 0
                    ? `Try again in ${remainingSeconds}s`
                    : 'Unlock journal'}
              </span>
            </button>
          </form>

          {/* Forgot Passcode Recovery */}
          <div className="pt-4 border-t flex flex-col gap-2.5" style={{ borderColor: 'var(--rule)' }}>
            {!showResetConfirm ? (
              <button
                type="button"
                onClick={() => setShowResetConfirm(true)}
                className="text-left text-xs underline underline-offset-4 bg-transparent border-0 p-0 cursor-pointer"
                style={{ color: 'var(--ink-3)' }}
              >
                Forgot passcode?
              </button>
            ) : (
              <div
                className="p-3.5 border flex flex-col gap-3"
                style={{ borderColor: 'var(--vermilion)', background: 'var(--paper)' }}
              >
                <div className="flex items-start gap-2.5">
                  <ShieldAlert
                    className="w-4 h-4 shrink-0 mt-0.5"
                    style={{ color: 'var(--vermilion-ink)' }}
                    aria-hidden="true"
                  />
                  <p className="text-xs leading-relaxed m-0" style={{ color: 'var(--ink-2)' }}>
                    Passcodes are hashed locally and cannot be recovered. Resetting removes the lock and erases local browser cache on this device.
                    {isSignedIn ? ' Your signed-in cloud journal remains safe in your Google account.' : ''}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={onEmergencyReset}
                    className="folio-btn-outline !min-h-[32px] text-xs"
                    style={{ borderColor: 'var(--vermilion)', color: 'var(--vermilion-ink)' }}
                  >
                    Erase local data &amp; reset lock
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowResetConfirm(false)}
                    className="folio-btn-outline !min-h-[32px] text-xs"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </main>
    </div>
  );
};
