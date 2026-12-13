import test from 'node:test';
import assert from 'node:assert/strict';
import {
  clampPupilPulseConfig,
  createInitialPupilPulseState,
  DEFAULT_PUPIL_PULSE_CONFIG,
  easeOutCubic,
  evaluateHarmonicBreathing,
  evaluateShockwaveSlot,
  MAX_HARMONIC_DEPTH,
  MAX_HARMONIC_RATIO,
  MAX_PULSE_FREQUENCY_HZ,
  MAX_RESONANCE_DAMPING,
  MAX_RIPPLE_DECAY,
  MAX_UPPER_HARMONIC_DECAY,
  MIN_HARMONIC_DEPTH,
  MIN_HARMONIC_RATIO,
  MIN_PULSE_FREQUENCY_HZ,
  MIN_RESONANCE_DAMPING,
  MIN_RIPPLE_DECAY,
  MIN_UPPER_HARMONIC_DECAY,
  sampleRippleEnvelopeCurve,
  spawnShockwave,
  stepPupilPulseSimulation,
} from './pupilPulsePhysics';

test('clampPupilPulseConfig enforces safe bounds including upperHarmonicDecay and resonanceDamping', () => {
  const low = clampPupilPulseConfig({
    frequencyHz: -5,
    waveSpeed: 0.01,
    rippleSmoothness: 0.1,
    rippleDecay: -2,
    harmonicRatio: 0.2,
    harmonicDepth: -0.5,
    upperHarmonicDecay: -1,
    resonanceDamping: -0.5,
  });
  assert.equal(low.frequencyHz, MIN_PULSE_FREQUENCY_HZ);
  assert.equal(low.waveSpeed, 0.4);
  assert.equal(low.rippleSmoothness, 0.5);
  assert.equal(low.rippleDecay, MIN_RIPPLE_DECAY);
  assert.equal(low.harmonicRatio, MIN_HARMONIC_RATIO);
  assert.equal(low.harmonicDepth, MIN_HARMONIC_DEPTH);
  assert.equal(low.upperHarmonicDecay, MIN_UPPER_HARMONIC_DECAY);
  assert.equal(low.resonanceDamping, MIN_RESONANCE_DAMPING);

  const high = clampPupilPulseConfig({
    frequencyHz: 99,
    waveSpeed: 10,
    rippleSmoothness: 12,
    rippleDecay: 25,
    harmonicRatio: 18,
    harmonicDepth: 4,
    upperHarmonicDecay: 50,
    resonanceDamping: 8,
  });
  assert.equal(high.frequencyHz, MAX_PULSE_FREQUENCY_HZ);
  assert.equal(high.waveSpeed, 2.0);
  assert.equal(high.rippleSmoothness, 2.0);
  assert.equal(high.rippleDecay, MAX_RIPPLE_DECAY);
  assert.equal(high.harmonicRatio, MAX_HARMONIC_RATIO);
  assert.equal(high.harmonicDepth, MAX_HARMONIC_DEPTH);
  assert.equal(high.upperHarmonicDecay, MAX_UPPER_HARMONIC_DECAY);
  assert.equal(high.resonanceDamping, MAX_RESONANCE_DAMPING);
});

test('easeOutCubic starts at 0, ends at 1, and decelerates smoothly', () => {
  assert.equal(easeOutCubic(0), 0);
  assert.equal(easeOutCubic(1), 1);
  const firstQuarter = easeOutCubic(0.25) - easeOutCubic(0);
  const lastQuarter = easeOutCubic(1) - easeOutCubic(0.75);
  assert.ok(firstQuarter > lastQuarter, 'expected faster initial expansion and smooth deceleration');
});

test('evaluateShockwaveSlot responds to rippleDecay and resonanceDamping in real time', () => {
  const base = {
    active: true,
    ageSec: 0,
    durationSec: 2.0,
    initialAmplitude: 1.0,
    startRadius: 0.056,
    endRadius: 0.34,
    smoothness: 1.15,
    decay: 1.15,
    resonanceDamping: 0.35,
  };
  const atStart = evaluateShockwaveSlot({ ...base, ageSec: 0 });
  const atPeak = evaluateShockwaveSlot({ ...base, ageSec: 0.25 });
  const atMidLowDecay = evaluateShockwaveSlot({ ...base, ageSec: 1.0 }, { rippleDecay: 0.4 });
  const atMidHighDecay = evaluateShockwaveSlot({ ...base, ageSec: 1.0 }, { rippleDecay: 2.8 });
  const atMidUnderdamped = evaluateShockwaveSlot(
    { ...base, ageSec: 0.7 },
    { resonanceDamping: 0.08 },
  );
  const atMidOverdamped = evaluateShockwaveSlot(
    { ...base, ageSec: 0.7 },
    { resonanceDamping: 0.95 },
  );
  const atEnd = evaluateShockwaveSlot({ ...base, ageSec: 2.0 });

  assert.equal(atStart.strength, 0);
  assert.ok(atPeak.strength > 0.5, `expected strong crest early in travel, got ${atPeak.strength}`);
  assert.ok(
    atMidLowDecay.strength > atMidHighDecay.strength * 2.5,
    `expected lower decay (${atMidLowDecay.strength}) to sustain much more mid-travel energy than high decay (${atMidHighDecay.strength})`,
  );
  assert.ok(
    atMidUnderdamped.strength > atMidOverdamped.strength,
    'underdamped resonance should maintain higher crest Q than critically damped',
  );
  assert.ok(
    atMidUnderdamped.width < atMidOverdamped.width,
    'underdamped resonance should focus a crisper wavefront while high damping broadens dispersion',
  );
  assert.equal(atEnd.strength, 0);
});

test('upperHarmonicDecay independently shapes upperHarmonicEnvelope without altering fundamental envelope', () => {
  const longUpper = sampleRippleEnvelopeCurve({
    rippleDecay: 1.15,
    harmonicRatio: 3.5,
    harmonicDepth: 0.85,
    upperHarmonicDecay: 0.5,
    resonanceDamping: 0.2,
  });
  const shortUpper = sampleRippleEnvelopeCurve({
    rippleDecay: 1.15,
    harmonicRatio: 3.5,
    harmonicDepth: 0.85,
    upperHarmonicDecay: 3.8,
    resonanceDamping: 0.2,
  });

  // Fundamental envelope must stay identical when only upperHarmonicDecay changes
  assert.equal(longUpper[24].envelope, shortUpper[24].envelope);
  // Upper-harmonic envelope must decay much faster at 3.8 than at 0.5
  assert.ok(
    longUpper[24].upperHarmonicEnvelope > shortUpper[24].upperHarmonicEnvelope * 3.0,
    `expected slow upper decay (${longUpper[24].upperHarmonicEnvelope}) >> fast upper decay (${shortUpper[24].upperHarmonicEnvelope})`,
  );

  // Verify harmonic breathing stays strictly bounded [0, 1] across extreme damping & upper decay
  const bUnder = evaluateHarmonicBreathing(1.25, 3.5, 0.9, 0.45, 0.08);
  const bOver = evaluateHarmonicBreathing(1.25, 3.5, 0.9, 3.9, 0.95);
  assert.ok(bUnder >= 0 && bUnder <= 1);
  assert.ok(bOver >= 0 && bOver <= 1);
  assert.notEqual(Number(bUnder.toFixed(4)), Number(bOver.toFixed(4)));
});

test('polyphonic spawnShockwave allows overlapping concentric ripples without cutting off active waves', () => {
  let sim = createInitialPupilPulseState();
  sim = spawnShockwave(sim, DEFAULT_PUPIL_PULSE_CONFIG, { amplitude: 1.0 });

  const stepped1 = stepPupilPulseSimulation(
    sim,
    { ...DEFAULT_PUPIL_PULSE_CONFIG, autoPulseEnabled: false },
    0.08,
    { coreActive: true },
  );
  let midState = stepped1.state;
  for (let i = 0; i < 4; i++) {
    midState = stepPupilPulseSimulation(
      midState,
      { ...DEFAULT_PUPIL_PULSE_CONFIG, autoPulseEnabled: false },
      0.08,
      { coreActive: true },
    ).state;
  }

  const withTwo = spawnShockwave(midState, DEFAULT_PUPIL_PULSE_CONFIG, { amplitude: 1.0 });
  const activeCount = withTwo.slots.filter((s) => s.active).length;
  assert.equal(activeCount, 2, 'both waves should remain concurrently active');
  assert.ok(withTwo.slots[0].ageSec > 0.3);
  assert.equal(withTwo.slots[1].ageSec, 0);
});

test('autoPulseEnabled emits periodic shockwaves faster at higher frequencyHz and halts when disabled', () => {
  const countEmissions = (frequencyHz: number, autoPulseEnabled: boolean): number => {
    let sim = createInitialPupilPulseState();
    sim.autoPhaseCycles = 0;
    let emissions = 0;
    const cfg = { ...DEFAULT_PUPIL_PULSE_CONFIG, frequencyHz, autoPulseEnabled };
    for (let i = 0; i < 80; i++) {
      const res = stepPupilPulseSimulation(sim, cfg, 0.05, { coreActive: true });
      sim = res.state;
      if (res.emittedAutoPulse) emissions++;
    }
    return emissions;
  };

  const slowCount = countEmissions(0.5, true);
  const fastCount = countEmissions(2.0, true);
  const disabledCount = countEmissions(2.0, false);

  assert.equal(disabledCount, 0);
  assert.ok(slowCount >= 1 && slowCount <= 3, `expected ~2 emissions at 0.5Hz over 4s, got ${slowCount}`);
  assert.ok(fastCount >= 7 && fastCount <= 9, `expected ~8 emissions at 2.0Hz over 4s, got ${fastCount}`);
  assert.ok(fastCount > slowCount * 3);
});
