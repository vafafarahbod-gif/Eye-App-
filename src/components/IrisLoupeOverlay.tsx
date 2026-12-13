import { useEffect, useRef, useState } from 'react';
import {
  irisNormToClockPosition,
  IrisPointNorm,
  IrisViewMode,
  SpectralChannelMode,
} from '../simulation/irisAtlasGeometry';
import { rgbToHex } from '../simulation/irisPixelAnalysis';

interface IrisLoupeOverlayProps {
  visible: boolean;
  /** Viewport client coordinates of pointer */
  clientX: number;
  clientY: number;
  /** Normalized central iris coordinates [-1..1] */
  irisPoint: IrisPointNorm | null;
  /** Clean 512x512 central iris canvas (no labels/overlays) */
  centralIrisCanvas: HTMLCanvasElement | null;
  viewMode: IrisViewMode;
  spectralChannel: SpectralChannelMode;
}

export function IrisLoupeOverlay({
  visible,
  clientX,
  clientY,
  irisPoint,
  centralIrisCanvas,
  viewMode,
  spectralChannel,
}: IrisLoupeOverlayProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [sampleInfo, setSampleInfo] = useState<{ hex: string; lumPct: number }>({
    hex: '#000000',
    lumPct: 0,
  });

  const lensSize = 152;

  useEffect(() => {
    if (!visible || !irisPoint || !centralIrisCanvas || !canvasRef.current) return;
    const out = canvasRef.current;
    const ctx = out.getContext('2d');
    if (!ctx) return;

    const srcW = centralIrisCanvas.width;
    const srcH = centralIrisCanvas.height;
    const cx = (irisPoint.nx * 0.5 + 0.5) * srcW;
    const cy = (irisPoint.ny * 0.5 + 0.5) * srcH;

    // 4x optical magnification crop span in source canvas pixels
    const cropSpan = srcW / 4.0;
    const sx = cx - cropSpan * 0.5;
    const sy = cy - cropSpan * 0.5;

    ctx.clearRect(0, 0, lensSize, lensSize);
    ctx.fillStyle = '#050B11';
    ctx.fillRect(0, 0, lensSize, lensSize);

    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(centralIrisCanvas, sx, sy, cropSpan, cropSpan, 0, 0, lensSize, lensSize);

    // Apply matching optical channel read directly on the 4x lens pixels when in Spectral mode
    if (viewMode === 'spectral') {
      try {
        const imgData = ctx.getImageData(0, 0, lensSize, lensSize);
        const d = imgData.data;
        for (let i = 0; i < d.length; i += 4) {
          const r = d[i];
          const g = d[i + 1];
          const b = d[i + 2];
          if (spectralChannel === 'r') {
            d[i] = r;
            d[i + 1] = Math.round(r * 0.24);
            d[i + 2] = Math.round(r * 0.16);
          } else if (spectralChannel === 'g') {
            d[i] = Math.round(g * 0.18);
            d[i + 1] = g;
            d[i + 2] = Math.round(g * 0.42);
          } else if (spectralChannel === 'b') {
            d[i] = Math.round(b * 0.14);
            d[i + 1] = Math.round(b * 0.62);
            d[i + 2] = b;
          } else if (spectralChannel === 'lum') {
            const lum = Math.round(0.2126 * r + 0.7152 * g + 0.0722 * b);
            d[i] = Math.round(lum * 0.9);
            d[i + 1] = Math.round(lum * 0.96);
            d[i + 2] = lum;
          } else {
            const diff = Math.max(0, Math.min(1, ((r - b) / 255) * 1.65 + 0.5));
            const lum = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
            const gain = 0.3 + lum * 1.15;
            const cr =
              diff < 0.5
                ? 0.12 + (0.45 - 0.12) * diff * 2
                : 0.45 + (0.96 - 0.45) * (diff - 0.5) * 2;
            const cg =
              diff < 0.5
                ? 0.78 + (0.56 - 0.78) * diff * 2
                : 0.56 + (0.68 - 0.56) * (diff - 0.5) * 2;
            const cb =
              diff < 0.5
                ? 0.98 + (0.64 - 0.98) * diff * 2
                : 0.64 + (0.26 - 0.64) * (diff - 0.5) * 2;
            d[i] = Math.min(255, Math.round(cr * gain * 255));
            d[i + 1] = Math.min(255, Math.round(cg * gain * 255));
            d[i + 2] = Math.min(255, Math.round(cb * gain * 255));
          }
        }
        ctx.putImageData(imgData, 0, 0);
      } catch {
        // Ignore readback failure
      }
    }

    // Sample center pixel from clean central iris canvas for accurate hex/lum readout
    try {
      const srcCtx = centralIrisCanvas.getContext('2d');
      if (srcCtx) {
        const px = Math.max(0, Math.min(srcW - 1, Math.round(cx)));
        const py = Math.max(0, Math.min(srcH - 1, Math.round(cy)));
        const p = srcCtx.getImageData(px, py, 1, 1).data;
        const lum = Math.round(((0.2126 * p[0] + 0.7152 * p[1] + 0.0722 * p[2]) / 255) * 100);
        const hex = rgbToHex(p[0], p[1], p[2]);
        setSampleInfo((prev) =>
          prev.hex === hex && prev.lumPct === lum ? prev : { hex, lumPct: lum },
        );
      }
    } catch {
      // Ignore
    }

    // Draw precision cyan optical reticle inside 4x lens
    const half = lensSize * 0.5;
    ctx.strokeStyle = 'rgba(54, 212, 255, 0.8)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(half - 18, half);
    ctx.lineTo(half - 6, half);
    ctx.moveTo(half + 6, half);
    ctx.lineTo(half + 18, half);
    ctx.moveTo(half, half - 18);
    ctx.lineTo(half, half - 6);
    ctx.moveTo(half, half + 6);
    ctx.lineTo(half, half + 18);
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(half, half, 6, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(216, 189, 134, 0.9)';
    ctx.stroke();
  }, [centralIrisCanvas, irisPoint, spectralChannel, viewMode, visible]);

  if (!visible || !irisPoint) return null;

  const vw = typeof window !== 'undefined' ? window.innerWidth : 1440;
  const vh = typeof window !== 'undefined' ? window.innerHeight : 900;
  const offsetX = clientX + lensSize + 32 < vw ? 24 : -(lensSize + 24);
  const offsetY = clientY - lensSize - 32 > 60 ? -(lensSize + 24) : 24;
  const left = Math.max(10, Math.min(vw - lensSize - 10, clientX + offsetX));
  const top = Math.max(58, Math.min(vh - lensSize - 70, clientY + offsetY));

  const clock = irisNormToClockPosition(irisPoint.nx, irisPoint.ny);

  return (
    <div
      data-testid="iris-loupe-4x"
      aria-hidden="true"
      style={{ transform: `translate3d(${left.toFixed(1)}px, ${top.toFixed(1)}px, 0)` }}
      className="pointer-events-none fixed top-0 left-0 z-50 flex flex-col items-center"
    >
      <div className="relative h-[152px] w-[152px] overflow-hidden rounded-full border-2 border-[#36D4FF]/85 bg-[#070D13] shadow-[0_12px_32px_rgba(0,0,0,0.85),0_0_20px_rgba(54,212,255,0.3)]">
        <canvas ref={canvasRef} width={lensSize} height={lensSize} className="h-full w-full" />
        <span className="absolute top-1.5 left-1/2 -translate-x-1/2 rounded bg-[#070D13]/90 px-2 py-0.5 font-hud-mono text-xs font-medium text-[#8CE8FF]">
          4.0×
        </span>
      </div>
      <div className="mt-1.5 flex items-center gap-2 rounded-md border border-[#36D4FF]/40 bg-[#070D13]/95 px-2.5 py-1 font-hud-mono text-sm tabular-nums text-[#E8F7FF] shadow-lg">
        <span
          className="inline-block h-3 w-3 rounded-xs border border-white/40"
          style={{ backgroundColor: sampleInfo.hex }}
        />
        <span>{clock.clockLabel}</span>
        <span className="text-[#8FA5B2]">·</span>
        <span className="text-[#8CE8FF]">{clock.radialPct.toFixed(0)}%R</span>
        <span className="text-[#8FA5B2]">·</span>
        <span className="text-[#D8BD86]">{sampleInfo.hex}</span>
      </div>
    </div>
  );
}
