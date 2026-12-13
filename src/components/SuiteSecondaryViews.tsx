import {
  Activity,
  ArrowRight,
  Check,
  Copy,
  Download,
  Eye,
  FileJson,
  FileText,
  Printer,
  RotateCcw,
  Search,
  Sliders,
  Upload,
  UserPlus,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import {
  ChartLanguageMode,
  ClinicalSectorSpec,
  EyeSide,
  filterPatientRecords,
  getSectorByHour,
  ImagingModeId,
  NavSectionId,
  OrganStressBar,
  PatientRecord,
} from '../simulation/iridologyClinical';
import {
  CustomIrisFraming,
  IrisAnnotation,
  IrisPhotoSourceKind,
  RAYID_HISTORICAL_LEGEND,
  RgbChannelPhotometry,
  SectorPhotometryResult,
  SpectralChannelMode,
} from '../simulation/irisAtlasGeometry';
import { IrisRingPhotometricMeasurement } from '../simulation/irisPixelAnalysis';
import {
  MAX_HARMONIC_DEPTH,
  MAX_HARMONIC_RATIO,
  MAX_PULSE_FREQUENCY_HZ,
  MAX_RIPPLE_DECAY,
  MAX_RIPPLE_SMOOTHNESS,
  MAX_RIPPLE_SPEED,
  MIN_HARMONIC_DEPTH,
  MIN_HARMONIC_RATIO,
  MIN_PULSE_FREQUENCY_HZ,
  MIN_RIPPLE_DECAY,
  MIN_RIPPLE_SMOOTHNESS,
  MIN_RIPPLE_SPEED,
  PUPIL_PULSE_PRESETS,
  PupilPulseConfig,
} from '../simulation/pupilPulsePhysics';
import { PupilPulseWaveformPreview } from './PupilPulseControls';

/* ========================================================================= */
/* 1. DASHBOARD VIEW                                                         */
/* ========================================================================= */
export function DashboardView({
  patients,
  activePatient,
  pupilTonus,
  activeSector,
  measurement,
  stressBars,
  annotationsCount,
  onSelectPatientAndAnalyze,
  onNavigate,
}: {
  patients: PatientRecord[];
  activePatient: PatientRecord;
  pupilTonus: { pct: number; label: string; isOptimal: boolean };
  activeSector: ClinicalSectorSpec;
  measurement: IrisRingPhotometricMeasurement | null;
  stressBars: OrganStressBar[];
  annotationsCount: number;
  onSelectPatientAndAnalyze: (patientId: string) => void;
  onNavigate: (section: NavSectionId) => void;
}) {
  return (
    <section
      data-testid="dashboard-view"
      className="mx-auto flex w-full max-w-[1280px] flex-1 flex-col gap-6 overflow-y-auto px-4 py-6 lg:px-8"
    >
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#8AB0CC]/16 pb-4">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-[#F8FAFC]">
            Clinical Diagnostics Overview
          </h1>
          <p className="mt-1 text-sm text-[#94A3B8]">
            Active session for {activePatient.name} ({activePatient.id} · {activePatient.eye}) —
            Denny Johnson &amp; Jensen reference protocol.
          </p>
        </div>
        <button
          type="button"
          onClick={() => onNavigate('interactive-analysis')}
          className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-[#38BDF8]/65 bg-[#15364F] px-4 py-2 text-xs font-semibold text-[#F8FAFC] transition-colors hover:bg-[#1C4766]"
        >
          <span>Open Interactive Analysis</span>
          <ArrowRight className="h-3.5 w-3.5 text-[#7DD3FC]" aria-hidden="true" />
        </button>
      </div>

      {/* Key Clinical Telemetry Metrics */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-[#8AB0CC]/20 bg-[#0F1B29]/90 p-4">
          <p className="text-xs text-[#94A3B8]">Pupil Tonus Index</p>
          <p className="mt-1.5 font-hud-mono text-2xl font-semibold text-[#F8FAFC]">
            {pupilTonus.pct.toFixed(1)}%
          </p>
          <p
            className={`mt-1 text-xs font-medium ${
              pupilTonus.isOptimal ? 'text-[#34D399]' : 'text-[#F59E0B]'
            }`}
          >
            {pupilTonus.label} · {activePatient.collaretteStatus}
          </p>
        </div>

        <div className="rounded-xl border border-[#8AB0CC]/20 bg-[#0F1B29]/90 p-4">
          <p className="text-xs text-[#94A3B8]">Focused Sector</p>
          <p className="mt-1.5 text-lg font-semibold text-[#F8FAFC]">{activeSector.zoneTitle}</p>
          <p className="mt-1 text-xs text-[#7DD3FC]">
            {activeSector.clockText} · {activeSector.statusTag}
          </p>
        </div>

        <div className="rounded-xl border border-[#8AB0CC]/20 bg-[#0F1B29]/90 p-4">
          <p className="text-xs text-[#94A3B8]">Measured Stromal Luminance</p>
          <p className="mt-1.5 font-hud-mono text-2xl font-semibold text-[#F8FAFC]">
            {measurement ? `${measurement.meanLuminancePct.toFixed(1)}%` : '—'}
          </p>
          <p className="mt-1 font-hud-mono text-xs text-[#94A3B8]">
            {measurement
              ? `${measurement.sampleCount.toLocaleString()} px · ${measurement.meanHex}`
              : 'Analyzing central iris buffer'}
          </p>
        </div>

        <div className="rounded-xl border border-[#8AB0CC]/20 bg-[#0F1B29]/90 p-4">
          <p className="text-xs text-[#94A3B8]">Session Markers &amp; Records</p>
          <p className="mt-1.5 font-hud-mono text-2xl font-semibold text-[#F8FAFC]">
            {patients.length} <span className="text-sm font-normal text-[#94A3B8]">patients</span>
          </p>
          <p className="mt-1 text-xs text-[#94A3B8]">
            {annotationsCount} active optical annotations
          </p>
        </div>
      </div>

      {/* Two-Column Clinical Summary */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="rounded-xl border border-[#8AB0CC]/20 bg-[#0F1B29]/90 p-5 lg:col-span-2">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-[#F8FAFC]">Recent Patient Evaluations</h2>
            <button
              type="button"
              onClick={() => onNavigate('patient-records')}
              className="cursor-pointer text-xs font-medium text-[#7DD3FC] hover:underline"
            >
              Manage all records
            </button>
          </div>
          <div className="mt-4 divide-y divide-[#8AB0CC]/14">
            {patients.map((p) => {
              const isCurrent = p.id === activePatient.id;
              return (
                <div
                  key={p.id}
                  className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
                >
                  <div>
                    <p className="text-sm font-medium text-[#F1F5F9]">
                      {p.name}{' '}
                      <span className="font-hud-mono text-xs text-[#94A3B8]">
                        · {p.id} · {p.eye}
                      </span>
                    </p>
                    <p className="mt-0.5 text-xs text-[#94A3B8]">
                      Rayid: {p.rayidProfileTitle} · Last scan {p.lastScanDate}
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="font-hud-mono text-xs text-[#34D399]">
                      Tonus {p.pupilTonusPct.toFixed(1)}%
                    </span>
                    <button
                      type="button"
                      onClick={() => onSelectPatientAndAnalyze(p.id)}
                      className={`cursor-pointer rounded-md border px-3 py-1.5 text-xs font-medium transition-colors ${
                        isCurrent
                          ? 'border-[#38BDF8]/65 bg-[#17364F] text-white'
                          : 'border-[#8AB0CC]/25 bg-[#122030] text-[#CBD5E1] hover:border-[#38BDF8]/50 hover:text-white'
                      }`}
                    >
                      {isCurrent ? 'Active Scan' : 'Inspect Eye'}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="flex flex-col justify-between rounded-xl border border-[#8AB0CC]/20 bg-[#0F1B29]/90 p-5">
          <div>
            <h2 className="text-sm font-semibold text-[#F8FAFC]">Organ Stress Load Distribution</h2>
            <p className="mt-1 text-xs text-[#94A3B8]">
              12-sector optical contrast &amp; clinical load profile for {activePatient.name}.
            </p>
            <div className="mt-5 flex h-28 items-end gap-1.5 border-b border-[#8AB0CC]/18 pb-1">
              {stressBars.map((bar) => (
                <div key={bar.index} className="flex h-full flex-1 items-end">
                  <span
                    style={{ height: `${bar.score}%` }}
                    title={`${bar.label}: ${bar.score}%`}
                    className={`w-full rounded-t-[2px] ${
                      bar.tier === 'alert'
                        ? 'bg-[#F59E0B]'
                        : bar.tier === 'mild'
                          ? 'bg-[#38BDF8]'
                          : 'bg-[#4E89AE]'
                    }`}
                  />
                </div>
              ))}
            </div>
          </div>

          <div className="mt-5 space-y-2 border-t border-[#8AB0CC]/14 pt-4 text-xs text-[#CBD5E1]">
            <p className="font-medium text-[#F1F5F9]">Clinician Observation</p>
            <p className="leading-relaxed text-[#94A3B8]">{activePatient.clinicianNotes}</p>
          </div>
        </div>
      </div>
    </section>
  );
}

/* ========================================================================= */
/* 2. PATIENT RECORDS VIEW                                                   */
/* ========================================================================= */
export function PatientRecordsView({
  patients,
  activePatientId,
  onSelectPatient,
  onOpenInAnalysis,
  onAddPatient,
}: {
  patients: PatientRecord[];
  activePatientId: string;
  onSelectPatient: (id: string) => void;
  onOpenInAnalysis: (id: string) => void;
  onAddPatient: (record: PatientRecord) => void;
}) {
  const [query, setQuery] = useState('');
  const [eyeFilter, setEyeFilter] = useState<'ALL' | EyeSide>('ALL');
  const [showAddForm, setShowAddForm] = useState(false);
  const [newName, setNewName] = useState('');
  const [newAge, setNewAge] = useState('38');
  const [newEye, setNewEye] = useState<EyeSide>('OD');
  const [newArchetype, setNewArchetype] = useState<PatientRecord['rayidArchetype']>('Stream');
  const [formError, setFormError] = useState<string | null>(null);

  const filtered = filterPatientRecords(patients, query, eyeFilter);

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newName.trim();
    const parsedAge = Number(newAge);
    if (!trimmed) {
      setFormError('Patient name is required.');
      return;
    }
    if (!Number.isFinite(parsedAge) || parsedAge < 1 || parsedAge > 120) {
      setFormError('Enter a valid patient age between 1 and 120.');
      return;
    }
    setFormError(null);
    const idNum = 2027 + patients.length;
    const record: PatientRecord = {
      id: `#IR-${idNum}`,
      name: trimmed,
      age: Math.round(parsedAge),
      eye: newEye,
      lastScanDate: new Date().toISOString().slice(0, 10),
      pupilTonusPct: 96.4,
      pupilTonusLabel: 'Optimal',
      collaretteStatus: 'Complete, centered',
      rayidProfileTitle:
        newArchetype === 'Jewel'
          ? 'Analytical · Structured'
          : newArchetype === 'Flower'
            ? 'Expressive · Emotional'
            : newArchetype === 'Shaker'
              ? 'Dynamic · Action-Oriented'
              : 'Harmony & Sensitivity · Balanced',
      rayidArchetype: newArchetype,
      defaultActiveHour: 12,
      featuredHours: [12, 10, 1, 3, 6],
      stressModifiers: { 1: 10, 3: 8, 6: 6 },
      clinicianNotes: 'Initial intake record created. Ready for optical iris capture and analysis.',
    };
    onAddPatient(record);
    setNewName('');
    setShowAddForm(false);
  };

  return (
    <section
      data-testid="patient-records-view"
      className="mx-auto flex w-full max-w-[1280px] flex-1 flex-col gap-5 overflow-y-auto px-4 py-6 lg:px-8"
    >
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#8AB0CC]/16 pb-4">
        <div>
          <h1 className="text-xl font-semibold text-[#F8FAFC]">Patient Records</h1>
          <p className="mt-1 text-sm text-[#94A3B8]">
            Select an active clinical case to synchronize findings, laterality (OD/OS), and report
            headers.
          </p>
        </div>
        <button
          type="button"
          data-testid="add-patient-toggle-btn"
          onClick={() => setShowAddForm((v) => !v)}
          className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-[#38BDF8]/65 bg-[#15364F] px-3.5 py-2 text-xs font-semibold text-[#F8FAFC] hover:bg-[#1D4868]"
        >
          <UserPlus className="h-3.5 w-3.5 text-[#7DD3FC]" aria-hidden="true" />
          <span>{showAddForm ? 'Cancel' : 'New Patient Record'}</span>
        </button>
      </div>

      {showAddForm && (
        <form
          onSubmit={handleCreate}
          className="grid grid-cols-1 gap-3 rounded-xl border border-[#38BDF8]/35 bg-[#0F1E2E] p-4 sm:grid-cols-5"
        >
          <div className="sm:col-span-2">
            <label htmlFor="new-patient-name" className="block text-xs text-[#94A3B8]">
              Patient Name
            </label>
            <input
              id="new-patient-name"
              type="text"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="e.g. Elena S."
              className="mt-1 w-full rounded-md border border-[#8AB0CC]/30 bg-[#09121C] px-3 py-1.5 text-sm text-[#F1F5F9] outline-none focus:border-[#38BDF8]"
            />
          </div>
          <div>
            <label htmlFor="new-patient-age" className="block text-xs text-[#94A3B8]">
              Age
            </label>
            <input
              id="new-patient-age"
              type="number"
              min={1}
              max={120}
              value={newAge}
              onChange={(e) => setNewAge(e.target.value)}
              className="mt-1 w-full rounded-md border border-[#8AB0CC]/30 bg-[#09121C] px-3 py-1.5 font-hud-mono text-sm text-[#F1F5F9] outline-none focus:border-[#38BDF8]"
            />
          </div>
          <div>
            <label htmlFor="new-patient-eye" className="block text-xs text-[#94A3B8]">
              Eye / Rayid
            </label>
            <div className="mt-1 flex gap-1.5">
              <select
                id="new-patient-eye"
                value={newEye}
                onChange={(e) => setNewEye(e.target.value as EyeSide)}
                className="w-20 rounded-md border border-[#8AB0CC]/30 bg-[#09121C] px-2 py-1.5 text-sm text-[#F1F5F9]"
              >
                <option value="OD">OD</option>
                <option value="OS">OS</option>
              </select>
              <select
                aria-label="Rayid Archetype"
                value={newArchetype}
                onChange={(e) =>
                  setNewArchetype(e.target.value as PatientRecord['rayidArchetype'])
                }
                className="min-w-0 flex-1 rounded-md border border-[#8AB0CC]/30 bg-[#09121C] px-2 py-1.5 text-sm text-[#F1F5F9]"
              >
                <option value="Stream">Stream</option>
                <option value="Jewel">Jewel</option>
                <option value="Flower">Flower</option>
                <option value="Shaker">Shaker</option>
              </select>
            </div>
          </div>
          <div className="flex items-end">
            <button
              type="submit"
              className="w-full cursor-pointer rounded-md bg-[#38BDF8] px-3 py-2 text-xs font-semibold text-[#061019] hover:bg-[#7DD3FC]"
            >
              Save Record
            </button>
          </div>
          {formError && (
            <p className="text-xs font-medium text-[#FCA5A5] sm:col-span-5">{formError}</p>
          )}
        </form>
      )}

      {/* Search & Filter Strip */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="relative min-w-[240px] flex-1 max-w-md">
          <Search
            className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#64748B]"
            aria-hidden="true"
          />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by patient name, ID, or Rayid profile..."
            aria-label="Search patient records"
            className="w-full rounded-lg border border-[#8AB0CC]/25 bg-[#0F1B29] py-2 pr-3 pl-9 text-sm text-[#F1F5F9] placeholder-[#64748B] outline-none focus:border-[#38BDF8]"
          />
        </div>
        <div className="flex items-center gap-1 rounded-lg border border-[#8AB0CC]/22 bg-[#0F1B29] p-1">
          {(['ALL', 'OD', 'OS'] as const).map((side) => (
            <button
              key={side}
              type="button"
              onClick={() => setEyeFilter(side)}
              className={`cursor-pointer rounded-md px-3 py-1 text-xs font-medium transition-colors ${
                eyeFilter === side
                  ? 'bg-[#1A354E] text-[#F8FAFC]'
                  : 'text-[#94A3B8] hover:text-white'
              }`}
            >
              {side === 'ALL' ? 'All Eyes' : side === 'OD' ? 'Right (OD)' : 'Left (OS)'}
            </button>
          ))}
        </div>
      </div>

      {/* Patient Records Table */}
      <div className="overflow-x-auto rounded-xl border border-[#8AB0CC]/22 bg-[#0F1B29]/90">
        <table className="w-full border-collapse text-left text-sm">
          <thead>
            <tr className="border-b border-[#8AB0CC]/18 text-xs font-medium text-[#94A3B8]">
              <th className="px-4 py-3">Patient</th>
              <th className="px-4 py-3">Record ID</th>
              <th className="px-4 py-3">Eye</th>
              <th className="px-4 py-3">Pupil Tonus</th>
              <th className="px-4 py-3">Rayid Profile</th>
              <th className="px-4 py-3">Last Scan</th>
              <th className="px-4 py-3 text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#8AB0CC]/12">
            {filtered.map((p) => {
              const isActive = p.id === activePatientId;
              return (
                <tr
                  key={p.id}
                  className={isActive ? 'bg-[#152B40]/65' : 'hover:bg-[#132234]/50'}
                >
                  <td className="px-4 py-3 font-medium text-[#F1F5F9]">
                    {p.name}{' '}
                    <span className="text-xs font-normal text-[#94A3B8]">({p.age}y)</span>
                  </td>
                  <td className="px-4 py-3 font-hud-mono text-xs text-[#7DD3FC]">{p.id}</td>
                  <td className="px-4 py-3 text-xs text-[#CBD5E1]">
                    {p.eye === 'OD' ? 'Right (OD)' : 'Left (OS)'}
                  </td>
                  <td className="px-4 py-3 font-hud-mono text-xs text-[#34D399]">
                    {p.pupilTonusPct.toFixed(1)}% ({p.pupilTonusLabel})
                  </td>
                  <td className="px-4 py-3 text-xs text-[#CBD5E1]">{p.rayidProfileTitle}</td>
                  <td className="px-4 py-3 font-hud-mono text-xs text-[#94A3B8]">
                    {p.lastScanDate}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <div className="inline-flex items-center gap-2">
                      {!isActive && (
                        <button
                          type="button"
                          onClick={() => onSelectPatient(p.id)}
                          className="cursor-pointer rounded-md border border-[#8AB0CC]/25 px-2.5 py-1 text-xs text-[#CBD5E1] hover:border-[#38BDF8] hover:text-white"
                        >
                          Select
                        </button>
                      )}
                      <button
                        type="button"
                        data-testid={`open-patient-${p.id}`}
                        onClick={() => onOpenInAnalysis(p.id)}
                        className="cursor-pointer rounded-md border border-[#38BDF8]/55 bg-[#16364F] px-2.5 py-1 text-xs font-medium text-[#F8FAFC] hover:bg-[#1E4766]"
                      >
                        {isActive ? 'Open Analysis' : 'Load & Analyze'}
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
            {filtered.length === 0 && (
              <tr>
                <td colSpan={7} className="px-4 py-8 text-center text-sm text-[#94A3B8]">
                  No patient records match your filter.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}

/* ========================================================================= */
/* 3. IMAGING TOOLS VIEW (Acquisition, Framing, Photometry & Rayid Legend)   */
/* ========================================================================= */
export function ImagingToolsView({
  sourceKind,
  customFileName,
  framing,
  imagingMode,
  spectralChannel,
  reliefStrength,
  reliefAzimuthDeg,
  measurement,
  channelStats,
  onTriggerUploadIris,
  onTriggerInfraredImport,
  onRestoreReference,
  onChangeFraming,
  onResetFraming,
  onSelectImagingMode,
  onSelectSpectralChannel,
  onChangeReliefStrength,
  onChangeReliefAzimuth,
  onReturnToAnalysis,
}: {
  sourceKind: IrisPhotoSourceKind;
  customFileName: string | null;
  framing: CustomIrisFraming;
  imagingMode: ImagingModeId;
  spectralChannel: SpectralChannelMode;
  reliefStrength: number;
  reliefAzimuthDeg: number;
  measurement: IrisRingPhotometricMeasurement | null;
  channelStats: RgbChannelPhotometry | null;
  onTriggerUploadIris: () => void;
  onTriggerInfraredImport: () => void;
  onRestoreReference: () => void;
  onChangeFraming: (patch: Partial<CustomIrisFraming>) => void;
  onResetFraming: () => void;
  onSelectImagingMode: (mode: ImagingModeId) => void;
  onSelectSpectralChannel: (ch: SpectralChannelMode) => void;
  onChangeReliefStrength: (v: number) => void;
  onChangeReliefAzimuth: (v: number) => void;
  onReturnToAnalysis: () => void;
}) {
  return (
    <section
      data-testid="imaging-tools-view"
      className="mx-auto flex w-full max-w-[1280px] flex-1 flex-col gap-6 overflow-y-auto px-4 py-6 lg:px-8"
    >
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#8AB0CC]/16 pb-4">
        <div>
          <h1 className="text-xl font-semibold text-[#F8FAFC]">Optical Acquisition &amp; Imaging Tools</h1>
          <p className="mt-1 text-sm text-[#94A3B8]">
            Import local JPG/PNG/WEBP iris photography or infrared captures. Personal images stay
            100% local in browser memory.
          </p>
        </div>
        <button
          type="button"
          onClick={onReturnToAnalysis}
          className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-[#38BDF8]/65 bg-[#15364F] px-3.5 py-2 text-xs font-semibold text-[#F8FAFC] hover:bg-[#1C4766]"
        >
          <Eye className="h-3.5 w-3.5 text-[#7DD3FC]" aria-hidden="true" />
          <span>Return to Live Stage</span>
        </button>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Local Iris Acquisition & Framing */}
        <div className="space-y-4 rounded-xl border border-[#8AB0CC]/22 bg-[#0F1B29]/90 p-5">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-[#F8FAFC]">Local Iris Capture &amp; Alignment</h2>
            <span className="font-hud-mono text-xs text-[#7DD3FC]">
              Source: {sourceKind.toUpperCase()}
            </span>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={onTriggerUploadIris}
              className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-[#38BDF8]/55 bg-[#15334A] px-3.5 py-2 text-xs font-medium text-[#F8FAFC] hover:bg-[#1C4260]"
            >
              <Upload className="h-3.5 w-3.5 text-[#7DD3FC]" aria-hidden="true" />
              <span>Upload Visible Iris (JPG/PNG/WEBP)</span>
            </button>
            <button
              type="button"
              onClick={onTriggerInfraredImport}
              className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-[#EF4444]/45 bg-[#24161D] px-3.5 py-2 text-xs font-medium text-[#FECACA] hover:bg-[#331D27]"
            >
              <Upload className="h-3.5 w-3.5 text-[#F87171]" aria-hidden="true" />
              <span>Import Infrared Capture</span>
            </button>
            {sourceKind !== 'reference' && (
              <button
                type="button"
                onClick={onRestoreReference}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[#8AB0CC]/30 bg-[#101C2A] px-3 py-2 text-xs text-[#CBD5E1] hover:text-white"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Restore Reference Blue Iris</span>
              </button>
            )}
          </div>

          {customFileName && (
            <p className="font-hud-mono text-xs text-[#7DD3FC]">Loaded file: {customFileName}</p>
          )}

          {/* Alignment Framing Sliders */}
          <div className="space-y-3 border-t border-[#8AB0CC]/14 pt-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-[#CBD5E1]">
                Circular Aperture Framing Calibration
              </span>
              <button
                type="button"
                onClick={onResetFraming}
                className="cursor-pointer text-xs text-[#7DD3FC] hover:underline"
              >
                Reset alignment
              </button>
            </div>
            <div>
              <div className="flex justify-between text-xs text-[#94A3B8]">
                <span>Horizontal Center Offset (X)</span>
                <span className="font-hud-mono text-[#F1F5F9]">
                  {(framing.offsetX * 100).toFixed(0)}%
                </span>
              </div>
              <input
                type="range"
                min={-0.45}
                max={0.45}
                step={0.01}
                value={framing.offsetX}
                onChange={(e) => onChangeFraming({ offsetX: Number(e.target.value) })}
                className="clinical-slider mt-1.5 w-full"
              />
            </div>
            <div>
              <div className="flex justify-between text-xs text-[#94A3B8]">
                <span>Vertical Center Offset (Y)</span>
                <span className="font-hud-mono text-[#F1F5F9]">
                  {(framing.offsetY * 100).toFixed(0)}%
                </span>
              </div>
              <input
                type="range"
                min={-0.45}
                max={0.45}
                step={0.01}
                value={framing.offsetY}
                onChange={(e) => onChangeFraming({ offsetY: Number(e.target.value) })}
                className="clinical-slider mt-1.5 w-full"
              />
            </div>
            <div>
              <div className="flex justify-between text-xs text-[#94A3B8]">
                <span>Aperture Scale</span>
                <span className="font-hud-mono text-[#F1F5F9]">{framing.scale.toFixed(2)}×</span>
              </div>
              <input
                type="range"
                min={0.5}
                max={2.6}
                step={0.02}
                value={framing.scale}
                onChange={(e) => onChangeFraming({ scale: Number(e.target.value) })}
                className="clinical-slider mt-1.5 w-full"
              />
            </div>
          </div>
        </div>

        {/* Live Central Iris Photometry & Shader Calibration */}
        <div className="space-y-4 rounded-xl border border-[#8AB0CC]/22 bg-[#0F1B29]/90 p-5">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-[#F8FAFC]">Central Iris Photometry &amp; Relief</h2>
            <Sliders className="h-4 w-4 text-[#7DD3FC]" aria-hidden="true" />
          </div>

          {channelStats ? (
            <div className="space-y-2.5">
              {[
                { label: 'Red Channel Mean', val: channelStats.rMean, std: channelStats.rStd, color: 'bg-[#F87171]' },
                { label: 'Green Channel Mean', val: channelStats.gMean, std: channelStats.gStd, color: 'bg-[#34D399]' },
                { label: 'Blue Channel Mean', val: channelStats.bMean, std: channelStats.bStd, color: 'bg-[#38BDF8]' },
              ].map((row) => (
                <div key={row.label}>
                  <div className="flex justify-between text-xs text-[#CBD5E1]">
                    <span>{row.label}</span>
                    <span className="font-hud-mono text-[#94A3B8]">
                      {row.val.toFixed(1)} ± {row.std.toFixed(1)}
                    </span>
                  </div>
                  <div className="mt-1 h-2 overflow-hidden rounded-full bg-[#182636]">
                    <div
                      style={{ width: `${Math.min(100, (row.val / 255) * 100)}%` }}
                      className={`h-full rounded-full ${row.color}`}
                    />
                  </div>
                </div>
              ))}
              <div className="flex flex-wrap items-center gap-4 pt-2 font-hud-mono text-xs text-[#94A3B8]">
                <span>R/B Ratio: {channelStats.rbRatio}</span>
                {measurement && (
                  <>
                    <span>Luminance: {measurement.meanLuminancePct}%</span>
                    <span>Dominant: {measurement.meanHex}</span>
                  </>
                )}
              </div>
            </div>
          ) : (
            <p className="text-xs text-[#94A3B8]">Photometry samples pending image load.</p>
          )}

          <div className="space-y-3 border-t border-[#8AB0CC]/14 pt-4">
            <div className="flex flex-wrap items-center gap-1.5">
              {(['r', 'g', 'b', 'lum', 'rb'] as SpectralChannelMode[]).map((ch) => (
                <button
                  key={ch}
                  type="button"
                  onClick={() => {
                    onSelectImagingMode('spectral');
                    onSelectSpectralChannel(ch);
                  }}
                  className={`cursor-pointer rounded-md border px-2.5 py-1 font-hud-mono text-xs ${
                    imagingMode === 'spectral' && spectralChannel === ch
                      ? 'border-[#38BDF8] bg-[#16364F] text-white'
                      : 'border-[#8AB0CC]/22 bg-[#0B1520] text-[#94A3B8] hover:text-white'
                  }`}
                >
                  Spectral {ch.toUpperCase()}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <div className="flex justify-between text-xs text-[#94A3B8]">
                  <span>3D Relief Gain</span>
                  <span className="font-hud-mono text-[#F1F5F9]">{reliefStrength.toFixed(1)}×</span>
                </div>
                <input
                  type="range"
                  min={0.6}
                  max={3.8}
                  step={0.1}
                  value={reliefStrength}
                  onChange={(e) => {
                    onSelectImagingMode('topography');
                    onChangeReliefStrength(Number(e.target.value));
                  }}
                  className="clinical-slider mt-1.5 w-full"
                />
              </div>
              <div>
                <div className="flex justify-between text-xs text-[#94A3B8]">
                  <span>Light Azimuth</span>
                  <span className="font-hud-mono text-[#F1F5F9]">{Math.round(reliefAzimuthDeg)}°</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={360}
                  step={5}
                  value={reliefAzimuthDeg}
                  onChange={(e) => {
                    onSelectImagingMode('topography');
                    onChangeReliefAzimuth(Number(e.target.value));
                  }}
                  className="clinical-slider mt-1.5 w-full"
                />
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Rayid Constitutional Morphology Reference Grid */}
      <div className="rounded-xl border border-[#8AB0CC]/22 bg-[#0F1B29]/90 p-5">
        <h2 className="text-sm font-semibold text-[#F8FAFC]">
          Denny Johnson Rayid Structural Reference (Optical Fiber Morphology)
        </h2>
        <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
          {RAYID_HISTORICAL_LEGEND.map((entry) => (
            <div
              key={entry.id}
              className="rounded-lg border border-[#8AB0CC]/18 bg-[#0B1522] p-3.5"
            >
              <p className="text-sm font-semibold text-[#E0F2FE]">{entry.name}</p>
              <p className="font-fa mt-0.5 text-xs text-[#7DD3FC]">{entry.nameFa}</p>
              <p className="mt-2 text-xs leading-relaxed text-[#94A3B8]">{entry.visualFeature}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

/* ========================================================================= */
/* 4. REPORT GENERATOR VIEW                                                  */
/* ========================================================================= */
export function ReportGeneratorView({
  patient,
  pupilTonus,
  activeSector,
  activeSectorPhotometry,
  measurement,
  stressBars,
  annotations,
  clinicianName,
  onUpdateClinicianNotes,
  onPrintPdf,
  onDownloadHtmlReport,
  onDownloadJsonExport,
  onOpenShareModal,
}: {
  patient: PatientRecord;
  pupilTonus: { pct: number; label: string; isOptimal: boolean };
  activeSector: ClinicalSectorSpec;
  activeSectorPhotometry: SectorPhotometryResult | null;
  measurement: IrisRingPhotometricMeasurement | null;
  stressBars: OrganStressBar[];
  annotations: IrisAnnotation[];
  clinicianName: string;
  onUpdateClinicianNotes: (notes: string) => void;
  onPrintPdf: () => void;
  onDownloadHtmlReport: () => void;
  onDownloadJsonExport: () => void;
  onOpenShareModal: () => void;
}) {
  const featured = patient.featuredHours.map((h) => getSectorByHour(h));

  return (
    <section
      data-testid="report-generator-view"
      className="mx-auto flex w-full max-w-[1080px] flex-1 flex-col gap-5 overflow-y-auto px-4 py-6 lg:px-8"
    >
      <div className="no-print flex flex-wrap items-center justify-between gap-3 border-b border-[#8AB0CC]/16 pb-4">
        <div>
          <h1 className="text-xl font-semibold text-[#F8FAFC]">Clinical Report Generator</h1>
          <p className="mt-1 text-sm text-[#94A3B8]">
            Comprehensive structured diagnostic document for {patient.name} ({patient.id}).
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            data-testid="report-print-btn"
            onClick={onPrintPdf}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[#38BDF8]/65 bg-[#15364F] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#1D4868]"
          >
            <Printer className="h-3.5 w-3.5 text-[#7DD3FC]" aria-hidden="true" />
            <span>Print / Save PDF</span>
          </button>
          <button
            type="button"
            data-testid="report-download-html-btn"
            onClick={onDownloadHtmlReport}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[#8AB0CC]/30 bg-[#142334] px-3 py-2 text-xs font-medium text-[#E2EEF7] hover:border-[#38BDF8]"
          >
            <FileText className="h-3.5 w-3.5 text-[#7DD3FC]" aria-hidden="true" />
            <span>Download Report</span>
          </button>
          <button
            type="button"
            data-testid="report-download-json-btn"
            onClick={onDownloadJsonExport}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[#8AB0CC]/30 bg-[#142334] px-3 py-2 text-xs font-medium text-[#E2EEF7] hover:border-[#38BDF8]"
          >
            <FileJson className="h-3.5 w-3.5 text-[#7DD3FC]" aria-hidden="true" />
            <span>Export JSON</span>
          </button>
          <button
            type="button"
            onClick={onOpenShareModal}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[#8AB0CC]/25 bg-[#0F1B29] px-3 py-2 text-xs font-medium text-[#CBD5E1] hover:text-white"
          >
            <span>Share</span>
          </button>
        </div>
      </div>

      {/* Printable Clinical Report Sheet */}
      <article className="space-y-6 rounded-xl border border-[#8AB0CC]/24 bg-[#0F1B29]/95 p-6">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#8AB0CC]/18 pb-4">
          <div>
            <p className="text-xs font-semibold tracking-wider text-[#7DD3FC]">
              IRIDOLOGY PRO · CLINICAL DIAGNOSTICS SUITE
            </p>
            <h2 className="mt-1 text-lg font-semibold text-[#F8FAFC]">
              Comprehensive Iridology Evaluation — {patient.name}
            </h2>
            <p className="mt-0.5 text-xs text-[#94A3B8]">
              Denny Johnson &amp; Jensen Standards · Clinician: {clinicianName}
            </p>
          </div>
          <div className="text-right font-hud-mono text-xs text-[#CBD5E1]">
            <p>Record ID: {patient.id}</p>
            <p>Eye: {patient.eye === 'OD' ? 'Right Eye (OD)' : 'Left Eye (OS)'}</p>
            <p>Scan Date: {patient.lastScanDate}</p>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="rounded-lg border border-[#8AB0CC]/18 bg-[#0B1522] p-3.5">
            <p className="text-xs text-[#94A3B8]">Pupil Tonus</p>
            <p className="mt-1 font-hud-mono text-lg font-semibold text-[#F8FAFC]">
              {pupilTonus.pct.toFixed(1)}%{' '}
              <span className="text-xs text-[#34D399]">[{pupilTonus.label}]</span>
            </p>
          </div>
          <div className="rounded-lg border border-[#8AB0CC]/18 bg-[#0B1522] p-3.5">
            <p className="text-xs text-[#94A3B8]">Autonomic Nerve Ring</p>
            <p className="mt-1 text-sm font-semibold text-[#F8FAFC]">{patient.collaretteStatus}</p>
          </div>
          <div className="rounded-lg border border-[#8AB0CC]/18 bg-[#0B1522] p-3.5">
            <p className="text-xs text-[#94A3B8]">Behavioral Profile (Rayid)</p>
            <p className="mt-1 text-sm font-semibold text-[#F8FAFC]">{patient.rayidProfileTitle}</p>
          </div>
        </div>

        {/* Active Sector Detail */}
        <div className="rounded-lg border border-[#38BDF8]/30 bg-[#102235]/80 p-4">
          <p className="text-xs font-medium text-[#7DD3FC]">
            Primary Focused Sector · {activeSector.clockText}
          </p>
          <p className="mt-1 text-sm font-semibold text-[#F8FAFC]">
            {activeSector.zoneTitle} — {activeSector.titleEn} {activeSector.bracketTag}
          </p>
          <p className="mt-1 text-xs text-[#CBD5E1]">
            {activeSector.findingNote} · {activeSector.statusTag} · Functional Integrity{' '}
            {activeSector.integrityPct.toFixed(1)}%
            {activeSectorPhotometry
              ? ` · Optical Luminance ${activeSectorPhotometry.meanLuminancePct}% (${activeSectorPhotometry.meanHex})`
              : ''}
          </p>
        </div>

        {/* Findings Table */}
        <div>
          <h3 className="mb-2.5 text-sm font-semibold text-[#F8FAFC]">
            Interactive Findings ({patient.eye})
          </h3>
          <div className="overflow-x-auto rounded-lg border border-[#8AB0CC]/18">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-[#8AB0CC]/18 bg-[#0B1522] text-[#94A3B8]">
                  <th className="px-3 py-2">Clock Sector</th>
                  <th className="px-3 py-2">Zone Observation</th>
                  <th className="px-3 py-2">Status</th>
                  <th className="px-3 py-2 text-right">Integrity</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#8AB0CC]/12 text-[#E2EEF7]">
                {featured.map((s) => (
                  <tr key={s.hour}>
                    <td className="px-3 py-2 font-medium">{s.shortFindingTitle}</td>
                    <td className="px-3 py-2 text-[#CBD5E1]">{s.findingNote}</td>
                    <td className="px-3 py-2">
                      <span
                        className={
                          s.severity === 'normal' ? 'text-[#34D399]' : 'text-[#F59E0B]'
                        }
                      >
                        {s.statusTag}
                      </span>
                    </td>
                    <td className="px-3 py-2 text-right font-hud-mono">
                      {s.integrityPct.toFixed(1)}%
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Stress Index + Optical Summary */}
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div className="rounded-lg border border-[#8AB0CC]/18 bg-[#0B1522] p-4">
            <h3 className="text-xs font-semibold text-[#CBD5E1]">Organ Stress Load Index</h3>
            <div className="mt-3 flex h-16 items-end gap-1.5">
              {stressBars.map((b) => (
                <span
                  key={b.index}
                  style={{ height: `${b.score}%` }}
                  className={`flex-1 rounded-t-[2px] ${
                    b.tier === 'alert'
                      ? 'bg-[#F59E0B]'
                      : b.tier === 'mild'
                        ? 'bg-[#38BDF8]'
                        : 'bg-[#4E89AE]'
                  }`}
                />
              ))}
            </div>
          </div>
          <div className="rounded-lg border border-[#8AB0CC]/18 bg-[#0B1522] p-4 text-xs text-[#CBD5E1]">
            <h3 className="font-semibold text-[#F1F5F9]">Optical Telemetry Summary</h3>
            <p className="mt-2 font-hud-mono text-[#94A3B8]">
              {measurement
                ? `Samples: ${measurement.sampleCount.toLocaleString()} px · Mean Lum: ${measurement.meanLuminancePct}% · Chroma: ${measurement.meanHex}`
                : 'Reference optical model active'}
            </p>
            <p className="mt-1 font-hud-mono text-[#94A3B8]">
              Recorded Caliper / Target / Lacunae Markers: {annotations.length}
            </p>
          </div>
        </div>

        {/* Editable Clinician Notes */}
        <div>
          <label htmlFor="report-clinician-notes" className="block text-xs font-semibold text-[#CBD5E1]">
            Clinician Notes &amp; Recommendations
          </label>
          <textarea
            id="report-clinician-notes"
            rows={3}
            value={patient.clinicianNotes}
            onChange={(e) => onUpdateClinicianNotes(e.target.value)}
            className="mt-1.5 w-full rounded-lg border border-[#8AB0CC]/25 bg-[#0A131E] p-3 text-xs leading-relaxed text-[#F1F5F9] outline-none focus:border-[#38BDF8]"
          />
        </div>
      </article>
    </section>
  );
}

/* ========================================================================= */
/* 5. SETTINGS VIEW                                                          */
/* ========================================================================= */
export function SettingsView({
  chartLanguage,
  clinicianName,
  soundMuted,
  masterVolume,
  showBlueprintGrid,
  pupilPulseConfig,
  onChangeChartLanguage,
  onChangeClinicianName,
  onToggleSoundMuted,
  onChangeMasterVolume,
  onToggleBlueprintGrid,
  onChangePupilPulseConfig,
  onToggleAutoPulse,
  onTriggerManualPulse,
  onResetDefaults,
}: {
  chartLanguage: ChartLanguageMode;
  clinicianName: string;
  soundMuted: boolean;
  masterVolume: number;
  showBlueprintGrid: boolean;
  pupilPulseConfig: PupilPulseConfig;
  onChangeChartLanguage: (lang: ChartLanguageMode) => void;
  onChangeClinicianName: (name: string) => void;
  onToggleSoundMuted: () => void;
  onChangeMasterVolume: (vol: number) => void;
  onToggleBlueprintGrid: () => void;
  onChangePupilPulseConfig: (patch: Partial<PupilPulseConfig>) => void;
  onToggleAutoPulse: () => void;
  onTriggerManualPulse: () => void;
  onResetDefaults: () => void;
}) {
  return (
    <section
      data-testid="settings-view"
      className="mx-auto flex w-full max-w-[820px] flex-1 flex-col gap-5 overflow-y-auto px-4 py-6 lg:px-8"
    >
      <div className="border-b border-[#8AB0CC]/16 pb-4">
        <h1 className="text-xl font-semibold text-[#F8FAFC]">Suite Settings &amp; Calibration</h1>
        <p className="mt-1 text-sm text-[#94A3B8]">
          Configure circular chart typography, acoustic iris button feedback, and clinician profile.
        </p>
      </div>

      <div className="space-y-5 rounded-xl border border-[#8AB0CC]/22 bg-[#0F1B29]/90 p-5">
        <div>
          <label htmlFor="settings-clinician-name" className="block text-xs font-medium text-[#CBD5E1]">
            Attending Clinician Name (appears on PDF reports)
          </label>
          <input
            id="settings-clinician-name"
            type="text"
            value={clinicianName}
            onChange={(e) => onChangeClinicianName(e.target.value)}
            className="mt-1.5 w-full max-w-sm rounded-lg border border-[#8AB0CC]/28 bg-[#09121C] px-3 py-2 text-sm text-[#F1F5F9] outline-none focus:border-[#38BDF8]"
          />
        </div>

        <div className="border-t border-[#8AB0CC]/14 pt-4">
          <p className="text-xs font-medium text-[#CBD5E1]">Circular Chart Nomenclature Language</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {(
              [
                { id: 'bilingual', label: 'Bilingual (English + فارسی)' },
                { id: 'en', label: 'English Only' },
                { id: 'fa', label: 'Persian Only (فارسی)' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                data-testid={`lang-${opt.id}`}
                aria-pressed={chartLanguage === opt.id}
                onClick={() => onChangeChartLanguage(opt.id)}
                className={`cursor-pointer rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
                  chartLanguage === opt.id
                    ? 'border-[#38BDF8] bg-[#16364F] text-white'
                    : 'border-[#8AB0CC]/24 bg-[#0B1522] text-[#94A3B8] hover:text-white'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <div className="border-t border-[#8AB0CC]/14 pt-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-[#CBD5E1]">
                Iris Button Spatial Acoustic Feedback
              </p>
              <p className="text-[11px] text-[#94A3B8]">
                Preserved Web Audio pulse response on iris activation and tool triggers.
              </p>
            </div>
            <button
              type="button"
              onClick={onToggleSoundMuted}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[#8AB0CC]/28 bg-[#122233] px-3 py-1.5 text-xs font-medium text-[#E2EEF7] hover:border-[#38BDF8]"
            >
              {soundMuted ? (
                <>
                  <VolumeX className="h-3.5 w-3.5 text-[#94A3B8]" />
                  <span>Muted</span>
                </>
              ) : (
                <>
                  <Volume2 className="h-3.5 w-3.5 text-[#7DD3FC]" />
                  <span>Enabled</span>
                </>
              )}
            </button>
          </div>
          <div className="mt-3 max-w-sm">
            <div className="flex justify-between text-xs text-[#94A3B8]">
              <span>Audio Level</span>
              <span className="font-hud-mono">{Math.round(masterVolume * 100)}%</span>
            </div>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={masterVolume}
              onChange={(e) => onChangeMasterVolume(Number(e.target.value))}
              className="clinical-slider mt-1.5 w-full"
            />
          </div>
        </div>

        {/* Optical Pupil Pulse & Shockwave Calibration */}
        <div className="space-y-3.5 border-t border-[#8AB0CC]/14 pt-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-xs font-medium text-[#CBD5E1]">
                Optical Pupil Pulse &amp; Radial Shockwave Ripple
              </p>
              <p className="text-[11px] text-[#94A3B8]">
                Tune the continuous WebGL pupil pulse cadence, radial wave speed, and Gaussian
                wavefront softness.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                data-testid="settings-test-pulse-btn"
                onClick={onTriggerManualPulse}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[#38BDF8]/45 bg-[#12273A] px-2.5 py-1.5 text-xs font-medium text-[#E0F2FE] hover:border-[#38BDF8] hover:bg-[#193752]"
              >
                <Activity className="h-3.5 w-3.5 text-[#7DD3FC]" aria-hidden="true" />
                <span>Emit Wave</span>
              </button>
              <button
                type="button"
                role="switch"
                data-testid="settings-auto-pulse-switch"
                aria-label="Continuous rhythmic pupil pulse"
                aria-checked={pupilPulseConfig.autoPulseEnabled}
                onClick={onToggleAutoPulse}
                className={`relative inline-flex h-[22px] w-[40px] cursor-pointer items-center rounded-full border transition-colors ${
                  pupilPulseConfig.autoPulseEnabled
                    ? 'border-[#53C7F0]/80 bg-[#32A4CC]'
                    : 'border-[#64748B]/40 bg-[#1B2A3B]'
                }`}
              >
                <span
                  className={`inline-block h-[16px] w-[16px] rounded-full bg-white transition-transform ${
                    pupilPulseConfig.autoPulseEnabled ? 'translate-x-[20px]' : 'translate-x-[2px]'
                  }`}
                />
              </button>
            </div>
          </div>

          <PupilPulseWaveformPreview
            config={pupilPulseConfig}
            testId="settings-waveform-preview"
          />

          <div className="flex flex-wrap gap-2">
            {PUPIL_PULSE_PRESETS.map((preset) => {
              const isSelected =
                Math.abs(pupilPulseConfig.frequencyHz - preset.frequencyHz) < 0.02 &&
                Math.abs(pupilPulseConfig.waveSpeed - preset.waveSpeed) < 0.05 &&
                Math.abs(pupilPulseConfig.rippleDecay - preset.rippleDecay) < 0.05 &&
                Math.abs(pupilPulseConfig.harmonicRatio - preset.harmonicRatio) < 0.05;
              return (
                <button
                  key={preset.id}
                  type="button"
                  data-testid={`pulse-preset-${preset.id}`}
                  aria-pressed={isSelected}
                  onClick={() =>
                    onChangePupilPulseConfig({
                      frequencyHz: preset.frequencyHz,
                      waveSpeed: preset.waveSpeed,
                      rippleSmoothness: preset.rippleSmoothness,
                      rippleDecay: preset.rippleDecay,
                      harmonicRatio: preset.harmonicRatio,
                      harmonicDepth: preset.harmonicDepth,
                    })
                  }
                  className={`cursor-pointer rounded-lg border px-3 py-1.5 font-hud-mono text-xs font-medium transition-colors ${
                    isSelected
                      ? 'border-[#38BDF8] bg-[#16364F] text-white'
                      : 'border-[#8AB0CC]/24 bg-[#0B1522] text-[#94A3B8] hover:text-white'
                  }`}
                >
                  {preset.label}
                </button>
              );
            })}
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <div className="flex justify-between text-xs text-[#94A3B8]">
                <span>Pulse Frequency</span>
                <span data-testid="settings-pulse-freq-readout" className="font-hud-mono text-[#F1F5F9]">
                  {pupilPulseConfig.frequencyHz.toFixed(2)} Hz
                </span>
              </div>
              <input
                type="range"
                data-testid="settings-slider-pulse-freq"
                min={MIN_PULSE_FREQUENCY_HZ}
                max={MAX_PULSE_FREQUENCY_HZ}
                step={0.05}
                value={pupilPulseConfig.frequencyHz}
                aria-label="Settings pupil pulse frequency"
                onChange={(e) =>
                  onChangePupilPulseConfig({ frequencyHz: Number(e.target.value) })
                }
                className="clinical-slider mt-1.5 w-full"
              />
            </div>

            <div>
              <div className="flex justify-between text-xs text-[#94A3B8]">
                <span>Shockwave Speed</span>
                <span className="font-hud-mono text-[#F1F5F9]">
                  {pupilPulseConfig.waveSpeed.toFixed(2)}×
                </span>
              </div>
              <input
                type="range"
                data-testid="settings-slider-ripple-speed"
                min={MIN_RIPPLE_SPEED}
                max={MAX_RIPPLE_SPEED}
                step={0.05}
                value={pupilPulseConfig.waveSpeed}
                aria-label="Settings shockwave ripple speed"
                onChange={(e) =>
                  onChangePupilPulseConfig({ waveSpeed: Number(e.target.value) })
                }
                className="clinical-slider mt-1.5 w-full"
              />
            </div>

            <div>
              <div className="flex justify-between text-xs text-[#94A3B8]">
                <span>Ripple Softness</span>
                <span className="font-hud-mono text-[#F1F5F9]">
                  {pupilPulseConfig.rippleSmoothness.toFixed(2)}×
                </span>
              </div>
              <input
                type="range"
                data-testid="settings-slider-ripple-smoothness"
                min={MIN_RIPPLE_SMOOTHNESS}
                max={MAX_RIPPLE_SMOOTHNESS}
                step={0.05}
                value={pupilPulseConfig.rippleSmoothness}
                aria-label="Settings shockwave ripple softness"
                onChange={(e) =>
                  onChangePupilPulseConfig({ rippleSmoothness: Number(e.target.value) })
                }
                className="clinical-slider mt-1.5 w-full"
              />
            </div>

            <div>
              <div className="flex justify-between text-xs text-[#94A3B8]">
                <span>Ripple Decay</span>
                <span data-testid="settings-pulse-decay-readout" className="font-hud-mono text-[#F1F5F9]">
                  {pupilPulseConfig.rippleDecay.toFixed(2)} τ
                </span>
              </div>
              <input
                type="range"
                data-testid="settings-slider-ripple-decay"
                min={MIN_RIPPLE_DECAY}
                max={MAX_RIPPLE_DECAY}
                step={0.05}
                value={pupilPulseConfig.rippleDecay}
                aria-label="Settings shockwave ripple decay"
                onChange={(e) =>
                  onChangePupilPulseConfig({ rippleDecay: Number(e.target.value) })
                }
                className="clinical-slider mt-1.5 w-full"
              />
            </div>

            <div>
              <div className="flex justify-between text-xs text-[#94A3B8]">
                <span>Harmonic Order</span>
                <span
                  data-testid="settings-harmonic-ratio-readout"
                  className="font-hud-mono text-[#7DD3FC]"
                >
                  {pupilPulseConfig.harmonicRatio.toFixed(2)}×
                </span>
              </div>
              <input
                type="range"
                data-testid="settings-slider-harmonic-ratio"
                min={MIN_HARMONIC_RATIO}
                max={MAX_HARMONIC_RATIO}
                step={0.25}
                value={pupilPulseConfig.harmonicRatio}
                aria-label="Settings frequency harmonic overtone ratio"
                onChange={(e) =>
                  onChangePupilPulseConfig({ harmonicRatio: Number(e.target.value) })
                }
                className="clinical-slider mt-1.5 w-full"
              />
            </div>

            <div>
              <div className="flex justify-between text-xs text-[#94A3B8]">
                <span>Harmonic Depth</span>
                <span
                  data-testid="settings-harmonic-depth-readout"
                  className="font-hud-mono text-[#F1F5F9]"
                >
                  {Math.round(pupilPulseConfig.harmonicDepth * 100)}%
                </span>
              </div>
              <input
                type="range"
                data-testid="settings-slider-harmonic-depth"
                min={MIN_HARMONIC_DEPTH}
                max={MAX_HARMONIC_DEPTH}
                step={0.05}
                value={pupilPulseConfig.harmonicDepth}
                aria-label="Settings frequency harmonic depth"
                onChange={(e) =>
                  onChangePupilPulseConfig({ harmonicDepth: Number(e.target.value) })
                }
                className="clinical-slider mt-1.5 w-full"
              />
            </div>
          </div>
        </div>

        <div className="flex items-center justify-between border-t border-[#8AB0CC]/14 pt-4">
          <div>
            <p className="text-xs font-medium text-[#CBD5E1]">Background Precision Grid</p>
            <p className="text-[11px] text-[#94A3B8]">
              Display subtle orthographic calibration grid behind the circular chart.
            </p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={showBlueprintGrid}
            onClick={onToggleBlueprintGrid}
            className={`relative inline-flex h-[22px] w-[40px] cursor-pointer items-center rounded-full border transition-colors ${
              showBlueprintGrid
                ? 'border-[#53C7F0]/80 bg-[#32A4CC]'
                : 'border-[#64748B]/40 bg-[#1B2A3B]'
            }`}
          >
            <span
              className={`inline-block h-[16px] w-[16px] rounded-full bg-white transition-transform ${
                showBlueprintGrid ? 'translate-x-[20px]' : 'translate-x-[2px]'
              }`}
            />
          </button>
        </div>

        <div className="border-t border-[#8AB0CC]/14 pt-4">
          <button
            type="button"
            onClick={onResetDefaults}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[#8AB0CC]/28 bg-[#122030] px-3.5 py-2 text-xs font-medium text-[#CBD5E1] hover:border-[#38BDF8] hover:text-white"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Reset Workspace &amp; Optical Calibration</span>
          </button>
        </div>
      </div>
    </section>
  );
}

/* ========================================================================= */
/* 6. SHARE WITH PATIENT MODAL                                               */
/* ========================================================================= */
export function SharePatientModal({
  open,
  patient,
  pupilTonus,
  activeSector,
  onClose,
  onDownloadReport,
}: {
  open: boolean;
  patient: PatientRecord;
  pupilTonus: { pct: number; label: string };
  activeSector: ClinicalSectorSpec;
  onClose: () => void;
  onDownloadReport: () => void;
}) {
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const summaryText = `IRIDOLOGY PRO Clinical Summary — ${patient.name} (${patient.id}, ${patient.eye})
Pupil Tonus: ${pupilTonus.pct.toFixed(1)}% [${pupilTonus.label}]
Autonomic Nerve Ring: ${patient.collaretteStatus}
Focused Sector: ${activeSector.zoneTitle} (${activeSector.clockText}) — ${activeSector.findingNote} (${activeSector.statusTag})
Rayid Profile: ${patient.rayidProfileTitle}
Notes: ${patient.clinicianNotes}`;

  const handleCopy = async () => {
    try {
      await navigator.clipboard?.writeText(summaryText);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Share diagnostic summary with patient"
      data-testid="share-patient-modal"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          onClose();
        }
      }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
    >
      <div className="w-full max-w-lg rounded-xl border border-[#8AB0CC]/30 bg-[#0F1B29] p-5 shadow-2xl">
        <div className="flex items-center justify-between border-b border-[#8AB0CC]/16 pb-3">
          <div>
            <h2 className="text-base font-semibold text-[#F8FAFC]">Share Summary with Patient</h2>
            <p className="text-xs text-[#94A3B8]">
              {patient.name} · {patient.id} ({patient.eye})
            </p>
          </div>
          <button
            type="button"
            aria-label="Close share dialog"
            onClick={onClose}
            className="cursor-pointer rounded-md p-1.5 text-[#94A3B8] hover:bg-[#192B3E] hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <pre className="mt-4 max-h-56 overflow-y-auto whitespace-pre-wrap rounded-lg border border-[#8AB0CC]/18 bg-[#09121C] p-3 font-hud-mono text-xs leading-relaxed text-[#CBD5E1]">
          {summaryText}
        </pre>

        <div className="mt-4 flex flex-wrap items-center justify-end gap-2">
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[#8AB0CC]/30 bg-[#142436] px-3.5 py-2 text-xs font-medium text-[#E2EEF7] hover:border-[#38BDF8]"
          >
            {copied ? (
              <>
                <Check className="h-3.5 w-3.5 text-[#34D399]" />
                <span>Copied</span>
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5 text-[#7DD3FC]" />
                <span>Copy Summary</span>
              </>
            )}
          </button>
          <button
            type="button"
            onClick={onDownloadReport}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[#38BDF8]/65 bg-[#15364F] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#1D4868]"
          >
            <Download className="h-3.5 w-3.5 text-[#7DD3FC]" />
            <span>Download Patient Report</span>
          </button>
        </div>
      </div>
    </div>
  );
}
