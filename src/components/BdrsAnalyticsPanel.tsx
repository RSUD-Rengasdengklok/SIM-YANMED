import { useEffect, useMemo, useRef, useState } from 'react';
import Chart from 'chart.js/auto';

import { Download } from 'lucide-react';
import type { BdrsComponentItem, BdrsRequest, BdrsSettings } from '../shared/types';
import { computeBdrsAnalytics, formatRupiah } from '../shared/bdrs';
import { formatDmy } from '../shared/dateUtils';

interface BdrsAnalyticsPanelProps {
  requests: BdrsRequest[];
  components: BdrsComponentItem[];
  settings: BdrsSettings;
  isDark: boolean;
  onToast: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

export function BdrsAnalyticsPanel({
  requests,
  components,
  settings,
  isDark,
  onToast,
}: BdrsAnalyticsPanelProps) {
  const currentYear = new Date().getFullYear();
  const [yearFilter, setYearFilter] = useState<number | 'ALL'>(currentYear);
  const [statusFilter, setStatusFilter] = useState<'AKTIF' | 'TERPENUHI' | 'ALL'>('AKTIF');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');

  const golCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const kompCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const finCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const availableYears = useMemo(() => {
    const years = new Set<number>([currentYear]);
    for (const r of requests) {
      const y = Number(String(r.tglPermintaan || '').slice(0, 4));
      if (y >= 2020) years.add(y);
    }
    return Array.from(years).sort((a, b) => b - a);
  }, [requests, currentYear]);

  const analytics = useMemo(
    () =>
      computeBdrsAnalytics(requests, components, settings, {
        year: yearFilter,
        startDate: startDate || undefined,
        endDate: endDate || undefined,
        statusFilter,
      }),
    [requests, components, settings, yearFilter, startDate, endDate, statusFilter]
  );

  useEffect(() => {
    const textColor = isDark ? '#B9CEC3' : '#3A4F44';
    const gridColor = isDark ? 'rgba(255,255,255,0.08)' : 'rgba(6,78,59,0.08)';
    const charts: Chart[] = [];

    if (golCanvasRef.current) {
      charts.push(
        new Chart(golCanvasRef.current, {
          type: 'bar',
          data: {
            labels: ['Gol A', 'Gol B', 'Gol AB', 'Gol O'],
            datasets: [
              {
                label: 'Kantong',
                data: [
                  analytics.byBloodGroup.A,
                  analytics.byBloodGroup.B,
                  analytics.byBloodGroup.AB,
                  analytics.byBloodGroup.O,
                ],
                backgroundColor: ['#064E3B', '#15803D', '#34A853', '#6EE7B7'],
                borderRadius: 6,
              },
            ],
          },
          options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: { legend: { display: false } },
            scales: {
              x: { ticks: { color: textColor }, grid: { display: false } },
              y: { beginAtZero: true, ticks: { color: textColor, precision: 0 }, grid: { color: gridColor } },
            },
          },
        })
      );
    }

    if (kompCanvasRef.current) {
      charts.push(
        new Chart(kompCanvasRef.current, {
          type: 'doughnut',
          data: {
            labels: ['WB', 'PRC', 'TC', 'FFP'],
            datasets: [
              {
                data: [
                  analytics.byComponent.WB,
                  analytics.byComponent.PRC,
                  analytics.byComponent.TC,
                  analytics.byComponent.FFP,
                ],
                backgroundColor: ['#064E3B', '#15803D', '#D97706', '#2563EB'],
                borderWidth: 1,
                borderColor: isDark ? '#111D18' : '#FFFFFF',
              },
            ],
          },
          options: {
            responsive: true,
            maintainAspectRatio: false,
            cutout: '62%',
            plugins: {
              legend: {
                position: 'bottom',
                labels: { color: textColor, boxWidth: 10, font: { size: 11 } },
              },
            },
          },
        })
      );
    }

    if (finCanvasRef.current) {
      charts.push(
        new Chart(finCanvasRef.current, {
          type: 'bar',
          data: {
            labels: analytics.months.map((m) => m.shortLabel),
            datasets: [
              {
                label: 'Pengeluaran PMI',
                data: analytics.months.map((m) => m.pengeluaran),
                backgroundColor: '#D97706',
                borderRadius: 4,
              },
              {
                label: 'Pendapatan RS',
                data: analytics.months.map((m) => m.pendapatan),
                backgroundColor: '#15803D',
                borderRadius: 4,
              },
            ],
          },
          options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
              legend: {
                position: 'top',
                labels: { color: textColor, boxWidth: 10, font: { size: 11 } },
              },
            },
            scales: {
              x: { ticks: { color: textColor }, grid: { display: false } },
              y: {
                beginAtZero: true,
                ticks: {
                  color: textColor,
                  callback: (v) => `Rp ${Math.round(Number(v) / 1000).toLocaleString('id-ID')}k`,
                },
                grid: { color: gridColor },
              },
            },
          },
        })
      );
    }

    return () => {
      charts.forEach((c) => c.destroy());
    };
  }, [analytics, isDark]);

  const handleExportExcel = async () => {
    const XLSX = await import('xlsx');
    const wb = XLSX.utils.book_new();
    const monthlySheet = XLSX.utils.json_to_sheet(
      analytics.months.map((m) => ({
        Bulan: m.label,
        'Pasien Unik': m.pasienUnik,
        'Laki-laki Unik': m.lakiUnik,
        'Perempuan Unik': m.perempuanUnik,
        Kunjungan: m.jumlahKunjungan,
        'Total Kantong': m.jumlahKantong,
        'Gol A': m.golA,
        'Gol B': m.golB,
        'Gol AB': m.golAB,
        'Gol O': m.golO,
        WB: m.wb,
        PRC: m.prc,
        TC: m.tc,
        FFP: m.ffp,
        'Pengeluaran PMI (Rp)': m.pengeluaran,
        'Pendapatan RS (Rp)': m.pendapatan,
        'Selisih / Gap (Rp)': m.selisihGap,
      }))
    );
    XLSX.utils.book_append_sheet(wb, monthlySheet, 'Rekap Bulanan');

    const registerSheet = XLSX.utils.json_to_sheet(
      analytics.registerRows.map((r) => ({
        'ID Permintaan': r.idPermintaan,
        Tanggal: formatDmy(r.tanggal),
        'No. RM': r.noRm,
        'Nama Pasien': r.namaPasien,
        'Jenis Kelamin': r.jenisKelamin,
        'Gol Darah': `${r.golDarah} ${r.rhesus}`,
        Komponen: r.komponen,
        'Jml Kantong': r.jumlahKantong,
        Ruangan: r.ruangan,
        DPJP: r.dokterPengirim,
        Status: r.status,
        'No. Kantong': r.kantongDiberikan,
        'Harga PMI Satuan (Rp)': r.hargaSatuanPmi,
        'Tarif RS Satuan (Rp)': r.tarifSatuanRs,
        'Total Pengeluaran (Rp)': r.biayaPengeluaran,
        'Total Pendapatan (Rp)': r.biayaPendapatan,
        'Selisih (Rp)': r.selisihGap,
      }))
    );
    XLSX.utils.book_append_sheet(wb, registerSheet, 'Register Biaya BDRS');

    const stamp = startDate && endDate ? `${startDate}_${endDate}` : String(yearFilter);
    XLSX.writeFile(wb, `Rekap_Keuangan_BDRS_${stamp}.xlsx`);
    onToast('Laporan Excel BDRS berhasil diunduh.');
  };

  return (
    <div className="space-y-5">
      {/* Filter Toolbar */}
      <div className="flex flex-wrap items-end justify-between gap-3 bg-white dark:bg-[#111D18] border border-[#DCE5DF] dark:border-[#243B31] rounded-xl p-4">
        <div className="flex flex-wrap items-end gap-3">
          <div>
            <label className="block text-xs text-[#556B60] dark:text-[#98B2A5] mb-1">Tahun</label>
            <select
              value={String(yearFilter)}
              onChange={(e) => {
                setYearFilter(e.target.value === 'ALL' ? 'ALL' : Number(e.target.value));
                setStartDate('');
                setEndDate('');
              }}
              className="px-3 py-1.5 text-xs font-medium bg-[#F6F9F7] dark:bg-[#16261F] border border-[#DCE5DF] dark:border-[#243B31] rounded-lg"
            >
              {availableYears.map((y) => (
                <option key={y} value={y}>{y}</option>
              ))}
              <option value="ALL">Semua Tahun</option>
            </select>
          </div>
          <div>
            <label className="block text-xs text-[#556B60] dark:text-[#98B2A5] mb-1">Dari Tanggal</label>
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="px-3 py-1.5 text-xs font-mono bg-[#F6F9F7] dark:bg-[#16261F] border border-[#DCE5DF] dark:border-[#243B31] rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs text-[#556B60] dark:text-[#98B2A5] mb-1">Sampai Tanggal</label>
            <input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="px-3 py-1.5 text-xs font-mono bg-[#F6F9F7] dark:bg-[#16261F] border border-[#DCE5DF] dark:border-[#243B31] rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs text-[#556B60] dark:text-[#98B2A5] mb-1">Status Data</label>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as 'AKTIF' | 'TERPENUHI' | 'ALL')}
              className="px-3 py-1.5 text-xs font-medium bg-[#F6F9F7] dark:bg-[#16261F] border border-[#DCE5DF] dark:border-[#243B31] rounded-lg"
            >
              <option value="AKTIF">Aktif (tanpa Dibatalkan)</option>
              <option value="TERPENUHI">Hanya Terpenuhi</option>
              <option value="ALL">Semua Status</option>
            </select>
          </div>
        </div>
        <button
          type="button"
          onClick={handleExportExcel}
          className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-[#064E3B] hover:bg-[#15803D] rounded-lg transition-colors whitespace-nowrap shrink-0"
        >
          <Download className="w-3.5 h-3.5" />
          Export Excel (.xlsx)
        </button>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-6 gap-3">
        {[
          { label: 'Pasien Unik', value: analytics.totals.pasienUnik.toLocaleString('id-ID'), sub: `${analytics.totals.lakiUnik} L · ${analytics.totals.perempuanUnik} P` },
          { label: 'Kunjungan', value: analytics.totals.jumlahKunjungan.toLocaleString('id-ID'), sub: 'Permintaan tercatat' },
          { label: 'Total Kantong', value: analytics.totals.jumlahKantong.toLocaleString('id-ID'), sub: `PRC ${analytics.byComponent.PRC} · WB ${analytics.byComponent.WB}` },
          { label: 'Pengeluaran PMI', value: formatRupiah(analytics.totals.pengeluaran), sub: 'Biaya kantong UTD' },
          { label: 'Pendapatan RS', value: formatRupiah(analytics.totals.pendapatan), sub: 'Tarif layanan BDRS' },
          {
            label: 'Selisih / Gap',
            value: formatRupiah(analytics.totals.selisihGap),
            sub: analytics.totals.selisihGap < 0 ? 'Defisit / subsidi RS' : 'Surplus / impas',
            accent: analytics.totals.selisihGap < 0 ? 'text-rose-700 dark:text-rose-300' : 'text-emerald-700 dark:text-emerald-300',
          },
        ].map((kpi) => (
          <div
            key={kpi.label}
            className="bg-white dark:bg-[#111D18] border border-[#DCE5DF] dark:border-[#243B31] rounded-xl p-3.5"
          >
            <div className="text-xs text-[#556B60] dark:text-[#98B2A5]">{kpi.label}</div>
            <div className={`text-base font-semibold font-mono tabular-nums mt-1 truncate ${kpi.accent || 'text-[#0F1E17] dark:text-white'}`}>
              {kpi.value}
            </div>
            <div className="text-[11px] text-[#6B8276] dark:text-[#829D90] mt-0.5 tabular-nums">{kpi.sub}</div>
          </div>
        ))}
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-4 bg-white dark:bg-[#111D18] border border-[#DCE5DF] dark:border-[#243B31] rounded-xl p-4">
          <h3 className="text-sm font-semibold text-[#0F1E17] dark:text-white mb-3">Distribusi Golongan Darah</h3>
          <div className="h-56">
            <canvas ref={golCanvasRef} />
          </div>
        </div>
        <div className="lg:col-span-3 bg-white dark:bg-[#111D18] border border-[#DCE5DF] dark:border-[#243B31] rounded-xl p-4">
          <h3 className="text-sm font-semibold text-[#0F1E17] dark:text-white mb-3">Komposisi Komponen</h3>
          <div className="h-56">
            <canvas ref={kompCanvasRef} />
          </div>
        </div>
        <div className="lg:col-span-5 bg-white dark:bg-[#111D18] border border-[#DCE5DF] dark:border-[#243B31] rounded-xl p-4">
          <h3 className="text-sm font-semibold text-[#0F1E17] dark:text-white mb-3">Pengeluaran PMI vs Pendapatan RS</h3>
          <div className="h-56">
            <canvas ref={finCanvasRef} />
          </div>
        </div>
      </div>

      {/* Register Harian Biaya */}
      <div className="bg-white dark:bg-[#111D18] border border-[#DCE5DF] dark:border-[#243B31] rounded-xl overflow-hidden">
        <div className="px-4 py-3 border-b border-[#E2E9E5] dark:border-[#22362D] flex items-center justify-between">
          <h3 className="text-sm font-semibold text-[#0F1E17] dark:text-white">
            Register Harian Biaya BDRS
          </h3>
          <span className="text-xs font-mono tabular-nums text-[#556B60] dark:text-[#98B2A5]">
            {analytics.registerRows.length} baris
          </span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="bg-[#F6F9F7] dark:bg-[#16261F] text-[#3A4F44] dark:text-[#B9CEC3] border-b border-[#DCE5DF] dark:border-[#243B31]">
                <th className="text-left px-3 py-2.5 font-semibold whitespace-nowrap">Tanggal</th>
                <th className="text-left px-3 py-2.5 font-semibold whitespace-nowrap">Pasien / No. RM</th>
                <th className="text-left px-3 py-2.5 font-semibold whitespace-nowrap">Gol & Komponen</th>
                <th className="text-right px-3 py-2.5 font-semibold whitespace-nowrap">Kolf</th>
                <th className="text-left px-3 py-2.5 font-semibold whitespace-nowrap">Status</th>
                <th className="text-right px-3 py-2.5 font-semibold whitespace-nowrap">Pengeluaran PMI</th>
                <th className="text-right px-3 py-2.5 font-semibold whitespace-nowrap">Pendapatan RS</th>
                <th className="text-right px-3 py-2.5 font-semibold whitespace-nowrap">Selisih</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E9F0EC] dark:divide-[#1D2F27]">
              {analytics.registerRows.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-4 py-8 text-center text-[#556B60] dark:text-[#98B2A5]">
                    Tidak ada transaksi permintaan darah pada filter yang dipilih.
                  </td>
                </tr>
              ) : (
                analytics.registerRows.map((row) => (
                  <tr key={row.idPermintaan} className="hover:bg-[#F6F9F7] dark:hover:bg-[#16261F]/70">
                    <td className="px-3 py-2.5 font-mono tabular-nums whitespace-nowrap">{formatDmy(row.tanggal)}</td>
                    <td className="px-3 py-2.5">
                      <div className="font-medium text-[#0F1E17] dark:text-white">{row.namaPasien}</div>
                      <div className="text-[11px] font-mono text-[#556B60] dark:text-[#98B2A5]">{row.noRm || '-'} · Kunj. #{row.visitSeq}</div>
                    </td>
                    <td className="px-3 py-2.5 whitespace-nowrap">
                      {row.golDarah} {row.rhesus === 'Positif (+)' ? 'Rh+' : 'Rh-'} · {row.komponen}
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono tabular-nums">{row.jumlahKantong}</td>
                    <td className="px-3 py-2.5 whitespace-nowrap">{row.status}</td>
                    <td className="px-3 py-2.5 text-right font-mono tabular-nums whitespace-nowrap">{formatRupiah(row.biayaPengeluaran)}</td>
                    <td className="px-3 py-2.5 text-right font-mono tabular-nums whitespace-nowrap">{formatRupiah(row.biayaPendapatan)}</td>
                    <td className={`px-3 py-2.5 text-right font-mono tabular-nums whitespace-nowrap ${row.selisihGap < 0 ? 'text-rose-700 dark:text-rose-300' : 'text-emerald-700 dark:text-emerald-300'}`}>
                      {formatRupiah(row.selisihGap)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
