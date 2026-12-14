import test from 'node:test';
import assert from 'node:assert/strict';
import {
  generateSpellParticles,
  getHogwartsMarginNote,
  getHogwartsSpell,
  getHouseWandProfile,
  getSpellStageOverlayDurationMs,
  HOGWARTS_MARGIN_NOTES,
  HOGWARTS_SPELLS,
  resolveSpellEffect,
} from './hogwartsSpells';

test('spellbook exposes Lumos, Nox, Wingardium Leviosa, Patronum, Alohomora, and Mischief Managed', () => {
  const ids = HOGWARTS_SPELLS.map((s) => s.id);
  assert.deepEqual(ids, ['lumos', 'nox', 'leviosa', 'patronum', 'alohomora', 'mischief']);
  assert.equal(getHogwartsSpell('leviosa').incantation, 'Wingardium Leviosa');
  assert.equal(getHogwartsSpell('lumos').particleShape, 'star');
  assert.equal(getHogwartsSpell('leviosa').particleShape, 'feather');
});

test('Lumos and Nox switch wizarding light mode and activate wand light', () => {
  const afterNox = resolveSpellEffect(
    'nox',
    { wizardingLight: 'lumos', wandLightOn: false, discreetMode: false },
    'gryffindor'
  );
  assert.equal(afterNox.wizardingLight, 'nox');
  assert.equal(afterNox.wandLightOn, true);

  const afterLumos = resolveSpellEffect(
    'lumos',
    { wizardingLight: 'nox', wandLightOn: false, discreetMode: true },
    'ravenclaw'
  );
  assert.equal(afterLumos.wizardingLight, 'lumos');
  assert.equal(afterLumos.wandLightOn, true);
  assert.equal(afterLumos.discreetMode, true);
});

test('Wingardium Leviosa triggers timed levitation without altering light or privacy mode', () => {
  const res = resolveSpellEffect(
    'leviosa',
    { wizardingLight: 'lumos', wandLightOn: true, discreetMode: false },
    'hufflepuff'
  );
  assert.ok(res.levitateMs >= 3500);
  assert.equal(res.wizardingLight, 'lumos');
  assert.equal(res.wandLightOn, true);
  assert.equal(res.discreetMode, false);
});

test('Alohomora lifts discreet veil & cycles margin notes; Mischief Managed toggles discreet veil', () => {
  const unlocked = resolveSpellEffect(
    'alohomora',
    { wizardingLight: 'lumos', wandLightOn: false, discreetMode: true },
    'slytherin'
  );
  assert.equal(unlocked.discreetMode, false);
  assert.equal(unlocked.cycleMarginNote, true);

  const veiled = resolveSpellEffect(
    'mischief',
    { wizardingLight: 'lumos', wandLightOn: false, discreetMode: false },
    'slytherin'
  );
  assert.equal(veiled.discreetMode, true);
  assert.equal(veiled.bannerTitle, 'Mischief Managed!');
  const unveiled = resolveSpellEffect(
    'mischief',
    { wizardingLight: 'lumos', wandLightOn: false, discreetMode: true },
    'slytherin'
  );
  assert.equal(unveiled.discreetMode, false);
  assert.equal(unveiled.bannerTitle, 'I Solemnly Swear…');

  const footprints = generateSpellParticles('mischief', 640, 420, 99, { width: 1440, height: 900 });
  assert.equal(footprints.length, getHogwartsSpell('mischief').particleCount);
  assert.ok(footprints.every((p) => p.shape === 'footprint'));
});

test('Expecto Patronum references the active House Patronus and activates wand light', () => {
  const wand = getHouseWandProfile('ravenclaw');
  const outcome = resolveSpellEffect(
    'patronum',
    { wizardingLight: 'lumos', wandLightOn: false, discreetMode: false },
    'ravenclaw'
  );
  assert.equal(outcome.wandLightOn, true);
  assert.ok(outcome.announcement.includes(wand.patronus));
});

test('generateSpellParticles produces deterministic full-viewport particles matching each spell profile', () => {
  const feathersA = generateSpellParticles('leviosa', 1200, 760, 12345, { width: 1440, height: 900 });
  const feathersB = generateSpellParticles('leviosa', 1200, 760, 12345, { width: 1440, height: 900 });
  assert.equal(feathersA.length, getHogwartsSpell('leviosa').particleCount);
  assert.equal(feathersA[0].shape, 'feather');
  assert.equal(feathersA[0].x, feathersB[0].x);
  assert.equal(feathersA[0].vy, feathersB[0].vy);
  // Leviosa feathers drift upward across a wide horizontal span of the viewport
  assert.ok(feathersA.every((p) => p.gravity < 0));
  const xs = feathersA.map((p) => p.x);
  assert.ok(Math.max(...xs) - Math.min(...xs) > 700);
});

test('getSpellStageOverlayDurationMs returns bounded positive display durations for every spell', () => {
  for (const spell of HOGWARTS_SPELLS) {
    const ms = getSpellStageOverlayDurationMs(spell.id);
    assert.ok(ms >= 2400 && ms <= 5000);
  }
});

test('getHogwartsMarginNote cycles deterministically through curated textbook notes', () => {
  const first = getHogwartsMarginNote('2026-12-11', 0);
  const next = getHogwartsMarginNote('2026-12-11', 1);
  const wrapped = getHogwartsMarginNote('2026-12-11', HOGWARTS_MARGIN_NOTES.length);
  assert.notEqual(first.id, next.id);
  assert.equal(first.id, wrapped.id);
});
