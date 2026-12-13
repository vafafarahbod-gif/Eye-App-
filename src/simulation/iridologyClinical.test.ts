import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildClinicalReportHtml,
  CLINICAL_SECTORS,
  computeOrganStressLoad,
  computePupilTonusSummary,
  filterPatientRecords,
  getSectorByHour,
  INITIAL_PATIENT_RECORDS,
} from './iridologyClinical';
import { DEFAULT_CUSTOM_IRIS_FRAMING } from './irisAtlasGeometry';

test('CLINICAL_SECTORS defines all 12 clock hours with bilingual English and Persian labels', () => {
  assert.equal(CLINICAL_SECTORS.length, 12);
  const hours = new Set(CLINICAL_SECTORS.map((s) => s.hour));
  for (let h = 1; h <= 12; h++) {
    assert.equal(hours.has(h), true, `Missing clock hour ${h}`);
  }
  for (const sector of CLINICAL_SECTORS) {
    assert.ok(sector.titleEn.length > 3);
    assert.ok(sector.titleFa.length > 2);
    assert.ok(sector.endDeg - sector.startDeg === 30);
  }
});

test('getSectorByHour wraps arbitrary clock values cleanly', () => {
  assert.equal(getSectorByHour(12).hour, 12);
  assert.equal(getSectorByHour(0).hour, 12);
  assert.equal(getSectorByHour(1).zoneTitle, 'Zone 1 (Stomach)');
  assert.equal(getSectorByHour(13).hour, 1);
  assert.equal(getSectorByHour(-1).hour, 11);
});

test('computeOrganStressLoad returns 14 bounded telemetry bars responsive to sector luminance variance', () => {
  const sarah = INITIAL_PATIENT_RECORDS[0];
  const baseBars = computeOrganStressLoad(sarah);
  assert.equal(baseBars.length, 14);
  for (const bar of baseBars) {
    assert.ok(bar.score >= 12 && bar.score <= 96);
    assert.ok(['normal', 'mild', 'alert'].includes(bar.tier));
  }

  const shifted = computeOrganStressLoad(sarah, { 12: 20, 1: 80, 6: 50 });
  assert.notEqual(shifted[0].score, baseBars[0].score);
});

test('computePupilTonusSummary preserves reference baseline and adapts cleanly for uploaded iris photometry', () => {
  const sarah = INITIAL_PATIENT_RECORDS[0];
  const refTonus = computePupilTonusSummary(sarah, null, 'reference');
  assert.equal(refTonus.pct, 98.4);
  assert.equal(refTonus.label, 'Optimal');

  const uploadedTonus = computePupilTonusSummary(
    sarah,
    {
      sampleCount: 38000,
      glareExcludedCount: 120,
      meanRgb: { r: 62, g: 130, b: 178 },
      meanHex: '#3E82B2',
      meanHsl: { h: 205, s: 58, l: 47 },
      meanLuminancePct: 47.5,
      brightnessSpreadPct: 18.2,
      luminanceP10Pct: 24.0,
      luminanceP90Pct: 72.0,
      contrastSpanPct: 48.0,
      innerRingLuminancePct: 44.2,
      outerRingLuminancePct: 49.8,
      radialLuminanceProfile: [30, 50, 45],
      radialProfileMinPct: 30,
      radialProfileMaxPct: 50,
      analyzedWidth: 512,
      analyzedHeight: 512,
    },
    'upload',
  );
  assert.ok(uploadedTonus.pct >= 86 && uploadedTonus.pct <= 99.4);
  assert.ok(['Optimal', 'Stable', 'Monitor'].includes(uploadedTonus.label));
});

test('filterPatientRecords filters by search query and OD/OS eye laterality', () => {
  assert.equal(filterPatientRecords(INITIAL_PATIENT_RECORDS, '', 'ALL').length, 4);
  assert.equal(filterPatientRecords(INITIAL_PATIENT_RECORDS, 'Sarah', 'ALL').length, 1);
  assert.equal(filterPatientRecords(INITIAL_PATIENT_RECORDS, '#IR-2026', 'OD').length, 1);
  assert.equal(filterPatientRecords(INITIAL_PATIENT_RECORDS, '', 'OS').length, 1);
  assert.equal(filterPatientRecords(INITIAL_PATIENT_RECORDS, 'Sarah', 'OS').length, 0);
});

test('buildClinicalReportHtml embeds patient metadata, findings, and optical annotations cleanly', () => {
  const sarah = INITIAL_PATIENT_RECORDS[0];
  const html = buildClinicalReportHtml({
    patient: sarah,
    pupilTonus: { pct: 98.4, label: 'Optimal' },
    activeSector: getSectorByHour(1),
    activeSectorPhotometry: null,
    measurement: null,
    channelStats: null,
    stressBars: computeOrganStressLoad(sarah),
    annotations: [],
    viewMode: 'rgb',
    spectralChannel: 'r',
    sourceKind: 'reference',
    framing: DEFAULT_CUSTOM_IRIS_FRAMING,
    clinicianName: 'Dr. A. Rostami',
    generatedAtIso: '2026-12-13T12:00:00.000Z',
  });
  assert.ok(html.includes('IRIDOLOGY PRO'));
  assert.ok(html.includes('Sarah M.'));
  assert.ok(html.includes('#IR-2026'));
  assert.ok(html.includes('Zone 1 (Stomach)'));
  assert.ok(html.includes('98.4%'));
});
