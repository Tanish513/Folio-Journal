# Folio Daily Journal — Security Specification (Phase 0 TDD)

## 1. Data Invariants

1. **Strict Ownership Isolation**: Every `/users/{userId}` document and every `/users/{userId}/entries/{entryId}` document belongs exclusively to `userId == request.auth.uid`. No user may read, list, create, update, or delete another user's profile or diary entries.
2. **Verified Identity for Writes**: All write operations require an authenticated user with a verified email (`request.auth.token.email_verified == true`).
3. **Master Gate**: No entry in `/users/{userId}/entries/{entryId}` may be created or updated unless the parent `/users/{userId}` document exists.
4. **Schema & Volumetric Integrity**: All documents strictly enforce allowed and required keys (no shadow fields), string length limits, numeric bounds (`mood` 1..5, `energy` 1..5, `sleepHours` 0..24), bounded arrays (`habits <= 12`, `completedHabits <= 12`, `tags <= 8`), and strict ID regex validation (`isValidId` and `YYYY-MM-DD` for entry dates).
5. **Temporal & Ownership Immutability**: `createdAt` must equal `request.time` on creation and remain immutable on updates; `updatedAt` must equal `request.time` on both create and update; `uid` and `date` are immutable after creation.
6. **Zero PII Exposure**: No email addresses, phone numbers, or street addresses are persisted in Firestore documents, and zero blanket `isSignedIn()` reads exist.

## 2. The "Dirty Dozen" Attack Payloads (All Must Return `PERMISSION_DENIED`)

1. **Unauthenticated Read**: `GET /users/alice/entries/2026-12-10` with `auth == null`.
2. **Cross-User Profile Read**: `GET /users/alice` authenticated as `bob`.
3. **Cross-User Entry List Scraping**: `LIST /users/alice/entries` authenticated as `bob`.
4. **Unverified Email Write**: `CREATE /users/alice` with `auth.uid == 'alice'` and `email_verified == false`.
5. **Identity Spoofing on Entry Create**: `CREATE /users/alice/entries/2026-12-10` with payload `{ "uid": "bob", ... }`.
6. **Shadow Field Injection on Profile**: `CREATE /users/alice` with extra field `{ "isAdmin": true }`.
7. **Shadow Field Injection on Entry Update**: `UPDATE /users/alice/entries/2026-12-10` adding `{ "injectedRole": "super" }`.
8. **ID Poisoning**: `CREATE /users/alice/entries/bad$id..1234` violating `^[0-9]{4}-[0-9]{2}-[0-9]{2}$`.
9. **Out-of-Range Value Poisoning**: `CREATE /users/alice/entries/2026-12-10` with `{ "mood": 99, "sleepHours": 200 }`.
10. **Array Overflow (Denial of Wallet)**: `UPDATE /users/alice` with `habits` array containing 13 items (`> 12`).
11. **Client Timestamp Forgery**: `CREATE /users/alice/entries/2026-12-10` with `createdAt` set to a backdated client timestamp instead of `request.time`.
12. **Immutable Field Tampering**: `UPDATE /users/alice/entries/2026-12-10` attempting to mutate `createdAt` or `date`.
