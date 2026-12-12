import { forwardRef, useEffect, useImperativeHandle, useRef } from 'react';
import { EngineFrameSnapshot } from '../webgl/OpticalCoreEngine';

export interface WaveformCanvasHandle {
  renderFrame: (snapshot: EngineFrameSnapshot, energyIntensity: number) => void;
}

const CANVAS_SIZE = 1000;
const WF_COLS = 84;
const WF_ROWS = 40;

/**
 * Maps normalized spectral magnitude [0..1] to the authentic Aethel Optical Core palette:
 * deep navy -> steel -> electric cyan -> ice blue -> champagne gold -> warm amber -> optical white.
 */
function spectralColorRGBA(val: number): [number, number, number, number] {
  const v = Math.max(0, Math.min(1, val));
  if (v < 0.14) {
    return [7, 13, 19, Math.round(v * 520)];
  }
  if (v < 0.42) {
    const t = (v - 0.14) / 0.28;
    return [
      Math.round(16 + t * (54 - 16)),
      Math.round(36 + t * (212 - 36)),
      Math.round(48 + t * (255 - 48)),
      Math.round(90 + t * 115),
    ];
  }
  if (v < 0.72) {
    const t = (v - 0.42) / 0.30;
    return [
      Math.round(54 + t * (216 - 54)),
      Math.round(212 + t * (189 - 212)),
      Math.round(255 + t * (134 - 255)),
      Math.round(205 + t * 35),
    ];
  }
  const t = (v - 0.72) / 0.28;
  return [
    Math.round(216 + t * (255 - 216)),
    Math.round(189 + t * (196 - 189)),
    Math.round(134 + t * (92 - 134)),
    Math.round(240 + t * 15),
  ];
}

export const WaveformCanvasLayer = forwardRef<WaveformCanvasHandle>(
  function WaveformCanvasLayer(_props, ref) {
    const canvasRef = useRef<HTMLCanvasElement | null>(null);
    const waterfallBufferRef = useRef<HTMLCanvasElement | null>(null);
    const waterfallImageRef = useRef<ImageData | null>(null);
    const lastWaterfallStepRef = useRef(0);

    // Pre-allocate offscreen waterfall spectrogram buffer once
    useEffect(() => {
      const off = document.createElement('canvas');
      off.width = WF_COLS;
      off.height = WF_ROWS;
      const octx = off.getContext('2d');
      if (octx) {
        const img = octx.createImageData(WF_COLS, WF_ROWS);
        // Seed initial history rows so the waterfall is immediately rich on first paint
        for (let row = 0; row < WF_ROWS; row++) {
          const fakeT = -row * 0.045;
          for (let col = 0; col < WF_COLS; col++) {
            const f = col / (WF_COLS - 1);
            const ridgeA = Math.exp(-Math.pow((f - (0.28 + 0.14 * Math.sin(fakeT * 1.1))) * 9.5, 2));
            const ridgeB = Math.exp(-Math.pow((f - (0.66 + 0.12 * Math.cos(fakeT * 0.85))) * 11.0, 2));
            const ripple = 0.22 * (0.5 + 0.5 * Math.sin(f * 26 + fakeT * 4.2));
            const val = Math.min(1, ridgeA * 0.72 + ridgeB * 0.64 + ripple * 0.45);
            const [r, g, b, a] = spectralColorRGBA(val);
            const idx = (row * WF_COLS + col) * 4;
            img.data[idx] = r;
            img.data[idx + 1] = g;
            img.data[idx + 2] = b;
            img.data[idx + 3] = a;
          }
        }
        octx.putImageData(img, 0, 0);
        waterfallBufferRef.current = off;
        waterfallImageRef.current = img;
      }
      return () => {
        waterfallBufferRef.current = null;
        waterfallImageRef.current = null;
      };
    }, []);

    useImperativeHandle(ref, () => ({
      renderFrame(snapshot: EngineFrameSnapshot, energyIntensity: number) {
        const canvas = canvasRef.current;
        if (!canvas) return;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        const t = snapshot.simTime;
        const boost = 1 + snapshot.coreActiveBlend * 0.45;
        const intensity = Math.min(1.6, energyIntensity * boost);

        // Advance real-time spectral frequency waterfall spectrogram (~30 rows/sec)
        const wfCanvas = waterfallBufferRef.current;
        const wfImg = waterfallImageRef.current;
        const nowMs = performance.now();
        if (wfCanvas && wfImg && nowMs - lastWaterfallStepRef.current >= 32) {
          lastWaterfallStepRef.current = nowMs;
          const data = wfImg.data;
          const rowBytes = WF_COLS * 4;
          // Shift existing waterfall history down by 1 row
          data.copyWithin(rowBytes, 0, data.length - rowBytes);

          // Synthesize fresh top spectral row reactive to core energy, pulse shockwave, and outer-ring velocity
          const dopplerShift = Math.max(-0.22, Math.min(0.22, snapshot.outerRingVelocityDeg / 260));
          const ringExcite = Math.min(0.45, Math.abs(snapshot.outerRingVelocityDeg) / 140);
          const pulseExcite = snapshot.pulseStrength * 0.55;

          for (let col = 0; col < WF_COLS; col++) {
            const f = col / (WF_COLS - 1);
            const c1 = 0.28 + 0.14 * Math.sin(t * 1.15) + dopplerShift * 0.55;
            const c2 = 0.65 + 0.13 * Math.cos(t * 0.88 + 0.7) - dopplerShift * 0.45;
            const c3 = 0.48 + 0.24 * Math.sin(t * 2.3 + snapshot.ringAngles.circuit);

            const ridge1 = Math.exp(-Math.pow((f - c1) * 9.5, 2)) * (0.68 + snapshot.coreActiveBlend * 0.25);
            const ridge2 = Math.exp(-Math.pow((f - c2) * 11.0, 2)) * (0.62 + ringExcite * 0.5);
            const ridge3 = Math.exp(-Math.pow((f - c3) * 18.0, 2)) * (0.38 + pulseExcite);
            const noise = 0.16 * (0.5 + 0.5 * Math.sin(f * 41.0 + t * 6.8) * Math.cos(f * 17.0 - t * 3.9));

            const mag = Math.min(
              1,
              (ridge1 + ridge2 + ridge3 + noise) * Math.min(1.35, 0.78 + energyIntensity * 0.28),
            );
            const [r, g, b, a] = spectralColorRGBA(mag);
            const idx = col * 4;
            data[idx] = r;
            data[idx + 1] = g;
            data[idx + 2] = b;
            data[idx + 3] = a;
          }
          const octx = wfCanvas.getContext('2d');
          octx?.putImageData(wfImg, 0, 0);
        }

        ctx.clearRect(0, 0, CANVAS_SIZE, CANVAS_SIZE);
        ctx.save();

        // 0. Real-Time Spectral Frequency Waterfall Analysis Canvas Layer in Bottom Instrumentation Module
        // Embedded cleanly inside the lower-center-left & lower-center-right analytical chart bays
        if (wfCanvas) {
          // Primary Bottom-Left/Center Spectral Waterfall Spectrogram Bay (below 303743390 / Ranney Points)
          ctx.save();
          ctx.translate(396, 892);
          ctx.rotate((19 * Math.PI) / 180);
          ctx.globalAlpha = 0.78;
          ctx.fillStyle = 'rgba(6, 13, 20, 0.76)';
          ctx.fillRect(-35, -14, 70, 28);
          ctx.drawImage(wfCanvas, -34, -13, 68, 26);
          // Precision calibrated frequency gridlines & subtle metallic hairline bezel
          ctx.strokeStyle = 'rgba(140, 232, 255, 0.34)';
          ctx.lineWidth = 0.7;
          ctx.strokeRect(-34.5, -13.5, 69, 27);
          ctx.beginPath();
          for (let gx = -17; gx <= 17; gx += 17) {
            ctx.moveTo(gx, -13);
            ctx.lineTo(gx, 13);
          }
          ctx.strokeStyle = 'rgba(216, 189, 134, 0.18)';
          ctx.lineWidth = 0.5;
          ctx.stroke();
          ctx.restore();

          // Companion Bottom-Right Harmonic Waterfall Strip (integrated behind the amber peak recorder)
          ctx.save();
          ctx.translate(631, 871);
          ctx.rotate((-11 * Math.PI) / 180);
          ctx.globalAlpha = 0.42;
          ctx.drawImage(wfCanvas, -22, -13, 44, 27);
          ctx.restore();
        }

        ctx.globalCompositeOperation = 'lighter';

        // 1. Top-right Green Phosphor Matrix Display (695, 114, +24 deg)
        ctx.save();
        ctx.translate(694, 115);
        ctx.rotate((24 * Math.PI) / 180);
        const cols = 10;
        const rows = 6;
        for (let r = 0; r < rows; r++) {
          for (let c = 0; c < cols; c++) {
            const v =
              0.5 +
              0.5 * Math.sin(t * 3.1 + c * 0.9 + r * 1.35 + Math.sin(t * 1.4 + r));
            if (v > 0.52) {
              const alpha = (v - 0.52) * 1.15 * intensity;
              ctx.fillStyle = `rgba(110, 245, 165, ${Math.min(0.65, alpha)})`;
              ctx.fillRect(-15 + c * 3.1, -9 + r * 3.0, 2.2, 2.1);
            }
          }
        }
        const scanY = -9 + ((t * 12) % 18);
        ctx.fillStyle = `rgba(165, 255, 200, ${0.28 * intensity})`;
        ctx.fillRect(-15, scanY, 31, 1.4);
        ctx.restore();

        // 2. Top-center-right Miniature Blue Horizontal Spectrum (571, 136)
        ctx.save();
        ctx.translate(571, 136);
        for (let i = 0; i < 9; i++) {
          const w =
            6 +
            (0.5 + 0.5 * Math.sin(t * 2.8 + i * 0.85)) * 16 * Math.min(1.2, intensity);
          ctx.fillStyle =
            i % 3 === 0
              ? `rgba(140, 232, 255, ${0.42 * intensity})`
              : `rgba(54, 212, 255, ${0.34 * intensity})`;
          ctx.fillRect(-11, -13 + i * 3.1, w, 1.6);
        }
        ctx.restore();

        // 3. Top-left Numerical Data Table subtle live scan (294, 194, -35 deg)
        ctx.save();
        ctx.translate(294, 194);
        ctx.rotate((-35 * Math.PI) / 180);
        const tableScanY = -28 + ((t * 14) % 56);
        const tableGrad = ctx.createLinearGradient(0, tableScanY - 5, 0, tableScanY + 5);
        tableGrad.addColorStop(0, 'rgba(54, 212, 255, 0)');
        tableGrad.addColorStop(0.5, `rgba(140, 232, 255, ${0.18 * intensity})`);
        tableGrad.addColorStop(1, 'rgba(54, 212, 255, 0)');
        ctx.fillStyle = tableGrad;
        ctx.fillRect(-52, tableScanY - 5, 104, 10);
        ctx.restore();

        // 4. Right-Mid Compact Vertical Multi-Color Waveform Chart (886, 428, -9 deg)
        ctx.save();
        ctx.translate(884, 429);
        ctx.rotate((-8 * Math.PI) / 180);
        const barCount = 13;
        const barColors = [
          'rgba(54, 212, 255, ',
          'rgba(216, 189, 134, ',
          'rgba(255, 164, 58, ',
          'rgba(232, 247, 255, ',
        ];
        for (let i = 0; i < barCount; i++) {
          const amp =
            0.35 +
            0.65 *
              Math.abs(
                Math.sin(t * (2.1 + (i % 4) * 0.45) + i * 0.72) *
                  Math.cos(t * 0.8 + i * 0.35),
              );
          const halfH = (8 + amp * 20) * Math.min(1.25, intensity);
          const x = -27 + i * 4.5;
          const colorPrefix = barColors[i % barColors.length];
          ctx.fillStyle = `${colorPrefix}${0.45 * intensity})`;
          ctx.fillRect(x, -halfH * 0.55, 2.2, halfH);
          ctx.fillStyle = `${colorPrefix}${0.75 * intensity})`;
          ctx.fillRect(x, -halfH * 0.55 - 1.5, 2.2, 1.5);
        }
        ctx.restore();

        // 5. Right-lower Compact Blue Telemetry Panel (885, 574, +10 deg)
        ctx.save();
        ctx.translate(886, 575);
        ctx.rotate((10 * Math.PI) / 180);
        for (let i = 0; i < 6; i++) {
          const active = Math.sin(t * 3.4 + i * 1.4) > 0.1;
          ctx.fillStyle = active
            ? `rgba(54, 212, 255, ${0.55 * intensity})`
            : `rgba(140, 232, 255, ${0.15 * intensity})`;
          ctx.fillRect(8 + (i % 2) * 8, -14 + Math.floor(i / 2) * 9, 5, 4);
        }
        ctx.restore();

        // 6. Lower-right Technical Signal Panel (782, 774, -40 deg)
        ctx.save();
        ctx.translate(783, 773);
        ctx.rotate((-40 * Math.PI) / 180);
        for (let i = 0; i < 8; i++) {
          const len = 4 + (0.5 + 0.5 * Math.sin(t * 2.9 + i * 1.1)) * 12;
          ctx.fillStyle =
            i === 2 || i === 5
              ? `rgba(255, 130, 82, ${0.55 * intensity})`
              : `rgba(140, 232, 255, ${0.38 * intensity})`;
          ctx.fillRect(-16 + i * 4.4, 8 - len, 2.4, len);
        }
        ctx.restore();

        // 7. Bottom-Center-Right Amber Peak Waveform Chart (632, 868, -11 deg)
        ctx.save();
        ctx.translate(632, 868);
        ctx.rotate((-11 * Math.PI) / 180);
        ctx.beginPath();
        const peakPoints = 32;
        for (let i = 0; i <= peakPoints; i++) {
          const u = i / peakPoints;
          const x = -22 + u * 44;
          const env = Math.sin(u * Math.PI);
          const spike =
            Math.pow(Math.abs(Math.sin(u * 9.5 + t * 1.65)), 2.2) * 24 +
            Math.sin(u * 21.0 - t * 3.2) * 5;
          const y = 14 - spike * env * Math.min(1.25, intensity);
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.strokeStyle = `rgba(255, 174, 72, ${0.72 * intensity})`;
        ctx.lineWidth = 1.6;
        ctx.stroke();

        const peakCursor = (t * 0.28) % 1;
        const pcX = -22 + peakCursor * 44;
        const pcEnv = Math.sin(peakCursor * Math.PI);
        const pcSpike =
          Math.pow(Math.abs(Math.sin(peakCursor * 9.5 + t * 1.65)), 2.2) * 24 +
          Math.sin(peakCursor * 21.0 - t * 3.2) * 5;
        const pcY = 14 - pcSpike * pcEnv * Math.min(1.25, intensity);
        ctx.fillStyle = `rgba(255, 224, 160, ${0.9 * intensity})`;
        ctx.beginPath();
        ctx.arc(pcX, pcY, 2.3, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        // 8. Bottom-Center-Left Cyan Histogram & Mini Oscilloscope (349, 860)
        ctx.save();
        ctx.translate(349, 860);
        ctx.rotate((22 * Math.PI) / 180);
        ctx.beginPath();
        for (let i = 0; i <= 20; i++) {
          const u = i / 20;
          const x = -9 + u * 18;
          const y = Math.sin(u * 10 + t * 4.2) * 3.8 * Math.sin(u * Math.PI);
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.strokeStyle = `rgba(140, 232, 255, ${0.65 * intensity})`;
        ctx.lineWidth = 1.2;
        ctx.stroke();
        ctx.restore();

        // 9. Bottom-Left Stress / Mnque Analytical Golden Spline Curve (239, 786, +41 deg)
        ctx.save();
        ctx.translate(239, 786);
        ctx.rotate((41 * Math.PI) / 180);
        ctx.beginPath();
        const stressSamples = 36;
        for (let i = 0; i <= stressSamples; i++) {
          const u = i / stressSamples;
          const x = -48 + u * 96;
          const y =
            Math.sin(u * 6.5 + t * 1.45) * 9.5 +
            Math.cos(u * 13.0 - t * 2.1) * 3.8;
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.strokeStyle = `rgba(216, 189, 134, ${0.52 * intensity})`;
        ctx.lineWidth = 1.35;
        ctx.stroke();

        ctx.beginPath();
        for (let i = 0; i <= stressSamples; i++) {
          const u = i / stressSamples;
          const x = -48 + u * 96;
          const y = Math.cos(u * 5.2 - t * 1.1) * 6.5 + 4;
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.strokeStyle = `rgba(54, 212, 255, ${0.24 * intensity})`;
        ctx.lineWidth = 0.85;
        ctx.stroke();

        const su = (t * 0.22) % 1;
        const sx = -48 + su * 96;
        const sy =
          Math.sin(su * 6.5 + t * 1.45) * 9.5 +
          Math.cos(su * 13.0 - t * 2.1) * 3.8;
        ctx.fillStyle = `rgba(255, 214, 138, ${0.95 * intensity})`;
        ctx.beginPath();
        ctx.arc(sx, sy, 2.6, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        // 10. Left Curved Measurement Track Illuminated Nodes & Pulsing Main Beacon
        const pulseMain = 0.65 + 0.35 * Math.sin(t * 2.3);
        const beaconGrad = ctx.createRadialGradient(172, 282, 1, 172, 282, 18);
        beaconGrad.addColorStop(0, `rgba(255, 240, 200, ${0.68 * pulseMain * intensity})`);
        beaconGrad.addColorStop(0.4, `rgba(255, 175, 70, ${0.34 * pulseMain * intensity})`);
        beaconGrad.addColorStop(1, 'rgba(255, 164, 58, 0)');
        ctx.fillStyle = beaconGrad;
        ctx.beginPath();
        ctx.arc(172, 282, 18, 0, Math.PI * 2);
        ctx.fill();

        const trackPhase = 0.5 + 0.45 * Math.sin(t * 0.38);
        const trackAngle = 2.42 + trackPhase * (3.85 - 2.42);
        const tx = 500 + Math.cos(trackAngle) * 394;
        const ty = 500 + Math.sin(trackAngle) * 394;
        const nodeGrad = ctx.createRadialGradient(tx, ty, 0.5, tx, ty, 11);
        nodeGrad.addColorStop(0, `rgba(255, 236, 188, ${0.85 * intensity})`);
        nodeGrad.addColorStop(0.5, `rgba(216, 189, 134, ${0.36 * intensity})`);
        nodeGrad.addColorStop(1, 'rgba(216, 189, 134, 0)');
        ctx.fillStyle = nodeGrad;
        ctx.beginPath();
        ctx.arc(tx, ty, 11, 0, Math.PI * 2);
        ctx.fill();

        const trackPhase2 = 0.5 + 0.46 * Math.cos(t * 0.29 + 1.1);
        const trackAngle2 = 2.48 + trackPhase2 * (3.78 - 2.48);
        const tx2 = 500 + Math.cos(trackAngle2) * 362;
        const ty2 = 500 + Math.sin(trackAngle2) * 362;
        ctx.fillStyle = `rgba(140, 232, 255, ${0.68 * intensity})`;
        ctx.beginPath();
        ctx.arc(tx2, ty2, 2.4, 0, Math.PI * 2);
        ctx.fill();

        ctx.restore();
      },
    }));

    return (
      <canvas
        ref={canvasRef}
        width={CANVAS_SIZE}
        height={CANVAS_SIZE}
        data-testid="spectral-waveform-canvas"
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 h-full w-full"
      />
    );
  },
);
