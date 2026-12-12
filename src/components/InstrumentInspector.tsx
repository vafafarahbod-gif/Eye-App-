import { useEffect, useState } from 'react';
import { RotateCw, Sparkles, X } from 'lucide-react';
import { evaluateMetric, InstrumentSpec } from '../simulation/instruments';

interface InstrumentInspectorProps {
  instrument: InstrumentSpec | null;
  coreActive: boolean;
  simTimeRef: React.RefObject<number>;
  onClose: () => void;
  onPulseCore: () => void;
  onSpinOrbit: (id: string) => void;
}

export function InstrumentInspector({
  instrument,
  coreActive,
  simTimeRef,
  onClose,
  onPulseCore,
  onSpinOrbit,
}: InstrumentInspectorProps) {
  const [tickTime, setTickTime] = useState(0);

  // Throttled 8 Hz telemetry refresh only while an instrument is open
  useEffect(() => {
    if (!instrument) return;
    setTickTime(simTimeRef.current ?? 0);
    const id = window.setInterval(() => {
      setTickTime(simTimeRef.current ?? 0);
    }, 125);
    return () => window.clearInterval(id);
  }, [instrument, simTimeRef]);

  if (!instrument) return null;

  const isCore = instrument.id === 'central-core';
  const isOrbital = instrument.category === 'orbital';
  const boost = coreActive ? 0.55 : 0;

  // Build compact live waveform sparkline path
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
      className="pointer-events-auto fixed top-4 right-4 z-30 w-[min(300px,calc(100vw-2rem))] rounded-lg border border-[#D8BD86]/25 bg-[#070D13]/92 p-4 text-[#E8F7FF] shadow-2xl"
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
          onClick={onClose}
          aria-label="Close instrument readout"
          className="flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded border border-[#B5C2C8]/20 text-[#B5C2C8] transition-colors hover:border-[#36D4FF]/60 hover:text-[#E8F7FF]"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>

      <p className="mt-2.5 text-xs leading-relaxed text-[#B5C2C8]">
        {instrument.summary}
      </p>

      {/* Live Waveform Trace */}
      <div className="mt-3 rounded border border-[#B5C2C8]/12 bg-[#0B1620] px-2.5 py-2">
        <svg viewBox="0 0 220 36" className="h-9 w-full" aria-hidden="true">
          <line x1="0" y1="18" x2="220" y2="18" stroke="rgba(181,194,200,0.14)" strokeWidth="0.7" />
          <path
            d={sparkPoints.join(' ')}
            fill="none"
            stroke={instrument.accentColor}
            strokeWidth="1.4"
          />
        </svg>
      </div>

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
            className="flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded border border-[#D8BD86]/45 bg-[#102430] px-3 py-1.5 text-xs font-medium text-[#E8F7FF] transition-colors hover:border-[#D8BD86] hover:bg-[#163344]"
          >
            <RotateCw className="h-3.5 w-3.5 text-[#D8BD86]" />
            <span>Impulse Orbit</span>
          </button>
        )}
        {!isCore && !isOrbital && (
          <button
            type="button"
            onClick={onPulseCore}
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
