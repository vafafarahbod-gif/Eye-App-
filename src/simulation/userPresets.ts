import { DEFAULT_HUD_SETTINGS, HudSettings } from './kinematics';

/**
 * Optical, visual, CRT waterfall, and mechanical outer-ring parameters captured
 * inside each operator preset. Audio mix & mute state stay independent so loading
 * a visual configuration never unexpectedly unmutes or blasts an operator's speakers.
 */
export interface OpticalPresetPayload {
  animationSpeed: number;
  particleDensity: number;
  energyIntensity: number;
  bloomIntensity: number;
  ringRotationSpeed: number;
  quality: HudSettings['quality'];
  parallaxIntensity: number;
  quantumSuperposition: boolean;
  holoProjectionGrid: boolean;
  calibrationReticle: boolean;
  interfacePhosphorProfile: HudSettings['interfacePhosphorProfile'];
  waterfallGlowBoost: number;
  waterfallPersistence: number;
  waterfallScanlineWake: number;
  waterfallBurnInEnabled: boolean;
  waterfallBurnInDecay: number;
  waterfallScanlineRgbEnabled: boolean;
  waterfallScanlineR: number;
  waterfallScanlineG: number;
  waterfallScanlineB: number;
  waterfallBloomTintPreset: HudSettings['waterfallBloomTintPreset'];
  waterfallBloomTintMix: number;
  waterfallWaveformProfile: HudSettings['waterfallWaveformProfile'];
  outerRingScrollSensitivity: number;
  outerRingInertia: number;
  outerRingFriction: number;
  outerRingSnapPrecisionDeg: number;
  outerRingReverseDirection: boolean;
  spectrumGraticuleIntensity: number;
  spectrumPersistence: number;
  spectrumCrosshairsEnabled: boolean;
}

export interface UserOpticalPreset {
  id: string;
  name: string;
  createdAt: number;
  updatedAt: number;
  isStarter?: boolean;
  payload: OpticalPresetPayload;
}

export const USER_PRESETS_STORAGE_KEY = 'aethel-optical-core-presets-v1';
export const MAX_USER_PRESETS = 24;
export const MAX_PRESET_NAME_LENGTH = 40;

const OPTICAL_PRESET_KEYS: readonly (keyof OpticalPresetPayload)[] = [
  'animationSpeed',
  'particleDensity',
  'energyIntensity',
  'bloomIntensity',
  'ringRotationSpeed',
  'quality',
  'parallaxIntensity',
  'quantumSuperposition',
  'holoProjectionGrid',
  'calibrationReticle',
  'interfacePhosphorProfile',
  'waterfallGlowBoost',
  'waterfallPersistence',
  'waterfallScanlineWake',
  'waterfallBurnInEnabled',
  'waterfallBurnInDecay',
  'waterfallScanlineRgbEnabled',
  'waterfallScanlineR',
  'waterfallScanlineG',
  'waterfallScanlineB',
  'waterfallBloomTintPreset',
  'waterfallBloomTintMix',
  'waterfallWaveformProfile',
  'outerRingScrollSensitivity',
  'outerRingInertia',
  'outerRingFriction',
  'outerRingSnapPrecisionDeg',
  'outerRingReverseDirection',
  'spectrumGraticuleIntensity',
  'spectrumPersistence',
  'spectrumCrosshairsEnabled',
] as const;

export function extractOpticalPresetPayload(settings: HudSettings): OpticalPresetPayload {
  return {
    animationSpeed: settings.animationSpeed,
    particleDensity: settings.particleDensity,
    energyIntensity: settings.energyIntensity,
    bloomIntensity: settings.bloomIntensity,
    ringRotationSpeed: settings.ringRotationSpeed,
    quality: settings.quality,
    parallaxIntensity: settings.parallaxIntensity,
    quantumSuperposition: settings.quantumSuperposition,
    holoProjectionGrid: settings.holoProjectionGrid,
    calibrationReticle: settings.calibrationReticle,
    interfacePhosphorProfile: settings.interfacePhosphorProfile,
    waterfallGlowBoost: settings.waterfallGlowBoost,
    waterfallPersistence: settings.waterfallPersistence,
    waterfallScanlineWake: settings.waterfallScanlineWake,
    waterfallBurnInEnabled: settings.waterfallBurnInEnabled,
    waterfallBurnInDecay: settings.waterfallBurnInDecay,
    waterfallScanlineRgbEnabled: settings.waterfallScanlineRgbEnabled,
    waterfallScanlineR: settings.waterfallScanlineR,
    waterfallScanlineG: settings.waterfallScanlineG,
    waterfallScanlineB: settings.waterfallScanlineB,
    waterfallBloomTintPreset: settings.waterfallBloomTintPreset,
    waterfallBloomTintMix: settings.waterfallBloomTintMix,
    waterfallWaveformProfile: settings.waterfallWaveformProfile,
    outerRingScrollSensitivity: settings.outerRingScrollSensitivity,
    outerRingInertia: settings.outerRingInertia,
    outerRingFriction: settings.outerRingFriction,
    outerRingSnapPrecisionDeg: settings.outerRingSnapPrecisionDeg,
    outerRingReverseDirection: settings.outerRingReverseDirection,
    spectrumGraticuleIntensity: settings.spectrumGraticuleIntensity,
    spectrumPersistence: settings.spectrumPersistence,
    spectrumCrosshairsEnabled: settings.spectrumCrosshairsEnabled,
  };
}

export function sanitizeOpticalPresetPayload(
  raw: Partial<OpticalPresetPayload> | null | undefined,
): OpticalPresetPayload {
  const base = extractOpticalPresetPayload(DEFAULT_HUD_SETTINGS);
  if (!raw || typeof raw !== 'object') return base;
  return {
    ...base,
    ...raw,
  };
}

export function applyOpticalPresetToSettings(
  current: HudSettings,
  payload: OpticalPresetPayload,
): HudSettings {
  return {
    ...current,
    ...sanitizeOpticalPresetPayload(payload),
  };
}

export function buildStarterPresets(): UserOpticalPreset[] {
  const base = extractOpticalPresetPayload(DEFAULT_HUD_SETTINGS);
  const ts = 1700000000000;
  return [
    {
      id: 'starter-cryo-baseline',
      name: 'Cryo Lab Baseline',
      createdAt: ts,
      updatedAt: ts,
      isStarter: true,
      payload: { ...base },
    },
    {
      id: 'starter-amber-quantum',
      name: 'Amber Quantum Array',
      createdAt: ts + 1000,
      updatedAt: ts + 1000,
      isStarter: true,
      payload: {
        ...base,
        interfacePhosphorProfile: 'amber',
        quantumSuperposition: true,
        holoProjectionGrid: true,
        energyIntensity: 1.45,
        bloomIntensity: 0.62,
        particleDensity: 1.25,
        waterfallBloomTintPreset: 'amber',
        waterfallWaveformProfile: 'pulsar-chirp',
        waterfallBurnInEnabled: true,
        waterfallBurnInDecay: 0.85,
      },
    },
    {
      id: 'starter-uv-deep-scan',
      name: 'Ultraviolet Deep Scan',
      createdAt: ts + 2000,
      updatedAt: ts + 2000,
      isStarter: true,
      payload: {
        ...base,
        interfacePhosphorProfile: 'ultraviolet',
        quantumSuperposition: true,
        holoProjectionGrid: true,
        energyIntensity: 1.3,
        bloomIntensity: 0.56,
        animationSpeed: 1.25,
        waterfallBloomTintPreset: 'violet',
        waterfallWaveformProfile: 'gravitational-inspiral',
        waterfallPersistence: 0.9,
      },
    },
  ];
}

export function validatePresetName(rawName: string): {
  valid: boolean;
  trimmed: string;
  error: string | null;
} {
  const trimmed = rawName.trim().replace(/\s+/g, ' ');
  if (trimmed.length === 0) {
    return { valid: false, trimmed: '', error: 'Enter a preset name' };
  }
  if (trimmed.length > MAX_PRESET_NAME_LENGTH) {
    return {
      valid: false,
      trimmed: trimmed.slice(0, MAX_PRESET_NAME_LENGTH),
      error: `Name must be ${MAX_PRESET_NAME_LENGTH} characters or fewer`,
    };
  }
  return { valid: true, trimmed, error: null };
}

export function upsertUserPreset(
  presets: readonly UserOpticalPreset[],
  rawName: string,
  settings: HudSettings,
  nowMs = Date.now(),
): {
  presets: UserOpticalPreset[];
  saved: UserOpticalPreset | null;
  overwritten: boolean;
  error: string | null;
} {
  const check = validatePresetName(rawName);
  if (!check.valid) {
    return {
      presets: [...presets],
      saved: null,
      overwritten: false,
      error: check.error,
    };
  }

  const payload = extractOpticalPresetPayload(settings);
  const lower = check.trimmed.toLowerCase();
  const existingIdx = presets.findIndex((p) => p.name.toLowerCase() === lower);

  if (existingIdx >= 0) {
    const existing = presets[existingIdx];
    const updated: UserOpticalPreset = {
      ...existing,
      name: check.trimmed,
      updatedAt: nowMs,
      isStarter: false,
      payload,
    };
    const next = [...presets];
    next[existingIdx] = updated;
    return {
      presets: next,
      saved: updated,
      overwritten: true,
      error: null,
    };
  }

  const slug = check.trimmed
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 24);
  const created: UserOpticalPreset = {
    id: `preset-${slug || 'config'}-${nowMs.toString(36)}`,
    name: check.trimmed,
    createdAt: nowMs,
    updatedAt: nowMs,
    payload,
  };

  const next = [created, ...presets].slice(0, MAX_USER_PRESETS);
  return {
    presets: next,
    saved: created,
    overwritten: false,
    error: null,
  };
}

export function overwriteUserPresetById(
  presets: readonly UserOpticalPreset[],
  id: string,
  settings: HudSettings,
  nowMs = Date.now(),
): { presets: UserOpticalPreset[]; updated: UserOpticalPreset | null } {
  const idx = presets.findIndex((p) => p.id === id);
  if (idx < 0) return { presets: [...presets], updated: null };

  const updated: UserOpticalPreset = {
    ...presets[idx],
    updatedAt: nowMs,
    isStarter: false,
    payload: extractOpticalPresetPayload(settings),
  };
  const next = [...presets];
  next[idx] = updated;
  return { presets: next, updated };
}

export function deleteUserPreset(
  presets: readonly UserOpticalPreset[],
  id: string,
): UserOpticalPreset[] {
  return presets.filter((p) => p.id !== id);
}

export function isPresetMatchingSettings(
  payload: OpticalPresetPayload,
  settings: HudSettings,
): boolean {
  for (const key of OPTICAL_PRESET_KEYS) {
    const a = payload[key];
    const b = settings[key];
    if (typeof a === 'number' && typeof b === 'number') {
      if (Math.abs(a - b) > 1e-4) return false;
    } else if (a !== b) {
      return false;
    }
  }
  return true;
}

export function findMatchingPresetId(
  presets: readonly UserOpticalPreset[],
  settings: HudSettings,
): string | null {
  for (const preset of presets) {
    if (isPresetMatchingSettings(preset.payload, settings)) {
      return preset.id;
    }
  }
  return null;
}

export function serializeUserPresets(presets: readonly UserOpticalPreset[]): string {
  return JSON.stringify(presets);
}

export function parseUserPresets(raw: string | null): UserOpticalPreset[] {
  if (raw === null) {
    return buildStarterPresets();
  }
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return buildStarterPresets();
    const cleaned: UserOpticalPreset[] = [];
    for (const item of parsed) {
      if (!item || typeof item !== 'object') continue;
      const rec = item as Partial<UserOpticalPreset>;
      if (typeof rec.id !== 'string' || typeof rec.name !== 'string') continue;
      const nameCheck = validatePresetName(rec.name);
      if (!nameCheck.valid) continue;
      cleaned.push({
        id: rec.id,
        name: nameCheck.trimmed,
        createdAt: typeof rec.createdAt === 'number' ? rec.createdAt : Date.now(),
        updatedAt: typeof rec.updatedAt === 'number' ? rec.updatedAt : Date.now(),
        isStarter: Boolean(rec.isStarter),
        payload: sanitizeOpticalPresetPayload(rec.payload),
      });
      if (cleaned.length >= MAX_USER_PRESETS) break;
    }
    return cleaned;
  } catch {
    return buildStarterPresets();
  }
}

export function loadUserPresets(): UserOpticalPreset[] {
  if (typeof window === 'undefined') return buildStarterPresets();
  try {
    const raw = window.localStorage.getItem(USER_PRESETS_STORAGE_KEY);
    return parseUserPresets(raw);
  } catch {
    return buildStarterPresets();
  }
}

export function saveUserPresets(presets: readonly UserOpticalPreset[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(USER_PRESETS_STORAGE_KEY, serializeUserPresets(presets));
  } catch {
    // Ignore storage quota or private-mode exceptions
  }
}
