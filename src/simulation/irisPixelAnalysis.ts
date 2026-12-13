export const INTRO_VIDEO_ASPECT = 4 / 3; // 720 x 540
export const IRIS_STILL_NATURAL_SIZE = 2048; // 2048 x 2048
export const IRIS_PUPIL_CENTER_NORM = {
  x: 0.476,
  y: 0.495,
} as const;

/** Outer circular radius in stage UV [0..1] matching Optical Core outer housing footprint (0.478..0.492) */
export const OPTICAL_CORE_OUTER_RADIUS_NORM = 0.486;

/** Fallback visible iris circle bounds matching the supplied 2048x2048 blue iris photo */
export const DEFAULT_IRIS_CIRCLE_BOUNDS: IrisCircleBounds = {
  irisCx: 0.4736,
  irisCy: 0.4951,
  irisOuterR: 0.3183,
  minX: 0.1602,
  maxX: 0.7871,
  minY: 0.1719,
  maxY: 0.8184,
};

export interface IrisCircleBounds {
  irisCx: number;
  irisCy: number;
  irisOuterR: number;
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
}

export interface IrisTextureAlignment {
  /** Visible iris circle center in top-down normalized image space [0..1] */
  irisCenterX: number;
  irisCenterY: number;
  /** Visible iris outer radius in normalized image space [0..1] */
  irisOuterR: number;
  /** Scale factor mapping stage offset (stageImg - 0.5) to photo offset (imgCoord - irisCenter) */
  uvScale: number;
  /** Target outer circular radius in stage UV [0..1] matching Optical Core footprint */
  targetOuterR: number;
  /** Actual pupil center in top-down normalized stage coordinates [0..1] */
  pupilStageNormX: number;
  pupilStageNormY: number;
  /** Actual pupil center in 1000x1000 PrecisionSvgLayer coordinates */
  pupilSvgX: number;
  pupilSvgY: number;
  /** Actual pupil center in Three.js world [-1..1] coordinates (+Y up) */
  pupilWorldX: number;
  pupilWorldY: number;
}

export interface MediaBoxRect {
  left: number;
  top: number;
  width: number;
  height: number;
}

export interface PupilAnchorLayout {
  centerX: number;
  centerY: number;
  diameter: number;
}

export interface IrisRingAnalysisOptions {
  pupilXNorm?: number;
  pupilYNorm?: number;
  /** Inner iris ring sampling radius as a fraction of min(width, height) */
  innerRadiusNorm?: number;
  /** Outer iris ring sampling radius as a fraction of min(width, height) */
  outerRadiusNorm?: number;
  /** Luminance floor (0..255) below which pixels are treated as dark pupil/black margin */
  darkFloor?: number;
  /** Luminance ceiling (0..255) above which pixels are treated as specular glare */
  glareCeiling?: number;
  /** Number of radial luminance profile bins from pupil edge to outer iris limbus */
  radialBins?: number;
}

export interface IrisRingPhotometricMeasurement {
  sampleCount: number;
  glareExcludedCount: number;
  meanRgb: { r: number; g: number; b: number };
  meanHex: string;
  meanHsl: { h: number; s: number; l: number };
  meanLuminancePct: number;
  brightnessSpreadPct: number;
  luminanceP10Pct: number;
  luminanceP90Pct: number;
  contrastSpanPct: number;
  innerRingLuminancePct: number;
  outerRingLuminancePct: number;
  /** Real locally measured radial luminance profile (0..100%) from pupil edge to outer iris edge */
  radialLuminanceProfile: number[];
  radialProfileMinPct: number;
  radialProfileMaxPct: number;
  analyzedWidth: number;
  analyzedHeight: number;
}

/**
 * Computes the exact centered object-fit: contain rectangle for media of natural
 * dimensions (naturalW x naturalH) inside a container (containerW x containerH).
 */
export function computeContainedBox(
  containerW: number,
  containerH: number,
  naturalW: number,
  naturalH: number,
): MediaBoxRect {
  const safeCW = Math.max(0, containerW);
  const safeCH = Math.max(0, containerH);
  const safeNW = Math.max(1, naturalW);
  const safeNH = Math.max(1, naturalH);

  if (safeCW === 0 || safeCH === 0) {
    return { left: 0, top: 0, width: 0, height: 0 };
  }

  const containerAspect = safeCW / safeCH;
  const mediaAspect = safeNW / safeNH;

  let width: number;
  let height: number;
  if (mediaAspect > containerAspect) {
    width = safeCW;
    height = safeCW / mediaAspect;
  } else {
    height = safeCH;
    width = safeCH * mediaAspect;
  }

  return {
    left: (safeCW - width) / 2,
    top: (safeCH - height) / 2,
    width,
    height,
  };
}

/**
 * Computes matched centered boxes for the 4:3 intro video and 1:1 iris photograph
 * on the same full-viewport black stage so canvas center and apparent iris size
 * match closely without cropping either asset.
 */
export function computeMatchedStageBoxes(
  stageW: number,
  stageH: number,
  videoNaturalW = 720,
  videoNaturalH = 540,
  stillNaturalW = IRIS_STILL_NATURAL_SIZE,
  stillNaturalH = IRIS_STILL_NATURAL_SIZE,
): { videoBox: MediaBoxRect; stillBox: MediaBoxRect } {
  const videoBox = computeContainedBox(stageW, stageH, videoNaturalW, videoNaturalH);
  // Match the square still's vertical span to the 4:3 video's rendered height so the
  // circular iris aligns closely in apparent scale and center across both stages.
  const targetStillSpan = Math.min(stageW, stageH, videoBox.height);
  const stillBox = computeContainedBox(
    targetStillSpan,
    targetStillSpan,
    stillNaturalW,
    stillNaturalH,
  );
  // Re-center stillBox inside the full stage coordinates
  return {
    videoBox,
    stillBox: {
      left: (stageW - stillBox.width) / 2,
      top: (stageH - stillBox.height) / 2,
      width: stillBox.width,
      height: stillBox.height,
    },
  };
}

/**
 * Derives the exact pupil button center (px) and accessible diameter (px) from the
 * displayed image box so it stays anchored to (47.6%, 49.5%) of the bitmap at any viewport size.
 */
export function computePupilAnchor(
  displayedImageBox: MediaBoxRect,
  pupilXNorm = IRIS_PUPIL_CENTER_NORM.x,
  pupilYNorm = IRIS_PUPIL_CENTER_NORM.y,
): PupilAnchorLayout {
  const centerX = displayedImageBox.left + displayedImageBox.width * pupilXNorm;
  const centerY = displayedImageBox.top + displayedImageBox.height * pupilYNorm;
  const minSide = Math.min(displayedImageBox.width, displayedImageBox.height);
  // Keep visually proportional to the dark pupil aperture (~13.5% of the 2048px frame)
  // while guaranteeing at least 44px hit diameter for pointer/touch accessibility.
  const diameter = Math.max(44, Math.min(112, Math.round(minSide * 0.138)));
  return { centerX, centerY, diameter };
}

function clampByte(n: number): number {
  return Math.max(0, Math.min(255, Math.round(n)));
}

export function rgbToHex(r: number, g: number, b: number): string {
  const hex = (v: number) => clampByte(v).toString(16).padStart(2, '0').toUpperCase();
  return `#${hex(r)}${hex(g)}${hex(b)}`;
}

export function rgbToHsl(r: number, g: number, b: number): { h: number; s: number; l: number } {
  const rn = Math.max(0, Math.min(1, r / 255));
  const gn = Math.max(0, Math.min(1, g / 255));
  const bn = Math.max(0, Math.min(1, b / 255));

  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const delta = max - min;
  const l = (max + min) / 2;

  let h = 0;
  let s = 0;
  if (delta > 1e-6) {
    s = l > 0.5 ? delta / (2 - max - min) : delta / (max + min);
    if (max === rn) {
      h = ((gn - bn) / delta + (gn < bn ? 6 : 0)) * 60;
    } else if (max === gn) {
      h = ((bn - rn) / delta + 2) * 60;
    } else {
      h = ((rn - gn) / delta + 4) * 60;
    }
  }

  return {
    h: Math.round(h) % 360,
    s: Math.round(s * 100),
    l: Math.round(l * 100),
  };
}

/**
 * Analytically detects the visible circular iris bounds inside a bitmap with black margins.
 * Uses illuminated pixel bounding geometry (Rec. 709 luminance > threshold) so asymmetric black
 * margins are trimmed analytically without cropping the iris itself.
 */
export function detectIrisCircleBounds(
  rgba: Uint8ClampedArray,
  width: number,
  height: number,
  luminanceThreshold = 18,
): IrisCircleBounds | null {
  if (width <= 0 || height <= 0 || rgba.length < width * height * 4) {
    return null;
  }

  let minX = width;
  let maxX = -1;
  let minY = height;
  let maxY = -1;
  let count = 0;

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const idx = (y * width + x) * 4;
      if (rgba[idx + 3] < 128) continue;
      const lum = 0.2126 * rgba[idx] + 0.7152 * rgba[idx + 1] + 0.0722 * rgba[idx + 2];
      if (lum > luminanceThreshold) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
        count++;
      }
    }
  }

  if (count < 32 || maxX <= minX || maxY <= minY) {
    return null;
  }

  const nMinX = minX / width;
  const nMaxX = maxX / width;
  const nMinY = minY / height;
  const nMaxY = maxY / height;
  const rx = (nMaxX - nMinX) * 0.5;
  const ry = (nMaxY - nMinY) * 0.5;
  const irisOuterR = Math.max(0.05, Math.min(0.5, (rx + ry) * 0.5));

  return {
    irisCx: (nMinX + nMaxX) * 0.5,
    irisCy: (nMinY + nMaxY) * 0.5,
    irisOuterR,
    minX: nMinX,
    maxX: nMaxX,
    minY: nMinY,
    maxY: nMaxY,
  };
}

/**
 * Computes exact UV alignment and pupil stage coordinates so the visible iris circle
 * fills the centered Optical Core footprint (targetOuterR) while keeping the bitmap's
 * off-center pupil mathematically locked to its exact photograph coordinates.
 */
export function computeIrisTextureAlignment(
  bounds: IrisCircleBounds = DEFAULT_IRIS_CIRCLE_BOUNDS,
  pupilXNorm = IRIS_PUPIL_CENTER_NORM.x,
  pupilYNorm = IRIS_PUPIL_CENTER_NORM.y,
  targetOuterR = OPTICAL_CORE_OUTER_RADIUS_NORM,
): IrisTextureAlignment {
  const safeOuterR = Math.max(0.05, Math.min(0.5, bounds.irisOuterR));
  const safeTargetR = Math.max(0.1, Math.min(0.495, targetOuterR));
  const uvScale = safeOuterR / safeTargetR;

  const pupilStageNormX = 0.5 + (pupilXNorm - bounds.irisCx) / uvScale;
  const pupilStageNormY = 0.5 + (pupilYNorm - bounds.irisCy) / uvScale;

  return {
    irisCenterX: bounds.irisCx,
    irisCenterY: bounds.irisCy,
    irisOuterR: safeOuterR,
    uvScale,
    targetOuterR: safeTargetR,
    pupilStageNormX,
    pupilStageNormY,
    pupilSvgX: pupilStageNormX * 1000,
    pupilSvgY: pupilStageNormY * 1000,
    pupilWorldX: (pupilStageNormX - 0.5) * 2.0,
    pupilWorldY: (0.5 - pupilStageNormY) * 2.0,
  };
}

/**
 * Pure local visual pixel analysis of an RGBA iris bitmap.
 * Computes genuine non-medical photometric measurements and a real radial luminance profile
 * across an annular iris ring centered around the pupil coordinates (default x=47.6%, y=49.5%).
 */
export function analyzeIrisRingPixels(
  rgba: Uint8ClampedArray,
  width: number,
  height: number,
  options: IrisRingAnalysisOptions = {},
): IrisRingPhotometricMeasurement | null {
  if (width <= 0 || height <= 0 || rgba.length < width * height * 4) {
    return null;
  }

  const pupilXNorm = options.pupilXNorm ?? IRIS_PUPIL_CENTER_NORM.x;
  const pupilYNorm = options.pupilYNorm ?? IRIS_PUPIL_CENTER_NORM.y;
  const innerRadiusNorm = options.innerRadiusNorm ?? 0.095;
  const outerRadiusNorm = options.outerRadiusNorm ?? 0.305;
  const darkFloor = options.darkFloor ?? 10;
  const glareCeiling = options.glareCeiling ?? 246;
  const radialBins = Math.max(8, Math.min(64, Math.round(options.radialBins ?? 36)));

  const cx = width * pupilXNorm;
  const cy = height * pupilYNorm;
  const baseSpan = Math.min(width, height);
  const rInner = baseSpan * innerRadiusNorm;
  const rOuter = baseSpan * outerRadiusNorm;
  const rSpan = Math.max(1e-4, rOuter - rInner);
  const rMid = (rInner + rOuter) * 0.5;
  const rInnerSq = rInner * rInner;
  const rOuterSq = rOuter * rOuter;
  const rMidSq = rMid * rMid;

  const xMin = Math.max(0, Math.floor(cx - rOuter));
  const xMax = Math.min(width - 1, Math.ceil(cx + rOuter));
  const yMin = Math.max(0, Math.floor(cy - rOuter));
  const yMax = Math.min(height - 1, Math.ceil(cy + rOuter));

  let sumR = 0;
  let sumG = 0;
  let sumB = 0;
  let sumLum = 0;
  let sumLumSq = 0;
  let sampleCount = 0;
  let glareExcludedCount = 0;

  let innerLumSum = 0;
  let innerCount = 0;
  let outerLumSum = 0;
  let outerCount = 0;

  // 256-bin luminance histogram for exact P10 / P90 brightness spread without sorting millions of values
  const lumHistogram = new Uint32Array(256);
  // Radial luminance accumulators from pupil edge (bin 0) to outer iris edge (bin radialBins - 1)
  const radialLumSum = new Float64Array(radialBins);
  const radialLumCount = new Uint32Array(radialBins);

  for (let y = yMin; y <= yMax; y++) {
    const dy = y - cy;
    const dySq = dy * dy;
    for (let x = xMin; x <= xMax; x++) {
      const dx = x - cx;
      const distSq = dx * dx + dySq;
      if (distSq < rInnerSq || distSq > rOuterSq) continue;

      const idx = (y * width + x) * 4;
      const a = rgba[idx + 3];
      if (a < 128) continue;

      const r = rgba[idx];
      const g = rgba[idx + 1];
      const b = rgba[idx + 2];
      // Rec. 709 relative luminance in 0..255
      const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;

      if (lum < darkFloor) continue;
      if (lum > glareCeiling) {
        glareExcludedCount++;
        continue;
      }

      sumR += r;
      sumG += g;
      sumB += b;
      sumLum += lum;
      sumLumSq += lum * lum;
      sampleCount++;

      const lumBin = Math.max(0, Math.min(255, Math.round(lum)));
      lumHistogram[lumBin]++;

      const dist = Math.sqrt(distSq);
      const rBin = Math.max(
        0,
        Math.min(radialBins - 1, Math.floor(((dist - rInner) / rSpan) * radialBins)),
      );
      radialLumSum[rBin] += lum;
      radialLumCount[rBin]++;

      if (distSq < rMidSq) {
        innerLumSum += lum;
        innerCount++;
      } else {
        outerLumSum += lum;
        outerCount++;
      }
    }
  }

  if (sampleCount === 0) {
    return null;
  }

  const meanR = clampByte(sumR / sampleCount);
  const meanG = clampByte(sumG / sampleCount);
  const meanB = clampByte(sumB / sampleCount);
  const meanLum = sumLum / sampleCount;
  const varianceLum = Math.max(0, sumLumSq / sampleCount - meanLum * meanLum);
  const stdDevLum = Math.sqrt(varianceLum);

  const percentileBin = (fraction: number): number => {
    const target = Math.max(1, Math.ceil(sampleCount * fraction));
    let running = 0;
    for (let i = 0; i < 256; i++) {
      running += lumHistogram[i];
      if (running >= target) return i;
    }
    return 255;
  };

  const p10Bin = percentileBin(0.1);
  const p90Bin = percentileBin(0.9);

  const toPct = (v255: number) => Number(((v255 / 255) * 100).toFixed(1));
  const p10Pct = toPct(p10Bin);
  const p90Pct = toPct(p90Bin);
  const meanLumPct = toPct(meanLum);

  // Build clean radial luminance profile (0..100%), filling any sparse bin from nearest populated bin
  const rawProfile: (number | null)[] = new Array(radialBins).fill(null);
  for (let i = 0; i < radialBins; i++) {
    if (radialLumCount[i] > 0) {
      rawProfile[i] = toPct(radialLumSum[i] / radialLumCount[i]);
    }
  }
  const radialLuminanceProfile: number[] = rawProfile.map((val, idx) => {
    if (val !== null) return val;
    for (let offset = 1; offset < radialBins; offset++) {
      const left = idx - offset >= 0 ? rawProfile[idx - offset] : null;
      const right = idx + offset < radialBins ? rawProfile[idx + offset] : null;
      if (left !== null && right !== null) return Number(((left + right) * 0.5).toFixed(1));
      if (left !== null) return left;
      if (right !== null) return right;
    }
    return meanLumPct;
  });

  let radialProfileMinPct = radialLuminanceProfile[0] ?? meanLumPct;
  let radialProfileMaxPct = radialLuminanceProfile[0] ?? meanLumPct;
  for (const v of radialLuminanceProfile) {
    if (v < radialProfileMinPct) radialProfileMinPct = v;
    if (v > radialProfileMaxPct) radialProfileMaxPct = v;
  }

  return {
    sampleCount,
    glareExcludedCount,
    meanRgb: { r: meanR, g: meanG, b: meanB },
    meanHex: rgbToHex(meanR, meanG, meanB),
    meanHsl: rgbToHsl(meanR, meanG, meanB),
    meanLuminancePct: meanLumPct,
    brightnessSpreadPct: toPct(stdDevLum),
    luminanceP10Pct: p10Pct,
    luminanceP90Pct: p90Pct,
    contrastSpanPct: Number(Math.max(0, p90Pct - p10Pct).toFixed(1)),
    innerRingLuminancePct: innerCount > 0 ? toPct(innerLumSum / innerCount) : meanLumPct,
    outerRingLuminancePct: outerCount > 0 ? toPct(outerLumSum / outerCount) : meanLumPct,
    radialLuminanceProfile,
    radialProfileMinPct,
    radialProfileMaxPct,
    analyzedWidth: width,
    analyzedHeight: height,
  };
}
