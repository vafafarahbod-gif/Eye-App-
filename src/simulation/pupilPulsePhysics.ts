export const MAX_SHOCKWAVE_SLOTS = 4;

export const MIN_PULSE_FREQUENCY_HZ = 0.2;
export const MAX_PULSE_FREQUENCY_HZ = 2.4;
export const MIN_RIPPLE_SPEED = 0.4;
export const MAX_RIPPLE_SPEED = 2.0;
export const MIN_RIPPLE_SMOOTHNESS = 0.5;
export const MAX_RIPPLE_SMOOTHNESS = 2.0;
export const MIN_RIPPLE_DECAY = 0.35;
export const MAX_RIPPLE_DECAY = 3.2;
export const MIN_HARMONIC_RATIO = 1.0;
export const MAX_HARMONIC_RATIO = 5.0;
export const MIN_HARMONIC_DEPTH = 0.0;
export const MAX_HARMONIC_DEPTH = 1.0;
export const MIN_UPPER_HARMONIC_DECAY = 0.4;
export const MAX_UPPER_HARMONIC_DECAY = 4.0;
export const MIN_RESONANCE_DAMPING = 0.05;
export const MAX_RESONANCE_DAMPING = 1.0;

export interface PupilPulseConfig {
  /** Periodic pupil pulse emission & breathing frequency in Hz (0.2 .. 2.4) */
  frequencyHz: number;
  /** Radial shockwave propagation speed multiplier (0.4 .. 2.0) */
  waveSpeed: number;
  /** Spatial Gaussian width / softness multiplier of the wavefront (0.5 .. 2.0) */
  rippleSmoothness: number;
  /** Fundamental shockwave exponential decay rate as it travels radially outward (0.35 .. 3.2) */
  rippleDecay: number;
  /** Frequency harmonic overtone multiple relative to fundamental pulse (1.0 .. 5.0) */
  harmonicRatio: number;
  /** Harmonic overtone modulation depth for trailing ripples and pupil breathing (0.0 .. 1.0) */
  harmonicDepth: number;
  /** Independent decay envelope rate for upper-harmonic overtones (0.40 .. 4.00) */
  upperHarmonicDecay: number;
  /** Second-order resonance damping coefficient zeta: 0.05 underdamped resonant .. 1.00 critically damped */
  resonanceDamping: number;
  /** Whether diagnostic active mode emits rhythmic periodic pupil shockwaves */
  autoPulseEnabled: boolean;
}

export const DEFAULT_PUPIL_PULSE_CONFIG: PupilPulseConfig = {
  frequencyHz: 0.65,
  waveSpeed: 1.0,
  rippleSmoothness: 1.15,
  rippleDecay: 1.15,
  harmonicRatio: 2.0,
  harmonicDepth: 0.45,
  upperHarmonicDecay: 1.65,
  resonanceDamping: 0.35,
  autoPulseEnabled: true,
};

export interface PupilPulsePreset {
  id: string;
  label: string;
  shortLabel: string;
  frequencyHz: number;
  waveSpeed: number;
  rippleSmoothness: number;
  rippleDecay: number;
  harmonicRatio: number;
  harmonicDepth: number;
  upperHarmonicDecay: number;
  resonanceDamping: number;
}

export const PUPIL_PULSE_PRESETS: PupilPulsePreset[] = [
  {
    id: 'slow',
    label: 'Slow 0.35 Hz',
    shortLabel: 'Slow',
    frequencyHz: 0.35,
    waveSpeed: 0.75,
    rippleSmoothness: 1.45,
    rippleDecay: 0.75,
    harmonicRatio: 1.5,
    harmonicDepth: 0.35,
    upperHarmonicDecay: 1.1,
    resonanceDamping: 0.45,
  },
  {
    id: 'calm',
    label: 'Calm 0.65 Hz',
    shortLabel: 'Calm',
    frequencyHz: 0.65,
    waveSpeed: 1.0,
    rippleSmoothness: 1.15,
    rippleDecay: 1.15,
    harmonicRatio: 2.0,
    harmonicDepth: 0.45,
    upperHarmonicDecay: 1.65,
    resonanceDamping: 0.35,
  },
  {
    id: 'clinical',
    label: 'Clinical 1.20 Hz',
    shortLabel: 'Clinical',
    frequencyHz: 1.2,
    waveSpeed: 1.25,
    rippleSmoothness: 1.0,
    rippleDecay: 1.55,
    harmonicRatio: 3.0,
    harmonicDepth: 0.6,
    upperHarmonicDecay: 1.35,
    resonanceDamping: 0.25,
  },
  {
    id: 'rapid',
    label: 'Rapid 2.00 Hz',
    shortLabel: 'Rapid',
    frequencyHz: 2.0,
    waveSpeed: 1.65,
    rippleSmoothness: 0.85,
    rippleDecay: 2.2,
    harmonicRatio: 4.0,
    harmonicDepth: 0.75,
    upperHarmonicDecay: 0.95,
    resonanceDamping: 0.18,
  },
];

export interface ShockwaveSlotState {
  active: boolean;
  ageSec: number;
  durationSec: number;
  initialAmplitude: number;
  startRadius: number;
  endRadius: number;
  smoothness: number;
  decay: number;
  resonanceDamping: number;
}

export interface EvaluatedShockwave {
  radius: number;
  strength: number;
  width: number;
  progress: number;
}

export interface PupilPulseSimulationState {
  slots: ShockwaveSlotState[];
  autoPhaseCycles: number;
  breathingPhaseRad: number;
}

export function clampPupilPulseConfig(config: Partial<PupilPulseConfig>): PupilPulseConfig {
  const freq = Number.isFinite(config.frequencyHz)
    ? Math.max(MIN_PULSE_FREQUENCY_HZ, Math.min(MAX_PULSE_FREQUENCY_HZ, config.frequencyHz!))
    : DEFAULT_PUPIL_PULSE_CONFIG.frequencyHz;
  const speed = Number.isFinite(config.waveSpeed)
    ? Math.max(MIN_RIPPLE_SPEED, Math.min(MAX_RIPPLE_SPEED, config.waveSpeed!))
    : DEFAULT_PUPIL_PULSE_CONFIG.waveSpeed;
  const smooth = Number.isFinite(config.rippleSmoothness)
    ? Math.max(MIN_RIPPLE_SMOOTHNESS, Math.min(MAX_RIPPLE_SMOOTHNESS, config.rippleSmoothness!))
    : DEFAULT_PUPIL_PULSE_CONFIG.rippleSmoothness;
  const decay = Number.isFinite(config.rippleDecay)
    ? Math.max(MIN_RIPPLE_DECAY, Math.min(MAX_RIPPLE_DECAY, config.rippleDecay!))
    : DEFAULT_PUPIL_PULSE_CONFIG.rippleDecay;
  const harmonicRatio = Number.isFinite(config.harmonicRatio)
    ? Math.max(MIN_HARMONIC_RATIO, Math.min(MAX_HARMONIC_RATIO, config.harmonicRatio!))
    : DEFAULT_PUPIL_PULSE_CONFIG.harmonicRatio;
  const harmonicDepth = Number.isFinite(config.harmonicDepth)
    ? Math.max(MIN_HARMONIC_DEPTH, Math.min(MAX_HARMONIC_DEPTH, config.harmonicDepth!))
    : DEFAULT_PUPIL_PULSE_CONFIG.harmonicDepth;
  const upperHarmonicDecay = Number.isFinite(config.upperHarmonicDecay)
    ? Math.max(
        MIN_UPPER_HARMONIC_DECAY,
        Math.min(MAX_UPPER_HARMONIC_DECAY, config.upperHarmonicDecay!),
      )
    : DEFAULT_PUPIL_PULSE_CONFIG.upperHarmonicDecay;
  const resonanceDamping = Number.isFinite(config.resonanceDamping)
    ? Math.max(MIN_RESONANCE_DAMPING, Math.min(MAX_RESONANCE_DAMPING, config.resonanceDamping!))
    : DEFAULT_PUPIL_PULSE_CONFIG.resonanceDamping;

  return {
    frequencyHz: Number(freq.toFixed(2)),
    waveSpeed: Number(speed.toFixed(2)),
    rippleSmoothness: Number(smooth.toFixed(2)),
    rippleDecay: Number(decay.toFixed(2)),
    harmonicRatio: Number(harmonicRatio.toFixed(2)),
    harmonicDepth: Number(harmonicDepth.toFixed(2)),
    upperHarmonicDecay: Number(upperHarmonicDecay.toFixed(2)),
    resonanceDamping: Number(resonanceDamping.toFixed(2)),
    autoPulseEnabled:
      typeof config.autoPulseEnabled === 'boolean'
        ? config.autoPulseEnabled
        : DEFAULT_PUPIL_PULSE_CONFIG.autoPulseEnabled,
  };
}

export function createInitialPupilPulseState(): PupilPulseSimulationState {
  const slots: ShockwaveSlotState[] = [];
  for (let i = 0; i < MAX_SHOCKWAVE_SLOTS; i++) {
    slots.push({
      active: false,
      ageSec: 0,
      durationSec: 1.8,
      initialAmplitude: 0,
      startRadius: 0.056,
      endRadius: 0.34,
      smoothness: DEFAULT_PUPIL_PULSE_CONFIG.rippleSmoothness,
      decay: DEFAULT_PUPIL_PULSE_CONFIG.rippleDecay,
      resonanceDamping: DEFAULT_PUPIL_PULSE_CONFIG.resonanceDamping,
    });
  }
  return {
    slots,
    autoPhaseCycles: 0.85, // Emit a gentle welcome ripple shortly after mount when active
    breathingPhaseRad: 0,
  };
}

/** Smooth cubic ease-out: quick natural exit from pupil margin, silky deceleration toward limbus */
export function easeOutCubic(t: number): number {
  const u = Math.max(0, Math.min(1, t));
  const inv = 1 - u;
  return 1 - inv * inv * inv;
}

/** Smooth hermite smoothstep */
function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / Math.max(1e-6, edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

/**
 * Evaluates normalized pupil breathing including fundamental + upper-harmonic partials
 * shaped by upperHarmonicDecay and resonanceDamping. Always returns a smooth value in [0, 1].
 */
export function evaluateHarmonicBreathing(
  phaseRad: number,
  harmonicRatio: number,
  harmonicDepth: number,
  upperHarmonicDecay = DEFAULT_PUPIL_PULSE_CONFIG.upperHarmonicDecay,
  resonanceDamping = DEFAULT_PUPIL_PULSE_CONFIG.resonanceDamping,
): number {
  const depth = Math.max(0, Math.min(1, harmonicDepth));
  const ratio = Math.max(MIN_HARMONIC_RATIO, Math.min(MAX_HARMONIC_RATIO, harmonicRatio));
  const upperDecay = Math.max(
    MIN_UPPER_HARMONIC_DECAY,
    Math.min(MAX_UPPER_HARMONIC_DECAY, upperHarmonicDecay),
  );
  const zeta = Math.max(MIN_RESONANCE_DAMPING, Math.min(MAX_RESONANCE_DAMPING, resonanceDamping));

  const fundamental = Math.sin(phaseRad);
  const overtone1 = Math.sin(phaseRad * ratio);
  const overtone2 = Math.sin(phaseRad * ratio * 2.0 + 0.35);

  // Higher upperHarmonicDecay attenuates upper partials faster; lower zeta boosts resonance gain
  const upperRollOff = Math.exp(-(upperDecay - MIN_UPPER_HARMONIC_DECAY) * 0.48);
  const resonanceGain = 1.22 - zeta * 0.52;
  const overtoneWeight = Math.min(0.42, depth * 0.32 * resonanceGain);
  const upperPartialWeight = overtoneWeight * 0.42 * upperRollOff;
  const primaryOvertoneWeight = overtoneWeight - upperPartialWeight;

  const combined =
    fundamental * (1 - overtoneWeight) +
    overtone1 * primaryOvertoneWeight +
    overtone2 * upperPartialWeight;
  return Math.max(0, Math.min(1, 0.5 + 0.5 * combined));
}

/**
 * Computes silky attack, crest, and configurable exponential-cosine decay for a single shockwave slot.
 * Accepts optional live overrides so adjusting Decay, Softness, or Resonance Damping reshapes in-flight ripples immediately.
 */
export function evaluateShockwaveSlot(
  slot: ShockwaveSlotState,
  liveOverrides?: {
    rippleDecay?: number;
    rippleSmoothness?: number;
    resonanceDamping?: number;
  },
): EvaluatedShockwave {
  if (!slot.active || slot.durationSec <= 0 || slot.ageSec >= slot.durationSec) {
    return { radius: slot.startRadius, strength: 0, width: 0.024, progress: 0 };
  }

  const u = Math.max(0, Math.min(1, slot.ageSec / slot.durationSec));
  // Blend cubic ease-out with slight linear glide for fluid, non-stalling optical propagation
  const travel = easeOutCubic(u) * 0.78 + u * 0.22;
  const radius = slot.startRadius + (slot.endRadius - slot.startRadius) * travel;

  const decayRate = Math.max(
    MIN_RIPPLE_DECAY,
    Math.min(MAX_RIPPLE_DECAY, liveOverrides?.rippleDecay ?? slot.decay ?? 1.15),
  );
  const smoothness = Math.max(
    MIN_RIPPLE_SMOOTHNESS,
    Math.min(MAX_RIPPLE_SMOOTHNESS, liveOverrides?.rippleSmoothness ?? slot.smoothness ?? 1.15),
  );
  const zeta = Math.max(
    MIN_RESONANCE_DAMPING,
    Math.min(
      MAX_RESONANCE_DAMPING,
      liveOverrides?.resonanceDamping ?? slot.resonanceDamping ?? 0.35,
    ),
  );

  // Smooth fade-in over first 10% of travel + tunable exponential & raised-cosine tail to zero at u=1
  const attack = smoothstep(0.0, 0.11, u);
  // Underdamped zeta boosts resonant crest Q gently and adds subtle mid-flight ringing; overdamped zeta damps cleanly
  const normalizedZeta = (zeta - MIN_RESONANCE_DAMPING) / (MAX_RESONANCE_DAMPING - MIN_RESONANCE_DAMPING);
  const effectiveDecay = decayRate * (0.82 + normalizedZeta * 0.42);
  const cosPower = 1.0 + effectiveDecay * 0.26;
  const tailFade = Math.pow(Math.cos(u * Math.PI * 0.5), cosPower) * Math.exp(-u * effectiveDecay);
  const resonanceBoost = 1.16 - normalizedZeta * 0.30;
  const strength = slot.initialAmplitude * attack * tailFade * resonanceBoost;

  // Underdamped resonance focuses a crisper crest; higher damping broadens dispersion smoothly
  const baseWidth = (0.015 + u * 0.021) * (0.84 + normalizedZeta * 0.34);
  const width = baseWidth * smoothness;

  return {
    radius,
    strength,
    width,
    progress: u,
  };
}

/**
 * Samples the damped fundamental envelope, independent upper-harmonic decay envelope,
 * and resonant composite waveform over normalized radial distance u in [0, 1]
 * for real-time SVG oscilloscope preview in the configuration controls.
 */
export function sampleRippleEnvelopeCurve(
  config: Partial<PupilPulseConfig>,
  samples = 56,
): {
  u: number;
  envelope: number;
  upperHarmonicEnvelope: number;
  waveform: number;
}[] {
  const cfg = clampPupilPulseConfig(config);
  const count = Math.max(8, Math.round(samples));
  const points: {
    u: number;
    envelope: number;
    upperHarmonicEnvelope: number;
    waveform: number;
  }[] = [];

  const normZeta =
    (cfg.resonanceDamping - MIN_RESONANCE_DAMPING) /
    (MAX_RESONANCE_DAMPING - MIN_RESONANCE_DAMPING);
  // Underdamped zeta produces lively resonant oscillation; critically damped zeta suppresses ringing
  const resonanceQ = 1.32 - normZeta * 0.88;
  const resonantDampExp = 0.35 + normZeta * 2.15;

  for (let i = 0; i < count; i++) {
    const u = i / (count - 1);
    const attack = smoothstep(0.0, 0.11, u);

    // 1. Fundamental shockwave decay envelope (governed by rippleDecay)
    const fundCosPow = 1.0 + cfg.rippleDecay * 0.28;
    const envelope =
      attack * Math.pow(Math.cos(u * Math.PI * 0.5), fundCosPow) * Math.exp(-u * cfg.rippleDecay);

    // 2. Independent upper-harmonic decay envelope (governed by upperHarmonicDecay & harmonicDepth)
    const upperCosPow = 1.0 + cfg.upperHarmonicDecay * 0.34;
    const rawUpperEnv =
      attack *
      Math.pow(Math.cos(u * Math.PI * 0.5), upperCosPow) *
      Math.exp(-u * cfg.upperHarmonicDecay);
    const upperHarmonicEnvelope = rawUpperEnv * (0.12 + cfg.harmonicDepth * 0.88);

    // 3. Resonant composite damped waveform (fundamental + upper-harmonic partials shaped by zeta)
    const carrierPhase = u * Math.PI * 2 * (1.25 + cfg.frequencyHz * 0.65);
    const fundamentalWave = Math.cos(carrierPhase) * Math.exp(-u * resonantDampExp * 0.35);
    const overtone1 = Math.cos(carrierPhase * cfg.harmonicRatio);
    const overtone2 = Math.cos(carrierPhase * cfg.harmonicRatio * 2.0 + 0.45);
    const upperComposite = (overtone1 * 0.68 + overtone2 * 0.32) * resonanceQ;

    const smoothBlend = 0.72 + (1 - Math.min(1, (cfg.rippleSmoothness - 0.5) / 1.5)) * 0.28;
    const fundContribution = envelope * (0.44 + 0.56 * fundamentalWave * smoothBlend);
    const upperContribution =
      rawUpperEnv * cfg.harmonicDepth * 0.56 * upperComposite * Math.exp(-u * resonantDampExp * 0.4);
    const waveform = fundContribution * (1 - cfg.harmonicDepth * 0.28) + upperContribution;

    points.push({
      u: Number(u.toFixed(4)),
      envelope: Number(Math.max(0, Math.min(1, envelope)).toFixed(4)),
      upperHarmonicEnvelope: Number(Math.max(0, Math.min(1, upperHarmonicEnvelope)).toFixed(4)),
      waveform: Number(Math.max(-1, Math.min(1, waveform)).toFixed(4)),
    });
  }

  return points;
}

/**
 * Triggers a new radial shockwave in the first idle slot, or recycles the oldest active slot
 * so rapid consecutive triggers overlap smoothly instead of cutting each other off.
 */
export function spawnShockwave(
  state: PupilPulseSimulationState,
  config: PupilPulseConfig,
  options: {
    amplitude?: number;
    startRadius?: number;
    endRadius?: number;
  } = {},
): PupilPulseSimulationState {
  const cfg = clampPupilPulseConfig(config);
  const amplitude = options.amplitude ?? 1.0;
  const startRadius = options.startRadius ?? 0.056;
  const endRadius = options.endRadius ?? 0.345;

  // Choose first inactive slot, otherwise the slot closest to completion (highest progress)
  let targetIdx = state.slots.findIndex((s) => !s.active);
  if (targetIdx === -1) {
    let maxProgress = -1;
    targetIdx = 0;
    for (let i = 0; i < state.slots.length; i++) {
      const s = state.slots[i];
      const prog = s.durationSec > 0 ? s.ageSec / s.durationSec : 1;
      if (prog > maxProgress) {
        maxProgress = prog;
        targetIdx = i;
      }
    }
  }

  // Duration adapts smoothly to waveSpeed (default ~1.95s at 1.0x speed)
  const durationSec = Math.max(0.75, Math.min(4.2, 1.95 / cfg.waveSpeed));

  const nextSlots = state.slots.map((slot, idx) =>
    idx === targetIdx
      ? {
          active: true,
          ageSec: 0,
          durationSec,
          initialAmplitude: Math.max(0, Math.min(1.3, amplitude)),
          startRadius,
          endRadius,
          smoothness: cfg.rippleSmoothness,
          decay: cfg.rippleDecay,
          resonanceDamping: cfg.resonanceDamping,
        }
      : slot,
  );

  return {
    ...state,
    slots: nextSlots,
  };
}

/**
 * Advances all concurrent shockwaves and rhythmic pupil pulse emissions by dtSec.
 */
export function stepPupilPulseSimulation(
  state: PupilPulseSimulationState,
  config: PupilPulseConfig,
  dtSec: number,
  options: {
    coreActive: boolean;
    reducedMotion?: boolean;
    startRadius?: number;
    endRadius?: number;
  },
): {
  state: PupilPulseSimulationState;
  evaluated: EvaluatedShockwave[];
  dominantRadius: number;
  dominantStrength: number;
  breathingValue: number;
  emittedAutoPulse: boolean;
} {
  const safeDt = Math.max(0, Math.min(dtSec, 0.1));
  const cfg = clampPupilPulseConfig(config);

  // Advance harmonic breathing phase (2*PI radians per cycle at frequencyHz)
  const phaseStep = options.reducedMotion ? 0 : safeDt * cfg.frequencyHz * Math.PI * 2;
  const nextBreathingPhase = (state.breathingPhaseRad + phaseStep) % (Math.PI * 2000);
  const breathingValue = options.reducedMotion
    ? 0.5
    : evaluateHarmonicBreathing(
        nextBreathingPhase,
        cfg.harmonicRatio,
        cfg.harmonicDepth,
        cfg.upperHarmonicDecay,
        cfg.resonanceDamping,
      );

  // Age all active shockwave slots
  const nextSlots = state.slots.map((slot) => {
    if (!slot.active) return slot;
    const nextAge = slot.ageSec + safeDt;
    if (nextAge >= slot.durationSec) {
      return { ...slot, active: false, ageSec: slot.durationSec };
    }
    return { ...slot, ageSec: nextAge };
  });

  // Periodic automatic pupil pulse emission driven by frequencyHz when coreActive & autoPulseEnabled
  let nextAutoCycles = state.autoPhaseCycles;
  let emittedAutoPulse = false;
  if (options.coreActive && cfg.autoPulseEnabled && !options.reducedMotion && safeDt > 0) {
    nextAutoCycles += safeDt * cfg.frequencyHz;
    if (nextAutoCycles >= 1.0) {
      nextAutoCycles = nextAutoCycles % 1.0;
      emittedAutoPulse = true;
    }
  } else if (!options.coreActive || !cfg.autoPulseEnabled) {
    // Hold phase calmly just below 1 so re-enabling doesn't burst unexpectedly
    nextAutoCycles = Math.min(nextAutoCycles, 0.85);
  }

  let nextState: PupilPulseSimulationState = {
    slots: nextSlots,
    autoPhaseCycles: nextAutoCycles,
    breathingPhaseRad: nextBreathingPhase,
  };

  if (emittedAutoPulse) {
    nextState = spawnShockwave(nextState, cfg, {
      amplitude: 0.62,
      startRadius: options.startRadius ?? 0.056,
      endRadius: options.endRadius ?? 0.345,
    });
  }

  // Pass live decay, smoothness, and resonance damping overrides so slider changes reshape active waves immediately
  const evaluated = nextState.slots.map((slot) =>
    evaluateShockwaveSlot(slot, {
      rippleDecay: cfg.rippleDecay,
      rippleSmoothness: cfg.rippleSmoothness,
      resonanceDamping: cfg.resonanceDamping,
    }),
  );
  let dominantRadius = options.startRadius ?? 0.056;
  let dominantStrength = 0;
  for (const w of evaluated) {
    if (w.strength > dominantStrength) {
      dominantStrength = w.strength;
      dominantRadius = w.radius;
    }
  }

  return {
    state: nextState,
    evaluated,
    dominantRadius,
    dominantStrength,
    breathingValue,
    emittedAutoPulse,
  };
}
