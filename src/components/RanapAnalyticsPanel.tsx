import { useEffect, useMemo, useRef, useState } from 'react';
import Chart from 'chart.js/auto';
import { Baby, Download, FileSpreadsheet, Presentation } from 'lucide-react';
import type {
  RanapAnnualSeriesItem,
  RanapBootstrapBundle,
  RanapZoneCode,
  UserProfile,
} from '../shared/types';
import { computeRanapAnalytics, MONTH_LABELS_ID, RANAP_ZONES } from '../shared/ranap';
import { computeFatmawatiKinerja, FATMAWATI_KINERJA_DEFS } from '../shared/fatmawati';


interface RanapAnalyticsPanelProps {
  ranap: RanapBootstrapBundle;
  user: UserProfile;
  isDark: boolean;
  onToast: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

const CHART_PALETTE = [
  '#15803D',
  '#0EA5E9',
  '#D97706',
  '#064E3B',
  '#7C3AED',
  '#DC2626',
  '#0D9488',
  '#EC4899',
];

const SHORT_MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Ags', 'Sep', 'Okt', 'Nov', 'Des'];

function AnnualSeriesChartCard({
  series,
  isDark,
}: {
  series: RanapAnnualSeriesItem;
  isDark: boolean;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const textColor = isDark ? '#CBD5E1' : '#334155';
    const gridColor = isDark ? 'rgba(255,255,255,0.08)' : 'rgba(15,30,23,0.08)';
    const topRows = [...series.rows]
      .filter((r) => r.total > 0)
      .sort((a, b) => b.total - a.total)
      .slice(0, 6);

    const datasets =
      topRows.length > 0
        ? topRows.map((row, idx) => ({
            label: row.label.length > 22 ? `${row.label.slice(0, 20)}…` : row.label,
            data: row.months,
            backgroundColor: CHART_PALETTE[idx % CHART_PALETTE.length],
            borderRadius: 4,
            maxBarThickness: 18,
          }))
        : [
            {
              label: 'Belum Ada Data',
              data: new Array(12).fill(0),
              backgroundColor: isDark ? '#243B31' : '#DCE5DF',
              borderRadius: 4,
            },
          ];

    const chart = new Chart(canvas, {
      type: 'bar',
      data: {
        labels: SHORT_MONTHS,
        datasets,
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: {
            position: 'bottom',
            labels: {
              color: textColor,
              boxWidth: 10,
              boxHeight: 10,
              padding: 10,
              font: { size: 10 },
            },
          },
        },
        scales: {
          x: {
            stacked: topRows.length > 3,
            ticks: { color: textColor, font: { size: 10 } },
            grid: { display: false },
          },
          y: {
            stacked: topRows.length > 3,
            beginAtZero: true,
            ticks: { color: textColor, precision: 0, font: { size: 10 } },
            grid: { color: gridColor },
          },
        },
      },
    });
    return () => chart.destroy();
  }, [series, isDark]);

  return (
    <div className="bg-white dark:bg-[#111D18] border border-[#DCE5DF] dark:border-[#243B31] rounded-3xl p-4 space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <h4 className="text-xs font-bold text-[#0F1E17] dark:text-white truncate">{series.title}</h4>
        <span className="text-[11px] font-mono tabular-nums font-bold text-[#15803D] dark:text-[#34D399] shrink-0">
          Σ {series.grandTotal}
        </span>
      </div>
      <div className="h-52 relative">
        <canvas ref={canvasRef} />
      </div>
    </div>
  );
}

export function RanapAnalyticsPanel({ ranap, user, isDark, onToast }: RanapAnalyticsPanelProps) {
  const now = new Date();
  const [zoneScope, setZoneScope] = useState<RanapZoneCode | 'ALL'>('ALL');
  const [periodType, setPeriodType] = useState<'Bulanan' | 'Triwulan' | 'Tahunan'>('Tahunan');
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth() + 1);
  const [quarter, setQuarter] = useState<'Q1' | 'Q2' | 'Q3' | 'Q4'>('Q4');
  const [chartGroup, setChartGroup] = useState<'ALL' | 'demografi' | 'klinis' | 'keselamatan'>('ALL');
  const [recapKey, setRecapKey] = useState<string>('');

  const bjCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const trendCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const icdCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const analytics = useMemo(
    () =>
      computeRanapAnalytics(
        ranap.beds,
        ranap.episodes,
        ranap.qualityLogs,
        ranap.settings,
        zoneScope,
        periodType,
        year,
        month,
        quarter,
        ranap.bayiRawatGabung || [],
        ranap.references,
        ranap.sensusShifts || []
      ),
    [
      ranap.beds,
      ranap.episodes,
      ranap.qualityLogs,
      ranap.settings,
      ranap.bayiRawatGabung,
      ranap.references,
      ranap.sensusShifts,
      zoneScope,
      periodType,
      year,
      month,
      quarter,
    ]
  );

  const fatmawatiSummary = useMemo(() => {
    const pad2 = (n: number) => String(n).padStart(2, '0');
    const lastDay = (y: number, m: number) => new Date(y, m, 0).getDate();
    let tglAwal = `${year}-01-01`;
    let tglAkhir = `${year}-12-31`;
    if (periodType === 'Bulanan') {
      tglAwal = `${year}-${pad2(month)}-01`;
      tglAkhir = `${year}-${pad2(month)}-${pad2(lastDay(year, month))}`;
    } else if (periodType === 'Triwulan') {
      const qNum = Number(String(quarter).replace(/\D/g, '')) || 1;
      const mStart = (qNum - 1) * 3 + 1;
      const mEnd = mStart + 2;
      tglAwal = `${year}-${pad2(mStart)}-01`;
      tglAkhir = `${year}-${pad2(mEnd)}-${pad2(lastDay(year, mEnd))}`;
    }
    return computeFatmawatiKinerja(ranap, { tglAwal, tglAkhir });
  }, [ranap, periodType, year, month, quarter]);

  const activeRecap = useMemo(() => {
    const found = analytics.annualSeries.find((s) => s.key === recapKey);
    return found || analytics.annualSeries[0] || null;
  }, [analytics.annualSeries, recapKey]);

  const filteredAnnualCharts = useMemo(
    () =>
      chartGroup === 'ALL'
        ? analytics.annualSeries
        : analytics.annualSeries.filter((s) => s.group === chartGroup),
    [analytics.annualSeries, chartGroup]
  );

  // Diagram Barber-Johnson (TOI vs ALOS with efficient region)
  useEffect(() => {
    const canvas = bjCanvasRef.current;
    if (!canvas) return;
    const textColor = isDark ? '#CBD5E1' : '#334155';
    const gridColor = isDark ? 'rgba(255,255,255,0.08)' : 'rgba(15,30,23,0.08)';
    const bj = analytics.barberJohnsonPoint;
    const maxToi = Math.max(6, Math.ceil(bj.toi + 2));
    const maxAlos = Math.max(12, Math.ceil(bj.alos + 2));

    const chart = new Chart(canvas, {
      type: 'scatter',
      data: {
        datasets: [
          {
            label: 'Daerah Efisien (TOI 1–3, ALOS 3–9)',
            data: [
              { x: ranap.settings.toiMin, y: ranap.settings.alosMin },
              { x: ranap.settings.toiMax, y: ranap.settings.alosMin },
              { x: ranap.settings.toiMax, y: ranap.settings.alosMax },
              { x: ranap.settings.toiMin, y: ranap.settings.alosMax },
              { x: ranap.settings.toiMin, y: ranap.settings.alosMin },
            ],
            showLine: true,
            fill: true,
            backgroundColor: isDark ? 'rgba(21,128,61,0.22)' : 'rgba(21,128,61,0.14)',
            borderColor: '#15803D',
            borderWidth: 2,
            pointRadius: 0,
            order: 2,
          },
          {
            label: 'Posisi RSUD / Zona',
            data: [{ x: bj.toi, y: bj.alos }],
            backgroundColor: bj.inEfficientRegion ? '#15803D' : '#D97706',
            borderColor: '#FFFFFF',
            borderWidth: 2,
            pointRadius: 8,
            pointHoverRadius: 10,
            order: 1,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { labels: { color: textColor, font: { size: 11 } } },
          tooltip: {
            callbacks: {
              label: (ctx) => {
                const pt = ctx.raw as { x: number; y: number };
                return `${ctx.dataset.label}: TOI ${pt.x} hr, ALOS ${pt.y} hr`;
              },
            },
          },
        },
        scales: {
          x: {
            min: 0,
            max: maxToi,
            title: { display: true, text: 'TOI (Hari)', color: textColor },
            ticks: { color: textColor },
            grid: { color: gridColor },
          },
          y: {
            min: 0,
            max: maxAlos,
            title: { display: true, text: 'ALOS (Hari)', color: textColor },
            ticks: { color: textColor },
            grid: { color: gridColor },
          },
        },
      },
    });
    return () => chart.destroy();
  }, [analytics.barberJohnsonPoint, isDark, ranap.settings.alosMax, ranap.settings.alosMin, ranap.settings.toiMax, ranap.settings.toiMin]);

  // Monthly Admisi / Pulang Trend
  useEffect(() => {
    const canvas = trendCanvasRef.current;
    if (!canvas) return;
    const textColor = isDark ? '#CBD5E1' : '#334155';
    const gridColor = isDark ? 'rgba(255,255,255,0.08)' : 'rgba(15,30,23,0.08)';
    const chart = new Chart(canvas, {
      type: 'bar',
      data: {
        labels: analytics.monthly.map((m) => m.shortLabel),
        datasets: [
          { label: 'Admisi', data: analytics.monthly.map((m) => m.admisi), backgroundColor: '#15803D', borderRadius: 6 },
          { label: 'Pulang', data: analytics.monthly.map((m) => m.pulang), backgroundColor: isDark ? '#60A5FA' : '#0EA5E9', borderRadius: 6 },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { labels: { color: textColor, font: { size: 11 } } } },
        scales: {
          x: { ticks: { color: textColor }, grid: { display: false } },
          y: { ticks: { color: textColor }, grid: { color: gridColor }, beginAtZero: true },
        },
      },
    });
    return () => chart.destroy();
  }, [analytics.monthly, isDark]);

  // Top 10 ICD-10 Horizontal Bar
  useEffect(() => {
    const canvas = icdCanvasRef.current;
    if (!canvas) return;
    const textColor = isDark ? '#CBD5E1' : '#334155';
    const gridColor = isDark ? 'rgba(255,255,255,0.08)' : 'rgba(15,30,23,0.08)';
    const chart = new Chart(canvas, {
      type: 'bar',
      data: {
        labels: analytics.topIcd10.map((x) => `${x.kode} · ${x.nama.slice(0, 26)}`),
        datasets: [
          {
            label: 'Jumlah Kasus',
            data: analytics.topIcd10.map((x) => x.jumlah),
            backgroundColor: '#064E3B',
            borderRadius: 6,
          },
        ],
      },
      options: {
        indexAxis: 'y',
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { display: false } },
        scales: {
          x: { ticks: { color: textColor, precision: 0 }, grid: { color: gridColor }, beginAtZero: true },
          y: { ticks: { color: textColor, font: { size: 11 } }, grid: { display: false } },
        },
      },
    });
    return () => chart.destroy();
  }, [analytics.topIcd10, isDark]);

  const eff = analytics.efficiency;
  const s = ranap.settings;
  const bayi = analytics.bayiRawatGabung;
  const sensus = analytics.sensusCompliance;

  const hpSourceLabel =
    sensus.hpSource === 'SENSUS'
      ? 'Sensus SHRI'
      : sensus.hpSource === 'HYBRID'
        ? 'Hibrida Sensus + Episode'
        : 'Transaksi Episode';
  const sensusMissing = Math.max(0, sensus.expected - sensus.filled);

  const kpiCards = [
    { label: 'BOR', value: `${eff.bor}%`, target: `Ideal ${s.borMin}–${s.borMax}%`, ok: eff.bor >= s.borMin && eff.bor <= s.borMax },
    { label: 'ALOS', value: `${eff.alos} hr`, target: `Ideal ${s.alosMin}–${s.alosMax} hr`, ok: eff.alos >= s.alosMin && eff.alos <= s.alosMax },
    { label: 'TOI', value: `${eff.toi} hr`, target: `Ideal ${s.toiMin}–${s.toiMax} hr`, ok: eff.toi >= s.toiMin && eff.toi <= s.toiMax },
    { label: 'BTO (Thn)', value: `${eff.btoAnnualized}x`, target: `Ideal ${s.btoMinThn}–${s.btoMaxThn}x`, ok: eff.btoAnnualized >= s.btoMinThn && eff.btoAnnualized <= s.btoMaxThn },
    { label: 'NDR', value: `${eff.ndr}‰`, target: `Maks ${s.ndrMaxPermil}‰`, ok: eff.ndr <= s.ndrMaxPermil },
    { label: 'GDR', value: `${eff.gdr}‰`, target: `Maks ${s.gdrMaxPermil}‰`, ok: eff.gdr <= s.gdrMaxPermil },
    {
      label: 'Kepatuhan Sensus',
      value: `${sensus.pct}%`,
      target: `${sensus.filled}/${sensus.expected} shift (Target ≥ 95%)`,
      ok: sensus.pct >= 95,
    },
  ];

  const mutuMonthlyRows = [
    { label: 'BOR (%)', values: analytics.monthly.map((m) => `${m.bor}%`), summary: `${eff.bor}%` },
    { label: 'ALOS (Hari)', values: analytics.monthly.map((m) => `${m.alos}`), summary: `${eff.alos}` },
    { label: 'TOI (Hari)', values: analytics.monthly.map((m) => `${m.toi}`), summary: `${eff.toi}` },
    { label: 'BTO (Kali)', values: analytics.monthly.map((m) => `${m.bto}`), summary: `${eff.bto}` },
    { label: 'NDR (‰)', values: analytics.monthly.map((m) => `${m.ndr}`), summary: `${eff.ndr}` },
    { label: 'GDR (‰)', values: analytics.monthly.map((m) => `${m.gdr}`), summary: `${eff.gdr}` },
  ];

  return (
    <div className="space-y-6">
      {/* Filter & Export Bar */}
      <div className="bg-white dark:bg-[#111D18] border border-[#DCE5DF] dark:border-[#243B31] rounded-3xl p-4 flex flex-col xl:flex-row xl:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={zoneScope}
            onChange={(e) => setZoneScope(e.target.value as RanapZoneCode | 'ALL')}
            className="px-3 py-2 rounded-xl bg-[#F6F9F7] dark:bg-[#0D1713] border border-[#DCE5DF] dark:border-[#243B31] text-xs font-semibold text-[#0F1E17] dark:text-white"
          >
            <option value="ALL">Semua 5 Zona ({ranap.beds.length} Bed)</option>
            {RANAP_ZONES.map((z) => (
              <option key={z.kode} value={z.kode}>{z.nama}</option>
            ))}
          </select>

          <select
            value={periodType}
            onChange={(e) => setPeriodType(e.target.value as 'Bulanan' | 'Triwulan' | 'Tahunan')}
            className="px-3 py-2 rounded-xl bg-[#F6F9F7] dark:bg-[#0D1713] border border-[#DCE5DF] dark:border-[#243B31] text-xs font-semibold text-[#0F1E17] dark:text-white"
          >
            <option value="Tahunan">Tahunan</option>
            <option value="Triwulan">Triwulan</option>
            <option value="Bulanan">Bulanan</option>
          </select>

          <input
            type="number"
            value={year}
            onChange={(e) => setYear(Number(e.target.value) || now.getFullYear())}
            className="w-20 px-3 py-2 rounded-xl bg-[#F6F9F7] dark:bg-[#0D1713] border border-[#DCE5DF] dark:border-[#243B31] text-xs font-mono text-[#0F1E17] dark:text-white"
          />

          {periodType === 'Bulanan' && (
            <select value={month} onChange={(e) => setMonth(Number(e.target.value))} className="px-3 py-2 rounded-xl bg-[#F6F9F7] dark:bg-[#0D1713] border border-[#DCE5DF] dark:border-[#243B31] text-xs">
              {MONTH_LABELS_ID.map((m, i) => (
                <option key={m} value={i + 1}>{m}</option>
              ))}
            </select>
          )}

          {periodType === 'Triwulan' && (
            <select value={quarter} onChange={(e) => setQuarter(e.target.value as 'Q1' | 'Q2' | 'Q3' | 'Q4')} className="px-3 py-2 rounded-xl bg-[#F6F9F7] dark:bg-[#0D1713] border border-[#DCE5DF] dark:border-[#243B31] text-xs">
              <option value="Q1">Q1 (Jan–Mar)</option>
              <option value="Q2">Q2 (Apr–Jun)</option>
              <option value="Q3">Q3 (Jul–Sep)</option>
              <option value="Q4">Q4 (Okt–Des)</option>
            </select>
          )}

        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={async () => {
              const { exportRanapExcel } = await import('../lib/ranapExports');
              exportRanapExcel(analytics, ranap.settings, ranap.bayiRawatGabung || []);
              onToast('Laporan Excel Rawat Inap berhasil diunduh.', 'success');
            }}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#E8F5EC] dark:bg-[#163125] hover:bg-[#D5ECDC] text-[#064E3B] dark:text-[#34D399] text-xs font-bold cursor-pointer whitespace-nowrap"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            Excel .xlsx
          </button>
          <button
            type="button"
            onClick={async () => {
              const { exportRanapPdf } = await import('../lib/ranapExports');
              await exportRanapPdf(analytics, ranap.settings, user);
              onToast('Laporan PDF Rawat Inap berhasil diunduh.', 'success');
            }}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#064E3B] dark:bg-[#15803D] hover:bg-[#053D2E] text-white text-xs font-bold cursor-pointer whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            PDF Formal
          </button>
          <button
            type="button"
            onClick={async () => {
              const { exportRanapPptx } = await import('../lib/ranapExports');
              await exportRanapPptx(analytics, ranap.settings, user);
              onToast('Presentasi PPTX Rawat Inap (10 slide) berhasil diunduh.', 'success');
            }}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[#DCE5DF] dark:border-[#243B31] text-[#0F1E17] dark:text-white hover:border-[#15803D] text-xs font-bold cursor-pointer whitespace-nowrap"
          >
            <Presentation className="w-3.5 h-3.5" />
            PPTX (10 Slide)
          </button>
        </div>
      </div>

      {/* 7 Efficiency & Sensus KPIs */}
      <div className="space-y-2.5">
        <div className="grid grid-cols-2 md:grid-cols-4 xl:grid-cols-7 gap-3">
          {kpiCards.map((c) => (
            <div key={c.label} className="bg-white dark:bg-[#111D18] border border-[#DCE5DF] dark:border-[#243B31] rounded-2xl p-4">
              <div className="text-[11px] font-bold text-[#55695E] dark:text-[#9BB2A5]">{c.label}</div>
              <div className="text-2xl font-bold font-mono tabular-nums text-[#0F1E17] dark:text-white mt-1">{c.value}</div>
              <div className={`text-[11px] font-semibold mt-1 ${c.ok ? 'text-[#15803D] dark:text-[#34D399]' : 'text-amber-600 dark:text-amber-400'}`}>
                {c.target} · {c.ok ? 'Ideal' : 'Evaluasi'}
              </div>
            </div>
          ))}
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 rounded-2xl bg-[#F6F9F7] dark:bg-[#0D1713] border border-[#DCE5DF] dark:border-[#243B31] text-[11px] text-[#55695E] dark:text-[#9BB2A5]">
          <span>
            Basis Hari Perawatan (HP): <strong className="text-[#0F1E17] dark:text-white">{hpSourceLabel}</strong> · Total HP{' '}
            <strong className="font-mono tabular-nums text-[#0F1E17] dark:text-white">{eff.hariPerawatan}</strong> hari · Pasien Keluar{' '}
            <strong className="font-mono tabular-nums text-[#0F1E17] dark:text-white">{eff.pasienKeluarTotal}</strong> · Tempat Tidur{' '}
            <strong className="font-mono tabular-nums text-[#0F1E17] dark:text-white">{eff.jumlahBed}</strong>
          </span>
          <span className="font-mono tabular-nums">
            Sensus SHRI: {sensus.filled}/{sensus.expected} ({sensus.pct}%){sensusMissing > 0 ? ` · ${sensusMissing} shift belum lapor` : ' · Lengkap'}
          </span>
        </div>
      </div>

      {/* Soft-Pink Summary Strip: Bayi Rawat Gabung (Non-BOR Kemenkes) */}
      <div className="bg-[#FDF2F8] dark:bg-[#3B1225] border border-[#FBCFE8] dark:border-[#6B2142] rounded-3xl p-4 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-[#BE185D] text-white flex items-center justify-center shrink-0">
              <Baby className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-[#831843] dark:text-white">
                Ringkasan Bayi Rawat Gabung (Non-BOR Kemenkes)
              </h3>
              <p className="text-[11px] text-[#9D174D] dark:text-[#FBCFE8]">
                Tercatat terpisah dari BOR tempat tidur dewasa · Periode {analytics.periodLabel} · {analytics.scopeLabel}
              </p>
            </div>
          </div>
          <div className="text-[11px] font-semibold text-[#9D174D] dark:text-[#FBCFE8]">
            Dirujuk: <strong className="font-mono">{bayi.dirujuk}</strong> · Meninggal:{' '}
            <strong className="font-mono">{bayi.meninggal}</strong>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
          {[
            { label: 'Aktif Saat Ini', val: bayi.aktifSaatIni, sub: 'Sedang rawat gabung' },
            { label: 'Total Periode', val: bayi.totalPeriode, sub: `Normal ${bayi.normalPeriode} · SC ${bayi.scPeriode}` },
            { label: 'Pulang Bersama Ibu', val: bayi.pulangBersamaIbu, sub: 'Pulang sehat' },
            { label: 'Eskalasi Perinatologi', val: bayi.pindahPerina, sub: 'Alih rawat Perina' },
            { label: 'Eskalasi NICU', val: bayi.pindahNicu, sub: 'Perawatan intensif' },
          ].map((item) => (
            <div
              key={item.label}
              className="bg-white/90 dark:bg-[#2A0D1A] border border-[#FBCFE8] dark:border-[#6B2142] rounded-2xl p-3"
            >
              <div className="text-[11px] font-semibold text-[#9D174D] dark:text-[#F9A8D4]">{item.label}</div>
              <div className="text-xl font-bold font-mono tabular-nums text-[#831843] dark:text-white mt-0.5">
                {item.val}
              </div>
              <div className="text-[10px] text-[#9D174D]/80 dark:text-[#FBCFE8]/80 mt-0.5">{item.sub}</div>
            </div>
          ))}
        </div>
      </div>

      {/* Diagram Barber-Johnson + Monthly Trend */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
        <div className="bg-white dark:bg-[#111D18] border border-[#DCE5DF] dark:border-[#243B31] rounded-3xl p-5 space-y-3">
          <div>
            <h3 className="text-base font-bold text-[#0F1E17] dark:text-white">Diagram Barber-Johnson</h3>
            <p className="text-xs text-[#55695E] dark:text-[#9BB2A5]">
              TOI <strong className="font-mono">{analytics.barberJohnsonPoint.toi}</strong> hr · ALOS{' '}
              <strong className="font-mono">{analytics.barberJohnsonPoint.alos}</strong> hr ·{' '}
              <span className={analytics.barberJohnsonPoint.inEfficientRegion ? 'text-[#15803D] dark:text-[#34D399] font-semibold' : 'text-amber-600 dark:text-amber-400 font-semibold'}>
                {analytics.barberJohnsonPoint.inEfficientRegion ? 'Di Dalam Daerah Efisien' : 'Perlu Evaluasi'}
              </span>
            </p>
          </div>
          <div className="h-72 relative">
            <canvas ref={bjCanvasRef} />
          </div>
        </div>

        <div className="bg-white dark:bg-[#111D18] border border-[#DCE5DF] dark:border-[#243B31] rounded-3xl p-5 space-y-3">
          <div>
            <h3 className="text-base font-bold text-[#0F1E17] dark:text-white">Tren Admisi &amp; Pulang Bulanan</h3>
            <p className="text-xs text-[#55695E] dark:text-[#9BB2A5]">
              {analytics.scopeLabel} · Tahun {year}
            </p>
          </div>
          <div className="h-72 relative">
            <canvas ref={trendCanvasRef} />
          </div>
        </div>
      </div>

      {/* Top 10 ICD-10 + Per Zona Comparison */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
        <div className="bg-white dark:bg-[#111D18] border border-[#DCE5DF] dark:border-[#243B31] rounded-3xl p-5 space-y-3">
          <h3 className="text-base font-bold text-[#0F1E17] dark:text-white">Top 10 Diagnosis ICD-10</h3>
          {analytics.topIcd10.length > 0 ? (
            <div className="h-72 relative">
              <canvas ref={icdCanvasRef} />
            </div>
          ) : (
            <div className="h-72 flex items-center justify-center text-xs text-[#55695E] dark:text-[#9BB2A5]">
              Belum ada data diagnosis pada periode ini.
            </div>
          )}
        </div>

        <div className="bg-white dark:bg-[#111D18] border border-[#DCE5DF] dark:border-[#243B31] rounded-3xl overflow-hidden">
          <div className="px-5 py-4 border-b border-[#E6EEE9] dark:border-[#1E3129]">
            <h3 className="text-base font-bold text-[#0F1E17] dark:text-white">Perbandingan 5 Zona Rawat Inap</h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-[#DCE5DF] dark:border-[#243B31] text-[11px] font-bold text-[#55695E] dark:text-[#9BB2A5]">
                  <th className="py-2.5 px-4">Zona</th>
                  <th className="py-2.5 px-2 text-right">Bed</th>
                  <th className="py-2.5 px-2 text-right">Aktif</th>
                  <th className="py-2.5 px-2 text-right">BOR %</th>
                  <th className="py-2.5 px-2 text-right">ALOS</th>
                  <th className="py-2.5 px-2 text-right">TOI</th>
                  <th className="py-2.5 px-3 text-right">NDR ‰</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EEF3F0] dark:divide-[#1D2F27]">
                {analytics.byZone.map((z) => (
                  <tr key={z.kodeZona} className="hover:bg-[#F7FAF8] dark:hover:bg-[#15241D]">
                    <td className="py-2.5 px-4 font-semibold text-[#0F1E17] dark:text-white whitespace-nowrap">{z.namaZona}</td>
                    <td className="py-2.5 px-2 text-right font-mono tabular-nums">{z.totalBed}</td>
                    <td className="py-2.5 px-2 text-right font-mono tabular-nums">{z.aktif}</td>
                    <td className="py-2.5 px-2 text-right font-mono tabular-nums font-bold">{z.bor}%</td>
                    <td className="py-2.5 px-2 text-right font-mono tabular-nums">{z.alos}</td>
                    <td className="py-2.5 px-2 text-right font-mono tabular-nums">{z.toi}</td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums">{z.ndr}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* 10 Indikator Mutu Table */}
      <div className="bg-white dark:bg-[#111D18] border border-[#DCE5DF] dark:border-[#243B31] rounded-3xl overflow-hidden">
        <div className="px-5 py-4 border-b border-[#E6EEE9] dark:border-[#1E3129]">
          <h3 className="text-base font-bold text-[#0F1E17] dark:text-white">
            10 Indikator Mutu Rawat Inap (IMP-U / INM / SPM / Perdir)
          </h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-[#DCE5DF] dark:border-[#243B31] text-[11px] font-bold text-[#55695E] dark:text-[#9BB2A5]">
                <th className="py-2.5 px-4">Kategori</th>
                <th className="py-2.5 px-4">Indikator Mutu</th>
                <th className="py-2.5 px-3 text-right">N / D</th>
                <th className="py-2.5 px-3 text-right">Capaian</th>
                <th className="py-2.5 px-3 text-right">Target</th>
                <th className="py-2.5 px-4 text-right">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EEF3F0] dark:divide-[#1D2F27]">
              {analytics.indicators.map((ind) => (
                <tr key={ind.kode} className="hover:bg-[#F7FAF8] dark:hover:bg-[#15241D]">
                  <td className="py-2.5 px-4 font-mono text-[#55695E] dark:text-[#9BB2A5] whitespace-nowrap">{ind.kategori}</td>
                  <td className="py-2.5 px-4 font-medium text-[#0F1E17] dark:text-white">{ind.nama}</td>
                  <td className="py-2.5 px-3 text-right font-mono tabular-nums">{ind.numerator}/{ind.denominator}</td>
                  <td className="py-2.5 px-3 text-right font-mono tabular-nums font-bold">{ind.capaian}%</td>
                  <td className="py-2.5 px-3 text-right font-mono tabular-nums text-[#55695E] dark:text-[#9BB2A5]">{ind.targetLabel}</td>
                  <td className="py-2.5 px-4 text-right whitespace-nowrap">
                    <span className={`font-bold ${ind.status === 'TERCAPAI' ? 'text-[#15803D] dark:text-[#34D399]' : ind.status === 'EVALUASI' ? 'text-amber-600 dark:text-amber-400' : 'text-[#55695E] dark:text-[#9BB2A5]'}`}>
                      {ind.status}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* 16 Grafik Analitik Bulanan (Januari - Desember) */}
      <div className="space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-bold text-[#0F1E17] dark:text-white">
              16 Grafik Analitik Bulanan Rawat Inap (Januari–Desember {year})
            </h3>
            <p className="text-xs text-[#55695E] dark:text-[#9BB2A5]">
              Distribusi bulanan pasien berdasarkan demografi, DPJP, cara keluar, insiden keselamatan, dan surveilans PPI
            </p>
          </div>
          <div className="inline-flex flex-wrap gap-1.5 bg-white dark:bg-[#111D18] border border-[#DCE5DF] dark:border-[#243B31] rounded-2xl p-1">
            {[
              { id: 'ALL', label: `Semua (${analytics.annualSeries.length})` },
              { id: 'demografi', label: 'Demografi & Kunjungan (7)' },
              { id: 'klinis', label: 'DPJP, Keluar & Rujuk (5)' },
              { id: 'keselamatan', label: 'Insiden, SKP & PPI (4)' },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setChartGroup(tab.id as typeof chartGroup)}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold cursor-pointer whitespace-nowrap transition-colors ${
                  chartGroup === tab.id
                    ? 'bg-[#064E3B] dark:bg-[#15803D] text-white'
                    : 'text-[#55695E] dark:text-[#9BB2A5] hover:bg-[#F3F6F4] dark:hover:bg-[#16261F]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {filteredAnnualCharts.map((series) => (
            <AnnualSeriesChartCard key={series.key} series={series} isDark={isDark} />
          ))}
        </div>
      </div>

      {/* TABEL REKAP 1: Rekapan Bulanan Lengkap (16 Kategori Tabbed) */}
      <div className="bg-white dark:bg-[#111D18] border border-[#DCE5DF] dark:border-[#243B31] rounded-3xl overflow-hidden">
        <div className="px-5 py-4 border-b border-[#E6EEE9] dark:border-[#1E3129] space-y-3">
          <div>
            <h3 className="text-base font-bold text-[#0F1E17] dark:text-white">
              Tabel Rekapan Bulanan Lengkap ({year})
            </h3>
            <p className="text-xs text-[#55695E] dark:text-[#9BB2A5]">
              Pilih salah satu dari 16 kategori untuk melihat rincian bulanan Januari–Desember beserta total tahunan
            </p>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {analytics.annualSeries.map((ser) => (
              <button
                key={ser.key}
                type="button"
                onClick={() => setRecapKey(ser.key)}
                className={`px-2.5 py-1.5 rounded-xl text-[11px] font-semibold cursor-pointer transition-colors ${
                  activeRecap?.key === ser.key
                    ? 'bg-[#064E3B] dark:bg-[#15803D] text-white'
                    : 'bg-[#F3F6F4] dark:bg-[#0D1713] text-[#55695E] dark:text-[#9BB2A5] hover:text-[#0F1E17] dark:hover:text-white'
                }`}
              >
                {ser.title}
              </button>
            ))}
          </div>
        </div>

        {activeRecap && (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-[#DCE5DF] dark:border-[#243B31] bg-[#F7FAF8] dark:bg-[#0D1713] text-[11px] font-bold text-[#55695E] dark:text-[#9BB2A5]">
                  <th className="py-2.5 px-4 sticky left-0 bg-[#F7FAF8] dark:bg-[#0D1713] min-w-[200px]">
                    {activeRecap.title}
                  </th>
                  {SHORT_MONTHS.map((m) => (
                    <th key={m} className="py-2.5 px-2 text-right font-mono">{m}</th>
                  ))}
                  <th className="py-2.5 px-3 text-right font-mono text-[#064E3B] dark:text-[#34D399]">TOTAL</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EEF3F0] dark:divide-[#1D2F27]">
                {activeRecap.rows.map((row) => (
                  <tr key={row.label} className="hover:bg-[#F7FAF8] dark:hover:bg-[#15241D]">
                    <td className="py-2 px-4 font-medium text-[#0F1E17] dark:text-white sticky left-0 bg-white dark:bg-[#111D18]">
                      {row.label}
                    </td>
                    {row.months.map((v, idx) => (
                      <td
                        key={idx}
                        className={`py-2 px-2 text-right font-mono tabular-nums ${
                          v > 0 ? 'text-[#0F1E17] dark:text-white' : 'text-[#9BB2A5] dark:text-[#445C51]'
                        }`}
                      >
                        {v}
                      </td>
                    ))}
                    <td className="py-2 px-3 text-right font-mono tabular-nums font-bold text-[#064E3B] dark:text-[#34D399]">
                      {row.total}
                    </td>
                  </tr>
                ))}
                <tr className="bg-[#E8F5EC]/60 dark:bg-[#163125]/60 font-bold">
                  <td className="py-2.5 px-4 text-[#064E3B] dark:text-[#34D399] sticky left-0 bg-[#E8F5EC] dark:bg-[#163125]">
                    TOTAL KESELURUHAN
                  </td>
                  {activeRecap.monthTotals.map((t, idx) => (
                    <td key={idx} className="py-2.5 px-2 text-right font-mono tabular-nums text-[#064E3B] dark:text-[#34D399]">
                      {t}
                    </td>
                  ))}
                  <td className="py-2.5 px-3 text-right font-mono tabular-nums text-[#064E3B] dark:text-[#34D399]">
                    {activeRecap.grandTotal}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* TABEL REKAP 2: Rekapan Mutu Pelayanan Rawat Inap (BOR / LOS / TOI / BTO / NDR / GDR) */}
      <div className="bg-white dark:bg-[#111D18] border border-[#DCE5DF] dark:border-[#243B31] rounded-3xl overflow-hidden">
        <div className="px-5 py-4 border-b border-[#E6EEE9] dark:border-[#1E3129]">
          <h3 className="text-base font-bold text-[#0F1E17] dark:text-white">
            Tabel Rekapan Mutu Pelayanan Rawat Inap (BOR / ALOS / TOI / BTO / NDR / GDR · {year})
          </h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-[#DCE5DF] dark:border-[#243B31] bg-[#F7FAF8] dark:bg-[#0D1713] text-[11px] font-bold text-[#55695E] dark:text-[#9BB2A5]">
                <th className="py-2.5 px-4 sticky left-0 bg-[#F7FAF8] dark:bg-[#0D1713] min-w-[140px]">Indikator</th>
                {SHORT_MONTHS.map((m) => (
                  <th key={m} className="py-2.5 px-2 text-right font-mono">{m}</th>
                ))}
                <th className="py-2.5 px-3 text-right font-mono text-[#064E3B] dark:text-[#34D399]">PERIODE</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EEF3F0] dark:divide-[#1D2F27]">
              {mutuMonthlyRows.map((row) => (
                <tr key={row.label} className="hover:bg-[#F7FAF8] dark:hover:bg-[#15241D]">
                  <td className="py-2.5 px-4 font-semibold text-[#0F1E17] dark:text-white sticky left-0 bg-white dark:bg-[#111D18]">
                    {row.label}
                  </td>
                  {row.values.map((val, idx) => (
                    <td key={idx} className="py-2.5 px-2 text-right font-mono tabular-nums text-[#0F1E17] dark:text-white">
                      {val}
                    </td>
                  ))}
                  <td className="py-2.5 px-3 text-right font-mono tabular-nums font-bold text-[#064E3B] dark:text-[#34D399]">
                    {row.summary}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* TABEL REKAP 3: Indikator Mutu Asesmen Awal <= 24 Jam */}
      <div className="bg-white dark:bg-[#111D18] border border-[#DCE5DF] dark:border-[#243B31] rounded-3xl overflow-hidden">
        <div className="px-5 py-4 border-b border-[#E6EEE9] dark:border-[#1E3129] flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h3 className="text-base font-bold text-[#0F1E17] dark:text-white">
              Laporan Indikator Mutu Asesmen Awal ≤ 24 Jam ({year})
            </h3>
            <p className="text-xs text-[#55695E] dark:text-[#9BB2A5]">
              Kepatuhan kelengkapan asesmen keperawatan &amp; medis awal pasien baru Rawat Inap · Target ≥ {s.targetAsesmen24J}%
            </p>
          </div>
          <span
            className={`text-xs font-bold ${
              analytics.asesmenAwalTotal.status === 'TERCAPAI'
                ? 'text-[#15803D] dark:text-[#34D399]'
                : analytics.asesmenAwalTotal.status === 'BELUM TERCAPAI'
                  ? 'text-amber-600 dark:text-amber-400'
                  : 'text-[#55695E]'
            }`}
          >
            Total Tahun: {analytics.asesmenAwalTotal.pct}% ({analytics.asesmenAwalTotal.num}/{analytics.asesmenAwalTotal.denum})
          </span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-[#DCE5DF] dark:border-[#243B31] bg-[#F7FAF8] dark:bg-[#0D1713] text-[11px] font-bold text-[#55695E] dark:text-[#9BB2A5]">
                <th className="py-2.5 px-4 sticky left-0 bg-[#F7FAF8] dark:bg-[#0D1713] min-w-[160px]">Komponen</th>
                {analytics.asesmenAwalMonthly.map((m) => (
                  <th key={m.monthIndex} className="py-2.5 px-2 text-right font-mono">{m.shortLabel}</th>
                ))}
                <th className="py-2.5 px-3 text-right font-mono text-[#064E3B] dark:text-[#34D399]">TOTAL</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EEF3F0] dark:divide-[#1D2F27]">
              <tr>
                <td className="py-2 px-4 font-semibold text-[#0F1E17] dark:text-white sticky left-0 bg-white dark:bg-[#111D18]">
                  Numerator (Patuh)
                </td>
                {analytics.asesmenAwalMonthly.map((m) => (
                  <td key={m.monthIndex} className="py-2 px-2 text-right font-mono tabular-nums">{m.num}</td>
                ))}
                <td className="py-2 px-3 text-right font-mono tabular-nums font-bold">{analytics.asesmenAwalTotal.num}</td>
              </tr>
              <tr>
                <td className="py-2 px-4 font-semibold text-[#0F1E17] dark:text-white sticky left-0 bg-white dark:bg-[#111D18]">
                  Denominator (Total)
                </td>
                {analytics.asesmenAwalMonthly.map((m) => (
                  <td key={m.monthIndex} className="py-2 px-2 text-right font-mono tabular-nums">{m.denum}</td>
                ))}
                <td className="py-2 px-3 text-right font-mono tabular-nums font-bold">{analytics.asesmenAwalTotal.denum}</td>
              </tr>
              <tr>
                <td className="py-2 px-4 font-semibold text-[#0F1E17] dark:text-white sticky left-0 bg-white dark:bg-[#111D18]">
                  Capaian (%)
                </td>
                {analytics.asesmenAwalMonthly.map((m) => (
                  <td key={m.monthIndex} className="py-2 px-2 text-right font-mono tabular-nums font-bold">
                    {m.denum > 0 ? `${m.pct}%` : '—'}
                  </td>
                ))}
                <td className="py-2 px-3 text-right font-mono tabular-nums font-bold text-[#064E3B] dark:text-[#34D399]">
                  {analytics.asesmenAwalTotal.denum > 0 ? `${analytics.asesmenAwalTotal.pct}%` : '—'}
                </td>
              </tr>
              <tr>
                <td className="py-2 px-4 font-semibold text-[#55695E] dark:text-[#9BB2A5] sticky left-0 bg-white dark:bg-[#111D18]">
                  Target (%)
                </td>
                {analytics.asesmenAwalMonthly.map((m) => (
                  <td key={m.monthIndex} className="py-2 px-2 text-right font-mono tabular-nums text-[#55695E] dark:text-[#9BB2A5]">
                    {m.target}%
                  </td>
                ))}
                <td className="py-2 px-3 text-right font-mono tabular-nums text-[#55695E] dark:text-[#9BB2A5]">
                  {analytics.asesmenAwalTotal.target}%
                </td>
              </tr>
              <tr>
                <td className="py-2 px-4 font-semibold text-[#0F1E17] dark:text-white sticky left-0 bg-white dark:bg-[#111D18]">
                  Status
                </td>
                {analytics.asesmenAwalMonthly.map((m) => (
                  <td
                    key={m.monthIndex}
                    className={`py-2 px-2 text-right text-[10px] font-bold whitespace-nowrap ${
                      m.status === 'TERCAPAI'
                        ? 'text-[#15803D] dark:text-[#34D399]'
                        : m.status === 'BELUM TERCAPAI'
                          ? 'text-amber-600 dark:text-amber-400'
                          : 'text-[#9BB2A5]'
                    }`}
                  >
                    {m.status === 'TERCAPAI' ? 'OK' : m.status === 'BELUM TERCAPAI' ? 'EVAL' : '—'}
                  </td>
                ))}
                <td
                  className={`py-2 px-3 text-right text-[10px] font-bold whitespace-nowrap ${
                    analytics.asesmenAwalTotal.status === 'TERCAPAI'
                      ? 'text-[#15803D] dark:text-[#34D399]'
                      : analytics.asesmenAwalTotal.status === 'BELUM TERCAPAI'
                        ? 'text-amber-600 dark:text-amber-400'
                        : 'text-[#9BB2A5]'
                  }`}
                >
                  {analytics.asesmenAwalTotal.status || '—'}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      {/* 5 Poin Kinerja Zona Fatmawati (Z01) */}
      {(zoneScope === 'ALL' || zoneScope === 'Z01') && (
        <div className="rounded-3xl bg-white dark:bg-[#111D18] border border-[#DCE5DF] dark:border-[#243B31] p-5 space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <h3 className="text-sm font-extrabold text-[#0F1E17] dark:text-white flex items-center gap-2">
                <Baby className="w-4 h-4 text-[#15803D] dark:text-[#34D399]" />
                Rekap 5 Poin Kinerja Zona Fatmawati (Z01 · KIA)
              </h3>
              <p className="text-xs text-[#55695E] dark:text-[#9BB2A5] mt-0.5">
                Periode {analytics.periodLabel} · Total Asuhan SOAP: <strong>{fatmawatiSummary.totalAsuhan}</strong> · Checklist: <strong>{fatmawatiSummary.avgChecklistPct !== null ? `${fatmawatiSummary.avgChecklistPct.toFixed(1)}%` : 'TDD'}</strong> · SOAP Lengkap: <strong>{fatmawatiSummary.soapLengkapPct !== null ? `${fatmawatiSummary.soapLengkapPct.toFixed(1)}%` : 'TDD'}</strong> · Bayi Gabung Z01 terdeduplikasi ({fatmawatiSummary.bayiLinkedCount}/{fatmawatiSummary.bayiGabungZ01Count})
              </p>
            </div>
            <span className="text-xs font-bold font-mono tabular-nums text-[#15803D] dark:text-[#34D399]">
              Total: {fatmawatiSummary.totalKinerja} poin
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
            {fatmawatiSummary.kinerjaItems.map((it) => (
              <div
                key={it.key}
                className="rounded-2xl border border-[#DCE5DF] dark:border-[#243B31] bg-[#F6FAF7] dark:bg-[#0B1410] p-3.5 flex flex-col justify-between gap-2"
              >
                <p className="text-[11px] font-bold text-[#0F1E17] dark:text-white leading-snug">
                  {it.nomor}. {it.label}
                </p>
                <div className="flex items-baseline justify-between">
                  <span className="text-2xl font-extrabold font-mono tabular-nums text-[#064E3B] dark:text-[#34D399]">
                    {it.realisasi}
                  </span>
                  <span className="text-[11px] font-mono text-[#55695E] dark:text-[#9BB2A5]">
                    {it.target !== null ? `/${it.target}` : 'TDD'}
                  </span>
                </div>
                <span
                  className={`text-[10px] font-bold ${
                    it.status === 'TERCAPAI'
                      ? 'text-[#15803D] dark:text-[#34D399]'
                      : it.status === 'EVALUASI'
                        ? 'text-amber-600 dark:text-amber-400'
                        : 'text-[#9BB2A5]'
                  }`}
                >
                  {it.status === 'TDD' ? 'Target opsional' : `${it.capaianPct?.toFixed(1) ?? 0}% · ${it.status}`}
                </span>
              </div>
            ))}
          </div>

          {fatmawatiSummary.bidanRows.length > 0 && (
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b border-[#DCE5DF] dark:border-[#243B31] text-left text-[#55695E] dark:text-[#9BB2A5]">
                    <th className="py-2 pr-2">Bidan / Petugas</th>
                    {FATMAWATI_KINERJA_DEFS.map((d) => (
                      <th key={d.key} className="py-2 px-2 text-center whitespace-nowrap" title={d.label}>
                        {d.nomor}. {d.shortLabel}
                      </th>
                    ))}
                    <th className="py-2 px-2 text-right">Total</th>
                    <th className="py-2 px-2 text-right">Checklist</th>
                    <th className="py-2 pl-2 text-right">SOAP</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E9EFEA] dark:divide-[#1C2F27]">
                  {fatmawatiSummary.bidanRows.map((b) => (
                    <tr key={b.nama}>
                      <td className="py-2 pr-2 font-semibold text-[#0F1E17] dark:text-white whitespace-nowrap">{b.nama}</td>
                      {FATMAWATI_KINERJA_DEFS.map((d) => (
                        <td key={d.key} className="py-2 px-2 text-center font-mono tabular-nums">
                          {b.kinerja[d.key]}
                        </td>
                      ))}
                      <td className="py-2 px-2 text-right font-mono tabular-nums font-bold text-[#15803D] dark:text-[#34D399]">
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
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
