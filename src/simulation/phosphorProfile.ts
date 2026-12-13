import { clamp } from './kinematics';
import { WaterfallBloomTintPreset } from './waterfallPostFx';

export type InterfacePhosphorProfileId = 'cyan' | 'amber' | 'emerald' | 'ultraviolet';

export interface InterfacePhosphorProfileSpec {
  id: InterfacePhosphorProfileId;
  label: string;
  phosphorCode: string;
  swatchHex: string;
  accentHex: string;
  /** CSS radial-gradient backdrop for <main> */
  backdropGradient: string;
  /** Primary normalized linear RGB [0..1] for WebGL luminance-preserving phosphor re-grading */
  shaderPrimary: [number, number, number];
  /** Secondary accent normalized linear RGB [0..1] for warm/harmonic metallic bands */
  shaderAccent: [number, number, number];
  /** Shadow floor tint [0..1] to warm/cool deep slate midtones without crushing obsidian blacks */
  shaderShadow: [number, number, number];
  /** 0.0 for default Cyan (100% untouched reference image), ~0.92 for alternate phosphor tubes */
  shaderMix: number;
  /** RGB [0..255] for BackgroundWireframeScanLayer orthogonal beams & 3D holographic grid */
  wireframePrimaryRgb: [number, number, number];
  wireframeAccentRgb: [number, number, number];
  emitterCoreRgb: [number, number, number];
  /** Recommended matching Spectral Waterfall bloom preset when user selects this profile */
  matchingWaterfallTint: WaterfallBloomTintPreset;
}

export const INTERFACE_PHOSPHOR_PROFILES: InterfacePhosphorProfileSpec[] = [
  {
    id: 'cyan',
    label: 'Cyan',
    phosphorCode: 'P4-CY',
    swatchHex: '#46D9FF',
    accentHex: '#E5BE78',
    backdropGradient:
      'radial-gradient(circle at 50% 50%, #0C1A26 0%, #070D13 54%, #060B10 100%)',
    shaderPrimary: [0.22, 0.84, 1.0],
    shaderAccent: [0.94, 0.76, 0.44],
    shaderShadow: [0.05, 0.11, 0.16],
    shaderMix: 0.0,
    wireframePrimaryRgb: [68, 217, 255],
    wireframeAccentRgb: [228, 190, 118],
    emitterCoreRgb: [168, 244, 255],
    matchingWaterfallTint: 'optical',
  },
  {
    id: 'amber',
    label: 'Amber',
    phosphorCode: 'P3-AM',
    swatchHex: '#FFB347',
    accentHex: '#FFE29A',
    backdropGradient:
      'radial-gradient(circle at 50% 50%, #24160A 0%, #110A05 54%, #0A0603 100%)',
    shaderPrimary: [1.0, 0.66, 0.18],
    shaderAccent: [1.0, 0.88, 0.56],
    shaderShadow: [0.16, 0.09, 0.03],
    shaderMix: 0.94,
    wireframePrimaryRgb: [255, 178, 72],
    wireframeAccentRgb: [255, 228, 152],
    emitterCoreRgb: [255, 238, 194],
    matchingWaterfallTint: 'amber',
  },
  {
    id: 'emerald',
    label: 'Emerald',
    phosphorCode: 'P31-EM',
    swatchHex: '#3AE898',
    accentHex: '#B8FFD2',
    backdropGradient:
      'radial-gradient(circle at 50% 50%, #092117 0%, #05100B 54%, #030A07 100%)',
    shaderPrimary: [0.20, 0.94, 0.58],
    shaderAccent: [0.76, 0.98, 0.72],
    shaderShadow: [0.03, 0.14, 0.09],
    shaderMix: 0.94,
    wireframePrimaryRgb: [58, 234, 152],
    wireframeAccentRgb: [184, 255, 210],
    emitterCoreRgb: [204, 255, 232],
    matchingWaterfallTint: 'emerald',
  },
  {
    id: 'ultraviolet',
    label: 'Ultraviolet',
    phosphorCode: 'P16-UV',
    swatchHex: '#A774FF',
    accentHex: '#E8B8FF',
    backdropGradient:
      'radial-gradient(circle at 50% 50%, #1A0F2E 0%, #0B0716 54%, #06040D 100%)',
    shaderPrimary: [0.64, 0.38, 1.0],
    shaderAccent: [0.94, 0.68, 1.0],
    shaderShadow: [0.10, 0.05, 0.19],
    shaderMix: 0.94,
    wireframePrimaryRgb: [168, 118, 255],
    wireframeAccentRgb: [236, 186, 255],
    emitterCoreRgb: [232, 212, 255],
    matchingWaterfallTint: 'violet',
  },
];

const PROFILE_MAP: Record<InterfacePhosphorProfileId, InterfacePhosphorProfileSpec> = {
  cyan: INTERFACE_PHOSPHOR_PROFILES[0],
  amber: INTERFACE_PHOSPHOR_PROFILES[1],
  emerald: INTERFACE_PHOSPHOR_PROFILES[2],
  ultraviolet: INTERFACE_PHOSPHOR_PROFILES[3],
};

export function getInterfacePhosphorProfile(
  id: InterfacePhosphorProfileId | string | undefined,
): InterfacePhosphorProfileSpec {
  if (id && id in PROFILE_MAP) {
    return PROFILE_MAP[id as InterfacePhosphorProfileId];
  }
  return PROFILE_MAP.cyan;
}

/**
 * Pure reference implementation of the GLSL luminance-preserving phosphor color remapper.
 * Preserves obsidian shadows (low luminance) and bright crisp white highlights while
 * mapping cyan/blue energy regions to `primary` and warm gold/metallic regions to `accent`.
 */
export function remapColorToPhosphorProfile(
  rgb: [number, number, number],
  profile: InterfacePhosphorProfileSpec,
): [number, number, number] {
  const mixAmt = clamp(profile.shaderMix, 0, 1);
  if (mixAmt <= 0.001) return [rgb[0], rgb[1], rgb[2]];

  const [r, g, b] = rgb;
  const lum = 0.299 * r + 0.587 * g + 0.114 * b;
  // Separate cool blue/cyan dominance vs warm gold/amber dominance
  const warmBias = clamp((r - b) * 1.45 + 0.22, 0, 1);

  const [pr, pg, pb] = profile.shaderPrimary;
  const [ar, ag, ab] = profile.shaderAccent;
  const [sr, sg, sb] = profile.shaderShadow;

  const midR = pr + (ar - pr) * warmBias;
  const midG = pg + (ag - pg) * warmBias;
  const midB = pb + (ab - pb) * warmBias;

  // Lift bright specular highlights subtly toward clean white phosphor core
  const specLift = clamp((lum - 0.72) / 0.28, 0, 1) * 0.52;
  const shadowWeight = clamp(1 - lum * 3.2, 0, 1) * 0.35;

  const targetR = clamp(lum * (midR * 1.18 + specLift * (1 - midR)) + sr * shadowWeight, 0, 1);
  const targetG = clamp(lum * (midG * 1.18 + specLift * (1 - midG)) + sg * shadowWeight, 0, 1);
  const targetB = clamp(lum * (midB * 1.18 + specLift * (1 - midB)) + sb * shadowWeight, 0, 1);

  return [
    clamp(r + (targetR - r) * mixAmt, 0, 1),
    clamp(g + (targetG - g) * mixAmt, 0, 1),
    clamp(b + (targetB - b) * mixAmt, 0, 1),
  ];
}
