import React, { useState } from 'react';
import { KeyRound, Lock, ShieldCheck, Unlock } from 'lucide-react';
import {
  unlockDiaryVaultWithPassphrase,
  unlockDiaryVaultWithRecoveryKey,
} from '../diary/crypto';
import type { DiaryVaultRecord, UnlockedDiarySession } from '../diary/types';

interface JournalVaultGateProps {
  vault: DiaryVaultRecord;
  encryptedCount: number;
  isSignedIn: boolean;
  onUnlocked: (session: UnlockedDiarySession, updatedVault?: DiaryVaultRecord) => Promise<void> | void;
}

export const JournalVaultGate: React.FC<JournalVaultGateProps> = ({
  vault,
  encryptedCount,
  isSignedIn,
  onUnlocked,
}) => {
  const [mode, setMode] = useState<'passphrase' | 'recovery'>('passphrase');
  const [passphrase, setPassphrase] = useState('');
  const [recoveryKey, setRecoveryKey] = useState('');
  const [newPassphrase, setNewPassphrase] = useState('');
  const [confirmNewPassphrase, setConfirmNewPassphrase] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleUnlockPassphrase = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!passphrase) {
      setError('Enter your Folio Vault passphrase.');
      return;
    }
    setBusy(true);
    try {
      const session = await unlockDiaryVaultWithPassphrase(vault, passphrase);
      setPassphrase('');
      await onUnlocked(session);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Incorrect vault passphrase.');
    } finally {
      setBusy(false);
    }
  };

  const handleUnlockRecovery = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!recoveryKey.trim()) {
      setError('Enter your 32-character recovery key.');
      return;
    }
    const wantsReset = newPassphrase.length > 0 || confirmNewPassphrase.length > 0;
    if (wantsReset && newPassphrase !== confirmNewPassphrase) {
      setError('New passphrases do not match.');
      return;
    }
    setBusy(true);
    try {
      const res = await unlockDiaryVaultWithRecoveryKey(
        vault,
        recoveryKey,
        wantsReset ? newPassphrase : undefined
      );
      setRecoveryKey('');
      setNewPassphrase('');
      setConfirmNewPassphrase('');
      await onUnlocked(res.session, res.updatedVault ?? undefined);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Recovery key did not match this vault.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <section
      aria-labelledby="journal-vault-gate-heading"
      data-testid="journal-vault-gate"
      className="folio-spread folio-spread--first"
    >
      <div className="folio-container">
        <div
          className="max-w-lg mx-auto border p-6 sm:p-8"
          style={{
            borderColor: 'var(--rule)',
            background: 'var(--paper-raised)',
          }}
        >
          <div className="flex items-center gap-2 mb-2">
            <Lock className="w-4 h-4" style={{ color: 'var(--violet-ink)' }} aria-hidden="true" />
            <span
              className="font-mono-tabular text-[11px] uppercase tracking-[0.1em]"
              style={{ color: 'var(--ink-3)' }}
            >
              End-to-End Encrypted · AES-256-GCM
            </span>
          </div>

          <h1
            id="journal-vault-gate-heading"
            className="font-display text-2xl sm:text-3xl font-normal tracking-[-0.02em] m-0"
            style={{ color: 'var(--ink)' }}
          >
            Unlock your encrypted Journal
          </h1>

          <p className="mt-2.5 text-sm leading-relaxed m-0" style={{ color: 'var(--ink-2)' }}>
            {encryptedCount > 0
              ? `${encryptedCount} encrypted ${encryptedCount === 1 ? 'entry is' : 'entries are'} stored as zero-knowledge ciphertext${isSignedIn ? ' in your private cloud' : ' on this device'}. Unlock your Folio Vault to decrypt in memory—this unlocks both Journal and Private Diary.`
              : 'Your Folio Vault is locked. Unlock it to decrypt and save end-to-end encrypted Journal and Diary entries.'}
          </p>

          {mode === 'passphrase' ? (
            <form onSubmit={handleUnlockPassphrase} className="mt-6 flex flex-col gap-4" noValidate>
              <div>
                <label
                  htmlFor="journal-vault-passphrase"
                  className="block text-xs font-medium mb-1.5"
                  style={{ color: 'var(--ink-2)' }}
                >
                  Vault passphrase
                </label>
                <input
                  id="journal-vault-passphrase"
                  type="password"
                  autoComplete="current-password"
                  autoFocus
                  value={passphrase}
                  onChange={(e) => setPassphrase(e.target.value)}
                  placeholder="Enter your Folio Vault passphrase"
                  className="folio-input px-3.5 py-2.5 text-sm"
                />
              </div>

              {error && (
                <p role="alert" className="text-xs m-0" style={{ color: 'var(--vermilion-ink)' }}>
                  {error}
                </p>
              )}

              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <button
                  type="submit"
                  disabled={busy}
                  className="folio-btn-primary"
                >
                  <Unlock className="w-4 h-4" aria-hidden="true" />
                  <span>{busy ? 'Decrypting…' : 'Unlock Journal'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setMode('recovery');
                    setError(null);
                  }}
                  className="bg-transparent border-0 p-0 text-xs underline underline-offset-4 cursor-pointer"
                  style={{ color: 'var(--ink-2)' }}
                >
                  Use recovery key
                </button>
              </div>
            </form>
          ) : (
            <form onSubmit={handleUnlockRecovery} className="mt-6 flex flex-col gap-4" noValidate>
              <div>
                <label
                  htmlFor="journal-vault-recovery"
                  className="block text-xs font-medium mb-1.5"
                  style={{ color: 'var(--ink-2)' }}
                >
                  32-character recovery key
                </label>
                <input
                  id="journal-vault-recovery"
                  type="text"
                  autoFocus
                  value={recoveryKey}
                  onChange={(e) => setRecoveryKey(e.target.value)}
                  placeholder="XXXX-XXXX-XXXX-XXXX-XXXX-XXXX-XXXX-XXXX"
                  className="folio-input px-3.5 py-2.5 text-xs font-mono-tabular uppercase"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="journal-vault-new-pass"
                    className="block text-xs font-medium mb-1"
                    style={{ color: 'var(--ink-2)' }}
                  >
                    New passphrase (optional)
                  </label>
                  <input
                    id="journal-vault-new-pass"
                    type="password"
                    autoComplete="new-password"
                    value={newPassphrase}
                    onChange={(e) => setNewPassphrase(e.target.value)}
                    placeholder="Min 8 characters"
                    className="folio-input px-3 py-2 text-xs"
                  />
                </div>
                <div>
                  <label
                    htmlFor="journal-vault-confirm-pass"
                    className="block text-xs font-medium mb-1"
                    style={{ color: 'var(--ink-2)' }}
                  >
                    Confirm new passphrase
                  </label>
                  <input
                    id="journal-vault-confirm-pass"
                    type="password"
                    autoComplete="new-password"
                    value={confirmNewPassphrase}
                    onChange={(e) => setConfirmNewPassphrase(e.target.value)}
                    placeholder="Repeat new passphrase"
                    className="folio-input px-3 py-2 text-xs"
                  />
                </div>
              </div>

              {error && (
                <p role="alert" className="text-xs m-0" style={{ color: 'var(--vermilion-ink)' }}>
                  {error}
                </p>
              )}

              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <button
                  type="submit"
                  disabled={busy}
                  className="folio-btn-primary"
                >
                  <KeyRound className="w-4 h-4" aria-hidden="true" />
                  <span>{busy ? 'Recovering…' : 'Unlock with recovery key'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setMode('passphrase');
                    setError(null);
                  }}
                  className="bg-transparent border-0 p-0 text-xs underline underline-offset-4 cursor-pointer"
                  style={{ color: 'var(--ink-2)' }}
                >
                  Back to passphrase
                </button>
              </div>
            </form>
          )}

          <div
            className="mt-6 pt-4 border-t flex items-start gap-2.5 text-xs"
            style={{ borderColor: 'var(--rule)', color: 'var(--ink-3)' }}
          >
            <ShieldCheck className="w-4 h-4 shrink-0 mt-0.5" style={{ color: 'var(--violet-ink)' }} aria-hidden="true" />
            <span>
              Your key stays strictly in browser memory and clears when you lock or sign out. Even database administrators can only see encrypted ciphertext.
            </span>
          </div>
        </div>
      </div>
    </section>
  );
};
