import { useMemo } from 'react';
import { ChevronLeft, ChevronRight, FileText, Presentation } from 'lucide-react';
import type {
  BrandLogosConfig,
  InstitutionalReportDataset,
  InstitutionalReportFormState,
  ReportTableBlock,
} from '../shared/institutionalReport';
import {
  formatRupiah,
  formatRupiahCompact,
  getResolvedChapters,
} from '../shared/institutionalReport';
import {
  buildBudgetChartSpec,
  renderInstitutionalBarChartDataUrl,
} from '../lib/institutionalReportCharts';
import rsudLogoAsset from '../assets/images/logo-rsud-rengasdengklok.png';

interface InstitutionalReportPreviewProps {
  dataset: InstitutionalReportDataset;
  form: InstitutionalReportFormState;
  brandLogos: BrandLogosConfig;
  mode: 'a4' | 'slide';
  onModeChange: (mode: 'a4' | 'slide') => void;
  a4PageIdx: number;
  onA4PageChange: (idx: number) => void;
  slideIdx: number;
  onSlideChange: (idx: number) => void;
}

function PreviewTable({ table, compact = false }: { table: ReportTableBlock; compact?: boolean }) {
  return (
    <div className="space-y-1">
      {table.title && !compact && (
        <div className="text-[10.5px] font-bold text-[#0F172A]">{table.title}</div>
      )}
      <div className="overflow-x-auto border border-[#CBD5E1] rounded-md">
        <table className={`w-full border-collapse text-left ${compact ? 'text-[9px]' : 'text-[10px]'}`}>
          <thead>
            <tr className="bg-[#064E3B] text-white">
              {table.columns.map((col, idx) => (
                <th
                  key={idx}
                  className={`py-1.5 px-2 font-bold border-r border-white/15 last:border-r-0 ${
                    table.rightAlignCols?.includes(idx)
                      ? 'text-right'
                      : table.centerAlignCols?.includes(idx)
                        ? 'text-center'
                        : 'text-left'
                  }`}
                >
                  {col}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E2E8F0]">
            {(table.rows.length > 0 ? table.rows : [table.columns.map((_, i) => (i === 0 ? '-' : 'Belum ada data'))]).map((row, rIdx) => (
              <tr key={rIdx} className={rIdx % 2 === 1 ? 'bg-[#F8FAFC]' : 'bg-white'}>
                {row.map((cell, cIdx) => (
                  <td
                    key={cIdx}
                    className={`py-1 px-2 border-r border-[#E2E8F0] last:border-r-0 text-[#0F172A] ${
                      table.rightAlignCols?.includes(cIdx)
                        ? 'text-right font-mono tabular-nums'
                        : table.centerAlignCols?.includes(cIdx)
                          ? 'text-center font-mono tabular-nums'
                          : 'text-left'
                    }`}
                  >
                    {cell}
                  </td>
                ))}
              </tr>
            ))}
            {table.totalRow && (
              <tr className="bg-[#DCFCE7] text-[#064E3B] font-bold">
                {table.totalRow.map((cell, cIdx) => (
                  <td
                    key={cIdx}
                    className={`py-1.5 px-2 border-r border-[#A7F3D0] last:border-r-0 ${
                      table.rightAlignCols?.includes(cIdx)
                        ? 'text-right font-mono tabular-nums'
                        : table.centerAlignCols?.includes(cIdx)
                          ? 'text-center font-mono tabular-nums'
                          : 'text-left'
                    }`}
                  >
                    {cell}
                  </td>
                ))}
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function LogoStrip({ brandLogos, size = 'md' }: { brandLogos: BrandLogosConfig; size?: 'sm' | 'md' }) {
  const cls = size === 'sm' ? 'h-7 w-7' : 'h-10 w-10';
  return (
    <div className="flex items-center gap-1.5 shrink-0">
      <img
        src={rsudLogoAsset}
        alt="Logo RSUD Rengasdengklok"
        referrerPolicy="no-referrer"
        className={`${cls} object-contain`}
      />
      {brandLogos.karawangLogoDataUrl && (
        <img
          src={brandLogos.karawangLogoDataUrl}
          alt="Logo Kabupaten Karawang"
          referrerPolicy="no-referrer"
          className={`${cls} object-contain`}
        />
      )}
      {brandLogos.kemenkesLogoDataUrl && (
        <img
          src={brandLogos.kemenkesLogoDataUrl}
          alt="Logo Kemenkes RI"
          referrerPolicy="no-referrer"
          className={`${cls} object-contain`}
        />
      )}
    </div>
  );
}

export function InstitutionalReportPreview({
  dataset,
  form,
  brandLogos,
  mode,
  onModeChange,
  a4PageIdx,
  onA4PageChange,
  slideIdx,
  onSlideChange,
}: InstitutionalReportPreviewProps) {
  const chapters = useMemo(() => getResolvedChapters(form.includeBudget), [form.includeBudget]);

  const opChartUrl = useMemo(
    () => renderInstitutionalBarChartDataUrl(dataset.operationalChart, 920, 320),
    [dataset.operationalChart]
  );

  const budgetChartUrl = useMemo(
    () =>
      form.includeBudget
        ? renderInstitutionalBarChartDataUrl(buildBudgetChartSpec(form.budgetList, dataset.periodLabel), 920, 300)
        : '',
    [form.includeBudget, form.budgetList, dataset.periodLabel]
  );

  // Build A4 virtual pages list
  const a4Pages = useMemo(() => {
    const pages: Array<{ id: string; label: string; footerLabel: string }> = [
      { id: 'cover', label: 'Sampul', footerLabel: '' },
      { id: 'pengantar', label: 'Kata Pengantar', footerLabel: `RSUD Rengasdengklok Kabupaten Karawang — ${dataset.unitShortName}` },
      { id: 'toc', label: 'Daftar Isi', footerLabel: `RSUD Rengasdengklok Kabupaten Karawang — ${dataset.unitShortName}` },
      ...chapters.map((ch) => ({
        id: ch.key,
        label: `BAB ${ch.roman}`,
        footerLabel: `BAB ${ch.roman} ${ch.title} — ${dataset.unitShortName} RSUD Rengasdengklok`,
      })),
    ];
    if (dataset.appendixTables.length > 0) {
      pages.push({
        id: 'lampiran',
        label: 'Lampiran',
        footerLabel: `Lampiran Data Teknis — ${dataset.unitShortName} RSUD Rengasdengklok`,
      });
    }
    return pages;
  }, [chapters, dataset.appendixTables.length, dataset.unitShortName]);

  const safeA4Idx = Math.min(Math.max(0, a4PageIdx), a4Pages.length - 1);
  const currentA4 = a4Pages[safeA4Idx];

  // Build 16:9 slides list
  const slidePages = useMemo(() => {
    return [
      { id: 'cover', num: '01', label: 'Sampul & Agenda', banner: '' },
      ...chapters.map((ch, idx) => ({
        id: ch.key,
        num: String(idx + 2).padStart(2, '0'),
        label: `${ch.slideCode}. ${ch.shortTitle}`,
        banner: `${ch.slideCode}. ${ch.title} — ${dataset.periodLabel}`,
      })),
    ];
  }, [chapters, dataset.periodLabel]);

  const safeSlideIdx = Math.min(Math.max(0, slideIdx), slidePages.length - 1);
  const currentSlide = slidePages[safeSlideIdx];

  const totalSdm = form.sdmList.reduce((acc, s) => acc + (Number(s.jumlah) || 0), 0);
  const totalAlat = form.equipmentList.reduce((a, b) => a + (Number(b.jumlah) || 0), 0);
  const totalLayak = form.equipmentList.reduce((a, b) => a + (Number(b.kondisiLayak) || 0), 0);
  const totalPagu = form.budgetList.reduce((a, b) => a + (Number(b.pagu) || 0), 0);
  const totalReal = form.budgetList.reduce((a, b) => a + (Number(b.realisasi) || 0), 0);
  const totalSerapanPct = totalPagu > 0 ? `${((totalReal / totalPagu) * 100).toFixed(1)}%` : '0.0%';

  return (
    <div className="space-y-4">
      {/* Top Preview Switcher & Page/Slide Navigation */}
      <div className="bg-white dark:bg-[#111D18] border border-[#DCE5DF] dark:border-[#243B31] rounded-3xl p-3 flex flex-wrap items-center justify-between gap-2.5">
        <div className="inline-flex items-center gap-1 bg-[#F3F6F4] dark:bg-[#0B1410] p-1 rounded-2xl border border-[#DCE5DF] dark:border-[#243B31]">
          <button
            type="button"
            onClick={() => onModeChange('a4')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              mode === 'a4'
                ? 'bg-[#064E3B] text-white'
                : 'text-[#55695E] dark:text-[#9BB2A5] hover:text-[#0F1E17] dark:hover:text-white'
            }`}
          >
            <FileText className="w-3.5 h-3.5" />
            Pratinjau Dokumen A4
          </button>
          <button
            type="button"
            onClick={() => onModeChange('slide')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              mode === 'slide'
                ? 'bg-[#4A6B22] text-white'
                : 'text-[#55695E] dark:text-[#9BB2A5] hover:text-[#0F1E17] dark:hover:text-white'
            }`}
          >
            <Presentation className="w-3.5 h-3.5" />
            Pratinjau Presentasi 16:9
          </button>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            disabled={mode === 'a4' ? safeA4Idx === 0 : safeSlideIdx === 0}
            onClick={() => (mode === 'a4' ? onA4PageChange(safeA4Idx - 1) : onSlideChange(safeSlideIdx - 1))}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border border-[#DCE5DF] dark:border-[#243B31] text-xs font-semibold text-[#0F1E17] dark:text-white disabled:opacity-40 cursor-pointer whitespace-nowrap shrink-0"
          >
            <ChevronLeft className="w-3.5 h-3.5" />
            Sebelumnya
          </button>
          <span className="font-mono tabular-nums text-xs font-bold px-2 text-[#0F1E17] dark:text-white whitespace-nowrap shrink-0">
            {mode === 'a4' ? `${safeA4Idx + 1} / ${a4Pages.length}` : `${safeSlideIdx + 1} / ${slidePages.length}`}
          </span>
          <button
            type="button"
            disabled={mode === 'a4' ? safeA4Idx === a4Pages.length - 1 : safeSlideIdx === slidePages.length - 1}
            onClick={() => (mode === 'a4' ? onA4PageChange(safeA4Idx + 1) : onSlideChange(safeSlideIdx + 1))}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-[#064E3B] text-white text-xs font-semibold disabled:opacity-40 cursor-pointer whitespace-nowrap shrink-0"
          >
            Berikutnya
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* =================================================================== */}
      {/* MODE A: LIVE A4 PORTRAIT DOCUMENT PREVIEW (GAYA LAPORAN TRIWULAN)  */}
      {/* =================================================================== */}
      {mode === 'a4' && (
        <div className="bg-[#E9EFEA] dark:bg-[#0A130F] border border-[#DCE5DF] dark:border-[#243B31] rounded-3xl p-4 sm:p-6 space-y-4">
          <div className="bg-white text-[#0F172A] rounded-xl shadow-lg border border-[#CBD5E1] max-w-[780px] mx-auto overflow-hidden min-h-[760px] flex flex-col justify-between">
            {/* COVER PAGE (Halaman 1) */}
            {currentA4.id === 'cover' ? (
              <div className="flex-1 flex flex-col justify-between min-h-[760px]">
                <div className="p-8 pb-4 flex items-center gap-3">
                  <LogoStrip brandLogos={brandLogos} size="md" />
                  <div className="leading-tight">
                    <div className="text-sm font-extrabold tracking-tight text-[#0F172A]">RSUD RENGASDENGKLOK</div>
                    <div className="text-xs font-extrabold tracking-tight text-[#15803D]">KABUPATEN KARAWANG</div>
                  </div>
                </div>

                {/* Centered Framed Title Box */}
                <div className="px-10 sm:px-16 py-8">
                  <div className="border border-[#94A3B8] rounded-md px-6 py-10 text-center space-y-2.5">
                    <div className="text-lg sm:text-xl font-extrabold text-[#0F172A] whitespace-pre-line leading-snug">
                      {dataset.docTitleMain}
                    </div>
                    <div className="text-lg sm:text-xl font-extrabold text-[#15803D] leading-snug">
                      RSUD RENGASDENGKLOK
                      <br />
                      TAHUN {dataset.year}
                    </div>
                    <div className="w-16 h-1 bg-[#15803D] mx-auto my-3 rounded-full" />
                    <div className="text-xs text-[#475569] font-medium">{dataset.docSubtitle}</div>
                    <div className="text-xs font-bold text-[#0F172A]">
                      {form.jabatanPembuat}: {form.namaPembuat}
                    </div>
                  </div>
                </div>

                {/* Bottom Navy Banner with Green-to-Blue Top Gradient Strip */}
                <div className="pb-8">
                  <div className="h-2 w-full bg-gradient-to-r from-[#22C55E] via-[#0EA5E9] to-[#0284C7]" />
                  <div className="bg-[#0B4B6B] text-white text-center py-5 px-4">
                    <div className="text-sm font-extrabold tracking-wide">DINAS KESEHATAN KABUPATEN KARAWANG</div>
                    <div className="text-xs font-bold opacity-95 mt-0.5">TAHUN {dataset.year}</div>
                  </div>
                </div>
              </div>
            ) : (
              <>
                <div className="p-6 sm:p-8 space-y-4 flex-1">
                  {/* KATA PENGANTAR */}
                  {currentA4.id === 'pengantar' && (
                    <div className="space-y-5">
                      <h3 className="text-center text-sm font-extrabold uppercase tracking-wide text-[#0F172A]">
                        KATA PENGANTAR
                      </h3>
                      <div className="space-y-3 text-xs leading-relaxed text-[#1E293B] text-justify">
                        {form.kataPengantar.map((p, i) => (
                          <p key={i} className="indent-6">
                            {p}
                          </p>
                        ))}
                      </div>
                      <div className="pt-8 flex justify-end">
                        <div className="text-center text-xs space-y-0.5 min-w-[220px]">
                          <p>
                            {form.kotaPengesahan}, {form.tanggalPengesahan}
                          </p>
                          <p className="font-bold">{form.jabatanPembuat}</p>
                          <p className="font-bold">RSUD Rengasdengklok Karawang</p>
                          <div className="h-12" />
                          <p className="font-extrabold underline">{form.namaPembuat}</p>
                          {form.nipPembuat && <p className="text-[10px] font-mono text-[#475569]">{form.nipPembuat}</p>}
                        </div>
                      </div>
                    </div>
                  )}

                  {/* DAFTAR ISI & DAFTAR TABEL */}
                  {currentA4.id === 'toc' && (
                    <div className="space-y-4">
                      <h3 className="text-center text-xs font-extrabold uppercase tracking-wide text-[#0F172A]">
                        DAFTAR ISI · DAFTAR TABEL · DAFTAR GAMBAR · DAFTAR GRAFIK
                      </h3>
                      <div className="bg-[#064E3B] text-white rounded-lg px-4 py-2.5 flex items-center justify-between text-[11px] font-bold">
                        <span>STRUKTUR DOKUMEN &amp; INDEKS KOMPONEN LAPORAN</span>
                        <span>
                          {dataset.reportCategoryLabel} {dataset.year}
                        </span>
                      </div>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div className="border border-[#CBD5E1] rounded-xl p-4 space-y-1.5 text-[10.5px]">
                          <div className="font-extrabold text-[#064E3B] mb-2">DAFTAR ISI DOKUMEN LAPORAN</div>
                          <div>• <strong>SAMPUL DOKUMEN RESMI</strong> (Hal. 1)</div>
                          <div>• <strong>KATA PENGANTAR</strong> (Hal. 2)</div>
                          <div>• <strong>DAFTAR ISI, TABEL &amp; GRAFIK</strong> (Hal. 3)</div>
                          {chapters.map((ch, idx) => (
                            <div key={ch.key} className="leading-snug">
                              • <strong>BAB {ch.roman} {ch.title}</strong> — {ch.tocSummary} (Hal. {idx + 4})
                            </div>
                          ))}
                          {dataset.appendixTables.length > 0 && (
                            <div>• <strong>LAMPIRAN DATA TEKNIS UNIT</strong> (Hal. {chapters.length + 4})</div>
                          )}
                        </div>
                        <div className="border border-[#CBD5E1] rounded-xl p-4 space-y-1.5 text-[10.5px]">
                          <div className="font-extrabold text-[#064E3B] mb-2">DAFTAR TABEL, GAMBAR &amp; GRAFIK</div>
                          <div>• <strong>Gambar 1 &amp; 2</strong>: Bagan Struktur Organisasi RSUD &amp; Unit</div>
                          <div>• <strong>Tabel 2.1</strong>: Komposisi, Kompetensi &amp; Sertifikasi SDM</div>
                          <div>• <strong>Tabel 2.2</strong>: Kelengkapan, Kelayakan &amp; Kalibrasi Alat Medis</div>
                          <div>• <strong>Tabel 3.1 &amp; 3.2</strong>: Indikator Efisiensi &amp; Komparasi Unit</div>
                          <div>• <strong>Grafik 3.1</strong>: Grafik Tren &amp; Volume Layanan</div>
                          <div>• <strong>Tabel 3.3</strong>: Realisasi Program Kerja Unit</div>
                          <div>• <strong>Tabel 4.1 – 4.3</strong>: Indikator Mutu, SKP/IKP &amp; Keluhan Pasien</div>
                          {form.includeBudget && (
                            <div>• <strong>Tabel 5.1 &amp; Grafik</strong>: Realisasi Anggaran Operasional &amp; Modal</div>
                          )}
                          <div>• <strong>Matriks Kendala &amp; Akar Masalah</strong></div>
                          <div>• <strong>Matriks Rencana Tindak Lanjut (RTL)</strong></div>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* BAB I: PENDAHULUAN */}
                  {currentA4.id === 'pendahuluan' && (
                    <div className="space-y-4">
                      <div className="text-center font-extrabold text-sm text-[#0F172A]">
                        <div>BAB I</div>
                        <div>PENDAHULUAN</div>
                      </div>

                      <div className="space-y-1.5">
                        <div className="flex items-center gap-2 text-xs font-extrabold text-[#0F172A]">
                          <span className="w-1 h-4 bg-[#15803D] inline-block" />
                          A. LATAR BELAKANG
                        </div>
                        {form.latarBelakang.map((p, i) => (
                          <p key={i} className="text-[11px] leading-relaxed text-[#334155]">
                            {p}
                          </p>
                        ))}
                      </div>

                      <div className="space-y-1.5">
                        <div className="flex items-center gap-2 text-xs font-extrabold text-[#0F172A]">
                          <span className="w-1 h-4 bg-[#15803D] inline-block" />
                          B. TUGAS POKOK &amp; FUNGSI UNIT
                        </div>
                        <ol className="list-decimal pl-5 space-y-1 text-[11px] text-[#334155]">
                          {form.tugasPokokFungsi.map((t, i) => (
                            <li key={i}>{t}</li>
                          ))}
                        </ol>
                      </div>

                      <div className="space-y-1.5">
                        <div className="flex items-center gap-2 text-xs font-extrabold text-[#0F172A]">
                          <span className="w-1 h-4 bg-[#15803D] inline-block" />
                          C. TUJUAN PELAPORAN
                        </div>
                        <p className="text-[11px] text-[#334155]">
                          <strong>Tujuan Umum:</strong> {form.tujuanUmum}
                        </p>
                        <ol className="list-decimal pl-5 space-y-0.5 text-[11px] text-[#334155]">
                          {form.tujuanKhusus.map((tk, i) => (
                            <li key={i}>{tk}</li>
                          ))}
                        </ol>
                      </div>

                      <div className="space-y-2">
                        <div className="flex items-center gap-2 text-xs font-extrabold text-[#0F172A]">
                          <span className="w-1 h-4 bg-[#15803D] inline-block" />
                          D. STRUKTUR ORGANISASI SINGKAT
                        </div>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                          <div className="rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] p-3 space-y-2">
                            <div className="text-[10px] font-bold text-center text-[#064E3B]">
                              Gambar 1. Bagan Struktur RSUD Rengasdengklok
                            </div>
                            <div className="bg-[#0B4B6B] text-white text-[9.5px] font-bold text-center py-1.5 px-2 rounded-md mx-4">
                              DIREKTUR RSUD RENGASDENGKLOK
                            </div>
                            <div className="grid grid-cols-3 gap-1.5 text-center">
                              <div className="bg-white border border-[#CBD5E1] rounded-md p-1.5">
                                <div className="text-[9px] font-bold">Tata Usaha</div>
                                <div className="text-[8px] text-[#475569] mt-0.5">Umum, Keuangan &amp; Perencanaan</div>
                              </div>
                              <div className="bg-[#ECFDF5] border border-[#15803D] rounded-md p-1.5">
                                <div className="text-[9px] font-bold text-[#064E3B]">Bidang Pelayanan</div>
                                <div className="text-[8px] text-[#065F46] mt-0.5">Yanmed &amp; {dataset.unitShortName}</div>
                              </div>
                              <div className="bg-white border border-[#CBD5E1] rounded-md p-1.5">
                                <div className="text-[9px] font-bold">SDM &amp; Sarpras</div>
                                <div className="text-[8px] text-[#475569] mt-0.5">Diklat SDM &amp; IPSRS</div>
                              </div>
                            </div>
                          </div>

                          <div className="rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] p-3 space-y-2">
                            <div className="text-[10px] font-bold text-center text-[#064E3B]">
                              Gambar 2. Struktur Organisasi {dataset.unitShortName}
                            </div>
                            <div className="bg-[#0B4B6B] text-white text-[9px] font-bold text-center py-1 px-2 rounded-md">
                              {form.orgAtasan}
                            </div>
                            <div className="bg-[#15803D] text-white text-[9px] font-bold text-center py-1.5 px-2 rounded-md mx-3">
                              <div>{form.orgKepalaUnit}</div>
                              <div className="font-normal opacity-95">{form.namaPembuat}</div>
                            </div>
                            <div className="grid grid-cols-3 gap-1.5 text-center">
                              {form.orgTim.slice(0, 3).map((tm, i) => (
                                <div key={i} className="bg-white border border-[#A7F3D0] rounded-md p-1.5">
                                  <div className="text-[8.5px] font-bold text-[#064E3B]">{tm.title}</div>
                                  <div className="text-[8px] text-[#475569] mt-0.5 leading-tight">{tm.detail}</div>
                                </div>
                              ))}
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* BAB II: PROFIL & SUMBER DAYA UNIT */}
                  {currentA4.id === 'profil' && (
                    <div className="space-y-4">
                      <div className="text-center font-extrabold text-sm text-[#0F172A]">
                        <div>BAB II</div>
                        <div>PROFIL &amp; SUMBER DAYA UNIT</div>
                      </div>

                      <div className="flex items-center gap-2 text-xs font-extrabold text-[#0F172A]">
                        <span className="w-1 h-4 bg-[#15803D] inline-block" />
                        A. JUMLAH &amp; KOMPETENSI SDM (SERTIFIKASI / PELATIHAN)
                      </div>
                      <PreviewTable
                        table={{
                          id: 'preview-sdm',
                          title: 'Tabel 2.1. Komposisi, Kompetensi & Sertifikasi SDM Unit',
                          columns: ['No', 'Profesi / Jabatan', 'Jml', 'Pendidikan', 'Sertifikasi & Pelatihan', 'Ket.'],
                          rows: form.sdmList.map((s, i) => [
                            String(i + 1),
                            s.profesi,
                            String(s.jumlah),
                            s.pendidikanKompetensi,
                            s.sertifikasiPelatihan,
                            s.keterangan,
                          ]),
                          totalRow: ['', 'TOTAL SDM UNIT', String(totalSdm), 'Tersertifikasi & Aktif', '', ''],
                          centerAlignCols: [0, 2],
                        }}
                      />

                      <div className="flex items-center gap-2 text-xs font-extrabold text-[#0F172A]">
                        <span className="w-1 h-4 bg-[#15803D] inline-block" />
                        B. JAM OPERASIONAL &amp; PENGATURAN SHIFT
                      </div>
                      <div className="rounded-lg bg-[#ECFDF5] border border-[#A7F3D0] p-3 text-[11px] space-y-1">
                        <div className="font-bold text-[#064E3B]">Jadwal Operasional Unit</div>
                        <p className="text-[#1E293B]">{form.jamOperasional}</p>
                        <p className="text-[#334155]">{form.pengaturanShift}</p>
                      </div>

                      <div className="flex items-center gap-2 text-xs font-extrabold text-[#0F172A]">
                        <span className="w-1 h-4 bg-[#15803D] inline-block" />
                        C. KELENGKAPAN, KELAYAKAN &amp; KALIBRASI ALAT MEDIS
                      </div>
                      <PreviewTable
                        table={{
                          id: 'preview-alat',
                          title: 'Tabel 2.2. Inventaris & Status Kalibrasi Peralatan Medis',
                          columns: ['No', 'Nama Alat Medis', 'Total', 'Layak', 'Kalibrasi', 'Jadwal', 'Keterangan'],
                          rows: form.equipmentList.map((e, i) => [
                            String(i + 1),
                            e.namaAlat,
                            String(e.jumlah),
                            String(e.kondisiLayak),
                            e.statusKalibrasi,
                            e.jadwalKalibrasi,
                            e.keterangan,
                          ]),
                          totalRow: [
                            '',
                            'TOTAL ALAT MEDIS',
                            String(totalAlat),
                            String(totalLayak),
                            totalAlat > 0 ? `${Math.round((totalLayak / totalAlat) * 100)}% Layak` : '-',
                            '',
                            '',
                          ],
                          centerAlignCols: [0, 2, 3, 4, 5],
                        }}
                      />
                    </div>
                  )}

                  {/* BAB III: CAPAIAN OPERASIONAL & VOLUME LAYANAN */}
                  {currentA4.id === 'operasional' && (
                    <div className="space-y-4">
                      <div className="text-center font-extrabold text-sm text-[#0F172A]">
                        <div>BAB III</div>
                        <div>CAPAIAN OPERASIONAL &amp; VOLUME LAYANAN</div>
                      </div>
                      <PreviewTable table={dataset.operationalSummaryTable} />
                      <PreviewTable table={dataset.operationalComparisonTable} />
                      {opChartUrl && (
                        <img
                          src={opChartUrl}
                          alt={dataset.operationalChart.title}
                          referrerPolicy="no-referrer"
                          className="w-full rounded-lg border border-[#DCE5DF]"
                        />
                      )}
                      <PreviewTable
                        table={{
                          id: 'preview-wp',
                          title: 'Tabel 3.3. Realisasi Program Kerja Unit',
                          columns: ['No', 'Program Kerja', 'Jadwal', 'Target', 'Realisasi', 'Status'],
                          rows: form.workPrograms.map((wp, i) => [
                            String(i + 1),
                            wp.program,
                            wp.jadwal,
                            wp.target,
                            wp.realisasi,
                            wp.status,
                          ]),
                          centerAlignCols: [0, 2, 5],
                        }}
                      />
                      <div className="rounded-lg bg-[#ECFDF5] border border-[#A7F3D0] p-3 text-[11px] space-y-1">
                        <div className="font-bold text-[#064E3B]">Evaluasi Capaian Operasional ({dataset.periodLabel})</div>
                        <p className="text-[#1E293B]">{form.evaluasiOperasional}</p>
                      </div>
                    </div>
                  )}

                  {/* BAB IV: MUTU, KESELAMATAN PASIEN & UMPAN BALIK */}
                  {currentA4.id === 'mutu' && (
                    <div className="space-y-4">
                      <div className="text-center font-extrabold text-sm text-[#0F172A]">
                        <div>BAB IV</div>
                        <div>MUTU, KESELAMATAN PASIEN &amp; UMPAN BALIK</div>
                      </div>
                      <PreviewTable table={dataset.qualityTable} />
                      <PreviewTable table={dataset.safetyTable} />
                      <div className="rounded-lg bg-[#ECFDF5] border border-[#A7F3D0] p-3 text-[11px] space-y-1">
                        <div className="font-bold text-[#064E3B]">Ringkasan Keselamatan Pasien (IKP) &amp; Audit Mutu</div>
                        <p>• <strong>IKP:</strong> {form.ringkasanIkp}</p>
                        <p>• <strong>Audit Mutu:</strong> {form.ringkasanAuditMutu}</p>
                        <p>• <strong>Evaluasi:</strong> {form.evaluasiMutu}</p>
                      </div>
                      <PreviewTable
                        table={{
                          id: 'preview-fb',
                          title: 'Tabel 4.3. Rekap Keluhan / Saran Pasien & Penyelesaiannya',
                          columns: ['No', 'Sumber', 'Uraian Keluhan / Saran', 'Jml', 'Tindak Lanjut', 'Status'],
                          rows: form.feedbackList.map((f, i) => [
                            String(i + 1),
                            f.sumber,
                            f.uraian,
                            String(f.jumlah),
                            f.tindakLanjut,
                            f.status,
                          ]),
                          centerAlignCols: [0, 3, 5],
                        }}
                      />
                    </div>
                  )}

                  {/* BAB V: REALISASI ANGGARAN */}
                  {currentA4.id === 'anggaran' && (
                    <div className="space-y-4">
                      <div className="text-center font-extrabold text-sm text-[#0F172A]">
                        <div>BAB V</div>
                        <div>REALISASI ANGGARAN</div>
                      </div>
                      <PreviewTable
                        table={{
                          id: 'preview-budget',
                          title: `Tabel 5.1. Serapan Anggaran Operasional & Modal vs Target (${dataset.periodLabel})`,
                          columns: ['No', 'Kategori', 'Uraian Pos Anggaran', 'Target Pagu', 'Realisasi', 'Serapan'],
                          rows: form.budgetList.map((b, i) => [
                            String(i + 1),
                            b.kategori,
                            b.uraian,
                            formatRupiah(b.pagu),
                            formatRupiah(b.realisasi),
                            b.pagu > 0 ? `${((b.realisasi / b.pagu) * 100).toFixed(1)}%` : '0.0%',
                          ]),
                          totalRow: ['', 'TOTAL REALISASI ANGGARAN', '', formatRupiah(totalPagu), formatRupiah(totalReal), totalSerapanPct],
                          centerAlignCols: [0],
                          rightAlignCols: [3, 4, 5],
                        }}
                      />
                      {budgetChartUrl && (
                        <img
                          src={budgetChartUrl}
                          alt="Grafik Realisasi Anggaran"
                          referrerPolicy="no-referrer"
                          className="w-full rounded-lg border border-[#DCE5DF]"
                        />
                      )}
                      <div className="rounded-lg bg-[#ECFDF5] border border-[#A7F3D0] p-3 text-[11px] space-y-1">
                        <div className="font-bold text-[#064E3B]">Catatan Pengelolaan Anggaran</div>
                        <p className="text-[#1E293B]">{form.catatanAnggaran}</p>
                      </div>
                    </div>
                  )}

                  {/* BAB VI (or V): KENDALA & AKAR MASALAH */}
                  {currentA4.id === 'kendala' && (
                    <div className="space-y-4">
                      <div className="text-center font-extrabold text-sm text-[#0F172A]">
                        <div>BAB {chapters.find((c) => c.key === 'kendala')?.roman}</div>
                        <div>KENDALA &amp; ANALISIS AKAR MASALAH</div>
                      </div>
                      <p className="text-[11px] text-[#334155]">{form.catatanKendala}</p>
                      <PreviewTable
                        table={{
                          id: 'preview-issues',
                          title: 'Matriks Identifikasi Bottleneck, Keterbatasan Alat/Ruang & Kompetensi',
                          columns: ['No', 'Aspek Kendala', 'Uraian Hambatan', 'Analisis Akar Masalah', 'Dampak'],
                          rows: form.issuesList.map((is, i) => [
                            String(i + 1),
                            is.aspek,
                            is.uraian,
                            is.akarMasalah,
                            is.dampak,
                          ]),
                          centerAlignCols: [0],
                        }}
                      />
                    </div>
                  )}

                  {/* BAB VII (or VI): RENCANA TINDAK LANJUT */}
                  {currentA4.id === 'rtl' && (
                    <div className="space-y-4">
                      <div className="text-center font-extrabold text-sm text-[#0F172A]">
                        <div>BAB {chapters.find((c) => c.key === 'rtl')?.roman}</div>
                        <div>RENCANA TINDAK LANJUT</div>
                      </div>
                      <PreviewTable
                        table={{
                          id: 'preview-rtl',
                          title: 'Matriks Target Perbaikan, Kalibrasi/Pengadaan, Pelatihan & Penanggung Jawab',
                          columns: ['No', 'Kategori', 'Rencana Tindak Lanjut', 'Target Capaian', 'Jadwal', 'PIC'],
                          rows: form.rtlList.map((r, i) => [
                            String(i + 1),
                            r.kategori,
                            r.program,
                            r.targetCapaian,
                            r.jadwal,
                            r.pic,
                          ]),
                          centerAlignCols: [0, 4],
                        }}
                      />
                    </div>
                  )}

                  {/* BAB VIII (or VII): PENUTUP */}
                  {currentA4.id === 'penutup' && (
                    <div className="space-y-4">
                      <div className="text-center font-extrabold text-sm text-[#0F172A]">
                        <div>BAB {chapters.find((c) => c.key === 'penutup')?.roman}</div>
                        <div>PENUTUP</div>
                      </div>

                      <div className="space-y-1.5">
                        <div className="flex items-center gap-2 text-xs font-extrabold text-[#0F172A]">
                          <span className="w-1 h-4 bg-[#15803D] inline-block" />
                          A. KESIMPULAN
                        </div>
                        <ol className="list-decimal pl-5 space-y-1 text-[11px] text-[#334155]">
                          {form.kesimpulan.map((k, i) => (
                            <li key={i}>{k}</li>
                          ))}
                        </ol>
                      </div>

                      <div className="space-y-1.5">
                        <div className="flex items-center gap-2 text-xs font-extrabold text-[#0F172A]">
                          <span className="w-1 h-4 bg-[#15803D] inline-block" />
                          B. REKOMENDASI
                        </div>
                        <ol className="list-decimal pl-5 space-y-1 text-[11px] text-[#334155]">
                          {form.rekomendasi.map((r, i) => (
                            <li key={i}>{r}</li>
                          ))}
                        </ol>
                      </div>

                      <p className="text-[11px] text-[#334155] leading-relaxed">{form.kalimatPenutup}</p>

                      <div className="grid grid-cols-2 gap-6 pt-6 text-center text-xs">
                        <div>
                          <p>Mengetahui,</p>
                          <p className="font-bold">{form.jabatanMengetahui}</p>
                          <div className="h-12" />
                          <p className="font-extrabold underline">{form.namaMengetahui}</p>
                          {form.nipMengetahui && <p className="text-[10px] font-mono text-[#475569]">{form.nipMengetahui}</p>}
                        </div>
                        <div>
                          <p>
                            {form.kotaPengesahan}, {form.tanggalPengesahan}
                          </p>
                          <p className="font-bold">{form.jabatanPembuat}</p>
                          <div className="h-12" />
                          <p className="font-extrabold underline">{form.namaPembuat}</p>
                          {form.nipPembuat && <p className="text-[10px] font-mono text-[#475569]">{form.nipPembuat}</p>}
                        </div>
                      </div>
                    </div>
                  )}

                  {/* LAMPIRAN */}
                  {currentA4.id === 'lampiran' && (
                    <div className="space-y-4">
                      <div className="bg-[#064E3B] text-white rounded-lg px-4 py-2.5 flex items-center justify-between text-[11px] font-bold">
                        <span>LAMPIRAN DATA TEKNIS {dataset.unitShortName.toUpperCase()}</span>
                        <span>PERIODE {dataset.periodLabel.toUpperCase()}</span>
                      </div>
                      {dataset.appendixTables.map((tbl) => (
                        <PreviewTable key={tbl.id} table={tbl} />
                      ))}
                    </div>
                  )}
                </div>

                {/* Page Footer Line matching Casemix A4 */}
                <div className="px-6 sm:px-8 pb-5 pt-2">
                  <div className="border-t border-[#0B4B6B] pt-2 flex items-center justify-between text-[10px] text-[#475569]">
                    <span>{currentA4.footerLabel}</span>
                    <span className="font-mono tabular-nums">Halaman {safeA4Idx + 1}</span>
                  </div>
                </div>
              </>
            )}
          </div>

          {/* Quick A4 Page Selector */}
          <div className="flex flex-wrap items-center justify-center gap-1.5">
            {a4Pages.map((p, idx) => (
              <button
                key={p.id}
                type="button"
                onClick={() => onA4PageChange(idx)}
                className={`px-2.5 py-1 rounded-xl text-[11px] font-semibold cursor-pointer transition-colors whitespace-nowrap shrink-0 ${
                  safeA4Idx === idx
                    ? 'bg-[#064E3B] text-white'
                    : 'bg-white dark:bg-[#111D18] text-[#55695E] dark:text-[#9BB2A5] border border-[#DCE5DF] dark:border-[#243B31]'
                }`}
              >
                {idx + 1}. {p.label}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* MODE B: LIVE 16:9 PRESENTATION PREVIEW (GAYA LAPORAN BULANAN)       */}
      {/* =================================================================== */}
      {mode === 'slide' && (
        <div className="bg-[#E9EFEA] dark:bg-[#0A130F] border border-[#DCE5DF] dark:border-[#243B31] rounded-3xl p-4 sm:p-5 space-y-4">
          <div className="aspect-video w-full rounded-xl overflow-hidden border border-[#CBD5E1] shadow-lg bg-white text-[#0F172A] flex flex-col justify-between">
            {/* Slide Header Chrome */}
            <div className="px-4 pt-3 pb-1.5 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2 min-w-0">
                <LogoStrip brandLogos={brandLogos} size="sm" />
                <div className="min-w-0 leading-tight">
                  <div className="text-[9px] text-[#475569] truncate">PEMERINTAH KABUPATEN KARAWANG</div>
                  <div className="text-[10.5px] font-extrabold text-[#064E3B] truncate">
                    RSUD RENGASDENGKLOK KABUPATEN KARAWANG · {dataset.unitShortName.toUpperCase()}
                  </div>
                </div>
              </div>
              <div className="bg-[#2563EB] text-white text-[9px] font-extrabold px-3 py-1 rounded-full shrink-0 font-mono tabular-nums">
                CUTOFF : {form.cutoffDate}
              </div>
            </div>

            {/* Olive Banner for Content Slides */}
            {currentSlide.banner && (
              <div className="px-4 pb-1">
                <div className="bg-[#84A955] text-white text-[10.5px] font-extrabold text-center py-1.5 px-3 rounded-full truncate">
                  {currentSlide.banner.toUpperCase()}
                </div>
              </div>
            )}

            {/* Slide Body */}
            <div className="flex-1 px-4 py-2 overflow-y-auto">
              {currentSlide.id === 'cover' ? (
                <div className="h-full grid grid-cols-12 gap-4 items-center">
                  <div className="col-span-7 space-y-3 pl-1">
                    <div className="inline-block bg-[#84A955] text-white text-[9px] font-extrabold px-3 py-1 rounded-full">
                      PRESENTASI {dataset.reportCategoryLabel} UNIT KERJA
                    </div>
                    <div className="leading-tight">
                      <div className="text-xl sm:text-2xl font-black text-[#0F172A]">LAPORAN PELAYANAN</div>
                      <div className="text-xl sm:text-2xl font-black text-[#064E3B]">
                        {dataset.unitShortName.toUpperCase()}
                      </div>
                    </div>
                    <div className="text-xs font-extrabold text-[#4A6B22]">
                      PERIODE {dataset.periodLabel.toUpperCase()}
                    </div>
                    <div className="flex items-stretch gap-2.5 pt-2">
                      <div className="w-1 bg-[#84A955] rounded-full shrink-0" />
                      <div className="space-y-0.5">
                        <div className="text-[8.5px] font-bold text-[#475569]">DISUSUN &amp; DIPRESENTASIKAN OLEH:</div>
                        <div className="text-xs font-extrabold text-[#064E3B]">{form.namaPembuat}</div>
                        <div className="text-[9.5px] text-[#334155]">
                          {form.jabatanPembuat} — RSUD Rengasdengklok Kabupaten Karawang
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Right Emerald Agenda Card */}
                  <div className="col-span-5 h-full rounded-2xl bg-gradient-to-br from-[#064E3B] to-[#15803D] text-white p-4 flex flex-col justify-between">
                    <div className="space-y-1.5">
                      <div className="text-[8.5px] font-bold text-emerald-200">AGENDA PRESENTASI UNIT</div>
                      <div className="text-xs font-black tracking-tight">DAFTAR ISI MATERI LAPORAN</div>
                      <div className="space-y-1 pt-1">
                        {chapters.map((ch) => (
                          <div
                            key={ch.key}
                            className="bg-white/10 rounded-md px-2.5 py-1 text-[9px] font-semibold truncate"
                          >
                            {ch.slideCode}. {ch.shortTitle}
                          </div>
                        ))}
                      </div>
                    </div>
                    <div className="flex items-center justify-between text-[8.5px] text-emerald-100 pt-2">
                      <span>RSUD Rengasdengklok</span>
                      <span>
                        {form.kotaPengesahan}, {form.tanggalPengesahan}
                      </span>
                    </div>
                  </div>
                </div>
              ) : currentSlide.id === 'pendahuluan' ? (
                <div className="grid grid-cols-2 gap-3 h-full text-[9.5px]">
                  <div className="rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] p-3 space-y-2">
                    <div className="font-extrabold text-[#064E3B]">A. Latar Belakang &amp; Tupoksi Unit</div>
                    <p className="text-[#334155] leading-snug">{form.latarBelakang[0]}</p>
                    <ol className="list-decimal pl-4 space-y-0.5 text-[#334155]">
                      {form.tugasPokokFungsi.slice(0, 4).map((t, i) => (
                        <li key={i}>{t}</li>
                      ))}
                    </ol>
                  </div>
                  <div className="rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] p-3 space-y-2">
                    <div className="font-extrabold text-[#064E3B]">B. Tujuan &amp; Struktur Organisasi</div>
                    <p className="text-[#334155] leading-snug">{form.tujuanUmum}</p>
                    <div className="bg-[#0B4B6B] text-white text-[8.5px] font-bold text-center py-1 rounded">
                      {form.orgAtasan}
                    </div>
                    <div className="bg-[#15803D] text-white text-[8.5px] font-bold text-center py-1 rounded mx-4">
                      {form.orgKepalaUnit} · {form.namaPembuat}
                    </div>
                    <div className="grid grid-cols-3 gap-1.5 text-center">
                      {form.orgTim.slice(0, 3).map((tm, i) => (
                        <div key={i} className="bg-white border border-[#A7F3D0] rounded p-1.5">
                          <div className="font-bold text-[#064E3B] text-[8.5px]">{tm.title}</div>
                          <div className="text-[7.5px] text-[#475569] mt-0.5">{tm.detail}</div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              ) : currentSlide.id === 'profil' ? (
                <div className="grid grid-cols-2 gap-3 text-[9px]">
                  <div className="space-y-2">
                    <PreviewTable
                      compact
                      table={{
                        id: 's-sdm',
                        title: '',
                        columns: ['Profesi SDM', 'Jml', 'Kompetensi & Sertifikasi'],
                        rows: form.sdmList.slice(0, 5).map((s) => [s.profesi, String(s.jumlah), `${s.pendidikanKompetensi} · ${s.sertifikasiPelatihan}`]),
                        centerAlignCols: [1],
                      }}
                    />
                    <div className="rounded-lg bg-[#ECFDF5] border border-[#A7F3D0] p-2">
                      <div className="font-bold text-[#064E3B]">Jam Operasional &amp; Shift</div>
                      <p className="text-[#1E293B] mt-0.5">{form.jamOperasional}</p>
                    </div>
                  </div>
                  <PreviewTable
                    compact
                    table={{
                      id: 's-eq',
                      title: '',
                      columns: ['Alat Medis', 'Jml', 'Layak', 'Kalibrasi'],
                      rows: form.equipmentList.slice(0, 7).map((e) => [e.namaAlat, String(e.jumlah), String(e.kondisiLayak), e.statusKalibrasi]),
                      centerAlignCols: [1, 2, 3],
                    }}
                  />
                </div>
              ) : currentSlide.id === 'operasional' ? (
                <div className="space-y-2">
                  {opChartUrl && (
                    <img
                      src={opChartUrl}
                      alt={dataset.operationalChart.title}
                      referrerPolicy="no-referrer"
                      className="w-full max-h-[148px] object-contain rounded-md border border-[#DCE5DF]"
                    />
                  )}
                  <PreviewTable
                    compact
                    table={{
                      ...dataset.operationalComparisonTable,
                      rows: dataset.operationalComparisonTable.rows.slice(0, 5),
                    }}
                  />
                </div>
              ) : currentSlide.id === 'mutu' ? (
                <div className="grid grid-cols-12 gap-2.5">
                  <div className="col-span-7">
                    <PreviewTable
                      compact
                      table={{
                        ...dataset.qualityTable,
                        rows: dataset.qualityTable.rows.slice(0, 8),
                      }}
                    />
                  </div>
                  <div className="col-span-5 space-y-2">
                    <PreviewTable
                      compact
                      table={{
                        id: 's-fb',
                        title: '',
                        columns: ['Sumber', 'Keluhan & Solusi', 'Jml', 'Status'],
                        rows: form.feedbackList.slice(0, 4).map((f) => [f.sumber, `${f.uraian} -> ${f.tindakLanjut}`, String(f.jumlah), f.status]),
                        centerAlignCols: [2, 3],
                      }}
                    />
                    <div className="rounded-lg bg-[#ECFDF5] border border-[#A7F3D0] p-2 text-[8.5px]">
                      <div className="font-bold text-[#064E3B]">IKP &amp; Audit Mutu</div>
                      <p className="text-[#1E293B] mt-0.5">{form.ringkasanIkp}</p>
                    </div>
                  </div>
                </div>
              ) : currentSlide.id === 'anggaran' ? (
                <div className="space-y-2">
                  <PreviewTable
                    compact
                    table={{
                      id: 's-bg',
                      title: '',
                      columns: ['Kategori', 'Pos Anggaran', 'Pagu', 'Realisasi', 'Serapan'],
                      rows: form.budgetList.slice(0, 4).map((b) => [
                        b.kategori,
                        b.uraian,
                        formatRupiahCompact(b.pagu),
                        formatRupiahCompact(b.realisasi),
                        b.pagu > 0 ? `${((b.realisasi / b.pagu) * 100).toFixed(1)}%` : '0.0%',
                      ]),
                      totalRow: ['TOTAL', 'Akumulasi Realisasi', formatRupiahCompact(totalPagu), formatRupiahCompact(totalReal), totalSerapanPct],
                      rightAlignCols: [2, 3, 4],
                    }}
                  />
                  {budgetChartUrl && (
                    <img
                      src={budgetChartUrl}
                      alt="Grafik Anggaran"
                      referrerPolicy="no-referrer"
                      className="w-full max-h-[140px] object-contain rounded-md border border-[#DCE5DF]"
                    />
                  )}
                </div>
              ) : currentSlide.id === 'kendala' ? (
                <PreviewTable
                  compact
                  table={{
                    id: 's-is',
                    title: '',
                    columns: ['No', 'Aspek', 'Uraian Kendala / Bottleneck', 'Akar Masalah', 'Dampak'],
                    rows: form.issuesList.slice(0, 6).map((is, i) => [String(i + 1), is.aspek, is.uraian, is.akarMasalah, is.dampak]),
                    centerAlignCols: [0],
                  }}
                />
              ) : currentSlide.id === 'rtl' ? (
                <PreviewTable
                  compact
                  table={{
                    id: 's-rtl',
                    title: '',
                    columns: ['No', 'Kategori', 'Rencana Tindak Lanjut', 'Target', 'Jadwal', 'PIC'],
                    rows: form.rtlList.slice(0, 6).map((r, i) => [String(i + 1), r.kategori, r.program, r.targetCapaian, r.jadwal, r.pic]),
                    centerAlignCols: [0, 4],
                  }}
                />
              ) : (
                <div className="space-y-2.5 text-[9.5px]">
                  <div className="rounded-lg bg-[#ECFDF5] border border-[#A7F3D0] p-3 space-y-1.5">
                    <div className="font-extrabold text-[#064E3B]">
                      Kesimpulan &amp; Komitmen Tindak Lanjut ({dataset.periodLabel})
                    </div>
                    <ul className="list-disc pl-4 space-y-0.5 text-[#1E293B]">
                      {form.kesimpulan.slice(0, 3).map((k, i) => (
                        <li key={i}>{k}</li>
                      ))}
                    </ul>
                    <div className="font-bold text-[#15803D] pt-1">Rekomendasi:</div>
                    <ul className="list-disc pl-4 space-y-0.5 text-[#1E293B]">
                      {form.rekomendasi.slice(0, 2).map((r, i) => (
                        <li key={i}>{r}</li>
                      ))}
                    </ul>
                  </div>
                  <div className="flex justify-end">
                    <div className="rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] px-4 py-2 text-center text-[9px]">
                      <div className="text-[#475569]">
                        {form.kotaPengesahan}, {form.tanggalPengesahan}
                      </div>
                      <div className="font-bold text-[#0F172A]">{form.jabatanPembuat}</div>
                      <div className="font-extrabold text-[#064E3B] mt-3 underline">{form.namaPembuat}</div>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Slide Bottom Progress Bar & Olive Footer */}
            <div className="space-y-1.5">
              <div className="px-4">
                <div className="bg-[#4A6B22] text-white text-[8.5px] font-bold font-mono px-2.5 py-0.5 rounded-full">
                  {currentSlide.num}
                </div>
              </div>
              <div className="bg-[#84A955] text-white px-4 py-1.5 flex items-center justify-between text-[8.5px] font-bold">
                <span className="truncate">
                  PRESENTASI {dataset.reportCategoryLabel} {dataset.unitShortName.toUpperCase()} — {dataset.periodLabel.toUpperCase()}
                </span>
                <span className="shrink-0 ml-2">
                  {form.jabatanPembuat}: {form.namaPembuat}
                </span>
              </div>
            </div>
          </div>

          {/* Quick Slide Selector */}
          <div className="flex flex-wrap items-center justify-center gap-1.5">
            {slidePages.map((s, idx) => (
              <button
                key={s.id}
                type="button"
                onClick={() => onSlideChange(idx)}
                className={`px-2.5 py-1 rounded-xl text-[11px] font-semibold cursor-pointer transition-colors whitespace-nowrap shrink-0 ${
                  safeSlideIdx === idx
                    ? 'bg-[#4A6B22] text-white'
                    : 'bg-white dark:bg-[#111D18] text-[#55695E] dark:text-[#9BB2A5] border border-[#DCE5DF] dark:border-[#243B31]'
                }`}
              >
                {s.num}. {s.label.replace(/^\d+\.\s*/, '')}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
