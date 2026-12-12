import { useState } from 'react';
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
import { UiButtonPhase } from '../simulation/audio';
import { HudSettings, RenderQuality } from '../simulation/kinematics';
import {
  resolveBurnInDecayParams,
  WATERFALL_WAVEFORM_PROFILES,
  WaterfallBloomTintPreset,
} from '../simulation/waterfallPostFx';

interface HiddenControlDockProps {
  open: boolean;
  paused: boolean;
  isFullscreen: boolean;
  outerRingDeg: number;
  settings: HudSettings;
  onClose: () => void;
  onTogglePause: () => void;
  onToggleFullscreen: () => void;
  onToggleMute: () => void;
  onResetView: () => void;
  onRestoreDefaults: () => void;
  onChangeSettings: (patch: Partial<HudSettings>) => void;
  onUiButtonSound: (id: string, phase: UiButtonPhase) => void;
}

type DockTab = 'audio' | 'ring' | 'visuals';

const QUALITY_OPTIONS: { value: RenderQuality; label: string }[] = [
  { value: 'auto', label: 'Auto' },
  { value: 'high', label: 'High' },
  { value: 'medium', label: 'Medium' },
  { value: 'low', label: 'Low' },
];

const SNAP_OPTIONS = [0.5, 1, 2.5, 5, 15];

const BLOOM_TINT_OPTIONS: {
  value: WaterfallBloomTintPreset;
  label: string;
  swatch: string;
}[] = [
  { value: 'optical', label: 'Optical', swatch: '#36D4FF' },
  { value: 'adaptive', label: 'Adaptive', swatch: 'linear-gradient(135deg,#36D4FF,#FFA43A,#3EE89B)' },
  { value: 'cyan', label: 'Cryo', swatch: '#58E4FF' },
  { value: 'amber', label: 'Amber', swatch: '#FFA43A' },
  { value: 'emerald', label: 'Phosphor', swatch: '#3EE89B' },
  { value: 'violet', label: 'Plasma', swatch: '#9A74FF' },
];

export function HiddenControlDock({
  open,
  paused,
  isFullscreen,
  outerRingDeg,
  settings,
  onClose,
  onTogglePause,
  onToggleFullscreen,
  onToggleMute,
  onResetView,
  onRestoreDefaults,
  onChangeSettings,
  onUiButtonSound,
}: HiddenControlDockProps) {
  const [tab, setTab] = useState<DockTab>('audio');

  if (!open) return null;

  const btnBind = (id: string) => ({
    onMouseEnter: () => onUiButtonSound(id, 'hover'),
    onPointerDown: () => onUiButtonSound(id, 'press'),
    onPointerUp: () => onUiButtonSound(id, 'release'),
  });

  return (
    <section
      role="dialog"
      aria-label="Advanced interface controls"
      data-testid="advanced-controls"
      className="pointer-events-auto fixed bottom-4 left-1/2 z-40 w-[min(920px,calc(100vw-2rem))] -translate-x-1/2 rounded-xl border border-[#D8BD86]/28 bg-[#070D13]/95 px-5 py-4 text-[#E8F7FF] shadow-2xl"
    >
      {/* Top Header Row — Single-line Title, Tabs, and Core Actions */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#B5C2C8]/15 pb-3">
        <div className="flex items-center gap-4">
          <h2 className="whitespace-nowrap text-xs font-semibold tracking-wider text-[#D8BD86]">
            Optical Core Controls
          </h2>

          {/* Segmented Section Switcher */}
          <div className="flex items-center gap-1 rounded-md bg-[#0C1722] p-0.5" role="tablist">
            {(
              [
                { id: 'audio', label: 'Audio' },
                { id: 'ring', label: 'Outer Ring' },
                { id: 'visuals', label: 'Visuals' },
              ] as const
            ).map((item) => (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={tab === item.id}
                {...btnBind(`tab-${item.id}`)}
                onClick={() => {
                  onUiButtonSound(`tab-${item.id}`, 'activate');
                  setTab(item.id);
                }}
                className={`cursor-pointer rounded px-2.5 py-1 text-xs font-medium whitespace-nowrap transition-colors ${
                  tab === item.id
                    ? 'bg-[#20333E] text-[#E8F7FF]'
                    : 'text-[#B5C2C8] hover:text-[#E8F7FF]'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            {...btnBind('btn-pause')}
            onClick={() => {
              onUiButtonSound('btn-pause', paused ? 'activate' : 'deactivate');
              onTogglePause();
            }}
            className="flex cursor-pointer items-center gap-1.5 whitespace-nowrap rounded border border-[#B5C2C8]/25 bg-[#102430] px-2.5 py-1.5 text-xs font-medium text-[#E8F7FF] transition-colors hover:border-[#36D4FF]"
          >
            {paused ? (
              <Play className="h-3.5 w-3.5 text-[#36D4FF]" />
            ) : (
              <Pause className="h-3.5 w-3.5 text-[#D8BD86]" />
            )}
            <span>{paused ? 'Resume' : 'Pause'}</span>
          </button>

          <button
            type="button"
            {...btnBind('btn-mute')}
            onClick={onToggleMute}
            aria-pressed={settings.muted}
            className={`flex cursor-pointer items-center gap-1.5 whitespace-nowrap rounded border px-2.5 py-1.5 text-xs font-medium transition-colors ${
              !settings.muted
                ? 'border-[#36D4FF]/65 bg-[#143040] text-[#E8F7FF]'
                : 'border-[#B5C2C8]/25 bg-[#102430] text-[#B5C2C8] hover:border-[#B5C2C8]/50'
            }`}
          >
            {settings.muted ? (
              <VolumeX className="h-3.5 w-3.5 text-[#B5C2C8]" />
            ) : (
              <Volume2 className="h-3.5 w-3.5 text-[#36D4FF]" />
            )}
            <span>{settings.muted ? 'Muted' : 'Audio On'}</span>
          </button>

          <button
            type="button"
            {...btnBind('btn-reset-view')}
            onClick={() => {
              onUiButtonSound('btn-reset-view', 'activate');
              onResetView();
            }}
            className="flex cursor-pointer items-center gap-1.5 whitespace-nowrap rounded border border-[#B5C2C8]/25 bg-[#102430] px-2.5 py-1.5 text-xs font-medium text-[#E8F7FF] transition-colors hover:border-[#D8BD86]"
          >
            <RotateCcw className="h-3.5 w-3.5 text-[#B5C2C8]" />
            <span>Reset</span>
          </button>

          <button
            type="button"
            {...btnBind('btn-fullscreen')}
            onClick={() => {
              onUiButtonSound('btn-fullscreen', isFullscreen ? 'deactivate' : 'activate');
              onToggleFullscreen();
            }}
            className="flex cursor-pointer items-center gap-1.5 whitespace-nowrap rounded border border-[#B5C2C8]/25 bg-[#102430] px-2.5 py-1.5 text-xs font-medium text-[#E8F7FF] transition-colors hover:border-[#36D4FF]"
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
            {...btnBind('btn-close-dock')}
            onClick={() => {
              onUiButtonSound('btn-close-dock', 'deactivate');
              onClose();
            }}
            aria-label="Hide controls"
            className="flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded border border-[#B5C2C8]/20 text-[#B5C2C8] transition-colors hover:border-[#36D4FF] hover:text-[#E8F7FF]"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* TAB 1: SPATIAL AUDIO MIXER */}
      {tab === 'audio' && (
        <div className="mt-3.5">
          <div className="grid grid-cols-1 gap-x-6 gap-y-2.5 sm:grid-cols-2 lg:grid-cols-4">
            <ControlSlider
              id="ctrl-master-vol"
              label="Master Volume"
              value={settings.masterVolume}
              min={0}
              max={1}
              step={0.02}
              display={`${Math.round(settings.masterVolume * 100)}%`}
              onChange={(v) => onChangeSettings({ masterVolume: v })}
            />
            <ControlSlider
              id="ctrl-ambient-vol"
              label="Ambient Volume"
              value={settings.ambientVolume}
              min={0}
              max={1}
              step={0.02}
              display={`${Math.round(settings.ambientVolume * 100)}%`}
              onChange={(v) => onChangeSettings({ ambientVolume: v })}
            />
            <ControlSlider
              id="ctrl-mech-vol"
              label="Mechanical Volume"
              value={settings.mechanicalVolume}
              min={0}
              max={1}
              step={0.02}
              display={`${Math.round(settings.mechanicalVolume * 100)}%`}
              onChange={(v) => onChangeSettings({ mechanicalVolume: v })}
            />
            <ControlSlider
              id="ctrl-elec-vol"
              label="Electronic Volume"
              value={settings.electronicVolume}
              min={0}
              max={1}
              step={0.02}
              display={`${Math.round(settings.electronicVolume * 100)}%`}
              onChange={(v) => onChangeSettings({ electronicVolume: v })}
            />
            <ControlSlider
              id="ctrl-core-vol"
              label="Core Energy Volume"
              value={settings.coreVolume}
              min={0}
              max={1}
              step={0.02}
              display={`${Math.round(settings.coreVolume * 100)}%`}
              onChange={(v) => onChangeSettings({ coreVolume: v })}
            />
            <ControlSlider
              id="ctrl-btn-vol"
              label="Button Volume"
              value={settings.buttonVolume}
              min={0}
              max={1}
              step={0.02}
              display={`${Math.round(settings.buttonVolume * 100)}%`}
              onChange={(v) => onChangeSettings({ buttonVolume: v })}
            />
            <ControlSlider
              id="ctrl-hover-vol"
              label="Hover Volume"
              value={settings.hoverVolume}
              min={0}
              max={1}
              step={0.02}
              display={`${Math.round(settings.hoverVolume * 100)}%`}
              onChange={(v) => onChangeSettings({ hoverVolume: v })}
            />
            <ControlSlider
              id="ctrl-audio-intensity"
              label="Audio Intensity"
              value={settings.audioIntensity}
              min={0.2}
              max={1.6}
              step={0.05}
              display={`${Math.round(settings.audioIntensity * 100)}%`}
              onChange={(v) => onChangeSettings({ audioIntensity: v })}
            />
          </div>

          <div className="mt-3 flex flex-wrap items-center gap-2.5 border-t border-[#B5C2C8]/12 pt-3">
            <ToggleButton
              label="Spatial Audio"
              active={settings.spatialAudio}
              {...btnBind('toggle-spatial')}
              onClick={() => {
                const next = !settings.spatialAudio;
                onUiButtonSound('toggle-spatial', next ? 'activate' : 'deactivate');
                onChangeSettings({ spatialAudio: next });
              }}
            />
            <ToggleButton
              label="Mechanical Detents"
              active={settings.mechanicalDetents}
              {...btnBind('toggle-detents')}
              onClick={() => {
                const next = !settings.mechanicalDetents;
                onUiButtonSound('toggle-detents', next ? 'activate' : 'deactivate');
                onChangeSettings({ mechanicalDetents: next });
              }}
            />
            <ToggleButton
              label="Mute All Sounds"
              active={settings.muted}
              {...btnBind('toggle-mute-all')}
              onClick={onToggleMute}
            />
          </div>
        </div>
      )}

      {/* TAB 2: OUTER MEASUREMENT RING MECHANICAL PHYSICS */}
      {tab === 'ring' && (
        <div className="mt-3.5">
          <div className="grid grid-cols-1 gap-x-6 gap-y-3 sm:grid-cols-3">
            <ControlSlider
              id="ctrl-ring-sens"
              label="Scroll Sensitivity"
              value={settings.outerRingScrollSensitivity}
              min={0.25}
              max={3.0}
              step={0.05}
              display={`${settings.outerRingScrollSensitivity.toFixed(2)}°`}
              onChange={(v) => onChangeSettings({ outerRingScrollSensitivity: v })}
            />
            <ControlSlider
              id="ctrl-ring-inertia"
              label="Outer-Ring Inertia"
              value={settings.outerRingInertia}
              min={0.2}
              max={2.5}
              step={0.05}
              display={`${settings.outerRingInertia.toFixed(2)}x`}
              onChange={(v) => onChangeSettings({ outerRingInertia: v })}
            />
            <ControlSlider
              id="ctrl-ring-friction"
              label="Outer-Ring Friction"
              value={settings.outerRingFriction}
              min={0.5}
              max={6.0}
              step={0.1}
              display={settings.outerRingFriction.toFixed(1)}
              onChange={(v) => onChangeSettings({ outerRingFriction: v })}
            />
          </div>

          <div className="mt-3.5 flex flex-wrap items-center justify-between gap-3 border-t border-[#B5C2C8]/12 pt-3">
            <div className="flex flex-wrap items-center gap-3">
              <span className="text-xs text-[#B5C2C8]">Angular Snap Precision</span>
              <div className="flex items-center gap-1 rounded-md bg-[#0C1722] p-1">
                {SNAP_OPTIONS.map((deg) => (
                  <button
                    key={deg}
                    type="button"
                    {...btnBind(`snap-${deg}`)}
                    onClick={() => {
                      onUiButtonSound(`snap-${deg}`, 'activate');
                      onChangeSettings({ outerRingSnapPrecisionDeg: deg });
                    }}
                    className={`cursor-pointer rounded px-2.5 py-1 font-hud-mono text-xs transition-colors ${
                      settings.outerRingSnapPrecisionDeg === deg
                        ? 'bg-[#20333E] text-[#E8F7FF]'
                        : 'text-[#B5C2C8] hover:text-[#E8F7FF]'
                    }`}
                  >
                    {deg}°
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center gap-3">
              <span className="font-hud-mono text-xs text-[#D8BD86]">
                Dial {outerRingDeg.toFixed(1).padStart(5, '0')}°
              </span>
              <ToggleButton
                label="Reverse Direction"
                active={settings.outerRingReverseDirection}
                {...btnBind('toggle-reverse')}
                onClick={() => {
                  const next = !settings.outerRingReverseDirection;
                  onUiButtonSound('toggle-reverse', next ? 'activate' : 'deactivate');
                  onChangeSettings({ outerRingReverseDirection: next });
                }}
              />
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: VISUALS & RENDERING */}
      {tab === 'visuals' && (
        <div className="mt-3.5">
          <div className="grid grid-cols-1 gap-x-6 gap-y-3 sm:grid-cols-2 lg:grid-cols-3">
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

          {/* Spectral Waterfall CRT Glow, Real-Time Bloom Color Tinting, Waveform Profiles & Persistence */}
          <div className="mt-3.5 border-t border-[#B5C2C8]/12 pt-3">
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <span className="font-hud-mono text-[11px] tracking-wider text-[#8CE8FF]">
                Spectral Waterfall CRT
              </span>
              <div className="flex flex-wrap items-center gap-1 rounded-md bg-[#0C1722] p-0.5" role="group" aria-label="Bloom color tint">
                {BLOOM_TINT_OPTIONS.map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    aria-pressed={settings.waterfallBloomTintPreset === opt.value}
                    {...btnBind(`tint-${opt.value}`)}
                    onClick={() => {
                      onUiButtonSound(`tint-${opt.value}`, 'activate');
                      onChangeSettings({ waterfallBloomTintPreset: opt.value });
                    }}
                    className={`flex cursor-pointer items-center gap-1.5 rounded px-2 py-0.5 text-[11px] font-medium whitespace-nowrap transition-colors ${
                      settings.waterfallBloomTintPreset === opt.value
                        ? 'bg-[#20333E] text-[#E8F7FF]'
                        : 'text-[#B5C2C8] hover:text-[#E8F7FF]'
                    }`}
                  >
                    <span
                      className="h-2 w-2 shrink-0 rounded-full"
                      style={{ background: opt.swatch }}
                      aria-hidden="true"
                    />
                    <span>{opt.label}</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
              <span className="text-[11px] text-[#B5C2C8]">Frequency Waveform Profile</span>
              <div
                className="flex flex-wrap items-center gap-1 rounded-md bg-[#0C1722] p-0.5"
                role="group"
                aria-label="Waveform profile"
              >
                {WATERFALL_WAVEFORM_PROFILES.map((profile) => (
                  <button
                    key={profile.id}
                    type="button"
                    aria-pressed={settings.waterfallWaveformProfile === profile.id}
                    title={`${profile.label} (${profile.bandLabel}) — ${profile.description}`}
                    {...btnBind(`dock-wf-profile-${profile.id}`)}
                    onClick={() => {
                      onUiButtonSound(`dock-wf-profile-${profile.id}`, 'activate');
                      onChangeSettings({ waterfallWaveformProfile: profile.id });
                    }}
                    className={`cursor-pointer rounded px-2 py-0.5 font-hud-mono text-[11px] whitespace-nowrap transition-colors ${
                      settings.waterfallWaveformProfile === profile.id
                        ? 'bg-[#20333E] text-[#E8F7FF]'
                        : 'text-[#B5C2C8] hover:text-[#E8F7FF]'
                    }`}
                  >
                    {profile.shortLabel}
                  </button>
                ))}
              </div>
            </div>
            <div className="grid grid-cols-1 gap-x-5 gap-y-2.5 sm:grid-cols-2 lg:grid-cols-4">
              <ControlSlider
                id="ctrl-wf-glow"
                label="Waterfall Glow & Bloom"
                value={settings.waterfallGlowBoost}
                min={0.3}
                max={2.2}
                step={0.05}
                display={`${Math.round(settings.waterfallGlowBoost * 100)}%`}
                onChange={(v) => onChangeSettings({ waterfallGlowBoost: v })}
              />
              <ControlSlider
                id="ctrl-wf-tint-mix"
                label="Bloom Tint Mix"
                value={settings.waterfallBloomTintMix}
                min={0}
                max={1}
                step={0.02}
                display={`${Math.round(settings.waterfallBloomTintMix * 100)}%`}
                onChange={(v) => onChangeSettings({ waterfallBloomTintMix: v })}
              />
              <ControlSlider
                id="ctrl-wf-persistence"
                label="Phosphor Persistence"
                value={settings.waterfallPersistence}
                min={0}
                max={1}
                step={0.02}
                display={`${Math.round(settings.waterfallPersistence * 100)}%`}
                onChange={(v) => onChangeSettings({ waterfallPersistence: v })}
              />
              <ControlSlider
                id="ctrl-wf-wake"
                label="Scanline Wake Decay"
                value={settings.waterfallScanlineWake}
                min={0}
                max={1}
                step={0.02}
                display={`${Math.round(settings.waterfallScanlineWake * 100)}%`}
                onChange={(v) => onChangeSettings({ waterfallScanlineWake: v })}
              />
            </div>

            {/* Toggleable CRT Phosphor Burn-In Persistence Trail Decay Row */}
            <div className="mt-2.5 flex flex-wrap items-center justify-between gap-4 rounded-md border border-[#B5C2C8]/12 bg-[#0A141E]/85 px-3 py-2">
              <div className="flex items-center gap-3">
                <ToggleButton
                  label="CRT Phosphor Burn-In"
                  active={settings.waterfallBurnInEnabled}
                  {...btnBind('toggle-wf-burnin')}
                  onClick={() => {
                    const next = !settings.waterfallBurnInEnabled;
                    onUiButtonSound('toggle-wf-burnin', next ? 'activate' : 'deactivate');
                    onChangeSettings({ waterfallBurnInEnabled: next });
                  }}
                />
                <span className="hidden text-[11px] text-[#B5C2C8]/80 md:inline">
                  Screen-fixed afterimage retention &amp; exponential decay
                </span>
              </div>
              <div className="w-full sm:w-64">
                <ControlSlider
                  id="ctrl-wf-burnin-decay"
                  label="Burn-In Trail Decay"
                  value={settings.waterfallBurnInDecay}
                  min={0.15}
                  max={0.98}
                  step={0.01}
                  disabled={!settings.waterfallBurnInEnabled}
                  display={
                    settings.waterfallBurnInEnabled
                      ? `${resolveBurnInDecayParams(settings.waterfallBurnInDecay, true).retentionSeconds.toFixed(1)}s`
                      : 'Off'
                  }
                  onChange={(v) => onChangeSettings({ waterfallBurnInDecay: v })}
                />
              </div>
            </div>

            {/* Custom RGB Phosphor Scanline Emission Tint Calibration Row */}
            {(() => {
              const r = Math.max(0, Math.min(255, Math.round(settings.waterfallScanlineR)));
              const g = Math.max(0, Math.min(255, Math.round(settings.waterfallScanlineG)));
              const b = Math.max(0, Math.min(255, Math.round(settings.waterfallScanlineB)));
              const hex = `#${[r, g, b].map((c) => c.toString(16).padStart(2, '0')).join('').toUpperCase()}`;
              return (
                <div className="mt-2 flex flex-wrap items-center justify-between gap-3 rounded-md border border-[#B5C2C8]/12 bg-[#0A141E]/85 px-3 py-2">
                  <div className="flex items-center gap-2.5">
                    <ToggleButton
                      label="Scanline RGB Tint"
                      active={settings.waterfallScanlineRgbEnabled}
                      {...btnBind('toggle-wf-scanline-rgb')}
                      onClick={() => {
                        const next = !settings.waterfallScanlineRgbEnabled;
                        onUiButtonSound('toggle-wf-scanline-rgb', next ? 'activate' : 'deactivate');
                        onChangeSettings({ waterfallScanlineRgbEnabled: next });
                      }}
                    />
                    <span
                      className="h-3.5 w-3.5 shrink-0 rounded-sm border border-[#E8F7FF]/30"
                      style={{
                        backgroundColor: `rgb(${r}, ${g}, ${b})`,
                        boxShadow: settings.waterfallScanlineRgbEnabled
                          ? `0 0 8px rgba(${r}, ${g}, ${b}, 0.75)`
                          : 'none',
                      }}
                      aria-hidden="true"
                    />
                    <span
                      data-testid="scanline-rgb-hex"
                      className="font-hud-mono text-[11px] text-[#E8F7FF]/90"
                    >
                      {hex}
                    </span>
                  </div>

                  <div className="grid w-full grid-cols-3 gap-3 sm:w-[390px]">
                    <div className="flex flex-col gap-1">
                      <div className="flex items-center justify-between font-hud-mono text-[10px]">
                        <label htmlFor="ctrl-wf-scan-r" className="text-[#FF7A8A]">
                          R
                        </label>
                        <span className="text-[#E8F7FF]">{r}</span>
                      </div>
                      <input
                        id="ctrl-wf-scan-r"
                        type="range"
                        min={0}
                        max={255}
                        step={1}
                        value={r}
                        onChange={(e) =>
                          onChangeSettings({
                            waterfallScanlineRgbEnabled: true,
                            waterfallScanlineR: parseInt(e.target.value, 10),
                          })
                        }
                        className="hud-slider w-full"
                      />
                    </div>
                    <div className="flex flex-col gap-1">
                      <div className="flex items-center justify-between font-hud-mono text-[10px]">
                        <label htmlFor="ctrl-wf-scan-g" className="text-[#5CF0A5]">
                          G
                        </label>
                        <span className="text-[#E8F7FF]">{g}</span>
                      </div>
                      <input
                        id="ctrl-wf-scan-g"
                        type="range"
                        min={0}
                        max={255}
                        step={1}
                        value={g}
                        onChange={(e) =>
                          onChangeSettings({
                            waterfallScanlineRgbEnabled: true,
                            waterfallScanlineG: parseInt(e.target.value, 10),
                          })
                        }
                        className="hud-slider w-full"
                      />
                    </div>
                    <div className="flex flex-col gap-1">
                      <div className="flex items-center justify-between font-hud-mono text-[10px]">
                        <label htmlFor="ctrl-wf-scan-b" className="text-[#5CE0FF]">
                          B
                        </label>
                        <span className="text-[#E8F7FF]">{b}</span>
                      </div>
                      <input
                        id="ctrl-wf-scan-b"
                        type="range"
                        min={0}
                        max={255}
                        step={1}
                        value={b}
                        onChange={(e) =>
                          onChangeSettings({
                            waterfallScanlineRgbEnabled: true,
                            waterfallScanlineB: parseInt(e.target.value, 10),
                          })
                        }
                        className="hud-slider w-full"
                      />
                    </div>
                  </div>
                </div>
              );
            })()}
          </div>

          <div className="mt-3.5 flex flex-wrap items-center justify-between gap-3 border-t border-[#B5C2C8]/12 pt-3">
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                aria-pressed={settings.quantumSuperposition}
                {...btnBind('toggle-quantum-state')}
                onClick={() => {
                  const next = !settings.quantumSuperposition;
                  onUiButtonSound('toggle-quantum-state', next ? 'activate' : 'deactivate');
                  onChangeSettings({ quantumSuperposition: next });
                }}
                className={`inline-flex cursor-pointer items-center gap-2 rounded-md border px-2.5 py-1.5 text-xs font-medium whitespace-nowrap transition-colors ${
                  settings.quantumSuperposition
                    ? 'border-[#9D74FF]/75 bg-[#1B1838] text-[#EDE6FF] shadow-[0_0_12px_rgba(146,112,255,0.28)]'
                    : 'border-[#B5C2C8]/20 bg-[#0C1722] text-[#B5C2C8] hover:border-[#6FE4FF]/45 hover:text-[#E8F7FF]'
                }`}
              >
                <span
                  className={`h-2 w-2 shrink-0 rounded-full transition-colors ${
                    settings.quantumSuperposition
                      ? 'bg-[#B996FF] shadow-[0_0_8px_rgba(168,125,255,0.95)]'
                      : 'bg-[#6F8796]'
                  }`}
                  aria-hidden="true"
                />
                <span>Quantum Probability State</span>
                <span
                  className={`font-hud-mono text-[10px] ${
                    settings.quantumSuperposition ? 'text-[#7DF4FF]' : 'text-[#8FA5B2]'
                  }`}
                >
                  {settings.quantumSuperposition ? '|Ψ⁺⟩ Entangled' : '|0⟩ Classical'}
                </span>
              </button>
            </div>

            <div className="flex items-center gap-2.5">
              <span className="text-xs text-[#B5C2C8]">Rendering Quality</span>
              <div className="flex items-center gap-1 rounded-md bg-[#0C1722] p-1">
                {QUALITY_OPTIONS.map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    {...btnBind(`quality-${opt.value}`)}
                    onClick={() => {
                      onUiButtonSound(`quality-${opt.value}`, 'activate');
                      onChangeSettings({ quality: opt.value });
                    }}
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
        </div>
      )}

      {/* Footer Shortcut Legend + Restore Defaults */}
      <div className="mt-3.5 flex flex-wrap items-center justify-between gap-3 border-t border-[#B5C2C8]/12 pt-2.5">
        <span className="font-hud-mono text-[11px] text-[#B5C2C8]/70">
          Scroll Rotate Ring · Ctrl+Scroll Zoom · Mid-Drag Pan · M Mute · Space Pause · R Reset · H Panel
        </span>
        <button
          type="button"
          {...btnBind('btn-restore-defaults')}
          onClick={() => {
            onUiButtonSound('btn-restore-defaults', 'activate');
            onRestoreDefaults();
          }}
          className="cursor-pointer whitespace-nowrap text-xs font-medium text-[#D8BD86] transition-colors hover:text-[#E8F7FF]"
        >
          Restore Defaults
        </button>
      </div>
    </section>
  );
}

interface ToggleButtonProps {
  label: string;
  active: boolean;
  onClick: () => void;
  onMouseEnter?: () => void;
  onPointerDown?: () => void;
  onPointerUp?: () => void;
}

function ToggleButton({
  label,
  active,
  onClick,
  onMouseEnter,
  onPointerDown,
  onPointerUp,
}: ToggleButtonProps) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      onMouseEnter={onMouseEnter}
      onPointerDown={onPointerDown}
      onPointerUp={onPointerUp}
      className={`cursor-pointer rounded border px-3 py-1 text-xs font-medium whitespace-nowrap transition-colors ${
        active
          ? 'border-[#36D4FF]/65 bg-[#143040] text-[#E8F7FF]'
          : 'border-[#B5C2C8]/20 bg-[#0C1722] text-[#B5C2C8] hover:border-[#B5C2C8]/45 hover:text-[#E8F7FF]'
      }`}
    >
      {label}: {active ? 'On' : 'Off'}
    </button>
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
  disabled?: boolean;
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
  disabled = false,
  onChange,
}: ControlSliderProps) {
  return (
    <div className={`flex flex-col gap-1.5 transition-opacity ${disabled ? 'opacity-45' : ''}`}>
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
        disabled={disabled}
        onChange={(e) => onChange(parseFloat(e.target.value))}
        className="hud-slider w-full disabled:cursor-not-allowed"
      />
    </div>
  );
}
