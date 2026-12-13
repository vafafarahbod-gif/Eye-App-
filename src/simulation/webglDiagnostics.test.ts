import test from 'node:test';
import assert from 'node:assert/strict';
import {
  classifyFpsHealth,
  computeParticleBufferStats,
  createFrameRateTracker,
  formatByteSize,
  pushFrameTimeSample,
  summarizeFrameRate,
} from './webglDiagnostics';

test('computeParticleBufferStats calculates exact GPU VBO stride, allocation, and active draw-range footprint', () => {
  // Optical core particle BufferGeometry attributes: position(3), aAngle(1), aRadiusBounds(2),
  // aPhaseSpeed(2), aKind(1), aSize(1), aEntangle(2) => 12 float32s = 48 bytes per particle
  const stats = computeParticleBufferStats(32000, 50000, [3, 1, 2, 2, 1, 1, 2], 4);
  assert.equal(stats.attributeCount, 7);
  assert.equal(stats.floatsPerParticle, 12);
  assert.equal(stats.bytesPerParticle, 48);
  assert.equal(stats.allocatedBytes, 50000 * 48);
  assert.equal(stats.activeBytes, 32000 * 48);
  assert.equal(stats.utilizationPct, 64.0);

  // Clamping active particle count above max capacity
  const clamped = computeParticleBufferStats(90000, 50000, [3, 1, 2, 2, 1, 1, 2], 4);
  assert.equal(clamped.activeParticles, 50000);
  assert.equal(clamped.utilizationPct, 100.0);
});

test('pushFrameTimeSample and summarizeFrameRate maintain bounded ring buffer and accurate smoothed FPS + P95 latency', () => {
  let tracker = createFrameRateTracker(12);
  // Push 20 frames (mostly ~16.67ms = 60fps, plus one 40ms spike)
  for (let i = 0; i < 19; i++) {
    tracker = pushFrameTimeSample(tracker, 16.67);
  }
  tracker = pushFrameTimeSample(tracker, 40.0);

  assert.equal(tracker.samplesMs.length, 12);
  const summary = summarizeFrameRate(tracker);
  assert.ok(summary.fps > 40 && summary.fps <= 60, `Expected smoothed FPS in (40,60], got ${summary.fps}`);
  assert.equal(summary.instantFps, 25);
  assert.equal(summary.p95FrameMs, 40);
  assert.equal(summary.minFps, 25);
  assert.ok(summary.maxFps >= 59.5 && summary.maxFps <= 60.5);
});

test('formatByteSize and classifyFpsHealth format human-readable VBO footprints and health tiers', () => {
  assert.equal(formatByteSize(512), '512 B');
  assert.equal(formatByteSize(768000), '750.0 KB');
  assert.equal(formatByteSize(2400000), '2.29 MB');

  assert.equal(classifyFpsHealth(58, false), 'optimal');
  assert.equal(classifyFpsHealth(36, false), 'moderate');
  assert.equal(classifyFpsHealth(18, false), 'throttled');

  // Software WebGL (SwiftShader) uses appropriate lower cadence thresholds
  assert.equal(classifyFpsHealth(10.5, true), 'optimal');
  assert.equal(classifyFpsHealth(5.5, true), 'moderate');
  assert.equal(classifyFpsHealth(2.0, true), 'throttled');
});
