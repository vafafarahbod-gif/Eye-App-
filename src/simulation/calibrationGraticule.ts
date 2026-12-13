import { clamp } from './kinematics';

export interface GraticuleLine {
  /** Pixel position along X or Y axis */
  pos: number;
  /** Signed coordinate value in milliradians (0 at optical center) */
  coordMrad: number;
  /** True for the central 0-axis optical principal line */
  isPrincipal: boolean;
}

export interface GraticuleTick {
  pos: number;
  isMajor: boolean;
}

export interface ReticleRingSpec {
  radiusPx: number;
  label: string;
  tickStepDeg: number;
  majorStepDeg: number;
  isPrimary: boolean;
}

export interface CornerFiducialSpec {
  x: number;
  y: number;
  quadrant: 'NW' | 'NE' | 'SW' | 'SE';
  label: string;
}

export interface GraticuleLayout {
  majorSpacingPx: number;
  subdivisions: number;
  xLines: GraticuleLine[];
  yLines: GraticuleLine[];
  xAxisTicks: GraticuleTick[];
  yAxisTicks: GraticuleTick[];
  reticleRings: ReticleRingSpec[];
  cornerFiducials: CornerFiducialSpec[];
}

/**
 * Formats a signed milliradian coordinate label with zero-padded fixed width
 * (e.g., -30 -> "-030", 0 -> "000", 20 -> "+020").
 */
export function formatSignedCoord(value: number): string {
  const rounded = Math.round(value);
  if (rounded === 0) return '000';
  const sign = rounded > 0 ? '+' : '-';
  const mag = Math.abs(rounded).toString().padStart(3, '0');
  return `${sign}${mag}`;
}

/**
 * Normalizes any unbounded ring angle (degrees) into a fixed-width [000.0° .. 359.9°]
 * optical bearing string.
 */
export function formatBearingDeg(angleDeg: number): string {
  if (!Number.isFinite(angleDeg)) return '000.0°';
  const norm = ((angleDeg % 360) + 360) % 360;
  const fixed = norm.toFixed(1);
  const [whole, frac] = fixed.split('.');
  return `${whole.padStart(3, '0')}.${frac}°`;
}

/**
 * Smooth radial visibility mask that keeps the calibration graticule crisp across
 * the surrounding optical bench while softly attenuating behind the bright circular core.
 */
export function computeReticleOcclusionMask(
  x: number,
  y: number,
  cx: number,
  cy: number,
  stageRadius: number,
): number {
  const r = Math.hypot(x - cx, y - cy);
  const inner = stageRadius * 0.84;
  const outer = stageRadius * 1.04;
  if (r <= inner) return 0.14;
  if (r >= outer) return 1.0;
  const t = (r - inner) / Math.max(1, outer - inner);
  const smooth = t * t * (3 - 2 * t);
  return 0.14 + smooth * 0.86;
}

/**
 * Computes the complete coordinate graticule grid, principal-axis vernier ticks,
 * concentric polar calibration reticle rings, and quadrant fiducial markers centered
 * on the optical axis (centerX, centerY).
 */
export function computeGraticuleLayout(
  width: number,
  height: number,
  centerX: number,
  centerY: number,
  stageRadius: number,
): GraticuleLayout {
  const w = Math.max(1, width);
  const h = Math.max(1, height);
  const majorSpacingPx = clamp(Math.round(Math.min(w, h) * 0.125), 76, 128);
  const subdivisions = 4;
  const minorSpacingPx = majorSpacingPx / subdivisions;
  const mradPerMajor = 10;

  const minXIdx = Math.floor(-centerX / majorSpacingPx);
  const maxXIdx = Math.ceil((w - centerX) / majorSpacingPx);
  const xLines: GraticuleLine[] = [];
  for (let i = minXIdx; i <= maxXIdx; i++) {
    const pos = centerX + i * majorSpacingPx;
    if (pos < 8 || pos > w - 8) continue;
    xLines.push({
      pos,
      coordMrad: i * mradPerMajor,
      isPrincipal: i === 0,
    });
  }

  const minYIdx = Math.floor(-centerY / majorSpacingPx);
  const maxYIdx = Math.ceil((h - centerY) / majorSpacingPx);
  const yLines: GraticuleLine[] = [];
  for (let i = minYIdx; i <= maxYIdx; i++) {
    const pos = centerY + i * majorSpacingPx;
    if (pos < 8 || pos > h - 8) continue;
    yLines.push({
      pos,
      // Positive elevation upward (-i in screen Y)
      coordMrad: -i * mradPerMajor,
      isPrincipal: i === 0,
    });
  }

  // Fine vernier ticks along horizontal and vertical principal optical axes
  const xAxisTicks: GraticuleTick[] = [];
  const minXTick = Math.floor(-centerX / minorSpacingPx);
  const maxXTick = Math.ceil((w - centerX) / minorSpacingPx);
  for (let i = minXTick; i <= maxXTick; i++) {
    if (i === 0) continue;
    const pos = centerX + i * minorSpacingPx;
    if (pos < 18 || pos > w - 18) continue;
    xAxisTicks.push({ pos, isMajor: i % subdivisions === 0 });
  }

  const yAxisTicks: GraticuleTick[] = [];
  const minYTick = Math.floor(-centerY / minorSpacingPx);
  const maxYTick = Math.ceil((h - centerY) / minorSpacingPx);
  for (let i = minYTick; i <= maxYTick; i++) {
    if (i === 0) continue;
    const pos = centerY + i * minorSpacingPx;
    if (pos < 18 || pos > h - 18) continue;
    yAxisTicks.push({ pos, isMajor: i % subdivisions === 0 });
  }

  // Concentric polar calibration reticle rings framing the circular optical core
  const sr = Math.max(60, stageRadius);
  const reticleRings: ReticleRingSpec[] = [
    {
      radiusPx: sr * 1.035,
      label: 'R1.04',
      tickStepDeg: 5,
      majorStepDeg: 30,
      isPrimary: true,
    },
    {
      radiusPx: sr * 1.18,
      label: 'R1.18',
      tickStepDeg: 10,
      majorStepDeg: 30,
      isPrimary: false,
    },
    {
      radiusPx: sr * 1.36,
      label: 'R1.36',
      tickStepDeg: 15,
      majorStepDeg: 45,
      isPrimary: false,
    },
  ];

  // Outer quadrant optical bench alignment fiducials
  const marginX = clamp(Math.round(w * 0.065), 42, 96);
  const marginY = clamp(Math.round(h * 0.085), 42, 82);
  const cornerFiducials: CornerFiducialSpec[] = [
    { x: marginX, y: marginY, quadrant: 'NW', label: 'CAL-NW' },
    { x: w - marginX, y: marginY, quadrant: 'NE', label: 'CAL-NE' },
    { x: marginX, y: h - marginY, quadrant: 'SW', label: 'CAL-SW' },
    { x: w - marginX, y: h - marginY, quadrant: 'SE', label: 'CAL-SE' },
  ];

  return {
    majorSpacingPx,
    subdivisions,
    xLines,
    yLines,
    xAxisTicks,
    yAxisTicks,
    reticleRings,
    cornerFiducials,
  };
}
