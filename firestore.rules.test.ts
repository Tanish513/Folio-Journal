import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { THEMES } from './src/utils/themes';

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
  assert.match(rules, /match \/entries\/\{entryId\}[\s\S]*allow get: if isOwner\(userId\)[\s\S]*resource == null \|\| existing\(\)\.uid == request\.auth\.uid/);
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

test('firebase-blueprint.json required keys and app themes match firestore.rules validation blueprints', () => {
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

  const blueprintThemes: string[] = blueprint.entities.UserProfile.properties.theme.enum;
  for (const theme of THEMES) {
    assert.ok(
      blueprintThemes.includes(theme.id),
      `Missing app theme ${theme.id} in firebase-blueprint.json`
    );
    assert.ok(
      rules.includes(`'${theme.id}'`),
      `Missing app theme ${theme.id} in firestore.rules`
    );
  }
  for (const themeId of blueprintThemes) {
    assert.ok(rules.includes(`'${themeId}'`), `Missing blueprint theme ${themeId} in firestore.rules`);
  }
  assert.ok(
    blueprintThemes.includes('kyoto-mist'),
    'Expected kyoto-mist in firebase-blueprint.json theme enum'
  );
  assert.ok(
    blueprintThemes.includes('leather-journal'),
    'Expected leather-journal in firebase-blueprint.json theme enum'
  );
  assert.ok(
    blueprintThemes.includes('hogwarts-archive'),
    'Expected hogwarts-archive in firebase-blueprint.json theme enum'
  );
});

test('JournalEntry optional intraday logs and daily tasks are bounded and synchronized with blueprint', () => {
  assert.ok(blueprint.entities.JournalEntry.properties.logs, 'Missing logs in blueprint JournalEntry');
  assert.ok(blueprint.entities.JournalEntry.properties.tasks, 'Missing tasks in blueprint JournalEntry');
  assert.match(rules, /function isValidIntradayLogs\(listVal\)/);
  assert.match(rules, /listVal\.size\(\) <= 24/);
  assert.match(rules, /function isValidDailyTasks\(listVal\)/);
  assert.match(rules, /listVal\.size\(\) <= 30/);
  assert.match(rules, /'priority', 'category', 'carriedFromDate', 'subtasks', 'notes'/);
  assert.match(rules, /item\.priority in \['high', 'medium', 'low'\]/);
  assert.match(rules, /item\.category\.size\(\) <= 24/);
  assert.match(rules, /function isValidTaskSubtaskItem\(sub\)/);
  assert.match(rules, /sub\.text\.size\(\) <= 140/);
  assert.match(rules, /function isValidTaskSubtasks\(listVal\)/);
  assert.match(rules, /listVal\.size\(\) <= 15/);
  assert.match(rules, /item\.notes\.size\(\) <= 2500/);
  assert.match(rules, /!\('logs' in data\) \|\| isValidIntradayLogs\(data\.logs\)/);
  assert.match(rules, /!\('tasks' in data\) \|\| isValidDailyTasks\(data\.tasks\)/);
});

test('JournalEntry supports zero-knowledge AES-256-GCM encrypted envelopes and blocks downgrade to plaintext', () => {
  assert.ok(blueprint.entities.JournalEntry.properties.encrypted, 'Missing encrypted in blueprint JournalEntry');
  assert.ok(blueprint.entities.JournalEntry.properties.encVersion, 'Missing encVersion in blueprint JournalEntry');
  assert.ok(blueprint.entities.JournalEntry.properties.ciphertext, 'Missing ciphertext in blueprint JournalEntry');
  assert.ok(blueprint.entities.JournalEntry.properties.iv, 'Missing iv in blueprint JournalEntry');
  assert.match(rules, /function isValidEncryptedJournalEntry\(data, userId, entryId\)/);
  assert.match(rules, /data\.keys\(\)\.hasOnly\(\[\s*'uid', 'date', 'encrypted', 'encVersion', 'ciphertext', 'iv', 'createdAt', 'updatedAt'/);
  assert.match(rules, /data\.encrypted is bool && data\.encrypted == true/);
  assert.match(rules, /data\.encVersion is int && data\.encVersion == 1/);
  assert.match(rules, /data\.ciphertext is string && data\.ciphertext\.size\(\) >= 16 && data\.ciphertext\.size\(\) <= 900000/);
  assert.match(rules, /data\.iv is string && data\.iv\.size\(\) >= 8 && data\.iv\.size\(\) <= 64/);
  assert.match(rules, /!\('encrypted' in existing\(\)\)[\s\S]*isValidPlaintextJournalEntry\(incoming\(\), userId, entryId\)/);
});

