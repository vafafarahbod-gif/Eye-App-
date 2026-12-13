import { clamp } from './kinematics';

export interface WireframeScanParams {
  energyIntensity: number;
  coreActiveBlend: number;
  quantumBlend: number;
  outerRingVelocityDeg: number;
}

export interface WireframeScanState {
  /** Normalized Y coordinate [0..1] of the horizontal orthogonal scanning beam */
  horizontalPos: number;
  /** Direction of horizontal beam travel (+1 downward, -1 upward) */
  horizontalDir: 1 | -1;
  /** Edge fade envelope [0..1] for horizontal beam so wrap/turnaround stays seamless */
  horizontalEnvelope: number;
  /** Normalized X coordinate [0..1] of the vertical orthogonal scanning beam */
  verticalPos: number;
  /** Direction of vertical beam travel (+1 rightward, -1 leftward) */
  verticalDir: 1 | -1;
  /** Edge fade envelope [0..1] for vertical beam */
  verticalEnvelope: number;
  /** Primary luminous beam intensity [0.35..1.4] */
  beamIntensity: number;
  /** Pulsing lock factor [0..1] at the orthogonal (X, Y) beam intersection */
  intersectionPulse: number;
  /** Primary beam RGB (electric cyan shifting toward Cherenkov cyan-violet in quantum mode) */
  primaryRgb: [number, number, number];
  /** Accent highlight RGB (champagne gold shifting toward violet-lavender in quantum mode) */
  accentRgb: [number, number, number];
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp((x - edge0) / Math.max(1e-6, edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

/**
 * Evaluates a continuous, deterministic orthogonal dual-axis telemetry sweep.
 * - Horizontal beam sweeps smoothly top-to-bottom across a 9.2s cycle with soft edge fade.
 * - Vertical beam performs a counter-phased ping-pong sweep across a 13.6s cycle
 *   so the orthogonal intersection traces a rich retro-futuristic Lissajous telemetry path.
 */
export function computeWireframeScanState(
  simTime: number,
  params: WireframeScanParams,
): WireframeScanState {
  const t = Number.isFinite(simTime) ? Math.max(0, simTime) : 0;
  const energy = clamp(params.energyIntensity, 0.3, 2.0);
  const coreBlend = clamp(params.coreActiveBlend, 0, 1);
  const quantumBlend = clamp(params.quantumBlend, 0, 1);
  const ringBoost = clamp(Math.abs(params.outerRingVelocityDeg) / 240, 0, 1);

  // Horizontal beam: continuous top-to-bottom wrap sweep (period 9.2s)
  const hPeriod = 9.2;
  const hPhase = ((t / hPeriod) % 1 + 1) % 1;
  const horizontalPos = hPhase;
  const horizontalDir: 1 | -1 = 1;
  const horizontalEnvelope =
    smoothstep(0.0, 0.06, hPhase) * (1 - smoothstep(0.92, 1.0, hPhase));

  // Vertical beam: smooth bidirectional orthogonal sweep (full round-trip 13.6s)
  const vPeriod = 13.6;
  const vCycle = (((t + 3.1) / vPeriod) % 1 + 1) % 1;
  const goingRight = vCycle < 0.5;
  const halfT = goingRight ? vCycle * 2 : (1 - vCycle) * 2;
  // Subtle cosine easing at the extreme viewport flanks for mechanical gantry feel
  const verticalPos = 0.04 + 0.92 * (0.5 - 0.5 * Math.cos(halfT * Math.PI));
  const verticalDir: 1 | -1 = goingRight ? 1 : -1;
  const verticalEnvelope = 0.72 + 0.28 * Math.sin(halfT * Math.PI);

  const beamIntensity = clamp(
    (0.74 + 0.26 * energy) * (1 + coreBlend * 0.28 + ringBoost * 0.22 + quantumBlend * 0.16),
    0.45,
    1.45,
  );

  const intersectionPulse = 0.62 + 0.38 * Math.sin(t * 4.4 + hPhase * Math.PI * 2);

  // Blend primary cyan (#44D9FF) toward quantum cyan-violet (#6C9BFF) when quantum superposition is active
  const primaryRgb: [number, number, number] = [
    Math.round(68 + (116 - 68) * quantumBlend + coreBlend * 18),
    Math.round(217 + (162 - 217) * quantumBlend + coreBlend * 14),
    255,
  ];

  // Blend champagne gold (#E4BE76) toward Cherenkov violet (#B682FF) in quantum mode
  const accentRgb: [number, number, number] = [
    Math.round(228 + (182 - 228) * quantumBlend),
    Math.round(190 + (130 - 190) * quantumBlend),
    Math.round(118 + (255 - 118) * quantumBlend),
  ];

  return {
    horizontalPos,
    horizontalDir,
    horizontalEnvelope,
    verticalPos,
    verticalDir,
    verticalEnvelope,
    beamIntensity,
    intersectionPulse,
    primaryRgb,
    accentRgb,
  };
}

/**
 * Computes how strongly an orthogonal wireframe grid line at `lineNorm` [0..1]
 * is illuminated by a scanning beam at `beamPos` moving in `dir` (+1 or -1).
 * Produces a sharp bright crest at the beam front and an asymmetric exponential
 * phosphor wake trailing behind the direction of travel.
 */
export function computeGridLineIllumination(
  lineNorm: number,
  beamPos: number,
  wakeWidth: number,
  dir: 1 | -1,
): number {
  const safeWake = Math.max(0.01, wakeWidth);
  // Signed distance behind the beam along travel direction (positive = trailing wake)
  const behind = (beamPos - lineNorm) * dir;
  if (behind >= 0) {
    // Trailing phosphor wake behind the sweeping beam
    return Math.exp(-behind / safeWake);
  }
  // Tight leading edge just ahead of the beam crest
  const ahead = -behind;
  return Math.exp(-ahead / (safeWake * 0.16));
}

/**
 * Computes combined excitation [0..1] of an orthogonal grid intersection node (nx, ny)
 * from both horizontal and vertical scanning beams, with a harmonic lock boost
 * when the two beams cross nearby.
 */
export function computeNodeCrosshairActivation(
  nx: number,
  ny: number,
  beamX: number,
  beamY: number,
  wakeWidth: number,
  dirX: 1 | -1 = 1,
  dirY: 1 | -1 = 1,
): number {
  const hx = computeGridLineIllumination(nx, beamX, wakeWidth, dirX);
  const hy = computeGridLineIllumination(ny, beamY, wakeWidth, dirY);
  const crossBoost = hx * hy * 0.85;
  return clamp(Math.max(hx, hy) * 0.72 + crossBoost, 0, 1);
}

/**
 * Computes a smooth spatial mask [0.18..1.0] that gently attenuates the background
 * wireframe inside the circular optical core footprint while preserving crisp
 * visibility in the flanking telemetry wings and around the outer instrument bezel.
 */
export function computeCoreOcclusionMask(
  px: number,
  py: number,
  centerX: number,
  centerY: number,
  stageRadiusPx: number,
): number {
  if (stageRadiusPx <= 1) return 1;
  const dist = Math.hypot(px - centerX, py - centerY);
  const norm = dist / stageRadiusPx;
  // Softly fade inside 0.90R -> 1.06R so wings and outer halo read at full clarity
  return 0.18 + 0.82 * smoothstep(0.86, 1.08, norm);
}
