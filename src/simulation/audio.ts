import { InstrumentSpec, RingSpec } from './instruments';
import { clamp, DEFAULT_HUD_SETTINGS, HudSettings } from './kinematics';
import { computeEffectiveMasterGain } from './masterAudioControl';
import { TickCrossEvent } from './outerRingPhysics';

export type UiButtonPhase = 'hover' | 'press' | 'release' | 'activate' | 'deactivate';

export interface ContinuousAudioState {
  coreActiveBlend: number;
  coreHoverBlend: number;
  energyIntensity: number;
  particleVelocity: number;
  outerRingVelocityDeg: number;
  outerRingAngleDeg: number;
  innerRingDragId: RingSpec['id'] | null;
  innerRingVelocityRad: number;
  instrumentActivity: number;
}

/**
 * Hash a component ID string into deterministic [0..1] parameters so every
 * individual button, instrument, and indicator has a distinct tonal signature.
 */
function hashString(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0) / 4294967295;
}

/**
 * Cinematic, real-time procedural Web Audio engine with spatial stereo panning,
 * multi-bus mixing, dynamic compression, continuous ambient soundscape,
 * velocity-synchronized mechanical ring ratchets/servos, and distinct acoustic
 * identities for every instrument and UI control.
 */
export class HudAudioEngine {
  private ctx: AudioContext | null = null;
  private compressor: DynamicsCompressorNode | null = null;
  private masterGain: GainNode | null = null;
  private analyser: AnalyserNode | null = null;
  private ambientBus: GainNode | null = null;
  private mechanicalBus: GainNode | null = null;
  private electronicBus: GainNode | null = null;
  private coreBus: GainNode | null = null;
  private buttonBus: GainNode | null = null;
  private hoverBus: GainNode | null = null;

  private noiseBuffer: AudioBuffer | null = null;
  private pinkNoiseBuffer: AudioBuffer | null = null;

  // Continuous ambient & servo beds
  private subOscA: OscillatorNode | null = null;
  private subOscB: OscillatorNode | null = null;
  private machineryOsc: OscillatorNode | null = null;
  private harmonicOsc: OscillatorNode | null = null;
  private ventFilter: BiquadFilterNode | null = null;
  private ventGain: GainNode | null = null;
  private coreHumGain: GainNode | null = null;
  private coreHumFilter: BiquadFilterNode | null = null;
  private cyanTextureGain: GainNode | null = null;
  private cyanTextureFilter: BiquadFilterNode | null = null;

  // Outer measurement ring continuous servo + mechanical friction
  private outerServoOsc: OscillatorNode | null = null;
  private outerServoGain: GainNode | null = null;
  private outerServoPanner: StereoPannerNode | null = null;
  private outerFrictionFilter: BiquadFilterNode | null = null;
  private outerFrictionGain: GainNode | null = null;

  // Inner concentric ring continuous drag servo + friction
  private innerServoOsc: OscillatorNode | null = null;
  private innerServoGain: GainNode | null = null;
  private innerFrictionFilter: BiquadFilterNode | null = null;
  private innerFrictionGain: GainNode | null = null;

  private settings: HudSettings = { ...DEFAULT_HUD_SETTINGS };
  private unlocked = false;
  private suspendedForMedia = false;

  // Rate-limiting & anti-collision timestamps (ms)
  private lastOuterTickMs = 0;
  private lastInnerTickMs = 0;
  private lastHoverMs = 0;
  private lastDataPointMs = 0;
  private lastAmbientBlipMs = 0;
  private lastLeftSweepMs = 0;

  public applySettings(next: HudSettings): void {
    this.settings = { ...next };
    this.syncBusGains();
  }

  /**
   * Suspends all synthesized Web Audio output while an external media overlay (e.g. MP4 intro video) is active.
   */
  public suspendForMedia(): void {
    this.suspendedForMedia = true;
    if (this.ctx && this.masterGain) {
      const now = this.ctx.currentTime;
      this.masterGain.gain.cancelScheduledValues(now);
      this.masterGain.gain.setTargetAtTime(0.0001, now, 0.01);
      if (this.ctx.state === 'running') {
        void this.ctx.suspend().catch(() => {});
      }
    }
  }

  /**
   * Restores synthesized Web Audio output according to the operator's current volume and mute settings.
   */
  public resumeFromMedia(): void {
    if (!this.suspendedForMedia) return;
    this.suspendedForMedia = false;
    if (!this.ctx) return;
    if (this.unlocked && this.ctx.state === 'suspended') {
      void this.ctx
        .resume()
        .then(() => {
          if (!this.suspendedForMedia) {
            this.syncBusGains();
          }
        })
        .catch(() => {});
    } else {
      this.syncBusGains();
    }
  }

  /**
   * Respects browser autoplay restrictions: initializes or resumes AudioContext
   * strictly inside a permitted user gesture.
   */
  public unlock(): void {
    if (this.suspendedForMedia) return;
    if (this.unlocked && this.ctx?.state === 'running') return;
    this.ensureGraph();
    if (this.ctx && this.ctx.state === 'suspended') {
      void this.ctx.resume().then(() => {
        if (this.suspendedForMedia) return;
        this.unlocked = true;
        this.syncBusGains();
      });
    } else if (this.ctx) {
      this.unlocked = true;
      this.syncBusGains();
    }
  }

  private ensureGraph(): void {
    if (this.ctx || typeof window === 'undefined') return;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    const ctx = new AudioCtx();

    // Master dynamics compressor prevents distortion & harsh click stacking
    const compressor = ctx.createDynamicsCompressor();
    compressor.threshold.value = -16;
    compressor.knee.value = 18;
    compressor.ratio.value = 6;
    compressor.attack.value = 0.004;
    compressor.release.value = 0.14;

    const masterGain = ctx.createGain();
    masterGain.gain.value = 0.0001;

    const analyser = ctx.createAnalyser();
    analyser.fftSize = 1024;
    analyser.smoothingTimeConstant = 0.74;
    analyser.minDecibels = -92;
    analyser.maxDecibels = -16;

    compressor.connect(masterGain);
    masterGain.connect(analyser);
    analyser.connect(ctx.destination);

    const makeBus = () => {
      const g = ctx.createGain();
      g.gain.value = 0.5;
      g.connect(compressor);
      return g;
    };

    const ambientBus = makeBus();
    const mechanicalBus = makeBus();
    const electronicBus = makeBus();
    const coreBus = makeBus();
    const buttonBus = makeBus();
    const hoverBus = makeBus();

    this.ctx = ctx;
    this.compressor = compressor;
    this.masterGain = masterGain;
    this.analyser = analyser;
    this.ambientBus = ambientBus;
    this.mechanicalBus = mechanicalBus;
    this.electronicBus = electronicBus;
    this.coreBus = coreBus;
    this.buttonBus = buttonBus;
    this.hoverBus = hoverBus;

    this.noiseBuffer = this.createWhiteNoiseBuffer(ctx, 2.0);
    this.pinkNoiseBuffer = this.createPinkNoiseBuffer(ctx, 3.0);

    this.buildContinuousBeds(ctx);
    this.syncBusGains();
  }

  private createWhiteNoiseBuffer(ctx: AudioContext, durationSec: number): AudioBuffer {
    const length = Math.floor(ctx.sampleRate * durationSec);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let seed = 48271;
    for (let i = 0; i < length; i++) {
      seed = (seed * 16807) % 2147483647;
      data[i] = (seed / 2147483647) * 2 - 1;
    }
    return buffer;
  }

  private createPinkNoiseBuffer(ctx: AudioContext, durationSec: number): AudioBuffer {
    const length = Math.floor(ctx.sampleRate * durationSec);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let b0 = 0;
    let b1 = 0;
    let b2 = 0;
    let b3 = 0;
    let b4 = 0;
    let b5 = 0;
    let b6 = 0;
    let seed = 918273;
    for (let i = 0; i < length; i++) {
      seed = (seed * 16807) % 2147483647;
      const white = (seed / 2147483647) * 2 - 1;
      b0 = 0.99886 * b0 + white * 0.0555179;
      b1 = 0.99332 * b1 + white * 0.0750759;
      b2 = 0.96900 * b2 + white * 0.1538520;
      b3 = 0.86650 * b3 + white * 0.3104856;
      b4 = 0.55000 * b4 + white * 0.5329522;
      b5 = -0.7616 * b5 - white * 0.0168980;
      data[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.085;
      b6 = white * 0.115926;
    }
    return buffer;
  }

  private buildContinuousBeds(ctx: AudioContext): void {
    if (!this.ambientBus || !this.coreBus || !this.mechanicalBus || !this.pinkNoiseBuffer || !this.noiseBuffer) {
      return;
    }

    // 1. Central Core Sub-Bass Electromagnetic Resonance Bed
    const coreFilter = ctx.createBiquadFilter();
    coreFilter.type = 'lowpass';
    coreFilter.frequency.value = 135;
    coreFilter.Q.value = 1.8;

    const coreHumGain = ctx.createGain();
    coreHumGain.gain.value = 0.045;

    const subA = ctx.createOscillator();
    subA.type = 'sine';
    subA.frequency.value = 46;

    const subB = ctx.createOscillator();
    subB.type = 'sine';
    subB.frequency.value = 69.2; // fifth resonance beating gently
    const subBGain = ctx.createGain();
    subBGain.gain.value = 0.32;

    subA.connect(coreFilter);
    subB.connect(subBGain);
    subBGain.connect(coreFilter);
    coreFilter.connect(coreHumGain);
    coreHumGain.connect(this.coreBus);

    subA.start();
    subB.start();

    this.subOscA = subA;
    this.subOscB = subB;
    this.coreHumFilter = coreFilter;
    this.coreHumGain = coreHumGain;

    // 2. Ambient Low-Frequency Machinery Hum + Distant Harmonic Shimmer
    const machFilter = ctx.createBiquadFilter();
    machFilter.type = 'lowpass';
    machFilter.frequency.value = 160;
    const machGain = ctx.createGain();
    machGain.gain.value = 0.032;

    const machOsc = ctx.createOscillator();
    machOsc.type = 'triangle';
    machOsc.frequency.value = 92.5;
    machOsc.connect(machFilter);
    machFilter.connect(machGain);
    machGain.connect(this.ambientBus);
    machOsc.start();
    this.machineryOsc = machOsc;

    const harmOsc = ctx.createOscillator();
    harmOsc.type = 'sine';
    harmOsc.frequency.value = 396;
    const harmGain = ctx.createGain();
    harmGain.gain.value = 0.008;
    harmOsc.connect(harmGain);
    harmGain.connect(this.ambientBus);
    harmOsc.start();
    this.harmonicOsc = harmOsc;

    // 3. Soft Futuristic Ventilation & Subtle Electronic Air Bed
    const ventSrc = ctx.createBufferSource();
    ventSrc.buffer = this.pinkNoiseBuffer;
    ventSrc.loop = true;

    const ventFilter = ctx.createBiquadFilter();
    ventFilter.type = 'bandpass';
    ventFilter.frequency.value = 285;
    ventFilter.Q.value = 1.4;

    const ventGain = ctx.createGain();
    ventGain.gain.value = 0.028;

    ventSrc.connect(ventFilter);
    ventFilter.connect(ventGain);
    ventGain.connect(this.ambientBus);
    ventSrc.start();

    this.ventFilter = ventFilter;
    this.ventGain = ventGain;

    // 4. Cyan Radial Energy Network Crystalline Electromagnetic Texture
    const cyanSrc = ctx.createBufferSource();
    cyanSrc.buffer = this.noiseBuffer;
    cyanSrc.loop = true;

    const cyanFilter = ctx.createBiquadFilter();
    cyanFilter.type = 'bandpass';
    cyanFilter.frequency.value = 2400;
    cyanFilter.Q.value = 6.0;

    const cyanGain = ctx.createGain();
    cyanGain.gain.value = 0.005;

    cyanSrc.connect(cyanFilter);
    cyanFilter.connect(cyanGain);
    cyanGain.connect(this.ambientBus);
    cyanSrc.start();

    this.cyanTextureFilter = cyanFilter;
    this.cyanTextureGain = cyanGain;

    // 5. Outer Measurement Ring Continuous Servo + Rotational Mechanical Friction
    const outerPanner = this.createPannerNode(ctx, 0);
    outerPanner.connect(this.mechanicalBus);

    const outerServoOsc = ctx.createOscillator();
    outerServoOsc.type = 'triangle';
    outerServoOsc.frequency.value = 115;
    const outerServoFilter = ctx.createBiquadFilter();
    outerServoFilter.type = 'bandpass';
    outerServoFilter.frequency.value = 340;
    outerServoFilter.Q.value = 2.2;
    const outerServoGain = ctx.createGain();
    outerServoGain.gain.value = 0.0001;

    outerServoOsc.connect(outerServoFilter);
    outerServoFilter.connect(outerServoGain);
    outerServoGain.connect(outerPanner);
    outerServoOsc.start();

    const outerFricSrc = ctx.createBufferSource();
    outerFricSrc.buffer = this.pinkNoiseBuffer;
    outerFricSrc.loop = true;
    const outerFricFilter = ctx.createBiquadFilter();
    outerFricFilter.type = 'bandpass';
    outerFricFilter.frequency.value = 1150;
    outerFricFilter.Q.value = 3.2;
    const outerFricGain = ctx.createGain();
    outerFricGain.gain.value = 0.0001;

    outerFricSrc.connect(outerFricFilter);
    outerFricFilter.connect(outerFricGain);
    outerFricGain.connect(outerPanner);
    outerFricSrc.start();

    this.outerServoOsc = outerServoOsc;
    this.outerServoGain = outerServoGain;
    this.outerServoPanner = outerPanner;
    this.outerFrictionFilter = outerFricFilter;
    this.outerFrictionGain = outerFricGain;

    // 6. Inner Concentric Rings Continuous Drag Servo + Friction
    const innerServoOsc = ctx.createOscillator();
    innerServoOsc.type = 'sine';
    innerServoOsc.frequency.value = 180;
    const innerServoGain = ctx.createGain();
    innerServoGain.gain.value = 0.0001;
    innerServoOsc.connect(innerServoGain);
    innerServoGain.connect(this.mechanicalBus);
    innerServoOsc.start();

    const innerFricSrc = ctx.createBufferSource();
    innerFricSrc.buffer = this.pinkNoiseBuffer;
    innerFricSrc.loop = true;
    const innerFricFilter = ctx.createBiquadFilter();
    innerFricFilter.type = 'bandpass';
    innerFricFilter.frequency.value = 820;
    innerFricFilter.Q.value = 2.8;
    const innerFricGain = ctx.createGain();
    innerFricGain.gain.value = 0.0001;

    innerFricSrc.connect(innerFricFilter);
    innerFricFilter.connect(innerFricGain);
    innerFricGain.connect(this.mechanicalBus);
    innerFricSrc.start();

    this.innerServoOsc = innerServoOsc;
    this.innerServoGain = innerServoGain;
    this.innerFrictionFilter = innerFricFilter;
    this.innerFrictionGain = innerFricGain;
  }

  private syncBusGains(): void {
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    if (this.suspendedForMedia) {
      this.masterGain.gain.setTargetAtTime(0.0001, now, 0.01);
      return;
    }
    const s = this.settings;
    const activeMaster = computeEffectiveMasterGain(
      s.masterVolume,
      s.audioIntensity,
      s.muted,
      s.soundEnabled,
    );

    this.masterGain.gain.setTargetAtTime(activeMaster, now, 0.025);
    this.ambientBus?.gain.setTargetAtTime(clamp(s.ambientVolume, 0, 1.2), now, 0.08);
    this.mechanicalBus?.gain.setTargetAtTime(clamp(s.mechanicalVolume, 0, 1.2), now, 0.04);
    this.electronicBus?.gain.setTargetAtTime(clamp(s.electronicVolume, 0, 1.2), now, 0.04);
    this.coreBus?.gain.setTargetAtTime(clamp(s.coreVolume, 0, 1.2), now, 0.06);
    this.buttonBus?.gain.setTargetAtTime(clamp(s.buttonVolume, 0, 1.2), now, 0.04);
    this.hoverBus?.gain.setTargetAtTime(clamp(s.hoverVolume, 0, 1.2), now, 0.04);
  }

  private isAudible(): boolean {
    return Boolean(
      !this.suspendedForMedia &&
        this.ctx &&
        this.unlocked &&
        this.ctx.state === 'running' &&
        !this.settings.muted &&
        this.settings.soundEnabled,
    );
  }

  private createPannerNode(ctx: AudioContext, panX: number): StereoPannerNode {
    const panner = ctx.createStereoPanner();
    panner.pan.value = this.settings.spatialAudio ? clamp(panX, -0.85, 0.85) : 0;
    return panner;
  }

  private panForBlueprintX(x: number): number {
    return clamp(((x - 500) / 500) * 0.82, -0.82, 0.82);
  }

  /**
   * Called at ~20Hz from the main simulation loop to dynamically modulate
   * continuous ambience, core electromagnetic hum, radial cyan energy texture,
   * and mechanical servo/friction beds.
   */
  public updateContinuousAudio(state: ContinuousAudioState): void {
    if (!this.isAudible() || !this.ctx) return;
    const now = this.ctx.currentTime;
    const energy = clamp(state.energyIntensity, 0.3, 2.0);
    const coreBoost = state.coreActiveBlend;

    // Core sub-bass electromagnetic hum tracks core activation & hover
    if (this.subOscA && this.subOscB && this.coreHumFilter && this.coreHumGain) {
      const baseFreq = 45 + coreBoost * 11 + state.coreHoverBlend * 4;
      this.subOscA.frequency.setTargetAtTime(baseFreq, now, 0.12);
      this.subOscB.frequency.setTargetAtTime(baseFreq * 1.503, now, 0.12);
      this.coreHumFilter.frequency.setTargetAtTime(115 + coreBoost * 145 + state.coreHoverBlend * 55, now, 0.12);
      this.coreHumGain.gain.setTargetAtTime(
        (0.04 + coreBoost * 0.055 + state.coreHoverBlend * 0.022) * Math.min(1.3, energy),
        now,
        0.1,
      );
    }

    // Machinery hum & ventilation respond subtly to energy & instrument activity
    if (this.machineryOsc && this.ventFilter && this.ventGain && this.harmonicOsc) {
      this.machineryOsc.frequency.setTargetAtTime(92 + coreBoost * 14 + state.instrumentActivity * 6, now, 0.2);
      this.ventFilter.frequency.setTargetAtTime(270 + energy * 95 + coreBoost * 110, now, 0.2);
      this.ventGain.gain.setTargetAtTime(0.024 + coreBoost * 0.015, now, 0.2);
      this.harmonicOsc.frequency.setTargetAtTime(396 + Math.sin(now * 0.35) * 6 + coreBoost * 48, now, 0.25);
    }

    // Cyan radial energy network crystalline texture tracks particle velocity & energy
    if (this.cyanTextureFilter && this.cyanTextureGain) {
      const velNorm = clamp(state.particleVelocity, 0.2, 2.5);
      this.cyanTextureFilter.frequency.setTargetAtTime(1900 + velNorm * 650 + coreBoost * 900, now, 0.15);
      this.cyanTextureGain.gain.setTargetAtTime(
        (0.004 + coreBoost * 0.009) * Math.min(1.4, energy),
        now,
        0.15,
      );
    }

    // Outer measurement ring velocity-driven servo & mechanical rotational friction
    const outerSpeed = Math.abs(state.outerRingVelocityDeg);
    const outerNorm = clamp(outerSpeed / 140, 0, 1);
    if (
      this.outerServoOsc &&
      this.outerServoGain &&
      this.outerServoPanner &&
      this.outerFrictionFilter &&
      this.outerFrictionGain
    ) {
      const targetServoGain = outerNorm > 0.015 ? 0.006 + outerNorm * 0.068 : 0.0001;
      const dirPitch = state.outerRingVelocityDeg >= 0 ? 1.04 : 0.96;
      this.outerServoOsc.frequency.setTargetAtTime((105 + outerNorm * 145) * dirPitch, now, 0.045);
      this.outerServoGain.gain.setTargetAtTime(targetServoGain, now, 0.055);

      const targetFricGain = outerNorm > 0.01 ? 0.004 + outerNorm * 0.075 : 0.0001;
      this.outerFrictionFilter.frequency.setTargetAtTime(850 + outerNorm * 1450, now, 0.045);
      this.outerFrictionGain.gain.setTargetAtTime(targetFricGain, now, 0.055);

      const angleRad = (state.outerRingAngleDeg * Math.PI) / 180;
      const pan = this.settings.spatialAudio ? Math.sin(angleRad) * 0.45 : 0;
      this.outerServoPanner.pan.setTargetAtTime(pan, now, 0.08);
    }

    // Inner concentric ring continuous drag servo & friction
    if (this.innerServoOsc && this.innerServoGain && this.innerFrictionFilter && this.innerFrictionGain) {
      const innerSpeed = Math.abs(state.innerRingVelocityRad);
      const innerNorm = clamp(innerSpeed / 3.5, 0, 1);
      const sizePitch =
        state.innerRingDragId === 'aperture'
          ? 275
          : state.innerRingDragId === 'circuit'
            ? 165
            : 108;
      const fricBase =
        state.innerRingDragId === 'aperture'
          ? 1650
          : state.innerRingDragId === 'circuit'
            ? 1020
            : 620;

      if (state.innerRingDragId && innerNorm > 0.01) {
        this.innerServoOsc.frequency.setTargetAtTime(sizePitch + innerNorm * 120, now, 0.04);
        this.innerServoGain.gain.setTargetAtTime(0.012 + innerNorm * 0.055, now, 0.04);
        this.innerFrictionFilter.frequency.setTargetAtTime(fricBase + innerNorm * 650, now, 0.04);
        this.innerFrictionGain.gain.setTargetAtTime(0.01 + innerNorm * 0.05, now, 0.04);
      } else {
        this.innerServoGain.gain.setTargetAtTime(0.0001, now, 0.07);
        this.innerFrictionGain.gain.setTargetAtTime(0.0001, now, 0.07);
      }
    }

    // Occasional delicate distant data transmission micro-blip (every ~4-8s)
    const wallMs = performance.now();
    if (this.settings.ambientVolume > 0.08 && wallMs - this.lastAmbientBlipMs > 5400) {
      this.lastAmbientBlipMs = wallMs + Math.random() * 3200;
      this.playAmbientTelemetryBlip();
    }
  }

  private playAmbientTelemetryBlip(): void {
    if (!this.isAudible() || !this.ctx || !this.ambientBus) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const pan = this.createPannerNode(ctx, (Math.random() - 0.5) * 1.1);
    pan.connect(this.ambientBus);

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    const base = 1120 + Math.random() * 980;
    osc.type = 'sine';
    osc.frequency.setValueAtTime(base, now);
    osc.frequency.setValueAtTime(base * 1.25, now + 0.045);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.016, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.14);

    osc.connect(gain);
    gain.connect(pan);
    osc.start(now);
    osc.stop(now + 0.16);
  }

  // =========================================================================
  // 1. OUTER CIRCULAR MEASUREMENT RING — 3-TIER MECHANICAL RATCHET & DETENTS
  // =========================================================================
  public playOuterRingTick(event: TickCrossEvent): void {
    if (!this.isAudible() || !this.settings.mechanicalDetents || !this.ctx || !this.mechanicalBus || !this.noiseBuffer) {
      return;
    }

    const wallMs = performance.now();
    // Anti-collision cooldown prevents harsh overlapping clicks during rapid spin
    const minInterval = event.tier === 'major' ? 16 : event.tier === 'intermediate' ? 22 : 28;
    if (wallMs - this.lastOuterTickMs < minInterval) return;
    this.lastOuterTickMs = wallMs;

    const ctx = this.ctx;
    const now = ctx.currentTime;
    const speedFactor = clamp(Math.abs(event.velocityDeg) / 90, 0.25, 1.35);
    const dirPitch = event.direction > 0 ? 1.0 : 0.89; // Distinct CW vs CCW timbre
    const angleRad = (event.angleDeg * Math.PI) / 180;
    const pan = this.createPannerNode(ctx, Math.sin(angleRad) * 0.58);
    pan.connect(this.mechanicalBus);

    // Metallic transient noise burst (ratchet pin strike)
    const noise = ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.Q.value = event.tier === 'major' ? 6.5 : 8.5;
    bp.frequency.value =
      (event.tier === 'major' ? 1850 : event.tier === 'intermediate' ? 2450 : 3200) * dirPitch;

    const nGain = ctx.createGain();
    const clickDur = event.tier === 'major' ? 0.048 : event.tier === 'intermediate' ? 0.032 : 0.02;
    const clickPeak =
      (event.tier === 'major' ? 0.24 : event.tier === 'intermediate' ? 0.15 : 0.09) *
      (0.65 + speedFactor * 0.45);
    nGain.gain.setValueAtTime(0.0001, now);
    nGain.gain.linearRampToValueAtTime(clickPeak, now + 0.002);
    nGain.gain.exponentialRampToValueAtTime(0.0001, now + clickDur);

    noise.connect(bp);
    bp.connect(nGain);
    nGain.connect(pan);
    noise.start(now, Math.random() * 0.8, clickDur + 0.01);

    // Metallic resonator body (precision steel/brass gear ping)
    const osc = ctx.createOscillator();
    osc.type = event.tier === 'major' ? 'triangle' : 'sine';
    const bodyFreq =
      (event.tier === 'major' ? 620 : event.tier === 'intermediate' ? 1180 : 1960) * dirPitch;
    osc.frequency.setValueAtTime(bodyFreq * 1.18, now);
    osc.frequency.exponentialRampToValueAtTime(bodyFreq * 0.82, now + clickDur * 1.4);

    const oGain = ctx.createGain();
    const bodyPeak =
      (event.tier === 'major' ? 0.22 : event.tier === 'intermediate' ? 0.11 : 0.055) *
      (0.7 + speedFactor * 0.35);
    oGain.gain.setValueAtTime(0.0001, now);
    oGain.gain.linearRampToValueAtTime(bodyPeak, now + 0.0018);
    oGain.gain.exponentialRampToValueAtTime(0.0001, now + clickDur * 1.6);

    osc.connect(oGain);
    oGain.connect(pan);
    osc.start(now);
    osc.stop(now + clickDur * 1.8);

    // Extra deep mechanical detent harmonic on major 30° marks
    if (event.tier === 'major') {
      const sub = ctx.createOscillator();
      sub.type = 'sine';
      sub.frequency.setValueAtTime(215 * dirPitch, now);
      sub.frequency.exponentialRampToValueAtTime(98, now + 0.075);

      const sGain = ctx.createGain();
      sGain.gain.setValueAtTime(0.0001, now);
      sGain.gain.linearRampToValueAtTime(0.18, now + 0.003);
      sGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.085);

      sub.connect(sGain);
      sGain.connect(pan);
      sub.start(now);
      sub.stop(now + 0.095);
    }
  }

  public playOuterRingSettle(angleDeg: number): void {
    if (!this.isAudible() || !this.settings.mechanicalDetents || !this.ctx || !this.mechanicalBus) {
      return;
    }
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const pan = this.createPannerNode(ctx, Math.sin((angleDeg * Math.PI) / 180) * 0.42);
    pan.connect(this.mechanicalBus);

    // Precision magnetic detent latch (two tight micro-impulses)
    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(840, now);
    osc.frequency.exponentialRampToValueAtTime(340, now + 0.055);

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.09, now + 0.002);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.065);

    osc.connect(g);
    g.connect(pan);
    osc.start(now);
    osc.stop(now + 0.075);
  }

  // =========================================================================
  // 2. INNER CONCENTRIC RINGS — SIZE-SCALED METALLIC RESONANCE & LOCKING
  // =========================================================================
  public playInnerRingTick(ringId: RingSpec['id'], velocityRad: number, angleRad: number): void {
    if (!this.isAudible() || !this.settings.mechanicalDetents || !this.ctx || !this.mechanicalBus) {
      return;
    }
    const wallMs = performance.now();
    if (wallMs - this.lastInnerTickMs < 30) return;
    this.lastInnerTickMs = wallMs;

    const ctx = this.ctx;
    const now = ctx.currentTime;
    const pan = this.createPannerNode(ctx, Math.cos(angleRad) * 0.35);
    pan.connect(this.mechanicalBus);

    // Small aperture = light high-freq; mid circuit = medium metallic; large bezel = deep steel
    const profile =
      ringId === 'aperture'
        ? { freq: 2150, dur: 0.022, gain: 0.085, type: 'sine' as OscillatorType }
        : ringId === 'circuit'
          ? { freq: 1080, dur: 0.032, gain: 0.11, type: 'triangle' as OscillatorType }
          : { freq: 520, dur: 0.045, gain: 0.14, type: 'triangle' as OscillatorType };

    const velGain = clamp(0.6 + Math.abs(velocityRad) * 0.25, 0.5, 1.35);
    const osc = ctx.createOscillator();
    osc.type = profile.type;
    osc.frequency.setValueAtTime(profile.freq * 1.12, now);
    osc.frequency.exponentialRampToValueAtTime(profile.freq * 0.78, now + profile.dur);

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(profile.gain * velGain, now + 0.002);
    g.gain.exponentialRampToValueAtTime(0.0001, now + profile.dur * 1.4);

    osc.connect(g);
    g.connect(pan);
    osc.start(now);
    osc.stop(now + profile.dur * 1.5);
  }

  public playInnerRingLock(ringId: RingSpec['id']): void {
    if (!this.isAudible() || !this.ctx || !this.mechanicalBus) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const base = ringId === 'aperture' ? 1420 : ringId === 'circuit' ? 760 : 390;

    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(base, now);
    osc.frequency.exponentialRampToValueAtTime(base * 0.55, now + 0.075);

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.11, now + 0.003);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.085);

    osc.connect(g);
    g.connect(this.mechanicalBus);
    osc.start(now);
    osc.stop(now + 0.095);
  }

  // =========================================================================
  // 3. CENTRAL BLACK SPHERICAL CORE — SUB-BASS, RISING HOVER, ENERGY PULSE
  // =========================================================================
  public playCoreHover(): void {
    if (!this.isAudible() || !this.ctx || !this.hoverBus) return;
    const wallMs = performance.now();
    if (wallMs - this.lastHoverMs < 90) return;
    this.lastHoverMs = wallMs;

    const ctx = this.ctx;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(115, now);
    osc.frequency.exponentialRampToValueAtTime(215, now + 0.26);

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.09, now + 0.06);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.30);

    osc.connect(g);
    g.connect(this.hoverBus);
    osc.start(now);
    osc.stop(now + 0.32);
  }

  public playCoreToggle(activating: boolean): void {
    if (!this.isAudible() || !this.ctx || !this.coreBus) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;

    // Layer 1: Deep Sub-Bass Core Impulse
    const sub = ctx.createOscillator();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(activating ? 58 : 112, now);
    sub.frequency.exponentialRampToValueAtTime(activating ? 38 : 34, now + 0.72);

    const subGain = ctx.createGain();
    subGain.gain.setValueAtTime(0.0001, now);
    subGain.gain.linearRampToValueAtTime(activating ? 0.34 : 0.22, now + 0.035);
    subGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.78);

    sub.connect(subGain);
    subGain.connect(this.coreBus);
    sub.start(now);
    sub.stop(now + 0.82);

    // Layer 2: Electromagnetic Resonant Sweep (rising on activate, descending shutdown on deactivate)
    const sweep = ctx.createOscillator();
    sweep.type = 'triangle';
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.Q.value = 3.2;

    if (activating) {
      sweep.frequency.setValueAtTime(140, now);
      sweep.frequency.exponentialRampToValueAtTime(520, now + 0.42);
      filter.frequency.setValueAtTime(240, now);
      filter.frequency.exponentialRampToValueAtTime(1850, now + 0.48);
    } else {
      sweep.frequency.setValueAtTime(340, now);
      sweep.frequency.exponentialRampToValueAtTime(72, now + 0.52);
      filter.frequency.setValueAtTime(1200, now);
      filter.frequency.exponentialRampToValueAtTime(140, now + 0.56);
    }

    const sweepGain = ctx.createGain();
    sweepGain.gain.setValueAtTime(0.0001, now);
    sweepGain.gain.linearRampToValueAtTime(0.18, now + 0.04);
    sweepGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.62);

    sweep.connect(filter);
    filter.connect(sweepGain);
    sweepGain.connect(this.coreBus);
    sweep.start(now);
    sweep.stop(now + 0.66);

    // Layer 3: Expanding Crystalline Energy Pulse Halo (on activation)
    if (activating) {
      const shimmerFreqs = [660, 990, 1485];
      shimmerFreqs.forEach((f, idx) => {
        const osc = ctx.createOscillator();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(f, now + idx * 0.03);
        osc.frequency.exponentialRampToValueAtTime(f * 1.08, now + 0.65);

        const g = ctx.createGain();
        g.gain.setValueAtTime(0.0001, now + idx * 0.03);
        g.gain.linearRampToValueAtTime(0.045 / (idx + 1), now + idx * 0.03 + 0.06);
        g.gain.exponentialRampToValueAtTime(0.0001, now + 0.72);

        const pan = this.createPannerNode(ctx, (idx - 1) * 0.45);
        osc.connect(g);
        g.connect(pan);
        pan.connect(this.coreBus!);
        osc.start(now + idx * 0.03);
        osc.stop(now + 0.76);
      });
    }
  }

  public playCorePing(): void {
    if (!this.isAudible() || !this.ctx || !this.coreBus) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(480, now);
    osc.frequency.exponentialRampToValueAtTime(960, now + 0.16);
    osc.frequency.exponentialRampToValueAtTime(320, now + 0.42);

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.14, now + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.45);

    osc.connect(g);
    g.connect(this.coreBus);
    osc.start(now);
    osc.stop(now + 0.48);
  }

  // =========================================================================
  // 4. PERIPHERAL INSTRUMENTS — UNIQUE IDENTITY PER ZONE & INSTRUMENT ID
  // =========================================================================
  public playInstrumentHover(inst: InstrumentSpec, valueMod = 0.5): void {
    if (inst.id === 'central-core') {
      this.playCoreHover();
      return;
    }
    if (!this.isAudible() || !this.ctx || !this.hoverBus) return;
    const wallMs = performance.now();
    if (wallMs - this.lastHoverMs < 55) return;
    this.lastHoverMs = wallMs;

    const ctx = this.ctx;
    const now = ctx.currentTime;
    const h = hashString(inst.id);
    const pan = this.createPannerNode(ctx, this.panForBlueprintX(inst.x));
    pan.connect(this.hoverBus);

    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    const valShift = 0.92 + clamp(valueMod, 0, 1) * 0.18;

    if (inst.id.startsWith('top-')) {
      // Upper scientific instruments: crisp delicate electronic chirp
      osc.type = 'sine';
      const f = (1280 + h * 540) * valShift;
      osc.frequency.setValueAtTime(f, now);
      osc.frequency.exponentialRampToValueAtTime(f * 1.12, now + 0.045);
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(0.055, now + 0.005);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.065);
    } else if (inst.id.startsWith('right-')) {
      // Right-side orbital/golden instruments: warm crystalline / gyroscopic harmonic
      const isGold = inst.accentColor === '#FFA43A' || inst.accentColor === '#D8BD86';
      osc.type = isGold ? 'triangle' : 'sine';
      const f = (isGold ? 640 + h * 360 : 880 + h * 340) * valShift;
      osc.frequency.setValueAtTime(f, now);
      osc.frequency.exponentialRampToValueAtTime(f * 1.05, now + 0.09);
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(0.06, now + 0.008);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.11);
    } else if (inst.id.startsWith('left-')) {
      // Left-side curved tracks: soft analog sweep
      osc.type = 'sine';
      const f = (460 + h * 180) * valShift;
      osc.frequency.setValueAtTime(f * 0.92, now);
      osc.frequency.exponentialRampToValueAtTime(f * 1.14, now + 0.11);
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(0.065, now + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.13);
    } else {
      // Bottom analytical panels & waveforms: low-volume diagnostic relay tick
      osc.type = 'triangle';
      const f = (540 + h * 260) * valShift;
      osc.frequency.setValueAtTime(f, now);
      osc.frequency.setValueAtTime(f * 1.09, now + 0.03);
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(0.055, now + 0.005);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.08);
    }

    osc.connect(g);
    g.connect(pan);
    osc.start(now);
    osc.stop(now + 0.15);
  }

  public playInstrumentActivate(inst: InstrumentSpec, deactivating = false): void {
    if (inst.id === 'central-core') {
      this.playCoreToggle(!deactivating);
      return;
    }
    if (!this.isAudible() || !this.ctx || !this.electronicBus) return;

    const ctx = this.ctx;
    const now = ctx.currentTime;
    const h = hashString(inst.id);
    const pan = this.createPannerNode(ctx, this.panForBlueprintX(inst.x));
    pan.connect(this.electronicBus);

    if (inst.id.startsWith('top-')) {
      // Upper scientific instruments: precision dual-tone digital confirmation + relay click
      const f1 = 1120 + h * 620;
      const f2 = deactivating ? f1 * 0.78 : f1 * 1.32;
      this.triggerDualTone(ctx, pan, now, f1, f2, 'sine', 0.09, 0.055, 0.09);
      this.triggerRelayMicroClick(ctx, pan, now, 2800 + h * 700, 0.05);
    } else if (inst.id.startsWith('right-')) {
      const isGold = inst.accentColor === '#FFA43A' || inst.accentColor === '#D8BD86';
      if (isGold) {
        // Golden/amber orbital nodes: warm crystalline metallic bell chime + FM orbit whirr
        const root = 520 + h * 340;
        const ratios = deactivating ? [1.25, 1.0] : [1.0, 1.5, 2.01];
        ratios.forEach((ratio, idx) => {
          const osc = ctx.createOscillator();
          osc.type = idx === 0 ? 'triangle' : 'sine';
          osc.frequency.setValueAtTime(root * ratio, now + idx * 0.025);
          const g = ctx.createGain();
          g.gain.setValueAtTime(0.0001, now + idx * 0.025);
          g.gain.linearRampToValueAtTime(0.085 / (idx + 1), now + idx * 0.025 + 0.008);
          g.gain.exponentialRampToValueAtTime(0.0001, now + 0.34);
          osc.connect(g);
          g.connect(pan);
          osc.start(now + idx * 0.025);
          osc.stop(now + 0.36);
        });
      } else {
        // Blue/silver circular right instruments: gyroscopic FM modulation + spherical scan
        const carrier = ctx.createOscillator();
        const mod = ctx.createOscillator();
        const modGain = ctx.createGain();
        const outGain = ctx.createGain();

        const baseF = 680 + h * 380;
        carrier.type = 'sine';
        carrier.frequency.setValueAtTime(deactivating ? baseF * 1.2 : baseF * 0.85, now);
        carrier.frequency.exponentialRampToValueAtTime(deactivating ? baseF * 0.72 : baseF * 1.28, now + 0.22);

        mod.type = 'sine';
        mod.frequency.value = 26 + h * 18;
        modGain.gain.value = 38;

        outGain.gain.setValueAtTime(0.0001, now);
        outGain.gain.linearRampToValueAtTime(0.095, now + 0.02);
        outGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.28);

        mod.connect(modGain);
        modGain.connect(carrier.frequency);
        carrier.connect(outGain);
        outGain.connect(pan);

        carrier.start(now);
        mod.start(now);
        carrier.stop(now + 0.3);
        mod.stop(now + 0.3);
      }
    } else if (inst.id.startsWith('left-')) {
      // Left-side curved measurement track: analog ascending/descending calibration sweep
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 1800;

      osc.frequency.setValueAtTime(deactivating ? 740 : 360, now);
      osc.frequency.exponentialRampToValueAtTime(deactivating ? 340 : 780, now + 0.24);

      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(0.09, now + 0.025);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.28);

      osc.connect(filter);
      filter.connect(g);
      g.connect(pan);
      osc.start(now);
      osc.stop(now + 0.3);
      this.triggerRelayMicroClick(ctx, pan, now + 0.06, 2100, 0.045);
    } else {
      // Bottom analytical panels & spectral waterfall: 3-step diagnostic data sequence + relay
      const base = 440 + h * 260;
      const steps = deactivating ? [1.25, 1.0, 0.8] : [1.0, 1.18, 1.42];
      steps.forEach((mult, idx) => {
        const t0 = now + idx * 0.042;
        const osc = ctx.createOscillator();
        osc.type = idx === 2 ? 'sine' : 'triangle';
        osc.frequency.setValueAtTime(base * mult, t0);
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.0001, t0);
        g.gain.linearRampToValueAtTime(0.075, t0 + 0.006);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.07);
        osc.connect(g);
        g.connect(pan);
        osc.start(t0);
        osc.stop(t0 + 0.08);
      });
      this.triggerRelayMicroClick(ctx, pan, now, 1650, 0.055);
    }
  }

  public playLeftTrackSweep(normalizedPos: number): void {
    if (!this.isAudible() || !this.ctx || !this.electronicBus) return;
    const wallMs = performance.now();
    if (wallMs - this.lastLeftSweepMs < 70) return;
    this.lastLeftSweepMs = wallMs;

    const ctx = this.ctx;
    const now = ctx.currentTime;
    const pan = this.createPannerNode(ctx, -0.68);
    pan.connect(this.electronicBus);

    const freq = 340 + clamp(normalizedPos, 0, 1) * 580;
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, now);
    osc.frequency.exponentialRampToValueAtTime(freq * 1.04, now + 0.06);

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.042, now + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.075);

    osc.connect(g);
    g.connect(pan);
    osc.start(now);
    osc.stop(now + 0.085);
  }

  public playGraphDataPoint(xNorm: number, valueNorm: number): void {
    if (!this.isAudible() || !this.ctx || !this.hoverBus) return;
    const wallMs = performance.now();
    if (wallMs - this.lastDataPointMs < 55) return;
    this.lastDataPointMs = wallMs;

    const ctx = this.ctx;
    const now = ctx.currentTime;
    const pan = this.createPannerNode(ctx, (clamp(xNorm, 0, 1) - 0.5) * 0.7);
    pan.connect(this.hoverBus);

    const freq = 420 + clamp(valueNorm, 0, 1) * 860;
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, now);

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.045, now + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.06);

    osc.connect(g);
    g.connect(pan);
    osc.start(now);
    osc.stop(now + 0.07);
  }

  public playOrbitImpulse(instX: number): void {
    if (!this.isAudible() || !this.ctx || !this.electronicBus) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const pan = this.createPannerNode(ctx, this.panForBlueprintX(instX));
    pan.connect(this.electronicBus);

    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(320, now);
    osc.frequency.exponentialRampToValueAtTime(840, now + 0.18);
    osc.frequency.exponentialRampToValueAtTime(460, now + 0.34);

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.095, now + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.36);

    osc.connect(g);
    g.connect(pan);
    osc.start(now);
    osc.stop(now + 0.38);
  }

  // =========================================================================
  // 5. EVERY MICROSCOPIC & CONTROL BUTTON — UNIQUE HOVER / PRESS / RELEASE / STATE
  // =========================================================================
  public playUiButton(buttonId: string, phase: UiButtonPhase, panHint = 0): void {
    if (!this.isAudible() || !this.ctx) return;
    const bus = phase === 'hover' ? this.hoverBus : this.buttonBus;
    if (!bus) return;

    const ctx = this.ctx;
    const now = ctx.currentTime;
    const h = hashString(buttonId);
    const waveforms: OscillatorType[] = ['sine', 'triangle', 'sine', 'triangle'];
    const wave = waveforms[Math.floor(h * waveforms.length) % waveforms.length];
    const baseFreq = 520 + h * 740;
    const pan = this.createPannerNode(ctx, panHint !== 0 ? panHint : (h - 0.5) * 0.65);
    pan.connect(bus);

    if (phase === 'hover') {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(baseFreq * 1.15, now);
      osc.frequency.exponentialRampToValueAtTime(baseFreq * 1.24, now + 0.032);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(0.036, now + 0.004);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.042);
      osc.connect(g);
      g.connect(pan);
      osc.start(now);
      osc.stop(now + 0.05);
      return;
    }

    if (phase === 'press') {
      const osc = ctx.createOscillator();
      osc.type = wave;
      osc.frequency.setValueAtTime(baseFreq, now);
      osc.frequency.exponentialRampToValueAtTime(baseFreq * 0.76, now + 0.035);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(0.08, now + 0.002);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.042);
      osc.connect(g);
      g.connect(pan);
      osc.start(now);
      osc.stop(now + 0.05);
      this.triggerRelayMicroClick(ctx, pan, now, 2200 + h * 900, 0.045);
      return;
    }

    if (phase === 'release') {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(baseFreq * 1.05, now);
      osc.frequency.exponentialRampToValueAtTime(baseFreq * 1.22, now + 0.028);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(0.045, now + 0.002);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.036);
      osc.connect(g);
      g.connect(pan);
      osc.start(now);
      osc.stop(now + 0.045);
      return;
    }

    if (phase === 'activate') {
      this.triggerDualTone(ctx, pan, now, baseFreq, baseFreq * 1.35, wave, 0.08, 0.045, 0.09);
      return;
    }

    // deactivate
    this.triggerDualTone(ctx, pan, now, baseFreq * 1.15, baseFreq * 0.74, wave, 0.075, 0.045, 0.095);
  }

  private triggerDualTone(
    ctx: AudioContext,
    dest: AudioNode,
    now: number,
    f1: number,
    f2: number,
    type: OscillatorType,
    peak: number,
    stepSec: number,
    tailSec: number,
  ): void {
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(f1, now);
    osc.frequency.setValueAtTime(f2, now + stepSec);

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(peak, now + 0.006);
    g.gain.exponentialRampToValueAtTime(peak * 0.65, now + stepSec);
    g.gain.exponentialRampToValueAtTime(0.0001, now + stepSec + tailSec);

    osc.connect(g);
    g.connect(dest);
    osc.start(now);
    osc.stop(now + stepSec + tailSec + 0.02);
  }

  private triggerRelayMicroClick(
    ctx: AudioContext,
    dest: AudioNode,
    now: number,
    freq: number,
    peak: number,
  ): void {
    if (!this.noiseBuffer) return;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = freq;
    bp.Q.value = 6.0;

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(peak, now + 0.0015);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.018);

    src.connect(bp);
    bp.connect(g);
    g.connect(dest);
    src.start(now, Math.random() * 0.5, 0.025);
  }

  /**
   * Samples live FFT magnitude and optional time-domain waveform bytes directly
   * from the master Web Audio AnalyserNode into caller-allocated buffers.
   */
  public sampleSpectrum(
    freqOut: Uint8Array<ArrayBuffer>,
    waveOut?: Uint8Array<ArrayBuffer>,
  ): { active: boolean; sampleRate: number; fftSize: number } {
    if (!this.analyser || !this.ctx || this.ctx.state !== 'running') {
      freqOut.fill(0);
      if (waveOut) waveOut.fill(128);
      return { active: false, sampleRate: 48000, fftSize: 1024 };
    }
    this.analyser.getByteFrequencyData(freqOut);
    if (waveOut) {
      this.analyser.getByteTimeDomainData(waveOut);
    }
    return {
      active: !this.settings.muted && this.settings.soundEnabled,
      sampleRate: this.ctx.sampleRate,
      fftSize: this.analyser.fftSize,
    };
  }

  /**
   * Emits a multi-band harmonic calibration chirp (sub-bass + swept mid + high crystal
   * harmonic) through the Web Audio engine so the live FFT spectrum analyzer responds
   * vividly across low, mid, and high bands on demand.
   */
  public playSpectrumTestSweep(): void {
    this.unlock();
    if (!this.ctx || !this.electronicBus || !this.coreBus) return;
    if (this.settings.muted || !this.settings.soundEnabled) return;

    const scheduleSweep = () => {
      const ctx = this.ctx;
      const coreBus = this.coreBus;
      const electronicBus = this.electronicBus;
      if (!ctx || !coreBus || !electronicBus || ctx.state !== 'running') return;
      if (this.settings.muted || !this.settings.soundEnabled) return;

      const now = ctx.currentTime;

      // 1. Sub-bass anchor pulse (64 -> 92 Hz)
      const subOsc = ctx.createOscillator();
      subOsc.type = 'sine';
      subOsc.frequency.setValueAtTime(64, now);
      subOsc.frequency.exponentialRampToValueAtTime(92, now + 0.55);
      const subGain = ctx.createGain();
      subGain.gain.setValueAtTime(0.0001, now);
      subGain.gain.linearRampToValueAtTime(0.28, now + 0.04);
      subGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.62);
      subOsc.connect(subGain);
      subGain.connect(coreBus);
      subOsc.start(now);
      subOsc.stop(now + 0.65);

      // 2. Logarithmic midrange diagnostic sweep (240 Hz -> 3400 Hz)
      const sweepOsc = ctx.createOscillator();
      sweepOsc.type = 'triangle';
      sweepOsc.frequency.setValueAtTime(240, now);
      sweepOsc.frequency.exponentialRampToValueAtTime(3400, now + 0.52);
      const sweepGain = ctx.createGain();
      sweepGain.gain.setValueAtTime(0.0001, now);
      sweepGain.gain.linearRampToValueAtTime(0.22, now + 0.03);
      sweepGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.58);
      sweepOsc.connect(sweepGain);
      sweepGain.connect(electronicBus);
      sweepOsc.start(now);
      sweepOsc.stop(now + 0.62);

      // 3. Crystalline mid-high & high-band harmonic triad (1.8 kHz, 4.2 kHz, 7.6 kHz)
      const hiFreqs = [1800, 4200, 7600];
      for (let i = 0; i < hiFreqs.length; i++) {
        const hiOsc = ctx.createOscillator();
        hiOsc.type = 'sine';
        const startT = now + 0.04 + i * 0.05;
        hiOsc.frequency.setValueAtTime(hiFreqs[i], startT);
        const hiGain = ctx.createGain();
        hiGain.gain.setValueAtTime(0.0001, startT);
        hiGain.gain.linearRampToValueAtTime(0.17, startT + 0.03);
        hiGain.gain.exponentialRampToValueAtTime(0.0001, startT + 0.44);
        hiOsc.connect(hiGain);
        hiGain.connect(electronicBus);
        hiOsc.start(startT);
        hiOsc.stop(startT + 0.48);
      }
    };

    if (this.ctx.state === 'running') {
      scheduleSweep();
    } else if (this.ctx.state === 'suspended') {
      void this.ctx.resume().then(scheduleSweep).catch(() => {});
    }
  }

  public dispose(): void {
    try {
      this.subOscA?.stop();
      this.subOscB?.stop();
      this.machineryOsc?.stop();
      this.harmonicOsc?.stop();
      this.outerServoOsc?.stop();
      this.innerServoOsc?.stop();
      if (this.ctx && this.ctx.state !== 'closed') {
        void this.ctx.close();
      }
    } catch {
      // Ignore audio teardown errors
    }
    this.ctx = null;
    this.analyser = null;
    this.unlocked = false;
  }
}
