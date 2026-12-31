import { useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ComposedChart,
  LabelList,
  Legend,
  Line,
  Pie,
  PieChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Activity, AlertTriangle, Clock, FileCheck2, ShieldCheck, Stethoscope, Users } from 'lucide-react';
import type { RajalAnalyticsResult, RajalAnnualCategoryKey } from '../shared/types';
import { MONTH_SHORTS_ID } from '../shared/unitsData';

const SERIES_PALETTE = [
  '#064E3B',
  '#15803D',
  '#10B981',
  '#0284C7',
  '#D97706',
  '#7C3AED',
  '#E11D48',
  '#0D9488',
  '#6366F1',
  '#EA580C',
  '#64748B',
  '#84CC16',
];

const IKP_COLOR_MAP: Record<string, string> = {
  'Tidak Cedera': '#15803D',
  'Kondisi Potensial Cedera': '#D97706',
  'Kejadian Nyaris Cedera': '#EA580C',
  'Kejadian Tidak Cedera': '#EAB308',
  'Kejadian Tidak Diharapkan': '#E11D48',
  Sentinel: '#991B1B',
};

const ANNUAL_TABS: Array<{ key: RajalAnnualCategoryKey; label: string }> = [
  { key: 'poli', label: 'Poliklinik' },
  { key: 'dpjp', label: 'Dokter DPJP' },
  { key: 'ikp', label: 'Laporan IKP' },
  { key: 'jenis', label: 'Baru / Lama' },
  { key: 'caraDaftar', label: 'Cara Daftar' },
  { key: 'jaminan', label: 'Jaminan' },
  { key: 'gender', label: 'Gender' },
  { key: 'usia', label: 'Usia' },
  { key: 'disposisi', label: 'Disposisi' },
];

type ImuFilter = 'ALL' | 'WTRJ' | 'JAM_BUKA' | 'IDENTIFIKASI';

function fmtPct(v: number | null): string {
  return v === null ? '-' : `${v.toFixed(1)}%`;
}

function fmtMin(v: number | null): string {
  return v === null ? '-' : `${v.toFixed(1)} mnt`;
}

function metricTone(val: number | null, target: number): string {
  if (val === null) return 'text-[#55695E] dark:text-[#9BB2A5]';
  if (val >= target) return 'text-[#15803D] dark:text-emerald-400';
  if (val >= target - 15) return 'text-amber-600 dark:text-amber-400';
  return 'text-rose-600 dark:text-rose-400';
}

function imuStatus(val: number | null, target: number): { label: string; cls: string } {
  if (val === null) return { label: 'TDD', cls: 'text-slate-500 dark:text-slate-400' };
  if (val >= target) return { label: 'TERCAPAI', cls: 'text-sky-700 dark:text-sky-400' };
  return { label: 'EVALUASI', cls: 'text-rose-600 dark:text-rose-400' };
}

function renderImuStatusDot(target: number) {
  return (props: { cx?: number; cy?: number; value?: number | null; index?: number }) => {
    const { cx, cy, value, index } = props;
    if (cx === undefined || cy === undefined) return <g key={`dot-empty-${index ?? 0}`} />;
    const isNull = value === null || value === undefined;
    const fill = isNull ? '#94A3B8' : value >= target ? '#0284C7' : '#E11D48';
    return (
      <circle
        key={`dot-${index ?? 0}`}
        cx={cx}
        cy={cy}
        r={4.2}
        fill={fill}
        stroke="#FFFFFF"
        strokeWidth={1.6}
      />
    );
  };
}

function buildAnnualChartRows(
  matrix: { keys: string[]; counts: Record<string, number[]> },
  maxSeries = 8
) {
  // Pick top keys by annual total so stacked bar stays legible
  const ranked = [...matrix.keys]
    .map((k) => ({ key: k, total: (matrix.counts[k] || []).reduce((a, b) => a + b, 0) }))
    .sort((a, b) => b.total - a.total);
  const selectedKeys = ranked.filter((r) => r.total > 0).slice(0, maxSeries).map((r) => r.key);
  const activeKeys = selectedKeys.length > 0 ? selectedKeys : matrix.keys.slice(0, Math.min(4, matrix.keys.length));

  const rows = MONTH_SHORTS_ID.map((label, idx) => {
    const obj: Record<string, string | number> = { label };
    activeKeys.forEach((k) => {
      obj[k] = matrix.counts[k]?.[idx] ?? 0;
    });
    return obj;
  });

  return { activeKeys, rows };
}

export function RajalDashboardPanel({
  analytics,
  periodLabel,
}: {
  analytics: RajalAnalyticsResult;
  periodLabel: string;
}) {
  const [imuTab, setImuTab] = useState<ImuFilter>('ALL');
  const [dpjpTab, setDpjpTab] = useState<'rekap' | '12bulan'>('rekap');
  const [annualTab, setAnnualTab] = useState<RajalAnnualCategoryKey>('poli');

  const {
    kpi,
    clinicalStrip,
    monthlyMatrix,
    poliComparison,
    perDpjp,
    ikpSummary,
    annualSeries,
    jaminanBreakdown,
    penyebabLamaBreakdown,
    topDiagnosa,
    dailyCompliance,
    ikmAvg,
  } = analytics;

  const totalClosedDays = dailyCompliance.reduce((s, r) => s + r.closedDays, 0);
  const totalWorkDays = dailyCompliance.reduce((s, r) => s + r.totalWorkDays, 0);
  const tutupPoliPercent = totalWorkDays > 0 ? (totalClosedDays / totalWorkDays) * 100 : null;
  const pasienBaruPercent = kpi.totalKunjungan > 0 ? (kpi.pasienBaru / kpi.totalKunjungan) * 100 : null;
  const dpjpTotalAll = perDpjp.reduce((s, d) => s + d.total, 0);

  const kpiCards = [
    {
      label: 'Total Kunjungan',
      value: kpi.totalKunjungan.toLocaleString('id-ID'),
      sub: `Baru ${kpi.pasienBaru} · Lama ${kpi.pasienLama}`,
      target: '100% Terdata',
      status: kpi.totalKunjungan > 0 ? { label: 'AKTIF', cls: 'text-[#15803D] dark:text-emerald-400' } : { label: 'TDD', cls: 'text-amber-600 dark:text-amber-400' },
      valTone: 'text-[#0F1E17] dark:text-white',
      icon: Users,
    },
    {
      label: 'WTRJ ≤60 mnt (INM-05)',
      value: fmtPct(kpi.wtrjPercent),
      sub: `${kpi.wtrjNum}/${kpi.wtrjDen} pasien · Rata ${fmtMin(kpi.avgWtrjMenit)}`,
      target: 'Target ≥80%',
      status: imuStatus(kpi.wtrjPercent, 80),
      valTone: metricTone(kpi.wtrjPercent, 80),
      icon: Clock,
    },
    {
      label: 'Jam Buka Tepat Waktu',
      value: fmtPct(kpi.jamBukaPercent),
      sub: `${kpi.jamBukaNum}/${kpi.jamBukaDen} hari praktik`,
      target: 'Target 100%',
      status: imuStatus(kpi.jamBukaPercent, 100),
      valTone: metricTone(kpi.jamBukaPercent, 100),
      icon: Activity,
    },
    {
      label: 'Identifikasi Pasien (INM-03)',
      value: fmtPct(kpi.idPercent),
      sub: `${kpi.idNum}/${kpi.idDen} obs · Sampel min. ${kpi.idSampleTarget}`,
      target: 'Target 100%',
      status: imuStatus(kpi.idPercent, 100),
      valTone: metricTone(kpi.idPercent, 100),
      icon: ShieldCheck,
    },
  ];

  // 3 IMU Matrix Config
  const imuConfigs = useMemo(
    () => [
      {
        id: 'WTRJ' as const,
        code: 'INM-05 · IMPRS-09',
        title: '1. Waktu Tunggu Rawat Jalan (WTRJ) ≤ 60 Menit',
        target: 80,
        targetLabel: '≥ 80%',
        color: '#064E3B',
        points: monthlyMatrix.map((m) => ({
          label: m.label,
          num: m.wtrjNum,
          den: m.wtrjDen,
          pct: m.wtrjPercent,
        })),
      },
      {
        id: 'JAM_BUKA' as const,
        code: 'IMU-RJ-02',
        title: '2. Kesesuaian Jam Buka Poliklinik',
        target: 100,
        targetLabel: '100%',
        color: '#0284C7',
        points: monthlyMatrix.map((m) => ({
          label: m.label,
          num: m.jamBukaNum,
          den: m.jamBukaDen,
          pct: m.jamBukaPercent,
        })),
      },
      {
        id: 'IDENTIFIKASI' as const,
        code: 'INM-03 · IMPRS-01',
        title: '3. Kepatuhan Identifikasi Pasien',
        target: 100,
        targetLabel: '100%',
        color: '#15803D',
        points: monthlyMatrix.map((m) => ({
          label: m.label,
          num: m.idNum,
          den: m.idDen,
          pct: m.idPercent,
        })),
      },
    ],
    [monthlyMatrix]
  );

  const visibleImus = imuTab === 'ALL' ? imuConfigs : imuConfigs.filter((c) => c.id === imuTab);

  // Combo chart data (Volume + WTRJ %) with collision-avoidant label metadata
  const maxComboVol = Math.max(1, ...monthlyMatrix.map((m) => m.kunjungan));
  const comboMonthly = monthlyMatrix.map((m) => ({
    label: m.label,
    kunjungan: m.kunjungan,
    pasienBaru: m.pasienBaru,
    pasienLama: m.pasienLama,
    wtrjPercent: m.wtrjPercent,
    volNorm: (m.kunjungan / maxComboVol) * 100,
    collide:
      m.wtrjPercent !== null &&
      m.kunjungan > 0 &&
      Math.abs((m.kunjungan / maxComboVol) * 100 - m.wtrjPercent) < 12,
  }));

  // Poli visit chart data
  const poliVisitTotal = poliComparison.reduce((s, p) => s + p.kunjungan, 0);
  const poliBarData = poliComparison.map((p) => ({
    name: p.namaPoli.replace('Kebidanan & Kandungan (Obgyn)', 'Obgyn').replace('Medical Check Up (MCU)', 'MCU').replace('Penyakit Dalam', 'P. Dalam'),
    fullName: p.namaPoli,
    baru: p.pasienBaru,
    lama: p.pasienLama,
    total: p.kunjungan,
  }));

  // DPJP 12-month chart & table with row total
  const dpjpChart = useMemo(() => {
    const base = buildAnnualChartRows(annualSeries.dpjp, 8);
    const rows = base.rows.map((r) => {
      const total = base.activeKeys.reduce((s, k) => s + Number(r[k] || 0), 0);
      return { ...r, _total: total };
    });
    return { activeKeys: base.activeKeys, rows };
  }, [annualSeries.dpjp]);

  // 9-category active annual matrix
  const activeAnnualMatrix = annualSeries[annualTab];
  const activeAnnualChart = useMemo(
    () => buildAnnualChartRows(activeAnnualMatrix, 8),
    [activeAnnualMatrix]
  );

  // IKP 12-month chart & table (only show incident categories on grouped chart + full 6 rows in table)
  const ikpChartData = useMemo(
    () =>
      MONTH_SHORTS_ID.map((label, idx) => {
        const obj: Record<string, string | number> = { label };
        annualSeries.ikp.keys.forEach((k) => {
          obj[k] = annualSeries.ikp.counts[k]?.[idx] ?? 0;
        });
        return obj;
      }),
    [annualSeries.ikp]
  );

  const penyebabData = penyebabLamaBreakdown.slice(0, 6).map((item) => ({
    name: item.label.length > 26 ? `${item.label.slice(0, 26)}…` : item.label,
    fullName: item.label,
    count: item.count,
  }));

  const topDxData = topDiagnosa.slice(0, 10).map((item) => ({
    code: item.icd10,
    shortLabel: `${item.icd10} · ${item.diagnosa.length > 20 ? `${item.diagnosa.slice(0, 20)}…` : item.diagnosa}`,
    diagnosa: item.diagnosa,
    count: item.count,
  }));

  const jaminanTotal = jaminanBreakdown.reduce((s, j) => s + j.count, 0);
  const jaminanPieData = jaminanBreakdown.map((j, i) => ({
    name: j.label,
    value: j.count,
    pct: jaminanTotal > 0 ? (j.count / jaminanTotal) * 100 : 0,
    color: SERIES_PALETTE[i % SERIES_PALETTE.length],
  }));

  return (
    <div className="space-y-5">
      {/* 1. 4 Primary KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {kpiCards.map((card) => {
          const Icon = card.icon;
          return (
            <div
              key={card.label}
              className="rounded-2xl bg-white dark:bg-[#111D18] border border-[#DCE5DF] dark:border-[#243B31] p-4 flex flex-col justify-between gap-2"
            >
              <div className="flex items-start justify-between gap-2">
                <span className="text-xs font-semibold text-[#55695E] dark:text-[#9BB2A5]">
                  {card.label}
                </span>
                <Icon className="w-4 h-4 text-[#15803D] dark:text-emerald-400 shrink-0" />
              </div>
              <div className={`text-3xl font-extrabold font-mono tabular-nums tracking-tight ${card.valTone}`}>
                {card.value}
              </div>
              <div className="space-y-0.5 text-[11px]">
                <div className="text-[#55695E] dark:text-[#9BB2A5] font-mono tabular-nums">
                  {card.sub}
                </div>
                <div className="flex items-center justify-between pt-1 border-t border-[#EBF2EE] dark:border-[#1D2F27]">
                  <span className="text-[#55695E] dark:text-[#9BB2A5]">{card.target}</span>
                  <span className={`font-bold ${card.status.cls}`}>{card.status.label}</span>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* 2. 4 Secondary Clinical & Operational Strip Items (with Compact Detail Row) */}
      <div className="rounded-2xl bg-white dark:bg-[#111D18] border border-[#DCE5DF] dark:border-[#243B31] overflow-hidden">
        <div className="grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-[#E6EEE9] dark:divide-[#1E3129]">
          <div className="p-4">
            <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[#55695E] dark:text-[#9BB2A5]">
              <FileCheck2 className="w-3.5 h-3.5 text-[#15803D] dark:text-emerald-400" />
              Kelengkapan RME 1×24 Jam
            </div>
            <div className={`text-xl font-extrabold font-mono tabular-nums mt-1 ${metricTone(clinicalStrip.rmeLengkapPercent, 100)}`}>
              {fmtPct(clinicalStrip.rmeLengkapPercent)}
            </div>
            <div className="text-[11px] text-[#55695E] dark:text-[#9BB2A5] font-mono tabular-nums">
              {clinicalStrip.rmeNum}/{clinicalStrip.rmeDen} kunjungan selesai · Target 100%
            </div>
          </div>
          <div className="p-4">
            <div className="text-[11px] font-semibold text-[#55695E] dark:text-[#9BB2A5]">
              Kepuasan Pasien (Indeks IKM)
            </div>
            <div className={`text-xl font-extrabold font-mono tabular-nums mt-1 ${metricTone(ikmAvg, 76.61)}`}>
              {ikmAvg === null ? '-' : ikmAvg.toFixed(2)}
            </div>
            <div className="text-[11px] text-[#55695E] dark:text-[#9BB2A5] font-mono tabular-nums">
              Target SPM ≥76,61 · {ikmAvg === null ? 'TDD (belum ada log)' : ikmAvg >= 76.61 ? 'TERCAPAI' : 'EVALUASI'}
            </div>
          </div>
          <div className="p-4">
            <div className="text-[11px] font-semibold text-[#55695E] dark:text-[#9BB2A5]">
              Kepatuhan Tutup Poli Harian
            </div>
            <div className={`text-xl font-extrabold font-mono tabular-nums mt-1 ${metricTone(tutupPoliPercent, 100)}`}>
              {fmtPct(tutupPoliPercent)}
            </div>
            <div className="text-[11px] text-[#55695E] dark:text-[#9BB2A5] font-mono tabular-nums">
              {totalClosedDays}/{totalWorkDays} hari kerja · Ideal ≤14:00 WIB
            </div>
          </div>
          <div className="p-4">
            <div className="text-[11px] font-semibold text-[#55695E] dark:text-[#9BB2A5]">
              Proporsi Pasien Baru
            </div>
            <div className="text-xl font-extrabold font-mono tabular-nums mt-1 text-[#0F1E17] dark:text-white">
              {fmtPct(pasienBaruPercent)}
            </div>
            <div className="text-[11px] text-[#55695E] dark:text-[#9BB2A5] font-mono tabular-nums">
              {kpi.pasienBaru} baru · {kpi.pasienLama} lama
            </div>
          </div>
        </div>
        <div className="px-4 py-2.5 bg-[#F8FBF9] dark:bg-[#0D1813] border-t border-[#E6EEE9] dark:border-[#1E3129] flex flex-wrap items-center gap-x-5 gap-y-1 text-[11px] text-[#55695E] dark:text-[#9BB2A5]">
          <span>
            Risiko Jatuh:{' '}
            <strong className={`font-mono tabular-nums ${metricTone(clinicalStrip.risikoJatuhPercent, 100)}`}>
              {fmtPct(clinicalStrip.risikoJatuhPercent)}
            </strong>{' '}
            <span className="font-mono tabular-nums">({clinicalStrip.jatuhNum}/{clinicalStrip.jatuhDen})</span>
          </span>
          <span aria-hidden="true">·</span>
          <span>
            Order Penunjang:{' '}
            <strong className="font-mono tabular-nums text-[#0F1E17] dark:text-white">{clinicalStrip.penunjangOrderCount}</strong>{' '}
            <span className="font-mono tabular-nums">({fmtPct(clinicalStrip.penunjangPercent)})</span>
          </span>
          <span aria-hidden="true">·</span>
          <span>
            Rujuk Inap (SPRI):{' '}
            <strong className="font-mono tabular-nums text-[#0F1E17] dark:text-white">{clinicalStrip.rujukInapCount}</strong>
          </span>
          <span aria-hidden="true">·</span>
          <span>
            Rujuk Balik (PRB):{' '}
            <strong className="font-mono tabular-nums text-[#0F1E17] dark:text-white">{clinicalStrip.rujukBalikCount}</strong>
          </span>
          <span aria-hidden="true">·</span>
          <span>
            Batal:{' '}
            <strong className="font-mono tabular-nums text-rose-600 dark:text-rose-400">{clinicalStrip.batalCount}</strong>
          </span>
        </div>
      </div>

      {/* 3. Matriks & Grafik Capaian 3 Indikator Mutu Utama (12 Bulan) — Official 5-Row Format */}
      <div className="rounded-2xl bg-white dark:bg-[#111D18] border border-[#DCE5DF] dark:border-[#243B31] p-4 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-bold text-[#0F1E17] dark:text-white">
              Matriks &amp; Grafik Capaian 3 Indikator Mutu Utama (12 Bulan) — {analytics.year}
            </h3>
            <p className="text-[11px] text-[#55695E] dark:text-[#9BB2A5]">
              Format resmi 5 baris: Numerator, Denominator, Capaian (%), Standar Target, dan Status Capaian · Auto-sync PMKP
            </p>
          </div>
          <div className="inline-flex flex-wrap gap-1 rounded-xl bg-[#F3F6F4] dark:bg-[#0D1813] border border-[#DCE5DF] dark:border-[#243B31] p-1">
            {(
              [
                ['ALL', 'Semua (3 IMU)'],
                ['WTRJ', '1. WTRJ ≤60m'],
                ['JAM_BUKA', '2. Jam Buka'],
                ['IDENTIFIKASI', '3. INM Identifikasi'],
              ] as const
            ).map(([k, lbl]) => (
              <button
                key={k}
                type="button"
                onClick={() => setImuTab(k)}
                className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold transition-colors cursor-pointer whitespace-nowrap ${
                  imuTab === k
                    ? 'bg-[#064E3B] dark:bg-[#15803D] text-white'
                    : 'text-[#55695E] dark:text-[#9BB2A5] hover:text-[#0F1E17] dark:hover:text-white'
                }`}
              >
                {lbl}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-5">
          {visibleImus.map((imu) => (
            <div
              key={imu.id}
              className="rounded-xl border border-[#E6EEE9] dark:border-[#1E3129] overflow-hidden"
            >
              <div className="px-4 py-2.5 bg-[#F8FBF9] dark:bg-[#0D1813] border-b border-[#E6EEE9] dark:border-[#1E3129] flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="text-xs font-bold text-[#0F1E17] dark:text-white">{imu.title}</span>
                  <span className="ml-2 text-[11px] font-mono text-[#55695E] dark:text-[#9BB2A5]">{imu.code}</span>
                </div>
                <span className="text-[11px] font-mono font-bold text-[#15803D] dark:text-emerald-400">
                  Target {imu.targetLabel}
                </span>
              </div>

              <div className="p-3 h-52 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={imu.points} margin={{ top: 22, right: 18, left: -14, bottom: 0 }}>
                    <defs>
                      <linearGradient id={`grad-${imu.id}`} x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor={imu.color} stopOpacity={0.22} />
                        <stop offset="95%" stopColor={imu.color} stopOpacity={0.02} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="#DCE5DF" strokeOpacity={0.5} />
                    <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#64748B' }} />
                    <YAxis domain={[0, 108]} ticks={[0, 25, 50, 75, 100]} tick={{ fontSize: 11, fill: '#64748B' }} />
                    <Tooltip
                      formatter={(v: unknown) => [v === null || v === undefined ? 'TDD' : `${Number(v).toFixed(1)}%`, 'Capaian']}
                      contentStyle={{ borderRadius: '12px', borderColor: '#DCE5DF', fontSize: '12px' }}
                    />
                    <ReferenceLine
                      y={imu.target}
                      stroke="#E11D48"
                      strokeDasharray="5 4"
                      label={{ value: `Target ${imu.target}%`, position: 'insideTopRight', fill: '#E11D48', fontSize: 10 }}
                    />
                    <Area
                      type="monotone"
                      dataKey="pct"
                      name="Capaian %"
                      stroke={imu.color}
                      strokeWidth={2.5}
                      fill={`url(#grad-${imu.id})`}
                      dot={renderImuStatusDot(imu.target)}
                      activeDot={{ r: 5.5 }}
                      connectNulls
                    >
                      <LabelList
                        dataKey="pct"
                        content={(props) => {
                          const x = Number(props.x ?? 0);
                          const y = Number(props.y ?? 0);
                          const v = props.value;
                          if (v === null || v === undefined || Number.isNaN(Number(v))) return null;
                          const num = Number(v);
                          const fill = num >= imu.target ? '#0284C7' : '#E11D48';
                          return (
                            <text
                              x={x}
                              y={y - 9}
                              textAnchor="middle"
                              fontSize={10}
                              fontWeight={700}
                              fill={fill}
                            >
                              {`${num.toFixed(0)}%`}
                            </text>
                          );
                        }}
                      />
                    </Area>
                  </AreaChart>
                </ResponsiveContainer>
              </div>

              <div className="overflow-x-auto border-t border-[#E6EEE9] dark:border-[#1E3129]">
                <table className="w-full text-[11px]">
                  <thead>
                    <tr className="bg-[#F3F6F4] dark:bg-[#0D1813] text-[#55695E] dark:text-[#9BB2A5]">
                      <th className="px-3 py-2 text-left font-semibold min-w-[155px]">Komponen Indikator</th>
                      {MONTH_SHORTS_ID.map((lbl) => (
                        <th key={lbl} className="px-2 py-2 text-center font-semibold">
                          {lbl}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EBF2EE] dark:divide-[#1D2F27] font-mono tabular-nums">
                    <tr>
                      <td className="px-3 py-1.5 font-sans font-semibold text-[#0F1E17] dark:text-white">
                        1. Numerator
                      </td>
                      {imu.points.map((pt) => (
                        <td key={pt.label} className="px-2 py-1.5 text-center text-[#0F1E17] dark:text-white">
                          {pt.den > 0 ? pt.num : '-'}
                        </td>
                      ))}
                    </tr>
                    <tr>
                      <td className="px-3 py-1.5 font-sans font-semibold text-[#0F1E17] dark:text-white">
                        2. Denominator
                      </td>
                      {imu.points.map((pt) => (
                        <td key={pt.label} className="px-2 py-1.5 text-center text-[#55695E] dark:text-[#9BB2A5]">
                          {pt.den > 0 ? pt.den : '-'}
                        </td>
                      ))}
                    </tr>
                    <tr className="bg-[#F8FBF9] dark:bg-[#0E1A15]">
                      <td className="px-3 py-1.5 font-sans font-bold text-[#0F1E17] dark:text-white">
                        3. Capaian Mutu (%)
                      </td>
                      {imu.points.map((pt) => (
                        <td
                          key={pt.label}
                          className={`px-2 py-1.5 text-center font-bold ${metricTone(pt.pct, imu.target)}`}
                        >
                          {pt.pct === null ? '-' : `${pt.pct.toFixed(1)}%`}
                        </td>
                      ))}
                    </tr>
                    <tr>
                      <td className="px-3 py-1.5 font-sans font-semibold text-[#55695E] dark:text-[#9BB2A5]">
                        4. Standar Target
                      </td>
                      {imu.points.map((pt) => (
                        <td key={pt.label} className="px-2 py-1.5 text-center text-[#55695E] dark:text-[#9BB2A5]">
                          {imu.targetLabel}
                        </td>
                      ))}
                    </tr>
                    <tr>
                      <td className="px-3 py-1.5 font-sans font-semibold text-[#0F1E17] dark:text-white">
                        5. Status Capaian
                      </td>
                      {imu.points.map((pt) => {
                        const st = imuStatus(pt.pct, imu.target);
                        return (
                          <td key={pt.label} className={`px-2 py-1.5 text-center font-sans font-bold text-[10px] ${st.cls}`}>
                            {st.label}
                          </td>
                        );
                      })}
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* 4. Jumlah Kunjungan Poliklinik (Grafik & Rekapan Side-by-Side) */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
        <div className="xl:col-span-7 rounded-2xl bg-white dark:bg-[#111D18] border border-[#DCE5DF] dark:border-[#243B31] p-4">
          <div className="mb-3">
            <h3 className="text-sm font-bold text-[#0F1E17] dark:text-white">
              Jumlah Kunjungan per Poliklinik
            </h3>
            <p className="text-[11px] text-[#55695E] dark:text-[#9BB2A5]">
              Komposisi pasien Baru vs Lama · {periodLabel}
            </p>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={poliBarData} margin={{ top: 20, right: 8, left: -16, bottom: 28 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#DCE5DF" strokeOpacity={0.5} />
                <XAxis dataKey="name" angle={-22} textAnchor="end" interval={0} height={54} tick={{ fontSize: 10, fill: '#64748B' }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#64748B' }} />
                <Tooltip contentStyle={{ borderRadius: '12px', borderColor: '#DCE5DF', fontSize: '12px' }} />
                <Legend wrapperStyle={{ fontSize: '11px' }} />
                <Bar dataKey="baru" name="Pasien Baru" stackId="p" fill="#15803D" />
                <Bar dataKey="lama" name="Pasien Lama" stackId="p" fill="#6EE7B7" radius={[6, 6, 0, 0]}>
                  <LabelList
                    dataKey="total"
                    position="top"
                    formatter={(v: unknown) => (Number(v) > 0 ? String(v) : '')}
                    className="fill-slate-700 dark:fill-slate-200"
                    style={{ fontSize: 10, fontWeight: 700 }}
                  />
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="xl:col-span-5 rounded-2xl bg-white dark:bg-[#111D18] border border-[#DCE5DF] dark:border-[#243B31] overflow-hidden flex flex-col">
          <div className="px-4 py-3 border-b border-[#E6EEE9] dark:border-[#1E3129]">
            <h3 className="text-sm font-bold text-[#0F1E17] dark:text-white">
              Rekapan Kunjungan 9 Poliklinik
            </h3>
            <p className="text-[11px] text-[#55695E] dark:text-[#9BB2A5]">
              Proporsi beban layanan · Total {poliVisitTotal} kunjungan
            </p>
          </div>
          <div className="overflow-x-auto flex-1">
            <table className="w-full text-xs">
              <thead>
                <tr className="bg-[#F3F6F4] dark:bg-[#0D1813] text-[#55695E] dark:text-[#9BB2A5] text-left">
                  <th className="px-3 py-2 font-semibold">Poliklinik</th>
                  <th className="px-2 py-2 font-semibold text-right">Baru</th>
                  <th className="px-2 py-2 font-semibold text-right">Lama</th>
                  <th className="px-2 py-2 font-semibold text-right">Total</th>
                  <th className="px-3 py-2 font-semibold text-right">%</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EBF2EE] dark:divide-[#1D2F27] font-mono tabular-nums">
                {poliComparison.map((p) => {
                  const share = poliVisitTotal > 0 ? ((p.kunjungan / poliVisitTotal) * 100).toFixed(1) : '0.0';
                  return (
                    <tr key={p.kodePoli} className="hover:bg-[#F8FBF9] dark:hover:bg-[#15241E]">
                      <td className="px-3 py-1.5 font-sans font-semibold text-[#0F1E17] dark:text-white whitespace-nowrap">
                        {p.namaPoli}
                      </td>
                      <td className="px-2 py-1.5 text-right text-[#55695E] dark:text-[#9BB2A5]">{p.pasienBaru}</td>
                      <td className="px-2 py-1.5 text-right text-[#55695E] dark:text-[#9BB2A5]">{p.pasienLama}</td>
                      <td className="px-2 py-1.5 text-right font-bold text-[#0F1E17] dark:text-white">{p.kunjungan}</td>
                      <td className="px-3 py-1.5 text-right text-[#15803D] dark:text-emerald-400">{share}%</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* 5. Rekapan & Grafik Kunjungan per Dokter DPJP */}
      <div className="rounded-2xl bg-white dark:bg-[#111D18] border border-[#DCE5DF] dark:border-[#243B31] overflow-hidden">
        <div className="px-4 py-3 border-b border-[#E6EEE9] dark:border-[#1E3129] flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Stethoscope className="w-4 h-4 text-[#15803D] dark:text-emerald-400" />
            <div>
              <h3 className="text-sm font-bold text-[#0F1E17] dark:text-white">
                Rekap &amp; Grafik Kunjungan per Dokter DPJP
              </h3>
              <p className="text-[11px] text-[#55695E] dark:text-[#9BB2A5]">
                Beban kunjungan, WTRJ rata-rata, dan catatan insiden IKP per dokter penanggung jawab · {periodLabel}
              </p>
            </div>
          </div>
          <div className="inline-flex rounded-xl bg-[#F3F6F4] dark:bg-[#0D1813] border border-[#DCE5DF] dark:border-[#243B31] p-0.5">
            <button
              type="button"
              onClick={() => setDpjpTab('rekap')}
              className={`px-3 py-1.5 rounded-lg text-[11px] font-bold cursor-pointer ${
                dpjpTab === 'rekap'
                  ? 'bg-[#064E3B] dark:bg-[#15803D] text-white'
                  : 'text-[#55695E] dark:text-[#9BB2A5]'
              }`}
            >
              Rekap Periode Aktif
            </button>
            <button
              type="button"
              onClick={() => setDpjpTab('12bulan')}
              className={`px-3 py-1.5 rounded-lg text-[11px] font-bold cursor-pointer ${
                dpjpTab === '12bulan'
                  ? 'bg-[#064E3B] dark:bg-[#15803D] text-white'
                  : 'text-[#55695E] dark:text-[#9BB2A5]'
              }`}
            >
              Tabel 12 Bulan (Jan–Des)
            </button>
          </div>
        </div>

        <div className="p-4 border-b border-[#E6EEE9] dark:border-[#1E3129]">
          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={dpjpChart.rows} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#DCE5DF" strokeOpacity={0.5} />
                <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#64748B' }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#64748B' }} />
                <Tooltip contentStyle={{ borderRadius: '12px', borderColor: '#DCE5DF', fontSize: '12px' }} />
                <Legend wrapperStyle={{ fontSize: '10px' }} />
                {dpjpChart.activeKeys.map((k, i) => (
                  <Bar
                    key={k}
                    dataKey={k}
                    name={k}
                    stackId="dpjp"
                    fill={SERIES_PALETTE[i % SERIES_PALETTE.length]}
                  >
                    {i === dpjpChart.activeKeys.length - 1 && (
                      <LabelList
                        dataKey="_total"
                        position="top"
                        formatter={(v: unknown) => (Number(v) > 0 ? String(v) : '')}
                        className="fill-slate-700 dark:fill-slate-200"
                        style={{ fontSize: 9.5, fontWeight: 700 }}
                      />
                    )}
                  </Bar>
                ))}
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {dpjpTab === 'rekap' ? (
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="bg-[#F3F6F4] dark:bg-[#0D1813] text-[#55695E] dark:text-[#9BB2A5] text-left">
                  <th className="px-3 py-2.5 font-semibold">Nama Dokter DPJP</th>
                  <th className="px-3 py-2.5 font-semibold">Poliklinik</th>
                  <th className="px-3 py-2.5 font-semibold text-right">Baru</th>
                  <th className="px-3 py-2.5 font-semibold text-right">Lama</th>
                  <th className="px-3 py-2.5 font-semibold text-right">Total</th>
                  <th className="px-3 py-2.5 font-semibold text-right">Proporsi</th>
                  <th className="px-3 py-2.5 font-semibold text-right">Rata WTRJ</th>
                  <th className="px-3 py-2.5 font-semibold text-right">WTRJ ≤60m</th>
                  <th className="px-3 py-2.5 font-semibold text-right">Insiden IKP</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EBF2EE] dark:divide-[#1D2F27] font-mono tabular-nums">
                {perDpjp.length === 0 ? (
                  <tr>
                    <td colSpan={9} className="px-4 py-6 text-center font-sans text-[#55695E] dark:text-[#9BB2A5]">
                      Belum ada kunjungan DPJP pada periode ini.
                    </td>
                  </tr>
                ) : (
                  perDpjp.map((d) => {
                    const share = dpjpTotalAll > 0 ? ((d.total / dpjpTotalAll) * 100).toFixed(1) : '0.0';
                    return (
                      <tr key={d.dpjp} className="hover:bg-[#F8FBF9] dark:hover:bg-[#15241E]">
                        <td className="px-3 py-2 font-sans font-semibold text-[#0F1E17] dark:text-white whitespace-nowrap">
                          {d.dpjp}
                        </td>
                        <td className="px-3 py-2 font-sans text-[#55695E] dark:text-[#9BB2A5] whitespace-nowrap">
                          {d.poli}
                        </td>
                        <td className="px-3 py-2 text-right text-[#55695E] dark:text-[#9BB2A5]">{d.baru}</td>
                        <td className="px-3 py-2 text-right text-[#55695E] dark:text-[#9BB2A5]">{d.lama}</td>
                        <td className="px-3 py-2 text-right font-bold text-[#0F1E17] dark:text-white">{d.total}</td>
                        <td className="px-3 py-2 text-right text-[#15803D] dark:text-emerald-400">{share}%</td>
                        <td className="px-3 py-2 text-right text-[#55695E] dark:text-[#9BB2A5]">{fmtMin(d.avgWtrj)}</td>
                        <td className={`px-3 py-2 text-right font-semibold ${metricTone(d.wtrjPersen, 80)}`}>
                          {fmtPct(d.wtrjPersen)}
                        </td>
                        <td className={`px-3 py-2 text-right font-semibold ${d.insidenCount > 0 ? 'text-amber-600 dark:text-amber-400' : 'text-[#15803D] dark:text-emerald-400'}`}>
                          {d.insidenCount}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-[11px]">
              <thead>
                <tr className="bg-[#F3F6F4] dark:bg-[#0D1813] text-[#55695E] dark:text-[#9BB2A5]">
                  <th className="px-3 py-2 text-left font-semibold min-w-[200px]">Nama Dokter DPJP</th>
                  {MONTH_SHORTS_ID.map((lbl) => (
                    <th key={lbl} className="px-2 py-2 text-right font-semibold">{lbl}</th>
                  ))}
                  <th className="px-3 py-2 text-right font-bold">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EBF2EE] dark:divide-[#1D2F27] font-mono tabular-nums">
                {annualSeries.dpjp.keys.map((name) => {
                  const arr = annualSeries.dpjp.counts[name] || Array(12).fill(0);
                  const sum = arr.reduce((a, b) => a + b, 0);
                  return (
                    <tr key={name} className="hover:bg-[#F8FBF9] dark:hover:bg-[#15241E]">
                      <td className="px-3 py-1.5 font-sans font-semibold text-[#0F1E17] dark:text-white whitespace-nowrap">
                        {name}
                      </td>
                      {arr.map((val, idx) => (
                        <td key={idx} className={`px-2 py-1.5 text-right ${val > 0 ? 'text-[#0F1E17] dark:text-white font-semibold' : 'text-[#94A3B8]'}`}>
                          {val}
                        </td>
                      ))}
                      <td className="px-3 py-1.5 text-right font-bold text-[#15803D] dark:text-emerald-400">{sum}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* 6. Combo Chart (Volume + WTRJ % Dual Y-Axis) & Distribusi Penjaminan */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
        <div className="xl:col-span-8 rounded-2xl bg-white dark:bg-[#111D18] border border-[#DCE5DF] dark:border-[#243B31] p-4">
          <div className="flex items-baseline justify-between gap-2 mb-3">
            <div>
              <h3 className="text-sm font-bold text-[#0F1E17] dark:text-white">
                Tren Kunjungan &amp; Capaian Mutu 12 Bulan ({analytics.year})
              </h3>
              <p className="text-[11px] text-[#55695E] dark:text-[#9BB2A5]">
                Batang volume kunjungan (kiri) vs garis capaian WTRJ ≤60 mnt % (kanan)
              </p>
            </div>
            <span className="text-[11px] font-mono font-bold text-[#15803D] dark:text-emerald-400">
              Target ≥80%
            </span>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={comboMonthly} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#DCE5DF" strokeOpacity={0.5} />
                <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#64748B' }} />
                <YAxis yAxisId="left" allowDecimals={false} tick={{ fontSize: 11, fill: '#64748B' }} />
                <YAxis yAxisId="right" orientation="right" domain={[0, 100]} tick={{ fontSize: 11, fill: '#0284C7' }} unit="%" />
                <Tooltip contentStyle={{ borderRadius: '12px', borderColor: '#DCE5DF', fontSize: '12px' }} />
                <Legend wrapperStyle={{ fontSize: '11px' }} />
                <Bar yAxisId="left" dataKey="pasienBaru" name="Pasien Baru" stackId="v" fill="#15803D" />
                <Bar yAxisId="left" dataKey="pasienLama" name="Pasien Lama" stackId="v" fill="#86EFAC" radius={[4, 4, 0, 0]}>
                  <LabelList
                    dataKey="kunjungan"
                    content={(props) => {
                      const idx = Number(props.index ?? 0);
                      const row = comboMonthly[idx];
                      if (!row || row.kunjungan <= 0) return null;
                      const x = Number(props.x ?? 0) + Number(props.width ?? 0) / 2;
                      const y = Number(props.y ?? 0);
                      const h = Number(props.height ?? 0);
                      // Collision-avoidant placement: push volume label inside bar in white when clashing with WTRJ line label
                      const inside = row.collide && h >= 18;
                      return (
                        <text
                          x={x}
                          y={inside ? y + 12 : y - 5}
                          textAnchor="middle"
                          fontSize={9.5}
                          fontWeight={700}
                          className={inside ? 'fill-white' : 'fill-emerald-800 dark:fill-emerald-300'}
                        >
                          {row.kunjungan}
                        </text>
                      );
                    }}
                  />
                </Bar>
                <ReferenceLine yAxisId="right" y={80} stroke="#D97706" strokeDasharray="4 4" />
                <Line
                  yAxisId="right"
                  type="monotone"
                  dataKey="wtrjPercent"
                  name="WTRJ ≤60m (%)"
                  stroke="#0284C7"
                  strokeWidth={2.5}
                  dot={{ r: 3.5, fill: '#0284C7' }}
                  connectNulls
                >
                  <LabelList
                    dataKey="wtrjPercent"
                    content={(props) => {
                      const v = props.value;
                      if (v === null || v === undefined || Number.isNaN(Number(v))) return null;
                      const x = Number(props.x ?? 0);
                      const y = Number(props.y ?? 0);
                      return (
                        <text
                          x={x}
                          y={y - 8}
                          textAnchor="middle"
                          fontSize={9.5}
                          fontWeight={700}
                          fill="#0284C7"
                        >
                          {`${Number(v).toFixed(0)}%`}
                        </text>
                      );
                    }}
                  />
                </Line>
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="xl:col-span-4 rounded-2xl bg-white dark:bg-[#111D18] border border-[#DCE5DF] dark:border-[#243B31] p-4 flex flex-col justify-between">
          <div>
            <h3 className="text-sm font-bold text-[#0F1E17] dark:text-white">
              Distribusi Penjaminan
            </h3>
            <p className="text-[11px] text-[#55695E] dark:text-[#9BB2A5] mb-2">
              Proporsi jaminan pasien · {periodLabel}
            </p>
            {jaminanPieData.length === 0 ? (
              <p className="text-xs text-[#55695E] dark:text-[#9BB2A5] py-16 text-center">
                Belum ada data jaminan.
              </p>
            ) : (
              <div className="space-y-2">
                <div className="h-48 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={jaminanPieData}
                        dataKey="value"
                        nameKey="name"
                        cx="50%"
                        cy="50%"
                        innerRadius={44}
                        outerRadius={78}
                        paddingAngle={1.5}
                        labelLine={false}
                        label={(entry: {
                          cx?: number;
                          cy?: number;
                          midAngle?: number;
                          innerRadius?: number;
                          outerRadius?: number;
                          percent?: number;
                        }) => {
                          const p = (entry.percent ?? 0) * 100;
                          if (p < 5) return null;
                          const RAD = Math.PI / 180;
                          const r = (entry.innerRadius ?? 44) + ((entry.outerRadius ?? 78) - (entry.innerRadius ?? 44)) * 0.55;
                          const x = (entry.cx ?? 0) + r * Math.cos(-(entry.midAngle ?? 0) * RAD);
                          const y = (entry.cy ?? 0) + r * Math.sin(-(entry.midAngle ?? 0) * RAD);
                          return (
                            <text x={x} y={y} fill="#FFFFFF" textAnchor="middle" dominantBaseline="central" fontSize={10} fontWeight={700}>
                              {`${p.toFixed(0)}%`}
                            </text>
                          );
                        }}
                      >
                        {jaminanPieData.map((entry) => (
                          <Cell key={entry.name} fill={entry.color} stroke="#FFFFFF" strokeWidth={1.5} />
                        ))}
                      </Pie>
                      <Tooltip
                        formatter={(val: unknown, name: unknown) => [
                          `${val ?? 0} pasien (${jaminanTotal > 0 ? ((Number(val ?? 0) / jaminanTotal) * 100).toFixed(1) : '0.0'}%)`,
                          String(name ?? ''),
                        ]}
                        contentStyle={{ borderRadius: '12px', borderColor: '#DCE5DF', fontSize: '12px' }}
                      />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
                <div className="space-y-1 max-h-24 overflow-y-auto pr-1">
                  {jaminanPieData.map((j) => (
                    <div key={j.name} className="flex items-center justify-between text-[11px] gap-2">
                      <span className="inline-flex items-center gap-1.5 min-w-0">
                        <span className="w-2.5 h-2.5 rounded-xs shrink-0" style={{ backgroundColor: j.color }} />
                        <span className="text-[#0F1E17] dark:text-white truncate">{j.name}</span>
                      </span>
                      <span className="font-mono tabular-nums text-[#55695E] dark:text-[#9BB2A5] whitespace-nowrap">
                        {j.value} ({j.pct.toFixed(1)}%)
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
          <div className="pt-3 mt-3 border-t border-[#EBF2EE] dark:border-[#1D2F27] flex items-center justify-between text-[11px] text-[#55695E] dark:text-[#9BB2A5] font-mono tabular-nums">
            <span>Total Aktif</span>
            <span className="font-bold text-[#0F1E17] dark:text-white">{jaminanTotal} pasien</span>
          </div>
        </div>
      </div>

      {/* 7. Penyebab Tunggu Lama & Top 10 ICD-10 */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
        <div className="rounded-2xl bg-white dark:bg-[#111D18] border border-[#DCE5DF] dark:border-[#243B31] p-4">
          <div className="mb-3">
            <h3 className="text-sm font-bold text-[#0F1E17] dark:text-white">
              Penyebab Waktu Tunggu &gt;60 Menit
            </h3>
            <p className="text-[11px] text-[#55695E] dark:text-[#9BB2A5]">
              Faktor penghambat utama · {periodLabel}
            </p>
          </div>
          {penyebabData.length === 0 ? (
            <div className="h-56 flex items-center justify-center text-xs text-[#55695E] dark:text-[#9BB2A5]">
              Tidak ada kasus waktu tunggu melebihi 60 menit pada periode ini.
            </div>
          ) : (
            <div className="h-56 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={penyebabData} layout="vertical" margin={{ top: 4, right: 28, left: 8, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#DCE5DF" strokeOpacity={0.45} horizontal={false} />
                  <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11, fill: '#64748B' }} />
                  <YAxis type="category" dataKey="name" width={155} tick={{ fontSize: 10.5, fill: '#475569' }} />
                  <Tooltip
                    formatter={(value: unknown) => [`${value ?? 0} kasus`, 'Frekuensi']}
                    contentStyle={{ borderRadius: '12px', borderColor: '#DCE5DF', fontSize: '12px' }}
                  />
                  <Bar dataKey="count" fill="#D97706" radius={[0, 6, 6, 0]}>
                    <LabelList dataKey="count" position="right" className="fill-slate-700 dark:fill-slate-200" style={{ fontSize: 10.5, fontWeight: 700 }} />
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="rounded-2xl bg-white dark:bg-[#111D18] border border-[#DCE5DF] dark:border-[#243B31] p-4">
          <div className="mb-3">
            <h3 className="text-sm font-bold text-[#0F1E17] dark:text-white">
              10 Besar Diagnosa (ICD-10)
            </h3>
            <p className="text-[11px] text-[#55695E] dark:text-[#9BB2A5]">
              Distribusi morbiditas rawat jalan · {periodLabel}
            </p>
          </div>
          {topDxData.length === 0 ? (
            <div className="h-56 flex items-center justify-center text-xs text-[#55695E] dark:text-[#9BB2A5]">
              Belum ada diagnosa ICD-10 tercatat pada periode ini.
            </div>
          ) : (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={topDxData.slice(0, 7)} layout="vertical" margin={{ top: 4, right: 28, left: 8, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#DCE5DF" strokeOpacity={0.45} horizontal={false} />
                  <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11, fill: '#64748B' }} />
                  <YAxis type="category" dataKey="shortLabel" width={165} tick={{ fontSize: 10, fill: '#64748B' }} />
                  <Tooltip
                    formatter={(value: unknown, _name: unknown, item: { payload?: { diagnosa?: string; code?: string } }) => [
                      `${value ?? 0} kasus`,
                      item?.payload ? `${item.payload.code} — ${item.payload.diagnosa}` : 'Diagnosa',
                    ]}
                    contentStyle={{ borderRadius: '12px', borderColor: '#DCE5DF', fontSize: '12px' }}
                  />
                  <Bar dataKey="count" fill="#064E3B" radius={[0, 6, 6, 0]}>
                    <LabelList dataKey="count" position="right" className="fill-slate-700 dark:fill-slate-200" style={{ fontSize: 10.5, fontWeight: 700 }} />
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>

      {/* 8. Rekapitulasi Tahunan 12 Bulan per Kategori (9 Interactive Tabs) */}
      <div className="rounded-2xl bg-white dark:bg-[#111D18] border border-[#DCE5DF] dark:border-[#243B31] overflow-hidden">
        <div className="px-4 py-3 border-b border-[#E6EEE9] dark:border-[#1E3129] space-y-2.5">
          <div>
            <h3 className="text-sm font-bold text-[#0F1E17] dark:text-white">
              Rekapitulasi Tahunan 12 Bulan per Kategori — {analytics.year}
            </h3>
            <p className="text-[11px] text-[#55695E] dark:text-[#9BB2A5]">
              Pilih dimensi untuk melihat grafik batang dan tabel kumulatif Jan–Des
            </p>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {ANNUAL_TABS.map((t) => (
              <button
                key={t.key}
                type="button"
                onClick={() => setAnnualTab(t.key)}
                className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold transition-colors cursor-pointer whitespace-nowrap ${
                  annualTab === t.key
                    ? 'bg-[#15803D] text-white'
                    : 'bg-[#F3F6F4] dark:bg-[#0D1813] text-[#55695E] dark:text-[#9BB2A5] hover:text-[#0F1E17] dark:hover:text-white'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>

        <div className="p-4 border-b border-[#E6EEE9] dark:border-[#1E3129]">
          <div className="h-60 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={activeAnnualChart.rows} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#DCE5DF" strokeOpacity={0.5} />
                <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#64748B' }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#64748B' }} />
                <Tooltip contentStyle={{ borderRadius: '12px', borderColor: '#DCE5DF', fontSize: '12px' }} />
                <Legend wrapperStyle={{ fontSize: '10px' }} />
                {activeAnnualChart.activeKeys.map((k, i) => (
                  <Bar
                    key={k}
                    dataKey={k}
                    name={k}
                    stackId="cat"
                    fill={
                      annualTab === 'ikp'
                        ? IKP_COLOR_MAP[k] || SERIES_PALETTE[i % SERIES_PALETTE.length]
                        : SERIES_PALETTE[i % SERIES_PALETTE.length]
                    }
                  />
                ))}
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-[11px]">
            <thead>
              <tr className="bg-[#F3F6F4] dark:bg-[#0D1813] text-[#55695E] dark:text-[#9BB2A5]">
                <th className="px-3 py-2 text-left font-semibold min-w-[200px]">
                  Kategori ({ANNUAL_TABS.find((t) => t.key === annualTab)?.label})
                </th>
                {MONTH_SHORTS_ID.map((lbl) => (
                  <th key={lbl} className="px-2 py-2 text-right font-semibold">{lbl}</th>
                ))}
                <th className="px-3 py-2 text-right font-bold">Total</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EBF2EE] dark:divide-[#1D2F27] font-mono tabular-nums">
              {activeAnnualMatrix.keys.map((key) => {
                const arr = activeAnnualMatrix.counts[key] || Array(12).fill(0);
                const total = arr.reduce((a, b) => a + b, 0);
                return (
                  <tr key={key} className="hover:bg-[#F8FBF9] dark:hover:bg-[#15241E]">
                    <td className="px-3 py-1.5 font-sans font-semibold text-[#0F1E17] dark:text-white whitespace-nowrap">
                      {key}
                    </td>
                    {arr.map((val, idx) => (
                      <td
                        key={idx}
                        className={`px-2 py-1.5 text-right ${val > 0 ? 'text-[#0F1E17] dark:text-white font-semibold' : 'text-[#94A3B8]'}`}
                      >
                        {val}
                      </td>
                    ))}
                    <td className="px-3 py-1.5 text-right font-bold text-[#15803D] dark:text-emerald-400">
                      {total}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* 9. Laporan Insiden Keselamatan Pasien (IKP) — 12 Bulan */}
      <div className="rounded-2xl bg-white dark:bg-[#111D18] border border-[#DCE5DF] dark:border-[#243B31] overflow-hidden">
        <div className="px-4 py-3 border-b border-[#E6EEE9] dark:border-[#1E3129] flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400" />
            <div>
              <h3 className="text-sm font-bold text-[#0F1E17] dark:text-white">
                Laporan Insiden Keselamatan Pasien (IKP) — 12 Bulan ({analytics.year})
              </h3>
              <p className="text-[11px] text-[#55695E] dark:text-[#9BB2A5]">
                Pemantauan KPC, KNC, KTC, KTD, dan Sentinel · Target Zero Sentinel
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs font-mono tabular-nums">
            <span>
              <span className="font-sans text-[#55695E] dark:text-[#9BB2A5] mr-1.5">Tidak Cedera</span>
              <strong className="text-[#15803D] dark:text-emerald-400">{ikpSummary.yearTotalAman}</strong>
            </span>
            <span aria-hidden="true" className="text-[#DCE5DF] dark:text-[#243B31]">·</span>
            <span>
              <span className="font-sans text-[#55695E] dark:text-[#9BB2A5] mr-1.5">Insiden IKP</span>
              <strong className="text-amber-700 dark:text-amber-400">{ikpSummary.yearTotalInsiden}</strong>
            </span>
            <span aria-hidden="true" className="text-[#DCE5DF] dark:text-[#243B31]">·</span>
            <span>
              <span className="font-sans text-[#55695E] dark:text-[#9BB2A5] mr-1.5">Sentinel</span>
              <strong className="text-rose-700 dark:text-rose-400">{ikpSummary.yearSentinel}</strong>
            </span>
          </div>
        </div>

        <div className="p-4 border-b border-[#E6EEE9] dark:border-[#1E3129]">
          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={ikpChartData} margin={{ top: 18, right: 12, left: -16, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#DCE5DF" strokeOpacity={0.5} />
                <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#64748B' }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#64748B' }} />
                <Tooltip contentStyle={{ borderRadius: '12px', borderColor: '#DCE5DF', fontSize: '12px' }} />
                <Legend wrapperStyle={{ fontSize: '10px' }} />
                {annualSeries.ikp.keys
                  .filter((k) => k !== 'Tidak Cedera')
                  .map((k) => (
                    <Bar
                      key={k}
                      dataKey={k}
                      name={k}
                      fill={IKP_COLOR_MAP[k] || '#D97706'}
                      radius={[4, 4, 0, 0]}
                    >
                      <LabelList
                        dataKey={k}
                        position="top"
                        formatter={(v: unknown) => (Number(v) > 0 ? String(v) : '')}
                        className="fill-slate-700 dark:fill-slate-200"
                        style={{ fontSize: 9.5, fontWeight: 700 }}
                      />
                    </Bar>
                  ))}
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-[11px]">
            <thead>
              <tr className="bg-amber-50 dark:bg-amber-950/40 text-amber-900 dark:text-amber-200 border-b border-amber-200/70 dark:border-amber-800/60">
                <th className="px-3 py-2 text-left font-bold min-w-[220px]">
                  Σ PASIEN BERDASARKAN JENIS INSIDEN
                </th>
                {MONTH_SHORTS_ID.map((lbl) => (
                  <th key={lbl} className="px-2 py-2 text-right font-semibold">{lbl}</th>
                ))}
                <th className="px-3 py-2 text-right font-bold">Total</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EBF2EE] dark:divide-[#1D2F27] font-mono tabular-nums">
              {annualSeries.ikp.keys.map((key) => {
                const arr = annualSeries.ikp.counts[key] || Array(12).fill(0);
                const total = arr.reduce((a, b) => a + b, 0);
                const isSentinel = key === 'Sentinel';
                const isKtd = key === 'Kejadian Tidak Diharapkan';
                const isSafe = key === 'Tidak Cedera';
                return (
                  <tr key={key} className="hover:bg-[#F8FBF9] dark:hover:bg-[#15241E]">
                    <td className={`px-3 py-1.5 font-sans font-semibold whitespace-nowrap ${isSentinel ? 'text-rose-700 dark:text-rose-400' : isSafe ? 'text-[#15803D] dark:text-emerald-400' : 'text-[#0F1E17] dark:text-white'}`}>
                      {key}
                    </td>
                    {arr.map((val, idx) => (
                      <td
                        key={idx}
                        className={`px-2 py-1.5 text-right ${
                          val > 0
                            ? isSentinel || isKtd
                              ? 'bg-rose-50/80 dark:bg-rose-950/35 text-rose-700 dark:text-rose-300 font-bold'
                              : isSafe
                                ? 'text-[#0F1E17] dark:text-white font-semibold'
                                : 'bg-amber-50/70 dark:bg-amber-950/25 text-amber-700 dark:text-amber-300 font-bold'
                            : 'text-[#94A3B8]'
                        }`}
                      >
                        {val}
                      </td>
                    ))}
                    <td className={`px-3 py-1.5 text-right font-bold ${total > 0 && !isSafe ? (isSentinel || isKtd ? 'text-rose-700 dark:text-rose-400' : 'text-amber-700 dark:text-amber-400') : 'text-[#0F1E17] dark:text-white'}`}>
                      {total}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* 10. Matriks Kinerja 12 Bulan (7 Dimensi Mutu) */}
      <div className="rounded-2xl bg-white dark:bg-[#111D18] border border-[#DCE5DF] dark:border-[#243B31] overflow-hidden">
        <div className="px-4 py-3 border-b border-[#E6EEE9] dark:border-[#1E3129] flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold text-[#0F1E17] dark:text-white">
              Matriks Kinerja 12 Bulan (7 Dimensi Mutu) — {analytics.year}
            </h3>
            <p className="text-[11px] text-[#55695E] dark:text-[#9BB2A5]">
              Kunjungan · WTRJ ≤60m · Jam Buka · Identifikasi INM · RME 24J · Risiko Jatuh · SKP/IKM
            </p>
          </div>
          <span className="text-[11px] text-[#55695E] dark:text-[#9BB2A5] font-mono tabular-nums">
            Sampel INM: {kpi.idSampleTarget} · Slovin e=5%: {kpi.idSampleTargetSlovin}
          </span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="bg-[#F3F6F4] dark:bg-[#0D1813] text-[#55695E] dark:text-[#9BB2A5] text-left">
                <th className="px-3 py-2.5 font-semibold">Bulan</th>
                <th className="px-3 py-2.5 font-semibold text-right">Kunj.</th>
                <th className="px-3 py-2.5 font-semibold text-right">Baru / Lama</th>
                <th className="px-3 py-2.5 font-semibold text-right">WTRJ %</th>
                <th className="px-3 py-2.5 font-semibold text-right">Jam Buka %</th>
                <th className="px-3 py-2.5 font-semibold text-right">ID INM %</th>
                <th className="px-3 py-2.5 font-semibold text-right">RME 24J %</th>
                <th className="px-3 py-2.5 font-semibold text-right">Jatuh %</th>
                <th className="px-3 py-2.5 font-semibold text-right">SKP / IKM</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EBF2EE] dark:divide-[#1D2F27] font-mono tabular-nums">
              {monthlyMatrix.map((m) => (
                <tr key={m.month} className="hover:bg-[#F8FBF9] dark:hover:bg-[#15241E]">
                  <td className="px-3 py-2 font-sans font-semibold text-[#0F1E17] dark:text-white">
                    {m.label}
                  </td>
                  <td className="px-3 py-2 text-right text-[#0F1E17] dark:text-white">{m.kunjungan}</td>
                  <td className="px-3 py-2 text-right text-[#55695E] dark:text-[#9BB2A5]">
                    {m.pasienBaru} / {m.pasienLama}
                  </td>
                  <td className={`px-3 py-2 text-right font-semibold ${metricTone(m.wtrjPercent, 80)}`}>
                    {fmtPct(m.wtrjPercent)}
                  </td>
                  <td className={`px-3 py-2 text-right font-semibold ${metricTone(m.jamBukaPercent, 100)}`}>
                    {fmtPct(m.jamBukaPercent)}
                  </td>
                  <td className={`px-3 py-2 text-right font-semibold ${metricTone(m.idPercent, 100)}`}>
                    {fmtPct(m.idPercent)}
                  </td>
                  <td className={`px-3 py-2 text-right font-semibold ${metricTone(m.rmePercent, 100)}`}>
                    {fmtPct(m.rmePercent)}
                  </td>
                  <td className={`px-3 py-2 text-right font-semibold ${metricTone(m.jatuhPercent, 100)}`}>
                    {fmtPct(m.jatuhPercent)}
                  </td>
                  <td className="px-3 py-2 text-right text-[#55695E] dark:text-[#9BB2A5]">
                    {fmtPct(m.skpAvgPercent)} / {m.ikmScore === null ? '-' : m.ikmScore.toFixed(1)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* 11. Perbandingan Kinerja 9 Poliklinik Klinis */}
      <div className="rounded-2xl bg-white dark:bg-[#111D18] border border-[#DCE5DF] dark:border-[#243B31] overflow-hidden">
        <div className="px-4 py-3 border-b border-[#E6EEE9] dark:border-[#1E3129]">
          <h3 className="text-sm font-bold text-[#0F1E17] dark:text-white">
            Perbandingan Kinerja 9 Poliklinik Klinis
          </h3>
          <p className="text-[11px] text-[#55695E] dark:text-[#9BB2A5]">
            Ringkasan mutu klinis dan kedisiplinan sensus harian · {periodLabel}
          </p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="bg-[#F3F6F4] dark:bg-[#0D1813] text-[#55695E] dark:text-[#9BB2A5] text-left">
                <th className="px-3 py-2.5 font-semibold">Poliklinik</th>
                <th className="px-3 py-2.5 font-semibold text-right">Kunj.</th>
                <th className="px-3 py-2.5 font-semibold text-right">Baru / Lama</th>
                <th className="px-3 py-2.5 font-semibold text-right">WTRJ %</th>
                <th className="px-3 py-2.5 font-semibold text-right">Rata mnt</th>
                <th className="px-3 py-2.5 font-semibold text-right">Jam Buka %</th>
                <th className="px-3 py-2.5 font-semibold text-right">ID INM %</th>
                <th className="px-3 py-2.5 font-semibold text-right">RME 24J %</th>
                <th className="px-3 py-2.5 font-semibold text-right">Jatuh %</th>
                <th className="px-3 py-2.5 font-semibold text-right">Sensus</th>
                <th className="px-3 py-2.5 font-semibold text-center">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EBF2EE] dark:divide-[#1D2F27] font-mono tabular-nums">
              {poliComparison.map((p) => {
                const st = imuStatus(p.wtrjPercent, 80);
                return (
                  <tr key={p.kodePoli} className="hover:bg-[#F8FBF9] dark:hover:bg-[#15241E]">
                    <td className="px-3 py-2 font-sans font-semibold text-[#0F1E17] dark:text-white whitespace-nowrap">
                      {p.namaPoli}
                    </td>
                    <td className="px-3 py-2 text-right text-[#0F1E17] dark:text-white">{p.kunjungan}</td>
                    <td className="px-3 py-2 text-right text-[#55695E] dark:text-[#9BB2A5]">
                      {p.pasienBaru} / {p.pasienLama}
                    </td>
                    <td className={`px-3 py-2 text-right font-semibold ${metricTone(p.wtrjPercent, 80)}`}>
                      {fmtPct(p.wtrjPercent)}
                    </td>
                    <td className="px-3 py-2 text-right text-[#55695E] dark:text-[#9BB2A5]">
                      {fmtMin(p.avgWtrj)}
                    </td>
                    <td className={`px-3 py-2 text-right font-semibold ${metricTone(p.jamBukaPercent, 100)}`}>
                      {fmtPct(p.jamBukaPercent)}
                    </td>
                    <td className={`px-3 py-2 text-right font-semibold ${metricTone(p.idPercent, 100)}`}>
                      {fmtPct(p.idPercent)}
                    </td>
                    <td className={`px-3 py-2 text-right font-semibold ${metricTone(p.rmePercent, 100)}`}>
                      {fmtPct(p.rmePercent)}
                    </td>
                    <td className={`px-3 py-2 text-right font-semibold ${metricTone(p.jatuhPercent, 100)}`}>
                      {fmtPct(p.jatuhPercent)}
                    </td>
                    <td className="px-3 py-2 text-right text-[#55695E] dark:text-[#9BB2A5]">
                      {p.sensusTutupCount}
                    </td>
                    <td className={`px-3 py-2 text-center font-sans font-bold text-[10px] ${st.cls}`}>
                      {st.label}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
