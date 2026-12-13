import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ANATOMICAL_CLOCK_SECTORS,
  ATLAS_CENTER_PX,
  ATLAS_OUTER_RADIUS_PX,
  ATLAS_PHOTO_RADIUS_PX,
  ATLAS_PLATE_SIZE,
  ATLAS_STAGE_OUTER_RADIUS_NORM,
  ATLAS_STAGE_PHOTO_RADIUS_NORM,
  buildIrisExportPayload,
  computeCaliperMeasurement,
  computeClockSectorPhotometry,
  computeIrisChannelPhotometry,
  computeRingZonePhotometry,
  IRIS_RING_ZONES,
  irisNormToClockPosition,
  irisNormToStageNorm,
  mapIrisNormToCustomImageUv,
  RAYID_HISTORICAL_LEGEND,
  stageNormToAtlasPlate,
  stageNormToIrisNorm,
  toggleAnnotationFlag,
  TargetAnnotation,
} from './irisAtlasGeometry';

test('stageNormToAtlasPlate maps stage center to (1024, 1035) and masks beyond 915px outer circle', () => {
  const center = stageNormToAtlasPlate(0.5, 0.5);
  assert.ok(Math.abs(center.plateX * ATLAS_PLATE_SIZE - ATLAS_CENTER_PX.x) < 0.01);
  assert.ok(Math.abs(center.plateY * ATLAS_PLATE_SIZE - ATLAS_CENTER_PX.y) < 0.01);
  assert.equal(center.insideAtlas, true);
  assert.equal(center.insidePhoto, true);

  // Right edge of central iris photo (580px from center)
  const photoEdge = stageNormToAtlasPlate(0.5 + ATLAS_STAGE_PHOTO_RADIUS_NORM, 0.5);
  assert.ok(
    Math.abs(photoEdge.plateX * ATLAS_PLATE_SIZE - (ATLAS_CENTER_PX.x + ATLAS_PHOTO_RADIUS_PX)) < 0.05,
  );
  assert.equal(photoEdge.insidePhoto, true);
  assert.equal(photoEdge.insideAtlas, true);

  // Outer edge of atlas ring (915px from center)
  const atlasEdge = stageNormToAtlasPlate(0.5, 0.5 - ATLAS_STAGE_OUTER_RADIUS_NORM);
  assert.ok(
    Math.abs(atlasEdge.plateY * ATLAS_PLATE_SIZE - (ATLAS_CENTER_PX.y - ATLAS_OUTER_RADIUS_PX)) < 0.05,
  );
  assert.equal(atlasEdge.insideAtlas, true);
  assert.equal(atlasEdge.insidePhoto, false);

  // Top baked toolbar strip (beyond 915px) is strictly masked out
  const bakedToolbar = stageNormToAtlasPlate(0.5, 0.005);
  assert.equal(bakedToolbar.insideAtlas, false);
});

test('irisNormToStageNorm and stageNormToIrisNorm round-trip accurately', () => {
  const stage = irisNormToStageNorm(0.45, -0.62);
  const back = stageNormToIrisNorm(stage.stageX, stage.stageY);
  assert.ok(Math.abs(back.nx - 0.45) < 1e-6);
  assert.ok(Math.abs(back.ny - -0.62) < 1e-6);
});

test('irisNormToClockPosition maps cardinal directions to 12:00, 03:00, 06:00, 09:00', () => {
  assert.equal(irisNormToClockPosition(0, -0.5).hour, 12);
  assert.equal(irisNormToClockPosition(0, -0.5).clockLabel, '12:00');
  assert.equal(irisNormToClockPosition(0.5, 0).hour, 3);
  assert.equal(irisNormToClockPosition(0.5, 0).clockLabel, '03:00');
  assert.equal(irisNormToClockPosition(0, 0.5).hour, 6);
  assert.equal(irisNormToClockPosition(0, 0.5).clockLabel, '06:00');
  assert.equal(irisNormToClockPosition(-0.5, 0).hour, 9);
  assert.equal(irisNormToClockPosition(-0.5, 0).clockLabel, '09:00');
});

test('computeCaliperMeasurement calculates exact 2048px reference distance and iris diameter percentage', () => {
  const fullDiameter = computeCaliperMeasurement({ nx: -1, ny: 0 }, { nx: 1, ny: 0 });
  assert.equal(fullDiameter.distancePx, ATLAS_PHOTO_RADIUS_PX * 2);
  assert.equal(fullDiameter.diameterPct, 100);
  assert.equal(fullDiameter.angleDeg, 0);

  const halfRadius = computeCaliperMeasurement({ nx: 0, ny: 0 }, { nx: 0, ny: 0.5 });
  assert.equal(halfRadius.distancePx, 290);
  assert.equal(halfRadius.diameterPct, 25);
  assert.equal(halfRadius.angleDeg, 90);
});

test('mapIrisNormToCustomImageUv applies aspect cover-fit, center offset, and zoom scale', () => {
  const squareCenter = mapIrisNormToCustomImageUv(0, 0, 1000, 1000, {
    offsetX: 0,
    offsetY: 0,
    scale: 1,
  });
  assert.equal(squareCenter.u, 0.5);
  assert.equal(squareCenter.v, 0.5);

  // Landscape 2:1 image cover-fits height, so nx=+1 maps to u=0.75 rather than 1.0
  const wideEdge = mapIrisNormToCustomImageUv(1, 0, 2000, 1000, {
    offsetX: 0,
    offsetY: 0,
    scale: 1,
  });
  assert.ok(Math.abs(wideEdge.u - 0.75) < 1e-6);
  assert.equal(wideEdge.v, 0.5);

  // Scale 2x halves the UV span
  const zoomedEdge = mapIrisNormToCustomImageUv(1, 0, 1000, 1000, {
    offsetX: 0.1,
    offsetY: 0,
    scale: 2,
  });
  assert.ok(Math.abs(zoomedEdge.u - (0.5 + 0.25 - 0.1)) < 1e-6);
});

test('ANATOMICAL_CLOCK_SECTORS, IRIS_RING_ZONES, and RAYID_HISTORICAL_LEGEND provide authentic Persian/English reference labels', () => {
  const persianRegex = /[\u0600-\u06FF]/;
  assert.equal(ANATOMICAL_CLOCK_SECTORS.length, 12);
  for (const sec of ANATOMICAL_CLOCK_SECTORS) {
    assert.ok(sec.labelEn.length > 3);
    assert.ok(persianRegex.test(sec.labelFa), `Missing Persian label on sector ${sec.hour}`);
    assert.ok(persianRegex.test(sec.clockFa), `Missing Persian clock on sector ${sec.hour}`);
    assert.ok(!('labelEs' in sec), 'Spanish labelEs must not remain');
  }

  assert.equal(IRIS_RING_ZONES.length, 6);
  assert.equal(IRIS_RING_ZONES[0].innerRadiusNorm, 0);
  assert.equal(IRIS_RING_ZONES[IRIS_RING_ZONES.length - 1].outerRadiusNorm, 1);
  for (let i = 0; i < IRIS_RING_ZONES.length; i++) {
    const z = IRIS_RING_ZONES[i];
    assert.ok(z.outerRadiusNorm > z.innerRadiusNorm);
    assert.ok(persianRegex.test(z.labelFa));
    if (i > 0) {
      assert.equal(z.innerRadiusNorm, IRIS_RING_ZONES[i - 1].outerRadiusNorm);
    }
  }

  for (const entry of RAYID_HISTORICAL_LEGEND) {
    assert.ok(persianRegex.test(entry.nameFa));
    assert.ok(persianRegex.test(entry.visualFeatureFa));
  }
});

test('computeIrisChannelPhotometry, computeClockSectorPhotometry, and computeRingZonePhotometry measure only central iris ring pixels', () => {
  const size = 128;
  const rgba = new Uint8ClampedArray(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const idx = (y * size + x) * 4;
      const dx = (x - size * 0.5) / size;
      const dy = (y - size * 0.5) / size;
      const r = Math.hypot(dx, dy);
      if (r >= 0.16 && r <= 0.47) {
        // Upper hemisphere (12:00) brighter cyan-blue; lower hemisphere (6:00) deeper teal
        const isTop = dy < 0;
        rgba[idx] = isTop ? 80 : 40;
        rgba[idx + 1] = isTop ? 160 : 90;
        rgba[idx + 2] = isTop ? 220 : 140;
        rgba[idx + 3] = 255;
      } else {
        rgba[idx] = 0;
        rgba[idx + 1] = 0;
        rgba[idx + 2] = 0;
        rgba[idx + 3] = 255;
      }
    }
  }

  const ch = computeIrisChannelPhotometry(rgba, size, size);
  assert.ok(ch);
  assert.ok(ch.bMean > ch.gMean && ch.gMean > ch.rMean);
  assert.ok(ch.rbRatio < 0.5);

  const sec12 = computeClockSectorPhotometry(rgba, size, size, 12);
  const sec6 = computeClockSectorPhotometry(rgba, size, size, 6);
  assert.ok(sec12 && sec6);
  assert.ok(sec12.meanLuminancePct > sec6.meanLuminancePct + 15);

  const ciliaryZone = IRIS_RING_ZONES.find((z) => z.id === 'ring-inner-ciliary')!;
  const zoneRes = computeRingZonePhotometry(rgba, size, size, ciliaryZone);
  assert.ok(zoneRes);
  assert.ok(zoneRes.sampleCount > 100);
  assert.ok(zoneRes.meanRgb.b > zoneRes.meanRgb.r);
});

test('toggleAnnotationFlag and buildIrisExportPayload preserve normalized data, bilingual Persian/English fields, and non-medical disclaimer', () => {
  const target: TargetAnnotation = {
    id: 't-1',
    kind: 'target',
    label: 'T1',
    point: { nx: 0.25, ny: -0.35 },
    clockLabel: '01:12',
    radialPct: 43,
    flagged: false,
    note: '',
  };
  const flagged = toggleAnnotationFlag([target], 't-1');
  assert.equal(flagged[0].flagged, true);

  const payload = buildIrisExportPayload({
    sourceKind: 'upload',
    fileName: 'local-capture.webp',
    framing: { offsetX: 0.05, offsetY: -0.02, scale: 1.2 },
    viewMode: 'spectral',
    spectralChannel: 'b',
    photometry: null,
    channelStats: null,
    selectedSectorHour: 3,
    selectedSectorPhotometry: null,
    selectedRingZoneId: 'ring-collarette',
    selectedRingZonePhotometry: null,
    annotations: flagged,
    nowIso: '2026-12-13T15:00:00.000Z',
  });
  assert.equal(payload.schemaVersion, '1.0');
  assert.match(payload.disclaimer, /No medical, diagnostic, or behavioral inference/i);
  assert.equal(payload.selectedSector?.sector.hour, 3);
  assert.ok(/[\u0600-\u06FF]/.test(payload.selectedSector?.sector.labelFa ?? ''));
  assert.equal(payload.selectedRingZone?.zone.id, 'ring-collarette');
  assert.equal(payload.annotations[0].flagged, true);
});
