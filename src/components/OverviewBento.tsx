import { useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  BedDouble,
  ClipboardList,
  Database,
  Droplets,
  FileBarChart2,
  FileCheck2,
  FlaskConical,
  HeartPulse,
  MonitorPlay,
  Plus,
  ScanLine,
  Scissors,
  Siren,
  Sparkles,
  Stethoscope,
  X,
} from 'lucide-react';
import {
  AiAnomalyResult,
  AnalyticsSummary,
  CrossUnitReferral,
  PeriodFilter,
  ServiceRecord,
  ShiftCode,
  UnitCode,
  UserProfile,
} from '../shared/types';
import { UNIT_MAP } from '../shared/unitsData';
import { formatPct } from '../shared/dateUtils';
import { apiFetch } from '../lib/api';
import heroEmeraldIllustration from '../assets/images/hero_emerald_hospital_1797697163063.jpg';
import analyticsEmeraldArtwork from '../assets/images/card_art_emerald_sla_1797697163658.jpg';
import clinicalEmeraldArtwork from '../assets/images/card_art_emerald_queue_1797697164563.jpg';

export type OverviewNavTarget =
  | 'operasional'
  | 'rajal'
  | 'igd'
  | 'ranap'
  | 'ipi'
  | 'bdrs'
  | 'radiologi'
  | 'ibs'
  | 'laboratorium'
  | 'rm'
  | 'integrasi'
  | 'laporan'
  | 'master';

interface OverviewBentoProps {
  user: UserProfile;
  analytics: AnalyticsSummary;
  filter: PeriodFilter;
  unitScope: UnitCode | 'ALL';
  activeShift: ShiftCode;
  records: ServiceRecord[];
  referrals: CrossUnitReferral[];
  canAccessRajal: boolean;
  canAccessIgd: boolean;
  canAccessRanap: boolean;
  canAccessIpi: boolean;
  canAccessBdrs: boolean;
  canAccessRadiologi: boolean;
  canAccessIbs: boolean;
  canAccessLab: boolean;
  canAccessRm: boolean;
  canAccessIntegrasi: boolean;
  canAccessLaporan: boolean;
  canAccessMaster: boolean;
  canInputData: boolean;
  onQuickInput: (openAi?: boolean) => void;
  onOpenVerify: (rec: ServiceRecord) => void;
  onNavigateTab: (tab: OverviewNavTarget) => void;
  onOpenTvDisplay: () => void;
  onToast: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

export function OverviewBento({
  user,
  analytics,
  filter,
  unitScope,
  activeShift,
  records,
  referrals,
  canAccessRajal,
  canAccessIgd,
  canAccessRanap,
  canAccessIpi,
  canAccessBdrs,
  canAccessRadiologi,
  canAccessIbs,
  canAccessLab,
  canAccessRm,
  canAccessIntegrasi,
  canAccessLaporan,
  canAccessMaster,
  canInputData,
  onQuickInput,
  onOpenVerify,
  onNavigateTab,
  onOpenTvDisplay,
  onToast,
}: OverviewBentoProps) {
  const [anomalyResult, setAnomalyResult] = useState<AiAnomalyResult | null>(null);
  const [scanningAi, setScanningAi] = useState(false);
  const [heroImgErr, setHeroImgErr] = useState(false);
  const [art1Err, setArt1Err] = useState(false);
  const [art2Err, setArt2Err] = useState(false);

  const firstName = user.namaLengkap.split(' ')[0] || user.namaLengkap;
  const scopeLabel =
    unitScope === 'ALL' ? '15 Unit RSUD' : UNIT_MAP[unitScope]?.shortName || unitScope;

  const priorityQueue = useMemo(() => {
    const scopedRecs = records.filter((r) => unitScope === 'ALL' || r.unitCode === unitScope);
    const pendingRecs = scopedRecs
      .filter((r) => !r.waktuEkspertise)
      .sort((a, b) => (a.prioritas === 'Kritis' ? -1 : b.prioritas === 'Kritis' ? 1 : 0));
    const urgentRefs = referrals.filter(
      (r) =>
        r.status === 'Menunggu' &&
        (unitScope === 'ALL' || r.toUnit === unitScope || r.fromUnit === unitScope)
    );
    return {
      topPending: pendingRecs[0] || null,
      totalPending: pendingRecs.length,
      totalUrgentRefs: urgentRefs.length,
    };
  }, [records, referrals, unitScope]);

  const handleRunAnomalyScan = async () => {
    setScanningAi(true);
    try {
      const res = await apiFetch<AiAnomalyResult>('/api/ai/detect-anomalies', {
        method: 'POST',
        body: JSON.stringify({ unitScope, filter }),
      });
      setAnomalyResult(res);
      onToast('Analisis anomali SLA AI selesai dijalankan.', 'success');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Gagal menjalankan analisis AI.', 'error');
    } finally {
      setScanningAi(false);
    }
  };

  const categoryShortcuts = useMemo(() => {
    const items: Array<{
      id: string;
      label: string;
      icon: typeof Siren;
      iconColor: string;
      onClick: () => void;
    }> = [];

    if (canAccessRajal) {
      items.push({
        id: 'rajal',
        label: 'Rawat Jalan',
        icon: Stethoscope,
        iconColor: 'text-[#0F766E] dark:text-teal-300',
        onClick: () => onNavigateTab('rajal'),
      });
    }
    if (canAccessIgd) {
      items.push({
        id: 'igd',
        label: 'IGD',
        icon: Siren,
        iconColor: 'text-rose-600 dark:text-rose-400',
        onClick: () => onNavigateTab('igd'),
      });
    }
    if (canAccessRanap) {
      items.push({
        id: 'ranap',
        label: 'Rawat Inap',
        icon: BedDouble,
        iconColor: 'text-[#15803D] dark:text-[#34D399]',
        onClick: () => onNavigateTab('ranap'),
      });
    }
    if (canAccessIpi) {
      items.push({
        id: 'ipi',
        label: 'Intensif',
        icon: HeartPulse,
        iconColor: 'text-emerald-700 dark:text-emerald-400',
        onClick: () => onNavigateTab('ipi'),
      });
    }
    if (canAccessRm) {
      items.push({
        id: 'rm',
        label: 'Rekam Medis',
        icon: FileCheck2,
        iconColor: 'text-teal-600 dark:text-teal-400',
        onClick: () => onNavigateTab('rm'),
      });
    }
    if (canAccessBdrs) {
      items.push({
        id: 'bdrs',
        label: 'BDRS',
        icon: Droplets,
        iconColor: 'text-red-600 dark:text-red-400',
        onClick: () => onNavigateTab('bdrs'),
      });
    }
    if (canAccessRadiologi) {
      items.push({
        id: 'radiologi',
        label: 'Radiologi',
        icon: ScanLine,
        iconColor: 'text-[#15803D] dark:text-[#34D399]',
        onClick: () => onNavigateTab('radiologi'),
      });
    }
    if (canAccessIbs) {
      items.push({
        id: 'ibs',
        label: 'IBS / OK',
        icon: Scissors,
        iconColor: 'text-[#06523E] dark:text-emerald-300',
        onClick: () => onNavigateTab('ibs'),
      });
    }
    if (canAccessLab) {
      items.push({
        id: 'laboratorium',
        label: 'Laboratorium',
        icon: FlaskConical,
        iconColor: 'text-[#0F766E] dark:text-teal-300',
        onClick: () => onNavigateTab('laboratorium'),
      });
    }
    items.push({
      id: 'operasional',
      label: 'Operasional',
      icon: ClipboardList,
      iconColor: 'text-[#064E3B] dark:text-emerald-300',
      onClick: () => onNavigateTab('operasional'),
    });
    if (canAccessIntegrasi) {
      items.push({
        id: 'integrasi',
        label: 'Integrasi',
        icon: ArrowLeftRight,
        iconColor: 'text-amber-600 dark:text-amber-400',
        onClick: () => onNavigateTab('integrasi'),
      });
    }
    if (canAccessLaporan) {
      items.push({
        id: 'laporan',
        label: 'Laporan',
        icon: FileBarChart2,
        iconColor: 'text-sky-600 dark:text-sky-400',
        onClick: () => onNavigateTab('laporan'),
      });
    }
    items.push({
      id: 'tv',
      label: 'Layar TV',
      icon: MonitorPlay,
      iconColor: 'text-emerald-600 dark:text-emerald-400',
      onClick: onOpenTvDisplay,
    });
    if (items.length < 8 && canInputData) {
      items.push({
        id: 'input',
        label: 'Input Baru',
        icon: Plus,
        iconColor: 'text-[#15803D] dark:text-[#34D399]',
        onClick: () => onQuickInput(false),
      });
    }
    if (items.length < 8 && canAccessMaster) {
      items.push({
        id: 'master',
        label: 'Master',
        icon: Database,
        iconColor: 'text-slate-600 dark:text-slate-300',
        onClick: () => onNavigateTab('master'),
      });
    }

    return items.slice(0, 16);
  }, [
    canAccessRajal,
    canAccessIgd,
    canAccessRanap,
    canAccessIpi,
    canAccessRm,
    canAccessBdrs,
    canAccessRadiologi,
    canAccessIbs,
    canAccessLab,
    canAccessIntegrasi,
    canAccessLaporan,
    canAccessMaster,
    canInputData,
    onNavigateTab,
    onOpenTvDisplay,
    onQuickInput,
  ]);

  return (
    <div className="space-y-8">
      {/* RSUD Emerald Hero Banner Card */}
      <div className="space-y-3">
        <div className="relative rounded-[26px] bg-[#06523E] text-white overflow-hidden shadow-[0_18px_42px_-20px_rgba(6,78,59,0.52)] min-h-[212px] grid grid-cols-1 md:grid-cols-12 items-stretch">
          {/* Left Copy & Emerald/Mint Pill CTA */}
          <div className="md:col-span-7 relative z-10 px-6 sm:px-8 py-7 flex flex-col justify-center">
            <h2 className="text-2xl sm:text-[28px] font-extrabold tracking-tight text-[#ECFDF5] leading-[1.15] text-balance">
              Pantau Mutu Layanan
            </h2>
            <p className="mt-2.5 text-xs sm:text-[13px] text-emerald-100/90 leading-relaxed max-w-md">
              Halo <span className="font-bold text-white">{firstName}</span>, cakupan aktif{' '}
              <span className="font-semibold text-white">{scopeLabel}</span> · Shift{' '}
              <span className="font-mono font-semibold text-[#FDE68A]">{activeShift}</span>. Pindai anomali SLA &amp; antrean kritis dalam satu klik.
            </p>
            <div className="mt-5 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={handleRunAnomalyScan}
                disabled={scanningAi}
                className="inline-flex items-center gap-2 px-6 py-2.5 rounded-full bg-[#10B981] hover:bg-[#059669] text-[#052E23] hover:text-white text-xs sm:text-[13px] font-bold shadow-[0_10px_22px_-8px_rgba(16,185,129,0.55)] transition-all hover:-translate-y-0.5 disabled:opacity-60 cursor-pointer whitespace-nowrap shrink-0"
              >
                <Sparkles className="w-3.5 h-3.5" />
                {scanningAi ? 'Memindai data...' : 'Analisis SLA AI'}
              </button>
              {canInputData && (
                <button
                  type="button"
                  onClick={() => onQuickInput(false)}
                  className="px-4 py-2.5 rounded-full bg-white/12 hover:bg-white/20 text-white text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  + Input Transaksi
                </button>
              )}
            </div>
          </div>

          {/* Right Bespoke RSUD Emerald Illustration */}
          <div className="hidden md:block md:col-span-5 relative overflow-hidden bg-[#06523E]">
            {!heroImgErr ? (
              <>
                <img
                  src={heroEmeraldIllustration}
                  alt="Ilustrasi koordinator layanan klinis RSUD Rengasdengklok"
                  referrerPolicy="no-referrer"
                  onError={() => setHeroImgErr(true)}
                  className="w-full h-full object-cover object-center"
                />
                <div
                  aria-hidden="true"
                  className="absolute inset-y-0 left-0 w-16 bg-gradient-to-r from-[#06523E] to-transparent pointer-events-none"
                />
              </>
            ) : (
              <div className="w-full h-full flex items-center justify-center p-6">
                <div className="w-28 h-28 rounded-full bg-[#15803D]/80 flex items-center justify-center text-white font-extrabold text-xl">
                  RSUD
                </div>
              </div>
            )}
          </div>
        </div>

        {/* AI Anomaly Output Drawer (only shown when triggered) */}
        {anomalyResult && (
          <div className="rounded-[22px] bg-white dark:bg-[#111D18] border border-[#DCE7DF] dark:border-[#243B31] p-5 shadow-xs space-y-2.5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-bold text-[#15803D] dark:text-[#34D399]">
                  Hasil Analisis Anomali SLA AI
                </p>
                <p className="text-sm font-semibold text-[#0F1E17] dark:text-white mt-0.5">
                  {anomalyResult.summary}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setAnomalyResult(null)}
                aria-label="Tutup hasil analisis"
                className="p-1.5 rounded-xl text-[#55695E] hover:bg-[#ECF4EF] dark:hover:bg-[#1B2F26] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            {anomalyResult.anomalies.length > 0 && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                {anomalyResult.anomalies.slice(0, 4).map((a, i) => (
                  <div
                    key={i}
                    className="p-3 rounded-2xl bg-[#F6FAF7] dark:bg-[#0B1410] border border-[#E6EFE9] dark:border-[#1B2D25] text-xs"
                  >
                    <p className="font-bold text-[#0F1E17] dark:text-white">{a.title}</p>
                    <p className="text-[#55695E] dark:text-[#9BB2A5] mt-0.5 leading-relaxed">
                      {a.recommendation}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Top Categories Icon Strip ("Layanan Utama") */}
      <section className="space-y-5">
        <div className="flex items-center gap-4">
          <h3 className="text-[16px] font-bold text-[#0F1E17] dark:text-white whitespace-nowrap">
            Layanan Utama
          </h3>
          <div className="flex-1 h-px bg-[#DCE7DF] dark:bg-[#1E3129]" />
        </div>

        <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 gap-3.5">
          {categoryShortcuts.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={item.onClick}
                className="group flex flex-col items-center cursor-pointer focus:outline-none"
              >
                <div className="w-14 h-14 rounded-[18px] bg-white dark:bg-[#111D18] shadow-[0_8px_22px_-12px_rgba(6,78,59,0.16)] border border-[#E6EFE9] dark:border-[#243B31] flex items-center justify-center transition-all duration-200 group-hover:-translate-y-1 group-hover:border-[#15803D] group-hover:shadow-[0_14px_26px_-12px_rgba(21,128,61,0.24)]">
                  <Icon className={`w-5 h-5 ${item.iconColor}`} />
                </div>
                <span className="mt-2.5 text-[11px] font-medium text-[#55695E] dark:text-[#9BB2A5] group-hover:text-[#0F1E17] dark:group-hover:text-white transition-colors text-center truncate w-full">
                  {item.label}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Two-Column Editorial Highlight Cards ("Sorotan & Kinerja") */}
      <section className="space-y-5">
        <div className="flex items-center gap-4">
          <h3 className="text-[16px] font-bold text-[#0F1E17] dark:text-white whitespace-nowrap">
            Sorotan &amp; Kinerja
          </h3>
          <div className="flex-1 h-px bg-[#DCE7DF] dark:bg-[#1E3129]" />
          <button
            type="button"
            onClick={() => onNavigateTab('operasional')}
            className="text-xs font-semibold text-[#55695E] dark:text-[#9BB2A5] hover:text-[#15803D] dark:hover:text-[#34D399] transition-colors cursor-pointer whitespace-nowrap"
          >
            Lihat Operasional
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Card 1: Mutu SLA & Laporan */}
          <button
            type="button"
            onClick={() => (canAccessLaporan ? onNavigateTab('laporan') : onNavigateTab('operasional'))}
            className="group flex items-center gap-5 text-left rounded-[24px] p-2 -m-2 hover:bg-white/80 dark:hover:bg-[#111D18] transition-colors cursor-pointer"
          >
            <div className="w-[112px] sm:w-[122px] h-[142px] rounded-[22px] overflow-hidden shrink-0 bg-[#E6EFE9] dark:bg-[#162720] shadow-[0_12px_26px_-14px_rgba(6,78,59,0.28)]">
              {!art1Err ? (
                <img
                  src={analyticsEmeraldArtwork}
                  alt="Grafis geometris Emerald capaian mutu layanan"
                  referrerPolicy="no-referrer"
                  onError={() => setArt1Err(true)}
                  className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                />
              ) : (
                <div className="w-full h-full bg-gradient-to-br from-[#064E3B] to-[#10B981]" />
              )}
            </div>

            <div className="min-w-0 flex-1 flex flex-col justify-between h-[134px] py-1">
              <div>
                <h4 className="text-[17px] font-bold text-[#0F1E17] dark:text-white leading-snug group-hover:text-[#15803D] dark:group-hover:text-[#34D399] transition-colors truncate">
                  Mutu SLA {formatPct(analytics.kpi.capaianSla)}
                </h4>
                <p className="text-xs text-[#55695E] dark:text-[#9BB2A5] mt-1.5 leading-relaxed line-clamp-2">
                  Rata-rata durasi{' '}
                  <span className="font-mono tabular-nums font-semibold text-[#0F1E17] dark:text-white">
                    {analytics.kpi.rataDurasiMenit} mnt
                  </span>{' '}
                  · Reject film{' '}
                  <span className="font-mono tabular-nums font-semibold text-[#0F1E17] dark:text-white">
                    {formatPct(analytics.kpi.angkaReject)}
                  </span>{' '}
                  ({analytics.kpi.slaStatus}).
                </p>
              </div>

              <div className="flex items-center gap-2.5 pt-2">
                <div className="w-8 h-8 rounded-full bg-[#E8F5EC] dark:bg-[#163125] text-[#15803D] dark:text-[#34D399] flex items-center justify-center text-[11px] font-extrabold font-mono shrink-0">
                  LP
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-bold text-[#0F1E17] dark:text-white truncate">
                    Pusat Laporan Eksekutif
                  </p>
                  <p className="text-[11px] text-[#55695E] dark:text-[#9BB2A5] truncate">
                    PDF, PPTX &amp; Excel · {filter.periodeTipe}
                  </p>
                </div>
              </div>
            </div>
          </button>

          {/* Card 2: Antrean Prioritas & Rujukan */}
          <button
            type="button"
            onClick={() => {
              if (priorityQueue.topPending) {
                onOpenVerify(priorityQueue.topPending);
              } else if (canAccessIntegrasi) {
                onNavigateTab('integrasi');
              } else {
                onNavigateTab('operasional');
              }
            }}
            className="group flex items-center gap-5 text-left rounded-[24px] p-2 -m-2 hover:bg-white/80 dark:hover:bg-[#111D18] transition-colors cursor-pointer"
          >
            <div className="w-[112px] sm:w-[122px] h-[142px] rounded-[22px] overflow-hidden shrink-0 bg-[#E6EFE9] dark:bg-[#162720] shadow-[0_12px_26px_-14px_rgba(6,78,59,0.28)]">
              {!art2Err ? (
                <img
                  src={clinicalEmeraldArtwork}
                  alt="Grafis geometris Emerald antrean prioritas dan rujukan"
                  referrerPolicy="no-referrer"
                  onError={() => setArt2Err(true)}
                  className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                />
              ) : (
                <div className="w-full h-full bg-gradient-to-br from-[#064E3B] to-[#0D9488]" />
              )}
            </div>

            <div className="min-w-0 flex-1 flex flex-col justify-between h-[134px] py-1">
              <div>
                <h4 className="text-[17px] font-bold text-[#0F1E17] dark:text-white leading-snug group-hover:text-[#15803D] dark:group-hover:text-[#34D399] transition-colors truncate">
                  Antrean &amp; Rujukan
                </h4>
                <p className="text-xs text-[#55695E] dark:text-[#9BB2A5] mt-1.5 leading-relaxed line-clamp-2">
                  <span className="font-mono tabular-nums font-semibold text-[#0F1E17] dark:text-white">
                    {priorityQueue.totalPending}
                  </span>{' '}
                  verifikasi menunggu &amp;{' '}
                  <span className="font-mono tabular-nums font-semibold text-[#0F1E17] dark:text-white">
                    {priorityQueue.totalUrgentRefs}
                  </span>{' '}
                  rujukan lintas unit aktif saat ini.
                </p>
              </div>

              <div className="flex items-center gap-2.5 pt-2">
                <div className="w-8 h-8 rounded-full bg-[#E6F4F1] dark:bg-[#13332E] text-[#0F766E] dark:text-[#5EEAD4] flex items-center justify-center text-[11px] font-extrabold font-mono shrink-0">
                  {activeShift.replace('SIF ', 'S')}
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-bold text-[#0F1E17] dark:text-white truncate">
                    {priorityQueue.topPending
                      ? `Verifikasi · ${priorityQueue.topPending.namaPasien}`
                      : `Shift ${activeShift} Siaga`}
                  </p>
                  <p className="text-[11px] text-[#55695E] dark:text-[#9BB2A5] truncate">
                    {analytics.kpi.kasusKritis} kasus kritis · {scopeLabel}
                  </p>
                </div>
              </div>
            </div>
          </button>
        </div>
      </section>
    </div>
  );
}
