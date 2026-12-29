import { useEffect, useMemo, useRef, useState } from 'react';
import Chart from 'chart.js/auto';

import {
  Activity,
  Ambulance,
  ArrowRight,
  Clock3,
  Download,
  Stethoscope,
  UserRoundCheck,
} from 'lucide-react';
import type { RmClaimInap, RmClaimJalan, RmClaimPending } from '../shared/types';
import { formatRmMoney, splitIcdCodes } from '../shared/rmCasemix';

interface RmAnalyticsPanelProps {
  inap: RmClaimInap[];
  jalan: RmClaimJalan[];
  pending: RmClaimPending[];
  darkMode: boolean;
  onFilterByDpjp?: (dpjp: string) => void;
  onFilterByRsRujukan?: (rs: string) => void;
  onFilterAllRujukan?: () => void;
  onFilterByAlasanPending?: (alasan: string) => void;
  onOpenPendingTable?: () => void;
}

type PendingStageFilter = 'ALL' | 'Tahap_1' | 'Tahap_2';

export function RmAnalyticsPanel({
  inap,
  jalan,
  pending,
  darkMode,
  onFilterByDpjp,
  onFilterByRsRujukan,
  onFilterAllRujukan,
  onFilterByAlasanPending,
  onOpenPendingTable,
}: RmAnalyticsPanelProps) {
  const icd10CanvasRef = useRef<HTMLCanvasElement | null>(null);
  const icd9CanvasRef = useRef<HTMLCanvasElement | null>(null);
  const [pendingStageFilter, setPendingStageFilter] = useState<PendingStageFilter>('ALL');

  const activeJalan = useMemo(() => jalan.filter((j) => !j.masukRanapExcluded), [jalan]);

  // Top 10 Diagnosa Utama (ICD-10) — kode pertama per baris SEP
  const topIcd10 = useMemo(() => {
    const map = new Map<string, number>();
    const add = (raw: string) => {
      const codes = splitIcdCodes(raw);
      if (codes.length === 0) return;
      map.set(codes[0], (map.get(codes[0]) || 0) + 1);
    };
    inap.forEach((r) => add(r.icd10));
    activeJalan.forEach((r) => add(r.icd10));
    return Array.from(map.entries())
      .map(([kode, jumlah]) => ({ kode, jumlah }))
      .sort((a, b) => b.jumlah - a.jumlah)
      .slice(0, 10);
  }, [inap, activeJalan]);

  // Top 10 Tindakan Utama (ICD-9-CM) — kode pertama per baris SEP
  const topIcd9 = useMemo(() => {
    const map = new Map<string, number>();
    const add = (raw: string) => {
      const codes = splitIcdCodes(raw);
      if (codes.length === 0) return;
      map.set(codes[0], (map.get(codes[0]) || 0) + 1);
    };
    inap.forEach((r) => add(r.icd9));
    activeJalan.forEach((r) => add(r.icd9));
    return Array.from(map.entries())
      .map(([kode, jumlah]) => ({ kode, jumlah }))
      .sort((a, b) => b.jumlah - a.jumlah)
      .slice(0, 10);
  }, [inap, activeJalan]);

  // Rekap Klaim & Konsul per Dokter DPJP
  const dpjpSummary = useMemo(() => {
    const map = new Map<string, { nama: string; sep: number; konsul: number; totalKlaim: number }>();
    const add = (nama: string, isKonsul: boolean, tarif: number) => {
      const key = nama || 'Belum Ada DPJP';
      const cur = map.get(key) || { nama: key, sep: 0, konsul: 0, totalKlaim: 0 };
      if (isKonsul) cur.konsul += 1;
      else cur.sep += 1;
      cur.totalKlaim += Number(tarif || 0);
      map.set(key, cur);
    };
    inap.forEach((r) => add(r.namaDpjp, Boolean(r.isKonsulInternal), r.tarifInacbg));
    activeJalan.forEach((r) => add(r.dpjp, Boolean(r.isKonsulInternal), r.tarifInacbg));
    return Array.from(map.values()).sort((a, b) => b.totalKlaim - a.totalKlaim || b.sep + b.konsul - (a.sep + a.konsul));
  }, [inap, activeJalan]);

  // Rekap Tujuan RS Rujukan Eksternal (terpisah dari Kembali ke FKTP)
  const rujukanSummary = useMemo(() => {
    const map = new Map<string, { rs: string; ranap: number; rajal: number; total: number }>();
    let totalRanap = 0;
    let totalRajal = 0;

    inap.forEach((r) => {
      if (r.rujukEksternal === 'Ya' && r.rsRujukan) {
        totalRanap += 1;
        const cur = map.get(r.rsRujukan) || { rs: r.rsRujukan, ranap: 0, rajal: 0, total: 0 };
        cur.ranap += 1;
        cur.total += 1;
        map.set(r.rsRujukan, cur);
      }
    });
    activeJalan.forEach((r) => {
      if (r.rujukEksternal === 'Ya' && r.rsRujukan) {
        totalRajal += 1;
        const cur = map.get(r.rsRujukan) || { rs: r.rsRujukan, ranap: 0, rajal: 0, total: 0 };
        cur.rajal += 1;
        cur.total += 1;
        map.set(r.rsRujukan, cur);
      }
    });

    return {
      total: totalRanap + totalRajal,
      totalRanap,
      totalRajal,
      rows: Array.from(map.values()).sort((a, b) => b.total - a.total),
    };
  }, [inap, activeJalan]);

  // Rekap Alasan Pending Terbanyak (Tahap 1 & Tahap 2)
  const pendingReasonSummary = useMemo(() => {
    const scoped =
      pendingStageFilter === 'ALL' ? pending : pending.filter((p) => p.tahap === pendingStageFilter);
    const map = new Map<string, { alasan: string; t1: number; t2: number; total: number; nilai: number }>();
    let countT1 = 0;
    let countT2 = 0;

    scoped.forEach((p) => {
      const reason = (p.alasanPending || 'Belum diisi alasan pending').trim();
      const cur = map.get(reason) || { alasan: reason, t1: 0, t2: 0, total: 0, nilai: 0 };
      if (p.tahap === 'Tahap_2') {
        cur.t2 += 1;
        countT2 += 1;
      } else {
        cur.t1 += 1;
        countT1 += 1;
      }
      cur.total += 1;
      cur.nilai += Number(p.tarifInacbg || p.tarifAsal || 0);
      map.set(reason, cur);
    });

    return {
      total: scoped.length,
      countT1,
      countT2,
      rows: Array.from(map.values()).sort((a, b) => b.total - a.total || b.nilai - a.nilai),
    };
  }, [pending, pendingStageFilter]);

  // Chart 1: Top 10 ICD-10
  useEffect(() => {
    const el = icd10CanvasRef.current;
    if (!el) return;
    const tickColor = darkMode ? '#9BB2A5' : '#55695E';
    const gridColor = darkMode ? 'rgba(255,255,255,0.06)' : 'rgba(15,30,23,0.06)';
    const chart = new Chart(el, {
      type: 'bar',
      data: {
        labels: topIcd10.map((d) => d.kode),
        datasets: [
          {
            label: 'Jumlah SEP',
            data: topIcd10.map((d) => d.jumlah),
            backgroundColor: darkMode ? '#34D399' : '#15803D',
            borderRadius: 6,
            barThickness: 16,
          },
        ],
      },
      options: {
        indexAxis: 'y',
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { display: false } },
        scales: {
          x: {
            beginAtZero: true,
            ticks: { color: tickColor, precision: 0, font: { family: 'JetBrains Mono', size: 10 } },
            grid: { color: gridColor },
          },
          y: {
            ticks: { color: tickColor, font: { family: 'JetBrains Mono', size: 11, weight: 'bold' } },
            grid: { display: false },
          },
        },
      },
    });
    return () => chart.destroy();
  }, [topIcd10, darkMode]);

  // Chart 2: Top 10 ICD-9-CM
  useEffect(() => {
    const el = icd9CanvasRef.current;
    if (!el) return;
    const tickColor = darkMode ? '#9BB2A5' : '#55695E';
    const gridColor = darkMode ? 'rgba(255,255,255,0.06)' : 'rgba(15,30,23,0.06)';
    const chart = new Chart(el, {
      type: 'bar',
      data: {
        labels: topIcd9.map((d) => d.kode),
        datasets: [
          {
            label: 'Jumlah Prosedur',
            data: topIcd9.map((d) => d.jumlah),
            backgroundColor: darkMode ? '#10B981' : '#064E3B',
            borderRadius: 6,
            barThickness: 16,
          },
        ],
      },
      options: {
        indexAxis: 'y',
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { display: false } },
        scales: {
          x: {
            beginAtZero: true,
            ticks: { color: tickColor, precision: 0, font: { family: 'JetBrains Mono', size: 10 } },
            grid: { color: gridColor },
          },
          y: {
            ticks: { color: tickColor, font: { family: 'JetBrains Mono', size: 11, weight: 'bold' } },
            grid: { display: false },
          },
        },
      },
    });
    return () => chart.destroy();
  }, [topIcd9, darkMode]);

  const handleExportPendingAnalytics = async () => {
    const XLSX = await import('xlsx');
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(
      wb,
      XLSX.utils.json_to_sheet(
        pendingReasonSummary.rows.map((r, i) => ({
          No: i + 1,
          Alasan_Pending: r.alasan,
          Tahap_1: r.t1,
          Tahap_2: r.t2,
          Total_Kasus: r.total,
          Total_Nilai_Klaim: r.nilai,
        }))
      ),
      'Rekap_Alasan_Pending'
    );
    XLSX.utils.book_append_sheet(
      wb,
      XLSX.utils.json_to_sheet(
        pending
          .filter((p) => p.tahap === 'Tahap_1')
          .map((p) => ({
            No_SEP: p.noSep,
            Nama_Pasien: p.namaPasien,
            No_RM: p.noRm,
            Layanan: p.jenisLayanan,
            Periode: p.periodYm,
            DPJP: p.namaDpjp,
            ICD10_Asal: p.icd10Asal,
            ICD10_Revisi: p.icd10,
            Tarif_Asal: p.tarifAsal,
            Tarif_Revisi: p.tarifInacbg,
            Alasan_Pending: p.alasanPending,
            Status_Revisi: p.selesaiRevisi ? 'Selesai Revisi' : 'Menunggu Revisi',
          }))
      ),
      'Pending_Tahap_1'
    );
    XLSX.utils.book_append_sheet(
      wb,
      XLSX.utils.json_to_sheet(
        pending
          .filter((p) => p.tahap === 'Tahap_2')
          .map((p) => ({
            No_SEP: p.noSep,
            Nama_Pasien: p.namaPasien,
            No_RM: p.noRm,
            Layanan: p.jenisLayanan,
            Periode: p.periodYm,
            DPJP: p.namaDpjp,
            ICD10_Asal: p.icd10Asal,
            ICD10_Revisi: p.icd10,
            Tarif_Asal: p.tarifAsal,
            Tarif_Revisi: p.tarifInacbg,
            Alasan_Pending: p.alasanPending,
            Status_Revisi: p.selesaiRevisi ? 'Selesai Revisi' : 'Menunggu Revisi',
          }))
      ),
      'Pending_Tahap_2'
    );
    XLSX.utils.book_append_sheet(
      wb,
      XLSX.utils.json_to_sheet(
        dpjpSummary.map((d) => ({
          Dokter_DPJP: d.nama,
          Jumlah_SEP_Utama: d.sep,
          Jumlah_Konsul_2DPJP: d.konsul,
          Total_Klaim_INACBG: d.totalKlaim,
        }))
      ),
      'Rekap_DPJP'
    );
    const stamp = new Date().toISOString().slice(0, 10);
    XLSX.writeFile(wb, `RM_Analitik_Pending_RSUD_RDK_${stamp}.xlsx`);
  };

  return (
    <div className="space-y-4">
      {/* BARIS 1: 3 KARTU ANALISA KLINIS & DPJP */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Panel 1: Top 10 Diagnosa Utama (ICD-10) */}
        <div className="bg-white dark:bg-[#111D18] border border-[#DCE5DF] dark:border-[#243B31] rounded-3xl p-5 flex flex-col">
          <div className="flex items-start justify-between gap-2 mb-3">
            <div>
              <p className="text-[11px] font-medium text-[#55695E] dark:text-[#9BB2A5]">
                Analisa Morbiditas · Kode Pertama (1x/SEP)
              </p>
              <h4 className="text-sm font-bold text-[#0F1E17] dark:text-white mt-0.5">
                Top 10 Diagnosa Utama (ICD-10)
              </h4>
            </div>
            <span className="w-8 h-8 rounded-xl bg-[#EAF5EE] dark:bg-[#163125] text-[#15803D] dark:text-[#34D399] flex items-center justify-center shrink-0">
              <Activity className="w-4 h-4" />
            </span>
          </div>
          {topIcd10.length === 0 ? (
            <div className="flex-1 min-h-[235px] flex items-center justify-center text-xs text-[#55695E] dark:text-[#9BB2A5] text-center px-4">
              Belum ada kode ICD-10 terisi pada periode dan filter yang dipilih.
            </div>
          ) : (
            <div className="h-[245px] relative">
              <canvas ref={icd10CanvasRef} />
            </div>
          )}
        </div>

        {/* Panel 2: Top 10 Tindakan Utama (ICD-9-CM) */}
        <div className="bg-white dark:bg-[#111D18] border border-[#DCE5DF] dark:border-[#243B31] rounded-3xl p-5 flex flex-col">
          <div className="flex items-start justify-between gap-2 mb-3">
            <div>
              <p className="text-[11px] font-medium text-[#55695E] dark:text-[#9BB2A5]">
                Analisa Prosedur · Kode Pertama (1x/SEP)
              </p>
              <h4 className="text-sm font-bold text-[#0F1E17] dark:text-white mt-0.5">
                Top 10 Tindakan Utama (ICD-9-CM)
              </h4>
            </div>
            <span className="w-8 h-8 rounded-xl bg-[#EAF5EE] dark:bg-[#163125] text-[#064E3B] dark:text-[#34D399] flex items-center justify-center shrink-0">
              <Stethoscope className="w-4 h-4" />
            </span>
          </div>
          {topIcd9.length === 0 ? (
            <div className="flex-1 min-h-[235px] flex items-center justify-center text-xs text-[#55695E] dark:text-[#9BB2A5] text-center px-4">
              Belum ada kode tindakan ICD-9-CM pada periode dan filter yang dipilih.
            </div>
          ) : (
            <div className="h-[245px] relative">
              <canvas ref={icd9CanvasRef} />
            </div>
          )}
        </div>

        {/* Panel 3: Rekap Klaim & Konsul Dokter DPJP */}
        <div className="bg-white dark:bg-[#111D18] border border-[#DCE5DF] dark:border-[#243B31] rounded-3xl p-5 flex flex-col">
          <div className="flex items-start justify-between gap-2 mb-3">
            <div>
              <p className="text-[11px] font-medium text-[#55695E] dark:text-[#9BB2A5]">
                Distribusi DPJP · Klik baris untuk filter
              </p>
              <h4 className="text-sm font-bold text-[#0F1E17] dark:text-white mt-0.5">
                Rekap Klaim &amp; Konsul Dokter
              </h4>
            </div>
            <span className="w-8 h-8 rounded-xl bg-[#EAF5EE] dark:bg-[#163125] text-[#15803D] dark:text-[#34D399] flex items-center justify-center shrink-0">
              <UserRoundCheck className="w-4 h-4" />
            </span>
          </div>
          <div className="overflow-y-auto max-h-[245px] -mx-1 px-1">
            <table className="w-full text-left border-collapse text-xs">
              <thead className="sticky top-0 bg-white dark:bg-[#111D18] z-10">
                <tr className="border-b border-[#DCE5DF] dark:border-[#243B31] text-[11px] font-semibold text-[#55695E] dark:text-[#9BB2A5]">
                  <th className="py-2 pr-2">Dokter DPJP</th>
                  <th className="py-2 px-1.5 text-center">SEP</th>
                  <th className="py-2 px-1.5 text-center">Konsul</th>
                  <th className="py-2 pl-2 text-right">Total Klaim</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EEF3F0] dark:divide-[#1D2F27]">
                {dpjpSummary.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="py-10 text-center text-[#55695E] dark:text-[#9BB2A5]">
                      Belum ada data DPJP pada filter ini.
                    </td>
                  </tr>
                ) : (
                  dpjpSummary.map((d) => (
                    <tr
                      key={d.nama}
                      onClick={() => onFilterByDpjp?.(d.nama === 'Belum Ada DPJP' ? '__UNASSIGNED_DPJP__' : d.nama)}
                      className="hover:bg-[#F3FAF5] dark:hover:bg-[#16271F] cursor-pointer transition-colors"
                    >
                      <td className="py-2 pr-2 font-medium text-[#0F1E17] dark:text-white truncate max-w-[140px]" title={d.nama}>
                        {d.nama}
                      </td>
                      <td className="py-2 px-1.5 text-center font-mono tabular-nums font-semibold text-[#0F1E17] dark:text-white">
                        {d.sep}
                      </td>
                      <td className="py-2 px-1.5 text-center font-mono tabular-nums text-[#15803D] dark:text-[#34D399] font-semibold">
                        {d.konsul}
                      </td>
                      <td className="py-2 pl-2 text-right font-mono tabular-nums font-semibold text-[#0F1E17] dark:text-white whitespace-nowrap">
                        {formatRmMoney(d.totalKlaim)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* BARIS 2: 2 KARTU OPERASIONAL LEBAR (RS RUJUKAN EKSTERNAL & ALASAN PENDING TERBANYAK) */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
        {/* Panel 4: Tujuan RS Rujukan Eksternal */}
        <div className="bg-white dark:bg-[#111D18] border border-[#DCE5DF] dark:border-[#243B31] rounded-3xl p-5 flex flex-col justify-between gap-3">
          <div className="space-y-3">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-[11px] font-medium text-[#55695E] dark:text-[#9BB2A5]">
                  Rekap Rujuk Eksternal · Terpisah dari Kembali ke FKTP
                </p>
                <h4 className="text-sm font-bold text-[#0F1E17] dark:text-white mt-0.5">
                  Tujuan RS Rujukan
                </h4>
              </div>
              <span className="w-8 h-8 rounded-xl bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 flex items-center justify-center shrink-0">
                <Ambulance className="w-4 h-4" />
              </span>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 rounded-2xl bg-[#F6F9F7] dark:bg-[#0D1713] border border-[#E6EEE9] dark:border-[#1E3129]">
              <div>
                <p className="text-[11px] font-medium text-[#55695E] dark:text-[#9BB2A5]">Total Pasien Dirujuk</p>
                <p className="text-lg font-bold font-mono tabular-nums text-rose-600 dark:text-rose-400">
                  {rujukanSummary.total} Pasien
                </p>
              </div>
              <div className="text-right">
                <p className="text-xs font-mono tabular-nums text-[#0F1E17] dark:text-white font-semibold">
                  Ranap: {rujukanSummary.totalRanap} · Rajal/IGD: {rujukanSummary.totalRajal}
                </p>
                {onFilterAllRujukan && (
                  <button
                    type="button"
                    onClick={onFilterAllRujukan}
                    className="inline-flex items-center gap-1 text-xs font-bold text-[#15803D] dark:text-[#34D399] hover:underline mt-0.5 cursor-pointer"
                  >
                    Lihat Semua Rujukan
                    <ArrowRight className="w-3 h-3" />
                  </button>
                )}
              </div>
            </div>

            <div className="overflow-y-auto max-h-[215px]">
              <table className="w-full text-left border-collapse text-xs">
                <thead className="sticky top-0 bg-white dark:bg-[#111D18] z-10">
                  <tr className="border-b border-[#DCE5DF] dark:border-[#243B31] text-[11px] font-semibold text-[#55695E] dark:text-[#9BB2A5]">
                    <th className="py-2 pr-2">RS Tujuan Rujukan</th>
                    <th className="py-2 px-2 text-center w-16">Ranap</th>
                    <th className="py-2 px-2 text-center w-16">Rajal</th>
                    <th className="py-2 pl-2 text-right w-16">Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EEF3F0] dark:divide-[#1D2F27]">
                  {rujukanSummary.rows.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="py-8 text-center text-[#55695E] dark:text-[#9BB2A5]">
                        Belum ada pasien rujuk eksternal pada periode ini.
                      </td>
                    </tr>
                  ) : (
                    rujukanSummary.rows.map((r) => (
                      <tr
                        key={r.rs}
                        onClick={() => onFilterByRsRujukan?.(r.rs)}
                        className="hover:bg-[#F3FAF5] dark:hover:bg-[#16271F] cursor-pointer transition-colors"
                      >
                        <td className="py-2 pr-2 font-semibold text-[#0F1E17] dark:text-white">{r.rs}</td>
                        <td className="py-2 px-2 text-center font-mono tabular-nums text-[#55695E] dark:text-[#9BB2A5]">
                          {r.ranap}
                        </td>
                        <td className="py-2 px-2 text-center font-mono tabular-nums text-[#55695E] dark:text-[#9BB2A5]">
                          {r.rajal}
                        </td>
                        <td className="py-2 pl-2 text-right font-mono tabular-nums font-bold text-rose-600 dark:text-rose-400">
                          {r.total}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

          <div className="pt-2 border-t border-[#E6EEE9] dark:border-[#1E3129] flex items-center justify-between text-[11px] text-[#55695E] dark:text-[#9BB2A5]">
            <span>Klik nama RS untuk memfilter Tabel Monitoring</span>
            {onFilterByRsRujukan && (
              <button
                type="button"
                onClick={() => onFilterByRsRujukan('')}
                className="font-semibold hover:text-[#0F1E17] dark:hover:text-white cursor-pointer"
              >
                Reset Rujukan
              </button>
            )}
          </div>
        </div>

        {/* Panel 5: Alasan Pending Terbanyak (Tahap 1 & Tahap 2) */}
        <div className="bg-white dark:bg-[#111D18] border border-[#DCE5DF] dark:border-[#243B31] rounded-3xl p-5 flex flex-col justify-between gap-3">
          <div className="space-y-3">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <p className="text-[11px] font-medium text-[#55695E] dark:text-[#9BB2A5]">
                  Analisa Klaim Pending · Tahap 1 &amp; Tahap 2
                </p>
                <h4 className="text-sm font-bold text-[#0F1E17] dark:text-white mt-0.5">
                  Alasan Pending Terbanyak
                </h4>
              </div>

              <div className="flex items-center gap-1.5 flex-wrap">
                <div className="flex items-center bg-[#F3F6F4] dark:bg-[#0B1410] p-0.5 rounded-xl border border-[#DCE5DF] dark:border-[#243B31]">
                  {(
                    [
                      ['ALL', 'Semua'],
                      ['Tahap_1', 'Tahap 1'],
                      ['Tahap_2', 'Tahap 2'],
                    ] as const
                  ).map(([val, lbl]) => (
                    <button
                      key={val}
                      type="button"
                      onClick={() => setPendingStageFilter(val)}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer whitespace-nowrap transition-colors ${
                        pendingStageFilter === val
                          ? 'bg-[#064E3B] dark:bg-[#15803D] text-white'
                          : 'text-[#55695E] dark:text-[#9BB2A5] hover:text-[#0F1E17] dark:hover:text-white'
                      }`}
                    >
                      {lbl}
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={handleExportPendingAnalytics}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-[#EAF5EE] dark:bg-[#163125] text-[#15803D] dark:text-[#34D399] text-[11px] font-bold cursor-pointer whitespace-nowrap hover:bg-[#D5ECDC]"
                >
                  <Download className="w-3.5 h-3.5" />
                  Export 4-Sheet
                </button>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 rounded-2xl bg-[#F6F9F7] dark:bg-[#0D1713] border border-[#E6EEE9] dark:border-[#1E3129]">
              <div className="flex items-center gap-2.5">
                <Clock3 className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
                <div>
                  <p className="text-[11px] font-medium text-[#55695E] dark:text-[#9BB2A5]">
                    {pendingStageFilter === 'ALL'
                      ? 'Total Riwayat Pending (Tahap 1 + 2)'
                      : `Riwayat Pending (${pendingStageFilter === 'Tahap_2' ? 'Tahap 2' : 'Tahap 1'})`}
                  </p>
                  <p className="text-lg font-bold font-mono tabular-nums text-amber-700 dark:text-amber-300">
                    {pendingReasonSummary.total} Kasus
                  </p>
                </div>
              </div>
              <div className="text-right">
                <p className="text-xs font-mono tabular-nums text-[#0F1E17] dark:text-white font-semibold">
                  Tahap 1: {pendingReasonSummary.countT1} · Tahap 2: {pendingReasonSummary.countT2}
                </p>
                {onOpenPendingTable && (
                  <button
                    type="button"
                    onClick={onOpenPendingTable}
                    className="inline-flex items-center gap-1 text-xs font-bold text-amber-700 dark:text-amber-300 hover:underline mt-0.5 cursor-pointer"
                  >
                    Buka Tabel Pending
                    <ArrowRight className="w-3 h-3" />
                  </button>
                )}
              </div>
            </div>

            <div className="overflow-y-auto max-h-[215px]">
              <table className="w-full text-left border-collapse text-xs">
                <thead className="sticky top-0 bg-white dark:bg-[#111D18] z-10">
                  <tr className="border-b border-[#DCE5DF] dark:border-[#243B31] text-[11px] font-semibold text-[#55695E] dark:text-[#9BB2A5]">
                    <th className="py-2 pr-2">Alasan Pending</th>
                    <th className="py-2 px-1.5 text-center w-11">T1</th>
                    <th className="py-2 px-1.5 text-center w-11">T2</th>
                    <th className="py-2 px-1.5 text-center w-12">Total</th>
                    <th className="py-2 pl-2 text-right whitespace-nowrap">Nilai Klaim</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EEF3F0] dark:divide-[#1D2F27]">
                  {pendingReasonSummary.rows.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="py-8 text-center text-[#55695E] dark:text-[#9BB2A5]">
                        Belum ada riwayat pending pada periode &amp; filter ini.
                      </td>
                    </tr>
                  ) : (
                    pendingReasonSummary.rows.map((r) => (
                      <tr
                        key={r.alasan}
                        onClick={() => onFilterByAlasanPending?.(r.alasan)}
                        className="hover:bg-[#F3FAF5] dark:hover:bg-[#16271F] cursor-pointer transition-colors"
                      >
                        <td className="py-2 pr-2 font-medium text-[#0F1E17] dark:text-white">{r.alasan}</td>
                        <td className="py-2 px-1.5 text-center font-mono tabular-nums text-[#55695E] dark:text-[#9BB2A5]">
                          {r.t1}
                        </td>
                        <td className="py-2 px-1.5 text-center font-mono tabular-nums text-[#55695E] dark:text-[#9BB2A5]">
                          {r.t2}
                        </td>
                        <td className="py-2 px-1.5 text-center font-mono tabular-nums font-bold text-amber-700 dark:text-amber-300">
                          {r.total}
                        </td>
                        <td className="py-2 pl-2 text-right font-mono tabular-nums font-semibold text-[#0F1E17] dark:text-white whitespace-nowrap">
                          {formatRmMoney(r.nilai)}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

          <div className="pt-2 border-t border-[#E6EEE9] dark:border-[#1E3129] flex items-center justify-between text-[11px] text-[#55695E] dark:text-[#9BB2A5]">
            <span>Klik baris alasan untuk memfilter Tabel Monitoring</span>
            {onFilterByAlasanPending && (
              <button
                type="button"
                onClick={() => onFilterByAlasanPending('')}
                className="font-semibold hover:text-[#0F1E17] dark:hover:text-white cursor-pointer"
              >
                Reset Alasan
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
