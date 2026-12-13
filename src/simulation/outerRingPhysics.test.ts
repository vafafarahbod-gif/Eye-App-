import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyOuterRingScroll,
  computeShortestAngleDeltaDeg,
  createInitialOuterRingState,
  DEFAULT_ANNULUS_IDLE_DEG_PER_SEC,
  DEFAULT_OUTER_RING_CONFIG,
  dragOuterRingByDeg,
  isPointInOuterDialBand,
  normalizeAngle360,
  normalizeWheelSteps,
  stepAnnulusIdleDeg,
  stepOuterRingPhysics,
} from './outerRingPhysics';

test('normalizeAngle360 handles negative, zero, and multi-revolution angles cleanly', () => {
  assert.equal(normalizeAngle360(0), 0);
  assert.equal(normalizeAngle360(-1), 359);
  assert.equal(normalizeAngle360(-360), 0);
  assert.equal(normalizeAngle360(725.5), 5.5);
});

test('normalizeWheelSteps converts mouse wheel and trackpad deltas predictably', () => {
  assert.equal(normalizeWheelSteps(100, 0), 1);
  assert.equal(normalizeWheelSteps(-100, 0), -1);
  assert.ok(Math.abs(normalizeWheelSteps(3, 1) - 1) < 0.01);
  assert.ok(normalizeWheelSteps(12, 0) > 0 && normalizeWheelSteps(12, 0) < 0.2);
});

test('scroll down rotates clockwise and scroll up rotates counterclockwise with reverse toggle', () => {
  let s = createInitialOuterRingState(0);
  s = applyOuterRingScroll(s, 1, DEFAULT_OUTER_RING_CONFIG);
  assert.ok(s.velocityDeg > 0, 'scroll down produces positive clockwise velocity');

  let rev = createInitialOuterRingState(0);
  rev = applyOuterRingScroll(rev, 1, { ...DEFAULT_OUTER_RING_CONFIG, reverseDirection: true });
  assert.ok(rev.velocityDeg < 0, 'reverse toggle flips scroll direction');
});

test('outer ring physics emits minor, intermediate, and major tick events and settles into detent', () => {
  let state = createInitialOuterRingState(28.2);
  state = applyOuterRingScroll(state, 3.0, DEFAULT_OUTER_RING_CONFIG);

  const seenTiers = new Set<string>();
  let settled = false;

  for (let i = 0; i < 180; i++) {
    const res = stepOuterRingPhysics(state, DEFAULT_OUTER_RING_CONFIG, 1 / 60);
    state = res.state;
    for (const tick of res.ticks) {
      seenTiers.add(tick.tier);
    }
    if (res.settledJustNow) {
      settled = true;
    }
  }

  assert.ok(seenTiers.has('major'), 'crossing 30 deg triggers a major detent event');
  assert.ok(settled || Math.abs(state.velocityDeg) < 0.25, 'ring decelerates smoothly to rest');
  const distToNearestDeg = Math.abs(state.angleDeg - Math.round(state.angleDeg));
  assert.ok(distToNearestDeg < 0.02, 'ring settles precisely into nearest 1-degree detent');
});

test('unlimited continuous rotation crosses 360 degrees without jumping', () => {
  let state = createInitialOuterRingState(358.5);
  const dragged = dragOuterRingByDeg(state, 3.0, 0.016, DEFAULT_OUTER_RING_CONFIG);
  assert.equal(dragged.state.angleDeg, 361.5);
  assert.equal(dragged.normalizedDeg, 1.5);
  assert.equal(dragged.ticks[0]?.tier, 'major');
});

test('stepAnnulusIdleDeg advances smoothly when active and pauses under reducedMotion, paused, or dragging', () => {
  const advanced = stepAnnulusIdleDeg(10, 0.05, {
    paused: false,
    reducedMotion: false,
    dragging: false,
  });
  assert.ok(
    Math.abs(advanced - (10 + DEFAULT_ANNULUS_IDLE_DEG_PER_SEC * 0.05)) < 1e-6,
    'idle annulus advances continuously at default subtle rate',
  );

  assert.equal(
    stepAnnulusIdleDeg(10, 0.05, { paused: false, reducedMotion: true, dragging: false }),
    10,
    'reduced motion halts continuous idle rotation',
  );
  assert.equal(
    stepAnnulusIdleDeg(10, 0.05, { paused: true, reducedMotion: false, dragging: false }),
    10,
    'paused engine halts idle rotation',
  );
  assert.equal(
    stepAnnulusIdleDeg(10, 0.05, { paused: false, reducedMotion: false, dragging: true }),
    10,
    'active drag suspends idle drift',
  );
});

test('computeShortestAngleDeltaDeg wraps cleanly across ±π branch cut', () => {
  const cwAcrossPi = computeShortestAngleDeltaDeg(Math.PI - 0.05, -Math.PI + 0.05);
  assert.ok(cwAcrossPi > 0 && Math.abs(cwAcrossPi - (0.1 * 180) / Math.PI) < 1e-4);

  const ccwAcrossPi = computeShortestAngleDeltaDeg(-Math.PI + 0.05, Math.PI - 0.05);
  assert.ok(ccwAcrossPi < 0 && Math.abs(ccwAcrossPi + (0.1 * 180) / Math.PI) < 1e-4);
});

test('isPointInOuterDialBand distinguishes outer dial from fixed central iris photo', () => {
  assert.equal(isPointInOuterDialBand(0.15, 0.309), false);
  assert.equal(isPointInOuterDialBand(0.30, 0.309), false);
  assert.equal(isPointInOuterDialBand(0.38, 0.309), true);
  assert.equal(isPointInOuterDialBand(0.47, 0.309), true);
  assert.equal(isPointInOuterDialBand(0.55, 0.309), false);
});

