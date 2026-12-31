import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { RsudLoadingScreen } from './RsudLoadingScreen';
import {
  AlertTriangle,
  CalendarClock,
  CheckCircle2,
  ClipboardCheck,
  Download,
  RefreshCw,
  Search,
  ShieldAlert,
  Users,
} from 'lucide-react';
import { UserProfile } from '../shared/types';
import {
  AhrqAnalyticsSummary,
  formatPmkpValue,
  getPdsaDecisionMeta,
  getValidationStatusMeta,
  PMKP_GOVERNANCE,
  PMKP_UNIT_MAP,
  PMKP_UNITS,
  PmkpComputedIndicator,
  PmkpCultureSurveyResponse,
  PmkpIkpReport,
  PmkpValidationStatus,
} from '../shared/pmkp';
import { apiFetch } from '../lib/api';

import { PmkpDetailDrawer } from './PmkpDetailDrawer';
import { PmkpIkpTab } from './PmkpIkpTab';
import { PmkpCultureTab } from './PmkpCultureTab';

interface PmkpSummaryResponse {
  month: string;
  monthLabel: string;
  currentDayOfMonth: number;
  mutuFasyankesDueSoon: boolean;
  governance: typeof PMKP_GOVERNANCE;
  indicators: PmkpComputedIndicator[];
  kpi: {
    totalIndicators: number;
    evaluatedCount: number;
    metCount: number;
    belowTargetCount: number;
    validatedCount: number;
    pendingValidationCount: number;
    pdsaCount: number;
    ikpCount: number;
    ikpHighExtremeCount: number;
    cultureRespondents: number;
    culturePositiveRate: number;
  };
  ikpReports: PmkpIkpReport[];
  cultureResponses: PmkpCultureSurveyResponse[];
  cultureAnalytics: AhrqAnalyticsSummary;
}

import { MODULE_SUB_TABS } from '../shared/moduleNav';
import { EmptySubTabsState, SubTabKeepAlive } from './OpenSubTabsBar';

type PmkpSubTab = 'INM' | 'IMP_RS' | 'IMU' | 'IKP' | 'AHRQ';

interface PmkpViewProps {
  user: UserProfile;
  isDark: boolean;
  refreshTrigger: number;
  onToast: (text: string, type?: 'success' | 'error' | 'info') => void;
  externalActiveSubTab?: string | null;
  externalOpenSubTabs?: string[];
  onExternalSubTabChange?: (tab: string) => void;
}

const TONE_TEXT: Record<'slate' | 'amber' | 'sky' | 'emerald' | 'rose', string> = {
  slate: 'text-[#52655A] dark:text-[#98B2A4]',
  amber: 'text-[#B45309] dark:text-[#FBBF24]',
  sky: 'text-[#0369A1] dark:text-[#38BDF8]',
  emerald: 'text-[#15803D] dark:text-[#4ADE80]',
  rose: 'text-[#B91C1C] dark:text-[#F87171]',
};

const TONE_DOT: Record<'slate' | 'amber' | 'sky' | 'emerald' | 'rose', string> = {
  slate: 'bg-[#94A3B8]',
  amber: 'bg-[#D97706]',
  sky: 'bg-[#0284C7]',
  emerald: 'bg-[#15803D]',
  rose: 'bg-[#DC2626]',
};

export const PmkpView: React.FC<PmkpViewProps> = ({
  user,
  isDark,
  refreshTrigger,
  onToast,
  externalActiveSubTab,
  externalOpenSubTabs,
  onExternalSubTabChange,
}) => {
  const [month, setMonth] = useState<string>('2026-12');
  const [localSubTab, setLocalSubTab] = useState<PmkpSubTab>('INM');
  const isSubTabControlled =
    externalOpenSubTabs !== undefined && onExternalSubTabChange !== undefined;
  const subTab = (
    isSubTabControlled ? (externalActiveSubTab ?? null) : localSubTab
  ) as PmkpSubTab | null;
  const openTabs = isSubTabControlled ? externalOpenSubTabs : [localSubTab];
  const setSubTab = (next: PmkpSubTab) => {
    if (isSubTabControlled) onExternalSubTabChange(next);
    else setLocalSubTab(next);
  };
  const [selectedUnit, setSelectedUnit] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [validationFilter, setValidationFilter] = useState<string>('ALL');
  const [targetFilter, setTargetFilter] = useState<'ALL' | 'MET' | 'BELOW' | 'UNFILLED'>('ALL');
  const [selectedIndicatorId, setSelectedIndicatorId] = useState<string | null>(null);

  const [data, setData] = useState<PmkpSummaryResponse | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const fetchSummary = useCallback(async (targetMonth: string, silent = false) => {
    if (!silent) setLoading(true);
    setError(null);
    try {
      const res = await apiFetch<PmkpSummaryResponse>(
        `/api/pmkp/summary?month=${encodeURIComponent(targetMonth)}`
      );
      setData(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memuat data Mutu PMKP.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchSummary(month, false);
  }, [fetchSummary, month]);

  useEffect(() => {
    if (refreshTrigger > 0) {
      fetchSummary(month, true);
    }
  }, [fetchSummary, month, refreshTrigger]);

  const handleExport = async () => {
    if (!data) return;
    try {
      const { exportPmkpWorkbook } = await import('../lib/pmkpExport');
      const filename = exportPmkpWorkbook({
        month: data.month,
        monthLabel: data.monthLabel,
        indicators: data.indicators,
        ikpReports: data.ikpReports,
        cultureResponses: data.cultureResponses,
        cultureAnalytics: data.cultureAnalytics,
      });
      onToast(`Workbook PMKP berhasil diunduh: ${filename}`, 'success');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Gagal mengekspor Excel PMKP.', 'error');
    }
  };

  const selectedIndicator = useMemo<PmkpComputedIndicator | null>(() => {
    if (!data || !selectedIndicatorId) return null;
    return data.indicators.find((i) => i.def.id === selectedIndicatorId) || null;
  }, [data, selectedIndicatorId]);

  const unitCounts = useMemo(() => {
    const map = new Map<string, number>();
    if (!data) return map;
    for (const item of data.indicators) {
      if (item.def.category === 'IMU') {
        map.set(item.def.unitCode, (map.get(item.def.unitCode) || 0) + 1);
      }
    }
    return map;
  }, [data]);

  const filteredIndicators = useMemo(() => {
    if (!data || (subTab !== 'INM' && subTab !== 'IMP_RS' && subTab !== 'IMU')) return [];
    const q = searchQuery.trim().toLowerCase();
    return data.indicators.filter((item) => {
      if (item.def.category !== subTab) return false;
      if (subTab === 'IMU' && selectedUnit !== 'ALL' && item.def.unitCode !== selectedUnit) return false;
      if (validationFilter !== 'ALL' && item.validationStatus !== validationFilter) return false;
      if (targetFilter === 'MET' && item.meetsTarget !== true) return false;
      if (targetFilter === 'BELOW' && item.meetsTarget !== false) return false;
      if (targetFilter === 'UNFILLED' && (item.achievedValue !== null || item.isZeroConfirmed)) return false;
      if (q) {
        const hay = `${item.def.code} ${item.def.title} ${item.def.shortTitle} ${item.def.unitLabel} ${item.def.subCategory || ''} ${item.def.profile.penanggungJawab}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [data, searchQuery, selectedUnit, subTab, targetFilter, validationFilter]);

  const handleToastBridge = useCallback(
    (type: 'success' | 'error' | 'info', msg: string) => onToast(msg, type),
    [onToast]
  );

  const subTabs: Array<{ key: PmkpSubTab; label: string; count?: number }> = [
    { key: 'INM', label: 'INM Kemenkes', count: 13 },
    { key: 'IMP_RS', label: 'IMP-RS & SKP', count: 10 },
    { key: 'IMU', label: 'IMU (20 Unit)', count: 39 },
    { key: 'IKP', label: 'Laporan IKP (5×5)', count: data?.kpi.ikpCount },
    { key: 'AHRQ', label: 'Survei Budaya AHRQ', count: data?.kpi.cultureRespondents },
  ];

  const isIndicatorTab = subTab === 'INM' || subTab === 'IMP_RS' || subTab === 'IMU';

  if (loading && !data) {
    return (
      <RsudLoadingScreen
        variant="panel"
        message="Menarik data indikator mutu PMKP..."
      />
    );
  }

  return (
    <div className="space-y-5">
      {/* Header Bar */}
      <header className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 pb-4 border-b border-[#DCE5DF] dark:border-[#243B31]">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-x-2 text-[11.5px] font-medium text-[#52655A] dark:text-[#98B2A4]">
            <span>Komite Mutu & Keselamatan Pasien</span>
            <span>·</span>
            <span className="font-mono">No. {PMKP_GOVERNANCE.documentNumber}</span>
          </div>
          <h1 className="mt-1 text-[22px] font-bold tracking-tight text-[#0F1E17] dark:text-white">
            Mutu PMKP RSUD Rengasdengklok
          </h1>
          <p className="mt-0.5 text-[12.5px] text-[#52655A] dark:text-[#98B2A4]">
            62 indikator resmi Pedoman PMKP 2025 (13 INM · 10 IMP-RS · 39 IMU pada 20 unit), pelaporan IKP 5×5, dan survei budaya AHRQ anonim.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <input
            type="month"
            value={month}
            onChange={(e) => {
              if (e.target.value) setMonth(e.target.value);
            }}
            aria-label="Pilih bulan pelaporan"
            className="px-3 py-2 text-[12.5px] font-mono font-semibold rounded-lg border border-[#C9D8CE] dark:border-[#2A4438] bg-white dark:bg-[#0E1813] text-[#0F1E17] dark:text-white"
          />
          <button
            type="button"
            onClick={() => fetchSummary(month, false)}
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-[12.5px] font-semibold border border-[#C9D8CE] dark:border-[#2A4438] bg-white dark:bg-[#0E1813] text-[#0F1E17] dark:text-white hover:bg-[#EDF4EF] dark:hover:bg-[#172820] disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            Muat Ulang
          </button>
          <button
            type="button"
            onClick={handleExport}
            disabled={!data}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-[12.5px] font-semibold bg-[#064E3B] text-white hover:bg-[#04392B] dark:bg-[#15803D] dark:hover:bg-[#166534] disabled:opacity-50"
          >
            <Download className="w-3.5 h-3.5" />
            Ekspor Excel (7 Sheet)
          </button>
        </div>
      </header>

      {/* Mutu Fasyankes Kemenkes Monthly Deadline Reminder (SPO hal. 190) */}
      {data?.mutuFasyankesDueSoon && (
        <div className="rounded-xl border border-[#E7D099] dark:border-[#5C481E] bg-[#FFFBEB] dark:bg-[#231C0F] px-4 py-3 flex items-start gap-3 text-[12.5px]">
          <CalendarClock className="w-4 h-4 text-[#B45309] dark:text-[#FBBF24] mt-0.5 shrink-0" />
          <div className="text-[#78350F] dark:text-[#FDE68A]">
            <strong>Pengingat Pelaporan Mutu Fasyankes Kemenkes (SPO hal. 190):</strong> Input 13 INM tervalidasi wajib dikirim ke aplikasi Mutu Fasyankes sebelum <strong>tanggal {data.governance.kemenkesDeadlineDay}</strong> setiap bulan. Saat ini tanggal {data.currentDayOfMonth}.
          </div>
        </div>
      )}

      {/* Error State */}
      {error && (
        <div className="rounded-xl border border-[#E5B8B8] dark:border-[#5E2828] bg-[#FEF2F2] dark:bg-[#2A1515] px-4 py-3 flex items-center justify-between gap-3 text-[12.5px] text-[#B91C1C] dark:text-[#F87171]">
          <span className="inline-flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            {error}
          </span>
          <button type="button" onClick={() => fetchSummary(month, false)} className="font-semibold underline">
            Coba Lagi
          </button>
        </div>
      )}

      {/* 4 Flat Single-Elevation KPI Cards */}
      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5">
        <div className="rounded-xl border border-[#DCE5DF] dark:border-[#243B31] bg-white dark:bg-[#0E1813] p-4">
          <div className="flex items-center justify-between text-[11.5px] font-semibold text-[#52655A] dark:text-[#98B2A4]">
            <span>Capaian Target Mutu</span>
            <CheckCircle2 className="w-4 h-4 text-[#15803D] dark:text-[#4ADE80]" />
          </div>
          <div className="mt-2 flex items-baseline gap-2 font-mono tabular-nums">
            <span className="text-[26px] font-bold text-[#0F1E17] dark:text-white leading-none">
              {data ? `${data.kpi.metCount}` : '—'}
            </span>
            <span className="text-[12.5px] text-[#52655A] dark:text-[#98B2A4]">
              / {data ? data.kpi.evaluatedCount : 0} terevaluasi
            </span>
          </div>
          <p className="mt-1.5 text-[11.5px] text-[#52655A] dark:text-[#98B2A4]">
            {data ? `${data.kpi.belowTargetCount} di bawah target · ${data.kpi.totalIndicators} total indikator` : 'Memuat ringkasan...'}
          </p>
        </div>

        <div className="rounded-xl border border-[#DCE5DF] dark:border-[#243B31] bg-white dark:bg-[#0E1813] p-4">
          <div className="flex items-center justify-between text-[11.5px] font-semibold text-[#52655A] dark:text-[#98B2A4]">
            <span>Validasi Komite PMKP</span>
            <ClipboardCheck className="w-4 h-4 text-[#0369A1] dark:text-[#38BDF8]" />
          </div>
          <div className="mt-2 flex items-baseline gap-2 font-mono tabular-nums">
            <span className="text-[26px] font-bold text-[#0F1E17] dark:text-white leading-none">
              {data ? `${data.kpi.validatedCount}` : '—'}
            </span>
            <span className="text-[12.5px] text-[#52655A] dark:text-[#98B2A4]">
              / {data ? data.kpi.totalIndicators : 62} sah
            </span>
          </div>
          <p className="mt-1.5 text-[11.5px] text-[#52655A] dark:text-[#98B2A4]">
            {data ? `${data.kpi.pendingValidationCount} menunggu verifikasi · ${data.kpi.pdsaCount} siklus PDSA` : 'Memuat ringkasan...'}
          </p>
        </div>

        <div className="rounded-xl border border-[#DCE5DF] dark:border-[#243B31] bg-white dark:bg-[#0E1813] p-4">
          <div className="flex items-center justify-between text-[11.5px] font-semibold text-[#52655A] dark:text-[#98B2A4]">
            <span>Laporan Insiden (IKP)</span>
            <ShieldAlert className="w-4 h-4 text-[#B91C1C] dark:text-[#F87171]" />
          </div>
          <div className="mt-2 flex items-baseline gap-2 font-mono tabular-nums">
            <span className="text-[26px] font-bold text-[#0F1E17] dark:text-white leading-none">
              {data ? `${data.kpi.ikpCount}` : '—'}
            </span>
            <span className="text-[12.5px] text-[#52655A] dark:text-[#98B2A4]">kasus</span>
          </div>
          <p className="mt-1.5 text-[11.5px] text-[#52655A] dark:text-[#98B2A4]">
            {data
              ? data.kpi.ikpHighExtremeCount > 0
                ? `${data.kpi.ikpHighExtremeCount} risiko Kuning/Merah (SLA RCA 45 hr)`
                : 'Tidak ada insiden risiko tinggi/ekstrem'
              : 'Memuat ringkasan...'}
          </p>
        </div>

        <div className="rounded-xl border border-[#DCE5DF] dark:border-[#243B31] bg-white dark:bg-[#0E1813] p-4">
          <div className="flex items-center justify-between text-[11.5px] font-semibold text-[#52655A] dark:text-[#98B2A4]">
            <span>Budaya Keselamatan AHRQ</span>
            <Users className="w-4 h-4 text-[#064E3B] dark:text-[#34D399]" />
          </div>
          <div className="mt-2 flex items-baseline gap-2 font-mono tabular-nums">
            <span className="text-[26px] font-bold text-[#0F1E17] dark:text-white leading-none">
              {data ? `${data.kpi.culturePositiveRate}%` : '—'}
            </span>
            <span className="text-[12.5px] text-[#52655A] dark:text-[#98B2A4]">positif</span>
          </div>
          <p className="mt-1.5 text-[11.5px] text-[#52655A] dark:text-[#98B2A4]">
            {data ? `${data.kpi.cultureRespondents} responden anonim · ${data.cultureAnalytics.overallCategory.label.split(' ')[1] || ''}` : 'Memuat ringkasan...'}
          </p>
        </div>
      </section>

      {/* Primary Sub-Tabs (hidden when controlled by sidebar + OpenSubTabsBar) */}
      {!isSubTabControlled && (
        <nav className="flex items-center gap-6 overflow-x-auto border-b border-[#DCE5DF] dark:border-[#243B31]">
          {subTabs.map((t) => {
            const active = subTab === t.key;
            return (
              <button
                key={t.key}
                type="button"
                onClick={() => {
                  setSubTab(t.key);
                  if (t.key !== 'IMU') setSelectedUnit('ALL');
                }}
                className={`pb-3 text-[13px] font-semibold whitespace-nowrap border-b-2 transition-colors inline-flex items-center gap-1.5 ${
                  active
                    ? 'border-[#064E3B] dark:border-[#34D399] text-[#064E3B] dark:text-[#34D399]'
                    : 'border-transparent text-[#52655A] dark:text-[#98B2A4] hover:text-[#0F1E17] dark:hover:text-white'
                }`}
              >
                <span>{t.label}</span>
                {t.count !== undefined && (
                  <span className="font-mono text-[11px] opacity-75">({t.count})</span>
                )}
              </button>
            );
          })}
        </nav>
      )}

      {isSubTabControlled && openTabs.length === 0 && (
        <EmptySubTabsState
          moduleName="Mutu PMKP"
          tabs={MODULE_SUB_TABS.pmkp}
          onOpen={(k) => setSubTab(k as PmkpSubTab)}
        />
      )}

      {/* Sub-Tabs 1–3: Indicator Tables (Keep-Alive when any indicator tab open) */}
      {openTabs.some((k) => k === 'INM' || k === 'IMP_RS' || k === 'IMU') && (
        <section className={isIndicatorTab ? 'space-y-4' : 'hidden'} aria-hidden={!isIndicatorTab}>
          {/* Filters Toolbar */}
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2 flex-1 min-w-0">
              <div className="relative flex-1 min-w-[200px] max-w-[340px]">
                <Search className="w-4 h-4 text-[#6B7F73] dark:text-[#7E988B] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Cari kode, indikator, atau PJ..."
                  className="w-full pl-9 pr-3 py-2 text-[12.5px] rounded-lg border border-[#C9D8CE] dark:border-[#2A4438] bg-white dark:bg-[#0E1813] text-[#0F1E17] dark:text-white"
                />
              </div>

              {subTab === 'IMU' && (
                <select
                  value={selectedUnit}
                  onChange={(e) => setSelectedUnit(e.target.value)}
                  aria-label="Filter unit IMU"
                  className="px-3 py-2 text-[12.5px] rounded-lg border border-[#C9D8CE] dark:border-[#2A4438] bg-white dark:bg-[#0E1813] text-[#0F1E17] dark:text-white"
                >
                  <option value="ALL">Semua Unit (20 Unit · 39 Indikator)</option>
                  {PMKP_UNITS.map((u) => (
                    <option key={u.code} value={u.code}>
                      {u.shortName} ({unitCounts.get(u.code) || 0}){u.isPmkpOnly ? ' — Khusus PMKP' : ''}
                    </option>
                  ))}
                </select>
              )}

              <select
                value={validationFilter}
                onChange={(e) => setValidationFilter(e.target.value)}
                aria-label="Filter status validasi"
                className="px-3 py-2 text-[12.5px] rounded-lg border border-[#C9D8CE] dark:border-[#2A4438] bg-white dark:bg-[#0E1813] text-[#0F1E17] dark:text-white"
              >
                <option value="ALL">Semua Validasi</option>
                {(
                  [
                    'BELUM_INPUT',
                    'DRAFT_UNIT',
                    'MENUNGGU_KARU',
                    'MENUNGGU_PMKP',
                    'VALID',
                    'VALID_DENGAN_CATATAN',
                    'TIDAK_VALID',
                  ] as PmkpValidationStatus[]
                ).map((s) => (
                  <option key={s} value={s}>
                    {getValidationStatusMeta(s).shortLabel}
                  </option>
                ))}
              </select>

              <select
                value={targetFilter}
                onChange={(e) => setTargetFilter(e.target.value as 'ALL' | 'MET' | 'BELOW' | 'UNFILLED')}
                aria-label="Filter status target"
                className="px-3 py-2 text-[12.5px] rounded-lg border border-[#C9D8CE] dark:border-[#2A4438] bg-white dark:bg-[#0E1813] text-[#0F1E17] dark:text-white"
              >
                <option value="ALL">Semua Status Target</option>
                <option value="MET">Tercapai</option>
                <option value="BELOW">Di Bawah Target</option>
                <option value="UNFILLED">Belum Diinput</option>
              </select>
            </div>

            <div className="text-[12px] text-[#52655A] dark:text-[#98B2A4] whitespace-nowrap">
              Menampilkan <strong className="font-mono text-[#0F1E17] dark:text-white">{filteredIndicators.length}</strong> indikator · klik baris untuk detail
            </div>
          </div>

          {/* 4 PMKP-Only Unit Notice when on IMU */}
          {subTab === 'IMU' && (
            <p className="text-[11.5px] text-[#52655A] dark:text-[#98B2A4]">
              Unit <strong className="text-[#0F1E17] dark:text-white">Pendaftaran</strong>,{' '}
              <strong className="text-[#0F1E17] dark:text-white">Sanitasi</strong>,{' '}
              <strong className="text-[#0F1E17] dark:text-white">K3RS</strong>, dan{' '}
              <strong className="text-[#0F1E17] dark:text-white">IT / SIMRS</strong> dikelola khusus di dalam Menu Mutu PMKP ini.
            </p>
          )}

          {/* Main Indicator Table */}
          <div className="rounded-xl border border-[#DCE5DF] dark:border-[#243B31] bg-white dark:bg-[#0E1813] overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-[12.5px]">
                <thead>
                  <tr className="text-left text-[11px] uppercase tracking-wide text-[#52655A] dark:text-[#98B2A4] bg-[#F3F8F5] dark:bg-[#12211A] border-b border-[#DCE5DF] dark:border-[#243B31]">
                    <th className="py-2.5 pl-4 pr-3 font-semibold">Kode & Indikator</th>
                    <th className="py-2.5 px-3 font-semibold">Unit</th>
                    <th className="py-2.5 px-3 font-semibold text-right">Target</th>
                    <th className="py-2.5 px-3 font-semibold text-right">Num / Den</th>
                    <th className="py-2.5 px-3 font-semibold text-right">Capaian</th>
                    <th className="py-2.5 px-3 font-semibold">Validasi 3-Tahap</th>
                    <th className="py-2.5 pl-3 pr-4 font-semibold">PDSA</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EEF3F0] dark:divide-[#192A22]">
                  {loading && !data ? (
                    <tr>
                      <td colSpan={7} className="py-10 text-center text-[#52655A] dark:text-[#98B2A4]">
                        Memuat daftar indikator PMKP...
                      </td>
                    </tr>
                  ) : filteredIndicators.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-10 text-center text-[#52655A] dark:text-[#98B2A4]">
                        Tidak ada indikator yang sesuai dengan filter pencarian.
                      </td>
                    </tr>
                  ) : (
                    filteredIndicators.map((item) => {
                      const valMeta = getValidationStatusMeta(item.validationStatus);
                      const pdsaMeta = getPdsaDecisionMeta(item.pdsaDecision);
                      const unitInfo = PMKP_UNIT_MAP.get(item.def.unitCode);
                      return (
                        <tr
                          key={item.def.id}
                          onClick={() => setSelectedIndicatorId(item.def.id)}
                          className="cursor-pointer hover:bg-[#F3F8F5] dark:hover:bg-[#14241D] transition-colors"
                        >
                          <td className="py-3 pl-4 pr-3 min-w-[260px]">
                            <div className="flex items-center gap-x-2 text-[11px] font-medium text-[#52655A] dark:text-[#98B2A4]">
                              <span className="font-mono font-bold text-[#064E3B] dark:text-[#4ADE80]">
                                {item.def.code}
                              </span>
                              {item.def.subCategory && (
                                <>
                                  <span>·</span>
                                  <span>{item.def.subCategory}</span>
                                </>
                              )}
                              <span>·</span>
                              <span>
                                {item.effectiveSource === 'AUTO'
                                  ? 'Auto Transaksi'
                                  : item.effectiveSource === 'MANUAL'
                                    ? 'Manual PMKP'
                                    : item.def.dataMode === 'AUTO_HYBRID'
                                      ? 'Hybrid'
                                      : 'Manual'}
                              </span>
                              {item.def.periodicity === 'SEMESTER' && (
                                <>
                                  <span>·</span>
                                  <span>Semesteran</span>
                                </>
                              )}
                            </div>
                            <div className="mt-0.5 font-semibold text-[#0F1E17] dark:text-white leading-snug">
                              {item.def.shortTitle}
                            </div>
                          </td>
                          <td className="py-3 px-3 whitespace-nowrap text-[#3E5247] dark:text-[#B3C8BC]">
                            <div>{unitInfo?.shortName || item.def.unitLabel}</div>
                            {unitInfo?.isPmkpOnly && (
                              <div className="text-[10.5px] font-medium text-[#B45309] dark:text-[#FBBF24]">
                                Khusus PMKP
                              </div>
                            )}
                          </td>
                          <td className="py-3 px-3 text-right font-mono text-[#0F1E17] dark:text-white whitespace-nowrap tabular-nums">
                            {item.def.targetDisplay}
                          </td>
                          <td className="py-3 px-3 text-right font-mono text-[#52655A] dark:text-[#98B2A4] whitespace-nowrap tabular-nums">
                            {item.def.unitMeasure === 'INDEX'
                              ? 'Indeks'
                              : item.isZeroConfirmed
                                ? '0 / 0'
                                : item.numerator !== null && item.denominator !== null
                                  ? `${item.numerator} / ${item.denominator}`
                                  : '—'}
                          </td>
                          <td className="py-3 px-3 text-right whitespace-nowrap tabular-nums">
                            <span
                              className={`font-mono font-bold ${
                                item.meetsTarget === true
                                  ? 'text-[#15803D] dark:text-[#4ADE80]'
                                  : item.meetsTarget === false
                                    ? 'text-[#B91C1C] dark:text-[#F87171]'
                                    : 'text-[#52655A] dark:text-[#98B2A4]'
                              }`}
                            >
                              {formatPmkpValue(item.achievedValue, item.def.unitMeasure, item.isZeroConfirmed)}
                            </span>
                            {item.meetsTarget === false && (
                              <div className="text-[10.5px] font-medium text-[#B91C1C] dark:text-[#F87171]">
                                Di bawah target
                              </div>
                            )}
                          </td>
                          <td className="py-3 px-3 whitespace-nowrap">
                            <span className={`inline-flex items-center gap-1.5 text-[12px] font-medium ${TONE_TEXT[valMeta.tone]}`}>
                              <span className={`w-1.5 h-1.5 rounded-full ${TONE_DOT[valMeta.tone]}`} />
                              {valMeta.shortLabel}
                            </span>
                          </td>
                          <td className="py-3 pl-3 pr-4 whitespace-nowrap text-[12px] font-medium">
                            <span className={TONE_TEXT[pdsaMeta.tone]}>{pdsaMeta.label}</span>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </section>
      )}

      {/* Sub-Tab 4: Laporan IKP & Risk Grading 5x5 */}
      {data && (
        <SubTabKeepAlive tabKey="IKP" activeKey={subTab} openKeys={openTabs}>
          <PmkpIkpTab
            user={user}
            reports={data.ikpReports}
            onRefresh={() => fetchSummary(month, true)}
            onToast={handleToastBridge}
          />
        </SubTabKeepAlive>
      )}

      {/* Sub-Tab 5: Survei Budaya Keselamatan AHRQ */}
      {data && (
        <SubTabKeepAlive tabKey="AHRQ" activeKey={subTab} openKeys={openTabs}>
          <PmkpCultureTab
            user={user}
            responses={data.cultureResponses}
            analytics={data.cultureAnalytics}
            onRefresh={() => fetchSummary(month, true)}
            onToast={handleToastBridge}
          />
        </SubTabKeepAlive>
      )}

      {/* Governance Footer Line */}
      <footer className="pt-2 text-[11px] text-[#6B7F73] dark:text-[#7E988B] flex flex-wrap items-center justify-between gap-2">
        <span>
          Disahkan Direktur RSUD Rengasdengklok: {PMKP_GOVERNANCE.direktur} · Ketua Komite Mutu: {PMKP_GOVERNANCE.ketuaKomiteMutu}
        </span>
        <span>Berlaku efektif {PMKP_GOVERNANCE.effectiveDate}</span>
      </footer>

      {/* Detail Slide-over Drawer */}
      {selectedIndicator && data && (
        <PmkpDetailDrawer
          item={selectedIndicator}
          month={data.month}
          monthLabel={data.monthLabel}
          user={user}
          isDark={isDark}
          onClose={() => setSelectedIndicatorId(null)}
          onSaved={() => fetchSummary(month, true)}
          onToast={onToast}
        />
      )}
    </div>
  );
};
