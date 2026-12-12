export type InstrumentCategory = 'core' | 'ring' | 'orbital' | 'waveform' | 'telemetry' | 'track';

export interface TelemetryMetric {
  label: string;
  unit: string;
  base: number;
  amplitude: number;
  frequency: number;
  phase: number;
  decimals: number;
}

export interface InstrumentSpec {
  id: string;
  name: string;
  code: string;
  category: InstrumentCategory;
  /** Position in 0..1000 blueprint SVG coordinates */
  x: number;
  y: number;
  /** Interactive hit radius in 0..1000 coordinates */
  radius: number;
  /** Optional tangential rotation in degrees */
  angleDeg?: number;
  accentColor: string;
  summary: string;
  metrics: TelemetryMetric[];
  /** Optional orbit speed multiplier for interactive orbital instruments */
  orbitSpeed?: number;
}

export interface RingSpec {
  id: 'aperture' | 'circuit' | 'bezel';
  name: string;
  code: string;
  /** Inner and outer radii in normalized [0..0.5] units (where 0.5 = half canvas) */
  innerNorm: number;
  outerNorm: number;
  /** Default idle angular velocity in rad/sec */
  baseSpeed: number;
  accentColor: string;
  summary: string;
}

export const REFERENCE_IMAGE_URL =
  '/assets/aistudio/Gemini_Generated_Image_ls2m9gls2m9gls2m__1__db87b9a9.jpeg';

export const INTERACTIVE_RINGS: RingSpec[] = [
  {
    id: 'aperture',
    name: 'Central Aperture Iris',
    code: 'AP-01',
    innerNorm: 0.036,
    outerNorm: 0.072,
    baseSpeed: 0.055,
    accentColor: '#36D4FF',
    summary: 'Precision metallic optical iris modulating radial photon flux from the obsidian core.',
  },
  {
    id: 'circuit',
    name: 'Micro-Circuit Stator Ring',
    code: 'MC-02',
    innerNorm: 0.254,
    outerNorm: 0.306,
    baseSpeed: -0.014,
    accentColor: '#D8BD86',
    summary: 'High-density toroidal bus array routing optical impulses across 4,096 radial channels.',
  },
  {
    id: 'bezel',
    name: 'Chrono-Telemetry Bezel',
    code: 'BZ-03',
    innerNorm: 0.306,
    outerNorm: 0.344,
    baseSpeed: 0.008,
    accentColor: '#8CE8FF',
    summary: 'Graduated vernier tracking ring synchronizing outer instrument arrays with core harmonics.',
  },
];

export const INSTRUMENTS: InstrumentSpec[] = [
  {
    id: 'central-core',
    name: 'Obsidian Optical Core',
    code: 'CORE-00',
    category: 'core',
    x: 500,
    y: 500,
    radius: 38,
    accentColor: '#36D4FF',
    summary: 'Reflective singularity lens driving radial cyan emission and golden collector convergence.',
    metrics: [
      { label: 'Flux Density', unit: 'TW/cm²', base: 42.84, amplitude: 1.65, frequency: 0.7, phase: 0, decimals: 2 },
      { label: 'Phase Coherence', unit: '%', base: 99.41, amplitude: 0.34, frequency: 0.45, phase: 1.2, decimals: 2 },
      { label: 'Core Potential', unit: 'MeV', base: 2.115, amplitude: 0.042, frequency: 1.1, phase: 2.1, decimals: 3 },
    ],
  },
  {
    id: 'top-data-table',
    name: 'Mematres Harmonic Table',
    code: 'AV-55',
    category: 'telemetry',
    x: 294,
    y: 194,
    radius: 44,
    angleDeg: -35,
    accentColor: '#8CE8FF',
    summary: 'Three-column numerical harmonic index tracking longitudinal wave stability.',
    metrics: [
      { label: 'SML Flux', unit: 'kHz', base: 1480, amplitude: 32, frequency: 0.9, phase: 0.4, decimals: 0 },
      { label: 'Harmonic Index', unit: 'TS', base: 2.115, amplitude: 0.018, frequency: 0.6, phase: 1.7, decimals: 4 },
      { label: 'Phase Delta', unit: 'ms', base: 14.3, amplitude: 0.45, frequency: 1.2, phase: 0.9, decimals: 2 },
    ],
  },
  {
    id: 'top-gyro-dial',
    name: 'Zenith Gyroscopic Gauge',
    code: 'GY-01',
    category: 'orbital',
    x: 525,
    y: 133,
    radius: 30,
    accentColor: '#8CE8FF',
    orbitSpeed: 0.65,
    summary: 'Concentric dual-axis optical gyroscope monitoring zenith alignment and angular drift.',
    metrics: [
      { label: 'Zenith Drift', unit: 'arcsec', base: 0.042, amplitude: 0.015, frequency: 0.5, phase: 0.2, decimals: 3 },
      { label: 'Precession', unit: 'rad/s', base: 1.284, amplitude: 0.055, frequency: 0.85, phase: 1.5, decimals: 3 },
      { label: 'Lock Stability', unit: '%', base: 99.92, amplitude: 0.05, frequency: 0.35, phase: 2.4, decimals: 2 },
    ],
  },
  {
    id: 'top-radial-dial',
    name: 'Calibrated Vernier Ring',
    code: 'VR-02',
    category: 'orbital',
    x: 629,
    y: 152,
    radius: 34,
    accentColor: '#D8BD86',
    orbitSpeed: -0.45,
    summary: 'Fine-toothed concentric vernier calibrator linked to outer reference scale.',
    metrics: [
      { label: 'Index Angle', unit: 'deg', base: 142.6, amplitude: 3.4, frequency: 0.3, phase: 0.8, decimals: 1 },
      { label: 'Torque Balance', unit: 'mN·m', base: 8.74, amplitude: 0.28, frequency: 1.0, phase: 2.0, decimals: 2 },
      { label: 'Scale Offset', unit: 'µm', base: 0.12, amplitude: 0.04, frequency: 0.7, phase: 1.1, decimals: 2 },
    ],
  },
  {
    id: 'top-green-matrix',
    name: 'Phosphor Spectral Matrix',
    code: 'PM-03',
    category: 'telemetry',
    x: 695,
    y: 114,
    radius: 26,
    angleDeg: 24,
    accentColor: '#5EEAD4',
    summary: 'Micro-phosphor diagnostic array monitoring optical coherence lattice integrity.',
    metrics: [
      { label: 'Active Nodes', unit: 'ch', base: 256, amplitude: 4, frequency: 1.4, phase: 0.3, decimals: 0 },
      { label: 'Lattice Gain', unit: 'dB', base: 18.4, amplitude: 0.65, frequency: 0.8, phase: 1.9, decimals: 2 },
      { label: 'Noise Floor', unit: 'dBm', base: -112.4, amplitude: 1.2, frequency: 0.55, phase: 0.6, decimals: 1 },
    ],
  },
  {
    id: 'right-gold-cluster',
    name: 'Aurelia Orbital Cluster',
    code: 'OR-04',
    category: 'orbital',
    x: 764,
    y: 218,
    radius: 34,
    accentColor: '#FFA43A',
    orbitSpeed: 0.52,
    summary: 'Multi-body golden orbital harmonic visualizer tracking collector convergence trajectories.',
    metrics: [
      { label: 'Periapsis Flux', unit: 'kJ', base: 318.2, amplitude: 14.5, frequency: 0.65, phase: 0.5, decimals: 1 },
      { label: 'Node Count', unit: 'pts', base: 18, amplitude: 2, frequency: 0.3, phase: 1.1, decimals: 0 },
      { label: 'Eccentricity', unit: 'e', base: 0.142, amplitude: 0.012, frequency: 0.45, phase: 2.7, decimals: 3 },
    ],
  },
  {
    id: 'right-dual-orbit',
    name: 'Helios Phase Resonator',
    code: 'OR-05',
    category: 'orbital',
    x: 824,
    y: 279,
    radius: 35,
    accentColor: '#FFA43A',
    orbitSpeed: -0.78,
    summary: 'Counter-rotating dual amber orbital rings regulating collector resonance.',
    metrics: [
      { label: 'Resonance', unit: 'MHz', base: 64.18, amplitude: 0.92, frequency: 0.95, phase: 0.9, decimals: 2 },
      { label: 'Phase Lock', unit: 'deg', base: 179.4, amplitude: 1.8, frequency: 0.5, phase: 2.1, decimals: 1 },
      { label: 'Thermal Load', unit: 'K', base: 294.2, amplitude: 1.4, frequency: 0.35, phase: 0.4, decimals: 1 },
    ],
  },
  {
    id: 'right-segmented-gauge',
    name: 'Radial Sector Gauge',
    code: 'RG-06',
    category: 'orbital',
    x: 862,
    y: 355,
    radius: 36,
    accentColor: '#D8BD86',
    orbitSpeed: 0.42,
    summary: 'Segmented radial progress instrument tracking capacitor sector charge distribution.',
    metrics: [
      { label: 'Sector Charge', unit: '%', base: 87.4, amplitude: 3.1, frequency: 0.6, phase: 1.3, decimals: 1 },
      { label: 'Arc Duty', unit: '%', base: 68.2, amplitude: 2.4, frequency: 0.85, phase: 0.2, decimals: 1 },
      { label: 'Discharge Rate', unit: 'A', base: 14.6, amplitude: 0.8, frequency: 1.25, phase: 2.5, decimals: 2 },
    ],
  },
  {
    id: 'right-vertical-waveform',
    name: 'Spectral Bar Analyzer',
    code: 'WF-07',
    category: 'waveform',
    x: 886,
    y: 428,
    radius: 34,
    angleDeg: -10,
    accentColor: '#36D4FF',
    summary: 'Multi-band vertical waveform spectrum displaying real-time cyan and amber harmonics.',
    metrics: [
      { label: 'Peak Band', unit: 'THz', base: 482.5, amplitude: 18.2, frequency: 1.3, phase: 0.7, decimals: 1 },
      { label: 'Spectral Skew', unit: 'dB', base: 2.45, amplitude: 0.38, frequency: 0.9, phase: 1.6, decimals: 2 },
      { label: 'Harmonic Ratio', unit: 'Q', base: 1.618, amplitude: 0.045, frequency: 0.5, phase: 2.9, decimals: 3 },
    ],
  },
  {
    id: 'right-blue-sphere',
    name: 'Cryo-Optical Lens Monitor',
    code: 'SP-08',
    category: 'orbital',
    x: 892,
    y: 509,
    radius: 34,
    accentColor: '#36D4FF',
    orbitSpeed: 0.58,
    summary: 'Spherical optical field probe visualizing blue-amber refraction symmetry.',
    metrics: [
      { label: 'Refractive Index', unit: 'n', base: 1.542, amplitude: 0.008, frequency: 0.4, phase: 1.2, decimals: 3 },
      { label: 'Field Symmetry', unit: '%', base: 98.7, amplitude: 0.55, frequency: 0.75, phase: 0.5, decimals: 2 },
      { label: 'Cryo Temp', unit: 'K', base: 4.18, amplitude: 0.06, frequency: 0.3, phase: 2.0, decimals: 2 },
    ],
  },
  {
    id: 'right-plasma-sphere',
    name: 'Solar-Amber Core Probe',
    code: 'SP-09',
    category: 'orbital',
    x: 864,
    y: 636,
    radius: 35,
    accentColor: '#FFA43A',
    orbitSpeed: -0.64,
    summary: 'High-energy thermal sphere visualizer monitoring inward amber particle density.',
    metrics: [
      { label: 'Plasma Flux', unit: 'GW', base: 1.84, amplitude: 0.14, frequency: 1.05, phase: 0.4, decimals: 2 },
      { label: 'Containment', unit: 'T', base: 11.42, amplitude: 0.22, frequency: 0.65, phase: 1.8, decimals: 2 },
      { label: 'Corona Delta', unit: 'kK', base: 6.24, amplitude: 0.19, frequency: 0.85, phase: 2.3, decimals: 2 },
    ],
  },
  {
    id: 'right-starburst-sphere',
    name: 'Radiant Lattice Visualizer',
    code: 'SP-10',
    category: 'orbital',
    x: 828,
    y: 714,
    radius: 34,
    accentColor: '#D8BD86',
    orbitSpeed: 0.48,
    summary: 'Champagne-gold starburst interference monitor calibrating radial symmetry.',
    metrics: [
      { label: 'Lattice Sync', unit: '%', base: 96.8, amplitude: 1.1, frequency: 0.55, phase: 0.9, decimals: 1 },
      { label: 'Photon Yield', unit: 'M/s', base: 842.0, amplitude: 28.0, frequency: 1.15, phase: 1.4, decimals: 1 },
      { label: 'Drift Angle', unit: 'mrad', base: 0.28, amplitude: 0.07, frequency: 0.45, phase: 2.6, decimals: 2 },
    ],
  },
  {
    id: 'right-astrolabe-dial',
    name: 'Celestial Astrolabe Compass',
    code: 'AS-11',
    category: 'orbital',
    x: 711,
    y: 829,
    radius: 40,
    accentColor: '#E8F7FF',
    orbitSpeed: -0.36,
    summary: 'Precision multi-ring astrolabe dial coupled to the lower-right vernier actuator.',
    metrics: [
      { label: 'Azimuth', unit: 'deg', base: 214.8, amplitude: 2.6, frequency: 0.35, phase: 0.6, decimals: 1 },
      { label: 'Declination', unit: 'deg', base: -18.42, amplitude: 0.48, frequency: 0.55, phase: 1.7, decimals: 2 },
      { label: 'Actuator Load', unit: 'N', base: 34.2, amplitude: 1.1, frequency: 0.8, phase: 2.2, decimals: 1 },
    ],
  },
  {
    id: 'bottom-peak-module',
    name: 'Amber Peak Waveform Module',
    code: '3097433390',
    category: 'waveform',
    x: 604,
    y: 882,
    radius: 42,
    angleDeg: -12,
    accentColor: '#FFA43A',
    summary: 'Real-time transient peak recorder and tabular harmonic readout.',
    metrics: [
      { label: 'Peak Envelope', unit: 'mV', base: 842.6, amplitude: 48.2, frequency: 1.35, phase: 0.5, decimals: 1 },
      { label: 'Pulse Width', unit: 'ns', base: 12.4, amplitude: 0.85, frequency: 0.95, phase: 1.9, decimals: 2 },
      { label: 'Duty Cycle', unit: '%', base: 44.8, amplitude: 3.2, frequency: 0.6, phase: 2.8, decimals: 1 },
    ],
  },
  {
    id: 'bottom-diagnostic-dial',
    name: 'Nadir Diagnostic Gyro',
    code: 'DG-12',
    category: 'orbital',
    x: 502,
    y: 902,
    radius: 36,
    accentColor: '#FFA43A',
    orbitSpeed: 0.55,
    summary: 'Lower cardinal diagnostic gauge verifying structural symmetry and thermal margin.',
    metrics: [
      { label: 'Nadir Lock', unit: '%', base: 99.1, amplitude: 0.4, frequency: 0.45, phase: 0.3, decimals: 2 },
      { label: 'Thermal Margin', unit: '°C', base: 18.6, amplitude: 0.7, frequency: 0.35, phase: 1.5, decimals: 1 },
      { label: 'Vibration RMS', unit: 'µm', base: 0.084, amplitude: 0.018, frequency: 1.4, phase: 2.1, decimals: 3 },
    ],
  },
  {
    id: 'bottom-histogram-module',
    name: 'Ranney Points Spectral Array',
    code: '303743390',
    category: 'waveform',
    x: 382,
    y: 868,
    radius: 44,
    angleDeg: 21,
    accentColor: '#36D4FF',
    summary: 'Dual-channel cyan histogram and circular phase oscilloscope (VS PMAV 2.110MS).',
    metrics: [
      { label: 'PMAV Sync', unit: 'ms', base: 2.11, amplitude: 0.035, frequency: 0.85, phase: 0.7, decimals: 3 },
      { label: 'Ranney Index', unit: 'pts', base: 1482, amplitude: 24, frequency: 0.65, phase: 1.6, decimals: 0 },
      { label: 'Signal SNR', unit: 'dB', base: 64.2, amplitude: 1.4, frequency: 1.1, phase: 2.4, decimals: 1 },
    ],
  },
  {
    id: 'bottom-stress-curve',
    name: 'Stress / Mnque Analytical Curve',
    code: 'ST-13',
    category: 'waveform',
    x: 242,
    y: 788,
    radius: 46,
    angleDeg: 41,
    accentColor: '#D8BD86',
    summary: 'Real-time champagne-gold structural load curve tracking harmonic stress envelopes.',
    metrics: [
      { label: 'Harmonic Stress', unit: 'MPa', base: 148.4, amplitude: 9.2, frequency: 0.75, phase: 0.2, decimals: 1 },
      { label: 'Mnque Gradient', unit: 'kN/m', base: 24.6, amplitude: 1.8, frequency: 0.95, phase: 1.4, decimals: 2 },
      { label: 'Damping Ratio', unit: 'ζ', base: 0.412, amplitude: 0.015, frequency: 0.45, phase: 2.3, decimals: 3 },
    ],
  },
  {
    id: 'left-curved-tracks',
    name: 'Osoe Curved Measurement Track',
    code: 'TR-14',
    category: 'track',
    x: 136,
    y: 445,
    radius: 56,
    accentColor: '#D8BD86',
    summary: 'Long-arc illuminated gold analytical track with calibrated sliding measurement nodes.',
    metrics: [
      { label: 'Arc Span', unit: 'units', base: 3200, amplitude: 48, frequency: 0.5, phase: 0.4, decimals: 0 },
      { label: 'Node Velocity', unit: 'deg/s', base: 19.1, amplitude: 1.2, frequency: 0.8, phase: 1.5, decimals: 1 },
      { label: 'Track Calibration', unit: 'ppm', base: 0.42, amplitude: 0.08, frequency: 0.35, phase: 2.2, decimals: 2 },
    ],
  },
];

export function evaluateMetric(metric: TelemetryMetric, timeSec: number, energyBoost = 0): number {
  const wave =
    Math.sin(timeSec * metric.frequency + metric.phase) * 0.68 +
    Math.sin(timeSec * metric.frequency * 2.13 + metric.phase * 1.7) * 0.32;
  return metric.base + metric.amplitude * wave * (1 + energyBoost * 0.65);
}
