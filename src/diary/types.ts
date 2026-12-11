export type DiaryVisibility = 'private' | 'specific' | 'circle';
export type DiaryShareScope = 'none' | 'all' | 'selected';
export type DiaryBlockType = 'text' | 'photo' | 'voice' | 'sketch';
export type DiaryAutoLockMinutes = 0 | 5 | 15 | 30;

export interface DiaryTextBlock {
  id: string;
  type: 'text';
  content: string; // Safe Markdown-subset: **bold**, *italic*, ## heading, > quote, - list
}

export interface DiaryPhotoBlock {
  id: string;
  type: 'photo';
  dataUrl: string; // Compressed WebP or JPEG data URL (max 1600px long edge)
  mimeType: string;
  width: number;
  height: number;
  caption: string;
}

export interface DiaryVoiceBlock {
  id: string;
  type: 'voice';
  dataUrl: string; // Compressed audio/webm or audio/ogg data URL (max 5 min)
  mimeType: string;
  durationSec: number;
  label: string;
}

export interface DiarySketchBlock {
  id: string;
  type: 'sketch';
  dataUrl: string; // PNG data URL from canvas
  width: number;
  height: number;
  caption: string;
}

export type DiaryBlock =
  | DiaryTextBlock
  | DiaryPhotoBlock
  | DiaryVoiceBlock
  | DiarySketchBlock;

export interface DiaryEntryPayload {
  title: string;
  date: string; // YYYY-MM-DD
  createdTimeIso: string; // Full ISO timestamp for dateline
  blocks: DiaryBlock[];
  promptUsed?: string;
}

export interface DiaryReaction {
  id: string;
  authorUid: string;
  authorName: string;
  emoji: string;
  createdAtMs: number;
}

export interface DiaryReply {
  id: string;
  authorUid: string;
  authorName: string;
  text: string;
  createdAtMs: number;
}

export interface DecryptedDiaryEntry {
  id: string;
  ownerUid: string;
  ownerName: string;
  isOwn: boolean;
  date: string;
  title: string;
  createdTimeIso: string;
  blocks: DiaryBlock[];
  promptUsed?: string;
  visibility: DiaryVisibility;
  shareScope: DiaryShareScope;
  sharedBlockIds: string[];
  recipientUids: string[];
  recipientNames: string[];
  hasPhotos: boolean;
  hasVoice: boolean;
  hasSketches: boolean;
  createdAtMs: number;
  updatedAtMs: number;
  /** Present on shared entries so owner & recipients can encrypt/decrypt reactions & replies */
  shareKeyBase64?: string;
  /** Whether the owner has local edits newer than the shared snapshot */
  hasPrivateUnsharedEdits?: boolean;
  /** For "Shared with me" unread quiet notification */
  isUnread?: boolean;
  reactions: DiaryReaction[];
  replies: DiaryReply[];
}

export interface EncryptedDiaryRecord {
  id: string;
  ownerUid: string;
  ownerName: string;
  date: string;
  visibility: DiaryVisibility;
  shareScope: DiaryShareScope;
  sharedBlockIds: string[];
  ownerCiphertext: string;
  ownerIv: string;
  ownerWrappedKey: string;
  sharedCiphertext: string;
  sharedIv: string;
  recipientUids: string[];
  recipientWrappedKeys: Record<string, string>;
  hasPhotos: boolean;
  hasVoice: boolean;
  hasSketches: boolean;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface EncryptedDiaryInteraction {
  id: string;
  entryId: string;
  authorUid: string;
  authorName: string;
  kind: 'reaction' | 'reply';
  ciphertext: string;
  iv: string;
  createdAtMs: number;
}

export interface DiaryVaultRecord {
  uid: string;
  displayName: string;
  publicKeySpki: string;
  encryptedPrivateKey: string;
  privateKeyIv: string;
  passphraseWrappedDmk: string;
  passphraseSalt: string;
  passphraseIv: string;
  passphraseIterations: number;
  recoveryWrappedDmk: string;
  recoverySalt: string;
  recoveryIv: string;
  inviteCode: string;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface DiaryFriend {
  friendUid: string;
  displayName: string;
  publicKeySpki: string;
  inviteCode: string;
  addedAtMs: number;
  isSample?: boolean;
}

export interface DiaryInviteCard {
  uid: string;
  displayName: string;
  publicKeySpki: string;
  inviteCode: string;
}

export interface UnlockedDiarySession {
  dmk: CryptoKey;
  privateKey: CryptoKey;
  publicKey: CryptoKey;
  publicKeySpki: string;
  inviteCode: string;
}

export type DiaryBrowseFilter =
  | 'all'
  | 'private'
  | 'shared-by-me'
  | 'shared-with-me'
  | 'has-photos'
  | 'has-voice'
  | 'has-sketches';

export const DIARY_REACTION_EMOJIS = ['✦', '♥', '☕', '🌿', '👏'] as const;

export const DIARY_LIMITS = {
  PBKDF2_ITERATIONS: 600_000,
  MAX_PHOTO_LONG_EDGE: 1600,
  MAX_VOICE_SECONDS: 300,
  MAX_RECIPIENTS: 25,
  MAX_REPLY_CHARS: 280,
  MAX_TITLE_CHARS: 180,
  MAX_CAPTION_CHARS: 200,
  MAX_TEXT_BLOCK_CHARS: 30_000,
} as const;
