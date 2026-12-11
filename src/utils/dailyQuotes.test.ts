import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DAILY_QUOTES,
  formatQuoteAsPrompt,
  getDayNumberFromIso,
  getQuoteForDate,
} from './dailyQuotes';

test('DAILY_QUOTES contains at least 30 unique, complete entries', () => {
  assert.ok(DAILY_QUOTES.length >= 30);
  const seenText = new Set<string>();
  for (const quote of DAILY_QUOTES) {
    assert.ok(quote.text.trim().length > 10);
    assert.ok(quote.author.trim().length > 1);
    assert.ok(quote.theme.trim().length > 1);
    assert.equal(seenText.has(quote.text), false, `Duplicate quote text: ${quote.text}`);
    seenText.add(quote.text);
  }
});

test('getQuoteForDate is deterministic for the same calendar date and refreshes across consecutive days', () => {
  const day1a = getQuoteForDate('2026-12-11');
  const day1b = getQuoteForDate('2026-12-11');
  const day2 = getQuoteForDate('2026-12-12');
  const day3 = getQuoteForDate('2026-12-13');

  assert.deepEqual(day1a, day1b);
  assert.notEqual(day1a.id, day2.id);
  assert.notEqual(day2.id, day3.id);
  assert.notEqual(day1a.id, day3.id);
});

test('getQuoteForDate cycles cleanly with positive and negative offsets and wraps around', () => {
  const base = getQuoteForDate('2026-12-11', 0);
  const next = getQuoteForDate('2026-12-11', 1);
  const wrapped = getQuoteForDate('2026-12-11', DAILY_QUOTES.length);
  const prev = getQuoteForDate('2026-12-11', -1);

  assert.notEqual(base.id, next.id);
  assert.deepEqual(base, wrapped);
  assert.deepEqual(prev, getQuoteForDate('2026-12-10', 0));
});

test('getDayNumberFromIso and getQuoteForDate handle malformed inputs safely', () => {
  assert.equal(getDayNumberFromIso('not-a-date'), 0);
  const fallback = getQuoteForDate('invalid');
  assert.equal(fallback.id, DAILY_QUOTES[0].id);
});

test('formatQuoteAsPrompt produces a clean reflection prompt string', () => {
  const sample = DAILY_QUOTES[0];
  const prompt = formatQuoteAsPrompt(sample);
  assert.ok(prompt.includes(sample.text));
  assert.ok(prompt.includes(sample.author));
});
