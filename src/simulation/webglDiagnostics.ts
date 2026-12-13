import { clamp } from './kinematics';

export interface ParticleBufferStats {
  activeParticles: number;
  maxParticles: number;
  utilizationPct: number;
  attributeCount: number;
  floatsPerParticle: number;
  bytesPerParticle: number;
  activeBytes: number;
  allocatedBytes: number;
}

export interface WebGLRenderDiagnostics {
  fps: number;
  instantFps: number;
  frameTimeMs: number;
  avgFrameMs: number;
  p95FrameMs: number;
  minFps: number;
  maxFps: number;
  frameSamplesMs: number[];
  drawCalls: number;
  triangles: number;
  pointsRendered: number;
  geometries: number;
  textures: number;
  shaderPrograms: number;
  webglVersion: 'WebGL2' | 'WebGL1';
  isSoftwareGl: boolean;
  bloomActive: boolean;
  bufferWidth: number;
  bufferHeight: number;
  pixelRatio: number;
  particleBuffer: ParticleBufferStats;
}

export interface FrameRateTrackerState {
  capacity: number;
  samplesMs: number[];
  smoothedFrameMs: number;
  initialized: boolean;
}

export interface FrameRateSummary {
  fps: number;
  instantFps: number;
  frameTimeMs: number;
  avgFrameMs: number;
  p95FrameMs: number;
  minFps: number;
  maxFps: number;
}

export type FpsHealthTier = 'optimal' | 'moderate' | 'throttled';

/**
 * Computes exact GPU vertex buffer allocation & active draw-range footprint
 * for the optical core particle BufferGeometry.
 */
export function computeParticleBufferStats(
  activeParticles: number,
  maxParticles: number,
  attributeItemSizes: readonly number[],
  bytesPerElement = 4,
): ParticleBufferStats {
  const safeMax = Math.max(1, Math.round(maxParticles));
  const safeActive = clamp(Math.round(activeParticles), 0, safeMax);
  const floatsPerParticle = attributeItemSizes.reduce(
    (sum, size) => sum + Math.max(0, Math.round(size)),
    0,
  );
  const safeBytesPerEl = Math.max(1, Math.round(bytesPerElement));
  const bytesPerParticle = floatsPerParticle * safeBytesPerEl;
  const allocatedBytes = safeMax * bytesPerParticle;
  const activeBytes = safeActive * bytesPerParticle;
  const utilizationPct = Number(((safeActive / safeMax) * 100).toFixed(1));

  return {
    activeParticles: safeActive,
    maxParticles: safeMax,
    utilizationPct,
    attributeCount: attributeItemSizes.length,
    floatsPerParticle,
    bytesPerParticle,
    activeBytes,
    allocatedBytes,
  };
}

export function createFrameRateTracker(capacity = 48): FrameRateTrackerState {
  return {
    capacity: Math.max(8, Math.round(capacity)),
    samplesMs: [],
    smoothedFrameMs: 16.67,
    initialized: false,
  };
}

/**
 * Records a wall-clock inter-frame delta (ms) into a bounded rolling tracker
 * with exponential moving average smoothing for stable real-time FPS readouts.
 */
export function pushFrameTimeSample(
  state: FrameRateTrackerState,
  rawFrameMs: number,
): FrameRateTrackerState {
  const safeMs = clamp(Number.isFinite(rawFrameMs) ? rawFrameMs : 16.67, 1.0, 1000.0);
  const smoothed = state.initialized
    ? state.smoothedFrameMs + (safeMs - state.smoothedFrameMs) * 0.18
    : safeMs;

  const nextSamples =
    state.samplesMs.length >= state.capacity
      ? [...state.samplesMs.slice(state.samplesMs.length - state.capacity + 1), safeMs]
      : [...state.samplesMs, safeMs];

  return {
    capacity: state.capacity,
    samplesMs: nextSamples,
    smoothedFrameMs: smoothed,
    initialized: true,
  };
}

export function summarizeFrameRate(state: FrameRateTrackerState): FrameRateSummary {
  if (!state.initialized || state.samplesMs.length === 0) {
    return {
      fps: 0,
      instantFps: 0,
      frameTimeMs: 0,
      avgFrameMs: 0,
      p95FrameMs: 0,
      minFps: 0,
      maxFps: 0,
    };
  }

  const samples = state.samplesMs;
  const lastMs = samples[samples.length - 1];
  let sum = 0;
  let minMs = Infinity;
  let maxMs = -Infinity;
  for (let i = 0; i < samples.length; i++) {
    const v = samples[i];
    sum += v;
    if (v < minMs) minMs = v;
    if (v > maxMs) maxMs = v;
  }
  const avgFrameMs = sum / samples.length;

  const sorted = [...samples].sort((a, b) => a - b);
  const p95Idx = Math.min(sorted.length - 1, Math.floor(sorted.length * 0.95));
  const p95FrameMs = sorted[p95Idx];

  const fps = 1000 / Math.max(1, state.smoothedFrameMs);
  const instantFps = 1000 / Math.max(1, lastMs);
  const minFps = 1000 / Math.max(1, maxMs);
  const maxFps = 1000 / Math.max(1, minMs);

  return {
    fps: Number(fps.toFixed(1)),
    instantFps: Number(instantFps.toFixed(1)),
    frameTimeMs: Number(state.smoothedFrameMs.toFixed(1)),
    avgFrameMs: Number(avgFrameMs.toFixed(1)),
    p95FrameMs: Number(p95FrameMs.toFixed(1)),
    minFps: Number(minFps.toFixed(1)),
    maxFps: Number(maxFps.toFixed(1)),
  };
}

export function formatByteSize(bytes: number): string {
  const safe = Math.max(0, Number.isFinite(bytes) ? bytes : 0);
  if (safe >= 1024 * 1024) {
    return `${(safe / (1024 * 1024)).toFixed(2)} MB`;
  }
  if (safe >= 1024) {
    return `${(safe / 1024).toFixed(1)} KB`;
  }
  return `${Math.round(safe)} B`;
}

export function formatIntegerCount(value: number): string {
  const safe = Math.max(0, Math.round(Number.isFinite(value) ? value : 0));
  return safe.toLocaleString('en-US');
}

export function classifyFpsHealth(fps: number, isSoftwareGl: boolean): FpsHealthTier {
  if (isSoftwareGl) {
    if (fps >= 8) return 'optimal';
    if (fps >= 4) return 'moderate';
    return 'throttled';
  }
  if (fps >= 50) return 'optimal';
  if (fps >= 28) return 'moderate';
  return 'throttled';
}

export function createInitialWebGLDiagnostics(
  activeParticles: number,
  maxParticles: number,
  isSoftwareGl: boolean,
): WebGLRenderDiagnostics {
  return {
    fps: 0,
    instantFps: 0,
    frameTimeMs: 0,
    avgFrameMs: 0,
    p95FrameMs: 0,
    minFps: 0,
    maxFps: 0,
    frameSamplesMs: [],
    drawCalls: 0,
    triangles: 0,
    pointsRendered: 0,
    geometries: 0,
    textures: 0,
    shaderPrograms: 0,
    webglVersion: 'WebGL2',
    isSoftwareGl,
    bloomActive: false,
    bufferWidth: 0,
    bufferHeight: 0,
    pixelRatio: 1,
    particleBuffer: computeParticleBufferStats(
      activeParticles,
      maxParticles,
      [3, 1, 2, 2, 1, 1, 2],
      4,
    ),
  };
}
