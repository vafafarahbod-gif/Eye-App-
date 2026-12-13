import {
  IrisRingPhotometricMeasurement,
  rgbToHex,
} from './irisPixelAnalysis';

/** Exact supplied 2048x2048 circular iris atlas plate geometry */
export const ATLAS_PLATE_SIZE = 2048;
export const ATLAS_CENTER_PX = {
  x: 1024,
  y: 1035,
} as const;
export const ATLAS_PHOTO_RADIUS_PX = 580;
export const ATLAS_OUTER_RADIUS_PX = 915;

export const ATLAS_CENTER_NORM = {
  x: ATLAS_CENTER_PX.x / ATLAS_PLATE_SIZE,
  y: ATLAS_CENTER_PX.y / ATLAS_PLATE_SIZE,
} as const;
export const ATLAS_PHOTO_RADIUS_NORM = ATLAS_PHOTO_RADIUS_PX / ATLAS_PLATE_SIZE;
export const ATLAS_OUTER_RADIUS_NORM = ATLAS_OUTER_RADIUS_PX / ATLAS_PLATE_SIZE;

/** Target outer atlas circle radius in stage [0..1] UV space so full circle stays visible with zero baked toolbar bleed */
export const ATLAS_STAGE_OUTER_RADIUS_NORM = 0.488;

/** Exact central iris photo radius in stage [0..1] UV space (matches 580 / 915 of the atlas outer circle) */
export const ATLAS_STAGE_PHOTO_RADIUS_NORM =
  ATLAS_STAGE_OUTER_RADIUS_NORM * (ATLAS_PHOTO_RADIUS_PX / ATLAS_OUTER_RADIUS_PX);

/** Scale factor mapping stage offset (stageImg - 0.5) into 2048px plate normalized offset */
export const ATLAS_PLATE_UV_SCALE = ATLAS_OUTER_RADIUS_NORM / ATLAS_STAGE_OUTER_RADIUS_NORM;

export type IrisViewMode = 'rgb' | 'infrared' | 'spectral' | 'topography';
export type SpectralChannelMode = 'r' | 'g' | 'b' | 'lum' | 'rb';
export type IrisToolMode = 'analyze' | 'loupe' | 'caliper' | 'target' | 'lacunae' | 'ring' | 'flag';
export type IrisPhotoSourceKind = 'reference' | 'upload' | 'infrared';

export interface CustomIrisFraming {
  /** Horizontal center shift in normalized iris units [-0.45..0.45] */
  offsetX: number;
  /** Vertical center shift in normalized iris units [-0.45..0.45] */
  offsetY: number;
  /** Zoom multiplier [0.5..3.0] */
  scale: number;
}

export const DEFAULT_CUSTOM_IRIS_FRAMING: CustomIrisFraming = {
  offsetX: 0,
  offsetY: 0,
  scale: 1,
};

export interface AnatomicalClockSector {
  /** Clock hour 12, 1..11 */
  hour: number;
  /** Center angle in degrees where 0° is 12:00 and increases clockwise */
  centerDeg: number;
  startDeg: number;
  endDeg: number;
  /** Historical bilingual reference chart labels (English & Persian; strictly non-diagnostic) */
  labelEn: string;
  labelFa: string;
  clockFa: string;
  regionCode: string;
  notes: string;
  notesFa: string;
}

export const ANATOMICAL_CLOCK_SECTORS: AnatomicalClockSector[] = [
  {
    hour: 12,
    centerDeg: 0,
    startDeg: -15,
    endDeg: 15,
    labelEn: 'Superior Apex / Crown',
    labelFa: 'قلهٔ فوقانی / تاج',
    clockFa: '۱۲:۰۰',
    regionCode: 'SEC-12',
    notes: 'Historical chart reference sector at 12:00 (345°–15°). Visual topographic map label only.',
    notesFa: 'بخش مرجع نقشهٔ تاریخی در ساعت ۱۲:۰۰ (۳۴۵ تا ۱۵ درجه). صرفاً برچسب توپوگرافی بصری.',
  },
  {
    hour: 1,
    centerDeg: 30,
    startDeg: 15,
    endDeg: 45,
    labelEn: 'Upper Radial Arc I',
    labelFa: 'قوس شعاعی فوقانی یکم',
    clockFa: '۰۱:۰۰',
    regionCode: 'SEC-01',
    notes: 'Historical chart reference sector at 1:00 (15°–45°). Visual topographic map label only.',
    notesFa: 'بخش مرجع نقشهٔ تاریخی در ساعت ۰۱:۰۰ (۱۵ تا ۴۵ درجه). صرفاً برچسب توپوگرافی بصری.',
  },
  {
    hour: 2,
    centerDeg: 60,
    startDeg: 45,
    endDeg: 75,
    labelEn: 'Upper Lateral Band II',
    labelFa: 'نوار جانبی فوقانی دوم',
    clockFa: '۰۲:۰۰',
    regionCode: 'SEC-02',
    notes: 'Historical chart reference sector at 2:00 (45°–75°). Visual topographic map label only.',
    notesFa: 'بخش مرجع نقشهٔ تاریخی در ساعت ۰۲:۰۰ (۴۵ تا ۷۵ درجه). صرفاً برچسب توپوگرافی بصری.',
  },
  {
    hour: 3,
    centerDeg: 90,
    startDeg: 75,
    endDeg: 105,
    labelEn: 'Horizontal Meridian East',
    labelFa: 'نصف‌النهار افقی شرقی',
    clockFa: '۰۳:۰۰',
    regionCode: 'SEC-03',
    notes: 'Historical chart reference sector at 3:00 (75°–105°). Visual topographic map label only.',
    notesFa: 'بخش مرجع نقشهٔ تاریخی در ساعت ۰۳:۰۰ (۷۵ تا ۱۰۵ درجه). صرفاً برچسب توپوگرافی بصری.',
  },
  {
    hour: 4,
    centerDeg: 120,
    startDeg: 105,
    endDeg: 135,
    labelEn: 'Lower Lateral Band IV',
    labelFa: 'نوار جانبی تحتانی چهارم',
    clockFa: '۰۴:۰۰',
    regionCode: 'SEC-04',
    notes: 'Historical chart reference sector at 4:00 (105°–135°). Visual topographic map label only.',
    notesFa: 'بخش مرجع نقشهٔ تاریخی در ساعت ۰۴:۰۰ (۱۰۵ تا ۱۳۵ درجه). صرفاً برچسب توپوگرافی بصری.',
  },
  {
    hour: 5,
    centerDeg: 150,
    startDeg: 135,
    endDeg: 165,
    labelEn: 'Inferior Oblique Arc V',
    labelFa: 'قوس مایل تحتانی پنجم',
    clockFa: '۰۵:۰۰',
    regionCode: 'SEC-05',
    notes: 'Historical chart reference sector at 5:00 (135°–165°). Visual topographic map label only.',
    notesFa: 'بخش مرجع نقشهٔ تاریخی در ساعت ۰۵:۰۰ (۱۳۵ تا ۱۶۵ درجه). صرفاً برچسب توپوگرافی بصری.',
  },
  {
    hour: 6,
    centerDeg: 180,
    startDeg: 165,
    endDeg: 195,
    labelEn: 'Inferior Base Meridian',
    labelFa: 'نصف‌النهار قاعده‌ای تحتانی',
    clockFa: '۰۶:۰۰',
    regionCode: 'SEC-06',
    notes: 'Historical chart reference sector at 6:00 (165°–195°). Visual topographic map label only.',
    notesFa: 'بخش مرجع نقشهٔ تاریخی در ساعت ۰۶:۰۰ (۱۶۵ تا ۱۹۵ درجه). صرفاً برچسب توپوگرافی بصری.',
  },
  {
    hour: 7,
    centerDeg: 210,
    startDeg: 195,
    endDeg: 225,
    labelEn: 'Inferior Oblique Arc VII',
    labelFa: 'قوس مایل تحتانی هفتم',
    clockFa: '۰۷:۰۰',
    regionCode: 'SEC-07',
    notes: 'Historical chart reference sector at 7:00 (195°–225°). Visual topographic map label only.',
    notesFa: 'بخش مرجع نقشهٔ تاریخی در ساعت ۰۷:۰۰ (۱۹۵ تا ۲۲۵ درجه). صرفاً برچسب توپوگرافی بصری.',
  },
  {
    hour: 8,
    centerDeg: 240,
    startDeg: 225,
    endDeg: 255,
    labelEn: 'Lower Lateral Band VIII',
    labelFa: 'نوار جانبی تحتانی هشتم',
    clockFa: '۰۸:۰۰',
    regionCode: 'SEC-08',
    notes: 'Historical chart reference sector at 8:00 (225°–255°). Visual topographic map label only.',
    notesFa: 'بخش مرجع نقشهٔ تاریخی در ساعت ۰۸:۰۰ (۲۲۵ تا ۲۵۵ درجه). صرفاً برچسب توپوگرافی بصری.',
  },
  {
    hour: 9,
    centerDeg: 270,
    startDeg: 255,
    endDeg: 285,
    labelEn: 'Horizontal Meridian West',
    labelFa: 'نصف‌النهار افقی غربی',
    clockFa: '۰۹:۰۰',
    regionCode: 'SEC-09',
    notes: 'Historical chart reference sector at 9:00 (255°–285°). Visual topographic map label only.',
    notesFa: 'بخش مرجع نقشهٔ تاریخی در ساعت ۰۹:۰۰ (۲۵۵ تا ۲۸۵ درجه). صرفاً برچسب توپوگرافی بصری.',
  },
  {
    hour: 10,
    centerDeg: 300,
    startDeg: 285,
    endDeg: 315,
    labelEn: 'Upper Lateral Band X',
    labelFa: 'نوار جانبی فوقانی دهم',
    clockFa: '۱۰:۰۰',
    regionCode: 'SEC-10',
    notes: 'Historical chart reference sector at 10:00 (285°–315°). Visual topographic map label only.',
    notesFa: 'بخش مرجع نقشهٔ تاریخی در ساعت ۱۰:۰۰ (۲۸۵ تا ۳۱۵ درجه). صرفاً برچسب توپوگرافی بصری.',
  },
  {
    hour: 11,
    centerDeg: 330,
    startDeg: 315,
    endDeg: 345,
    labelEn: 'Upper Radial Arc XI',
    labelFa: 'قوس شعاعی فوقانی یازدهم',
    clockFa: '۱۱:۰۰',
    regionCode: 'SEC-11',
    notes: 'Historical chart reference sector at 11:00 (315°–345°). Visual topographic map label only.',
    notesFa: 'بخش مرجع نقشهٔ تاریخی در ساعت ۱۱:۰۰ (۳۱۵ تا ۳۴۵ درجه). صرفاً برچسب توپوگرافی بصری.',
  },
];

export interface IrisRingZone {
  id: string;
  zoneCode: string;
  /** Normalized inner/outer radius as fraction of central iris radius [0..1] */
  innerRadiusNorm: number;
  outerRadiusNorm: number;
  labelEn: string;
  labelFa: string;
  notesEn: string;
  notesFa: string;
}

/**
 * Concentric circular optical reference ring zones from central pupil outward to the limbal rim.
 * Strictly optical/topographic reference nomenclature — zero medical or behavioral claims.
 */
export const IRIS_RING_ZONES: IrisRingZone[] = [
  {
    id: 'ring-pupillary-margin',
    zoneCode: 'Z1',
    innerRadiusNorm: 0.0,
    outerRadiusNorm: 0.24,
    labelEn: 'Pupillary Aperture & Margin',
    labelFa: 'دهانه و حاشیهٔ مردمک',
    notesEn: 'Central aperture and inner pigmented pupillary ruff (0%–24% R). Optical reference only.',
    notesFa: 'دهانهٔ مرکزی و لبهٔ درونی مردمک (۰ تا ۲۴ درصد شعاع). صرفاً مرجع بصری.',
  },
  {
    id: 'ring-inner-pupillary',
    zoneCode: 'Z2',
    innerRadiusNorm: 0.24,
    outerRadiusNorm: 0.38,
    labelEn: 'Inner Pupillary Band',
    labelFa: 'حلقهٔ درونی مردمکی',
    notesEn: 'Inner radial fibers between the pupillary border and collarette ridge (24%–38% R).',
    notesFa: 'رشته‌های شعاعی درونی میان لبهٔ مردمک و حلقهٔ کولارت (۲۴ تا ۳۸ درصد شعاع).',
  },
  {
    id: 'ring-collarette',
    zoneCode: 'Z3',
    innerRadiusNorm: 0.38,
    outerRadiusNorm: 0.50,
    labelEn: 'Collarette / Autonomic Wreath',
    labelFa: 'حلقهٔ کولارت / طوق میانی',
    notesEn: 'Circumferential wavy ridge separating inner pupillary and ciliary zones (38%–50% R).',
    notesFa: 'برجستگی موج‌دار پیرامونی بین ناحیهٔ مردمکی و مژگانی (۳۸ تا ۵۰ درصد شعاع).',
  },
  {
    id: 'ring-inner-ciliary',
    zoneCode: 'Z4',
    innerRadiusNorm: 0.50,
    outerRadiusNorm: 0.68,
    labelEn: 'Inner Ciliary Band',
    labelFa: 'نوار مژگانی درونی',
    notesEn: 'Mid-stromal radial trabeculae and crypt band (50%–68% R). Optical reference only.',
    notesFa: 'نوار میانی الیاف شعاعی و حفره‌های استرومایی (۵۰ تا ۶۸ درصد شعاع).',
  },
  {
    id: 'ring-outer-ciliary',
    zoneCode: 'Z5',
    innerRadiusNorm: 0.68,
    outerRadiusNorm: 0.86,
    labelEn: 'Outer Ciliary Band',
    labelFa: 'نوار مژگانی بیرونی',
    notesEn: 'Outer stromal fibers and concentric contraction furrow zone (68%–86% R).',
    notesFa: 'الیاف بیرونی استروما و ناحیهٔ شیارهای انقباضی هم‌مرکز (۶۸ تا ۸۶ درصد شعاع).',
  },
  {
    id: 'ring-limbal-rim',
    zoneCode: 'Z6',
    innerRadiusNorm: 0.86,
    outerRadiusNorm: 1.0,
    labelEn: 'Limbal Rim / Peripheral Border',
    labelFa: 'حاشیهٔ لیمبال / مرز محیطی',
    notesEn: 'Outer peripheral transition border adjacent to the sclera (86%–100% R).',
    notesFa: 'مرز گذار محیطی بیرونی در مجاورت صلبیه (۸۶ تا ۱۰۰ درصد شعاع).',
  },
];

export interface RingZonePhotometryResult {
  zoneId: string;
  sampleCount: number;
  meanHex: string;
  meanRgb: { r: number; g: number; b: number };
  meanLuminancePct: number;
}

export interface RayidLegendEntry {
  id: string;
  name: string;
  nameFa: string;
  visualFeature: string;
  visualFeatureFa: string;
  morphologyNote: string;
}

/**
 * Historical Rayid visual pattern taxonomy reference.
 * Strictly limited to optical fiber/pigment morphology terminology — zero personality,
 * behavioral, or medical claims.
 */
export const RAYID_HISTORICAL_LEGEND: RayidLegendEntry[] = [
  {
    id: 'jewel',
    name: 'Jewel (Pigment Spots)',
    nameFa: 'گوهر (لکه‌های رنگدانه‌ای)',
    visualFeature: 'Localized discrete melanin freckles or amber/ochre flecks across stromal fibers.',
    visualFeatureFa: 'نقاط یا لکه‌های گسستهٔ رنگدانه‌ای کهربایی یا قهوه‌ای بر روی الیاف استروما.',
    morphologyNote: 'Catalogued visually by spot density, hue contrast, and radial distance from the collarette.',
  },
  {
    id: 'flower',
    name: 'Flower (Curved Lacunae)',
    nameFa: 'گلبرگ (حفره‌های خمیده)',
    visualFeature: 'Rounded or petal-shaped openings where radial stromal fibers separate and arch outward.',
    visualFeatureFa: 'گشودگی‌های گرد یا گلبرگ‌مانند که در آن الیاف شعاعی از هم فاصله می‌گیرند.',
    morphologyNote: 'Observed by contour curvature, border luminance contrast, and angular sector placement.',
  },
  {
    id: 'stream',
    name: 'Stream (Uniform Fibers)',
    nameFa: 'جریان (الیاف یکنواخت)',
    visualFeature: 'Predominantly straight, densely packed radial fibers with minimal pigment flecking or open crypts.',
    visualFeatureFa: 'الیاف شعاعی عمدتاً مستقیم و متراکم با حداقل لکهٔ رنگدانه‌ای یا گشودگی باز.',
    morphologyNote: 'Characterized by even radial texture frequency and smooth circumferential luminance gradients.',
  },
  {
    id: 'shaker',
    name: 'Shaker (Combined Pattern)',
    nameFa: 'ترکیبی (الگوی مختلط)',
    visualFeature: 'Co-occurrence of discrete pigment flecks alongside curved stromal openings within the same iris ring.',
    visualFeatureFa: 'حضور هم‌زمان لکه‌های رنگدانه‌ای گسسته و گشودگی‌های خمیدهٔ استرومایی در یک حلقه.',
    morphologyNote: 'Recorded visually by documenting both local pigment marks and lacunae contours separately.',
  },
];

export interface IrisPointNorm {
  /** Normalized X in central iris space [-1..1], 0 = center */
  nx: number;
  /** Normalized Y in central iris space [-1..1], 0 = center, +Y down */
  ny: number;
}

export interface TargetAnnotation {
  id: string;
  kind: 'target';
  label: string;
  point: IrisPointNorm;
  clockLabel: string;
  radialPct: number;
  sampleHex?: string;
  sampleLumPct?: number;
  flagged: boolean;
  note: string;
}

export interface CaliperAnnotation {
  id: string;
  kind: 'caliper';
  label: string;
  p1: IrisPointNorm;
  p2: IrisPointNorm;
  distancePx: number;
  diameterPct: number;
  angleDeg: number;
  flagged: boolean;
  note: string;
}

export interface LacunaeAnnotation {
  id: string;
  kind: 'lacunae';
  label: string;
  center: IrisPointNorm;
  rx: number;
  ry: number;
  rotationDeg: number;
  clockLabel: string;
  flagged: boolean;
  note: string;
}

export interface RingAnnotation {
  id: string;
  kind: 'ring';
  label: string;
  /** Normalized radius relative to central iris photo radius [0.12..0.98] */
  radiusNorm: number;
  radiusPx: number;
  flagged: boolean;
  note: string;
}

export type IrisAnnotation =
  | TargetAnnotation
  | CaliperAnnotation
  | LacunaeAnnotation
  | RingAnnotation;

export interface RgbChannelPhotometry {
  rMean: number;
  gMean: number;
  bMean: number;
  rStd: number;
  gStd: number;
  bStd: number;
  rbRatio: number;
}

export interface SectorPhotometryResult {
  hour: number;
  sampleCount: number;
  meanHex: string;
  meanRgb: { r: number; g: number; b: number };
  meanLuminancePct: number;
}

export function clampFraming(framing: Partial<CustomIrisFraming>): CustomIrisFraming {
  return {
    offsetX: Math.max(-0.45, Math.min(0.45, Number(framing.offsetX ?? 0))),
    offsetY: Math.max(-0.45, Math.min(0.45, Number(framing.offsetY ?? 0))),
    scale: Math.max(0.5, Math.min(3.0, Number(framing.scale ?? 1))),
  };
}

/**
 * Maps a top-down stage coordinate [0..1] into the 2048px reference atlas plate UV [0..1].
 * Returns `insideAtlas` (true when inside r <= 915px, masking baked top/bottom toolbars)
 * and `insidePhoto` (true when inside r <= 580px central iris photo).
 */
export function stageNormToAtlasPlate(stageX: number, stageY: number): {
  plateX: number;
  plateY: number;
  stageRadius: number;
  insideAtlas: boolean;
  insidePhoto: boolean;
} {
  const dx = stageX - 0.5;
  const dy = stageY - 0.5;
  const stageRadius = Math.hypot(dx, dy);
  return {
    plateX: ATLAS_CENTER_NORM.x + dx * ATLAS_PLATE_UV_SCALE,
    plateY: ATLAS_CENTER_NORM.y + dy * ATLAS_PLATE_UV_SCALE,
    stageRadius,
    insideAtlas: stageRadius <= ATLAS_STAGE_OUTER_RADIUS_NORM + 1e-6,
    insidePhoto: stageRadius <= ATLAS_STAGE_PHOTO_RADIUS_NORM + 1e-6,
  };
}

/**
 * Converts a top-down stage coordinate [0..1] to normalized central iris coordinates [-1..1].
 */
export function stageNormToIrisNorm(stageX: number, stageY: number): IrisPointNorm {
  return {
    nx: (stageX - 0.5) / ATLAS_STAGE_PHOTO_RADIUS_NORM,
    ny: (stageY - 0.5) / ATLAS_STAGE_PHOTO_RADIUS_NORM,
  };
}

/**
 * Converts normalized central iris coordinates [-1..1] to top-down stage [0..1] and 1000x1000 SVG coordinates.
 */
export function irisNormToStageNorm(nx: number, ny: number): {
  stageX: number;
  stageY: number;
  svgX: number;
  svgY: number;
} {
  const stageX = 0.5 + nx * ATLAS_STAGE_PHOTO_RADIUS_NORM;
  const stageY = 0.5 + ny * ATLAS_STAGE_PHOTO_RADIUS_NORM;
  return {
    stageX,
    stageY,
    svgX: stageX * 1000,
    svgY: stageY * 1000,
  };
}

/**
 * Computes clockwise angle from 12:00 (0..360°), clock hour (1..12), and human-readable clock label (e.g. "02:30").
 */
export function irisNormToClockPosition(nx: number, ny: number): {
  angleDeg: number;
  hour: number;
  clockLabel: string;
  radialNorm: number;
  radialPct: number;
} {
  const radialNorm = Math.hypot(nx, ny);
  // Screen space: +X right, +Y down. 12:00 is (0, -1).
  const rawDeg = (Math.atan2(nx, -ny) * 180) / Math.PI;
  const angleDeg = ((rawDeg % 360) + 360) % 360;
  const totalMinutes = Math.round((angleDeg / 360) * 720) % 720;
  const rawHour = Math.floor(totalMinutes / 60);
  const hourNum = rawHour === 0 ? 12 : rawHour;
  const minutes = totalMinutes % 60;
  const nearestSectorHour = ((Math.floor(((angleDeg + 15) % 360) / 30) % 12) || 12);

  return {
    angleDeg: Number(angleDeg.toFixed(1)),
    hour: nearestSectorHour,
    clockLabel: `${String(hourNum).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`,
    radialNorm,
    radialPct: Number(Math.min(100, radialNorm * 100).toFixed(1)),
  };
}

/**
 * Computes exact two-point pixel caliper distance in 2048px reference plate pixels (where central
 * iris radius = 580px, diameter = 1160px), percentage of iris diameter, and angle in degrees.
 */
export function computeCaliperMeasurement(
  p1: IrisPointNorm,
  p2: IrisPointNorm,
): { distancePx: number; diameterPct: number; angleDeg: number } {
  const dx = p2.nx - p1.nx;
  const dy = p2.ny - p1.ny;
  const distNormRadius = Math.hypot(dx, dy);
  const distancePx = Number((distNormRadius * ATLAS_PHOTO_RADIUS_PX).toFixed(1));
  const diameterPct = Number(((distNormRadius * 0.5) * 100).toFixed(1));
  const angleDeg = Number(((((Math.atan2(dy, dx) * 180) / Math.PI) % 360 + 360) % 360).toFixed(1));
  return { distancePx, diameterPct, angleDeg };
}

/**
 * Maps a normalized central iris point [-1..1] into top-down UV [0..1] of an uploaded/IR image
 * with cover-fit aspect handling and operator center/scale framing adjustments.
 */
export function mapIrisNormToCustomImageUv(
  nx: number,
  ny: number,
  imageWidth: number,
  imageHeight: number,
  framing: CustomIrisFraming = DEFAULT_CUSTOM_IRIS_FRAMING,
): { u: number; v: number } {
  const safeW = Math.max(1, imageWidth);
  const safeH = Math.max(1, imageHeight);
  const aspect = safeW / safeH;
  // Cover-fit: shrink the longer axis UV span so the shorter axis fits cleanly to [-1..1]
  const scaleX = aspect > 1 ? 1 / aspect : 1;
  const scaleY = aspect < 1 ? aspect : 1;
  const f = clampFraming(framing);
  const u = 0.5 + ((nx * 0.5) / f.scale - f.offsetX) * scaleX;
  const v = 0.5 + ((ny * 0.5) / f.scale - f.offsetY) * scaleY;
  return { u, v };
}

export function toggleAnnotationFlag(
  annotations: IrisAnnotation[],
  id: string,
): IrisAnnotation[] {
  return annotations.map((item) =>
    item.id === id ? { ...item, flagged: !item.flagged } : item,
  );
}

/**
 * Computes per-channel R/G/B mean, standard deviation, and R/B ratio strictly on the
 * clean central iris RGBA buffer (excluding dark pupil and outer border).
 */
export function computeIrisChannelPhotometry(
  rgba: Uint8ClampedArray,
  width: number,
  height: number,
  innerRadiusNorm = 0.16,
  outerRadiusNorm = 0.47,
): RgbChannelPhotometry | null {
  if (width <= 0 || height <= 0 || rgba.length < width * height * 4) return null;
  const cx = width * 0.5;
  const cy = height * 0.5;
  const minSide = Math.min(width, height);
  const rInSq = Math.pow(minSide * innerRadiusNorm, 2);
  const rOutSq = Math.pow(minSide * outerRadiusNorm, 2);

  let sR = 0;
  let sG = 0;
  let sB = 0;
  let sR2 = 0;
  let sG2 = 0;
  let sB2 = 0;
  let n = 0;

  for (let y = 0; y < height; y++) {
    const dy = y - cy;
    const dy2 = dy * dy;
    for (let x = 0; x < width; x++) {
      const dx = x - cx;
      const d2 = dx * dx + dy2;
      if (d2 < rInSq || d2 > rOutSq) continue;
      const idx = (y * width + x) * 4;
      if (rgba[idx + 3] < 128) continue;
      const r = rgba[idx];
      const g = rgba[idx + 1];
      const b = rgba[idx + 2];
      const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
      if (lum < 10 || lum > 246) continue;
      sR += r;
      sG += g;
      sB += b;
      sR2 += r * r;
      sG2 += g * g;
      sB2 += b * b;
      n++;
    }
  }

  if (n === 0) return null;
  const mR = sR / n;
  const mG = sG / n;
  const mB = sB / n;
  return {
    rMean: Number(mR.toFixed(1)),
    gMean: Number(mG.toFixed(1)),
    bMean: Number(mB.toFixed(1)),
    rStd: Number(Math.sqrt(Math.max(0, sR2 / n - mR * mR)).toFixed(1)),
    gStd: Number(Math.sqrt(Math.max(0, sG2 / n - mG * mG)).toFixed(1)),
    bStd: Number(Math.sqrt(Math.max(0, sB2 / n - mB * mB)).toFixed(1)),
    rbRatio: Number((mR / Math.max(1, mB)).toFixed(2)),
  };
}

/**
 * Computes real local photometry inside a single 30° clock sector (hour 1..12)
 * strictly from the clean central iris RGBA buffer.
 */
export function computeClockSectorPhotometry(
  rgba: Uint8ClampedArray,
  width: number,
  height: number,
  hour: number,
  innerRadiusNorm = 0.16,
  outerRadiusNorm = 0.47,
): SectorPhotometryResult | null {
  if (width <= 0 || height <= 0 || rgba.length < width * height * 4) return null;
  const normalizedHour = ((Math.round(hour) % 12) + 12) % 12 || 12;
  const centerDeg = (normalizedHour % 12) * 30;
  const cx = width * 0.5;
  const cy = height * 0.5;
  const minSide = Math.min(width, height);
  const rInSq = Math.pow(minSide * innerRadiusNorm, 2);
  const rOutSq = Math.pow(minSide * outerRadiusNorm, 2);

  let sR = 0;
  let sG = 0;
  let sB = 0;
  let sLum = 0;
  let n = 0;

  for (let y = 0; y < height; y++) {
    const dy = y - cy;
    const dy2 = dy * dy;
    for (let x = 0; x < width; x++) {
      const dx = x - cx;
      const d2 = dx * dx + dy2;
      if (d2 < rInSq || d2 > rOutSq) continue;
      const rawDeg = (Math.atan2(dx, -dy) * 180) / Math.PI;
      const deg = ((rawDeg % 360) + 360) % 360;
      let delta = Math.abs(deg - centerDeg);
      if (delta > 180) delta = 360 - delta;
      if (delta > 15) continue;

      const idx = (y * width + x) * 4;
      if (rgba[idx + 3] < 128) continue;
      const r = rgba[idx];
      const g = rgba[idx + 1];
      const b = rgba[idx + 2];
      const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
      if (lum < 10 || lum > 246) continue;
      sR += r;
      sG += g;
      sB += b;
      sLum += lum;
      n++;
    }
  }

  if (n === 0) return null;
  const r = Math.round(sR / n);
  const g = Math.round(sG / n);
  const b = Math.round(sB / n);
  return {
    hour: normalizedHour,
    sampleCount: n,
    meanHex: rgbToHex(r, g, b),
    meanRgb: { r, g, b },
    meanLuminancePct: Number((((sLum / n) / 255) * 100).toFixed(1)),
  };
}

/**
 * Computes real local photometry inside a concentric iris ring zone strictly from the
 * clean central iris RGBA buffer.
 */
export function computeRingZonePhotometry(
  rgba: Uint8ClampedArray,
  width: number,
  height: number,
  zone: IrisRingZone,
): RingZonePhotometryResult | null {
  if (width <= 0 || height <= 0 || rgba.length < width * height * 4) return null;
  const cx = width * 0.5;
  const cy = height * 0.5;
  const radiusMax = Math.min(width, height) * 0.5;
  const rInSq = Math.pow(radiusMax * zone.innerRadiusNorm, 2);
  const rOutSq = Math.pow(radiusMax * zone.outerRadiusNorm, 2);

  let sR = 0;
  let sG = 0;
  let sB = 0;
  let sLum = 0;
  let n = 0;

  for (let y = 0; y < height; y++) {
    const dy = y - cy;
    const dy2 = dy * dy;
    for (let x = 0; x < width; x++) {
      const dx = x - cx;
      const d2 = dx * dx + dy2;
      if (d2 < rInSq || d2 > rOutSq) continue;
      const idx = (y * width + x) * 4;
      if (rgba[idx + 3] < 128) continue;
      const r = rgba[idx];
      const g = rgba[idx + 1];
      const b = rgba[idx + 2];
      const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
      // Allow dark pupil samples when specifically inspecting Z1 pupillary aperture
      if (zone.innerRadiusNorm > 0 && (lum < 8 || lum > 248)) continue;
      sR += r;
      sG += g;
      sB += b;
      sLum += lum;
      n++;
    }
  }

  if (n === 0) return null;
  const r = Math.round(sR / n);
  const g = Math.round(sG / n);
  const b = Math.round(sB / n);
  return {
    zoneId: zone.id,
    sampleCount: n,
    meanHex: rgbToHex(r, g, b),
    meanRgb: { r, g, b },
    meanLuminancePct: Number((((sLum / n) / 255) * 100).toFixed(1)),
  };
}

export interface IrisExportPayload {
  schemaVersion: '1.0';
  exportedAtIso: string;
  disclaimer: string;
  plateGeometry: {
    plateSizePx: number;
    centerPx: { x: number; y: number };
    photoRadiusPx: number;
    atlasOuterRadiusPx: number;
  };
  source: {
    kind: IrisPhotoSourceKind;
    fileName: string | null;
    framing: CustomIrisFraming;
    viewMode: IrisViewMode;
    spectralChannel: SpectralChannelMode;
  };
  photometry: IrisRingPhotometricMeasurement | null;
  channelStats: RgbChannelPhotometry | null;
  selectedSector: {
    sector: AnatomicalClockSector;
    photometry: SectorPhotometryResult | null;
  } | null;
  selectedRingZone: {
    zone: IrisRingZone;
    photometry: RingZonePhotometryResult | null;
  } | null;
  annotations: IrisAnnotation[];
}

export function buildIrisExportPayload(params: {
  sourceKind: IrisPhotoSourceKind;
  fileName: string | null;
  framing: CustomIrisFraming;
  viewMode: IrisViewMode;
  spectralChannel: SpectralChannelMode;
  photometry: IrisRingPhotometricMeasurement | null;
  channelStats: RgbChannelPhotometry | null;
  selectedSectorHour: number | null;
  selectedSectorPhotometry: SectorPhotometryResult | null;
  selectedRingZoneId?: string | null;
  selectedRingZonePhotometry?: RingZonePhotometryResult | null;
  annotations: IrisAnnotation[];
  nowIso?: string;
}): IrisExportPayload {
  const sector =
    params.selectedSectorHour !== null
      ? ANATOMICAL_CLOCK_SECTORS.find((s) => s.hour === params.selectedSectorHour) ?? null
      : null;
  const ringZone =
    params.selectedRingZoneId
      ? IRIS_RING_ZONES.find((z) => z.id === params.selectedRingZoneId) ?? null
      : null;

  return {
    schemaVersion: '1.0',
    exportedAtIso: params.nowIso ?? new Date().toISOString(),
    disclaimer:
      'Local optical photometry and manual visual annotations only. No medical, diagnostic, or behavioral inference.',
    plateGeometry: {
      plateSizePx: ATLAS_PLATE_SIZE,
      centerPx: { ...ATLAS_CENTER_PX },
      photoRadiusPx: ATLAS_PHOTO_RADIUS_PX,
      atlasOuterRadiusPx: ATLAS_OUTER_RADIUS_PX,
    },
    source: {
      kind: params.sourceKind,
      fileName: params.fileName,
      framing: clampFraming(params.framing),
      viewMode: params.viewMode,
      spectralChannel: params.spectralChannel,
    },
    photometry: params.photometry,
    channelStats: params.channelStats,
    selectedSector: sector
      ? {
          sector,
          photometry: params.selectedSectorPhotometry,
        }
      : null,
    selectedRingZone: ringZone
      ? {
          zone: ringZone,
          photometry: params.selectedRingZonePhotometry ?? null,
        }
      : null,
    annotations: params.annotations,
  };
}
