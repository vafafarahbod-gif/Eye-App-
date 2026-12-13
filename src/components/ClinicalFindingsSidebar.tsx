import { FileText, Flag, Share2, Trash2 } from 'lucide-react';
import {
  getSectorByHour,
  OrganStressBar,
  PatientRecord,
} from '../simulation/iridologyClinical';
import { IrisAnnotation } from '../simulation/irisAtlasGeometry';

interface ClinicalFindingsSidebarProps {
  patient: PatientRecord;
  pupilTonus: { pct: number; label: string; isOptimal: boolean };
  selectedSectorHour: number;
  stressBars: OrganStressBar[];
  annotations: IrisAnnotation[];
  selectedAnnotationId: string | null;
  onSelectSectorHour: (hour: number) => void;
  onSelectRayidProfile: () => void;
  onSelectAnnotation: (id: string) => void;
  onToggleFlagAnnotation: (id: string) => void;
  onDeleteAnnotation: (id: string) => void;
  onDownloadPdfReport: () => void;
  onShareWithPatient: () => void;
}

export function ClinicalFindingsSidebar({
  patient,
  pupilTonus,
  selectedSectorHour,
  stressBars,
  annotations,
  selectedAnnotationId,
  onSelectSectorHour,
  onSelectRayidProfile,
  onSelectAnnotation,
  onToggleFlagAnnotation,
  onDeleteAnnotation,
  onDownloadPdfReport,
  onShareWithPatient,
}: ClinicalFindingsSidebarProps) {
  const featuredSectors = patient.featuredHours.map((h) => getSectorByHour(h));

  return (
    <aside
      data-testid="clinical-findings-sidebar"
      aria-label="Clinical Findings and Analytics"
      className="no-print flex w-full shrink-0 flex-col justify-between rounded-xl border border-[#8AB0CC]/22 bg-[#0F1B29]/90 p-3.5 shadow-[0_14px_34px_rgba(0,0,0,0.45)] backdrop-blur-md lg:w-[276px] xl:w-[290px]"
    >
      <div className="space-y-2.5">
        <h2 className="text-[12px] font-semibold tracking-[0.06em] text-[#E2EEF7]">
          CLINICAL FINDINGS &amp; ANALYTICS
        </h2>

        {/* Pupil Tonus & Collarette Summary */}
        <div className="space-y-2 border-b border-[#8AB0CC]/14 pb-2.5">
          <div>
            <p className="text-[11.5px] text-[#94A3B8]">Pupil Tonus</p>
            <p className="mt-0.5 flex items-baseline gap-1.5 text-[14.5px] font-semibold text-[#F8FAFC]">
              <span className="font-hud-mono">{pupilTonus.pct.toFixed(1)}%</span>
              <span
                className={`text-xs font-medium ${
                  pupilTonus.isOptimal ? 'text-[#34D399]' : 'text-[#F59E0B]'
                }`}
              >
                [{pupilTonus.label}]
              </span>
            </p>
          </div>

          <div>
            <p className="text-[11.5px] text-[#94A3B8]">Autonomic Nerve Ring (Collarette)</p>
            <p className="mt-0.5 text-[13px] font-medium text-[#E2EEF7]">
              {patient.collaretteStatus}
            </p>
          </div>
        </div>

        {/* Interactive Findings List */}
        <div>
          <h3 className="mb-1.5 text-[11.5px] font-medium text-[#94A3B8]">
            Interactive Findings ({patient.eye})
          </h3>
          <ul className="space-y-1" data-testid="interactive-findings-list">
            {featuredSectors.map((sector) => {
              const isSelected = selectedSectorHour === sector.hour;
              const isMild = sector.severity !== 'normal';
              return (
                <li key={sector.hour}>
                  <button
                    type="button"
                    data-testid={`finding-hour-${sector.hour}`}
                    aria-pressed={isSelected}
                    onClick={() => onSelectSectorHour(sector.hour)}
                    className={`flex w-full cursor-pointer items-start gap-2 rounded-lg border px-2 py-1 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8] ${
                      isSelected
                        ? 'border-[#38BDF8]/55 bg-[#162C42]/80'
                        : 'border-transparent hover:border-[#8AB0CC]/20 hover:bg-[#152436]/70'
                    }`}
                  >
                    <span
                      aria-hidden="true"
                      className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${
                        isMild
                          ? 'bg-[#38BDF8] ring-2 ring-[#F59E0B]/50'
                          : isSelected
                            ? 'bg-[#7DD3FC]'
                            : 'bg-[#38BDF8]/75'
                      }`}
                    />
                    <span className="min-w-0 flex-1">
                      <span className="block text-[12.5px] font-semibold leading-tight text-[#F1F5F9]">
                        {sector.shortFindingTitle}
                      </span>
                      <span className="block text-[11px] leading-snug text-[#94A3B8]">
                        {sector.findingNote}{' '}
                        {sector.hour === 12 && (
                          <span className="font-medium text-[#34D399]">[Normal]</span>
                        )}
                        {sector.hour === 1 && (
                          <span className="font-medium text-[#F59E0B]">· Mild Stress</span>
                        )}
                        {sector.hour !== 12 && sector.hour !== 1 && isMild && (
                          <span className="font-medium text-[#F59E0B]">· {sector.statusTag}</span>
                        )}
                      </span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </div>

        {/* Recorded Optical Markers (shown only when markers are placed) */}
        {annotations.length > 0 && (
          <div className="border-t border-[#8AB0CC]/14 pt-2">
            <div className="mb-1 flex items-center justify-between text-[11px] font-medium text-[#94A3B8]">
              <span>Optical Markers ({annotations.length})</span>
            </div>
            <div className="max-h-20 space-y-1 overflow-y-auto pr-0.5">
              {annotations.map((ann) => {
                const isSel = ann.id === selectedAnnotationId;
                const summary =
                  ann.kind === 'caliper'
                    ? `${ann.distancePx}px (${ann.diameterPct}%)`
                    : ann.kind === 'target'
                      ? `${ann.clockLabel} · ${ann.radialPct}%R`
                      : ann.kind === 'lacunae'
                        ? `Lacunae ${ann.clockLabel}`
                        : `Ring ${ann.radiusPx}px`;
                return (
                  <div
                    key={ann.id}
                    className={`flex items-center justify-between gap-1.5 rounded-md border px-2 py-1 text-[11px] ${
                      isSel
                        ? 'border-[#38BDF8]/60 bg-[#142A3E]'
                        : 'border-[#8AB0CC]/18 bg-[#0C1622]'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => onSelectAnnotation(ann.id)}
                      className="flex min-w-0 flex-1 cursor-pointer items-center gap-1.5 text-left"
                    >
                      <span className="font-hud-mono font-semibold text-[#7DD3FC]">
                        {ann.label}
                      </span>
                      <span className="truncate font-hud-mono text-[#CBD5E1]">{summary}</span>
                    </button>
                    <button
                      type="button"
                      aria-label={`Toggle alert flag on ${ann.label}`}
                      onClick={() => onToggleFlagAnnotation(ann.id)}
                      className={`cursor-pointer rounded p-0.5 transition-colors ${
                        ann.flagged ? 'text-[#F59E0B]' : 'text-[#64748B] hover:text-[#F59E0B]'
                      }`}
                    >
                      <Flag className="h-3 w-3" />
                    </button>
                    <button
                      type="button"
                      aria-label={`Delete marker ${ann.label}`}
                      onClick={() => onDeleteAnnotation(ann.id)}
                      className="cursor-pointer rounded p-0.5 text-[#64748B] transition-colors hover:text-[#F87171]"
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Organ Stress Load Index Bar Chart */}
        <div className="border-t border-[#8AB0CC]/14 pt-2.5">
          <div className="mb-1.5 flex items-center justify-between">
            <h3 className="text-[11.5px] font-medium text-[#94A3B8]">Organ Stress Load Index</h3>
            <span className="font-hud-mono text-[10px] text-[#64748B]">OD/12H</span>
          </div>
          <div
            data-testid="organ-stress-chart"
            className="flex h-[46px] items-end gap-[5px] border-b border-[#8AB0CC]/18 pb-1"
          >
            {stressBars.map((bar) => {
              const heightPct = Math.max(18, Math.min(100, bar.score));
              const isSelected = bar.hour === selectedSectorHour;
              const barColor =
                bar.tier === 'alert'
                  ? 'bg-[#F59E0B]'
                  : bar.tier === 'mild'
                    ? 'bg-[#38BDF8]'
                    : 'bg-[#4E89AE]';
              return (
                <button
                  key={bar.index}
                  type="button"
                  title={`${bar.label}: ${bar.score}% load`}
                  aria-label={`${bar.label} stress load ${bar.score}%`}
                  onClick={() => onSelectSectorHour(bar.hour)}
                  className="group relative flex h-full flex-1 cursor-pointer items-end focus-visible:outline-none"
                >
                  <span
                    style={{ height: `${heightPct}%` }}
                    className={`w-full rounded-t-[2px] transition-opacity ${barColor} ${
                      isSelected ? 'opacity-100 ring-1 ring-white/80' : 'opacity-85 group-hover:opacity-100'
                    }`}
                  />
                </button>
              );
            })}
          </div>
        </div>

        {/* Behavioral Profile (Rayid) */}
        <button
          type="button"
          data-testid="rayid-profile-btn"
          onClick={onSelectRayidProfile}
          className="-mx-1.5 w-full cursor-pointer rounded-lg border border-transparent px-1.5 py-0.5 text-left transition-colors hover:border-[#8AB0CC]/20 hover:bg-[#142334]/60"
        >
          <p className="text-[11.5px] text-[#94A3B8]">Behavioral Profile (Rayid)</p>
          <p className="mt-0.5 text-[13px] font-semibold text-[#F1F5F9]">
            {patient.rayidProfileTitle}
          </p>
        </button>
      </div>

      {/* Bottom Clinical Report & Share Actions */}
      <div className="mt-2.5 space-y-1.5 border-t border-[#8AB0CC]/14 pt-2.5">
        <button
          type="button"
          data-testid="download-pdf-report-btn"
          onClick={onDownloadPdfReport}
          className="inline-flex min-h-[34px] w-full cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-[#8AB0CC]/30 bg-[#172738] px-2.5 py-1.5 text-[11.5px] font-medium whitespace-nowrap text-[#F1F5F9] transition-colors hover:border-[#38BDF8]/65 hover:bg-[#1E344B] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8]"
        >
          <FileText className="h-3.5 w-3.5 shrink-0 text-[#7DD3FC]" aria-hidden="true" />
          <span>Download Comprehensive PDF Report</span>
        </button>
        <button
          type="button"
          data-testid="share-patient-btn"
          onClick={onShareWithPatient}
          className="inline-flex min-h-[34px] w-full cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-[#8AB0CC]/24 bg-[#101C2A] px-2.5 py-1.5 text-[11.5px] font-medium whitespace-nowrap text-[#CBD5E1] transition-colors hover:border-[#38BDF8]/55 hover:bg-[#17283A] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8]"
        >
          <Share2 className="h-3.5 w-3.5 shrink-0 text-[#94A3B8]" aria-hidden="true" />
          <span>Share with Patient</span>
        </button>
      </div>
    </aside>
  );
}
