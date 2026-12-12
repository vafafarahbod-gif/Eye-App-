/**
 * Pure decoupled quantum probability state kinematics & Bell-pair entanglement telemetry
 * for the central optical core particle simulation.
 */

export interface QuantumTelemetry {
  /** Wavefunction phase coherence [0..1]. */
  coherence: number;
  /** Bell-CHSH spin correlation [-1..1] driven by relative measurement angle. */
  bellCorrelation: number;
  /** Von Neumann entanglement entropy in bits [0..1]. */
  entropyBits: number;
  /** Compact scientific ket label for UI telemetry. */
  superpositionLabel: string;
  /** Number of quantized radial probability orbital shells around the core. */
  activeEigenShells: number;
}

export interface EntangledParticleSample {
  r: number;
  theta: number;
  probability: number;
}

export interface EntangledParticlePairState {
  spinUp: EntangledParticleSample;
  spinDown: EntangledParticleSample;
}

const QUANTUM_SHELL_RADII = [0.092, 0.142, 0.194, 0.248] as const;

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function normalizeRadians(rad: number): number {
  const twoPi = Math.PI * 2;
  const mod = rad % twoPi;
  return mod < 0 ? mod + twoPi : mod;
}

/**
 * Computes real-time quantum probability telemetry for the central core.
 * Smoothly transitions from classical collapsed state (quantumBlend = 0)
 * to maximally entangled Bell state |Ψ⁺⟩ (quantumBlend = 1).
 */
export function computeQuantumTelemetry(
  simTime: number,
  quantumBlend: number,
  coreActiveBlend = 0,
  outerRingAngleDeg = 0,
): QuantumTelemetry {
  const q = clamp(quantumBlend, 0, 1);
  if (q < 0.01) {
    return {
      coherence: 0,
      bellCorrelation: 0,
      entropyBits: 0,
      superpositionLabel: '|0⟩ Classical',
      activeEigenShells: 0,
    };
  }

  const safeT = Number.isFinite(simTime) ? simTime : 0;
  const ringRad = (outerRingAngleDeg * Math.PI) / 180;
  const coherence = clamp(
    q * (0.86 + 0.08 * Math.sin(safeT * 1.4) + clamp(coreActiveBlend, 0, 1) * 0.06),
    0,
    1,
  );
  const bellCorrelation = clamp(
    -Math.cos(2 * ringRad + safeT * 0.85) * coherence,
    -1,
    1,
  );

  // Binary von Neumann entropy H(p) approaches 1.0 bit for maximally entangled Bell pairs
  const p = clamp(0.5 + 0.48 * (1 - q) + 0.04 * Math.sin(safeT * 2.1) * q, 0.001, 0.999);
  const entropyBits = clamp(-(p * Math.log2(p) + (1 - p) * Math.log2(1 - p)) * q, 0, 1);

  return {
    coherence,
    bellCorrelation,
    entropyBits,
    superpositionLabel: q >= 0.5 ? '|Ψ⁺⟩ Entangled' : '|ψ⟩ Shifting',
    activeEigenShells: QUANTUM_SHELL_RADII.length,
  };
}

/**
 * Evaluates a deterministic entangled spin-up / spin-down particle pair in polar core coordinates.
 * Mirrors the GPU vertex shader's quantized de Broglie standing-wave orbitals, antipodal phase
 * coupling (Δθ = π), and probability-conserving superposition tunneling.
 */
export function evaluateEntangledParticlePair(
  pairSeed: number,
  simTime: number,
  quantumBlend: number,
  classicalR: number,
  classicalTheta: number,
): EntangledParticlePairState {
  const q = clamp(quantumBlend, 0, 1);
  const seed = ((pairSeed % 1) + 1) % 1;

  // Quantize into 4 discrete de Broglie probability shells with standing-wave breathing
  const shellIdx = Math.min(
    QUANTUM_SHELL_RADII.length - 1,
    Math.floor(seed * QUANTUM_SHELL_RADII.length),
  );
  const mirrorShellIdx = QUANTUM_SHELL_RADII.length - 1 - shellIdx;
  const baseShellR = QUANTUM_SHELL_RADII[shellIdx];
  const mirrorShellR = QUANTUM_SHELL_RADII[mirrorShellIdx];

  // Shared pair wavefunction phase drives synchronized antipodal tunneling
  const pairPhase = simTime * (1.85 + seed * 1.35) + seed * Math.PI * 2 * 17.0;
  const rawProbUp = 0.5 + 0.5 * Math.sin(pairPhase);
  const probUp = clamp(rawProbUp, 0, 1);
  const probDown = 1 - probUp;

  // Azimuthal standing-wave interference nodes (6-fold harmonic lobes)
  const lobeAngle = classicalTheta + Math.sin(pairPhase * 0.5) * 0.14;
  const standingRipple = Math.sin(lobeAngle * 6.0 + simTime * 1.2) * 0.014;

  const qRUp = clamp(baseShellR + standingRipple, 0.075, 0.295);
  const qRDown = clamp(mirrorShellR - standingRipple, 0.075, 0.295);

  const qThetaUp = normalizeRadians(lobeAngle);
  const qThetaDown = normalizeRadians(lobeAngle + Math.PI);

  return {
    spinUp: {
      r: classicalR + (qRUp - classicalR) * q,
      theta: classicalTheta + (qThetaUp - classicalTheta) * q,
      probability: 1 - q + probUp * q,
    },
    spinDown: {
      r: classicalR + (qRDown - classicalR) * q,
      theta: classicalTheta + (qThetaDown - classicalTheta) * q,
      probability: 1 - q + probDown * q,
    },
  };
}
