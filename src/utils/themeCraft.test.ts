import test from 'node:test';
import assert from 'node:assert/strict';
import { THEMES } from './themes';
import {
  getDefaultVariantId,
  getThemeCraftConfig,
  isNonHogwartsTheme,
  isPaperRuling,
  isValidVariantForTheme,
  resolveActiveVariant,
  resolveEffectiveSoundscape,
  THEME_CRAFT_REGISTRY,
  toggleDayStampInMap,
  type NonHogwartsThemeId,
} from './themeCraft';

test('every non-Hogwarts theme has a complete craft config with exactly 3 distinct sub-variants', () => {
  const nonHogwartsThemes = THEMES.filter((t) => t.id !== 'hogwarts-archive');
  assert.equal(nonHogwartsThemes.length, 9);

  for (const theme of nonHogwartsThemes) {
    assert.equal(isNonHogwartsTheme(theme.id), true);
    const cfg = getThemeCraftConfig(theme.id);
    assert.ok(cfg, `Missing craft config for ${theme.id}`);
    assert.equal(cfg.variants.length, 3, `${theme.id} must define exactly 3 sub-variants`);

    const ids = new Set(cfg.variants.map((v) => v.id));
    assert.equal(ids.size, 3, `${theme.id} variant IDs must be unique`);
    for (const v of cfg.variants) {
      assert.match(v.paperHex, /^#[0-9A-Fa-f]{6}$/);
      assert.match(v.bandHex, /^#[0-9A-Fa-f]{6}$/);
      assert.match(v.accentHex, /^#[0-9A-Fa-f]{6}$/);
      assert.match(v.secondaryHex, /^#[0-9A-Fa-f]{6}$/);
    }
  }

  assert.equal(isNonHogwartsTheme('hogwarts-archive'), false);
  assert.equal(getThemeCraftConfig('hogwarts-archive'), null);
});

test('resolveActiveVariant honors stored map, leather finish sync, and safe defaults', () => {
  assert.equal(
    resolveActiveVariant('kyoto-mist', { 'kyoto-mist': 'sakura-washi' })?.id,
    'sakura-washi'
  );
  assert.equal(
    resolveActiveVariant('kyoto-mist', { 'kyoto-mist': 'not-real' })?.id,
    getDefaultVariantId('kyoto-mist')
  );
  assert.equal(
    resolveActiveVariant('leather-journal', {}, 'racing-green')?.id,
    'racing-green'
  );
  assert.equal(resolveActiveVariant('hogwarts-archive', {}), null);
  assert.equal(isValidVariantForTheme('riso-pastel', 'sunflower-teal'), true);
  assert.equal(isValidVariantForTheme('riso-pastel', 'sakura-washi'), false);
});

test('isPaperRuling validates only supported stationery ruling modes', () => {
  assert.equal(isPaperRuling('plain'), true);
  assert.equal(isPaperRuling('ruled'), true);
  assert.equal(isPaperRuling('dot-grid'), true);
  assert.equal(isPaperRuling('grid'), false);
  assert.equal(isPaperRuling(null), false);
});

test('resolveEffectiveSoundscape maps auto mode to each theme default soundscape and respects off/manual', () => {
  assert.equal(resolveEffectiveSoundscape('kyoto-mist', 'off'), 'off');
  assert.equal(resolveEffectiveSoundscape('kyoto-mist', 'auto'), 'kyoto-garden');
  assert.equal(resolveEffectiveSoundscape('forest-ochre', 'auto'), 'forest-wind');
  assert.equal(resolveEffectiveSoundscape('lavender-press', 'auto'), 'print-studio');
  assert.equal(resolveEffectiveSoundscape('riso-pastel', 'auto'), 'riso-atelier');
  assert.equal(resolveEffectiveSoundscape('night-edition', 'auto'), 'night-desk');
  assert.equal(resolveEffectiveSoundscape('leather-journal', 'auto'), 'study-hearth');
  assert.equal(resolveEffectiveSoundscape('newsprint', 'auto'), 'quiet-library');
  assert.equal(resolveEffectiveSoundscape('kyoto-mist', 'forest-wind'), 'forest-wind');
  assert.equal(resolveEffectiveSoundscape('hogwarts-archive', 'auto', 'ravenclaw'), 'ravenclaw');
});

test('toggleDayStampInMap creates archival stamp with theme stampKind and toggles cleanly off', () => {
  const first = toggleDayStampInMap({}, '2026-12-13', 'kyoto-mist', 'sakura-washi', 1700000000000);
  assert.equal(first.stamped, true);
  assert.ok(first.record);
  assert.equal(first.record.stampKind, 'hanko');
  assert.equal(first.record.variantId, 'sakura-washi');
  assert.equal(first.next['2026-12-13'].stampedAtMs, 1700000000000);

  // Invalid variant falls back safely to default variant for theme
  const fallback = toggleDayStampInMap(
    first.next,
    '2026-12-14',
    'lavender-press' as NonHogwartsThemeId,
    'invalid-id',
    1700000005000
  );
  assert.equal(fallback.record?.variantId, THEME_CRAFT_REGISTRY['lavender-press'].variants[0].id);
  assert.equal(fallback.record?.stampKind, 'proof-mark');

  // Re-toggling existing date removes the stamp cleanly
  const removed = toggleDayStampInMap(
    fallback.next,
    '2026-12-13',
    'kyoto-mist',
    'sakura-washi',
    1700000010000
  );
  assert.equal(removed.stamped, false);
  assert.equal(removed.record, null);
  assert.equal(removed.next['2026-12-13'], undefined);
  assert.ok(removed.next['2026-12-14']);
});
