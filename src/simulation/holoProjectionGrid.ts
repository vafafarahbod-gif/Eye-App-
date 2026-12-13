import { clamp } from './kinematics';

export interface HoloCameraParams {
  width: number;
  height: number;
  /** Vertical focal scale in pixels */
  focalPx: number;
  /** Camera elevation above the holographic floor plane (world units) */
  cameraHeight: number;
  /** Downward camera pitch angle in radians */
  pitchRad: number;
  /** Normalized vertical horizon anchor [0..1] */
  horizonYNorm: number;
  /** Horizontal parallax offset in world units */
  parallaxWorldX: number;
  /** Vertical pitch parallax shift in radians */
  parallaxPitchRad: number;
}

export interface ProjectedHoloPoint {
  sx: number;
  sy: number;
  /** Normalized depth fade [0 = far horizon, 1 = foreground] */
  depthFade: number;
  /** Camera-space Z distance (must be > nearClip to be visible) */
  camZ: number;
  visible: boolean;
}

export interface HoloProjectionPalette {
  gridPrimaryRgb: [number, number, number];
  gridAccentRgb: [number, number, number];
  emitterCoreRgb: [number, number, number];
  intensity: number;
}

export const HOLO_NEAR_CLIP = 0.25;
export const HOLO_FAR_DEPTH = 26.0;
export const HOLO_CORE_ANCHOR_Z = 5.4;

/**
 * Projects a 3D world point (x, y, z) onto 2D viewport coordinates using a
 * pinhole perspective camera elevated above the y=0 holographic floor plane.
 * +X is right, +Y is up, +Z is forward into the screen.
 */
export function projectHoloPoint3D(
  wx: number,
  wy: number,
  wz: number,
  cam: HoloCameraParams,
): ProjectedHoloPoint {
  // Translate into camera-origin coordinates
  const dx = wx - cam.parallaxWorldX;
  const dy = wy - cam.cameraHeight;
  const dz = wz;

  // Pitch camera downward by pitchRad (rotate world upward around X axis)
  const pitch = cam.pitchRad + cam.parallaxPitchRad;
  const cosP = Math.cos(pitch);
  const sinP = Math.sin(pitch);

  const camY = dy * cosP + dz * sinP;
  const camZ = -dy * sinP + dz * cosP;

  if (camZ <= HOLO_NEAR_CLIP) {
    return { sx: 0, sy: 0, depthFade: 0, camZ, visible: false };
  }

  const invZ = cam.focalPx / camZ;
  const sx = cam.width * 0.5 + dx * invZ;
  const sy = cam.height * cam.horizonYNorm - camY * invZ;

  // Atmospheric perspective attenuation: crisp near foreground/core, smooth fade into horizon
  const depthNorm = clamp((camZ - 1.2) / (HOLO_FAR_DEPTH - 1.2), 0, 1);
  const depthFade = Math.pow(1 - depthNorm, 1.45);

  return {
    sx,
    sy,
    depthFade,
    camZ,
    visible: true,
  };
}

/**
 * Computes expanding concentric holographic telemetry sonar pulse intensity [0..1]
 * radiating outward across the 3D floor plane from directly beneath the optical core.
 */
export function computeHoloPulseWave(
  radialDistWorld: number,
  simTime: number,
  coreActiveBlend: number,
): number {
  const t = Number.isFinite(simTime) ? Math.max(0, simTime) : 0;
  const r = Math.max(0, radialDistWorld);
  const speed = 2.6 + clamp(coreActiveBlend, 0, 1) * 1.4;
  const maxR = 11.5;

  // Two staggered expanding rings for continuous rhythmic holographic telemetry depth
  const wave1R = (t * speed) % maxR;
  const wave2R = ((t * speed) + maxR * 0.5) % maxR;

  const band1 = Math.exp(-Math.pow((r - wave1R) * 1.55, 2)) * (1 - wave1R / maxR);
  const band2 = Math.exp(-Math.pow((r - wave2R) * 1.55, 2)) * (1 - wave2R / maxR) * 0.72;

  return clamp(Math.max(band1, band2) * (0.75 + clamp(coreActiveBlend, 0, 1) * 0.45), 0, 1);
}

/**
 * Resolves the holographic projection color palette based on quantum superposition
 * state and central core energy activation.
 */
export function computeHoloProjectionPalette(
  energyIntensity: number,
  coreActiveBlend: number,
  quantumBlend: number,
): HoloProjectionPalette {
  const e = clamp(energyIntensity, 0.3, 2.0);
  const c = clamp(coreActiveBlend, 0, 1);
  const q = clamp(quantumBlend, 0, 1);

  // Primary wireframe cyan (#3AD8FF) shifting subtly toward quantum violet-cyan (#789EFF)
  const gridPrimaryRgb: [number, number, number] = [
    Math.round(58 + (126 - 58) * q + c * 20),
    Math.round(216 + (156 - 216) * q + c * 14),
    255,
  ];

  // Accent champagne-gold (#E6BF78) shifting toward Cherenkov violet (#BA84FF) in quantum mode
  const gridAccentRgb: [number, number, number] = [
    Math.round(230 + (186 - 230) * q),
    Math.round(191 + (132 - 191) * q),
    Math.round(120 + (255 - 120) * q),
  ];

  // Luminous emitter core highlight
  const emitterCoreRgb: [number, number, number] = [
    Math.round(168 + (214 - 168) * q),
    Math.round(244 + (200 - 244) * q),
    255,
  ];

  const intensity = clamp((0.74 + 0.26 * e) * (1 + c * 0.32 + q * 0.16), 0.45, 1.5);

  return {
    gridPrimaryRgb,
    gridAccentRgb,
    emitterCoreRgb,
    intensity,
  };
}

/**
 * Builds a default calibrated perspective camera that places the holographic floor plane
 * cleanly beneath the floating circular optical core with the vanishing horizon framed
 * behind the core equator.
 */
export function createHoloCamera(
  width: number,
  height: number,
  pointerX: number,
  pointerY: number,
  parallaxIntensity: number,
): HoloCameraParams {
  const p = clamp(parallaxIntensity, 0, 1.5);
  return {
    width: Math.max(1, width),
    height: Math.max(1, height),
    focalPx: Math.min(width, height) * 0.92,
    cameraHeight: 2.35,
    pitchRad: 0.24,
    horizonYNorm: 0.45,
    parallaxWorldX: clamp(pointerX, -1, 1) * 0.58 * p,
    parallaxPitchRad: clamp(pointerY, -1, 1) * 0.045 * p,
  };
}
