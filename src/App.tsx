import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ClinicalFindingsSidebar } from './components/ClinicalFindingsSidebar';
import { ClinicalHeader } from './components/ClinicalHeader';
import { ImagingToolsSidebar } from './components/ImagingToolsSidebar';
import {
  IridologyStageOverlay,
  IridologyStageOverlayHandle,
} from './components/IridologyStageOverlay';
import { IrisAnalysisReadout } from './components/IrisAnalysisReadout';
import { IrisLoupeOverlay } from './components/IrisLoupeOverlay';
import { PupilPulseFineTunePopover } from './components/PupilPulseControls';
import {
  DashboardView,
  ImagingToolsView,
  PatientRecordsView,
  ReportGeneratorView,
  SettingsView,
  SharePatientModal,
} from './components/SuiteSecondaryViews';
import { HudAudioEngine } from './simulation/audio';
import {
  buildClinicalReportHtml,
  ChartLanguageMode,
  CLINICAL_SECTORS,
  computeOrganStressLoad,
  computePupilTonusSummary,
  getSectorByHour,
  ImagingModeId,
  INITIAL_PATIENT_RECORDS,
  NavSectionId,
  PatientRecord,
} from './simulation/iridologyClinical';
import {
  buildFallbackAtlasPlateCanvas,
  renderCleanCentralIrisCanvas,
} from './simulation/irisAtlasFallbackPlate';
import {
  ATLAS_PHOTO_RADIUS_PX,
  ATLAS_STAGE_PHOTO_RADIUS_NORM,
  buildIrisExportPayload,
  clampFraming,
  computeCaliperMeasurement,
  computeClockSectorPhotometry,
  computeIrisChannelPhotometry,
  CustomIrisFraming,
  DEFAULT_CUSTOM_IRIS_FRAMING,
  IrisAnnotation,
  irisNormToClockPosition,
  IrisPhotoSourceKind,
  IrisPointNorm,
  IrisToolMode,
  IrisViewMode,
  RgbChannelPhotometry,
  SectorPhotometryResult,
  SpectralChannelMode,
  toggleAnnotationFlag,
} from './simulation/irisAtlasGeometry';
import {
  createMp4ObjectUrlFromBase64,
  createWebpObjectUrlFromBase64,
  revokeMediaObjectUrl,
  shouldEnterWorkspaceOnEnded,
} from './simulation/irisEntryMedia';
import {
  analyzeIrisRingPixels,
  IrisRingPhotometricMeasurement,
  rgbToHex,
} from './simulation/irisPixelAnalysis';
import {
  CameraTargetState,
  clampCameraState,
  DEFAULT_HUD_SETTINGS,
  HudSettings,
} from './simulation/kinematics';
import {
  applyOuterRingScroll,
  createInitialOuterRingState,
  DEFAULT_OUTER_RING_CONFIG,
  dragOuterRingByDeg,
  isPointInOuterDialBand,
  normalizeWheelSteps,
  OuterRingState,
  stepAnnulusIdleDeg,
  stepOuterRingPhysics,
} from './simulation/outerRingPhysics';
import {
  clampPupilPulseConfig,
  DEFAULT_PUPIL_PULSE_CONFIG,
  PupilPulseConfig,
} from './simulation/pupilPulsePhysics';
import { EngineFrameSnapshot, OpticalCoreEngine } from './webgl/OpticalCoreEngine';

export default function App() {
  const stageRef = useRef<HTMLDivElement | null>(null);
  const webglMountRef = useRef<HTMLDivElement | null>(null);
  const overlayTransformRef = useRef<HTMLDivElement | null>(null);
  const svgOverlayRef = useRef<IridologyStageOverlayHandle | null>(null);
  const engineRef = useRef<OpticalCoreEngine | null>(null);
  const audioRef = useRef<HudAudioEngine | null>(null);

  // Navigation & Suite Workspace State
  const [activeSection, setActiveSection] = useState<NavSectionId>('interactive-analysis');
  const [patients, setPatients] = useState<PatientRecord[]>(INITIAL_PATIENT_RECORDS);
  const [activePatientId, setActivePatientId] = useState<string>(INITIAL_PATIENT_RECORDS[0].id);
  const [clinicianName, setClinicianName] = useState('Dr. A. Rostami');
  const [chartLanguage, setChartLanguage] = useState<ChartLanguageMode>('bilingual');
  const [showBlueprintGrid, setShowBlueprintGrid] = useState(true);
  const [shareModalOpen, setShareModalOpen] = useState(false);

  // Optical & Audio Settings (preserved for Iris Button acoustic & WebGL pulse response)
  const [audioSettings, setAudioSettings] = useState<HudSettings>(() => ({
    ...DEFAULT_HUD_SETTINGS,
  }));

  // =========================================================================
  // PRESERVED IRIS BUTTON STATE & REACTION LOGIC (100% intact from prior app)
  // =========================================================================
  const [irisCoreActive, setIrisCoreActive] = useState(true);
  const [irisPupilHovered, setIrisPupilHovered] = useState(false);
  const [irisSourceKind, setIrisSourceKind] = useState<IrisPhotoSourceKind>('reference');
  const [uploadIrisFileName, setUploadIrisFileName] = useState<string | null>(null);
  const [infraredFileName, setInfraredFileName] = useState<string | null>(null);
  const [irisFraming, setIrisFraming] = useState<CustomIrisFraming>(DEFAULT_CUSTOM_IRIS_FRAMING);
  const [irisErrorMessage, setIrisErrorMessage] = useState<string | null>(null);

  // Iridology Pro Imaging Modes, Diagnostic Instruments & Optical Sliders
  const [imagingMode, setImagingMode] = useState<ImagingModeId>('rgb');
  const [spectralChannel, setSpectralChannel] = useState<SpectralChannelMode>('r');
  const [reliefStrength, setReliefStrength] = useState(2.1);
  const [reliefAzimuthDeg, setReliefAzimuthDeg] = useState(315);
  const [activeTool, setActiveTool] = useState<IrisToolMode>('analyze');
  const [nerveRingsEnabled, setNerveRingsEnabled] = useState(false);
  const [activeAlertEnabled, setActiveAlertEnabled] = useState(true);
  const [lacunaeOverlayEnabled, setLacunaeOverlayEnabled] = useState(false);
  const [overlayOpacityPct, setOverlayOpacityPct] = useState(45);
  const [zoomValue, setZoomValue] = useState(1.0);
  const [contrastValue, setContrastValue] = useState(1.05);
  const [pupilPulseConfig, setPupilPulseConfig] = useState<PupilPulseConfig>(() => ({
    ...DEFAULT_PUPIL_PULSE_CONFIG,
  }));
  const [pulseTuningOpen, setPulseTuningOpen] = useState(false);
  const [analysisReadoutOpen, setAnalysisReadoutOpen] = useState(false);
  const [videoStageOpen, setVideoStageOpen] = useState(false);
  const [videoBlobUrl, setVideoBlobUrl] = useState<string | null>(null);
  const [videoError, setVideoError] = useState<string | null>(null);
  const [videoAutoplayBlocked, setVideoAutoplayBlocked] = useState(false);
  const [selectedSectorHour, setSelectedSectorHour] = useState<number>(1); // Default Zone 1 (Stomach) matching mockup

  // Interactive Tool Annotations & Live Photometry Buffers
  const [annotations, setAnnotations] = useState<IrisAnnotation[]>([]);
  const [selectedAnnotationId, setSelectedAnnotationId] = useState<string | null>(null);
  const [pendingCaliperP1, setPendingCaliperP1] = useState<IrisPointNorm | null>(null);
  const [loupeState, setLoupeState] = useState<{
    point: IrisPointNorm | null;
    clientX: number;
    clientY: number;
  }>({ point: null, clientX: 0, clientY: 0 });
  const [centralIrisCanvas, setCentralIrisCanvas] = useState<HTMLCanvasElement | null>(null);
  const [irisMeasurement, setIrisMeasurement] = useState<IrisRingPhotometricMeasurement | null>(
    null,
  );
  const [irisChannelStats, setIrisChannelStats] = useState<RgbChannelPhotometry | null>(null);
  const [selectedSectorPhotometry, setSelectedSectorPhotometry] =
    useState<SectorPhotometryResult | null>(null);
  const [sectorLuminanceMap, setSectorLuminanceMap] = useState<Partial<Record<number, number>>>({});

  // Refs for WebGL 60Hz loop, local images, camera target, video & file inputs
  const audioSettingsRef = useRef(audioSettings);
  audioSettingsRef.current = audioSettings;
  const pupilPulseConfigRef = useRef(pupilPulseConfig);
  pupilPulseConfigRef.current = pupilPulseConfig;
  const cameraTargetRef = useRef<CameraTargetState>({ zoom: 1, panX: 0, panY: 0 });
  const cameraCurrentRef = useRef<CameraTargetState>({ zoom: 1, panX: 0, panY: 0 });
  const outerRingStateRef = useRef<OuterRingState>(createInitialOuterRingState(0));
  const outerRingIdleDegRef = useRef<number>(0);
  const reducedMotionRef = useRef<boolean>(false);
  const stagePausedRef = useRef<boolean>(false);
  const videoElRef = useRef<HTMLVideoElement | null>(null);
  const videoUrlRef = useRef<string | null>(null);

  const atlasPlateSourceRef = useRef<HTMLImageElement | HTMLCanvasElement | null>(null);
  const atlasPlateUrlRef = useRef<string | null>(null);
  const irisStillUrlRef = useRef<string | null>(null);
  const uploadIrisImgRef = useRef<HTMLImageElement | null>(null);
  const uploadIrisUrlRef = useRef<string | null>(null);
  const infraredImgRef = useRef<HTMLImageElement | null>(null);
  const infraredUrlRef = useRef<string | null>(null);
  const centralIrisBufferRef = useRef<{
    canvas: HTMLCanvasElement;
    rgba: Uint8ClampedArray;
    width: number;
    height: number;
  } | null>(null);
  const uploadInputRef = useRef<HTMLInputElement | null>(null);
  const infraredInputRef = useRef<HTMLInputElement | null>(null);
  const annotationSeqRef = useRef({ target: 0, caliper: 0, lacunae: 0, ring: 0 });

  const irisSourceKindRef = useRef<IrisPhotoSourceKind>(irisSourceKind);
  irisSourceKindRef.current = irisSourceKind;
  const irisFramingRef = useRef<CustomIrisFraming>(irisFraming);
  irisFramingRef.current = irisFraming;
  const selectedSectorHourRef = useRef<number>(selectedSectorHour);
  selectedSectorHourRef.current = selectedSectorHour;
  const activeToolRef = useRef<IrisToolMode>(activeTool);
  activeToolRef.current = activeTool;

  const activePatient = useMemo(
    () => patients.find((p) => p.id === activePatientId) ?? patients[0],
    [activePatientId, patients],
  );
  const activeSector = useMemo(() => getSectorByHour(selectedSectorHour), [selectedSectorHour]);
  const pupilTonus = useMemo(
    () => computePupilTonusSummary(activePatient, irisMeasurement, irisSourceKind),
    [activePatient, irisMeasurement, irisSourceKind],
  );
  const stressBars = useMemo(
    () => computeOrganStressLoad(activePatient, sectorLuminanceMap),
    [activePatient, sectorLuminanceMap],
  );

  // Initialize preserved procedural spatial Web Audio engine for Iris Button feedback
  useEffect(() => {
    const audio = new HudAudioEngine();
    audio.applySettings(audioSettingsRef.current);
    audioRef.current = audio;
    return () => {
      audio.dispose();
      audioRef.current = null;
    };
  }, []);

  useEffect(() => {
    audioRef.current?.applySettings(audioSettings);
    engineRef.current?.updateSettings(audioSettings);
  }, [audioSettings]);

  useEffect(() => {
    engineRef.current?.setPupilPulseConfig(pupilPulseConfig);
  }, [pupilPulseConfig]);

  const unlockAudio = useCallback(() => {
    if (audioSettingsRef.current.muted || !audioSettingsRef.current.soundEnabled) return;
    audioRef.current?.unlock();
  }, []);

  // Re-extract clean 512x512 central iris pixel buffer (strictly excluding chart labels & rings)
  const refreshCentralIrisPhotometry = useCallback(
    (
      sourceKind: IrisPhotoSourceKind = irisSourceKindRef.current,
      framing: CustomIrisFraming = irisFramingRef.current,
      sectorHour: number = selectedSectorHourRef.current,
    ) => {
      const activeCustomImg =
        sourceKind === 'infrared'
          ? infraredImgRef.current
          : sourceKind === 'upload'
            ? uploadIrisImgRef.current
            : null;

      const clean = renderCleanCentralIrisCanvas({
        sourceKind,
        atlasPlateSource: atlasPlateSourceRef.current,
        customIrisImage: activeCustomImg,
        framing,
        size: 512,
      });

      if (!clean) {
        centralIrisBufferRef.current = null;
        setCentralIrisCanvas(null);
        setIrisMeasurement(null);
        setIrisChannelStats(null);
        setSelectedSectorPhotometry(null);
        return null;
      }

      centralIrisBufferRef.current = clean;
      setCentralIrisCanvas(clean.canvas);

      const ringResult = analyzeIrisRingPixels(clean.rgba, clean.width, clean.height, {
        pupilXNorm: 0.5,
        pupilYNorm: 0.5,
        innerRadiusNorm: 0.16,
        outerRadiusNorm: 0.47,
        radialBins: 36,
      });
      const channelResult = computeIrisChannelPhotometry(
        clean.rgba,
        clean.width,
        clean.height,
        0.16,
        0.47,
      );
      const sectorResult = computeClockSectorPhotometry(
        clean.rgba,
        clean.width,
        clean.height,
        sectorHour,
        0.16,
        0.47,
      );

      // Compute all 12 sector mean luminances to drive the live Organ Stress Load Index
      const lumMap: Partial<Record<number, number>> = {};
      for (const s of CLINICAL_SECTORS) {
        const res = computeClockSectorPhotometry(
          clean.rgba,
          clean.width,
          clean.height,
          s.hour,
          0.16,
          0.47,
        );
        if (res) {
          lumMap[s.hour] = res.meanLuminancePct;
        }
      }

      setSectorLuminanceMap(lumMap);
      setIrisMeasurement(ringResult);
      setIrisChannelStats(channelResult);
      setSelectedSectorPhotometry(sectorResult);
      setIrisErrorMessage(
        ringResult ? null : 'No illuminated iris ring pixels detected inside central aperture.',
      );
      return ringResult;
    },
    [],
  );

  // Mount persistent WebGL Iris Stage Engine once (renders exact circular iris photo + shockwave + particles)
  useEffect(() => {
    const mount = webglMountRef.current;
    if (!mount) return;

    const engine = new OpticalCoreEngine(mount, audioSettingsRef.current, {
      onFrame: (snapshot: EngineFrameSnapshot) => {
        cameraCurrentRef.current.zoom = snapshot.zoom;
        cameraCurrentRef.current.panX = snapshot.panX;
        cameraCurrentRef.current.panY = snapshot.panY;

        if (overlayTransformRef.current) {
          const isIdentity =
            Math.abs(snapshot.zoom - 1) < 0.0005 &&
            Math.abs(snapshot.panX) < 0.0001 &&
            Math.abs(snapshot.panY) < 0.0001;
          overlayTransformRef.current.style.transform = isIdentity
            ? 'none'
            : `scale(${snapshot.zoom.toFixed(5)})`;
        }

        svgOverlayRef.current?.updateFrame(snapshot);
      },
    });

    engine.setSceneMode('iris-image');
    engine.setCoreActive(irisCoreActive);
    engine.setPupilPulseConfig(pupilPulseConfigRef.current);
    engineRef.current = engine;

    if (atlasPlateSourceRef.current) {
      engine.setIrisAtlasPlate(atlasPlateSourceRef.current);
    }

    const resizeObserver = new ResizeObserver(() => {
      engine.resize();
    });
    resizeObserver.observe(mount);

    return () => {
      resizeObserver.disconnect();
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  // Load bundled blue iris photo (uses src/assets/irisAtlas.ts if populated, otherwise src/assets/irisStill.ts)
  useEffect(() => {
    let cancelled = false;

    const applyPlateSource = (source: HTMLImageElement | HTMLCanvasElement) => {
      if (cancelled) return;
      atlasPlateSourceRef.current = source;
      engineRef.current?.setIrisAtlasPlate(source);
      refreshCentralIrisPhotometry();
    };

    const loadBundledBlueIris = async () => {
      applyPlateSource(buildFallbackAtlasPlateCanvas(null));
      try {
        const stillMod = await import('./assets/irisStill');
        if (cancelled) return;
        const stillRes = createWebpObjectUrlFromBase64(stillMod.irisStillBase64);
        if (cancelled) {
          if (stillRes.ok) revokeMediaObjectUrl(stillRes.url);
          return;
        }
        if (!stillRes.ok) return;
        irisStillUrlRef.current = stillRes.url;

        const stillImg = new Image();
        stillImg.decoding = 'async';
        stillImg.onload = () => {
          if (cancelled) return;
          applyPlateSource(buildFallbackAtlasPlateCanvas(stillImg));
        };
        stillImg.src = stillRes.url;
      } catch {
        // Keep clean gradient fallback if asset unavailable
      }
    };

    const loadAtlasOrStill = async () => {
      try {
        const mod = await import('./assets/irisAtlas');
        if (cancelled) return;
        const res = createWebpObjectUrlFromBase64(mod.irisAtlasBase64);
        if (cancelled) {
          if (res.ok) revokeMediaObjectUrl(res.url);
          return;
        }
        if (!res.ok) {
          await loadBundledBlueIris();
          return;
        }
        atlasPlateUrlRef.current = res.url;
        const atlasImg = new Image();
        atlasImg.decoding = 'async';
        atlasImg.onload = () => {
          if (cancelled) return;
          applyPlateSource(atlasImg);
        };
        atlasImg.onerror = () => {
          if (cancelled) return;
          void loadBundledBlueIris();
        };
        atlasImg.src = res.url;
      } catch {
        if (cancelled) return;
        await loadBundledBlueIris();
      }
    };

    void loadAtlasOrStill();

    return () => {
      cancelled = true;
      revokeMediaObjectUrl(atlasPlateUrlRef.current);
      revokeMediaObjectUrl(irisStillUrlRef.current);
      revokeMediaObjectUrl(uploadIrisUrlRef.current);
      revokeMediaObjectUrl(infraredUrlRef.current);
    };
  }, [refreshCentralIrisPhotometry]);

  // Sync WebGL optical shader uniforms (RGB / Infrared / Spectral / 3D Topography / Contrast)
  const webglViewMode: IrisViewMode =
    imagingMode === 'spectral'
      ? 'spectral'
      : imagingMode === 'topography'
        ? 'topography'
        : imagingMode === 'infrared'
          ? 'infrared'
          : 'rgb';

  useEffect(() => {
    engineRef.current?.setIrisInspectionVisuals({
      viewMode: webglViewMode,
      spectralChannel,
      reliefStrength,
      reliefAzimuthDeg,
      contrast: contrastValue,
      infraredFilter: imagingMode === 'infrared' && irisSourceKind !== 'infrared',
      atlasRingAlpha: 0.0, // Vector SVG renders the crisp bilingual Jensen/Rayid clinical dial
    });
  }, [
    contrastValue,
    imagingMode,
    irisSourceKind,
    reliefAzimuthDeg,
    reliefStrength,
    spectralChannel,
    webglViewMode,
  ]);

  // Pause WebGL render loop cleanly when user navigates to non-stage tabs or plays intro video
  useEffect(() => {
    const isStageVisible = activeSection === 'interactive-analysis' && !videoStageOpen;
    stagePausedRef.current = !isStageVisible;
    engineRef.current?.setPaused(!isStageVisible);
    if (isStageVisible) {
      const raf = window.requestAnimationFrame(() => engineRef.current?.resize());
      return () => window.cancelAnimationFrame(raf);
    }
  }, [activeSection, videoStageOpen]);

  // Dedicated 60fps physics loop for the independent outer graduated annulus (smooth even under software WebGL)
  useEffect(() => {
    let rafId = 0;
    let lastMs = performance.now();

    const stepAnnulus = (nowMs: number) => {
      const dtSec = Math.min(Math.max((nowMs - lastMs) / 1000, 0), 0.05);
      lastMs = nowMs;

      if (!stagePausedRef.current) {
        const res = stepOuterRingPhysics(outerRingStateRef.current, DEFAULT_OUTER_RING_CONFIG, dtSec);
        outerRingStateRef.current = res.state;
        outerRingIdleDegRef.current = stepAnnulusIdleDeg(outerRingIdleDegRef.current, dtSec, {
          paused: false,
          reducedMotion: reducedMotionRef.current,
          dragging: outerRingStateRef.current.dragging,
        });
        svgOverlayRef.current?.setAnnulusAngle(
          outerRingStateRef.current.angleDeg + outerRingIdleDegRef.current,
        );
      }
      rafId = window.requestAnimationFrame(stepAnnulus);
    };

    rafId = window.requestAnimationFrame(stepAnnulus);
    return () => window.cancelAnimationFrame(rafId);
  }, []);

  // Dedicated non-passive wheel listener on the circular stage ONLY:
  // Plain wheel over the outer dial band rotates ONLY the separate graduated annulus.
  // Central iris photo stays stationary (no zoom/pan), and toolbars/sidebars/popovers are never intercepted.
  useEffect(() => {
    const stageEl = stageRef.current;
    if (!stageEl) return;

    const handleOuterDialWheel = (e: WheelEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target?.closest(
          '[data-testid="iris-analysis-readout"], [data-testid="active-sector-callout"], [data-testid="pulse-fine-tune-popover"]',
        )
      ) {
        return;
      }
      const rect = stageEl.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      const cx = rect.left + rect.width * 0.5;
      const cy = rect.top + rect.height * 0.5;
      const rNorm = Math.hypot((e.clientX - cx) / rect.width, (e.clientY - cy) / rect.height);
      if (!isPointInOuterDialBand(rNorm, ATLAS_STAGE_PHOTO_RADIUS_NORM, 0.505)) {
        return;
      }
      e.preventDefault();
      const steps = normalizeWheelSteps(e.deltaY, e.deltaMode);
      if (steps !== 0) {
        outerRingStateRef.current = applyOuterRingScroll(
          outerRingStateRef.current,
          steps * 4.5,
          DEFAULT_OUTER_RING_CONFIG,
        );
        engineRef.current?.scrollOuterRing(steps * 4.5);
      }
    };

    stageEl.addEventListener('wheel', handleOuterDialWheel, { passive: false });
    return () => stageEl.removeEventListener('wheel', handleOuterDialWheel);
  }, []);

  // Clean up intro video blob URL on unmount
  useEffect(() => {
    return () => {
      revokeMediaObjectUrl(videoUrlRef.current);
      videoUrlRef.current = null;
    };
  }, []);

  // Keep framing & central photometry synchronized
  useEffect(() => {
    if (irisSourceKind !== 'reference') {
      engineRef.current?.setCustomIrisFraming(irisFraming);
    }
    if (atlasPlateSourceRef.current || uploadIrisImgRef.current || infraredImgRef.current) {
      refreshCentralIrisPhotometry(irisSourceKind, irisFraming, selectedSectorHourRef.current);
    }
  }, [irisFraming, irisSourceKind, refreshCentralIrisPhotometry]);

  // Update active sector photometry whenever clock sector changes
  useEffect(() => {
    const clean = centralIrisBufferRef.current;
    if (!clean) {
      setSelectedSectorPhotometry(null);
      return;
    }
    setSelectedSectorPhotometry(
      computeClockSectorPhotometry(clean.rgba, clean.width, clean.height, selectedSectorHour, 0.16, 0.47),
    );
  }, [selectedSectorHour]);

  // Respect prefers-reduced-motion
  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const sync = () => {
      reducedMotionRef.current = mq.matches;
      engineRef.current?.setReducedMotion(mq.matches);
    };
    sync();
    mq.addEventListener?.('change', sync);
    return () => mq.removeEventListener?.('change', sync);
  }, []);

  // =========================================================================
  // PRESERVED IRIS BUTTON EXACT REACTION HANDLERS
  // =========================================================================
  const handleIrisPupilToggle = useCallback(() => {
    unlockAudio();
    const nextActive = engineRef.current?.triggerCorePulse(true) ?? !irisCoreActive;
    setIrisCoreActive(nextActive);
    refreshCentralIrisPhotometry(
      irisSourceKindRef.current,
      irisFramingRef.current,
      selectedSectorHourRef.current,
    );
    audioRef.current?.playCoreToggle(nextActive);
  }, [irisCoreActive, refreshCentralIrisPhotometry, unlockAudio]);

  const handleAnalyzePupilAction = useCallback(() => {
    handleIrisPupilToggle();
    setAnalysisReadoutOpen((prev) => !prev);
  }, [handleIrisPupilToggle]);

  const handleCloseAnalysisReadout = useCallback(() => {
    setAnalysisReadoutOpen(false);
    svgOverlayRef.current?.focusAnalyzeButton();
  }, []);

  const handleCloseIntroVideo = useCallback(() => {
    if (videoElRef.current) {
      videoElRef.current.pause();
    }
    setVideoStageOpen(false);
    setVideoAutoplayBlocked(false);
    setVideoError(null);
    revokeMediaObjectUrl(videoUrlRef.current);
    videoUrlRef.current = null;
    setVideoBlobUrl(null);
    audioRef.current?.applySettings(audioSettingsRef.current);
  }, []);

  const handleOpenIntroVideo = useCallback(async () => {
    setActiveSection('interactive-analysis');
    setAnalysisReadoutOpen(false);
    setVideoError(null);
    setVideoAutoplayBlocked(false);
    setVideoStageOpen(true);
    audioRef.current?.applySettings({ ...audioSettingsRef.current, muted: true });

    try {
      const mod = await import('./assets/introVideo');
      const res = createMp4ObjectUrlFromBase64(mod.introVideoBase64);
      if (!res.ok) {
        setVideoError(res.message);
        setVideoBlobUrl(null);
        return;
      }
      revokeMediaObjectUrl(videoUrlRef.current);
      videoUrlRef.current = res.url;
      setVideoBlobUrl(res.url);
    } catch {
      setVideoError('Unable to load bundled intro video asset.');
      setVideoBlobUrl(null);
    }
  }, []);

  const handleIrisPupilHover = useCallback((hovered: boolean) => {
    setIrisPupilHovered(hovered);
    engineRef.current?.setCoreHovered(hovered);
    if (hovered) {
      audioRef.current?.playCoreHover();
    }
  }, []);

  const handleIrisPupilPress = useCallback(() => {
    unlockAudio();
  }, [unlockAudio]);

  const handleIrisPupilRelease = useCallback(() => {
    // Release feedback handled via core toggle audio & active transition
  }, []);

  // Preserved local-only image upload handler (JPG/PNG/WEBP & Infrared capture)
  const handleLocalImageFileChange = useCallback(
    (targetKind: 'upload' | 'infrared', e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      e.target.value = '';
      if (!file) return;

      const acceptedTypes = ['image/jpeg', 'image/png', 'image/webp'];
      const lowerName = file.name.toLowerCase();
      const validExt =
        lowerName.endsWith('.jpg') ||
        lowerName.endsWith('.jpeg') ||
        lowerName.endsWith('.png') ||
        lowerName.endsWith('.webp');
      if (file.type && !acceptedTypes.includes(file.type) && !validExt) {
        setIrisErrorMessage('Unsupported image format. Choose a local JPG, PNG, or WEBP file.');
        return;
      }

      const objectUrl = URL.createObjectURL(file);
      const img = new Image();
      img.decoding = 'async';
      img.onload = () => {
        const freshFraming = { ...DEFAULT_CUSTOM_IRIS_FRAMING };
        if (targetKind === 'infrared') {
          revokeMediaObjectUrl(infraredUrlRef.current);
          infraredUrlRef.current = objectUrl;
          infraredImgRef.current = img;
          setInfraredFileName(file.name);
          setIrisSourceKind('infrared');
          setImagingMode('infrared');
        } else {
          revokeMediaObjectUrl(uploadIrisUrlRef.current);
          uploadIrisUrlRef.current = objectUrl;
          uploadIrisImgRef.current = img;
          setUploadIrisFileName(file.name);
          setIrisSourceKind('upload');
          setImagingMode((prev) => (prev === 'infrared' ? 'rgb' : prev));
        }

        setIrisFraming(freshFraming);
        setIrisErrorMessage(null);
        engineRef.current?.setCustomIrisPhoto(img, freshFraming);
        // Trigger subtle confirmation optical pulse when new iris is loaded
        engineRef.current?.triggerCorePulse(false);
        refreshCentralIrisPhotometry(targetKind, freshFraming, selectedSectorHourRef.current);
      };
      img.onerror = () => {
        revokeMediaObjectUrl(objectUrl);
        setIrisErrorMessage('Could not decode the selected local image file.');
      };
      img.src = objectUrl;
    },
    [refreshCentralIrisPhotometry],
  );

  const handleTriggerUploadIris = useCallback(() => {
    unlockAudio();
    uploadInputRef.current?.click();
  }, [unlockAudio]);

  const handleTriggerInfraredImport = useCallback(() => {
    unlockAudio();
    infraredInputRef.current?.click();
  }, [unlockAudio]);

  const handleRestoreReferenceIris = useCallback(() => {
    unlockAudio();
    const freshFraming = { ...DEFAULT_CUSTOM_IRIS_FRAMING };
    revokeMediaObjectUrl(uploadIrisUrlRef.current);
    uploadIrisUrlRef.current = null;
    uploadIrisImgRef.current = null;
    revokeMediaObjectUrl(infraredUrlRef.current);
    infraredUrlRef.current = null;
    infraredImgRef.current = null;
    setUploadIrisFileName(null);
    setInfraredFileName(null);
    setIrisSourceKind('reference');
    setImagingMode('rgb');
    setIrisFraming(freshFraming);
    engineRef.current?.setCustomIrisPhoto(null);
    refreshCentralIrisPhotometry('reference', freshFraming, selectedSectorHourRef.current);
  }, [refreshCentralIrisPhotometry, unlockAudio]);

  const handleChangeFraming = useCallback((patch: Partial<CustomIrisFraming>) => {
    setIrisFraming((prev) => clampFraming({ ...prev, ...patch }));
  }, []);

  // =========================================================================
  // IMAGING MODE, DIAGNOSTIC INSTRUMENT & CAMERA HANDLERS
  // =========================================================================
  const handleSelectImagingMode = useCallback(
    (mode: ImagingModeId) => {
      unlockAudio();
      setImagingMode(mode);
      if (mode === 'rgb' && irisSourceKindRef.current === 'infrared') {
        if (uploadIrisImgRef.current) {
          setIrisSourceKind('upload');
          engineRef.current?.setCustomIrisPhoto(uploadIrisImgRef.current, irisFramingRef.current);
        } else {
          setIrisSourceKind('reference');
          engineRef.current?.setCustomIrisPhoto(null);
        }
      } else if (mode === 'infrared' && infraredImgRef.current) {
        setIrisSourceKind('infrared');
        engineRef.current?.setCustomIrisPhoto(infraredImgRef.current, irisFramingRef.current);
      }
      audioRef.current?.playUiButton(`mode-${mode}`, 'activate');
    },
    [unlockAudio],
  );

  const handleToggleTool = useCallback(
    (tool: IrisToolMode) => {
      unlockAudio();
      setPendingCaliperP1(null);
      setLoupeState({ point: null, clientX: 0, clientY: 0 });
      setActiveTool((prev) => {
        const next = prev === tool ? 'analyze' : tool;
        if (next !== 'analyze') {
          setAnalysisReadoutOpen(false);
        }
        audioRef.current?.playUiButton(`tool-${tool}`, next === tool ? 'activate' : 'deactivate');
        return next;
      });
    },
    [unlockAudio],
  );

  const handleToggleLacunae = useCallback(() => {
    unlockAudio();
    setPendingCaliperP1(null);
    setLoupeState({ point: null, clientX: 0, clientY: 0 });
    setLacunaeOverlayEnabled((prev) => {
      const next = !prev;
      if (next) {
        setAnalysisReadoutOpen(false);
      }
      setActiveTool(next ? 'lacunae' : 'analyze');
      audioRef.current?.playUiButton('tool-lacunae', next ? 'activate' : 'deactivate');
      return next;
    });
  }, [unlockAudio]);

  const handleToggleNerveRings = useCallback(() => {
    unlockAudio();
    setNerveRingsEnabled((prev) => {
      const next = !prev;
      audioRef.current?.playUiButton('toggle-nerve-rings', next ? 'activate' : 'deactivate');
      return next;
    });
  }, [unlockAudio]);

  const handleToggleActiveAlert = useCallback(() => {
    unlockAudio();
    setActiveAlertEnabled((prev) => {
      const next = !prev;
      audioRef.current?.playUiButton('toggle-alert', next ? 'activate' : 'deactivate');
      return next;
    });
  }, [unlockAudio]);

  const handleChangeZoom = useCallback((nextZoom: number) => {
    const clamped = clampCameraState({
      zoom: nextZoom,
      panX: nextZoom <= 1.02 ? 0 : cameraTargetRef.current.panX,
      panY: nextZoom <= 1.02 ? 0 : cameraTargetRef.current.panY,
    });
    cameraTargetRef.current = clamped;
    setZoomValue(Number(clamped.zoom.toFixed(1)));
    engineRef.current?.setCameraTarget(clamped);
  }, []);

  const handleChangePupilPulseConfig = useCallback((patch: Partial<PupilPulseConfig>) => {
    setPupilPulseConfig((prev) => clampPupilPulseConfig({ ...prev, ...patch }));
  }, []);

  const handleToggleAutoPulse = useCallback(() => {
    setPupilPulseConfig((prev) =>
      clampPupilPulseConfig({ ...prev, autoPulseEnabled: !prev.autoPulseEnabled }),
    );
  }, []);

  const handleTriggerManualPulse = useCallback(() => {
    unlockAudio();
    engineRef.current?.triggerCorePulse(false);
    audioRef.current?.playUiButton('pupil-pulse', 'activate');
  }, [unlockAudio]);

  const handleIrisToolClick = useCallback(
    (pt: IrisPointNorm) => {
      unlockAudio();
      if (activeTool === 'target') {
        const idx = ++annotationSeqRef.current.target;
        const clock = irisNormToClockPosition(pt.nx, pt.ny);
        let sampleHex: string | undefined;
        let sampleLumPct: number | undefined;
        const buf = centralIrisBufferRef.current;
        if (buf) {
          const px = Math.max(0, Math.min(buf.width - 1, Math.round((pt.nx * 0.5 + 0.5) * buf.width)));
          const py = Math.max(0, Math.min(buf.height - 1, Math.round((pt.ny * 0.5 + 0.5) * buf.height)));
          const off = (py * buf.width + px) * 4;
          sampleHex = rgbToHex(buf.rgba[off], buf.rgba[off + 1], buf.rgba[off + 2]);
          sampleLumPct = Math.round(
            ((0.2126 * buf.rgba[off] + 0.7152 * buf.rgba[off + 1] + 0.0722 * buf.rgba[off + 2]) /
              255) *
              100,
          );
        }
        const id = `target-${idx}`;
        setAnnotations((prev) => [
          ...prev,
          {
            id,
            kind: 'target',
            label: `T${idx}`,
            point: { nx: Number(pt.nx.toFixed(4)), ny: Number(pt.ny.toFixed(4)) },
            clockLabel: clock.clockLabel,
            radialPct: clock.radialPct,
            sampleHex,
            sampleLumPct,
            flagged: activeAlertEnabled,
            note: '',
          },
        ]);
        setSelectedAnnotationId(id);
        setSelectedSectorHour(clock.hour);
        audioRef.current?.playUiButton('iris-target', 'activate');
        return;
      }

      if (activeTool === 'caliper') {
        if (!pendingCaliperP1) {
          setPendingCaliperP1({ nx: Number(pt.nx.toFixed(4)), ny: Number(pt.ny.toFixed(4)) });
          audioRef.current?.playUiButton('iris-caliper-p1', 'press');
          return;
        }
        const idx = ++annotationSeqRef.current.caliper;
        const measured = computeCaliperMeasurement(pendingCaliperP1, pt);
        const id = `caliper-${idx}`;
        setPendingCaliperP1(null);
        setAnnotations((prev) => [
          ...prev,
          {
            id,
            kind: 'caliper',
            label: `C${idx}`,
            p1: pendingCaliperP1,
            p2: { nx: Number(pt.nx.toFixed(4)), ny: Number(pt.ny.toFixed(4)) },
            distancePx: measured.distancePx,
            diameterPct: measured.diameterPct,
            angleDeg: measured.angleDeg,
            flagged: false,
            note: '',
          },
        ]);
        setSelectedAnnotationId(id);
        audioRef.current?.playUiButton('iris-caliper-p2', 'activate');
        return;
      }

      if (activeTool === 'ring') {
        const idx = ++annotationSeqRef.current.ring;
        const radiusNorm = Number(Math.max(0.14, Math.min(0.96, Math.hypot(pt.nx, pt.ny))).toFixed(3));
        const radiusPx = Number((radiusNorm * ATLAS_PHOTO_RADIUS_PX).toFixed(1));
        const id = `ring-${idx}`;
        setAnnotations((prev) => [
          ...prev,
          {
            id,
            kind: 'ring',
            label: `R${idx}`,
            radiusNorm,
            radiusPx,
            flagged: false,
            note: '',
          },
        ]);
        setSelectedAnnotationId(id);
        audioRef.current?.playUiButton('iris-ring', 'activate');
      }
    },
    [activeAlertEnabled, activeTool, pendingCaliperP1, unlockAudio],
  );

  const handleIrisLacunaeDraw = useCallback(
    (center: IrisPointNorm, rx: number, ry: number) => {
      unlockAudio();
      const idx = ++annotationSeqRef.current.lacunae;
      const clock = irisNormToClockPosition(center.nx, center.ny);
      const id = `lacunae-${idx}`;
      setAnnotations((prev) => [
        ...prev,
        {
          id,
          kind: 'lacunae',
          label: `L${idx}`,
          center: { nx: Number(center.nx.toFixed(4)), ny: Number(center.ny.toFixed(4)) },
          rx: Number(rx.toFixed(3)),
          ry: Number(ry.toFixed(3)),
          rotationDeg: 0,
          clockLabel: clock.clockLabel,
          flagged: false,
          note: '',
        },
      ]);
      setSelectedAnnotationId(id);
      setSelectedSectorHour(clock.hour);
      audioRef.current?.playUiButton('iris-lacunae', 'activate');
    },
    [unlockAudio],
  );

  const handleStageDoubleClick = useCallback((e: React.MouseEvent<HTMLDivElement>) => {
    const target = e.target as HTMLElement | null;
    if (
      target?.closest(
        'button, [data-testid="active-sector-callout"], [data-testid="iris-analysis-readout"], [data-testid="graduated-annulus-hit-ring"]',
      )
    ) {
      return;
    }
    cameraTargetRef.current = { zoom: 1, panX: 0, panY: 0 };
    setZoomValue(1.0);
    engineRef.current?.setCameraTarget(cameraTargetRef.current);
  }, []);

  // =========================================================================
  // PATIENT MANAGEMENT & REPORT EXPORT HANDLERS
  // =========================================================================
  const handleSelectPatient = useCallback(
    (patientId: string) => {
      setActivePatientId(patientId);
      const found = patients.find((p) => p.id === patientId);
      if (found) {
        setSelectedSectorHour(found.defaultActiveHour);
      }
    },
    [patients],
  );

  const handleToggleEyeSide = useCallback(() => {
    setPatients((prev) =>
      prev.map((p) =>
        p.id === activePatientId ? { ...p, eye: p.eye === 'OD' ? 'OS' : 'OD' } : p,
      ),
    );
  }, [activePatientId]);

  const handleUpdateClinicianNotes = useCallback(
    (notes: string) => {
      setPatients((prev) =>
        prev.map((p) => (p.id === activePatientId ? { ...p, clinicianNotes: notes } : p)),
      );
    },
    [activePatientId],
  );

  const handleDownloadHtmlReport = useCallback(() => {
    const html = buildClinicalReportHtml({
      patient: activePatient,
      pupilTonus,
      activeSector,
      activeSectorPhotometry: selectedSectorPhotometry,
      measurement: irisMeasurement,
      channelStats: irisChannelStats,
      stressBars,
      annotations,
      viewMode: webglViewMode,
      spectralChannel,
      sourceKind: irisSourceKind,
      framing: irisFraming,
      clinicianName,
    });
    const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `IridologyPro-Report-${activePatient.id.replace('#', '')}.html`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 2500);
  }, [
    activePatient,
    activeSector,
    annotations,
    clinicianName,
    irisChannelStats,
    irisFraming,
    irisMeasurement,
    irisSourceKind,
    pupilTonus,
    selectedSectorPhotometry,
    spectralChannel,
    stressBars,
    webglViewMode,
  ]);

  const handleDownloadJsonExport = useCallback(() => {
    const currentFile =
      irisSourceKind === 'infrared'
        ? infraredFileName
        : irisSourceKind === 'upload'
          ? uploadIrisFileName
          : null;
    const payload = buildIrisExportPayload({
      sourceKind: irisSourceKind,
      fileName: currentFile,
      framing: irisFraming,
      viewMode: webglViewMode,
      spectralChannel,
      photometry: irisMeasurement,
      channelStats: irisChannelStats,
      selectedSectorHour,
      selectedSectorPhotometry,
      annotations,
    });
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `IridologyPro-Telemetry-${activePatient.id.replace('#', '')}.json`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 2500);
  }, [
    activePatient.id,
    annotations,
    infraredFileName,
    irisChannelStats,
    irisFraming,
    irisMeasurement,
    irisSourceKind,
    selectedSectorHour,
    selectedSectorPhotometry,
    spectralChannel,
    uploadIrisFileName,
    webglViewMode,
  ]);

  const handlePrintPdfReport = useCallback(() => {
    setActiveSection('report-generator');
    window.setTimeout(() => {
      window.print?.();
    }, 120);
  }, []);

  const handleResetWorkspaceDefaults = useCallback(() => {
    setChartLanguage('bilingual');
    setShowBlueprintGrid(true);
    setOverlayOpacityPct(45);
    setContrastValue(1.05);
    setImagingMode('rgb');
    setActiveTool('analyze');
    setNerveRingsEnabled(false);
    setActiveAlertEnabled(true);
    setLacunaeOverlayEnabled(false);
    setPupilPulseConfig({ ...DEFAULT_PUPIL_PULSE_CONFIG });
    handleChangeZoom(1.0);
    handleRestoreReferenceIris();
  }, [handleChangeZoom, handleRestoreReferenceIris]);

  const activeCustomFileName =
    irisSourceKind === 'infrared'
      ? infraredFileName
      : irisSourceKind === 'upload'
        ? uploadIrisFileName
        : null;

  return (
    <div
      data-testid="iridology-pro-root"
      data-iris-active={String(irisCoreActive)}
      data-imaging-mode={imagingMode}
      data-active-section={activeSection}
      data-selected-sector={String(selectedSectorHour)}
      data-iris-source={irisSourceKind}
      className={`flex h-dvh w-screen flex-col overflow-hidden ${
        showBlueprintGrid ? 'clinical-grid-backdrop' : 'bg-[#08101A]'
      }`}
    >
      {/* Hidden Local File Inputs (Preserved Iris Button & Infrared Upload Handlers) */}
      <input
        ref={uploadInputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        data-testid="upload-iris-input"
        aria-label="Upload local iris photo"
        onChange={(e) => handleLocalImageFileChange('upload', e)}
        className="hidden"
      />
      <input
        ref={infraredInputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        data-testid="upload-ir-input"
        aria-label="Import local infrared capture"
        onChange={(e) => handleLocalImageFileChange('infrared', e)}
        className="hidden"
      />

      {/* Top Clinical Navigation Bar + Upper-Right Patient Banner */}
      <ClinicalHeader
        activeSection={activeSection}
        patient={activePatient}
        diagnosticActive={irisCoreActive}
        onSelectSection={setActiveSection}
        onToggleDiagnosticMode={handleIrisPupilToggle}
        onToggleEyeSide={handleToggleEyeSide}
        onOpenPatientRecords={() => setActiveSection('patient-records')}
        onExportPdf={() => {
          handleDownloadHtmlReport();
          setActiveSection('report-generator');
        }}
        onOpenSettings={() => setActiveSection('settings')}
      />

      {/* ================================================================= */}
      {/* PRIMARY WORKSPACE: INTERACTIVE ANALYSIS (Matches Attached Mockup) */}
      {/* Kept mounted persistently so WebGL iris stage never loses context */}
      {/* ================================================================= */}
      <main
        data-testid="interactive-analysis-view"
        className={`${
          activeSection === 'interactive-analysis' ? 'flex' : 'hidden'
        } min-h-0 flex-1 flex-col gap-3 overflow-y-auto p-3 lg:flex-row lg:items-stretch lg:gap-4 lg:overflow-hidden lg:p-4`}
      >
        {/* Left Glass Panel: IMAGING MODES & TOOLS */}
        <div className="order-2 flex lg:order-1 lg:overflow-y-auto">
          <ImagingToolsSidebar
            imagingMode={imagingMode}
            spectralChannel={spectralChannel}
            reliefStrength={reliefStrength}
            activeTool={activeTool}
            nerveRingsEnabled={nerveRingsEnabled}
            activeAlertEnabled={activeAlertEnabled}
            lacunaeOverlayEnabled={lacunaeOverlayEnabled}
            overlayOpacityPct={overlayOpacityPct}
            zoomValue={zoomValue}
            contrastValue={contrastValue}
            pupilPulseConfig={pupilPulseConfig}
            pulseTuningOpen={pulseTuningOpen}
            sourceKind={irisSourceKind}
            customFileName={activeCustomFileName}
            onSelectImagingMode={handleSelectImagingMode}
            onSelectSpectralChannel={setSpectralChannel}
            onChangeReliefStrength={setReliefStrength}
            onToggleLoupe={() => handleToggleTool('loupe')}
            onToggleCaliper={() => handleToggleTool('caliper')}
            onToggleMarkTarget={() => handleToggleTool('target')}
            onToggleLacunae={handleToggleLacunae}
            onToggleNerveRings={handleToggleNerveRings}
            onToggleActiveAlert={handleToggleActiveAlert}
            onChangeOverlayOpacity={setOverlayOpacityPct}
            onChangeZoom={handleChangeZoom}
            onChangeContrast={setContrastValue}
            onChangePupilPulseConfig={handleChangePupilPulseConfig}
            onToggleAutoPulse={handleToggleAutoPulse}
            onTogglePulseTuning={() => setPulseTuningOpen((v) => !v)}
            onTriggerUploadIris={handleTriggerUploadIris}
            onTriggerInfraredImport={handleTriggerInfraredImport}
            onRestoreReference={handleRestoreReferenceIris}
            onOpenIntroVideo={() => {
              void handleOpenIntroVideo();
            }}
          />
        </div>

        {/* Center Main Stage: Stationary Circular Bilingual Iridology Chart + Independent Rotating Graduated Annulus */}
        <section
          aria-label="Interactive circular iris analysis stage"
          onDoubleClick={handleStageDoubleClick}
          className="relative order-1 flex flex-1 cursor-default flex-col items-center justify-center gap-2.5 lg:order-2 lg:min-h-0 lg:overflow-hidden"
        >
          {/* Floating Active Sector Callout Card (upper-right on desktop, neatly stacked below chart on mobile) */}
          <div
            data-testid="active-sector-callout"
            className="pointer-events-auto order-2 z-30 w-full max-w-[360px] rounded-lg border border-[#8AB0CC]/32 bg-[#142334]/94 px-3 py-2 shadow-[0_10px_28px_rgba(0,0,0,0.5)] backdrop-blur-md lg:absolute lg:top-1.5 lg:right-1.5 lg:order-none lg:w-auto lg:max-w-[232px]"
          >
            <p className="text-xs font-semibold text-[#F8FAFC]">
              Active Sector: {activeSector.zoneTitle}
            </p>
            <p className="mt-0.5 font-hud-mono text-[10.5px] text-[#94A3B8]">
              {activeSector.bracketTag}
              {chartLanguage !== 'en' && (
                <span className="font-fa ml-1.5 text-[#7DD3FC]">{activeSector.titleFa}</span>
              )}
            </p>
            <p className="mt-1 text-[11.5px] text-[#CBD5E1]">
              <span
                className={
                  activeSector.severity === 'normal'
                    ? 'font-medium text-[#34D399]'
                    : 'font-medium text-[#F59E0B]'
                }
              >
                {activeSector.severity === 'normal' ? 'Optimal Marker' : 'Mild Stress Marker'}
              </span>{' '}
              ·{' '}
              <span className="font-hud-mono text-[#E2EEF7]">
                {activeSector.integrityPct.toFixed(1)}% Normal
              </span>
            </p>
            {selectedSectorPhotometry && (
              <p className="mt-1 flex items-center gap-1.5 font-hud-mono text-[10px] text-[#7DD3FC]">
                <span
                  className="inline-block h-2.5 w-2.5 rounded-xs border border-white/30"
                  style={{ backgroundColor: selectedSectorPhotometry.meanHex }}
                />
                <span>
                  Lum {selectedSectorPhotometry.meanLuminancePct}% ·{' '}
                  {selectedSectorPhotometry.meanHex}
                </span>
              </p>
            )}
          </div>

          {irisErrorMessage && (
            <div className="absolute bottom-3 left-1/2 z-30 -translate-x-1/2 rounded-lg border border-[#EF4444]/45 bg-[#2A1216]/95 px-3 py-1.5 text-xs text-[#FECACA]">
              {irisErrorMessage}
            </div>
          )}

          {/* Real-Time Floating Shockwave Decay & Frequency Harmonics Fine-Tuning Popover */}
          <PupilPulseFineTunePopover
            open={pulseTuningOpen}
            config={pupilPulseConfig}
            onChangeConfig={handleChangePupilPulseConfig}
            onTriggerManualPulse={handleTriggerManualPulse}
            onClose={() => setPulseTuningOpen(false)}
          />

          {/* Square 1:1 Centered Stage Container */}
          <div
            style={{ containerType: 'size' }}
            className="order-1 flex aspect-square w-full max-w-[356px] items-center justify-center lg:aspect-auto lg:h-full lg:max-w-none lg:flex-1"
          >
            <div
              ref={stageRef}
              data-testid="optical-stage-square"
              data-iris-zoom={zoomValue.toFixed(1)}
              data-analysis-open={String(analysisReadoutOpen)}
              data-pulse-freq-hz={pupilPulseConfig.frequencyHz.toFixed(2)}
              data-pulse-speed={pupilPulseConfig.waveSpeed.toFixed(2)}
              data-pulse-decay={pupilPulseConfig.rippleDecay.toFixed(2)}
              data-pulse-harmonic-ratio={pupilPulseConfig.harmonicRatio.toFixed(2)}
              data-pulse-harmonic-depth={pupilPulseConfig.harmonicDepth.toFixed(2)}
              data-pulse-auto={String(pupilPulseConfig.autoPulseEnabled)}
              style={{
                width: 'min(95cqmin, 760px)',
                height: 'min(95cqmin, 760px)',
                maxWidth: '96%',
                maxHeight: '96%',
              }}
              className="relative aspect-square shrink-0 cursor-default"
            >
              {/* Dedicated WebGL Mount Rendering Live Stationary Iris Photograph + Shockwave & Particles */}
              <div
                ref={webglMountRef}
                className="absolute inset-0 h-full w-full overflow-hidden rounded-full"
              />

              {/* Synchronized SVG Chart + Independent Rotating Graduated Annulus + Pupil Analyze Action */}
              <div
                ref={overlayTransformRef}
                data-testid="iris-overlay-transform-layer"
                style={{ transform: 'none' }}
                className="pointer-events-none absolute inset-0 h-full w-full"
              >
                <IridologyStageOverlay
                  ref={svgOverlayRef}
                  coreActive={irisCoreActive}
                  irisHovered={irisPupilHovered}
                  analysisOpen={analysisReadoutOpen}
                  selectedSectorHour={selectedSectorHour}
                  overlayOpacityPct={overlayOpacityPct}
                  chartLanguage={chartLanguage}
                  imagingMode={imagingMode}
                  activeTool={activeTool}
                  nerveRingsEnabled={nerveRingsEnabled}
                  activeAlertEnabled={activeAlertEnabled}
                  lacunaeOverlayEnabled={lacunaeOverlayEnabled}
                  annotations={annotations}
                  selectedAnnotationId={selectedAnnotationId}
                  pendingCaliperP1={pendingCaliperP1}
                  onAnalyzeIrisClick={handleAnalyzePupilAction}
                  onIrisPupilHover={handleIrisPupilHover}
                  onIrisPupilPress={handleIrisPupilPress}
                  onIrisPupilRelease={handleIrisPupilRelease}
                  onBeginAnnulusDrag={() => {
                    unlockAudio();
                    outerRingStateRef.current = {
                      ...outerRingStateRef.current,
                      dragging: true,
                      settling: false,
                      velocityDeg: 0,
                      pendingImpulseDeg: 0,
                    };
                    engineRef.current?.beginOuterRingDrag();
                  }}
                  onDragAnnulusBy={(deltaDeg, dtSec) => {
                    const res = dragOuterRingByDeg(
                      outerRingStateRef.current,
                      deltaDeg,
                      dtSec,
                      DEFAULT_OUTER_RING_CONFIG,
                    );
                    outerRingStateRef.current = res.state;
                    svgOverlayRef.current?.setAnnulusAngle(
                      res.state.angleDeg + outerRingIdleDegRef.current,
                    );
                    engineRef.current?.dragOuterRingBy(deltaDeg, dtSec);
                  }}
                  onEndAnnulusDrag={() => {
                    outerRingStateRef.current = {
                      ...outerRingStateRef.current,
                      dragging: false,
                      idleTimeSec: 0,
                    };
                    engineRef.current?.endOuterRingDrag();
                  }}
                  onSelectSectorHour={(hour) => {
                    unlockAudio();
                    setSelectedSectorHour(hour);
                    audioRef.current?.playUiButton(`sector-${hour}`, 'activate');
                  }}
                  onSelectAnnotation={(id) => setSelectedAnnotationId(id)}
                  onIrisToolClick={handleIrisToolClick}
                  onIrisLacunaeDraw={handleIrisLacunaeDraw}
                  onIrisLoupeMove={(point, clientX, clientY) =>
                    setLoupeState({ point, clientX, clientY })
                  }
                />
              </div>

              {/* Centered Dismissible Compact Glass Color & Luminance Photometric Readout */}
              <IrisAnalysisReadout
                open={analysisReadoutOpen && activeTool === 'analyze' && !videoStageOpen}
                measurement={irisMeasurement}
                channelStats={irisChannelStats}
                sourceKind={irisSourceKind}
                customFileName={activeCustomFileName}
                onClose={handleCloseAnalysisReadout}
              />
            </div>
          </div>

          {/* Preserved Bundled 4:3 Intro MP4 Stage View (on-demand from sidebar Video control) */}
          {videoStageOpen && (
            <div
              data-testid="intro-video-stage"
              className="absolute inset-0 z-50 flex flex-col items-center justify-center bg-[#060C14]/96 p-4 backdrop-blur-md"
            >
              <div className="mb-3 flex w-full max-w-[720px] items-center justify-between">
                <span className="font-hud-mono text-xs text-[#94A3B8]">
                  Bundled Optical Intro (4:3)
                </span>
                <button
                  type="button"
                  data-testid="close-intro-video-btn"
                  onClick={handleCloseIntroVideo}
                  className="cursor-pointer rounded-md border border-[#8AB0CC]/35 bg-[#122234] px-3 py-1 text-xs font-medium text-[#E2EEF7] transition-colors hover:border-[#38BDF8] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8]"
                >
                  Return to Iris Stage
                </button>
              </div>
              {videoError ? (
                <div className="max-w-md rounded-xl border border-[#EF4444]/40 bg-[#1F1218] p-4 text-center text-xs text-[#FECACA]">
                  {videoError}
                </div>
              ) : videoBlobUrl ? (
                <div className="relative flex max-h-[75vh] w-full max-w-[720px] items-center justify-center">
                  <video
                    ref={videoElRef}
                    src={videoBlobUrl}
                    playsInline
                    controls
                    autoPlay
                    onLoadedMetadata={() => {
                      const v = videoElRef.current;
                      if (!v) return;
                      v.currentTime = 0;
                      const p = v.play();
                      if (p && typeof p.catch === 'function') {
                        p.catch(() => setVideoAutoplayBlocked(true));
                      }
                    }}
                    onPlay={() => setVideoAutoplayBlocked(false)}
                    onEnded={(e) => {
                      const v = e.currentTarget;
                      if (
                        shouldEnterWorkspaceOnEnded({
                          hasError: Boolean(videoError),
                          durationSec: v.duration,
                          mediaErrorPresent: Boolean(v.error),
                          hasValidBlobUrl: Boolean(videoBlobUrl),
                        })
                      ) {
                        handleCloseIntroVideo();
                      }
                    }}
                    onError={() =>
                      setVideoError('Video playback failed. Return to the iris stage to continue.')
                    }
                    className="aspect-[4/3] max-h-[72vh] w-full object-contain"
                  />
                  {videoAutoplayBlocked && (
                    <button
                      type="button"
                      onClick={() => {
                        videoElRef.current?.play().catch(() => {});
                      }}
                      className="absolute cursor-pointer rounded-full border border-[#7DD3FC]/70 bg-[#0B1B2D]/90 px-5 py-2.5 text-sm font-semibold text-white shadow-lg hover:bg-[#13304D]"
                    >
                      Play Video
                    </button>
                  )}
                </div>
              ) : (
                <div className="font-hud-mono text-xs text-[#7DD3FC]">Loading MP4…</div>
              )}
            </div>
          )}
        </section>

        {/* Right Glass Panel: CLINICAL FINDINGS & ANALYTICS */}
        <div className="order-3 flex lg:overflow-y-auto">
          <ClinicalFindingsSidebar
            patient={activePatient}
            pupilTonus={pupilTonus}
            selectedSectorHour={selectedSectorHour}
            stressBars={stressBars}
            annotations={annotations}
            selectedAnnotationId={selectedAnnotationId}
            onSelectSectorHour={(hour) => {
              unlockAudio();
              setSelectedSectorHour(hour);
              audioRef.current?.playUiButton(`finding-${hour}`, 'activate');
            }}
            onSelectRayidProfile={() => handleSelectImagingMode('rayid')}
            onSelectAnnotation={(id) => setSelectedAnnotationId(id)}
            onToggleFlagAnnotation={(id) =>
              setAnnotations((prev) => toggleAnnotationFlag(prev, id))
            }
            onDeleteAnnotation={(id) => {
              setAnnotations((prev) => prev.filter((item) => item.id !== id));
              setSelectedAnnotationId((prev) => (prev === id ? null : prev));
            }}
            onDownloadPdfReport={handleDownloadHtmlReport}
            onShareWithPatient={() => setShareModalOpen(true)}
          />
        </div>
      </main>

      {/* Secondary Suite Views */}
      {activeSection === 'dashboard' && (
        <DashboardView
          patients={patients}
          activePatient={activePatient}
          pupilTonus={pupilTonus}
          activeSector={activeSector}
          measurement={irisMeasurement}
          stressBars={stressBars}
          annotationsCount={annotations.length}
          onSelectPatientAndAnalyze={(id) => {
            handleSelectPatient(id);
            setActiveSection('interactive-analysis');
          }}
          onNavigate={setActiveSection}
        />
      )}

      {activeSection === 'patient-records' && (
        <PatientRecordsView
          patients={patients}
          activePatientId={activePatient.id}
          onSelectPatient={handleSelectPatient}
          onOpenInAnalysis={(id) => {
            handleSelectPatient(id);
            setActiveSection('interactive-analysis');
          }}
          onAddPatient={(rec) => {
            setPatients((prev) => [rec, ...prev]);
            setActivePatientId(rec.id);
            setSelectedSectorHour(rec.defaultActiveHour);
          }}
        />
      )}

      {activeSection === 'imaging-tools' && (
        <ImagingToolsView
          sourceKind={irisSourceKind}
          customFileName={activeCustomFileName}
          framing={irisFraming}
          imagingMode={imagingMode}
          spectralChannel={spectralChannel}
          reliefStrength={reliefStrength}
          reliefAzimuthDeg={reliefAzimuthDeg}
          measurement={irisMeasurement}
          channelStats={irisChannelStats}
          onTriggerUploadIris={handleTriggerUploadIris}
          onTriggerInfraredImport={handleTriggerInfraredImport}
          onRestoreReference={handleRestoreReferenceIris}
          onChangeFraming={handleChangeFraming}
          onResetFraming={() => setIrisFraming({ ...DEFAULT_CUSTOM_IRIS_FRAMING })}
          onSelectImagingMode={handleSelectImagingMode}
          onSelectSpectralChannel={setSpectralChannel}
          onChangeReliefStrength={setReliefStrength}
          onChangeReliefAzimuth={setReliefAzimuthDeg}
          onReturnToAnalysis={() => setActiveSection('interactive-analysis')}
        />
      )}

      {activeSection === 'report-generator' && (
        <ReportGeneratorView
          patient={activePatient}
          pupilTonus={pupilTonus}
          activeSector={activeSector}
          activeSectorPhotometry={selectedSectorPhotometry}
          measurement={irisMeasurement}
          stressBars={stressBars}
          annotations={annotations}
          clinicianName={clinicianName}
          onUpdateClinicianNotes={handleUpdateClinicianNotes}
          onPrintPdf={handlePrintPdfReport}
          onDownloadHtmlReport={handleDownloadHtmlReport}
          onDownloadJsonExport={handleDownloadJsonExport}
          onOpenShareModal={() => setShareModalOpen(true)}
        />
      )}

      {activeSection === 'settings' && (
        <SettingsView
          chartLanguage={chartLanguage}
          clinicianName={clinicianName}
          soundMuted={audioSettings.muted}
          masterVolume={audioSettings.masterVolume}
          showBlueprintGrid={showBlueprintGrid}
          pupilPulseConfig={pupilPulseConfig}
          onChangeChartLanguage={setChartLanguage}
          onChangeClinicianName={setClinicianName}
          onToggleSoundMuted={() =>
            setAudioSettings((prev) => ({
              ...prev,
              muted: !prev.muted,
              soundEnabled: prev.muted,
            }))
          }
          onChangeMasterVolume={(vol) =>
            setAudioSettings((prev) => ({
              ...prev,
              masterVolume: vol,
              muted: vol <= 0.001,
              soundEnabled: vol > 0.001,
            }))
          }
          onToggleBlueprintGrid={() => setShowBlueprintGrid((v) => !v)}
          onChangePupilPulseConfig={handleChangePupilPulseConfig}
          onToggleAutoPulse={handleToggleAutoPulse}
          onTriggerManualPulse={handleTriggerManualPulse}
          onResetDefaults={handleResetWorkspaceDefaults}
        />
      )}

      {/* Real 4.0x Optical Magnification Loupe Overlay */}
      <IrisLoupeOverlay
        visible={
          activeSection === 'interactive-analysis' &&
          activeTool === 'loupe' &&
          Boolean(loupeState.point)
        }
        clientX={loupeState.clientX}
        clientY={loupeState.clientY}
        irisPoint={loupeState.point}
        centralIrisCanvas={centralIrisCanvas}
        viewMode={webglViewMode}
        spectralChannel={spectralChannel}
      />

      {/* Share with Patient Modal */}
      <SharePatientModal
        open={shareModalOpen}
        patient={activePatient}
        pupilTonus={pupilTonus}
        activeSector={activeSector}
        onClose={() => setShareModalOpen(false)}
        onDownloadReport={handleDownloadHtmlReport}
      />
    </div>
  );
}
