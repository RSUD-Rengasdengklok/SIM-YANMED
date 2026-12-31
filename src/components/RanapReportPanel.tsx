import { useEffect, useMemo, useState } from 'react';
import type {
  RanapBootstrapBundle,
  RanapReportSignatories,
  RanapZoneCode,
  UserProfile,
} from '../shared/types';
import { computeRanapAnalytics, MONTH_LABELS_ID, RANAP_ZONES } from '../shared/ranap';
import { formatDmy, formatIndoDateTime } from '../shared/dateUtils';
import { buildDefaultRanapSignatories } from '../lib/ranapExports';
import type { OfficialSignatoryPair } from '../lib/officialLetterhead';
import {
  OfficialA4KopSurat,
  OfficialA4SignatureBlock,
  OfficialPptxSlideFrame,
  UnitReportWorkspaceShell,
} from './OfficialReportLetterhead';

interface RanapReportPanelProps {
  ranap: RanapBootstrapBundle;
  user: UserProfile;
  onToast: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

const SIGNATORIES_STORAGE_KEY = 'ranap_report_signatories_v1';

const INPUT_CLS =
  'w-full px-3 py-1.5 rounded-xl bg-[#F6FAF7] dark:bg-[#0B1410] border border-[#DCE5DF] dark:border-[#243B31] text-xs font-semibold text-[#0F1E17] dark:text-white focus:outline-none focus:border-[#15803D]';
const LABEL_CLS = 'block text-[11px] font-semibold text-[#55695E] dark:text-[#9BB2A5] mb-1';

const SLIDE_TITLES = [
  'Sampul Laporan Rawat Inap',
  'Ringkasan Eksekutif & Bayi Rawat Gabung',
  'Evaluasi Diagram Barber-Johnson',
  'Performa 5 Zona Rawat Inap',
  '10 Indikator Mutu Rawat Inap',
  'Top 10 Diagnosis ICD-10',
  'Tren Bulanan Rawat Inap',
  'Distribusi Jaminan & Alur Pasien',
  'Analisis Mutu & RTL PDSA',
  'Pengesahan & Penutup',
];

function loadSavedSignatories(user: UserProfile, rtlAuto: string): RanapReportSignatories {
  const defaults = buildDefaultRanapSignatories(user, rtlAuto);
  try {
    const raw = localStorage.getItem(SIGNATORIES_STORAGE_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw) as Partial<RanapReportSignatories>;
    return {
      ...defaults,
      jabatanPembuat: parsed.jabatanPembuat ?? defaults.jabatanPembuat,
      namaPembuat: parsed.namaPembuat ?? defaults.namaPembuat,
      nipPembuat: parsed.nipPembuat ?? defaults.nipPembuat,
      jabatanMengetahui: parsed.jabatanMengetahui ?? defaults.jabatanMengetahui,
      namaMengetahui: parsed.namaMengetahui ?? defaults.namaMengetahui,
      nipMengetahui: parsed.nipMengetahui ?? defaults.nipMengetahui,
      rtlPdsa: rtlAuto,
    };
  } catch {
    return defaults;
  }
}

export function RanapReportPanel({ ranap, user, onToast }: RanapReportPanelProps) {
  const now = new Date();
  const [previewMode, setPreviewMode] = useState<'pdf' | 'pptx'>('pdf');
  const [slideIndex, setSlideIndex] = useState(1);

  const [zoneScope, setZoneScope] = useState<RanapZoneCode | 'ALL'>('ALL');
  const [periodType, setPeriodType] = useState<'Bulanan' | 'Triwulan' | 'Tahunan'>('Bulanan');
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth() + 1);
  const [quarter, setQuarter] = useState<'Q1' | 'Q2' | 'Q3' | 'Q4'>('Q4');
  const [downloading, setDownloading] = useState<'PDF' | 'PPTX' | 'XLSX' | null>(null);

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
        ranap.references,
        ranap.sensusShifts || []
      ),
    [
      ranap.beds,
      ranap.episodes,
      ranap.qualityLogs,
      ranap.settings,
      ranap.bayiRawatGabung,
      ranap.references,
      ranap.sensusShifts,
      zoneScope,
      periodType,
      year,
      month,
      quarter,
    ]
  );

  const [signatories, setSignatories] = useState<RanapReportSignatories>(() =>
    loadSavedSignatories(user, analytics.rtlAuto)
  );
  const [rtlEditedManually, setRtlEditedManually] = useState(false);

  useEffect(() => {
    if (!rtlEditedManually) {
      setSignatories((prev) => ({ ...prev, rtlPdsa: analytics.rtlAuto }));
    }
  }, [analytics.rtlAuto, rtlEditedManually]);

  const handleSignatoriesPatch = (patch: Partial<OfficialSignatoryPair>) => {
    setSignatories((prev) => {
      const next: RanapReportSignatories = {
        ...prev,
        jabatanMengetahui: patch.mengetahuiJabatan ?? prev.jabatanMengetahui,
        namaMengetahui: patch.mengetahuiNama ?? prev.namaMengetahui,
        nipMengetahui: patch.mengetahuiNip ?? prev.nipMengetahui,
        jabatanPembuat: patch.pembuatJabatan ?? prev.jabatanPembuat,
        namaPembuat: patch.pembuatNama ?? prev.namaPembuat,
        nipPembuat: patch.pembuatNip ?? prev.nipPembuat,
      };
      try {
        localStorage.setItem(
          SIGNATORIES_STORAGE_KEY,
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
        // ignore quota errors
      }
      return next;
    });
  };

  const officialSig: OfficialSignatoryPair = {
    mengetahuiJabatan: signatories.jabatanMengetahui,
    mengetahuiNama: signatories.namaMengetahui,
    mengetahuiNip: signatories.nipMengetahui,
    pembuatJabatan: signatories.jabatanPembuat,
    pembuatNama: signatories.namaPembuat,
    pembuatNip: signatories.nipPembuat,
  };

  const handleResetRtl = () => {
    setRtlEditedManually(false);
    setSignatories((prev) => ({ ...prev, rtlPdsa: analytics.rtlAuto }));
    onToast('Analisis & RTL PDSA dikembalikan ke hasil otomatis.', 'info');
  };

  const handleDownloadPdf = async () => {
    setDownloading('PDF');
    try {
      const { exportRanapPdf } = await import('../lib/ranapExports');
      await exportRanapPdf(analytics, ranap.settings, user, signatories);
      onToast('Laporan Resmi PDF A4 Rawat Inap berhasil diunduh.', 'success');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Gagal membuat file PDF.', 'error');
    } finally {
      setDownloading(null);
    }
  };

  const handleDownloadPptx = async () => {
    setDownloading('PPTX');
    try {
      const { exportRanapPptx } = await import('../lib/ranapExports');
      await exportRanapPptx(analytics, ranap.settings, user, signatories);
      onToast('Presentasi PPTX Rawat Inap (10 Slide) berhasil diunduh.', 'success');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Gagal membuat file PPTX.', 'error');
    } finally {
      setDownloading(null);
    }
  };

  const handleDownloadExcel = async () => {
    setDownloading('XLSX');
    try {
      const { exportRanapExcel } = await import('../lib/ranapExports');
      exportRanapExcel(analytics, ranap.settings, ranap.bayiRawatGabung || []);
      onToast('Workbook Excel Rawat Inap (.xlsx) berhasil diunduh.', 'success');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Gagal membuat file Excel.', 'error');
    } finally {
      setDownloading(null);
    }
  };

  const eff = analytics.efficiency;
  const s = ranap.settings;
  const bayi = analytics.bayiRawatGabung;
  const sensus = analytics.sensusCompliance;
  const todayDmy = formatDmy(new Date().toISOString().slice(0, 10));
  const printedAt = formatIndoDateTime(new Date().toISOString());
  const rtlLines = (signatories.rtlPdsa || analytics.rtlAuto || '')
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);

  const filterBar = (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
      <div>
        <label className={LABEL_CLS}>Cakupan Zona Rawat Inap</label>
        <select
          value={zoneScope}
          onChange={(e) => setZoneScope(e.target.value as RanapZoneCode | 'ALL')}
          className={INPUT_CLS}
        >
          <option value="ALL">Semua 5 Zona ({ranap.beds.length} Bed)</option>
          {RANAP_ZONES.map((z) => (
            <option key={z.kode} value={z.kode}>
              {z.nama}
            </option>
          ))}
        </select>
      </div>
      <div>
        <label className={LABEL_CLS}>Tipe Periode</label>
        <select
          value={periodType}
          onChange={(e) => setPeriodType(e.target.value as 'Bulanan' | 'Triwulan' | 'Tahunan')}
          className={INPUT_CLS}
        >
          <option value="Bulanan">Bulanan</option>
          <option value="Triwulan">Triwulan</option>
          <option value="Tahunan">Tahunan</option>
        </select>
      </div>
      <div>
        <label className={LABEL_CLS}>Tahun</label>
        <input
          type="number"
          value={year}
          onChange={(e) => setYear(Number(e.target.value) || now.getFullYear())}
          className={`${INPUT_CLS} font-mono tabular-nums`}
        />
      </div>
      {periodType === 'Bulanan' ? (
        <div>
          <label className={LABEL_CLS}>Bulan</label>
          <select
            value={month}
            onChange={(e) => setMonth(Number(e.target.value))}
            className={INPUT_CLS}
          >
            {MONTH_LABELS_ID.map((m, i) => (
              <option key={m} value={i + 1}>
                {m}
              </option>
            ))}
          </select>
        </div>
      ) : periodType === 'Triwulan' ? (
        <div>
          <label className={LABEL_CLS}>Triwulan</label>
          <select
            value={quarter}
            onChange={(e) => setQuarter(e.target.value as 'Q1' | 'Q2' | 'Q3' | 'Q4')}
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
            Rekap 12 Bulan Penuh · {year}
          </div>
        </div>
      )}
    </div>
  );

  const a4Preview = (
    <div className="space-y-5 text-slate-900">
      <OfficialA4KopSurat
        reportTitle="Laporan Efisiensi Barber-Johnson & Mutu Rawat Inap"
        unitName={`Instalasi Rawat Inap · ${analytics.scopeLabel}`}
        periodLabel={analytics.periodLabel}
        printedAt={printedAt}
        extraMeta={`SK Dir. ${eff.jumlahBed} Bed · Data Agregat Tanpa Identitas Pasien`}
      />

      {/* Bagian 1: Ringkasan KPI Efisiensi & Sensus */}
      <div className="space-y-2">
        <div className="text-[11px] font-extrabold text-[#064E3B] uppercase tracking-wide">
          1. Ringkasan Efisiensi Barber-Johnson &amp; Kepatuhan Sensus
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {[
            { l: 'BOR', v: `${eff.bor}%`, sub: `Ideal ${s.borMin}–${s.borMax}%` },
            { l: 'ALOS', v: `${eff.alos} hr`, sub: `Ideal ${s.alosMin}–${s.alosMax} hr` },
            { l: 'TOI', v: `${eff.toi} hr`, sub: `Ideal ${s.toiMin}–${s.toiMax} hr` },
            { l: 'BTO (Thn)', v: `${eff.btoAnnualized}x`, sub: `Ideal ${s.btoMinThn}–${s.btoMaxThn}x` },
            { l: 'NDR', v: `${eff.ndr}‰`, sub: `Maks ${s.ndrMaxPermil}‰` },
            { l: 'GDR', v: `${eff.gdr}‰`, sub: `Maks ${s.gdrMaxPermil}‰` },
            { l: 'Kepatuhan Sensus', v: `${sensus.pct}%`, sub: `${sensus.filled}/${sensus.expected} shift` },
            { l: 'Hari Perawatan', v: `${eff.hariPerawatan}`, sub: `Basis: ${sensus.hpSource}` },
          ].map((k) => (
            <div key={k.l} className="rounded-xl bg-[#F6FAF7] border border-[#DCE5DF] p-2.5">
              <div className="text-[10px] font-bold text-[#15803D]">{k.l}</div>
              <div className="text-base font-extrabold font-mono tabular-nums text-[#0F1E17]">{k.v}</div>
              <div className="text-[9px] text-slate-500">{k.sub}</div>
            </div>
          ))}
        </div>
      </div>

      {/* Bagian 2: Performa 5 Zona */}
      <div className="space-y-1.5">
        <div className="text-[11px] font-extrabold text-[#064E3B] uppercase tracking-wide">
          2. Performa 5 Zona Rawat Inap ({eff.jumlahBed} Bed)
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-[10px] border-collapse border border-slate-200">
            <thead>
              <tr className="bg-[#064E3B] text-white">
                <th className="p-1.5 text-left">Zona</th>
                <th className="p-1.5 text-right">Bed</th>
                <th className="p-1.5 text-right">Aktif</th>
                <th className="p-1.5 text-right">Adm</th>
                <th className="p-1.5 text-right">Plg</th>
                <th className="p-1.5 text-right">BOR</th>
                <th className="p-1.5 text-right">ALOS</th>
                <th className="p-1.5 text-right">TOI</th>
                <th className="p-1.5 text-right">NDR</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 font-mono tabular-nums">
              {analytics.byZone.map((z) => (
                <tr key={z.kodeZona}>
                  <td className="p-1.5 font-sans font-semibold">{z.namaZona}</td>
                  <td className="p-1.5 text-right">{z.totalBed}</td>
                  <td className="p-1.5 text-right">{z.aktif}</td>
                  <td className="p-1.5 text-right">{z.admisi}</td>
                  <td className="p-1.5 text-right">{z.pulang}</td>
                  <td className="p-1.5 text-right font-bold">{z.bor}%</td>
                  <td className="p-1.5 text-right">{z.alos}</td>
                  <td className="p-1.5 text-right">{z.toi}</td>
                  <td className="p-1.5 text-right">{z.ndr}‰</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Bagian 3: 10 Indikator Mutu */}
      <div className="space-y-1.5">
        <div className="text-[11px] font-extrabold text-[#064E3B] uppercase tracking-wide">
          3. 10 Indikator Mutu Rawat Inap
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-[10px] border-collapse border border-slate-200">
            <thead>
              <tr className="bg-[#15803D] text-white">
                <th className="p-1.5 text-left">Kat.</th>
                <th className="p-1.5 text-left">Indikator Mutu</th>
                <th className="p-1.5 text-right">N/D</th>
                <th className="p-1.5 text-right">Capaian</th>
                <th className="p-1.5 text-right">Target</th>
                <th className="p-1.5 text-right">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {analytics.indicators.map((i) => (
                <tr key={i.kode}>
                  <td className="p-1.5 font-bold text-[#15803D]">{i.kategori}</td>
                  <td className="p-1.5">{i.nama}</td>
                  <td className="p-1.5 text-right font-mono tabular-nums">{i.numerator}/{i.denominator}</td>
                  <td className="p-1.5 text-right font-mono font-bold tabular-nums">{i.capaian}%</td>
                  <td className="p-1.5 text-right font-mono tabular-nums">{i.targetLabel}</td>
                  <td className={`p-1.5 text-right font-bold ${i.status === 'TERCAPAI' ? 'text-[#15803D]' : 'text-amber-700'}`}>
                    {i.status}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Bagian 4: Bayi Rawat Gabung (Non-BOR Kemenkes) */}
      <div className="rounded-xl bg-[#FDF2F8] border border-[#FBCFE8] p-3 text-[11px] text-[#9D174D]">
        <strong>Bayi Rawat Gabung (Non-BOR Kemenkes):</strong> Aktif saat ini{' '}
        <span className="font-mono font-bold">{bayi.aktifSaatIni}</span> · Total periode{' '}
        <span className="font-mono font-bold">{bayi.totalPeriode}</span> (Normal {bayi.normalPeriode}, SC {bayi.scPeriode}) · Pulang bersama ibu{' '}
        <span className="font-mono font-bold">{bayi.pulangBersamaIbu}</span> · Eskalasi Perina {bayi.pindahPerina} / NICU {bayi.pindahNicu}
      </div>

      {/* Bagian 5: Top 10 ICD-10 */}
      <div className="space-y-1.5">
        <div className="text-[11px] font-extrabold text-[#064E3B] uppercase tracking-wide">
          4. Top 10 Diagnosis ICD-10
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-[10px]">
          {(analytics.topIcd10.length ? analytics.topIcd10 : [{ kode: '-', nama: 'Belum ada data diagnosis', jumlah: 0 }]).map((x, idx) => (
            <div key={`${x.kode}-${idx}`} className="flex items-center justify-between px-2.5 py-1.5 rounded-lg bg-slate-50 border border-slate-200">
              <span className="truncate">
                <strong className="font-mono text-[#064E3B] mr-1.5">{idx + 1}. {x.kode}</strong>
                {x.nama}
              </span>
              <span className="font-mono font-bold tabular-nums ml-2 shrink-0">{x.jumlah}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Bagian 6: Analisis & RTL PDSA */}
      <div className="space-y-1.5">
        <div className="text-[11px] font-extrabold text-[#064E3B] uppercase tracking-wide">
          5. Analisis Mutu &amp; Rencana Tindak Lanjut (RTL PDSA)
        </div>
        <div className="rounded-xl bg-slate-50 border border-slate-200 p-3 space-y-1 text-xs text-slate-700 leading-relaxed">
          {rtlLines.length > 0 ? (
            rtlLines.map((line, idx) => <p key={idx}>• {line}</p>)
          ) : (
            <p className="text-slate-500">Belum ada narasi analisis.</p>
          )}
        </div>
      </div>

      <OfficialA4SignatureBlock signatories={officialSig} todayDmy={todayDmy} />
    </div>
  );

  const renderPptxContent = () => {
    switch (slideIndex) {
      case 1:
        return (
          <div className="space-y-3 text-center">
            <div className="text-xs font-semibold uppercase tracking-widest text-emerald-200">
              Laporan Kinerja &amp; Mutu Layanan
            </div>
            <h2 className="text-2xl sm:text-3xl font-extrabold leading-tight">
              Instalasi Rawat Inap
            </h2>
            <p className="text-sm text-emerald-100">
              {analytics.scopeLabel} · Periode {analytics.periodLabel}
            </p>
            <p className="text-xs text-emerald-200 pt-2">
              Disusun oleh: {signatories.namaPembuat || user.namaLengkap} ({signatories.jabatanPembuat})
            </p>
          </div>
        );

      case 2:
        return (
          <div className="space-y-3">
            <div className="grid grid-cols-3 gap-2.5">
              {[
                ['BOR', `${eff.bor}%`, `Ideal ${s.borMin}–${s.borMax}%`],
                ['ALOS', `${eff.alos} hr`, `Ideal ${s.alosMin}–${s.alosMax} hr`],
                ['TOI', `${eff.toi} hr`, `Ideal ${s.toiMin}–${s.toiMax} hr`],
                ['BTO (Thn)', `${eff.btoAnnualized}x`, `Ideal ${s.btoMinThn}–${s.btoMaxThn}x`],
                ['NDR / GDR', `${eff.ndr}/${eff.gdr}‰`, `Maks ${s.ndrMaxPermil}/${s.gdrMaxPermil}‰`],
                ['Kepatuhan Sensus', `${sensus.pct}%`, `${sensus.filled}/${sensus.expected} shift · HP ${eff.hariPerawatan}`],
              ].map(([k, v, sub]) => (
                <div key={k} className="rounded-xl bg-[#F3FAF5] border border-[#C6E4D0] p-2.5">
                  <div className="text-[10px] font-bold text-[#15803D]">{k}</div>
                  <div className="text-lg font-extrabold font-mono tabular-nums text-[#0F1E17]">{v}</div>
                  <div className="text-[9px] text-[#55695E] truncate">{sub}</div>
                </div>
              ))}
            </div>
            <div className="rounded-xl bg-[#FDF2F8] border border-[#FBCFE8] px-3 py-2 text-[10px] font-semibold text-[#9D174D]">
              Bayi Rawat Gabung (Non-BOR): Aktif {bayi.aktifSaatIni} · Total Periode {bayi.totalPeriode} (Normal {bayi.normalPeriode}, SC {bayi.scPeriode}) · Pulang Ibu {bayi.pulangBersamaIbu} · Perina {bayi.pindahPerina} / NICU {bayi.pindahNicu}
            </div>
          </div>
        );

      case 3:
        return (
          <div className="space-y-3 text-xs">
            <div className={`p-3 rounded-xl font-bold ${analytics.barberJohnsonPoint.inEfficientRegion ? 'bg-[#E8F5EC] text-[#064E3B]' : 'bg-amber-50 text-amber-800'}`}>
              TOI = {analytics.barberJohnsonPoint.toi} hr · ALOS = {analytics.barberJohnsonPoint.alos} hr · BOR = {analytics.barberJohnsonPoint.bor}% · Status:{' '}
              {analytics.barberJohnsonPoint.inEfficientRegion ? 'DI DALAM DAERAH EFISIEN' : 'PERLU EVALUASI EFISIENSI'}
            </div>
            <table className="w-full text-[11px] border-collapse">
              <thead>
                <tr className="bg-[#064E3B] text-white text-left">
                  <th className="p-2">Parameter</th>
                  <th className="p-2 text-right">Aktual</th>
                  <th className="p-2 text-right">Batas Ideal</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 font-mono tabular-nums">
                <tr><td className="p-2 font-sans">BOR</td><td className="p-2 text-right font-bold">{eff.bor}%</td><td className="p-2 text-right">{s.borMin}–{s.borMax}%</td></tr>
                <tr><td className="p-2 font-sans">ALOS</td><td className="p-2 text-right font-bold">{eff.alos} hr</td><td className="p-2 text-right">{s.alosMin}–{s.alosMax} hr</td></tr>
                <tr><td className="p-2 font-sans">TOI</td><td className="p-2 text-right font-bold">{eff.toi} hr</td><td className="p-2 text-right">{s.toiMin}–{s.toiMax} hr</td></tr>
                <tr><td className="p-2 font-sans">BTO (Thn)</td><td className="p-2 text-right font-bold">{eff.btoAnnualized}x</td><td className="p-2 text-right">{s.btoMinThn}–{s.btoMaxThn}x</td></tr>
              </tbody>
            </table>
          </div>
        );

      case 4:
        return (
          <table className="w-full text-[10px] border-collapse">
            <thead>
              <tr className="bg-[#064E3B] text-white">
                <th className="p-1.5 text-left">Zona</th>
                <th className="p-1.5 text-right">Bed</th>
                <th className="p-1.5 text-right">Aktif</th>
                <th className="p-1.5 text-right">Adm</th>
                <th className="p-1.5 text-right">Plg</th>
                <th className="p-1.5 text-right">BOR</th>
                <th className="p-1.5 text-right">ALOS</th>
                <th className="p-1.5 text-right">TOI</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 font-mono tabular-nums">
              {analytics.byZone.map((z) => (
                <tr key={z.kodeZona}>
                  <td className="p-1.5 font-sans font-semibold">{z.namaZona}</td>
                  <td className="p-1.5 text-right">{z.totalBed}</td>
                  <td className="p-1.5 text-right">{z.aktif}</td>
                  <td className="p-1.5 text-right">{z.admisi}</td>
                  <td className="p-1.5 text-right">{z.pulang}</td>
                  <td className="p-1.5 text-right font-bold text-[#064E3B]">{z.bor}%</td>
                  <td className="p-1.5 text-right">{z.alos}</td>
                  <td className="p-1.5 text-right">{z.toi}</td>
                </tr>
              ))}
            </tbody>
          </table>
        );

      case 5:
        return (
          <table className="w-full text-[9.5px] border-collapse">
            <thead>
              <tr className="bg-[#15803D] text-white">
                <th className="p-1 text-left">Kat</th>
                <th className="p-1 text-left">Indikator</th>
                <th className="p-1 text-right">N/D</th>
                <th className="p-1 text-right">Capaian</th>
                <th className="p-1 text-right">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {analytics.indicators.map((i) => (
                <tr key={i.kode}>
                  <td className="p-1 font-bold text-[#15803D]">{i.kategori}</td>
                  <td className="p-1 truncate max-w-[240px]">{i.nama}</td>
                  <td className="p-1 text-right font-mono tabular-nums">{i.numerator}/{i.denominator}</td>
                  <td className="p-1 text-right font-mono font-bold tabular-nums">{i.capaian}%</td>
                  <td className={`p-1 text-right font-bold ${i.status === 'TERCAPAI' ? 'text-[#15803D]' : 'text-amber-700'}`}>{i.status}</td>
                </tr>
              ))}
            </tbody>
          </table>
        );

      case 6:
        return (
          <table className="w-full text-[10px] border-collapse">
            <thead>
              <tr className="bg-[#064E3B] text-white">
                <th className="p-1.5 text-left">No</th>
                <th className="p-1.5 text-left">ICD-10</th>
                <th className="p-1.5 text-left">Diagnosis</th>
                <th className="p-1.5 text-right">Kasus</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {(analytics.topIcd10.length ? analytics.topIcd10 : [{ kode: '-', nama: 'Belum ada data diagnosis', jumlah: 0 }]).map((x, idx) => (
                <tr key={`${x.kode}-${idx}`}>
                  <td className="p-1.5 font-mono">{idx + 1}</td>
                  <td className="p-1.5 font-mono font-bold text-[#064E3B]">{x.kode}</td>
                  <td className="p-1.5">{x.nama}</td>
                  <td className="p-1.5 text-right font-mono font-bold tabular-nums">{x.jumlah}</td>
                </tr>
              ))}
            </tbody>
          </table>
        );

      case 7:
        return (
          <table className="w-full text-[9.5px] border-collapse font-mono tabular-nums">
            <thead>
              <tr className="bg-[#15803D] text-white font-sans">
                <th className="p-1 text-left">Bln</th>
                <th className="p-1 text-right">Adm</th>
                <th className="p-1 text-right">Plg</th>
                <th className="p-1 text-right">BOR</th>
                <th className="p-1 text-right">ALOS</th>
                <th className="p-1 text-right">TOI</th>
                <th className="p-1 text-right">Visite</th>
                <th className="p-1 text-right">Asesmen</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {analytics.monthly.map((m) => (
                <tr key={m.shortLabel}>
                  <td className="p-1 font-sans font-semibold">{m.shortLabel}</td>
                  <td className="p-1 text-right">{m.admisi}</td>
                  <td className="p-1 text-right">{m.pulang}</td>
                  <td className="p-1 text-right font-bold">{m.bor}%</td>
                  <td className="p-1 text-right">{m.alos}</td>
                  <td className="p-1 text-right">{m.toi}</td>
                  <td className="p-1 text-right">{m.visitePatuhPct}%</td>
                  <td className="p-1 text-right">{m.asesmen24JPct}%</td>
                </tr>
              ))}
            </tbody>
          </table>
        );

      case 8: {
        const rows = [
          ...analytics.byJaminan.slice(0, 5).map((x) => ['Jaminan', x.label, x.jumlah] as const),
          ...analytics.byAsalMasuk.slice(0, 5).map((x) => ['Asal Masuk', x.label, x.jumlah] as const),
        ];
        return (
          <table className="w-full text-[10px] border-collapse">
            <thead>
              <tr className="bg-[#064E3B] text-white">
                <th className="p-1.5 text-left">Kelompok</th>
                <th className="p-1.5 text-left">Kategori</th>
                <th className="p-1.5 text-right">Jumlah</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {(rows.length ? rows : [['-', 'Belum ada data', 0] as const]).map(([g, l, n], idx) => (
                <tr key={`${g}-${l}-${idx}`}>
                  <td className="p-1.5 font-semibold text-[#15803D]">{g}</td>
                  <td className="p-1.5">{l}</td>
                  <td className="p-1.5 text-right font-mono font-bold tabular-nums">{n}</td>
                </tr>
              ))}
            </tbody>
          </table>
        );
      }

      case 9:
        return (
          <div className="space-y-2 text-xs text-slate-700">
            {rtlLines.length > 0 ? (
              rtlLines.map((line, i) => (
                <p key={i} className="leading-relaxed bg-[#F6FAF7] border border-[#DCE5DF] rounded-xl p-2.5">
                  • {line}
                </p>
              ))
            ) : (
              <p className="text-slate-500">Belum ada narasi RTL PDSA.</p>
            )}
          </div>
        );

      default:
        return (
          <div className="text-center space-y-3">
            <h2 className="text-3xl font-extrabold">Terima Kasih</h2>
            <p className="text-xs text-emerald-100 max-w-md mx-auto">
              RSUD Rengasdengklok · Instalasi Rawat Inap<br />
              Data agregat teranonimisasi sesuai ketentuan UU PDP
            </p>
            <div className="text-xs text-emerald-200 pt-2 space-y-1">
              <div>Pembuat: <strong>{signatories.namaPembuat || user.namaLengkap}</strong> ({signatories.jabatanPembuat})</div>
              <div>Mengetahui: <strong>{signatories.namaMengetahui}</strong> ({signatories.jabatanMengetahui})</div>
            </div>
          </div>
        );
    }
  };

  return (
    <UnitReportWorkspaceShell
      unitLabel={`Instalasi Rawat Inap · ${analytics.scopeLabel}`}
      periodLabel={analytics.periodLabel}
      pptxSlideCount={10}
      previewMode={previewMode}
      onPreviewModeChange={setPreviewMode}
      downloading={downloading}
      onDownloadPdf={handleDownloadPdf}
      onDownloadPptx={handleDownloadPptx}
      onDownloadExcel={handleDownloadExcel}
      excelLabel="Unduh Excel (.xlsx)"
      filterBar={filterBar}
      analisisText={signatories.rtlPdsa}
      onAnalisisChange={(val) => {
        setRtlEditedManually(true);
        setSignatories((prev) => ({ ...prev, rtlPdsa: val }));
      }}
      onResetAnalisis={handleResetRtl}
      analisisLabel="Analisis Mutu & RTL PDSA (Dapat Diedit)"
      signatories={officialSig}
      onSignatoriesChange={handleSignatoriesPatch}
      a4Preview={a4Preview}
      pptxPreview={
        <OfficialPptxSlideFrame
          slideIndex={slideIndex}
          totalSlides={10}
          slideTitle={SLIDE_TITLES[slideIndex - 1] || SLIDE_TITLES[0]}
          unitName={`Instalasi Rawat Inap · ${analytics.scopeLabel}`}
          periodLabel={analytics.periodLabel}
          isCover={slideIndex === 1 || slideIndex === 10}
          onSlideChange={setSlideIndex}
        >
          {renderPptxContent()}
        </OfficialPptxSlideFrame>
      }
    />
  );
}
