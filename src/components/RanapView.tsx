import { FormEvent, useCallback, useEffect, useMemo, useState } from 'react';
import {
  Activity,
  ArrowLeftRight,
  BedDouble,
  CheckCircle2,
  ClipboardCheck,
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
  MasterDataBundle,
  RanapBed,
  RanapBedStatus,
  RanapBootstrapBundle,
  RanapClassCode,
  RanapEpisode,
  RanapEpisodeStatus,
  RanapSettings,
  RanapZoneCode,
  UserProfile,
} from '../shared/types';
import {
  calculateLosDays,
  canDeleteRanapEpisode,
  canEditRanapTargets,
  canWriteRanapAny,
  canWriteRanapZone,
  getRanapAssignedZone,
  getTodayWibIso,
  RANAP_CLASS_ORDER,
  RANAP_ZONE_MAP,
  RANAP_ZONES,
} from '../shared/ranap';
import { formatDmy } from '../shared/dateUtils';
import { apiFetch } from '../lib/api';
import {
  RanapAdmissionModal,
  RanapDischargeModal,
  RanapQualityModal,
  RanapTransferModal,
} from './RanapEpisodeModals';
import { RanapCensusPanel } from './RanapCensusPanel';
import { RanapAnalyticsPanel } from './RanapAnalyticsPanel';

type RanapSubTab = 'board' | 'pasien' | 'sensus' | 'analitik' | 'master';

interface RanapViewProps {
  user: UserProfile;
  master: MasterDataBundle;
  isDark: boolean;
  onOpenTvDisplay: () => void;
  onToast: (msg: string, type?: 'success' | 'error' | 'info') => void;
  refreshTrigger?: number;
}

const CARD_CLS =
  'bg-white dark:bg-[#111D18] border border-[#DCE5DF] dark:border-[#243B31] rounded-3xl';
const INPUT_CLS =
  'w-full px-3 py-2 rounded-xl bg-[#F6F9F7] dark:bg-[#0D1713] border border-[#DCE5DF] dark:border-[#243B31] text-xs text-[#0F1E17] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#15803D]/25 focus:border-[#15803D]';
const LABEL_CLS = 'block text-[11px] font-semibold text-[#55695E] dark:text-[#9BB2A5] mb-1';

export function RanapView({
  user,
  master,
  isDark,
  onOpenTvDisplay,
  onToast,
  refreshTrigger = 0,
}: RanapViewProps) {
  const [ranap, setRanap] = useState<RanapBootstrapBundle | null>(null);
  const [loading, setLoading] = useState(true);
  const [subTab, setSubTab] = useState<RanapSubTab>('board');

  const assignedZone = getRanapAssignedZone(user);
  const canWriteAny = canWriteRanapAny(user);
  const canDelete = canDeleteRanapEpisode(user);
  const canEditSettings = canEditRanapTargets(user);

  // Board filters
  const [zoneFilter, setZoneFilter] = useState<RanapZoneCode | 'ALL'>(assignedZone || 'ALL');
  const [classFilter, setClassFilter] = useState<RanapClassCode | 'ALL'>('ALL');
  const [statusFilter, setStatusFilter] = useState<RanapBedStatus | 'ALL'>('ALL');
  const [boardSearch, setBoardSearch] = useState('');

  // Patient table filters
  const [patientSearch, setPatientSearch] = useState('');
  const [patientStatus, setPatientStatus] = useState<RanapEpisodeStatus | 'ALL'>('DIRAWAT');
  const [patientZone, setPatientZone] = useState<RanapZoneCode | 'ALL'>(assignedZone || 'ALL');

  // Modals & selected items
  const [admissionOpen, setAdmissionOpen] = useState(false);
  const [admissionBed, setAdmissionBed] = useState<RanapBed | null>(null);
  const [editingEpisode, setEditingEpisode] = useState<RanapEpisode | null>(null);
  const [qualityEpisode, setQualityEpisode] = useState<RanapEpisode | null>(null);
  const [transferEpisode, setTransferEpisode] = useState<RanapEpisode | null>(null);
  const [dischargeEpisode, setDischargeEpisode] = useState<RanapEpisode | null>(null);
  const [deleteEpisode, setDeleteEpisode] = useState<RanapEpisode | null>(null);
  const [selectedBed, setSelectedBed] = useState<RanapBed | null>(null);
  const [bedNoteDraft, setBedNoteDraft] = useState('');
  const [bedSaving, setBedSaving] = useState(false);

  // Settings form
  const [settingsDraft, setSettingsDraft] = useState<RanapSettings | null>(null);
  const [savingSettings, setSavingSettings] = useState(false);

  useEffect(() => {
    setZoneFilter(assignedZone || 'ALL');
    setPatientZone(assignedZone || 'ALL');
  }, [assignedZone]);

  const loadRanap = useCallback(
    async (silent = false) => {
      if (!silent) setLoading(true);
      try {
        const res = await apiFetch<{ ranap: RanapBootstrapBundle }>('/api/ranap/bootstrap');
        setRanap(res.ranap);
        setSettingsDraft(res.ranap.settings);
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

  const handleUpdatedBundle = useCallback(
    (next: unknown, message: string) => {
      const bundle = next as RanapBootstrapBundle;
      if (bundle && Array.isArray(bundle.beds)) {
        setRanap(bundle);
        setSettingsDraft(bundle.settings);
      } else {
        loadRanap(true);
      }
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
      return {
        ...z,
        count: zBeds.length || z.totalBed,
        occupied: zOcc,
        ready: zReady,
        cleaning: zClean,
        maintenance: zMaint,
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

  const filteredEpisodes = useMemo(() => {
    if (!ranap) return [];
    const q = patientSearch.trim().toLowerCase();
    return ranap.episodes.filter((ep) => {
      if (patientStatus !== 'ALL' && ep.statusRawat !== patientStatus) return false;
      if (patientZone !== 'ALL' && ep.kodeZona !== patientZone) return false;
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
  }, [ranap, patientSearch, patientStatus, patientZone]);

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

  const handleSaveSettings = async (e: FormEvent) => {
    e.preventDefault();
    if (!settingsDraft) return;
    setSavingSettings(true);
    try {
      const res = await apiFetch<{ ranap: RanapBootstrapBundle; message: string }>(
        '/api/ranap/settings',
        {
          method: 'PUT',
          body: JSON.stringify(settingsDraft),
        }
      );
      handleUpdatedBundle(res.ranap, res.message);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Gagal menyimpan target indikator.', 'error');
    } finally {
      setSavingSettings(false);
    }
  };

  if (loading && !ranap) {
    return (
      <div className={`${CARD_CLS} p-12 text-center text-sm text-[#55695E] dark:text-[#9BB2A5]`}>
        Memuat data tempat tidur &amp; sensus Instalasi Rawat Inap...
      </div>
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

  const todayIso = getTodayWibIso();
  const activeEpisodeOnSelectedBed = selectedBed
    ? (selectedBed.activeEpisodeId ? episodeById.get(selectedBed.activeEpisodeId) : undefined) ||
      activeEpisodeByBedId.get(selectedBed.id)
    : undefined;

  const canWriteSelectedBed = selectedBed ? canWriteRanapZone(user, selectedBed.kodeZona) : false;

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
              : `5 Zona · 123 Bed (SK Dir. 000.8.1.1/337/RSUD-Rdk/XI/2026) · ${boardStats.plannedDischarge} rencana pulang`}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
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
            Layar TV Bed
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

      {/* Summary KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className={`${CARD_CLS} p-4`}>
          <p className="text-[11px] font-semibold text-[#55695E] dark:text-[#9BB2A5]">Kapasitas Resmi</p>
          <p className="text-2xl font-bold font-mono tabular-nums text-[#0F1E17] dark:text-white mt-1">
            {boardStats.total} <span className="text-xs font-sans font-medium text-[#55695E] dark:text-[#9BB2A5]">bed</span>
          </p>
          <p className="text-[11px] text-[#55695E] dark:text-[#9BB2A5] mt-1">5 Zona · Lantai 2 &amp; 3</p>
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
            {boardStats.cleaning} cleaning · {boardStats.maintenance} maintenance
          </p>
        </div>
      </div>

      {/* Sub-Tabs */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1">
        {(
          [
            ['board', 'Bed Board', BedDouble],
            ['pasien', 'Data Pasien', Users],
            ['sensus', 'Sensus Shift', ClipboardCheck],
            ['analitik', 'Analitik & Barber-Johnson', Activity],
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

      {/* TAB 1: BED BOARD */}
      {subTab === 'board' && (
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
                  <div className="h-1.5 w-full rounded-full bg-[#E6EEE9] dark:bg-[#1F342A] overflow-hidden mt-2.5">
                    <div
                      className="h-full rounded-full bg-[#15803D] dark:bg-[#34D399]"
                      style={{ width: `${Math.min(100, z.bor)}%` }}
                    />
                  </div>
                  <div className="flex items-center justify-between text-[10px] font-mono tabular-nums text-[#55695E] dark:text-[#9BB2A5] mt-1.5">
                    <span>{z.occupied}/{z.count} terisi</span>
                    <span className="text-[#15803D] dark:text-[#34D399] font-semibold">{z.ready} ready</span>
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
                  <div>
                    <h3 className="text-sm font-bold text-[#0F1E17] dark:text-white">
                      {zone.nama} · <span className="font-medium text-[#55695E] dark:text-[#9BB2A5]">{zone.lantai} — {zone.peruntukan}</span>
                    </h3>
                  </div>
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
                              className={`text-left p-2.5 rounded-xl border transition-colors cursor-pointer min-h-[78px] flex flex-col justify-between ${clsMap[bed.statusBed]}`}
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
      )}

      {/* TAB 2: DATA PASIEN */}
      {subTab === 'pasien' && (
        <div className="space-y-4">
          <div className={`${CARD_CLS} p-4 flex flex-wrap items-center gap-3`}>
            <div className="relative flex-1 min-w-[220px]">
              <Search className="w-3.5 h-3.5 text-[#55695E] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                value={patientSearch}
                onChange={(e) => setPatientSearch(e.target.value)}
                placeholder="Cari No. RM, nama pasien, DPJP, ICD-10, kamar..."
                className="w-full pl-9 pr-3 py-2 rounded-xl bg-[#F6F9F7] dark:bg-[#0D1713] border border-[#DCE5DF] dark:border-[#243B31] text-xs text-[#0F1E17] dark:text-white focus:outline-none focus:border-[#15803D]"
              />
            </div>
            <select
              value={patientStatus}
              onChange={(e) => setPatientStatus(e.target.value as RanapEpisodeStatus | 'ALL')}
              className="px-3 py-2 rounded-xl bg-[#F6F9F7] dark:bg-[#0D1713] border border-[#DCE5DF] dark:border-[#243B31] text-xs font-semibold text-[#0F1E17] dark:text-white"
            >
              <option value="DIRAWAT">Sedang Dirawat</option>
              <option value="PULANG">Pulang</option>
              <option value="DIRUJUK">Dirujuk</option>
              <option value="MENINGGAL">Meninggal</option>
              <option value="PINDAH_ZONA">Pindah Zona</option>
              <option value="ALL">Semua Status</option>
            </select>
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
            <span className="text-xs font-mono tabular-nums text-[#55695E] dark:text-[#9BB2A5]">
              {filteredEpisodes.length} episode
            </span>
          </div>

          <div className={`${CARD_CLS} overflow-hidden`}>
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
                    return (
                      <tr key={ep.id} className="hover:bg-[#F7FAF8] dark:hover:bg-[#15241D]">
                        <td className="py-3 px-4 align-top">
                          <div className="font-bold text-[#0F1E17] dark:text-white">{ep.namaPasien}</div>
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
                            {ep.statusRawat}
                            {ep.rencanaPulang && ep.statusRawat === 'DIRAWAT' ? ' · Rencana Pulang' : ''}
                          </div>
                          <div className="text-[11px] text-[#55695E] dark:text-[#9BB2A5]">
                            Asesmen 24J: {ep.statusAsesmen24J} · Jatuh: {ep.skorRisikoJatuh}
                          </div>
                        </td>
                        <td className="py-3 px-4 align-top text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1">
                            {canWriteRanapZone(user, ep.kodeZona) ? (
                              <>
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
                        Tidak ada data episode pasien sesuai filter.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: SENSUS SHIFT */}
      {subTab === 'sensus' && (
        <RanapCensusPanel
          ranap={ranap}
          canWrite={canWriteAny}
          assignedZone={assignedZone}
          defaultStaffName={user.namaLengkap}
          onUpdated={handleUpdatedBundle}
          onToast={onToast}
        />
      )}

      {/* TAB 4: ANALITIK & BARBER-JOHNSON */}
      {subTab === 'analitik' && (
        <RanapAnalyticsPanel
          ranap={ranap}
          user={user}
          isDark={isDark}
          onToast={onToast}
        />
      )}

      {/* TAB 5: TARGET & MASTER */}
      {subTab === 'master' && settingsDraft && (
        <div className="space-y-5">
          <form onSubmit={handleSaveSettings} className={`${CARD_CLS} p-5 space-y-4`}>
            <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[#E6EEE9] dark:border-[#1E3129]">
              <div>
                <h3 className="text-sm font-bold text-[#0F1E17] dark:text-white">
                  Target Efisiensi Barber-Johnson &amp; Indikator Mutu
                </h3>
                <p className="text-xs text-[#55695E] dark:text-[#9BB2A5]">
                  Standar Kemenkes RI / Depkes untuk evaluasi BOR, ALOS, TOI, BTO, NDR, GDR, dan mutu klinis
                </p>
              </div>
              {canEditSettings && (
                <button
                  type="submit"
                  disabled={savingSettings}
                  className="px-4 py-2 rounded-xl bg-[#064E3B] dark:bg-[#15803D] hover:bg-[#053D2E] disabled:opacity-60 text-white text-xs font-bold cursor-pointer"
                >
                  {savingSettings ? 'Menyimpan...' : 'Simpan Target'}
                </button>
              )}
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
              {(
                [
                  ['borMin', 'BOR Min (%)'],
                  ['borMax', 'BOR Max (%)'],
                  ['alosMin', 'ALOS Min (hr)'],
                  ['alosMax', 'ALOS Max (hr)'],
                  ['toiMin', 'TOI Min (hr)'],
                  ['toiMax', 'TOI Max (hr)'],
                  ['btoMinThn', 'BTO Min (/thn)'],
                  ['btoMaxThn', 'BTO Max (/thn)'],
                  ['ndrMaxPermil', 'NDR Max (‰)'],
                  ['gdrMaxPermil', 'GDR Max (‰)'],
                  ['targetAsesmen24J', 'Asesmen 24J (%)'],
                  ['targetVisite', 'Visite <=14:00 (%)'],
                  ['targetJatuh', 'Cegah Jatuh (%)'],
                  ['targetIdentifikasi', 'Identifikasi (%)'],
                  ['targetApsMax', 'APS Max (%)'],
                  ['targetHaisMax', 'HAIs Max (%)'],
                  ['targetTransferMenit', 'Transfer IGD (mnt)'],
                  ['targetPulangMenit', 'Dok. Pulang (mnt)'],
                ] as const
              ).map(([key, label]) => (
                <div key={key}>
                  <label className={LABEL_CLS}>{label}</label>
                  <input
                    type="number"
                    step="0.1"
                    disabled={!canEditSettings}
                    value={settingsDraft[key]}
                    onChange={(e) =>
                      setSettingsDraft((prev) =>
                        prev ? { ...prev, [key]: Number(e.target.value) } : prev
                      )
                    }
                    className={`${INPUT_CLS} font-mono tabular-nums disabled:opacity-70`}
                  />
                </div>
              ))}
            </div>
          </form>

          {/* Reference Summary */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            <div className={`${CARD_CLS} p-5 space-y-3`}>
              <h4 className="text-sm font-bold text-[#0F1E17] dark:text-white">
                Jaminan Pembiayaan ({ranap.references.jaminan.length})
              </h4>
              <ul className="space-y-1.5 text-xs text-[#0F1E17] dark:text-slate-200">
                {ranap.references.jaminan.map((item) => (
                  <li key={item} className="flex items-center gap-2">
                    <CheckCircle2 className="w-3.5 h-3.5 text-[#15803D] dark:text-[#34D399] shrink-0" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
              <p className="text-[11px] text-[#55695E] dark:text-[#9BB2A5] pt-2 border-t border-[#E6EEE9] dark:border-[#1E3129]">
                Daftar DPJP terhubung langsung ke <strong>{master.dokterList.length} dokter resmi</strong> RSUD Rengasdengklok.
              </p>
            </div>

            <div className={`${CARD_CLS} p-5 space-y-3`}>
              <h4 className="text-sm font-bold text-[#0F1E17] dark:text-white">
                Asal Masuk &amp; Faskes Perujuk
              </h4>
              <ul className="space-y-1 text-xs text-[#0F1E17] dark:text-slate-200">
                {ranap.references.asalMasuk.map((a) => (
                  <li key={a}>• {a}</li>
                ))}
              </ul>
              <div className="pt-2 border-t border-[#E6EEE9] dark:border-[#1E3129]">
                <p className="text-[11px] font-bold text-[#55695E] dark:text-[#9BB2A5] mb-1">Cara Keluar</p>
                <ul className="space-y-1 text-xs text-[#0F1E17] dark:text-slate-200">
                  {ranap.references.caraKeluar.map((c) => (
                    <li key={c}>• {c}</li>
                  ))}
                </ul>
              </div>
            </div>

            <div className={`${CARD_CLS} p-5 space-y-3`}>
              <h4 className="text-sm font-bold text-[#0F1E17] dark:text-white">
                Referensi ICD-10 ({ranap.references.icd10List.length} Diagnosis)
              </h4>
              <div className="max-h-72 overflow-y-auto pr-1 space-y-1.5">
                {ranap.references.icd10List.map((icd) => (
                  <div
                    key={icd.kode}
                    className="flex items-start justify-between gap-2 text-xs py-1 border-b border-[#EEF3F0] dark:border-[#1D2F27] last:border-b-0"
                  >
                    <div>
                      <span className="font-mono font-bold text-[#15803D] dark:text-[#34D399] mr-2">
                        {icd.kode}
                      </span>
                      <span className="text-[#0F1E17] dark:text-slate-200">{icd.nama}</span>
                    </div>
                    <span className="text-[10px] text-[#55695E] dark:text-[#9BB2A5] shrink-0">
                      {icd.spesialisasi}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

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

      {/* Episode Lifecycle Modals */}
      <RanapAdmissionModal
        open={admissionOpen}
        onClose={() => {
          setAdmissionOpen(false);
          setAdmissionBed(null);
          setEditingEpisode(null);
        }}
        beds={ranap.beds}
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
        onClose={() => setTransferEpisode(null)}
        onSaved={handleUpdatedBundle}
        onToast={onToast}
      />

      <RanapDischargeModal
        episode={dischargeEpisode}
        references={ranap.references}
        onClose={() => setDischargeEpisode(null)}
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
    </div>
  );
}
