import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeGraticuleLayout,
  computeReticleOcclusionMask,
  formatBearingDeg,
  formatSignedCoord,
} from './calibrationGraticule';

test('formatSignedCoord formats signed milliradian coordinates with fixed zero padding', () => {
  assert.equal(formatSignedCoord(0), '000');
  assert.equal(formatSignedCoord(20), '+020');
  assert.equal(formatSignedCoord(-30), '-030');
  assert.equal(formatSignedCoord(110), '+110');
});

test('formatBearingDeg normalizes negative and multi-turn angles cleanly into 000.0..359.9', () => {
  assert.equal(formatBearingDeg(0), '000.0°');
  assert.equal(formatBearingDeg(-45), '315.0°');
  assert.equal(formatBearingDeg(372.4), '012.4°');
  assert.equal(formatBearingDeg(720), '000.0°');
});

test('computeGraticuleLayout generates centered principal axes, vernier ticks, polar rings, and quadrant fiducials', () => {
  const layout = computeGraticuleLayout(1440, 900, 720, 450, 443);

  assert.ok(layout.majorSpacingPx >= 76 && layout.majorSpacingPx <= 128);
  assert.equal(layout.subdivisions, 4);

  const principalX = layout.xLines.find((l) => l.isPrincipal);
  const principalY = layout.yLines.find((l) => l.isPrincipal);
  assert.ok(principalX && Math.abs(principalX.pos - 720) < 1e-6 && principalX.coordMrad === 0);
  assert.ok(principalY && Math.abs(principalY.pos - 450) < 1e-6 && principalY.coordMrad === 0);

  // Positive elevation is above center (smaller screen Y)
  const upperY = layout.yLines.find((l) => l.pos < 450);
  const lowerY = layout.yLines.find((l) => l.pos > 450);
  assert.ok(upperY && upperY.coordMrad > 0);
  assert.ok(lowerY && lowerY.coordMrad < 0);

  assert.equal(layout.reticleRings.length, 3);
  assert.ok(layout.reticleRings[0].radiusPx > 443);
  assert.equal(layout.cornerFiducials.length, 4);
  assert.ok(layout.xAxisTicks.length > 10 && layout.yAxisTicks.length > 6);
});

test('computeReticleOcclusionMask attenuates softly behind the optical core and reaches full opacity outside', () => {
  const inside = computeReticleOcclusionMask(720, 450, 720, 450, 440);
  const edge = computeReticleOcclusionMask(720 + 440 * 0.94, 450, 720, 450, 440);
  const outside = computeReticleOcclusionMask(720 + 520, 450, 720, 450, 440);

  assert.ok(inside < 0.2, 'center behind core should be attenuated');
  assert.ok(edge > inside && edge < outside, 'transition zone should interpolate monotonically');
  assert.equal(outside, 1.0, 'outer optical bench area should be full strength');
});
