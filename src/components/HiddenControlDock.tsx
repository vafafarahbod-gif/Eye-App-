import {
  Maximize2,
  Minimize2,
  Pause,
  Play,
  RotateCcw,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { HudSettings, RenderQuality } from '../simulation/kinematics';

interface HiddenControlDockProps {
  open: boolean;
  paused: boolean;
  isFullscreen: boolean;
  settings: HudSettings;
  onClose: () => void;
  onTogglePause: () => void;
  onToggleFullscreen: () => void;
  onReset: () => void;
  onChangeSettings: (patch: Partial<HudSettings>) => void;
}

const QUALITY_OPTIONS: { value: RenderQuality; label: string }[] = [
  { value: 'auto', label: 'Auto' },
  { value: 'high', label: 'High' },
  { value: 'medium', label: 'Medium' },
  { value: 'low', label: 'Low' },
];

export function HiddenControlDock({
  open,
  paused,
  isFullscreen,
  settings,
  onClose,
  onTogglePause,
  onToggleFullscreen,
  onReset,
  onChangeSettings,
}: HiddenControlDockProps) {
  if (!open) return null;

  return (
    <section
      role="dialog"
      aria-label="Advanced interface controls"
      data-testid="advanced-controls"
      className="pointer-events-auto fixed bottom-4 left-1/2 z-40 w-[min(860px,calc(100vw-2rem))] -translate-x-1/2 rounded-xl border border-[#D8BD86]/28 bg-[#070D13]/94 px-5 py-4 text-[#E8F7FF] shadow-2xl"
    >
      {/* Top Action Row */}
      <div className="flex items-center justify-between gap-3 border-b border-[#B5C2C8]/15 pb-3">
        <h2 className="whitespace-nowrap text-xs font-semibold tracking-wider text-[#D8BD86]">
          Optical Core Controls
        </h2>

        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            onClick={onTogglePause}
            className="flex cursor-pointer items-center gap-1.5 whitespace-nowrap rounded border border-[#B5C2C8]/25 bg-[#102430] px-3 py-1.5 text-xs font-medium text-[#E8F7FF] transition-colors hover:border-[#36D4FF]"
          >
            {paused ? <Play className="h-3.5 w-3.5 text-[#36D4FF]" /> : <Pause className="h-3.5 w-3.5 text-[#D8BD86]" />}
            <span>{paused ? 'Resume' : 'Pause'}</span>
          </button>

          <button
            type="button"
            onClick={onReset}
            className="flex cursor-pointer items-center gap-1.5 whitespace-nowrap rounded border border-[#B5C2C8]/25 bg-[#102430] px-3 py-1.5 text-xs font-medium text-[#E8F7FF] transition-colors hover:border-[#D8BD86]"
          >
            <RotateCcw className="h-3.5 w-3.5 text-[#B5C2C8]" />
            <span>Reset</span>
          </button>

          <button
            type="button"
            onClick={onToggleFullscreen}
            className="flex cursor-pointer items-center gap-1.5 whitespace-nowrap rounded border border-[#B5C2C8]/25 bg-[#102430] px-3 py-1.5 text-xs font-medium text-[#E8F7FF] transition-colors hover:border-[#36D4FF]"
          >
            {isFullscreen ? (
              <Minimize2 className="h-3.5 w-3.5 text-[#8CE8FF]" />
            ) : (
              <Maximize2 className="h-3.5 w-3.5 text-[#8CE8FF]" />
            )}
            <span>{isFullscreen ? 'Exit' : 'Fullscreen'}</span>
          </button>

          <button
            type="button"
            onClick={() => onChangeSettings({ soundEnabled: !settings.soundEnabled })}
            aria-pressed={settings.soundEnabled}
            className={`flex cursor-pointer items-center gap-1.5 whitespace-nowrap rounded border px-3 py-1.5 text-xs font-medium transition-colors ${
              settings.soundEnabled
                ? 'border-[#36D4FF] bg-[#143040] text-[#E8F7FF]'
                : 'border-[#B5C2C8]/25 bg-[#102430] text-[#B5C2C8] hover:border-[#B5C2C8]/50'
            }`}
          >
            {settings.soundEnabled ? (
              <Volume2 className="h-3.5 w-3.5 text-[#36D4FF]" />
            ) : (
              <VolumeX className="h-3.5 w-3.5 text-[#B5C2C8]" />
            )}
            <span>Sound</span>
          </button>

          <button
            type="button"
            onClick={onClose}
            aria-label="Hide controls"
            className="flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded border border-[#B5C2C8]/20 text-[#B5C2C8] transition-colors hover:border-[#36D4FF] hover:text-[#E8F7FF]"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Sliders Grid */}
      <div className="mt-3.5 grid grid-cols-1 gap-x-6 gap-y-3 sm:grid-cols-2 lg:grid-cols-3">
        <ControlSlider
          id="ctrl-speed"
          label="Animation Speed"
          value={settings.animationSpeed}
          min={0.1}
          max={2.5}
          step={0.05}
          display={`${settings.animationSpeed.toFixed(2)}x`}
          onChange={(v) => onChangeSettings({ animationSpeed: v })}
        />

        <ControlSlider
          id="ctrl-particles"
          label="Particle Density"
          value={settings.particleDensity}
          min={0.25}
          max={1.5}
          step={0.05}
          display={`${Math.round(settings.particleDensity * 100)}%`}
          onChange={(v) => onChangeSettings({ particleDensity: v })}
        />

        <ControlSlider
          id="ctrl-energy"
          label="Energy Intensity"
          value={settings.energyIntensity}
          min={0.3}
          max={2.0}
          step={0.05}
          display={`${Math.round(settings.energyIntensity * 100)}%`}
          onChange={(v) => onChangeSettings({ energyIntensity: v })}
        />

        <ControlSlider
          id="ctrl-bloom"
          label="Bloom Intensity"
          value={settings.bloomIntensity}
          min={0}
          max={1.2}
          step={0.02}
          display={settings.bloomIntensity.toFixed(2)}
          onChange={(v) => onChangeSettings({ bloomIntensity: v })}
        />

        <ControlSlider
          id="ctrl-rings"
          label="Ring Rotation Speed"
          value={settings.ringRotationSpeed}
          min={0}
          max={2.5}
          step={0.05}
          display={`${settings.ringRotationSpeed.toFixed(2)}x`}
          onChange={(v) => onChangeSettings({ ringRotationSpeed: v })}
        />

        <ControlSlider
          id="ctrl-parallax"
          label="Parallax Intensity"
          value={settings.parallaxIntensity}
          min={0}
          max={1.5}
          step={0.05}
          display={`${Math.round(settings.parallaxIntensity * 100)}%`}
          onChange={(v) => onChangeSettings({ parallaxIntensity: v })}
        />
      </div>

      {/* Rendering Quality Selector + Keyboard Shortcuts */}
      <div className="mt-3.5 flex flex-wrap items-center justify-between gap-3 border-t border-[#B5C2C8]/12 pt-3">
        <span className="font-hud-mono hidden text-[11px] text-[#B5C2C8]/70 md:inline">
          Space Pause · F Fullscreen · R Reset · H Toggle Panel
        </span>
        <div className="flex items-center gap-3">
          <span className="text-xs text-[#B5C2C8]">Rendering Quality</span>
          <div className="flex items-center gap-1 rounded-md bg-[#0C1722] p-1">
            {QUALITY_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => onChangeSettings({ quality: opt.value })}
                className={`cursor-pointer rounded px-3 py-1 text-xs font-medium whitespace-nowrap transition-colors ${
                  settings.quality === opt.value
                    ? 'bg-[#20333E] text-[#E8F7FF]'
                    : 'text-[#B5C2C8] hover:text-[#E8F7FF]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

interface ControlSliderProps {
  id: string;
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  display: string;
  onChange: (value: number) => void;
}

function ControlSlider({
  id,
  label,
  value,
  min,
  max,
  step,
  display,
  onChange,
}: ControlSliderProps) {
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-center justify-between text-xs">
        <label htmlFor={id} className="text-[#B5C2C8]">
          {label}
        </label>
        <span className="font-hud-mono text-[11px] text-[#E8F7FF]">{display}</span>
      </div>
      <input
        id={id}
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(parseFloat(e.target.value))}
        className="hud-slider w-full"
      />
    </div>
  );
}
