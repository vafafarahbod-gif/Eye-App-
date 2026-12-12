import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeQuantumTelemetry,
  evaluateEntangledParticlePair,
} from './quantumState';

test('computeQuantumTelemetry distinguishes collapsed classical state from entangled superposition', () => {
  const classical = computeQuantumTelemetry(3.2, 0, 0.4, 45);
  assert.equal(classical.coherence, 0);
  assert.equal(classical.entropyBits, 0);
  assert.equal(classical.activeEigenShells, 0);
  assert.equal(classical.superpositionLabel, '|0⟩ Classical');

  const entangled = computeQuantumTelemetry(3.2, 1, 0.5, 45);
  assert.ok(entangled.coherence > 0.75 && entangled.coherence <= 1);
  assert.ok(entangled.bellCorrelation >= -1 && entangled.bellCorrelation <= 1);
  assert.ok(entangled.entropyBits > 0.85 && entangled.entropyBits <= 1);
  assert.equal(entangled.activeEigenShells, 4);
  assert.equal(entangled.superpositionLabel, '|Ψ⁺⟩ Entangled');
});

test('evaluateEntangledParticlePair reduces cleanly to classical coordinates at blend=0 and enforces antipodal entanglement at blend=1', () => {
  const classical = evaluateEntangledParticlePair(0.37, 2.4, 0, 0.16, 1.1);
  assert.equal(classical.spinUp.r, 0.16);
  assert.equal(classical.spinUp.theta, 1.1);
  assert.equal(classical.spinDown.r, 0.16);
  assert.equal(classical.spinDown.theta, 1.1);

  const entangled = evaluateEntangledParticlePair(0.37, 2.4, 1, 0.16, 1.1);
  assert.ok(entangled.spinUp.r >= 0.075 && entangled.spinUp.r <= 0.295);
  assert.ok(entangled.spinDown.r >= 0.075 && entangled.spinDown.r <= 0.295);

  // Antipodal spin-pair phase coupling (Δθ = π)
  let deltaTheta = Math.abs(entangled.spinDown.theta - entangled.spinUp.theta);
  if (deltaTheta > Math.PI) deltaTheta = Math.PI * 2 - deltaTheta;
  assert.ok(Math.abs(deltaTheta - Math.PI) < 1e-6, `expected antipodal Δθ ≈ π, got ${deltaTheta}`);

  // Probability amplitude conservation across the entangled pair
  const totalProb = entangled.spinUp.probability + entangled.spinDown.probability;
  assert.ok(Math.abs(totalProb - 1.0) < 1e-6, `pair probability must sum to 1, got ${totalProb}`);
});
