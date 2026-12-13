import { Activity, RotateCcw, X } from 'lucide-react';
import { useEffect, useMemo } from 'react';
import {
  DEFAULT_PUPIL_PULSE_CONFIG,
  MAX_HARMONIC_DEPTH,
  MAX_HARMONIC_RATIO,
  MAX_RIPPLE_DECAY,
  MAX_RIPPLE_SMOOTHNESS,
  MIN_HARMONIC_DEPTH,
  MIN_HARMONIC_RATIO,
  MIN_RIPPLE_DECAY,
  MIN_RIPPLE_SMOOTHNESS,
  PUPIL_PULSE_PRESETS,
  PupilPulseConfig,
  sampleRippleEnvelopeCurve,
} from '../simulation/pupilPulsePhysics';

export function PupilPulseWaveformPreview({
  config,
  compact = false,
  testId = 'pulse-waveform-preview',
}: {
  config: PupilPulseConfig;
  compact?: boolean;
  testId?: string;
}) {
  const width = 240;
  const height = compact ? 48 : 60;
  const midY = height * 0.52;
  const ampY = height * 0.40;

  const { wavePath, upperEnvPath, lowerEnvPath } = useMemo(() => {
    const pts = sampleRippleEnvelopeCurve(config, 56);
    const toX = (u: number) => (u * (width - 8) + 4).toFixed(1);
    const wave = pts
      .map((p, i) => `${i === 0 ? 'M' : 'L'}${toX(p.u)},${(midY - p.waveform * ampY).toFixed(1)}`)
      .join(' ');
    const upper = pts
      .map((p, i) => `${i === 0 ? 'M' : 'L'}${toX(p.u)},${(midY - p.envelope * ampY).toFixed(1)}`)
      .join(' ');
    const lower = pts
      .map((p, i) => `${i === 0 ? 'M' : 'L'}${toX(p.u)},${(midY + p.envelope * ampY * 0.72).toFixed(1)}`)
      .join(' ');
    return { wavePath: wave, upperEnvPath: upper, lowerEnvPath: lower };
  }, [ampY, config, midY]);

  const harmonicHz = (config.frequencyHz * config.harmonicRatio).toFixed(2);

  return (
    <div
      data-testid={testId}
      className="rounded-lg border border-[#38BDF8]/22 bg-[#07111C]/92 px-2.5 py-1.5"
    >
      <div className="mb-1 flex items-center justify-between gap-2 font-hud-mono text-[10px] text-[#94A3B8]">
        <span>
          f₁ <span className="text-[#E2EEF7]">{config.frequencyHz.toFixed(2)}Hz</span>
          {' · '}fₙ <span className="text-[#7DD3FC]">{harmonicHz}Hz</span>
        </span>
        <span>
          Decay <span className="text-[#E2EEF7]">{config.rippleDecay.toFixed(2)}</span>
        </span>
      </div>
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="block w-full overflow-visible"
        style={{ height }}
        aria-label="Real-time shockwave decay and frequency harmonic waveform preview"
        role="img"
      >
        {/* Center baseline */}
        <line
          x1={4}
          y1={midY}
          x2={width - 4}
          y2={midY}
          stroke="rgba(138, 176, 204, 0.22)"
          strokeWidth={1}
        />
        {/* Radial distance quarter ticks */}
        {[0.25, 0.5, 0.75].map((t) => (
          <line
            key={t}
            x1={4 + t * (width - 8)}
            y1={4}
            x2={4 + t * (width - 8)}
            y2={height - 4}
            stroke="rgba(138, 176, 204, 0.12)"
            strokeWidth={1}
            strokeDasharray="2 3"
          />
        ))}
        {/* Damped decay envelope guides */}
        <path
          d={upperEnvPath}
          fill="none"
          stroke="rgba(245, 196, 108, 0.42)"
          strokeWidth={1}
          strokeDasharray="3 3"
        />
        <path
          d={lowerEnvPath}
          fill="none"
          stroke="rgba(245, 196, 108, 0.24)"
          strokeWidth={1}
          strokeDasharray="3 3"
        />
        {/* Real-time composite harmonic waveform */}
        <path
          d={wavePath}
          fill="none"
          stroke="#53C7F0"
          strokeWidth={1.75}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </div>
  );
}

export function PupilPulseFineTunePopover({
  open,
  config,
  onChangeConfig,
  onTriggerManualPulse,
  onClose,
}: {
  open: boolean;
  config: PupilPulseConfig;
  onChangeConfig: (patch: Partial<PupilPulseConfig>) => void;
  onTriggerManualPulse: () => void;
  onClose: () => void;
}) {
  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      data-testid="pulse-fine-tune-popover"
      role="region"
      aria-label="Real-time shockwave decay and frequency harmonics controls"
      onPointerDown={(e) => e.stopPropagation()}
      onWheel={(e) => e.stopPropagation()}
      className="pointer-events-auto order-3 z-30 w-full max-w-[360px] rounded-xl border border-[#53C7F0]/36 bg-[#0E1C2B]/95 p-3 shadow-[0_14px_34px_rgba(0,0,0,0.58)] backdrop-blur-md lg:absolute lg:bottom-2 lg:left-2 lg:order-none lg:w-[274px]"
    >
      {/* Header */}
      <div className="flex items-center justify-between gap-2 pb-2">
        <div>
          <h3 className="text-[11.5px] font-semibold tracking-[0.04em] text-[#F1F5F9]">
            SHOCKWAVE &amp; HARMONICS
          </h3>
          <p className="text-[10px] text-[#94A3B8]">Live WebGL decay &amp; overtone tuning</p>
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            data-testid="popover-emit-wave-btn"
            onClick={onTriggerManualPulse}
            title="Emit shockwave pulse now"
            className="inline-flex cursor-pointer items-center gap-1 rounded-md border border-[#38BDF8]/45 bg-[#132B40] px-2 py-1 text-[10.5px] font-medium text-[#E0F2FE] transition-colors hover:border-[#38BDF8] hover:bg-[#1B3C59]"
          >
            <Activity className="h-3 w-3 text-[#7DD3FC]" aria-hidden="true" />
            <span>Emit</span>
          </button>
          <button
            type="button"
            data-testid="popover-reset-pulse-btn"
            onClick={() => onChangeConfig({ ...DEFAULT_PUPIL_PULSE_CONFIG })}
            title="Reset pulse tuning to defaults"
            aria-label="Reset pulse tuning"
            className="cursor-pointer rounded-md p-1 text-[#94A3B8] transition-colors hover:bg-[#192B3E] hover:text-white"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
          <button
            type="button"
            data-testid="close-pulse-tuning-btn"
            onClick={onClose}
            aria-label="Close shockwave harmonics controls"
            className="cursor-pointer rounded-md p-1 text-[#94A3B8] transition-colors hover:bg-[#192B3E] hover:text-white"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Live Waveform Preview */}
      <PupilPulseWaveformPreview
        config={config}
        compact
        testId="popover-waveform-preview"
      />

      {/* Quick Presets */}
      <div className="mt-2 grid grid-cols-4 gap-1">
        {PUPIL_PULSE_PRESETS.map((preset) => {
          const isSelected =
            Math.abs(config.frequencyHz - preset.frequencyHz) < 0.02 &&
            Math.abs(config.rippleDecay - preset.rippleDecay) < 0.05 &&
            Math.abs(config.harmonicRatio - preset.harmonicRatio) < 0.05;
          return (
            <button
              key={preset.id}
              type="button"
              data-testid={`popover-preset-${preset.id}`}
              aria-pressed={isSelected}
              onClick={() =>
                onChangeConfig({
                  frequencyHz: preset.frequencyHz,
                  waveSpeed: preset.waveSpeed,
                  rippleSmoothness: preset.rippleSmoothness,
                  rippleDecay: preset.rippleDecay,
                  harmonicRatio: preset.harmonicRatio,
                  harmonicDepth: preset.harmonicDepth,
                })
              }
              className={`cursor-pointer rounded-md border py-1 font-hud-mono text-[10px] font-medium transition-colors ${
                isSelected
                  ? 'border-[#38BDF8] bg-[#16364F] text-white'
                  : 'border-[#8AB0CC]/20 bg-[#0A1522] text-[#94A3B8] hover:text-white'
              }`}
            >
              {preset.shortLabel}
            </button>
          );
        })}
      </div>

      {/* Real-time Decay & Harmonics Sliders */}
      <div className="mt-2.5 space-y-2 border-t border-[#8AB0CC]/14 pt-2.5">
        <div>
          <div className="flex items-center justify-between text-[11px] text-[#CBD5E1]">
            <span>Ripple Decay</span>
            <span data-testid="popover-decay-readout" className="font-hud-mono text-[10.5px] text-[#F1F5F9]">
              {config.rippleDecay.toFixed(2)} τ
            </span>
          </div>
          <input
            type="range"
            data-testid="popover-slider-ripple-decay"
            min={MIN_RIPPLE_DECAY}
            max={MAX_RIPPLE_DECAY}
            step={0.05}
            value={config.rippleDecay}
            aria-label="Shockwave ripple decay rate"
            onChange={(e) => onChangeConfig({ rippleDecay: Number(e.target.value) })}
            className="clinical-slider mt-1 w-full"
          />
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <div>
            <div className="flex items-center justify-between text-[11px] text-[#CBD5E1]">
              <span>Harmonic</span>
              <span
                data-testid="popover-harmonic-ratio-readout"
                className="font-hud-mono text-[10.5px] text-[#7DD3FC]"
              >
                {config.harmonicRatio.toFixed(2)}×
              </span>
            </div>
            <input
              type="range"
              data-testid="popover-slider-harmonic-ratio"
              min={MIN_HARMONIC_RATIO}
              max={MAX_HARMONIC_RATIO}
              step={0.25}
              value={config.harmonicRatio}
              aria-label="Frequency harmonic overtone ratio"
              onChange={(e) => onChangeConfig({ harmonicRatio: Number(e.target.value) })}
              className="clinical-slider mt-1 w-full"
            />
          </div>

          <div>
            <div className="flex items-center justify-between text-[11px] text-[#CBD5E1]">
              <span>Depth</span>
              <span
                data-testid="popover-harmonic-depth-readout"
                className="font-hud-mono text-[10.5px] text-[#F1F5F9]"
              >
                {Math.round(config.harmonicDepth * 100)}%
              </span>
            </div>
            <input
              type="range"
              data-testid="popover-slider-harmonic-depth"
              min={MIN_HARMONIC_DEPTH}
              max={MAX_HARMONIC_DEPTH}
              step={0.05}
              value={config.harmonicDepth}
              aria-label="Harmonic overtone modulation depth"
              onChange={(e) => onChangeConfig({ harmonicDepth: Number(e.target.value) })}
              className="clinical-slider mt-1 w-full"
            />
          </div>
        </div>

        <div>
          <div className="flex items-center justify-between text-[11px] text-[#CBD5E1]">
            <span>Wavefront Softness</span>
            <span className="font-hud-mono text-[10.5px] text-[#94A3B8]">
              {config.rippleSmoothness.toFixed(2)}×
            </span>
          </div>
          <input
            type="range"
            data-testid="popover-slider-ripple-smoothness"
            min={MIN_RIPPLE_SMOOTHNESS}
            max={MAX_RIPPLE_SMOOTHNESS}
            step={0.05}
            value={config.rippleSmoothness}
            aria-label="Wavefront Gaussian softness"
            onChange={(e) => onChangeConfig({ rippleSmoothness: Number(e.target.value) })}
            className="clinical-slider mt-1 w-full"
          />
        </div>
      </div>
    </div>
  );
}
