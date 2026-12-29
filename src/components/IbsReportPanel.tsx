import { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, FileSpreadsheet, FileText, Presentation, Save } from 'lucide-react';
import {
  formatPctOrTdd,
  type IbsReportLog,
  type IbsSignatories,
} from '../shared/ibs';
import type { IbsExportContext } from '../lib/ibsExports';

interface IbsReportPanelProps {
  exportCtx: IbsExportContext;
  reportLogs: IbsReportLog[];
  onSaveSignatories: (sig: IbsSignatories) => Promise<void>;
  onLogReport: (jenis: 'PDF_A4' | 'PPTX_12', catatan: string) => void;
}

const SLIDE_TITLES = [
  '1. Sampul & Identitas Periode',
  '2. Ringkasan Eksekutif & 8 KPI Utama',
  '3. Tren Bulanan & Beban Shift 12 Bulan',
  '4. Profil Operasi: Sifat, Golongan & Luka',
  '5. Utilitas Kamar OK & Distribusi KSM/SMF',
  '6. Capaian 10 Indikator Mutu (1 / 2)',
  '7. Capaian 10 Indikator Mutu (2 / 2)',
  '8. Analisis Penundaan, Batal & SC Kat 1',
  '9. SDM & Beban Kerja 10 Petugas IBS',
  '10. Tutup Shift, Lingkungan OK & 6 SKP',
  '11. Permasalahan & Rencana Tindak Lanjut',
  '12. Kesimpulan & Lembar Pengesahan',
];

export function IbsReportPanel({
  exportCtx,
  reportLogs,
  onSaveSignatories,
  onLogReport,
}: IbsReportPanelProps) {
  const [mode, setMode] = useState<'pdf' | 'pptx'>('pdf');
  const [slideIdx, setSlideIdx] = useState(0);
  const [sig, setSig] = useState<IbsSignatories>(exportCtx.signatories);
  const [saving, setSaving] = useState(false);
  const [exporting, setExporting] = useState(false);

  useEffect(() => {
    setSig(exportCtx.signatories);
  }, [exportCtx.signatories]);

  const activeOps = exportCtx.periodOps.filter((o) => o.statusPelaksanaan !== 'Dibatalkan');

  const handleSaveSig = async () => {
    setSaving(true);
    try {
      await onSaveSignatories(sig);
    } finally {
      setSaving(false);
    }
  };

  const handleDownloadPdf = async () => {
    setExporting(true);
    try {
      const { exportIbsPdfA4 } = await import('../lib/ibsExports');
      exportIbsPdfA4({ ...exportCtx, signatories: sig });
      onLogReport('PDF_A4', `Unduh PDF A4 ${exportCtx.periodeLabel}`);
    } finally {
      setExporting(false);
    }
  };

  const handleDownloadPptx = async () => {
    setExporting(true);
    try {
      const { exportIbsPptx12Slides } = await import('../lib/ibsExports');
      await exportIbsPptx12Slides({ ...exportCtx, signatories: sig });
      onLogReport('PPTX_12', `Unduh PPTX 12 Slide ${exportCtx.periodeLabel}`);
    } finally {
      setExporting(false);
    }
  };

  const inputCls =
    'w-full rounded-lg border border-[#DCE7DF] dark:border-[#1E3129] bg-white dark:bg-[#0B1410] px-2.5 py-1.5 text-xs text-[#0F1E17] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#15803D]/30';
  const labelCls = 'block text-[10px] font-semibold text-[#55695E] dark:text-[#9BB2A5] mb-1';

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
      {/* Left Config & Signatories */}
      <div className="xl:col-span-4 space-y-4">
        <div className="rounded-2xl bg-white dark:bg-[#111D18] border border-[#DCE7DF] dark:border-[#1E3129] p-5 space-y-3">
          <h3 className="text-sm font-bold text-[#0F1E17] dark:text-white">Ekspor Laporan Resmi</h3>
          <p className="text-xs text-[#55695E] dark:text-[#9BB2A5]">
            Periode aktif: <strong>{exportCtx.periodeLabel}</strong> · {activeOps.length} operasi terlaksana
          </p>
          <div className="grid grid-cols-1 gap-2">
            <button
              type="button"
              onClick={handleDownloadPdf}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#15803D] text-white text-xs font-semibold hover:bg-[#116931] cursor-pointer"
            >
              <FileText className="w-4 h-4" />
              Unduh Laporan PDF (A4)
            </button>
            <button
              type="button"
              disabled={exporting}
              onClick={handleDownloadPptx}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg border border-[#15803D] text-[#15803D] dark:text-[#34D399] dark:border-[#34D399] text-xs font-semibold hover:bg-[#F0F6F2] dark:hover:bg-[#172820] cursor-pointer"
            >
              <Presentation className="w-4 h-4" />
              {exporting ? 'Menyiapkan Slide...' : 'Unduh Presentasi PPTX (12 Slide)'}
            </button>
          </div>
        </div>

        <div className="rounded-2xl bg-white dark:bg-[#111D18] border border-[#DCE7DF] dark:border-[#1E3129] p-5 space-y-3">
          <h4 className="text-xs font-bold text-[#0F1E17] dark:text-white">Penanda Tangan &amp; Narasi PDSA</h4>
          <div>
            <label className={labelCls}>Kepala Instalasi IBS</label>
            <input className={inputCls} value={sig.kaInstalasiNama} onChange={(e) => setSig({ ...sig, kaInstalasiNama: e.target.value })} />
          </div>
          <div>
            <label className={labelCls}>NIP Ka. Instalasi</label>
            <input className={inputCls} value={sig.kaInstalasiNip} onChange={(e) => setSig({ ...sig, kaInstalasiNip: e.target.value })} />
          </div>
          <div>
            <label className={labelCls}>Mengetahui (Kabid Yanmed)</label>
            <input className={inputCls} value={sig.mengetahuiNama} onChange={(e) => setSig({ ...sig, mengetahuiNama: e.target.value })} />
          </div>
          <div>
            <label className={labelCls}>Koordinator / PJ IBS</label>
            <input className={inputCls} value={sig.koordinatorNama} onChange={(e) => setSig({ ...sig, koordinatorNama: e.target.value })} />
          </div>
          <div>
            <label className={labelCls}>Narasi Evaluasi PDSA</label>
            <textarea rows={3} className={inputCls} value={sig.narasiPdsa} onChange={(e) => setSig({ ...sig, narasiPdsa: e.target.value })} />
          </div>
          <div>
            <label className={labelCls}>Rekomendasi Eksekutif</label>
            <textarea rows={2} className={inputCls} value={sig.rekomendasiEksekutif} onChange={(e) => setSig({ ...sig, rekomendasiEksekutif: e.target.value })} />
          </div>
          <button
            type="button"
            disabled={saving}
            onClick={handleSaveSig}
            className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-[#064E3B] text-white text-xs font-semibold hover:bg-[#053D2F] cursor-pointer"
          >
            <Save className="w-3.5 h-3.5" />
            {saving ? 'Menyimpan...' : 'Simpan Penanda Tangan'}
          </button>
        </div>

        <div className="rounded-2xl bg-white dark:bg-[#111D18] border border-[#DCE7DF] dark:border-[#1E3129] p-5 space-y-2.5">
          <h4 className="text-xs font-bold text-[#0F1E17] dark:text-white flex items-center gap-1.5">
            <FileSpreadsheet className="w-3.5 h-3.5 text-[#15803D]" />
            Riwayat Cetak Terbaru
          </h4>
          {reportLogs.length === 0 ? (
            <div className="text-xs text-[#55695E] dark:text-[#9BB2A5]">Belum ada riwayat unduhan laporan.</div>
          ) : (
            <div className="space-y-2 max-h-48 overflow-y-auto">
              {reportLogs.slice(0, 8).map((l) => (
                <div key={l.id} className="text-[11px] pb-2 border-b border-[#EDF3EE] dark:border-[#192A22] last:border-b-0">
                  <div className="font-semibold text-[#0F1E17] dark:text-white">{l.jenis} · {l.periodeLabel}</div>
                  <div className="text-[#55695E] dark:text-[#9BB2A5] font-mono">{l.timestamp.slice(0, 16).replace('T', ' ')} · {l.pembuat}</div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Right Interactive Previewer */}
      <div className="xl:col-span-8 rounded-2xl bg-white dark:bg-[#111D18] border border-[#DCE7DF] dark:border-[#1E3129] p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#DCE7DF] dark:border-[#1E3129]">
          <div className="flex items-center gap-1 p-1 rounded-lg bg-[#F0F6F2] dark:bg-[#172820]">
            <button
              type="button"
              onClick={() => setMode('pdf')}
              className={`px-3 py-1.5 rounded-md text-xs font-semibold cursor-pointer ${
                mode === 'pdf'
                  ? 'bg-white dark:bg-[#0B1410] text-[#15803D] dark:text-[#34D399]'
                  : 'text-[#55695E] dark:text-[#9BB2A5]'
              }`}
            >
              Pratinjau PDF (A4)
            </button>
            <button
              type="button"
              onClick={() => setMode('pptx')}
              className={`px-3 py-1.5 rounded-md text-xs font-semibold cursor-pointer ${
                mode === 'pptx'
                  ? 'bg-white dark:bg-[#0B1410] text-[#15803D] dark:text-[#34D399]'
                  : 'text-[#55695E] dark:text-[#9BB2A5]'
              }`}
            >
              Pratinjau PPTX (12 Slide)
            </button>
          </div>
          {mode === 'pptx' && (
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={slideIdx === 0}
                onClick={() => setSlideIdx((s) => Math.max(0, s - 1))}
                className="p-1.5 rounded-lg border border-[#DCE7DF] dark:border-[#1E3129] disabled:opacity-40 cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <span className="text-xs font-mono font-bold text-[#0F1E17] dark:text-white">
                {slideIdx + 1} / 12
              </span>
              <button
                type="button"
                disabled={slideIdx === 11}
                onClick={() => setSlideIdx((s) => Math.min(11, s + 1))}
                className="p-1.5 rounded-lg border border-[#DCE7DF] dark:border-[#1E3129] disabled:opacity-40 cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          )}
        </div>

        {mode === 'pdf' ? (
          <div className="rounded-xl border border-[#DCE7DF] dark:border-[#1E3129] overflow-hidden bg-white text-[#0F1E17]">
            <div className="bg-[#064E3B] text-white px-6 py-4">
              <div className="text-xs font-bold tracking-wide text-emerald-200">RSUD RENGASDENGKLOK · KABUPATEN KARAWANG</div>
              <div className="text-base font-extrabold mt-0.5">Laporan Resmi Instalasi Bedah Sentral (SIM-IBS)</div>
              <div className="text-[11px] text-emerald-100 mt-0.5">Periode: {exportCtx.periodeLabel} · Filter KSM: {exportCtx.ksmLabel}</div>
            </div>
            <div className="p-6 space-y-5 text-xs">
              <div className="grid grid-cols-4 gap-3 text-center">
                <div className="rounded-lg border border-[#DCE7DF] p-2.5">
                  <div className="text-[10px] text-[#55695E]">Total Terlaksana</div>
                  <div className="text-lg font-extrabold font-mono text-[#15803D]">{activeOps.length}</div>
                </div>
                <div className="rounded-lg border border-[#DCE7DF] p-2.5">
                  <div className="text-[10px] text-[#55695E]">Elektif</div>
                  <div className="text-lg font-extrabold font-mono">{activeOps.filter((o) => o.sifatOperasi.toLowerCase().includes('elektif')).length}</div>
                </div>
                <div className="rounded-lg border border-[#DCE7DF] p-2.5">
                  <div className="text-[10px] text-[#55695E]">Cito</div>
                  <div className="text-lg font-extrabold font-mono text-rose-600">{activeOps.filter((o) => o.sifatOperasi.toLowerCase().includes('cito')).length}</div>
                </div>
                <div className="rounded-lg border border-[#DCE7DF] p-2.5">
                  <div className="text-[10px] text-[#55695E]">SC Kat 1</div>
                  <div className="text-lg font-extrabold font-mono text-amber-600">{activeOps.filter((o) => o.isScEmergensiKat1).length}</div>
                </div>
              </div>
              <div>
                <div className="font-bold mb-2">Ringkasan 10 Indikator Mutu Resmi (Anti-Bug TDD)</div>
                <table className="w-full text-[11px] border-collapse">
                  <thead>
                    <tr className="bg-[#F6FAF7] border-b border-[#DCE7DF]">
                      <th className="py-1.5 px-2 text-left">Kode</th>
                      <th className="py-1.5 px-2 text-left">Indikator</th>
                      <th className="py-1.5 px-2 text-right">Capaian</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EDF3EE]">
                    {exportCtx.indicators.map((i) => (
                      <tr key={i.id}>
                        <td className="py-1.5 px-2 font-mono font-semibold">{i.code}</td>
                        <td className="py-1.5 px-2">{i.shortTitle}</td>
                        <td className="py-1.5 px-2 text-right font-mono font-bold">{formatPctOrTdd(i.pct)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="text-[11px] text-[#55695E] pt-2 border-t border-[#DCE7DF]">
                <strong>Narasi PDSA:</strong> {sig.narasiPdsa}
              </div>
            </div>
          </div>
        ) : (
          <div className="aspect-[16/9] rounded-xl bg-[#064E3B] text-white p-6 flex flex-col justify-between">
            <div className="flex items-start justify-between">
              <div>
                <div className="text-[11px] font-semibold text-emerald-200">RSUD RENGASDENGKLOK · SIM-IBS</div>
                <h4 className="text-lg sm:text-xl font-extrabold mt-1">{SLIDE_TITLES[slideIdx]}</h4>
              </div>
              <span className="font-mono text-xs bg-white/10 px-2.5 py-1 rounded-md">
                {slideIdx + 1} / 12
              </span>
            </div>
            <div className="bg-white/10 rounded-xl p-4 text-xs leading-relaxed">
              {slideIdx === 0 && (
                <div>Laporan Eksekutif Instalasi Bedah Sentral periode <strong>{exportCtx.periodeLabel}</strong> · Filter KSM: {exportCtx.ksmLabel}.</div>
              )}
              {slideIdx === 1 && (
                <div>Menampilkan 8 KPI utama dengan total <strong>{activeOps.length} operasi terlaksana</strong> dan rincian Elektif, Cito, ODCS, SC Kat 1, Infeksius, Tunda &amp; Batal.</div>
              )}
              {slideIdx === 5 && (
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 font-mono">
                  {exportCtx.indicators.slice(0, 5).map((i) => (
                    <div key={i.id} className="bg-white/10 rounded-lg p-2">
                      <div className="text-[10px] text-emerald-200">{i.code}</div>
                      <div className="text-sm font-bold">{formatPctOrTdd(i.pct)}</div>
                    </div>
                  ))}
                </div>
              )}
              {slideIdx === 6 && (
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 font-mono">
                  {exportCtx.indicators.slice(5, 10).map((i) => (
                    <div key={i.id} className="bg-white/10 rounded-lg p-2">
                      <div className="text-[10px] text-emerald-200">{i.code}</div>
                      <div className="text-sm font-bold">{formatPctOrTdd(i.pct)}</div>
                    </div>
                  ))}
                </div>
              )}
              {slideIdx === 11 && (
                <div className="space-y-1">
                  <div>{sig.narasiPdsa}</div>
                  <div className="text-emerald-200 pt-1">Ka. Instalasi: {sig.kaInstalasiNama} · Kabid Yanmed: {sig.mengetahuiNama}</div>
                </div>
              )}
              {![0, 1, 5, 6, 11].includes(slideIdx) && (
                <div>Slide ini memuat tabel otomatis terverifikasi dari data <strong>{exportCtx.periodeLabel}</strong> ({exportCtx.yearOps.length} entri tahunan, {exportCtx.sdmRecords.length} data SDM, {exportCtx.kendalaRtl.length} RTL).</div>
              )}
            </div>
            <div className="flex flex-wrap gap-1">
              {SLIDE_TITLES.map((_, i) => (
                <button
                  key={i}
                  type="button"
                  onClick={() => setSlideIdx(i)}
                  className={`h-1.5 flex-1 rounded-full cursor-pointer transition-colors ${i === slideIdx ? 'bg-emerald-300' : 'bg-white/25 hover:bg-white/50'}`}
                  aria-label={`Slide ${i + 1}`}
                />
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
