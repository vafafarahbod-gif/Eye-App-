import test from 'node:test';
import assert from 'node:assert/strict';
import {
  bandIndexToHz,
  computeAudioSpectrumMetrics,
  computeSpectrumGraticule,
  dbToSpectrumY,
  formatFrequencyLabel,
  hzToSpectrumX,
  mapFftToLogBands,
  pixelToSpectrumCoords,
  resolveSpectrumPersistenceParams,
  SPECTRUM_BAND_COUNT,
  stepPeakHoldMeters,
  stepPersistenceTrail,
} from './audioSpectrum';

test('bandIndexToHz spans logarithmically from low sub-bass to high harmonics', () => {
  const low = bandIndexToHz(0, 48, 32, 14000);
  const mid = bandIndexToHz(24, 48, 32, 14000);
  const high = bandIndexToHz(47, 48, 32, 14000);

  assert.ok(low > 30 && low < 45);
  assert.ok(mid > 550 && mid < 850, 'geometric midpoint of 32..14000 Hz should sit near ~670 Hz');
  assert.ok(high > 11500 && high <= 14000);
});

test('mapFftToLogBands isolates active frequency tones cleanly into matching logarithmic bands', () => {
  const sampleRate = 48000;
  const fftSize = 1024;
  const fftBytes = new Uint8Array(fftSize / 2);

  // Inject a strong synthetic tone around 1000 Hz (bin ≈ 1000 / (48000/1024) = 21.3)
  fftBytes[21] = 240;
  fftBytes[22] = 220;

  const bands = mapFftToLogBands(fftBytes, sampleRate, fftSize, SPECTRUM_BAND_COUNT);
  assert.equal(bands.length, SPECTRUM_BAND_COUNT);

  const metrics = computeAudioSpectrumMetrics(bands);
  assert.ok(metrics.peakLevel > 0.75, 'strong tone should yield strong peak band');
  assert.ok(
    metrics.dominantHz >= 800 && metrics.dominantHz <= 1250,
    `dominant frequency (${metrics.dominantHz} Hz) should track injected ~1 kHz tone`,
  );
  assert.ok(metrics.midEnergy > metrics.lowEnergy && metrics.midEnergy > metrics.highEnergy);
});

test('stepPeakHoldMeters snaps upward instantaneously and decays smoothly downward', () => {
  const bands = new Float32Array([0.85, 0.2]);
  const peaks = new Float32Array([0.1, 0.7]);

  stepPeakHoldMeters(bands, peaks, 0.2, 0.5);
  assert.ok(Math.abs(peaks[0] - 0.85) < 1e-5, 'peak hold must rise immediately to new peak');
  assert.ok(Math.abs(peaks[1] - 0.6) < 1e-5, 'peak hold must decay at fallRate * dt');

  // Never drops below current band level even on large dt
  stepPeakHoldMeters(new Float32Array([0.5, 0.55]), peaks, 2.0, 0.5);
  assert.ok(peaks[1] >= 0.55 - 1e-5);
});

test('formatFrequencyLabel formats Hz and kHz readouts cleanly', () => {
  assert.equal(formatFrequencyLabel(0), '— Hz');
  assert.equal(formatFrequencyLabel(64), '64 Hz');
  assert.equal(formatFrequencyLabel(1250), '1.3 kHz');
  assert.equal(formatFrequencyLabel(12000), '12 kHz');
});

test('resolveSpectrumPersistenceParams and stepPersistenceTrail retain longer phosphor trails at higher persistence', () => {
  const lowParams = resolveSpectrumPersistenceParams(0.1);
  const highParams = resolveSpectrumPersistenceParams(0.95);
  assert.ok(
    highParams.trailDecayRatePerSec < lowParams.trailDecayRatePerSec,
    'higher persistence must decay slower',
  );
  assert.ok(highParams.peakFallRatePerSec < lowParams.peakFallRatePerSec);
  assert.ok(highParams.trailAlpha > lowParams.trailAlpha);

  const trailLow = new Float32Array([0.9]);
  const trailHigh = new Float32Array([0.9]);
  const silence = new Float32Array([0.0]);
  stepPersistenceTrail(silence, trailLow, 0.15, 0.1);
  stepPersistenceTrail(silence, trailHigh, 0.15, 0.95);
  assert.ok(
    trailHigh[0] > trailLow[0] + 0.25,
    'high persistence trail should hold significantly more energy after transient',
  );
});

test('computeSpectrumGraticule and pixelToSpectrumCoords round-trip calibrated Hz and dBFS coordinates', () => {
  const layout = computeSpectrumGraticule(28, 8, 600, 80, 0.8);
  assert.equal(layout.dbLines.length, 4);
  assert.equal(layout.freqLines.length, 9);
  assert.ok(layout.lineAlpha > layout.minorAlpha && layout.nodeAlpha > layout.lineAlpha);

  const zeroLayout = computeSpectrumGraticule(28, 8, 600, 80, 0);
  assert.equal(zeroLayout.lineAlpha, 0);

  const x1k = hzToSpectrumX(1000, 28, 600);
  const y36 = dbToSpectrumY(-36, 8, 80);
  const roundTrip = pixelToSpectrumCoords(x1k, y36, 28, 8, 600, 80);
  assert.ok(Math.abs(roundTrip.hz - 1000) < 2, `expected ~1000 Hz, got ${roundTrip.hz}`);
  assert.ok(Math.abs(roundTrip.db - -36) < 0.2, `expected -36 dB, got ${roundTrip.db}`);
});

