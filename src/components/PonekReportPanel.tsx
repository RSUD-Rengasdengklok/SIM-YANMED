import { useEffect, useMemo, useState } from 'react';
import type { UserProfile } from '../shared/types';
import {
  computePonekAnalytics,
  getPonekScopeLabel,
  getPonekWibToday,
  PONEK_MONTH_NAMES,
  type PonekMutuEval,
  type PonekPeriodeTipe,
  type PonekReportSignatories,
  type PonekScopeMode,
  type PonekStateBundle,
} from '../shared/ponek';
import { formatDmy, formatIndoDateTime } from '../shared/dateUtils';
import { apiFetch } from '../lib/api';
import type { OfficialSignatoryPair } from '../lib/officialLetterhead';
import {
  OfficialA4KopSurat,
  OfficialA4SignatureBlock,
  OfficialPptxSlideFrame,
  UnitReportWorkspaceShell,
  type UnitReportHistoryRow,
} from './OfficialReportLetterhead';

interface PonekReportPanelProps {
  state: PonekStateBundle;
  user: UserProfile;
  onRefresh: () => void;
  onToast: (msg: string, tone?: 'success' | 'error' | 'info') => void;
}

const INPUT_CLS =
  'w-full px-3 py-1.5 rounded-xl bg-[#F6FAF7] dark:bg-[#0B1410] border border-[#DCE5DF] dark:border-[#243B31] text-xs font-semibold text-[#0F1E17] dark:text-white focus:outline-none focus:border-[#15803D]';
const LABEL_CLS = 'block text-[11px] font-semibold text-[#55695E] dark:text-[#9BB2A5] mb-1';
const STORAGE_KEY = 'ponek_report_signatories_v1';

const SLIDE_TITLES = [
  'Sampul Laporan PONEK & Kamar Bersalin (VK)',
  '01. Profil SDM & Sertifikasi Tim PONEK',
  '02. Utilitas Pintu Utama IGD Kebidanan / PONEK',
  '03. Utilitas Kamar Bersalin (VK)',
  '04. Register Kelahiran & Luaran Bayi',
  '05. Jejaring Rujukan & Top Diagnosis ICD-10',
  '06. Rekap SC Kategori (I/II/III) & Kinerja VK PONEK (7 Butir)',
  '07. Capaian INM Waktu Tanggap SC Emergensi <= 30 Menit',
  '08. IMU PEB/Eklamsia & Response Time <= 5 Menit',
  '09. SPM Persalinan (Kematian Ibu, Asuhan VK, IMD & KB)',
  '10. Kesiapan Kit Emergency PONEK & 6 SKP',
  '11. Kendala Layanan, Code Green Drill & RTL PDSA',
];

function fmtMutu(ev: PonekMutuEval): string {
  if (ev.status === 'TDD' || ev.capaian === null) return 'TDD';
  return `${ev.capaian.toFixed(1)}%`;
}

function fmtStatus(ev: PonekMutuEval): string {
  if (ev.status === 'TDD') return 'TDD';
  return ev.status === 'TERCAPAI' ? 'Tercapai' : 'Evaluasi';
}

function buildAutoRtl(analytics: ReturnType<typeof computePonekAnalytics>): string {
  const s = analytics.summary;
  const i8 = analytics.indikator8;
  return [
    `Total kunjungan IGD PONEK ${s.totalPonek} pasien, transfer ke VK ${s.totalTransferVk} pasien, dan ${s.totalPersalinan} persalinan definitif.`,
    `Capaian INM SC Emergensi <=30 mnt: ${fmtMutu(i8.m1_scCito)} (${i8.m1_scCito.num}/${i8.m1_scCito.denum}); Response Time <=5 mnt: ${fmtMutu(i8.m3_respTime)}.`,
    `Luaran neonatal: ${s.luaranBayi.totalBayi} bayi lahir (${s.luaranBayi.hidupBugar} hidup bugar, ${s.luaranBayi.asfiksia} asfiksia, ${s.luaranBayi.bblr + s.luaranBayi.bblsr} BBLR/BBLSR).`,
    `Kompetensi tim PONEK terlatih: ${fmtMutu(i8.m7_timTerlatih)} (${i8.m7_timTerlatih.num}/${i8.m7_timTerlatih.denum} bidan). Pertahankan audit Code Green Drill dan kesiapan kit emergency setiap shift.`,
  ].join('\n');
}

export function PonekReportPanel({ state, user, onRefresh, onToast }: PonekReportPanelProps) {
  const today = getPonekWibToday();
  const [cakupan, setCakupan] = useState<PonekScopeMode>('GABUNGAN');
  const [tipePeriode, setTipePeriode] = useState<PonekPeriodeTipe>('BULANAN');
  const [tahun, setTahun] = useState(Number(today.slice(0, 4)));
  const [bulan, setBulan] = useState(Number(today.slice(5, 7)));
  const [triwulan, setTriwulan] = useState<'Q1' | 'Q2' | 'Q3' | 'Q4'>(
    `Q${Math.min(4, Math.max(1, Math.ceil(Number(today.slice(5, 7)) / 3)))}` as 'Q1' | 'Q2' | 'Q3' | 'Q4'
  );
  const [previewMode, setPreviewMode] = useState<'pdf' | 'pptx'>('pdf');
  const [slideIndex, setSlideIndex] = useState(1);
  const [downloading, setDownloading] = useState<'PDF' | 'PPTX' | 'XLSX' | null>(null);

  const analytics = useMemo(
    () => computePonekAnalytics(state, { cakupan, tipePeriode, tahun, bulan, triwulan }),
    [state, cakupan, tipePeriode, tahun, bulan, triwulan]
  );

  const autoRtl = useMemo(() => buildAutoRtl(analytics), [analytics]);
  const [rtlEdited, setRtlEdited] = useState(false);
  const [rtlText, setRtlText] = useState(autoRtl);

  useEffect(() => {
    if (!rtlEdited) setRtlText(autoRtl);
  }, [autoRtl, rtlEdited]);

  const [signatories, setSignatories] = useState<OfficialSignatoryPair>(() => {
    const defaults: OfficialSignatoryPair = {
      mengetahuiJabatan: 'Kepala Bidang Pelayanan Medis & Keperawatan',
      mengetahuiNama: 'dr. Hj. Siti Rahmawati, MARS',
      mengetahuiNip: '',
      thirdJabatan: 'Ketua Tim PONEK RSUD Rengasdengklok',
      thirdNama: 'dr. Yandi Jayaprana, Sp.OG',
      thirdNip: '',
      pembuatJabatan: user.jabatan || 'Koordinator Bidan PONEK & VK',
      pembuatNama: user.namaLengkap || 'Koordinator PONEK',
      pembuatNip: '',
    };
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return defaults;
      const parsed = JSON.parse(raw) as Partial<OfficialSignatoryPair>;
      return { ...defaults, ...parsed };
    } catch {
      return defaults;
    }
  });

  const handleSignatoriesChange = (patch: Partial<OfficialSignatoryPair>) => {
    setSignatories((prev) => {
      const next = { ...prev, ...patch };
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      } catch {
        // ignore quota errors
      }
      return next;
    });
  };

  const toPonekSigners = (): PonekReportSignatories => ({
    jabatanKabid: signatories.mengetahuiJabatan,
    namaKabid: signatories.mengetahuiNama,
    nipKabid: signatories.mengetahuiNip || '',
    jabatanKetua: signatories.thirdJabatan || 'Ketua Tim PONEK',
    namaKetua: signatories.thirdNama || '-',
    nipKetua: signatories.thirdNip || '',
    jabatanKoordinator: signatories.pembuatJabatan,
    namaKoordinator: signatories.pembuatNama,
    nipKoordinator: signatories.pembuatNip || '',
    catatanRtl: rtlText,
  });

  const scopeLabel = getPonekScopeLabel(cakupan);

  const handleLogExport = async (format: 'PDF_A4' | 'PPTX_12SLIDE') => {
    const fmtLabel = format === 'PDF_A4' ? 'PDF A4 Resmi' : 'Presentasi PPTX (12 Slide)';
    const s = analytics.summary;
    try {
      await apiFetch('/api/ponek/sdm-kendala', {
        method: 'POST',
        body: JSON.stringify({
          tipeRecord: 'LAPORAN',
          periodeBulan: `${tahun}-${String(bulan).padStart(2, '0')}`,
          tahun,
          subUnit: cakupan,
          judulAtauNama: `Ekspor ${fmtLabel} · ${scopeLabel}`,
          kategoriAtauJabatan: format,
          nilaiAngka1: s.totalPonek,
          nilaiAngka2: s.totalPersalinan,
          detailDeskripsi: `Periode ${analytics.meta.labelPeriode} · PONEK ${s.totalPonek} · Transfer VK ${s.totalTransferVk} · Persalinan ${s.totalPersalinan} · Bebas PII`,
          rencanaTindakLanjut: fmtLabel,
          statusRtl: 'Selesai',
        }),
      });
      onRefresh();
    } catch {
      // File already downloaded
    }
  };

  const handleDownloadPdf = async () => {
    setDownloading('PDF');
    try {
      const { exportPonekOfficialPdf } = await import('../lib/ponekExports');
      await exportPonekOfficialPdf(analytics, toPonekSigners(), rtlText);
      await handleLogExport('PDF_A4');
      onToast('Laporan Resmi PDF A4 PONEK & VK berhasil diunduh.', 'success');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Gagal menyusun PDF PONEK.', 'error');
    } finally {
      setDownloading(null);
    }
  };

  const handleDownloadPptx = async () => {
    setDownloading('PPTX');
    try {
      const { exportPonekPptx12Slides } = await import('../lib/ponekExports');
      await exportPonekPptx12Slides(analytics, toPonekSigners(), rtlText);
      await handleLogExport('PPTX_12SLIDE');
      onToast('Presentasi PPTX PONEK & VK (12 Slide) berhasil diunduh.', 'success');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Gagal menyusun PPTX PONEK.', 'error');
    } finally {
      setDownloading(null);
    }
  };

  const historyRows = useMemo<UnitReportHistoryRow[]>(
    () =>
      state.sdmKendala
        .filter((r) => r.tipeRecord === 'LAPORAN')
        .sort((a, b) => b.timestamp.localeCompare(a.timestamp))
        .slice(0, 15)
        .map((row) => ({
          id: row.idRecord,
          timestamp: row.timestamp.slice(0, 16).replace('T', ' '),
          format: row.kategoriAtauJabatan || 'PDF',
          periodeLabel: row.periodeBulan || String(row.tahun),
          ringkasan: row.detailDeskripsi || row.judulAtauNama,
          pembuat: row.pembuat || '-',
        })),
    [state.sdmKendala]
  );

  const i8 = analytics.indikator8;
  const lb = analytics.summary.luaranBayi;
  const kv = analytics.rekapKinerjaVkPonek;
  const sc = analytics.rekapKategoriSc;
  const todayDmy = formatDmy(new Date().toISOString().slice(0, 10));
  const printedAt = formatIndoDateTime(new Date().toISOString());
  const rtlLines = (rtlText || '').split('\n').map((l) => l.trim()).filter(Boolean);

  const filterBar = (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
      <div>
        <label className={LABEL_CLS}>Mode Cakupan PONEK &amp; VK</label>
        <select
          value={cakupan}
          onChange={(e) => setCakupan(e.target.value as PonekScopeMode)}
          className={INPUT_CLS}
        >
          <option value="GABUNGAN">Gabungan (PONEK + VK)</option>
          <option value="IGD_PONEK">IGD Kebidanan / PONEK saja</option>
          <option value="VK_BERSALIN">Kamar Bersalin (VK) saja</option>
        </select>
      </div>
      <div>
        <label className={LABEL_CLS}>Tipe Periode</label>
        <select
          value={tipePeriode}
          onChange={(e) => setTipePeriode(e.target.value as PonekPeriodeTipe)}
          className={INPUT_CLS}
        >
          <option value="BULANAN">Bulanan</option>
          <option value="TRIWULAN">Triwulanan</option>
          <option value="TAHUNAN">Tahunan</option>
        </select>
      </div>
      <div>
        <label className={LABEL_CLS}>Tahun</label>
        <input
          type="number"
          value={tahun}
          onChange={(e) => setTahun(Number(e.target.value) || Number(today.slice(0, 4)))}
          className={`${INPUT_CLS} font-mono tabular-nums`}
        />
      </div>
      {tipePeriode === 'BULANAN' ? (
        <div>
          <label className={LABEL_CLS}>Bulan</label>
          <select
            value={bulan}
            onChange={(e) => setBulan(Number(e.target.value))}
            className={INPUT_CLS}
          >
            {PONEK_MONTH_NAMES.map((m, i) => (
              <option key={m} value={i + 1}>
                {m}
              </option>
            ))}
          </select>
        </div>
      ) : tipePeriode === 'TRIWULAN' ? (
        <div>
          <label className={LABEL_CLS}>Triwulan</label>
          <select
            value={triwulan}
            onChange={(e) => setTriwulan(e.target.value as 'Q1' | 'Q2' | 'Q3' | 'Q4')}
            className={INPUT_CLS}
          >
            <option value="Q1">Q1 (Jan–Mar)</option>
            <option value="Q2">Q2 (Apr–Jun)</option>
            <option value="Q3">Q3 (Jul–Sep)</option>
            <option value="Q4">Q4 (Okt–Des)</option>
          </select>
        </div>
      ) : (
        <div className="flex items-end">
          <div className="w-full px-3 py-1.5 rounded-xl bg-[#ECF6F0] dark:bg-[#102019] border border-[#C6E4D0] dark:border-[#214233] text-[11px] font-semibold text-[#064E3B] dark:text-[#A7F3D0]">
            Rekap 12 Bulan Penuh · {tahun}
          </div>
        </div>
      )}
    </div>
  );

  const a4Preview = (
    <div className="space-y-5 text-slate-900">
      <OfficialA4KopSurat
        reportTitle={`Laporan Kinerja & Mutu ${scopeLabel}`}
        unitName={`Instalasi PONEK & Kamar Bersalin (VK) · ${scopeLabel}`}
        periodLabel={analytics.meta.labelPeriode}
        printedAt={printedAt}
        extraMeta="Data Agregat Tanpa Identitas Pasien"
      />

      <div className="space-y-2">
        <div className="text-[11px] font-extrabold text-[#064E3B] uppercase tracking-wide">
          1. Ringkasan Kunjungan, Persalinan &amp; Luaran Bayi
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {[
            { l: 'Kunjungan PONEK', v: String(analytics.summary.totalPonek), sub: `Transfer VK: ${analytics.summary.totalTransferVk}` },
            { l: 'Kunjungan VK', v: String(analytics.summary.totalVk), sub: `Persalinan: ${analytics.summary.totalPersalinan}` },
            { l: 'Bayi Lahir', v: String(lb.totalBayi), sub: `Bugar ${lb.hidupBugar} · Asfiksia ${lb.asfiksia}` },
            { l: 'SC Rate (SPM 5)', v: fmtMutu(i8.m5_scRate), sub: `INM SC <=30m: ${fmtMutu(i8.m1_scCito)}` },
          ].map((k) => (
            <div key={k.l} className="rounded-xl bg-[#F6FAF7] border border-[#DCE5DF] p-2.5">
              <div className="text-[10px] font-bold text-[#15803D]">{k.l}</div>
              <div className="text-base font-extrabold font-mono tabular-nums text-[#0F1E17]">{k.v}</div>
              <div className="text-[9px] text-slate-500">{k.sub}</div>
            </div>
          ))}
        </div>
      </div>

      <div className="space-y-1.5">
        <div className="text-[11px] font-extrabold text-[#064E3B] uppercase tracking-wide">
          2. Capaian 8 Kelompok Indikator Mutu Resmi (INM / IMU / SPM)
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-[10px] border-collapse border border-slate-200">
            <thead>
              <tr className="bg-[#064E3B] text-white">
                <th className="p-1.5 text-left">Kode</th>
                <th className="p-1.5 text-left">Indikator Mutu</th>
                <th className="p-1.5 text-right">N/D</th>
                <th className="p-1.5 text-right">Target</th>
                <th className="p-1.5 text-right">Capaian</th>
                <th className="p-1.5 text-right">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {[
                ['INM 1', 'Waktu Tanggap SC Emergensi <= 30 mnt', i8.m1_scCito, '>= 80%'],
                ['IMU 2', 'Penanganan PEB / Eklamsia Sesuai SPO', i8.m2_pebSpo, '100%'],
                ['SPM 3', 'Response Time IGD PONEK <= 5 mnt', i8.m3_respTime, '100%'],
                ['SPM 4a', 'Kematian Ibu Karena Perdarahan', i8.m4_kematianIbu.perdarahan, '<= 1%'],
                ['SPM 5', 'Angka Seksio Sesarea (SC Rate)', i8.m5_scRate, '<= 20%'],
                ['IMU 6a', 'Kepatuhan Asuhan VK Lengkap', i8.m6_asuhanVk, '100%'],
                ['IMU 6b', 'Pelaksanaan IMD 1 Jam', i8.m6_imd, '>= 80%'],
                ['SPM 7', 'Kompetensi Tim PONEK Terlatih', i8.m7_timTerlatih, '100%'],
                ['SPM 8a', 'KB Pasca Salin', i8.m8_kb, '100%'],
                ['SPM 8b', 'Indeks Kepuasan Pasien (IKM)', i8.m8_kepuasan, '>= 80%'],
              ].map(([kode, nama, ev, target]) => {
                const m = ev as PonekMutuEval;
                return (
                  <tr key={String(kode)}>
                    <td className="p-1.5 font-mono font-bold text-[#064E3B]">{String(kode)}</td>
                    <td className="p-1.5">{String(nama)}</td>
                    <td className="p-1.5 text-right font-mono tabular-nums">{m.num}/{m.denum}</td>
                    <td className="p-1.5 text-right font-mono">{String(target)}</td>
                    <td className="p-1.5 text-right font-mono font-bold tabular-nums">{fmtMutu(m)}</td>
                    <td className="p-1.5 text-right font-bold">{fmtStatus(m)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      <div className="space-y-1.5">
        <div className="text-[11px] font-extrabold text-[#064E3B] uppercase tracking-wide">
          B. Rekap Kinerja VK PONEK (7 Butir Kegiatan)
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-[10px] border-collapse border border-slate-200">
            <thead>
              <tr className="bg-[#064E3B] text-white">
                <th className="p-1.5 text-center w-8">No</th>
                <th className="p-1.5 text-left">Uraian Kegiatan Kinerja VK PONEK</th>
                <th className="p-1.5 text-right">IGD PONEK</th>
                <th className="p-1.5 text-right">VK</th>
                <th className="p-1.5 text-right">Total</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {kv.items.map((it) => (
                <tr key={it.code}>
                  <td className="p-1 text-center font-mono">{it.no}</td>
                  <td className="p-1">{it.label}</td>
                  <td className="p-1 text-right font-mono tabular-nums">{it.ponek}</td>
                  <td className="p-1 text-right font-mono tabular-nums">{it.vk}</td>
                  <td className="p-1 text-right font-mono font-bold tabular-nums">{it.total}</td>
                </tr>
              ))}
              <tr className="bg-slate-50 font-bold">
                <td className="p-1" colSpan={2}>TOTAL KEGIATAN</td>
                <td className="p-1 text-right font-mono tabular-nums">{kv.totalPonek}</td>
                <td className="p-1 text-right font-mono tabular-nums">{kv.totalVk}</td>
                <td className="p-1 text-right font-mono tabular-nums text-[#064E3B]">{kv.grandTotal}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      <div className="space-y-1.5">
        <div className="text-[11px] font-extrabold text-rose-800 uppercase tracking-wide">
          C. Rekapitulasi SC Kategori I / II / III (Terdeduplikasi)
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-[10px] border-collapse border border-slate-200">
            <thead>
              <tr className="bg-rose-800 text-white">
                <th className="p-1.5 text-left">Kategori SC</th>
                <th className="p-1.5 text-right">IGD PONEK</th>
                <th className="p-1.5 text-right">VK (Langsung)</th>
                <th className="p-1.5 text-right">Total</th>
                <th className="p-1.5 text-left">Keterangan</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              <tr><td className="p-1 font-bold text-rose-800">Kategori I</td><td className="p-1 text-right font-mono">{sc.ponekKat1}</td><td className="p-1 text-right font-mono">{sc.vkKat1}</td><td className="p-1 text-right font-mono font-bold">{sc.kat1}</td><td className="p-1">Emergensi — Masuk INM ≤ 30 mnt</td></tr>
              <tr><td className="p-1 font-bold text-amber-800">Kategori II</td><td className="p-1 text-right font-mono">{sc.ponekKat2}</td><td className="p-1 text-right font-mono">{sc.vkKat2}</td><td className="p-1 text-right font-mono font-bold">{sc.kat2}</td><td className="p-1">Mendesak — Di luar INM ≤ 30 mnt</td></tr>
              <tr><td className="p-1 font-bold text-sky-800">Kategori III</td><td className="p-1 text-right font-mono">{sc.ponekKat3}</td><td className="p-1 text-right font-mono">{sc.vkKat3}</td><td className="p-1 text-right font-mono font-bold">{sc.kat3}</td><td className="p-1">Terencana — Di luar INM ≤ 30 mnt</td></tr>
              <tr className="bg-slate-50 font-bold"><td className="p-1">TOTAL SC</td><td className="p-1 text-right font-mono">{sc.ponekKat1 + sc.ponekKat2 + sc.ponekKat3}</td><td className="p-1 text-right font-mono">{sc.vkKat1 + sc.vkKat2 + sc.vkKat3}</td><td className="p-1 text-right font-mono">{sc.total}</td><td className="p-1 font-normal">Terdeduplikasi (PONEK → VK)</td></tr>
            </tbody>
          </table>
        </div>
      </div>

      <div className="space-y-1.5">
        <div className="text-[11px] font-extrabold text-[#064E3B] uppercase tracking-wide">
          D. Audit 6 SKP &amp; Evaluasi RTL / PDSA
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5 text-[10px]">
          {analytics.skp6.map((s) => (
            <div key={s.kode} className="rounded-lg bg-slate-50 border border-slate-200 px-2.5 py-1.5 flex items-center justify-between">
              <span className="truncate font-semibold">{s.kode}</span>
              <span className="font-mono font-bold tabular-nums text-[#064E3B]">{fmtMutu(s.res)}</span>
            </div>
          ))}
        </div>
        <div className="rounded-xl bg-slate-50 border border-slate-200 p-3 space-y-1 text-xs text-slate-700 leading-relaxed">
          {rtlLines.map((line, i) => (
            <p key={i}>• {line}</p>
          ))}
        </div>
      </div>

      <OfficialA4SignatureBlock signatories={signatories} todayDmy={todayDmy} />
    </div>
  );

  const renderSlide = () => {
    switch (slideIndex) {
      case 1:
        return (
          <div className="text-center space-y-3">
            <div className="text-xs font-semibold uppercase tracking-widest text-emerald-200">
              Laporan Kinerja &amp; Mutu Layanan
            </div>
            <h2 className="text-2xl sm:text-3xl font-extrabold leading-tight">{scopeLabel}</h2>
            <p className="text-sm text-emerald-100">Periode {analytics.meta.labelPeriode}</p>
            <p className="text-xs text-emerald-200 pt-2">
              {signatories.thirdNama || '-'} · {signatories.pembuatNama}
            </p>
          </div>
        );
      case 2:
        return (
          <div className="space-y-3 text-xs">
            <div className="font-bold text-[#064E3B]">
              Kompetensi Tim PONEK Terlatih (SPM 7): {fmtMutu(i8.m7_timTerlatih)} ({i8.m7_timTerlatih.num}/{i8.m7_timTerlatih.denum} Bidan)
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px]">
              <div className="rounded-xl bg-[#F6FAF7] border border-[#DCE5DF] p-2.5"><strong>Sp.OG:</strong> 3 dokter spesialis kebidanan</div>
              <div className="rounded-xl bg-[#F6FAF7] border border-[#DCE5DF] p-2.5"><strong>Sp.A Standby:</strong> 2 dokter spesialis anak</div>
              <div className="rounded-xl bg-[#F6FAF7] border border-[#DCE5DF] p-2.5"><strong>Sp.An:</strong> 1 dokter spesialis anestesi</div>
              <div className="rounded-xl bg-[#F6FAF7] border border-[#DCE5DF] p-2.5"><strong>Tim Bidan &amp; Perawat:</strong> {i8.m7_timTerlatih.denum} bidan PONEK/VK + 2 dokter umum</div>
            </div>
          </div>
        );
      case 3:
        return (
          <div className="space-y-3">
            <div className="grid grid-cols-4 gap-2">
              {[
                ['Total PONEK', String(analytics.summary.totalPonek)],
                ['Transfer VK', String(analytics.summary.totalTransferVk)],
                ['Triase Merah', String(analytics.triasePonek.Merah)],
                ['Kuning / Hijau', `${analytics.triasePonek.Kuning} / ${analytics.triasePonek.Hijau}`],
              ].map(([l, v]) => (
                <div key={l} className="rounded-xl bg-[#F6FAF7] border border-[#DCE5DF] p-2.5">
                  <div className="text-[10px] text-slate-500">{l}</div>
                  <div className="text-lg font-extrabold font-mono text-[#064E3B]">{v}</div>
                </div>
              ))}
            </div>
            <table className="w-full text-[10px] border-collapse">
              <thead><tr className="bg-[#064E3B] text-white"><th className="p-1.5 text-left">Disposisi PONEK</th><th className="p-1.5 text-right">Jumlah</th></tr></thead>
              <tbody className="divide-y divide-slate-200">
                {Object.entries(analytics.disposisiPonek).slice(0, 5).map(([k, v]) => (
                  <tr key={k}><td className="p-1.5">{k}</td><td className="p-1.5 text-right font-mono font-bold">{v}</td></tr>
                ))}
              </tbody>
            </table>
          </div>
        );
      case 4:
        return (
          <div className="space-y-3">
            <div className="grid grid-cols-4 gap-2">
              {[
                ['Kunjungan VK', String(analytics.summary.totalVk)],
                ['Persalinan', String(analytics.summary.totalPersalinan)],
                ['SC Rate', fmtMutu(i8.m5_scRate)],
                ['Kapasitas', '5 Bed'],
              ].map(([l, v]) => (
                <div key={l} className="rounded-xl bg-blue-50 border border-blue-200 p-2.5">
                  <div className="text-[10px] text-slate-600">{l}</div>
                  <div className="text-lg font-extrabold font-mono text-blue-700">{v}</div>
                </div>
              ))}
            </div>
            <table className="w-full text-[10px] border-collapse">
              <thead><tr className="bg-blue-700 text-white"><th className="p-1.5 text-left">Jenis Tindakan Persalinan</th><th className="p-1.5 text-right">Jumlah</th></tr></thead>
              <tbody className="divide-y divide-slate-200">
                {(analytics.jenisPersalinanVk.length ? analytics.jenisPersalinanVk : [{ name: 'Belum ada data', value: 0 }]).map((x) => (
                  <tr key={x.name}><td className="p-1.5">{x.name}</td><td className="p-1.5 text-right font-mono font-bold">{x.value}</td></tr>
                ))}
              </tbody>
            </table>
          </div>
        );
      case 5:
        return (
          <table className="w-full text-[10.5px] border-collapse">
            <thead><tr className="bg-blue-700 text-white"><th className="p-1.5 text-left">Parameter Luaran Bayi</th><th className="p-1.5 text-right">Jumlah</th></tr></thead>
            <tbody className="divide-y divide-slate-200 font-mono tabular-nums">
              <tr><td className="p-1.5 font-sans">Total Bayi Lahir</td><td className="p-1.5 text-right font-bold">{lb.totalBayi}</td></tr>
              <tr><td className="p-1.5 font-sans">Lahir Hidup - Bugar</td><td className="p-1.5 text-right font-bold">{lb.hidupBugar}</td></tr>
              <tr><td className="p-1.5 font-sans">Lahir Hidup - Asfiksia</td><td className="p-1.5 text-right font-bold">{lb.asfiksia}</td></tr>
              <tr><td className="p-1.5 font-sans">Lahir Mati / Stillbirth</td><td className="p-1.5 text-right font-bold">{lb.stillbirth}</td></tr>
              <tr><td className="p-1.5 font-sans">BBL Normal / BBLR / BBLSR</td><td className="p-1.5 text-right font-bold">{lb.normalBbl} / {lb.bblr} / {lb.bblsr}</td></tr>
            </tbody>
          </table>
        );
      case 6:
        return (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-[10px]">
            <table className="w-full border-collapse">
              <thead><tr className="bg-[#064E3B] text-white"><th className="p-1.5 text-left">Top Jejaring Rujukan</th><th className="p-1.5 text-right">Kasus</th></tr></thead>
              <tbody className="divide-y divide-slate-200">
                {(analytics.topRujukan.length ? analytics.topRujukan.slice(0, 6) : [{ nama: 'Belum ada data', jumlah: 0 }]).map((r, i) => (
                  <tr key={i}><td className="p-1.5">{r.nama}</td><td className="p-1.5 text-right font-mono font-bold">{r.jumlah}</td></tr>
                ))}
              </tbody>
            </table>
            <table className="w-full border-collapse">
              <thead><tr className="bg-slate-800 text-white"><th className="p-1.5 text-left">Top ICD-10</th><th className="p-1.5 text-right">Kasus</th></tr></thead>
              <tbody className="divide-y divide-slate-200">
                {(analytics.topIcd10.length ? analytics.topIcd10.slice(0, 6) : [{ diagnosis: 'Belum ada data', jumlah: 0 }]).map((d, i) => (
                  <tr key={i}><td className="p-1.5">{d.diagnosis}</td><td className="p-1.5 text-right font-mono font-bold">{d.jumlah}</td></tr>
                ))}
              </tbody>
            </table>
          </div>
        );
      case 7:
        return (
          <div className="space-y-2.5 text-[9.5px]">
            <table className="w-full border-collapse">
              <thead>
                <tr className="bg-[#064E3B] text-white">
                  <th className="p-1 text-center w-6">No</th>
                  <th className="p-1 text-left">Uraian Kegiatan Kinerja VK PONEK</th>
                  <th className="p-1 text-right">PONEK</th>
                  <th className="p-1 text-right">VK</th>
                  <th className="p-1 text-right">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {kv.items.map((it) => (
                  <tr key={it.code}>
                    <td className="p-1 text-center font-mono">{it.no}</td>
                    <td className="p-1">{it.label}</td>
                    <td className="p-1 text-right font-mono">{it.ponek}</td>
                    <td className="p-1 text-right font-mono">{it.vk}</td>
                    <td className="p-1 text-right font-mono font-bold">{it.total}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <table className="w-full border-collapse">
              <thead>
                <tr className="bg-rose-800 text-white">
                  <th className="p-1 text-left">Kategori SC</th>
                  <th className="p-1 text-right">PONEK</th>
                  <th className="p-1 text-right">VK</th>
                  <th className="p-1 text-right">Total</th>
                  <th className="p-1 text-left">Keterangan</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                <tr><td className="p-1 font-bold text-rose-800">Kategori I</td><td className="p-1 text-right font-mono">{sc.ponekKat1}</td><td className="p-1 text-right font-mono">{sc.vkKat1}</td><td className="p-1 text-right font-mono font-bold">{sc.kat1}</td><td className="p-1">Emergensi (INM ≤ 30 mnt)</td></tr>
                <tr><td className="p-1 font-bold text-amber-800">Kategori II</td><td className="p-1 text-right font-mono">{sc.ponekKat2}</td><td className="p-1 text-right font-mono">{sc.vkKat2}</td><td className="p-1 text-right font-mono font-bold">{sc.kat2}</td><td className="p-1">Mendesak</td></tr>
                <tr><td className="p-1 font-bold text-sky-800">Kategori III</td><td className="p-1 text-right font-mono">{sc.ponekKat3}</td><td className="p-1 text-right font-mono">{sc.vkKat3}</td><td className="p-1 text-right font-mono font-bold">{sc.kat3}</td><td className="p-1">Terencana</td></tr>
              </tbody>
            </table>
          </div>
        );
      case 8:
        return (
          <div className="space-y-3">
            <div className="text-4xl font-extrabold font-mono text-[#064E3B]">{fmtMutu(i8.m1_scCito)}</div>
            <div className="text-xs text-slate-700 space-y-1">
              <p><strong>Status:</strong> {fmtStatus(i8.m1_scCito)}</p>
              <p><strong>Tercapai &lt;= 30 menit:</strong> {i8.m1_scCito.num} dari {i8.m1_scCito.denum} kasus SC Emergensi Kategori I</p>
              <p><strong>Target Nasional (INM-04):</strong> &gt;= 80%</p>
            </div>
          </div>
        );
      case 9:
        return (
          <table className="w-full text-[11px] border-collapse">
            <thead><tr className="bg-[#064E3B] text-white"><th className="p-2 text-left">Indikator</th><th className="p-2 text-right">N/D</th><th className="p-2 text-right">Capaian</th><th className="p-2 text-right">Status</th></tr></thead>
            <tbody className="divide-y divide-slate-200">
              <tr><td className="p-2">IMU 2 · Penanganan PEB / Eklamsia Sesuai SPO</td><td className="p-2 text-right font-mono">{i8.m2_pebSpo.num}/{i8.m2_pebSpo.denum}</td><td className="p-2 text-right font-mono font-bold">{fmtMutu(i8.m2_pebSpo)}</td><td className="p-2 text-right font-bold">{fmtStatus(i8.m2_pebSpo)}</td></tr>
              <tr><td className="p-2">SPM 3 · Response Time &lt;= 5 mnt (rata {i8.m3_respTime.avgMenit ?? '-'} mnt)</td><td className="p-2 text-right font-mono">{i8.m3_respTime.num}/{i8.m3_respTime.denum}</td><td className="p-2 text-right font-mono font-bold">{fmtMutu(i8.m3_respTime)}</td><td className="p-2 text-right font-bold">{fmtStatus(i8.m3_respTime)}</td></tr>
            </tbody>
          </table>
        );
      case 10:
        return (
          <table className="w-full text-[9.5px] border-collapse">
            <thead><tr className="bg-blue-700 text-white"><th className="p-1.5 text-left">Indikator SPM / IMU</th><th className="p-1.5 text-right">N/D</th><th className="p-1.5 text-right">Capaian</th><th className="p-1.5 text-right">Status</th></tr></thead>
            <tbody className="divide-y divide-slate-200">
              {[
                ['SPM 4a · Kematian Ibu Perdarahan', i8.m4_kematianIbu.perdarahan],
                ['SPM 4b · Kematian Ibu PEB / Eklamsia', i8.m4_kematianIbu.peb],
                ['SPM 4c · Kematian Ibu Sepsis', i8.m4_kematianIbu.sepsis],
                ['SPM 5 · SC Rate', i8.m5_scRate],
                ['IMU 6a · Asuhan VK Lengkap', i8.m6_asuhanVk],
                ['IMU 6b · Pelaksanaan IMD 1 Jam', i8.m6_imd],
                ['SPM 8a · KB Pasca Salin', i8.m8_kb],
                ['SPM 8b · Indeks Kepuasan (IKM)', i8.m8_kepuasan],
              ].map(([label, ev]) => {
                const m = ev as PonekMutuEval;
                return (
                  <tr key={String(label)}><td className="p-1">{String(label)}</td><td className="p-1 text-right font-mono">{m.num}/{m.denum}</td><td className="p-1 text-right font-mono font-bold">{fmtMutu(m)}</td><td className="p-1 text-right font-bold">{fmtStatus(m)}</td></tr>
                );
              })}
            </tbody>
          </table>
        );
      case 11:
        return (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-[10px]">
            <table className="w-full border-collapse">
              <thead><tr className="bg-[#064E3B] text-white"><th className="p-1.5 text-left">Kit Emergency</th><th className="p-1.5 text-right">Siap</th></tr></thead>
              <tbody className="divide-y divide-slate-200">
                {analytics.kesiapanKit.map((k) => (
                  <tr key={k.item}><td className="p-1">{k.item}</td><td className="p-1 text-right font-mono font-bold">{k.persen === null ? 'TDD' : `${k.persen.toFixed(1)}%`}</td></tr>
                ))}
              </tbody>
            </table>
            <table className="w-full border-collapse">
              <thead><tr className="bg-blue-700 text-white"><th className="p-1.5 text-left">6 SKP</th><th className="p-1.5 text-right">Capaian</th></tr></thead>
              <tbody className="divide-y divide-slate-200">
                {analytics.skp6.map((s) => (
                  <tr key={s.kode}><td className="p-1">{s.kode} · {s.nama}</td><td className="p-1 text-right font-mono font-bold">{fmtMutu(s.res)}</td></tr>
                ))}
              </tbody>
            </table>
          </div>
        );
      default:
        return (
          <div className="space-y-2 text-xs">
            {rtlLines.map((line, i) => (
              <p key={i} className="rounded-xl bg-[#F6FAF7] border border-[#DCE5DF] p-2.5 text-slate-700">
                • {line}
              </p>
            ))}
          </div>
        );
    }
  };

  return (
    <UnitReportWorkspaceShell
      unitLabel={`PONEK & VK · ${scopeLabel}`}
      periodLabel={analytics.meta.labelPeriode}
      pptxSlideCount={12}
      previewMode={previewMode}
      onPreviewModeChange={setPreviewMode}
      downloading={downloading}
      onDownloadPdf={handleDownloadPdf}
      onDownloadPptx={handleDownloadPptx}
      filterBar={filterBar}
      analisisText={rtlText}
      onAnalisisChange={(val) => {
        setRtlEdited(true);
        setRtlText(val);
      }}
      onResetAnalisis={() => {
        setRtlEdited(false);
        setRtlText(autoRtl);
        onToast('Evaluasi & RTL PDSA dikembalikan ke hasil otomatis.', 'info');
      }}
      analisisLabel="Evaluasi Mutu & RTL PDSA (Dapat Diedit)"
      signatories={signatories}
      onSignatoriesChange={handleSignatoriesChange}
      showThirdSignatory
      a4Preview={a4Preview}
      pptxPreview={
        <OfficialPptxSlideFrame
          slideIndex={slideIndex}
          totalSlides={12}
          slideTitle={SLIDE_TITLES[slideIndex - 1] || SLIDE_TITLES[0]}
          unitName={`PONEK & VK · ${scopeLabel}`}
          periodLabel={analytics.meta.labelPeriode}
          isCover={slideIndex === 1}
          onSlideChange={setSlideIndex}
        >
          {renderSlide()}
        </OfficialPptxSlideFrame>
      }
      historyRows={historyRows}
      historyTitle="Riwayat Ekspor Laporan Resmi PONEK & VK"
    />
  );
}
