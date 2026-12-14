import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import { auth, googleProvider } from './firebase';
import {
  DEFAULT_HABITS,
  type HogwartsHouse,
  type InkNibWeight,
  type JournalEntry,
  type JournalTabId,
  type LeatherFinish,
  type ThemeId,
  type WizardingLightMode,
} from './types/journal';
import {
  countPersonalEntries,
  getTodayIso,
  sanitizeEntry,
  sanitizeStringList,
} from './utils/analytics';
import {
  buildCloudOfflineFallback,
  reconcileCloudHydration,
  upsertEntryInList,
} from './utils/entrySync';
import { buildSampleEntries } from './utils/seedData';
import {
  applyHogwartsHouseToDocument,
  applyInkNibToDocument,
  applyLeatherFinishToDocument,
  applyPaperAgingToDocument,
  applyThemeToDocument,
  applyWizardingLightModeToDocument,
  DEFAULT_THEME,
  loadStoredHogwartsHouse,
  loadStoredInkNib,
  loadStoredLeatherFinish,
  loadStoredPaperAging,
  loadStoredTheme,
  loadStoredWizardingLightMode,
} from './utils/themes';
import { computeHouseCupStandings, getHogwartsHouseDef } from './utils/hogwarts';
import {
  getSharedHogwartsAudio,
  type HogwartsChimeKind,
} from './utils/ambientAudio';
import {
  getEffectiveWandProfile,
  loadCustomWandConfig,
  loadFocusSessionsCount,
  loadHogwartsAmbiencePref,
  loadHogwartsSfxPref,
  loadWaxSeals,
  saveCustomWandConfig,
  saveFocusSessionsCount,
  saveHogwartsAmbiencePref,
  saveHogwartsSfxPref,
  saveWaxSeals,
  type CustomWandConfig,
  type HogwartsAmbienceSetting,
  type WaxSealMap,
} from './utils/hogwartsExtras';
import {
  applyPaperRulingToDocument,
  applyThemeVariantToDocument,
  getThemeCraftConfig,
  isNonHogwartsTheme,
  loadDayStamps,
  loadPaperRuling,
  loadThemeVariantMap,
  loadWorkspaceAmbiencePref,
  loadWorkspaceChimesPref,
  resolveActiveVariant,
  resolveEffectiveSoundscape,
  saveDayStamps,
  saveThemeVariantMap,
  saveWorkspaceAmbiencePref,
  saveWorkspaceChimesPref,
  toggleDayStampInMap,
  type DayStampMap,
  type PaperRulingId,
  type ThemeAmbienceMode,
} from './utils/themeCraft';
import {
  getHogwartsMarginNote,
  resolveSpellEffect,
  type HogwartsSpellId,
} from './utils/hogwartsSpells';
import {
  clearAllLocalJournalData,
  clearCloudCacheEntries,
  clearLocalPlaintextEntries,
  deleteAllCloudEntries,
  deleteCloudEntry,
  ensureUserProfile,
  fetchCloudEntries,
  loadCloudCacheEntries,
  loadLocalEncryptedRecords,
  loadLocalEntries,
  loadLocalHabits,
  migratePlaintextCloudEntriesToEncrypted,
  pruneLocalSyncedEntries,
  readStoredLocalEntries,
  saveCloudCacheEntries,
  saveLocalEncryptedRecords,
  saveLocalEntries,
  saveLocalHabits,
  seedCloudSampleEntries,
  updateUserProfileFields,
  upsertCloudEntry,
} from './services/journalStorage';
import {
  decryptJournalEntriesFromLocalVault,
  encryptJournalEntriesForLocalVault,
} from './utils/journalCrypto';
import {
  loadDiaryVault,
  LOCAL_DIARY_UID,
  saveDiaryVault,
} from './diary/storage';
import type { DiaryVaultRecord, UnlockedDiarySession } from './diary/types';
import { TopBand } from './components/TopBand';
import { TodaySpread } from './components/TodaySpread';
import { CalendarSpread } from './components/CalendarSpread';
import { TrendsSpread } from './components/TrendsSpread';
import { ArchiveSpread } from './components/ArchiveSpread';
import { ControlPanelModal } from './components/ControlPanelModal';
import { SiteGuideModal, type GuideSectionTarget } from './components/SiteGuideModal';
import { SecurityPrivacyModal } from './components/SecurityPrivacyModal';
import { JournalLockScreen } from './components/JournalLockScreen';
import { JournalVaultGate } from './components/JournalVaultGate';
import { MyEntriesDrawer } from './components/MyEntriesDrawer';
import { EntryReaderModal } from './components/EntryReaderModal';
import { MemoryJarModal } from './components/MemoryJarModal';
import { HouseCupModal } from './components/HouseCupModal';
import { WandStudioModal } from './components/WandStudioModal';
import { DailyProphetModal } from './components/DailyProphetModal';
import { WandLightOverlay, type SpellCastEvent } from './components/WandLightOverlay';
import { WandSpellCaster } from './components/WandSpellCaster';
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
  const [leatherFinish, setLeatherFinish] = useState<LeatherFinish>(() => loadStoredLeatherFinish());
  const [hogwartsHouse, setHogwartsHouse] = useState<HogwartsHouse>(() =>
    loadStoredHogwartsHouse()
  );
  const [wizardingLight, setWizardingLight] = useState<WizardingLightMode>(() =>
    loadStoredWizardingLightMode()
  );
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
  const [memoryJarOpen, setMemoryJarOpen] = useState(false);
  const [houseCupOpen, setHouseCupOpen] = useState(false);
  const [wandStudioOpen, setWandStudioOpen] = useState(false);
  const [dailyProphetOpen, setDailyProphetOpen] = useState(false);
  const [customWand, setCustomWand] = useState<CustomWandConfig | null>(() =>
    loadCustomWandConfig()
  );
  const [waxSeals, setWaxSeals] = useState<WaxSealMap>(() => loadWaxSeals());
  const [focusSessionsCount, setFocusSessionsCount] = useState<number>(() =>
    loadFocusSessionsCount()
  );
  const [themeVariants, setThemeVariants] = useState<Partial<Record<ThemeId, string>>>(() =>
    loadThemeVariantMap()
  );
  const [paperRuling, setPaperRuling] = useState<PaperRulingId>(() => loadPaperRuling());
  const [workspaceAmbience, setWorkspaceAmbience] = useState<ThemeAmbienceMode>(() =>
    loadWorkspaceAmbiencePref()
  );
  const [workspaceChimes, setWorkspaceChimes] = useState<boolean>(() => loadWorkspaceChimesPref());
  const [dayStamps, setDayStamps] = useState<DayStampMap>(() => loadDayStamps());
  const [focusTimerOpen, setFocusTimerOpen] = useState<boolean>(false);
  const [ambiencePlaying, setAmbiencePlaying] = useState<boolean>(false);
  const [hogwartsAmbience, setHogwartsAmbience] = useState<HogwartsAmbienceSetting>(() =>
    loadHogwartsAmbiencePref()
  );
  const [hogwartsSfx, setHogwartsSfx] = useState<boolean>(() => loadHogwartsSfxPref());
  const [wandLightOn, setWandLightOn] = useState<boolean>(() => {
    try {
      const saved = window.localStorage.getItem('folio_wand_light');
      return saved === null ? true : saved === '1';
    } catch {
      return true;
    }
  });
  const [levitating, setLevitating] = useState(false);
  const [lastSpellCast, setLastSpellCast] = useState<SpellCastEvent | null>(null);
  const [lastSpellAnnouncement, setLastSpellAnnouncement] = useState<string | null>(null);
  const [spellsCastCount, setSpellsCastCount] = useState(0);
  const [hogwartsNoteOffset, setHogwartsNoteOffset] = useState(0);
  const levitateTimerRef = useRef<number | null>(null);
  const spellSeqRef = useRef(0);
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
  const [activeJournalTab, setActiveJournalTab] = useState<JournalTabId>('today');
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

  // Unified zero-knowledge Folio Vault state shared across Journal & Private Diary
  const [vault, setVault] = useState<DiaryVaultRecord | null>(null);
  const [vaultLoading, setVaultLoading] = useState<boolean>(true);
  const [vaultSession, setVaultSession] = useState<UnlockedDiarySession | null>(null);
  const [lockedEncryptedCount, setLockedEncryptedCount] = useState<number>(
    () => loadLocalEncryptedRecords().length
  );
  const [migratingE2ee, setMigratingE2ee] = useState<boolean>(false);

  // Refs to prevent stale async auth/cloud sync callbacks from clobbering newly saved entries
  const entriesRef = useRef<JournalEntry[]>(entries);
  entriesRef.current = entries;
  const vaultRef = useRef<DiaryVaultRecord | null>(vault);
  vaultRef.current = vault;
  const vaultSessionRef = useRef<UnlockedDiarySession | null>(vaultSession);
  vaultSessionRef.current = vaultSession;
  const syncSeqRef = useRef(0);
  const prevUidRef = useRef<string | null>(null);
  const sessionSavedDatesRef = useRef<Set<string>>(new Set());

  const commitEntries = useCallback((next: JournalEntry[]) => {
    entriesRef.current = next;
    setEntries(next);
  }, []);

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

  useEffect(() => {
    applyLeatherFinishToDocument(leatherFinish, true);
  }, [leatherFinish]);

  useEffect(() => {
    applyHogwartsHouseToDocument(hogwartsHouse, true);
  }, [hogwartsHouse]);

  useEffect(() => {
    applyWizardingLightModeToDocument(wizardingLight, true);
  }, [wizardingLight]);

  useEffect(() => {
    try {
      window.localStorage.setItem('folio_wand_light', wandLightOn ? '1' : '0');
    } catch {
      // ignore storage errors
    }
  }, [wandLightOn]);

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'hogwarts-archive' && levitating) {
      root.setAttribute('data-spell-leviosa', 'true');
    } else {
      root.removeAttribute('data-spell-leviosa');
    }
  }, [theme, levitating]);

  const activeThemeCraft = useMemo(() => getThemeCraftConfig(theme), [theme]);
  const activeThemeVariant = useMemo(
    () => resolveActiveVariant(theme, themeVariants, leatherFinish),
    [theme, themeVariants, leatherFinish]
  );

  useEffect(() => {
    applyThemeVariantToDocument(theme, activeThemeVariant?.id ?? '');
  }, [theme, activeThemeVariant]);

  useEffect(() => {
    const effectiveRuling: PaperRulingId = activeThemeCraft?.supportsRuling ? paperRuling : 'plain';
    applyPaperRulingToDocument(effectiveRuling, false);
  }, [paperRuling, activeThemeCraft]);

  useEffect(() => {
    if (!ambiencePlaying) {
      getSharedHogwartsAudio().setMode('off');
      return;
    }
    if (theme === 'hogwarts-archive') {
      getSharedHogwartsAudio().setMode(hogwartsAmbience);
      return;
    }
    const resolved = resolveEffectiveSoundscape(theme, workspaceAmbience);
    getSharedHogwartsAudio().setMode(resolved);
  }, [theme, ambiencePlaying, hogwartsAmbience, workspaceAmbience]);

  useEffect(() => {
    if (privacy.discreetMode) {
      document.documentElement.setAttribute('data-discreet', 'true');
    } else {
      document.documentElement.removeAttribute('data-discreet');
    }
  }, [privacy.discreetMode]);

  useEffect(() => {
    return () => {
      if (levitateTimerRef.current !== null) {
        window.clearTimeout(levitateTimerRef.current);
      }
      document.documentElement.removeAttribute('data-spell-leviosa');
      document.documentElement.removeAttribute('data-discreet');
      getSharedHogwartsAudio().setMode('off');
    };
  }, []);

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

  // Listen to Firebase Auth state & hydrate private Firestore journal + unified Folio Vault
  useEffect(() => {
    let cancelled = false;

    const unsubscribe = onAuthStateChanged(auth, async (nextUser) => {
      const seq = ++syncSeqRef.current;
      const isStale = () => cancelled || seq !== syncSeqRef.current;

      setUser(nextUser);
      setAuthReady(true);

      if (!nextUser) {
        const wasSignedIn = prevUidRef.current !== null;
        if (prevUidRef.current) {
          clearCloudCacheEntries(prevUidRef.current);
        }
        prevUidRef.current = null;
        sessionSavedDatesRef.current.clear();
        setSyncing(false);

        if (wasSignedIn) {
          vaultSessionRef.current = null;
          setVaultSession(null);
        }

        setVaultLoading(true);
        const localVault = await loadDiaryVault(LOCAL_DIARY_UID, false).catch(() => null);
        if (isStale()) return;
        vaultRef.current = localVault;
        setVault(localVault);
        setVaultLoading(false);

        const localEncrypted = loadLocalEncryptedRecords();
        if (localVault && !vaultSessionRef.current && localEncrypted.length > 0) {
          setLockedEncryptedCount(localEncrypted.length);
          commitEntries([]);
        } else if (wasSignedIn) {
          setLockedEncryptedCount(localVault ? localEncrypted.length : 0);
          setHabits(loadLocalHabits());
          commitEntries(localEncrypted.length > 0 ? [] : loadLocalEntries(todayIso));
        } else {
          setLockedEncryptedCount(localVault && !vaultSessionRef.current ? localEncrypted.length : 0);
        }
        return;
      }

      const previousUid = prevUidRef.current;
      prevUidRef.current = nextUser.uid;
      if (previousUid !== nextUser.uid) {
        sessionSavedDatesRef.current.clear();
        vaultSessionRef.current = null;
        setVaultSession(null);
      }

      setSyncing(true);
      setVaultLoading(true);
      setNotice(null);

      try {
        const [profile, cloudVault] = await Promise.all([
          ensureUserProfile(
            nextUser.uid,
            nextUser.displayName || 'Journal Owner',
            loadStoredTheme()
          ),
          loadDiaryVault(nextUser.uid, true).catch(() => null),
        ]);
        if (isStale()) return;

        vaultRef.current = cloudVault;
        setVault(cloudVault);
        setVaultLoading(false);

        if (cloudVault) {
          // Never keep plaintext cloud cache in localStorage when a zero-knowledge Vault is configured
          clearCloudCacheEntries(nextUser.uid);
        } else {
          // Optimistically surface cached cloud entries only for non-E2EE accounts
          const cachedForUser = loadCloudCacheEntries(nextUser.uid);
          const storedLocal = readStoredLocalEntries();
          const optimisticEntries = buildCloudOfflineFallback({
            cachedCloudEntries: cachedForUser,
            localEntries: storedLocal,
            currentStateEntries: entriesRef.current,
            sessionSavedDates: sessionSavedDatesRef.current,
          });
          if (optimisticEntries.length > 0) {
            commitEntries(optimisticEntries);
          }
        }

        setTheme(profile.theme || DEFAULT_THEME);
        setHabits(profile.habits.length > 0 ? profile.habits : [...DEFAULT_HABITS]);

        const activeDmk = vaultSessionRef.current?.dmk ?? null;
        const cloudResult = await fetchCloudEntries(nextUser.uid, activeDmk);
        if (isStale()) return;

        setLockedEncryptedCount(cloudResult.lockedEncryptedCount);

        // Only auto-upload unsynced plaintext local entries when no vault is locked
        // (avoids silently uploading plaintext into an E2EE account while its vault is locked)
        const canUploadUnsynced = !cloudVault || Boolean(activeDmk);
        const cloudDates = new Set(cloudResult.entries.map((e) => e.date));
        const unsyncedLocal = canUploadUnsynced
          ? readStoredLocalEntries().filter((e) => !e.isSample && !cloudDates.has(e.date))
          : [];

        const uploaded: JournalEntry[] = [];
        const failedUploads: JournalEntry[] = [];
        for (const item of unsyncedLocal.slice(0, 25)) {
          try {
            const saved = await upsertCloudEntry(nextUser.uid, item, activeDmk);
            if (isStale()) return;
            uploaded.push(saved);
          } catch (uploadErr) {
            console.error('Failed to sync local entry on sign-in:', uploadErr);
            failedUploads.push(item);
          }
        }
        if (isStale()) return;

        if (uploaded.length > 0) {
          pruneLocalSyncedEntries(uploaded.map((u) => u.date));
        }

        const confirmedCloudMap = new Map(cloudResult.entries.map((e) => [e.date, e]));
        for (const u of uploaded) {
          confirmedCloudMap.set(u.date, u);
        }
        const confirmedCloud = Array.from(confirmedCloudMap.values());

        const reconciled = reconcileCloudHydration({
          cloudEntries: confirmedCloud,
          currentStateEntries: entriesRef.current,
          sessionSavedDates: sessionSavedDatesRef.current,
          failedUploadEntries: failedUploads,
        });

        commitEntries(reconciled);
        if (!cloudVault) {
          saveCloudCacheEntries(nextUser.uid, reconciled);
        } else {
          clearCloudCacheEntries(nextUser.uid);
        }

        for (const date of confirmedCloudMap.keys()) {
          sessionSavedDatesRef.current.delete(date);
        }

        if (uploaded.length > 0 && failedUploads.length === 0) {
          setNotice(
            activeDmk
              ? `Encrypted and synced ${uploaded.length} local ${uploaded.length === 1 ? 'entry' : 'entries'} to your private cloud.`
              : `Synced ${uploaded.length} ${uploaded.length === 1 ? 'entry' : 'entries'} from this device to your private cloud journal.`
          );
        } else if (failedUploads.length > 0) {
          setNotice(
            `${failedUploads.length} local ${failedUploads.length === 1 ? 'entry' : 'entries'} could not sync to the cloud yet and remain visible on this device.`
          );
        }
      } catch (err) {
        if (isStale()) return;
        console.error(err);
        setVaultLoading(false);
        const fallback = buildCloudOfflineFallback({
          cachedCloudEntries: loadCloudCacheEntries(nextUser.uid),
          localEntries: readStoredLocalEntries(),
          currentStateEntries: entriesRef.current,
          sessionSavedDates: sessionSavedDatesRef.current,
        });
        commitEntries(fallback);
        setNotice('Could not reach cloud storage right now. Showing entries saved on this device.');
      } finally {
        if (!isStale()) {
          setSyncing(false);
        }
      }
    });

    return () => {
      cancelled = true;
      unsubscribe();
    };
  }, [todayIso, commitEntries]);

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
        commitEntries([]);
        setHabits([...DEFAULT_HABITS]);
        setNotice('Signed out and cleared local browser cache.');
      }
      setControlPanelOpen(false);
    } finally {
      setAuthLoading(false);
    }
  }, [privacy.clearLocalOnSignOut, commitEntries]);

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

  const handleSelectLeatherFinish = useCallback((nextFinish: LeatherFinish) => {
    const safe = applyLeatherFinishToDocument(nextFinish, true);
    setLeatherFinish(safe);
    setThemeVariants((prev) => {
      const next = { ...prev, 'leather-journal': safe };
      saveThemeVariantMap(next);
      return next;
    });
  }, []);

  const handleSelectThemeVariant = useCallback((targetTheme: ThemeId, variantId: string) => {
    if (targetTheme === 'leather-journal') {
      const safe = applyLeatherFinishToDocument(variantId as LeatherFinish, true);
      setLeatherFinish(safe);
      setThemeVariants((prev) => {
        const next = { ...prev, 'leather-journal': safe };
        saveThemeVariantMap(next);
        return next;
      });
      return;
    }
    setThemeVariants((prev) => {
      const next = { ...prev, [targetTheme]: variantId };
      saveThemeVariantMap(next);
      return next;
    });
    if (targetTheme === theme) {
      applyThemeVariantToDocument(targetTheme, variantId);
    }
  }, [theme]);

  const handleSelectPaperRuling = useCallback((nextRuling: PaperRulingId) => {
    const safe = applyPaperRulingToDocument(nextRuling, true);
    setPaperRuling(safe);
  }, []);

  const handleSelectWorkspaceAmbience = useCallback(
    (mode: ThemeAmbienceMode) => {
      setWorkspaceAmbience(mode);
      saveWorkspaceAmbiencePref(mode);
      if (mode === 'off') {
        setAmbiencePlaying(false);
        getSharedHogwartsAudio().setMode('off');
      } else {
        setAmbiencePlaying(true);
        const resolved = resolveEffectiveSoundscape(theme, mode);
        getSharedHogwartsAudio().setMode(resolved);
      }
    },
    [theme]
  );

  const handleToggleThemeAmbienceQuick = useCallback(() => {
    if (ambiencePlaying && workspaceAmbience !== 'off') {
      handleSelectWorkspaceAmbience('off');
    } else {
      handleSelectWorkspaceAmbience(workspaceAmbience === 'off' ? 'auto' : workspaceAmbience);
    }
  }, [ambiencePlaying, workspaceAmbience, handleSelectWorkspaceAmbience]);

  const handleToggleWorkspaceChimes = useCallback(() => {
    setWorkspaceChimes((prev) => {
      const next = !prev;
      saveWorkspaceChimesPref(next);
      if (next && activeThemeCraft) {
        getSharedHogwartsAudio().playThemeChime(activeThemeCraft.chimeProfile, 'task');
      }
      return next;
    });
  }, [activeThemeCraft]);

  const handleSelectHogwartsHouse = useCallback((nextHouse: HogwartsHouse) => {
    const safe = applyHogwartsHouseToDocument(nextHouse, true);
    setHogwartsHouse(safe);
  }, []);

  const handleSelectWizardingLight = useCallback((nextMode: WizardingLightMode) => {
    const safe = applyWizardingLightModeToDocument(nextMode, true);
    setWizardingLight(safe);
  }, []);

  const playHogwartsChime = useCallback(
    (kind: HogwartsChimeKind) => {
      if (theme === 'hogwarts-archive' && hogwartsSfx) {
        getSharedHogwartsAudio().playChime(kind);
      }
    },
    [theme, hogwartsSfx]
  );

  const handleTaskCompletedFeedback = useCallback(() => {
    if (theme === 'hogwarts-archive') {
      playHogwartsChime('task');
    } else if (workspaceChimes && activeThemeCraft) {
      getSharedHogwartsAudio().playThemeChime(activeThemeCraft.chimeProfile, 'task');
    }
  }, [theme, playHogwartsChime, workspaceChimes, activeThemeCraft]);

  const handleSelectHogwartsAmbience = useCallback((next: HogwartsAmbienceSetting) => {
    setHogwartsAmbience(next);
    saveHogwartsAmbiencePref(next);
    setAmbiencePlaying(next !== 'off');
    getSharedHogwartsAudio().setMode(next);
  }, []);

  const handleToggleHogwartsSfx = useCallback(() => {
    setHogwartsSfx((prev) => {
      const next = !prev;
      saveHogwartsSfxPref(next);
      if (next && theme === 'hogwarts-archive') {
        getSharedHogwartsAudio().playChime('spell');
      }
      return next;
    });
  }, [theme]);

  const handleSaveCustomWand = useCallback(
    (config: CustomWandConfig | null) => {
      setCustomWand(config);
      saveCustomWandConfig(config);
      playHogwartsChime('spell');
      setNotice(
        config
          ? 'Your custom Ollivanders wand is now bound to your Hogwarts Archive.'
          : 'Restored your House default wand.'
      );
    },
    [playHogwartsChime]
  );

  const handleToggleWaxSealForSelectedDate = useCallback(() => {
    setWaxSeals((prev) => {
      const next = { ...prev };
      if (next[selectedDate]) {
        delete next[selectedDate];
      } else {
        next[selectedDate] = {
          date: selectedDate,
          house: hogwartsHouse,
          sealedAtMs: Date.now(),
        };
        playHogwartsChime('seal');
      }
      saveWaxSeals(next);
      return next;
    });
  }, [selectedDate, hogwartsHouse, playHogwartsChime]);

  const handleToggleDayStampForSelectedDate = useCallback(() => {
    if (!isNonHogwartsTheme(theme)) return;
    setDayStamps((prev) => {
      const { next, stamped } = toggleDayStampInMap(
        prev,
        selectedDate,
        theme,
        activeThemeVariant?.id ?? 'default'
      );
      if (stamped && workspaceChimes && activeThemeCraft) {
        getSharedHogwartsAudio().playThemeChime(activeThemeCraft.chimeProfile, 'stamp');
      }
      saveDayStamps(next);
      return next;
    });
  }, [selectedDate, theme, activeThemeVariant, workspaceChimes, activeThemeCraft]);

  const handleFocusSessionComplete = useCallback(
    (minutes: number) => {
      setFocusSessionsCount((prev) => {
        const next = prev + 1;
        saveFocusSessionsCount(next);
        return next;
      });
      if (theme === 'hogwarts-archive') {
        playHogwartsChime('timer');
        const houseName = getHogwartsHouseDef(hogwartsHouse).name;
        setNotice(
          `Completed ${minutes}-minute Time-Turner sprint · +25 House Cup points awarded to ${houseName}!`
        );
      } else {
        if (workspaceChimes && activeThemeCraft) {
          getSharedHogwartsAudio().playThemeChime(activeThemeCraft.chimeProfile, 'timer');
        }
        setNotice(`Completed ${minutes}-minute focus sprint.`);
      }
    },
    [theme, hogwartsHouse, playHogwartsChime, workspaceChimes, activeThemeCraft]
  );

  const handleToggleWizardingLight = useCallback(() => {
    const nextMode: WizardingLightMode = wizardingLight === 'lumos' ? 'nox' : 'lumos';
    const spellId: HogwartsSpellId = nextMode;
    const outcome = resolveSpellEffect(
      spellId,
      {
        wizardingLight,
        wandLightOn,
        discreetMode: privacy.discreetMode,
      },
      hogwartsHouse
    );
    setWizardingLight(applyWizardingLightModeToDocument(nextMode, true));
    setWandLightOn(true);
    playHogwartsChime('spell');
    spellSeqRef.current += 1;
    setLastSpellCast({
      seq: spellSeqRef.current,
      spellId,
      announcement: outcome.announcement,
    });
    setLastSpellAnnouncement(outcome.announcement);
    setSpellsCastCount((prev) => prev + 1);
  }, [wizardingLight, wandLightOn, privacy.discreetMode, hogwartsHouse, playHogwartsChime]);

  const handleToggleWandLight = useCallback(() => {
    setWandLightOn((prev) => !prev);
  }, []);

  const handleCastSpell = useCallback(
    (spellId: HogwartsSpellId, origin?: { x: number; y: number }) => {
      const outcome = resolveSpellEffect(
        spellId,
        {
          wizardingLight,
          wandLightOn,
          discreetMode: privacy.discreetMode,
        },
        hogwartsHouse
      );

      if (outcome.wizardingLight !== wizardingLight) {
        setWizardingLight(applyWizardingLightModeToDocument(outcome.wizardingLight, true));
      }
      if (outcome.wandLightOn !== wandLightOn) {
        setWandLightOn(outcome.wandLightOn);
      }
      if (outcome.discreetMode !== privacy.discreetMode) {
        setPrivacy((prev) => savePrivacySettings({ ...prev, discreetMode: outcome.discreetMode }));
      }
      let unlockedNote = null;
      if (outcome.cycleMarginNote) {
        const nextOffset = hogwartsNoteOffset + 1;
        setHogwartsNoteOffset(nextOffset);
        unlockedNote = getHogwartsMarginNote(selectedDate, nextOffset);
      }
      if (outcome.levitateMs > 0) {
        setLevitating(false);
        if (levitateTimerRef.current !== null) {
          window.clearTimeout(levitateTimerRef.current);
        }
        window.requestAnimationFrame(() => {
          setLevitating(true);
          levitateTimerRef.current = window.setTimeout(() => {
            setLevitating(false);
            levitateTimerRef.current = null;
          }, outcome.levitateMs);
        });
      }

      playHogwartsChime('spell');
      spellSeqRef.current += 1;
      setLastSpellCast({
        seq: spellSeqRef.current,
        spellId,
        originX: origin?.x,
        originY: origin?.y,
        bannerTitle: outcome.bannerTitle,
        announcement: outcome.announcement,
        unlockedNote,
      });
      setLastSpellAnnouncement(outcome.announcement);
      setSpellsCastCount((prev) => prev + 1);
    },
    [
      wizardingLight,
      wandLightOn,
      privacy.discreetMode,
      hogwartsHouse,
      hogwartsNoteOffset,
      selectedDate,
      playHogwartsChime,
    ]
  );

  const handleSaveEntry = useCallback(
    async (draft: JournalEntry): Promise<{ ok: boolean; error?: string }> => {
      setSaving(true);
      setNotice(null);
      const clean = sanitizeEntry(draft);
      const activeDmk = vaultSessionRef.current?.dmk ?? null;
      try {
        if (user) {
          await ensureUserProfile(
            user.uid,
            user.displayName || 'Journal Owner',
            loadStoredTheme()
          );
          const saved = await upsertCloudEntry(user.uid, clean, activeDmk);
          sessionSavedDatesRef.current.add(saved.date);
          const next = upsertEntryInList(entriesRef.current, saved);
          commitEntries(next);
          if (vaultRef.current) {
            clearCloudCacheEntries(user.uid);
          } else {
            saveCloudCacheEntries(user.uid, next);
          }
          pruneLocalSyncedEntries([saved.date]);
          return { ok: true };
        } else {
          const isLocalE2ee = Boolean(activeDmk && vaultRef.current);
          const saved: JournalEntry = {
            ...clean,
            isSample: false,
            isEncrypted: isLocalE2ee,
            updatedAtMs: Date.now(),
            createdAtMs: clean.createdAtMs ?? Date.now(),
          };
          sessionSavedDatesRef.current.add(saved.date);
          const next = upsertEntryInList(entriesRef.current, saved);
          commitEntries(next);

          if (isLocalE2ee && activeDmk) {
            const encryptedRecords = await encryptJournalEntriesForLocalVault(
              next,
              LOCAL_DIARY_UID,
              activeDmk
            );
            const persisted = saveLocalEncryptedRecords(encryptedRecords);
            clearLocalPlaintextEntries();
            if (!persisted) {
              setNotice(
                'Entry encrypted for this session, but browser storage is full or restricted. Export a backup or sign in to keep it.'
              );
            }
          } else {
            const persisted = saveLocalEntries(next);
            if (!persisted) {
              setNotice(
                'Entry saved for this session, but browser storage is full or restricted. Export a backup or sign in to keep it.'
              );
            }
          }
          return { ok: true };
        }
      } catch (err) {
        console.error(err);
        const message = 'Could not save entry to cloud. Your text is still here—please try again.';
        setNotice(message);
        return { ok: false, error: message };
      } finally {
        setSaving(false);
      }
    },
    [user, commitEntries]
  );

  const handleDeleteEntry = useCallback(
    async (date: string) => {
      setSaving(true);
      setNotice(null);
      try {
        if (user) {
          await deleteCloudEntry(user.uid, date);
        }
        sessionSavedDatesRef.current.delete(date);
        const next = entriesRef.current.filter((e) => e.date !== date);
        commitEntries(next);
        if (user) {
          if (vaultRef.current) {
            clearCloudCacheEntries(user.uid);
          } else {
            saveCloudCacheEntries(user.uid, next);
          }
          pruneLocalSyncedEntries([date]);
        } else if (vaultSessionRef.current && vaultRef.current) {
          const encryptedRecords = await encryptJournalEntriesForLocalVault(
            next,
            LOCAL_DIARY_UID,
            vaultSessionRef.current.dmk
          );
          saveLocalEncryptedRecords(encryptedRecords);
          clearLocalPlaintextEntries();
        } else {
          saveLocalEntries(next);
        }
      } catch (err) {
        console.error(err);
        setNotice('Failed to delete entry.');
      } finally {
        setSaving(false);
      }
    },
    [user, commitEntries]
  );

  // ---- Unified Folio Vault Lifecycle (Shared with Journal & Private Diary) ----

  const handleEncryptExistingEntries = useCallback(async () => {
    const unlocked = vaultSessionRef.current;
    if (!unlocked) return;
    setMigratingE2ee(true);
    setNotice(null);
    try {
      if (user) {
        await ensureUserProfile(
          user.uid,
          user.displayName || 'Journal Owner',
          loadStoredTheme()
        );
        const { migratedCount, failedCount } = await migratePlaintextCloudEntriesToEncrypted(
          user.uid,
          unlocked.dmk
        );
        clearCloudCacheEntries(user.uid);
        const refreshed = await fetchCloudEntries(user.uid, unlocked.dmk);
        commitEntries(refreshed.entries);
        setLockedEncryptedCount(0);
        if (migratedCount > 0) {
          setNotice(
            failedCount > 0
              ? `Encrypted ${migratedCount} cloud entries (${failedCount} could not be encrypted yet).`
              : `Encrypted ${migratedCount} existing cloud ${migratedCount === 1 ? 'entry' : 'entries'} with AES-256-GCM.`
          );
        }
      } else {
        const personal = entriesRef.current
          .filter((e) => !e.isSample)
          .map((e) => ({ ...e, isEncrypted: true }));
        const records = await encryptJournalEntriesForLocalVault(
          personal,
          LOCAL_DIARY_UID,
          unlocked.dmk
        );
        saveLocalEncryptedRecords(records);
        clearLocalPlaintextEntries();
        commitEntries(personal);
        setLockedEncryptedCount(0);
        setNotice(
          records.length > 0
            ? `Encrypted ${records.length} journal ${records.length === 1 ? 'entry' : 'entries'} on-device with AES-256-GCM.`
            : 'End-to-end encryption is active for all new Journal entries.'
        );
      }
    } catch (err) {
      console.error(err);
      setNotice('Could not encrypt existing entries right now. Please try again.');
    } finally {
      setMigratingE2ee(false);
    }
  }, [user, commitEntries]);

  const handleVaultCreated = useCallback(
    async (newVault: DiaryVaultRecord, unlocked: UnlockedDiarySession) => {
      const isCloud = Boolean(user);
      await saveDiaryVault(newVault, isCloud, false);
      vaultRef.current = newVault;
      vaultSessionRef.current = unlocked;
      setVault(newVault);
      setVaultSession(unlocked);
      setVaultLoading(false);

      // Automatically encrypt existing Journal entries so zero plaintext remains in storage
      if (user) {
        clearCloudCacheEntries(user.uid);
        await ensureUserProfile(
          user.uid,
          user.displayName || 'Journal Owner',
          loadStoredTheme()
        );
        const { migratedCount } = await migratePlaintextCloudEntriesToEncrypted(
          user.uid,
          unlocked.dmk
        );
        const refreshed = await fetchCloudEntries(user.uid, unlocked.dmk);
        commitEntries(refreshed.entries);
        setLockedEncryptedCount(0);
        setNotice(
          migratedCount > 0
            ? `End-to-end encryption enabled and ${migratedCount} existing ${migratedCount === 1 ? 'entry' : 'entries'} encrypted.`
            : 'End-to-end encryption enabled for Journal & Private Diary.'
        );
      } else {
        const personal = entriesRef.current
          .filter((e) => !e.isSample)
          .map((e) => ({ ...e, isEncrypted: true }));
        const records = await encryptJournalEntriesForLocalVault(
          personal,
          LOCAL_DIARY_UID,
          unlocked.dmk
        );
        saveLocalEncryptedRecords(records);
        clearLocalPlaintextEntries();
        commitEntries(personal);
        setLockedEncryptedCount(0);
        setNotice(
          records.length > 0
            ? `End-to-end encryption enabled and ${records.length} ${records.length === 1 ? 'entry' : 'entries'} encrypted on-device.`
            : 'End-to-end encryption enabled for Journal & Private Diary.'
        );
      }
    },
    [user, commitEntries]
  );

  const handleVaultUnlocked = useCallback(
    async (unlocked: UnlockedDiarySession, updatedVault?: DiaryVaultRecord) => {
      const isCloud = Boolean(user);
      if (updatedVault) {
        await saveDiaryVault(updatedVault, isCloud, true);
        vaultRef.current = updatedVault;
        setVault(updatedVault);
      }
      vaultSessionRef.current = unlocked;
      setVaultSession(unlocked);

      if (user) {
        setSyncing(true);
        try {
          clearCloudCacheEntries(user.uid);
          const cloudResult = await fetchCloudEntries(user.uid, unlocked.dmk);
          const cloudDates = new Set(cloudResult.entries.map((e) => e.date));
          const unsyncedLocal = readStoredLocalEntries().filter(
            (e) => !e.isSample && !cloudDates.has(e.date)
          );
          const uploaded: JournalEntry[] = [];
          for (const item of unsyncedLocal.slice(0, 25)) {
            try {
              const saved = await upsertCloudEntry(user.uid, item, unlocked.dmk);
              uploaded.push(saved);
            } catch {
              // Keep locally if upload fails
            }
          }
          if (uploaded.length > 0) {
            pruneLocalSyncedEntries(uploaded.map((u) => u.date));
          }
          const byDate = new Map(cloudResult.entries.map((e) => [e.date, e]));
          for (const u of uploaded) byDate.set(u.date, u);
          const merged = Array.from(byDate.values()).sort((a, b) => b.date.localeCompare(a.date));
          commitEntries(merged);
          setLockedEncryptedCount(0);
        } finally {
          setSyncing(false);
        }
      } else {
        const localRecs = loadLocalEncryptedRecords();
        const { entries: decrypted } = await decryptJournalEntriesFromLocalVault(
          localRecs,
          LOCAL_DIARY_UID,
          unlocked.dmk
        );
        const byDate = new Map(decrypted.map((e) => [e.date, e]));
        // Merge any unencrypted personal entries that were still in localStorage
        for (const plain of readStoredLocalEntries()) {
          if (!plain.isSample && !byDate.has(plain.date)) {
            byDate.set(plain.date, { ...plain, isEncrypted: false });
          }
        }
        const merged = Array.from(byDate.values()).sort((a, b) => b.date.localeCompare(a.date));
        commitEntries(merged);
        setLockedEncryptedCount(0);
      }
    },
    [user, commitEntries]
  );

  const handleLockVault = useCallback(() => {
    vaultSessionRef.current = null;
    setVaultSession(null);
    setMyEntriesOpen(false);
    setQuickReadingState(null);
    setMemoryJarOpen(false);

    if (user) {
      clearCloudCacheEntries(user.uid);
      const encryptedInMemory = entriesRef.current.filter((e) => e.isEncrypted).length;
      setLockedEncryptedCount((prev) => Math.max(prev, encryptedInMemory));
      commitEntries(entriesRef.current.filter((e) => !e.isEncrypted));
    } else {
      const localRecs = loadLocalEncryptedRecords();
      setLockedEncryptedCount(localRecs.length);
      if (localRecs.length > 0) {
        commitEntries([]);
      }
    }
  }, [user, commitEntries]);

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
    const kept = entriesRef.current.filter((e) => !e.isSample);
    commitEntries(kept);
    if (!user) saveLocalEntries(kept);
  }, [user, commitEntries]);

  const handleLoadSampleEntries = useCallback(async () => {
    const activeDmk = vaultSessionRef.current?.dmk ?? null;
    if (user) {
      setSyncing(true);
      try {
        const seeded = await seedCloudSampleEntries(user.uid, todayIso, activeDmk);
        const byDate = new Map(entriesRef.current.map((e) => [e.date, e]));
        for (const s of seeded) {
          if (!byDate.has(s.date)) byDate.set(s.date, s);
        }
        const merged = Array.from(byDate.values()).sort((a, b) => b.date.localeCompare(a.date));
        commitEntries(merged);
        if (!vaultRef.current) {
          saveCloudCacheEntries(user.uid, merged);
        }
      } finally {
        setSyncing(false);
      }
    } else {
      const seeded = buildSampleEntries(todayIso);
      const personal = entriesRef.current.filter((e) => !e.isSample);
      const byDate = new Map(seeded.map((e) => [e.date, e]));
      for (const p of personal) byDate.set(p.date, p);
      const merged = Array.from(byDate.values()).sort((a, b) => b.date.localeCompare(a.date));
      commitEntries(merged);
      if (!vaultRef.current) {
        saveLocalEntries(merged);
      }
    }
  }, [user, todayIso, commitEntries]);

  const handleImportLocalToCloud = useCallback(async () => {
    if (!user) return;
    const localEntries = readStoredLocalEntries().filter((e) => !e.isSample);
    if (localEntries.length === 0) return;
    const activeDmk = vaultSessionRef.current?.dmk ?? null;
    setSyncing(true);
    try {
      const uploadedDates: string[] = [];
      for (const item of localEntries.slice(0, 20)) {
        await upsertCloudEntry(user.uid, item, activeDmk);
        uploadedDates.push(item.date);
      }
      pruneLocalSyncedEntries(uploadedDates);
      const refreshed = await fetchCloudEntries(user.uid, activeDmk);
      commitEntries(refreshed.entries);
      if (!vaultRef.current) {
        saveCloudCacheEntries(user.uid, refreshed.entries);
      }
      setNotice(`Imported ${uploadedDates.length} local entries into your cloud journal.`);
    } finally {
      setSyncing(false);
    }
  }, [user, commitEntries]);

  const handleSelectDateAndFocus = useCallback((iso: string) => {
    setSelectedDate(iso);
    setActiveSection('journal');
    setActiveJournalTab('today');
    window.scrollTo({ top: 0, behavior: 'instant' });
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
    setActiveJournalTab(sectionId);
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, []);

  const handleSelectJournalSection = useCallback(
    (sectionId: JournalTabId) => {
      setActiveSection('journal');
      setActiveJournalTab(sectionId);
      window.scrollTo({ top: 0, behavior: 'instant' });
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
      commitEntries([]);
      setHabits([...DEFAULT_HABITS]);
      setLockedEncryptedCount(0);
    }
    setNotice('Local browser journal cache erased on this device.');
  }, [user, commitEntries]);

  const handleEraseCloudData = useCallback(async () => {
    if (!user) return;
    setSyncing(true);
    try {
      const removed = await deleteAllCloudEntries(user.uid);
      sessionSavedDatesRef.current.clear();
      commitEntries([]);
      clearCloudCacheEntries(user.uid);
      setLockedEncryptedCount(0);
      setNotice(`Permanently deleted ${removed} cloud ${removed === 1 ? 'entry' : 'entries'}.`);
    } catch (err) {
      console.error(err);
      setNotice('Could not delete cloud entries. Please try again.');
    } finally {
      setSyncing(false);
    }
  }, [user, commitEntries]);

  const handleRestoreBackup = useCallback(
    async (restoredEntries: JournalEntry[], restoredHabits: string[]) => {
      if (restoredHabits.length > 0) {
        await handleUpdateHabits(restoredHabits);
      }
      const activeDmk = vaultSessionRef.current?.dmk ?? null;
      if (user) {
        setSyncing(true);
        try {
          for (const item of restoredEntries.slice(0, 60)) {
            await upsertCloudEntry(user.uid, item, activeDmk);
          }
          const refreshed = await fetchCloudEntries(user.uid, activeDmk);
          commitEntries(refreshed.entries);
          if (!vaultRef.current) {
            saveCloudCacheEntries(user.uid, refreshed.entries);
          }
        } finally {
          setSyncing(false);
        }
      } else {
        const isLocalE2ee = Boolean(activeDmk && vaultRef.current);
        const byDate = new Map(entriesRef.current.map((e) => [e.date, e]));
        for (const item of restoredEntries) {
          byDate.set(item.date, { ...item, isSample: false, isEncrypted: isLocalE2ee });
        }
        const merged = Array.from(byDate.values()).sort((a, b) => b.date.localeCompare(a.date));
        commitEntries(merged);
        if (isLocalE2ee && activeDmk) {
          const encryptedRecords = await encryptJournalEntriesForLocalVault(
            merged,
            LOCAL_DIARY_UID,
            activeDmk
          );
          saveLocalEncryptedRecords(encryptedRecords);
          clearLocalPlaintextEntries();
        } else {
          saveLocalEntries(merged);
        }
      }
      setNotice(`Restored ${restoredEntries.length} ${restoredEntries.length === 1 ? 'entry' : 'entries'} from encrypted backup.`);
    },
    [user, handleUpdateHabits, commitEntries]
  );

  const handleEmergencyResetLock = useCallback(() => {
    saveLockCredential(null);
    setLockCredential(null);
    setIsLocked(false);
    clearAllLocalJournalData({ keepSeedSentinel: true });
    if (!user) {
      commitEntries([]);
      setHabits([...DEFAULT_HABITS]);
    }
    setNotice('Local journal lock reset and local browser cache cleared.');
  }, [user, commitEntries]);

  const existingEntry = useMemo(
    () => entries.find((e) => e.date === selectedDate) ?? null,
    [entries, selectedDate]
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
    const localCustom = readStoredLocalEntries().filter((e) => !e.isSample);
    const cloudDates = new Set(entries.map((e) => e.date));
    return localCustom.filter((e) => !cloudDates.has(e.date)).length;
  }, [user, entries]);

  const waxSealsCount = useMemo(() => Object.keys(waxSeals).length, [waxSeals]);

  const houseCupSummary = useMemo(
    () =>
      computeHouseCupStandings(entries, habits, todayIso, hogwartsHouse, {
        focusSessionsCount,
        waxSealsCount,
      }),
    [entries, habits, todayIso, hogwartsHouse, focusSessionsCount, waxSealsCount]
  );

  const activeHouseDef = getHogwartsHouseDef(hogwartsHouse);

  const activeWandProfile = useMemo(
    () => getEffectiveWandProfile(hogwartsHouse, customWand),
    [hogwartsHouse, customWand]
  );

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

  const isHogwartsActive = theme === 'hogwarts-archive';

  return (
    <div className="min-h-screen flex flex-col">
      <WandLightOverlay
        isHogwarts={isHogwartsActive}
        house={hogwartsHouse}
        wandLightOn={wandLightOn}
        wizardingLight={wizardingLight}
        tipColor={activeWandProfile.tipGlowHex}
        lastSpellCast={lastSpellCast}
      />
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
        activeJournalTab={activeJournalTab}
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

      {privacy.discreetMode && (
        <div
          role="status"
          data-testid="discreet-mode-banner"
          className={`${notice ? '' : 'mt-11'} py-2 border-b text-xs`}
          style={{
            background: isHogwartsActive
              ? 'color-mix(in srgb, var(--band) 14%, var(--paper-raised))'
              : 'var(--paper-raised)',
            borderColor: isHogwartsActive
              ? 'color-mix(in srgb, var(--house-metal, var(--violet)) 55%, var(--rule))'
              : 'var(--rule)',
            color: 'var(--ink)',
          }}
        >
          <div className="folio-container flex flex-wrap items-center justify-between gap-3">
            <span className="font-medium">
              {isHogwartsActive
                ? 'Mischief Managed — Parchment ink is veiled from prying eyes.'
                : 'Discreet mode active — journal content is veiled from view.'}
            </span>
            <button
              type="button"
              data-testid="discreet-mode-reveal-btn"
              onClick={() => {
                if (isHogwartsActive) {
                  handleCastSpell('mischief');
                } else {
                  handleUpdatePrivacy({ discreetMode: false });
                }
              }}
              className="folio-btn-outline !min-h-[28px] !px-2.5 text-xs whitespace-nowrap"
            >
              {isHogwartsActive ? 'I solemnly swear… (Reveal ink)' : 'Reveal content'}
            </button>
          </div>
        </div>
      )}

      <main className={`flex-1 ${activeSection === 'diary' && !notice && !privacy.discreetMode ? 'pt-11' : ''}`}>
        {activeSection === 'diary' ? (
          <DiaryWorkspace
            user={user}
            journalEntries={entries}
            pendingNewDate={pendingNewDiaryDate}
            onConsumedPendingNewDate={() => setPendingNewDiaryDate(null)}
            pendingInviteCode={pendingDiaryInvite}
            onConsumedPendingInvite={() => setPendingDiaryInvite(null)}
            onUnreadSharedCountChange={setUnreadDiarySharedCount}
            sharedVault={vault}
            sharedSession={vaultSession}
            sharedVaultLoading={vaultLoading}
            onSharedVaultCreated={handleVaultCreated}
            onSharedVaultUnlocked={handleVaultUnlocked}
            onSharedVaultLocked={handleLockVault}
          />
        ) : vault && !vaultSession && lockedEncryptedCount > 0 ? (
          <JournalVaultGate
            vault={vault}
            encryptedCount={lockedEncryptedCount}
            isSignedIn={Boolean(user)}
            onUnlocked={handleVaultUnlocked}
          />
        ) : (
          <div className="max-md:[&_.folio-spread--first]:!pt-5">
            {vault && !vaultSession && (
              <div
                role="status"
                className="mt-11 py-2 border-b text-xs"
                style={{
                  background: 'var(--paper-raised)',
                  borderColor: 'var(--rule)',
                  color: 'var(--ink-2)',
                }}
              >
                <div className="folio-container flex flex-wrap items-center justify-between gap-3">
                  <span>
                    Your Folio Vault is locked — unlock it so new Journal entries save end-to-end encrypted.
                  </span>
                  <button
                    type="button"
                    onClick={() => setPrivacyOpen(true)}
                    className="bg-transparent border-0 p-0 text-xs font-medium underline underline-offset-4 cursor-pointer"
                    style={{ color: 'var(--violet-ink)' }}
                  >
                    Unlock Vault
                  </button>
                </div>
              </div>
            )}
            {/* Mobile-only non-sticky Journal tab strip */}
            <nav
              aria-label="Journal views"
              className="md:hidden mt-11 border-b"
              style={{ background: 'var(--paper-raised)', borderColor: 'var(--rule)' }}
            >
              <div className="folio-container flex items-center justify-between gap-2 py-2.5">
                {(
                  [
                    { id: 'today', label: 'Today' },
                    { id: 'calendar', label: 'Calendar' },
                    { id: 'trends', label: 'Trends' },
                    { id: 'archive', label: 'Archive' },
                  ] as const
                ).map((tab) => {
                  const isActive = activeJournalTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      aria-current={isActive ? 'page' : undefined}
                      onClick={() => handleSelectJournalSection(tab.id)}
                      className="flex-1 py-1.5 text-xs text-center bg-transparent border-0 cursor-pointer whitespace-nowrap"
                      style={{
                        color: isActive ? 'var(--violet-ink)' : 'var(--ink-2)',
                        fontWeight: isActive ? 600 : 400,
                        borderBottom: isActive ? '2px solid var(--violet)' : '2px solid transparent',
                      }}
                    >
                      {tab.label}
                    </button>
                  );
                })}
              </div>
            </nav>

            {activeJournalTab === 'today' && (
              <TodaySpread
                selectedDate={selectedDate}
                todayIso={todayIso}
                existingEntry={existingEntry}
                entries={entries}
                habits={habits}
                isSignedIn={Boolean(user)}
                saving={saving}
                discreetMode={privacy.discreetMode}
                hasPasscodeLock={Boolean(lockCredential)}
                hasEncryptedVault={Boolean(vault)}
                isVaultUnlocked={Boolean(vaultSession)}
                personalEntryCount={personalEntryCount}
                isHogwarts={isHogwartsActive}
                hogwartsHouse={hogwartsHouse}
                hogwartsHouseName={activeHouseDef.name}
                houseCupPoints={houseCupSummary.breakdown.totalPoints}
                wizardingLight={wizardingLight}
                hogwartsNoteOffset={hogwartsNoteOffset}
                waxSeal={waxSeals[selectedDate] ?? null}
                focusSessionsCount={focusSessionsCount}
                themeCraft={activeThemeCraft}
                dayStamp={dayStamps[selectedDate] ?? null}
                focusTimerOpen={focusTimerOpen}
                ambienceActive={ambiencePlaying && workspaceAmbience !== 'off'}
                onToggleFocusTimer={() => setFocusTimerOpen((prev) => !prev)}
                onToggleThemeAmbience={handleToggleThemeAmbienceQuick}
                onToggleDayStamp={handleToggleDayStampForSelectedDate}
                onToggleWaxSeal={handleToggleWaxSealForSelectedDate}
                onFocusSessionComplete={handleFocusSessionComplete}
                onTaskCompleted={handleTaskCompletedFeedback}
                onCycleHogwartsNote={() => setHogwartsNoteOffset((prev) => prev + 1)}
                onSelectDate={setSelectedDate}
                onSaveEntry={handleSaveEntry}
                onDeleteEntry={handleDeleteEntry}
                onAddHabit={handleAddHabit}
                onOpenControlPanel={() => setControlPanelOpen(true)}
                onOpenGuide={() => setGuideOpen(true)}
                onOpenPrivacy={() => setPrivacyOpen(true)}
                onOpenMyEntries={() => setMyEntriesOpen(true)}
                onOpenMemoryJar={() => setMemoryJarOpen(true)}
                onOpenHouseCup={() => setHouseCupOpen(true)}
                onOpenWandStudio={() => setWandStudioOpen(true)}
                onOpenDailyProphet={() => setDailyProphetOpen(true)}
                onToggleWizardingLight={handleToggleWizardingLight}
                onToggleDiscreet={() => handleUpdatePrivacy({ discreetMode: !privacy.discreetMode })}
                onLockNow={handleLockNow}
                onLockVault={handleLockVault}
                onWriteInDiary={handleOpenDiaryForDate}
              />
            )}

            {activeJournalTab === 'calendar' && (
              <CalendarSpread
                entries={entries}
                habits={habits}
                todayIso={todayIso}
                selectedDate={selectedDate}
                isHogwarts={isHogwartsActive}
                waxSeals={waxSeals}
                dayStamps={dayStamps}
                onSelectDateAndFocus={handleSelectDateAndFocus}
              />
            )}

            {activeJournalTab === 'trends' && (
              <TrendsSpread
                entries={entries}
                habits={habits}
                todayIso={todayIso}
                selectedDate={selectedDate}
                isHogwarts={isHogwartsActive}
                onOpenDailyProphet={() => setDailyProphetOpen(true)}
                onSelectDateAndFocus={handleSelectDateAndFocus}
              />
            )}

            {activeJournalTab === 'archive' && (
              <ArchiveSpread
                entries={entries}
                habits={habits}
                hasSampleEntries={hasSampleEntries}
                discreetMode={privacy.discreetMode}
                isHogwarts={isHogwartsActive}
                waxSeals={waxSeals}
                onOpenDailyProphet={() => setDailyProphetOpen(true)}
                onSelectDateAndFocus={handleSelectDateAndFocus}
                onDeleteEntry={handleDeleteEntry}
                onClearSampleEntries={handleClearSampleEntries}
                onLoadSampleEntries={handleLoadSampleEntries}
              />
            )}
          </div>
        )}
      </main>

      {isHogwartsActive && (
        <WandSpellCaster
          house={hogwartsHouse}
          wandProfile={activeWandProfile}
          wizardingLight={wizardingLight}
          wandLightOn={wandLightOn}
          discreetMode={privacy.discreetMode}
          levitating={levitating}
          ambience={hogwartsAmbience}
          sfxEnabled={hogwartsSfx}
          lastAnnouncement={lastSpellAnnouncement}
          spellsCastCount={spellsCastCount}
          onCastSpell={handleCastSpell}
          onToggleWandLight={handleToggleWandLight}
          onSelectAmbience={handleSelectHogwartsAmbience}
          onToggleSfx={handleToggleHogwartsSfx}
          onOpenWandStudio={() => setWandStudioOpen(true)}
        />
      )}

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
            <span>
              {isHogwartsActive
                ? `Hogwarts Archive · ${activeHouseDef.name} Edition · Platform 9¾`
                : 'Daily journal, live charts & encrypted diary'}
            </span>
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
        themeVariants={themeVariants}
        paperRuling={paperRuling}
        workspaceAmbience={ambiencePlaying ? workspaceAmbience : 'off'}
        workspaceChimes={workspaceChimes}
        inkNib={inkNib}
        paperAging={paperAging}
        leatherFinish={leatherFinish}
        hogwartsHouse={hogwartsHouse}
        wizardingLight={wizardingLight}
        wandProfile={activeWandProfile}
        ambience={hogwartsAmbience}
        sfxEnabled={hogwartsSfx}
        habits={habits}
        user={user}
        authLoading={authLoading}
        localUnsyncedCount={localUnsyncedCount}
        onClose={() => setControlPanelOpen(false)}
        onSelectTheme={handleSelectTheme}
        onSelectThemeVariant={handleSelectThemeVariant}
        onSelectPaperRuling={handleSelectPaperRuling}
        onSelectWorkspaceAmbience={handleSelectWorkspaceAmbience}
        onToggleWorkspaceChimes={handleToggleWorkspaceChimes}
        onSelectInkNib={handleSelectInkNib}
        onChangePaperAging={handleChangePaperAging}
        onSelectLeatherFinish={handleSelectLeatherFinish}
        onSelectHogwartsHouse={handleSelectHogwartsHouse}
        onSelectWizardingLight={handleSelectWizardingLight}
        onSelectAmbience={handleSelectHogwartsAmbience}
        onToggleSfx={handleToggleHogwartsSfx}
        onOpenWandStudio={() => setWandStudioOpen(true)}
        onAddHabit={handleAddHabit}
        onRemoveHabit={handleRemoveHabit}
        onResetHabits={handleResetHabits}
        onSignIn={() => void handleSignIn()}
        onSignOut={() => void handleSignOut()}
        onImportLocalToCloud={handleImportLocalToCloud}
        onOpenPrivacy={() => setPrivacyOpen(true)}
      />

      <HouseCupModal
        open={houseCupOpen}
        entries={entries}
        habits={habits}
        todayIso={todayIso}
        selectedHouse={hogwartsHouse}
        focusSessionsCount={focusSessionsCount}
        waxSealsCount={waxSealsCount}
        onSelectHouse={handleSelectHogwartsHouse}
        onOpenSorting={() => setControlPanelOpen(true)}
        onClose={() => setHouseCupOpen(false)}
      />

      <WandStudioModal
        open={wandStudioOpen}
        house={hogwartsHouse}
        currentConfig={customWand}
        onSave={handleSaveCustomWand}
        onClose={() => setWandStudioOpen(false)}
      />

      <DailyProphetModal
        open={dailyProphetOpen}
        entries={entries}
        habits={habits}
        todayIso={todayIso}
        house={hogwartsHouse}
        houseCupSummary={houseCupSummary}
        waxSeals={waxSeals}
        focusSessionsCount={focusSessionsCount}
        onOpenDate={handleSelectDateAndFocus}
        onClose={() => setDailyProphetOpen(false)}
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
        vaultUid={user?.uid || LOCAL_DIARY_UID}
        entries={entries}
        habits={habits}
        privacy={privacy}
        lockCredential={lockCredential}
        vault={vault}
        isVaultUnlocked={Boolean(vaultSession)}
        encryptedEntryCount={
          vaultSession
            ? entries.filter((e) => !e.isSample && e.isEncrypted).length
            : lockedEncryptedCount
        }
        unencryptedEntryCount={
          entries.filter((e) => !e.isSample && !e.isEncrypted).length
        }
        migratingE2ee={migratingE2ee}
        onClose={() => setPrivacyOpen(false)}
        onUpdatePrivacy={handleUpdatePrivacy}
        onSetLockCredential={handleSetLockCredential}
        onLockNow={handleLockNow}
        onVaultCreated={handleVaultCreated}
        onVaultUnlocked={handleVaultUnlocked}
        onLockVault={handleLockVault}
        onEncryptExistingEntries={handleEncryptExistingEntries}
        onRestoreBackup={handleRestoreBackup}
        onEraseLocalData={handleEraseLocalData}
        onEraseCloudData={handleEraseCloudData}
      />

      <MemoryJarModal
        open={memoryJarOpen}
        entries={entries}
        habits={habits}
        isHogwarts={isHogwartsActive}
        onClose={() => setMemoryJarOpen(false)}
        onOpenEntry={(dateIso) => {
          setQuickReadingState({ date: dateIso, personalOnly: false });
        }}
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
