import {
  CustomIrisFraming,
  IrisAnnotation,
  IrisPhotoSourceKind,
  IrisViewMode,
  RgbChannelPhotometry,
  SectorPhotometryResult,
  SpectralChannelMode,
} from './irisAtlasGeometry';
import { IrisRingPhotometricMeasurement } from './irisPixelAnalysis';

export type NavSectionId =
  | 'dashboard'
  | 'interactive-analysis'
  | 'patient-records'
  | 'imaging-tools'
  | 'report-generator'
  | 'settings';

export type ImagingModeId = 'rgb' | 'infrared' | 'spectral' | 'rayid' | 'topography';

export type EyeSide = 'OD' | 'OS';

export type ChartLanguageMode = 'bilingual' | 'en' | 'fa';

export interface ClinicalSectorSpec {
  hour: number;
  clockText: string;
  centerDeg: number;
  startDeg: number;
  endDeg: number;
  titleEn: string;
  bracketTag: string;
  titleFa: string;
  zoneTitle: string;
  shortFindingTitle: string;
  findingNote: string;
  statusTag: string;
  severity: 'normal' | 'mild' | 'elevated';
  integrityPct: number;
  baselineStress: number;
}

/**
 * 12-Sector Bilingual Clinical Iridology Map (Denny Johnson & Bernard Jensen Standards)
 * Exact correspondence to the circular iridology chart layout.
 */
export const CLINICAL_SECTORS: ClinicalSectorSpec[] = [
  {
    hour: 12,
    clockText: '12:00',
    centerDeg: 0,
    startDeg: -15,
    endDeg: 15,
    titleEn: 'BRAIN & HEAD · CEREBRUM',
    bracketTag: '[VISION / THOUGHT]',
    titleFa: 'مغز و سر',
    zoneTitle: 'Zone 12 (Cerebrum)',
    shortFindingTitle: '12:00 Cerebrum',
    findingNote: 'Normal mental clarity',
    statusTag: '[Normal]',
    severity: 'normal',
    integrityPct: 98.2,
    baselineStress: 24,
  },
  {
    hour: 1,
    clockText: '1:00',
    centerDeg: 30,
    startDeg: 15,
    endDeg: 45,
    titleEn: 'FACE & SINUSES',
    bracketTag: '[DIGESTION]',
    titleFa: 'صورت و سینوس‌ها',
    zoneTitle: 'Zone 1 (Stomach)',
    shortFindingTitle: '1:00 Stomach Zone',
    findingNote: 'Active digestive reflex',
    statusTag: 'Mild Stress',
    severity: 'mild',
    integrityPct: 98.4,
    baselineStress: 68,
  },
  {
    hour: 2,
    clockText: '2:00',
    centerDeg: 60,
    startDeg: 45,
    endDeg: 75,
    titleEn: 'THROAT & VOCAL CORDS',
    bracketTag: '[COMMUNICATION]',
    titleFa: 'گلو و تارهای صوتی',
    zoneTitle: 'Zone 2 (Throat)',
    shortFindingTitle: '2:00 Throat / Thyroid',
    findingNote: 'Clear vocal & cervical tone',
    statusTag: '[Normal]',
    severity: 'normal',
    integrityPct: 95.6,
    baselineStress: 38,
  },
  {
    hour: 3,
    clockText: '3:00',
    centerDeg: 90,
    startDeg: 75,
    endDeg: 105,
    titleEn: 'BRONCHIALS & LUNGS',
    bracketTag: '[RESPIRATION]',
    titleFa: 'ریه و برونش‌ها',
    zoneTitle: 'Zone 3 (Bronchials)',
    shortFindingTitle: '3:00 Bronchials / Lung',
    findingNote: 'Clean, minor congestion index',
    statusTag: '[Normal]',
    severity: 'normal',
    integrityPct: 94.1,
    baselineStress: 44,
  },
  {
    hour: 4,
    clockText: '4:00',
    centerDeg: 120,
    startDeg: 105,
    endDeg: 135,
    titleEn: 'THORAX · UPPER BACK',
    bracketTag: '[EMOTION]',
    titleFa: 'قفسه سینه و قلب',
    zoneTitle: 'Zone 4 (Thorax)',
    shortFindingTitle: '4:00 Thorax / Heart',
    findingNote: 'Steady autonomic rhythm',
    statusTag: '[Normal]',
    severity: 'normal',
    integrityPct: 96.0,
    baselineStress: 32,
  },
  {
    hour: 5,
    clockText: '5:00',
    centerDeg: 150,
    startDeg: 135,
    endDeg: 165,
    titleEn: 'LIVER & GALLBLADDER',
    bracketTag: '[METABOLIC]',
    titleFa: 'کبد و صفرا',
    zoneTitle: 'Zone 5 (Liver)',
    shortFindingTitle: '5:00 Liver / Gallbladder',
    findingNote: 'Moderate biliary workload',
    statusTag: 'Mild Stress',
    severity: 'mild',
    integrityPct: 90.8,
    baselineStress: 62,
  },
  {
    hour: 6,
    clockText: '6:00',
    centerDeg: 180,
    startDeg: 165,
    endDeg: 195,
    titleEn: 'KIDNEY & ADRENAL',
    bracketTag: '[COURAGE / TRUST vs FEAR]',
    titleFa: 'کلیه و آدرنال',
    zoneTitle: 'Zone 6 (Kidney & Adrenal)',
    shortFindingTitle: '6:00 Kidney & Adrenal',
    findingNote: 'Stable energy reserve',
    statusTag: '[Normal]',
    severity: 'normal',
    integrityPct: 96.8,
    baselineStress: 40,
  },
  {
    hour: 7,
    clockText: '7:00',
    centerDeg: 210,
    startDeg: 195,
    endDeg: 225,
    titleEn: 'PELVIS · REPRODUCTIVE ORGANS',
    bracketTag: '[INTIMACY]',
    titleFa: 'اندام‌های تناسلی',
    zoneTitle: 'Zone 7 (Pelvis)',
    shortFindingTitle: '7:00 Pelvis / Reproductive',
    findingNote: 'Balanced vascular clarity',
    statusTag: '[Normal]',
    severity: 'normal',
    integrityPct: 97.2,
    baselineStress: 29,
  },
  {
    hour: 8,
    clockText: '8:00',
    centerDeg: 240,
    startDeg: 225,
    endDeg: 255,
    titleEn: 'ASCENDING COLON',
    bracketTag: '[ELIMINATION]',
    titleFa: 'روده باریک و بزرگ',
    zoneTitle: 'Zone 8 (Ascending Colon)',
    shortFindingTitle: '8:00 Ascending Colon',
    findingNote: 'Mild fermentation index',
    statusTag: 'Mild Stress',
    severity: 'mild',
    integrityPct: 91.5,
    baselineStress: 58,
  },
  {
    hour: 9,
    clockText: '9:00',
    centerDeg: 270,
    startDeg: 255,
    endDeg: 285,
    titleEn: 'SPINE · VERTEBRAE',
    bracketTag: '[STRUCTURE / SUPPORT]',
    titleFa: 'ستون فقرات',
    zoneTitle: 'Zone 9 (Spine)',
    shortFindingTitle: '9:00 Spine / Vertebrae',
    findingNote: 'Good structural fiber tension',
    statusTag: '[Normal]',
    severity: 'normal',
    integrityPct: 95.4,
    baselineStress: 36,
  },
  {
    hour: 10,
    clockText: '10:00',
    centerDeg: 300,
    startDeg: 285,
    endDeg: 315,
    titleEn: 'SHOULDER & ARM',
    bracketTag: '[MOBILITY]',
    titleFa: 'شانه و دست',
    zoneTitle: 'Zone 10 (Shoulder / Arm)',
    shortFindingTitle: '10:00 Shoulder / Arm',
    findingNote: '92% Functional integrity',
    statusTag: '[Normal]',
    severity: 'normal',
    integrityPct: 92.0,
    baselineStress: 48,
  },
  {
    hour: 11,
    clockText: '11:00',
    centerDeg: 330,
    startDeg: 315,
    endDeg: 345,
    titleEn: 'CEREBELLUM · CEREBRAL CORTEX',
    bracketTag: '[COORDINATION]',
    titleFa: 'مخچه و قشر مغز',
    zoneTitle: 'Zone 11 (Cerebellum)',
    shortFindingTitle: '11:00 Cerebellum',
    findingNote: 'Clear neuromuscular coherence',
    statusTag: '[Normal]',
    severity: 'normal',
    integrityPct: 97.6,
    baselineStress: 28,
  },
];

export const INNER_COLLARETTE_ARCS = [
  {
    id: 'arc-anr',
    startDeg: -36,
    endDeg: 36,
    textEn: 'AUTONOMIC NERVE RING',
    textFa: 'حلقه عصبی خودمختار',
    flip: false,
  },
  {
    id: 'arc-z1',
    startDeg: 40,
    endDeg: 100,
    textEn: 'ZONE 1 STOMACH',
    textFa: 'منطقه معده',
    flip: false,
  },
  {
    id: 'arc-z2',
    startDeg: 104,
    endDeg: 158,
    textEn: 'ZONE 2 INTESTINE',
    textFa: 'منطقه روده',
    flip: true,
  },
  {
    id: 'arc-z5',
    startDeg: 162,
    endDeg: 218,
    textEn: 'ZONE 5 VISCERAL ORGANS',
    textFa: 'اندام‌های احشایی',
    flip: true,
  },
  {
    id: 'arc-z4',
    startDeg: 222,
    endDeg: 278,
    textEn: 'ZONE 4 INTERNAL ORGANS',
    textFa: 'اندام‌های داخلی',
    flip: true,
  },
  {
    id: 'arc-z3',
    startDeg: 282,
    endDeg: 324,
    textEn: 'ZONE 3 LYMPHATIC ZONE',
    textFa: 'سیستم لنفاوی',
    flip: false,
  },
] as const;

export interface PatientRecord {
  id: string;
  name: string;
  age: number;
  eye: EyeSide;
  lastScanDate: string;
  pupilTonusPct: number;
  pupilTonusLabel: string;
  collaretteStatus: string;
  rayidProfileTitle: string;
  rayidArchetype: 'Jewel' | 'Flower' | 'Stream' | 'Shaker';
  defaultActiveHour: number;
  featuredHours: number[];
  stressModifiers: Record<number, number>;
  clinicianNotes: string;
}

export const INITIAL_PATIENT_RECORDS: PatientRecord[] = [
  {
    id: '#IR-2026',
    name: 'Sarah M.',
    age: 34,
    eye: 'OD',
    lastScanDate: '2026-12-12',
    pupilTonusPct: 98.4,
    pupilTonusLabel: 'Optimal',
    collaretteStatus: 'Complete, balanced',
    rayidProfileTitle: 'Harmony & Sensitivity · Balanced',
    rayidArchetype: 'Stream',
    defaultActiveHour: 1,
    featuredHours: [12, 10, 1, 3, 6],
    stressModifiers: { 1: 18, 2: 24, 5: 14, 8: 16, 10: 10, 11: 22 },
    clinicianNotes:
      'Strong stromal fiber density across superior cerebral quadrants. Mild digestive reflex marker observed near 1:00 collarette border; autonomic wreath remains continuous.',
  },
  {
    id: '#IR-2024',
    name: 'Daniel K.',
    age: 46,
    eye: 'OS',
    lastScanDate: '2026-12-10',
    pupilTonusPct: 94.2,
    pupilTonusLabel: 'Stable',
    collaretteStatus: 'Slight temporal expansion',
    rayidProfileTitle: 'Analytical · High Focus',
    rayidArchetype: 'Jewel',
    defaultActiveHour: 5,
    featuredHours: [12, 5, 8, 9, 6],
    stressModifiers: { 5: 28, 8: 22, 9: 15, 3: 12 },
    clinicianNotes:
      'Discrete amber pigment flecks noted in 5:00 hepatic reference zone. Recommend follow-up spectral contrast scan in 30 days.',
  },
  {
    id: '#IR-2019',
    name: 'Nadia R.',
    age: 29,
    eye: 'OD',
    lastScanDate: '2026-12-08',
    pupilTonusPct: 96.9,
    pupilTonusLabel: 'Optimal',
    collaretteStatus: 'Symmetrical, crisp ridge',
    rayidProfileTitle: 'Expressive · Emotional Openness',
    rayidArchetype: 'Flower',
    defaultActiveHour: 3,
    featuredHours: [12, 3, 1, 7, 6],
    stressModifiers: { 3: 20, 4: 18, 6: 12, 1: 8 },
    clinicianNotes:
      'Open petal-like stromal trabeculae in thoracic lateral sectors. Good overall circular symmetry and uniform pupillary margin.',
  },
  {
    id: '#IR-2015',
    name: 'Marcus V.',
    age: 52,
    eye: 'OD',
    lastScanDate: '2026-12-05',
    pupilTonusPct: 91.6,
    pupilTonusLabel: 'Monitor',
    collaretteStatus: 'Mild contraction furrows',
    rayidProfileTitle: 'Dynamic · Action-Oriented',
    rayidArchetype: 'Shaker',
    defaultActiveHour: 8,
    featuredHours: [12, 8, 5, 10, 6],
    stressModifiers: { 8: 30, 6: 24, 5: 20, 10: 18 },
    clinicianNotes:
      'Concentric contraction arcs visible in outer ciliary band (Z5). Bilateral comparison with Left Eye (OS) advised at next consultation.',
  },
];

export interface OrganStressBar {
  index: number;
  hour: number;
  label: string;
  score: number; // 0..100
  tier: 'normal' | 'mild' | 'alert';
}

/**
 * Computes a 14-bar Organ Stress Load Index combining patient clinical baseline
 * and live central-iris sector luminance contrast when available.
 */
export function computeOrganStressLoad(
  patient: PatientRecord,
  sectorLuminances: Partial<Record<number, number>> = {},
): OrganStressBar[] {
  const meanLumValues = Object.values(sectorLuminances).filter(
    (v): v is number => typeof v === 'number' && Number.isFinite(v),
  );
  const avgLum =
    meanLumValues.length > 0
      ? meanLumValues.reduce((sum, v) => sum + v, 0) / meanLumValues.length
      : null;

  // 14 compact bars matching the mockup's clean multi-bar telemetry sparkline
  const barHours = [12, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 1, 5];
  return barHours.map((hour, index) => {
    const sector = CLINICAL_SECTORS.find((s) => s.hour === hour) ?? CLINICAL_SECTORS[0];
    const mod = patient.stressModifiers[hour] ?? 0;
    const lum = sectorLuminances[hour];
    const lumDelta =
      avgLum !== null && typeof lum === 'number' ? Math.abs(lum - avgLum) * 1.15 : 0;
    const secondaryOffset = index >= 12 ? (index === 12 ? 8 : -6) : 0;
    const rawScore = sector.baselineStress + mod * 0.65 + lumDelta + secondaryOffset;
    const score = Math.max(12, Math.min(96, Math.round(rawScore)));
    const tier: OrganStressBar['tier'] =
      score >= 72 ? 'alert' : score >= 54 ? 'mild' : 'normal';
    return {
      index,
      hour,
      label: `${hour}:00 ${sector.titleEn.split('·')[0].trim()}`,
      score,
      tier,
    };
  });
}

/**
 * Derives live Pupil Tonus percentage cleanly from patient baseline and real
 * central iris photometry when a custom image or active scan has run.
 */
export function computePupilTonusSummary(
  patient: PatientRecord,
  measurement: IrisRingPhotometricMeasurement | null,
  sourceKind: IrisPhotoSourceKind,
): { pct: number; label: string; isOptimal: boolean } {
  if (!measurement || sourceKind === 'reference') {
    return {
      pct: patient.pupilTonusPct,
      label: patient.pupilTonusLabel,
      isOptimal: patient.pupilTonusPct >= 95,
    };
  }
  // Modulate smoothly within realistic clinical bounds [86.0 .. 99.4] using measured stromal contrast & coverage
  const balance = Math.min(1, measurement.sampleCount / 42000);
  const lumNorm = 1 - Math.abs(measurement.meanLuminancePct - 46) / 70;
  const pct = Number(
    Math.max(86.0, Math.min(99.4, 88.5 + balance * 6.2 + lumNorm * 4.5)).toFixed(1),
  );
  const label = pct >= 95 ? 'Optimal' : pct >= 91 ? 'Stable' : 'Monitor';
  return { pct, label, isOptimal: pct >= 95 };
}

export function filterPatientRecords(
  records: PatientRecord[],
  query: string,
  eyeFilter: 'ALL' | EyeSide,
): PatientRecord[] {
  const q = query.trim().toLowerCase();
  return records.filter((rec) => {
    if (eyeFilter !== 'ALL' && rec.eye !== eyeFilter) return false;
    if (!q) return true;
    return (
      rec.name.toLowerCase().includes(q) ||
      rec.id.toLowerCase().includes(q) ||
      rec.rayidArchetype.toLowerCase().includes(q) ||
      rec.rayidProfileTitle.toLowerCase().includes(q)
    );
  });
}

export function getSectorByHour(hour: number): ClinicalSectorSpec {
  const normalized = ((Math.round(hour) % 12) + 12) % 12 || 12;
  return CLINICAL_SECTORS.find((s) => s.hour === normalized) ?? CLINICAL_SECTORS[0];
}

export function buildClinicalReportHtml(params: {
  patient: PatientRecord;
  pupilTonus: { pct: number; label: string };
  activeSector: ClinicalSectorSpec;
  activeSectorPhotometry: SectorPhotometryResult | null;
  measurement: IrisRingPhotometricMeasurement | null;
  channelStats: RgbChannelPhotometry | null;
  stressBars: OrganStressBar[];
  annotations: IrisAnnotation[];
  viewMode: IrisViewMode;
  spectralChannel: SpectralChannelMode;
  sourceKind: IrisPhotoSourceKind;
  framing: CustomIrisFraming;
  clinicianName: string;
  generatedAtIso?: string;
}): string {
  const stamp = params.generatedAtIso ?? new Date().toISOString();
  const findingsRows = params.patient.featuredHours
    .map((h) => {
      const s = getSectorByHour(h);
      return `<tr><td><strong>${s.shortFindingTitle}</strong></td><td>${s.findingNote}</td><td>${s.statusTag}</td><td>${s.integrityPct.toFixed(1)}%</td></tr>`;
    })
    .join('');

  const annotationRows =
    params.annotations.length > 0
      ? params.annotations
          .map((a) => {
            const detail =
              a.kind === 'caliper'
                ? `Caliper ${a.distancePx}px (${a.diameterPct}% Ø, ${a.angleDeg}°)`
                : a.kind === 'target'
                  ? `Target ${a.clockLabel} · ${a.radialPct}%R ${a.sampleHex ?? ''}`
                  : a.kind === 'lacunae'
                    ? `Lacunae ${a.clockLabel} (rx ${a.rx}, ry ${a.ry})`
                    : `Nerve Ring r=${a.radiusPx}px`;
            return `<tr><td>${a.label}</td><td>${detail}</td><td>${a.flagged ? 'Flagged Alert' : 'Recorded'}</td></tr>`;
          })
          .join('')
      : '<tr><td colspan="3">No manual optical markers recorded during this session.</td></tr>';

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<title>IRIDOLOGY PRO Clinical Report — ${params.patient.name} (${params.patient.id})</title>
<style>
  body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; color: #0f172a; margin: 32px; line-height: 1.5; }
  header { border-bottom: 2px solid #0284c7; padding-bottom: 14px; margin-bottom: 22px; display: flex; justify-content: space-between; align-items: baseline; }
  h1 { font-size: 20px; margin: 0; letter-spacing: 0.02em; }
  .sub { font-size: 12px; color: #475569; margin-top: 2px; }
  .meta { font-family: ui-monospace, monospace; font-size: 12px; color: #334155; text-align: right; }
  .grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 14px; margin-bottom: 22px; }
  .card { border: 1px solid #cbd5e1; border-radius: 8px; padding: 12px; background: #f8fafc; }
  .kicker { font-size: 11px; text-transform: uppercase; letter-spacing: 0.06em; color: #64748b; }
  .val { font-size: 18px; font-weight: 700; margin-top: 4px; color: #0f172a; }
  table { width: 100%; border-collapse: collapse; margin: 12px 0 22px; font-size: 13px; }
  th, td { border: 1px solid #cbd5e1; padding: 8px 10px; text-align: left; }
  th { background: #f1f5f9; font-weight: 600; }
  footer { border-top: 1px solid #cbd5e1; padding-top: 12px; font-size: 11px; color: #64748b; }
</style>
</head>
<body>
  <header>
    <div>
      <h1>IRIDOLOGY PRO · Clinical Diagnostics Suite</h1>
      <div class="sub">Denny Johnson &amp; Jensen Standards · Comprehensive Optical Report</div>
    </div>
    <div class="meta">
      Patient: ${params.patient.name} · ${params.patient.eye === 'OD' ? 'Right Eye (OD)' : 'Left Eye (OS)'}<br/>
      ID: ${params.patient.id} · Generated: ${stamp.slice(0, 16).replace('T', ' ')} UTC
    </div>
  </header>

  <div class="grid">
    <div class="card">
      <div class="kicker">Pupil Tonus</div>
      <div class="val">${params.pupilTonus.pct.toFixed(1)}% (${params.pupilTonus.label})</div>
    </div>
    <div class="card">
      <div class="kicker">Autonomic Nerve Ring</div>
      <div class="val">${params.patient.collaretteStatus}</div>
    </div>
    <div class="card">
      <div class="kicker">Behavioral Profile (Rayid)</div>
      <div class="val">${params.patient.rayidProfileTitle}</div>
    </div>
  </div>

  <h3>Active Sector Focus: ${params.activeSector.zoneTitle} (${params.activeSector.clockText})</h3>
  <p>${params.activeSector.titleEn} ${params.activeSector.bracketTag} — ${params.activeSector.findingNote} (${params.activeSector.statusTag}).
  ${
    params.activeSectorPhotometry
      ? ` Measured optical luminance: ${params.activeSectorPhotometry.meanLuminancePct}% · Mean Chroma: ${params.activeSectorPhotometry.meanHex}.`
      : ''
  }</p>

  <h3>Interactive Findings (${params.patient.eye})</h3>
  <table>
    <thead><tr><th>Clock Sector</th><th>Clinical Observation</th><th>Status</th><th>Integrity</th></tr></thead>
    <tbody>${findingsRows}</tbody>
  </table>

  <h3>Optical Photometry &amp; Session Calibration</h3>
  <p>Mode: ${params.viewMode.toUpperCase()} (${params.spectralChannel.toUpperCase()}) · Source: ${params.sourceKind} · Framing Scale: ${params.framing.scale.toFixed(2)}×.
  ${
    params.measurement
      ? ` Ring Samples: ${params.measurement.sampleCount.toLocaleString()} px · Mean Luminance: ${params.measurement.meanLuminancePct}% · Mean Chroma: ${params.measurement.meanHex}.`
      : ''
  }
  ${
    params.channelStats
      ? ` RGB Mean (${params.channelStats.rMean}, ${params.channelStats.gMean}, ${params.channelStats.bMean}) · R/B Ratio ${params.channelStats.rbRatio}.`
      : ''
  }</p>

  <h3>Recorded Diagnostic Instrument Markers</h3>
  <table>
    <thead><tr><th>ID</th><th>Measurement / Coordinate</th><th>Flag</th></tr></thead>
    <tbody>${annotationRows}</tbody>
  </table>

  <h3>Clinician Notes (${params.clinicianName})</h3>
  <p>${params.patient.clinicianNotes}</p>

  <footer>
    IRIDOLOGY PRO Clinical Diagnostics Suite · Local optical photometry and Jensen/Rayid topographic chart documentation. Personal iris images remain strictly local on this workstation.
  </footer>
</body>
</html>`;
}
