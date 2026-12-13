export type DetentTier = 'minor' | 'intermediate' | 'major';

export interface TickCrossEvent {
  tier: DetentTier;
  direction: 1 | -1;
  angleDeg: number;
  velocityDeg: number;
}

export interface OuterRingConfig {
  scrollSensitivity: number; // 0.25 .. 3.0 (1.0 ≈ 1° per normalized wheel step)
  inertia: number; // 0.2 .. 2.5
  friction: number; // 0.5 .. 6.0
  snapPrecisionDeg: number; // 0.5 | 1 | 2.5 | 5 | 15
  reverseDirection: boolean;
}

export interface OuterRingState {
  /** Unbounded continuous angle in degrees (positive = clockwise on screen) */
  angleDeg: number;
  /** Angular velocity in degrees per second */
  velocityDeg: number;
  /** Remaining queued scroll impulse for smooth acceleration */
  pendingImpulseDeg: number;
  /** True while user is directly dragging the outer ring */
  dragging: boolean;
  /** True while spring-settling into nearest detent */
  settling: boolean;
  /** Target detent angle in degrees when settling */
  targetDetentDeg: number;
  /** Last snapped integer minor-tick index crossed */
  lastMinorIndex: number;
  /** Last intermediate-tick index crossed */
  lastIntermediateIndex: number;
  /** Last major-tick index crossed */
  lastMajorIndex: number;
  /** Time since last user input in seconds */
  idleTimeSec: number;
}

export interface OuterRingStepResult {
  state: OuterRingState;
  ticks: TickCrossEvent[];
  settledJustNow: boolean;
  normalizedDeg: number;
}

export const DEFAULT_OUTER_RING_CONFIG: OuterRingConfig = {
  scrollSensitivity: 1.0,
  inertia: 1.0,
  friction: 2.2,
  snapPrecisionDeg: 1.0,
  reverseDirection: false,
};

export function createInitialOuterRingState(initialAngleDeg = 0): OuterRingState {
  return {
    angleDeg: initialAngleDeg,
    velocityDeg: 0,
    pendingImpulseDeg: 0,
    dragging: false,
    settling: false,
    targetDetentDeg: initialAngleDeg,
    lastMinorIndex: Math.floor(initialAngleDeg),
    lastIntermediateIndex: Math.floor(initialAngleDeg / 5),
    lastMajorIndex: Math.floor(initialAngleDeg / 30),
    idleTimeSec: 10,
  };
}

/**
 * Normalizes any unbounded continuous angle into [0, 360).
 */
export function normalizeAngle360(angleDeg: number): number {
  const mod = angleDeg % 360;
  return mod < 0 ? mod + 360 : mod === 0 ? 0 : mod;
}

/**
 * Normalizes raw browser WheelEvent deltaY (traditional wheel, high-res wheel, or trackpad)
 * into discrete step units (~1.0 per standard mouse wheel click).
 */
export function normalizeWheelSteps(deltaY: number, deltaMode: number): number {
  if (!Number.isFinite(deltaY) || deltaY === 0) return 0;
  let px = deltaY;
  if (deltaMode === 1) {
    // DOM_DELTA_LINE
    px = deltaY * 33.333;
  } else if (deltaMode === 2) {
    // DOM_DELTA_PAGE
    px = deltaY * 300;
  }
  // Standard wheel tick is ~100px; trackpad fine scroll sends smaller values (e.g. 4..20px)
  const steps = px / 100;
  return Math.max(-12, Math.min(12, steps));
}

/**
 * Applies a normalized scroll step to the mechanical outer ring state.
 * Scroll down (positive steps) rotates clockwise (+angleDeg) unless reverseDirection is true.
 */
export function applyOuterRingScroll(
  state: OuterRingState,
  normalizedSteps: number,
  config: OuterRingConfig,
): OuterRingState {
  if (normalizedSteps === 0) return state;
  const dirSign = config.reverseDirection ? -1 : 1;
  const stepDeg = normalizedSteps * config.scrollSensitivity * dirSign;

  // Faster scroll bursts get slightly stronger momentum scaling
  const burstBoost = 1 + Math.min(1.8, Math.abs(normalizedSteps) * 0.28) * Math.max(0.25, config.inertia * 0.55);
  const impulseVelocity = (stepDeg * 14.5 * burstBoost) / Math.max(0.35, Math.sqrt(config.inertia));

  const nextVel = Math.max(-420, Math.min(420, state.velocityDeg + impulseVelocity));
  return {
    ...state,
    velocityDeg: nextVel,
    pendingImpulseDeg: state.pendingImpulseDeg + stepDeg,
    settling: false,
    idleTimeSec: 0,
  };
}

/**
 * Computes the nearest angular detent multiple for a given snap precision.
 */
export function nearestDetent(angleDeg: number, snapPrecisionDeg: number): number {
  const step = Math.max(0.25, snapPrecisionDeg);
  return Math.round(angleDeg / step) * step;
}

/**
 * Detects all crossed minor, intermediate (5°), and major (30°) tick boundaries
 * between prevAngleDeg and nextAngleDeg.
 */
function collectCrossedTicks(
  prevAngleDeg: number,
  nextAngleDeg: number,
  velocityDeg: number,
  snapPrecisionDeg: number,
): TickCrossEvent[] {
  const delta = nextAngleDeg - prevAngleDeg;
  if (Math.abs(delta) < 1e-6) return [];

  const direction: 1 | -1 = delta > 0 ? 1 : -1;
  const minorStep = Math.max(0.5, Math.min(5, snapPrecisionDeg));
  const interStep = Math.max(5, minorStep * 5);
  const majorStep = 30;

  const events: TickCrossEvent[] = [];

  const prevMajor = Math.floor(prevAngleDeg / majorStep);
  const nextMajor = Math.floor(nextAngleDeg / majorStep);
  if (prevMajor !== nextMajor) {
    events.push({
      tier: 'major',
      direction,
      angleDeg: nextAngleDeg,
      velocityDeg,
    });
    return events;
  }

  const prevInter = Math.floor(prevAngleDeg / interStep);
  const nextInter = Math.floor(nextAngleDeg / interStep);
  if (prevInter !== nextInter) {
    events.push({
      tier: 'intermediate',
      direction,
      angleDeg: nextAngleDeg,
      velocityDeg,
    });
    return events;
  }

  const prevMinor = Math.floor(prevAngleDeg / minorStep);
  const nextMinor = Math.floor(nextAngleDeg / minorStep);
  if (prevMinor !== nextMinor) {
    events.push({
      tier: 'minor',
      direction,
      angleDeg: nextAngleDeg,
      velocityDeg,
    });
  }

  return events;
}

/**
 * Steps the mechanical outer-ring simulation forward by dt seconds.
 * Implements inertia, velocity-dependent friction, subtle magnetic detent pull,
 * smooth spring-based settling, and synchronized tick-crossing events.
 */
export function stepOuterRingPhysics(
  prev: OuterRingState,
  config: OuterRingConfig,
  dtSec: number,
): OuterRingStepResult {
  const dt = Math.min(Math.max(dtSec, 0), 0.05);
  if (dt === 0) {
    return {
      state: prev,
      ticks: [],
      settledJustNow: false,
      normalizedDeg: normalizeAngle360(prev.angleDeg),
    };
  }

  if (prev.dragging) {
    return {
      state: { ...prev, idleTimeSec: 0, settling: false },
      ticks: [],
      settledJustNow: false,
      normalizedDeg: normalizeAngle360(prev.angleDeg),
    };
  }

  const prevAngle = prev.angleDeg;
  let angle = prev.angleDeg;
  let velocity = prev.velocityDeg;
  let pending = prev.pendingImpulseDeg;
  let settling = prev.settling;
  let targetDetent = prev.targetDetentDeg;
  let idleTime = prev.idleTimeSec + dt;
  let settledJustNow = false;

  const snapStep = Math.max(0.25, config.snapPrecisionDeg);
  const inertia = Math.max(0.2, config.inertia);
  const friction = Math.max(0.4, config.friction);

  // Smoothly convert tiny pending precision scroll impulse into angle when moving slowly
  if (Math.abs(pending) > 0.001 && Math.abs(velocity) < 18) {
    const drain = pending * (1 - Math.exp(-14 * dt));
    angle += drain;
    pending -= drain;
  } else if (Math.abs(pending) <= 0.001) {
    pending = 0;
  } else {
    // When fast spinning, decay pending counter as velocity carries the motion
    pending *= Math.exp(-10 * dt);
  }

  if (!settling) {
    // Exponential viscous friction + subtle mechanical dry resistance
    const viscousDecay = Math.exp(-(friction / inertia) * dt);
    velocity *= viscousDecay;

    const coulombResistance = (2.8 * friction / inertia) * dt;
    if (Math.abs(velocity) <= coulombResistance) {
      velocity = 0;
    } else {
      velocity -= Math.sign(velocity) * coulombResistance;
    }

    // Subtle magnetic detent cogging torque at low rotational speed
    if (Math.abs(velocity) > 0.1 && Math.abs(velocity) < 28) {
      const detentTarget = nearestDetent(angle, snapStep);
      const detentErr = detentTarget - angle;
      velocity += detentErr * (12 / inertia) * dt;
    }

    angle += velocity * dt;

    // Enter critically-damped spring settling once velocity slows down after scrolling stops
    if (idleTime > 0.08 && Math.abs(velocity) < 8.5 && Math.abs(pending) < 0.25) {
      const detent = nearestDetent(angle + velocity * 0.06, snapStep);
      const err = Math.abs(detent - angle);
      if (err > 0.015 || Math.abs(velocity) > 0.15) {
        settling = true;
        targetDetent = detent;
      } else {
        angle = detent;
        velocity = 0;
      }
    }
  } else {
    // Smooth critically-damped spring toward targetDetent
    const stiffness = 120 / Math.max(0.5, Math.sqrt(inertia));
    const damping = 2 * Math.sqrt(stiffness) * 1.04;
    const error = targetDetent - angle;
    const accel = error * stiffness - velocity * damping;
    velocity += accel * dt;
    angle += velocity * dt;

    if (Math.abs(targetDetent - angle) < 0.012 && Math.abs(velocity) < 0.18) {
      angle = targetDetent;
      velocity = 0;
      settling = false;
      settledJustNow = true;
    }
  }

  const ticks = collectCrossedTicks(prevAngle, angle, velocity, snapStep);

  const nextState: OuterRingState = {
    angleDeg: angle,
    velocityDeg: velocity,
    pendingImpulseDeg: pending,
    dragging: false,
    settling,
    targetDetentDeg: targetDetent,
    lastMinorIndex: Math.floor(angle / Math.max(0.5, Math.min(5, snapStep))),
    lastIntermediateIndex: Math.floor(angle / Math.max(5, snapStep * 5)),
    lastMajorIndex: Math.floor(angle / 30),
    idleTimeSec: idleTime,
  };

  return {
    state: nextState,
    ticks,
    settledJustNow,
    normalizedDeg: normalizeAngle360(angle),
  };
}

/**
 * Applies a direct pointer/touch drag delta in degrees to the outer ring and emits crossed ticks.
 */
export function dragOuterRingByDeg(
  prev: OuterRingState,
  deltaDeg: number,
  dtSec: number,
  config: OuterRingConfig,
): OuterRingStepResult {
  const safeDt = Math.max(dtSec, 0.008);
  const nextAngle = prev.angleDeg + deltaDeg;
  const nextVelocity = Math.max(-420, Math.min(420, deltaDeg / safeDt));
  const ticks = collectCrossedTicks(prev.angleDeg, nextAngle, nextVelocity, config.snapPrecisionDeg);

  const nextState: OuterRingState = {
    ...prev,
    angleDeg: nextAngle,
    velocityDeg: nextVelocity,
    pendingImpulseDeg: 0,
    dragging: true,
    settling: false,
    idleTimeSec: 0,
    lastMinorIndex: Math.floor(nextAngle / Math.max(0.5, Math.min(5, config.snapPrecisionDeg))),
    lastIntermediateIndex: Math.floor(nextAngle / Math.max(5, config.snapPrecisionDeg * 5)),
    lastMajorIndex: Math.floor(nextAngle / 30),
  };

  return {
    state: nextState,
    ticks,
    settledJustNow: false,
    normalizedDeg: normalizeAngle360(nextAngle),
  };
}

export const DEFAULT_ANNULUS_IDLE_DEG_PER_SEC = 2.4;

export interface AnnulusIdleOptions {
  paused: boolean;
  reducedMotion: boolean;
  dragging: boolean;
  speedDegPerSec?: number;
}

/**
 * Advances the subtle continuous idle rotation of the outer graduated annulus.
 * Pauses cleanly when prefers-reduced-motion is active, the stage is paused, or user is actively dragging.
 */
export function stepAnnulusIdleDeg(
  currentIdleDeg: number,
  dtSec: number,
  options: AnnulusIdleOptions,
): number {
  if (
    options.paused ||
    options.reducedMotion ||
    options.dragging ||
    !Number.isFinite(dtSec) ||
    dtSec <= 0
  ) {
    return currentIdleDeg;
  }
  const safeDt = Math.min(dtSec, 0.1);
  const speed = options.speedDegPerSec ?? DEFAULT_ANNULUS_IDLE_DEG_PER_SEC;
  return currentIdleDeg + speed * safeDt;
}

/**
 * Computes the shortest signed angular delta in degrees between two polar angles in radians,
 * handling the ±π branch cut seamlessly for continuous tangential dragging.
 */
export function computeShortestAngleDeltaDeg(prevAngleRad: number, nextAngleRad: number): number {
  let deltaRad = nextAngleRad - prevAngleRad;
  while (deltaRad > Math.PI) deltaRad -= Math.PI * 2;
  while (deltaRad < -Math.PI) deltaRad += Math.PI * 2;
  return (deltaRad * 180) / Math.PI;
}

/**
 * Returns true when a normalized radial distance from stage center (0..0.5) falls inside
 * the outer graduated dial band rather than over the fixed central iris photograph.
 */
export function isPointInOuterDialBand(
  rNorm: number,
  innerRadiusNorm: number,
  outerRadiusNorm = 0.505,
): boolean {
  return Number.isFinite(rNorm) && rNorm >= innerRadiusNorm && rNorm <= outerRadiusNorm;
}

