import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowUpRight,
  BarChart3,
  ClipboardCheck,
  FileSpreadsheet,
  Lock,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  Stethoscope,
  Trash2,
} from 'lucide-react';
import type {
  MasterDataBundle,
  RmBootstrapBundle,
  RmClaimInap,
  RmClaimJalan,
  RmClaimPending,
  RmImportKind,
  RmImportSummary,
  RmLockModuleScope,
  RmPendingStage,
  UserProfile,
} from '../shared/types';
import {
  canDeleteRm,
  canManageRmLocks,
  canWriteRm,
  findActiveLockForPeriod,
  formatPeriodYmLabel,
  formatRmMoney,
} from '../shared/rmCasemix';
import { apiFetch } from '../lib/api';
import { RmClaimModal, RmDeleteConfirmModal, RmModalMode } from './RmClaimModals';
import { RmImportPanel } from './RmImportPanel';
import { RmLockPanel } from './RmLockPanel';
import { RmAnalyticsPanel } from './RmAnalyticsPanel';

type RmTab = 'reguler' | 'pending' | 'import' | 'locks' | 'analitik';
type RegulerServiceFilter = 'inap' | 'jalan';
type CodingQueueFilter = 'ALL' | 'Belum' | 'Sudah';

interface RmViewProps {
  user: UserProfile;
  master: MasterDataBundle;
  isDark: boolean;
  refreshTrigger: number;
  onToast: (text: string, type?: 'success' | 'error' | 'info') => void;
}

export function RmView({ user, master, isDark, refreshTrigger, onToast }: RmViewProps) {
  const [bundle, setBundle] = useState<RmBootstrapBundle | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');

  const [tab, setTab] = useState<RmTab>('reguler');
  const [serviceView, setServiceView] = useState<RegulerServiceFilter>('inap');
  const [codingFilter, setCodingFilter] = useState<CodingQueueFilter>('ALL');
  const [pendingStage, setPendingStage] = useState<RmPendingStage>('Tahap_1');
  const [periodFilter, setPeriodFilter] = useState<string>('ALL');
  const [search, setSearch] = useState('');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  const [modalMode, setModalMode] = useState<RmModalMode | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<{
    target: 'inap' | 'jalan' | 'pending';
    ids: string[];
    title: string;
    desc: string;
  } | null>(null);
  const [deleting, setDeleting] = useState(false);

  const allowWrite = canWriteRm(user);
  const allowDelete = canDeleteRm(user);
  const allowLocks = canManageRmLocks(user);

  const loadData = useCallback(async () => {
    setErrorMsg('');
    try {
      const res = await apiFetch<RmBootstrapBundle>('/api/rm/bootstrap');
      setBundle(res);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal memuat data modul Rekam Medis (RM).');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData, refreshTrigger]);

  useEffect(() => {
    setSelectedIds([]);
  }, [serviceView, pendingStage, tab]);

  const availablePeriods = useMemo(() => {
    if (!bundle) return [] as string[];
    const set = new Set<string>();
    bundle.inap.forEach((r) => r.periodYm && set.add(r.periodYm));
    bundle.jalan.forEach((r) => r.periodYm && set.add(r.periodYm));
    bundle.pending.forEach((p) => p.periodYm && set.add(p.periodYm));
    bundle.locks.forEach((l) => l.periodYm && set.add(l.periodYm));
    return Array.from(set).sort((a, b) => b.localeCompare(a));
  }, [bundle]);

  const scopedInap = useMemo(() => {
    if (!bundle) return [];
    return periodFilter === 'ALL' ? bundle.inap : bundle.inap.filter((r) => r.periodYm === periodFilter);
  }, [bundle, periodFilter]);

  const scopedJalan = useMemo(() => {
    if (!bundle) return [];
    return periodFilter === 'ALL' ? bundle.jalan : bundle.jalan.filter((r) => r.periodYm === periodFilter);
  }, [bundle, periodFilter]);

  const scopedPending = useMemo(() => {
    if (!bundle) return [];
    return periodFilter === 'ALL' ? bundle.pending : bundle.pending.filter((p) => p.periodYm === periodFilter);
  }, [bundle, periodFilter]);

  const kpi = useMemo(() => {
    const activeJalan = scopedJalan.filter((j) => !j.masukRanapExcluded);
    const total = scopedInap.length + activeJalan.length;
    const uncoded =
      scopedInap.filter((r) => r.statusKoding === 'Belum').length +
      activeJalan.filter((r) => r.statusKoding === 'Belum').length;
    const coded = total - uncoded;
    const pct = total > 0 ? Math.round((coded / total) * 100) : 0;
    const totalTarif =
      scopedInap.reduce((s, r) => s + Number(r.tarifInacbg || 0), 0) +
      activeJalan.reduce((s, r) => s + Number(r.tarifInacbg || 0), 0);
    const pendingT1 = scopedPending.filter((p) => p.tahap === 'Tahap_1' && !p.selesaiRevisi).length;
    const pendingT2 = scopedPending.filter((p) => p.tahap === 'Tahap_2' && !p.selesaiRevisi).length;
    const activeLocks = (bundle?.locks || []).filter((l) => l.isLocked).length;
    return { total, uncoded, coded, pct, totalTarif, pendingT1, pendingT2, activeLocks };
  }, [scopedInap, scopedJalan, scopedPending, bundle]);

  const serviceQueueCounts = useMemo(() => {
    const list = serviceView === 'inap' ? scopedInap : scopedJalan.filter((j) => !j.masukRanapExcluded);
    return {
      all: list.length,
      belum: list.filter((r) => r.statusKoding === 'Belum').length,
      sudah: list.filter((r) => r.statusKoding === 'Sudah').length,
    };
  }, [serviceView, scopedInap, scopedJalan]);

  const filteredInap = useMemo(() => {
    const q = search.trim().toLowerCase();
    return scopedInap.filter((r) => {
      if (codingFilter !== 'ALL' && r.statusKoding !== codingFilter) return false;
      if (!q) return true;
      return `${r.noSep} ${r.noRm} ${r.namaPasien} ${r.namaDpjp} ${r.namaRuangan} ${r.icd10} ${r.icd9}`
        .toLowerCase()
        .includes(q);
    });
  }, [scopedInap, codingFilter, search]);

  const filteredJalan = useMemo(() => {
    const q = search.trim().toLowerCase();
    return scopedJalan.filter((r) => {
      if (codingFilter !== 'ALL' && r.statusKoding !== codingFilter) return false;
      if (!q) return true;
      return `${r.noSep} ${r.noRm} ${r.namaPasien} ${r.dpjp} ${r.jenisLayanan} ${r.icd10} ${r.icd9}`
        .toLowerCase()
        .includes(q);
    });
  }, [scopedJalan, codingFilter, search]);

  const filteredPending = useMemo(() => {
    const q = search.trim().toLowerCase();
    return scopedPending.filter((p) => {
      if (p.tahap !== pendingStage) return false;
      if (!q) return true;
      return `${p.noSep} ${p.noRm} ${p.namaPasien} ${p.namaDpjp} ${p.alasanPending} ${p.icd10} ${p.icd9}`
        .toLowerCase()
        .includes(q);
    });
  }, [scopedPending, pendingStage, search]);

  const handleSaveInap = async (payload: Record<string, unknown>, id?: string) => {
    const res = await apiFetch<RmBootstrapBundle & { message: string }>(
      id ? `/api/rm/inap/${encodeURIComponent(id)}` : '/api/rm/inap',
      { method: id ? 'PUT' : 'POST', body: JSON.stringify(payload) }
    );
    setBundle(res);
    onToast(res.message || 'Data Rawat Inap tersimpan.', 'success');
  };

  const handleSaveJalan = async (payload: Record<string, unknown>, id?: string) => {
    const res = await apiFetch<RmBootstrapBundle & { message: string }>(
      id ? `/api/rm/jalan/${encodeURIComponent(id)}` : '/api/rm/jalan',
      { method: id ? 'PUT' : 'POST', body: JSON.stringify(payload) }
    );
    setBundle(res);
    onToast(res.message || 'Data Rawat Jalan/IGD tersimpan.', 'success');
  };

  const handleSavePending = async (payload: Record<string, unknown>, id?: string) => {
    const res = await apiFetch<RmBootstrapBundle & { message: string }>(
      id ? `/api/rm/pending/${encodeURIComponent(id)}` : '/api/rm/pending',
      { method: id ? 'PUT' : 'POST', body: JSON.stringify(payload) }
    );
    setBundle(res);
    onToast(res.message || 'Data Pending tersimpan.', 'success');
  };

  const handleEscalatePending = async (p: RmClaimPending) => {
    try {
      const res = await apiFetch<RmBootstrapBundle & { message: string }>(
        `/api/rm/pending/${encodeURIComponent(p.id)}/escalate`,
        { method: 'POST', body: JSON.stringify({ alasanPending: p.alasanPending }) }
      );
      setBundle(res);
      onToast(res.message, 'success');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Gagal eskalasi Pending.', 'error');
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      if (deleteTarget.ids.length === 1) {
        const res = await apiFetch<RmBootstrapBundle & { message: string }>(
          `/api/rm/${deleteTarget.target}/${encodeURIComponent(deleteTarget.ids[0])}`,
          { method: 'DELETE' }
        );
        setBundle(res);
        onToast(res.message, 'info');
      } else {
        const res = await apiFetch<RmBootstrapBundle & { message: string }>('/api/rm/bulk-delete', {
          method: 'POST',
          body: JSON.stringify({ target: deleteTarget.target, ids: deleteTarget.ids }),
        });
        setBundle(res);
        onToast(res.message, 'info');
      }
      setSelectedIds([]);
      setDeleteTarget(null);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Gagal menghapus data.', 'error');
    } finally {
      setDeleting(false);
    }
  };

  const handleExecuteImport = async (kind: RmImportKind, rows: Record<string, unknown>[]): Promise<RmImportSummary> => {
    const res = await apiFetch<RmBootstrapBundle & { summary: RmImportSummary }>('/api/rm/import', {
      method: 'POST',
      body: JSON.stringify({ kind, rows }),
    });
    setBundle(res);
    onToast(res.summary.message, 'success');
    return res.summary;
  };

  const handleUpsertLock = async (payload: { moduleScope: RmLockModuleScope; periodYm: string; reason: string; isLocked: boolean }) => {
    const res = await apiFetch<RmBootstrapBundle & { message: string }>('/api/rm/locks', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    setBundle(res);
    onToast(res.message, 'success');
  };

  const handleToggleLock = async (lockId: string, nextLocked: boolean) => {
    const res = await apiFetch<RmBootstrapBundle & { message: string }>(
      `/api/rm/locks/${encodeURIComponent(lockId)}`,
      { method: 'PATCH', body: JSON.stringify({ isLocked: nextLocked }) }
    );
    setBundle(res);
    onToast(res.message, 'info');
  };

  const handleDeleteLock = async (lockId: string) => {
    const res = await apiFetch<RmBootstrapBundle & { message: string }>(
      `/api/rm/locks/${encodeURIComponent(lockId)}`,
      { method: 'DELETE' }
    );
    setBundle(res);
    onToast(res.message, 'info');
  };

  const handleResetDemo = async () => {
    try {
      const res = await apiFetch<RmBootstrapBundle & { message: string }>('/api/rm/reset', {
        method: 'POST',
      });
      setBundle(res);
      onToast(res.message, 'info');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Gagal mereset data demo RM.', 'error');
    }
  };

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  if (loading) {
    return (
      <div className="bg-white dark:bg-[#111D18] border border-[#DCE5DF] dark:border-[#243B31] rounded-3xl p-8 text-center text-sm text-[#55695E] dark:text-[#9BB2A5]">
        Memuat ruang kerja Koding &amp; Klaim Rekam Medis (RM)...
      </div>
    );
  }

  if (errorMsg || !bundle) {
    return (
      <div className="bg-white dark:bg-[#111D18] border border-rose-200 dark:border-rose-900 rounded-3xl p-8 text-center space-y-3">
        <p className="text-sm font-semibold text-rose-700 dark:text-rose-300">
          {errorMsg || 'Data Rekam Medis tidak tersedia.'}
        </p>
        <button
          type="button"
          onClick={() => void loadData()}
          className="px-4 py-2 rounded-2xl bg-[#064E3B] text-white text-xs font-bold cursor-pointer"
        >
          Muat Ulang
        </button>
      </div>
    );
  }

  const currentPeriodLocked =
    periodFilter !== 'ALL'
      ? findActiveLockForPeriod(bundle.locks, 'CBGS_REGULER', periodFilter)
      : null;

  return (
    <div className="space-y-5">
      {/* Header Banner */}
      <div className="bg-white dark:bg-[#111D18] border border-[#DCE5DF] dark:border-[#243B31] rounded-3xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-bold text-[#0F1E17] dark:text-white flex items-center gap-2">
            <ClipboardCheck className="w-5 h-5 text-[#15803D] dark:text-[#34D399]" />
            Unit Rekam Medis (RM) — Koding &amp; Klaim
          </h2>
          <p className="text-xs text-[#55695E] dark:text-[#9BB2A5] mt-0.5">
            Antrean pasien Belum Dicoding hingga Sudah Dicoding (ICD-10 &amp; ICD-9-CM 2010 resmi), Pending Tahap 1 &amp; 2, Kunci Periode &amp; Import Cerdas.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={periodFilter}
            onChange={(e) => setPeriodFilter(e.target.value)}
            aria-label="Filter Periode Bulan RM"
            className="px-3 py-2 rounded-2xl bg-[#F3F6F4] dark:bg-[#0B1410] border border-[#DCE5DF] dark:border-[#243B31] text-xs font-semibold text-[#0F1E17] dark:text-white"
          >
            <option value="ALL">Semua Periode</option>
            {availablePeriods.map((ym) => (
              <option key={ym} value={ym}>
                {formatPeriodYmLabel(ym)}
              </option>
            ))}
          </select>

          {allowWrite && tab !== 'import' && tab !== 'locks' && (
            <button
              type="button"
              onClick={() =>
                setModalMode(
                  tab === 'pending'
                    ? { kind: 'pending', record: null, defaultStage: pendingStage }
                    : serviceView === 'inap'
                      ? { kind: 'inap', record: null }
                      : { kind: 'jalan', record: null }
                )
              }
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-2xl bg-[#064E3B] hover:bg-[#053D2E] dark:bg-[#15803D] dark:hover:bg-[#166534] text-white text-xs font-bold cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              {tab === 'pending' ? 'Tambah Pending' : 'Tambah Pasien'}
            </button>
          )}

          {allowDelete && (
            <button
              type="button"
              onClick={() => void handleResetDemo()}
              title="Reset Data Simulasi RM"
              className="inline-flex items-center gap-1 px-3 py-2 rounded-2xl border border-[#DCE5DF] dark:border-[#243B31] text-xs font-semibold text-[#55695E] dark:text-[#9BB2A5] hover:text-[#0F1E17] dark:hover:text-white cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset
            </button>
          )}
        </div>
      </div>

      {/* KPI Strip (Single-elevation, zero static pill clutter) */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
        <button
          type="button"
          onClick={() => {
            setTab('reguler');
            setCodingFilter('Belum');
          }}
          className="text-left bg-white dark:bg-[#111D18] border border-[#DCE5DF] dark:border-[#243B31] hover:border-amber-500 rounded-2xl p-4 transition-colors cursor-pointer"
        >
          <p className="text-[11px] font-semibold text-[#55695E] dark:text-[#9BB2A5]">Belum Dicoding</p>
          <p className="text-2xl font-bold font-mono tabular-nums text-amber-700 dark:text-amber-300 mt-1">
            {kpi.uncoded}
          </p>
          <p className="text-[11px] text-[#55695E] dark:text-[#9BB2A5] mt-1">Klik buka antrean</p>
        </button>

        <button
          type="button"
          onClick={() => {
            setTab('reguler');
            setCodingFilter('Sudah');
          }}
          className="text-left bg-white dark:bg-[#111D18] border border-[#DCE5DF] dark:border-[#243B31] hover:border-[#15803D] rounded-2xl p-4 transition-colors cursor-pointer"
        >
          <p className="text-[11px] font-semibold text-[#55695E] dark:text-[#9BB2A5]">Sudah Dicoding</p>
          <p className="text-2xl font-bold font-mono tabular-nums text-[#15803D] dark:text-[#34D399] mt-1">
            {kpi.coded}
          </p>
          <p className="text-[11px] font-mono text-[#55695E] dark:text-[#9BB2A5] mt-1">
            {kpi.pct}% dari {kpi.total} pasien
          </p>
        </button>

        <div className="bg-white dark:bg-[#111D18] border border-[#DCE5DF] dark:border-[#243B31] rounded-2xl p-4">
          <p className="text-[11px] font-semibold text-[#55695E] dark:text-[#9BB2A5]">Total INA-CBG</p>
          <p className="text-lg font-bold font-mono tabular-nums text-[#0F1E17] dark:text-white mt-1.5 truncate">
            {formatRmMoney(kpi.totalTarif)}
          </p>
          <p className="text-[11px] text-[#55695E] dark:text-[#9BB2A5] mt-1">Ranap &amp; Rajal aktif</p>
        </div>

        <button
          type="button"
          onClick={() => setTab('pending')}
          className="text-left bg-white dark:bg-[#111D18] border border-[#DCE5DF] dark:border-[#243B31] hover:border-[#15803D] rounded-2xl p-4 transition-colors cursor-pointer"
        >
          <p className="text-[11px] font-semibold text-[#55695E] dark:text-[#9BB2A5]">Pending Aktif</p>
          <p className="text-2xl font-bold font-mono tabular-nums text-[#0F1E17] dark:text-white mt-1">
            {kpi.pendingT1 + kpi.pendingT2}
          </p>
          <p className="text-[11px] font-mono text-[#55695E] dark:text-[#9BB2A5] mt-1">
            T1: {kpi.pendingT1} · T2: {kpi.pendingT2}
          </p>
        </button>

        <button
          type="button"
          onClick={() => setTab('locks')}
          className="text-left bg-white dark:bg-[#111D18] border border-[#DCE5DF] dark:border-[#243B31] hover:border-[#15803D] rounded-2xl p-4 transition-colors cursor-pointer col-span-2 lg:col-span-1"
        >
          <p className="text-[11px] font-semibold text-[#55695E] dark:text-[#9BB2A5]">Periode Terkunci</p>
          <p className="text-2xl font-bold font-mono tabular-nums text-[#0F1E17] dark:text-white mt-1">
            {kpi.activeLocks}
          </p>
          <p className="text-[11px] text-[#55695E] dark:text-[#9BB2A5] mt-1">
            {currentPeriodLocked ? 'Periode ini terkunci' : 'Khusus Super Admin'}
          </p>
        </button>
      </div>

      {/* Main Segmented Tab Bar */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1">
        {(
          [
            ['reguler', 'Klaim Reguler', Stethoscope],
            ['pending', 'Pending Tahap 1 & 2', ClipboardCheck],
            ['import', 'Import Cerdas', FileSpreadsheet],
            ['locks', 'Kunci Periode', Lock],
            ['analitik', 'Analitik Koding', BarChart3],
          ] as const
        ).map(([k, lbl, Icon]) => {
          const active = tab === k;
          return (
            <button
              key={k}
              type="button"
              onClick={() => setTab(k)}
              className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-2xl text-xs font-bold whitespace-nowrap shrink-0 transition-colors cursor-pointer border ${
                active
                  ? 'bg-[#064E3B] dark:bg-[#15803D] text-white border-[#064E3B] dark:border-[#15803D]'
                  : 'bg-white dark:bg-[#111D18] text-[#55695E] dark:text-[#9BB2A5] border-[#DCE5DF] dark:border-[#243B31] hover:text-[#0F1E17] dark:hover:text-white'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {lbl}
            </button>
          );
        })}
      </div>

      {/* TAB 1: Klaim Reguler (Belum & Sudah Dicoding) */}
      {tab === 'reguler' && (
        <div className="bg-white dark:bg-[#111D18] border border-[#DCE5DF] dark:border-[#243B31] rounded-3xl overflow-hidden">
          <div className="p-4 border-b border-[#E6EEE9] dark:border-[#1E3129] flex flex-col xl:flex-row xl:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center bg-[#F3F6F4] dark:bg-[#0B1410] p-1 rounded-2xl border border-[#DCE5DF] dark:border-[#243B31]">
                {(
                  [
                    ['inap', 'Rawat Inap'],
                    ['jalan', 'Rawat Jalan & IGD'],
                  ] as const
                ).map(([k, lbl]) => (
                  <button
                    key={k}
                    type="button"
                    onClick={() => setServiceView(k)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer whitespace-nowrap ${
                      serviceView === k
                        ? 'bg-white dark:bg-[#182922] text-[#15803D] dark:text-[#34D399] shadow-xs'
                        : 'text-[#55695E] dark:text-[#9BB2A5]'
                    }`}
                  >
                    {lbl}
                  </button>
                ))}
              </div>

              <div className="flex items-center bg-[#F3F6F4] dark:bg-[#0B1410] p-1 rounded-2xl border border-[#DCE5DF] dark:border-[#243B31]">
                {(
                  [
                    ['ALL', `Semua (${serviceQueueCounts.all})`],
                    ['Belum', `Belum Dicoding (${serviceQueueCounts.belum})`],
                    ['Sudah', `Sudah Dicoding (${serviceQueueCounts.sudah})`],
                  ] as const
                ).map(([k, lbl]) => (
                  <button
                    key={k}
                    type="button"
                    onClick={() => setCodingFilter(k)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-semibold cursor-pointer whitespace-nowrap ${
                      codingFilter === k
                        ? 'bg-white dark:bg-[#182922] text-[#0F1E17] dark:text-white shadow-xs'
                        : 'text-[#55695E] dark:text-[#9BB2A5]'
                    }`}
                  >
                    {lbl}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="relative flex items-center">
                <Search className="w-3.5 h-3.5 text-[#55695E] absolute left-3 pointer-events-none" />
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Cari SEP, RM, pasien, ICD..."
                  className="pl-8 pr-3 py-2 rounded-2xl bg-[#F3F6F4] dark:bg-[#0B1410] border border-[#DCE5DF] dark:border-[#243B31] text-xs text-[#0F1E17] dark:text-white w-56"
                />
              </div>

              {allowDelete && selectedIds.length > 0 && (
                <button
                  type="button"
                  onClick={() =>
                    setDeleteTarget({
                      target: serviceView,
                      ids: selectedIds,
                      title: `Hapus ${selectedIds.length} Data Terpilih?`,
                      desc: 'Baris pada periode yang dikunci akan dilewati secara otomatis.',
                    })
                  }
                  className="inline-flex items-center gap-1 px-3 py-2 rounded-2xl bg-rose-600 text-white text-xs font-bold cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Hapus ({selectedIds.length})
                </button>
              )}
            </div>
          </div>

          <div className="overflow-x-auto">
            {serviceView === 'inap' ? (
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-[#DCE5DF] dark:border-[#243B31] text-[11px] font-bold uppercase tracking-wider text-[#55695E] dark:text-[#9BB2A5]">
                    {allowDelete && <th className="py-3 px-3 w-8" />}
                    <th className="py-3 px-3">No. SEP / Periode</th>
                    <th className="py-3 px-3">Pasien / No. RM</th>
                    <th className="py-3 px-3">Ruangan &amp; DPJP</th>
                    <th className="py-3 px-3">Koding ICD-10 / ICD-9</th>
                    <th className="py-3 px-3 text-right">Tarif INA-CBG</th>
                    <th className="py-3 px-3">Status</th>
                    <th className="py-3 px-3 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EEF3F0] dark:divide-[#1D2F27]">
                  {filteredInap.length === 0 ? (
                    <tr>
                      <td colSpan={allowDelete ? 8 : 7} className="py-12 text-center text-[#55695E] dark:text-[#9BB2A5]">
                        {codingFilter === 'Belum'
                          ? 'Seluruh antrean Rawat Inap pada filter ini sudah selesai dicoding.'
                          : 'Tidak ada data klaim Rawat Inap sesuai filter.'}
                      </td>
                    </tr>
                  ) : (
                    filteredInap.map((r: RmClaimInap) => {
                      const lock = findActiveLockForPeriod(bundle.locks, 'CBGS_REGULER', r.periodYm);
                      return (
                        <tr key={r.id} className="hover:bg-[#F7FAF8] dark:hover:bg-[#15241D]">
                          {allowDelete && (
                            <td className="py-2.5 px-3">
                              <input
                                type="checkbox"
                                disabled={Boolean(lock)}
                                checked={selectedIds.includes(r.id)}
                                onChange={() => toggleSelect(r.id)}
                                className="rounded accent-[#15803D]"
                              />
                            </td>
                          )}
                          <td className="py-2.5 px-3 whitespace-nowrap">
                            <p className="font-mono tabular-nums font-semibold text-[#0F1E17] dark:text-white">
                              {r.noSep}
                            </p>
                            <p className="text-[11px] font-mono text-[#55695E] dark:text-[#9BB2A5] flex items-center gap-1">
                              {r.tanggalPulang || r.tanggalRegistrasi || r.periodYm}
                              {lock && <Lock className="w-3 h-3 text-amber-600" aria-label="Periode Terkunci" />}
                            </p>
                          </td>
                          <td className="py-2.5 px-3">
                            <p className="font-semibold text-[#0F1E17] dark:text-white">{r.namaPasien}</p>
                            <p className="text-[11px] font-mono text-[#55695E] dark:text-[#9BB2A5]">
                              {r.noRm || '-'} {r.isBayiSehat ? '· Bayi Sehat' : ''}
                            </p>
                          </td>
                          <td className="py-2.5 px-3">
                            <p className="text-[#0F1E17] dark:text-white">
                              {r.namaRuangan || '-'} {r.nomorKamar ? `· ${r.nomorKamar}` : ''}
                            </p>
                            <p className="text-[11px] text-[#55695E] dark:text-[#9BB2A5]">{r.namaDpjp || '-'}</p>
                          </td>
                          <td className="py-2.5 px-3 font-mono tabular-nums">
                            {r.statusKoding === 'Sudah' ? (
                              <div>
                                <p className="font-bold text-[#15803D] dark:text-[#34D399]">{r.icd10 || '-'}</p>
                                {r.icd9 && <p className="text-[11px] text-[#55695E] dark:text-[#9BB2A5]">ICD-9: {r.icd9}</p>}
                              </div>
                            ) : (
                              <span className="font-semibold text-amber-700 dark:text-amber-300">Belum Dicoding</span>
                            )}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono tabular-nums font-semibold text-[#0F1E17] dark:text-white whitespace-nowrap">
                            {formatRmMoney(r.tarifInacbg)}
                          </td>
                          <td className="py-2.5 px-3 whitespace-nowrap">
                            <span
                              className={`font-bold ${
                                r.statusAkhir === 'LENGKAP'
                                  ? 'text-[#15803D] dark:text-[#34D399]'
                                  : r.statusAkhir === 'PENDING'
                                    ? 'text-rose-600 dark:text-rose-400'
                                    : 'text-amber-700 dark:text-amber-300'
                              }`}
                            >
                              {r.statusAkhir}
                            </span>
                          </td>
                          <td className="py-2.5 px-3 text-right whitespace-nowrap">
                            <div className="inline-flex items-center gap-1.5">
                              {allowWrite && (
                                <button
                                  type="button"
                                  disabled={Boolean(lock)}
                                  onClick={() => setModalMode({ kind: 'inap', record: r })}
                                  className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-[11px] font-bold cursor-pointer disabled:opacity-40 ${
                                    r.statusKoding === 'Belum'
                                      ? 'bg-[#064E3B] dark:bg-[#15803D] text-white'
                                      : 'border border-[#DCE5DF] dark:border-[#243B31] text-[#0F1E17] dark:text-white hover:border-[#15803D]'
                                  }`}
                                >
                                  <Pencil className="w-3 h-3" />
                                  {r.statusKoding === 'Belum' ? 'Coding Sekarang' : 'Edit'}
                                </button>
                              )}
                              {allowDelete && (
                                <button
                                  type="button"
                                  disabled={Boolean(lock)}
                                  onClick={() =>
                                    setDeleteTarget({
                                      target: 'inap',
                                      ids: [r.id],
                                      title: 'Hapus Klaim Rawat Inap?',
                                      desc: `Data ${r.namaPasien} (${r.noSep}) akan dihapus permanen.`,
                                    })
                                  }
                                  aria-label={`Hapus ${r.namaPasien}`}
                                  className="p-1.5 rounded-xl border border-[#DCE5DF] dark:border-[#243B31] text-[#55695E] hover:text-rose-600 cursor-pointer disabled:opacity-40"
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
            ) : (
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-[#DCE5DF] dark:border-[#243B31] text-[11px] font-bold uppercase tracking-wider text-[#55695E] dark:text-[#9BB2A5]">
                    {allowDelete && <th className="py-3 px-3 w-8" />}
                    <th className="py-3 px-3">No. SEP / Tanggal</th>
                    <th className="py-3 px-3">Pasien / No. RM</th>
                    <th className="py-3 px-3">Poliklinik / IGD &amp; DPJP</th>
                    <th className="py-3 px-3">Koding ICD-10 / ICD-9</th>
                    <th className="py-3 px-3 text-right">Tarif INA-CBG</th>
                    <th className="py-3 px-3">Status</th>
                    <th className="py-3 px-3 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EEF3F0] dark:divide-[#1D2F27]">
                  {filteredJalan.length === 0 ? (
                    <tr>
                      <td colSpan={allowDelete ? 8 : 7} className="py-12 text-center text-[#55695E] dark:text-[#9BB2A5]">
                        {codingFilter === 'Belum'
                          ? 'Seluruh antrean Rawat Jalan & IGD pada filter ini sudah selesai dicoding.'
                          : 'Tidak ada data klaim Rawat Jalan & IGD sesuai filter.'}
                      </td>
                    </tr>
                  ) : (
                    filteredJalan.map((r: RmClaimJalan) => {
                      const lock = findActiveLockForPeriod(bundle.locks, 'CBGS_REGULER', r.periodYm);
                      return (
                        <tr
                          key={r.id}
                          className={`hover:bg-[#F7FAF8] dark:hover:bg-[#15241D] ${
                            r.masukRanapExcluded ? 'opacity-60' : ''
                          }`}
                        >
                          {allowDelete && (
                            <td className="py-2.5 px-3">
                              <input
                                type="checkbox"
                                disabled={Boolean(lock)}
                                checked={selectedIds.includes(r.id)}
                                onChange={() => toggleSelect(r.id)}
                                className="rounded accent-[#15803D]"
                              />
                            </td>
                          )}
                          <td className="py-2.5 px-3 whitespace-nowrap">
                            <p className="font-mono tabular-nums font-semibold text-[#0F1E17] dark:text-white">
                              {r.noSep}
                            </p>
                            <p className="text-[11px] font-mono text-[#55695E] dark:text-[#9BB2A5] flex items-center gap-1">
                              {r.tanggalRegistrasi || r.periodYm}
                              {r.isKonsulInternal ? ' · Konsul' : ''}
                              {lock && <Lock className="w-3 h-3 text-amber-600" />}
                            </p>
                          </td>
                          <td className="py-2.5 px-3">
                            <p className="font-semibold text-[#0F1E17] dark:text-white">{r.namaPasien}</p>
                            <p className="text-[11px] font-mono text-[#55695E] dark:text-[#9BB2A5]">
                              {r.noRm || '-'} {r.masukRanapExcluded ? '· Masuk Ranap (dikecualikan)' : ''}
                            </p>
                          </td>
                          <td className="py-2.5 px-3">
                            <p className="text-[#0F1E17] dark:text-white">{r.jenisLayanan}</p>
                            <p className="text-[11px] text-[#55695E] dark:text-[#9BB2A5]">{r.dpjp || '-'}</p>
                          </td>
                          <td className="py-2.5 px-3 font-mono tabular-nums">
                            {r.statusKoding === 'Sudah' ? (
                              <div>
                                <p className="font-bold text-[#15803D] dark:text-[#34D399]">{r.icd10 || '-'}</p>
                                {r.icd9 && <p className="text-[11px] text-[#55695E] dark:text-[#9BB2A5]">ICD-9: {r.icd9}</p>}
                              </div>
                            ) : (
                              <span className="font-semibold text-amber-700 dark:text-amber-300">Belum Dicoding</span>
                            )}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono tabular-nums font-semibold text-[#0F1E17] dark:text-white whitespace-nowrap">
                            {formatRmMoney(r.tarifInacbg)}
                          </td>
                          <td className="py-2.5 px-3 whitespace-nowrap">
                            <span
                              className={`font-bold ${
                                r.masukRanapExcluded
                                  ? 'text-[#55695E] dark:text-[#9BB2A5]'
                                  : r.statusAkhir === 'LENGKAP'
                                    ? 'text-[#15803D] dark:text-[#34D399]'
                                    : r.statusAkhir === 'PENDING'
                                      ? 'text-rose-600 dark:text-rose-400'
                                      : 'text-amber-700 dark:text-amber-300'
                              }`}
                            >
                              {r.masukRanapExcluded ? 'MASUK RANAP' : r.statusAkhir}
                            </span>
                          </td>
                          <td className="py-2.5 px-3 text-right whitespace-nowrap">
                            <div className="inline-flex items-center gap-1.5">
                              {allowWrite && (
                                <button
                                  type="button"
                                  disabled={Boolean(lock)}
                                  onClick={() => setModalMode({ kind: 'jalan', record: r })}
                                  className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-[11px] font-bold cursor-pointer disabled:opacity-40 ${
                                    r.statusKoding === 'Belum' && !r.masukRanapExcluded
                                      ? 'bg-[#064E3B] dark:bg-[#15803D] text-white'
                                      : 'border border-[#DCE5DF] dark:border-[#243B31] text-[#0F1E17] dark:text-white hover:border-[#15803D]'
                                  }`}
                                >
                                  <Pencil className="w-3 h-3" />
                                  {r.statusKoding === 'Belum' && !r.masukRanapExcluded ? 'Coding Sekarang' : 'Edit'}
                                </button>
                              )}
                              {allowDelete && (
                                <button
                                  type="button"
                                  disabled={Boolean(lock)}
                                  onClick={() =>
                                    setDeleteTarget({
                                      target: 'jalan',
                                      ids: [r.id],
                                      title: 'Hapus Klaim Rawat Jalan/IGD?',
                                      desc: `Data ${r.namaPasien} (${r.noSep}) akan dihapus permanen.`,
                                    })
                                  }
                                  className="p-1.5 rounded-xl border border-[#DCE5DF] dark:border-[#243B31] text-[#55695E] hover:text-rose-600 cursor-pointer disabled:opacity-40"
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
            )}
          </div>
        </div>
      )}

      {/* TAB 2: Pending Tahap 1 & Tahap 2 */}
      {tab === 'pending' && (
        <div className="bg-white dark:bg-[#111D18] border border-[#DCE5DF] dark:border-[#243B31] rounded-3xl overflow-hidden">
          <div className="p-4 border-b border-[#E6EEE9] dark:border-[#1E3129] flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center bg-[#F3F6F4] dark:bg-[#0B1410] p-1 rounded-2xl border border-[#DCE5DF] dark:border-[#243B31]">
              {(
                [
                  ['Tahap_1', 'Pending Tahap 1'],
                  ['Tahap_2', 'Pending Tahap 2'],
                ] as const
              ).map(([k, lbl]) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => setPendingStage(k)}
                  className={`px-3.5 py-1.5 rounded-xl text-xs font-bold cursor-pointer ${
                    pendingStage === k
                      ? 'bg-white dark:bg-[#182922] text-[#15803D] dark:text-[#34D399] shadow-xs'
                      : 'text-[#55695E] dark:text-[#9BB2A5]'
                  }`}
                >
                  {lbl}
                </button>
              ))}
            </div>

            <div className="relative flex items-center">
              <Search className="w-3.5 h-3.5 text-[#55695E] absolute left-3 pointer-events-none" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari SEP, alasan pending..."
                className="pl-8 pr-3 py-2 rounded-2xl bg-[#F3F6F4] dark:bg-[#0B1410] border border-[#DCE5DF] dark:border-[#243B31] text-xs text-[#0F1E17] dark:text-white w-56"
              />
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-[#DCE5DF] dark:border-[#243B31] text-[11px] font-bold uppercase tracking-wider text-[#55695E] dark:text-[#9BB2A5]">
                  <th className="py-3 px-3">No. SEP / Layanan</th>
                  <th className="py-3 px-3">Pasien &amp; Alasan Pending</th>
                  <th className="py-3 px-3">ICD Asal → Revisi</th>
                  <th className="py-3 px-3 text-right">Tarif Asal → Revisi</th>
                  <th className="py-3 px-3">Status Revisi</th>
                  <th className="py-3 px-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EEF3F0] dark:divide-[#1D2F27]">
                {filteredPending.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-12 text-center text-[#55695E] dark:text-[#9BB2A5]">
                      Tidak ada kasus Pending {pendingStage === 'Tahap_2' ? 'Tahap 2' : 'Tahap 1'} pada periode ini.
                    </td>
                  </tr>
                ) : (
                  filteredPending.map((p) => {
                    const scope = p.tahap === 'Tahap_2' ? 'PENDING_2' : 'PENDING_1';
                    const lock = findActiveLockForPeriod(bundle.locks, scope, p.periodYm);
                    return (
                      <tr key={p.id} className="hover:bg-[#F7FAF8] dark:hover:bg-[#15241D]">
                        <td className="py-3 px-3 whitespace-nowrap">
                          <p className="font-mono font-semibold text-[#0F1E17] dark:text-white">{p.noSep}</p>
                          <p className="text-[11px] text-[#55695E] dark:text-[#9BB2A5]">
                            {p.jenisLayanan} · {p.periodYm}
                          </p>
                        </td>
                        <td className="py-3 px-3 max-w-xs">
                          <p className="font-semibold text-[#0F1E17] dark:text-white">{p.namaPasien}</p>
                          <p className="text-[11px] text-[#55695E] dark:text-[#9BB2A5] mt-0.5">{p.alasanPending || '-'}</p>
                        </td>
                        <td className="py-3 px-3 font-mono tabular-nums">
                          <p className="text-[#55695E] dark:text-[#9BB2A5]">{p.icd10Asal || '-'}</p>
                          <p className={p.icd10 ? 'font-bold text-[#15803D] dark:text-[#34D399]' : 'font-semibold text-amber-700 dark:text-amber-300'}>
                            → {p.icd10 || 'Belum Dicoding'}
                            {p.icd9 ? ` (${p.icd9})` : ''}
                          </p>
                        </td>
                        <td className="py-3 px-3 text-right font-mono tabular-nums whitespace-nowrap">
                          <p className="text-[#55695E] dark:text-[#9BB2A5]">{formatRmMoney(p.tarifAsal)}</p>
                          <p className="font-bold text-[#0F1E17] dark:text-white">→ {formatRmMoney(p.tarifInacbg)}</p>
                        </td>
                        <td className="py-3 px-3 text-[11px] font-bold">
                          <span
                            className={
                              p.selesaiRevisi
                                ? 'text-[#15803D] dark:text-[#34D399]'
                                : 'text-amber-700 dark:text-amber-300'
                            }
                          >
                            {p.statusRevisi || 'Menunggu Revisi'}
                          </span>
                        </td>
                        <td className="py-3 px-3 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5">
                            {allowWrite && (
                              <button
                                type="button"
                                disabled={Boolean(lock)}
                                onClick={() =>
                                  setModalMode({ kind: 'pending', record: p, defaultStage: p.tahap })
                                }
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-[#064E3B] dark:bg-[#15803D] text-white text-[11px] font-bold cursor-pointer disabled:opacity-40"
                              >
                                <Pencil className="w-3 h-3" />
                                {p.statusKoding === 'Belum' ? 'Coding Revisi' : 'Edit'}
                              </button>
                            )}
                            {allowWrite && p.tahap === 'Tahap_1' && !p.selesaiRevisi && (
                              <button
                                type="button"
                                title="Eskalasi ke Pending Tahap 2 (riwayat Tahap 1 tetap tersimpan)"
                                onClick={() => void handleEscalatePending(p)}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border border-[#DCE5DF] dark:border-[#243B31] text-[#0F1E17] dark:text-white text-[11px] font-semibold hover:border-amber-500 cursor-pointer"
                              >
                                <ArrowUpRight className="w-3 h-3" />
                                T2
                              </button>
                            )}
                            {allowDelete && (
                              <button
                                type="button"
                                disabled={Boolean(lock)}
                                onClick={() =>
                                  setDeleteTarget({
                                    target: 'pending',
                                    ids: [p.id],
                                    title: 'Hapus Kasus Pending?',
                                    desc: `Data Pending ${p.namaPasien} (${p.noSep}) akan dihapus.`,
                                  })
                                }
                                className="p-1.5 rounded-xl border border-[#DCE5DF] dark:border-[#243B31] text-[#55695E] hover:text-rose-600 cursor-pointer disabled:opacity-40"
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
      )}

      {/* TAB 3: Import Cerdas */}
      {tab === 'import' && (
        <RmImportPanel
          master={master}
          locks={bundle.locks}
          canWrite={allowWrite}
          onExecuteImport={handleExecuteImport}
        />
      )}

      {/* TAB 4: Kunci Periode */}
      {tab === 'locks' && (
        <RmLockPanel
          locks={bundle.locks}
          canManage={allowLocks}
          onUpsertLock={handleUpsertLock}
          onToggleLock={handleToggleLock}
          onDeleteLock={handleDeleteLock}
        />
      )}

      {/* TAB 5: Analitik Koding */}
      {tab === 'analitik' && (
        <RmAnalyticsPanel
          inap={scopedInap}
          jalan={scopedJalan}
          pending={scopedPending}
          darkMode={isDark}
        />
      )}

      {/* Modals */}
      <RmClaimModal
        mode={modalMode}
        master={master}
        locks={bundle.locks}
        onClose={() => setModalMode(null)}
        onSaveInap={handleSaveInap}
        onSaveJalan={handleSaveJalan}
        onSavePending={handleSavePending}
      />

      <RmDeleteConfirmModal
        open={Boolean(deleteTarget)}
        title={deleteTarget?.title || ''}
        description={deleteTarget?.desc || ''}
        busy={deleting}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
      />
    </div>
  );
}
