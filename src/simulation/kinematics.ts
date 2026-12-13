import { INTERACTIVE_RINGS, RingSpec } from './instruments';
import { DEFAULT_OUTER_RING_CONFIG, OuterRingConfig } from './outerRingPhysics';
import { InterfacePhosphorProfileId } from './phosphorProfile';
import {
  WaterfallBloomTintPreset,
  WaterfallWaveformProfileId,
} from './waterfallPostFx';

export type RenderQuality = 'auto' | 'high' | 'medium' | 'low';

export interface HudSettings {
  // Visual & rendering
  animationSpeed: number; // 0.1 .. 2.5
  particleDensity: number; // 0.25 .. 1.5
  energyIntensity: number; // 0.3 .. 2.0
  bloomIntensity: number; // 0.0 .. 1.2
  ringRotationSpeed: number; // 0.0 .. 2.5
  quality: RenderQuality;
  parallaxIntensity: number; // 0.0 .. 1.5
  quantumSuperposition: boolean;
  holoProjectionGrid: boolean;
  calibrationReticle: boolean;
  webglDiagnosticsOverlay: boolean;
  interfacePhosphorProfile: InterfacePhosphorProfileId;
  waterfallGlowBoost: number; // 0.3 .. 2.2
  waterfallPersistence: number; // 0.0 .. 1.0
  waterfallScanlineWake: number; // 0.0 .. 1.0
  waterfallBurnInEnabled: boolean;
  waterfallBurnInDecay: number; // 0.0 .. 1.0
  waterfallScanlineRgbEnabled: boolean;
  waterfallScanlineR: number; // 0 .. 255
  waterfallScanlineG: number; // 0 .. 255
  waterfallScanlineB: number; // 0 .. 255
  waterfallBloomTintPreset: WaterfallBloomTintPreset;
  waterfallBloomTintMix: number; // 0.0 .. 1.0
  waterfallWaveformProfile: WaterfallWaveformProfileId;

  // Audio controls
  soundEnabled: boolean; // master unmuted state (kept synced with !muted)
  muted: boolean;
  masterVolume: number; // 0 .. 1
  ambientVolume: number; // 0 .. 1
  mechanicalVolume: number; // 0 .. 1
  electronicVolume: number; // 0 .. 1
  coreVolume: number; // 0 .. 1
  buttonVolume: number; // 0 .. 1
  hoverVolume: number; // 0 .. 1
  spatialAudio: boolean;
  mechanicalDetents: boolean;
  audioIntensity: number; // 0.2 .. 1.6
  spectrumGraticuleIntensity: number; // 0 .. 1
  spectrumPersistence: number; // 0 .. 1
  spectrumCrosshairsEnabled: boolean;

  // Outer measurement ring controls
  outerRingScrollSensitivity: number; // 0.25 .. 3.0
  outerRingInertia: number; // 0.2 .. 2.5
  outerRingFriction: number; // 0.5 .. 6.0
  outerRingSnapPrecisionDeg: number; // 0.5 | 1 | 2.5 | 5 | 15
  outerRingReverseDirection: boolean;
}

export const DEFAULT_HUD_SETTINGS: HudSettings = {
  animationSpeed: 1.0,
  particleDensity: 1.0,
  energyIntensity: 1.0,
  bloomIntensity: 0.32,
  ringRotationSpeed: 1.0,
  quality: 'auto',
  parallaxIntensity: 0.65,
  quantumSuperposition: false,
  holoProjectionGrid: false,
  calibrationReticle: false,
  webglDiagnosticsOverlay: false,
  interfacePhosphorProfile: 'cyan',
  waterfallGlowBoost: 1.35,
  waterfallPersistence: 0.78,
  waterfallScanlineWake: 0.72,
  waterfallBurnInEnabled: true,
  waterfallBurnInDecay: 0.72,
  waterfallScanlineRgbEnabled: false,
  waterfallScanlineR: 102,
  waterfallScanlineG: 228,
  waterfallScanlineB: 255,
  waterfallBloomTintPreset: 'optical',
  waterfallBloomTintMix: 0.55,
  waterfallWaveformProfile: 'harmonic-resonance',

  soundEnabled: true,
  muted: false,
  masterVolume: 0.72,
  ambientVolume: 0.36,
  mechanicalVolume: 0.78,
  electronicVolume: 0.68,
  coreVolume: 0.76,
  buttonVolume: 0.64,
  hoverVolume: 0.48,
  spatialAudio: true,
  mechanicalDetents: true,
  audioIntensity: 1.0,
  spectrumGraticuleIntensity: 0.65,
  spectrumPersistence: 0.65,
  spectrumCrosshairsEnabled: true,

  outerRingScrollSensitivity: DEFAULT_OUTER_RING_CONFIG.scrollSensitivity,
  outerRingInertia: DEFAULT_OUTER_RING_CONFIG.inertia,
  outerRingFriction: DEFAULT_OUTER_RING_CONFIG.friction,
  outerRingSnapPrecisionDeg: DEFAULT_OUTER_RING_CONFIG.snapPrecisionDeg,
  outerRingReverseDirection: DEFAULT_OUTER_RING_CONFIG.reverseDirection,
};

const STORAGE_KEY = 'aethel-optical-core-settings-v2';

export function loadPersistedSettings(): HudSettings {
  if (typeof window === 'undefined') return { ...DEFAULT_HUD_SETTINGS };
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_HUD_SETTINGS };
    const parsed = JSON.parse(raw) as Partial<HudSettings>;
    const merged: HudSettings = { ...DEFAULT_HUD_SETTINGS, ...parsed };
    merged.soundEnabled = !merged.muted;
    return merged;
  } catch {
    return { ...DEFAULT_HUD_SETTINGS };
  }
}

export function savePersistedSettings(settings: HudSettings): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // Ignore storage quota / privacy mode errors
  }
}

export function extractOuterRingConfig(settings: HudSettings): OuterRingConfig {
  return {
    scrollSensitivity: settings.outerRingScrollSensitivity,
    inertia: settings.outerRingInertia,
    friction: settings.outerRingFriction,
    snapPrecisionDeg: settings.outerRingSnapPrecisionDeg,
    reverseDirection: settings.outerRingReverseDirection,
  };
}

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

export const OUTER_MEASUREMENT_RING_INNER_NORM = 0.448;
export const OUTER_MEASUREMENT_RING_OUTER_NORM = 0.486;

export function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

export function expDamp(current: number, target: number, lambda: number, dt: number): number {
  return current + (target - current) * (1 - Math.exp(-lambda * Math.max(0, dt)));
}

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

export function shortestAngleDelta(fromRad: number, toRad: number): number {
  let diff = toRad - fromRad;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  return diff;
}

export function hitTestRing(normRadius: number): RingSpec | null {
  for (const ring of INTERACTIVE_RINGS) {
    if (normRadius >= ring.innerNorm && normRadius <= ring.outerNorm) {
      return ring;
    }
  }
  return null;
}

export function isOnOuterMeasurementRing(normRadius: number): boolean {
  return (
    normRadius >= OUTER_MEASUREMENT_RING_INNER_NORM &&
    normRadius <= OUTER_MEASUREMENT_RING_OUTER_NORM
  );
}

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
  const idleVelocity =
    baseSpeed * ringSpeedMultiplier * animationSpeed * (1 + coreActiveBoost * 0.65);
  const damping = Math.exp(-2.8 * safeDt);
  const nextVelocity = state.velocity * damping;
  const nextAngle = state.angle + (idleVelocity + nextVelocity) * safeDt;
  return {
    angle: nextAngle,
    velocity: Math.abs(nextVelocity) < 0.0002 ? 0 : nextVelocity,
    dragging: false,
  };
}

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
