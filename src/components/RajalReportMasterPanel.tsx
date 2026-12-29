import { FormEvent, useEffect, useMemo, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  FileDown,
  FileText,
  Pencil,
  Plus,
  Presentation,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import type {
  RajalAnalyticsResult,
  RajalPoli,
  RajalRefCategory,
  RajalRefItem,
  RajalReportSignatories,
  RajalSkpKendalaLog,
  UserProfile,
} from '../shared/types';
import {
  buildRajalAutoNarasiRtl,
  getWibToday,
  RAJAL_PPTX_SLIDES_OUTLINE,
} from '../shared/rajal';

import { formatDmy } from '../shared/dateUtils';
import { apiFetch } from '../lib/api';

const REPORT_SIGNERS_STORAGE_KEY = 'sim_yanmed_rajal_report_signers_v1';

const INPUT_CLS =
  'w-full px-3 py-2 rounded-xl bg-[#F3F6F4] dark:bg-[#0B1410] border border-[#DCE5DF] dark:border-[#243B31] text-xs text-[#0F1E17] dark:text-white focus:outline-none focus:border-[#15803D]';
const LABEL_CLS = 'block text-[11px] font-semibold text-[#55695E] dark:text-[#9BB2A5] mb-1';

function fmtPct(v: number | null): string {
  return v === null ? '-' : `${v.toFixed(1)}%`;
}

export function RajalReportPanel({
  analytics,
  polis,
  logs,
  periodLabel,
  user,
  onRefresh,
  onToast,
}: {
  analytics: RajalAnalyticsResult;
  polis: RajalPoli[];
  logs: RajalSkpKendalaLog[];
  periodLabel: string;
  user: UserProfile;
  onRefresh: () => void;
  onToast: (msg: string, type?: 'success' | 'error' | 'info') => void;
}) {
  const [signatories, setSignatories] = useState<RajalReportSignatories>(() => {
    const fallback: RajalReportSignatories = {
      jabatanPembuat: 'Kepala Instalasi Rawat Jalan',
      namaPembuat: user.namaLengkap || '',
      nipPembuat: '',
      jabatanMengetahui: 'Direktur RSUD Rengasdengklok',
      namaMengetahui: 'dr. Irwan Hermawan',
      nipMengetahui: '198203072010011015',
      rtlPdsa: buildRajalAutoNarasiRtl(analytics, periodLabel),
    };
    try {
      const raw = localStorage.getItem(REPORT_SIGNERS_STORAGE_KEY);
      if (!raw) return fallback;
      const saved = JSON.parse(raw) as Partial<RajalReportSignatories>;
      return {
        jabatanPembuat: saved.jabatanPembuat ?? fallback.jabatanPembuat,
        namaPembuat: saved.namaPembuat ?? fallback.namaPembuat,
        nipPembuat: saved.nipPembuat ?? fallback.nipPembuat,
        jabatanMengetahui: saved.jabatanMengetahui ?? fallback.jabatanMengetahui,
        namaMengetahui: saved.namaMengetahui ?? fallback.namaMengetahui,
        nipMengetahui: saved.nipMengetahui ?? fallback.nipMengetahui,
        rtlPdsa: fallback.rtlPdsa,
      };
    } catch {
      return fallback;
    }
  });
  const [exporting, setExporting] = useState<'pdf' | 'pptx' | null>(null);
  const [previewMode, setPreviewMode] = useState<'pdf' | 'pptx'>('pdf');
  const [activeSlide, setActiveSlide] = useState<number>(1);

  useEffect(() => {
    try {
      localStorage.setItem(
        REPORT_SIGNERS_STORAGE_KEY,
        JSON.stringify({
          jabatanPembuat: signatories.jabatanPembuat,
          namaPembuat: signatories.namaPembuat,
          nipPembuat: signatories.nipPembuat,
          jabatanMengetahui: signatories.jabatanMengetahui,
          namaMengetahui: signatories.namaMengetahui,
          nipMengetahui: signatories.nipMengetahui,
        })
      );
    } catch {
      // Ignore storage quota errors
    }
  }, [
    signatories.jabatanPembuat,
    signatories.namaPembuat,
    signatories.nipPembuat,
    signatories.jabatanMengetahui,
    signatories.namaMengetahui,
    signatories.nipMengetahui,
  ]);

  const reportHistory = useMemo(
    () =>
      logs
        .filter((l) => l.kategori === 'LAPORAN')
        .sort((a, b) => b.tanggal.localeCompare(a.tanggal))
        .slice(0, 12),
    [logs]
  );

  const recordReportLog = async (format: 'PDF A4' | 'PPTX 11 Slide') => {
    try {
      await apiFetch('/api/rajal/logs', {
        method: 'POST',
        body: JSON.stringify({
          tanggal: getWibToday(),
          kategori: 'LAPORAN',
          kodePoli: analytics.selectedPoli,
          subKategori: format,
          judul: `Unduh Laporan ${format} — ${periodLabel}`,
          nilaiNumerik: analytics.kpi.totalKunjungan,
          denominator: null,
          status: 'Selesai',
          uraian: `WTRJ ${fmtPct(analytics.kpi.wtrjPercent)} · Jam Buka ${fmtPct(analytics.kpi.jamBukaPercent)} · ID ${fmtPct(analytics.kpi.idPercent)}`,
          rtlPdsa: signatories.rtlPdsa,
          pic: signatories.namaPembuat || user.namaLengkap,
          targetSelesai: '',
        }),
      });
      onRefresh();
    } catch {
      // Non-blocking audit log
    }
  };

  const handleDownloadPdf = async () => {
    setExporting('pdf');
    try {
      const { exportRajalPdfA4 } = await import('../lib/rajalExports');
      exportRajalPdfA4(analytics, polis, logs, signatories, periodLabel);
      await recordReportLog('PDF A4');
      onToast('Laporan PDF A4 berhasil diunduh.', 'success');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Gagal membuat PDF A4.', 'error');
    } finally {
      setExporting(null);
    }
  };

  const handleDownloadPptx = async () => {
    setExporting('pptx');
    try {
      const { exportRajalPptx11Slides } = await import('../lib/rajalExports');
      await exportRajalPptx11Slides(analytics, polis, logs, signatories, periodLabel);
      await recordReportLog('PPTX 11 Slide');
      onToast('Presentasi PPTX 11 Slide berhasil diunduh.', 'success');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Gagal membuat PPTX 11 Slide.', 'error');
    } finally {
      setExporting(null);
    }
  };

  return (
    <div className="space-y-5">
      {/* Config + Signatories + Actions */}
      <div className="rounded-2xl bg-white dark:bg-[#111D18] border border-[#DCE5DF] dark:border-[#243B31] p-4 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h3 className="text-sm font-bold text-[#0F1E17] dark:text-white">
              Generator Laporan PDF A4 &amp; Presentasi PPTX 11 Slide
            </h3>
            <p className="text-[11px] text-[#55695E] dark:text-[#9BB2A5]">
              Periode aktif: <span className="font-semibold text-[#0F1E17] dark:text-white">{periodLabel}</span> · Format agregat teranonimisasi (Zero-PII)
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={exporting !== null}
              onClick={handleDownloadPdf}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#064E3B] hover:bg-[#053b2d] disabled:opacity-60 text-white text-xs font-bold cursor-pointer whitespace-nowrap"
            >
              <FileDown className="w-3.5 h-3.5" />
              {exporting === 'pdf' ? 'Memproses...' : 'Unduh PDF A4'}
            </button>
            <button
              type="button"
              disabled={exporting !== null}
              onClick={handleDownloadPptx}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#15803D] hover:bg-[#166534] disabled:opacity-60 text-white text-xs font-bold cursor-pointer whitespace-nowrap"
            >
              <Presentation className="w-3.5 h-3.5" />
              {exporting === 'pptx' ? 'Memproses...' : 'Unduh PPTX 11 Slide'}
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="space-y-2.5 p-3 rounded-xl bg-[#F8FBF9] dark:bg-[#0D1813] border border-[#E6EEE9] dark:border-[#1E3129]">
            <div className="text-xs font-bold text-[#0F1E17] dark:text-white">Pejabat Pembuat Laporan</div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <div>
                <label className={LABEL_CLS}>Jabatan</label>
                <input
                  className={INPUT_CLS}
                  value={signatories.jabatanPembuat}
                  onChange={(e) => setSignatories((s) => ({ ...s, jabatanPembuat: e.target.value }))}
                />
              </div>
              <div>
                <label className={LABEL_CLS}>NIP</label>
                <input
                  className={INPUT_CLS}
                  value={signatories.nipPembuat}
                  onChange={(e) => setSignatories((s) => ({ ...s, nipPembuat: e.target.value }))}
                  placeholder="Opsional"
                />
              </div>
            </div>
            <div>
              <label className={LABEL_CLS}>Nama Lengkap</label>
              <input
                className={INPUT_CLS}
                value={signatories.namaPembuat}
                onChange={(e) => setSignatories((s) => ({ ...s, namaPembuat: e.target.value }))}
              />
            </div>
          </div>

          <div className="space-y-2.5 p-3 rounded-xl bg-[#F8FBF9] dark:bg-[#0D1813] border border-[#E6EEE9] dark:border-[#1E3129]">
            <div className="text-xs font-bold text-[#0F1E17] dark:text-white">Pejabat Mengetahui / Pengesahan</div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <div>
                <label className={LABEL_CLS}>Jabatan</label>
                <input
                  className={INPUT_CLS}
                  value={signatories.jabatanMengetahui}
                  onChange={(e) => setSignatories((s) => ({ ...s, jabatanMengetahui: e.target.value }))}
                />
              </div>
              <div>
                <label className={LABEL_CLS}>NIP</label>
                <input
                  className={INPUT_CLS}
                  value={signatories.nipMengetahui}
                  onChange={(e) => setSignatories((s) => ({ ...s, nipMengetahui: e.target.value }))}
                />
              </div>
            </div>
            <div>
              <label className={LABEL_CLS}>Nama Lengkap</label>
              <input
                className={INPUT_CLS}
                value={signatories.namaMengetahui}
                onChange={(e) => setSignatories((s) => ({ ...s, namaMengetahui: e.target.value }))}
              />
            </div>
          </div>
        </div>

        <div>
          <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
            <label className="text-[11px] font-semibold text-[#55695E] dark:text-[#9BB2A5]">
              Narasi Rencana Tindak Lanjut (RTL) / Siklus PDSA
            </label>
            <button
              type="button"
              onClick={() => {
                setSignatories((s) => ({
                  ...s,
                  rtlPdsa: buildRajalAutoNarasiRtl(analytics, periodLabel),
                }));
                onToast('Narasi RTL/PDSA direset otomatis dari capaian periode aktif.', 'info');
              }}
              className="inline-flex items-center gap-1 text-[11px] font-bold text-[#15803D] dark:text-emerald-400 hover:underline cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" /> Reset Otomatis
            </button>
          </div>
          <textarea
            rows={2}
            className={INPUT_CLS}
            value={signatories.rtlPdsa}
            onChange={(e) => setSignatories((s) => ({ ...s, rtlPdsa: e.target.value }))}
          />
          <p className="text-[10px] text-[#55695E] dark:text-[#9BB2A5] mt-1">
            Data penandatangan tersimpan otomatis di peramban ini.
          </p>
        </div>
      </div>

      {/* Interactive Document Preview Toggle */}
      <div className="rounded-2xl bg-white dark:bg-[#111D18] border border-[#DCE5DF] dark:border-[#243B31] p-4 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E6EEE9] dark:border-[#1E3129] pb-3">
          <div>
            <h3 className="text-sm font-bold text-[#0F1E17] dark:text-white">
              Pratinjau Interaktif Dokumen
            </h3>
            <p className="text-[11px] text-[#55695E] dark:text-[#9BB2A5]">
              Tinjau tata letak cetak sebelum mengunduh berkas PDF A4 atau PPTX 11 Slide
            </p>
          </div>
          <div className="inline-flex rounded-xl bg-[#F3F6F4] dark:bg-[#0D1813] border border-[#DCE5DF] dark:border-[#243B31] p-0.5">
            <button
              type="button"
              onClick={() => setPreviewMode('pdf')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                previewMode === 'pdf'
                  ? 'bg-[#064E3B] dark:bg-[#15803D] text-white'
                  : 'text-[#55695E] dark:text-[#9BB2A5] hover:text-[#0F1E17] dark:hover:text-white'
              }`}
            >
              <FileText className="w-3.5 h-3.5" /> Pratinjau PDF (A4)
            </button>
            <button
              type="button"
              onClick={() => setPreviewMode('pptx')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                previewMode === 'pptx'
                  ? 'bg-[#064E3B] dark:bg-[#15803D] text-white'
                  : 'text-[#55695E] dark:text-[#9BB2A5] hover:text-[#0F1E17] dark:hover:text-white'
              }`}
            >
              <Presentation className="w-3.5 h-3.5" /> Pratinjau PPTX (11 Slide)
            </button>
          </div>
        </div>

        {previewMode === 'pdf' ? (
          <div className="max-w-3xl mx-auto rounded-2xl bg-white dark:bg-[#0F1A15] border border-[#DCE5DF] dark:border-[#243B31] shadow-sm p-6 sm:p-8 space-y-5 text-[#0F1E17] dark:text-white">
            <div className="text-center border-b-2 border-[#15803D] pb-3">
              <div className="text-[11px] font-bold text-[#15803D] dark:text-emerald-400 tracking-wide">
                PEMERINTAH KABUPATEN KARAWANG · DINAS KESEHATAN
              </div>
              <div className="text-lg font-extrabold mt-0.5">RSUD RENGASDENGKLOK</div>
              <div className="text-[11px] text-[#55695E] dark:text-[#9BB2A5]">
                Laporan Kinerja &amp; Mutu Instalasi Rawat Jalan · {periodLabel} · Zero-PII
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-center">
              {[
                ['Total Kunjungan', String(analytics.kpi.totalKunjungan)],
                ['WTRJ ≤60 mnt', fmtPct(analytics.kpi.wtrjPercent)],
                ['Jam Buka Tepat', fmtPct(analytics.kpi.jamBukaPercent)],
                ['Identifikasi INM', fmtPct(analytics.kpi.idPercent)],
              ].map(([lbl, val]) => (
                <div key={lbl} className="p-2.5 rounded-xl bg-[#F3F6F4] dark:bg-[#13221B]">
                  <div className="text-[10px] text-[#55695E] dark:text-[#9BB2A5]">{lbl}</div>
                  <div className="text-base font-extrabold font-mono tabular-nums text-[#064E3B] dark:text-emerald-400">
                    {val}
                  </div>
                </div>
              ))}
            </div>

            <div>
              <div className="text-[11px] font-bold mb-1.5">Ringkasan 3 Indikator Mutu Utama (Format 5 Baris)</div>
              <div className="overflow-x-auto border border-[#E6EEE9] dark:border-[#1E3129] rounded-xl">
                <table className="w-full text-[11px]">
                  <thead className="bg-[#F3F6F4] dark:bg-[#13221B] text-[#55695E] dark:text-[#9BB2A5]">
                    <tr>
                      <th className="px-2.5 py-1.5 text-left font-semibold">Indikator</th>
                      <th className="px-2.5 py-1.5 text-right font-semibold">Num / Den</th>
                      <th className="px-2.5 py-1.5 text-right font-semibold">Capaian</th>
                      <th className="px-2.5 py-1.5 text-right font-semibold">Target</th>
                      <th className="px-2.5 py-1.5 text-center font-semibold">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EBF2EE] dark:divide-[#1D2F27] font-mono tabular-nums">
                    {(
                      [
                        ['INM-05 · WTRJ ≤60 mnt', analytics.kpi.wtrjNum, analytics.kpi.wtrjDen, analytics.kpi.wtrjPercent, 80],
                        ['IMU-RJ-02 · Jam Buka Poli', analytics.kpi.jamBukaNum, analytics.kpi.jamBukaDen, analytics.kpi.jamBukaPercent, 100],
                        ['INM-03 · Identifikasi Pasien', analytics.kpi.idNum, analytics.kpi.idDen, analytics.kpi.idPercent, 100],
                      ] as const
                    ).map(([name, n, d, pct, tgt]) => {
                      const ok = pct !== null && pct >= tgt;
                      return (
                        <tr key={name}>
                          <td className="px-2.5 py-1.5 font-sans font-medium">{name}</td>
                          <td className="px-2.5 py-1.5 text-right">
                            {n} / {d}
                          </td>
                          <td className="px-2.5 py-1.5 text-right font-bold">{fmtPct(pct)}</td>
                          <td className="px-2.5 py-1.5 text-right">{tgt === 80 ? '≥80%' : '100%'}</td>
                          <td
                            className={`px-2.5 py-1.5 text-center font-sans font-bold ${
                              pct === null
                                ? 'text-slate-500'
                                : ok
                                  ? 'text-sky-600 dark:text-sky-400'
                                  : 'text-rose-600 dark:text-rose-400'
                            }`}
                          >
                            {pct === null ? 'TDD' : ok ? 'TERCAPAI' : 'EVALUASI'}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>

            <div>
              <div className="text-[11px] font-bold mb-1.5">Perbandingan Kinerja Poliklinik</div>
              <div className="overflow-x-auto border border-[#E6EEE9] dark:border-[#1E3129] rounded-xl">
                <table className="w-full text-[11px]">
                  <thead className="bg-[#F3F6F4] dark:bg-[#13221B] text-[#55695E] dark:text-[#9BB2A5]">
                    <tr>
                      <th className="px-2.5 py-1.5 text-left font-semibold">Poliklinik</th>
                      <th className="px-2.5 py-1.5 text-right font-semibold">Kunj.</th>
                      <th className="px-2.5 py-1.5 text-right font-semibold">WTRJ</th>
                      <th className="px-2.5 py-1.5 text-right font-semibold">Jam Buka</th>
                      <th className="px-2.5 py-1.5 text-right font-semibold">ID INM</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EBF2EE] dark:divide-[#1D2F27] font-mono tabular-nums">
                    {analytics.poliComparison.slice(0, 10).map((p) => (
                      <tr key={p.kodePoli}>
                        <td className="px-2.5 py-1.5 font-sans">{p.namaPoli}</td>
                        <td className="px-2.5 py-1.5 text-right">{p.kunjungan}</td>
                        <td className="px-2.5 py-1.5 text-right">{fmtPct(p.wtrjPercent)}</td>
                        <td className="px-2.5 py-1.5 text-right">{fmtPct(p.jamBukaPercent)}</td>
                        <td className="px-2.5 py-1.5 text-right">{fmtPct(p.idPercent)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {analytics.topDiagnosa.length > 0 && (
              <div>
                <div className="text-[11px] font-bold mb-1.5">5 Besar Diagnosa (ICD-10)</div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-[11px]">
                  {analytics.topDiagnosa.slice(0, 5).map((d, i) => (
                    <div
                      key={d.icd10}
                      className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-[#F8FBF9] dark:bg-[#13221B]"
                    >
                      <span className="truncate">
                        {i + 1}. <strong className="font-mono">{d.icd10}</strong> {d.diagnosa}
                      </span>
                      <span className="font-mono tabular-nums font-bold shrink-0">{d.count}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="rounded-xl bg-[#F8FBF9] dark:bg-[#13221B] border border-[#E6EEE9] dark:border-[#1E3129] p-3">
              <div className="text-[11px] font-bold text-[#064E3B] dark:text-emerald-400">
                Rencana Tindak Lanjut (RTL) / Siklus PDSA
              </div>
              <p className="text-[11px] text-[#55695E] dark:text-[#9BB2A5] mt-1 leading-relaxed">
                {signatories.rtlPdsa || '-'}
              </p>
            </div>

            <div className="grid grid-cols-2 gap-6 pt-3 text-center text-[11px]">
              <div>
                <div>{signatories.jabatanMengetahui || 'Mengetahui,'}</div>
                <div className="h-10" />
                <div className="font-bold underline">{signatories.namaMengetahui || '(....................)'}</div>
                {signatories.nipMengetahui && (
                  <div className="font-mono text-[10px] text-[#55695E] dark:text-[#9BB2A5]">
                    NIP. {signatories.nipMengetahui}
                  </div>
                )}
              </div>
              <div>
                <div>{signatories.jabatanPembuat || 'Pembuat Laporan,'}</div>
                <div className="h-10" />
                <div className="font-bold underline">{signatories.namaPembuat || '(....................)'}</div>
                {signatories.nipPembuat && (
                  <div className="font-mono text-[10px] text-[#55695E] dark:text-[#9BB2A5]">
                    NIP. {signatories.nipPembuat}
                  </div>
                )}
              </div>
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            {/* 16:9 Interactive Slide Stage */}
            <div className="max-w-4xl mx-auto">
              <div className="aspect-video w-full rounded-2xl overflow-hidden border border-[#DCE5DF] dark:border-[#243B31] shadow-sm flex flex-col bg-[#F6FAF7] dark:bg-[#0D1713]">
                {activeSlide === 1 ? (
                  <div className="flex-1 bg-[#064E3B] text-white p-6 sm:p-10 flex flex-col justify-between">
                    <div className="text-[10px] sm:text-xs font-bold tracking-wider text-emerald-200">
                      PEMERINTAH KABUPATEN KARAWANG · DINAS KESEHATAN
                    </div>
                    <div>
                      <div className="text-xl sm:text-3xl font-extrabold leading-tight">
                        Laporan Eksekutif
                        <br />
                        Instalasi Rawat Jalan
                      </div>
                      <div className="text-xs sm:text-base text-emerald-100 mt-2">
                        RSUD Rengasdengklok · {periodLabel}
                      </div>
                    </div>
                    <div className="text-[10px] sm:text-xs font-semibold text-emerald-200 border-t border-emerald-700 pt-2">
                      Selaras Pedoman PMKP 2025 &amp; Zero-PII · Slide 1 / 11
                    </div>
                  </div>
                ) : (
                  <>
                    <div className="bg-[#064E3B] text-white px-5 py-3 flex items-center justify-between gap-2 shrink-0">
                      <div className="text-xs sm:text-sm font-bold truncate">
                        {RAJAL_PPTX_SLIDES_OUTLINE[activeSlide - 1]?.title}
                      </div>
                      <div className="text-[11px] font-mono text-emerald-200 shrink-0">
                        {activeSlide} / 11
                      </div>
                    </div>
                    <div className="flex-1 p-4 sm:p-6 overflow-auto text-[#0F1E17] dark:text-white text-xs">
                      {activeSlide === 2 && (
                        <div className="grid grid-cols-2 gap-3 h-full content-center">
                          {[
                            ['Total Kunjungan', String(analytics.kpi.totalKunjungan), `Baru ${analytics.kpi.pasienBaru} · Lama ${analytics.kpi.pasienLama}`],
                            ['WTRJ ≤60 mnt (INM-05)', fmtPct(analytics.kpi.wtrjPercent), `${analytics.kpi.wtrjNum}/${analytics.kpi.wtrjDen} · Target ≥80%`],
                            ['Jam Buka Tepat', fmtPct(analytics.kpi.jamBukaPercent), `${analytics.kpi.jamBukaNum}/${analytics.kpi.jamBukaDen} hari · Target 100%`],
                            ['Identifikasi INM', fmtPct(analytics.kpi.idPercent), `${analytics.kpi.idNum}/${analytics.kpi.idDen} · Target sampel ${analytics.kpi.idSampleTarget}`],
                          ].map(([l, v, sub]) => (
                            <div key={l} className="rounded-xl bg-white dark:bg-[#111D18] border border-[#DCE5DF] dark:border-[#243B31] p-3 sm:p-4">
                              <div className="text-[10px] font-bold text-[#55695E] dark:text-[#9BB2A5]">{l}</div>
                              <div className="text-lg sm:text-2xl font-extrabold font-mono tabular-nums text-[#064E3B] dark:text-emerald-400 mt-0.5">{v}</div>
                              <div className="text-[10px] text-[#15803D] dark:text-emerald-300 mt-0.5">{sub}</div>
                            </div>
                          ))}
                        </div>
                      )}
                      {activeSlide === 3 && (
                        <div className="space-y-2">
                          <div className="text-[11px] font-semibold text-[#55695E] dark:text-[#9BB2A5]">
                            Matriks Kunjungan Baru vs Lama Tahun {analytics.year}
                          </div>
                          <div className="grid grid-cols-6 sm:grid-cols-12 gap-1.5 pt-2">
                            {analytics.monthlyMatrix.map((m) => (
                              <div key={m.month} className="rounded-lg bg-white dark:bg-[#111D18] border border-[#DCE5DF] dark:border-[#243B31] p-1.5 text-center font-mono tabular-nums">
                                <div className="text-[9px] font-sans font-bold text-[#55695E] dark:text-[#9BB2A5]">{m.label}</div>
                                <div className="text-xs font-extrabold text-[#064E3B] dark:text-emerald-400">{m.kunjungan}</div>
                                <div className="text-[8px] text-[#55695E] dark:text-[#9BB2A5]">{m.pasienBaru}/{m.pasienLama}</div>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                      {activeSlide === 4 && (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 h-full content-start">
                          <div className="rounded-xl bg-white dark:bg-[#111D18] border border-[#DCE5DF] dark:border-[#243B31] p-3">
                            <div className="text-[11px] font-bold mb-1.5">Tren WTRJ ≤60 mnt (%)</div>
                            <div className="grid grid-cols-4 gap-1 font-mono tabular-nums text-[10px]">
                              {analytics.monthlyMatrix.map((m) => (
                                <div key={m.month} className="px-1.5 py-1 rounded bg-[#F3F6F4] dark:bg-[#0D1813] flex justify-between">
                                  <span>{m.label}</span>
                                  <strong>{m.wtrjPercent === null ? '-' : `${m.wtrjPercent.toFixed(0)}%`}</strong>
                                </div>
                              ))}
                            </div>
                          </div>
                          <div className="rounded-xl bg-white dark:bg-[#111D18] border border-[#DCE5DF] dark:border-[#243B31] p-3">
                            <div className="text-[11px] font-bold mb-1.5">Penyebab Tunggu &gt;60 mnt</div>
                            <div className="space-y-1 text-[10px]">
                              {analytics.penyebabLamaBreakdown.length === 0 ? (
                                <div className="text-[#55695E]">Tidak ada keterlambatan tercatat.</div>
                              ) : (
                                analytics.penyebabLamaBreakdown.slice(0, 6).map((b) => (
                                  <div key={b.label} className="flex justify-between gap-2 border-b border-[#EBF2EE] dark:border-[#1D2F27] pb-0.5">
                                    <span className="truncate">{b.label}</span>
                                    <span className="font-mono font-bold">{b.count}</span>
                                  </div>
                                ))
                              )}
                            </div>
                          </div>
                        </div>
                      )}
                      {activeSlide === 5 && (
                        <div className="overflow-x-auto bg-white dark:bg-[#111D18] border border-[#DCE5DF] dark:border-[#243B31] rounded-xl">
                          <table className="w-full text-[10px]">
                            <thead className="bg-[#064E3B] text-white">
                              <tr>
                                <th className="px-2 py-1.5 text-left">Poliklinik</th>
                                <th className="px-2 py-1.5 text-right">Jam Buka %</th>
                                <th className="px-2 py-1.5 text-right">Rata WTRJ</th>
                                <th className="px-2 py-1.5 text-right">Kunjungan</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-[#EBF2EE] dark:divide-[#1D2F27] font-mono tabular-nums">
                              {analytics.poliComparison.slice(0, 9).map((p) => (
                                <tr key={p.kodePoli}>
                                  <td className="px-2 py-1 font-sans">{p.namaPoli}</td>
                                  <td className="px-2 py-1 text-right">{fmtPct(p.jamBukaPercent)}</td>
                                  <td className="px-2 py-1 text-right">{p.avgWtrj === null ? '-' : `${p.avgWtrj.toFixed(1)} mnt`}</td>
                                  <td className="px-2 py-1 text-right">{p.kunjungan}</td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      )}
                      {activeSlide === 6 && (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <div className="rounded-xl bg-white dark:bg-[#111D18] border border-[#DCE5DF] dark:border-[#243B31] p-3 space-y-1.5">
                            <div className="text-[11px] font-bold">Ringkasan INM-03</div>
                            <div className="text-xl font-extrabold font-mono text-[#064E3B] dark:text-emerald-400">
                              {fmtPct(analytics.kpi.idPercent)}
                            </div>
                            <div className="text-[10px] text-[#55695E] dark:text-[#9BB2A5]">
                              {analytics.kpi.idNum}/{analytics.kpi.idDen} patuh · Target sampel {analytics.kpi.idSampleTarget}
                            </div>
                          </div>
                          <div className="rounded-xl bg-white dark:bg-[#111D18] border border-[#DCE5DF] dark:border-[#243B31] p-3 space-y-1 text-[10px]">
                            <div className="text-[11px] font-bold mb-1">Komponen Tidak Patuh</div>
                            <div className="flex justify-between"><span>Tanya Nama</span><strong>{analytics.identifikasiKomponenGagal.tanyaNama}</strong></div>
                            <div className="flex justify-between"><span>Tanya Tgl Lahir</span><strong>{analytics.identifikasiKomponenGagal.tanyaTglLahir}</strong></div>
                            <div className="flex justify-between"><span>Verbal</span><strong>{analytics.identifikasiKomponenGagal.verbal}</strong></div>
                            <div className="flex justify-between"><span>Visual</span><strong>{analytics.identifikasiKomponenGagal.visual}</strong></div>
                          </div>
                        </div>
                      )}
                      {activeSlide === 7 && (
                        <div className="overflow-x-auto bg-white dark:bg-[#111D18] border border-[#DCE5DF] dark:border-[#243B31] rounded-xl">
                          <table className="w-full text-[10px]">
                            <thead className="bg-[#064E3B] text-white">
                              <tr>
                                <th className="px-2 py-1.5 text-left">Poliklinik</th>
                                <th className="px-2 py-1.5 text-right">Kunj.</th>
                                <th className="px-2 py-1.5 text-right">WTRJ</th>
                                <th className="px-2 py-1.5 text-right">Buka</th>
                                <th className="px-2 py-1.5 text-right">ID</th>
                                <th className="px-2 py-1.5 text-right">RME</th>
                                <th className="px-2 py-1.5 text-right">Jatuh</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-[#EBF2EE] dark:divide-[#1D2F27] font-mono tabular-nums">
                              {analytics.poliComparison.slice(0, 9).map((p) => (
                                <tr key={p.kodePoli}>
                                  <td className="px-2 py-1 font-sans truncate max-w-[140px]">{p.namaPoli}</td>
                                  <td className="px-2 py-1 text-right">{p.kunjungan}</td>
                                  <td className="px-2 py-1 text-right">{fmtPct(p.wtrjPercent)}</td>
                                  <td className="px-2 py-1 text-right">{fmtPct(p.jamBukaPercent)}</td>
                                  <td className="px-2 py-1 text-right">{fmtPct(p.idPercent)}</td>
                                  <td className="px-2 py-1 text-right">{fmtPct(p.rmePercent)}</td>
                                  <td className="px-2 py-1 text-right">{fmtPct(p.jatuhPercent)}</td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      )}
                      {activeSlide === 8 && (
                        <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
                          <div className="sm:col-span-8 rounded-xl bg-white dark:bg-[#111D18] border border-[#DCE5DF] dark:border-[#243B31] p-2.5 text-[10px] space-y-1">
                            <div className="text-[11px] font-bold mb-1">10 Besar Diagnosa (ICD-10)</div>
                            {analytics.topDiagnosa.slice(0, 7).map((d) => (
                              <div key={d.icd10} className="flex justify-between gap-2 border-b border-[#EBF2EE] dark:border-[#1D2F27] pb-0.5">
                                <span className="truncate"><strong className="font-mono">{d.icd10}</strong> — {d.diagnosa}</span>
                                <span className="font-mono font-bold">{d.count}</span>
                              </div>
                            ))}
                          </div>
                          <div className="sm:col-span-4 rounded-xl bg-white dark:bg-[#111D18] border border-[#DCE5DF] dark:border-[#243B31] p-2.5 text-[10px] space-y-1">
                            <div className="text-[11px] font-bold mb-1">Jaminan</div>
                            {analytics.jaminanBreakdown.slice(0, 6).map((j) => (
                              <div key={j.label} className="flex justify-between gap-2">
                                <span className="truncate">{j.label}</span>
                                <span className="font-mono font-bold">{j.count}</span>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                      {activeSlide === 9 && (
                        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 h-full content-center">
                          {[
                            ['Kelengkapan RME 24J', fmtPct(analytics.clinicalStrip.rmeLengkapPercent)],
                            ['Asesmen Risiko Jatuh', fmtPct(analytics.clinicalStrip.risikoJatuhPercent)],
                            ['Order Penunjang', String(analytics.clinicalStrip.penunjangOrderCount)],
                            ['Rujuk Inap (SPRI)', String(analytics.clinicalStrip.rujukInapCount)],
                            ['Rujuk Balik (PRB)', String(analytics.clinicalStrip.rujukBalikCount)],
                            ['Kunjungan Batal', String(analytics.clinicalStrip.batalCount)],
                          ].map(([l, v]) => (
                            <div key={l} className="rounded-xl bg-white dark:bg-[#111D18] border border-[#DCE5DF] dark:border-[#243B31] p-3">
                              <div className="text-[10px] text-[#55695E] dark:text-[#9BB2A5]">{l}</div>
                              <div className="text-lg font-extrabold font-mono tabular-nums text-[#064E3B] dark:text-emerald-400 mt-0.5">{v}</div>
                            </div>
                          ))}
                        </div>
                      )}
                      {activeSlide === 10 && (
                        <div className="space-y-2">
                          <div className="text-[11px] font-semibold text-[#55695E] dark:text-[#9BB2A5]">
                            Rata-rata IKM: <strong className="font-mono text-[#064E3B] dark:text-emerald-400">{analytics.ikmAvg === null ? '-' : analytics.ikmAvg.toFixed(2)}</strong> · Target 76,61
                          </div>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                            {analytics.skpSummary.map((s) => (
                              <div key={s.subKategori} className="rounded-xl bg-white dark:bg-[#111D18] border border-[#DCE5DF] dark:border-[#243B31] p-2.5 flex items-center justify-between gap-2 text-[10px]">
                                <span className="truncate"><strong>{s.subKategori}</strong> · {s.label}</span>
                                <span className="font-mono font-bold shrink-0">{fmtPct(s.percent)}</span>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                      {activeSlide === 11 && (
                        <div className="flex flex-col justify-between h-full gap-3">
                          <div className="rounded-xl bg-white dark:bg-[#111D18] border border-[#DCE5DF] dark:border-[#243B31] p-3">
                            <div className="text-[11px] font-bold text-[#064E3B] dark:text-emerald-400">
                              Rencana Tindak Lanjut (RTL) / PDSA
                            </div>
                            <p className="text-[11px] text-[#55695E] dark:text-[#9BB2A5] mt-1 leading-relaxed">
                              {signatories.rtlPdsa || '-'}
                            </p>
                          </div>
                          <div className="grid grid-cols-2 gap-4 text-center text-[10px] pt-2">
                            <div>
                              <div>{signatories.jabatanMengetahui}</div>
                              <div className="font-bold mt-6 underline">{signatories.namaMengetahui || '(....................)'}</div>
                            </div>
                            <div>
                              <div>{signatories.jabatanPembuat}</div>
                              <div className="font-bold mt-6 underline">{signatories.namaPembuat || '(....................)'}</div>
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                    <div className="px-5 py-1.5 bg-[#EBF2EE] dark:bg-[#13221B] text-[10px] text-[#55695E] dark:text-[#9BB2A5] shrink-0">
                      RSUD Rengasdengklok · {periodLabel} · {RAJAL_PPTX_SLIDES_OUTLINE[activeSlide - 1]?.focus}
                    </div>
                  </>
                )}
              </div>
            </div>

            {/* Slide Controls */}
            <div className="flex flex-wrap items-center justify-center gap-1.5">
              <button
                type="button"
                onClick={() => setActiveSlide((s) => Math.max(1, s - 1))}
                disabled={activeSlide <= 1}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-[#DCE5DF] dark:border-[#243B31] text-xs font-semibold disabled:opacity-40 cursor-pointer"
              >
                <ChevronLeft className="w-3.5 h-3.5" /> Sebelumnya
              </button>
              {RAJAL_PPTX_SLIDES_OUTLINE.map((s) => (
                <button
                  key={s.slide}
                  type="button"
                  onClick={() => setActiveSlide(s.slide)}
                  className={`w-7 h-7 rounded-lg text-[11px] font-mono font-bold transition-colors cursor-pointer ${
                    activeSlide === s.slide
                      ? 'bg-[#15803D] text-white'
                      : 'bg-[#F3F6F4] dark:bg-[#0D1813] text-[#55695E] dark:text-[#9BB2A5] hover:text-[#0F1E17] dark:hover:text-white'
                  }`}
                >
                  {s.slide}
                </button>
              ))}
              <button
                type="button"
                onClick={() => setActiveSlide((s) => Math.min(11, s + 1))}
                disabled={activeSlide >= 11}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-[#DCE5DF] dark:border-[#243B31] text-xs font-semibold disabled:opacity-40 cursor-pointer"
              >
                Berikutnya <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Report Export History */}
      <div className="rounded-2xl bg-white dark:bg-[#111D18] border border-[#DCE5DF] dark:border-[#243B31] overflow-hidden">
        <div className="px-4 py-3 border-b border-[#E6EEE9] dark:border-[#1E3129]">
          <h3 className="text-sm font-bold text-[#0F1E17] dark:text-white flex items-center gap-2">
            <FileText className="w-4 h-4 text-[#15803D] dark:text-emerald-400" />
            Riwayat Unduhan Laporan
          </h3>
        </div>
        <div className="divide-y divide-[#EBF2EE] dark:divide-[#1D2F27]">
          {reportHistory.length === 0 ? (
            <div className="px-4 py-6 text-center text-xs text-[#55695E] dark:text-[#9BB2A5]">
              Belum ada riwayat unduhan PDF/PPTX.
            </div>
          ) : (
            reportHistory.map((r) => (
              <div key={r.id} className="px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                <div>
                  <div className="font-semibold text-[#0F1E17] dark:text-white">{r.judul}</div>
                  <div className="text-[11px] text-[#55695E] dark:text-[#9BB2A5]">{r.uraian}</div>
                </div>
                <div className="text-right font-mono tabular-nums text-[11px] text-[#55695E] dark:text-[#9BB2A5]">
                  <div>{formatDmy(r.tanggal)}</div>
                  <div>{r.pic || r.createdBy}</div>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}

/* ============================================================================
 * Master Poliklinik & Referensi Tab
 * ============================================================================ */

const REF_CATEGORIES: Array<{ key: RajalRefCategory; label: string }> = [
  { key: 'DPJP', label: 'DPJP' },
  { key: 'ICD10', label: 'ICD-10' },
  { key: 'JAMINAN', label: 'Jaminan' },
  { key: 'CARA_DAFTAR', label: 'Cara Daftar' },
  { key: 'DISPOSISI', label: 'Disposisi' },
  { key: 'PENYEBAB_LAMA', label: 'Penyebab Lama' },
  { key: 'MOMEN_ID', label: 'Momen ID INM' },
  { key: 'PROFESI', label: 'Profesi' },
  { key: 'TARGET_MUTU', label: 'Target Mutu' },
];

export function RajalMasterPanel({
  polis,
  references,
  onAddPoli,
  onEditPoli,
  onDeletePoli,
  onDeleteRef,
  onRefresh,
  onToast,
}: {
  polis: RajalPoli[];
  references: RajalRefItem[];
  onAddPoli: () => void;
  onEditPoli: (poli: RajalPoli) => void;
  onDeletePoli: (poli: RajalPoli) => void;
  onDeleteRef: (ref: RajalRefItem) => void;
  onRefresh: () => void;
  onToast: (msg: string, type?: 'success' | 'error' | 'info') => void;
}) {
  const [activeRefCat, setActiveRefCat] = useState<RajalRefCategory>('DPJP');
  const [kode, setKode] = useState('');
  const [label, setLabel] = useState('');
  const [extra, setExtra] = useState('');
  const [saving, setSaving] = useState(false);

  const visibleRefs = useMemo(
    () => references.filter((r) => r.kategori === activeRefCat),
    [references, activeRefCat]
  );

  const dpjpCount = useMemo(() => references.filter((r) => r.kategori === 'DPJP').length, [references]);
  const icdCount = useMemo(() => references.filter((r) => r.kategori === 'ICD10').length, [references]);
  const otherRefCount = useMemo(
    () => references.filter((r) => r.kategori !== 'DPJP' && r.kategori !== 'ICD10').length,
    [references]
  );

  const handleAddRef = async (e: FormEvent) => {
    e.preventDefault();
    if (!kode.trim() || !label.trim()) {
      onToast('Kode dan label referensi wajib diisi.', 'error');
      return;
    }
    setSaving(true);
    try {
      await apiFetch('/api/rajal/master/references', {
        method: 'POST',
        body: JSON.stringify({
          kategori: activeRefCat,
          kode: kode.trim(),
          label: label.trim(),
          extra: extra.trim(),
          statusAktif: true,
        }),
      });
      setKode('');
      setLabel('');
      setExtra('');
      onToast('Referensi baru berhasil ditambahkan.', 'success');
      onRefresh();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Gagal menambah referensi.', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* 4 Master Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[
          ['Master Poliklinik', polis.length, `${polis.filter((p) => p.isKlinis).length} klinis · ${polis.filter((p) => p.statusAktif).length} aktif`],
          ['Dokter DPJP', dpjpCount, 'Referensi dropdown kunjungan'],
          ['Kode ICD-10', icdCount, 'Referensi diagnosa utama'],
          ['Referensi Lainnya', otherRefCount, 'Jaminan, momen, profesi, target'],
        ].map(([title, count, sub]) => (
          <div
            key={String(title)}
            className="rounded-2xl bg-white dark:bg-[#111D18] border border-[#DCE5DF] dark:border-[#243B31] p-4"
          >
            <div className="text-[11px] font-semibold text-[#55695E] dark:text-[#9BB2A5]">{title}</div>
            <div className="text-2xl font-extrabold font-mono tabular-nums text-[#0F1E17] dark:text-white mt-1">
              {count}
            </div>
            <div className="text-[11px] text-[#15803D] dark:text-emerald-400 mt-0.5">{sub}</div>
          </div>
        ))}
      </div>

      {/* Master Poliklinik Table */}
      <div className="rounded-2xl bg-white dark:bg-[#111D18] border border-[#DCE5DF] dark:border-[#243B31] overflow-hidden">
        <div className="px-4 py-3 border-b border-[#E6EEE9] dark:border-[#1E3129] flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold text-[#0F1E17] dark:text-white">
              Master Unit Layanan Rawat Jalan ({polis.length} Unit)
            </h3>
            <p className="text-[11px] text-[#55695E] dark:text-[#9BB2A5]">
              Jadwal standar menjadi acuan ketepatan jam buka poli dan layar informasi TV
            </p>
          </div>
          <button
            type="button"
            onClick={onAddPoli}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#15803D] hover:bg-[#166534] text-white text-xs font-bold cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" /> Tambah Unit
          </button>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="bg-[#F3F6F4] dark:bg-[#0D1813] text-[#55695E] dark:text-[#9BB2A5] text-left">
                <th className="px-3 py-2.5 font-semibold">Kode</th>
                <th className="px-3 py-2.5 font-semibold">Nama Unit / Poliklinik</th>
                <th className="px-3 py-2.5 font-semibold">Lokasi</th>
                <th className="px-3 py-2.5 font-semibold">Jam Standar</th>
                <th className="px-3 py-2.5 font-semibold">DPJP Utama</th>
                <th className="px-3 py-2.5 font-semibold text-right">Kuota</th>
                <th className="px-3 py-2.5 font-semibold">Status</th>
                <th className="px-3 py-2.5 font-semibold text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EBF2EE] dark:divide-[#1D2F27]">
              {polis.map((p) => (
                <tr key={p.kodePoli} className="hover:bg-[#F8FBF9] dark:hover:bg-[#15241E]">
                  <td className="px-3 py-2.5 font-mono font-bold text-[#0F1E17] dark:text-white whitespace-nowrap">
                    {p.kodePoli}
                  </td>
                  <td className="px-3 py-2.5 font-semibold text-[#0F1E17] dark:text-white">
                    {p.namaPoli}
                  </td>
                  <td className="px-3 py-2.5 text-[#55695E] dark:text-[#9BB2A5] whitespace-nowrap">
                    {p.lokasi}
                  </td>
                  <td className="px-3 py-2.5 font-mono tabular-nums text-[#0F1E17] dark:text-white whitespace-nowrap">
                    {p.jamBukaStd} – {p.jamTutupStd}
                  </td>
                  <td className="px-3 py-2.5 text-[#55695E] dark:text-[#9BB2A5]">{p.dpjpUtama}</td>
                  <td className="px-3 py-2.5 text-right font-mono tabular-nums text-[#0F1E17] dark:text-white">
                    {p.kuotaHarian}
                  </td>
                  <td
                    className={`px-3 py-2.5 font-semibold whitespace-nowrap ${
                      p.statusAktif ? 'text-[#15803D] dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'
                    }`}
                  >
                    {p.statusAktif ? 'Aktif' : 'Nonaktif'}
                  </td>
                  <td className="px-3 py-2.5 text-right whitespace-nowrap">
                    <div className="inline-flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => onEditPoli(p)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[#DCE5DF] dark:border-[#243B31] text-xs font-semibold hover:bg-[#EBF2EE] dark:hover:bg-[#1E3129] cursor-pointer"
                      >
                        <Pencil className="w-3 h-3" /> Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeletePoli(p)}
                        aria-label={`Hapus ${p.namaPoli}`}
                        className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/50 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Reference CRUD */}
      <div className="rounded-2xl bg-white dark:bg-[#111D18] border border-[#DCE5DF] dark:border-[#243B31] p-4 space-y-4">
        <div>
          <h3 className="text-sm font-bold text-[#0F1E17] dark:text-white">Master Referensi Rawat Jalan</h3>
          <p className="text-[11px] text-[#55695E] dark:text-[#9BB2A5]">
            Kelola opsi dropdown formulir kunjungan, observasi identifikasi, dan target mutu
          </p>
        </div>

        <div className="flex flex-wrap gap-1.5 border-b border-[#E6EEE9] dark:border-[#1E3129] pb-3">
          {REF_CATEGORIES.map((c) => (
            <button
              key={c.key}
              type="button"
              onClick={() => setActiveRefCat(c.key)}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                activeRefCat === c.key
                  ? 'bg-[#064E3B] text-white'
                  : 'bg-[#F3F6F4] dark:bg-[#0D1813] text-[#55695E] dark:text-[#9BB2A5] hover:text-[#0F1E17] dark:hover:text-white'
              }`}
            >
              {c.label}
            </button>
          ))}
        </div>

        <form onSubmit={handleAddRef} className="grid grid-cols-1 md:grid-cols-12 gap-2">
          <input
            className={`${INPUT_CLS} md:col-span-2`}
            value={kode}
            onChange={(e) => setKode(e.target.value)}
            placeholder="Kode (mis. J06.9)"
            required
          />
          <input
            className={`${INPUT_CLS} md:col-span-5`}
            value={label}
            onChange={(e) => setLabel(e.target.value)}
            placeholder="Label / Nama Referensi"
            required
          />
          <input
            className={`${INPUT_CLS} md:col-span-3`}
            value={extra}
            onChange={(e) => setExtra(e.target.value)}
            placeholder="Keterangan / Kode Poli (opsional)"
          />
          <button
            type="submit"
            disabled={saving}
            className="md:col-span-2 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-[#15803D] hover:bg-[#166534] disabled:opacity-60 text-white text-xs font-bold cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" /> Tambah
          </button>
        </form>

        <div className="overflow-x-auto max-h-80 overflow-y-auto border border-[#E6EEE9] dark:border-[#1E3129] rounded-xl">
          <table className="w-full text-xs">
            <thead className="sticky top-0 bg-[#F3F6F4] dark:bg-[#0D1813] text-[#55695E] dark:text-[#9BB2A5] text-left">
              <tr>
                <th className="px-3 py-2 font-semibold">Kode</th>
                <th className="px-3 py-2 font-semibold">Label</th>
                <th className="px-3 py-2 font-semibold">Info Tambahan</th>
                <th className="px-3 py-2 font-semibold text-right">Hapus</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EBF2EE] dark:divide-[#1D2F27]">
              {visibleRefs.length === 0 ? (
                <tr>
                  <td colSpan={4} className="px-3 py-6 text-center text-[#55695E] dark:text-[#9BB2A5]">
                    Belum ada referensi pada kategori ini.
                  </td>
                </tr>
              ) : (
                visibleRefs.map((r) => (
                  <tr key={r.id} className="hover:bg-[#F8FBF9] dark:hover:bg-[#15241E]">
                    <td className="px-3 py-2 font-mono font-bold text-[#0F1E17] dark:text-white whitespace-nowrap">
                      {r.kode}
                    </td>
                    <td className="px-3 py-2 text-[#0F1E17] dark:text-white">{r.label}</td>
                    <td className="px-3 py-2 text-[#55695E] dark:text-[#9BB2A5]">{r.extra || '-'}</td>
                    <td className="px-3 py-2 text-right">
                      <button
                        type="button"
                        onClick={() => onDeleteRef(r)}
                        aria-label={`Hapus ${r.label}`}
                        className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/50 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
