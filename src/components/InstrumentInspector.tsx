import { useEffect, useRef, useState } from 'react';
import { RotateCw, Sparkles, X } from 'lucide-react';
import { UiButtonPhase } from '../simulation/audio';
import { evaluateMetric, InstrumentSpec } from '../simulation/instruments';

interface InstrumentInspectorProps {
  instrument: InstrumentSpec | null;
  coreActive: boolean;
  simTimeRef: React.RefObject<number>;
  outerRingVelocityRef: React.RefObject<number>;
  onClose: () => void;
  onPulseCore: () => void;
  onSpinOrbit: (id: string) => void;
  onUiButtonSound: (id: string, phase: UiButtonPhase) => void;
  onGraphHoverSound: (xNorm: number, valNorm: number) => void;
}

export function InstrumentInspector({
  instrument,
  coreActive,
  simTimeRef,
  outerRingVelocityRef,
  onClose,
  onPulseCore,
  onSpinOrbit,
  onUiButtonSound,
  onGraphHoverSound,
}: InstrumentInspectorProps) {
  const [tickTime, setTickTime] = useState(0);
  const waterfallRef = useRef<HTMLCanvasElement | null>(null);

  const isWaterfallModule =
    instrument?.id === 'bottom-histogram-module' ||
    instrument?.id === 'bottom-peak-module' ||
    instrument?.id === 'bottom-stress-curve';

  // Throttled 10 Hz telemetry & inspector waterfall refresh while open
  useEffect(() => {
    if (!instrument) return;
    setTickTime(simTimeRef.current ?? 0);
    const id = window.setInterval(() => {
      const t = simTimeRef.current ?? 0;
      setTickTime(t);

      // Update magnified live spectral waterfall inside bottom analytical inspector
      if (isWaterfallModule && waterfallRef.current) {
        const c = waterfallRef.current;
        const ctx = c.getContext('2d');
        if (ctx) {
          const w = c.width;
          const h = c.height;
          ctx.drawImage(c, 0, 0, w, h - 2, 0, 2, w, h - 2);
          const ringVel = outerRingVelocityRef.current ?? 0;
          const shift = Math.max(-0.2, Math.min(0.2, ringVel / 220));
          for (let x = 0; x < w; x += 2) {
            const f = x / w;
            const p1 = Math.exp(-Math.pow((f - (0.28 + 0.14 * Math.sin(t * 1.1) + shift)) * 9, 2));
            const p2 = Math.exp(-Math.pow((f - (0.68 + 0.11 * Math.cos(t * 0.9) - shift)) * 11, 2));
            const p3 = 0.25 * (0.5 + 0.5 * Math.sin(f * 34 + t * 5.2));
            const mag = Math.min(1, p1 * 0.78 + p2 * 0.72 + p3 + (coreActive ? 0.16 : 0));
            const hue = mag > 0.68 ? 38 : 194;
            const light = Math.round(10 + mag * 64);
            ctx.fillStyle = `hsl(${hue} 88% ${light}%)`;
            ctx.fillRect(x, 0, 2, 2);
          }
        }
      }
    }, 95);
    return () => window.clearInterval(id);
  }, [coreActive, instrument, isWaterfallModule, outerRingVelocityRef, simTimeRef]);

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

      {/* Interactive Live Waveform or Spectral Waterfall Trace */}
      {isWaterfallModule ? (
        <div
          className="mt-3 rounded border border-[#B5C2C8]/15 bg-[#070E16] p-2"
          onPointerMove={(e) => {
            const rect = e.currentTarget.getBoundingClientRect();
            const xNorm = (e.clientX - rect.left) / Math.max(1, rect.width);
            const yNorm = 1 - (e.clientY - rect.top) / Math.max(1, rect.height);
            onGraphHoverSound(xNorm, yNorm);
          }}
        >
          <div className="mb-1 flex items-center justify-between font-hud-mono text-[10px] text-[#8CE8FF]">
            <span>Spectral Waterfall</span>
            <span className="text-[#D8BD86]">0.2 – 4.8 THz</span>
          </div>
          <canvas
            ref={waterfallRef}
            width={240}
            height={54}
            className="h-[54px] w-full rounded-sm bg-[#060C12]"
          />
        </div>
      ) : (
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
