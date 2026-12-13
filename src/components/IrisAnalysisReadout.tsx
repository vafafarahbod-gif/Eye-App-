import { useEffect, useRef } from 'react';
import { X } from 'lucide-react';
import {
  IrisPhotoSourceKind,
  RgbChannelPhotometry,
} from '../simulation/irisAtlasGeometry';
import { IrisRingPhotometricMeasurement } from '../simulation/irisPixelAnalysis';

interface IrisAnalysisReadoutProps {
  open: boolean;
  measurement: IrisRingPhotometricMeasurement | null;
  channelStats: RgbChannelPhotometry | null;
  sourceKind: IrisPhotoSourceKind;
  customFileName: string | null;
  onClose: () => void;
}

function buildRadialSparklinePoints(curve: number[], width: number, height: number): string {
  if (!curve || curve.length === 0) return '';
  const padX = 4;
  const padY = 5;
  const innerW = width - padX * 2;
  const innerH = height - padY * 2;
  return curve
    .map((val, idx) => {
      const t = curve.length === 1 ? 0.5 : idx / (curve.length - 1);
      const x = padX + t * innerW;
      const clamped = Math.max(0, Math.min(100, val));
      const y = padY + (1 - clamped / 100) * innerH;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');
}

export function IrisAnalysisReadout({
  open,
  measurement,
  channelStats,
  sourceKind,
  customFileName,
  onClose,
}: IrisAnalysisReadoutProps) {
  const closeBtnRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const raf = window.requestAnimationFrame(() => {
      closeBtnRef.current?.focus();
    });

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        onClose();
      }
    };

    window.addEventListener('keydown', handleKeyDown, true);
    return () => {
      window.cancelAnimationFrame(raf);
      window.removeEventListener('keydown', handleKeyDown, true);
    };
  }, [open, onClose]);

  if (!open) return null;

  const sourceLabel =
    sourceKind === 'infrared'
      ? customFileName
        ? `Infrared · ${customFileName}`
        : 'Infrared Capture'
      : sourceKind === 'upload'
        ? customFileName
          ? `Local Upload · ${customFileName}`
          : 'Local Iris Photo'
        : 'Reference Atlas';

  const sparklineW = 280;
  const sparklineH = 44;
  const sparklinePts = measurement
    ? buildRadialSparklinePoints(measurement.radialLuminanceProfile, sparklineW, sparklineH)
    : '';

  return (
    <div
      data-testid="iris-analysis-readout"
      role="dialog"
      aria-modal="false"
      aria-labelledby="iris-analysis-readout-title"
      onPointerDown={(e) => e.stopPropagation()}
      onWheel={(e) => e.stopPropagation()}
      className="pointer-events-auto absolute top-1/2 left-1/2 z-40 w-[min(92%,344px)] -translate-x-1/2 -translate-y-1/2 rounded-xl border border-[#7DD3FC]/42 bg-[#0B1726]/93 p-3.5 text-[#E2EEF7] shadow-[0_22px_56px_rgba(0,0,0,0.72),0_0_24px_rgba(56,189,248,0.18)] backdrop-blur-xl"
    >
      {/* Header */}
      <div className="flex items-start justify-between gap-2 border-b border-[#8AB0CC]/18 pb-2.5">
        <div className="min-w-0">
          <h2
            id="iris-analysis-readout-title"
            className="flex items-center gap-1.5 text-[13px] font-semibold text-[#F8FAFC]"
          >
            <span className="font-fa text-[#7DD3FC]">تحلیل</span>
            <span aria-hidden="true" className="text-[#64748B]">
              /
            </span>
            <span>Iris Photometry</span>
          </h2>
          <p
            className="mt-0.5 truncate font-hud-mono text-[10.5px] text-[#94A3B8]"
            title={sourceLabel}
          >
            {sourceLabel}
          </p>
        </div>

        <button
          ref={closeBtnRef}
          type="button"
          data-testid="close-iris-analysis-btn"
          aria-label="Close iris photometry readout"
          onClick={onClose}
          className="inline-flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-md border border-[#8AB0CC]/25 bg-[#122234] text-[#CBD5E1] transition-colors hover:border-[#38BDF8]/70 hover:bg-[#1A334B] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8]"
        >
          <X className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </div>

      {measurement ? (
        <div className="mt-3 space-y-2.5">
          {/* Dominant Color Swatch + Hex + HSL */}
          <div className="flex items-center gap-3 rounded-lg border border-[#8AB0CC]/18 bg-[#0F1E30]/85 p-2.5">
            <span
              data-testid="analysis-color-swatch"
              aria-hidden="true"
              className="h-10 w-10 shrink-0 rounded-lg border border-white/25 shadow-[inset_0_0_10px_rgba(255,255,255,0.16)]"
              style={{ backgroundColor: measurement.meanHex }}
            />
            <div className="min-w-0 flex-1">
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-[11px] font-medium text-[#94A3B8]">Dominant Color</span>
                <span
                  data-testid="analysis-hex-value"
                  className="font-hud-mono text-[13px] font-semibold text-[#F8FAFC]"
                >
                  {measurement.meanHex}
                </span>
              </div>
              <div className="mt-0.5 flex items-center justify-between gap-2 font-hud-mono text-[10.5px] text-[#7DD3FC]">
                <span>
                  HSL {measurement.meanHsl.h}° · {measurement.meanHsl.s}% · {measurement.meanHsl.l}%
                </span>
                <span className="text-[#94A3B8]">
                  {measurement.sampleCount.toLocaleString()} px
                </span>
              </div>
            </div>
          </div>

          {/* Luminance Metrics Grid */}
          <div className="grid grid-cols-3 gap-2">
            <div className="rounded-lg border border-[#8AB0CC]/16 bg-[#0E1C2C]/85 px-2.5 py-2">
              <div className="text-[10px] font-medium text-[#94A3B8]">Mean Lum</div>
              <div
                data-testid="analysis-mean-luminance"
                className="mt-0.5 font-hud-mono text-[13.5px] font-semibold text-[#F8FAFC]"
              >
                {measurement.meanLuminancePct.toFixed(1)}%
              </div>
            </div>
            <div className="rounded-lg border border-[#8AB0CC]/16 bg-[#0E1C2C]/85 px-2.5 py-2">
              <div className="text-[10px] font-medium text-[#94A3B8]">Spread (±σ)</div>
              <div className="mt-0.5 font-hud-mono text-[13.5px] font-semibold text-[#CBD5E1]">
                ±{measurement.brightnessSpreadPct.toFixed(1)}%
              </div>
            </div>
            <div className="rounded-lg border border-[#8AB0CC]/16 bg-[#0E1C2C]/85 px-2.5 py-2">
              <div className="text-[10px] font-medium text-[#94A3B8]">P10–P90</div>
              <div className="mt-0.5 font-hud-mono text-[12px] font-semibold text-[#CBD5E1]">
                {Math.round(measurement.luminanceP10Pct)}–{Math.round(measurement.luminanceP90Pct)}%
              </div>
            </div>
          </div>

          {/* RGB Channel Breakdown */}
          {channelStats && (
            <div className="rounded-lg border border-[#8AB0CC]/16 bg-[#0E1C2C]/80 px-2.5 py-2">
              <div className="mb-1.5 flex items-center justify-between text-[10.5px]">
                <span className="font-medium text-[#94A3B8]">RGB Channel Means</span>
                <span className="font-hud-mono text-[#7DD3FC]">
                  R/B {channelStats.rbRatio.toFixed(2)}
                </span>
              </div>
              <div className="space-y-1">
                {[
                  { label: 'R', value: channelStats.rMean, color: '#F87171' },
                  { label: 'G', value: channelStats.gMean, color: '#34D399' },
                  { label: 'B', value: channelStats.bMean, color: '#38BDF8' },
                ].map((ch) => (
                  <div key={ch.label} className="flex items-center gap-2 font-hud-mono text-[10.5px]">
                    <span className="w-3 text-[#94A3B8]">{ch.label}</span>
                    <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-[#16273A]">
                      <div
                        className="h-full rounded-full"
                        style={{
                          width: `${Math.min(100, Math.max(2, (ch.value / 255) * 100)).toFixed(1)}%`,
                          backgroundColor: ch.color,
                        }}
                      />
                    </div>
                    <span className="w-7 text-right text-[#E2EEF7]">{Math.round(ch.value)}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Radial Luminance Sparkline */}
          {sparklinePts && (
            <div className="rounded-lg border border-[#8AB0CC]/16 bg-[#0E1C2C]/80 px-2.5 py-2">
              <div className="mb-1 flex items-center justify-between text-[10px] text-[#94A3B8]">
                <span>Radial Luminance</span>
                <span className="font-hud-mono text-[9.5px] text-[#7DD3FC]">Pupil → Limbus</span>
              </div>
              <svg
                viewBox={`0 0 ${sparklineW} ${sparklineH}`}
                className="h-[42px] w-full overflow-visible"
                aria-label="Radial luminance profile from pupil to limbus"
              >
                <line
                  x1="4"
                  y1={sparklineH * 0.5}
                  x2={sparklineW - 4}
                  y2={sparklineH * 0.5}
                  stroke="rgba(138, 176, 204, 0.22)"
                  strokeDasharray="3 3"
                  strokeWidth="0.9"
                />
                <polyline
                  fill="none"
                  stroke="#38BDF8"
                  strokeWidth="1.8"
                  strokeLinejoin="round"
                  strokeLinecap="round"
                  points={sparklinePts}
                />
              </svg>
            </div>
          )}
        </div>
      ) : (
        <p className="mt-3 rounded-lg border border-[#8AB0CC]/18 bg-[#0E1C2C]/80 px-3 py-3 text-xs text-[#94A3B8]">
          No illuminated central iris ring pixels detected in the current image.
        </p>
      )}

      {/* Compact Footer */}
      <div className="mt-3 flex items-center justify-between border-t border-[#8AB0CC]/15 pt-2">
        <span className="font-hud-mono text-[10px] text-[#94A3B8]">Esc to dismiss</span>
        <button
          type="button"
          onClick={onClose}
          className="cursor-pointer rounded-md border border-[#53C7F0]/45 bg-[#16344B] px-2.5 py-1 text-[11px] font-medium text-[#E0F2FE] transition-colors hover:border-[#7DD3FC] hover:bg-[#1D4461] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8]"
        >
          Close
        </button>
      </div>
    </div>
  );
}
