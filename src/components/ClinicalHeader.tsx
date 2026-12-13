import { Download } from 'lucide-react';
import { EyeSide, NavSectionId, PatientRecord } from '../simulation/iridologyClinical';

interface ClinicalHeaderProps {
  activeSection: NavSectionId;
  patient: PatientRecord;
  diagnosticActive: boolean;
  onSelectSection: (section: NavSectionId) => void;
  onToggleDiagnosticMode: () => void;
  onToggleEyeSide: () => void;
  onOpenPatientRecords: () => void;
  onExportPdf: () => void;
  onOpenSettings: () => void;
}

const NAV_ITEMS: { id: NavSectionId; label: string }[] = [
  { id: 'dashboard', label: 'Dashboard' },
  { id: 'interactive-analysis', label: 'Interactive Analysis' },
  { id: 'patient-records', label: 'Patient Records' },
  { id: 'imaging-tools', label: 'Imaging Tools' },
  { id: 'report-generator', label: 'Report Generator' },
  { id: 'settings', label: 'Settings' },
];

export function ClinicalHeader({
  activeSection,
  patient,
  diagnosticActive,
  onSelectSection,
  onToggleDiagnosticMode,
  onToggleEyeSide,
  onOpenPatientRecords,
  onExportPdf,
  onOpenSettings,
}: ClinicalHeaderProps) {
  const eyeLabel = patient.eye === 'OD' ? 'Right Eye (OD)' : 'Left Eye (OS)';

  return (
    <header
      data-testid="clinical-header"
      className="no-print relative z-30 shrink-0 border-b border-[#8AB0CC]/20 bg-[#0D1724]/95 backdrop-blur-md"
    >
      {/* Top Patient Identity Strip (matches upper-right clinical banner in mockup) */}
      <div className="flex items-center justify-end border-b border-[#8AB0CC]/10 bg-[#09111B]/90 px-3 py-1 lg:px-5">
        <div className="flex items-center gap-2 rounded-lg border border-[#8AB0CC]/22 bg-[#111E2D]/90 px-3 py-0.5 text-[11.5px] text-[#E2EEF7]">
          <button
            type="button"
            data-testid="header-patient-btn"
            onClick={onOpenPatientRecords}
            className="cursor-pointer font-medium text-[#F1F5F9] transition-colors hover:text-[#7DD3FC] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#38BDF8]"
            title="Switch patient record"
          >
            Patient: {patient.name}
          </button>
          <span aria-hidden="true" className="text-[#64748B]">
            ·
          </span>
          <button
            type="button"
            data-testid="header-eye-toggle"
            onClick={onToggleEyeSide}
            className="cursor-pointer text-[#CBD5E1] transition-colors hover:text-[#7DD3FC] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#38BDF8]"
            title="Toggle Right Eye (OD) / Left Eye (OS)"
          >
            {eyeLabel}
          </button>
          <span aria-hidden="true" className="text-[#64748B]">
            ·
          </span>
          <span className="font-hud-mono text-[#94A3B8]">ID: {patient.id}</span>
        </div>
      </div>

      {/* Main Navigation Bar */}
      <div className="flex min-h-[54px] items-center justify-between gap-2 px-3 lg:px-4 xl:gap-3 xl:px-5">
        {/* Left: Clinical Iris Emblem & Brand */}
        <button
          type="button"
          onClick={() => onSelectSection('interactive-analysis')}
          className="flex min-w-0 shrink cursor-pointer items-center gap-2.5 rounded-md text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8]/80"
        >
          <span
            aria-hidden="true"
            className="relative flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[#7DD3FC]/45 bg-[radial-gradient(circle_at_50%_50%,#020617_0%,#020617_24%,#38BDF8_44%,#1D4ED8_68%,#0F172A_100%)] shadow-[0_0_12px_rgba(56,189,248,0.3)] xl:h-9 xl:w-9"
          >
            <span className="h-2.5 w-2.5 rounded-full bg-[#020617] ring-1 ring-[#BAE6FD]/60" />
          </span>
          <span className="flex min-w-0 flex-col leading-tight">
            <span className="truncate text-[13px] font-semibold tracking-tight text-[#F8FAFC] sm:text-[13.5px] xl:text-[14.5px]">
              IRIDOLOGY PRO
              <span className="hidden sm:inline">
                {' '}
                <span className="font-normal text-[#64748B]">·</span> Clinical Diagnostics Suite
              </span>
            </span>
            <span className="truncate text-[10.5px] font-normal text-[#94A3B8]">
              Denny Johnson &amp; Jensen Standards
            </span>
          </span>
        </button>

        {/* Center: Primary Navigation Tabs */}
        <nav
          aria-label="Primary suite navigation"
          className="hidden h-[54px] shrink-0 items-center gap-0.5 lg:flex xl:gap-1"
        >
          {NAV_ITEMS.map((item) => {
            const isActive = activeSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                data-testid={`nav-${item.id}`}
                aria-current={isActive ? 'page' : undefined}
                onClick={() => onSelectSection(item.id)}
                className={`relative flex h-full cursor-pointer items-center px-2 text-[12px] font-medium whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#38BDF8] xl:px-2.5 xl:text-[12.5px] ${
                  isActive
                    ? 'bg-[#17283B]/75 text-[#F8FAFC]'
                    : 'text-[#94A3B8] hover:bg-[#132234]/45 hover:text-[#E2E8F0]'
                }`}
              >
                {item.label}
                {isActive && (
                  <span
                    aria-hidden="true"
                    className="absolute right-0 bottom-0 left-0 h-[2px] bg-[#38BDF8] shadow-[0_0_8px_rgba(56,189,248,0.8)]"
                  />
                )}
              </button>
            );
          })}
        </nav>

        {/* Right: Diagnostic Mode Live Toggle, Clinician Profile & Export PDF */}
        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            data-testid="diagnostic-mode-btn"
            aria-pressed={diagnosticActive}
            onClick={onToggleDiagnosticMode}
            title="Toggle active iris diagnostic scan pulse"
            className={`hidden cursor-pointer items-center gap-1.5 rounded-md border px-2.5 py-1.5 text-[11.5px] font-medium whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8] sm:inline-flex ${
              diagnosticActive
                ? 'border-[#34D399]/55 bg-[#0F2C27]/90 text-[#A7F3D0] hover:bg-[#143933]'
                : 'border-[#8AB0CC]/28 bg-[#122030]/90 text-[#CBD5E1] hover:border-[#38BDF8]/50 hover:text-white'
            }`}
          >
            <span
              aria-hidden="true"
              className={`h-2 w-2 rounded-full ${
                diagnosticActive ? 'bg-[#34D399] shadow-[0_0_6px_#34D399]' : 'bg-[#64748B]'
              }`}
            />
            <span>Diagnostic Mode: {diagnosticActive ? 'Active' : 'Standby'}</span>
          </button>

          <button
            type="button"
            data-testid="clinician-avatar-btn"
            aria-label="Clinician profile and settings"
            title="Dr. A. Rostami · Suite Settings"
            onClick={onOpenSettings}
            className="hidden h-8 w-8 shrink-0 cursor-pointer items-center justify-center overflow-hidden rounded-full border border-[#8AB0CC]/35 bg-[#1B2C3E] text-xs font-semibold text-[#E2EEF7] transition-colors hover:border-[#38BDF8] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8] md:inline-flex"
          >
            <svg viewBox="0 0 36 36" className="h-full w-full" aria-hidden="true">
              <rect width="36" height="36" fill="#DCE7F1" />
              <circle cx="18" cy="13.5" r="5.5" fill="#334155" />
              <path d="M8 33c1.6-6.2 5.2-9.5 10-9.5s8.4 3.3 10 9.5" fill="#1E3A5F" />
              <path d="M15.5 23.8L18 29l2.5-5.2" fill="#E2E8F0" />
            </svg>
          </button>

          <button
            type="button"
            data-testid="header-export-pdf-btn"
            onClick={onExportPdf}
            className="inline-flex min-h-[34px] shrink-0 cursor-pointer items-center gap-1.5 rounded-md border border-[#8AB0CC]/32 bg-[#162536] px-2.5 py-1.5 text-[11.5px] font-medium text-[#F1F5F9] whitespace-nowrap transition-colors hover:border-[#38BDF8]/65 hover:bg-[#1D3148] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8]"
          >
            <Download className="h-3.5 w-3.5 text-[#7DD3FC]" aria-hidden="true" />
            <span className="hidden sm:inline">Export PDF Report</span>
            <span className="sm:hidden">PDF</span>
          </button>
        </div>
      </div>

      {/* Compact Responsive Navigation Row (< lg) */}
      <nav
        aria-label="Compact suite navigation"
        className="flex items-center gap-1 overflow-x-auto border-t border-[#8AB0CC]/14 bg-[#0B1420]/90 px-3 py-1.5 lg:hidden"
      >
        {NAV_ITEMS.map((item) => {
          const isActive = activeSection === item.id;
          return (
            <button
              key={`mob-${item.id}`}
              type="button"
              aria-current={isActive ? 'page' : undefined}
              onClick={() => onSelectSection(item.id)}
              className={`shrink-0 cursor-pointer rounded-md px-2.5 py-1.5 text-xs font-medium whitespace-nowrap transition-colors ${
                isActive
                  ? 'bg-[#1A344D] text-[#F8FAFC] ring-1 ring-[#38BDF8]/60'
                  : 'text-[#94A3B8] hover:text-[#E2E8F0]'
              }`}
            >
              {item.label}
            </button>
          );
        })}
      </nav>
    </header>
  );
}
