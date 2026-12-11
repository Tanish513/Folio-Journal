import React, { useState } from 'react';
import { KeyRound, Lock, ShieldCheck, Copy, Check, Download, AlertTriangle } from 'lucide-react';
import {
  createDiaryVault,
  unlockDiaryVaultWithPassphrase,
  unlockDiaryVaultWithRecoveryKey,
} from '../crypto';
import type { DiaryVaultRecord, UnlockedDiarySession } from '../types';

interface DiarySetupAndUnlockProps {
  uid: string;
  displayName: string;
  vault: DiaryVaultRecord | null;
  onVaultCreated: (vault: DiaryVaultRecord, session: UnlockedDiarySession) => Promise<void>;
  onVaultUnlocked: (session: UnlockedDiarySession, updatedVault?: DiaryVaultRecord) => Promise<void>;
}

export const DiarySetupAndUnlock: React.FC<DiarySetupAndUnlockProps> = ({
  uid,
  displayName,
  vault,
  onVaultCreated,
  onVaultUnlocked,
}) => {
  // Setup state
  const [passphrase, setPassphrase] = useState('');
  const [confirmPassphrase, setConfirmPassphrase] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // One-time Recovery Key confirmation state
  const [pendingSetup, setPendingSetup] = useState<{
    vault: DiaryVaultRecord;
    session: UnlockedDiarySession;
    recoveryKey: string;
  } | null>(null);
  const [recoveryConfirmed, setRecoveryConfirmed] = useState(false);
  const [copiedRecovery, setCopiedRecovery] = useState(false);

  // Unlock state
  const [unlockMode, setUnlockMode] = useState<'passphrase' | 'recovery'>('passphrase');
  const [unlockInput, setUnlockInput] = useState('');
  const [newPassphraseAfterRecovery, setNewPassphraseAfterRecovery] = useState('');

  const handleCreateVault = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (passphrase.length < 8) {
      setError('Choose a diary passphrase of at least 8 characters.');
      return;
    }
    if (passphrase !== confirmPassphrase) {
      setError('Passphrases do not match.');
      return;
    }
    setBusy(true);
    try {
      const created = await createDiaryVault({
        uid,
        displayName: displayName || 'Folio Writer',
        passphrase,
      });
      setPendingSetup(created);
      setPassphrase('');
      setConfirmPassphrase('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not create encrypted diary vault.');
    } finally {
      setBusy(false);
    }
  };

  const handleConfirmRecoverySaved = async () => {
    if (!pendingSetup || !recoveryConfirmed) return;
    setBusy(true);
    setError(null);
    try {
      await onVaultCreated(pendingSetup.vault, pendingSetup.session);
      setPendingSetup(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save encrypted diary vault.');
    } finally {
      setBusy(false);
    }
  };

  const handleCopyRecovery = async () => {
    if (!pendingSetup) return;
    try {
      await navigator.clipboard.writeText(pendingSetup.recoveryKey);
      setCopiedRecovery(true);
      window.setTimeout(() => setCopiedRecovery(false), 2000);
    } catch {
      // Clipboard may be restricted in some previews; user can still copy manually or download
    }
  };

  const handleDownloadRecovery = () => {
    if (!pendingSetup) return;
    const text = [
      'FOLIO DIARY — ONE-TIME RECOVERY KEY',
      '===================================',
      '',
      `Recovery Key: ${pendingSetup.recoveryKey}`,
      `Invite Code:  ${pendingSetup.vault.inviteCode}`,
      '',
      'Keep this file in a password manager or printed in a safe place.',
      'Without your Diary passphrase or this Recovery Key, no one—not even Folio—can recover your encrypted diary.',
      '',
    ].join('\n');
    const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'folio-diary-recovery-key.txt';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const handleUnlock = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!vault) return;
    setError(null);
    setBusy(true);
    try {
      if (unlockMode === 'passphrase') {
        const session = await unlockDiaryVaultWithPassphrase(vault, unlockInput);
        setUnlockInput('');
        await onVaultUnlocked(session);
      } else {
        const trimmedNew = newPassphraseAfterRecovery.trim();
        if (trimmedNew.length > 0 && trimmedNew.length < 8) {
          setError('New passphrase must be at least 8 characters.');
          setBusy(false);
          return;
        }
        const { session, updatedVault } = await unlockDiaryVaultWithRecoveryKey(
          vault,
          unlockInput,
          trimmedNew.length > 0 ? trimmedNew : undefined
        );
        setUnlockInput('');
        setNewPassphraseAfterRecovery('');
        await onVaultUnlocked(session, updatedVault ?? undefined);
      }
    } catch {
      setError(
        unlockMode === 'passphrase'
          ? 'Incorrect diary passphrase. Try again or unlock with your recovery key.'
          : 'Invalid recovery key. Double-check all 32 characters.'
      );
    } finally {
      setBusy(false);
    }
  };

  // Screen 2 of setup: One-time Recovery Key confirmation
  if (pendingSetup) {
    return (
      <section className="folio-container py-14" aria-label="Save your Diary recovery key">
        <div className="max-w-[640px] mx-auto border border-[var(--rule)] bg-[var(--paper-raised)] p-7 sm:p-10">
          <div className="flex items-center gap-2 font-mono-tabular text-[11px] uppercase tracking-[0.1em] text-[var(--vermilion-ink)]">
            <AlertTriangle className="w-4 h-4" aria-hidden="true" />
            Shown once · Save before continuing
          </div>
          <h1 className="mt-3 font-display text-3xl sm:text-4xl font-normal tracking-[-0.025em] text-[var(--ink)]">
            Save your Diary Recovery Key
          </h1>
          <p className="mt-3 text-[15px] leading-[1.7] text-[var(--ink-2)]">
            Every word, photo, voice note, and sketch in your Diary is end-to-end encrypted in your
            browser before anything is stored. <strong className="text-[var(--ink)]">Without your passphrase or this recovery key, your diary cannot be recovered by anyone.</strong>
          </p>

          <div className="mt-6 border border-[var(--ink)] bg-[var(--paper)] p-5">
            <div className="font-mono-tabular text-[11px] uppercase tracking-[0.08em] text-[var(--ink-3)] mb-2">
              One-time Recovery Key
            </div>
            <div
              data-testid="diary-recovery-key"
              className="font-mono-tabular text-[15px] sm:text-[17px] tracking-[0.06em] text-[var(--ink)] break-all select-all leading-relaxed"
            >
              {pendingSetup.recoveryKey}
            </div>
            <div className="mt-4 flex flex-wrap gap-2">
              <button type="button" className="folio-btn-outline" onClick={handleCopyRecovery}>
                {copiedRecovery ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                {copiedRecovery ? 'Copied' : 'Copy key'}
              </button>
              <button type="button" className="folio-btn-outline" onClick={handleDownloadRecovery}>
                <Download className="w-4 h-4" aria-hidden="true" />
                Download .txt
              </button>
            </div>
          </div>

          <label className="mt-6 flex items-start gap-3 cursor-pointer text-[14px] text-[var(--ink)]">
            <input
              type="checkbox"
              checked={recoveryConfirmed}
              onChange={(e) => setRecoveryConfirmed(e.target.checked)}
              className="mt-1 w-4 h-4 accent-[var(--violet)]"
            />
            <span>
              I have saved my recovery key somewhere safe, and I understand that without my
              passphrase or recovery key, no one can recover my diary.
            </span>
          </label>

          {error && (
            <p className="mt-4 text-[13px] text-[var(--vermilion-ink)]" role="alert">
              {error}
            </p>
          )}

          <div className="mt-7 pt-5 border-t border-[var(--rule)] flex justify-end">
            <button
              type="button"
              className="folio-btn-primary"
              disabled={!recoveryConfirmed || busy}
              onClick={handleConfirmRecoverySaved}
            >
              <ShieldCheck className="w-4 h-4" aria-hidden="true" />
              {busy ? 'Opening Diary...' : 'I saved it — Enter Diary'}
            </button>
          </div>
        </div>
      </section>
    );
  }

  // First-time Diary Vault creation
  if (!vault) {
    return (
      <section className="folio-container py-14" aria-label="Set up your encrypted Diary">
        <div className="max-w-[640px] mx-auto border border-[var(--rule)] bg-[var(--paper-raised)] p-7 sm:p-10">
          <p className="font-mono-tabular text-[11px] uppercase tracking-[0.1em] text-[var(--ink-3)]">
            End-to-End Encrypted · Private by Default · Zero AI
          </p>
          <h1 className="mt-3 font-display text-3xl sm:text-4xl font-normal tracking-[-0.025em] text-[var(--ink)]">
            Open your personal Diary
          </h1>
          <p className="mt-3 text-[15px] leading-[1.7] text-[var(--ink-2)]">
            Separate from your daily Folio check-in, the Diary is a quiet place for longer writing,
            photos, voice notes, and sketches—protected by its own passphrase and optional circle
            sharing.
          </p>

          <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-3 border-y border-[var(--rule)] py-4 text-[13px] text-[var(--ink-2)]">
            <div>
              <span className="font-mono-tabular text-[11px] uppercase tracking-[0.06em] text-[var(--ink)] block">
                Browser-side Web Crypto
              </span>
              PBKDF2 (600,000 iterations) + random AES-256-GCM key per entry.
            </div>
            <div>
              <span className="font-mono-tabular text-[11px] uppercase tracking-[0.06em] text-[var(--ink)] block">
                No AI, ever
              </span>
              Your diary words and media are never analyzed or sent to any AI model.
            </div>
          </div>

          <form onSubmit={handleCreateVault} className="mt-6 space-y-4">
            <div>
              <label
                htmlFor="diary-setup-passphrase"
                className="block font-mono-tabular text-[11px] uppercase tracking-[0.08em] text-[var(--ink-3)] mb-1.5"
              >
                Create Diary passphrase (min 8 characters)
              </label>
              <input
                id="diary-setup-passphrase"
                type="password"
                autoComplete="new-password"
                className="folio-input px-3.5 py-2.5"
                value={passphrase}
                onChange={(e) => setPassphrase(e.target.value)}
                placeholder="Separate from your account password"
                required
              />
            </div>

            <div>
              <label
                htmlFor="diary-setup-confirm"
                className="block font-mono-tabular text-[11px] uppercase tracking-[0.08em] text-[var(--ink-3)] mb-1.5"
              >
                Confirm Diary passphrase
              </label>
              <input
                id="diary-setup-confirm"
                type="password"
                autoComplete="new-password"
                className="folio-input px-3.5 py-2.5"
                value={confirmPassphrase}
                onChange={(e) => setConfirmPassphrase(e.target.value)}
                placeholder="Re-enter your diary passphrase"
                required
              />
            </div>

            {error && (
              <p className="text-[13px] text-[var(--vermilion-ink)]" role="alert">
                {error}
              </p>
            )}

            <div className="pt-2 flex items-center justify-between gap-4">
              <span className="text-[12px] text-[var(--ink-3)]">
                Next step: save your one-time recovery key.
              </span>
              <button type="submit" className="folio-btn-primary" disabled={busy}>
                <KeyRound className="w-4 h-4" aria-hidden="true" />
                {busy ? 'Deriving encryption keys...' : 'Create encrypted Diary'}
              </button>
            </div>
          </form>
        </div>
      </section>
    );
  }

  // Existing Diary Vault — Locked Screen
  return (
    <section className="folio-container py-14" aria-label="Unlock your encrypted Diary">
      <div className="max-w-[520px] mx-auto border border-[var(--rule)] bg-[var(--paper-raised)] p-7 sm:p-10">
        <div className="flex items-center gap-2 font-mono-tabular text-[11px] uppercase tracking-[0.1em] text-[var(--ink-3)]">
          <Lock className="w-3.5 h-3.5" aria-hidden="true" />
          Diary Locked · Decrypted keys cleared from memory
        </div>
        <h1 className="mt-3 font-display text-3xl font-normal tracking-[-0.025em] text-[var(--ink)]">
          Unlock your Diary
        </h1>
        <p className="mt-2 text-[14px] text-[var(--ink-2)]">
          Enter your separate diary passphrase to decrypt your pages locally in this browser.
        </p>

        <div className="mt-5 folio-seg-group" role="group" aria-label="Unlock method">
          <button
            type="button"
            className="folio-seg-btn"
            aria-pressed={unlockMode === 'passphrase'}
            onClick={() => {
              setUnlockMode('passphrase');
              setUnlockInput('');
              setError(null);
            }}
          >
            Passphrase
          </button>
          <button
            type="button"
            className="folio-seg-btn"
            aria-pressed={unlockMode === 'recovery'}
            onClick={() => {
              setUnlockMode('recovery');
              setUnlockInput('');
              setError(null);
            }}
          >
            Use recovery key
          </button>
        </div>

        <form onSubmit={handleUnlock} className="mt-5 space-y-4">
          <div>
            <label
              htmlFor="diary-unlock-secret"
              className="block font-mono-tabular text-[11px] uppercase tracking-[0.08em] text-[var(--ink-3)] mb-1.5"
            >
              {unlockMode === 'passphrase' ? 'Diary passphrase' : 'One-time recovery key'}
            </label>
            <input
              id="diary-unlock-secret"
              type={unlockMode === 'passphrase' ? 'password' : 'text'}
              autoComplete="off"
              className={`folio-input px-3.5 py-2.5 ${unlockMode === 'recovery' ? 'font-mono-tabular uppercase' : ''}`}
              value={unlockInput}
              onChange={(e) => setUnlockInput(e.target.value)}
              placeholder={
                unlockMode === 'passphrase'
                  ? 'Enter your diary passphrase'
                  : 'XXXX-XXXX-XXXX-XXXX-XXXX-XXXX-XXXX-XXXX'
              }
              required
            />
          </div>

          {unlockMode === 'recovery' && (
            <div>
              <label
                htmlFor="diary-reset-passphrase"
                className="block font-mono-tabular text-[11px] uppercase tracking-[0.08em] text-[var(--ink-3)] mb-1.5"
              >
                Optional: set a new passphrase after unlocking
              </label>
              <input
                id="diary-reset-passphrase"
                type="password"
                autoComplete="new-password"
                className="folio-input px-3.5 py-2.5"
                value={newPassphraseAfterRecovery}
                onChange={(e) => setNewPassphraseAfterRecovery(e.target.value)}
                placeholder="Leave blank to keep existing passphrase"
              />
            </div>
          )}

          {error && (
            <p className="text-[13px] text-[var(--vermilion-ink)]" role="alert">
              {error}
            </p>
          )}

          <div className="pt-2 flex justify-end">
            <button type="submit" className="folio-btn-primary" disabled={busy || !unlockInput.trim()}>
              <Lock className="w-4 h-4" aria-hidden="true" />
              {busy ? 'Decrypting...' : 'Unlock Diary'}
            </button>
          </div>
        </form>
      </div>
    </section>
  );
};
