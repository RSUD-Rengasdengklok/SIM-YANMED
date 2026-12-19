import { useMemo } from 'react';
import { Download, Printer } from 'lucide-react';
import type { IgdPatient } from '../shared/types';
import {
  computeIgdAnalytics,
  formatIgdDispositionLabel,
  formatIgdDurationHM,
  formatIgdTimeWIB,
  formatIgdWardLabel,
  getIgdBoardingMs,
  getIgdDiffMinutes,
  getIgdLosMs,
  IGD_ZONE_MAP,
} from '../shared/igd';

interface IgdAnalyticsPanelProps {
  patients: IgdPatient[];
  nowMs: number;
  dateLabel: string;
  onSelectPatient: (p: IgdPatient) => void;
}

function csvSafeCell(value: unknown): string {
  const s = String(value ?? '');
  const guarded = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
  return `"${guarded.replace(/"/g, '""')}"`;
}

export function IgdAnalyticsPanel({ patients, nowMs, dateLabel, onSelectPatient }: IgdAnalyticsPanelProps) {
  const analytics = useMemo(() => computeIgdAnalytics(patients, nowMs), [patients, nowMs]);
  const maxBottleneck = Math.max(1, ...analytics.bottleneckRows.map((r) => r.count));
  const maxWardMin = Math.max(1, ...analytics.wardStats.map((w) => w.avgMin));

  const exportCsv = () => {
    const header = [
      'ID', 'No RM', 'Nama Pasien', 'Usia', 'JK', 'Triase', 'Zona', 'Bed',
      'Kode ICD-10', 'Diagnosis', 'Dokter IGD', 'Perawat/Bidan', 'DPJP Konsul',
      'Jam Datang', 'Jam Triase', 'Jam Dokter', 'Jam Disposisi', 'Jam Keluar',
      'LOS (menit)', 'Boarding (menit)', 'Disposisi', 'Ruang Tujuan', 'Kendala',
    ];
    const rows = patients.map((p) => [
      p.id,
      p.mrNumber,
      p.name,
      p.age,
      p.gender,
      p.triage,
      IGD_ZONE_MAP[p.zone]?.shortLabel || p.zone,
      p.bedNumber,
      p.kodeIcd10 || '',
      p.workingDiagnosis,
      p.doctorInCharge,
      p.nurseInCharge,
      p.supportServices.specialistConsult.specialistName || '',
      formatIgdTimeWIB(p.timestamps.arrivalAt),
      formatIgdTimeWIB(p.timestamps.triageAt),
      formatIgdTimeWIB(p.timestamps.doctorSeenAt),
      formatIgdTimeWIB(p.timestamps.decisionAt),
      formatIgdTimeWIB(p.timestamps.departureAt),
      Math.round(getIgdLosMs(p, nowMs) / 60000),
      Math.round(getIgdBoardingMs(p, nowMs) / 60000),
      formatIgdDispositionLabel(p.disposition),
      formatIgdWardLabel(p.targetWard),
      p.bottleneckReason || '',
    ]);
    const csv = [header, ...rows].map((row) => row.map(csvSafeCell).join(',')).join('\r\n');
    const blob = new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `laporan-igd-ponek-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-base font-extrabold text-slate-900 dark:text-white">Analitik Mutu SPM & Audit Waktu Tunggu</h3>
          <p className="text-xs text-slate-500 dark:text-emerald-200/70">
            Cakupan: <strong className="text-slate-700 dark:text-emerald-100">{dateLabel}</strong> · {patients.length} pasien teranalisis
          </p>
        </div>
        <div className="flex items-center gap-2 print:hidden">
          <button
            type="button"
            onClick={exportCsv}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-emerald-800 dark:bg-[#0B1F16] dark:text-emerald-100 dark:hover:bg-emerald-900/40"
          >
            <Download className="h-3.5 w-3.5" /> Unduh CSV
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#15803D] px-3.5 py-2 text-xs font-bold text-white hover:bg-[#166534]"
          >
            <Printer className="h-3.5 w-3.5" /> Cetak Ringkasan
          </button>
        </div>
      </div>

      {/* 4 SPM KPIs */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-emerald-900/60 dark:bg-[#0B1F16]">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-emerald-200/70">Door-to-Triage</p>
          <p className="mt-1.5 font-mono text-2xl font-extrabold tabular-nums text-slate-900 dark:text-white">
            {analytics.avgDoorToTriage.toFixed(1)} <span className="text-sm font-semibold text-slate-500">mnt</span>
          </p>
          <p className={`mt-1 text-xs font-semibold ${analytics.avgDoorToTriage <= 5 ? 'text-emerald-700 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}`}>
            Target SPM: &le; 5 menit
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-emerald-900/60 dark:bg-[#0B1F16]">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-emerald-200/70">Respon Dokter</p>
          <p className="mt-1.5 font-mono text-2xl font-extrabold tabular-nums text-slate-900 dark:text-white">
            {analytics.avgDoorToDoctor.toFixed(1)} <span className="text-sm font-semibold text-slate-500">mnt</span>
          </p>
          <p className={`mt-1 text-xs font-semibold ${analytics.avgDoorToDoctor <= 5 ? 'text-emerald-700 dark:text-emerald-400' : 'text-amber-700 dark:text-amber-400'}`}>
            Target SPM: &le; 5 menit
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-emerald-900/60 dark:bg-[#0B1F16]">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-emerald-200/70">Kepatuhan LOS &le; 6 Jam</p>
          <p className="mt-1.5 font-mono text-2xl font-extrabold tabular-nums text-slate-900 dark:text-white">
            {analytics.complianceRate}<span className="text-sm font-semibold text-slate-500">%</span>
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-emerald-200/70">
            {analytics.compliantCount} dari {patients.length} pasien patuh
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-emerald-900/60 dark:bg-[#0B1F16]">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-emerald-200/70">Rata-rata Boarding</p>
          <p className="mt-1.5 font-mono text-2xl font-extrabold tabular-nums text-slate-900 dark:text-white">
            {formatIgdDurationHM(analytics.avgBoardingMin * 60000)}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-emerald-200/70">
            Pasca keputusan Rawat Inap
          </p>
        </div>
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-emerald-900/60 dark:bg-[#0B1F16]">
          <h4 className="mb-3 text-sm font-bold text-slate-900 dark:text-white">Distribusi Penyebab Bottleneck</h4>
          <div className="space-y-3">
            {analytics.bottleneckRows.map((row) => (
              <div key={row.reason}>
                <div className="mb-1 flex items-center justify-between text-xs">
                  <span className="text-slate-700 dark:text-emerald-100">{row.reason}</span>
                  <span className="font-mono font-bold tabular-nums text-slate-900 dark:text-white">{row.count}</span>
                </div>
                <div className="h-2.5 overflow-hidden rounded-full bg-slate-100 dark:bg-emerald-950">
                  <div
                    className="h-full rounded-full bg-[#15803D] transition-all dark:bg-emerald-400"
                    style={{ width: `${Math.round((row.count / maxBottleneck) * 100)}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-emerald-900/60 dark:bg-[#0B1F16]">
          <h4 className="mb-3 text-sm font-bold text-slate-900 dark:text-white">Rata-rata Waktu Boarding per Ruang Tujuan</h4>
          <div className="space-y-3">
            {analytics.wardStats.map((w) => (
              <div key={w.key}>
                <div className="mb-1 flex items-center justify-between text-xs">
                  <span className="text-slate-700 dark:text-emerald-100">
                    {w.label} <span className="text-slate-400">({w.count} pasien)</span>
                  </span>
                  <span className="font-mono font-bold tabular-nums text-slate-900 dark:text-white">
                    {w.avgMin > 0 ? formatIgdDurationHM(w.avgMin * 60000) : '-'}
                  </span>
                </div>
                <div className="h-2.5 overflow-hidden rounded-full bg-slate-100 dark:bg-emerald-950">
                  <div
                    className="h-full rounded-full bg-amber-500 transition-all"
                    style={{ width: `${Math.round((w.avgMin / maxWardMin) * 100)}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Audit Table */}
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white dark:border-emerald-900/60 dark:bg-[#0B1F16]">
        <div className="border-b border-slate-200 px-5 py-3.5 dark:border-emerald-900/60">
          <h4 className="text-sm font-bold text-slate-900 dark:text-white">Tabel Audit Waktu Respon & LOS Pasien</h4>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-[11px] uppercase tracking-wide text-slate-500 dark:bg-[#071A11] dark:text-emerald-200/70">
              <tr>
                <th className="px-4 py-2.5">Pasien / Bed</th>
                <th className="px-4 py-2.5">Triase / Zona</th>
                <th className="px-4 py-2.5">Datang</th>
                <th className="px-4 py-2.5">Respon Triase</th>
                <th className="px-4 py-2.5">Respon Dokter</th>
                <th className="px-4 py-2.5">Total LOS</th>
                <th className="px-4 py-2.5">Boarding</th>
                <th className="px-4 py-2.5">Kendala</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-emerald-900/40">
              {patients.map((p) => {
                const triageMin = getIgdDiffMinutes(p.timestamps.arrivalAt, p.timestamps.triageAt);
                const docMin = getIgdDiffMinutes(p.timestamps.arrivalAt, p.timestamps.doctorSeenAt);
                const losMs = getIgdLosMs(p, nowMs);
                const over6 = losMs > 6 * 3600 * 1000;
                const boardMs = getIgdBoardingMs(p, nowMs);
                return (
                  <tr
                    key={p.id}
                    onClick={() => onSelectPatient(p)}
                    className="cursor-pointer transition hover:bg-emerald-50/60 dark:hover:bg-emerald-900/25"
                  >
                    <td className="px-4 py-2.5">
                      <div className="font-bold text-slate-900 dark:text-white">{p.name}</div>
                      <div className="font-mono text-[11px] text-slate-500 dark:text-emerald-200/60">{p.bedNumber} · {p.mrNumber}</div>
                    </td>
                    <td className="px-4 py-2.5">
                      <div className="font-semibold text-slate-800 dark:text-emerald-100">{p.triage}</div>
                      <div className="text-[11px] text-slate-500 dark:text-emerald-200/60">{IGD_ZONE_MAP[p.zone]?.shortLabel}</div>
                    </td>
                    <td className="px-4 py-2.5 font-mono tabular-nums text-slate-700 dark:text-emerald-100">
                      {formatIgdTimeWIB(p.timestamps.arrivalAt)}
                    </td>
                    <td className="px-4 py-2.5 font-mono tabular-nums text-slate-700 dark:text-emerald-100">
                      {triageMin !== null ? `${triageMin.toFixed(0)} mnt` : '-'}
                    </td>
                    <td className="px-4 py-2.5 font-mono tabular-nums text-slate-700 dark:text-emerald-100">
                      {docMin !== null ? `${docMin.toFixed(0)} mnt` : '-'}
                    </td>
                    <td className={`px-4 py-2.5 font-mono font-bold tabular-nums ${over6 ? 'text-rose-600 dark:text-rose-400' : 'text-emerald-700 dark:text-emerald-400'}`}>
                      {formatIgdDurationHM(losMs)}
                    </td>
                    <td className="px-4 py-2.5 font-mono tabular-nums text-amber-700 dark:text-amber-300">
                      {boardMs > 0 ? formatIgdDurationHM(boardMs) : '-'}
                    </td>
                    <td className="max-w-[200px] truncate px-4 py-2.5 text-slate-600 dark:text-emerald-200/70">
                      {p.bottleneckReason || '-'}
                    </td>
                  </tr>
                );
              })}
              {patients.length === 0 && (
                <tr>
                  <td colSpan={8} className="px-4 py-8 text-center text-slate-500 dark:text-emerald-200/60">
                    Tidak ada data pasien pada rentang tanggal ini.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
