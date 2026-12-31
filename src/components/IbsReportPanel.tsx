import { useEffect, useMemo, useState } from 'react';
import {
  formatPctOrTdd,
  type IbsReportLog,
  type IbsSignatories,
} from '../shared/ibs';
import type { IbsExportContext } from '../lib/ibsExports';
import { formatDmy, formatIndoDateTime } from '../shared/dateUtils';
import {
  OfficialA4KopSurat,
  OfficialA4SignatureBlock,
  OfficialPptxSlideFrame,
  UnitReportWorkspaceShell,
  type UnitReportHistoryRow,
} from './OfficialReportLetterhead';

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
  '10. Lingkungan OK & 6 SKP',
  '11. Permasalahan & Rencana Tindak Lanjut',
  '12. Kesimpulan & Lembar Pengesahan',
];

function stripNipPrefix(raw?: string): string {
  return (raw || '').trim().replace(/^NIP\.?\s*/i, '');
}

function withNipPrefix(raw?: string): string {
  const clean = stripNipPrefix(raw);
  return clean ? `NIP. ${clean}` : '';
}

export function IbsReportPanel({
  exportCtx,
  reportLogs,
  onSaveSignatories,
  onLogReport,
}: IbsReportPanelProps) {
  const [mode, setMode] = useState<'pdf' | 'pptx'>('pdf');
  const [slideIdx, setSlideIdx] = useState(1);
  const [sig, setSig] = useState<IbsSignatories>(exportCtx.signatories);
  const [saving, setSaving] = useState(false);
  const [downloading, setDownloading] = useState<'PDF' | 'PPTX' | 'XLSX' | null>(null);

  useEffect(() => {
    setSig(exportCtx.signatories);
  }, [exportCtx.signatories]);

  const activeOps = useMemo(
    () => exportCtx.periodOps.filter((o) => o.statusPelaksanaan !== 'Dibatalkan'),
    [exportCtx.periodOps]
  );
  const elektifCount = useMemo(
    () => activeOps.filter((o) => o.sifatOperasi.toLowerCase().includes('elektif')).length,
    [activeOps]
  );
  const citoCount = useMemo(
    () => activeOps.filter((o) => o.sifatOperasi.toLowerCase().includes('cito')).length,
    [activeOps]
  );
  const scKat1Count = useMemo(
    () => activeOps.filter((o) => o.isScEmergensiKat1).length,
    [activeOps]
  );

  const handleSaveSig = async () => {
    setSaving(true);
    try {
      await onSaveSignatories(sig);
    } finally {
      setSaving(false);
    }
  };

  const handleDownloadPdf = async () => {
    setDownloading('PDF');
    try {
      const { exportIbsPdfA4 } = await import('../lib/ibsExports');
      await exportIbsPdfA4({ ...exportCtx, signatories: sig });
      onLogReport('PDF_A4', `Unduh PDF A4 ${exportCtx.periodeLabel}`);
    } finally {
      setDownloading(null);
    }
  };

  const handleDownloadPptx = async () => {
    setDownloading('PPTX');
    try {
      const { exportIbsPptx12Slides } = await import('../lib/ibsExports');
      await exportIbsPptx12Slides({ ...exportCtx, signatories: sig });
      onLogReport('PPTX_12', `Unduh PPTX 12 Slide ${exportCtx.periodeLabel}`);
    } finally {
      setDownloading(null);
    }
  };

  const historyRows = useMemo<UnitReportHistoryRow[]>(
    () =>
      reportLogs.slice(0, 12).map((l) => ({
        id: l.id,
        timestamp: l.timestamp.slice(0, 16).replace('T', ' '),
        format: l.jenis === 'PDF_A4' ? 'PDF A4' : 'PPTX 12 Slide',
        periodeLabel: l.periodeLabel,
        ringkasan: l.catatan || '-',
        pembuat: l.pembuat || '-',
      })),
    [reportLogs]
  );

  const printedAt = formatIndoDateTime(new Date().toISOString());
  const todayDmy = formatDmy(new Date().toISOString().slice(0, 10));

  const officialSig = {
    mengetahuiJabatan: sig.mengetahuiJabatan,
    mengetahuiNama: sig.mengetahuiNama,
    mengetahuiNip: withNipPrefix(sig.mengetahuiNip),
    thirdJabatan: sig.koordinatorJabatan,
    thirdNama: sig.koordinatorNama,
    thirdNip: withNipPrefix(sig.koordinatorNip),
    pembuatJabatan: sig.kaInstalasiJabatan,
    pembuatNama: sig.kaInstalasiNama,
    pembuatNip: withNipPrefix(sig.kaInstalasiNip),
  };

  const unitName = `Instalasi Bedah Sentral (SIM-IBS) · KSM/SMF: ${exportCtx.ksmLabel}`;

  const a4Preview = (
    <div className="space-y-5 text-xs text-slate-800">
      <OfficialA4KopSurat
        reportTitle="LAPORAN RESMI INSTALASI BEDAH SENTRAL (SIM-IBS)"
        unitName={unitName}
        periodLabel={exportCtx.periodeLabel}
        printedAt={printedAt}
      />

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-center">
        {[
          ['Total Terlaksana', String(activeOps.length), 'text-[#064E3B]'],
          ['Operasi Elektif', String(elektifCount), 'text-slate-900'],
          ['Operasi Cito', String(citoCount), 'text-rose-600'],
          ['SC Emergensi Kat 1', String(scKat1Count), 'text-amber-600'],
        ].map(([label, val, tone]) => (
          <div key={label} className="rounded-xl bg-slate-50 border border-slate-200 p-2.5">
            <div className="text-[10px] text-slate-500">{label}</div>
            <div className={`text-lg font-extrabold font-mono tabular-nums mt-0.5 ${tone}`}>
              {val}
            </div>
          </div>
        ))}
      </div>

      <div>
        <div className="text-[11px] font-bold text-[#064E3B] uppercase tracking-wide mb-1.5">
          1. Capaian 10 Indikator Mutu Resmi IBS (Anti-Bug TDD)
        </div>
        <div className="overflow-x-auto border border-slate-200 rounded-lg">
          <table className="w-full text-[11px] border-collapse">
            <thead className="bg-[#064E3B] text-white">
              <tr>
                <th className="py-1.5 px-2 text-left font-semibold">Kode</th>
                <th className="py-1.5 px-2 text-left font-semibold">Indikator Mutu</th>
                <th className="py-1.5 px-2 text-center font-semibold">Target</th>
                <th className="py-1.5 px-2 text-right font-semibold">Num/Den</th>
                <th className="py-1.5 px-2 text-right font-semibold">Capaian</th>
                <th className="py-1.5 px-2 text-center font-semibold">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 font-mono tabular-nums">
              {exportCtx.indicators.map((i) => (
                <tr key={i.id}>
                  <td className="py-1.5 px-2 font-semibold">{i.code}</td>
                  <td className="py-1.5 px-2 font-sans text-slate-900">{i.shortTitle}</td>
                  <td className="py-1.5 px-2 text-center text-slate-600">{i.targetLabel}</td>
                  <td className="py-1.5 px-2 text-right">{i.num}/{i.den}</td>
                  <td className="py-1.5 px-2 text-right font-bold">{formatPctOrTdd(i.pct)}</td>
                  <td
                    className={`py-1.5 px-2 text-center font-sans font-bold ${
                      i.achieved === null
                        ? 'text-slate-500'
                        : i.achieved
                          ? 'text-emerald-700'
                          : 'text-rose-600'
                    }`}
                  >
                    {i.achieved === null ? 'TDD' : i.achieved ? 'Tercapai' : 'Evaluasi'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="rounded-lg bg-slate-50 border border-slate-200 p-3 space-y-1.5">
        <div className="text-[11px] font-bold text-[#064E3B] uppercase tracking-wide">
          2. Narasi Evaluasi PDSA &amp; Rekomendasi Eksekutif
        </div>
        <p className="text-[11px] text-slate-700 leading-relaxed whitespace-pre-line">
          {sig.narasiPdsa || '-'}
        </p>
        {sig.rekomendasiEksekutif && (
          <p className="text-[11px] text-emerald-800 italic leading-relaxed pt-1 border-t border-slate-200">
            Rekomendasi: {sig.rekomendasiEksekutif}
          </p>
        )}
      </div>

      <OfficialA4SignatureBlock signatories={officialSig} todayDmy={todayDmy} />
    </div>
  );

  const pptxPreview = (
    <OfficialPptxSlideFrame
      slideIndex={slideIdx}
      totalSlides={12}
      slideTitle={SLIDE_TITLES[slideIdx - 1] || `Slide ${slideIdx}`}
      unitName={unitName}
      periodLabel={exportCtx.periodeLabel}
      isCover={slideIdx === 1}
      onSlideChange={setSlideIdx}
    >
      {slideIdx === 1 && (
        <div className="text-center space-y-3">
          <div className="text-xs font-semibold uppercase tracking-widest text-emerald-200">
            Laporan Eksekutif · 10 Indikator Mutu Resmi
          </div>
          <h3 className="text-2xl sm:text-4xl font-extrabold tracking-tight text-white">
            Instalasi Bedah Sentral (SIM-IBS)
          </h3>
          <p className="text-sm sm:text-base text-emerald-100">
            Periode {exportCtx.periodeLabel} · Filter KSM: {exportCtx.ksmLabel}
          </p>
        </div>
      )}
      {slideIdx === 2 && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 h-full content-center">
          {[
            ['Total Terlaksana', String(activeOps.length)],
            ['Operasi Elektif', String(elektifCount)],
            ['Operasi Cito', String(citoCount)],
            ['SC Kat 1', String(scKat1Count)],
          ].map(([l, v]) => (
            <div key={l} className="rounded-xl bg-slate-50 border border-slate-200 p-4 text-center">
              <div className="text-[11px] text-slate-500 font-semibold">{l}</div>
              <div className="text-2xl font-extrabold font-mono tabular-nums text-[#064E3B] mt-1">{v}</div>
            </div>
          ))}
        </div>
      )}
      {slideIdx === 6 && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {exportCtx.indicators.slice(0, 5).map((i) => (
            <div key={i.id} className="rounded-xl bg-slate-50 border border-slate-200 p-3 flex items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="text-[10px] font-mono font-bold text-emerald-700">{i.code}</div>
                <div className="text-xs font-semibold text-slate-900 truncate">{i.shortTitle}</div>
              </div>
              <div className="text-base font-extrabold font-mono tabular-nums text-[#064E3B] shrink-0">
                {formatPctOrTdd(i.pct)}
              </div>
            </div>
          ))}
        </div>
      )}
      {slideIdx === 7 && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {exportCtx.indicators.slice(5, 10).map((i) => (
            <div key={i.id} className="rounded-xl bg-slate-50 border border-slate-200 p-3 flex items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="text-[10px] font-mono font-bold text-emerald-700">{i.code}</div>
                <div className="text-xs font-semibold text-slate-900 truncate">{i.shortTitle}</div>
              </div>
              <div className="text-base font-extrabold font-mono tabular-nums text-[#064E3B] shrink-0">
                {formatPctOrTdd(i.pct)}
              </div>
            </div>
          ))}
        </div>
      )}
      {slideIdx === 12 && (
        <div className="space-y-4">
          <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5 text-xs space-y-1.5">
            <div className="font-bold text-[#064E3B]">Narasi Evaluasi PDSA</div>
            <p className="text-slate-700 leading-relaxed">{sig.narasiPdsa || '-'}</p>
            {sig.rekomendasiEksekutif && (
              <p className="text-emerald-800 italic">Rekomendasi: {sig.rekomendasiEksekutif}</p>
            )}
          </div>
          <div className="grid grid-cols-3 gap-3 text-center text-[11px] pt-2">
            <div>
              <div className="text-slate-500">{sig.mengetahuiJabatan}</div>
              <div className="font-bold mt-5 underline">{sig.mengetahuiNama}</div>
            </div>
            <div>
              <div className="text-slate-500">{sig.koordinatorJabatan}</div>
              <div className="font-bold mt-5 underline">{sig.koordinatorNama}</div>
            </div>
            <div>
              <div className="text-slate-500">{sig.kaInstalasiJabatan}</div>
              <div className="font-bold mt-5 underline">{sig.kaInstalasiNama}</div>
            </div>
          </div>
        </div>
      )}
      {![1, 2, 6, 7, 12].includes(slideIdx) && (
        <div className="h-full flex items-center justify-center">
          <div className="rounded-xl bg-slate-50 border border-slate-200 p-5 text-center max-w-lg space-y-2">
            <div className="text-sm font-bold text-[#064E3B]">{SLIDE_TITLES[slideIdx - 1]}</div>
            <p className="text-xs text-slate-600 leading-relaxed">
              Slide ini merangkum tabel otomatis terverifikasi dari data periode{' '}
              <strong>{exportCtx.periodeLabel}</strong> ({exportCtx.yearOps.length} entri tahunan,{' '}
              {exportCtx.sdmRecords.length} data SDM, {exportCtx.lingkunganLogs.length} log lingkungan OK,{' '}
              {exportCtx.kendalaRtl.length} tindak lanjut PDSA).
            </p>
          </div>
        </div>
      )}
    </OfficialPptxSlideFrame>
  );

  return (
    <UnitReportWorkspaceShell
      unitLabel={unitName}
      periodLabel={exportCtx.periodeLabel}
      pptxSlideCount={12}
      previewMode={mode}
      onPreviewModeChange={setMode}
      downloading={downloading}
      onDownloadPdf={handleDownloadPdf}
      onDownloadPptx={handleDownloadPptx}
      onSaveDraft={handleSaveSig}
      savingDraft={saving}
      analisisText={sig.narasiPdsa}
      onAnalisisChange={(next) => setSig((prev) => ({ ...prev, narasiPdsa: next }))}
      onResetAnalisis={() =>
        setSig((prev) => ({
          ...prev,
          narasiPdsa: exportCtx.signatories.narasiPdsa,
          rekomendasiEksekutif: exportCtx.signatories.rekomendasiEksekutif,
        }))
      }
      analisisLabel="Narasi Evaluasi PDSA (Dapat Diedit)"
      extraConfigSlot={
        <div className="space-y-1 pt-2">
          <label className="text-[11px] font-bold text-[#0F1E17] dark:text-white">
            Rekomendasi Eksekutif
          </label>
          <textarea
            rows={2}
            value={sig.rekomendasiEksekutif}
            onChange={(e) => setSig((prev) => ({ ...prev, rekomendasiEksekutif: e.target.value }))}
            placeholder="Ketik rekomendasi eksekutif IBS..."
            className="w-full px-3 py-2 rounded-xl bg-[#F6FAF7] dark:bg-[#0B1410] border border-[#DCE7DF] dark:border-[#1E3129] text-xs text-[#0F1E17] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#15803D]/25"
          />
        </div>
      }
      signatories={officialSig}
      onSignatoriesChange={(patch) =>
        setSig((prev) => ({
          ...prev,
          ...(patch.mengetahuiJabatan !== undefined ? { mengetahuiJabatan: patch.mengetahuiJabatan } : {}),
          ...(patch.mengetahuiNama !== undefined ? { mengetahuiNama: patch.mengetahuiNama } : {}),
          ...(patch.mengetahuiNip !== undefined ? { mengetahuiNip: stripNipPrefix(patch.mengetahuiNip) } : {}),
          ...(patch.thirdJabatan !== undefined ? { koordinatorJabatan: patch.thirdJabatan } : {}),
          ...(patch.thirdNama !== undefined ? { koordinatorNama: patch.thirdNama } : {}),
          ...(patch.thirdNip !== undefined ? { koordinatorNip: stripNipPrefix(patch.thirdNip) } : {}),
          ...(patch.pembuatJabatan !== undefined ? { kaInstalasiJabatan: patch.pembuatJabatan } : {}),
          ...(patch.pembuatNama !== undefined ? { kaInstalasiNama: patch.pembuatNama } : {}),
          ...(patch.pembuatNip !== undefined ? { kaInstalasiNip: stripNipPrefix(patch.pembuatNip) } : {}),
        }))
      }
      showThirdSignatory
      a4Preview={a4Preview}
      pptxPreview={pptxPreview}
      historyRows={historyRows}
      historyTitle="Riwayat Cetak Laporan SIM-IBS"
    />
  );
}
