import { clamp } from './kinematics';

export interface MasterVolumePatch {
  masterVolume: number;
  muted: boolean;
  soundEnabled: boolean;
}

/**
 * Converts a normalized linear master volume [0..1] into decibels relative to full scale (dB).
 * Returns -Infinity when muted or effectively silent.
 */
export function linearVolumeToDb(volume: number, muted: boolean): number {
  if (muted) return -Infinity;
  const v = clamp(Number.isFinite(volume) ? volume : 0, 0, 1);
  if (v <= 0.0005) return -Infinity;
  return 20 * Math.log10(v);
}

/**
 * Formats master audio gain in fixed-precision dB ("0.0 dB", "-2.9 dB", "-∞ dB").
 */
export function formatMasterDb(volume: number, muted: boolean): string {
  const db = linearVolumeToDb(volume, muted);
  if (!Number.isFinite(db)) return '-∞ dB';
  const rounded = Math.abs(db) < 0.05 ? 0 : db;
  return `${rounded.toFixed(1)} dB`;
}

/**
 * Formats master audio volume as a percentage readout ("72%", "0%").
 */
export function formatMasterPercent(volume: number, muted: boolean): string {
  if (muted) return '0%';
  const v = clamp(Number.isFinite(volume) ? volume : 0, 0, 1);
  return `${Math.round(v * 100)}%`;
}

/**
 * Resolves a clean state patch when the operator adjusts the master volume slider.
 * Raising volume above 0 while muted automatically restores live audio output.
 */
export function resolveMasterVolumePatch(
  nextVolume: number,
  currentMuted: boolean,
): MasterVolumePatch {
  const safe = Number.isFinite(nextVolume) ? nextVolume : 0;
  const masterVolume = Number(clamp(safe, 0, 1).toFixed(2));
  const shouldUnmute = currentMuted && masterVolume > 0;
  const muted = shouldUnmute ? false : currentMuted;
  return {
    masterVolume,
    muted,
    soundEnabled: !muted,
  };
}

/**
 * Nudges master volume by a fine step (e.g. -0.05 or +0.05), clamping to [0..1]
 * and automatically unmuting if nudged upward while muted.
 */
export function nudgeMasterVolume(
  currentVolume: number,
  delta: number,
  currentMuted: boolean,
): MasterVolumePatch {
  const base = currentMuted && delta > 0 ? 0 : currentVolume;
  return resolveMasterVolumePatch(base + delta, currentMuted);
}

/**
 * Computes the effective Web Audio masterGain target scalar from masterVolume,
 * audioIntensity, and mute/soundEnabled flags.
 */
export function computeEffectiveMasterGain(
  masterVolume: number,
  audioIntensity: number,
  muted: boolean,
  soundEnabled: boolean,
): number {
  if (muted || !soundEnabled) return 0.0001;
  const vol = clamp(Number.isFinite(masterVolume) ? masterVolume : 0, 0, 1);
  const intensity = clamp(Number.isFinite(audioIntensity) ? audioIntensity : 1, 0.2, 1.6);
  if (vol <= 0.0005) return 0.0001;
  return clamp(vol * intensity, 0.0001, 1.35);
}
