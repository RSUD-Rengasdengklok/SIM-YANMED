import { useEffect, useRef, useState } from 'react';
import { Chart, registerables } from 'chart.js';
import * as XLSX from 'xlsx';
import {
  Activity,
  AlertTriangle,
  BarChart3,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Info,
  ShieldCheck,
  Wind,
} from 'lucide-react';
import type {
  IpiAnalyticsResult,
  IpiPeriodType,
  IpiScopeCode,
  IpiUnitCode,
} from '../shared/types';
import { IPI_UNIT_LABELS } from '../shared/ipi';
import { formatDmy } from '../shared/dateUtils';

Chart.register(...registerables);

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

type RekapTabKey = 'sif' | 'unit' | 'gender' | 'jaminan' | 'asal' | 'caraKeluar';

const REKAP_TABS: Array<{ key: RekapTabKey; label: string }> = [
  { key: 'sif', label: 'SIF Masuk' },
  { key: 'unit', label: 'Per Unit' },
  { key: 'gender', label: 'Jenis Kelamin' },
  { key: 'jaminan', label: 'Jaminan' },
  { key: 'asal', label: 'Asal Masuk' },
  { key: 'caraKeluar', label: 'Cara Keluar' },
];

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

  const trendCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const borCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const jamCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const icdCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const chartsRef = useRef<Chart[]>([]);

  useEffect(() => {
    if (mode !== 'dashboard') return;
    chartsRef.current.forEach((c) => c.destroy());
    chartsRef.current = [];

    const isDark = document.documentElement.classList.contains('dark');
    const tickColor = isDark ? '#A7F3D0' : '#475569';
    const gridColor = isDark ? 'rgba(52,211,153,0.12)' : 'rgba(15,23,42,0.06)';

    // 1. Tren Pasien Masuk & Ventilator-Days
    if (trendCanvasRef.current) {
      chartsRef.current.push(
        new Chart(trendCanvasRef.current, {
          type: 'bar',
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
            plugins: { legend: { labels: { color: tickColor, boxWidth: 12, font: { size: 11 } } } },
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
            plugins: { legend: { display: false } },
            scales: {
              x: { ticks: { color: tickColor, font: { size: 11, weight: 'bold' } }, grid: { display: false } },
              y: {
                beginAtZero: true,
                max: 100,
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
            cutout: '62%',
            plugins: {
              legend: {
                position: 'right',
                labels: { color: tickColor, boxWidth: 10, font: { size: 11 } },
              },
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
          data: {
            labels: top.length ? top.map((x) => (x.label.length > 32 ? `${x.label.slice(0, 32)}…` : x.label)) : ['Belum Ada Data'],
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
            plugins: { legend: { display: false } },
            scales: {
              x: { beginAtZero: true, ticks: { color: tickColor, stepSize: 1, font: { size: 10 } }, grid: { color: gridColor } },
              y: { ticks: { color: tickColor, font: { size: 10 } }, grid: { display: false } },
            },
          },
        })
      );
    }

    return () => {
      chartsRef.current.forEach((c) => c.destroy());
      chartsRef.current = [];
    };
  }, [mode, analytics]);

  const currentYear = new Date().getFullYear();
  const yearOptions = [currentYear - 1, currentYear, currentYear + 1];

  const handleExportRekapCsv = () => {
    const matrix = analytics.annualBreakdown.series[rekapTab];
    const header = ['Kategori', ...analytics.annualBreakdown.months.map((m) => m.shortLabel), 'Total'];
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

  const handleExportRekapExcel = () => {
    const wb = XLSX.utils.book_new();
    const months = analytics.annualBreakdown.months.map((m) => m.shortLabel);
    (Object.keys(analytics.annualBreakdown.series) as RekapTabKey[]).forEach((key) => {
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
      XLSX.utils.book_append_sheet(wb, ws, key.toUpperCase());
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
    XLSX.writeFile(wb, `Rekap_Tahunan_IPI_${analytics.annualBreakdown.year}.xlsx`);
    onToast('Workbook Rekap 12 Bulan + Mutu Pelayanan (.xlsx) berhasil diunduh.', 'success');
  };

  const { summary } = analytics;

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
                  className={`px-3 py-1.5 text-xs font-bold rounded-lg transition-colors ${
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
                <option key={m.val} value={m.val}>{m.label}</option>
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
              <option key={y} value={y}>{y}</option>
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

          {/* 4 Charts Grid */}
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

          {/* 9 Indikator Mutu Unit (IMU PMKP) dengan Logika TDD */}
          <div className="p-5 rounded-2xl bg-white dark:bg-[#11221B] border border-[#D8E6DD] dark:border-[#1F352A] space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="font-bold text-base text-[#0F1E17] dark:text-white">
                  9 Indikator Mutu Unit (IMU PMKP RSUD) · Logika TDD Otomatis
                </h3>
                <p className="text-xs text-slate-500 dark:text-emerald-200/70">
                  Denominator = 0 otomatis dinilai <strong>TDD (Tidak Dapat Dinilai)</strong> sesuai pedoman PMKP
                </p>
              </div>
              <div className="flex items-center gap-2 text-[11px] font-bold">
                <span className="px-2.5 py-1 rounded-lg bg-emerald-100 text-emerald-800 dark:bg-emerald-900/50 dark:text-emerald-300">
                  Tercapai: {analytics.imuList.filter((i) => i.status === 'TERCAPAI').length}
                </span>
                <span className="px-2.5 py-1 rounded-lg bg-rose-100 text-rose-800 dark:bg-rose-900/50 dark:text-rose-300">
                  Evaluasi: {analytics.imuList.filter((i) => i.status === 'EVALUASI').length}
                </span>
                <span className="px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                  TDD: {analytics.imuList.filter((i) => i.status === 'TDD').length}
                </span>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5">
              {analytics.imuList.map((imu) => (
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

            {analytics.readmissionCases.length > 0 && (
              <div className="p-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/35 border border-amber-200 dark:border-amber-800/60">
                <div className="flex items-center gap-2 text-xs font-bold text-amber-900 dark:text-amber-200 mb-2">
                  <AlertTriangle className="w-4 h-4" /> Daftar Kasus Readmission Terdeteksi ({analytics.readmissionCases.length})
                </div>
                <div className="space-y-1 text-xs text-amber-900/90 dark:text-amber-200/90">
                  {analytics.readmissionCases.map((c) => (
                    <div key={c.idEpisode} className="flex flex-wrap items-center justify-between gap-2 py-1 border-b border-amber-200/60 dark:border-amber-800/40 last:border-0">
                      <span className="font-mono font-semibold">
                        [{c.unit}] {c.noRm} · {c.nama}
                      </span>
                      <span className="font-mono">
                        Masuk {formatDmy(c.tglMasuk)} · Selisih {c.jamSelisih ?? '-'} jam · {c.diagnosis}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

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
        /* REKAP 12 BULAN (JAN-DES) MODE */
        <div className="space-y-5">
          <div className="p-5 rounded-2xl bg-white dark:bg-[#11221B] border border-[#D8E6DD] dark:border-[#1F352A] space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap gap-1.5">
                {REKAP_TABS.map((t) => (
                  <button
                    key={t.key}
                    type="button"
                    onClick={() => setRekapTab(t.key)}
                    className={`px-3 py-1.5 text-xs font-bold rounded-xl transition-colors ${
                      rekapTab === t.key
                        ? 'bg-[#064E3B] text-white'
                        : 'bg-[#EEF5F0] dark:bg-[#162920] text-slate-600 dark:text-emerald-200/80 hover:text-[#064E3B]'
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleExportRekapCsv}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold rounded-xl border border-[#DCE5DF] dark:border-[#243B31] text-[#064E3B] dark:text-emerald-300 hover:bg-[#EEF5F0] dark:hover:bg-[#162920]"
                >
                  <Download className="w-3.5 h-3.5" /> CSV
                </button>
                <button
                  type="button"
                  onClick={handleExportRekapExcel}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold rounded-xl bg-[#064E3B] hover:bg-[#065F46] text-white"
                >
                  <FileSpreadsheet className="w-3.5 h-3.5" /> Excel (.xlsx)
                </button>
              </div>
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
                        <th className="text-left px-3 py-2.5 rounded-l-lg min-w-[160px]">Kategori ({REKAP_TABS.find((x) => x.key === rekapTab)?.label})</th>
                        {analytics.annualBreakdown.months.map((m) => (
                          <th key={m.shortLabel} className="text-right px-2 py-2.5 font-mono">{m.shortLabel}</th>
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
                              <td key={i} className={`px-2 py-2 text-right ${v > 0 ? 'text-[#0F1E17] dark:text-white font-semibold' : 'text-slate-400'}`}>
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
                          <td key={i} className="px-2 py-2.5 text-right text-[#064E3B] dark:text-emerald-300">{t}</td>
                        ))}
                        <td className="px-3 py-2.5 text-right text-[#064E3B] dark:text-emerald-300">{grandTotal}</td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              );
            })()}
          </div>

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
                    {analytics.annualBreakdown.months.map((m) => (
                      <th key={m.shortLabel} className="text-right px-2 py-2.5 font-mono">{m.shortLabel}</th>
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
                          {m[row.key].toFixed(1)}{row.suffix}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
