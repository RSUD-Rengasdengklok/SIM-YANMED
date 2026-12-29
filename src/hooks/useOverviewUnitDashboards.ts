import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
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
import type { PonekPublicTvPayload } from '../shared/ponek';
import type { TvSlideTab } from '../components/UnifiedTvDisplay';

export type UnitModuleTab =
  | 'rajal'
  | 'igd'
  | 'ponek'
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

export interface OverviewUnitTicks {
  rajal: number;
  igd: number;
  ponek: number;
  ranap: number;
  ipi: number;
  bdrs: number;
  ibs: number;
  lab: number;
  rm: number;
}

export interface UseOverviewUnitDashboardsParams {
  enabled: boolean;
  canAccessRajal: boolean;
  canAccessIgd: boolean;
  canAccessPonek: boolean;
  canAccessRanap: boolean;
  canAccessIpi: boolean;
  canAccessBdrs: boolean;
  canAccessRadiologi: boolean;
  canAccessIbs: boolean;
  canAccessLab: boolean;
  canAccessRm: boolean;
  analytics: AnalyticsSummary | null;
  unitTicks: OverviewUnitTicks;
}

type BdrsApiResponse =
  | BdrsBootstrapBundle
  | { bdrs?: BdrsBootstrapBundle; lowStockAlerts?: unknown[] };

interface LiveRawState {
  rajal: RajalPublicTvPayload | null;
  igd: IgdPublicTvPayload | null;
  ponek: PonekPublicTvPayload | null;
  ranap: RanapPublicTvSummary | null;
  ipi: IpiPublicTvPayload | null;
  bdrs: BdrsApiResponse | null;
  ibs: IbsPublicTvPayload | null;
  lab: LabPublicTvPayload | null;
  rm: RmBootstrapBundle | null;
}

const EMPTY_RAW: LiveRawState = {
  rajal: null,
  igd: null,
  ponek: null,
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

function fmtPct(v: number | null | undefined): string {
  if (v === null || v === undefined || !Number.isFinite(v)) return 'TDD';
  return `${v.toFixed(1)}%`;
}

function unwrapBdrsBundle(resp: BdrsApiResponse | null): BdrsBootstrapBundle | null {
  if (!resp || typeof resp !== 'object') return null;
  if ('bdrs' in resp && resp.bdrs && typeof resp.bdrs === 'object') {
    return resp.bdrs;
  }
  return resp as BdrsBootstrapBundle;
}

export function useOverviewUnitDashboards({
  enabled,
  canAccessRajal,
  canAccessIgd,
  canAccessPonek,
  canAccessRanap,
  canAccessIpi,
  canAccessBdrs,
  canAccessRadiologi,
  canAccessIbs,
  canAccessLab,
  canAccessRm,
  analytics,
  unitTicks,
}: UseOverviewUnitDashboardsParams) {
  const [raw, setRaw] = useState<LiveRawState>(EMPTY_RAW);
  const [loading, setLoading] = useState(false);
  const prevTicksRef = useRef<OverviewUnitTicks | null>(null);
  const wasEnabledRef = useRef(false);
  const pendingUnitsRef = useRef<Set<keyof OverviewUnitTicks>>(new Set());
  const debounceTimerRef = useRef<number | null>(null);
  const requestSeqRef = useRef<Partial<Record<keyof OverviewUnitTicks, number>>>({});

  const accessMap = useMemo(
    () => ({
      rajal: canAccessRajal,
      igd: canAccessIgd,
      ponek: canAccessPonek,
      ranap: canAccessRanap,
      ipi: canAccessIpi,
      bdrs: canAccessBdrs,
      ibs: canAccessIbs,
      lab: canAccessLab,
      rm: canAccessRm,
    }),
    [
      canAccessRajal,
      canAccessIgd,
      canAccessPonek,
      canAccessRanap,
      canAccessIpi,
      canAccessBdrs,
      canAccessIbs,
      canAccessLab,
      canAccessRm,
    ]
  );

  const fetchUnit = useCallback(async (key: keyof OverviewUnitTicks) => {
    const seq = (requestSeqRef.current[key] ?? 0) + 1;
    requestSeqRef.current[key] = seq;
    try {
      let data: unknown = null;
      switch (key) {
        case 'rajal':
          data = await apiFetch<RajalPublicTvPayload>('/api/public/rajal-tv');
          break;
        case 'igd':
          data = await apiFetch<IgdPublicTvPayload>('/api/public/igd-tv');
          break;
        case 'ponek':
          data = await apiFetch<PonekPublicTvPayload>('/api/public/ponek-tv');
          break;
        case 'ranap':
          data = await apiFetch<RanapPublicTvSummary>('/api/public/ranap-tv');
          break;
        case 'ipi':
          data = await apiFetch<IpiPublicTvPayload>('/api/public/ipi-tv');
          break;
        case 'bdrs':
          data = await apiFetch<BdrsApiResponse>('/api/bdrs/bootstrap');
          break;
        case 'ibs':
          data = await apiFetch<IbsPublicTvPayload>('/api/public/ibs-tv');
          break;
        case 'lab':
          data = await apiFetch<LabPublicTvPayload>('/api/public/lab-tv');
          break;
        case 'rm':
          data = await apiFetch<RmBootstrapBundle>('/api/rm/bootstrap');
          break;
      }
      if (requestSeqRef.current[key] !== seq) return;
      setRaw((prev) => ({ ...prev, [key]: data }));
    } catch {
      // Keep prior view state untouched on transient error
    }
  }, []);

  const loadUnits = useCallback(
    async (keys: Array<keyof OverviewUnitTicks>, showLoading = false) => {
      if (!enabled) return;
      const allowed = keys.filter((k) => accessMap[k]);
      if (allowed.length === 0) return;
      if (showLoading) setLoading(true);
      try {
        await Promise.allSettled(allowed.map((k) => fetchUnit(k)));
      } finally {
        if (showLoading) setLoading(false);
      }
    },
    [enabled, accessMap, fetchUnit]
  );

  const loadAll = useCallback(async () => {
    await loadUnits(
      ['rajal', 'igd', 'ponek', 'ranap', 'ipi', 'bdrs', 'ibs', 'lab', 'rm'],
      true
    );
  }, [loadUnits]);

  // Always fetch fresh data whenever the Overview tab becomes active.
  useEffect(() => {
    if (!enabled) {
      wasEnabledRef.current = false;
      if (debounceTimerRef.current !== null) {
        window.clearTimeout(debounceTimerRef.current);
        debounceTimerRef.current = null;
      }
      pendingUnitsRef.current.clear();
      return;
    }

    const prevTicks = prevTicksRef.current;
    if (!wasEnabledRef.current || !prevTicks) {
      wasEnabledRef.current = true;
      prevTicksRef.current = { ...unitTicks };
      void loadAll();
      return;
    }

    const changedKeys: Array<keyof OverviewUnitTicks> = [];
    (Object.keys(unitTicks) as Array<keyof OverviewUnitTicks>).forEach((key) => {
      if (unitTicks[key] !== prevTicks[key] && accessMap[key]) {
        changedKeys.push(key);
      }
    });
    prevTicksRef.current = { ...unitTicks };
    if (changedKeys.length === 0) return;

    // Debounce bursty WebSocket updates and refresh only the affected unit(s).
    for (const k of changedKeys) pendingUnitsRef.current.add(k);
    if (debounceTimerRef.current !== null) {
      window.clearTimeout(debounceTimerRef.current);
    }
    debounceTimerRef.current = window.setTimeout(() => {
      debounceTimerRef.current = null;
      const batch = Array.from(pendingUnitsRef.current);
      pendingUnitsRef.current.clear();
      if (batch.length > 0) {
        void loadUnits(batch, false);
      }
    }, 250);
  }, [enabled, unitTicks, accessMap, loadAll, loadUnits]);

  useEffect(() => {
    return () => {
      if (debounceTimerRef.current !== null) {
        window.clearTimeout(debounceTimerRef.current);
      }
    };
  }, []);

  const summaries = useMemo<UnitDashboardSummary[]>(() => {
    const list: UnitDashboardSummary[] = [];

    if (canAccessRajal) {
      const d = raw.rajal;
      const wtrj = typeof d?.patuhWtrjPercent === 'number' ? d.patuhWtrjPercent : null;
      const totalKunj = Number(d?.totalKunjunganHariIni ?? 0);
      list.push({
        unitCode: 'RJ',
        tabKey: 'rajal',
        title: 'Rawat Jalan',
        shortLabel: 'Rawat Jalan',
        subtitle: d
          ? `${d.poliTutupCount ?? 0}/${d.poliKlinisTotal ?? 0} poli tutup sensus`
          : 'Poliklinik & Loket',
        primaryLabel: 'Kunjungan Hari Ini',
        primaryValue: d ? totalKunj.toLocaleString('id-ID') : '—',
        primarySub: d?.avgWtrjMenit != null ? `Rata WTRJ ${d.avgWtrjMenit} mnt` : 'WTRJ belum tercatat',
        statusText: wtrj === null ? 'TDD' : wtrj >= 80 ? 'Tercapai' : 'Evaluasi',
        statusTone: wtrj === null ? 'neutral' : wtrj >= 80 ? 'emerald' : 'amber',
        metrics: [
          {
            label: 'Patuh WTRJ',
            value: fmtPct(wtrj),
            tone: wtrj !== null && wtrj >= 80 ? 'emerald' : wtrj !== null ? 'amber' : 'default',
          },
          { label: 'Jam Buka Tepat', value: fmtPct(d?.jamBukaTepatPercent ?? null), tone: 'teal' },
          { label: 'Poli Aktif', value: d ? `${d.poliKlinisTotal ?? 0}` : '—' },
        ],
        liveVolume: totalKunj,
        liveSlaPct: wtrj,
        tvTab: 'rajal',
      });
    }

    if (canAccessIgd) {
      const d = raw.igd;
      const s = d?.summary;
      const hasData = Boolean(d && s);
      const active = Number(s?.activeCount ?? 0);
      const red = Number(s?.redCount ?? 0);
      const boarding = Number(s?.boardingCount ?? 0);
      const free = Number(s?.freeBeds ?? 0);
      const yellow = Number(s?.yellowCount ?? 0);
      const totalBeds = Number(d?.totalBeds ?? 0);
      const occPct = hasData ? pctOrTdd(active, totalBeds) : null;
      list.push({
        unitCode: 'IGD',
        tabKey: 'igd',
        title: 'IGD Umum',
        shortLabel: 'IGD',
        subtitle: hasData ? `${free} bed kosong dari ${totalBeds} bed` : 'Triase & Emergency',
        primaryLabel: 'Pasien Aktif',
        primaryValue: hasData ? String(active) : '—',
        primarySub: hasData ? `Merah ${red} · Kuning ${yellow}` : 'Memuat status triase',
        statusText: red > 0 ? `${red} Kritis` : boarding > 0 ? `${boarding} Boarding` : hasData ? 'Stabil' : '—',
        statusTone: red > 0 ? 'rose' : boarding > 0 ? 'amber' : hasData ? 'emerald' : 'neutral',
        metrics: [
          { label: 'Triase Merah', value: hasData ? String(red) : '—', tone: red > 0 ? 'rose' : 'default' },
          { label: 'Boarding', value: hasData ? String(boarding) : '—', tone: boarding > 0 ? 'amber' : 'default' },
          { label: 'Bed Kosong', value: hasData ? String(free) : '—', tone: 'emerald' },
        ],
        liveVolume: active,
        liveSlaPct: occPct,
        tvTab: 'igd',
      });
    }

    if (canAccessRanap) {
      const d = raw.ranap;
      const t = d?.totals;
      const zones = Array.isArray(d?.zones) ? d.zones : [];
      const hasData = Boolean(d && t);
      const bor =
        hasData && Number.isFinite(t?.borPercent)
          ? Math.round(Number(t?.borPercent) * 10) / 10
          : null;
      list.push({
        unitCode: 'RI',
        tabKey: 'ranap',
        title: 'Rawat Inap',
        shortLabel: 'Rawat Inap',
        subtitle: hasData ? `${zones.length} zona bangsal aktif` : 'Ketersediaan Bed & BOR',
        primaryLabel: 'BOR Rumah Sakit',
        primaryValue: bor !== null ? `${bor.toFixed(1)}%` : '—',
        primarySub: hasData
          ? `${t?.occupied ?? 0} terisi / ${t?.total ?? 0} bed`
          : 'Memuat kapasitas bed',
        statusText: bor === null ? '—' : bor >= 60 && bor <= 85 ? 'Ideal' : bor > 85 ? 'Padat' : 'Longgar',
        statusTone: bor === null ? 'neutral' : bor >= 60 && bor <= 85 ? 'emerald' : bor > 85 ? 'rose' : 'amber',
        metrics: [
          { label: 'Terisi', value: hasData ? String(t?.occupied ?? 0) : '—' },
          { label: 'Siap Pakai', value: hasData ? String(t?.ready ?? 0) : '—', tone: 'emerald' },
          { label: 'Pembersihan', value: hasData ? String(t?.cleaning ?? 0) : '—', tone: 'amber' },
        ],
        liveVolume: Number(t?.occupied ?? 0),
        liveSlaPct: bor,
        tvTab: 'ranap',
      });
    }

    if (canAccessIpi) {
      const d = raw.ipi;
      const units = Array.isArray(d?.units) ? d.units : [];
      const hasData = Boolean(d && Array.isArray(d.units));
      const totalBed = units.reduce((s, u) => s + Number(u?.total ?? 0), 0);
      const occupied = units.reduce((s, u) => s + Number(u?.occupied ?? 0), 0);
      const ready = units.reduce((s, u) => s + Number(u?.ready ?? 0), 0);
      const bor = hasData ? pctOrTdd(occupied, totalBed) : null;
      list.push({
        unitCode: 'ICU',
        tabKey: 'ipi',
        title: 'Intensif & Perina',
        shortLabel: 'Intensif',
        subtitle: hasData ? `${units.length} unit (ICU/NICU/PICU/Perina)` : 'Perawatan Kritis',
        primaryLabel: 'Bed Terisi',
        primaryValue: hasData ? `${occupied}/${totalBed}` : '—',
        primarySub: bor !== null ? `Okupansi ${bor.toFixed(1)}%` : 'Memuat data IPI',
        statusText: bor === null ? '—' : bor >= 90 ? 'Penuh' : 'Tersedia',
        statusTone: bor === null ? 'neutral' : bor >= 90 ? 'rose' : 'emerald',
        metrics: [
          { label: 'BOR IPI', value: fmtPct(bor), tone: bor !== null && bor >= 90 ? 'rose' : 'emerald' },
          { label: 'Bed Ready', value: hasData ? String(ready) : '—', tone: 'teal' },
          { label: 'Unit Aktif', value: hasData ? String(units.length) : '—' },
        ],
        liveVolume: occupied,
        liveSlaPct: bor,
        tvTab: 'ipi',
      });
    }

    if (canAccessBdrs) {
      const bundle = unwrapBdrsBundle(raw.bdrs);
      const hasData = Boolean(bundle && Array.isArray(bundle.bags) && Array.isArray(bundle.requests));
      const bags = Array.isArray(bundle?.bags) ? bundle.bags : [];
      const requests = Array.isArray(bundle?.requests) ? bundle.requests : [];
      const availableBags = bags.filter((b) => b.statusKantong === 'Tersedia').length;
      const openReqs = requests.filter((r) => r.status !== 'Terpenuhi' && r.status !== 'Dibatalkan').length;
      const doneReqs = requests.filter((r) => r.status === 'Terpenuhi').length;
      const totalReqs = requests.filter((r) => r.status !== 'Dibatalkan').length;
      const fulfillPct = hasData ? pctOrTdd(doneReqs, totalReqs) : null;
      list.push({
        unitCode: 'BDR',
        tabKey: 'bdrs',
        title: 'BDRS',
        shortLabel: 'BDRS',
        subtitle: 'Bank Darah Rumah Sakit',
        primaryLabel: 'Stok Tersedia',
        primaryValue: hasData ? String(availableBags) : '—',
        primarySub: hasData ? `${openReqs} permintaan aktif` : 'Memuat stok darah',
        statusText: !hasData ? '—' : availableBags < 5 ? 'Stok Rendah' : 'Aman',
        statusTone: !hasData ? 'neutral' : availableBags < 5 ? 'rose' : 'emerald',
        metrics: [
          { label: 'Order Aktif', value: hasData ? String(openReqs) : '—', tone: openReqs > 0 ? 'amber' : 'default' },
          { label: 'Terpenuhi', value: hasData ? String(doneReqs) : '—', tone: 'emerald' },
          { label: 'Rasio Layani', value: fmtPct(fulfillPct) },
        ],
        liveVolume: hasData ? availableBags + doneReqs : 0,
        liveSlaPct: fulfillPct,
      });
    }

    if (canAccessRadiologi) {
      const byUnit = Array.isArray(analytics?.byUnit) ? analytics.byUnit : [];
      const radStats = byUnit.find((u) => u.unitCode === 'RAD');
      const total = Number(radStats?.total ?? 0);
      const pending = Number(radStats?.pending ?? 0);
      const sla = total > 0 ? Math.round(Number(radStats?.capaianSla ?? 0) * 10) / 10 : null;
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
          {
            label: 'Capaian SLA',
            value: fmtPct(sla),
            tone: sla !== null && sla >= 80 ? 'emerald' : sla !== null ? 'amber' : 'default',
          },
          { label: 'Antrean', value: String(pending), tone: pending > 0 ? 'amber' : 'default' },
          { label: 'Rata Durasi', value: total > 0 ? `${radStats?.avgMinutes ?? 0} m` : 'TDD' },
        ],
        liveVolume: total,
        liveSlaPct: sla,
      });
    }

    if (canAccessIbs) {
      const d = raw.ibs;
      const c = d?.counters;
      const rooms = Array.isArray(d?.rooms) ? d.rooms : [];
      const hasData = Boolean(d && c);
      const total = Number(c?.totalHariIni ?? 0);
      const active = Number(c?.berlangsung ?? 0);
      const readyRooms = rooms.filter((r) => r.statusSaatIni === 'READY').length;
      const done = Number(c?.selesai ?? 0);
      const pctDone = hasData ? pctOrTdd(done, total) : null;
      list.push({
        unitCode: 'IBS',
        tabKey: 'ibs',
        title: 'Kamar Operasi (IBS)',
        shortLabel: 'IBS / OK',
        subtitle: hasData ? `${readyRooms}/${rooms.length} Kamar OK siap` : 'Jadwal & Mutu Bedah',
        primaryLabel: 'Operasi Hari Ini',
        primaryValue: hasData ? String(total) : '—',
        primarySub: hasData ? `${active} berlangsung · ${c?.holding ?? 0} holding` : 'Memuat status OK',
        statusText: active > 0 ? 'Berlangsung' : hasData ? 'Siap' : '—',
        statusTone: active > 0 ? 'amber' : hasData ? 'emerald' : 'neutral',
        metrics: [
          { label: 'Selesai', value: hasData ? String(done) : '—', tone: 'emerald' },
          { label: 'OK Ready', value: hasData ? `${readyRooms}/${rooms.length}` : '—', tone: 'teal' },
          { label: 'PACU', value: hasData ? String(c?.pacu ?? 0) : '—' },
        ],
        liveVolume: total,
        liveSlaPct: pctDone,
        tvTab: 'ibs',
      });
    }

    if (canAccessLab) {
      const d = raw.lab;
      const c = d?.counters;
      const hasData = Boolean(d && c);
      const total = Number(c?.totalHariIni ?? 0);
      const cito = Number(c?.citoAktif ?? 0);
      const tatPct = typeof c?.patuhTatPersen === 'number' ? c.patuhTatPersen : null;
      list.push({
        unitCode: 'LAB',
        tabKey: 'laboratorium',
        title: 'Laboratorium',
        shortLabel: 'Lab',
        subtitle: 'Patologi Klinik · 85 Test & NUHA',
        primaryLabel: 'Sampel Hari Ini',
        primaryValue: hasData ? String(total) : '—',
        primarySub: hasData ? `${cito} CITO aktif · ${c?.selesai ?? 0} selesai` : 'Memuat antrean lab',
        statusText: tatPct === null ? 'TDD' : tatPct >= 80 ? 'Tercapai' : 'Evaluasi',
        statusTone: tatPct === null ? 'neutral' : tatPct >= 80 ? 'emerald' : 'amber',
        metrics: [
          {
            label: 'Patuh TAT',
            value: fmtPct(tatPct),
            tone: tatPct !== null && tatPct >= 80 ? 'emerald' : tatPct !== null ? 'amber' : 'default',
          },
          {
            label: 'Diproses',
            value: hasData ? String(Number(c?.diproses ?? 0) + Number(c?.validasi ?? 0)) : '—',
            tone: 'teal',
          },
          { label: 'CITO Aktif', value: hasData ? String(cito) : '—', tone: cito > 0 ? 'rose' : 'default' },
        ],
        liveVolume: total,
        liveSlaPct: tatPct,
        tvTab: 'lab',
      });
    }

    if (canAccessRm) {
      const d = raw.rm;
      const inap = Array.isArray(d?.inap) ? d.inap : [];
      const jalan = Array.isArray(d?.jalan) ? d.jalan : [];
      const pending = Array.isArray(d?.pending) ? d.pending : [];
      const hasData = Boolean(d && Array.isArray(d.inap) && Array.isArray(d.jalan));
      const total = inap.length + jalan.length;
      const coded =
        inap.filter((x) => x.statusKoding === 'Sudah').length +
        jalan.filter((x) => x.statusKoding === 'Sudah').length;
      const codingPct = hasData ? pctOrTdd(coded, total) : null;
      const pendingCount = pending.length;
      list.push({
        unitCode: 'RM',
        tabKey: 'rm',
        title: 'Rekam Medis',
        shortLabel: 'Rekam Medis',
        subtitle: 'Coding Casemix & Pending Klaim',
        primaryLabel: 'Berkas Tercatat',
        primaryValue: hasData ? total.toLocaleString('id-ID') : '—',
        primarySub: hasData ? `${coded} sudah koding · ${pendingCount} pending` : 'Memuat data casemix',
        statusText: codingPct === null ? 'TDD' : codingPct >= 90 ? 'Optimal' : 'Proses',
        statusTone: codingPct === null ? 'neutral' : codingPct >= 90 ? 'emerald' : 'amber',
        metrics: [
          {
            label: 'Koding Selesai',
            value: fmtPct(codingPct),
            tone: codingPct !== null && codingPct >= 90 ? 'emerald' : 'amber',
          },
          {
            label: 'Pending Klaim',
            value: hasData ? String(pendingCount) : '—',
            tone: pendingCount > 0 ? 'rose' : 'default',
          },
          { label: 'Inap / Jalan', value: hasData ? `${inap.length}/${jalan.length}` : '—' },
        ],
        liveVolume: total,
        liveSlaPct: codingPct,
      });
    }

    if (canAccessPonek) {
      const d = raw.ponek;
      const hasData = Boolean(d);
      const readyTotal = hasData ? d!.ponek.ready + d!.vk.ready : 0;
      const ponekTotal = hasData ? d!.ponek.totalBeds : 1;
      const vkTotal = hasData ? d!.vk.totalBeds : 4;
      const bedTotal = ponekTotal + vkTotal;
      const activeTotal = hasData ? d!.ponek.occupied + d!.vk.occupied : 0;
      const merah = hasData ? d!.ponek.merah : 0;
      const lahir = hasData ? d!.vk.lahirHidupToday : 0;
      const scToday = hasData ? d!.vk.scToday + d!.ponek.scCitoToday : 0;
      const occPct = hasData ? pctOrTdd(activeTotal, bedTotal) : null;
      list.push({
        unitCode: 'VK',
        tabKey: 'ponek',
        title: 'PONEK & VK',
        shortLabel: 'PONEK',
        subtitle: hasData ? `${readyTotal} bed siap dari ${bedTotal} bed` : 'IGD Kebidanan & Bersalin',
        primaryLabel: 'Pasien Aktif',
        primaryValue: hasData ? String(activeTotal) : '—',
        primarySub: hasData ? `PONEK ${d!.ponek.occupied}/${ponekTotal} · VK ${d!.vk.occupied}/${vkTotal}` : 'Memuat status bed',
        statusText: merah > 0 ? `${merah} Merah` : hasData ? 'Stabil' : '—',
        statusTone: merah > 0 ? 'rose' : hasData ? 'emerald' : 'neutral',
        metrics: [
          { label: 'Bed Kosong', value: hasData ? String(readyTotal) : '—', tone: readyTotal > 0 ? 'emerald' : 'amber' },
          { label: 'Triase Merah', value: hasData ? String(merah) : '—', tone: merah > 0 ? 'rose' : 'default' },
          { label: 'Lahir Hari Ini', value: hasData ? `${lahir} · SC ${scToday}` : '—', tone: 'teal' },
        ],
        liveVolume: hasData ? d!.ponek.todayCount + d!.vk.todayCount : 0,
        liveSlaPct: occPct,
        tvTab: 'ponek',
      });
    }

    return list;
  }, [
    raw,
    analytics?.byUnit,
    canAccessRajal,
    canAccessIgd,
    canAccessPonek,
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
