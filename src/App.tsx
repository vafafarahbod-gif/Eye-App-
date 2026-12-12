import { useCallback, useEffect, useRef, useState } from 'react';
import { HiddenControlDock } from './components/HiddenControlDock';
import { InstrumentInspector } from './components/InstrumentInspector';
import { PrecisionSvgHandle, PrecisionSvgLayer } from './components/PrecisionSvgLayer';
import { WaveformCanvasHandle, WaveformCanvasLayer } from './components/WaveformCanvasLayer';
import { HudAudioEngine, UiButtonPhase } from './simulation/audio';
import {
  evaluateMetric,
  INSTRUMENTS,
  InstrumentSpec,
  REFERENCE_IMAGE_URL,
  RingSpec,
} from './simulation/instruments';
import {
  CameraTargetState,
  clampCameraState,
  DEFAULT_HUD_SETTINGS,
  hitTestRing,
  HudSettings,
  isOnOuterMeasurementRing,
  loadPersistedSettings,
  savePersistedSettings,
  shortestAngleDelta,
  zoomAroundPoint,
} from './simulation/kinematics';
import { normalizeWheelSteps } from './simulation/outerRingPhysics';
import { EngineFrameSnapshot, OpticalCoreEngine } from './webgl/OpticalCoreEngine';

type DragMode =
  | { type: 'none' }
  | { type: 'pan'; startX: number; startY: number; startPanX: number; startPanY: number }
  | { type: 'ring'; ringId: RingSpec['id']; lastAngle: number; lastTime: number; accumTick: number }
  | { type: 'outer-ring'; lastAngleRad: number; lastTime: number };

export default function App() {
  const mainRef = useRef<HTMLElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const webglMountRef = useRef<HTMLDivElement | null>(null);
  const overlayTransformRef = useRef<HTMLDivElement | null>(null);
  const waveformRef = useRef<WaveformCanvasHandle | null>(null);
  const svgRef = useRef<PrecisionSvgHandle | null>(null);
  const engineRef = useRef<OpticalCoreEngine | null>(null);
  const audioRef = useRef<HudAudioEngine | null>(null);

  const [settings, setSettings] = useState<HudSettings>(() => loadPersistedSettings());
  const [paused, setPaused] = useState(false);
  const [controlsOpen, setControlsOpen] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [coreActive, setCoreActive] = useState(false);
  const [selectedInstrument, setSelectedInstrument] = useState<InstrumentSpec | null>(null);
  const [hoveredInstrumentId, setHoveredInstrumentId] = useState<string | null>(null);
  const [hoveredRingId, setHoveredRingId] = useState<RingSpec['id'] | 'outer' | null>(null);
  const [textureReady, setTextureReady] = useState(false);
  const [zoomIndicator, setZoomIndicator] = useState(1);
  const [outerRingDegDisplay, setOuterRingDegDisplay] = useState(0);

  // Mutable refs accessed inside 60Hz loop without triggering React re-renders
  const settingsRef = useRef(settings);
  settingsRef.current = settings;
  const simTimeRef = useRef(0);
  const outerRingVelocityRef = useRef(0);
  const cameraTargetRef = useRef<CameraTargetState>({ zoom: 1, panX: 0, panY: 0 });
  const cameraCurrentRef = useRef<CameraTargetState>({ zoom: 1, panX: 0, panY: 0 });
  const dragRef = useRef<DragMode>({ type: 'none' });
  const activePointersRef = useRef<Map<number, { x: number; y: number }>>(new Map());
  const pinchStartDistRef = useRef<number | null>(null);
  const pinchStartZoomRef = useRef<number>(1);
  const orbitBoostAnglesRef = useRef<Record<string, number>>({});
  const orbitBoostVelRef = useRef<Record<string, number>>({});
  const lastAudioContinuousMsRef = useRef(0);
  const lastOuterDegUiMsRef = useRef(0);
  const lastOuterDegUiValRef = useRef(0);
  const selectedInstrumentRef = useRef<InstrumentSpec | null>(null);
  selectedInstrumentRef.current = selectedInstrument;

  // Initialize procedural spatial Web Audio engine (unlocked only after first user gesture)
  useEffect(() => {
    const audio = new HudAudioEngine();
    audio.applySettings(settingsRef.current);
    audioRef.current = audio;
    return () => {
      audio.dispose();
      audioRef.current = null;
    };
  }, []);

  const unlockAudio = useCallback(() => {
    audioRef.current?.unlock();
  }, []);

  // Mount WebGL engine once
  useEffect(() => {
    const mount = webglMountRef.current;
    if (!mount) return;

    let lastOverlayTick = performance.now();

    const engine = new OpticalCoreEngine(mount, settingsRef.current, {
      onTextureReady: () => setTextureReady(true),
      onOuterRingTicks: (ticks, settledJustNow, angleDeg) => {
        for (const tick of ticks) {
          audioRef.current?.playOuterRingTick(tick);
        }
        if (settledJustNow) {
          audioRef.current?.playOuterRingSettle(angleDeg);
        }
      },
      onFrame: (snapshot: EngineFrameSnapshot) => {
        simTimeRef.current = snapshot.simTime;
        outerRingVelocityRef.current = snapshot.outerRingVelocityDeg;
        cameraCurrentRef.current.zoom = snapshot.zoom;
        cameraCurrentRef.current.panX = snapshot.panX;
        cameraCurrentRef.current.panY = snapshot.panY;

        const now = performance.now();
        const dt = Math.min((now - lastOverlayTick) / 1000, 0.1);
        lastOverlayTick = now;

        // Advance interactive miniature orbit spin impulses
        for (const key of Object.keys(orbitBoostVelRef.current)) {
          const vel = orbitBoostVelRef.current[key] ?? 0;
          if (Math.abs(vel) > 0.1) {
            orbitBoostAnglesRef.current[key] = (orbitBoostAnglesRef.current[key] ?? 0) + vel * dt;
            orbitBoostVelRef.current[key] = vel * Math.exp(-2.4 * dt);
          } else {
            orbitBoostVelRef.current[key] = 0;
          }
        }

        // Sync CSS transform of SVG & 2D Canvas layers to match WebGL camera & 3D parallax
        if (overlayTransformRef.current) {
          const rotY = (snapshot.parallaxX * 3.72).toFixed(3);
          const rotX = (-snapshot.parallaxY * 3.72).toFixed(3);
          const tx = (snapshot.panX * 100).toFixed(4);
          const ty = (snapshot.panY * 100).toFixed(4);
          const sc = snapshot.zoom.toFixed(5);
          overlayTransformRef.current.style.transform =
            `perspective(1400px) scale(${sc}) translate(${tx}%, ${ty}%) rotateY(${rotY}deg) rotateX(${rotX}deg)`;
        }

        waveformRef.current?.renderFrame(snapshot, settingsRef.current.energyIntensity, {
          bloomIntensity: settingsRef.current.bloomIntensity,
          waterfallGlowBoost: settingsRef.current.waterfallGlowBoost,
          waterfallPersistence: settingsRef.current.waterfallPersistence,
          waterfallScanlineWake: settingsRef.current.waterfallScanlineWake,
          waterfallBurnInEnabled: settingsRef.current.waterfallBurnInEnabled,
          waterfallBurnInDecay: settingsRef.current.waterfallBurnInDecay,
          waterfallCustomScanlineRgb: settingsRef.current.waterfallScanlineRgbEnabled
            ? {
                r: settingsRef.current.waterfallScanlineR,
                g: settingsRef.current.waterfallScanlineG,
                b: settingsRef.current.waterfallScanlineB,
              }
            : null,
          waterfallBloomTintPreset: settingsRef.current.waterfallBloomTintPreset,
          waterfallBloomTintMix: settingsRef.current.waterfallBloomTintMix,
          waterfallWaveformProfile: settingsRef.current.waterfallWaveformProfile,
        });
        svgRef.current?.updateFrame(snapshot, orbitBoostAnglesRef.current);

        // Update continuous spatial ambience & servo/friction modulation (~20 Hz)
        if (now - lastAudioContinuousMsRef.current >= 48) {
          lastAudioContinuousMsRef.current = now;
          const drag = dragRef.current;
          const innerDragId = drag.type === 'ring' ? drag.ringId : null;
          const innerDragVel = innerDragId ? snapshot.ringVelocities[innerDragId] : 0;
          audioRef.current?.updateContinuousAudio({
            coreActiveBlend: snapshot.coreActiveBlend,
            coreHoverBlend: snapshot.coreHoverBlend,
            energyIntensity: settingsRef.current.energyIntensity,
            particleVelocity: settingsRef.current.animationSpeed * (1 + snapshot.coreActiveBlend * 0.5),
            outerRingVelocityDeg: snapshot.outerRingVelocityDeg,
            outerRingAngleDeg: snapshot.outerRingAngleDeg,
            innerRingDragId: innerDragId,
            innerRingVelocityRad: innerDragVel,
            instrumentActivity: selectedInstrumentRef.current ? 1 : 0,
          });
        }

        // Throttled outer ring angle attribute & UI readout update (~12 Hz, only on change)
        if (
          now - lastOuterDegUiMsRef.current >= 85 &&
          Math.abs(snapshot.outerRingNormalizedDeg - lastOuterDegUiValRef.current) >= 0.05
        ) {
          lastOuterDegUiMsRef.current = now;
          lastOuterDegUiValRef.current = snapshot.outerRingNormalizedDeg;
          setOuterRingDegDisplay(Number(snapshot.outerRingNormalizedDeg.toFixed(1)));
        }
      },
    });

    engineRef.current = engine;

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

  // Persist & apply settings to WebGL engine and Audio engine
  useEffect(() => {
    savePersistedSettings(settings);
    engineRef.current?.updateSettings(settings);
    audioRef.current?.applySettings(settings);
  }, [settings]);

  useEffect(() => {
    engineRef.current?.setPaused(paused);
  }, [paused]);

  // Track fullscreen status
  useEffect(() => {
    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  const handleChangeSettings = useCallback(
    (patch: Partial<HudSettings>) => {
      unlockAudio();
      setSettings((prev) => {
        const next = { ...prev, ...patch };
        if (patch.muted !== undefined) {
          next.soundEnabled = !patch.muted;
        } else if (patch.soundEnabled !== undefined) {
          next.muted = !patch.soundEnabled;
        }
        return next;
      });
    },
    [unlockAudio],
  );

  const handleToggleMute = useCallback(() => {
    unlockAudio();
    setSettings((prev) => {
      const nextMuted = !prev.muted;
      if (!nextMuted) {
        // Queue activation chime right after unmuting
        window.setTimeout(() => audioRef.current?.playUiButton('btn-mute', 'activate'), 25);
      }
      return { ...prev, muted: nextMuted, soundEnabled: !nextMuted };
    });
  }, [unlockAudio]);

  const handleRestoreDefaults = useCallback(() => {
    unlockAudio();
    setSettings({ ...DEFAULT_HUD_SETTINGS });
  }, [unlockAudio]);

  const handleToggleFullscreen = useCallback(() => {
    unlockAudio();
    if (!document.fullscreenElement) {
      void document.documentElement.requestFullscreen?.().catch(() => {});
    } else {
      void document.exitFullscreen?.().catch(() => {});
    }
  }, [unlockAudio]);

  const handleResetAll = useCallback(() => {
    unlockAudio();
    cameraTargetRef.current = { zoom: 1, panX: 0, panY: 0 };
    setZoomIndicator(1);
    setOuterRingDegDisplay(0);
    lastOuterDegUiValRef.current = 0;
    setCoreActive(false);
    setSelectedInstrument(null);
    engineRef.current?.resetAll();
    audioRef.current?.playUiButton('reset-all', 'activate');
  }, [unlockAudio]);

  const handleResetCameraOnly = useCallback(
    (e: React.MouseEvent<HTMLElement>) => {
      const targetEl = e.target as HTMLElement | null;
      if (targetEl?.closest('button, aside, section, input')) return;
      unlockAudio();
      cameraTargetRef.current = { zoom: 1, panX: 0, panY: 0 };
      setZoomIndicator(1);
      engineRef.current?.setCameraTarget(cameraTargetRef.current);
      audioRef.current?.playUiButton('camera-reset', 'release');
    },
    [unlockAudio],
  );

  const handleCorePulseToggle = useCallback(() => {
    unlockAudio();
    const nextActive = engineRef.current?.triggerCorePulse(true) ?? !coreActive;
    setCoreActive(nextActive);
    audioRef.current?.playCoreToggle(nextActive);
  }, [coreActive, unlockAudio]);

  const handleCorePingOnly = useCallback(() => {
    unlockAudio();
    engineRef.current?.triggerCorePulse(false);
    audioRef.current?.playCorePing();
  }, [unlockAudio]);

  const handleSpinOrbit = useCallback(
    (id: string) => {
      unlockAudio();
      orbitBoostVelRef.current[id] = (orbitBoostVelRef.current[id] ?? 0) + 260;
      const inst = INSTRUMENTS.find((i) => i.id === id);
      audioRef.current?.playOrbitImpulse(inst?.x ?? 750);
    },
    [unlockAudio],
  );

  const handleSelectInstrument = useCallback(
    (inst: InstrumentSpec) => {
      unlockAudio();
      if (inst.id === 'central-core') {
        handleCorePulseToggle();
        setSelectedInstrument((prev) => (prev?.id === 'central-core' ? prev : inst));
        return;
      }
      const isAlreadySelected = selectedInstrument?.id === inst.id;
      if (inst.category === 'orbital') {
        orbitBoostVelRef.current[inst.id] = (orbitBoostVelRef.current[inst.id] ?? 0) + 180;
      }
      audioRef.current?.playInstrumentActivate(inst, isAlreadySelected);
      setSelectedInstrument(isAlreadySelected ? null : inst);
    },
    [handleCorePulseToggle, selectedInstrument?.id, unlockAudio],
  );

  const handleHoverInstrument = useCallback((inst: InstrumentSpec | null) => {
    setHoveredInstrumentId(inst?.id ?? null);
    engineRef.current?.setCoreHovered(inst?.id === 'central-core');
    if (inst) {
      const m = inst.metrics[0];
      const mod = m
        ? (evaluateMetric(m, simTimeRef.current) - (m.base - m.amplitude)) /
          Math.max(1e-4, m.amplitude * 2)
        : 0.5;
      audioRef.current?.playInstrumentHover(inst, mod);
    }
  }, []);

  const handlePressInstrument = useCallback(
    (inst: InstrumentSpec) => {
      unlockAudio();
      if (inst.id !== 'central-core') {
        audioRef.current?.playUiButton(`inst-${inst.id}`, 'press', (inst.x - 500) / 600);
      }
    },
    [unlockAudio],
  );

  const handleReleaseInstrument = useCallback((inst: InstrumentSpec) => {
    if (inst.id !== 'central-core') {
      audioRef.current?.playUiButton(`inst-${inst.id}`, 'release', (inst.x - 500) / 600);
    }
  }, []);

  const handleTrackOrGraphPointerMove = useCallback(
    (inst: InstrumentSpec, localX: number, localY: number) => {
      if (inst.category === 'track') {
        audioRef.current?.playLeftTrackSweep(1 - localY);
      } else if (inst.category === 'waveform') {
        const val = 0.5 + 0.45 * Math.sin(localX * 8 + simTimeRef.current * 2.1);
        audioRef.current?.playGraphDataPoint(localX, val);
      }
    },
    [],
  );

  const handleUiButtonSound = useCallback(
    (id: string, phase: UiButtonPhase) => {
      if (phase !== 'hover') unlockAudio();
      audioRef.current?.playUiButton(id, phase);
    },
    [unlockAudio],
  );

  const handleGraphHoverSound = useCallback((xNorm: number, valNorm: number) => {
    audioRef.current?.playGraphDataPoint(xNorm, valNorm);
  }, []);

  // Global keyboard shortcuts: Space, F, R, M, H, Escape
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) {
        if (e.key === 'Escape') {
          setControlsOpen(false);
        }
        return;
      }

      if (e.code === 'Space') {
        e.preventDefault();
        unlockAudio();
        setPaused((p) => {
          audioRef.current?.playUiButton('key-space', p ? 'activate' : 'deactivate');
          return !p;
        });
      } else if (e.key === 'h' || e.key === 'H') {
        e.preventDefault();
        unlockAudio();
        setControlsOpen((o) => {
          audioRef.current?.playUiButton('key-h', o ? 'deactivate' : 'activate');
          return !o;
        });
      } else if (e.key === 'm' || e.key === 'M') {
        e.preventDefault();
        handleToggleMute();
      } else if (e.key === 'r' || e.key === 'R') {
        e.preventDefault();
        handleResetAll();
      } else if (e.key === 'f' || e.key === 'F') {
        e.preventDefault();
        handleToggleFullscreen();
      } else if (e.key === 'Escape') {
        if (selectedInstrument) {
          audioRef.current?.playUiButton('key-esc', 'deactivate');
          setSelectedInstrument(null);
        } else if (controlsOpen) {
          audioRef.current?.playUiButton('key-esc', 'deactivate');
          setControlsOpen(false);
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    controlsOpen,
    handleResetAll,
    handleToggleFullscreen,
    handleToggleMute,
    selectedInstrument,
    unlockAudio,
  ]);

  // Convert client pointer to HUD-space normalized coordinates [-0.5..0.5]
  const clientToHudLocal = useCallback((clientX: number, clientY: number) => {
    const stage = stageRef.current;
    if (!stage) return { hx: 0, hy: 0, sx: 0, sy: 0, size: 1 };
    const rect = stage.getBoundingClientRect();
    const size = Math.max(1, rect.width);
    const sx = (clientX - rect.left) / size - 0.5;
    const sy = (clientY - rect.top) / size - 0.5;
    const cam = cameraCurrentRef.current;
    const hx = sx / cam.zoom - cam.panX;
    const hy = sy / cam.zoom - cam.panY;
    return { hx, hy, sx, sy, size };
  }, []);

  // Non-passive native wheel handler:
  // - Default scroll rotates the outermost graduated measurement ring (1° per step default)
  // - Ctrl + scroll (or Meta + scroll) zooms in/out smoothly toward cursor
  useEffect(() => {
    const el = mainRef.current;
    if (!el) return;
    const onNativeWheel = (e: WheelEvent) => {
      e.preventDefault();
      unlockAudio();

      if (e.ctrlKey || e.metaKey) {
        const { sx, sy } = clientToHudLocal(e.clientX, e.clientY);
        const factor = e.deltaY < 0 ? 1.12 : 1 / 1.12;
        const next = zoomAroundPoint(cameraTargetRef.current, factor, sx, sy);
        cameraTargetRef.current = next;
        setZoomIndicator(Number(next.zoom.toFixed(2)));
        engineRef.current?.setCameraTarget(next);
        return;
      }

      const steps = normalizeWheelSteps(e.deltaY, e.deltaMode);
      if (steps !== 0) {
        engineRef.current?.scrollOuterRing(steps);
      }
    };
    el.addEventListener('wheel', onNativeWheel, { passive: false });
    return () => el.removeEventListener('wheel', onNativeWheel);
  }, [clientToHudLocal, unlockAudio]);

  // Pointer down: middle-mouse pan, outer-ring drag (mobile/desktop), inner-ring drag, or pinch-zoom
  const handlePointerDown = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      unlockAudio();
      activePointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

      // Two-finger pinch gesture on mobile
      if (activePointersRef.current.size === 2) {
        const pts = Array.from(activePointersRef.current.values());
        pinchStartDistRef.current = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
        pinchStartZoomRef.current = cameraTargetRef.current.zoom;
        dragRef.current = { type: 'none' };
        return;
      }

      // Ignore clicks inside settings dock or inspector card
      const targetEl = e.target as HTMLElement | null;
      if (targetEl?.closest('section[data-testid="advanced-controls"], aside[data-testid="instrument-inspector"]')) {
        return;
      }

      // Middle mouse button drag always pans the interface
      if (e.button === 1) {
        e.preventDefault();
        dragRef.current = {
          type: 'pan',
          startX: e.clientX,
          startY: e.clientY,
          startPanX: cameraTargetRef.current.panX,
          startPanY: cameraTargetRef.current.panY,
        };
        (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
        return;
      }

      // If clicking a native instrument hit button, let button handle click
      if (targetEl?.closest('button[data-instrument-id]')) {
        return;
      }

      const { hx, hy } = clientToHudLocal(e.clientX, e.clientY);
      const radius = Math.hypot(hx, hy);

      // Direct drag on outermost graduated measurement ring (mobile + desktop)
      if (isOnOuterMeasurementRing(radius)) {
        const angleRad = Math.atan2(hy, hx); // screen-space clockwise angle
        dragRef.current = {
          type: 'outer-ring',
          lastAngleRad: angleRad,
          lastTime: performance.now(),
        };
        engineRef.current?.beginOuterRingDrag();
        setHoveredRingId('outer');
        (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
        return;
      }

      const ring = hitTestRing(radius);
      if (ring) {
        const angle = Math.atan2(-hy, hx);
        dragRef.current = {
          type: 'ring',
          ringId: ring.id,
          lastAngle: angle,
          lastTime: performance.now(),
          accumTick: 0,
        };
        engineRef.current?.beginRingDrag(ring.id);
        setHoveredRingId(ring.id);
        (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
      } else if (cameraTargetRef.current.zoom > 1.02) {
        dragRef.current = {
          type: 'pan',
          startX: e.clientX,
          startY: e.clientY,
          startPanX: cameraTargetRef.current.panX,
          startPanY: cameraTargetRef.current.panY,
        };
        (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
      }
    },
    [clientToHudLocal, unlockAudio],
  );

  const handlePointerMove = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if (activePointersRef.current.has(e.pointerId)) {
        activePointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
      }

      // Two-finger pinch-to-zoom
      if (activePointersRef.current.size === 2 && pinchStartDistRef.current) {
        const pts = Array.from(activePointersRef.current.values());
        const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
        const ratio = dist / Math.max(10, pinchStartDistRef.current);
        const next = clampCameraState({
          zoom: pinchStartZoomRef.current * ratio,
          panX: cameraTargetRef.current.panX,
          panY: cameraTargetRef.current.panY,
        });
        cameraTargetRef.current = next;
        setZoomIndicator(Number(next.zoom.toFixed(2)));
        engineRef.current?.setCameraTarget(next);
        return;
      }

      // Cursor parallax across viewport
      const vx = (e.clientX / Math.max(1, window.innerWidth) - 0.5) * 2;
      const vy = (e.clientY / Math.max(1, window.innerHeight) - 0.5) * 2;
      engineRef.current?.setPointerNormalized(vx, vy);

      const drag = dragRef.current;
      if (drag.type === 'outer-ring') {
        const { hx, hy } = clientToHudLocal(e.clientX, e.clientY);
        const now = performance.now();
        const nextAngleRad = Math.atan2(hy, hx);
        const deltaRad = shortestAngleDelta(drag.lastAngleRad, nextAngleRad);
        const deltaDeg = (deltaRad * 180) / Math.PI;
        const dtSec = (now - drag.lastTime) / 1000;
        engineRef.current?.dragOuterRingBy(deltaDeg, dtSec);
        drag.lastAngleRad = nextAngleRad;
        drag.lastTime = now;
        return;
      }

      if (drag.type === 'ring') {
        const { hx, hy } = clientToHudLocal(e.clientX, e.clientY);
        const now = performance.now();
        const nextAngle = Math.atan2(-hy, hx);
        const delta = shortestAngleDelta(drag.lastAngle, nextAngle);
        const dtSec = (now - drag.lastTime) / 1000;
        engineRef.current?.dragRingBy(drag.ringId, delta, dtSec);
        drag.lastAngle = nextAngle;
        drag.lastTime = now;
        drag.accumTick += Math.abs(delta);
        if (drag.accumTick > 0.11) {
          drag.accumTick = 0;
          audioRef.current?.playInnerRingTick(drag.ringId, delta / Math.max(0.01, dtSec), nextAngle);
        }
        return;
      }

      if (drag.type === 'pan') {
        const stage = stageRef.current;
        const size = Math.max(1, stage?.clientWidth ?? 800);
        const zoom = cameraTargetRef.current.zoom;
        const dx = (e.clientX - drag.startX) / (size * zoom);
        const dy = (e.clientY - drag.startY) / (size * zoom);
        const next = clampCameraState({
          zoom,
          panX: drag.startPanX + dx,
          panY: drag.startPanY + dy,
        });
        cameraTargetRef.current = next;
        engineRef.current?.setCameraTarget(next);
        return;
      }

      // Passive hover detection for outer measurement ring and inner concentric rings
      const { hx, hy } = clientToHudLocal(e.clientX, e.clientY);
      const radius = Math.hypot(hx, hy);
      if (isOnOuterMeasurementRing(radius)) {
        engineRef.current?.setOuterRingHovered(true);
        engineRef.current?.setHoveredRing(null);
        setHoveredRingId((prev) => (prev === 'outer' ? prev : 'outer'));
      } else {
        engineRef.current?.setOuterRingHovered(false);
        const ring = hitTestRing(radius);
        const nextRingId = ring?.id ?? null;
        engineRef.current?.setHoveredRing(nextRingId);
        setHoveredRingId((prev) => (prev === nextRingId ? prev : nextRingId));
      }
    },
    [clientToHudLocal],
  );

  const handlePointerUp = useCallback((e: React.PointerEvent<HTMLDivElement>) => {
    activePointersRef.current.delete(e.pointerId);
    if (activePointersRef.current.size < 2) {
      pinchStartDistRef.current = null;
    }

    const drag = dragRef.current;
    if (drag.type === 'ring') {
      engineRef.current?.endRingDrag(drag.ringId);
      audioRef.current?.playInnerRingLock(drag.ringId);
    } else if (drag.type === 'outer-ring') {
      engineRef.current?.endOuterRingDrag();
    }
    dragRef.current = { type: 'none' };
  }, []);

  const handlePointerLeave = useCallback(() => {
    engineRef.current?.setPointerNormalized(0, 0);
    engineRef.current?.setHoveredRing(null);
    engineRef.current?.setOuterRingHovered(false);
    setHoveredRingId(null);
  }, []);

  const cursorClass = hoveredInstrumentId
    ? 'cursor-pointer'
    : hoveredRingId
      ? 'cursor-grab active:cursor-grabbing'
      : zoomIndicator > 1.02
        ? 'cursor-move'
        : 'cursor-default';

  return (
    <main
      ref={mainRef}
      data-testid="optical-hud-root"
      data-paused={String(paused)}
      data-core-active={String(coreActive)}
      data-quantum-state={settings.quantumSuperposition ? 'superposition' : 'classical'}
      data-controls-open={String(controlsOpen)}
      data-muted={String(settings.muted)}
      data-zoom={zoomIndicator.toFixed(2)}
      data-outer-ring-deg={outerRingDegDisplay.toFixed(1)}
      data-selected-instrument={selectedInstrument?.id ?? ''}
      data-active-ring={hoveredRingId ?? ''}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      onPointerLeave={handlePointerLeave}
      onDoubleClick={handleResetCameraOnly}
      className={`relative flex h-screen w-screen items-center justify-center overflow-hidden bg-[radial-gradient(circle_at_50%_50%,#0C1A26_0%,#070D13_54%,#060B10_100%)] ${cursorClass}`}
    >
      {/* Square 1:1 Centered Circular Scientific Interface Stage (~97-98% viewport presence) */}
      <div
        ref={stageRef}
        style={{
          width: 'min(98.5vw, 98.5vh)',
          height: 'min(98.5vw, 98.5vh)',
        }}
        className="relative aspect-square shrink-0"
      >
        {/* Immediate Fallback Blueprint Reference Image until WebGL texture settles */}
        {!textureReady && (
          <img
            src={REFERENCE_IMAGE_URL}
            alt="Aethel Optical Core blueprint"
            className="pointer-events-none absolute inset-0 h-full w-full object-contain opacity-95"
          />
        )}

        {/* Dedicated Isolated WebGL Mount Container (Layers 01, 02, 03-OuterScale, 05, 06, 07, 08, 09, 10) */}
        <div ref={webglMountRef} className="absolute inset-0 h-full w-full" />

        {/* Synchronized Overlay Stack (Live Spectral Waterfall + Waveforms + Precision SVG Orbits & Hit Targets) */}
        <div
          ref={overlayTransformRef}
          style={{ willChange: 'transform' }}
          className="pointer-events-none absolute inset-0 h-full w-full"
        >
          <WaveformCanvasLayer ref={waveformRef} />
          <PrecisionSvgLayer
            ref={svgRef}
            selectedId={selectedInstrument?.id ?? null}
            hoveredId={hoveredInstrumentId}
            coreActive={coreActive}
            onSelectInstrument={handleSelectInstrument}
            onHoverInstrument={handleHoverInstrument}
            onPressInstrument={handlePressInstrument}
            onReleaseInstrument={handleReleaseInstrument}
            onTrackOrGraphPointerMove={handleTrackOrGraphPointerMove}
          />
        </div>
      </div>

      {/* Contextual Instrument Inspector (Visible ONLY after clicking an instrument) */}
      <InstrumentInspector
        instrument={selectedInstrument}
        coreActive={coreActive}
        bloomIntensity={settings.bloomIntensity}
        energyIntensity={settings.energyIntensity}
        waterfallGlowBoost={settings.waterfallGlowBoost}
        waterfallPersistence={settings.waterfallPersistence}
        waterfallScanlineWake={settings.waterfallScanlineWake}
        waterfallBurnInEnabled={settings.waterfallBurnInEnabled}
        waterfallBurnInDecay={settings.waterfallBurnInDecay}
        waterfallCustomScanlineRgb={
          settings.waterfallScanlineRgbEnabled
            ? {
                r: settings.waterfallScanlineR,
                g: settings.waterfallScanlineG,
                b: settings.waterfallScanlineB,
              }
            : null
        }
        waterfallBloomTintPreset={settings.waterfallBloomTintPreset}
        waterfallBloomTintMix={settings.waterfallBloomTintMix}
        waterfallWaveformProfile={settings.waterfallWaveformProfile}
        simTimeRef={simTimeRef}
        outerRingVelocityRef={outerRingVelocityRef}
        onClose={() => setSelectedInstrument(null)}
        onPulseCore={
          selectedInstrument?.id === 'central-core' ? handleCorePulseToggle : handleCorePingOnly
        }
        onSpinOrbit={handleSpinOrbit}
        onSelectWaveformProfile={(profile) =>
          handleChangeSettings({ waterfallWaveformProfile: profile })
        }
        onUiButtonSound={handleUiButtonSound}
        onGraphHoverSound={handleGraphHoverSound}
      />

      {/* Discreet Hidden Control Panel (Hidden by default; toggled via 'H' key) */}
      <HiddenControlDock
        open={controlsOpen}
        paused={paused}
        isFullscreen={isFullscreen}
        outerRingDeg={outerRingDegDisplay}
        settings={settings}
        onClose={() => setControlsOpen(false)}
        onTogglePause={() => setPaused((p) => !p)}
        onToggleFullscreen={handleToggleFullscreen}
        onToggleMute={handleToggleMute}
        onResetView={handleResetAll}
        onRestoreDefaults={handleRestoreDefaults}
        onChangeSettings={handleChangeSettings}
        onUiButtonSound={handleUiButtonSound}
      />

      {/* Screen-reader keyboard shortcut guide */}
      <span className="sr-only">
        Interactive optical scientific core. Scroll mouse wheel to rotate the outer measurement
        ring, hold Ctrl and scroll to zoom, middle-drag to pan, double-click to reset camera. Press
        H for advanced audio and ring controls, M to mute, Space to pause, F for fullscreen, R to
        reset. {INSTRUMENTS.length} instruments online.
      </span>
    </main>
  );
}
