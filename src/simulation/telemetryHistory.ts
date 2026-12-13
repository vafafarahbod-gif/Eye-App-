import { clamp } from './kinematics';

export interface TelemetryInputs {
  energyIntensity: number; // 0.3 .. 2.0
  particleDensity: number; // 0.25 .. 1.5
  coreActiveBlend: number; // 0 .. 1
  quantumBlend: number; // 0 .. 1
  outerRingVelocityDeg: number; // deg/s
  activeParticleCount: number;
}

export interface TelemetrySample {
  index: number;
  timeSec: number;
  timeLabel: string;
  coreTempK: number;
  particleDensityPct: number;
  activeParticles: number;
}

export interface TelemetrySummary {
  latestTempK: number;
  peakTempK: number;
  avgTempK: number;
  latestDensityPct: number;
  peakDensityPct: number;
  avgDensityPct: number;
  activeParticles: number;
  sampleCount: number;
}

export const TELEMETRY_MAX_SAMPLES = 60;
export const TELEMETRY_SAMPLE_INTERVAL_SEC = 0.5;

export function formatTelemetryTime(sec: number): string {
  const safe = Math.max(0, Math.floor(Number.isFinite(sec) ? sec : 0));
  const mins = Math.floor(safe / 60);
  const rem = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}

/**
 * Computes a deterministic, physically grounded telemetry sample for optical core
 * temperature (Kelvin) and effective particle density (%).
 */
export function computeTelemetrySample(
  index: number,
  timeSec: number,
  inputs: TelemetryInputs,
): TelemetrySample {
  const t = Number.isFinite(timeSec) ? Math.max(0, timeSec) : 0;
  const energy = clamp(inputs.energyIntensity, 0.3, 2.0);
  const densitySetting = clamp(inputs.particleDensity, 0.25, 1.5);
  const coreBlend = clamp(inputs.coreActiveBlend, 0, 1);
  const quantumBlend = clamp(inputs.quantumBlend, 0, 1);
  const ringVel = clamp(Math.abs(inputs.outerRingVelocityDeg) / 240, 0, 1);

  // Cryo-optical chamber baseline (~340K) scaled by energy load, surge activation, quantum flux & ring eddy heat
  const thermalWave =
    Math.sin(t * 0.62) * 14.5 +
    Math.cos(t * 1.48 + 0.7) * 6.8 +
    Math.sin(t * 2.95) * (3.2 + quantumBlend * 11.5);

  const rawTempK =
    265 +
    energy * 118 +
    coreBlend * 215 +
    quantumBlend * 92 +
    ringVel * 38 +
    thermalWave;

  const coreTempK = Number(clamp(rawTempK, 260, 1180).toFixed(1));

  // Effective particle flux density (%) tracks particleDensity slider + surge + quantum standing-wave modulation
  const fluxRipple =
    Math.sin(t * 0.94 + 1.1) * 3.8 +
    Math.cos(t * 2.15) * (1.9 + quantumBlend * 6.4);

  const rawDensityPct =
    densitySetting * 100 +
    coreBlend * 14.5 +
    quantumBlend * 9.0 +
    ringVel * 4.5 +
    fluxRipple;

  const particleDensityPct = Number(clamp(rawDensityPct, 15, 185).toFixed(1));

  const baseParticles =
    Number.isFinite(inputs.activeParticleCount) && inputs.activeParticleCount > 0
      ? inputs.activeParticleCount
      : Math.round(32000 * densitySetting);

  return {
    index,
    timeSec: Number(t.toFixed(2)),
    timeLabel: formatTelemetryTime(t),
    coreTempK,
    particleDensityPct,
    activeParticles: Math.max(0, Math.round(baseParticles)),
  };
}

/**
 * Generates an initial rolling telemetry history so the historical Recharts graph
 * renders a rich baseline immediately upon opening the hidden control dock.
 */
export function seedInitialTelemetryHistory(
  count: number,
  inputs: TelemetryInputs,
  intervalSec = TELEMETRY_SAMPLE_INTERVAL_SEC,
): TelemetrySample[] {
  const n = clamp(Math.floor(count), 1, TELEMETRY_MAX_SAMPLES);
  const out: TelemetrySample[] = [];
  for (let i = 0; i < n; i++) {
    const t = i * intervalSec;
    out.push(computeTelemetrySample(i, t, inputs));
  }
  return out;
}

/**
 * Appends a sample to an immutable bounded telemetry buffer.
 */
export function appendTelemetrySample(
  history: readonly TelemetrySample[],
  sample: TelemetrySample,
  maxSamples = TELEMETRY_MAX_SAMPLES,
): TelemetrySample[] {
  const limit = Math.max(2, Math.floor(maxSamples));
  if (history.length < limit) {
    return [...history, sample];
  }
  return [...history.slice(history.length - limit + 1), sample];
}

/**
 * Computes aggregate readout metrics (latest, peak, average) for the telemetry header strip.
 */
export function computeTelemetrySummary(history: readonly TelemetrySample[]): TelemetrySummary {
  if (history.length === 0) {
    return {
      latestTempK: 380,
      peakTempK: 380,
      avgTempK: 380,
      latestDensityPct: 100,
      peakDensityPct: 100,
      avgDensityPct: 100,
      activeParticles: 32000,
      sampleCount: 0,
    };
  }

  let sumTemp = 0;
  let peakTemp = -Infinity;
  let sumDensity = 0;
  let peakDensity = -Infinity;

  for (const s of history) {
    sumTemp += s.coreTempK;
    if (s.coreTempK > peakTemp) peakTemp = s.coreTempK;
    sumDensity += s.particleDensityPct;
    if (s.particleDensityPct > peakDensity) peakDensity = s.particleDensityPct;
  }

  const latest = history[history.length - 1];
  return {
    latestTempK: latest.coreTempK,
    peakTempK: Number(peakTemp.toFixed(1)),
    avgTempK: Number((sumTemp / history.length).toFixed(1)),
    latestDensityPct: latest.particleDensityPct,
    peakDensityPct: Number(peakDensity.toFixed(1)),
    avgDensityPct: Number((sumDensity / history.length).toFixed(1)),
    activeParticles: latest.activeParticles,
    sampleCount: history.length,
  };
}
