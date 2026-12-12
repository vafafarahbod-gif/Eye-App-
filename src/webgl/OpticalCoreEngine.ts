import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import {
  INTERACTIVE_RINGS,
  REFERENCE_IMAGE_URL,
  RingSpec,
} from '../simulation/instruments';
import {
  CameraTargetState,
  expDamp,
  extractOuterRingConfig,
  HudSettings,
  resolveParticleCount,
  RingKinematicsState,
  stepRingKinematics,
} from '../simulation/kinematics';
import {
  applyOuterRingScroll,
  createInitialOuterRingState,
  dragOuterRingByDeg,
  normalizeAngle360,
  OuterRingState,
  stepOuterRingPhysics,
  TickCrossEvent,
} from '../simulation/outerRingPhysics';
import {
  backgroundFragmentShader,
  backgroundVertexShader,
  coreLensFragmentShader,
  coreLensVertexShader,
  particleFragmentShader,
  particleVertexShader,
  radialPulseFragmentShader,
  radialPulseVertexShader,
  ringLayerFragmentShader,
  ringLayerVertexShader,
} from './shaders';

export interface EngineFrameSnapshot {
  simTime: number;
  zoom: number;
  panX: number;
  panY: number;
  parallaxX: number;
  parallaxY: number;
  coreActiveBlend: number;
  coreHoverBlend: number;
  quantumBlend: number;
  pulseRadius: number;
  pulseStrength: number;
  ringAngles: Record<RingSpec['id'], number>;
  ringVelocities: Record<RingSpec['id'], number>;
  outerRingAngleDeg: number;
  outerRingNormalizedDeg: number;
  outerRingVelocityDeg: number;
  isSoftwareGl: boolean;
  activeParticleCount: number;
}

export interface OpticalCoreEngineCallbacks {
  onFrame?: (snapshot: EngineFrameSnapshot) => void;
  onOuterRingTicks?: (ticks: TickCrossEvent[], settledJustNow: boolean, angleDeg: number) => void;
  onTextureReady?: () => void;
  onTextureError?: () => void;
}

function detectSoftwareGl(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

const MAX_PARTICLES = 50000;
const CAMERA_FOV_DEG = 26;
// Distance where vertical visible span at z=0 is exactly 2.0 world units ([-1..1])
const BASE_CAMERA_Z = 1.0 / Math.tan(THREE.MathUtils.degToRad(CAMERA_FOV_DEG * 0.5));

export class OpticalCoreEngine {
  private container: HTMLElement;
  private callbacks: OpticalCoreEngineCallbacks;
  public readonly isSoftwareGl: boolean;

  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private composer: EffectComposer | null = null;
  private bloomPass: UnrealBloomPass | null = null;
  private envRenderTarget: THREE.WebGLRenderTarget | null = null;

  private rootGroup: THREE.Group;
  private outerScaleMesh: THREE.Mesh | null = null;
  private outerScaleMaterial: THREE.ShaderMaterial | null = null;
  private ringMeshes: Partial<Record<RingSpec['id'], THREE.Mesh>> = {};
  private ringMaterials: THREE.ShaderMaterial[] = [];
  private ringMaterialById: Partial<Record<RingSpec['id'], THREE.ShaderMaterial>> = {};
  private bgMaterial: THREE.ShaderMaterial;
  private radialPulseMaterial: THREE.ShaderMaterial;
  private particleMaterial: THREE.ShaderMaterial;
  private particleGeometry: THREE.BufferGeometry;
  private coreLensMaterial: THREE.ShaderMaterial;
  private coreAssembly: THREE.Group;
  private apertureVanes: THREE.InstancedMesh;
  private referenceTexture: THREE.Texture | null = null;

  private settings: HudSettings;
  private paused = false;
  private simTime = 0;
  private lastWallTime = performance.now();
  private frameId = 0;
  private disposed = false;

  // Interactive targets & damped current values
  private targetCamera: CameraTargetState = { zoom: 1, panX: 0, panY: 0 };
  private currentCamera: CameraTargetState = { zoom: 1, panX: 0, panY: 0 };
  private targetPointer = { x: 0, y: 0 };
  private currentParallax = { x: 0, y: 0 };

  private coreActive = false;
  private coreActiveBlend = 0;
  private coreHovered = false;
  private coreHoverBlend = 0;
  private quantumBlend = 0;
  private pulseRadius = 0.04;
  private pulseStrength = 0;

  private hoveredRingId: RingSpec['id'] | null = null;
  private outerRingHovered = false;
  private outerRingHighlight = 0;
  private outerRingState: OuterRingState = createInitialOuterRingState(0);
  private ringHighlights: Record<RingSpec['id'], number> = {
    aperture: 0,
    circuit: 0,
    bezel: 0,
  };
  private rings: Record<RingSpec['id'], RingKinematicsState> = {
    aperture: { angle: 0, velocity: 0, dragging: false },
    circuit: { angle: 0, velocity: 0, dragging: false },
    bezel: { angle: 0, velocity: 0, dragging: false },
  };

  private activeParticleCount = 32000;
  private snapshot: EngineFrameSnapshot;

  constructor(
    container: HTMLElement,
    initialSettings: HudSettings,
    callbacks: OpticalCoreEngineCallbacks = {},
  ) {
    this.container = container;
    this.settings = { ...initialSettings };
    this.callbacks = callbacks;
    this.isSoftwareGl = detectSoftwareGl();

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      alpha: true,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.0;
    this.renderer.setClearColor(0x000000, 0);
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2),
    );
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.domElement.setAttribute('data-testid', 'optical-core-canvas');

    this.container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = null;

    this.camera = new THREE.PerspectiveCamera(CAMERA_FOV_DEG, 1, 0.1, 30);
    this.camera.position.set(0, 0, BASE_CAMERA_Z);

    // Studio environment reflection map for PBR metallic aperture & core housing
    const pmremGenerator = new THREE.PMREMGenerator(this.renderer);
    this.envRenderTarget = pmremGenerator.fromScene(new RoomEnvironment(), 0.04);
    this.scene.environment = this.envRenderTarget.texture;
    pmremGenerator.dispose();

    // Warm/cool studio lighting for the 3D central core & metallic housing
    const hemiLight = new THREE.HemisphereLight(0x8ce8ff, 0x102430, 0.85);
    this.scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xffe6c2, 1.75);
    keyLight.position.set(2.2, 2.4, 3.6);
    this.scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x36d4ff, 1.15);
    rimLight.position.set(-2.4, -1.8, 2.2);
    this.scene.add(rimLight);

    // Keep background shader material dormant (seamless atmospheric backdrop lives on <main>)
    this.bgMaterial = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uCoreActive: { value: 0 },
      },
      vertexShader: backgroundVertexShader,
      fragmentShader: backgroundFragmentShader,
      depthWrite: false,
      depthTest: false,
    });

    // Root transform group for 3D parallax & synchronized HUD composition
    this.rootGroup = new THREE.Group();
    this.scene.add(this.rootGroup);

    // Create segmented reference ring layers (Layers 02, 04, 05, 08)
    const fallbackTex = this.createPlaceholderTexture();
    this.buildSegmentedReferenceLayers(fallbackTex);

    // Layer 06: Additive fiber-optic radial pulses & circular shockwave
    this.radialPulseMaterial = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uEnergyIntensity: { value: this.settings.energyIntensity },
        uCoreActive: { value: 0 },
        uPulseRadius: { value: 0.04 },
        uPulseStrength: { value: 0 },
        uQuantumBlend: { value: this.settings.quantumSuperposition ? 1 : 0 },
      },
      vertexShader: radialPulseVertexShader,
      fragmentShader: radialPulseFragmentShader,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const pulsePlane = new THREE.Mesh(new THREE.PlaneGeometry(2.0, 2.0), this.radialPulseMaterial);
    pulsePlane.position.z = 0.042;
    pulsePlane.renderOrder = 6;
    this.rootGroup.add(pulsePlane);

    // Layer 07: GPU-accelerated radial particle system (up to 50,000 fine particles)
    const { geometry, material } = this.buildParticleSystem();
    this.particleGeometry = geometry;
    this.particleMaterial = material;
    const points = new THREE.Points(this.particleGeometry, this.particleMaterial);
    points.frustumCulled = false;
    points.renderOrder = 7;
    this.rootGroup.add(points);

    // Layer 08 & 09: Composite 3D Central Aperture Housing + Glossy Obsidian Core Sphere
    const { assembly, lensMaterial, vanes } = this.buildCentralCoreAssembly();
    this.coreAssembly = assembly;
    this.coreLensMaterial = lensMaterial;
    this.apertureVanes = vanes;
    this.rootGroup.add(this.coreAssembly);

    // Load authoritative high-resolution reference texture
    this.loadReferenceTexture();

    // Post-processing bloom (GPU only; software WebGL renders directly for speed)
    if (!this.isSoftwareGl) {
      this.composer = new EffectComposer(this.renderer);
      this.composer.addPass(new RenderPass(this.scene, this.camera));
      this.bloomPass = new UnrealBloomPass(
        new THREE.Vector2(512, 512),
        this.settings.bloomIntensity,
        0.38,
        0.78,
      );
      this.composer.addPass(this.bloomPass);
    }

    this.snapshot = {
      simTime: 0,
      zoom: 1,
      panX: 0,
      panY: 0,
      parallaxX: 0,
      parallaxY: 0,
      coreActiveBlend: 0,
      coreHoverBlend: 0,
      quantumBlend: this.settings.quantumSuperposition ? 1 : 0,
      pulseRadius: 0.04,
      pulseStrength: 0,
      ringAngles: { aperture: 0, circuit: 0, bezel: 0 },
      ringVelocities: { aperture: 0, circuit: 0, bezel: 0 },
      outerRingAngleDeg: 0,
      outerRingNormalizedDeg: 0,
      outerRingVelocityDeg: 0,
      isSoftwareGl: this.isSoftwareGl,
      activeParticleCount: this.activeParticleCount,
    };

    this.updateParticleBudget();
    this.resize();

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    // Handle WebGL context loss gracefully
    this.renderer.domElement.addEventListener('webglcontextlost', this.handleContextLost);

    this.startLoop();
  }

  private handleContextLost = (e: Event) => {
    e.preventDefault();
  };

  private createPlaceholderTexture(): THREE.DataTexture {
    const data = new Uint8Array([7, 13, 19, 255]);
    const tex = new THREE.DataTexture(data, 1, 1, THREE.RGBAFormat);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
  }

  private loadReferenceTexture(): void {
    const loader = new THREE.TextureLoader();
    loader.load(
      REFERENCE_IMAGE_URL,
      (texture) => {
        if (this.disposed) {
          texture.dispose();
          return;
        }
        texture.colorSpace = THREE.SRGBColorSpace;
        texture.anisotropy = Math.min(8, this.renderer.capabilities.getMaxAnisotropy());
        texture.minFilter = THREE.LinearMipmapLinearFilter;
        texture.magFilter = THREE.LinearFilter;
        texture.generateMipmaps = true;
        texture.needsUpdate = true;

        this.referenceTexture = texture;
        for (const mat of this.ringMaterials) {
          mat.uniforms.uMap.value = texture;
        }
        this.callbacks.onTextureReady?.();
      },
      undefined,
      () => {
        this.callbacks.onTextureError?.();
      },
    );
  }

  private createRingMaterial(
    map: THREE.Texture,
    innerR: number,
    outerR: number,
    feather: number,
    layerMode: number,
    metallicSweep: number,
  ): THREE.ShaderMaterial {
    const mat = new THREE.ShaderMaterial({
      uniforms: {
        uMap: { value: map },
        uInnerR: { value: innerR },
        uOuterR: { value: outerR },
        uFeather: { value: feather },
        uTime: { value: 0 },
        uEnergyIntensity: { value: this.settings.energyIntensity },
        uCoreActive: { value: 0 },
        uCoreHover: { value: 0 },
        uPulseRadius: { value: 0.04 },
        uPulseStrength: { value: 0 },
        uHighlight: { value: 0 },
        uMetallicSweep: { value: metallicSweep },
        uLayerMode: { value: layerMode },
      },
      vertexShader: ringLayerVertexShader,
      fragmentShader: ringLayerFragmentShader,
      transparent: true,
      depthWrite: false,
    });
    this.ringMaterials.push(mat);
    return mat;
  }

  private buildSegmentedReferenceLayers(initialMap: THREE.Texture): void {
    const sharedPlane = new THREE.PlaneGeometry(2.0, 2.0);

    // 1A. Stationary outermost metallic structural housing rim (r: 0.478 .. 0.492)
    const outerHousingMat = this.createRingMaterial(initialMap, 0.478, 0.492, 0.003, 0, 1.0);
    const outerHousingMesh = new THREE.Mesh(sharedPlane, outerHousingMat);
    outerHousingMesh.position.z = 0.004;
    outerHousingMesh.renderOrder = 2;
    this.rootGroup.add(outerHousingMesh);

    // 1B. Independently rotating outermost graduated measurement scale ring (r: 0.449 .. 0.479)
    const outerScaleMat = this.createRingMaterial(initialMap, 0.449, 0.479, 0.0022, 1, 0.95);
    const outerScaleMesh = new THREE.Mesh(sharedPlane, outerScaleMat);
    outerScaleMesh.position.z = 0.011;
    outerScaleMesh.renderOrder = 3;
    this.rootGroup.add(outerScaleMesh);
    this.outerScaleMesh = outerScaleMesh;
    this.outerScaleMaterial = outerScaleMat;

    // 1C. Stationary peripheral scientific instrument bay (r: 0.342 .. 0.450)
    const instrumentDeckMat = this.createRingMaterial(initialMap, 0.342, 0.450, 0.0024, 0, 0.8);
    const instrumentDeckMesh = new THREE.Mesh(sharedPlane, instrumentDeckMat);
    instrumentDeckMesh.position.z = 0.006;
    instrumentDeckMesh.renderOrder = 1;
    this.rootGroup.add(instrumentDeckMesh);

    // 2. Interactive Ring 3: Chrono-Telemetry Bezel (r: 0.306 .. 0.344)
    const bezelMat = this.createRingMaterial(initialMap, 0.306, 0.344, 0.0025, 1, 0.85);
    const bezelMesh = new THREE.Mesh(sharedPlane, bezelMat);
    bezelMesh.position.z = 0.022;
    bezelMesh.renderOrder = 2;
    this.rootGroup.add(bezelMesh);
    this.ringMeshes.bezel = bezelMesh;
    this.ringMaterialById.bezel = bezelMat;

    // 3. Interactive Ring 2: Micro-Circuit Stator Ring (r: 0.254 .. 0.308)
    const circuitMat = this.createRingMaterial(initialMap, 0.254, 0.308, 0.003, 1, 0.7);
    const circuitMesh = new THREE.Mesh(sharedPlane, circuitMat);
    circuitMesh.position.z = 0.030;
    circuitMesh.renderOrder = 3;
    this.rootGroup.add(circuitMesh);
    this.ringMeshes.circuit = circuitMesh;
    this.ringMaterialById.circuit = circuitMat;

    // 4. Radial Fiber-Optic Energy Field (r: 0.068 .. 0.258)
    const fieldMat = this.createRingMaterial(initialMap, 0.068, 0.258, 0.004, 2, 0.4);
    const fieldMesh = new THREE.Mesh(sharedPlane, fieldMat);
    fieldMesh.position.z = 0.016;
    fieldMesh.renderOrder = 2;
    this.rootGroup.add(fieldMesh);

    // 5. Interactive Ring 1: Central Mechanical Aperture Iris (r: 0.036 .. 0.072)
    const apertureMat = this.createRingMaterial(initialMap, 0.036, 0.072, 0.0025, 3, 1.0);
    const apertureMesh = new THREE.Mesh(sharedPlane, apertureMat);
    apertureMesh.position.z = 0.052;
    apertureMesh.renderOrder = 5;
    this.rootGroup.add(apertureMesh);
    this.ringMeshes.aperture = apertureMesh;
    this.ringMaterialById.aperture = apertureMat;
  }

  private buildParticleSystem(): {
    geometry: THREE.BufferGeometry;
    material: THREE.ShaderMaterial;
  } {
    const positions = new Float32Array(MAX_PARTICLES * 3);
    const angles = new Float32Array(MAX_PARTICLES);
    const radiusBounds = new Float32Array(MAX_PARTICLES * 2);
    const phaseSpeed = new Float32Array(MAX_PARTICLES * 2);
    const kinds = new Float32Array(MAX_PARTICLES);
    const sizes = new Float32Array(MAX_PARTICLES);
    const entangle = new Float32Array(MAX_PARTICLES * 2);

    // Deterministic LCG PRNG so first-frame visual composition is balanced and repeatable
    let seed = 133742;
    const rand = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };

    const totalPairs = Math.max(1, Math.floor(MAX_PARTICLES / 2));
    for (let i = 0; i < MAX_PARTICLES; i++) {
      // Adjacent particles (2k, 2k+1) form true opposite-spin Bell pairs with shared pairId
      const pairIdx = Math.floor(i / 2);
      entangle[i * 2] = ((pairIdx * 0.61803398875) % 1 + 1) % 1;
      entangle[i * 2 + 1] = i % 2 === 0 ? 1.0 : -1.0;

      const p = rand();
      let kind = 0;
      if (p < 0.48) kind = 0; // Outward cyan / ice-blue radial stream
      else if (p < 0.80) kind = 1; // Inward champagne-gold / amber collector stream
      else if (p < 0.96) kind = 2; // Microscopic white/gold circuit nodes
      else kind = 3; // Left curved measurement track illuminated beads

      kinds[i] = kind;
      positions[i * 3] = 0;
      positions[i * 3 + 1] = 0;

      if (kind === 0) {
        // Quantize slightly toward 240 radial fiber filaments for crisp optical streaks
        const filament = Math.floor(rand() * 240);
        angles[i] = (filament / 240) * Math.PI * 2 + (rand() - 0.5) * 0.018;
        radiusBounds[i * 2] = 0.068 + rand() * 0.025;
        radiusBounds[i * 2 + 1] = 0.165 + rand() * 0.138;
        phaseSpeed[i * 2] = rand();
        phaseSpeed[i * 2 + 1] = 0.06 + rand() * 0.14;
        sizes[i] = 1.15 + Math.pow(rand(), 2.2) * 3.1;
        positions[i * 3 + 2] = 0.044 + rand() * 0.012;
      } else if (kind === 1) {
        // Bias slightly toward right-side & outer golden arc seen in reference image
        let theta = rand() * Math.PI * 2;
        if (rand() < 0.45) {
          theta = (rand() - 0.5) * Math.PI * 0.95; // right hemisphere (-85° .. +85°)
        }
        angles[i] = theta;
        radiusBounds[i * 2] = 0.082 + rand() * 0.06;
        radiusBounds[i * 2 + 1] = 0.215 + rand() * 0.095;
        phaseSpeed[i * 2] = rand();
        phaseSpeed[i * 2 + 1] = 0.045 + rand() * 0.11;
        sizes[i] = 1.2 + Math.pow(rand(), 2.0) * 3.4;
        positions[i * 3 + 2] = 0.046 + rand() * 0.012;
      } else if (kind === 2) {
        angles[i] = rand() * Math.PI * 2;
        radiusBounds[i * 2] = 0.12;
        radiusBounds[i * 2 + 1] = 0.34;
        phaseSpeed[i * 2] = rand();
        phaseSpeed[i * 2 + 1] = 0.25 + rand() * 0.9;
        sizes[i] = 1.0 + Math.pow(rand(), 3.0) * 2.4;
        positions[i * 3 + 2] = 0.048;
      } else {
        // Left curved analytical track glowing beads
        angles[i] = Math.PI;
        const trackChoice = rand();
        const trackR = trackChoice < 0.6 ? 0.394 : trackChoice < 0.85 ? 0.372 : 0.415;
        radiusBounds[i * 2] = trackR;
        radiusBounds[i * 2 + 1] = trackR;
        phaseSpeed[i * 2] = rand();
        phaseSpeed[i * 2 + 1] = 0.03 + rand() * 0.07;
        sizes[i] = 1.4 + rand() * 2.2;
        positions[i * 3 + 2] = 0.036;
      }
      // Keep pair partner base angle aligned for synchronized antipodal mirror in quantum mode
      if (i % 2 === 1 && kinds[i] < 2.5 && kinds[i - 1] < 2.5 && pairIdx < totalPairs) {
        angles[i] = angles[i - 1];
      }
    }

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute('aAngle', new THREE.BufferAttribute(angles, 1));
    geometry.setAttribute('aRadiusBounds', new THREE.BufferAttribute(radiusBounds, 2));
    geometry.setAttribute('aPhaseSpeed', new THREE.BufferAttribute(phaseSpeed, 2));
    geometry.setAttribute('aKind', new THREE.BufferAttribute(kinds, 1));
    geometry.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
    geometry.setAttribute('aEntangle', new THREE.BufferAttribute(entangle, 2));

    const material = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uPixelRatio: { value: this.renderer.getPixelRatio() },
        uStageScale: { value: 1.0 },
        uEnergyIntensity: { value: this.settings.energyIntensity },
        uCoreActive: { value: 0 },
        uPulseRadius: { value: 0.04 },
        uPulseStrength: { value: 0 },
        uRingAngleCircuit: { value: 0 },
        uQuantumBlend: { value: this.settings.quantumSuperposition ? 1 : 0 },
      },
      vertexShader: particleVertexShader,
      fragmentShader: particleFragmentShader,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });

    return { geometry, material };
  }

  private buildCentralCoreAssembly(): {
    assembly: THREE.Group;
    lensMaterial: THREE.ShaderMaterial;
    vanes: THREE.InstancedMesh;
  } {
    const assembly = new THREE.Group();
    assembly.position.z = 0.056;

    // 1. Primary 3D obsidian glossy spherical core (radius = 0.068 world units matching blueprint)
    const coreRadius = 0.068;
    const lensMaterial = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uCoreActive: { value: 0 },
        uCoreHover: { value: 0 },
        uEnergyIntensity: { value: this.settings.energyIntensity },
        uQuantumBlend: { value: this.settings.quantumSuperposition ? 1 : 0 },
      },
      vertexShader: coreLensVertexShader,
      fragmentShader: coreLensFragmentShader,
    });
    const coreSphere = new THREE.Mesh(
      new THREE.SphereGeometry(coreRadius, 48, 48),
      lensMaterial,
    );
    coreSphere.scale.set(1, 1, 0.62);
    coreSphere.position.z = 0.008;
    coreSphere.renderOrder = 10;
    assembly.add(coreSphere);

    // 2. Secondary brushed dark-silver beveled housing ring (PBR metallic)
    const steelMat = new THREE.MeshPhysicalMaterial({
      color: 0x8ea0aa,
      metalness: 0.9,
      roughness: 0.28,
      clearcoat: 0.45,
      clearcoatRoughness: 0.25,
    });
    const innerBezel = new THREE.Mesh(
      new THREE.TorusGeometry(coreRadius + 0.0038, 0.0026, 16, 72),
      steelMat,
    );
    innerBezel.position.z = 0.009;
    innerBezel.renderOrder = 11;
    assembly.add(innerBezel);

    // 3. Accent champagne-gold outer iris trim ring (varied roughness/metalness)
    const goldMat = new THREE.MeshPhysicalMaterial({
      color: 0xc5a874,
      metalness: 0.92,
      roughness: 0.38,
      emissive: new THREE.Color(0x1f1606),
      emissiveIntensity: 0.32,
    });
    const outerIrisTrim = new THREE.Mesh(
      new THREE.TorusGeometry(0.118, 0.0018, 12, 80),
      goldMat,
    );
    outerIrisTrim.position.z = 0.006;
    outerIrisTrim.renderOrder = 9;
    assembly.add(outerIrisTrim);

    // 4. Instanced mechanical micro-vanes around the central aperture
    const vaneCount = 24;
    const vaneGeo = new THREE.BoxGeometry(0.0095, 0.002, 0.0035);
    const vaneMat = new THREE.MeshStandardMaterial({
      color: 0x8ce8ff,
      metalness: 0.85,
      roughness: 0.32,
      emissive: new THREE.Color(0x123b4d),
      emissiveIntensity: 0.45,
    });
    const vanes = new THREE.InstancedMesh(vaneGeo, vaneMat, vaneCount);
    const dummy = new THREE.Object3D();
    for (let i = 0; i < vaneCount; i++) {
      const a = (i / vaneCount) * Math.PI * 2;
      const r = 0.095;
      dummy.position.set(Math.cos(a) * r, Math.sin(a) * r, 0.006);
      dummy.rotation.set(0, 0, a + 0.32);
      dummy.updateMatrix();
      vanes.setMatrixAt(i, dummy.matrix);
    }
    vanes.instanceMatrix.needsUpdate = true;
    vanes.computeBoundingSphere();
    vanes.renderOrder = 9;
    assembly.add(vanes);

    return { assembly, lensMaterial, vanes };
  }

  public updateSettings(next: HudSettings): void {
    const prevQuality = this.settings.quality;
    const prevDensity = this.settings.particleDensity;
    const prevQuantum = this.settings.quantumSuperposition;
    this.settings = { ...next };

    if (prevQuantum !== next.quantumSuperposition) {
      // Emit a subtle wavefunction phase-transition ripple from the core
      this.pulseRadius = 0.042;
      this.pulseStrength = 0.85;
    }

    if (this.bloomPass) {
      this.bloomPass.strength = next.bloomIntensity;
    }
    if (prevQuality !== next.quality || prevDensity !== next.particleDensity) {
      this.updateParticleBudget();
    }
  }

  private updateParticleBudget(): void {
    this.activeParticleCount = resolveParticleCount(
      this.settings.quality,
      this.settings.particleDensity,
      this.isSoftwareGl,
    );
    this.particleGeometry.setDrawRange(0, this.activeParticleCount);
    this.snapshot.activeParticleCount = this.activeParticleCount;
  }

  public setPaused(paused: boolean): void {
    this.paused = paused;
    this.lastWallTime = performance.now();
  }

  public setCameraTarget(target: CameraTargetState): void {
    this.targetCamera = { ...target };
  }

  public setPointerNormalized(nx: number, ny: number): void {
    this.targetPointer.x = nx;
    this.targetPointer.y = ny;
  }

  public setCoreHovered(hovered: boolean): void {
    this.coreHovered = hovered;
  }

  public triggerCorePulse(toggleActive = true): boolean {
    if (toggleActive) {
      this.coreActive = !this.coreActive;
    }
    this.pulseRadius = 0.042;
    this.pulseStrength = 1.0;
    return this.coreActive;
  }

  public setCoreActive(active: boolean): void {
    this.coreActive = active;
  }

  public setHoveredRing(id: RingSpec['id'] | null): void {
    this.hoveredRingId = id;
  }

  public beginRingDrag(id: RingSpec['id']): void {
    this.rings[id].dragging = true;
    this.rings[id].velocity = 0;
  }

  public dragRingBy(id: RingSpec['id'], deltaRad: number, dtSec: number): void {
    const r = this.rings[id];
    r.angle += deltaRad;
    const safeDt = Math.max(dtSec, 0.008);
    r.velocity = THREE.MathUtils.clamp(deltaRad / safeDt, -5.0, 5.0);
  }

  public endRingDrag(id: RingSpec['id']): void {
    this.rings[id].dragging = false;
  }

  public nudgeRing(id: RingSpec['id'], impulseRadPerSec: number): void {
    this.rings[id].velocity += impulseRadPerSec;
  }

  public setOuterRingHovered(hovered: boolean): void {
    this.outerRingHovered = hovered;
  }

  public scrollOuterRing(normalizedSteps: number): void {
    const cfg = extractOuterRingConfig(this.settings);
    this.outerRingState = applyOuterRingScroll(this.outerRingState, normalizedSteps, cfg);
  }

  public beginOuterRingDrag(): void {
    this.outerRingState = {
      ...this.outerRingState,
      dragging: true,
      settling: false,
      velocityDeg: 0,
      pendingImpulseDeg: 0,
    };
  }

  public dragOuterRingBy(deltaDeg: number, dtSec: number): void {
    const cfg = extractOuterRingConfig(this.settings);
    const res = dragOuterRingByDeg(this.outerRingState, deltaDeg, dtSec, cfg);
    this.outerRingState = res.state;
    if (res.ticks.length > 0) {
      this.callbacks.onOuterRingTicks?.(res.ticks, false, res.state.angleDeg);
    }
  }

  public endOuterRingDrag(): void {
    this.outerRingState = {
      ...this.outerRingState,
      dragging: false,
      idleTimeSec: 0,
    };
  }

  public getOuterRingNormalizedDeg(): number {
    return normalizeAngle360(this.outerRingState.angleDeg);
  }

  public resetAll(): void {
    this.targetCamera = { zoom: 1, panX: 0, panY: 0 };
    this.coreActive = false;
    this.pulseRadius = 0.04;
    this.pulseStrength = 0;
    this.outerRingState = createInitialOuterRingState(0);
    for (const ring of INTERACTIVE_RINGS) {
      this.rings[ring.id] = { angle: 0, velocity: 0, dragging: false };
    }
  }

  public resize(): void {
    if (this.disposed) return;
    const width = Math.max(1, this.container.clientWidth);
    const height = Math.max(1, this.container.clientHeight);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height, false);
    this.particleMaterial.uniforms.uPixelRatio.value = this.renderer.getPixelRatio();
    this.particleMaterial.uniforms.uStageScale.value = THREE.MathUtils.clamp(
      Math.min(width, height) / 880,
      0.42,
      1.35,
    );
    if (this.composer) {
      this.composer.setSize(width, height);
    }
    if (this.bloomPass) {
      this.bloomPass.resolution.set(width, height);
    }
  }

  private afterDraw(cb: () => void): void {
    if (this.disposed) return;
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (typeof gl.fenceSync === 'function') {
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (this.disposed) {
          if (sync) gl.deleteSync(sync);
          return;
        }
        const state = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
        if (state === gl.UNSIGNALED) {
          this.frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          this.frameId = window.setTimeout(cb, 80);
        }
      };
      this.frameId = window.setTimeout(poll, 5);
    } else {
      this.frameId = window.setTimeout(cb, 80);
    }
  }

  private startLoop(): void {
    const tick = () => {
      if (this.disposed) return;

      const now = performance.now();
      const wallDt = Math.min((now - this.lastWallTime) / 1000, 0.1);
      this.lastWallTime = now;

      const simDt = this.paused ? 0 : wallDt * this.settings.animationSpeed;
      this.simTime += simDt;

      // Smooth exponential camera & parallax damping (active even when animation is paused so pan/zoom stay responsive)
      this.currentCamera.zoom = expDamp(this.currentCamera.zoom, this.targetCamera.zoom, 9.5, wallDt);
      this.currentCamera.panX = expDamp(this.currentCamera.panX, this.targetCamera.panX, 9.5, wallDt);
      this.currentCamera.panY = expDamp(this.currentCamera.panY, this.targetCamera.panY, 9.5, wallDt);

      const parallaxScale = this.settings.parallaxIntensity;
      this.currentParallax.x = expDamp(
        this.currentParallax.x,
        this.targetPointer.x * parallaxScale,
        6.0,
        wallDt,
      );
      this.currentParallax.y = expDamp(
        this.currentParallax.y,
        this.targetPointer.y * parallaxScale,
        6.0,
        wallDt,
      );

      // Core hover, activation & quantum superposition blends
      this.coreActiveBlend = expDamp(this.coreActiveBlend, this.coreActive ? 1 : 0, 5.5, wallDt);
      this.coreHoverBlend = expDamp(this.coreHoverBlend, this.coreHovered ? 1 : 0, 8.0, wallDt);
      this.quantumBlend = expDamp(
        this.quantumBlend,
        this.settings.quantumSuperposition ? 1 : 0,
        4.6,
        wallDt,
      );

      // Interactive shockwave expansion
      if (this.pulseStrength > 0.002) {
        this.pulseRadius += wallDt * 0.34 * Math.max(0.4, this.settings.animationSpeed);
        this.pulseStrength *= Math.exp(-2.35 * wallDt);
        if (this.pulseRadius > 0.48) {
          this.pulseStrength = 0;
        }
      }

      // Step mechanical outermost graduated measurement ring physics (active even if ambient animation is paused)
      const outerCfg = extractOuterRingConfig(this.settings);
      const outerRes = stepOuterRingPhysics(this.outerRingState, outerCfg, wallDt);
      this.outerRingState = outerRes.state;
      if (outerRes.ticks.length > 0 || outerRes.settledJustNow) {
        this.callbacks.onOuterRingTicks?.(
          outerRes.ticks,
          outerRes.settledJustNow,
          outerRes.state.angleDeg,
        );
      }

      if (this.outerScaleMesh) {
        // Positive angleDeg = clockwise on screen -> negative Z rotation in Three.js
        this.outerScaleMesh.rotation.z = -THREE.MathUtils.degToRad(this.outerRingState.angleDeg);
      }
      if (this.outerScaleMaterial) {
        const outerActive =
          this.outerRingHovered ||
          this.outerRingState.dragging ||
          Math.abs(this.outerRingState.velocityDeg) > 1.2
            ? 0.82
            : 0;
        this.outerRingHighlight = expDamp(this.outerRingHighlight, outerActive, 8.5, wallDt);
        this.outerScaleMaterial.uniforms.uHighlight.value = this.outerRingHighlight;
      }

      // Advance concentric interactive rings
      for (const spec of INTERACTIVE_RINGS) {
        const next = stepRingKinematics(
          this.rings[spec.id],
          spec.baseSpeed,
          this.settings.ringRotationSpeed,
          this.paused ? 0 : this.settings.animationSpeed,
          this.coreActiveBlend,
          wallDt,
        );
        this.rings[spec.id] = next;

        const targetHi = this.hoveredRingId === spec.id || next.dragging ? 1 : 0;
        this.ringHighlights[spec.id] = expDamp(this.ringHighlights[spec.id], targetHi, 9.0, wallDt);

        const mesh = this.ringMeshes[spec.id];
        if (mesh) {
          mesh.rotation.z = next.angle;
        }
        const mat = this.ringMaterialById[spec.id];
        if (mat) {
          mat.uniforms.uHighlight.value = this.ringHighlights[spec.id];
        }
      }

      // Synchronize camera zoom/pan + subtle 3D parallax rotation
      this.camera.position.set(
        -this.currentCamera.panX * 2.0,
        this.currentCamera.panY * 2.0,
        BASE_CAMERA_Z / this.currentCamera.zoom,
      );
      this.camera.lookAt(
        -this.currentCamera.panX * 2.0,
        this.currentCamera.panY * 2.0,
        0,
      );

      this.rootGroup.rotation.y = this.currentParallax.x * 0.065;
      this.rootGroup.rotation.x = this.currentParallax.y * 0.065;

      // Rotate aperture vanes with the central aperture ring
      this.apertureVanes.rotation.z = this.rings.aperture.angle * 1.4;
      const irisScale = 1 + this.coreActiveBlend * 0.045 + this.coreHoverBlend * 0.018;
      this.apertureVanes.scale.set(irisScale, irisScale, 1);

      // Update shader uniforms
      this.bgMaterial.uniforms.uTime.value = this.simTime;
      this.bgMaterial.uniforms.uCoreActive.value = this.coreActiveBlend;

      for (const mat of this.ringMaterials) {
        mat.uniforms.uTime.value = this.simTime;
        mat.uniforms.uEnergyIntensity.value = this.settings.energyIntensity;
        mat.uniforms.uCoreActive.value = this.coreActiveBlend;
        mat.uniforms.uCoreHover.value = this.coreHoverBlend;
        mat.uniforms.uPulseRadius.value = this.pulseRadius;
        mat.uniforms.uPulseStrength.value = this.pulseStrength;
      }

      this.radialPulseMaterial.uniforms.uTime.value = this.simTime;
      this.radialPulseMaterial.uniforms.uEnergyIntensity.value = this.settings.energyIntensity;
      this.radialPulseMaterial.uniforms.uCoreActive.value = this.coreActiveBlend;
      this.radialPulseMaterial.uniforms.uPulseRadius.value = this.pulseRadius;
      this.radialPulseMaterial.uniforms.uPulseStrength.value = this.pulseStrength;
      this.radialPulseMaterial.uniforms.uQuantumBlend.value = this.quantumBlend;

      this.particleMaterial.uniforms.uTime.value = this.simTime;
      this.particleMaterial.uniforms.uEnergyIntensity.value = this.settings.energyIntensity;
      this.particleMaterial.uniforms.uCoreActive.value = this.coreActiveBlend;
      this.particleMaterial.uniforms.uPulseRadius.value = this.pulseRadius;
      this.particleMaterial.uniforms.uPulseStrength.value = this.pulseStrength;
      this.particleMaterial.uniforms.uRingAngleCircuit.value = this.rings.circuit.angle;
      this.particleMaterial.uniforms.uQuantumBlend.value = this.quantumBlend;

      this.coreLensMaterial.uniforms.uTime.value = this.simTime;
      this.coreLensMaterial.uniforms.uCoreActive.value = this.coreActiveBlend;
      this.coreLensMaterial.uniforms.uCoreHover.value = this.coreHoverBlend;
      this.coreLensMaterial.uniforms.uEnergyIntensity.value = this.settings.energyIntensity;
      this.coreLensMaterial.uniforms.uQuantumBlend.value = this.quantumBlend;

      // Render WebGL scene
      if (this.composer && !this.isSoftwareGl && this.settings.bloomIntensity > 0.01) {
        this.composer.render();
      } else {
        this.renderer.render(this.scene, this.camera);
      }

      // Emit synchronized frame snapshot to 2D Canvas & SVG overlays
      this.snapshot.simTime = this.simTime;
      this.snapshot.zoom = this.currentCamera.zoom;
      this.snapshot.panX = this.currentCamera.panX;
      this.snapshot.panY = this.currentCamera.panY;
      this.snapshot.parallaxX = this.currentParallax.x;
      this.snapshot.parallaxY = this.currentParallax.y;
      this.snapshot.coreActiveBlend = this.coreActiveBlend;
      this.snapshot.coreHoverBlend = this.coreHoverBlend;
      this.snapshot.quantumBlend = this.quantumBlend;
      this.snapshot.pulseRadius = this.pulseRadius;
      this.snapshot.pulseStrength = this.pulseStrength;
      this.snapshot.ringAngles.aperture = this.rings.aperture.angle;
      this.snapshot.ringAngles.circuit = this.rings.circuit.angle;
      this.snapshot.ringAngles.bezel = this.rings.bezel.angle;
      this.snapshot.ringVelocities.aperture = this.rings.aperture.velocity;
      this.snapshot.ringVelocities.circuit = this.rings.circuit.velocity;
      this.snapshot.ringVelocities.bezel = this.rings.bezel.velocity;
      this.snapshot.outerRingAngleDeg = this.outerRingState.angleDeg;
      this.snapshot.outerRingNormalizedDeg = outerRes.normalizedDeg;
      this.snapshot.outerRingVelocityDeg = this.outerRingState.velocityDeg;
      this.callbacks.onFrame?.(this.snapshot);

      if (this.isSoftwareGl) {
        this.afterDraw(tick);
      } else {
        this.frameId = requestAnimationFrame(tick);
      }
    };

    tick();
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    this.renderer.domElement.removeEventListener('webglcontextlost', this.handleContextLost);

    this.scene.traverse((obj) => {
      if ((obj as THREE.Mesh).geometry) {
        (obj as THREE.Mesh).geometry.dispose();
      }
      const mat = (obj as THREE.Mesh).material;
      if (Array.isArray(mat)) {
        mat.forEach((m) => m.dispose());
      } else if (mat) {
        mat.dispose();
      }
    });

    this.referenceTexture?.dispose();
    this.envRenderTarget?.dispose();
    this.composer?.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
