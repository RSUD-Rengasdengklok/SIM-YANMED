import { useMemo, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Download,
  FileText,
  Pencil,
  Plus,
  Presentation,
  RefreshCw,
  RotateCcw,
  Save,
  Search,
  Trash2,
} from 'lucide-react';
import type {
  AnalyticsSummary,
  MasterDataBundle,
  PeriodFilter,
  QualityTargets,
  ReportLogItem,
  UserProfile,
} from '../shared/types';
import { formatDmy, formatPct } from '../shared/dateUtils';
import {
  formatRupiah,
  getRadiologiPeriodLabel,
  RAD_DEFAULT_SIGNATORIES,
} from '../shared/radiologi';
import { RADIOLOGY_TARIF_GROUPS } from '../shared/radiologyCatalog';

import { apiFetch } from '../lib/api';

/* ============================================================================
 * 1. PANEL LAPORAN PDF A4 & PPTX 8 SLIDE + PRATINJAU + RIWAYAT
 * ============================================================================ */

interface RadiologiReportPanelProps {
  analytics: AnalyticsSummary;
  filter: PeriodFilter;
  reportLogs: ReportLogItem[];
  user: UserProfile;
  onReportLogsUpdated: (logs: ReportLogItem[]) => void;
  onToast: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

export function RadiologiReportPanel({
  analytics,
  filter,
  reportLogs,
  user,
  onReportLogsUpdated,
  onToast,
}: RadiologiReportPanelProps) {
  const [previewMode, setPreviewMode] = useState<'pdf' | 'pptx'>('pdf');
  const [slideIdx, setSlideIdx] = useState(1);
  const [downloading, setDownloading] = useState<'PDF' | 'PPTX' | null>(null);
  const [analisisText, setAnalisisText] = useState<string>(() => (analytics.narasi || []).join('\n'));
  const [sigMengetahuiNama, setSigMengetahuiNama] = useState(RAD_DEFAULT_SIGNATORIES.mengetahuiNama);
  const [sigMengetahuiJabatan, setSigMengetahuiJabatan] = useState(RAD_DEFAULT_SIGNATORIES.mengetahuiJabatan);
  const [sigMengetahuiNip, setSigMengetahuiNip] = useState(RAD_DEFAULT_SIGNATORIES.mengetahuiNip);
  const [sigPembuatNama, setSigPembuatNama] = useState(RAD_DEFAULT_SIGNATORIES.pembuatNama);
  const [sigPembuatJabatan, setSigPembuatJabatan] = useState(RAD_DEFAULT_SIGNATORIES.pembuatJabatan);
  const [sigPembuatNip, setSigPembuatNip] = useState(RAD_DEFAULT_SIGNATORIES.pembuatNip);

  const periodLabel = getRadiologiPeriodLabel(filter);
  const radLogs = useMemo(
    () => reportLogs.filter((l) => l.unitScope === 'RAD'),
    [reportLogs]
  );

  const activeAnalisisLines = useMemo(() => {
    const manual = analisisText
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean);
    return manual.length > 0 ? manual : analytics.narasi || [];
  }, [analisisText, analytics.narasi]);

  const currentSignatories = useMemo(
    () => ({
      mengetahuiNama: sigMengetahuiNama,
      mengetahuiJabatan: sigMengetahuiJabatan,
      mengetahuiNip: sigMengetahuiNip,
      pembuatNama: sigPembuatNama || user.namaLengkap,
      pembuatJabatan: sigPembuatJabatan,
      pembuatNip: sigPembuatNip,
    }),
    [
      sigMengetahuiNama,
      sigMengetahuiJabatan,
      sigMengetahuiNip,
      sigPembuatNama,
      sigPembuatJabatan,
      sigPembuatNip,
      user.namaLengkap,
    ]
  );

  const logExport = async (format: 'PDF' | 'PPTX') => {
    try {
      const res = await apiFetch<{ reportLogs: ReportLogItem[] }>('/api/reports/log', {
        method: 'POST',
        body: JSON.stringify({
          format,
          unitScope: 'RAD',
          periodeTipe: filter.periodeTipe,
          periodeLabel: periodLabel,
          totalPasien: analytics.kpi.totalKunjungan,
          capaianMutu: analytics.kpi.capaianThorax,
          angkaReject: analytics.kpi.angkaReject,
        }),
      });
      onReportLogsUpdated(res.reportLogs);
    } catch {
      // Non-blocking after file generation
    }
  };

  const handleDownloadPdf = async () => {
    setDownloading('PDF');
    try {
      const { exportRadiologiPdfA4 } = await import('../lib/radiologiExports');
      exportRadiologiPdfA4(analytics, periodLabel, {
        authorName: user.namaLengkap,
        analisisLines: activeAnalisisLines,
        signatories: currentSignatories,
      });
      await logExport('PDF');
      onToast(`Laporan PDF A4 Radiologi (${periodLabel}) berhasil diunduh.`, 'success');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Gagal membuat file PDF.', 'error');
    } finally {
      setDownloading(null);
    }
  };

  const handleDownloadPptx = async () => {
    setDownloading('PPTX');
    try {
      const { exportRadiologiPptx8Slides } = await import('../lib/radiologiExports');
      exportRadiologiPptx8Slides(analytics, periodLabel, {
        authorName: user.namaLengkap,
        analisisLines: activeAnalisisLines,
        signatories: currentSignatories,
      });
      await logExport('PPTX');
      onToast(`Presentasi PPTX 8 Slide (${periodLabel}) berhasil diunduh.`, 'success');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Gagal membuat file PPTX.', 'error');
    } finally {
      setDownloading(null);
    }
  };

  const { kpi, targets, monthlyBreakdown, annualQualitySummary, annualYear } = analytics;
  const tot = Math.max(1, kpi.totalKunjungan);
  const totalRev = kpi.totalPendapatan || 0;
  const todayDmy = formatDmy(new Date().toISOString().slice(0, 10));

  return (
    <div className="space-y-6">
      {/* Toolbar & Actions */}
      <div className="rounded-2xl bg-white dark:bg-[#111D18] border border-[#DCE7DF] dark:border-[#1E3129] p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center p-1 rounded-xl bg-[#F3F6F4] dark:bg-[#0B1410] border border-[#DCE7DF] dark:border-[#1E3129]">
            <button
              type="button"
              onClick={() => setPreviewMode('pdf')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap ${
                previewMode === 'pdf'
                  ? 'bg-white dark:bg-[#182922] text-[#15803D] dark:text-[#34D399] shadow-xs'
                  : 'text-[#55695E] dark:text-[#9BB2A5]'
              }`}
            >
              <FileText className="w-3.5 h-3.5" />
              Pratinjau PDF (A4)
            </button>
            <button
              type="button"
              onClick={() => setPreviewMode('pptx')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap ${
                previewMode === 'pptx'
                  ? 'bg-white dark:bg-[#182922] text-[#15803D] dark:text-[#34D399] shadow-xs'
                  : 'text-[#55695E] dark:text-[#9BB2A5]'
              }`}
            >
              <Presentation className="w-3.5 h-3.5" />
              Pratinjau PPTX (8 Slide)
            </button>
          </div>
          <span className="text-xs text-[#55695E] dark:text-[#9BB2A5]">
            Periode aktif: <strong className="text-[#0F1E17] dark:text-white">{periodLabel}</strong>
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={downloading !== null}
            onClick={handleDownloadPdf}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#064E3B] hover:bg-[#053D2E] dark:bg-[#15803D] dark:hover:bg-[#166534] text-white text-xs font-bold cursor-pointer whitespace-nowrap disabled:opacity-60"
          >
            <Download className="w-3.5 h-3.5" />
            {downloading === 'PDF' ? 'Menyusun PDF...' : 'Unduh PDF A4'}
          </button>
          <button
            type="button"
            disabled={downloading !== null}
            onClick={handleDownloadPptx}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#1D4ED8] hover:bg-[#1E40AF] text-white text-xs font-bold cursor-pointer whitespace-nowrap disabled:opacity-60"
          >
            <Download className="w-3.5 h-3.5" />
            {downloading === 'PPTX' ? 'Menyusun PPTX...' : 'Unduh PPTX 8 Slide'}
          </button>
        </div>
      </div>

      {/* Editable Report Config (Analysis & Signatories) */}
      <div className="rounded-2xl bg-white dark:bg-[#111D18] border border-[#DCE7DF] dark:border-[#1E3129] p-5 grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <label className="text-xs font-bold text-[#0F1E17] dark:text-white">
              Analisis Mutu &amp; Rekomendasi (Dapat Diedit)
            </label>
            <button
              type="button"
              onClick={() => setAnalisisText((analytics.narasi || []).join('\n'))}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[#DCE7DF] dark:border-[#1E3129] text-[11px] font-semibold text-[#55695E] hover:text-[#15803D] cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" />
              Reset Otomatis
            </button>
          </div>
          <textarea
            rows={5}
            value={analisisText}
            onChange={(e) => setAnalisisText(e.target.value)}
            placeholder="Ketik analisis mutu & rekomendasi (1 baris = 1 poin)..."
            className="w-full px-3 py-2 rounded-xl bg-[#F6FAF7] dark:bg-[#0B1410] border border-[#DCE7DF] dark:border-[#1E3129] text-xs text-[#0F1E17] dark:text-white leading-relaxed focus:outline-none focus:ring-2 focus:ring-[#15803D]/25"
          />
          <p className="text-[11px] text-[#55695E] dark:text-[#9BB2A5]">
            Setiap baris menjadi 1 poin pada pratinjau &amp; hasil unduhan PDF A4 serta Slide 8 PPTX.
          </p>
        </div>

        <div className="space-y-3">
          <p className="text-xs font-bold text-[#0F1E17] dark:text-white">
            Penandatangan Resmi (Dapat Diedit)
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
            <div className="space-y-1.5 rounded-xl bg-[#F6FAF7] dark:bg-[#0B1410] border border-[#DCE7DF] dark:border-[#1E3129] p-3">
              <span className="text-[10px] font-bold uppercase tracking-wider text-[#55695E]">Mengetahui</span>
              <input
                value={sigMengetahuiJabatan}
                onChange={(e) => setSigMengetahuiJabatan(e.target.value)}
                placeholder="Jabatan"
                className="w-full px-2.5 py-1.5 rounded-lg bg-white dark:bg-[#111D18] border border-[#DCE7DF] dark:border-[#1E3129] text-xs"
              />
              <input
                value={sigMengetahuiNama}
                onChange={(e) => setSigMengetahuiNama(e.target.value)}
                placeholder="Nama Pejabat"
                className="w-full px-2.5 py-1.5 rounded-lg bg-white dark:bg-[#111D18] border border-[#DCE7DF] dark:border-[#1E3129] text-xs font-semibold"
              />
              <input
                value={sigMengetahuiNip}
                onChange={(e) => setSigMengetahuiNip(e.target.value)}
                placeholder="NIP"
                className="w-full px-2.5 py-1.5 rounded-lg bg-white dark:bg-[#111D18] border border-[#DCE7DF] dark:border-[#1E3129] text-xs font-mono"
              />
            </div>

            <div className="space-y-1.5 rounded-xl bg-[#F6FAF7] dark:bg-[#0B1410] border border-[#DCE7DF] dark:border-[#1E3129] p-3">
              <span className="text-[10px] font-bold uppercase tracking-wider text-[#55695E]">Pembuat / Kepala Unit</span>
              <input
                value={sigPembuatJabatan}
                onChange={(e) => setSigPembuatJabatan(e.target.value)}
                placeholder="Jabatan"
                className="w-full px-2.5 py-1.5 rounded-lg bg-white dark:bg-[#111D18] border border-[#DCE7DF] dark:border-[#1E3129] text-xs"
              />
              <input
                value={sigPembuatNama}
                onChange={(e) => setSigPembuatNama(e.target.value)}
                placeholder="Nama Kepala Unit"
                className="w-full px-2.5 py-1.5 rounded-lg bg-white dark:bg-[#111D18] border border-[#DCE7DF] dark:border-[#1E3129] text-xs font-semibold"
              />
              <input
                value={sigPembuatNip}
                onChange={(e) => setSigPembuatNip(e.target.value)}
                placeholder="NIP (opsional)"
                className="w-full px-2.5 py-1.5 rounded-lg bg-white dark:bg-[#111D18] border border-[#DCE7DF] dark:border-[#1E3129] text-xs font-mono"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Preview Area */}
      {previewMode === 'pdf' ? (
        <div className="rounded-2xl bg-[#E8EFEA] dark:bg-[#0B1410] border border-[#DCE7DF] dark:border-[#1E3129] p-4 sm:p-6 overflow-x-auto">
          <div className="max-w-[794px] mx-auto bg-white text-slate-900 rounded-lg border border-slate-200 shadow-sm p-6 sm:p-10 space-y-5">
            {/* Kop RSUD */}
            <div className="text-center border-b-2 border-[#15803D] pb-3">
              <p className="text-[11px] font-bold tracking-wider text-[#15803D]">
                PEMERINTAH KABUPATEN KARAWANG
              </p>
              <h3 className="text-base sm:text-lg font-extrabold tracking-tight text-slate-900">
                RSUD RENGASDENGKLOK — INSTALASI RADIOLOGI
              </h3>
              <p className="text-[11px] text-slate-500">
                Jl. Raya Rengasdengklok, Kabupaten Karawang, Jawa Barat
              </p>
            </div>

            <div className="text-center space-y-0.5">
              <h4 className="text-sm font-bold text-slate-900">
                LAPORAN UTILITAS &amp; EVALUASI INDIKATOR MUTU UNIT RADIOLOGI
              </h4>
              <p className="text-xs text-slate-600">Periode: {periodLabel}</p>
              <p className="text-[10px] text-slate-500">
                Dokumen hanya memuat statistik agregat tanpa identitas pasien (patuh UU PDP)
              </p>
            </div>

            {/* KPI Table */}
            <table className="w-full text-xs border-collapse border border-slate-200">
              <thead>
                <tr className="bg-[#15803D] text-white">
                  <th className="py-2 px-3 text-left">Indikator Utama</th>
                  <th className="py-2 px-3 text-left">Capaian</th>
                  <th className="py-2 px-3 text-left">Target</th>
                  <th className="py-2 px-3 text-center">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                <tr>
                  <td className="py-2 px-3 font-medium">Total Kunjungan Pemeriksaan</td>
                  <td className="py-2 px-3 font-mono font-bold">{kpi.totalKunjungan} Pasien</td>
                  <td className="py-2 px-3">Terdata 100%</td>
                  <td className="py-2 px-3 text-center font-bold text-[#15803D]">AKTIF</td>
                </tr>
                <tr>
                  <td className="py-2 px-3 font-medium">Waktu Tunggu Thorax (&le;{targets.thoraxMaxMinutes} mnt)</td>
                  <td className="py-2 px-3 font-mono font-bold">
                    {formatPct(kpi.capaianThorax)} ({kpi.thoraxSesuai}/{kpi.thoraxTotal})
                  </td>
                  <td className="py-2 px-3">&ge; {targets.thoraxTargetPercent}%</td>
                  <td className={`py-2 px-3 text-center font-bold ${kpi.thoraxStatus === 'TERCAPAI' ? 'text-[#1D4ED8]' : 'text-[#DC2626]'}`}>
                    {kpi.thoraxStatus}
                  </td>
                </tr>
                <tr>
                  <td className="py-2 px-3 font-medium">Angka Reject Film</td>
                  <td className="py-2 px-3 font-mono font-bold">
                    {formatPct(kpi.angkaReject)} ({kpi.totalFilmReject} lbr)
                  </td>
                  <td className="py-2 px-3">&le; {targets.rejectMaxPercent}%</td>
                  <td className={`py-2 px-3 text-center font-bold ${kpi.rejectStatus === 'TERCAPAI' ? 'text-[#1D4ED8]' : 'text-[#DC2626]'}`}>
                    {kpi.rejectStatus}
                  </td>
                </tr>
                <tr>
                  <td className="py-2 px-3 font-medium">Antrean Ekspertise Sp.Rad</td>
                  <td className="py-2 px-3 font-mono font-bold">{kpi.menungguVerifikasi} Pemeriksaan</td>
                  <td className="py-2 px-3">Pemantauan Aktif</td>
                  <td className="py-2 px-3 text-center font-bold text-slate-700">
                    {kpi.menungguVerifikasi === 0 ? 'TERCAPAI' : 'PROSES'}
                  </td>
                </tr>
                <tr className="bg-emerald-50/70">
                  <td className="py-2 px-3 font-semibold text-[#064E3B]">Total Pendapatan (Perda 2025)</td>
                  <td className="py-2 px-3 font-mono font-bold text-[#065F46]">{formatRupiah(totalRev)}</td>
                  <td className="py-2 px-3">Rata-rata {formatRupiah(kpi.rataTarif || 0)}/tind.</td>
                  <td className="py-2 px-3 text-center font-bold text-[#065F46]">PERDA 2025</td>
                </tr>
              </tbody>
            </table>

            {/* Asal & Jaminan */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <table className="w-full text-[11px] border-collapse border border-slate-200">
                <thead>
                  <tr className="bg-[#064E3B] text-white">
                    <th className="py-1.5 px-2.5 text-left">Asal Pasien</th>
                    <th className="py-1.5 px-2 text-right">Jml</th>
                    <th className="py-1.5 px-2 text-right">%</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {Object.entries(analytics.byAsal || {}).length ? (
                    Object.entries(analytics.byAsal).map(([k, v]) => (
                      <tr key={k}>
                        <td className="py-1 px-2.5">{k}</td>
                        <td className="py-1 px-2 text-right font-mono">{v}</td>
                        <td className="py-1 px-2 text-right font-mono">{((v / tot) * 100).toFixed(1)}%</td>
                      </tr>
                    ))
                  ) : (
                    <tr><td colSpan={3} className="py-2 px-2.5 text-center text-slate-400">Belum ada data</td></tr>
                  )}
                </tbody>
              </table>

              <table className="w-full text-[11px] border-collapse border border-slate-200">
                <thead>
                  <tr className="bg-slate-800 text-white">
                    <th className="py-1.5 px-2.5 text-left">Jenis Jaminan</th>
                    <th className="py-1.5 px-2 text-right">Jml</th>
                    <th className="py-1.5 px-2 text-right">%</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {Object.entries(analytics.byJaminan || {}).length ? (
                    Object.entries(analytics.byJaminan).map(([k, v]) => (
                      <tr key={k}>
                        <td className="py-1 px-2.5">{k}</td>
                        <td className="py-1 px-2 text-right font-mono">{v}</td>
                        <td className="py-1 px-2 text-right font-mono">{((v / tot) * 100).toFixed(1)}%</td>
                      </tr>
                    ))
                  ) : (
                    <tr><td colSpan={3} className="py-2 px-2.5 text-center text-slate-400">Belum ada data</td></tr>
                  )}
                </tbody>
              </table>
            </div>

            {/* Top 15 Exams */}
            <table className="w-full text-[11px] border-collapse border border-slate-200">
              <thead>
                <tr className="bg-[#15803D] text-white">
                  <th className="py-1.5 px-2 text-center w-10">No</th>
                  <th className="py-1.5 px-2.5 text-left">Jenis Pemeriksaan Aktif (Top 15)</th>
                  <th className="py-1.5 px-2.5 text-right w-20">Jumlah</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {analytics.allActiveExams.length ? (
                  analytics.allActiveExams.slice(0, 15).map((ex, i) => (
                    <tr key={ex.nama}>
                      <td className="py-1 px-2 text-center font-mono">{i + 1}</td>
                      <td className="py-1 px-2.5">{ex.nama}</td>
                      <td className="py-1 px-2.5 text-right font-mono font-bold">{ex.jumlah}</td>
                    </tr>
                  ))
                ) : (
                  <tr><td colSpan={3} className="py-2.5 text-center text-slate-400">Belum ada pemeriksaan pada periode ini</td></tr>
                )}
              </tbody>
            </table>

            {/* Narasi */}
            <div className="space-y-1.5 pt-1">
              <p className="text-xs font-bold text-[#064E3B]">Narasi Analisis Mutu &amp; Rekomendasi:</p>
              <ul className="list-disc pl-5 space-y-1 text-[11px] text-slate-700 leading-relaxed">
                {activeAnalisisLines.map((n, i) => (
                  <li key={i}>{n}</li>
                ))}
              </ul>
            </div>

            {/* Signature */}
            <div className="grid grid-cols-2 gap-6 pt-8 text-center text-[11px]">
              <div>
                <p>Mengetahui,</p>
                <p className="font-bold">{currentSignatories.mengetahuiJabatan}</p>
                <div className="h-12" />
                <p className="font-bold">{currentSignatories.mengetahuiNama}</p>
                {currentSignatories.mengetahuiNip && (
                  <p className="text-[10px] text-slate-600 font-mono">{currentSignatories.mengetahuiNip}</p>
                )}
              </div>
              <div>
                <p>Karawang, {todayDmy}</p>
                <p className="font-bold">{currentSignatories.pembuatJabatan}</p>
                <div className="h-12" />
                <p className="font-bold">{currentSignatories.pembuatNama}</p>
                {currentSignatories.pembuatNip && (
                  <p className="text-[10px] text-slate-600 font-mono">{currentSignatories.pembuatNip}</p>
                )}
              </div>
            </div>
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          {/* Slide Selector */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              {[1, 2, 3, 4, 5, 6, 7, 8].map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => setSlideIdx(n)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold font-mono cursor-pointer transition-colors ${
                    slideIdx === n
                      ? 'bg-[#064E3B] dark:bg-[#15803D] text-white'
                      : 'bg-white dark:bg-[#111D18] border border-[#DCE7DF] dark:border-[#1E3129] text-[#55695E] dark:text-[#9BB2A5]'
                  }`}
                >
                  Slide {n}
                </button>
              ))}
            </div>
            <div className="inline-flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setSlideIdx((s) => Math.max(1, s - 1))}
                disabled={slideIdx === 1}
                className="p-1.5 rounded-lg bg-white dark:bg-[#111D18] border border-[#DCE7DF] dark:border-[#1E3129] disabled:opacity-40 cursor-pointer"
                aria-label="Slide sebelumnya"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setSlideIdx((s) => Math.min(8, s + 1))}
                disabled={slideIdx === 8}
                className="p-1.5 rounded-lg bg-white dark:bg-[#111D18] border border-[#DCE7DF] dark:border-[#1E3129] disabled:opacity-40 cursor-pointer"
                aria-label="Slide berikutnya"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* 16:9 Slide Canvas */}
          <div className="rounded-2xl overflow-hidden border border-[#DCE7DF] dark:border-[#1E3129] bg-white aspect-[16/9] max-w-[960px] mx-auto flex flex-col shadow-sm">
            {slideIdx === 1 ? (
              <div className="flex-1 bg-[#065239] text-white p-8 sm:p-12 flex flex-col justify-between">
                <p className="text-xs font-bold tracking-widest text-emerald-200">
                  PEMERINTAH KABUPATEN KARAWANG
                </p>
                <div className="space-y-2">
                  <h3 className="text-2xl sm:text-4xl font-extrabold leading-tight">
                    LAPORAN UTILITAS &amp; EVALUASI MUTU
                  </h3>
                  <p className="text-base sm:text-2xl font-bold text-emerald-200">
                    INSTALASI RADIOLOGI RSUD RENGASDENGKLOK
                  </p>
                  <p className="text-xs sm:text-sm text-emerald-100 pt-2">
                    Periode: {periodLabel}
                  </p>
                </div>
                <p className="text-[11px] sm:text-xs text-emerald-200">
                  Disusun oleh: {currentSignatories.pembuatNama} · Data Agregat (Patuh UU PDP)
                </p>
              </div>
            ) : (
              <>
                <div className="bg-[#065F46] text-white px-6 py-3.5 flex items-center justify-between gap-2 shrink-0">
                  <div>
                    <p className="text-[10px] text-emerald-200">
                      Instalasi Radiologi RSUD Rengasdengklok · {periodLabel}
                    </p>
                    <h4 className="text-sm sm:text-lg font-bold">
                      {slideIdx === 2 && '2. Ringkasan 4 KPI Utama'}
                      {slideIdx === 3 && '3. Profil Pasien (Asal & Jenis Jaminan)'}
                      {slideIdx === 4 && '4. Demografi & Beban Kerja Shift'}
                      {slideIdx === 5 && '5. Top 10 Jenis Pemeriksaan Radiologi'}
                      {slideIdx === 6 && `6. Mutu 1: Waktu Tunggu Thorax ${annualYear} (Target >=${targets.thoraxTargetPercent}%)`}
                      {slideIdx === 7 && `7. Mutu 2: Angka Reject Film ${annualYear} (Target <=${targets.rejectMaxPercent}%)`}
                      {slideIdx === 8 && '8. Analisis Mutu & Rekomendasi Tindak Lanjut'}
                    </h4>
                  </div>
                  <span className="text-xs font-mono text-emerald-100 whitespace-nowrap">
                    Slide {slideIdx} / 8
                  </span>
                </div>

                <div className="flex-1 p-5 sm:p-8 text-slate-900 overflow-y-auto">
                  {slideIdx === 2 && (
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-3.5 h-full content-center">
                      {[
                        ['Total Kunjungan', `${kpi.totalKunjungan}`, 'Pemeriksaan radiologi'],
                        [`Waktu Tunggu Thorax (<=${targets.thoraxMaxMinutes} mnt)`, formatPct(kpi.capaianThorax), `${kpi.thoraxStatus} · Target >=${targets.thoraxTargetPercent}%`],
                        ['Angka Reject Film', formatPct(kpi.angkaReject), `${kpi.rejectStatus} · Target <=${targets.rejectMaxPercent}%`],
                        ['Antrean Ekspertise', `${kpi.menungguVerifikasi}`, 'Menunggu bacaan Sp.Rad'],
                        ['Total Pendapatan', formatRupiah(totalRev), `Rata-rata ${formatRupiah(kpi.rataTarif || 0)}/tind.`],
                      ].map(([lbl, val, sub]) => (
                        <div key={lbl} className="rounded-xl bg-[#F6FAF7] border border-[#CBE0D3] p-4">
                          <p className="text-[11px] text-slate-600">{lbl}</p>
                          <p className="text-xl sm:text-2xl font-extrabold font-mono text-[#064E3B] mt-1.5">{val}</p>
                          <p className="text-[11px] font-bold text-[#15803D] mt-1">{sub}</p>
                        </div>
                      ))}
                    </div>
                  )}

                  {slideIdx === 3 && (
                    <div className="grid grid-cols-2 gap-6 text-xs sm:text-sm">
                      <div>
                        <p className="font-bold text-[#065F46] mb-2">Asal Pasien</p>
                        <div className="space-y-1">
                          {Object.entries(analytics.byAsal || {}).map(([k, v]) => (
                            <div key={k} className="flex justify-between border-b border-slate-100 py-1">
                              <span>{k}</span>
                              <span className="font-mono font-bold">{v}</span>
                            </div>
                          ))}
                        </div>
                      </div>
                      <div>
                        <p className="font-bold text-[#065F46] mb-2">Jenis Jaminan</p>
                        <div className="space-y-1">
                          {Object.entries(analytics.byJaminan || {}).map(([k, v]) => (
                            <div key={k} className="flex justify-between border-b border-slate-100 py-1">
                              <span>{k}</span>
                              <span className="font-mono font-bold">{v}</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>
                  )}

                  {slideIdx === 4 && (
                    <div className="grid grid-cols-3 gap-5 text-xs sm:text-sm">
                      {[
                        ['Beban SIF', analytics.byShift],
                        ['Kategori Usia', analytics.byUsia],
                        ['Jenis Kelamin', analytics.byGender],
                      ].map(([title, data]) => (
                        <div key={title as string}>
                          <p className="font-bold text-[#065F46] mb-2">{title as string}</p>
                          <div className="space-y-1.5">
                            {Object.entries((data as Record<string, number>) || {}).map(([k, v]) => (
                              <div key={k} className="flex justify-between border-b border-slate-100 py-1">
                                <span>{k}</span>
                                <span className="font-mono font-bold">
                                  {v} ({((v / tot) * 100).toFixed(0)}%)
                                </span>
                              </div>
                            ))}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  {slideIdx === 5 && (
                    <table className="w-full text-xs border-collapse border border-slate-200">
                      <thead>
                        <tr className="bg-[#065F46] text-white">
                          <th className="py-1.5 px-2 text-center w-10">No</th>
                          <th className="py-1.5 px-3 text-left">Nama Pemeriksaan</th>
                          <th className="py-1.5 px-3 text-right w-20">Jumlah</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200">
                        {(analytics.top10Exams || []).map((ex, i) => (
                          <tr key={ex.nama}>
                            <td className="py-1 px-2 text-center font-mono">{i + 1}</td>
                            <td className="py-1 px-3">{ex.nama}</td>
                            <td className="py-1 px-3 text-right font-mono font-bold">{ex.jumlah}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}

                  {slideIdx === 6 && (
                    <table className="w-full text-[11px] border-collapse border border-slate-200">
                      <thead>
                        <tr className="bg-[#1D4ED8] text-white">
                          <th className="py-1.5 px-2 text-left">Bulan</th>
                          <th className="py-1.5 px-2 text-center">Sesuai/Total</th>
                          <th className="py-1.5 px-2 text-right">Capaian</th>
                          <th className="py-1.5 px-2 text-center">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200 font-mono">
                        {monthlyBreakdown.map((m) => (
                          <tr key={m.bulanKey}>
                            <td className="py-1 px-2 font-sans">{m.shortLabel}</td>
                            <td className="py-1 px-2 text-center">{m.thoraxSesuai}/{m.thoraxTotal}</td>
                            <td className="py-1 px-2 text-right font-bold">{formatPct(m.capaianThorax)}</td>
                            <td className={`py-1 px-2 text-center font-sans font-bold text-white ${m.thoraxStatus === 'TERCAPAI' ? 'bg-[#1D4ED8]' : 'bg-[#DC2626]'}`}>
                              {m.thoraxStatus}
                            </td>
                          </tr>
                        ))}
                        <tr className="font-bold bg-slate-100">
                          <td className="py-1 px-2 font-sans">TOTAL</td>
                          <td className="py-1 px-2 text-center">{annualQualitySummary.thoraxSesuai}/{annualQualitySummary.thoraxTotal}</td>
                          <td className="py-1 px-2 text-right">{formatPct(annualQualitySummary.capaianThorax)}</td>
                          <td className={`py-1 px-2 text-center font-sans text-white ${annualQualitySummary.thoraxStatus === 'TERCAPAI' ? 'bg-[#1D4ED8]' : 'bg-[#DC2626]'}`}>
                            {annualQualitySummary.thoraxStatus}
                          </td>
                        </tr>
                      </tbody>
                    </table>
                  )}

                  {slideIdx === 7 && (
                    <table className="w-full text-[11px] border-collapse border border-slate-200">
                      <thead>
                        <tr className="bg-[#065F46] text-white">
                          <th className="py-1.5 px-2 text-left">Bulan</th>
                          <th className="py-1.5 px-2 text-center">Reject/Total</th>
                          <th className="py-1.5 px-2 text-right">Angka Reject</th>
                          <th className="py-1.5 px-2 text-center">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200 font-mono">
                        {monthlyBreakdown.map((m) => (
                          <tr key={m.bulanKey}>
                            <td className="py-1 px-2 font-sans">{m.shortLabel}</td>
                            <td className="py-1 px-2 text-center">{m.filmReject}/{m.filmTotal}</td>
                            <td className="py-1 px-2 text-right font-bold">{formatPct(m.angkaReject)}</td>
                            <td className={`py-1 px-2 text-center font-sans font-bold text-white ${m.rejectStatus === 'TERCAPAI' ? 'bg-[#1D4ED8]' : 'bg-[#DC2626]'}`}>
                              {m.rejectStatus}
                            </td>
                          </tr>
                        ))}
                        <tr className="font-bold bg-slate-100">
                          <td className="py-1 px-2 font-sans">TOTAL</td>
                          <td className="py-1 px-2 text-center">{annualQualitySummary.filmReject}/{annualQualitySummary.filmTotal}</td>
                          <td className="py-1 px-2 text-right">{formatPct(annualQualitySummary.angkaReject)}</td>
                          <td className={`py-1 px-2 text-center font-sans text-white ${annualQualitySummary.rejectStatus === 'TERCAPAI' ? 'bg-[#1D4ED8]' : 'bg-[#DC2626]'}`}>
                            {annualQualitySummary.rejectStatus}
                          </td>
                        </tr>
                      </tbody>
                    </table>
                  )}

                  {slideIdx === 8 && (
                    <ol className="list-decimal pl-5 space-y-3 text-sm text-slate-800 leading-relaxed">
                      {activeAnalisisLines.map((n, i) => (
                        <li key={i}>{n}</li>
                      ))}
                    </ol>
                  )}
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* Report Generation History */}
      <section className="rounded-2xl bg-white dark:bg-[#111D18] border border-[#DCE7DF] dark:border-[#1E3129] overflow-hidden">
        <div className="px-5 py-3.5 border-b border-[#DCE7DF] dark:border-[#1E3129]">
          <h4 className="text-sm font-bold text-[#0F1E17] dark:text-white">
            Riwayat Generate Laporan Radiologi
          </h4>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs border-collapse">
            <thead>
              <tr className="bg-[#F6FAF7] dark:bg-[#0D1713] border-b border-[#DCE7DF] dark:border-[#1E3129] text-[10px] font-bold uppercase tracking-wider text-[#55695E] dark:text-[#9BB2A5]">
                <th className="py-2.5 px-4 text-left">Waktu</th>
                <th className="py-2.5 px-4 text-left">Format</th>
                <th className="py-2.5 px-4 text-left">Periode</th>
                <th className="py-2.5 px-4 text-right">Pasien</th>
                <th className="py-2.5 px-4 text-right">Thorax %</th>
                <th className="py-2.5 px-4 text-right">Reject %</th>
                <th className="py-2.5 px-4 text-left">Pembuat</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EEF3F0] dark:divide-[#1D2F27]">
              {radLogs.length > 0 ? (
                radLogs.map((l) => (
                  <tr key={l.id} className="hover:bg-[#F7FAF8] dark:hover:bg-[#15241D]">
                    <td className="py-2 px-4 font-mono text-[#55695E] dark:text-[#9BB2A5] whitespace-nowrap">{l.timestamp}</td>
                    <td className="py-2 px-4 font-bold text-[#15803D] dark:text-[#34D399]">{l.format}</td>
                    <td className="py-2 px-4 text-[#0F1E17] dark:text-white">{l.periodeLabel}</td>
                    <td className="py-2 px-4 text-right font-mono">{l.totalPasien}</td>
                    <td className="py-2 px-4 text-right font-mono">{formatPct(l.capaianMutu)}</td>
                    <td className="py-2 px-4 text-right font-mono">{formatPct(l.angkaReject)}</td>
                    <td className="py-2 px-4 text-[#0F1E17] dark:text-white">{l.pembuat}</td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={7} className="py-6 text-center text-[#55695E] dark:text-[#9BB2A5]">
                    Belum ada riwayat unduh laporan Radiologi.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

/* ============================================================================
 * 2. PANEL MASTER DATA RADIOLOGI & TARGET MUTU
 * ============================================================================ */

type MasterSubTab = 'doctor' | 'staff' | 'exam' | 'modality' | 'targets';

interface RadiologiMasterPanelProps {
  master: MasterDataBundle;
  targets: QualityTargets;
  onMasterUpdated: (m: MasterDataBundle) => void;
  onTargetsUpdated: (t: QualityTargets) => void;
  onToast: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

export function RadiologiMasterPanel({
  master,
  targets,
  onMasterUpdated,
  onTargetsUpdated,
  onToast,
}: RadiologiMasterPanelProps) {
  const [subTab, setSubTab] = useState<MasterSubTab>('doctor');
  const [query, setQuery] = useState('');
  const [saving, setSaving] = useState(false);

  // Doctor form
  const [docForm, setDocForm] = useState({ id: '', nama: '', nipSip: '', spesialisasi: 'Radiologi', kontak: '', jadwal: 'On-Call & Ekspertise 24 Jam' });
  // Staff (Radiografer) form
  const [stfForm, setStfForm] = useState({ id: '', nama: '', nipStr: '', jabatan: 'Radiografer Pelaksana', kontak: '', jadwal: 'Rotasi SIF 1-3' });
  // Exam form (+ Perda 2025 tarif & kelompok)
  const [examForm, setExamForm] = useState({
    kode: '',
    nama: '',
    modalitas: 'Digital Radiografi X-Ray',
    isThorax: false,
    tarifRp: '',
    kelompokTarif: '',
  });
  const [kelompokFilter, setKelompokFilter] = useState('ALL');
  const [syncingPerda, setSyncingPerda] = useState(false);
  // Modality form
  const [modForm, setModForm] = useState({ kode: '', nama: '', ruangan: 'Instalasi Radiologi' });
  // Target form
  const [targetForm, setTargetForm] = useState({
    thoraxMaxMinutes: String(targets.thoraxMaxMinutes),
    thoraxTargetPercent: String(targets.thoraxTargetPercent),
    rejectMaxPercent: String(targets.rejectMaxPercent),
  });

  // In-app delete confirmation (never window.confirm)
  const [deleteTarget, setDeleteTarget] = useState<{ kind: 'doctor' | 'staff' | 'exam' | 'modality'; id: string; label: string } | null>(null);

  const q = query.trim().toLowerCase();

  const radDoctors = useMemo(
    () =>
      master.dokterList.filter(
        (d) => !q || d.nama.toLowerCase().includes(q) || d.spesialisasi.toLowerCase().includes(q)
      ),
    [master.dokterList, q]
  );

  const radStaff = useMemo(
    () =>
      master.staffList
        .filter((s) => s.unitCode === 'RAD')
        .filter((s) => !q || s.nama.toLowerCase().includes(q) || s.jabatan.toLowerCase().includes(q)),
    [master.staffList, q]
  );

  const radExams = useMemo(
    () =>
      master.pemeriksaan
        .filter((e) => e.unitCode === 'RAD')
        .filter((e) => kelompokFilter === 'ALL' || (e.kelompokTarif || '') === kelompokFilter)
        .filter(
          (e) =>
            !q ||
            e.nama.toLowerCase().includes(q) ||
            e.modalitas.toLowerCase().includes(q) ||
            e.kode.toLowerCase().includes(q) ||
            (e.kelompokTarif || '').toLowerCase().includes(q)
        ),
    [master.pemeriksaan, kelompokFilter, q]
  );

  const handleSyncPerda2025 = async () => {
    setSyncingPerda(true);
    try {
      const res = await apiFetch<{
        master: MasterDataBundle;
        added: number;
        updated: number;
        totalRadExams: number;
      }>('/api/radiologi/sync-perda-2025', { method: 'POST' });
      onMasterUpdated(res.master);
      onToast(
        `Sync Perda 2025 selesai: +${res.added} baru, ${res.updated} diperbarui (total ${res.totalRadExams} tindakan RAD).`,
        'success'
      );
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Gagal sinkronisasi katalog Perda 2025.', 'error');
    } finally {
      setSyncingPerda(false);
    }
  };

  const radModalities = useMemo(
    () =>
      master.modalitasList
        .filter((m) => m.unitCode === 'RAD')
        .filter((m) => !q || m.nama.toLowerCase().includes(q) || m.ruangan.toLowerCase().includes(q)),
    [master.modalitasList, q]
  );

  const totalRadExams = master.pemeriksaan.filter((e) => e.unitCode === 'RAD').length;
  const totalRadStaff = master.staffList.filter((s) => s.unitCode === 'RAD').length;
  const totalRadMod = master.modalitasList.filter((m) => m.unitCode === 'RAD').length;

  const submitMaster = async (kind: 'doctor' | 'staff' | 'exam' | 'modality', payload: Record<string, unknown>, onReset: () => void) => {
    setSaving(true);
    try {
      const res = await apiFetch<{ master: MasterDataBundle }>(`/api/masters/${kind}`, {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      onMasterUpdated(res.master);
      onReset();
      onToast('Data master Radiologi berhasil disimpan.', 'success');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Gagal menyimpan data master.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setSaving(true);
    try {
      const res = await apiFetch<{ master: MasterDataBundle }>(
        `/api/masters/${deleteTarget.kind}/${encodeURIComponent(deleteTarget.id)}`,
        { method: 'DELETE' }
      );
      onMasterUpdated(res.master);
      onToast(`${deleteTarget.label} berhasil dihapus.`, 'success');
      setDeleteTarget(null);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Gagal menghapus data master.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const saveTargets = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await apiFetch<{ targets: QualityTargets }>('/api/targets', {
        method: 'PUT',
        body: JSON.stringify({
          thoraxMaxMinutes: Number(targetForm.thoraxMaxMinutes),
          thoraxTargetPercent: Number(targetForm.thoraxTargetPercent),
          rejectMaxPercent: Number(targetForm.rejectMaxPercent),
        }),
      });
      onTargetsUpdated(res.targets);
      onToast('Target mutu Radiologi berhasil diperbarui.', 'success');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Gagal memperbarui target mutu.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const inputCls =
    'px-3 py-2 rounded-xl bg-[#F6FAF7] dark:bg-[#0B1410] border border-[#DCE7DF] dark:border-[#1E3129] text-xs text-[#0F1E17] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#15803D]/25';

  return (
    <div className="space-y-5">
      {/* Sub-tabs */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1 p-1 rounded-xl bg-white dark:bg-[#111D18] border border-[#DCE7DF] dark:border-[#1E3129]">
          {(
            [
              ['doctor', `Dokter DPJP (${master.dokterList.length})`],
              ['staff', `Radiografer (${totalRadStaff})`],
              ['exam', `Pemeriksaan (${totalRadExams})`],
              ['modality', `Modalitas (${totalRadMod})`],
              ['targets', 'Target Mutu & Rekap'],
            ] as const
          ).map(([k, lbl]) => (
            <button
              key={k}
              type="button"
              onClick={() => {
                setSubTab(k);
                setQuery('');
              }}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap transition-colors ${
                subTab === k
                  ? 'bg-[#E8F5EC] dark:bg-[#163125] text-[#15803D] dark:text-[#34D399]'
                  : 'text-[#55695E] dark:text-[#9BB2A5] hover:text-[#0F1E17] dark:hover:text-white'
              }`}
            >
              {lbl}
            </button>
          ))}
        </div>

        {subTab !== 'targets' && (
          <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-white dark:bg-[#111D18] border border-[#DCE7DF] dark:border-[#1E3129] sm:w-64">
            <Search className="w-3.5 h-3.5 text-[#55695E] shrink-0" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Cari data master..."
              className="w-full bg-transparent text-xs text-[#0F1E17] dark:text-white focus:outline-none"
            />
          </div>
        )}
      </div>

      {/* Doctor Tab */}
      {subTab === 'doctor' && (
        <div className="space-y-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void submitMaster('doctor', { ...docForm, id: docForm.id || undefined }, () =>
                setDocForm({ id: '', nama: '', nipSip: '', spesialisasi: 'Radiologi', kontak: '', jadwal: 'On-Call & Ekspertise 24 Jam' })
              );
            }}
            className="rounded-2xl bg-white dark:bg-[#111D18] border border-[#DCE7DF] dark:border-[#1E3129] p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2.5 items-end"
          >
            <input className={`${inputCls} lg:col-span-2`} required placeholder="Nama Dokter DPJP *" value={docForm.nama} onChange={(e) => setDocForm((f) => ({ ...f, nama: e.target.value }))} />
            <input className={inputCls} placeholder="Spesialisasi" value={docForm.spesialisasi} onChange={(e) => setDocForm((f) => ({ ...f, spesialisasi: e.target.value }))} />
            <input className={inputCls} placeholder="NIP / SIP" value={docForm.nipSip} onChange={(e) => setDocForm((f) => ({ ...f, nipSip: e.target.value }))} />
            <input className={inputCls} placeholder="Jadwal / Kontak" value={docForm.jadwal} onChange={(e) => setDocForm((f) => ({ ...f, jadwal: e.target.value }))} />
            <div className="flex gap-1.5">
              <button type="submit" disabled={saving} className="flex-1 inline-flex items-center justify-center gap-1 px-3 py-2 rounded-xl bg-[#064E3B] dark:bg-[#15803D] text-white text-xs font-bold cursor-pointer whitespace-nowrap disabled:opacity-60">
                <Plus className="w-3.5 h-3.5" />
                {docForm.id ? 'Simpan' : 'Tambah'}
              </button>
              {docForm.id && (
                <button type="button" onClick={() => setDocForm({ id: '', nama: '', nipSip: '', spesialisasi: 'Radiologi', kontak: '', jadwal: 'On-Call & Ekspertise 24 Jam' })} className="px-2.5 py-2 rounded-xl border border-[#DCE7DF] dark:border-[#1E3129] text-xs cursor-pointer">
                  Batal
                </button>
              )}
            </div>
          </form>

          <div className="rounded-2xl bg-white dark:bg-[#111D18] border border-[#DCE7DF] dark:border-[#1E3129] overflow-x-auto">
            <table className="w-full text-xs border-collapse">
              <thead>
                <tr className="bg-[#F6FAF7] dark:bg-[#0D1713] border-b border-[#DCE7DF] dark:border-[#1E3129] text-[10px] font-bold uppercase tracking-wider text-[#55695E] dark:text-[#9BB2A5]">
                  <th className="py-2.5 px-4 text-left">ID</th>
                  <th className="py-2.5 px-4 text-left">Nama Dokter</th>
                  <th className="py-2.5 px-4 text-left">Spesialisasi</th>
                  <th className="py-2.5 px-4 text-left">NIP / SIP</th>
                  <th className="py-2.5 px-4 text-left">Jadwal</th>
                  <th className="py-2.5 px-4 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EEF3F0] dark:divide-[#1D2F27]">
                {radDoctors.map((d) => (
                  <tr key={d.id} className="hover:bg-[#F7FAF8] dark:hover:bg-[#15241D]">
                    <td className="py-2 px-4 font-mono text-[#55695E]">{d.id}</td>
                    <td className="py-2 px-4 font-semibold text-[#0F1E17] dark:text-white">{d.nama}</td>
                    <td className="py-2 px-4">{d.spesialisasi}</td>
                    <td className="py-2 px-4 font-mono text-[11px] text-[#55695E]">{d.nipSip || '-'}</td>
                    <td className="py-2 px-4 text-[#55695E] dark:text-[#9BB2A5]">{d.jadwal || '-'}</td>
                    <td className="py-2 px-4 text-right whitespace-nowrap">
                      <button type="button" onClick={() => setDocForm({ id: d.id, nama: d.nama, nipSip: d.nipSip, spesialisasi: d.spesialisasi, kontak: d.kontak, jadwal: d.jadwal })} className="p-1.5 rounded-lg hover:bg-[#E8F5EC] dark:hover:bg-[#163125] text-[#55695E] hover:text-[#15803D] cursor-pointer" title="Edit">
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button type="button" onClick={() => setDeleteTarget({ kind: 'doctor', id: d.id, label: d.nama })} className="p-1.5 rounded-lg hover:bg-red-50 dark:hover:bg-red-950/40 text-[#55695E] hover:text-red-600 cursor-pointer" title="Hapus">
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Staff (Radiografer) Tab */}
      {subTab === 'staff' && (
        <div className="space-y-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void submitMaster('staff', { ...stfForm, id: stfForm.id || undefined, unitCode: 'RAD' }, () =>
                setStfForm({ id: '', nama: '', nipStr: '', jabatan: 'Radiografer Pelaksana', kontak: '', jadwal: 'Rotasi SIF 1-3' })
              );
            }}
            className="rounded-2xl bg-white dark:bg-[#111D18] border border-[#DCE7DF] dark:border-[#1E3129] p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2.5 items-end"
          >
            <input className={`${inputCls} lg:col-span-2`} required placeholder="Nama Radiografer *" value={stfForm.nama} onChange={(e) => setStfForm((f) => ({ ...f, nama: e.target.value }))} />
            <input className={inputCls} placeholder="Jabatan" value={stfForm.jabatan} onChange={(e) => setStfForm((f) => ({ ...f, jabatan: e.target.value }))} />
            <input className={inputCls} placeholder="NIP / STR" value={stfForm.nipStr} onChange={(e) => setStfForm((f) => ({ ...f, nipStr: e.target.value }))} />
            <input className={inputCls} placeholder="Jadwal Shift" value={stfForm.jadwal} onChange={(e) => setStfForm((f) => ({ ...f, jadwal: e.target.value }))} />
            <div className="flex gap-1.5">
              <button type="submit" disabled={saving} className="flex-1 inline-flex items-center justify-center gap-1 px-3 py-2 rounded-xl bg-[#064E3B] dark:bg-[#15803D] text-white text-xs font-bold cursor-pointer whitespace-nowrap disabled:opacity-60">
                <Plus className="w-3.5 h-3.5" />
                {stfForm.id ? 'Simpan' : 'Tambah'}
              </button>
              {stfForm.id && (
                <button type="button" onClick={() => setStfForm({ id: '', nama: '', nipStr: '', jabatan: 'Radiografer Pelaksana', kontak: '', jadwal: 'Rotasi SIF 1-3' })} className="px-2.5 py-2 rounded-xl border border-[#DCE7DF] dark:border-[#1E3129] text-xs cursor-pointer">
                  Batal
                </button>
              )}
            </div>
          </form>

          <div className="rounded-2xl bg-white dark:bg-[#111D18] border border-[#DCE7DF] dark:border-[#1E3129] overflow-x-auto">
            <table className="w-full text-xs border-collapse">
              <thead>
                <tr className="bg-[#F6FAF7] dark:bg-[#0D1713] border-b border-[#DCE7DF] dark:border-[#1E3129] text-[10px] font-bold uppercase tracking-wider text-[#55695E] dark:text-[#9BB2A5]">
                  <th className="py-2.5 px-4 text-left">ID</th>
                  <th className="py-2.5 px-4 text-left">Nama Radiografer</th>
                  <th className="py-2.5 px-4 text-left">Jabatan</th>
                  <th className="py-2.5 px-4 text-left">NIP / STR</th>
                  <th className="py-2.5 px-4 text-left">Jadwal</th>
                  <th className="py-2.5 px-4 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EEF3F0] dark:divide-[#1D2F27]">
                {radStaff.map((s) => (
                  <tr key={s.id} className="hover:bg-[#F7FAF8] dark:hover:bg-[#15241D]">
                    <td className="py-2 px-4 font-mono text-[#55695E]">{s.id}</td>
                    <td className="py-2 px-4 font-semibold text-[#0F1E17] dark:text-white">{s.nama}</td>
                    <td className="py-2 px-4">{s.jabatan}</td>
                    <td className="py-2 px-4 font-mono text-[11px] text-[#55695E]">{s.nipStr || '-'}</td>
                    <td className="py-2 px-4 text-[#55695E] dark:text-[#9BB2A5]">{s.jadwal || '-'}</td>
                    <td className="py-2 px-4 text-right whitespace-nowrap">
                      <button type="button" onClick={() => setStfForm({ id: s.id, nama: s.nama, nipStr: s.nipStr, jabatan: s.jabatan, kontak: s.kontak, jadwal: s.jadwal })} className="p-1.5 rounded-lg hover:bg-[#E8F5EC] dark:hover:bg-[#163125] text-[#55695E] hover:text-[#15803D] cursor-pointer" title="Edit">
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button type="button" onClick={() => setDeleteTarget({ kind: 'staff', id: s.id, label: s.nama })} className="p-1.5 rounded-lg hover:bg-red-50 dark:hover:bg-red-950/40 text-[#55695E] hover:text-red-600 cursor-pointer" title="Hapus">
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Exam Catalog Tab (260 Perda 2025) */}
      {subTab === 'exam' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-[#ECFDF5] dark:bg-[#10251C] border border-[#A7F3D0] dark:border-[#1F4A38] px-4 py-3">
            <div className="text-xs text-[#064E3B] dark:text-emerald-200">
              <strong>Katalog Resmi Perda Kab. Karawang No. 6 Tahun 2025 (260 Tindakan)</strong> — Upsert aman tanpa menghapus tindakan/histori lama.
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={kelompokFilter}
                onChange={(e) => setKelompokFilter(e.target.value)}
                className="px-3 py-1.5 rounded-xl bg-white dark:bg-[#111D18] border border-[#A7F3D0] dark:border-[#1F4A38] text-xs font-semibold text-[#0F1E17] dark:text-white"
              >
                <option value="ALL">Semua Kelompok Tarif</option>
                {RADIOLOGY_TARIF_GROUPS.map((g) => (
                  <option key={g} value={g}>{g}</option>
                ))}
              </select>
              <button
                type="button"
                disabled={syncingPerda}
                onClick={handleSyncPerda2025}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-[#064E3B] hover:bg-[#053D2E] dark:bg-[#15803D] text-white text-xs font-bold cursor-pointer whitespace-nowrap disabled:opacity-60"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${syncingPerda ? 'animate-spin' : ''}`} />
                {syncingPerda ? 'Menyinkronkan...' : 'Sync Tarif Perda 2025 (260)'}
              </button>
            </div>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              void submitMaster(
                'exam',
                {
                  ...examForm,
                  kode: examForm.kode || undefined,
                  tarifRp: examForm.tarifRp ? Number(examForm.tarifRp) : 0,
                  unitCode: 'RAD',
                },
                () =>
                  setExamForm({
                    kode: '',
                    nama: '',
                    modalitas: 'Digital Radiografi X-Ray',
                    isThorax: false,
                    tarifRp: '',
                    kelompokTarif: '',
                  })
              );
            }}
            className="rounded-2xl bg-white dark:bg-[#111D18] border border-[#DCE7DF] dark:border-[#1E3129] p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2.5 items-center"
          >
            <input className={`${inputCls} lg:col-span-2`} required placeholder="Nama Jenis Pemeriksaan *" value={examForm.nama} onChange={(e) => setExamForm((f) => ({ ...f, nama: e.target.value }))} />
            <input className={inputCls} placeholder="Modalitas" value={examForm.modalitas} onChange={(e) => setExamForm((f) => ({ ...f, modalitas: e.target.value }))} />
            <input className={`${inputCls} font-mono`} type="number" min={0} placeholder="Tarif (Rp)" value={examForm.tarifRp} onChange={(e) => setExamForm((f) => ({ ...f, tarifRp: e.target.value }))} />
            <select
              className={inputCls}
              value={examForm.kelompokTarif}
              onChange={(e) => setExamForm((f) => ({ ...f, kelompokTarif: e.target.value }))}
            >
              <option value="">Pilih Kelompok Tarif</option>
              {RADIOLOGY_TARIF_GROUPS.map((g) => (
                <option key={g} value={g}>{g}</option>
              ))}
            </select>
            <div className="flex items-center justify-between gap-2">
              <label className="inline-flex items-center gap-1.5 text-[11px] text-[#0F1E17] dark:text-white cursor-pointer whitespace-nowrap">
                <input
                  type="checkbox"
                  checked={examForm.isThorax}
                  onChange={(e) => setExamForm((f) => ({ ...f, isThorax: e.target.checked }))}
                  className="rounded accent-[#15803D]"
                />
                Thorax
              </label>
              <div className="flex gap-1.5 flex-1">
                <button type="submit" disabled={saving} className="flex-1 inline-flex items-center justify-center gap-1 px-3 py-2 rounded-xl bg-[#064E3B] dark:bg-[#15803D] text-white text-xs font-bold cursor-pointer whitespace-nowrap disabled:opacity-60">
                  <Plus className="w-3.5 h-3.5" />
                  {examForm.kode ? 'Simpan' : 'Tambah'}
                </button>
                {examForm.kode && (
                  <button
                    type="button"
                    onClick={() =>
                      setExamForm({
                        kode: '',
                        nama: '',
                        modalitas: 'Digital Radiografi X-Ray',
                        isThorax: false,
                        tarifRp: '',
                        kelompokTarif: '',
                      })
                    }
                    className="px-2.5 py-2 rounded-xl border border-[#DCE7DF] dark:border-[#1E3129] text-xs cursor-pointer"
                  >
                    Batal
                  </button>
                )}
              </div>
            </div>
          </form>

          <div className="rounded-2xl bg-white dark:bg-[#111D18] border border-[#DCE7DF] dark:border-[#1E3129] overflow-x-auto max-h-[520px] overflow-y-auto">
            <table className="w-full text-xs border-collapse min-w-[780px]">
              <thead className="sticky top-0 bg-[#F6FAF7] dark:bg-[#0D1713] z-10">
                <tr className="border-b border-[#DCE7DF] dark:border-[#1E3129] text-[10px] font-bold uppercase tracking-wider text-[#55695E] dark:text-[#9BB2A5]">
                  <th className="py-2.5 px-4 text-left">Kode</th>
                  <th className="py-2.5 px-4 text-left">Nama Pemeriksaan</th>
                  <th className="py-2.5 px-4 text-left">Kelompok Tarif</th>
                  <th className="py-2.5 px-4 text-left">Modalitas</th>
                  <th className="py-2.5 px-4 text-right">Tarif (Rp)</th>
                  <th className="py-2.5 px-4 text-center">Thorax</th>
                  <th className="py-2.5 px-4 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EEF3F0] dark:divide-[#1D2F27]">
                {radExams.map((ex) => (
                  <tr key={ex.kode} className="hover:bg-[#F7FAF8] dark:hover:bg-[#15241D]">
                    <td className="py-2 px-4 font-mono text-[#55695E] whitespace-nowrap">{ex.kode}</td>
                    <td className="py-2 px-4 font-medium text-[#0F1E17] dark:text-white">{ex.nama}</td>
                    <td className="py-2 px-4 text-[11px] text-[#55695E] dark:text-[#9BB2A5] whitespace-nowrap">{ex.kelompokTarif || '-'}</td>
                    <td className="py-2 px-4 text-[#55695E] dark:text-[#9BB2A5] whitespace-nowrap">{ex.modalitas}</td>
                    <td className="py-2 px-4 text-right font-mono tabular-nums font-bold text-[#065F46] dark:text-[#34D399] whitespace-nowrap">
                      {ex.tarifRp ? formatRupiah(ex.tarifRp) : '-'}
                    </td>
                    <td className="py-2 px-4 text-center font-bold">
                      {ex.isThorax ? (
                        <span className="text-[#1D4ED8] dark:text-blue-400">Ya</span>
                      ) : (
                        <span className="text-[#789083]">-</span>
                      )}
                    </td>
                    <td className="py-2 px-4 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() =>
                          setExamForm({
                            kode: ex.kode,
                            nama: ex.nama,
                            modalitas: ex.modalitas,
                            isThorax: ex.isThorax,
                            tarifRp: ex.tarifRp ? String(ex.tarifRp) : '',
                            kelompokTarif: ex.kelompokTarif || '',
                          })
                        }
                        className="p-1.5 rounded-lg hover:bg-[#E8F5EC] dark:hover:bg-[#163125] text-[#55695E] hover:text-[#15803D] cursor-pointer"
                        title="Edit"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button type="button" onClick={() => setDeleteTarget({ kind: 'exam', id: ex.kode, label: ex.nama })} className="p-1.5 rounded-lg hover:bg-red-50 dark:hover:bg-red-950/40 text-[#55695E] hover:text-red-600 cursor-pointer" title="Hapus">
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Modality Tab */}
      {subTab === 'modality' && (
        <div className="space-y-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void submitMaster('modality', { ...modForm, kode: modForm.kode || undefined, unitCode: 'RAD' }, () =>
                setModForm({ kode: '', nama: '', ruangan: 'Instalasi Radiologi' })
              );
            }}
            className="rounded-2xl bg-white dark:bg-[#111D18] border border-[#DCE7DF] dark:border-[#1E3129] p-4 grid grid-cols-1 sm:grid-cols-4 gap-2.5 items-end"
          >
            <input className={inputCls} required placeholder="Nama Modalitas / Alat *" value={modForm.nama} onChange={(e) => setModForm((f) => ({ ...f, nama: e.target.value }))} />
            <input className={`${inputCls} sm:col-span-2`} placeholder="Ruangan / Lokasi" value={modForm.ruangan} onChange={(e) => setModForm((f) => ({ ...f, ruangan: e.target.value }))} />
            <div className="flex gap-1.5">
              <button type="submit" disabled={saving} className="flex-1 inline-flex items-center justify-center gap-1 px-3 py-2 rounded-xl bg-[#064E3B] dark:bg-[#15803D] text-white text-xs font-bold cursor-pointer whitespace-nowrap disabled:opacity-60">
                <Plus className="w-3.5 h-3.5" />
                {modForm.kode ? 'Simpan' : 'Tambah'}
              </button>
              {modForm.kode && (
                <button type="button" onClick={() => setModForm({ kode: '', nama: '', ruangan: 'Instalasi Radiologi' })} className="px-2.5 py-2 rounded-xl border border-[#DCE7DF] dark:border-[#1E3129] text-xs cursor-pointer">
                  Batal
                </button>
              )}
            </div>
          </form>

          <div className="rounded-2xl bg-white dark:bg-[#111D18] border border-[#DCE7DF] dark:border-[#1E3129] overflow-x-auto">
            <table className="w-full text-xs border-collapse">
              <thead>
                <tr className="bg-[#F6FAF7] dark:bg-[#0D1713] border-b border-[#DCE7DF] dark:border-[#1E3129] text-[10px] font-bold uppercase tracking-wider text-[#55695E] dark:text-[#9BB2A5]">
                  <th className="py-2.5 px-4 text-left">Kode</th>
                  <th className="py-2.5 px-4 text-left">Nama Modalitas</th>
                  <th className="py-2.5 px-4 text-left">Ruangan</th>
                  <th className="py-2.5 px-4 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EEF3F0] dark:divide-[#1D2F27]">
                {radModalities.map((m) => (
                  <tr key={m.kode} className="hover:bg-[#F7FAF8] dark:hover:bg-[#15241D]">
                    <td className="py-2 px-4 font-mono text-[#55695E]">{m.kode}</td>
                    <td className="py-2 px-4 font-semibold text-[#0F1E17] dark:text-white">{m.nama}</td>
                    <td className="py-2 px-4 text-[#55695E] dark:text-[#9BB2A5]">{m.ruangan}</td>
                    <td className="py-2 px-4 text-right whitespace-nowrap">
                      <button type="button" onClick={() => setModForm({ kode: m.kode, nama: m.nama, ruangan: m.ruangan })} className="p-1.5 rounded-lg hover:bg-[#E8F5EC] dark:hover:bg-[#163125] text-[#55695E] hover:text-[#15803D] cursor-pointer" title="Edit">
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button type="button" onClick={() => setDeleteTarget({ kind: 'modality', id: m.kode, label: m.nama })} className="p-1.5 rounded-lg hover:bg-red-50 dark:hover:bg-red-950/40 text-[#55695E] hover:text-red-600 cursor-pointer" title="Hapus">
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Targets & Summary Tab */}
      {subTab === 'targets' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <form onSubmit={saveTargets} className="rounded-2xl bg-white dark:bg-[#111D18] border border-[#DCE7DF] dark:border-[#1E3129] p-5 space-y-4">
            <h4 className="text-sm font-bold text-[#0F1E17] dark:text-white">
              Parameter Target Mutu Radiologi
            </h4>
            <div className="space-y-3">
              <label className="block space-y-1">
                <span className="text-xs font-semibold text-[#55695E] dark:text-[#9BB2A5]">
                  Batas Waktu Tunggu Foto Thorax (Menit)
                </span>
                <input
                  type="number"
                  min={15}
                  max={720}
                  value={targetForm.thoraxMaxMinutes}
                  onChange={(e) => setTargetForm((f) => ({ ...f, thoraxMaxMinutes: e.target.value }))}
                  className={`${inputCls} w-full font-mono`}
                />
              </label>
              <label className="block space-y-1">
                <span className="text-xs font-semibold text-[#55695E] dark:text-[#9BB2A5]">
                  Target Capaian Foto Thorax Minimal (%)
                </span>
                <input
                  type="number"
                  min={1}
                  max={100}
                  value={targetForm.thoraxTargetPercent}
                  onChange={(e) => setTargetForm((f) => ({ ...f, thoraxTargetPercent: e.target.value }))}
                  className={`${inputCls} w-full font-mono`}
                />
              </label>
              <label className="block space-y-1">
                <span className="text-xs font-semibold text-[#55695E] dark:text-[#9BB2A5]">
                  Batas Maksimal Angka Reject Film (%)
                </span>
                <input
                  type="number"
                  step="0.1"
                  min={0.1}
                  max={20}
                  value={targetForm.rejectMaxPercent}
                  onChange={(e) => setTargetForm((f) => ({ ...f, rejectMaxPercent: e.target.value }))}
                  className={`${inputCls} w-full font-mono`}
                />
              </label>
            </div>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#064E3B] dark:bg-[#15803D] text-white text-xs font-bold cursor-pointer disabled:opacity-60"
            >
              <Save className="w-3.5 h-3.5" />
              Simpan Parameter Mutu
            </button>
          </form>

          <div className="rounded-2xl bg-white dark:bg-[#111D18] border border-[#DCE7DF] dark:border-[#1E3129] p-5 space-y-4">
            <h4 className="text-sm font-bold text-[#0F1E17] dark:text-white">
              Rekapitulasi Referensi Master Radiologi
            </h4>
            <div className="divide-y divide-[#EEF3F0] dark:divide-[#1D2F27] text-xs">
              <div className="py-2.5 flex justify-between">
                <span className="text-[#55695E] dark:text-[#9BB2A5]">Dokter DPJP (Lintas RSUD)</span>
                <span className="font-mono font-bold">{master.dokterList.length}</span>
              </div>
              <div className="py-2.5 flex justify-between">
                <span className="text-[#55695E] dark:text-[#9BB2A5]">Radiografer Unit RAD</span>
                <span className="font-mono font-bold">{totalRadStaff}</span>
              </div>
              <div className="py-2.5 flex justify-between">
                <span className="text-[#55695E] dark:text-[#9BB2A5]">Katalog Pemeriksaan Radiologi</span>
                <span className="font-mono font-bold">{totalRadExams}</span>
              </div>
              <div className="py-2.5 flex justify-between">
                <span className="text-[#55695E] dark:text-[#9BB2A5]">Modalitas &amp; Ruangan RAD</span>
                <span className="font-mono font-bold">{totalRadMod}</span>
              </div>
              <div className="py-2.5 flex justify-between">
                <span className="text-[#55695E] dark:text-[#9BB2A5]">Referensi Asal Pasien</span>
                <span className="font-mono font-bold">{master.asalPasien.length}</span>
              </div>
              <div className="py-2.5 flex justify-between">
                <span className="text-[#55695E] dark:text-[#9BB2A5]">Referensi Jaminan</span>
                <span className="font-mono font-bold">{master.jaminan.length}</span>
              </div>
              <div className="py-2.5 flex justify-between">
                <span className="text-[#55695E] dark:text-[#9BB2A5]">Ukuran Film &amp; Alasan Reject</span>
                <span className="font-mono font-bold">
                  {master.ukuranFilm.length} / {master.alasanReject.length}
                </span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* In-app delete confirmation modal */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-[#111D18] border border-[#DCE7DF] dark:border-[#1E3129] rounded-2xl w-full max-w-sm p-5 space-y-4 shadow-xl">
            <h4 className="text-sm font-bold text-[#0F1E17] dark:text-white">Konfirmasi Hapus Master</h4>
            <p className="text-xs text-[#55695E] dark:text-[#9BB2A5] leading-relaxed">
              Yakin ingin menghapus <strong className="text-[#0F1E17] dark:text-white">{deleteTarget.label}</strong> dari master data Radiologi?
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="px-3.5 py-2 rounded-xl border border-[#DCE7DF] dark:border-[#1E3129] text-xs font-semibold cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={confirmDelete}
                className="px-3.5 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-semibold cursor-pointer disabled:opacity-60"
              >
                Ya, Hapus
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
