import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import {
  ArrowUpRight,
  BarChart3,
  Calendar,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  Download,
  FileSpreadsheet,
  Filter,
  Lock,
  Pencil,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  SlidersHorizontal,
  Stethoscope,
  Table2,
  Trash2,
  Users,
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
  getQuarterFromMonth,
  matchesRmPeriodDateFilter,
  type RmPeriodDateFilter,
} from '../shared/rmCasemix';
import { apiFetch } from '../lib/api';
import { RmClaimModal, RmDeleteConfirmModal, RmKonsulPrefill, RmModalMode } from './RmClaimModals';
import { RmImportPanel } from './RmImportPanel';
import { RmLockPanel } from './RmLockPanel';
import { RmAnalyticsPanel } from './RmAnalyticsPanel';
import { RmKonsulPanel } from './RmKonsulPanel';

type RmTab = 'dashboard' | 'monitoring' | 'konsul' | 'pending' | 'import' | 'locks';
type ServiceScopeFilter = 'ALL' | 'Rawat Inap' | 'Rawat Jalan' | 'IGD';
type TipeBarisFilter =
  | 'ALL'
  | 'SEP_UTAMA'
  | 'REGULER_ONLY'
  | 'SHEET_PENDING'
  | 'SHEET_PENDING_1'
  | 'SHEET_PENDING_2'
  | 'KONSUL'
  | 'BAYI_SEHAT';
type CodingQueueFilter = 'ALL' | 'Belum' | 'Sudah';
type StatusAkhirFilter = 'ALL' | 'LENGKAP' | 'BELUM LENGKAP' | 'PENDING' | 'REVISED_PENDING';

interface UnifiedMonitoringRow {
  rowKey: string;
  source: 'inap' | 'jalan' | 'pending';
  id: string;
  noSep: string;
  parentSep: string;
  noRm: string;
  namaPasien: string;
  jenisKelamin: string;
  usiaPasien: string;
  serviceCategory: 'Rawat Inap' | 'Rawat Jalan' | 'IGD';
  layananDetail: string;
  ruanganOrPoli: string;
  kelasLabel: string;
  tanggalRegistrasi: string;
  tanggalPulang: string;
  tanggalAcuanKlaim: string;
  periodYm: string;
  dpjp: string;
  icd10: string;
  icd9: string;
  tarifInacbg: number;
  statusKoding: 'Sudah' | 'Belum';
  statusAkhir: 'LENGKAP' | 'BELUM LENGKAP' | 'PENDING';
  ketTidakLengkap: string;
  isKonsulInternal: boolean;
  isBayiSehat: boolean;
  masukRanapExcluded: boolean;
  rujukEksternal: 'Ya' | 'Tidak';
  rsRujukan: string;
  tindakLanjut: string;
  pendingTahap?: RmPendingStage;
  alasanPending: string;
  selesaiRevisi: boolean;
  catatan: string;
  lockScope: Exclude<RmLockModuleScope, 'ALL'>;
  rawInap?: RmClaimInap;
  rawJalan?: RmClaimJalan;
  rawPending?: RmClaimPending;
}

const MONTH_OPTIONS = [
  { value: '01', label: '01 - Januari' },
  { value: '02', label: '02 - Februari' },
  { value: '03', label: '03 - Maret' },
  { value: '04', label: '04 - April' },
  { value: '05', label: '05 - Mei' },
  { value: '06', label: '06 - Juni' },
  { value: '07', label: '07 - Juli' },
  { value: '08', label: '08 - Agustus' },
  { value: '09', label: '09 - September' },
  { value: '10', label: '10 - Oktober' },
  { value: '11', label: '11 - November' },
  { value: '12', label: '12 - Desember' },
];

const DAY_OPTIONS = Array.from({ length: 31 }, (_, i) => String(i + 1).padStart(2, '0'));
const TABLE_PAGE_SIZE = 50;
const SCALE_PRESETS = [75, 85, 100, 110] as const;

function getJalanServiceCategory(jenisLayanan: string): 'IGD' | 'Rawat Jalan' {
  const up = String(jenisLayanan || '').toUpperCase();
  return up === 'IGD' || up.includes('GAWAT DARURAT') || up.includes('PONEK') ? 'IGD' : 'Rawat Jalan';
}

function getScaleClasses(scale: number): {
  tableText: string;
  cellPad: string;
  headPad: string;
  subText: string;
  btnPad: string;
} {
  if (scale <= 75) {
    return {
      tableText: 'text-[10.5px] leading-tight',
      cellPad: 'px-2 py-1.5',
      headPad: 'px-2 py-2',
      subText: 'text-[9.5px]',
      btnPad: 'px-2 py-1 text-[10px]',
    };
  }
  if (scale <= 90) {
    return {
      tableText: 'text-[11.5px] leading-snug',
      cellPad: 'px-2.5 py-2',
      headPad: 'px-2.5 py-2.5',
      subText: 'text-[10px]',
      btnPad: 'px-2.5 py-1 text-[11px]',
    };
  }
  if (scale <= 105) {
    return {
      tableText: 'text-xs leading-normal',
      cellPad: 'px-3 py-2.5',
      headPad: 'px-3 py-3',
      subText: 'text-[11px]',
      btnPad: 'px-2.5 py-1.5 text-[11px]',
    };
  }
  return {
    tableText: 'text-[13px] leading-relaxed',
    cellPad: 'px-3.5 py-3',
    headPad: 'px-3.5 py-3.5',
    subText: 'text-xs',
    btnPad: 'px-3 py-1.5 text-xs',
  };
}

import { MODULE_SUB_TABS } from '../shared/moduleNav';
import { EmptySubTabsState, SubTabKeepAlive } from './OpenSubTabsBar';

interface RmViewProps {
  user: UserProfile;
  master: MasterDataBundle;
  isDark: boolean;
  refreshTrigger: number;
  onToast: (text: string, type?: 'success' | 'error' | 'info') => void;
  externalActiveSubTab?: string | null;
  externalOpenSubTabs?: string[];
  onExternalSubTabChange?: (tab: string) => void;
}

export function RmView({
  user,
  master,
  isDark,
  refreshTrigger,
  onToast,
  externalActiveSubTab,
  externalOpenSubTabs,
  onExternalSubTabChange,
}: RmViewProps) {
  const [bundle, setBundle] = useState<RmBootstrapBundle | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');

  // Navigation tab
  const [localTab, setLocalTab] = useState<RmTab>('dashboard');
  const isSubTabControlled =
    externalOpenSubTabs !== undefined && onExternalSubTabChange !== undefined;
  const tab = (isSubTabControlled ? (externalActiveSubTab ?? null) : localTab) as RmTab | null;
  const openTabs = isSubTabControlled ? externalOpenSubTabs : [localTab];
  const setTab = (next: RmTab) => {
    if (isSubTabControlled) onExternalSubTabChange(next);
    else setLocalTab(next);
  };

  // Global Period & Service Filters (shared across Dashboard, Monitoring, Konsul, Pending)
  const [periodFilter, setPeriodFilter] = useState<RmPeriodDateFilter>({
    hari: 'ALL',
    bulan: 'ALL',
    triwulan: 'ALL',
    tahun: 'ALL',
    kalender: '',
  });
  const [serviceFilter, setServiceFilter] = useState<ServiceScopeFilter>('ALL');
  const [poliFilter, setPoliFilter] = useState<string>('ALL');
  const [dpjpFilter, setDpjpFilter] = useState<string>('ALL');

  // Monitoring Table Specific Filters
  const [tipeBarisFilter, setTipeBarisFilter] = useState<TipeBarisFilter>('ALL');
  const [codingFilter, setCodingFilter] = useState<CodingQueueFilter>('ALL');
  const [statusAkhirFilter, setStatusAkhirFilter] = useState<StatusAkhirFilter>('ALL');
  const [rsRujukanFilter, setRsRujukanFilter] = useState<string>('ALL');
  const [alasanPendingFilter, setAlasanPendingFilter] = useState<string>('ALL');
  const [tindakLanjutFilter, setTindakLanjutFilter] = useState<string>('ALL');
  const [search, setSearch] = useState('');
  const [tableScale, setTableScale] = useState<number>(85);
  const [page, setPage] = useState<number>(1);
  const [exportMenuOpen, setExportMenuOpen] = useState(false);
  const exportMenuRef = useRef<HTMLDivElement | null>(null);

  // Pending Tab sub-stage
  const [pendingStage, setPendingStage] = useState<RmPendingStage>('Tahap_1');
  const [pendingSearch, setPendingSearch] = useState('');

  // Selection & Modals
  const [selectedKeys, setSelectedKeys] = useState<string[]>([]);
  const [modalMode, setModalMode] = useState<RmModalMode | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<{
    batches: Array<{ target: 'inap' | 'jalan' | 'pending'; ids: string[] }>;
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

  // Close export popover when clicking outside
  useEffect(() => {
    if (!exportMenuOpen) return;
    const handler = (e: MouseEvent) => {
      if (exportMenuRef.current && !exportMenuRef.current.contains(e.target as Node)) {
        setExportMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [exportMenuOpen]);

  // Reset pagination & selections when filters change
  useEffect(() => {
    setPage(1);
    setSelectedKeys([]);
  }, [
    periodFilter,
    serviceFilter,
    poliFilter,
    dpjpFilter,
    tipeBarisFilter,
    codingFilter,
    statusAkhirFilter,
    rsRujukanFilter,
    alasanPendingFilter,
    tindakLanjutFilter,
    search,
    tab,
  ]);

  /* ---------------- Dynamic Filter Options ---------------- */
  const availableYears = useMemo(() => {
    const set = new Set<string>([String(new Date().getFullYear())]);
    if (bundle) {
      bundle.inap.forEach((r) => {
        const y = (r.periodYm || r.tanggalAcuanKlaim || r.tanggalRegistrasi || '').slice(0, 4);
        if (/^\d{4}$/.test(y)) set.add(y);
      });
      bundle.jalan.forEach((r) => {
        const y = (r.periodYm || r.tanggalAcuanKlaim || r.tanggalRegistrasi || '').slice(0, 4);
        if (/^\d{4}$/.test(y)) set.add(y);
      });
      bundle.pending.forEach((p) => {
        const y = (p.periodYm || p.tanggalAcuanKlaim || p.tanggalRegistrasi || '').slice(0, 4);
        if (/^\d{4}$/.test(y)) set.add(y);
      });
    }
    return Array.from(set).sort((a, b) => b.localeCompare(a));
  }, [bundle]);

  const poliRuanganOptions = useMemo(() => {
    const set = new Set<string>();
    if (bundle) {
      bundle.inap.forEach((r) => r.namaRuangan && set.add(r.namaRuangan));
      bundle.jalan.forEach((r) => r.jenisLayanan && set.add(r.jenisLayanan));
      bundle.pending.forEach((p) => p.namaRuangan && set.add(p.namaRuangan));
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [bundle]);

  const dpjpOptions = useMemo(() => {
    const set = new Set<string>();
    master.dokterList.forEach((d) => d.nama && set.add(d.nama));
    if (bundle) {
      bundle.inap.forEach((r) => r.namaDpjp && set.add(r.namaDpjp));
      bundle.jalan.forEach((r) => r.dpjp && set.add(r.dpjp));
      bundle.pending.forEach((p) => p.namaDpjp && set.add(p.namaDpjp));
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [bundle, master.dokterList]);

  /* ---------------- Global Scoped Data (Period + Service + Poli + DPJP) ---------------- */
  const matchesDpjp = useCallback(
    (name: string) => {
      if (dpjpFilter === 'ALL') return true;
      const clean = (name || '').trim();
      if (dpjpFilter === '__UNASSIGNED_DPJP__') return !clean || clean === '-';
      return clean === dpjpFilter;
    },
    [dpjpFilter]
  );

  const scopedInap = useMemo(() => {
    if (!bundle) return [] as RmClaimInap[];
    if (serviceFilter === 'Rawat Jalan' || serviceFilter === 'IGD') return [];
    return bundle.inap.filter((r) => {
      const refDate = r.tanggalAcuanKlaim || r.tanggalPulang || r.tanggalRegistrasi;
      if (!matchesRmPeriodDateFilter(refDate, r.periodYm, periodFilter)) return false;
      if (poliFilter !== 'ALL' && (r.namaRuangan || '') !== poliFilter) return false;
      if (!matchesDpjp(r.namaDpjp)) return false;
      return true;
    });
  }, [bundle, serviceFilter, periodFilter, poliFilter, matchesDpjp]);

  const scopedJalan = useMemo(() => {
    if (!bundle) return [] as RmClaimJalan[];
    if (serviceFilter === 'Rawat Inap') return [];
    return bundle.jalan.filter((r) => {
      const refDate = r.tanggalAcuanKlaim || r.tanggalRegistrasi;
      if (!matchesRmPeriodDateFilter(refDate, r.periodYm, periodFilter)) return false;
      const cat = getJalanServiceCategory(r.jenisLayanan);
      if (serviceFilter === 'IGD' && cat !== 'IGD') return false;
      if (serviceFilter === 'Rawat Jalan' && cat !== 'Rawat Jalan') return false;
      if (poliFilter !== 'ALL' && (r.jenisLayanan || '') !== poliFilter) return false;
      if (!matchesDpjp(r.dpjp)) return false;
      return true;
    });
  }, [bundle, serviceFilter, periodFilter, poliFilter, matchesDpjp]);

  const scopedPending = useMemo(() => {
    if (!bundle) return [] as RmClaimPending[];
    return bundle.pending.filter((p) => {
      const refDate = p.tanggalAcuanKlaim || p.tanggalPulang || p.tanggalRegistrasi;
      if (!matchesRmPeriodDateFilter(refDate, p.periodYm, periodFilter)) return false;
      const isInap = p.jenisLayanan === 'Rawat Inap';
      if (serviceFilter === 'Rawat Inap' && !isInap) return false;
      if (serviceFilter === 'Rawat Jalan' && isInap) return false;
      if (serviceFilter === 'IGD' && (isInap || !(p.namaRuangan || '').toUpperCase().includes('IGD'))) return false;
      if (poliFilter !== 'ALL' && (p.namaRuangan || '') !== poliFilter) return false;
      if (!matchesDpjp(p.namaDpjp)) return false;
      return true;
    });
  }, [bundle, serviceFilter, periodFilter, poliFilter, matchesDpjp]);

  /* ---------------- 6-Card Bento KPI Computation ---------------- */
  const kpi = useMemo(() => {
    const activeJalan = scopedJalan.filter((j) => !j.masukRanapExcluded);
    const allRegulerCount = scopedInap.length + activeJalan.length;

    const konsulInap = scopedInap.filter((r) => r.isKonsulInternal);
    const konsulJalan = activeJalan.filter((r) => r.isKonsulInternal);
    const totalKonsul = konsulInap.length + konsulJalan.length;
    const konsulCoded =
      konsulInap.filter((r) => r.statusKoding === 'Sudah').length +
      konsulJalan.filter((r) => r.statusKoding === 'Sudah').length;

    const sepUtamaCount = allRegulerCount - totalKonsul;
    const ranapCount = scopedInap.length;
    const rajalCount = activeJalan.length;

    const codedCount =
      scopedInap.filter((r) => r.statusKoding === 'Sudah').length +
      activeJalan.filter((r) => r.statusKoding === 'Sudah').length;
    const uncodedCount = allRegulerCount - codedCount;
    const codingPct = allRegulerCount > 0 ? Math.round((codedCount / allRegulerCount) * 100) : 0;

    const lengkapInap = scopedInap.filter((r) => r.statusAkhir === 'LENGKAP');
    const lengkapJalan = activeJalan.filter((r) => r.statusAkhir === 'LENGKAP');
    const lengkapCount = lengkapInap.length + lengkapJalan.length;
    const lengkapPct = allRegulerCount > 0 ? Math.round((lengkapCount / allRegulerCount) * 100) : 0;
    const lengkapNominal =
      lengkapInap.reduce((s, r) => s + Number(r.tarifInacbg || 0), 0) +
      lengkapJalan.reduce((s, r) => s + Number(r.tarifInacbg || 0), 0);

    const belumLengkapInap = scopedInap.filter((r) => r.statusAkhir !== 'LENGKAP');
    const belumLengkapJalan = activeJalan.filter((r) => r.statusAkhir !== 'LENGKAP');
    const belumLengkapCount = belumLengkapInap.length + belumLengkapJalan.length;
    const belumLengkapNominal =
      belumLengkapInap.reduce((s, r) => s + Number(r.tarifInacbg || 0), 0) +
      belumLengkapJalan.reduce((s, r) => s + Number(r.tarifInacbg || 0), 0);

    const totalTarif =
      scopedInap.reduce((s, r) => s + Number(r.tarifInacbg || 0), 0) +
      activeJalan.reduce((s, r) => s + Number(r.tarifInacbg || 0), 0);

    const activePending = scopedPending.filter((p) => !p.selesaiRevisi);
    const pendingT1 = activePending.filter((p) => p.tahap === 'Tahap_1').length;
    const pendingT2 = activePending.filter((p) => p.tahap === 'Tahap_2').length;
    const pendingNominal = activePending.reduce((s, p) => s + Number(p.tarifInacbg || p.tarifAsal || 0), 0);

    const activeLocks = (bundle?.locks || []).filter((l) => l.isLocked).length;

    return {
      allRegulerCount,
      sepUtamaCount,
      ranapCount,
      rajalCount,
      codedCount,
      uncodedCount,
      codingPct,
      lengkapCount,
      lengkapPct,
      lengkapNominal,
      belumLengkapCount,
      belumLengkapNominal,
      totalTarif,
      pendingActiveCount: activePending.length,
      pendingT1,
      pendingT2,
      pendingNominal,
      totalKonsul,
      konsulCoded,
      activeLocks,
    };
  }, [scopedInap, scopedJalan, scopedPending, bundle]);

  /* ---------------- Unified Monitoring Rows ---------------- */
  const allUnifiedRows = useMemo<UnifiedMonitoringRow[]>(() => {
    const rows: UnifiedMonitoringRow[] = [];

    scopedInap.forEach((r) => {
      rows.push({
        rowKey: `inap:${r.id}`,
        source: 'inap',
        id: r.id,
        noSep: r.noSep,
        parentSep: r.parentSep || '',
        noRm: r.noRm,
        namaPasien: r.namaPasien,
        jenisKelamin: r.jenisKelamin || '',
        usiaPasien: r.usiaPasien || '',
        serviceCategory: 'Rawat Inap',
        layananDetail: 'Rawat Inap',
        ruanganOrPoli: r.namaRuangan || 'Rawat Inap',
        kelasLabel: [r.kelasRawat, r.nomorKamar ? `Kmr ${r.nomorKamar}` : ''].filter(Boolean).join(' · '),
        tanggalRegistrasi: r.tanggalRegistrasi,
        tanggalPulang: r.tanggalPulang,
        tanggalAcuanKlaim: r.tanggalAcuanKlaim || r.tanggalPulang || r.tanggalRegistrasi,
        periodYm: r.periodYm,
        dpjp: r.namaDpjp || '',
        icd10: r.icd10 || '',
        icd9: r.icd9 || '',
        tarifInacbg: Number(r.tarifInacbg || 0),
        statusKoding: r.statusKoding,
        statusAkhir: r.statusAkhir,
        ketTidakLengkap: r.statusAkhir === 'LENGKAP' ? '' : r.alasanPending || '',
        isKonsulInternal: Boolean(r.isKonsulInternal),
        isBayiSehat: Boolean(r.isBayiSehat),
        masukRanapExcluded: false,
        rujukEksternal: r.rujukEksternal,
        rsRujukan: r.rsRujukan || '',
        tindakLanjut: r.tindakLanjut || '',
        alasanPending: '',
        selesaiRevisi: false,
        catatan: r.catatan || '',
        lockScope: 'CBGS_REGULER',
        rawInap: r,
      });
    });

    scopedJalan.forEach((r) => {
      const cat = getJalanServiceCategory(r.jenisLayanan);
      rows.push({
        rowKey: `jalan:${r.id}`,
        source: 'jalan',
        id: r.id,
        noSep: r.noSep,
        parentSep: r.parentSep || '',
        noRm: r.noRm,
        namaPasien: r.namaPasien,
        jenisKelamin: r.jenisKelamin || '',
        usiaPasien: r.usiaPasien || '',
        serviceCategory: cat,
        layananDetail: r.jenisLayanan || 'Rawat Jalan',
        ruanganOrPoli: r.jenisLayanan || 'Rawat Jalan',
        kelasLabel: '',
        tanggalRegistrasi: r.tanggalRegistrasi,
        tanggalPulang: '',
        tanggalAcuanKlaim: r.tanggalAcuanKlaim || r.tanggalRegistrasi,
        periodYm: r.periodYm,
        dpjp: r.dpjp || '',
        icd10: r.icd10 || '',
        icd9: r.icd9 || '',
        tarifInacbg: Number(r.tarifInacbg || 0),
        statusKoding: r.statusKoding,
        statusAkhir: r.statusAkhir,
        ketTidakLengkap: r.ketTidakLengkap || '',
        isKonsulInternal: Boolean(r.isKonsulInternal),
        isBayiSehat: false,
        masukRanapExcluded: Boolean(r.masukRanapExcluded),
        rujukEksternal: r.rujukEksternal,
        rsRujukan: r.rsRujukan || '',
        tindakLanjut: r.tindakLanjut || '',
        alasanPending: '',
        selesaiRevisi: false,
        catatan: r.catatan || '',
        lockScope: 'CBGS_REGULER',
        rawJalan: r,
      });
    });

    scopedPending.forEach((p) => {
      const isInap = p.jenisLayanan === 'Rawat Inap';
      const isIgd = !isInap && (p.namaRuangan || '').toUpperCase().includes('IGD');
      rows.push({
        rowKey: `pending:${p.id}`,
        source: 'pending',
        id: p.id,
        noSep: p.noSep,
        parentSep: '',
        noRm: p.noRm,
        namaPasien: p.namaPasien,
        jenisKelamin: '',
        usiaPasien: '',
        serviceCategory: isInap ? 'Rawat Inap' : isIgd ? 'IGD' : 'Rawat Jalan',
        layananDetail: `${p.jenisLayanan} · ${p.tahap === 'Tahap_2' ? 'Pending T2' : 'Pending T1'}`,
        ruanganOrPoli: p.namaRuangan || p.jenisLayanan,
        kelasLabel: p.tahap === 'Tahap_2' ? 'Pending T2' : 'Pending T1',
        tanggalRegistrasi: p.tanggalRegistrasi,
        tanggalPulang: p.tanggalPulang,
        tanggalAcuanKlaim: p.tanggalAcuanKlaim || p.tanggalPulang || p.tanggalRegistrasi,
        periodYm: p.periodYm,
        dpjp: p.namaDpjp || '',
        icd10: p.icd10 || '',
        icd9: p.icd9 || '',
        tarifInacbg: Number(p.tarifInacbg || p.tarifAsal || 0),
        statusKoding: p.statusKoding,
        statusAkhir: p.selesaiRevisi ? 'LENGKAP' : 'PENDING',
        ketTidakLengkap: p.selesaiRevisi ? '' : p.alasanPending,
        isKonsulInternal: false,
        isBayiSehat: false,
        masukRanapExcluded: false,
        rujukEksternal: 'Tidak',
        rsRujukan: '',
        tindakLanjut: '',
        pendingTahap: p.tahap,
        alasanPending: p.alasanPending || '',
        selesaiRevisi: Boolean(p.selesaiRevisi),
        catatan: p.catatan || '',
        lockScope: p.tahap === 'Tahap_2' ? 'PENDING_2' : 'PENDING_1',
        rawPending: p,
      });
    });

    return rows.sort((a, b) => (b.tanggalAcuanKlaim || '').localeCompare(a.tanggalAcuanKlaim || ''));
  }, [scopedInap, scopedJalan, scopedPending]);

  // Dynamic dropdown options for Monitoring Table Row 2
  const rsRujukanOptions = useMemo(() => {
    const set = new Set<string>();
    allUnifiedRows.forEach((r) => {
      if (r.rujukEksternal === 'Ya' && r.rsRujukan) set.add(r.rsRujukan);
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [allUnifiedRows]);

  const alasanPendingOptions = useMemo(() => {
    const set = new Set<string>();
    allUnifiedRows.forEach((r) => {
      if (r.alasanPending) set.add(r.alasanPending);
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [allUnifiedRows]);

  const tindakLanjutOptions = useMemo(() => {
    const set = new Set<string>();
    allUnifiedRows.forEach((r) => {
      if (r.tindakLanjut) set.add(r.tindakLanjut);
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [allUnifiedRows]);

  // Segment counts for quick service bar (respecting global period/poli/dpjp, independent of serviceFilter)
  const segmentCounts = useMemo(() => {
    if (!bundle) return { all: 0, inap: 0, jalan: 0, igd: 0, rujuk: 0 };
    const inapBase = bundle.inap.filter((r) => {
      const refDate = r.tanggalAcuanKlaim || r.tanggalPulang || r.tanggalRegistrasi;
      if (!matchesRmPeriodDateFilter(refDate, r.periodYm, periodFilter)) return false;
      if (poliFilter !== 'ALL' && (r.namaRuangan || '') !== poliFilter) return false;
      return matchesDpjp(r.namaDpjp);
    });
    const jalanBase = bundle.jalan.filter((r) => {
      const refDate = r.tanggalAcuanKlaim || r.tanggalRegistrasi;
      if (!matchesRmPeriodDateFilter(refDate, r.periodYm, periodFilter)) return false;
      if (poliFilter !== 'ALL' && (r.jenisLayanan || '') !== poliFilter) return false;
      return matchesDpjp(r.dpjp);
    });
    const rajalOnly = jalanBase.filter((r) => getJalanServiceCategory(r.jenisLayanan) === 'Rawat Jalan');
    const igdOnly = jalanBase.filter((r) => getJalanServiceCategory(r.jenisLayanan) === 'IGD');
    const rujukCount =
      inapBase.filter((r) => r.rujukEksternal === 'Ya').length +
      jalanBase.filter((r) => r.rujukEksternal === 'Ya').length;
    return {
      all: inapBase.length + jalanBase.length,
      inap: inapBase.length,
      jalan: rajalOnly.length,
      igd: igdOnly.length,
      rujuk: rujukCount,
    };
  }, [bundle, periodFilter, poliFilter, matchesDpjp]);

  // Filtered Unified Monitoring Rows
  const filteredMonitoringRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return allUnifiedRows.filter((row) => {
      // Tipe Baris filter
      if (tipeBarisFilter === 'SEP_UTAMA') {
        if (row.source === 'pending' || row.isKonsulInternal || row.masukRanapExcluded) return false;
      } else if (tipeBarisFilter === 'REGULER_ONLY') {
        if (row.source === 'pending') return false;
      } else if (tipeBarisFilter === 'SHEET_PENDING') {
        if (row.source !== 'pending') return false;
      } else if (tipeBarisFilter === 'SHEET_PENDING_1') {
        if (row.source !== 'pending' || row.pendingTahap !== 'Tahap_1') return false;
      } else if (tipeBarisFilter === 'SHEET_PENDING_2') {
        if (row.source !== 'pending' || row.pendingTahap !== 'Tahap_2') return false;
      } else if (tipeBarisFilter === 'KONSUL') {
        if (!row.isKonsulInternal) return false;
      } else if (tipeBarisFilter === 'BAYI_SEHAT') {
        if (!row.isBayiSehat) return false;
      }

      // Status Koding filter
      if (codingFilter !== 'ALL' && row.statusKoding !== codingFilter) return false;

      // Status Akhir filter
      if (statusAkhirFilter === 'REVISED_PENDING') {
        if (!(row.source === 'pending' && row.selesaiRevisi)) return false;
      } else if (statusAkhirFilter !== 'ALL' && row.statusAkhir !== statusAkhirFilter) {
        return false;
      }

      // RS Rujukan filter
      if (rsRujukanFilter === 'ONLY_RUJUK') {
        if (row.rujukEksternal !== 'Ya') return false;
      } else if (rsRujukanFilter !== 'ALL') {
        if (row.rsRujukan !== rsRujukanFilter) return false;
      }

      // Alasan Pending filter
      if (alasanPendingFilter !== 'ALL') {
        if (row.alasanPending !== alasanPendingFilter) return false;
      }

      // Tindak Lanjut filter
      if (tindakLanjutFilter !== 'ALL') {
        if (row.tindakLanjut !== tindakLanjutFilter) return false;
      }

      // Text search
      if (q) {
        const hay = `${row.noSep} ${row.parentSep} ${row.noRm} ${row.namaPasien} ${row.dpjp} ${row.ruanganOrPoli} ${row.icd10} ${row.icd9} ${row.rsRujukan} ${row.alasanPending} ${row.tindakLanjut}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [
    allUnifiedRows,
    tipeBarisFilter,
    codingFilter,
    statusAkhirFilter,
    rsRujukanFilter,
    alasanPendingFilter,
    tindakLanjutFilter,
    search,
  ]);

  const totalPages = Math.max(1, Math.ceil(filteredMonitoringRows.length / TABLE_PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const paginatedRows = useMemo(() => {
    const start = (safePage - 1) * TABLE_PAGE_SIZE;
    return filteredMonitoringRows.slice(start, start + TABLE_PAGE_SIZE);
  }, [filteredMonitoringRows, safePage]);

  // Pending dedicated tab filtered rows
  const filteredPendingTab = useMemo(() => {
    const q = pendingSearch.trim().toLowerCase();
    return scopedPending.filter((p) => {
      if (p.tahap !== pendingStage) return false;
      if (!q) return true;
      return `${p.noSep} ${p.noRm} ${p.namaPasien} ${p.namaDpjp} ${p.alasanPending} ${p.icd10} ${p.icd9}`
        .toLowerCase()
        .includes(q);
    });
  }, [scopedPending, pendingStage, pendingSearch]);

  /* ---------------- Quick Period Shortcuts & Resets ---------------- */
  const applyQuickPeriod = (preset: 'today' | 'month' | 'quarter' | 'year' | 'reset') => {
    const now = new Date();
    const y = String(now.getFullYear());
    const mNum = now.getMonth() + 1;
    const m = String(mNum).padStart(2, '0');
    const d = String(now.getDate()).padStart(2, '0');

    if (preset === 'today') {
      setPeriodFilter({ hari: d, bulan: m, triwulan: 'ALL', tahun: y, kalender: `${y}-${m}-${d}` });
    } else if (preset === 'month') {
      setPeriodFilter({ hari: 'ALL', bulan: m, triwulan: 'ALL', tahun: y, kalender: '' });
    } else if (preset === 'quarter') {
      setPeriodFilter({ hari: 'ALL', bulan: 'ALL', triwulan: getQuarterFromMonth(mNum), tahun: y, kalender: '' });
    } else if (preset === 'year') {
      setPeriodFilter({ hari: 'ALL', bulan: 'ALL', triwulan: 'ALL', tahun: y, kalender: '' });
    } else {
      setPeriodFilter({ hari: 'ALL', bulan: 'ALL', triwulan: 'ALL', tahun: 'ALL', kalender: '' });
      setServiceFilter('ALL');
      setPoliFilter('ALL');
      setDpjpFilter('ALL');
    }
  };

  const resetTableFilters = () => {
    setTipeBarisFilter('ALL');
    setCodingFilter('ALL');
    setStatusAkhirFilter('ALL');
    setRsRujukanFilter('ALL');
    setAlasanPendingFilter('ALL');
    setTindakLanjutFilter('ALL');
    setSearch('');
  };

  const activeTableFilterCount = [
    tipeBarisFilter !== 'ALL',
    codingFilter !== 'ALL',
    statusAkhirFilter !== 'ALL',
    rsRujukanFilter !== 'ALL',
    alasanPendingFilter !== 'ALL',
    tindakLanjutFilter !== 'ALL',
    Boolean(search.trim()),
  ].filter(Boolean).length;

  const activePeriodSummary = useMemo(() => {
    if (periodFilter.kalender) return `Tanggal ${periodFilter.kalender}`;
    const parts: string[] = [];
    if (periodFilter.hari !== 'ALL') parts.push(`Tgl ${periodFilter.hari}`);
    if (periodFilter.bulan !== 'ALL') {
      const mObj = MONTH_OPTIONS.find((x) => x.value === periodFilter.bulan);
      parts.push(mObj ? mObj.label.slice(5) : periodFilter.bulan);
    }
    if (periodFilter.triwulan !== 'ALL') parts.push(`Triwulan ${periodFilter.triwulan}`);
    if (periodFilter.tahun !== 'ALL') parts.push(periodFilter.tahun);
    return parts.length > 0 ? parts.join(' ') : 'Semua Periode';
  }, [periodFilter]);

  // Check if single month selected is locked
  const selectedSingleYm = useMemo(() => {
    if (periodFilter.kalender) return periodFilter.kalender.slice(0, 7);
    if (periodFilter.tahun !== 'ALL' && periodFilter.bulan !== 'ALL') {
      return `${periodFilter.tahun}-${periodFilter.bulan}`;
    }
    return '';
  }, [periodFilter]);

  /* ---------------- CRUD & Export Handlers ---------------- */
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
      let latestBundle: RmBootstrapBundle | null = null;
      let lastMessage = 'Data berhasil dihapus.';
      for (const batch of deleteTarget.batches) {
        if (batch.ids.length === 0) continue;
        if (batch.ids.length === 1) {
          const res = await apiFetch<RmBootstrapBundle & { message: string }>(
            `/api/rm/${batch.target}/${encodeURIComponent(batch.ids[0])}`,
            { method: 'DELETE' }
          );
          latestBundle = res;
          lastMessage = res.message;
        } else {
          const res = await apiFetch<RmBootstrapBundle & { message: string }>('/api/rm/bulk-delete', {
            method: 'POST',
            body: JSON.stringify({ target: batch.target, ids: batch.ids }),
          });
          latestBundle = res;
          lastMessage = res.message;
        }
      }
      if (latestBundle) setBundle(latestBundle);
      onToast(lastMessage, 'info');
      setSelectedKeys([]);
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

  const handleUpsertLock = async (payload: {
    moduleScope: RmLockModuleScope;
    periodYm: string;
    reason: string;
    isLocked: boolean;
  }) => {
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

  const handleExportMonitoring = async (format: 'xlsx' | 'csv') => {
    setExportMenuOpen(false);
    if (filteredMonitoringRows.length === 0) {
      onToast('Tidak ada data pada filter saat ini untuk diekspor.', 'info');
      return;
    }

    const exportRows = filteredMonitoringRows.map((r, idx) => ({
      No: idx + 1,
      Kategori:
        r.source === 'pending'
          ? r.pendingTahap === 'Tahap_2'
            ? 'Pending Tahap 2'
            : 'Pending Tahap 1'
          : r.isKonsulInternal
          ? 'Konsul Internal (2 DPJP)'
          : r.isBayiSehat
          ? 'Bayi Sehat'
          : 'Reguler',
      'No. SEP': r.noSep,
      'SEP Induk': r.parentSep || '-',
      'No. RM': r.noRm,
      'Nama Pasien': r.namaPasien,
      'Jenis Kelamin': r.jenisKelamin || '-',
      Usia: r.usiaPasien || '-',
      Layanan: r.serviceCategory,
      'Poli / Ruangan': r.ruanganOrPoli,
      'Kelas / Kamar': r.kelasLabel || '-',
      'Tgl Registrasi': r.tanggalRegistrasi || '-',
      'Tgl Pulang': r.tanggalPulang || '-',
      'Tgl Acuan Klaim': r.tanggalAcuanKlaim || '-',
      'Dokter DPJP': r.dpjp || 'Belum Ada DPJP',
      'Diagnosa (ICD-10)': r.icd10 || '-',
      'Tindakan (ICD-9-CM)': r.icd9 || '-',
      'Tarif INA-CBG': r.tarifInacbg,
      'Status Koding': r.statusKoding === 'Sudah' ? 'Sudah Dicoding' : 'Belum Dicoding',
      'Status Akhir': r.statusAkhir,
      'Rujuk Eksternal': r.rujukEksternal,
      'RS Rujukan': r.rsRujukan || '-',
      'Tindak Lanjut': r.tindakLanjut || '-',
      'Alasan Pending / Kekurangan': r.alasanPending || r.ketTidakLengkap || '-',
      Catatan: r.catatan || '-',
    }));

    const stamp = new Date().toISOString().slice(0, 10);
    if (format === 'xlsx') {
      const XLSX = await import('xlsx');
      const wb = XLSX.utils.book_new();
      const ws = XLSX.utils.json_to_sheet(exportRows);
      XLSX.utils.book_append_sheet(wb, ws, 'Monitoring_RM');
      XLSX.writeFile(wb, `Monitoring_Koding_RM_${stamp}.xlsx`);
      onToast(`Export Excel berhasil (${exportRows.length} baris).`, 'success');
    } else {
      const headers = Object.keys(exportRows[0]);
      const escapeCsv = (val: unknown) => {
        const s = String(val ?? '');
        if (/[",\n\r]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
        return s;
      };
      const csvLines = [
        headers.map(escapeCsv).join(','),
        ...exportRows.map((row) => headers.map((h) => escapeCsv((row as Record<string, unknown>)[h])).join(',')),
      ];
      const blob = new Blob(['\uFEFF' + csvLines.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `Monitoring_Koding_RM_${stamp}.csv`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
      onToast(`Export CSV berhasil (${exportRows.length} baris).`, 'success');
    }
  };

  const toggleSelectRow = (rowKey: string) => {
    setSelectedKeys((prev) => (prev.includes(rowKey) ? prev.filter((k) => k !== rowKey) : [...prev, rowKey]));
  };

  const openEditRow = (row: UnifiedMonitoringRow) => {
    if (row.source === 'inap' && row.rawInap) {
      setModalMode({ kind: 'inap', record: row.rawInap });
    } else if (row.source === 'jalan' && row.rawJalan) {
      setModalMode({ kind: 'jalan', record: row.rawJalan });
    } else if (row.source === 'pending' && row.rawPending) {
      setModalMode({ kind: 'pending', record: row.rawPending, defaultStage: row.rawPending.tahap });
    }
  };

  const openBulkDeleteSelected = () => {
    const byTarget: Record<'inap' | 'jalan' | 'pending', string[]> = { inap: [], jalan: [], pending: [] };
    selectedKeys.forEach((k) => {
      const [src, id] = k.split(':');
      if (src === 'inap' || src === 'jalan' || src === 'pending') {
        byTarget[src].push(id);
      }
    });
    const batches = (['inap', 'jalan', 'pending'] as const)
      .filter((t) => byTarget[t].length > 0)
      .map((t) => ({ target: t, ids: byTarget[t] }));
    if (batches.length === 0) return;
    setDeleteTarget({
      batches,
      title: `Hapus ${selectedKeys.length} Data Terpilih?`,
      desc: 'Tindakan ini akan menghapus seluruh baris yang Anda centang pada tabel monitoring (periode terkunci otomatis dilindungi).',
    });
  };

  const handleStartSecondDpjpKonsul = (prefill: RmKonsulPrefill) => {
    setModalMode({ kind: prefill.kind, record: null, prefillKonsul: prefill });
  };

  /* ---------------- Loading & Error States ---------------- */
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

  const currentPeriodLocked = selectedSingleYm
    ? findActiveLockForPeriod(bundle.locks, 'CBGS_REGULER', selectedSingleYm)
    : null;
  const scaleCls = getScaleClasses(tableScale);

  const selectCls =
    'w-full px-2.5 py-2 rounded-xl bg-[#F3F6F4] dark:bg-[#0B1410] border border-[#DCE5DF] dark:border-[#243B31] text-xs font-semibold text-[#0F1E17] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#15803D]/30';

  return (
    <div className="space-y-4">
      {/* Header Banner */}
      <div className="bg-white dark:bg-[#111D18] border border-[#DCE5DF] dark:border-[#243B31] rounded-3xl p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div>
          <h2 className="text-base sm:text-lg font-bold text-[#0F1E17] dark:text-white flex items-center gap-2">
            <ClipboardCheck className="w-5 h-5 text-[#15803D] dark:text-[#34D399]" />
            Unit Rekam Medis (RM) — Koding &amp; Klaim
          </h2>
          <p className="text-xs text-[#55695E] dark:text-[#9BB2A5] mt-0.5">
            Antrean koding Belum/Sudah Dicoding (ICD-10 &amp; ICD-9-CM 2010), Konsul Internal 2 DPJP, Pending Tahap 1 &amp; 2, Import Cerdas &amp; Kunci Periode.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {allowWrite && (
            <button
              type="button"
              onClick={() => {
                if (tab === 'pending') {
                  setModalMode({ kind: 'pending', record: null, defaultStage: pendingStage });
                } else {
                  setModalMode({
                    kind: serviceFilter === 'Rawat Jalan' || serviceFilter === 'IGD' ? 'jalan' : 'inap',
                    record: null,
                  });
                }
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-2xl bg-[#064E3B] hover:bg-[#053D2E] text-white text-xs font-bold whitespace-nowrap cursor-pointer transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
              {tab === 'pending'
                ? `Tambah Pending ${pendingStage === 'Tahap_2' ? 'T2' : 'T1'}`
                : 'Input Pasien / SEP'}
            </button>
          )}
          <button
            type="button"
            onClick={() => void loadData()}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-2xl bg-[#F3F6F4] dark:bg-[#0B1410] border border-[#DCE5DF] dark:border-[#243B31] text-xs font-semibold text-[#0F1E17] dark:text-white hover:bg-[#E7F0EA] dark:hover:bg-[#162720] whitespace-nowrap cursor-pointer transition-colors"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Tarik Ulang
          </button>
          {allowDelete && (
            <button
              type="button"
              onClick={() => void handleResetDemo()}
              title="Reset data demo lokal RM ke kondisi awal"
              className="inline-flex items-center gap-1 px-3 py-2 rounded-2xl border border-[#DCE5DF] dark:border-[#243B31] text-xs font-semibold text-[#55695E] dark:text-[#9BB2A5] hover:bg-[#F3F6F4] dark:hover:bg-[#162720] whitespace-nowrap cursor-pointer transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset Demo
            </button>
          )}
        </div>
      </div>

      {/* Period Lock Warning */}
      {currentPeriodLocked && (
        <div className="rounded-2xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 px-4 py-2.5 flex items-center gap-2.5 text-xs text-amber-900 dark:text-amber-200">
          <Lock className="w-4 h-4 shrink-0" />
          <span>
            Periode <strong>{formatPeriodYmLabel(selectedSingleYm)}</strong> dikunci ({currentPeriodLocked.reason || 'Periode final'}). Pengubahan &amp; penghapusan dinonaktifkan.
          </span>
        </div>
      )}

      {/* 6-Card Bento KPI Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3">
        {/* KPI 1: Total Keseluruhan (Emerald Hero) */}
        <button
          type="button"
          onClick={() => {
            resetTableFilters();
            setTab('monitoring');
          }}
          className="text-left rounded-3xl p-4 bg-[#064E3B] dark:bg-[#0D3B28] text-white border border-[#053D2E] dark:border-[#1E523D] hover:brightness-105 transition-all cursor-pointer flex flex-col justify-between"
        >
          <div className="text-[10.5px] font-bold uppercase tracking-wider text-emerald-200/90">
            Total Keseluruhan
          </div>
          <div className="text-2xl font-extrabold font-mono tabular-nums mt-1.5">
            {kpi.allRegulerCount}
          </div>
          <div className="mt-2 pt-2 border-t border-white/15 space-y-0.5 text-[10.5px] text-emerald-100/90">
            <div className="font-semibold">Sudah Koding: {kpi.codedCount} Berkas</div>
            <div className="text-emerald-200/80">
              SEP Utama: {kpi.sepUtamaCount} · Ranap: {kpi.ranapCount} · Rajal: {kpi.rajalCount}
            </div>
          </div>
        </button>

        {/* KPI 2: Siap Klaim (Lengkap) */}
        <button
          type="button"
          onClick={() => {
            resetTableFilters();
            setTipeBarisFilter('REGULER_ONLY');
            setStatusAkhirFilter('LENGKAP');
            setTab('monitoring');
          }}
          className="text-left rounded-3xl p-4 bg-white dark:bg-[#111D18] border border-[#DCE5DF] dark:border-[#243B31] hover:border-[#15803D] dark:hover:border-[#34D399] transition-colors cursor-pointer flex flex-col justify-between"
        >
          <div className="text-[10.5px] font-bold uppercase tracking-wider text-[#55695E] dark:text-[#9BB2A5]">
            Siap Klaim (Lengkap)
          </div>
          <div className="flex items-baseline gap-1.5 mt-1.5">
            <span className="text-2xl font-extrabold font-mono tabular-nums text-[#15803D] dark:text-[#34D399]">
              {kpi.lengkapCount}
            </span>
            <span className="text-xs font-bold font-mono tabular-nums text-[#55695E] dark:text-[#9BB2A5]">
              ({kpi.lengkapPct}%)
            </span>
          </div>
          <div className="mt-2 space-y-1.5">
            <progress
              value={Math.min(100, Math.max(0, kpi.lengkapPct))}
              max={100}
              aria-label={`Progres Siap Klaim ${kpi.lengkapPct}%`}
              className="block w-full h-1.5 rounded-full overflow-hidden [&::-webkit-progress-bar]:bg-[#E7F0EA] dark:[&::-webkit-progress-bar]:bg-[#1D3228] [&::-webkit-progress-value]:bg-[#15803D] dark:[&::-webkit-progress-value]:bg-[#34D399] [&::-moz-progress-bar]:bg-[#15803D] dark:[&::-moz-progress-bar]:bg-[#34D399]"
            />
            <div className="text-[10.5px] font-mono tabular-nums font-semibold text-[#0F1E17] dark:text-[#E2ECE6] truncate">
              {formatRmMoney(kpi.lengkapNominal)}
            </div>
          </div>
        </button>

        {/* KPI 3: Belum Dicoding / Belum Lengkap */}
        <button
          type="button"
          onClick={() => {
            resetTableFilters();
            setTipeBarisFilter('REGULER_ONLY');
            setCodingFilter('Belum');
            setTab('monitoring');
          }}
          className="text-left rounded-3xl p-4 bg-white dark:bg-[#111D18] border border-[#DCE5DF] dark:border-[#243B31] hover:border-amber-500 transition-colors cursor-pointer flex flex-col justify-between"
        >
          <div className="text-[10.5px] font-bold uppercase tracking-wider text-[#55695E] dark:text-[#9BB2A5]">
            Belum Koding / Lengkap
          </div>
          <div className="text-2xl font-extrabold font-mono tabular-nums text-amber-600 dark:text-amber-400 mt-1.5">
            {kpi.belumLengkapCount}
          </div>
          <div className="mt-2 pt-2 border-t border-[#E7EFEA] dark:border-[#1E3129] space-y-0.5 text-[10.5px]">
            <div className="font-semibold text-amber-700 dark:text-amber-300">
              Belum Dicoding: {kpi.uncodedCount}
            </div>
            <div className="font-mono tabular-nums text-[#55695E] dark:text-[#9BB2A5] truncate">
              {formatRmMoney(kpi.belumLengkapNominal)}
            </div>
          </div>
        </button>

        {/* KPI 4: Kasus Pending */}
        <button
          type="button"
          onClick={() => setTab('pending')}
          className="text-left rounded-3xl p-4 bg-white dark:bg-[#111D18] border border-[#DCE5DF] dark:border-[#243B31] hover:border-rose-500 transition-colors cursor-pointer flex flex-col justify-between"
        >
          <div className="text-[10.5px] font-bold uppercase tracking-wider text-[#55695E] dark:text-[#9BB2A5]">
            Kasus Pending Aktif
          </div>
          <div className="text-2xl font-extrabold font-mono tabular-nums text-rose-600 dark:text-rose-400 mt-1.5">
            {kpi.pendingActiveCount}
          </div>
          <div className="mt-2 pt-2 border-t border-[#E7EFEA] dark:border-[#1E3129] space-y-0.5 text-[10.5px]">
            <div className="font-semibold text-[#0F1E17] dark:text-white">
              T1: {kpi.pendingT1} · T2: {kpi.pendingT2}
            </div>
            <div className="font-mono tabular-nums text-[#55695E] dark:text-[#9BB2A5] truncate">
              Tertahan: {formatRmMoney(kpi.pendingNominal)}
            </div>
          </div>
        </button>

        {/* KPI 5: Berkas Konsul (2 DPJP) */}
        <button
          type="button"
          onClick={() => setTab('konsul')}
          className="text-left rounded-3xl p-4 bg-white dark:bg-[#111D18] border border-[#DCE5DF] dark:border-[#243B31] hover:border-[#15803D] dark:hover:border-[#34D399] transition-colors cursor-pointer flex flex-col justify-between"
        >
          <div className="text-[10.5px] font-bold uppercase tracking-wider text-[#55695E] dark:text-[#9BB2A5]">
            Konsul Internal (2 DPJP)
          </div>
          <div className="text-2xl font-extrabold font-mono tabular-nums text-[#0F1E17] dark:text-white mt-1.5">
            {kpi.totalKonsul}
          </div>
          <div className="mt-2 pt-2 border-t border-[#E7EFEA] dark:border-[#1E3129] space-y-0.5 text-[10.5px]">
            <div className="font-semibold text-[#15803D] dark:text-[#34D399]">
              Sudah Koding: {kpi.konsulCoded} / {kpi.totalKonsul}
            </div>
            <div className="text-[#55695E] dark:text-[#9BB2A5]">Buka Tampilan Konsul →</div>
          </div>
        </button>

        {/* KPI 6: Estimasi Total Klaim (Deep Forest Hero) */}
        <button
          type="button"
          onClick={() => {
            resetTableFilters();
            setTab('monitoring');
          }}
          className="text-left rounded-3xl p-4 bg-[#0F2A1F] dark:bg-[#132F24] text-white border border-[#1E4535] hover:brightness-110 transition-all cursor-pointer flex flex-col justify-between"
        >
          <div className="text-[10.5px] font-bold uppercase tracking-wider text-emerald-300/90">
            Estimasi Total Klaim
          </div>
          <div className="text-base sm:text-lg font-extrabold font-mono tabular-nums mt-1.5 leading-snug break-words">
            {formatRmMoney(kpi.totalTarif)}
          </div>
          <div className="mt-2 pt-2 border-t border-white/15 space-y-0.5 text-[10.5px] text-emerald-100/85">
            <div className="font-semibold">
              {kpi.sepUtamaCount} SEP + {kpi.totalKonsul} Konsul
            </div>
            <div className="text-emerald-200/75">Akumulasi Periode Terpilih</div>
          </div>
        </button>
      </div>

      {/* Global Period & Service Filter Bar */}
      <div className="bg-white dark:bg-[#111D18] border border-[#DCE5DF] dark:border-[#243B31] rounded-3xl p-4 space-y-3">
        <div className="grid grid-cols-2 sm:grid-cols-4 xl:grid-cols-8 gap-2.5">
          <div>
            <label className="block text-[10px] font-bold uppercase tracking-wider text-[#55695E] dark:text-[#9BB2A5] mb-1">
              Tanggal
            </label>
            <select
              value={periodFilter.hari}
              onChange={(e) =>
                setPeriodFilter((prev) => ({ ...prev, hari: e.target.value, kalender: '' }))
              }
              aria-label="Filter Tanggal"
              className={selectCls}
            >
              <option value="ALL">Semua Tgl</option>
              {DAY_OPTIONS.map((d) => (
                <option key={d} value={d}>
                  Tgl {d}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[10px] font-bold uppercase tracking-wider text-[#55695E] dark:text-[#9BB2A5] mb-1">
              Bulan
            </label>
            <select
              value={periodFilter.bulan}
              onChange={(e) =>
                setPeriodFilter((prev) => ({
                  ...prev,
                  bulan: e.target.value,
                  triwulan: e.target.value !== 'ALL' ? 'ALL' : prev.triwulan,
                  kalender: '',
                }))
              }
              aria-label="Filter Bulan"
              className={selectCls}
            >
              <option value="ALL">Semua Bulan</option>
              {MONTH_OPTIONS.map((m) => (
                <option key={m.value} value={m.value}>
                  {m.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[10px] font-bold uppercase tracking-wider text-[#55695E] dark:text-[#9BB2A5] mb-1">
              Triwulan
            </label>
            <select
              value={periodFilter.triwulan}
              onChange={(e) =>
                setPeriodFilter((prev) => ({
                  ...prev,
                  triwulan: e.target.value,
                  bulan: e.target.value !== 'ALL' ? 'ALL' : prev.bulan,
                  kalender: '',
                }))
              }
              aria-label="Filter Triwulan"
              className={selectCls}
            >
              <option value="ALL">Semua Q</option>
              <option value="Q1">Q1 (Jan–Mar)</option>
              <option value="Q2">Q2 (Apr–Jun)</option>
              <option value="Q3">Q3 (Jul–Sep)</option>
              <option value="Q4">Q4 (Okt–Des)</option>
            </select>
          </div>

          <div>
            <label className="block text-[10px] font-bold uppercase tracking-wider text-[#55695E] dark:text-[#9BB2A5] mb-1">
              Tahun
            </label>
            <select
              value={periodFilter.tahun}
              onChange={(e) =>
                setPeriodFilter((prev) => ({ ...prev, tahun: e.target.value, kalender: '' }))
              }
              aria-label="Filter Tahun"
              className={selectCls}
            >
              <option value="ALL">Semua Tahun</option>
              {availableYears.map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[10px] font-bold uppercase tracking-wider text-[#55695E] dark:text-[#9BB2A5] mb-1">
              Kalender Tanggal
            </label>
            <input
              type="date"
              value={periodFilter.kalender}
              onChange={(e) => {
                const v = e.target.value;
                if (v) {
                  setPeriodFilter({
                    hari: v.slice(8, 10),
                    bulan: v.slice(5, 7),
                    triwulan: 'ALL',
                    tahun: v.slice(0, 4),
                    kalender: v,
                  });
                } else {
                  setPeriodFilter((prev) => ({ ...prev, hari: 'ALL', kalender: '' }));
                }
              }}
              aria-label="Pilih Tanggal Spesifik"
              className={selectCls}
            />
          </div>

          <div>
            <label className="block text-[10px] font-bold uppercase tracking-wider text-[#55695E] dark:text-[#9BB2A5] mb-1">
              Layanan
            </label>
            <select
              value={serviceFilter}
              onChange={(e) => setServiceFilter(e.target.value as ServiceScopeFilter)}
              aria-label="Filter Layanan"
              className={selectCls}
            >
              <option value="ALL">Semua Layanan</option>
              <option value="Rawat Inap">Rawat Inap</option>
              <option value="Rawat Jalan">Rawat Jalan</option>
              <option value="IGD">IGD / PONEK</option>
            </select>
          </div>

          <div>
            <label className="block text-[10px] font-bold uppercase tracking-wider text-[#55695E] dark:text-[#9BB2A5] mb-1">
              Poli / Ruangan
            </label>
            <select
              value={poliFilter}
              onChange={(e) => setPoliFilter(e.target.value)}
              aria-label="Filter Poli atau Ruangan"
              className={selectCls}
            >
              <option value="ALL">Semua Poli / Ruangan</option>
              {poliRuanganOptions.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[10px] font-bold uppercase tracking-wider text-[#55695E] dark:text-[#9BB2A5] mb-1">
              Dokter DPJP
            </label>
            <select
              value={dpjpFilter}
              onChange={(e) => setDpjpFilter(e.target.value)}
              aria-label="Filter Dokter DPJP"
              className={selectCls}
            >
              <option value="ALL">Semua Dokter DPJP</option>
              <option value="__UNASSIGNED_DPJP__">Belum Ada DPJP</option>
              {dpjpOptions.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Quick Period Buttons & Unboxed Text Summary */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-2.5 border-t border-[#E7EFEA] dark:border-[#1E3129]">
          <div className="flex items-center gap-1.5 text-xs text-[#55695E] dark:text-[#9BB2A5] min-w-0">
            <Calendar className="w-3.5 h-3.5 text-[#15803D] dark:text-[#34D399] shrink-0" />
            <span className="truncate">
              Fokus: <strong className="text-[#0F1E17] dark:text-white">{activePeriodSummary}</strong> ·{' '}
              {serviceFilter === 'ALL' ? 'Semua Layanan' : serviceFilter}
              {dpjpFilter !== 'ALL'
                ? ` · ${dpjpFilter === '__UNASSIGNED_DPJP__' ? 'Belum Ada DPJP' : dpjpFilter}`
                : ''}{' '}
              · <strong className="font-mono tabular-nums text-[#0F1E17] dark:text-white">{kpi.allRegulerCount}</strong> berkas reguler
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                ['today', 'Hari Ini'],
                ['month', 'Bulan Ini'],
                ['quarter', 'Triwulan Ini'],
                ['year', 'Tahun Ini'],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => applyQuickPeriod(key)}
                className="px-2.5 py-1 rounded-xl bg-[#F3F6F4] dark:bg-[#0B1410] hover:bg-[#E7F0EA] dark:hover:bg-[#172C24] border border-[#DCE5DF] dark:border-[#243B31] text-[11px] font-semibold text-[#0F1E17] dark:text-[#E2ECE6] whitespace-nowrap cursor-pointer transition-colors"
              >
                {label}
              </button>
            ))}
            <button
              type="button"
              onClick={() => applyQuickPeriod('reset')}
              className="px-2.5 py-1 rounded-xl border border-[#DCE5DF] dark:border-[#243B31] text-[11px] font-semibold text-[#55695E] dark:text-[#9BB2A5] hover:bg-[#F3F6F4] dark:hover:bg-[#172C24] whitespace-nowrap cursor-pointer transition-colors"
            >
              Reset Filter
            </button>
          </div>
        </div>
      </div>

      {/* Main View Switcher Bar */}
      <div className="bg-white dark:bg-[#111D18] border border-[#DCE5DF] dark:border-[#243B31] rounded-3xl px-3 py-2.5 flex flex-col xl:flex-row xl:items-center justify-between gap-2.5">
        {!isSubTabControlled ? (
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { id: 'dashboard' as RmTab, label: 'Ringkasan Dashboard', icon: BarChart3 },
                {
                  id: 'monitoring' as RmTab,
                  label: `Tabel Monitoring (${allUnifiedRows.length})`,
                  icon: Table2,
                },
                {
                  id: 'konsul' as RmTab,
                  label: `Konsul 2 DPJP (${kpi.totalKonsul})`,
                  icon: Users,
                },
                {
                  id: 'pending' as RmTab,
                  label: `Pending T1 & T2 (${scopedPending.length})`,
                  icon: Stethoscope,
                },
                { id: 'import' as RmTab, label: 'Import Cerdas', icon: FileSpreadsheet },
                { id: 'locks' as RmTab, label: `Kunci Periode (${kpi.activeLocks})`, icon: Lock },
              ]
            ).map((item) => {
              const Icon = item.icon;
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setTab(item.id)}
                  className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-2xl text-xs font-bold whitespace-nowrap cursor-pointer transition-colors ${
                    active
                      ? 'bg-[#064E3B] text-white'
                      : 'text-[#55695E] dark:text-[#9BB2A5] hover:bg-[#F3F6F4] dark:hover:bg-[#162720]'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  {item.label}
                </button>
              );
            })}
          </div>
        ) : (
          <div className="px-2 text-xs font-semibold text-[#55695E] dark:text-[#9BB2A5]">
            Monitoring Klaim &amp; Rekam Medis
          </div>
        )}

        <div className="text-[11px] font-semibold text-[#55695E] dark:text-[#9BB2A5] px-2 whitespace-nowrap">
          Rawat Inap: <span className="font-mono tabular-nums text-[#0F1E17] dark:text-white">{kpi.ranapCount}</span> · Rajal/IGD:{' '}
          <span className="font-mono tabular-nums text-[#0F1E17] dark:text-white">{kpi.rajalCount}</span> · Progres Koding:{' '}
          <span className="font-mono tabular-nums text-[#15803D] dark:text-[#34D399]">{kpi.codingPct}%</span>
        </div>
      </div>

      {isSubTabControlled && openTabs.length === 0 && (
        <EmptySubTabsState
          moduleName="Rekam Medis & Casemix"
          tabs={MODULE_SUB_TABS.rm}
          onOpen={(k) => setTab(k as RmTab)}
        />
      )}

      {/* TAB 1: RINGKASAN DASHBOARD (5 PANELS) */}
      <SubTabKeepAlive tabKey="dashboard" activeKey={tab} openKeys={openTabs}>
        <RmAnalyticsPanel
          inap={scopedInap}
          jalan={scopedJalan}
          pending={scopedPending}
          darkMode={isDark}
          onFilterByDpjp={(dpjp) => {
            setDpjpFilter(dpjp === 'Belum Ada DPJP' ? '__UNASSIGNED_DPJP__' : dpjp);
            resetTableFilters();
            setTab('monitoring');
          }}
          onFilterByRsRujukan={(rs) => {
            resetTableFilters();
            setRsRujukanFilter(rs);
            setTab('monitoring');
          }}
          onFilterAllRujukan={() => {
            resetTableFilters();
            setRsRujukanFilter('ONLY_RUJUK');
            setTab('monitoring');
          }}
          onFilterByAlasanPending={(alasan) => {
            resetTableFilters();
            setTipeBarisFilter('SHEET_PENDING');
            setAlasanPendingFilter(alasan);
            setTab('monitoring');
          }}
          onOpenPendingTable={() => setTab('pending')}
        />
      </SubTabKeepAlive>

      {/* TAB 2: TABEL MONITORING TERPADU */}
      <SubTabKeepAlive tabKey="monitoring" activeKey={tab} openKeys={openTabs}>
        <div className="bg-white dark:bg-[#111D18] border border-[#DCE5DF] dark:border-[#243B31] rounded-3xl overflow-hidden">
          {/* Quick Service Segment Bar */}
          <div className="px-4 py-3 border-b border-[#DCE5DF] dark:border-[#243B31] flex flex-wrap items-center justify-between gap-2 bg-[#F8FBF9] dark:bg-[#0E1914]">
            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  { id: 'ALL', label: `Semua Layanan (${segmentCounts.all})`, action: () => { setServiceFilter('ALL'); setRsRujukanFilter('ALL'); } },
                  { id: 'Rawat Inap', label: `Rawat Inap (${segmentCounts.inap})`, action: () => { setServiceFilter('Rawat Inap'); setRsRujukanFilter('ALL'); } },
                  { id: 'Rawat Jalan', label: `Rawat Jalan (${segmentCounts.jalan})`, action: () => { setServiceFilter('Rawat Jalan'); setRsRujukanFilter('ALL'); } },
                  { id: 'IGD', label: `IGD (${segmentCounts.igd})`, action: () => { setServiceFilter('IGD'); setRsRujukanFilter('ALL'); } },
                ] as const
              ).map((seg) => {
                const active = serviceFilter === seg.id && rsRujukanFilter !== 'ONLY_RUJUK';
                return (
                  <button
                    key={seg.id}
                    type="button"
                    onClick={seg.action}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap cursor-pointer transition-colors ${
                      active
                        ? 'bg-[#064E3B] text-white'
                        : 'bg-white dark:bg-[#111D18] text-[#55695E] dark:text-[#9BB2A5] border border-[#DCE5DF] dark:border-[#243B31] hover:bg-[#E7F0EA] dark:hover:bg-[#172C24]'
                    }`}
                  >
                    {seg.label}
                  </button>
                );
              })}

              <button
                type="button"
                onClick={() => {
                  setServiceFilter('ALL');
                  setRsRujukanFilter(rsRujukanFilter === 'ONLY_RUJUK' ? 'ALL' : 'ONLY_RUJUK');
                }}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap cursor-pointer transition-colors ${
                  rsRujukanFilter === 'ONLY_RUJUK'
                    ? 'bg-emerald-700 text-white'
                    : 'bg-white dark:bg-[#111D18] text-[#15803D] dark:text-[#34D399] border border-[#DCE5DF] dark:border-[#243B31] hover:bg-[#E7F0EA] dark:hover:bg-[#172C24]'
                }`}
              >
                Rujuk Eksternal ({segmentCounts.rujuk})
              </button>
            </div>

            <div className="text-xs font-semibold text-[#55695E] dark:text-[#9BB2A5] font-mono tabular-nums">
              {filteredMonitoringRows.length} baris tampil
            </div>
          </div>

          {/* 2-Row Table Filter Grid (NO Verifikasi Berkas PDF filter) */}
          <div className="p-4 border-b border-[#DCE5DF] dark:border-[#243B31] space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-7 gap-2.5 items-end">
              <div>
                <label className="block text-[10px] font-bold uppercase tracking-wider text-[#55695E] dark:text-[#9BB2A5] mb-1">
                  Tipe Baris
                </label>
                <select
                  value={tipeBarisFilter}
                  onChange={(e) => setTipeBarisFilter(e.target.value as TipeBarisFilter)}
                  className={selectCls}
                >
                  <option value="ALL">Semua Baris</option>
                  <option value="SEP_UTAMA">Hanya SEP Utama</option>
                  <option value="REGULER_ONLY">Reguler (Ranap &amp; Rajal)</option>
                  <option value="SHEET_PENDING">Semua Pending (T1 + T2)</option>
                  <option value="SHEET_PENDING_1">Pending Tahap 1</option>
                  <option value="SHEET_PENDING_2">Pending Tahap 2</option>
                  <option value="KONSUL">Konsul Internal (2 DPJP)</option>
                  <option value="BAYI_SEHAT">Khusus Bayi Sehat</option>
                </select>
              </div>

              <div>
                <label className="block text-[10px] font-bold uppercase tracking-wider text-[#55695E] dark:text-[#9BB2A5] mb-1">
                  Status Koding
                </label>
                <select
                  value={codingFilter}
                  onChange={(e) => setCodingFilter(e.target.value as CodingQueueFilter)}
                  className={selectCls}
                >
                  <option value="ALL">Semua Koding</option>
                  <option value="Belum">Belum Dicoding</option>
                  <option value="Sudah">Sudah Dicoding</option>
                </select>
              </div>

              <div>
                <label className="block text-[10px] font-bold uppercase tracking-wider text-[#55695E] dark:text-[#9BB2A5] mb-1">
                  Status Akhir
                </label>
                <select
                  value={statusAkhirFilter}
                  onChange={(e) => setStatusAkhirFilter(e.target.value as StatusAkhirFilter)}
                  className={selectCls}
                >
                  <option value="ALL">Semua Status</option>
                  <option value="LENGKAP">Siap Klaim (Lengkap)</option>
                  <option value="BELUM LENGKAP">Belum Lengkap</option>
                  <option value="PENDING">Pending Aktif</option>
                  <option value="REVISED_PENDING">Eks-Pending Selesai Revisi</option>
                </select>
              </div>

              <div>
                <label className="block text-[10px] font-bold uppercase tracking-wider text-[#55695E] dark:text-[#9BB2A5] mb-1">
                  RS Rujukan
                </label>
                <select
                  value={rsRujukanFilter}
                  onChange={(e) => setRsRujukanFilter(e.target.value)}
                  className={selectCls}
                >
                  <option value="ALL">Semua RS Rujukan</option>
                  <option value="ONLY_RUJUK">Hanya Rujuk Eksternal</option>
                  {rsRujukanOptions.map((rs) => (
                    <option key={rs} value={rs}>
                      {rs}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[10px] font-bold uppercase tracking-wider text-[#55695E] dark:text-[#9BB2A5] mb-1">
                  Alasan Pending
                </label>
                <select
                  value={alasanPendingFilter}
                  onChange={(e) => setAlasanPendingFilter(e.target.value)}
                  className={selectCls}
                >
                  <option value="ALL">Semua Alasan</option>
                  {alasanPendingOptions.map((al) => (
                    <option key={al} value={al}>
                      {al}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[10px] font-bold uppercase tracking-wider text-[#55695E] dark:text-[#9BB2A5] mb-1">
                  Tindak Lanjut
                </label>
                <select
                  value={tindakLanjutFilter}
                  onChange={(e) => setTindakLanjutFilter(e.target.value)}
                  className={selectCls}
                >
                  <option value="ALL">Semua Tindak Lanjut</option>
                  {tindakLanjutOptions.map((tl) => (
                    <option key={tl} value={tl}>
                      {tl}
                    </option>
                  ))}
                </select>
              </div>

              <button
                type="button"
                onClick={resetTableFilters}
                className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border border-[#DCE5DF] dark:border-[#243B31] text-xs font-bold text-[#55695E] dark:text-[#9BB2A5] hover:bg-[#F3F6F4] dark:hover:bg-[#162720] whitespace-nowrap cursor-pointer transition-colors"
              >
                <Filter className="w-3.5 h-3.5" />
                Reset {activeTableFilterCount > 0 ? `(${activeTableFilterCount})` : ''}
              </button>
            </div>

            {/* Search + Table Scale Presets (75%-110%) + Slider + Export Dropdown */}
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2.5 pt-2 border-t border-[#E7EFEA] dark:border-[#1E3129]">
              <div className="relative flex-1 min-w-[220px] max-w-md">
                <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-[#55695E]" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Cari No. SEP, No. RM, Pasien, DPJP, ICD-10/9..."
                  className="w-full pl-8 pr-3 py-2 rounded-xl bg-[#F3F6F4] dark:bg-[#0B1410] border border-[#DCE5DF] dark:border-[#243B31] text-xs text-[#0F1E17] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#15803D]/30"
                />
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {/* Table Density / Scale Presets + Slider */}
                <div className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-[#F3F6F4] dark:bg-[#0B1410] border border-[#DCE5DF] dark:border-[#243B31]">
                  <SlidersHorizontal className="w-3.5 h-3.5 text-[#55695E] dark:text-[#9BB2A5]" />
                  <div className="flex items-center gap-0.5">
                    {SCALE_PRESETS.map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => setTableScale(preset)}
                        className={`px-1.5 py-0.5 rounded-lg text-[10.5px] font-bold font-mono tabular-nums cursor-pointer transition-colors ${
                          tableScale === preset
                            ? 'bg-[#064E3B] text-white'
                            : 'text-[#55695E] dark:text-[#9BB2A5] hover:bg-white dark:hover:bg-[#162720]'
                        }`}
                      >
                        {preset}%
                      </button>
                    ))}
                  </div>
                  <input
                    type="range"
                    min={65}
                    max={115}
                    step={5}
                    value={tableScale}
                    onChange={(e) => setTableScale(Number(e.target.value))}
                    aria-label="Ukuran skala tabel"
                    className="w-16 accent-[#064E3B] cursor-pointer hidden sm:block"
                  />
                  <span className="text-[10.5px] font-mono tabular-nums font-bold text-[#0F1E17] dark:text-white w-8 text-right">
                    {tableScale}%
                  </span>
                </div>

                {/* Export Dropdown (Excel .xlsx & CSV .csv) */}
                <div className="relative" ref={exportMenuRef}>
                  <button
                    type="button"
                    onClick={() => setExportMenuOpen((v) => !v)}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#064E3B] hover:bg-[#053D2E] text-white text-xs font-bold whitespace-nowrap cursor-pointer transition-colors"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Export
                    <ChevronDown className="w-3.5 h-3.5" />
                  </button>
                  {exportMenuOpen && (
                    <div className="absolute right-0 mt-1.5 w-48 rounded-2xl bg-white dark:bg-[#111D18] border border-[#DCE5DF] dark:border-[#243B31] shadow-lg p-1.5 z-30">
                      <button
                        type="button"
                        onClick={() => handleExportMonitoring('xlsx')}
                        className="w-full text-left px-3 py-2 rounded-xl text-xs font-semibold text-[#0F1E17] dark:text-white hover:bg-[#F3F6F4] dark:hover:bg-[#162720] flex items-center gap-2 cursor-pointer"
                      >
                        <FileSpreadsheet className="w-3.5 h-3.5 text-[#15803D] dark:text-[#34D399]" />
                        Export Excel (.xlsx)
                      </button>
                      <button
                        type="button"
                        onClick={() => handleExportMonitoring('csv')}
                        className="w-full text-left px-3 py-2 rounded-xl text-xs font-semibold text-[#0F1E17] dark:text-white hover:bg-[#F3F6F4] dark:hover:bg-[#162720] flex items-center gap-2 cursor-pointer"
                      >
                        <Download className="w-3.5 h-3.5 text-[#55695E] dark:text-[#9BB2A5]" />
                        Export CSV (.csv)
                      </button>
                    </div>
                  )}
                </div>

                {/* Bulk Delete Selected */}
                {allowDelete && selectedKeys.length > 0 && (
                  <button
                    type="button"
                    onClick={openBulkDeleteSelected}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold whitespace-nowrap cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Hapus ({selectedKeys.length})
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Unified Monitoring Data Table (ZERO PDF / ZERO Verifikasi Berkas) */}
          <div className="overflow-x-auto">
            <table className={`w-full text-left border-collapse ${scaleCls.tableText}`}>
              <thead className="bg-[#F3F6F4] dark:bg-[#0E1A15] text-[#55695E] dark:text-[#9BB2A5] text-[10px] uppercase tracking-wider border-b border-[#DCE5DF] dark:border-[#243B31]">
                <tr>
                  {allowDelete && (
                    <th className={`${scaleCls.headPad} w-8`}>
                      <input
                        type="checkbox"
                        aria-label="Pilih semua baris halaman ini"
                        checked={
                          paginatedRows.length > 0 &&
                          paginatedRows.every((r) => selectedKeys.includes(r.rowKey))
                        }
                        onChange={(e) => {
                          if (e.target.checked) {
                            setSelectedKeys((prev) =>
                              Array.from(new Set([...prev, ...paginatedRows.map((r) => r.rowKey)]))
                            );
                          } else {
                            const pageSet = new Set(paginatedRows.map((r) => r.rowKey));
                            setSelectedKeys((prev) => prev.filter((k) => !pageSet.has(k)));
                          }
                        }}
                      />
                    </th>
                  )}
                  <th className={scaleCls.headPad}>Pasien · SEP · RM</th>
                  <th className={scaleCls.headPad}>Layanan &amp; Ruangan</th>
                  <th className={scaleCls.headPad}>Tgl Klaim</th>
                  <th className={scaleCls.headPad}>Dokter DPJP</th>
                  <th className={scaleCls.headPad}>Diagnosa (ICD-10) &amp; Tindakan (ICD-9)</th>
                  <th className={`${scaleCls.headPad} text-right`}>Tarif INA-CBG</th>
                  <th className={scaleCls.headPad}>Status</th>
                  <th className={`${scaleCls.headPad} text-right`}>Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E7EFEA] dark:divide-[#1E3129]">
                {paginatedRows.length === 0 ? (
                  <tr>
                    <td
                      colSpan={allowDelete ? 9 : 8}
                      className="px-4 py-10 text-center text-xs text-[#55695E] dark:text-[#9BB2A5]"
                    >
                      Tidak ada data rekam medis yang sesuai dengan kombinasi filter saat ini.
                    </td>
                  </tr>
                ) : (
                  paginatedRows.map((row) => {
                    const locked = Boolean(
                      findActiveLockForPeriod(bundle.locks, row.lockScope, row.periodYm)
                    );
                    const isUncoded = row.statusKoding === 'Belum';
                    return (
                      <tr
                        key={row.rowKey}
                        className={`hover:bg-[#F7FAF8] dark:hover:bg-[#15241E] transition-colors ${
                          row.masukRanapExcluded ? 'opacity-65' : ''
                        }`}
                      >
                        {allowDelete && (
                          <td className={`${scaleCls.cellPad} align-top`}>
                            <input
                              type="checkbox"
                              disabled={locked}
                              checked={selectedKeys.includes(row.rowKey)}
                              onChange={() => toggleSelectRow(row.rowKey)}
                              aria-label={`Pilih ${row.namaPasien}`}
                            />
                          </td>
                        )}
                        <td className={`${scaleCls.cellPad} align-top min-w-[200px]`}>
                          <div className="font-bold text-[#0F1E17] dark:text-white flex items-center gap-1.5 flex-wrap">
                            <span>{row.namaPasien}</span>
                            {row.isKonsulInternal && (
                              <span className="text-[9.5px] font-bold text-[#15803D] dark:text-[#34D399]">
                                · Konsul 2 DPJP
                              </span>
                            )}
                            {row.isBayiSehat && (
                              <span className="text-[9.5px] font-bold text-emerald-700 dark:text-emerald-300">
                                · Bayi Sehat
                              </span>
                            )}
                            {row.source === 'pending' && (
                              <span className="text-[9.5px] font-bold text-rose-600 dark:text-rose-400">
                                · {row.pendingTahap === 'Tahap_2' ? 'Pending T2' : 'Pending T1'}
                              </span>
                            )}
                          </div>
                          <div className={`font-mono tabular-nums text-[#55695E] dark:text-[#9BB2A5] ${scaleCls.subText}`}>
                            {row.noSep} · RM {row.noRm || '-'}
                          </div>
                          {(row.jenisKelamin || row.usiaPasien) && (
                            <div className={`text-[#55695E] dark:text-[#9BB2A5] ${scaleCls.subText}`}>
                              {[row.jenisKelamin, row.usiaPasien].filter(Boolean).join(' · ')}
                            </div>
                          )}
                          {row.masukRanapExcluded && (
                            <div className={`text-amber-700 dark:text-amber-300 font-semibold ${scaleCls.subText}`}>
                              Masuk Rawat Inap (dikecualikan dari hitungan Rajal)
                            </div>
                          )}
                        </td>

                        <td className={`${scaleCls.cellPad} align-top min-w-[140px]`}>
                          <div className="font-semibold text-[#0F1E17] dark:text-white">
                            {row.ruanganOrPoli}
                          </div>
                          <div className={`text-[#55695E] dark:text-[#9BB2A5] ${scaleCls.subText}`}>
                            {row.serviceCategory}
                            {row.kelasLabel ? ` · ${row.kelasLabel}` : ''}
                          </div>
                          {row.rujukEksternal === 'Ya' && row.rsRujukan && (
                            <div className={`text-[#15803D] dark:text-[#34D399] font-semibold ${scaleCls.subText}`}>
                              Rujuk: {row.rsRujukan}
                            </div>
                          )}
                          {row.tindakLanjut && (
                            <div className={`text-[#55695E] dark:text-[#9BB2A5] ${scaleCls.subText}`}>
                              TL: {row.tindakLanjut}
                            </div>
                          )}
                        </td>

                        <td className={`${scaleCls.cellPad} align-top font-mono tabular-nums whitespace-nowrap text-[#0F1E17] dark:text-[#E2ECE6]`}>
                          <div>{row.tanggalAcuanKlaim || '-'}</div>
                          {row.tanggalRegistrasi &&
                            row.tanggalPulang &&
                            row.tanggalRegistrasi !== row.tanggalPulang && (
                              <div className={`text-[#55695E] dark:text-[#9BB2A5] ${scaleCls.subText}`}>
                                Msk {row.tanggalRegistrasi}
                              </div>
                            )}
                        </td>

                        <td className={`${scaleCls.cellPad} align-top min-w-[150px] text-[#0F1E17] dark:text-[#E2ECE6]`}>
                          {row.dpjp || (
                            <span className="italic text-[#55695E] dark:text-[#9BB2A5]">Belum Ada DPJP</span>
                          )}
                        </td>

                        <td className={`${scaleCls.cellPad} align-top min-w-[170px]`}>
                          {row.icd10 ? (
                            <div className="font-mono font-bold text-[#0F1E17] dark:text-white">
                              {row.icd10}
                            </div>
                          ) : (
                            <span className="font-semibold text-amber-700 dark:text-amber-300">
                              Belum ada ICD-10
                            </span>
                          )}
                          {row.icd9 && (
                            <div className={`font-mono text-[#55695E] dark:text-[#9BB2A5] ${scaleCls.subText}`}>
                              ICD-9: {row.icd9}
                            </div>
                          )}
                          {row.alasanPending && (
                            <div className={`text-rose-700 dark:text-rose-300 mt-0.5 ${scaleCls.subText}`}>
                              {row.alasanPending}
                            </div>
                          )}
                        </td>

                        <td className={`${scaleCls.cellPad} align-top text-right font-mono tabular-nums font-bold text-[#0F1E17] dark:text-white whitespace-nowrap`}>
                          {formatRmMoney(row.tarifInacbg)}
                        </td>

                        <td className={`${scaleCls.cellPad} align-top whitespace-nowrap`}>
                          <div className="space-y-0.5">
                            <div
                              className={`font-bold ${
                                row.statusAkhir === 'LENGKAP'
                                  ? 'text-[#15803D] dark:text-[#34D399]'
                                  : row.statusAkhir === 'PENDING'
                                  ? 'text-rose-600 dark:text-rose-400'
                                  : 'text-amber-700 dark:text-amber-400'
                              }`}
                            >
                              {row.statusAkhir === 'LENGKAP'
                                ? row.source === 'pending'
                                  ? 'Selesai Revisi'
                                  : 'Siap Klaim'
                                : row.statusAkhir === 'PENDING'
                                ? 'Pending'
                                : 'Belum Lengkap'}
                            </div>
                            <div className={`text-[#55695E] dark:text-[#9BB2A5] ${scaleCls.subText}`}>
                              {isUncoded ? 'Belum Dicoding' : 'Sudah Dicoding'}
                            </div>
                            {locked && (
                              <div className={`inline-flex items-center gap-1 text-amber-700 dark:text-amber-300 font-semibold ${scaleCls.subText}`}>
                                <Lock className="w-3 h-3" /> Terkunci
                              </div>
                            )}
                          </div>
                        </td>

                        <td className={`${scaleCls.cellPad} align-top text-right whitespace-nowrap`}>
                          <div className="inline-flex items-center gap-1">
                            {allowWrite && (
                              <button
                                type="button"
                                disabled={locked}
                                onClick={() => openEditRow(row)}
                                className={`inline-flex items-center gap-1 rounded-xl font-bold whitespace-nowrap cursor-pointer disabled:opacity-40 transition-colors ${scaleCls.btnPad} ${
                                  isUncoded
                                    ? 'bg-[#064E3B] hover:bg-[#053D2E] text-white'
                                    : 'bg-[#F3F6F4] dark:bg-[#162720] text-[#0F1E17] dark:text-white hover:bg-[#E7F0EA] dark:hover:bg-[#1E352B]'
                                }`}
                              >
                                <Pencil className="w-3 h-3" />
                                {row.source === 'pending'
                                  ? 'Revisi'
                                  : isUncoded
                                  ? 'Coding Sekarang'
                                  : 'Edit'}
                              </button>
                            )}
                            {allowDelete && !locked && (
                              <button
                                type="button"
                                onClick={() =>
                                  setDeleteTarget({
                                    batches: [{ target: row.source, ids: [row.id] }],
                                    title: `Hapus Data ${row.namaPasien}?`,
                                    desc: `No. SEP ${row.noSep} (${row.layananDetail}) akan dihapus permanen.`,
                                  })
                                }
                                title="Hapus baris ini"
                                className="p-1.5 rounded-xl text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30 cursor-pointer"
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

          {/* Pagination Footer */}
          <div className="px-4 py-3 border-t border-[#DCE5DF] dark:border-[#243B31] flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-[#55695E] dark:text-[#9BB2A5]">
            <div className="font-mono tabular-nums">
              Menampilkan{' '}
              <strong className="text-[#0F1E17] dark:text-white">
                {filteredMonitoringRows.length === 0 ? 0 : (safePage - 1) * TABLE_PAGE_SIZE + 1}
              </strong>
              –
              <strong className="text-[#0F1E17] dark:text-white">
                {Math.min(safePage * TABLE_PAGE_SIZE, filteredMonitoringRows.length)}
              </strong>{' '}
              dari{' '}
              <strong className="text-[#0F1E17] dark:text-white">{filteredMonitoringRows.length}</strong> data
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={safePage <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border border-[#DCE5DF] dark:border-[#243B31] font-semibold text-[#0F1E17] dark:text-white disabled:opacity-40 cursor-pointer hover:bg-[#F3F6F4] dark:hover:bg-[#162720]"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
                Sebelumnya
              </button>
              <span className="px-2 font-mono tabular-nums font-bold text-[#0F1E17] dark:text-white">
                {safePage} / {totalPages}
              </span>
              <button
                type="button"
                disabled={safePage >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border border-[#DCE5DF] dark:border-[#243B31] font-semibold text-[#0F1E17] dark:text-white disabled:opacity-40 cursor-pointer hover:bg-[#F3F6F4] dark:hover:bg-[#162720]"
              >
                Berikutnya
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      </SubTabKeepAlive>

      {/* TAB 3: TAMPILAN KHUSUS KONSUL INTERNAL (2 DPJP) */}
      <SubTabKeepAlive tabKey="konsul" activeKey={tab} openKeys={openTabs}>
        <RmKonsulPanel
          inap={scopedInap}
          jalan={scopedJalan}
          allInap={bundle.inap}
          allJalan={bundle.jalan}
          locks={bundle.locks}
          allowWrite={allowWrite}
          onEditInap={(rec) => setModalMode({ kind: 'inap', record: rec })}
          onEditJalan={(rec) => setModalMode({ kind: 'jalan', record: rec })}
          onCreateKonsul={() =>
            setModalMode({
              kind: serviceFilter === 'Rawat Inap' ? 'inap' : 'jalan',
              record: null,
              prefillKonsul: {
                kind: serviceFilter === 'Rawat Inap' ? 'inap' : 'jalan',
                parentSep: '',
                namaPasien: '',
                noRm: '',
                jenisKelamin: '',
                tanggalLahir: '',
                tanggalRegistrasi: new Date().toISOString().slice(0, 10),
              },
            })
          }
          onBackToMonitoring={() => {
            resetTableFilters();
            setTab('monitoring');
          }}
        />
      </SubTabKeepAlive>

      {/* TAB 4: PENDING TAHAP 1 & TAHAP 2 */}
      <SubTabKeepAlive tabKey="pending" activeKey={tab} openKeys={openTabs}>
        <div className="bg-white dark:bg-[#111D18] border border-[#DCE5DF] dark:border-[#243B31] rounded-3xl overflow-hidden">
          <div className="p-4 border-b border-[#DCE5DF] dark:border-[#243B31] flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex rounded-2xl bg-[#F3F6F4] dark:bg-[#0B1410] p-1 border border-[#DCE5DF] dark:border-[#243B31]">
                <button
                  type="button"
                  onClick={() => setPendingStage('Tahap_1')}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer transition-colors ${
                    pendingStage === 'Tahap_1'
                      ? 'bg-[#064E3B] text-white'
                      : 'text-[#55695E] dark:text-[#9BB2A5]'
                  }`}
                >
                  Pending Tahap 1 ({scopedPending.filter((p) => p.tahap === 'Tahap_1').length})
                </button>
                <button
                  type="button"
                  onClick={() => setPendingStage('Tahap_2')}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer transition-colors ${
                    pendingStage === 'Tahap_2'
                      ? 'bg-[#064E3B] text-white'
                      : 'text-[#55695E] dark:text-[#9BB2A5]'
                  }`}
                >
                  Pending Tahap 2 ({scopedPending.filter((p) => p.tahap === 'Tahap_2').length})
                </button>
              </div>
              {allowWrite && (
                <button
                  type="button"
                  onClick={() => setModalMode({ kind: 'pending', record: null, defaultStage: pendingStage })}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#064E3B] hover:bg-[#053D2E] text-white text-xs font-bold whitespace-nowrap cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Tambah Pending {pendingStage === 'Tahap_2' ? 'T2' : 'T1'}
                </button>
              )}
            </div>

            <div className="relative flex-1 max-w-sm">
              <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-[#55695E]" />
              <input
                type="text"
                value={pendingSearch}
                onChange={(e) => setPendingSearch(e.target.value)}
                placeholder="Cari SEP, RM, pasien, alasan pending..."
                className="w-full pl-8 pr-3 py-2 rounded-xl bg-[#F3F6F4] dark:bg-[#0B1410] border border-[#DCE5DF] dark:border-[#243B31] text-xs text-[#0F1E17] dark:text-white"
              />
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead className="bg-[#F3F6F4] dark:bg-[#0E1A15] text-[#55695E] dark:text-[#9BB2A5] text-[10.5px] uppercase tracking-wider border-b border-[#DCE5DF] dark:border-[#243B31]">
                <tr>
                  <th className="px-3.5 py-3">Pasien · SEP · RM</th>
                  <th className="px-3.5 py-3">Layanan &amp; DPJP</th>
                  <th className="px-3.5 py-3">Alasan Pending</th>
                  <th className="px-3.5 py-3">Revisi Koding (ICD-10 / 9)</th>
                  <th className="px-3.5 py-3 text-right">Tarif</th>
                  <th className="px-3.5 py-3">Status Revisi</th>
                  <th className="px-3.5 py-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E7EFEA] dark:divide-[#1E3129]">
                {filteredPendingTab.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-4 py-10 text-center text-[#55695E] dark:text-[#9BB2A5]">
                      Belum ada kasus Pending {pendingStage === 'Tahap_2' ? 'Tahap 2' : 'Tahap 1'} pada periode terpilih.
                    </td>
                  </tr>
                ) : (
                  filteredPendingTab.map((p) => {
                    const scope: Exclude<RmLockModuleScope, 'ALL'> =
                      p.tahap === 'Tahap_2' ? 'PENDING_2' : 'PENDING_1';
                    const locked = Boolean(findActiveLockForPeriod(bundle.locks, scope, p.periodYm));
                    return (
                      <tr key={p.id} className="hover:bg-[#F7FAF8] dark:hover:bg-[#15241E]">
                        <td className="px-3.5 py-2.5 align-top">
                          <div className="font-bold text-[#0F1E17] dark:text-white">{p.namaPasien}</div>
                          <div className="text-[10.5px] font-mono tabular-nums text-[#55695E] dark:text-[#9BB2A5]">
                            {p.noSep} · RM {p.noRm || '-'}
                          </div>
                          <div className="text-[10px] font-mono text-[#55695E] dark:text-[#9BB2A5]">
                            Acuan: {p.tanggalAcuanKlaim || p.periodYm}
                          </div>
                        </td>
                        <td className="px-3.5 py-2.5 align-top">
                          <div className="font-semibold text-[#0F1E17] dark:text-white">
                            {p.jenisLayanan}
                            {p.namaRuangan ? ` · ${p.namaRuangan}` : ''}
                          </div>
                          <div className="text-[10.5px] text-[#55695E] dark:text-[#9BB2A5]">
                            {p.namaDpjp || 'Belum Ada DPJP'}
                          </div>
                        </td>
                        <td className="px-3.5 py-2.5 align-top max-w-[240px]">
                          <div className="font-semibold text-rose-700 dark:text-rose-300">
                            {p.alasanPending || '-'}
                          </div>
                          {p.catatan && (
                            <div className="text-[10.5px] text-[#55695E] dark:text-[#9BB2A5] mt-0.5">
                              {p.catatan}
                            </div>
                          )}
                        </td>
                        <td className="px-3.5 py-2.5 align-top font-mono">
                          <div className="font-bold text-[#0F1E17] dark:text-white">
                            {p.icd10 || <span className="font-sans text-amber-700 dark:text-amber-300">Belum revisi</span>}
                          </div>
                          {p.icd9 && (
                            <div className="text-[10.5px] text-[#55695E] dark:text-[#9BB2A5]">
                              ICD-9: {p.icd9}
                            </div>
                          )}
                        </td>
                        <td className="px-3.5 py-2.5 align-top text-right font-mono tabular-nums font-bold text-[#0F1E17] dark:text-white whitespace-nowrap">
                          {formatRmMoney(p.tarifInacbg || p.tarifAsal)}
                        </td>
                        <td className="px-3.5 py-2.5 align-top whitespace-nowrap">
                          <div
                            className={`font-bold ${
                              p.selesaiRevisi
                                ? 'text-[#15803D] dark:text-[#34D399]'
                                : 'text-rose-600 dark:text-rose-400'
                            }`}
                          >
                            {p.selesaiRevisi ? 'Selesai Revisi' : 'Menunggu Revisi'}
                          </div>
                          {locked && (
                            <div className="inline-flex items-center gap-1 text-[10px] text-amber-700 dark:text-amber-300 font-semibold">
                              <Lock className="w-3 h-3" /> Terkunci
                            </div>
                          )}
                        </td>
                        <td className="px-3.5 py-2.5 align-top text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1">
                            {allowWrite && (
                              <button
                                type="button"
                                disabled={locked}
                                onClick={() =>
                                  setModalMode({ kind: 'pending', record: p, defaultStage: p.tahap })
                                }
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-[#064E3B] hover:bg-[#053D2E] text-white text-[11px] font-bold cursor-pointer disabled:opacity-40"
                              >
                                <Pencil className="w-3 h-3" />
                                Revisi
                              </button>
                            )}
                            {allowWrite && p.tahap === 'Tahap_1' && !p.selesaiRevisi && !locked && (
                              <button
                                type="button"
                                onClick={() => void handleEscalatePending(p)}
                                title="Naikkan kasus ini ke Pending Tahap 2"
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-amber-100 dark:bg-amber-900/30 text-amber-900 dark:text-amber-200 text-[11px] font-bold cursor-pointer hover:bg-amber-200 dark:hover:bg-amber-900/50"
                              >
                                <ArrowUpRight className="w-3 h-3" />
                                Naik T2
                              </button>
                            )}
                            {allowDelete && !locked && (
                              <button
                                type="button"
                                onClick={() =>
                                  setDeleteTarget({
                                    batches: [{ target: 'pending', ids: [p.id] }],
                                    title: `Hapus Pending ${p.namaPasien}?`,
                                    desc: `Data Pending ${p.tahap === 'Tahap_2' ? 'Tahap 2' : 'Tahap 1'} untuk SEP ${p.noSep} akan dihapus.`,
                                  })
                                }
                                className="p-1.5 rounded-xl text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30 cursor-pointer"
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
      </SubTabKeepAlive>

      {/* TAB 5: IMPORT CERDAS */}
      <SubTabKeepAlive tabKey="import" activeKey={tab} openKeys={openTabs}>
        <RmImportPanel
          master={master}
          locks={bundle.locks}
          canWrite={allowWrite}
          onExecuteImport={handleExecuteImport}
        />
      </SubTabKeepAlive>

      {/* TAB 6: KUNCI PERIODE */}
      <SubTabKeepAlive tabKey="locks" activeKey={tab} openKeys={openTabs}>
        <RmLockPanel
          locks={bundle.locks}
          canManage={allowLocks}
          onUpsertLock={handleUpsertLock}
          onToggleLock={handleToggleLock}
          onDeleteLock={handleDeleteLock}
        />
      </SubTabKeepAlive>

      {/* MODALS */}
      <RmClaimModal
        mode={modalMode}
        master={master}
        locks={bundle.locks}
        onClose={() => setModalMode(null)}
        onStartSecondDpjpKonsul={handleStartSecondDpjpKonsul}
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
