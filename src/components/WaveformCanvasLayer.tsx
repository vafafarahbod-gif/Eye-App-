import { forwardRef, useImperativeHandle, useRef } from 'react';
import { EngineFrameSnapshot } from '../webgl/OpticalCoreEngine';

export interface WaveformCanvasHandle {
  renderFrame: (snapshot: EngineFrameSnapshot, energyIntensity: number) => void;
}

const CANVAS_SIZE = 1000;

export const WaveformCanvasLayer = forwardRef<WaveformCanvasHandle>(
  function WaveformCanvasLayer(_props, ref) {
    const canvasRef = useRef<HTMLCanvasElement | null>(null);

    useImperativeHandle(ref, () => ({
      renderFrame(snapshot: EngineFrameSnapshot, energyIntensity: number) {
        const canvas = canvasRef.current;
        if (!canvas) return;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        const t = snapshot.simTime;
        const boost = 1 + snapshot.coreActiveBlend * 0.45;
        const intensity = Math.min(1.6, energyIntensity * boost);

        ctx.clearRect(0, 0, CANVAS_SIZE, CANVAS_SIZE);
        ctx.save();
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
        // Subtle horizontal scan sweep on green matrix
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

        // 3. Top-left Numerical Data Table subtle live scan & highlight cells (294, 194, -35 deg)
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
          // Bright tip cap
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

        // 7. Bottom-Center-Right Amber Peak Waveform Chart (604, 882, -12 deg)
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

        // Glowing trace bead riding the amber peak chart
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

        // 8. Bottom-Center-Left Cyan Histogram & Mini Oscilloscope (382, 868, +21 deg)
        ctx.save();
        ctx.translate(418, 882);
        ctx.rotate((18 * Math.PI) / 180);
        for (let i = 0; i < 10; i++) {
          const h = 5 + (0.5 + 0.5 * Math.sin(t * 2.7 + i * 0.85)) * 18 * Math.min(1.2, intensity);
          ctx.fillStyle = `rgba(54, 212, 255, ${0.46 * intensity})`;
          ctx.fillRect(-16 + i * 3.4, 12 - h, 1.9, h);
        }
        ctx.restore();

        // Mini oscilloscope wave inside circular dial at (350, 860)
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

        // 9. Bottom-Left Stress / Mnque Analytical Golden Spline Curve (242, 788, +41 deg)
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

        // Secondary faint cyan harmonic envelope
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

        // Moving luminous amber node along Stress curve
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

        // Sliding measurement marker traveling along left curved track r=394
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

        // Secondary cyan telemetry tracer on inner left track r=362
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
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 h-full w-full"
      />
    );
  },
);
