import test from 'node:test';
import assert from 'node:assert/strict';
import {
  clampCameraState,
  expDamp,
  hitTestRing,
  MAX_ZOOM,
  MIN_ZOOM,
  resolveParticleCount,
  shortestAngleDelta,
  stepRingKinematics,
  zoomAroundPoint,
} from './kinematics';
import { evaluateMetric, INSTRUMENTS } from './instruments';

test('clampCameraState enforces zoom bounds and pan limits', () => {
  const zoomedOut = clampCameraState({ zoom: 0.2, panX: 0.5, panY: -0.5 });
  assert.equal(zoomedOut.zoom, MIN_ZOOM);
  assert.equal(zoomedOut.panX, 0);
  assert.equal(zoomedOut.panY, 0);

  const zoomedIn = clampCameraState({ zoom: 10, panX: 5, panY: -5 });
  assert.equal(zoomedIn.zoom, MAX_ZOOM);
  assert.ok(zoomedIn.panX <= 0.72 && zoomedIn.panX > 0);
  assert.ok(zoomedIn.panY >= -0.72 && zoomedIn.panY < 0);
});

test('zoomAroundPoint shifts pan consistently toward pointer when zooming in', () => {
  const initial = { zoom: 1, panX: 0, panY: 0 };
  const zoomed = zoomAroundPoint(initial, 1.5, 0.25, -0.25);
  assert.equal(zoomed.zoom, 1.5);
  assert.ok(zoomed.panX < 0, 'zooming at +x shifts pan negative to keep point under cursor');
  assert.ok(zoomed.panY > 0, 'zooming at -y shifts pan positive to keep point under cursor');
});

test('shortestAngleDelta wraps cleanly across -PI/PI boundary', () => {
  const delta = shortestAngleDelta(Math.PI - 0.1, -Math.PI + 0.1);
  assert.ok(Math.abs(delta - 0.2) < 1e-6);

  const reverse = shortestAngleDelta(-Math.PI + 0.1, Math.PI - 0.1);
  assert.ok(Math.abs(reverse + 0.2) < 1e-6);
});

test('hitTestRing resolves aperture, circuit, bezel, and non-ring zones', () => {
  assert.equal(hitTestRing(0.01), null);
  assert.equal(hitTestRing(0.05)?.id, 'aperture');
  assert.equal(hitTestRing(0.15), null);
  assert.equal(hitTestRing(0.28)?.id, 'circuit');
  assert.equal(hitTestRing(0.32)?.id, 'bezel');
  assert.equal(hitTestRing(0.45), null);
});

test('stepRingKinematics decays inertial velocity and integrates idle rotation', () => {
  const start = { angle: 0, velocity: 2.0, dragging: false };
  const next = stepRingKinematics(start, 0.1, 1.0, 1.0, 0, 0.05);
  assert.ok(next.velocity < start.velocity && next.velocity > 0);
  assert.ok(next.angle > 0);

  const dragging = stepRingKinematics({ angle: 1.2, velocity: 3.0, dragging: true }, 0.1, 1, 1, 0, 0.05);
  assert.equal(dragging.angle, 1.2);
});

test('resolveParticleCount respects quality tiers and bounds', () => {
  assert.equal(resolveParticleCount('low', 1.0, false), 12000);
  assert.equal(resolveParticleCount('high', 1.0, false), 40000);
  assert.equal(resolveParticleCount('high', 2.0, false), 50000);
  assert.equal(resolveParticleCount('auto', 1.0, false), 32000);
  assert.equal(resolveParticleCount('auto', 1.0, true), 16000);
});

test('expDamp approaches target monotonically', () => {
  const v1 = expDamp(0, 10, 6, 0.05);
  const v2 = expDamp(v1, 10, 6, 0.05);
  assert.ok(v1 > 0 && v1 < 10);
  assert.ok(v2 > v1 && v2 < 10);
});

test('evaluateMetric produces bounded real-time values for all instruments', () => {
  assert.ok(INSTRUMENTS.length >= 16);
  for (const inst of INSTRUMENTS) {
    assert.ok(inst.x >= 0 && inst.x <= 1000);
    assert.ok(inst.y >= 0 && inst.y <= 1000);
    for (const metric of inst.metrics) {
      const val = evaluateMetric(metric, 4.2, 0.5);
      assert.ok(Number.isFinite(val));
      assert.ok(Math.abs(val - metric.base) <= metric.amplitude * 1.5);
    }
  }
});
