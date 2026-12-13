import { clamp } from './kinematics';

export interface AudioSpectrumMetrics {
  /** Normalized RMS energy [0..1] */
  rmsLevel: number;
  /** Normalized peak band energy [0..1] */
  peakLevel: number;
  /** Approximate RMS readout in dBFS (-90 .. 0) */
  rmsDb: number;
  /** Approximate peak readout in dBFS (-90 .. 0) */
  peakDb: number;
  /** Center frequency (Hz) of the strongest active band (0 if silent) */
  dominantHz: number;
  /** Sub-bass & low band energy [0..1] */
  lowEnergy: number;
  /** Midrange band energy [0..1] */
  midEnergy: number;
  /** High-frequency harmonic energy [0..1] */
  highEnergy: number;
}

export const SPECTRUM_BAND_COUNT = 48;
export const SPECTRUM_MIN_HZ = 32;
export const SPECTRUM_MAX_HZ = 14000;

/**
 * Computes the logarithmic center frequency (Hz) for band `bandIndex` out of `bandCount`.
 */
export function bandIndexToHz(
  bandIndex: number,
  bandCount = SPECTRUM_BAND_COUNT,
  minHz = SPECTRUM_MIN_HZ,
  maxHz = SPECTRUM_MAX_HZ,
): number {
  const n = Math.max(1, bandCount);
  const t = clamp((bandIndex + 0.5) / n, 0, 1);
  return minHz * Math.pow(maxHz / minHz, t);
}

/**
 * Maps linear Web Audio AnalyserNode FFT byte bins (0..255) into logarithmically spaced
 * scientific frequency bands [0..1] spanning minHz..maxHz, applying mild perceptual
 * high-frequency tilt compensation so sub-bass hum, midrange mechanical clicks, and
 * crystalline high harmonics remain visually balanced.
 */
export function mapFftToLogBands(
  fftBytes: Uint8Array,
  sampleRate: number,
  fftSize: number,
  bandCount = SPECTRUM_BAND_COUNT,
  minHz = SPECTRUM_MIN_HZ,
  maxHz = SPECTRUM_MAX_HZ,
  outBands?: Float32Array,
): Float32Array {
  const n = Math.max(1, Math.floor(bandCount));
  const result = outBands && outBands.length === n ? outBands : new Float32Array(n);

  if (fftBytes.length === 0 || sampleRate <= 0 || fftSize <= 0) {
    result.fill(0);
    return result;
  }

  const binHz = sampleRate / fftSize;
  const maxBin = fftBytes.length - 1;
  const ratio = maxHz / minHz;

  for (let i = 0; i < n; i++) {
    const f0 = minHz * Math.pow(ratio, i / n);
    const f1 = minHz * Math.pow(ratio, (i + 1) / n);
    const b0 = clamp(Math.floor(f0 / binHz), 0, maxBin);
    const b1 = clamp(Math.max(b0, Math.ceil(f1 / binHz)), 0, maxBin);

    let peak = 0;
    let sumSq = 0;
    let count = 0;
    for (let b = b0; b <= b1; b++) {
      const v = fftBytes[b] / 255;
      if (v > peak) peak = v;
      sumSq += v * v;
      count++;
    }
    const rms = count > 0 ? Math.sqrt(sumSq / count) : 0;
    // Blend peak + RMS so sharp metallic transients stay crisp without looking noisy
    const raw = peak * 0.68 + rms * 0.32;
    // Subtle high-frequency perceptual tilt (+18% toward 14kHz)
    const tilt = 0.92 + (i / Math.max(1, n - 1)) * 0.24;
    result[i] = clamp(raw * tilt, 0, 1);
  }

  return result;
}

/**
 * Steps ballistic floating peak-hold caps: snaps upward instantly on transients and
 * falls smoothly with gentle exponential/linear release.
 */
export function stepPeakHoldMeters(
  currentBands: Float32Array,
  peakHolds: Float32Array,
  dtSec: number,
  fallRatePerSec = 0.44,
): void {
  const dt = clamp(dtSec, 0, 0.2);
  const drop = Math.max(0.05, fallRatePerSec) * dt;
  const len = Math.min(currentBands.length, peakHolds.length);

  for (let i = 0; i < len; i++) {
    const cur = clamp(currentBands[i], 0, 1);
    if (cur >= peakHolds[i]) {
      peakHolds[i] = cur;
    } else {
      peakHolds[i] = Math.max(cur, peakHolds[i] - drop);
    }
  }
}

/**
 * Computes real-time summary DSP telemetry metrics from logarithmic frequency bands.
 */
export function computeAudioSpectrumMetrics(
  bands: Float32Array,
  minHz = SPECTRUM_MIN_HZ,
  maxHz = SPECTRUM_MAX_HZ,
): AudioSpectrumMetrics {
  const n = bands.length;
  if (n === 0) {
    return {
      rmsLevel: 0,
      peakLevel: 0,
      rmsDb: -90,
      peakDb: -90,
      dominantHz: 0,
      lowEnergy: 0,
      midEnergy: 0,
      highEnergy: 0,
    };
  }

  let sumSq = 0;
  let peak = 0;
  let peakIdx = 0;

  let lowSum = 0;
  let lowCount = 0;
  let midSum = 0;
  let midCount = 0;
  let highSum = 0;
  let highCount = 0;

  const lowCut = Math.max(1, Math.floor(n * 0.28));
  const midCut = Math.max(lowCut + 1, Math.floor(n * 0.68));

  for (let i = 0; i < n; i++) {
    const v = clamp(bands[i], 0, 1);
    sumSq += v * v;
    if (v > peak) {
      peak = v;
      peakIdx = i;
    }
    if (i < lowCut) {
      lowSum += v;
      lowCount++;
    } else if (i < midCut) {
      midSum += v;
      midCount++;
    } else {
      highSum += v;
      highCount++;
    }
  }

  const rmsLevel = clamp(Math.sqrt(sumSq / n), 0, 1);
  const toDb = (lvl: number) => (lvl <= 0.0005 ? -90 : Number(clamp(-90 + lvl * 84, -90, -2).toFixed(1)));
  const dominantHz = peak > 0.03 ? Math.round(bandIndexToHz(peakIdx, n, minHz, maxHz)) : 0;

  return {
    rmsLevel,
    peakLevel: peak,
    rmsDb: toDb(rmsLevel),
    peakDb: toDb(peak),
    dominantHz,
    lowEnergy: lowCount > 0 ? clamp(lowSum / lowCount, 0, 1) : 0,
    midEnergy: midCount > 0 ? clamp(midSum / midCount, 0, 1) : 0,
    highEnergy: highCount > 0 ? clamp(highSum / highCount, 0, 1) : 0,
  };
}

export function formatFrequencyLabel(hz: number): string {
  if (!Number.isFinite(hz) || hz <= 0) return '— Hz';
  if (hz >= 1000) {
    return `${(hz / 1000).toFixed(hz >= 10000 ? 0 : 1)} kHz`;
  }
  return `${Math.round(hz)} Hz`;
}

export interface SpectrumPersistenceParams {
  /** Exponential decay rate (1/s) for the lingering phosphor persistence envelope */
  trailDecayRatePerSec: number;
  /** Peak-hold cap drop velocity (normalized units/s) */
  peakFallRatePerSec: number;
  /** Render opacity multiplier [0..1] for the lingering persistence polygon & afterglow */
  trailAlpha: number;
}

export interface SpectrumDbLine {
  db: number;
  label: string;
  y: number;
  isMajor: boolean;
}

export interface SpectrumFreqLine {
  hz: number;
  label: string;
  x: number;
  isMajor: boolean;
}

export interface SpectrumGraticuleLayout {
  dbLines: SpectrumDbLine[];
  freqLines: SpectrumFreqLine[];
  centerX: number;
  centerY: number;
  lineAlpha: number;
  minorAlpha: number;
  nodeAlpha: number;
}

export interface SpectrumCrosshairCoords {
  x: number;
  y: number;
  hz: number;
  db: number;
  normX: number;
  normY: number;
}

export const SPECTRUM_DB_MIN = -90;
export const SPECTRUM_DB_MAX = -6;

const GRATICULE_FREQ_DIVISIONS: readonly { hz: number; label: string; isMajor: boolean }[] = [
  { hz: 60, label: '60', isMajor: true },
  { hz: 125, label: '125', isMajor: false },
  { hz: 250, label: '250', isMajor: true },
  { hz: 500, label: '500', isMajor: false },
  { hz: 1000, label: '1k', isMajor: true },
  { hz: 2000, label: '2k', isMajor: false },
  { hz: 4000, label: '4k', isMajor: true },
  { hz: 8000, label: '8k', isMajor: false },
  { hz: 12000, label: '12k', isMajor: true },
];

const GRATICULE_DB_DIVISIONS: readonly { db: number; label: string; isMajor: boolean }[] = [
  { db: -18, label: '-18', isMajor: true },
  { db: -36, label: '-36', isMajor: false },
  { db: -54, label: '-54', isMajor: true },
  { db: -72, label: '-72', isMajor: false },
];

/**
 * Maps normalized spectrum persistence [0..1] into phosphor trail decay rate,
 * peak-hold drop speed, and afterglow alpha.
 */
export function resolveSpectrumPersistenceParams(
  persistence: number,
): SpectrumPersistenceParams {
  const p = clamp(Number.isFinite(persistence) ? persistence : 0.65, 0, 1);
  // 0 -> fast decay (~10/s, practically off); 1 -> long storage-scope hold (~0.32/s)
  const trailDecayRatePerSec = 10.5 * Math.pow(0.031, p);
  const peakFallRatePerSec = 0.95 - p * 0.72;
  const trailAlpha = p <= 0.01 ? 0 : 0.14 + p * 0.44;
  return {
    trailDecayRatePerSec,
    peakFallRatePerSec,
    trailAlpha,
  };
}

/**
 * Advances the phosphor persistence envelope buffer: rises immediately to capture
 * incoming spectral peaks and decays smoothly at the operator-adjusted persistence rate.
 */
export function stepPersistenceTrail(
  currentBands: Float32Array,
  persistenceBands: Float32Array,
  dtSec: number,
  persistence: number,
): void {
  const dt = clamp(dtSec, 0, 0.2);
  const { trailDecayRatePerSec } = resolveSpectrumPersistenceParams(persistence);
  const decayFactor = Math.exp(-trailDecayRatePerSec * dt);
  const len = Math.min(currentBands.length, persistenceBands.length);

  for (let i = 0; i < len; i++) {
    const cur = clamp(currentBands[i], 0, 1);
    const prev = clamp(persistenceBands[i], 0, 1) * decayFactor;
    persistenceBands[i] = cur >= prev ? cur : prev;
  }
}

/**
 * Converts a frequency (Hz) to its horizontal X pixel position on the logarithmic plot.
 */
export function hzToSpectrumX(
  hz: number,
  plotLeft: number,
  plotW: number,
  minHz = SPECTRUM_MIN_HZ,
  maxHz = SPECTRUM_MAX_HZ,
): number {
  const safeHz = clamp(Number.isFinite(hz) ? hz : minHz, minHz, maxHz);
  const norm = Math.log(safeHz / minHz) / Math.log(maxHz / minHz);
  return plotLeft + clamp(norm, 0, 1) * Math.max(1, plotW);
}

/**
 * Converts a dBFS level [-90 .. -6] into a vertical Y pixel coordinate inside the plot.
 */
export function dbToSpectrumY(db: number, plotTop: number, plotH: number): number {
  const norm = clamp((db - SPECTRUM_DB_MIN) / (SPECTRUM_DB_MAX - SPECTRUM_DB_MIN), 0, 1);
  return plotTop + (1 - norm) * Math.max(1, plotH);
}

/**
 * Converts a canvas pixel coordinate (x, y) into calibrated logarithmic frequency (Hz)
 * and dBFS level for live calibration crosshair readouts.
 */
export function pixelToSpectrumCoords(
  x: number,
  y: number,
  plotLeft: number,
  plotTop: number,
  plotW: number,
  plotH: number,
  minHz = SPECTRUM_MIN_HZ,
  maxHz = SPECTRUM_MAX_HZ,
): SpectrumCrosshairCoords {
  const w = Math.max(1, plotW);
  const h = Math.max(1, plotH);
  const clampedX = clamp(x, plotLeft, plotLeft + w);
  const clampedY = clamp(y, plotTop, plotTop + h);
  const normX = clamp((clampedX - plotLeft) / w, 0, 1);
  const normY = clamp(1 - (clampedY - plotTop) / h, 0, 1);
  const hz = minHz * Math.pow(maxHz / minHz, normX);
  const db = SPECTRUM_DB_MIN + normY * (SPECTRUM_DB_MAX - SPECTRUM_DB_MIN);
  return {
    x: clampedX,
    y: clampedY,
    hz,
    db: Number(db.toFixed(1)),
    normX,
    normY,
  };
}

/**
 * Computes calibrated dB horizontal divisions, logarithmic octave frequency gridlines,
 * and opacity weights scaled by the operator's graticule intensity slider [0..1].
 */
export function computeSpectrumGraticule(
  plotLeft: number,
  plotTop: number,
  plotW: number,
  plotH: number,
  graticuleIntensity: number,
): SpectrumGraticuleLayout {
  const intensity = clamp(Number.isFinite(graticuleIntensity) ? graticuleIntensity : 0.65, 0, 1);
  const dbLines: SpectrumDbLine[] = GRATICULE_DB_DIVISIONS.map((d) => ({
    db: d.db,
    label: d.label,
    y: dbToSpectrumY(d.db, plotTop, plotH),
    isMajor: d.isMajor,
  }));

  const freqLines: SpectrumFreqLine[] = GRATICULE_FREQ_DIVISIONS.map((f) => ({
    hz: f.hz,
    label: f.label,
    x: hzToSpectrumX(f.hz, plotLeft, plotW),
    isMajor: f.isMajor,
  }));

  return {
    dbLines,
    freqLines,
    centerX: plotLeft + plotW * 0.5,
    centerY: plotTop + plotH * 0.5,
    lineAlpha: intensity * 0.28,
    minorAlpha: intensity * 0.14,
    nodeAlpha: intensity * 0.55,
  };
}

