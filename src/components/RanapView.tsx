import { lazy, Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import { RsudLoadingScreen } from './RsudLoadingScreen';
import {
  Activity,
  AlertTriangle,
  ArrowLeftRight,
  Baby,
  BedDouble,
  BookOpen,
  CalendarCheck2,
  ChevronDown,
  ChevronUp,
  ClipboardCheck,
  FileText,
  HeartPulse,
  LogOut,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Settings2,
  Trash2,
  Tv,
  Users,
  Wrench,
  X,
} from 'lucide-react';
import type {
  FatmawatiAsuhanPrefill,
  MasterDataBundle,
  RanapBayiRawatGabung,
  RanapBayiStatus,
  RanapBed,
  RanapBedStatus,
  RanapBootstrapBundle,
  RanapClassCode,
  RanapEpisode,
  RanapZoneCode,
  UserProfile,
} from '../shared/types';
import {
  calculateLosDays,
  canDeleteRanapEpisode,
  canEditRanapTargets,
  canManageRanapMasters,
  canWriteRanapAny,
  canWriteRanapZone,
  getRanapAssignedZone,
  getTodayWibIso,
  isObgynMotherEpisode,
  needsRanapQualityCompletion,
  RANAP_BAYI_STATUS_LIST,
  RANAP_CLASS_ORDER,
  RANAP_ZONE_MAP,
  RANAP_ZONES,
} from '../shared/ranap';
import { formatDmy } from '../shared/dateUtils';
import { apiFetch } from '../lib/api';
import {
  RanapAdmissionModal,
  RanapBayiModal,
  RanapDischargeModal,
  RanapQualityModal,
  RanapTransferModal,
  type ReadyIntensiveBedOption,
} from './RanapEpisodeModals';
import { RanapAnalyticsPanel } from './RanapAnalyticsPanel';
import { RanapReportPanel } from './RanapReportPanel';
import { RanapMasterSection } from './RanapMasterSection';
import { RanapSensusPanel } from './RanapSensusPanel';
import { suggestFatmawatiFromBayi, suggestFatmawatiFromEpisode } from '../shared/fatmawati';

const RanapFatmawatiPanel = lazy(() =>
  import('./RanapFatmawatiPanel').then((m) => ({ default: m.RanapFatmawatiPanel }))
);

import { MODULE_SUB_TABS } from '../shared/moduleNav';
import { EmptySubTabsState, SubTabKeepAlive } from './OpenSubTabsBar';

type RanapSubTab = 'board' | 'pasien' | 'sensus' | 'fatmawati' | 'analitik' | 'laporan' | 'master';
type PatientSubTab = 'aktif' | 'mutu' | 'bayi' | 'riwayat';

const RANAP_TAB_GUIDES: Record<RanapSubTab, { title: string; steps: string[] }> = {
  board: {
    title: 'Panduan Bed Board (5 Zona · 100 Bed)',
    steps: [
      'Klik bed berwarna hijau (Ready) untuk langsung melakukan Admisi Pasien Baru.',
      'Klik bed terisi (Occupied) untuk melihat detail pasien, menandai Rencana Pulang, mencatat Visite/Mutu, Mutasi Bed, Pulang, atau menambah Bayi Rawat Gabung (Non-BOR).',
      'Bed status Cleaning atau Maintenance dapat dikembalikan ke Ready setelah pembersihan selesai.',
    ],
  },
  pasien: {
    title: 'Panduan Data Pasien & Kelengkapan Mutu',
    steps: [
      'Gunakan sub-tab "Perlu Dilengkapi Mutu" untuk memantau pasien aktif yang belum tuntas Asesmen Awal 24 Jam, Kode ICD-10, atau belum tercatat Visite DPJP hari ini.',
      'Klik ikon centang (Mutu & Log Visite) untuk melengkapi asesmen, risiko jatuh, serta jam visite DPJP harian.',
      'Bayi Rawat Gabung dikelola pada sub-tab terpisah agar tidak mendistorsi perhitungan BOR Kemenkes.',
    ],
  },
  sensus: {
    title: 'Panduan Sensus Harian (SHRI) & Kepatuhan 3 Shift',
    steps: [
      'Setiap zona wajib mengonfirmasi 3 shift per hari: Shift 1 Pagi (07:00–14:00), Shift 2 Sore (14:00–21:00), dan Shift 3 Malam (21:00–07:00 WIB).',
      'Klik sel merah "Belum Lapor" atau tombol "Input / Konfirmasi Sensus", lalu gunakan tombol "Tarik Angka Otomatis dari Transaksi" untuk mengisi mutasi pasien secara cepat.',
      'Angka Pasien Sisa Akhir (SIF 3 / shift terakhir) menjadi dasar utama perhitungan Hari Perawatan (HP) dan BOR bulanan.',
    ],
  },
  fatmawati: {
    title: 'Panduan Asuhan & Kinerja Zona Fatmawati (Z01)',
    steps: [
      'Catat asuhan kebidanan dan 5 indikator kinerja khusus Zona Fatmawati (Ibu, Nifas, & Bayi Baru Lahir).',
      'Anda dapat langsung menarik identitas ibu atau bayi dari kartu bed atau tabel Data Pasien melalui tombol "+ Asuhan".',
    ],
  },
  analitik: {
    title: 'Panduan Analitik Efisiensi & 16 Grafik Tren',
    steps: [
      'Pantau 6 indikator utama (BOR, ALOS, TOI, BTO, NDR, GDR), Kepatuhan Sensus Shift, Diagram Barber-Johnson, dan 10 Indikator Mutu.',
      'Gunakan filter Zona, Periode (Bulanan/Triwulan/Tahunan), dan Tahun untuk membandingkan kinerja antar ruangan.',
    ],
  },
  laporan: {
    title: 'Panduan Laporan Ringkas & Institusional 8 Bab',
    steps: [
      'Pilih mode "Laporan Ringkas (PDF A4 & PPTX 10 Slide)" untuk pratinjau langsung A4/10 Slide, ubah penandatangan (Jabatan, Nama, NIP), dan edit Analisis RTL PDSA sebelum mengunduh.',
      'Pilih mode "Laporan Institusional (8 Bab)" bila membutuhkan dokumen akreditasi lengkap lintas bab.',
    ],
  },
  master: {
    title: 'Panduan Target Mutu & Master Data',
    steps: [
      'Atur ambang ideal BOR, ALOS, TOI, BTO, NDR, GDR, serta kelola daftar tempat tidur, referensi unit, dan kamus ICD-10.',
      'Perubahan target langsung berlaku pada evaluasi Analitik, Barber-Johnson, dan Laporan.',
    ],
  },
};

interface RanapViewProps {
  user: UserProfile;
  master: MasterDataBundle;
  isDark: boolean;
  onOpenTvDisplay: () => void;
  onToast: (msg: string, type?: 'success' | 'error' | 'info') => void;
  refreshTrigger?: number;
  externalActiveSubTab?: string | null;
  externalOpenSubTabs?: string[];
  onExternalSubTabChange?: (tab: string) => void;
}

const CARD_CLS =
  'bg-white dark:bg-[#111D18] border border-[#DCE5DF] dark:border-[#243B31] rounded-3xl';
const INPUT_CLS =
  'w-full px-3 py-2 rounded-xl bg-[#F6F9F7] dark:bg-[#0D1713] border border-[#DCE5DF] dark:border-[#243B31] text-xs text-[#0F1E17] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#15803D]/25 focus:border-[#15803D]';
const LABEL_CLS = 'block text-[11px] font-semibold text-[#55695E] dark:text-[#9BB2A5] mb-1';

const BAYI_STATUS_LABELS: Record<RanapBayiStatus, string> = {
  RAWAT_GABUNG: 'Rawat Gabung',
  PULANG_BERSAMA_IBU: 'Pulang Bersama Ibu',
  PINDAH_PERINA: 'Pindah Perinatologi',
  PINDAH_NICU: 'Pindah NICU',
  DIRUJUK: 'Dirujuk',
  MENINGGAL: 'Meninggal',
};

export function RanapView({
  user,
  master,
  isDark,
  onOpenTvDisplay,
  onToast,
  refreshTrigger = 0,
  externalActiveSubTab,
  externalOpenSubTabs,
  onExternalSubTabChange,
}: RanapViewProps) {
  const [ranap, setRanap] = useState<RanapBootstrapBundle | null>(null);
  const [loading, setLoading] = useState(true);
  const [localSubTab, setLocalSubTab] = useState<RanapSubTab>('board');
  const isSubTabControlled =
    externalOpenSubTabs !== undefined && onExternalSubTabChange !== undefined;
  const subTab = (
    isSubTabControlled ? (externalActiveSubTab ?? null) : localSubTab
  ) as RanapSubTab | null;
  const openTabs = isSubTabControlled ? externalOpenSubTabs : [localSubTab];
  const setSubTab = useCallback(
    (next: RanapSubTab) => {
      if (isSubTabControlled) onExternalSubTabChange(next);
      else setLocalSubTab(next);
    },
    [isSubTabControlled, onExternalSubTabChange]
  );

  const assignedZone = getRanapAssignedZone(user);
  const canWriteAny = canWriteRanapAny(user);
  const canDelete = canDeleteRanapEpisode(user);
  const canEditSettings = canEditRanapTargets(user);
  const canManageMasters = canManageRanapMasters(user);
  const canWriteFatmawati = canWriteRanapZone(user, 'Z01');
  const [fatmawatiPrefill, setFatmawatiPrefill] = useState<FatmawatiAsuhanPrefill | null>(null);

  const openFatmawatiWithPrefill = useCallback(
    (pf: FatmawatiAsuhanPrefill) => {
      setFatmawatiPrefill(pf);
      setSubTab('fatmawati');
    },
    [setSubTab]
  );

  // Board filters
  const [zoneFilter, setZoneFilter] = useState<RanapZoneCode | 'ALL'>(assignedZone || 'ALL');
  const [classFilter, setClassFilter] = useState<RanapClassCode | 'ALL'>('ALL');
  const [statusFilter, setStatusFilter] = useState<RanapBedStatus | 'ALL'>('ALL');
  const [boardSearch, setBoardSearch] = useState('');

  // Patient table filters & 4 sub-tabs
  const [patientSubTab, setPatientSubTab] = useState<PatientSubTab>('aktif');
  const [patientSearch, setPatientSearch] = useState('');
  const [patientZone, setPatientZone] = useState<RanapZoneCode | 'ALL'>(assignedZone || 'ALL');
  const [historyCaraKeluar, setHistoryCaraKeluar] = useState<string>('ALL');
  const [bayiStatusFilter, setBayiStatusFilter] = useState<RanapBayiStatus | 'ALL'>('ALL');

  // Modals & selected items
  const [admissionOpen, setAdmissionOpen] = useState(false);
  const [admissionBed, setAdmissionBed] = useState<RanapBed | null>(null);
  const [editingEpisode, setEditingEpisode] = useState<RanapEpisode | null>(null);
  const [qualityEpisode, setQualityEpisode] = useState<RanapEpisode | null>(null);
  const [transferEpisode, setTransferEpisode] = useState<RanapEpisode | null>(null);
  const [dischargeEpisode, setDischargeEpisode] = useState<RanapEpisode | null>(null);
  const [deleteEpisode, setDeleteEpisode] = useState<RanapEpisode | null>(null);

  // Bayi Rawat Gabung modal & delete confirmation
  const [bayiModalOpen, setBayiModalOpen] = useState(false);
  const [bayiMother, setBayiMother] = useState<RanapEpisode | null>(null);
  const [editingBayi, setEditingBayi] = useState<RanapBayiRawatGabung | null>(null);
  const [deleteBayi, setDeleteBayi] = useState<RanapBayiRawatGabung | null>(null);

  // Bed quick action modal
  const [selectedBed, setSelectedBed] = useState<RanapBed | null>(null);
  const [bedNoteDraft, setBedNoteDraft] = useState('');
  const [bedSaving, setBedSaving] = useState(false);
  const [guideOpen, setGuideOpen] = useState(false);
  const todayIso = getTodayWibIso();

  useEffect(() => {
    setZoneFilter(assignedZone || 'ALL');
    setPatientZone(assignedZone || 'ALL');
  }, [assignedZone]);

  const [intensiveBeds, setIntensiveBeds] = useState<ReadyIntensiveBedOption[]>([]);

  const loadRanap = useCallback(
    async (silent = false) => {
      if (!silent) setLoading(true);
      try {
        const [ranapRes, intRes] = await Promise.all([
          apiFetch<{ ranap: RanapBootstrapBundle }>('/api/ranap/bootstrap'),
          apiFetch<{ intensiveBeds: ReadyIntensiveBedOption[] }>('/api/ranap/intensive-beds').catch(() => ({
            intensiveBeds: [] as ReadyIntensiveBedOption[],
          })),
        ]);
        setRanap(ranapRes.ranap);
        setIntensiveBeds(Array.isArray(intRes.intensiveBeds) ? intRes.intensiveBeds : []);
      } catch (err) {
        onToast(
          err instanceof Error ? err.message : 'Gagal memuat data Instalasi Rawat Inap.',
          'error'
        );
      } finally {
        if (!silent) setLoading(false);
      }
    },
    [onToast]
  );

  useEffect(() => {
    loadRanap(false);
  }, [loadRanap]);

  useEffect(() => {
    if (refreshTrigger > 0) loadRanap(true);
  }, [refreshTrigger, loadRanap]);

  useEffect(() => {
    if (!admissionOpen && !transferEpisode) return;
    apiFetch<{ intensiveBeds: ReadyIntensiveBedOption[] }>('/api/ranap/intensive-beds')
      .then((r) => setIntensiveBeds(Array.isArray(r.intensiveBeds) ? r.intensiveBeds : []))
      .catch(() => {});
  }, [admissionOpen, transferEpisode]);

  const handleUpdatedBundle = useCallback(
    (next: unknown, message: string) => {
      const bundle = next as RanapBootstrapBundle;
      if (bundle && Array.isArray(bundle.beds)) {
        setRanap(bundle);
      } else {
        loadRanap(true);
      }
      // Refresh ready intensive bed list so IPI occupancy stays synced immediately
      apiFetch<{ intensiveBeds: ReadyIntensiveBedOption[] }>('/api/ranap/intensive-beds')
        .then((r) => setIntensiveBeds(Array.isArray(r.intensiveBeds) ? r.intensiveBeds : []))
        .catch(() => {});
      if (message) onToast(message, 'success');
    },
    [loadRanap, onToast]
  );

  const episodeById = useMemo(() => {
    const map = new Map<string, RanapEpisode>();
    if (!ranap) return map;
    for (const ep of ranap.episodes) map.set(ep.id, ep);
    return map;
  }, [ranap]);

  const activeEpisodeByBedId = useMemo(() => {
    const map = new Map<string, RanapEpisode>();
    if (!ranap) return map;
    for (const ep of ranap.episodes) {
      if (ep.statusRawat === 'DIRAWAT') map.set(ep.bedId, ep);
    }
    return map;
  }, [ranap]);

  const activeBabiesByEpisodeId = useMemo(() => {
    const map = new Map<string, RanapBayiRawatGabung[]>();
    for (const b of ranap?.bayiRawatGabung || []) {
      if (b.statusBayi !== 'RAWAT_GABUNG') continue;
      const arr = map.get(b.episodeIbuId) || [];
      arr.push(b);
      map.set(b.episodeIbuId, arr);
    }
    return map;
  }, [ranap?.bayiRawatGabung]);

  const activeBayiCount = useMemo(
    () => (ranap?.bayiRawatGabung || []).filter((b) => b.statusBayi === 'RAWAT_GABUNG').length,
    [ranap?.bayiRawatGabung]
  );

  const eligibleMothers = useMemo(() => {
    if (!ranap) return [];
    return ranap.episodes.filter(
      (e) =>
        e.statusRawat === 'DIRAWAT' &&
        canWriteRanapZone(user, e.kodeZona) &&
        isObgynMotherEpisode(e, activeBabiesByEpisodeId.get(e.id)?.length || 0)
    );
  }, [ranap, user, activeBabiesByEpisodeId]);

  const boardStats = useMemo(() => {
    const beds = ranap?.beds || [];
    const total = beds.length;
    const occupied = beds.filter((b) => b.statusBed === 'OCCUPIED').length;
    const ready = beds.filter((b) => b.statusBed === 'READY').length;
    const cleaning = beds.filter((b) => b.statusBed === 'CLEANING').length;
    const maintenance = beds.filter((b) => b.statusBed === 'MAINTENANCE').length;
    const plannedDischarge = (ranap?.episodes || []).filter(
      (e) => e.statusRawat === 'DIRAWAT' && e.rencanaPulang
    ).length;
    const borPct = total > 0 ? Math.round((occupied / total) * 1000) / 10 : 0;
    const byZone = RANAP_ZONES.map((z) => {
      const zBeds = beds.filter((b) => b.kodeZona === z.kode);
      const zOcc = zBeds.filter((b) => b.statusBed === 'OCCUPIED').length;
      const zReady = zBeds.filter((b) => b.statusBed === 'READY').length;
      const zClean = zBeds.filter((b) => b.statusBed === 'CLEANING').length;
      const zMaint = zBeds.filter((b) => b.statusBed === 'MAINTENANCE').length;
      const zBayi = (ranap?.bayiRawatGabung || []).filter(
        (b) => b.kodeZona === z.kode && b.statusBayi === 'RAWAT_GABUNG'
      ).length;
      return {
        ...z,
        count: zBeds.length || z.totalBed,
        occupied: zOcc,
        ready: zReady,
        cleaning: zClean,
        maintenance: zMaint,
        bayiAktif: zBayi,
        bor: zBeds.length > 0 ? Math.round((zOcc / zBeds.length) * 1000) / 10 : 0,
      };
    });
    return { total, occupied, ready, cleaning, maintenance, plannedDischarge, borPct, byZone };
  }, [ranap]);

  const filteredBeds = useMemo(() => {
    if (!ranap) return [];
    const q = boardSearch.trim().toLowerCase();
    return ranap.beds.filter((b) => {
      if (zoneFilter !== 'ALL' && b.kodeZona !== zoneFilter) return false;
      if (classFilter !== 'ALL' && b.kelas !== classFilter) return false;
      if (statusFilter !== 'ALL' && b.statusBed !== statusFilter) return false;
      if (q) {
        const ep = activeEpisodeByBedId.get(b.id);
        const match =
          b.noKamar.toLowerCase().includes(q) ||
          b.noBed.toLowerCase().includes(q) ||
          b.namaZona.toLowerCase().includes(q) ||
          b.kodeBed.toLowerCase().includes(q) ||
          (ep &&
            (ep.namaPasien.toLowerCase().includes(q) ||
              ep.noRm.toLowerCase().includes(q) ||
              ep.dpjp.toLowerCase().includes(q)));
        if (!match) return false;
      }
      return true;
    });
  }, [ranap, zoneFilter, classFilter, statusFilter, boardSearch, activeEpisodeByBedId]);

  const groupedByZone = useMemo(() => {
    const zoneList = zoneFilter === 'ALL' ? RANAP_ZONES : RANAP_ZONES.filter((z) => z.kode === zoneFilter);
    return zoneList
      .map((z) => {
        const zBeds = filteredBeds.filter((b) => b.kodeZona === z.kode);
        const roomMap = new Map<string, RanapBed[]>();
        for (const b of zBeds) {
          const arr = roomMap.get(b.noKamar) || [];
          arr.push(b);
          roomMap.set(b.noKamar, arr);
        }
        const rooms = Array.from(roomMap.entries()).sort((a, b) => a[0].localeCompare(b[0], 'id', { numeric: true }));
        return { zone: z, total: zBeds.length, rooms };
      })
      .filter((g) => g.total > 0);
  }, [filteredBeds, zoneFilter]);

  const visiteTodayByEpisodeId = useMemo(() => {
    const map = new Map<string, { jamVisite: string; tepatWaktu: boolean; dokterVisite: string }>();
    for (const log of ranap?.qualityLogs || []) {
      if (log.tanggal !== todayIso) continue;
      if (!log.jamVisite && !log.visiteOleh) continue;
      map.set(log.episodeId, {
        jamVisite: log.jamVisite || '',
        tepatWaktu: log.statusVisite === 'Patuh',
        dokterVisite: log.visiteOleh || log.dpjp || '',
      });
    }
    return map;
  }, [ranap?.qualityLogs, todayIso]);

  const needsQualityOrVisite = useCallback(
    (ep: RanapEpisode): boolean => {
      if (ep.statusRawat !== 'DIRAWAT') return false;
      return needsRanapQualityCompletion(ep) || !visiteTodayByEpisodeId.has(ep.id);
    },
    [visiteTodayByEpisodeId]
  );

  // 4 Patient sub-tab datasets
  const patientCounts = useMemo(() => {
    const eps = (ranap?.episodes || []).filter((e) => patientZone === 'ALL' || e.kodeZona === patientZone);
    const aktif = eps.filter((e) => e.statusRawat === 'DIRAWAT');
    const mutu = aktif.filter((e) => needsQualityOrVisite(e));
    const riwayat = eps.filter((e) => e.statusRawat !== 'DIRAWAT');
    const bayi = (ranap?.bayiRawatGabung || []).filter((b) => patientZone === 'ALL' || b.kodeZona === patientZone);
    return {
      aktif: aktif.length,
      mutu: mutu.length,
      bayi: bayi.length,
      riwayat: riwayat.length,
    };
  }, [ranap?.episodes, ranap?.bayiRawatGabung, patientZone, needsQualityOrVisite]);

  const filteredEpisodes = useMemo(() => {
    if (!ranap) return [];
    const q = patientSearch.trim().toLowerCase();
    return ranap.episodes.filter((ep) => {
      if (patientZone !== 'ALL' && ep.kodeZona !== patientZone) return false;
      if (patientSubTab === 'aktif' && ep.statusRawat !== 'DIRAWAT') return false;
      if (patientSubTab === 'mutu' && !needsQualityOrVisite(ep)) return false;
      if (patientSubTab === 'riwayat') {
        if (ep.statusRawat === 'DIRAWAT') return false;
        if (historyCaraKeluar !== 'ALL' && ep.caraKeluar !== historyCaraKeluar) return false;
      }
      if (q) {
        const match =
          ep.noRm.toLowerCase().includes(q) ||
          ep.namaPasien.toLowerCase().includes(q) ||
          ep.dpjp.toLowerCase().includes(q) ||
          ep.kodeIcd10.toLowerCase().includes(q) ||
          ep.diagnosisMasuk.toLowerCase().includes(q) ||
          ep.noKamar.toLowerCase().includes(q) ||
          ep.id.toLowerCase().includes(q);
        if (!match) return false;
      }
      return true;
    });
  }, [ranap, patientSearch, patientZone, patientSubTab, historyCaraKeluar, needsQualityOrVisite]);

  const filteredBayi = useMemo(() => {
    const list = ranap?.bayiRawatGabung || [];
    const q = patientSearch.trim().toLowerCase();
    return list.filter((b) => {
      if (patientZone !== 'ALL' && b.kodeZona !== patientZone) return false;
      if (bayiStatusFilter !== 'ALL' && b.statusBayi !== bayiStatusFilter) return false;
      if (q) {
        const match =
          b.namaBayi.toLowerCase().includes(q) ||
          b.noRmBayi.toLowerCase().includes(q) ||
          b.namaIbu.toLowerCase().includes(q) ||
          b.noRmIbu.toLowerCase().includes(q) ||
          b.noKamar.toLowerCase().includes(q) ||
          b.dpjpAnak.toLowerCase().includes(q);
        if (!match) return false;
      }
      return true;
    });
  }, [ranap?.bayiRawatGabung, patientZone, bayiStatusFilter, patientSearch]);

  const handleOpenBed = (bed: RanapBed) => {
    const canEditThisBed = canWriteRanapZone(user, bed.kodeZona);
    if (bed.statusBed === 'READY') {
      if (canEditThisBed) {
        setAdmissionBed(bed);
        setEditingEpisode(null);
        setAdmissionOpen(true);
      } else {
        setSelectedBed(bed);
        setBedNoteDraft(bed.catatanBed || '');
      }
      return;
    }
    setSelectedBed(bed);
    setBedNoteDraft(bed.catatanBed || '');
  };

  const handleChangeBedStatus = async (bed: RanapBed, statusBed: RanapBedStatus) => {
    setBedSaving(true);
    try {
      const res = await apiFetch<{ ranap: RanapBootstrapBundle; message: string }>(
        `/api/ranap/beds/${encodeURIComponent(bed.id)}`,
        {
          method: 'PATCH',
          body: JSON.stringify({ statusBed, catatanBed: bedNoteDraft.trim() }),
        }
      );
      handleUpdatedBundle(res.ranap, res.message);
      setSelectedBed(null);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Gagal memperbarui status tempat tidur.', 'error');
    } finally {
      setBedSaving(false);
    }
  };

  const handleTogglePlannedDischarge = async (ep: RanapEpisode) => {
    setBedSaving(true);
    try {
      const nextFlag = !ep.rencanaPulang;
      const res = await apiFetch<{ ranap: RanapBootstrapBundle; message: string }>(
        `/api/ranap/episodes/${encodeURIComponent(ep.id)}`,
        {
          method: 'PUT',
          body: JSON.stringify({ ...ep, rencanaPulang: nextFlag }),
        }
      );
      handleUpdatedBundle(
        res.ranap,
        nextFlag
          ? `${ep.namaPasien} ditandai rencana pulang.`
          : `Penanda rencana pulang ${ep.namaPasien} dibatalkan.`
      );
      setSelectedBed(null);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Gagal memperbarui rencana pulang.', 'error');
    } finally {
      setBedSaving(false);
    }
  };

  const handleDeleteEpisode = async () => {
    if (!deleteEpisode) return;
    try {
      const res = await apiFetch<{ ranap: RanapBootstrapBundle; message: string }>(
        `/api/ranap/episodes/${encodeURIComponent(deleteEpisode.id)}`,
        { method: 'DELETE' }
      );
      handleUpdatedBundle(res.ranap, res.message);
      setDeleteEpisode(null);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Gagal menghapus episode rawat inap.', 'error');
    }
  };

  const handleDeleteBayi = async () => {
    if (!deleteBayi) return;
    try {
      const res = await apiFetch<{ ranap: RanapBootstrapBundle; message: string }>(
        `/api/ranap/bayi/${encodeURIComponent(deleteBayi.id)}`,
        { method: 'DELETE' }
      );
      handleUpdatedBundle(res.ranap, res.message);
      setDeleteBayi(null);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Gagal menghapus data Bayi Rawat Gabung.', 'error');
    }
  };

  if (loading && !ranap) {
    return (
      <RsudLoadingScreen
        variant="panel"
        message="Menarik data tempat tidur & sensus Rawat Inap..."
      />
    );
  }

  if (!ranap) {
    return (
      <div className={`${CARD_CLS} p-10 text-center space-y-3`}>
        <p className="text-sm font-semibold text-[#0F1E17] dark:text-white">
          Data Instalasi Rawat Inap belum tersedia.
        </p>
        <button
          type="button"
          onClick={() => loadRanap(false)}
          className="px-4 py-2 rounded-xl bg-[#15803D] text-white text-xs font-semibold cursor-pointer"
        >
          Coba Muat Ulang
        </button>
      </div>
    );
  }

  const activeEpisodeOnSelectedBed = selectedBed
    ? (selectedBed.activeEpisodeId ? episodeById.get(selectedBed.activeEpisodeId) : undefined) ||
      activeEpisodeByBedId.get(selectedBed.id)
    : undefined;
  const selectedBedBabies = activeEpisodeOnSelectedBed
    ? activeBabiesByEpisodeId.get(activeEpisodeOnSelectedBed.id) || []
    : [];
  const canWriteSelectedBed = selectedBed ? canWriteRanapZone(user, selectedBed.kodeZona) : false;

  const missingQualityItems = (ep: RanapEpisode): string[] => {
    const items: string[] = [];
    if (!ep.asesmenKepSelesai) items.push('Asesmen Kep.');
    if (!ep.asesmenMedisSelesai) items.push('Asesmen Medis');
    if (ep.statusAsesmen24J === 'Menunggu' && ep.asesmenKepSelesai && ep.asesmenMedisSelesai) {
      items.push('Status 24J');
    }
    if (!ep.kodeIcd10) items.push('Kode ICD-10');
    if (ep.statusRawat === 'DIRAWAT' && !visiteTodayByEpisodeId.has(ep.id)) {
      items.push('Belum Visite DPJP Hari Ini');
    }
    return items;
  };

  const activeGuide = subTab ? RANAP_TAB_GUIDES[subTab] : RANAP_TAB_GUIDES.board;

  return (
    <div className="space-y-5">
      {/* Header Toolbar */}
      <div className={`${CARD_CLS} p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4`}>
        <div>
          <h2 className="text-lg font-bold text-[#0F1E17] dark:text-white flex items-center gap-2">
            <BedDouble className="w-5 h-5 text-[#15803D] dark:text-[#34D399]" />
            Instalasi Rawat Inap
          </h2>
          <p className="text-xs text-[#55695E] dark:text-[#9BB2A5] mt-0.5">
            {assignedZone
              ? `Akses Edit: ${RANAP_ZONE_MAP[assignedZone].nama} · Lihat semua 5 zona (read-only) · ${boardStats.plannedDischarge} rencana pulang`
              : `5 Zona · ${boardStats.total} Bed (SK Dir. 000.8.1.1/337/RSUD-Rdk/XI/2026) · ${boardStats.plannedDischarge} rencana pulang`}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setGuideOpen((v) => !v)}
            className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-2xl border text-xs font-semibold cursor-pointer whitespace-nowrap transition-colors ${
              guideOpen
                ? 'bg-[#E8F5EC] dark:bg-[#163125] border-[#15803D] text-[#064E3B] dark:text-[#34D399]'
                : 'border-[#DCE5DF] dark:border-[#243B31] text-[#0F1E17] dark:text-white hover:border-[#15803D]'
            }`}
          >
            <BookOpen className="w-3.5 h-3.5" />
            Panduan
            {guideOpen ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          </button>
          <button
            type="button"
            onClick={() => loadRanap(false)}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-2xl border border-[#DCE5DF] dark:border-[#243B31] text-xs font-semibold text-[#0F1E17] dark:text-white hover:border-[#15803D] cursor-pointer whitespace-nowrap"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Segarkan
          </button>
          <button
            type="button"
            onClick={onOpenTvDisplay}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-2xl bg-[#E8F5EC] dark:bg-[#163125] hover:bg-[#D5ECDC] text-[#064E3B] dark:text-[#34D399] border border-[#C6E4D0] dark:border-[#244A39] text-xs font-bold cursor-pointer whitespace-nowrap"
          >
            <Tv className="w-3.5 h-3.5" />
            Layar TV
          </button>
          {canWriteAny && (
            <button
              type="button"
              onClick={() => {
                setAdmissionBed(null);
                setEditingEpisode(null);
                setAdmissionOpen(true);
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-2xl bg-[#064E3B] hover:bg-[#053D2E] dark:bg-[#15803D] dark:hover:bg-[#166534] text-white text-xs font-bold cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              Admisi Pasien
            </button>
          )}
        </div>
      </div>

      {/* Collapsible Contextual Guidance Banner */}
      {guideOpen && activeGuide && (
        <div className="bg-[#F2F8F4] dark:bg-[#10241B] border border-[#C6E4D0] dark:border-[#244A39] rounded-3xl p-4 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-xs font-bold text-[#064E3B] dark:text-[#34D399] flex items-center gap-1.5">
              <BookOpen className="w-4 h-4" />
              {activeGuide.title}
            </h3>
            <button
              type="button"
              onClick={() => setGuideOpen(false)}
              className="text-[11px] font-semibold text-[#55695E] dark:text-[#9BB2A5] hover:text-[#0F1E17] dark:hover:text-white cursor-pointer"
            >
              Tutup
            </button>
          </div>
          <ul className="space-y-1 text-xs text-[#284236] dark:text-[#C5D8CE] list-disc pl-5">
            {activeGuide.steps.map((step, idx) => (
              <li key={idx}>{step}</li>
            ))}
          </ul>
        </div>
      )}

      {/* Summary KPI Strip (5 Cards incl. Non-BOR Bayi Rawat Gabung) */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3.5">
        <div className={`${CARD_CLS} p-4`}>
          <p className="text-[11px] font-semibold text-[#55695E] dark:text-[#9BB2A5]">Kapasitas Resmi</p>
          <p className="text-2xl font-bold font-mono tabular-nums text-[#0F1E17] dark:text-white mt-1">
            {boardStats.total} <span className="text-xs font-sans font-medium text-[#55695E] dark:text-[#9BB2A5]">bed</span>
          </p>
          <p className="text-[11px] text-[#55695E] dark:text-[#9BB2A5] mt-1">5 Zona · Lantai 3–6</p>
        </div>
        <div className={`${CARD_CLS} p-4`}>
          <p className="text-[11px] font-semibold text-[#55695E] dark:text-[#9BB2A5]">Terisi &amp; BOR Aktif</p>
          <p className="text-2xl font-bold font-mono tabular-nums text-[#064E3B] dark:text-[#34D399] mt-1">
            {boardStats.occupied} <span className="text-sm font-mono text-[#55695E] dark:text-[#9BB2A5]">({boardStats.borPct}%)</span>
          </p>
          <p className="text-[11px] text-[#55695E] dark:text-[#9BB2A5] mt-1">
            Target ideal {ranap.settings.borMin}–{ranap.settings.borMax}%
          </p>
        </div>
        <div className={`${CARD_CLS} p-4`}>
          <p className="text-[11px] font-semibold text-[#55695E] dark:text-[#9BB2A5]">Tersedia (Ready)</p>
          <p className="text-2xl font-bold font-mono tabular-nums text-[#15803D] dark:text-emerald-400 mt-1">
            {boardStats.ready}
          </p>
          <p className="text-[11px] text-[#55695E] dark:text-[#9BB2A5] mt-1">Siap terima admisi baru</p>
        </div>
        <div className={`${CARD_CLS} p-4`}>
          <p className="text-[11px] font-semibold text-[#55695E] dark:text-[#9BB2A5]">Cleaning &amp; Perawatan</p>
          <p className="text-2xl font-bold font-mono tabular-nums text-amber-600 dark:text-amber-400 mt-1">
            {boardStats.cleaning + boardStats.maintenance}
          </p>
          <p className="text-[11px] text-[#55695E] dark:text-[#9BB2A5] mt-1 font-mono tabular-nums">
            {boardStats.cleaning} cleaning · {boardStats.maintenance} maint.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setSubTab('pasien');
            setPatientSubTab('bayi');
          }}
          className="col-span-2 lg:col-span-1 text-left bg-[#FDF2F8] dark:bg-[#3B1225] border border-[#FBCFE8] dark:border-[#6B2142] hover:border-[#BE185D] rounded-3xl p-4 transition-colors cursor-pointer"
        >
          <div className="flex items-center justify-between gap-1">
            <p className="text-[11px] font-bold text-[#9D174D] dark:text-[#F9A8D4]">Bayi RG (Non-BOR)</p>
            <Baby className="w-4 h-4 text-[#BE185D] dark:text-[#F472B6]" />
          </div>
          <p className="text-2xl font-bold font-mono tabular-nums text-[#831843] dark:text-white mt-1">
            {activeBayiCount}{' '}
            <span className="text-xs font-sans font-medium text-[#9D174D] dark:text-[#FBCFE8]">bayi</span>
          </p>
          <p className="text-[11px] text-[#9D174D] dark:text-[#FBCFE8] mt-1">
            Terpisah dari BOR Kemenkes
          </p>
        </button>
      </div>

      {/* Sub-Tabs (hidden when controlled by sidebar + OpenSubTabsBar) */}
      {!isSubTabControlled && (
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          {(
            [
              ['board', 'Bed Board', BedDouble],
              ['pasien', `Data Pasien${patientCounts.mutu > 0 ? ` (${patientCounts.mutu})` : ''}`, Users],
              ['sensus', 'Sensus & Shift', CalendarCheck2],
              ['fatmawati', 'Asuhan & Kinerja Fatmawati', HeartPulse],
              ['analitik', 'Analitik & 16 Grafik', Activity],
              ['laporan', 'Laporan PDF & PPTX', FileText],
              ['master', 'Target & Master', Settings2],
            ] as const
          ).map(([key, label, Icon]) => {
            const active = subTab === key;
            return (
              <button
                key={key}
                type="button"
                onClick={() => setSubTab(key)}
                className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-2xl text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer border transition-colors ${
                  active
                    ? 'bg-[#064E3B] dark:bg-[#15803D] text-white border-[#064E3B] dark:border-[#15803D]'
                    : 'bg-white dark:bg-[#111D18] text-[#55695E] dark:text-[#9BB2A5] border-[#DCE5DF] dark:border-[#243B31] hover:text-[#0F1E17] dark:hover:text-white'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {label}
              </button>
            );
          })}
        </div>
      )}

      {isSubTabControlled && openTabs.length === 0 && (
        <EmptySubTabsState
          moduleName="Rawat Inap"
          tabs={MODULE_SUB_TABS.ranap}
          onOpen={(k) => setSubTab(k as RanapSubTab)}
        />
      )}

      {/* TAB 1: BED BOARD */}
      <SubTabKeepAlive tabKey="board" activeKey={subTab} openKeys={openTabs}>
        <div className="space-y-4">
          {/* Zone BOR Overview Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
            {boardStats.byZone.map((z) => {
              const selected = zoneFilter === z.kode;
              return (
                <button
                  key={z.kode}
                  type="button"
                  onClick={() => setZoneFilter(selected ? 'ALL' : z.kode)}
                  className={`text-left p-3.5 rounded-2xl border transition-colors cursor-pointer ${
                    selected
                      ? 'bg-[#F0FAF3] dark:bg-[#152B20] border-[#15803D]'
                      : 'bg-white dark:bg-[#111D18] border-[#DCE5DF] dark:border-[#243B31] hover:border-[#15803D]/60'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-[#0F1E17] dark:text-white truncate">{z.nama}</span>
                    <span className="text-[11px] font-mono tabular-nums font-bold text-[#15803D] dark:text-[#34D399]">
                      {z.bor}%
                    </span>
                  </div>
                  <p className="text-[10px] text-[#55695E] dark:text-[#9BB2A5] truncate mt-0.5">
                    {z.lantai} · {z.peruntukan}
                  </p>
                  <progress
                    max={100}
                    value={Math.min(100, z.bor)}
                    className="w-full h-1.5 mt-2.5 rounded-full overflow-hidden accent-[#15803D] bg-[#E6EEE9] dark:bg-[#1F342A]"
                  />
                  <div className="flex items-center justify-between text-[10px] font-mono tabular-nums text-[#55695E] dark:text-[#9BB2A5] mt-1.5">
                    <span>{z.occupied}/{z.count} terisi</span>
                    <span className="text-[#15803D] dark:text-[#34D399] font-semibold">
                      {z.ready} ready{z.bayiAktif > 0 ? ` · +${z.bayiAktif} bayi` : ''}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Board Filter Bar */}
          <div className={`${CARD_CLS} p-4 flex flex-wrap items-center gap-3`}>
            <div className="relative flex-1 min-w-[200px]">
              <Search className="w-3.5 h-3.5 text-[#55695E] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                value={boardSearch}
                onChange={(e) => setBoardSearch(e.target.value)}
                placeholder="Cari kamar, bed, pasien, RM, atau DPJP..."
                className="w-full pl-9 pr-3 py-2 rounded-xl bg-[#F6F9F7] dark:bg-[#0D1713] border border-[#DCE5DF] dark:border-[#243B31] text-xs text-[#0F1E17] dark:text-white focus:outline-none focus:border-[#15803D]"
              />
            </div>
            <select
              value={zoneFilter}
              onChange={(e) => setZoneFilter(e.target.value as RanapZoneCode | 'ALL')}
              className="px-3 py-2 rounded-xl bg-[#F6F9F7] dark:bg-[#0D1713] border border-[#DCE5DF] dark:border-[#243B31] text-xs font-semibold text-[#0F1E17] dark:text-white"
            >
              <option value="ALL">Semua 5 Zona</option>
              {RANAP_ZONES.map((z) => (
                <option key={z.kode} value={z.kode}>
                  {z.nama} ({z.lantai})
                </option>
              ))}
            </select>
            <select
              value={classFilter}
              onChange={(e) => setClassFilter(e.target.value as RanapClassCode | 'ALL')}
              className="px-3 py-2 rounded-xl bg-[#F6F9F7] dark:bg-[#0D1713] border border-[#DCE5DF] dark:border-[#243B31] text-xs font-semibold text-[#0F1E17] dark:text-white"
            >
              <option value="ALL">Semua Kelas</option>
              {RANAP_CLASS_ORDER.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as RanapBedStatus | 'ALL')}
              className="px-3 py-2 rounded-xl bg-[#F6F9F7] dark:bg-[#0D1713] border border-[#DCE5DF] dark:border-[#243B31] text-xs font-semibold text-[#0F1E17] dark:text-white"
            >
              <option value="ALL">Semua Status</option>
              <option value="READY">Ready (Kosong)</option>
              <option value="OCCUPIED">Occupied (Terisi)</option>
              <option value="CLEANING">Cleaning</option>
              <option value="MAINTENANCE">Maintenance</option>
            </select>
            {(zoneFilter !== 'ALL' || classFilter !== 'ALL' || statusFilter !== 'ALL' || boardSearch) && (
              <button
                type="button"
                onClick={() => {
                  setZoneFilter('ALL');
                  setClassFilter('ALL');
                  setStatusFilter('ALL');
                  setBoardSearch('');
                }}
                className="text-xs font-semibold text-[#15803D] dark:text-[#34D399] hover:underline cursor-pointer"
              >
                Reset
              </button>
            )}
          </div>

          {/* Zone & Room Grids */}
          {groupedByZone.length === 0 ? (
            <div className={`${CARD_CLS} p-10 text-center text-xs text-[#55695E] dark:text-[#9BB2A5]`}>
              Tidak ada tempat tidur yang cocok dengan filter aktif.
            </div>
          ) : (
            groupedByZone.map(({ zone, total, rooms }) => (
              <div key={zone.kode} className={`${CARD_CLS} p-5 space-y-4`}>
                <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[#E6EEE9] dark:border-[#1E3129]">
                  <h3 className="text-sm font-bold text-[#0F1E17] dark:text-white">
                    {zone.nama} · <span className="font-medium text-[#55695E] dark:text-[#9BB2A5]">{zone.lantai} — {zone.peruntukan}</span>
                  </h3>
                  <span className="text-xs font-mono tabular-nums text-[#55695E] dark:text-[#9BB2A5]">
                    {total} bed ditampilkan
                  </span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5">
                  {rooms.map(([roomNo, roomBeds]) => (
                    <div
                      key={`${zone.kode}-${roomNo}`}
                      className="rounded-2xl bg-[#F6F9F7] dark:bg-[#0D1713] border border-[#E3ECE6] dark:border-[#1E3129] p-3 space-y-2.5"
                    >
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="font-bold font-mono text-[#0F1E17] dark:text-white">
                          Kamar {roomNo}
                        </span>
                        <span className="text-[#55695E] dark:text-[#9BB2A5] font-semibold">
                          {roomBeds[0]?.kelas} · {roomBeds.length} bed
                        </span>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {roomBeds.map((bed) => {
                          const ep = activeEpisodeByBedId.get(bed.id);
                          const los = ep ? calculateLosDays(ep.tglMasuk, todayIso) : null;
                          const attachedBabies = ep ? activeBabiesByEpisodeId.get(ep.id) || [] : [];
                          const clsMap: Record<RanapBedStatus, string> = {
                            READY:
                              'bg-white dark:bg-[#11241B] border-[#B7DEC4] dark:border-[#23543A] hover:border-[#15803D]',
                            OCCUPIED:
                              'bg-[#EDF7F0] dark:bg-[#152B20] border-[#82C398] dark:border-[#2D6E49] hover:border-[#064E3B]',
                            CLEANING:
                              'bg-amber-50/80 dark:bg-amber-950/25 border-amber-300 dark:border-amber-800 hover:border-amber-500',
                            MAINTENANCE:
                              'bg-rose-50/80 dark:bg-rose-950/25 border-rose-300 dark:border-rose-800 hover:border-rose-500',
                          };
                          const labelColor: Record<RanapBedStatus, string> = {
                            READY: 'text-[#15803D] dark:text-[#34D399]',
                            OCCUPIED: 'text-[#064E3B] dark:text-emerald-200',
                            CLEANING: 'text-amber-700 dark:text-amber-300',
                            MAINTENANCE: 'text-rose-700 dark:text-rose-300',
                          };
                          return (
                            <button
                              key={bed.id}
                              type="button"
                              onClick={() => handleOpenBed(bed)}
                              className={`text-left p-2.5 rounded-xl border transition-colors cursor-pointer min-h-[84px] flex flex-col justify-between ${clsMap[bed.statusBed]}`}
                            >
                              <div className="flex items-center justify-between gap-1">
                                <span className="text-[11px] font-bold font-mono text-[#0F1E17] dark:text-white">
                                  {bed.noBed}
                                </span>
                                <span className={`text-[10px] font-bold uppercase tracking-wide ${labelColor[bed.statusBed]}`}>
                                  {bed.statusBed}
                                </span>
                              </div>
                              {bed.statusBed === 'OCCUPIED' && ep ? (
                                <div className="mt-1 space-y-0.5">
                                  <p className="text-[11px] font-bold text-[#0F1E17] dark:text-white truncate">
                                    {ep.namaPasien}
                                  </p>
                                  <p className="text-[10px] font-mono text-[#55695E] dark:text-[#9BB2A5] truncate">
                                    {ep.noRm} · {los} hr
                                  </p>
                                  {attachedBabies.length > 0 && (
                                    <p className="text-[10px] font-bold text-[#BE185D] dark:text-[#F472B6] flex items-center gap-1">
                                      <Baby className="w-3 h-3 shrink-0" />+{attachedBabies.length} Bayi RG (Non-BOR)
                                    </p>
                                  )}
                                  {ep.rencanaPulang && (
                                    <p className="text-[10px] font-bold text-amber-700 dark:text-amber-300">
                                      Rencana Pulang
                                    </p>
                                  )}
                                </div>
                              ) : bed.statusBed === 'READY' ? (
                                <p className="text-[10px] text-[#55695E] dark:text-[#9BB2A5] mt-1">
                                  {canWriteRanapZone(user, bed.kodeZona) ? 'Klik untuk admisi' : 'Read-only'}
                                </p>
                              ) : (
                                <p className="text-[10px] text-[#55695E] dark:text-[#9BB2A5] mt-1 truncate">
                                  {bed.catatanBed ||
                                    (canWriteRanapZone(user, bed.kodeZona) ? 'Klik ubah status' : 'Read-only')}
                                </p>
                              )}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ))
          )}
        </div>
      </SubTabKeepAlive>

      {/* TAB 2: DATA PASIEN (4 SUB-TABS) */}
      <SubTabKeepAlive tabKey="pasien" activeKey={subTab} openKeys={openTabs}>
        <div className="space-y-4">
          {/* 4 Patient Sub-Tabs */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="inline-flex flex-wrap items-center gap-1.5 bg-white dark:bg-[#111D18] border border-[#DCE5DF] dark:border-[#243B31] rounded-2xl p-1">
              {(
                [
                  ['aktif', `Sedang Dirawat (${patientCounts.aktif})`],
                  ['mutu', `Perlu Lengkapi Mutu (${patientCounts.mutu})`],
                  ['bayi', `Bayi Rawat Gabung (${patientCounts.bayi})`],
                  ['riwayat', `Riwayat Pasien Keluar (${patientCounts.riwayat})`],
                ] as const
              ).map(([k, lbl]) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => setPatientSubTab(k)}
                  className={`px-3.5 py-1.5 rounded-xl text-xs font-bold cursor-pointer transition-colors ${
                    patientSubTab === k
                      ? k === 'bayi'
                        ? 'bg-[#BE185D] text-white'
                        : 'bg-[#064E3B] dark:bg-[#15803D] text-white'
                      : 'text-[#55695E] dark:text-[#9BB2A5] hover:text-[#0F1E17] dark:hover:text-white'
                  }`}
                >
                  {lbl}
                </button>
              ))}
            </div>

            {patientSubTab === 'bayi' && canWriteAny && (
              <button
                type="button"
                onClick={() => {
                  setEditingBayi(null);
                  setBayiMother(null);
                  setBayiModalOpen(true);
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-2xl bg-[#BE185D] hover:bg-[#9D174D] text-white text-xs font-bold cursor-pointer whitespace-nowrap"
              >
                <Baby className="w-4 h-4" />
                + Tambah Bayi RG
              </button>
            )}
          </div>

          {/* Search & Filter Bar */}
          <div className={`${CARD_CLS} p-4 flex flex-wrap items-center gap-3`}>
            <div className="relative flex-1 min-w-[220px]">
              <Search className="w-3.5 h-3.5 text-[#55695E] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                value={patientSearch}
                onChange={(e) => setPatientSearch(e.target.value)}
                placeholder={
                  patientSubTab === 'bayi'
                    ? 'Cari nama bayi, RM bayi, nama ibu, kamar, DPJP Anak...'
                    : 'Cari No. RM, nama pasien, DPJP, ICD-10, kamar...'
                }
                className="w-full pl-9 pr-3 py-2 rounded-xl bg-[#F6F9F7] dark:bg-[#0D1713] border border-[#DCE5DF] dark:border-[#243B31] text-xs text-[#0F1E17] dark:text-white focus:outline-none focus:border-[#15803D]"
              />
            </div>

            <select
              value={patientZone}
              onChange={(e) => setPatientZone(e.target.value as RanapZoneCode | 'ALL')}
              className="px-3 py-2 rounded-xl bg-[#F6F9F7] dark:bg-[#0D1713] border border-[#DCE5DF] dark:border-[#243B31] text-xs font-semibold text-[#0F1E17] dark:text-white"
            >
              <option value="ALL">Semua Zona</option>
              {RANAP_ZONES.map((z) => (
                <option key={z.kode} value={z.kode}>{z.nama}</option>
              ))}
            </select>

            {patientSubTab === 'riwayat' && (
              <select
                value={historyCaraKeluar}
                onChange={(e) => setHistoryCaraKeluar(e.target.value)}
                className="px-3 py-2 rounded-xl bg-[#F6F9F7] dark:bg-[#0D1713] border border-[#DCE5DF] dark:border-[#243B31] text-xs font-semibold text-[#0F1E17] dark:text-white"
              >
                <option value="ALL">Semua Cara Keluar</option>
                {ranap.references.caraKeluar.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            )}

            {patientSubTab === 'bayi' && (
              <select
                value={bayiStatusFilter}
                onChange={(e) => setBayiStatusFilter(e.target.value as RanapBayiStatus | 'ALL')}
                className="px-3 py-2 rounded-xl bg-[#F6F9F7] dark:bg-[#0D1713] border border-[#DCE5DF] dark:border-[#243B31] text-xs font-semibold text-[#0F1E17] dark:text-white"
              >
                <option value="ALL">Semua Status Bayi</option>
                {RANAP_BAYI_STATUS_LIST.map((st) => (
                  <option key={st.value} value={st.value}>{st.label}</option>
                ))}
              </select>
            )}

            <span className="text-xs font-mono tabular-nums text-[#55695E] dark:text-[#9BB2A5]">
              {patientSubTab === 'bayi' ? `${filteredBayi.length} bayi` : `${filteredEpisodes.length} episode`}
            </span>
          </div>

          {/* BAYI RAWAT GABUNG TABLE */}
          {patientSubTab === 'bayi' ? (
            <div className={`${CARD_CLS} overflow-hidden`}>
              <div className="px-5 py-3 bg-[#FDF2F8] dark:bg-[#3B1225] border-b border-[#FBCFE8] dark:border-[#6B2142] flex items-center justify-between gap-2 text-xs text-[#9D174D] dark:text-[#FBCFE8]">
                <span className="font-semibold flex items-center gap-2">
                  <Baby className="w-4 h-4 text-[#BE185D] dark:text-[#F472B6]" />
                  Data Bayi Rawat Gabung (Non-BOR Kemenkes) — menempel pada episode Ibu dan tidak menambah hitungan BOR bed dewasa.
                </span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-[#DCE5DF] dark:border-[#243B31] text-[11px] font-bold uppercase tracking-wider text-[#55695E] dark:text-[#9BB2A5]">
                      <th className="py-3.5 px-4">Bayi / RM Bayi</th>
                      <th className="py-3.5 px-4">Ibu &amp; Lokasi Bed</th>
                      <th className="py-3.5 px-4">Kelahiran &amp; Berat</th>
                      <th className="py-3.5 px-4">DPJP Anak</th>
                      <th className="py-3.5 px-4">Status Bayi</th>
                      <th className="py-3.5 px-4 text-right">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EEF3F0] dark:divide-[#1D2F27]">
                    {filteredBayi.map((b) => {
                      const canEditThis = canWriteRanapZone(user, b.kodeZona);
                      return (
                        <tr key={b.id} className="hover:bg-[#F7FAF8] dark:hover:bg-[#15241D]">
                          <td className="py-3 px-4 align-top">
                            <div className="font-bold text-[#0F1E17] dark:text-white">{b.namaBayi}</div>
                            <div className="font-mono text-[11px] text-[#55695E] dark:text-[#9BB2A5]">
                              {b.noRmBayi || 'RM belum diisi'} · <span className="font-sans">{b.jenisKelamin}</span>
                            </div>
                          </td>
                          <td className="py-3 px-4 align-top whitespace-nowrap">
                            <div className="font-semibold text-[#0F1E17] dark:text-white">{b.namaIbu}</div>
                            <div className="font-mono text-[11px] text-[#55695E] dark:text-[#9BB2A5]">
                              {b.namaZona} · {b.noKamar} {b.noBed}
                            </div>
                          </td>
                          <td className="py-3 px-4 align-top whitespace-nowrap">
                            <div className="font-mono tabular-nums text-[#0F1E17] dark:text-white">
                              {formatDmy(b.tglLahir)} · {b.jamLahir} WIB
                            </div>
                            <div className="text-[11px] text-[#55695E] dark:text-[#9BB2A5]">
                              <strong className="font-mono">{b.beratLahirGram} gr</strong> · {b.caraLahir}
                            </div>
                          </td>
                          <td className="py-3 px-4 align-top max-w-xs truncate text-[#0F1E17] dark:text-slate-200">
                            {b.dpjpAnak || '—'}
                          </td>
                          <td className="py-3 px-4 align-top">
                            <div
                              className={`font-bold ${
                                b.statusBayi === 'RAWAT_GABUNG'
                                  ? 'text-[#BE185D] dark:text-[#F472B6]'
                                  : b.statusBayi === 'PULANG_BERSAMA_IBU'
                                    ? 'text-[#15803D] dark:text-[#34D399]'
                                    : b.statusBayi === 'MENINGGAL'
                                      ? 'text-red-600 dark:text-red-400'
                                      : 'text-amber-700 dark:text-amber-300'
                              }`}
                            >
                              {BAYI_STATUS_LABELS[b.statusBayi]}
                            </div>
                            {b.tglKeluar && (
                              <div className="text-[11px] font-mono text-[#55695E] dark:text-[#9BB2A5]">
                                {formatDmy(b.tglKeluar)} {b.jamKeluar}
                              </div>
                            )}
                            {b.alasanStatus && (
                              <div className="text-[10px] text-[#55695E] dark:text-[#9BB2A5] max-w-[200px] truncate">
                                {b.alasanStatus}
                              </div>
                            )}
                          </td>
                          <td className="py-3 px-4 align-top text-right whitespace-nowrap">
                            <div className="inline-flex items-center gap-1">
                              {canEditThis && (
                                <>
                                  {b.kodeZona === 'Z01' && (
                                    <button
                                      type="button"
                                      onClick={() => openFatmawatiWithPrefill(suggestFatmawatiFromBayi(b))}
                                      className="px-2.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold cursor-pointer"
                                    >
                                      + Asuhan
                                    </button>
                                  )}
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setEditingBayi(b);
                                      setBayiMother(null);
                                      setBayiModalOpen(true);
                                    }}
                                    className="px-2.5 py-1.5 rounded-xl bg-[#FDF2F8] dark:bg-[#3B1225] border border-[#FBCFE8] dark:border-[#6B2142] text-[#9D174D] dark:text-[#FBCFE8] hover:border-[#BE185D] text-[11px] font-bold cursor-pointer"
                                  >
                                    Kelola / Eskalasi
                                  </button>
                                </>
                              )}
                              {canDelete && (
                                <button
                                  type="button"
                                  title="Hapus Data Bayi"
                                  onClick={() => setDeleteBayi(b)}
                                  className="p-1.5 rounded-xl border border-[#DCE5DF] dark:border-[#243B31] text-[#55695E] hover:text-red-600 cursor-pointer"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                    {filteredBayi.length === 0 && (
                      <tr>
                        <td colSpan={6} className="py-10 text-center text-[#55695E] dark:text-[#9BB2A5]">
                          Belum ada data Bayi Rawat Gabung sesuai filter.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          ) : (
            /* EPISODES TABLE (Sedang Dirawat / Perlu Lengkapi Mutu / Riwayat Pasien Keluar) */
            <div className={`${CARD_CLS} overflow-hidden`}>
              {patientSubTab === 'mutu' && (
                <div className="px-5 py-3 bg-amber-50 dark:bg-amber-950/25 border-b border-amber-200 dark:border-amber-900/50 flex items-center gap-2 text-xs text-amber-800 dark:text-amber-200">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  <span>
                    Menampilkan pasien aktif dengan kelengkapan mutu belum tuntas (Asesmen Keperawatan, Asesmen Medis ≤ 24 Jam, Kode ICD-10, atau Belum Visite DPJP Hari Ini).
                  </span>
                </div>
              )}
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-[#DCE5DF] dark:border-[#243B31] text-[11px] font-bold uppercase tracking-wider text-[#55695E] dark:text-[#9BB2A5]">
                      <th className="py-3.5 px-4">Pasien / No. RM</th>
                      <th className="py-3.5 px-4">Zona / Bed</th>
                      <th className="py-3.5 px-4">Masuk / LOS</th>
                      <th className="py-3.5 px-4">DPJP &amp; Diagnosis</th>
                      <th className="py-3.5 px-4">Status &amp; Mutu</th>
                      <th className="py-3.5 px-4 text-right">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EEF3F0] dark:divide-[#1D2F27]">
                    {filteredEpisodes.slice(0, 200).map((ep) => {
                      const los =
                        ep.lamaDirawatLos ??
                        calculateLosDays(ep.tglMasuk, ep.tglKeluar || todayIso);
                      const attachedBabies = activeBabiesByEpisodeId.get(ep.id) || [];
                      const missing = missingQualityItems(ep);
                      const visiteToday = visiteTodayByEpisodeId.get(ep.id);
                      const canEditZone = canWriteRanapZone(user, ep.kodeZona);
                      return (
                        <tr key={ep.id} className="hover:bg-[#F7FAF8] dark:hover:bg-[#15241D]">
                          <td className="py-3 px-4 align-top">
                            <div className="font-bold text-[#0F1E17] dark:text-white flex items-center gap-1.5">
                              <span>{ep.namaPasien}</span>
                              {attachedBabies.length > 0 && (
                                <span className="text-[10px] font-bold text-[#BE185D] dark:text-[#F472B6]">
                                  (+{attachedBabies.length} Bayi RG)
                                </span>
                              )}
                            </div>
                            <div className="font-mono text-[11px] text-[#55695E] dark:text-[#9BB2A5]">
                              {ep.noRm} · <span className="font-sans">{ep.usiaThn}th · {ep.jenisJaminan}</span>
                            </div>
                          </td>
                          <td className="py-3 px-4 align-top whitespace-nowrap">
                            <div className="font-semibold text-[#15803D] dark:text-[#34D399]">{ep.namaZona}</div>
                            <div className="font-mono text-[11px] text-[#55695E] dark:text-[#9BB2A5]">
                              {ep.noKamar} {ep.noBed} · {ep.kelasPerawatan}
                            </div>
                          </td>
                          <td className="py-3 px-4 align-top whitespace-nowrap">
                            <div className="font-mono tabular-nums text-[#0F1E17] dark:text-white">
                              {formatDmy(ep.tglMasuk)}
                            </div>
                            <div className="font-mono tabular-nums text-[11px] text-[#55695E] dark:text-[#9BB2A5]">
                              LOS {los} hari{ep.tglKeluar ? ` · Kl. ${formatDmy(ep.tglKeluar)}` : ''}
                            </div>
                          </td>
                          <td className="py-3 px-4 align-top max-w-xs">
                            <div className="font-semibold text-[#0F1E17] dark:text-white truncate">{ep.dpjp}</div>
                            <div className="text-[11px] text-[#55695E] dark:text-[#9BB2A5] truncate">
                              {ep.kodeIcd10 ? `${ep.kodeIcd10} · ` : ''}{ep.diagnosisMasuk}
                            </div>
                          </td>
                          <td className="py-3 px-4 align-top whitespace-nowrap">
                            <div
                              className={`font-bold ${
                                ep.statusRawat === 'DIRAWAT'
                                  ? 'text-[#15803D] dark:text-[#34D399]'
                                  : ep.statusRawat === 'MENINGGAL'
                                    ? 'text-red-600 dark:text-red-400'
                                    : 'text-[#0F1E17] dark:text-white'
                              }`}
                            >
                              {ep.statusRawat === 'DIRAWAT' ? 'DIRAWAT' : ep.caraKeluar || ep.statusRawat}
                              {ep.rencanaPulang && ep.statusRawat === 'DIRAWAT' ? ' · Rencana Pulang' : ''}
                            </div>
                            <div className="text-[11px] text-[#55695E] dark:text-[#9BB2A5]">
                              Asesmen 24J: {ep.statusAsesmen24J} · Jatuh: {ep.skorRisikoJatuh}
                            </div>
                            {ep.statusRawat === 'DIRAWAT' && (
                              <div
                                className={`text-[10px] font-semibold mt-0.5 ${
                                  visiteToday
                                    ? visiteToday.tepatWaktu
                                      ? 'text-[#15803D] dark:text-[#34D399]'
                                      : 'text-amber-600 dark:text-amber-400'
                                    : 'text-red-600 dark:text-red-400'
                                }`}
                              >
                                {visiteToday
                                  ? `Visite Hari Ini: ${visiteToday.jamVisite || 'Tercatat'}${visiteToday.tepatWaktu ? ' (Tepat)' : ' (>14:00)'}`
                                  : 'Belum Visite DPJP Hari Ini'}
                              </div>
                            )}
                            {patientSubTab === 'mutu' && missing.length > 0 && (
                              <div className="text-[10px] font-bold text-amber-700 dark:text-amber-300 mt-0.5">
                                Belum lengkap: {missing.join(', ')}
                              </div>
                            )}
                          </td>
                          <td className="py-3 px-4 align-top text-right whitespace-nowrap">
                            <div className="inline-flex items-center gap-1">
                              {canEditZone ? (
                                <>
                                  {patientSubTab === 'mutu' && (
                                    <button
                                      type="button"
                                      onClick={() => setQualityEpisode(ep)}
                                      className="px-2.5 py-1.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-[11px] font-bold cursor-pointer"
                                    >
                                      Lengkapi Mutu
                                    </button>
                                  )}
                                  {ep.statusRawat === 'DIRAWAT' && isObgynMotherEpisode(ep, attachedBabies.length) && (
                                    <button
                                      type="button"
                                      title="Tambah Bayi Rawat Gabung (Non-BOR)"
                                      onClick={() => {
                                        setEditingBayi(null);
                                        setBayiMother(ep);
                                        setBayiModalOpen(true);
                                      }}
                                      className="p-1.5 rounded-xl bg-[#FDF2F8] dark:bg-[#3B1225] border border-[#FBCFE8] dark:border-[#6B2142] text-[#BE185D] dark:text-[#F472B6] hover:border-[#BE185D] cursor-pointer"
                                    >
                                      <Baby className="w-3.5 h-3.5" />
                                    </button>
                                  )}
                                  <button
                                    type="button"
                                    title="Edit Data Pasien"
                                    onClick={() => {
                                      setEditingEpisode(ep);
                                      setAdmissionBed(null);
                                      setAdmissionOpen(true);
                                    }}
                                    className="p-1.5 rounded-xl border border-[#DCE5DF] dark:border-[#243B31] text-[#55695E] hover:text-[#15803D] cursor-pointer"
                                  >
                                    <Pencil className="w-3.5 h-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    title="Mutu & Log Visite"
                                    onClick={() => setQualityEpisode(ep)}
                                    className="p-1.5 rounded-xl border border-[#DCE5DF] dark:border-[#243B31] text-[#55695E] hover:text-[#15803D] cursor-pointer"
                                  >
                                    <ClipboardCheck className="w-3.5 h-3.5" />
                                  </button>
                                  {ep.statusRawat === 'DIRAWAT' && (
                                    <>
                                      <button
                                        type="button"
                                        title="Mutasi / Pindah Bed"
                                        onClick={() => setTransferEpisode(ep)}
                                        className="p-1.5 rounded-xl border border-[#DCE5DF] dark:border-[#243B31] text-[#55695E] hover:text-amber-600 cursor-pointer"
                                      >
                                        <ArrowLeftRight className="w-3.5 h-3.5" />
                                      </button>
                                      <button
                                        type="button"
                                        title="Pulang / Discharge"
                                        onClick={() => setDischargeEpisode(ep)}
                                        className="p-1.5 rounded-xl bg-[#E8F5EC] dark:bg-[#163125] text-[#15803D] dark:text-[#34D399] hover:bg-[#15803D] hover:text-white cursor-pointer"
                                      >
                                        <LogOut className="w-3.5 h-3.5" />
                                      </button>
                                    </>
                                  )}
                                  {ep.kodeZona === 'Z01' && (
                                    <button
                                      type="button"
                                      title="Catat Asuhan Kebidanan Fatmawati"
                                      onClick={() => openFatmawatiWithPrefill(suggestFatmawatiFromEpisode(ep))}
                                      className="px-2 py-1.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-[11px] font-bold cursor-pointer"
                                    >
                                      + Asuhan
                                    </button>
                                  )}
                                </>
                              ) : !canDelete ? (
                                <span className="text-[11px] text-[#55695E] dark:text-[#9BB2A5]">
                                  Read-only
                                </span>
                              ) : null}
                              {canDelete && (
                                <button
                                  type="button"
                                  title="Hapus Episode"
                                  onClick={() => setDeleteEpisode(ep)}
                                  className="p-1.5 rounded-xl border border-[#DCE5DF] dark:border-[#243B31] text-[#55695E] hover:text-red-600 cursor-pointer"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                    {filteredEpisodes.length === 0 && (
                      <tr>
                        <td colSpan={6} className="py-10 text-center text-[#55695E] dark:text-[#9BB2A5]">
                          {patientSubTab === 'mutu'
                            ? 'Semua pasien aktif sudah memiliki asesmen awal, kode ICD-10, dan visite DPJP hari ini.'
                            : 'Tidak ada data episode pasien sesuai filter.'}
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      </SubTabKeepAlive>

      {/* TAB: SENSUS HARIAN (SHRI) & KEPATUHAN 3 SHIFT */}
      <SubTabKeepAlive tabKey="sensus" activeKey={subTab} openKeys={openTabs}>
        <RanapSensusPanel
          ranap={ranap}
          user={user}
          zoneFilter={zoneFilter}
          onUpdated={handleUpdatedBundle}
          onToast={onToast}
        />
      </SubTabKeepAlive>

      {/* TAB: ASUHAN & KINERJA ZONA FATMAWATI (Z01) */}
      <SubTabKeepAlive tabKey="fatmawati" activeKey={subTab} openKeys={openTabs}>
        <Suspense
          fallback={
            <div className="rounded-3xl border border-[#DCE5DF] dark:border-[#243B31] bg-white dark:bg-[#111D18] p-10 text-center text-xs text-[#55695E] dark:text-[#9BB2A5]">
              Memuat panel Asuhan Kebidanan &amp; 5 Kinerja Zona Fatmawati...
            </div>
          }
        >
          <RanapFatmawatiPanel
            ranap={ranap}
            user={user}
            canEdit={canWriteFatmawati}
            canDelete={canDelete}
            canManageTargets={canEditSettings}
            prefill={fatmawatiPrefill}
            onPrefillHandled={() => setFatmawatiPrefill(null)}
            onUpdated={(nextRanap) => setRanap(nextRanap)}
            onToast={onToast}
          />
        </Suspense>
      </SubTabKeepAlive>

      {/* TAB 4: ANALITIK & 16 GRAFIK */}
      <SubTabKeepAlive tabKey="analitik" activeKey={subTab} openKeys={openTabs}>
        <RanapAnalyticsPanel
          ranap={ranap}
          user={user}
          isDark={isDark}
          onToast={onToast}
        />
      </SubTabKeepAlive>

      {/* TAB 5: LAPORAN PDF & PPTX LIVE PREVIEWER */}
      <SubTabKeepAlive tabKey="laporan" activeKey={subTab} openKeys={openTabs}>
        <RanapReportPanel
          ranap={ranap}
          user={user}
          onToast={onToast}
        />
      </SubTabKeepAlive>

      {/* TAB 6: TARGET & MASTER (CRUD BED + REFERENSI + ICD) */}
      <SubTabKeepAlive tabKey="master" activeKey={subTab} openKeys={openTabs}>
        <RanapMasterSection
          ranap={ranap}
          master={master}
          canEditSettings={canEditSettings}
          canManageMasters={canManageMasters}
          onUpdated={handleUpdatedBundle}
          onToast={onToast}
        />
      </SubTabKeepAlive>

      {/* Bed / Occupied Episode Action Modal */}
      {selectedBed && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-[#111D18] border border-[#DCE5DF] dark:border-[#243B31] rounded-3xl w-full max-w-md p-6 space-y-4 shadow-xl">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-base font-bold text-[#0F1E17] dark:text-white">
                  {selectedBed.namaZona} · Kamar {selectedBed.noKamar} {selectedBed.noBed}
                </h3>
                <p className="text-xs text-[#55695E] dark:text-[#9BB2A5]">
                  {selectedBed.kodeBed} · {selectedBed.kelas} · Status: {selectedBed.statusBed}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedBed(null)}
                className="p-1.5 text-[#55695E] hover:text-[#0F1E17] dark:hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {selectedBed.statusBed === 'OCCUPIED' && activeEpisodeOnSelectedBed ? (
              <div className="space-y-4">
                <div className="p-3.5 rounded-2xl bg-[#F6F9F7] dark:bg-[#0D1713] border border-[#E3ECE6] dark:border-[#1E3129] space-y-1 text-xs">
                  <p className="font-bold text-sm text-[#0F1E17] dark:text-white">
                    {activeEpisodeOnSelectedBed.namaPasien}
                  </p>
                  <p className="font-mono text-[#55695E] dark:text-[#9BB2A5]">
                    {activeEpisodeOnSelectedBed.noRm} · {activeEpisodeOnSelectedBed.usiaThn}th · {activeEpisodeOnSelectedBed.jenisJaminan}
                  </p>
                  <p className="text-[#0F1E17] dark:text-slate-200">
                    DPJP: <strong>{activeEpisodeOnSelectedBed.dpjp}</strong>
                  </p>
                  <p className="text-[#55695E] dark:text-[#9BB2A5]">
                    {activeEpisodeOnSelectedBed.kodeIcd10 ? `${activeEpisodeOnSelectedBed.kodeIcd10} · ` : ''}
                    {activeEpisodeOnSelectedBed.diagnosisMasuk}
                  </p>
                  <p className="font-mono tabular-nums text-[#15803D] dark:text-[#34D399] font-semibold">
                    Masuk {formatDmy(activeEpisodeOnSelectedBed.tglMasuk)} · LOS{' '}
                    {calculateLosDays(activeEpisodeOnSelectedBed.tglMasuk, todayIso)} hari
                  </p>
                </div>

                {/* Attached Active Bayi Rawat Gabung */}
                {selectedBedBabies.length > 0 && (
                  <div className="p-3 rounded-2xl bg-[#FDF2F8] dark:bg-[#3B1225] border border-[#FBCFE8] dark:border-[#6B2142] space-y-2">
                    <div className="text-[11px] font-bold text-[#9D174D] dark:text-[#FBCFE8] flex items-center gap-1.5">
                      <Baby className="w-3.5 h-3.5 text-[#BE185D] dark:text-[#F472B6]" />
                      Bayi Rawat Gabung Aktif ({selectedBedBabies.length} · Non-BOR)
                    </div>
                    <div className="space-y-1.5">
                      {selectedBedBabies.map((baby) => (
                        <div key={baby.id} className="flex items-center justify-between gap-2 text-xs">
                          <span className="font-semibold text-[#831843] dark:text-white truncate">
                            {baby.namaBayi} ({baby.beratLahirGram} gr)
                          </span>
                          {canWriteSelectedBed && (
                            <div className="flex items-center gap-2 shrink-0">
                              {selectedBed.kodeZona === 'Z01' && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setSelectedBed(null);
                                    openFatmawatiWithPrefill(suggestFatmawatiFromBayi(baby));
                                  }}
                                  className="text-[11px] font-bold text-emerald-700 dark:text-emerald-400 hover:underline cursor-pointer"
                                >
                                  + Asuhan
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingBayi(baby);
                                  setBayiMother(activeEpisodeOnSelectedBed);
                                  setSelectedBed(null);
                                  setBayiModalOpen(true);
                                }}
                                className="text-[11px] font-bold text-[#BE185D] dark:text-[#F472B6] hover:underline cursor-pointer"
                              >
                                Kelola
                              </button>
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {canWriteSelectedBed && selectedBed.kodeZona === 'Z01' && (
                  <button
                    type="button"
                    onClick={() => {
                      const ep = activeEpisodeOnSelectedBed;
                      setSelectedBed(null);
                      openFatmawatiWithPrefill(suggestFatmawatiFromEpisode(ep));
                    }}
                    className="w-full px-3 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold cursor-pointer inline-flex items-center justify-center gap-1.5"
                  >
                    <HeartPulse className="w-3.5 h-3.5" /> + Asuhan Kebidanan Fatmawati
                  </button>
                )}

                {canWriteSelectedBed ? (
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setEditingEpisode(activeEpisodeOnSelectedBed);
                        setAdmissionBed(null);
                        setSelectedBed(null);
                        setAdmissionOpen(true);
                      }}
                      className="px-3 py-2.5 rounded-xl border border-[#DCE5DF] dark:border-[#243B31] text-xs font-semibold text-[#0F1E17] dark:text-white hover:border-[#15803D] cursor-pointer"
                    >
                      Edit Data
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setQualityEpisode(activeEpisodeOnSelectedBed);
                        setSelectedBed(null);
                      }}
                      className="px-3 py-2.5 rounded-xl border border-[#DCE5DF] dark:border-[#243B31] text-xs font-semibold text-[#0F1E17] dark:text-white hover:border-[#15803D] cursor-pointer"
                    >
                      Mutu &amp; Visite
                    </button>
                    <button
                      type="button"
                      title="Mutasi kamar, pindah zona, atau Ruang Intensif (ICU/PICU/NICU/PERINA/HCU)"
                      onClick={() => {
                        setTransferEpisode(activeEpisodeOnSelectedBed);
                        setSelectedBed(null);
                      }}
                      className="px-3 py-2.5 rounded-xl border border-amber-300 dark:border-amber-800 text-xs font-semibold text-amber-700 dark:text-amber-300 hover:bg-amber-50 dark:hover:bg-amber-950/30 cursor-pointer"
                    >
                      Mutasi / Pindah
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setDischargeEpisode(activeEpisodeOnSelectedBed);
                        setSelectedBed(null);
                      }}
                      className="px-3 py-2.5 rounded-xl bg-[#064E3B] dark:bg-[#15803D] text-white text-xs font-bold cursor-pointer"
                    >
                      Pulang / Discharge
                    </button>
                    {isObgynMotherEpisode(activeEpisodeOnSelectedBed, selectedBedBabies.length) && (
                      <button
                        type="button"
                        onClick={() => {
                          setEditingBayi(null);
                          setBayiMother(activeEpisodeOnSelectedBed);
                          setSelectedBed(null);
                          setBayiModalOpen(true);
                        }}
                        className="col-span-2 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-[#FDF2F8] dark:bg-[#3B1225] border border-[#FBCFE8] dark:border-[#6B2142] text-xs font-bold text-[#BE185D] dark:text-[#F472B6] hover:border-[#BE185D] cursor-pointer"
                      >
                        <Baby className="w-3.5 h-3.5" />
                        + Tambah Bayi Rawat Gabung (Non-BOR)
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={bedSaving}
                      onClick={() => handleTogglePlannedDischarge(activeEpisodeOnSelectedBed)}
                      className="col-span-2 px-3 py-2 rounded-xl bg-[#F6F9F7] dark:bg-[#0D1713] border border-[#DCE5DF] dark:border-[#243B31] text-xs font-semibold text-[#0F1E17] dark:text-white hover:border-[#15803D] disabled:opacity-60 cursor-pointer"
                    >
                      {activeEpisodeOnSelectedBed.rencanaPulang
                        ? 'Batalkan Penanda Rencana Pulang'
                        : 'Tandai Rencana Pulang'}
                    </button>
                  </div>
                ) : (
                  <p className="text-xs text-[#55695E] dark:text-[#9BB2A5]">
                    Tampilan read-only. Perubahan bed/pasien ini khusus Koordinator {selectedBed.namaZona} atau Kepala Unit Rawat Inap.
                  </p>
                )}
              </div>
            ) : (
              <div className="space-y-4">
                <div>
                  <label className={LABEL_CLS}>Catatan Kondisi Bed (Opsional)</label>
                  <input
                    value={bedNoteDraft}
                    disabled={!canWriteSelectedBed}
                    onChange={(e) => setBedNoteDraft(e.target.value)}
                    placeholder="Contoh: Sterilisasi selesai / Perbaikan roda bed"
                    className={INPUT_CLS}
                  />
                </div>
                {canWriteSelectedBed ? (
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      disabled={bedSaving}
                      onClick={() => handleChangeBedStatus(selectedBed, 'READY')}
                      className="flex-1 px-3 py-2.5 rounded-xl bg-[#15803D] hover:bg-[#166534] text-white text-xs font-bold cursor-pointer disabled:opacity-60"
                    >
                      Tandai Ready
                    </button>
                    <button
                      type="button"
                      disabled={bedSaving}
                      onClick={() => handleChangeBedStatus(selectedBed, 'CLEANING')}
                      className="flex-1 px-3 py-2.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold cursor-pointer disabled:opacity-60"
                    >
                      Set Cleaning
                    </button>
                    <button
                      type="button"
                      disabled={bedSaving}
                      onClick={() => handleChangeBedStatus(selectedBed, 'MAINTENANCE')}
                      className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border border-rose-300 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs font-semibold hover:bg-rose-50 dark:hover:bg-rose-950/30 cursor-pointer disabled:opacity-60"
                    >
                      <Wrench className="w-3.5 h-3.5" />
                      Set Maintenance
                    </button>
                  </div>
                ) : (
                  <p className="text-xs text-[#55695E] dark:text-[#9BB2A5]">
                    Tampilan read-only. Perubahan bed ini khusus Koordinator {selectedBed.namaZona} atau Kepala Unit Rawat Inap.
                  </p>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Episode & Bayi Lifecycle Modals */}
      <RanapAdmissionModal
        open={admissionOpen}
        onClose={() => {
          setAdmissionOpen(false);
          setAdmissionBed(null);
          setEditingEpisode(null);
        }}
        beds={ranap.beds}
        intensiveBeds={intensiveBeds}
        initialBed={admissionBed}
        editEpisode={editingEpisode}
        assignedZone={assignedZone}
        master={master}
        references={ranap.references}
        onSaved={handleUpdatedBundle}
        onToast={onToast}
      />

      <RanapQualityModal
        episode={qualityEpisode}
        onClose={() => setQualityEpisode(null)}
        references={ranap.references}
        onSaved={handleUpdatedBundle}
        onToast={onToast}
      />

      <RanapTransferModal
        episode={transferEpisode}
        beds={ranap.beds}
        intensiveBeds={intensiveBeds}
        activeBabiesCount={
          transferEpisode ? (activeBabiesByEpisodeId.get(transferEpisode.id)?.length || 0) : 0
        }
        onClose={() => setTransferEpisode(null)}
        onSaved={handleUpdatedBundle}
        onToast={onToast}
      />

      <RanapDischargeModal
        episode={dischargeEpisode}
        references={ranap.references}
        activeBabies={
          dischargeEpisode ? activeBabiesByEpisodeId.get(dischargeEpisode.id) || [] : []
        }
        onClose={() => setDischargeEpisode(null)}
        onSaved={handleUpdatedBundle}
        onToast={onToast}
      />

      <RanapBayiModal
        open={bayiModalOpen}
        onClose={() => {
          setBayiModalOpen(false);
          setBayiMother(null);
          setEditingBayi(null);
        }}
        motherEpisode={bayiMother}
        eligibleMothers={eligibleMothers}
        editBayi={editingBayi}
        master={master}
        onSaved={handleUpdatedBundle}
        onToast={onToast}
      />

      {/* Delete Episode Confirmation (No window.confirm) */}
      {deleteEpisode && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-[#111D18] border border-[#DCE5DF] dark:border-[#243B31] rounded-3xl w-full max-w-sm p-6 space-y-4 shadow-xl">
            <h3 className="text-base font-bold text-[#0F1E17] dark:text-white">
              Konfirmasi Hapus Episode
            </h3>
            <p className="text-xs text-[#55695E] dark:text-[#9BB2A5] leading-relaxed">
              Anda yakin ingin menghapus data rawat inap <strong className="text-[#0F1E17] dark:text-white">{deleteEpisode.namaPasien}</strong> (<span className="font-mono">{deleteEpisode.noRm}</span>)? Jika masih dirawat, tempat tidur akan dikembalikan ke status READY.
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeleteEpisode(null)}
                className="px-4 py-2 rounded-xl border border-[#DCE5DF] dark:border-[#243B31] text-xs font-semibold cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleDeleteEpisode}
                className="px-4 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-semibold cursor-pointer"
              >
                Ya, Hapus
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Bayi Rawat Gabung Confirmation */}
      {deleteBayi && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-[#111D18] border border-[#DCE5DF] dark:border-[#243B31] rounded-3xl w-full max-w-sm p-6 space-y-4 shadow-xl">
            <h3 className="text-base font-bold text-[#0F1E17] dark:text-white">
              Konfirmasi Hapus Bayi Rawat Gabung
            </h3>
            <p className="text-xs text-[#55695E] dark:text-[#9BB2A5] leading-relaxed">
              Anda yakin ingin menghapus catatan Bayi Rawat Gabung <strong className="text-[#0F1E17] dark:text-white">{deleteBayi.namaBayi}</strong> (Ibu: {deleteBayi.namaIbu})?
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeleteBayi(null)}
                className="px-4 py-2 rounded-xl border border-[#DCE5DF] dark:border-[#243B31] text-xs font-semibold cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleDeleteBayi}
                className="px-4 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-semibold cursor-pointer"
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
