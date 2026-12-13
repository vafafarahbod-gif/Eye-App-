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
  uniform vec3 uProfilePrimary;
  uniform vec3 uProfileAccent;
  uniform vec3 uProfileShadow;
  uniform float uProfileMix;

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

    if (uProfileMix > 0.001) {
      float outLum = dot(col, vec3(0.299, 0.587, 0.114));
      float warmBias = clamp((col.r - col.b) * 1.45 + 0.22, 0.0, 1.0);
      vec3 midTint = mix(uProfilePrimary, uProfileAccent, warmBias);
      float specLift = smoothstep(0.70, 1.0, outLum) * 0.52;
      float shadowW = clamp(1.0 - outLum * 3.2, 0.0, 1.0) * 0.32;
      vec3 regraded = outLum * (midTint * 1.18 + specLift * (1.0 - midTint)) + uProfileShadow * shadowW;
      col = mix(col, clamp(regraded, 0.0, 1.25), uProfileMix);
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
  uniform vec4 uShockwaves[4]; // x=radius, y=strength, z=width, w=progress
  uniform float uPulseFrequency;
  uniform float uHarmonicRatio;
  uniform float uHarmonicDepth;
  uniform float uPupilBreathing;
  uniform float uQuantumBlend;
  uniform vec3 uProfilePrimary;
  uniform vec3 uProfileAccent;
  uniform float uProfileMix;
  uniform float uLayerOpacity;
  uniform float uChamberOuterR;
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

    // Constrain to the radial chamber (0.064 .. uChamberOuterR; 0.314 in optical-core, 0.486 in iris-image)
    float outerR = max(0.285, uChamberOuterR);
    float chamberMask = smoothstep(0.064, 0.078, r) * (1.0 - smoothstep(outerR - 0.029, outerR, r));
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
    float chamberSpan = max(0.235, outerR - 0.079);
    float rNorm = clamp((r - 0.068) / chamberSpan, 0.0, 1.0);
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

    // Multi-wave smooth radial shockwave ripples (4 concurrent ease-out waves with soft halo + harmonic wake)
    float smoothShockSum = 0.0;
    float wakeSum = 0.0;
    for (int i = 0; i < 4; i++) {
      vec4 sw = uShockwaves[i];
      if (sw.y > 0.001) {
        float wCore = max(0.009, sw.z);
        float wHalo = wCore * 2.45;
        float d = r - sw.x;
        float crest = exp(-(d * d) / (2.0 * wCore * wCore));
        float halo = exp(-(d * d) / (2.0 * wHalo * wHalo)) * 0.42;
        // Real-time tunable frequency harmonic wake behind the primary wavefront (d < 0)
        float behind = smoothstep(0.010, -wCore * 1.15, d) * smoothstep(-wCore * (4.2 + uHarmonicDepth * 2.4), -wCore * 1.0, d);
        float kHarm = (68.0 + uPulseFrequency * 18.0) * max(1.0, uHarmonicRatio);
        float overtone1 = 0.5 + 0.5 * cos(d * kHarm);
        float overtone2 = 0.5 + 0.5 * cos(d * kHarm * 2.0 + 0.6);
        float harmonicWake = behind * (overtone1 * 0.72 + overtone2 * 0.28) * uHarmonicDepth * 0.52;
        smoothShockSum += (crest * 0.85 + halo) * sw.y;
        wakeSum += harmonicWake * sw.y;
      }
    }

    // Soft asymptotic compression prevents additive white-out when 3-4 ripples overlap at high Hz
    float compressedShock = smoothShockSum / (1.0 + smoothShockSum * 1.15);
    float compressedWake = wakeSum / (1.0 + wakeSum * 1.25);

    // Frequency-synchronized inner pupil breathing corona (subtle translucent cyan aura)
    float pupilCorona = exp(-pow((r - 0.078) / 0.024, 2.0)) * (0.04 + 0.11 * uPupilBreathing) * uCoreActive;
    float clickRing = compressedShock * 0.44 + compressedWake * 0.42 + pupilCorona;
    float autoRing = 0.0;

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

    float intensity = uEnergyIntensity * (0.78 + uCoreActive * 0.42 + uQuantumBlend * 0.22) * uLayerOpacity;
    col *= chamberMask * intensity;

    if (uProfileMix > 0.001) {
      float pLum = dot(col, vec3(0.299, 0.587, 0.114));
      float pWarm = clamp((col.r - col.b) * 1.35 + 0.25, 0.0, 1.0);
      vec3 pTint = mix(uProfilePrimary, uProfileAccent, pWarm);
      col = mix(col, pLum * pTint * 1.35, uProfileMix);
    }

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
  uniform vec4 uShockwaves[4];
  uniform float uRingAngleCircuit;
  uniform float uQuantumBlend;
  uniform vec3 uProfilePrimary;
  uniform vec3 uProfileAccent;
  uniform float uProfileMix;
  uniform float uLayerOpacity;
  uniform float uIrisMode;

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

    // In iris-image mode, omit peripheral left-track beads and extend radial flow cleanly across the iris stroma
    if (uIrisMode > 0.5) {
      if (aKind >= 2.5) {
        alpha = 0.0;
      } else {
        r = mix(r, min(0.472, 0.068 + (r - 0.068) * 1.46), 1.0);
      }
    }

    // Smooth multi-wave shockwave surge response (particles surf every concurrent ripple smoothly)
    float waveHit = 0.0;
    for (int i = 0; i < 4; i++) {
      vec4 sw = uShockwaves[i];
      if (sw.y > 0.001) {
        float wd = r - sw.x;
        float ww = max(0.014, sw.z * 1.45);
        waveHit += exp(-(wd * wd) / (2.0 * ww * ww)) * sw.y;
      }
    }
    waveHit = clamp(waveHit, 0.0, 1.35);
    sizeScale += waveHit * 1.05;
    alpha = clamp(alpha * (0.66 + uEnergyIntensity * 0.34 + waveHit * 0.82) * uLayerOpacity, 0.0, 1.0);
    col = mix(col, vec3(0.91, 0.97, 1.0), min(0.65, waveHit * 0.52));

    if (uProfileMix > 0.001) {
      float ptLum = dot(col, vec3(0.299, 0.587, 0.114));
      float ptWarm = clamp((col.r - col.b) * 1.35 + 0.28, 0.0, 1.0);
      vec3 ptTint = mix(uProfilePrimary, uProfileAccent, ptWarm);
      col = mix(col, mix(ptTint, vec3(1.0), smoothstep(0.75, 1.0, ptLum) * 0.45), uProfileMix);
    }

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
  uniform vec3 uProfilePrimary;
  uniform vec3 uProfileAccent;
  uniform float uProfileMix;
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

    if (uProfileMix > 0.001) {
      float cLum = dot(col, vec3(0.299, 0.587, 0.114));
      float cWarm = clamp((col.r - col.b) * 1.2 + 0.2, 0.0, 1.0);
      vec3 cTint = mix(uProfilePrimary, uProfileAccent, cWarm);
      float specKeep = smoothstep(0.55, 0.95, cLum) * 0.6;
      vec3 cOut = cLum * (cTint * 1.15 + specKeep * (1.0 - cTint));
      // Keep deep obsidian interior pure black
      col = mix(col, cOut, uProfileMix * smoothstep(0.02, 0.18, cLum));
    }

    gl_FragColor = vec4(col, 1.0);
    #include <colorspace_fragment>
  }
`;

/**
 * Iris Image Stage Shader:
 * Preserves the exact supplied blue iris photograph RGB texture 1:1 while analytically
 * cropping black margins to the Optical Core circular footprint and layering only subtle
 * interactive shockwave illumination expanding from the actual pupil coordinates.
 */
export const irisPhotoVertexShader = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

export const irisPhotoFragmentShader = /* glsl */ `
  uniform sampler2D uMap;
  uniform sampler2D uCustomIrisMap;
  uniform float uHasCustomIris;     // 1.0 when local Upload or Infrared image replaces central photo
  uniform vec2 uCustomOffset;       // Operator center offset [-0.45..0.45]
  uniform float uCustomScale;       // Operator zoom scale [0.5..3.0]
  uniform vec2 uCustomAspectScale;  // Cover-fit aspect multiplier (scaleX, scaleY)
  uniform vec2 uIrisCenter;         // Atlas plate center in top-down photo [0..1] = (1024/2048, 1035/2048)
  uniform float uUvScale;           // (915/2048) / uOuterR
  uniform float uOuterR;            // Atlas outer circular radius in stage UV (~0.488)
  uniform float uPhotoR;            // Central iris photo radius in stage UV (~0.3093)
  uniform vec2 uPupilCenter;        // Central iris center in top-down stage [0..1]
  uniform float uViewMode;          // 0=RGB/IR, 1=Spectral RGB channel, 2=Luminance 3D Relief
  uniform float uSpectralChannel;   // 0=R, 1=G, 2=B, 3=Lum, 4=R-B contrast
  uniform float uReliefStrength;    // Luminance relief gradient gain [0.5..4.0]
  uniform float uReliefAzimuth;     // Directional light azimuth in radians
  uniform float uContrast;          // Optical contrast adjustment [0.5..1.8]
  uniform float uInfraredFilter;    // 1.0 applies clinical near-IR optical luminance pass on RGB sources
  uniform float uAtlasRingAlpha;    // 0.0 masks to crisp central iris circle (SVG renders dial); 1.0 includes baked plate ring
  uniform float uPulseRadius;
  uniform float uPulseStrength;
  uniform vec4 uShockwaves[4];     // x=radius, y=strength, z=width, w=progress
  uniform float uPulseFrequency;    // Hz (0.2 .. 2.4)
  uniform float uHarmonicRatio;     // Overtone multiple (1.0 .. 5.0)
  uniform float uHarmonicDepth;     // Overtone richness (0.0 .. 1.0)
  uniform float uPupilBreathing;    // Smooth 0..1 harmonic pupil breath value
  uniform float uCoreActive;
  uniform float uCoreHover;
  uniform float uEnergyIntensity;
  varying vec2 vUv;

  vec3 sampleCentralIris(vec2 stageImg) {
    if (uHasCustomIris > 0.5) {
      vec2 irisNorm = (stageImg - 0.5) / max(0.001, uPhotoR);
      vec2 imgCoord = vec2(0.5) + ((irisNorm * 0.5) / max(0.2, uCustomScale) - uCustomOffset) * uCustomAspectScale;
      vec2 texUv = vec2(imgCoord.x, 1.0 - imgCoord.y);
      float inBounds = step(0.0, texUv.x) * step(texUv.x, 1.0) * step(0.0, texUv.y) * step(texUv.y, 1.0);
      vec3 sampled = texture2D(uCustomIrisMap, clamp(texUv, 0.0, 1.0)).rgb;
      return mix(vec3(0.02, 0.04, 0.06), sampled, inBounds);
    }
    vec2 plateCoord = uIrisCenter + (stageImg - 0.5) * uUvScale;
    vec2 plateUv = vec2(plateCoord.x, 1.0 - plateCoord.y);
    return texture2D(uMap, clamp(plateUv, 0.0, 1.0)).rgb;
  }

  float rec709Lum(vec3 c) {
    return dot(c, vec3(0.2126, 0.7152, 0.0722));
  }

  void main() {
    // Convert Three.js bottom-up vUv to top-down stage image space [0..1]
    vec2 stageImg = vec2(vUv.x, 1.0 - vUv.y);
    float rStage = length(stageImg - 0.5);

    // Strictly mask circular atlas at r = 915px (eliminates baked top/bottom toolbar strips)
    float outerAlpha = 1.0 - smoothstep(uOuterR - 0.005, uOuterR + 0.002, rStage);
    if (outerAlpha < 0.002) discard;

    // Circular mask strictly isolating the central iris photo (r <= 580px on 2048px plate)
    float photoMask = 1.0 - smoothstep(uPhotoR - 0.003, uPhotoR + 0.001, rStage);
    float effectiveAlpha = mix(photoMask, outerAlpha, clamp(uAtlasRingAlpha, 0.0, 1.0));
    if (effectiveAlpha < 0.002) discard;

    // Sample outer atlas ring & clock dial from reference plate only when uAtlasRingAlpha > 0
    vec3 plateCol = vec3(0.0);
    if (uAtlasRingAlpha > 0.005) {
      vec2 plateCoord = uIrisCenter + (stageImg - 0.5) * uUvScale;
      vec2 plateUv = vec2(plateCoord.x, 1.0 - plateCoord.y);
      plateCol = texture2D(uMap, clamp(plateUv, 0.0, 1.0)).rgb;
    }

    // Evaluate 4 concurrent smooth radial shockwaves for subtle optical stromal refraction & glow
    vec2 fromPupil = stageImg - uPupilCenter;
    float distPupil = length(fromPupil);
    vec2 radialDir = distPupil > 0.0005 ? fromPupil / distPupil : vec2(0.0);

    float rippleRefract = 0.0;
    float rippleCrestGlow = 0.0;
    float rippleHaloGlow = 0.0;
    float rippleWakeGlow = 0.0;

    if (photoMask > 0.001) {
      // Taper refraction smoothly to zero at pupil center and outer iris rim so geometry stays pristine
      float refractEnv = smoothstep(0.045, 0.095, distPupil) * (1.0 - smoothstep(uPhotoR - 0.045, uPhotoR - 0.004, distPupil));
      for (int i = 0; i < 4; i++) {
        vec4 sw = uShockwaves[i];
        if (sw.y > 0.001) {
          float wCore = max(0.011, sw.z);
          float wHalo = wCore * 2.6;
          float d = distPupil - sw.x;
          float gaussCore = exp(-(d * d) / (2.0 * wCore * wCore));
          float gaussHalo = exp(-(d * d) / (2.0 * wHalo * wHalo));

          // Derivative of Gaussian gives a smooth radial optical lens swell/trough along the wavefront
          float lensSlope = -(d / (wCore * wCore)) * gaussCore * wCore;

          // Real-time tunable trailing harmonic overtones behind the advancing crest
          float trailingBand = smoothstep(0.008, -wCore * 1.15, d) * smoothstep(-wCore * (4.4 + uHarmonicDepth * 2.4), -wCore * 1.0, d);
          float kHarm = (68.0 + uPulseFrequency * 18.0) * max(1.0, uHarmonicRatio);
          float harmonicPrimary = 0.5 + 0.5 * cos(d * kHarm);
          float harmonicOvertone = 0.5 + 0.5 * cos(d * kHarm * 2.0 + 0.5);
          float harmonicWave = harmonicPrimary * 0.72 + harmonicOvertone * 0.28;
          float harmonicLens = sin(d * kHarm) * trailingBand * uHarmonicDepth * 0.22;

          rippleRefract += (lensSlope + harmonicLens) * sw.y * refractEnv;

          rippleCrestGlow += gaussCore * sw.y;
          rippleHaloGlow += gaussHalo * sw.y * 0.45;
          rippleWakeGlow += trailingBand * harmonicWave * sw.y * uHarmonicDepth * 0.56;
        }
      }
    }

    vec2 refractedStageImg = stageImg + radialDir * clamp(rippleRefract * 0.0042, -0.0048, 0.0048);
    vec3 centralCol = sampleCentralIris(refractedStageImg);

    // Apply optical inspection transforms ONLY inside the central iris photo circle
    if (photoMask > 0.001) {
      // Apply real-time optical contrast curve around mid-gray
      centralCol = clamp((centralCol - 0.5) * max(0.4, uContrast) + 0.5, 0.0, 1.0);

      if (uInfraredFilter > 0.5 && uViewMode < 0.5) {
        // Near-IR stromal depth contrast pass (emphasizes deep crypts & collarette ridge)
        float irLum = clamp(dot(centralCol, vec3(0.58, 0.30, 0.12)) * 1.15, 0.0, 1.0);
        float deepContrast = smoothstep(0.04, 0.96, irLum);
        vec3 irShadow = vec3(0.05, 0.06, 0.08);
        vec3 irMid = vec3(0.76, 0.42, 0.34);
        vec3 irHigh = vec3(0.98, 0.88, 0.82);
        centralCol = deepContrast < 0.55
          ? mix(irShadow, irMid, deepContrast / 0.55)
          : mix(irMid, irHigh, (deepContrast - 0.55) / 0.45);
      } else if (uViewMode > 0.5 && uViewMode < 1.5) {
        // Real Spectral RGB Channel Inspection
        if (uSpectralChannel < 0.5) {
          float rVal = centralCol.r;
          centralCol = vec3(rVal, rVal * 0.24, rVal * 0.16);
        } else if (uSpectralChannel < 1.5) {
          float gVal = centralCol.g;
          centralCol = vec3(gVal * 0.18, gVal, gVal * 0.42);
        } else if (uSpectralChannel < 2.5) {
          float bVal = centralCol.b;
          centralCol = vec3(bVal * 0.14, bVal * 0.62, bVal);
        } else if (uSpectralChannel < 3.5) {
          float lVal = rec709Lum(centralCol);
          centralCol = vec3(lVal * 0.90, lVal * 0.96, lVal);
        } else {
          // Real R - B Chromatic Contrast map (cool cyan = B>R, warm amber = R>B)
          float diff = clamp((centralCol.r - centralCol.b) * 1.65 + 0.5, 0.0, 1.0);
          float lVal = rec709Lum(centralCol);
          vec3 coolCol = vec3(0.12, 0.78, 0.98);
          vec3 midCol = vec3(0.45, 0.56, 0.64);
          vec3 warmCol = vec3(0.96, 0.68, 0.26);
          vec3 ramp = diff < 0.5
            ? mix(coolCol, midCol, diff * 2.0)
            : mix(midCol, warmCol, (diff - 0.5) * 2.0);
          centralCol = ramp * (0.30 + lVal * 1.15);
        }
      } else if (uViewMode >= 1.5) {
        // Luminance-Based 3D Relief Preview (Sobel optical brightness gradient approximation)
        float eps = 0.0022;
        float tl = rec709Lum(sampleCentralIris(stageImg + vec2(-eps, -eps)));
        float tc = rec709Lum(sampleCentralIris(stageImg + vec2(0.0, -eps)));
        float tr = rec709Lum(sampleCentralIris(stageImg + vec2(eps, -eps)));
        float ml = rec709Lum(sampleCentralIris(stageImg + vec2(-eps, 0.0)));
        float mc = rec709Lum(centralCol);
        float mr = rec709Lum(sampleCentralIris(stageImg + vec2(eps, 0.0)));
        float bl = rec709Lum(sampleCentralIris(stageImg + vec2(-eps, eps)));
        float bc = rec709Lum(sampleCentralIris(stageImg + vec2(0.0, eps)));
        float br = rec709Lum(sampleCentralIris(stageImg + vec2(eps, eps)));

        float gx = (tr + 2.0 * mr + br) - (tl + 2.0 * ml + bl);
        float gy = (bl + 2.0 * bc + br) - (tl + 2.0 * tc + tr);
        float gain = max(0.5, uReliefStrength) * 3.8;
        vec3 N = normalize(vec3(-gx * gain, gy * gain, 1.0));

        vec3 Lkey = normalize(vec3(cos(uReliefAzimuth) * 0.76, sin(uReliefAzimuth) * 0.76, 0.64));
        vec3 Lrim = normalize(vec3(-cos(uReliefAzimuth) * 0.6, -sin(uReliefAzimuth) * 0.6, 0.45));
        vec3 V = vec3(0.0, 0.0, 1.0);
        vec3 H = normalize(Lkey + V);

        float diffKey = max(0.0, dot(N, Lkey));
        float diffRim = max(0.0, dot(N, Lrim));
        float spec = pow(max(0.0, dot(N, H)), 26.0) * 0.45;
        // Subtle contour elevation rings derived directly from luminance steps
        float contour = smoothstep(0.92, 0.99, abs(sin(mc * 31.4159)));

        vec3 baseTint = mix(vec3(0.08, 0.22, 0.30), centralCol * 1.05, 0.52);
        vec3 lit = baseTint * (0.24 + diffKey * 0.98)
                 + vec3(0.24, 0.84, 1.0) * diffRim * 0.24
                 + vec3(0.95, 0.88, 0.72) * spec
                 + vec3(0.22, 0.82, 1.0) * contour * 0.14;
        centralCol = clamp(lit, 0.0, 1.2);
      }
    }

    vec3 col = uAtlasRingAlpha > 0.005 ? mix(plateCol, centralCol, photoMask) : centralCol;

    // Smooth multi-band radial shockwave illumination with soft tone-compression (preserves iris fiber detail at high Hz)
    float lum = rec709Lum(col);
    float radialProgress = smoothstep(0.07, uPhotoR, distPupil);
    vec3 crestCol = mix(vec3(0.32, 0.88, 1.0), vec3(0.95, 0.84, 0.58), radialProgress * 0.72);
    vec3 haloCol = mix(vec3(0.14, 0.68, 0.96), vec3(0.48, 0.82, 0.98), radialProgress * 0.5);
    float totalShock = rippleCrestGlow / (1.0 + rippleCrestGlow * 1.25);
    float totalHalo = (rippleHaloGlow + rippleWakeGlow) / (1.0 + (rippleHaloGlow + rippleWakeGlow) * 1.35);

    // Preserve highlight headroom on already bright blue stromal fibers
    float fiberHeadroom = clamp(1.12 - lum * 0.52, 0.36, 1.0);
    col += (crestCol * totalShock * (0.18 + lum * 0.32) + haloCol * totalHalo * (0.09 + lum * 0.16))
           * fiberHeadroom * photoMask * uEnergyIntensity;

    // Gentle frequency-locked pupil margin breathing aura when diagnostic mode is active
    float pupilBreathRing = exp(-pow((distPupil - 0.075) / 0.025, 2.0))
                          * (0.025 + 0.075 * uPupilBreathing)
                          * uCoreActive * photoMask;
    col += vec3(0.24, 0.82, 1.0) * pupilBreathRing * uEnergyIntensity;

    // Fine limbal hairline rim around iris photo perimeter
    float photoRim = exp(-pow((rStage - (uPhotoR - 0.0025)) * 460.0, 2.0));
    col += vec3(0.28, 0.82, 0.98) * photoRim * (0.14 + uCoreHover * 0.18 + uCoreActive * (0.22 + 0.08 * uPupilBreathing));

    gl_FragColor = vec4(col, effectiveAlpha);
    #include <colorspace_fragment>
  }
`;


