import { INTERACTIVE_RINGS, RingSpec } from './instruments';

export type RenderQuality = 'auto' | 'high' | 'medium' | 'low';

export interface HudSettings {
  animationSpeed: number; // 0.1 .. 2.5
  particleDensity: number; // 0.25 .. 1.5
  energyIntensity: number; // 0.3 .. 2.0
  bloomIntensity: number; // 0.0 .. 1.2
  ringRotationSpeed: number; // 0.0 .. 2.5
  quality: RenderQuality;
  parallaxIntensity: number; // 0.0 .. 1.5
  soundEnabled: boolean; // default false
}

export const DEFAULT_HUD_SETTINGS: HudSettings = {
  animationSpeed: 1.0,
  particleDensity: 1.0,
  energyIntensity: 1.0,
  bloomIntensity: 0.32,
  ringRotationSpeed: 1.0,
  quality: 'auto',
  parallaxIntensity: 0.65,
  soundEnabled: false,
};

export interface CameraTargetState {
  zoom: number;
  panX: number;
  panY: number;
}

export interface RingKinematicsState {
  angle: number;
  velocity: number;
  dragging: boolean;
}

export const MIN_ZOOM = 0.92;
export const MAX_ZOOM = 3.2;

export function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

export function expDamp(current: number, target: number, lambda: number, dt: number): number {
  return current + (target - current) * (1 - Math.exp(-lambda * Math.max(0, dt)));
}

/**
 * Computes maximum pan offset in normalized [-1..1] units for a given zoom level
 * so the circular instrument never drifts completely off-screen.
 */
export function maxPanForZoom(zoom: number): number {
  if (zoom <= 1.0) return 0;
  return clamp((zoom - 1.0) * 0.42, 0, 0.72);
}

export function clampCameraState(state: CameraTargetState): CameraTargetState {
  const zoom = clamp(state.zoom, MIN_ZOOM, MAX_ZOOM);
  const limit = maxPanForZoom(zoom);
  const panX = clamp(state.panX, -limit, limit);
  const panY = clamp(state.panY, -limit, limit);
  return {
    zoom,
    panX: panX === 0 ? 0 : panX,
    panY: panY === 0 ? 0 : panY,
  };
}

/**
 * Zooms smoothly around a normalized pointer point (nx, ny in [-0.5..0.5]).
 */
export function zoomAroundPoint(
  current: CameraTargetState,
  zoomFactor: number,
  pointerNormX: number,
  pointerNormY: number,
): CameraTargetState {
  const nextZoom = clamp(current.zoom * zoomFactor, MIN_ZOOM, MAX_ZOOM);
  if (Math.abs(nextZoom - current.zoom) < 1e-5) {
    return clampCameraState(current);
  }
  const scaleRatio = nextZoom / current.zoom;
  const nextPanX = pointerNormX - (pointerNormX - current.panX) * scaleRatio;
  const nextPanY = pointerNormY - (pointerNormY - current.panY) * scaleRatio;
  return clampCameraState({
    zoom: nextZoom,
    panX: nextPanX,
    panY: nextPanY,
  });
}

/**
 * Shortest signed angular difference in radians (-PI..PI].
 */
export function shortestAngleDelta(fromRad: number, toRad: number): number {
  let diff = toRad - fromRad;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  return diff;
}

/**
 * Identifies which interactive concentric ring corresponds to a normalized radial distance r (0..0.5).
 */
export function hitTestRing(normRadius: number): RingSpec | null {
  for (const ring of INTERACTIVE_RINGS) {
    if (normRadius >= ring.innerNorm && normRadius <= ring.outerNorm) {
      return ring;
    }
  }
  return null;
}

/**
 * Advances ring angle & inertial velocity over dt seconds.
 */
export function stepRingKinematics(
  state: RingKinematicsState,
  baseSpeed: number,
  ringSpeedMultiplier: number,
  animationSpeed: number,
  coreActiveBoost: number,
  dt: number,
): RingKinematicsState {
  const safeDt = Math.min(Math.max(dt, 0), 0.1);
  if (state.dragging) {
    return state;
  }
  const idleVelocity = baseSpeed * ringSpeedMultiplier * animationSpeed * (1 + coreActiveBoost * 0.65);
  const damping = Math.exp(-2.8 * safeDt);
  const nextVelocity = state.velocity * damping;
  const nextAngle = state.angle + (idleVelocity + nextVelocity) * safeDt;
  return {
    angle: nextAngle,
    velocity: Math.abs(nextVelocity) < 0.0002 ? 0 : nextVelocity,
    dragging: false,
  };
}

/**
 * Computes adaptive GPU particle count based on quality preset and user density multiplier.
 */
export function resolveParticleCount(
  quality: RenderQuality,
  densityMultiplier: number,
  isSoftwareGl: boolean,
): number {
  const baseByQuality: Record<RenderQuality, number> = {
    low: 12000,
    medium: 24000,
    high: 40000,
    auto: isSoftwareGl ? 16000 : 32000,
  };
  const base = baseByQuality[quality];
  return Math.round(clamp(base * densityMultiplier, 6000, 50000));
}
