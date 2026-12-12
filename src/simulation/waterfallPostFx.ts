/**
 * Pure spectral synthesis, adjustable temporal phosphor scanline persistence trails,
 * real-time multi-pass glow emission tinting shader, and CRT post-processing pipeline
 * dedicated specifically to the spectral frequency waterfall canvas displays.
 */

export type WaterfallBloomTintPreset =
  | 'optical'
  | 'adaptive'
  | 'cyan'
  | 'amber'
  | 'emerald'
  | 'violet';

export type WaterfallWaveformProfileId =
  | 'harmonic-resonance'
  | 'pulsar-chirp'
  | 'quantum-comb'
  | 'magnetospheric-chorus'
  | 'gravitational-inspiral'
  | 'soliton-lattice';

export interface WaterfallWaveformProfileSpec {
  id: WaterfallWaveformProfileId;
  label: string;
  shortLabel: string;
  bandLabel: string;
  description: string;
}

export const WATERFALL_WAVEFORM_PROFILES: readonly WaterfallWaveformProfileSpec[] = [
  {
    id: 'harmonic-resonance',
    label: 'Harmonic Resonance',
    shortLabel: 'Harmonic',
    bandLabel: '0.2 – 4.8 THz',
    description: 'Twin counter-oscillating optical carriers with phase-locked third harmonic.',
  },
  {
    id: 'pulsar-chirp',
    label: 'Pulsar Dispersion Chirp',
    shortLabel: 'Pulsar',
    bandLabel: '1.4 – 12.6 GHz',
    description: 'Periodic interstellar plasma-dispersed sweep arcs with sub-pulse bursts.',
  },
  {
    id: 'quantum-comb',
    label: 'Optical Frequency Comb',
    shortLabel: 'Freq Comb',
    bandLabel: '180 – 540 THz',
    description: 'Seven phase-coherent mode-locked laser teeth with Doppler carrier drift.',
  },
  {
    id: 'magnetospheric-chorus',
    label: 'Magnetospheric Chorus',
    shortLabel: 'Chorus',
    bandLabel: '0.4 – 8.2 kHz',
    description: 'Banded rising-tone whistler elements split by a 0.5 f_ce spectral gap.',
  },
  {
    id: 'gravitational-inspiral',
    label: 'Inspiral Chirp Ringdown',
    shortLabel: 'Inspiral',
    bandLabel: '24 – 512 Hz',
    description: 'Accelerating binary chirp sweep culminating in merger flash and ringdown.',
  },
  {
    id: 'soliton-lattice',
    label: 'Soliton Waveguide Lattice',
    shortLabel: 'Soliton',
    bandLabel: '12 – 96 THz',
    description: 'Braided nonlinear standing-wave filaments with constructive interference nodes.',
  },
];

export function getWaterfallWaveformProfile(
  id: WaterfallWaveformProfileId = 'harmonic-resonance',
): WaterfallWaveformProfileSpec {
  return (
    WATERFALL_WAVEFORM_PROFILES.find((p) => p.id === id) ?? WATERFALL_WAVEFORM_PROFILES[0]
  );
}

export interface RgbColor {
  r: number;
  g: number;
  b: number;
}

export interface BloomTintPalette {
  /** Tight high-energy core glow tint */
  core: RgbColor;
  /** Mid-radius radiant corona tint */
  corona: RgbColor;
  /** Wide atmospheric halation & exterior bezel spill tint */
  halation: RgbColor;
  /** Accent tint for scanline electron-beam wake & hairline bezel */
  wake: RgbColor;
}

export interface ScanlineEmissionTint {
  /** Primary CRT phosphor scanline & electron-beam wake emission color */
  wake: RgbColor;
  /** Incandescent hot leading edge color of the scanning electron beam */
  lead: RgbColor;
  /** Subtle vertical aperture grille phosphor triad tint */
  grille: RgbColor;
  /** Recessed CRT glass aperture rim reflection tint */
  rim: RgbColor;
}

export interface SpectralRowInput {
  cols: number;
  simTime: number;
  outerRingVelocityDeg: number;
  circuitAngle: number;
  coreActiveBlend: number;
  pulseStrength: number;
  energyIntensity: number;
  /** User-adjustable phosphor persistence slider [0..1], default 0.78. */
  persistence?: number;
  /** Active scientific frequency waveform profile. */
  profile?: WaterfallWaveformProfileId;
  /** Whether screen-fixed CRT phosphor burn-in accumulation is enabled. */
  burnInEnabled?: boolean;
  /** Adjustable CRT phosphor burn-in decay retention [0..1], default 0.72. */
  burnInDecay?: number;
}

export interface PhosphorDecayParams {
  verticalDecay: number;
  inPlaceDecay: number;
  trailOpacityScale: number;
  wakeSpanNorm: number;
  wakeIntensityScale: number;
}

export interface BurnInDecayParams {
  /** Per-row phosphor etching accumulation rate for high-energy peaks. */
  chargeRate: number;
  /** Per-row exponential retention factor (< 1) governing long burn-in decay. */
  decayFactor: number;
  /** Master overlay compositing opacity for the burnt-in phosphor ghost layer. */
  compositeAlpha: number;
  /** Physical 50% retention half-life in seconds at 31.25 rows/sec (0 when disabled). */
  retentionSeconds: number;
}

export interface CrtTelemetryState {
  /** Normalized vertical position [0..1) of the rolling CRT electron-beam refresh sweep. */
  retracePosNorm: number;
  /** Subtle phosphor luminance jitter around 1.0 (0.965 .. 1.035) for live CRT feel. */
  phosphorFlicker: number;
  /** Boosted bloom alpha gain specifically calibrated for the waterfall CRT emission pyramid. */
  bloomGain: number;
  /** Subtle horizontal chromatic sub-pixel convergence offset in canvas px. */
  chromaticOffsetPx: number;
}

export interface AnalogCrtJitterState {
  /** Active 2:1 interlace field parity (0 = even scanlines, 1 = odd scanlines). */
  interlaceField: 0 | 1;
  /** Subtle dark attenuation alpha applied to inactive half-field scanlines. */
  interlaceDimAlpha: number;
  /** Subtle phosphor refresh shimmer alpha applied to active half-field scanlines. */
  interlaceBoostAlpha: number;
  /** Microscopic half-scanline vertical interlace offset in canvas px. */
  verticalInterlaceShiftPx: number;
  /** Subtle full-frame analog horizontal sync drift in canvas px. */
  hSyncGlobalOffsetPx: number;
  /** Normalized vertical position [0..1) of the slow analog mains-hum beat bar. */
  humBarPosNorm: number;
  /** Subtle rolling mains-hum luminance bar alpha. */
  humBarAlpha: number;
  /** Vertical center [0..1) of the localized horizontal-sync scanline jitter slice. */
  jitterBandCenterNorm: number;
  /** Normalized vertical thickness of the localized H-sync jitter slice. */
  jitterBandHeightNorm: number;
  /** Horizontal displacement in canvas px for the localized H-sync jitter slice. */
  jitterBandOffsetPx: number;
}

export interface MultiPassEmissionAlphas {
  persistenceTrailAlpha: number;
  tightCoreAlpha: number;
  hotCoreOverdriveAlpha: number;
  midCoronaAlpha: number;
  wideHalationAlpha: number;
  exteriorSpillAlpha: number;
}

export interface WaterfallCrtRenderOptions {
  x: number;
  y: number;
  width: number;
  height: number;
  simTime: number;
  bloomIntensity: number;
  energyIntensity: number;
  coreActiveBlend: number;
  /** Outer measurement ring velocity in deg/s (drives subtle real-time Doppler bloom tinting). */
  outerRingVelocityDeg?: number;
  /** Dedicated waterfall multi-pass glow/bloom multiplier [0.3..2.2], default 1.35. */
  waterfallGlowBoost?: number;
  /** Adjustable phosphor persistence [0..1], default 0.78. */
  waterfallPersistence?: number;
  /** Adjustable scanline electron-beam wake decay [0..1], default 0.72. */
  waterfallScanlineWake?: number;
  /** Toggleable screen-fixed CRT phosphor burn-in persistence trail decay effect. */
  waterfallBurnInEnabled?: boolean;
  /** Adjustable CRT phosphor burn-in trail decay retention [0..1], default 0.72. */
  waterfallBurnInDecay?: number;
  /** Active real-time bloom color tinting preset. */
  bloomTintPreset?: WaterfallBloomTintPreset;
  /** Real-time bloom color tint strength [0..1], default 0.55. */
  bloomTintMix?: number;
  /** Optional custom RGB color override for CRT phosphor scanline emission. */
  customScanlineRgb?: RgbColor | null;
  /** Spacing in px between horizontal CRT scanlines. */
  scanlinePitchPx: number;
  /** Overall opacity of the bay (1.0 for inspector, ~0.94 for primary bay, ~0.52 for companion strip). */
  opacity?: number;
  /** Whether to draw the recessed metallic bezel + frequency division graticule. */
  showGraticule?: boolean;
  /** Corner radius for curved CRT aperture clipping. */
  cornerRadius?: number;
}

const PRESET_TINTS: Record<Exclude<WaterfallBloomTintPreset, 'adaptive'>, BloomTintPalette> = {
  optical: {
    core: { r: 248, g: 208, b: 122 },
    corona: { r: 54, g: 212, b: 255 },
    halation: { r: 34, g: 168, b: 248 },
    wake: { r: 102, g: 228, b: 255 },
  },
  cyan: {
    core: { r: 158, g: 244, b: 255 },
    corona: { r: 36, g: 214, b: 255 },
    halation: { r: 18, g: 146, b: 242 },
    wake: { r: 124, g: 238, b: 255 },
  },
  amber: {
    core: { r: 255, g: 218, b: 128 },
    corona: { r: 255, g: 158, b: 48 },
    halation: { r: 232, g: 118, b: 34 },
    wake: { r: 255, g: 196, b: 104 },
  },
  emerald: {
    core: { r: 186, g: 255, b: 214 },
    corona: { r: 52, g: 236, b: 156 },
    halation: { r: 22, g: 188, b: 122 },
    wake: { r: 116, g: 248, b: 184 },
  },
  violet: {
    core: { r: 214, g: 178, b: 255 },
    corona: { r: 142, g: 98, b: 255 },
    halation: { r: 92, g: 72, b: 242 },
    wake: { r: 178, g: 142, b: 255 },
  },
};

function lerpChannel(a: number, b: number, t: number): number {
  const c = Math.max(0, Math.min(1, t));
  return Math.round(a + (b - a) * c);
}

function mixRgb(a: RgbColor, b: RgbColor, t: number): RgbColor {
  return {
    r: lerpChannel(a.r, b.r, t),
    g: lerpChannel(a.g, b.g, t),
    b: lerpChannel(a.b, b.b, t),
  };
}

/**
 * Resolves the real-time multi-tier chromatic bloom tint palette based on the active preset,
 * simulation time (smooth harmonic drift in adaptive mode), outer-ring Doppler velocity
 * (clockwise warm shift / counterclockwise cool shift), and central core energy overdrive.
 */
export function resolveRealtimeBloomTint(
  preset: WaterfallBloomTintPreset = 'optical',
  simTime = 0,
  outerRingVelocityDeg = 0,
  coreActiveBlend = 0,
): BloomTintPalette {
  let base: BloomTintPalette;

  if (preset === 'adaptive') {
    // Smooth harmonic cycle across Optical Cyan -> Solar Amber -> P31 Emerald -> Cherenkov Violet
    const cycle = [PRESET_TINTS.cyan, PRESET_TINTS.amber, PRESET_TINTS.emerald, PRESET_TINTS.violet];
    const phase = (((simTime * 0.14) % cycle.length) + cycle.length) % cycle.length;
    const idxA = Math.floor(phase);
    const idxB = (idxA + 1) % cycle.length;
    const frac = phase - idxA;
    // Smoothstep interpolation
    const s = frac * frac * (3 - 2 * frac);
    const a = cycle[idxA];
    const b = cycle[idxB];
    base = {
      core: mixRgb(a.core, b.core, s),
      corona: mixRgb(a.corona, b.corona, s),
      halation: mixRgb(a.halation, b.halation, s),
      wake: mixRgb(a.wake, b.wake, s),
    };
  } else {
    base = PRESET_TINTS[preset] ?? PRESET_TINTS.optical;
  }

  // Real-time Doppler chromatic shift from outer measurement ring rotation
  const doppler = Math.max(-1, Math.min(1, outerRingVelocityDeg / 180));
  const dopplerStrength = Math.abs(doppler) * 0.34;
  const dopplerTarget =
    doppler >= 0
      ? { r: 255, g: 168, b: 64 } // Clockwise warm amber-gold redshift
      : { r: 44, g: 224, b: 255 }; // Counterclockwise electric-cyan blueshift

  // Core overdrive warmth boost when the central optical core is active
  const coreBoost = Math.max(0, Math.min(1, coreActiveBlend)) * 0.24;
  const coreWarmth = { r: 255, g: 222, b: 146 };

  return {
    core: mixRgb(mixRgb(base.core, dopplerTarget, dopplerStrength * 0.55), coreWarmth, coreBoost),
    corona: mixRgb(base.corona, dopplerTarget, dopplerStrength),
    halation: mixRgb(base.halation, dopplerTarget, dopplerStrength * 0.85),
    wake: mixRgb(base.wake, dopplerTarget, dopplerStrength * 0.65),
  };
}

/**
 * Resolves CRT phosphor scanline emission colors (wake scanlines, incandescent beam lead,
 * aperture grille triads, and aperture bezel rim). When `customRgb` is provided, steers
 * scanline phosphor emission cleanly to the user's custom RGB channel values.
 */
export function resolveScanlineEmissionTint(
  palette: BloomTintPalette,
  bloomTintMix = 0.55,
  customRgb?: RgbColor | null,
): ScanlineEmissionTint {
  if (customRgb) {
    const clamped: RgbColor = {
      r: Math.max(0, Math.min(255, Math.round(customRgb.r))),
      g: Math.max(0, Math.min(255, Math.round(customRgb.g))),
      b: Math.max(0, Math.min(255, Math.round(customRgb.b))),
    };
    return {
      wake: clamped,
      lead: mixRgb(clamped, { r: 255, g: 255, b: 255 }, 0.42),
      grille: mixRgb(clamped, { r: 255, g: 255, b: 255 }, 0.14),
      rim: mixRgb(clamped, palette.corona, 0.18),
    };
  }

  const wake = mixRgb({ r: 102, g: 228, b: 255 }, palette.wake, bloomTintMix);
  return {
    wake,
    lead: mixRgb({ r: 232, g: 250, b: 255 }, palette.core, bloomTintMix * 0.65),
    grille: wake,
    rim: mixRgb({ r: 140, g: 232, b: 255 }, palette.corona, bloomTintMix * 0.75),
  };
}

/**
 * Real-time per-pixel bloom color tinting shader pass operating on RGBA ImageData.
 * Multiplies and chromatically blends emission luminance with the active real-time tint color
 * while preserving pure transparency on non-emissive dark pixels.
 */
export function applyBloomTintToPixelBuffer(
  src: Uint8ClampedArray,
  dst: Uint8ClampedArray,
  tint: RgbColor,
  tintMix: number,
): void {
  const mix = Math.max(0, Math.min(1, tintMix));
  const invMix = 1 - mix;
  const tr = tint.r / 255;
  const tg = tint.g / 255;
  const tb = tint.b / 255;
  const len = Math.min(src.length, dst.length);

  for (let i = 0; i < len; i += 4) {
    const a = src[i + 3];
    if (a === 0) {
      dst[i] = 0;
      dst[i + 1] = 0;
      dst[i + 2] = 0;
      dst[i + 3] = 0;
      continue;
    }
    const r = src[i];
    const g = src[i + 1];
    const b = src[i + 2];
    // Preserve perceived emission luminance while steering chromatic hue cleanly toward `tint`
    const lum = Math.min(255, r * 0.3 + g * 0.52 + b * 0.18 + 26);
    const tintedR = Math.min(255, lum * tr * 1.18);
    const tintedG = Math.min(255, lum * tg * 1.18);
    const tintedB = Math.min(255, lum * tb * 1.18);

    dst[i] = Math.round(r * invMix + tintedR * mix);
    dst[i + 1] = Math.round(g * invMix + tintedG * mix);
    dst[i + 2] = Math.round(b * invMix + tintedB * mix);
    dst[i + 3] = a;
  }
}

/**
 * Maps user-adjustable [0..1] persistence and scanline-wake controls to physical
 * phosphor charge decay coefficients and electron-beam wake spans.
 */
export function resolvePhosphorDecayParams(
  persistenceNorm = 0.78,
  scanlineWakeNorm = 0.72,
): PhosphorDecayParams {
  const p = Math.max(0, Math.min(1, persistenceNorm));
  const w = Math.max(0, Math.min(1, scanlineWakeNorm));

  const pCurve = Math.pow(p, 0.72);
  return {
    verticalDecay: 0.56 + pCurve * 0.405,
    inPlaceDecay: 0.34 + pCurve * 0.58,
    trailOpacityScale: 0.16 + p * 0.96,
    wakeSpanNorm: 0.08 + w * 0.46,
    wakeIntensityScale: 0.25 + w * 1.15,
  };
}

/**
 * Maps the toggleable CRT phosphor burn-in decay slider [0..1] to physical screen-space
 * etching charge rate, exponential persistence decay factor, overlay opacity, and
 * human-readable retention half-life in seconds.
 */
export function resolveBurnInDecayParams(
  burnInDecayNorm = 0.72,
  enabled = true,
): BurnInDecayParams {
  if (!enabled) {
    return {
      chargeRate: 0,
      decayFactor: 0.72,
      compositeAlpha: 0,
      retentionSeconds: 0,
    };
  }
  const d = Math.max(0, Math.min(1, burnInDecayNorm));
  const curved = Math.pow(d, 0.72);
  // Per-row retention factor at ~31.25 rows/s -> half-life spans ~0.55s up to ~7.4s
  const decayFactor = 0.958 + curved * 0.039;
  const chargeRate = 0.055 + d * 0.095;
  const compositeAlpha = 0.24 + d * 0.38;
  const rowsPerSec = 31.25;
  const retentionSeconds = Math.log(2) / (-Math.log(decayFactor) * rowsPerSec);

  return {
    chargeRate,
    decayFactor,
    compositeAlpha,
    retentionSeconds,
  };
}

/**
 * Computes a deterministic row of normalized spectral magnitudes [0..1]
 * using the selected scientific frequency waveform profile, reactive to core energy,
 * radial shockwaves, inner circuit phase, and outer-ring Doppler velocity.
 */
export function computeSpectralRow(input: SpectralRowInput): Float32Array {
  const cols = Math.max(2, Math.floor(input.cols));
  const out = new Float32Array(cols);
  const t = input.simTime;
  const profile = input.profile ?? 'harmonic-resonance';
  const dopplerShift = Math.max(-0.22, Math.min(0.22, input.outerRingVelocityDeg / 260));
  const ringExcite = Math.min(0.45, Math.abs(input.outerRingVelocityDeg) / 140);
  const pulseExcite = Math.max(0, input.pulseStrength) * 0.55;
  const gain = Math.min(1.42, 0.8 + Math.max(0.2, input.energyIntensity) * 0.28);
  const broadbandBoost = ringExcite * 0.1 + pulseExcite * 0.14 + input.coreActiveBlend * 0.08;

  if (profile === 'quantum-comb') {
    // 7 mode-locked optical frequency comb teeth with gentle envelope breathing & Doppler shift
    const toothCount = 7;
    const shift = dopplerShift * 0.18 + Math.sin(t * 0.65) * 0.012;
    for (let col = 0; col < cols; col++) {
      const f = col / (cols - 1);
      let teeth = 0;
      for (let k = 0; k < toothCount; k++) {
        const center = 0.11 + (k / (toothCount - 1)) * 0.78 + shift;
        const env = 0.62 + 0.38 * Math.sin(t * 1.9 + k * 0.92 + input.circuitAngle);
        const tooth = Math.exp(-Math.pow((f - center) * 44.0, 2)) * env;
        if (tooth > teeth) teeth = tooth;
      }
      const carrierFloor = 0.06 + 0.05 * Math.sin(f * Math.PI);
      const val = (teeth * (0.94 + input.coreActiveBlend * 0.18) + carrierFloor + broadbandBoost * 0.45) * gain;
      out[col] = Math.max(0, Math.min(1, val));
    }
    return out;
  }

  if (profile === 'pulsar-chirp') {
    // Dispersive radio-astronomy pulsar sweep arcs (f^-2 plasma dispersion trajectory)
    const period = 1.65;
    const rawPhase = ((t / period) % 1 + 1) % 1;
    const rawPhase2 = (((t + period * 0.5) / period) % 1 + 1) % 1;
    // Curve sweeps from high frequency (~0.92) down toward low frequency (~0.08)
    const sweepF1 = Math.max(0.06, Math.min(0.94, 0.92 - Math.pow(rawPhase, 0.62) * 0.84 + dopplerShift * 0.3));
    const sweepF2 = Math.max(0.06, Math.min(0.94, 0.92 - Math.pow(rawPhase2, 0.62) * 0.84 + dopplerShift * 0.3));
    const burst = rawPhase < 0.08 ? (1 - rawPhase / 0.08) * 0.45 : 0;

    for (let col = 0; col < cols; col++) {
      const f = col / (cols - 1);
      const arc1 = Math.exp(-Math.pow((f - sweepF1) * 18.0, 2)) * (0.95 - rawPhase * 0.25);
      const arc2 = Math.exp(-Math.pow((f - sweepF2) * 20.0, 2)) * (0.68 - rawPhase2 * 0.22);
      const subPulse = Math.exp(-Math.pow((f - (sweepF1 + 0.08)) * 28.0, 2)) * 0.42;
      const scint = 0.12 * (0.5 + 0.5 * Math.sin(f * 53 + t * 9.5) * Math.cos(f * 23 - t * 4.1));
      out[col] = Math.max(0, Math.min(1, (arc1 + arc2 + subPulse + burst + scint + broadbandBoost) * gain));
    }
    return out;
  }

  if (profile === 'magnetospheric-chorus') {
    // Whistler-mode rising-tone chorus elements split cleanly by the 0.5 f_ce dark gap
    const elemPhaseA = ((t * 1.45) % 1 + 1) % 1;
    const elemPhaseB = (((t * 1.45) + 0.48) % 1 + 1) % 1;
    const lowerF1 = 0.12 + elemPhaseA * 0.28 + dopplerShift * 0.22;
    const lowerF2 = 0.16 + elemPhaseB * 0.24 + dopplerShift * 0.22;
    const upperF1 = 0.58 + elemPhaseA * 0.29 + dopplerShift * 0.22;
    const upperF2 = 0.62 + elemPhaseB * 0.23 + dopplerShift * 0.22;

    for (let col = 0; col < cols; col++) {
      const f = col / (cols - 1);
      // Iconic half-gyrofrequency dark notch centered at f = 0.50
      const gapMask = 1 - 0.94 * Math.exp(-Math.pow((f - 0.5) * 18.5, 2));
      const lowBand =
        Math.exp(-Math.pow((f - lowerF1) * 20.0, 2)) * (0.85 * Math.sin(elemPhaseA * Math.PI)) +
        Math.exp(-Math.pow((f - lowerF2) * 24.0, 2)) * (0.65 * Math.sin(elemPhaseB * Math.PI));
      const highBand =
        Math.exp(-Math.pow((f - upperF1) * 21.0, 2)) * (0.78 * Math.sin(elemPhaseA * Math.PI)) +
        Math.exp(-Math.pow((f - upperF2) * 25.0, 2)) * (0.58 * Math.sin(elemPhaseB * Math.PI));
      const hiss = 0.16 * (0.5 + 0.5 * Math.sin(f * 37 + t * 8.2)) * Math.exp(-Math.pow((f - 0.26) * 5.2, 2));
      const val = ((lowBand + highBand + hiss + broadbandBoost * 0.7) * gapMask) * gain;
      out[col] = Math.max(0, Math.min(1, val));
    }
    return out;
  }

  if (profile === 'gravitational-inspiral') {
    // Relativistic binary chirp inspiral accelerating into merger flash + damped ringdown
    const cycle = 2.4;
    const p = ((t / cycle) % 1 + 1) % 1;
    const inMerger = p >= 0.78 && p < 0.87;
    const inRingdown = p >= 0.87;
    const inspiralU = Math.min(1, p / 0.78);
    // Hyperbolic upward chirp trajectory from 0.12 -> 0.84
    const chirpF = Math.max(
      0.08,
      Math.min(0.92, 0.12 + 0.72 * Math.pow(inspiralU, 2.35) + dopplerShift * 0.25),
    );
    const overtoneF = Math.min(0.95, chirpF * 1.42);
    const ringDecay = inRingdown ? Math.exp(-((p - 0.87) / 0.13) * 3.8) : 1;

    for (let col = 0; col < cols; col++) {
      const f = col / (cols - 1);
      let sig = 0;
      if (inMerger) {
        const flash = Math.sin(((p - 0.78) / 0.09) * Math.PI);
        const mergerPeak = Math.exp(-Math.pow((f - 0.76) * 8.5, 2)) * 1.05;
        sig = mergerPeak + flash * 0.38;
      } else if (inRingdown) {
        const ringTone = Math.exp(-Math.pow((f - 0.68) * 16.0, 2)) * 0.9 * ringDecay;
        sig = ringTone;
      } else {
        const primary = Math.exp(-Math.pow((f - chirpF) * 19.0, 2)) * (0.48 + inspiralU * 0.52);
        const harmonic = Math.exp(-Math.pow((f - overtoneF) * 24.0, 2)) * (0.22 + inspiralU * 0.34);
        sig = primary + harmonic;
      }
      const strainFloor = 0.08 * (0.5 + 0.5 * Math.sin(f * 47 - t * 5.6));
      out[col] = Math.max(0, Math.min(1, (sig + strainFloor + broadbandBoost * 0.65) * gain));
    }
    return out;
  }

  if (profile === 'soliton-lattice') {
    // Braided nonlinear optical waveguide solitons weaving symmetrically with constructive nodes
    const s1 = 0.5 + 0.32 * Math.sin(t * 2.15) + dopplerShift * 0.3;
    const s2 = 0.5 - 0.32 * Math.sin(t * 2.15) + dopplerShift * 0.3;
    const s3 = 0.5 + 0.22 * Math.cos(t * 3.25 + input.circuitAngle);
    const s4 = 0.5 - 0.22 * Math.cos(t * 3.25 + input.circuitAngle);

    for (let col = 0; col < cols; col++) {
      const f = col / (cols - 1);
      const w1 = Math.exp(-Math.pow((f - s1) * 17.5, 2)) * 0.66;
      const w2 = Math.exp(-Math.pow((f - s2) * 17.5, 2)) * 0.66;
      const w3 = Math.exp(-Math.pow((f - s3) * 22.0, 2)) * 0.48;
      const w4 = Math.exp(-Math.pow((f - s4) * 22.0, 2)) * 0.48;
      // Constructive interference spike wherever filaments cross
      const sum = w1 + w2 + w3 + w4;
      const nodeBoost = sum > 0.82 ? (sum - 0.82) * 0.75 : 0;
      out[col] = Math.max(0, Math.min(1, (sum + nodeBoost + broadbandBoost * 0.55) * gain));
    }
    return out;
  }

  // Default: 'harmonic-resonance'
  const c1 = Math.max(0.12, Math.min(0.88, 0.28 + 0.14 * Math.sin(t * 1.15) + dopplerShift * 0.45));
  const c2 = Math.max(0.14, Math.min(0.9, 0.65 + 0.13 * Math.cos(t * 0.88 + 0.7) + dopplerShift * 0.32));
  const c3 = 0.48 + 0.24 * Math.sin(t * 2.3 + input.circuitAngle);

  for (let col = 0; col < cols; col++) {
    const f = col / (cols - 1);
    const ridge1 =
      Math.exp(-Math.pow((f - c1) * 9.5, 2)) * (0.68 + input.coreActiveBlend * 0.25);
    const ridge2 =
      Math.exp(-Math.pow((f - c2) * 11.0, 2)) * (0.62 + ringExcite * 0.5);
    const ridge3 = Math.exp(-Math.pow((f - c3) * 18.0, 2)) * (0.38 + pulseExcite);
    const noise =
      0.16 * (0.5 + 0.5 * Math.sin(f * 41.0 + t * 6.8) * Math.cos(f * 17.0 - t * 3.9));

    out[col] = Math.max(0, Math.min(1, (ridge1 + ridge2 + ridge3 + noise + broadbandBoost) * gain));
  }
  return out;
}

/**
 * Pure phosphor scanline persistence integrator.
 */
export function stepPersistenceField(
  persistenceField: Float32Array,
  freshRow: Float32Array,
  cols: number,
  rows: number,
  verticalDecay = 0.93,
  inPlaceDecay = 0.85,
): void {
  const total = cols * rows;
  if (persistenceField.length < total || freshRow.length < cols) return;

  for (let row = rows - 1; row >= 1; row--) {
    const rowOffset = row * cols;
    const prevRowOffset = (row - 1) * cols;
    for (let col = 0; col < cols; col++) {
      const shiftedTrail = persistenceField[prevRowOffset + col] * verticalDecay;
      const inPlaceGhost = persistenceField[rowOffset + col] * inPlaceDecay;
      const merged = Math.max(shiftedTrail, inPlaceGhost * 0.88 + shiftedTrail * 0.16);
      persistenceField[rowOffset + col] = merged > 0.012 ? Math.min(1, merged) : 0;
    }
  }

  for (let col = 0; col < cols; col++) {
    const incoming = Math.max(0, Math.min(1, freshRow[col]));
    const prevTop = persistenceField[col] * inPlaceDecay;
    persistenceField[col] = Math.min(1, Math.max(incoming, prevTop));
  }
}

/**
 * Pure screen-fixed (non-scrolling) CRT phosphor burn-in persistence integrator.
 * High-energy spectral traces repeatedly striking the same phosphor coordinates accumulate
 * asymptotic fatigue charge, then decay slowly in place along an exponential afterglow curve.
 */
export function stepBurnInField(
  burnInField: Float32Array,
  instantaneousField: Float32Array,
  persistenceField: Float32Array,
  cols: number,
  rows: number,
  enabled: boolean,
  chargeRate = 0.12,
  decayFactor = 0.986,
): void {
  const total = cols * rows;
  if (
    burnInField.length < total ||
    instantaneousField.length < total ||
    persistenceField.length < total
  ) {
    return;
  }

  const safeDecay = Math.max(0.4, Math.min(0.9985, decayFactor));
  const safeCharge = Math.max(0, Math.min(0.45, chargeRate));

  if (!enabled) {
    // Fast clean degauss fade-out when burn-in is toggled off
    for (let i = 0; i < total; i++) {
      const next = burnInField[i] * 0.78;
      burnInField[i] = next > 0.008 ? next : 0;
    }
    return;
  }

  const threshold = 0.34;
  const invSpan = 1 / (1 - threshold);

  for (let i = 0; i < total; i++) {
    const decayed = burnInField[i] * safeDecay;
    const hit = Math.max(instantaneousField[i], persistenceField[i] * 0.88);
    let next = decayed;
    if (hit > threshold) {
      const excess = Math.min(1, (hit - threshold) * invSpan);
      const charge = excess * excess * safeCharge * (1 - decayed * 0.62);
      next = Math.min(1, decayed + charge);
    }
    burnInField[i] = next > 0.008 ? next : 0;
  }
}

/**
 * Maps screen-fixed CRT phosphor burn-in intensity [0..1] into an oxidized phosphor
 * afterimage RGBA value, harmonized with the active real-time bloom color tint.
 */
export function computeBurnInRGBA(
  burnVal: number,
  tint: RgbColor = { r: 102, g: 228, b: 255 },
  tintMix = 0.55,
): [number, number, number, number] {
  const v = Math.max(0, Math.min(1, burnVal));
  if (v <= 0.045) {
    return [0, 0, 0, 0];
  }
  const norm = (v - 0.045) / 0.955;
  const alpha = Math.round(Math.min(232, Math.pow(norm, 0.92) * 214));

  // Aged phosphor fatigue gradient: cool teal-amber shadow -> warm oxidized champagne scar
  let baseR: number;
  let baseG: number;
  let baseB: number;
  if (norm < 0.55) {
    const t = norm / 0.55;
    baseR = 92 + t * (198 - 92);
    baseG = 148 + t * (192 - 148);
    baseB = 152 + t * (124 - 152);
  } else {
    const t = (norm - 0.55) / 0.45;
    baseR = 198 + t * (252 - 198);
    baseG = 192 + t * (206 - 192);
    baseB = 124 + t * (112 - 124);
  }

  const mix = Math.max(0, Math.min(1, tintMix)) * 0.48;
  const r = Math.round(baseR * (1 - mix) + tint.r * mix);
  const g = Math.round(baseG * (1 - mix) + tint.g * mix);
  const b = Math.round(baseB * (1 - mix) + tint.b * mix);
  return [
    Math.max(0, Math.min(255, r)),
    Math.max(0, Math.min(255, g)),
    Math.max(0, Math.min(255, b)),
    alpha,
  ];
}

export function spectralColorRGBA(val: number): [number, number, number, number] {
  const v = Math.max(0, Math.min(1, val));
  if (v < 0.14) {
    return [7, 13, 19, Math.round(v * 520)];
  }
  if (v < 0.42) {
    const t = (v - 0.14) / 0.28;
    return [
      Math.round(16 + t * (54 - 16)),
      Math.round(36 + t * (212 - 36)),
      Math.round(48 + t * (255 - 48)),
      Math.round(95 + t * 115),
    ];
  }
  if (v < 0.72) {
    const t = (v - 0.42) / 0.3;
    return [
      Math.round(54 + t * (224 - 54)),
      Math.round(212 + t * (196 - 212)),
      Math.round(255 + t * (142 - 255)),
      Math.round(210 + t * 35),
    ];
  }
  const t = (v - 0.72) / 0.28;
  return [
    Math.round(224 + t * (255 - 224)),
    Math.round(196 + t * (234 - 196)),
    Math.round(142 + t * (174 - 142)),
    Math.round(245 + t * 10),
  ];
}

export function computePersistenceTrailRGBA(
  trailVal: number,
  threshold = 0.18,
): [number, number, number, number] {
  const v = Math.max(0, Math.min(1, trailVal));
  if (v <= threshold) {
    return [0, 0, 0, 0];
  }
  const norm = (v - threshold) / (1 - threshold);
  const alpha = Math.round(Math.min(238, Math.pow(norm, 1.25) * 218));

  if (norm < 0.62) {
    const t = norm / 0.62;
    return [
      Math.round(30 + t * (96 - 30)),
      Math.round(164 + t * (234 - 164)),
      Math.round(214 + t * (255 - 214)),
      alpha,
    ];
  }
  const t = (norm - 0.62) / 0.38;
  return [
    Math.round(182 + t * (255 - 182)),
    Math.round(214 + t * (210 - 214)),
    Math.round(202 + t * (138 - 202)),
    alpha,
  ];
}

export function computeBloomThresholdRGBA(
  val: number,
  threshold = 0.28,
): [number, number, number, number] {
  const v = Math.max(0, Math.min(1, val));
  if (v <= threshold) {
    return [0, 0, 0, 0];
  }
  const excess = (v - threshold) / (1 - threshold);
  const bloomStrength = excess * excess * 0.62 + excess * 0.38;

  if (v < 0.64) {
    const t = (v - threshold) / (0.64 - threshold);
    return [
      Math.round(14 + t * (68 - 14)),
      Math.round(188 + t * (232 - 188)),
      255,
      Math.round(Math.min(255, bloomStrength * 245)),
    ];
  }
  const t = (v - 0.64) / 0.36;
  return [
    Math.round(235 + t * (255 - 235)),
    Math.round(176 + t * (206 - 176)),
    Math.round(62 + t * (108 - 62)),
    Math.round(Math.min(255, bloomStrength * 255)),
  ];
}

export function computeScanlineWakeIntensity(
  scanlineNormY: number,
  retracePosNorm: number,
  wakeSpanNorm = 0.34,
): number {
  const y = ((scanlineNormY % 1) + 1) % 1;
  const beam = ((retracePosNorm % 1) + 1) % 1;
  const behindDist = (beam - y + 1) % 1;
  if (behindDist > wakeSpanNorm) return 0;
  const u = behindDist / Math.max(0.001, wakeSpanNorm);
  return Math.exp(-u * 3.1) * (1 - u * 0.22);
}

export function computeCrtTelemetry(
  simTime: number,
  bloomIntensity: number,
  energyIntensity: number,
  coreActiveBlend: number,
  waterfallGlowBoost = 1.35,
): CrtTelemetryState {
  const rawPhase = (simTime * 0.34) % 1;
  const retracePosNorm = rawPhase < 0 ? rawPhase + 1 : rawPhase;

  const phosphorFlicker =
    1.0 +
    0.022 * Math.sin(simTime * 37.0) +
    0.013 * Math.cos(simTime * 61.3 + 0.9);

  const clampedBloom = Math.max(0, Math.min(1.4, bloomIntensity));
  const clampedBoost = Math.max(0.25, Math.min(2.4, waterfallGlowBoost));
  const energyScale = Math.max(0.55, Math.min(1.5, energyIntensity));

  const bloomGain = Math.min(
    2.2,
    (0.38 + clampedBloom * 1.32) *
      clampedBoost *
      (0.86 + energyScale * 0.22 + coreActiveBlend * 0.24),
  );

  const chromaticOffsetPx = 0.5 + 0.42 * Math.min(1.2, coreActiveBlend + clampedBloom * 0.4);

  return {
    retracePosNorm,
    phosphorFlicker,
    bloomGain,
    chromaticOffsetPx,
  };
}

/**
 * Pure deterministic analog CRT horizontal-sync scanline jitter & 2:1 interlace flicker model.
 * Scales displacements proportionally to canvas width so both the compact bottom HUD bay and
 * the magnified inspector CRT exhibit authentic, subtle retro-futuristic analog shimmer.
 */
export function computeAnalogCrtArtifacts(
  simTime: number,
  width: number,
  scanlinePitchPx: number,
  retracePosNorm: number,
  coreActiveBlend = 0,
  outerRingVelocityDeg = 0,
  scanlineWakeNorm = 0.72,
): AnalogCrtJitterState {
  const safeT = Number.isFinite(simTime) ? simTime : 0;
  const widthScale = Math.max(0.32, Math.min(1.35, Math.max(16, width) / 180));
  const pitch = Math.max(1.2, scanlinePitchPx);
  const ringStress = Math.min(1, Math.abs(outerRingVelocityDeg) / 220);
  const coreStress = Math.max(0, Math.min(1, coreActiveBlend));
  const wakeWeight = 0.55 + Math.max(0, Math.min(1, scanlineWakeNorm)) * 0.45;
  const stress = Math.min(1.4, (0.28 + coreStress * 0.48 + ringStress * 0.42) * wakeWeight);

  // 2:1 Interlace field parity alternates at ~29.97 Hz (authentic NTSC/scientific CRT field cadence)
  const fieldTick = Math.floor(Math.abs(safeT) * 29.97);
  const interlaceField: 0 | 1 = (fieldTick & 1) === 0 ? 0 : 1;
  const fieldSign = interlaceField === 0 ? -1 : 1;

  // Gentle micro-flicker depth (keeps typography & spectral ridges crystal clear)
  const flickerWave = 0.5 + 0.5 * Math.sin(safeT * 52.3 + fieldSign * 1.15);
  const interlaceDimAlpha = Math.min(0.145, 0.068 + flickerWave * 0.036 + stress * 0.022);
  const interlaceBoostAlpha = Math.min(0.088, 0.032 + flickerWave * 0.022 + stress * 0.018);

  // Half-pitch microscopic vertical field offset
  const verticalInterlaceShiftPx = fieldSign * Math.min(0.36, pitch * 0.145);

  // Subtle full-frame analog horizontal sync drift (mains hum + oscillator micro-jitter)
  const hSyncOsc =
    Math.sin(safeT * 43.7) * 0.48 +
    Math.cos(safeT * 97.3 + 0.6) * 0.34 +
    Math.sin(safeT * 173.1 + fieldSign * 0.9) * 0.18;
  const hSyncGlobalOffsetPx = hSyncOsc * (0.34 + stress * 0.28) * widthScale;

  // Slow rolling analog 60Hz-beat hum bar drifting smoothly down the tube
  const humPhase = (safeT * 0.19) % 1;
  const humBarPosNorm = humPhase < 0 ? humPhase + 1 : humPhase;
  const humBarAlpha = Math.min(0.072, 0.032 + stress * 0.024);

  // Localized horizontal-sync micro-jitter band tracking near the retrace head with periodic bursts
  const jitterCenterRaw = (retracePosNorm + 0.045 * Math.sin(safeT * 3.7)) % 1;
  const jitterBandCenterNorm = jitterCenterRaw < 0 ? jitterCenterRaw + 1 : jitterCenterRaw;
  const jitterBandHeightNorm = 0.055 + 0.03 * (0.5 + 0.5 * Math.sin(safeT * 6.4));
  const burstGate = Math.pow(0.5 + 0.5 * Math.sin(safeT * 11.3 + Math.cos(safeT * 4.1)), 2.2);
  const jitterDir = Math.sin(safeT * 83.0 + fieldSign * 1.4);
  const jitterBandOffsetPx =
    jitterDir * (0.42 + burstGate * 0.92 + stress * 0.55) * widthScale;

  return {
    interlaceField,
    interlaceDimAlpha,
    interlaceBoostAlpha,
    verticalInterlaceShiftPx,
    hSyncGlobalOffsetPx,
    humBarPosNorm,
    humBarAlpha,
    jitterBandCenterNorm,
    jitterBandHeightNorm,
    jitterBandOffsetPx,
  };
}

/**
 * Deterministic per-scanline horizontal micro-jitter in canvas px for individual CRT phosphor lines.
 */
export function computePerScanlineJitterPx(
  rowIndex: number,
  simTime: number,
  width: number,
  interlaceField: 0 | 1,
  stress = 0,
): number {
  const widthScale = Math.max(0.3, Math.min(1.25, Math.max(16, width) / 180));
  const fieldBias = (rowIndex & 1) === interlaceField ? 1 : -0.65;
  const hash =
    Math.sin(rowIndex * 12.9898 + simTime * 47.3) * 0.6 +
    Math.cos(rowIndex * 7.131 + simTime * 89.1 + interlaceField * 2.1) * 0.4;
  const amp = (0.34 + Math.max(0, Math.min(1.2, stress)) * 0.42) * widthScale;
  return Math.max(-1.35, Math.min(1.35, hash * fieldBias * amp));
}

export function computeMultiPassEmissionAlphas(
  crt: CrtTelemetryState,
  opacity: number,
  persistenceNorm = 0.78,
): MultiPassEmissionAlphas {
  const g = crt.bloomGain * opacity * crt.phosphorFlicker;
  const decay = resolvePhosphorDecayParams(persistenceNorm, 0.72);
  return {
    persistenceTrailAlpha: Math.min(0.76, (0.32 + crt.bloomGain * 0.18) * decay.trailOpacityScale * opacity),
    tightCoreAlpha: Math.min(0.74, 0.46 * g),
    hotCoreOverdriveAlpha: Math.min(0.46, 0.26 * g),
    midCoronaAlpha: Math.min(0.56, 0.36 * g),
    wideHalationAlpha: Math.min(0.46, 0.28 * g),
    exteriorSpillAlpha: Math.min(0.36, 0.22 * g),
  };
}

/**
 * Offscreen multi-buffer pipeline managing:
 * - Raw spectral spectrogram (`baseCanvas`)
 * - Adjustable temporal phosphor persistence trail layer (`trailCanvas`)
 * - Selective bright-pass emission source (`brightCanvas`) & real-time tinted emission pyramid
 *   (`tintedBrightCanvas`, `tightCanvas`, `midCanvas`, `wideCanvas`)
 */
export class WaterfallBufferPipeline {
  readonly cols: number;
  readonly rows: number;
  readonly baseCanvas: HTMLCanvasElement;
  readonly trailCanvas: HTMLCanvasElement;
  readonly burnInCanvas: HTMLCanvasElement;
  readonly brightCanvas: HTMLCanvasElement;
  readonly tintedBrightCanvas: HTMLCanvasElement;
  readonly tightCanvas: HTMLCanvasElement;
  readonly midCanvas: HTMLCanvasElement;
  readonly wideCanvas: HTMLCanvasElement;

  private readonly baseCtx: CanvasRenderingContext2D | null;
  private readonly trailCtx: CanvasRenderingContext2D | null;
  private readonly burnInCtx: CanvasRenderingContext2D | null;
  private readonly brightCtx: CanvasRenderingContext2D | null;
  private readonly tintedBrightCtx: CanvasRenderingContext2D | null;
  private readonly tightCtx: CanvasRenderingContext2D | null;
  private readonly midCtx: CanvasRenderingContext2D | null;
  private readonly wideCtx: CanvasRenderingContext2D | null;

  private readonly baseImg: ImageData | null;
  private readonly trailImg: ImageData | null;
  private readonly burnInImg: ImageData | null;
  private readonly brightImg: ImageData | null;
  private readonly tintedBrightImg: ImageData | null;
  private readonly instantField: Float32Array;
  private readonly persistenceField: Float32Array;
  private readonly burnInField: Float32Array;
  private lastTintSig = '';
  private lastBurnInSig = '';

  constructor(cols: number, rows: number) {
    this.cols = cols;
    this.rows = rows;
    this.instantField = new Float32Array(cols * rows);
    this.persistenceField = new Float32Array(cols * rows);
    this.burnInField = new Float32Array(cols * rows);

    this.baseCanvas = this.createCanvas(cols, rows);
    this.trailCanvas = this.createCanvas(cols, rows);
    this.burnInCanvas = this.createCanvas(cols, rows);
    this.brightCanvas = this.createCanvas(cols, rows);
    this.tintedBrightCanvas = this.createCanvas(cols, rows);
    this.tightCanvas = this.createCanvas(Math.max(14, Math.round(cols * 0.52)), Math.max(8, Math.round(rows * 0.52)));
    this.midCanvas = this.createCanvas(Math.max(8, Math.round(cols * 0.28)), Math.max(6, Math.round(rows * 0.28)));
    this.wideCanvas = this.createCanvas(Math.max(6, Math.round(cols * 0.14)), Math.max(4, Math.round(rows * 0.14)));

    this.baseCtx = this.baseCanvas.getContext('2d');
    this.trailCtx = this.trailCanvas.getContext('2d');
    this.burnInCtx = this.burnInCanvas.getContext('2d');
    this.brightCtx = this.brightCanvas.getContext('2d');
    this.tintedBrightCtx = this.tintedBrightCanvas.getContext('2d');
    this.tightCtx = this.tightCanvas.getContext('2d');
    this.midCtx = this.midCanvas.getContext('2d');
    this.wideCtx = this.wideCanvas.getContext('2d');

    this.baseImg = this.baseCtx ? this.baseCtx.createImageData(cols, rows) : null;
    this.trailImg = this.trailCtx ? this.trailCtx.createImageData(cols, rows) : null;
    this.burnInImg = this.burnInCtx ? this.burnInCtx.createImageData(cols, rows) : null;
    this.brightImg = this.brightCtx ? this.brightCtx.createImageData(cols, rows) : null;
    this.tintedBrightImg = this.tintedBrightCtx ? this.tintedBrightCtx.createImageData(cols, rows) : null;
  }

  private createCanvas(w: number, h: number): HTMLCanvasElement {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    return c;
  }

  /**
   * Seeds full history & phosphor persistence trails so frame 1 or profile switches are immediately rich.
   * When `preserveBurnIn` is true (e.g. during live waveform profile switches), existing screen-fixed
   * phosphor burn-in stays etched on the CRT glass and decays naturally behind the new profile.
   */
  seed(
    baseTime: number,
    outerRingVelocityDeg = 0,
    coreActiveBlend = 0,
    energyIntensity = 1.0,
    persistence = 0.78,
    profile: WaterfallWaveformProfileId = 'harmonic-resonance',
    burnInEnabled = true,
    burnInDecay = 0.72,
    preserveBurnIn = false,
  ): void {
    this.instantField.fill(0);
    this.persistenceField.fill(0);
    if (!preserveBurnIn) {
      this.burnInField.fill(0);
    }
    for (let step = this.rows - 1; step >= 0; step--) {
      const sampleT = baseTime - step * 0.048;
      this.pushRow(
        {
          cols: this.cols,
          simTime: sampleT,
          outerRingVelocityDeg,
          circuitAngle: sampleT * 0.35,
          coreActiveBlend,
          pulseStrength: 0,
          energyIntensity,
          persistence,
          profile,
          burnInEnabled,
          burnInDecay,
        },
        step === 0,
      );
    }
  }

  /** Pushes one fresh spectral row, updates scanline persistence trails & base emission mask. */
  pushRow(input: SpectralRowInput, uploadToCanvases = true): void {
    const baseImg = this.baseImg;
    const trailImg = this.trailImg;
    const brightImg = this.brightImg;
    if (!baseImg || !trailImg || !brightImg) return;

    const rowBytes = this.cols * 4;
    const baseData = baseImg.data;
    const trailData = trailImg.data;
    const brightData = brightImg.data;

    baseData.copyWithin(rowBytes, 0, baseData.length - rowBytes);
    this.instantField.copyWithin(this.cols, 0, this.instantField.length - this.cols);

    const bins = computeSpectralRow(input);
    const decay = resolvePhosphorDecayParams(input.persistence ?? 0.78, 0.72);
    stepPersistenceField(
      this.persistenceField,
      bins,
      this.cols,
      this.rows,
      decay.verticalDecay,
      decay.inPlaceDecay,
    );

    for (let col = 0; col < this.cols; col++) {
      const mag = bins[col];
      this.instantField[col] = mag;
      const idx = col * 4;
      const [r, g, b, a] = spectralColorRGBA(mag);
      baseData[idx] = r;
      baseData[idx + 1] = g;
      baseData[idx + 2] = b;
      baseData[idx + 3] = a;
    }

    const burnInEnabled = input.burnInEnabled ?? true;
    const burnParams = resolveBurnInDecayParams(input.burnInDecay ?? 0.72, burnInEnabled);
    stepBurnInField(
      this.burnInField,
      this.instantField,
      this.persistenceField,
      this.cols,
      this.rows,
      burnInEnabled,
      burnParams.chargeRate,
      burnParams.decayFactor,
    );

    if (!uploadToCanvases) return;

    const total = this.cols * this.rows;
    for (let i = 0; i < total; i++) {
      const pVal = this.persistenceField[i];
      const idx = i * 4;

      const [tr, tg, tb, ta] = computePersistenceTrailRGBA(pVal);
      trailData[idx] = tr;
      trailData[idx + 1] = tg;
      trailData[idx + 2] = tb;
      trailData[idx + 3] = ta;

      const baseAlphaNorm = baseData[idx + 3] / 255;
      const instantPeak =
        baseAlphaNorm * ((baseData[idx] * 0.34 + baseData[idx + 1] * 0.42 + baseData[idx + 2] * 0.24) / 255);
      const burnBoost = burnInEnabled ? this.burnInField[i] * 0.36 : 0;
      const emissionDriver = Math.min(1, Math.max(instantPeak * 1.18, pVal * 0.96, burnBoost));

      const [br, bg, bb, ba] = computeBloomThresholdRGBA(emissionDriver);
      brightData[idx] = br;
      brightData[idx + 1] = bg;
      brightData[idx + 2] = bb;
      brightData[idx + 3] = ba;
    }

    this.baseCtx?.putImageData(baseImg, 0, 0);
    this.trailCtx?.putImageData(trailImg, 0, 0);
    this.brightCtx?.putImageData(brightImg, 0, 0);
    // Force immediate emission pyramid & burn-in texture refresh on next render
    this.lastTintSig = '';
    this.lastBurnInSig = '';
  }

  /**
   * Renders the screen-fixed CRT phosphor burn-in afterimage field into `burnInCanvas`
   * harmonized with the active real-time bloom color tint.
   */
  updateBurnInOverlay(palette: BloomTintPalette, tintMix: number, enabled: boolean): void {
    const burnInImg = this.burnInImg;
    if (!burnInImg || !this.burnInCtx) return;

    const sig = `${enabled ? 1 : 0}|${palette.corona.r},${palette.corona.g},${palette.corona.b}|${Math.round(tintMix * 100)}`;
    if (sig === this.lastBurnInSig) return;
    this.lastBurnInSig = sig;

    const data = burnInImg.data;
    if (!enabled) {
      data.fill(0);
      this.burnInCtx.putImageData(burnInImg, 0, 0);
      return;
    }

    const total = this.cols * this.rows;
    for (let i = 0; i < total; i++) {
      const idx = i * 4;
      const [r, g, b, a] = computeBurnInRGBA(this.burnInField[i], palette.corona, tintMix);
      data[idx] = r;
      data[idx + 1] = g;
      data[idx + 2] = b;
      data[idx + 3] = a;
    }
    this.burnInCtx.putImageData(burnInImg, 0, 0);
  }

  /**
   * Real-time multi-pass bloom color tinting shader pass:
   * Runs per-pixel chromatic tinting on the emission mask and cascades distinct tier tints
   * (Core -> Corona -> Wide Halation) through the 3-tier optical glow pyramid at 60 FPS.
   */
  updateTintedEmissionPyramid(palette: BloomTintPalette, tintMix: number): void {
    const brightImg = this.brightImg;
    const tintedImg = this.tintedBrightImg;
    if (!brightImg || !tintedImg || !this.tintedBrightCtx) return;

    const sig = `${palette.core.r},${palette.core.g},${palette.core.b}|${palette.corona.r},${palette.corona.g},${palette.corona.b}|${palette.halation.r},${palette.halation.g},${palette.halation.b}|${Math.round(tintMix * 100)}`;
    if (sig === this.lastTintSig) return;
    this.lastTintSig = sig;

    // Stage 1: Real-time pixel shader pass tinting high-energy core emission
    applyBloomTintToPixelBuffer(brightImg.data, tintedImg.data, palette.core, tintMix * 0.85);
    this.tintedBrightCtx.putImageData(tintedImg, 0, 0);

    // Stage 2: Tight emission core downsample
    if (this.tightCtx) {
      this.tightCtx.imageSmoothingEnabled = true;
      this.tightCtx.globalCompositeOperation = 'source-over';
      this.tightCtx.clearRect(0, 0, this.tightCanvas.width, this.tightCanvas.height);
      this.tightCtx.drawImage(this.tintedBrightCanvas, 0, 0, this.tightCanvas.width, this.tightCanvas.height);
    }

    // Stage 3: Mid-radius radiant corona with real-time chromatic tint overlay (`source-atop`)
    if (this.midCtx) {
      this.midCtx.imageSmoothingEnabled = true;
      this.midCtx.globalCompositeOperation = 'source-over';
      this.midCtx.clearRect(0, 0, this.midCanvas.width, this.midCanvas.height);
      this.midCtx.drawImage(this.tightCanvas, 0, 0, this.midCanvas.width, this.midCanvas.height);
      if (tintMix > 0.01) {
        this.midCtx.globalCompositeOperation = 'source-atop';
        this.midCtx.fillStyle = `rgba(${palette.corona.r}, ${palette.corona.g}, ${palette.corona.b}, ${(tintMix * 0.72).toFixed(3)})`;
        this.midCtx.fillRect(0, 0, this.midCanvas.width, this.midCanvas.height);
        this.midCtx.globalCompositeOperation = 'source-over';
      }
    }

    // Stage 4: Wide volumetric halation & exterior spill tinted with atmospheric halation color
    if (this.wideCtx) {
      this.wideCtx.imageSmoothingEnabled = true;
      this.wideCtx.globalCompositeOperation = 'source-over';
      this.wideCtx.clearRect(0, 0, this.wideCanvas.width, this.wideCanvas.height);
      this.wideCtx.drawImage(this.midCanvas, 0, 0, this.wideCanvas.width, this.wideCanvas.height);
      if (tintMix > 0.01) {
        this.wideCtx.globalCompositeOperation = 'source-atop';
        this.wideCtx.fillStyle = `rgba(${palette.halation.r}, ${palette.halation.g}, ${palette.halation.b}, ${(tintMix * 0.8).toFixed(3)})`;
        this.wideCtx.fillRect(0, 0, this.wideCanvas.width, this.wideCanvas.height);
        this.wideCtx.globalCompositeOperation = 'source-over';
      }
    }
  }
}

function traceRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  const radius = Math.max(0, Math.min(r, w * 0.5, h * 0.5));
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

/**
 * Renders a spectral frequency waterfall pipeline with real-time bloom color tinting,
 * 4-stage multi-pass phosphor glow emission, adjustable scanline persistence trails,
 * and tinted CRT electron-beam refresh wake.
 */
export function renderWaterfallWithCrtPostFx(
  ctx: CanvasRenderingContext2D,
  pipeline: WaterfallBufferPipeline,
  options: WaterfallCrtRenderOptions,
): void {
  const {
    x,
    y,
    width,
    height,
    simTime,
    bloomIntensity,
    energyIntensity,
    coreActiveBlend,
    outerRingVelocityDeg = 0,
    waterfallGlowBoost = 1.35,
    waterfallPersistence = 0.78,
    waterfallScanlineWake = 0.72,
    waterfallBurnInEnabled = true,
    waterfallBurnInDecay = 0.72,
    bloomTintPreset = 'optical',
    bloomTintMix = 0.55,
    customScanlineRgb = null,
    scanlinePitchPx,
    opacity = 0.94,
    showGraticule = true,
    cornerRadius = 2.2,
  } = options;

  const crt = computeCrtTelemetry(
    simTime,
    bloomIntensity,
    energyIntensity,
    coreActiveBlend,
    waterfallGlowBoost,
  );
  const decay = resolvePhosphorDecayParams(waterfallPersistence, waterfallScanlineWake);
  const burnIn = resolveBurnInDecayParams(waterfallBurnInDecay, waterfallBurnInEnabled);
  const alphas = computeMultiPassEmissionAlphas(crt, opacity, waterfallPersistence);
  const palette = resolveRealtimeBloomTint(
    bloomTintPreset,
    simTime,
    outerRingVelocityDeg,
    coreActiveBlend,
  );
  const scanTint = resolveScanlineEmissionTint(palette, bloomTintMix, customScanlineRgb);
  const hasCustomScanlineRgb = Boolean(customScanlineRgb);
  const analog = computeAnalogCrtArtifacts(
    simTime,
    width,
    scanlinePitchPx,
    crt.retracePosNorm,
    coreActiveBlend,
    outerRingVelocityDeg,
    waterfallScanlineWake,
  );
  const analogStress = Math.min(
    1.2,
    coreActiveBlend * 0.65 + Math.min(1, Math.abs(outerRingVelocityDeg) / 220) * 0.55,
  );

  // Execute real-time chromatic tinting shader & screen-fixed CRT burn-in overlay refresh
  pipeline.updateTintedEmissionPyramid(palette, bloomTintMix);
  pipeline.updateBurnInOverlay(palette, bloomTintMix, waterfallBurnInEnabled);

  ctx.save();

  // Pass 0: Localized tinted exterior phosphor bloom aura hugging the recessed CRT glass bezel
  if (alphas.exteriorSpillAlpha > 0.015) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.imageSmoothingEnabled = true;

    ctx.globalAlpha = alphas.exteriorSpillAlpha * 0.85;
    const nearX = Math.max(2.6, width * 0.045);
    const nearY = Math.max(2.2, height * 0.085);
    ctx.drawImage(
      pipeline.midCanvas,
      x - nearX,
      y - nearY,
      width + nearX * 2,
      height + nearY * 2,
    );

    ctx.globalAlpha = alphas.exteriorSpillAlpha;
    const spillX = Math.max(4.5, width * 0.08);
    const spillY = Math.max(3.6, height * 0.145);
    ctx.drawImage(
      pipeline.wideCanvas,
      x - spillX,
      y - spillY,
      width + spillX * 2,
      height + spillY * 2,
    );
    ctx.restore();
  }

  // Clip internal CRT substrate, burn-in ghosts, persistence trails, multi-pass emission & scanlines
  traceRoundedRect(ctx, x, y, width, height, cornerRadius);
  ctx.clip();

  // Pass 1: Deep phosphor CRT tube substrate
  ctx.globalAlpha = opacity;
  ctx.fillStyle = 'rgba(3, 9, 16, 0.88)';
  ctx.fillRect(x, y, width, height);

  // Pass 1.5: Screen-Fixed CRT Phosphor Burn-In Persistence Trail Ghost Layer (substrate etch)
  if (waterfallBurnInEnabled && burnIn.compositeAlpha > 0.015) {
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    ctx.imageSmoothingEnabled = true;
    ctx.globalAlpha = Math.min(0.62, burnIn.compositeAlpha * opacity * 0.88);
    ctx.drawImage(pipeline.burnInCanvas, x, y, width, height);
    ctx.restore();
  }

  // Pass 2: Temporal Scanline Persistence Trail Layer (with subtle analog H-sync micro-drift)
  if (alphas.persistenceTrailAlpha > 0.02) {
    ctx.save();
    ctx.globalAlpha = alphas.persistenceTrailAlpha;
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(
      pipeline.trailCanvas,
      x + analog.hSyncGlobalOffsetPx * 0.55,
      y + analog.verticalInterlaceShiftPx * 0.5,
      width,
      height,
    );
    if (waterfallPersistence > 0.35) {
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = alphas.persistenceTrailAlpha * 0.42 * waterfallPersistence;
      ctx.drawImage(
        pipeline.trailCanvas,
        x + analog.hSyncGlobalOffsetPx * 0.55,
        y + analog.verticalInterlaceShiftPx * 0.5,
        width,
        height,
      );
    }
    ctx.restore();
  }

  // Pass 3: Sharp Instantaneous Base Spectrogram + Localized Analog H-Sync Scanline Jitter Slices
  ctx.save();
  ctx.globalAlpha = opacity * 0.96;
  ctx.imageSmoothingEnabled = true;
  ctx.drawImage(
    pipeline.baseCanvas,
    x + analog.hSyncGlobalOffsetPx,
    y + analog.verticalInterlaceShiftPx,
    width,
    height,
  );

  // Subtle horizontal-sync deflection micro-jitter slice riding near the electron-beam retrace head
  if (Math.abs(analog.jitterBandOffsetPx) > 0.14 && height >= 14) {
    const srcW = pipeline.baseCanvas.width;
    const srcH = pipeline.baseCanvas.height;
    const bandTopNorm = Math.max(0, analog.jitterBandCenterNorm - analog.jitterBandHeightNorm * 0.5);
    const bandHNorm = Math.min(1 - bandTopNorm, analog.jitterBandHeightNorm);
    if (bandHNorm > 0.01) {
      const sySrc = bandTopNorm * srcH;
      const shSrc = Math.max(1, bandHNorm * srcH);
      const dy = y + bandTopNorm * height;
      const dh = Math.max(1, bandHNorm * height);
      ctx.globalAlpha = opacity * 0.88;
      ctx.drawImage(
        pipeline.baseCanvas,
        0,
        sySrc,
        srcW,
        shSrc,
        x + analog.hSyncGlobalOffsetPx + analog.jitterBandOffsetPx,
        dy,
        width,
        dh,
      );

      // Secondary hair-thin counter-phase H-sync micro-ripple near the rolling mains-hum bar
      const humTopNorm = Math.max(0, Math.min(0.95, analog.humBarPosNorm));
      const humSliceHNorm = 0.032;
      ctx.globalAlpha = opacity * 0.62;
      ctx.drawImage(
        pipeline.baseCanvas,
        0,
        humTopNorm * srcH,
        srcW,
        Math.max(1, humSliceHNorm * srcH),
        x - analog.jitterBandOffsetPx * 0.55,
        y + humTopNorm * height,
        width,
        Math.max(1, humSliceHNorm * height),
      );
    }
  }
  ctx.restore();

  // Pass 3.5: Subtle Phosphor Coating Burn-In Afterglow Shimmer (keeps etched ghosts readable over live sweep)
  if (waterfallBurnInEnabled && burnIn.compositeAlpha > 0.015) {
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    ctx.imageSmoothingEnabled = true;
    ctx.globalAlpha = Math.min(0.38, burnIn.compositeAlpha * opacity * 0.56 * crt.phosphorFlicker);
    ctx.drawImage(pipeline.burnInCanvas, x, y, width, height);
    ctx.restore();
  }

  // Pass 4: Subtle CRT Phosphor Gun Chromatic Convergence Fringe
  if (alphas.tightCoreAlpha > 0.02) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.imageSmoothingEnabled = true;
    ctx.globalAlpha = Math.min(0.28, alphas.tightCoreAlpha * 0.38);
    ctx.drawImage(
      pipeline.tightCanvas,
      x - crt.chromaticOffsetPx + analog.hSyncGlobalOffsetPx * 0.6,
      y + analog.verticalInterlaceShiftPx,
      width,
      height,
    );
    ctx.globalAlpha = Math.min(0.22, alphas.tightCoreAlpha * 0.28);
    ctx.drawImage(
      pipeline.tightCanvas,
      x + crt.chromaticOffsetPx + analog.hSyncGlobalOffsetPx * 0.6,
      y - analog.verticalInterlaceShiftPx,
      width,
      height,
    );
    ctx.restore();
  }

  // Pass 5: 4-Stage Color-Tinted Multi-Pass Glow Emission Pyramid
  if (crt.bloomGain > 0.02) {
    ctx.save();
    ctx.imageSmoothingEnabled = true;

    // Stage 5a: Tight crisp tinted phosphor emission core ('screen' preserves hue depth)
    ctx.globalCompositeOperation = 'screen';
    ctx.globalAlpha = alphas.tightCoreAlpha;
    ctx.drawImage(pipeline.tightCanvas, x, y, width, height);

    // Stage 5b: Hot specular peak bloom overdrive pass (tinted emission mask)
    ctx.globalCompositeOperation = 'screen';
    ctx.globalAlpha = alphas.hotCoreOverdriveAlpha;
    ctx.drawImage(pipeline.tintedBrightCanvas, x, y, width, height);

    // Stage 5c: Mid-radius radiant chromatic corona
    ctx.globalCompositeOperation = 'lighter';
    const midPadX = Math.max(1.2, width * 0.022);
    const midPadY = Math.max(1.2, height * 0.045);
    ctx.globalAlpha = alphas.midCoronaAlpha * 0.85;
    ctx.drawImage(
      pipeline.midCanvas,
      x - midPadX,
      y - midPadY,
      width + midPadX * 2,
      height + midPadY * 2,
    );

    // Stage 5d: Wide volumetric CRT internal phosphor halation
    const widePadX = Math.max(2.6, width * 0.048);
    const widePadY = Math.max(2.4, height * 0.088);
    ctx.globalAlpha = alphas.wideHalationAlpha;
    ctx.drawImage(
      pipeline.wideCanvas,
      x - widePadX,
      y - widePadY,
      width + widePadX * 2,
      height + widePadY * 2,
    );
    ctx.restore();
  }

  // Pass 6: Per-Scanline Electron-Beam Persistence Wake, Analog Scanline Jitter & 2:1 Interlace Flicker
  const pitch = Math.max(1.4, scanlinePitchPx);
  const darkBandH = Math.max(0.55, pitch * 0.42);
  const brightBandH = Math.max(0.55, pitch - darkBandH);
  const wakeTint = scanTint.wake;
  const leadTint = scanTint.lead;
  const grilleTint = scanTint.grille;

  if (waterfallScanlineWake > 0.01) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    let rowIdx = 0;
    for (let sy = y + analog.verticalInterlaceShiftPx; sy < y + height; sy += pitch) {
      const normY = (sy - y) / Math.max(1, height);
      const wake = computeScanlineWakeIntensity(normY, crt.retracePosNorm, decay.wakeSpanNorm);
      if (wake > 0.025) {
        const isActiveField = (rowIdx & 1) === analog.interlaceField;
        const fieldGain = isActiveField ? 1.08 : 0.82;
        const rowJitterX = computePerScanlineJitterPx(
          rowIdx,
          simTime,
          width,
          analog.interlaceField,
          analogStress,
        );
        const wakeAlpha =
          wake *
          (0.22 + coreActiveBlend * 0.08 + (hasCustomScanlineRgb ? 0.08 : 0)) *
          decay.wakeIntensityScale *
          opacity *
          crt.phosphorFlicker *
          fieldGain;
        ctx.fillStyle =
          wake > 0.7
            ? `rgba(${leadTint.r}, ${leadTint.g}, ${leadTint.b}, ${Math.min(0.48, wakeAlpha * 1.18).toFixed(3)})`
            : `rgba(${wakeTint.r}, ${wakeTint.g}, ${wakeTint.b}, ${Math.min(0.38, wakeAlpha).toFixed(3)})`;
        ctx.fillRect(x + rowJitterX, sy, width, brightBandH);
      }
      rowIdx++;
    }
    ctx.restore();
  }

  // 2:1 Interlace Field Parity Flicker & Custom RGB Phosphor Scanline Emission Tint
  ctx.save();
  let fieldRow = 0;
  for (let sy = y + analog.verticalInterlaceShiftPx; sy < y + height; sy += pitch) {
    const isActiveField = (fieldRow & 1) === analog.interlaceField;
    if (!isActiveField) {
      ctx.globalCompositeOperation = 'source-over';
      ctx.fillStyle = `rgba(2, 6, 12, ${(analog.interlaceDimAlpha * opacity).toFixed(3)})`;
      ctx.fillRect(x, sy, width, brightBandH);
      if (hasCustomScanlineRgb) {
        ctx.globalCompositeOperation = 'screen';
        ctx.fillStyle = `rgba(${wakeTint.r}, ${wakeTint.g}, ${wakeTint.b}, ${(0.12 * opacity * crt.phosphorFlicker).toFixed(3)})`;
        ctx.fillRect(x, sy, width, Math.max(0.55, brightBandH * 0.85));
      }
    } else {
      const jitterX = computePerScanlineJitterPx(
        fieldRow,
        simTime,
        width,
        analog.interlaceField,
        analogStress,
      );
      if (hasCustomScanlineRgb) {
        ctx.globalCompositeOperation = 'screen';
        ctx.fillStyle = `rgba(${wakeTint.r}, ${wakeTint.g}, ${wakeTint.b}, ${(0.22 * opacity * crt.phosphorFlicker).toFixed(3)})`;
        ctx.fillRect(x + jitterX, sy, width, brightBandH);
      }
      ctx.globalCompositeOperation = 'lighter';
      const boostGain = hasCustomScanlineRgb ? 1.85 : 1.0;
      ctx.fillStyle = `rgba(${wakeTint.r}, ${wakeTint.g}, ${wakeTint.b}, ${(Math.min(0.24, analog.interlaceBoostAlpha * boostGain) * opacity * crt.phosphorFlicker).toFixed(3)})`;
      ctx.fillRect(x + jitterX, sy, width, Math.max(0.5, brightBandH * 0.78));
    }
    fieldRow++;
  }
  ctx.restore();

  // Crisp dark horizontal inter-scanline gaps (shifting subtly with 2:1 interlace field parity)
  ctx.fillStyle = `rgba(2, 6, 11, ${(0.38 * opacity).toFixed(3)})`;
  for (let sy = y + brightBandH + analog.verticalInterlaceShiftPx; sy < y + height; sy += pitch) {
    ctx.fillRect(x, sy, width, darkBandH);
  }

  // Subtle rolling analog 60Hz-beat mains-hum luminance bar
  if (analog.humBarAlpha > 0.005) {
    ctx.save();
    const humY = y + analog.humBarPosNorm * height;
    const humSpan = Math.max(5, height * 0.18);
    const humGrad = ctx.createLinearGradient(0, humY - humSpan * 0.5, 0, humY + humSpan * 0.5);
    humGrad.addColorStop(0, 'rgba(0, 0, 0, 0)');
    humGrad.addColorStop(0.35, `rgba(2, 6, 12, ${(analog.humBarAlpha * opacity * 0.85).toFixed(3)})`);
    humGrad.addColorStop(
      0.55,
      `rgba(${wakeTint.r}, ${wakeTint.g}, ${wakeTint.b}, ${(analog.humBarAlpha * opacity * (hasCustomScanlineRgb ? 1.15 : 0.72)).toFixed(3)})`,
    );
    humGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = humGrad;
    ctx.fillRect(x, humY - humSpan * 0.5, width, humSpan);
    ctx.restore();
  }

  // Luminous tinted top incoming spectral edge phosphor flash hairline
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const topFlashH = Math.max(3, height * 0.12);
  const topFlash = ctx.createLinearGradient(0, y, 0, y + topFlashH);
  topFlash.addColorStop(
    0,
    `rgba(${leadTint.r}, ${leadTint.g}, ${leadTint.b}, ${(Math.min(0.4, 0.22 * Math.max(0.7, waterfallGlowBoost * 0.78)) * opacity * crt.phosphorFlicker).toFixed(3)})`,
  );
  topFlash.addColorStop(1, `rgba(${wakeTint.r}, ${wakeTint.g}, ${wakeTint.b}, 0)`);
  ctx.fillStyle = topFlash;
  ctx.fillRect(x, y, width, topFlashH);
  ctx.restore();

  // Ultra-subtle vertical phosphor aperture grille triad micro-lines
  const grilleStep = Math.max(2.4, pitch * 1.6);
  ctx.fillStyle = `rgba(${grilleTint.r}, ${grilleTint.g}, ${grilleTint.b}, ${((hasCustomScanlineRgb ? 0.072 : 0.048) * opacity).toFixed(3)})`;
  for (let gx = x + grilleStep; gx < x + width; gx += grilleStep) {
    ctx.fillRect(gx, y, 0.55, height);
  }

  // Pass 7: Calibrated scientific frequency division graticule
  if (showGraticule) {
    ctx.strokeStyle = `rgba(216, 189, 134, ${(0.22 * opacity).toFixed(3)})`;
    ctx.lineWidth = 0.55;
    ctx.beginPath();
    const vDivs = 4;
    for (let i = 1; i < vDivs; i++) {
      const gx = x + (width * i) / vDivs;
      ctx.moveTo(gx, y);
      ctx.lineTo(gx, y + height);
    }
    const hMid = y + height * 0.5;
    ctx.moveTo(x, hMid);
    ctx.lineTo(x + width, hMid);
    ctx.stroke();
  }

  // Pass 8: Recessed curved CRT glass edge vignette
  const vigTop = ctx.createLinearGradient(0, y, 0, y + height);
  vigTop.addColorStop(0, `rgba(2, 5, 9, ${(0.4 * opacity).toFixed(3)})`);
  vigTop.addColorStop(0.16, 'rgba(2, 5, 9, 0)');
  vigTop.addColorStop(0.84, 'rgba(2, 5, 9, 0)');
  vigTop.addColorStop(1, `rgba(2, 5, 9, ${(0.46 * opacity).toFixed(3)})`);
  ctx.fillStyle = vigTop;
  ctx.fillRect(x, y, width, height);

  const vigSide = ctx.createLinearGradient(x, 0, x + width, 0);
  vigSide.addColorStop(0, `rgba(2, 5, 9, ${(0.36 * opacity).toFixed(3)})`);
  vigSide.addColorStop(0.12, 'rgba(2, 5, 9, 0)');
  vigSide.addColorStop(0.88, 'rgba(2, 5, 9, 0)');
  vigSide.addColorStop(1, `rgba(2, 5, 9, ${(0.36 * opacity).toFixed(3)})`);
  ctx.fillStyle = vigSide;
  ctx.fillRect(x, y, width, height);

  // Subtle upper-left curved glass specular reflection
  const glassSheen = ctx.createLinearGradient(x, y, x + width * 0.65, y + height * 0.72);
  glassSheen.addColorStop(0, `rgba(220, 246, 255, ${(0.12 * opacity).toFixed(3)})`);
  glassSheen.addColorStop(0.32, `rgba(${wakeTint.r}, ${wakeTint.g}, ${wakeTint.b}, ${((hasCustomScanlineRgb ? 0.06 : 0.035) * opacity).toFixed(3)})`);
  glassSheen.addColorStop(0.55, `rgba(${wakeTint.r}, ${wakeTint.g}, ${wakeTint.b}, 0)`);
  ctx.fillStyle = glassSheen;
  ctx.fillRect(x, y, width, height);

  ctx.restore();

  // Pass 9: Real-time tinted metallic CRT aperture hairline bezel
  if (showGraticule) {
    ctx.save();
    traceRoundedRect(ctx, x - 0.35, y - 0.35, width + 0.7, height + 0.7, cornerRadius + 0.3);
    const rimTint = scanTint.rim;
    const rimAlpha = Math.min(0.72, (0.34 + crt.bloomGain * 0.14 + (hasCustomScanlineRgb ? 0.08 : 0)) * opacity);
    ctx.strokeStyle = `rgba(${rimTint.r}, ${rimTint.g}, ${rimTint.b}, ${rimAlpha.toFixed(3)})`;
    ctx.lineWidth = 0.8;
    ctx.stroke();
    ctx.restore();
  }
}
