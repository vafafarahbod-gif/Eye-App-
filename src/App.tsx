import { useCallback, useEffect, useRef, useState } from 'react';
import { HiddenControlDock } from './components/HiddenControlDock';
import { InstrumentInspector } from './components/InstrumentInspector';
import { PrecisionSvgHandle, PrecisionSvgLayer } from './components/PrecisionSvgLayer';
import { WaveformCanvasHandle, WaveformCanvasLayer } from './components/WaveformCanvasLayer';
import { HudAudioEngine } from './simulation/audio';
import {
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
  shortestAngleDelta,
  zoomAroundPoint,
} from './simulation/kinematics';
import { EngineFrameSnapshot, OpticalCoreEngine } from './webgl/OpticalCoreEngine';

type DragMode =
  | { type: 'none' }
  | { type: 'pan'; startX: number; startY: number; startPanX: number; startPanY: number }
  | { type: 'ring'; ringId: RingSpec['id']; lastAngle: number; lastTime: number; accumTick: number };

export default function App() {
  const mainRef = useRef<HTMLElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const webglMountRef = useRef<HTMLDivElement | null>(null);
  const overlayTransformRef = useRef<HTMLDivElement | null>(null);
  const waveformRef = useRef<WaveformCanvasHandle | null>(null);
  const svgRef = useRef<PrecisionSvgHandle | null>(null);
  const engineRef = useRef<OpticalCoreEngine | null>(null);
  const audioRef = useRef<HudAudioEngine | null>(null);

  const [settings, setSettings] = useState<HudSettings>(DEFAULT_HUD_SETTINGS);
  const [paused, setPaused] = useState(false);
  const [controlsOpen, setControlsOpen] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [coreActive, setCoreActive] = useState(false);
  const [selectedInstrument, setSelectedInstrument] = useState<InstrumentSpec | null>(null);
  const [hoveredInstrumentId, setHoveredInstrumentId] = useState<string | null>(null);
  const [hoveredRingId, setHoveredRingId] = useState<RingSpec['id'] | null>(null);
  const [textureReady, setTextureReady] = useState(false);
  const [zoomIndicator, setZoomIndicator] = useState(1);

  // Mutable refs accessed inside 60Hz loop without triggering React re-renders
  const settingsRef = useRef(settings);
  settingsRef.current = settings;
  const simTimeRef = useRef(0);
  const cameraTargetRef = useRef<CameraTargetState>({ zoom: 1, panX: 0, panY: 0 });
  const cameraCurrentRef = useRef<CameraTargetState>({ zoom: 1, panX: 0, panY: 0 });
  const dragRef = useRef<DragMode>({ type: 'none' });
  const activePointersRef = useRef<Map<number, { x: number; y: number }>>(new Map());
  const pinchStartDistRef = useRef<number | null>(null);
  const pinchStartZoomRef = useRef<number>(1);
  const orbitBoostAnglesRef = useRef<Record<string, number>>({});
  const orbitBoostVelRef = useRef<Record<string, number>>({});

  // Initialize procedural audio helper
  useEffect(() => {
    const audio = new HudAudioEngine();
    audioRef.current = audio;
    return () => {
      audio.dispose();
      audioRef.current = null;
    };
  }, []);

  // Mount WebGL engine once
  useEffect(() => {
    const mount = webglMountRef.current;
    if (!mount) return;

    let lastOverlayTick = performance.now();

    const engine = new OpticalCoreEngine(mount, settingsRef.current, {
      onTextureReady: () => setTextureReady(true),
      onFrame: (snapshot: EngineFrameSnapshot) => {
        simTimeRef.current = snapshot.simTime;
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

        waveformRef.current?.renderFrame(snapshot, settingsRef.current.energyIntensity);
        svgRef.current?.updateFrame(snapshot, orbitBoostAnglesRef.current);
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

  // Push settings & pause changes into engine & audio
  useEffect(() => {
    engineRef.current?.updateSettings(settings);
    audioRef.current?.setEnabled(settings.soundEnabled);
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

  const handleChangeSettings = useCallback((patch: Partial<HudSettings>) => {
    setSettings((prev) => ({ ...prev, ...patch }));
  }, []);

  const handleToggleFullscreen = useCallback(() => {
    if (!document.fullscreenElement) {
      void document.documentElement.requestFullscreen?.().catch(() => {});
    } else {
      void document.exitFullscreen?.().catch(() => {});
    }
  }, []);

  const handleResetAll = useCallback(() => {
    cameraTargetRef.current = { zoom: 1, panX: 0, panY: 0 };
    setZoomIndicator(1);
    setCoreActive(false);
    setSelectedInstrument(null);
    engineRef.current?.resetAll();
    audioRef.current?.playInstrumentClick(480);
  }, []);

  const handleResetCameraOnly = useCallback(() => {
    cameraTargetRef.current = { zoom: 1, panX: 0, panY: 0 };
    setZoomIndicator(1);
    engineRef.current?.setCameraTarget(cameraTargetRef.current);
  }, []);

  const handleCorePulseToggle = useCallback(() => {
    const nextActive = engineRef.current?.triggerCorePulse(true) ?? !coreActive;
    setCoreActive(nextActive);
    audioRef.current?.playCorePulse(nextActive);
  }, [coreActive]);

  const handleCorePingOnly = useCallback(() => {
    engineRef.current?.triggerCorePulse(false);
    audioRef.current?.playCorePulse(true);
  }, []);

  const handleSpinOrbit = useCallback((id: string) => {
    orbitBoostVelRef.current[id] = (orbitBoostVelRef.current[id] ?? 0) + 260;
    audioRef.current?.playInstrumentClick(760);
  }, []);

  const handleSelectInstrument = useCallback(
    (inst: InstrumentSpec) => {
      if (inst.id === 'central-core') {
        handleCorePulseToggle();
        setSelectedInstrument((prev) => (prev?.id === 'central-core' ? prev : inst));
        return;
      }
      if (inst.category === 'orbital') {
        orbitBoostVelRef.current[inst.id] = (orbitBoostVelRef.current[inst.id] ?? 0) + 180;
      }
      setSelectedInstrument(inst);
      audioRef.current?.playInstrumentClick(inst.category === 'orbital' ? 720 : 580);
    },
    [handleCorePulseToggle],
  );

  const handleHoverInstrument = useCallback((id: string | null) => {
    setHoveredInstrumentId(id);
    engineRef.current?.setCoreHovered(id === 'central-core');
  }, []);

  // Global keyboard shortcuts: Space, F, R, H, Escape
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
        setPaused((p) => !p);
      } else if (e.key === 'h' || e.key === 'H') {
        e.preventDefault();
        setControlsOpen((o) => !o);
      } else if (e.key === 'r' || e.key === 'R') {
        e.preventDefault();
        handleResetAll();
      } else if (e.key === 'f' || e.key === 'F') {
        e.preventDefault();
        handleToggleFullscreen();
      } else if (e.key === 'Escape') {
        if (selectedInstrument) {
          setSelectedInstrument(null);
        } else if (controlsOpen) {
          setControlsOpen(false);
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [controlsOpen, handleResetAll, handleToggleFullscreen, selectedInstrument]);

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

  // Non-passive native wheel zoom listener (eliminates Chromium passive-event console error)
  useEffect(() => {
    const el = mainRef.current;
    if (!el) return;
    const onNativeWheel = (e: WheelEvent) => {
      e.preventDefault();
      const { sx, sy } = clientToHudLocal(e.clientX, e.clientY);
      const factor = e.deltaY < 0 ? 1.12 : 1 / 1.12;
      const next = zoomAroundPoint(cameraTargetRef.current, factor, sx, sy);
      cameraTargetRef.current = next;
      setZoomIndicator(Number(next.zoom.toFixed(2)));
      engineRef.current?.setCameraTarget(next);
    };
    el.addEventListener('wheel', onNativeWheel, { passive: false });
    return () => el.removeEventListener('wheel', onNativeWheel);
  }, [clientToHudLocal]);

  // Pointer down: concentric ring drag, pan drag, or pinch-zoom tracking
  const handlePointerDown = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      activePointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

      // Two-finger pinch gesture
      if (activePointersRef.current.size === 2) {
        const pts = Array.from(activePointersRef.current.values());
        pinchStartDistRef.current = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
        pinchStartZoomRef.current = cameraTargetRef.current.zoom;
        dragRef.current = { type: 'none' };
        return;
      }

      // If user clicked a native instrument button, let button click handle it unless dragging ring
      const targetEl = e.target as HTMLElement | null;
      if (targetEl?.closest('button[data-instrument-id]')) {
        return;
      }

      const { hx, hy } = clientToHudLocal(e.clientX, e.clientY);
      const radius = Math.hypot(hx, hy);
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
    [clientToHudLocal],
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
        if (drag.accumTick > 0.14) {
          drag.accumTick = 0;
          audioRef.current?.playRingTick();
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

      // Passive ring hover detection
      const { hx, hy } = clientToHudLocal(e.clientX, e.clientY);
      const radius = Math.hypot(hx, hy);
      const ring = hitTestRing(radius);
      const nextRingId = ring?.id ?? null;
      engineRef.current?.setHoveredRing(nextRingId);
      setHoveredRingId((prev) => (prev === nextRingId ? prev : nextRingId));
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
    }
    dragRef.current = { type: 'none' };
  }, []);

  const handlePointerLeave = useCallback(() => {
    engineRef.current?.setPointerNormalized(0, 0);
    engineRef.current?.setHoveredRing(null);
    setHoveredRingId(null);
  }, []);

  const cursorClass =
    hoveredInstrumentId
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
      data-controls-open={String(controlsOpen)}
      data-zoom={zoomIndicator.toFixed(2)}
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

        {/* Dedicated Isolated WebGL Mount Container (Layers 01, 02, 05, 06, 07, 08, 09, 10) */}
        <div
          ref={webglMountRef}
          className="absolute inset-0 h-full w-full"
        />

        {/* Synchronized Overlay Stack (Layers 03 & 04: Live Canvas 2D Graphs + Precision SVG Orbits & Interactive Targets) */}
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
          />
        </div>
      </div>

      {/* Contextual Instrument Inspector (Visible ONLY after clicking an instrument) */}
      <InstrumentInspector
        instrument={selectedInstrument}
        coreActive={coreActive}
        simTimeRef={simTimeRef}
        onClose={() => setSelectedInstrument(null)}
        onPulseCore={
          selectedInstrument?.id === 'central-core' ? handleCorePulseToggle : handleCorePingOnly
        }
        onSpinOrbit={handleSpinOrbit}
      />

      {/* Discreet Hidden Control Panel (Hidden by default; toggled via 'H' key) */}
      <HiddenControlDock
        open={controlsOpen}
        paused={paused}
        isFullscreen={isFullscreen}
        settings={settings}
        onClose={() => setControlsOpen(false)}
        onTogglePause={() => setPaused((p) => !p)}
        onToggleFullscreen={handleToggleFullscreen}
        onReset={handleResetAll}
        onChangeSettings={handleChangeSettings}
      />

      {/* Screen-reader keyboard shortcut guide (visually hidden so initial frame stays 100% pure) */}
      <span className="sr-only">
        Interactive optical scientific core. Press H to show or hide advanced controls, Space to
        pause, F for fullscreen, R to reset, scroll to zoom, drag rings to rotate, or click any
        instrument to inspect live telemetry. {INSTRUMENTS.length} instruments online.
      </span>
    </main>
  );
}
