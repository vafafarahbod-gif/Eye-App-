import test from 'node:test';
import assert from 'node:assert/strict';
import {
  appendTelemetrySample,
  computeTelemetrySample,
  computeTelemetrySummary,
  formatTelemetryTime,
  seedInitialTelemetryHistory,
} from './telemetryHistory';

test('formatTelemetryTime formats elapsed seconds into mm:ss labels', () => {
  assert.equal(formatTelemetryTime(0), '00:00');
  assert.equal(formatTelemetryTime(9.8), '00:09');
  assert.equal(formatTelemetryTime(75), '01:15');
});

test('computeTelemetrySample responds monotonically to core activation, energy, and particle density', () => {
  const idle = computeTelemetrySample(1, 4.0, {
    energyIntensity: 1.0,
    particleDensity: 0.6,
    coreActiveBlend: 0,
    quantumBlend: 0,
    outerRingVelocityDeg: 0,
    activeParticleCount: 20000,
  });

  const energized = computeTelemetrySample(2, 4.0, {
    energyIntensity: 1.6,
    particleDensity: 1.4,
    coreActiveBlend: 1,
    quantumBlend: 1,
    outerRingVelocityDeg: 180,
    activeParticleCount: 46000,
  });

  assert.ok(idle.coreTempK >= 260 && idle.coreTempK <= 1180);
  assert.ok(energized.coreTempK > idle.coreTempK + 250, 'energized core should run significantly hotter');
  assert.ok(
    energized.particleDensityPct > idle.particleDensityPct + 75,
    'higher particle density setting should elevate tracked density percentage',
  );
  assert.equal(energized.activeParticles, 46000);
});

test('seedInitialTelemetryHistory and appendTelemetrySample enforce bounded rolling buffer', () => {
  const seeded = seedInitialTelemetryHistory(24, {
    energyIntensity: 1.0,
    particleDensity: 1.0,
    coreActiveBlend: 0,
    quantumBlend: 0,
    outerRingVelocityDeg: 0,
    activeParticleCount: 32000,
  });
  assert.equal(seeded.length, 24);
  assert.ok(seeded[23].timeSec > seeded[0].timeSec);

  let buf = seeded;
  for (let i = 0; i < 50; i++) {
    buf = appendTelemetrySample(
      buf,
      computeTelemetrySample(24 + i, 12 + i * 0.5, {
        energyIntensity: 1.0,
        particleDensity: 1.0,
        coreActiveBlend: 0,
        quantumBlend: 0,
        outerRingVelocityDeg: 0,
        activeParticleCount: 32000,
      }),
      30,
    );
  }
  assert.equal(buf.length, 30);
  assert.equal(buf[buf.length - 1].index, 73);
});

test('computeTelemetrySummary accurately computes latest, peak, and average metrics', () => {
  const samples = [
    { index: 0, timeSec: 0, timeLabel: '00:00', coreTempK: 360, particleDensityPct: 90, activeParticles: 28000 },
    { index: 1, timeSec: 0.5, timeLabel: '00:00', coreTempK: 480, particleDensityPct: 120, activeParticles: 36000 },
    { index: 2, timeSec: 1.0, timeLabel: '00:01', coreTempK: 420, particleDensityPct: 105, activeParticles: 32000 },
  ];

  const summary = computeTelemetrySummary(samples);
  assert.equal(summary.latestTempK, 420);
  assert.equal(summary.peakTempK, 480);
  assert.equal(summary.avgTempK, 420);
  assert.equal(summary.latestDensityPct, 105);
  assert.equal(summary.peakDensityPct, 120);
  assert.equal(summary.avgDensityPct, 105);
  assert.equal(summary.activeParticles, 32000);
  assert.equal(summary.sampleCount, 3);
});
