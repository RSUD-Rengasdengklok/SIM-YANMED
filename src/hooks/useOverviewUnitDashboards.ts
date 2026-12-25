import { useCallback, useEffect, useMemo, useState } from 'react';
import { apiFetch } from '../lib/api';
import type {
  AnalyticsSummary,
  BdrsBootstrapBundle,
  IgdPublicTvPayload,
  IpiPublicTvPayload,
  RajalPublicTvPayload,
  RanapPublicTvSummary,
  RmBootstrapBundle,
  UnitCode,
} from '../shared/types';
import type { IbsPublicTvPayload } from '../shared/ibs';
import type { LabPublicTvPayload } from '../shared/lab';
import type { TvSlideTab } from '../components/UnifiedTvDisplay';

export type UnitModuleTab =
  | 'rajal'
  | 'igd'
  | 'ranap'
  | 'ipi'
  | 'bdrs'
  | 'radiologi'
  | 'ibs'
  | 'laboratorium'
  | 'rm';

export interface UnitKpiMetric {
  label: string;
  value: string;
  tone?: 'default' | 'emerald' | 'amber' | 'rose' | 'teal';
}

export interface UnitDashboardSummary {
  unitCode: UnitCode;
  tabKey: UnitModuleTab;
  title: string;
  shortLabel: string;
  subtitle: string;
  primaryLabel: string;
  primaryValue: string;
  primarySub: string;
  statusText: string;
  statusTone: 'emerald' | 'amber' | 'rose' | 'neutral';
  metrics: UnitKpiMetric[];
  liveVolume: number;
  liveSlaPct: number | null;
  tvTab?: TvSlideTab;
}

export interface UseOverviewUnitDashboardsParams {
  enabled: boolean;
  canAccessRajal: boolean;
  canAccessIgd: boolean;
  canAccessRanap: boolean;
  canAccessIpi: boolean;
  canAccessBdrs: boolean;
  canAccessRadiologi: boolean;
  canAccessIbs: boolean;
  canAccessLab: boolean;
  canAccessRm: boolean;
  analytics: AnalyticsSummary | null;
  refreshSignal: number;
}

interface LiveRawState {
  rajal: RajalPublicTvPayload | null;
  igd: IgdPublicTvPayload | null;
  ranap: RanapPublicTvSummary | null;
  ipi: IpiPublicTvPayload | null;
  bdrs: BdrsBootstrapBundle | null;
  ibs: IbsPublicTvPayload | null;
  lab: LabPublicTvPayload | null;
  rm: RmBootstrapBundle | null;
}

const EMPTY_RAW: LiveRawState = {
  rajal: null,
  igd: null,
  ranap: null,
  ipi: null,
  bdrs: null,
  ibs: null,
  lab: null,
  rm: null,
};

function pctOrTdd(num: number, den: number): number | null {
  if (!den || den <= 0) return null;
  return Math.round((num / den) * 1000) / 10;
}

function fmtPct(v: number | null): string {
  if (v === null || !Number.isFinite(v)) return 'TDD';
  return `${v.toFixed(1)}%`;
}

export function useOverviewUnitDashboards({
  enabled,
  canAccessRajal,
  canAccessIgd,
  canAccessRanap,
  canAccessIpi,
  canAccessBdrs,
  canAccessRadiologi,
  canAccessIbs,
  canAccessLab,
  canAccessRm,
  analytics,
  refreshSignal,
}: UseOverviewUnitDashboardsParams) {
  const [raw, setRaw] = useState<LiveRawState>(EMPTY_RAW);
  const [loading, setLoading] = useState(false);

  const loadAll = useCallback(async () => {
    if (!enabled) return;
    setLoading(true);
    const [rajal, igd, ranap, ipi, bdrs, ibs, lab, rm] = await Promise.allSettled([
      canAccessRajal ? apiFetch<RajalPublicTvPayload>('/api/public/rajal-tv') : Promise.resolve(null),
      canAccessIgd ? apiFetch<IgdPublicTvPayload>('/api/public/igd-tv') : Promise.resolve(null),
      canAccessRanap ? apiFetch<RanapPublicTvSummary>('/api/public/ranap-tv') : Promise.resolve(null),
      canAccessIpi ? apiFetch<IpiPublicTvPayload>('/api/public/ipi-tv') : Promise.resolve(null),
      canAccessBdrs ? apiFetch<BdrsBootstrapBundle>('/api/bdrs/bootstrap') : Promise.resolve(null),
      canAccessIbs ? apiFetch<IbsPublicTvPayload>('/api/public/ibs-tv') : Promise.resolve(null),
      canAccessLab ? apiFetch<LabPublicTvPayload>('/api/public/lab-tv') : Promise.resolve(null),
      canAccessRm ? apiFetch<RmBootstrapBundle>('/api/rm/bootstrap') : Promise.resolve(null),
    ]);

    setRaw({
      rajal: rajal.status === 'fulfilled' ? rajal.value : null,
      igd: igd.status === 'fulfilled' ? igd.value : null,
      ranap: ranap.status === 'fulfilled' ? ranap.value : null,
      ipi: ipi.status === 'fulfilled' ? ipi.value : null,
      bdrs: bdrs.status === 'fulfilled' ? bdrs.value : null,
      ibs: ibs.status === 'fulfilled' ? ibs.value : null,
      lab: lab.status === 'fulfilled' ? lab.value : null,
      rm: rm.status === 'fulfilled' ? rm.value : null,
    });
    setLoading(false);
  }, [
    enabled,
    canAccessRajal,
    canAccessIgd,
    canAccessRanap,
    canAccessIpi,
    canAccessBdrs,
    canAccessIbs,
    canAccessLab,
    canAccessRm,
  ]);

  useEffect(() => {
    loadAll();
  }, [loadAll, refreshSignal]);

  const summaries = useMemo<UnitDashboardSummary[]>(() => {
    const list: UnitDashboardSummary[] = [];

    if (canAccessRajal) {
      const d = raw.rajal;
      const wtrj = d?.patuhWtrjPercent ?? null;
      list.push({
        unitCode: 'RJ',
        tabKey: 'rajal',
        title: 'Rawat Jalan',
        shortLabel: 'Rawat Jalan',
        subtitle: d ? `${d.poliTutupCount}/${d.poliKlinisTotal} poli tutup sensus` : 'Poliklinik & Loket',
        primaryLabel: 'Kunjungan Hari Ini',
        primaryValue: d ? d.totalKunjunganHariIni.toLocaleString('id-ID') : '—',
        primarySub: d?.avgWtrjMenit != null ? `Rata WTRJ ${d.avgWtrjMenit} mnt` : 'WTRJ belum tercatat',
        statusText: wtrj === null ? 'TDD' : wtrj >= 80 ? 'Tercapai' : 'Evaluasi',
        statusTone: wtrj === null ? 'neutral' : wtrj >= 80 ? 'emerald' : 'amber',
        metrics: [
          { label: 'Patuh WTRJ', value: fmtPct(wtrj), tone: wtrj !== null && wtrj >= 80 ? 'emerald' : wtrj !== null ? 'amber' : 'default' },
          { label: 'Jam Buka Tepat', value: fmtPct(d?.jamBukaTepatPercent ?? null), tone: 'teal' },
          { label: 'Poli Aktif', value: d ? `${d.poliKlinisTotal}` : '—' },
        ],
        liveVolume: d?.totalKunjunganHariIni ?? 0,
        liveSlaPct: wtrj,
        tvTab: 'rajal',
      });
    }

    if (canAccessIgd) {
      const d = raw.igd;
      const active = d?.summary.activeCount ?? 0;
      const red = d?.summary.redCount ?? 0;
      const boarding = d?.summary.boardingCount ?? 0;
      const free = d?.summary.freeBeds ?? 0;
      const occPct = d ? pctOrTdd(active, d.totalBeds) : null;
      list.push({
        unitCode: 'IGD',
        tabKey: 'igd',
        title: 'IGD & PONEK',
        shortLabel: 'IGD',
        subtitle: d ? `${free} bed kosong dari ${d.totalBeds} bed` : 'Triase & Emergency',
        primaryLabel: 'Pasien Aktif',
        primaryValue: d ? String(active) : '—',
        primarySub: d ? `Merah ${red} · Kuning ${d.summary.yellowCount}` : 'Memuat status triase',
        statusText: red > 0 ? `${red} Kritis` : boarding > 0 ? `${boarding} Boarding` : d ? 'Stabil' : '—',
        statusTone: red > 0 ? 'rose' : boarding > 0 ? 'amber' : d ? 'emerald' : 'neutral',
        metrics: [
          { label: 'Triase Merah', value: d ? String(red) : '—', tone: red > 0 ? 'rose' : 'default' },
          { label: 'Boarding', value: d ? String(boarding) : '—', tone: boarding > 0 ? 'amber' : 'default' },
          { label: 'Bed Kosong', value: d ? String(free) : '—', tone: 'emerald' },
        ],
        liveVolume: active,
        liveSlaPct: occPct,
        tvTab: 'igd',
      });
    }

    if (canAccessRanap) {
      const d = raw.ranap;
      const bor = d ? Math.round(d.totals.borPercent * 10) / 10 : null;
      list.push({
        unitCode: 'RI',
        tabKey: 'ranap',
        title: 'Rawat Inap',
        shortLabel: 'Rawat Inap',
        subtitle: d ? `${d.zones.length} zona bangsal aktif` : 'Ketersediaan Bed & BOR',
        primaryLabel: 'BOR Rumah Sakit',
        primaryValue: bor !== null ? `${bor.toFixed(1)}%` : '—',
        primarySub: d ? `${d.totals.occupied} terisi / ${d.totals.total} bed` : 'Memuat kapasitas bed',
        statusText: bor === null ? '—' : bor >= 60 && bor <= 85 ? 'Ideal' : bor > 85 ? 'Padat' : 'Longgar',
        statusTone: bor === null ? 'neutral' : bor >= 60 && bor <= 85 ? 'emerald' : bor > 85 ? 'rose' : 'amber',
        metrics: [
          { label: 'Terisi', value: d ? String(d.totals.occupied) : '—' },
          { label: 'Siap Pakai', value: d ? String(d.totals.ready) : '—', tone: 'emerald' },
          { label: 'Pembersihan', value: d ? String(d.totals.cleaning) : '—', tone: 'amber' },
        ],
        liveVolume: d?.totals.occupied ?? 0,
        liveSlaPct: bor,
        tvTab: 'ranap',
      });
    }

    if (canAccessIpi) {
      const d = raw.ipi;
      const totalBed = d ? d.units.reduce((s, u) => s + u.total, 0) : 0;
      const occupied = d ? d.units.reduce((s, u) => s + u.occupied, 0) : 0;
      const ready = d ? d.units.reduce((s, u) => s + u.ready, 0) : 0;
      const bor = d ? pctOrTdd(occupied, totalBed) : null;
      list.push({
        unitCode: 'ICU',
        tabKey: 'ipi',
        title: 'Intensif & Perina',
        shortLabel: 'Intensif',
        subtitle: d ? `${d.units.length} unit (ICU/NICU/PICU/Perina)` : 'Perawatan Kritis',
        primaryLabel: 'Bed Terisi',
        primaryValue: d ? `${occupied}/${totalBed}` : '—',
        primarySub: bor !== null ? `Okupansi ${bor.toFixed(1)}%` : 'Memuat data IPI',
        statusText: bor === null ? '—' : bor >= 90 ? 'Penuh' : 'Tersedia',
        statusTone: bor === null ? 'neutral' : bor >= 90 ? 'rose' : 'emerald',
        metrics: [
          { label: 'BOR IPI', value: fmtPct(bor), tone: bor !== null && bor >= 90 ? 'rose' : 'emerald' },
          { label: 'Bed Ready', value: d ? String(ready) : '—', tone: 'teal' },
          { label: 'Unit Aktif', value: d ? String(d.units.length) : '—' },
        ],
        liveVolume: occupied,
        liveSlaPct: bor,
        tvTab: 'ipi',
      });
    }

    if (canAccessBdrs) {
      const d = raw.bdrs;
      const availableBags = d ? d.bags.filter((b) => b.statusKantong === 'Tersedia').length : 0;
      const openReqs = d ? d.requests.filter((r) => r.status !== 'Terpenuhi' && r.status !== 'Dibatalkan').length : 0;
      const doneReqs = d ? d.requests.filter((r) => r.status === 'Terpenuhi').length : 0;
      const totalReqs = d ? d.requests.filter((r) => r.status !== 'Dibatalkan').length : 0;
      const fulfillPct = d ? pctOrTdd(doneReqs, totalReqs) : null;
      list.push({
        unitCode: 'BDR',
        tabKey: 'bdrs',
        title: 'BDRS',
        shortLabel: 'BDRS',
        subtitle: 'Bank Darah Rumah Sakit',
        primaryLabel: 'Stok Tersedia',
        primaryValue: d ? String(availableBags) : '—',
        primarySub: d ? `${openReqs} permintaan aktif` : 'Memuat stok darah',
        statusText: !d ? '—' : availableBags < 5 ? 'Stok Rendah' : 'Aman',
        statusTone: !d ? 'neutral' : availableBags < 5 ? 'rose' : 'emerald',
        metrics: [
          { label: 'Order Aktif', value: d ? String(openReqs) : '—', tone: openReqs > 0 ? 'amber' : 'default' },
          { label: 'Terpenuhi', value: d ? String(doneReqs) : '—', tone: 'emerald' },
          { label: 'Rasio Layani', value: fmtPct(fulfillPct) },
        ],
        liveVolume: d ? availableBags + doneReqs : 0,
        liveSlaPct: fulfillPct,
      });
    }

    if (canAccessRadiologi) {
      const radStats = analytics?.byUnit.find((u) => u.unitCode === 'RAD');
      const total = radStats?.total ?? 0;
      const pending = radStats?.pending ?? 0;
      const sla = total > 0 ? Math.round((radStats?.capaianSla ?? 0) * 10) / 10 : null;
      list.push({
        unitCode: 'RAD',
        tabKey: 'radiologi',
        title: 'Radiologi',
        shortLabel: 'Radiologi',
        subtitle: '146 Pemeriksaan & Modalitas',
        primaryLabel: 'Pemeriksaan RAD',
        primaryValue: total.toLocaleString('id-ID'),
        primarySub: `${pending} antrean · ${radStats?.kritis ?? 0} kritis`,
        statusText: sla === null ? 'TDD' : sla >= 80 ? 'Tercapai' : 'Evaluasi',
        statusTone: sla === null ? 'neutral' : sla >= 80 ? 'emerald' : 'amber',
        metrics: [
          { label: 'Capaian SLA', value: fmtPct(sla), tone: sla !== null && sla >= 80 ? 'emerald' : sla !== null ? 'amber' : 'default' },
          { label: 'Antrean', value: String(pending), tone: pending > 0 ? 'amber' : 'default' },
          { label: 'Rata Durasi', value: total > 0 ? `${radStats?.avgMinutes ?? 0} m` : 'TDD' },
        ],
        liveVolume: total,
        liveSlaPct: sla,
      });
    }

    if (canAccessIbs) {
      const d = raw.ibs;
      const total = d?.counters.totalHariIni ?? 0;
      const active = d?.counters.berlangsung ?? 0;
      const readyRooms = d ? d.rooms.filter((r) => r.statusSaatIni === 'READY').length : 0;
      const done = d?.counters.selesai ?? 0;
      const pctDone = d ? pctOrTdd(done, total) : null;
      list.push({
        unitCode: 'IBS',
        tabKey: 'ibs',
        title: 'Kamar Operasi (IBS)',
        shortLabel: 'IBS / OK',
        subtitle: d ? `${readyRooms}/${d.rooms.length} Kamar OK siap` : 'Jadwal & Mutu Bedah',
        primaryLabel: 'Operasi Hari Ini',
        primaryValue: d ? String(total) : '—',
        primarySub: d ? `${active} berlangsung · ${d.counters.holding} holding` : 'Memuat status OK',
        statusText: active > 0 ? 'Berlangsung' : d ? 'Siap' : '—',
        statusTone: active > 0 ? 'amber' : d ? 'emerald' : 'neutral',
        metrics: [
          { label: 'Selesai', value: d ? String(done) : '—', tone: 'emerald' },
          { label: 'OK Ready', value: d ? `${readyRooms}/${d.rooms.length}` : '—', tone: 'teal' },
          { label: 'PACU', value: d ? String(d.counters.pacu) : '—' },
        ],
        liveVolume: total,
        liveSlaPct: pctDone,
        tvTab: 'ibs',
      });
    }

    if (canAccessLab) {
      const d = raw.lab;
      const total = d?.counters.totalHariIni ?? 0;
      const cito = d?.counters.citoAktif ?? 0;
      const tatPct = d?.counters.patuhTatPersen ?? null;
      list.push({
        unitCode: 'LAB',
        tabKey: 'laboratorium',
        title: 'Laboratorium',
        shortLabel: 'Lab',
        subtitle: 'Patologi Klinik · 85 Test & NUHA',
        primaryLabel: 'Sampel Hari Ini',
        primaryValue: d ? String(total) : '—',
        primarySub: d ? `${cito} CITO aktif · ${d.counters.selesai} selesai` : 'Memuat antrean lab',
        statusText: tatPct === null ? 'TDD' : tatPct >= 80 ? 'Tercapai' : 'Evaluasi',
        statusTone: tatPct === null ? 'neutral' : tatPct >= 80 ? 'emerald' : 'amber',
        metrics: [
          { label: 'Patuh TAT', value: fmtPct(tatPct), tone: tatPct !== null && tatPct >= 80 ? 'emerald' : tatPct !== null ? 'amber' : 'default' },
          { label: 'Diproses', value: d ? String(d.counters.diproses + d.counters.validasi) : '—', tone: 'teal' },
          { label: 'CITO Aktif', value: d ? String(cito) : '—', tone: cito > 0 ? 'rose' : 'default' },
        ],
        liveVolume: total,
        liveSlaPct: tatPct,
        tvTab: 'lab',
      });
    }

    if (canAccessRm) {
      const d = raw.rm;
      const total = d ? d.inap.length + d.jalan.length : 0;
      const coded = d
        ? d.inap.filter((x) => x.statusKoding === 'Sudah').length +
          d.jalan.filter((x) => x.statusKoding === 'Sudah').length
        : 0;
      const codingPct = d ? pctOrTdd(coded, total) : null;
      const pendingCount = d?.pending.length ?? 0;
      list.push({
        unitCode: 'RM',
        tabKey: 'rm',
        title: 'Rekam Medis',
        shortLabel: 'Rekam Medis',
        subtitle: 'Coding Casemix & Pending Klaim',
        primaryLabel: 'Berkas Tercatat',
        primaryValue: d ? total.toLocaleString('id-ID') : '—',
        primarySub: d ? `${coded} sudah koding · ${pendingCount} pending` : 'Memuat data casemix',
        statusText: codingPct === null ? 'TDD' : codingPct >= 90 ? 'Optimal' : 'Proses',
        statusTone: codingPct === null ? 'neutral' : codingPct >= 90 ? 'emerald' : 'amber',
        metrics: [
          { label: 'Koding Selesai', value: fmtPct(codingPct), tone: codingPct !== null && codingPct >= 90 ? 'emerald' : 'amber' },
          { label: 'Pending Klaim', value: d ? String(pendingCount) : '—', tone: pendingCount > 0 ? 'rose' : 'default' },
          { label: 'Inap / Jalan', value: d ? `${d.inap.length}/${d.jalan.length}` : '—' },
        ],
        liveVolume: total,
        liveSlaPct: codingPct,
      });
    }

    return list;
  }, [
    raw,
    analytics?.byUnit,
    canAccessRajal,
    canAccessIgd,
    canAccessRanap,
    canAccessIpi,
    canAccessBdrs,
    canAccessRadiologi,
    canAccessIbs,
    canAccessLab,
    canAccessRm,
  ]);

  const byUnitCode = useMemo(() => {
    const map = new Map<UnitCode, UnitDashboardSummary>();
    for (const s of summaries) map.set(s.unitCode, s);
    return map;
  }, [summaries]);

  const totals = useMemo(() => {
    const liveVolume = summaries.reduce((s, item) => s + item.liveVolume, 0);
    const withSla = summaries.filter((item) => item.liveSlaPct !== null);
    const avgSlaPct =
      withSla.length > 0
        ? Math.round((withSla.reduce((s, item) => s + (item.liveSlaPct || 0), 0) / withSla.length) * 10) / 10
        : null;
    return { liveVolume, avgSlaPct };
  }, [summaries]);

  return { summaries, byUnitCode, totals, loading, refresh: loadAll };
}
