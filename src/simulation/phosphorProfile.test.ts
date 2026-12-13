import test from 'node:test';
import assert from 'node:assert/strict';
import {
  getInterfacePhosphorProfile,
  INTERFACE_PHOSPHOR_PROFILES,
  remapColorToPhosphorProfile,
} from './phosphorProfile';

test('INTERFACE_PHOSPHOR_PROFILES defines cyan, amber, emerald, and ultraviolet with valid bounds', () => {
  const ids = INTERFACE_PHOSPHOR_PROFILES.map((p) => p.id);
  assert.deepEqual(ids, ['cyan', 'amber', 'emerald', 'ultraviolet']);

  for (const p of INTERFACE_PHOSPHOR_PROFILES) {
    assert.ok(p.label.length > 0);
    assert.ok(p.backdropGradient.includes('radial-gradient'));
    assert.ok(p.shaderMix >= 0 && p.shaderMix <= 1);
    for (const c of [...p.shaderPrimary, ...p.shaderAccent, ...p.shaderShadow]) {
      assert.ok(c >= 0 && c <= 1);
    }
    for (const c of [...p.wireframePrimaryRgb, ...p.wireframeAccentRgb, ...p.emitterCoreRgb]) {
      assert.ok(c >= 0 && c <= 255);
    }
  }
});

test('getInterfacePhosphorProfile falls back cleanly to cyan for unknown ids', () => {
  assert.equal(getInterfacePhosphorProfile('amber').id, 'amber');
  assert.equal(getInterfacePhosphorProfile('emerald').id, 'emerald');
  assert.equal(getInterfacePhosphorProfile('ultraviolet').id, 'ultraviolet');
  assert.equal(getInterfacePhosphorProfile('unknown-id').id, 'cyan');
  assert.equal(getInterfacePhosphorProfile(undefined).id, 'cyan');
});

test('remapColorToPhosphorProfile keeps default cyan identical and shifts alternate profiles cleanly', () => {
  const cyanSample: [number, number, number] = [0.18, 0.82, 0.96];

  // Cyan profile must preserve original pixels identically (shaderMix = 0)
  const cyanOut = remapColorToPhosphorProfile(cyanSample, getInterfacePhosphorProfile('cyan'));
  assert.deepEqual(cyanOut, cyanSample);

  // Amber profile must shift dominance to red/gold over blue
  const amberOut = remapColorToPhosphorProfile(cyanSample, getInterfacePhosphorProfile('amber'));
  assert.ok(amberOut[0] > amberOut[2] * 2.5, 'amber profile should strongly favor warm red-amber');

  // Emerald profile must shift dominance to green
  const emeraldOut = remapColorToPhosphorProfile(cyanSample, getInterfacePhosphorProfile('emerald'));
  assert.ok(emeraldOut[1] > emeraldOut[0] * 1.8 && emeraldOut[1] > emeraldOut[2] * 1.1);

  // Ultraviolet profile must favor violet (blue + red over green)
  const uvOut = remapColorToPhosphorProfile(cyanSample, getInterfacePhosphorProfile('ultraviolet'));
  assert.ok(uvOut[2] > uvOut[1] * 1.5 && uvOut[0] > uvOut[1]);

  // Deep obsidian black stays dark across all profiles
  const black: [number, number, number] = [0.004, 0.008, 0.012];
  for (const p of INTERFACE_PHOSPHOR_PROFILES) {
    const out = remapColorToPhosphorProfile(black, p);
    assert.ok(out[0] < 0.12 && out[1] < 0.12 && out[2] < 0.12);
  }
});
