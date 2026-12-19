import { useEffect, useMemo, useRef } from 'react';
import Chart from 'chart.js/auto';
import * as XLSX from 'xlsx';
import { Download } from 'lucide-react';
import type { RmClaimInap, RmClaimJalan, RmClaimPending } from '../shared/types';
import { formatPeriodYmLabel, formatRmMoney, splitIcdCodes } from '../shared/rmCasemix';

interface RmAnalyticsPanelProps {
  inap: RmClaimInap[];
  jalan: RmClaimJalan[];
  pending: RmClaimPending[];
  darkMode: boolean;
}

export function RmAnalyticsPanel({ inap, jalan, pending, darkMode }: RmAnalyticsPanelProps) {
  const trendCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const dpjpCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const activeJalan = useMemo(() => jalan.filter((j) => !j.masukRanapExcluded), [jalan]);

  const monthlyStats = useMemo(() => {
    const map = new Map<string, { ym: string; coded: number; uncoded: number; tarif: number }>();
    const add = (ym: string, isCoded: boolean, tarif: number) => {
      if (!ym) return;
      const curr = map.get(ym) || { ym, coded: 0, uncoded: 0, tarif: 0 };
      if (isCoded) curr.coded++;
      else curr.uncoded++;
      curr.tarif += Number(tarif || 0);
      map.set(ym, curr);
    };
    inap.forEach((r) => add(r.periodYm, r.statusKoding === 'Sudah', r.tarifInacbg));
    activeJalan.forEach((r) => add(r.periodYm, r.statusKoding === 'Sudah', r.tarifInacbg));
    return Array.from(map.values()).sort((a, b) => a.ym.localeCompare(b.ym));
  }, [inap, activeJalan]);

  const topDpjp = useMemo(() => {
    const map = new Map<string, { nama: string; total: number; coded: number; tarif: number }>();
    const add = (nama: string, isCoded: boolean, tarif: number) => {
      const key = nama || 'Belum Diisi';
      const curr = map.get(key) || { nama: key, total: 0, coded: 0, tarif: 0 };
      curr.total++;
      if (isCoded) curr.coded++;
      curr.tarif += Number(tarif || 0);
      map.set(key, curr);
    };
    inap.forEach((r) => add(r.namaDpjp, r.statusKoding === 'Sudah', r.tarifInacbg));
    activeJalan.forEach((r) => add(r.dpjp, r.statusKoding === 'Sudah', r.tarifInacbg));
    return Array.from(map.values()).sort((a, b) => b.total - a.total).slice(0, 10);
  }, [inap, activeJalan]);

  const topIcd10 = useMemo(() => {
    const map = new Map<string, number>();
    const add = (raw: string) => {
      const codes = splitIcdCodes(raw);
      if (codes.length === 0) return;
      const primary = codes[0];
      map.set(primary, (map.get(primary) || 0) + 1);
    };
    inap.forEach((r) => add(r.icd10));
    activeJalan.forEach((r) => add(r.icd10));
    return Array.from(map.entries())
      .map(([kode, jumlah]) => ({ kode, jumlah }))
      .sort((a, b) => b.jumlah - a.jumlah)
      .slice(0, 10);
  }, [inap, activeJalan]);

  const rujukanList = useMemo(() => {
    const map = new Map<string, number>();
    inap.forEach((r) => {
      if (r.rujukEksternal === 'Ya' && r.rsRujukan) {
        map.set(r.rsRujukan, (map.get(r.rsRujukan) || 0) + 1);
      }
    });
    activeJalan.forEach((r) => {
      if (r.rujukEksternal === 'Ya' && r.rsRujukan) {
        map.set(r.rsRujukan, (map.get(r.rsRujukan) || 0) + 1);
      }
    });
    return Array.from(map.entries())
      .map(([rs, jumlah]) => ({ rs, jumlah }))
      .sort((a, b) => b.jumlah - a.jumlah);
  }, [inap, activeJalan]);

  useEffect(() => {
    const el = trendCanvasRef.current;
    if (!el) return;
    const tickColor = darkMode ? '#9BB2A5' : '#55695E';
    const gridColor = darkMode ? 'rgba(255,255,255,0.06)' : 'rgba(15,30,23,0.06)';
    const chart = new Chart(el, {
      type: 'bar',
      data: {
        labels: monthlyStats.map((m) => formatPeriodYmLabel(m.ym)),
        datasets: [
          {
            label: 'Sudah Dicoding',
            data: monthlyStats.map((m) => m.coded),
            backgroundColor: darkMode ? '#34D399' : '#15803D',
            borderRadius: 8,
          },
          {
            label: 'Belum Dicoding',
            data: monthlyStats.map((m) => m.uncoded),
            backgroundColor: darkMode ? '#FBBF24' : '#D97706',
            borderRadius: 8,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { labels: { color: tickColor, font: { family: 'Plus Jakarta Sans', size: 11 } } },
        },
        scales: {
          x: { stacked: true, ticks: { color: tickColor }, grid: { display: false } },
          y: { stacked: true, beginAtZero: true, ticks: { color: tickColor, precision: 0 }, grid: { color: gridColor } },
        },
      },
    });
    return () => chart.destroy();
  }, [monthlyStats, darkMode]);

  useEffect(() => {
    const el = dpjpCanvasRef.current;
    if (!el) return;
    const tickColor = darkMode ? '#9BB2A5' : '#55695E';
    const gridColor = darkMode ? 'rgba(255,255,255,0.06)' : 'rgba(15,30,23,0.06)';
    const chart = new Chart(el, {
      type: 'bar',
      data: {
        labels: topDpjp.map((d) => d.nama.replace(/^dr\.?\s*/i, '').slice(0, 22)),
        datasets: [
          {
            label: 'Total Pasien',
            data: topDpjp.map((d) => d.total),
            backgroundColor: darkMode ? '#10B981' : '#064E3B',
            borderRadius: 8,
          },
        ],
      },
      options: {
        indexAxis: 'y',
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { display: false } },
        scales: {
          x: { beginAtZero: true, ticks: { color: tickColor, precision: 0 }, grid: { color: gridColor } },
          y: { ticks: { color: tickColor, font: { size: 11 } }, grid: { display: false } },
        },
      },
    });
    return () => chart.destroy();
  }, [topDpjp, darkMode]);

  const handleExportExcel = () => {
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(
      wb,
      XLSX.utils.json_to_sheet(
        inap.map((r) => ({
          No_SEP: r.noSep,
          No_RM: r.noRm,
          Nama_Pasien: r.namaPasien,
          Ruangan: r.namaRuangan,
          Kamar: r.nomorKamar,
          Kelas: r.kelasRawat,
          Tgl_Masuk: r.tanggalRegistrasi,
          Tgl_Pulang: r.tanggalPulang,
          Tgl_Acuan: r.tanggalAcuanKlaim,
          DPJP: r.namaDpjp,
          ICD_10: r.icd10,
          ICD_9_CM: r.icd9,
          Tarif_INACBG: r.tarifInacbg,
          Status_Koding: r.statusKoding,
          Status_Akhir: r.statusAkhir,
          Pending: r.statusPending,
          RS_Rujukan: r.rsRujukan,
        }))
      ),
      'Rawat_Inap'
    );
    XLSX.utils.book_append_sheet(
      wb,
      XLSX.utils.json_to_sheet(
        jalan.map((r) => ({
          No_SEP: r.noSep,
          Parent_SEP: r.parentSep,
          No_RM: r.noRm,
          Nama_Pasien: r.namaPasien,
          Layanan: r.jenisLayanan,
          Tgl_Registrasi: r.tanggalRegistrasi,
          DPJP: r.dpjp,
          ICD_10: r.icd10,
          ICD_9_CM: r.icd9,
          Tarif_INACBG: r.tarifInacbg,
          Status_Koding: r.statusKoding,
          Status_Akhir: r.statusAkhir,
          Masuk_Ranap: r.masukRanapExcluded ? 'Ya (Dikecualikan)' : 'Tidak',
          Tindak_Lanjut: r.tindakLanjut,
          RS_Rujukan: r.rsRujukan,
        }))
      ),
      'Rawat_Jalan_IGD'
    );
    XLSX.utils.book_append_sheet(
      wb,
      XLSX.utils.json_to_sheet(
        pending.map((p) => ({
          Tahap: p.tahap,
          Layanan: p.jenisLayanan,
          No_SEP: p.noSep,
          Nama_Pasien: p.namaPasien,
          Periode: p.periodYm,
          DPJP: p.namaDpjp,
          ICD_10_Asal: p.icd10Asal,
          ICD_10_Revisi: p.icd10,
          ICD_9_Revisi: p.icd9,
          Tarif_Asal: p.tarifAsal,
          Tarif_Revisi: p.tarifInacbg,
          Alasan_Pending: p.alasanPending,
          Status_Revisi: p.statusRevisi,
          Selesai: p.selesaiRevisi ? 'Ya' : 'Belum',
        }))
      ),
      'Pending_T1_T2'
    );
    const stamp = new Date().toISOString().slice(0, 10);
    XLSX.writeFile(wb, `RM_Koding_Klaim_RSUD_RDK_${stamp}.xlsx`);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 bg-white dark:bg-[#111D18] border border-[#DCE5DF] dark:border-[#243B31] rounded-3xl p-5">
        <div>
          <h3 className="text-base font-bold text-[#0F1E17] dark:text-white">Analitik Koding &amp; Rekap Klaim</h3>
          <p className="text-xs text-[#55695E] dark:text-[#9BB2A5] mt-0.5">
            Rasio pasien Sudah Dicoding vs Belum Dicoding, distribusi DPJP, diagnosis utama ICD-10, dan rujukan eksternal (terpisah dari FKTP).
          </p>
        </div>
        <button
          type="button"
          onClick={handleExportExcel}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-2xl bg-[#E8F5EC] dark:bg-[#163125] hover:bg-[#D5ECDC] text-[#15803D] dark:text-[#34D399] text-xs font-bold cursor-pointer"
        >
          <Download className="w-4 h-4" />
          Export Rekap .xlsx
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bg-white dark:bg-[#111D18] border border-[#DCE5DF] dark:border-[#243B31] rounded-3xl p-5">
          <h4 className="text-sm font-bold text-[#0F1E17] dark:text-white mb-3">
            Tren Bulanan: Sudah vs Belum Dicoding
          </h4>
          <div className="h-64 relative">
            <canvas ref={trendCanvasRef} />
          </div>
        </div>
        <div className="bg-white dark:bg-[#111D18] border border-[#DCE5DF] dark:border-[#243B31] rounded-3xl p-5">
          <h4 className="text-sm font-bold text-[#0F1E17] dark:text-white mb-3">
            Top 10 DPJP berdasarkan Volume Pasien
          </h4>
          <div className="h-64 relative">
            <canvas ref={dpjpCanvasRef} />
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bg-white dark:bg-[#111D18] border border-[#DCE5DF] dark:border-[#243B31] rounded-3xl p-5">
          <h4 className="text-sm font-bold text-[#0F1E17] dark:text-white mb-3">Top Diagnosis Utama (ICD-10)</h4>
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-[#DCE5DF] dark:border-[#243B31] text-[11px] font-bold uppercase tracking-wider text-[#55695E] dark:text-[#9BB2A5]">
                <th className="py-2">Kode ICD-10</th>
                <th className="py-2 text-right">Jumlah Kasus</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EEF3F0] dark:divide-[#1D2F27]">
              {topIcd10.length === 0 ? (
                <tr>
                  <td colSpan={2} className="py-6 text-center text-[#55695E] dark:text-[#9BB2A5]">
                    Belum ada pasien yang memiliki kode ICD-10.
                  </td>
                </tr>
              ) : (
                topIcd10.map((item) => (
                  <tr key={item.kode}>
                    <td className="py-2 font-mono font-bold text-[#15803D] dark:text-[#34D399]">{item.kode}</td>
                    <td className="py-2 text-right font-mono tabular-nums text-[#0F1E17] dark:text-white">{item.jumlah}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <div className="bg-white dark:bg-[#111D18] border border-[#DCE5DF] dark:border-[#243B31] rounded-3xl p-5 space-y-4">
          <h4 className="text-sm font-bold text-[#0F1E17] dark:text-white">
            Rujukan Eksternal Rumah Sakit
          </h4>
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-[#DCE5DF] dark:border-[#243B31] text-[11px] font-bold uppercase tracking-wider text-[#55695E] dark:text-[#9BB2A5]">
                <th className="py-2">RS Tujuan</th>
                <th className="py-2 text-right">Jumlah Rujukan</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EEF3F0] dark:divide-[#1D2F27]">
              {rujukanList.length === 0 ? (
                <tr>
                  <td colSpan={2} className="py-6 text-center text-[#55695E] dark:text-[#9BB2A5]">
                    Tidak ada rujukan eksternal pada periode terpilih (Kembali ke FKTP tidak dihitung).
                  </td>
                </tr>
              ) : (
                rujukanList.map((item) => (
                  <tr key={item.rs}>
                    <td className="py-2 font-semibold text-[#0F1E17] dark:text-white">{item.rs}</td>
                    <td className="py-2 text-right font-mono tabular-nums text-[#0F1E17] dark:text-white">{item.jumlah}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>

          <div className="pt-3 border-t border-[#E6EEE9] dark:border-[#1E3129] text-xs space-y-1">
            <p className="font-bold text-[#0F1E17] dark:text-white">Ringkasan Nilai INA-CBG per Bulan</p>
            {monthlyStats.map((m) => (
              <div key={m.ym} className="flex items-center justify-between text-[#55695E] dark:text-[#9BB2A5]">
                <span>{formatPeriodYmLabel(m.ym)}</span>
                <span className="font-mono tabular-nums font-semibold text-[#0F1E17] dark:text-white">
                  {formatRmMoney(m.tarif)}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
