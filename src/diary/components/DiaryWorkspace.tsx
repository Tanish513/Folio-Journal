import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  Plus,
  Lock,
  Search,
  Calendar as CalendarIcon,
  BookOpen,
  Mail,
  Users,
  Download,
  Printer,
  Image as ImageIcon,
  Mic,
  PenTool,
  Sparkles,
  Clock,
  X,
} from 'lucide-react';
import type { JournalEntry } from '../../types/journal';
import {
  decryptForOwner,
  decryptInteractionContent,
  decryptSharedCopy,
  encryptForOwner,
  encryptInteractionContent,
  encryptSharedCopy,
} from '../crypto';
import {
  filterDiaryEntries,
  findOnThisDayEntries,
  getEntryFirstLine,
  groupDiaryEntriesByMonth,
  summarizeMediaFlags,
} from '../browse';
import {
  triggerPrintableDiaryPdf,
  triggerZipDownload,
} from '../export';
import {
  addDiaryFriend,
  deleteEncryptedDiaryEntry,
  getDiaryAutoLockMinutes,
  loadDiaryFriends,
  loadDiaryVault,
  loadEncryptedDiaryEntries,
  loadEntryInteractions,
  loadSeenSharedMap,
  LOCAL_DIARY_UID,
  lookupDiaryInvite,
  markSharedEntrySeen,
  removeDiaryFriend,
  saveDiaryVault,
  saveEncryptedDiaryEntry,
  saveEncryptedInteraction,
  seedSampleCircleFriendIfNeeded,
  setDiaryAutoLockMinutes,
} from '../storage';
import type {
  DecryptedDiaryEntry,
  DiaryAutoLockMinutes,
  DiaryBrowseFilter,
  DiaryEntryPayload,
  DiaryFriend,
  DiaryReaction,
  DiaryReply,
  DiaryShareScope,
  DiaryVaultRecord,
  DiaryVisibility,
  EncryptedDiaryRecord,
  UnlockedDiarySession,
} from '../types';
import { DiarySetupAndUnlock } from './DiarySetupAndUnlock';
import { DiaryEditor } from './DiaryEditor';
import { DiaryCalendar } from './DiaryCalendar';
import { DiaryCirclePanel } from './DiaryCirclePanel';

interface DiaryWorkspaceProps {
  user: User | null;
  journalEntries: JournalEntry[];
  pendingNewDate: string | null;
  onConsumedPendingNewDate: () => void;
  pendingInviteCode: string | null;
  onConsumedPendingInvite: () => void;
  onUnreadSharedCountChange?: (count: number) => void;
  sharedVault?: DiaryVaultRecord | null;
  sharedSession?: UnlockedDiarySession | null;
  sharedVaultLoading?: boolean;
  onSharedVaultCreated?: (vault: DiaryVaultRecord, session: UnlockedDiarySession) => Promise<void> | void;
  onSharedVaultUnlocked?: (session: UnlockedDiarySession, updatedVault?: DiaryVaultRecord) => Promise<void> | void;
  onSharedVaultLocked?: () => void;
}

type DiarySubView = 'timeline' | 'calendar' | 'shared-with-me' | 'circle';

const FILTER_OPTIONS: { id: DiaryBrowseFilter; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'private', label: 'Private' },
  { id: 'shared-by-me', label: 'Shared by me' },
  { id: 'shared-with-me', label: 'Shared with me' },
  { id: 'has-photos', label: 'Has photos' },
  { id: 'has-voice', label: 'Has voice' },
  { id: 'has-sketches', label: 'Has sketches' },
];

function getTodayIso(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export const DiaryWorkspace: React.FC<DiaryWorkspaceProps> = ({
  user,
  journalEntries,
  pendingNewDate,
  onConsumedPendingNewDate,
  pendingInviteCode,
  onConsumedPendingInvite,
  onUnreadSharedCountChange,
  sharedVault,
  sharedSession,
  sharedVaultLoading,
  onSharedVaultCreated,
  onSharedVaultUnlocked,
  onSharedVaultLocked,
}) => {
  const activeUid = user?.uid || LOCAL_DIARY_UID;
  const activeName = user?.displayName || 'Folio Writer';
  const isCloud = Boolean(user);
  const usesSharedVault = sharedVault !== undefined;

  const [loadingVault, setLoadingVault] = useState(usesSharedVault ? Boolean(sharedVaultLoading) : true);
  const [vault, setVault] = useState<DiaryVaultRecord | null>(usesSharedVault ? sharedVault ?? null : null);
  const [session, setSession] = useState<UnlockedDiarySession | null>(sharedSession ?? null);

  const [friends, setFriends] = useState<DiaryFriend[]>([]);
  const [encryptedRecords, setEncryptedRecords] = useState<EncryptedDiaryRecord[]>([]);
  const [entries, setEntries] = useState<DecryptedDiaryEntry[]>([]);
  const [seenSharedMap, setSeenSharedMap] = useState<Record<string, number>>({});

  const [subView, setSubView] = useState<DiarySubView>('timeline');
  const [activeEntryId, setActiveEntryId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [activeFilter, setActiveFilter] = useState<DiaryBrowseFilter>('all');
  const [autoLockMinutes, setAutoLockMinutesState] = useState<DiaryAutoLockMinutes>(() =>
    getDiaryAutoLockMinutes()
  );
  const [exportStatus, setExportStatus] = useState<string | null>(null);
  const [diaryError, setDiaryError] = useState<string | null>(null);
  const [inviteDraftCode, setInviteDraftCode] = useState<string>('');
  const [dismissedNotifyBanner, setDismissedNotifyBanner] = useState(false);

  const lastActivityRef = useRef<number>(Date.now());
  const hydratedSessionRef = useRef<UnlockedDiarySession | null>(null);

  // Map daily journal entries by date for the read-only context strip (display only)
  const journalByDate = useMemo(() => {
    const map = new Map<string, JournalEntry>();
    for (const je of journalEntries) {
      map.set(je.date, je);
    }
    return map;
  }, [journalEntries]);

  // Clear all decrypted content & keys from memory when locking
  const clearLocalDiaryMemory = useCallback(() => {
    hydratedSessionRef.current = null;
    setSession(null);
    setEntries([]);
    setEncryptedRecords([]);
    setActiveEntryId(null);
    setSearchQuery('');
  }, []);

  const lockDiary = useCallback(() => {
    clearLocalDiaryMemory();
    onSharedVaultLocked?.();
  }, [clearLocalDiaryMemory, onSharedVaultLocked]);

  // Keep local mirror aligned with shared unified Folio Vault when provided by App
  useEffect(() => {
    if (!usesSharedVault) return;
    setVault(sharedVault ?? null);
    setLoadingVault(Boolean(sharedVaultLoading));
  }, [usesSharedVault, sharedVault, sharedVaultLoading]);

  // Load vault metadata independently only when DiaryWorkspace is mounted standalone
  useEffect(() => {
    if (usesSharedVault) return;
    let cancelled = false;
    setLoadingVault(true);
    clearLocalDiaryMemory();
    loadDiaryVault(activeUid, isCloud)
      .then((loaded) => {
        if (!cancelled) {
          setVault(loaded);
          setLoadingVault(false);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setVault(null);
          setLoadingVault(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [usesSharedVault, activeUid, isCloud, clearLocalDiaryMemory]);

  // Inactivity auto-lock timer
  useEffect(() => {
    if (!session || autoLockMinutes === 0) return;

    const bump = () => {
      lastActivityRef.current = Date.now();
    };
    const events: (keyof WindowEventMap)[] = ['pointerdown', 'keydown', 'scroll'];
    events.forEach((ev) => window.addEventListener(ev, bump, { passive: true }));

    const interval = window.setInterval(() => {
      const idleMs = Date.now() - lastActivityRef.current;
      if (idleMs >= autoLockMinutes * 60_000) {
        lockDiary();
      }
    }, 10_000);

    return () => {
      events.forEach((ev) => window.removeEventListener(ev, bump));
      window.clearInterval(interval);
    };
  }, [session, autoLockMinutes, lockDiary]);

  // Hydrate & decrypt all diary entries + interactions locally in browser
  const hydrateUnlockedDiary = useCallback(
    async (unlocked: UnlockedDiarySession) => {
      const [loadedFriends, loadedRecords] = await Promise.all([
        loadDiaryFriends(activeUid, isCloud),
        loadEncryptedDiaryEntries(activeUid, isCloud),
      ]);
      const seenMap = loadSeenSharedMap(activeUid);
      setFriends(loadedFriends);
      setEncryptedRecords(loadedRecords);
      setSeenSharedMap(seenMap);

      const friendNameByUid = new Map<string, string>(
        loadedFriends.map((f) => [f.friendUid, f.displayName])
      );

      const decryptedList: DecryptedDiaryEntry[] = [];

      for (const rec of loadedRecords) {
        try {
          const isOwn = rec.ownerUid === activeUid;
          let payload: DiaryEntryPayload;
          let shareKeyBase64: string | undefined;

          if (isOwn) {
            payload = await decryptForOwner(
              rec.ownerCiphertext,
              rec.ownerIv,
              rec.ownerWrappedKey,
              unlocked.dmk
            );
            // If shared and owner wrapped a copy for themselves, unwrap shareKey to read reactions/replies
            if (
              rec.visibility !== 'private' &&
              rec.sharedCiphertext &&
              rec.recipientWrappedKeys[activeUid]
            ) {
              try {
                const sharedDec = await decryptSharedCopy(
                  rec.sharedCiphertext,
                  rec.sharedIv,
                  rec.recipientWrappedKeys[activeUid],
                  unlocked.privateKey
                );
                shareKeyBase64 = sharedDec.shareKeyBase64;
              } catch {
                // Non-fatal
              }
            }
          } else {
            const wrapped = rec.recipientWrappedKeys[activeUid];
            if (!wrapped || rec.visibility === 'private') continue;
            const sharedDec = await decryptSharedCopy(
              rec.sharedCiphertext,
              rec.sharedIv,
              wrapped,
              unlocked.privateKey
            );
            payload = sharedDec.payload;
            shareKeyBase64 = sharedDec.shareKeyBase64;
          }

          // Decrypt reactions & short replies for shared entries ONLY
          const reactions: DiaryReaction[] = [];
          const replies: DiaryReply[] = [];
          if (rec.visibility !== 'private' && shareKeyBase64) {
            const rawInteractions = await loadEntryInteractions(
              activeUid,
              rec.id,
              isCloud,
              rec.ownerUid.startsWith('sample-friend-')
            );
            for (const inter of rawInteractions) {
              try {
                const content = await decryptInteractionContent(
                  inter.ciphertext,
                  inter.iv,
                  shareKeyBase64
                );
                if (inter.kind === 'reaction' && content.emoji) {
                  reactions.push({
                    id: inter.id,
                    authorUid: inter.authorUid,
                    authorName: inter.authorName,
                    emoji: content.emoji,
                    createdAtMs: inter.createdAtMs,
                  });
                } else if (inter.kind === 'reply' && content.text) {
                  replies.push({
                    id: inter.id,
                    authorUid: inter.authorUid,
                    authorName: inter.authorName,
                    text: content.text,
                    createdAtMs: inter.createdAtMs,
                  });
                }
              } catch {
                // Skip unreadable interaction
              }
            }
            replies.sort((a, b) => a.createdAtMs - b.createdAtMs);
          }

          const recipientNames = rec.recipientUids.map(
            (ruid) => friendNameByUid.get(ruid) || 'Circle friend'
          );

          const isUnread = !isOwn && (seenMap[rec.id] || 0) < rec.updatedAtMs;

          decryptedList.push({
            id: rec.id,
            ownerUid: rec.ownerUid,
            ownerName: rec.ownerName,
            isOwn,
            date: payload.date || rec.date,
            title: payload.title || '',
            createdTimeIso: payload.createdTimeIso || new Date(rec.createdAtMs).toISOString(),
            blocks: payload.blocks || [],
            promptUsed: payload.promptUsed,
            visibility: rec.visibility,
            shareScope: rec.shareScope,
            sharedBlockIds: rec.sharedBlockIds,
            recipientUids: rec.recipientUids,
            recipientNames,
            hasPhotos: rec.hasPhotos,
            hasVoice: rec.hasVoice,
            hasSketches: rec.hasSketches,
            createdAtMs: rec.createdAtMs,
            updatedAtMs: rec.updatedAtMs,
            shareKeyBase64,
            isUnread,
            reactions,
            replies,
          });
        } catch {
          // Skip entries that fail decryption gracefully
        }
      }

      decryptedList.sort((a, b) => b.updatedAtMs - a.updatedAtMs);
      setEntries(decryptedList);
    },
    [activeUid, isCloud]
  );

  // Report quiet unread shared count up to TopBand
  const unreadSharedEntries = useMemo(
    () => entries.filter((e) => !e.isOwn && e.isUnread),
    [entries]
  );

  useEffect(() => {
    onUnreadSharedCountChange?.(unreadSharedEntries.length);
  }, [unreadSharedEntries.length, onUnreadSharedCountChange]);

  // Create a new blank entry on a given date
  const createNewEntry = useCallback(
    async (dateStr: string) => {
      if (!session) return;
      const nowMs = Date.now();
      const id = `diary_${nowMs.toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
      const initialBlockId = `blk_${nowMs.toString(36)}_init`;
      const payload: DiaryEntryPayload = {
        title: '',
        date: dateStr,
        createdTimeIso: new Date(nowMs).toISOString(),
        blocks: [{ id: initialBlockId, type: 'text', content: '' }],
      };
      const enc = await encryptForOwner(payload, session.dmk);
      const record: EncryptedDiaryRecord = {
        id,
        ownerUid: activeUid,
        ownerName: activeName,
        date: dateStr,
        visibility: 'private',
        shareScope: 'none',
        sharedBlockIds: [],
        ownerCiphertext: enc.ownerCiphertext,
        ownerIv: enc.ownerIv,
        ownerWrappedKey: enc.ownerWrappedKey,
        sharedCiphertext: '',
        sharedIv: '',
        recipientUids: [],
        recipientWrappedKeys: {},
        hasPhotos: false,
        hasVoice: false,
        hasSketches: false,
        createdAtMs: nowMs,
        updatedAtMs: nowMs,
      };

      setDiaryError(null);
      try {
        await saveEncryptedDiaryEntry(activeUid, record, isCloud, false);
        setEncryptedRecords((prev) => [record, ...prev]);

        const decrypted: DecryptedDiaryEntry = {
          id,
          ownerUid: activeUid,
          ownerName: activeName,
          isOwn: true,
          date: dateStr,
          title: '',
          createdTimeIso: payload.createdTimeIso,
          blocks: payload.blocks,
          visibility: 'private',
          shareScope: 'none',
          sharedBlockIds: [],
          recipientUids: [],
          recipientNames: [],
          hasPhotos: false,
          hasVoice: false,
          hasSketches: false,
          createdAtMs: nowMs,
          updatedAtMs: nowMs,
          reactions: [],
          replies: [],
        };
        setEntries((prev) => [decrypted, ...prev]);
        setActiveEntryId(id);
      } catch (err) {
        console.error(err);
        setDiaryError('Could not create a new diary entry right now. Please try again.');
      }
    },
    [session, activeUid, activeName, isCloud]
  );

  // Triggered when user clicks "Write in diary" on Today spread
  useEffect(() => {
    if (session && pendingNewDate) {
      const targetDate = pendingNewDate;
      onConsumedPendingNewDate();
      void createNewEntry(targetDate);
    }
  }, [session, pendingNewDate, onConsumedPendingNewDate, createNewEntry]);

  // Triggered when user opens an invite URL (?diaryInvite=FOLIO-...)
  useEffect(() => {
    if (session && pendingInviteCode) {
      setInviteDraftCode(pendingInviteCode);
      setSubView('circle');
      setActiveEntryId(null);
      onConsumedPendingInvite();
    }
  }, [session, pendingInviteCode, onConsumedPendingInvite]);

  // Auto-hydrate Diary immediately if the unified Folio Vault was already unlocked from Journal
  useEffect(() => {
    if (!usesSharedVault) return;
    if (!sharedSession) {
      if (hydratedSessionRef.current !== null || session !== null) {
        clearLocalDiaryMemory();
      }
      return;
    }
    if (hydratedSessionRef.current === sharedSession) return;
    hydratedSessionRef.current = sharedSession;
    setSession(sharedSession);
    lastActivityRef.current = Date.now();
    void seedSampleCircleFriendIfNeeded(activeUid, sharedSession.publicKeySpki).then(() =>
      hydrateUnlockedDiary(sharedSession)
    );
  }, [usesSharedVault, sharedSession, session, activeUid, clearLocalDiaryMemory, hydrateUnlockedDiary]);

  const handleVaultCreated = async (
    newVault: DiaryVaultRecord,
    unlocked: UnlockedDiarySession
  ) => {
    if (onSharedVaultCreated) {
      await onSharedVaultCreated(newVault, unlocked);
    } else {
      await saveDiaryVault(newVault, isCloud, false);
    }
    // Seed one optional real-E2EE sample friend & letter when circle is empty so sharing & letters are immediately explorable
    await seedSampleCircleFriendIfNeeded(activeUid, unlocked.publicKeySpki);
    hydratedSessionRef.current = unlocked;
    setVault(newVault);
    setSession(unlocked);
    lastActivityRef.current = Date.now();
    await hydrateUnlockedDiary(unlocked);
  };

  const handleVaultUnlocked = async (
    unlocked: UnlockedDiarySession,
    updatedVault?: DiaryVaultRecord
  ) => {
    if (onSharedVaultUnlocked) {
      await onSharedVaultUnlocked(unlocked, updatedVault);
    } else if (updatedVault) {
      await saveDiaryVault(updatedVault, isCloud, true);
      setVault(updatedVault);
    }
    hydratedSessionRef.current = unlocked;
    setSession(unlocked);
    lastActivityRef.current = Date.now();
    await hydrateUnlockedDiary(unlocked);
  };

  const handleOpenEntry = (entryId: string) => {
    setActiveEntryId(entryId);
    const target = entries.find((e) => e.id === entryId);
    if (target && !target.isOwn && target.isUnread) {
      const nextSeen = markSharedEntrySeen(activeUid, target.id, target.updatedAtMs);
      setSeenSharedMap(nextSeen);
      setEntries((prev) =>
        prev.map((e) => (e.id === entryId ? { ...e, isUnread: false } : e))
      );
    }
  };

  const handleSaveDraft = async (
    entryId: string,
    payload: DiaryEntryPayload,
    mode: 'auto' | 'keep-private' | 'update-shared'
  ) => {
    if (!session) return;
    const existingRec = encryptedRecords.find((r) => r.id === entryId);
    const existingDec = entries.find((e) => e.id === entryId);
    if (!existingRec || !existingDec) return;

    const ownerEnc = await encryptForOwner(payload, session.dmk);
    const mediaFlags = summarizeMediaFlags(payload.blocks);
    const nowMs = Date.now();

    let nextSharedCiphertext = existingRec.sharedCiphertext;
    let nextSharedIv = existingRec.sharedIv;
    let nextWrappedKeys = existingRec.recipientWrappedKeys;
    let nextShareKeyBase64 = existingDec.shareKeyBase64;
    let nextSharedBlockIds = existingRec.sharedBlockIds;

    if (mode === 'update-shared' && existingRec.visibility !== 'private') {
      const blocksToShare =
        existingRec.shareScope === 'all'
          ? payload.blocks
          : payload.blocks.filter((b) => existingRec.sharedBlockIds.includes(b.id));
      nextSharedBlockIds = blocksToShare.map((b) => b.id);
      const recipients = friends
        .filter((f) => existingRec.recipientUids.includes(f.friendUid))
        .map((f) => ({ uid: f.friendUid, publicKeySpki: f.publicKeySpki }));

      const sharedEnc = await encryptSharedCopy({
        payload: { ...payload, blocks: blocksToShare },
        ownerUid: activeUid,
        ownerPublicKeySpki: session.publicKeySpki,
        recipients,
      });
      nextSharedCiphertext = sharedEnc.sharedCiphertext;
      nextSharedIv = sharedEnc.sharedIv;
      nextWrappedKeys = sharedEnc.recipientWrappedKeys;
      nextShareKeyBase64 = sharedEnc.shareKeyBase64;
    }

    const updatedRec: EncryptedDiaryRecord = {
      ...existingRec,
      date: payload.date,
      ownerCiphertext: ownerEnc.ownerCiphertext,
      ownerIv: ownerEnc.ownerIv,
      ownerWrappedKey: ownerEnc.ownerWrappedKey,
      sharedCiphertext: nextSharedCiphertext,
      sharedIv: nextSharedIv,
      sharedBlockIds: nextSharedBlockIds,
      recipientWrappedKeys: nextWrappedKeys,
      ...mediaFlags,
      updatedAtMs: nowMs,
    };

    await saveEncryptedDiaryEntry(activeUid, updatedRec, isCloud, true);
    setEncryptedRecords((prev) => prev.map((r) => (r.id === entryId ? updatedRec : r)));
    setEntries((prev) =>
      prev.map((e) =>
        e.id === entryId
          ? {
              ...e,
              title: payload.title,
              date: payload.date,
              blocks: payload.blocks,
              promptUsed: payload.promptUsed,
              sharedBlockIds: nextSharedBlockIds,
              shareKeyBase64: nextShareKeyBase64,
              hasPrivateUnsharedEdits: mode === 'keep-private' ? true : false,
              ...mediaFlags,
              updatedAtMs: nowMs,
            }
          : e
      )
    );
  };

  const handleUpdateSharing = async (
    entryId: string,
    payload: DiaryEntryPayload,
    options: {
      visibility: DiaryVisibility;
      shareScope: DiaryShareScope;
      sharedBlockIds: string[];
      recipientUids: string[];
    }
  ) => {
    if (!session) return;
    const existingRec = encryptedRecords.find((r) => r.id === entryId);
    const existingDec = entries.find((e) => e.id === entryId);
    if (!existingRec || !existingDec) return;

    const ownerEnc = await encryptForOwner(payload, session.dmk);
    const mediaFlags = summarizeMediaFlags(payload.blocks);
    const nowMs = Date.now();

    let sharedCiphertext = '';
    let sharedIv = '';
    let recipientWrappedKeys: Record<string, string> = {};
    let shareKeyBase64: string | undefined;
    let finalRecipientUids: string[] = [];
    let finalSharedBlockIds: string[] = [];
    let finalShareScope: DiaryShareScope = 'none';

    if (options.visibility !== 'private' && options.recipientUids.length > 0) {
      finalRecipientUids = options.recipientUids;
      finalShareScope = options.shareScope === 'none' ? 'all' : options.shareScope;
      const blocksToShare =
        finalShareScope === 'all'
          ? payload.blocks
          : payload.blocks.filter((b) => options.sharedBlockIds.includes(b.id));
      finalSharedBlockIds = blocksToShare.map((b) => b.id);

      const recipientPubs = friends
        .filter((f) => finalRecipientUids.includes(f.friendUid))
        .map((f) => ({ uid: f.friendUid, publicKeySpki: f.publicKeySpki }));

      const sharedEnc = await encryptSharedCopy({
        payload: { ...payload, blocks: blocksToShare },
        ownerUid: activeUid,
        ownerPublicKeySpki: session.publicKeySpki,
        recipients: recipientPubs,
      });
      sharedCiphertext = sharedEnc.sharedCiphertext;
      sharedIv = sharedEnc.sharedIv;
      recipientWrappedKeys = sharedEnc.recipientWrappedKeys;
      shareKeyBase64 = sharedEnc.shareKeyBase64;
    }

    const updatedRec: EncryptedDiaryRecord = {
      ...existingRec,
      date: payload.date,
      visibility: options.visibility,
      shareScope: finalShareScope,
      sharedBlockIds: finalSharedBlockIds,
      ownerCiphertext: ownerEnc.ownerCiphertext,
      ownerIv: ownerEnc.ownerIv,
      ownerWrappedKey: ownerEnc.ownerWrappedKey,
      sharedCiphertext,
      sharedIv,
      recipientUids: finalRecipientUids,
      recipientWrappedKeys,
      ...mediaFlags,
      updatedAtMs: nowMs,
    };

    await saveEncryptedDiaryEntry(activeUid, updatedRec, isCloud, true);
    setEncryptedRecords((prev) => prev.map((r) => (r.id === entryId ? updatedRec : r)));

    const friendNameMap = new Map(friends.map((f) => [f.friendUid, f.displayName]));
    setEntries((prev) =>
      prev.map((e) =>
        e.id === entryId
          ? {
              ...e,
              title: payload.title,
              date: payload.date,
              blocks: payload.blocks,
              visibility: options.visibility,
              shareScope: finalShareScope,
              sharedBlockIds: finalSharedBlockIds,
              recipientUids: finalRecipientUids,
              recipientNames: finalRecipientUids.map((u) => friendNameMap.get(u) || 'Friend'),
              shareKeyBase64,
              hasPrivateUnsharedEdits: false,
              ...mediaFlags,
              updatedAtMs: nowMs,
            }
          : e
      )
    );
  };

  const handleDeleteEntry = async (entryId: string) => {
    await deleteEncryptedDiaryEntry(activeUid, entryId, isCloud);
    setEncryptedRecords((prev) => prev.filter((r) => r.id !== entryId));
    setEntries((prev) => prev.filter((e) => e.id !== entryId));
    setActiveEntryId(null);
  };

  const handleAddReaction = async (entryId: string, emoji: string) => {
    const target = entries.find((e) => e.id === entryId);
    if (!target || target.visibility === 'private' || !target.shareKeyBase64) return;
    const nowMs = Date.now();
    const id = `rx_${nowMs.toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
    const enc = await encryptInteractionContent({ emoji }, target.shareKeyBase64);
    await saveEncryptedInteraction(
      activeUid,
      {
        id,
        entryId,
        authorUid: activeUid,
        authorName: activeName,
        kind: 'reaction',
        ciphertext: enc.ciphertext,
        iv: enc.iv,
        createdAtMs: nowMs,
      },
      isCloud,
      target.ownerUid.startsWith('sample-friend-')
    );
    setEntries((prev) =>
      prev.map((e) =>
        e.id === entryId
          ? {
              ...e,
              reactions: [
                ...e.reactions,
                { id, authorUid: activeUid, authorName: activeName, emoji, createdAtMs: nowMs },
              ],
            }
          : e
      )
    );
  };

  const handleAddReply = async (entryId: string, text: string) => {
    const target = entries.find((e) => e.id === entryId);
    if (!target || target.visibility === 'private' || !target.shareKeyBase64) return;
    const nowMs = Date.now();
    const id = `rp_${nowMs.toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
    const enc = await encryptInteractionContent({ text }, target.shareKeyBase64);
    await saveEncryptedInteraction(
      activeUid,
      {
        id,
        entryId,
        authorUid: activeUid,
        authorName: activeName,
        kind: 'reply',
        ciphertext: enc.ciphertext,
        iv: enc.iv,
        createdAtMs: nowMs,
      },
      isCloud,
      target.ownerUid.startsWith('sample-friend-')
    );
    setEntries((prev) =>
      prev.map((e) =>
        e.id === entryId
          ? {
              ...e,
              replies: [
                ...e.replies,
                { id, authorUid: activeUid, authorName: activeName, text, createdAtMs: nowMs },
              ],
            }
          : e
      )
    );
  };

  const handleAddFriendByCode = async (codeOrLink: string) => {
    const card = await lookupDiaryInvite(codeOrLink, isCloud);
    if (!card) {
      throw new Error(
        'No invite found for that code. Make sure your friend has set up their Diary and shared their exact FOLIO-XXXX-XXXX code.'
      );
    }
    if (card.uid === activeUid) {
      throw new Error('That is your own invite code.');
    }
    const added = await addDiaryFriend(activeUid, card, isCloud, false);
    setFriends((prev) => [
      ...prev.filter((f) => f.friendUid !== added.friendUid),
      added,
    ]);
  };

  const handleRemoveFriend = async (friend: DiaryFriend) => {
    await removeDiaryFriend(activeUid, friend.friendUid, isCloud, Boolean(friend.isSample));
    setFriends((prev) => prev.filter((f) => f.friendUid !== friend.friendUid));
  };

  const handleExportZip = () => {
    const ownEntries = entries.filter((e) => e.isOwn);
    if (ownEntries.length === 0) {
      setExportStatus('Write at least one diary entry before exporting.');
      window.setTimeout(() => setExportStatus(null), 3000);
      return;
    }
    triggerZipDownload(ownEntries);
    setExportStatus(`Exported ${ownEntries.length} decrypted pages as ZIP (Markdown + media).`);
    window.setTimeout(() => setExportStatus(null), 3500);
  };

  const handleExportPdf = () => {
    const ownEntries = entries.filter((e) => e.isOwn);
    if (ownEntries.length === 0) {
      setExportStatus('Write at least one diary entry before exporting.');
      window.setTimeout(() => setExportStatus(null), 3000);
      return;
    }
    triggerPrintableDiaryPdf(ownEntries);
  };

  // Filtered & grouped entries (all search & filtering runs 100% client-side on decrypted memory)
  const filteredEntries = useMemo(
    () => filterDiaryEntries(entries, activeFilter, searchQuery),
    [entries, activeFilter, searchQuery]
  );

  const monthGroups = useMemo(
    () => groupDiaryEntriesByMonth(filteredEntries),
    [filteredEntries]
  );

  const sharedWithMeEntries = useMemo(
    () =>
      entries
        .filter((e) => !e.isOwn)
        .sort((a, b) => b.updatedAtMs - a.updatedAtMs),
    [entries]
  );

  const onThisDayEntries = useMemo(
    () => findOnThisDayEntries(entries.filter((e) => e.isOwn), getTodayIso()),
    [entries]
  );

  if (loadingVault) {
    return (
      <section className="folio-container py-16 text-center">
        <p className="font-mono-tabular text-[12px] uppercase tracking-[0.08em] text-[var(--ink-3)]">
          Loading encrypted Diary...
        </p>
      </section>
    );
  }

  // Show setup or lock screen until unlocked
  if (!session) {
    return (
      <DiarySetupAndUnlock
        uid={activeUid}
        displayName={activeName}
        vault={vault}
        onVaultCreated={handleVaultCreated}
        onVaultUnlocked={handleVaultUnlocked}
      />
    );
  }

  // Active editor / letter reader view
  const activeEntry = activeEntryId ? entries.find((e) => e.id === activeEntryId) : null;
  if (activeEntry) {
    return (
      <DiaryEditor
        entry={activeEntry}
        journalContextEntry={journalByDate.get(activeEntry.date)}
        friends={friends}
        currentUid={activeUid}
        onBack={() => setActiveEntryId(null)}
        onSaveDraft={handleSaveDraft}
        onUpdateSharing={handleUpdateSharing}
        onDeleteEntry={handleDeleteEntry}
        onAddReaction={handleAddReaction}
        onAddReply={handleAddReply}
      />
    );
  }

  return (
    <section className="folio-container py-10 sm:py-12" aria-label="Personal Encrypted Diary">
      {/* Masthead & Primary Actions */}
      <div className="flex flex-wrap items-end justify-between gap-5 pb-6 border-b border-[var(--rule)]">
        <div>
          <p className="font-mono-tabular text-[11px] uppercase tracking-[0.1em] text-[var(--ink-3)]">
            Personal Diary · End-to-End Encrypted · Private by Default
          </p>
          <h1 className="mt-2 font-display text-4xl sm:text-5xl font-normal tracking-[-0.03em] text-[var(--ink)]">
            The Diary
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            className="folio-btn-primary"
            onClick={() => void createNewEntry(getTodayIso())}
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            New entry
          </button>

          <button type="button" className="folio-btn-outline" onClick={handleExportZip}>
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            Export ZIP
          </button>

          <button type="button" className="folio-btn-outline" onClick={handleExportPdf}>
            <Printer className="w-3.5 h-3.5" aria-hidden="true" />
            Printable PDF
          </button>

          <label className="inline-flex items-center gap-1.5 border border-[var(--rule)] px-2.5 min-h-[36px] text-[12px] text-[var(--ink-2)]">
            <Clock className="w-3.5 h-3.5 text-[var(--ink-3)]" aria-hidden="true" />
            <span className="sr-only">Auto-lock inactivity timeout</span>
            <select
              aria-label="Auto-lock inactivity timeout"
              value={autoLockMinutes}
              onChange={(e) => {
                const val = Number(e.target.value) as DiaryAutoLockMinutes;
                setAutoLockMinutesState(val);
                setDiaryAutoLockMinutes(val);
              }}
              className="bg-transparent text-[var(--ink)] font-mono-tabular text-[12px] focus:outline-none cursor-pointer"
            >
              <option value={0} className="bg-[var(--paper-raised)] text-[var(--ink)]">Auto-lock: Off</option>
              <option value={5} className="bg-[var(--paper-raised)] text-[var(--ink)]">Auto-lock: 5m</option>
              <option value={15} className="bg-[var(--paper-raised)] text-[var(--ink)]">Auto-lock: 15m</option>
              <option value={30} className="bg-[var(--paper-raised)] text-[var(--ink)]">Auto-lock: 30m</option>
            </select>
          </label>

          <button
            type="button"
            className="folio-btn-outline"
            onClick={lockDiary}
            aria-label="Lock diary and clear keys from memory"
          >
            <Lock className="w-3.5 h-3.5" aria-hidden="true" />
            Lock diary
          </button>
        </div>
      </div>

      {diaryError && (
        <div
          role="alert"
          className="mt-4 border px-4 py-2.5 text-[13px] flex items-center justify-between gap-3"
          style={{
            borderColor: 'var(--vermilion)',
            background: 'var(--paper-raised)',
            color: 'var(--vermilion-ink)',
          }}
        >
          <span>{diaryError}</span>
          <button
            type="button"
            onClick={() => setDiaryError(null)}
            className="bg-transparent border-0 p-0 text-xs underline cursor-pointer"
            style={{ color: 'var(--ink)' }}
          >
            Dismiss
          </button>
        </div>
      )}

      {exportStatus && (
        <div
          role="status"
          className="mt-4 border border-[var(--rule)] bg-[var(--paper-raised)] px-4 py-2.5 text-[13px] text-[var(--ink-2)]"
        >
          {exportStatus}
        </div>
      )}

      {/* Quiet in-app notification when a friend shared a page (zero pressure, no streaks) */}
      {!dismissedNotifyBanner && unreadSharedEntries.length > 0 && (
        <div
          data-testid="diary-quiet-share-notification"
          className="mt-5 border border-[var(--band)] bg-[var(--paper-raised)] px-4 py-3 flex flex-wrap items-center justify-between gap-3"
        >
          <div className="flex items-center gap-2.5 text-[14px] text-[var(--ink)]">
            <Mail className="w-4 h-4 text-[var(--band)] shrink-0" aria-hidden="true" />
            <span>
              <strong>{unreadSharedEntries[0].ownerName}</strong> shared{' '}
              {unreadSharedEntries.length === 1
                ? 'a page with you'
                : `${unreadSharedEntries.length} pages with you`}
              .
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              className="folio-btn-outline"
              onClick={() => setSubView('shared-with-me')}
            >
              Open shelf
            </button>
            <button
              type="button"
              onClick={() => setDismissedNotifyBanner(true)}
              className="p-1 text-[var(--ink-3)] hover:text-[var(--ink)] cursor-pointer"
              aria-label="Dismiss notification"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Sub-navigation bar */}
      <div className="mt-6 flex flex-wrap items-center justify-between gap-4">
        <div className="folio-seg-group" role="tablist" aria-label="Diary views">
          <button
            type="button"
            role="tab"
            aria-selected={subView === 'timeline'}
            aria-pressed={subView === 'timeline'}
            className="folio-seg-btn"
            onClick={() => setSubView('timeline')}
          >
            <BookOpen className="w-3.5 h-3.5" aria-hidden="true" />
            Timeline
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={subView === 'calendar'}
            aria-pressed={subView === 'calendar'}
            className="folio-seg-btn"
            onClick={() => setSubView('calendar')}
          >
            <CalendarIcon className="w-3.5 h-3.5" aria-hidden="true" />
            Calendar
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={subView === 'shared-with-me'}
            aria-pressed={subView === 'shared-with-me'}
            className="folio-seg-btn"
            onClick={() => setSubView('shared-with-me')}
          >
            <Mail className="w-3.5 h-3.5" aria-hidden="true" />
            Shared with me
            {unreadSharedEntries.length > 0 && (
              <span
                className="w-2 h-2 inline-block ml-1"
                style={{ background: 'var(--band)' }}
                aria-label="Unread shared entries"
              />
            )}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={subView === 'circle'}
            aria-pressed={subView === 'circle'}
            className="folio-seg-btn"
            onClick={() => setSubView('circle')}
          >
            <Users className="w-3.5 h-3.5" aria-hidden="true" />
            Circle ({friends.length})
          </button>
        </div>

        {subView === 'timeline' && (
          <div className="relative w-full sm:w-72">
            <Search
              className="w-4 h-4 text-[var(--ink-3)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search decrypted pages..."
              className="folio-input pl-9 pr-3 py-1.5 text-[13px]"
            />
          </div>
        )}
      </div>

      {/* Main Content by Sub-View */}
      <div className="mt-8">
        {subView === 'timeline' && (
          <div className="space-y-8">
            {/* On This Day card */}
            {onThisDayEntries.length > 0 && (
              <div
                data-testid="diary-on-this-day"
                className="border border-[var(--rule)] bg-[var(--paper-raised)] p-5"
              >
                <div className="flex items-center gap-2 font-mono-tabular text-[11px] uppercase tracking-[0.09em] text-[var(--violet-ink)]">
                  <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                  On this day · Previous months & years
                </div>
                <div className="mt-3 grid grid-cols-1 md:grid-cols-2 gap-3">
                  {onThisDayEntries.map(({ entry, relationLabel }) => (
                    <button
                      key={entry.id}
                      type="button"
                      onClick={() => handleOpenEntry(entry.id)}
                      className="text-left border border-[var(--rule)] bg-[var(--paper)] p-3.5 hover:border-[var(--ink)] transition-colors cursor-pointer"
                    >
                      <div className="font-mono-tabular text-[11px] text-[var(--ink-3)]">
                        {relationLabel} · {entry.date}
                      </div>
                      <div className="mt-1 font-display text-lg text-[var(--ink)]">
                        {entry.title.trim() || 'Untitled page'}
                      </div>
                      <p className="mt-1 text-[13px] text-[var(--ink-2)] line-clamp-2">
                        {getEntryFirstLine(entry.blocks)}
                      </p>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Filter bar */}
            <div className="folio-seg-group" role="group" aria-label="Filter diary entries">
              {FILTER_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  className="folio-seg-btn"
                  aria-pressed={activeFilter === opt.id}
                  onClick={() => setActiveFilter(opt.id)}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            {/* Monthly Timeline List */}
            {monthGroups.length === 0 ? (
              <div className="border border-[var(--rule)] bg-[var(--paper-raised)] p-10 text-center">
                <p className="font-display text-2xl text-[var(--ink)]">
                  {entries.length === 0
                    ? 'Your diary pages begin here'
                    : 'No pages match this filter'}
                </p>
                <p className="mt-2 text-[14px] text-[var(--ink-2)] max-w-md mx-auto">
                  {entries.length === 0
                    ? 'Write as rarely or as often as you like. Every page is encrypted in your browser and private by default.'
                    : 'Try clearing your search term or switching filters.'}
                </p>
                {entries.length === 0 && (
                  <button
                    type="button"
                    className="mt-5 folio-btn-primary"
                    onClick={() => void createNewEntry(getTodayIso())}
                  >
                    <Plus className="w-4 h-4" aria-hidden="true" />
                    Write your first page
                  </button>
                )}
              </div>
            ) : (
              <div className="space-y-10">
                {monthGroups.map((group) => (
                  <div key={group.monthKey}>
                    <h2 className="font-mono-tabular text-[12px] uppercase tracking-[0.1em] text-[var(--ink-3)] pb-2.5 border-b border-[var(--rule)]">
                      {group.label}
                    </h2>
                    <div className="divide-y divide-[var(--rule)]">
                      {group.entries.map((entry) => {
                        const visualThumbs = entry.blocks
                          .filter((b) => b.type === 'photo' || b.type === 'sketch')
                          .slice(0, 3);
                        const isShared = entry.visibility !== 'private';
                        return (
                          <button
                            key={entry.id}
                            type="button"
                            onClick={() => handleOpenEntry(entry.id)}
                            className={`w-full text-left py-5 px-3 -mx-3 flex flex-col sm:flex-row sm:items-start justify-between gap-4 hover:bg-[var(--paper-raised)] transition-colors cursor-pointer ${
                              isShared ? 'border-l-2 border-[var(--band)] pl-4' : ''
                            }`}
                          >
                            <div className="min-w-0 flex-1">
                              <div className="flex flex-wrap items-center gap-2.5">
                                <time className="font-mono-tabular text-[11px] uppercase tracking-[0.07em] text-[var(--ink-3)]">
                                  {entry.date}
                                </time>
                                {isShared ? (
                                  <span className="font-mono-tabular text-[10px] uppercase tracking-[0.07em] border border-[var(--band)] px-1.5 py-0.5 text-[var(--ink)]">
                                    {entry.isOwn
                                      ? `Shared · ${entry.recipientNames.join(', ')}`
                                      : `From ${entry.ownerName}`}
                                  </span>
                                ) : (
                                  <span className="font-mono-tabular text-[10px] uppercase tracking-[0.07em] text-[var(--ink-3)]">
                                    Private
                                  </span>
                                )}
                              </div>

                              <h3 className="mt-1.5 font-display text-2xl font-normal tracking-[-0.02em] text-[var(--ink)]">
                                {entry.title.trim() || 'Untitled page'}
                              </h3>
                              <p className="mt-1 text-[14px] text-[var(--ink-2)] line-clamp-2 max-w-2xl">
                                {getEntryFirstLine(entry.blocks)}
                              </p>

                              {/* Media indicators */}
                              {(entry.hasPhotos || entry.hasVoice || entry.hasSketches) && (
                                <div className="mt-2.5 flex flex-wrap items-center gap-3 font-mono-tabular text-[11px] text-[var(--ink-3)]">
                                  {entry.hasPhotos && (
                                    <span className="inline-flex items-center gap-1">
                                      <ImageIcon className="w-3 h-3" /> Photo
                                    </span>
                                  )}
                                  {entry.hasVoice && (
                                    <span className="inline-flex items-center gap-1">
                                      <Mic className="w-3 h-3" /> Voice
                                    </span>
                                  )}
                                  {entry.hasSketches && (
                                    <span className="inline-flex items-center gap-1">
                                      <PenTool className="w-3 h-3" /> Sketch
                                    </span>
                                  )}
                                </div>
                              )}
                            </div>

                            {visualThumbs.length > 0 && (
                              <div className="flex items-center gap-2 shrink-0">
                                {visualThumbs.map((blk) =>
                                  blk.type === 'photo' || blk.type === 'sketch' ? (
                                    <img
                                      key={blk.id}
                                      src={blk.dataUrl}
                                      alt=""
                                      className="w-16 h-16 object-cover border border-[var(--rule)] bg-[var(--paper)]"
                                    />
                                  ) : null
                                )}
                              </div>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {subView === 'calendar' && (
          <DiaryCalendar
            entries={entries}
            onOpenEntry={handleOpenEntry}
            onCreateEntryForDate={(d) => void createNewEntry(d)}
          />
        )}

        {subView === 'shared-with-me' && (
          <div>
            <div className="pb-4 mb-6 border-b border-[var(--rule)]">
              <p className="font-mono-tabular text-[11px] uppercase tracking-[0.09em] text-[var(--ink-3)]">
                Letter Shelf · Newest first · End-to-End Encrypted
              </p>
              <h2 className="mt-1 font-display text-2xl font-normal text-[var(--ink)]">
                Pages shared with you
              </h2>
            </div>

            {sharedWithMeEntries.length === 0 ? (
              <div className="border border-[var(--rule)] bg-[var(--paper-raised)] p-10 text-center">
                <p className="font-display text-xl text-[var(--ink)]">
                  No shared letters on your shelf yet
                </p>
                <p className="mt-2 text-[14px] text-[var(--ink-2)] max-w-md mx-auto">
                  When friends in your Circle choose to share a page or selected blocks with you,
                  their letters appear here.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {sharedWithMeEntries.map((letter) => (
                  <button
                    key={letter.id}
                    type="button"
                    onClick={() => handleOpenEntry(letter.id)}
                    className="text-left border border-[var(--rule)] border-t-4 border-t-[var(--band)] bg-[var(--paper-raised)] p-6 sm:p-7 hover:border-[var(--ink)] transition-colors cursor-pointer flex flex-col justify-between min-h-[220px]"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2 font-mono-tabular text-[11px] uppercase tracking-[0.08em] text-[var(--ink-3)]">
                        <span>From {letter.ownerName}</span>
                        <span>{letter.date}</span>
                      </div>
                      <h3 className="mt-3 font-display text-2xl font-normal tracking-[-0.02em] text-[var(--ink)]">
                        {letter.title.trim() || 'A shared note'}
                      </h3>
                      <p className="mt-2 font-display text-[15px] leading-[1.75] text-[var(--ink-2)] line-clamp-3">
                        {getEntryFirstLine(letter.blocks)}
                      </p>
                    </div>

                    <div className="mt-5 pt-3 border-t border-[var(--rule)] flex items-center justify-between text-[12px] text-[var(--ink-3)] font-mono-tabular">
                      <span>
                        {letter.isUnread ? 'Unread letter' : 'Open letter →'}
                      </span>
                      <span>
                        {letter.reactions.length > 0 &&
                          `${letter.reactions.length} ${letter.reactions.length === 1 ? 'reaction' : 'reactions'}`}
                        {letter.reactions.length > 0 && letter.replies.length > 0 && ' · '}
                        {letter.replies.length > 0 &&
                          `${letter.replies.length} ${letter.replies.length === 1 ? 'reply' : 'replies'}`}
                      </span>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {subView === 'circle' && (
          <DiaryCirclePanel
            myInviteCode={session.inviteCode}
            friends={friends}
            initialInviteInput={inviteDraftCode}
            onAddFriendByCode={handleAddFriendByCode}
            onRemoveFriend={handleRemoveFriend}
          />
        )}
      </div>
    </section>
  );
};
