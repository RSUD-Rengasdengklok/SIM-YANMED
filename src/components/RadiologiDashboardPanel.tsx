import { useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  LabelList,
  Legend,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  Clock,
  Layers,
  Wallet,
} from 'lucide-react';
import type { AnalyticsSummary } from '../shared/types';
import { ASAL_PASIEN_DEFAULT, JAMINAN_DEFAULT } from '../shared/unitsData';
import { formatPct } from '../shared/dateUtils';
import { formatRupiah, formatRupiahCompact } from '../shared/radiologi';

interface RadiologiDashboardPanelProps {
  analytics: AnalyticsSummary;
  darkMode: boolean;
  onOpenQueue: () => void;
}

type RecapTab = 'shift' | 'usia' | 'gender' | 'jaminan' | 'asal' | 'pendapatan' | 'exams';

const CHART_PALETTE = [
  '#15803D',
  '#1D4ED8',
  '#D97706',
  '#7C3AED',
  '#0D9488',
  '#DC2626',
  '#4F46E5',
  '#EA580C',
  '#475569',
];

const SHIFT_KEYS = ['SIF 1', 'SIF 2', 'SIF 3'] as const;
const USIA_KEYS = ['Balita', 'Anak', 'Dewasa', 'Lansia'] as const;
const GENDER_KEYS = ['Laki-laki', 'Perempuan'] as const;

export function RadiologiDashboardPanel({
  analytics,
  darkMode,
  onOpenQueue,
}: RadiologiDashboardPanelProps) {
  const [dailyMode, setDailyMode] = useState<'total' | 'shift'>('total');
  const [recapTab, setRecapTab] = useState<RecapTab>('shift');

  const { kpi, targets, monthlyBreakdown, annualQualitySummary, annualYear, dailyTrend } = analytics;

  const axisColor = darkMode ? '#9BB2A5' : '#55695E';
  const gridColor = darkMode ? '#1E3129' : '#E6EFE9';
  const tooltipStyle = {
    backgroundColor: darkMode ? '#111D18' : '#FFFFFF',
    borderColor: darkMode ? '#243B31' : '#DCE7DF',
    borderRadius: '12px',
    fontSize: '12px',
    color: darkMode ? '#FFFFFF' : '#0F1E17',
  };

  const dailyStats = useMemo(() => {
    if (!dailyTrend.length) return { avg: 0, peakVal: 0, peakLabel: '-' };
    const total = dailyTrend.reduce((acc, d) => acc + d.total, 0);
    const avg = Math.round((total / dailyTrend.length) * 10) / 10;
    let peak = dailyTrend[0];
    for (const d of dailyTrend) {
      if (d.total > peak.total) peak = d;
    }
    return { avg, peakVal: peak.total, peakLabel: peak.label };
  }, [dailyTrend]);

  const jaminanKeys = useMemo(() => {
    const set = new Set<string>(JAMINAN_DEFAULT);
    monthlyBreakdown.forEach((m) => Object.keys(m.byJaminan || {}).forEach((k) => set.add(k)));
    Object.keys(analytics.byJaminan || {}).forEach((k) => set.add(k));
    return Array.from(set);
  }, [monthlyBreakdown, analytics.byJaminan]);

  const asalKeys = useMemo(() => {
    const set = new Set<string>(ASAL_PASIEN_DEFAULT);
    monthlyBreakdown.forEach((m) => Object.keys(m.byAsal || {}).forEach((k) => set.add(k)));
    Object.keys(analytics.byAsal || {}).forEach((k) => set.add(k));
    return Array.from(set);
  }, [monthlyBreakdown, analytics.byAsal]);

  const monthlyShiftData = useMemo(
    () =>
      monthlyBreakdown.map((m) => ({
        bulan: m.shortLabel,
        'SIF 1': m.byShift['SIF 1'] || 0,
        'SIF 2': m.byShift['SIF 2'] || 0,
        'SIF 3': m.byShift['SIF 3'] || 0,
      })),
    [monthlyBreakdown]
  );

  const monthlyUsiaData = useMemo(
    () =>
      monthlyBreakdown.map((m) => ({
        bulan: m.shortLabel,
        Balita: m.byUsia.Balita || 0,
        Anak: m.byUsia.Anak || 0,
        Dewasa: m.byUsia.Dewasa || 0,
        Lansia: m.byUsia.Lansia || 0,
      })),
    [monthlyBreakdown]
  );

  const monthlyGenderData = useMemo(
    () =>
      monthlyBreakdown.map((m) => ({
        bulan: m.shortLabel,
        'Laki-laki': m.byGender['Laki-laki'] || 0,
        Perempuan: m.byGender.Perempuan || 0,
      })),
    [monthlyBreakdown]
  );

  const monthlyJaminanData = useMemo(
    () =>
      monthlyBreakdown.map((m) => {
        const row: Record<string, string | number> = { bulan: m.shortLabel };
        jaminanKeys.forEach((k) => {
          row[k] = m.byJaminan?.[k] || 0;
        });
        return row;
      }),
    [monthlyBreakdown, jaminanKeys]
  );

  const monthlyAsalData = useMemo(
    () =>
      monthlyBreakdown.map((m) => {
        const row: Record<string, string | number> = { bulan: m.shortLabel };
        asalKeys.forEach((k) => {
          row[k] = m.byAsal?.[k] || 0;
        });
        return row;
      }),
    [monthlyBreakdown, asalKeys]
  );

  const statusColorClass = (status: 'TERCAPAI' | 'EVALUASI') =>
    status === 'TERCAPAI'
      ? 'text-[#1D4ED8] dark:text-blue-400 font-bold'
      : 'text-[#DC2626] dark:text-red-400 font-bold';

  const statusCellBg = (status: 'TERCAPAI' | 'EVALUASI', hasData: boolean) => {
    if (!hasData) return 'text-[#789083] dark:text-[#6B8275]';
    return status === 'TERCAPAI'
      ? 'bg-blue-50/80 dark:bg-blue-950/35 text-[#1D4ED8] dark:text-blue-300 font-bold'
      : 'bg-red-50/80 dark:bg-red-950/35 text-[#DC2626] dark:text-red-300 font-bold';
  };

  const monthlyRevenueData = useMemo(
    () =>
      monthlyBreakdown.map((m) => ({
        bulan: m.shortLabel,
        pendapatan: m.pendapatan || 0,
        label: (m.pendapatan || 0) > 0 ? formatRupiahCompact(m.pendapatan || 0) : '',
      })),
    [monthlyBreakdown]
  );

  const toRevEntries = (src: unknown): Array<[string, number]> => {
    if (!src) return [];
    if (Array.isArray(src)) {
      return src
        .map((item) => {
          if (item && typeof item === 'object' && 'name' in item && 'value' in item) {
            return [String((item as { name: unknown }).name), Number((item as { value: unknown }).value) || 0] as [string, number];
          }
          return null;
        })
        .filter((x): x is [string, number] => Boolean(x))
        .sort((a, b) => b[1] - a[1]);
    }
    if (typeof src === 'object') {
      return Object.entries(src as Record<string, unknown>)
        .map(([k, v]) => [k, Number(v) || 0] as [string, number])
        .sort((a, b) => b[1] - a[1]);
    }
    return [];
  };

  const revenueByModEntries = useMemo(
    () => toRevEntries(analytics.pendapatanByModalitas),
    [analytics.pendapatanByModalitas]
  );

  const revenueByJaminanEntries = useMemo(
    () => toRevEntries(analytics.pendapatanByJaminan),
    [analytics.pendapatanByJaminan]
  );

  const totalPeriodRevenue = kpi.totalPendapatan || 0;
  const totalAnnualRevenue = annualQualitySummary.totalPendapatan || 0;
  const totalExamRevenue = useMemo(
    () => analytics.allActiveExams.reduce((acc, e) => acc + (e.pendapatan || 0), 0),
    [analytics.allActiveExams]
  );

  return (
    <div className="space-y-6">
      {/* 5 KPI Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-4">
        <div className="rounded-2xl bg-white dark:bg-[#111D18] border border-[#DCE7DF] dark:border-[#1E3129] p-5 flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-[#55695E] dark:text-[#9BB2A5]">
              Total Pemeriksaan
            </span>
            <Activity className="w-4 h-4 text-[#15803D] dark:text-[#34D399]" />
          </div>
          <div>
            <p className="text-2xl font-extrabold font-mono tabular-nums text-[#0F1E17] dark:text-white">
              {kpi.totalKunjungan}
            </p>
            <p className="text-[11px] text-[#55695E] dark:text-[#9BB2A5] mt-1">
              Pasien unit RAD periode terpilih
            </p>
          </div>
        </div>

        <div className="rounded-2xl bg-white dark:bg-[#111D18] border border-[#DCE7DF] dark:border-[#1E3129] p-5 flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-[#55695E] dark:text-[#9BB2A5]">
              Waktu Tunggu Thorax &le;{targets.thoraxMaxMinutes} mnt
            </span>
            <Clock className="w-4 h-4 text-[#1D4ED8] dark:text-blue-400" />
          </div>
          <div>
            <p className={`text-2xl font-extrabold font-mono tabular-nums ${statusColorClass(kpi.thoraxStatus)}`}>
              {formatPct(kpi.capaianThorax)}
            </p>
            <p className="text-[11px] text-[#55695E] dark:text-[#9BB2A5] mt-1">
              {kpi.thoraxSesuai}/{kpi.thoraxTotal} sesuai · Target &ge;{targets.thoraxTargetPercent}% ·{' '}
              <span className={statusColorClass(kpi.thoraxStatus)}>{kpi.thoraxStatus}</span>
            </p>
          </div>
        </div>

        <div className="rounded-2xl bg-white dark:bg-[#111D18] border border-[#DCE7DF] dark:border-[#1E3129] p-5 flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-[#55695E] dark:text-[#9BB2A5]">
              Angka Reject Film
            </span>
            <AlertTriangle className="w-4 h-4 text-[#DC2626] dark:text-red-400" />
          </div>
          <div>
            <p className={`text-2xl font-extrabold font-mono tabular-nums ${statusColorClass(kpi.rejectStatus)}`}>
              {formatPct(kpi.angkaReject)}
            </p>
            <p className="text-[11px] text-[#55695E] dark:text-[#9BB2A5] mt-1">
              {kpi.totalFilmReject} reject / {kpi.totalFilmTerpakai + kpi.totalFilmReject} lbr · Maks &le;{targets.rejectMaxPercent}% ·{' '}
              <span className={statusColorClass(kpi.rejectStatus)}>{kpi.rejectStatus}</span>
            </p>
          </div>
        </div>

        <div className="rounded-2xl bg-white dark:bg-[#111D18] border border-[#DCE7DF] dark:border-[#1E3129] p-5 flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-[#55695E] dark:text-[#9BB2A5]">
              Antrean Ekspertise
            </span>
            <Layers className="w-4 h-4 text-amber-600 dark:text-amber-400" />
          </div>
          <div className="flex items-end justify-between gap-3">
            <div>
              <p className="text-2xl font-extrabold font-mono tabular-nums text-[#0F1E17] dark:text-white">
                {kpi.menungguVerifikasi}
              </p>
              <p className="text-[11px] text-[#55695E] dark:text-[#9BB2A5] mt-1">
                Menunggu bacaan Sp.Rad
              </p>
            </div>
            <button
              type="button"
              onClick={onOpenQueue}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[#E8F5EC] dark:bg-[#163125] hover:bg-[#15803D] text-[#15803D] dark:text-[#34D399] hover:text-white text-[11px] font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              Buka Antrean
              <ArrowRight className="w-3 h-3" />
            </button>
          </div>
        </div>

        <div className="rounded-2xl bg-[#ECFDF5] dark:bg-[#10251C] border border-[#A7F3D0] dark:border-[#1F4A38] p-5 flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-[#065F46] dark:text-emerald-300">
              Total Pendapatan
            </span>
            <Wallet className="w-4 h-4 text-[#059669] dark:text-[#34D399]" />
          </div>
          <div>
            <p className="text-lg sm:text-xl font-extrabold font-mono tabular-nums text-[#064E3B] dark:text-emerald-200 leading-tight">
              {formatRupiah(totalPeriodRevenue)}
            </p>
            <p className="text-[11px] text-[#065F46]/80 dark:text-emerald-300/80 mt-1">
              Rata-rata: <span className="font-mono font-bold">{formatRupiah(kpi.rataTarif || 0)}</span> / tind.
            </p>
          </div>
        </div>
      </div>

      {/* Revenue Monthly Chart + Modality/Jaminan Breakdown */}
      <section className="space-y-4">
        <div className="rounded-2xl bg-white dark:bg-[#111D18] border border-[#DCE7DF] dark:border-[#1E3129] p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-[#0F1E17] dark:text-white">
                Tren Total Pendapatan Radiologi Bulanan ({annualYear})
              </h3>
              <p className="text-[11px] text-[#55695E] dark:text-[#9BB2A5]">
                Basis 260 tarif resmi Perda Kab. Karawang No. 6 Tahun 2025 (+ alias transaksi lama)
              </p>
            </div>
            <div className="px-3 py-1.5 rounded-xl bg-[#ECFDF5] dark:bg-[#10251C] border border-[#A7F3D0] dark:border-[#1F4A38] text-xs font-bold font-mono text-[#065F46] dark:text-[#34D399] self-start sm:self-auto whitespace-nowrap">
              Total {annualYear}: {formatRupiah(totalAnnualRevenue)}
            </div>
          </div>

          <div className="h-[260px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={monthlyRevenueData} margin={{ top: 22, right: 12, left: 6, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
                <XAxis dataKey="bulan" tick={{ fill: axisColor, fontSize: 11 }} axisLine={false} tickLine={false} />
                <YAxis
                  tick={{ fill: axisColor, fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(v) => formatRupiahCompact(Number(v || 0))}
                />
                <Tooltip
                  contentStyle={tooltipStyle}
                  formatter={(v) => [formatRupiah(Number(v || 0)), 'Pendapatan']}
                />
                <Bar dataKey="pendapatan" name="Pendapatan (Rp)" fill="#059669" radius={[6, 6, 0, 0]}>
                  <LabelList
                    dataKey="label"
                    position="top"
                    fill={darkMode ? '#6EE7B7' : '#065F46'}
                    fontSize={10}
                    fontWeight={700}
                  />
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="rounded-2xl bg-white dark:bg-[#111D18] border border-[#DCE7DF] dark:border-[#1E3129] p-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h4 className="text-sm font-bold text-[#0F1E17] dark:text-white">
                Pendapatan per Modalitas
              </h4>
              <span className="text-[11px] font-mono text-[#55695E] dark:text-[#9BB2A5]">
                Periode terpilih
              </span>
            </div>
            {revenueByModEntries.length === 0 ? (
              <p className="text-xs text-[#55695E] dark:text-[#9BB2A5] py-4 text-center">
                Belum ada transaksi pendapatan pada periode ini.
              </p>
            ) : (
              <div className="space-y-3">
                {revenueByModEntries.map(([name, val], idx) => {
                  const pct = totalPeriodRevenue > 0 ? (val / totalPeriodRevenue) * 100 : 0;
                  return (
                    <div key={name} className="space-y-1">
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-medium text-[#0F1E17] dark:text-white truncate">{name}</span>
                        <span className="font-mono tabular-nums font-bold text-[#065F46] dark:text-[#34D399] whitespace-nowrap">
                          {formatRupiah(val)}{' '}
                          <span className="text-[10px] font-normal text-[#55695E] dark:text-[#9BB2A5]">
                            ({pct.toFixed(1)}%)
                          </span>
                        </span>
                      </div>
                      <div className="h-2 rounded-full bg-[#EEF3F0] dark:bg-[#1D2F27] overflow-hidden">
                        <div
                          className="h-full rounded-full transition-all"
                          style={{
                            width: `${Math.min(100, pct)}%`,
                            backgroundColor: CHART_PALETTE[idx % CHART_PALETTE.length],
                          }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="rounded-2xl bg-white dark:bg-[#111D18] border border-[#DCE7DF] dark:border-[#1E3129] p-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h4 className="text-sm font-bold text-[#0F1E17] dark:text-white">
                Pendapatan per Jenis Jaminan
              </h4>
              <span className="text-[11px] font-mono text-[#55695E] dark:text-[#9BB2A5]">
                Periode terpilih
              </span>
            </div>
            {revenueByJaminanEntries.length === 0 ? (
              <p className="text-xs text-[#55695E] dark:text-[#9BB2A5] py-4 text-center">
                Belum ada transaksi pendapatan pada periode ini.
              </p>
            ) : (
              <div className="space-y-3">
                {revenueByJaminanEntries.map(([name, val], idx) => {
                  const pct = totalPeriodRevenue > 0 ? (val / totalPeriodRevenue) * 100 : 0;
                  return (
                    <div key={name} className="space-y-1">
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-medium text-[#0F1E17] dark:text-white truncate">{name}</span>
                        <span className="font-mono tabular-nums font-bold text-[#1D4ED8] dark:text-blue-400 whitespace-nowrap">
                          {formatRupiah(val)}{' '}
                          <span className="text-[10px] font-normal text-[#55695E] dark:text-[#9BB2A5]">
                            ({pct.toFixed(1)}%)
                          </span>
                        </span>
                      </div>
                      <div className="h-2 rounded-full bg-[#EEF3F0] dark:bg-[#1D2F27] overflow-hidden">
                        <div
                          className="h-full rounded-full transition-all"
                          style={{
                            width: `${Math.min(100, pct)}%`,
                            backgroundColor: CHART_PALETTE[(idx + 1) % CHART_PALETTE.length],
                          }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Daily Visit Trend Chart */}
      <section className="rounded-2xl bg-white dark:bg-[#111D18] border border-[#DCE7DF] dark:border-[#1E3129] p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-bold text-[#0F1E17] dark:text-white">
              Tren Kunjungan Pasien Harian (Deteksi Lonjakan)
            </h3>
            <p className="text-xs text-[#55695E] dark:text-[#9BB2A5] mt-0.5">
              Rata-rata:{' '}
              <span className="font-mono font-bold text-[#0F1E17] dark:text-white">{dailyStats.avg}</span> pasien/hari
              {' · '}Puncak:{' '}
              <span className="font-mono font-bold text-[#15803D] dark:text-[#34D399]">
                {dailyStats.peakVal}
              </span>{' '}
              ({dailyStats.peakLabel})
            </p>
          </div>

          <div className="inline-flex items-center bg-[#F3F6F4] dark:bg-[#0B1410] p-1 rounded-xl border border-[#DCE7DF] dark:border-[#1E3129] self-start sm:self-auto">
            <button
              type="button"
              onClick={() => setDailyMode('total')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                dailyMode === 'total'
                  ? 'bg-white dark:bg-[#182922] text-[#15803D] dark:text-[#34D399] shadow-xs'
                  : 'text-[#55695E] dark:text-[#9BB2A5]'
              }`}
            >
              Total Harian
            </button>
            <button
              type="button"
              onClick={() => setDailyMode('shift')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                dailyMode === 'shift'
                  ? 'bg-white dark:bg-[#182922] text-[#15803D] dark:text-[#34D399] shadow-xs'
                  : 'text-[#55695E] dark:text-[#9BB2A5]'
              }`}
            >
              Rincian SIF 1–3
            </button>
          </div>
        </div>

        <div className="h-[260px] w-full">
          {dailyTrend.length === 0 ? (
            <div className="h-full flex items-center justify-center text-xs text-[#55695E] dark:text-[#9BB2A5]">
              Belum ada data kunjungan harian pada periode ini.
            </div>
          ) : dailyMode === 'total' ? (
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={dailyTrend} margin={{ top: 10, right: 12, left: -14, bottom: 0 }}>
                <defs>
                  <linearGradient id="radDailyGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#15803D" stopOpacity={0.28} />
                    <stop offset="95%" stopColor="#15803D" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
                <XAxis dataKey="label" tick={{ fill: axisColor, fontSize: 11 }} axisLine={false} tickLine={false} />
                <YAxis allowDecimals={false} tick={{ fill: axisColor, fontSize: 11 }} axisLine={false} tickLine={false} />
                <Tooltip contentStyle={tooltipStyle} />
                <ReferenceLine
                  y={dailyStats.avg}
                  stroke="#D97706"
                  strokeDasharray="4 4"
                  label={{ value: `Rata2 ${dailyStats.avg}`, position: 'insideTopRight', fill: '#D97706', fontSize: 10 }}
                />
                <Area
                  type="monotone"
                  dataKey="total"
                  name="Total Pasien"
                  stroke="#15803D"
                  strokeWidth={2.2}
                  fill="url(#radDailyGrad)"
                />
              </AreaChart>
            </ResponsiveContainer>
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={dailyTrend} margin={{ top: 10, right: 12, left: -14, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
                <XAxis dataKey="label" tick={{ fill: axisColor, fontSize: 11 }} axisLine={false} tickLine={false} />
                <YAxis allowDecimals={false} tick={{ fill: axisColor, fontSize: 11 }} axisLine={false} tickLine={false} />
                <Tooltip contentStyle={tooltipStyle} />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Bar dataKey="sif1" name="SIF 1" stackId="a" fill="#15803D" radius={[0, 0, 0, 0]} />
                <Bar dataKey="sif2" name="SIF 2" stackId="a" fill="#1D4ED8" radius={[0, 0, 0, 0]} />
                <Bar dataKey="sif3" name="SIF 3" stackId="a" fill="#D97706" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>
      </section>

      {/* 2 Annual Quality Indicator Tables (12 Months) */}
      <section className="space-y-4">
        <div className="rounded-2xl bg-white dark:bg-[#111D18] border border-[#DCE7DF] dark:border-[#1E3129] overflow-hidden">
          <div className="px-5 py-3.5 border-b border-[#DCE7DF] dark:border-[#1E3129] flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-[#0F1E17] dark:text-white">
                Indikator Mutu 1: Waktu Tunggu Foto Thorax &le;{targets.thoraxMaxMinutes} Menit ({annualYear})
              </h3>
              <p className="text-[11px] text-[#55695E] dark:text-[#9BB2A5]">
                Standar capaian &ge;{targets.thoraxTargetPercent}% · Biru = TERCAPAI · Merah = EVALUASI
              </p>
            </div>
            <span className={`text-xs font-mono ${statusColorClass(annualQualitySummary.thoraxStatus)}`}>
              Tahunan: {formatPct(annualQualitySummary.capaianThorax)} ({annualQualitySummary.thoraxStatus})
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs border-collapse min-w-[920px]">
              <thead>
                <tr className="bg-[#F6FAF7] dark:bg-[#0D1713] border-b border-[#DCE7DF] dark:border-[#1E3129] text-[10px] font-bold uppercase tracking-wider text-[#55695E] dark:text-[#9BB2A5]">
                  <th className="py-2.5 px-3 text-center w-10">No</th>
                  <th className="py-2.5 px-3 text-left min-w-[180px]">Indikator</th>
                  {monthlyBreakdown.map((m) => (
                    <th key={m.bulanKey} className="py-2.5 px-2 text-center font-mono">
                      {m.shortLabel.toUpperCase()}
                    </th>
                  ))}
                  <th className="py-2.5 px-3 text-center font-mono">TOTAL</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EEF3F0] dark:divide-[#1D2F27] font-mono tabular-nums">
                <tr>
                  <td className="py-2 px-3 text-center text-[#55695E]">1</td>
                  <td className="py-2 px-3 font-sans font-medium text-[#0F1E17] dark:text-white">
                    Thorax Sesuai (&le;{targets.thoraxMaxMinutes} mnt)
                  </td>
                  {monthlyBreakdown.map((m) => (
                    <td key={m.bulanKey} className="py-2 px-2 text-center">{m.thoraxSesuai}</td>
                  ))}
                  <td className="py-2 px-3 text-center font-bold">{annualQualitySummary.thoraxSesuai}</td>
                </tr>
                <tr>
                  <td className="py-2 px-3 text-center text-[#55695E]">2</td>
                  <td className="py-2 px-3 font-sans font-medium text-[#0F1E17] dark:text-white">
                    Total Thorax Selesai
                  </td>
                  {monthlyBreakdown.map((m) => (
                    <td key={m.bulanKey} className="py-2 px-2 text-center">{m.thoraxTotal}</td>
                  ))}
                  <td className="py-2 px-3 text-center font-bold">{annualQualitySummary.thoraxTotal}</td>
                </tr>
                <tr>
                  <td className="py-2 px-3 text-center text-[#55695E]">3</td>
                  <td className="py-2 px-3 font-sans font-semibold text-[#0F1E17] dark:text-white">
                    Capaian (%) &amp; Status
                  </td>
                  {monthlyBreakdown.map((m) => (
                    <td
                      key={m.bulanKey}
                      className={`py-2 px-1.5 text-center ${statusCellBg(m.thoraxStatus, m.thoraxTotal > 0)}`}
                    >
                      <div>{m.thoraxTotal > 0 ? `${m.capaianThorax.toFixed(0)}%` : '-'}</div>
                      {m.thoraxTotal > 0 && (
                        <div className="text-[9px] font-sans tracking-tight mt-0.5">
                          {m.thoraxStatus}
                        </div>
                      )}
                    </td>
                  ))}
                  <td
                    className={`py-2 px-2 text-center ${statusCellBg(
                      annualQualitySummary.thoraxStatus,
                      annualQualitySummary.thoraxTotal > 0
                    )}`}
                  >
                    <div>{formatPct(annualQualitySummary.capaianThorax)}</div>
                    <div className="text-[9px] font-sans tracking-tight mt-0.5">
                      {annualQualitySummary.thoraxStatus}
                    </div>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>

        <div className="rounded-2xl bg-white dark:bg-[#111D18] border border-[#DCE7DF] dark:border-[#1E3129] overflow-hidden">
          <div className="px-5 py-3.5 border-b border-[#DCE7DF] dark:border-[#1E3129] flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-[#0F1E17] dark:text-white">
                Indikator Mutu 2: Angka Reject / Pengulangan Film ({annualYear})
              </h3>
              <p className="text-[11px] text-[#55695E] dark:text-[#9BB2A5]">
                Batas maksimal &le;{targets.rejectMaxPercent}% · Biru = TERCAPAI · Merah = EVALUASI
              </p>
            </div>
            <span className={`text-xs font-mono ${statusColorClass(annualQualitySummary.rejectStatus)}`}>
              Tahunan: {formatPct(annualQualitySummary.angkaReject)} ({annualQualitySummary.rejectStatus})
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs border-collapse min-w-[920px]">
              <thead>
                <tr className="bg-[#F6FAF7] dark:bg-[#0D1713] border-b border-[#DCE7DF] dark:border-[#1E3129] text-[10px] font-bold uppercase tracking-wider text-[#55695E] dark:text-[#9BB2A5]">
                  <th className="py-2.5 px-3 text-center w-10">No</th>
                  <th className="py-2.5 px-3 text-left min-w-[180px]">Indikator</th>
                  {monthlyBreakdown.map((m) => (
                    <th key={m.bulanKey} className="py-2.5 px-2 text-center font-mono">
                      {m.shortLabel.toUpperCase()}
                    </th>
                  ))}
                  <th className="py-2.5 px-3 text-center font-mono">TOTAL</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EEF3F0] dark:divide-[#1D2F27] font-mono tabular-nums">
                <tr>
                  <td className="py-2 px-3 text-center text-[#55695E]">1</td>
                  <td className="py-2 px-3 font-sans font-medium text-[#0F1E17] dark:text-white">
                    Jumlah Film Reject (lbr)
                  </td>
                  {monthlyBreakdown.map((m) => (
                    <td key={m.bulanKey} className="py-2 px-2 text-center">{m.filmReject}</td>
                  ))}
                  <td className="py-2 px-3 text-center font-bold">{annualQualitySummary.filmReject}</td>
                </tr>
                <tr>
                  <td className="py-2 px-3 text-center text-[#55695E]">2</td>
                  <td className="py-2 px-3 font-sans font-medium text-[#0F1E17] dark:text-white">
                    Total Film Terpakai + Reject
                  </td>
                  {monthlyBreakdown.map((m) => (
                    <td key={m.bulanKey} className="py-2 px-2 text-center">{m.filmTotal}</td>
                  ))}
                  <td className="py-2 px-3 text-center font-bold">{annualQualitySummary.filmTotal}</td>
                </tr>
                <tr>
                  <td className="py-2 px-3 text-center text-[#55695E]">3</td>
                  <td className="py-2 px-3 font-sans font-semibold text-[#0F1E17] dark:text-white">
                    Persentase Reject &amp; Status
                  </td>
                  {monthlyBreakdown.map((m) => (
                    <td
                      key={m.bulanKey}
                      className={`py-2 px-1.5 text-center ${statusCellBg(m.rejectStatus, m.filmTotal > 0)}`}
                    >
                      <div>{m.filmTotal > 0 ? `${m.angkaReject.toFixed(1)}%` : '-'}</div>
                      {m.filmTotal > 0 && (
                        <div className="text-[9px] font-sans tracking-tight mt-0.5">
                          {m.rejectStatus}
                        </div>
                      )}
                    </td>
                  ))}
                  <td
                    className={`py-2 px-2 text-center ${statusCellBg(
                      annualQualitySummary.rejectStatus,
                      annualQualitySummary.filmTotal > 0
                    )}`}
                  >
                    <div>{formatPct(annualQualitySummary.angkaReject)}</div>
                    <div className="text-[9px] font-sans tracking-tight mt-0.5">
                      {annualQualitySummary.rejectStatus}
                    </div>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* 2 Monthly Quality Trend Charts Side-by-Side */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="rounded-2xl bg-white dark:bg-[#111D18] border border-[#DCE7DF] dark:border-[#1E3129] p-5 space-y-3">
          <div>
            <h4 className="text-sm font-bold text-[#0F1E17] dark:text-white">
              Grafik Capaian Waktu Tunggu Thorax (%)
            </h4>
            <p className="text-[11px] text-[#55695E] dark:text-[#9BB2A5]">
              Garis putus merah = target minimal {targets.thoraxTargetPercent}%
            </p>
          </div>
          <div className="h-[220px]">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={monthlyBreakdown} margin={{ top: 10, right: 12, left: -14, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
                <XAxis dataKey="shortLabel" tick={{ fill: axisColor, fontSize: 11 }} axisLine={false} tickLine={false} />
                <YAxis domain={[0, 100]} tick={{ fill: axisColor, fontSize: 11 }} axisLine={false} tickLine={false} />
                <Tooltip contentStyle={tooltipStyle} formatter={(v) => [`${v}%`, 'Capaian Thorax']} />
                <ReferenceLine y={targets.thoraxTargetPercent} stroke="#DC2626" strokeDasharray="5 4" />
                <Line
                  type="monotone"
                  dataKey="capaianThorax"
                  name="Capaian (%)"
                  stroke="#1D4ED8"
                  strokeWidth={2.5}
                  dot={{ r: 3.5, fill: '#1D4ED8' }}
                  activeDot={{ r: 5 }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-2xl bg-white dark:bg-[#111D18] border border-[#DCE7DF] dark:border-[#1E3129] p-5 space-y-3">
          <div>
            <h4 className="text-sm font-bold text-[#0F1E17] dark:text-white">
              Grafik Angka Reject Film (%)
            </h4>
            <p className="text-[11px] text-[#55695E] dark:text-[#9BB2A5]">
              Garis putus merah = batas maksimal {targets.rejectMaxPercent}%
            </p>
          </div>
          <div className="h-[220px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={monthlyBreakdown} margin={{ top: 10, right: 12, left: -14, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
                <XAxis dataKey="shortLabel" tick={{ fill: axisColor, fontSize: 11 }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fill: axisColor, fontSize: 11 }} axisLine={false} tickLine={false} />
                <Tooltip contentStyle={tooltipStyle} formatter={(v) => [`${v}%`, 'Angka Reject']} />
                <ReferenceLine y={targets.rejectMaxPercent} stroke="#DC2626" strokeDasharray="5 4" />
                <Bar dataKey="angkaReject" name="Reject (%)" radius={[4, 4, 0, 0]}>
                  {monthlyBreakdown.map((m) => (
                    <Cell
                      key={m.bulanKey}
                      fill={m.rejectStatus === 'TERCAPAI' ? '#1D4ED8' : '#DC2626'}
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* 5 Monthly Grouped Demographic Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="rounded-2xl bg-white dark:bg-[#111D18] border border-[#DCE7DF] dark:border-[#1E3129] p-5 space-y-3">
          <h4 className="text-sm font-bold text-[#0F1E17] dark:text-white">
            Distribusi Bulanan per SIF ({annualYear})
          </h4>
          <div className="h-[220px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={monthlyShiftData} margin={{ top: 8, right: 10, left: -16, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
                <XAxis dataKey="bulan" tick={{ fill: axisColor, fontSize: 11 }} axisLine={false} tickLine={false} />
                <YAxis allowDecimals={false} tick={{ fill: axisColor, fontSize: 11 }} axisLine={false} tickLine={false} />
                <Tooltip contentStyle={tooltipStyle} />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                {SHIFT_KEYS.map((k, i) => (
                  <Bar key={k} dataKey={k} fill={CHART_PALETTE[i]} radius={[3, 3, 0, 0]} />
                ))}
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-2xl bg-white dark:bg-[#111D18] border border-[#DCE7DF] dark:border-[#1E3129] p-5 space-y-3">
          <h4 className="text-sm font-bold text-[#0F1E17] dark:text-white">
            Distribusi Bulanan Kategori Usia ({annualYear})
          </h4>
          <div className="h-[220px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={monthlyUsiaData} margin={{ top: 8, right: 10, left: -16, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
                <XAxis dataKey="bulan" tick={{ fill: axisColor, fontSize: 11 }} axisLine={false} tickLine={false} />
                <YAxis allowDecimals={false} tick={{ fill: axisColor, fontSize: 11 }} axisLine={false} tickLine={false} />
                <Tooltip contentStyle={tooltipStyle} />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                {USIA_KEYS.map((k, i) => (
                  <Bar key={k} dataKey={k} fill={CHART_PALETTE[i]} radius={[3, 3, 0, 0]} />
                ))}
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-2xl bg-white dark:bg-[#111D18] border border-[#DCE7DF] dark:border-[#1E3129] p-5 space-y-3">
          <h4 className="text-sm font-bold text-[#0F1E17] dark:text-white">
            Distribusi Bulanan Jenis Kelamin ({annualYear})
          </h4>
          <div className="h-[220px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={monthlyGenderData} margin={{ top: 8, right: 10, left: -16, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
                <XAxis dataKey="bulan" tick={{ fill: axisColor, fontSize: 11 }} axisLine={false} tickLine={false} />
                <YAxis allowDecimals={false} tick={{ fill: axisColor, fontSize: 11 }} axisLine={false} tickLine={false} />
                <Tooltip contentStyle={tooltipStyle} />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Bar dataKey="Laki-laki" fill="#1D4ED8" radius={[3, 3, 0, 0]} />
                <Bar dataKey="Perempuan" fill="#DB2777" radius={[3, 3, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-2xl bg-white dark:bg-[#111D18] border border-[#DCE7DF] dark:border-[#1E3129] p-5 space-y-3">
          <h4 className="text-sm font-bold text-[#0F1E17] dark:text-white">
            Distribusi Bulanan Jenis Jaminan ({annualYear})
          </h4>
          <div className="h-[220px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={monthlyJaminanData} margin={{ top: 8, right: 10, left: -16, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
                <XAxis dataKey="bulan" tick={{ fill: axisColor, fontSize: 11 }} axisLine={false} tickLine={false} />
                <YAxis allowDecimals={false} tick={{ fill: axisColor, fontSize: 11 }} axisLine={false} tickLine={false} />
                <Tooltip contentStyle={tooltipStyle} />
                <Legend wrapperStyle={{ fontSize: 10 }} />
                {jaminanKeys.map((k, i) => (
                  <Bar key={k} dataKey={k} stackId="jam" fill={CHART_PALETTE[i % CHART_PALETTE.length]} />
                ))}
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      <div className="rounded-2xl bg-white dark:bg-[#111D18] border border-[#DCE7DF] dark:border-[#1E3129] p-5 space-y-3">
        <h4 className="text-sm font-bold text-[#0F1E17] dark:text-white">
          Distribusi Bulanan Asal Pasien ({annualYear})
        </h4>
        <div className="h-[250px]">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={monthlyAsalData} margin={{ top: 8, right: 10, left: -16, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
              <XAxis dataKey="bulan" tick={{ fill: axisColor, fontSize: 11 }} axisLine={false} tickLine={false} />
              <YAxis allowDecimals={false} tick={{ fill: axisColor, fontSize: 11 }} axisLine={false} tickLine={false} />
              <Tooltip contentStyle={tooltipStyle} />
              <Legend wrapperStyle={{ fontSize: 10 }} />
              {asalKeys.map((k, i) => (
                <Bar key={k} dataKey={k} stackId="asal" fill={CHART_PALETTE[i % CHART_PALETTE.length]} />
              ))}
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Complete Monthly Recap Table (6 Tabs) */}
      <section className="rounded-2xl bg-white dark:bg-[#111D18] border border-[#DCE7DF] dark:border-[#1E3129] overflow-hidden">
        <div className="px-5 py-4 border-b border-[#DCE7DF] dark:border-[#1E3129] flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-bold text-[#0F1E17] dark:text-white">
              Tabel Rekapan Bulanan Lengkap ({annualYear})
            </h3>
            <p className="text-[11px] text-[#55695E] dark:text-[#9BB2A5]">
              Rincian angka Januari–Desember untuk validasi laporan rapat mutu
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-1 p-1 rounded-xl bg-[#F3F6F4] dark:bg-[#0B1410] border border-[#DCE7DF] dark:border-[#1E3129]">
            {(
              [
                ['shift', 'SIF'],
                ['usia', 'Kategori Usia'],
                ['gender', 'Jenis Kelamin'],
                ['jaminan', 'Jaminan'],
                ['asal', 'Asal Pasien'],
                ['pendapatan', 'Pendapatan (Rp)'],
                ['exams', 'Pemeriksaan Aktif'],
              ] as const
            ).map(([k, lbl]) => (
              <button
                key={k}
                type="button"
                onClick={() => setRecapTab(k)}
                className={`px-2.5 py-1.5 rounded-lg text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  recapTab === k
                    ? 'bg-white dark:bg-[#182922] text-[#15803D] dark:text-[#34D399] shadow-xs'
                    : 'text-[#55695E] dark:text-[#9BB2A5]'
                }`}
              >
                {lbl}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto">
          {recapTab === 'pendapatan' ? (
            <table className="w-full text-xs border-collapse min-w-[1060px]">
              <thead>
                <tr className="bg-[#F6FAF7] dark:bg-[#0D1713] border-b border-[#DCE7DF] dark:border-[#1E3129] text-[10px] font-bold uppercase tracking-wider text-[#55695E] dark:text-[#9BB2A5]">
                  <th className="py-2.5 px-3 text-left min-w-[170px]">Komponen</th>
                  {monthlyBreakdown.map((m) => (
                    <th key={m.bulanKey} className="py-2.5 px-2 text-right font-mono">
                      {m.shortLabel.toUpperCase()}
                    </th>
                  ))}
                  <th className="py-2.5 px-3 text-right font-mono">TOTAL</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EEF3F0] dark:divide-[#1D2F27] font-mono tabular-nums">
                <tr className="hover:bg-[#F7FAF8] dark:hover:bg-[#15241D]">
                  <td className="py-2 px-3 font-sans font-medium text-[#0F1E17] dark:text-white">
                    Jumlah Tindakan
                  </td>
                  {monthlyBreakdown.map((m) => (
                    <td key={m.bulanKey} className="py-2 px-2 text-right">{m.total || '-'}</td>
                  ))}
                  <td className="py-2 px-3 text-right font-bold text-[#0F1E17] dark:text-white">
                    {monthlyBreakdown.reduce((s, m) => s + m.total, 0)}
                  </td>
                </tr>
                <tr className="bg-[#ECFDF5]/60 dark:bg-[#10251C]/60 font-semibold">
                  <td className="py-2.5 px-3 font-sans font-bold text-[#064E3B] dark:text-emerald-200">
                    Pendapatan (Rp)
                  </td>
                  {monthlyBreakdown.map((m) => (
                    <td key={m.bulanKey} className="py-2.5 px-2 text-right whitespace-nowrap text-[#065F46] dark:text-[#34D399]">
                      {(m.pendapatan || 0) > 0 ? formatRupiahCompact(m.pendapatan || 0) : '-'}
                    </td>
                  ))}
                  <td className="py-2.5 px-3 text-right whitespace-nowrap font-extrabold text-[#064E3B] dark:text-emerald-200">
                    {formatRupiah(totalAnnualRevenue)}
                  </td>
                </tr>
              </tbody>
            </table>
          ) : recapTab === 'exams' ? (
            <table className="w-full text-xs border-collapse min-w-[640px]">
              <thead>
                <tr className="bg-[#F6FAF7] dark:bg-[#0D1713] border-b border-[#DCE7DF] dark:border-[#1E3129] text-[10px] font-bold uppercase tracking-wider text-[#55695E] dark:text-[#9BB2A5]">
                  <th className="py-2.5 px-4 text-center w-12">No</th>
                  <th className="py-2.5 px-4 text-left">Jenis Pemeriksaan Aktif</th>
                  <th className="py-2.5 px-4 text-right whitespace-nowrap">Tarif Satuan</th>
                  <th className="py-2.5 px-4 text-right w-24">Jumlah</th>
                  <th className="py-2.5 px-4 text-right whitespace-nowrap">Total Pendapatan</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EEF3F0] dark:divide-[#1D2F27]">
                {analytics.allActiveExams.length > 0 ? (
                  <>
                    {analytics.allActiveExams.map((ex, i) => (
                      <tr key={ex.nama} className="hover:bg-[#F7FAF8] dark:hover:bg-[#15241D]">
                        <td className="py-2 px-4 text-center font-mono text-[#55695E]">{i + 1}</td>
                        <td className="py-2 px-4 font-medium text-[#0F1E17] dark:text-white">{ex.nama}</td>
                        <td className="py-2 px-4 text-right font-mono tabular-nums text-[#55695E] dark:text-[#9BB2A5] whitespace-nowrap">
                          {formatRupiah(ex.tarif || 0)}
                        </td>
                        <td className="py-2 px-4 text-right font-mono tabular-nums font-bold text-[#0F1E17] dark:text-white">
                          {ex.jumlah}
                        </td>
                        <td className="py-2 px-4 text-right font-mono tabular-nums font-bold text-[#065F46] dark:text-[#34D399] whitespace-nowrap">
                          {formatRupiah(ex.pendapatan || 0)}
                        </td>
                      </tr>
                    ))}
                    <tr className="bg-[#F6FAF7] dark:bg-[#0D1713] font-bold">
                      <td colSpan={3} className="py-2.5 px-4 text-right text-[#0F1E17] dark:text-white">
                        TOTAL PERIODE
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono tabular-nums text-[#0F1E17] dark:text-white">
                        {analytics.allActiveExams.reduce((s, e) => s + e.jumlah, 0)}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono tabular-nums text-[#065F46] dark:text-[#34D399] whitespace-nowrap">
                        {formatRupiah(totalExamRevenue)}
                      </td>
                    </tr>
                  </>
                ) : (
                  <tr>
                    <td colSpan={5} className="py-8 text-center text-[#55695E] dark:text-[#9BB2A5]">
                      Belum ada pemeriksaan pada periode terpilih.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          ) : (
            <MatrixRecapTable
              monthlyBreakdown={monthlyBreakdown}
              rows={
                recapTab === 'shift'
                  ? SHIFT_KEYS.map((k) => ({ label: k, getter: (m) => m.byShift[k] || 0 }))
                  : recapTab === 'usia'
                    ? USIA_KEYS.map((k) => ({ label: k, getter: (m) => m.byUsia[k] || 0 }))
                    : recapTab === 'gender'
                      ? GENDER_KEYS.map((k) => ({ label: k, getter: (m) => m.byGender[k] || 0 }))
                      : recapTab === 'jaminan'
                        ? jaminanKeys.map((k) => ({ label: k, getter: (m) => m.byJaminan?.[k] || 0 }))
                        : asalKeys.map((k) => ({ label: k, getter: (m) => m.byAsal?.[k] || 0 }))
              }
            />
          )}
        </div>
      </section>
    </div>
  );
}

function MatrixRecapTable({
  monthlyBreakdown,
  rows,
}: {
  monthlyBreakdown: AnalyticsSummary['monthlyBreakdown'];
  rows: Array<{ label: string; getter: (m: AnalyticsSummary['monthlyBreakdown'][number]) => number }>;
}) {
  const colTotals = monthlyBreakdown.map((m) => rows.reduce((s, r) => s + r.getter(m), 0));
  const grandTotal = colTotals.reduce((a, b) => a + b, 0);

  return (
    <table className="w-full text-xs border-collapse min-w-[900px]">
      <thead>
        <tr className="bg-[#F6FAF7] dark:bg-[#0D1713] border-b border-[#DCE7DF] dark:border-[#1E3129] text-[10px] font-bold uppercase tracking-wider text-[#55695E] dark:text-[#9BB2A5]">
          <th className="py-2.5 px-3 text-left min-w-[160px]">Kategori</th>
          {monthlyBreakdown.map((m) => (
            <th key={m.bulanKey} className="py-2.5 px-2 text-center font-mono">
              {m.shortLabel.toUpperCase()}
            </th>
          ))}
          <th className="py-2.5 px-3 text-right font-mono">TOTAL</th>
        </tr>
      </thead>
      <tbody className="divide-y divide-[#EEF3F0] dark:divide-[#1D2F27] font-mono tabular-nums">
        {rows.map((r) => {
          const vals = monthlyBreakdown.map((m) => r.getter(m));
          const sum = vals.reduce((a, b) => a + b, 0);
          return (
            <tr key={r.label} className="hover:bg-[#F7FAF8] dark:hover:bg-[#15241D]">
              <td className="py-2 px-3 font-sans font-medium text-[#0F1E17] dark:text-white">
                {r.label}
              </td>
              {vals.map((v, i) => (
                <td key={monthlyBreakdown[i].bulanKey} className="py-2 px-2 text-center">
                  {v || '-'}
                </td>
              ))}
              <td className="py-2 px-3 text-right font-bold text-[#0F1E17] dark:text-white">{sum}</td>
            </tr>
          );
        })}
        <tr className="bg-[#F6FAF7] dark:bg-[#0D1713] font-bold">
          <td className="py-2.5 px-3 font-sans text-[#0F1E17] dark:text-white">TOTAL</td>
          {colTotals.map((t, i) => (
            <td key={monthlyBreakdown[i].bulanKey} className="py-2.5 px-2 text-center text-[#15803D] dark:text-[#34D399]">
              {t}
            </td>
          ))}
          <td className="py-2.5 px-3 text-right text-[#15803D] dark:text-[#34D399]">{grandTotal}</td>
        </tr>
      </tbody>
    </table>
  );
}
