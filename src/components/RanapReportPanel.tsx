import { useEffect, useMemo, useState } from 'react';
import {
  Baby,
  ChevronLeft,
  ChevronRight,
  Download,
  FileSpreadsheet,
  FileText,
  Presentation,
  RotateCcw,
} from 'lucide-react';
import type {
  RanapBootstrapBundle,
  RanapReportSignatories,
  RanapZoneCode,
  UserProfile,
} from '../shared/types';
import { computeRanapAnalytics, MONTH_LABELS_ID, RANAP_ZONES } from '../shared/ranap';
import { formatDmy } from '../shared/dateUtils';
import {
  buildDefaultRanapSignatories,
  exportRanapExcel,
  exportRanapPdf,
  exportRanapPptx,
} from '../lib/ranapExports';

interface RanapReportPanelProps {
  ranap: RanapBootstrapBundle;
  user: UserProfile;
  onToast: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

const STORAGE_KEY = 'simyanmed_ranap_signatories';
const INPUT_CLS =
  'w-full px-3 py-2 rounded-xl bg-[#F6F9F7] dark:bg-[#0D1713] border border-[#DCE5DF] dark:border-[#243B31] text-xs text-[#0F1E17] dark:text-white focus:outline-none focus:border-[#15803D]';
const LABEL_CLS = 'block text-[11px] font-semibold text-[#55695E] dark:text-[#9BB2A5] mb-1';

export function RanapReportPanel({ ranap, user, onToast }: RanapReportPanelProps) {
  const now = new Date();
  const [zoneScope, setZoneScope] = useState<RanapZoneCode | 'ALL'>('ALL');
  const [periodType, setPeriodType] = useState<'Bulanan' | 'Triwulan' | 'Tahunan'>('Tahunan');
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth() + 1);
  const [quarter, setQuarter] = useState<'Q1' | 'Q2' | 'Q3' | 'Q4'>('Q4');

  const [previewMode, setPreviewMode] = useState<'pdf' | 'pptx'>('pdf');
  const [slideIdx, setSlideIdx] = useState(0);
  const [exportingPptx, setExportingPptx] = useState(false);

  const analytics = useMemo(
    () =>
      computeRanapAnalytics(
        ranap.beds,
        ranap.episodes,
        ranap.qualityLogs,
        ranap.settings,
        zoneScope,
        periodType,
        year,
        month,
        quarter,
        ranap.bayiRawatGabung || [],
        ranap.census || [],
        ranap.references
      ),
    [
      ranap.beds,
      ranap.episodes,
      ranap.qualityLogs,
      ranap.settings,
      ranap.bayiRawatGabung,
      ranap.census,
      ranap.references,
      zoneScope,
      periodType,
      year,
      month,
      quarter,
    ]
  );

  const [signatories, setSignatories] = useState<RanapReportSignatories>(() => {
    const defaults = buildDefaultRanapSignatories(user, analytics.rtlAuto);
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as Partial<RanapReportSignatories>;
        return { ...defaults, ...parsed, rtlPdsa: analytics.rtlAuto };
      }
    } catch {
      // ignore storage errors
    }
    return defaults;
  });

  const [rtlEdited, setRtlEdited] = useState(false);

  useEffect(() => {
    if (!rtlEdited) {
      setSignatories((prev) => ({ ...prev, rtlPdsa: analytics.rtlAuto }));
    }
  }, [analytics.rtlAuto, rtlEdited]);

  const updateSig = (patch: Partial<RanapReportSignatories>) => {
    setSignatories((prev) => {
      const next = { ...prev, ...patch };
      try {
        localStorage.setItem(
          STORAGE_KEY,
          JSON.stringify({
            jabatanPembuat: next.jabatanPembuat,
            namaPembuat: next.namaPembuat,
            nipPembuat: next.nipPembuat,
            jabatanMengetahui: next.jabatanMengetahui,
            namaMengetahui: next.namaMengetahui,
            nipMengetahui: next.nipMengetahui,
          })
        );
      } catch {
        // ignore storage errors
      }
      return next;
    });
  };

  const eff = analytics.efficiency;
  const s = ranap.settings;
  const bayi = analytics.bayiRawatGabung;
  const todayDmy = formatDmy(new Date().toISOString().slice(0, 10));

  const rtlLines = (signatories.rtlPdsa || analytics.rtlAuto)
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);

  const slideTitles = [
    'Cover',
    'Eksekutif & Bayi RG',
    'Barber-Johnson',
    '5 Zona',
    '10 Indikator',
    'Top 10 ICD-10',
    'Tren Bulanan',
    'Jaminan & Alur',
    'RTL PDSA',
    'Penutup',
  ];

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
      {/* Left Column: Controls, Signatories & RTL PDSA */}
      <div className="xl:col-span-4 space-y-4">
        <div className="bg-white dark:bg-[#111D18] border border-[#DCE5DF] dark:border-[#243B31] rounded-3xl p-5 space-y-4">
          <div>
            <h3 className="text-sm font-bold text-[#0F1E17] dark:text-white">Parameter Laporan Resmi</h3>
            <p className="text-[11px] text-[#55695E] dark:text-[#9BB2A5]">
              Pratinjau PDF A4 &amp; PPTX 10 Slide diperbarui otomatis saat parameter diubah
            </p>
          </div>

          <div className="space-y-3">
            <div>
              <label className={LABEL_CLS}>Cakupan Zona</label>
              <select
                value={zoneScope}
                onChange={(e) => setZoneScope(e.target.value as RanapZoneCode | 'ALL')}
                className={INPUT_CLS}
              >
                <option value="ALL">Semua 5 Zona ({ranap.beds.length} Bed)</option>
                {RANAP_ZONES.map((z) => (
                  <option key={z.kode} value={z.kode}>{z.nama}</option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className={LABEL_CLS}>Periode</label>
                <select
                  value={periodType}
                  onChange={(e) => setPeriodType(e.target.value as 'Bulanan' | 'Triwulan' | 'Tahunan')}
                  className={INPUT_CLS}
                >
                  <option value="Tahunan">Tahunan</option>
                  <option value="Triwulan">Triwulan</option>
                  <option value="Bulanan">Bulanan</option>
                </select>
              </div>
              <div>
                <label className={LABEL_CLS}>Tahun</label>
                <input
                  type="number"
                  value={year}
                  onChange={(e) => setYear(Number(e.target.value) || now.getFullYear())}
                  className={`${INPUT_CLS} font-mono`}
                />
              </div>
            </div>

            {periodType === 'Bulanan' && (
              <div>
                <label className={LABEL_CLS}>Bulan</label>
                <select value={month} onChange={(e) => setMonth(Number(e.target.value))} className={INPUT_CLS}>
                  {MONTH_LABELS_ID.map((m, i) => (
                    <option key={m} value={i + 1}>{m}</option>
                  ))}
                </select>
              </div>
            )}

            {periodType === 'Triwulan' && (
              <div>
                <label className={LABEL_CLS}>Triwulan</label>
                <select value={quarter} onChange={(e) => setQuarter(e.target.value as 'Q1' | 'Q2' | 'Q3' | 'Q4')} className={INPUT_CLS}>
                  <option value="Q1">Q1 (Januari – Maret)</option>
                  <option value="Q2">Q2 (April – Juni)</option>
                  <option value="Q3">Q3 (Juli – September)</option>
                  <option value="Q4">Q4 (Oktober – Desember)</option>
                </select>
              </div>
            )}
          </div>

          <div className="pt-2 border-t border-[#E6EEE9] dark:border-[#1E3129] space-y-2">
            <button
              type="button"
              onClick={() => {
                exportRanapPdf(analytics, ranap.settings, user, signatories);
                onToast('Laporan PDF A4 lengkap dengan tanda tangan berhasil diunduh.', 'success');
              }}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-2xl bg-[#064E3B] hover:bg-[#053D2E] dark:bg-[#15803D] dark:hover:bg-[#166534] text-white text-xs font-bold cursor-pointer"
            >
              <Download className="w-4 h-4" />
              Unduh PDF A4 Resmi
            </button>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                disabled={exportingPptx}
                onClick={async () => {
                  setExportingPptx(true);
                  try {
                    await exportRanapPptx(analytics, ranap.settings, user, signatories);
                    onToast('Presentasi PPTX 10 Slide berhasil diunduh.', 'success');
                  } finally {
                    setExportingPptx(false);
                  }
                }}
                className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-2xl border border-[#DCE5DF] dark:border-[#243B31] text-xs font-bold text-[#0F1E17] dark:text-white hover:border-[#15803D] cursor-pointer disabled:opacity-60"
              >
                <Presentation className="w-3.5 h-3.5" />
                {exportingPptx ? 'Menyusun...' : 'Unduh PPTX'}
              </button>
              <button
                type="button"
                onClick={() => {
                  exportRanapExcel(analytics, ranap.settings, ranap.bayiRawatGabung || []);
                  onToast('Workbook Excel (.xlsx) berhasil diunduh.', 'success');
                }}
                className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-2xl bg-[#E8F5EC] dark:bg-[#163125] hover:bg-[#D5ECDC] text-[#064E3B] dark:text-[#34D399] text-xs font-bold cursor-pointer"
              >
                <FileSpreadsheet className="w-3.5 h-3.5" />
                Excel .xlsx
              </button>
            </div>
          </div>
        </div>

        {/* Penandatangan */}
        <div className="bg-white dark:bg-[#111D18] border border-[#DCE5DF] dark:border-[#243B31] rounded-3xl p-5 space-y-3.5">
          <div>
            <h4 className="text-sm font-bold text-[#0F1E17] dark:text-white">Pengaturan Penandatangan</h4>
            <p className="text-[11px] text-[#55695E] dark:text-[#9BB2A5]">
              Tersimpan otomatis di browser Anda untuk cetak laporan berikutnya
            </p>
          </div>
          <div className="space-y-2.5">
            <div className="text-[11px] font-bold text-[#15803D] dark:text-[#34D399]">Pembuat Laporan (Kanan)</div>
            <div>
              <label className={LABEL_CLS}>Jabatan Pembuat</label>
              <input
                value={signatories.jabatanPembuat}
                onChange={(e) => updateSig({ jabatanPembuat: e.target.value })}
                className={INPUT_CLS}
              />
            </div>
            <div>
              <label className={LABEL_CLS}>Nama Pembuat</label>
              <input
                value={signatories.namaPembuat}
                onChange={(e) => updateSig({ namaPembuat: e.target.value })}
                className={INPUT_CLS}
              />
            </div>
            <div>
              <label className={LABEL_CLS}>NIP Pembuat (Opsional)</label>
              <input
                value={signatories.nipPembuat}
                onChange={(e) => updateSig({ nipPembuat: e.target.value })}
                placeholder="19xxxxxxxxxxxxxx"
                className={`${INPUT_CLS} font-mono`}
              />
            </div>
          </div>

          <div className="pt-3 border-t border-[#E6EEE9] dark:border-[#1E3129] space-y-2.5">
            <div className="text-[11px] font-bold text-[#15803D] dark:text-[#34D399]">Mengetahui (Kiri)</div>
            <div>
              <label className={LABEL_CLS}>Jabatan Mengetahui</label>
              <input
                value={signatories.jabatanMengetahui}
                onChange={(e) => updateSig({ jabatanMengetahui: e.target.value })}
                className={INPUT_CLS}
              />
            </div>
            <div>
              <label className={LABEL_CLS}>Nama Mengetahui</label>
              <input
                value={signatories.namaMengetahui}
                onChange={(e) => updateSig({ namaMengetahui: e.target.value })}
                className={INPUT_CLS}
              />
            </div>
            <div>
              <label className={LABEL_CLS}>NIP Mengetahui (Opsional)</label>
              <input
                value={signatories.nipMengetahui}
                onChange={(e) => updateSig({ nipMengetahui: e.target.value })}
                placeholder="19xxxxxxxxxxxxxx"
                className={`${INPUT_CLS} font-mono`}
              />
            </div>
          </div>
        </div>

        {/* Analisis & RTL PDSA */}
        <div className="bg-white dark:bg-[#111D18] border border-[#DCE5DF] dark:border-[#243B31] rounded-3xl p-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h4 className="text-sm font-bold text-[#0F1E17] dark:text-white">Analisis &amp; RTL PDSA</h4>
            <button
              type="button"
              onClick={() => {
                setRtlEdited(false);
                setSignatories((prev) => ({ ...prev, rtlPdsa: analytics.rtlAuto }));
                onToast('Narasi RTL PDSA dikembalikan ke analisis otomatis.', 'info');
              }}
              className="inline-flex items-center gap-1 text-[11px] font-bold text-[#15803D] dark:text-[#34D399] hover:underline cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" />
              Reset Otomatis
            </button>
          </div>
          <textarea
            rows={6}
            value={signatories.rtlPdsa}
            onChange={(e) => {
              setRtlEdited(true);
              setSignatories((prev) => ({ ...prev, rtlPdsa: e.target.value }));
            }}
            className={`${INPUT_CLS} leading-relaxed`}
          />
        </div>
      </div>

      {/* Right Column: Live Interactive Preview */}
      <div className="xl:col-span-8 space-y-4">
        <div className="bg-white dark:bg-[#111D18] border border-[#DCE5DF] dark:border-[#243B31] rounded-3xl p-3 flex flex-wrap items-center justify-between gap-2">
          <div className="inline-flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setPreviewMode('pdf')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-2xl text-xs font-bold cursor-pointer ${
                previewMode === 'pdf'
                  ? 'bg-[#064E3B] dark:bg-[#15803D] text-white'
                  : 'text-[#55695E] dark:text-[#9BB2A5] hover:bg-[#F3F6F4] dark:hover:bg-[#16261F]'
              }`}
            >
              <FileText className="w-3.5 h-3.5" />
              Pratinjau PDF (A4)
            </button>
            <button
              type="button"
              onClick={() => setPreviewMode('pptx')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-2xl text-xs font-bold cursor-pointer ${
                previewMode === 'pptx'
                  ? 'bg-[#064E3B] dark:bg-[#15803D] text-white'
                  : 'text-[#55695E] dark:text-[#9BB2A5] hover:bg-[#F3F6F4] dark:hover:bg-[#16261F]'
              }`}
            >
              <Presentation className="w-3.5 h-3.5" />
              Pratinjau PPTX (10 Slide)
            </button>
          </div>
          <span className="text-[11px] font-semibold text-[#55695E] dark:text-[#9BB2A5] px-2">
            {analytics.scopeLabel} · {analytics.periodLabel}
          </span>
        </div>

        {/* PDF A4 LIVE PREVIEW */}
        {previewMode === 'pdf' && (
          <div className="bg-[#EEF3F0] dark:bg-[#0A130F] border border-[#DCE5DF] dark:border-[#243B31] rounded-3xl p-4 sm:p-6 overflow-x-auto">
            <div className="bg-white text-[#0F1E17] rounded-2xl shadow-lg border border-[#DCE5DF] p-6 sm:p-8 max-w-[794px] mx-auto space-y-5">
              {/* Kop Surat Double Line */}
              <div className="text-center pb-3 border-b-4 border-double border-[#064E3B]">
                <div className="text-[11px] font-bold tracking-wider text-[#15803D]">
                  PEMERINTAH KABUPATEN KARAWANG
                </div>
                <div className="text-lg font-extrabold tracking-tight text-[#0F1E17]">
                  RSUD RENGASDENGKLOK
                </div>
                <div className="text-[10px] text-[#55695E]">
                  Instalasi Rawat Inap · SK Dir. No. 000.8.1.1/337/RSUD-Rdk/XI/2026 · Data Agregat Teranonimisasi (UU PDP)
                </div>
              </div>

              <div className="text-center space-y-0.5">
                <div className="text-xs font-extrabold uppercase tracking-wide text-[#0F1E17]">
                  LAPORAN EFISIENSI BARBER-JOHNSON &amp; MUTU RAWAT INAP
                </div>
                <div className="text-[10px] text-[#55695E]">
                  Cakupan: <strong>{analytics.scopeLabel}</strong> · Periode: <strong>{analytics.periodLabel}</strong>
                </div>
              </div>

              {/* 8 KPI Summary */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {[
                  { k: 'BOR', v: `${eff.bor}%`, sub: `Ideal ${s.borMin}–${s.borMax}%` },
                  { k: 'ALOS', v: `${eff.alos} hr`, sub: `Ideal ${s.alosMin}–${s.alosMax} hr` },
                  { k: 'TOI', v: `${eff.toi} hr`, sub: `Ideal ${s.toiMin}–${s.toiMax} hr` },
                  { k: 'BTO (Thn)', v: `${eff.btoAnnualized}x`, sub: `Ideal ${s.btoMinThn}–${s.btoMaxThn}x` },
                  { k: 'NDR', v: `${eff.ndr}‰`, sub: `Maks ${s.ndrMaxPermil}‰` },
                  { k: 'GDR', v: `${eff.gdr}‰`, sub: `Maks ${s.gdrMaxPermil}‰` },
                  { k: 'Admisi / Pulang', v: `${eff.pasienMasuk} / ${eff.pasienKeluarTotal}`, sub: `Hari Rwt: ${eff.hariPerawatan}` },
                  { k: 'Sensus Shift', v: `${analytics.censusCompliancePct}%`, sub: `Asesmen 24J: ${analytics.asesmenAwalTotal.pct}%` },
                ].map((box) => (
                  <div key={box.k} className="rounded-xl bg-[#F6F9F7] border border-[#DCE5DF] p-2.5">
                    <div className="text-[9px] font-bold text-[#55695E] uppercase">{box.k}</div>
                    <div className="text-sm font-extrabold font-mono tabular-nums text-[#064E3B]">{box.v}</div>
                    <div className="text-[9px] text-[#55695E]">{box.sub}</div>
                  </div>
                ))}
              </div>

              {/* 5 Zona Table */}
              <div>
                <div className="text-[11px] font-bold text-[#064E3B] mb-1.5">1. Perbandingan Kinerja 5 Zona Rawat Inap</div>
                <table className="w-full text-left border-collapse text-[10px]">
                  <thead>
                    <tr className="bg-[#064E3B] text-white">
                      <th className="py-1.5 px-2">Zona</th>
                      <th className="py-1.5 px-1.5 text-right">Bed</th>
                      <th className="py-1.5 px-1.5 text-right">Aktif</th>
                      <th className="py-1.5 px-1.5 text-right">Admisi</th>
                      <th className="py-1.5 px-1.5 text-right">Pulang</th>
                      <th className="py-1.5 px-1.5 text-right">BOR</th>
                      <th className="py-1.5 px-1.5 text-right">ALOS</th>
                      <th className="py-1.5 px-1.5 text-right">TOI</th>
                      <th className="py-1.5 px-1.5 text-right">NDR</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E6EEE9]">
                    {analytics.byZone.map((z) => (
                      <tr key={z.kodeZona}>
                        <td className="py-1 px-2 font-semibold">{z.namaZona}</td>
                        <td className="py-1 px-1.5 text-right font-mono">{z.totalBed}</td>
                        <td className="py-1 px-1.5 text-right font-mono">{z.aktif}</td>
                        <td className="py-1 px-1.5 text-right font-mono">{z.admisi}</td>
                        <td className="py-1 px-1.5 text-right font-mono">{z.pulang}</td>
                        <td className="py-1 px-1.5 text-right font-mono font-bold">{z.bor}%</td>
                        <td className="py-1 px-1.5 text-right font-mono">{z.alos}</td>
                        <td className="py-1 px-1.5 text-right font-mono">{z.toi}</td>
                        <td className="py-1 px-1.5 text-right font-mono">{z.ndr}‰</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* 10 Indikator Mutu */}
              <div>
                <div className="text-[11px] font-bold text-[#064E3B] mb-1.5">2. Capaian 10 Indikator Mutu Rawat Inap</div>
                <table className="w-full text-left border-collapse text-[10px]">
                  <thead>
                    <tr className="bg-[#15803D] text-white">
                      <th className="py-1.5 px-2">Kat.</th>
                      <th className="py-1.5 px-2">Indikator Mutu</th>
                      <th className="py-1.5 px-1.5 text-right">N / D</th>
                      <th className="py-1.5 px-1.5 text-right">Capaian</th>
                      <th className="py-1.5 px-1.5 text-right">Target</th>
                      <th className="py-1.5 px-2 text-right">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E6EEE9]">
                    {analytics.indicators.map((ind) => (
                      <tr key={ind.kode}>
                        <td className="py-1 px-2 font-mono">{ind.kategori}</td>
                        <td className="py-1 px-2">{ind.nama}</td>
                        <td className="py-1 px-1.5 text-right font-mono">{ind.numerator}/{ind.denominator}</td>
                        <td className="py-1 px-1.5 text-right font-mono font-bold">{ind.capaian}%</td>
                        <td className="py-1 px-1.5 text-right font-mono">{ind.targetLabel}</td>
                        <td className={`py-1 px-2 text-right font-bold ${ind.status === 'TERCAPAI' ? 'text-[#15803D]' : 'text-amber-700'}`}>
                          {ind.status}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Bayi Rawat Gabung (Non-BOR) Pink Box */}
              <div className="rounded-xl bg-[#FDF2F8] border border-[#FBCFE8] p-3 space-y-1.5">
                <div className="flex items-center gap-1.5 text-[11px] font-bold text-[#9D174D]">
                  <Baby className="w-3.5 h-3.5 text-[#BE185D]" />
                  <span>3. Bayi Rawat Gabung (Non-BOR Kemenkes — Terpisah dari Kapasitas Bed Dewasa)</span>
                </div>
                <div className="grid grid-cols-5 gap-2 text-[10px]">
                  <div>Aktif Saat Ini: <strong className="font-mono text-[#831843]">{bayi.aktifSaatIni}</strong></div>
                  <div>Total Periode: <strong className="font-mono text-[#831843]">{bayi.totalPeriode}</strong></div>
                  <div>Normal / SC: <strong className="font-mono text-[#831843]">{bayi.normalPeriode}/{bayi.scPeriode}</strong></div>
                  <div>Pulang Ibu: <strong className="font-mono text-[#831843]">{bayi.pulangBersamaIbu}</strong></div>
                  <div>Perina / NICU: <strong className="font-mono text-[#831843]">{bayi.pindahPerina}/{bayi.pindahNicu}</strong></div>
                </div>
              </div>

              {/* RTL PDSA */}
              <div className="rounded-xl bg-[#F6F9F7] border border-[#DCE5DF] p-3 space-y-1">
                <div className="text-[11px] font-bold text-[#064E3B]">4. Analisis &amp; Rencana Tindak Lanjut (RTL PDSA)</div>
                <div className="space-y-1 text-[10px] text-[#334155] leading-relaxed">
                  {rtlLines.map((line, idx) => (
                    <p key={idx}>{line}</p>
                  ))}
                </div>
              </div>

              {/* Dual Signature Block */}
              <div className="grid grid-cols-2 gap-6 pt-4 text-[10px]">
                <div className="space-y-1">
                  <div>Mengetahui,</div>
                  <div className="font-semibold">{signatories.jabatanMengetahui || 'Kepala Bidang Pelayanan Medis'}</div>
                  <div className="h-12" />
                  <div className="font-bold underline">{signatories.namaMengetahui || '........................................'}</div>
                  {signatories.nipMengetahui && <div className="font-mono text-[9px]">NIP. {signatories.nipMengetahui}</div>}
                </div>
                <div className="space-y-1">
                  <div>Karawang, {todayDmy}</div>
                  <div className="font-semibold">{signatories.jabatanPembuat || 'Kepala Instalasi Rawat Inap'}</div>
                  <div className="h-12" />
                  <div className="font-bold underline">{signatories.namaPembuat || user.namaLengkap}</div>
                  {signatories.nipPembuat && <div className="font-mono text-[9px]">NIP. {signatories.nipPembuat}</div>}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* PPTX 10-SLIDE LIVE PREVIEW */}
        {previewMode === 'pptx' && (
          <div className="bg-white dark:bg-[#111D18] border border-[#DCE5DF] dark:border-[#243B31] rounded-3xl p-4 sm:p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div className="text-xs font-bold text-[#0F1E17] dark:text-white">
                Slide {slideIdx + 1} / 10 — {slideTitles[slideIdx]}
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={slideIdx === 0}
                  onClick={() => setSlideIdx((p) => Math.max(0, p - 1))}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-[#DCE5DF] dark:border-[#243B31] text-xs font-semibold cursor-pointer disabled:opacity-40"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                  Sebelumnya
                </button>
                <button
                  type="button"
                  disabled={slideIdx === 9}
                  onClick={() => setSlideIdx((p) => Math.min(9, p + 1))}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[#064E3B] dark:bg-[#15803D] text-white text-xs font-semibold cursor-pointer disabled:opacity-40"
                >
                  Berikutnya
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {/* 16:9 Slide Stage */}
            <div className="aspect-video w-full rounded-2xl overflow-hidden border border-[#DCE5DF] dark:border-[#243B31] shadow-md bg-white text-[#0F1E17] flex flex-col">
              {slideIdx === 0 && (
                <div className="flex-1 bg-[#064E3B] text-white p-8 flex flex-col justify-between">
                  <div className="text-xs font-bold tracking-widest text-[#86EFAC]">
                    RSUD RENGASDENGKLOK · KABUPATEN KARAWANG
                  </div>
                  <div className="space-y-3">
                    <h2 className="text-2xl sm:text-4xl font-extrabold leading-tight">
                      Laporan Efisiensi &amp; Mutu<br />Instalasi Rawat Inap
                    </h2>
                    <p className="text-sm sm:text-base text-[#D1FAE5]">
                      {analytics.scopeLabel} · {analytics.periodLabel}
                    </p>
                  </div>
                  <div className="text-xs text-[#A7F3D0]">
                    Disusun oleh: {signatories.namaPembuat || user.namaLengkap} ({signatories.jabatanPembuat})
                  </div>
                </div>
              )}

              {slideIdx === 1 && (
                <div className="flex-1 flex flex-col">
                  <div className="bg-[#064E3B] text-white px-6 py-3">
                    <div className="text-base font-bold">Ringkasan Eksekutif</div>
                    <div className="text-[11px] text-[#D1FAE5]">{analytics.scopeLabel} · {analytics.periodLabel}</div>
                  </div>
                  <div className="p-5 flex-1 flex flex-col justify-between gap-3">
                    <div className="grid grid-cols-3 gap-3">
                      {[
                        ['BOR', `${eff.bor}%`, `Ideal ${s.borMin}–${s.borMax}%`],
                        ['ALOS', `${eff.alos} hr`, `Ideal ${s.alosMin}–${s.alosMax} hr`],
                        ['TOI', `${eff.toi} hr`, `Ideal ${s.toiMin}–${s.toiMax} hr`],
                        ['BTO (Thn)', `${eff.btoAnnualized}x`, `Ideal ${s.btoMinThn}–${s.btoMaxThn}x`],
                        ['NDR', `${eff.ndr}‰`, `Maks ${s.ndrMaxPermil}‰`],
                        ['GDR', `${eff.gdr}‰`, `Maks ${s.gdrMaxPermil}‰`],
                      ].map(([k, v, sub]) => (
                        <div key={k} className="rounded-xl bg-[#F3FAF5] border border-[#C6E4D0] p-3">
                          <div className="text-[10px] font-bold text-[#15803D]">{k}</div>
                          <div className="text-xl font-extrabold font-mono">{v}</div>
                          <div className="text-[10px] text-[#55695E]">{sub}</div>
                        </div>
                      ))}
                    </div>
                    <div className="rounded-xl bg-[#FDF2F8] border border-[#FBCFE8] px-4 py-2.5 text-[11px] font-bold text-[#9D174D]">
                      Bayi Rawat Gabung (Non-BOR): Aktif {bayi.aktifSaatIni} · Periode {bayi.totalPeriode} (Normal {bayi.normalPeriode}, SC {bayi.scPeriode}) · Pulang Ibu {bayi.pulangBersamaIbu} · Perina {bayi.pindahPerina} / NICU {bayi.pindahNicu}
                    </div>
                  </div>
                </div>
              )}

              {slideIdx === 2 && (
                <div className="flex-1 flex flex-col">
                  <div className="bg-[#064E3B] text-white px-6 py-3">
                    <div className="text-base font-bold">Evaluasi Diagram Barber-Johnson</div>
                    <div className="text-[11px] text-[#D1FAE5]">Analisis posisi daerah efisien rumah sakit</div>
                  </div>
                  <div className="p-6 space-y-4">
                    <div className={`text-sm font-bold ${analytics.barberJohnsonPoint.inEfficientRegion ? 'text-[#15803D]' : 'text-amber-700'}`}>
                      Titik Aktual: TOI {analytics.barberJohnsonPoint.toi} hr · ALOS {analytics.barberJohnsonPoint.alos} hr · BOR {eff.bor}% —{' '}
                      {analytics.barberJohnsonPoint.inEfficientRegion ? 'DI DALAM DAERAH EFISIEN' : 'PERLU EVALUASI EFISIENSI'}
                    </div>
                    <table className="w-full text-xs border border-[#DCE5DF]">
                      <thead>
                        <tr className="bg-[#F3FAF5] text-[#064E3B]">
                          <th className="p-2 text-left border-b">Parameter</th>
                          <th className="p-2 text-right border-b">Nilai Aktual</th>
                          <th className="p-2 text-right border-b">Batas Ideal</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#E6EEE9]">
                        <tr><td className="p-2">BOR</td><td className="p-2 text-right font-mono font-bold">{eff.bor}%</td><td className="p-2 text-right">{s.borMin}% – {s.borMax}%</td></tr>
                        <tr><td className="p-2">ALOS</td><td className="p-2 text-right font-mono font-bold">{eff.alos} hari</td><td className="p-2 text-right">{s.alosMin} – {s.alosMax} hari</td></tr>
                        <tr><td className="p-2">TOI</td><td className="p-2 text-right font-mono font-bold">{eff.toi} hari</td><td className="p-2 text-right">{s.toiMin} – {s.toiMax} hari</td></tr>
                        <tr><td className="p-2">BTO (Setahunkan)</td><td className="p-2 text-right font-mono font-bold">{eff.btoAnnualized}x / thn</td><td className="p-2 text-right">{s.btoMinThn} – {s.btoMaxThn}x / thn</td></tr>
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {slideIdx === 3 && (
                <div className="flex-1 flex flex-col">
                  <div className="bg-[#064E3B] text-white px-6 py-3">
                    <div className="text-base font-bold">Performa 5 Zona Rawat Inap</div>
                    <div className="text-[11px] text-[#D1FAE5]">Kapasitas {ranap.beds.length} tempat tidur (SK Dir. RSUD Rengasdengklok)</div>
                  </div>
                  <div className="p-5 overflow-auto">
                    <table className="w-full text-[11px] border border-[#DCE5DF]">
                      <thead>
                        <tr className="bg-[#F3FAF5] text-[#064E3B]">
                          <th className="p-2 text-left">Zona</th>
                          <th className="p-2 text-right">Bed</th>
                          <th className="p-2 text-right">Aktif</th>
                          <th className="p-2 text-right">Admisi</th>
                          <th className="p-2 text-right">Pulang</th>
                          <th className="p-2 text-right">BOR %</th>
                          <th className="p-2 text-right">ALOS</th>
                          <th className="p-2 text-right">TOI</th>
                          <th className="p-2 text-right">NDR</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#E6EEE9]">
                        {analytics.byZone.map((z) => (
                          <tr key={z.kodeZona}>
                            <td className="p-2 font-semibold">{z.namaZona}</td>
                            <td className="p-2 text-right font-mono">{z.totalBed}</td>
                            <td className="p-2 text-right font-mono">{z.aktif}</td>
                            <td className="p-2 text-right font-mono">{z.admisi}</td>
                            <td className="p-2 text-right font-mono">{z.pulang}</td>
                            <td className="p-2 text-right font-mono font-bold">{z.bor}%</td>
                            <td className="p-2 text-right font-mono">{z.alos}</td>
                            <td className="p-2 text-right font-mono">{z.toi}</td>
                            <td className="p-2 text-right font-mono">{z.ndr}‰</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {slideIdx === 4 && (
                <div className="flex-1 flex flex-col">
                  <div className="bg-[#064E3B] text-white px-6 py-3">
                    <div className="text-base font-bold">10 Indikator Mutu Rawat Inap</div>
                    <div className="text-[11px] text-[#D1FAE5]">IMP-U, INM, SPM, dan Perdir Standar Pelayanan</div>
                  </div>
                  <div className="p-4 overflow-auto">
                    <table className="w-full text-[10px] border border-[#DCE5DF]">
                      <thead>
                        <tr className="bg-[#F3FAF5] text-[#064E3B]">
                          <th className="p-1.5 text-left">Kat.</th>
                          <th className="p-1.5 text-left">Indikator</th>
                          <th className="p-1.5 text-right">N/D</th>
                          <th className="p-1.5 text-right">Capaian</th>
                          <th className="p-1.5 text-right">Target</th>
                          <th className="p-1.5 text-right">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#E6EEE9]">
                        {analytics.indicators.map((i) => (
                          <tr key={i.kode}>
                            <td className="p-1.5 font-mono">{i.kategori}</td>
                            <td className="p-1.5">{i.nama}</td>
                            <td className="p-1.5 text-right font-mono">{i.numerator}/{i.denominator}</td>
                            <td className="p-1.5 text-right font-mono font-bold">{i.capaian}%</td>
                            <td className="p-1.5 text-right font-mono">{i.targetLabel}</td>
                            <td className={`p-1.5 text-right font-bold ${i.status === 'TERCAPAI' ? 'text-[#15803D]' : 'text-amber-700'}`}>{i.status}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {slideIdx === 5 && (
                <div className="flex-1 flex flex-col">
                  <div className="bg-[#064E3B] text-white px-6 py-3">
                    <div className="text-base font-bold">Top 10 Diagnosis ICD-10</div>
                    <div className="text-[11px] text-[#D1FAE5]">Periode {analytics.periodLabel}</div>
                  </div>
                  <div className="p-5 overflow-auto">
                    <table className="w-full text-[11px] border border-[#DCE5DF]">
                      <thead>
                        <tr className="bg-[#F3FAF5] text-[#064E3B]">
                          <th className="p-1.5 text-left">No</th>
                          <th className="p-1.5 text-left">Kode</th>
                          <th className="p-1.5 text-left">Diagnosis</th>
                          <th className="p-1.5 text-right">Kasus</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#E6EEE9]">
                        {(analytics.topIcd10.length ? analytics.topIcd10 : [{ kode: '-', nama: 'Belum ada data', jumlah: 0 }]).map((x, idx) => (
                          <tr key={x.kode + idx}>
                            <td className="p-1.5 font-mono">{idx + 1}</td>
                            <td className="p-1.5 font-mono font-bold">{x.kode}</td>
                            <td className="p-1.5">{x.nama}</td>
                            <td className="p-1.5 text-right font-mono font-bold">{x.jumlah}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {slideIdx === 6 && (
                <div className="flex-1 flex flex-col">
                  <div className="bg-[#064E3B] text-white px-6 py-3">
                    <div className="text-base font-bold">Tren Bulanan Rawat Inap ({year})</div>
                    <div className="text-[11px] text-[#D1FAE5]">Januari – Desember</div>
                  </div>
                  <div className="p-4 overflow-auto">
                    <table className="w-full text-[10px] border border-[#DCE5DF]">
                      <thead>
                        <tr className="bg-[#F3FAF5] text-[#064E3B]">
                          <th className="p-1.5 text-left">Bulan</th>
                          <th className="p-1.5 text-right">Admisi</th>
                          <th className="p-1.5 text-right">Pulang</th>
                          <th className="p-1.5 text-right">BOR %</th>
                          <th className="p-1.5 text-right">ALOS</th>
                          <th className="p-1.5 text-right">TOI</th>
                          <th className="p-1.5 text-right">Visite %</th>
                          <th className="p-1.5 text-right">Asesmen %</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#E6EEE9]">
                        {analytics.monthly.map((m) => (
                          <tr key={m.monthIndex}>
                            <td className="p-1 font-semibold">{m.shortLabel}</td>
                            <td className="p-1 text-right font-mono">{m.admisi}</td>
                            <td className="p-1 text-right font-mono">{m.pulang}</td>
                            <td className="p-1 text-right font-mono font-bold">{m.bor}%</td>
                            <td className="p-1 text-right font-mono">{m.alos}</td>
                            <td className="p-1 text-right font-mono">{m.toi}</td>
                            <td className="p-1 text-right font-mono">{m.visitePatuhPct}%</td>
                            <td className="p-1 text-right font-mono">{m.asesmen24JPct}%</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {slideIdx === 7 && (
                <div className="flex-1 flex flex-col">
                  <div className="bg-[#064E3B] text-white px-6 py-3">
                    <div className="text-base font-bold">Distribusi Jaminan &amp; Alur Pasien</div>
                    <div className="text-[11px] text-[#D1FAE5]">Jaminan (termasuk UHC / Karawang Sehat) dan Asal Masuk</div>
                  </div>
                  <div className="p-5 grid grid-cols-2 gap-4 overflow-auto">
                    <div className="border border-[#DCE5DF] rounded-xl p-3">
                      <div className="text-xs font-bold text-[#064E3B] mb-2">Jenis Jaminan</div>
                      {analytics.byJaminan.slice(0, 6).map((j) => (
                        <div key={j.label} className="flex justify-between py-1 text-[11px] border-b border-[#EEF3F0] last:border-0">
                          <span>{j.label}</span>
                          <strong className="font-mono">{j.jumlah}</strong>
                        </div>
                      ))}
                    </div>
                    <div className="border border-[#DCE5DF] rounded-xl p-3">
                      <div className="text-xs font-bold text-[#064E3B] mb-2">Asal Masuk</div>
                      {analytics.byAsalMasuk.slice(0, 6).map((a) => (
                        <div key={a.label} className="flex justify-between py-1 text-[11px] border-b border-[#EEF3F0] last:border-0">
                          <span>{a.label}</span>
                          <strong className="font-mono">{a.jumlah}</strong>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {slideIdx === 8 && (
                <div className="flex-1 flex flex-col">
                  <div className="bg-[#064E3B] text-white px-6 py-3">
                    <div className="text-base font-bold">Analisis &amp; Rencana Tindak Lanjut (RTL PDSA)</div>
                    <div className="text-[11px] text-[#D1FAE5]">Fokus peningkatan mutu dan efisiensi Rawat Inap</div>
                  </div>
                  <div className="p-6 space-y-2.5 text-xs text-[#0F1E17] overflow-auto">
                    {rtlLines.map((line, i) => (
                      <div key={i} className="p-2.5 rounded-xl bg-[#F6F9F7] border border-[#DCE5DF]">
                        {line}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {slideIdx === 9 && (
                <div className="flex-1 bg-[#064E3B] text-white p-8 flex flex-col items-center justify-center text-center space-y-4">
                  <h2 className="text-3xl sm:text-4xl font-extrabold">Terima Kasih</h2>
                  <p className="text-sm text-[#D1FAE5]">
                    RSUD Rengasdengklok · SIM-YANMED &amp; Penunjang Medis<br />
                    Data agregat teranonimisasi sesuai ketentuan UU PDP
                  </p>
                  <div className="pt-4 grid grid-cols-2 gap-8 text-xs text-[#A7F3D0]">
                    <div>
                      <div className="font-semibold">Mengetahui</div>
                      <div className="font-bold text-white mt-1">{signatories.namaMengetahui}</div>
                      <div className="text-[10px]">{signatories.jabatanMengetahui}</div>
                    </div>
                    <div>
                      <div className="font-semibold">Pembuat Laporan</div>
                      <div className="font-bold text-white mt-1">{signatories.namaPembuat || user.namaLengkap}</div>
                      <div className="text-[10px]">{signatories.jabatanPembuat}</div>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Slide Number Selector */}
            <div className="flex flex-wrap items-center justify-center gap-1.5">
              {slideTitles.map((title, idx) => (
                <button
                  key={title}
                  type="button"
                  onClick={() => setSlideIdx(idx)}
                  className={`px-2.5 py-1 rounded-xl text-[11px] font-semibold cursor-pointer ${
                    slideIdx === idx
                      ? 'bg-[#064E3B] dark:bg-[#15803D] text-white'
                      : 'bg-[#F3F6F4] dark:bg-[#0D1713] text-[#55695E] dark:text-[#9BB2A5] hover:text-[#0F1E17] dark:hover:text-white'
                  }`}
                >
                  {idx + 1}. {title}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
