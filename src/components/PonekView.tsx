import React, { lazy, Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  Baby,
  BedDouble,
  ClipboardCheck,
  ClipboardList,
  Download,
  FileBarChart2,
  FileDown,
  History,
  LayoutDashboard,
  Pencil,
  Plus,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Trash2,
  Tv,
  X,
} from 'lucide-react';
import { apiFetch } from '../lib/api';

import type { UserProfile } from '../shared/types';
import {
  buildPonekMultiRekap,
  canDeletePonek,
  canEditPonekOperational,
  canManagePonekSdmKendala,
  computeAsuhanChecklistStats,
  computePonekAnalytics,
  computePonekAsuhanKinerja,
  getPonekWibToday,
  normalizeKategoriSc,
  PONEK_ASAL_RUJUKAN_OPTIONS,
  PONEK_ASUHAN_LABELS,
  PONEK_JENIS_PERSALINAN_OPTIONS,
  PONEK_KINERJA_DEFS,
  PONEK_TRIASE_OPTIONS,
  PonekAsuhanPrefill,
  PonekBed,
  PonekBedStatus,
  PonekPeriodeTipe,
  PonekScopeMode,
  PonekStateBundle,
  PonekTrxRecord,
  suggestAsuhanFromPonek,
  suggestAsuhanFromVk,
  VkTrxRecord,
} from '../shared/ponek';
import { PonekCompliancePanel } from './PonekCompliancePanel';
import { PonekDashboardPanel } from './PonekDashboardPanel';
import { PonekPatientModal, TransferVkModal, VkPatientModal } from './PonekModals';
import { PonekReportPanel } from './PonekReportPanel';

const PonekAsuhanPanel = lazy(() =>
  import('./PonekAsuhanPanel').then((m) => ({ default: m.PonekAsuhanPanel }))
);

import { MODULE_SUB_TABS } from '../shared/moduleNav';
import { EmptySubTabsState, SubTabKeepAlive } from './OpenSubTabsBar';

type PonekTab = 'dashboard' | 'board' | 'asuhan' | 'history' | 'compliance' | 'report';
type RekapSubTab = 'ponek' | 'vk' | 'asuhan' | 'emergensi' | 'rujukan' | 'tim' | 'inmSc' | 'kinerja';

interface PonekViewProps {
  user: UserProfile;
  refreshTick?: number;
  focusPonekId?: string | null;
  onFocusHandled?: () => void;
  onDataChanged?: () => void;
  onOpenTvDisplay?: () => void;
  onToast: (message: string, type?: 'success' | 'error' | 'info') => void;
  externalActiveSubTab?: string | null;
  externalOpenSubTabs?: string[];
  onExternalSubTabChange?: (tab: string) => void;
}

const BED_STATUS_LABELS: Record<PonekBedStatus, string> = {
  READY: 'Siap Pakai',
  OCCUPIED: 'Terisi',
  CLEANING: 'Pembersihan',
  MAINTENANCE: 'Perbaikan',
};

function bedStatusTone(status: PonekBedStatus, isVk: boolean): string {
  if (status === 'OCCUPIED') {
    return isVk
      ? 'border-blue-500/60 bg-blue-50/70 dark:bg-blue-950/35 dark:border-blue-500/50'
      : 'border-emerald-500/60 bg-emerald-50/70 dark:bg-emerald-950/35 dark:border-emerald-500/50';
  }
  if (status === 'CLEANING') {
    return 'border-amber-400/60 bg-amber-50/60 dark:bg-amber-950/25 dark:border-amber-600/40';
  }
  if (status === 'MAINTENANCE') {
    return 'border-slate-300 bg-slate-100/80 dark:bg-slate-900/50 dark:border-slate-700';
  }
  return 'border-slate-200 bg-white dark:bg-[#0F1A15] dark:border-[#1E3328]';
}

function triaseTextColor(triase: string): string {
  if (triase.includes('MERAH')) return 'text-rose-700 dark:text-rose-400';
  if (triase.includes('KUNING')) return 'text-amber-700 dark:text-amber-400';
  if (triase.includes('HIJAU')) return 'text-emerald-700 dark:text-emerald-400';
  return 'text-slate-600 dark:text-slate-300';
}

function vkStatusLabel(status: string): string {
  const map: Record<string, string> = {
    KALA_I: 'Kala I',
    KALA_II: 'Kala II',
    KALA_III: 'Kala III',
    KALA_IV_OBSERVASI: 'Kala IV (Obs 2 Jam)',
    SELESAI_PINDAH_NIFAS: 'Pindah Nifas',
    SELESAI_PULANG: 'Pulang',
    DIRUJUK: 'Dirujuk',
  };
  return map[status] || status;
}

export function PonekView({
  user,
  refreshTick = 0,
  focusPonekId = null,
  onFocusHandled,
  onDataChanged,
  onOpenTvDisplay,
  onToast,
  externalActiveSubTab,
  externalOpenSubTabs,
  onExternalSubTabChange,
}: PonekViewProps) {
  const today = getPonekWibToday();
  const [state, setState] = useState<(PonekStateBundle & { todayWib?: string }) | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [localActiveTab, setLocalActiveTab] = useState<PonekTab>('dashboard');
  const isSubTabControlled =
    externalOpenSubTabs !== undefined && onExternalSubTabChange !== undefined;
  const activeTab = (
    isSubTabControlled ? (externalActiveSubTab ?? null) : localActiveTab
  ) as PonekTab | null;
  const openTabs = isSubTabControlled ? externalOpenSubTabs : [localActiveTab];
  const setActiveTab = useCallback(
    (next: PonekTab) => {
      if (isSubTabControlled) onExternalSubTabChange(next);
      else setLocalActiveTab(next);
    },
    [isSubTabControlled, onExternalSubTabChange]
  );

  // Dashboard filters
  const [cakupan, setCakupan] = useState<PonekScopeMode>('GABUNGAN');
  const [tipePeriode, setTipePeriode] = useState<PonekPeriodeTipe>('BULANAN');
  const [tahun, setTahun] = useState(Number(today.slice(0, 4)));
  const [bulan, setBulan] = useState(Number(today.slice(5, 7)));
  const [triwulan, setTriwulan] = useState<'Q1' | 'Q2' | 'Q3' | 'Q4'>(
    `Q${Math.min(4, Math.max(1, Math.ceil(Number(today.slice(5, 7)) / 3)))}` as 'Q1' | 'Q2' | 'Q3' | 'Q4'
  );

  // History filters
  const defaultMonthStart = `${today.slice(0, 7)}-01`;
  const [rekapTab, setRekapTab] = useState<RekapSubTab>('ponek');
  const [fStart, setFStart] = useState(defaultMonthStart);
  const [fEnd, setFEnd] = useState(today);
  const [fKeyword, setFKeyword] = useState('');
  const [fSubUnit, setFSubUnit] = useState<PonekScopeMode>('GABUNGAN');
  const [fTriase, setFTriase] = useState('ALL');
  const [fJaminan, setFJaminan] = useState('ALL');
  const [fAsalRujukan, setFAsalRujukan] = useState('ALL');
  const [fDpjp, setFDpjp] = useState('ALL');
  const [fEmergensi, setFEmergensi] = useState('ALL');
  const [fJenisPersalinan, setFJenisPersalinan] = useState('ALL');

  // Modals
  const [ponekModalOpen, setPonekModalOpen] = useState(false);
  const [editingPonek, setEditingPonek] = useState<Partial<PonekTrxRecord> | null>(null);
  const [vkModalOpen, setVkModalOpen] = useState(false);
  const [editingVk, setEditingVk] = useState<Partial<VkTrxRecord> | null>(null);
  const [transferSource, setTransferSource] = useState<PonekTrxRecord | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<{
    target: 'PONEK' | 'VK';
    idRecord: string;
    label: string;
  } | null>(null);
  const [asuhanPrefill, setAsuhanPrefill] = useState<PonekAsuhanPrefill | null>(null);

  const canEdit = canEditPonekOperational(user);
  const canManageSdm = canManagePonekSdmKendala(user);
  const canDelete = canDeletePonek(user);

  const openAsuhanWithPrefill = useCallback((prefill: PonekAsuhanPrefill) => {
    setAsuhanPrefill(prefill);
    setActiveTab('asuhan');
  }, []);

  const fetchBootstrap = useCallback(
    async (silent = false) => {
      if (!silent) setLoading(true);
      try {
        const res = await apiFetch<PonekStateBundle & { todayWib?: string }>('/api/ponek/bootstrap');
        setState(res);
      } catch (err) {
        onToast(err instanceof Error ? err.message : 'Gagal memuat data modul PONEK & VK.', 'error');
      } finally {
        if (!silent) setLoading(false);
      }
    },
    [onToast]
  );

  useEffect(() => {
    fetchBootstrap(false);
  }, [fetchBootstrap]);

  useEffect(() => {
    if (refreshTick > 0) fetchBootstrap(true);
  }, [refreshTick, fetchBootstrap]);

  useEffect(() => {
    if (!focusPonekId || !state) return;
    const match = state.ponekTrx.find((r) => r.idPonek === focusPonekId);
    setActiveTab('board');
    if (match) {
      setEditingPonek(match);
      setPonekModalOpen(true);
    }
    onFocusHandled?.();
  }, [focusPonekId, state, onFocusHandled]);

  const analytics = useMemo(() => {
    if (!state) return null;
    return computePonekAnalytics(state, { cakupan, tipePeriode, tahun, bulan, triwulan });
  }, [state, cakupan, tipePeriode, tahun, bulan, triwulan]);

  const multiRekap = useMemo(() => {
    if (!state) return null;
    return buildPonekMultiRekap(state, {
      tglMulai: fStart,
      tglAkhir: fEnd,
      keyword: fKeyword,
      subUnit: fSubUnit,
      triase: fTriase,
      jaminan: fJaminan,
      asalRujukan: fAsalRujukan,
      dpjp: fDpjp,
      kasusEmergensi: fEmergensi,
      jenisPersalinan: fJenisPersalinan,
    });
  }, [state, fStart, fEnd, fKeyword, fSubUnit, fTriase, fJaminan, fAsalRujukan, fDpjp, fEmergensi, fJenisPersalinan]);

  const asuhanRekap = useMemo(() => {
    if (!state) return null;
    return computePonekAsuhanKinerja(state, {
      tglAwal: fStart,
      tglAkhir: fEnd,
      cakupan: fSubUnit,
    });
  }, [state, fStart, fEnd, fSubUnit]);

  const filteredAsuhanHistory = useMemo(() => {
    if (!asuhanRekap) return [];
    const kw = fKeyword.trim().toLowerCase();
    if (!kw) return asuhanRekap.filteredAsuhan;
    return asuhanRekap.filteredAsuhan.filter((a) =>
      [
        a.idAsuhan,
        a.noRm,
        a.namaPasien,
        a.bidanPenanggungJawab,
        a.jenisAsuhan,
        PONEK_ASUHAN_LABELS[a.jenisAsuhan].label,
        a.soapA,
        a.metodeKb,
        a.linkedPonekId,
        a.linkedVkId,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase()
        .includes(kw)
    );
  }, [asuhanRekap, fKeyword]);

  const ponekBeds = useMemo(() => (state ? state.beds.filter((b) => b.subUnit === 'IGD_PONEK') : []), [state]);
  const vkBeds = useMemo(() => (state ? state.beds.filter((b) => b.subUnit === 'VK_BERSALIN') : []), [state]);
  const readyVkBeds = useMemo(() => vkBeds.filter((b) => b.statusBed === 'READY'), [vkBeds]);

  const ponekById = useMemo(() => {
    const m = new Map<string, PonekTrxRecord>();
    state?.ponekTrx.forEach((p) => m.set(p.idPonek, p));
    return m;
  }, [state]);

  const vkById = useMemo(() => {
    const m = new Map<string, VkTrxRecord>();
    state?.vkTrx.forEach((v) => m.set(v.idVk, v));
    return m;
  }, [state]);

  const activePonekPatients = useMemo(() => {
    if (!state) return [];
    return state.ponekTrx.filter((p) => p.statusKunjungan === 'OBSERVASI');
  }, [state]);

  const activeVkPatients = useMemo(() => {
    if (!state) return [];
    return state.vkTrx.filter((v) =>
      ['KALA_I', 'KALA_II', 'KALA_III', 'KALA_IV_OBSERVASI'].includes(v.statusVk)
    );
  }, [state]);

  const boardCounters = useMemo(() => {
    const pMerah = activePonekPatients.filter((p) => p.triasePonek.includes('MERAH')).length;
    const pKuning = activePonekPatients.filter((p) => p.triasePonek.includes('KUNING')).length;
    const pHijau = activePonekPatients.filter((p) => p.triasePonek.includes('HIJAU')).length;
    const pPebHpp = activePonekPatients.filter(
      (p) => p.kasusPebEklamsia === 'Ya' || (p.kasusPerdarahanMaternal && p.kasusPerdarahanMaternal !== 'Tidak')
    ).length;
    const pScCito = activePonekPatients.filter((p) => p.indikasiScCitoKat1 === 'Ya').length;
    const rts = activePonekPatients
      .map((p) => p.responseTimeMenit)
      .filter((x): x is number => typeof x === 'number' && Number.isFinite(x));
    const avgRt = rts.length > 0 ? Math.round((rts.reduce((a, b) => a + b, 0) / rts.length) * 10) / 10 : null;

    const vNormal = activeVkPatients.filter((v) => v.jenisTindakanPersalinan.toLowerCase().includes('normal') || v.jenisTindakanPersalinan.toLowerCase().includes('spontan')).length;
    const vSc = activeVkPatients.filter((v) => v.jenisTindakanPersalinan.toLowerCase().includes('sc')).length;
    const vLahirHidup = activeVkPatients.reduce(
      (acc, v) => acc + (v.kondisiLahirBayi.includes('Hidup') ? Number(v.jumlahBayiLahir || 1) : 0),
      0
    );
    const vBblrAsfiksia = activeVkPatients.filter(
      (v) => v.kategoriBbl.includes('BBL') || v.kondisiLahirBayi.includes('Asfiksia')
    ).length;

    return {
      pTotal: activePonekPatients.length,
      pMerah,
      pKuning,
      pHijau,
      pPebHpp,
      pScCito,
      avgRt,
      vTotal: activeVkPatients.length,
      vNormal,
      vSc,
      vLahirHidup,
      vBblrAsfiksia,
    };
  }, [activePonekPatients, activeVkPatients]);

  const mutate = async (url: string, options: RequestInit, successFallback: string) => {
    setSaving(true);
    try {
      const res = await apiFetch<{ message?: string }>(url, options);
      onToast(res?.message || successFallback, 'success');
      await fetchBootstrap(true);
      onDataChanged?.();
      return true;
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Operasi gagal disimpan.', 'error');
      return false;
    } finally {
      setSaving(false);
    }
  };

  const handleSavePonek = async (payload: Record<string, unknown>) => {
    const ok = await mutate(
      '/api/ponek/patients',
      { method: 'POST', body: JSON.stringify(payload) },
      'Data pasien IGD PONEK tersimpan.'
    );
    if (ok) {
      setPonekModalOpen(false);
      setEditingPonek(null);
    }
  };

  const handleSaveVk = async (payload: Record<string, unknown>) => {
    const ok = await mutate(
      '/api/ponek/vk',
      { method: 'POST', body: JSON.stringify(payload) },
      'Data persalinan VK tersimpan.'
    );
    if (ok) {
      setVkModalOpen(false);
      setEditingVk(null);
    }
  };

  const handleTransferVk = async (idPonek: string, targetIdBedVk: string, catatanTransfer: string) => {
    const ok = await mutate(
      '/api/ponek/transfer-vk',
      { method: 'POST', body: JSON.stringify({ idPonek, targetIdBedVk, catatanTransfer }) },
      'Pasien berhasil ditransfer ke Kamar Bersalin (VK).'
    );
    if (ok) setTransferSource(null);
  };

  const handleBedStatus = async (bed: PonekBed, statusBed: PonekBedStatus) => {
    await mutate(
      '/api/ponek/beds/status',
      { method: 'POST', body: JSON.stringify({ idBed: bed.idBed, statusBed }) },
      `Status bed ${bed.idBed} diperbarui.`
    );
  };

  const handleCleanupBeds = async () => {
    await mutate('/api/ponek/beds/cleanup', { method: 'POST', body: JSON.stringify({}) }, 'Bed kosong berhasil dibersihkan.');
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    const ok = await mutate(
      `/api/ponek/transaksi/${deleteTarget.target}/${encodeURIComponent(deleteTarget.idRecord)}`,
      { method: 'DELETE' },
      'Transaksi berhasil dihapus.'
    );
    if (ok) setDeleteTarget(null);
  };

  const handleSaveAlatSkp = async (payload: Record<string, unknown>) => {
    await mutate('/api/ponek/alat-skp', { method: 'POST', body: JSON.stringify(payload) }, 'Checklist Kit & 6 SKP tersimpan.');
  };

  const handleSaveSdmKendala = async (payload: Record<string, unknown>) => {
    await mutate('/api/ponek/sdm-kendala', { method: 'POST', body: JSON.stringify(payload) }, 'Catatan SDM/IKM/RTL tersimpan.');
  };

  const getActiveRekapExport = () => {
    if (!multiRekap) return { title: '', headers: [] as string[], rows: [] as Array<Array<unknown>>, slug: '' };
    if (rekapTab === 'ponek') {
      return {
        title: 'Riwayat IGD Kebidanan / PONEK',
        slug: 'history-igd-ponek',
        headers: ['ID', 'Tanggal', 'Shift', 'No RM', 'Nama Pasien', 'Triase', 'Diagnosis', 'RT (mnt)', 'PEB', 'Kategori SC', 'Status'],
        rows: multiRekap.historyPonek.map((p) => {
          const kat = normalizeKategoriSc(p);
          return [
            p.idPonek,
            p.tglDatang,
            p.sif,
            p.noRm,
            p.namaPasien,
            p.triasePonek,
            `${p.kodeIcd10} ${p.diagnosisPonek}`,
            p.responseTimeMenit ?? '-',
            p.kasusPebEklamsia,
            kat === 'Kategori I' ? `Kategori I (${p.durasiTanggapScMenit ?? '-'} mnt)` : kat,
            p.statusKunjungan,
          ];
        }),
      };
    }
    if (rekapTab === 'vk') {
      return {
        title: 'Riwayat Persalinan VK',
        slug: 'history-persalinan-vk',
        headers: ['ID VK', 'Tanggal', 'No RM Ibu', 'Nama Ibu', 'Jenis Tindakan', 'DPJP', 'Bidan', 'Kategori SC', 'KB Pasca Nifas', 'IMD'],
        rows: multiRekap.historyVkDanBayi.map((v) => [
          v.idVk,
          v.tglMasukVk,
          v.noRmIbu,
          v.namaIbu,
          v.jenisTindakanPersalinan,
          v.dpjpObgyn,
          v.bidanPenolongUtama,
          normalizeKategoriSc(v),
          v.pelayananKbPascaSalin || 'Tidak',
          v.pelaksanaanImd1Jam,
        ]),
      };
    }
    if (rekapTab === 'emergensi') {
      const k = multiRekap.rekapKegawatdaruratan;
      return {
        title: 'Rekap Kegawatdaruratan Maternal & Neonatal',
        slug: 'rekap-kegawatdaruratan-ponek',
        headers: ['Kategori Kegawatdaruratan', 'Jumlah Kasus'],
        rows: [
          ['PEB / Eklamsia', k.pebEklamsia],
          ['Perdarahan Maternal / HPP', k.perdarahan],
          ['Sepsis Maternal', k.sepsis],
          ['Abortus', k.abortus],
          ['Kehamilan Ektopik Terganggu (KET)', k.ket],
          ['Partus Macet / Distosia', k.partusMacet],
          ['SC Emergensi Kategori I', k.scCito],
          ['BBLR / BBLSR', k.bblr],
          ['Asfiksia Neonatorum', k.asfiksia],
        ],
      };
    }
    if (rekapTab === 'rujukan') {
      return {
        title: 'Rekap Jejaring Rujukan Karawang Utara',
        slug: 'rekap-rujukan-ponek',
        headers: ['Faskes Perujuk', 'Kategori', 'Kunjungan PONEK', 'Transfer ke VK', 'Rujuk Keluar'],
        rows: multiRekap.rekapJejaringRujukan.map((r) => [
          r.faskes,
          r.kategori,
          r.jumlahPonek,
          r.transferVk,
          r.rujukKeluar,
        ]),
      };
    }
    if (rekapTab === 'asuhan') {
      return {
        title: 'Riwayat Asuhan Kebidanan PONEK & VK',
        slug: 'history-asuhan-kebidanan',
        headers: ['ID', 'Tanggal', 'Jam', 'Sub-Unit', 'Jenis Asuhan', 'No RM', 'Nama Pasien', 'Kondisi', 'Gawat', 'KB Pasca Nifas', 'Checklist %', 'SOAP', 'Bidan', 'Status'],
        rows: filteredAsuhanHistory.map((a) => {
          const ck = computeAsuhanChecklistStats(a);
          return [
            a.idAsuhan,
            a.tanggal,
            a.jam,
            a.subUnit === 'IGD_PONEK' ? 'IGD PONEK' : 'VK',
            PONEK_ASUHAN_LABELS[a.jenisAsuhan].label,
            a.noRm,
            a.namaPasien,
            a.statusKondisi === 'DENGAN_PENYULIT' ? 'Dengan Penyulit' : 'Normal',
            a.isGawatMaternal,
            a.kbPascaNifas === 'Ya' ? a.metodeKb || 'Ya' : 'Tidak',
            `${ck.pct}%`,
            ck.soapComplete ? 'Lengkap' : 'Belum',
            a.bidanPenanggungJawab,
            a.statusAsuhan,
          ];
        }),
      };
    }
    if (rekapTab === 'tim') {
      return {
        title: 'Rekap Kinerja Tim & 7 Poin Kinerja VK PONEK',
        slug: 'rekap-kinerja-tim-ponek',
        headers: [
          'Nama Tenaga Kesehatan',
          'Peran',
          'Kasus PONEK',
          'Kasus VK',
          'SC Cito',
          'Total Kasus',
          ...PONEK_KINERJA_DEFS.map((d) => `${d.nomor}. ${d.shortLabel}`),
          'Total 7 Kinerja',
          'Checklist %',
          'SOAP %',
        ],
        rows: [
          ...multiRekap.rekapKinerjaTim.map((t) => {
            const bMatch = asuhanRekap?.bidanRows.find(
              (b) => b.nama.toLowerCase() === t.nama.toLowerCase()
            );
            return [
              t.nama,
              t.peran,
              t.ponek,
              t.vk,
              t.scCito,
              t.ponek + t.vk,
              ...PONEK_KINERJA_DEFS.map((d) => bMatch?.kinerja[d.key] ?? 0),
              bMatch?.totalKinerja ?? 0,
              bMatch?.checklistPct !== null && bMatch?.checklistPct !== undefined
                ? `${bMatch.checklistPct.toFixed(1)}%`
                : 'TDD',
              bMatch?.soapLengkapPct !== null && bMatch?.soapLengkapPct !== undefined
                ? `${bMatch.soapLengkapPct.toFixed(1)}%`
                : 'TDD',
            ];
          }),
          ...(asuhanRekap?.bidanRows
            .filter(
              (b) =>
                !multiRekap.rekapKinerjaTim.some(
                  (t) => t.nama.toLowerCase() === b.nama.toLowerCase()
                )
            )
            .map((b) => [
              b.nama,
              'Bidan Asuhan',
              0,
              0,
              0,
              0,
              ...PONEK_KINERJA_DEFS.map((d) => b.kinerja[d.key]),
              b.totalKinerja,
              b.checklistPct !== null ? `${b.checklistPct.toFixed(1)}%` : 'TDD',
              b.soapLengkapPct !== null ? `${b.soapLengkapPct.toFixed(1)}%` : 'TDD',
            ]) || []),
        ],
      };
    }
    if (rekapTab === 'kinerja') {
      const kv = multiRekap.rekapKinerjaVkPonek;
      const sc = multiRekap.rekapKategoriSc;
      return {
        title: 'Rekap Kinerja VK PONEK (7 Butir Kegiatan) & Kategori SC (I-III)',
        slug: 'rekap-kinerja-vk-ponek',
        headers: ['No', 'Uraian Kegiatan Kinerja VK PONEK / Kategori SC', 'IGD PONEK', 'Kamar Bersalin (VK)', 'Total'],
        rows: [
          ...kv.items.map((it) => [it.no, it.label, it.ponek, it.vk, it.total]),
          ['-', 'TOTAL KINERJA VK PONEK', kv.totalPonek, kv.totalVk, kv.grandTotal],
          ['SC-1', 'SC Kategori I (Emergensi <= 30 mnt)', sc.ponekKat1, sc.vkKat1, sc.kat1],
          ['SC-2', 'SC Kategori II (Mendesak / Urgent)', sc.ponekKat2, sc.vkKat2, sc.kat2],
          ['SC-3', 'SC Kategori III (Dini / Terencana)', sc.ponekKat3, sc.vkKat3, sc.kat3],
          ['-', 'TOTAL KASUS SC (TERDEDUPLIKASI)', sc.ponekKat1 + sc.ponekKat2 + sc.ponekKat3, sc.vkKat1 + sc.vkKat2 + sc.vkKat3, sc.total],
        ],
      };
    }
    return {
      title: 'Log Harian Validasi INM SC Emergensi Kat I',
      slug: 'log-harian-inm-sc-cito',
      headers: ['Tanggal', 'No. RM', 'Pasien', 'Diagnosis', 'Jam T1', 'Jam T2', 'Durasi (mnt)', 'Status'],
      rows: multiRekap.logHarianInmSc.map((row) => [
        row.tanggal,
        row.noRm,
        row.namaPasien,
        row.diagnosis,
        row.jamT1 || '-',
        row.jamT2 || '-',
        row.durasiMenit ?? '-',
        row.status,
      ]),
    };
  };

  const handleExportCsv = async () => {
    const exp = getActiveRekapExport();
    const { exportPonekCsv } = await import('../lib/ponekExports');
    exportPonekCsv(`${exp.slug}-${fStart}-${fEnd}`, exp.headers, exp.rows);
    onToast(`CSV ${exp.title} berhasil diunduh.`, 'success');
  };

  const handleExportPdf = async () => {
    const exp = getActiveRekapExport();
    const { exportPonekHistoryPdf } = await import('../lib/ponekExports');
    await exportPonekHistoryPdf(
      exp.title,
      `Periode: ${fStart} s.d. ${fEnd} · Total Baris: ${exp.rows.length}`,
      exp.headers,
      exp.rows,
      `${exp.slug}-${fStart}-${fEnd}`
    );
    onToast(`PDF ${exp.title} berhasil diunduh.`, 'success');
  };

  const handleExportKinerjaPdf = async () => {
    if (!multiRekap) return;
    const { exportPonekKinerjaPdf } = await import('../lib/ponekExports');
    await exportPonekKinerjaPdf(
      multiRekap.rekapKinerjaVkPonek,
      multiRekap.rekapKategoriSc,
      `${fStart} s.d. ${fEnd}`
    );
    onToast('PDF Rekap Kinerja VK PONEK & Kategori SC (2 Logo Resmi) berhasil diunduh.', 'success');
  };

  if (loading && !state) {
    return (
      <div className="rounded-2xl border border-slate-200 dark:border-[#1E3328] bg-white dark:bg-[#0F1A15] p-12 text-center text-sm text-slate-500 dark:text-slate-400">
        Memuat modul mandiri PONEK &amp; Kamar Bersalin (VK)...
      </div>
    );
  }

  if (!state || !analytics) {
    return (
      <div className="rounded-2xl border border-rose-200 dark:border-rose-900/50 bg-rose-50 dark:bg-rose-950/30 p-8 text-center text-sm text-rose-700 dark:text-rose-300">
        Data PONEK &amp; VK belum tersedia. Silakan coba segarkan halaman.
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-xl font-extrabold tracking-tight text-slate-900 dark:text-white flex items-center gap-2">
            <Baby className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
            PONEK &amp; Kamar Bersalin (VK)
          </h2>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            Modul mandiri layanan maternal-neonatal: <span className="font-semibold text-emerald-700 dark:text-emerald-400">1 bed IGD PONEK (PNK-01)</span> &amp; <span className="font-semibold text-blue-700 dark:text-blue-400">4 bed Kamar Bersalin (VK-01 s.d. VK-04)</span> (pilihan bed opsional), 8 indikator mutu TDD, Kategori SC (I–III), Asuhan Kebidanan &amp; 7 butir Kinerja VK PONEK.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {onOpenTvDisplay && (
            <button
              type="button"
              onClick={onOpenTvDisplay}
              className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-700/30 bg-emerald-50 px-3 py-2 text-xs font-bold text-emerald-800 hover:bg-emerald-100 dark:border-emerald-700/50 dark:bg-emerald-950/60 dark:text-emerald-200 dark:hover:bg-emerald-900/60 cursor-pointer"
            >
              <Tv className="h-3.5 w-3.5" /> Layar TV
            </button>
          )}
          {canEdit && (
            <button
              type="button"
              disabled={saving}
              onClick={handleCleanupBeds}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-[#243B30] bg-white dark:bg-[#0F1A15] px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-[#162720] cursor-pointer disabled:opacity-50"
            >
              <Sparkles className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" /> Bersihkan Bed Kosong
            </button>
          )}
          <button
            type="button"
            onClick={() => fetchBootstrap(false)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-[#243B30] bg-white dark:bg-[#0F1A15] px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-[#162720] cursor-pointer"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} /> Segarkan
          </button>
          {canEdit && (
            <>
              <button
                type="button"
                onClick={() => {
                  setEditingPonek(null);
                  setPonekModalOpen(true);
                }}
                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 px-3.5 py-2 text-xs font-bold text-white cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" /> Pasien PONEK
              </button>
              <button
                type="button"
                onClick={() => {
                  setEditingVk(null);
                  setVkModalOpen(true);
                }}
                className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 px-3.5 py-2 text-xs font-bold text-white cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" /> Pasien VK
              </button>
            </>
          )}
        </div>
      </div>

      {/* Primary Module Tabs (hidden when controlled by sidebar + OpenSubTabsBar) */}
      {!isSubTabControlled && (
        <div className="flex items-center gap-1.5 overflow-x-auto border-b border-slate-200 dark:border-[#1E3328] pb-2">
          {(
            [
              { key: 'dashboard', label: 'Dashboard & 8 Mutu', icon: LayoutDashboard },
              { key: 'board', label: 'Papan Bed (Dual-Board)', icon: BedDouble },
              { key: 'asuhan', label: 'Asuhan Kebidanan', icon: ClipboardList },
              { key: 'history', label: 'Riwayat & 7 Rekap', icon: History },
              { key: 'compliance', label: 'Kit, 6 SKP & SDM', icon: ClipboardCheck },
              { key: 'report', label: 'Laporan PDF & PPTX', icon: FileBarChart2 },
            ] as Array<{ key: PonekTab; label: string; icon: typeof LayoutDashboard }>
          ).map((t) => {
            const Icon = t.icon;
            const active = activeTab === t.key;
            return (
              <button
                key={t.key}
                type="button"
                onClick={() => setActiveTab(t.key)}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  active
                    ? 'bg-emerald-600 text-white'
                    : 'bg-white dark:bg-[#0F1A15] text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-[#1E3328] hover:border-emerald-400'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {t.label}
              </button>
            );
          })}
        </div>
      )}

      {isSubTabControlled && openTabs.length === 0 && (
        <EmptySubTabsState
          moduleName="PONEK & VK"
          tabs={MODULE_SUB_TABS.ponek}
          onOpen={(k) => setActiveTab(k as PonekTab)}
        />
      )}

      {/* TAB 1: DASHBOARD & 8 MUTU */}
      <SubTabKeepAlive tabKey="dashboard" activeKey={activeTab} openKeys={openTabs}>
        <PonekDashboardPanel
          analytics={analytics}
          cakupan={cakupan}
          onCakupanChange={setCakupan}
          tipePeriode={tipePeriode}
          onTipePeriodeChange={setTipePeriode}
          tahun={tahun}
          onTahunChange={setTahun}
          bulan={bulan}
          onBulanChange={setBulan}
          triwulan={triwulan}
          onTriwulanChange={setTriwulan}
        />
      </SubTabKeepAlive>

      {/* TAB 2: DUAL-BOARD (1 EMERALD PONEK + 4 BLUE VK) */}
      <SubTabKeepAlive tabKey="board" activeKey={activeTab} openKeys={openTabs}>
        <div className="space-y-5">
          {/* BOARD IGD PONEK — EMERALD */}
          <section className="rounded-2xl border border-emerald-200 dark:border-emerald-900/60 bg-white dark:bg-[#0F1A15] overflow-hidden">
            <div className="px-5 py-3.5 bg-emerald-700 text-white flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-bold">Board IGD Kebidanan / PONEK (1 Bed Stabilisasi)</h3>
                <p className="text-[11px] text-emerald-100">
                  Kode PNK-01 · Tersinkronisasi dua arah real-time dengan Zona PONEK IGD &amp; Transfer 1-klik ke VK
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-3 text-[11px] font-semibold tabular-nums">
                <span>Aktif: <strong>{boardCounters.pTotal}</strong></span>
                <span>Merah: <strong>{boardCounters.pMerah}</strong></span>
                <span>Kuning: <strong>{boardCounters.pKuning}</strong></span>
                <span>Hijau: <strong>{boardCounters.pHijau}</strong></span>
                <span>PEB/HPP: <strong>{boardCounters.pPebHpp}</strong></span>
                <span>SC Cito: <strong>{boardCounters.pScCito}</strong></span>
                <span>Avg RT: <strong>{boardCounters.avgRt === null ? 'TDD' : `${boardCounters.avgRt} mnt`}</strong></span>
              </div>
            </div>

            <div className="p-4 grid grid-cols-1 max-w-md gap-3.5">
              {ponekBeds.map((bed) => {
                const patient = bed.idTransaksiAktif ? ponekById.get(bed.idTransaksiAktif) : undefined;
                return (
                  <div
                    key={bed.idBed}
                    className={`rounded-xl border p-3.5 flex flex-col justify-between gap-3 ${bedStatusTone(bed.statusBed, false)}`}
                  >
                    <div className="space-y-1.5">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="text-xs font-mono font-extrabold text-emerald-800 dark:text-emerald-300">
                            {bed.idBed}
                          </p>
                          <p className="text-[11px] font-semibold text-slate-700 dark:text-slate-200">{bed.labelBed}</p>
                        </div>
                        <span className="text-[11px] font-bold text-slate-600 dark:text-slate-300">
                          {BED_STATUS_LABELS[bed.statusBed]}
                        </span>
                      </div>

                      {patient ? (
                        <div className="pt-2 border-t border-emerald-200/70 dark:border-emerald-800/60 space-y-1 text-[11px]">
                          <p className="font-bold text-slate-900 dark:text-white truncate">{patient.namaPasien}</p>
                          <p className="font-mono text-slate-600 dark:text-slate-300">
                            RM {patient.noRm} · {patient.statusGpa || '-'} · UK {patient.usiaKehamilanMgg || '-'} mgg
                          </p>
                          <p className={`font-bold ${triaseTextColor(patient.triasePonek)}`}>
                            {patient.triasePonek}
                          </p>
                          <p className="text-slate-600 dark:text-slate-300 line-clamp-2">
                            {patient.kodeIcd10} — {patient.diagnosisPonek}
                          </p>
                          <p className="text-slate-500 dark:text-slate-400 tabular-nums">
                            RT: {patient.responseTimeMenit ?? '-'} mnt · DPJP: {patient.dpjpObgyn || '-'}
                          </p>
                        </div>
                      ) : (
                        <p className="pt-2 border-t border-slate-200/70 dark:border-[#1E3328] text-[11px] text-slate-400 dark:text-slate-500">
                          Bed kosong — {bed.kategoriKomplikasi}
                        </p>
                      )}
                    </div>

                    <div className="space-y-2 pt-1">
                      {canEdit && (
                        <select
                          value={bed.statusBed}
                          onChange={(e) => handleBedStatus(bed, e.target.value as PonekBedStatus)}
                          aria-label={`Status ${bed.idBed}`}
                          className="w-full h-8 px-2 rounded-lg border border-slate-200 dark:border-[#243B30] bg-white dark:bg-[#13201A] text-[11px] font-medium"
                        >
                          <option value="READY">Siap Pakai</option>
                          <option value="OCCUPIED">Terisi</option>
                          <option value="CLEANING">Pembersihan</option>
                          <option value="MAINTENANCE">Perbaikan</option>
                        </select>
                      )}
                      {patient && canEdit && (
                        <div className="space-y-1.5">
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => {
                                setEditingPonek(patient);
                                setPonekModalOpen(true);
                              }}
                              className="flex-1 inline-flex items-center justify-center gap-1 h-8 rounded-lg border border-emerald-300 dark:border-emerald-700 bg-white dark:bg-[#13201A] text-[11px] font-semibold text-emerald-800 dark:text-emerald-300 hover:bg-emerald-50 dark:hover:bg-emerald-950/50 cursor-pointer"
                            >
                              <Pencil className="w-3 h-3" /> Edit
                            </button>
                            <button
                              type="button"
                              onClick={() => setTransferSource(patient)}
                              className="flex-1 inline-flex items-center justify-center gap-1 h-8 rounded-lg bg-blue-600 hover:bg-blue-700 text-[11px] font-semibold text-white cursor-pointer"
                            >
                              <ArrowRight className="w-3 h-3" /> Ke VK
                            </button>
                          </div>
                          <button
                            type="button"
                            onClick={() => openAsuhanWithPrefill(suggestAsuhanFromPonek(patient))}
                            className="w-full inline-flex items-center justify-center gap-1 h-7 rounded-lg bg-teal-600 hover:bg-teal-700 text-[11px] font-semibold text-white cursor-pointer"
                          >
                            <ClipboardList className="w-3 h-3" /> + Asuhan Kebidanan
                          </button>
                        </div>
                      )}
                      {!patient && canEdit && bed.statusBed === 'READY' && (
                        <button
                          type="button"
                          onClick={() => {
                            setEditingPonek({ kodeBedPonek: bed.idBed });
                            setPonekModalOpen(true);
                          }}
                          className="w-full inline-flex items-center justify-center gap-1 h-8 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-[11px] font-semibold text-white cursor-pointer"
                        >
                          <Plus className="w-3 h-3" /> Isi Bed {bed.idBed}
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* BOARD KAMAR BERSALIN / VK — BLUE ACCENT */}
          <section className="rounded-2xl border border-blue-200 dark:border-blue-900/60 bg-white dark:bg-[#0F1A15] overflow-hidden">
            <div className="px-5 py-3.5 bg-blue-700 text-white flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-bold">Board Kamar Bersalin / VK (4 Bed Bersalin &amp; Observasi)</h3>
                <p className="text-[11px] text-blue-100">
                  Kode VK-01 s.d. VK-04 · Persalinan &amp; Observasi Terpadu
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-3 text-[11px] font-semibold tabular-nums">
                <span>Aktif: <strong>{boardCounters.vTotal}</strong></span>
                <span>Normal: <strong>{boardCounters.vNormal}</strong></span>
                <span>SC/Tindakan: <strong>{boardCounters.vSc}</strong></span>
                <span>Lahir Hidup: <strong>{boardCounters.vLahirHidup}</strong></span>
                <span>BBLR/Asfiksia: <strong>{boardCounters.vBblrAsfiksia}</strong></span>
              </div>
            </div>

            <div className="p-4 grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-3.5">
              {vkBeds.map((bed) => {
                const patient = bed.idTransaksiAktif ? vkById.get(bed.idTransaksiAktif) : undefined;
                return (
                  <div
                    key={bed.idBed}
                    className={`rounded-xl border p-3.5 flex flex-col justify-between gap-3 ${bedStatusTone(bed.statusBed, true)}`}
                  >
                    <div className="space-y-1.5">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="text-xs font-mono font-extrabold text-blue-800 dark:text-blue-300">
                            {bed.idBed}
                          </p>
                          <p className="text-[11px] font-semibold text-slate-700 dark:text-slate-200">{bed.labelBed}</p>
                        </div>
                        <span className="text-[11px] font-bold text-slate-600 dark:text-slate-300">
                          {BED_STATUS_LABELS[bed.statusBed]}
                        </span>
                      </div>

                      {patient ? (
                        <div className="pt-2 border-t border-blue-200/70 dark:border-blue-800/60 space-y-1 text-[11px]">
                          <p className="font-bold text-slate-900 dark:text-white truncate">{patient.namaIbu}</p>
                          <p className="font-mono text-slate-600 dark:text-slate-300">
                            RM {patient.noRmIbu} · {patient.statusGpa || '-'}
                          </p>
                          <p className="font-bold text-blue-700 dark:text-blue-300">{vkStatusLabel(patient.statusVk)}</p>
                          <p className="text-slate-600 dark:text-slate-300 line-clamp-2">{patient.jenisTindakanPersalinan}</p>
                          <p className="text-slate-500 dark:text-slate-400">Bidan: {patient.bidanPenolongUtama || '-'}</p>
                        </div>
                      ) : (
                        <p className="pt-2 border-t border-slate-200/70 dark:border-[#1E3328] text-[11px] text-slate-400 dark:text-slate-500">
                          Bed kosong — {bed.kategoriKomplikasi}
                        </p>
                      )}
                    </div>

                    <div className="space-y-2 pt-1">
                      {canEdit && (
                        <select
                          value={bed.statusBed}
                          onChange={(e) => handleBedStatus(bed, e.target.value as PonekBedStatus)}
                          aria-label={`Status ${bed.idBed}`}
                          className="w-full h-8 px-2 rounded-lg border border-slate-200 dark:border-[#243B30] bg-white dark:bg-[#13201A] text-[11px] font-medium"
                        >
                          <option value="READY">Siap Pakai</option>
                          <option value="OCCUPIED">Terisi</option>
                          <option value="CLEANING">Pembersihan</option>
                          <option value="MAINTENANCE">Perbaikan</option>
                        </select>
                      )}
                      {patient && canEdit && (
                        <div className="space-y-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingVk(patient);
                              setVkModalOpen(true);
                            }}
                            className="w-full inline-flex items-center justify-center gap-1 h-8 rounded-lg border border-blue-300 dark:border-blue-700 bg-white dark:bg-[#13201A] text-[11px] font-semibold text-blue-800 dark:text-blue-300 hover:bg-blue-50 dark:hover:bg-blue-950/50 cursor-pointer"
                          >
                            <Pencil className="w-3 h-3" /> Update / Partus
                          </button>
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() =>
                                openAsuhanWithPrefill(suggestAsuhanFromVk(patient, 'POST_PARTUM'))
                              }
                              className="flex-1 inline-flex items-center justify-center gap-1 h-7 rounded-lg bg-teal-600 hover:bg-teal-700 text-[11px] font-semibold text-white cursor-pointer"
                            >
                              <ClipboardList className="w-3 h-3" /> + Nifas
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                openAsuhanWithPrefill(suggestAsuhanFromVk(patient, 'BAYI_SEHAT'))
                              }
                              className="flex-1 inline-flex items-center justify-center gap-1 h-7 rounded-lg bg-sky-600 hover:bg-sky-700 text-[11px] font-semibold text-white cursor-pointer"
                            >
                              <Baby className="w-3 h-3" /> + Bayi
                            </button>
                          </div>
                        </div>
                      )}
                      {!patient && canEdit && bed.statusBed === 'READY' && (
                        <button
                          type="button"
                          onClick={() => {
                            setEditingVk({ kodeBedVk: bed.idBed });
                            setVkModalOpen(true);
                          }}
                          className="w-full inline-flex items-center justify-center gap-1 h-8 rounded-lg bg-blue-600 hover:bg-blue-700 text-[11px] font-semibold text-white cursor-pointer"
                        >
                          <Plus className="w-3 h-3" /> Isi Bed {bed.idBed}
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Active Patients Summary Lists */}
          <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
            <div className="rounded-2xl border border-slate-200 dark:border-[#1E3328] bg-white dark:bg-[#0F1A15] p-4 space-y-3">
              <h4 className="text-xs font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
                Daftar Observasi Aktif IGD PONEK ({activePonekPatients.length})
              </h4>
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-[#1E3328] text-left text-slate-500 dark:text-slate-400">
                      <th className="py-2 pr-2">Pasien / Bed</th>
                      <th className="py-2 px-2">Triase</th>
                      <th className="py-2 px-2">RT</th>
                      <th className="py-2 pl-2 text-right">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-[#1A2D24]">
                    {activePonekPatients.length === 0 ? (
                      <tr><td colSpan={4} className="py-5 text-center text-slate-400">Tidak ada pasien observasi aktif di IGD PONEK.</td></tr>
                    ) : (
                      activePonekPatients.map((p) => (
                        <tr key={p.idPonek}>
                          <td className="py-2 pr-2">
                            <p className="font-semibold text-slate-900 dark:text-white">{p.namaPasien}</p>
                            <p className="text-[11px] font-mono text-slate-500">{p.kodeBedPonek || '-'} · RM {p.noRm}</p>
                          </td>
                          <td className={`py-2 px-2 font-semibold ${triaseTextColor(p.triasePonek)}`}>
                            {p.triasePonek.split(' ')[0]}
                          </td>
                          <td className="py-2 px-2 font-mono tabular-nums">{p.responseTimeMenit ?? '-'} mnt</td>
                          <td className="py-2 pl-2 text-right whitespace-nowrap">
                            <div className="inline-flex items-center gap-1">
                              {canEdit && (
                                <>
                                  <button type="button" onClick={() => openAsuhanWithPrefill(suggestAsuhanFromPonek(p))} className="px-2 py-1 rounded-md bg-teal-600 text-white text-[11px] font-semibold cursor-pointer">
                                    + Asuhan
                                  </button>
                                  <button type="button" onClick={() => setTransferSource(p)} className="px-2 py-1 rounded-md bg-blue-600 text-white text-[11px] font-semibold cursor-pointer">
                                    Ke VK
                                  </button>
                                  <button type="button" onClick={() => { setEditingPonek(p); setPonekModalOpen(true); }} className="p-1.5 rounded-md border border-slate-200 dark:border-[#243B30] cursor-pointer" aria-label="Edit PONEK">
                                    <Pencil className="w-3 h-3" />
                                  </button>
                                </>
                              )}
                              {canDelete && (
                                <button type="button" onClick={() => setDeleteTarget({ target: 'PONEK', idRecord: p.idPonek, label: `${p.idPonek} — ${p.namaPasien}` })} className="p-1.5 rounded-md border border-rose-200 dark:border-rose-900 text-rose-600 cursor-pointer" aria-label="Hapus PONEK">
                                  <Trash2 className="w-3 h-3" />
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
            </div>

            <div className="rounded-2xl border border-slate-200 dark:border-[#1E3328] bg-white dark:bg-[#0F1A15] p-4 space-y-3">
              <h4 className="text-xs font-bold uppercase tracking-wider text-blue-700 dark:text-blue-400">
                Daftar Pasien Aktif Kamar Bersalin VK ({activeVkPatients.length})
              </h4>
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-[#1E3328] text-left text-slate-500 dark:text-slate-400">
                      <th className="py-2 pr-2">Ibu / Bed</th>
                      <th className="py-2 px-2">Fase</th>
                      <th className="py-2 px-2">Tindakan</th>
                      <th className="py-2 pl-2 text-right">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-[#1A2D24]">
                    {activeVkPatients.length === 0 ? (
                      <tr><td colSpan={4} className="py-5 text-center text-slate-400">Tidak ada pasien aktif di Kamar Bersalin VK.</td></tr>
                    ) : (
                      activeVkPatients.map((v) => (
                        <tr key={v.idVk}>
                          <td className="py-2 pr-2">
                            <p className="font-semibold text-slate-900 dark:text-white">{v.namaIbu}</p>
                            <p className="text-[11px] font-mono text-slate-500">{v.kodeBedVk || '-'} · RM {v.noRmIbu}</p>
                          </td>
                          <td className="py-2 px-2 font-semibold text-blue-700 dark:text-blue-300">{vkStatusLabel(v.statusVk)}</td>
                          <td className="py-2 px-2 text-slate-600 dark:text-slate-300">{v.jenisTindakanPersalinan}</td>
                          <td className="py-2 pl-2 text-right whitespace-nowrap">
                            <div className="inline-flex items-center gap-1">
                              {canEdit && (
                                <>
                                  <button type="button" onClick={() => openAsuhanWithPrefill(suggestAsuhanFromVk(v, 'POST_PARTUM'))} className="px-2 py-1 rounded-md bg-teal-600 text-white text-[11px] font-semibold cursor-pointer">
                                    + Asuhan
                                  </button>
                                  <button type="button" onClick={() => { setEditingVk(v); setVkModalOpen(true); }} className="p-1.5 rounded-md border border-slate-200 dark:border-[#243B30] cursor-pointer" aria-label="Edit VK">
                                    <Pencil className="w-3 h-3" />
                                  </button>
                                </>
                              )}
                              {canDelete && (
                                <button type="button" onClick={() => setDeleteTarget({ target: 'VK', idRecord: v.idVk, label: `${v.idVk} — ${v.namaIbu}` })} className="p-1.5 rounded-md border border-rose-200 dark:border-rose-900 text-rose-600 cursor-pointer" aria-label="Hapus VK">
                                  <Trash2 className="w-3 h-3" />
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
            </div>
          </div>
        </div>
      </SubTabKeepAlive>

      {/* TAB 3: ASUHAN KEBIDANAN & 7 KINERJA VK/PONEK */}
      <SubTabKeepAlive tabKey="asuhan" activeKey={activeTab} openKeys={openTabs}>
        <Suspense
          fallback={
            <div className="rounded-2xl border border-slate-200 dark:border-[#1E3328] bg-white dark:bg-[#0F1A15] p-10 text-center text-xs text-slate-500 dark:text-slate-400">
              Memuat panel Asuhan Kebidanan &amp; 7 Poin Kinerja...
            </div>
          }
        >
          <PonekAsuhanPanel
            state={state}
            user={user}
            canEdit={canEdit}
            canDelete={canDelete}
            canManageTargets={canManageSdm}
            prefill={asuhanPrefill}
            onPrefillHandled={() => setAsuhanPrefill(null)}
            onChanged={() => {
              void fetchBootstrap(true);
              onDataChanged?.();
            }}
            onToast={onToast}
          />
        </Suspense>
      </SubTabKeepAlive>

      {/* TAB 4: RIWAYAT & 7 MULTI-REKAP */}
      {multiRekap && (
      <SubTabKeepAlive tabKey="history" activeKey={activeTab} openKeys={openTabs}>
        <div className="space-y-4">
          {/* Filter Bar */}
          <div className="rounded-2xl border border-slate-200 dark:border-[#1E3328] bg-white dark:bg-[#0F1A15] p-4 space-y-3">
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5 text-xs">
              <label className="space-y-1">
                <span className="font-semibold text-slate-600 dark:text-slate-400">Tanggal Mulai</span>
                <input type="date" value={fStart} onChange={(e) => setFStart(e.target.value)} className="w-full h-9 px-2 rounded-lg border border-slate-200 dark:border-[#243B30] bg-white dark:bg-[#13201A]" />
              </label>
              <label className="space-y-1">
                <span className="font-semibold text-slate-600 dark:text-slate-400">Tanggal Akhir</span>
                <input type="date" value={fEnd} onChange={(e) => setFEnd(e.target.value)} className="w-full h-9 px-2 rounded-lg border border-slate-200 dark:border-[#243B30] bg-white dark:bg-[#13201A]" />
              </label>
              <label className="space-y-1">
                <span className="font-semibold text-slate-600 dark:text-slate-400">Cari Kata Kunci</span>
                <input type="text" value={fKeyword} onChange={(e) => setFKeyword(e.target.value)} placeholder="Nama / RM / Diagnosis / Faskes" className="w-full h-9 px-2.5 rounded-lg border border-slate-200 dark:border-[#243B30] bg-white dark:bg-[#13201A]" />
              </label>
              <label className="space-y-1">
                <span className="font-semibold text-slate-600 dark:text-slate-400">Sub-Unit</span>
                <select value={fSubUnit} onChange={(e) => setFSubUnit(e.target.value as PonekScopeMode)} className="w-full h-9 px-2 rounded-lg border border-slate-200 dark:border-[#243B30] bg-white dark:bg-[#13201A]">
                  <option value="GABUNGAN">Gabungan PONEK &amp; VK</option>
                  <option value="IGD_PONEK">IGD Kebidanan / PONEK</option>
                  <option value="VK_BERSALIN">Kamar Bersalin (VK)</option>
                </select>
              </label>
              <label className="space-y-1">
                <span className="font-semibold text-slate-600 dark:text-slate-400">Triase</span>
                <select value={fTriase} onChange={(e) => setFTriase(e.target.value)} className="w-full h-9 px-2 rounded-lg border border-slate-200 dark:border-[#243B30] bg-white dark:bg-[#13201A]">
                  <option value="ALL">Semua Triase</option>
                  {PONEK_TRIASE_OPTIONS.map((t) => (
                    <option key={t} value={t.split(' ')[0]}>{t}</option>
                  ))}
                </select>
              </label>
              <label className="space-y-1">
                <span className="font-semibold text-slate-600 dark:text-slate-400">Jaminan</span>
                <select value={fJaminan} onChange={(e) => setFJaminan(e.target.value)} className="w-full h-9 px-2 rounded-lg border border-slate-200 dark:border-[#243B30] bg-white dark:bg-[#13201A]">
                  <option value="ALL">Semua Jaminan</option>
                  {state.ref.jaminan.map((j) => <option key={j} value={j}>{j}</option>)}
                </select>
              </label>
              <label className="space-y-1">
                <span className="font-semibold text-slate-600 dark:text-slate-400">Asal Rujukan</span>
                <select value={fAsalRujukan} onChange={(e) => setFAsalRujukan(e.target.value)} className="w-full h-9 px-2 rounded-lg border border-slate-200 dark:border-[#243B30] bg-white dark:bg-[#13201A]">
                  <option value="ALL">Semua Asal</option>
                  {PONEK_ASAL_RUJUKAN_OPTIONS.map((a) => <option key={a} value={a}>{a}</option>)}
                </select>
              </label>
              <label className="space-y-1">
                <span className="font-semibold text-slate-600 dark:text-slate-400">DPJP Sp.OG</span>
                <select value={fDpjp} onChange={(e) => setFDpjp(e.target.value)} className="w-full h-9 px-2 rounded-lg border border-slate-200 dark:border-[#243B30] bg-white dark:bg-[#13201A]">
                  <option value="ALL">Semua DPJP</option>
                  {state.ref.dpjpObgyn.map((d) => <option key={d.kode} value={d.nama}>{d.nama}</option>)}
                </select>
              </label>
              <label className="space-y-1">
                <span className="font-semibold text-slate-600 dark:text-slate-400">Kasus Emergensi / SC</span>
                <select value={fEmergensi} onChange={(e) => setFEmergensi(e.target.value)} className="w-full h-9 px-2 rounded-lg border border-slate-200 dark:border-[#243B30] bg-white dark:bg-[#13201A]">
                  <option value="ALL">Semua Kasus</option>
                  <option value="PEB">PEB / Eklamsia</option>
                  <option value="HPP">Perdarahan / HPP</option>
                  <option value="SC_KAT1">SC Kategori I (Emergensi ≤ 30m)</option>
                  <option value="SC_KAT2">SC Kategori II (Mendesak)</option>
                  <option value="SC_KAT3">SC Kategori III (Elektif)</option>
                </select>
              </label>
              <label className="space-y-1">
                <span className="font-semibold text-slate-600 dark:text-slate-400">Jenis Persalinan</span>
                <select value={fJenisPersalinan} onChange={(e) => setFJenisPersalinan(e.target.value)} className="w-full h-9 px-2 rounded-lg border border-slate-200 dark:border-[#243B30] bg-white dark:bg-[#13201A]">
                  <option value="ALL">Semua Jenis</option>
                  {PONEK_JENIS_PERSALINAN_OPTIONS.map((j) => <option key={j} value={j}>{j}</option>)}
                </select>
              </label>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-[#1E3328]">
              <div className="flex items-center gap-1.5 overflow-x-auto">
                {(
                  [
                    { key: 'ponek', label: `History PONEK (${multiRekap.historyPonek.length})` },
                    { key: 'vk', label: `Persalinan VK (${multiRekap.historyVkDanBayi.length})` },
                    { key: 'asuhan', label: `Asuhan Kebidanan (${filteredAsuhanHistory.length})` },
                    { key: 'emergensi', label: 'Kegawatdaruratan' },
                    { key: 'rujukan', label: 'Jejaring Rujukan' },
                    { key: 'tim', label: 'Kinerja Tim & Sertifikasi' },
                    { key: 'inmSc', label: 'Log Harian INM SC Kat I' },
                    { key: 'kinerja', label: '7. Kinerja VK PONEK' },
                  ] as Array<{ key: RekapSubTab; label: string }>
                ).map((s) => (
                  <button
                    key={s.key}
                    type="button"
                    onClick={() => setRekapTab(s.key)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer ${
                      rekapTab === s.key
                        ? s.key === 'vk'
                          ? 'bg-blue-600 text-white'
                          : 'bg-emerald-600 text-white'
                        : 'bg-slate-100 dark:bg-[#162720] text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {s.label}
                  </button>
                ))}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button type="button" onClick={handleExportCsv} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-[#243B30] bg-white dark:bg-[#13201A] text-xs font-semibold cursor-pointer">
                  <Download className="w-3.5 h-3.5" /> CSV
                </button>
                <button type="button" onClick={handleExportKinerjaPdf} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-emerald-300 dark:border-emerald-700 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-200 text-xs font-semibold cursor-pointer">
                  <FileDown className="w-3.5 h-3.5" /> PDF Kinerja VK PONEK
                </button>
                <button type="button" onClick={handleExportPdf} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold cursor-pointer">
                  <FileDown className="w-3.5 h-3.5" /> PDF
                </button>
              </div>
            </div>
          </div>

          {/* Sub-tab Tables */}
          <div className="rounded-2xl border border-slate-200 dark:border-[#1E3328] bg-white dark:bg-[#0F1A15] p-4 overflow-x-auto">
            {rekapTab === 'ponek' && (
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-[#1E3328] text-left text-slate-500 dark:text-slate-400">
                    <th className="py-2 pr-2">ID / Tgl</th>
                    <th className="py-2 px-2">Pasien</th>
                    <th className="py-2 px-2">Triase</th>
                    <th className="py-2 px-2">Diagnosis</th>
                    <th className="py-2 px-2">RT</th>
                    <th className="py-2 px-2">PEB / SC Cito</th>
                    <th className="py-2 px-2">Status</th>
                    <th className="py-2 pl-2 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-[#1A2D24]">
                  {multiRekap.historyPonek.map((p) => (
                    <tr key={p.idPonek}>
                      <td className="py-2 pr-2 font-mono whitespace-nowrap">
                        <div className="font-semibold text-slate-900 dark:text-white">{p.idPonek}</div>
                        <div className="text-[11px] text-slate-500">{p.tglDatang}</div>
                      </td>
                      <td className="py-2 px-2">
                        <div className="font-semibold">{p.namaPasien}</div>
                        <div className="text-[11px] text-slate-500 font-mono">RM {p.noRm} · {p.jenisJaminan}</div>
                      </td>
                      <td className={`py-2 px-2 font-semibold ${triaseTextColor(p.triasePonek)}`}>{p.triasePonek.split(' ')[0]}</td>
                      <td className="py-2 px-2 max-w-[240px] truncate">{p.kodeIcd10} — {p.diagnosisPonek}</td>
                      <td className="py-2 px-2 font-mono tabular-nums">{p.responseTimeMenit ?? '-'} mnt</td>
                      <td className="py-2 px-2 text-[11px]">
                        PEB: <strong>{p.kasusPebEklamsia}</strong> · SC:{' '}
                        {(() => {
                          const kat = normalizeKategoriSc(p);
                          if (kat === 'Kategori I') {
                            return <strong className="text-rose-700 dark:text-rose-400">Kat I ({p.durasiTanggapScMenit ?? '-'} mnt)</strong>;
                          }
                          if (kat === 'Kategori II') return <strong className="text-amber-700 dark:text-amber-400">Kat II</strong>;
                          if (kat === 'Kategori III') return <strong className="text-sky-700 dark:text-sky-400">Kat III</strong>;
                          return <span>Non-SC</span>;
                        })()}
                      </td>
                      <td className="py-2 px-2 text-[11px] font-semibold">{p.statusKunjungan}</td>
                      <td className="py-2 pl-2 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          {canEdit && (
                            <>
                              <button type="button" onClick={() => openAsuhanWithPrefill(suggestAsuhanFromPonek(p))} className="px-2 py-1 rounded-md bg-teal-600 text-white text-[11px] font-semibold cursor-pointer" title="Catat Asuhan Kebidanan">
                                + Asuhan
                              </button>
                              <button type="button" onClick={() => { setEditingPonek(p); setPonekModalOpen(true); }} className="p-1.5 rounded-md border border-slate-200 dark:border-[#243B30] cursor-pointer" aria-label="Edit">
                                <Pencil className="w-3 h-3" />
                              </button>
                            </>
                          )}
                          {canDelete && (
                            <button type="button" onClick={() => setDeleteTarget({ target: 'PONEK', idRecord: p.idPonek, label: `${p.idPonek} — ${p.namaPasien}` })} className="p-1.5 rounded-md border border-rose-200 dark:border-rose-900 text-rose-600 cursor-pointer" aria-label="Hapus">
                              <Trash2 className="w-3 h-3" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                  {multiRekap.historyPonek.length === 0 && (
                    <tr><td colSpan={8} className="py-8 text-center text-slate-400">Tidak ada data IGD PONEK sesuai filter.</td></tr>
                  )}
                </tbody>
              </table>
            )}

            {rekapTab === 'vk' && (
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-[#1E3328] text-left text-slate-500 dark:text-slate-400">
                    <th className="py-2 pr-2">ID / Tgl</th>
                    <th className="py-2 px-2">Ibu</th>
                    <th className="py-2 px-2">Tindakan &amp; DPJP</th>
                    <th className="py-2 px-2">Kategori SC</th>
                    <th className="py-2 px-2">KB / IMD</th>
                    <th className="py-2 px-2">Status</th>
                    <th className="py-2 pl-2 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-[#1A2D24]">
                  {multiRekap.historyVkDanBayi.map((v) => (
                    <tr key={v.idVk}>
                      <td className="py-2 pr-2 font-mono whitespace-nowrap">
                        <div className="font-semibold text-blue-700 dark:text-blue-300">{v.idVk}</div>
                        <div className="text-[11px] text-slate-500">{v.tglMasukVk}</div>
                      </td>
                      <td className="py-2 px-2">
                        <div className="font-semibold">{v.namaIbu}</div>
                        <div className="text-[11px] text-slate-500 font-mono">RM {v.noRmIbu} · {v.statusGpa || '-'}</div>
                      </td>
                      <td className="py-2 px-2">
                        <div className="font-medium">{v.jenisTindakanPersalinan}</div>
                        <div className="text-[11px] text-slate-500">{v.dpjpObgyn} · Bidan: {v.bidanPenolongUtama}</div>
                      </td>
                      <td className="py-2 px-2 text-[11px] font-semibold">
                        {(() => {
                          const kat = normalizeKategoriSc(v);
                          if (kat === 'Kategori I') return <span className="text-rose-700 dark:text-rose-400">Kategori I</span>;
                          if (kat === 'Kategori II') return <span className="text-amber-700 dark:text-amber-400">Kategori II</span>;
                          if (kat === 'Kategori III') return <span className="text-sky-700 dark:text-sky-400">Kategori III</span>;
                          return <span className="text-slate-400 font-normal">Non-SC</span>;
                        })()}
                      </td>
                      <td className="py-2 px-2 text-[11px]">
                        KB: <strong>{v.pelayananKbPascaSalin || 'Tidak'}</strong> · IMD: <strong>{v.pelaksanaanImd1Jam}</strong>
                      </td>
                      <td className="py-2 px-2 text-[11px] font-semibold">{vkStatusLabel(v.statusVk)}</td>
                      <td className="py-2 pl-2 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          {canEdit && (
                            <>
                              <button type="button" onClick={() => openAsuhanWithPrefill(suggestAsuhanFromVk(v, 'POST_PARTUM'))} className="px-2 py-1 rounded-md bg-teal-600 text-white text-[11px] font-semibold cursor-pointer" title="Catat Asuhan Kebidanan">
                                + Asuhan
                              </button>
                              <button type="button" onClick={() => { setEditingVk(v); setVkModalOpen(true); }} className="p-1.5 rounded-md border border-slate-200 dark:border-[#243B30] cursor-pointer" aria-label="Edit">
                                <Pencil className="w-3 h-3" />
                              </button>
                            </>
                          )}
                          {canDelete && (
                            <button type="button" onClick={() => setDeleteTarget({ target: 'VK', idRecord: v.idVk, label: `${v.idVk} — ${v.namaIbu}` })} className="p-1.5 rounded-md border border-rose-200 dark:border-rose-900 text-rose-600 cursor-pointer" aria-label="Hapus">
                              <Trash2 className="w-3 h-3" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                  {multiRekap.historyVkDanBayi.length === 0 && (
                    <tr><td colSpan={7} className="py-8 text-center text-slate-400">Tidak ada data persalinan VK sesuai filter.</td></tr>
                  )}
                </tbody>
              </table>
            )}

            {rekapTab === 'asuhan' && (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600 dark:text-slate-300">
                  <span>
                    Menampilkan <strong>{filteredAsuhanHistory.length}</strong> catatan Asuhan Kebidanan (Hamil: <strong>{asuhanRekap?.byJenis.HAMIL ?? 0}</strong>, Post Partum: <strong>{asuhanRekap?.byJenis.POST_PARTUM ?? 0}</strong>, Bayi Sehat: <strong>{asuhanRekap?.byJenis.BAYI_SEHAT ?? 0}</strong>, Abortus: <strong>{asuhanRekap?.byJenis.ABORTUS ?? 0}</strong>).
                  </span>
                  <button
                    type="button"
                    onClick={() => setActiveTab('asuhan')}
                    className="px-3 py-1 rounded-lg bg-teal-600 hover:bg-teal-700 text-white font-semibold cursor-pointer"
                  >
                    Buka Form Asuhan Lengkap
                  </button>
                </div>
                <table className="w-full text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-[#1E3328] text-left text-slate-500 dark:text-slate-400">
                      <th className="py-2 pr-2">ID / Tanggal</th>
                      <th className="py-2 px-2">Jenis Asuhan</th>
                      <th className="py-2 px-2">Pasien</th>
                      <th className="py-2 px-2">Kondisi / Gawat / KB</th>
                      <th className="py-2 px-2 text-center">Checklist</th>
                      <th className="py-2 px-2">Bidan</th>
                      <th className="py-2 pl-2">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-[#1A2D24]">
                    {filteredAsuhanHistory.map((a) => {
                      const ck = computeAsuhanChecklistStats(a);
                      return (
                        <tr key={a.idAsuhan}>
                          <td className="py-2 pr-2 font-mono whitespace-nowrap">
                            <div className="font-semibold text-slate-900 dark:text-white">{a.idAsuhan}</div>
                            <div className="text-[11px] text-slate-500">{a.tanggal} · {a.jam}</div>
                          </td>
                          <td className="py-2 px-2">
                            <div className="font-semibold text-teal-700 dark:text-teal-300">{PONEK_ASUHAN_LABELS[a.jenisAsuhan].label}</div>
                            <div className="text-[11px] text-slate-500">{a.subUnit === 'IGD_PONEK' ? 'IGD PONEK' : 'VK'}</div>
                          </td>
                          <td className="py-2 px-2">
                            <div className="font-semibold">{a.namaPasien}</div>
                            <div className="text-[11px] text-slate-500 font-mono">RM {a.noRm}</div>
                          </td>
                          <td className="py-2 px-2 text-[11px]">
                            <div>{a.statusKondisi === 'DENGAN_PENYULIT' ? 'Dengan Penyulit' : 'Normal'}{a.isGawatMaternal === 'Ya' ? ' · Gawat Maternal' : ''}</div>
                            {a.kbPascaNifas === 'Ya' && (
                              <div className="text-emerald-700 dark:text-emerald-400 font-semibold">KB: {a.metodeKb || 'Ya'}</div>
                            )}
                          </td>
                          <td className="py-2 px-2 text-center font-mono tabular-nums font-bold">
                            {ck.checked}/{ck.total} ({ck.pct}%)
                          </td>
                          <td className="py-2 px-2">{a.bidanPenanggungJawab}</td>
                          <td className="py-2 pl-2 font-semibold text-[11px]">{a.statusAsuhan}</td>
                        </tr>
                      );
                    })}
                    {filteredAsuhanHistory.length === 0 && (
                      <tr><td colSpan={7} className="py-8 text-center text-slate-400">Tidak ada catatan Asuhan Kebidanan sesuai filter.</td></tr>
                    )}
                  </tbody>
                </table>
              </div>
            )}

            {rekapTab === 'emergensi' && (
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
                {[
                  { label: 'PEB / Eklamsia', val: multiRekap.rekapKegawatdaruratan.pebEklamsia },
                  { label: 'Perdarahan / HPP', val: multiRekap.rekapKegawatdaruratan.perdarahan },
                  { label: 'Sepsis Maternal', val: multiRekap.rekapKegawatdaruratan.sepsis },
                  { label: 'Abortus', val: multiRekap.rekapKegawatdaruratan.abortus },
                  { label: 'KET', val: multiRekap.rekapKegawatdaruratan.ket },
                  { label: 'Partus Macet', val: multiRekap.rekapKegawatdaruratan.partusMacet },
                  { label: 'SC Cito Kat I', val: multiRekap.rekapKegawatdaruratan.scCito },
                  { label: 'BBLR / BBLSR', val: multiRekap.rekapKegawatdaruratan.bblr },
                  { label: 'Asfiksia Neonatorum', val: multiRekap.rekapKegawatdaruratan.asfiksia },
                ].map((c) => (
                  <div key={c.label} className="rounded-xl border border-slate-200 dark:border-[#1E3328] p-3.5 bg-slate-50/70 dark:bg-[#13201A]">
                    <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">{c.label}</p>
                    <p className="mt-1 text-2xl font-extrabold font-mono tabular-nums text-slate-900 dark:text-white">{c.val}</p>
                  </div>
                ))}
              </div>
            )}

            {rekapTab === 'rujukan' && (
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-[#1E3328] text-left text-slate-500">
                    <th className="py-2 pr-3">Faskes Perujuk</th>
                    <th className="py-2 px-3">Kategori</th>
                    <th className="py-2 px-3 text-right">Kunjungan PONEK</th>
                    <th className="py-2 px-3 text-right">Transfer VK</th>
                    <th className="py-2 pl-3 text-right">Rujuk Keluar</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-[#1A2D24]">
                  {multiRekap.rekapJejaringRujukan.map((r) => (
                    <tr key={r.faskes}>
                      <td className="py-2 pr-3 font-semibold">{r.faskes}</td>
                      <td className="py-2 px-3 text-slate-600 dark:text-slate-300">{r.kategori}</td>
                      <td className="py-2 px-3 text-right font-mono tabular-nums font-bold">{r.jumlahPonek}</td>
                      <td className="py-2 px-3 text-right font-mono tabular-nums text-blue-700 dark:text-blue-300">{r.transferVk}</td>
                      <td className="py-2 pl-3 text-right font-mono tabular-nums text-amber-700 dark:text-amber-300">{r.rujukKeluar}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}

            {rekapTab === 'tim' && (
              <div className="space-y-5">
                {asuhanRekap && (
                  <div className="space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h4 className="text-xs font-extrabold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
                          7 Poin Kinerja VK &amp; PONEK (Otomatis dari Asuhan &amp; Transaksi)
                        </h4>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400">
                          Periode {fStart} s.d. {fEnd} · Rata-rata Checklist: <strong>{asuhanRekap.avgChecklistPct !== null ? `${asuhanRekap.avgChecklistPct.toFixed(1)}%` : 'TDD'}</strong> · Kelengkapan SOAP: <strong>{asuhanRekap.soapLengkapPct !== null ? `${asuhanRekap.soapLengkapPct.toFixed(1)}%` : 'TDD'}</strong>
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setActiveTab('asuhan')}
                        className="px-3 py-1 rounded-lg border border-emerald-300 dark:border-emerald-700 text-emerald-800 dark:text-emerald-300 text-xs font-semibold hover:bg-emerald-50 dark:hover:bg-emerald-950/40 cursor-pointer"
                      >
                        Atur Target &amp; Input Asuhan
                      </button>
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2.5">
                      {asuhanRekap.kinerjaItems.map((it) => (
                        <div
                          key={it.key}
                          className="rounded-xl border border-slate-200 dark:border-[#1E3328] bg-slate-50/70 dark:bg-[#13201A] p-3 flex flex-col justify-between gap-1.5"
                        >
                          <p className="text-[11px] font-bold text-slate-600 dark:text-slate-300 leading-tight">
                            {it.nomor}. {it.shortLabel}
                          </p>
                          <div className="flex items-baseline justify-between gap-1">
                            <span className="text-xl font-extrabold font-mono tabular-nums text-slate-900 dark:text-white">
                              {it.realisasi}
                            </span>
                            <span className="text-[10px] font-mono text-slate-500">
                              {it.target !== null ? `/${it.target}` : 'TDD'}
                            </span>
                          </div>
                          <span
                            className={`text-[10px] font-bold ${
                              it.status === 'TERCAPAI'
                                ? 'text-emerald-700 dark:text-emerald-400'
                                : it.status === 'EVALUASI'
                                  ? 'text-amber-700 dark:text-amber-400'
                                  : 'text-slate-400'
                            }`}
                          >
                            {it.status === 'TDD'
                              ? 'Target opsional'
                              : `${it.capaianPct?.toFixed(0) ?? 0}% · ${it.status}`}
                          </span>
                        </div>
                      ))}
                    </div>

                    <div className="overflow-x-auto pt-1">
                      <table className="w-full text-xs">
                        <thead>
                          <tr className="border-b border-slate-200 dark:border-[#1E3328] text-left text-slate-500">
                            <th className="py-2 pr-2">Bidan / Petugas</th>
                            {PONEK_KINERJA_DEFS.map((d) => (
                              <th key={d.key} className="py-2 px-1.5 text-center whitespace-nowrap" title={d.label}>
                                {d.nomor}. {d.shortLabel}
                              </th>
                            ))}
                            <th className="py-2 px-2 text-right">Total</th>
                            <th className="py-2 px-2 text-right">Checklist</th>
                            <th className="py-2 pl-2 text-right">SOAP</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 dark:divide-[#1A2D24]">
                          {asuhanRekap.bidanRows.map((b) => (
                            <tr key={b.nama}>
                              <td className="py-2 pr-2 font-semibold whitespace-nowrap">{b.nama}</td>
                              {PONEK_KINERJA_DEFS.map((d) => (
                                <td key={d.key} className="py-2 px-1.5 text-center font-mono tabular-nums">
                                  {b.kinerja[d.key]}
                                </td>
                              ))}
                              <td className="py-2 px-2 text-right font-mono tabular-nums font-bold text-emerald-700 dark:text-emerald-400">
                                {b.totalKinerja}
                              </td>
                              <td className="py-2 px-2 text-right font-mono tabular-nums">
                                {b.checklistPct !== null ? `${b.checklistPct.toFixed(0)}%` : 'TDD'}
                              </td>
                              <td className="py-2 pl-2 text-right font-mono tabular-nums">
                                {b.soapLengkapPct !== null ? `${b.soapLengkapPct.toFixed(0)}%` : 'TDD'}
                              </td>
                            </tr>
                          ))}
                          {asuhanRekap.bidanRows.length === 0 && (
                            <tr>
                              <td colSpan={11} className="py-5 text-center text-slate-400">
                                Belum ada catatan kinerja bidan pada rentang tanggal ini.
                              </td>
                            </tr>
                          )}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}

                <div className="pt-3 border-t border-slate-200 dark:border-[#1E3328] space-y-2">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                    Volume Kasus DPJP &amp; Tim Medis
                  </h4>
                  <table className="w-full text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 dark:border-[#1E3328] text-left text-slate-500">
                        <th className="py-2 pr-3">Nama Tenaga Kesehatan</th>
                        <th className="py-2 px-3">Peran</th>
                        <th className="py-2 px-3 text-right">PONEK</th>
                        <th className="py-2 px-3 text-right">VK</th>
                        <th className="py-2 px-3 text-right">SC Cito</th>
                        <th className="py-2 pl-3 text-right">Total</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-[#1A2D24]">
                      {multiRekap.rekapKinerjaTim.map((t) => (
                        <tr key={`${t.nama}-${t.peran}`}>
                          <td className="py-2 pr-3 font-semibold">{t.nama}</td>
                          <td className="py-2 px-3 text-slate-500">{t.peran}</td>
                          <td className="py-2 px-3 text-right font-mono tabular-nums">{t.ponek}</td>
                          <td className="py-2 px-3 text-right font-mono tabular-nums text-blue-700 dark:text-blue-300">{t.vk}</td>
                          <td className="py-2 px-3 text-right font-mono tabular-nums">{t.scCito}</td>
                          <td className="py-2 pl-3 text-right font-mono tabular-nums font-bold">{t.ponek + t.vk}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="pt-3 border-t border-slate-200 dark:border-[#1E3328] flex flex-wrap items-center gap-2 text-xs text-slate-600 dark:text-slate-300">
                  <ShieldCheck className="w-4 h-4 text-emerald-600" />
                  <span>
                    Sertifikasi Kompetensi Tim PONEK Tercatat: <strong>{multiRekap.sertifikasiPonek.length}</strong> personel (rincian lengkap tersedia di tab Shift, Kit, 6 SKP &amp; SDM).
                  </span>
                </div>
              </div>
            )}

            {rekapTab === 'inmSc' && (
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-[#1E3328] text-left text-slate-500">
                    <th className="py-2 pr-3">Tanggal</th>
                    <th className="py-2 px-2">No. RM</th>
                    <th className="py-2 px-2">Pasien</th>
                    <th className="py-2 px-2">Diagnosis</th>
                    <th className="py-2 px-2 text-right">Jam T1</th>
                    <th className="py-2 px-2 text-right">Jam T2</th>
                    <th className="py-2 px-2 text-right">Durasi (mnt)</th>
                    <th className="py-2 pl-3 text-right">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-[#1A2D24]">
                  {multiRekap.logHarianInmSc.map((row, idx) => (
                    <tr key={`${row.tanggal}-${row.noRm}-${idx}`}>
                      <td className="py-1.5 pr-3 font-mono whitespace-nowrap">{row.tanggal}</td>
                      <td className="py-1.5 px-2 font-mono">{row.noRm}</td>
                      <td className="py-1.5 px-2 font-semibold">{row.namaPasien}</td>
                      <td className="py-1.5 px-2 max-w-[240px] truncate">{row.diagnosis}</td>
                      <td className="py-1.5 px-2 text-right font-mono tabular-nums">{row.jamT1 || '-'}</td>
                      <td className="py-1.5 px-2 text-right font-mono tabular-nums">{row.jamT2 || '-'}</td>
                      <td className="py-1.5 px-2 text-right font-mono tabular-nums font-bold">{row.durasiMenit ?? '-'}</td>
                      <td className={`py-1.5 pl-3 text-right font-bold whitespace-nowrap ${
                        row.status.includes('TERCAPAI') || row.status.includes('Patuh') || row.status.includes('<=')
                          ? 'text-emerald-700 dark:text-emerald-400'
                          : row.status.includes('TDD') || row.status === 'Nihil Kasus'
                            ? 'text-slate-400'
                            : 'text-amber-700 dark:text-amber-400'
                      }`}>
                        {row.status}
                      </td>
                    </tr>
                  ))}
                  {multiRekap.logHarianInmSc.length === 0 && (
                    <tr><td colSpan={8} className="py-6 text-center text-slate-400">Tidak ada kasus SC Emergensi Kat I pada bulan ini.</td></tr>
                  )}
                </tbody>
              </table>
            )}

            {rekapTab === 'kinerja' && (
              <div className="space-y-6">
                <div>
                  <div className="mb-2">
                    <h4 className="text-sm font-extrabold text-emerald-700 dark:text-emerald-400">
                      Rekap Kinerja VK PONEK (7 Butir Kegiatan)
                    </h4>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      Otomatis dari transaksi IGD PONEK &amp; Kamar Bersalin (VK). Butir 7 ikut terhitung bila KB Pasca Nifas diisi.
                    </p>
                  </div>
                  <table className="w-full text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 dark:border-[#1E3328] text-left text-slate-500 dark:text-slate-400">
                        <th className="py-2 pr-2 w-10 text-center">No</th>
                        <th className="py-2 px-3">Uraian Kegiatan Kinerja VK PONEK</th>
                        <th className="py-2 px-3 text-right">IGD PONEK</th>
                        <th className="py-2 px-3 text-right">Kamar Bersalin (VK)</th>
                        <th className="py-2 pl-3 text-right">Total</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-[#1A2D24]">
                      {multiRekap.rekapKinerjaVkPonek.items.map((it) => (
                        <tr key={it.code}>
                          <td className="py-2 pr-2 text-center font-mono tabular-nums text-slate-500">{it.no}</td>
                          <td className="py-2 px-3 font-medium text-slate-800 dark:text-slate-200">{it.label}</td>
                          <td className="py-2 px-3 text-right font-mono tabular-nums">{it.ponek}</td>
                          <td className="py-2 px-3 text-right font-mono tabular-nums text-blue-700 dark:text-blue-300">{it.vk}</td>
                          <td className="py-2 pl-3 text-right font-mono tabular-nums font-bold">{it.total}</td>
                        </tr>
                      ))}
                      <tr className="bg-slate-50 dark:bg-[#13201A] font-extrabold">
                        <td className="py-2 pr-2 text-center" colSpan={2}>TOTAL KEGIATAN KINERJA VK PONEK</td>
                        <td className="py-2 px-3 text-right font-mono tabular-nums">{multiRekap.rekapKinerjaVkPonek.totalPonek}</td>
                        <td className="py-2 px-3 text-right font-mono tabular-nums text-blue-700 dark:text-blue-300">{multiRekap.rekapKinerjaVkPonek.totalVk}</td>
                        <td className="py-2 pl-3 text-right font-mono tabular-nums text-emerald-700 dark:text-emerald-400">{multiRekap.rekapKinerjaVkPonek.grandTotal}</td>
                      </tr>
                    </tbody>
                  </table>
                </div>

                <div className="pt-4 border-t border-slate-200 dark:border-[#1E3328]">
                  <div className="mb-2">
                    <h4 className="text-sm font-extrabold text-rose-700 dark:text-rose-400">
                      Rekapitulasi SC Kategori I / II / III (Terdeduplikasi)
                    </h4>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      Kasus yang tercatat di IGD PONEK lalu ditransfer ke VK tidak dihitung ganda. Hanya Kategori I yang masuk denominator INM ≤ 30 menit.
                    </p>
                  </div>
                  <table className="w-full text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 dark:border-[#1E3328] text-left text-slate-500 dark:text-slate-400">
                        <th className="py-2 pr-3">Kategori SC</th>
                        <th className="py-2 px-3 text-right">IGD PONEK</th>
                        <th className="py-2 px-3 text-right">VK (Langsung)</th>
                        <th className="py-2 px-3 text-right">Total</th>
                        <th className="py-2 pl-3">Keterangan Mutu</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-[#1A2D24]">
                      <tr>
                        <td className="py-2 pr-3 font-bold text-rose-700 dark:text-rose-400">Kategori I</td>
                        <td className="py-2 px-3 text-right font-mono tabular-nums">{multiRekap.rekapKategoriSc.ponekKat1}</td>
                        <td className="py-2 px-3 text-right font-mono tabular-nums">{multiRekap.rekapKategoriSc.vkKat1}</td>
                        <td className="py-2 px-3 text-right font-mono tabular-nums font-bold">{multiRekap.rekapKategoriSc.kat1}</td>
                        <td className="py-2 pl-3 text-slate-600 dark:text-slate-300">Emergensi (Code Green) — Masuk denominator INM Waktu Tanggap SC ≤ 30 menit</td>
                      </tr>
                      <tr>
                        <td className="py-2 pr-3 font-bold text-amber-700 dark:text-amber-400">Kategori II</td>
                        <td className="py-2 px-3 text-right font-mono tabular-nums">{multiRekap.rekapKategoriSc.ponekKat2}</td>
                        <td className="py-2 px-3 text-right font-mono tabular-nums">{multiRekap.rekapKategoriSc.vkKat2}</td>
                        <td className="py-2 px-3 text-right font-mono tabular-nums font-bold">{multiRekap.rekapKategoriSc.kat2}</td>
                        <td className="py-2 pl-3 text-slate-600 dark:text-slate-300">Mendesak (Urgent) — Tidak dihitung di denominator INM ≤ 30 menit</td>
                      </tr>
                      <tr>
                        <td className="py-2 pr-3 font-bold text-sky-700 dark:text-sky-400">Kategori III</td>
                        <td className="py-2 px-3 text-right font-mono tabular-nums">{multiRekap.rekapKategoriSc.ponekKat3}</td>
                        <td className="py-2 px-3 text-right font-mono tabular-nums">{multiRekap.rekapKategoriSc.vkKat3}</td>
                        <td className="py-2 px-3 text-right font-mono tabular-nums font-bold">{multiRekap.rekapKategoriSc.kat3}</td>
                        <td className="py-2 pl-3 text-slate-600 dark:text-slate-300">Dini / Terencana (Elektif) — Tidak dihitung di denominator INM ≤ 30 menit</td>
                      </tr>
                      <tr className="bg-slate-50 dark:bg-[#13201A] font-extrabold">
                        <td className="py-2 pr-3">TOTAL KASUS SC</td>
                        <td className="py-2 px-3 text-right font-mono tabular-nums">{multiRekap.rekapKategoriSc.ponekKat1 + multiRekap.rekapKategoriSc.ponekKat2 + multiRekap.rekapKategoriSc.ponekKat3}</td>
                        <td className="py-2 px-3 text-right font-mono tabular-nums">{multiRekap.rekapKategoriSc.vkKat1 + multiRekap.rekapKategoriSc.vkKat2 + multiRekap.rekapKategoriSc.vkKat3}</td>
                        <td className="py-2 px-3 text-right font-mono tabular-nums text-emerald-700 dark:text-emerald-400">{multiRekap.rekapKategoriSc.total}</td>
                        <td className="py-2 pl-3 text-slate-500 font-normal">Terdeduplikasi otomatis (PONEK → VK)</td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        </div>
      </SubTabKeepAlive>
      )}

      {/* TAB 4: KIT, 6 SKP & SDM */}
      <SubTabKeepAlive tabKey="compliance" activeKey={activeTab} openKeys={openTabs}>
        <PonekCompliancePanel
          state={state}
          canEdit={canEdit}
          canManageSdm={canManageSdm}
          saving={saving}
          onSaveAlatSkp={handleSaveAlatSkp}
          onSaveSdmKendala={handleSaveSdmKendala}
        />
      </SubTabKeepAlive>

      {/* TAB 5: STUDIO LAPORAN RESMI */}
      <SubTabKeepAlive tabKey="report" activeKey={activeTab} openKeys={openTabs}>
        <PonekReportPanel
          state={state}
          user={user}
          onRefresh={() => {
            void fetchBootstrap(true);
            onDataChanged?.();
          }}
          onToast={onToast}
        />
      </SubTabKeepAlive>

      {/* Modals */}
      <PonekPatientModal
        open={ponekModalOpen}
        initial={editingPonek}
        bedsPonek={ponekBeds}
        refs={state.ref}
        saving={saving}
        onClose={() => {
          setPonekModalOpen(false);
          setEditingPonek(null);
        }}
        onSave={handleSavePonek}
      />

      <TransferVkModal
        open={Boolean(transferSource)}
        source={transferSource}
        readyBedsVk={readyVkBeds}
        saving={saving}
        onClose={() => setTransferSource(null)}
        onConfirm={handleTransferVk}
      />

      <VkPatientModal
        open={vkModalOpen}
        initial={editingVk}
        bedsVk={vkBeds}
        refs={state.ref}
        saving={saving}
        onClose={() => {
          setVkModalOpen(false);
          setEditingVk(null);
        }}
        onSave={handleSaveVk}
      />

      {/* In-app Delete Confirm Modal (No window.confirm) */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-[2px] flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl bg-white dark:bg-[#0F1A15] border border-slate-200 dark:border-[#1E3328] shadow-xl p-5 space-y-4">
            <div className="flex items-start justify-between gap-2">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">Konfirmasi Hapus Transaksi</h3>
              <button type="button" onClick={() => setDeleteTarget(null)} className="p-1 rounded-lg hover:bg-slate-100 dark:hover:bg-[#1A2D24] cursor-pointer" aria-label="Tutup">
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-300">
              Anda akan menghapus catatan <strong>{deleteTarget.label}</strong> secara permanen. Bed yang terkait akan otomatis dikosongkan.
            </p>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setDeleteTarget(null)} className="px-4 py-2 rounded-lg border border-slate-200 dark:border-[#243B30] text-xs font-semibold cursor-pointer">
                Batal
              </button>
              <button type="button" disabled={saving} onClick={handleConfirmDelete} className="px-4 py-2 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold disabled:opacity-50 cursor-pointer">
                {saving ? 'Menghapus...' : 'Ya, Hapus'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
