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
import { Activity, AlertTriangle, CheckCircle2, Clock, FlaskConical, ShieldCheck, Wallet } from 'lucide-react';
import {
  formatPctTdd,
  formatRupiah,
  type LabDashboardStats,
  type LabDataSourceMode,
  type LabPeriodMode,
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
const CHART_COLORS = ['#064E3B', '#15803D', '#0F766E', '#10B981', '#0284C7', '#D97706', '#64748B'];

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

  return (
    <div className="space-y-5">
      {/* Filter & Source Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-900/10 bg-white p-4 shadow-sm dark:border-white/10 dark:bg-[#0D1A15]">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onSumberChange('UTILITAS')}
            className={`rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
              sumberData === 'UTILITAS'
                ? 'bg-[#064E3B] text-white shadow-sm'
                : 'bg-emerald-50 text-[#064E3B] hover:bg-emerald-100 dark:bg-white/5 dark:text-emerald-200'
            }`}
          >
            Utilitas Harian Analis
          </button>
          <button
            type="button"
            onClick={() => onSumberChange('NUHA_RIKJANG')}
            className={`rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
              sumberData === 'NUHA_RIKJANG'
                ? 'bg-[#0F766E] text-white shadow-sm'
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
              className={`rounded-lg px-2.5 py-1.5 text-[11px] font-semibold transition ${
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
            className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium font-mono tabular-nums text-slate-700 dark:border-white/10 dark:bg-[#09130F] dark:text-slate-100"
          >
            {[2025, 2026, 2027].map((y) => (
              <option key={y} value={y}>{y}</option>
            ))}
          </select>
        </div>
      </div>

      {sumberData === 'NUHA_RIKJANG' && nuhaRowCount === 0 && (
        <div className="rounded-xl border border-amber-300/70 bg-amber-50 px-4 py-3 text-xs text-amber-800 dark:border-amber-500/30 dark:bg-amber-950/30 dark:text-amber-200">
          Arsip <strong>NUHA Rikjang (File 3)</strong> masih kosong. Unggah berkas Excel/CSV melalui tab <strong>Import NUHA</strong> untuk menampilkan analitik omzet & rekonsiliasi.
        </div>
      )}

      {/* 4 KPI Cards */}
      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 xl:grid-cols-4">
        {kpiCards.map((card) => {
          const Icon = card.icon;
          return (
            <div
              key={card.label}
              className="rounded-2xl border border-emerald-900/10 bg-white p-4 shadow-sm dark:border-white/10 dark:bg-[#0D1A15]"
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
                  <Icon className={`h-4.5 w-4.5 ${card.tone}`} />
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* 6 Official Quality Indicator Cards (Anti-Bug TDD) */}
      <div>
        <div className="mb-2.5 flex items-center justify-between">
          <h3 className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
            <ShieldCheck className="h-4 w-4 text-[#15803D] dark:text-[#34D399]" />
            6 Indikator Mutu Resmi Laboratorium ({stats.periodeLabel})
          </h3>
          <span className="text-[11px] text-slate-500 dark:text-slate-400">
            Aturan Anti-Bug: Penyebut 0 ditampilkan TDD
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
            const valueTone =
              ind.status === 'TERCAPAI'
                ? 'text-[#15803D] dark:text-[#34D399]'
                : ind.status === 'PERLU_EVALUASI'
                  ? 'text-rose-600 dark:text-rose-400'
                  : 'text-slate-400 dark:text-slate-500';
            return (
              <div
                key={ind.code}
                className={`rounded-2xl border bg-white p-4 shadow-sm dark:bg-[#0D1A15] ${borderTone}`}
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
                  <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
                    Target {ind.targetLabel}
                  </span>
                </div>
                <div className="mt-3 flex items-baseline justify-between">
                  <span className={`font-mono text-2xl font-bold tabular-nums ${valueTone}`}>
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

      {/* 12-Month Trend Chart */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
        <div className="xl:col-span-2 rounded-2xl border border-emerald-900/10 bg-white p-4 shadow-sm dark:border-white/10 dark:bg-[#0D1A15]">
          <div className="mb-3 flex items-center justify-between">
            <h4 className="text-sm font-bold text-slate-900 dark:text-white">
              Tren 12 Bulan Kepatuhan Mutu ({filterYear})
            </h4>
            <span className="text-[11px] text-slate-500 dark:text-slate-400">
              Garis target TAT 80% & TBAK 100%
            </span>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={stats.monthlySeries}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.22)" />
                <XAxis dataKey="label" tick={{ fontSize: 11 }} />
                <YAxis domain={[0, 105]} tick={{ fontSize: 11 }} unit="%" />
                <Tooltip formatter={(val) => (val === null || val === undefined ? 'TDD' : `${Number(val).toFixed(1)}%`)} />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <ReferenceLine y={80} stroke="#D97706" strokeDasharray="4 4" label={{ value: 'Target TAT 80%', fontSize: 10, fill: '#D97706' }} />
                <Line type="monotone" dataKey="tatPct" name="TAT (SPM/IMU 3)" stroke="#0F766E" strokeWidth={2.2} connectNulls={false} dot={{ r: 3 }} />
                <Line type="monotone" dataKey="inm1Pct" name="Kritis TBAK (INM 1)" stroke="#064E3B" strokeWidth={2.2} connectNulls={false} dot={{ r: 3 }} />
                <Line type="monotone" dataKey="pmiPct" name="PMI/QC & Suhu (IMU 6)" stroke="#15803D" strokeWidth={2} connectNulls={false} dot={{ r: 3 }} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* 6 SKP Summary */}
        <div className="rounded-2xl border border-emerald-900/10 bg-white p-4 shadow-sm dark:border-white/10 dark:bg-[#0D1A15]">
          <h4 className="mb-3 text-sm font-bold text-slate-900 dark:text-white">
            Capaian 6 Sasaran Keselamatan Pasien (SKP)
          </h4>
          <div className="space-y-2.5">
            {stats.skpSummary.map((s) => (
              <div key={s.kode}>
                <div className="flex items-center justify-between text-xs">
                  <span className="truncate font-medium text-slate-700 dark:text-slate-200">
                    <span className="mr-1.5 font-mono font-bold text-[#064E3B] dark:text-emerald-300">{s.kode}</span>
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
                <p className="mt-0.5 font-mono text-[10px] text-slate-400">{s.num}/{s.den} observasi</p>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* 4 Analytic Charts */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="rounded-2xl border border-emerald-900/10 bg-white p-4 shadow-sm dark:border-white/10 dark:bg-[#0D1A15]">
          <h4 className="mb-3 text-sm font-bold text-slate-900 dark:text-white">Distribusi per Kategori Pemeriksaan</h4>
          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={stats.byCategory.slice(0, 7)} layout="vertical" margin={{ left: 10, right: 16 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.2)" />
                <XAxis type="number" tick={{ fontSize: 11 }} />
                <YAxis type="category" dataKey="name" width={120} tick={{ fontSize: 10 }} />
                <Tooltip />
                <Bar dataKey="count" name="Jumlah" fill="#064E3B" radius={[0, 6, 6, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-2xl border border-emerald-900/10 bg-white p-4 shadow-sm dark:border-white/10 dark:bg-[#0D1A15]">
          <h4 className="mb-3 text-sm font-bold text-slate-900 dark:text-white">Sebaran Instalasi Asal & Penjamin</h4>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="h-52">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={stats.byInstalasi} dataKey="count" nameKey="name" innerRadius={38} outerRadius={64} paddingAngle={2}>
                    {stats.byInstalasi.map((entry, idx) => (
                      <Cell key={entry.name} fill={CHART_COLORS[idx % CHART_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
            </div>
            <div className="flex flex-col justify-center space-y-1.5 text-xs">
              <p className="mb-1 text-[11px] font-semibold uppercase tracking-wider text-slate-400">Asuransi / Penjamin</p>
              {stats.byAsuransi.slice(0, 6).map((a, idx) => (
                <div key={a.name} className="flex items-center justify-between gap-2">
                  <span className="flex items-center gap-1.5 truncate text-slate-700 dark:text-slate-200">
                    <span className="h-2.5 w-2.5 shrink-0 rounded-sm" style={{ backgroundColor: CHART_COLORS[idx % CHART_COLORS.length] }} />
                    {a.name}
                  </span>
                  <span className="font-mono font-bold tabular-nums text-slate-900 dark:text-white">{a.count}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* 12-Month Matrix Table + Top 15 Tests */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
        <div className="xl:col-span-2 overflow-hidden rounded-2xl border border-emerald-900/10 bg-white shadow-sm dark:border-white/10 dark:bg-[#0D1A15]">
          <div className="border-b border-slate-100 px-4 py-3 dark:border-white/10">
            <h4 className="text-sm font-bold text-slate-900 dark:text-white">Matriks Resmi 12 Bulan ({filterYear})</h4>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[680px] text-left text-xs">
              <thead className="bg-emerald-50/70 text-[11px] uppercase tracking-wider text-[#064E3B] dark:bg-emerald-950/40 dark:text-emerald-200">
                <tr>
                  <th className="px-3 py-2.5">Bulan</th>
                  <th className="px-2 py-2.5 text-center">Kunj.</th>
                  <th className="px-2 py-2.5 text-center">Item</th>
                  <th className="px-2 py-2.5 text-center">INM 1</th>
                  <th className="px-2 py-2.5 text-center">Zero NSI</th>
                  <th className="px-2 py-2.5 text-center">TAT</th>
                  <th className="px-2 py-2.5 text-center">Zero Salah</th>
                  <th className="px-2 py-2.5 text-center">Reject</th>
                  <th className="px-2 py-2.5 text-center">PMI/QC</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-mono tabular-nums dark:divide-white/5">
                {stats.monthlySeries.map((m) => (
                  <tr key={m.bulan} className="hover:bg-emerald-50/40 dark:hover:bg-white/[0.03]">
                    <td className="px-3 py-2 font-sans font-semibold text-slate-800 dark:text-slate-100">{m.label}</td>
                    <td className="px-2 py-2 text-center">{m.totalKunjungan}</td>
                    <td className="px-2 py-2 text-center">{m.totalTest}</td>
                    <td className="px-2 py-2 text-center">{formatPctTdd(m.inm1Pct)}</td>
                    <td className="px-2 py-2 text-center">{formatPctTdd(m.imu2Pct)}</td>
                    <td className="px-2 py-2 text-center font-semibold text-[#0F766E] dark:text-teal-300">{formatPctTdd(m.tatPct)}</td>
                    <td className="px-2 py-2 text-center">{formatPctTdd(m.zeroSalahPct)}</td>
                    <td className="px-2 py-2 text-center">{formatPctTdd(m.rejectPct)}</td>
                    <td className="px-2 py-2 text-center">{formatPctTdd(m.pmiPct)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="rounded-2xl border border-emerald-900/10 bg-white p-4 shadow-sm dark:border-white/10 dark:bg-[#0D1A15]">
          <h4 className="mb-3 text-sm font-bold text-slate-900 dark:text-white">Top 15 Pemeriksaan</h4>
          {stats.top15Tests.length === 0 ? (
            <p className="py-6 text-center text-xs text-slate-400">Belum ada data pemeriksaan pada periode ini.</p>
          ) : (
            <div className="max-h-72 space-y-2 overflow-y-auto pr-1">
              {stats.top15Tests.map((t, idx) => (
                <div key={t.name} className="flex items-center justify-between gap-2 rounded-lg bg-slate-50 px-2.5 py-1.5 text-xs dark:bg-white/5">
                  <div className="min-w-0">
                    <p className="truncate font-medium text-slate-800 dark:text-slate-100">
                      <span className="mr-1.5 font-mono text-[10px] text-slate-400">#{idx + 1}</span>
                      {t.name}
                    </p>
                    <p className="text-[10px] text-slate-500 dark:text-slate-400">
                      {t.kategori} {t.isRujukan ? '• Rujukan Luar' : ''}
                    </p>
                  </div>
                  <span className="shrink-0 font-mono text-xs font-bold tabular-nums text-[#064E3B] dark:text-emerald-300">
                    {t.count}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
