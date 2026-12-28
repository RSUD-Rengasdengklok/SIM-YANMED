import { useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  ArrowUpRight,
  Baby,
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
import type { UnitDashboardSummary } from '../hooks/useOverviewUnitDashboards';
import type { TvSlideTab } from './UnifiedTvDisplay';
import heroEmeraldIllustration from '../assets/images/hero_emerald_hospital_1797697163063.jpg';
import analyticsEmeraldArtwork from '../assets/images/card_art_emerald_sla_1797697163658.jpg';
import clinicalEmeraldArtwork from '../assets/images/card_art_emerald_queue_1797697164563.jpg';

export type OverviewNavTarget =
  | 'operasional'
  | 'rajal'
  | 'igd'
  | 'ponek'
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
  unitDashboards: UnitDashboardSummary[];
  unitDashboardsLoading: boolean;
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
  onOpenTvDisplay: (tab?: TvSlideTab) => void;
  onToast: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

const UNIT_ICON_META: Record<
  UnitDashboardSummary['tabKey'],
  { icon: typeof Siren; iconClass: string; bgClass: string }
> = {
  rajal: {
    icon: Stethoscope,
    iconClass: 'text-[#0F766E] dark:text-teal-300',
    bgClass: 'bg-[#E6F4F1] dark:bg-[#13332E]',
  },
  igd: {
    icon: Siren,
    iconClass: 'text-rose-600 dark:text-rose-400',
    bgClass: 'bg-rose-50 dark:bg-rose-950/50',
  },
  ponek: {
    icon: Baby,
    iconClass: 'text-blue-700 dark:text-blue-300',
    bgClass: 'bg-blue-50 dark:bg-blue-950/50',
  },
  ranap: {
    icon: BedDouble,
    iconClass: 'text-[#15803D] dark:text-[#34D399]',
    bgClass: 'bg-[#E8F5EC] dark:bg-[#163125]',
  },
  ipi: {
    icon: HeartPulse,
    iconClass: 'text-emerald-700 dark:text-emerald-300',
    bgClass: 'bg-emerald-50 dark:bg-emerald-950/50',
  },
  bdrs: {
    icon: Droplets,
    iconClass: 'text-red-600 dark:text-red-400',
    bgClass: 'bg-red-50 dark:bg-red-950/50',
  },
  radiologi: {
    icon: ScanLine,
    iconClass: 'text-[#15803D] dark:text-[#34D399]',
    bgClass: 'bg-[#E8F5EC] dark:bg-[#163125]',
  },
  ibs: {
    icon: Scissors,
    iconClass: 'text-[#06523E] dark:text-emerald-300',
    bgClass: 'bg-[#E4F2EC] dark:bg-[#143026]',
  },
  laboratorium: {
    icon: FlaskConical,
    iconClass: 'text-[#0F766E] dark:text-teal-300',
    bgClass: 'bg-[#E6F4F1] dark:bg-[#13332E]',
  },
  rm: {
    icon: FileCheck2,
    iconClass: 'text-teal-700 dark:text-teal-300',
    bgClass: 'bg-teal-50 dark:bg-teal-950/50',
  },
};

const STATUS_DOT_CLASS: Record<UnitDashboardSummary['statusTone'], string> = {
  emerald: 'bg-[#10B981]',
  amber: 'bg-amber-500',
  rose: 'bg-rose-500',
  neutral: 'bg-slate-400 dark:bg-slate-500',
};

const STATUS_TEXT_CLASS: Record<UnitDashboardSummary['statusTone'], string> = {
  emerald: 'text-[#15803D] dark:text-[#34D399]',
  amber: 'text-amber-700 dark:text-amber-400',
  rose: 'text-rose-600 dark:text-rose-400',
  neutral: 'text-[#55695E] dark:text-[#9BB2A5]',
};

const METRIC_VALUE_CLASS: Record<NonNullable<UnitDashboardSummary['metrics'][number]['tone']>, string> = {
  default: 'text-[#0F1E17] dark:text-white',
  emerald: 'text-[#15803D] dark:text-[#34D399]',
  amber: 'text-amber-700 dark:text-amber-400',
  rose: 'text-rose-600 dark:text-rose-400',
  teal: 'text-[#0F766E] dark:text-teal-300',
};

export function OverviewBento({
  user,
  analytics,
  filter,
  unitScope,
  activeShift,
  records,
  referrals,
  unitDashboards,
  unitDashboardsLoading,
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

  // Mode Fokus Unit: otomatis aktif saat login akun unit tertentu atau filter 1 unit di header
  const focusedUnitCode: UnitCode | null =
    unitScope !== 'ALL' ? unitScope : user.unitCode !== 'ALL' ? user.unitCode : null;

  const focusedDashboard = useMemo(
    () =>
      focusedUnitCode
        ? unitDashboards.find((d) => d.unitCode === focusedUnitCode) || null
        : null,
    [focusedUnitCode, unitDashboards]
  );

  const gridDashboards = useMemo(
    () =>
      focusedDashboard
        ? unitDashboards.filter((d) => d.unitCode !== focusedDashboard.unitCode)
        : unitDashboards,
    [unitDashboards, focusedDashboard]
  );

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

  const quickActions = useMemo(() => {
    const items: Array<{
      id: string;
      label: string;
      sub: string;
      icon: typeof Siren;
      iconColor: string;
      onClick: () => void;
    }> = [
      {
        id: 'operasional',
        label: 'Operasional',
        sub: 'Transaksi & SLA',
        icon: ClipboardList,
        iconColor: 'text-[#064E3B] dark:text-emerald-300',
        onClick: () => onNavigateTab('operasional'),
      },
    ];

    if (canAccessIntegrasi) {
      items.push({
        id: 'integrasi',
        label: 'Integrasi',
        sub: 'Rujukan Lintas',
        icon: ArrowLeftRight,
        iconColor: 'text-amber-600 dark:text-amber-400',
        onClick: () => onNavigateTab('integrasi'),
      });
    }
    if (canAccessLaporan) {
      items.push({
        id: 'laporan',
        label: 'Laporan',
        sub: 'PDF, PPTX & XLS',
        icon: FileBarChart2,
        iconColor: 'text-sky-600 dark:text-sky-400',
        onClick: () => onNavigateTab('laporan'),
      });
    }
    items.push({
      id: 'tv',
      label: 'Layar TV',
      sub: 'Display Publik',
      icon: MonitorPlay,
      iconColor: 'text-emerald-600 dark:text-emerald-400',
      onClick: () => onOpenTvDisplay(focusedDashboard?.tvTab || 'ranap'),
    });
    if (canAccessMaster) {
      items.push({
        id: 'master',
        label: 'Master Data',
        sub: 'Tarif & Referensi',
        icon: Database,
        iconColor: 'text-slate-600 dark:text-slate-300',
        onClick: () => onNavigateTab('master'),
      });
    } else if (canInputData) {
      items.push({
        id: 'input',
        label: 'Input Baru',
        sub: 'Catat Layanan',
        icon: Plus,
        iconColor: 'text-[#15803D] dark:text-[#34D399]',
        onClick: () => onQuickInput(false),
      });
    }

    return items;
  }, [
    canAccessIntegrasi,
    canAccessLaporan,
    canAccessMaster,
    canInputData,
    focusedDashboard?.tvTab,
    onNavigateTab,
    onOpenTvDisplay,
    onQuickInput,
  ]);

  const quickGridCols =
    quickActions.length >= 5
      ? 'grid-cols-2 sm:grid-cols-3 lg:grid-cols-5'
      : quickActions.length === 4
      ? 'grid-cols-2 lg:grid-cols-4'
      : quickActions.length === 3
      ? 'grid-cols-1 sm:grid-cols-3'
      : 'grid-cols-2';

  const renderFocusHero = () => {
    if (!focusedDashboard) {
      return (
        <div className="relative rounded-[26px] bg-[#06523E] text-white overflow-hidden shadow-[0_18px_42px_-20px_rgba(6,78,59,0.52)] min-h-[212px] grid grid-cols-1 md:grid-cols-12 items-stretch">
          <div className="md:col-span-7 relative z-10 px-6 sm:px-8 py-7 flex flex-col justify-center">
            <h2 className="text-2xl sm:text-[28px] font-extrabold tracking-tight text-[#ECFDF5] leading-[1.15] text-balance">
              Pantau Mutu Layanan
            </h2>
            <p className="mt-2.5 text-xs sm:text-[13px] text-emerald-100/90 leading-relaxed max-w-md">
              Halo <span className="font-bold text-white">{firstName}</span>, cakupan aktif{' '}
              <span className="font-semibold text-white">{scopeLabel}</span> · Shift{' '}
              <span className="font-mono font-semibold text-[#FDE68A]">{activeShift}</span>. Ringkasan live{' '}
              <span className="font-mono font-semibold text-white">{unitDashboards.length}</span> unit terintegrasi tersedia di bawah.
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
      );
    }

    const FocusIcon = UNIT_ICON_META[focusedDashboard.tabKey].icon;
    return (
      <div className="space-y-4">
        <div className="relative rounded-[26px] bg-[#06523E] text-white overflow-hidden shadow-[0_18px_42px_-20px_rgba(6,78,59,0.52)] px-6 sm:px-8 py-6 grid grid-cols-1 xl:grid-cols-12 gap-6 items-center">
          <div className="xl:col-span-7 relative z-10 space-y-2.5">
            <div className="flex items-center gap-2.5 text-emerald-200/90 text-xs font-semibold">
              <FocusIcon className="w-4 h-4 text-[#6EE7B7]" />
              <span>Dashboard Unit · Shift {activeShift}</span>
              <span className="inline-flex items-center gap-1.5 text-white/90">
                <span className={`w-2 h-2 rounded-full ${STATUS_DOT_CLASS[focusedDashboard.statusTone]}`} />
                {focusedDashboard.statusText}
              </span>
            </div>
            <h2 className="text-2xl sm:text-[28px] font-extrabold tracking-tight text-[#ECFDF5] leading-[1.15]">
              {focusedDashboard.title}
            </h2>
            <p className="text-xs sm:text-[13px] text-emerald-100/90 leading-relaxed max-w-lg">
              {focusedDashboard.subtitle} · {focusedDashboard.primarySub}. Pantau indikator harian unit secara langsung atau buka modul penuh untuk pencatatan &amp; pelaporan.
            </p>
            <div className="pt-2 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => onNavigateTab(focusedDashboard.tabKey)}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#10B981] hover:bg-[#059669] text-[#052E23] hover:text-white text-xs sm:text-[13px] font-bold shadow-[0_10px_22px_-8px_rgba(16,185,129,0.55)] transition-all hover:-translate-y-0.5 cursor-pointer whitespace-nowrap"
              >
                Buka Modul Penuh
                <ArrowUpRight className="w-3.5 h-3.5" />
              </button>
              {focusedDashboard.tvTab && (
                <button
                  type="button"
                  onClick={() => onOpenTvDisplay(focusedDashboard.tvTab)}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full bg-white/12 hover:bg-white/20 text-white text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
                >
                  <MonitorPlay className="w-3.5 h-3.5" />
                  Layar TV Unit
                </button>
              )}
              <button
                type="button"
                onClick={handleRunAnomalyScan}
                disabled={scanningAi}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full bg-white/8 hover:bg-white/16 text-emerald-100 text-xs font-semibold transition-colors disabled:opacity-60 cursor-pointer whitespace-nowrap"
              >
                <Sparkles className="w-3.5 h-3.5" />
                {scanningAi ? 'Memindai...' : 'Analisis AI'}
              </button>
            </div>
          </div>

          <div className="xl:col-span-5 grid grid-cols-2 gap-3">
            <div className="rounded-2xl bg-white/10 border border-white/12 p-4 backdrop-blur-xs">
              <p className="text-[11px] text-emerald-100/80 font-medium truncate">
                {focusedDashboard.primaryLabel}
              </p>
              <p className="mt-1.5 text-2xl sm:text-[26px] font-extrabold font-mono tabular-nums text-white leading-none">
                {focusedDashboard.primaryValue}
              </p>
            </div>
            {focusedDashboard.metrics.map((m) => (
              <div
                key={m.label}
                className="rounded-2xl bg-white/10 border border-white/12 p-4 backdrop-blur-xs"
              >
                <p className="text-[11px] text-emerald-100/80 font-medium truncate">
                  {m.label}
                </p>
                <p className="mt-1.5 text-xl sm:text-2xl font-extrabold font-mono tabular-nums text-[#ECFDF5] leading-none">
                  {m.value}
                </p>
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-8">
      {/* RSUD Emerald Hero Banner or Mode Fokus Unit Dashboard */}
      <div className="space-y-3">
        {renderFocusHero()}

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

      {/* Live Unit Mini-Dashboard Cards Grid (2–3 Columns) */}
      {gridDashboards.length > 0 && (
        <section className="space-y-4">
          <div className="flex items-center gap-4">
            <h3 className="text-[16px] font-bold text-[#0F1E17] dark:text-white whitespace-nowrap">
              {focusedDashboard ? 'Unit Terintegrasi Lainnya' : 'Dashboard Unit Terintegrasi'}
            </h3>
            <div className="flex-1 h-px bg-[#DCE7DF] dark:bg-[#1E3129]" />
            <span className="text-xs font-mono tabular-nums text-[#55695E] dark:text-[#9BB2A5] whitespace-nowrap">
              {unitDashboardsLoading ? 'Menyinkronkan...' : `${gridDashboards.length} modul live`}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
            {gridDashboards.map((card) => {
              const meta = UNIT_ICON_META[card.tabKey];
              const Icon = meta.icon;
              return (
                <button
                  key={card.unitCode}
                  type="button"
                  onClick={() => onNavigateTab(card.tabKey)}
                  className="group text-left rounded-[22px] bg-white dark:bg-[#111D18] border border-[#DCE7DF] dark:border-[#22382E] p-4 sm:p-5 flex flex-col justify-between gap-4 transition-all duration-200 hover:-translate-y-0.5 hover:border-[#15803D] dark:hover:border-[#34D399]/70 hover:shadow-[0_14px_28px_-18px_rgba(6,78,59,0.28)] cursor-pointer focus:outline-none"
                >
                  {/* Card Header */}
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className={`w-10 h-10 rounded-[14px] flex items-center justify-center shrink-0 ${meta.bgClass}`}
                      >
                        <Icon className={`w-5 h-5 ${meta.iconClass}`} />
                      </div>
                      <div className="min-w-0">
                        <h4 className="text-[14px] font-bold text-[#0F1E17] dark:text-white group-hover:text-[#15803D] dark:group-hover:text-[#34D399] transition-colors truncate">
                          {card.title}
                        </h4>
                        <p className="text-[11px] text-[#55695E] dark:text-[#9BB2A5] truncate mt-0.5">
                          {card.subtitle}
                        </p>
                      </div>
                    </div>
                    <span
                      className={`inline-flex items-center gap-1.5 text-[11px] font-semibold shrink-0 mt-0.5 ${STATUS_TEXT_CLASS[card.statusTone]}`}
                    >
                      <span
                        className={`w-1.5 h-1.5 rounded-full ${STATUS_DOT_CLASS[card.statusTone]}`}
                      />
                      {card.statusText}
                    </span>
                  </div>

                  {/* Primary Live KPI */}
                  <div className="flex items-end justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-[11px] font-medium text-[#55695E] dark:text-[#9BB2A5]">
                        {card.primaryLabel}
                      </p>
                      <p className="mt-1 text-[26px] font-extrabold font-mono tabular-nums text-[#0F1E17] dark:text-white leading-none tracking-tight">
                        {card.primaryValue}
                      </p>
                    </div>
                    <p className="text-[11px] text-[#55695E] dark:text-[#9BB2A5] text-right truncate max-w-[140px] pb-0.5">
                      {card.primarySub}
                    </p>
                  </div>

                  {/* 3 Secondary Compact Metrics */}
                  <div className="grid grid-cols-3 gap-2 pt-3 border-t border-[#EBF2ED] dark:border-[#1D3027]">
                    {card.metrics.map((m) => (
                      <div key={m.label} className="min-w-0">
                        <p className="text-[10px] font-medium text-[#6B8275] dark:text-[#86A092] truncate">
                          {m.label}
                        </p>
                        <p
                          className={`mt-0.5 text-[13px] font-bold font-mono tabular-nums truncate ${
                            METRIC_VALUE_CLASS[m.tone || 'default']
                          }`}
                        >
                          {m.value}
                        </p>
                      </div>
                    ))}
                  </div>

                  {/* Footer Link */}
                  <div className="flex items-center justify-between text-[11px] font-semibold text-[#15803D] dark:text-[#34D399] -mt-1">
                    <span>Buka modul</span>
                    <ArrowUpRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* Balanced Single-Row System Quick Actions ("Akses Cepat Sistem") */}
      <section className="space-y-4">
        <div className="flex items-center gap-4">
          <h3 className="text-[16px] font-bold text-[#0F1E17] dark:text-white whitespace-nowrap">
            Akses Cepat Sistem
          </h3>
          <div className="flex-1 h-px bg-[#DCE7DF] dark:bg-[#1E3129]" />
        </div>

        <div className={`grid ${quickGridCols} gap-3`}>
          {quickActions.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={item.onClick}
                className="group flex items-center gap-3 rounded-[18px] bg-white dark:bg-[#111D18] border border-[#E2ECE5] dark:border-[#22382E] px-3.5 py-3 text-left transition-all duration-200 hover:-translate-y-0.5 hover:border-[#15803D] dark:hover:border-[#34D399]/70 cursor-pointer focus:outline-none"
              >
                <div className="w-9 h-9 rounded-xl bg-[#F4F9F6] dark:bg-[#172820] flex items-center justify-center shrink-0">
                  <Icon className={`w-4 h-4 ${item.iconColor}`} />
                </div>
                <div className="min-w-0">
                  <p className="text-[12px] font-bold text-[#0F1E17] dark:text-white group-hover:text-[#15803D] dark:group-hover:text-[#34D399] transition-colors truncate">
                    {item.label}
                  </p>
                  <p className="text-[10px] text-[#55695E] dark:text-[#9BB2A5] truncate">
                    {item.sub}
                  </p>
                </div>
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
