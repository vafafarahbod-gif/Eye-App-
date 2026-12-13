import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_HUD_SETTINGS, HudSettings } from './kinematics';
import {
  applyOpticalPresetToSettings,
  buildStarterPresets,
  deleteUserPreset,
  findMatchingPresetId,
  overwriteUserPresetById,
  parseUserPresets,
  serializeUserPresets,
  upsertUserPreset,
  validatePresetName,
} from './userPresets';

test('validatePresetName rejects empty/whitespace and trims valid names cleanly', () => {
  const empty = validatePresetName('   ');
  assert.equal(empty.valid, false);
  assert.ok(empty.error && empty.error.length > 0);

  const ok = validatePresetName('  Emerald   Pulse  Lab ');
  assert.equal(ok.valid, true);
  assert.equal(ok.trimmed, 'Emerald Pulse Lab');
  assert.equal(ok.error, null);

  const tooLong = validatePresetName('A'.repeat(45));
  assert.equal(tooLong.valid, false);
});

test('upsertUserPreset creates new presets, overwrites case-insensitively, and preserves audio mix on load', () => {
  const initial = buildStarterPresets();
  const customSettings: HudSettings = {
    ...DEFAULT_HUD_SETTINGS,
    interfacePhosphorProfile: 'emerald',
    quantumSuperposition: true,
    holoProjectionGrid: true,
    energyIntensity: 1.65,
    bloomIntensity: 0.74,
    muted: false,
    masterVolume: 0.9,
  };

  const savedRes = upsertUserPreset(initial, 'Emerald Quantum Lab', customSettings, 1700000100000);
  assert.equal(savedRes.error, null);
  assert.equal(savedRes.overwritten, false);
  assert.ok(savedRes.saved);
  assert.equal(savedRes.presets.length, initial.length + 1);
  assert.equal(savedRes.presets[0].name, 'Emerald Quantum Lab');

  // Matching preset detection highlights the exact saved preset
  assert.equal(findMatchingPresetId(savedRes.presets, customSettings), savedRes.saved.id);

  // Applying a preset restores optical parameters while preserving operator's mute & volume
  const mutedSettings: HudSettings = {
    ...DEFAULT_HUD_SETTINGS,
    muted: true,
    soundEnabled: false,
    masterVolume: 0.25,
  };
  const applied = applyOpticalPresetToSettings(mutedSettings, savedRes.saved.payload);
  assert.equal(applied.interfacePhosphorProfile, 'emerald');
  assert.equal(applied.quantumSuperposition, true);
  assert.equal(applied.holoProjectionGrid, true);
  assert.equal(applied.energyIntensity, 1.65);
  assert.equal(applied.muted, true, 'loading optical preset must preserve operator mute state');
  assert.equal(applied.masterVolume, 0.25, 'loading optical preset must preserve operator volume');

  // Case-insensitive duplicate name overwrites existing slot cleanly instead of duplicating
  const updatedSettings: HudSettings = {
    ...customSettings,
    energyIntensity: 1.9,
  };
  const overwriteRes = upsertUserPreset(
    savedRes.presets,
    'emerald quantum lab',
    updatedSettings,
    1700000200000,
  );
  assert.equal(overwriteRes.overwritten, true);
  assert.equal(overwriteRes.presets.length, savedRes.presets.length);
  assert.equal(overwriteRes.saved?.payload.energyIntensity, 1.9);
});

test('overwriteUserPresetById, deleteUserPreset, and JSON serialization round-trip reliably', () => {
  const starters = buildStarterPresets();
  const modifiedSettings: HudSettings = {
    ...DEFAULT_HUD_SETTINGS,
    interfacePhosphorProfile: 'amber',
    bloomIntensity: 0.88,
  };

  const overwritten = overwriteUserPresetById(
    starters,
    starters[0].id,
    modifiedSettings,
    1700000300000,
  );
  assert.ok(overwritten.updated);
  assert.equal(overwritten.updated.payload.interfacePhosphorProfile, 'amber');
  assert.equal(overwritten.updated.payload.bloomIntensity, 0.88);

  const json = serializeUserPresets(overwritten.presets);
  const parsed = parseUserPresets(json);
  assert.equal(parsed.length, overwritten.presets.length);
  assert.equal(parsed[0].payload.bloomIntensity, 0.88);

  const remaining = deleteUserPreset(parsed, parsed[0].id);
  assert.equal(remaining.length, parsed.length - 1);

  // Empty array persists cleanly as empty rather than re-seeding starters
  assert.equal(parseUserPresets(serializeUserPresets([])).length, 0);
  // Null (first-ever launch) seeds starter presets
  assert.equal(parseUserPresets(null).length, starters.length);
});
