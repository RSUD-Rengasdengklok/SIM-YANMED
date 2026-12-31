import type { ReactNode } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Download,
  FileSpreadsheet,
  FileText,
  Presentation,
  RotateCcw,
  Save,
} from 'lucide-react';
import {
  KARAWANG_LOGO_URL,
  RSUD_KOP_TEXT,
  RSUD_LOGO_URL,
  type OfficialSignatoryPair,
} from '../lib/officialLetterhead';

/* ============================================================================
 * 1. KOP SURAT RESMI RSUD RENGASDENGKLOK 2-LOGO (PRATINJAU A4)
 * ============================================================================ */

interface OfficialA4KopSuratProps {
  reportTitle: string;
  unitName: string;
  periodLabel: string;
  printedAt: string;
  extraMeta?: string;
}

export function OfficialA4KopSurat({
  reportTitle,
  unitName,
  periodLabel,
  printedAt,
  extraMeta,
}: OfficialA4KopSuratProps) {
  return (
    <div className="space-y-3">
      {/* Kop Surat Resmi + 2 Logo + Garis Ganda Hitam */}
      <div className="pb-3 border-b-[3px] border-double border-black">
        <div className="flex items-center justify-between gap-3">
          <img
            src={KARAWANG_LOGO_URL}
            alt="Logo Kabupaten Karawang"
            referrerPolicy="no-referrer"
            className="w-12 sm:w-14 h-auto object-contain shrink-0"
          />
          <div className="flex-1 text-center text-black leading-tight space-y-0.5 min-w-0">
            <div className="text-[11px] sm:text-xs font-normal tracking-wide uppercase">
              {RSUD_KOP_TEXT.pemerintah}
            </div>
            <div className="text-[11px] sm:text-xs font-normal tracking-wide uppercase">
              {RSUD_KOP_TEXT.dinas}
            </div>
            <div className="text-sm sm:text-[16px] font-extrabold tracking-tight uppercase">
              {RSUD_KOP_TEXT.rumahSakit}
            </div>
            <div className="text-[10px] sm:text-[11px] text-slate-900">
              {RSUD_KOP_TEXT.alamat}
            </div>
            <div className="text-[10px] sm:text-[11px] text-slate-900">
              E-mail :{' '}
              <span className="underline text-blue-800">{RSUD_KOP_TEXT.email}</span> Kode pos :{' '}
              {RSUD_KOP_TEXT.kodePos}
            </div>
          </div>
          <img
            src={RSUD_LOGO_URL}
            alt="Logo RSUD Rengasdengklok"
            referrerPolicy="no-referrer"
            className="w-14 sm:w-16 h-auto object-contain shrink-0"
          />
        </div>
      </div>

      {/* Judul Laporan Resmi & Metadata Bersih (Zero-Pill) */}
      <div className="text-center space-y-0.5">
        <div className="text-xs sm:text-sm font-extrabold tracking-tight text-slate-900 uppercase">
          {reportTitle}
        </div>
        <div className="text-xs font-bold tracking-wider text-emerald-800 uppercase">
          {unitName}
        </div>
        <div className="pt-0.5 text-[11px] font-mono text-slate-500 tabular-nums">
          Periode: <strong className="text-slate-800">{periodLabel}</strong>
          {' · '}Dicetak: {printedAt}
          {' · '}
          {extraMeta || RSUD_KOP_TEXT.pdpNote}
        </div>
      </div>
    </div>
  );
}

/* ============================================================================
 * 2. BLOK TANDA TANGAN RESMI A4 (2 ATAU 3 KOLOM)
 * ============================================================================ */

interface OfficialA4SignatureBlockProps {
  signatories: OfficialSignatoryPair;
  todayDmy: string;
}

export function OfficialA4SignatureBlock({
  signatories,
  todayDmy,
}: OfficialA4SignatureBlockProps) {
  const hasThird = Boolean(signatories.thirdNama && signatories.thirdNama.trim());
  const dateLabel = signatories.kotaTanggal?.trim() || `Karawang, ${todayDmy}`;

  return (
    <div
      className={`grid grid-cols-1 ${
        hasThird ? 'sm:grid-cols-3' : 'sm:grid-cols-2'
      } gap-6 pt-6 text-center text-xs text-slate-800 border-t border-slate-200`}
    >
      <div>
        <div className="text-slate-600">Mengetahui,</div>
        <div className="font-bold text-slate-900 mt-0.5">{signatories.mengetahuiJabatan || '-'}</div>
        <div className="h-14" />
        <div className="font-bold text-slate-900 underline decoration-slate-400 underline-offset-4">
          {signatories.mengetahuiNama || '-'}
        </div>
        {signatories.mengetahuiNip && (
          <div className="text-[11px] font-mono text-slate-600 mt-0.5 tabular-nums">
            {signatories.mengetahuiNip}
          </div>
        )}
      </div>

      {hasThird && (
        <div>
          <div className="text-slate-600">Mengetahui,</div>
          <div className="font-bold text-slate-900 mt-0.5">{signatories.thirdJabatan || '-'}</div>
          <div className="h-14" />
          <div className="font-bold text-slate-900 underline decoration-slate-400 underline-offset-4">
            {signatories.thirdNama}
          </div>
          {signatories.thirdNip && (
            <div className="text-[11px] font-mono text-slate-600 mt-0.5 tabular-nums">
              {signatories.thirdNip}
            </div>
          )}
        </div>
      )}

      <div>
        <div className="text-slate-600">{dateLabel}</div>
        <div className="font-bold text-slate-900 mt-0.5">{signatories.pembuatJabatan || '-'}</div>
        <div className="h-14" />
        <div className="font-bold text-slate-900 underline decoration-slate-400 underline-offset-4">
          {signatories.pembuatNama || '-'}
        </div>
        {signatories.pembuatNip && (
          <div className="text-[11px] font-mono text-slate-600 mt-0.5 tabular-nums">
            {signatories.pembuatNip}
          </div>
        )}
      </div>
    </div>
  );
}

/* ============================================================================
 * 3. PRATINJAU SLIDE PPTX 16:9 DENGAN 2 LOGO RESMI
 * ============================================================================ */

interface OfficialPptxSlideFrameProps {
  slideIndex: number; // 1-based
  totalSlides: number;
  slideTitle: string;
  unitName: string;
  periodLabel: string;
  isCover?: boolean;
  onSlideChange: (nextIdx: number) => void;
  children: ReactNode;
}

export function OfficialPptxSlideFrame({
  slideIndex,
  totalSlides,
  slideTitle,
  unitName,
  periodLabel,
  isCover = false,
  onSlideChange,
  children,
}: OfficialPptxSlideFrameProps) {
  return (
    <div className="space-y-4">
      {/* Slide Navigation Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={slideIndex <= 1}
            onClick={() => onSlideChange(Math.max(1, slideIndex - 1))}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-[#DCE7DF] dark:border-[#1E3129] bg-white dark:bg-[#111D18] text-xs font-semibold text-[#0F1E17] dark:text-white disabled:opacity-40 cursor-pointer whitespace-nowrap"
          >
            <ChevronLeft className="w-3.5 h-3.5" />
            Sebelumnya
          </button>
          <span className="text-xs font-mono font-bold text-[#0F1E17] dark:text-white px-1.5 tabular-nums">
            Slide {slideIndex} / {totalSlides}
          </span>
          <button
            type="button"
            disabled={slideIndex >= totalSlides}
            onClick={() => onSlideChange(Math.min(totalSlides, slideIndex + 1))}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-[#DCE7DF] dark:border-[#1E3129] bg-white dark:bg-[#111D18] text-xs font-semibold text-[#0F1E17] dark:text-white disabled:opacity-40 cursor-pointer whitespace-nowrap"
          >
            Berikutnya
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-1">
          {Array.from({ length: totalSlides }, (_, idx) => idx + 1).map((n) => (
            <button
              key={n}
              type="button"
              onClick={() => onSlideChange(n)}
              className={`w-7 h-7 rounded-lg text-[11px] font-mono font-bold transition-colors cursor-pointer tabular-nums ${
                slideIndex === n
                  ? 'bg-[#064E3B] text-white dark:bg-[#15803D]'
                  : 'bg-[#F3F6F4] dark:bg-[#0B1410] text-[#55695E] dark:text-[#9BB2A5] hover:bg-[#E4EFE8] dark:hover:bg-[#172820]'
              }`}
            >
              {n}
            </button>
          ))}
        </div>
      </div>

      {/* 16:9 Slide Canvas */}
      {isCover ? (
        <div className="aspect-[16/9] min-h-[340px] rounded-2xl bg-gradient-to-br from-[#064E3B] via-[#0B5F46] to-[#0E7452] text-white p-6 sm:p-10 flex flex-col justify-between shadow-lg overflow-hidden">
          <div className="flex items-start justify-between gap-4">
            <div className="bg-white rounded-xl p-2 shadow-sm shrink-0">
              <img
                src={KARAWANG_LOGO_URL}
                alt="Logo Kabupaten Karawang"
                referrerPolicy="no-referrer"
                className="w-10 sm:w-12 h-12 sm:h-14 object-contain"
              />
            </div>
            <div className="text-center flex-1 min-w-0 pt-1">
              <div className="text-[11px] font-semibold tracking-widest uppercase text-emerald-200">
                {RSUD_KOP_TEXT.pemerintah} · {RSUD_KOP_TEXT.dinas}
              </div>
              <div className="text-sm sm:text-base font-extrabold tracking-tight text-white uppercase mt-0.5">
                {RSUD_KOP_TEXT.rumahSakit}
              </div>
            </div>
            <div className="bg-white rounded-xl p-2 shadow-sm shrink-0">
              <img
                src={RSUD_LOGO_URL}
                alt="Logo RSUD Rengasdengklok"
                referrerPolicy="no-referrer"
                className="w-11 sm:w-13 h-12 sm:h-14 object-contain"
              />
            </div>
          </div>

          <div className="my-auto py-4">{children}</div>

          <div className="flex items-center justify-between gap-2 text-[11px] text-emerald-100/90 border-t border-white/15 pt-3">
            <span>{RSUD_KOP_TEXT.alamat}</span>
            <span className="font-mono font-bold tabular-nums">
              Slide {slideIndex} / {totalSlides}
            </span>
          </div>
        </div>
      ) : (
        <div className="aspect-[16/9] min-h-[340px] rounded-2xl bg-white border border-slate-200 text-slate-900 shadow-md flex flex-col overflow-hidden">
          <div className="h-1.5 bg-[#15803D] shrink-0" />
          <div className="px-6 py-3.5 border-b border-slate-200 flex items-center justify-between gap-4 shrink-0">
            <div className="min-w-0">
              <div className="text-sm sm:text-base font-extrabold text-[#064E3B] truncate">
                {slideTitle}
              </div>
              <div className="text-[11px] text-slate-500 truncate">
                {unitName} · Periode {periodLabel}
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <img
                src={KARAWANG_LOGO_URL}
                alt="Logo Kabupaten Karawang"
                referrerPolicy="no-referrer"
                className="h-8 w-auto object-contain"
              />
              <img
                src={RSUD_LOGO_URL}
                alt="Logo RSUD Rengasdengklok"
                referrerPolicy="no-referrer"
                className="h-8 w-auto object-contain"
              />
            </div>
          </div>

          <div className="flex-1 p-5 sm:p-6 overflow-y-auto">{children}</div>

          <div className="px-6 py-2 bg-slate-50 border-t border-slate-200 flex items-center justify-between text-[10px] text-slate-500 shrink-0">
            <span className="truncate">
              RSUD Rengasdengklok · {unitName} · {periodLabel} · {RSUD_KOP_TEXT.pdpNote}
            </span>
            <span className="font-mono font-bold text-slate-600 tabular-nums shrink-0">
              {slideIndex} / {totalSlides}
            </span>
          </div>
        </div>
      )}
    </div>
  );
}

/* ============================================================================
 * 4. SHELL PANEL LAPORAN UNIT SERAGAM (GAYA RADIOLOGI)
 * ============================================================================ */

export interface UnitReportHistoryRow {
  id: string;
  timestamp: string;
  format: string;
  periodeLabel: string;
  ringkasan: string;
  pembuat: string;
}

interface UnitReportWorkspaceShellProps {
  unitLabel: string;
  periodLabel: string;
  pptxSlideCount: number;
  previewMode: 'pdf' | 'pptx';
  onPreviewModeChange: (mode: 'pdf' | 'pptx') => void;
  downloading: 'PDF' | 'PPTX' | 'XLSX' | null;
  onDownloadPdf: () => void;
  onDownloadPptx: () => void;
  onDownloadExcel?: () => void;
  excelLabel?: string;
  filterBar?: ReactNode;
  analisisText: string;
  onAnalisisChange: (next: string) => void;
  onResetAnalisis: () => void;
  analisisLabel?: string;
  analisisHelper?: string;
  signatories: OfficialSignatoryPair;
  onSignatoriesChange: (patch: Partial<OfficialSignatoryPair>) => void;
  showKotaTanggal?: boolean;
  showThirdSignatory?: boolean;
  onSaveDraft?: () => void;
  savingDraft?: boolean;
  extraConfigSlot?: ReactNode;
  a4Preview: ReactNode;
  pptxPreview: ReactNode;
  historyRows?: UnitReportHistoryRow[];
  historyTitle?: string;
}

export function UnitReportWorkspaceShell({
  unitLabel,
  periodLabel,
  pptxSlideCount,
  previewMode,
  onPreviewModeChange,
  downloading,
  onDownloadPdf,
  onDownloadPptx,
  onDownloadExcel,
  excelLabel = 'Unduh Excel',
  filterBar,
  analisisText,
  onAnalisisChange,
  onResetAnalisis,
  analisisLabel = 'Analisis Mutu & Rekomendasi (Dapat Diedit)',
  analisisHelper = 'Setiap baris menjadi 1 poin pada pratinjau & hasil unduhan PDF A4 serta slide kesimpulan PPTX.',
  signatories,
  onSignatoriesChange,
  showKotaTanggal = false,
  showThirdSignatory = false,
  onSaveDraft,
  savingDraft = false,
  extraConfigSlot,
  a4Preview,
  pptxPreview,
  historyRows,
  historyTitle = 'Riwayat Generate Laporan',
}: UnitReportWorkspaceShellProps) {
  const inputCls =
    'w-full px-2.5 py-1.5 rounded-lg bg-white dark:bg-[#111D18] border border-[#DCE7DF] dark:border-[#1E3129] text-xs text-[#0F1E17] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#15803D]/25';

  return (
    <div className="space-y-5">
      {/* Optional Unit Filter Bar */}
      {filterBar && (
        <div className="rounded-2xl bg-white dark:bg-[#111D18] border border-[#DCE7DF] dark:border-[#1E3129] p-4">
          {filterBar}
        </div>
      )}

      {/* Main Toolbar */}
      <div className="rounded-2xl bg-white dark:bg-[#111D18] border border-[#DCE7DF] dark:border-[#1E3129] p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <div className="inline-flex items-center p-1 rounded-xl bg-[#F3F6F4] dark:bg-[#0B1410] border border-[#DCE7DF] dark:border-[#1E3129]">
            <button
              type="button"
              onClick={() => onPreviewModeChange('pdf')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap transition-colors ${
                previewMode === 'pdf'
                  ? 'bg-white dark:bg-[#182922] text-[#15803D] dark:text-[#34D399] shadow-xs'
                  : 'text-[#55695E] dark:text-[#9BB2A5] hover:text-[#0F1E17] dark:hover:text-white'
              }`}
            >
              <FileText className="w-3.5 h-3.5" />
              Pratinjau PDF (A4)
            </button>
            <button
              type="button"
              onClick={() => onPreviewModeChange('pptx')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap transition-colors ${
                previewMode === 'pptx'
                  ? 'bg-white dark:bg-[#182922] text-[#15803D] dark:text-[#34D399] shadow-xs'
                  : 'text-[#55695E] dark:text-[#9BB2A5] hover:text-[#0F1E17] dark:hover:text-white'
              }`}
            >
              <Presentation className="w-3.5 h-3.5" />
              Pratinjau PPTX ({pptxSlideCount} Slide)
            </button>
          </div>
          <div className="text-xs text-[#55695E] dark:text-[#9BB2A5]">
            <span>{unitLabel}</span>
            <span className="mx-1.5" aria-hidden="true">·</span>
            <span>
              Periode aktif:{' '}
              <strong className="text-[#0F1E17] dark:text-white">{periodLabel}</strong>
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {onSaveDraft && (
            <button
              type="button"
              disabled={savingDraft}
              onClick={onSaveDraft}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#DCE7DF] dark:border-[#1E3129] bg-[#F6FAF7] dark:bg-[#0B1410] hover:bg-[#EAF4ED] dark:hover:bg-[#172820] text-[#064E3B] dark:text-[#34D399] text-xs font-semibold cursor-pointer whitespace-nowrap disabled:opacity-50"
            >
              <Save className="w-3.5 h-3.5" />
              {savingDraft ? 'Menyimpan...' : 'Simpan Draft'}
            </button>
          )}
          <button
            type="button"
            disabled={downloading !== null}
            onClick={onDownloadPdf}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#064E3B] hover:bg-[#053D2E] dark:bg-[#15803D] dark:hover:bg-[#166534] text-white text-xs font-bold cursor-pointer whitespace-nowrap disabled:opacity-60"
          >
            <Download className="w-3.5 h-3.5" />
            {downloading === 'PDF' ? 'Menyusun PDF...' : 'Unduh PDF A4'}
          </button>
          <button
            type="button"
            disabled={downloading !== null}
            onClick={onDownloadPptx}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#1D4ED8] hover:bg-[#1E40AF] text-white text-xs font-bold cursor-pointer whitespace-nowrap disabled:opacity-60"
          >
            <Download className="w-3.5 h-3.5" />
            {downloading === 'PPTX' ? 'Menyusun PPTX...' : `Unduh PPTX (${pptxSlideCount} Slide)`}
          </button>
          {onDownloadExcel && (
            <button
              type="button"
              disabled={downloading !== null}
              onClick={onDownloadExcel}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#DCE7DF] dark:border-[#1E3129] bg-white dark:bg-[#111D18] hover:bg-[#F3F6F4] dark:hover:bg-[#172820] text-[#0F1E17] dark:text-white text-xs font-semibold cursor-pointer whitespace-nowrap disabled:opacity-60"
            >
              <FileSpreadsheet className="w-3.5 h-3.5 text-[#15803D]" />
              {downloading === 'XLSX' ? 'Menyusun...' : excelLabel}
            </button>
          )}
        </div>
      </div>

      {/* Editable Report Config (Analysis & Signatories) */}
      <div className="rounded-2xl bg-white dark:bg-[#111D18] border border-[#DCE7DF] dark:border-[#1E3129] p-5 grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <label className="text-xs font-bold text-[#0F1E17] dark:text-white">
              {analisisLabel}
            </label>
            <button
              type="button"
              onClick={onResetAnalisis}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[#DCE7DF] dark:border-[#1E3129] text-[11px] font-semibold text-[#55695E] hover:text-[#15803D] cursor-pointer whitespace-nowrap"
            >
              <RotateCcw className="w-3 h-3" />
              Reset Otomatis
            </button>
          </div>
          <textarea
            rows={5}
            value={analisisText}
            onChange={(e) => onAnalisisChange(e.target.value)}
            placeholder="Ketik analisis mutu & rekomendasi (1 baris = 1 poin)..."
            className="w-full px-3 py-2 rounded-xl bg-[#F6FAF7] dark:bg-[#0B1410] border border-[#DCE7DF] dark:border-[#1E3129] text-xs text-[#0F1E17] dark:text-white leading-relaxed focus:outline-none focus:ring-2 focus:ring-[#15803D]/25"
          />
          <p className="text-[11px] text-[#55695E] dark:text-[#9BB2A5]">{analisisHelper}</p>
          {extraConfigSlot}
        </div>

        <div className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-bold text-[#0F1E17] dark:text-white">
              Penandatangan Resmi (Dapat Diedit)
            </p>
            {showKotaTanggal && (
              <input
                value={signatories.kotaTanggal || ''}
                onChange={(e) => onSignatoriesChange({ kotaTanggal: e.target.value })}
                placeholder="Karawang, dd/mm/yyyy"
                className="w-44 px-2.5 py-1 rounded-lg bg-[#F6FAF7] dark:bg-[#0B1410] border border-[#DCE7DF] dark:border-[#1E3129] text-[11px] text-[#0F1E17] dark:text-white"
              />
            )}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
            <div className="space-y-1.5 rounded-xl bg-[#F6FAF7] dark:bg-[#0B1410] border border-[#DCE7DF] dark:border-[#1E3129] p-3">
              <span className="text-[10px] font-bold uppercase tracking-wider text-[#55695E]">
                Mengetahui
              </span>
              <input
                value={signatories.mengetahuiJabatan}
                onChange={(e) => onSignatoriesChange({ mengetahuiJabatan: e.target.value })}
                placeholder="Jabatan Mengetahui"
                className={inputCls}
              />
              <input
                value={signatories.mengetahuiNama}
                onChange={(e) => onSignatoriesChange({ mengetahuiNama: e.target.value })}
                placeholder="Nama Mengetahui"
                className={`${inputCls} font-semibold`}
              />
              <input
                value={signatories.mengetahuiNip || ''}
                onChange={(e) => onSignatoriesChange({ mengetahuiNip: e.target.value })}
                placeholder="NIP (opsional)"
                className={`${inputCls} font-mono text-[11px]`}
              />
            </div>

            <div className="space-y-1.5 rounded-xl bg-[#F6FAF7] dark:bg-[#0B1410] border border-[#DCE7DF] dark:border-[#1E3129] p-3">
              <span className="text-[10px] font-bold uppercase tracking-wider text-[#55695E]">
                Pembuat Laporan
              </span>
              <input
                value={signatories.pembuatJabatan}
                onChange={(e) => onSignatoriesChange({ pembuatJabatan: e.target.value })}
                placeholder="Jabatan Pembuat"
                className={inputCls}
              />
              <input
                value={signatories.pembuatNama}
                onChange={(e) => onSignatoriesChange({ pembuatNama: e.target.value })}
                placeholder="Nama Pembuat"
                className={`${inputCls} font-semibold`}
              />
              <input
                value={signatories.pembuatNip || ''}
                onChange={(e) => onSignatoriesChange({ pembuatNip: e.target.value })}
                placeholder="NIP (opsional)"
                className={`${inputCls} font-mono text-[11px]`}
              />
            </div>

            {showThirdSignatory && (
              <div className="sm:col-span-2 space-y-1.5 rounded-xl bg-[#F6FAF7] dark:bg-[#0B1410] border border-[#DCE7DF] dark:border-[#1E3129] p-3">
                <span className="text-[10px] font-bold uppercase tracking-wider text-[#55695E]">
                  Pejabat Mengetahui Tambahan (Opsional · Kolom Tanda Tangan ke-3)
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <input
                    value={signatories.thirdJabatan || ''}
                    onChange={(e) => onSignatoriesChange({ thirdJabatan: e.target.value })}
                    placeholder="Jabatan"
                    className={inputCls}
                  />
                  <input
                    value={signatories.thirdNama || ''}
                    onChange={(e) => onSignatoriesChange({ thirdNama: e.target.value })}
                    placeholder="Nama Pejabat"
                    className={`${inputCls} font-semibold`}
                  />
                  <input
                    value={signatories.thirdNip || ''}
                    onChange={(e) => onSignatoriesChange({ thirdNip: e.target.value })}
                    placeholder="NIP"
                    className={`${inputCls} font-mono text-[11px]`}
                  />
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Live Preview Canvas */}
      <div className="rounded-2xl bg-[#EEF3EF] dark:bg-[#08100D] border border-[#DCE7DF] dark:border-[#1E3129] p-4 sm:p-6">
        {previewMode === 'pdf' ? (
          <div className="max-w-[820px] mx-auto bg-white text-slate-900 rounded-xl shadow-lg border border-slate-200 p-6 sm:p-9 space-y-5">
            {a4Preview}
          </div>
        ) : (
          <div className="max-w-[920px] mx-auto">{pptxPreview}</div>
        )}
      </div>

      {/* Report History Table */}
      {historyRows && (
        <div className="rounded-2xl bg-white dark:bg-[#111D18] border border-[#DCE7DF] dark:border-[#1E3129] overflow-hidden">
          <div className="px-5 py-3.5 border-b border-[#DCE7DF] dark:border-[#1E3129] flex items-center justify-between gap-2">
            <h4 className="text-xs font-bold text-[#0F1E17] dark:text-white">{historyTitle}</h4>
            <span className="text-[11px] font-mono text-[#55695E] dark:text-[#9BB2A5] tabular-nums">
              {historyRows.length} catatan
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead>
                <tr className="bg-[#F6FAF7] dark:bg-[#0B1410] text-[#55695E] dark:text-[#9BB2A5] border-b border-[#DCE7DF] dark:border-[#1E3129]">
                  <th className="py-2.5 px-4 font-semibold">Waktu (WIB)</th>
                  <th className="py-2.5 px-4 font-semibold">Format</th>
                  <th className="py-2.5 px-4 font-semibold">Periode</th>
                  <th className="py-2.5 px-4 font-semibold">Ringkasan</th>
                  <th className="py-2.5 px-4 font-semibold">Pembuat</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EEF3EF] dark:divide-[#192821]">
                {historyRows.length === 0 ? (
                  <tr>
                    <td
                      colSpan={5}
                      className="py-7 px-4 text-center text-xs text-[#6B7E73] dark:text-[#869D90]"
                    >
                      Belum ada riwayat unduhan laporan untuk unit ini.
                    </td>
                  </tr>
                ) : (
                  historyRows.map((row) => (
                    <tr
                      key={row.id}
                      className="hover:bg-[#F9FCFA] dark:hover:bg-[#14231D] transition-colors"
                    >
                      <td className="py-2.5 px-4 font-mono text-[11px] whitespace-nowrap tabular-nums text-[#334155] dark:text-[#CBD5E1]">
                        {row.timestamp}
                      </td>
                      <td className="py-2.5 px-4 font-bold text-[#064E3B] dark:text-[#34D399] whitespace-nowrap">
                        {row.format}
                      </td>
                      <td className="py-2.5 px-4 text-[#0F1E17] dark:text-white whitespace-nowrap">
                        {row.periodeLabel}
                      </td>
                      <td className="py-2.5 px-4 text-[#55695E] dark:text-[#9BB2A5] font-mono text-[11px] tabular-nums">
                        {row.ringkasan}
                      </td>
                      <td className="py-2.5 px-4 text-[#0F1E17] dark:text-white whitespace-nowrap">
                        {row.pembuat}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
