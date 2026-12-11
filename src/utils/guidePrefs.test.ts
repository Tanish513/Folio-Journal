import test from 'node:test';
import assert from 'node:assert/strict';
import {
  INTRO_DISMISSED_STORAGE_KEY,
  loadIntroDismissed,
  saveIntroDismissed,
  type StorageLike,
} from './guidePrefs';

function createMemoryStorage(): StorageLike {
  const map = new Map<string, string>();
  return {
    getItem: (key) => map.get(key) ?? null,
    setItem: (key, value) => {
      map.set(key, value);
    },
  };
}

test('loadIntroDismissed defaults to false on first visit', () => {
  const mem = createMemoryStorage();
  assert.equal(loadIntroDismissed(mem), false);
});

test('saveIntroDismissed persists dismissed and restored states cleanly', () => {
  const mem = createMemoryStorage();
  saveIntroDismissed(true, mem);
  assert.equal(mem.getItem(INTRO_DISMISSED_STORAGE_KEY), '1');
  assert.equal(loadIntroDismissed(mem), true);

  saveIntroDismissed(false, mem);
  assert.equal(mem.getItem(INTRO_DISMISSED_STORAGE_KEY), '0');
  assert.equal(loadIntroDismissed(mem), false);
});

test('loadIntroDismissed gracefully handles throwing storage', () => {
  const broken: StorageLike = {
    getItem: () => {
      throw new Error('Blocked');
    },
    setItem: () => {
      throw new Error('Blocked');
    },
  };
  assert.equal(loadIntroDismissed(broken), false);
  assert.equal(saveIntroDismissed(true, broken), true);
});
