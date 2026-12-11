import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import { auth, googleProvider } from './firebase';
import {
  DEFAULT_HABITS,
  type InkNibWeight,
  type JournalEntry,
  type ThemeId,
} from './types/journal';
import {
  computeKpis,
  countPersonalEntries,
  getTodayIso,
  sanitizeEntry,
  sanitizeStringList,
} from './utils/analytics';
import { buildSampleEntries } from './utils/seedData';
import {
  applyInkNibToDocument,
  applyPaperAgingToDocument,
  applyThemeToDocument,
  DEFAULT_THEME,
  INK_NIBS,
  loadStoredInkNib,
  loadStoredPaperAging,
  loadStoredTheme,
  THEMES,
} from './utils/themes';
import {
  clearAllLocalJournalData,
  deleteAllCloudEntries,
  deleteCloudEntry,
  ensureUserProfile,
  fetchCloudEntries,
  loadLocalEntries,
  loadLocalHabits,
  saveLocalEntries,
  saveLocalHabits,
  seedCloudSampleEntries,
  updateUserProfileFields,
  upsertCloudEntry,
} from './services/journalStorage';
import { TopBand } from './components/TopBand';
import { TodaySpread } from './components/TodaySpread';
import { CalendarSpread } from './components/CalendarSpread';
import { TrendsSpread } from './components/TrendsSpread';
import { ArchiveSpread } from './components/ArchiveSpread';
import { ControlPanelModal } from './components/ControlPanelModal';
import { SiteGuideModal, type GuideSectionTarget } from './components/SiteGuideModal';
import { SecurityPrivacyModal } from './components/SecurityPrivacyModal';
import { JournalLockScreen } from './components/JournalLockScreen';
import { MyEntriesDrawer } from './components/MyEntriesDrawer';
import { EntryReaderModal } from './components/EntryReaderModal';
import {
  loadEpigraphCollapsed,
  loadIntroDismissed,
  saveEpigraphCollapsed,
  saveIntroDismissed,
} from './utils/guidePrefs';
import {
  loadLockCredential,
  loadPrivacySettings,
  saveLockCredential,
  savePrivacySettings,
  type PrivacySettings,
  type StoredLockCredential,
} from './utils/privacySecurity';
import { DiaryWorkspace } from './diary/components/DiaryWorkspace';

export default function App() {
  const todayIso = useMemo(() => getTodayIso(), []);
  const [selectedDate, setSelectedDate] = useState<string>(todayIso);
  const [theme, setTheme] = useState<ThemeId>(() => loadStoredTheme());
  const [inkNib, setInkNib] = useState<InkNibWeight>(() => loadStoredInkNib());
  const [paperAging, setPaperAging] = useState<number>(() => loadStoredPaperAging());
  const [habits, setHabits] = useState<string[]>(() => loadLocalHabits());
  const [entries, setEntries] = useState<JournalEntry[]>(() => loadLocalEntries(todayIso));

  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [authLoading, setAuthLoading] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [controlPanelOpen, setControlPanelOpen] = useState(false);
  const [guideOpen, setGuideOpen] = useState(false);
  const [privacyOpen, setPrivacyOpen] = useState(false);
  const [myEntriesOpen, setMyEntriesOpen] = useState(false);
  const [quickReadingState, setQuickReadingState] = useState<{
    date: string;
    personalOnly: boolean;
  } | null>(null);
  const [introDismissed, setIntroDismissed] = useState<boolean>(() => loadIntroDismissed());
  const [epigraphCollapsed, setEpigraphCollapsed] = useState<boolean>(() =>
    loadEpigraphCollapsed()
  );
  const [privacy, setPrivacy] = useState<PrivacySettings>(() => loadPrivacySettings());
  const [lockCredential, setLockCredential] = useState<StoredLockCredential | null>(() =>
    loadLockCredential()
  );
  const [isLocked, setIsLocked] = useState<boolean>(() => loadLockCredential() !== null);
  const [activeSection, setActiveSection] = useState<'journal' | 'diary'>('journal');
  const [pendingNewDiaryDate, setPendingNewDiaryDate] = useState<string | null>(null);
  const [pendingDiaryInvite, setPendingDiaryInvite] = useState<string | null>(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      const code = params.get('diaryInvite');
      return code ? code.trim().toUpperCase() : null;
    } catch {
      return null;
    }
  });
  const [unreadDiarySharedCount, setUnreadDiarySharedCount] = useState(0);

  // If opened with a ?diaryInvite=FOLIO-... link, route straight to Diary and strip query param
  useEffect(() => {
    if (!pendingDiaryInvite) return;
    setActiveSection('diary');
    try {
      const url = new URL(window.location.href);
      url.searchParams.delete('diaryInvite');
      window.history.replaceState({}, '', url.toString());
    } catch {
      // ignore history errors
    }
  }, [pendingDiaryInvite]);

  // Sync theme and fountain ink nib attributes on document root
  useEffect(() => {
    applyThemeToDocument(theme, true);
  }, [theme]);

  useEffect(() => {
    applyInkNibToDocument(inkNib, true);
  }, [inkNib]);

  useEffect(() => {
    applyPaperAgingToDocument(paperAging, true);
  }, [paperAging]);

  // Keyboard shortcuts: Ctrl/Cmd+Shift+P toggles Discreet mode, Ctrl/Cmd+Shift+L locks immediately
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.shiftKey) {
        const key = e.key.toLowerCase();
        if (key === 'p') {
          e.preventDefault();
          setPrivacy((prev) => savePrivacySettings({ ...prev, discreetMode: !prev.discreetMode }));
        } else if (key === 'l' && lockCredential) {
          e.preventDefault();
          setIsLocked(true);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [lockCredential]);

  // Inactivity auto-lock timer when passcode lock is active
  useEffect(() => {
    if (!lockCredential || isLocked || privacy.autoLockMinutes <= 0) return;

    const timeoutMs = privacy.autoLockMinutes * 60_000;
    let timerId = window.setTimeout(() => setIsLocked(true), timeoutMs);

    const resetTimer = () => {
      window.clearTimeout(timerId);
      timerId = window.setTimeout(() => setIsLocked(true), timeoutMs);
    };

    const events: Array<keyof WindowEventMap> = ['pointerdown', 'keydown', 'scroll'];
    for (const evt of events) {
      window.addEventListener(evt, resetTimer, { passive: true });
    }
    return () => {
      window.clearTimeout(timerId);
      for (const evt of events) {
        window.removeEventListener(evt, resetTimer);
      }
    };
  }, [lockCredential, isLocked, privacy.autoLockMinutes]);

  // Lock on browser tab switch / window minimize when opted in
  useEffect(() => {
    if (!lockCredential || !privacy.lockOnTabHide) return;
    const onVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        setIsLocked(true);
      }
    };
    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => document.removeEventListener('visibilitychange', onVisibilityChange);
  }, [lockCredential, privacy.lockOnTabHide]);

  // Listen to Firebase Auth state & hydrate private Firestore journal when signed in
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);

      if (!nextUser) {
        setHabits(loadLocalHabits());
        setEntries(loadLocalEntries(todayIso));
        return;
      }

      setSyncing(true);
      setNotice(null);
      try {
        const profile = await ensureUserProfile(
          nextUser.uid,
          nextUser.displayName || 'Journal Owner',
          loadStoredTheme()
        );
        setTheme(profile.theme || DEFAULT_THEME);
        setHabits(profile.habits.length > 0 ? profile.habits : [...DEFAULT_HABITS]);

        const cloudEntries = await fetchCloudEntries(nextUser.uid);
        setEntries(cloudEntries);
      } catch (err) {
        console.error(err);
        setNotice('Could not reach cloud storage right now. Showing local preview.');
      } finally {
        setSyncing(false);
      }
    });

    return () => unsubscribe();
  }, [todayIso]);

  const handleSignIn = useCallback(async () => {
    setAuthLoading(true);
    setNotice(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Sign-in cancelled.';
      if (!msg.includes('popup-closed-by-user')) {
        setNotice('Google sign-in could not be completed. You can continue writing locally.');
      }
    } finally {
      setAuthLoading(false);
    }
  }, []);

  const handleSignOut = useCallback(async () => {
    setAuthLoading(true);
    try {
      await signOut(auth);
      if (privacy.clearLocalOnSignOut) {
        clearAllLocalJournalData({ keepSeedSentinel: true });
        setEntries([]);
        setHabits([...DEFAULT_HABITS]);
        setNotice('Signed out and cleared local browser cache.');
      }
      setControlPanelOpen(false);
    } finally {
      setAuthLoading(false);
    }
  }, [privacy.clearLocalOnSignOut]);

  const handleSelectTheme = useCallback(
    (nextTheme: ThemeId) => {
      setTheme(nextTheme);
      applyThemeToDocument(nextTheme, true);
      if (user) {
        void updateUserProfileFields(user.uid, { theme: nextTheme });
      }
    },
    [user]
  );

  const handleSelectInkNib = useCallback((nextNib: InkNibWeight) => {
    setInkNib(nextNib);
    applyInkNibToDocument(nextNib, true);
  }, []);

  const handleChangePaperAging = useCallback((nextIntensity: number) => {
    const safe = applyPaperAgingToDocument(nextIntensity, true);
    setPaperAging(safe);
  }, []);

  const handleSaveEntry = useCallback(
    async (draft: JournalEntry) => {
      setSaving(true);
      setNotice(null);
      const clean = sanitizeEntry(draft);
      try {
        if (user) {
          const saved = await upsertCloudEntry(user.uid, clean);
          setEntries((prev) => {
            const others = prev.filter((e) => e.date !== saved.date);
            return [saved, ...others].sort((a, b) => b.date.localeCompare(a.date));
          });
        } else {
          const saved: JournalEntry = {
            ...clean,
            isSample: false,
            updatedAtMs: Date.now(),
            createdAtMs: clean.createdAtMs ?? Date.now(),
          };
          setEntries((prev) => {
            const others = prev.filter((e) => e.date !== saved.date);
            const next = [saved, ...others].sort((a, b) => b.date.localeCompare(a.date));
            saveLocalEntries(next);
            return next;
          });
        }
      } catch (err) {
        console.error(err);
        setNotice('Failed to save entry to cloud. Please try again.');
      } finally {
        setSaving(false);
      }
    },
    [user]
  );

  const handleDeleteEntry = useCallback(
    async (date: string) => {
      setSaving(true);
      setNotice(null);
      try {
        if (user) {
          await deleteCloudEntry(user.uid, date);
        }
        setEntries((prev) => {
          const next = prev.filter((e) => e.date !== date);
          if (!user) saveLocalEntries(next);
          return next;
        });
      } catch (err) {
        console.error(err);
        setNotice('Failed to delete entry.');
      } finally {
        setSaving(false);
      }
    },
    [user]
  );

  const handleUpdateHabits = useCallback(
    async (nextHabits: string[]) => {
      const cleaned = sanitizeStringList(nextHabits, 12);
      if (cleaned.length === 0) return;
      setHabits(cleaned);
      saveLocalHabits(cleaned);
      if (user) {
        await updateUserProfileFields(user.uid, { habits: cleaned });
      }
    },
    [user]
  );

  const handleAddHabit = useCallback(
    async (habitName: string) => {
      await handleUpdateHabits([...habits, habitName]);
    },
    [habits, handleUpdateHabits]
  );

  const handleRemoveHabit = useCallback(
    async (habitName: string) => {
      if (habits.length <= 1) return;
      await handleUpdateHabits(habits.filter((h) => h !== habitName));
    },
    [habits, handleUpdateHabits]
  );

  const handleResetHabits = useCallback(async () => {
    await handleUpdateHabits([...DEFAULT_HABITS]);
  }, [handleUpdateHabits]);

  const handleClearSampleEntries = useCallback(async () => {
    setEntries((prev) => {
      const kept = prev.filter((e) => !e.isSample);
      if (!user) saveLocalEntries(kept);
      return kept;
    });
  }, [user]);

  const handleLoadSampleEntries = useCallback(async () => {
    if (user) {
      setSyncing(true);
      try {
        const seeded = await seedCloudSampleEntries(user.uid, todayIso);
        setEntries((prev) => {
          const byDate = new Map(prev.map((e) => [e.date, e]));
          for (const s of seeded) {
            if (!byDate.has(s.date)) byDate.set(s.date, s);
          }
          return Array.from(byDate.values()).sort((a, b) => b.date.localeCompare(a.date));
        });
      } finally {
        setSyncing(false);
      }
    } else {
      const seeded = buildSampleEntries(todayIso);
      setEntries(seeded);
      saveLocalEntries(seeded);
    }
  }, [user, todayIso]);

  const handleImportLocalToCloud = useCallback(async () => {
    if (!user) return;
    const localEntries = loadLocalEntries(todayIso).filter((e) => !e.isSample);
    if (localEntries.length === 0) return;
    setSyncing(true);
    try {
      for (const item of localEntries.slice(0, 20)) {
        await upsertCloudEntry(user.uid, item);
      }
      const refreshed = await fetchCloudEntries(user.uid);
      setEntries(refreshed);
      setNotice(`Imported ${Math.min(localEntries.length, 20)} local entries into your cloud journal.`);
    } finally {
      setSyncing(false);
    }
  }, [user, todayIso]);

  const handleSelectDateAndFocus = useCallback((iso: string) => {
    setSelectedDate(iso);
    const todayEl = document.getElementById('today');
    if (todayEl) {
      todayEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }, []);

  const handleSetIntroDismissed = useCallback((dismissed: boolean) => {
    setIntroDismissed(saveIntroDismissed(dismissed));
  }, []);

  const handleSetEpigraphCollapsed = useCallback((collapsed: boolean) => {
    setEpigraphCollapsed(saveEpigraphCollapsed(collapsed));
  }, []);

  const handleJumpToSection = useCallback((sectionId: GuideSectionTarget) => {
    if (sectionId === 'diary') {
      setActiveSection('diary');
      window.scrollTo({ top: 0, behavior: 'instant' });
      return;
    }
    setActiveSection('journal');
    window.requestAnimationFrame(() => {
      const targetEl = document.getElementById(sectionId);
      if (targetEl) {
        targetEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    });
  }, []);

  const handleSelectJournalSection = useCallback(
    (sectionId: 'today' | 'calendar' | 'trends' | 'archive') => {
      setActiveSection('journal');
      window.requestAnimationFrame(() => {
        const targetEl = document.getElementById(sectionId);
        if (targetEl) {
          targetEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
      });
    },
    []
  );

  const handleOpenDiaryForDate = useCallback((dateIso: string) => {
    setPendingNewDiaryDate(dateIso);
    setActiveSection('diary');
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, []);

  const handleUpdatePrivacy = useCallback((updates: Partial<PrivacySettings>) => {
    setPrivacy((prev) => savePrivacySettings({ ...prev, ...updates }));
  }, []);

  const handleSetLockCredential = useCallback((cred: StoredLockCredential | null) => {
    saveLockCredential(cred);
    setLockCredential(cred);
    if (!cred) {
      setIsLocked(false);
    }
  }, []);

  const handleLockNow = useCallback(() => {
    if (lockCredential) {
      setPrivacyOpen(false);
      setControlPanelOpen(false);
      setGuideOpen(false);
      setMyEntriesOpen(false);
      setQuickReadingState(null);
      setIsLocked(true);
    }
  }, [lockCredential]);

  const handleEraseLocalData = useCallback(() => {
    clearAllLocalJournalData({ keepSeedSentinel: true });
    if (!user) {
      setEntries([]);
      setHabits([...DEFAULT_HABITS]);
    }
    setNotice('Local browser journal cache erased on this device.');
  }, [user]);

  const handleEraseCloudData = useCallback(async () => {
    if (!user) return;
    setSyncing(true);
    try {
      const removed = await deleteAllCloudEntries(user.uid);
      setEntries([]);
      setNotice(`Permanently deleted ${removed} cloud ${removed === 1 ? 'entry' : 'entries'}.`);
    } catch (err) {
      console.error(err);
      setNotice('Could not delete cloud entries. Please try again.');
    } finally {
      setSyncing(false);
    }
  }, [user]);

  const handleRestoreBackup = useCallback(
    async (restoredEntries: JournalEntry[], restoredHabits: string[]) => {
      if (restoredHabits.length > 0) {
        await handleUpdateHabits(restoredHabits);
      }
      if (user) {
        setSyncing(true);
        try {
          for (const item of restoredEntries.slice(0, 60)) {
            await upsertCloudEntry(user.uid, item);
          }
          const refreshed = await fetchCloudEntries(user.uid);
          setEntries(refreshed);
        } finally {
          setSyncing(false);
        }
      } else {
        setEntries((prev) => {
          const byDate = new Map(prev.map((e) => [e.date, e]));
          for (const item of restoredEntries) {
            byDate.set(item.date, { ...item, isSample: false });
          }
          const merged = Array.from(byDate.values()).sort((a, b) => b.date.localeCompare(a.date));
          saveLocalEntries(merged);
          return merged;
        });
      }
      setNotice(`Restored ${restoredEntries.length} ${restoredEntries.length === 1 ? 'entry' : 'entries'} from encrypted backup.`);
    },
    [user, handleUpdateHabits]
  );

  const handleEmergencyResetLock = useCallback(() => {
    saveLockCredential(null);
    setLockCredential(null);
    setIsLocked(false);
    clearAllLocalJournalData({ keepSeedSentinel: true });
    if (!user) {
      setEntries([]);
      setHabits([...DEFAULT_HABITS]);
    }
    setNotice('Local journal lock reset and local browser cache cleared.');
  }, [user]);

  const existingEntry = useMemo(
    () => entries.find((e) => e.date === selectedDate) ?? null,
    [entries, selectedDate]
  );

  const kpis = useMemo(
    () => computeKpis(entries, habits, todayIso),
    [entries, habits, todayIso]
  );

  const hasSampleEntries = useMemo(
    () => entries.some((e) => e.isSample),
    [entries]
  );

  const personalEntryCount = useMemo(
    () => countPersonalEntries(entries),
    [entries]
  );

  const quickReadingList = useMemo(() => {
    if (!quickReadingState) return [];
    const scoped = quickReadingState.personalOnly
      ? entries.filter((e) => !e.isSample)
      : entries;
    return [...scoped].sort((a, b) => b.date.localeCompare(a.date));
  }, [entries, quickReadingState]);

  const quickReadingIndex = useMemo(() => {
    if (!quickReadingState) return -1;
    return quickReadingList.findIndex((e) => e.date === quickReadingState.date);
  }, [quickReadingList, quickReadingState]);

  const quickReadingEntry = useMemo(() => {
    if (!quickReadingState) return null;
    if (quickReadingIndex >= 0) return quickReadingList[quickReadingIndex];
    return entries.find((e) => e.date === quickReadingState.date) ?? null;
  }, [quickReadingList, entries, quickReadingState, quickReadingIndex]);

  const localUnsyncedCount = useMemo(() => {
    if (!user) return 0;
    const localCustom = loadLocalEntries(todayIso).filter((e) => !e.isSample);
    const cloudDates = new Set(entries.map((e) => e.date));
    return localCustom.filter((e) => !cloudDates.has(e.date)).length;
  }, [user, entries, todayIso]);

  const activeThemeDef = THEMES.find((t) => t.id === theme) ?? THEMES[0];
  const activeNibDef = INK_NIBS.find((n) => n.id === inkNib) ?? INK_NIBS[1];
  const activeThemeDisplayName =
    theme === 'leather-journal'
      ? `${activeThemeDef.name} (${activeNibDef.label} nib)`
      : activeThemeDef.name;
  const syncModeLabel = !authReady || syncing
    ? 'Syncing…'
    : user
      ? 'Private cloud sync'
      : 'Saved on this device';

  // When passcode lock is engaged, do not mount journal entries in the DOM at all
  if (isLocked && lockCredential) {
    return (
      <JournalLockScreen
        credential={lockCredential}
        isSignedIn={Boolean(user)}
        onUnlock={() => setIsLocked(false)}
        onEmergencyReset={handleEmergencyResetLock}
      />
    );
  }

  return (
    <div className="min-h-screen flex flex-col">
      <a
        href="#today"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-[60] focus:px-3 focus:py-2"
        style={{ background: 'var(--ink)', color: 'var(--paper)' }}
      >
        Skip to journal
      </a>

      <TopBand
        user={user}
        authLoading={authLoading}
        activeSection={activeSection}
        unreadDiarySharedCount={unreadDiarySharedCount}
        onSelectJournalSection={handleSelectJournalSection}
        onSelectDiary={() => {
          setActiveSection('diary');
          window.scrollTo({ top: 0, behavior: 'instant' });
        }}
        onSignIn={() => void handleSignIn()}
        onOpenControlPanel={() => setControlPanelOpen(true)}
      />

      {notice && (
        <div
          role="status"
          className="mt-11 py-2.5 border-b text-xs"
          style={{
            background: 'var(--paper-raised)',
            borderColor: 'var(--rule)',
            color: 'var(--ink-2)',
          }}
        >
          <div className="folio-container flex items-center justify-between gap-4">
            <span>{notice}</span>
            <button
              type="button"
              onClick={() => setNotice(null)}
              className="bg-transparent border-0 p-0 text-xs underline cursor-pointer"
              style={{ color: 'var(--ink)' }}
            >
              Dismiss
            </button>
          </div>
        </div>
      )}

      <main className={`flex-1 ${activeSection === 'diary' ? 'pt-11' : ''}`}>
        {activeSection === 'diary' ? (
          <DiaryWorkspace
            user={user}
            journalEntries={entries}
            pendingNewDate={pendingNewDiaryDate}
            onConsumedPendingNewDate={() => setPendingNewDiaryDate(null)}
            pendingInviteCode={pendingDiaryInvite}
            onConsumedPendingInvite={() => setPendingDiaryInvite(null)}
            onUnreadSharedCountChange={setUnreadDiarySharedCount}
          />
        ) : (
          <>
            <TodaySpread
              selectedDate={selectedDate}
              todayIso={todayIso}
              existingEntry={existingEntry}
              habits={habits}
              kpis={kpis}
              themeName={activeThemeDisplayName}
              syncModeLabel={syncModeLabel}
              saving={saving}
              introDismissed={introDismissed}
              epigraphCollapsed={epigraphCollapsed}
              discreetMode={privacy.discreetMode}
              hasPasscodeLock={Boolean(lockCredential)}
              personalEntryCount={personalEntryCount}
              onSelectDate={setSelectedDate}
              onSaveEntry={handleSaveEntry}
              onDeleteEntry={handleDeleteEntry}
              onAddHabit={handleAddHabit}
              onOpenControlPanel={() => setControlPanelOpen(true)}
              onOpenGuide={() => setGuideOpen(true)}
              onOpenPrivacy={() => setPrivacyOpen(true)}
              onOpenMyEntries={() => setMyEntriesOpen(true)}
              onToggleDiscreet={() => handleUpdatePrivacy({ discreetMode: !privacy.discreetMode })}
              onLockNow={handleLockNow}
              onDismissIntro={() => handleSetIntroDismissed(true)}
              onToggleEpigraph={() => handleSetEpigraphCollapsed(!epigraphCollapsed)}
              onWriteInDiary={handleOpenDiaryForDate}
            />

            <CalendarSpread
              entries={entries}
              habits={habits}
              todayIso={todayIso}
              selectedDate={selectedDate}
              onSelectDateAndFocus={handleSelectDateAndFocus}
            />

            <TrendsSpread
              entries={entries}
              habits={habits}
              todayIso={todayIso}
              onSelectDateAndFocus={handleSelectDateAndFocus}
            />

            <ArchiveSpread
              entries={entries}
              habits={habits}
              hasSampleEntries={hasSampleEntries}
              discreetMode={privacy.discreetMode}
              onSelectDateAndFocus={handleSelectDateAndFocus}
              onDeleteEntry={handleDeleteEntry}
              onClearSampleEntries={handleClearSampleEntries}
              onLoadSampleEntries={handleLoadSampleEntries}
            />
          </>
        )}
      </main>

      <footer
        className="py-10 border-t text-xs"
        style={{ borderColor: 'var(--rule)', color: 'var(--ink-3)' }}
      >
        <div className="folio-container flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <span className="font-display text-sm font-semibold" style={{ color: 'var(--ink)' }}>
              Folio Journal
            </span>
            <span aria-hidden="true">·</span>
            <span>Daily journal, live charts &amp; encrypted diary</span>
          </div>

          <div className="flex flex-wrap items-center gap-5">
            <button
              type="button"
              onClick={() => setPrivacyOpen(true)}
              className="bg-transparent border-0 p-0 text-xs underline underline-offset-4 cursor-pointer"
              style={{ color: 'var(--ink-2)' }}
            >
              Security &amp; privacy
            </button>
            <button
              type="button"
              onClick={() => setGuideOpen(true)}
              className="bg-transparent border-0 p-0 text-xs underline underline-offset-4 cursor-pointer"
              style={{ color: 'var(--ink-2)' }}
            >
              Guide
            </button>
            <button
              type="button"
              onClick={() => setControlPanelOpen(true)}
              className="bg-transparent border-0 p-0 text-xs underline underline-offset-4 cursor-pointer"
              style={{ color: 'var(--ink-2)' }}
            >
              Themes &amp; habits
            </button>
            <a
              href="#today"
              className="no-underline hover:underline underline-offset-4"
              style={{ color: 'var(--ink-2)' }}
            >
              Back to top ↑
            </a>
          </div>
        </div>
      </footer>

      <ControlPanelModal
        open={controlPanelOpen}
        theme={theme}
        inkNib={inkNib}
        paperAging={paperAging}
        habits={habits}
        user={user}
        authLoading={authLoading}
        localUnsyncedCount={localUnsyncedCount}
        onClose={() => setControlPanelOpen(false)}
        onSelectTheme={handleSelectTheme}
        onSelectInkNib={handleSelectInkNib}
        onChangePaperAging={handleChangePaperAging}
        onAddHabit={handleAddHabit}
        onRemoveHabit={handleRemoveHabit}
        onResetHabits={handleResetHabits}
        onSignIn={() => void handleSignIn()}
        onSignOut={() => void handleSignOut()}
        onImportLocalToCloud={handleImportLocalToCloud}
        onOpenPrivacy={() => setPrivacyOpen(true)}
      />

      <SiteGuideModal
        open={guideOpen}
        introDismissed={introDismissed}
        epigraphCollapsed={epigraphCollapsed}
        onClose={() => setGuideOpen(false)}
        onJumpToSection={handleJumpToSection}
        onToggleIntroBanner={handleSetIntroDismissed}
        onToggleEpigraph={handleSetEpigraphCollapsed}
      />

      <SecurityPrivacyModal
        open={privacyOpen}
        user={user}
        entries={entries}
        habits={habits}
        privacy={privacy}
        lockCredential={lockCredential}
        onClose={() => setPrivacyOpen(false)}
        onUpdatePrivacy={handleUpdatePrivacy}
        onSetLockCredential={handleSetLockCredential}
        onLockNow={handleLockNow}
        onRestoreBackup={handleRestoreBackup}
        onEraseLocalData={handleEraseLocalData}
        onEraseCloudData={handleEraseCloudData}
      />

      <MyEntriesDrawer
        open={myEntriesOpen}
        entries={entries}
        todayIso={todayIso}
        discreetMode={privacy.discreetMode}
        onClose={() => setMyEntriesOpen(false)}
        onReadEntry={(dateIso, personalOnly) => {
          setMyEntriesOpen(false);
          setQuickReadingState({ date: dateIso, personalOnly });
        }}
        onEditEntry={handleSelectDateAndFocus}
        onOpenDiary={() => {
          setActiveSection('diary');
          window.scrollTo({ top: 0, behavior: 'instant' });
        }}
        onJumpToArchive={() => handleSelectJournalSection('archive')}
      />

      <EntryReaderModal
        entry={quickReadingEntry}
        habits={habits}
        discreetMode={privacy.discreetMode}
        currentIndex={quickReadingIndex}
        totalCount={quickReadingList.length}
        hasNewer={quickReadingIndex > 0}
        hasOlder={quickReadingIndex >= 0 && quickReadingIndex < quickReadingList.length - 1}
        onClose={() => setQuickReadingState(null)}
        onStepNewer={() => {
          if (quickReadingIndex > 0 && quickReadingState) {
            setQuickReadingState({
              ...quickReadingState,
              date: quickReadingList[quickReadingIndex - 1].date,
            });
          }
        }}
        onStepOlder={() => {
          if (
            quickReadingIndex >= 0 &&
            quickReadingIndex < quickReadingList.length - 1 &&
            quickReadingState
          ) {
            setQuickReadingState({
              ...quickReadingState,
              date: quickReadingList[quickReadingIndex + 1].date,
            });
          }
        }}
        onEditEntry={handleSelectDateAndFocus}
        onSelectTag={() => handleSelectJournalSection('archive')}
      />
    </div>
  );
}
