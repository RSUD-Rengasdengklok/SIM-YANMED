import React, { useEffect, useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, FileDown, Presentation, RotateCcw } from 'lucide-react';
import {
  buildPonekAutoNarasiRtl,
  buildPonekShiftMatrices,
  computePonekAnalytics,
  getPonekScopeLabel,
  getPonekWibToday,
  PONEK_DEFAULT_SIGNATORIES,
  PONEK_MONTH_NAMES,
  PonekPeriodeTipe,
  PonekReportSignatories,
  PonekScopeMode,
  PonekStateBundle,
} from '../shared/ponek';
import { exportPonekOfficialPdf, exportPonekPptx12Slides } from '../lib/ponekExports';

const SIGNERS_STORAGE_KEY = 'sim_yanmed_ponek_report_signers_v1';

interface PonekReportPanelProps {
  state: PonekStateBundle;
  onToast: (msg: string, tone?: 'success' | 'error' | 'info') => void;
}

export function PonekReportPanel({ state, onToast }: PonekReportPanelProps) {
  const today = getPonekWibToday();
  const [cakupan, setCakupan] = useState<PonekScopeMode>('GABUNGAN');
  const [tipePeriode, setTipePeriode] = useState<PonekPeriodeTipe>('BULANAN');
  const [tahun, setTahun] = useState(Number(today.slice(0, 4)));
  const [bulan, setBulan] = useState(Number(today.slice(5, 7)));
  const [triwulan, setTriwulan] = useState<'Q1' | 'Q2' | 'Q3' | 'Q4'>(`Q${Math.ceil(Number(today.slice(5, 7)) / 3)}` as 'Q1' | 'Q2' | 'Q3' | 'Q4');
  const [slideIdx, setSlideIdx] = useState(0);
  const [exportingPptx, setExportingPptx] = useState(false);

  const [signers, setSigners] = useState<PonekReportSignatories>(() => {
    try {
      const raw = localStorage.getItem(SIGNERS_STORAGE_KEY);
      if (raw) return { ...PONEK_DEFAULT_SIGNATORIES, ...(JSON.parse(raw) as Partial<PonekReportSignatories>) };
    } catch {
      // ignore
    }
    return { ...PONEK_DEFAULT_SIGNATORIES };
  });

  useEffect(() => {
    try {
      localStorage.setItem(SIGNERS_STORAGE_KEY, JSON.stringify(signers));
    } catch {
      // ignore
    }
  }, [signers]);

  const analytics = useMemo(
    () => computePonekAnalytics(state, { cakupan, tipePeriode, tahun, bulan, triwulan }),
    [state, cakupan, tipePeriode, tahun, bulan, triwulan]
  );
  const shiftMatrices = useMemo(() => buildPonekShiftMatrices(state, tahun, bulan), [state, tahun, bulan]);
  const rtlEffective = signers.catatanRtl.trim() || buildPonekAutoNarasiRtl(analytics);
  const i8 = analytics.indikator8;

  const fmtEv = (ev: { status: string; capaian: number | null; num: number; denum: number }) =>
    ev.status === 'TDD' || ev.capaian === null ? 'TDD' : `${ev.capaian.toFixed(1)}% (${ev.num}/${ev.denum})`;

  const slides = useMemo(
    () => [
      { title: 'Cover Laporan', body: `${getPonekScopeLabel(cakupan)} · ${analytics.meta.labelPeriode} · ${signers.namaKetua}` },
      { title: '01. Profil SDM & Sertifikasi PONEK', body: `SPM 7 Kompetensi Terlatih: ${fmtEv(i8.m7_timTerlatih)} · 3 Sp.OG, 2 Sp.A, 1 Sp.An (dr. Muhammad Husain, Sp.An), 2 Dokter Umum, 2 Perawat PONEK.` },
      { title: '02. Utilitas IGD Kebidanan / PONEK', body: `Kunjungan: ${analytics.summary.totalPonek} · Transfer VK: ${analytics.summary.totalTransferVk} · Merah: ${analytics.triasePonek.Merah} · Kuning: ${analytics.triasePonek.Kuning} · Hijau: ${analytics.triasePonek.Hijau}` },
      { title: '03. Utilitas Kamar Bersalin (VK)', body: `Kunjungan VK: ${analytics.summary.totalVk} · Persalinan Definitif: ${analytics.summary.totalPersalinan} · SC Rate (SPM 5): ${fmtEv(i8.m5_scRate)}` },
      { title: '04. Register Kelahiran & Luaran Bayi', body: `Total Bayi: ${analytics.summary.luaranBayi.totalBayi} · Hidup Bugar: ${analytics.summary.luaranBayi.hidupBugar} · Asfiksia: ${analytics.summary.luaranBayi.asfiksia} · BBLR/BBLSR: ${analytics.summary.luaranBayi.bblr + analytics.summary.luaranBayi.bblsr}` },
      { title: '05. Jejaring Rujukan & Top ICD-10', body: `Rujukan teratas: ${analytics.topRujukan[0]?.nama || '-'} (${analytics.topRujukan[0]?.jumlah || 0}) · ICD-10 teratas: ${analytics.topIcd10[0]?.diagnosis || '-'}` },
      { title: '06. INM SC Emergensi ≤ 30 Menit', body: `Capaian INM/IMU 1: ${fmtEv(i8.m1_scCito)} · Target Nasional INM-04 ≥80%` },
      { title: '07. IMU PEB/Eklamsia & Response Time ≤ 5 mnt', body: `PEB SPO: ${fmtEv(i8.m2_pebSpo)} · Response Time ≤5 mnt: ${fmtEv(i8.m3_respTime)}` },
      { title: '08. SPM Persalinan, Asuhan VK, IMD & KB', body: `Asuhan VK: ${fmtEv(i8.m6_asuhanVk)} · IMD 1 Jam: ${fmtEv(i8.m6_imd)} · KB Pasca Salin: ${fmtEv(i8.m8_kb)} · IKM: ${fmtEv(i8.m8_kepuasan)}` },
      { title: '09. Kesiapan Kit PONEK & 6 SKP', body: analytics.skp6.map((s) => `${s.kode}: ${fmtEv(s.res)}`).join(' · ') },
      { title: '10. Matriks Kepatuhan 3 Shift Terpisah', body: `IGD PONEK: ${shiftMatrices.ponek.persen.toFixed(1)}% · Kamar Bersalin VK: ${shiftMatrices.vk.persen.toFixed(1)}%` },
      { title: '11. Kendala, Code Green Drill & RTL PDSA', body: rtlEffective },
    ],
    [analytics, cakupan, i8, rtlEffective, shiftMatrices, signers.namaKetua]
  );

  const isVk = cakupan === 'VK_BERSALIN';

  return (
    <div className="space-y-5">
      <div className="rounded-xl bg-white dark:bg-[#111C17] border border-slate-200 dark:border-[#1E3328] p-4 space-y-4 text-xs">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
          <div>
            <h4 className="text-sm font-bold text-slate-900 dark:text-white">
              Generator Laporan Resmi (PDF Berkop RSUD &amp; PPTX 12 Slide)
            </h4>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              3 mode cakupan · Bebas PII (tanpa nama/RM/NIK pasien) · Penanda tangan tersimpan otomatis
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                exportPonekOfficialPdf(analytics, signers, shiftMatrices, rtlEffective);
                onToast('PDF Laporan Resmi berhasil diunduh.', 'success');
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg font-semibold bg-emerald-600 hover:bg-emerald-700 text-white whitespace-nowrap shrink-0 cursor-pointer"
            >
              <FileDown className="w-3.5 h-3.5" />
              Unduh PDF Berkop
            </button>
            <button
              type="button"
              disabled={exportingPptx}
              onClick={async () => {
                setExportingPptx(true);
                try {
                  await exportPonekPptx12Slides(analytics, signers, shiftMatrices, rtlEffective);
                  onToast('Presentasi PPTX 12 Slide berhasil diunduh.', 'success');
                } catch (err) {
                  onToast(err instanceof Error ? err.message : 'Gagal membuat PPTX.', 'error');
                } finally {
                  setExportingPptx(false);
                }
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg font-semibold bg-blue-600 hover:bg-blue-700 text-white disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Presentation className="w-3.5 h-3.5" />
              {exportingPptx ? 'Menyusun...' : 'Unduh PPTX 12 Slide'}
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-3 pt-2 border-t border-slate-200 dark:border-[#1E3328]">
          <label className="space-y-1">
            <span className="font-semibold">Mode Cakupan</span>
            <select value={cakupan} onChange={(e) => setCakupan(e.target.value as PonekScopeMode)} className="w-full h-9 px-2.5 rounded-lg border border-slate-200 dark:border-[#243B30] bg-white dark:bg-[#13201A]">
              <option value="GABUNGAN">Gabungan (PONEK + VK)</option>
              <option value="IGD_PONEK">IGD Kebidanan / PONEK saja</option>
              <option value="VK_BERSALIN">Kamar Bersalin (VK) saja</option>
            </select>
          </label>
          <label className="space-y-1">
            <span className="font-semibold">Tipe Periode</span>
            <select value={tipePeriode} onChange={(e) => setTipePeriode(e.target.value as PonekPeriodeTipe)} className="w-full h-9 px-2.5 rounded-lg border border-slate-200 dark:border-[#243B30] bg-white dark:bg-[#13201A]">
              <option value="BULANAN">Bulanan</option>
              <option value="TRIWULAN">Triwulanan</option>
              <option value="TAHUNAN">Tahunan</option>
            </select>
          </label>
          {tipePeriode === 'BULANAN' ? (
            <label className="space-y-1">
              <span className="font-semibold">Bulan</span>
              <select value={bulan} onChange={(e) => setBulan(Number(e.target.value))} className="w-full h-9 px-2.5 rounded-lg border border-slate-200 dark:border-[#243B30] bg-white dark:bg-[#13201A]">
                {PONEK_MONTH_NAMES.map((m, idx) => <option key={m} value={idx + 1}>{m}</option>)}
              </select>
            </label>
          ) : tipePeriode === 'TRIWULAN' ? (
            <label className="space-y-1">
              <span className="font-semibold">Triwulan</span>
              <select value={triwulan} onChange={(e) => setTriwulan(e.target.value as typeof triwulan)} className="w-full h-9 px-2.5 rounded-lg border border-slate-200 dark:border-[#243B30] bg-white dark:bg-[#13201A]">
                <option value="Q1">Q1</option><option value="Q2">Q2</option><option value="Q3">Q3</option><option value="Q4">Q4</option>
              </select>
            </label>
          ) : <div />}
          <label className="space-y-1">
            <span className="font-semibold">Tahun</span>
            <select value={tahun} onChange={(e) => setTahun(Number(e.target.value))} className="w-full h-9 px-2.5 rounded-lg border border-slate-200 dark:border-[#243B30] bg-white dark:bg-[#13201A] font-mono">
              {[tahun - 1, tahun, tahun + 1].map((y) => <option key={y} value={y}>{y}</option>)}
            </select>
          </label>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <label className="space-y-1">
            <span className="font-semibold">Ketua Tim PONEK</span>
            <input value={signers.namaKetua} onChange={(e) => setSigners((p) => ({ ...p, namaKetua: e.target.value }))} className="w-full h-9 px-2.5 rounded-lg border border-slate-200 dark:border-[#243B30] bg-white dark:bg-[#13201A]" />
          </label>
          <label className="space-y-1">
            <span className="font-semibold">Koordinator VK &amp; PONEK</span>
            <input value={signers.namaKoordinator} onChange={(e) => setSigners((p) => ({ ...p, namaKoordinator: e.target.value }))} className="w-full h-9 px-2.5 rounded-lg border border-slate-200 dark:border-[#243B30] bg-white dark:bg-[#13201A]" />
          </label>
          <label className="space-y-1">
            <span className="font-semibold">Mengetahui (Kabid Yankes)</span>
            <input value={signers.namaKabid} onChange={(e) => setSigners((p) => ({ ...p, namaKabid: e.target.value }))} className="w-full h-9 px-2.5 rounded-lg border border-slate-200 dark:border-[#243B30] bg-white dark:bg-[#13201A]" />
          </label>
        </div>

        <div className="space-y-1">
          <div className="flex items-center justify-between">
            <span className="font-semibold">Catatan Evaluasi &amp; RTL PDSA (PDF &amp; Slide 12)</span>
            <button
              type="button"
              onClick={() => setSigners((p) => ({ ...p, catatanRtl: buildPonekAutoNarasiRtl(analytics) }))}
              className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 dark:text-emerald-400 hover:underline cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" />
              Reset Otomatis
            </button>
          </div>
          <textarea
            rows={3}
            value={signers.catatanRtl}
            onChange={(e) => setSigners((p) => ({ ...p, catatanRtl: e.target.value }))}
            placeholder={buildPonekAutoNarasiRtl(analytics)}
            className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-[#243B30] bg-white dark:bg-[#13201A]"
          />
        </div>
      </div>

      {/* Pratinjau Interaktif 12 Slide PPTX */}
      <div className="rounded-xl bg-white dark:bg-[#111C17] border border-slate-200 dark:border-[#1E3328] p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h4 className="text-sm font-bold text-slate-900 dark:text-white">Pratinjau PPTX 12 Slide (16:9)</h4>
          <div className="flex items-center gap-2 text-xs">
            <button
              type="button"
              onClick={() => setSlideIdx((i) => (i - 1 + slides.length) % slides.length)}
              className="p-1.5 rounded-lg border border-slate-200 dark:border-[#243B30] hover:bg-slate-50 dark:hover:bg-[#182720] cursor-pointer"
              aria-label="Slide sebelumnya"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span className="font-mono tabular-nums">Slide {slideIdx + 1} / {slides.length}</span>
            <button
              type="button"
              onClick={() => setSlideIdx((i) => (i + 1) % slides.length)}
              className="p-1.5 rounded-lg border border-slate-200 dark:border-[#243B30] hover:bg-slate-50 dark:hover:bg-[#182720] cursor-pointer"
              aria-label="Slide berikutnya"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className={`rounded-xl overflow-hidden border border-slate-200 dark:border-[#1E3328] aspect-[16/7] min-h-[190px] flex flex-col justify-between p-6 ${isVk ? 'bg-blue-950 text-white' : 'bg-[#064E3B] text-white'}`}>
          <div className="flex items-center justify-between text-[11px] opacity-80">
            <span>UPTD RSUD RENGASDENGKLOK · SIM-PONEK &amp; VK</span>
            <span>{getPonekScopeLabel(cakupan)}</span>
          </div>
          <div className="space-y-2 max-w-3xl">
            <h5 className="text-xl font-bold">{slides[slideIdx]?.title}</h5>
            <p className="text-sm text-emerald-50/90 leading-relaxed">{slides[slideIdx]?.body}</p>
          </div>
          <div className="flex items-center justify-between text-[11px] opacity-75 font-mono">
            <span>{analytics.meta.labelPeriode}</span>
            <span>{slideIdx + 1} / 12</span>
          </div>
        </div>

        <div className="flex flex-wrap gap-1">
          {slides.map((s, idx) => (
            <button
              key={s.title}
              type="button"
              onClick={() => setSlideIdx(idx)}
              className={`w-7 h-7 rounded-md text-[11px] font-mono tabular-nums font-semibold cursor-pointer ${
                idx === slideIdx
                  ? isVk
                    ? 'bg-blue-600 text-white'
                    : 'bg-emerald-600 text-white'
                  : 'bg-slate-100 dark:bg-[#182720] text-slate-600 dark:text-slate-300'
              }`}
            >
              {idx + 1}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
