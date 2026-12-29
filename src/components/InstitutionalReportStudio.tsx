import { useEffect, useState, type ChangeEvent, type ReactNode } from 'react';
import {
  Download,
  FileSpreadsheet,
  FileText,
  ImagePlus,
  Plus,
  Presentation,
  RotateCcw,
  Sparkles,
  Trash2,
} from 'lucide-react';
import type {
  BrandLogosConfig,
  BudgetItem,
  EquipmentItem,
  FeedbackItem,
  InstitutionalReportDataset,
  InstitutionalReportFormState,
  IssueItem,
  RtlItem,
  SdmItem,
  WorkProgramItem,
} from '../shared/institutionalReport';
import {
  clearReportDraft,
  formatRupiah,
  loadBrandLogos,
  loadReportDraft,
  saveBrandLogos,
  saveReportDraft,
} from '../shared/institutionalReport';
import { InstitutionalReportPreview } from './InstitutionalReportPreview';

export type EditorTabKey =
  | 'sampul'
  | 'pendahuluan'
  | 'profil'
  | 'operasional'
  | 'mutu'
  | 'anggaran'
  | 'kendala'
  | 'rtl'
  | 'penutup';

interface InstitutionalReportStudioProps {
  dataset: InstitutionalReportDataset;
  filterSlot?: ReactNode;
  extraRightFooter?: ReactNode;
  onExportExcel?: () => void;
  excelLabel?: string;
  onGenerateAiNarrative?: () => Promise<void>;
  generatingAi?: boolean;
  onExportCompleted?: (format: 'PDF_A4' | 'PDF_16x9' | 'PPTX_16x9') => void;
  onToast: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

const INPUT_CLS =
  'w-full px-3 py-1.5 rounded-xl bg-[#F6FAF7] dark:bg-[#0B1410] border border-[#DCE5DF] dark:border-[#243B31] text-xs text-[#0F1E17] dark:text-white focus:outline-none focus:border-[#15803D]';
const LABEL_CLS = 'block text-[11px] font-semibold text-[#55695E] dark:text-[#9BB2A5] mb-1';

const EDITOR_TABS: Array<{ key: EditorTabKey; label: string }> = [
  { key: 'sampul', label: 'Sampul & Kop' },
  { key: 'pendahuluan', label: 'I. Pendahuluan' },
  { key: 'profil', label: 'II. SDM & Alat' },
  { key: 'operasional', label: 'III. Operasional' },
  { key: 'mutu', label: 'IV. Mutu & Keluhan' },
  { key: 'anggaran', label: 'V. Anggaran' },
  { key: 'kendala', label: 'VI. Kendala' },
  { key: 'rtl', label: 'VII. RTL' },
  { key: 'penutup', label: 'VIII. Penutup' },
];

export function InstitutionalReportStudio({
  dataset,
  filterSlot,
  extraRightFooter,
  onExportExcel,
  excelLabel = 'Excel .xlsx',
  onGenerateAiNarrative,
  generatingAi = false,
  onExportCompleted,
  onToast,
}: InstitutionalReportStudioProps) {
  const [activeTab, setActiveTab] = useState<EditorTabKey>('sampul');
  const [previewMode, setPreviewMode] = useState<'a4' | 'slide'>('a4');
  const [a4PageIdx, setA4PageIdx] = useState(0);
  const [slideIdx, setSlideIdx] = useState(0);

  const [form, setForm] = useState<InstitutionalReportFormState>(() =>
    loadReportDraft(dataset.moduleKey, dataset.scopeKey, dataset.periodKey, dataset.defaultForm)
  );
  const [brandLogos, setBrandLogos] = useState<BrandLogosConfig>(() => loadBrandLogos());
  const [exporting, setExporting] = useState<'pdf_a4' | 'pdf_slide' | 'pptx' | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);

  // Sync draft when scope or period changes
  useEffect(() => {
    setForm(loadReportDraft(dataset.moduleKey, dataset.scopeKey, dataset.periodKey, dataset.defaultForm));
  }, [dataset.moduleKey, dataset.scopeKey, dataset.periodKey, dataset.defaultForm]);

  const updateForm = (updater: (prev: InstitutionalReportFormState) => InstitutionalReportFormState) => {
    setForm((prev) => {
      const next = updater(prev);
      saveReportDraft(dataset.moduleKey, dataset.scopeKey, dataset.periodKey, next);
      return next;
    });
  };

  const handleResetTemplate = () => {
    clearReportDraft(dataset.moduleKey, dataset.scopeKey, dataset.periodKey);
    setForm(dataset.defaultForm);
    setConfirmReset(false);
    onToast('Isian 8 bab dikembalikan ke template otomatis berbasis data sistem.', 'info');
  };

  const handleLogoUpload = (key: keyof BrandLogosConfig) => (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 1_200_000) {
      onToast('Ukuran logo maksimal 1.2 MB agar dokumen tetap ringan.', 'error');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = typeof reader.result === 'string' ? reader.result : '';
      const next = { ...brandLogos, [key]: dataUrl };
      setBrandLogos(next);
      saveBrandLogos(next);
      onToast('Logo institusi berhasil disimpan untuk kop dokumen & slide.', 'success');
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleClearLogo = (key: keyof BrandLogosConfig) => {
    const next = { ...brandLogos, [key]: '' };
    setBrandLogos(next);
    saveBrandLogos(next);
  };

  const handleExportPdfA4 = async () => {
    setExporting('pdf_a4');
    try {
      const { exportInstitutionalPdfA4 } = await import('../lib/institutionalReportExporter');
      await exportInstitutionalPdfA4(dataset, form, brandLogos);
      onExportCompleted?.('PDF_A4');
      onToast(`Dokumen PDF A4 resmi (${dataset.periodLabel}) berhasil diunduh.`, 'success');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Gagal membuat dokumen PDF A4.', 'error');
    } finally {
      setExporting(null);
    }
  };

  const handleExportPdfSlide = async () => {
    setExporting('pdf_slide');
    try {
      const { exportInstitutionalPdf16x9 } = await import('../lib/institutionalReportExporter');
      await exportInstitutionalPdf16x9(dataset, form, brandLogos);
      onExportCompleted?.('PDF_16x9');
      onToast(`PDF Presentasi 16:9 (${dataset.periodLabel}) berhasil diunduh.`, 'success');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Gagal membuat PDF Presentasi 16:9.', 'error');
    } finally {
      setExporting(null);
    }
  };

  const handleExportPptx = async () => {
    setExporting('pptx');
    try {
      const { exportInstitutionalPptx16x9 } = await import('../lib/institutionalReportExporter');
      await exportInstitutionalPptx16x9(dataset, form, brandLogos);
      onExportCompleted?.('PPTX_16x9');
      onToast(`Presentasi PowerPoint PPTX 16:9 (${dataset.periodLabel}) berhasil diunduh.`, 'success');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Gagal membuat presentasi PPTX 16:9.', 'error');
    } finally {
      setExporting(null);
    }
  };

  // Jump preview page smoothly when user clicks a chapter tab
  const handleSelectEditorTab = (tab: EditorTabKey) => {
    setActiveTab(tab);
    if (tab === 'sampul') {
      setA4PageIdx(0);
      setSlideIdx(0);
      return;
    }
    const order: EditorTabKey[] = form.includeBudget
      ? ['pendahuluan', 'profil', 'operasional', 'mutu', 'anggaran', 'kendala', 'rtl', 'penutup']
      : ['pendahuluan', 'profil', 'operasional', 'mutu', 'kendala', 'rtl', 'penutup'];
    const idx = order.indexOf(tab);
    if (idx >= 0) {
      setA4PageIdx(idx + 3); // 0=cover, 1=pengantar, 2=toc, 3+=chapters
      setSlideIdx(idx + 1); // 0=cover, 1+=chapters
    }
  };

  const totalPagu = form.budgetList.reduce((a, b) => a + (Number(b.pagu) || 0), 0);
  const totalReal = form.budgetList.reduce((a, b) => a + (Number(b.realisasi) || 0), 0);

  return (
    <div className="space-y-5">
      {/* Top Action & Export Strip */}
      <div className="bg-white dark:bg-[#111D18] border border-[#DCE5DF] dark:border-[#243B31] rounded-3xl p-4 sm:p-5 flex flex-col xl:flex-row xl:items-center justify-between gap-4">
        <div className="space-y-0.5 min-w-0">
          <h2 className="text-base sm:text-lg font-extrabold text-[#0F1E17] dark:text-white truncate">
            Studio Laporan Resmi 8 Bab · {dataset.unitShortName}
          </h2>
          <p className="text-xs text-[#55695E] dark:text-[#9BB2A5]">
            {dataset.periodLabel} · Cutoff {form.cutoffDate} · Format A4 Resmi &amp; Presentasi 16:9
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {onGenerateAiNarrative && (
            <button
              type="button"
              onClick={onGenerateAiNarrative}
              disabled={generatingAi}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-2xl bg-[#E8F5EC] dark:bg-[#163125] hover:bg-[#D5ECDC] text-[#064E3B] dark:text-[#34D399] text-xs font-bold cursor-pointer disabled:opacity-60 whitespace-nowrap shrink-0"
            >
              <Sparkles className="w-3.5 h-3.5" />
              {generatingAi ? 'Menyusun AI...' : 'Narasi AI'}
            </button>
          )}
          <button
            type="button"
            disabled={exporting !== null}
            onClick={handleExportPdfA4}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-2xl bg-[#064E3B] hover:bg-[#053D2E] text-white text-xs font-bold cursor-pointer disabled:opacity-60 whitespace-nowrap shrink-0"
          >
            <Download className="w-3.5 h-3.5" />
            {exporting === 'pdf_a4' ? 'Menyusun...' : 'PDF A4 Resmi'}
          </button>
          <button
            type="button"
            disabled={exporting !== null}
            onClick={handleExportPdfSlide}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-2xl bg-[#4A6B22] hover:bg-[#3B561B] text-white text-xs font-bold cursor-pointer disabled:opacity-60 whitespace-nowrap shrink-0"
          >
            <FileText className="w-3.5 h-3.5" />
            {exporting === 'pdf_slide' ? 'Menyusun...' : 'PDF Slide 16:9'}
          </button>
          <button
            type="button"
            disabled={exporting !== null}
            onClick={handleExportPptx}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-2xl bg-[#15803D] hover:bg-[#166534] text-white text-xs font-bold cursor-pointer disabled:opacity-60 whitespace-nowrap shrink-0"
          >
            <Presentation className="w-3.5 h-3.5" />
            {exporting === 'pptx' ? 'Menyusun...' : 'PPTX 16:9'}
          </button>
          {onExportExcel && (
            <button
              type="button"
              onClick={onExportExcel}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-2xl border border-[#DCE5DF] dark:border-[#243B31] hover:border-[#15803D] text-xs font-bold text-[#0F1E17] dark:text-white cursor-pointer whitespace-nowrap shrink-0"
            >
              <FileSpreadsheet className="w-3.5 h-3.5 text-[#15803D] dark:text-[#34D399]" />
              {excelLabel}
            </button>
          )}
        </div>
      </div>

      {/* Main 2-Column Studio Grid */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        {/* LEFT COLUMN: Filter Slot + Structured 8-Chapter Editor */}
        <div className="xl:col-span-5 space-y-4">
          {filterSlot && (
            <div className="bg-white dark:bg-[#111D18] border border-[#DCE5DF] dark:border-[#243B31] rounded-3xl p-4 sm:p-5">
              {filterSlot}
            </div>
          )}

          <div className="bg-white dark:bg-[#111D18] border border-[#DCE5DF] dark:border-[#243B31] rounded-3xl p-4 sm:p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold text-[#0F1E17] dark:text-white">Editor Terstruktur 8 Bab</h3>
                <p className="text-[11px] text-[#55695E] dark:text-[#9BB2A5]">
                  Otomatis tersimpan · Pratinjau diperbarui seketika
                </p>
              </div>
              {!confirmReset ? (
                <button
                  type="button"
                  onClick={() => setConfirmReset(true)}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border border-[#DCE5DF] dark:border-[#243B31] text-[11px] font-semibold text-[#55695E] dark:text-[#9BB2A5] hover:text-[#15803D] cursor-pointer whitespace-nowrap shrink-0"
                >
                  <RotateCcw className="w-3 h-3" />
                  Reset Template
                </button>
              ) : (
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={handleResetTemplate}
                    className="px-2.5 py-1 rounded-lg bg-red-600 text-white text-[11px] font-bold cursor-pointer"
                  >
                    Ya, Reset
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmReset(false)}
                    className="px-2 py-1 rounded-lg bg-[#F3F6F4] dark:bg-[#0B1410] text-[11px] font-semibold cursor-pointer"
                  >
                    Batal
                  </button>
                </div>
              )}
            </div>

            {/* Chapter Tabs */}
            <div className="flex flex-wrap gap-1.5 pb-2 border-b border-[#E6EEE9] dark:border-[#1E3129]">
              {EDITOR_TABS.map((t) => (
                <button
                  key={t.key}
                  type="button"
                  onClick={() => handleSelectEditorTab(t.key)}
                  className={`px-2.5 py-1.5 rounded-xl text-[11px] font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    activeTab === t.key
                      ? 'bg-[#064E3B] text-white'
                      : 'bg-[#F3F6F4] dark:bg-[#0B1410] text-[#55695E] dark:text-[#9BB2A5] hover:text-[#0F1E17] dark:hover:text-white'
                  }`}
                >
                  {t.label}
                  {t.key === 'anggaran' && !form.includeBudget ? ' (Off)' : ''}
                </button>
              ))}
            </div>

            {/* TAB 0: SAMPUL, KATA PENGANTAR, PENANDATANGAN & LOGO KOP */}
            {activeTab === 'sampul' && (
              <div className="space-y-3">
                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className={LABEL_CLS}>Tanggal Cutoff (dd/mm/yyyy)</label>
                    <input
                      value={form.cutoffDate}
                      onChange={(e) => updateForm((p) => ({ ...p, cutoffDate: e.target.value }))}
                      placeholder="21/12/2026"
                      className={`${INPUT_CLS} font-mono`}
                    />
                  </div>
                  <div>
                    <label className={LABEL_CLS}>Tanggal Pengesahan</label>
                    <input
                      value={form.tanggalPengesahan}
                      onChange={(e) => updateForm((p) => ({ ...p, tanggalPengesahan: e.target.value }))}
                      placeholder="21 Desember 2026"
                      className={INPUT_CLS}
                    />
                  </div>
                </div>

                {/* Optional Additional Logos (Karawang & Kemenkes) */}
                <div className="rounded-2xl bg-[#F6FAF7] dark:bg-[#0B1410] border border-[#DCE5DF] dark:border-[#243B31] p-3 space-y-2">
                  <div className="text-[11px] font-bold text-[#064E3B] dark:text-[#34D399]">
                    Kop 3 Logo Institusi (Logo RSUD Otomatis Terpasang)
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div className="space-y-1">
                      <label className="inline-flex items-center justify-center gap-1.5 w-full px-2.5 py-1.5 rounded-xl bg-white dark:bg-[#111D18] border border-[#DCE5DF] dark:border-[#243B31] text-[11px] font-semibold cursor-pointer hover:border-[#15803D]">
                        <ImagePlus className="w-3.5 h-3.5 text-[#15803D]" />
                        {brandLogos.karawangLogoDataUrl ? 'Ganti Logo Karawang' : 'Unggah Logo Karawang'}
                        <input type="file" accept="image/*" onChange={handleLogoUpload('karawangLogoDataUrl')} className="hidden" />
                      </label>
                      {brandLogos.karawangLogoDataUrl && (
                        <button
                          type="button"
                          onClick={() => handleClearLogo('karawangLogoDataUrl')}
                          className="text-[10px] text-red-600 hover:underline cursor-pointer"
                        >
                          Hapus Logo Karawang
                        </button>
                      )}
                    </div>
                    <div className="space-y-1">
                      <label className="inline-flex items-center justify-center gap-1.5 w-full px-2.5 py-1.5 rounded-xl bg-white dark:bg-[#111D18] border border-[#DCE5DF] dark:border-[#243B31] text-[11px] font-semibold cursor-pointer hover:border-[#15803D]">
                        <ImagePlus className="w-3.5 h-3.5 text-[#15803D]" />
                        {brandLogos.kemenkesLogoDataUrl ? 'Ganti Logo Kemenkes' : 'Unggah Logo Kemenkes'}
                        <input type="file" accept="image/*" onChange={handleLogoUpload('kemenkesLogoDataUrl')} className="hidden" />
                      </label>
                      {brandLogos.kemenkesLogoDataUrl && (
                        <button
                          type="button"
                          onClick={() => handleClearLogo('kemenkesLogoDataUrl')}
                          className="text-[10px] text-red-600 hover:underline cursor-pointer"
                        >
                          Hapus Logo Kemenkes
                        </button>
                      )}
                    </div>
                  </div>
                </div>

                <div>
                  <label className={LABEL_CLS}>Paragraf Kata Pengantar (pisahkan per baris kosong)</label>
                  <textarea
                    rows={4}
                    value={form.kataPengantar.join('\n\n')}
                    onChange={(e) =>
                      updateForm((p) => ({
                        ...p,
                        kataPengantar: e.target.value
                          .split(/\n\s*\n/)
                          .map((s) => s.trim())
                          .filter(Boolean),
                      }))
                    }
                    className={`${INPUT_CLS} leading-relaxed`}
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1 border-t border-[#E6EEE9] dark:border-[#1E3129]">
                  <div className="space-y-1.5">
                    <div className="text-[11px] font-bold text-[#15803D] dark:text-[#34D399]">Pembuat / Kepala Unit</div>
                    <input
                      value={form.jabatanPembuat}
                      onChange={(e) => updateForm((p) => ({ ...p, jabatanPembuat: e.target.value }))}
                      placeholder="Jabatan Pembuat"
                      className={INPUT_CLS}
                    />
                    <input
                      value={form.namaPembuat}
                      onChange={(e) => updateForm((p) => ({ ...p, namaPembuat: e.target.value }))}
                      placeholder="Nama Lengkap"
                      className={INPUT_CLS}
                    />
                    <input
                      value={form.nipPembuat}
                      onChange={(e) => updateForm((p) => ({ ...p, nipPembuat: e.target.value }))}
                      placeholder="NIP (opsional)"
                      className={`${INPUT_CLS} font-mono`}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <div className="text-[11px] font-bold text-[#15803D] dark:text-[#34D399]">Mengetahui (Pimpinan)</div>
                    <input
                      value={form.jabatanMengetahui}
                      onChange={(e) => updateForm((p) => ({ ...p, jabatanMengetahui: e.target.value }))}
                      placeholder="Jabatan Mengetahui"
                      className={INPUT_CLS}
                    />
                    <input
                      value={form.namaMengetahui}
                      onChange={(e) => updateForm((p) => ({ ...p, namaMengetahui: e.target.value }))}
                      placeholder="Nama Lengkap"
                      className={INPUT_CLS}
                    />
                    <input
                      value={form.nipMengetahui}
                      onChange={(e) => updateForm((p) => ({ ...p, nipMengetahui: e.target.value }))}
                      placeholder="NIP (opsional)"
                      className={`${INPUT_CLS} font-mono`}
                    />
                  </div>
                </div>
              </div>
            )}

            {/* TAB 1: BAB I PENDAHULUAN */}
            {activeTab === 'pendahuluan' && (
              <div className="space-y-3">
                <div>
                  <label className={LABEL_CLS}>Latar Belakang (pisahkan paragraf dengan baris kosong)</label>
                  <textarea
                    rows={4}
                    value={form.latarBelakang.join('\n\n')}
                    onChange={(e) =>
                      updateForm((p) => ({
                        ...p,
                        latarBelakang: e.target.value.split(/\n\s*\n/).map((s) => s.trim()).filter(Boolean),
                      }))
                    }
                    className={INPUT_CLS}
                  />
                </div>
                <div>
                  <label className={LABEL_CLS}>Tugas Pokok &amp; Fungsi Unit (1 poin per baris)</label>
                  <textarea
                    rows={4}
                    value={form.tugasPokokFungsi.join('\n')}
                    onChange={(e) =>
                      updateForm((p) => ({
                        ...p,
                        tugasPokokFungsi: e.target.value.split('\n').map((s) => s.trim()).filter(Boolean),
                      }))
                    }
                    className={INPUT_CLS}
                  />
                </div>
                <div>
                  <label className={LABEL_CLS}>Tujuan Umum Pelaporan</label>
                  <textarea
                    rows={2}
                    value={form.tujuanUmum}
                    onChange={(e) => updateForm((p) => ({ ...p, tujuanUmum: e.target.value }))}
                    className={INPUT_CLS}
                  />
                </div>
                <div>
                  <label className={LABEL_CLS}>Tujuan Khusus (1 poin per baris)</label>
                  <textarea
                    rows={3}
                    value={form.tujuanKhusus.join('\n')}
                    onChange={(e) =>
                      updateForm((p) => ({
                        ...p,
                        tujuanKhusus: e.target.value.split('\n').map((s) => s.trim()).filter(Boolean),
                      }))
                    }
                    className={INPUT_CLS}
                  />
                </div>
                <div className="pt-2 border-t border-[#E6EEE9] dark:border-[#1E3129] space-y-2">
                  <div className="text-[11px] font-bold text-[#064E3B] dark:text-[#34D399]">Struktur Organisasi Singkat (Bagan Visual)</div>
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      value={form.orgAtasan}
                      onChange={(e) => updateForm((p) => ({ ...p, orgAtasan: e.target.value }))}
                      placeholder="Unit Atasan Langsung"
                      className={INPUT_CLS}
                    />
                    <input
                      value={form.orgKepalaUnit}
                      onChange={(e) => updateForm((p) => ({ ...p, orgKepalaUnit: e.target.value }))}
                      placeholder="Jabatan Kepala Unit"
                      className={INPUT_CLS}
                    />
                  </div>
                  <div className="space-y-1.5">
                    {form.orgTim.map((tm, idx) => (
                      <div key={idx} className="grid grid-cols-5 gap-1.5">
                        <input
                          value={tm.title}
                          onChange={(e) =>
                            updateForm((p) => {
                              const next = [...p.orgTim];
                              next[idx] = { ...next[idx], title: e.target.value };
                              return { ...p, orgTim: next };
                            })
                          }
                          placeholder="Nama Tim"
                          className={`${INPUT_CLS} col-span-2`}
                        />
                        <input
                          value={tm.detail}
                          onChange={(e) =>
                            updateForm((p) => {
                              const next = [...p.orgTim];
                              next[idx] = { ...next[idx], detail: e.target.value };
                              return { ...p, orgTim: next };
                            })
                          }
                          placeholder="Uraian fungsi singkat"
                          className={`${INPUT_CLS} col-span-3`}
                        />
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* TAB 2: BAB II PROFIL & SUMBER DAYA UNIT */}
            {activeTab === 'profil' && (
              <div className="space-y-4">
                {/* SDM */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold text-[#064E3B] dark:text-[#34D399]">
                      Jumlah &amp; Kompetensi SDM (Sertifikasi/Pelatihan)
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        updateForm((p) => ({
                          ...p,
                          sdmList: [
                            ...p.sdmList,
                            {
                              id: `sdm-${Date.now()}`,
                              profesi: 'Tenaga Kesehatan Baru',
                              jumlah: 1,
                              pendidikanKompetensi: 'D3 / S1',
                              sertifikasiPelatihan: 'BHD, PPI',
                              keterangan: 'Aktif',
                            } satisfies SdmItem,
                          ],
                        }))
                      }
                      className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-[#E8F5EC] dark:bg-[#163125] text-[#15803D] dark:text-[#34D399] text-[11px] font-bold cursor-pointer"
                    >
                      <Plus className="w-3 h-3" /> Tambah SDM
                    </button>
                  </div>
                  <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
                    {form.sdmList.map((s, idx) => (
                      <div key={s.id} className="p-2.5 rounded-2xl bg-[#F6FAF7] dark:bg-[#0B1410] border border-[#DCE5DF] dark:border-[#243B31] space-y-1.5">
                        <div className="flex items-center gap-1.5">
                          <input
                            value={s.profesi}
                            onChange={(e) =>
                              updateForm((p) => {
                                const list = [...p.sdmList];
                                list[idx] = { ...list[idx], profesi: e.target.value };
                                return { ...p, sdmList: list };
                              })
                            }
                            placeholder="Profesi / Jabatan"
                            className={`${INPUT_CLS} flex-1`}
                          />
                          <input
                            type="number"
                            min={0}
                            value={s.jumlah}
                            onChange={(e) =>
                              updateForm((p) => {
                                const list = [...p.sdmList];
                                list[idx] = { ...list[idx], jumlah: Number(e.target.value) || 0 };
                                return { ...p, sdmList: list };
                              })
                            }
                            className={`${INPUT_CLS} w-16 font-mono text-center`}
                          />
                          <button
                            type="button"
                            onClick={() => updateForm((p) => ({ ...p, sdmList: p.sdmList.filter((x) => x.id !== s.id) }))}
                            className="p-1.5 text-red-500 hover:bg-red-50 dark:hover:bg-red-950/30 rounded-lg cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                        <div className="grid grid-cols-2 gap-1.5">
                          <input
                            value={s.pendidikanKompetensi}
                            onChange={(e) =>
                              updateForm((p) => {
                                const list = [...p.sdmList];
                                list[idx] = { ...list[idx], pendidikanKompetensi: e.target.value };
                                return { ...p, sdmList: list };
                              })
                            }
                            placeholder="Pendidikan / Kompetensi"
                            className={INPUT_CLS}
                          />
                          <input
                            value={s.sertifikasiPelatihan}
                            onChange={(e) =>
                              updateForm((p) => {
                                const list = [...p.sdmList];
                                list[idx] = { ...list[idx], sertifikasiPelatihan: e.target.value };
                                return { ...p, sdmList: list };
                              })
                            }
                            placeholder="Sertifikasi / Pelatihan"
                            className={INPUT_CLS}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Jam Operasional */}
                <div className="grid grid-cols-1 gap-2">
                  <div>
                    <label className={LABEL_CLS}>Jam Operasional Unit</label>
                    <textarea
                      rows={2}
                      value={form.jamOperasional}
                      onChange={(e) => updateForm((p) => ({ ...p, jamOperasional: e.target.value }))}
                      className={INPUT_CLS}
                    />
                  </div>
                  <div>
                    <label className={LABEL_CLS}>Pengaturan Shift Dinas</label>
                    <textarea
                      rows={2}
                      value={form.pengaturanShift}
                      onChange={(e) => updateForm((p) => ({ ...p, pengaturanShift: e.target.value }))}
                      className={INPUT_CLS}
                    />
                  </div>
                </div>

                {/* Alat Medis & Kalibrasi */}
                <div className="space-y-2 pt-2 border-t border-[#E6EEE9] dark:border-[#1E3129]">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold text-[#064E3B] dark:text-[#34D399]">
                      Kelengkapan &amp; Kalibrasi Alat Medis
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        updateForm((p) => ({
                          ...p,
                          equipmentList: [
                            ...p.equipmentList,
                            {
                              id: `eq-${Date.now()}`,
                              namaAlat: 'Alat Medis Baru',
                              jumlah: 1,
                              kondisiLayak: 1,
                              statusKalibrasi: 'Terkalibrasi',
                              jadwalKalibrasi: `Triwulan IV ${dataset.year}`,
                              keterangan: 'Layak pakai',
                            } satisfies EquipmentItem,
                          ],
                        }))
                      }
                      className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-[#E8F5EC] dark:bg-[#163125] text-[#15803D] dark:text-[#34D399] text-[11px] font-bold cursor-pointer"
                    >
                      <Plus className="w-3 h-3" /> Tambah Alat
                    </button>
                  </div>
                  <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
                    {form.equipmentList.map((eq, idx) => (
                      <div key={eq.id} className="p-2.5 rounded-2xl bg-[#F6FAF7] dark:bg-[#0B1410] border border-[#DCE5DF] dark:border-[#243B31] space-y-1.5">
                        <div className="flex items-center gap-1.5">
                          <input
                            value={eq.namaAlat}
                            onChange={(e) =>
                              updateForm((p) => {
                                const list = [...p.equipmentList];
                                list[idx] = { ...list[idx], namaAlat: e.target.value };
                                return { ...p, equipmentList: list };
                              })
                            }
                            placeholder="Nama Alat Medis"
                            className={`${INPUT_CLS} flex-1`}
                          />
                          <input
                            type="number"
                            min={0}
                            value={eq.jumlah}
                            title="Total unit"
                            onChange={(e) =>
                              updateForm((p) => {
                                const list = [...p.equipmentList];
                                list[idx] = { ...list[idx], jumlah: Number(e.target.value) || 0 };
                                return { ...p, equipmentList: list };
                              })
                            }
                            className={`${INPUT_CLS} w-14 font-mono text-center`}
                          />
                          <input
                            type="number"
                            min={0}
                            value={eq.kondisiLayak}
                            title="Layak pakai"
                            onChange={(e) =>
                              updateForm((p) => {
                                const list = [...p.equipmentList];
                                list[idx] = { ...list[idx], kondisiLayak: Number(e.target.value) || 0 };
                                return { ...p, equipmentList: list };
                              })
                            }
                            className={`${INPUT_CLS} w-14 font-mono text-center`}
                          />
                          <button
                            type="button"
                            onClick={() => updateForm((p) => ({ ...p, equipmentList: p.equipmentList.filter((x) => x.id !== eq.id) }))}
                            className="p-1.5 text-red-500 hover:bg-red-50 dark:hover:bg-red-950/30 rounded-lg cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                        <div className="grid grid-cols-2 gap-1.5">
                          <select
                            value={eq.statusKalibrasi}
                            onChange={(e) =>
                              updateForm((p) => {
                                const list = [...p.equipmentList];
                                list[idx] = { ...list[idx], statusKalibrasi: e.target.value as EquipmentItem['statusKalibrasi'] };
                                return { ...p, equipmentList: list };
                              })
                            }
                            className={INPUT_CLS}
                          >
                            <option value="Terkalibrasi">Terkalibrasi</option>
                            <option value="Jadwal Ulang">Jadwal Ulang</option>
                            <option value="Perlu Kalibrasi">Perlu Kalibrasi</option>
                            <option value="Perbaikan">Perbaikan</option>
                          </select>
                          <input
                            value={eq.jadwalKalibrasi}
                            onChange={(e) =>
                              updateForm((p) => {
                                const list = [...p.equipmentList];
                                list[idx] = { ...list[idx], jadwalKalibrasi: e.target.value };
                                return { ...p, equipmentList: list };
                              })
                            }
                            placeholder="Jadwal Kalibrasi"
                            className={INPUT_CLS}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* TAB 3: BAB III CAPAIAN OPERASIONAL & PROGRAM KERJA */}
            {activeTab === 'operasional' && (
              <div className="space-y-3">
                <div className="rounded-2xl bg-[#ECFDF5] dark:bg-[#10261D] border border-[#A7F3D0] dark:border-[#1E4635] p-3 text-[11px] text-[#064E3B] dark:text-[#A7F3D0]">
                  Data volume kunjungan, indikator efisiensi (BOR/ALOS/TOI/BTO/VUR/SLA), tabel komparasi, dan grafik batang ditarik <strong>otomatis dari sistem</strong> sesuai filter periode.
                </div>
                <div>
                  <label className={LABEL_CLS}>Narasi Evaluasi Capaian Operasional</label>
                  <textarea
                    rows={3}
                    value={form.evaluasiOperasional}
                    onChange={(e) => updateForm((p) => ({ ...p, evaluasiOperasional: e.target.value }))}
                    className={INPUT_CLS}
                  />
                </div>
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold text-[#064E3B] dark:text-[#34D399]">Realisasi Program Kerja Unit</span>
                    <button
                      type="button"
                      onClick={() =>
                        updateForm((p) => ({
                          ...p,
                          workPrograms: [
                            ...p.workPrograms,
                            {
                              id: `wp-${Date.now()}`,
                              program: 'Program Kerja Unit Baru',
                              jadwal: 'Bulanan',
                              target: '100%',
                              realisasi: 'Berjalan',
                              status: 'Berjalan',
                            } satisfies WorkProgramItem,
                          ],
                        }))
                      }
                      className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-[#E8F5EC] dark:bg-[#163125] text-[#15803D] dark:text-[#34D399] text-[11px] font-bold cursor-pointer"
                    >
                      <Plus className="w-3 h-3" /> Tambah Program
                    </button>
                  </div>
                  <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
                    {form.workPrograms.map((wp, idx) => (
                      <div key={wp.id} className="p-2.5 rounded-2xl bg-[#F6FAF7] dark:bg-[#0B1410] border border-[#DCE5DF] dark:border-[#243B31] space-y-1.5">
                        <div className="flex items-center gap-1.5">
                          <input
                            value={wp.program}
                            onChange={(e) =>
                              updateForm((p) => {
                                const list = [...p.workPrograms];
                                list[idx] = { ...list[idx], program: e.target.value };
                                return { ...p, workPrograms: list };
                              })
                            }
                            placeholder="Nama Program Kerja"
                            className={`${INPUT_CLS} flex-1`}
                          />
                          <button
                            type="button"
                            onClick={() => updateForm((p) => ({ ...p, workPrograms: p.workPrograms.filter((x) => x.id !== wp.id) }))}
                            className="p-1.5 text-red-500 rounded-lg cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                        <div className="grid grid-cols-3 gap-1.5">
                          <input
                            value={wp.target}
                            onChange={(e) =>
                              updateForm((p) => {
                                const list = [...p.workPrograms];
                                list[idx] = { ...list[idx], target: e.target.value };
                                return { ...p, workPrograms: list };
                              })
                            }
                            placeholder="Target"
                            className={INPUT_CLS}
                          />
                          <input
                            value={wp.realisasi}
                            onChange={(e) =>
                              updateForm((p) => {
                                const list = [...p.workPrograms];
                                list[idx] = { ...list[idx], realisasi: e.target.value };
                                return { ...p, workPrograms: list };
                              })
                            }
                            placeholder="Realisasi"
                            className={INPUT_CLS}
                          />
                          <select
                            value={wp.status}
                            onChange={(e) =>
                              updateForm((p) => {
                                const list = [...p.workPrograms];
                                list[idx] = { ...list[idx], status: e.target.value as WorkProgramItem['status'] };
                                return { ...p, workPrograms: list };
                              })
                            }
                            className={INPUT_CLS}
                          >
                            <option value="Tercapai">Tercapai</option>
                            <option value="Berjalan">Berjalan</option>
                            <option value="Perlu Percepatan">Perlu Percepatan</option>
                          </select>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* TAB 4: BAB IV MUTU, KESELAMATAN PASIEN & UMPAN BALIK */}
            {activeTab === 'mutu' && (
              <div className="space-y-3">
                <div>
                  <label className={LABEL_CLS}>Ringkasan Insiden Keselamatan Pasien (IKP / SKP)</label>
                  <textarea
                    rows={2}
                    value={form.ringkasanIkp}
                    onChange={(e) => updateForm((p) => ({ ...p, ringkasanIkp: e.target.value }))}
                    className={INPUT_CLS}
                  />
                </div>
                <div>
                  <label className={LABEL_CLS}>Ringkasan Audit &amp; Evaluasi Mutu Unit</label>
                  <textarea
                    rows={2}
                    value={form.ringkasanAuditMutu}
                    onChange={(e) => updateForm((p) => ({ ...p, ringkasanAuditMutu: e.target.value }))}
                    className={INPUT_CLS}
                  />
                </div>
                <div>
                  <label className={LABEL_CLS}>Evaluasi Capaian Indikator Mutu</label>
                  <textarea
                    rows={2}
                    value={form.evaluasiMutu}
                    onChange={(e) => updateForm((p) => ({ ...p, evaluasiMutu: e.target.value }))}
                    className={INPUT_CLS}
                  />
                </div>
                <div className="space-y-2 pt-2 border-t border-[#E6EEE9] dark:border-[#1E3129]">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold text-[#064E3B] dark:text-[#34D399]">
                      Rekap Keluhan / Saran &amp; Penyelesaiannya
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        updateForm((p) => ({
                          ...p,
                          feedbackList: [
                            ...p.feedbackList,
                            {
                              id: `fb-${Date.now()}`,
                              sumber: 'Survei IKM / Kotak Saran',
                              uraian: 'Uraian keluhan atau saran pasien',
                              jumlah: 1,
                              tindakLanjut: 'Tindak lanjut penyelesaian unit',
                              status: 'Selesai',
                            } satisfies FeedbackItem,
                          ],
                        }))
                      }
                      className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-[#E8F5EC] dark:bg-[#163125] text-[#15803D] dark:text-[#34D399] text-[11px] font-bold cursor-pointer"
                    >
                      <Plus className="w-3 h-3" /> Tambah Keluhan
                    </button>
                  </div>
                  <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
                    {form.feedbackList.map((fb, idx) => (
                      <div key={fb.id} className="p-2.5 rounded-2xl bg-[#F6FAF7] dark:bg-[#0B1410] border border-[#DCE5DF] dark:border-[#243B31] space-y-1.5">
                        <div className="flex items-center gap-1.5">
                          <input
                            value={fb.sumber}
                            onChange={(e) =>
                              updateForm((p) => {
                                const list = [...p.feedbackList];
                                list[idx] = { ...list[idx], sumber: e.target.value };
                                return { ...p, feedbackList: list };
                              })
                            }
                            placeholder="Sumber"
                            className={`${INPUT_CLS} flex-1`}
                          />
                          <input
                            type="number"
                            min={0}
                            value={fb.jumlah}
                            onChange={(e) =>
                              updateForm((p) => {
                                const list = [...p.feedbackList];
                                list[idx] = { ...list[idx], jumlah: Number(e.target.value) || 0 };
                                return { ...p, feedbackList: list };
                              })
                            }
                            className={`${INPUT_CLS} w-14 font-mono text-center`}
                          />
                          <select
                            value={fb.status}
                            onChange={(e) =>
                              updateForm((p) => {
                                const list = [...p.feedbackList];
                                list[idx] = { ...list[idx], status: e.target.value as FeedbackItem['status'] };
                                return { ...p, feedbackList: list };
                              })
                            }
                            className={`${INPUT_CLS} w-28`}
                          >
                            <option value="Selesai">Selesai</option>
                            <option value="Dalam Proses">Dalam Proses</option>
                            <option value="Terjadwal">Terjadwal</option>
                          </select>
                          <button
                            type="button"
                            onClick={() => updateForm((p) => ({ ...p, feedbackList: p.feedbackList.filter((x) => x.id !== fb.id) }))}
                            className="p-1.5 text-red-500 rounded-lg cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                        <input
                          value={fb.uraian}
                          onChange={(e) =>
                            updateForm((p) => {
                              const list = [...p.feedbackList];
                              list[idx] = { ...list[idx], uraian: e.target.value };
                              return { ...p, feedbackList: list };
                            })
                          }
                          placeholder="Uraian keluhan / saran"
                          className={INPUT_CLS}
                        />
                        <input
                          value={fb.tindakLanjut}
                          onChange={(e) =>
                            updateForm((p) => {
                              const list = [...p.feedbackList];
                              list[idx] = { ...list[idx], tindakLanjut: e.target.value };
                              return { ...p, feedbackList: list };
                            })
                          }
                          placeholder="Tindak lanjut penyelesaian"
                          className={INPUT_CLS}
                        />
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* TAB 5: BAB V REALISASI ANGGARAN (OPSIONAL) */}
            {activeTab === 'anggaran' && (
              <div className="space-y-3">
                <label className="flex items-center justify-between p-3 rounded-2xl bg-[#F6FAF7] dark:bg-[#0B1410] border border-[#DCE5DF] dark:border-[#243B31] cursor-pointer">
                  <div>
                    <div className="text-xs font-bold text-[#0F1E17] dark:text-white">
                      Sertakan Bab Realisasi Anggaran Unit
                    </div>
                    <div className="text-[11px] text-[#55695E] dark:text-[#9BB2A5]">
                      Aktifkan jika unit mengelola belanja operasional / belanja modal sendiri
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={form.includeBudget}
                    onChange={(e) => updateForm((p) => ({ ...p, includeBudget: e.target.checked }))}
                    className="w-4 h-4 accent-[#15803D] cursor-pointer"
                  />
                </label>

                {form.includeBudget ? (
                  <>
                    <div className="flex items-center justify-between text-xs px-1">
                      <span className="font-semibold text-[#55695E] dark:text-[#9BB2A5]">
                        Total Serapan: <strong className="font-mono text-[#064E3B] dark:text-[#34D399]">{formatRupiah(totalReal)}</strong> / {formatRupiah(totalPagu)}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          updateForm((p) => ({
                            ...p,
                            budgetList: [
                              ...p.budgetList,
                              {
                                id: `bg-${Date.now()}`,
                                kategori: 'Belanja Operasional',
                                uraian: 'Pos Anggaran Unit Baru',
                                pagu: 100_000_000,
                                realisasi: 75_000_000,
                              } satisfies BudgetItem,
                            ],
                          }))
                        }
                        className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-[#E8F5EC] dark:bg-[#163125] text-[#15803D] dark:text-[#34D399] text-[11px] font-bold cursor-pointer"
                      >
                        <Plus className="w-3 h-3" /> Tambah Pos
                      </button>
                    </div>

                    <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
                      {form.budgetList.map((b, idx) => (
                        <div key={b.id} className="p-2.5 rounded-2xl bg-[#F6FAF7] dark:bg-[#0B1410] border border-[#DCE5DF] dark:border-[#243B31] space-y-1.5">
                          <div className="flex items-center gap-1.5">
                            <select
                              value={b.kategori}
                              onChange={(e) =>
                                updateForm((p) => {
                                  const list = [...p.budgetList];
                                  list[idx] = { ...list[idx], kategori: e.target.value as BudgetItem['kategori'] };
                                  return { ...p, budgetList: list };
                                })
                              }
                              className={`${INPUT_CLS} w-44`}
                            >
                              <option value="Belanja Operasional">Belanja Operasional</option>
                              <option value="Belanja Modal">Belanja Modal</option>
                            </select>
                            <input
                              value={b.uraian}
                              onChange={(e) =>
                                updateForm((p) => {
                                  const list = [...p.budgetList];
                                  list[idx] = { ...list[idx], uraian: e.target.value };
                                  return { ...p, budgetList: list };
                                })
                              }
                              placeholder="Uraian pos anggaran"
                              className={`${INPUT_CLS} flex-1`}
                            />
                            <button
                              type="button"
                              onClick={() => updateForm((p) => ({ ...p, budgetList: p.budgetList.filter((x) => x.id !== b.id) }))}
                              className="p-1.5 text-red-500 rounded-lg cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                          <div className="grid grid-cols-2 gap-1.5">
                            <div>
                              <label className="text-[10px] text-[#55695E]">Target Pagu (Rp)</label>
                              <input
                                type="number"
                                min={0}
                                value={b.pagu}
                                onChange={(e) =>
                                  updateForm((p) => {
                                    const list = [...p.budgetList];
                                    list[idx] = { ...list[idx], pagu: Number(e.target.value) || 0 };
                                    return { ...p, budgetList: list };
                                  })
                                }
                                className={`${INPUT_CLS} font-mono`}
                              />
                            </div>
                            <div>
                              <label className="text-[10px] text-[#55695E]">Realisasi (Rp)</label>
                              <input
                                type="number"
                                min={0}
                                value={b.realisasi}
                                onChange={(e) =>
                                  updateForm((p) => {
                                    const list = [...p.budgetList];
                                    list[idx] = { ...list[idx], realisasi: Number(e.target.value) || 0 };
                                    return { ...p, budgetList: list };
                                  })
                                }
                                className={`${INPUT_CLS} font-mono`}
                              />
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>

                    <div>
                      <label className={LABEL_CLS}>Catatan Analisis Realisasi Anggaran</label>
                      <textarea
                        rows={2}
                        value={form.catatanAnggaran}
                        onChange={(e) => updateForm((p) => ({ ...p, catatanAnggaran: e.target.value }))}
                        className={INPUT_CLS}
                      />
                    </div>
                  </>
                ) : (
                  <p className="text-xs text-[#55695E] dark:text-[#9BB2A5] px-1 leading-relaxed">
                    Saat nonaktif, Bab Realisasi Anggaran otomatis dilewati dari Daftar Isi, PDF A4, dan Slide 16:9, lalu nomor bab berikutnya otomatis berurutan (BAB V Kendala, BAB VI RTL, BAB VII Penutup).
                  </p>
                )}
              </div>
            )}

            {/* TAB 6: BAB VI KENDALA & AKAR MASALAH */}
            {activeTab === 'kendala' && (
              <div className="space-y-3">
                <div>
                  <label className={LABEL_CLS}>Pengantar Identifikasi Kendala</label>
                  <textarea
                    rows={2}
                    value={form.catatanKendala}
                    onChange={(e) => updateForm((p) => ({ ...p, catatanKendala: e.target.value }))}
                    className={INPUT_CLS}
                  />
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold text-[#064E3B] dark:text-[#34D399]">Matriks Kendala &amp; Akar Masalah</span>
                  <button
                    type="button"
                    onClick={() =>
                      updateForm((p) => ({
                        ...p,
                        issuesList: [
                          ...p.issuesList,
                          {
                            id: `is-${Date.now()}`,
                            aspek: 'Bottleneck Layanan',
                            uraian: 'Uraian hambatan operasional',
                            akarMasalah: 'Analisis akar penyebab utama',
                            dampak: 'Dampak terhadap layanan',
                          } satisfies IssueItem,
                        ],
                      }))
                    }
                    className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-[#E8F5EC] dark:bg-[#163125] text-[#15803D] dark:text-[#34D399] text-[11px] font-bold cursor-pointer"
                  >
                    <Plus className="w-3 h-3" /> Tambah Kendala
                  </button>
                </div>
                <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
                  {form.issuesList.map((is, idx) => (
                    <div key={is.id} className="p-2.5 rounded-2xl bg-[#F6FAF7] dark:bg-[#0B1410] border border-[#DCE5DF] dark:border-[#243B31] space-y-1.5">
                      <div className="flex items-center gap-1.5">
                        <select
                          value={is.aspek}
                          onChange={(e) =>
                            updateForm((p) => {
                              const list = [...p.issuesList];
                              list[idx] = { ...list[idx], aspek: e.target.value as IssueItem['aspek'] };
                              return { ...p, issuesList: list };
                            })
                          }
                          className={`${INPUT_CLS} flex-1`}
                        >
                          <option value="Bottleneck Layanan">Bottleneck Layanan</option>
                          <option value="Keterbatasan Alat/Ruang">Keterbatasan Alat/Ruang</option>
                          <option value="Kesenjangan Kompetensi">Kesenjangan Kompetensi</option>
                          <option value="Sistem & Administrasi">Sistem &amp; Administrasi</option>
                        </select>
                        <button
                          type="button"
                          onClick={() => updateForm((p) => ({ ...p, issuesList: p.issuesList.filter((x) => x.id !== is.id) }))}
                          className="p-1.5 text-red-500 rounded-lg cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      <input
                        value={is.uraian}
                        onChange={(e) =>
                          updateForm((p) => {
                            const list = [...p.issuesList];
                            list[idx] = { ...list[idx], uraian: e.target.value };
                            return { ...p, issuesList: list };
                          })
                        }
                        placeholder="Uraian kendala"
                        className={INPUT_CLS}
                      />
                      <input
                        value={is.akarMasalah}
                        onChange={(e) =>
                          updateForm((p) => {
                            const list = [...p.issuesList];
                            list[idx] = { ...list[idx], akarMasalah: e.target.value };
                            return { ...p, issuesList: list };
                          })
                        }
                        placeholder="Akar masalah"
                        className={INPUT_CLS}
                      />
                      <input
                        value={is.dampak}
                        onChange={(e) =>
                          updateForm((p) => {
                            const list = [...p.issuesList];
                            list[idx] = { ...list[idx], dampak: e.target.value };
                            return { ...p, issuesList: list };
                          })
                        }
                        placeholder="Dampak layanan"
                        className={INPUT_CLS}
                      />
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* TAB 7: BAB VII RENCANA TINDAK LANJUT */}
            {activeTab === 'rtl' && (
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold text-[#064E3B] dark:text-[#34D399]">
                    Target Perbaikan, Kalibrasi/Pengadaan &amp; Pelatihan
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      updateForm((p) => ({
                        ...p,
                        rtlList: [
                          ...p.rtlList,
                          {
                            id: `rtl-${Date.now()}`,
                            kategori: 'Perbaikan Layanan',
                            program: 'Rencana tindak lanjut baru',
                            targetCapaian: 'Target terukur',
                            jadwal: `Triwulan berjalan ${dataset.year}`,
                            pic: 'Kepala Unit',
                          } satisfies RtlItem,
                        ],
                      }))
                    }
                    className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-[#E8F5EC] dark:bg-[#163125] text-[#15803D] dark:text-[#34D399] text-[11px] font-bold cursor-pointer"
                  >
                    <Plus className="w-3 h-3" /> Tambah RTL
                  </button>
                </div>
                <div className="space-y-2 max-h-80 overflow-y-auto pr-1">
                  {form.rtlList.map((r, idx) => (
                    <div key={r.id} className="p-2.5 rounded-2xl bg-[#F6FAF7] dark:bg-[#0B1410] border border-[#DCE5DF] dark:border-[#243B31] space-y-1.5">
                      <div className="flex items-center gap-1.5">
                        <select
                          value={r.kategori}
                          onChange={(e) =>
                            updateForm((p) => {
                              const list = [...p.rtlList];
                              list[idx] = { ...list[idx], kategori: e.target.value as RtlItem['kategori'] };
                              return { ...p, rtlList: list };
                            })
                          }
                          className={`${INPUT_CLS} flex-1`}
                        >
                          <option value="Perbaikan Layanan">Perbaikan Layanan</option>
                          <option value="Kalibrasi/Pengadaan">Kalibrasi/Pengadaan</option>
                          <option value="Pelatihan SDM">Pelatihan SDM</option>
                          <option value="Mutu & Keselamatan">Mutu &amp; Keselamatan</option>
                        </select>
                        <button
                          type="button"
                          onClick={() => updateForm((p) => ({ ...p, rtlList: p.rtlList.filter((x) => x.id !== r.id) }))}
                          className="p-1.5 text-red-500 rounded-lg cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      <input
                        value={r.program}
                        onChange={(e) =>
                          updateForm((p) => {
                            const list = [...p.rtlList];
                            list[idx] = { ...list[idx], program: e.target.value };
                            return { ...p, rtlList: list };
                          })
                        }
                        placeholder="Uraian rencana tindak lanjut"
                        className={INPUT_CLS}
                      />
                      <div className="grid grid-cols-3 gap-1.5">
                        <input
                          value={r.targetCapaian}
                          onChange={(e) =>
                            updateForm((p) => {
                              const list = [...p.rtlList];
                              list[idx] = { ...list[idx], targetCapaian: e.target.value };
                              return { ...p, rtlList: list };
                            })
                          }
                          placeholder="Target"
                          className={INPUT_CLS}
                        />
                        <input
                          value={r.jadwal}
                          onChange={(e) =>
                            updateForm((p) => {
                              const list = [...p.rtlList];
                              list[idx] = { ...list[idx], jadwal: e.target.value };
                              return { ...p, rtlList: list };
                            })
                          }
                          placeholder="Jadwal"
                          className={INPUT_CLS}
                        />
                        <input
                          value={r.pic}
                          onChange={(e) =>
                            updateForm((p) => {
                              const list = [...p.rtlList];
                              list[idx] = { ...list[idx], pic: e.target.value };
                              return { ...p, rtlList: list };
                            })
                          }
                          placeholder="Penanggung Jawab"
                          className={INPUT_CLS}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* TAB 8: BAB VIII PENUTUP */}
            {activeTab === 'penutup' && (
              <div className="space-y-3">
                <div>
                  <label className={LABEL_CLS}>Poin Kesimpulan (1 poin per baris)</label>
                  <textarea
                    rows={4}
                    value={form.kesimpulan.join('\n')}
                    onChange={(e) =>
                      updateForm((p) => ({
                        ...p,
                        kesimpulan: e.target.value.split('\n').map((s) => s.trim()).filter(Boolean),
                      }))
                    }
                    className={INPUT_CLS}
                  />
                </div>
                <div>
                  <label className={LABEL_CLS}>Poin Rekomendasi Strategis (1 poin per baris)</label>
                  <textarea
                    rows={4}
                    value={form.rekomendasi.join('\n')}
                    onChange={(e) =>
                      updateForm((p) => ({
                        ...p,
                        rekomendasi: e.target.value.split('\n').map((s) => s.trim()).filter(Boolean),
                      }))
                    }
                    className={INPUT_CLS}
                  />
                </div>
                <div>
                  <label className={LABEL_CLS}>Kalimat Penutup</label>
                  <textarea
                    rows={3}
                    value={form.kalimatPenutup}
                    onChange={(e) => updateForm((p) => ({ ...p, kalimatPenutup: e.target.value }))}
                    className={INPUT_CLS}
                  />
                </div>
              </div>
            )}
          </div>
        </div>

        {/* RIGHT COLUMN: Live Dual-Mode Preview + Optional Extra Panel (e.g. Export History) */}
        <div className="xl:col-span-7 space-y-5">
          <InstitutionalReportPreview
            dataset={dataset}
            form={form}
            brandLogos={brandLogos}
            mode={previewMode}
            onModeChange={setPreviewMode}
            a4PageIdx={a4PageIdx}
            onA4PageChange={setA4PageIdx}
            slideIdx={slideIdx}
            onSlideChange={setSlideIdx}
          />
          {extraRightFooter}
        </div>
      </div>
    </div>
  );
}
