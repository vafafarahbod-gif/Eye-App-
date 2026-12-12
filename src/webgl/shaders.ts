export const backgroundVertexShader = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

export const backgroundFragmentShader = /* glsl */ `
  uniform float uTime;
  uniform float uCoreActive;
  varying vec2 vUv;

  void main() {
    vec2 p = vUv - 0.5;
    float d = length(p);

    vec3 deepBg = vec3(0.027, 0.051, 0.075);      // #070D13
    vec3 midNavy = vec3(0.048, 0.098, 0.145);     // atmospheric navy glow
    vec3 outerEdge = vec3(0.020, 0.038, 0.058);

    float breathe = 0.5 + 0.5 * sin(uTime * 0.55);
    float halo = exp(-d * d * 4.2) * (0.48 + 0.09 * breathe + uCoreActive * 0.18);
    float rimFade = smoothstep(0.45, 0.85, d);

    vec3 col = mix(deepBg, midNavy, halo);
    col = mix(col, outerEdge, rimFade * 0.65);

    // Subtle cyan ambient corona right behind the outer metallic frame
    float frameAura = exp(-pow((d - 0.34) * 5.2, 2.0)) * (0.045 + uCoreActive * 0.04);
    col += vec3(0.21, 0.83, 1.0) * frameAura;

    gl_FragColor = vec4(col, 1.0);
  }
`;

/**
 * Masked radial reference-texture ring shader.
 * Preserves 100% of the blueprint microscopic artwork while enabling independent ring rotation,
 * metallic specular reflections, breathing cyan energy field, micro-component flicker,
 * circular shockwave propagation, and interactive ring highlight.
 */
export const ringLayerVertexShader = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

export const ringLayerFragmentShader = /* glsl */ `
  uniform sampler2D uMap;
  uniform float uInnerR;
  uniform float uOuterR;
  uniform float uFeather;
  uniform float uTime;
  uniform float uEnergyIntensity;
  uniform float uCoreActive;
  uniform float uCoreHover;
  uniform float uPulseRadius;
  uniform float uPulseStrength;
  uniform float uHighlight;
  uniform float uMetallicSweep;
  uniform int uLayerMode; // 0: static frame/deck, 1: mechanical ring, 2: radial fiber field, 3: aperture

  varying vec2 vUv;

  float hash12(vec2 p) {
    vec3 p3 = fract(vec3(p.xyx) * 0.1031);
    p3 += dot(p3, p3.yzx + 33.33);
    return fract((p3.x + p3.y) * p3.z);
  }

  void main() {
    vec2 centered = vUv - 0.5;
    float r = length(centered);
    float angle = atan(centered.y, centered.x);

    float innerMask = smoothstep(uInnerR - uFeather, uInnerR + uFeather, r);
    float outerMask = 1.0 - smoothstep(uOuterR - uFeather, uOuterR + uFeather, r);
    float alpha = innerMask * outerMask;

    if (alpha < 0.002) discard;

    vec4 tex = texture2D(uMap, vUv);
    vec3 col = tex.rgb;
    float lum = dot(col, vec3(0.299, 0.587, 0.114));

    // Detect cyan/blue energy regions and gold/amber metallic regions directly from the reference pixels
    float cyanWeight = clamp((col.b - col.r) * 2.2, 0.0, 1.0) * smoothstep(0.16, 0.65, lum);
    float goldWeight = clamp((col.r - col.b) * 2.0, 0.0, 1.0) * smoothstep(0.18, 0.72, lum);

    if (uLayerMode == 0) {
      // Outer metallic frame & instrument bay: subtle gliding specular light across metallic bevels
      float sweepAngle = uTime * 0.24;
      float sheen = pow(0.5 + 0.5 * cos(angle * 2.0 - sweepAngle), 14.0);
      float outerBevel = smoothstep(0.468, 0.486, r) * (1.0 - smoothstep(0.486, 0.494, r));
      float innerBevel = smoothstep(0.446, 0.453, r) * (1.0 - smoothstep(0.453, 0.460, r));
      float metallicMask = (outerBevel + innerBevel * 0.65) * smoothstep(0.18, 0.65, lum);
      col += vec3(0.95, 0.88, 0.74) * sheen * metallicMask * 0.42 * uMetallicSweep;

      // Subtle living shimmer on bright instrument accents
      float microPulse = 0.5 + 0.5 * sin(uTime * 1.9 + angle * 5.0);
      col += col * cyanWeight * 0.10 * microPulse * uEnergyIntensity;
      col += col * goldWeight * 0.08 * (0.5 + 0.5 * sin(uTime * 1.4 - angle * 3.0)) * uEnergyIntensity;
    } else if (uLayerMode == 1) {
      // Concentric mechanical rings: metallic sheen + micro-component flicker + interactive ring highlight
      float sweep = pow(0.5 + 0.5 * cos(angle - uTime * 0.35), 10.0);
      col += vec3(0.88, 0.92, 0.96) * sweep * smoothstep(0.22, 0.75, lum) * 0.22 * uMetallicSweep;

      // Microscopic flickering electronic segments
      float seg = floor(angle * 64.0);
      float radBand = floor(r * 120.0);
      float h = hash12(vec2(seg, radBand));
      float flicker = step(0.91, h) * (0.5 + 0.5 * sin(uTime * (4.0 + h * 9.0) + h * 40.0));
      vec3 sparkCol = mix(vec3(0.21, 0.83, 1.0), vec3(1.0, 0.68, 0.26), step(0.955, h));
      col += sparkCol * flicker * 0.24 * uEnergyIntensity * smoothstep(0.12, 0.55, lum);

      // Subtle highlight edge when hovered/dragged
      if (uHighlight > 0.005) {
        float edgeIn = exp(-pow((r - uInnerR) * 180.0, 2.0));
        float edgeOut = exp(-pow((r - uOuterR) * 180.0, 2.0));
        col += vec3(0.32, 0.85, 1.0) * (0.14 + (edgeIn + edgeOut) * 0.48) * uHighlight;
      }
    } else if (uLayerMode == 2) {
      // Dense radial fiber-optic chamber
      float breathe = 0.5 + 0.5 * sin(uTime * 1.15 - r * 14.0);
      float radialRay = 0.5 + 0.5 * sin(angle * 96.0 + r * 6.0);

      // Breathing blue energy field
      col += vec3(0.18, 0.76, 1.0) * cyanWeight * (0.14 * breathe + 0.22 * uCoreActive) * uEnergyIntensity;

      // Subtle warm golden energy response on outer right/perimeter amber clusters
      float goldBreathe = 0.5 + 0.5 * sin(uTime * 0.9 + r * 16.0 - angle * 2.0);
      col += vec3(1.0, 0.68, 0.28) * goldWeight * (0.14 * goldBreathe + 0.14 * uCoreActive) * uEnergyIntensity;

      // Outward radial light ripples along existing bright filaments
      float waveOut = pow(0.5 + 0.5 * sin(r * 58.0 - uTime * 3.4), 6.0);
      col += vec3(0.45, 0.90, 1.0) * waveOut * cyanWeight * radialRay * 0.28 * uEnergyIntensity;

      // Interactive / periodic circular energy shockwave
      float waveDist = abs(r - uPulseRadius);
      float shock = exp(-waveDist * waveDist * 1600.0) * uPulseStrength;
      col += mix(vec3(0.28, 0.88, 1.0), vec3(0.95, 0.84, 0.58), smoothstep(0.14, 0.25, r))
             * shock * (0.35 + lum * 1.15) * uEnergyIntensity;
    } else if (uLayerMode == 3) {
      // Central mechanical aperture iris
      float pulse = 0.5 + 0.5 * sin(uTime * 2.2);
      float innerRim = exp(-pow((r - 0.041) * 160.0, 2.0));
      float outerRim = exp(-pow((r - 0.064) * 150.0, 2.0));
      col += vec3(0.32, 0.86, 1.0) * innerRim * (0.24 + 0.16 * pulse + uCoreHover * 0.38 + uCoreActive * 0.52) * uEnergyIntensity;
      col += vec3(0.88, 0.76, 0.54) * outerRim * (0.18 + uHighlight * 0.45 + uCoreActive * 0.28);
      if (uHighlight > 0.005) {
        col += vec3(0.35, 0.88, 1.0) * 0.15 * uHighlight;
      }
    }

    gl_FragColor = vec4(col, alpha);
    #include <colorspace_fragment>
  }
`;

/**
 * Layer 06: Additive fiber-optic radial pulses & periodic circular scanning waves.
 */
export const radialPulseVertexShader = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

export const radialPulseFragmentShader = /* glsl */ `
  uniform float uTime;
  uniform float uEnergyIntensity;
  uniform float uCoreActive;
  uniform float uPulseRadius;
  uniform float uPulseStrength;
  uniform float uQuantumBlend;
  varying vec2 vUv;

  float hash11(float p) {
    p = fract(p * 0.1031);
    p *= p + 33.33;
    p *= p + p;
    return fract(p);
  }

  void main() {
    vec2 p = vUv - 0.5;
    float r = length(p);
    float angle = atan(p.y, p.x);

    // Constrain strictly to the radial fiber-optic chamber (0.064 .. 0.312)
    float chamberMask = smoothstep(0.064, 0.078, r) * (1.0 - smoothstep(0.285, 0.314, r));
    if (chamberMask < 0.001) discard;

    // 180 fine radial fiber-optic channels
    float sectorCount = 180.0;
    float sectorF = (angle + 3.14159265) / (6.2831853) * sectorCount;
    float sectorId = floor(sectorF);
    float sectorLocal = fract(sectorF) - 0.5;
    float rayThin = exp(-sectorLocal * sectorLocal * 58.0);

    float seed = hash11(sectorId * 1.37);
    float seed2 = hash11(sectorId * 2.91 + 11.7);

    // Outward cyan energy pulse along radial pathways
    float speedOut = 0.14 + seed * 0.16;
    float headOut = fract(seed + uTime * speedOut * (1.0 + uCoreActive * 0.45));
    float rNorm = clamp((r - 0.068) / 0.235, 0.0, 1.0);
    float distOut = rNorm - headOut;
    float trailOut = exp(-abs(distOut) * 26.0) * smoothstep(-0.14, 0.0, distOut) * (1.0 - smoothstep(0.0, 0.03, distOut));
    // Emphasize inner/mid cyan corona
    float cyanZone = 1.0 - smoothstep(0.55, 0.98, rNorm);

    // Inward golden/amber particle impulses (stronger on right/outer hemisphere matching reference)
    float speedIn = 0.10 + seed2 * 0.13;
    float headIn = 1.0 - fract(seed2 + uTime * speedIn);
    float distIn = headIn - rNorm;
    float trailIn = exp(-abs(distIn) * 24.0) * smoothstep(-0.12, 0.0, distIn) * (1.0 - smoothstep(0.0, 0.03, distIn));
    float rightGoldBias = 0.55 + 0.45 * cos(angle + 0.15);
    float goldZone = smoothstep(0.18, 0.72, rNorm) * rightGoldBias;

    // Periodic delicate circular energy wave
    float autoWaveR = 0.072 + fract(uTime * 0.13) * 0.245;
    float autoWaveFade = sin(fract(uTime * 0.13) * 3.14159265);
    float autoRing = exp(-pow((r - autoWaveR) * 95.0, 2.0)) * autoWaveFade * 0.22;

    // Interactive click shockwave
    float clickRing = exp(-pow((r - uPulseRadius) * 65.0, 2.0)) * uPulseStrength * 0.85;

    // Fine rotating optical scanner hairline
    float scanAngle = mod(uTime * 0.28, 6.2831853) - 3.14159265;
    float angDiff = atan(sin(angle - scanAngle), cos(angle - scanAngle));
    float scanLine = exp(-angDiff * angDiff * 900.0) * 0.22;

    vec3 cyanCol = vec3(0.21, 0.83, 1.0);
    vec3 iceCol = vec3(0.55, 0.91, 1.0);
    vec3 goldCol = vec3(0.92, 0.72, 0.36);
    vec3 amberCol = vec3(1.0, 0.64, 0.23);
    vec3 violetCol = vec3(0.58, 0.40, 1.0);

    vec3 col = vec3(0.0);
    float classicalWeight = 1.0 - uQuantumBlend * 0.42;
    col += mix(cyanCol, iceCol, seed) * rayThin * trailOut * cyanZone * 0.58 * classicalWeight;
    col += mix(goldCol, amberCol, seed2) * rayThin * trailIn * goldZone * 0.52 * classicalWeight;
    col += mix(cyanCol, goldCol, smoothstep(0.16, 0.27, r)) * (autoRing + clickRing);
    col += iceCol * scanLine * (0.4 + 0.6 * rayThin);

    // Entangled Quantum Superposition standing-wave orbital interference shells & antipodal chords
    if (uQuantumBlend > 0.002) {
      // 4 quantized de Broglie standing-wave orbital probability shells (core line + luminous interference halo)
      float s1 = exp(-pow((r - 0.095) * 85.0, 2.0)) + exp(-pow((r - 0.095) * 32.0, 2.0)) * 0.35;
      float s2 = exp(-pow((r - 0.145) * 80.0, 2.0)) + exp(-pow((r - 0.145) * 30.0, 2.0)) * 0.35;
      float s3 = exp(-pow((r - 0.196) * 76.0, 2.0)) + exp(-pow((r - 0.196) * 28.0, 2.0)) * 0.32;
      float s4 = exp(-pow((r - 0.248) * 72.0, 2.0)) + exp(-pow((r - 0.248) * 26.0, 2.0)) * 0.30;
      float shellRings = s1 * 0.95 + s2 * 0.90 + s3 * 0.82 + s4 * 0.72;

      // 6-fold spherical-harmonic azimuthal interference lobes + counter-rotating phase beat
      float harmonicA = pow(0.5 + 0.5 * cos(angle * 6.0 + uTime * 1.25), 2.0);
      float harmonicB = pow(0.5 + 0.5 * cos(angle * 6.0 - uTime * 1.05 + r * 30.0), 2.0);
      float standingInterference = (0.38 + 0.62 * harmonicA) * shellRings;

      // Subtle radial probability density wave interference pattern between shells
      float probField = pow(0.5 + 0.5 * sin(r * 124.0 - uTime * 2.4) * cos(angle * 6.0 + uTime * 0.75), 3.0) * 0.22;

      // 6 diametric Bell-pair entanglement chords connecting opposite spin sectors (invariant under θ + π)
      float pairRay = pow(abs(cos(angle * 3.0 + uTime * 0.36)), 38.0);
      float pairWave = 0.45 + 0.55 * sin(r * 74.0 - uTime * 4.2);
      float entangleChords = pairRay * pairWave * 0.72;

      vec3 cherenkovViolet = vec3(0.66, 0.34, 1.0);
      vec3 quantumCyan = vec3(0.16, 0.94, 1.0);
      vec3 qShellCol = mix(quantumCyan, cherenkovViolet, 0.38 + 0.52 * harmonicB);
      vec3 qChordCol = mix(cherenkovViolet, vec3(0.74, 0.96, 1.0), 0.35 + 0.55 * harmonicA);
      col += qShellCol * (standingInterference * 0.78 + probField) * uQuantumBlend;
      col += qChordCol * entangleChords * uQuantumBlend;
    }

    float intensity = uEnergyIntensity * (0.78 + uCoreActive * 0.42 + uQuantumBlend * 0.22);
    col *= chamberMask * intensity;

    float alpha = clamp(length(col), 0.0, 0.92);
    gl_FragColor = vec4(col, alpha);
  }
`;

/**
 * Layer 07: GPU-accelerated instanced/attribute particle system (up to 50,000 fine particles).
 */
export const particleVertexShader = /* glsl */ `
  uniform float uTime;
  uniform float uPixelRatio;
  uniform float uStageScale;
  uniform float uEnergyIntensity;
  uniform float uCoreActive;
  uniform float uPulseRadius;
  uniform float uPulseStrength;
  uniform float uRingAngleCircuit;
  uniform float uQuantumBlend;

  attribute float aAngle;
  attribute vec2 aRadiusBounds;
  attribute vec2 aPhaseSpeed;
  attribute float aKind; // 0: cyan out, 1: gold in, 2: white micro-circuit spark, 3: left curved track bead
  attribute float aSize;
  attribute vec2 aEntangle; // x: shared Bell-pair seed [0..1], y: spin parity (+1 or -1)

  varying vec3 vColor;
  varying float vAlpha;
  varying float vQuantum;
  varying float vSpinWave;

  void main() {
    float phase = aPhaseSpeed.x;
    float speed = aPhaseSpeed.y;
    float rMin = aRadiusBounds.x;
    float rMax = aRadiusBounds.y;

    float r = rMin;
    float theta = aAngle;
    float alpha = 1.0;
    vec3 col = vec3(0.55, 0.91, 1.0);
    float sizeScale = 1.0;
    float spinWave = 0.0;
    float localQuantum = 0.0;

    if (aKind < 0.5) {
      // Stream 0: Outward cyan / ice-blue energy particles from central core
      float t = fract(phase + uTime * speed * (1.0 + uCoreActive * 0.55));
      float curvedT = pow(t, 0.86);
      r = mix(rMin, rMax, curvedT);
      theta = aAngle + curvedT * 0.08 * sin(phase * 19.0);
      alpha = sin(t * 3.14159265) * 0.72;
      col = mix(vec3(0.21, 0.83, 1.0), vec3(0.88, 0.97, 1.0), smoothstep(0.65, 1.0, fract(phase * 7.3)));
    } else if (aKind < 1.5) {
      // Stream 1: Inward champagne-gold & warm amber particles traveling toward center
      float t = fract(phase + uTime * speed * (1.0 + uCoreActive * 0.35));
      float invT = 1.0 - pow(t, 1.1);
      r = mix(rMin, rMax, invT);
      theta = aAngle - (1.0 - invT) * 0.12 + uRingAngleCircuit * 0.18;
      alpha = sin(t * 3.14159265) * 0.70;
      col = mix(vec3(0.85, 0.74, 0.52), vec3(1.0, 0.64, 0.23), fract(phase * 13.1));
    } else if (aKind < 2.5) {
      // Stream 2: Microscopic twinkling circuit nodes embedded in concentric rings
      r = mix(rMin, rMax, phase);
      theta = aAngle + uRingAngleCircuit * 0.35;
      float blink = pow(0.5 + 0.5 * sin(uTime * (2.5 + speed * 8.0) + phase * 62.8), 3.0);
      alpha = 0.12 + 0.68 * blink;
      col = mix(vec3(0.91, 0.97, 1.0), vec3(0.85, 0.74, 0.52), step(0.55, fract(phase * 11.7)));
      sizeScale = 0.78 + 0.42 * blink;
    } else {
      // Stream 3: Left curved track illuminated champagne-gold tracer beads
      float arcT = fract(phase + uTime * speed * 0.45);
      theta = mix(2.38, 3.90, arcT);
      r = rMin + sin(arcT * 6.2831853) * 0.004;
      alpha = sin(arcT * 3.14159265) * 0.84;
      col = mix(vec3(0.92, 0.81, 0.58), vec3(1.0, 0.75, 0.35), sin(arcT * 3.14159));
      sizeScale = 1.15;
    }

    // Entangled Quantum Superposition Mode for central core particle streams (aKind < 2.5)
    if (uQuantumBlend > 0.001 && aKind < 2.5) {
      localQuantum = uQuantumBlend;
      float pairSeed = aEntangle.x;
      float spinSign = aEntangle.y;

      // Quantize radial distribution into 4 discrete de Broglie orbital probability shells
      float rawShell = floor(pairSeed * 4.0);
      float shellIdx = spinSign > 0.0 ? rawShell : (3.0 - rawShell);
      float shellR = 0.092 + shellIdx * 0.052;

      // Shared Bell-pair wavefunction phase drives antipodal superposition tunneling
      float pairPhase = uTime * (1.85 + pairSeed * 1.45) + pairSeed * 106.814;
      spinWave = sin(pairPhase) * spinSign;
      float probAmp = 0.5 + 0.5 * spinWave;

      // Antipodal spin-mirror angle + 6-fold spherical-harmonic standing-wave oscillation
      float baseEntangleTheta = aAngle + (spinSign < 0.0 ? 3.14159265 : 0.0);
      float qTheta =
        baseEntangleTheta +
        sin(pairPhase * 0.5) * 0.16 * spinSign +
        uTime * 0.24 * spinSign +
        cos(pairPhase * 2.0 + phase * 12.0) * 0.035;

      // Radial probability cloud uncertainty around quantized shell + 6-lobe harmonic modulation
      float cloudSpread = (fract(pairSeed * 37.3 + phase * 11.1) - 0.5) * 0.024;
      float harmonicLobe = sin(qTheta * 6.0 + uTime * 1.3 * spinSign) * 0.017;
      float tunnelOffset = cos(pairPhase) * 0.013 * spinSign;
      float qR = clamp(shellR + harmonicLobe + cloudSpread + tunnelOffset, 0.074, 0.296);

      // Smoothly transition between classical radial flow and entangled quantum orbitals
      r = mix(r, qR, uQuantumBlend);
      theta = mix(theta, qTheta, uQuantumBlend);

      // Probability-conserving phase blink: as |↑⟩ tunnels out, antipodal |↓⟩ materializes
      float quantumAlpha = (0.26 + 0.74 * pow(probAmp, 0.78)) * (0.78 + 0.22 * sin(uTime * 5.2 + pairSeed * 41.0));
      alpha = mix(alpha, quantumAlpha, uQuantumBlend);

      // Chromatic spin-state interference: |↑⟩ electric quantum cyan-violet, |↓⟩ vivid Cherenkov violet-gold
      vec3 spinUpCol = mix(vec3(0.16, 0.95, 1.0), vec3(0.68, 0.38, 1.0), 0.32 + 0.58 * (1.0 - probAmp));
      vec3 spinDownCol = mix(vec3(0.72, 0.30, 1.0), vec3(1.0, 0.82, 0.42), 0.18 + 0.62 * probAmp);
      vec3 qCol = spinSign > 0.0 ? spinUpCol : spinDownCol;
      col = mix(col, qCol, uQuantumBlend * 0.95);

      // Expand probability wave-packet diameter so concentric diffraction rings read clearly
      sizeScale = mix(sizeScale, sizeScale * (1.65 + 0.95 * probAmp), uQuantumBlend);
    }

    // Shockwave surge response
    float waveDist = abs(r - uPulseRadius);
    float waveHit = exp(-waveDist * waveDist * 1100.0) * uPulseStrength;
    sizeScale += waveHit * 1.1;
    alpha = clamp(alpha * (0.66 + uEnergyIntensity * 0.34 + waveHit * 0.85), 0.0, 1.0);
    col = mix(col, vec3(0.91, 0.97, 1.0), waveHit * 0.55);

    float worldR = r * 2.0;
    float zQuantum = localQuantum * 0.016 * spinWave;
    vec3 worldPos = vec3(cos(theta) * worldR, sin(theta) * worldR, position.z + waveHit * 0.018 + zQuantum);

    vec4 mvPosition = modelViewMatrix * vec4(worldPos, 1.0);
    gl_Position = projectionMatrix * mvPosition;
    gl_PointSize = clamp(aSize * sizeScale * uStageScale * uPixelRatio * (2.6 / max(0.8, -mvPosition.z)), 1.0, 16.0);

    vColor = col;
    vAlpha = alpha;
    vQuantum = localQuantum;
    vSpinWave = spinWave;
  }
`;

export const particleFragmentShader = /* glsl */ `
  varying vec3 vColor;
  varying float vAlpha;
  varying float vQuantum;
  varying float vSpinWave;

  void main() {
    vec2 uv = gl_PointCoord - 0.5;
    float d2 = dot(uv, uv);
    if (d2 > 0.25) discard;

    float core = exp(-d2 * 28.0);
    float halo = exp(-d2 * 9.0) * 0.42;

    // Quantum wave-packet diffraction interference ring around each entangled probability cloud
    float dist = sqrt(d2);
    float diffRing = exp(-pow(dist - 0.31, 2.0) * 190.0) * (0.62 + 0.38 * abs(vSpinWave)) * vQuantum;
    float strength = core + halo + diffRing;

    vec3 col = vColor * (0.90 + core * 0.62 + diffRing * 0.65);
    gl_FragColor = vec4(col, clamp(strength * vAlpha, 0.0, 1.0));
  }
`;

/**
 * Layer 09: Central glossy black reflective sphere optical Fresnel & crescent overlay
 */
export const coreLensVertexShader = /* glsl */ `
  varying vec3 vNormal;
  varying vec3 vViewPos;
  varying vec2 vUv;
  void main() {
    vUv = uv;
    vNormal = normalize(normalMatrix * normal);
    vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
    vViewPos = -mvPos.xyz;
    gl_Position = projectionMatrix * mvPos;
  }
`;

export const coreLensFragmentShader = /* glsl */ `
  uniform float uTime;
  uniform float uCoreActive;
  uniform float uCoreHover;
  uniform float uEnergyIntensity;
  uniform float uQuantumBlend;
  varying vec3 vNormal;
  varying vec3 vViewPos;
  varying vec2 vUv;

  void main() {
    vec3 N = normalize(vNormal);
    vec3 V = normalize(vViewPos);
    float ndotv = max(dot(N, V), 0.0);
    float fresnel = pow(1.0 - ndotv, 3.6);

    // Deep obsidian black core (#010409)
    vec3 obsidian = vec3(0.002, 0.006, 0.016);

    // Crisp glossy upper-right specular crescent matching reference sphere
    vec3 lightDir1 = normalize(vec3(0.46 + 0.05 * sin(uTime * 0.45), 0.52 + 0.03 * cos(uTime * 0.35), 0.72));
    vec3 H1 = normalize(lightDir1 + V);
    float spec1 = pow(max(dot(N, H1), 0.0), 56.0);
    float crescent = smoothstep(0.72, 0.88, dot(N, normalize(vec3(0.56, 0.56, 0.60)))) * (1.0 - smoothstep(0.84, 0.95, ndotv));

    // Subtle cool ice-blue lower-right rim reflection
    vec3 lightDir2 = normalize(vec3(0.38, -0.68, 0.42));
    float cyanBounce = pow(max(dot(N, lightDir2), 0.0), 7.0) * fresnel;

    // Subtle warm champagne-gold upper-left edge bounce
    vec3 lightDir3 = normalize(vec3(-0.62, 0.38, 0.45));
    float goldBounce = pow(max(dot(N, lightDir3), 0.0), 6.0) * fresnel;

    vec3 col = obsidian;
    col += vec3(0.86, 0.95, 1.0) * (spec1 * 0.65 + crescent * 0.48);
    col += vec3(0.22, 0.82, 1.0) * cyanBounce * (0.45 + uCoreActive * 0.85 + uCoreHover * 0.45) * uEnergyIntensity;
    col += vec3(0.85, 0.74, 0.52) * goldBounce * (0.30 + uCoreActive * 0.35);

    float pulse = 0.5 + 0.5 * sin(uTime * 3.0);
    col += vec3(0.18, 0.76, 1.0) * fresnel * (0.06 + uCoreHover * 0.22 + uCoreActive * (0.42 + 0.15 * pulse)) * uEnergyIntensity;

    // Subtle Cherenkov violet-cyan quantum horizon interference shimmer when superposition is engaged
    if (uQuantumBlend > 0.002) {
      float az = atan(N.y, N.x);
      float qWave = 0.5 + 0.5 * sin(az * 6.0 - uTime * 2.8);
      float qRing = exp(-pow(ndotv - 0.38, 2.0) * 58.0);
      vec3 qHorizonCol = mix(vec3(0.18, 0.94, 1.0), vec3(0.68, 0.34, 1.0), qWave);
      col += qHorizonCol * (fresnel * 0.82 + qRing * 0.34) * uQuantumBlend * uEnergyIntensity;
    }

    gl_FragColor = vec4(col, 1.0);
    #include <colorspace_fragment>
  }
`;
