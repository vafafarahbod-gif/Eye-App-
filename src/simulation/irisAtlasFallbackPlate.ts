import {
  ANATOMICAL_CLOCK_SECTORS,
  ATLAS_CENTER_PX,
  ATLAS_OUTER_RADIUS_PX,
  ATLAS_PHOTO_RADIUS_PX,
  ATLAS_PLATE_SIZE,
  clampFraming,
  CustomIrisFraming,
  DEFAULT_CUSTOM_IRIS_FRAMING,
} from './irisAtlasGeometry';
import { DEFAULT_IRIS_CIRCLE_BOUNDS } from './irisPixelAnalysis';

/**
 * Generates a high-precision procedural 2048x2048 fallback circular iris atlas plate
 * matching the EXACT supplied plate geometry:
 *   - Size: 2048x2048
 *   - Center: (1024, 1035)
 *   - Central iris photo radius: 580px
 *   - Outer graduated atlas ring radius: 915px
 * Used ONLY while src/assets/irisAtlas.ts is temporarily empty before the operator
 * populates the exact reference WEBP bytes.
 */
export function buildFallbackAtlasPlateCanvas(
  fallbackIrisImage: HTMLImageElement | null,
): HTMLCanvasElement {
  const size = ATLAS_PLATE_SIZE;
  const cx = ATLAS_CENTER_PX.x;
  const cy = ATLAS_CENTER_PX.y;
  const photoR = ATLAS_PHOTO_RADIUS_PX;
  const outerR = ATLAS_OUTER_RADIUS_PX;

  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  ctx.clearRect(0, 0, size, size);

  // Outer deep obsidian-teal circular atlas plate body
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, outerR, 0, Math.PI * 2);
  ctx.clip();

  const plateGrad = ctx.createRadialGradient(cx, cy, photoR * 0.92, cx, cy, outerR);
  plateGrad.addColorStop(0, '#07141F');
  plateGrad.addColorStop(0.42, '#0A1E2C');
  plateGrad.addColorStop(0.84, '#081823');
  plateGrad.addColorStop(1, '#050E16');
  ctx.fillStyle = plateGrad;
  ctx.fillRect(0, 0, size, size);

  // Concentric luminous teal & gold calibration rings between photoR (580) and outerR (915)
  const rings = [
    { r: outerR - 4, color: 'rgba(116, 224, 255, 0.65)', width: 3.5 },
    { r: outerR - 22, color: 'rgba(54, 212, 255, 0.34)', width: 1.8 },
    { r: 850, color: 'rgba(216, 189, 134, 0.38)', width: 1.8 },
    { r: 760, color: 'rgba(54, 212, 255, 0.32)', width: 1.5 },
    { r: 672, color: 'rgba(54, 212, 255, 0.28)', width: 1.4 },
    { r: photoR + 12, color: 'rgba(216, 189, 134, 0.55)', width: 2.2 },
    { r: photoR + 2, color: 'rgba(116, 224, 255, 0.85)', width: 3.0 },
  ];

  for (const ring of rings) {
    ctx.beginPath();
    ctx.arc(cx, cy, ring.r, 0, Math.PI * 2);
    ctx.strokeStyle = ring.color;
    ctx.lineWidth = ring.width;
    ctx.stroke();
  }

  // 360° graduated degree scale along outer clock bezel
  for (let deg = 0; deg < 360; deg += 2) {
    const rad = ((deg - 90) * Math.PI) / 180;
    const isHour = deg % 30 === 0;
    const isTen = deg % 10 === 0;
    const rOuterTick = outerR - 24;
    const rInnerTick = isHour ? 850 : isTen ? 866 : 878;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(rad) * rInnerTick, cy + Math.sin(rad) * rInnerTick);
    ctx.lineTo(cx + Math.cos(rad) * rOuterTick, cy + Math.sin(rad) * rOuterTick);
    ctx.strokeStyle = isHour
      ? 'rgba(216, 189, 134, 0.85)'
      : isTen
        ? 'rgba(140, 232, 255, 0.58)'
        : 'rgba(54, 212, 255, 0.28)';
    ctx.lineWidth = isHour ? 2.6 : isTen ? 1.6 : 1.0;
    ctx.stroke();
  }

  // 12 radial sector dividers (offset by 15° so each hour sits centered in its 30° wedge)
  for (let i = 0; i < 12; i++) {
    const rad = ((i * 30 - 90 - 15) * Math.PI) / 180;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(rad) * (photoR + 14), cy + Math.sin(rad) * (photoR + 14));
    ctx.lineTo(cx + Math.cos(rad) * 848, cy + Math.sin(rad) * 848);
    ctx.strokeStyle = 'rgba(54, 212, 255, 0.30)';
    ctx.lineWidth = 1.6;
    ctx.stroke();
  }

  // Bilingual 12-sector labels & clock hour numerals
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (const sector of ANATOMICAL_CLOCK_SECTORS) {
    const rad = ((sector.centerDeg - 90) * Math.PI) / 180;

    // Clock hour numeral at r=806
    const hx = cx + Math.cos(rad) * 806;
    const hy = cy + Math.sin(rad) * 806;
    ctx.save();
    ctx.translate(hx, hy);
    ctx.fillStyle = '#E8F7FF';
    ctx.font = '600 32px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.fillText(`${sector.hour}:00`, 0, 0);
    ctx.restore();

    // Tangent bilingual zone labels at r=716 (EN) and r=632 (ES)
    const flipBottom = sector.centerDeg > 90 && sector.centerDeg < 270;
    const tangentRot = rad + Math.PI / 2 + (flipBottom ? Math.PI : 0);

    const drawCurvedLabel = (rLabel: number, text: string, color: string, font: string) => {
      const lx = cx + Math.cos(rad) * rLabel;
      const ly = cy + Math.sin(rad) * rLabel;
      ctx.save();
      ctx.translate(lx, ly);
      ctx.rotate(tangentRot);
      ctx.fillStyle = color;
      ctx.font = font;
      ctx.fillText(text, 0, 0);
      ctx.restore();
    };

    const shortEn = sector.labelEn.split('/')[0].trim();
    const shortFa = sector.labelFa.split('/')[0].trim();
    drawCurvedLabel(718, shortEn, 'rgba(140, 232, 255, 0.88)', '600 18px ui-sans-serif, system-ui, sans-serif');
    drawCurvedLabel(632, shortFa, 'rgba(216, 189, 134, 0.86)', '500 18px Vazirmatn, Tahoma, system-ui, sans-serif');
  }

  // Central iris photo inside r = 580px
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, photoR, 0, Math.PI * 2);
  ctx.clip();

  if (fallbackIrisImage && fallbackIrisImage.naturalWidth > 0) {
    // Analytically scale the existing supplied blue iris photo so its visible circle fills r = 580px cleanly
    const bounds = DEFAULT_IRIS_CIRCLE_BOUNDS;
    const srcW = fallbackIrisImage.naturalWidth;
    const srcH = fallbackIrisImage.naturalHeight;
    const srcIrisR = bounds.irisOuterR * Math.min(srcW, srcH);
    const scale = photoR / Math.max(1, srcIrisR);
    const drawW = srcW * scale;
    const drawH = srcH * scale;
    const drawX = cx - bounds.irisCx * drawW;
    const drawY = cy - bounds.irisCy * drawH;
    ctx.fillStyle = '#04090E';
    ctx.fillRect(cx - photoR, cy - photoR, photoR * 2, photoR * 2);
    ctx.drawImage(fallbackIrisImage, drawX, drawY, drawW, drawH);
  } else {
    // Clean deep obsidian-cyan gradient placeholder while irisStill decodes
    const g = ctx.createRadialGradient(cx, cy, 90, cx, cy, photoR);
    g.addColorStop(0, '#04080D');
    g.addColorStop(0.26, '#050B12');
    g.addColorStop(0.45, '#1D5E82');
    g.addColorStop(0.78, '#133C59');
    g.addColorStop(1, '#071724');
    ctx.fillStyle = g;
    ctx.fillRect(cx - photoR, cy - photoR, photoR * 2, photoR * 2);
  }
  ctx.restore();

  ctx.restore();
  return canvas;
}

/**
 * Extracts a clean 512x512 RGBA canvas containing ONLY the central circular iris photo
 * (strictly excluding atlas rings, clock numerals, labels, and UI overlays) for accurate
 * local pixel photometry and 4x loupe magnification.
 */
export function renderCleanCentralIrisCanvas(params: {
  sourceKind: 'reference' | 'upload' | 'infrared';
  atlasPlateSource: HTMLImageElement | HTMLCanvasElement | null;
  customIrisImage: HTMLImageElement | null;
  framing?: CustomIrisFraming;
  size?: number;
}): {
  canvas: HTMLCanvasElement;
  rgba: Uint8ClampedArray;
  width: number;
  height: number;
} | null {
  const outSize = params.size ?? 512;
  const canvas = document.createElement('canvas');
  canvas.width = outSize;
  canvas.height = outSize;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return null;

  ctx.clearRect(0, 0, outSize, outSize);
  ctx.save();
  ctx.beginPath();
  ctx.arc(outSize * 0.5, outSize * 0.5, outSize * 0.5, 0, Math.PI * 2);
  ctx.clip();

  if (params.sourceKind !== 'reference' && params.customIrisImage) {
    const img = params.customIrisImage;
    const nw = Math.max(1, img.naturalWidth);
    const nh = Math.max(1, img.naturalHeight);
    const aspect = nw / nh;
    const f = clampFraming(params.framing ?? DEFAULT_CUSTOM_IRIS_FRAMING);

    // Match the exact shader cover-fit + offset + scale transform:
    // u = 0.5 + ((nx * 0.5) / scale - offsetX) * scaleX
    const baseW = aspect >= 1 ? outSize * aspect : outSize;
    const baseH = aspect < 1 ? outSize / aspect : outSize;
    const drawW = baseW * f.scale;
    const drawH = baseH * f.scale;
    const drawX = outSize * 0.5 - drawW * 0.5 + f.offsetX * outSize * f.scale;
    const drawY = outSize * 0.5 - drawH * 0.5 + f.offsetY * outSize * f.scale;
    ctx.drawImage(img, drawX, drawY, drawW, drawH);
  } else if (params.atlasPlateSource) {
    const src = params.atlasPlateSource;
    const srcW = src instanceof HTMLImageElement ? src.naturalWidth : src.width;
    const srcH = src instanceof HTMLImageElement ? src.naturalHeight : src.height;
    if (srcW <= 0 || srcH <= 0) return null;
    const sx = ((ATLAS_CENTER_PX.x - ATLAS_PHOTO_RADIUS_PX) / ATLAS_PLATE_SIZE) * srcW;
    const sy = ((ATLAS_CENTER_PX.y - ATLAS_PHOTO_RADIUS_PX) / ATLAS_PLATE_SIZE) * srcH;
    const sw = ((ATLAS_PHOTO_RADIUS_PX * 2) / ATLAS_PLATE_SIZE) * srcW;
    const sh = ((ATLAS_PHOTO_RADIUS_PX * 2) / ATLAS_PLATE_SIZE) * srcH;
    ctx.drawImage(src, sx, sy, sw, sh, 0, 0, outSize, outSize);
  } else {
    ctx.restore();
    return null;
  }

  ctx.restore();
  try {
    const data = ctx.getImageData(0, 0, outSize, outSize);
    return {
      canvas,
      rgba: data.data,
      width: outSize,
      height: outSize,
    };
  } catch {
    return null;
  }
}
