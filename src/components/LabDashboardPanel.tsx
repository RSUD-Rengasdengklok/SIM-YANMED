import { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  Activity,
  AlertTriangle,
  ArrowUpDown,
  ChevronDown,
  ChevronUp,
  Clock,
  CheckCircle2,
  Download,
  FlaskConical,
  Search,
  ShieldCheck,
  Wallet,
} from 'lucide-react';

import {
  formatDateIdDisplay,
  formatPctTdd,
  formatRupiah,
  type LabDashboardStats,
  type LabDataSourceMode,
  type LabPeriodMode,
  type LabTestInstalasiRow,
} from '../shared/lab';

interface LabDashboardPanelProps {
  stats: LabDashboardStats;
  sumberData: LabDataSourceMode;
  onSumberChange: (s: LabDataSourceMode) => void;
  periodMode: LabPeriodMode;
  onPeriodModeChange: (m: LabPeriodMode) => void;
  filterYear: number;
  onYearChange: (y: number) => void;
  filterMonth: number;
  onMonthChange: (m: number) => void;
  filterQuarter: number;
  onQuarterChange: (q: number) => void;
  nuhaRowCount: number;
}

const MONTHS = [
  'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
  'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember',
];
const MONTH_SHORT = ['JAN', 'FEB', 'MAR', 'APR', 'MEI', 'JUN', 'JUL', 'AGT', 'SEP', 'OKT', 'NOV', 'DES'];
const CHART_COLORS = ['#064E3B', '#15803D', '#0F766E', '#10B981', '#0284C7', '#D97706', '#64748B', '#475569'];

type DailyMode = 'TOTAL' | 'ITEM' | 'SHIFT';
type ShiftMode = 'PASIEN' | 'ITEM';
type MutuTab = 'UTAMA' | 'KRITIS' | 'TAT' | 'NSI' | 'MATRIKS';
type TestSortCol = 'nama' | 'kategori' | 'rawatJalan' | 'rawatDarurat' | 'rawatInap' | 'jumlah';

function statusTextColor(status: 'TDD' | 'TERCAPAI' | 'EVALUASI' | 'PERLU_EVALUASI') {
  if (status === 'TERCAPAI') return 'text-[#15803D] dark:text-[#34D399]';
  if (status === 'EVALUASI' || status === 'PERLU_EVALUASI') return 'text-rose-600 dark:text-rose-400';
  return 'text-slate-400 dark:text-slate-500';
}

function statusLabel(status: 'TDD' | 'TERCAPAI' | 'EVALUASI') {
  if (status === 'TERCAPAI') return 'TERCAPAI';
  if (status === 'EVALUASI') return 'EVALUASI';
  return 'TDD';
}

export function LabDashboardPanel({
  stats,
  sumberData,
  onSumberChange,
  periodMode,
  onPeriodModeChange,
  filterYear,
  onYearChange,
  filterMonth,
  onMonthChange,
  filterQuarter,
  onQuarterChange,
  nuhaRowCount,
}: LabDashboardPanelProps) {
  // Panel 1: Tren Harian
  const [dailyMode, setDailyMode] = useState<DailyMode>('TOTAL');
  const [dailyFrom, setDailyFrom] = useState('');
  const [dailyTo, setDailyTo] = useState('');
  const [showDailyTable, setShowDailyTable] = useState(false);

  // Panel 2: Beban SIF
  const [shiftMode, setShiftMode] = useState<ShiftMode>('PASIEN');

  // Panel 3: Grafik Tren & Σ Rekap Mutu
  const [mutuTab, setMutuTab] = useState<MutuTab>('UTAMA');

  // Full Sortable Table: Rekap Seluruh Jenis Pemeriksaan
  const [testSearch, setTestSearch] = useState('');
  const [testSortCol, setTestSortCol] = useState<TestSortCol>('jumlah');
  const [testSortAsc, setTestSortAsc] = useState(false);

  const safePeriodSlug = stats.periodeLabel.replace(/[^a-zA-Z0-9]+/g, '_');

  // Filtered daily visits (chronological ascending)
  const dailyFiltered = useMemo(() => {
    const base = [...stats.dailyVisits.rows].sort((a, b) => a.tanggal.localeCompare(b.tanggal));
    return base.filter((r) => {
      if (dailyFrom && r.tanggal < dailyFrom) return false;
      if (dailyTo && r.tanggal > dailyTo) return false;
      return true;
    });
  }, [stats.dailyVisits.rows, dailyFrom, dailyTo]);

  const dailySummary = useMemo(() => {
    const totalHari = dailyFiltered.length;
    const totalPasien = dailyFiltered.reduce((s, r) => s + r.pasien, 0);
    const totalItem = dailyFiltered.reduce((s, r) => s + r.itemTest, 0);
    const totalS1 = dailyFiltered.reduce((s, r) => s + r.sif1, 0);
    const totalS2 = dailyFiltered.reduce((s, r) => s + r.sif2, 0);
    const totalS3 = dailyFiltered.reduce((s, r) => s + r.sif3, 0);
    const totalIS1 = dailyFiltered.reduce((s, r) => s + r.itemSif1, 0);
    const totalIS2 = dailyFiltered.reduce((s, r) => s + r.itemSif2, 0);
    const totalIS3 = dailyFiltered.reduce((s, r) => s + r.itemSif3, 0);
    const totalCito = dailyFiltered.reduce((s, r) => s + r.cito, 0);
    const totalReg = dailyFiltered.reduce((s, r) => s + r.reguler, 0);
    const totalKritis = dailyFiltered.reduce((s, r) => s + r.kritis, 0);
    const totalRp = dailyFiltered.reduce((s, r) => s + r.nilaiRp, 0);
    let peakPasien = { tanggal: '-', val: 0 };
    let peakItem = { tanggal: '-', val: 0 };
    for (const r of dailyFiltered) {
      if (r.pasien >= peakPasien.val) peakPasien = { tanggal: r.tanggal, val: r.pasien };
      if (r.itemTest >= peakItem.val) peakItem = { tanggal: r.tanggal, val: r.itemTest };
    }
    return {
      totalHari,
      totalPasien,
      totalItem,
      avgPasien: totalHari > 0 ? Math.round((totalPasien / totalHari) * 10) / 10 : 0,
      avgItem: totalHari > 0 ? Math.round((totalItem / totalHari) * 10) / 10 : 0,
      peakPasien,
      peakItem,
      totalS1,
      totalS2,
      totalS3,
      totalIS1,
      totalIS2,
      totalIS3,
      totalCito,
      totalReg,
      totalKritis,
      totalRp,
    };
  }, [dailyFiltered]);

  const dailyChartData = useMemo(
    () =>
      dailyFiltered.map((r) => ({
        ...r,
        tglLabel: r.tanggal.slice(8, 10) + '/' + r.tanggal.slice(5, 7),
      })),
    [dailyFiltered]
  );

  // Shift totals & percentages (tahun berjalan)
  const shiftTot = stats.shiftBulanan.periodeTotals;
  const shiftDisplay = useMemo(() => {
    const s1 = shiftMode === 'PASIEN' ? shiftTot.sif1Pasien : shiftTot.sif1Item;
    const s2 = shiftMode === 'PASIEN' ? shiftTot.sif2Pasien : shiftTot.sif2Item;
    const s3 = shiftMode === 'PASIEN' ? shiftTot.sif3Pasien : shiftTot.sif3Item;
    const sum = s1 + s2 + s3;
    return {
      sum,
      cards: [
        { label: 'SIF 1 Pagi', val: s1, pct: sum > 0 ? (s1 / sum) * 100 : null, color: '#064E3B' },
        { label: 'SIF 2 Sore', val: s2, pct: sum > 0 ? (s2 / sum) * 100 : null, color: '#0F766E' },
        { label: 'SIF 3 Malam', val: s3, pct: sum > 0 ? (s3 / sum) * 100 : null, color: '#D97706' },
      ],
    };
  }, [shiftMode, shiftTot]);

  // Sorted & filtered allTests
  const filteredTests = useMemo<LabTestInstalasiRow[]>(() => {
    const q = testSearch.trim().toLowerCase();
    const list = stats.allTests.filter(
      (t) =>
        !q ||
        t.nama.toLowerCase().includes(q) ||
        t.kategori.toLowerCase().includes(q)
    );
    return [...list].sort((a, b) => {
      const dir = testSortAsc ? 1 : -1;
      if (testSortCol === 'nama' || testSortCol === 'kategori') {
        return a[testSortCol].localeCompare(b[testSortCol], 'id') * dir;
      }
      return (a[testSortCol] - b[testSortCol]) * dir;
    });
  }, [stats.allTests, testSearch, testSortCol, testSortAsc]);

  const testTotals = useMemo(
    () =>
      filteredTests.reduce(
        (acc, t) => ({
          rj: acc.rj + t.rawatJalan,
          rd: acc.rd + t.rawatDarurat,
          ri: acc.ri + t.rawatInap,
          jml: acc.jml + t.jumlah,
        }),
        { rj: 0, rd: 0, ri: 0, jml: 0 }
      ),
    [filteredTests]
  );

  const toggleTestSort = (col: TestSortCol) => {
    if (testSortCol === col) {
      setTestSortAsc((prev) => !prev);
    } else {
      setTestSortCol(col);
      setTestSortAsc(col === 'nama' || col === 'kategori');
    }
  };

  // Totals for percentages on analytic bars & doughnut
  const totalCatCount = useMemo(() => stats.byCategory.reduce((s, c) => s + c.count, 0), [stats.byCategory]);
  const totalInstCount = useMemo(() => stats.byInstalasi.reduce((s, c) => s + c.count, 0), [stats.byInstalasi]);
  const totalAsurCount = useMemo(() => stats.byAsuransi.reduce((s, c) => s + c.count, 0), [stats.byAsuransi]);

  // CSV Exports
  const exportDailyCsv = async () => {
    const { downloadLabCsv } = await import('../lib/labExports');
    downloadLabCsv(
      `REKAP_PEMERIKSAAN_HARIAN_LAB_${safePeriodSlug}.csv`,
      [
        'Tanggal',
        'Pasien',
        'Item Test',
        'SIF 1 (Px)',
        'SIF 2 (Px)',
        'SIF 3 (Px)',
        'SIF 1 (Item)',
        'SIF 2 (Item)',
        'SIF 3 (Item)',
        'CITO',
        'Reguler',
        'TAT Sesuai',
        'TAT Total',
        'Kritis',
        'Nilai Rp',
      ],
      dailyFiltered.map((r) => [
        r.tanggal,
        r.pasien,
        r.itemTest,
        r.sif1,
        r.sif2,
        r.sif3,
        r.itemSif1,
        r.itemSif2,
        r.itemSif3,
        r.cito,
        r.reguler,
        r.tatSesuai,
        r.tatTotal,
        r.kritis,
        r.nilaiRp,
      ])
    );
  };

  const exportShiftCsv = async () => {
    const { downloadLabCsv } = await import('../lib/labExports');
    downloadLabCsv(
      `REKAP_BEBAN_SIF_LAB_${filterYear}.csv`,
      [
        'Bulan',
        'SIF 1 Pasien',
        'SIF 2 Pasien',
        'SIF 3 Pasien',
        'Total Pasien',
        'SIF 1 Item',
        'SIF 2 Item',
        'SIF 3 Item',
        'Total Item',
      ],
      stats.shiftBulanan.months.map((m) => [
        m.label,
        m.sif1Pasien,
        m.sif2Pasien,
        m.sif3Pasien,
        m.totalPasien,
        m.sif1Item,
        m.sif2Item,
        m.sif3Item,
        m.totalItem,
      ])
    );
  };

  const exportAllTestsCsv = async () => {
    const { downloadLabCsv } = await import('../lib/labExports');
    downloadLabCsv(
      `REKAP_JENIS_PEMERIKSAAN_LAB_${safePeriodSlug}.csv`,
      ['No', 'Nama Pemeriksaan', 'Kategori', 'Rujukan', 'Rawat Jalan', 'Rawat Darurat', 'Rawat Inap', 'Jumlah'],
      filteredTests.map((t, idx) => [
        idx + 1,
        t.nama,
        t.kategori,
        t.isRujukan ? 'Rujukan Luar' : 'Internal',
        t.rawatJalan,
        t.rawatDarurat,
        t.rawatInap,
        t.jumlah,
      ])
    );
  };

  const kpiCards = [
    {
      label: 'Total Kunjungan',
      value: stats.kpis.totalKunjungan.toLocaleString('id-ID'),
      sub: `${stats.kpis.totalTestItem.toLocaleString('id-ID')} item parameter`,
      icon: FlaskConical,
      tone: 'text-[#064E3B] dark:text-emerald-300',
    },
    {
      label: 'Rata-rata TAT',
      value: stats.kpis.avgTatMenit === null ? 'TDD' : `${stats.kpis.avgTatMenit} mnt`,
      sub: `${stats.kpis.totalCito} request CITO`,
      icon: Clock,
      tone: 'text-[#0F766E] dark:text-teal-300',
    },
    {
      label: 'Nilai Kritis TBAK',
      value: String(stats.kpis.totalNilaiKritis),
      sub: `${stats.kpis.totalReject} sampel reject / ulang`,
      icon: AlertTriangle,
      tone: 'text-rose-600 dark:text-rose-400',
    },
    {
      label: 'Estimasi Omzet Rikjang',
      value: formatRupiah(stats.kpis.totalOmzetRp),
      sub: `${stats.kpis.totalRujukan} kasus rujukan luar`,
      icon: Wallet,
      tone: 'text-[#15803D] dark:text-[#34D399]',
    },
  ];

  // Helper to get selected 12-month mutu row
  const activeMutuRow = useMemo(() => {
    if (mutuTab === 'KRITIS') return stats.mutu12Bulan.find((r) => r.kode === 'INM 1') || stats.mutu12Bulan[0];
    if (mutuTab === 'TAT') return stats.mutu12Bulan.find((r) => r.kode === 'SPM/IMU 3') || stats.mutu12Bulan[2];
    if (mutuTab === 'NSI') return stats.mutu12Bulan.find((r) => r.kode === 'IMU 2') || stats.mutu12Bulan[1];
    return null;
  }, [mutuTab, stats.mutu12Bulan]);

  return (
    <div className="space-y-5">
      {/* Filter & Source Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-900/10 bg-white p-4 dark:border-white/10 dark:bg-[#0D1A15]">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onSumberChange('UTILITAS')}
            className={`whitespace-nowrap shrink-0 rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
              sumberData === 'UTILITAS'
                ? 'bg-[#064E3B] text-white'
                : 'bg-emerald-50 text-[#064E3B] hover:bg-emerald-100 dark:bg-white/5 dark:text-emerald-200'
            }`}
          >
            Utilitas Harian Analis
          </button>
          <button
            type="button"
            onClick={() => onSumberChange('NUHA_RIKJANG')}
            className={`whitespace-nowrap shrink-0 rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
              sumberData === 'NUHA_RIKJANG'
                ? 'bg-[#0F766E] text-white'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-white/5 dark:text-slate-200'
            }`}
          >
            Arsip NUHA Rikjang ({nuhaRowCount.toLocaleString('id-ID')})
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {(['BULANAN', 'TRIWULAN', 'TAHUNAN'] as LabPeriodMode[]).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => onPeriodModeChange(m)}
              className={`whitespace-nowrap shrink-0 rounded-lg px-2.5 py-1.5 text-[11px] font-semibold transition ${
                periodMode === m
                  ? 'bg-[#15803D] text-white'
                  : 'border border-slate-200 text-slate-600 hover:bg-slate-50 dark:border-white/10 dark:text-slate-300 dark:hover:bg-white/5'
              }`}
            >
              {m === 'BULANAN' ? 'Bulanan' : m === 'TRIWULAN' ? 'Triwulan' : 'Tahunan'}
            </button>
          ))}
          {periodMode === 'BULANAN' && (
            <select
              value={filterMonth}
              onChange={(e) => onMonthChange(Number(e.target.value))}
              className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:border-white/10 dark:bg-[#09130F] dark:text-slate-100"
            >
              {MONTHS.map((nm, idx) => (
                <option key={nm} value={idx + 1}>{nm}</option>
              ))}
            </select>
          )}
          {periodMode === 'TRIWULAN' && (
            <select
              value={filterQuarter}
              onChange={(e) => onQuarterChange(Number(e.target.value))}
              className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:border-white/10 dark:bg-[#09130F] dark:text-slate-100"
            >
              <option value={1}>Triwulan I (Jan–Mar)</option>
              <option value={2}>Triwulan II (Apr–Jun)</option>
              <option value={3}>Triwulan III (Jul–Sep)</option>
              <option value={4}>Triwulan IV (Okt–Des)</option>
            </select>
          )}
          <select
            value={filterYear}
            onChange={(e) => onYearChange(Number(e.target.value))}
            className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-mono text-xs font-medium tabular-nums text-slate-700 dark:border-white/10 dark:bg-[#09130F] dark:text-slate-100"
          >
            {[2025, 2026, 2027].map((y) => (
              <option key={y} value={y}>{y}</option>
            ))}
          </select>
        </div>
      </div>

      {sumberData === 'NUHA_RIKJANG' && nuhaRowCount === 0 && (
        <div className="rounded-xl border border-amber-300/70 bg-amber-50 px-4 py-3 text-xs text-amber-800 dark:border-amber-500/30 dark:bg-amber-950/30 dark:text-amber-200">
          Arsip <strong>NUHA Rikjang (File 3)</strong> masih kosong. Unggah berkas Excel/CSV melalui tab <strong>Import NUHA F1/F3</strong> untuk menampilkan analitik omzet & rekonsiliasi.
        </div>
      )}

      {/* 4 KPI Cards */}
      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 xl:grid-cols-4">
        {kpiCards.map((card) => {
          const Icon = card.icon;
          return (
            <div
              key={card.label}
              className="rounded-2xl border border-emerald-900/10 bg-white p-4 dark:border-white/10 dark:bg-[#0D1A15]"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-xs font-medium text-slate-500 dark:text-slate-400">{card.label}</p>
                  <p className={`mt-1.5 truncate font-mono text-2xl font-bold tabular-nums ${card.tone}`}>
                    {card.value}
                  </p>
                  <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">{card.sub}</p>
                </div>
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-50 dark:bg-emerald-900/30">
                  <Icon className={`h-4 w-4 ${card.tone}`} />
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* 6 Official Quality Indicator Cards (Anti-Bug TDD) */}
      <div>
        <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
          <h3 className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
            <ShieldCheck className="h-4 w-4 text-[#15803D] dark:text-[#34D399]" />
            6 Indikator Mutu Resmi Laboratorium ({stats.periodeLabel})
          </h3>
          <span className="text-[11px] text-slate-500 dark:text-slate-400">
            TAT dihitung per item pemeriksaan · Penyebut 0 ditampilkan TDD
          </span>
        </div>
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
          {stats.indicators.map((ind) => {
            const borderTone =
              ind.status === 'TERCAPAI'
                ? 'border-emerald-200 dark:border-emerald-700/50'
                : ind.status === 'PERLU_EVALUASI'
                  ? 'border-rose-200 dark:border-rose-700/50'
                  : 'border-slate-200 dark:border-white/10';
            return (
              <div
                key={ind.code}
                className={`rounded-2xl border bg-white p-4 dark:bg-[#0D1A15] ${borderTone}`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="font-mono text-[11px] font-bold tracking-wide text-[#0F766E] dark:text-teal-300">
                      {ind.code}
                    </span>
                    <p className="mt-0.5 text-xs font-semibold text-slate-800 dark:text-slate-100">
                      {ind.label}
                    </p>
                  </div>
                  <span className="shrink-0 font-mono text-[11px] text-slate-500 dark:text-slate-400">
                    Target {ind.targetLabel}
                  </span>
                </div>
                <div className="mt-3 flex items-baseline justify-between">
                  <span className={`font-mono text-2xl font-bold tabular-nums ${statusTextColor(ind.status)}`}>
                    {formatPctTdd(ind.pct)}
                  </span>
                  <span className="flex items-center gap-1 text-[11px] font-medium text-slate-600 dark:text-slate-300">
                    {ind.status === 'TERCAPAI' ? (
                      <CheckCircle2 className="h-3.5 w-3.5 text-[#15803D] dark:text-[#34D399]" />
                    ) : ind.status === 'PERLU_EVALUASI' ? (
                      <AlertTriangle className="h-3.5 w-3.5 text-rose-500" />
                    ) : (
                      <Activity className="h-3.5 w-3.5 text-slate-400" />
                    )}
                    {ind.status === 'TERCAPAI'
                      ? 'Tercapai'
                      : ind.status === 'PERLU_EVALUASI'
                        ? 'Perlu Evaluasi'
                        : 'TDD'}
                  </span>
                </div>
                <p className="mt-1.5 text-[11px] text-slate-500 dark:text-slate-400">{ind.detail}</p>
              </div>
            );
          })}
        </div>
      </div>

      {/* PANEL 1: Tren Kunjungan & Pemeriksaan Harian Lab */}
      <div className="rounded-2xl border border-emerald-900/10 bg-white p-4 dark:border-white/10 dark:bg-[#0D1A15]">
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-3 dark:border-white/10">
          <div>
            <h4 className="text-sm font-bold text-slate-900 dark:text-white">
              Tren Kunjungan & Pemeriksaan Harian Lab ({stats.periodeLabel})
            </h4>
            <p className="mt-0.5 font-mono text-[11px] tabular-nums text-slate-500 dark:text-slate-400">
              {dailySummary.totalHari} hari aktif · Rata-rata {dailyMode === 'ITEM' ? `${dailySummary.avgItem} item/hari` : `${dailySummary.avgPasien} pasien/hari`} · Puncak{' '}
              {dailyMode === 'ITEM'
                ? `${dailySummary.peakItem.val} item (${formatDateIdDisplay(dailySummary.peakItem.tanggal)})`
                : `${dailySummary.peakPasien.val} px (${formatDateIdDisplay(dailySummary.peakPasien.tanggal)})`}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex rounded-lg border border-slate-200 p-0.5 dark:border-white/10">
              {([
                ['TOTAL', 'Total Harian'],
                ['ITEM', 'Item Pemeriksaan'],
                ['SHIFT', 'Rincian SIF 1–3'],
              ] as Array<[DailyMode, string]>).map(([id, lbl]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setDailyMode(id)}
                  className={`whitespace-nowrap shrink-0 rounded-md px-2.5 py-1 text-[11px] font-semibold transition ${
                    dailyMode === id
                      ? 'bg-[#064E3B] text-white'
                      : 'text-slate-600 hover:bg-slate-50 dark:text-slate-300 dark:hover:bg-white/5'
                  }`}
                >
                  {lbl}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={exportDailyCsv}
              className="whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 rounded-lg border border-emerald-700/25 bg-emerald-50 px-2.5 py-1.5 text-[11px] font-semibold text-[#064E3B] hover:bg-emerald-100 dark:border-emerald-500/30 dark:bg-emerald-950/40 dark:text-emerald-200"
            >
              <Download className="h-3.5 w-3.5" /> CSV Harian
            </button>
          </div>
        </div>

        {/* Custom Date Range Filter */}
        <div className="mt-3 flex flex-wrap items-center gap-2 text-xs">
          <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">Rentang Tanggal:</span>
          <input
            type="date"
            value={dailyFrom}
            onChange={(e) => setDailyFrom(e.target.value)}
            className="rounded-lg border border-slate-200 px-2 py-1 font-mono text-[11px] dark:border-white/10 dark:bg-[#09130F] dark:text-slate-100"
          />
          <span className="text-[11px] text-slate-400">s/d</span>
          <input
            type="date"
            value={dailyTo}
            onChange={(e) => setDailyTo(e.target.value)}
            className="rounded-lg border border-slate-200 px-2 py-1 font-mono text-[11px] dark:border-white/10 dark:bg-[#09130F] dark:text-slate-100"
          />
          {(dailyFrom || dailyTo) && (
            <button
              type="button"
              onClick={() => {
                setDailyFrom('');
                setDailyTo('');
              }}
              className="whitespace-nowrap shrink-0 rounded-lg border border-slate-200 px-2 py-1 text-[11px] font-semibold text-slate-600 hover:bg-slate-50 dark:border-white/10 dark:text-slate-300"
            >
              Reset
            </button>
          )}
          <button
            type="button"
            onClick={() => setShowDailyTable((v) => !v)}
            className="ml-auto whitespace-nowrap shrink-0 inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50 dark:border-white/10 dark:text-slate-200 dark:hover:bg-white/5"
          >
            {showDailyTable ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
            {showDailyTable ? 'Sembunyikan Tabel Harian' : 'Lihat Tabel Harian'}
          </button>
        </div>

        <div className="mt-3 h-64 w-full">
          {dailyChartData.length === 0 ? (
            <div className="flex h-full items-center justify-center text-xs text-slate-400">
              Belum ada data harian pada rentang tanggal yang dipilih.
            </div>
          ) : dailyMode === 'SHIFT' ? (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={dailyChartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.22)" />
                <XAxis dataKey="tglLabel" tick={{ fontSize: 10 }} />
                <YAxis tick={{ fontSize: 10 }} allowDecimals={false} />
                <Tooltip
                  labelFormatter={(_, payload) =>
                    payload?.[0]?.payload?.tanggal ? formatDateIdDisplay(payload[0].payload.tanggal) : ''
                  }
                />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Bar dataKey="sif1" name="SIF 1 Pagi (Px)" stackId="a" fill="#064E3B" />
                <Bar dataKey="sif2" name="SIF 2 Sore (Px)" stackId="a" fill="#0F766E" />
                <Bar dataKey="sif3" name="SIF 3 Malam (Px)" stackId="a" fill="#D97706" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={dailyChartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.22)" />
                <XAxis dataKey="tglLabel" tick={{ fontSize: 10 }} />
                <YAxis tick={{ fontSize: 10 }} allowDecimals={false} />
                <Tooltip
                  labelFormatter={(_, payload) =>
                    payload?.[0]?.payload?.tanggal ? formatDateIdDisplay(payload[0].payload.tanggal) : ''
                  }
                />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <ReferenceLine
                  y={dailyMode === 'ITEM' ? dailySummary.avgItem : dailySummary.avgPasien}
                  stroke="#D97706"
                  strokeDasharray="4 4"
                  label={{
                    value: `Rata-rata ${dailyMode === 'ITEM' ? dailySummary.avgItem : dailySummary.avgPasien}`,
                    fontSize: 10,
                    fill: '#D97706',
                    position: 'insideTopRight',
                  }}
                />
                <Line
                  type="monotone"
                  dataKey={dailyMode === 'ITEM' ? 'itemTest' : 'pasien'}
                  name={dailyMode === 'ITEM' ? 'Item Pemeriksaan / Hari' : 'Kunjungan Pasien / Hari'}
                  stroke={dailyMode === 'ITEM' ? '#0F766E' : '#064E3B'}
                  strokeWidth={2.2}
                  dot={{ r: 3 }}
                  activeDot={{ r: 5 }}
                />
              </LineChart>
            </ResponsiveContainer>
          )}
        </div>

        {showDailyTable && dailyFiltered.length > 0 && (
          <div className="mt-4 overflow-x-auto rounded-xl border border-slate-200 dark:border-white/10">
            <table className="w-full min-w-[780px] text-left text-xs">
              <thead className="bg-emerald-50/70 text-[10px] uppercase tracking-wider text-[#064E3B] dark:bg-emerald-950/40 dark:text-emerald-200">
                <tr>
                  <th className="px-3 py-2">Tanggal</th>
                  <th className="px-2 py-2 text-center">Pasien</th>
                  <th className="px-2 py-2 text-center">Item Test</th>
                  <th className="px-2 py-2 text-center">SIF 1</th>
                  <th className="px-2 py-2 text-center">SIF 2</th>
                  <th className="px-2 py-2 text-center">SIF 3</th>
                  <th className="px-2 py-2 text-center">CITO / Reg</th>
                  <th className="px-2 py-2 text-center">Kritis</th>
                  <th className="px-3 py-2 text-right">Estimasi Rp</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-mono text-[11px] tabular-nums dark:divide-white/5">
                {dailyFiltered.map((r) => (
                  <tr key={r.tanggal} className="hover:bg-emerald-50/40 dark:hover:bg-white/[0.03]">
                    <td className="px-3 py-1.5 font-semibold text-slate-800 dark:text-slate-100">
                      {formatDateIdDisplay(r.tanggal)}
                    </td>
                    <td className="px-2 py-1.5 text-center font-bold">{r.pasien}</td>
                    <td className="px-2 py-1.5 text-center">{r.itemTest}</td>
                    <td className="px-2 py-1.5 text-center">{r.sif1}</td>
                    <td className="px-2 py-1.5 text-center">{r.sif2}</td>
                    <td className="px-2 py-1.5 text-center">{r.sif3}</td>
                    <td className="px-2 py-1.5 text-center">{r.cito} / {r.reguler}</td>
                    <td className={`px-2 py-1.5 text-center ${r.kritis > 0 ? 'font-bold text-rose-600' : 'text-slate-400'}`}>
                      {r.kritis}
                    </td>
                    <td className="px-3 py-1.5 text-right">{formatRupiah(r.nilaiRp)}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot className="bg-slate-50 font-mono text-[11px] font-bold tabular-nums dark:bg-white/5">
                <tr>
                  <td className="px-3 py-2 font-sans">TOTAL ({dailySummary.totalHari} hari)</td>
                  <td className="px-2 py-2 text-center">{dailySummary.totalPasien}</td>
                  <td className="px-2 py-2 text-center">{dailySummary.totalItem}</td>
                  <td className="px-2 py-2 text-center">{dailySummary.totalS1}</td>
                  <td className="px-2 py-2 text-center">{dailySummary.totalS2}</td>
                  <td className="px-2 py-2 text-center">{dailySummary.totalS3}</td>
                  <td className="px-2 py-2 text-center">{dailySummary.totalCito} / {dailySummary.totalReg}</td>
                  <td className="px-2 py-2 text-center">{dailySummary.totalKritis}</td>
                  <td className="px-3 py-2 text-right">{formatRupiah(dailySummary.totalRp)}</td>
                </tr>
              </tfoot>
            </table>
          </div>
        )}
      </div>

      {/* PANEL 2: Beban Kunjungan & Pemeriksaan Berdasarkan SIF */}
      <div className="rounded-2xl border border-emerald-900/10 bg-white p-4 dark:border-white/10 dark:bg-[#0D1A15]">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3 dark:border-white/10">
          <div>
            <h4 className="text-sm font-bold text-slate-900 dark:text-white">
              Beban Kunjungan & Pemeriksaan Berdasarkan SIF ({filterYear})
            </h4>
            <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
              Evaluasi beban kerja 3 shift · dr. Nurlisha Ardhilla, Sp.PK
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex rounded-lg border border-slate-200 p-0.5 dark:border-white/10">
              <button
                type="button"
                onClick={() => setShiftMode('PASIEN')}
                className={`whitespace-nowrap shrink-0 rounded-md px-2.5 py-1 text-[11px] font-semibold transition ${
                  shiftMode === 'PASIEN' ? 'bg-[#064E3B] text-white' : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                Kunjungan Pasien
              </button>
              <button
                type="button"
                onClick={() => setShiftMode('ITEM')}
                className={`whitespace-nowrap shrink-0 rounded-md px-2.5 py-1 text-[11px] font-semibold transition ${
                  shiftMode === 'ITEM' ? 'bg-[#064E3B] text-white' : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                Item Pemeriksaan
              </button>
            </div>
            <button
              type="button"
              onClick={exportShiftCsv}
              className="whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 rounded-lg border border-emerald-700/25 bg-emerald-50 px-2.5 py-1.5 text-[11px] font-semibold text-[#064E3B] hover:bg-emerald-100 dark:border-emerald-500/30 dark:bg-emerald-950/40 dark:text-emerald-200"
            >
              <Download className="h-3.5 w-3.5" /> CSV SIF
            </button>
          </div>
        </div>

        {/* 3 Shift KPI Cards (periode aktif) */}
        <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-3">
          {shiftDisplay.cards.map((c) => (
            <div
              key={c.label}
              className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 dark:border-white/10 dark:bg-white/[0.03]"
            >
              <div>
                <p className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                  <span className="h-2.5 w-2.5 rounded-sm" style={{ backgroundColor: c.color }} />
                  {c.label} ({stats.periodeLabel})
                </p>
                <p className="mt-1 font-mono text-xl font-bold tabular-nums text-slate-900 dark:text-white">
                  {c.val.toLocaleString('id-ID')}
                </p>
              </div>
              <span className="font-mono text-sm font-bold tabular-nums text-slate-600 dark:text-slate-300">
                {c.pct === null ? 'TDD' : `${c.pct.toFixed(1)}%`}
              </span>
            </div>
          ))}
        </div>

        <div className="mt-4 h-60 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={stats.shiftBulanan.months}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.22)" />
              <XAxis dataKey="label" tick={{ fontSize: 11 }} />
              <YAxis tick={{ fontSize: 11 }} allowDecimals={false} />
              <Tooltip />
              <Legend wrapperStyle={{ fontSize: 11 }} />
              <Bar
                dataKey={shiftMode === 'PASIEN' ? 'sif1Pasien' : 'sif1Item'}
                name="SIF 1 Pagi"
                fill="#064E3B"
                radius={[4, 4, 0, 0]}
              />
              <Bar
                dataKey={shiftMode === 'PASIEN' ? 'sif2Pasien' : 'sif2Item'}
                name="SIF 2 Sore"
                fill="#0F766E"
                radius={[4, 4, 0, 0]}
              />
              <Bar
                dataKey={shiftMode === 'PASIEN' ? 'sif3Pasien' : 'sif3Item'}
                name="SIF 3 Malam"
                fill="#D97706"
                radius={[4, 4, 0, 0]}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>

        <div className="mt-3 overflow-x-auto rounded-xl border border-slate-200 dark:border-white/10">
          <table className="w-full min-w-[780px] text-center text-[11px]">
            <thead className="bg-emerald-50/70 text-[10px] uppercase tracking-wider text-[#064E3B] dark:bg-emerald-950/40 dark:text-emerald-200">
              <tr>
                <th className="px-3 py-2 text-left">Shift ({shiftMode === 'PASIEN' ? 'Pasien' : 'Item'})</th>
                {MONTH_SHORT.map((m) => (
                  <th key={m} className="px-1.5 py-2">{m}</th>
                ))}
                <th className="px-2.5 py-2">TOTAL</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-mono tabular-nums dark:divide-white/5">
              {([
                ['SIF 1 Pagi', 'sif1Pasien', 'sif1Item', stats.shiftBulanan.tahunanTotals.sif1Pasien, stats.shiftBulanan.tahunanTotals.sif1Item],
                ['SIF 2 Sore', 'sif2Pasien', 'sif2Item', stats.shiftBulanan.tahunanTotals.sif2Pasien, stats.shiftBulanan.tahunanTotals.sif2Item],
                ['SIF 3 Malam', 'sif3Pasien', 'sif3Item', stats.shiftBulanan.tahunanTotals.sif3Pasien, stats.shiftBulanan.tahunanTotals.sif3Item],
              ] as const).map(([lbl, kp, ki, tp, ti]) => (
                <tr key={lbl} className="hover:bg-emerald-50/30 dark:hover:bg-white/[0.03]">
                  <td className="px-3 py-1.5 text-left font-sans font-semibold text-slate-800 dark:text-slate-100">{lbl}</td>
                  {stats.shiftBulanan.months.map((m) => (
                    <td key={m.bulan} className="px-1.5 py-1.5">
                      {shiftMode === 'PASIEN' ? m[kp] : m[ki]}
                    </td>
                  ))}
                  <td className="px-2.5 py-1.5 font-bold text-[#064E3B] dark:text-emerald-300">
                    {shiftMode === 'PASIEN' ? tp : ti}
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot className="bg-slate-50 font-mono font-bold tabular-nums dark:bg-white/5">
              <tr>
                <td className="px-3 py-1.5 text-left font-sans">TOTAL</td>
                {stats.shiftBulanan.months.map((m) => (
                  <td key={m.bulan} className="px-1.5 py-1.5">
                    {shiftMode === 'PASIEN' ? m.totalPasien : m.totalItem}
                  </td>
                ))}
                <td className="px-2.5 py-1.5 text-[#064E3B] dark:text-emerald-300">
                  {shiftMode === 'PASIEN'
                    ? stats.shiftBulanan.tahunanTotals.totalPasien
                    : stats.shiftBulanan.tahunanTotals.totalItem}
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>

      {/* PANEL 3: Grafik Tren & Σ Rekap Mutu Resmi Format PMKP & SIM-IBS */}
      <div className="rounded-2xl border border-emerald-900/10 bg-white p-4 dark:border-white/10 dark:bg-[#0D1A15]">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3 dark:border-white/10">
          <div>
            <h4 className="text-sm font-bold text-slate-900 dark:text-white">
              Grafik Tren & Rekap Mutu Resmi Format PMKP & SIM-IBS ({filterYear})
            </h4>
            <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
              Σ Laporan Indikator Mutu 12 Bulan + Rincian TAT 8 Kategori Resmi
            </p>
          </div>
          <div className="flex flex-wrap gap-1">
            {([
              ['UTAMA', '3 Mutu Utama'],
              ['KRITIS', '1. Hasil Kritis'],
              ['TAT', '2. TAT & 8 Kategori'],
              ['NSI', '3. Zero NSI'],
              ['MATRIKS', 'Matriks 6 Mutu'],
            ] as Array<[MutuTab, string]>).map(([id, lbl]) => (
              <button
                key={id}
                type="button"
                onClick={() => setMutuTab(id)}
                className={`whitespace-nowrap shrink-0 rounded-lg px-2.5 py-1.5 text-[11px] font-semibold transition ${
                  mutuTab === id
                    ? 'bg-[#064E3B] text-white'
                    : 'border border-slate-200 text-slate-600 hover:bg-slate-50 dark:border-white/10 dark:text-slate-300 dark:hover:bg-white/5'
                }`}
              >
                {lbl}
              </button>
            ))}
          </div>
        </div>

        {/* Trend Chart */}
        {mutuTab !== 'MATRIKS' && (
          <div className="mt-3 h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={stats.monthlySeries}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.22)" />
                <XAxis dataKey="label" tick={{ fontSize: 11 }} />
                <YAxis domain={[0, 105]} tick={{ fontSize: 11 }} unit="%" />
                <Tooltip
                  formatter={(val) =>
                    val === null || val === undefined ? 'TDD' : `${Number(val).toFixed(1)}%`
                  }
                />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                {mutuTab === 'UTAMA' && (
                  <>
                    <ReferenceLine y={80} stroke="#DC2626" strokeDasharray="5 4" label={{ value: 'Target TAT 80%', fontSize: 10, fill: '#DC2626' }} />
                    <Line type="monotone" dataKey="inm1Pct" name="Hasil Kritis TBAK (INM 1)" stroke="#064E3B" strokeWidth={2.2} connectNulls={false} dot={{ r: 3 }} />
                    <Line type="monotone" dataKey="tatPct" name="TAT per Item (SPM/IMU 3)" stroke="#0F766E" strokeWidth={2.2} connectNulls={false} dot={{ r: 3 }} />
                    <Line type="monotone" dataKey="imu2Pct" name="Zero NSI (IMU 2)" stroke="#15803D" strokeWidth={2} connectNulls={false} dot={{ r: 3 }} />
                  </>
                )}
                {mutuTab === 'KRITIS' && (
                  <>
                    <ReferenceLine y={100} stroke="#DC2626" strokeDasharray="5 4" label={{ value: 'Target 100%', fontSize: 10, fill: '#DC2626' }} />
                    <Line type="monotone" dataKey="inm1Pct" name="Kepatuhan Pelaporan Nilai Kritis (INM 1)" stroke="#064E3B" strokeWidth={2.4} connectNulls={false} dot={{ r: 3.5 }} />
                  </>
                )}
                {mutuTab === 'TAT' && (
                  <>
                    <ReferenceLine y={80} stroke="#DC2626" strokeDasharray="5 4" label={{ value: 'Target 80%', fontSize: 10, fill: '#DC2626' }} />
                    <Line type="monotone" dataKey="tatPct" name="Ketepatan Waktu TAT per Item (SPM/IMU 3)" stroke="#0F766E" strokeWidth={2.4} connectNulls={false} dot={{ r: 3.5 }} />
                  </>
                )}
                {mutuTab === 'NSI' && (
                  <>
                    <ReferenceLine y={100} stroke="#DC2626" strokeDasharray="5 4" label={{ value: 'Target 100%', fontSize: 10, fill: '#DC2626' }} />
                    <Line type="monotone" dataKey="imu2Pct" name="Zero NSI Petugas (IMU 2)" stroke="#15803D" strokeWidth={2.4} connectNulls={false} dot={{ r: 3.5 }} />
                  </>
                )}
              </LineChart>
            </ResponsiveContainer>
          </div>
        )}

        {/* Σ Laporan Indikator Mutu 12 Bulan (single indicator focus) */}
        {activeMutuRow && (
          <div className="mt-4 overflow-x-auto rounded-xl border border-slate-200 dark:border-white/10">
            <div className="border-b border-slate-200 bg-emerald-50/70 px-3 py-2 text-xs font-bold text-[#064E3B] dark:border-white/10 dark:bg-emerald-950/40 dark:text-emerald-200">
              Σ LAPORAN INDIKATOR MUTU — {activeMutuRow.kode}: {activeMutuRow.nama}
            </div>
            <table className="w-full min-w-[820px] text-center text-[11px]">
              <thead className="bg-slate-50 text-[10px] uppercase tracking-wider text-slate-600 dark:bg-white/5 dark:text-slate-300">
                <tr>
                  <th className="w-8 px-2 py-2">NO</th>
                  <th className="px-3 py-2 text-left">KOMPONEN</th>
                  {MONTH_SHORT.map((m) => (
                    <th key={m} className="px-1.5 py-2">{m}</th>
                  ))}
                  <th className="px-2.5 py-2">TOTAL</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-mono tabular-nums dark:divide-white/5">
                <tr>
                  <td className="px-2 py-1.5">1</td>
                  <td className="px-3 py-1.5 text-left font-sans font-semibold">Numerator</td>
                  {activeMutuRow.months.map((m) => <td key={m.bulan} className="px-1.5 py-1.5">{m.num}</td>)}
                  <td className="px-2.5 py-1.5 font-bold">{activeMutuRow.tahunan.num}</td>
                </tr>
                <tr>
                  <td className="px-2 py-1.5">2</td>
                  <td className="px-3 py-1.5 text-left font-sans font-semibold">Denominator</td>
                  {activeMutuRow.months.map((m) => <td key={m.bulan} className="px-1.5 py-1.5">{m.den}</td>)}
                  <td className="px-2.5 py-1.5 font-bold">{activeMutuRow.tahunan.den}</td>
                </tr>
                <tr className="bg-emerald-50/40 dark:bg-emerald-950/20">
                  <td className="px-2 py-1.5">3</td>
                  <td className="px-3 py-1.5 text-left font-sans font-bold">Capaian (%)</td>
                  {activeMutuRow.months.map((m) => (
                    <td key={m.bulan} className={`px-1.5 py-1.5 font-bold ${statusTextColor(m.status)}`}>
                      {formatPctTdd(m.pct)}
                    </td>
                  ))}
                  <td className={`px-2.5 py-1.5 font-bold ${statusTextColor(activeMutuRow.tahunan.status)}`}>
                    {formatPctTdd(activeMutuRow.tahunan.pct)}
                  </td>
                </tr>
                <tr>
                  <td className="px-2 py-1.5">4</td>
                  <td className="px-3 py-1.5 text-left font-sans font-semibold">Target (%)</td>
                  {activeMutuRow.months.map((m) => (
                    <td key={m.bulan} className="px-1.5 py-1.5 text-slate-500">
                      {activeMutuRow.operator === '>=' ? '≥' : '≤'}{activeMutuRow.target}%
                    </td>
                  ))}
                  <td className="px-2.5 py-1.5 text-slate-500">
                    {activeMutuRow.operator === '>=' ? '≥' : '≤'}{activeMutuRow.target}%
                  </td>
                </tr>
                <tr>
                  <td className="px-2 py-1.5">5</td>
                  <td className="px-3 py-1.5 text-left font-sans font-semibold">Status</td>
                  {activeMutuRow.months.map((m) => (
                    <td key={m.bulan} className={`px-1 py-1.5 font-sans text-[10px] font-bold ${statusTextColor(m.status)}`}>
                      {statusLabel(m.status)}
                    </td>
                  ))}
                  <td className={`px-2 py-1.5 font-sans text-[10px] font-bold ${statusTextColor(activeMutuRow.tahunan.status)}`}>
                    {statusLabel(activeMutuRow.tahunan.status)}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        )}

        {/* Matriks 6 Mutu (full 12 months) */}
        {mutuTab === 'MATRIKS' && (
          <div className="mt-3 overflow-x-auto rounded-xl border border-slate-200 dark:border-white/10">
            <table className="w-full min-w-[780px] text-center text-xs">
              <thead className="bg-emerald-50/70 text-[10px] uppercase tracking-wider text-[#064E3B] dark:bg-emerald-950/40 dark:text-emerald-200">
                <tr>
                  <th className="px-3 py-2 text-left">Indikator</th>
                  <th className="px-2 py-2">Target</th>
                  {MONTH_SHORT.map((m) => <th key={m} className="px-1.5 py-2">{m}</th>)}
                  <th className="px-2.5 py-2">TOTAL</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-mono text-[11px] tabular-nums dark:divide-white/5">
                {stats.mutu12Bulan.map((row) => (
                  <tr key={row.kode} className="hover:bg-emerald-50/30 dark:hover:bg-white/[0.03]">
                    <td className="px-3 py-2 text-left font-sans">
                      <div className="font-mono text-[10px] font-bold text-[#0F766E] dark:text-teal-300">{row.kode}</div>
                      <div className="text-[11px] font-medium text-slate-800 dark:text-slate-100">{row.nama}</div>
                    </td>
                    <td className="px-2 py-2 text-slate-500">
                      {row.operator === '>=' ? '≥' : '≤'}{row.target}%
                    </td>
                    {row.months.map((m) => (
                      <td key={m.bulan} className={`px-1.5 py-2 font-semibold ${statusTextColor(m.status)}`}>
                        {formatPctTdd(m.pct)}
                      </td>
                    ))}
                    <td className={`px-2.5 py-2 font-bold ${statusTextColor(row.tahunan.status)}`}>
                      {formatPctTdd(row.tahunan.pct)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* TAT 8 Kategori Resmi Breakdown (always visible in UTAMA & TAT) */}
        {(mutuTab === 'UTAMA' || mutuTab === 'TAT') && (
          <div className="mt-4 overflow-x-auto rounded-xl border border-slate-200 dark:border-white/10">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-50 px-3 py-2 dark:border-white/10 dark:bg-white/5">
              <span className="text-xs font-bold text-slate-800 dark:text-slate-100">
                Rincian TAT 8 Kategori Resmi — {stats.periodeLabel}
              </span>
              <span className={`font-mono text-xs font-bold tabular-nums ${statusTextColor(stats.tatBreakdown8.status)}`}>
                Target ≥{stats.tatBreakdown8.target}% · Status: {statusLabel(stats.tatBreakdown8.status)}
              </span>
            </div>
            <table className="w-full min-w-[540px] text-left text-xs">
              <thead className="bg-emerald-50/60 text-[10px] uppercase tracking-wider text-[#064E3B] dark:bg-emerald-950/30 dark:text-emerald-200">
                <tr>
                  <th className="w-10 px-3 py-2 text-center">No</th>
                  <th className="px-3 py-2">Kategori Pemeriksaan (8 Resmi)</th>
                  <th className="px-3 py-2 text-center">Jumlah Item (Den)</th>
                  <th className="px-3 py-2 text-center">Tepat Waktu (Num)</th>
                  <th className="px-3 py-2 text-center">Capaian (%)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-mono text-[11px] tabular-nums dark:divide-white/5">
                {stats.tatBreakdown8.rows.map((row, idx) => {
                  const rowStatus: 'TDD' | 'TERCAPAI' | 'EVALUASI' =
                    row.capaian === null
                      ? 'TDD'
                      : row.capaian >= stats.tatBreakdown8.target
                        ? 'TERCAPAI'
                        : 'EVALUASI';
                  return (
                    <tr key={row.kategori} className="hover:bg-emerald-50/30 dark:hover:bg-white/[0.03]">
                      <td className="px-3 py-1.5 text-center text-slate-400">{idx + 1}</td>
                      <td className="px-3 py-1.5 font-sans font-medium text-slate-800 dark:text-slate-100">
                        {row.kategori}
                      </td>
                      <td className="px-3 py-1.5 text-center">{row.jumlahPemeriksaan}</td>
                      <td className="px-3 py-1.5 text-center">{row.jumlahTepatWaktu}</td>
                      <td className={`px-3 py-1.5 text-center font-bold ${statusTextColor(rowStatus)}`}>
                        {formatPctTdd(row.capaian)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
              <tfoot className="bg-slate-50 font-mono text-[11px] font-bold tabular-nums dark:bg-white/5">
                <tr>
                  <td className="px-3 py-2" />
                  <td className="px-3 py-2 font-sans">TOTAL (8 KATEGORI)</td>
                  <td className="px-3 py-2 text-center">{stats.tatBreakdown8.totalPemeriksaan}</td>
                  <td className="px-3 py-2 text-center">{stats.tatBreakdown8.totalTepatWaktu}</td>
                  <td className={`px-3 py-2 text-center ${statusTextColor(stats.tatBreakdown8.status)}`}>
                    {formatPctTdd(stats.tatBreakdown8.capaian)}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        )}
      </div>

      {/* Analytic Charts + 6 SKP Summary */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
        {/* Horizontal bars: Kategori Pemeriksaan */}
        <div className="rounded-2xl border border-emerald-900/10 bg-white p-4 dark:border-white/10 dark:bg-[#0D1A15]">
          <h4 className="mb-3 text-sm font-bold text-slate-900 dark:text-white">
            Distribusi Kategori Pemeriksaan
          </h4>
          {stats.byCategory.length === 0 ? (
            <p className="py-8 text-center text-xs text-slate-400">Belum ada data kategori.</p>
          ) : (
            <div className="space-y-2.5">
              {stats.byCategory.slice(0, 8).map((c, idx) => {
                const pct = totalCatCount > 0 ? (c.count / totalCatCount) * 100 : 0;
                return (
                  <div key={c.name}>
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="truncate font-medium text-slate-700 dark:text-slate-200">{c.name}</span>
                      <span className="shrink-0 font-mono text-[11px] font-bold tabular-nums text-slate-800 dark:text-slate-100">
                        {c.count} <span className="font-normal text-slate-400">({pct.toFixed(1)}%)</span>
                      </span>
                    </div>
                    <div className="mt-1 h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-white/10">
                      <div
                        className="h-full rounded-full transition-all"
                        style={{
                          width: `${Math.max(2, pct)}%`,
                          backgroundColor: CHART_COLORS[idx % CHART_COLORS.length],
                        }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Horizontal bars: Instalasi Asal + Doughnut: Asuransi */}
        <div className="rounded-2xl border border-emerald-900/10 bg-white p-4 dark:border-white/10 dark:bg-[#0D1A15]">
          <h4 className="mb-3 text-sm font-bold text-slate-900 dark:text-white">
            Instalasi Asal & Penjamin
          </h4>
          <div className="space-y-2">
            {stats.byInstalasi.slice(0, 5).map((inst, idx) => {
              const pct = totalInstCount > 0 ? (inst.count / totalInstCount) * 100 : 0;
              return (
                <div key={inst.name}>
                  <div className="flex items-center justify-between text-xs">
                    <span className="truncate text-slate-700 dark:text-slate-200">{inst.name}</span>
                    <span className="font-mono text-[11px] font-bold tabular-nums">
                      {inst.count} <span className="font-normal text-slate-400">({pct.toFixed(1)}%)</span>
                    </span>
                  </div>
                  <div className="mt-0.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-white/10">
                    <div
                      className="h-full rounded-full"
                      style={{
                        width: `${Math.max(2, pct)}%`,
                        backgroundColor: CHART_COLORS[idx % CHART_COLORS.length],
                      }}
                    />
                  </div>
                </div>
              );
            })}
          </div>

          <div className="mt-4 grid grid-cols-1 items-center gap-2 border-t border-slate-100 pt-3 sm:grid-cols-2 dark:border-white/10">
            <div className="relative h-40">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={stats.byAsuransi}
                    dataKey="count"
                    nameKey="name"
                    innerRadius={38}
                    outerRadius={58}
                    paddingAngle={2}
                  >
                    {stats.byAsuransi.map((entry, idx) => (
                      <Cell key={entry.name} fill={CHART_COLORS[idx % CHART_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
              <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                <span className="font-mono text-base font-bold tabular-nums text-slate-900 dark:text-white">
                  {totalAsurCount}
                </span>
                <span className="text-[9px] uppercase tracking-wider text-slate-400">Total</span>
              </div>
            </div>
            <div className="space-y-1 text-[11px]">
              <p className="mb-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                Asuransi / Penjamin
              </p>
              {stats.byAsuransi.slice(0, 5).map((a, idx) => {
                const pct = totalAsurCount > 0 ? (a.count / totalAsurCount) * 100 : 0;
                return (
                  <div key={a.name} className="flex items-center justify-between gap-2">
                    <span className="flex items-center gap-1.5 truncate text-slate-700 dark:text-slate-200">
                      <span
                        className="h-2 w-2 shrink-0 rounded-sm"
                        style={{ backgroundColor: CHART_COLORS[idx % CHART_COLORS.length] }}
                      />
                      {a.name}
                    </span>
                    <span className="shrink-0 font-mono tabular-nums text-slate-800 dark:text-slate-100">
                      {a.count} ({pct.toFixed(0)}%)
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* 6 SKP Summary with sumber */}
        <div className="rounded-2xl border border-emerald-900/10 bg-white p-4 dark:border-white/10 dark:bg-[#0D1A15]">
          <h4 className="mb-3 text-sm font-bold text-slate-900 dark:text-white">
            Capaian 6 Sasaran Keselamatan Pasien (SKP)
          </h4>
          <div className="space-y-2.5">
            {stats.skpSummary.map((s) => (
              <div key={s.kode}>
                <div className="flex items-center justify-between text-xs">
                  <span className="truncate font-medium text-slate-700 dark:text-slate-200">
                    <span className="mr-1.5 font-mono font-bold text-[#064E3B] dark:text-emerald-300">
                      {s.kode}
                    </span>
                    {s.label}
                  </span>
                  <span className="ml-2 shrink-0 font-mono text-[11px] font-bold tabular-nums text-slate-800 dark:text-slate-100">
                    {formatPctTdd(s.pct)}
                  </span>
                </div>
                <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-white/10">
                  <div
                    className="h-full rounded-full bg-[#15803D] transition-all"
                    style={{ width: `${s.pct ?? 0}%` }}
                  />
                </div>
                <p className="mt-0.5 font-mono text-[10px] text-slate-400">
                  {s.num}/{s.den} obs · {s.sumber}
                </p>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Full Sortable Table: Rekap Seluruh Jenis Pemeriksaan Lab (Per Instalasi) */}
      <div className="overflow-hidden rounded-2xl border border-emerald-900/10 bg-white dark:border-white/10 dark:bg-[#0D1A15]">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-4 py-3 dark:border-white/10">
          <div>
            <h4 className="text-sm font-bold text-slate-900 dark:text-white">
              Rekap Seluruh Jenis Pemeriksaan Lab — Per Instalasi ({stats.periodeLabel})
            </h4>
            <p className="mt-0.5 font-mono text-[11px] tabular-nums text-slate-500 dark:text-slate-400">
              {filteredTests.length} jenis pemeriksaan · Total {testTotals.jml.toLocaleString('id-ID')} item
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-slate-400" />
              <input
                value={testSearch}
                onChange={(e) => setTestSearch(e.target.value)}
                placeholder="Cari pemeriksaan / kategori..."
                className="w-56 rounded-lg border border-slate-200 bg-white py-1.5 pl-8 pr-2.5 text-xs dark:border-white/10 dark:bg-[#09130F] dark:text-slate-100"
              />
            </div>
            <button
              type="button"
              onClick={exportAllTestsCsv}
              className="whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 rounded-lg border border-emerald-700/25 bg-emerald-50 px-2.5 py-1.5 text-[11px] font-semibold text-[#064E3B] hover:bg-emerald-100 dark:border-emerald-500/30 dark:bg-emerald-950/40 dark:text-emerald-200"
            >
              <Download className="h-3.5 w-3.5" /> CSV
            </button>
          </div>
        </div>
        <div className="max-h-96 overflow-auto">
          <table className="w-full min-w-[700px] text-left text-xs">
            <thead className="sticky top-0 bg-emerald-50 text-[11px] uppercase tracking-wider text-[#064E3B] dark:bg-emerald-950 dark:text-emerald-200">
              <tr>
                <th className="w-10 px-3 py-2.5 text-center">#</th>
                <th className="px-3 py-2.5">
                  <button type="button" onClick={() => toggleTestSort('nama')} className="inline-flex items-center gap-1 font-bold hover:underline">
                    Nama Pemeriksaan <ArrowUpDown className="h-3 w-3" />
                  </button>
                </th>
                <th className="px-3 py-2.5">
                  <button type="button" onClick={() => toggleTestSort('kategori')} className="inline-flex items-center gap-1 font-bold hover:underline">
                    Kategori <ArrowUpDown className="h-3 w-3" />
                  </button>
                </th>
                <th className="px-2.5 py-2.5 text-center">
                  <button type="button" onClick={() => toggleTestSort('rawatJalan')} className="inline-flex items-center gap-1 font-bold hover:underline">
                    Rawat Jalan <ArrowUpDown className="h-3 w-3" />
                  </button>
                </th>
                <th className="px-2.5 py-2.5 text-center">
                  <button type="button" onClick={() => toggleTestSort('rawatDarurat')} className="inline-flex items-center gap-1 font-bold hover:underline">
                    Rawat Darurat <ArrowUpDown className="h-3 w-3" />
                  </button>
                </th>
                <th className="px-2.5 py-2.5 text-center">
                  <button type="button" onClick={() => toggleTestSort('rawatInap')} className="inline-flex items-center gap-1 font-bold hover:underline">
                    Rawat Inap <ArrowUpDown className="h-3 w-3" />
                  </button>
                </th>
                <th className="px-3 py-2.5 text-center">
                  <button type="button" onClick={() => toggleTestSort('jumlah')} className="inline-flex items-center gap-1 font-bold hover:underline">
                    Jumlah <ArrowUpDown className="h-3 w-3" />
                  </button>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-white/5">
              {filteredTests.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-xs text-slate-400">
                    Tidak ada data pemeriksaan pada periode ini.
                  </td>
                </tr>
              ) : (
                filteredTests.map((t, idx) => (
                  <tr key={t.nama} className="hover:bg-emerald-50/30 dark:hover:bg-white/[0.03]">
                    <td className="px-3 py-1.5 text-center font-mono text-[10px] text-slate-400">{idx + 1}</td>
                    <td className="px-3 py-1.5 font-medium text-slate-800 dark:text-slate-100">
                      {t.nama}
                      {t.isRujukan && (
                        <span className="ml-1.5 text-[10px] font-semibold text-amber-600 dark:text-amber-400">
                          · Rujukan
                        </span>
                      )}
                    </td>
                    <td className="px-3 py-1.5 text-[11px] text-slate-500 dark:text-slate-400">{t.kategori}</td>
                    <td className="px-2.5 py-1.5 text-center font-mono tabular-nums">{t.rawatJalan}</td>
                    <td className="px-2.5 py-1.5 text-center font-mono tabular-nums">{t.rawatDarurat}</td>
                    <td className="px-2.5 py-1.5 text-center font-mono tabular-nums">{t.rawatInap}</td>
                    <td className="px-3 py-1.5 text-center font-mono font-bold tabular-nums text-[#064E3B] dark:text-emerald-300">
                      {t.jumlah}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
            {filteredTests.length > 0 && (
              <tfoot className="sticky bottom-0 bg-slate-50 font-mono text-[11px] font-bold tabular-nums dark:bg-[#09130F]">
                <tr>
                  <td colSpan={3} className="px-3 py-2 font-sans text-slate-800 dark:text-slate-100">
                    TOTAL ({filteredTests.length} jenis)
                  </td>
                  <td className="px-2.5 py-2 text-center">{testTotals.rj}</td>
                  <td className="px-2.5 py-2 text-center">{testTotals.rd}</td>
                  <td className="px-2.5 py-2 text-center">{testTotals.ri}</td>
                  <td className="px-3 py-2 text-center text-[#064E3B] dark:text-emerald-300">{testTotals.jml}</td>
                </tr>
              </tfoot>
            )}
          </table>
        </div>
      </div>
    </div>
  );
}
