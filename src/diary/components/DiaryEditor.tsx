import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowUp,
  ArrowDown,
  Bold,
  Italic,
  Heading2,
  Quote,
  List,
  Image as ImageIcon,
  Mic,
  PenTool,
  Type,
  Trash2,
  Share2,
  Lock,
  Shuffle,
  X,
  Check,
  Eye,
  Edit3,
  AlertTriangle,
  Send,
  Users,
} from 'lucide-react';
import { MOOD_LABELS, type JournalEntry } from '../../types/journal';
import { DIARY_LIMITS, DIARY_REACTION_EMOJIS } from '../types';
import type {
  DecryptedDiaryEntry,
  DiaryBlock,
  DiaryEntryPayload,
  DiaryFriend,
  DiaryShareScope,
  DiaryVisibility,
} from '../types';
import { pickRandomDiaryPrompt } from '../prompts';
import { compressPhotoInBrowser } from '../media';
import { formatDurationMmSs } from '../browse';
import { RichTextRenderer } from './RichTextRenderer';
import { SketchCanvas } from './SketchCanvas';
import { VoiceRecorderBlock } from './VoiceRecorderBlock';

interface DiaryEditorProps {
  entry: DecryptedDiaryEntry;
  journalContextEntry?: JournalEntry;
  friends: DiaryFriend[];
  currentUid: string;
  onBack: () => void;
  onSaveDraft: (
    entryId: string,
    payload: DiaryEntryPayload,
    mode: 'auto' | 'keep-private' | 'update-shared'
  ) => Promise<void>;
  onUpdateSharing: (
    entryId: string,
    payload: DiaryEntryPayload,
    options: {
      visibility: DiaryVisibility;
      shareScope: DiaryShareScope;
      sharedBlockIds: string[];
      recipientUids: string[];
    }
  ) => Promise<void>;
  onDeleteEntry: (entryId: string) => Promise<void>;
  onAddReaction: (entryId: string, emoji: string) => Promise<void>;
  onAddReply: (entryId: string, text: string) => Promise<void>;
}

function makeBlockId(): string {
  return `blk_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

function formatEditorialDateline(dateStr: string): string {
  const parts = dateStr.split('-').map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return dateStr;
  const d = new Date(parts[0], parts[1] - 1, parts[2]);
  return d.toLocaleDateString(undefined, {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });
}

export const DiaryEditor: React.FC<DiaryEditorProps> = ({
  entry,
  journalContextEntry,
  friends,
  currentUid,
  onBack,
  onSaveDraft,
  onUpdateSharing,
  onDeleteEntry,
  onAddReaction,
  onAddReply,
}) => {
  const isReadOnly = !entry.isOwn;
  const [title, setTitle] = useState(entry.title);
  const [date, setDate] = useState(entry.date);
  const [blocks, setBlocks] = useState<DiaryBlock[]>(
    entry.blocks.length > 0
      ? entry.blocks
      : [{ id: makeBlockId(), type: 'text', content: '' }]
  );
  const [previewMode, setPreviewMode] = useState(isReadOnly);

  // Empty-page hand-written writing prompt (zero AI)
  const [promptText, setPromptText] = useState<string | null>(() => {
    const hasContent =
      entry.title.trim().length > 0 ||
      entry.blocks.some((b) => (b.type === 'text' ? b.content.trim().length > 0 : true));
    return !isReadOnly && !hasContent ? pickRandomDiaryPrompt() : null;
  });

  // Active media composers
  const [showSketchComposer, setShowSketchComposer] = useState(false);
  const [showVoiceComposer, setShowVoiceComposer] = useState(false);
  const [mediaBusy, setMediaBusy] = useState(false);
  const [mediaError, setMediaError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Autosave & shared-edit decision state
  const [saveState, setSaveState] = useState<'idle' | 'saving' | 'saved' | 'error' | 'needs-share-choice'>('idle');
  const dirtyRef = useRef(false);
  const initialMountRef = useRef(true);
  const autosaveTimerRef = useRef<number | null>(null);

  // Sharing panel & confirmation state
  const [showSharePanel, setShowSharePanel] = useState(false);
  const [draftVisibility, setDraftVisibility] = useState<DiaryVisibility>(entry.visibility);
  const [draftScope, setDraftScope] = useState<DiaryShareScope>(
    entry.shareScope === 'none' ? 'all' : entry.shareScope
  );
  const [draftSelectedRecipients, setDraftSelectedRecipients] = useState<string[]>(
    entry.recipientUids
  );
  const [draftSelectedBlocks, setDraftSelectedBlocks] = useState<string[]>(
    entry.sharedBlockIds.length > 0 ? entry.sharedBlockIds : entry.blocks.map((b) => b.id)
  );
  const [pendingShareConfirm, setPendingShareConfirm] = useState<null | {
    action: 'share' | 'unshare';
    visibility: DiaryVisibility;
    shareScope: DiaryShareScope;
    recipientUids: string[];
    recipientNames: string[];
    sharedBlockIds: string[];
  }>(null);
  const [shareBusy, setShareBusy] = useState(false);
  const [unshareNotice, setUnshareNotice] = useState<string | null>(null);

  // Shared-entry reply input
  const [replyText, setReplyText] = useState('');
  const [replyBusy, setReplyBusy] = useState(false);

  // Sync if user switches to a different entry id
  useEffect(() => {
    setTitle(entry.title);
    setDate(entry.date);
    setBlocks(
      entry.blocks.length > 0
        ? entry.blocks
        : [{ id: makeBlockId(), type: 'text', content: '' }]
    );
    setPreviewMode(!entry.isOwn);
    setDraftVisibility(entry.visibility);
    setDraftScope(entry.shareScope === 'none' ? 'all' : entry.shareScope);
    setDraftSelectedRecipients(entry.recipientUids);
    setDraftSelectedBlocks(
      entry.sharedBlockIds.length > 0 ? entry.sharedBlockIds : entry.blocks.map((b) => b.id)
    );
    setSaveState('idle');
    setShowSharePanel(false);
    setPendingShareConfirm(null);
    setUnshareNotice(null);
    dirtyRef.current = false;
    initialMountRef.current = true;
    const isEmpty =
      entry.title.trim().length === 0 &&
      entry.blocks.every((b) => b.type === 'text' && b.content.trim().length === 0);
    setPromptText(entry.isOwn && isEmpty ? pickRandomDiaryPrompt() : null);
  }, [entry.id]);

  const currentPayload = useMemo<DiaryEntryPayload>(
    () => ({
      title,
      date,
      createdTimeIso: entry.createdTimeIso,
      blocks,
      promptUsed: promptText || entry.promptUsed,
    }),
    [title, date, entry.createdTimeIso, entry.promptUsed, blocks, promptText]
  );

  // Debounced autosave while typing
  useEffect(() => {
    if (isReadOnly) return;
    if (initialMountRef.current) {
      initialMountRef.current = false;
      return;
    }
    dirtyRef.current = true;

    // If this entry is already shared, prompt the author whether changes should also be shared or kept private
    if (entry.visibility !== 'private') {
      setSaveState('needs-share-choice');
      return;
    }

    setSaveState('saving');
    const timer = window.setTimeout(async () => {
      autosaveTimerRef.current = null;
      try {
        await onSaveDraft(entry.id, currentPayload, 'auto');
        dirtyRef.current = false;
        setSaveState('saved');
      } catch {
        setSaveState('error');
      }
    }, 900);
    autosaveTimerRef.current = timer;

    return () => {
      window.clearTimeout(timer);
      if (autosaveTimerRef.current === timer) {
        autosaveTimerRef.current = null;
      }
    };
  }, [title, date, blocks]);

  const handleBackClick = async () => {
    if (!isReadOnly && dirtyRef.current && entry.visibility === 'private') {
      if (autosaveTimerRef.current !== null) {
        window.clearTimeout(autosaveTimerRef.current);
        autosaveTimerRef.current = null;
      }
      setSaveState('saving');
      try {
        await onSaveDraft(entry.id, currentPayload, 'auto');
        dirtyRef.current = false;
        setSaveState('saved');
      } catch {
        setSaveState('error');
        return;
      }
    }
    onBack();
  };

  const isEmptyPage = useMemo(() => {
    return (
      title.trim().length === 0 &&
      blocks.every((b) => b.type === 'text' && b.content.trim().length === 0)
    );
  }, [title, blocks]);

  const updateTextBlock = (blockId: string, content: string) => {
    setBlocks((prev) =>
      prev.map((b) => (b.id === blockId && b.type === 'text' ? { ...b, content } : b))
    );
  };

  const applyFormatToTextBlock = (
    blockId: string,
    syntax: 'bold' | 'italic' | 'heading' | 'quote' | 'list'
  ) => {
    setBlocks((prev) =>
      prev.map((b) => {
        if (b.id !== blockId || b.type !== 'text') return b;
        const c = b.content;
        if (syntax === 'bold') return { ...b, content: `${c}${c ? ' ' : ''}**bold text**` };
        if (syntax === 'italic') return { ...b, content: `${c}${c ? ' ' : ''}*italic text*` };
        if (syntax === 'heading') return { ...b, content: `${c}${c ? '\n\n' : ''}## Heading\n` };
        if (syntax === 'quote') return { ...b, content: `${c}${c ? '\n\n' : ''}> A line worth keeping\n` };
        return { ...b, content: `${c}${c ? '\n' : ''}- List item` };
      })
    );
  };

  const addTextBlock = () => {
    const id = makeBlockId();
    setBlocks((prev) => [...prev, { id, type: 'text', content: '' }]);
    setDraftSelectedBlocks((prev) => [...prev, id]);
  };

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setMediaBusy(true);
    setMediaError(null);
    try {
      const compressed = await compressPhotoInBrowser(file, DIARY_LIMITS.MAX_PHOTO_LONG_EDGE);
      const id = makeBlockId();
      setBlocks((prev) => [
        ...prev,
        {
          id,
          type: 'photo',
          dataUrl: compressed.dataUrl,
          mimeType: compressed.mimeType,
          width: compressed.width,
          height: compressed.height,
          caption: '',
        },
      ]);
      setDraftSelectedBlocks((prev) => [...prev, id]);
    } catch (err) {
      setMediaError(err instanceof Error ? err.message : 'Could not compress image.');
    } finally {
      setMediaBusy(false);
    }
  };

  const moveBlock = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= blocks.length) return;
    setBlocks((prev) => {
      const copy = [...prev];
      const [item] = copy.splice(index, 1);
      copy.splice(target, 0, item);
      return copy;
    });
  };

  const removeBlock = (blockId: string) => {
    setBlocks((prev) => {
      const next = prev.filter((b) => b.id !== blockId);
      return next.length > 0 ? next : [{ id: makeBlockId(), type: 'text', content: '' }];
    });
    setDraftSelectedBlocks((prev) => prev.filter((id) => id !== blockId));
  };

  const handleSaveSharedEditChoice = async (mode: 'keep-private' | 'update-shared') => {
    setSaveState('saving');
    try {
      await onSaveDraft(entry.id, currentPayload, mode);
      dirtyRef.current = false;
      setSaveState('saved');
    } catch {
      setSaveState('needs-share-choice');
    }
  };

  const prepareShareConfirmation = () => {
    if (draftVisibility === 'private') {
      if (entry.visibility !== 'private') {
        setPendingShareConfirm({
          action: 'unshare',
          visibility: 'private',
          shareScope: 'none',
          recipientUids: [],
          recipientNames: [],
          sharedBlockIds: [],
        });
      } else {
        setShowSharePanel(false);
      }
      return;
    }

    const chosenFriends =
      draftVisibility === 'circle'
        ? friends
        : friends.filter((f) => draftSelectedRecipients.includes(f.friendUid));

    if (chosenFriends.length === 0) {
      setMediaError('Select at least one friend in your circle before sharing.');
      return;
    }

    const effectiveBlockIds =
      draftScope === 'all'
        ? blocks.map((b) => b.id)
        : blocks.map((b) => b.id).filter((id) => draftSelectedBlocks.includes(id));

    if (effectiveBlockIds.length === 0) {
      setMediaError('Choose at least one block to share.');
      return;
    }

    setMediaError(null);
    setPendingShareConfirm({
      action: 'share',
      visibility: draftVisibility,
      shareScope: draftScope,
      recipientUids: chosenFriends.map((f) => f.friendUid),
      recipientNames: chosenFriends.map((f) => f.displayName),
      sharedBlockIds: effectiveBlockIds,
    });
  };

  const executeConfirmedShare = async () => {
    if (!pendingShareConfirm) return;
    setShareBusy(true);
    try {
      await onUpdateSharing(entry.id, currentPayload, {
        visibility: pendingShareConfirm.visibility,
        shareScope: pendingShareConfirm.shareScope,
        sharedBlockIds: pendingShareConfirm.sharedBlockIds,
        recipientUids: pendingShareConfirm.recipientUids,
      });
      if (pendingShareConfirm.action === 'unshare') {
        setUnshareNotice('Friends who already opened this may have read it.');
      } else {
        setUnshareNotice(null);
      }
      setPendingShareConfirm(null);
      setShowSharePanel(false);
      dirtyRef.current = false;
      setSaveState('saved');
    } finally {
      setShareBusy(false);
    }
  };

  const handleSubmitReply = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = replyText.trim().slice(0, DIARY_LIMITS.MAX_REPLY_CHARS);
    if (!cleaned || entry.visibility === 'private') return;
    setReplyBusy(true);
    try {
      await onAddReply(entry.id, cleaned);
      setReplyText('');
    } finally {
      setReplyBusy(false);
    }
  };

  const moodLabel = journalContextEntry ? MOOD_LABELS[journalContextEntry.mood] : null;
  const isShared = entry.visibility !== 'private';

  // Group reactions by emoji for compact display
  const reactionCounts = useMemo(() => {
    const map = new Map<string, { count: number; mine: boolean; names: string[] }>();
    for (const r of entry.reactions) {
      const cur = map.get(r.emoji) || { count: 0, mine: false, names: [] };
      cur.count += 1;
      if (r.authorUid === currentUid) cur.mine = true;
      cur.names.push(r.authorName);
      map.set(r.emoji, cur);
    }
    return map;
  }, [entry.reactions, currentUid]);

  return (
    <div className="folio-container py-8 sm:py-12">
      {/* Top quiet utility bar */}
      <div className="max-w-[760px] mx-auto flex flex-wrap items-center justify-between gap-3 pb-5 mb-7 border-b border-[var(--rule)]">
        <button type="button" className="folio-btn-outline" onClick={() => void handleBackClick()}>
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          Back to Diary
        </button>

        <div className="flex flex-wrap items-center gap-2">
          {!isReadOnly && (
            <span
              className="font-mono-tabular text-[11px] uppercase tracking-[0.06em] mr-1"
              style={{ color: saveState === 'error' ? 'var(--vermilion-ink)' : 'var(--ink-3)' }}
            >
              {saveState === 'saving'
                ? 'Encrypting & saving...'
                : saveState === 'saved'
                  ? 'Encrypted & saved'
                  : saveState === 'error'
                    ? 'Save failed — retry'
                    : saveState === 'needs-share-choice'
                      ? 'Unsaved edits'
                      : 'Private E2EE'}
            </span>
          )}

          {!isReadOnly && (
            <button
              type="button"
              className="folio-btn-outline"
              onClick={() => setPreviewMode((p) => !p)}
            >
              {previewMode ? (
                <>
                  <Edit3 className="w-3.5 h-3.5" aria-hidden="true" />
                  Edit page
                </>
              ) : (
                <>
                  <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                  Read view
                </>
              )}
            </button>
          )}

          {!isReadOnly && (
            <button
              type="button"
              className="folio-btn-outline"
              onClick={() => {
                setDraftVisibility(entry.visibility);
                setDraftScope(entry.shareScope === 'none' ? 'all' : entry.shareScope);
                setDraftSelectedRecipients(entry.recipientUids);
                setDraftSelectedBlocks(
                  entry.sharedBlockIds.length > 0 ? entry.sharedBlockIds : blocks.map((b) => b.id)
                );
                setShowSharePanel((s) => !s);
              }}
            >
              <Share2 className="w-3.5 h-3.5" aria-hidden="true" />
              {isShared ? 'Sharing' : 'Share'}
            </button>
          )}

          {!isReadOnly && (
            <button
              type="button"
              className="folio-btn-outline"
              onClick={() => onDeleteEntry(entry.id)}
              aria-label="Delete diary entry"
            >
              <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          )}
        </div>
      </div>

      {/* Unshare quiet reminder notice */}
      {unshareNotice && (
        <div
          role="status"
          className="max-w-[760px] mx-auto mb-6 border border-[var(--rule)] bg-[var(--paper-raised)] px-4 py-3 flex items-center justify-between gap-3 text-[13px] text-[var(--ink-2)]"
        >
          <span>{unshareNotice}</span>
          <button
            type="button"
            onClick={() => setUnshareNotice(null)}
            className="text-[var(--ink-3)] hover:text-[var(--ink)] cursor-pointer"
            aria-label="Dismiss notice"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Editing an already-shared entry: ask whether to share changes or keep private */}
      {!isReadOnly && saveState === 'needs-share-choice' && isShared && (
        <div
          data-testid="shared-edit-choice-banner"
          className="max-w-[760px] mx-auto mb-6 border border-[var(--band)] bg-[var(--paper-raised)] p-4 flex flex-wrap items-center justify-between gap-3"
        >
          <div className="text-[13px] text-[var(--ink)]">
            <strong className="font-semibold">This entry is shared</strong> with{' '}
            {entry.recipientNames.join(', ')}. Should your new edits be shared too or kept private?
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              className="folio-btn-outline"
              onClick={() => handleSaveSharedEditChoice('keep-private')}
            >
              Keep changes private
            </button>
            <button
              type="button"
              className="folio-btn-primary"
              onClick={() => handleSaveSharedEditChoice('update-shared')}
            >
              Share changes too
            </button>
          </div>
        </div>
      )}

      {/* Sharing & Visibility Configuration Drawer */}
      {!isReadOnly && showSharePanel && (
        <div
          data-testid="diary-share-panel"
          className="max-w-[760px] mx-auto mb-8 border border-[var(--ink)] bg-[var(--paper-raised)] p-6"
        >
          <div className="flex items-start justify-between gap-4 pb-4 border-b border-[var(--rule)]">
            <div>
              <p className="font-mono-tabular text-[11px] uppercase tracking-[0.08em] text-[var(--ink-3)]">
                End-to-End Encrypted Sharing
              </p>
              <h2 className="mt-1 font-display text-xl text-[var(--ink)]">
                Who can read this page?
              </h2>
            </div>
            <button
              type="button"
              className="text-[var(--ink-3)] hover:text-[var(--ink)] cursor-pointer"
              onClick={() => setShowSharePanel(false)}
              aria-label="Close sharing panel"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Visibility selector */}
          <div className="mt-4">
            <div className="folio-seg-group" role="group" aria-label="Entry visibility">
              <button
                type="button"
                className="folio-seg-btn"
                aria-pressed={draftVisibility === 'private'}
                onClick={() => setDraftVisibility('private')}
              >
                <Lock className="w-3.5 h-3.5" aria-hidden="true" />
                Only me
              </button>
              <button
                type="button"
                className="folio-seg-btn"
                aria-pressed={draftVisibility === 'specific'}
                onClick={() => setDraftVisibility('specific')}
              >
                Specific friends
              </button>
              <button
                type="button"
                className="folio-seg-btn"
                aria-pressed={draftVisibility === 'circle'}
                onClick={() => setDraftVisibility('circle')}
              >
                <Users className="w-3.5 h-3.5" aria-hidden="true" />
                Everyone in my circle ({friends.length})
              </button>
            </div>
          </div>

          {draftVisibility === 'private' && entry.visibility !== 'private' && (
            <p className="mt-4 text-[13px] text-[var(--vermilion-ink)] flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0" aria-hidden="true" />
              Unsharing deletes every recipient&apos;s wrapped key. Friends who already opened this
              may have read it.
            </p>
          )}

          {draftVisibility !== 'private' && (
            <>
              {/* Friend checkboxes if Specific friends */}
              {draftVisibility === 'specific' && (
                <div className="mt-5">
                  <p className="font-mono-tabular text-[11px] uppercase tracking-[0.08em] text-[var(--ink-3)] mb-2">
                    Choose friends
                  </p>
                  {friends.length === 0 ? (
                    <p className="text-[13px] text-[var(--ink-2)]">
                      Your circle has no friends yet. Add a friend via invite code in the Circle tab.
                    </p>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {friends.map((f) => {
                        const checked = draftSelectedRecipients.includes(f.friendUid);
                        return (
                          <label
                            key={f.friendUid}
                            className="flex items-center gap-2.5 border border-[var(--rule)] bg-[var(--paper)] px-3 py-2 cursor-pointer text-[13px]"
                          >
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={(e) => {
                                if (e.target.checked) {
                                  setDraftSelectedRecipients((prev) => [...prev, f.friendUid]);
                                } else {
                                  setDraftSelectedRecipients((prev) =>
                                    prev.filter((id) => id !== f.friendUid)
                                  );
                                }
                              }}
                              className="accent-[var(--violet)]"
                            />
                            <span className="text-[var(--ink)]">{f.displayName}</span>
                          </label>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              {/* Share whole entry vs selected blocks */}
              <div className="mt-5">
                <p className="font-mono-tabular text-[11px] uppercase tracking-[0.08em] text-[var(--ink-3)] mb-2">
                  What to share
                </p>
                <div className="folio-seg-group" role="group" aria-label="Share scope">
                  <button
                    type="button"
                    className="folio-seg-btn"
                    aria-pressed={draftScope === 'all'}
                    onClick={() => setDraftScope('all')}
                  >
                    Whole entry ({blocks.length} {blocks.length === 1 ? 'block' : 'blocks'})
                  </button>
                  <button
                    type="button"
                    className="folio-seg-btn"
                    aria-pressed={draftScope === 'selected'}
                    onClick={() => setDraftScope('selected')}
                  >
                    Selected blocks only
                  </button>
                </div>

                {draftScope === 'selected' && (
                  <div className="mt-3 space-y-2 border border-[var(--rule)] bg-[var(--paper)] p-3">
                    <p className="text-[12px] text-[var(--ink-3)]">
                      Unselected blocks stay encrypted solely with your personal key and are never
                      included in the shared copy.
                    </p>
                    {blocks.map((block, i) => {
                      const included = draftSelectedBlocks.includes(block.id);
                      const label =
                        block.type === 'text'
                          ? `Text #${i + 1}: "${block.content.slice(0, 60) || '(empty paragraph)'}"`
                          : block.type === 'photo'
                            ? `Photo #${i + 1}${block.caption ? ` — ${block.caption}` : ''}`
                            : block.type === 'voice'
                              ? `Voice note #${i + 1} (${formatDurationMmSs(block.durationSec)})`
                              : `Sketch #${i + 1}${block.caption ? ` — ${block.caption}` : ''}`;
                      return (
                        <label
                          key={block.id}
                          className="flex items-center gap-2.5 text-[13px] text-[var(--ink)] cursor-pointer"
                        >
                          <input
                            type="checkbox"
                            checked={included}
                            onChange={(e) => {
                              if (e.target.checked) {
                                setDraftSelectedBlocks((prev) => [...prev, block.id]);
                              } else {
                                setDraftSelectedBlocks((prev) => prev.filter((id) => id !== block.id));
                              }
                            }}
                            className="accent-[var(--violet)]"
                          />
                          <span className="truncate">{label}</span>
                        </label>
                      );
                    })}
                  </div>
                )}
              </div>
            </>
          )}

          {/* Confirmation step before encrypting & wrapping recipient keys */}
          {pendingShareConfirm ? (
            <div
              data-testid="share-confirm-box"
              className="mt-5 border border-[var(--band)] bg-[var(--paper)] p-4"
            >
              {pendingShareConfirm.action === 'unshare' ? (
                <>
                  <p className="text-[14px] font-medium text-[var(--ink)]">
                    Make this entry private (&ldquo;Only me&rdquo;)?
                  </p>
                  <p className="mt-1 text-[13px] text-[var(--ink-2)]">
                    Friends who already opened this may have read it. Their wrapped keys will be
                    deleted immediately.
                  </p>
                </>
              ) : (
                <>
                  <p className="text-[14px] font-medium text-[var(--ink)]">
                    Confirm recipients before sharing
                  </p>
                  <p className="mt-1 text-[13px] text-[var(--ink-2)]">
                    The following people will be able to decrypt and read{' '}
                    {pendingShareConfirm.shareScope === 'all'
                      ? 'this full entry'
                      : `${pendingShareConfirm.sharedBlockIds.length} selected block(s)`}
                    :
                  </p>
                  <ul className="mt-2 pl-5 list-disc text-[13px] font-medium text-[var(--ink)]">
                    {pendingShareConfirm.recipientNames.map((name) => (
                      <li key={name}>{name}</li>
                    ))}
                  </ul>
                </>
              )}
              <div className="mt-4 flex items-center gap-2 justify-end">
                <button
                  type="button"
                  className="folio-btn-outline"
                  onClick={() => setPendingShareConfirm(null)}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  className="folio-btn-primary"
                  disabled={shareBusy}
                  onClick={executeConfirmedShare}
                >
                  <Check className="w-4 h-4" aria-hidden="true" />
                  {shareBusy
                    ? 'Updating keys...'
                    : pendingShareConfirm.action === 'unshare'
                      ? 'Confirm unshare'
                      : 'Confirm & share'}
                </button>
              </div>
            </div>
          ) : (
            <div className="mt-5 pt-4 border-t border-[var(--rule)] flex justify-end gap-2">
              <button
                type="button"
                className="folio-btn-outline"
                onClick={() => setShowSharePanel(false)}
              >
                Close
              </button>
              <button
                type="button"
                className="folio-btn-primary"
                onClick={prepareShareConfirmation}
              >
                Review & apply
              </button>
            </div>
          )}
        </div>
      )}

      {/* Editorial Printed Page Sheet */}
      <article
        className={`folio-ribbon-sheet relative max-w-[760px] mx-auto border px-6 py-9 sm:px-14 sm:py-14 ${
          isShared
            ? 'border-[var(--band)] bg-[var(--paper-raised)]'
            : 'border-[var(--rule)] bg-[var(--paper-raised)]'
        }`}
      >
        {/* Distinct Shared Stamp vs Private Dateline Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[var(--rule)]">
          <div className="flex items-center gap-3">
            {!isReadOnly && !previewMode ? (
              <label className="flex items-center gap-2 font-mono-tabular text-[11px] uppercase tracking-[0.09em] text-[var(--ink-3)]">
                <span>Dateline</span>
                <input
                  type="date"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  className="bg-transparent border border-[var(--rule)] px-2 py-1 text-[var(--ink)] font-mono-tabular text-[12px]"
                />
              </label>
            ) : (
              <time className="font-mono-tabular text-[11px] uppercase tracking-[0.1em] text-[var(--ink-3)]">
                {formatEditorialDateline(date)}
              </time>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {isShared ? (
              <div
                data-testid="diary-shared-stamp"
                className="inline-flex items-center gap-2 border border-[var(--band)] px-2.5 py-1 font-mono-tabular text-[11px] uppercase tracking-[0.08em] text-[var(--ink)]"
              >
                <span
                  className="w-2 h-2 inline-block"
                  style={{ background: 'var(--band)' }}
                  aria-hidden="true"
                />
                <span>
                  {entry.isOwn
                    ? `Shared · ${entry.recipientNames.join(', ')}`
                    : `Letter from ${entry.ownerName}`}
                </span>
              </div>
            ) : (
              <span className="inline-flex items-center gap-1.5 font-mono-tabular text-[11px] uppercase tracking-[0.08em] text-[var(--ink-3)]">
                <Lock className="w-3 h-3" aria-hidden="true" />
                Only me
              </span>
            )}
          </div>
        </div>

        {/* Read-only daily journal context strip (display only — never feeds journal analytics) */}
        {entry.isOwn && journalContextEntry && (
          <div
            data-testid="diary-journal-context-strip"
            className="mt-4 px-3.5 py-2.5 border border-[var(--rule)] bg-[var(--paper-subtle)] flex flex-wrap items-center justify-between gap-2 text-[12px] text-[var(--ink-2)]"
          >
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
              <span className="font-mono-tabular text-[10px] uppercase tracking-[0.08em] text-[var(--ink-3)]">
                From that day&apos;s Journal (read-only)
              </span>
              {moodLabel && (
                <span>
                  Mood: <strong className="text-[var(--ink)]">{moodLabel}</strong> ({journalContextEntry.mood}/5)
                </span>
              )}
              {journalContextEntry.completedHabits.length > 0 && (
                <span>
                  Habits:{' '}
                  <strong className="text-[var(--ink)]">
                    {journalContextEntry.completedHabits.join(' · ')}
                  </strong>
                </span>
              )}
            </div>
          </div>
        )}

        {/* Optional Title */}
        <div className="mt-7">
          {!isReadOnly && !previewMode ? (
            <input
              type="text"
              value={title}
              maxLength={DIARY_LIMITS.MAX_TITLE_CHARS}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Optional title for this page..."
              className="w-full bg-transparent border-0 border-b border-transparent focus:border-[var(--rule)] pb-2 font-display text-3xl sm:text-4xl font-normal tracking-[-0.025em] text-[var(--ink)] placeholder:text-[var(--ink-3)] focus:outline-none"
            />
          ) : (
            <h1 className="font-display text-3xl sm:text-4xl font-normal tracking-[-0.025em] text-[var(--ink)]">
              {title.trim() || formatEditorialDateline(date)}
            </h1>
          )}
        </div>

        {/* Gentle hand-written writing prompt when page is empty (not AI) */}
        {!isReadOnly && !previewMode && isEmptyPage && promptText && (
          <div
            data-testid="diary-writing-prompt"
            className="mt-5 border-l-2 border-[var(--violet)] pl-4 py-1 flex flex-wrap items-center justify-between gap-3"
          >
            <div>
              <p className="font-mono-tabular text-[10px] uppercase tracking-[0.08em] text-[var(--ink-3)]">
                Optional prompt
              </p>
              <p className="mt-0.5 font-display italic text-[16px] text-[var(--ink-2)]">
                {promptText}
              </p>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                className="folio-btn-outline"
                onClick={() => setPromptText((cur) => pickRandomDiaryPrompt(cur || undefined))}
                aria-label="Shuffle writing prompt"
              >
                <Shuffle className="w-3.5 h-3.5" aria-hidden="true" />
                Shuffle
              </button>
              <button
                type="button"
                className="folio-btn-outline"
                onClick={() => setPromptText(null)}
                aria-label="Dismiss writing prompt"
              >
                <X className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>
        )}

        {/* Ordered Mixed Content Blocks */}
        <div className="mt-8 space-y-6">
          {blocks.map((block, index) => {
            const isSharedBlock =
              entry.shareScope === 'all' || entry.sharedBlockIds.includes(block.id);

            return (
              <div
                key={block.id}
                className={`group relative ${
                  !isReadOnly && !previewMode
                    ? 'border border-transparent hover:border-[var(--rule)] p-2 -mx-2 transition-colors'
                    : ''
                }`}
              >
                {/* Block editorial controls when editing */}
                {!isReadOnly && !previewMode && (
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-2 text-[11px]">
                    <div className="flex items-center gap-1">
                      <span className="font-mono-tabular uppercase tracking-[0.07em] text-[var(--ink-3)] mr-2">
                        {block.type}
                      </span>
                      {block.type === 'text' && (
                        <>
                          <button
                            type="button"
                            className="p-1 text-[var(--ink-3)] hover:text-[var(--ink)] cursor-pointer"
                            title="Bold"
                            onClick={() => applyFormatToTextBlock(block.id, 'bold')}
                          >
                            <Bold className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            className="p-1 text-[var(--ink-3)] hover:text-[var(--ink)] cursor-pointer"
                            title="Italic"
                            onClick={() => applyFormatToTextBlock(block.id, 'italic')}
                          >
                            <Italic className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            className="p-1 text-[var(--ink-3)] hover:text-[var(--ink)] cursor-pointer"
                            title="Heading"
                            onClick={() => applyFormatToTextBlock(block.id, 'heading')}
                          >
                            <Heading2 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            className="p-1 text-[var(--ink-3)] hover:text-[var(--ink)] cursor-pointer"
                            title="Quote"
                            onClick={() => applyFormatToTextBlock(block.id, 'quote')}
                          >
                            <Quote className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            className="p-1 text-[var(--ink-3)] hover:text-[var(--ink)] cursor-pointer"
                            title="List"
                            onClick={() => applyFormatToTextBlock(block.id, 'list')}
                          >
                            <List className="w-3.5 h-3.5" />
                          </button>
                        </>
                      )}
                      {isShared && entry.shareScope === 'selected' && (
                        <span className="ml-2 font-mono-tabular text-[10px] uppercase tracking-[0.06em] px-1.5 py-0.5 border border-[var(--rule)] text-[var(--ink-2)]">
                          {isSharedBlock ? 'Shared block' : 'Private block'}
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        className="p-1 text-[var(--ink-3)] hover:text-[var(--ink)] disabled:opacity-30 cursor-pointer"
                        disabled={index === 0}
                        onClick={() => moveBlock(index, -1)}
                        aria-label="Move block up"
                      >
                        <ArrowUp className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        className="p-1 text-[var(--ink-3)] hover:text-[var(--ink)] disabled:opacity-30 cursor-pointer"
                        disabled={index === blocks.length - 1}
                        onClick={() => moveBlock(index, 1)}
                        aria-label="Move block down"
                      >
                        <ArrowDown className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        className="p-1 text-[var(--ink-3)] hover:text-[var(--vermilion-ink)] cursor-pointer"
                        onClick={() => removeBlock(block.id)}
                        aria-label="Remove block"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                )}

                {/* Block Body */}
                {block.type === 'text' &&
                  (!isReadOnly && !previewMode ? (
                    <textarea
                      value={block.content}
                      maxLength={DIARY_LIMITS.MAX_TEXT_BLOCK_CHARS}
                      onChange={(e) => updateTextBlock(block.id, e.target.value)}
                      rows={Math.max(5, block.content.split('\n').length + 2)}
                      placeholder="Write freely... Supports **bold**, *italic*, ## heading, > quote, and - list."
                      className="folio-diary-textarea w-full bg-transparent border-0 resize-y font-display text-[17px] leading-[1.9] text-[var(--ink)] placeholder:text-[var(--ink-3)] focus:outline-none"
                    />
                  ) : (
                    <RichTextRenderer content={block.content} />
                  ))}

                {block.type === 'photo' && (
                  <figure className="my-2">
                    <img
                      src={block.dataUrl}
                      alt={block.caption || 'Diary photograph'}
                      className="w-full max-h-[540px] object-contain border border-[var(--rule)] bg-[var(--paper)]"
                    />
                    {!isReadOnly && !previewMode ? (
                      <input
                        type="text"
                        value={block.caption}
                        maxLength={DIARY_LIMITS.MAX_CAPTION_CHARS}
                        onChange={(e) =>
                          setBlocks((prev) =>
                            prev.map((b) =>
                              b.id === block.id && b.type === 'photo'
                                ? { ...b, caption: e.target.value }
                                : b
                            )
                          )
                        }
                        placeholder="Add an optional caption..."
                        className="mt-2 w-full bg-transparent border-b border-[var(--rule)] pb-1 text-[13px] italic text-[var(--ink-2)] placeholder:text-[var(--ink-3)] focus:outline-none focus:border-[var(--ink)]"
                      />
                    ) : (
                      block.caption && (
                        <figcaption className="mt-2 text-[13px] italic text-[var(--ink-2)]">
                          {block.caption}
                        </figcaption>
                      )
                    )}
                  </figure>
                )}

                {block.type === 'voice' && (
                  <div className="border border-[var(--rule)] bg-[var(--paper)] p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
                      {!isReadOnly && !previewMode ? (
                        <input
                          type="text"
                          value={block.label}
                          maxLength={DIARY_LIMITS.MAX_CAPTION_CHARS}
                          onChange={(e) =>
                            setBlocks((prev) =>
                              prev.map((b) =>
                                b.id === block.id && b.type === 'voice'
                                  ? { ...b, label: e.target.value }
                                  : b
                              )
                            )
                          }
                          placeholder="Voice note title..."
                          className="bg-transparent text-[14px] font-medium text-[var(--ink)] placeholder:text-[var(--ink-3)] focus:outline-none flex-1"
                        />
                      ) : (
                        <span className="text-[14px] font-medium text-[var(--ink)]">
                          {block.label || 'Voice note'}
                        </span>
                      )}
                      <span className="font-mono-tabular text-[11px] text-[var(--ink-3)]">
                        {formatDurationMmSs(block.durationSec)}
                      </span>
                    </div>
                    <audio controls src={block.dataUrl} className="w-full h-10" />
                  </div>
                )}

                {block.type === 'sketch' && (
                  <figure className="my-2">
                    <img
                      src={block.dataUrl}
                      alt={block.caption || 'Hand-drawn diary sketch'}
                      className="w-full border border-[var(--rule)] bg-[#FAF7F0]"
                    />
                    {!isReadOnly && !previewMode ? (
                      <input
                        type="text"
                        value={block.caption}
                        maxLength={DIARY_LIMITS.MAX_CAPTION_CHARS}
                        onChange={(e) =>
                          setBlocks((prev) =>
                            prev.map((b) =>
                              b.id === block.id && b.type === 'sketch'
                                ? { ...b, caption: e.target.value }
                                : b
                            )
                          )
                        }
                        placeholder="Add an optional sketch note..."
                        className="mt-2 w-full bg-transparent border-b border-[var(--rule)] pb-1 text-[13px] italic text-[var(--ink-2)] placeholder:text-[var(--ink-3)] focus:outline-none focus:border-[var(--ink)]"
                      />
                    ) : (
                      block.caption && (
                        <figcaption className="mt-2 text-[13px] italic text-[var(--ink-2)]">
                          {block.caption}
                        </figcaption>
                      )
                    )}
                  </figure>
                )}
              </div>
            );
          })}
        </div>

        {/* Inline Sketch or Voice Composer */}
        {!isReadOnly && !previewMode && showSketchComposer && (
          <div className="mt-6">
            <SketchCanvas
              onCancel={() => setShowSketchComposer(false)}
              onSave={(dataUrl, width, height) => {
                const id = makeBlockId();
                setBlocks((prev) => [
                  ...prev,
                  { id, type: 'sketch', dataUrl, width, height, caption: '' },
                ]);
                setDraftSelectedBlocks((prev) => [...prev, id]);
                setShowSketchComposer(false);
              }}
            />
          </div>
        )}

        {!isReadOnly && !previewMode && showVoiceComposer && (
          <div className="mt-6">
            <VoiceRecorderBlock
              onCancel={() => setShowVoiceComposer(false)}
              onRecorded={({ dataUrl, mimeType, durationSec }) => {
                const id = makeBlockId();
                setBlocks((prev) => [
                  ...prev,
                  {
                    id,
                    type: 'voice',
                    dataUrl,
                    mimeType,
                    durationSec,
                    label: 'Voice note',
                  },
                ]);
                setDraftSelectedBlocks((prev) => [...prev, id]);
                setShowVoiceComposer(false);
              }}
            />
          </div>
        )}

        {mediaError && (
          <p className="mt-4 text-[13px] text-[var(--vermilion-ink)]" role="alert">
            {mediaError}
          </p>
        )}

        {/* Add-Block Editorial Toolbar */}
        {!isReadOnly && !previewMode && (
          <div className="mt-10 pt-5 border-t border-[var(--rule)] flex flex-wrap items-center gap-2">
            <span className="font-mono-tabular text-[11px] uppercase tracking-[0.08em] text-[var(--ink-3)] mr-2">
              Insert block
            </span>
            <button type="button" className="folio-btn-outline" onClick={addTextBlock}>
              <Type className="w-3.5 h-3.5" aria-hidden="true" />
              Text
            </button>
            <button
              type="button"
              className="folio-btn-outline"
              disabled={mediaBusy}
              onClick={() => fileInputRef.current?.click()}
            >
              <ImageIcon className="w-3.5 h-3.5" aria-hidden="true" />
              {mediaBusy ? 'Compressing...' : 'Photo'}
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={handlePhotoUpload}
            />
            <button
              type="button"
              className="folio-btn-outline"
              onClick={() => {
                setShowSketchComposer(false);
                setShowVoiceComposer(true);
              }}
            >
              <Mic className="w-3.5 h-3.5" aria-hidden="true" />
              Voice note
            </button>
            <button
              type="button"
              className="folio-btn-outline"
              onClick={() => {
                setShowVoiceComposer(false);
                setShowSketchComposer(true);
              }}
            >
              <PenTool className="w-3.5 h-3.5" aria-hidden="true" />
              Sketch
            </button>
          </div>
        )}

        {/* Reactions & Short Replies — STRICTLY on shared entries ONLY (never on private entries) */}
        {isShared && (
          <section
            data-testid="diary-shared-interactions"
            className="mt-10 pt-6 border-t border-[var(--rule)]"
            aria-label="Circle reactions and short replies"
          >
            <p className="font-mono-tabular text-[11px] uppercase tracking-[0.08em] text-[var(--ink-3)]">
              Encrypted margin notes · Shared entry only
            </p>

            {/* Simple emoji reactions */}
            <div className="mt-3 flex flex-wrap items-center gap-2">
              {DIARY_REACTION_EMOJIS.map((emoji) => {
                const info = reactionCounts.get(emoji);
                return (
                  <button
                    key={emoji}
                    type="button"
                    onClick={() => onAddReaction(entry.id, emoji)}
                    title={info ? info.names.join(', ') : `React with ${emoji}`}
                    aria-label={`React with ${emoji}`}
                    className={`border px-2.5 py-1.5 text-[14px] cursor-pointer inline-flex items-center gap-1.5 transition-colors ${
                      info?.mine
                        ? 'border-[var(--ink)] bg-[var(--ink)] text-[var(--paper)]'
                        : 'border-[var(--rule)] bg-[var(--paper)] text-[var(--ink)] hover:border-[var(--ink-2)]'
                    }`}
                  >
                    <span>{emoji}</span>
                    {info && info.count > 0 && (
                      <span className="font-mono-tabular text-[11px]">{info.count}</span>
                    )}
                  </button>
                );
              })}
            </div>

            {/* Short replies list */}
            {entry.replies.length > 0 && (
              <div className="mt-5 space-y-3">
                {entry.replies.map((reply) => (
                  <div
                    key={reply.id}
                    className="border-l-2 border-[var(--rule)] pl-3.5 py-1"
                  >
                    <div className="flex items-center gap-2 text-[12px]">
                      <span className="font-medium text-[var(--ink)]">{reply.authorName}</span>
                      <span className="font-mono-tabular text-[11px] text-[var(--ink-3)]">
                        {new Date(reply.createdAtMs).toLocaleDateString(undefined, {
                          month: 'short',
                          day: 'numeric',
                        })}
                      </span>
                    </div>
                    <p className="mt-0.5 text-[14px] text-[var(--ink-2)] leading-relaxed">
                      {reply.text}
                    </p>
                  </div>
                ))}
              </div>
            )}

            {/* Add short reply form */}
            <form onSubmit={handleSubmitReply} className="mt-4 flex flex-col sm:flex-row gap-2">
              <input
                type="text"
                value={replyText}
                maxLength={DIARY_LIMITS.MAX_REPLY_CHARS}
                onChange={(e) => setReplyText(e.target.value)}
                placeholder="Leave a short encrypted note..."
                className="folio-input px-3 py-2 text-[14px]"
              />
              <button
                type="submit"
                className="folio-btn-outline"
                disabled={replyBusy || !replyText.trim()}
              >
                <Send className="w-3.5 h-3.5" aria-hidden="true" />
                Reply
              </button>
            </form>
          </section>
        )}
      </article>
    </div>
  );
};
