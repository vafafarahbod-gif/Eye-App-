import { forwardRef, useImperativeHandle, useRef, useState } from 'react';
import {
  ChartLanguageMode,
  CLINICAL_SECTORS,
  ImagingModeId,
  INNER_COLLARETTE_ARCS,
} from '../simulation/iridologyClinical';
import {
  ATLAS_STAGE_OUTER_RADIUS_NORM,
  ATLAS_STAGE_PHOTO_RADIUS_NORM,
  IRIS_RING_ZONES,
  IrisAnnotation,
  irisNormToStageNorm,
  IrisPointNorm,
  IrisToolMode,
} from '../simulation/irisAtlasGeometry';
import { computeShortestAngleDeltaDeg } from '../simulation/outerRingPhysics';
import { EngineFrameSnapshot } from '../webgl/OpticalCoreEngine';

export interface IridologyStageOverlayHandle {
  updateFrame: (snapshot: EngineFrameSnapshot) => void;
  setAnnulusAngle: (angleDeg: number) => void;
  focusAnalyzeButton: () => void;
}

interface IridologyStageOverlayProps {
  /** Preserved Iris Button state */
  coreActive: boolean;
  irisHovered: boolean;
  analysisOpen: boolean;
  /** Clinical chart state */
  selectedSectorHour: number;
  overlayOpacityPct: number; // 0..100
  chartLanguage: ChartLanguageMode;
  imagingMode: ImagingModeId;
  activeTool: IrisToolMode;
  nerveRingsEnabled: boolean;
  activeAlertEnabled: boolean;
  lacunaeOverlayEnabled: boolean;
  annotations: IrisAnnotation[];
  selectedAnnotationId: string | null;
  pendingCaliperP1: IrisPointNorm | null;
  /** Preserved Iris Button exact handlers */
  onAnalyzeIrisClick: () => void;
  onIrisPupilHover: (hovered: boolean) => void;
  onIrisPupilPress: () => void;
  onIrisPupilRelease: () => void;
  /** Independent outer graduated annulus tangential drag handlers */
  onBeginAnnulusDrag: () => void;
  onDragAnnulusBy: (deltaDeg: number, dtSec: number) => void;
  onEndAnnulusDrag: () => void;
  /** Chart & tool handlers */
  onSelectSectorHour: (hour: number) => void;
  onSelectAnnotation: (id: string) => void;
  onIrisToolClick: (point: IrisPointNorm) => void;
  onIrisLacunaeDraw: (center: IrisPointNorm, rx: number, ry: number) => void;
  onIrisLoupeMove: (point: IrisPointNorm | null, clientX: number, clientY: number) => void;
}

function polarToCartesian(cx: number, cy: number, r: number, degFrom12: number) {
  const rad = ((degFrom12 - 90) * Math.PI) / 180;
  return {
    x: cx + Math.cos(rad) * r,
    y: cy + Math.sin(rad) * r,
  };
}

function buildWedgePath(
  cx: number,
  cy: number,
  rInner: number,
  rOuter: number,
  startDeg: number,
  endDeg: number,
): string {
  const p1Out = polarToCartesian(cx, cy, rOuter, startDeg);
  const p2Out = polarToCartesian(cx, cy, rOuter, endDeg);
  const p2In = polarToCartesian(cx, cy, rInner, endDeg);
  const p1In = polarToCartesian(cx, cy, rInner, startDeg);
  return `M ${p1Out.x.toFixed(2)} ${p1Out.y.toFixed(2)} A ${rOuter} ${rOuter} 0 0 1 ${p2Out.x.toFixed(2)} ${p2Out.y.toFixed(2)} L ${p2In.x.toFixed(2)} ${p2In.y.toFixed(2)} A ${rInner} ${rInner} 0 0 0 ${p1In.x.toFixed(2)} ${p1In.y.toFixed(2)} Z`;
}

function buildAnnulusPath(cx: number, cy: number, rInner: number, rOuter: number): string {
  return `M ${cx} ${cy - rOuter} A ${rOuter} ${rOuter} 0 1 0 ${cx} ${cy + rOuter} A ${rOuter} ${rOuter} 0 1 0 ${cx} ${cy - rOuter} Z M ${cx} ${cy - rInner} A ${rInner} ${rInner} 0 1 1 ${cx} ${cy + rInner} A ${rInner} ${rInner} 0 1 1 ${cx} ${cy - rInner} Z`;
}

function buildTextArcPath(
  cx: number,
  cy: number,
  r: number,
  startDeg: number,
  endDeg: number,
  reverse: boolean,
): string {
  const aStart = reverse ? endDeg : startDeg;
  const aEnd = reverse ? startDeg : endDeg;
  const p1 = polarToCartesian(cx, cy, r, aStart);
  const p2 = polarToCartesian(cx, cy, r, aEnd);
  const sweepFlag = reverse ? 0 : 1;
  return `M ${p1.x.toFixed(2)} ${p1.y.toFixed(2)} A ${r} ${r} 0 0 ${sweepFlag} ${p2.x.toFixed(2)} ${p2.y.toFixed(2)}`;
}

export const IridologyStageOverlay = forwardRef<
  IridologyStageOverlayHandle,
  IridologyStageOverlayProps
>(function IridologyStageOverlay(
  {
    coreActive,
    irisHovered,
    analysisOpen,
    selectedSectorHour,
    overlayOpacityPct,
    chartLanguage,
    imagingMode,
    activeTool,
    nerveRingsEnabled,
    activeAlertEnabled,
    lacunaeOverlayEnabled,
    annotations,
    selectedAnnotationId,
    pendingCaliperP1,
    onAnalyzeIrisClick,
    onIrisPupilHover,
    onIrisPupilPress,
    onIrisPupilRelease,
    onBeginAnnulusDrag,
    onDragAnnulusBy,
    onEndAnnulusDrag,
    onSelectSectorHour,
    onSelectAnnotation,
    onIrisToolClick,
    onIrisLacunaeDraw,
    onIrisLoupeMove,
  },
  ref,
) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const analyzeBtnRef = useRef<HTMLButtonElement | null>(null);
  const coreRingRef = useRef<SVGCircleElement | null>(null);
  const graduatedAnnulusRef = useRef<SVGGElement | null>(null);
  const [hoveredSectorHour, setHoveredSectorHour] = useState<number | null>(null);
  const [annulusDragging, setAnnulusDragging] = useState(false);
  const [caliperHoverPt, setCaliperHoverPt] = useState<IrisPointNorm | null>(null);
  const [lacunaeDraft, setLacunaeDraft] = useState<{
    start: IrisPointNorm;
    current: IrisPointNorm;
  } | null>(null);

  // Tangential outer-annulus drag state (supports direct bezel ring drag AND drag-from-sector without breaking sector clicks)
  const annulusDragRef = useRef<{
    pointerId: number | null;
    fromSector: boolean;
    engaged: boolean;
    startX: number;
    startY: number;
    lastAngleRad: number;
    lastTimeMs: number;
    suppressNextSectorClick: boolean;
  }>({
    pointerId: null,
    fromSector: false,
    engaged: false,
    startX: 0,
    startY: 0,
    lastAngleRad: 0,
    lastTimeMs: 0,
    suppressNextSectorClick: false,
  });

  useImperativeHandle(ref, () => ({
    updateFrame(snapshot: EngineFrameSnapshot) {
      if (coreRingRef.current) {
        const breath = snapshot.pupilBreathing ?? 0.5;
        const opacity =
          0.22 +
          snapshot.coreHoverBlend * 0.28 +
          snapshot.coreActiveBlend * (0.34 + 0.34 * breath) +
          snapshot.pulseStrength * 0.22;
        const radius =
          84 +
          snapshot.coreActiveBlend * (breath * 3.8) +
          snapshot.pulseStrength * 3.2;
        coreRingRef.current.style.opacity = Math.min(1, opacity).toFixed(3);
        coreRingRef.current.setAttribute('r', radius.toFixed(2));
      }
    },
    setAnnulusAngle(angleDeg: number) {
      if (graduatedAnnulusRef.current) {
        graduatedAnnulusRef.current.setAttribute(
          'transform',
          `rotate(${angleDeg.toFixed(3)} 500 500)`,
        );
        graduatedAnnulusRef.current.setAttribute('data-annulus-angle-deg', angleDeg.toFixed(2));
      }
    },
    focusAnalyzeButton() {
      analyzeBtnRef.current?.focus();
    },
  }));

  const photoRadiusSvg = ATLAS_STAGE_PHOTO_RADIUS_NORM * 1000; // ~309.33 in 1000x1000 stage coords
  const innerBandOuterR = 348; // Autonomic Nerve Ring band (309.33 .. 348)
  const sectorOuterR = 456; // 12 Bilingual Jensen clock sectors (348 .. 456)
  const annulusInnerR = 458; // Separate rotating graduated annulus inner bezel
  const annulusOuterR = 480; // Separate rotating graduated annulus outer bezel
  const degreeLabelR = 496; // Stationary perimeter degree numerals (0°..330°)
  const diameterPct = ATLAS_STAGE_PHOTO_RADIUS_NORM * 200; // ~61.87%
  const isDrawingOrLoupeTool = activeTool !== 'analyze';

  // Map Overlay Opacity slider (0..100%): smoothly fades ring fill while keeping crisp clinical text legible at default 45%
  const chartAlpha =
    overlayOpacityPct <= 1
      ? 0.04
      : Math.max(0.28, Math.min(1, 0.72 + (overlayOpacityPct / 100) * 0.28));
  const ringFillAlpha = (overlayOpacityPct / 100) * 0.65;

  const getPointerAngleRad = (clientX: number, clientY: number): number => {
    const rect = containerRef.current?.getBoundingClientRect();
    if (!rect) return 0;
    const cx = rect.left + rect.width * 0.5;
    const cy = rect.top + rect.height * 0.5;
    return Math.atan2(clientY - cy, clientX - cx);
  };

  const startTangentialDrag = (
    e: React.PointerEvent<SVGElement>,
    fromSector: boolean,
  ) => {
    if (e.button !== 0) return;
    e.stopPropagation();
    const angleRad = getPointerAngleRad(e.clientX, e.clientY);
    annulusDragRef.current = {
      pointerId: e.pointerId,
      fromSector,
      engaged: !fromSector,
      startX: e.clientX,
      startY: e.clientY,
      lastAngleRad: angleRad,
      lastTimeMs: performance.now(),
      suppressNextSectorClick: false,
    };
    e.currentTarget.setPointerCapture?.(e.pointerId);
    if (!fromSector) {
      setAnnulusDragging(true);
      onBeginAnnulusDrag();
    }
  };

  const moveTangentialDrag = (e: React.PointerEvent<SVGElement>) => {
    const drag = annulusDragRef.current;
    if (drag.pointerId !== e.pointerId) return;

    const nowMs = performance.now();
    const nextAngleRad = getPointerAngleRad(e.clientX, e.clientY);

    if (!drag.engaged) {
      const dist = Math.hypot(e.clientX - drag.startX, e.clientY - drag.startY);
      if (dist < 5) return;
      drag.engaged = true;
      drag.suppressNextSectorClick = true;
      drag.lastAngleRad = nextAngleRad;
      drag.lastTimeMs = nowMs;
      setAnnulusDragging(true);
      onBeginAnnulusDrag();
      return;
    }

    const deltaDeg = computeShortestAngleDeltaDeg(drag.lastAngleRad, nextAngleRad);
    const dtSec = Math.max(0.008, (nowMs - drag.lastTimeMs) / 1000);
    drag.lastAngleRad = nextAngleRad;
    drag.lastTimeMs = nowMs;
    if (Math.abs(deltaDeg) > 1e-4) {
      onDragAnnulusBy(deltaDeg, dtSec);
    }
  };

  const finishTangentialDrag = (e: React.PointerEvent<SVGElement>) => {
    const drag = annulusDragRef.current;
    if (drag.pointerId !== e.pointerId) return;
    const wasEngaged = drag.engaged;
    drag.pointerId = null;
    drag.engaged = false;
    e.currentTarget.releasePointerCapture?.(e.pointerId);
    if (wasEngaged) {
      setAnnulusDragging(false);
      onEndAnnulusDrag();
    }
  };

  const pointerEventToIrisNorm = (e: React.PointerEvent<HTMLElement>): IrisPointNorm => {
    const rect = e.currentTarget.getBoundingClientRect();
    const u = (e.clientX - rect.left) / Math.max(1, rect.width);
    const v = (e.clientY - rect.top) / Math.max(1, rect.height);
    const nx = (u - 0.5) * 2;
    const ny = (v - 0.5) * 2;
    const r = Math.hypot(nx, ny);
    if (r > 0.99) {
      return { nx: (nx / r) * 0.99, ny: (ny / r) * 0.99 };
    }
    return { nx, ny };
  };

  return (
    <div ref={containerRef} className="pointer-events-none absolute inset-0 h-full w-full">
      {/* =================================================================== */}
      {/* BILINGUAL CLINICAL IRIDOLOGY CHART + SEPARATE GRADUATED ANNULUS     */}
      {/* =================================================================== */}
      <svg
        viewBox="0 0 1000 1000"
        className="pointer-events-none relative z-10 h-full w-full overflow-visible"
        aria-label="Circular clinical iridology chart"
      >
        <defs>
          {INNER_COLLARETTE_ARCS.map((arc) => (
            <path
              key={arc.id}
              id={`collarette-path-${arc.id}`}
              d={buildTextArcPath(500, 500, 329, arc.startDeg, arc.endDeg, arc.flip)}
              fill="none"
            />
          ))}
        </defs>

        {/* Subtle Stationary Cardinal Axis Extension Hairlines (0°, 90°, 180°, 270°) */}
        <g opacity={(chartAlpha * 0.48).toFixed(2)} stroke="#7BA2BD" strokeWidth="0.9">
          <line x1="500" y1="-40" x2="500" y2="2" />
          <line x1="500" y1="998" x2="500" y2="1040" />
          <line x1="-60" y1="500" x2="2" y2="500" />
          <line x1="998" y1="500" x2="1060" y2="500" />
        </g>

        {/* Dial Ring Backdrop + Bilingual 12-Sector Jensen Chart (Stationary!) */}
        <g style={{ opacity: chartAlpha }}>
          {/* Semi-translucent dark clinical glass ring behind sectors */}
          <path
            d={buildAnnulusPath(500, 500, photoRadiusSvg, sectorOuterR)}
            fill={`rgba(13, 25, 39, ${(0.55 + ringFillAlpha * 0.42).toFixed(2)})`}
            fillRule="evenodd"
          />

          {/* =============================================================== */}
          {/* SEPARATE INDEPENDENTLY ROTATING GRADUATED ANNULUS (r=458..480)  */}
          {/* Rotates subtly at idle (respects prefers-reduced-motion) and    */}
          {/* responds to outer-dial wheel & tangential drag ONLY.            */}
          {/* =============================================================== */}
          <g
            ref={graduatedAnnulusRef}
            data-testid="graduated-dial-annulus"
            data-annulus-angle-deg="0.00"
            transform="rotate(0 500 500)"
          >
            {/* Subtle dark precision metallic track behind graduated ticks */}
            <path
              d={buildAnnulusPath(500, 500, annulusInnerR, annulusOuterR)}
              fill={annulusDragging ? 'rgba(22, 54, 78, 0.56)' : 'rgba(11, 24, 38, 0.46)'}
              fillRule="evenodd"
            />

            {/* Luminous Double Precision Bezel Hairlines */}
            <circle
              cx="500"
              cy="500"
              r={annulusInnerR + 0.8}
              fill="none"
              stroke={annulusDragging ? 'rgba(93, 213, 255, 0.85)' : 'rgba(125, 211, 252, 0.55)'}
              strokeWidth="1.2"
            />
            <circle
              cx="500"
              cy="500"
              r={annulusOuterR}
              fill="none"
              stroke={annulusDragging ? 'rgba(125, 211, 252, 0.82)' : 'rgba(147, 197, 223, 0.45)'}
              strokeWidth="1.2"
            />

            {/* Segmented Optical Core Orbital Calibration Arc */}
            <circle
              cx="500"
              cy="500"
              r={469}
              fill="none"
              stroke="rgba(56, 189, 248, 0.38)"
              strokeWidth="1.35"
              strokeDasharray="18 14 4 14"
            />

            {/* 180 Precision Degree Tick Marks on Rotating Annulus */}
            {Array.from({ length: 180 }).map((_, idx) => {
              const deg = idx * 2;
              const isCardinal = deg % 90 === 0;
              const isMajor30 = deg % 30 === 0;
              const isTen = deg % 10 === 0;
              const r1 = annulusInnerR + 1;
              const r2 = isCardinal
                ? annulusOuterR + 3
                : isMajor30
                  ? annulusOuterR
                  : isTen
                    ? annulusInnerR + 16
                    : annulusInnerR + 9;
              const p1 = polarToCartesian(500, 500, r1, deg);
              const p2 = polarToCartesian(500, 500, r2, deg);
              return (
                <line
                  key={`tick-${deg}`}
                  x1={p1.x.toFixed(1)}
                  y1={p1.y.toFixed(1)}
                  x2={p2.x.toFixed(1)}
                  y2={p2.y.toFixed(1)}
                  stroke={
                    isCardinal
                      ? '#F59E0B'
                      : isMajor30
                        ? '#7DD3FC'
                        : isTen
                          ? '#7EAAC5'
                          : '#4C708A'
                  }
                  strokeWidth={isCardinal ? '2.4' : isMajor30 ? '1.6' : isTen ? '1.15' : '0.75'}
                />
              );
            })}

            {/* 12 Precision Vernier Index Chevrons (every 30°) + 4 Amber Cardinal Pips */}
            {Array.from({ length: 12 }).map((_, idx) => {
              const deg = idx * 30;
              const isCardinal = deg % 90 === 0;
              const tip = polarToCartesian(500, 500, annulusInnerR + 2.5, deg);
              const left = polarToCartesian(500, 500, annulusInnerR + 10.5, deg - 0.95);
              const right = polarToCartesian(500, 500, annulusInnerR + 10.5, deg + 0.95);
              const pip = polarToCartesian(500, 500, annulusOuterR - 4.5, deg);
              return (
                <g key={`vernier-${deg}`}>
                  <polygon
                    points={`${tip.x.toFixed(1)},${tip.y.toFixed(1)} ${left.x.toFixed(1)},${left.y.toFixed(1)} ${right.x.toFixed(1)},${right.y.toFixed(1)}`}
                    fill={isCardinal ? '#FBBF24' : '#7DD3FC'}
                    opacity={isCardinal ? '0.96' : '0.75'}
                  />
                  {isCardinal && (
                    <circle
                      cx={pip.x.toFixed(1)}
                      cy={pip.y.toFixed(1)}
                      r="3.2"
                      fill="#FDE68A"
                      stroke="#08101A"
                      strokeWidth="0.9"
                    />
                  )}
                </g>
              );
            })}
          </g>

          {/* Interactive Tangential Drag Hit Ring over the Outer Graduated Annulus */}
          <path
            data-testid="graduated-annulus-hit-ring"
            d={buildAnnulusPath(500, 500, sectorOuterR, degreeLabelR + 6)}
            fill="transparent"
            fillRule="evenodd"
            pointerEvents="all"
            aria-label="Drag or scroll outer graduated bezel ring"
            onPointerDown={(e) => startTangentialDrag(e, false)}
            onPointerMove={moveTangentialDrag}
            onPointerUp={finishTangentialDrag}
            onPointerCancel={finishTangentialDrag}
            className="pointer-events-auto cursor-grab active:cursor-grabbing"
          />

          {/* Stationary 30° Perimeter Degree Reference Labels (0°, 30°, 60° ... 330°) */}
          <g data-testid="stationary-degree-labels">
            {Array.from({ length: 12 }).map((_, idx) => {
              const deg = idx * 30;
              const p = polarToCartesian(500, 500, degreeLabelR, deg);
              return (
                <text
                  key={`deg-${deg}`}
                  x={p.x.toFixed(1)}
                  y={p.y.toFixed(1)}
                  textAnchor="middle"
                  dominantBaseline="central"
                  fill="#C4D9E8"
                  fontSize="14.5"
                  fontWeight="500"
                  fontFamily="IBM Plex Mono, ui-monospace, monospace"
                  className="pointer-events-none select-none"
                >
                  {deg}°
                </text>
              );
            })}
          </g>

          {/* Stationary Concentric Ring Hairline Borders */}
          <circle
            cx="500"
            cy="500"
            r={sectorOuterR}
            fill="none"
            stroke="rgba(164, 205, 232, 0.62)"
            strokeWidth="1.5"
          />
          <circle
            cx="500"
            cy="500"
            r={innerBandOuterR}
            fill="none"
            stroke="rgba(138, 218, 255, 0.54)"
            strokeWidth="1.3"
          />
          <circle
            cx="500"
            cy="500"
            r={photoRadiusSvg}
            fill="none"
            stroke="rgba(125, 211, 252, 0.75)"
            strokeWidth="1.6"
          />

          {/* Stationary Inner Autonomic Nerve Ring Curved Bilingual Labels */}
          {INNER_COLLARETTE_ARCS.map((arc) => {
            const text =
              chartLanguage === 'en'
                ? arc.textEn
                : chartLanguage === 'fa'
                  ? arc.textFa
                  : `${arc.textEn} · ${arc.textFa}`;
            return (
              <text
                key={`lbl-${arc.id}`}
                fill="#DDF0FC"
                fontSize="10.6"
                fontWeight="500"
                letterSpacing="0.04em"
                className="font-fa pointer-events-none select-none"
              >
                <textPath
                  href={`#collarette-path-${arc.id}`}
                  startOffset="50%"
                  textAnchor="middle"
                >
                  {text}
                </textPath>
              </text>
            );
          })}

          {/* 12 Stationary Interactive Bilingual Clock Sectors (Click Selects Zone; Tangential Drag Rotates Graduated Annulus) */}
          <g data-testid="clinical-sector-map">
            {CLINICAL_SECTORS.map((sector) => {
              const isSelected = selectedSectorHour === sector.hour;
              const isHovered = hoveredSectorHour === sector.hour;
              const wedgeD = buildWedgePath(
                500,
                500,
                innerBandOuterR,
                sectorOuterR,
                sector.startDeg,
                sector.endDeg,
              );

              // Tangent text orientation readable around full 360° circle
              const isBottomHalf = sector.centerDeg > 95 && sector.centerDeg < 265;
              const rotDeg = isBottomHalf ? sector.centerDeg + 180 : sector.centerDeg;
              const midR = (innerBandOuterR + sectorOuterR) * 0.5;
              const textAnchorPt = polarToCartesian(500, 500, midR, sector.centerDeg);

              const showAlertDot = activeAlertEnabled && sector.severity !== 'normal';
              const alertPt = polarToCartesian(500, 500, innerBandOuterR + 10, sector.centerDeg);

              const lines: { text: string; dy: number; size: number; fill: string; cls?: string; bold?: boolean }[] = [];
              if (chartLanguage === 'en') {
                lines.push({
                  text: sector.clockText,
                  dy: -24,
                  size: 16,
                  fill: isSelected ? '#FFFFFF' : '#E2F1FB',
                  bold: true,
                });
                lines.push({
                  text: sector.titleEn,
                  dy: -5,
                  size: 8.8,
                  fill: isSelected ? '#E0F2FE' : '#CBDCE8',
                  bold: true,
                });
                lines.push({
                  text: sector.bracketTag,
                  dy: 12,
                  size: 7.8,
                  fill: isSelected ? '#93E5FF' : '#8FB2CA',
                });
              } else if (chartLanguage === 'fa') {
                lines.push({
                  text: sector.clockText,
                  dy: -18,
                  size: 16,
                  fill: isSelected ? '#FFFFFF' : '#E2F1FB',
                  bold: true,
                });
                lines.push({
                  text: sector.titleFa,
                  dy: 8,
                  size: 12,
                  fill: isSelected ? '#E0F2FE' : '#D5E5F0',
                  cls: 'font-fa',
                  bold: true,
                });
              } else {
                lines.push({
                  text: sector.clockText,
                  dy: -28,
                  size: 16,
                  fill: isSelected ? '#FFFFFF' : '#F1F7FD',
                  bold: true,
                });
                lines.push({
                  text: sector.titleEn,
                  dy: -10,
                  size: 8.6,
                  fill: isSelected ? '#FFFFFF' : '#DDECF8',
                  bold: true,
                });
                lines.push({
                  text: sector.bracketTag,
                  dy: 6,
                  size: 7.7,
                  fill: isSelected ? '#A5E9FF' : '#A4C8DF',
                });
                lines.push({
                  text: sector.titleFa,
                  dy: 23,
                  size: 11,
                  fill: isSelected ? '#CFEFFF' : '#CBE0EF',
                  cls: 'font-fa',
                });
              }

              return (
                <g key={`clinical-sec-${sector.hour}`}>
                  <path
                    d={wedgeD}
                    role="button"
                    tabIndex={0}
                    data-testid={`clinical-sector-${sector.hour}`}
                    aria-label={`Select ${sector.clockText} ${sector.zoneTitle} — ${sector.titleEn}`}
                    aria-pressed={isSelected}
                    onMouseEnter={() => setHoveredSectorHour(sector.hour)}
                    onMouseLeave={() => setHoveredSectorHour(null)}
                    onPointerDown={(e) => startTangentialDrag(e, true)}
                    onPointerMove={moveTangentialDrag}
                    onPointerUp={finishTangentialDrag}
                    onPointerCancel={finishTangentialDrag}
                    onClick={(e) => {
                      e.stopPropagation();
                      if (annulusDragRef.current.suppressNextSectorClick) {
                        annulusDragRef.current.suppressNextSectorClick = false;
                        return;
                      }
                      onSelectSectorHour(sector.hour);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        e.stopPropagation();
                        onSelectSectorHour(sector.hour);
                      }
                    }}
                    fill={
                      isSelected
                        ? 'rgba(56, 189, 248, 0.28)'
                        : isHovered
                          ? 'rgba(125, 211, 252, 0.14)'
                          : 'rgba(15, 28, 44, 0.12)'
                    }
                    stroke={
                      isSelected
                        ? '#5DD5FF'
                        : isHovered
                          ? '#93D5F5'
                          : 'rgba(126, 166, 194, 0.36)'
                    }
                    strokeWidth={isSelected ? '2.2' : isHovered ? '1.5' : '1.0'}
                    className="pointer-events-auto cursor-pointer outline-none transition-colors duration-150 focus-visible:stroke-[#38BDF8]"
                  />

                  {/* Subtle Sector Highlight Wedge Projection into Inner Iris when selected */}
                  {isSelected && (
                    <path
                      d={buildWedgePath(
                        500,
                        500,
                        92,
                        photoRadiusSvg,
                        sector.startDeg,
                        sector.endDeg,
                      )}
                      fill="rgba(56, 189, 248, 0.12)"
                      stroke="rgba(56, 189, 248, 0.55)"
                      strokeWidth="1.2"
                      strokeDasharray="5 4"
                      className="pointer-events-none"
                    />
                  )}

                  {/* Active Alert Marker Pip on Mild Stress Sectors */}
                  {showAlertDot && (
                    <circle
                      cx={alertPt.x.toFixed(1)}
                      cy={alertPt.y.toFixed(1)}
                      r={isSelected ? '4.5' : '3.4'}
                      fill="#F59E0B"
                      stroke="#08101A"
                      strokeWidth="1.2"
                      className="pointer-events-none"
                    />
                  )}

                  {/* Crisp Rotated Bilingual Label Block (100% Stationary!) */}
                  <g
                    transform={`translate(${textAnchorPt.x.toFixed(1)} ${textAnchorPt.y.toFixed(1)}) rotate(${rotDeg.toFixed(1)})`}
                    className="pointer-events-none select-none"
                  >
                    {lines.map((ln, idx) => (
                      <text
                        key={idx}
                        x="0"
                        y={ln.dy}
                        textAnchor="middle"
                        dominantBaseline="central"
                        fill={ln.fill}
                        fontSize={ln.size}
                        fontWeight={ln.bold ? '600' : '400'}
                        className={ln.cls}
                      >
                        {ln.text}
                      </text>
                    ))}
                  </g>
                </g>
              );
            })}
          </g>
        </g>

        {/* Central Pupil Subtle Luminous Reticle Ring (driven live by WebGL snapshot) */}
        <circle
          ref={coreRingRef}
          cx="500"
          cy="500"
          r="84"
          fill="none"
          stroke={coreActive ? '#36D4FF' : '#8CE8FF'}
          strokeWidth={coreActive ? '1.8' : '1.15'}
          strokeDasharray="6 4"
          opacity="0.28"
        />

        {/* Preserved Iris Button Hover & Active Perimeter Double Reticle */}
        {(irisHovered || coreActive) && (
          <g data-testid="iris-pupil-highlight-reticle">
            <circle
              cx="500"
              cy="500"
              r={photoRadiusSvg - 4}
              fill="none"
              stroke={coreActive ? '#36D4FF' : '#8CE8FF'}
              strokeWidth={coreActive ? '2.2' : '1.4'}
              strokeDasharray={coreActive ? '10 5' : '4 5'}
              opacity={coreActive ? '0.92' : '0.72'}
            />
            <circle
              cx="500"
              cy="500"
              r={photoRadiusSvg - 11}
              fill="none"
              stroke="#36D4FF"
              strokeWidth="0.9"
              opacity="0.44"
            />
          </g>
        )}

        {/* Nerve Rings Diagnostic Toggle Overlay (Autonomic Collarette + Concentric Zones Z1..Z6) */}
        {nerveRingsEnabled && (
          <g data-testid="nerve-rings-overlay">
            {IRIS_RING_ZONES.map((zone) => {
              const rOut = zone.outerRadiusNorm * photoRadiusSvg;
              const isCollarette = zone.id === 'ring-collarette';
              return (
                <g key={zone.id}>
                  <circle
                    cx="500"
                    cy="500"
                    r={rOut}
                    fill="none"
                    stroke={isCollarette ? '#F59E0B' : 'rgba(125, 211, 252, 0.56)'}
                    strokeWidth={isCollarette ? '2.1' : '1.15'}
                    strokeDasharray={isCollarette ? '8 4' : '4 4'}
                  />
                  <text
                    x="500"
                    y={500 - rOut + 14}
                    textAnchor="middle"
                    fill={isCollarette ? '#FDE68A' : '#93E5FF'}
                    fontSize="11.5"
                    fontWeight="600"
                    fontFamily="IBM Plex Mono, monospace"
                    className="select-none"
                  >
                    {zone.zoneCode}
                  </text>
                </g>
              );
            })}
          </g>
        )}

        {/* Rayid Constitutional Fiber Pattern Guide (when Rayid Method mode is active) */}
        {imagingMode === 'rayid' && (
          <g data-testid="rayid-pattern-overlay" opacity="0.72">
            <circle
              cx="500"
              cy="500"
              r={photoRadiusSvg * 0.44}
              fill="none"
              stroke="#34D399"
              strokeWidth="1.5"
              strokeDasharray="3 5"
            />
            {[30, 90, 150, 210, 270, 330].map((deg) => {
              const p1 = polarToCartesian(500, 500, photoRadiusSvg * 0.28, deg);
              const p2 = polarToCartesian(500, 500, photoRadiusSvg * 0.88, deg);
              return (
                <line
                  key={`ray-${deg}`}
                  x1={p1.x}
                  y1={p1.y}
                  x2={p2.x}
                  y2={p2.y}
                  stroke="rgba(52, 211, 153, 0.48)"
                  strokeWidth="1.1"
                  strokeDasharray="6 6"
                />
              );
            })}
          </g>
        )}

        {/* Lacunae Detect Stromal Highlight Guides (when Lacunae Detect toggle is active) */}
        {lacunaeOverlayEnabled && (
          <g data-testid="lacunae-detect-guides" opacity="0.78">
            <ellipse
              cx="612"
              cy="392"
              rx="26"
              ry="15"
              transform="rotate(-32 612 392)"
              fill="rgba(245, 158, 11, 0.14)"
              stroke="#F59E0B"
              strokeWidth="1.6"
              strokeDasharray="4 3"
            />
            <ellipse
              cx="388"
              cy="592"
              rx="22"
              ry="12"
              transform="rotate(-48 388 592)"
              fill="rgba(56, 189, 248, 0.14)"
              stroke="#38BDF8"
              strokeWidth="1.5"
              strokeDasharray="4 3"
            />
          </g>
        )}

        {/* Pending Caliper First Point & Live Rubber-Band Line */}
        {pendingCaliperP1 && (() => {
          const p1 = irisNormToStageNorm(pendingCaliperP1.nx, pendingCaliperP1.ny);
          const pHover = caliperHoverPt
            ? irisNormToStageNorm(caliperHoverPt.nx, caliperHoverPt.ny)
            : null;
          return (
            <g data-testid="caliper-pending-p1">
              {pHover && (
                <line
                  x1={p1.svgX}
                  y1={p1.svgY}
                  x2={pHover.svgX}
                  y2={pHover.svgY}
                  stroke="#38BDF8"
                  strokeWidth="1.8"
                  strokeDasharray="6 4"
                />
              )}
              <circle
                cx={p1.svgX}
                cy={p1.svgY}
                r="7"
                fill="rgba(56,189,248,0.3)"
                stroke="#38BDF8"
                strokeWidth="2"
              />
            </g>
          );
        })()}

        {/* Active Lacunae Drag Draft */}
        {lacunaeDraft && (() => {
          const c = irisNormToStageNorm(
            (lacunaeDraft.start.nx + lacunaeDraft.current.nx) * 0.5,
            (lacunaeDraft.start.ny + lacunaeDraft.current.ny) * 0.5,
          );
          const rx = Math.max(
            14,
            Math.abs(lacunaeDraft.current.nx - lacunaeDraft.start.nx) * 0.5 * photoRadiusSvg,
          );
          const ry = Math.max(
            14,
            Math.abs(lacunaeDraft.current.ny - lacunaeDraft.start.ny) * 0.5 * photoRadiusSvg,
          );
          return (
            <ellipse
              cx={c.svgX}
              cy={c.svgY}
              rx={rx}
              ry={ry}
              fill="rgba(56,189,248,0.18)"
              stroke="#7DD3FC"
              strokeWidth="2"
              strokeDasharray="5 3"
            />
          );
        })()}

        {/* Stationary Rendered Manual Annotations (Targets, Calipers, Lacunae, Rings) */}
        <g data-testid="iris-annotations-layer">
          {annotations.map((ann) => {
            const isSel = ann.id === selectedAnnotationId;
            const strokeCol = ann.flagged ? '#F59E0B' : isSel ? '#38BDF8' : '#7DD3FC';
            const pointerClass = isDrawingOrLoupeTool
              ? 'pointer-events-none'
              : 'pointer-events-auto cursor-pointer';

            if (ann.kind === 'target') {
              const pt = irisNormToStageNorm(ann.point.nx, ann.point.ny);
              return (
                <g
                  key={ann.id}
                  data-testid={`annotation-${ann.id}`}
                  onClick={(e) => {
                    e.stopPropagation();
                    onSelectAnnotation(ann.id);
                  }}
                  className={pointerClass}
                >
                  <circle
                    cx={pt.svgX}
                    cy={pt.svgY}
                    r={isSel ? '12' : '9'}
                    fill="rgba(8,16,26,0.55)"
                    stroke={strokeCol}
                    strokeWidth={isSel ? '2.4' : '1.7'}
                  />
                  <line x1={pt.svgX - 15} y1={pt.svgY} x2={pt.svgX - 4} y2={pt.svgY} stroke={strokeCol} strokeWidth="1.6" />
                  <line x1={pt.svgX + 4} y1={pt.svgY} x2={pt.svgX + 15} y2={pt.svgY} stroke={strokeCol} strokeWidth="1.6" />
                  <line x1={pt.svgX} y1={pt.svgY - 15} x2={pt.svgX} y2={pt.svgY - 4} stroke={strokeCol} strokeWidth="1.6" />
                  <line x1={pt.svgX} y1={pt.svgY + 4} x2={pt.svgX} y2={pt.svgY + 15} stroke={strokeCol} strokeWidth="1.6" />
                  <rect
                    x={pt.svgX + 12}
                    y={pt.svgY - 24}
                    width={ann.flagged ? 52 : 38}
                    height="22"
                    rx="4"
                    fill="rgba(8,16,26,0.92)"
                    stroke={strokeCol}
                    strokeWidth="1.1"
                  />
                  <text
                    x={pt.svgX + 18}
                    y={pt.svgY - 9}
                    fill={ann.flagged ? '#FDE68A' : '#E2F1FB'}
                    fontSize="13"
                    fontWeight="600"
                    fontFamily="IBM Plex Mono, monospace"
                  >
                    {ann.label}
                    {ann.flagged ? ' !' : ''}
                  </text>
                </g>
              );
            }

            if (ann.kind === 'caliper') {
              const p1 = irisNormToStageNorm(ann.p1.nx, ann.p1.ny);
              const p2 = irisNormToStageNorm(ann.p2.nx, ann.p2.ny);
              const mx = (p1.svgX + p2.svgX) * 0.5;
              const my = (p1.svgY + p2.svgY) * 0.5;
              const labelText = `${ann.distancePx}px · ${ann.diameterPct}%`;
              const labelW = Math.max(106, labelText.length * 8.5 + 16);
              return (
                <g
                  key={ann.id}
                  data-testid={`annotation-${ann.id}`}
                  onClick={(e) => {
                    e.stopPropagation();
                    onSelectAnnotation(ann.id);
                  }}
                  className={pointerClass}
                >
                  <line
                    x1={p1.svgX}
                    y1={p1.svgY}
                    x2={p2.svgX}
                    y2={p2.svgY}
                    stroke={strokeCol}
                    strokeWidth={isSel ? '2.6' : '2'}
                  />
                  <circle cx={p1.svgX} cy={p1.svgY} r="4" fill={strokeCol} />
                  <circle cx={p2.svgX} cy={p2.svgY} r="4" fill={strokeCol} />
                  <rect
                    x={mx - labelW * 0.5}
                    y={my - 26}
                    width={labelW}
                    height="22"
                    rx="4"
                    fill="rgba(8,16,26,0.92)"
                    stroke={strokeCol}
                    strokeWidth="1.1"
                  />
                  <text
                    x={mx}
                    y={my - 11}
                    textAnchor="middle"
                    fill="#E2F1FB"
                    fontSize="12.5"
                    fontWeight="600"
                    fontFamily="IBM Plex Mono, monospace"
                  >
                    {labelText}
                  </text>
                </g>
              );
            }

            if (ann.kind === 'lacunae') {
              const c = irisNormToStageNorm(ann.center.nx, ann.center.ny);
              const rxSvg = ann.rx * photoRadiusSvg;
              const rySvg = ann.ry * photoRadiusSvg;
              return (
                <g
                  key={ann.id}
                  data-testid={`annotation-${ann.id}`}
                  onClick={(e) => {
                    e.stopPropagation();
                    onSelectAnnotation(ann.id);
                  }}
                  className={pointerClass}
                >
                  <ellipse
                    cx={c.svgX}
                    cy={c.svgY}
                    rx={rxSvg}
                    ry={rySvg}
                    fill={ann.flagged ? 'rgba(245,158,11,0.18)' : 'rgba(56,189,248,0.14)'}
                    stroke={strokeCol}
                    strokeWidth={isSel ? '2.4' : '1.8'}
                    strokeDasharray="6 3"
                  />
                </g>
              );
            }

            const rSvg = ann.radiusNorm * photoRadiusSvg;
            return (
              <g
                key={ann.id}
                data-testid={`annotation-${ann.id}`}
                onClick={(e) => {
                  e.stopPropagation();
                  onSelectAnnotation(ann.id);
                }}
                className={pointerClass}
              >
                <circle
                  cx="500"
                  cy="500"
                  r={rSvg}
                  fill="none"
                  stroke={strokeCol}
                  strokeWidth={isSel ? '2.4' : '1.8'}
                  strokeDasharray="8 4"
                />
              </g>
            );
          })}
        </g>

        {/* Outer reference circle edge */}
        <circle
          cx="500"
          cy="500"
          r={ATLAS_STAGE_OUTER_RADIUS_NORM * 1000}
          fill="none"
          stroke="rgba(125, 211, 252, 0.12)"
          strokeWidth="0.8"
        />
      </svg>

      {/* =================================================================== */}
      {/* CLEARLY VISIBLE PUPIL "تحلیل / Analyze" ACTION (PRESERVED LOGIC)    */}
      {/* Sits directly over the pupil; yields full priority when an          */}
      {/* annotation or loupe tool is active.                                 */}
      {/* =================================================================== */}
      <button
        ref={analyzeBtnRef}
        type="button"
        data-testid="analyze-iris-btn"
        data-instrument-id="iris-pupil"
        aria-label="تحلیل / Analyze current iris photometry"
        aria-expanded={analysisOpen}
        aria-controls="iris-analysis-readout-title"
        aria-hidden={isDrawingOrLoupeTool || undefined}
        tabIndex={isDrawingOrLoupeTool ? -1 : 0}
        title="تحلیل / Analyze — inspect live color & luminance photometry of current iris"
        onMouseEnter={() => {
          if (!isDrawingOrLoupeTool) onIrisPupilHover(true);
        }}
        onMouseLeave={() => onIrisPupilHover(false)}
        onFocus={() => {
          if (!isDrawingOrLoupeTool) onIrisPupilHover(true);
        }}
        onBlur={() => onIrisPupilHover(false)}
        onPointerDown={(e) => {
          if (isDrawingOrLoupeTool) return;
          e.stopPropagation();
          onIrisPupilPress();
        }}
        onPointerUp={() => {
          if (!isDrawingOrLoupeTool) onIrisPupilRelease();
        }}
        onClick={(e) => {
          if (isDrawingOrLoupeTool) return;
          e.stopPropagation();
          onAnalyzeIrisClick();
        }}
        style={{
          left: '50%',
          top: '50%',
          width: '17.5%',
          height: '17.5%',
          minWidth: '82px',
          minHeight: '82px',
          maxWidth: '120px',
          maxHeight: '120px',
        }}
        className={`${
          isDrawingOrLoupeTool
            ? 'pointer-events-none opacity-20'
            : 'pointer-events-auto cursor-pointer opacity-100'
        } absolute z-20 flex -translate-x-1/2 -translate-y-1/2 flex-col items-center justify-center rounded-full border border-[#7DD3FC]/75 bg-[#07111D]/86 text-center shadow-[0_0_24px_rgba(8,16,26,0.9),inset_0_0_16px_rgba(56,189,248,0.22),0_0_18px_rgba(56,189,248,0.34)] backdrop-blur-md outline-none transition-[border-color,background-color,box-shadow,opacity] duration-150 hover:border-[#BAE6FD] hover:bg-[#0B1C2F]/94 hover:shadow-[0_0_26px_rgba(8,16,26,0.92),inset_0_0_20px_rgba(56,189,248,0.35),0_0_24px_rgba(56,189,248,0.62)] active:border-white focus-visible:ring-2 focus-visible:ring-[#38BDF8] focus-visible:ring-offset-2 focus-visible:ring-offset-[#08101A] motion-reduce:transition-none`}
      >
        <span className="font-fa text-[15px] leading-tight font-bold text-[#F8FAFC] drop-shadow-[0_1px_4px_rgba(0,0,0,0.85)]">
          تحلیل
        </span>
        <span
          aria-hidden="true"
          className="my-0.5 h-px w-8 bg-gradient-to-r from-transparent via-[#7DD3FC]/75 to-transparent"
        />
        <span className="font-hud-mono text-[10px] font-semibold tracking-[0.11em] text-[#7DD3FC] uppercase">
          Analyze
        </span>
      </button>

      {/* Interactive Diagnostic Tool Pointer Capture Surface (Loupe, Caliper, Target, Lacunae, Ring) */}
      {/* Takes full z-30 pointer priority over the pupil button whenever an annotation/loupe tool is active */}
      {isDrawingOrLoupeTool && (
        <div
          data-testid="iris-tool-capture-surface"
          data-active-tool={activeTool}
          style={{
            left: '50%',
            top: '50%',
            width: `${diameterPct}%`,
            height: `${diameterPct}%`,
          }}
          onPointerDown={(e) => {
            if (e.button === 1) return;
            e.stopPropagation();
            const pt = pointerEventToIrisNorm(e);
            if (activeTool === 'loupe') {
              onIrisLoupeMove(pt, e.clientX, e.clientY);
              return;
            }
            if (activeTool === 'lacunae') {
              setLacunaeDraft({ start: pt, current: pt });
              (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
              return;
            }
            onIrisToolClick(pt);
          }}
          onPointerMove={(e) => {
            const pt = pointerEventToIrisNorm(e);
            if (activeTool === 'loupe') {
              onIrisLoupeMove(pt, e.clientX, e.clientY);
            }
            if (activeTool === 'caliper' && pendingCaliperP1) {
              setCaliperHoverPt(pt);
            }
            if (activeTool === 'lacunae' && lacunaeDraft) {
              setLacunaeDraft({ start: lacunaeDraft.start, current: pt });
            }
          }}
          onPointerUp={(e) => {
            if (activeTool === 'lacunae' && lacunaeDraft) {
              e.stopPropagation();
              const endPt = pointerEventToIrisNorm(e);
              const dx = Math.abs(endPt.nx - lacunaeDraft.start.nx);
              const dy = Math.abs(endPt.ny - lacunaeDraft.start.ny);
              const center = {
                nx: (lacunaeDraft.start.nx + endPt.nx) * 0.5,
                ny: (lacunaeDraft.start.ny + endPt.ny) * 0.5,
              };
              const rx =
                dx < 0.04 && dy < 0.04 ? 0.13 : Math.max(0.05, Math.min(0.45, dx * 0.5));
              const ry =
                dx < 0.04 && dy < 0.04 ? 0.09 : Math.max(0.05, Math.min(0.45, dy * 0.5));
              onIrisLacunaeDraw(center, rx, ry);
              setLacunaeDraft(null);
            }
          }}
          onPointerLeave={() => {
            setCaliperHoverPt(null);
            if (activeTool === 'loupe') {
              onIrisLoupeMove(null, 0, 0);
            }
          }}
          className="pointer-events-auto absolute z-30 -translate-x-1/2 -translate-y-1/2 cursor-crosshair rounded-full"
        />
      )}
    </div>
  );
});
