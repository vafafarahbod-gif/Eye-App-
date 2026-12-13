import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeEffectiveMasterGain,
  formatMasterDb,
  formatMasterPercent,
  linearVolumeToDb,
  nudgeMasterVolume,
  resolveMasterVolumePatch,
} from './masterAudioControl';

test('linearVolumeToDb and formatMasterDb produce accurate acoustic decibel readouts', () => {
  assert.equal(linearVolumeToDb(1, false), 0);
  assert.equal(formatMasterDb(1, false), '0.0 dB');
  assert.equal(formatMasterDb(0.5, false), '-6.0 dB');
  assert.equal(formatMasterDb(0.72, false), '-2.9 dB');
  assert.equal(formatMasterDb(0, false), '-∞ dB');
  assert.equal(formatMasterDb(0.72, true), '-∞ dB');
  assert.equal(formatMasterPercent(0.72, false), '72%');
  assert.equal(formatMasterPercent(0.72, true), '0%');
});

test('resolveMasterVolumePatch clamps precision and auto-unmutes when volume is raised', () => {
  const raised = resolveMasterVolumePatch(0.846, true);
  assert.equal(raised.masterVolume, 0.85);
  assert.equal(raised.muted, false);
  assert.equal(raised.soundEnabled, true);

  const clampedHigh = resolveMasterVolumePatch(1.5, false);
  assert.equal(clampedHigh.masterVolume, 1);

  const zeroWhileMuted = resolveMasterVolumePatch(0, true);
  assert.equal(zeroWhileMuted.masterVolume, 0);
  assert.equal(zeroWhileMuted.muted, true);
  assert.equal(zeroWhileMuted.soundEnabled, false);
});

test('nudgeMasterVolume steps cleanly and restores sound when nudged upward from muted', () => {
  const upFromMuted = nudgeMasterVolume(0.72, 0.05, true);
  assert.equal(upFromMuted.masterVolume, 0.05);
  assert.equal(upFromMuted.muted, false);

  const down = nudgeMasterVolume(0.72, -0.05, false);
  assert.equal(down.masterVolume, 0.67);
  assert.equal(down.muted, false);

  const floor = nudgeMasterVolume(0.02, -0.05, false);
  assert.equal(floor.masterVolume, 0);
});

test('computeEffectiveMasterGain enforces silent floor on mute or zero volume and scales smoothly', () => {
  assert.equal(computeEffectiveMasterGain(0.72, 1.0, true, false), 0.0001);
  assert.equal(computeEffectiveMasterGain(0, 1.2, false, true), 0.0001);
  assert.ok(Math.abs(computeEffectiveMasterGain(0.8, 1.0, false, true) - 0.8) < 1e-6);
  assert.equal(computeEffectiveMasterGain(1.0, 1.6, false, true), 1.35);
});
