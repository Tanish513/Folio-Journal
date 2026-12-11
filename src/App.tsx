import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import { auth, googleProvider } from './firebase';
import {
  DEFAULT_HABITS,
  type JournalEntry,
  type ThemeId,
} from './types/journal';
import {
  computeKpis,
  getTodayIso,
  sanitizeEntry,
  sanitizeStringList,
} from './utils/analytics';
import { buildSampleEntries } from './utils/seedData';
import {
  applyThemeToDocument,
  DEFAULT_THEME,
  loadStoredTheme,
  THEMES,
} from './utils/themes';
import {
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
import { loadIntroDismissed, saveIntroDismissed } from './utils/guidePrefs';

export default function App() {
  const todayIso = useMemo(() => getTodayIso(), []);
  const [selectedDate, setSelectedDate] = useState<string>(todayIso);
  const [theme, setTheme] = useState<ThemeId>(() => loadStoredTheme());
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
  const [introDismissed, setIntroDismissed] = useState<boolean>(() => loadIntroDismissed());

  // Sync theme attribute on document root
  useEffect(() => {
    applyThemeToDocument(theme, true);
  }, [theme]);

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
      setControlPanelOpen(false);
    } finally {
      setAuthLoading(false);
    }
  }, []);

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

  const handleJumpToSection = useCallback((sectionId: GuideSectionTarget) => {
    const targetEl = document.getElementById(sectionId);
    if (targetEl) {
      targetEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }, []);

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

  const localUnsyncedCount = useMemo(() => {
    if (!user) return 0;
    const localCustom = loadLocalEntries(todayIso).filter((e) => !e.isSample);
    const cloudDates = new Set(entries.map((e) => e.date));
    return localCustom.filter((e) => !cloudDates.has(e.date)).length;
  }, [user, entries, todayIso]);

  const activeThemeDef = THEMES.find((t) => t.id === theme) ?? THEMES[0];
  const syncModeLabel = !authReady || syncing
    ? 'Syncing…'
    : user
      ? 'Private cloud sync'
      : 'Saved on this device';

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

      <main className="flex-1">
        <TodaySpread
          selectedDate={selectedDate}
          todayIso={todayIso}
          existingEntry={existingEntry}
          habits={habits}
          kpis={kpis}
          themeName={activeThemeDef.name}
          syncModeLabel={syncModeLabel}
          saving={saving}
          introDismissed={introDismissed}
          onSelectDate={setSelectedDate}
          onSaveEntry={handleSaveEntry}
          onDeleteEntry={handleDeleteEntry}
          onAddHabit={handleAddHabit}
          onOpenControlPanel={() => setControlPanelOpen(true)}
          onOpenGuide={() => setGuideOpen(true)}
          onDismissIntro={() => handleSetIntroDismissed(true)}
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
          onSelectDateAndFocus={handleSelectDateAndFocus}
          onDeleteEntry={handleDeleteEntry}
          onClearSampleEntries={handleClearSampleEntries}
          onLoadSampleEntries={handleLoadSampleEntries}
        />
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
            <span>Daily diary, mood &amp; habit tracker</span>
          </div>

          <div className="flex items-center gap-5">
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
        habits={habits}
        user={user}
        authLoading={authLoading}
        localUnsyncedCount={localUnsyncedCount}
        onClose={() => setControlPanelOpen(false)}
        onSelectTheme={handleSelectTheme}
        onAddHabit={handleAddHabit}
        onRemoveHabit={handleRemoveHabit}
        onResetHabits={handleResetHabits}
        onSignIn={() => void handleSignIn()}
        onSignOut={() => void handleSignOut()}
        onImportLocalToCloud={handleImportLocalToCloud}
      />

      <SiteGuideModal
        open={guideOpen}
        introDismissed={introDismissed}
        onClose={() => setGuideOpen(false)}
        onJumpToSection={handleJumpToSection}
        onToggleIntroBanner={handleSetIntroDismissed}
      />
    </div>
  );
}
