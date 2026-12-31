import { useCallback, useEffect, useMemo, useState } from 'react';
import { RsudLoadingScreen } from './RsudLoadingScreen';
import {
  Bell,
  ChevronDown,
  ChevronUp,
  Clock,
  Download,
  FileBarChart2,
  FileDown,
  HelpCircle,
  History,
  Layers,
  LayoutDashboard,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Settings,
  ShieldCheck,
  Stethoscope,
  Trash2,
  Tv,
  X,
} from 'lucide-react';
import type {
  RajalBootstrapBundle,
  RajalJamBuka,
  RajalPeriodType,
  RajalPoli,
  RajalRefItem,
  RajalSkpKendalaLog,
  RajalTriwulan,
  RajalVisit,
  UserProfile,
} from '../shared/types';
import {
  canDeleteRajal,
  canEditRajalOperational,
  canManageRajalMaster,
  computeInmSampleTarget,
  computeRajalAnalytics,
  computeRajalReminders,
  computeSlovinSampleTarget,
  filterRajalPolisForUser,
  getMonthsForTriwulan,
  getWibToday,
  RAJAL_MENU_GUIDES,
} from '../shared/rajal';
import { MONTH_NAMES_ID } from '../shared/unitsData';
import { formatDmy } from '../shared/dateUtils';
import { apiFetch } from '../lib/api';

import { RajalDashboardPanel } from './RajalDashboardPanel';
import { RajalCompliancePanel } from './RajalCompliancePanel';
import { RajalMasterPanel, RajalReportPanel } from './RajalReportMasterPanel';
import {
  RajalConfirmDeleteModal,
  RajalIdentifikasiBatchModal,
  RajalIdentifikasiModal,
  RajalJamBukaModal,
  RajalLogModal,
  RajalPoliEditModal,
  RajalVisitModal,
} from './RajalModals';
import { MODULE_SUB_TABS } from '../shared/moduleNav';
import { EmptySubTabsState, SubTabKeepAlive } from './OpenSubTabsBar';

type RajalSubTab =
  | 'dashboard'
  | 'pelayanan'
  | 'riwayat'
  | 'identifikasi'
  | 'kepatuhan'
  | 'laporan'
  | 'master';

const INPUT_CLS =
  'px-3 py-2 rounded-xl bg-white dark:bg-[#111D18] border border-[#DCE5DF] dark:border-[#243B31] text-xs text-[#0F1E17] dark:text-white focus:outline-none focus:border-[#15803D]';

interface DeleteTarget {
  title: string;
  message: string;
  endpoint: string;
}

export function RajalView({
  user,
  refreshTrigger = 0,
  onOpenTvDisplay,
  onToast,
  externalActiveSubTab,
  externalOpenSubTabs,
  onExternalSubTabChange,
}: {
  user: UserProfile;
  refreshTrigger?: number;
  onOpenTvDisplay: () => void;
  onToast: (msg: string, type?: 'success' | 'error' | 'info') => void;
  externalActiveSubTab?: string | null;
  externalOpenSubTabs?: string[];
  onExternalSubTabChange?: (tab: string) => void;
}) {
  const todayStr = getWibToday();
  const [year, setYear] = useState<number>(() => Number(todayStr.slice(0, 4)) || 2026);
  const [month, setMonth] = useState<number>(() => Number(todayStr.slice(5, 7)) || 12);
  const [periodType, setPeriodType] = useState<RajalPeriodType>('BULANAN');
  const [triwulan, setTriwulan] = useState<RajalTriwulan>(() => {
    const m = Number(todayStr.slice(5, 7)) || 12;
    if (m <= 3) return 'Q1';
    if (m <= 6) return 'Q2';
    if (m <= 9) return 'Q3';
    return 'Q4';
  });
  const [selectedPoli, setSelectedPoli] = useState<string>('ALL');
  const [localActiveTab, setLocalActiveTab] = useState<RajalSubTab>('dashboard');
  const isSubTabControlled =
    externalOpenSubTabs !== undefined && onExternalSubTabChange !== undefined;
  const activeTab = (
    isSubTabControlled ? (externalActiveSubTab ?? null) : localActiveTab
  ) as RajalSubTab | null;
  const openTabs = isSubTabControlled ? externalOpenSubTabs : [localActiveTab];
  const setActiveTab = (next: RajalSubTab) => {
    if (isSubTabControlled) onExternalSubTabChange(next);
    else setLocalActiveTab(next);
  };
  const [pelayananTab, setPelayananTab] = useState<'live' | 'kunjungan' | 'jambuka'>('live');
  const [showGuide, setShowGuide] = useState(false);
  const [showReminders, setShowReminders] = useState(false);

  const [bundle, setBundle] = useState<RajalBootstrapBundle | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // Operational states
  const [visitDateFilter, setVisitDateFilter] = useState<string>(todayStr);
  const [historySearch, setHistorySearch] = useState('');
  const [selectedPatientRm, setSelectedPatientRm] = useState<string | null>(null);

  // Modal states
  const [visitModalOpen, setVisitModalOpen] = useState(false);
  const [editVisit, setEditVisit] = useState<RajalVisit | null>(null);
  const [quickPoli, setQuickPoli] = useState<string | undefined>(undefined);
  const [jbModalOpen, setJbModalOpen] = useState(false);
  const [editJb, setEditJb] = useState<RajalJamBuka | null>(null);
  const [idModalOpen, setIdModalOpen] = useState(false);
  const [batchIdModalOpen, setBatchIdModalOpen] = useState(false);
  const [logModalOpen, setLogModalOpen] = useState(false);
  const [editLog, setEditLog] = useState<RajalSkpKendalaLog | null>(null);
  const [editPoli, setEditPoli] = useState<RajalPoli | null>(null);
  const [createPoliOpen, setCreatePoliOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<DeleteTarget | null>(null);

  // Survey INM calculator states
  const [svMetode, setSvMetode] = useState<'PMKP_INM' | 'SLOVIN'>('PMKP_INM');
  const [svManualN, setSvManualN] = useState<string>('');

  const canMaster = canManageRajalMaster(user);
  const canEdit = canEditRajalOperational(user);
  const canDel = canDeleteRajal(user);

  const loadData = useCallback(
    async (silent = false) => {
      if (silent) setRefreshing(true);
      else setLoading(true);
      try {
        const res = await apiFetch<RajalBootstrapBundle>('/api/rajal/bootstrap');
        setBundle(res);
      } catch (err) {
        onToast(err instanceof Error ? err.message : 'Gagal memuat data Rawat Jalan.', 'error');
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [onToast]
  );

  useEffect(() => {
    loadData(false);
  }, [loadData, refreshTrigger]);

  const allowedPolis = useMemo(() => {
    if (!bundle) return [];
    return filterRajalPolisForUser(bundle.polis, user);
  }, [bundle, user]);

  const clinAllowedPolis = useMemo(
    () => allowedPolis.filter((p) => p.isKlinis && p.statusAktif),
    [allowedPolis]
  );

  const analytics = useMemo(() => {
    if (!bundle) return null;
    return computeRajalAnalytics(bundle, year, month, selectedPoli, periodType, triwulan);
  }, [bundle, year, month, selectedPoli, periodType, triwulan]);

  const reminders = useMemo(() => {
    if (!bundle) return [];
    return computeRajalReminders(bundle).filter(
      (r) => r.kodePoli === 'ALL' || allowedPolis.some((p) => p.kodePoli === r.kodePoli)
    );
  }, [bundle, allowedPolis]);

  const periodLabel = useMemo(() => {
    if (periodType === 'TAHUNAN') return `Tahun ${year}`;
    if (periodType === 'TRIWULAN') {
      const qNames: Record<RajalTriwulan, string> = {
        Q1: 'Triwulan I (Jan–Mar)',
        Q2: 'Triwulan II (Apr–Jun)',
        Q3: 'Triwulan III (Jul–Sep)',
        Q4: 'Triwulan IV (Okt–Des)',
      };
      return `${qNames[triwulan]} ${year}`;
    }
    if (month === 0) return `Tahun ${year}`;
    return `${MONTH_NAMES_ID[month - 1]} ${year}`;
  }, [year, month, periodType, triwulan]);

  const filteredVisitsForDate = useMemo(() => {
    if (!bundle) return [];
    return bundle.visits
      .filter((v) => {
        if (visitDateFilter && v.tanggal !== visitDateFilter) return false;
        if (selectedPoli !== 'ALL' && v.kodePoli !== selectedPoli) return false;
        return allowedPolis.some((p) => p.kodePoli === v.kodePoli);
      })
      .sort((a, b) => b.jamDaftar.localeCompare(a.jamDaftar));
  }, [bundle, visitDateFilter, selectedPoli, allowedPolis]);

  const filteredJamBuka = useMemo(() => {
    if (!bundle) return [];
    return bundle.jamBuka
      .filter((j) => {
        if (visitDateFilter && j.tanggal !== visitDateFilter) return false;
        if (selectedPoli !== 'ALL' && j.kodePoli !== selectedPoli) return false;
        return allowedPolis.some((p) => p.kodePoli === j.kodePoli);
      })
      .sort((a, b) => a.kodePoli.localeCompare(b.kodePoli));
  }, [bundle, visitDateFilter, selectedPoli, allowedPolis]);

  const historyVisits = useMemo(() => {
    if (!bundle) return [];
    const q = historySearch.trim().toLowerCase();
    const qMonths = getMonthsForTriwulan(triwulan);
    return bundle.visits
      .filter((v) => {
        const ym = v.tanggal.split('-');
        if (Number(ym[0]) !== year) return false;
        const mNum = Number(ym[1]);
        if (periodType === 'TRIWULAN' && !qMonths.includes(mNum)) return false;
        if (periodType === 'BULANAN' && month > 0 && mNum !== month) return false;
        if (selectedPoli !== 'ALL' && v.kodePoli !== selectedPoli) return false;
        if (!allowedPolis.some((p) => p.kodePoli === v.kodePoli)) return false;
        if (!q) return true;
        return (
          v.noRm.toLowerCase().includes(q) ||
          v.namaPasien.toLowerCase().includes(q) ||
          v.icd10.toLowerCase().includes(q) ||
          v.diagnosa.toLowerCase().includes(q) ||
          v.kodePoli.toLowerCase().includes(q) ||
          (v.dpjp || '').toLowerCase().includes(q) ||
          (v.jenisInsiden || '').toLowerCase().includes(q)
        );
      })
      .sort((a, b) => b.tanggal.localeCompare(a.tanggal) || b.jamDaftar.localeCompare(a.jamDaftar));
  }, [bundle, year, month, periodType, triwulan, selectedPoli, allowedPolis, historySearch]);

  const patientSummary = useMemo(() => {
    if (!bundle || !selectedPatientRm) return null;
    const all = bundle.visits
      .filter((v) => v.noRm === selectedPatientRm)
      .sort((a, b) => b.tanggal.localeCompare(a.tanggal));
    if (all.length === 0) return null;
    const wtrjItems = all.filter((v) => !v.eksklusiWtrj && v.wtrjMenit !== null);
    const avgWtrj =
      wtrjItems.length > 0
        ? (wtrjItems.reduce((s, v) => s + (v.wtrjMenit ?? 0), 0) / wtrjItems.length).toFixed(1)
        : '-';
    return {
      noRm: all[0].noRm,
      namaPasien: all[0].namaPasien,
      jk: all[0].jk,
      umur: all[0].umur,
      jaminan: all[0].jaminan,
      totalKunjungan: all.length,
      avgWtrj,
      lastPoli: all[0].kodePoli,
      lastVisit: all[0].tanggal,
      visits: all,
    };
  }, [bundle, selectedPatientRm]);

  const filteredIdentifikasi = useMemo(() => {
    if (!bundle) return [];
    const qMonths = getMonthsForTriwulan(triwulan);
    return bundle.identifikasi
      .filter((s) => {
        const ym = s.tanggal.split('-');
        if (Number(ym[0]) !== year) return false;
        const mNum = Number(ym[1]);
        if (periodType === 'TRIWULAN' && !qMonths.includes(mNum)) return false;
        if (periodType === 'BULANAN' && month > 0 && mNum !== month) return false;
        if (selectedPoli !== 'ALL' && s.kodePoli !== selectedPoli) return false;
        return allowedPolis.some((p) => p.kodePoli === s.kodePoli);
      })
      .sort((a, b) => b.tanggal.localeCompare(a.tanggal));
  }, [bundle, year, month, periodType, triwulan, selectedPoli, allowedPolis]);

  const periodLogs = useMemo(() => {
    if (!bundle) return [];
    const qMonths = getMonthsForTriwulan(triwulan);
    return bundle.logs
      .filter((l) => {
        const ym = l.tanggal.split('-');
        if (Number(ym[0]) !== year) return false;
        const mNum = Number(ym[1]);
        if (periodType === 'TRIWULAN' && !qMonths.includes(mNum)) return false;
        if (periodType === 'BULANAN' && month > 0 && mNum !== month) return false;
        if (selectedPoli !== 'ALL' && l.kodePoli !== 'ALL' && l.kodePoli !== selectedPoli) return false;
        return true;
      })
      .sort((a, b) => b.tanggal.localeCompare(a.tanggal));
  }, [bundle, year, month, periodType, triwulan, selectedPoli]);

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      await apiFetch(deleteTarget.endpoint, { method: 'DELETE' });
      onToast('Data berhasil dihapus.', 'success');
      setDeleteTarget(null);
      loadData(true);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Gagal menghapus data.', 'error');
    }
  };

  const poliName = (kode: string) => {
    const f = bundle?.polis.find((p) => p.kodePoli === kode);
    return f ? f.namaPoli.replace('Poliklinik ', '') : kode;
  };

  const subTabs: Array<{ key: RajalSubTab; label: string; icon: typeof LayoutDashboard }> = [
    { key: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { key: 'pelayanan', label: 'Pelayanan & Jam Buka', icon: Stethoscope },
    { key: 'riwayat', label: 'Riwayat Pasien', icon: History },
    { key: 'identifikasi', label: 'Survey INM Identifikasi', icon: ShieldCheck },
    { key: 'kepatuhan', label: 'Kepatuhan & 6 SKP', icon: Clock },
    { key: 'laporan', label: 'Laporan PDF / PPTX', icon: FileBarChart2 },
    ...(canMaster ? [{ key: 'master' as RajalSubTab, label: 'Master Data', icon: Settings }] : []),
  ];

  const guide = activeTab ? RAJAL_MENU_GUIDES[activeTab] : null;

  if (loading && !bundle) {
    return (
      <RsudLoadingScreen
        variant="panel"
        message="Menarik data Instalasi Rawat Jalan..."
      />
    );
  }

  if (!bundle || !analytics) {
    return (
      <div className="p-6 rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-sm text-rose-700 dark:text-rose-200">
        Data Rawat Jalan tidak tersedia. Silakan coba muat ulang.
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Header & Global Filter Bar */}
      <div className="rounded-2xl bg-white dark:bg-[#111D18] border border-[#DCE5DF] dark:border-[#243B31] p-4 space-y-3">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-lg font-extrabold text-[#0F1E17] dark:text-white">
              Instalasi Rawat Jalan (10 Unit Layanan)
            </h2>
            <p className="text-xs text-[#55695E] dark:text-[#9BB2A5] mt-0.5">
              WTRJ ≤60 mnt · Jam Buka Poli · Survey Identifikasi INM · Auto-sync ke Menu Mutu PMKP
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 relative">
            {/* Reminder Bell Popover */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setShowReminders((v) => !v)}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[#DCE5DF] dark:border-[#243B31] bg-[#F8FBF9] dark:bg-[#0D1813] text-xs font-semibold text-[#0F1E17] dark:text-white hover:bg-[#EBF2EE] dark:hover:bg-[#1E3129] cursor-pointer"
              >
                <Bell className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
                Pengingat
                <span className="font-mono tabular-nums font-bold text-amber-700 dark:text-amber-300">
                  {reminders.length}
                </span>
              </button>
              {showReminders && (
                <div className="absolute right-0 mt-2 w-80 max-w-[90vw] rounded-2xl bg-white dark:bg-[#111D18] border border-[#DCE5DF] dark:border-[#243B31] shadow-xl z-30 p-3 space-y-2">
                  <div className="flex items-center justify-between border-b border-[#E6EEE9] dark:border-[#1E3129] pb-2">
                    <span className="text-xs font-bold text-[#0F1E17] dark:text-white">
                      Pengingat Harian Poliklinik
                    </span>
                    <button
                      type="button"
                      onClick={() => setShowReminders(false)}
                      aria-label="Tutup pengingat"
                      className="text-[#55695E] hover:text-[#0F1E17] dark:hover:text-white cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  {reminders.length === 0 ? (
                    <p className="text-xs text-[#15803D] dark:text-emerald-400 py-3 text-center">
                      Seluruh poliklinik telah melengkapi jam buka dan sensus harian.
                    </p>
                  ) : (
                    <div className="max-h-64 overflow-y-auto space-y-1.5">
                      {reminders.map((r, i) => (
                        <div
                          key={`${r.kodePoli}-${r.jenis}-${i}`}
                          className="rounded-xl p-2.5 bg-[#F8FBF9] dark:bg-[#0D1813] border border-[#E6EEE9] dark:border-[#1E3129] text-xs"
                        >
                          <div
                            className={`font-bold ${
                              r.severity === 'critical'
                                ? 'text-rose-600 dark:text-rose-400'
                                : r.severity === 'warning'
                                  ? 'text-amber-600 dark:text-amber-400'
                                  : 'text-[#064E3B] dark:text-emerald-300'
                            }`}
                          >
                            {r.namaPoli}
                          </div>
                          <div className="text-[11px] text-[#55695E] dark:text-[#9BB2A5] mt-0.5">
                            {r.pesan}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={onOpenTvDisplay}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#064E3B] hover:bg-[#053b2d] text-white text-xs font-bold cursor-pointer whitespace-nowrap"
            >
              <Tv className="w-3.5 h-3.5" /> Layar TV Rajal
            </button>

            <button
              type="button"
              onClick={() => loadData(true)}
              disabled={refreshing}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[#DCE5DF] dark:border-[#243B31] text-xs font-semibold text-[#0F1E17] dark:text-white hover:bg-[#EBF2EE] dark:hover:bg-[#1E3129] cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
              Segarkan
            </button>
          </div>
        </div>

        {/* Filters */}
        <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[#E6EEE9] dark:border-[#1E3129]">
          <div className="inline-flex rounded-xl bg-[#F3F6F4] dark:bg-[#0D1813] border border-[#DCE5DF] dark:border-[#243B31] p-0.5">
            {(
              [
                ['BULANAN', 'Bulanan'],
                ['TRIWULAN', 'Triwulan'],
                ['TAHUNAN', 'Tahunan'],
              ] as const
            ).map(([k, lbl]) => (
              <button
                key={k}
                type="button"
                onClick={() => setPeriodType(k)}
                className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold transition-colors cursor-pointer ${
                  periodType === k
                    ? 'bg-[#064E3B] dark:bg-[#15803D] text-white'
                    : 'text-[#55695E] dark:text-[#9BB2A5] hover:text-[#0F1E17] dark:hover:text-white'
                }`}
              >
                {lbl}
              </button>
            ))}
          </div>
          <select
            value={year}
            onChange={(e) => setYear(Number(e.target.value))}
            className={INPUT_CLS}
            aria-label="Filter tahun"
          >
            {[2024, 2025, 2026, 2027].map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </select>
          {periodType === 'BULANAN' && (
            <select
              value={month}
              onChange={(e) => setMonth(Number(e.target.value))}
              className={INPUT_CLS}
              aria-label="Filter bulan"
            >
              <option value={0}>Semua Bulan</option>
              {MONTH_NAMES_ID.map((name, i) => (
                <option key={name} value={i + 1}>
                  {name}
                </option>
              ))}
            </select>
          )}
          {periodType === 'TRIWULAN' && (
            <select
              value={triwulan}
              onChange={(e) => setTriwulan(e.target.value as RajalTriwulan)}
              className={INPUT_CLS}
              aria-label="Filter triwulan"
            >
              <option value="Q1">Q1 (Jan–Mar)</option>
              <option value="Q2">Q2 (Apr–Jun)</option>
              <option value="Q3">Q3 (Jul–Sep)</option>
              <option value="Q4">Q4 (Okt–Des)</option>
            </select>
          )}
          <select
            value={selectedPoli}
            onChange={(e) => setSelectedPoli(e.target.value)}
            className={INPUT_CLS}
            aria-label="Filter poliklinik"
          >
            <option value="ALL">Semua Poliklinik</option>
            {allowedPolis.map((p) => (
              <option key={p.kodePoli} value={p.kodePoli}>
                {p.namaPoli.replace('Poliklinik ', '')}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={() => setShowGuide((v) => !v)}
            className="ml-auto inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold text-[#15803D] dark:text-emerald-400 hover:bg-[#ECFDF5] dark:hover:bg-[#0E2B20] cursor-pointer"
          >
            <HelpCircle className="w-3.5 h-3.5" />
            Panduan Pengisian
            {showGuide ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          </button>
        </div>

        {/* Sub-tab Navigation (hidden when controlled by sidebar + OpenSubTabsBar) */}
        {!isSubTabControlled && (
          <div className="flex flex-wrap gap-1.5 pt-1">
            {subTabs.map((t) => {
              const Icon = t.icon;
              return (
                <button
                  key={t.key}
                  type="button"
                  onClick={() => setActiveTab(t.key)}
                  className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                    activeTab === t.key
                      ? 'bg-[#15803D] text-white'
                      : 'bg-[#F3F6F4] dark:bg-[#0D1813] text-[#55695E] dark:text-[#9BB2A5] hover:text-[#0F1E17] dark:hover:text-white'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  {t.label}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Collapsible Panduan Pengisian */}
      {showGuide && guide && (
        <div className="rounded-2xl bg-[#ECFDF5] dark:bg-[#0E2B20] border border-[#BBF7D0] dark:border-[#1E4D3A] p-4 space-y-2">
          <div className="text-xs font-bold text-[#064E3B] dark:text-emerald-200">{guide.title}</div>
          <ol className="list-decimal list-inside space-y-1 text-xs text-[#065F46] dark:text-emerald-100/90">
            {guide.steps.map((step, i) => (
              <li key={i}>{step}</li>
            ))}
          </ol>
          <p className="text-[11px] font-medium text-[#047857] dark:text-emerald-300/90 pt-1 border-t border-[#BBF7D0] dark:border-[#1E4D3A]">
            {guide.note}
          </p>
        </div>
      )}

      {/* Empty state when all sub-tabs closed */}
      {isSubTabControlled && openTabs.length === 0 && (
        <EmptySubTabsState
          moduleName="Instalasi Rawat Jalan"
          tabs={MODULE_SUB_TABS.rajal.filter((d) => d.key !== 'master' || canMaster)}
          onOpen={(k) => setActiveTab(k as RajalSubTab)}
        />
      )}

      {/* Sub-tab Content (Keep-Alive for open tabs) */}
      <SubTabKeepAlive tabKey="dashboard" activeKey={activeTab} openKeys={openTabs}>
        <RajalDashboardPanel analytics={analytics} periodLabel={periodLabel} />
      </SubTabKeepAlive>

      <SubTabKeepAlive tabKey="pelayanan" activeKey={activeTab} openKeys={openTabs}>
        <div className="space-y-4">
          {/* Sub-tabs inside Pelayanan */}
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-white dark:bg-[#111D18] border border-[#DCE5DF] dark:border-[#243B31] p-3">
            <div className="inline-flex flex-wrap gap-1">
              {(
                [
                  ['live', `Live 9 Poliklinik (${clinAllowedPolis.length})`],
                  ['kunjungan', `Daftar Kunjungan (${filteredVisitsForDate.length})`],
                  ['jambuka', `Log Jam Buka Dokter (${filteredJamBuka.length})`],
                ] as const
              ).map(([k, lbl]) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => setPelayananTab(k)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                    pelayananTab === k
                      ? 'bg-[#064E3B] dark:bg-[#15803D] text-white'
                      : 'bg-[#F3F6F4] dark:bg-[#0D1813] text-[#55695E] dark:text-[#9BB2A5] hover:text-[#0F1E17] dark:hover:text-white'
                  }`}
                >
                  {lbl}
                </button>
              ))}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <label className="text-xs font-semibold text-[#55695E] dark:text-[#9BB2A5]">Tanggal:</label>
              <input
                type="date"
                value={visitDateFilter}
                onChange={(e) => setVisitDateFilter(e.target.value)}
                className={INPUT_CLS}
              />
              <button
                type="button"
                onClick={() => setVisitDateFilter(todayStr)}
                className="px-2.5 py-2 rounded-xl border border-[#DCE5DF] dark:border-[#243B31] text-xs font-semibold hover:bg-[#EBF2EE] dark:hover:bg-[#1E3129] cursor-pointer"
              >
                Hari Ini
              </button>
              {canEdit && (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      setEditJb(null);
                      setJbModalOpen(true);
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[#15803D] text-[#15803D] dark:text-emerald-400 text-xs font-bold hover:bg-[#ECFDF5] dark:hover:bg-[#0E2B20] cursor-pointer"
                  >
                    <Clock className="w-3.5 h-3.5" /> Catat Jam Buka
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setEditVisit(null);
                      setVisitModalOpen(true);
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#15803D] hover:bg-[#166534] text-white text-xs font-bold cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" /> Tambah Kunjungan
                  </button>
                </>
              )}
            </div>
          </div>

          {/* Live 9-Poli Board */}
          {pelayananTab === 'live' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {clinAllowedPolis.map((p) => {
                const jb = bundle.jamBuka.find(
                  (j) => j.tanggal === visitDateFilter && j.kodePoli === p.kodePoli
                );
                const sn = bundle.sensus.find(
                  (s) => s.tanggal === visitDateFilter && s.kodePoli === p.kodePoli
                );
                const pv = bundle.visits.filter(
                  (v) => v.tanggal === visitDateFilter && v.kodePoli === p.kodePoli && v.statusKunjungan !== 'Batal'
                );
                const waiting = pv.filter(
                  (v) => v.statusKunjungan === 'Menunggu' || v.statusKunjungan === 'Skrining'
                ).length;
                return (
                  <div
                    key={p.kodePoli}
                    className="rounded-2xl bg-white dark:bg-[#111D18] border border-[#DCE5DF] dark:border-[#243B31] p-3.5 flex flex-col justify-between gap-2"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="text-xs font-bold text-[#0F1E17] dark:text-white">
                          {p.namaPoli.replace('Poliklinik ', '')}
                        </div>
                        <div className="text-[11px] text-[#55695E] dark:text-[#9BB2A5]">
                          {p.lokasi} · Std {p.jamBukaStd} WIB
                        </div>
                      </div>
                      <span
                        className={`text-[10px] font-bold whitespace-nowrap ${
                          sn
                            ? 'text-[#15803D] dark:text-emerald-400'
                            : jb
                              ? 'text-sky-600 dark:text-sky-400'
                              : 'text-amber-600 dark:text-amber-400'
                        }`}
                      >
                        {sn ? 'Tutup Sensus' : jb ? `Buka ${jb.jamAktual}` : 'Belum Input'}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] pt-2 border-t border-[#EBF2EE] dark:border-[#1D2F27] font-mono tabular-nums">
                      <span className="text-[#0F1E17] dark:text-white font-semibold">
                        {pv.length} kunj · {waiting} tunggu
                      </span>
                      {canEdit && (
                        <div className="inline-flex items-center gap-2 font-sans">
                          <button
                            type="button"
                            onClick={() => {
                              setEditVisit(null);
                              setQuickPoli(p.kodePoli);
                              setVisitModalOpen(true);
                            }}
                            className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-md bg-[#ECFDF5] dark:bg-[#0E2B20] text-[#15803D] dark:text-emerald-300 font-bold hover:bg-[#DCFCE7] dark:hover:bg-[#143D2D] cursor-pointer"
                          >
                            <Plus className="w-3 h-3" /> Pasien
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setEditJb(jb ?? null);
                              setQuickPoli(p.kodePoli);
                              setJbModalOpen(true);
                            }}
                            className="font-semibold text-[#55695E] dark:text-[#9BB2A5] hover:text-[#15803D] dark:hover:text-emerald-400 hover:underline cursor-pointer"
                          >
                            {jb ? 'Ubah Jam' : 'Catat Jam'}
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Visits Table */}
          {pelayananTab === 'kunjungan' && (
            <div className="rounded-2xl bg-white dark:bg-[#111D18] border border-[#DCE5DF] dark:border-[#243B31] overflow-hidden">
              <div className="px-4 py-3 border-b border-[#E6EEE9] dark:border-[#1E3129]">
                <h3 className="text-sm font-bold text-[#0F1E17] dark:text-white">
                  Daftar Kunjungan Harian — {formatDmy(visitDateFilter)} ({filteredVisitsForDate.length})
                </h3>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="bg-[#F3F6F4] dark:bg-[#0D1813] text-[#55695E] dark:text-[#9BB2A5] text-left">
                      <th className="px-3 py-2.5 font-semibold">No. RM / Pasien</th>
                      <th className="px-3 py-2.5 font-semibold">Poliklinik &amp; DPJP</th>
                      <th className="px-3 py-2.5 font-semibold">Daftar → Dokter</th>
                      <th className="px-3 py-2.5 font-semibold text-right">WTRJ</th>
                      <th className="px-3 py-2.5 font-semibold">Diagnosa</th>
                      <th className="px-3 py-2.5 font-semibold">Status &amp; IKP</th>
                      {(canEdit || canDel) && <th className="px-3 py-2.5 font-semibold text-right">Aksi</th>}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EBF2EE] dark:divide-[#1D2F27]">
                    {filteredVisitsForDate.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="px-4 py-8 text-center text-[#55695E] dark:text-[#9BB2A5]">
                          Belum ada kunjungan tercatat pada tanggal ini.
                        </td>
                      </tr>
                    ) : (
                      filteredVisitsForDate.map((v) => {
                        const ikp = v.jenisInsiden || 'Tidak Cedera';
                        const hasIkp = ikp !== 'Tidak Cedera';
                        return (
                          <tr key={v.id} className="hover:bg-[#F8FBF9] dark:hover:bg-[#15241E]">
                            <td className="px-3 py-2.5">
                              <div className="font-semibold text-[#0F1E17] dark:text-white">{v.namaPasien}</div>
                              <div className="text-[11px] font-mono text-[#55695E] dark:text-[#9BB2A5]">
                                {v.noRm} · {v.jenisPasien} · {v.jaminan} · Sesi {v.sesiPelayanan || 'Pagi'}
                              </div>
                            </td>
                            <td className="px-3 py-2.5">
                              <div className="font-semibold text-[#0F1E17] dark:text-white">{poliName(v.kodePoli)}</div>
                              <div className="text-[11px] text-[#55695E] dark:text-[#9BB2A5]">{v.dpjp}</div>
                            </td>
                            <td className="px-3 py-2.5 font-mono tabular-nums whitespace-nowrap text-[#0F1E17] dark:text-white">
                              {v.jamDaftar} → {v.jamDokter || '-'}
                            </td>
                            <td className="px-3 py-2.5 text-right font-mono tabular-nums whitespace-nowrap">
                              <div
                                className={`font-bold ${
                                  v.eksklusiWtrj
                                    ? 'text-[#55695E] dark:text-[#9BB2A5]'
                                    : (v.wtrjMenit ?? 999) <= 60
                                      ? 'text-[#15803D] dark:text-emerald-400'
                                      : 'text-rose-600 dark:text-rose-400'
                                }`}
                              >
                                {v.wtrjMenit === null ? '-' : `${v.wtrjMenit} mnt`}
                              </div>
                              <div className="text-[10px] text-[#55695E] dark:text-[#9BB2A5]">{v.statusWtrj}</div>
                            </td>
                            <td className="px-3 py-2.5 max-w-[200px]">
                              <div className="font-mono font-semibold text-[#0F1E17] dark:text-white">{v.icd10 || '-'}</div>
                              <div className="text-[11px] text-[#55695E] dark:text-[#9BB2A5] truncate">{v.diagnosa || '-'}</div>
                            </td>
                            <td className="px-3 py-2.5 whitespace-nowrap">
                              <div className="font-semibold text-[#0F1E17] dark:text-white">{v.statusKunjungan}</div>
                              {hasIkp && (
                                <div
                                  className={`text-[10px] font-bold mt-0.5 ${
                                    ikp === 'Sentinel' || ikp === 'Kejadian Tidak Diharapkan'
                                      ? 'text-rose-600 dark:text-rose-400'
                                      : 'text-amber-600 dark:text-amber-400'
                                  }`}
                                >
                                  IKP: {ikp}
                                </div>
                              )}
                            </td>
                            {(canEdit || canDel) && (
                              <td className="px-3 py-2.5 text-right whitespace-nowrap">
                                <div className="inline-flex items-center gap-1">
                                  {canEdit && (
                                    <button
                                      type="button"
                                      title="Edit Kunjungan"
                                      onClick={() => {
                                        setEditVisit(v);
                                        setVisitModalOpen(true);
                                      }}
                                      className="p-1.5 rounded-lg text-[#55695E] hover:bg-[#EBF2EE] dark:hover:bg-[#1E3129] cursor-pointer"
                                    >
                                      <Pencil className="w-3.5 h-3.5" />
                                    </button>
                                  )}
                                  {canDel && (
                                    <button
                                      type="button"
                                      title="Hapus Kunjungan"
                                      onClick={() =>
                                        setDeleteTarget({
                                          title: 'Hapus Kunjungan?',
                                          message: `Data kunjungan ${v.namaPasien} (${v.noRm}) akan dihapus permanen.`,
                                          endpoint: `/api/rajal/visits/${encodeURIComponent(v.id)}`,
                                        })
                                      }
                                      className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/50 cursor-pointer"
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                    </button>
                                  )}
                                </div>
                              </td>
                            )}
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Jam Buka Table */}
          {pelayananTab === 'jambuka' && (
            <div className="rounded-2xl bg-white dark:bg-[#111D18] border border-[#DCE5DF] dark:border-[#243B31] overflow-hidden">
              <div className="px-4 py-3 border-b border-[#E6EEE9] dark:border-[#1E3129]">
                <h3 className="text-sm font-bold text-[#0F1E17] dark:text-white">
                  Log Jam Buka Poliklinik — {formatDmy(visitDateFilter)} ({filteredJamBuka.length})
                </h3>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="bg-[#F3F6F4] dark:bg-[#0D1813] text-[#55695E] dark:text-[#9BB2A5] text-left">
                      <th className="px-3 py-2 font-semibold">Poliklinik</th>
                      <th className="px-3 py-2 font-semibold">DPJP</th>
                      <th className="px-3 py-2 font-semibold">Std / Aktual</th>
                      <th className="px-3 py-2 font-semibold text-right">Selisih</th>
                      <th className="px-3 py-2 font-semibold">Status</th>
                      <th className="px-3 py-2 font-semibold">Alasan &amp; RTL</th>
                      {(canEdit || canDel) && <th className="px-3 py-2 font-semibold text-right">Aksi</th>}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EBF2EE] dark:divide-[#1D2F27]">
                    {filteredJamBuka.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="px-4 py-6 text-center text-[#55695E] dark:text-[#9BB2A5]">
                          Belum ada catatan jam buka poli pada tanggal ini.
                        </td>
                      </tr>
                    ) : (
                      filteredJamBuka.map((j) => (
                        <tr key={j.id} className="hover:bg-[#F8FBF9] dark:hover:bg-[#15241E]">
                          <td className="px-3 py-2 font-semibold text-[#0F1E17] dark:text-white">{poliName(j.kodePoli)}</td>
                          <td className="px-3 py-2 text-[#55695E] dark:text-[#9BB2A5]">{j.dpjp}</td>
                          <td className="px-3 py-2 font-mono tabular-nums text-[#0F1E17] dark:text-white whitespace-nowrap">
                            {j.jamStandar} / {j.jamAktual || '-'}
                          </td>
                          <td className="px-3 py-2 text-right font-mono tabular-nums text-[#55695E] dark:text-[#9BB2A5]">
                            {j.selisihMenit > 0 ? `+${j.selisihMenit}` : j.selisihMenit} mnt
                          </td>
                          <td
                            className={`px-3 py-2 font-bold whitespace-nowrap ${
                              j.status === 'Tepat Waktu' || j.status === 'Buka Lebih Awal'
                                ? 'text-[#15803D] dark:text-emerald-400'
                                : j.status === 'Terlambat'
                                  ? 'text-rose-600 dark:text-rose-400'
                                  : 'text-[#55695E] dark:text-[#9BB2A5]'
                            }`}
                          >
                            {j.status}
                          </td>
                          <td className="px-3 py-2 text-[11px] text-[#55695E] dark:text-[#9BB2A5]">{j.alasan || '-'}</td>
                          {(canEdit || canDel) && (
                            <td className="px-3 py-2 text-right whitespace-nowrap">
                              <div className="inline-flex items-center gap-1">
                                {canEdit && (
                                  <button
                                    type="button"
                                    title="Edit Jam Buka"
                                    onClick={() => {
                                      setEditJb(j);
                                      setJbModalOpen(true);
                                    }}
                                    className="p-1.5 rounded-lg text-[#55695E] hover:bg-[#EBF2EE] dark:hover:bg-[#1E3129] cursor-pointer"
                                  >
                                    <Pencil className="w-3.5 h-3.5" />
                                  </button>
                                )}
                                {canDel && (
                                  <button
                                    type="button"
                                    title="Hapus Jam Buka"
                                    onClick={() =>
                                      setDeleteTarget({
                                        title: 'Hapus Catatan Jam Buka?',
                                        message: `Catatan jam buka ${poliName(j.kodePoli)} tanggal ${formatDmy(j.tanggal)} akan dihapus.`,
                                        endpoint: `/api/rajal/jam-buka/${encodeURIComponent(j.id)}`,
                                      })
                                    }
                                    className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/50 cursor-pointer"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                )}
                              </div>
                            </td>
                          )}
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      </SubTabKeepAlive>

      <SubTabKeepAlive tabKey="riwayat" activeKey={activeTab} openKeys={openTabs}>
        <div className="space-y-4">
          <div className="rounded-2xl bg-white dark:bg-[#111D18] border border-[#DCE5DF] dark:border-[#243B31] p-4 flex flex-wrap items-center gap-2">
            <div className="relative flex-1 min-w-[220px]">
              <Search className="w-4 h-4 text-[#55695E] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={historySearch}
                onChange={(e) => setHistorySearch(e.target.value)}
                placeholder="Cari No. RM, nama pasien, ICD-10, diagnosa..."
                className="w-full pl-9 pr-3 py-2 rounded-xl bg-[#F3F6F4] dark:bg-[#0B1410] border border-[#DCE5DF] dark:border-[#243B31] text-xs text-[#0F1E17] dark:text-white focus:outline-none focus:border-[#15803D]"
              />
            </div>
            <button
              type="button"
              onClick={async () => {
                const { exportRajalVisitsCsv } = await import('../lib/rajalExports');
                exportRajalVisitsCsv(historyVisits, bundle.polis, periodLabel);
                onToast('Riwayat kunjungan CSV berhasil diunduh.', 'success');
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#064E3B] hover:bg-[#053b2d] text-white text-xs font-bold cursor-pointer whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" /> Ekspor CSV
            </button>
          </div>

          {patientSummary && (
            <div className="rounded-2xl bg-[#ECFDF5] dark:bg-[#0E2B20] border border-[#BBF7D0] dark:border-[#1E4D3A] p-4 flex flex-wrap items-start justify-between gap-3">
              <div>
                <div className="text-[11px] font-bold text-[#047857] dark:text-emerald-300">
                  Ringkasan Pasien Terpilih · No. RM {patientSummary.noRm}
                </div>
                <div className="text-base font-extrabold text-[#064E3B] dark:text-white mt-0.5">
                  {patientSummary.namaPasien} ({patientSummary.jk}, {patientSummary.umur} thn)
                </div>
                <div className="text-xs text-[#065F46] dark:text-emerald-100/90 mt-1">
                  Penjamin: {patientSummary.jaminan} · Total {patientSummary.totalKunjungan} kunjungan · Rata WTRJ{' '}
                  {patientSummary.avgWtrj} mnt · Terakhir {poliName(patientSummary.lastPoli)} ({formatDmy(patientSummary.lastVisit)})
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedPatientRm(null)}
                className="text-xs font-semibold text-[#065F46] dark:text-emerald-200 hover:underline cursor-pointer"
              >
                Tutup Ringkasan
              </button>
            </div>
          )}

          <div className="rounded-2xl bg-white dark:bg-[#111D18] border border-[#DCE5DF] dark:border-[#243B31] overflow-hidden">
            <div className="px-4 py-3 border-b border-[#E6EEE9] dark:border-[#1E3129]">
              <h3 className="text-sm font-bold text-[#0F1E17] dark:text-white">
                Riwayat Kunjungan — {periodLabel} ({historyVisits.length} data)
              </h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="bg-[#F3F6F4] dark:bg-[#0D1813] text-[#55695E] dark:text-[#9BB2A5] text-left">
                    <th className="px-3 py-2.5 font-semibold">Tanggal</th>
                    <th className="px-3 py-2.5 font-semibold">No. RM / Nama Pasien</th>
                    <th className="px-3 py-2.5 font-semibold">Poliklinik</th>
                    <th className="px-3 py-2.5 font-semibold">Jaminan</th>
                    <th className="px-3 py-2.5 font-semibold text-right">WTRJ</th>
                    <th className="px-3 py-2.5 font-semibold">ICD-10 &amp; Diagnosa</th>
                    <th className="px-3 py-2.5 font-semibold">Disposisi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EBF2EE] dark:divide-[#1D2F27]">
                  {historyVisits.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="px-4 py-8 text-center text-[#55695E] dark:text-[#9BB2A5]">
                        Tidak ada riwayat kunjungan sesuai pencarian.
                      </td>
                    </tr>
                  ) : (
                    historyVisits.slice(0, 150).map((v) => (
                      <tr
                        key={v.id}
                        onClick={() => setSelectedPatientRm(v.noRm)}
                        className="hover:bg-[#F8FBF9] dark:hover:bg-[#15241E] cursor-pointer"
                      >
                        <td className="px-3 py-2.5 font-mono tabular-nums whitespace-nowrap text-[#55695E] dark:text-[#9BB2A5]">
                          {formatDmy(v.tanggal)}
                        </td>
                        <td className="px-3 py-2.5">
                          <div className="font-semibold text-[#0F1E17] dark:text-white">{v.namaPasien}</div>
                          <div className="text-[11px] font-mono text-[#15803D] dark:text-emerald-400">{v.noRm}</div>
                        </td>
                        <td className="px-3 py-2.5 whitespace-nowrap text-[#0F1E17] dark:text-white">
                          {poliName(v.kodePoli)}
                        </td>
                        <td className="px-3 py-2.5 whitespace-nowrap text-[#55695E] dark:text-[#9BB2A5]">
                          {v.jaminan}
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono tabular-nums whitespace-nowrap">
                          {v.wtrjMenit === null ? '-' : `${v.wtrjMenit} mnt`}
                        </td>
                        <td className="px-3 py-2.5 max-w-[230px]">
                          <span className="font-mono font-bold text-[#0F1E17] dark:text-white mr-1.5">
                            {v.icd10 || '-'}
                          </span>
                          <span className="text-[#55695E] dark:text-[#9BB2A5]">{v.diagnosa}</span>
                        </td>
                        <td className="px-3 py-2.5 whitespace-nowrap text-[#55695E] dark:text-[#9BB2A5]">
                          <div>{v.disposisi || v.statusKunjungan}</div>
                          {v.jenisInsiden && v.jenisInsiden !== 'Tidak Cedera' && (
                            <div
                              className={`text-[10px] font-bold mt-0.5 ${
                                v.jenisInsiden === 'Sentinel' || v.jenisInsiden === 'Kejadian Tidak Diharapkan'
                                  ? 'text-rose-600 dark:text-rose-400'
                                  : 'text-amber-600 dark:text-amber-400'
                              }`}
                            >
                              IKP: {v.jenisInsiden}
                            </div>
                          )}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </SubTabKeepAlive>

      <SubTabKeepAlive tabKey="identifikasi" activeKey={activeTab} openKeys={openTabs}>
      {(() => {
        const parsedManualN = Number(svManualN);
        const effN =
          svManualN.trim() !== '' && Number.isFinite(parsedManualN) && parsedManualN > 0
            ? Math.round(parsedManualN)
            : analytics.kpi.idPopulasiN;
        const effTarget =
          svMetode === 'PMKP_INM'
            ? computeInmSampleTarget(effN)
            : computeSlovinSampleTarget(effN, 0.05);
        const quotaPct = effTarget > 0 ? Math.min(100, (analytics.kpi.idDen / effTarget) * 100) : 0;
        const idPct = analytics.kpi.idPercent;
        const idStatusText = idPct === null ? 'TDD' : idPct >= 100 ? 'TERCAPAI' : 'EVALUASI';
        const idStatusCls =
          idPct === null
            ? 'text-slate-500 dark:text-slate-400'
            : idPct >= 100
              ? 'text-sky-600 dark:text-sky-400'
              : 'text-rose-600 dark:text-rose-400';
        const gagal = analytics.identifikasiKomponenGagal;
        const metodeLabel =
          svMetode === 'PMKP_INM' ? 'PMKP / INM (<64 / 64 / 20% / 128)' : 'Slovin (e = 5%)';

        return (
          <div className="space-y-4">
            {/* Calculator Toolbar & Export Actions */}
            <div className="rounded-2xl bg-white dark:bg-[#111D18] border border-[#DCE5DF] dark:border-[#243B31] p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2">
                  <label className="text-[11px] font-bold text-[#55695E] dark:text-[#9BB2A5]">
                    Metode Sampel:
                  </label>
                  <div className="inline-flex rounded-xl bg-[#F3F6F4] dark:bg-[#0D1813] border border-[#DCE5DF] dark:border-[#243B31] p-0.5">
                    {(
                      [
                        ['PMKP_INM', 'PMKP/INM'],
                        ['SLOVIN', 'Slovin (5%)'],
                      ] as const
                    ).map(([k, lbl]) => (
                      <button
                        key={k}
                        type="button"
                        onClick={() => setSvMetode(k)}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors cursor-pointer ${
                          svMetode === k
                            ? 'bg-[#064E3B] dark:bg-[#15803D] text-white'
                            : 'text-[#55695E] dark:text-[#9BB2A5] hover:text-[#0F1E17] dark:hover:text-white'
                        }`}
                      >
                        {lbl}
                      </button>
                    ))}
                  </div>
                  <div className="inline-flex items-center gap-1.5">
                    <label className="text-[11px] font-semibold text-[#55695E] dark:text-[#9BB2A5]">
                      Populasi N:
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={svManualN}
                      onChange={(e) => setSvManualN(e.target.value)}
                      placeholder={String(analytics.kpi.idPopulasiN)}
                      aria-label="Override Populasi N"
                      className="w-24 px-2.5 py-1.5 rounded-lg bg-[#F3F6F4] dark:bg-[#0D1813] border border-[#DCE5DF] dark:border-[#243B31] text-xs font-mono tabular-nums text-[#0F1E17] dark:text-white focus:outline-none focus:border-[#15803D]"
                    />
                    {svManualN !== '' && (
                      <button
                        type="button"
                        onClick={() => setSvManualN('')}
                        className="text-[11px] font-semibold text-[#15803D] dark:text-emerald-400 hover:underline cursor-pointer"
                      >
                        Auto
                      </button>
                    )}
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={async () => {
                      const { exportRajalSurveyInmCsv } = await import('../lib/rajalExports');
                      exportRajalSurveyInmCsv(filteredIdentifikasi, bundle.polis, periodLabel);
                      onToast('CSV Survey INM berhasil diunduh.', 'success');
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[#DCE5DF] dark:border-[#243B31] text-xs font-semibold text-[#0F1E17] dark:text-white hover:bg-[#EBF2EE] dark:hover:bg-[#1E3129] cursor-pointer whitespace-nowrap"
                  >
                    <Download className="w-3.5 h-3.5" /> CSV INM
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      const { exportRajalSurveyInmPdf } = await import('../lib/rajalExports');
                      exportRajalSurveyInmPdf(
                        analytics,
                        filteredIdentifikasi,
                        bundle.polis,
                        periodLabel,
                        { metodeLabel, populasiN: effN, targetSampel: effTarget },
                        user.namaLengkap || ''
                      );
                      onToast('Form PMKP PDF INM berhasil diunduh.', 'success');
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#064E3B] hover:bg-[#053b2d] text-white text-xs font-bold cursor-pointer whitespace-nowrap"
                  >
                    <FileDown className="w-3.5 h-3.5" /> Form PMKP PDF
                  </button>
                  {canEdit && (
                    <>
                      <button
                        type="button"
                        onClick={() => setBatchIdModalOpen(true)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[#15803D] text-[#15803D] dark:text-emerald-400 text-xs font-bold hover:bg-[#ECFDF5] dark:hover:bg-[#0E2B20] cursor-pointer whitespace-nowrap"
                      >
                        <Layers className="w-3.5 h-3.5" /> Batch Multi-Momen
                      </button>
                      <button
                        type="button"
                        onClick={() => setIdModalOpen(true)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-[#15803D] hover:bg-[#166534] text-white text-xs font-bold cursor-pointer whitespace-nowrap"
                      >
                        <Plus className="w-3.5 h-3.5" /> Tambah Observasi
                      </button>
                    </>
                  )}
                </div>
              </div>

              {/* Sample Quota Progress */}
              <div className="pt-2 border-t border-[#E6EEE9] dark:border-[#1E3129] space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="font-semibold text-[#0F1E17] dark:text-white">
                    Kuota Sampel ({metodeLabel}) — Populasi N ={' '}
                    <span className="font-mono tabular-nums">{effN}</span>
                  </span>
                  <span className="font-mono tabular-nums font-bold text-[#0F1E17] dark:text-white">
                    {analytics.kpi.idDen} / {effTarget} sampel ({quotaPct.toFixed(0)}%)
                  </span>
                </div>
                <div className="h-2.5 rounded-full bg-[#E6EEE9] dark:bg-[#1E3129] overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all ${
                      analytics.kpi.idDen >= effTarget && effTarget > 0 ? 'bg-[#15803D]' : 'bg-sky-600'
                    }`}
                    style={{ width: `${quotaPct}%` }}
                  />
                </div>
              </div>
            </div>

            {/* Official 5-Row DATA LAPORAN INM Table + Failed Components Analysis */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
              <div className="lg:col-span-7 rounded-2xl bg-white dark:bg-[#111D18] border border-[#DCE5DF] dark:border-[#243B31] overflow-hidden">
                <div className="px-4 py-3 border-b border-[#E6EEE9] dark:border-[#1E3129] flex items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-bold text-[#0F1E17] dark:text-white">
                      DATA LAPORAN INM — Kepatuhan Identifikasi Pasien
                    </h3>
                    <p className="text-[11px] text-[#55695E] dark:text-[#9BB2A5]">
                      Auto-sync ke INM-03 &amp; IMPRS-01 Menu Mutu PMKP · {periodLabel}
                    </p>
                  </div>
                  <span className={`text-xs font-extrabold font-mono whitespace-nowrap ${idStatusCls}`}>
                    {idStatusText}
                  </span>
                </div>
                <table className="w-full text-xs">
                  <tbody className="divide-y divide-[#EBF2EE] dark:divide-[#1D2F27]">
                    <tr>
                      <td className="px-4 py-2.5 font-medium text-[#55695E] dark:text-[#9BB2A5]">
                        1. Numerator (Observasi patuh seluruh 4 kriteria)
                      </td>
                      <td className="px-4 py-2.5 text-right font-mono tabular-nums font-bold text-[#0F1E17] dark:text-white">
                        {analytics.kpi.idNum}
                      </td>
                    </tr>
                    <tr>
                      <td className="px-4 py-2.5 font-medium text-[#55695E] dark:text-[#9BB2A5]">
                        2. Denominator (Total observasi identifikasi pasien)
                      </td>
                      <td className="px-4 py-2.5 text-right font-mono tabular-nums font-bold text-[#0F1E17] dark:text-white">
                        {analytics.kpi.idDen}
                      </td>
                    </tr>
                    <tr>
                      <td className="px-4 py-2.5 font-medium text-[#55695E] dark:text-[#9BB2A5]">
                        3. Capaian Mutu (%)
                      </td>
                      <td className={`px-4 py-2.5 text-right font-mono tabular-nums text-base font-extrabold ${idStatusCls}`}>
                        {idPct === null ? 'TDD' : `${idPct.toFixed(1)}%`}
                      </td>
                    </tr>
                    <tr>
                      <td className="px-4 py-2.5 font-medium text-[#55695E] dark:text-[#9BB2A5]">
                        4. Standar Target Capaian Mutu (%)
                      </td>
                      <td className="px-4 py-2.5 text-right font-mono tabular-nums font-bold text-[#0F1E17] dark:text-white">
                        100%
                      </td>
                    </tr>
                    <tr>
                      <td className="px-4 py-2.5 font-medium text-[#55695E] dark:text-[#9BB2A5]">
                        5. Status Capaian
                      </td>
                      <td className={`px-4 py-2.5 text-right font-extrabold whitespace-nowrap ${idStatusCls}`}>
                        {idStatusText}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>

              <div className="lg:col-span-5 rounded-2xl bg-white dark:bg-[#111D18] border border-[#DCE5DF] dark:border-[#243B31] p-4 flex flex-col justify-between gap-3">
                <div>
                  <h3 className="text-sm font-bold text-[#0F1E17] dark:text-white">
                    Analisis Komponen Tidak Patuh
                  </h3>
                  <p className="text-[11px] text-[#55695E] dark:text-[#9BB2A5] mt-0.5">
                    Rincian kriteria yang paling sering terlewat oleh petugas
                  </p>
                </div>
                <div className="space-y-2.5">
                  {(
                    [
                      ['Tidak Tanya Nama Lengkap', gagal.tanyaNama],
                      ['Tidak Tanya Tanggal Lahir', gagal.tanyaTglLahir],
                      ['Tidak Konfirmasi Verbal', gagal.verbal],
                      ['Tidak Verifikasi Visual (Gelang/RM)', gagal.visual],
                    ] as const
                  ).map(([lbl, cnt]) => {
                    const base = Math.max(1, gagal.totalTidakPatuh);
                    const pct = gagal.totalTidakPatuh > 0 ? Math.min(100, (cnt / base) * 100) : 0;
                    return (
                      <div key={lbl} className="space-y-1">
                        <div className="flex items-center justify-between text-xs gap-2">
                          <span className="font-medium text-[#0F1E17] dark:text-white truncate">{lbl}</span>
                          <span className={`font-mono tabular-nums font-bold shrink-0 ${cnt > 0 ? 'text-rose-600 dark:text-rose-400' : 'text-[#55695E] dark:text-[#9BB2A5]'}`}>
                            {cnt} kasus
                          </span>
                        </div>
                        <div className="h-2 rounded-full bg-[#E6EEE9] dark:bg-[#1E3129] overflow-hidden">
                          <div className="h-full rounded-full bg-rose-500" style={{ width: `${pct}%` }} />
                        </div>
                      </div>
                    );
                  })}
                </div>
                <div className="pt-2 border-t border-[#E6EEE9] dark:border-[#1E3129] flex items-center justify-between text-xs">
                  <span className="font-semibold text-[#55695E] dark:text-[#9BB2A5]">Total Observasi Tidak Patuh</span>
                  <span className={`font-mono tabular-nums font-extrabold ${gagal.totalTidakPatuh > 0 ? 'text-rose-600 dark:text-rose-400' : 'text-[#15803D] dark:text-emerald-400'}`}>
                    {gagal.totalTidakPatuh} obs
                  </span>
                </div>
              </div>
            </div>

            {/* 3-Column Breakdown: Unit / Poliklinik, 6 Momen, Profesi */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
              <div className="rounded-2xl bg-white dark:bg-[#111D18] border border-[#DCE5DF] dark:border-[#243B31] p-4">
                <h3 className="text-sm font-bold text-[#0F1E17] dark:text-white mb-3">
                  Per Unit / Poliklinik
                </h3>
                <div className="space-y-2.5 max-h-72 overflow-y-auto pr-1">
                  {analytics.identifikasiByUnit.length === 0 ? (
                    <p className="text-xs text-[#55695E] dark:text-[#9BB2A5]">Belum ada data observasi.</p>
                  ) : (
                    analytics.identifikasiByUnit.map((row) => (
                      <div key={row.kodePoli} className="space-y-1">
                        <div className="flex items-center justify-between text-xs gap-2">
                          <span className="font-semibold text-[#0F1E17] dark:text-white truncate">{row.namaPoli}</span>
                          <span className="font-mono tabular-nums text-[#55695E] dark:text-[#9BB2A5] shrink-0">
                            {row.patuh}/{row.total} ({row.percent.toFixed(1)}%)
                          </span>
                        </div>
                        <div className="h-2 rounded-full bg-[#E6EEE9] dark:bg-[#1E3129] overflow-hidden">
                          <div
                            className={`h-full rounded-full ${row.percent >= 100 ? 'bg-sky-600' : 'bg-rose-500'}`}
                            style={{ width: `${Math.min(100, row.percent)}%` }}
                          />
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>

              <div className="rounded-2xl bg-white dark:bg-[#111D18] border border-[#DCE5DF] dark:border-[#243B31] p-4">
                <h3 className="text-sm font-bold text-[#0F1E17] dark:text-white mb-3">
                  Per 6 Momen Identifikasi
                </h3>
                <div className="space-y-2.5 max-h-72 overflow-y-auto pr-1">
                  {analytics.identifikasiByMomen.length === 0 ? (
                    <p className="text-xs text-[#55695E] dark:text-[#9BB2A5]">Belum ada data observasi.</p>
                  ) : (
                    analytics.identifikasiByMomen.map((row) => (
                      <div key={row.momen} className="space-y-1">
                        <div className="flex items-center justify-between text-xs gap-2">
                          <span className="font-semibold text-[#0F1E17] dark:text-white truncate">{row.momen}</span>
                          <span className="font-mono tabular-nums text-[#55695E] dark:text-[#9BB2A5] shrink-0">
                            {row.patuh}/{row.total} ({row.percent.toFixed(1)}%)
                          </span>
                        </div>
                        <div className="h-2 rounded-full bg-[#E6EEE9] dark:bg-[#1E3129] overflow-hidden">
                          <div
                            className={`h-full rounded-full ${row.percent >= 100 ? 'bg-[#064E3B]' : 'bg-amber-500'}`}
                            style={{ width: `${Math.min(100, row.percent)}%` }}
                          />
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>

              <div className="rounded-2xl bg-white dark:bg-[#111D18] border border-[#DCE5DF] dark:border-[#243B31] p-4">
                <h3 className="text-sm font-bold text-[#0F1E17] dark:text-white mb-3">
                  Per Profesi Petugas
                </h3>
                <div className="space-y-2.5 max-h-72 overflow-y-auto pr-1">
                  {analytics.identifikasiByProfesi.length === 0 ? (
                    <p className="text-xs text-[#55695E] dark:text-[#9BB2A5]">Belum ada data observasi.</p>
                  ) : (
                    analytics.identifikasiByProfesi.map((row) => (
                      <div key={row.profesi} className="space-y-1">
                        <div className="flex items-center justify-between text-xs gap-2">
                          <span className="font-semibold text-[#0F1E17] dark:text-white truncate">{row.profesi}</span>
                          <span className="font-mono tabular-nums text-[#55695E] dark:text-[#9BB2A5] shrink-0">
                            {row.patuh}/{row.total} ({row.percent.toFixed(1)}%)
                          </span>
                        </div>
                        <div className="h-2 rounded-full bg-[#E6EEE9] dark:bg-[#1E3129] overflow-hidden">
                          <div
                            className={`h-full rounded-full ${row.percent >= 100 ? 'bg-[#15803D]' : 'bg-amber-500'}`}
                            style={{ width: `${Math.min(100, row.percent)}%` }}
                          />
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>

            <div className="rounded-2xl bg-white dark:bg-[#111D18] border border-[#DCE5DF] dark:border-[#243B31] overflow-hidden">
              <div className="px-4 py-3 border-b border-[#E6EEE9] dark:border-[#1E3129]">
                <h3 className="text-sm font-bold text-[#0F1E17] dark:text-white">
                  Log Observasi Identifikasi Pasien — {periodLabel} ({filteredIdentifikasi.length})
                </h3>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="bg-[#F3F6F4] dark:bg-[#0D1813] text-[#55695E] dark:text-[#9BB2A5] text-left">
                      <th className="px-3 py-2.5 font-semibold">Tanggal</th>
                      <th className="px-3 py-2.5 font-semibold">Poli &amp; Profesi</th>
                      <th className="px-3 py-2.5 font-semibold">Momen</th>
                      <th className="px-3 py-2.5 font-semibold text-center">Nama</th>
                      <th className="px-3 py-2.5 font-semibold text-center">Tgl Lahir</th>
                      <th className="px-3 py-2.5 font-semibold text-center">Verbal</th>
                      <th className="px-3 py-2.5 font-semibold text-center">Visual</th>
                      <th className="px-3 py-2.5 font-semibold">Hasil</th>
                      {canDel && <th className="px-3 py-2.5 font-semibold text-right">Hapus</th>}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EBF2EE] dark:divide-[#1D2F27]">
                    {filteredIdentifikasi.length === 0 ? (
                      <tr>
                        <td colSpan={9} className="px-4 py-8 text-center text-[#55695E] dark:text-[#9BB2A5]">
                          Belum ada observasi identifikasi pada periode ini.
                        </td>
                      </tr>
                    ) : (
                      filteredIdentifikasi.map((s) => (
                        <tr key={s.id} className="hover:bg-[#F8FBF9] dark:hover:bg-[#15241E]">
                          <td className="px-3 py-2 font-mono tabular-nums whitespace-nowrap text-[#55695E] dark:text-[#9BB2A5]">
                            {formatDmy(s.tanggal)}
                          </td>
                          <td className="px-3 py-2">
                            <div className="font-semibold text-[#0F1E17] dark:text-white">{poliName(s.kodePoli)}</div>
                            <div className="text-[11px] text-[#55695E] dark:text-[#9BB2A5]">
                              {s.profesi} · {s.namaPetugas || '-'}
                            </div>
                          </td>
                          <td className="px-3 py-2 max-w-[200px] text-[#55695E] dark:text-[#9BB2A5]">{s.momen}</td>
                          <td className="px-3 py-2 text-center font-semibold">{s.tanyaNama}</td>
                          <td className="px-3 py-2 text-center font-semibold">{s.tanyaTglLahir}</td>
                          <td className="px-3 py-2 text-center font-semibold">{s.verbal}</td>
                          <td className="px-3 py-2 text-center font-semibold">{s.visual}</td>
                          <td
                            className={`px-3 py-2 font-bold whitespace-nowrap ${
                              s.patuh ? 'text-[#15803D] dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'
                            }`}
                          >
                            {s.patuh ? 'Patuh' : 'Tidak Patuh'}
                          </td>
                          {canDel && (
                            <td className="px-3 py-2 text-right">
                              <button
                                type="button"
                                aria-label="Hapus observasi"
                                onClick={() =>
                                  setDeleteTarget({
                                    title: 'Hapus Observasi Identifikasi?',
                                    message: `Observasi tanggal ${formatDmy(s.tanggal)} di ${poliName(s.kodePoli)} akan dihapus.`,
                                    endpoint: `/api/rajal/identifikasi/${encodeURIComponent(s.id)}`,
                                  })
                                }
                                className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/50 cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </td>
                          )}
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        );
      })()}
      </SubTabKeepAlive>

      <SubTabKeepAlive tabKey="kepatuhan" activeKey={activeTab} openKeys={openTabs}>
        <RajalCompliancePanel
          analytics={analytics}
          polis={allowedPolis}
          logs={periodLogs}
          visits={bundle.visits}
          jamBuka={bundle.jamBuka}
          sensus={bundle.sensus}
          canEdit={canEdit}
          canDelete={canDel}
          onAddLog={() => {
            setEditLog(null);
            setLogModalOpen(true);
          }}
          onEditLog={(item) => {
            setEditLog(item);
            setLogModalOpen(true);
          }}
          onDeleteLog={(item) =>
            setDeleteTarget({
              title: 'Hapus Log?',
              message: `Log "${item.judul}" akan dihapus permanen.`,
              endpoint: `/api/rajal/logs/${encodeURIComponent(item.id)}`,
            })
          }
          onRefresh={() => loadData(true)}
          onToast={onToast}
        />
      </SubTabKeepAlive>

      <SubTabKeepAlive tabKey="laporan" activeKey={activeTab} openKeys={openTabs}>
        <RajalReportPanel
          analytics={analytics}
          polis={bundle.polis}
          logs={periodLogs}
          periodLabel={periodLabel}
          user={user}
          onRefresh={() => loadData(true)}
          onToast={onToast}
        />
      </SubTabKeepAlive>

      {canMaster && (
        <SubTabKeepAlive tabKey="master" activeKey={activeTab} openKeys={openTabs}>
          <RajalMasterPanel
            polis={bundle.polis}
            references={bundle.references}
            onAddPoli={() => {
              setEditPoli(null);
              setCreatePoliOpen(true);
            }}
            onEditPoli={(p) => {
              setCreatePoliOpen(false);
              setEditPoli(p);
            }}
            onDeletePoli={(p: RajalPoli) =>
              setDeleteTarget({
                title: 'Hapus Unit / Poliklinik?',
                message: `Unit "${p.kodePoli} — ${p.namaPoli}" akan dihapus. Penghapusan ditolak jika unit sudah memiliki riwayat kunjungan.`,
                endpoint: `/api/rajal/master/polis/${encodeURIComponent(p.kodePoli)}`,
              })
            }
            onDeleteRef={(r: RajalRefItem) =>
              setDeleteTarget({
                title: 'Hapus Referensi?',
                message: `Referensi "${r.kode} — ${r.label}" akan dihapus.`,
                endpoint: `/api/rajal/master/references/${encodeURIComponent(r.id)}`,
              })
            }
            onRefresh={() => loadData(true)}
            onToast={onToast}
          />
        </SubTabKeepAlive>
      )}

      {/* Modals */}
      <RajalVisitModal
        open={visitModalOpen}
        editItem={editVisit}
        polis={allowedPolis}
        references={bundle.references}
        defaultPoli={quickPoli || (selectedPoli === 'ALL' ? undefined : selectedPoli)}
        onClose={() => {
          setVisitModalOpen(false);
          setEditVisit(null);
          setQuickPoli(undefined);
        }}
        onSaved={() => {
          setVisitModalOpen(false);
          setEditVisit(null);
          setQuickPoli(undefined);
          loadData(true);
        }}
        onToast={onToast}
      />

      <RajalJamBukaModal
        open={jbModalOpen}
        polis={allowedPolis}
        defaultPoli={quickPoli || (selectedPoli === 'ALL' ? undefined : selectedPoli)}
        editItem={editJb}
        onClose={() => {
          setJbModalOpen(false);
          setEditJb(null);
          setQuickPoli(undefined);
        }}
        onSaved={() => {
          setJbModalOpen(false);
          setEditJb(null);
          setQuickPoli(undefined);
          loadData(true);
        }}
        onToast={onToast}
      />

      <RajalIdentifikasiModal
        open={idModalOpen}
        polis={allowedPolis}
        references={bundle.references}
        defaultPoli={selectedPoli === 'ALL' ? undefined : selectedPoli}
        onClose={() => setIdModalOpen(false)}
        onSaved={() => {
          setIdModalOpen(false);
          loadData(true);
        }}
        onToast={onToast}
      />

      <RajalIdentifikasiBatchModal
        open={batchIdModalOpen}
        polis={allowedPolis}
        references={bundle.references}
        defaultPoli={selectedPoli === 'ALL' ? undefined : selectedPoli}
        onClose={() => setBatchIdModalOpen(false)}
        onSaved={() => {
          setBatchIdModalOpen(false);
          loadData(true);
        }}
        onToast={onToast}
      />

      <RajalLogModal
        open={logModalOpen}
        editItem={editLog}
        polis={allowedPolis}
        onClose={() => {
          setLogModalOpen(false);
          setEditLog(null);
        }}
        onSaved={() => {
          setLogModalOpen(false);
          setEditLog(null);
          loadData(true);
        }}
        onToast={onToast}
      />

      <RajalPoliEditModal
        poli={editPoli}
        createMode={createPoliOpen}
        onClose={() => {
          setEditPoli(null);
          setCreatePoliOpen(false);
        }}
        onSaved={() => {
          setEditPoli(null);
          setCreatePoliOpen(false);
          loadData(true);
        }}
        onToast={onToast}
      />

      {deleteTarget && (
        <RajalConfirmDeleteModal
          title={deleteTarget.title}
          message={deleteTarget.message}
          onCancel={() => setDeleteTarget(null)}
          onConfirm={handleConfirmDelete}
        />
      )}
    </div>
  );
}
