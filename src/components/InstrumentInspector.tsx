import { useEffect, useRef, useState } from 'react';
import { RotateCw, Sparkles, X } from 'lucide-react';
import { UiButtonPhase } from '../simulation/audio';
import { evaluateMetric, InstrumentSpec } from '../simulation/instruments';
import {
  getWaterfallWaveformProfile,
  renderWaterfallWithCrtPostFx,
  RgbColor,
  WATERFALL_WAVEFORM_PROFILES,
  WaterfallBloomTintPreset,
  WaterfallBufferPipeline,
  WaterfallWaveformProfileId,
} from '../simulation/waterfallPostFx';

interface InstrumentInspectorProps {
  instrument: InstrumentSpec | null;
  coreActive: boolean;
  bloomIntensity: number;
  energyIntensity: number;
  waterfallGlowBoost: number;
  waterfallPersistence: number;
  waterfallScanlineWake: number;
  waterfallBurnInEnabled: boolean;
  waterfallBurnInDecay: number;
  waterfallCustomScanlineRgb: RgbColor | null;
  waterfallBloomTintPreset: WaterfallBloomTintPreset;
  waterfallBloomTintMix: number;
  waterfallWaveformProfile: WaterfallWaveformProfileId;
  simTimeRef: React.RefObject<number>;
  outerRingVelocityRef: React.RefObject<number>;
  onClose: () => void;
  onPulseCore: () => void;
  onSpinOrbit: (id: string) => void;
  onSelectWaveformProfile: (profile: WaterfallWaveformProfileId) => void;
  onUiButtonSound: (id: string, phase: UiButtonPhase) => void;
  onGraphHoverSound: (xNorm: number, valNorm: number) => void;
}

const INSP_WF_COLS = 96;
const INSP_WF_ROWS = 44;

export function InstrumentInspector({
  instrument,
  coreActive,
  bloomIntensity,
  energyIntensity,
  waterfallGlowBoost,
  waterfallPersistence,
  waterfallScanlineWake,
  waterfallBurnInEnabled,
  waterfallBurnInDecay,
  waterfallCustomScanlineRgb,
  waterfallBloomTintPreset,
  waterfallBloomTintMix,
  waterfallWaveformProfile,
  simTimeRef,
  outerRingVelocityRef,
  onClose,
  onPulseCore,
  onSpinOrbit,
  onSelectWaveformProfile,
  onUiButtonSound,
  onGraphHoverSound,
}: InstrumentInspectorProps) {
  const [tickTime, setTickTime] = useState(0);
  const waterfallRef = useRef<HTMLCanvasElement | null>(null);
  const fxRef = useRef({
    bloomIntensity,
    energyIntensity,
    waterfallGlowBoost,
    waterfallPersistence,
    waterfallScanlineWake,
    waterfallBurnInEnabled,
    waterfallBurnInDecay,
    waterfallCustomScanlineRgb,
    waterfallBloomTintPreset,
    waterfallBloomTintMix,
    waterfallWaveformProfile,
    coreActive,
  });
  fxRef.current = {
    bloomIntensity,
    energyIntensity,
    waterfallGlowBoost,
    waterfallPersistence,
    waterfallScanlineWake,
    waterfallBurnInEnabled,
    waterfallBurnInDecay,
    waterfallCustomScanlineRgb,
    waterfallBloomTintPreset,
    waterfallBloomTintMix,
    waterfallWaveformProfile,
    coreActive,
  };

  const isWaterfallModule =
    instrument?.id === 'bottom-histogram-module' ||
    instrument?.id === 'bottom-peak-module' ||
    instrument?.id === 'bottom-stress-curve';

  // Throttled telemetry & real-time tinted multi-pass CRT inspector waterfall
  useEffect(() => {
    if (!instrument) return;
    const initialT = simTimeRef.current ?? 0;
    setTickTime(initialT);

    const pipeline = isWaterfallModule ? new WaterfallBufferPipeline(INSP_WF_COLS, INSP_WF_ROWS) : null;
    let activeProfile = fxRef.current.waterfallWaveformProfile;

    const drawInspectorWaterfall = (simT: number, advanceRow: boolean) => {
      if (!pipeline || !waterfallRef.current) return;
      const outCtx = waterfallRef.current.getContext('2d');
      if (!outCtx) return;
      const fx = fxRef.current;
      const ringVel = outerRingVelocityRef.current ?? 0;

      if (fx.waterfallWaveformProfile !== activeProfile) {
        activeProfile = fx.waterfallWaveformProfile;
        pipeline.seed(
          simT,
          ringVel,
          fx.coreActive ? 1 : 0,
          fx.energyIntensity,
          fx.waterfallPersistence,
          activeProfile,
          fx.waterfallBurnInEnabled,
          fx.waterfallBurnInDecay,
          fx.waterfallBurnInEnabled,
        );
      } else if (advanceRow) {
        pipeline.pushRow({
          cols: INSP_WF_COLS,
          simTime: simT,
          outerRingVelocityDeg: ringVel,
          circuitAngle: simT * 0.35,
          coreActiveBlend: fx.coreActive ? 1 : 0,
          pulseStrength: 0,
          energyIntensity: fx.energyIntensity,
          persistence: fx.waterfallPersistence,
          profile: activeProfile,
          burnInEnabled: fx.waterfallBurnInEnabled,
          burnInDecay: fx.waterfallBurnInDecay,
        });
      }

      const w = waterfallRef.current.width;
      const h = waterfallRef.current.height;
      outCtx.clearRect(0, 0, w, h);
      renderWaterfallWithCrtPostFx(outCtx, pipeline, {
        x: 1,
        y: 1,
        width: w - 2,
        height: h - 2,
        simTime: simT,
        bloomIntensity: Math.max(0.32, fx.bloomIntensity),
        energyIntensity: fx.energyIntensity,
        coreActiveBlend: fx.coreActive ? 1 : 0,
        outerRingVelocityDeg: ringVel,
        waterfallGlowBoost: fx.waterfallGlowBoost,
        waterfallPersistence: fx.waterfallPersistence,
        waterfallScanlineWake: fx.waterfallScanlineWake,
        waterfallBurnInEnabled: fx.waterfallBurnInEnabled,
        waterfallBurnInDecay: fx.waterfallBurnInDecay,
        bloomTintPreset: fx.waterfallBloomTintPreset,
        bloomTintMix: fx.waterfallBloomTintMix,
        customScanlineRgb: fx.waterfallCustomScanlineRgb,
        scanlinePitchPx: 2.2,
        opacity: 1,
        showGraticule: true,
        cornerRadius: 3,
      });
    };

    if (pipeline) {
      const fx = fxRef.current;
      pipeline.seed(
        initialT,
        outerRingVelocityRef.current ?? 0,
        fx.coreActive ? 1 : 0,
        fx.energyIntensity,
        fx.waterfallPersistence,
        fx.waterfallWaveformProfile,
        fx.waterfallBurnInEnabled,
        fx.waterfallBurnInDecay,
        false,
      );
      drawInspectorWaterfall(initialT, false);
    }

    const id = window.setInterval(() => {
      const t = simTimeRef.current ?? 0;
      setTickTime(t);
      drawInspectorWaterfall(t, true);
    }, 55);
    return () => window.clearInterval(id);
  }, [instrument, isWaterfallModule, outerRingVelocityRef, simTimeRef]);

  if (!instrument) return null;

  const isCore = instrument.id === 'central-core';
  const isOrbital = instrument.category === 'orbital';
  const boost = coreActive ? 0.55 : 0;

  const sparkPoints: string[] = [];
  for (let i = 0; i <= 36; i++) {
    const u = i / 36;
    const x = u * 220;
    const y =
      18 +
      Math.sin(u * 10 + tickTime * 2.4 + instrument.x * 0.01) * 9 * (1 + boost * 0.35) +
      Math.cos(u * 21 - tickTime * 3.1) * 3.5;
    sparkPoints.push(`${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`);
  }

  return (
    <aside
      role="region"
      aria-label={`Instrument telemetry: ${instrument.name}`}
      data-testid="instrument-inspector"
      className="pointer-events-auto fixed top-4 right-4 z-30 w-[min(308px,calc(100vw-2rem))] rounded-lg border border-[#D8BD86]/25 bg-[#070D13]/92 p-4 text-[#E8F7FF] shadow-2xl"
    >
      <div className="flex items-start justify-between gap-3 border-b border-[#B5C2C8]/15 pb-3">
        <div className="min-w-0">
          <div className="font-hud-mono text-[11px] tracking-wider text-[#D8BD86]">
            {instrument.code}
            <span className="mx-1.5 text-[#B5C2C8]/40">/</span>
            <span className="capitalize text-[#8CE8FF]">{instrument.category}</span>
          </div>
          <h2 className="mt-0.5 truncate text-sm font-semibold tracking-wide text-[#E8F7FF]">
            {instrument.name}
          </h2>
        </div>
        <button
          type="button"
          onClick={() => {
            onUiButtonSound('inspector-close', 'deactivate');
            onClose();
          }}
          onMouseEnter={() => onUiButtonSound('inspector-close', 'hover')}
          onPointerDown={() => onUiButtonSound('inspector-close', 'press')}
          onPointerUp={() => onUiButtonSound('inspector-close', 'release')}
          aria-label="Close instrument readout"
          className="flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded border border-[#B5C2C8]/20 text-[#B5C2C8] transition-colors hover:border-[#36D4FF]/60 hover:text-[#E8F7FF]"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>

      <p className="mt-2.5 text-xs leading-relaxed text-[#B5C2C8]">{instrument.summary}</p>

      {/* Interactive Live Waveform or CRT-Post-Processed Spectral Waterfall Trace */}
      {isWaterfallModule ? (() => {
        const activeProfileSpec = getWaterfallWaveformProfile(waterfallWaveformProfile);
        return (
          <div className="mt-3 rounded border border-[#36D4FF]/22 bg-[#050B11] p-2 shadow-[inset_0_0_14px_rgba(0,0,0,0.72)]">
            <div className="mb-1 flex items-center justify-between font-hud-mono text-[10px] text-[#8CE8FF]">
              <span>{activeProfileSpec.label}</span>
              <span className="text-[#D8BD86]" data-testid="inspector-waterfall-band">
                {activeProfileSpec.bandLabel}
              </span>
            </div>
            <div
              onPointerMove={(e) => {
                const rect = e.currentTarget.getBoundingClientRect();
                const xNorm = (e.clientX - rect.left) / Math.max(1, rect.width);
                const yNorm = 1 - (e.clientY - rect.top) / Math.max(1, rect.height);
                onGraphHoverSound(xNorm, yNorm);
              }}
            >
              <canvas
                ref={waterfallRef}
                width={248}
                height={66}
                data-testid="inspector-waterfall-canvas"
                className="h-[66px] w-full rounded-sm bg-[#040A11]"
              />
            </div>
            <div
              className="mt-2 grid grid-cols-3 gap-1"
              role="group"
              aria-label="Scientific frequency waveform profiles"
            >
              {WATERFALL_WAVEFORM_PROFILES.map((profile) => {
                const active = profile.id === waterfallWaveformProfile;
                return (
                  <button
                    key={profile.id}
                    type="button"
                    aria-pressed={active}
                    title={profile.description}
                    onMouseEnter={() => onUiButtonSound(`wf-profile-${profile.id}`, 'hover')}
                    onPointerDown={() => onUiButtonSound(`wf-profile-${profile.id}`, 'press')}
                    onPointerUp={() => onUiButtonSound(`wf-profile-${profile.id}`, 'release')}
                    onClick={() => {
                      onUiButtonSound(`wf-profile-${profile.id}`, 'activate');
                      onSelectWaveformProfile(profile.id);
                    }}
                    className={`cursor-pointer truncate rounded border px-1.5 py-1 font-hud-mono text-[10px] transition-colors ${
                      active
                        ? 'border-[#36D4FF]/70 bg-[#143040] text-[#E8F7FF]'
                        : 'border-[#B5C2C8]/16 bg-[#0A1520] text-[#B5C2C8] hover:border-[#36D4FF]/45 hover:text-[#E8F7FF]'
                    }`}
                  >
                    {profile.shortLabel}
                  </button>
                );
              })}
            </div>
          </div>
        );
      })() : (
        <div
          className="mt-3 rounded border border-[#B5C2C8]/12 bg-[#0B1620] px-2.5 py-2"
          onPointerMove={(e) => {
            const rect = e.currentTarget.getBoundingClientRect();
            const xNorm = (e.clientX - rect.left) / Math.max(1, rect.width);
            const valNorm = 0.5 + 0.45 * Math.sin(xNorm * 10 + tickTime * 2.4);
            onGraphHoverSound(xNorm, valNorm);
          }}
        >
          <svg viewBox="0 0 220 36" className="h-9 w-full" aria-hidden="true">
            <line
              x1="0"
              y1="18"
              x2="220"
              y2="18"
              stroke="rgba(181,194,200,0.14)"
              strokeWidth="0.7"
            />
            <path d={sparkPoints.join(' ')} fill="none" stroke={instrument.accentColor} strokeWidth="1.4" />
          </svg>
        </div>
      )}

      {/* Live Simulated Numerical Readouts */}
      <dl className="mt-3 space-y-2 border-t border-[#B5C2C8]/12 pt-3">
        {instrument.metrics.map((metric) => {
          const val = evaluateMetric(metric, tickTime, boost);
          return (
            <div key={metric.label} className="flex items-baseline justify-between gap-2 text-xs">
              <dt className="text-[#B5C2C8]">{metric.label}</dt>
              <dd className="font-hud-mono text-[#E8F7FF]">
                {val.toFixed(metric.decimals)}{' '}
                <span className="text-[10px] text-[#D8BD86]">{metric.unit}</span>
              </dd>
            </div>
          );
        })}
      </dl>

      {/* Contextual Action */}
      <div className="mt-3.5 flex items-center gap-2 border-t border-[#B5C2C8]/12 pt-3">
        {isCore && (
          <button
            type="button"
            onClick={onPulseCore}
            onMouseEnter={() => onUiButtonSound('inspector-core-pulse', 'hover')}
            onPointerDown={() => onUiButtonSound('inspector-core-pulse', 'press')}
            onPointerUp={() => onUiButtonSound('inspector-core-pulse', 'release')}
            className="flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded border border-[#36D4FF]/45 bg-[#102430] px-3 py-1.5 text-xs font-medium text-[#E8F7FF] transition-colors hover:border-[#36D4FF] hover:bg-[#163344]"
          >
            <Sparkles className="h-3.5 w-3.5 text-[#36D4FF]" />
            <span>{coreActive ? 'Standby Core' : 'Activate Core Pulse'}</span>
          </button>
        )}
        {isOrbital && (
          <button
            type="button"
            onClick={() => onSpinOrbit(instrument.id)}
            onMouseEnter={() => onUiButtonSound('inspector-spin-orbit', 'hover')}
            onPointerDown={() => onUiButtonSound('inspector-spin-orbit', 'press')}
            onPointerUp={() => onUiButtonSound('inspector-spin-orbit', 'release')}
            className="flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded border border-[#D8BD86]/45 bg-[#102430] px-3 py-1.5 text-xs font-medium text-[#E8F7FF] transition-colors hover:border-[#D8BD86] hover:bg-[#163344]"
          >
            <RotateCw className="h-3.5 w-3.5 text-[#D8BD86]" />
            <span>Impulse Orbit</span>
          </button>
        )}
        {!isCore && !isOrbital && (
          <button
            type="button"
            onClick={() => {
              onUiButtonSound('inspector-optical-ping', 'activate');
              onPulseCore();
            }}
            onMouseEnter={() => onUiButtonSound('inspector-optical-ping', 'hover')}
            onPointerDown={() => onUiButtonSound('inspector-optical-ping', 'press')}
            onPointerUp={() => onUiButtonSound('inspector-optical-ping', 'release')}
            className="flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded border border-[#36D4FF]/35 bg-[#102430] px-3 py-1.5 text-xs font-medium text-[#E8F7FF] transition-colors hover:border-[#36D4FF]/80 hover:bg-[#163344]"
          >
            <Sparkles className="h-3.5 w-3.5 text-[#36D4FF]" />
            <span>Send Optical Ping</span>
          </button>
        )}
      </div>
    </aside>
  );
}
