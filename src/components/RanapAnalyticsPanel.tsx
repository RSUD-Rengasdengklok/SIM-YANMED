import { useEffect, useMemo, useRef, useState } from 'react';
import Chart from 'chart.js/auto';
import { Download, FileSpreadsheet, Presentation } from 'lucide-react';
import type {
  RanapBootstrapBundle,
  RanapZoneCode,
  UserProfile,
} from '../shared/types';
import { computeRanapAnalytics, MONTH_LABELS_ID, RANAP_ZONES } from '../shared/ranap';
import { exportRanapExcel, exportRanapPdf, exportRanapPptx } from '../lib/ranapExports';

interface RanapAnalyticsPanelProps {
  ranap: RanapBootstrapBundle;
  user: UserProfile;
  isDark: boolean;
  onToast: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

export function RanapAnalyticsPanel({ ranap, user, isDark, onToast }: RanapAnalyticsPanelProps) {
  const now = new Date();
  const [zoneScope, setZoneScope] = useState<RanapZoneCode | 'ALL'>('ALL');
  const [periodType, setPeriodType] = useState<'Bulanan' | 'Triwulan' | 'Tahunan'>('Tahunan');
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth() + 1);
  const [quarter, setQuarter] = useState<'Q1' | 'Q2' | 'Q3' | 'Q4'>('Q4');

  const bjCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const trendCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const icdCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const analytics = useMemo(
    () => computeRanapAnalytics(ranap.beds, ranap.episodes, ranap.qualityLogs, ranap.settings, zoneScope, periodType, year, month, quarter),
    [ranap.beds, ranap.episodes, ranap.qualityLogs, ranap.settings, zoneScope, periodType, year, month, quarter]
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

  // Monthly Admisi / Pulang / BOR Trend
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

  const kpiCards = [
    { label: 'BOR', value: `${eff.bor}%`, target: `Ideal ${s.borMin}–${s.borMax}%`, ok: eff.bor >= s.borMin && eff.bor <= s.borMax },
    { label: 'ALOS', value: `${eff.alos} hr`, target: `Ideal ${s.alosMin}–${s.alosMax} hr`, ok: eff.alos >= s.alosMin && eff.alos <= s.alosMax },
    { label: 'TOI', value: `${eff.toi} hr`, target: `Ideal ${s.toiMin}–${s.toiMax} hr`, ok: eff.toi >= s.toiMin && eff.toi <= s.toiMax },
    { label: 'BTO (Thn)', value: `${eff.btoAnnualized}x`, target: `Ideal ${s.btoMinThn}–${s.btoMaxThn}x`, ok: eff.btoAnnualized >= s.btoMinThn && eff.btoAnnualized <= s.btoMaxThn },
    { label: 'NDR', value: `${eff.ndr}‰`, target: `Maks ${s.ndrMaxPermil}‰`, ok: eff.ndr <= s.ndrMaxPermil },
    { label: 'GDR', value: `${eff.gdr}‰`, target: `Maks ${s.gdrMaxPermil}‰`, ok: eff.gdr <= s.gdrMaxPermil },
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
            <option value="ALL">Semua 5 Zona (123 Bed)</option>
            {RANAP_ZONES.map((z) => (
              <option key={z.kode} value={z.kode}>{z.nama} ({z.totalBed} bed)</option>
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
            onClick={() => {
              exportRanapExcel(analytics, ranap.settings);
              onToast('Laporan Excel Rawat Inap berhasil diunduh.', 'success');
            }}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#E8F5EC] dark:bg-[#163125] hover:bg-[#D5ECDC] text-[#064E3B] dark:text-[#34D399] text-xs font-bold cursor-pointer whitespace-nowrap"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            Excel .xlsx
          </button>
          <button
            type="button"
            onClick={() => {
              exportRanapPdf(analytics, ranap.settings, user);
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

      {/* 6 Efficiency KPIs */}
      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3">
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

      {/* Diagram Barber-Johnson + Monthly Trend */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
        <div className="bg-white dark:bg-[#111D18] border border-[#DCE5DF] dark:border-[#243B31] rounded-3xl p-5 space-y-3">
          <div className="flex items-start justify-between gap-2">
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
    </div>
  );
}
