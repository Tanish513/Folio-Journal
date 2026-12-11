# Folio Daily Journal & Encrypted Diary — Security Specification (Phase 0 TDD)

## 1. Data Invariants

1. **Strict Ownership Isolation (Journal & Diary Vault)**: Every `/users/{userId}`, `/users/{userId}/entries/{entryId}`, `/users/{userId}/diaryFriends/{friendUid}`, and `/diaryVaults/{userId}` document belongs exclusively to `userId == request.auth.uid`. No user may read, list, create, update, or delete another user's profile, journal entries, friend list, or diary vault.
2. **End-to-End Encrypted Diary Entries**: `/diaryEntries/{entryId}` stores only client-side AES-GCM ciphertext and wrapped keys. Reads and list queries are strictly restricted to `ownerUid == request.auth.uid` OR (`visibility != 'private'` AND `request.auth.uid in recipientUids`). Private entries MUST have empty `recipientUids`, empty `sharedCiphertext`, and empty `recipientWrappedKeys`.
3. **No Reactions or Replies on Private Entries**: `/diaryEntries/{entryId}/interactions/{interactionId}` enforces a parent-document Master Gate requiring `parent.visibility != 'private'` AND caller is either `parent.ownerUid` or in `parent.recipientUids`.
4. **Zero-Scraping Invite Lookup**: `/diaryInvites/{inviteCode}` permits `get` only by exact valid `FOLIO-XXXX-XXXX` invite code (never `list`) and stores zero PII (only UID, displayName, and publicKeySpki).
5. **Verified Identity for Writes**: All write operations across Journal and Diary require an authenticated user with a verified email (`request.auth.token.email_verified == true`).
6. **Master Gates**: Journal entries and diary friends require `/users/{userId}` to exist; diary interactions require `/diaryEntries/{entryId}` to exist and be shared.
7. **Schema & Volumetric Integrity**: All documents strictly enforce `hasAll` + `hasOnly` allowed keys (no shadow fields), string length caps, PBKDF2 iteration floor (`>= 600000`), bounded arrays (`recipientUids <= 25`, `habits <= 12`, `tags <= 8`), and strict ID regex validation.
8. **Temporal & Ownership Immutability**: `createdAt` must equal `request.time` on creation and remain immutable on updates; `updatedAt` must equal `request.time` on both create and update; `uid`/`ownerUid`/`id`/`date` ownership bindings are immutable.

## 2. The "Dirty Dozen" + Diary Attack Payloads (All Must Return `PERMISSION_DENIED`)

1. **Unauthenticated Read**: `GET /users/alice/entries/2026-12-10` or `GET /diaryEntries/entry1` with `auth == null`.
2. **Cross-User Profile & Vault Read**: `GET /users/alice` or `GET /diaryVaults/alice` authenticated as `bob`.
3. **Cross-User Entry List Scraping**: `LIST /users/alice/entries` or `LIST /diaryInvites` authenticated as `bob`.
4. **Unverified Email Write**: `CREATE /users/alice` or `CREATE /diaryVaults/alice` with `email_verified == false`.
5. **Identity Spoofing on Entry Create**: `CREATE /users/alice/entries/2026-12-10` with `{ "uid": "bob" }` or `CREATE /diaryEntries/e1` with `{ "ownerUid": "bob" }`.
6. **Shadow Field Injection on Profile/Vault**: Adding `{ "isAdmin": true }` to profile, vault, or diary entry.
7. **Private Diary Read by Non-Owner**: `GET /diaryEntries/private1` as `bob` when `visibility == 'private'`.
8. **Private Diary Interaction Attempt**: `CREATE /diaryEntries/private1/interactions/r1` as `alice` or `bob` when parent entry has `visibility == 'private'`.
9. **Unauthorized Friend Interaction**: `CREATE /diaryEntries/shared1/interactions/r1` as `mallory` when `mallory` is not in `recipientUids`.
10. **Weak PBKDF2 Iteration Downgrade**: `CREATE /diaryVaults/alice` with `passphraseIterations: 1000` (`< 600000`).
11. **Array Overflow (Denial of Wallet)**: `habits > 12` or `recipientUids > 25` or `sharedBlockIds > 80`.
12. **Client Timestamp Forgery & Immutable Field Tampering**: Backdating `createdAt` or mutating `createdAt`, `ownerUid`, or `date` on update.
