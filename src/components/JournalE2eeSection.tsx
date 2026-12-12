import React, { useState } from 'react';
import { Check, Copy, KeyRound, Lock, ShieldCheck, Unlock } from 'lucide-react';
import {
  createDiaryVault,
  unlockDiaryVaultWithPassphrase,
  unlockDiaryVaultWithRecoveryKey,
  validateDiaryPassphrase,
} from '../diary/crypto';
import type { DiaryVaultRecord, UnlockedDiarySession } from '../diary/types';

interface JournalE2eeSectionProps {
  vaultUid: string;
  displayName: string;
  isSignedIn: boolean;
  vault: DiaryVaultRecord | null;
  isUnlocked: boolean;
  encryptedCount: number;
  unencryptedCount: number;
  migrating: boolean;
  onVaultCreated: (vault: DiaryVaultRecord, session: UnlockedDiarySession) => Promise<void>;
  onVaultUnlocked: (session: UnlockedDiarySession, updatedVault?: DiaryVaultRecord) => Promise<void>;
  onLockVault: () => void;
  onEncryptExistingEntries: () => Promise<void>;
}

export const JournalE2eeSection: React.FC<JournalE2eeSectionProps> = ({
  vaultUid,
  displayName,
  isSignedIn,
  vault,
  isUnlocked,
  encryptedCount,
  unencryptedCount,
  migrating,
  onVaultCreated,
  onVaultUnlocked,
  onLockVault,
  onEncryptExistingEntries,
}) => {
  // Setup state
  const [setupPassphrase, setSetupPassphrase] = useState('');
  const [setupConfirm, setSetupConfirm] = useState('');
  const [pendingSetup, setPendingSetup] = useState<{
    vault: DiaryVaultRecord;
    session: UnlockedDiarySession;
    recoveryKey: string;
  } | null>(null);
  const [savedRecoveryConfirmed, setSavedRecoveryConfirmed] = useState(false);
  const [copiedRecovery, setCopiedRecovery] = useState(false);

  // Unlock state
  const [unlockMode, setUnlockMode] = useState<'passphrase' | 'recovery'>('passphrase');
  const [unlockPassphrase, setUnlockPassphrase] = useState('');
  const [unlockRecoveryKey, setUnlockRecoveryKey] = useState('');
  const [resetPassphrase, setResetPassphrase] = useState('');

  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const handleGenerateVault = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    const check = validateDiaryPassphrase(setupPassphrase);
    if (!check.valid) {
      setFeedback({ type: 'err', text: check.error || 'Passphrase must be at least 8 characters.' });
      return;
    }
    if (setupPassphrase !== setupConfirm) {
      setFeedback({ type: 'err', text: 'Passphrases do not match.' });
      return;
    }
    setBusy(true);
    try {
      const created = await createDiaryVault({
        uid: vaultUid,
        displayName,
        passphrase: setupPassphrase,
      });
      setPendingSetup(created);
      setSavedRecoveryConfirmed(false);
      setSetupPassphrase('');
      setSetupConfirm('');
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Could not create encrypted vault.',
      });
    } finally {
      setBusy(false);
    }
  };

  const handleCompleteVaultSetup = async () => {
    if (!pendingSetup || !savedRecoveryConfirmed) return;
    setBusy(true);
    setFeedback(null);
    try {
      const { vault: newVault, session } = pendingSetup;
      await onVaultCreated(newVault, session);
      setPendingSetup(null);
      setSavedRecoveryConfirmed(false);
      setFeedback({
        type: 'ok',
        text: 'End-to-end encryption enabled for Journal & Private Diary.',
      });
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Could not save encrypted vault.',
      });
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
      // Clipboard may be unavailable in restricted contexts
    }
  };

  const handleUnlock = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!vault) return;
    setFeedback(null);
    setBusy(true);
    try {
      if (unlockMode === 'passphrase') {
        if (!unlockPassphrase) {
          setFeedback({ type: 'err', text: 'Enter your Folio Vault passphrase.' });
          return;
        }
        const session = await unlockDiaryVaultWithPassphrase(vault, unlockPassphrase);
        setUnlockPassphrase('');
        await onVaultUnlocked(session);
        setFeedback({ type: 'ok', text: 'Vault unlocked for Journal and Private Diary.' });
      } else {
        if (!unlockRecoveryKey.trim()) {
          setFeedback({ type: 'err', text: 'Enter your recovery key.' });
          return;
        }
        const res = await unlockDiaryVaultWithRecoveryKey(
          vault,
          unlockRecoveryKey,
          resetPassphrase.trim() ? resetPassphrase : undefined
        );
        setUnlockRecoveryKey('');
        setResetPassphrase('');
        await onVaultUnlocked(res.session, res.updatedVault ?? undefined);
        setFeedback({ type: 'ok', text: 'Vault recovered and unlocked.' });
      }
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Could not unlock vault.',
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <section
      aria-labelledby="sp-e2ee-heading"
      data-testid="journal-e2ee-section"
      className="pt-6 border-t flex flex-col gap-4"
      style={{ borderColor: 'var(--rule)' }}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <ShieldCheck className="w-4 h-4" style={{ color: 'var(--violet-ink)' }} aria-hidden="true" />
          <h3 id="sp-e2ee-heading" className="font-display text-lg m-0">
            02 · End-to-end encryption (Zero-knowledge Vault)
          </h3>
        </div>
        {vault && isUnlocked && (
          <button
            type="button"
            onClick={onLockVault}
            className="folio-btn-outline !min-h-[30px] !px-2.5 text-xs"
          >
            <Lock className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Lock vault</span>
          </button>
        )}
      </div>

      <p className="text-xs m-0 leading-relaxed" style={{ color: 'var(--ink-3)' }}>
        Encrypt every Journal entry—tasks, subtasks, markdown notes, work logs, mood, and habits—on your device with AES-256-GCM before saving
        {isSignedIn ? ' to Firestore' : ' to browser storage'}. Uses one unified Folio Vault passphrase for both Journal and Private Diary; neither servers nor database admins can read your entries.
      </p>

      {/* Case A: Unlocked & Active */}
      {vault && isUnlocked && (
        <div
          className="p-4 border flex flex-col gap-3"
          style={{ borderColor: 'var(--violet)', background: 'var(--paper-raised)' }}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-medium" style={{ color: 'var(--violet-ink)' }}>
              End-to-end encryption active · Vault unlocked
            </span>
            <span className="font-mono-tabular text-[11px]" style={{ color: 'var(--ink-3)' }}>
              {encryptedCount} encrypted{unencryptedCount > 0 ? ` · ${unencryptedCount} unencrypted` : ''}
            </span>
          </div>

          <p className="text-xs m-0" style={{ color: 'var(--ink-2)' }}>
            Every new save and auto-save is encrypted with a random 96-bit IV and AES-256-GCM before leaving memory. Plaintext browser caches are disabled while E2EE is active.
          </p>

          {unencryptedCount > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t" style={{ borderColor: 'var(--rule)' }}>
              <span className="text-xs" style={{ color: 'var(--ink-2)' }}>
                {unencryptedCount} older {unencryptedCount === 1 ? 'entry is' : 'entries are'} still stored unencrypted.
              </span>
              <button
                type="button"
                disabled={migrating}
                onClick={() => void onEncryptExistingEntries()}
                className="folio-btn-primary !min-h-[32px] !px-3 text-xs"
              >
                <Lock className="w-3.5 h-3.5" aria-hidden="true" />
                <span>
                  {migrating
                    ? 'Encrypting…'
                    : `Encrypt ${unencryptedCount} existing ${unencryptedCount === 1 ? 'entry' : 'entries'}`}
                </span>
              </button>
            </div>
          )}
        </div>
      )}

      {/* Case B: Vault exists, currently locked */}
      {vault && !isUnlocked && (
        <form
          onSubmit={handleUnlock}
          className="p-4 border flex flex-col gap-3"
          style={{ borderColor: 'var(--rule)', background: 'var(--paper-raised)' }}
          noValidate
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-medium" style={{ color: 'var(--ink)' }}>
              Folio Vault is locked
            </span>
            <button
              type="button"
              onClick={() => {
                setUnlockMode((prev) => (prev === 'passphrase' ? 'recovery' : 'passphrase'));
                setFeedback(null);
              }}
              className="bg-transparent border-0 p-0 text-xs underline underline-offset-4 cursor-pointer"
              style={{ color: 'var(--ink-2)' }}
            >
              {unlockMode === 'passphrase' ? 'Use recovery key' : 'Use passphrase'}
            </button>
          </div>

          {unlockMode === 'passphrase' ? (
            <div className="flex flex-wrap items-center gap-2">
              <label htmlFor="sp-e2ee-unlock-pass" className="sr-only">
                Folio Vault passphrase
              </label>
              <input
                id="sp-e2ee-unlock-pass"
                type="password"
                autoComplete="current-password"
                value={unlockPassphrase}
                onChange={(e) => setUnlockPassphrase(e.target.value)}
                placeholder="Enter Folio Vault passphrase"
                className="folio-input px-3 py-1.5 text-xs flex-1 min-w-[180px]"
              />
              <button
                type="submit"
                disabled={busy}
                className="folio-btn-primary !min-h-[34px] text-xs"
              >
                <Unlock className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{busy ? 'Unlocking…' : 'Unlock Vault'}</span>
              </button>
            </div>
          ) : (
            <div className="flex flex-col gap-2.5">
              <div>
                <label htmlFor="sp-e2ee-recovery-key" className="sr-only">
                  32-character recovery key
                </label>
                <input
                  id="sp-e2ee-recovery-key"
                  type="text"
                  value={unlockRecoveryKey}
                  onChange={(e) => setUnlockRecoveryKey(e.target.value)}
                  placeholder="XXXX-XXXX-XXXX-XXXX-XXXX-XXXX-XXXX-XXXX"
                  className="folio-input px-3 py-1.5 text-xs font-mono-tabular uppercase"
                />
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <label htmlFor="sp-e2ee-reset-pass" className="sr-only">
                  Optional new passphrase
                </label>
                <input
                  id="sp-e2ee-reset-pass"
                  type="password"
                  autoComplete="new-password"
                  value={resetPassphrase}
                  onChange={(e) => setResetPassphrase(e.target.value)}
                  placeholder="Optional new passphrase (min 8 chars)"
                  className="folio-input px-3 py-1.5 text-xs flex-1 min-w-[180px]"
                />
                <button
                  type="submit"
                  disabled={busy}
                  className="folio-btn-primary !min-h-[34px] text-xs"
                >
                  <KeyRound className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{busy ? 'Recovering…' : 'Unlock'}</span>
                </button>
              </div>
            </div>
          )}
        </form>
      )}

      {/* Case C: No Vault yet -> Create Unified E2EE Vault */}
      {!vault && !pendingSetup && (
        <form
          onSubmit={handleGenerateVault}
          className="p-4 border flex flex-col gap-3"
          style={{ borderColor: 'var(--rule)', background: 'var(--paper-raised)' }}
          noValidate
        >
          <span className="text-xs font-medium" style={{ color: 'var(--ink)' }}>
            Enable end-to-end encryption for your Journal
          </span>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="sp-e2ee-new-pass"
                className="block text-xs font-medium mb-1"
                style={{ color: 'var(--ink-2)' }}
              >
                Vault passphrase (min 8 chars)
              </label>
              <input
                id="sp-e2ee-new-pass"
                type="password"
                autoComplete="new-password"
                value={setupPassphrase}
                onChange={(e) => setSetupPassphrase(e.target.value)}
                placeholder="Choose a strong passphrase"
                className="folio-input px-3 py-2 text-xs"
              />
            </div>
            <div>
              <label
                htmlFor="sp-e2ee-confirm-pass"
                className="block text-xs font-medium mb-1"
                style={{ color: 'var(--ink-2)' }}
              >
                Confirm passphrase
              </label>
              <input
                id="sp-e2ee-confirm-pass"
                type="password"
                autoComplete="new-password"
                value={setupConfirm}
                onChange={(e) => setSetupConfirm(e.target.value)}
                placeholder="Repeat passphrase"
                className="folio-input px-3 py-2 text-xs"
              />
            </div>
          </div>

          <div>
            <button
              type="submit"
              disabled={busy}
              className="folio-btn-primary !min-h-[34px] text-xs"
            >
              <Lock className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{busy ? 'Generating 256-bit key…' : 'Create encrypted Vault'}</span>
            </button>
          </div>
        </form>
      )}

      {/* Case C Step 2: One-time Recovery Key confirmation */}
      {!vault && pendingSetup && (
        <div
          className="p-4 border flex flex-col gap-3"
          style={{ borderColor: 'var(--violet)', background: 'var(--paper-raised)' }}
          data-testid="e2ee-recovery-step"
        >
          <span className="text-xs font-medium" style={{ color: 'var(--ink)' }}>
            Save your one-time recovery key
          </span>
          <p className="text-xs m-0" style={{ color: 'var(--ink-2)' }}>
            Because your Journal is zero-knowledge encrypted, nobody can reset a forgotten passphrase. Save this key offline before finishing.
          </p>

          <div
            className="p-3 border flex items-center justify-between gap-3"
            style={{ borderColor: 'var(--rule)', background: 'var(--paper)' }}
          >
            <code
              data-testid="e2ee-recovery-key-value"
              className="font-mono-tabular text-xs break-all select-all"
              style={{ color: 'var(--ink)' }}
            >
              {pendingSetup.recoveryKey}
            </code>
            <button
              type="button"
              onClick={() => void handleCopyRecovery()}
              className="folio-btn-outline !min-h-[30px] !px-2.5 text-xs shrink-0"
            >
              {copiedRecovery ? <Check className="w-3.5 h-3.5" aria-hidden="true" /> : <Copy className="w-3.5 h-3.5" aria-hidden="true" />}
              <span>{copiedRecovery ? 'Copied' : 'Copy'}</span>
            </button>
          </div>

          <label className="inline-flex items-start gap-2.5 text-xs cursor-pointer select-none" style={{ color: 'var(--ink-2)' }}>
            <input
              type="checkbox"
              checked={savedRecoveryConfirmed}
              onChange={(e) => setSavedRecoveryConfirmed(e.target.checked)}
              className="w-4 h-4 mt-0.5 accent-[var(--violet)]"
            />
            <span>I have saved my recovery key somewhere safe</span>
          </label>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={!savedRecoveryConfirmed || busy}
              onClick={() => void handleCompleteVaultSetup()}
              className="folio-btn-primary !min-h-[34px] text-xs disabled:opacity-40"
            >
              <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{busy ? 'Encrypting Journal…' : 'Enable Journal E2EE'}</span>
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => {
                setPendingSetup(null);
                setSavedRecoveryConfirmed(false);
              }}
              className="folio-btn-outline !min-h-[34px] text-xs"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {feedback && (
        <p
          role={feedback.type === 'err' ? 'alert' : 'status'}
          className="text-xs m-0"
          style={{
            color: feedback.type === 'err' ? 'var(--vermilion-ink)' : 'var(--violet-ink)',
          }}
        >
          {feedback.text}
        </p>
      )}
    </section>
  );
};
