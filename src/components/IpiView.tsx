import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowRightLeft,
  Baby,
  BarChart3,
  BedDouble,
  BookOpen,
  CalendarCheck2,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Database,
  FileBarChart2,
  HeartPulse,
  LogOut,
  MonitorPlay,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Sparkles,
  Table2,
  Trash2,
  Users,
  Wind,
  Wrench,
} from 'lucide-react';
import type {
  IpiBed,
  IpiBootstrapBundle,
  IpiEpisode,
  IpiPeriodType,
  IpiScopeCode,
  IpiUnitCode,
  MasterDataBundle,
  UserProfile,
} from '../shared/types';
import {
  calcIpiDaysBetween,
  canManageIpiMaster,
  computeIpiAnalytics,
  computeIpiLifeSupport,
  IPI_MENU_GUIDES,
  IPI_UNIT_LABELS,
  IPI_UNIT_SHORT_LABELS,
} from '../shared/ipi';
import { formatDmy } from '../shared/dateUtils';
import { apiFetch } from '../lib/api';
import {
  IpiAdmissionModal,
  IpiDischargeModal,
  IpiEditEpisodeModal,
  IpiMutasiModal,
} from './IpiModals';
import { IpiAnalyticsPanel } from './IpiAnalyticsPanel';
import { IpiSensusSkpPanel } from './IpiSensusSkpPanel';
import { IpiReportMasterPanel } from './IpiReportMasterPanel';

import { MODULE_SUB_TABS } from '../shared/moduleNav';
import { EmptySubTabsState, SubTabKeepAlive } from './OpenSubTabsBar';

type IpiSubTab = 'board' | 'patients' | 'dashboard' | 'rekap' | 'sensus' | 'sdm' | 'laporan' | 'master';

interface IpiViewProps {
  user: UserProfile;
  master: MasterDataBundle;
  refreshTrigger: number;
  onOpenTvDisplay: () => void;
  onToast: (msg: string, type?: 'success' | 'error' | 'info') => void;
  externalActiveSubTab?: string | null;
  externalOpenSubTabs?: string[];
  onExternalSubTabChange?: (tab: string) => void;
}

export function IpiView({
  user,
  master,
  refreshTrigger,
  onOpenTvDisplay,
  onToast,
  externalActiveSubTab,
  externalOpenSubTabs,
  onExternalSubTabChange,
}: IpiViewProps) {
  const [bundle, setBundle] = useState<IpiBootstrapBundle | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [localSubTab, setLocalSubTab] = useState<IpiSubTab>('board');
  const isSubTabControlled =
    externalOpenSubTabs !== undefined && onExternalSubTabChange !== undefined;
  const activeSubTab = (
    isSubTabControlled ? (externalActiveSubTab ?? null) : localSubTab
  ) as IpiSubTab | null;
  const openTabs = isSubTabControlled ? externalOpenSubTabs : [localSubTab];
  const setActiveSubTab = (next: IpiSubTab) => {
    if (isSubTabControlled) onExternalSubTabChange(next);
    else setLocalSubTab(next);
  };
  const [guideOpen, setGuideOpen] = useState(false);

  // Board & Patients filters
  const [boardUnitFilter, setBoardUnitFilter] = useState<'ALL' | IpiUnitCode>('ALL');
  const [patientScope, setPatientScope] = useState<'ACTIVE' | 'HIGHRISK' | 'HISTORY'>('ACTIVE');
  const [patientUnitFilter, setPatientUnitFilter] = useState<'ALL' | IpiUnitCode>('ALL');
  const [patientSearch, setPatientSearch] = useState('');

  // Analytics & Report shared filters
  const now = new Date();
  const [cakupan, setCakupan] = useState<IpiScopeCode>('ALL');
  const [tipePeriode, setTipePeriode] = useState<IpiPeriodType>('BULANAN');
  const [tahun, setTahun] = useState(now.getFullYear());
  const [bulan, setBulan] = useState(String(now.getMonth() + 1).padStart(2, '0'));
  const [triwulan, setTriwulan] = useState<'Q1' | 'Q2' | 'Q3' | 'Q4'>(
    now.getMonth() < 3 ? 'Q1' : now.getMonth() < 6 ? 'Q2' : now.getMonth() < 9 ? 'Q3' : 'Q4'
  );

  // Modals
  const [admissionOpen, setAdmissionOpen] = useState(false);
  const [preselectedBedId, setPreselectedBedId] = useState<string | undefined>(undefined);
  const [editingEpisode, setEditingEpisode] = useState<IpiEpisode | null>(null);
  const [mutatingEpisode, setMutatingEpisode] = useState<IpiEpisode | null>(null);
  const [dischargingEpisode, setDischargingEpisode] = useState<IpiEpisode | null>(null);
  const [deleteEpisodeTarget, setDeleteEpisodeTarget] = useState<IpiEpisode | null>(null);
  const [busyBedId, setBusyBedId] = useState('');

  const canManageMaster = canManageIpiMaster(user);

  const loadBootstrap = useCallback(async (silent = false, forceLocal = false) => {
    if (!silent) setLoading(true);
    try {
      const endpoint = forceLocal ? '/api/ipi/bootstrap?mode=local' : '/api/ipi/bootstrap';
      const data = await apiFetch<IpiBootstrapBundle>(endpoint);
      setBundle(data);
      setError('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memuat modul Intensif & Perinatologi.');
    } finally {
      if (!silent) setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadBootstrap(false);
  }, [loadBootstrap]);

  useEffect(() => {
    if (refreshTrigger > 0) {
      loadBootstrap(true);
    }
  }, [refreshTrigger, loadBootstrap]);

  const handleUpdated = useCallback(
    (nextBundle: IpiBootstrapBundle, msg: string) => {
      setBundle(nextBundle);
      onToast(msg, 'success');
    },
    [onToast]
  );

  const lifeSupport = useMemo(() => {
    if (!bundle) return null;
    return computeIpiLifeSupport(bundle.beds, bundle.episodes, bundle.references);
  }, [bundle]);

  const analytics = useMemo(() => {
    if (!bundle) return null;
    return computeIpiAnalytics({
      beds: bundle.beds,
      episodes: bundle.episodes,
      census: bundle.census,
      skpLogs: bundle.skpLogs,
      logs: bundle.logs,
      cakupan,
      tipePeriode,
      tahun,
      bulan,
      triwulan,
    });
  }, [bundle, cakupan, tipePeriode, tahun, bulan, triwulan]);

  const activeEpisodeByBed = useMemo(() => {
    const map: Record<string, IpiEpisode> = {};
    if (!bundle) return map;
    bundle.episodes.forEach((ep) => {
      if (ep.statusRawat === 'DIRAWAT') {
        map[ep.idBed] = ep;
      }
    });
    return map;
  }, [bundle]);

  const handleBedStatus = async (bed: IpiBed, nextStatus: 'READY' | 'CLEANING' | 'MAINTENANCE') => {
    setBusyBedId(bed.idBed);
    try {
      const res = await apiFetch<IpiBootstrapBundle & { message?: string }>(
        `/api/ipi/beds/${encodeURIComponent(bed.idBed)}/status`,
        {
          method: 'PATCH',
          body: JSON.stringify({ statusBed: nextStatus }),
        }
      );
      handleUpdated(res, res.message || `Status bed ${bed.noBed} diubah menjadi ${nextStatus}.`);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Gagal mengubah status bed.', 'error');
    } finally {
      setBusyBedId('');
    }
  };

  const handleDeleteEpisode = async () => {
    if (!deleteEpisodeTarget) return;
    try {
      const res = await apiFetch<IpiBootstrapBundle & { message?: string }>(
        `/api/ipi/episodes/${encodeURIComponent(deleteEpisodeTarget.idEpisode)}`,
        { method: 'DELETE' }
      );
      setDeleteEpisodeTarget(null);
      handleUpdated(res, res.message || 'Episode berhasil dihapus.');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Gagal menghapus episode.', 'error');
    }
  };

  const isHighRiskActive = (ep: IpiEpisode) =>
    ep.statusRawat === 'DIRAWAT' &&
    (ep.alatBantuNapas === 'Ventilator Mekanik' ||
      ep.risikoJatuh === 'Tinggi' ||
      ep.statusInfeksius === 'Infeksius' ||
      ep.isReadmissionIcu72j ||
      ep.isReadmissionPicu48j);

  const filteredPatients = useMemo(() => {
    if (!bundle) return [];
    const q = patientSearch.trim().toLowerCase();
    return bundle.episodes
      .filter((ep) => {
        if (patientScope === 'ACTIVE') return ep.statusRawat === 'DIRAWAT';
        if (patientScope === 'HIGHRISK') return isHighRiskActive(ep);
        return ep.statusRawat !== 'DIRAWAT';
      })
      .filter((ep) => patientUnitFilter === 'ALL' || ep.kodeUnit === patientUnitFilter)
      .filter(
        (ep) =>
          !q ||
          ep.namaPasien.toLowerCase().includes(q) ||
          ep.noRm.toLowerCase().includes(q) ||
          ep.diagnosisMasuk.toLowerCase().includes(q) ||
          ep.noBed.toLowerCase().includes(q) ||
          ep.dpjpUtama.toLowerCase().includes(q)
      )
      .sort((a, b) => `${b.tglMasuk} ${b.jamMasuk}`.localeCompare(`${a.tglMasuk} ${a.jamMasuk}`));
  }, [bundle, patientScope, patientUnitFilter, patientSearch]);

  if (loading && !bundle) {
    return (
      <div className="bg-white dark:bg-[#111D18] border border-[#DCE7DF] dark:border-[#243B31] rounded-3xl p-12 text-center text-sm text-[#55695E] dark:text-[#9BB2A5]">
        Memuat modul Intensif &amp; Perinatologi (ICU, PICU, NICU, Perinatologi)...
      </div>
    );
  }

  if (error || !bundle || !lifeSupport || !analytics) {
    return (
      <div className="bg-white dark:bg-[#111D18] border border-red-200 dark:border-red-900/70 rounded-3xl p-8 max-w-2xl mx-auto text-center space-y-4">
        <div className="inline-flex items-center justify-center w-11 h-11 rounded-2xl bg-red-50 dark:bg-red-950/50 text-red-600 dark:text-red-400">
          <AlertTriangle className="w-5 h-5" />
        </div>
        <div className="space-y-1.5">
          <h3 className="text-base font-extrabold text-[#0F1E17] dark:text-white">
            Gagal Memuat Data Intensif &amp; Perinatologi
          </h3>
          <p className="text-xs text-[#55695E] dark:text-[#9BB2A5]">
            Terjadi kendala saat menghubungkan tabel modul Intensif &amp; Perinatologi di Supabase.
          </p>
        </div>
        <div className="rounded-2xl bg-red-50/70 dark:bg-red-950/30 border border-red-200/80 dark:border-red-900/60 px-4 py-3 text-left">
          <p className="text-[11px] font-bold uppercase tracking-wider text-red-700 dark:text-red-300 mb-1">
            Detail Diagnostik Supabase
          </p>
          <p className="text-xs font-mono text-red-800 dark:text-red-200 break-words leading-relaxed">
            {error || 'Data modul tidak tersedia.'}
          </p>
        </div>
        <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
          <button
            type="button"
            disabled={loading}
            onClick={() => loadBootstrap(false, false)}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#064E3B] hover:bg-[#053D2E] text-white text-xs font-bold cursor-pointer disabled:opacity-60"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            Coba Lagi
          </button>
          <button
            type="button"
            disabled={loading}
            onClick={() => loadBootstrap(false, true)}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-amber-50 hover:bg-amber-100 dark:bg-amber-950/40 dark:hover:bg-amber-950/60 text-amber-800 dark:text-amber-200 border border-amber-300 dark:border-amber-800 text-xs font-bold cursor-pointer disabled:opacity-60"
          >
            <Database className="w-3.5 h-3.5" />
            Buka Mode Lokal Sementara
          </button>
        </div>
      </div>
    );
  }

  const subTabs: Array<{ key: IpiSubTab; label: string; icon: typeof BedDouble; show: boolean }> = [
    { key: 'board', label: 'Bed & Alat Board', icon: BedDouble, show: true },
    { key: 'patients', label: 'Pasien & Mutasi', icon: HeartPulse, show: true },
    { key: 'dashboard', label: 'Dashboard & 10 IMU', icon: BarChart3, show: true },
    { key: 'rekap', label: 'Rekap 12 Bulan (15 Tab)', icon: Table2, show: true },
    { key: 'sensus', label: 'Sensus & 6 SKP', icon: CalendarCheck2, show: true },
    { key: 'sdm', label: 'SDM & Kendala', icon: Users, show: true },
    { key: 'laporan', label: 'Laporan A4 & PPTX', icon: FileBarChart2, show: true },
    { key: 'master', label: 'Master & HCU', icon: Database, show: canManageMaster },
  ];

  const activeGuide = activeSubTab ? IPI_MENU_GUIDES[activeSubTab] : null;
  const visibleUnits =
    boardUnitFilter === 'ALL' ? bundle.activeUnits : bundle.activeUnits.filter((u) => u === boardUnitFilter);
  const todayIso = new Date().toISOString().slice(0, 10);

  return (
    <div className="space-y-5">
      {bundle.supabaseFallbackNotice && (
        <div className="rounded-2xl bg-amber-50 dark:bg-amber-950/35 border border-amber-200 dark:border-amber-800/60 px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-start gap-2.5 text-xs text-amber-900 dark:text-amber-200 leading-relaxed">
            <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
            <span>{bundle.supabaseFallbackNotice}</span>
          </div>
          <button
            type="button"
            onClick={() => loadBootstrap(false)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold cursor-pointer shrink-0"
          >
            <RefreshCw className="w-3.5 h-3.5" /> Cek Ulang Supabase
          </button>
        </div>
      )}

      {/* Emerald Module Header */}
      <div className="rounded-3xl bg-[#064E3B] text-white p-5 sm:p-6 shadow-sm flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold text-emerald-200">
            <span className="inline-flex items-center gap-1">
              <HeartPulse className="w-3.5 h-3.5" /> INSTALASI INTENSIF &amp; PERINATOLOGI
            </span>
            <span>·</span>
            <span className="font-mono">
              {lifeSupport.beds.total} Bed Aktif {bundle.hcuActive ? '(+5 HCU Lt.4 ON)' : '(HCU Opsional OFF)'}
            </span>
          </div>
          <h2 className="text-xl sm:text-2xl font-extrabold tracking-tight">
            ICU · PICU · NICU · Perinatologi{bundle.hcuActive ? ' · HCU' : ''}
          </h2>
          <p className="text-xs text-emerald-100/85">
            Monitoring bed kritis, life-support, 14 indikator neonatal (BBL/APGAR), pemantauan IKP/SKP/PPI, 10 IMU PMKP (12 bulan), rekap 15 dimensi (termasuk Readmisi), dan laporan resmi A4/PPTX.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => {
              setPreselectedBedId(undefined);
              setAdmissionOpen(true);
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-2xl bg-[#10B981] hover:bg-[#34D399] text-[#052E23] text-xs font-extrabold cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-4 h-4" /> Admisi Pasien
          </button>
          <button
            type="button"
            onClick={onOpenTvDisplay}
            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-2xl bg-white/15 hover:bg-white/25 text-white text-xs font-bold cursor-pointer whitespace-nowrap"
          >
            <MonitorPlay className="w-4 h-4" /> Layar TV Publik
          </button>
          <button
            type="button"
            onClick={() => loadBootstrap(false)}
            className="p-2.5 rounded-2xl bg-white/10 hover:bg-white/20 text-white cursor-pointer"
            title="Segarkan Data"
          >
            <RefreshCw className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Horizontal Sub-Tab Bar (hidden when controlled by sidebar + OpenSubTabsBar) */}
      {!isSubTabControlled && (
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar">
          {subTabs
            .filter((t) => t.show)
            .map((t) => {
              const Icon = t.icon;
              const active = activeSubTab === t.key;
              return (
                <button
                  key={t.key}
                  type="button"
                  onClick={() => setActiveSubTab(t.key)}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-2xl text-xs font-bold border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'bg-[#064E3B] text-white border-[#064E3B] shadow-xs'
                      : 'bg-white dark:bg-[#111D18] text-[#55695E] dark:text-[#9BB2A5] border-[#DCE7DF] dark:border-[#243B31] hover:border-[#15803D]'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  {t.label}
                </button>
              );
            })}
        </div>
      )}

      {/* Collapsible Per-Menu Guide Banner */}
      {activeGuide && (
        <div className="rounded-2xl bg-[#ECF6F0] dark:bg-[#102019] border border-[#C6E4D0] dark:border-[#214233] px-4 py-2.5">
          <button
            type="button"
            onClick={() => setGuideOpen((v) => !v)}
            className="w-full flex items-center justify-between gap-2 text-left cursor-pointer"
          >
            <span className="inline-flex items-center gap-2 text-xs font-bold text-[#064E3B] dark:text-[#34D399]">
              <BookOpen className="w-3.5 h-3.5" />
              {activeGuide.title}
            </span>
            {guideOpen ? (
              <ChevronUp className="w-4 h-4 text-[#064E3B] dark:text-[#34D399]" />
            ) : (
              <ChevronDown className="w-4 h-4 text-[#064E3B] dark:text-[#34D399]" />
            )}
          </button>
          {guideOpen && (
            <ul className="mt-2 pt-2 border-t border-[#C6E4D0] dark:border-[#214233] space-y-1 text-xs text-[#1E3A2D] dark:text-[#B5D2C2] list-disc pl-5">
              {activeGuide.steps.map((s, idx) => (
                <li key={idx}>{s}</li>
              ))}
            </ul>
          )}
        </div>
      )}

      {isSubTabControlled && openTabs.length === 0 && (
        <EmptySubTabsState
          moduleName="Intensif & Perina (IPI)"
          tabs={MODULE_SUB_TABS.ipi.filter((d) => d.key !== 'master' || canManageMaster)}
          onOpen={(k) => setActiveSubTab(k as IpiSubTab)}
        />
      )}

      {/* TAB 1: BED & LIFE-SUPPORT BOARD */}
      <SubTabKeepAlive tabKey="board" activeKey={activeSubTab} openKeys={openTabs}>
        <div className="space-y-5">
          {/* Life-Support Counters Strip */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            {[
              { item: lifeSupport.ventilator, icon: Wind, accent: 'text-sky-600 dark:text-sky-400', bar: 'bg-sky-500' },
              { item: lifeSupport.incubator, icon: Baby, accent: 'text-teal-600 dark:text-teal-400', bar: 'bg-teal-500' },
              { item: lifeSupport.cpap, icon: Activity, accent: 'text-amber-600 dark:text-amber-400', bar: 'bg-amber-500' },
              { item: lifeSupport.monitor, icon: HeartPulse, accent: 'text-[#15803D] dark:text-[#34D399]', bar: 'bg-[#15803D]' },
            ].map(({ item, icon: Icon, accent, bar }) => {
              const pct = item.total > 0 ? Math.min(100, Math.round((item.used / item.total) * 100)) : 0;
              return (
                <div
                  key={item.kode}
                  className="bg-white dark:bg-[#111D18] border border-[#DCE7DF] dark:border-[#243B31] rounded-2xl p-4 space-y-2"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-[#55695E] dark:text-[#9BB2A5]">{item.nama}</span>
                    <Icon className={`w-4 h-4 ${accent}`} />
                  </div>
                  <div className="flex items-baseline justify-between">
                    <div>
                      <span className="font-mono text-2xl font-extrabold text-[#0F1E17] dark:text-white tabular-nums">
                        {item.available}
                      </span>
                      <span className="text-xs text-[#55695E] dark:text-[#9BB2A5] font-mono ml-1">
                        / {item.total} tersedia
                      </span>
                    </div>
                    <span className="text-[11px] font-mono font-bold text-[#55695E] dark:text-[#9BB2A5]">
                      Pakai {item.used}
                    </span>
                  </div>
                  <div className="h-1.5 w-full rounded-full bg-[#E6EFE9] dark:bg-[#1D2F27] overflow-hidden">
                    <div className={`h-full ${bar} transition-all`} style={{ width: `${pct}%` }} />
                  </div>
                </div>
              );
            })}
          </div>

          {/* Secondary Equipment + Bed Totals Strip */}
          <div className="bg-white dark:bg-[#111D18] border border-[#DCE7DF] dark:border-[#243B31] rounded-2xl px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="flex flex-wrap items-center gap-4">
              <span className="font-semibold text-[#55695E] dark:text-[#9BB2A5]">
                Alat Pendukung:{' '}
                <strong className="font-mono text-[#0F1E17] dark:text-white">
                  Warmer {lifeSupport.infantWarmer.available}/{lifeSupport.infantWarmer.total}
                </strong>{' '}
                ·{' '}
                <strong className="font-mono text-[#0F1E17] dark:text-white">
                  Syringe Pump {lifeSupport.syringePump.available}/{lifeSupport.syringePump.total}
                </strong>{' '}
                ·{' '}
                <strong className="font-mono text-[#0F1E17] dark:text-white">
                  Infusion Pump {lifeSupport.infusionPump.available}/{lifeSupport.infusionPump.total}
                </strong>
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-3 font-mono font-bold tabular-nums">
              <span className="text-[#15803D] dark:text-[#34D399]">Ready: {lifeSupport.beds.ready}</span>
              <span className="text-sky-600 dark:text-sky-400">Terisi: {lifeSupport.beds.occupied}</span>
              <span className="text-amber-600 dark:text-amber-400">Cleaning: {lifeSupport.beds.cleaning}</span>
              <span className="text-rose-600 dark:text-rose-400">Perbaikan: {lifeSupport.beds.maintenance}</span>
            </div>
          </div>

          {/* Unit Filter Bar */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setBoardUnitFilter('ALL')}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-bold border cursor-pointer ${
                boardUnitFilter === 'ALL'
                  ? 'bg-[#15803D] text-white border-[#15803D]'
                  : 'bg-white dark:bg-[#111D18] text-[#55695E] dark:text-[#9BB2A5] border-[#DCE7DF] dark:border-[#243B31]'
              }`}
            >
              Semua Unit Aktif ({lifeSupport.beds.total})
            </button>
            {bundle.activeUnits.map((u) => {
              const uBeds = bundle.beds.filter((b) => b.isActive && b.kodeUnit === u);
              const uReady = uBeds.filter((b) => b.statusBed === 'READY').length;
              return (
                <button
                  key={u}
                  type="button"
                  onClick={() => setBoardUnitFilter(u)}
                  className={`px-3.5 py-1.5 rounded-xl text-xs font-bold border cursor-pointer ${
                    boardUnitFilter === u
                      ? 'bg-[#15803D] text-white border-[#15803D]'
                      : 'bg-white dark:bg-[#111D18] text-[#55695E] dark:text-[#9BB2A5] border-[#DCE7DF] dark:border-[#243B31]'
                  }`}
                >
                  {IPI_UNIT_SHORT_LABELS[u]} · {uReady}/{uBeds.length} Ready
                </button>
              );
            })}
          </div>

          {/* Grouped Bed Cards by Unit */}
          <div className="space-y-6">
            {visibleUnits.map((unitCode) => {
              const unitBeds = bundle.beds.filter((b) => b.isActive && b.kodeUnit === unitCode);
              const unitReady = unitBeds.filter((b) => b.statusBed === 'READY').length;
              return (
                <section key={unitCode} className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-sm font-extrabold text-[#0F1E17] dark:text-white">
                      {IPI_UNIT_LABELS[unitCode]}{' '}
                      <span className="font-mono text-xs font-semibold text-[#55695E] dark:text-[#9BB2A5]">
                        ({unitBeds[0]?.lantai || '-'} · {unitReady} Ready / {unitBeds.length} Bed)
                      </span>
                    </h3>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5">
                    {unitBeds.map((bed) => {
                      const ep = activeEpisodeByBed[bed.idBed];
                      const los = ep ? calcIpiDaysBetween(ep.tglMasuk, todayIso) : 0;
                      const isReadm = Boolean(ep?.isReadmissionIcu72j || ep?.isReadmissionPicu48j);
                      const statusBorder =
                        bed.statusBed === 'READY'
                          ? 'border-emerald-300 dark:border-emerald-800 bg-white dark:bg-[#111D18]'
                          : bed.statusBed === 'OCCUPIED'
                            ? 'border-sky-300 dark:border-sky-800 bg-white dark:bg-[#111D18]'
                            : bed.statusBed === 'CLEANING'
                              ? 'border-amber-300 dark:border-amber-700 bg-amber-50/40 dark:bg-amber-950/20'
                              : 'border-rose-300 dark:border-rose-800 bg-rose-50/40 dark:bg-rose-950/20';

                      return (
                        <div
                          key={bed.idBed}
                          className={`rounded-2xl border p-4 flex flex-col justify-between gap-3 transition-shadow hover:shadow-sm ${statusBorder}`}
                        >
                          <div className="space-y-2">
                            <div className="flex items-start justify-between gap-2">
                              <div>
                                <div className="flex items-center gap-2">
                                  <span className="font-mono text-base font-extrabold text-[#0F1E17] dark:text-white">
                                    {bed.noBed}
                                  </span>
                                  <span className="text-[10px] font-semibold px-2 py-0.5 rounded-md bg-[#F1F6F3] dark:bg-[#182922] text-[#55695E] dark:text-[#9BB2A5]">
                                    {bed.tipeBed}
                                  </span>
                                </div>
                                {bed.catatanBed && (
                                  <p className="text-[11px] text-[#55695E] dark:text-[#9BB2A5] mt-0.5">{bed.catatanBed}</p>
                                )}
                              </div>

                              <span
                                className={`px-2 py-0.5 rounded-lg text-[10px] font-extrabold font-mono ${
                                  bed.statusBed === 'READY'
                                    ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                                    : bed.statusBed === 'OCCUPIED'
                                      ? 'bg-sky-100 text-sky-800 dark:bg-sky-950 dark:text-sky-300'
                                      : bed.statusBed === 'CLEANING'
                                        ? 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300'
                                        : 'bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300'
                                }`}
                              >
                                {bed.statusBed}
                              </span>
                            </div>

                            {bed.statusBed === 'OCCUPIED' && ep ? (
                              <div className="space-y-1.5 pt-1 border-t border-[#E8F0EB] dark:border-[#1E3129]">
                                <div className="flex items-center justify-between gap-2">
                                  <p className="text-sm font-bold text-[#0F1E17] dark:text-white truncate">
                                    {ep.namaPasien}
                                  </p>
                                  <span className="font-mono text-[11px] font-bold text-[#15803D] dark:text-[#34D399] shrink-0">
                                    LOS {los} hr
                                  </span>
                                </div>
                                <p className="text-[11px] font-mono text-[#55695E] dark:text-[#9BB2A5]">
                                  RM {ep.noRm} · {ep.jenisKelamin} · {ep.usiaTeks} · {ep.jenisJaminan}
                                </p>
                                <p className="text-xs font-semibold text-[#1E3328] dark:text-[#D1E5DA] line-clamp-2">
                                  {ep.kodeIcd10 ? `${ep.kodeIcd10} — ` : ''}
                                  {ep.diagnosisMasuk}
                                </p>
                                <p className="text-[11px] text-[#55695E] dark:text-[#9BB2A5] truncate">
                                  DPJP: {ep.dpjpUtama}
                                </p>
                                <p className="text-[11px] font-mono text-[#55695E] dark:text-[#9BB2A5]">
                                  Masuk: {formatDmy(ep.tglMasuk)} {ep.jamMasuk || '00:00'} WIB
                                </p>
                                {isReadm && (ep.alasanMasukKembali || ep.dpjpSebelumnya) && (
                                  <p className="text-[11px] text-amber-800 dark:text-amber-300 bg-amber-50/80 dark:bg-amber-950/35 border border-amber-200/80 dark:border-amber-800/50 rounded-lg px-2 py-1 leading-snug">
                                    <span className="font-bold">Readmisi:</span>{' '}
                                    {ep.alasanMasukKembali || 'Kasus berulang'}
                                    {ep.dpjpSebelumnya ? ` · DPJP Sblm: ${ep.dpjpSebelumnya}` : ''}
                                  </p>
                                )}
                                <div className="flex flex-wrap items-center gap-x-2 gap-y-1 pt-1 text-[11px] font-semibold">
                                  <span
                                    className={
                                      ep.alatBantuNapas === 'Ventilator Mekanik'
                                        ? 'text-sky-700 dark:text-sky-300 font-bold'
                                        : ep.alatBantuNapas === 'CPAP'
                                          ? 'text-amber-700 dark:text-amber-300 font-bold'
                                          : 'text-[#064E3B] dark:text-[#A7F3D0]'
                                    }
                                  >
                                    {ep.alatBantuNapas}
                                  </span>
                                  {ep.pakaiInkubator && (
                                    <span className="text-teal-700 dark:text-teal-300">· Inkubator</span>
                                  )}
                                  {ep.beratLahirGram ? (
                                    <span className="font-mono text-[#0F1E17] dark:text-white">
                                      · {ep.beratLahirGram}g
                                    </span>
                                  ) : null}
                                  {(ep.kodeUnit === 'NICU' || ep.kodeUnit === 'PERINA') && ep.apgar15 && ep.apgar15 !== 'N/A' && (
                                    <span className="font-mono text-[#55695E] dark:text-[#9BB2A5]">
                                      · APGAR {ep.apgar15}
                                    </span>
                                  )}
                                  {ep.risikoJatuh === 'Tinggi' && (
                                    <span className="text-amber-700 dark:text-amber-300">· Jatuh Tinggi</span>
                                  )}
                                  {ep.statusInfeksius === 'Infeksius' && (
                                    <span className="text-rose-700 dark:text-rose-300">· Infeksius</span>
                                  )}
                                  {ep.surveilansPpi && ep.surveilansPpi !== 'Tidak Ada' && (
                                    <span className="text-rose-700 dark:text-rose-300">· PPI: {ep.surveilansPpi}</span>
                                  )}
                                  {isReadm && (
                                    <span className="inline-flex items-center gap-1 font-bold text-rose-700 dark:text-rose-300">
                                      · <AlertTriangle className="w-3 h-3" /> Readmission
                                    </span>
                                  )}
                                </div>
                              </div>
                            ) : (
                              <p className="text-xs text-[#55695E] dark:text-[#9BB2A5] py-2">
                                {bed.statusBed === 'READY'
                                  ? 'Tempat tidur siap menerima pasien kritis / neonatal.'
                                  : bed.statusBed === 'CLEANING'
                                    ? 'Sedang dalam proses dekontaminasi & sterilisasi.'
                                    : 'Bed sedang dalam perbaikan / pemeliharaan alkes.'}
                              </p>
                            )}
                          </div>

                          {/* 1-Click Bed Actions */}
                          <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-[#E8F0EB] dark:border-[#1E3129]">
                            {bed.statusBed === 'READY' && (
                              <>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setPreselectedBedId(bed.idBed);
                                    setAdmissionOpen(true);
                                  }}
                                  className="flex-1 inline-flex items-center justify-center gap-1 px-3 py-1.5 rounded-xl bg-[#064E3B] hover:bg-[#053D2E] text-white text-xs font-bold cursor-pointer"
                                >
                                  <Plus className="w-3.5 h-3.5" /> Admisi ke Bed Ini
                                </button>
                                <button
                                  type="button"
                                  disabled={busyBedId === bed.idBed}
                                  onClick={() => handleBedStatus(bed, 'MAINTENANCE')}
                                  title="Tandai Perbaikan"
                                  className="p-1.5 rounded-xl border border-[#DCE7DF] dark:border-[#243B31] text-[#55695E] hover:text-rose-600 cursor-pointer"
                                >
                                  <Wrench className="w-3.5 h-3.5" />
                                </button>
                              </>
                            )}

                            {bed.statusBed === 'OCCUPIED' && ep && (
                              <>
                                <button
                                  type="button"
                                  onClick={() => setEditingEpisode(ep)}
                                  className="flex-1 inline-flex items-center justify-center gap-1 px-2.5 py-1.5 rounded-xl border border-[#DCE7DF] dark:border-[#243B31] text-xs font-bold text-[#0F1E17] dark:text-white hover:border-[#15803D] cursor-pointer"
                                >
                                  <Pencil className="w-3 h-3" /> Edit Data
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setMutatingEpisode(ep)}
                                  className="flex-1 inline-flex items-center justify-center gap-1 px-2.5 py-1.5 rounded-xl bg-[#E8F5EC] dark:bg-[#163125] text-[#15803D] dark:text-[#34D399] hover:bg-[#15803D] hover:text-white text-xs font-bold cursor-pointer transition-colors"
                                >
                                  <ArrowRightLeft className="w-3 h-3" /> Mutasi
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setDischargingEpisode(ep)}
                                  className="inline-flex items-center justify-center gap-1 px-2.5 py-1.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold cursor-pointer"
                                >
                                  <LogOut className="w-3 h-3" /> Pulang
                                </button>
                              </>
                            )}

                            {(bed.statusBed === 'CLEANING' || bed.statusBed === 'MAINTENANCE') && (
                              <button
                                type="button"
                                disabled={busyBedId === bed.idBed}
                                onClick={() => handleBedStatus(bed, 'READY')}
                                className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#15803D] hover:bg-[#166534] text-white text-xs font-bold cursor-pointer disabled:opacity-60"
                              >
                                <CheckCircle2 className="w-3.5 h-3.5" />
                                {busyBedId === bed.idBed ? 'Memproses...' : 'Tandai Ready'}
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </section>
              );
            })}
          </div>
        </div>
      </SubTabKeepAlive>

      {/* TAB 2: PASIEN & MUTASI */}
      <SubTabKeepAlive tabKey="patients" activeKey={activeSubTab} openKeys={openTabs}>
        <div className="space-y-4">
          <div className="bg-white dark:bg-[#111D18] border border-[#DCE7DF] dark:border-[#243B31] rounded-3xl p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex flex-wrap rounded-xl bg-[#F3F6F4] dark:bg-[#0B1410] p-1 border border-[#DCE7DF] dark:border-[#243B31]">
                <button
                  type="button"
                  onClick={() => setPatientScope('ACTIVE')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                    patientScope === 'ACTIVE'
                      ? 'bg-[#064E3B] text-white'
                      : 'text-[#55695E] dark:text-[#9BB2A5]'
                  }`}
                >
                  Dirawat Aktif ({bundle.episodes.filter((e) => e.statusRawat === 'DIRAWAT').length})
                </button>
                <button
                  type="button"
                  onClick={() => setPatientScope('HIGHRISK')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                    patientScope === 'HIGHRISK'
                      ? 'bg-[#064E3B] text-white'
                      : 'text-[#55695E] dark:text-[#9BB2A5]'
                  }`}
                >
                  Ventilator / Risiko Tinggi ({bundle.episodes.filter(isHighRiskActive).length})
                </button>
                <button
                  type="button"
                  onClick={() => setPatientScope('HISTORY')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                    patientScope === 'HISTORY'
                      ? 'bg-[#064E3B] text-white'
                      : 'text-[#55695E] dark:text-[#9BB2A5]'
                  }`}
                >
                  Riwayat Pulang / Mutasi ({bundle.episodes.filter((e) => e.statusRawat !== 'DIRAWAT').length})
                </button>
              </div>

              <select
                value={patientUnitFilter}
                onChange={(e) => setPatientUnitFilter(e.target.value as 'ALL' | IpiUnitCode)}
                className="px-3 py-2 rounded-xl bg-[#F6FAF7] dark:bg-[#0B1410] border border-[#DCE7DF] dark:border-[#243B31] text-xs font-semibold"
              >
                <option value="ALL">Semua Unit</option>
                {bundle.activeUnits.map((u) => (
                  <option key={u} value={u}>
                    {u}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-center gap-2">
              <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-[#F6FAF7] dark:bg-[#0B1410] border border-[#DCE7DF] dark:border-[#243B31] w-full sm:w-64">
                <Search className="w-3.5 h-3.5 text-[#55695E]" />
                <input
                  value={patientSearch}
                  onChange={(e) => setPatientSearch(e.target.value)}
                  placeholder="Cari nama, RM, diagnosis, bed..."
                  className="bg-transparent text-xs focus:outline-none w-full"
                />
              </div>
              <button
                type="button"
                onClick={() => {
                  setPreselectedBedId(undefined);
                  setAdmissionOpen(true);
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#064E3B] hover:bg-[#053D2E] text-white text-xs font-bold cursor-pointer shrink-0"
              >
                <Plus className="w-3.5 h-3.5" /> Admisi
              </button>
            </div>
          </div>

          <div className="bg-white dark:bg-[#111D18] border border-[#DCE7DF] dark:border-[#243B31] rounded-3xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse min-w-[880px]">
                <thead>
                  <tr className="border-b border-[#DCE7DF] dark:border-[#243B31] text-[11px] uppercase text-[#55695E] dark:text-[#9BB2A5]">
                    <th className="py-3 px-4">Unit / Bed</th>
                    <th className="py-3 px-4">Identitas Pasien</th>
                    <th className="py-3 px-4">Diagnosis &amp; DPJP</th>
                    <th className="py-3 px-4">Alat &amp; Indikator Mutu</th>
                    <th className="py-3 px-4">Tanggal &amp; LOS</th>
                    <th className="py-3 px-4 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EEF3F0] dark:divide-[#1D2F27]">
                  {filteredPatients.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-12 text-center text-[#55695E] dark:text-[#9BB2A5]">
                        Tidak ada data episode pasien yang cocok dengan filter.
                      </td>
                    </tr>
                  ) : (
                    filteredPatients.slice(0, 120).map((ep) => {
                      const los =
                        ep.statusRawat === 'DIRAWAT'
                          ? calcIpiDaysBetween(ep.tglMasuk, todayIso)
                          : ep.lamaDirawatLos;
                      const isReadm = ep.isReadmissionIcu72j || ep.isReadmissionPicu48j;
                      return (
                        <tr key={ep.idEpisode} className="hover:bg-[#F6FAF7] dark:hover:bg-[#15241D]">
                          <td className="py-3 px-4 align-top whitespace-nowrap">
                            <div className="font-mono font-extrabold text-[#064E3B] dark:text-[#34D399]">
                              {ep.noBed}
                            </div>
                            <div className="text-[11px] text-[#55695E] dark:text-[#9BB2A5]">{ep.kodeUnit}</div>
                            <span className="inline-block mt-1 px-1.5 py-0.5 rounded-md bg-[#F1F6F3] dark:bg-[#182922] font-mono text-[10px] font-bold">
                              {ep.statusRawat}
                            </span>
                          </td>
                          <td className="py-3 px-4 align-top">
                            <div className="font-bold text-[#0F1E17] dark:text-white">{ep.namaPasien}</div>
                            <div className="font-mono text-[11px] text-[#55695E] dark:text-[#9BB2A5]">
                              RM {ep.noRm} · {ep.jenisKelamin} · {ep.usiaTeks}
                            </div>
                            <div className="text-[11px] text-[#55695E] dark:text-[#9BB2A5]">
                              {ep.jenisJaminan} · {ep.asalMasuk}
                            </div>
                          </td>
                          <td className="py-3 px-4 align-top max-w-xs">
                            <div className="font-semibold text-[#0F1E17] dark:text-white">
                              {ep.kodeIcd10 ? `${ep.kodeIcd10} — ` : ''}
                              {ep.diagnosisMasuk}
                            </div>
                            <div className="text-[11px] text-[#55695E] dark:text-[#9BB2A5] mt-0.5">
                              {ep.dpjpUtama}
                            </div>
                            {ep.caraKeluar && (
                              <div className="text-[11px] font-semibold text-amber-700 dark:text-amber-300 mt-0.5">
                                Keluar: {ep.caraKeluar}
                              </div>
                            )}
                          </td>
                          <td className="py-3 px-4 align-top space-y-1">
                            <div className="font-semibold text-[#0F1E17] dark:text-white">{ep.alatBantuNapas}</div>
                            {ep.totalHariVentilator > 0 && (
                              <div className="text-[11px] font-mono text-sky-600 dark:text-sky-400">
                                Vent: {ep.totalHariVentilator} hr
                              </div>
                            )}
                            {ep.beratLahirGram ? (
                              <div className="text-[11px] font-mono text-teal-700 dark:text-teal-300">
                                BBL {ep.beratLahirGram}g · {ep.kategoriBbl}
                                {ep.apgar15 && ep.apgar15 !== 'N/A' ? ` · APGAR ${ep.apgar15}` : ''}
                              </div>
                            ) : null}
                            <div className="text-[11px] text-[#55695E] dark:text-[#9BB2A5]">
                              Jatuh: <span className={ep.risikoJatuh === 'Tinggi' ? 'font-bold text-amber-700 dark:text-amber-300' : ''}>{ep.risikoJatuh || 'Sedang'}</span>
                              {' · '}
                              <span className={ep.statusInfeksius === 'Infeksius' ? 'font-bold text-rose-600 dark:text-rose-400' : ''}>{ep.statusInfeksius || 'Non Infeksius'}</span>
                              {ep.surveilansPpi && ep.surveilansPpi !== 'Tidak Ada' ? (
                                <span className="font-bold text-rose-600 dark:text-rose-400"> · PPI: {ep.surveilansPpi}</span>
                              ) : null}
                            </div>
                            {ep.jenisInsiden && ep.jenisInsiden !== 'Tidak Cedera' && (
                              <div className="text-[10px] font-bold text-amber-700 dark:text-amber-300">
                                IKP: {ep.jenisInsiden} ({ep.sasaranKeselamatan})
                              </div>
                            )}
                            {isReadm && (
                              <div className="space-y-0.5 pt-0.5">
                                <div className="inline-flex items-center gap-1 text-[10px] font-bold text-amber-700 dark:text-amber-300">
                                  <Sparkles className="w-3 h-3" /> Readmission{ep.jamSejakKeluarSebelumnya !== null && ep.jamSejakKeluarSebelumnya !== undefined ? ` (${ep.jamSejakKeluarSebelumnya}j)` : ''}
                                </div>
                                {ep.alasanMasukKembali && (
                                  <div className="text-[10px] text-amber-800 dark:text-amber-200/90 leading-snug">
                                    Alasan: {ep.alasanMasukKembali}
                                  </div>
                                )}
                                {ep.dpjpSebelumnya && (
                                  <div className="text-[10px] text-[#55695E] dark:text-[#9BB2A5]">
                                    DPJP Sblm: {ep.dpjpSebelumnya}
                                  </div>
                                )}
                              </div>
                            )}
                          </td>
                          <td className="py-3 px-4 align-top whitespace-nowrap font-mono">
                            <div className="text-[#0F1E17] dark:text-white">
                              M: {formatDmy(ep.tglMasuk)} {ep.jamMasuk || '00:00'} WIB
                            </div>
                            {ep.tglKeluar && (
                              <div className="text-[#55695E] dark:text-[#9BB2A5]">
                                K: {formatDmy(ep.tglKeluar)} {ep.jamKeluar || '00:00'} WIB
                              </div>
                            )}
                            <div className="font-bold text-[#15803D] dark:text-[#34D399] mt-0.5">LOS: {los} hari</div>
                          </td>
                          <td className="py-3 px-4 align-top text-right whitespace-nowrap">
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => setEditingEpisode(ep)}
                                title="Edit Data Lengkap Pasien"
                                className="p-1.5 rounded-lg border border-[#DCE7DF] dark:border-[#243B31] text-[#55695E] hover:text-[#15803D] cursor-pointer"
                              >
                                <Pencil className="w-3.5 h-3.5" />
                              </button>
                              {ep.statusRawat === 'DIRAWAT' && (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => setMutatingEpisode(ep)}
                                    title="Mutasi 1-Klik"
                                    className="p-1.5 rounded-lg bg-[#E8F5EC] dark:bg-[#163125] text-[#15803D] dark:text-[#34D399] cursor-pointer"
                                  >
                                    <ArrowRightLeft className="w-3.5 h-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setDischargingEpisode(ep)}
                                    title="Pulangkan / Discharge"
                                    className="p-1.5 rounded-lg bg-amber-100 dark:bg-amber-950 text-amber-700 dark:text-amber-300 cursor-pointer"
                                  >
                                    <LogOut className="w-3.5 h-3.5" />
                                  </button>
                                </>
                              )}
                              {canManageMaster && (
                                <button
                                  type="button"
                                  onClick={() => setDeleteEpisodeTarget(ep)}
                                  title="Hapus Episode"
                                  className="p-1.5 rounded-lg border border-[#DCE7DF] dark:border-[#243B31] text-[#55695E] hover:text-red-600 cursor-pointer"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </SubTabKeepAlive>

      {/* TAB 3: DASHBOARD & 10 IMU */}
      <SubTabKeepAlive tabKey="dashboard" activeKey={activeSubTab} openKeys={openTabs}>
        <IpiAnalyticsPanel
          mode="dashboard"
          analytics={analytics}
          activeUnits={bundle.activeUnits}
          cakupan={cakupan}
          tipePeriode={tipePeriode}
          tahun={tahun}
          bulan={bulan}
          triwulan={triwulan}
          onChangeFilter={(next) => {
            if (next.cakupan !== undefined) setCakupan(next.cakupan);
            if (next.tipePeriode !== undefined) setTipePeriode(next.tipePeriode);
            if (next.tahun !== undefined) setTahun(next.tahun);
            if (next.bulan !== undefined) setBulan(next.bulan);
            if (next.triwulan !== undefined) setTriwulan(next.triwulan);
          }}
          onToast={onToast}
        />
      </SubTabKeepAlive>

      {/* TAB 4: REKAP 12 BULAN */}
      <SubTabKeepAlive tabKey="rekap" activeKey={activeSubTab} openKeys={openTabs}>
        <IpiAnalyticsPanel
          mode="rekap"
          analytics={analytics}
          activeUnits={bundle.activeUnits}
          cakupan={cakupan}
          tipePeriode={tipePeriode}
          tahun={tahun}
          bulan={bulan}
          triwulan={triwulan}
          onChangeFilter={(next) => {
            if (next.cakupan !== undefined) setCakupan(next.cakupan);
            if (next.tipePeriode !== undefined) setTipePeriode(next.tipePeriode);
            if (next.tahun !== undefined) setTahun(next.tahun);
            if (next.bulan !== undefined) setBulan(next.bulan);
            if (next.triwulan !== undefined) setTriwulan(next.triwulan);
          }}
          onToast={onToast}
        />
      </SubTabKeepAlive>

      {/* TAB 5: SENSUS SHIFT & 6 SKP */}
      <SubTabKeepAlive tabKey="sensus" activeKey={activeSubTab} openKeys={openTabs}>
        <IpiSensusSkpPanel
          mode="sensus"
          activeUnits={bundle.activeUnits}
          episodes={bundle.episodes}
          census={bundle.census}
          skpLogs={bundle.skpLogs}
          logs={bundle.logs}
          onUpdated={handleUpdated}
          onError={(msg) => onToast(msg, 'error')}
        />
      </SubTabKeepAlive>

      {/* TAB 6: SDM & KENDALA */}
      <SubTabKeepAlive tabKey="sdm" activeKey={activeSubTab} openKeys={openTabs}>
        <IpiSensusSkpPanel
          mode="sdm"
          activeUnits={bundle.activeUnits}
          episodes={bundle.episodes}
          census={bundle.census}
          skpLogs={bundle.skpLogs}
          logs={bundle.logs}
          onUpdated={handleUpdated}
          onError={(msg) => onToast(msg, 'error')}
        />
      </SubTabKeepAlive>

      {/* TAB 7: LAPORAN A4/PPTX */}
      <SubTabKeepAlive tabKey="laporan" activeKey={activeSubTab} openKeys={openTabs}>
        <IpiReportMasterPanel
          mode="laporan"
          user={user}
          bundle={bundle}
          doctors={master.dokterList}
          lifeSupport={lifeSupport}
          analytics={analytics}
          cakupan={cakupan}
          tipePeriode={tipePeriode}
          tahun={tahun}
          bulan={bulan}
          triwulan={triwulan}
          onChangeFilter={(next) => {
            if (next.cakupan !== undefined) setCakupan(next.cakupan);
            if (next.tipePeriode !== undefined) setTipePeriode(next.tipePeriode);
            if (next.tahun !== undefined) setTahun(next.tahun);
            if (next.bulan !== undefined) setBulan(next.bulan);
            if (next.triwulan !== undefined) setTriwulan(next.triwulan);
          }}
          onUpdated={handleUpdated}
          onToast={onToast}
        />
      </SubTabKeepAlive>

      {/* TAB 8: MASTER DATA */}
      {canManageMaster && (
        <SubTabKeepAlive tabKey="master" activeKey={activeSubTab} openKeys={openTabs}>
          <IpiReportMasterPanel
            mode="master"
            user={user}
            bundle={bundle}
            doctors={master.dokterList}
            lifeSupport={lifeSupport}
            analytics={analytics}
            cakupan={cakupan}
            tipePeriode={tipePeriode}
            tahun={tahun}
            bulan={bulan}
            triwulan={triwulan}
            onChangeFilter={(next) => {
              if (next.cakupan !== undefined) setCakupan(next.cakupan);
              if (next.tipePeriode !== undefined) setTipePeriode(next.tipePeriode);
              if (next.tahun !== undefined) setTahun(next.tahun);
              if (next.bulan !== undefined) setBulan(next.bulan);
              if (next.triwulan !== undefined) setTriwulan(next.triwulan);
            }}
            onUpdated={handleUpdated}
            onToast={onToast}
          />
        </SubTabKeepAlive>
      )}

      {/* Modals */}
      <IpiAdmissionModal
        open={admissionOpen}
        beds={bundle.beds}
        references={bundle.references}
        doctors={master.dokterList}
        preselectedBedId={preselectedBedId}
        onClose={() => {
          setAdmissionOpen(false);
          setPreselectedBedId(undefined);
        }}
        onSuccess={(nextBundle, msg) => {
          setAdmissionOpen(false);
          setPreselectedBedId(undefined);
          handleUpdated(nextBundle, msg);
        }}
        onError={(msg) => onToast(msg, 'error')}
      />

      <IpiEditEpisodeModal
        episode={editingEpisode}
        references={bundle.references}
        doctors={master.dokterList}
        onClose={() => setEditingEpisode(null)}
        onSuccess={(nextBundle, msg) => {
          setEditingEpisode(null);
          handleUpdated(nextBundle, msg);
        }}
        onError={(msg) => onToast(msg, 'error')}
      />

      <IpiMutasiModal
        episode={mutatingEpisode}
        beds={bundle.beds}
        references={bundle.references}
        doctors={master.dokterList}
        onClose={() => setMutatingEpisode(null)}
        onSuccess={(nextBundle, msg) => {
          setMutatingEpisode(null);
          handleUpdated(nextBundle, msg);
        }}
        onError={(msg) => onToast(msg, 'error')}
      />

      <IpiDischargeModal
        episode={dischargingEpisode}
        references={bundle.references}
        onClose={() => setDischargingEpisode(null)}
        onSuccess={(nextBundle, msg) => {
          setDischargingEpisode(null);
          handleUpdated(nextBundle, msg);
        }}
        onError={(msg) => onToast(msg, 'error')}
      />

      {/* Delete Episode Confirmation Modal */}
      {deleteEpisodeTarget && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-[#111D18] border border-[#DCE7DF] dark:border-[#243B31] rounded-3xl max-w-sm w-full p-6 space-y-4 shadow-xl">
            <h4 className="text-base font-bold text-[#0F1E17] dark:text-white">Hapus Episode Pasien?</h4>
            <p className="text-xs text-[#55695E] dark:text-[#9BB2A5] leading-relaxed">
              Episode <strong className="font-mono text-[#0F1E17] dark:text-white">{deleteEpisodeTarget.idEpisode}</strong> atas nama{' '}
              <strong>{deleteEpisodeTarget.namaPasien}</strong> akan dihapus permanen dan tercatat di Audit Log.
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeleteEpisodeTarget(null)}
                className="px-4 py-2 rounded-xl border border-[#DCE7DF] dark:border-[#243B31] text-xs font-semibold cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleDeleteEpisode}
                className="px-4 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-bold cursor-pointer"
              >
                Ya, Hapus
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
