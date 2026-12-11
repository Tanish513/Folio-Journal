import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const rules = readFileSync('firestore.rules', 'utf8');
const blueprint = JSON.parse(readFileSync('firebase-blueprint.json', 'utf8'));

test('firestore.rules enforces default-deny catch-all and rules_version 2', () => {
  assert.match(rules, /rules_version\s*=\s*'2';/);
  assert.match(rules, /match\s+\/\{document=\*\*\}\s*\{\s*allow read, write: if false;/);
});

test('Dirty Dozen #1-#4: blocks unauthenticated reads, cross-user access, and unverified writes', () => {
  assert.match(rules, /function isVerified\(\)\s*\{\s*return isSignedIn\(\) && request\.auth\.token\.email_verified == true;/);
  assert.match(rules, /function isOwner\(userId\)\s*\{\s*return isSignedIn\(\) && request\.auth\.uid == userId;/);
  assert.match(rules, /allow list: if false;/);
  assert.match(rules, /allow list: if isOwner\(userId\)[\s\S]*resource\.data\.uid == request\.auth\.uid;/);
});

test('Dirty Dozen #5-#12: enforces strict schema keys, bounds, IDs, Master Gate, and server timestamps', () => {
  assert.match(rules, /isValidUserProfile\(incoming\(\), userId\)/);
  assert.match(rules, /isValidJournalEntry\(incoming\(\), userId, entryId\)/);
  assert.match(rules, /data\.keys\(\)\.hasOnly\(\[\s*'uid', 'date', 'title'/);
  assert.match(rules, /isValidDateId\(entryId\)/);
  assert.match(rules, /data\.mood is int && data\.mood >= 1 && data\.mood <= 5/);
  assert.match(rules, /data\.sleepHours is number && data\.sleepHours >= 0 && data\.sleepHours <= 24/);
  assert.match(rules, /isValidStringList\(data\.habits, 12\)/);
  assert.match(rules, /incoming\(\)\.createdAt == request\.time/);
  assert.match(rules, /incoming\(\)\.createdAt == existing\(\)\.createdAt/);
  assert.match(rules, /exists\(\/databases\/\$\(database\)\/documents\/users\/\$\(userId\)\)/);
});

test('Diary E2EE rules enforce 600k PBKDF2 floor, private isolation, zero-scraping invites, and no interactions on private entries', () => {
  assert.match(rules, /data\.passphraseIterations is int && data\.passphraseIterations >= 600000/);
  assert.match(rules, /match \/diaryVaults\/\{userId\}[\s\S]*allow get: if isOwner\(userId\)/);
  assert.match(rules, /match \/diaryInvites\/\{inviteCode\}[\s\S]*allow list: if false;/);
  assert.match(rules, /data\.visibility != 'private'[\s\S]*data\.recipientUids\.size\(\) == 0/);
  assert.match(rules, /function canInteractWithSharedDiary\(entryId\)[\s\S]*\.data\.visibility != 'private'/);
  assert.match(rules, /match \/interactions\/\{interactionId\}[\s\S]*canInteractWithSharedDiary\(entryId\)/);
});

test('firebase-blueprint.json required keys match firestore.rules validation blueprints', () => {
  const entityNames = [
    'UserProfile',
    'JournalEntry',
    'DiaryVault',
    'DiaryInvite',
    'DiaryFriend',
    'DiaryEntryDoc',
    'DiaryInteraction',
  ] as const;
  for (const entity of entityNames) {
    for (const reqKey of blueprint.entities[entity].required) {
      assert.ok(rules.includes(`'${reqKey}'`), `Missing ${entity} key ${reqKey} in firestore.rules`);
    }
  }
  for (const themeId of blueprint.entities.UserProfile.properties.theme.enum) {
    assert.ok(rules.includes(`'${themeId}'`), `Missing theme ${themeId} in firestore.rules`);
  }
  assert.ok(
    blueprint.entities.UserProfile.properties.theme.enum.includes('leather-journal'),
    'Expected leather-journal in firebase-blueprint.json theme enum'
  );
});
