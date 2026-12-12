import { forwardRef, useImperativeHandle, useRef } from 'react';
import { INSTRUMENTS, InstrumentSpec } from '../simulation/instruments';
import { EngineFrameSnapshot } from '../webgl/OpticalCoreEngine';

export interface PrecisionSvgHandle {
  updateFrame: (snapshot: EngineFrameSnapshot, orbitBoosts: Record<string, number>) => void;
}

interface PrecisionSvgLayerProps {
  selectedId: string | null;
  hoveredId: string | null;
  coreActive: boolean;
  onSelectInstrument: (instrument: InstrumentSpec) => void;
  onHoverInstrument: (id: string | null) => void;
}

const ORBITAL_INSTRUMENTS = INSTRUMENTS.filter((i) => i.category === 'orbital');

export const PrecisionSvgLayer = forwardRef<PrecisionSvgHandle, PrecisionSvgLayerProps>(
  function PrecisionSvgLayer(
    { selectedId, hoveredId, coreActive, onSelectInstrument, onHoverInstrument },
    ref,
  ) {
    const outerVernierRef = useRef<SVGGElement | null>(null);
    const scannerRef = useRef<SVGGElement | null>(null);
    const orbitalRefs = useRef<Record<string, SVGGElement | null>>({});
    const orbitalCounterRefs = useRef<Record<string, SVGGElement | null>>({});
    const coreRingRef = useRef<SVGCircleElement | null>(null);

    useImperativeHandle(ref, () => ({
      updateFrame(snapshot: EngineFrameSnapshot, orbitBoosts: Record<string, number>) {
        const t = snapshot.simTime;

        // Subtle sweeping outer scale vernier needles
        if (outerVernierRef.current) {
          const outerDeg = (t * 2.2) % 360;
          outerVernierRef.current.setAttribute('transform', `rotate(${outerDeg.toFixed(2)} 500 500)`);
        }

        if (scannerRef.current) {
          const scanDeg = (t * 9.5) % 360;
          scannerRef.current.setAttribute('transform', `rotate(${scanDeg.toFixed(2)} 500 500)`);
        }

        // Core activation outer breathing hairline
        if (coreRingRef.current) {
          const opacity = 0.16 + snapshot.coreHoverBlend * 0.35 + snapshot.coreActiveBlend * 0.55;
          coreRingRef.current.style.opacity = opacity.toFixed(3);
        }

        // Independent miniature orbital rotations
        for (const inst of ORBITAL_INSTRUMENTS) {
          const boost = orbitBoosts[inst.id] ?? 0;
          const speed = (inst.orbitSpeed ?? 0.5) * (1 + snapshot.coreActiveBlend * 0.45);
          const deg = ((t * speed * 57.2958 + boost) % 360);
          const el = orbitalRefs.current[inst.id];
          if (el) {
            el.setAttribute('transform', `rotate(${deg.toFixed(2)} ${inst.x} ${inst.y})`);
          }
          const counterEl = orbitalCounterRefs.current[inst.id];
          if (counterEl) {
            counterEl.setAttribute('transform', `rotate(${(-deg * 0.62).toFixed(2)} ${inst.x} ${inst.y})`);
          }
        }
      },
    }));

    return (
      <div className="pointer-events-none absolute inset-0 h-full w-full">
        {/* Vector Precision Scales, Rotating Orbits & Illuminated Calipers */}
        <svg
          viewBox="0 0 1000 1000"
          className="h-full w-full overflow-visible"
          aria-hidden="true"
        >
          <defs>
            <linearGradient id="hudCyanGold" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#36D4FF" stopOpacity="0.9" />
              <stop offset="100%" stopColor="#D8BD86" stopOpacity="0.9" />
            </linearGradient>
          </defs>

          {/* Outer Scale Moving Vernier Index Needles */}
          <g ref={outerVernierRef} opacity="0.62">
            <line x1="500" y1="22" x2="500" y2="42" stroke="#D8BD86" strokeWidth="1.4" />
            <circle cx="500" cy="32" r="2.1" fill="#36D4FF" />
            <line x1="500" y1="958" x2="500" y2="978" stroke="#36D4FF" strokeWidth="1.2" />
            <line x1="22" y1="500" x2="42" y2="500" stroke="#D8BD86" strokeWidth="1.2" />
            <line x1="958" y1="500" x2="978" y2="500" stroke="#8CE8FF" strokeWidth="1.2" />
          </g>

          {/* Subtle Precision Optical Calibration Hairline */}
          <g ref={scannerRef} opacity="0.22">
            <line
              x1="500"
              y1="68"
              x2="500"
              y2="156"
              stroke="#8CE8FF"
              strokeWidth="0.7"
              strokeDasharray="2 4"
            />
            <circle cx="500" cy="48" r="1.6" fill="#E8F7FF" />
          </g>

          {/* Central Core Subtle Luminous Reticle Ring */}
          <circle
            ref={coreRingRef}
            cx="500"
            cy="500"
            r="37.5"
            fill="none"
            stroke={coreActive ? '#36D4FF' : '#8CE8FF'}
            strokeWidth={coreActive ? '1.35' : '0.85'}
            strokeDasharray="6 4"
            opacity="0.18"
          />

          {/* Live Animated Miniature Orbital Systems & Circular Gauges */}
          {ORBITAL_INSTRUMENTS.map((inst) => {
            const rOuter = inst.radius * 0.78;
            const rInner = inst.radius * 0.46;
            const isGold = inst.accentColor === '#FFA43A' || inst.accentColor === '#D8BD86';
            const strokePrimary = isGold ? '#D8BD86' : '#8CE8FF';
            const dotPrimary = inst.accentColor;

            return (
              <g key={inst.id} opacity="0.78">
                {/* Primary rotating orbital track + planetary node */}
                <g
                  ref={(node) => {
                    orbitalRefs.current[inst.id] = node;
                  }}
                >
                  <circle
                    cx={inst.x}
                    cy={inst.y}
                    r={rOuter}
                    fill="none"
                    stroke={strokePrimary}
                    strokeWidth="0.7"
                    strokeDasharray={`${(rOuter * 0.55).toFixed(1)} ${(rOuter * 0.95).toFixed(1)}`}
                    opacity="0.55"
                  />
                  <circle
                    cx={inst.x + rOuter}
                    cy={inst.y}
                    r="2.1"
                    fill={dotPrimary}
                  />
                  <line
                    x1={inst.x + rOuter - 5}
                    y1={inst.y}
                    x2={inst.x + rOuter + 3}
                    y2={inst.y}
                    stroke="#E8F7FF"
                    strokeWidth="0.75"
                    opacity="0.75"
                  />
                </g>

                {/* Counter-rotating inner orbital reticle */}
                <g
                  ref={(node) => {
                    orbitalCounterRefs.current[inst.id] = node;
                  }}
                >
                  <circle
                    cx={inst.x}
                    cy={inst.y}
                    r={rInner}
                    fill="none"
                    stroke={isGold ? '#FFA43A' : '#36D4FF'}
                    strokeWidth="0.65"
                    strokeDasharray="3 5"
                    opacity="0.5"
                  />
                  <circle
                    cx={inst.x - rInner}
                    cy={inst.y}
                    r="1.45"
                    fill="#E8F7FF"
                    opacity="0.85"
                  />
                </g>
              </g>
            );
          })}

          {/* Highlight Reticle for Hovered or Selected Instrument */}
          {INSTRUMENTS.map((inst) => {
            const isSelected = selectedId === inst.id;
            const isHovered = hoveredId === inst.id;
            if (!isSelected && !isHovered) return null;
            return (
              <g key={`reticle-${inst.id}`}>
                <circle
                  cx={inst.x}
                  cy={inst.y}
                  r={inst.radius + 3}
                  fill="none"
                  stroke={isSelected ? inst.accentColor : '#8CE8FF'}
                  strokeWidth={isSelected ? '1.6' : '1.0'}
                  strokeDasharray={isSelected ? '8 4' : '3 4'}
                  opacity={isSelected ? '0.92' : '0.68'}
                />
                <circle
                  cx={inst.x}
                  cy={inst.y}
                  r={inst.radius + 7}
                  fill="none"
                  stroke={inst.accentColor}
                  strokeWidth="0.6"
                  opacity="0.35"
                />
              </g>
            );
          })}
        </svg>

        {/* Native Accessible Hit Targets over Central Core & Every Peripheral Instrument */}
        {INSTRUMENTS.map((inst) => {
          const leftPct = (inst.x / 1000) * 100;
          const topPct = (inst.y / 1000) * 100;
          const sizePct = ((inst.radius * 2) / 1000) * 100;
          const isSelected = selectedId === inst.id;

          return (
            <button
              key={inst.id}
              type="button"
              data-instrument-id={inst.id}
              aria-label={`${inst.name} (${inst.code})`}
              aria-pressed={inst.id === 'central-core' ? coreActive : isSelected}
              onMouseEnter={() => onHoverInstrument(inst.id)}
              onMouseLeave={() => onHoverInstrument(null)}
              onFocus={() => onHoverInstrument(inst.id)}
              onBlur={() => onHoverInstrument(null)}
              onClick={(e) => {
                e.stopPropagation();
                onSelectInstrument(inst);
              }}
              style={{
                left: `${leftPct}%`,
                top: `${topPct}%`,
                width: `${sizePct}%`,
                height: `${sizePct}%`,
              }}
              className="pointer-events-auto absolute -translate-x-1/2 -translate-y-1/2 cursor-pointer rounded-full bg-transparent outline-none focus-visible:ring-1 focus-visible:ring-[#36D4FF]/80"
            />
          );
        })}
      </div>
    );
  },
);
