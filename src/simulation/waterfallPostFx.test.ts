import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyBloomTintToPixelBuffer,
  computeAnalogCrtArtifacts,
  computeBloomThresholdRGBA,
  computeBurnInRGBA,
  computeCrtTelemetry,
  computeMultiPassEmissionAlphas,
  computePerScanlineJitterPx,
  computePersistenceTrailRGBA,
  computeScanlineWakeIntensity,
  computeSpectralRow,
  getWaterfallWaveformProfile,
  resolveBurnInDecayParams,
  resolvePhosphorDecayParams,
  resolveRealtimeBloomTint,
  resolveScanlineEmissionTint,
  spectralColorRGBA,
  stepBurnInField,
  stepPersistenceField,
  WATERFALL_WAVEFORM_PROFILES,
} from './waterfallPostFx';

test('computeSpectralRow produces bounded normalized bins responsive to ring velocity and core energy', () => {
  const calm = computeSpectralRow({
    cols: 64,
    simTime: 2.5,
    outerRingVelocityDeg: 0,
    circuitAngle: 0.4,
    coreActiveBlend: 0,
    pulseStrength: 0,
    energyIntensity: 1.0,
  });
  const energized = computeSpectralRow({
    cols: 64,
    simTime: 2.5,
    outerRingVelocityDeg: 180,
    circuitAngle: 0.4,
    coreActiveBlend: 1,
    pulseStrength: 0.8,
    energyIntensity: 1.4,
  });

  assert.equal(calm.length, 64);
  let calmSum = 0;
  let energizedSum = 0;
  for (let i = 0; i < calm.length; i++) {
    assert.ok(calm[i] >= 0 && calm[i] <= 1);
    assert.ok(energized[i] >= 0 && energized[i] <= 1);
    calmSum += calm[i];
    energizedSum += energized[i];
  }
  assert.ok(energizedSum > calmSum, 'energized state should raise total spectral power');
});

test('all 6 scientific waveform profiles produce bounded, distinct spectral fingerprints', () => {
  assert.equal(WATERFALL_WAVEFORM_PROFILES.length, 6);
  const snapshots: Float32Array[] = [];

  for (const spec of WATERFALL_WAVEFORM_PROFILES) {
    assert.equal(getWaterfallWaveformProfile(spec.id).bandLabel, spec.bandLabel);
    const row = computeSpectralRow({
      cols: 84,
      simTime: 1.25,
      outerRingVelocityDeg: 0,
      circuitAngle: 0.2,
      coreActiveBlend: 0.2,
      pulseStrength: 0,
      energyIntensity: 1.0,
      profile: spec.id,
    });
    assert.equal(row.length, 84);
    let maxVal = 0;
    for (let i = 0; i < row.length; i++) {
      assert.ok(row[i] >= 0 && row[i] <= 1, `${spec.id} bin ${i} out of [0..1]`);
      if (row[i] > maxVal) maxVal = row[i];
    }
    assert.ok(maxVal > 0.45, `${spec.id} should emit a visible spectral peak`);
    snapshots.push(row);
  }

  // Verify quantum-comb exhibits crisp peak-to-trough tooth separation
  const comb = computeSpectralRow({
    cols: 96,
    simTime: 0.4,
    outerRingVelocityDeg: 0,
    circuitAngle: 0,
    coreActiveBlend: 0,
    pulseStrength: 0,
    energyIntensity: 1.0,
    profile: 'quantum-comb',
  });
  let peaks = 0;
  for (let i = 2; i < comb.length - 2; i++) {
    if (comb[i] > 0.5 && comb[i] >= comb[i - 1] && comb[i] >= comb[i + 1]) {
      peaks++;
    }
  }
  assert.ok(peaks >= 5, `quantum-comb should resolve distinct mode-locked teeth, found ${peaks}`);

  // Verify magnetospheric-chorus preserves its 0.5 f_ce spectral gap at center
  const chorus = computeSpectralRow({
    cols: 84,
    simTime: 0.35,
    outerRingVelocityDeg: 0,
    circuitAngle: 0,
    coreActiveBlend: 0,
    pulseStrength: 0,
    energyIntensity: 1.0,
    profile: 'magnetospheric-chorus',
  });
  const centerGap = chorus[Math.floor(chorus.length / 2)];
  const bandPeak = Math.max(...chorus);
  assert.ok(centerGap < bandPeak * 0.25, 'magnetospheric chorus must maintain dark 0.5 f_ce gap');

  // Verify no two profiles collapse to identical spectra
  for (let a = 0; a < snapshots.length; a++) {
    for (let b = a + 1; b < snapshots.length; b++) {
      let diff = 0;
      for (let i = 0; i < snapshots[a].length; i++) {
        diff += Math.abs(snapshots[a][i] - snapshots[b][i]);
      }
      assert.ok(diff > 2.5, `profiles ${a} and ${b} should be spectrally distinct`);
    }
  }
});

test('resolvePhosphorDecayParams maps persistence and scanline wake sliders monotonically and safely', () => {
  const low = resolvePhosphorDecayParams(0, 0);
  const mid = resolvePhosphorDecayParams(0.5, 0.5);
  const high = resolvePhosphorDecayParams(1, 1);

  assert.ok(low.verticalDecay < mid.verticalDecay && mid.verticalDecay < high.verticalDecay);
  assert.ok(low.inPlaceDecay < mid.inPlaceDecay && mid.inPlaceDecay < high.inPlaceDecay);
  assert.ok(low.trailOpacityScale < high.trailOpacityScale);
  assert.ok(low.wakeSpanNorm < mid.wakeSpanNorm && mid.wakeSpanNorm < high.wakeSpanNorm);
  assert.ok(low.wakeIntensityScale < high.wakeIntensityScale);
  assert.ok(high.verticalDecay < 1 && high.inPlaceDecay < 1);
});

test('resolveRealtimeBloomTint differentiates presets, shifts smoothly in adaptive mode, and responds to Doppler velocity', () => {
  const cyan = resolveRealtimeBloomTint('cyan', 0, 0, 0);
  const amber = resolveRealtimeBloomTint('amber', 0, 0, 0);
  const emerald = resolveRealtimeBloomTint('emerald', 0, 0, 0);
  const violet = resolveRealtimeBloomTint('violet', 0, 0, 0);

  assert.ok(cyan.corona.b > cyan.corona.r, 'cyan corona should be blue-dominant');
  assert.ok(amber.corona.r > amber.corona.b, 'amber corona should be red/orange-dominant');
  assert.ok(emerald.corona.g > emerald.corona.r && emerald.corona.g > emerald.corona.b, 'emerald corona should be green-dominant');
  assert.ok(violet.corona.b > violet.corona.g && violet.corona.r > violet.corona.g, 'violet corona should be purple/violet');

  // Adaptive preset cycles color over time
  const adaptT0 = resolveRealtimeBloomTint('adaptive', 0, 0, 0);
  const adaptT8 = resolveRealtimeBloomTint('adaptive', 8.0, 0, 0);
  assert.notDeepEqual(adaptT0.corona, adaptT8.corona, 'adaptive preset should evolve hue continuously over time');

  // Doppler clockwise warms corona; counterclockwise cools corona
  const cw = resolveRealtimeBloomTint('optical', 0, 180, 0);
  const ccw = resolveRealtimeBloomTint('optical', 0, -180, 0);
  assert.ok(cw.corona.r > ccw.corona.r, 'clockwise outer-ring rotation should apply warm Doppler tint shift');
  assert.ok(ccw.corona.b >= cw.corona.b, 'counterclockwise rotation should preserve cool cyan shift');
});

test('applyBloomTintToPixelBuffer preserves zero-alpha pixels and shifts emissive hue proportionally to tintMix', () => {
  const src = new Uint8ClampedArray([
    0, 0, 0, 0, // transparent dark pixel
    40, 210, 255, 220, // bright cyan emission pixel
  ]);
  const dstZero = new Uint8ClampedArray(src.length);
  const dstFull = new Uint8ClampedArray(src.length);
  const amberTint = { r: 255, g: 145, b: 36 };

  applyBloomTintToPixelBuffer(src, dstZero, amberTint, 0);
  applyBloomTintToPixelBuffer(src, dstFull, amberTint, 1);

  // Transparent pixel stays strictly zeroed
  assert.deepEqual(Array.from(dstFull.slice(0, 4)), [0, 0, 0, 0]);
  // Zero mix preserves original source color
  assert.deepEqual(Array.from(dstZero.slice(4, 8)), [40, 210, 255, 220]);
  // Full amber mix shifts cyan emission decisively toward warm amber while preserving alpha
  assert.ok(dstFull[4] > 180 && dstFull[4] > dstFull[6], 'full amber tint should shift red channel above blue');
  assert.equal(dstFull[7], 220, 'alpha channel must be preserved identically');
});

test('stepPersistenceField creates scrolling phosphor trails and in-place decaying afterglow', () => {
  const cols = 4;
  const rows = 4;
  const field = new Float32Array(cols * rows);

  stepPersistenceField(field, new Float32Array([0, 1.0, 0, 0]), cols, rows, 0.9, 0.8);
  assert.equal(field[1], 1.0);

  stepPersistenceField(field, new Float32Array([0, 0, 0, 0]), cols, rows, 0.9, 0.8);
  assert.ok(field[1] > 0.7 && field[1] < 0.85);
  assert.ok(field[cols + 1] > 0.85 && field[cols + 1] <= 0.95);

  for (let i = 0; i < 60; i++) {
    stepPersistenceField(field, new Float32Array([0, 0, 0, 0]), cols, rows, 0.9, 0.8);
  }
  assert.ok(field[1] < 0.02);
});

test('computePersistenceTrailRGBA emits cool cyan-teal tails and warm golden lingering peaks', () => {
  assert.deepEqual(computePersistenceTrailRGBA(0.1), [0, 0, 0, 0]);

  const coolTail = computePersistenceTrailRGBA(0.45);
  assert.ok(coolTail[2] > coolTail[0] && coolTail[3] > 20);

  const hotCore = computePersistenceTrailRGBA(0.95);
  assert.ok(hotCore[0] > 200 && hotCore[1] > 190 && hotCore[3] > 140);
});

test('computeScanlineWakeIntensity peaks right behind moving beam and tapers exponentially', () => {
  const atBeam = computeScanlineWakeIntensity(0.499, 0.5, 0.34);
  const midWake = computeScanlineWakeIntensity(0.38, 0.5, 0.34);
  const farAhead = computeScanlineWakeIntensity(0.65, 0.5, 0.34);

  assert.ok(atBeam > 0.9);
  assert.ok(midWake > 0.1 && midWake < atBeam);
  assert.equal(farAhead, 0);

  const wrappedWake = computeScanlineWakeIntensity(0.95, 0.05, 0.34);
  assert.ok(wrappedWake > 0.15);
});

test('computeBloomThresholdRGBA isolates dark pixels and emits saturated cyan/gold bloom for bright peaks', () => {
  const dark = computeBloomThresholdRGBA(0.18);
  assert.deepEqual(dark, [0, 0, 0, 0]);

  const cyanPeak = computeBloomThresholdRGBA(0.48);
  assert.ok(cyanPeak[2] === 255 && cyanPeak[0] < 80 && cyanPeak[3] > 30);

  const goldPeak = computeBloomThresholdRGBA(0.92);
  assert.ok(goldPeak[0] > 240 && goldPeak[1] > 190 && goldPeak[2] < 120 && goldPeak[3] > 180);
});

test('spectralColorRGBA spans deep navy through cyan to champagne gold without out-of-range channels', () => {
  for (const sample of [-0.2, 0, 0.1, 0.3, 0.55, 0.85, 1.2]) {
    const [r, g, b, a] = spectralColorRGBA(sample);
    for (const ch of [r, g, b, a]) {
      assert.ok(ch >= 0 && ch <= 255);
    }
  }
});

test('computeCrtTelemetry and computeMultiPassEmissionAlphas respond to waterfallGlowBoost and persistence', () => {
  const subtle = computeCrtTelemetry(1.2, 0.32, 1.0, 0, 0.6);
  const boosted = computeCrtTelemetry(1.2, 0.32, 1.0, 0, 1.8);

  assert.ok(boosted.bloomGain > subtle.bloomGain);

  const lowPersist = computeMultiPassEmissionAlphas(boosted, 0.92, 0.1);
  const highPersist = computeMultiPassEmissionAlphas(boosted, 0.92, 0.95);
  assert.ok(highPersist.persistenceTrailAlpha > lowPersist.persistenceTrailAlpha);
  assert.ok(highPersist.tightCoreAlpha > highPersist.midCoronaAlpha);
  assert.ok(highPersist.midCoronaAlpha > highPersist.wideHalationAlpha);
  assert.ok(highPersist.hotCoreOverdriveAlpha > 0.2);
});

test('resolveBurnInDecayParams disables burn-in cleanly and maps enabled retention half-life monotonically', () => {
  const off = resolveBurnInDecayParams(0.85, false);
  assert.equal(off.chargeRate, 0);
  assert.equal(off.compositeAlpha, 0);
  assert.equal(off.retentionSeconds, 0);

  const shortDecay = resolveBurnInDecayParams(0.15, true);
  const midDecay = resolveBurnInDecayParams(0.6, true);
  const longDecay = resolveBurnInDecayParams(0.95, true);

  assert.ok(shortDecay.decayFactor < midDecay.decayFactor && midDecay.decayFactor < longDecay.decayFactor);
  assert.ok(shortDecay.retentionSeconds < midDecay.retentionSeconds && midDecay.retentionSeconds < longDecay.retentionSeconds);
  assert.ok(longDecay.decayFactor < 1 && longDecay.retentionSeconds > 2.5);
  assert.ok(shortDecay.compositeAlpha > 0.2 && longDecay.compositeAlpha > shortDecay.compositeAlpha);
});

test('stepBurnInField accumulates screen-fixed phosphor scars, decays exponentially, and clears when toggled off', () => {
  const cols = 4;
  const rows = 4;
  const total = cols * rows;
  const burn = new Float32Array(total);
  const instant = new Float32Array(total);
  const persist = new Float32Array(total);

  // Strike fixed screen coordinate (row 1, col 2) repeatedly
  const targetIdx = 1 * cols + 2;
  instant[targetIdx] = 0.96;
  persist[targetIdx] = 0.92;
  for (let i = 0; i < 8; i++) {
    stepBurnInField(burn, instant, persist, cols, rows, true, 0.14, 0.985);
  }
  const etchedLevel = burn[targetIdx];
  assert.ok(etchedLevel > 0.45, 'repeated high-energy strikes should accumulate phosphor burn-in');
  // Must stay strictly screen-fixed (never scroll down to row 2, col 2)
  assert.equal(burn[2 * cols + 2], 0, 'burn-in field must remain locked in screen coordinates');

  // Remove live signal and verify smooth exponential decay (still visibly lingering after 15 steps)
  instant.fill(0);
  persist.fill(0);
  for (let i = 0; i < 15; i++) {
    stepBurnInField(burn, instant, persist, cols, rows, true, 0.14, 0.985);
  }
  assert.ok(
    burn[targetIdx] > etchedLevel * 0.65 && burn[targetIdx] < etchedLevel,
    'burn-in trace should decay gradually while enabled',
  );

  // Toggle burn-in off: must rapidly degauss without accumulating even under high input
  instant[targetIdx] = 1.0;
  persist[targetIdx] = 1.0;
  for (let i = 0; i < 20; i++) {
    stepBurnInField(burn, instant, persist, cols, rows, false, 0.14, 0.985);
  }
  assert.equal(burn[targetIdx], 0, 'toggling burn-in off must drain residual charge cleanly');
});

test('computeBurnInRGBA keeps unetched pixels transparent and renders warm oxidized phosphor ghosts', () => {
  assert.deepEqual(computeBurnInRGBA(0.02), [0, 0, 0, 0]);

  const faint = computeBurnInRGBA(0.25, { r: 54, g: 212, b: 255 }, 0.5);
  const heavy = computeBurnInRGBA(0.92, { r: 255, g: 164, b: 58 }, 0.65);

  for (const ch of [...faint, ...heavy]) {
    assert.ok(ch >= 0 && ch <= 255);
  }
  assert.ok(heavy[3] > faint[3] && heavy[3] > 160, 'stronger burn-in should have higher visibility');
  assert.ok(heavy[0] > heavy[2], 'oxidized phosphor scar under warm tint should stay amber-dominant');
});

test('computeAnalogCrtArtifacts alternates 2:1 interlace field parity and keeps jitter/flicker subtle and bounded', () => {
  // Successive 1/30s field steps must alternate parity cleanly between 0 and 1
  const fieldA = computeAnalogCrtArtifacts(1.0, 246, 2.2, 0.42, 0, 0, 0.72);
  const fieldB = computeAnalogCrtArtifacts(1.0 + 1 / 29.97, 246, 2.2, 0.44, 0, 0, 0.72);

  assert.notEqual(fieldA.interlaceField, fieldB.interlaceField, 'interlace field parity should alternate across frames');
  assert.ok(
    fieldA.verticalInterlaceShiftPx * fieldB.verticalInterlaceShiftPx < 0,
    'vertical interlace micro-shift should flip sign with field parity',
  );

  // Subtle bounds for both compact bottom bay (70px) and magnified inspector (246px)
  const smallBay = computeAnalogCrtArtifacts(2.35, 70, 1.75, 0.65, 0.2, 40, 0.72);
  const stressedBay = computeAnalogCrtArtifacts(2.35, 246, 2.2, 0.65, 1.0, 210, 1.0);

  assert.ok(smallBay.interlaceDimAlpha > 0.04 && smallBay.interlaceDimAlpha <= 0.145);
  assert.ok(smallBay.interlaceBoostAlpha > 0.02 && smallBay.interlaceBoostAlpha <= 0.088);
  assert.ok(smallBay.humBarPosNorm >= 0 && smallBay.humBarPosNorm < 1);
  assert.ok(Math.abs(smallBay.hSyncGlobalOffsetPx) < 0.8);
  assert.ok(
    Math.abs(stressedBay.jitterBandOffsetPx) > Math.abs(smallBay.jitterBandOffsetPx),
    'larger display under core/ring stress should scale H-sync jitter proportionally',
  );
  assert.ok(
    stressedBay.humBarAlpha > smallBay.humBarAlpha,
    'rolling mains-hum bar should intensify subtly under electromagnetic load',
  );
});

test('computePerScanlineJitterPx varies across rows and interlace fields while staying tightly bounded', () => {
  const row0Field0 = computePerScanlineJitterPx(0, 1.4, 246, 0, 0.5);
  const row1Field0 = computePerScanlineJitterPx(1, 1.4, 246, 0, 0.5);
  const row0Field1 = computePerScanlineJitterPx(0, 1.4, 246, 1, 0.5);

  assert.notEqual(row0Field0, row1Field0, 'adjacent scanlines should exhibit distinct micro-jitter');
  assert.notEqual(row0Field0, row0Field1, 'interlace field parity switch should modulate scanline jitter');

  for (let row = 0; row < 40; row++) {
    const j = computePerScanlineJitterPx(row, 3.17, 246, (row & 1) as 0 | 1, 1.0);
    assert.ok(Number.isFinite(j) && Math.abs(j) <= 1.35, `scanline jitter ${j} must remain subtle`);
  }
});

test('resolveScanlineEmissionTint falls back to bloom preset and applies clamped custom RGB scanline tint', () => {
  const opticalPalette = resolveRealtimeBloomTint('optical', 0, 0, 0);
  const presetTint = resolveScanlineEmissionTint(opticalPalette, 0.55, null);
  assert.ok(presetTint.wake.b > presetTint.wake.r, 'default optical scanline wake should remain cyan-dominant');

  const customMagenta = resolveScanlineEmissionTint(opticalPalette, 0.55, { r: 280, g: -12, b: 148 });
  assert.deepEqual(customMagenta.wake, { r: 255, g: 0, b: 148 }, 'custom RGB should clamp strictly to [0..255]');
  assert.ok(
    customMagenta.lead.r === 255 && customMagenta.lead.g > customMagenta.wake.g && customMagenta.lead.b > customMagenta.wake.b,
    'incandescent beam lead should brighten custom RGB toward white',
  );
  assert.ok(customMagenta.rim.r > 200, 'aperture rim reflection should adopt custom RGB hue');
});
