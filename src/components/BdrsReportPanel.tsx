import { useEffect, useMemo, useState } from 'react';
import type { BdrsBootstrapBundle, UserProfile } from '../shared/types';
import { BLOOD_COMPONENT_CODES, BLOOD_GROUPS, formatRupiah } from '../shared/bdrs';
import { formatDmy } from '../shared/dateUtils';
import {
  buildBdrsDefaultAnalysis,
  computeBdrsReportDataset,
  exportBdrsPdfA4,
  exportBdrsPptx8Slides,
} from '../lib/bdrsExports';
import type { OfficialSignatoryPair } from '../lib/officialLetterhead';
import {
  OfficialA4KopSurat,
  OfficialA4SignatureBlock,
  OfficialPptxSlideFrame,
  UnitReportWorkspaceShell,
  type UnitReportHistoryRow,
} from './OfficialReportLetterhead';

interface BdrsReportPanelProps {
  bundle: BdrsBootstrapBundle;
  user: UserProfile;
  onToast: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

const SIGNERS_STORAGE_KEY = 'sim_yanmed_bdrs_report_signers_v1';
const HISTORY_STORAGE_KEY = 'sim_yanmed_bdrs_report_history_v1';

const SLIDE_TITLES = [
  'Sampul Laporan Resmi BDRS',
  'Ringkasan Operasional & Keuangan BDRS',
  'Stok Aktif FEFO vs Batas Minimum (A/B/AB/O)',
  'Distribusi Pemakaian Golongan Darah & Komponen',
  'Rekap Tren Bulanan Pelayanan Darah (12 Bulan)',
  'Ringkasan Keuangan (Pengeluaran PMI vs Pendapatan RS)',
  'Rekap Restok UTD PMI & Pemakaian per Ruangan',
  'Analisis Mutu, Rekomendasi & Pengesahan',
];

function loadSavedSigners(defaultPembuat: string): OfficialSignatoryPair {
  const fallback: OfficialSignatoryPair = {
    mengetahuiJabatan: 'Direktur RSUD Rengasdengklok',
    mengetahuiNama: 'dr. Irwan Hermawan',
    mengetahuiNip: '',
    pembuatJabatan: 'Penanggung Jawab Bank Darah (BDRS)',
    pembuatNama: defaultPembuat || 'Penanggung Jawab BDRS',
    pembuatNip: '',
  };
  try {
    const raw = window.localStorage.getItem(SIGNERS_STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<OfficialSignatoryPair>;
    return { ...fallback, ...parsed };
  } catch {
    return fallback;
  }
}

function loadSavedHistory(): UnitReportHistoryRow[] {
  try {
    const raw = window.localStorage.getItem(HISTORY_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as UnitReportHistoryRow[]) : [];
  } catch {
    return [];
  }
}

export function BdrsReportPanel({ bundle, user, onToast }: BdrsReportPanelProps) {
  const currentYear = new Date().getFullYear();
  const [yearFilter, setYearFilter] = useState<number | 'ALL'>(currentYear);
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'TERPENUHI' | 'AKTIF'>('AKTIF');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');

  const [previewMode, setPreviewMode] = useState<'pdf' | 'pptx'>('pdf');
  const [slideIdx, setSlideIdx] = useState(1);
  const [downloading, setDownloading] = useState<'PDF' | 'PPTX' | 'XLSX' | null>(null);
  const [signatories, setSignatories] = useState<OfficialSignatoryPair>(() =>
    loadSavedSigners(user.namaLengkap)
  );
  const [historyRows, setHistoryRows] = useState<UnitReportHistoryRow[]>(() => loadSavedHistory());

  const availableYears = useMemo(() => {
    const set = new Set<number>([currentYear, currentYear - 1]);
    for (const r of bundle.requests) {
      const y = Number(String(r.tglPermintaan || '').slice(0, 4));
      if (y >= 2020 && y <= 2100) set.add(y);
    }
    return Array.from(set).sort((a, b) => b - a);
  }, [bundle.requests, currentYear]);

  const periodLabel = useMemo(() => {
    if (startDate || endDate) {
      return `${startDate ? formatDmy(startDate) : 'Awal'} s.d. ${endDate ? formatDmy(endDate) : 'Sekarang'}`;
    }
    return yearFilter === 'ALL' ? 'Semua Tahun' : `Tahun ${yearFilter}`;
  }, [yearFilter, startDate, endDate]);

  const dataset = useMemo(
    () =>
      computeBdrsReportDataset(bundle, {
        year: yearFilter,
        startDate,
        endDate,
        statusFilter,
      }),
    [bundle, yearFilter, startDate, endDate, statusFilter]
  );

  const autoAnalisis = useMemo(
    () => buildBdrsDefaultAnalysis(dataset, periodLabel),
    [dataset, periodLabel]
  );

  const [analisisText, setAnalisisText] = useState(autoAnalisis);
  const [analisisDirty, setAnalisisDirty] = useState(false);

  useEffect(() => {
    if (!analisisDirty) {
      setAnalisisText(autoAnalisis);
    }
  }, [autoAnalisis, analisisDirty]);

  const handleSignatoriesChange = (patch: Partial<OfficialSignatoryPair>) => {
    setSignatories((prev) => {
      const next = { ...prev, ...patch };
      try {
        window.localStorage.setItem(SIGNERS_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // abaikan
      }
      return next;
    });
  };

  const analisisLines = useMemo(
    () =>
      analisisText
        .split('\n')
        .map((l) => l.trim())
        .filter(Boolean),
    [analisisText]
  );

  const todayDmy = formatDmy(new Date().toISOString().slice(0, 10));
  const printedAt = new Date().toLocaleString('id-ID', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'Asia/Jakarta',
  });

  const appendHistory = (format: 'PDF A4' | 'PPTX 8 Slide') => {
    const entry: UnitReportHistoryRow = {
      id: `BDRS-${Date.now()}`,
      timestamp: `${printedAt} WIB`,
      format,
      periodeLabel: periodLabel,
      ringkasan: `${dataset.analytics.totals.jumlahKantong} kolf · Stok ${dataset.totalAvailableBags} kolf · ${formatRupiah(dataset.analytics.totals.pengeluaran)}`,
      pembuat: signatories.pembuatNama || user.namaLengkap,
    };
    setHistoryRows((prev) => {
      const next = [entry, ...prev].slice(0, 15);
      try {
        window.localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // abaikan
      }
      return next;
    });
  };

  const handleDownloadPdf = async () => {
    setDownloading('PDF');
    try {
      await exportBdrsPdfA4({
        dataset,
        periodLabel,
        todayDmy,
        printedAt: `${printedAt} WIB`,
        analisisLines,
        signatories,
      });
      appendHistory('PDF A4');
      onToast('Laporan resmi PDF A4 BDRS berhasil diunduh.', 'success');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Gagal menyusun PDF BDRS.', 'error');
    } finally {
      setDownloading(null);
    }
  };

  const handleDownloadPptx = async () => {
    setDownloading('PPTX');
    try {
      await exportBdrsPptx8Slides({
        dataset,
        periodLabel,
        todayDmy,
        printedAt: `${printedAt} WIB`,
        analisisLines,
        signatories,
      });
      appendHistory('PPTX 8 Slide');
      onToast('Presentasi PPTX 8 Slide BDRS berhasil diunduh.', 'success');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Gagal menyusun PPTX BDRS.', 'error');
    } finally {
      setDownloading(null);
    }
  };

  const { totals, byBloodGroup, byComponent, months } = dataset.analytics;

  const filterBar = (
    <div className="flex flex-wrap items-end gap-3 text-xs">
      <div>
        <label className="block text-[11px] font-semibold text-[#55695E] dark:text-[#9BB2A5] mb-1">
          Tahun Laporan
        </label>
        <select
          value={yearFilter}
          onChange={(e) => {
            const v = e.target.value;
            setYearFilter(v === 'ALL' ? 'ALL' : Number(v));
          }}
          className="px-3 py-1.5 rounded-lg bg-[#F6FAF7] dark:bg-[#0B1410] border border-[#DCE7DF] dark:border-[#1E3129] text-xs font-semibold text-[#0F1E17] dark:text-white"
        >
          <option value="ALL">Semua Tahun</option>
          {availableYears.map((y) => (
            <option key={y} value={y}>
              Tahun {y}
            </option>
          ))}
        </select>
      </div>

      <div>
        <label className="block text-[11px] font-semibold text-[#55695E] dark:text-[#9BB2A5] mb-1">
          Status Permintaan
        </label>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as 'ALL' | 'TERPENUHI' | 'AKTIF')}
          className="px-3 py-1.5 rounded-lg bg-[#F6FAF7] dark:bg-[#0B1410] border border-[#DCE7DF] dark:border-[#1E3129] text-xs font-semibold text-[#0F1E17] dark:text-white"
        >
          <option value="AKTIF">Semua Aktif (Non-Batal)</option>
          <option value="TERPENUHI">Hanya Terpenuhi</option>
          <option value="ALL">Semua Status</option>
        </select>
      </div>

      <div>
        <label className="block text-[11px] font-semibold text-[#55695E] dark:text-[#9BB2A5] mb-1">
          Dari Tanggal (Opsional)
        </label>
        <input
          type="date"
          value={startDate}
          onChange={(e) => setStartDate(e.target.value)}
          className="px-2.5 py-1.5 rounded-lg bg-[#F6FAF7] dark:bg-[#0B1410] border border-[#DCE7DF] dark:border-[#1E3129] text-xs text-[#0F1E17] dark:text-white"
        />
      </div>

      <div>
        <label className="block text-[11px] font-semibold text-[#55695E] dark:text-[#9BB2A5] mb-1">
          Sampai Tanggal
        </label>
        <input
          type="date"
          value={endDate}
          onChange={(e) => setEndDate(e.target.value)}
          className="px-2.5 py-1.5 rounded-lg bg-[#F6FAF7] dark:bg-[#0B1410] border border-[#DCE7DF] dark:border-[#1E3129] text-xs text-[#0F1E17] dark:text-white"
        />
      </div>

      {(startDate || endDate) && (
        <button
          type="button"
          onClick={() => {
            setStartDate('');
            setEndDate('');
          }}
          className="px-3 py-1.5 rounded-lg border border-[#DCE7DF] dark:border-[#1E3129] text-xs font-semibold text-[#55695E] hover:text-[#15803D] cursor-pointer whitespace-nowrap"
        >
          Reset Rentang
        </button>
      )}
    </div>
  );

  const a4Preview = (
    <div className="space-y-5 text-slate-900">
      <OfficialA4KopSurat
        reportTitle="LAPORAN KINERJA, STOK FEFO & KEUANGAN BANK DARAH"
        unitName="BANK DARAH RUMAH SAKIT (BDRS)"
        periodLabel={periodLabel}
        printedAt={`${printedAt} WIB`}
      />

      {/* 1. Ringkasan Kinerja & Keuangan */}
      <div className="space-y-2">
        <h4 className="text-xs font-extrabold uppercase tracking-wider text-emerald-900">
          1. Ringkasan Kinerja Pelayanan &amp; Keuangan BDRS
        </h4>
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
          {[
            { label: 'Pasien Unik', val: `${totals.pasienUnik}`, sub: `L: ${totals.lakiUnik} · P: ${totals.perempuanUnik}` },
            { label: 'Kantong Keluar', val: `${totals.jumlahKantong} kolf`, sub: `${totals.jumlahKunjungan} permintaan darah` },
            { label: 'Stok Aktif FEFO', val: `${dataset.totalAvailableBags} kolf`, sub: `Hampir ED: ${dataset.totalNearExpiryBags} · ED: ${dataset.totalExpiredBags}` },
            { label: 'Pengeluaran PMI', val: formatRupiah(totals.pengeluaran), sub: 'Biaya pembelian PMI' },
            { label: 'Pendapatan RS', val: formatRupiah(totals.pendapatan), sub: 'Realisasi tarif RS' },
            { label: 'Selisih / Gap', val: formatRupiah(totals.selisihGap), sub: `Restok PMI: ${dataset.restockBagsTotal} kolf` },
          ].map((c) => (
            <div key={c.label} className="rounded-lg border border-slate-200 bg-slate-50/70 p-2.5">
              <div className="text-[10px] font-bold uppercase text-slate-500">{c.label}</div>
              <div className="text-sm font-extrabold font-mono tabular-nums text-emerald-900 mt-0.5">{c.val}</div>
              <div className="text-[10px] text-slate-500">{c.sub}</div>
            </div>
          ))}
        </div>
      </div>

      {/* 2. Stok Aktif FEFO */}
      <div className="space-y-1.5">
        <h4 className="text-xs font-extrabold uppercase tracking-wider text-emerald-900">
          2. Status Stok Kantong Aktif (FEFO) per Golongan Darah
        </h4>
        <table className="w-full text-[11px] border-collapse border border-slate-200">
          <thead>
            <tr className="bg-emerald-900 text-white">
              <th className="py-1.5 px-2 text-left">Golongan</th>
              <th className="py-1.5 px-2 text-right">Tersedia</th>
              <th className="py-1.5 px-2 text-right">Batas Min</th>
              <th className="py-1.5 px-2 text-right">Hampir ED (≤5 hr)</th>
              <th className="py-1.5 px-2 text-right">Kadaluarsa</th>
              <th className="py-1.5 px-2 text-center">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200">
            {dataset.stockRows.map((s) => (
              <tr key={s.golDarah}>
                <td className="py-1.5 px-2 font-bold">Golongan {s.golDarah}</td>
                <td className="py-1.5 px-2 text-right font-mono tabular-nums">{s.available} kolf</td>
                <td className="py-1.5 px-2 text-right font-mono tabular-nums">{s.minimum} kolf</td>
                <td className="py-1.5 px-2 text-right font-mono tabular-nums">{s.nearExpiry}</td>
                <td className="py-1.5 px-2 text-right font-mono tabular-nums">{s.expired}</td>
                <td className="py-1.5 px-2 text-center font-bold text-emerald-800">{s.status}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* 3. Distribusi Golongan & Komponen */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="space-y-1.5">
          <h4 className="text-xs font-extrabold uppercase tracking-wider text-emerald-900">
            3A. Pemakaian per Golongan
          </h4>
          <table className="w-full text-[11px] border-collapse border border-slate-200">
            <thead>
              <tr className="bg-emerald-800 text-white">
                <th className="py-1.5 px-2 text-left">Golongan</th>
                <th className="py-1.5 px-2 text-right">Kolf</th>
                <th className="py-1.5 px-2 text-right">%</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {BLOOD_GROUPS.map((g) => {
                const val = byBloodGroup[g] || 0;
                const pct = totals.jumlahKantong > 0 ? Math.round((val / totals.jumlahKantong) * 100) : 0;
                return (
                  <tr key={g}>
                    <td className="py-1.5 px-2 font-semibold">Golongan {g}</td>
                    <td className="py-1.5 px-2 text-right font-mono">{val}</td>
                    <td className="py-1.5 px-2 text-right font-mono">{pct}%</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <div className="space-y-1.5">
          <h4 className="text-xs font-extrabold uppercase tracking-wider text-emerald-900">
            3B. Pemakaian per Komponen
          </h4>
          <table className="w-full text-[11px] border-collapse border border-slate-200">
            <thead>
              <tr className="bg-teal-800 text-white">
                <th className="py-1.5 px-2 text-left">Komponen</th>
                <th className="py-1.5 px-2 text-right">Kolf</th>
                <th className="py-1.5 px-2 text-right">%</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {BLOOD_COMPONENT_CODES.map((c) => {
                const val = byComponent[c] || 0;
                const pct = totals.jumlahKantong > 0 ? Math.round((val / totals.jumlahKantong) * 100) : 0;
                return (
                  <tr key={c}>
                    <td className="py-1.5 px-2 font-semibold">{c}</td>
                    <td className="py-1.5 px-2 text-right font-mono">{val}</td>
                    <td className="py-1.5 px-2 text-right font-mono">{pct}%</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* 4. Rekap Bulanan 12 Bulan */}
      <div className="space-y-1.5">
        <h4 className="text-xs font-extrabold uppercase tracking-wider text-emerald-900">
          4. Rekapitulasi Bulanan (12 Bulan)
        </h4>
        <div className="overflow-x-auto">
          <table className="w-full text-[10px] border-collapse border border-slate-200">
            <thead>
              <tr className="bg-slate-800 text-white">
                <th className="py-1.5 px-1.5 text-left">Bln</th>
                <th className="py-1.5 px-1.5 text-right">Pasien</th>
                <th className="py-1.5 px-1.5 text-right">Minta</th>
                <th className="py-1.5 px-1.5 text-right">Kolf</th>
                <th className="py-1.5 px-1.5 text-right">Pengeluaran PMI</th>
                <th className="py-1.5 px-1.5 text-right">Pendapatan RS</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {months.map((m) => (
                <tr key={m.monthIndex}>
                  <td className="py-1 px-1.5 font-semibold">{m.shortLabel}</td>
                  <td className="py-1 px-1.5 text-right font-mono">{m.pasienUnik}</td>
                  <td className="py-1 px-1.5 text-right font-mono">{m.jumlahKunjungan}</td>
                  <td className="py-1 px-1.5 text-right font-mono">{m.jumlahKantong}</td>
                  <td className="py-1 px-1.5 text-right font-mono">{formatRupiah(m.pengeluaran)}</td>
                  <td className="py-1 px-1.5 text-right font-mono">{formatRupiah(m.pendapatan)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* 5. Analisis Mutu */}
      <div className="space-y-1.5">
        <h4 className="text-xs font-extrabold uppercase tracking-wider text-emerald-900">
          5. Analisis Mutu &amp; Rekomendasi Tindak Lanjut
        </h4>
        <ul className="list-disc pl-5 space-y-1 text-xs text-slate-700 leading-relaxed">
          {(analisisLines.length > 0 ? analisisLines : ['Belum ada catatan analisis.']).map((line, idx) => (
            <li key={idx}>{line}</li>
          ))}
        </ul>
      </div>

      <OfficialA4SignatureBlock signatories={signatories} todayDmy={todayDmy} />
    </div>
  );

  const renderSlideBody = () => {
    switch (slideIdx) {
      case 1:
        return (
          <div className="text-center space-y-3">
            <div className="text-xs font-bold uppercase tracking-widest text-emerald-200">
              Laporan Eksekutif Unit Penunjang
            </div>
            <h2 className="text-2xl sm:text-3xl font-extrabold leading-tight">
              LAPORAN KINERJA, STOK FEFO &amp;
              <br />
              KEUANGAN BANK DARAH (BDRS)
            </h2>
            <p className="text-xs sm:text-sm text-emerald-100 font-mono">
              Periode: {periodLabel} · Tanggal Cetak: {todayDmy}
            </p>
          </div>
        );
      case 2:
        return (
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            {[
              { label: 'Pasien Unik', val: `${totals.pasienUnik}`, sub: `L: ${totals.lakiUnik} · P: ${totals.perempuanUnik}` },
              { label: 'Kantong Keluar', val: `${totals.jumlahKantong} kolf`, sub: `${totals.jumlahKunjungan} permintaan` },
              { label: 'Stok Aktif FEFO', val: `${dataset.totalAvailableBags} kolf`, sub: `Hampir ED: ${dataset.totalNearExpiryBags}` },
              { label: 'Pengeluaran PMI', val: formatRupiah(totals.pengeluaran), sub: 'Biaya pembelian PMI' },
              { label: 'Pendapatan RS', val: formatRupiah(totals.pendapatan), sub: 'Tarif RS' },
              { label: 'Selisih / Gap', val: formatRupiah(totals.selisihGap), sub: `Restok: ${dataset.restockBagsTotal} kolf` },
            ].map((c) => (
              <div key={c.label} className="rounded-xl border border-slate-200 bg-slate-50 p-3.5">
                <div className="text-[10px] font-bold uppercase text-slate-500">{c.label}</div>
                <div className="text-base font-extrabold font-mono tabular-nums text-emerald-900 mt-1">{c.val}</div>
                <div className="text-[11px] text-slate-600 mt-0.5">{c.sub}</div>
              </div>
            ))}
          </div>
        );
      case 3:
        return (
          <table className="w-full text-xs border-collapse border border-slate-200">
            <thead>
              <tr className="bg-emerald-900 text-white">
                <th className="py-2 px-3 text-left">Golongan</th>
                <th className="py-2 px-3 text-right">Tersedia</th>
                <th className="py-2 px-3 text-right">Batas Min</th>
                <th className="py-2 px-3 text-right">Hampir ED</th>
                <th className="py-2 px-3 text-right">Kadaluarsa</th>
                <th className="py-2 px-3 text-center">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {dataset.stockRows.map((s) => (
                <tr key={s.golDarah}>
                  <td className="py-2 px-3 font-bold">Golongan {s.golDarah}</td>
                  <td className="py-2 px-3 text-right font-mono">{s.available} kolf</td>
                  <td className="py-2 px-3 text-right font-mono">{s.minimum} kolf</td>
                  <td className="py-2 px-3 text-right font-mono">{s.nearExpiry}</td>
                  <td className="py-2 px-3 text-right font-mono">{s.expired}</td>
                  <td className="py-2 px-3 text-center font-bold">{s.status}</td>
                </tr>
              ))}
            </tbody>
          </table>
        );
      case 4:
        return (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <table className="w-full border-collapse border border-slate-200">
              <thead>
                <tr className="bg-emerald-900 text-white">
                  <th className="py-1.5 px-2 text-left">Golongan</th>
                  <th className="py-1.5 px-2 text-right">Kolf</th>
                  <th className="py-1.5 px-2 text-right">%</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {BLOOD_GROUPS.map((g) => {
                  const val = byBloodGroup[g] || 0;
                  const pct = totals.jumlahKantong > 0 ? Math.round((val / totals.jumlahKantong) * 100) : 0;
                  return (
                    <tr key={g}>
                      <td className="py-1.5 px-2 font-bold">Golongan {g}</td>
                      <td className="py-1.5 px-2 text-right font-mono">{val}</td>
                      <td className="py-1.5 px-2 text-right font-mono">{pct}%</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            <table className="w-full border-collapse border border-slate-200">
              <thead>
                <tr className="bg-emerald-800 text-white">
                  <th className="py-1.5 px-2 text-left">Komponen</th>
                  <th className="py-1.5 px-2 text-right">Kolf</th>
                  <th className="py-1.5 px-2 text-right">%</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {BLOOD_COMPONENT_CODES.map((c) => {
                  const val = byComponent[c] || 0;
                  const pct = totals.jumlahKantong > 0 ? Math.round((val / totals.jumlahKantong) * 100) : 0;
                  return (
                    <tr key={c}>
                      <td className="py-1.5 px-2 font-bold">{c}</td>
                      <td className="py-1.5 px-2 text-right font-mono">{val}</td>
                      <td className="py-1.5 px-2 text-right font-mono">{pct}%</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        );
      case 5:
        return (
          <table className="w-full text-[10px] border-collapse border border-slate-200">
            <thead>
              <tr className="bg-emerald-900 text-white">
                <th className="py-1 px-1.5 text-left">Bln</th>
                <th className="py-1 px-1.5 text-right">Pasien</th>
                <th className="py-1 px-1.5 text-right">Minta</th>
                <th className="py-1 px-1.5 text-right">Kolf</th>
                <th className="py-1 px-1.5 text-right">A</th>
                <th className="py-1 px-1.5 text-right">B</th>
                <th className="py-1 px-1.5 text-right">AB</th>
                <th className="py-1 px-1.5 text-right">O</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {months.map((m) => (
                <tr key={m.monthIndex}>
                  <td className="py-1 px-1.5 font-semibold">{m.shortLabel}</td>
                  <td className="py-1 px-1.5 text-right font-mono">{m.pasienUnik}</td>
                  <td className="py-1 px-1.5 text-right font-mono">{m.jumlahKunjungan}</td>
                  <td className="py-1 px-1.5 text-right font-mono">{m.jumlahKantong}</td>
                  <td className="py-1 px-1.5 text-right font-mono">{m.golA}</td>
                  <td className="py-1 px-1.5 text-right font-mono">{m.golB}</td>
                  <td className="py-1 px-1.5 text-right font-mono">{m.golAB}</td>
                  <td className="py-1 px-1.5 text-right font-mono">{m.golO}</td>
                </tr>
              ))}
            </tbody>
          </table>
        );
      case 6:
        return (
          <table className="w-full text-[10px] border-collapse border border-slate-200">
            <thead>
              <tr className="bg-teal-800 text-white">
                <th className="py-1 px-2 text-left">Bln</th>
                <th className="py-1 px-2 text-right">Kolf</th>
                <th className="py-1 px-2 text-right">Pengeluaran PMI</th>
                <th className="py-1 px-2 text-right">Pendapatan RS</th>
                <th className="py-1 px-2 text-right">Selisih / Gap</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {months.map((m) => (
                <tr key={m.monthIndex}>
                  <td className="py-1 px-2 font-semibold">{m.shortLabel}</td>
                  <td className="py-1 px-2 text-right font-mono">{m.jumlahKantong}</td>
                  <td className="py-1 px-2 text-right font-mono">{formatRupiah(m.pengeluaran)}</td>
                  <td className="py-1 px-2 text-right font-mono">{formatRupiah(m.pendapatan)}</td>
                  <td className="py-1 px-2 text-right font-mono">{formatRupiah(m.selisihGap)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        );
      case 7:
        return (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <table className="w-full border-collapse border border-slate-200">
              <thead>
                <tr className="bg-emerald-900 text-white">
                  <th className="py-1.5 px-2 text-left">Ruangan Peminta</th>
                  <th className="py-1.5 px-2 text-right">Minta</th>
                  <th className="py-1.5 px-2 text-right">Kolf</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {dataset.roomRows.length === 0 ? (
                  <tr>
                    <td colSpan={3} className="py-3 text-center text-slate-400">
                      Belum ada data pemakaian.
                    </td>
                  </tr>
                ) : (
                  dataset.roomRows.map((r) => (
                    <tr key={r.ruangan}>
                      <td className="py-1.5 px-2">{r.ruangan}</td>
                      <td className="py-1.5 px-2 text-right font-mono">{r.permintaan}</td>
                      <td className="py-1.5 px-2 text-right font-mono">{r.kantong}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
            <table className="w-full border-collapse border border-slate-200">
              <thead>
                <tr className="bg-amber-700 text-white">
                  <th className="py-1.5 px-2 text-left">Sumber UTD PMI</th>
                  <th className="py-1.5 px-2 text-right">Restok</th>
                  <th className="py-1.5 px-2 text-right">Kolf</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {dataset.restockByUtd.length === 0 ? (
                  <tr>
                    <td colSpan={3} className="py-3 text-center text-slate-400">
                      Belum ada data restok.
                    </td>
                  </tr>
                ) : (
                  dataset.restockByUtd.map((u) => (
                    <tr key={u.namaUtd}>
                      <td className="py-1.5 px-2">{u.namaUtd}</td>
                      <td className="py-1.5 px-2 text-right font-mono">{u.events}x</td>
                      <td className="py-1.5 px-2 text-right font-mono">{u.bags}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        );
      default:
        return (
          <div className="space-y-4">
            <ul className="list-disc pl-5 space-y-1.5 text-xs text-slate-700 leading-relaxed">
              {(analisisLines.length > 0 ? analisisLines : ['Belum ada catatan analisis.']).map((l, idx) => (
                <li key={idx}>{l}</li>
              ))}
            </ul>
            <OfficialA4SignatureBlock signatories={signatories} todayDmy={todayDmy} />
          </div>
        );
    }
  };

  return (
    <UnitReportWorkspaceShell
      unitLabel="Bank Darah Rumah Sakit (BDRS)"
      periodLabel={periodLabel}
      pptxSlideCount={SLIDE_TITLES.length}
      previewMode={previewMode}
      onPreviewModeChange={setPreviewMode}
      downloading={downloading}
      onDownloadPdf={() => void handleDownloadPdf()}
      onDownloadPptx={() => void handleDownloadPptx()}
      filterBar={filterBar}
      analisisText={analisisText}
      onAnalisisChange={(val) => {
        setAnalisisText(val);
        setAnalisisDirty(true);
      }}
      onResetAnalisis={() => {
        setAnalisisText(autoAnalisis);
        setAnalisisDirty(false);
      }}
      signatories={signatories}
      onSignatoriesChange={handleSignatoriesChange}
      a4Preview={a4Preview}
      pptxPreview={
        <OfficialPptxSlideFrame
          slideIndex={slideIdx}
          totalSlides={SLIDE_TITLES.length}
          slideTitle={SLIDE_TITLES[slideIdx - 1]}
          unitName="Bank Darah Rumah Sakit (BDRS)"
          periodLabel={periodLabel}
          isCover={slideIdx === 1}
          onSlideChange={setSlideIdx}
        >
          {renderSlideBody()}
        </OfficialPptxSlideFrame>
      }
      historyRows={historyRows}
      historyTitle="Riwayat Unduhan Laporan BDRS"
    />
  );
}
