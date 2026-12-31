import { FormEvent, useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  BarChart3,
  ClipboardList,
  Droplets,
  FileText,
  PackagePlus,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Settings2,
  Trash2,
} from 'lucide-react';
import type {
  BdrsBagStatus,
  BdrsBloodBag,
  BdrsBootstrapBundle,
  BdrsComponentItem,
  BdrsLowStockAlert,
  BdrsRequest,
  BdrsRequestStatus,
  BdrsSettings,
  BloodGroup,
  MasterDataBundle,
  RhesusType,
  UserProfile,
} from '../shared/types';
import {
  addDaysIso,
  BDRS_BAG_STATUSES,
  BDRS_REQUEST_STATUSES,
  BDRS_STAFF_LIST,
  BLOOD_GROUPS,
  countAvailableByBloodGroup,
  daysUntilExpiry,
  formatRupiah,
  getComponentShelfLifeDays,
  getComponentVolumeDefault,
  getEffectiveBagStatus,
  getTodayIsoLocal,
  RHESUS_OPTIONS,
} from '../shared/bdrs';
import { formatDmy, normalizeIsoDate } from '../shared/dateUtils';
import { apiFetch } from '../lib/api';
import { BdrsRequestModal } from './BdrsRequestModal';
import { BdrsAnalyticsPanel } from './BdrsAnalyticsPanel';
import { BdrsReportPanel } from './BdrsReportPanel';
import { IndoDateInput } from './IndoDateInput';

import { MODULE_SUB_TABS } from '../shared/moduleNav';
import { EmptySubTabsState, SubTabKeepAlive } from './OpenSubTabsBar';

type BdrsTab = 'permintaan' | 'stok' | 'restok' | 'rekap' | 'laporan' | 'pengaturan';

interface BdrsViewProps {
  user: UserProfile;
  master: MasterDataBundle;
  isDark: boolean;
  onToast: (msg: string, type?: 'success' | 'error' | 'info') => void;
  refreshTrigger?: number;
  externalActiveSubTab?: string | null;
  externalOpenSubTabs?: string[];
  onExternalSubTabChange?: (tab: string) => void;
}

const REQUEST_STATUS_COLORS: Record<BdrsRequestStatus, string> = {
  Menunggu: 'text-amber-700 dark:text-amber-300',
  'Pemeriksaan Crossmatch': 'text-sky-700 dark:text-sky-300',
  'Siap Diambil': 'text-emerald-700 dark:text-emerald-300',
  Terpenuhi: 'text-[#064E3B] dark:text-emerald-200 font-semibold',
  Dibatalkan: 'text-rose-700 dark:text-rose-300',
};

export function BdrsView({
  user,
  master,
  isDark,
  onToast,
  refreshTrigger = 0,
  externalActiveSubTab,
  externalOpenSubTabs,
  onExternalSubTabChange,
}: BdrsViewProps) {
  const [localActiveTab, setLocalActiveTab] = useState<BdrsTab>('permintaan');
  const isSubTabControlled =
    externalOpenSubTabs !== undefined && onExternalSubTabChange !== undefined;
  const activeTab = (
    isSubTabControlled ? (externalActiveSubTab ?? null) : localActiveTab
  ) as BdrsTab | null;
  const openTabs = isSubTabControlled ? externalOpenSubTabs : [localActiveTab];
  const setActiveTab = (next: BdrsTab) => {
    if (isSubTabControlled) onExternalSubTabChange(next);
    else setLocalActiveTab(next);
  };
  const [bundle, setBundle] = useState<BdrsBootstrapBundle | null>(null);
  const [alerts, setAlerts] = useState<BdrsLowStockAlert[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');

  // Permintaan state
  const [reqSearch, setReqSearch] = useState('');
  const [reqStatusFilter, setReqStatusFilter] = useState<'ALL' | BdrsRequestStatus>('ALL');
  const [reqModalOpen, setReqModalOpen] = useState(false);
  const [editingReq, setEditingReq] = useState<BdrsRequest | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  // Stok state
  const [bagSearch, setBagSearch] = useState('');
  const [bagGolFilter, setBagGolFilter] = useState<'ALL' | BloodGroup>('ALL');
  const [bagStatusFilter, setBagStatusFilter] = useState<'ALL' | BdrsBagStatus>('Tersedia');
  const [manualBagNo, setManualBagNo] = useState('');
  const [manualGol, setManualGol] = useState<BloodGroup>('O');
  const [manualRhesus, setManualRhesus] = useState<RhesusType>('Positif (+)');
  const [manualKomp, setManualKomp] = useState('PRC');
  const [manualExpDmy, setManualExpDmy] = useState(formatDmy(addDaysIso(getTodayIsoLocal(), 35)));
  const [showAddBag, setShowAddBag] = useState(false);
  const [confirmDeleteBagId, setConfirmDeleteBagId] = useState<string | null>(null);

  // Restok form state
  const [rstTglDmy, setRstTglDmy] = useState(formatDmy(getTodayIsoLocal()));
  const [rstUtd, setRstUtd] = useState('');
  const [rstBa, setRstBa] = useState('');
  const [rstGol, setRstGol] = useState<BloodGroup>('O');
  const [rstRhesus, setRstRhesus] = useState<RhesusType>('Positif (+)');
  const [rstKomp, setRstKomp] = useState('PRC');
  const [rstQty, setRstQty] = useState(5);
  const [rstVolume, setRstVolume] = useState(250);
  const [rstSadapDmy, setRstSadapDmy] = useState(formatDmy(getTodayIsoLocal()));
  const [rstExpDmy, setRstExpDmy] = useState(formatDmy(addDaysIso(getTodayIsoLocal(), 35)));
  const [rstBagNos, setRstBagNos] = useState('');
  const [rstPetugas, setRstPetugas] = useState(user.namaLengkap);
  const [rstKet, setRstKet] = useState('Droping Rutin UTD PMI');
  const [rstSaving, setRstSaving] = useState(false);

  // Settings draft state
  const [settingsDraft, setSettingsDraft] = useState<BdrsSettings | null>(null);
  const [compDraft, setCompDraft] = useState<BdrsComponentItem[]>([]);
  const [settingsSaving, setSettingsSaving] = useState(false);

  const canManage =
    user.role === 'SUPER_ADMIN' ||
    user.role === 'MANAJEMEN' ||
    (user.unitCode === 'BDR' && user.role === 'KEPALA_UNIT');

  const bdrsStaffNames = useMemo(() => {
    const fromMaster = master.staffList.filter((s) => s.unitCode === 'BDR' && s.statusAktif).map((s) => s.nama);
    return Array.from(new Set([...fromMaster, ...BDRS_STAFF_LIST]));
  }, [master.staffList]);

  const loadBdrs = useCallback(async () => {
    setLoading(true);
    setErrorMsg('');
    try {
      const res = await apiFetch<{ bdrs: BdrsBootstrapBundle; lowStockAlerts: BdrsLowStockAlert[] }>(
        '/api/bdrs/bootstrap'
      );
      setBundle(res.bdrs);
      setAlerts(res.lowStockAlerts || []);
      setSettingsDraft({ ...res.bdrs.settings });
      setCompDraft(res.bdrs.components.map((c) => ({ ...c })));
      if (!rstUtd && res.bdrs.utdSources[0]) setRstUtd(res.bdrs.utdSources[0].nama);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal memuat data BDRS.');
    } finally {
      setLoading(false);
    }
  }, [rstUtd]);

  useEffect(() => {
    void loadBdrs();
  }, [loadBdrs, refreshTrigger]);

  const availByGroup = useMemo(
    () => (bundle ? countAvailableByBloodGroup(bundle.bags) : { A: 0, B: 0, AB: 0, O: 0 }),
    [bundle]
  );

  const filteredRequests = useMemo(() => {
    if (!bundle) return [];
    const q = reqSearch.trim().toLowerCase();
    return bundle.requests.filter((r) => {
      if (reqStatusFilter !== 'ALL' && r.status !== reqStatusFilter) return false;
      if (!q) return true;
      return (
        r.namaPasien.toLowerCase().includes(q) ||
        r.noRm.toLowerCase().includes(q) ||
        r.id.toLowerCase().includes(q) ||
        r.kantongDiberikan.toLowerCase().includes(q) ||
        r.ruangan.toLowerCase().includes(q)
      );
    });
  }, [bundle, reqSearch, reqStatusFilter]);

  const filteredBags = useMemo(() => {
    if (!bundle) return [];
    const today = getTodayIsoLocal();
    const q = bagSearch.trim().toLowerCase();
    return bundle.bags
      .map((b) => ({ ...b, effectiveStatus: getEffectiveBagStatus(b, today), daysLeft: daysUntilExpiry(b.tglKadaluarsa, today) }))
      .filter((b) => {
        if (bagGolFilter !== 'ALL' && b.golDarah !== bagGolFilter) return false;
        if (bagStatusFilter !== 'ALL' && b.effectiveStatus !== bagStatusFilter) return false;
        if (!q) return true;
        return (
          b.noKantong.toLowerCase().includes(q) ||
          b.komponen.toLowerCase().includes(q) ||
          b.asalUtd.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => a.tglKadaluarsa.localeCompare(b.tglKadaluarsa));
  }, [bundle, bagSearch, bagGolFilter, bagStatusFilter]);

  const handleQuickFefoFulfill = async (req: BdrsRequest) => {
    try {
      const res = await apiFetch<{ bdrs: BdrsBootstrapBundle; lowStockAlerts: BdrsLowStockAlert[]; message?: string }>(
        `/api/bdrs/requests/${encodeURIComponent(req.id)}`,
        { method: 'PUT', body: JSON.stringify({ status: 'Terpenuhi' }) }
      );
      setBundle(res.bdrs);
      setAlerts(res.lowStockAlerts || []);
      onToast(res.message || 'Permintaan terpenuhi dengan FEFO.');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Gagal memproses FEFO.', 'error');
    }
  };

  const handleDeleteRequest = async (id: string) => {
    try {
      const res = await apiFetch<{ bdrs: BdrsBootstrapBundle; lowStockAlerts: BdrsLowStockAlert[]; message?: string }>(
        `/api/bdrs/requests/${encodeURIComponent(id)}`,
        { method: 'DELETE' }
      );
      setBundle(res.bdrs);
      setAlerts(res.lowStockAlerts || []);
      setConfirmDeleteId(null);
      onToast(res.message || 'Permintaan dihapus.');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Gagal menghapus permintaan.', 'error');
    }
  };

  const handleRestockSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const tglRestok = normalizeIsoDate(rstTglDmy);
    const tglSadap = normalizeIsoDate(rstSadapDmy);
    const tglKadaluarsa = normalizeIsoDate(rstExpDmy);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(tglRestok) || !/^\d{4}-\d{2}-\d{2}$/.test(tglKadaluarsa)) {
      onToast('Format tanggal restok dan kadaluarsa harus dd/mm/yyyy.', 'error');
      return;
    }
    setRstSaving(true);
    try {
      const res = await apiFetch<{ bdrs: BdrsBootstrapBundle; lowStockAlerts: BdrsLowStockAlert[]; message?: string }>(
        '/api/bdrs/restocks',
        {
          method: 'POST',
          body: JSON.stringify({
            tglRestok,
            namaUtd: rstUtd,
            noBeritaAcara: rstBa.trim() || '-',
            golDarah: rstGol,
            rhesus: rstRhesus,
            komponen: rstKomp,
            jumlahKantong: rstQty,
            volumeMl: rstVolume,
            tglSadap,
            tglKadaluarsa,
            daftarNoKantong: rstBagNos,
            petugasPenerima: rstPetugas,
            keterangan: rstKet,
          }),
        }
      );
      setBundle(res.bdrs);
      setAlerts(res.lowStockAlerts || []);
      setRstBa('');
      setRstBagNos('');
      onToast(res.message || 'Restok darah berhasil dicatat.');
      setActiveTab('stok');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Gagal menyimpan restok.', 'error');
    } finally {
      setRstSaving(false);
    }
  };

  const handleAddManualBag = async (e: FormEvent) => {
    e.preventDefault();
    const expIso = normalizeIsoDate(manualExpDmy);
    if (!manualBagNo.trim() || !/^\d{4}-\d{2}-\d{2}$/.test(expIso)) {
      onToast('Nomor kantong dan tanggal kadaluarsa (dd/mm/yyyy) wajib valid.', 'error');
      return;
    }
    try {
      const res = await apiFetch<{ bdrs: BdrsBootstrapBundle; lowStockAlerts: BdrsLowStockAlert[] }>(
        '/api/bdrs/bags',
        {
          method: 'POST',
          body: JSON.stringify({
            noKantong: manualBagNo.trim().toUpperCase(),
            golDarah: manualGol,
            rhesus: manualRhesus,
            komponen: manualKomp,
            volumeMl: getComponentVolumeDefault(manualKomp, bundle?.components),
            tglSadap: getTodayIsoLocal(),
            tglKadaluarsa: expIso,
            asalUtd: bundle?.utdSources[0]?.nama || 'UTD PMI Kabupaten Karawang',
            statusKantong: 'Tersedia',
          }),
        }
      );
      setBundle(res.bdrs);
      setAlerts(res.lowStockAlerts || []);
      setManualBagNo('');
      setShowAddBag(false);
      onToast('Kantong darah berhasil ditambahkan.');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Gagal menambah kantong.', 'error');
    }
  };

  const handleUpdateBagStatus = async (bag: BdrsBloodBag, statusKantong: BdrsBagStatus) => {
    try {
      const res = await apiFetch<{ bdrs: BdrsBootstrapBundle; lowStockAlerts: BdrsLowStockAlert[] }>(
        `/api/bdrs/bags/${encodeURIComponent(bag.id)}`,
        { method: 'PUT', body: JSON.stringify({ statusKantong }) }
      );
      setBundle(res.bdrs);
      setAlerts(res.lowStockAlerts || []);
      onToast(`Status kantong ${bag.noKantong} diubah menjadi ${statusKantong}.`);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Gagal mengubah status kantong.', 'error');
    }
  };

  const handleDeleteBag = async (id: string) => {
    try {
      const res = await apiFetch<{ bdrs: BdrsBootstrapBundle; lowStockAlerts: BdrsLowStockAlert[] }>(
        `/api/bdrs/bags/${encodeURIComponent(id)}`,
        { method: 'DELETE' }
      );
      setBundle(res.bdrs);
      setAlerts(res.lowStockAlerts || []);
      setConfirmDeleteBagId(null);
      onToast('Kantong dihapus dari inventaris.');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Gagal menghapus kantong.', 'error');
    }
  };

  const handleSaveSettings = async (e: FormEvent) => {
    e.preventDefault();
    if (!settingsDraft) return;
    setSettingsSaving(true);
    try {
      const res = await apiFetch<{ bdrs: BdrsBootstrapBundle; lowStockAlerts: BdrsLowStockAlert[]; message?: string }>(
        '/api/bdrs/settings',
        {
          method: 'PUT',
          body: JSON.stringify({ ...settingsDraft, components: compDraft }),
        }
      );
      setBundle(res.bdrs);
      setAlerts(res.lowStockAlerts || []);
      setSettingsDraft({ ...res.bdrs.settings });
      setCompDraft(res.bdrs.components.map((c) => ({ ...c })));
      onToast(res.message || 'Pengaturan BDRS berhasil disimpan.');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Gagal menyimpan pengaturan.', 'error');
    } finally {
      setSettingsSaving(false);
    }
  };

  if (loading && !bundle) {
    return (
      <div className="space-y-4">
        <div className="h-20 bg-white dark:bg-[#111D18] border border-[#DCE5DF] dark:border-[#243B31] rounded-xl animate-pulse" />
        <div className="h-64 bg-white dark:bg-[#111D18] border border-[#DCE5DF] dark:border-[#243B31] rounded-xl animate-pulse" />
      </div>
    );
  }

  if (errorMsg && !bundle) {
    return (
      <div className="bg-white dark:bg-[#111D18] border border-rose-200 dark:border-rose-900 rounded-xl p-6 text-center space-y-3">
        <AlertTriangle className="w-7 h-7 text-rose-600 mx-auto" />
        <h2 className="text-base font-semibold text-[#0F1E17] dark:text-white">Modul BDRS belum siap</h2>
        <p className="text-sm text-[#556B60] dark:text-[#98B2A5] max-w-xl mx-auto">{errorMsg}</p>
        <button
          type="button"
          onClick={() => void loadBdrs()}
          className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-[#064E3B] hover:bg-[#15803D] rounded-lg"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          Coba Muat Ulang
        </button>
      </div>
    );
  }

  if (!bundle) return null;

  const tabs: Array<{ key: BdrsTab; label: string; icon: typeof Droplets }> = [
    { key: 'permintaan', label: 'Permintaan & Crossmatch', icon: ClipboardList },
    { key: 'stok', label: 'Stok Kantong (FEFO)', icon: Droplets },
    { key: 'restok', label: 'Restok UTD PMI', icon: PackagePlus },
    { key: 'rekap', label: 'Rekap & Keuangan', icon: BarChart3 },
    { key: 'laporan', label: 'Laporan PDF / PPTX', icon: FileText },
    { key: 'pengaturan', label: 'Pengaturan & Master', icon: Settings2 },
  ];

  return (
    <div className="space-y-5">
      {/* Header & Ringkasan Stok A/B/AB/O */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-[#0F1E17] dark:text-white">
            Bank Darah Rumah Sakit (BDRS)
          </h1>
          <p className="text-xs text-[#556B60] dark:text-[#98B2A5] mt-1">
            Permintaan darah & crossmatch · Inventaris FEFO · Restok UTD PMI · Rekap keuangan
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => void loadBdrs()}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium bg-white dark:bg-[#111D18] border border-[#DCE5DF] dark:border-[#243B31] rounded-lg hover:bg-[#EDF3EF] dark:hover:bg-[#1A2C24]"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Muat Ulang
          </button>
          <button
            type="button"
            onClick={() => {
              setEditingReq(null);
              setReqModalOpen(true);
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#064E3B] hover:bg-[#15803D] rounded-lg whitespace-nowrap shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
            Input Permintaan
          </button>
        </div>
      </div>

      {/* Live Blood Group Availability Strip */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {BLOOD_GROUPS.map((gol) => {
          const min =
            gol === 'A'
              ? bundle.settings.minStokA
              : gol === 'B'
                ? bundle.settings.minStokB
                : gol === 'AB'
                  ? bundle.settings.minStokAb
                  : bundle.settings.minStokO;
          const avail = availByGroup[gol];
          const isLow = avail < min;
          return (
            <div
              key={gol}
              className={`bg-white dark:bg-[#111D18] border rounded-xl p-3.5 ${
                isLow ? 'border-rose-300 dark:border-rose-800' : 'border-[#DCE5DF] dark:border-[#243B31]'
              }`}
            >
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-[#0F1E17] dark:text-white">Golongan {gol}</span>
                <span className={isLow ? 'text-rose-700 dark:text-rose-300 font-medium' : 'text-emerald-700 dark:text-emerald-300'}>
                  {isLow ? 'Stok Kritis' : 'Aman'}
                </span>
              </div>
              <div className="text-2xl font-bold font-mono tabular-nums text-[#0F1E17] dark:text-white mt-1">
                {avail} <span className="text-xs font-normal text-[#556B60] dark:text-[#98B2A5]">kolf</span>
              </div>
              <div className="text-[11px] font-mono tabular-nums text-[#556B60] dark:text-[#98B2A5]">
                Batas minimum: {min} kolf
              </div>
            </div>
          );
        })}
      </div>

      {alerts.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-2 bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900 rounded-xl px-4 py-2.5 text-xs text-amber-900 dark:text-amber-200">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>
              Peringatan stok minimum:{' '}
              {alerts.map((a) => `Gol ${a.golDarah} (${a.available}/${a.minimum})`).join(' · ')}
            </span>
          </div>
          <button
            type="button"
            onClick={() => setActiveTab('restok')}
            className="font-semibold underline hover:opacity-80 whitespace-nowrap"
          >
            Catat Restok PMI
          </button>
        </div>
      )}

      {/* Segmented Sub-Tab Controls (hidden when controlled by sidebar + OpenSubTabsBar) */}
      {!isSubTabControlled && (
        <div className="flex items-center gap-1 p-1 bg-[#EBF1ED] dark:bg-[#13211B] rounded-xl overflow-x-auto">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => setActiveTab(tab.key)}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-white dark:bg-[#1D3128] text-[#064E3B] dark:text-emerald-200 shadow-sm'
                    : 'text-[#4B6156] dark:text-[#98B2A5] hover:text-[#0F1E17] dark:hover:text-white'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {tab.label}
              </button>
            );
          })}
        </div>
      )}

      {isSubTabControlled && openTabs.length === 0 && (
        <EmptySubTabsState
          moduleName="Bank Darah Rumah Sakit (BDRS)"
          tabs={MODULE_SUB_TABS.bdrs}
          onOpen={(k) => setActiveTab(k as BdrsTab)}
        />
      )}

      {/* TAB 1: PERMINTAAN & CROSSMATCH */}
      <SubTabKeepAlive tabKey="permintaan" activeKey={activeTab} openKeys={openTabs}>
        <div className="bg-white dark:bg-[#111D18] border border-[#DCE5DF] dark:border-[#243B31] rounded-xl overflow-hidden">
          <div className="p-4 border-b border-[#E2E9E5] dark:border-[#22362D] flex flex-wrap items-center justify-between gap-3">
            <div className="relative flex-1 min-w-[220px] max-w-sm">
              <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-[#6B8276]" />
              <input
                value={reqSearch}
                onChange={(e) => setReqSearch(e.target.value)}
                placeholder="Cari pasien, No. RM, no. kantong..."
                className="w-full pl-9 pr-3 py-2 text-xs bg-[#F6F9F7] dark:bg-[#16261F] border border-[#DCE5DF] dark:border-[#243B31] rounded-lg"
              />
            </div>
            <select
              value={reqStatusFilter}
              onChange={(e) => setReqStatusFilter(e.target.value as 'ALL' | BdrsRequestStatus)}
              className="px-3 py-2 text-xs bg-[#F6F9F7] dark:bg-[#16261F] border border-[#DCE5DF] dark:border-[#243B31] rounded-lg"
            >
              <option value="ALL">Semua Status ({bundle.requests.length})</option>
              {BDRS_REQUEST_STATUSES.map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="bg-[#F6F9F7] dark:bg-[#16261F] text-[#3A4F44] dark:text-[#B9CEC3] border-b border-[#DCE5DF] dark:border-[#243B31]">
                  <th className="text-left px-3 py-2.5 font-semibold whitespace-nowrap">Tanggal / ID</th>
                  <th className="text-left px-3 py-2.5 font-semibold whitespace-nowrap">Pasien / Ruangan</th>
                  <th className="text-left px-3 py-2.5 font-semibold whitespace-nowrap">Permintaan</th>
                  <th className="text-left px-3 py-2.5 font-semibold whitespace-nowrap">Crossmatch / Kantong</th>
                  <th className="text-left px-3 py-2.5 font-semibold whitespace-nowrap">Status</th>
                  <th className="text-right px-3 py-2.5 font-semibold whitespace-nowrap">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E9F0EC] dark:divide-[#1D2F27]">
                {filteredRequests.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-10 text-center text-[#556B60] dark:text-[#98B2A5]">
                      Belum ada data permintaan darah yang cocok.
                    </td>
                  </tr>
                ) : (
                  filteredRequests.map((req) => (
                    <tr key={req.id} className="hover:bg-[#F6F9F7] dark:hover:bg-[#16261F]/70">
                      <td className="px-3 py-3 whitespace-nowrap">
                        <div className="font-mono font-semibold text-[#0F1E17] dark:text-white">{req.id}</div>
                        <div className="text-[11px] font-mono tabular-nums text-[#556B60] dark:text-[#98B2A5]">
                          {formatDmy(req.tglPermintaan)}
                        </div>
                      </td>
                      <td className="px-3 py-3">
                        <div className="font-medium text-[#0F1E17] dark:text-white">{req.namaPasien}</div>
                        <div className="text-[11px] text-[#556B60] dark:text-[#98B2A5]">
                          {req.noRm || '-'} · {req.ruangan || '-'}
                        </div>
                        <div className="text-[11px] text-[#6B8276] dark:text-[#829D90]">
                          {req.dokterPengirim || '-'} {req.hbPasien ? `· Hb ${req.hbPasien} g/dL` : ''}
                        </div>
                      </td>
                      <td className="px-3 py-3 whitespace-nowrap">
                        <div className="font-semibold text-[#0F1E17] dark:text-white">
                          {req.golDarah} {req.rhesus === 'Positif (+)' ? 'Rh+' : 'Rh-'} · {req.komponen}
                        </div>
                        <div className="text-[11px] font-mono tabular-nums text-[#556B60] dark:text-[#98B2A5]">
                          {req.jumlahKantong} kolf
                        </div>
                      </td>
                      <td className="px-3 py-3">
                        <div className="text-[11px] text-[#3A4F44] dark:text-[#C5D8CE] max-w-[230px] truncate" title={req.hasilCrossmatch}>
                          {req.hasilCrossmatch || '-'}
                        </div>
                        <div className="text-[11px] font-mono text-[#064E3B] dark:text-emerald-300 mt-0.5">
                          {req.kantongDiberikan || 'Belum dialokasikan'}
                        </div>
                      </td>
                      <td className="px-3 py-3 whitespace-nowrap">
                        <span className={REQUEST_STATUS_COLORS[req.status]}>{req.status}</span>
                        <div className="text-[11px] text-[#6B8276] dark:text-[#829D90] mt-0.5">
                          {req.petugasPemeriksa || '-'}
                        </div>
                      </td>
                      <td className="px-3 py-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          {req.status !== 'Terpenuhi' && req.status !== 'Dibatalkan' && (
                            <button
                              type="button"
                              onClick={() => void handleQuickFefoFulfill(req)}
                              className="px-2.5 py-1.5 text-[11px] font-semibold text-white bg-[#15803D] hover:bg-[#166534] rounded-md"
                            >
                              Penuhi FEFO
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => {
                              setEditingReq(req);
                              setReqModalOpen(true);
                            }}
                            aria-label={`Edit ${req.id}`}
                            className="p-1.5 rounded-md border border-[#DCE5DF] dark:border-[#243B31] hover:bg-[#EDF3EF] dark:hover:bg-[#1A2C24]"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          {canManage &&
                            (confirmDeleteId === req.id ? (
                              <div className="inline-flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => void handleDeleteRequest(req.id)}
                                  className="px-2 py-1 text-[11px] font-semibold text-white bg-rose-600 rounded"
                                >
                                  Hapus
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteId(null)}
                                  className="px-2 py-1 text-[11px] border border-[#DCE5DF] dark:border-[#243B31] rounded"
                                >
                                  Batal
                                </button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(req.id)}
                                aria-label={`Hapus ${req.id}`}
                                className="p-1.5 rounded-md text-rose-600 border border-rose-200 dark:border-rose-900 hover:bg-rose-50 dark:hover:bg-rose-950/30"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            ))}
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </SubTabKeepAlive>

      {/* TAB 2: STOK KANTONG (FEFO) */}
      <SubTabKeepAlive tabKey="stok" activeKey={activeTab} openKeys={openTabs}>
        <div className="space-y-4">
          <div className="bg-white dark:bg-[#111D18] border border-[#DCE5DF] dark:border-[#243B31] rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2.5 flex-1">
              <div className="relative min-w-[200px] flex-1 max-w-xs">
                <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-[#6B8276]" />
                <input
                  value={bagSearch}
                  onChange={(e) => setBagSearch(e.target.value)}
                  placeholder="Cari no. kantong / UTD..."
                  className="w-full pl-9 pr-3 py-2 text-xs bg-[#F6F9F7] dark:bg-[#16261F] border border-[#DCE5DF] dark:border-[#243B31] rounded-lg"
                />
              </div>
              <select
                value={bagGolFilter}
                onChange={(e) => setBagGolFilter(e.target.value as 'ALL' | BloodGroup)}
                className="px-3 py-2 text-xs bg-[#F6F9F7] dark:bg-[#16261F] border border-[#DCE5DF] dark:border-[#243B31] rounded-lg"
              >
                <option value="ALL">Semua Gol</option>
                {BLOOD_GROUPS.map((g) => (
                  <option key={g} value={g}>Gol {g}</option>
                ))}
              </select>
              <select
                value={bagStatusFilter}
                onChange={(e) => setBagStatusFilter(e.target.value as 'ALL' | BdrsBagStatus)}
                className="px-3 py-2 text-xs bg-[#F6F9F7] dark:bg-[#16261F] border border-[#DCE5DF] dark:border-[#243B31] rounded-lg"
              >
                <option value="ALL">Semua Status</option>
                {BDRS_BAG_STATUSES.map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
            </div>
            <button
              type="button"
              onClick={() => setShowAddBag((v) => !v)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#064E3B] dark:text-emerald-200 bg-[#E6F4EC] dark:bg-[#173A2B] rounded-lg hover:opacity-90"
            >
              <Plus className="w-3.5 h-3.5" />
              Tambah Kantong Manual
            </button>
          </div>

          {showAddBag && (
            <form
              onSubmit={handleAddManualBag}
              className="bg-white dark:bg-[#111D18] border border-[#DCE5DF] dark:border-[#243B31] rounded-xl p-4 grid grid-cols-1 sm:grid-cols-6 gap-3 items-end"
            >
              <div className="sm:col-span-2">
                <label className="block text-xs mb-1">No. Kantong</label>
                <input
                  required
                  value={manualBagNo}
                  onChange={(e) => setManualBagNo(e.target.value)}
                  placeholder="KTG-O099"
                  className="w-full px-3 py-2 text-xs font-mono bg-[#F6F9F7] dark:bg-[#16261F] border border-[#DCE5DF] dark:border-[#243B31] rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs mb-1">Golongan</label>
                <select
                  value={manualGol}
                  onChange={(e) => setManualGol(e.target.value as BloodGroup)}
                  className="w-full px-2.5 py-2 text-xs bg-[#F6F9F7] dark:bg-[#16261F] border border-[#DCE5DF] dark:border-[#243B31] rounded-lg"
                >
                  {BLOOD_GROUPS.map((g) => <option key={g} value={g}>{g}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-xs mb-1">Rhesus</label>
                <select
                  value={manualRhesus}
                  onChange={(e) => setManualRhesus(e.target.value as RhesusType)}
                  className="w-full px-2.5 py-2 text-xs bg-[#F6F9F7] dark:bg-[#16261F] border border-[#DCE5DF] dark:border-[#243B31] rounded-lg"
                >
                  {RHESUS_OPTIONS.map((r) => <option key={r} value={r}>{r}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-xs mb-1">Komponen</label>
                <select
                  value={manualKomp}
                  onChange={(e) => {
                    const code = e.target.value;
                    setManualKomp(code);
                    setManualExpDmy(formatDmy(addDaysIso(getTodayIsoLocal(), getComponentShelfLifeDays(code, bundle.components))));
                  }}
                  className="w-full px-2.5 py-2 text-xs bg-[#F6F9F7] dark:bg-[#16261F] border border-[#DCE5DF] dark:border-[#243B31] rounded-lg"
                >
                  {bundle.components.map((c) => <option key={c.kode} value={c.kode}>{c.kode}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-xs mb-1">Kadaluarsa</label>
                <IndoDateInput value={manualExpDmy} onChange={setManualExpDmy} />
              </div>
              <div className="sm:col-span-6 flex justify-end gap-2">
                <button type="button" onClick={() => setShowAddBag(false)} className="px-3 py-1.5 text-xs border border-[#DCE5DF] dark:border-[#243B31] rounded-lg">
                  Batal
                </button>
                <button type="submit" className="px-4 py-1.5 text-xs font-semibold text-white bg-[#064E3B] rounded-lg">
                  Simpan Kantong
                </button>
              </div>
            </form>
          )}

          <div className="bg-white dark:bg-[#111D18] border border-[#DCE5DF] dark:border-[#243B31] rounded-xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="bg-[#F6F9F7] dark:bg-[#16261F] text-[#3A4F44] dark:text-[#B9CEC3] border-b border-[#DCE5DF] dark:border-[#243B31]">
                    <th className="text-left px-3 py-2.5 font-semibold whitespace-nowrap">No. Kantong</th>
                    <th className="text-left px-3 py-2.5 font-semibold whitespace-nowrap">Golongan & Komponen</th>
                    <th className="text-right px-3 py-2.5 font-semibold whitespace-nowrap">Volume</th>
                    <th className="text-left px-3 py-2.5 font-semibold whitespace-nowrap">Kadaluarsa (FEFO)</th>
                    <th className="text-left px-3 py-2.5 font-semibold whitespace-nowrap">Asal UTD</th>
                    <th className="text-left px-3 py-2.5 font-semibold whitespace-nowrap">Status</th>
                    <th className="text-right px-3 py-2.5 font-semibold whitespace-nowrap">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E9F0EC] dark:divide-[#1D2F27]">
                  {filteredBags.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="px-4 py-10 text-center text-[#556B60] dark:text-[#98B2A5]">
                        Tidak ada kantong darah sesuai filter.
                      </td>
                    </tr>
                  ) : (
                    filteredBags.map((bag) => {
                      const urgent = bag.effectiveStatus === 'Tersedia' && bag.daysLeft !== null && bag.daysLeft <= 5;
                      return (
                        <tr key={bag.id} className="hover:bg-[#F6F9F7] dark:hover:bg-[#16261F]/70">
                          <td className="px-3 py-2.5 font-mono font-semibold text-[#0F1E17] dark:text-white whitespace-nowrap">
                            {bag.noKantong}
                          </td>
                          <td className="px-3 py-2.5 whitespace-nowrap">
                            {bag.golDarah} {bag.rhesus === 'Positif (+)' ? 'Rh+' : 'Rh-'} · {bag.komponen}
                          </td>
                          <td className="px-3 py-2.5 text-right font-mono tabular-nums">{bag.volumeMl} mL</td>
                          <td className="px-3 py-2.5 whitespace-nowrap">
                            <span className={`font-mono tabular-nums ${urgent ? 'text-amber-700 dark:text-amber-300 font-semibold' : ''}`}>
                              {formatDmy(bag.tglKadaluarsa)}
                            </span>
                            {bag.daysLeft !== null && (
                              <span className="text-[11px] text-[#556B60] dark:text-[#98B2A5] ml-1.5 font-mono">
                                ({bag.daysLeft < 0 ? `Lewat ${Math.abs(bag.daysLeft)} hr` : `H-${bag.daysLeft}`})
                              </span>
                            )}
                          </td>
                          <td className="px-3 py-2.5 max-w-[200px] truncate">{bag.asalUtd}</td>
                          <td className="px-3 py-2.5 whitespace-nowrap">
                            <span className={
                              bag.effectiveStatus === 'Tersedia'
                                ? 'text-emerald-700 dark:text-emerald-300 font-medium'
                                : bag.effectiveStatus === 'Kadaluarsa' || bag.effectiveStatus === 'Dibatalkan'
                                  ? 'text-rose-700 dark:text-rose-300'
                                  : 'text-[#556B60] dark:text-[#98B2A5]'
                            }>
                              {bag.effectiveStatus}
                            </span>
                            {bag.requestId && (
                              <span className="text-[11px] font-mono text-[#6B8276] ml-1.5">{bag.requestId}</span>
                            )}
                          </td>
                          <td className="px-3 py-2.5 text-right whitespace-nowrap">
                            <div className="inline-flex items-center gap-1.5">
                              {bag.statusKantong === 'Tersedia' && (
                                <button
                                  type="button"
                                  onClick={() => void handleUpdateBagStatus(bag, 'Dibatalkan')}
                                  className="px-2 py-1 text-[11px] border border-[#DCE5DF] dark:border-[#243B31] rounded hover:bg-[#EDF3EF] dark:hover:bg-[#1A2C24]"
                                >
                                  Batalkan
                                </button>
                              )}
                              {bag.statusKantong === 'Dibatalkan' && (
                                <button
                                  type="button"
                                  onClick={() => void handleUpdateBagStatus(bag, 'Tersedia')}
                                  className="px-2 py-1 text-[11px] border border-emerald-300 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 rounded"
                                >
                                  Pulihkan
                                </button>
                              )}
                              {canManage &&
                                (confirmDeleteBagId === bag.id ? (
                                  <div className="inline-flex items-center gap-1">
                                    <button
                                      type="button"
                                      onClick={() => void handleDeleteBag(bag.id)}
                                      className="px-2 py-1 text-[11px] font-semibold text-white bg-rose-600 rounded"
                                    >
                                      Ya
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setConfirmDeleteBagId(null)}
                                      className="px-2 py-1 text-[11px] border border-[#DCE5DF] dark:border-[#243B31] rounded"
                                    >
                                      Batal
                                    </button>
                                  </div>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => setConfirmDeleteBagId(bag.id)}
                                    aria-label={`Hapus ${bag.noKantong}`}
                                    className="p-1 rounded text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                ))}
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

      {/* TAB 3: RESTOK UTD PMI */}
      <SubTabKeepAlive tabKey="restok" activeKey={activeTab} openKeys={openTabs}>
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <form
            onSubmit={handleRestockSubmit}
            className="lg:col-span-5 bg-white dark:bg-[#111D18] border border-[#DCE5DF] dark:border-[#243B31] rounded-xl p-5 space-y-3.5 h-fit"
          >
            <div>
              <h2 className="text-sm font-semibold text-[#0F1E17] dark:text-white">
                Catat Droping Restok UTD PMI
              </h2>
              <p className="text-xs text-[#556B60] dark:text-[#98B2A5] mt-0.5">
                Sistem otomatis membuat baris stok kantong individual siap pakai (FEFO).
              </p>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs mb-1">Tanggal Restok</label>
                <IndoDateInput value={rstTglDmy} onChange={setRstTglDmy} />
              </div>
              <div>
                <label className="block text-xs mb-1">No. Berita Acara</label>
                <input
                  value={rstBa}
                  onChange={(e) => setRstBa(e.target.value)}
                  placeholder="BA/PMI-KRW/..."
                  className="w-full px-3 py-2 text-xs font-mono bg-[#F6F9F7] dark:bg-[#16261F] border border-[#DCE5DF] dark:border-[#243B31] rounded-lg"
                />
              </div>
              <div className="col-span-2">
                <label className="block text-xs mb-1">Asal UTD PMI</label>
                <select
                  value={rstUtd}
                  onChange={(e) => setRstUtd(e.target.value)}
                  className="w-full px-3 py-2 text-xs bg-[#F6F9F7] dark:bg-[#16261F] border border-[#DCE5DF] dark:border-[#243B31] rounded-lg"
                >
                  {bundle.utdSources.map((u) => (
                    <option key={u.id} value={u.nama}>{u.nama}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs mb-1">Golongan Darah</label>
                <select
                  value={rstGol}
                  onChange={(e) => setRstGol(e.target.value as BloodGroup)}
                  className="w-full px-3 py-2 text-xs bg-[#F6F9F7] dark:bg-[#16261F] border border-[#DCE5DF] dark:border-[#243B31] rounded-lg"
                >
                  {BLOOD_GROUPS.map((g) => <option key={g} value={g}>{g}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-xs mb-1">Rhesus</label>
                <select
                  value={rstRhesus}
                  onChange={(e) => setRstRhesus(e.target.value as RhesusType)}
                  className="w-full px-3 py-2 text-xs bg-[#F6F9F7] dark:bg-[#16261F] border border-[#DCE5DF] dark:border-[#243B31] rounded-lg"
                >
                  {RHESUS_OPTIONS.map((r) => <option key={r} value={r}>{r}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-xs mb-1">Komponen</label>
                <select
                  value={rstKomp}
                  onChange={(e) => {
                    const code = e.target.value;
                    setRstKomp(code);
                    setRstVolume(getComponentVolumeDefault(code, bundle.components));
                    setRstExpDmy(formatDmy(addDaysIso(normalizeIsoDate(rstSadapDmy) || getTodayIsoLocal(), getComponentShelfLifeDays(code, bundle.components))));
                  }}
                  className="w-full px-3 py-2 text-xs bg-[#F6F9F7] dark:bg-[#16261F] border border-[#DCE5DF] dark:border-[#243B31] rounded-lg"
                >
                  {bundle.components.map((c) => <option key={c.kode} value={c.kode}>{c.kode} — {c.nama}</option>)}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-xs mb-1">Jumlah</label>
                  <input
                    type="number"
                    min={1}
                    max={100}
                    value={rstQty}
                    onChange={(e) => setRstQty(Math.max(1, Number(e.target.value) || 1))}
                    className="w-full px-2.5 py-2 text-xs font-mono tabular-nums bg-[#F6F9F7] dark:bg-[#16261F] border border-[#DCE5DF] dark:border-[#243B31] rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs mb-1">Vol (mL)</label>
                  <input
                    type="number"
                    min={10}
                    value={rstVolume}
                    onChange={(e) => setRstVolume(Math.max(10, Number(e.target.value) || 250))}
                    className="w-full px-2.5 py-2 text-xs font-mono tabular-nums bg-[#F6F9F7] dark:bg-[#16261F] border border-[#DCE5DF] dark:border-[#243B31] rounded-lg"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs mb-1">Tanggal Sadap</label>
                <IndoDateInput value={rstSadapDmy} onChange={setRstSadapDmy} />
              </div>
              <div>
                <label className="block text-xs mb-1">Tanggal Kadaluarsa</label>
                <IndoDateInput value={rstExpDmy} onChange={setRstExpDmy} />
              </div>
              <div className="col-span-2">
                <label className="block text-xs mb-1">Daftar No. Kantong (opsional, pisah koma)</label>
                <textarea
                  rows={2}
                  value={rstBagNos}
                  onChange={(e) => setRstBagNos(e.target.value)}
                  placeholder="Kosongkan agar nomor kantong dibuat otomatis..."
                  className="w-full px-3 py-2 text-xs font-mono bg-[#F6F9F7] dark:bg-[#16261F] border border-[#DCE5DF] dark:border-[#243B31] rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs mb-1">Petugas Penerima</label>
                <select
                  value={rstPetugas}
                  onChange={(e) => setRstPetugas(e.target.value)}
                  className="w-full px-3 py-2 text-xs bg-[#F6F9F7] dark:bg-[#16261F] border border-[#DCE5DF] dark:border-[#243B31] rounded-lg"
                >
                  {bdrsStaffNames.map((n) => <option key={n} value={n}>{n}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-xs mb-1">Keterangan</label>
                <input
                  value={rstKet}
                  onChange={(e) => setRstKet(e.target.value)}
                  className="w-full px-3 py-2 text-xs bg-[#F6F9F7] dark:bg-[#16261F] border border-[#DCE5DF] dark:border-[#243B31] rounded-lg"
                />
              </div>
            </div>
            <button
              type="submit"
              disabled={rstSaving}
              className="w-full py-2.5 text-xs font-semibold text-white bg-[#064E3B] hover:bg-[#15803D] disabled:opacity-60 rounded-lg transition-colors"
            >
              {rstSaving ? 'Memproses...' : 'Simpan Restok & Tambahkan ke Stok'}
            </button>
          </form>

          <div className="lg:col-span-7 bg-white dark:bg-[#111D18] border border-[#DCE5DF] dark:border-[#243B31] rounded-xl overflow-hidden">
            <div className="px-4 py-3 border-b border-[#E2E9E5] dark:border-[#22362D]">
              <h2 className="text-sm font-semibold text-[#0F1E17] dark:text-white">Riwayat Restok UTD PMI</h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="bg-[#F6F9F7] dark:bg-[#16261F] text-[#3A4F44] dark:text-[#B9CEC3] border-b border-[#DCE5DF] dark:border-[#243B31]">
                    <th className="text-left px-3 py-2.5 font-semibold">Tanggal / BA</th>
                    <th className="text-left px-3 py-2.5 font-semibold">UTD PMI</th>
                    <th className="text-left px-3 py-2.5 font-semibold">Rincian</th>
                    <th className="text-right px-3 py-2.5 font-semibold">Qty</th>
                    <th className="text-left px-3 py-2.5 font-semibold">Penerima</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E9F0EC] dark:divide-[#1D2F27]">
                  {bundle.restocks.map((rst) => (
                    <tr key={rst.id} className="hover:bg-[#F6F9F7] dark:hover:bg-[#16261F]/70">
                      <td className="px-3 py-2.5 whitespace-nowrap">
                        <div className="font-mono tabular-nums">{formatDmy(rst.tglRestok)}</div>
                        <div className="text-[11px] font-mono text-[#556B60] dark:text-[#98B2A5]">{rst.noBeritaAcara}</div>
                      </td>
                      <td className="px-3 py-2.5">{rst.namaUtd}</td>
                      <td className="px-3 py-2.5">
                        <div className="font-medium">{rst.golDarah} {rst.rhesus === 'Positif (+)' ? 'Rh+' : 'Rh-'} · {rst.komponen}</div>
                        <div className="text-[11px] font-mono text-[#556B60] dark:text-[#98B2A5] truncate max-w-[200px]" title={rst.daftarNoKantong}>
                          {rst.daftarNoKantong}
                        </div>
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono tabular-nums font-semibold">{rst.jumlahKantong}</td>
                      <td className="px-3 py-2.5 whitespace-nowrap">{rst.petugasPenerima}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </SubTabKeepAlive>

      {/* TAB 4: REKAP & KEUANGAN */}
      <SubTabKeepAlive tabKey="rekap" activeKey={activeTab} openKeys={openTabs}>
        <BdrsAnalyticsPanel
          requests={bundle.requests}
          components={bundle.components}
          settings={bundle.settings}
          isDark={isDark}
          onToast={onToast}
        />
      </SubTabKeepAlive>

      {/* TAB 4B: LAPORAN PDF / PPTX */}
      <SubTabKeepAlive tabKey="laporan" activeKey={activeTab} openKeys={openTabs}>
        <BdrsReportPanel
          bundle={bundle}
          user={user}
          onToast={onToast}
        />
      </SubTabKeepAlive>

      {/* TAB 5: PENGATURAN & MASTER */}
      {settingsDraft && (
      <SubTabKeepAlive tabKey="pengaturan" activeKey={activeTab} openKeys={openTabs}>
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <form
            onSubmit={handleSaveSettings}
            className="lg:col-span-7 bg-white dark:bg-[#111D18] border border-[#DCE5DF] dark:border-[#243B31] rounded-xl p-5 space-y-5"
          >
            <div>
              <h2 className="text-sm font-semibold text-[#0F1E17] dark:text-white">
                Batas Minimum Stok & Struktur Harga
              </h2>
              <p className="text-xs text-[#556B60] dark:text-[#98B2A5] mt-0.5">
                {canManage
                  ? 'Perubahan langsung memengaruhi peringatan stok kritis dan perhitungan rekap keuangan.'
                  : 'Mode baca saja. Hanya Kepala Unit BDRS, Manajemen, atau Super Admin yang dapat menyimpan perubahan.'}
              </p>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {(
                [
                  ['minStokA', 'Min Stok A'],
                  ['minStokB', 'Min Stok B'],
                  ['minStokAb', 'Min Stok AB'],
                  ['minStokO', 'Min Stok O'],
                ] as const
              ).map(([key, label]) => (
                <div key={key}>
                  <label className="block text-xs mb-1">{label}</label>
                  <input
                    type="number"
                    min={0}
                    disabled={!canManage}
                    value={settingsDraft[key]}
                    onChange={(e) =>
                      setSettingsDraft((prev) =>
                        prev ? { ...prev, [key]: Math.max(0, Number(e.target.value) || 0) } : prev
                      )
                    }
                    className="w-full px-3 py-2 text-xs font-mono tabular-nums bg-[#F6F9F7] dark:bg-[#16261F] border border-[#DCE5DF] dark:border-[#243B31] rounded-lg disabled:opacity-60"
                  />
                </div>
              ))}
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="bg-[#F6F9F7] dark:bg-[#16261F] border-b border-[#DCE5DF] dark:border-[#243B31]">
                    <th className="text-left px-3 py-2 font-semibold">Komponen</th>
                    <th className="text-left px-3 py-2 font-semibold">Penyimpanan</th>
                    <th className="text-right px-3 py-2 font-semibold">Harga Beli PMI (Rp)</th>
                    <th className="text-right px-3 py-2 font-semibold">Tarif RS (Rp)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E9F0EC] dark:divide-[#1D2F27]">
                  {compDraft.map((comp, idx) => (
                    <tr key={comp.id}>
                      <td className="px-3 py-2.5">
                        <div className="font-semibold">{comp.kode}</div>
                        <div className="text-[11px] text-[#556B60] dark:text-[#98B2A5]">{comp.nama}</div>
                      </td>
                      <td className="px-3 py-2.5 text-[11px] text-[#556B60] dark:text-[#98B2A5]">
                        {comp.suhuSimpan} · {comp.masaSimpanHari} hr · {comp.volumeDefaultMl} mL
                      </td>
                      <td className="px-3 py-2.5 text-right">
                        <input
                          type="number"
                          min={0}
                          disabled={!canManage}
                          value={comp.hargaPengeluaranPmi}
                          onChange={(e) => {
                            const val = Math.max(0, Number(e.target.value) || 0);
                            setCompDraft((prev) =>
                              prev.map((item, i) => (i === idx ? { ...item, hargaPengeluaranPmi: val } : item))
                            );
                          }}
                          className="w-28 text-right px-2 py-1.5 font-mono tabular-nums bg-[#F6F9F7] dark:bg-[#16261F] border border-[#DCE5DF] dark:border-[#243B31] rounded disabled:opacity-60"
                        />
                      </td>
                      <td className="px-3 py-2.5 text-right">
                        <input
                          type="number"
                          min={0}
                          disabled={!canManage}
                          value={comp.tarifPendapatanRs}
                          onChange={(e) => {
                            const val = Math.max(0, Number(e.target.value) || 0);
                            setCompDraft((prev) =>
                              prev.map((item, i) => (i === idx ? { ...item, tarifPendapatanRs: val } : item))
                            );
                          }}
                          className="w-28 text-right px-2 py-1.5 font-mono tabular-nums bg-[#F6F9F7] dark:bg-[#16261F] border border-[#DCE5DF] dark:border-[#243B31] rounded disabled:opacity-60"
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {canManage && (
              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={settingsSaving}
                  className="px-5 py-2 text-xs font-semibold text-white bg-[#064E3B] hover:bg-[#15803D] disabled:opacity-60 rounded-lg"
                >
                  {settingsSaving ? 'Menyimpan...' : 'Simpan Pengaturan & Harga'}
                </button>
              </div>
            )}
          </form>

          <div className="lg:col-span-5 space-y-4">
            <div className="bg-white dark:bg-[#111D18] border border-[#DCE5DF] dark:border-[#243B31] rounded-xl p-4 space-y-3">
              <h3 className="text-sm font-semibold text-[#0F1E17] dark:text-white">Jejaring UTD PMI</h3>
              <div className="divide-y divide-[#E9F0EC] dark:divide-[#1D2F27]">
                {bundle.utdSources.map((u) => (
                  <div key={u.id} className="py-2.5 first:pt-0 last:pb-0">
                    <div className="text-xs font-semibold text-[#0F1E17] dark:text-white">
                      {u.kode} · {u.nama}
                    </div>
                    <div className="text-[11px] text-[#556B60] dark:text-[#98B2A5] mt-0.5">{u.alamat}</div>
                    <div className="text-[11px] font-mono text-[#6B8276] dark:text-[#829D90] mt-0.5">
                      {u.telepon} · {u.pic}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="bg-white dark:bg-[#111D18] border border-[#DCE5DF] dark:border-[#243B31] rounded-xl p-4 space-y-2">
              <h3 className="text-sm font-semibold text-[#0F1E17] dark:text-white">
                Analis & Petugas BDRS ({bdrsStaffNames.length})
              </h3>
              <p className="text-[11px] text-[#556B60] dark:text-[#98B2A5]">
                Digunakan pada pilihan Petugas Pemeriksa & Penerima Restok. Pembuatan akun login tetap melalui menu Hak Akses.
              </p>
              <ul className="divide-y divide-[#E9F0EC] dark:divide-[#1D2F27] text-xs">
                {bdrsStaffNames.map((nama) => (
                  <li key={nama} className="py-1.5 text-[#3A4F44] dark:text-[#C5D8CE]">{nama}</li>
                ))}
              </ul>
              <div className="pt-2 text-[11px] text-[#556B60] dark:text-[#98B2A5]">
                Harga Beli PMI Default: <span className="font-mono">{formatRupiah(bundle.settings.hargaPmiDefault)}</span>
              </div>
            </div>
          </div>
        </div>
      </SubTabKeepAlive>
      )}

      <BdrsRequestModal
        open={reqModalOpen}
        onClose={() => setReqModalOpen(false)}
        editRequest={editingReq}
        bags={bundle.bags}
        components={bundle.components}
        doctors={master.dokterList}
        staffNames={bdrsStaffNames}
        defaultStaffName={user.namaLengkap}
        onSaved={(msg) => {
          onToast(msg);
          void loadBdrs();
        }}
        onToast={onToast}
      />
    </div>
  );
}
