import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeCoreOcclusionMask,
  computeGridLineIllumination,
  computeNodeCrosshairActivation,
  computeWireframeScanState,
} from './wireframeScan';

test('computeWireframeScanState produces bounded continuous orthogonal sweep coordinates', () => {
  const s0 = computeWireframeScanState(0.5, {
    energyIntensity: 1.0,
    coreActiveBlend: 0,
    quantumBlend: 0,
    outerRingVelocityDeg: 0,
  });
  const s1 = computeWireframeScanState(2.8, {
    energyIntensity: 1.0,
    coreActiveBlend: 0,
    quantumBlend: 0,
    outerRingVelocityDeg: 0,
  });

  assert.ok(s0.horizontalPos >= 0 && s0.horizontalPos <= 1);
  assert.ok(s0.verticalPos >= 0 && s0.verticalPos <= 1);
  assert.ok(s1.horizontalPos > s0.horizontalPos, 'horizontal scan should advance monotonically within cycle');
  assert.notEqual(s1.verticalPos, s0.verticalPos, 'vertical scan should sweep continuously');
  assert.ok(s0.beamIntensity >= 0.45 && s0.beamIntensity <= 1.45);
  assert.ok(s0.intersectionPulse >= 0 && s0.intersectionPulse <= 1);
});

test('computeWireframeScanState responds to core activation and quantum superposition palette shift', () => {
  const classical = computeWireframeScanState(3.2, {
    energyIntensity: 1.0,
    coreActiveBlend: 0,
    quantumBlend: 0,
    outerRingVelocityDeg: 0,
  });
  const quantumActive = computeWireframeScanState(3.2, {
    energyIntensity: 1.0,
    coreActiveBlend: 1,
    quantumBlend: 1,
    outerRingVelocityDeg: 140,
  });

  assert.ok(quantumActive.beamIntensity > classical.beamIntensity);
  assert.ok(
    quantumActive.accentRgb[2] > classical.accentRgb[2],
    'quantum mode should shift accent hue toward Cherenkov violet',
  );
  assert.ok(
    quantumActive.primaryRgb[0] > classical.primaryRgb[0],
    'quantum mode should shift primary hue toward cyan-violet',
  );
});

test('computeGridLineIllumination peaks at beam crest and trails asymmetrically behind travel direction', () => {
  const atCrest = computeGridLineIllumination(0.5, 0.5, 0.12, 1);
  const trailing = computeGridLineIllumination(0.42, 0.5, 0.12, 1);
  const leading = computeGridLineIllumination(0.58, 0.5, 0.12, 1);

  assert.equal(atCrest, 1);
  assert.ok(trailing > leading * 4, 'trailing phosphor wake should stay much brighter than leading edge');
  assert.ok(trailing > 0.3 && trailing < 1);
});

test('computeNodeCrosshairActivation boosts brightly near the orthogonal beam intersection', () => {
  const atIntersection = computeNodeCrosshairActivation(0.4, 0.6, 0.4, 0.6, 0.1);
  const singleAxis = computeNodeCrosshairActivation(0.4, 0.1, 0.4, 0.6, 0.1);
  const farAway = computeNodeCrosshairActivation(0.95, 0.95, 0.2, 0.2, 0.08);

  assert.equal(atIntersection, 1);
  assert.ok(atIntersection > singleAxis);
  assert.ok(singleAxis > farAway);
  assert.ok(farAway < 0.05);
});

test('computeCoreOcclusionMask attenuates behind circular core and stays full outside stage radius', () => {
  const centerMask = computeCoreOcclusionMask(720, 450, 720, 450, 440);
  const wingMask = computeCoreOcclusionMask(120, 450, 720, 450, 440);

  assert.ok(centerMask >= 0.17 && centerMask <= 0.22);
  assert.equal(wingMask, 1);
});
