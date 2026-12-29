import { useEffect, useMemo, useRef, useState } from 'react';
import { Chart, registerables, type Plugin } from 'chart.js';

import {
  Activity,
  AlertTriangle,
  ArrowDown,
  Baby,
  BarChart3,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Info,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  TrendingUp,
  Wind,
} from 'lucide-react';
import type {
  IpiAnalyticsResult,
  IpiAnnualImuReport,
  IpiPeriodType,
  IpiScopeCode,
  IpiUnitCode,
} from '../shared/types';
import { IPI_UNIT_LABELS } from '../shared/ipi';
import { formatDmy } from '../shared/dateUtils';

Chart.register(...registerables);

interface ValueDataLabelsConfig {
  enabled?: boolean;
  color?: string;
  targetColor?: string;
  isPercent?: boolean;
  horizontal?: boolean;
  skipZero?: boolean;
  targetCaption?: string;
}

const valueDataLabelsPlugin: Plugin = {
  id: 'valueDataLabels',
  afterDatasetsDraw(chart) {
    const pluginOpts = ((chart.config.options?.plugins as Record<string, unknown> | undefined)?.valueDataLabels ??
      {}) as ValueDataLabelsConfig;
    if (pluginOpts.enabled === false) return;

    const { ctx } = chart;
    const defaultColor = pluginOpts.color || '#0F1E17';
    const targetColor = pluginOpts.targetColor || '#DC2626';
    const isPercent = Boolean(pluginOpts.isPercent);
    const horizontal = Boolean(pluginOpts.horizontal);
    const skipZero = pluginOpts.skipZero !== false;

    ctx.save();
    ctx.font = '600 10px ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace';

    chart.data.datasets.forEach((dataset, datasetIndex) => {
      const meta = chart.getDatasetMeta(datasetIndex);
      if (meta.hidden) return;

      const dsExt = dataset as unknown as {
        isTargetLine?: boolean;
        targetCaption?: string;
        isPercentDataset?: boolean;
      };

      // Draw crisp right-aligned caption on red dashed target line instead of 12 repeated labels
      if (dsExt.isTargetLine) {
        const lastEl = meta.data[meta.data.length - 1];
        if (lastEl) {
          const caption = dsExt.targetCaption || pluginOpts.targetCaption || dataset.label || 'Target';
          ctx.fillStyle = targetColor;
          ctx.textAlign = 'right';
          ctx.textBaseline = 'bottom';
          ctx.fillText(caption, chart.chartArea.right - 2, Math.max(chart.chartArea.top + 11, lastEl.y - 4));
        }
        return;
      }

      const fmtPercent = isPercent || Boolean(dsExt.isPercentDataset);

      if (meta.type === 'doughnut' || meta.type === 'pie') {
        const rawVals = dataset.data.map((v) => (typeof v === 'number' ? v : 0));
        const total = rawVals.reduce((a, b) => a + b, 0);
        if (total <= 0) return;

        meta.data.forEach((arc, i) => {
          const val = rawVals[i];
          if (!val) return;
          const arcProps = arc as unknown as {
            startAngle: number;
            endAngle: number;
            innerRadius: number;
            outerRadius: number;
            x: number;
            y: number;
          };
          const angle = arcProps.endAngle - arcProps.startAngle;
          if (angle < 0.28) return;
          const midAngle = (arcProps.startAngle + arcProps.endAngle) / 2;
          const r = (arcProps.innerRadius + arcProps.outerRadius) / 2;
          const x = arcProps.x + Math.cos(midAngle) * r;
          const y = arcProps.y + Math.sin(midAngle) * r;
          const pct = Math.round((val / total) * 100);
          ctx.fillStyle = '#FFFFFF';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(`${val} (${pct}%)`, x, y);
        });
        return;
      }

      meta.data.forEach((element, index) => {
        const raw = dataset.data[index];
        if (raw === null || raw === undefined || typeof raw !== 'number' || Number.isNaN(raw)) return;
        if (skipZero && raw === 0) return;

        const text = fmtPercent ? `${Number.isInteger(raw) ? raw : raw.toFixed(1)}%` : String(raw);
        ctx.fillStyle = defaultColor;

        if (horizontal) {
          ctx.textAlign = 'left';
          ctx.textBaseline = 'middle';
          ctx.fillText(text, element.x + 5, element.y);
        } else {
          ctx.textAlign = 'center';
          ctx.textBaseline = 'bottom';
          const yPos = Math.max(chart.chartArea.top + 10, element.y - 4);
          ctx.fillText(text, element.x, yPos);
        }
      });
    });

    ctx.restore();
  },
};

interface IpiAnalyticsPanelProps {
  mode: 'dashboard' | 'rekap';
  analytics: IpiAnalyticsResult;
  activeUnits: IpiUnitCode[];
  cakupan: IpiScopeCode;
  tipePeriode: IpiPeriodType;
  tahun: number;
  bulan: string;
  triwulan: 'Q1' | 'Q2' | 'Q3' | 'Q4';
  onChangeFilter: (next: {
    cakupan?: IpiScopeCode;
    tipePeriode?: IpiPeriodType;
    tahun?: number;
    bulan?: string;
    triwulan?: 'Q1' | 'Q2' | 'Q3' | 'Q4';
  }) => void;
  onToast: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

const MONTH_OPTIONS = [
  { val: '01', label: 'Januari' },
  { val: '02', label: 'Februari' },
  { val: '03', label: 'Maret' },
  { val: '04', label: 'April' },
  { val: '05', label: 'Mei' },
  { val: '06', label: 'Juni' },
  { val: '07', label: 'Juli' },
  { val: '08', label: 'Agustus' },
  { val: '09', label: 'September' },
  { val: '10', label: 'Oktober' },
  { val: '11', label: 'November' },
  { val: '12', label: 'Desember' },
];

type RekapTabKey =
  | 'sif'
  | 'unit'
  | 'gender'
  | 'jaminan'
  | 'asal'
  | 'caraKeluar'
  | 'jenisInsiden'
  | 'sasaranKeselamatan'
  | 'risikoJatuh'
  | 'statusPasien'
  | 'surveilansPpi'
  | 'bbl'
  | 'apgar1'
  | 'apgar5'
  | 'readmission';

const REKAP_TABS: Array<{ key: RekapTabKey; label: string }> = [
  { key: 'sif', label: 'Sif Masuk' },
  { key: 'unit', label: 'Unit Layanan' },
  { key: 'gender', label: 'Jenis Kelamin' },
  { key: 'jaminan', label: 'Jaminan' },
  { key: 'asal', label: 'Asal Masuk' },
  { key: 'caraKeluar', label: 'Cara Keluar' },
  { key: 'jenisInsiden', label: 'Jenis Insiden (IKP)' },
  { key: 'sasaranKeselamatan', label: 'Sasaran Keselamatan (SKP)' },
  { key: 'risikoJatuh', label: 'Risiko Jatuh' },
  { key: 'statusPasien', label: 'Status Infeksius' },
  { key: 'surveilansPpi', label: 'Surveilans PPI/HAIs' },
  { key: 'bbl', label: 'Keterangan Bayi (BBL)' },
  { key: 'apgar1', label: 'APGAR Menit 1' },
  { key: 'apgar5', label: 'APGAR Menit 5' },
  { key: 'readmission', label: 'Readmisi ICU/PICU' },
];

type ImuUnitFilter = 'ALL' | 'ICU' | 'PICU' | 'NICU' | 'PERINA' | 'KESELAMATAN';

const IMU_UNIT_FILTERS: Array<{ key: ImuUnitFilter; label: string }> = [
  { key: 'ALL', label: 'Semua Unit (10)' },
  { key: 'ICU', label: 'ICU' },
  { key: 'PICU', label: 'PICU' },
  { key: 'NICU', label: 'NICU' },
  { key: 'PERINA', label: 'Perinatologi' },
  { key: 'KESELAMATAN', label: 'Pencegahan Jatuh' },
];

const SERIES_PALETTE = [
  '#064E3B',
  '#15803D',
  '#10B981',
  '#0D9488',
  '#0284C7',
  '#D97706',
  '#E11D48',
  '#64748B',
];

function buildGroupedBarDatasets(
  matrix: { keys: string[]; counts: Record<string, number[]> },
  palette: string[] = SERIES_PALETTE
) {
  const activeKeys = matrix.keys.filter((k) => (matrix.counts[k] || []).some((v) => v > 0));
  const usedKeys = activeKeys.length > 0 ? activeKeys : matrix.keys.slice(0, 3);
  return usedKeys.map((k, idx) => ({
    label: k,
    data: matrix.counts[k] || Array(12).fill(0),
    backgroundColor: palette[idx % palette.length],
    borderRadius: 4,
    maxBarThickness: 18,
  }));
}

interface AnnualImuCardProps {
  report: IpiAnnualImuReport;
  monthLabels: string[];
}

function AnnualImuCard({ report, monthLabels }: AnnualImuCardProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const chartRef = useRef<Chart | null>(null);

  useEffect(() => {
    if (!canvasRef.current) return;
    if (chartRef.current) {
      chartRef.current.destroy();
      chartRef.current = null;
    }

    const isDark = document.documentElement.classList.contains('dark');
    const tickColor = isDark ? '#A7F3D0' : '#475569';
    const labelColor = isDark ? '#ECFDF5' : '#0F1E17';
    const gridColor = isDark ? 'rgba(52,211,153,0.12)' : 'rgba(15,23,42,0.06)';

    const values = report.months.map((m) => m.pct);
    const barColors = report.months.map((m) =>
      m.status === 'TERCAPAI'
        ? 'rgba(21, 128, 61, 0.85)'
        : m.status === 'EVALUASI'
          ? 'rgba(225, 29, 72, 0.82)'
          : 'rgba(148, 163, 184, 0.45)'
    );

    const maxVal = Math.max(
      report.targetVal,
      ...values.filter((v): v is number => v !== null),
      report.targetVal <= 20 ? 25 : 100
    );
    const yMax = Math.min(115, Math.ceil((maxVal + 10) / 10) * 10);

    chartRef.current = new Chart(canvasRef.current, {
      type: 'bar',
      plugins: [valueDataLabelsPlugin],
      data: {
        labels: monthLabels,
        datasets: [
          {
            label: 'Capaian (%)',
            data: values,
            backgroundColor: barColors,
            borderRadius: 5,
            maxBarThickness: 28,
            order: 2,
          },
          {
            label: `Target (${report.targetText})`,
            type: 'line',
            data: Array(12).fill(report.targetVal),
            borderColor: '#DC2626',
            borderWidth: 2,
            borderDash: [6, 4],
            pointRadius: 0,
            fill: false,
            order: 1,
            // custom metadata for valueDataLabelsPlugin
            ...({ isTargetLine: true, targetCaption: `Target ${report.targetText}` } as Record<string, unknown>),
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        layout: { padding: { top: 18, right: 6 } },
        plugins: {
          legend: {
            display: true,
            labels: { color: tickColor, boxWidth: 10, font: { size: 10 } },
          },
          tooltip: {
            callbacks: {
              label: (ctx) => {
                const v = ctx.parsed.y;
                if (v === null || v === undefined) return `${ctx.dataset.label}: TDD`;
                return `${ctx.dataset.label}: ${v.toFixed(1)}%`;
              },
            },
          },
          ...({
            valueDataLabels: {
              color: labelColor,
              targetColor: isDark ? '#FCA5A5' : '#DC2626',
              isPercent: true,
              skipZero: false,
            },
          } as Record<string, unknown>),
        },
        scales: {
          x: { ticks: { color: tickColor, font: { size: 10 } }, grid: { display: false } },
          y: {
            beginAtZero: true,
            max: yMax,
            ticks: { color: tickColor, font: { size: 10 }, callback: (v) => `${v}%` },
            grid: { color: gridColor },
          },
        },
      },
    });

    return () => {
      if (chartRef.current) {
        chartRef.current.destroy();
        chartRef.current = null;
      }
    };
  }, [report, monthLabels]);

  const statusTone = (status: string) => {
    if (status === 'TERCAPAI') return 'text-emerald-700 dark:text-emerald-300 font-bold';
    if (status === 'EVALUASI') return 'text-rose-600 dark:text-rose-400 font-bold';
    return 'text-slate-400 dark:text-slate-500 font-semibold';
  };

  const unitLabel = report.unit === 'KESELAMATAN' ? 'SKP Lintas Unit' : report.unit;

  return (
    <div className="p-4 sm:p-5 rounded-2xl bg-[#F8FBF9] dark:bg-[#14251D] border border-[#DCE8E0] dark:border-[#243B31] space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-0.5 min-w-0">
          <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono">
            <span className="font-bold text-[#064E3B] dark:text-emerald-300 uppercase">{unitLabel}</span>
            <span className="text-slate-400">·</span>
            <span className="text-slate-500 dark:text-emerald-200/70">Target {report.targetText}</span>
          </div>
          <h4 className="text-sm font-bold text-[#0F1E17] dark:text-white leading-snug">{report.nama}</h4>
          <p className="text-[11px] text-slate-500 dark:text-emerald-200/65">
            Formula: {report.numLabel} / {report.denLabel}
          </p>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <div className="text-right">
            <div className="text-[10px] font-semibold uppercase tracking-wide text-slate-500 dark:text-emerald-200/70">
              Akumulasi Tahunan
            </div>
            <div className="font-mono text-lg font-extrabold tabular-nums text-[#064E3B] dark:text-emerald-300">
              {report.total.pct === null ? 'TDD' : `${report.total.pct.toFixed(1)}%`}
            </div>
          </div>
          <span
            className={`px-2.5 py-1 rounded-lg text-[11px] font-bold ${
              report.total.status === 'TERCAPAI'
                ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/50 dark:text-emerald-300'
                : report.total.status === 'EVALUASI'
                  ? 'bg-rose-100 text-rose-800 dark:bg-rose-900/50 dark:text-rose-300'
                  : 'bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
            }`}
          >
            {report.total.status}
          </span>
        </div>
      </div>

      {/* 5-Row Jan-Des + Total Matrix */}
      <div className="overflow-x-auto rounded-xl border border-[#DCE8E0] dark:border-[#243B31] bg-white dark:bg-[#0F1C16]">
        <table className="w-full text-[11px] border-collapse">
          <thead>
            <tr className="bg-[#064E3B] text-white">
              <th className="text-left px-3 py-2 min-w-[165px]">Komponen Matriks</th>
              {monthLabels.map((m) => (
                <th key={m} className="text-right px-2 py-2 font-mono">
                  {m}
                </th>
              ))}
              <th className="text-right px-3 py-2 font-mono bg-[#053D2E]">TOTAL</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E4EFE8] dark:divide-[#1F352A] font-mono tabular-nums">
            <tr>
              <td className="px-3 py-1.5 font-sans font-semibold text-[#0F1E17] dark:text-white">
                Numerator ({report.numLabel})
              </td>
              {report.months.map((m, idx) => (
                <td key={idx} className="px-2 py-1.5 text-right text-[#0F1E17] dark:text-emerald-100">
                  {m.num}
                </td>
              ))}
              <td className="px-3 py-1.5 text-right font-bold text-[#064E3B] dark:text-emerald-300 bg-[#F2F8F4] dark:bg-[#162920]">
                {report.total.num}
              </td>
            </tr>
            <tr>
              <td className="px-3 py-1.5 font-sans font-semibold text-[#0F1E17] dark:text-white">
                Denominator ({report.denLabel})
              </td>
              {report.months.map((m, idx) => (
                <td key={idx} className="px-2 py-1.5 text-right text-slate-600 dark:text-emerald-200/80">
                  {m.den}
                </td>
              ))}
              <td className="px-3 py-1.5 text-right font-bold text-[#064E3B] dark:text-emerald-300 bg-[#F2F8F4] dark:bg-[#162920]">
                {report.total.den}
              </td>
            </tr>
            <tr className="bg-[#F8FBF9] dark:bg-[#13221B]">
              <td className="px-3 py-1.5 font-sans font-bold text-[#064E3B] dark:text-emerald-300">Capaian (%)</td>
              {report.months.map((m, idx) => (
                <td key={idx} className="px-2 py-1.5 text-right font-bold text-[#0F1E17] dark:text-white">
                  {m.pct === null ? 'TDD' : `${m.pct.toFixed(1)}%`}
                </td>
              ))}
              <td className="px-3 py-1.5 text-right font-extrabold text-[#064E3B] dark:text-emerald-300 bg-[#E8F5EC] dark:bg-[#183326]">
                {report.total.pct === null ? 'TDD' : `${report.total.pct.toFixed(1)}%`}
              </td>
            </tr>
            <tr>
              <td className="px-3 py-1.5 font-sans text-slate-500 dark:text-emerald-200/70">Target Standar</td>
              {report.months.map((_, idx) => (
                <td key={idx} className="px-2 py-1.5 text-right text-slate-500 dark:text-emerald-200/60">
                  {report.targetText}
                </td>
              ))}
              <td className="px-3 py-1.5 text-right font-semibold text-slate-600 dark:text-emerald-200/80 bg-[#F2F8F4] dark:bg-[#162920]">
                {report.targetText}
              </td>
            </tr>
            <tr>
              <td className="px-3 py-1.5 font-sans font-semibold text-[#0F1E17] dark:text-white">Status PMKP</td>
              {report.months.map((m, idx) => (
                <td key={idx} className={`px-2 py-1.5 text-right font-sans text-[10px] ${statusTone(m.status)}`}>
                  {m.status === 'TERCAPAI' ? 'Tercapai' : m.status === 'EVALUASI' ? 'Evaluasi' : 'TDD'}
                </td>
              ))}
              <td className={`px-3 py-1.5 text-right font-sans text-[10px] bg-[#F2F8F4] dark:bg-[#162920] ${statusTone(report.total.status)}`}>
                {report.total.status}
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      {/* Individual Trend Chart with Red Dashed Target Line */}
      <div className="h-44 rounded-xl bg-white dark:bg-[#0F1C16] border border-[#DCE8E0] dark:border-[#243B31] p-2.5">
        <canvas ref={canvasRef} />
      </div>
    </div>
  );
}

export function IpiAnalyticsPanel({
  mode,
  analytics,
  activeUnits,
  cakupan,
  tipePeriode,
  tahun,
  bulan,
  triwulan,
  onChangeFilter,
  onToast,
}: IpiAnalyticsPanelProps) {
  const [rekapTab, setRekapTab] = useState<RekapTabKey>('unit');
  const [imuUnitFilter, setImuUnitFilter] = useState<ImuUnitFilter>('ALL');
  const [dashboardImuView, setDashboardImuView] = useState<'cards' | 'matrix'>('cards');
  const [readmMonthFilter, setReadmMonthFilter] = useState<'ALL' | number>('ALL');

  useEffect(() => {
    setReadmMonthFilter('ALL');
  }, [analytics.annualBreakdown.year]);

  const trendCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const borCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const jamCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const icdCanvasRef = useRef<HTMLCanvasElement | null>(null);

  // 6 new charts
  const bblCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const apgarCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const ikpCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const skpTrendCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const ppiCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const fallRiskCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const chartsRef = useRef<Chart[]>([]);

  const monthShortLabels = useMemo(
    () => analytics.annualBreakdown.months.map((m) => m.shortLabel),
    [analytics.annualBreakdown.months]
  );

  const filteredAnnualImu = useMemo(() => {
    const list = analytics.annualImuReports || [];
    if (imuUnitFilter === 'ALL') return list;
    return list.filter((r) => r.unit === imuUnitFilter);
  }, [analytics.annualImuReports, imuUnitFilter]);

  const tenthImuPeriodCard = useMemo(() => {
    const r = (analytics.annualImuReports || []).find((x) => x.kode === 'SKP_CEGAH_JATUH');
    if (!r) return null;
    if (tipePeriode === 'BULANAN') {
      const idx = Math.max(0, Math.min(11, parseInt(bulan, 10) - 1));
      const pt = r.months[idx];
      if (pt) {
        return {
          kode: r.kode,
          unit: 'SKP Lintas Unit',
          nama: r.nama,
          numerator: pt.num,
          denominator: pt.den,
          capaian: pt.pct,
          targetText: r.targetText,
          status: pt.status,
        };
      }
    }
    return {
      kode: r.kode,
      unit: 'SKP Lintas Unit',
      nama: r.nama,
      numerator: r.total.num,
      denominator: r.total.den,
      capaian: r.total.pct,
      targetText: r.targetText,
      status: r.total.status,
    };
  }, [analytics.annualImuReports, tipePeriode, bulan]);

  const combinedPeriodImuCards = useMemo(() => {
    const base = analytics.imuList.map((i) => ({
      kode: i.kode,
      unit: i.unit as string,
      nama: i.nama,
      numerator: i.numerator,
      denominator: i.denominator,
      capaian: i.capaian,
      targetText: i.targetText,
      status: i.status,
    }));
    return tenthImuPeriodCard ? [...base, tenthImuPeriodCard] : base;
  }, [analytics.imuList, tenthImuPeriodCard]);

  useEffect(() => {
    if (mode !== 'dashboard') return;
    chartsRef.current.forEach((c) => c.destroy());
    chartsRef.current = [];

    const isDark = document.documentElement.classList.contains('dark');
    const tickColor = isDark ? '#A7F3D0' : '#475569';
    const labelColor = isDark ? '#ECFDF5' : '#0F1E17';
    const gridColor = isDark ? 'rgba(52,211,153,0.12)' : 'rgba(15,23,42,0.06)';

    // 1. Tren Pasien Masuk & Ventilator-Days
    if (trendCanvasRef.current) {
      chartsRef.current.push(
        new Chart(trendCanvasRef.current, {
          type: 'bar',
          plugins: [valueDataLabelsPlugin],
          data: {
            labels: analytics.trends.labels,
            datasets: [
              {
                label: 'Pasien Masuk',
                data: analytics.trends.masuk,
                backgroundColor: 'rgba(21, 128, 61, 0.78)',
                borderRadius: 6,
                order: 2,
              },
              {
                label: 'Ventilator-Days',
                data: analytics.trends.ventDays,
                type: 'line',
                borderColor: '#059669',
                backgroundColor: 'rgba(16, 185, 129, 0.16)',
                fill: true,
                tension: 0.35,
                pointRadius: 3,
                order: 1,
              },
            ],
          },
          options: {
            responsive: true,
            maintainAspectRatio: false,
            layout: { padding: { top: 18 } },
            plugins: {
              legend: { labels: { color: tickColor, boxWidth: 12, font: { size: 11 } } },
              ...({ valueDataLabels: { color: labelColor, skipZero: true } } as Record<string, unknown>),
            },
            scales: {
              x: { ticks: { color: tickColor, font: { size: 10 } }, grid: { display: false } },
              y: { beginAtZero: true, ticks: { color: tickColor, font: { size: 10 } }, grid: { color: gridColor } },
            },
          },
        })
      );
    }

    // 2. Komparasi BOR per Unit
    if (borCanvasRef.current) {
      chartsRef.current.push(
        new Chart(borCanvasRef.current, {
          type: 'bar',
          plugins: [valueDataLabelsPlugin],
          data: {
            labels: analytics.unitComparison.map((u) => u.kodeUnit),
            datasets: [
              {
                label: 'BOR (%)',
                data: analytics.unitComparison.map((u) => u.bor),
                backgroundColor: analytics.unitComparison.map((u) =>
                  u.bor > 85 ? '#E11D48' : u.bor >= 60 ? '#15803D' : '#0EA5E9'
                ),
                borderRadius: 8,
              },
            ],
          },
          options: {
            responsive: true,
            maintainAspectRatio: false,
            layout: { padding: { top: 18 } },
            plugins: {
              legend: { display: false },
              ...({ valueDataLabels: { color: labelColor, isPercent: true, skipZero: false } } as Record<
                string,
                unknown
              >),
            },
            scales: {
              x: { ticks: { color: tickColor, font: { size: 11, weight: 'bold' } }, grid: { display: false } },
              y: {
                beginAtZero: true,
                max: 110,
                ticks: { color: tickColor, callback: (v) => `${v}%`, font: { size: 10 } },
                grid: { color: gridColor },
              },
            },
          },
        })
      );
    }

    // 3. Distribusi Jaminan
    if (jamCanvasRef.current) {
      const entries = Object.entries(analytics.distributions.jaminan);
      chartsRef.current.push(
        new Chart(jamCanvasRef.current, {
          type: 'doughnut',
          plugins: [valueDataLabelsPlugin],
          data: {
            labels: entries.length ? entries.map(([k]) => k) : ['Belum Ada Data'],
            datasets: [
              {
                data: entries.length ? entries.map(([, v]) => v) : [1],
                backgroundColor: ['#064E3B', '#15803D', '#10B981', '#34D399', '#0D9488', '#64748B'],
                borderWidth: 0,
              },
            ],
          },
          options: {
            responsive: true,
            maintainAspectRatio: false,
            cutout: '56%',
            plugins: {
              legend: {
                position: 'right',
                labels: { color: tickColor, boxWidth: 10, font: { size: 11 } },
              },
              ...({ valueDataLabels: { enabled: entries.length > 0 } } as Record<string, unknown>),
            },
          },
        })
      );
    }

    // 4. Top 10 ICD-10
    if (icdCanvasRef.current) {
      const top = analytics.top10Icd.slice(0, 8);
      chartsRef.current.push(
        new Chart(icdCanvasRef.current, {
          type: 'bar',
          plugins: [valueDataLabelsPlugin],
          data: {
            labels: top.length ? top.map((x) => (x.label.length > 30 ? `${x.label.slice(0, 30)}…` : x.label)) : ['Belum Ada Data'],
            datasets: [
              {
                label: 'Kasus',
                data: top.length ? top.map((x) => x.jumlah) : [0],
                backgroundColor: '#059669',
                borderRadius: 6,
              },
            ],
          },
          options: {
            indexAxis: 'y',
            responsive: true,
            maintainAspectRatio: false,
            layout: { padding: { right: 26 } },
            plugins: {
              legend: { display: false },
              ...({ valueDataLabels: { color: labelColor, horizontal: true, skipZero: true } } as Record<
                string,
                unknown
              >),
            },
            scales: {
              x: { beginAtZero: true, ticks: { color: tickColor, stepSize: 1, font: { size: 10 } }, grid: { color: gridColor } },
              y: { ticks: { color: tickColor, font: { size: 10 } }, grid: { display: false } },
            },
          },
        })
      );
    }

    // 5. NEW: Distribusi Keterangan Bayi (BBL 4 Kategori)
    if (bblCanvasRef.current && analytics.neonatalAnalytics) {
      const bblKeys = analytics.neonatalAnalytics.bblKeys;
      const bblShortLabels = bblKeys.map((k) =>
        k.includes('Makrosomia')
          ? 'Makrosomia (>4000g)'
          : k.includes('Normal')
            ? 'Normal (2500-4000g)'
            : k.includes('BBLSR')
              ? 'BBLSR (1000-1500g)'
              : 'BBLR (<2500g)'
      );
      chartsRef.current.push(
        new Chart(bblCanvasRef.current, {
          type: 'bar',
          plugins: [valueDataLabelsPlugin],
          data: {
            labels: bblShortLabels,
            datasets: [
              {
                label: 'Jumlah Bayi',
                data: bblKeys.map((k) => analytics.neonatalAnalytics.bblTotals[k] || 0),
                backgroundColor: ['#0284C7', '#15803D', '#D97706', '#E11D48'],
                borderRadius: 8,
                maxBarThickness: 48,
              },
            ],
          },
          options: {
            responsive: true,
            maintainAspectRatio: false,
            layout: { padding: { top: 20 } },
            plugins: {
              legend: { display: false },
              ...({ valueDataLabels: { color: labelColor, skipZero: false } } as Record<string, unknown>),
            },
            scales: {
              x: { ticks: { color: tickColor, font: { size: 10 } }, grid: { display: false } },
              y: { beginAtZero: true, ticks: { color: tickColor, stepSize: 1, font: { size: 10 } }, grid: { color: gridColor } },
            },
          },
        })
      );
    }

    // 6. NEW: Rekapan APGAR Skor (Menit 1 vs Menit 5)
    if (apgarCanvasRef.current && analytics.neonatalAnalytics) {
      const apgarKeys = analytics.neonatalAnalytics.apgarKeys;
      chartsRef.current.push(
        new Chart(apgarCanvasRef.current, {
          type: 'bar',
          plugins: [valueDataLabelsPlugin],
          data: {
            labels: apgarKeys,
            datasets: [
              {
                label: 'APGAR Menit 1',
                data: apgarKeys.map((k) => analytics.neonatalAnalytics.apgar1Totals[k] || 0),
                backgroundColor: '#0D9488',
                borderRadius: 6,
                maxBarThickness: 36,
              },
              {
                label: 'APGAR Menit 5',
                data: apgarKeys.map((k) => analytics.neonatalAnalytics.apgar5Totals[k] || 0),
                backgroundColor: '#064E3B',
                borderRadius: 6,
                maxBarThickness: 36,
              },
            ],
          },
          options: {
            responsive: true,
            maintainAspectRatio: false,
            layout: { padding: { top: 20 } },
            plugins: {
              legend: { labels: { color: tickColor, boxWidth: 10, font: { size: 11 } } },
              ...({ valueDataLabels: { color: labelColor, skipZero: false } } as Record<string, unknown>),
            },
            scales: {
              x: { ticks: { color: tickColor, font: { size: 10 } }, grid: { display: false } },
              y: { beginAtZero: true, ticks: { color: tickColor, stepSize: 1, font: { size: 10 } }, grid: { color: gridColor } },
            },
          },
        })
      );
    }

    // 7-10. NEW: 4 Tren 12 Bulan Keselamatan Pasien & Surveilans PPI
    const monthlyBarConfigs: Array<{
      ref: React.RefObject<HTMLCanvasElement | null>;
      matrix: { keys: string[]; counts: Record<string, number[]> };
      palette: string[];
    }> = [
      {
        ref: ikpCanvasRef,
        matrix: analytics.annualBreakdown.series.jenisInsiden,
        palette: ['#15803D', '#0EA5E9', '#D97706', '#F59E0B', '#E11D48', '#991B1B'],
      },
      {
        ref: skpTrendCanvasRef,
        matrix: analytics.annualBreakdown.series.sasaranKeselamatan,
        palette: ['#064E3B', '#15803D', '#0D9488', '#0284C7', '#D97706', '#EA580C', '#E11D48'],
      },
      {
        ref: ppiCanvasRef,
        matrix: analytics.annualBreakdown.series.surveilansPpi,
        palette: ['#15803D', '#0EA5E9', '#D97706', '#EA580C', '#E11D48', '#BE123C', '#881337'],
      },
      {
        ref: fallRiskCanvasRef,
        matrix: analytics.annualBreakdown.series.risikoJatuh,
        palette: ['#15803D', '#D97706', '#E11D48'],
      },
    ];

    monthlyBarConfigs.forEach(({ ref, matrix, palette }) => {
      if (!ref.current) return;
      chartsRef.current.push(
        new Chart(ref.current, {
          type: 'bar',
          plugins: [valueDataLabelsPlugin],
          data: {
            labels: monthShortLabels,
            datasets: buildGroupedBarDatasets(matrix, palette),
          },
          options: {
            responsive: true,
            maintainAspectRatio: false,
            layout: { padding: { top: 18 } },
            plugins: {
              legend: {
                position: 'bottom',
                labels: { color: tickColor, boxWidth: 9, font: { size: 10 }, padding: 8 },
              },
              ...({ valueDataLabels: { color: labelColor, skipZero: true } } as Record<string, unknown>),
            },
            scales: {
              x: { ticks: { color: tickColor, font: { size: 10 } }, grid: { display: false } },
              y: { beginAtZero: true, ticks: { color: tickColor, stepSize: 1, font: { size: 10 } }, grid: { color: gridColor } },
            },
          },
        })
      );
    });

    return () => {
      chartsRef.current.forEach((c) => c.destroy());
      chartsRef.current = [];
    };
  }, [mode, analytics, monthShortLabels]);

  const currentYear = new Date().getFullYear();
  const startYear = Math.min(2023, currentYear - 2, tahun);
  const endYear = Math.max(currentYear + 3, tahun + 1);
  const yearOptions = Array.from({ length: endYear - startYear + 1 }, (_, i) => startYear + i);

  const handleExportRekapCsv = () => {
    const matrix = analytics.annualBreakdown.series[rekapTab];
    const header = ['Kategori', ...monthShortLabels, 'Total'];
    const rows = matrix.keys.map((k) => {
      const vals = matrix.counts[k] || Array(12).fill(0);
      const total = vals.reduce((a, b) => a + b, 0);
      return [k, ...vals, total];
    });
    const csv = [header, ...rows]
      .map((r) => r.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(','))
      .join('\n');
    const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Rekap_IPI_${rekapTab}_${analytics.annualBreakdown.year}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    onToast('Rekap 12 bulan berhasil diunduh (CSV).', 'success');
  };

  const handleExportRekapExcel = async () => {
    const XLSX = await import('xlsx');
    const wb = XLSX.utils.book_new();
    const months = monthShortLabels;
    REKAP_TABS.forEach(({ key }) => {
      const matrix = analytics.annualBreakdown.series[key];
      const sheetRows = matrix.keys.map((k) => {
        const vals = matrix.counts[k] || Array(12).fill(0);
        const obj: Record<string, string | number> = { Kategori: k };
        months.forEach((m, i) => {
          obj[m] = vals[i] || 0;
        });
        obj.Total = vals.reduce((a, b) => a + b, 0);
        return obj;
      });
      const ws = XLSX.utils.json_to_sheet(sheetRows);
      XLSX.utils.book_append_sheet(wb, ws, key.slice(0, 28).toUpperCase());
    });

    const mutuRows = analytics.annualBreakdown.mutuPelayanan.map((m, i) => ({
      Bulan: analytics.annualBreakdown.months[i]?.label || '',
      'BOR (%)': m.bor,
      'ALOS (Hr)': m.alos,
      'TOI (Hr)': m.toi,
      'BTO (x)': m.bto,
      'NDR (‰)': m.ndr,
      'GDR (‰)': m.gdr,
    }));
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(mutuRows), 'MUTU_PELAYANAN');

    const imuRows: Array<Record<string, string | number>> = [];
    (analytics.annualImuReports || []).forEach((rep) => {
      const rowCap: Record<string, string | number> = {
        Unit: rep.unit,
        Indikator: rep.nama,
        Komponen: 'Capaian (%)',
        Target: rep.targetText,
      };
      months.forEach((m, i) => {
        const pt = rep.months[i];
        rowCap[m] = pt?.pct === null || pt?.pct === undefined ? 'TDD' : `${pt.pct.toFixed(1)}%`;
      });
      rowCap.TOTAL = rep.total.pct === null ? 'TDD' : `${rep.total.pct.toFixed(1)}%`;
      rowCap.Status = rep.total.status;
      imuRows.push(rowCap);
    });
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(imuRows), '10_IMU_PMKP');

    const readmDetails = analytics.readmissionAnnual?.details || [];
    const readmRows =
      readmDetails.length > 0
        ? readmDetails.map((d, idx) => ({
            No: idx + 1,
            Bulan: d.bulanLabel,
            Unit: d.unit,
            'Tanggal Masuk': `${formatDmy(d.tglMasuk)} ${d.jamMasuk || '00:00'} WIB`,
            'Nama Pasien': d.namaPasien,
            'No. RM': d.noRm,
            'Alasan Masuk Kembali': d.alasanMasukKembali || '-',
            'Selisih (Jam)': d.jamSelisih !== null ? d.jamSelisih : '-',
            'Kode ICD': d.kodeIcd10 || '-',
            Diagnosa: d.diagnosis || '-',
            'DPJP Sekarang': d.dpjpUtama || '-',
            'DPJP Sebelumnya': d.dpjpSebelumnya || '-',
          }))
        : [
            {
              No: '-',
              Bulan: '-',
              Unit: '-',
              'Tanggal Masuk': '-',
              'Nama Pasien': 'Tidak ada kasus readmisi pada tahun ini',
              'No. RM': '-',
              'Alasan Masuk Kembali': '-',
              'Selisih (Jam)': '-',
              'Kode ICD': '-',
              Diagnosa: '-',
              'DPJP Sekarang': '-',
              'DPJP Sebelumnya': '-',
            },
          ];
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(readmRows), 'DETAIL_READMISI');

    XLSX.writeFile(wb, `Rekap_Tahunan_IPI_15Tab_10IMU_${analytics.annualBreakdown.year}.xlsx`);
    onToast('Workbook Rekap 15 Tab + Detail Readmisi + Mutu Pelayanan + 10 IMU (.xlsx) berhasil diunduh.', 'success');
  };

  const { summary, neonatalAnalytics, readmissionAnnual } = analytics;

  const scrollToReadmissionRecap = () => {
    document.getElementById('card-readmission-recap')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const renderReadmissionRecapCard = () => {
    const rec = readmissionAnnual || {
      year: analytics.annualBreakdown.year,
      months: monthShortLabels,
      icuCounts: Array(12).fill(0) as number[],
      picuCounts: Array(12).fill(0) as number[],
      totalCounts: Array(12).fill(0) as number[],
      totalIcu: 0,
      totalPicu: 0,
      grandTotal: 0,
      details: [],
    };
    const filteredDetails =
      readmMonthFilter === 'ALL'
        ? rec.details
        : rec.details.filter((d) => d.monthIndex === readmMonthFilter);

    return (
      <div
        id="card-readmission-recap"
        className="p-5 rounded-2xl bg-white dark:bg-[#11221B] border border-[#D8E6DD] dark:border-[#1F352A] space-y-4 scroll-mt-4"
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-0.5">
            <h3 className="font-bold text-base text-[#0F1E17] dark:text-white flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400" />
              Rekapan Pasien Readmisi per Bulan (ICU &lt;72 Jam &amp; PICU &lt;48 Jam)
            </h3>
            <p className="text-xs text-slate-500 dark:text-emerald-200/70">
              Klik bulan pada tabel matriks atau pilih bulan di kanan untuk menyaring tabel detail kasus readmisi.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <select
              value={readmMonthFilter === 'ALL' ? 'ALL' : String(readmMonthFilter)}
              onChange={(e) =>
                setReadmMonthFilter(e.target.value === 'ALL' ? 'ALL' : Number(e.target.value))
              }
              aria-label="Filter bulan rekapan readmisi"
              className="px-3 py-1.5 text-xs font-semibold bg-[#F3F6F4] dark:bg-[#16261F] border border-[#DCE5DF] dark:border-[#243B31] rounded-xl text-[#0F1E17] dark:text-white"
            >
              <option value="ALL">Semua Bulan (Jan – Des)</option>
              {MONTH_OPTIONS.map((m, idx) => (
                <option key={m.val} value={String(idx)}>
                  {m.label} ({rec.totalCounts[idx] || 0})
                </option>
              ))}
            </select>

            <span
              className={`px-3 py-1.5 rounded-xl text-xs font-mono font-bold ${
                rec.grandTotal > 0
                  ? 'bg-amber-100 text-amber-900 dark:bg-amber-950/60 dark:text-amber-200 border border-amber-300 dark:border-amber-700/60'
                  : 'bg-emerald-100 text-[#064E3B] dark:bg-emerald-950/50 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/60'
              }`}
            >
              TAHUN {rec.year} · {rec.grandTotal} Kasus
            </span>
          </div>
        </div>

        {/* Sub-tabel 1: Matriks 12 Bulan Readmisi */}
        <div className="overflow-x-auto rounded-xl border border-[#DCE8E0] dark:border-[#243B31]">
          <table className="w-full text-xs border-collapse">
            <thead>
              <tr className="bg-[#064E3B] text-white">
                <th className="text-left px-3 py-2.5 min-w-[175px]">Kategori Readmisi</th>
                {monthShortLabels.map((m, idx) => {
                  const active = readmMonthFilter === idx;
                  return (
                    <th key={m} className="p-0 font-mono">
                      <button
                        type="button"
                        onClick={() => setReadmMonthFilter((prev) => (prev === idx ? 'ALL' : idx))}
                        title={`Filter detail bulan ${MONTH_OPTIONS[idx]?.label || m}`}
                        className={`w-full px-2 py-2.5 text-right font-bold transition-colors cursor-pointer ${
                          active
                            ? 'bg-amber-500 text-slate-950'
                            : 'hover:bg-white/15 text-white'
                        }`}
                      >
                        {m}
                      </button>
                    </th>
                  );
                })}
                <th className="p-0 font-mono bg-[#053D2E]">
                  <button
                    type="button"
                    onClick={() => setReadmMonthFilter('ALL')}
                    title="Tampilkan seluruh bulan"
                    className={`w-full px-3 py-2.5 text-right font-extrabold transition-colors cursor-pointer ${
                      readmMonthFilter === 'ALL' ? 'text-emerald-200 underline underline-offset-4' : 'hover:bg-white/15 text-white'
                    }`}
                  >
                    TOTAL
                  </button>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E4EFE8] dark:divide-[#1F352A] font-mono tabular-nums">
              {[
                { label: 'ICU (<72 Jam)', counts: rec.icuCounts, total: rec.totalIcu, isTotal: false },
                { label: 'PICU (<48 Jam)', counts: rec.picuCounts, total: rec.totalPicu, isTotal: false },
                { label: 'TOTAL READMISI', counts: rec.totalCounts, total: rec.grandTotal, isTotal: true },
              ].map((row) => (
                <tr
                  key={row.label}
                  className={
                    row.isTotal
                      ? 'bg-[#EEF5F0] dark:bg-[#162920] font-bold'
                      : 'hover:bg-[#F6FAF7] dark:hover:bg-[#162920]/60'
                  }
                >
                  <td
                    className={`px-3 py-2 font-sans ${
                      row.isTotal
                        ? 'font-extrabold text-[#064E3B] dark:text-emerald-300'
                        : 'font-semibold text-[#0F1E17] dark:text-white'
                    }`}
                  >
                    {row.label}
                  </td>
                  {row.counts.map((v, idx) => {
                    const active = readmMonthFilter === idx;
                    return (
                      <td
                        key={idx}
                        onClick={() => setReadmMonthFilter((prev) => (prev === idx ? 'ALL' : idx))}
                        className={`px-2 py-2 text-right cursor-pointer transition-colors ${
                          active
                            ? 'bg-amber-100/90 dark:bg-amber-900/45 text-amber-950 dark:text-amber-100 font-extrabold'
                            : v > 0
                              ? row.isTotal
                                ? 'text-amber-800 dark:text-amber-300 font-extrabold'
                                : 'text-[#0F1E17] dark:text-white font-bold'
                              : 'text-slate-400 dark:text-slate-500'
                        }`}
                      >
                        {v}
                      </td>
                    );
                  })}
                  <td
                    onClick={() => setReadmMonthFilter('ALL')}
                    className={`px-3 py-2 text-right cursor-pointer font-extrabold ${
                      row.isTotal
                        ? 'bg-[#E3F2E8] dark:bg-[#1B3529] text-[#064E3B] dark:text-emerald-300'
                        : 'bg-[#F2F8F4] dark:bg-[#14251D] text-[#064E3B] dark:text-emerald-300'
                    }`}
                  >
                    {row.total}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Active filter bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <p className="font-semibold text-[#0F1E17] dark:text-emerald-100">
            Detail Kasus Readmisi:{' '}
            <span className="font-bold text-[#064E3B] dark:text-emerald-300">
              {readmMonthFilter === 'ALL'
                ? `Semua Bulan (${rec.year})`
                : `${MONTH_OPTIONS[readmMonthFilter]?.label || ''} ${rec.year}`}
            </span>{' '}
            <span className="font-mono text-slate-500 dark:text-emerald-200/70">
              ({filteredDetails.length} kasus)
            </span>
          </p>
          {readmMonthFilter !== 'ALL' && (
            <button
              type="button"
              onClick={() => setReadmMonthFilter('ALL')}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#EEF5F0] dark:bg-[#162920] text-[#064E3B] dark:text-emerald-300 font-bold text-[11px] hover:bg-[#DCECE2] dark:hover:bg-[#1E372B] cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" /> Tampilkan Semua Bulan
            </button>
          )}
        </div>

        {/* Sub-tabel 2: Tabel Detail Kasus Readmisi (11 Kolom) */}
        <div className="overflow-x-auto rounded-xl border border-[#DCE8E0] dark:border-[#243B31]">
          <table className="w-full text-left text-xs border-collapse min-w-[1040px]">
            <thead>
              <tr className="bg-[#EEF5F0] dark:bg-[#162920] text-[#064E3B] dark:text-emerald-300 text-[11px] uppercase">
                <th className="px-3 py-2.5 text-center w-10">No</th>
                <th className="px-3 py-2.5">Bulan</th>
                <th className="px-3 py-2.5">Unit</th>
                <th className="px-3 py-2.5 whitespace-nowrap">Tanggal Masuk</th>
                <th className="px-3 py-2.5">Nama Pasien</th>
                <th className="px-3 py-2.5 whitespace-nowrap">No. RM</th>
                <th className="px-3 py-2.5 min-w-[190px]">Alasan Masuk Kembali</th>
                <th className="px-3 py-2.5 whitespace-nowrap">Kode ICD</th>
                <th className="px-3 py-2.5 min-w-[160px]">Diagnosa</th>
                <th className="px-3 py-2.5">DPJP Sekarang</th>
                <th className="px-3 py-2.5">DPJP Sebelumnya</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E4EFE8] dark:divide-[#1F352A]">
              {filteredDetails.length === 0 ? (
                <tr>
                  <td
                    colSpan={11}
                    className="px-4 py-8 text-center text-slate-500 dark:text-emerald-200/70"
                  >
                    Tidak ada kasus readmisi ICU/PICU tercatat untuk filter bulan terpilih.
                  </td>
                </tr>
              ) : (
                filteredDetails.map((item, idx) => (
                  <tr
                    key={item.idEpisode}
                    className="hover:bg-[#F6FAF7] dark:hover:bg-[#162920]/60 align-top"
                  >
                    <td className="px-3 py-2.5 text-center font-mono text-slate-500 dark:text-emerald-200/70">
                      {idx + 1}
                    </td>
                    <td className="px-3 py-2.5 font-semibold text-[#0F1E17] dark:text-white whitespace-nowrap">
                      {item.bulanLabel}
                    </td>
                    <td className="px-3 py-2.5 whitespace-nowrap">
                      <span
                        className={`inline-block px-2 py-0.5 rounded-md font-mono text-[10px] font-bold ${
                          item.kodeUnit === 'ICU'
                            ? 'bg-amber-100 text-amber-900 dark:bg-amber-950/60 dark:text-amber-200'
                            : 'bg-sky-100 text-sky-900 dark:bg-sky-950/60 dark:text-sky-200'
                        }`}
                      >
                        {item.unit}
                      </span>
                    </td>
                    <td className="px-3 py-2.5 font-mono whitespace-nowrap text-[#0F1E17] dark:text-white">
                      <div>{formatDmy(item.tglMasuk)}</div>
                      <div className="text-[10px] text-slate-500 dark:text-emerald-200/65">
                        {item.jamMasuk || '00:00'} WIB
                      </div>
                    </td>
                    <td className="px-3 py-2.5 font-bold text-[#0F1E17] dark:text-white">
                      {item.namaPasien}
                    </td>
                    <td className="px-3 py-2.5 font-mono text-[#064E3B] dark:text-emerald-300 whitespace-nowrap">
                      {item.noRm}
                    </td>
                    <td className="px-3 py-2.5 text-[#0F1E17] dark:text-emerald-100">
                      <div className="leading-snug">{item.alasanMasukKembali || '-'}</div>
                      {item.jamSelisih !== null && item.jamSelisih !== undefined && (
                        <span className="inline-block mt-1 px-1.5 py-0.5 rounded bg-amber-100 text-amber-900 dark:bg-amber-900/50 dark:text-amber-200 font-mono text-[10px] font-bold">
                          Selisih {item.jamSelisih} jam
                        </span>
                      )}
                    </td>
                    <td className="px-3 py-2.5 font-mono font-bold text-[#064E3B] dark:text-emerald-300 whitespace-nowrap">
                      {item.kodeIcd10 || '-'}
                    </td>
                    <td className="px-3 py-2.5 text-[#0F1E17] dark:text-emerald-100 leading-snug">
                      {item.diagnosis || '-'}
                    </td>
                    <td className="px-3 py-2.5 text-[#0F1E17] dark:text-white">
                      {item.dpjpUtama || '-'}
                    </td>
                    <td className="px-3 py-2.5 text-slate-600 dark:text-emerald-200/80">
                      {item.dpjpSebelumnya || '-'}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    );
  };

  const renderAnnualImuSection = () => (
    <div className="p-5 rounded-2xl bg-white dark:bg-[#11221B] border border-[#D8E6DD] dark:border-[#1F352A] space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="font-bold text-base text-[#0F1E17] dark:text-white flex items-center gap-2">
            <TrendingUp className="w-4 h-4 text-[#15803D]" />
            Matriks &amp; Grafik Tren 12 Bulan — 10 Indikator Mutu Unit (IMU PMKP {analytics.annualBreakdown.year})
          </h3>
          <p className="text-xs text-slate-500 dark:text-emerald-200/70">
            9 IMU per Unit + 1 Indikator Lintas Unit Pencegahan Pasien Jatuh (SKP) dengan garis target merah putus-putus &amp; logika TDD
          </p>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {IMU_UNIT_FILTERS.map((f) => (
            <button
              key={f.key}
              type="button"
              onClick={() => setImuUnitFilter(f.key)}
              className={`px-3 py-1.5 text-xs font-bold rounded-xl transition-colors cursor-pointer ${
                imuUnitFilter === f.key
                  ? 'bg-[#064E3B] text-white'
                  : 'bg-[#EEF5F0] dark:bg-[#162920] text-slate-600 dark:text-emerald-200/80 hover:text-[#064E3B]'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      <div className="space-y-4">
        {filteredAnnualImu.map((report) => (
          <AnnualImuCard key={report.kode} report={report} monthLabels={monthShortLabels} />
        ))}
      </div>
    </div>
  );

  return (
    <div className="space-y-5">
      {/* Filter Toolbar */}
      <div className="p-4 rounded-2xl bg-white dark:bg-[#11221B] border border-[#D8E6DD] dark:border-[#1F352A] flex flex-wrap items-center gap-3 justify-between">
        <div className="flex flex-wrap items-center gap-2.5">
          <select
            value={cakupan}
            onChange={(e) => onChangeFilter({ cakupan: e.target.value as IpiScopeCode })}
            className="px-3 py-2 text-xs font-semibold bg-[#F3F6F4] dark:bg-[#16261F] border border-[#DCE5DF] dark:border-[#243B31] rounded-xl text-[#0F1E17] dark:text-white"
          >
            <option value="ALL">Semua Unit Intensif &amp; Perina</option>
            <option value="ICU">{IPI_UNIT_LABELS.ICU}</option>
            <option value="PICU">{IPI_UNIT_LABELS.PICU}</option>
            <option value="NICU">{IPI_UNIT_LABELS.NICU}</option>
            <option value="PERINA">{IPI_UNIT_LABELS.PERINA}</option>
            <option value="NICU_PERINA">Klaster Neonatal (NICU + Perina)</option>
            {activeUnits.includes('HCU') && <option value="HCU">{IPI_UNIT_LABELS.HCU}</option>}
          </select>

          {mode === 'dashboard' && (
            <div className="inline-flex p-1 rounded-xl bg-[#EEF5F0] dark:bg-[#16261F] border border-[#D8E6DD] dark:border-[#243B31]">
              {(['BULANAN', 'TRIWULAN', 'TAHUNAN'] as IpiPeriodType[]).map((tp) => (
                <button
                  key={tp}
                  type="button"
                  onClick={() => onChangeFilter({ tipePeriode: tp })}
                  className={`px-3 py-1.5 text-xs font-bold rounded-lg transition-colors cursor-pointer ${
                    tipePeriode === tp
                      ? 'bg-[#064E3B] text-white shadow-sm'
                      : 'text-slate-600 dark:text-emerald-200/80 hover:text-[#064E3B]'
                  }`}
                >
                  {tp === 'BULANAN' ? 'Bulanan' : tp === 'TRIWULAN' ? 'Triwulanan' : 'Tahunan'}
                </button>
              ))}
            </div>
          )}

          {mode === 'dashboard' && tipePeriode === 'BULANAN' && (
            <select
              value={bulan}
              onChange={(e) => onChangeFilter({ bulan: e.target.value })}
              className="px-3 py-2 text-xs font-semibold bg-[#F3F6F4] dark:bg-[#16261F] border border-[#DCE5DF] dark:border-[#243B31] rounded-xl text-[#0F1E17] dark:text-white"
            >
              {MONTH_OPTIONS.map((m) => (
                <option key={m.val} value={m.val}>
                  {m.label}
                </option>
              ))}
            </select>
          )}

          {mode === 'dashboard' && tipePeriode === 'TRIWULAN' && (
            <select
              value={triwulan}
              onChange={(e) => onChangeFilter({ triwulan: e.target.value as 'Q1' | 'Q2' | 'Q3' | 'Q4' })}
              className="px-3 py-2 text-xs font-semibold bg-[#F3F6F4] dark:bg-[#16261F] border border-[#DCE5DF] dark:border-[#243B31] rounded-xl text-[#0F1E17] dark:text-white"
            >
              <option value="Q1">Triwulan I (Jan-Mar)</option>
              <option value="Q2">Triwulan II (Apr-Jun)</option>
              <option value="Q3">Triwulan III (Jul-Sep)</option>
              <option value="Q4">Triwulan IV (Okt-Des)</option>
            </select>
          )}

          <select
            value={tahun}
            onChange={(e) => onChangeFilter({ tahun: Number(e.target.value) })}
            className="px-3 py-2 text-xs font-mono font-semibold bg-[#F3F6F4] dark:bg-[#16261F] border border-[#DCE5DF] dark:border-[#243B31] rounded-xl text-[#0F1E17] dark:text-white"
          >
            {yearOptions.map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </select>
        </div>

        <div className="text-xs text-slate-500 dark:text-emerald-200/70 font-medium">
          Cakupan: <span className="font-bold text-[#064E3B] dark:text-emerald-300">{analytics.meta.cakupanLabel}</span> ·{' '}
          <span className="font-mono">{analytics.meta.periodeLabel}</span>
        </div>
      </div>

      {mode === 'dashboard' ? (
        <>
          {/* Barber-Johnson + VUR + Sensus KPI Cards */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
            <div className="p-4 rounded-2xl bg-white dark:bg-[#11221B] border border-[#D8E6DD] dark:border-[#1F352A]">
              <div className="flex items-center justify-between text-xs font-semibold text-slate-500 dark:text-emerald-200/70">
                <span>BOR (Ideal 60-85%)</span>
                <span
                  className={`px-2 py-0.5 rounded-md text-[10px] font-bold ${
                    summary.borStatus === 'IDEAL'
                      ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/50 dark:text-emerald-300'
                      : summary.borStatus === 'OVERLOAD'
                        ? 'bg-rose-100 text-rose-800 dark:bg-rose-900/50 dark:text-rose-300'
                        : 'bg-sky-100 text-sky-800 dark:bg-sky-900/50 dark:text-sky-300'
                  }`}
                >
                  {summary.borStatus}
                </span>
              </div>
              <p className="text-2xl font-mono font-bold tabular-nums text-[#064E3B] dark:text-white mt-1.5">
                {summary.bor.toFixed(1)}%
              </p>
              <p className="text-[11px] text-slate-500 dark:text-emerald-200/60 mt-1">
                {summary.hp} HP · {summary.kapasitasBed} bed aktif
              </p>
            </div>

            <div className="p-4 rounded-2xl bg-white dark:bg-[#11221B] border border-[#D8E6DD] dark:border-[#1F352A]">
              <p className="text-xs font-semibold text-slate-500 dark:text-emerald-200/70">ALOS &amp; TOI</p>
              <p className="text-2xl font-mono font-bold tabular-nums text-[#0F1E17] dark:text-white mt-1.5">
                {summary.alos.toFixed(1)} <span className="text-xs font-normal text-slate-400">hr</span> / {summary.toi.toFixed(1)}{' '}
                <span className="text-xs font-normal text-slate-400">hr</span>
              </p>
              <p className="text-[11px] text-slate-500 dark:text-emerald-200/60 mt-1">
                Masuk {summary.masuk} · Keluar {summary.keluar}
              </p>
            </div>

            <div className="p-4 rounded-2xl bg-white dark:bg-[#11221B] border border-[#D8E6DD] dark:border-[#1F352A]">
              <p className="text-xs font-semibold text-slate-500 dark:text-emerald-200/70">BTO · NDR · GDR</p>
              <p className="text-xl font-mono font-bold tabular-nums text-[#0F1E17] dark:text-white mt-1.5">
                {summary.bto.toFixed(1)}x · {summary.ndr.toFixed(1)}‰ · {summary.gdr.toFixed(1)}‰
              </p>
              <p className="text-[11px] text-slate-500 dark:text-emerald-200/60 mt-1">
                NDR (&ge;48j) &amp; GDR (total) per 1000 keluar
              </p>
            </div>

            <div className="p-4 rounded-2xl bg-white dark:bg-[#11221B] border border-[#D8E6DD] dark:border-[#1F352A]">
              <div className="flex items-center justify-between text-xs font-semibold text-slate-500 dark:text-emerald-200/70">
                <span>Ventilator-Days &amp; VUR</span>
                <Wind className="w-4 h-4 text-[#15803D]" />
              </div>
              <p className="text-2xl font-mono font-bold tabular-nums text-[#064E3B] dark:text-emerald-300 mt-1.5">
                {summary.ventDays} <span className="text-xs font-normal text-slate-400">hr</span> ({summary.vur.toFixed(1)}%)
              </p>
              <p className="text-[11px] text-slate-500 dark:text-emerald-200/60 mt-1">
                Kepatuhan Sensus Shift: <span className="font-mono font-semibold">{analytics.shiftCompliance.persen}%</span>
              </p>
            </div>
          </div>

          {/* 4 Core Charts Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="p-4 rounded-2xl bg-white dark:bg-[#11221B] border border-[#D8E6DD] dark:border-[#1F352A]">
              <div className="flex items-center gap-2 text-sm font-bold text-[#0F1E17] dark:text-white mb-3">
                <Activity className="w-4 h-4 text-[#15803D]" /> Tren Pasien Masuk &amp; Ventilator-Days
              </div>
              <div className="h-56">
                <canvas ref={trendCanvasRef} />
              </div>
            </div>

            <div className="p-4 rounded-2xl bg-white dark:bg-[#11221B] border border-[#D8E6DD] dark:border-[#1F352A]">
              <div className="flex items-center gap-2 text-sm font-bold text-[#0F1E17] dark:text-white mb-3">
                <BarChart3 className="w-4 h-4 text-[#15803D]" /> Komparasi BOR (%) per Unit Aktif
              </div>
              <div className="h-56">
                <canvas ref={borCanvasRef} />
              </div>
            </div>

            <div className="p-4 rounded-2xl bg-white dark:bg-[#11221B] border border-[#D8E6DD] dark:border-[#1F352A]">
              <div className="flex items-center gap-2 text-sm font-bold text-[#0F1E17] dark:text-white mb-3">
                <ShieldCheck className="w-4 h-4 text-[#15803D]" /> Distribusi Jaminan Pasien
              </div>
              <div className="h-56">
                <canvas ref={jamCanvasRef} />
              </div>
            </div>

            <div className="p-4 rounded-2xl bg-white dark:bg-[#11221B] border border-[#D8E6DD] dark:border-[#1F352A]">
              <div className="flex items-center gap-2 text-sm font-bold text-[#0F1E17] dark:text-white mb-3">
                <Info className="w-4 h-4 text-[#15803D]" /> Top Diagnosis ICD-10 Kritis &amp; Neonatal
              </div>
              <div className="h-56">
                <canvas ref={icdCanvasRef} />
              </div>
            </div>
          </div>

          {/* 2 Neonatal Charts: BBL 4 Kategori & APGAR 1' vs 5' */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="p-4 rounded-2xl bg-white dark:bg-[#11221B] border border-[#D8E6DD] dark:border-[#1F352A]">
              <div className="flex items-center justify-between gap-2 mb-3">
                <div className="flex items-center gap-2 text-sm font-bold text-[#0F1E17] dark:text-white">
                  <Baby className="w-4 h-4 text-[#15803D]" /> Distribusi Keterangan Bayi (BBL 4 Kategori)
                </div>
                <span className="text-[11px] font-mono text-slate-500 dark:text-emerald-200/70">NICU &amp; PERINA</span>
              </div>
              <div className="h-56">
                <canvas ref={bblCanvasRef} />
              </div>
            </div>

            <div className="p-4 rounded-2xl bg-white dark:bg-[#11221B] border border-[#D8E6DD] dark:border-[#1F352A]">
              <div className="flex items-center justify-between gap-2 mb-3">
                <div className="flex items-center gap-2 text-sm font-bold text-[#0F1E17] dark:text-white">
                  <Baby className="w-4 h-4 text-[#15803D]" /> Rekapan APGAR Skor (Menit 1 vs Menit 5)
                </div>
                <span className="text-[11px] font-mono text-slate-500 dark:text-emerald-200/70">0-3 · 4-6 · 7-10</span>
              </div>
              <div className="h-56">
                <canvas ref={apgarCanvasRef} />
              </div>
            </div>
          </div>

          {/* 4 Safety & PPI 12-Month Grouped Bar Charts */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between px-1">
              <h3 className="text-sm font-bold text-[#0F1E17] dark:text-white flex items-center gap-2">
                <ShieldAlert className="w-4 h-4 text-[#15803D]" /> Pemantauan Keselamatan Pasien (IKP, SKP, Risiko Jatuh) &amp; Surveilans PPI ({analytics.annualBreakdown.year})
              </h3>
              <span className="text-[11px] font-mono text-slate-500 dark:text-emerald-200/70">Tren Jan–Des</span>
            </div>
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <div className="p-4 rounded-2xl bg-white dark:bg-[#11221B] border border-[#D8E6DD] dark:border-[#1F352A]">
                <div className="text-xs font-bold text-[#0F1E17] dark:text-white mb-2.5">
                  Tren 12 Bulan Jenis Insiden Keselamatan Pasien (IKP)
                </div>
                <div className="h-60">
                  <canvas ref={ikpCanvasRef} />
                </div>
              </div>

              <div className="p-4 rounded-2xl bg-white dark:bg-[#11221B] border border-[#D8E6DD] dark:border-[#1F352A]">
                <div className="text-xs font-bold text-[#0F1E17] dark:text-white mb-2.5">
                  Tren 12 Bulan Sasaran Keselamatan Pasien (SKP)
                </div>
                <div className="h-60">
                  <canvas ref={skpTrendCanvasRef} />
                </div>
              </div>

              <div className="p-4 rounded-2xl bg-white dark:bg-[#11221B] border border-[#D8E6DD] dark:border-[#1F352A]">
                <div className="text-xs font-bold text-[#0F1E17] dark:text-white mb-2.5">
                  Tren 12 Bulan Surveilans PPI / HAIs
                </div>
                <div className="h-60">
                  <canvas ref={ppiCanvasRef} />
                </div>
              </div>

              <div className="p-4 rounded-2xl bg-white dark:bg-[#11221B] border border-[#D8E6DD] dark:border-[#1F352A]">
                <div className="text-xs font-bold text-[#0F1E17] dark:text-white mb-2.5">
                  Tren 12 Bulan Kategori Risiko Jatuh Pasien
                </div>
                <div className="h-60">
                  <canvas ref={fallRiskCanvasRef} />
                </div>
              </div>
            </div>
          </div>

          {/* 10 Indikator Mutu Unit (IMU PMKP) dengan Switcher Kartu vs Matriks 12 Bulan */}
          <div className="p-5 rounded-2xl bg-white dark:bg-[#11221B] border border-[#D8E6DD] dark:border-[#1F352A] space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="font-bold text-base text-[#0F1E17] dark:text-white">
                  10 Indikator Mutu Unit (IMU PMKP RSUD) · Logika TDD Otomatis
                </h3>
                <p className="text-xs text-slate-500 dark:text-emerald-200/70">
                  Denominator = 0 otomatis dinilai <strong>TDD (Tidak Dapat Dinilai)</strong> · Mencakup 9 IMU Unit + Pencegahan Pasien Jatuh (SKP)
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <div className="inline-flex p-1 rounded-xl bg-[#EEF5F0] dark:bg-[#16261F] border border-[#D8E6DD] dark:border-[#243B31]">
                  <button
                    type="button"
                    onClick={() => setDashboardImuView('cards')}
                    className={`px-3 py-1 text-xs font-bold rounded-lg transition-colors cursor-pointer ${
                      dashboardImuView === 'cards'
                        ? 'bg-[#064E3B] text-white'
                        : 'text-slate-600 dark:text-emerald-200/80'
                    }`}
                  >
                    Ringkasan Periode (10)
                  </button>
                  <button
                    type="button"
                    onClick={() => setDashboardImuView('matrix')}
                    className={`px-3 py-1 text-xs font-bold rounded-lg transition-colors cursor-pointer ${
                      dashboardImuView === 'matrix'
                        ? 'bg-[#064E3B] text-white'
                        : 'text-slate-600 dark:text-emerald-200/80'
                    }`}
                  >
                    Matriks &amp; Tren 12 Bulan
                  </button>
                </div>
              </div>
            </div>

            {dashboardImuView === 'cards' ? (
              <>
                <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold">
                  <span className="px-2.5 py-1 rounded-lg bg-emerald-100 text-emerald-800 dark:bg-emerald-900/50 dark:text-emerald-300">
                    Tercapai: {combinedPeriodImuCards.filter((i) => i.status === 'TERCAPAI').length}
                  </span>
                  <span className="px-2.5 py-1 rounded-lg bg-rose-100 text-rose-800 dark:bg-rose-900/50 dark:text-rose-300">
                    Evaluasi: {combinedPeriodImuCards.filter((i) => i.status === 'EVALUASI').length}
                  </span>
                  <span className="px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                    TDD: {combinedPeriodImuCards.filter((i) => i.status === 'TDD').length}
                  </span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5">
                  {combinedPeriodImuCards.map((imu) => (
                    <div
                      key={imu.kode}
                      className="p-4 rounded-xl bg-[#F8FBF9] dark:bg-[#162920] border border-[#DCE8E0] dark:border-[#243B31] flex flex-col justify-between gap-3"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <span className="inline-block px-2 py-0.5 rounded-md text-[10px] font-mono font-bold bg-[#064E3B]/10 text-[#064E3B] dark:bg-emerald-400/15 dark:text-emerald-300 mb-1">
                            {imu.unit}
                          </span>
                          <p className="text-xs font-bold text-[#0F1E17] dark:text-white leading-snug">{imu.nama}</p>
                        </div>
                        <span
                          className={`shrink-0 px-2 py-0.5 rounded-md text-[10px] font-bold ${
                            imu.status === 'TERCAPAI'
                              ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/60 dark:text-emerald-300'
                              : imu.status === 'EVALUASI'
                                ? 'bg-rose-100 text-rose-800 dark:bg-rose-900/60 dark:text-rose-300'
                                : 'bg-slate-200 text-slate-700 dark:bg-slate-700 dark:text-slate-200'
                          }`}
                        >
                          {imu.status}
                        </span>
                      </div>

                      <div className="flex items-end justify-between border-t border-[#DCE8E0] dark:border-[#243B31] pt-2.5">
                        <div>
                          <p className="text-xl font-mono font-bold tabular-nums text-[#064E3B] dark:text-emerald-300">
                            {imu.capaian === null ? 'TDD' : `${imu.capaian.toFixed(1)}%`}
                          </p>
                          <p className="text-[11px] font-mono text-slate-500 dark:text-emerald-200/60">
                            Num {imu.numerator} / Den {imu.denominator}
                          </p>
                        </div>
                        <div className="text-right">
                          <p className="text-[11px] font-semibold text-slate-500 dark:text-emerald-200/70">Target</p>
                          <p className="text-xs font-mono font-bold text-[#0F1E17] dark:text-white">{imu.targetText}</p>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </>
            ) : (
              <div className="space-y-4">
                <div className="flex flex-wrap gap-1.5">
                  {IMU_UNIT_FILTERS.map((f) => (
                    <button
                      key={f.key}
                      type="button"
                      onClick={() => setImuUnitFilter(f.key)}
                      className={`px-3 py-1.5 text-xs font-bold rounded-xl transition-colors cursor-pointer ${
                        imuUnitFilter === f.key
                          ? 'bg-[#064E3B] text-white'
                          : 'bg-[#EEF5F0] dark:bg-[#162920] text-slate-600 dark:text-emerald-200/80 hover:text-[#064E3B]'
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>
                <div className="space-y-4">
                  {filteredAnnualImu.map((report) => (
                    <AnnualImuCard key={report.kode} report={report} monthLabels={monthShortLabels} />
                  ))}
                </div>
              </div>
            )}

            {/* Always-Visible Readmission Status Banner */}
            {analytics.readmissionCases.length > 0 ? (
              <div className="p-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/35 border border-amber-200 dark:border-amber-800/60 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs font-bold text-amber-900 dark:text-amber-200">
                    <AlertTriangle className="w-4 h-4 shrink-0" /> Kasus Readmission Terdeteksi ({analytics.readmissionCases.length} Kasus · ICU &lt;72 Jam / PICU &lt;48 Jam)
                  </div>
                  <button
                    type="button"
                    onClick={scrollToReadmissionRecap}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-[11px] font-bold cursor-pointer shrink-0"
                  >
                    Lihat Rekapan Readmisi <ArrowDown className="w-3 h-3" />
                  </button>
                </div>
                <div className="space-y-1.5 text-xs text-amber-900/90 dark:text-amber-200/90">
                  {analytics.readmissionCases.map((c) => (
                    <div
                      key={c.idEpisode}
                      className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1 py-1.5 border-b border-amber-200/60 dark:border-amber-800/40 last:border-0"
                    >
                      <div>
                        <span className="font-mono font-semibold">
                          [{c.unit}] {c.noRm} · {c.nama}
                        </span>
                        {c.alasanMasukKembali && (
                          <p className="text-[11px] text-amber-800 dark:text-amber-300/90">
                            Alasan: {c.alasanMasukKembali}
                            {c.dpjpSebelumnya ? ` · DPJP Sblm: ${c.dpjpSebelumnya}` : ''}
                          </p>
                        )}
                      </div>
                      <span className="font-mono text-[11px] shrink-0">
                        Masuk {formatDmy(c.tglMasuk)} · Selisih {c.jamSelisih ?? '-'} jam · {c.kodeIcd10 ? `${c.kodeIcd10} ` : ''}
                        {c.diagnosis}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <div className="p-3.5 rounded-xl bg-emerald-50/90 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800/60 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-bold text-[#064E3B] dark:text-emerald-300">
                  <CheckCircle2 className="w-4 h-4 text-[#15803D] dark:text-emerald-400 shrink-0" />
                  Monitoring Readmission Otomatis (ICU &lt;72 Jam &amp; PICU &lt;48 Jam): 0 Kasus Terdeteksi · Terkendali
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-[11px] font-mono text-emerald-700 dark:text-emerald-300/80">
                    Periode {analytics.meta.periodeLabel}
                  </span>
                  <button
                    type="button"
                    onClick={scrollToReadmissionRecap}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#064E3B] hover:bg-[#053D2E] text-white text-[11px] font-bold cursor-pointer"
                  >
                    Lihat Rekapan Readmisi <ArrowDown className="w-3 h-3" />
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Kartu Rekapan Readmisi 12 Bulan & Tabel Detail 11 Kolom */}
          {renderReadmissionRecapCard()}

          {/* Unit Comparison Table */}
          <div className="p-5 rounded-2xl bg-white dark:bg-[#11221B] border border-[#D8E6DD] dark:border-[#1F352A]">
            <h3 className="font-bold text-sm text-[#0F1E17] dark:text-white mb-3 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-[#15803D]" /> Ringkasan Barber-Johnson per Unit Aktif
            </h3>
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="bg-[#EEF5F0] dark:bg-[#162920] text-[#064E3B] dark:text-emerald-300">
                    <th className="text-left px-3 py-2.5 rounded-l-lg">Unit</th>
                    <th className="text-right px-3 py-2.5">Bed</th>
                    <th className="text-right px-3 py-2.5">Masuk</th>
                    <th className="text-right px-3 py-2.5">Keluar</th>
                    <th className="text-right px-3 py-2.5">HP</th>
                    <th className="text-right px-3 py-2.5">BOR (%)</th>
                    <th className="text-right px-3 py-2.5">ALOS</th>
                    <th className="text-right px-3 py-2.5">TOI</th>
                    <th className="text-right px-3 py-2.5">BTO</th>
                    <th className="text-right px-3 py-2.5">NDR (‰)</th>
                    <th className="text-right px-3 py-2.5">GDR (‰)</th>
                    <th className="text-right px-3 py-2.5 rounded-r-lg">VUR (%)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E4EFE8] dark:divide-[#1F352A] font-mono tabular-nums">
                  {analytics.unitComparison.map((u) => (
                    <tr key={u.kodeUnit} className="hover:bg-[#F6FAF7] dark:hover:bg-[#162920]/60">
                      <td className="px-3 py-2.5 font-sans font-bold text-[#0F1E17] dark:text-white">{u.kodeUnit}</td>
                      <td className="px-3 py-2.5 text-right">{u.kapasitasBed}</td>
                      <td className="px-3 py-2.5 text-right">{u.masuk}</td>
                      <td className="px-3 py-2.5 text-right">{u.keluar}</td>
                      <td className="px-3 py-2.5 text-right">{u.hp}</td>
                      <td className="px-3 py-2.5 text-right font-bold text-[#064E3B] dark:text-emerald-300">{u.bor.toFixed(1)}%</td>
                      <td className="px-3 py-2.5 text-right">{u.alos.toFixed(1)}</td>
                      <td className="px-3 py-2.5 text-right">{u.toi.toFixed(1)}</td>
                      <td className="px-3 py-2.5 text-right">{u.bto.toFixed(1)}</td>
                      <td className="px-3 py-2.5 text-right">{u.ndr.toFixed(1)}</td>
                      <td className="px-3 py-2.5 text-right">{u.gdr.toFixed(1)}</td>
                      <td className="px-3 py-2.5 text-right">{u.vur.toFixed(1)}%</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      ) : (
        /* REKAP 12 BULAN (JAN-DES · 15 TAB + READMISI + BBL/APGAR + 10 IMU PMKP) MODE */
        <div className="space-y-5">
          {/* 15-Tab Rekap 12 Bulan */}
          <div className="p-5 rounded-2xl bg-white dark:bg-[#11221B] border border-[#D8E6DD] dark:border-[#1F352A] space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h3 className="font-bold text-base text-[#0F1E17] dark:text-white">
                  Rekapitulasi 12 Bulan ({analytics.annualBreakdown.year}) — 15 Dimensi Klinis, Keselamatan, Neonatal &amp; Readmisi
                </h3>
                <p className="text-xs text-slate-500 dark:text-emerald-200/70">
                  Pilih dimensi rekap di bawah atau ekspor seluruh 15 tab, detail readmisi, mutu pelayanan, dan 10 IMU ke Excel (.xlsx)
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={handleExportRekapCsv}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold rounded-xl border border-[#DCE5DF] dark:border-[#243B31] text-[#064E3B] dark:text-emerald-300 hover:bg-[#EEF5F0] dark:hover:bg-[#162920] cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" /> CSV Tab Aktif
                </button>
                <button
                  type="button"
                  onClick={handleExportRekapExcel}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold rounded-xl bg-[#064E3B] hover:bg-[#065F46] text-white cursor-pointer"
                >
                  <FileSpreadsheet className="w-3.5 h-3.5" /> Excel 15 Tab (.xlsx)
                </button>
              </div>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {REKAP_TABS.map((t) => (
                <button
                  key={t.key}
                  type="button"
                  onClick={() => setRekapTab(t.key)}
                  className={`px-3 py-1.5 text-xs font-bold rounded-xl transition-colors cursor-pointer ${
                    rekapTab === t.key
                      ? 'bg-[#064E3B] text-white'
                      : 'bg-[#EEF5F0] dark:bg-[#162920] text-slate-600 dark:text-emerald-200/80 hover:text-[#064E3B]'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            {(() => {
              const matrix = analytics.annualBreakdown.series[rekapTab];
              const colTotals = Array(12).fill(0) as number[];
              matrix.keys.forEach((k) => {
                (matrix.counts[k] || []).forEach((v, i) => {
                  colTotals[i] += v;
                });
              });
              const grandTotal = colTotals.reduce((a, b) => a + b, 0);
              return (
                <div className="overflow-x-auto">
                  <table className="w-full text-xs">
                    <thead>
                      <tr className="bg-[#064E3B] text-white">
                        <th className="text-left px-3 py-2.5 rounded-l-lg min-w-[200px]">
                          Kategori ({REKAP_TABS.find((x) => x.key === rekapTab)?.label})
                        </th>
                        {monthShortLabels.map((m) => (
                          <th key={m} className="text-right px-2 py-2.5 font-mono">
                            {m}
                          </th>
                        ))}
                        <th className="text-right px-3 py-2.5 rounded-r-lg font-mono">TOTAL</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E4EFE8] dark:divide-[#1F352A] font-mono tabular-nums">
                      {matrix.keys.map((k) => {
                        const vals = matrix.counts[k] || Array(12).fill(0);
                        const rowTotal = vals.reduce((a, b) => a + b, 0);
                        return (
                          <tr key={k} className="hover:bg-[#F6FAF7] dark:hover:bg-[#162920]/60">
                            <td className="px-3 py-2 font-sans font-semibold text-[#0F1E17] dark:text-white">{k}</td>
                            {vals.map((v, i) => (
                              <td
                                key={i}
                                className={`px-2 py-2 text-right ${
                                  v > 0 ? 'text-[#0F1E17] dark:text-white font-semibold' : 'text-slate-400'
                                }`}
                              >
                                {v}
                              </td>
                            ))}
                            <td className="px-3 py-2 text-right font-bold text-[#064E3B] dark:text-emerald-300">{rowTotal}</td>
                          </tr>
                        );
                      })}
                      <tr className="bg-[#EEF5F0] dark:bg-[#162920] font-bold">
                        <td className="px-3 py-2.5 font-sans text-[#064E3B] dark:text-emerald-300">JUMLAH TOTAL</td>
                        {colTotals.map((t, i) => (
                          <td key={i} className="px-2 py-2.5 text-right text-[#064E3B] dark:text-emerald-300">
                            {t}
                          </td>
                        ))}
                        <td className="px-3 py-2.5 text-right text-[#064E3B] dark:text-emerald-300">{grandTotal}</td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              );
            })()}
          </div>

          {/* Kartu Rekapan Readmisi 12 Bulan & Tabel Detail 11 Kolom */}
          {renderReadmissionRecapCard()}

          {/* Tabel Rekapan Khusus Keterangan Bayi (BBL) & APGAR Skor Menit 1 / Menit 5 (Jan-Des) */}
          {neonatalAnalytics && (
            <div className="p-5 rounded-2xl bg-white dark:bg-[#11221B] border border-[#D8E6DD] dark:border-[#1F352A] space-y-4">
              <div>
                <h3 className="font-bold text-sm text-[#0F1E17] dark:text-white flex items-center gap-2">
                  <Baby className="w-4 h-4 text-[#15803D]" />
                  Rekapan Khusus Neonatal {analytics.annualBreakdown.year}: Keterangan Bayi (BBL) &amp; APGAR Skor Menit 1 / Menit 5
                </h3>
                <p className="text-xs text-slate-500 dark:text-emerald-200/70">
                  Agregasi bulanan khusus pasien NICU &amp; Perinatologi berdasarkan berat badan lahir (4 kategori) dan skor APGAR
                </p>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="bg-[#064E3B] text-white">
                      <th className="text-left px-3 py-2.5 rounded-l-lg min-w-[230px]">Klasifikasi BBL &amp; APGAR</th>
                      {monthShortLabels.map((m) => (
                        <th key={m} className="text-right px-2 py-2.5 font-mono">
                          {m}
                        </th>
                      ))}
                      <th className="text-right px-3 py-2.5 rounded-r-lg font-mono">TOTAL</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E4EFE8] dark:divide-[#1F352A] font-mono tabular-nums">
                    <tr className="bg-[#EEF5F0] dark:bg-[#162920]">
                      <td colSpan={14} className="px-3 py-1.5 font-sans font-bold text-[11px] uppercase tracking-wide text-[#064E3B] dark:text-emerald-300">
                        A. Keterangan Berat Badan Lahir (BBL 4 Kategori)
                      </td>
                    </tr>
                    {neonatalAnalytics.bblKeys.map((k) => {
                      const vals = neonatalAnalytics.bblSeries12[k] || Array(12).fill(0);
                      const sum = vals.reduce((a, b) => a + b, 0);
                      return (
                        <tr key={k} className="hover:bg-[#F6FAF7] dark:hover:bg-[#162920]/60">
                          <td className="px-3 py-2 font-sans font-semibold text-[#0F1E17] dark:text-white">{k}</td>
                          {vals.map((v, idx) => (
                            <td key={idx} className={`px-2 py-2 text-right ${v > 0 ? 'font-semibold text-[#0F1E17] dark:text-white' : 'text-slate-400'}`}>
                              {v}
                            </td>
                          ))}
                          <td className="px-3 py-2 text-right font-bold text-[#064E3B] dark:text-emerald-300">{sum}</td>
                        </tr>
                      );
                    })}

                    <tr className="bg-[#EEF5F0] dark:bg-[#162920]">
                      <td colSpan={14} className="px-3 py-1.5 font-sans font-bold text-[11px] uppercase tracking-wide text-[#064E3B] dark:text-emerald-300">
                        B. APGAR Skor Menit 1
                      </td>
                    </tr>
                    {neonatalAnalytics.apgarKeys.map((k) => {
                      const vals = neonatalAnalytics.apgar1Series12[k] || Array(12).fill(0);
                      const sum = vals.reduce((a, b) => a + b, 0);
                      return (
                        <tr key={`a1-${k}`} className="hover:bg-[#F6FAF7] dark:hover:bg-[#162920]/60">
                          <td className="px-3 py-2 font-sans font-semibold text-[#0F1E17] dark:text-white">Menit 1 · {k}</td>
                          {vals.map((v, idx) => (
                            <td key={idx} className={`px-2 py-2 text-right ${v > 0 ? 'font-semibold text-[#0F1E17] dark:text-white' : 'text-slate-400'}`}>
                              {v}
                            </td>
                          ))}
                          <td className="px-3 py-2 text-right font-bold text-[#064E3B] dark:text-emerald-300">{sum}</td>
                        </tr>
                      );
                    })}

                    <tr className="bg-[#EEF5F0] dark:bg-[#162920]">
                      <td colSpan={14} className="px-3 py-1.5 font-sans font-bold text-[11px] uppercase tracking-wide text-[#064E3B] dark:text-emerald-300">
                        C. APGAR Skor Menit 5
                      </td>
                    </tr>
                    {neonatalAnalytics.apgarKeys.map((k) => {
                      const vals = neonatalAnalytics.apgar5Series12[k] || Array(12).fill(0);
                      const sum = vals.reduce((a, b) => a + b, 0);
                      return (
                        <tr key={`a5-${k}`} className="hover:bg-[#F6FAF7] dark:hover:bg-[#162920]/60">
                          <td className="px-3 py-2 font-sans font-semibold text-[#0F1E17] dark:text-white">Menit 5 · {k}</td>
                          {vals.map((v, idx) => (
                            <td key={idx} className={`px-2 py-2 text-right ${v > 0 ? 'font-semibold text-[#0F1E17] dark:text-white' : 'text-slate-400'}`}>
                              {v}
                            </td>
                          ))}
                          <td className="px-3 py-2 text-right font-bold text-[#064E3B] dark:text-emerald-300">{sum}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Tabel Mutu Pelayanan Tahunan (Jan-Des) */}
          <div className="p-5 rounded-2xl bg-white dark:bg-[#11221B] border border-[#D8E6DD] dark:border-[#1F352A]">
            <h3 className="font-bold text-sm text-[#0F1E17] dark:text-white mb-3">
              Rekap Mutu Pelayanan Tahunan {analytics.annualBreakdown.year} (BOR, ALOS, TOI, BTO, NDR, GDR)
            </h3>
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="bg-[#EEF5F0] dark:bg-[#162920] text-[#064E3B] dark:text-emerald-300">
                    <th className="text-left px-3 py-2.5 rounded-l-lg">Indikator</th>
                    {monthShortLabels.map((m) => (
                      <th key={m} className="text-right px-2 py-2.5 font-mono">
                        {m}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E4EFE8] dark:divide-[#1F352A] font-mono tabular-nums">
                  {(
                    [
                      { label: 'BOR (%)', key: 'bor', suffix: '%' },
                      { label: 'ALOS (Hari)', key: 'alos', suffix: '' },
                      { label: 'TOI (Hari)', key: 'toi', suffix: '' },
                      { label: 'BTO (Kali)', key: 'bto', suffix: '' },
                      { label: 'NDR (‰)', key: 'ndr', suffix: '' },
                      { label: 'GDR (‰)', key: 'gdr', suffix: '' },
                    ] as const
                  ).map((row) => (
                    <tr key={row.key} className="hover:bg-[#F6FAF7] dark:hover:bg-[#162920]/60">
                      <td className="px-3 py-2 font-sans font-bold text-[#0F1E17] dark:text-white">{row.label}</td>
                      {analytics.annualBreakdown.mutuPelayanan.map((m, idx) => (
                        <td key={idx} className="px-2 py-2 text-right">
                          {m[row.key].toFixed(1)}
                          {row.suffix}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* 10 Indikator Mutu Unit PMKP Tahunan — Matriks 5 Baris + Grafik Tren Individual */}
          {renderAnnualImuSection()}
        </div>
      )}
    </div>
  );
}
