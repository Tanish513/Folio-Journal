import test from 'node:test';
import assert from 'node:assert/strict';
import type { JournalEntry } from '../types/journal';
import {
  buildCloudOfflineFallback,
  parseStoredEntries,
  reconcileCloudHydration,
  removeSyncedDatesFromLocal,
  upsertEntryInList,
} from './entrySync';

function makeEntry(overrides: Partial<JournalEntry> & { date: string }): JournalEntry {
  return {
    title: 'Note',
    body: 'Reflection body',
    highlight: '',
    prompt: '',
    mood: 4,
    energy: 4,
    sleepHours: 7.5,
    completedHabits: [],
    tags: [],
    isMilestone: false,
    isSample: false,
    updatedAtMs: 1_000,
    ...overrides,
  };
}

test('parseStoredEntries keeps valid entries when one record is malformed and deduplicates by date', () => {
  const raw = JSON.stringify([
    null,
    { date: 'not-a-date', title: 'Bad' },
    makeEntry({ date: '2026-12-10', title: 'Sample version', isSample: true, updatedAtMs: 2_000 }),
    makeEntry({ date: '2026-12-10', title: 'Personal version', isSample: false, updatedAtMs: 1_500 }),
    makeEntry({ date: '2026-12-11', title: 'Today entry', isSample: false, updatedAtMs: 3_000 }),
  ]);

  const parsed = parseStoredEntries(raw);
  assert.ok(parsed);
  assert.equal(parsed.length, 2);
  assert.equal(parsed[0].date, '2026-12-11');
  assert.equal(parsed[1].date, '2026-12-10');
  assert.equal(parsed[1].title, 'Personal version');
  assert.equal(parsed[1].isSample, false);
});

test('upsertEntryInList replaces same-date entry, clears isSample, and sorts newest first', () => {
  const existing = [
    makeEntry({ date: '2026-12-10', title: 'Sample', isSample: true }),
    makeEntry({ date: '2026-12-09', title: 'Earlier', isSample: false }),
  ];

  const updated = upsertEntryInList(
    existing,
    makeEntry({ date: '2026-12-10', title: 'User edited', isSample: true })
  );
  assert.equal(updated.length, 2);
  assert.equal(updated[0].date, '2026-12-10');
  assert.equal(updated[0].title, 'User edited');
  assert.equal(updated[0].isSample, false);
});

test('reconcileCloudHydration preserves entries saved mid-sync and failed local uploads', () => {
  const staleCloud = [makeEntry({ date: '2026-12-08', title: 'Old cloud entry', updatedAtMs: 1_000 })];
  const justSaved = makeEntry({ date: '2026-12-11', title: 'Saved during sync', updatedAtMs: 5_000 });
  const failedLocal = makeEntry({ date: '2026-12-10', title: 'Failed upload entry', updatedAtMs: 4_000 });

  const reconciled = reconcileCloudHydration({
    cloudEntries: staleCloud,
    currentStateEntries: [justSaved],
    sessionSavedDates: new Set(['2026-12-11']),
    failedUploadEntries: [failedLocal],
  });

  assert.deepEqual(
    reconciled.map((e) => e.date),
    ['2026-12-11', '2026-12-10', '2026-12-08']
  );
  assert.equal(reconciled[0].title, 'Saved during sync');
  assert.equal(reconciled[1].title, 'Failed upload entry');
});

test('buildCloudOfflineFallback surfaces cached cloud entries and personal local entries without starter samples', () => {
  const fallback = buildCloudOfflineFallback({
    cachedCloudEntries: [makeEntry({ date: '2026-12-09', title: 'Cached cloud entry' })],
    localEntries: [
      makeEntry({ date: '2026-12-07', title: 'Starter sample', isSample: true }),
      makeEntry({ date: '2026-12-10', title: 'Local personal entry', isSample: false }),
    ],
    currentStateEntries: [makeEntry({ date: '2026-12-11', title: 'Session entry', updatedAtMs: 9_000 })],
    sessionSavedDates: new Set(['2026-12-11']),
  });

  assert.deepEqual(
    fallback.map((e) => e.date),
    ['2026-12-11', '2026-12-10', '2026-12-09']
  );
  assert.ok(fallback.every((e) => !e.isSample));
});

test('removeSyncedDatesFromLocal prunes uploaded personal entries while keeping sample entries intact', () => {
  const local = [
    makeEntry({ date: '2026-12-11', title: 'Uploaded personal', isSample: false }),
    makeEntry({ date: '2026-12-10', title: 'Still unsynced', isSample: false }),
    makeEntry({ date: '2026-12-09', title: 'Sample day', isSample: true }),
  ];

  const pruned = removeSyncedDatesFromLocal(local, new Set(['2026-12-11', '2026-12-09']));
  assert.deepEqual(
    pruned.map((e) => e.date),
    ['2026-12-10', '2026-12-09']
  );
});
