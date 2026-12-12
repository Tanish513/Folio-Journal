import React, { useEffect, useRef, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  Check,
  Download,
  EyeOff,
  FileKey2,
  KeyRound,
  Lock,
  ShieldCheck,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type { JournalEntry } from '../types/journal';
import type { DiaryVaultRecord, UnlockedDiarySession } from '../diary/types';
import { exportEntriesToCsv } from '../utils/analytics';
import {
  decryptJournalBackup,
  encryptJournalBackup,
  hashPasscode,
  PASSCODE_MIN_LENGTH,
  validatePasscodeStrength,
  verifyPasscode,
  type AutoLockMinutes,
  type PrivacySettings,
  type StoredLockCredential,
} from '../utils/privacySecurity';
import { JournalE2eeSection } from './JournalE2eeSection';

interface SecurityPrivacyModalProps {
  open: boolean;
  user: User | null;
  vaultUid: string;
  entries: JournalEntry[];
  habits: string[];
  privacy: PrivacySettings;
  lockCredential: StoredLockCredential | null;
  vault: DiaryVaultRecord | null;
  isVaultUnlocked: boolean;
  encryptedEntryCount: number;
  unencryptedEntryCount: number;
  migratingE2ee: boolean;
  onClose: () => void;
  onUpdatePrivacy: (next: Partial<PrivacySettings>) => void;
  onSetLockCredential: (cred: StoredLockCredential | null) => void;
  onLockNow: () => void;
  onVaultCreated: (vault: DiaryVaultRecord, session: UnlockedDiarySession) => Promise<void>;
  onVaultUnlocked: (session: UnlockedDiarySession, updatedVault?: DiaryVaultRecord) => Promise<void>;
  onLockVault: () => void;
  onEncryptExistingEntries: () => Promise<void>;
  onRestoreBackup: (entries: JournalEntry[], habits: string[]) => Promise<void>;
  onEraseLocalData: () => void;
  onEraseCloudData: () => Promise<void>;
}

const AUTO_LOCK_OPTIONS: Array<{ value: AutoLockMinutes; label: string }> = [
  { value: 0, label: 'Off' },
  { value: 2, label: '2 min' },
  { value: 5, label: '5 min' },
  { value: 15, label: '15 min' },
];

function downloadBlob(filename: string, content: string, mime: string): void {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export const SecurityPrivacyModal: React.FC<SecurityPrivacyModalProps> = ({
  open,
  user,
  vaultUid,
  entries,
  habits,
  privacy,
  lockCredential,
  vault,
  isVaultUnlocked,
  encryptedEntryCount,
  unencryptedEntryCount,
  migratingE2ee,
  onClose,
  onUpdatePrivacy,
  onSetLockCredential,
  onLockNow,
  onVaultCreated,
  onVaultUnlocked,
  onLockVault,
  onEncryptExistingEntries,
  onRestoreBackup,
  onEraseLocalData,
  onEraseCloudData,
}) => {
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Passcode management state
  const [currentPasscode, setCurrentPasscode] = useState('');
  const [newPasscode, setNewPasscode] = useState('');
  const [confirmPasscode, setConfirmPasscode] = useState('');
  const [lockBusy, setLockBusy] = useState(false);
  const [lockFeedback, setLockFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Encrypted backup state
  const [backupPassphrase, setBackupPassphrase] = useState('');
  const [restorePassphrase, setRestorePassphrase] = useState('');
  const [pendingBackupRaw, setPendingBackupRaw] = useState<string | null>(null);
  const [pendingBackupName, setPendingBackupName] = useState<string>('');
  const [backupBusy, setBackupBusy] = useState(false);
  const [backupFeedback, setBackupFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Erasure confirmation state
  const [confirmEraseLocal, setConfirmEraseLocal] = useState(false);
  const [confirmEraseCloud, setConfirmEraseCloud] = useState(false);
  const [erasingCloud, setErasingCloud] = useState(false);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  const resetSensitiveInputs = () => {
    setCurrentPasscode('');
    setNewPasscode('');
    setConfirmPasscode('');
    setBackupPassphrase('');
    setRestorePassphrase('');
    setPendingBackupRaw(null);
    setPendingBackupName('');
    setConfirmEraseLocal(false);
    setConfirmEraseCloud(false);
  };

  const handleClose = () => {
    resetSensitiveInputs();
    onClose();
  };

  const handleSavePasscode = async (e: React.FormEvent) => {
    e.preventDefault();
    setLockFeedback(null);

    if (lockCredential) {
      const validCurrent = await verifyPasscode(currentPasscode, lockCredential);
      if (!validCurrent) {
        setLockFeedback({ type: 'err', text: 'Current passcode is incorrect.' });
        return;
      }
    }

    const check = validatePasscodeStrength(newPasscode);
    if (!check.valid) {
      setLockFeedback({ type: 'err', text: check.error || 'Passcode does not meet requirements.' });
      return;
    }

    if (newPasscode !== confirmPasscode) {
      setLockFeedback({ type: 'err', text: 'Passcodes do not match.' });
      return;
    }

    setLockBusy(true);
    try {
      const cred = await hashPasscode(newPasscode);
      onSetLockCredential(cred);
      setCurrentPasscode('');
      setNewPasscode('');
      setConfirmPasscode('');
      setLockFeedback({
        type: 'ok',
        text: lockCredential
          ? 'Journal passcode updated. Hash stored locally only.'
          : 'Journal lock enabled. Passcode is hashed locally and never leaves this device.',
      });
    } catch (err) {
      setLockFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Could not set passcode.',
      });
    } finally {
      setLockBusy(false);
    }
  };

  const handleRemovePasscode = async () => {
    if (!lockCredential) return;
    setLockFeedback(null);
    if (!currentPasscode) {
      setLockFeedback({ type: 'err', text: 'Enter your current passcode above to remove the lock.' });
      return;
    }
    setLockBusy(true);
    try {
      const valid = await verifyPasscode(currentPasscode, lockCredential);
      if (!valid) {
        setLockFeedback({ type: 'err', text: 'Current passcode is incorrect.' });
        return;
      }
      onSetLockCredential(null);
      setCurrentPasscode('');
      setNewPasscode('');
      setConfirmPasscode('');
      setLockFeedback({ type: 'ok', text: 'Journal passcode lock removed.' });
    } finally {
      setLockBusy(false);
    }
  };

  const handleExportEncrypted = async (e: React.FormEvent) => {
    e.preventDefault();
    setBackupFeedback(null);
    const check = validatePasscodeStrength(backupPassphrase);
    if (!check.valid) {
      setBackupFeedback({
        type: 'err',
        text: `Use at least ${PASSCODE_MIN_LENGTH} characters for your backup passphrase.`,
      });
      return;
    }
    setBackupBusy(true);
    try {
      const payload = await encryptJournalBackup(entries, habits, backupPassphrase);
      downloadBlob(
        'folio-journal-encrypted-backup.json',
        JSON.stringify(payload, null, 2),
        'application/json;charset=utf-8'
      );
      setBackupPassphrase('');
      setBackupFeedback({
        type: 'ok',
        text: `Encrypted ${payload.entryCount} ${payload.entryCount === 1 ? 'entry' : 'entries'} with AES-256-GCM.`,
      });
    } catch (err) {
      setBackupFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Failed to create encrypted backup.',
      });
    } finally {
      setBackupBusy(false);
    }
  };

  const handleSelectBackupFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      setBackupFeedback({ type: 'err', text: 'Backup file exceeds the 5 MB safety limit.' });
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setPendingBackupRaw(typeof reader.result === 'string' ? reader.result : null);
      setPendingBackupName(file.name);
      setBackupFeedback(null);
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleDecryptAndRestore = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pendingBackupRaw) return;
    setBackupFeedback(null);
    setBackupBusy(true);
    try {
      const restored = await decryptJournalBackup(pendingBackupRaw, restorePassphrase);
      await onRestoreBackup(restored.entries, restored.habits);
      setPendingBackupRaw(null);
      setPendingBackupName('');
      setRestorePassphrase('');
      setBackupFeedback({
        type: 'ok',
        text: `Restored ${restored.entries.length} ${restored.entries.length === 1 ? 'entry' : 'entries'} from encrypted backup.`,
      });
    } catch (err) {
      setBackupFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Could not decrypt backup file.',
      });
    } finally {
      setBackupBusy(false);
    }
  };

  const handleExportRedactedCsv = () => {
    const csv = exportEntriesToCsv(entries, { redactText: true });
    downloadBlob('folio-metrics-redacted.csv', csv, 'text/csv;charset=utf-8');
    setBackupFeedback({
      type: 'ok',
      text: 'Downloaded privacy-safe CSV with all journal text redacted.',
    });
  };

  const handleConfirmEraseCloud = async () => {
    setErasingCloud(true);
    try {
      await onEraseCloudData();
      setConfirmEraseCloud(false);
    } finally {
      setErasingCloud(false);
    }
  };

  return (
    <dialog
      ref={dialogRef}
      className="folio-dialog"
      style={{ maxWidth: '640px' }}
      aria-labelledby="security-privacy-title"
      onCancel={(e) => {
        e.preventDefault();
        handleClose();
      }}
      onClick={(e) => {
        if (e.target === dialogRef.current) handleClose();
      }}
    >
      <div className="flex flex-col max-h-[calc(100dvh-48px)]">
        {/* Band Header */}
        <div
          className="h-11 px-5 flex items-center justify-between shrink-0"
          style={{ background: 'var(--band)', color: 'var(--white)' }}
        >
          <h2 id="security-privacy-title" className="text-xs font-semibold tracking-wide">
            Security &amp; Privacy · Folio Safeguards
          </h2>
          <button
            type="button"
            onClick={handleClose}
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

        {/* Scrollable Body */}
        <div className="p-6 overflow-y-auto flex flex-col gap-7">
          {/* 01. Active Safeguards Summary */}
          <section aria-labelledby="sp-summary-heading">
            <div className="flex items-center gap-2 mb-1">
              <ShieldCheck className="w-4 h-4" style={{ color: 'var(--violet-ink)' }} aria-hidden="true" />
              <h3 id="sp-summary-heading" className="font-display text-lg m-0">
                01 · Active safeguards
              </h3>
            </div>
            <p className="text-xs mb-3.5" style={{ color: 'var(--ink-3)' }}>
              Your journal entries are isolated to your account or device, protected from external referrer leakage and spreadsheet formula injection.
            </p>

            <div
              className="grid grid-cols-1 sm:grid-cols-2 border-t border-l"
              style={{ borderColor: 'var(--rule)' }}
            >
              <div className="p-3.5 border-r border-b" style={{ borderColor: 'var(--rule)', background: 'var(--paper-raised)' }}>
                <span className="block font-mono-tabular text-[11px] uppercase tracking-wider mb-1" style={{ color: 'var(--ink-3)' }}>
                  Storage boundary
                </span>
                <span
                  className="block text-xs font-medium"
                  style={{ color: vault ? 'var(--violet-ink)' : 'var(--ink)' }}
                >
                  {vault
                    ? isVaultUnlocked
                      ? user
                        ? 'End-to-end encrypted cloud (AES-256-GCM)'
                        : 'End-to-end encrypted local vault (AES-256-GCM)'
                      : 'End-to-end encrypted (Vault locked)'
                    : user
                      ? 'Private cloud (unencrypted · enable E2EE below)'
                      : 'Local device storage (enable E2EE below)'}
                </span>
              </div>
              <div className="p-3.5 border-r border-b" style={{ borderColor: 'var(--rule)', background: 'var(--paper-raised)' }}>
                <span className="block font-mono-tabular text-[11px] uppercase tracking-wider mb-1" style={{ color: 'var(--ink-3)' }}>
                  Journal lock
                </span>
                <span
                  className="block text-xs font-medium"
                  style={{ color: lockCredential ? 'var(--violet-ink)' : 'var(--ink-2)' }}
                >
                  {lockCredential
                    ? `Enabled · Auto-lock ${privacy.autoLockMinutes === 0 ? 'manual' : `${privacy.autoLockMinutes}m`}`
                    : 'Not configured'}
                </span>
              </div>
              <div className="p-3.5 border-r border-b" style={{ borderColor: 'var(--rule)', background: 'var(--paper-raised)' }}>
                <span className="block font-mono-tabular text-[11px] uppercase tracking-wider mb-1" style={{ color: 'var(--ink-3)' }}>
                  Discreet screen veil
                </span>
                <span
                  className="block text-xs font-medium"
                  style={{ color: privacy.discreetMode ? 'var(--violet-ink)' : 'var(--ink-2)' }}
                >
                  {privacy.discreetMode ? 'Active — diary text masked' : 'Off (Ctrl/Cmd + Shift + P)'}
                </span>
              </div>
              <div className="p-3.5 border-r border-b" style={{ borderColor: 'var(--rule)', background: 'var(--paper-raised)' }}>
                <span className="block font-mono-tabular text-[11px] uppercase tracking-wider mb-1" style={{ color: 'var(--ink-3)' }}>
                  Export &amp; network hygiene
                </span>
                <span className="block text-xs font-medium" style={{ color: 'var(--ink)' }}>
                  No-referrer · Safe CSV · AES-256-GCM
                </span>
              </div>
            </div>
          </section>

          {/* 02. End-to-End Encryption (Unified Folio Vault) */}
          <JournalE2eeSection
            vaultUid={vaultUid}
            displayName={user?.displayName || 'Folio Writer'}
            isSignedIn={Boolean(user)}
            vault={vault}
            isUnlocked={isVaultUnlocked}
            encryptedCount={encryptedEntryCount}
            unencryptedCount={unencryptedEntryCount}
            migrating={migratingE2ee}
            onVaultCreated={onVaultCreated}
            onVaultUnlocked={onVaultUnlocked}
            onLockVault={onLockVault}
            onEncryptExistingEntries={onEncryptExistingEntries}
          />

          {/* 03. Journal Passcode Lock & Auto-Lock */}
          <section
            aria-labelledby="sp-lock-heading"
            className="pt-6 border-t flex flex-col gap-4"
            style={{ borderColor: 'var(--rule)' }}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <KeyRound className="w-4 h-4" style={{ color: 'var(--violet-ink)' }} aria-hidden="true" />
                <h3 id="sp-lock-heading" className="font-display text-lg m-0">
                  03 · Device screen lock
                </h3>
              </div>
              {lockCredential && (
                <button
                  type="button"
                  onClick={() => {
                    handleClose();
                    onLockNow();
                  }}
                  className="folio-btn-primary !min-h-[32px] !px-3 text-xs"
                >
                  <Lock className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Lock journal now</span>
                </button>
              )}
            </div>

            <p className="text-xs m-0" style={{ color: 'var(--ink-3)' }}>
              Require a local passcode before pages are shown on this browser. Passcodes are salted and hashed locally using PBKDF2-SHA256 (210,000 iterations) and never leave your device.
            </p>

            <form onSubmit={handleSavePasscode} className="flex flex-col gap-3" noValidate>
              {lockCredential && (
                <div>
                  <label htmlFor="sp-current-passcode" className="block text-xs font-medium mb-1" style={{ color: 'var(--ink-2)' }}>
                    Current passcode
                  </label>
                  <input
                    id="sp-current-passcode"
                    type="password"
                    autoComplete="current-password"
                    value={currentPasscode}
                    onChange={(e) => setCurrentPasscode(e.target.value)}
                    placeholder="Enter current passcode"
                    className="folio-input px-3 py-2 text-xs"
                  />
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="sp-new-passcode" className="block text-xs font-medium mb-1" style={{ color: 'var(--ink-2)' }}>
                    {lockCredential ? 'New passcode' : 'Set passcode'} (min {PASSCODE_MIN_LENGTH} chars)
                  </label>
                  <input
                    id="sp-new-passcode"
                    type="password"
                    autoComplete="new-password"
                    value={newPasscode}
                    onChange={(e) => setNewPasscode(e.target.value)}
                    placeholder="Choose a passcode"
                    className="folio-input px-3 py-2 text-xs"
                  />
                </div>
                <div>
                  <label htmlFor="sp-confirm-passcode" className="block text-xs font-medium mb-1" style={{ color: 'var(--ink-2)' }}>
                    Confirm passcode
                  </label>
                  <input
                    id="sp-confirm-passcode"
                    type="password"
                    autoComplete="new-password"
                    value={confirmPasscode}
                    onChange={(e) => setConfirmPasscode(e.target.value)}
                    placeholder="Repeat passcode"
                    className="folio-input px-3 py-2 text-xs"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="submit"
                  disabled={lockBusy}
                  className="folio-btn-outline !min-h-[34px] text-xs"
                >
                  <Check className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>
                    {lockBusy
                      ? 'Saving…'
                      : lockCredential
                        ? 'Update passcode'
                        : 'Enable passcode lock'}
                  </span>
                </button>
                {lockCredential && (
                  <button
                    type="button"
                    disabled={lockBusy}
                    onClick={() => void handleRemovePasscode()}
                    className="folio-btn-outline !min-h-[34px] text-xs"
                    style={{ borderColor: 'var(--vermilion)', color: 'var(--vermilion-ink)' }}
                  >
                    Remove lock
                  </button>
                )}
              </div>

              {lockFeedback && (
                <p
                  role={lockFeedback.type === 'err' ? 'alert' : 'status'}
                  className="text-xs m-0"
                  style={{
                    color: lockFeedback.type === 'err' ? 'var(--vermilion-ink)' : 'var(--violet-ink)',
                  }}
                >
                  {lockFeedback.text}
                </p>
              )}
            </form>

            {/* Auto-lock controls */}
            <div
              className="p-3.5 border flex flex-col gap-3"
              style={{ borderColor: 'var(--rule)', background: 'var(--paper-raised)' }}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-medium" style={{ color: 'var(--ink-2)' }}>
                  Auto-lock after inactivity
                </span>
                <div className="folio-seg-group" role="group" aria-label="Auto-lock timeout">
                  {AUTO_LOCK_OPTIONS.map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      className="folio-seg-btn !min-h-[28px] !px-2.5 text-xs"
                      aria-pressed={privacy.autoLockMinutes === opt.value}
                      onClick={() => onUpdatePrivacy({ autoLockMinutes: opt.value })}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <label className="inline-flex items-center gap-2.5 text-xs cursor-pointer select-none" style={{ color: 'var(--ink-2)' }}>
                <input
                  type="checkbox"
                  checked={privacy.lockOnTabHide}
                  onChange={(e) => onUpdatePrivacy({ lockOnTabHide: e.target.checked })}
                  className="w-4 h-4 accent-[var(--violet)]"
                />
                <span>Automatically lock when switching browser tabs or minimizing</span>
              </label>
            </div>
          </section>

          {/* 03. Discreet Mode & Shared-Device Hygiene */}
          <section
            aria-labelledby="sp-discreet-heading"
            className="pt-6 border-t flex flex-col gap-3"
            style={{ borderColor: 'var(--rule)' }}
          >
            <div className="flex items-center gap-2">
              <EyeOff className="w-4 h-4" style={{ color: 'var(--violet-ink)' }} aria-hidden="true" />
              <h3 id="sp-discreet-heading" className="font-display text-lg m-0">
                04 · Over-the-shoulder &amp; shared-device privacy
              </h3>
            </div>

            <label
              className="p-3.5 border flex items-start justify-between gap-4 cursor-pointer select-none"
              style={{ borderColor: 'var(--rule)', background: 'var(--paper-raised)' }}
            >
              <div>
                <span className="block text-sm font-medium mb-0.5" style={{ color: 'var(--ink)' }}>
                  Discreet mode (blur diary text)
                </span>
                <span className="block text-xs" style={{ color: 'var(--ink-3)' }}>
                  Masks headlines, reflections, highlights, and archive titles so you can log mood and habits in public spaces. Shortcut: Ctrl/Cmd + Shift + P.
                </span>
              </div>
              <input
                type="checkbox"
                checked={privacy.discreetMode}
                onChange={(e) => onUpdatePrivacy({ discreetMode: e.target.checked })}
                className="w-4 h-4 mt-1 shrink-0 accent-[var(--violet)]"
              />
            </label>

            <label
              className="p-3.5 border flex items-start justify-between gap-4 cursor-pointer select-none"
              style={{ borderColor: 'var(--rule)', background: 'var(--paper-raised)' }}
            >
              <div>
                <span className="block text-sm font-medium mb-0.5" style={{ color: 'var(--ink)' }}>
                  Auto-clear local cache when signing out
                </span>
                <span className="block text-xs" style={{ color: 'var(--ink-3)' }}>
                  Removes cached entries and custom habits from this browser whenever you sign out of Google.
                </span>
              </div>
              <input
                type="checkbox"
                checked={privacy.clearLocalOnSignOut}
                onChange={(e) => onUpdatePrivacy({ clearLocalOnSignOut: e.target.checked })}
                className="w-4 h-4 mt-1 shrink-0 accent-[var(--violet)]"
              />
            </label>
          </section>

          {/* 04. Encrypted Backup, Redacted Export & Erasure */}
          <section
            aria-labelledby="sp-data-heading"
            className="pt-6 border-t flex flex-col gap-4"
            style={{ borderColor: 'var(--rule)' }}
          >
            <div className="flex items-center gap-2">
              <FileKey2 className="w-4 h-4" style={{ color: 'var(--violet-ink)' }} aria-hidden="true" />
              <h3 id="sp-data-heading" className="font-display text-lg m-0">
                05 · Encrypted backups &amp; data control
              </h3>
            </div>

            {/* Encrypted Export */}
            <form
              onSubmit={handleExportEncrypted}
              className="p-3.5 border flex flex-col gap-2.5"
              style={{ borderColor: 'var(--rule)', background: 'var(--paper-raised)' }}
              noValidate
            >
              <span className="text-xs font-medium" style={{ color: 'var(--ink)' }}>
                Download encrypted backup (AES-256-GCM)
              </span>
              <p className="text-xs m-0" style={{ color: 'var(--ink-3)' }}>
                Encrypts all {entries.length} {entries.length === 1 ? 'entry' : 'entries'} and habits locally before downloading so the file cannot be read without your passphrase.
              </p>
              <div className="flex flex-wrap items-center gap-2">
                <label htmlFor="sp-backup-passphrase" className="sr-only">
                  Backup encryption passphrase
                </label>
                <input
                  id="sp-backup-passphrase"
                  type="password"
                  autoComplete="new-password"
                  value={backupPassphrase}
                  onChange={(e) => setBackupPassphrase(e.target.value)}
                  placeholder="Enter backup passphrase (min 4 chars)"
                  className="folio-input px-3 py-1.5 text-xs flex-1 min-w-[190px]"
                />
                <button
                  type="submit"
                  disabled={backupBusy || entries.length === 0}
                  className="folio-btn-outline !min-h-[34px] text-xs disabled:opacity-40"
                >
                  <Download className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Export encrypted</span>
                </button>
              </div>
            </form>

            {/* Encrypted Restore + Redacted CSV */}
            <div className="flex flex-wrap items-center gap-2.5">
              <input
                ref={fileInputRef}
                type="file"
                accept="application/json,.json"
                onChange={handleSelectBackupFile}
                className="sr-only"
                aria-label="Choose encrypted backup file"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="folio-btn-outline !min-h-[34px] text-xs"
              >
                <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Restore encrypted backup</span>
              </button>

              <button
                type="button"
                disabled={entries.length === 0}
                onClick={handleExportRedactedCsv}
                className="folio-btn-outline !min-h-[34px] text-xs disabled:opacity-40"
              >
                <Download className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Export redacted metrics CSV</span>
              </button>
            </div>

            {pendingBackupRaw && (
              <form
                onSubmit={handleDecryptAndRestore}
                className="p-3.5 border flex flex-col gap-2.5"
                style={{ borderColor: 'var(--violet)', background: 'var(--paper-raised)' }}
              >
                <span className="text-xs font-medium" style={{ color: 'var(--ink)' }}>
                  Decrypt backup: <span className="font-mono-tabular">{pendingBackupName}</span>
                </span>
                <div className="flex flex-wrap items-center gap-2">
                  <label htmlFor="sp-restore-passphrase" className="sr-only">
                    Backup decryption passphrase
                  </label>
                  <input
                    id="sp-restore-passphrase"
                    type="password"
                    value={restorePassphrase}
                    onChange={(e) => setRestorePassphrase(e.target.value)}
                    placeholder="Enter backup passphrase"
                    className="folio-input px-3 py-1.5 text-xs flex-1 min-w-[180px]"
                  />
                  <button type="submit" disabled={backupBusy} className="folio-btn-primary !min-h-[34px] text-xs">
                    <span>{backupBusy ? 'Decrypting…' : 'Decrypt & restore'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setPendingBackupRaw(null);
                      setPendingBackupName('');
                      setRestorePassphrase('');
                    }}
                    className="folio-btn-outline !min-h-[34px] text-xs"
                  >
                    Cancel
                  </button>
                </div>
              </form>
            )}

            {backupFeedback && (
              <p
                role={backupFeedback.type === 'err' ? 'alert' : 'status'}
                className="text-xs m-0"
                style={{
                  color: backupFeedback.type === 'err' ? 'var(--vermilion-ink)' : 'var(--violet-ink)',
                }}
              >
                {backupFeedback.text}
              </p>
            )}

            {/* Data Erasure Zone */}
            <div
              className="pt-4 mt-1 border-t flex flex-col gap-3"
              style={{ borderColor: 'var(--rule)' }}
            >
              <span className="text-xs font-medium" style={{ color: 'var(--ink-2)' }}>
                Permanent data erasure
              </span>

              <div className="flex flex-wrap items-center gap-2.5">
                {!confirmEraseLocal ? (
                  <button
                    type="button"
                    onClick={() => setConfirmEraseLocal(true)}
                    className="folio-btn-outline !min-h-[34px] text-xs"
                    style={{ borderColor: 'var(--vermilion)', color: 'var(--vermilion-ink)' }}
                  >
                    <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Erase local browser data</span>
                  </button>
                ) : (
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        onEraseLocalData();
                        setConfirmEraseLocal(false);
                      }}
                      className="folio-btn-outline !min-h-[34px] text-xs"
                      style={{ borderColor: 'var(--vermilion)', color: 'var(--vermilion-ink)' }}
                    >
                      Confirm erase local data
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmEraseLocal(false)}
                      className="folio-btn-outline !min-h-[34px] text-xs"
                    >
                      Cancel
                    </button>
                  </div>
                )}

                {user && (
                  !confirmEraseCloud ? (
                    <button
                      type="button"
                      onClick={() => setConfirmEraseCloud(true)}
                      className="folio-btn-outline !min-h-[34px] text-xs"
                      style={{ borderColor: 'var(--vermilion)', color: 'var(--vermilion-ink)' }}
                    >
                      <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Delete all cloud entries</span>
                    </button>
                  ) : (
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        disabled={erasingCloud}
                        onClick={() => void handleConfirmEraseCloud()}
                        className="folio-btn-outline !min-h-[34px] text-xs"
                        style={{ borderColor: 'var(--vermilion)', color: 'var(--vermilion-ink)' }}
                      >
                        {erasingCloud ? 'Deleting…' : 'Confirm delete cloud entries'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmEraseCloud(false)}
                        className="folio-btn-outline !min-h-[34px] text-xs"
                      >
                        Cancel
                      </button>
                    </div>
                  )
                )}
              </div>
            </div>
          </section>
        </div>
      </div>
    </dialog>
  );
};
