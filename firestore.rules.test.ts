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

test('firebase-blueprint.json required keys match firestore.rules validation blueprints', () => {
  for (const reqKey of blueprint.entities.UserProfile.required) {
    assert.ok(rules.includes(`'${reqKey}'`), `Missing UserProfile key ${reqKey} in firestore.rules`);
  }
  for (const reqKey of blueprint.entities.JournalEntry.required) {
    assert.ok(rules.includes(`'${reqKey}'`), `Missing JournalEntry key ${reqKey} in firestore.rules`);
  }
});
