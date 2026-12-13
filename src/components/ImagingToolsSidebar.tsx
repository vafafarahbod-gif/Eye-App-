import {
  Activity,
  BarChart3,
  Bell,
  CircleDot,
  Crosshair,
  Eye,
  Film,
  Hexagon,
  Microscope,
  RotateCcw,
  Ruler,
  SlidersHorizontal,
  Tag,
  Upload,
  Zap,
  ZoomIn,
} from 'lucide-react';
import { ImagingModeId } from '../simulation/iridologyClinical';
import {
  IrisPhotoSourceKind,
  IrisToolMode,
  SpectralChannelMode,
} from '../simulation/irisAtlasGeometry';
import {
  MAX_PULSE_FREQUENCY_HZ,
  MAX_RIPPLE_SPEED,
  MIN_PULSE_FREQUENCY_HZ,
  MIN_RIPPLE_SPEED,
  PupilPulseConfig,
} from '../simulation/pupilPulsePhysics';

interface ImagingToolsSidebarProps {
  imagingMode: ImagingModeId;
  spectralChannel: SpectralChannelMode;
  reliefStrength: number;
  activeTool: IrisToolMode;
  nerveRingsEnabled: boolean;
  activeAlertEnabled: boolean;
  lacunaeOverlayEnabled: boolean;
  overlayOpacityPct: number;
  zoomValue: number;
  contrastValue: number;
  pupilPulseConfig: PupilPulseConfig;
  pulseTuningOpen: boolean;
  sourceKind: IrisPhotoSourceKind;
  customFileName: string | null;
  onSelectImagingMode: (mode: ImagingModeId) => void;
  onSelectSpectralChannel: (ch: SpectralChannelMode) => void;
  onChangeReliefStrength: (val: number) => void;
  onToggleLoupe: () => void;
  onToggleCaliper: () => void;
  onToggleMarkTarget: () => void;
  onToggleLacunae: () => void;
  onToggleNerveRings: () => void;
  onToggleActiveAlert: () => void;
  onChangeOverlayOpacity: (pct: number) => void;
  onChangeZoom: (z: number) => void;
  onChangeContrast: (c: number) => void;
  onChangePupilPulseConfig: (patch: Partial<PupilPulseConfig>) => void;
  onToggleAutoPulse: () => void;
  onTogglePulseTuning: () => void;
  onTriggerUploadIris: () => void;
  onTriggerInfraredImport: () => void;
  onRestoreReference: () => void;
  onOpenIntroVideo: () => void;
}

const SPECTRAL_CHANNELS: { id: SpectralChannelMode; label: string }[] = [
  { id: 'r', label: 'R' },
  { id: 'g', label: 'G' },
  { id: 'b', label: 'B' },
  { id: 'lum', label: 'Lum' },
  { id: 'rb', label: 'R−B' },
];

function InstrumentSwitchRow({
  testId,
  icon,
  label,
  checked,
  onToggle,
}: {
  testId: string;
  icon: React.ReactNode;
  label: string;
  checked: boolean;
  onToggle: () => void;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      data-testid={testId}
      onClick={onToggle}
      className="flex w-full cursor-pointer items-center justify-between gap-2 rounded-lg px-2 py-1 text-left transition-colors hover:bg-[#192B3E]/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8]"
    >
      <span className="flex items-center gap-2 text-[12.5px] font-medium text-[#CBD5E1]">
        <span className={checked ? 'text-[#7DD3FC]' : 'text-[#89A5BA]'} aria-hidden="true">
          {icon}
        </span>
        <span>{label}</span>
      </span>
      <span
        aria-hidden="true"
        className={`relative inline-flex h-[20px] w-[36px] shrink-0 items-center rounded-full border transition-colors duration-150 ${
          checked
            ? 'border-[#53C7F0]/80 bg-[#32A4CC]/85'
            : 'border-[#64748B]/40 bg-[#1B2A3B]'
        }`}
      >
        <span
          className={`inline-block h-[14px] w-[14px] rounded-full bg-[#F8FAFC] shadow-sm transition-transform duration-150 ${
            checked ? 'translate-x-[18px]' : 'translate-x-[2px]'
          }`}
        />
      </span>
    </button>
  );
}

export function ImagingToolsSidebar({
  imagingMode,
  spectralChannel,
  reliefStrength,
  activeTool,
  nerveRingsEnabled,
  activeAlertEnabled,
  lacunaeOverlayEnabled,
  overlayOpacityPct,
  zoomValue,
  contrastValue,
  pupilPulseConfig,
  pulseTuningOpen,
  sourceKind,
  customFileName,
  onSelectImagingMode,
  onSelectSpectralChannel,
  onChangeReliefStrength,
  onToggleLoupe,
  onToggleCaliper,
  onToggleMarkTarget,
  onToggleLacunae,
  onToggleNerveRings,
  onToggleActiveAlert,
  onChangeOverlayOpacity,
  onChangeZoom,
  onChangeContrast,
  onChangePupilPulseConfig,
  onToggleAutoPulse,
  onTogglePulseTuning,
  onTriggerUploadIris,
  onTriggerInfraredImport,
  onRestoreReference,
  onOpenIntroVideo,
}: ImagingToolsSidebarProps) {
  const modes: { id: ImagingModeId; label: string; icon: React.ReactNode }[] = [
    { id: 'rgb', label: 'RGB Visible', icon: <Eye className="h-4 w-4" /> },
    {
      id: 'infrared',
      label: 'Infrared Mode',
      icon: (
        <span className="inline-flex h-4 w-4 items-center justify-center">
          <CircleDot className="h-3.5 w-3.5 text-[#EF4444]" />
        </span>
      ),
    },
    { id: 'spectral', label: 'Spectral Analysis', icon: <Microscope className="h-4 w-4" /> },
    { id: 'rayid', label: 'Rayid Method', icon: <Tag className="h-4 w-4" /> },
    { id: 'topography', label: '3D Topography', icon: <BarChart3 className="h-4 w-4" /> },
  ];

  return (
    <aside
      data-testid="imaging-modes-sidebar"
      aria-label="Imaging Modes and Tools"
      className="no-print flex w-full shrink-0 flex-col justify-between rounded-xl border border-[#8AB0CC]/22 bg-[#0F1B29]/90 p-3 shadow-[0_14px_34px_rgba(0,0,0,0.45)] backdrop-blur-md lg:w-[262px] xl:w-[274px]"
    >
      <div className="space-y-2">
        {/* Panel Title */}
        <div>
          <h2 className="text-[12px] font-semibold tracking-[0.06em] text-[#E2EEF7]">
            IMAGING MODES &amp; TOOLS
          </h2>
          <p className="mt-1 text-[11px] font-medium text-[#94A3B8]">Mode</p>

          <div className="mt-1.5 space-y-1">
            {modes.map((m) => {
              const isActive = imagingMode === m.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  data-testid={`mode-${m.id}-btn`}
                  aria-pressed={isActive}
                  onClick={() => onSelectImagingMode(m.id)}
                  className={`flex w-full cursor-pointer items-center gap-2.5 rounded-lg border px-2.5 py-1.5 text-left text-[12.5px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8] ${
                    isActive
                      ? 'border-[#53C7F0]/75 bg-[#193A52]/80 text-[#F8FAFC] shadow-[inset_0_0_12px_rgba(56,189,248,0.16)]'
                      : 'border-transparent bg-transparent text-[#CBD5E1] hover:border-[#8AB0CC]/20 hover:bg-[#172638]/75 hover:text-white'
                  }`}
                >
                  <span
                    className={isActive ? 'text-[#7DD3FC]' : 'text-[#89A5BA]'}
                    aria-hidden="true"
                  >
                    {m.icon}
                  </span>
                  <span className="truncate">
                    {m.label}
                    {isActive ? ' - Active' : ''}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Contextual inline controls when Spectral, Topography, or Infrared mode is selected */}
          {imagingMode === 'spectral' && (
            <div className="mt-2.5 rounded-lg border border-[#38BDF8]/28 bg-[#0A1420]/85 p-2">
              <div className="mb-1.5 text-[11px] font-medium text-[#94A3B8]">
                Spectral Channel Band
              </div>
              <div className="grid grid-cols-5 gap-1">
                {SPECTRAL_CHANNELS.map((ch) => (
                  <button
                    key={ch.id}
                    type="button"
                    data-testid={`spectral-ch-${ch.id}`}
                    aria-pressed={spectralChannel === ch.id}
                    onClick={() => onSelectSpectralChannel(ch.id)}
                    className={`cursor-pointer rounded py-1 font-hud-mono text-[11px] font-medium transition-colors ${
                      spectralChannel === ch.id
                        ? 'bg-[#1D4E6B] text-[#E0F2FE] ring-1 ring-[#38BDF8]/70'
                        : 'bg-[#132030] text-[#94A3B8] hover:text-white'
                    }`}
                  >
                    {ch.label}
                  </button>
                ))}
              </div>
            </div>
          )}

          {imagingMode === 'topography' && (
            <div className="mt-2.5 rounded-lg border border-[#38BDF8]/28 bg-[#0A1420]/85 p-2.5">
              <div className="flex items-center justify-between text-[11px] text-[#94A3B8]">
                <span>Relief Elevation</span>
                <span className="font-hud-mono text-[#E2EEF7]">{reliefStrength.toFixed(1)}×</span>
              </div>
              <input
                type="range"
                min={0.6}
                max={3.8}
                step={0.1}
                value={reliefStrength}
                aria-label="3D Topography relief elevation"
                onChange={(e) => onChangeReliefStrength(Number(e.target.value))}
                className="clinical-slider mt-1.5 w-full"
              />
            </div>
          )}

          {imagingMode === 'infrared' && (
            <div className="mt-2 flex items-center justify-between gap-2 rounded-lg border border-[#EF4444]/30 bg-[#1A131A]/75 px-2.5 py-1.5 text-[11px] text-[#FCA5A5]">
              <span>Near-IR Filter</span>
              <button
                type="button"
                data-testid="sidebar-import-ir-btn"
                onClick={onTriggerInfraredImport}
                className="cursor-pointer font-medium text-[#F8FAFC] underline decoration-[#EF4444]/60 underline-offset-2 hover:text-[#FCA5A5]"
              >
                Load IR File
              </button>
            </div>
          )}

          {/* Compact Preserved Local Iris Upload Control */}
          <div className="mt-2 flex items-center gap-1.5 border-t border-[#8AB0CC]/14 pt-2">
            <button
              type="button"
              data-testid="upload-iris-btn"
              onClick={onTriggerUploadIris}
              className="inline-flex min-h-[30px] flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-[#8AB0CC]/26 bg-[#142334] px-2.5 py-1 text-[11.5px] font-medium text-[#E2EEF7] transition-colors hover:border-[#38BDF8]/65 hover:bg-[#1B3148] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8]"
            >
              <Upload className="h-3.5 w-3.5 text-[#7DD3FC]" aria-hidden="true" />
              <span className="truncate">
                {sourceKind === 'reference' ? 'Upload Iris Photo' : 'Replace Iris'}
              </span>
            </button>
            {sourceKind !== 'reference' && (
              <button
                type="button"
                data-testid="restore-reference-btn"
                onClick={onRestoreReference}
                title="Restore reference blue iris"
                className="inline-flex min-h-[30px] cursor-pointer items-center gap-1 rounded-lg border border-[#8AB0CC]/24 bg-[#101C2A] px-2 py-1 text-[11.5px] text-[#94A3B8] transition-colors hover:border-[#38BDF8]/50 hover:text-white"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Reset</span>
              </button>
            )}
            <button
              type="button"
              data-testid="play-intro-video-btn"
              onClick={onOpenIntroVideo}
              title="Play bundled 4:3 optical intro video"
              className="inline-flex min-h-[30px] cursor-pointer items-center gap-1 rounded-lg border border-[#8AB0CC]/24 bg-[#101C2A] px-2 py-1 text-[11.5px] font-medium text-[#CBD5E1] transition-colors hover:border-[#38BDF8]/55 hover:bg-[#172C40] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8]"
            >
              <Film className="h-3.5 w-3.5 text-[#7DD3FC]" aria-hidden="true" />
              <span>Video</span>
            </button>
          </div>
          {customFileName && (
            <p className="mt-1 truncate font-hud-mono text-[10px] text-[#7DD3FC]" title={customFileName}>
              Local: {customFileName}
            </p>
          )}
        </div>

        {/* Diagnostic Instruments Toggle Switches */}
        <div className="border-t border-[#8AB0CC]/14 pt-2">
          <h3 className="mb-1 text-[10.5px] font-semibold tracking-[0.07em] text-[#94A3B8]">
            DIAGNOSTIC INSTRUMENTS
          </h3>
          <div className="space-y-0.5">
            <InstrumentSwitchRow
              testId="toggle-loupe"
              icon={<ZoomIn className="h-4 w-4" />}
              label="4.0x Loupe"
              checked={activeTool === 'loupe'}
              onToggle={onToggleLoupe}
            />
            <InstrumentSwitchRow
              testId="toggle-caliper"
              icon={<Ruler className="h-4 w-4" />}
              label="Caliper Tool"
              checked={activeTool === 'caliper'}
              onToggle={onToggleCaliper}
            />
            <InstrumentSwitchRow
              testId="toggle-target"
              icon={<Crosshair className="h-4 w-4" />}
              label="Mark Target"
              checked={activeTool === 'target'}
              onToggle={onToggleMarkTarget}
            />
            <InstrumentSwitchRow
              testId="toggle-lacunae"
              icon={<Hexagon className="h-4 w-4" />}
              label="Lacunae Detect"
              checked={lacunaeOverlayEnabled || activeTool === 'lacunae'}
              onToggle={onToggleLacunae}
            />
            <InstrumentSwitchRow
              testId="toggle-nerve-rings"
              icon={<Zap className="h-4 w-4" />}
              label="Nerve Rings"
              checked={nerveRingsEnabled}
              onToggle={onToggleNerveRings}
            />
            <InstrumentSwitchRow
              testId="toggle-active-alert"
              icon={<Bell className="h-4 w-4" />}
              label="Active Alert"
              checked={activeAlertEnabled}
              onToggle={onToggleActiveAlert}
            />
          </div>
        </div>
      </div>

      {/* Bottom Sliders: Overlay Opacity, Zoom, Contrast & Optical Pupil Pulse */}
      <div className="mt-2 space-y-2 border-t border-[#8AB0CC]/16 pt-2">
        <div>
          <div className="flex items-center justify-between text-[11.5px] text-[#CBD5E1]">
            <span>Overlay Opacity:</span>
            <span className="font-hud-mono font-medium text-[#F1F5F9]">
              {Math.round(overlayOpacityPct)}%
            </span>
          </div>
          <input
            type="range"
            data-testid="slider-overlay-opacity"
            min={0}
            max={100}
            step={1}
            value={overlayOpacityPct}
            aria-label="Overlay Opacity"
            onChange={(e) => onChangeOverlayOpacity(Number(e.target.value))}
            className="clinical-slider mt-1.5 w-full"
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <div className="flex items-center justify-between text-[11.5px] text-[#CBD5E1]">
              <span>Zoom:</span>
              <span className="font-hud-mono font-medium text-[#F1F5F9]">
                {zoomValue.toFixed(1)}x
              </span>
            </div>
            <input
              type="range"
              data-testid="slider-zoom"
              min={1}
              max={3.5}
              step={0.1}
              value={zoomValue}
              aria-label="Zoom magnification"
              onChange={(e) => onChangeZoom(Number(e.target.value))}
              className="clinical-slider mt-1.5 w-full"
            />
          </div>
          <div>
            <div className="flex items-center justify-between text-[11.5px] text-[#CBD5E1]">
              <span>Contrast</span>
              <span className="font-hud-mono text-[11px] text-[#94A3B8]">
                {Math.round(contrastValue * 100)}%
              </span>
            </div>
            <input
              type="range"
              data-testid="slider-contrast"
              min={0.6}
              max={1.6}
              step={0.05}
              value={contrastValue}
              aria-label="Optical contrast"
              onChange={(e) => onChangeContrast(Number(e.target.value))}
              className="clinical-slider mt-1.5 w-full"
            />
          </div>
        </div>

        {/* Adjustable Optical Pupil Pulse Frequency & Shockwave Speed */}
        <div className="grid grid-cols-2 gap-3 border-t border-[#8AB0CC]/14 pt-2">
          <div>
            <div className="flex items-center justify-between gap-1 text-[11px] text-[#CBD5E1]">
              <button
                type="button"
                data-testid="toggle-auto-pulse"
                aria-pressed={pupilPulseConfig.autoPulseEnabled}
                title={
                  pupilPulseConfig.autoPulseEnabled
                    ? 'Continuous rhythmic pupil pulse active — click to switch to manual trigger only'
                    : 'Manual click-only pupil pulse — click to enable rhythmic auto pulse'
                }
                onClick={onToggleAutoPulse}
                className={`cursor-pointer truncate text-left font-medium transition-colors focus-visible:outline-none focus-visible:underline ${
                  pupilPulseConfig.autoPulseEnabled
                    ? 'text-[#7DD3FC] hover:text-[#BAE6FD]'
                    : 'text-[#94A3B8] hover:text-white'
                }`}
              >
                Pulse{pupilPulseConfig.autoPulseEnabled ? '' : ' (Man)'}
              </button>
              <span className="font-hud-mono text-[10.5px] font-medium text-[#F1F5F9]">
                {pupilPulseConfig.frequencyHz.toFixed(2)}Hz
              </span>
            </div>
            <input
              type="range"
              data-testid="slider-pulse-freq"
              min={MIN_PULSE_FREQUENCY_HZ}
              max={MAX_PULSE_FREQUENCY_HZ}
              step={0.05}
              value={pupilPulseConfig.frequencyHz}
              aria-label="Pupil pulse frequency in Hertz"
              onChange={(e) =>
                onChangePupilPulseConfig({ frequencyHz: Number(e.target.value) })
              }
              className="clinical-slider mt-1.5 w-full"
            />
          </div>
          <div>
            <div className="flex items-center justify-between gap-1 text-[11px] text-[#CBD5E1]">
              <span>Speed</span>
              <div className="flex items-center gap-1.5">
                <span className="font-hud-mono text-[10.5px] text-[#94A3B8]">
                  {pupilPulseConfig.waveSpeed.toFixed(2)}x
                </span>
                <button
                  type="button"
                  data-testid="toggle-pulse-tuning"
                  aria-expanded={pulseTuningOpen}
                  title="Fine-tune shockwave decay & frequency harmonics in real time"
                  onClick={onTogglePulseTuning}
                  className={`inline-flex cursor-pointer items-center gap-0.5 rounded px-1 py-0.5 text-[10px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#38BDF8] ${
                    pulseTuningOpen
                      ? 'bg-[#1A4360] text-[#E0F2FE] ring-1 ring-[#38BDF8]/70'
                      : 'bg-[#132234] text-[#7DD3FC] hover:bg-[#1B334B] hover:text-white'
                  }`}
                >
                  <SlidersHorizontal className="h-2.5 w-2.5" aria-hidden="true" />
                  <span>Tune</span>
                </button>
              </div>
            </div>
            <input
              type="range"
              data-testid="slider-ripple-speed"
              min={MIN_RIPPLE_SPEED}
              max={MAX_RIPPLE_SPEED}
              step={0.05}
              value={pupilPulseConfig.waveSpeed}
              aria-label="Shockwave ripple propagation speed"
              onChange={(e) =>
                onChangePupilPulseConfig({ waveSpeed: Number(e.target.value) })
              }
              className="clinical-slider mt-1.5 w-full"
            />
          </div>
        </div>

        {activeTool !== 'analyze' && (
          <div className="flex items-center justify-between rounded-md border border-[#38BDF8]/30 bg-[#0A1826] px-2.5 py-1.5 text-[11px] text-[#7DD3FC]">
            <span className="flex items-center gap-1.5">
              <Activity className="h-3.5 w-3.5" aria-hidden="true" />
              Active: {activeTool}
            </span>
            <button
              type="button"
              onClick={
                activeTool === 'loupe'
                  ? onToggleLoupe
                  : activeTool === 'caliper'
                    ? onToggleCaliper
                    : activeTool === 'target'
                      ? onToggleMarkTarget
                      : onToggleLacunae
              }
              className="cursor-pointer font-semibold text-white hover:underline"
            >
              Done
            </button>
          </div>
        )}
      </div>
    </aside>
  );
}
