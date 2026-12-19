import { useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Download,
  FileSpreadsheet,
  FileText,
  Presentation,
  Sparkles,
} from 'lucide-react';
import {
  AnalyticsSummary,
  AuditLogItem,
  PeriodFilter,
  ReportLogItem,
  ServiceRecord,
  UserProfile,
} from '../shared/types';
import { UNIT_MAP } from '../shared/unitsData';
import { formatPct } from '../shared/dateUtils';
import { apiFetch } from '../lib/api';
import {
  exportReportExcel,
  exportReportPdf,
  exportReportPptx,
  getPeriodLabel,
} from '../lib/exports';

interface ReportsViewProps {
  analytics: AnalyticsSummary;
  filter: PeriodFilter;
  onFilterChange: (next: PeriodFilter) => void;
  records: ServiceRecord[];
  auditLogs: AuditLogItem[];
  reportLogs: ReportLogItem[];
  user: UserProfile;
  canIncludeAudit: boolean;
  onReportLogged: (logs: ReportLogItem[]) => void;
  onToast: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

export function ReportsView({
  analytics,
  filter,
  onFilterChange,
  records,
  auditLogs,
  reportLogs,
  user,
  canIncludeAudit,
  onReportLogged,
  onToast,
}: ReportsViewProps) {
  const [previewTab, setPreviewTab] = useState<'pdf' | 'pptx'>('pdf');
  const [slideIdx, setSlideIdx] = useState(0);
  const [aiNarrative, setAiNarrative] = useState<string[] | null>(null);
  const [aiTimestamp, setAiTimestamp] = useState('');
  const [generatingAi, setGeneratingAi] = useState(false);

  const periodLabel = getPeriodLabel(filter);
  const activeNarrative = aiNarrative && aiNarrative.length > 0 ? aiNarrative : analytics.narasi;
  const scopeName =
    analytics.unitScope === 'ALL'
      ? 'Lintas 15 Unit Pelayanan & Penunjang Medis'
      : UNIT_MAP[analytics.unitScope].name;

  const logExport = async (format: 'PDF' | 'PPTX' | 'EXCEL') => {
    try {
      const res = await apiFetch<{ reportLogs: ReportLogItem[] }>('/api/reports/log', {
        method: 'POST',
        body: JSON.stringify({
          format,
          unitScope: analytics.unitScope,
          periodeTipe: filter.periodeTipe,
          periodeLabel: periodLabel,
          totalPasien: analytics.kpi.totalKunjungan,
          capaianMutu: analytics.kpi.capaianSla,
          angkaReject: analytics.kpi.angkaReject,
        }),
      });
      onReportLogged(res.reportLogs);
    } catch {
      // Non-blocking after download
    }
  };

  const handleDownloadPdf = async () => {
    exportReportPdf(analytics, filter, user, activeNarrative);
    await logExport('PDF');
    onToast(`Laporan PDF (${periodLabel}) berhasil diunduh.`, 'success');
  };

  const handleDownloadPptx = async () => {
    exportReportPptx(analytics, filter, user, activeNarrative);
    await logExport('PPTX');
    onToast(`Presentasi PPTX 8 slide (${periodLabel}) berhasil diunduh.`, 'success');
  };

  const handleDownloadExcel = async () => {
    exportReportExcel(analytics, filter, records, auditLogs, canIncludeAudit);
    await logExport('EXCEL');
    onToast(`Workbook Excel (${periodLabel}) berhasil diunduh (teranonimisasi UU PDP).`, 'success');
  };

  const handleGenerateAiNarrative = async () => {
    setGeneratingAi(true);
    try {
      const res = await apiFetch<{ points: string[]; generatedAt: string }>('/api/ai/executive-summary', {
        method: 'POST',
        body: JSON.stringify({
          unitScope: analytics.unitScope,
          filter,
          periodLabel,
        }),
      });
      setAiNarrative(res.points);
      setAiTimestamp(res.generatedAt);
      onToast('Narasi eksekutif mutu AI berhasil disusun dan siap diekspor.', 'success');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Gagal menyusun narasi AI.', 'error');
    } finally {
      setGeneratingAi(false);
    }
  };

  const slides = [
    {
      title: 'Cover Presentasi',
      subtitle: scopeName,
      body: (
        <div className="h-full bg-[#064E3B] text-white rounded-2xl p-8 flex flex-col justify-between">
          <div>
            <p className="text-xs font-semibold tracking-widest text-emerald-200">PEMERINTAH KABUPATEN KARAWANG</p>
            <h3 className="text-2xl sm:text-3xl font-extrabold mt-3 leading-tight">
              Laporan Utilitas &amp; Evaluasi Mutu
            </h3>
            <p className="text-base text-emerald-100 mt-2">{scopeName}</p>
            <p className="text-sm text-emerald-200/90 mt-1">RSUD Rengasdengklok · Periode {periodLabel}</p>
          </div>
          <p className="text-xs text-emerald-200/80">
            Disusun oleh {user.namaLengkap} ({user.jabatan})
          </p>
        </div>
      ),
    },
    {
      title: '4 Indikator Kinerja Utama',
      subtitle: 'Ringkasan capaian mutu unit',
      body: (
        <div className="grid grid-cols-2 gap-3 h-full">
          {[
            ['Total Kunjungan', `${analytics.kpi.totalKunjungan}`, 'Layanan terdata'],
            ['Capaian SLA Unit', formatPct(analytics.kpi.capaianSla), analytics.kpi.slaStatus],
            ['Waktu Tunggu Thorax', formatPct(analytics.kpi.capaianThorax), `Target >= ${analytics.targets.thoraxTargetPercent}%`],
            ['Angka Reject Film', formatPct(analytics.kpi.angkaReject), `Batas <= ${analytics.targets.rejectMaxPercent}%`],
          ].map(([lbl, val, sub]) => (
            <div key={lbl} className="rounded-2xl bg-[#F3F6F4] dark:bg-[#16261F] p-4 border border-[#DCE5DF] dark:border-[#243B31] flex flex-col justify-center">
              <div className="text-xs text-[#55695E] dark:text-[#9BB2A5]">{lbl}</div>
              <div className="text-2xl font-bold font-mono tabular-nums text-[#15803D] dark:text-[#34D399] mt-1">{val}</div>
              <div className="text-xs text-[#55695E] dark:text-[#9BB2A5] mt-1">{sub}</div>
            </div>
          ))}
        </div>
      ),
    },
    {
      title: 'Profil Asal & Jaminan',
      subtitle: 'Distribusi sumber rujukan & penjaminan',
      body: (
        <div className="grid grid-cols-2 gap-4 text-xs">
          <div className="space-y-1.5">
            <p className="font-bold text-[#0F1E17] dark:text-white">Asal Pasien</p>
            {Object.entries(analytics.byAsal).slice(0, 7).map(([k, v]) => (
              <div key={k} className="flex justify-between border-b border-[#EEF3F0] dark:border-[#1D2F27] py-1">
                <span className="text-[#55695E] dark:text-[#9BB2A5]">{k}</span>
                <span className="font-mono font-semibold text-[#0F1E17] dark:text-white">{v}</span>
              </div>
            ))}
          </div>
          <div className="space-y-1.5">
            <p className="font-bold text-[#0F1E17] dark:text-white">Jenis Jaminan</p>
            {Object.entries(analytics.byJaminan).slice(0, 7).map(([k, v]) => (
              <div key={k} className="flex justify-between border-b border-[#EEF3F0] dark:border-[#1D2F27] py-1">
                <span className="text-[#55695E] dark:text-[#9BB2A5]">{k}</span>
                <span className="font-mono font-semibold text-[#0F1E17] dark:text-white">{v}</span>
              </div>
            ))}
          </div>
        </div>
      ),
    },
    {
      title: 'Demografi & Beban Shift',
      subtitle: 'Distribusi SIF 1-3, usia & jenis kelamin',
      body: (
        <div className="grid grid-cols-3 gap-4 text-xs">
          {[
            ['Shift Kerja', analytics.byShift],
            ['Kategori Usia', analytics.byUsia],
            ['Jenis Kelamin', analytics.byGender],
          ].map(([heading, map]) => (
            <div key={heading as string} className="space-y-1.5">
              <p className="font-bold text-[#0F1E17] dark:text-white">{heading as string}</p>
              {Object.entries(map as Record<string, number>).map(([k, v]) => (
                <div key={k} className="flex justify-between border-b border-[#EEF3F0] dark:border-[#1D2F27] py-1">
                  <span className="text-[#55695E] dark:text-[#9BB2A5]">{k}</span>
                  <span className="font-mono font-semibold text-[#0F1E17] dark:text-white">{v}</span>
                </div>
              ))}
            </div>
          ))}
        </div>
      ),
    },
    {
      title: analytics.unitScope === 'ALL' ? 'Perbandingan SLA 15 Unit' : 'Top 10 Pemeriksaan / Tindakan',
      subtitle: 'Peringkat volume & mutu pelayanan',
      body: (
        <div className="max-h-56 overflow-y-auto text-xs">
          {analytics.unitScope === 'ALL' ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-1">
              {analytics.byUnit.map((u) => (
                <div key={u.unitCode} className="flex justify-between border-b border-[#EEF3F0] dark:border-[#1D2F27] py-1">
                  <span className="text-[#0F1E17] dark:text-white font-medium">{u.shortName}</span>
                  <span className="font-mono text-[#15803D] dark:text-[#34D399]">{formatPct(u.capaianSla)} ({u.total})</span>
                </div>
              ))}
            </div>
          ) : (
            <div className="space-y-1">
              {analytics.top10Exams.map((e, i) => (
                <div key={e.nama} className="flex justify-between border-b border-[#EEF3F0] dark:border-[#1D2F27] py-1">
                  <span className="text-[#0F1E17] dark:text-white">{i + 1}. {e.nama}</span>
                  <span className="font-mono font-semibold text-[#15803D] dark:text-[#34D399]">{e.jumlah}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      ),
    },
    {
      title: `Mutu Foto Thorax ${analytics.annualYear}`,
      subtitle: `Target >= ${analytics.targets.thoraxTargetPercent}%`,
      body: (
        <div className="grid grid-cols-3 sm:grid-cols-4 gap-2 text-xs">
          {analytics.monthlyBreakdown.map((m) => (
            <div key={m.bulanKey} className="p-2.5 rounded-xl bg-[#F3F6F4] dark:bg-[#16261F] border border-[#DCE5DF] dark:border-[#243B31]">
              <div className="text-[#55695E] dark:text-[#9BB2A5]">{m.shortLabel}</div>
              <div className={`font-mono font-bold mt-0.5 ${m.thoraxStatus === 'TERCAPAI' ? 'text-[#15803D] dark:text-[#34D399]' : 'text-red-600 dark:text-red-400'}`}>
                {formatPct(m.capaianThorax)}
              </div>
              <div className="text-[11px] text-[#55695E] dark:text-[#9BB2A5]">{m.thoraxSesuai}/{m.thoraxTotal}</div>
            </div>
          ))}
        </div>
      ),
    },
    {
      title: `Angka Reject Film ${analytics.annualYear}`,
      subtitle: `Batas maksimal <= ${analytics.targets.rejectMaxPercent}%`,
      body: (
        <div className="grid grid-cols-3 sm:grid-cols-4 gap-2 text-xs">
          {analytics.monthlyBreakdown.map((m) => (
            <div key={m.bulanKey} className="p-2.5 rounded-xl bg-[#F3F6F4] dark:bg-[#16261F] border border-[#DCE5DF] dark:border-[#243B31]">
              <div className="text-[#55695E] dark:text-[#9BB2A5]">{m.shortLabel}</div>
              <div className={`font-mono font-bold mt-0.5 ${m.rejectStatus === 'TERCAPAI' ? 'text-[#15803D] dark:text-[#34D399]' : 'text-red-600 dark:text-red-400'}`}>
                {formatPct(m.angkaReject)}
              </div>
              <div className="text-[11px] text-[#55695E] dark:text-[#9BB2A5]">{m.filmReject}/{m.filmTotal}</div>
            </div>
          ))}
        </div>
      ),
    },
    {
      title: 'Analisis Mutu AI & Rekomendasi',
      subtitle: aiTimestamp ? `Diperbarui AI · ${aiTimestamp}` : 'Ringkasan otomatis analitik',
      body: (
        <ul className="space-y-2.5 text-sm text-[#0F1E17] dark:text-slate-100 list-disc pl-5">
          {activeNarrative.map((line, i) => (
            <li key={i} className="leading-relaxed">{line}</li>
          ))}
        </ul>
      ),
    },
  ];

  return (
    <div className="space-y-5">
      {/* Period & Export Controls */}
      <div className="bg-white dark:bg-[#111D18] border border-[#DCE5DF] dark:border-[#243B31] rounded-3xl p-5 flex flex-col xl:flex-row xl:items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-bold text-[#0F1E17] dark:text-white">Pusat Laporan Otomatis &amp; Eksekutif</h2>
          <p className="text-sm text-[#55695E] dark:text-[#9BB2A5] mt-0.5">
            {scopeName} · {periodLabel} · Data agregat teranonimisasi (patuh UU PDP)
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={filter.periodeTipe}
            onChange={(e) => onFilterChange({ ...filter, periodeTipe: e.target.value as PeriodFilter['periodeTipe'] })}
            className="px-3 py-2 rounded-2xl bg-[#F3F6F4] dark:bg-[#0B1410] border border-[#DCE5DF] dark:border-[#243B31] text-xs font-semibold text-[#0F1E17] dark:text-white"
          >
            <option value="Bulanan">Bulanan</option>
            <option value="Triwulan">Triwulan</option>
            <option value="Tahunan">Tahunan</option>
          </select>

          {filter.periodeTipe === 'Bulanan' && (
            <input
              type="month"
              value={filter.periodeBulan}
              onChange={(e) => onFilterChange({ ...filter, periodeBulan: e.target.value })}
              className="px-3 py-1.5 rounded-2xl bg-[#F3F6F4] dark:bg-[#0B1410] border border-[#DCE5DF] dark:border-[#243B31] text-xs font-mono text-[#0F1E17] dark:text-white"
            />
          )}

          {filter.periodeTipe === 'Triwulan' && (
            <select
              value={filter.triwulan}
              onChange={(e) => onFilterChange({ ...filter, triwulan: e.target.value as PeriodFilter['triwulan'] })}
              className="px-3 py-2 rounded-2xl bg-[#F3F6F4] dark:bg-[#0B1410] border border-[#DCE5DF] dark:border-[#243B31] text-xs font-semibold text-[#0F1E17] dark:text-white"
            >
              <option value="Q1">Q1 (Jan–Mar)</option>
              <option value="Q2">Q2 (Apr–Jun)</option>
              <option value="Q3">Q3 (Jul–Sep)</option>
              <option value="Q4">Q4 (Okt–Des)</option>
            </select>
          )}

          <select
            value={filter.tahun}
            onChange={(e) => onFilterChange({ ...filter, tahun: Number(e.target.value) })}
            className="px-3 py-2 rounded-2xl bg-[#F3F6F4] dark:bg-[#0B1410] border border-[#DCE5DF] dark:border-[#243B31] text-xs font-mono font-semibold text-[#0F1E17] dark:text-white"
          >
            <option value={2026}>2026</option>
            <option value={2025}>2025</option>
          </select>

          <button
            type="button"
            onClick={handleGenerateAiNarrative}
            disabled={generatingAi}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-2xl bg-[#064E3B] hover:bg-[#065F46] text-white text-xs font-semibold disabled:opacity-60 cursor-pointer whitespace-nowrap shrink-0"
          >
            <Sparkles className="w-3.5 h-3.5" />
            {generatingAi ? 'Menyusun...' : 'Narasi AI'}
          </button>
        </div>
      </div>

      {/* 3 Export Format Actions */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <button
          type="button"
          onClick={handleDownloadPdf}
          className="text-left bg-white dark:bg-[#111D18] border border-[#DCE5DF] dark:border-[#243B31] hover:border-[#15803D] rounded-3xl p-5 flex items-center justify-between transition-colors cursor-pointer group"
        >
          <div className="flex items-center gap-3.5">
            <div className="w-11 h-11 rounded-2xl bg-red-50 dark:bg-red-950/40 text-red-600 dark:text-red-400 flex items-center justify-center shrink-0">
              <FileText className="w-5 h-5" />
            </div>
            <div>
              <p className="text-sm font-bold text-[#0F1E17] dark:text-white">Unduh Laporan PDF</p>
              <p className="text-xs text-[#55695E] dark:text-[#9BB2A5]">Kop resmi A4 + tabel mutu &amp; narasi</p>
            </div>
          </div>
          <Download className="w-4 h-4 text-[#55695E] group-hover:text-[#15803D] shrink-0" />
        </button>

        <button
          type="button"
          onClick={handleDownloadPptx}
          className="text-left bg-white dark:bg-[#111D18] border border-[#DCE5DF] dark:border-[#243B31] hover:border-[#15803D] rounded-3xl p-5 flex items-center justify-between transition-colors cursor-pointer group"
        >
          <div className="flex items-center gap-3.5">
            <div className="w-11 h-11 rounded-2xl bg-amber-50 dark:bg-amber-950/40 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
              <Presentation className="w-5 h-5" />
            </div>
            <div>
              <p className="text-sm font-bold text-[#0F1E17] dark:text-white">Unduh Presentasi PPTX</p>
              <p className="text-xs text-[#55695E] dark:text-[#9BB2A5]">8 slide paparan rapat manajemen</p>
            </div>
          </div>
          <Download className="w-4 h-4 text-[#55695E] group-hover:text-[#15803D] shrink-0" />
        </button>

        <button
          type="button"
          onClick={handleDownloadExcel}
          className="text-left bg-white dark:bg-[#111D18] border border-[#DCE5DF] dark:border-[#243B31] hover:border-[#15803D] rounded-3xl p-5 flex items-center justify-between transition-colors cursor-pointer group"
        >
          <div className="flex items-center gap-3.5">
            <div className="w-11 h-11 rounded-2xl bg-[#E8F5EC] dark:bg-[#163125] text-[#15803D] dark:text-[#34D399] flex items-center justify-center shrink-0">
              <FileSpreadsheet className="w-5 h-5" />
            </div>
            <div>
              <p className="text-sm font-bold text-[#0F1E17] dark:text-white">Unduh Workbook Excel</p>
              <p className="text-xs text-[#55695E] dark:text-[#9BB2A5]">Multi-sheet KPI, 15 unit &amp; anonim</p>
            </div>
          </div>
          <Download className="w-4 h-4 text-[#55695E] group-hover:text-[#15803D] shrink-0" />
        </button>
      </div>

      {/* Preview Studio */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="lg:col-span-2 bg-white dark:bg-[#111D18] border border-[#DCE5DF] dark:border-[#243B31] rounded-3xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1.5 bg-[#F3F6F4] dark:bg-[#0B1410] p-1 rounded-2xl border border-[#DCE5DF] dark:border-[#243B31]">
              <button
                type="button"
                onClick={() => setPreviewTab('pdf')}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold cursor-pointer ${
                  previewTab === 'pdf'
                    ? 'bg-white dark:bg-[#182922] text-[#15803D] dark:text-[#34D399] shadow-xs'
                    : 'text-[#55695E] dark:text-[#9BB2A5]'
                }`}
              >
                Pratinjau Dokumen A4
              </button>
              <button
                type="button"
                onClick={() => setPreviewTab('pptx')}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold cursor-pointer ${
                  previewTab === 'pptx'
                    ? 'bg-white dark:bg-[#182922] text-[#15803D] dark:text-[#34D399] shadow-xs'
                    : 'text-[#55695E] dark:text-[#9BB2A5]'
                }`}
              >
                Pratinjau 8 Slide PPTX
              </button>
            </div>

            {previewTab === 'pptx' && (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setSlideIdx((p) => (p > 0 ? p - 1 : slides.length - 1))}
                  className="p-1.5 rounded-xl border border-[#DCE5DF] dark:border-[#243B31] text-[#0F1E17] dark:text-white cursor-pointer"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <span className="text-xs font-mono font-semibold text-[#55695E] dark:text-[#9BB2A5]">
                  {slideIdx + 1} / {slides.length}
                </span>
                <button
                  type="button"
                  onClick={() => setSlideIdx((p) => (p < slides.length - 1 ? p + 1 : 0))}
                  className="p-1.5 rounded-xl border border-[#DCE5DF] dark:border-[#243B31] text-[#0F1E17] dark:text-white cursor-pointer"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            )}
          </div>

          {previewTab === 'pdf' ? (
            <div className="rounded-2xl border border-[#DCE5DF] dark:border-[#243B31] bg-[#FAFBF9] dark:bg-[#0D1713] p-6 space-y-4">
              <div className="text-center border-b-2 border-[#15803D] pb-3">
                <p className="text-[11px] font-bold tracking-wider text-[#15803D] dark:text-[#34D399]">
                  PEMERINTAH KABUPATEN KARAWANG
                </p>
                <h3 className="text-lg font-extrabold text-[#0F1E17] dark:text-white">RSUD RENGASDENGKLOK</h3>
                <p className="text-[11px] text-[#55695E] dark:text-[#9BB2A5]">
                  Jl. Raya Rengasdengklok, Kab. Karawang · {scopeName} · {periodLabel}
                </p>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                <div className="p-3 rounded-xl bg-white dark:bg-[#111D18] border border-[#DCE5DF] dark:border-[#243B31]">
                  <div className="text-[#55695E] dark:text-[#9BB2A5]">Total Layanan</div>
                  <div className="text-base font-bold font-mono text-[#0F1E17] dark:text-white mt-0.5">{analytics.kpi.totalKunjungan}</div>
                </div>
                <div className="p-3 rounded-xl bg-white dark:bg-[#111D18] border border-[#DCE5DF] dark:border-[#243B31]">
                  <div className="text-[#55695E] dark:text-[#9BB2A5]">Capaian SLA</div>
                  <div className="text-base font-bold font-mono text-[#15803D] dark:text-[#34D399] mt-0.5">{formatPct(analytics.kpi.capaianSla)}</div>
                </div>
                <div className="p-3 rounded-xl bg-white dark:bg-[#111D18] border border-[#DCE5DF] dark:border-[#243B31]">
                  <div className="text-[#55695E] dark:text-[#9BB2A5]">WT Thorax</div>
                  <div className="text-base font-bold font-mono text-[#0F1E17] dark:text-white mt-0.5">{formatPct(analytics.kpi.capaianThorax)}</div>
                </div>
                <div className="p-3 rounded-xl bg-white dark:bg-[#111D18] border border-[#DCE5DF] dark:border-[#243B31]">
                  <div className="text-[#55695E] dark:text-[#9BB2A5]">Reject Film</div>
                  <div className="text-base font-bold font-mono text-[#0F1E17] dark:text-white mt-0.5">{formatPct(analytics.kpi.angkaReject)}</div>
                </div>
              </div>

              <div className="space-y-2">
                <p className="text-xs font-bold text-[#15803D] dark:text-[#34D399]">
                  Analisis Mutu &amp; Rekomendasi {aiTimestamp ? `(AI · ${aiTimestamp})` : '(Otomatis)'}
                </p>
                <ul className="space-y-1.5 text-xs text-[#334155] dark:text-slate-200 list-disc pl-4">
                  {activeNarrative.map((n, i) => (
                    <li key={i} className="leading-relaxed">{n}</li>
                  ))}
                </ul>
              </div>
            </div>
          ) : (
            <div className="rounded-2xl border border-[#DCE5DF] dark:border-[#243B31] bg-[#FAFBF9] dark:bg-[#0D1713] p-5 min-h-[300px] flex flex-col">
              {slideIdx > 0 && (
                <div className="flex items-center justify-between pb-3 mb-4 border-b border-[#DCE5DF] dark:border-[#243B31]">
                  <div>
                    <h4 className="text-sm font-bold text-[#0F1E17] dark:text-white">{slides[slideIdx].title}</h4>
                    <p className="text-xs text-[#55695E] dark:text-[#9BB2A5]">{slides[slideIdx].subtitle}</p>
                  </div>
                  <span className="text-xs font-mono font-bold text-[#15803D] dark:text-[#34D399]">
                    Slide {slideIdx + 1}
                  </span>
                </div>
              )}
              <div className="flex-1">{slides[slideIdx].body}</div>
            </div>
          )}
        </div>

        {/* Report Export History */}
        <div className="bg-white dark:bg-[#111D18] border border-[#DCE5DF] dark:border-[#243B31] rounded-3xl p-5 flex flex-col">
          <h3 className="text-sm font-bold text-[#0F1E17] dark:text-white">Riwayat Unduhan Laporan</h3>
          <p className="text-xs text-[#55695E] dark:text-[#9BB2A5] mt-0.5 mb-4">Tercatat otomatis untuk keperluan audit mutu</p>

          <div className="space-y-2.5 overflow-y-auto max-h-[340px] pr-1">
            {reportLogs.length === 0 ? (
              <p className="text-xs text-[#55695E] dark:text-[#9BB2A5] py-8 text-center">Belum ada riwayat ekspor.</p>
            ) : (
              reportLogs.slice(0, 15).map((log) => (
                <div
                  key={log.id}
                  className="p-3 rounded-2xl bg-[#F3F6F4] dark:bg-[#0D1713] border border-[#E5EDE8] dark:border-[#1E3129]"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-[#15803D] dark:text-[#34D399] font-mono">{log.format}</span>
                    <span className="text-[11px] text-[#55695E] dark:text-[#9BB2A5]">{log.unitScope === 'ALL' ? 'Lintas Unit' : log.unitScope}</span>
                  </div>
                  <p className="text-xs font-medium text-[#0F1E17] dark:text-white mt-1">{log.periodeLabel}</p>
                  <p className="text-[11px] text-[#55695E] dark:text-[#9BB2A5] mt-0.5">
                    {log.pembuat} · {log.timestamp}
                  </p>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
