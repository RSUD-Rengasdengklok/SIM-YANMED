import { useMemo, useState } from 'react';
import {
  CheckCircle2,
  ClipboardList,
  Database,
  FileBarChart2,
  HelpCircle,
  LayoutDashboard,
  Pencil,
  Plus,
  ScanLine,
  Search,
  ShieldCheck,
  Trash2,
  X,
} from 'lucide-react';
import type {
  MasterDataBundle,
  PeriodFilter,
  QualityTargets,
  ReportLogItem,
  ServiceRecord,
  UserProfile,
} from '../shared/types';
import { computeAnalytics } from '../shared/analytics';
import { formatDmy, normalizeIsoDate } from '../shared/dateUtils';
import {
  canAccessRadiologiSurvey,
  getRadiologiPeriodLabel,
  RAD_MENU_GUIDES,
  RadiologiSubTab,
} from '../shared/radiologi';
import { IndoDateInput } from './IndoDateInput';
import { RadiologiDashboardPanel } from './RadiologiDashboardPanel';
import { RadiologiSurveyPanel } from './RadiologiSurveyPanel';
import {
  RadiologiMasterPanel,
  RadiologiReportPanel,
} from './RadiologiReportMasterPanel';

import { MODULE_SUB_TABS } from '../shared/moduleNav';
import { EmptySubTabsState, SubTabKeepAlive } from './OpenSubTabsBar';

interface RadiologiViewProps {
  user: UserProfile;
  records: ServiceRecord[];
  master: MasterDataBundle;
  targets: QualityTargets;
  reportLogs: ReportLogItem[];
  darkMode: boolean;
  canInput: boolean;
  canEdit: boolean;
  canDelete: boolean;
  canVerify: boolean;
  canGenerateReport: boolean;
  canManageMaster: boolean;
  onInputNew: () => void;
  onEditRecord: (rec: ServiceRecord) => void;
  onVerifyRecord: (rec: ServiceRecord) => void;
  onDeleteRecord: (rec: ServiceRecord) => void;
  onMasterUpdated: (m: MasterDataBundle) => void;
  onTargetsUpdated: (t: QualityTargets) => void;
  onReportLogsUpdated: (logs: ReportLogItem[]) => void;
  onToast: (msg: string, type?: 'success' | 'error' | 'info') => void;
  externalActiveSubTab?: string | null;
  externalOpenSubTabs?: string[];
  onExternalSubTabChange?: (tab: string) => void;
}

type LogSubTab = 'semua' | 'antrean' | 'thorax' | 'reject';

const NOW_YEAR = new Date().getFullYear();
const NOW_MONTH = `${NOW_YEAR}-${String(new Date().getMonth() + 1).padStart(2, '0')}`;

export function RadiologiView({
  user,
  records,
  master,
  targets,
  reportLogs,
  darkMode,
  canInput,
  canEdit,
  canDelete,
  canVerify,
  canGenerateReport,
  canManageMaster,
  onInputNew,
  onEditRecord,
  onVerifyRecord,
  onDeleteRecord,
  onMasterUpdated,
  onTargetsUpdated,
  onReportLogsUpdated,
  onToast,
  externalActiveSubTab,
  externalOpenSubTabs,
  onExternalSubTabChange,
}: RadiologiViewProps) {
  const [localSubTab, setLocalSubTab] = useState<RadiologiSubTab>('dashboard');
  const isSubTabControlled =
    externalOpenSubTabs !== undefined && onExternalSubTabChange !== undefined;
  const subTab = (
    isSubTabControlled ? (externalActiveSubTab ?? null) : localSubTab
  ) as RadiologiSubTab | null;
  const openTabs = isSubTabControlled ? externalOpenSubTabs : [localSubTab];
  const setSubTab = (next: RadiologiSubTab) => {
    if (isSubTabControlled) onExternalSubTabChange(next);
    else setLocalSubTab(next);
  };
  const [logTab, setLogTab] = useState<LogSubTab>('semua');
  const [showGuide, setShowGuide] = useState(false);
  const [search, setSearch] = useState('');

  const [filter, setFilter] = useState<PeriodFilter>({
    periodeTipe: 'Tahunan',
    tahun: NOW_YEAR,
    periodeBulan: NOW_MONTH,
    triwulan: 'Q1',
    startDate: `${NOW_YEAR}-01-01`,
    endDate: `${NOW_YEAR}-12-31`,
  });

  // Always scope strictly to unit RAD using existing shared records
  const radRecords = useMemo(
    () => records.filter((r) => r.unitCode === 'RAD'),
    [records]
  );

  const canSurvey = canAccessRadiologiSurvey(user);

  const analytics = useMemo(
    () => computeAnalytics(radRecords, targets, 'RAD', filter, master.pemeriksaan),
    [radRecords, targets, filter, master.pemeriksaan]
  );

  const periodFilteredRad = useMemo(() => {
    return radRecords.filter((t) => {
      if (filter.periodeTipe === 'Bulanan' && filter.periodeBulan) {
        return t.periodeBulan === filter.periodeBulan;
      }
      if (filter.periodeTipe === 'Triwulan' && filter.tahun && filter.triwulan) {
        return Number(t.tahun) === Number(filter.tahun) && t.periodeTriwulan === filter.triwulan;
      }
      if (filter.periodeTipe === 'Tahunan' && filter.tahun) {
        return Number(t.tahun) === Number(filter.tahun);
      }
      if (filter.periodeTipe === 'Kustom' && filter.startDate && filter.endDate) {
        return t.tanggalMasuk >= filter.startDate && t.tanggalMasuk <= filter.endDate;
      }
      return true;
    });
  }, [radRecords, filter]);

  const queueCount = useMemo(
    () => periodFilteredRad.filter((r) => !r.waktuEkspertise).length,
    [periodFilteredRad]
  );
  const thoraxCount = useMemo(
    () => periodFilteredRad.filter((r) => r.isThorax).length,
    [periodFilteredRad]
  );
  const rejectCount = useMemo(
    () => periodFilteredRad.filter((r) => r.statusFilm === 'Reject' || r.jmlFilmDitolak > 0).length,
    [periodFilteredRad]
  );

  const tableRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return periodFilteredRad
      .filter((r) => {
        if (logTab === 'antrean') return !r.waktuEkspertise;
        if (logTab === 'thorax') return r.isThorax;
        if (logTab === 'reject') return r.statusFilm === 'Reject' || r.jmlFilmDitolak > 0;
        return true;
      })
      .filter(
        (r) =>
          !q ||
          r.noRm.toLowerCase().includes(q) ||
          r.namaPasien.toLowerCase().includes(q) ||
          r.dpjp.toLowerCase().includes(q) ||
          r.jenisPemeriksaan.toLowerCase().includes(q) ||
          r.id.toLowerCase().includes(q)
      )
      .slice()
      .sort((a, b) => (b.tanggalMasuk + b.waktuDaftar).localeCompare(a.tanggalMasuk + a.waktuDaftar));
  }, [periodFilteredRad, logTab, search]);

  const activeGuide = subTab ? RAD_MENU_GUIDES[subTab] : null;
  const periodLabel = getRadiologiPeriodLabel(filter);

  const yearOptions = useMemo(() => {
    const years = new Set<number>([NOW_YEAR, NOW_YEAR - 1, NOW_YEAR + 1]);
    radRecords.forEach((r) => {
      if (r.tahun) years.add(Number(r.tahun));
    });
    return Array.from(years).sort((a, b) => b - a);
  }, [radRecords]);

  const navTabs: Array<{ key: RadiologiSubTab; label: string; icon: typeof LayoutDashboard; show: boolean }> = [
    { key: 'dashboard', label: 'Dashboard', icon: LayoutDashboard, show: true },
    { key: 'transaksi', label: `Data & Log${queueCount > 0 ? ` (${queueCount})` : ''}`, icon: ClipboardList, show: true },
    { key: 'survey_identifikasi', label: 'Survey INM', icon: ShieldCheck, show: canSurvey },
    { key: 'laporan', label: 'Laporan PDF/PPT', icon: FileBarChart2, show: canGenerateReport },
    { key: 'master', label: 'Master Data', icon: Database, show: canManageMaster },
  ];

  const handleOpenQueue = () => {
    setSubTab('transaksi');
    setLogTab('antrean');
  };

  return (
    <div className="space-y-5">
      {/* Header Banner */}
      <div className="rounded-3xl bg-white dark:bg-[#111D18] border border-[#DCE7DF] dark:border-[#1E3129] p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div className="w-11 h-11 rounded-2xl bg-[#E8F5EC] dark:bg-[#163125] text-[#15803D] dark:text-[#34D399] flex items-center justify-center shrink-0">
              <ScanLine className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-extrabold text-[#0F1E17] dark:text-white leading-tight">
                Instalasi Radiologi
              </h2>
              <p className="text-xs text-[#55695E] dark:text-[#9BB2A5] mt-0.5">
                SIM-Radiologi terpadu · {periodLabel} · {periodFilteredRad.length} pemeriksaan tercatat
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setShowGuide((v) => !v)}
              title="Panduan Pengisian"
              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-semibold cursor-pointer whitespace-nowrap transition-colors ${
                showGuide
                  ? 'bg-[#E8F5EC] dark:bg-[#163125] border-[#15803D] text-[#15803D] dark:text-[#34D399]'
                  : 'border-[#DCE7DF] dark:border-[#1E3129] text-[#55695E] dark:text-[#9BB2A5] hover:text-[#0F1E17] dark:hover:text-white'
              }`}
            >
              <HelpCircle className="w-3.5 h-3.5" />
              Panduan
            </button>
            {canInput && (
              <button
                type="button"
                onClick={onInputNew}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#064E3B] hover:bg-[#053D2E] dark:bg-[#15803D] dark:hover:bg-[#166534] text-white text-xs font-bold cursor-pointer whitespace-nowrap transition-colors"
              >
                <Plus className="w-3.5 h-3.5" />
                Input Pemeriksaan
              </button>
            )}
          </div>
        </div>

        {/* Sub-menu Navigation + Period Filter */}
        <div className="pt-3 border-t border-[#EEF3F0] dark:border-[#1D2F27] flex flex-col xl:flex-row xl:items-center justify-between gap-3">
          {!isSubTabControlled ? (
            <div className="flex flex-wrap items-center gap-1 p-1 rounded-xl bg-[#F3F6F4] dark:bg-[#0B1410] border border-[#DCE7DF] dark:border-[#1E3129] self-start">
              {navTabs
                .filter((t) => t.show)
                .map((t) => {
                  const Icon = t.icon;
                  const active = subTab === t.key;
                  return (
                    <button
                      key={t.key}
                      type="button"
                      onClick={() => setSubTab(t.key)}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap transition-colors ${
                        active
                          ? 'bg-white dark:bg-[#182922] text-[#15803D] dark:text-[#34D399] shadow-xs'
                          : 'text-[#55695E] dark:text-[#9BB2A5] hover:text-[#0F1E17] dark:hover:text-white'
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5" />
                      {t.label}
                    </button>
                  );
                })}
            </div>
          ) : (
            <div className="text-xs font-semibold text-[#55695E] dark:text-[#9BB2A5]">
              Filter Periode Radiologi
            </div>
          )}

          {/* Shared Period Filter */}
          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Tipe periode Radiologi"
              value={filter.periodeTipe}
              onChange={(e) =>
                setFilter((prev) => ({
                  ...prev,
                  periodeTipe: e.target.value as PeriodFilter['periodeTipe'],
                }))
              }
              className="px-3 py-1.5 rounded-xl bg-[#F6FAF7] dark:bg-[#0B1410] border border-[#DCE7DF] dark:border-[#1E3129] text-xs font-semibold text-[#0F1E17] dark:text-white focus:outline-none"
            >
              <option value="Bulanan">Bulanan</option>
              <option value="Triwulan">Triwulan</option>
              <option value="Tahunan">Tahunan</option>
              <option value="Kustom">Rentang Kustom</option>
            </select>

            {filter.periodeTipe === 'Bulanan' && (
              <input
                type="month"
                value={filter.periodeBulan}
                onChange={(e) => setFilter((prev) => ({ ...prev, periodeBulan: e.target.value }))}
                className="px-3 py-1.5 rounded-xl bg-[#F6FAF7] dark:bg-[#0B1410] border border-[#DCE7DF] dark:border-[#1E3129] text-xs font-mono text-[#0F1E17] dark:text-white focus:outline-none"
              />
            )}

            {filter.periodeTipe === 'Triwulan' && (
              <>
                <select
                  value={filter.triwulan}
                  onChange={(e) =>
                    setFilter((prev) => ({ ...prev, triwulan: e.target.value as PeriodFilter['triwulan'] }))
                  }
                  className="px-3 py-1.5 rounded-xl bg-[#F6FAF7] dark:bg-[#0B1410] border border-[#DCE7DF] dark:border-[#1E3129] text-xs font-semibold text-[#0F1E17] dark:text-white focus:outline-none"
                >
                  <option value="Q1">Q1 (Jan–Mar)</option>
                  <option value="Q2">Q2 (Apr–Jun)</option>
                  <option value="Q3">Q3 (Jul–Sep)</option>
                  <option value="Q4">Q4 (Okt–Des)</option>
                </select>
                <select
                  value={filter.tahun}
                  onChange={(e) => setFilter((prev) => ({ ...prev, tahun: Number(e.target.value) }))}
                  className="px-3 py-1.5 rounded-xl bg-[#F6FAF7] dark:bg-[#0B1410] border border-[#DCE7DF] dark:border-[#1E3129] text-xs font-mono font-semibold text-[#0F1E17] dark:text-white focus:outline-none"
                >
                  {yearOptions.map((y) => (
                    <option key={y} value={y}>{y}</option>
                  ))}
                </select>
              </>
            )}

            {filter.periodeTipe === 'Tahunan' && (
              <select
                value={filter.tahun}
                onChange={(e) => setFilter((prev) => ({ ...prev, tahun: Number(e.target.value) }))}
                className="px-3 py-1.5 rounded-xl bg-[#F6FAF7] dark:bg-[#0B1410] border border-[#DCE7DF] dark:border-[#1E3129] text-xs font-mono font-semibold text-[#0F1E17] dark:text-white focus:outline-none"
              >
                {yearOptions.map((y) => (
                  <option key={y} value={y}>{y}</option>
                ))}
              </select>
            )}

            {filter.periodeTipe === 'Kustom' && (
              <div className="flex items-center gap-1.5">
                <div className="w-[146px]">
                  <IndoDateInput
                    value={formatDmy(filter.startDate)}
                    onChange={(v) => {
                      const iso = normalizeIsoDate(v);
                      if (iso) setFilter((prev) => ({ ...prev, startDate: iso }));
                    }}
                    className="!py-1.5 !text-xs"
                  />
                </div>
                <span className="text-xs text-[#55695E]">s.d.</span>
                <div className="w-[146px]">
                  <IndoDateInput
                    value={formatDmy(filter.endDate)}
                    onChange={(v) => {
                      const iso = normalizeIsoDate(v);
                      if (iso) setFilter((prev) => ({ ...prev, endDate: iso }));
                    }}
                    className="!py-1.5 !text-xs"
                  />
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Collapsible Panduan Pengisian Banner */}
      {showGuide && activeGuide && (
        <div className="rounded-2xl bg-[#ECFDF5] dark:bg-[#10251C] border border-[#A7F3D0] dark:border-[#1F4A38] p-4 space-y-2">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h3 className="text-xs font-bold text-[#065F46] dark:text-[#34D399]">
                {activeGuide.title}
              </h3>
              <p className="text-xs text-[#0F1E17]/80 dark:text-emerald-100/80 mt-0.5">
                {activeGuide.summary}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="p-1 rounded-lg text-[#065F46] dark:text-[#34D399] hover:bg-white/60 dark:hover:bg-white/10 cursor-pointer"
              aria-label="Tutup panduan"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <ol className="list-decimal pl-5 space-y-1 text-xs text-[#0F1E17] dark:text-emerald-50/90">
            {activeGuide.steps.map((step, i) => (
              <li key={i}>{step}</li>
            ))}
          </ol>
          <p className="text-[11px] font-medium text-[#065F46] dark:text-emerald-300 pt-1">
            Catatan: {activeGuide.tips}
          </p>
        </div>
      )}

      {isSubTabControlled && openTabs.length === 0 && (
        <EmptySubTabsState
          moduleName="Instalasi Radiologi"
          tabs={MODULE_SUB_TABS.radiologi.filter(
            (d) =>
              (d.key !== 'survey_identifikasi' || canSurvey) &&
              (d.key !== 'laporan' || canGenerateReport) &&
              (d.key !== 'master' || canManageMaster)
          )}
          onOpen={(k) => setSubTab(k as RadiologiSubTab)}
        />
      )}

      {/* Sub-Menu Views */}
      <SubTabKeepAlive tabKey="dashboard" activeKey={subTab} openKeys={openTabs}>
        <RadiologiDashboardPanel
          analytics={analytics}
          darkMode={darkMode}
          onOpenQueue={handleOpenQueue}
        />
      </SubTabKeepAlive>

      <SubTabKeepAlive tabKey="transaksi" activeKey={subTab} openKeys={openTabs}>
        <div className="space-y-4">
          {/* Sub-tab & Search bar */}
          <div className="rounded-2xl bg-white dark:bg-[#111D18] border border-[#DCE7DF] dark:border-[#1E3129] p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1 p-1 rounded-xl bg-[#F3F6F4] dark:bg-[#0B1410] border border-[#DCE7DF] dark:border-[#1E3129]">
              {(
                [
                  ['semua', `Log Pemeriksaan (${periodFilteredRad.length})`],
                  ['antrean', `Antrean Ekspertise (${queueCount})`],
                  ['thorax', `Monitoring Mutu Thorax (${thoraxCount})`],
                  ['reject', `Rekap & Reject Film (${rejectCount})`],
                ] as const
              ).map(([k, lbl]) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => setLogTab(k)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap transition-colors ${
                    logTab === k
                      ? 'bg-white dark:bg-[#182922] text-[#15803D] dark:text-[#34D399] shadow-xs'
                      : 'text-[#55695E] dark:text-[#9BB2A5]'
                  }`}
                >
                  {lbl}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-[#F6FAF7] dark:bg-[#0B1410] border border-[#DCE7DF] dark:border-[#1E3129] lg:w-72">
              <Search className="w-3.5 h-3.5 text-[#55695E] shrink-0" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari No. RM, pasien, DPJP, tindakan..."
                className="w-full bg-transparent text-xs text-[#0F1E17] dark:text-white focus:outline-none"
              />
            </div>
          </div>

          {/* Table */}
          <div className="rounded-2xl bg-white dark:bg-[#111D18] border border-[#DCE7DF] dark:border-[#1E3129] overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-[#F6FAF7] dark:bg-[#0D1713] border-b border-[#DCE7DF] dark:border-[#1E3129] text-[10px] font-bold uppercase tracking-wider text-[#55695E] dark:text-[#9BB2A5]">
                    <th className="py-3 px-4">Tanggal / SIF</th>
                    <th className="py-3 px-4">Pasien &amp; Asal</th>
                    <th className="py-3 px-4">Pemeriksaan &amp; DPJP</th>
                    <th className="py-3 px-4">Film</th>
                    <th className="py-3 px-4">Waktu &amp; Mutu</th>
                    <th className="py-3 px-4 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EEF3F0] dark:divide-[#1D2F27]">
                  {tableRows.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-10 text-center text-[#55695E] dark:text-[#9BB2A5]">
                        Tidak ada data pemeriksaan Radiologi pada filter ini.
                      </td>
                    </tr>
                  ) : (
                    tableRows.slice(0, 200).map((rec) => (
                      <tr key={rec.id} className="hover:bg-[#F7FAF8] dark:hover:bg-[#15241D]">
                        <td className="py-3 px-4 align-top whitespace-nowrap">
                          <div className="font-mono font-semibold text-[#0F1E17] dark:text-white">
                            {formatDmy(rec.tanggalMasuk)}
                          </div>
                          <div className="text-[11px] text-[#55695E] dark:text-[#9BB2A5]">
                            {rec.sif} · <span className="font-mono">{rec.id}</span>
                          </div>
                        </td>
                        <td className="py-3 px-4 align-top">
                          <div className="font-semibold text-[#0F1E17] dark:text-white">{rec.namaPasien}</div>
                          <div className="text-[11px] text-[#55695E] dark:text-[#9BB2A5]">
                            <span className="font-mono">{rec.noRm}</span> · {rec.usiaThn}th · {rec.jenisKelamin === 'Laki-laki' ? 'L' : 'P'} · {rec.asalPasien}
                          </div>
                          <div className="text-[11px] text-[#789083]">{rec.jenisJaminan}</div>
                        </td>
                        <td className="py-3 px-4 align-top max-w-xs">
                          <div className="font-medium text-[#0F1E17] dark:text-white">
                            {rec.jenisPemeriksaan}
                            {rec.isThorax && (
                              <span className="ml-1.5 text-[10px] font-bold text-[#1D4ED8] dark:text-blue-400">
                                [Thorax]
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] text-[#55695E] dark:text-[#9BB2A5] mt-0.5">
                            {rec.modalitas} · {rec.dpjp}
                          </div>
                          {rec.prioritas !== 'Normal' && (
                            <div className="text-[11px] font-bold text-amber-600 dark:text-amber-400">
                              Prioritas: {rec.prioritas}
                            </div>
                          )}
                        </td>
                        <td className="py-3 px-4 align-top whitespace-nowrap">
                          <div className={`font-semibold ${rec.statusFilm === 'Reject' ? 'text-[#DC2626] dark:text-red-400' : 'text-[#0F1E17] dark:text-white'}`}>
                            {rec.statusFilm}
                          </div>
                          <div className="text-[11px] font-mono text-[#55695E] dark:text-[#9BB2A5]">
                            Pakai {rec.jmlFilmTerpakai} · Rej {rec.jmlFilmDitolak}
                          </div>
                          {rec.alasanReject && rec.statusFilm === 'Reject' && (
                            <div className="text-[11px] text-[#DC2626] dark:text-red-400">
                              {rec.alasanReject}
                            </div>
                          )}
                        </td>
                        <td className="py-3 px-4 align-top whitespace-nowrap">
                          <div className="font-mono text-[#0F1E17] dark:text-white">
                            {rec.waktuDaftar} → {rec.waktuEkspertise || 'Menunggu'}
                          </div>
                          <div
                            className={`text-[11px] font-bold mt-0.5 ${
                              rec.statusWaktuTunggu === 'Sesuai Standar'
                                ? 'text-[#1D4ED8] dark:text-blue-400'
                                : rec.statusWaktuTunggu === 'Melebihi Standar'
                                  ? 'text-[#DC2626] dark:text-red-400'
                                  : 'text-amber-600 dark:text-amber-400'
                            }`}
                          >
                            {rec.durasiMenit !== null ? `${rec.durasiMenit} mnt · ` : ''}
                            {rec.statusWaktuTunggu}
                          </div>
                        </td>
                        <td className="py-3 px-4 align-top text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5">
                            {!rec.waktuEkspertise && canVerify && (
                              <button
                                type="button"
                                onClick={() => onVerifyRecord(rec)}
                                title="Input Waktu Ekspertise Sp.Rad"
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#E8F5EC] dark:bg-[#163125] text-[#15803D] dark:text-[#34D399] hover:bg-[#15803D] hover:text-white text-[11px] font-bold cursor-pointer transition-colors"
                              >
                                <CheckCircle2 className="w-3.5 h-3.5" />
                                Ekspertise
                              </button>
                            )}
                            {canEdit && (
                              <button
                                type="button"
                                onClick={() => onEditRecord(rec)}
                                title="Edit Pemeriksaan"
                                className="p-1.5 rounded-lg border border-[#DCE7DF] dark:border-[#1E3129] text-[#55695E] hover:text-[#15803D] cursor-pointer"
                              >
                                <Pencil className="w-3.5 h-3.5" />
                              </button>
                            )}
                            {canDelete && (
                              <button
                                type="button"
                                onClick={() => onDeleteRecord(rec)}
                                title="Hapus Pemeriksaan"
                                className="p-1.5 rounded-lg border border-[#DCE7DF] dark:border-[#1E3129] text-[#55695E] hover:text-red-600 cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
            {tableRows.length > 200 && (
              <div className="px-4 py-2.5 border-t border-[#EEF3F0] dark:border-[#1D2F27] text-[11px] text-[#55695E] dark:text-[#9BB2A5]">
                Menampilkan 200 dari {tableRows.length} transaksi. Persempit pencarian atau periode untuk melihat seluruh data.
              </div>
            )}
          </div>
        </div>
      </SubTabKeepAlive>

      {canSurvey && (
        <SubTabKeepAlive tabKey="survey_identifikasi" activeKey={subTab} openKeys={openTabs}>
          <RadiologiSurveyPanel
            user={user}
            master={master}
            recentRadRecords={radRecords.slice(0, 15)}
            onToast={onToast}
          />
        </SubTabKeepAlive>
      )}

      {canGenerateReport && (
        <SubTabKeepAlive tabKey="laporan" activeKey={subTab} openKeys={openTabs}>
          <RadiologiReportPanel
            analytics={analytics}
            filter={filter}
            reportLogs={reportLogs}
            user={user}
            onReportLogsUpdated={onReportLogsUpdated}
            onToast={onToast}
          />
        </SubTabKeepAlive>
      )}

      {canManageMaster && (
        <SubTabKeepAlive tabKey="master" activeKey={subTab} openKeys={openTabs}>
          <RadiologiMasterPanel
            master={master}
            targets={targets}
            onMasterUpdated={onMasterUpdated}
            onTargetsUpdated={onTargetsUpdated}
            onToast={onToast}
          />
        </SubTabKeepAlive>
      )}
    </div>
  );
}
