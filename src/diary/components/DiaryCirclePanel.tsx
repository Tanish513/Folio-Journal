import React, { useState } from 'react';
import { Copy, Check, Link2, UserPlus, Trash2, KeyRound } from 'lucide-react';
import type { DiaryFriend } from '../types';
import { buildDiaryInviteLink } from '../storage';

interface DiaryCirclePanelProps {
  myInviteCode: string;
  friends: DiaryFriend[];
  initialInviteInput?: string;
  onAddFriendByCode: (codeOrLink: string) => Promise<void>;
  onRemoveFriend: (friend: DiaryFriend) => Promise<void>;
}

export const DiaryCirclePanel: React.FC<DiaryCirclePanelProps> = ({
  myInviteCode,
  friends,
  initialInviteInput = '',
  onAddFriendByCode,
  onRemoveFriend,
}) => {
  const [inviteInput, setInviteInput] = useState(initialInviteInput);
  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [busy, setBusy] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const inviteLink = buildDiaryInviteLink(myInviteCode);

  const copyText = async (text: string, kind: 'code' | 'link') => {
    try {
      await navigator.clipboard.writeText(text);
      if (kind === 'code') {
        setCopiedCode(true);
        window.setTimeout(() => setCopiedCode(false), 1800);
      } else {
        setCopiedLink(true);
        window.setTimeout(() => setCopiedLink(false), 1800);
      }
    } catch {
      // Ignore clipboard restriction
    }
  };

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inviteInput.trim()) return;
    setBusy(true);
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      await onAddFriendByCode(inviteInput);
      setInviteInput('');
      setStatusMsg('Friend added to your encrypted circle.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not find that invite code.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
      {/* Left: Your Invite Code & Link + Add Friend */}
      <div className="lg:col-span-5 space-y-6">
        <div className="border border-[var(--rule)] bg-[var(--paper-raised)] p-6">
          <p className="font-mono-tabular text-[11px] uppercase tracking-[0.08em] text-[var(--ink-3)]">
            Your Diary Invite
          </p>
          <h2 className="mt-1 font-display text-2xl font-normal text-[var(--ink)]">
            Invite a close friend
          </h2>
          <p className="mt-2 text-[14px] text-[var(--ink-2)] leading-relaxed">
            Share your invite code or link with friends you trust. It exchanges only your display
            name and RSA-OAEP public key so shared entries stay end-to-end encrypted.
          </p>

          <div className="mt-4 border border-[var(--rule)] bg-[var(--paper)] p-4">
            <div className="font-mono-tabular text-[10px] uppercase tracking-[0.08em] text-[var(--ink-3)]">
              Invite code
            </div>
            <div className="mt-1 font-mono-tabular text-lg tracking-[0.08em] text-[var(--ink)] select-all">
              {myInviteCode}
            </div>
            <div className="mt-3 flex flex-wrap gap-2">
              <button
                type="button"
                className="folio-btn-outline"
                onClick={() => copyText(myInviteCode, 'code')}
              >
                {copiedCode ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                {copiedCode ? 'Copied code' : 'Copy code'}
              </button>
              <button
                type="button"
                className="folio-btn-outline"
                onClick={() => copyText(inviteLink, 'link')}
              >
                {copiedLink ? <Check className="w-3.5 h-3.5" /> : <Link2 className="w-3.5 h-3.5" />}
                {copiedLink ? 'Copied link' : 'Copy invite link'}
              </button>
            </div>
          </div>
        </div>

        <form
          onSubmit={handleAdd}
          className="border border-[var(--rule)] bg-[var(--paper-raised)] p-6"
        >
          <p className="font-mono-tabular text-[11px] uppercase tracking-[0.08em] text-[var(--ink-3)]">
            Add to circle
          </p>
          <label
            htmlFor="diary-friend-invite-input"
            className="mt-1 block font-display text-xl text-[var(--ink)]"
          >
            Paste a friend&apos;s invite code or link
          </label>
          <input
            id="diary-friend-invite-input"
            type="text"
            value={inviteInput}
            onChange={(e) => setInviteInput(e.target.value)}
            placeholder="FOLIO-XXXX-XXXX or full invite URL"
            className="mt-3 folio-input px-3.5 py-2.5 font-mono-tabular text-[13px]"
          />

          {errorMsg && (
            <p className="mt-2.5 text-[13px] text-[var(--vermilion-ink)]" role="alert">
              {errorMsg}
            </p>
          )}
          {statusMsg && (
            <p className="mt-2.5 text-[13px] text-[var(--violet-ink)]" role="status">
              {statusMsg}
            </p>
          )}

          <div className="mt-4 flex justify-end">
            <button
              type="submit"
              className="folio-btn-primary"
              disabled={busy || !inviteInput.trim()}
            >
              <UserPlus className="w-4 h-4" aria-hidden="true" />
              {busy ? 'Looking up key...' : 'Add friend'}
            </button>
          </div>
        </form>
      </div>

      {/* Right: Circle Roster */}
      <div className="lg:col-span-7 border border-[var(--rule)] bg-[var(--paper-raised)] p-6">
        <div className="flex items-center justify-between gap-3 pb-4 border-b border-[var(--rule)]">
          <div>
            <p className="font-mono-tabular text-[11px] uppercase tracking-[0.08em] text-[var(--ink-3)]">
              Trusted Circle
            </p>
            <h2 className="mt-1 font-display text-2xl font-normal text-[var(--ink)]">
              Friends ({friends.length})
            </h2>
          </div>
          <span className="font-mono-tabular text-[11px] text-[var(--ink-3)]">
            Zero streaks · Share only when you wish
          </span>
        </div>

        {friends.length === 0 ? (
          <p className="mt-6 text-[14px] text-[var(--ink-2)]">
            No friends in your circle yet. Share your invite code or paste a friend&apos;s code to
            exchange public encryption keys.
          </p>
        ) : (
          <ul className="mt-4 divide-y divide-[var(--rule)]">
            {friends.map((friend) => (
              <li
                key={friend.friendUid}
                className="py-4 flex flex-wrap items-center justify-between gap-4"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-display text-lg text-[var(--ink)]">
                      {friend.displayName}
                    </span>
                    <span className="font-mono-tabular text-[11px] text-[var(--ink-3)] border border-[var(--rule)] px-1.5 py-0.5">
                      {friend.inviteCode}
                    </span>
                  </div>
                  <div className="mt-1 flex items-center gap-1.5 font-mono-tabular text-[11px] text-[var(--ink-3)]">
                    <KeyRound className="w-3 h-3" aria-hidden="true" />
                    <span>RSA-OAEP key · {friend.publicKeySpki.slice(0, 20)}…</span>
                  </div>
                </div>

                <button
                  type="button"
                  className="folio-btn-outline"
                  onClick={() => onRemoveFriend(friend)}
                  aria-label={`Remove ${friend.displayName} from circle`}
                >
                  <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                  Remove
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
};
