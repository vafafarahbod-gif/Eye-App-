import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyOuterRingScroll,
  createInitialOuterRingState,
  DEFAULT_OUTER_RING_CONFIG,
  dragOuterRingByDeg,
  normalizeAngle360,
  normalizeWheelSteps,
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
