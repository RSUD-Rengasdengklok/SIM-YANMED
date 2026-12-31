import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  BarChart3,
  BedDouble,
  ChevronRight,
  Clock,
  FileText,
  FlaskConical,
  Pill,
  Plus,
  RefreshCw,
  RotateCcw,
  Scan,
  Search,
  Settings2,
  Stethoscope,
  Tv,
  X,
} from 'lucide-react';
import type {
  IgdBed,
  IgdBootstrapResponse,
  IgdPatient,
  IgdStaff,
  IgdSupportStatus,
  IgdTriageLevel,
  IgdZoneCode,
  MasterDataBundle,
  UserProfile,
} from '../shared/types';
import {
  canDeleteIgdPatient,
  canManageIgdMasters,
  canWriteIgd,
  computeIgdSummaryKpis,
  formatIgdDispositionLabel,
  formatIgdDurationHM,
  formatIgdDurationHMS,
  formatIgdTimeWIB,
  formatIgdWardLabel,
  getIgdBoardingMs,
  getIgdDefaultZoneFilter,
  getIgdLosMs,
  IGD_FLOW_STAGES,
  IGD_ZONE_MAP,
  IGD_ZONES,
  isIgdDateInRange,
  toLocalYmd,
} from '../shared/igd';
import { apiFetch } from '../lib/api';
import { IgdNewPatientModal, IgdPatientDrawer } from './IgdPatientModals';
import { IgdAnalyticsPanel } from './IgdAnalyticsPanel';
import { IgdMasterPanel } from './IgdMasterPanel';
import { IgdReportPanel } from './IgdReportPanel';

import { MODULE_SUB_TABS } from '../shared/moduleNav';
import { EmptySubTabsState, SubTabKeepAlive } from './OpenSubTabsBar';

type IgdTab = 'board' | 'beds' | 'boarding' | 'analytics' | 'laporan' | 'masters';
type IgdAlertFilter = 'ALL' | 'LOS_OVER_4H' | 'LOS_OVER_6H' | 'BOARDING' | 'PENDING_SUPPORT' | 'COMPLETED_HISTORY';
type DatePreset = 'ALL' | 'TODAY' | '7DAYS' | 'MONTH' | 'CUSTOM';

interface IgdViewProps {
  user: UserProfile;
  master: MasterDataBundle;
  refreshTick: number;
  onOpenTvDisplay: () => void;
  onOpenPonekModule?: (focusPonekId?: string) => void;
  onToast: (message: string, type?: 'success' | 'error' | 'info') => void;
  externalActiveSubTab?: string | null;
  externalOpenSubTabs?: string[];
  onExternalSubTabChange?: (tab: string) => void;
}

function triageStyle(t: IgdTriageLevel) {
  if (t === 'MERAH') return 'bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/30';
  if (t === 'KUNING') return 'bg-amber-500/15 text-amber-800 dark:text-amber-300 border-amber-500/30';
  if (t === 'HIJAU') return 'bg-emerald-500/15 text-emerald-800 dark:text-emerald-300 border-emerald-500/30';
  return 'bg-slate-500/15 text-slate-700 dark:text-slate-300 border-slate-500/30';
}

function supportStatusShort(status: IgdSupportStatus): { text: string; cls: string } {
  if (status === 'COMPLETED') return { text: 'Selesai', cls: 'text-emerald-700 dark:text-emerald-400' };
  if (status === 'IN_PROGRESS') return { text: 'Proses', cls: 'text-amber-700 dark:text-amber-300' };
  if (status === 'ORDERED') return { text: 'Order', cls: 'text-sky-700 dark:text-sky-300' };
  return { text: '-', cls: 'text-slate-400 dark:text-slate-500' };
}

function hasPendingSupport(p: IgdPatient): boolean {
  const s = p.supportServices;
  return [s.lab.status, s.radiology.status, s.pharmacy.status, s.specialistConsult.status].some(
    (st) => st === 'ORDERED' || st === 'IN_PROGRESS'
  );
}

export function IgdView({
  user,
  master,
  refreshTick,
  onOpenTvDisplay,
  onOpenPonekModule,
  onToast,
  externalActiveSubTab,
  externalOpenSubTabs,
  onExternalSubTabChange,
}: IgdViewProps) {
  const defaultZone = useMemo(() => getIgdDefaultZoneFilter(user), [user]);
  const canWrite = useMemo(() => canWriteIgd(user), [user]);
  const canDelete = useMemo(() => canDeleteIgdPatient(user), [user]);
  const canManage = useMemo(() => canManageIgdMasters(user), [user]);

  const [localTab, setLocalTab] = useState<IgdTab>('board');
  const isSubTabControlled =
    externalOpenSubTabs !== undefined && onExternalSubTabChange !== undefined;
  const tab = (isSubTabControlled ? (externalActiveSubTab ?? null) : localTab) as IgdTab | null;
  const openTabs = isSubTabControlled ? externalOpenSubTabs : [localTab];
  const setTab = (next: IgdTab) => {
    if (isSubTabControlled) onExternalSubTabChange(next);
    else setLocalTab(next);
  };
  const [beds, setBeds] = useState<IgdBed[]>([]);
  const [staff, setStaff] = useState<IgdStaff[]>([]);
  const [patients, setPatients] = useState<IgdPatient[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const [search, setSearch] = useState('');
  const [zoneFilter, setZoneFilter] = useState<IgdZoneCode | 'ALL'>(defaultZone);
  const [alertFilter, setAlertFilter] = useState<IgdAlertFilter>('ALL');
  const [datePreset, setDatePreset] = useState<DatePreset>('ALL');
  const [customStart, setCustomStart] = useState('');
  const [customEnd, setCustomEnd] = useState('');

  const [newModalOpen, setNewModalOpen] = useState(false);
  const [selectedPatientId, setSelectedPatientId] = useState<string | null>(null);
  const [resetConfirmOpen, setResetConfirmOpen] = useState(false);
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    setZoneFilter(defaultZone);
  }, [defaultZone]);

  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const applyBundle = (res: IgdBootstrapResponse) => {
    setBeds(Array.isArray(res.beds) ? res.beds : []);
    setStaff(Array.isArray(res.staff) ? res.staff : []);
    setPatients(Array.isArray(res.patients) ? res.patients : []);
    setLoadError('');
  };

  const fetchData = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const res = await apiFetch<IgdBootstrapResponse>('/api/igd/bootstrap');
      applyBundle(res);
    } catch (error) {
      setLoadError(error instanceof Error ? error.message : 'Gagal memuat data IGD & PONEK.');
    } finally {
      if (!silent) setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchData();
  }, [fetchData, refreshTick]);

  const { startYmd, endYmd, dateLabel } = useMemo(() => {
    const today = new Date();
    if (datePreset === 'TODAY') {
      const t = toLocalYmd(today);
      return { startYmd: t, endYmd: t, dateLabel: `Hari Ini (${t})` };
    }
    if (datePreset === '7DAYS') {
      const d = new Date(today);
      d.setDate(d.getDate() - 6);
      return { startYmd: toLocalYmd(d), endYmd: toLocalYmd(today), dateLabel: '7 Hari Terakhir' };
    }
    if (datePreset === 'MONTH') {
      const first = new Date(today.getFullYear(), today.getMonth(), 1);
      return { startYmd: toLocalYmd(first), endYmd: toLocalYmd(today), dateLabel: 'Bulan Ini' };
    }
    if (datePreset === 'CUSTOM' && (customStart || customEnd)) {
      return {
        startYmd: customStart,
        endYmd: customEnd,
        dateLabel: `${customStart || 'Awal'} s.d. ${customEnd || 'Sekarang'}`,
      };
    }
    return { startYmd: '', endYmd: '', dateLabel: 'Semua Tanggal' };
  }, [datePreset, customStart, customEnd]);

  const dateScopedPatients = useMemo(
    () => patients.filter((p) => isIgdDateInRange(p.timestamps?.arrivalAt, startYmd, endYmd)),
    [patients, startYmd, endYmd]
  );

  const kpis = useMemo(
    () => computeIgdSummaryKpis(dateScopedPatients, beds.length || 21, nowMs),
    [dateScopedPatients, beds.length, nowMs]
  );

  const occupiedBedMap = useMemo(() => {
    const map = new Map<string, IgdPatient>();
    patients.forEach((p) => {
      if (p.flowStage !== 'COMPLETED' && p.bedNumber && p.bedNumber !== 'TRIASE') {
        map.set(p.bedNumber.toUpperCase(), p);
      }
    });
    return map;
  }, [patients]);

  const occupiedBedSet = useMemo(() => new Set(occupiedBedMap.keys()), [occupiedBedMap]);

  const selectedPatient = useMemo(
    () => patients.find((p) => p.id === selectedPatientId) || null,
    [patients, selectedPatientId]
  );

  const occupiedByOtherBedMap = useMemo(() => {
    const map = new Map<string, string>();
    patients.forEach((p) => {
      if (p.flowStage !== 'COMPLETED' && p.id !== selectedPatientId && p.bedNumber && p.bedNumber !== 'TRIASE') {
        map.set(p.bedNumber.toUpperCase(), p.name);
      }
    });
    return map;
  }, [patients, selectedPatientId]);

  const filteredPatients = useMemo(() => {
    const q = search.trim().toLowerCase();
    return dateScopedPatients
      .filter((p) => {
        if (alertFilter === 'COMPLETED_HISTORY') {
          if (p.flowStage !== 'COMPLETED') return false;
        } else {
          if (p.flowStage === 'COMPLETED') return false;
          if (alertFilter === 'LOS_OVER_4H' && getIgdLosMs(p, nowMs) < 4 * 3600 * 1000) return false;
          if (alertFilter === 'LOS_OVER_6H' && getIgdLosMs(p, nowMs) <= 6 * 3600 * 1000) return false;
          if (alertFilter === 'BOARDING' && p.flowStage !== 'BOARDING_ADMISSION' && !(p.disposition === 'RAWAT_INAP' && p.timestamps?.decisionAt)) return false;
          if (alertFilter === 'PENDING_SUPPORT' && !hasPendingSupport(p)) return false;
        }
        if (zoneFilter !== 'ALL' && p.zone !== zoneFilter) return false;
        if (!q) return true;
        return (
          p.name.toLowerCase().includes(q) ||
          p.mrNumber.toLowerCase().includes(q) ||
          p.bedNumber.toLowerCase().includes(q) ||
          p.workingDiagnosis.toLowerCase().includes(q) ||
          (p.kodeIcd10 || '').toLowerCase().includes(q) ||
          p.doctorInCharge.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        const rank: Record<IgdTriageLevel, number> = { MERAH: 1, KUNING: 2, HIJAU: 3, HITAM: 4 };
        const diff = (rank[a.triage] || 9) - (rank[b.triage] || 9);
        if (diff !== 0) return diff;
        return getIgdLosMs(b, nowMs) - getIgdLosMs(a, nowMs);
      });
  }, [dateScopedPatients, alertFilter, zoneFilter, search, nowMs]);

  const boardingPatients = useMemo(
    () =>
      dateScopedPatients
        .filter(
          (p) =>
            p.flowStage !== 'COMPLETED' &&
            (p.flowStage === 'BOARDING_ADMISSION' ||
              hasPendingSupport(p) ||
              (p.disposition === 'RAWAT_INAP' && Boolean(p.timestamps?.decisionAt)))
        )
        .filter((p) => zoneFilter === 'ALL' || p.zone === zoneFilter)
        .sort((a, b) => getIgdBoardingMs(b, nowMs) - getIgdBoardingMs(a, nowMs)),
    [dateScopedPatients, zoneFilter, nowMs]
  );

  const handleCreatePatient = async (payload: Partial<IgdPatient>) => {
    setSubmitting(true);
    try {
      const res = await apiFetch<IgdBootstrapResponse & { message?: string }>('/api/igd/patients', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      applyBundle(res);
      onToast(res.message || 'Pasien berhasil didaftarkan.', 'success');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSavePatient = async (id: string, patch: Partial<IgdPatient>) => {
    setSubmitting(true);
    try {
      const res = await apiFetch<IgdBootstrapResponse & { message?: string }>(`/api/igd/patients/${encodeURIComponent(id)}`, {
        method: 'PUT',
        body: JSON.stringify(patch),
      });
      applyBundle(res);
      onToast(res.message || 'Data pasien diperbarui.', 'success');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeletePatient = async (id: string) => {
    setSubmitting(true);
    try {
      const res = await apiFetch<IgdBootstrapResponse & { message?: string }>(`/api/igd/patients/${encodeURIComponent(id)}`, {
        method: 'DELETE',
      });
      applyBundle(res);
      onToast(res.message || 'Data pasien dihapus.', 'success');
    } finally {
      setSubmitting(false);
    }
  };

  const handleQuickAdvance = async (p: IgdPatient) => {
    const meta = IGD_FLOW_STAGES.find((s) => s.key === p.flowStage);
    if (!meta?.nextStage) return;
    const nowIso = new Date().toISOString();
    const ts = { ...p.timestamps };
    if (meta.nextStage === 'TRIAGED' && !ts.triageAt) ts.triageAt = nowIso;
    if (meta.nextStage === 'DOCTOR_ASSESSMENT' && !ts.doctorSeenAt) ts.doctorSeenAt = nowIso;
    if (meta.nextStage === 'DIAGNOSTIC_AND_CONSULT' && !ts.diagnosticOrderAt) ts.diagnosticOrderAt = nowIso;
    if (meta.nextStage === 'DECISION_MADE' && !ts.decisionAt) ts.decisionAt = nowIso;
    if (meta.nextStage === 'BOARDING_ADMISSION' && !ts.decisionAt) ts.decisionAt = nowIso;
    if (meta.nextStage === 'COMPLETED' && !ts.departureAt) ts.departureAt = nowIso;
    try {
      await handleSavePatient(p.id, {
        flowStage: meta.nextStage,
        timestamps: ts,
        disposition:
          meta.nextStage === 'BOARDING_ADMISSION' && p.disposition === 'PENDING'
            ? 'RAWAT_INAP'
            : p.disposition,
      });
    } catch (error) {
      onToast(error instanceof Error ? error.message : 'Gagal memajukan tahap pasien.', 'error');
    }
  };

  const handleSaveBed = async (isEdit: boolean, origBedNumber: string, payload: IgdBed) => {
    const url = isEdit ? `/api/igd/beds/${encodeURIComponent(origBedNumber)}` : '/api/igd/beds';
    const res = await apiFetch<IgdBootstrapResponse & { message?: string }>(url, {
      method: isEdit ? 'PUT' : 'POST',
      body: JSON.stringify(payload),
    });
    applyBundle(res);
    onToast(res.message || 'Master bed tersimpan.', 'success');
  };

  const handleDeleteBed = async (bedNumber: string) => {
    const res = await apiFetch<IgdBootstrapResponse & { message?: string }>(`/api/igd/beds/${encodeURIComponent(bedNumber)}`, {
      method: 'DELETE',
    });
    applyBundle(res);
    onToast(res.message || 'Master bed dihapus.', 'success');
  };

  const handleSaveStaff = async (isEdit: boolean, staffId: string, payload: Partial<IgdStaff>) => {
    const url = isEdit ? `/api/igd/staff/${encodeURIComponent(staffId)}` : '/api/igd/staff';
    const res = await apiFetch<IgdBootstrapResponse & { message?: string }>(url, {
      method: isEdit ? 'PUT' : 'POST',
      body: JSON.stringify(payload),
    });
    applyBundle(res);
    onToast(res.message || 'Data tenaga medis tersimpan.', 'success');
  };

  const handleDeleteStaff = async (staffId: string) => {
    const res = await apiFetch<IgdBootstrapResponse & { message?: string }>(`/api/igd/staff/${encodeURIComponent(staffId)}`, {
      method: 'DELETE',
    });
    applyBundle(res);
    onToast(res.message || 'Data tenaga medis dihapus.', 'success');
  };

  const handleResetDemo = async () => {
    setSubmitting(true);
    try {
      const res = await apiFetch<IgdBootstrapResponse & { message?: string }>('/api/igd/reset', { method: 'POST' });
      applyBundle(res);
      setResetConfirmOpen(false);
      onToast(res.message || 'Data IGD & PONEK direset.', 'success');
    } catch (error) {
      onToast(error instanceof Error ? error.message : 'Gagal mereset data IGD & PONEK.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-xl font-extrabold tracking-tight text-slate-900 dark:text-white">
            IGD Umum Command Center
          </h2>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-emerald-200/70">
            Pemantauan alur pasien gawat darurat umum, boarding rawat inap, dan 4 pilar penunjang. Zona PONEK (1 bed: PNK-01) tersinkronisasi dua arah real-time dengan modul PONEK &amp; VK.
            {onOpenPonekModule && (
              <button
                type="button"
                onClick={() => onOpenPonekModule()}
                className="ml-2 cursor-pointer font-bold text-emerald-700 hover:underline dark:text-emerald-300"
              >
                Buka Modul PONEK &amp; VK →
              </button>
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onOpenTvDisplay}
            className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-700/30 bg-emerald-50 px-3.5 py-2 text-xs font-bold text-emerald-800 hover:bg-emerald-100 dark:border-emerald-700/50 dark:bg-emerald-950/60 dark:text-emerald-200 dark:hover:bg-emerald-900/60"
          >
            <Tv className="h-3.5 w-3.5" /> Layar TV
          </button>
          <button
            type="button"
            onClick={() => fetchData(false)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-emerald-800 dark:bg-[#0B1F16] dark:text-emerald-100 dark:hover:bg-emerald-900/40"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} /> Segarkan
          </button>
          {canManage && (
            <button
              type="button"
              onClick={() => setResetConfirmOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-emerald-800 dark:bg-[#0B1F16] dark:text-emerald-100 dark:hover:bg-emerald-900/40"
            >
              <RotateCcw className="h-3.5 w-3.5" /> Reset Demo
            </button>
          )}
          {canWrite && (
            <button
              type="button"
              onClick={() => setNewModalOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#15803D] px-4 py-2 text-xs font-bold text-white shadow-sm hover:bg-[#166534]"
            >
              <Plus className="h-4 w-4" /> Pasien Baru
            </button>
          )}
        </div>
      </div>

      {/* Error / Migration Notice */}
      {loadError && (
        <div className="flex items-start gap-2.5 rounded-2xl border border-amber-500/40 bg-amber-500/10 p-4 text-xs text-amber-900 dark:text-amber-200">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <div>
            <p className="font-bold">Data IGD &amp; PONEK belum dapat dimuat</p>
            <p className="mt-0.5 opacity-90">{loadError}</p>
          </div>
        </div>
      )}

      {/* 5 Global KPI Strip */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-emerald-900/60 dark:bg-[#0B1F16]">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-emerald-200/70">Pasien Aktif</p>
          <p className="mt-1 font-mono text-2xl font-extrabold tabular-nums text-slate-900 dark:text-white">{kpis.activeCount}</p>
          <p className="mt-0.5 text-[11px] text-slate-500 dark:text-emerald-200/60">
            BOR <span className="font-mono font-semibold">{kpis.borPercent}%</span> · {kpis.freeBeds} bed siap
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-emerald-900/60 dark:bg-[#0B1F16]">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-emerald-200/70">Triase Merah</p>
          <p className="mt-1 font-mono text-2xl font-extrabold tabular-nums text-rose-600 dark:text-rose-400">{kpis.redCount}</p>
          <p className="mt-0.5 text-[11px] text-slate-500 dark:text-emerald-200/60">
            Kuning: <span className="font-mono font-semibold">{kpis.yellowCount}</span>
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-emerald-900/60 dark:bg-[#0B1F16]">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-emerald-200/70">LOS &gt; 6 Jam</p>
          <p className="mt-1 font-mono text-2xl font-extrabold tabular-nums text-rose-600 dark:text-rose-400">{kpis.losOver6h}</p>
          <p className="mt-0.5 text-[11px] text-slate-500 dark:text-emerald-200/60">
            Waspada 4–6j: <span className="font-mono font-semibold">{kpis.los4to6h}</span>
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-emerald-900/60 dark:bg-[#0B1F16]">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-emerald-200/70">Antre Boarding</p>
          <p className="mt-1 font-mono text-2xl font-extrabold tabular-nums text-amber-600 dark:text-amber-400">{kpis.boardingCount}</p>
          <p className="mt-0.5 text-[11px] text-slate-500 dark:text-emerald-200/60">
            Rata-rata: <span className="font-mono font-semibold">{formatIgdDurationHM(kpis.avgBoardingMs)}</span>
          </p>
        </div>
        <div className="col-span-2 rounded-2xl border border-slate-200 bg-white p-4 lg:col-span-1 dark:border-emerald-900/60 dark:bg-[#0B1F16]">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-emerald-200/70">Respon Dokter</p>
          <p className="mt-1 font-mono text-2xl font-extrabold tabular-nums text-emerald-700 dark:text-emerald-400">
            {kpis.avgDoctorResponseMin.toFixed(1)}<span className="ml-1 text-xs font-semibold text-slate-500">mnt</span>
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500 dark:text-emerald-200/60">Target SPM &le; 5 mnt</p>
        </div>
      </div>

      {/* Sub-Tabs & Date Filter */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3 dark:border-emerald-900/60">
        {!isSubTabControlled ? (
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { id: 'board', label: 'Track Board', Icon: Activity },
                { id: 'beds', label: 'Peta Bed', Icon: BedDouble },
                { id: 'boarding', label: 'Boarding & Penunjang', Icon: Clock },
                { id: 'analytics', label: 'Analitik Mutu', Icon: BarChart3 },
                { id: 'laporan', label: 'Laporan PDF / PPTX', Icon: FileText },
                { id: 'masters', label: 'Master Bed & Nakes', Icon: Settings2 },
              ] as const
            ).map(({ id, label, Icon }) => {
              const active = tab === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setTab(id)}
                  className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold transition ${
                    active
                      ? 'bg-[#15803D] text-white shadow-xs'
                      : 'text-slate-600 hover:bg-slate-100 dark:text-emerald-200/80 dark:hover:bg-emerald-900/40'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" /> {label}
                </button>
              );
            })}
          </div>
        ) : (
          <div className="text-xs font-semibold text-[#55695E] dark:text-[#9BB2A5]">
            Filter Periode &amp; Data IGD
          </div>
        )}

        {/* Date Filter */}
        <div className="flex flex-wrap items-center gap-1.5 text-xs">
          <select
            value={datePreset}
            onChange={(e) => setDatePreset(e.target.value as DatePreset)}
            className="rounded-xl border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 dark:border-emerald-800 dark:bg-[#0B1F16] dark:text-emerald-100"
          >
            <option value="ALL">Semua Tanggal</option>
            <option value="TODAY">Hari Ini</option>
            <option value="7DAYS">7 Hari Terakhir</option>
            <option value="MONTH">Bulan Ini</option>
            <option value="CUSTOM">Rentang Kustom</option>
          </select>
          {datePreset === 'CUSTOM' && (
            <>
              <input
                type="date"
                value={customStart}
                onChange={(e) => setCustomStart(e.target.value)}
                className="rounded-xl border border-slate-300 bg-white px-2 py-1 text-xs dark:border-emerald-800 dark:bg-[#0B1F16] dark:text-white"
              />
              <span className="text-slate-400">–</span>
              <input
                type="date"
                value={customEnd}
                onChange={(e) => setCustomEnd(e.target.value)}
                className="rounded-xl border border-slate-300 bg-white px-2 py-1 text-xs dark:border-emerald-800 dark:bg-[#0B1F16] dark:text-white"
              />
            </>
          )}
        </div>
      </div>

      {/* Filters bar for board & boarding */}
      {(tab === 'board' || tab === 'boarding') && (
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative flex-1 min-w-[220px]">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-400" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari nama pasien, No. RM, bed, diagnosis, atau kode ICD-10..."
              className="w-full rounded-xl border border-slate-300 bg-white py-2 pl-9 pr-8 text-xs text-slate-800 focus:border-emerald-600 focus:outline-none dark:border-emerald-900 dark:bg-[#0B1F16] dark:text-white"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch('')}
                className="absolute right-2.5 top-2.5 text-slate-400 hover:text-slate-600"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
          <select
            value={zoneFilter}
            onChange={(e) => setZoneFilter(e.target.value as IgdZoneCode | 'ALL')}
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 dark:border-emerald-900 dark:bg-[#0B1F16] dark:text-emerald-100"
          >
            <option value="ALL">Semua Zona (6 Zona)</option>
            {IGD_ZONES.map((z) => (
              <option key={z.key} value={z.key}>{z.shortLabel}</option>
            ))}
          </select>
          {tab === 'board' && (
            <select
              value={alertFilter}
              onChange={(e) => setAlertFilter(e.target.value as IgdAlertFilter)}
              className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 dark:border-emerald-900 dark:bg-[#0B1F16] dark:text-emerald-100"
            >
              <option value="ALL">Semua Pasien Aktif</option>
              <option value="LOS_OVER_4H">LOS &ge; 4 Jam</option>
              <option value="LOS_OVER_6H">LOS &gt; 6 Jam (Melewati Target)</option>
              <option value="BOARDING">Antre Boarding Rawat Inap</option>
              <option value="PENDING_SUPPORT">Penunjang / Konsul Berjalan</option>
              <option value="COMPLETED_HISTORY">Riwayat Selesai / Keluar</option>
            </select>
          )}
        </div>
      )}

      {/* TAB 1: TRACK BOARD */}
      {isSubTabControlled && openTabs.length === 0 && (
        <EmptySubTabsState
          moduleName="IGD Umum"
          tabs={MODULE_SUB_TABS.igd}
          onOpen={(k) => setTab(k as IgdTab)}
        />
      )}

      {/* TAB 1: TRACK BOARD */}
      <SubTabKeepAlive tabKey="board" activeKey={tab} openKeys={openTabs}>
        <div className="space-y-3">
          {loading ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-xs text-slate-500 dark:border-emerald-900/60 dark:bg-[#0B1F16]">
              Memuat papan pantau IGD &amp; PONEK...
            </div>
          ) : filteredPatients.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center text-xs text-slate-500 dark:border-emerald-900 dark:bg-[#0B1F16] dark:text-emerald-200/70">
              Tidak ada pasien yang cocok dengan filter saat ini.
            </div>
          ) : (
            <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white dark:border-emerald-900/60 dark:bg-[#0B1F16]">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 text-[11px] uppercase tracking-wide text-slate-500 dark:bg-[#071A11] dark:text-emerald-200/70">
                    <tr>
                      <th className="px-4 py-3">Bed &amp; Triase</th>
                      <th className="px-4 py-3">Pasien &amp; Diagnosis</th>
                      <th className="px-4 py-3">Tahap Alur</th>
                      <th className="px-4 py-3">4 Pilar Penunjang</th>
                      <th className="px-4 py-3">LOS / Boarding</th>
                      <th className="px-4 py-3 text-right">Tindakan</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-emerald-900/40">
                    {filteredPatients.map((p) => {
                      const stageMeta = IGD_FLOW_STAGES.find((s) => s.key === p.flowStage);
                      const losMs = getIgdLosMs(p, nowMs);
                      const boardMs = getIgdBoardingMs(p, nowMs);
                      const over6 = losMs > 6 * 3600 * 1000;
                      const over4 = losMs >= 4 * 3600 * 1000;
                      const sup = p.supportServices;
                      return (
                        <tr
                          key={p.id}
                          onClick={() => setSelectedPatientId(p.id)}
                          className="cursor-pointer transition hover:bg-emerald-50/50 dark:hover:bg-emerald-900/20"
                        >
                          <td className="px-4 py-3 align-top whitespace-nowrap">
                            <div className="flex items-center gap-2">
                              <span className="font-mono text-sm font-extrabold text-slate-900 dark:text-white">{p.bedNumber}</span>
                              <span className={`inline-flex rounded-md border px-1.5 py-0.5 text-[10px] font-bold ${triageStyle(p.triage)}`}>
                                {p.triage}
                              </span>
                            </div>
                            <div className="mt-0.5 text-[11px] text-slate-500 dark:text-emerald-200/60">
                              {IGD_ZONE_MAP[p.zone]?.shortLabel}
                            </div>
                            {p.zone === 'PONEK' && (
                              <div className="mt-0.5 text-[10px] font-medium text-emerald-700 dark:text-emerald-300">
                                Tersinkron PONEK &amp; VK
                              </div>
                            )}
                          </td>
                          <td className="px-4 py-3 align-top min-w-[230px]">
                            <div className="font-bold text-slate-900 dark:text-white">
                              {p.name} <span className="font-normal text-slate-400">({p.age}th/{p.gender})</span>
                            </div>
                            <div className="mt-0.5 text-[11px] text-slate-600 dark:text-emerald-100/80">
                              {p.kodeIcd10 && (
                                <span className="mr-1.5 font-mono font-bold text-emerald-700 dark:text-emerald-400">{p.kodeIcd10}</span>
                              )}
                              {p.workingDiagnosis || p.chiefComplaint || '-'}
                            </div>
                            <div className="mt-1 text-[10px] text-slate-500 dark:text-emerald-200/60">
                              {p.mrNumber} · {p.doctorInCharge || '-'} · {p.nurseInCharge || '-'}
                            </div>
                          </td>
                          <td className="px-4 py-3 align-top whitespace-nowrap">
                            <div className="font-semibold text-slate-800 dark:text-emerald-100">
                              {stageMeta?.label || p.flowStage}
                            </div>
                            <div className="mt-0.5 text-[10px] text-slate-500 dark:text-emerald-200/60">
                              {formatIgdDispositionLabel(p.disposition)}
                              {p.targetWard ? ` → ${formatIgdWardLabel(p.targetWard)}` : ''}
                            </div>
                            {p.bottleneckReason && (
                              <div className="mt-1 max-w-[180px] truncate text-[10px] font-semibold text-amber-700 dark:text-amber-300">
                                {p.bottleneckReason}
                              </div>
                            )}
                          </td>
                          <td className="px-4 py-3 align-top">
                            <div className="grid grid-cols-2 gap-x-3 gap-y-1 text-[10px] whitespace-nowrap">
                              <span className="flex items-center gap-1">
                                <FlaskConical className="h-3 w-3 text-slate-400" /> Lab: <strong className={supportStatusShort(sup.lab.status).cls}>{supportStatusShort(sup.lab.status).text}</strong>
                              </span>
                              <span className="flex items-center gap-1">
                                <Scan className="h-3 w-3 text-slate-400" /> Rad: <strong className={supportStatusShort(sup.radiology.status).cls}>{supportStatusShort(sup.radiology.status).text}</strong>
                              </span>
                              <span className="flex items-center gap-1">
                                <Pill className="h-3 w-3 text-slate-400" /> Farm: <strong className={supportStatusShort(sup.pharmacy.status).cls}>{supportStatusShort(sup.pharmacy.status).text}</strong>
                              </span>
                              <span className="flex items-center gap-1">
                                <Stethoscope className="h-3 w-3 text-slate-400" /> DPJP: <strong className={supportStatusShort(sup.specialistConsult.status).cls}>{supportStatusShort(sup.specialistConsult.status).text}</strong>
                              </span>
                            </div>
                          </td>
                          <td className="px-4 py-3 align-top whitespace-nowrap">
                            <div className={`font-mono text-sm font-extrabold tabular-nums ${
                              over6 ? 'text-rose-600 dark:text-rose-400' : over4 ? 'text-amber-700 dark:text-amber-300' : 'text-emerald-700 dark:text-emerald-400'
                            }`}>
                              {formatIgdDurationHMS(losMs)}
                            </div>
                            <div className="mt-0.5 text-[10px] text-slate-500 dark:text-emerald-200/60">
                              Masuk {formatIgdTimeWIB(p.timestamps.arrivalAt)} WIB
                            </div>
                            {boardMs > 0 && (
                              <div className="mt-0.5 font-mono text-[10px] font-semibold text-amber-700 dark:text-amber-300">
                                Board: {formatIgdDurationHM(boardMs)}
                              </div>
                            )}
                          </td>
                          <td className="px-4 py-3 align-top text-right whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
                            <div className="flex flex-col items-end gap-1.5">
                              {canWrite && stageMeta?.nextAction ? (
                                <button
                                  type="button"
                                  disabled={submitting}
                                  onClick={() => handleQuickAdvance(p)}
                                  className="inline-flex items-center gap-1 rounded-lg bg-[#15803D] px-2.5 py-1.5 text-[11px] font-bold text-white hover:bg-[#166534] disabled:opacity-60"
                                >
                                  {stageMeta.nextAction} <ChevronRight className="h-3 w-3" />
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => setSelectedPatientId(p.id)}
                                  className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-50 dark:border-emerald-800 dark:text-emerald-100"
                                >
                                  Detail
                                </button>
                              )}
                              {p.zone === 'PONEK' && onOpenPonekModule && (
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    onOpenPonekModule(p.linkedPonekId);
                                  }}
                                  className="cursor-pointer text-[10px] font-bold text-emerald-700 hover:underline dark:text-emerald-300"
                                >
                                  Detail PONEK →
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      </SubTabKeepAlive>

      {/* TAB 2: BED MAP */}
      <SubTabKeepAlive tabKey="beds" activeKey={tab} openKeys={openTabs}>
        <div className="space-y-4">
          {IGD_ZONES.map((z) => {
            const zBeds = beds.filter((b) => b.zone === z.key);
            if (zBeds.length === 0) return null;
            const occCount = zBeds.filter((b) => occupiedBedSet.has(b.bedNumber.toUpperCase())).length;
            return (
              <div key={z.key} className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-emerald-900/60 dark:bg-[#0B1F16]">
                <div className="mb-3 flex items-center justify-between gap-2">
                  <div>
                    <h4 className="text-sm font-extrabold text-slate-900 dark:text-white">{z.title}</h4>
                    <p className="text-[11px] text-slate-500 dark:text-emerald-200/70">
                      {occCount} terisi / {zBeds.length} total bed
                    </p>
                  </div>
                  <span className="font-mono text-xs font-bold text-emerald-700 dark:text-emerald-400">
                    {zBeds.length - occCount} kosong
                  </span>
                </div>
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
                  {zBeds.map((b) => {
                    const pat = occupiedBedMap.get(b.bedNumber.toUpperCase());
                    return (
                      <div
                        key={b.bedNumber}
                        onClick={() => (pat ? setSelectedPatientId(pat.id) : canWrite ? setNewModalOpen(true) : undefined)}
                        className={`cursor-pointer rounded-xl border p-3 transition ${
                          pat
                            ? 'border-amber-500/35 bg-amber-500/5 hover:border-amber-500/60'
                            : 'border-slate-200 bg-slate-50/70 hover:border-emerald-500/50 dark:border-emerald-900/50 dark:bg-[#071A11]/60'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span className="font-mono text-xs font-extrabold text-slate-900 dark:text-white">{b.bedNumber}</span>
                          {pat ? (
                            <span className={`inline-flex rounded border px-1.5 py-0.5 text-[10px] font-bold ${triageStyle(pat.triage)}`}>
                              {pat.triage}
                            </span>
                          ) : (
                            <span className="text-[10px] font-bold text-emerald-700 dark:text-emerald-400">Siap</span>
                          )}
                        </div>
                        {pat ? (
                          <div className="mt-1.5">
                            <p className="truncate text-xs font-bold text-slate-900 dark:text-white">{pat.name}</p>
                            <p className="truncate text-[10px] text-slate-500 dark:text-emerald-200/70">
                              {pat.kodeIcd10 ? `${pat.kodeIcd10} · ` : ''}{pat.workingDiagnosis || pat.chiefComplaint}
                            </p>
                            <div className="mt-1 flex items-center justify-between gap-2">
                              <p className="font-mono text-[10px] font-bold tabular-nums text-amber-700 dark:text-amber-300">
                                LOS {formatIgdDurationHM(getIgdLosMs(pat, nowMs))}
                              </p>
                              {pat.zone === 'PONEK' && onOpenPonekModule && (
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    onOpenPonekModule(pat.linkedPonekId);
                                  }}
                                  className="cursor-pointer text-[10px] font-bold text-emerald-700 hover:underline dark:text-emerald-300"
                                >
                                  Detail →
                                </button>
                              )}
                            </div>
                            {pat.zone === 'PONEK' && (
                              <p className="mt-0.5 text-[10px] text-emerald-700 dark:text-emerald-300">
                                Tersinkron PONEK
                              </p>
                            )}
                          </div>
                        ) : (
                          <p className="mt-2 text-[11px] text-slate-400 dark:text-emerald-200/50">{b.capacityType}</p>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </SubTabKeepAlive>

      {/* TAB 3: BOARDING & SUPPORT */}
      <SubTabKeepAlive tabKey="boarding" activeKey={tab} openKeys={openTabs}>
        <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
          {boardingPatients.map((p) => {
            const sup = p.supportServices;
            const boardMs = getIgdBoardingMs(p, nowMs);
            return (
              <div
                key={p.id}
                onClick={() => setSelectedPatientId(p.id)}
                className="cursor-pointer rounded-2xl border border-slate-200 bg-white p-4 transition hover:border-emerald-500/50 dark:border-emerald-900/60 dark:bg-[#0B1F16]"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs font-extrabold text-slate-900 dark:text-white">{p.bedNumber}</span>
                      <span className={`inline-flex rounded border px-1.5 py-0.5 text-[10px] font-bold ${triageStyle(p.triage)}`}>{p.triage}</span>
                      <span className="text-[11px] text-slate-500 dark:text-emerald-200/60">{IGD_ZONE_MAP[p.zone]?.shortLabel}</span>
                    </div>
                    <h4 className="mt-1 text-sm font-extrabold text-slate-900 dark:text-white">{p.name}</h4>
                    <p className="text-[11px] text-slate-500 dark:text-emerald-200/70">
                      Tujuan: <strong className="text-slate-700 dark:text-emerald-100">{formatIgdWardLabel(p.targetWard)}</strong>
                      {p.bottleneckReason ? ` · ${p.bottleneckReason}` : ''}
                    </p>
                  </div>
                  <div className="text-right">
                    <span className="block text-[10px] text-slate-400">Boarding</span>
                    <span className="font-mono text-sm font-extrabold tabular-nums text-amber-700 dark:text-amber-300">
                      {boardMs > 0 ? formatIgdDurationHMS(boardMs) : '-'}
                    </span>
                  </div>
                </div>

                <div className="mt-3 grid grid-cols-2 gap-2 border-t border-slate-100 pt-3 text-[11px] dark:border-emerald-900/50">
                  <div>
                    <span className="text-slate-400">Lab:</span>{' '}
                    <strong className={supportStatusShort(sup.lab.status).cls}>{supportStatusShort(sup.lab.status).text}</strong>
                    {sup.lab.note && sup.lab.note !== '-' && <p className="truncate text-[10px] text-slate-500 dark:text-emerald-200/60">{sup.lab.note}</p>}
                  </div>
                  <div>
                    <span className="text-slate-400">Radiologi:</span>{' '}
                    <strong className={supportStatusShort(sup.radiology.status).cls}>{supportStatusShort(sup.radiology.status).text}</strong>
                    {sup.radiology.note && sup.radiology.note !== '-' && <p className="truncate text-[10px] text-slate-500 dark:text-emerald-200/60">{sup.radiology.note}</p>}
                  </div>
                  <div>
                    <span className="text-slate-400">Farmasi:</span>{' '}
                    <strong className={supportStatusShort(sup.pharmacy.status).cls}>{supportStatusShort(sup.pharmacy.status).text}</strong>
                    {sup.pharmacy.note && sup.pharmacy.note !== '-' && <p className="truncate text-[10px] text-slate-500 dark:text-emerald-200/60">{sup.pharmacy.note}</p>}
                  </div>
                  <div>
                    <span className="text-slate-400">DPJP:</span>{' '}
                    <strong className={supportStatusShort(sup.specialistConsult.status).cls}>{supportStatusShort(sup.specialistConsult.status).text}</strong>
                    <p className="truncate text-[10px] text-slate-500 dark:text-emerald-200/60">
                      {sup.specialistConsult.specialistName || sup.specialistConsult.note || '-'}
                    </p>
                  </div>
                </div>
              </div>
            );
          })}
          {boardingPatients.length === 0 && (
            <div className="col-span-full rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-xs text-slate-500 dark:border-emerald-900 dark:bg-[#0B1F16]">
              Tidak ada pasien boarding atau penunjang aktif saat ini.
            </div>
          )}
        </div>
      </SubTabKeepAlive>

      {/* TAB 4: ANALYTICS */}
      <SubTabKeepAlive tabKey="analytics" activeKey={tab} openKeys={openTabs}>
        <IgdAnalyticsPanel
          patients={dateScopedPatients}
          nowMs={nowMs}
          dateLabel={dateLabel}
          onSelectPatient={(p) => setSelectedPatientId(p.id)}
        />
      </SubTabKeepAlive>

      {/* TAB 4B: LAPORAN PDF / PPTX */}
      <SubTabKeepAlive tabKey="laporan" activeKey={tab} openKeys={openTabs}>
        <IgdReportPanel
          patients={dateScopedPatients}
          beds={beds}
          nowMs={nowMs}
          periodLabel={dateLabel}
          user={user}
          onToast={onToast}
        />
      </SubTabKeepAlive>

      {/* TAB 5: MASTERS */}
      <SubTabKeepAlive tabKey="masters" activeKey={tab} openKeys={openTabs}>
        <IgdMasterPanel
          beds={beds}
          staff={staff}
          officialDoctors={master.dokterList}
          occupiedBedSet={occupiedBedSet}
          canManage={canManage}
          onSaveBed={handleSaveBed}
          onDeleteBed={handleDeleteBed}
          onSaveStaff={handleSaveStaff}
          onDeleteStaff={handleDeleteStaff}
        />
      </SubTabKeepAlive>

      {/* Modals */}
      <IgdNewPatientModal
        open={newModalOpen}
        beds={beds}
        staff={staff}
        occupiedBedSet={occupiedBedSet}
        defaultZone={zoneFilter}
        submitting={submitting}
        onClose={() => setNewModalOpen(false)}
        onSubmit={handleCreatePatient}
      />

      <IgdPatientDrawer
        patient={selectedPatient}
        beds={beds}
        staff={staff}
        officialDoctors={master.dokterList}
        occupiedByOtherBedMap={occupiedByOtherBedMap}
        canWrite={canWrite}
        canDelete={canDelete}
        submitting={submitting}
        nowMs={nowMs}
        onClose={() => setSelectedPatientId(null)}
        onSave={handleSavePatient}
        onDelete={handleDeletePatient}
        onOpenPonekDetail={
          onOpenPonekModule
            ? (id) => {
                setSelectedPatientId(null);
                onOpenPonekModule(id);
              }
            : undefined
        }
      />

      {resetConfirmOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
          <div className="w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl dark:border-emerald-900/60 dark:bg-[#0B1F16]">
            <h4 className="text-sm font-extrabold text-slate-900 dark:text-white">Reset Data Simulasi IGD &amp; PONEK?</h4>
            <p className="mt-2 text-xs text-slate-600 dark:text-emerald-200/80">
              Mengembalikan 19 bed (termasuk 1 bed PONEK: PNK-01), 9 staf IGD/PONEK, dan skenario pasien ke data awal demo dengan rekonsiliasi otomatis ke modul PONEK &amp; VK. Tindakan ini akan dicatat pada log audit.
            </p>
            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setResetConfirmOpen(false)}
                className="rounded-xl border border-slate-300 px-3.5 py-2 text-xs font-semibold dark:border-emerald-800 dark:text-emerald-100"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={handleResetDemo}
                className="rounded-xl bg-amber-600 px-4 py-2 text-xs font-bold text-white hover:bg-amber-700 disabled:opacity-60"
              >
                {submitting ? 'Mereset...' : 'Ya, Reset Data'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
