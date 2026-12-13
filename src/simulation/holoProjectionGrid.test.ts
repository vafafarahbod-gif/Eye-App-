import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeHoloProjectionPalette,
  computeHoloPulseWave,
  createHoloCamera,
  HOLO_CORE_ANCHOR_Z,
  projectHoloPoint3D,
} from './holoProjectionGrid';

test('projectHoloPoint3D converges symmetrically toward horizon vanishing point with depth', () => {
  const cam = createHoloCamera(1440, 900, 0, 0, 0.65);

  const nearLeft = projectHoloPoint3D(-3, 0, 3.0, cam);
  const nearRight = projectHoloPoint3D(3, 0, 3.0, cam);
  const farLeft = projectHoloPoint3D(-3, 0, 14.0, cam);
  const farRight = projectHoloPoint3D(3, 0, 14.0, cam);

  assert.equal(nearLeft.visible, true);
  assert.equal(farLeft.visible, true);
  // Perspective foreshortening: near span is significantly wider than far span
  const nearSpan = nearRight.sx - nearLeft.sx;
  const farSpan = farRight.sx - farLeft.sx;
  assert.ok(nearSpan > farSpan * 2.5, 'perspective rails must narrow toward the vanishing point');
  // Symmetry around horizontal center
  assert.ok(Math.abs((nearLeft.sx + nearRight.sx) * 0.5 - 720) < 0.01);
  // Foreground floor points appear lower on screen than distant horizon floor points
  assert.ok(nearLeft.sy > farLeft.sy, 'closer floor lines should project lower on screen');
  assert.ok(nearLeft.depthFade > farLeft.depthFade, 'closer points should have stronger depth fade');
});

test('projectHoloPoint3D clips points behind camera near plane and responds to pointer parallax', () => {
  const camCenter = createHoloCamera(1440, 900, 0, 0, 1.0);
  const camShifted = createHoloCamera(1440, 900, 0.8, 0.4, 1.0);

  const behind = projectHoloPoint3D(0, 0, -2.0, camCenter);
  assert.equal(behind.visible, false);

  const p0 = projectHoloPoint3D(0, 0, HOLO_CORE_ANCHOR_Z, camCenter);
  const p1 = projectHoloPoint3D(0, 0, HOLO_CORE_ANCHOR_Z, camShifted);
  assert.equal(p0.visible, true);
  assert.equal(p1.visible, true);
  assert.ok(p1.sx < p0.sx, 'shifting camera right should project world origin leftward');
  assert.notEqual(p1.sy, p0.sy);
});

test('computeHoloPulseWave radiates outward with bounded amplitude and boosts with core activation', () => {
  const waveIdle = computeHoloPulseWave(2.6, 1.0, 0);
  const waveOffPeak = computeHoloPulseWave(8.5, 1.0, 0);
  const waveActive = computeHoloPulseWave(4.0, 1.0, 1.0);

  assert.ok(waveIdle >= 0 && waveIdle <= 1);
  assert.ok(waveIdle > waveOffPeak * 3, 'pulse wave should peak cleanly at current wave radius');
  assert.ok(waveActive > 0.7 && waveActive <= 1, 'core activation should boost wave pulse');
});

test('computeHoloProjectionPalette shifts smoothly toward Cherenkov violet in quantum mode', () => {
  const classical = computeHoloProjectionPalette(1.0, 0, 0);
  const quantum = computeHoloProjectionPalette(1.0, 0.5, 1.0);

  assert.ok(quantum.intensity > classical.intensity);
  assert.ok(quantum.gridAccentRgb[2] > classical.gridAccentRgb[2]);
  assert.ok(quantum.gridPrimaryRgb[0] > classical.gridPrimaryRgb[0]);
});
