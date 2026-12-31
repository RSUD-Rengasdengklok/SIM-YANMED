import { useEffect, useMemo, useState } from 'react';
import type { IgdBed, IgdPatient, UserProfile } from '../shared/types';
import { formatDmy } from '../shared/dateUtils';
import {
  buildIgdDefaultAnalysis,
  computeIgdReportDataset,
  exportIgdPdfA4,
  exportIgdPptx8Slides,
} from '../lib/igdExports';
import type { OfficialSignatoryPair } from '../lib/officialLetterhead';
import {
  OfficialA4KopSurat,
  OfficialA4SignatureBlock,
  OfficialPptxSlideFrame,
  UnitReportWorkspaceShell,
  type UnitReportHistoryRow,
} from './OfficialReportLetterhead';

interface IgdReportPanelProps {
  patients: IgdPatient[];
  beds: IgdBed[];
  nowMs: number;
  periodLabel: string;
  user: UserProfile;
  onToast: (message: string, type?: 'success' | 'error' | 'info') => void;
}

const SIGNERS_STORAGE_KEY = 'sim_yanmed_igd_report_signers_v1';
const HISTORY_STORAGE_KEY = 'sim_yanmed_igd_report_history_v1';

const SLIDE_TITLES = [
  'Sampul Laporan Resmi IGD',
  'Ringkasan Eksekutif & KPI SPM IGD',
  'Distribusi Triase & Beban 6 Zona IGD',
  'Kepatuhan Waktu Respon, LOS & 4 Pilar Penunjang',
  'Analisis Boarding Rawat Inap per Ruang Tujuan',
  'Distribusi Disposisi & Penyebab Hambatan (Bottleneck)',
  'Top 10 Diagnosa Kerja / ICD-10 (Agregat)',
  'Analisis Mutu, Rekomendasi & Pengesahan',
];

function loadSavedSigners(defaultPembuat: string): OfficialSignatoryPair {
  const fallback: OfficialSignatoryPair = {
    mengetahuiJabatan: 'Direktur RSUD Rengasdengklok',
    mengetahuiNama: 'dr. Irwan Hermawan',
    mengetahuiNip: '',
    pembuatJabatan: 'Kepala Instalasi Gawat Darurat (IGD)',
    pembuatNama: defaultPembuat || 'Kepala Instalasi IGD',
    pembuatNip: '',
  };
  try {
    const raw = window.localStorage.getItem(SIGNERS_STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<OfficialSignatoryPair>;
    return { ...fallback, ...parsed };
  } catch {
    return fallback;
  }
}

function loadSavedHistory(): UnitReportHistoryRow[] {
  try {
    const raw = window.localStorage.getItem(HISTORY_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as UnitReportHistoryRow[]) : [];
  } catch {
    return [];
  }
}

export function IgdReportPanel({
  patients,
  beds,
  nowMs,
  periodLabel,
  user,
  onToast,
}: IgdReportPanelProps) {
  const [previewMode, setPreviewMode] = useState<'pdf' | 'pptx'>('pdf');
  const [slideIdx, setSlideIdx] = useState(1);
  const [downloading, setDownloading] = useState<'PDF' | 'PPTX' | 'XLSX' | null>(null);
  const [signatories, setSignatories] = useState<OfficialSignatoryPair>(() =>
    loadSavedSigners(user.namaLengkap)
  );
  const [historyRows, setHistoryRows] = useState<UnitReportHistoryRow[]>(() => loadSavedHistory());

  const dataset = useMemo(
    () => computeIgdReportDataset(patients, beds, nowMs),
    [patients, beds, nowMs]
  );

  const autoAnalisis = useMemo(
    () => buildIgdDefaultAnalysis(dataset, periodLabel),
    [dataset, periodLabel]
  );

  const [analisisText, setAnalisisText] = useState(autoAnalisis);
  const [analisisDirty, setAnalisisDirty] = useState(false);

  useEffect(() => {
    if (!analisisDirty) {
      setAnalisisText(autoAnalisis);
    }
  }, [autoAnalisis, analisisDirty]);

  const handleSignatoriesChange = (patch: Partial<OfficialSignatoryPair>) => {
    setSignatories((prev) => {
      const next = { ...prev, ...patch };
      try {
        window.localStorage.setItem(SIGNERS_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // abaikan jika storage penuh
      }
      return next;
    });
  };

  const analisisLines = useMemo(
    () =>
      analisisText
        .split('\n')
        .map((l) => l.trim())
        .filter(Boolean),
    [analisisText]
  );

  const todayDmy = formatDmy(new Date().toISOString().slice(0, 10));
  const printedAt = new Date().toLocaleString('id-ID', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'Asia/Jakarta',
  });

  const appendHistory = (format: 'PDF A4' | 'PPTX 8 Slide') => {
    const entry: UnitReportHistoryRow = {
      id: `IGD-${Date.now()}`,
      timestamp: `${printedAt} WIB`,
      format,
      periodeLabel: periodLabel,
      ringkasan: `${dataset.totalPatients} pasien · BOR ${dataset.borPercent}% · LOS≤6j ${dataset.complianceRate}%`,
      pembuat: signatories.pembuatNama || user.namaLengkap,
    };
    setHistoryRows((prev) => {
      const next = [entry, ...prev].slice(0, 15);
      try {
        window.localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // abaikan
      }
      return next;
    });
  };

  const handleDownloadPdf = async () => {
    setDownloading('PDF');
    try {
      await exportIgdPdfA4({
        dataset,
        periodLabel,
        todayDmy,
        printedAt: `${printedAt} WIB`,
        analisisLines,
        signatories,
      });
      appendHistory('PDF A4');
      onToast('Laporan resmi PDF A4 IGD berhasil diunduh.', 'success');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Gagal menyusun PDF IGD.', 'error');
    } finally {
      setDownloading(null);
    }
  };

  const handleDownloadPptx = async () => {
    setDownloading('PPTX');
    try {
      await exportIgdPptx8Slides({
        dataset,
        periodLabel,
        todayDmy,
        printedAt: `${printedAt} WIB`,
        analisisLines,
        signatories,
      });
      appendHistory('PPTX 8 Slide');
      onToast('Presentasi PPTX 8 Slide IGD berhasil diunduh.', 'success');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Gagal menyusun PPTX IGD.', 'error');
    } finally {
      setDownloading(null);
    }
  };

  const a4Preview = (
    <div className="space-y-5 text-slate-900">
      <OfficialA4KopSurat
        reportTitle="LAPORAN KINERJA & MUTU PELAYANAN GAWAT DARURAT"
        unitName="INSTALASI GAWAT DARURAT (IGD UMUM)"
        periodLabel={periodLabel}
        printedAt={`${printedAt} WIB`}
      />

      {/* 1. Ringkasan KPI & SPM */}
      <div className="space-y-2">
        <h4 className="text-xs font-extrabold uppercase tracking-wider text-emerald-900">
          1. Ringkasan Kinerja &amp; Standar Pelayanan Minimal (SPM) IGD
        </h4>
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
          {[
            { label: 'Total Kunjungan', val: `${dataset.totalPatients}`, sub: `Aktif ${dataset.activeCount} · Selesai ${dataset.completedCount}` },
            { label: 'Okupansi Bed (BOR)', val: `${dataset.borPercent}%`, sub: `${dataset.freeBeds} kosong / ${dataset.totalBeds} bed` },
            { label: 'Door-to-Triage', val: `${dataset.avgDoorToTriage.toFixed(1)} mnt`, sub: 'Target ≤ 5 menit' },
            { label: 'Respon Dokter (SPM)', val: `${dataset.avgDoorToDoctor.toFixed(1)} mnt`, sub: 'Target ≤ 5 menit' },
            { label: 'Kepatuhan LOS ≤ 6 Jam', val: `${dataset.complianceRate}%`, sub: `${dataset.compliantCount}/${dataset.totalPatients} pasien` },
            { label: 'Boarding Rawat Inap', val: `${dataset.boardingCount} pasien`, sub: `Rata-rata ${dataset.avgBoardingMin} menit` },
          ].map((c) => (
            <div key={c.label} className="rounded-lg border border-slate-200 bg-slate-50/70 p-2.5">
              <div className="text-[10px] font-bold uppercase text-slate-500">{c.label}</div>
              <div className="text-base font-extrabold font-mono tabular-nums text-emerald-900 mt-0.5">{c.val}</div>
              <div className="text-[10px] text-slate-500">{c.sub}</div>
            </div>
          ))}
        </div>
      </div>

      {/* 2. Distribusi Triase & 6 Zona */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="space-y-1.5">
          <h4 className="text-xs font-extrabold uppercase tracking-wider text-emerald-900">
            2A. Distribusi Triase
          </h4>
          <table className="w-full text-[11px] border-collapse border border-slate-200">
            <thead>
              <tr className="bg-emerald-900 text-white">
                <th className="py-1.5 px-2 text-left">Triase</th>
                <th className="py-1.5 px-2 text-right">Total</th>
                <th className="py-1.5 px-2 text-right">Aktif</th>
                <th className="py-1.5 px-2 text-right">%</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {dataset.triageRows.map((t) => (
                <tr key={t.level}>
                  <td className="py-1.5 px-2 font-semibold">{t.level}</td>
                  <td className="py-1.5 px-2 text-right font-mono tabular-nums">{t.total}</td>
                  <td className="py-1.5 px-2 text-right font-mono tabular-nums">{t.active}</td>
                  <td className="py-1.5 px-2 text-right font-mono tabular-nums">{t.pct}%</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="space-y-1.5">
          <h4 className="text-xs font-extrabold uppercase tracking-wider text-emerald-900">
            2B. Beban 6 Zona IGD
          </h4>
          <table className="w-full text-[11px] border-collapse border border-slate-200">
            <thead>
              <tr className="bg-emerald-800 text-white">
                <th className="py-1.5 px-2 text-left">Zona</th>
                <th className="py-1.5 px-2 text-right">Bed</th>
                <th className="py-1.5 px-2 text-right">Total</th>
                <th className="py-1.5 px-2 text-right">Aktif</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {dataset.zoneRows.map((z) => (
                <tr key={z.key}>
                  <td className="py-1.5 px-2">{z.label}</td>
                  <td className="py-1.5 px-2 text-right font-mono tabular-nums">{z.bedCount}</td>
                  <td className="py-1.5 px-2 text-right font-mono tabular-nums">{z.total}</td>
                  <td className="py-1.5 px-2 text-right font-mono tabular-nums">{z.active}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* 3. Disposisi & Boarding Ruang Tujuan */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="space-y-1.5">
          <h4 className="text-xs font-extrabold uppercase tracking-wider text-emerald-900">
            3A. Disposisi Akhir
          </h4>
          <table className="w-full text-[11px] border-collapse border border-slate-200">
            <thead>
              <tr className="bg-slate-800 text-white">
                <th className="py-1.5 px-2 text-left">Disposisi</th>
                <th className="py-1.5 px-2 text-right">Jumlah</th>
                <th className="py-1.5 px-2 text-right">%</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {dataset.dispositionRows.map((d) => (
                <tr key={d.key}>
                  <td className="py-1.5 px-2">{d.label}</td>
                  <td className="py-1.5 px-2 text-right font-mono tabular-nums">{d.count}</td>
                  <td className="py-1.5 px-2 text-right font-mono tabular-nums">{d.pct}%</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="space-y-1.5">
          <h4 className="text-xs font-extrabold uppercase tracking-wider text-emerald-900">
            3B. Boarding Ruang Tujuan
          </h4>
          <table className="w-full text-[11px] border-collapse border border-slate-200">
            <thead>
              <tr className="bg-amber-700 text-white">
                <th className="py-1.5 px-2 text-left">Ruang Tujuan</th>
                <th className="py-1.5 px-2 text-right">Kasus</th>
                <th className="py-1.5 px-2 text-right">Rata-rata</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {dataset.wardStats.map((w) => (
                <tr key={w.key}>
                  <td className="py-1.5 px-2">{w.label}</td>
                  <td className="py-1.5 px-2 text-right font-mono tabular-nums">{w.count}</td>
                  <td className="py-1.5 px-2 text-right font-mono tabular-nums">{w.avgMin} mnt</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* 4. Top 10 Diagnosa ICD-10 */}
      <div className="space-y-1.5">
        <h4 className="text-xs font-extrabold uppercase tracking-wider text-emerald-900">
          4. Top 10 Diagnosa Kerja / ICD-10 (Data Agregat)
        </h4>
        <table className="w-full text-[11px] border-collapse border border-slate-200">
          <thead>
            <tr className="bg-emerald-900 text-white">
              <th className="py-1.5 px-2 text-center w-10">No</th>
              <th className="py-1.5 px-2 text-left w-24">ICD-10</th>
              <th className="py-1.5 px-2 text-left">Diagnosa Kerja / Keluhan Utama</th>
              <th className="py-1.5 px-2 text-right w-20">Kasus</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200">
            {dataset.topDiagnoses.length === 0 ? (
              <tr>
                <td colSpan={4} className="py-3 px-2 text-center text-slate-400">
                  Belum ada data diagnosa pada periode ini.
                </td>
              </tr>
            ) : (
              dataset.topDiagnoses.map((d, idx) => (
                <tr key={`${d.kode}-${idx}`}>
                  <td className="py-1.5 px-2 text-center font-mono">{idx + 1}</td>
                  <td className="py-1.5 px-2 font-mono font-bold text-emerald-800">{d.kode}</td>
                  <td className="py-1.5 px-2">{d.diagnosa}</td>
                  <td className="py-1.5 px-2 text-right font-mono font-bold tabular-nums">{d.count}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* 5. Analisis Mutu */}
      <div className="space-y-1.5">
        <h4 className="text-xs font-extrabold uppercase tracking-wider text-emerald-900">
          5. Analisis Mutu &amp; Rekomendasi Tindak Lanjut
        </h4>
        <ul className="list-disc pl-5 space-y-1 text-xs text-slate-700 leading-relaxed">
          {(analisisLines.length > 0 ? analisisLines : ['Belum ada catatan analisis.']).map((line, idx) => (
            <li key={idx}>{line}</li>
          ))}
        </ul>
      </div>

      <OfficialA4SignatureBlock signatories={signatories} todayDmy={todayDmy} />
    </div>
  );

  const renderSlideBody = () => {
    switch (slideIdx) {
      case 1:
        return (
          <div className="text-center space-y-3">
            <div className="text-xs font-bold uppercase tracking-widest text-emerald-200">
              Laporan Eksekutif Unit Layanan
            </div>
            <h2 className="text-2xl sm:text-3xl font-extrabold leading-tight">
              LAPORAN KINERJA &amp; MUTU
              <br />
              INSTALASI GAWAT DARURAT (IGD UMUM)
            </h2>
            <p className="text-xs sm:text-sm text-emerald-100 font-mono">
              Periode: {periodLabel} · Tanggal Cetak: {todayDmy}
            </p>
          </div>
        );
      case 2:
        return (
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            {[
              { label: 'Total Kunjungan', val: `${dataset.totalPatients}`, sub: `Aktif ${dataset.activeCount} · Selesai ${dataset.completedCount}` },
              { label: 'Okupansi Bed (BOR)', val: `${dataset.borPercent}%`, sub: `${dataset.freeBeds} kosong / ${dataset.totalBeds} bed` },
              { label: 'Respon Dokter (SPM)', val: `${dataset.avgDoorToDoctor.toFixed(1)} mnt`, sub: 'Target SPM ≤ 5 menit' },
              { label: 'Kepatuhan LOS ≤ 6 Jam', val: `${dataset.complianceRate}%`, sub: `${dataset.compliantCount}/${dataset.totalPatients} pasien patuh` },
              { label: 'Door-to-Triage', val: `${dataset.avgDoorToTriage.toFixed(1)} mnt`, sub: 'Target ≤ 5 menit' },
              { label: 'Antre Boarding', val: `${dataset.boardingCount} pasien`, sub: `Rata-rata ${dataset.avgBoardingMin} menit` },
            ].map((c) => (
              <div key={c.label} className="rounded-xl border border-slate-200 bg-slate-50 p-3.5">
                <div className="text-[10px] font-bold uppercase text-slate-500">{c.label}</div>
                <div className="text-xl font-extrabold font-mono tabular-nums text-emerald-900 mt-1">{c.val}</div>
                <div className="text-[11px] text-slate-600 mt-0.5">{c.sub}</div>
              </div>
            ))}
          </div>
        );
      case 3:
        return (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <table className="w-full border-collapse border border-slate-200">
              <thead>
                <tr className="bg-emerald-900 text-white">
                  <th className="py-1.5 px-2 text-left">Triase</th>
                  <th className="py-1.5 px-2 text-right">Total</th>
                  <th className="py-1.5 px-2 text-right">Aktif</th>
                  <th className="py-1.5 px-2 text-right">%</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {dataset.triageRows.map((t) => (
                  <tr key={t.level}>
                    <td className="py-1.5 px-2 font-bold">{t.level}</td>
                    <td className="py-1.5 px-2 text-right font-mono">{t.total}</td>
                    <td className="py-1.5 px-2 text-right font-mono">{t.active}</td>
                    <td className="py-1.5 px-2 text-right font-mono">{t.pct}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <table className="w-full border-collapse border border-slate-200">
              <thead>
                <tr className="bg-emerald-800 text-white">
                  <th className="py-1.5 px-2 text-left">Zona IGD</th>
                  <th className="py-1.5 px-2 text-right">Bed</th>
                  <th className="py-1.5 px-2 text-right">Total</th>
                  <th className="py-1.5 px-2 text-right">Aktif</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {dataset.zoneRows.map((z) => (
                  <tr key={z.key}>
                    <td className="py-1.5 px-2">{z.label}</td>
                    <td className="py-1.5 px-2 text-right font-mono">{z.bedCount}</td>
                    <td className="py-1.5 px-2 text-right font-mono">{z.total}</td>
                    <td className="py-1.5 px-2 text-right font-mono">{z.active}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        );
      case 4:
        return (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <table className="w-full border-collapse border border-slate-200">
              <thead>
                <tr className="bg-emerald-900 text-white">
                  <th className="py-1.5 px-2 text-left">Indikator Waktu</th>
                  <th className="py-1.5 px-2 text-right">Capaian</th>
                  <th className="py-1.5 px-2 text-right">Target</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                <tr><td className="py-1.5 px-2">Door-to-Triage</td><td className="py-1.5 px-2 text-right font-mono">{dataset.avgDoorToTriage.toFixed(1)} mnt</td><td className="py-1.5 px-2 text-right">≤ 5 mnt</td></tr>
                <tr><td className="py-1.5 px-2">Respon Dokter (SPM)</td><td className="py-1.5 px-2 text-right font-mono">{dataset.avgDoorToDoctor.toFixed(1)} mnt</td><td className="py-1.5 px-2 text-right">≤ 5 mnt</td></tr>
                <tr><td className="py-1.5 px-2">Kepatuhan LOS ≤ 6 Jam</td><td className="py-1.5 px-2 text-right font-mono">{dataset.complianceRate}%</td><td className="py-1.5 px-2 text-right">≥ 85%</td></tr>
                <tr><td className="py-1.5 px-2">Aktif LOS &gt; 6 Jam</td><td className="py-1.5 px-2 text-right font-mono">{dataset.losOver6h}</td><td className="py-1.5 px-2 text-right">0</td></tr>
                <tr><td className="py-1.5 px-2">Waspada 4–6 Jam</td><td className="py-1.5 px-2 text-right font-mono">{dataset.los4to6h}</td><td className="py-1.5 px-2 text-right">Pantau</td></tr>
              </tbody>
            </table>
            <table className="w-full border-collapse border border-slate-200">
              <thead>
                <tr className="bg-teal-800 text-white">
                  <th className="py-1.5 px-2 text-left">4 Pilar Penunjang</th>
                  <th className="py-1.5 px-2 text-right">Order</th>
                  <th className="py-1.5 px-2 text-right">Proses</th>
                  <th className="py-1.5 px-2 text-right">Selesai</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {dataset.supportSummary.map((s) => (
                  <tr key={s.label}>
                    <td className="py-1.5 px-2 font-semibold">{s.label}</td>
                    <td className="py-1.5 px-2 text-right font-mono">{s.ordered}</td>
                    <td className="py-1.5 px-2 text-right font-mono">{s.inProgress}</td>
                    <td className="py-1.5 px-2 text-right font-mono">{s.completed}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        );
      case 5:
        return (
          <table className="w-full text-xs border-collapse border border-slate-200">
            <thead>
              <tr className="bg-amber-700 text-white">
                <th className="py-2 px-3 text-left">Ruang Tujuan Rawat Inap</th>
                <th className="py-2 px-3 text-right">Jumlah Kasus Boarding</th>
                <th className="py-2 px-3 text-right">Rata-rata Tunggu</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {dataset.wardStats.map((w) => (
                <tr key={w.key}>
                  <td className="py-2 px-3 font-medium">{w.label}</td>
                  <td className="py-2 px-3 text-right font-mono">{w.count} kasus</td>
                  <td className="py-2 px-3 text-right font-mono">{w.avgMin} menit</td>
                </tr>
              ))}
            </tbody>
          </table>
        );
      case 6:
        return (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <table className="w-full border-collapse border border-slate-200">
              <thead>
                <tr className="bg-emerald-900 text-white">
                  <th className="py-1.5 px-2 text-left">Disposisi Akhir</th>
                  <th className="py-1.5 px-2 text-right">Pasien</th>
                  <th className="py-1.5 px-2 text-right">%</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {dataset.dispositionRows.map((d) => (
                  <tr key={d.key}>
                    <td className="py-1.5 px-2">{d.label}</td>
                    <td className="py-1.5 px-2 text-right font-mono">{d.count}</td>
                    <td className="py-1.5 px-2 text-right font-mono">{d.pct}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <table className="w-full border-collapse border border-slate-200">
              <thead>
                <tr className="bg-slate-700 text-white">
                  <th className="py-1.5 px-2 text-left">Hambatan (Bottleneck)</th>
                  <th className="py-1.5 px-2 text-right">Kejadian</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {dataset.bottleneckRows.map((b) => (
                  <tr key={b.reason}>
                    <td className="py-1.5 px-2">{b.reason}</td>
                    <td className="py-1.5 px-2 text-right font-mono">{b.count}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        );
      case 7:
        return (
          <table className="w-full text-[11px] border-collapse border border-slate-200">
            <thead>
              <tr className="bg-emerald-900 text-white">
                <th className="py-1.5 px-2 text-center w-10">No</th>
                <th className="py-1.5 px-2 text-left w-20">ICD-10</th>
                <th className="py-1.5 px-2 text-left">Diagnosa Kerja / Keluhan Utama</th>
                <th className="py-1.5 px-2 text-right w-16">Kasus</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {dataset.topDiagnoses.length === 0 ? (
                <tr>
                  <td colSpan={4} className="py-4 text-center text-slate-400">
                    Belum ada data diagnosa pada periode ini.
                  </td>
                </tr>
              ) : (
                dataset.topDiagnoses.map((d, idx) => (
                  <tr key={`${d.kode}-${idx}`}>
                    <td className="py-1.5 px-2 text-center font-mono">{idx + 1}</td>
                    <td className="py-1.5 px-2 font-mono font-bold text-emerald-800">{d.kode}</td>
                    <td className="py-1.5 px-2">{d.diagnosa}</td>
                    <td className="py-1.5 px-2 text-right font-mono font-bold">{d.count}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        );
      default:
        return (
          <div className="space-y-4">
            <ul className="list-disc pl-5 space-y-1.5 text-xs text-slate-700 leading-relaxed">
              {(analisisLines.length > 0 ? analisisLines : ['Belum ada catatan analisis.']).map((l, idx) => (
                <li key={idx}>{l}</li>
              ))}
            </ul>
            <OfficialA4SignatureBlock signatories={signatories} todayDmy={todayDmy} />
          </div>
        );
    }
  };

  return (
    <UnitReportWorkspaceShell
      unitLabel="Instalasi Gawat Darurat (IGD Umum)"
      periodLabel={periodLabel}
      pptxSlideCount={SLIDE_TITLES.length}
      previewMode={previewMode}
      onPreviewModeChange={setPreviewMode}
      downloading={downloading}
      onDownloadPdf={() => void handleDownloadPdf()}
      onDownloadPptx={() => void handleDownloadPptx()}
      analisisText={analisisText}
      onAnalisisChange={(val) => {
        setAnalisisText(val);
        setAnalisisDirty(true);
      }}
      onResetAnalisis={() => {
        setAnalisisText(autoAnalisis);
        setAnalisisDirty(false);
      }}
      signatories={signatories}
      onSignatoriesChange={handleSignatoriesChange}
      a4Preview={a4Preview}
      pptxPreview={
        <OfficialPptxSlideFrame
          slideIndex={slideIdx}
          totalSlides={SLIDE_TITLES.length}
          slideTitle={SLIDE_TITLES[slideIdx - 1]}
          unitName="Instalasi Gawat Darurat (IGD Umum)"
          periodLabel={periodLabel}
          isCover={slideIdx === 1}
          onSlideChange={setSlideIdx}
        >
          {renderSlideBody()}
        </OfficialPptxSlideFrame>
      }
      historyRows={historyRows}
      historyTitle="Riwayat Unduhan Laporan IGD"
    />
  );
}
