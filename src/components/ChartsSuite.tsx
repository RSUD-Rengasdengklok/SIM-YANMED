import { useEffect, useRef, useState } from 'react';
import {
  BarController,
  BarElement,
  CategoryScale,
  Chart,
  Filler,
  Legend,
  LinearScale,
  LineController,
  LineElement,
  PointElement,
  Tooltip,
} from 'chart.js';
import { AnalyticsSummary } from '../shared/types';
import { formatPct } from '../shared/dateUtils';
import { ASAL_PASIEN_DEFAULT, JAMINAN_DEFAULT } from '../shared/unitsData';

Chart.register(
  BarController,
  BarElement,
  LineController,
  LineElement,
  PointElement,
  CategoryScale,
  LinearScale,
  Tooltip,
  Legend,
  Filler
);

interface ChartsSuiteProps {
  analytics: AnalyticsSummary;
  darkMode: boolean;
}

type RecapTab = 'sif' | 'usia' | 'gender' | 'jaminan' | 'asal' | 'pemeriksaan';

export function ChartsSuite({ analytics, darkMode }: ChartsSuiteProps) {
  const [dailyMode, setDailyMode] = useState<'total' | 'shift'>('total');
  const [recapTab, setRecapTab] = useState<RecapTab>('sif');

  const dailyRef = useRef<HTMLCanvasElement | null>(null);
  const thoraxRef = useRef<HTMLCanvasElement | null>(null);
  const rejectRef = useRef<HTMLCanvasElement | null>(null);
  const sifRef = useRef<HTMLCanvasElement | null>(null);
  const usiaRef = useRef<HTMLCanvasElement | null>(null);
  const genderRef = useRef<HTMLCanvasElement | null>(null);
  const jaminanRef = useRef<HTMLCanvasElement | null>(null);
  const asalRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const instances: Array<{ destroy: () => void }> = [];
    const textColor = darkMode ? '#CBD5E1' : '#334155';
    const gridColor = darkMode ? 'rgba(255,255,255,0.08)' : 'rgba(15,30,23,0.07)';
    const mb = analytics.monthlyBreakdown;
    const dt = analytics.dailyTrend;
    const t = analytics.targets;
    const labels = mb.map((m) => m.label);
    const shortLabels = mb.map((m) => m.shortLabel);

    const mount = (canvas: HTMLCanvasElement | null, cfg: ConstructorParameters<typeof Chart>[1]) => {
      if (!canvas) return;
      instances.push(new Chart(canvas, cfg));
    };

    // 1. Daily visits trend chart
    if (dt.length > 0) {
      const avg = dt.length
        ? Math.round((dt.reduce((acc, p) => acc + p.total, 0) / dt.length) * 10) / 10
        : 0;
      if (dailyMode === 'total') {
        mount(dailyRef.current, {
          type: 'line',
          data: {
            labels: dt.map((p) => p.label),
            datasets: [
              {
                label: 'Total Kunjungan Harian',
                data: dt.map((p) => p.total),
                borderColor: '#15803D',
                backgroundColor: 'rgba(21,128,61,0.14)',
                borderWidth: 2.5,
                fill: true,
                tension: 0.32,
                pointRadius: 3.5,
                pointBackgroundColor: '#15803D',
              },
              {
                label: `Rata-rata (${avg}/hari)`,
                data: dt.map(() => avg),
                borderColor: '#0EA5E9',
                borderDash: [5, 5],
                borderWidth: 1.5,
                pointRadius: 0,
                fill: false,
              },
            ],
          },
          options: {
            responsive: true,
            maintainAspectRatio: false,
            interaction: { mode: 'index', intersect: false },
            plugins: { legend: { position: 'bottom', labels: { color: textColor, boxWidth: 12, font: { size: 11 } } } },
            scales: {
              y: { beginAtZero: true, ticks: { precision: 0, color: textColor }, grid: { color: gridColor } },
              x: { grid: { display: false }, ticks: { color: textColor, font: { size: 10 } } },
            },
          },
        });
      } else {
        mount(dailyRef.current, {
          type: 'bar',
          data: {
            labels: dt.map((p) => p.label),
            datasets: [
              { label: 'SIF 1 (Pagi)', data: dt.map((p) => p.sif1), backgroundColor: '#15803D', stack: 's', maxBarThickness: 22 },
              { label: 'SIF 2 (Siang)', data: dt.map((p) => p.sif2), backgroundColor: '#0284C7', stack: 's', maxBarThickness: 22 },
              { label: 'SIF 3 (Malam)', data: dt.map((p) => p.sif3), backgroundColor: '#D97706', stack: 's', borderRadius: 4, maxBarThickness: 22 },
            ],
          },
          options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: { legend: { position: 'bottom', labels: { color: textColor, boxWidth: 11, font: { size: 11 } } } },
            scales: {
              y: { stacked: true, beginAtZero: true, ticks: { precision: 0, color: textColor }, grid: { color: gridColor } },
              x: { stacked: true, grid: { display: false }, ticks: { color: textColor, font: { size: 10 } } },
            },
          },
        });
      }
    }

    // 2. Mutu Thorax Monthly Trend
    mount(thoraxRef.current, {
      type: 'line',
      data: {
        labels: shortLabels,
        datasets: [
          {
            label: 'Capaian Thorax (%)',
            data: mb.map((m) => m.capaianThorax),
            borderColor: '#1D4ED8',
            backgroundColor: 'rgba(29,78,216,0.12)',
            borderWidth: 2.5,
            fill: true,
            tension: 0.3,
            pointRadius: 4,
            pointBackgroundColor: mb.map((m) => (m.thoraxStatus === 'TERCAPAI' ? '#1D4ED8' : '#DC2626')),
            pointBorderColor: '#FFFFFF',
            pointBorderWidth: 1.5,
          },
          {
            label: `Target (>=${t.thoraxTargetPercent}%)`,
            data: mb.map(() => t.thoraxTargetPercent),
            borderColor: '#DC2626',
            borderDash: [6, 4],
            borderWidth: 1.6,
            pointRadius: 0,
            fill: false,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { position: 'bottom', labels: { color: textColor, boxWidth: 11, font: { size: 10 } } } },
        scales: {
          y: { min: 0, max: 100, ticks: { color: textColor, callback: (v) => `${v}%` }, grid: { color: gridColor } },
          x: { grid: { display: false }, ticks: { color: textColor, font: { size: 10 } } },
        },
      },
    });

    // 3. Reject Film Monthly Trend
    const maxRej = Math.ceil(Math.max(5, t.rejectMaxPercent * 2 + 1, ...mb.map((m) => m.angkaReject || 0)) + 1);
    mount(rejectRef.current, {
      type: 'bar',
      data: {
        labels: shortLabels,
        datasets: [
          {
            type: 'bar',
            label: 'Angka Reject (%)',
            data: mb.map((m) => m.angkaReject),
            backgroundColor: mb.map((m) => (m.rejectStatus === 'TERCAPAI' ? 'rgba(29,78,216,0.85)' : 'rgba(220,38,38,0.88)')),
            borderRadius: 6,
            maxBarThickness: 22,
          },
          {
            type: 'line',
            label: `Batas Maks (<=${t.rejectMaxPercent}%)`,
            data: mb.map(() => t.rejectMaxPercent),
            borderColor: '#DC2626',
            borderDash: [6, 4],
            borderWidth: 1.6,
            pointRadius: 0,
            fill: false,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { position: 'bottom', labels: { color: textColor, boxWidth: 11, font: { size: 10 } } } },
        scales: {
          y: { min: 0, max: maxRej, ticks: { color: textColor, callback: (v) => `${v}%` }, grid: { color: gridColor } },
          x: { grid: { display: false }, ticks: { color: textColor, font: { size: 10 } } },
        },
      },
    });

    const groupedOpts = {
      responsive: true,
      maintainAspectRatio: false,
      plugins: { legend: { position: 'bottom' as const, labels: { color: textColor, boxWidth: 11, font: { size: 10 } } } },
      scales: {
        y: { beginAtZero: true, ticks: { precision: 0, color: textColor }, grid: { color: gridColor } },
        x: { grid: { display: false }, ticks: { color: textColor, font: { size: 9 } } },
      },
    };

    // 4. 5 Monthly Grouped Bar Charts from Radiology Reference
    mount(sifRef.current, {
      type: 'bar',
      data: {
        labels,
        datasets: [
          { label: 'SIF 1', data: mb.map((m) => m.byShift['SIF 1']), backgroundColor: '#15803D', borderRadius: 4 },
          { label: 'SIF 2', data: mb.map((m) => m.byShift['SIF 2']), backgroundColor: '#0284C7', borderRadius: 4 },
          { label: 'SIF 3', data: mb.map((m) => m.byShift['SIF 3']), backgroundColor: '#D97706', borderRadius: 4 },
        ],
      },
      options: groupedOpts,
    });

    mount(usiaRef.current, {
      type: 'bar',
      data: {
        labels,
        datasets: [
          { label: 'Balita', data: mb.map((m) => m.byUsia.Balita), backgroundColor: '#0EA5E9', borderRadius: 4 },
          { label: 'Anak', data: mb.map((m) => m.byUsia.Anak), backgroundColor: '#10B981', borderRadius: 4 },
          { label: 'Dewasa', data: mb.map((m) => m.byUsia.Dewasa), backgroundColor: '#15803D', borderRadius: 4 },
          { label: 'Lansia', data: mb.map((m) => m.byUsia.Lansia), backgroundColor: '#D97706', borderRadius: 4 },
        ],
      },
      options: groupedOpts,
    });

    mount(genderRef.current, {
      type: 'bar',
      data: {
        labels,
        datasets: [
          { label: 'Laki-laki', data: mb.map((m) => m.byGender['Laki-laki']), backgroundColor: '#1D4ED8', borderRadius: 4 },
          { label: 'Perempuan', data: mb.map((m) => m.byGender.Perempuan), backgroundColor: '#E11D48', borderRadius: 4 },
        ],
      },
      options: groupedOpts,
    });

    const jColors = ['#15803D', '#0284C7', '#D97706', '#10B981', '#6366F1', '#0D9488', '#64748B'];
    mount(jaminanRef.current, {
      type: 'bar',
      data: {
        labels,
        datasets: JAMINAN_DEFAULT.map((k, i) => ({
          label: k,
          data: mb.map((m) => m.byJaminan[k] || 0),
          backgroundColor: jColors[i % jColors.length],
          borderRadius: 3,
        })),
      },
      options: groupedOpts,
    });

    const aColors = ['#DC2626', '#15803D', '#0284C7', '#D97706', '#10B981', '#64748B', '#0D9488', '#E11D48', '#6366F1'];
    mount(asalRef.current, {
      type: 'bar',
      data: {
        labels,
        datasets: ASAL_PASIEN_DEFAULT.map((k, i) => ({
          label: k,
          data: mb.map((m) => m.byAsal[k] || 0),
          backgroundColor: aColors[i % aColors.length],
          borderRadius: 3,
        })),
      },
      options: groupedOpts,
    });

    return () => {
      instances.forEach((c) => c.destroy());
    };
  }, [analytics, dailyMode, darkMode]);

  const mb = analytics.monthlyBreakdown;
  const ann = analytics.annualQualitySummary;
  const t = analytics.targets;
  const dailySum = analytics.dailyTrend.reduce((acc, p) => acc + p.total, 0);
  const dailyAvg = analytics.dailyTrend.length ? Math.round((dailySum / analytics.dailyTrend.length) * 10) / 10 : 0;

  const seriesCfg: Record<
    Exclude<RecapTab, 'pemeriksaan'>,
    { label: string; keys: string[]; get: (m: typeof mb[number], k: string) => number }
  > = {
    sif: { label: 'Shift', keys: ['SIF 1', 'SIF 2', 'SIF 3'], get: (m, k) => m.byShift[k as 'SIF 1'] || 0 },
    usia: { label: 'Kategori Usia', keys: ['Balita', 'Anak', 'Dewasa', 'Lansia'], get: (m, k) => m.byUsia[k as 'Balita'] || 0 },
    gender: { label: 'Jenis Kelamin', keys: ['Laki-laki', 'Perempuan'], get: (m, k) => m.byGender[k as 'Laki-laki'] || 0 },
    jaminan: { label: 'Jaminan', keys: JAMINAN_DEFAULT, get: (m, k) => m.byJaminan[k] || 0 },
    asal: { label: 'Asal Pasien', keys: ASAL_PASIEN_DEFAULT, get: (m, k) => m.byAsal[k] || 0 },
  };

  return (
    <div className="space-y-5">
      {/* Daily Visits Trend */}
      <div className="bg-white dark:bg-[#111D18] border border-[#E2E9E5] dark:border-[#22362D] rounded-3xl p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h3 className="text-sm font-bold text-[#0F1E17] dark:text-white">
              Tren Kunjungan Harian (Deteksi Lonjakan)
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Rata-rata <span className="font-mono font-semibold text-[#0F1E17] dark:text-white">{dailyAvg}</span> pasien/hari pada periode aktif
            </p>
          </div>
          <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-[#F3F6F4] dark:bg-[#16261F] border border-[#DCE5DF] dark:border-[#243B31]">
            <button
              type="button"
              onClick={() => setDailyMode('total')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
                dailyMode === 'total' ? 'bg-[#15803D] text-white' : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              Total Harian
            </button>
            <button
              type="button"
              onClick={() => setDailyMode('shift')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
                dailyMode === 'shift' ? 'bg-[#15803D] text-white' : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              Rincian SIF 1–3
            </button>
          </div>
        </div>
        {analytics.dailyTrend.length > 0 ? (
          <div className="h-64">
            <canvas ref={dailyRef} />
          </div>
        ) : (
          <div className="h-44 flex items-center justify-center text-xs text-slate-400 border border-dashed border-[#DCE5DF] dark:border-[#243B31] rounded-2xl">
            Belum ada data kunjungan pada periode ini.
          </div>
        )}
      </div>

      {/* 2 Indikator Mutu Tables + 2 Monthly Charts (Preserved from Radiology Code) */}
      {(analytics.unitScope === 'RAD' || analytics.unitScope === 'ALL') && (
        <div className="bg-white dark:bg-[#111D18] border border-[#E2E9E5] dark:border-[#22362D] rounded-3xl p-5 space-y-5">
          <div>
            <h3 className="text-sm font-bold text-[#0F1E17] dark:text-white mb-3">
              Indikator Mutu Waktu Tunggu Foto Thorax ({analytics.annualYear}) · Target &ge;{t.thoraxTargetPercent}% (&le;{t.thoraxMaxMinutes} mnt)
            </h3>
            <div className="overflow-x-auto">
              <table className="w-full text-[11px] border-collapse tabular-nums">
                <thead>
                  <tr className="bg-[#F3F6F4] dark:bg-[#16261F] text-slate-600 dark:text-slate-300 font-semibold">
                    <th className="border border-[#DCE5DF] dark:border-[#243B31] px-2.5 py-2 text-left min-w-[140px]">Indikator</th>
                    {mb.map((m) => (
                      <th key={m.bulanKey} className="border border-[#DCE5DF] dark:border-[#243B31] px-1.5 py-2 text-center">
                        {m.shortLabel}
                      </th>
                    ))}
                    <th className="border border-[#DCE5DF] dark:border-[#243B31] px-2 py-2 text-center">TOTAL</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td className="border border-[#DCE5DF] dark:border-[#243B31] px-2.5 py-1.5 font-medium">Capaian (%)</td>
                    {mb.map((m) => (
                      <td key={m.bulanKey} className="border border-[#DCE5DF] dark:border-[#243B31] px-1.5 py-1.5 text-center font-mono">
                        {formatPct(m.capaianThorax)}
                      </td>
                    ))}
                    <td className="border border-[#DCE5DF] dark:border-[#243B31] px-2 py-1.5 text-center font-mono font-bold">
                      {formatPct(ann.capaianThorax)}
                    </td>
                  </tr>
                  <tr>
                    <td className="border border-[#DCE5DF] dark:border-[#243B31] px-2.5 py-1.5 font-medium">Status</td>
                    {mb.map((m) => (
                      <td
                        key={m.bulanKey}
                        className={`border border-[#DCE5DF] dark:border-[#243B31] px-1.5 py-1.5 text-center font-bold text-white text-[10px] ${
                          m.thoraxStatus === 'TERCAPAI' ? 'bg-[#1D4ED8]' : 'bg-[#DC2626]'
                        }`}
                      >
                        {m.thoraxStatus === 'TERCAPAI' ? 'CAPAI' : 'EVAL'}
                      </td>
                    ))}
                    <td
                      className={`border border-[#DCE5DF] dark:border-[#243B31] px-2 py-1.5 text-center font-bold text-white text-[10px] ${
                        ann.thoraxStatus === 'TERCAPAI' ? 'bg-[#1D4ED8]' : 'bg-[#DC2626]'
                      }`}
                    >
                      {ann.thoraxStatus}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

          <div>
            <h3 className="text-sm font-bold text-[#0F1E17] dark:text-white mb-3">
              Indikator Mutu Angka Reject / Pengulangan Foto ({analytics.annualYear}) · Batas Maks &le;{t.rejectMaxPercent}%
            </h3>
            <div className="overflow-x-auto">
              <table className="w-full text-[11px] border-collapse tabular-nums">
                <thead>
                  <tr className="bg-[#F3F6F4] dark:bg-[#16261F] text-slate-600 dark:text-slate-300 font-semibold">
                    <th className="border border-[#DCE5DF] dark:border-[#243B31] px-2.5 py-2 text-left min-w-[140px]">Indikator</th>
                    {mb.map((m) => (
                      <th key={m.bulanKey} className="border border-[#DCE5DF] dark:border-[#243B31] px-1.5 py-2 text-center">
                        {m.shortLabel}
                      </th>
                    ))}
                    <th className="border border-[#DCE5DF] dark:border-[#243B31] px-2 py-2 text-center">TOTAL</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td className="border border-[#DCE5DF] dark:border-[#243B31] px-2.5 py-1.5 font-medium">Reject (%)</td>
                    {mb.map((m) => (
                      <td key={m.bulanKey} className="border border-[#DCE5DF] dark:border-[#243B31] px-1.5 py-1.5 text-center font-mono">
                        {formatPct(m.angkaReject)}
                      </td>
                    ))}
                    <td className="border border-[#DCE5DF] dark:border-[#243B31] px-2 py-1.5 text-center font-mono font-bold">
                      {formatPct(ann.angkaReject)}
                    </td>
                  </tr>
                  <tr>
                    <td className="border border-[#DCE5DF] dark:border-[#243B31] px-2.5 py-1.5 font-medium">Status</td>
                    {mb.map((m) => (
                      <td
                        key={m.bulanKey}
                        className={`border border-[#DCE5DF] dark:border-[#243B31] px-1.5 py-1.5 text-center font-bold text-white text-[10px] ${
                          m.rejectStatus === 'TERCAPAI' ? 'bg-[#1D4ED8]' : 'bg-[#DC2626]'
                        }`}
                      >
                        {m.rejectStatus === 'TERCAPAI' ? 'CAPAI' : 'EVAL'}
                      </td>
                    ))}
                    <td
                      className={`border border-[#DCE5DF] dark:border-[#243B31] px-2 py-1.5 text-center font-bold text-white text-[10px] ${
                        ann.rejectStatus === 'TERCAPAI' ? 'bg-[#1D4ED8]' : 'bg-[#DC2626]'
                      }`}
                    >
                      {ann.rejectStatus}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

          <div className="grid grid-cols-1 xl:grid-cols-2 gap-5 pt-2">
            <div>
              <h4 className="text-xs font-bold text-[#0F1E17] dark:text-white mb-2">
                Grafik Tren Capaian Thorax Bulanan ({analytics.annualYear})
              </h4>
              <div className="h-56">
                <canvas ref={thoraxRef} />
              </div>
            </div>
            <div>
              <h4 className="text-xs font-bold text-[#0F1E17] dark:text-white mb-2">
                Grafik Tren Angka Reject Film Bulanan ({analytics.annualYear})
              </h4>
              <div className="h-56">
                <canvas ref={rejectRef} />
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 5 Monthly Grouped Bar Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="bg-white dark:bg-[#111D18] border border-[#E2E9E5] dark:border-[#22362D] rounded-3xl p-5">
          <h3 className="text-xs font-bold text-[#0F1E17] dark:text-white mb-3">
            Pasien Berdasarkan SIF ({analytics.annualYear})
          </h3>
          <div className="h-60">
            <canvas ref={sifRef} />
          </div>
        </div>
        <div className="bg-white dark:bg-[#111D18] border border-[#E2E9E5] dark:border-[#22362D] rounded-3xl p-5">
          <h3 className="text-xs font-bold text-[#0F1E17] dark:text-white mb-3">
            Pasien Berdasarkan Kategori Usia ({analytics.annualYear})
          </h3>
          <div className="h-60">
            <canvas ref={usiaRef} />
          </div>
        </div>
        <div className="bg-white dark:bg-[#111D18] border border-[#E2E9E5] dark:border-[#22362D] rounded-3xl p-5 lg:col-span-2">
          <h3 className="text-xs font-bold text-[#0F1E17] dark:text-white mb-3">
            Pasien Berdasarkan Jenis Kelamin ({analytics.annualYear})
          </h3>
          <div className="h-56">
            <canvas ref={genderRef} />
          </div>
        </div>
        <div className="bg-white dark:bg-[#111D18] border border-[#E2E9E5] dark:border-[#22362D] rounded-3xl p-5 lg:col-span-2">
          <h3 className="text-xs font-bold text-[#0F1E17] dark:text-white mb-3">
            Pasien Berdasarkan Jenis Jaminan ({analytics.annualYear})
          </h3>
          <div className="h-64">
            <canvas ref={jaminanRef} />
          </div>
        </div>
        <div className="bg-white dark:bg-[#111D18] border border-[#E2E9E5] dark:border-[#22362D] rounded-3xl p-5 lg:col-span-2">
          <h3 className="text-xs font-bold text-[#0F1E17] dark:text-white mb-3">
            Pasien Berdasarkan Asal Pasien ({analytics.annualYear})
          </h3>
          <div className="h-64">
            <canvas ref={asalRef} />
          </div>
        </div>
      </div>

      {/* Tabbed Monthly Recap Table */}
      <div className="bg-white dark:bg-[#111D18] border border-[#E2E9E5] dark:border-[#22362D] rounded-3xl overflow-hidden">
        <div className="px-5 py-4 border-b border-[#E2E9E5] dark:border-[#22362D] flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-bold text-[#0F1E17] dark:text-white">
              Tabel Rekapan Bulanan Lengkap ({analytics.annualYear})
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Angka kumulatif Januari–Desember berdasarkan kategori terpilih.
            </p>
          </div>
          <div className="flex flex-wrap gap-1 p-1 bg-[#F3F6F4] dark:bg-[#16261F] rounded-xl">
            {(
              [
                ['sif', 'SIF'],
                ['usia', 'Usia'],
                ['gender', 'Gender'],
                ['jaminan', 'Jaminan'],
                ['asal', 'Asal'],
                ['pemeriksaan', 'Tindakan Aktif'],
              ] as Array<[RecapTab, string]>
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setRecapTab(id)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-lg whitespace-nowrap transition-colors ${
                  recapTab === id ? 'bg-[#15803D] text-white' : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
        <div className="p-4 overflow-x-auto">
          {recapTab === 'pemeriksaan' ? (
            <table className="w-full text-xs border-collapse tabular-nums">
              <thead>
                <tr className="bg-[#F3F6F4] dark:bg-[#16261F] text-slate-600 dark:text-slate-300">
                  <th className="py-2.5 px-3 text-left">No</th>
                  <th className="py-2.5 px-3 text-left">Jenis Pemeriksaan / Tindakan</th>
                  <th className="py-2.5 px-3 text-right">Jumlah</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E9E5] dark:divide-[#22362D]">
                {analytics.allActiveExams.length > 0 ? (
                  analytics.allActiveExams.map((ex, i) => (
                    <tr key={ex.nama}>
                      <td className="py-2 px-3 font-mono text-slate-500">{i + 1}</td>
                      <td className="py-2 px-3 font-medium">{ex.nama}</td>
                      <td className="py-2 px-3 text-right font-mono font-bold">{ex.jumlah}</td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={3} className="py-8 text-center text-slate-400">
                      Belum ada pemeriksaan pada periode ini.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          ) : (
            (() => {
              const cfg = seriesCfg[recapTab];
              const colTotals = mb.map(() => 0);
              let grand = 0;
              return (
                <table className="w-full text-[11px] border-collapse tabular-nums">
                  <thead>
                    <tr className="bg-[#F3F6F4] dark:bg-[#16261F] font-semibold">
                      <th className="border border-[#DCE5DF] dark:border-[#243B31] py-2 px-3 text-left">{cfg.label}</th>
                      {mb.map((m) => (
                        <th key={m.bulanKey} className="border border-[#DCE5DF] dark:border-[#243B31] py-2 px-1.5 text-center">
                          {m.shortLabel}
                        </th>
                      ))}
                      <th className="border border-[#DCE5DF] dark:border-[#243B31] py-2 px-2 text-center">TOTAL</th>
                    </tr>
                  </thead>
                  <tbody>
                    {cfg.keys.map((k) => {
                      let rowSum = 0;
                      return (
                        <tr key={k}>
                          <td className="border border-[#DCE5DF] dark:border-[#243B31] py-1.5 px-3 font-medium whitespace-nowrap">
                            {k}
                          </td>
                          {mb.map((m, idx) => {
                            const v = cfg.get(m, k);
                            rowSum += v;
                            colTotals[idx] += v;
                            grand += v;
                            return (
                              <td key={m.bulanKey} className="border border-[#DCE5DF] dark:border-[#243B31] py-1.5 px-1.5 text-center font-mono">
                                {v}
                              </td>
                            );
                          })}
                          <td className="border border-[#DCE5DF] dark:border-[#243B31] py-1.5 px-2 text-center font-mono font-bold bg-[#F8FAF9] dark:bg-[#16261F]">
                            {rowSum}
                          </td>
                        </tr>
                      );
                    })}
                    <tr className="bg-[#F3F6F4] dark:bg-[#16261F] font-bold">
                      <td className="border border-[#DCE5DF] dark:border-[#243B31] py-2 px-3">TOTAL</td>
                      {colTotals.map((c, idx) => (
                        <td key={mb[idx].bulanKey} className="border border-[#DCE5DF] dark:border-[#243B31] py-2 px-1.5 text-center font-mono">
                          {c}
                        </td>
                      ))}
                      <td className="border border-[#DCE5DF] dark:border-[#243B31] py-2 px-2 text-center font-mono">
                        {grand}
                      </td>
                    </tr>
                  </tbody>
                </table>
              );
            })()
          )}
        </div>
      </div>
    </div>
  );
}
