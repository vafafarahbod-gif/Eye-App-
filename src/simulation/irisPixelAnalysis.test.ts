import test from 'node:test';
import assert from 'node:assert/strict';
import {
  analyzeIrisRingPixels,
  computeContainedBox,
  computeIrisTextureAlignment,
  computeMatchedStageBoxes,
  computePupilAnchor,
  detectIrisCircleBounds,
  IRIS_PUPIL_CENTER_NORM,
  OPTICAL_CORE_OUTER_RADIUS_NORM,
  rgbToHex,
  rgbToHsl,
} from './irisPixelAnalysis';

test('computeMatchedStageBoxes preserves 4:3 video and centers 1:1 still with matched vertical span', () => {
  // Desktop 1440x900
  const desktop = computeMatchedStageBoxes(1440, 900);
  assert.equal(desktop.videoBox.width, 1200);
  assert.equal(desktop.videoBox.height, 900);
  assert.equal(desktop.videoBox.left, 120);
  assert.equal(desktop.videoBox.top, 0);

  assert.equal(desktop.stillBox.width, 900);
  assert.equal(desktop.stillBox.height, 900);
  assert.equal(desktop.stillBox.left, 270);
  assert.equal(desktop.stillBox.top, 0);

  // Exact same stage center (720, 450)
  assert.equal(desktop.videoBox.left + desktop.videoBox.width / 2, 720);
  assert.equal(desktop.stillBox.left + desktop.stillBox.width / 2, 720);

  // Mobile portrait 390x844
  const mobile = computeMatchedStageBoxes(390, 844);
  assert.equal(mobile.videoBox.width, 390);
  assert.equal(mobile.videoBox.height, 292.5);
  assert.equal(mobile.stillBox.width, 292.5);
  assert.equal(mobile.stillBox.height, 292.5);
  assert.equal(mobile.stillBox.left + mobile.stillBox.width / 2, 195);
  assert.equal(mobile.stillBox.top + mobile.stillBox.height / 2, 422);
});

test('computePupilAnchor tracks (47.6%, 49.5%) of the displayed image box at any viewport size', () => {
  const box = computeContainedBox(1440, 900, 2048, 2048);
  const anchor = computePupilAnchor(box);
  assert.ok(Math.abs(anchor.centerX - (270 + 900 * IRIS_PUPIL_CENTER_NORM.x)) < 0.001);
  assert.ok(Math.abs(anchor.centerY - 900 * IRIS_PUPIL_CENTER_NORM.y) < 0.001);
  assert.ok(anchor.diameter >= 44 && anchor.diameter <= 112);

  // Narrow mobile still box still preserves accessible minimum diameter >= 44px
  const mobileStill = computeMatchedStageBoxes(390, 844).stillBox;
  const mobileAnchor = computePupilAnchor(mobileStill);
  assert.ok(
    Math.abs(mobileAnchor.centerX - (mobileStill.left + mobileStill.width * 0.476)) < 0.001,
  );
  assert.ok(
    Math.abs(mobileAnchor.centerY - (mobileStill.top + mobileStill.height * 0.495)) < 0.001,
  );
  assert.ok(mobileAnchor.diameter >= 44);
});

test('detectIrisCircleBounds and computeIrisTextureAlignment analytically compensate black margins and off-center pupil', () => {
  const size = 256;
  const rgba = new Uint8ClampedArray(size * size * 4);
  const trueCx = 0.465;
  const trueCy = 0.51;
  const trueR = 0.31;

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const idx = (y * size + x) * 4;
      const dist = Math.hypot(x / size - trueCx, y / size - trueCy);
      rgba[idx + 3] = 255;
      if (dist <= trueR && dist >= 0.07) {
        rgba[idx] = 64;
        rgba[idx + 1] = 148;
        rgba[idx + 2] = 212;
      } else {
        rgba[idx] = 2;
        rgba[idx + 1] = 2;
        rgba[idx + 2] = 3;
      }
    }
  }

  const bounds = detectIrisCircleBounds(rgba, size, size);
  assert.ok(bounds !== null);
  assert.ok(Math.abs(bounds.irisCx - trueCx) < 0.01, `irisCx mismatch: ${bounds.irisCx}`);
  assert.ok(Math.abs(bounds.irisCy - trueCy) < 0.01, `irisCy mismatch: ${bounds.irisCy}`);
  assert.ok(Math.abs(bounds.irisOuterR - trueR) < 0.01, `irisOuterR mismatch: ${bounds.irisOuterR}`);

  const pupilX = 0.476;
  const pupilY = 0.495;
  const align = computeIrisTextureAlignment(bounds, pupilX, pupilY, OPTICAL_CORE_OUTER_RADIUS_NORM);

  // Verify shader inverse UV mapping round-trips stage pupil coordinate back to exact bitmap pupil coordinate
  const sampledImgX = align.irisCenterX + (align.pupilStageNormX - 0.5) * align.uvScale;
  const sampledImgY = align.irisCenterY + (align.pupilStageNormY - 0.5) * align.uvScale;
  assert.ok(Math.abs(sampledImgX - pupilX) < 1e-6);
  assert.ok(Math.abs(sampledImgY - pupilY) < 1e-6);

  // Verify world & SVG coordinate consistency (+Y up in world, +Y down in SVG)
  assert.ok(Math.abs(align.pupilSvgX - align.pupilStageNormX * 1000) < 1e-6);
  assert.ok(Math.abs(align.pupilSvgY - align.pupilStageNormY * 1000) < 1e-6);
  assert.ok(Math.abs(align.pupilWorldX - (align.pupilStageNormX - 0.5) * 2) < 1e-6);
  assert.ok(Math.abs(align.pupilWorldY - (0.5 - align.pupilStageNormY) * 2) < 1e-6);
});

test('analyzeIrisRingPixels computes real mean color, hue, luminance, brightness spread, and radial luminance profile', () => {
  const size = 200;
  const rgba = new Uint8ClampedArray(size * size * 4);
  const cx = size * IRIS_PUPIL_CENTER_NORM.x;
  const cy = size * IRIS_PUPIL_CENTER_NORM.y;

  // Synthesize a clean blue iris bitmap:
  // - Dark black margin outside r > 0.34
  // - Dark pupil inside r < 0.09
  // - Brighter cyan-blue inner collarette (r in [0.095, 0.20])
  // - Deeper slate-blue outer stroma (r in [0.20, 0.31])
  // - One small white specular highlight dot to verify glare exclusion
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const idx = (y * size + x) * 4;
      const distNorm = Math.hypot(x - cx, y - cy) / size;
      rgba[idx + 3] = 255;

      if (distNorm < 0.09 || distNorm > 0.34) {
        rgba[idx] = 2;
        rgba[idx + 1] = 3;
        rgba[idx + 2] = 5;
      } else if (
        x >= Math.round(cx + 24) &&
        x <= Math.round(cx + 27) &&
        y >= Math.round(cy - 18) &&
        y <= Math.round(cy - 15)
      ) {
        // Pure white specular highlight
        rgba[idx] = 255;
        rgba[idx + 1] = 255;
        rgba[idx + 2] = 255;
      } else if (distNorm < 0.2) {
        // Inner ring: brighter icy cyan-blue
        rgba[idx] = 90;
        rgba[idx + 1] = 170;
        rgba[idx + 2] = 220;
      } else {
        // Outer ring: deeper blue
        rgba[idx] = 35;
        rgba[idx + 1] = 95;
        rgba[idx + 2] = 155;
      }
    }
  }

  const res = analyzeIrisRingPixels(rgba, size, size);
  assert.ok(res !== null);
  assert.ok(res.sampleCount > 4000, `Expected substantial iris ring samples, got ${res.sampleCount}`);
  assert.ok(res.glareExcludedCount >= 16, `Expected glare exclusion >= 16, got ${res.glareExcludedCount}`);

  // Blue channel must dominate red and green
  assert.ok(res.meanRgb.b > res.meanRgb.g && res.meanRgb.g > res.meanRgb.r);
  assert.equal(res.meanHex, rgbToHex(res.meanRgb.r, res.meanRgb.g, res.meanRgb.b));
  // Hue should sit cleanly in the blue-cyan range (195..220 deg)
  assert.ok(res.meanHsl.h >= 195 && res.meanHsl.h <= 220, `Unexpected hue ${res.meanHsl.h}`);
  // Inner ring was synthesized brighter than outer ring
  assert.ok(res.innerRingLuminancePct > res.outerRingLuminancePct + 15);
  // Brightness spread (std dev) and P90-P10 contrast span must reflect real two-zone variance
  assert.ok(res.brightnessSpreadPct > 5);
  assert.ok(res.contrastSpanPct > 20);
  assert.equal(res.luminanceP90Pct - res.luminanceP10Pct >= 0, true);

  // Radial luminance profile: 36 bins dropping from inner collarette to outer stroma
  assert.equal(res.radialLuminanceProfile.length, 36);
  assert.ok(res.radialLuminanceProfile[2] > res.radialLuminanceProfile[30] + 15);
  assert.ok(res.radialProfileMaxPct > res.radialProfileMinPct + 15);
});

test('analyzeIrisRingPixels returns null for empty or completely black frames', () => {
  assert.equal(analyzeIrisRingPixels(new Uint8ClampedArray(0), 0, 0), null);
  const allBlack = new Uint8ClampedArray(64 * 64 * 4);
  for (let i = 3; i < allBlack.length; i += 4) allBlack[i] = 255;
  assert.equal(analyzeIrisRingPixels(allBlack, 64, 64), null);
});

test('rgbToHsl converts pure blue accurately', () => {
  assert.deepEqual(rgbToHsl(0, 128, 255), { h: 210, s: 100, l: 50 });
});
