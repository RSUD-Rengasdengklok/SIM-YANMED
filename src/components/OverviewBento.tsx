import { useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  BedDouble,
  ClipboardList,
  Database,
  Droplets,
  FileBarChart2,
  FileCheck2,
  MonitorPlay,
  Plus,
  Siren,
  Sparkles,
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
import heroIllustration from '../assets/images/hero_dashboard_hospital_1797696381856.jpg';
import analyticsArtwork from '../assets/images/card_art_analytics_1797696381413.jpg';
import clinicalArtwork from '../assets/images/card_art_clinical_1797696383499.jpg';

export type OverviewNavTarget =
  | 'operasional'
  | 'igd'
  | 'ranap'
  | 'bdrs'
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
  canAccessIgd: boolean;
  canAccessRanap: boolean;
  canAccessBdrs: boolean;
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
  canAccessIgd,
  canAccessRanap,
  canAccessBdrs,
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

    if (canAccessIgd) {
      items.push({
        id: 'igd',
        label: 'IGD',
        icon: Siren,
        iconColor: 'text-[#EA583C]',
        onClick: () => onNavigateTab('igd'),
      });
    }
    if (canAccessRanap) {
      items.push({
        id: 'ranap',
        label: 'Rawat Inap',
        icon: BedDouble,
        iconColor: 'text-[#D97706]',
        onClick: () => onNavigateTab('ranap'),
      });
    }
    if (canAccessRm) {
      items.push({
        id: 'rm',
        label: 'Rekam Medis',
        icon: FileCheck2,
        iconColor: 'text-[#0D9488]',
        onClick: () => onNavigateTab('rm'),
      });
    }
    if (canAccessBdrs) {
      items.push({
        id: 'bdrs',
        label: 'BDRS',
        icon: Droplets,
        iconColor: 'text-[#E11D48]',
        onClick: () => onNavigateTab('bdrs'),
      });
    }
    items.push({
      id: 'operasional',
      label: 'Operasional',
      icon: ClipboardList,
      iconColor: 'text-[#6D28D9]',
      onClick: () => onNavigateTab('operasional'),
    });
    if (canAccessIntegrasi) {
      items.push({
        id: 'integrasi',
        label: 'Integrasi',
        icon: ArrowLeftRight,
        iconColor: 'text-[#F97316]',
        onClick: () => onNavigateTab('integrasi'),
      });
    }
    if (canAccessLaporan) {
      items.push({
        id: 'laporan',
        label: 'Laporan',
        icon: FileBarChart2,
        iconColor: 'text-[#0284C7]',
        onClick: () => onNavigateTab('laporan'),
      });
    }
    items.push({
      id: 'tv',
      label: 'Layar TV',
      icon: MonitorPlay,
      iconColor: 'text-[#4F46E5]',
      onClick: onOpenTvDisplay,
    });
    if (items.length < 8 && canInputData) {
      items.push({
        id: 'input',
        label: 'Input Baru',
        icon: Plus,
        iconColor: 'text-[#15803D]',
        onClick: () => onQuickInput(false),
      });
    }
    if (items.length < 8 && canAccessMaster) {
      items.push({
        id: 'master',
        label: 'Master',
        icon: Database,
        iconColor: 'text-[#64748B]',
        onClick: () => onNavigateTab('master'),
      });
    }

    return items.slice(0, 8);
  }, [
    canAccessIgd,
    canAccessRanap,
    canAccessRm,
    canAccessBdrs,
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
      {/* Hero Banner Card matching the deep indigo editorial showcase */}
      <div className="space-y-3">
        <div className="relative rounded-[26px] bg-[#4332C5] text-white overflow-hidden shadow-[0_18px_42px_-20px_rgba(67,50,197,0.55)] min-h-[212px] grid grid-cols-1 md:grid-cols-12 items-stretch">
          {/* Left Copy & Coral Pill CTA */}
          <div className="md:col-span-7 relative z-10 px-6 sm:px-8 py-7 flex flex-col justify-center">
            <h2 className="text-2xl sm:text-[28px] font-extrabold tracking-tight text-[#FBF094] leading-[1.15] text-balance">
              Pantau Mutu Layanan
            </h2>
            <p className="mt-2.5 text-xs sm:text-[13px] text-white/85 leading-relaxed max-w-md">
              Halo <span className="font-bold text-white">{firstName}</span>, cakupan aktif{' '}
              <span className="font-semibold text-white">{scopeLabel}</span> · Shift{' '}
              <span className="font-mono font-semibold text-[#FBF094]">{activeShift}</span>. Pindai anomali SLA &amp; antrean kritis dalam satu klik.
            </p>
            <div className="mt-5 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={handleRunAnomalyScan}
                disabled={scanningAi}
                className="inline-flex items-center gap-2 px-6 py-2.5 rounded-full bg-[#FA6B4E] hover:bg-[#EA583C] text-white text-xs sm:text-[13px] font-bold shadow-[0_10px_22px_-8px_rgba(250,107,78,0.75)] transition-all hover:-translate-y-0.5 disabled:opacity-60 cursor-pointer whitespace-nowrap shrink-0"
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

          {/* Right Bespoke Illustration */}
          <div className="hidden md:block md:col-span-5 relative overflow-hidden bg-[#4332C5]">
            {!heroImgErr ? (
              <>
                <img
                  src={heroIllustration}
                  alt="Ilustrasi koordinator layanan klinis RSUD"
                  referrerPolicy="no-referrer"
                  onError={() => setHeroImgErr(true)}
                  className="w-full h-full object-cover object-center"
                />
                <div
                  aria-hidden="true"
                  className="absolute inset-y-0 left-0 w-16 bg-gradient-to-r from-[#4332C5] to-transparent pointer-events-none"
                />
              </>
            ) : (
              <div className="w-full h-full flex items-center justify-center p-6">
                <div className="w-28 h-28 rounded-full bg-[#FA6B4E]/80 flex items-center justify-center text-white font-extrabold text-xl">
                  RSUD
                </div>
              </div>
            )}
          </div>
        </div>

        {/* AI Anomaly Output Drawer (only shown when triggered) */}
        {anomalyResult && (
          <div className="rounded-[22px] bg-white dark:bg-[#171B23] border border-[#EAE4DC] dark:border-[#242A36] p-5 shadow-xs space-y-2.5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-bold text-[#4633C6] dark:text-[#A5B4FC]">
                  Hasil Analisis Anomali SLA AI
                </p>
                <p className="text-sm font-semibold text-[#18181B] dark:text-white mt-0.5">
                  {anomalyResult.summary}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setAnomalyResult(null)}
                aria-label="Tutup hasil analisis"
                className="p-1.5 rounded-xl text-[#8A847D] hover:bg-[#F3EFE9] dark:hover:bg-[#232834] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            {anomalyResult.anomalies.length > 0 && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                {anomalyResult.anomalies.slice(0, 4).map((a, i) => (
                  <div
                    key={i}
                    className="p-3 rounded-2xl bg-[#FAF8F5] dark:bg-[#111418] text-xs"
                  >
                    <p className="font-bold text-[#18181B] dark:text-white">{a.title}</p>
                    <p className="text-[#71717A] dark:text-[#9CA3AF] mt-0.5 leading-relaxed">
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
          <h3 className="text-[16px] font-bold text-[#18181B] dark:text-white whitespace-nowrap">
            Layanan Utama
          </h3>
          <div className="flex-1 h-px bg-[#EAE4DC] dark:bg-[#232832]" />
        </div>

        <div className="grid grid-cols-4 sm:grid-cols-8 gap-3 sm:gap-4">
          {categoryShortcuts.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={item.onClick}
                className="group flex flex-col items-center cursor-pointer focus:outline-none"
              >
                <div className="w-14 h-14 rounded-[18px] bg-white dark:bg-[#181C24] shadow-[0_8px_22px_-12px_rgba(24,24,27,0.14)] border border-transparent dark:border-[#242A36] flex items-center justify-center transition-all duration-200 group-hover:-translate-y-1 group-hover:shadow-[0_14px_26px_-12px_rgba(70,51,198,0.22)]">
                  <Icon className={`w-5 h-5 ${item.iconColor}`} />
                </div>
                <span className="mt-2.5 text-[11px] font-medium text-[#52525B] dark:text-[#A1A9B8] group-hover:text-[#18181B] dark:group-hover:text-white transition-colors text-center truncate w-full">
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
          <h3 className="text-[16px] font-bold text-[#18181B] dark:text-white whitespace-nowrap">
            Sorotan &amp; Kinerja
          </h3>
          <div className="flex-1 h-px bg-[#EAE4DC] dark:bg-[#232832]" />
          <button
            type="button"
            onClick={() => onNavigateTab('operasional')}
            className="text-xs font-semibold text-[#8A847D] hover:text-[#4633C6] dark:hover:text-[#A5B4FC] transition-colors cursor-pointer whitespace-nowrap"
          >
            Lihat Operasional
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Card 1: Mutu SLA & Laporan */}
          <button
            type="button"
            onClick={() => (canAccessLaporan ? onNavigateTab('laporan') : onNavigateTab('operasional'))}
            className="group flex items-center gap-5 text-left rounded-[24px] p-1.5 -m-1.5 hover:bg-white/75 dark:hover:bg-[#171B23] transition-colors cursor-pointer"
          >
            <div className="w-[112px] sm:w-[122px] h-[142px] rounded-[22px] overflow-hidden shrink-0 bg-[#EFE9E0] dark:bg-[#1E222B] shadow-[0_12px_26px_-14px_rgba(24,24,27,0.22)]">
              {!art1Err ? (
                <img
                  src={analyticsArtwork}
                  alt="Grafis geometris capaian mutu layanan"
                  referrerPolicy="no-referrer"
                  onError={() => setArt1Err(true)}
                  className="w-full h-full object-cover scale-[1.24] transition-transform duration-300 group-hover:scale-[1.29]"
                />
              ) : (
                <div className="w-full h-full bg-gradient-to-br from-[#FA6B4E] to-[#15803D]" />
              )}
            </div>

            <div className="min-w-0 flex-1 flex flex-col justify-between h-[134px] py-1">
              <div>
                <h4 className="text-[17px] font-bold text-[#18181B] dark:text-white leading-snug group-hover:text-[#4633C6] dark:group-hover:text-[#A5B4FC] transition-colors truncate">
                  Mutu SLA {formatPct(analytics.kpi.capaianSla)}
                </h4>
                <p className="text-xs text-[#78716C] dark:text-[#9CA3AF] mt-1.5 leading-relaxed line-clamp-2">
                  Rata-rata durasi{' '}
                  <span className="font-mono tabular-nums font-semibold text-[#18181B] dark:text-white">
                    {analytics.kpi.rataDurasiMenit} mnt
                  </span>{' '}
                  · Reject film{' '}
                  <span className="font-mono tabular-nums font-semibold text-[#18181B] dark:text-white">
                    {formatPct(analytics.kpi.angkaReject)}
                  </span>{' '}
                  ({analytics.kpi.slaStatus}).
                </p>
              </div>

              <div className="flex items-center gap-2.5 pt-2">
                <div className="w-8 h-8 rounded-full bg-[#E6F4F1] dark:bg-[#13332E] text-[#0F766E] dark:text-[#5EEAD4] flex items-center justify-center text-[11px] font-extrabold font-mono shrink-0">
                  LP
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-bold text-[#18181B] dark:text-white truncate">
                    Pusat Laporan Eksekutif
                  </p>
                  <p className="text-[11px] text-[#8A847D] dark:text-[#8E96A4] truncate">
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
            className="group flex items-center gap-5 text-left rounded-[24px] p-1.5 -m-1.5 hover:bg-white/75 dark:hover:bg-[#171B23] transition-colors cursor-pointer"
          >
            <div className="w-[112px] sm:w-[122px] h-[142px] rounded-[22px] overflow-hidden shrink-0 bg-[#EFE9E0] dark:bg-[#1E222B] shadow-[0_12px_26px_-14px_rgba(24,24,27,0.22)]">
              {!art2Err ? (
                <img
                  src={clinicalArtwork}
                  alt="Grafis geometris antrean prioritas dan rujukan"
                  referrerPolicy="no-referrer"
                  onError={() => setArt2Err(true)}
                  className="w-full h-full object-cover scale-[1.28] transition-transform duration-300 group-hover:scale-[1.33]"
                />
              ) : (
                <div className="w-full h-full bg-gradient-to-br from-[#581C4F] to-[#72C8B6]" />
              )}
            </div>

            <div className="min-w-0 flex-1 flex flex-col justify-between h-[134px] py-1">
              <div>
                <h4 className="text-[17px] font-bold text-[#18181B] dark:text-white leading-snug group-hover:text-[#4633C6] dark:group-hover:text-[#A5B4FC] transition-colors truncate">
                  Antrean &amp; Rujukan
                </h4>
                <p className="text-xs text-[#78716C] dark:text-[#9CA3AF] mt-1.5 leading-relaxed line-clamp-2">
                  <span className="font-mono tabular-nums font-semibold text-[#18181B] dark:text-white">
                    {priorityQueue.totalPending}
                  </span>{' '}
                  verifikasi menunggu &amp;{' '}
                  <span className="font-mono tabular-nums font-semibold text-[#18181B] dark:text-white">
                    {priorityQueue.totalUrgentRefs}
                  </span>{' '}
                  rujukan lintas unit aktif saat ini.
                </p>
              </div>

              <div className="flex items-center gap-2.5 pt-2">
                <div className="w-8 h-8 rounded-full bg-[#FEF0EC] dark:bg-[#381C16] text-[#EA583C] dark:text-[#FDA4AF] flex items-center justify-center text-[11px] font-extrabold font-mono shrink-0">
                  {activeShift.replace('SIF ', 'S')}
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-bold text-[#18181B] dark:text-white truncate">
                    {priorityQueue.topPending
                      ? `Verifikasi · ${priorityQueue.topPending.namaPasien}`
                      : `Shift ${activeShift} Siaga`}
                  </p>
                  <p className="text-[11px] text-[#8A847D] dark:text-[#8E96A4] truncate">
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
