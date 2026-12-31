import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  BedDouble,
  CheckCircle2,
  Database,
  Pencil,
  Plus,
  Power,
  RotateCcw,
  Save,
  Trash2,
} from 'lucide-react';
import type {
  DoctorMasterItem,
  IpiAnalyticsResult,
  IpiBed,
  IpiBootstrapBundle,
  IpiLifeSupportSummary,
  IpiPeriodType,
  IpiRefCategory,
  IpiRefItem,
  IpiScopeCode,
  IpiUnitCode,
  UserProfile,
} from '../shared/types';
import { IPI_UNIT_LABELS, IPI_UNIT_ORDER } from '../shared/ipi';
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

const MONTH_OPTIONS = [
  { val: '01', label: 'Januari' },
  { val: '02', label: 'Februari' },
  { val: '03', label: 'Maret' },
  { val: '04', label: 'April' },
  { val: '05', label: 'Mei' },
  { val: '06', label: 'Juni' },
  { val: '07', label: 'Juli' },
  { val: '08', label: 'Agustus' },
  { val: '09', label: 'September' },
  { val: '10', label: 'Oktober' },
  { val: '11', label: 'November' },
  { val: '12', label: 'Desember' },
];

const REF_TABS: Array<{ key: IpiRefCategory; label: string; codePlaceholder: string; valuePlaceholder: string; subPlaceholder: string }> = [
  { key: 'DPJP', label: 'Dokter DPJP', codePlaceholder: 'DPJP-09', valuePlaceholder: 'dr. Nama Dokter, Sp.An', subPlaceholder: 'Spesialisasi' },
  { key: 'ALAT_KRITIS', label: 'Alat Kritis', codePlaceholder: 'VENTILATOR', valuePlaceholder: '8 (Total unit)', subPlaceholder: 'Ventilator Mekanik' },
  { key: 'JAMINAN', label: 'Jaminan', codePlaceholder: 'JAM-08', valuePlaceholder: 'BPJS Kesehatan', subPlaceholder: 'Kategori Jaminan' },
  { key: 'ASAL_MASUK', label: 'Asal Masuk', codePlaceholder: 'ASAL-08', valuePlaceholder: 'IGD / PONEK', subPlaceholder: 'Keterangan' },
  { key: 'CARA_KELUAR', label: 'Cara Keluar', codePlaceholder: 'KLR-08', valuePlaceholder: 'Pindah Ruang Rawat Inap', subPlaceholder: 'Status Keluar' },
  { key: 'ICD10', label: 'ICD-10 Kritis', codePlaceholder: 'J96.0', valuePlaceholder: 'Gagal Napas Akut', subPlaceholder: 'ICU/PICU/NICU' },
];

interface IpiReportMasterPanelProps {
  mode: 'laporan' | 'master';
  user: UserProfile;
  bundle: IpiBootstrapBundle;
  doctors: DoctorMasterItem[];
  lifeSupport: IpiLifeSupportSummary;
  analytics: IpiAnalyticsResult;
  cakupan: IpiScopeCode;
  tipePeriode: IpiPeriodType;
  tahun: number;
  bulan: string;
  triwulan: 'Q1' | 'Q2' | 'Q3' | 'Q4';
  onChangeFilter: (next: {
    cakupan?: IpiScopeCode;
    tipePeriode?: IpiPeriodType;
    tahun?: number;
    bulan?: string;
    triwulan?: 'Q1' | 'Q2' | 'Q3' | 'Q4';
  }) => void;
  onUpdated: (bundle: IpiBootstrapBundle, msg: string) => void;
  onToast: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

export function IpiReportMasterPanel({
  mode,
  user,
  bundle,
  doctors,
  lifeSupport,
  analytics,
  cakupan,
  tipePeriode,
  tahun,
  bulan,
  triwulan,
  onChangeFilter,
  onUpdated,
  onToast,
}: IpiReportMasterPanelProps) {
  // Master states
  const [togglingHcu, setTogglingHcu] = useState(false);
  const [newBedUnit, setNewBedUnit] = useState<IpiUnitCode>('ICU');
  const [newBedNo, setNewBedNo] = useState('');
  const [newBedLantai, setNewBedLantai] = useState('Lantai 3');
  const [newBedTipe, setNewBedTipe] = useState('Reguler');
  const [newBedCatatan, setNewBedCatatan] = useState('');
  const [savingBed, setSavingBed] = useState(false);
  const [confirmDeleteBed, setConfirmDeleteBed] = useState<IpiBed | null>(null);

  const [refTab, setRefTab] = useState<IpiRefCategory>('DPJP');
  const [editingRefId, setEditingRefId] = useState('');
  const [refKode, setRefKode] = useState('');
  const [refNilai, setRefNilai] = useState('');
  const [refSubInfo, setRefSubInfo] = useState('');
  const [savingRef, setSavingRef] = useState(false);
  const [confirmDeleteRef, setConfirmDeleteRef] = useState<IpiRefItem | null>(null);
  const [confirmResetOpen, setConfirmResetOpen] = useState(false);
  const [resetting, setResetting] = useState(false);

  // Report states (Radiologi-style unified workspace)
  const [previewMode, setPreviewMode] = useState<'pdf' | 'pptx'>('pdf');
  const [slideIndex, setSlideIndex] = useState(1);
  const [downloading, setDownloading] = useState<'PDF' | 'PPTX' | 'XLSX' | null>(null);
  const [analisisEdited, setAnalisisEdited] = useState(false);
  const [analisisText, setAnalisisText] = useState(analytics.pdsaNarrative || '');
  const [signatories, setSignatories] = useState<OfficialSignatoryPair>(() => {
    const defaults: OfficialSignatoryPair = {
      mengetahuiJabatan: 'Kepala Bidang Pelayanan Medis & Keperawatan',
      mengetahuiNama: 'dr. Hj. Siti Rahmawati, MARS',
      mengetahuiNip: '',
      pembuatJabatan: user.jabatan || 'Kepala Instalasi Pelayanan Intensif & Perinatologi',
      pembuatNama: user.namaLengkap || 'Koordinator IPI',
      pembuatNip: '',
    };
    try {
      const raw = localStorage.getItem('ipi_report_signatories_v1');
      if (!raw) return defaults;
      const parsed = JSON.parse(raw) as Partial<OfficialSignatoryPair>;
      return { ...defaults, ...parsed };
    } catch {
      return defaults;
    }
  });

  useEffect(() => {
    if (!analisisEdited) {
      setAnalisisText(analytics.pdsaNarrative || '');
    }
  }, [analytics.pdsaNarrative, analisisEdited]);

  const handleSignatoriesChange = (patch: Partial<OfficialSignatoryPair>) => {
    setSignatories((prev) => {
      const next = { ...prev, ...patch };
      try {
        localStorage.setItem('ipi_report_signatories_v1', JSON.stringify(next));
      } catch {
        // ignore quota errors
      }
      return next;
    });
  };

  const logReportExport = async (format: 'PDF_A4' | 'PPTX_8SLIDE') => {
    const labelMap: Record<'PDF_A4' | 'PPTX_8SLIDE', string> = {
      PDF_A4: 'PDF A4 Resmi',
      PPTX_8SLIDE: 'Presentasi PPTX (8 Slide)',
    };
    try {
      const res = await apiFetch<IpiBootstrapBundle & { message?: string }>('/api/ipi/logs', {
        method: 'POST',
        body: JSON.stringify({
          tipeRecord: 'LAPORAN',
          periodeBulan: bulan,
          tahun,
          kodeUnit: cakupan === 'ALL' || cakupan === 'NICU_PERINA' ? 'ALL' : cakupan,
          pembuat: user.namaLengkap,
          judulAtauKategori: `Ekspor ${labelMap[format]} · ${analytics.meta.cakupanLabel}`,
          detailDeskripsi: `Periode ${analytics.meta.periodeLabel} · BOR ${analytics.summary.bor.toFixed(1)}% · VUR ${analytics.summary.vur.toFixed(1)}%`,
          tindakLanjutAtauFormat: format,
          statusTindakLanjut: 'Selesai',
        }),
      });
      onUpdated(res, `Laporan ${labelMap[format]} berhasil diunduh & tercatat.`);
    } catch {
      onToast(`Laporan ${labelMap[format]} berhasil diunduh.`, 'success');
    }
  };

  const handleDownloadPdf = async () => {
    setDownloading('PDF');
    try {
      const { exportIpiPdfA4 } = await import('../lib/ipiExports');
      await exportIpiPdfA4(analytics, lifeSupport, signatories, analisisText);
      await logReportExport('PDF_A4');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Gagal menyusun PDF IPI.', 'error');
    } finally {
      setDownloading(null);
    }
  };

  const handleDownloadPptx = async () => {
    setDownloading('PPTX');
    try {
      const { exportIpiPptx8Slides } = await import('../lib/ipiExports');
      await exportIpiPptx8Slides(analytics, lifeSupport, signatories, analisisText);
      await logReportExport('PPTX_8SLIDE');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Gagal menyusun PPTX IPI.', 'error');
    } finally {
      setDownloading(null);
    }
  };

  const reportHistoryRows = useMemo<UnitReportHistoryRow[]>(
    () =>
      (bundle.logs || [])
        .filter((l) => l.tipeRecord === 'LAPORAN')
        .sort((a, b) => b.timestamp.localeCompare(a.timestamp))
        .slice(0, 15)
        .map((l) => ({
          id: l.idRecord,
          timestamp: l.timestamp.slice(0, 16).replace('T', ' '),
          format: l.tindakLanjutAtauFormat || 'PDF',
          periodeLabel: `${l.periodeBulan}/${l.tahun}`,
          ringkasan: l.detailDeskripsi || l.judulAtauKategori,
          pembuat: l.pembuat || '-',
        })),
    [bundle.logs]
  );

  // Master actions
  const handleToggleHcu = async () => {
    setTogglingHcu(true);
    try {
      const res = await apiFetch<IpiBootstrapBundle & { message?: string }>('/api/ipi/hcu-toggle', {
        method: 'POST',
        body: JSON.stringify({ activate: !bundle.hcuActive }),
      });
      onUpdated(res, res.message || 'Status ekspansi HCU berhasil diperbarui.');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Gagal mengubah status 5 Bed HCU.', 'error');
    } finally {
      setTogglingHcu(false);
    }
  };

  const handleAddBed = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newBedNo.trim()) {
      onToast('Nomor Bed wajib diisi.', 'error');
      return;
    }
    setSavingBed(true);
    try {
      const res = await apiFetch<IpiBootstrapBundle & { message?: string }>('/api/ipi/beds', {
        method: 'POST',
        body: JSON.stringify({
          kodeUnit: newBedUnit,
          noBed: newBedNo.trim().toUpperCase(),
          lantai: newBedLantai.trim(),
          tipeBed: newBedTipe.trim(),
          catatanBed: newBedCatatan.trim(),
          isActive: newBedUnit === 'HCU' ? bundle.hcuActive : true,
        }),
      });
      setNewBedNo('');
      setNewBedCatatan('');
      onUpdated(res, res.message || 'Master Bed berhasil ditambahkan.');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Gagal menambah bed.', 'error');
    } finally {
      setSavingBed(false);
    }
  };

  const handleDeleteBed = async () => {
    if (!confirmDeleteBed) return;
    try {
      const res = await apiFetch<IpiBootstrapBundle & { message?: string }>(
        `/api/ipi/beds/${encodeURIComponent(confirmDeleteBed.idBed)}`,
        { method: 'DELETE' }
      );
      setConfirmDeleteBed(null);
      onUpdated(res, res.message || 'Bed berhasil dihapus.');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Gagal menghapus bed.', 'error');
    }
  };

  const handleSaveRef = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!refKode.trim() || !refNilai.trim()) {
      onToast('Kode dan Nilai referensi wajib diisi.', 'error');
      return;
    }
    setSavingRef(true);
    try {
      const res = await apiFetch<IpiBootstrapBundle & { message?: string }>('/api/ipi/references', {
        method: 'POST',
        body: JSON.stringify({
          id: editingRefId || undefined,
          kategori: refTab,
          kode: refKode.trim().toUpperCase(),
          nilai: refNilai.trim(),
          subInfo: refSubInfo.trim(),
        }),
      });
      setEditingRefId('');
      setRefKode('');
      setRefNilai('');
      setRefSubInfo('');
      onUpdated(res, res.message || 'Referensi berhasil disimpan.');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Gagal menyimpan referensi.', 'error');
    } finally {
      setSavingRef(false);
    }
  };

  const handleDeleteRef = async () => {
    if (!confirmDeleteRef) return;
    try {
      const res = await apiFetch<IpiBootstrapBundle & { message?: string }>(
        `/api/ipi/references/${encodeURIComponent(confirmDeleteRef.id)}`,
        { method: 'DELETE' }
      );
      setConfirmDeleteRef(null);
      onUpdated(res, res.message || 'Item referensi berhasil dihapus.');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Gagal menghapus referensi.', 'error');
    }
  };

  const handleResetDemo = async () => {
    setResetting(true);
    try {
      const res = await apiFetch<IpiBootstrapBundle & { message?: string }>('/api/ipi/reset', { method: 'POST' });
      setConfirmResetOpen(false);
      onUpdated(res, res.message || 'Data demo Intensif & Perinatologi berhasil direset.');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Gagal mereset data demo.', 'error');
    } finally {
      setResetting(false);
    }
  };

  if (mode === 'laporan') {
    const filterSlot = (
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 text-xs">
        <div>
          <label className="block text-[11px] font-semibold text-[#55695E] dark:text-[#9BB2A5] mb-1">
            Cakupan Unit
          </label>
          <select
            value={cakupan}
            onChange={(e) => onChangeFilter({ cakupan: e.target.value as IpiScopeCode })}
            className="w-full px-3 py-2 rounded-xl bg-[#F6FAF7] dark:bg-[#0B1410] border border-[#DCE7DF] dark:border-[#243B31] font-semibold text-[#0F1E17] dark:text-white"
          >
            <option value="ALL">Semua Unit Intensif &amp; Perina</option>
            <option value="NICU_PERINA">Klaster Neonatal (NICU + Perina)</option>
            {bundle.activeUnits.map((u) => (
              <option key={u} value={u}>
                {IPI_UNIT_LABELS[u]}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-[11px] font-semibold text-[#55695E] dark:text-[#9BB2A5] mb-1">
            Tipe Periode
          </label>
          <select
            value={tipePeriode}
            onChange={(e) => onChangeFilter({ tipePeriode: e.target.value as IpiPeriodType })}
            className="w-full px-3 py-2 rounded-xl bg-[#F6FAF7] dark:bg-[#0B1410] border border-[#DCE7DF] dark:border-[#243B31] font-semibold text-[#0F1E17] dark:text-white"
          >
            <option value="BULANAN">Bulanan</option>
            <option value="TRIWULAN">Triwulan</option>
            <option value="TAHUNAN">Tahunan</option>
          </select>
        </div>

        <div>
          <label className="block text-[11px] font-semibold text-[#55695E] dark:text-[#9BB2A5] mb-1">
            Tahun
          </label>
          <select
            value={tahun}
            onChange={(e) => onChangeFilter({ tahun: Number(e.target.value) })}
            className="w-full px-3 py-2 rounded-xl bg-[#F6FAF7] dark:bg-[#0B1410] border border-[#DCE7DF] dark:border-[#243B31] font-semibold text-[#0F1E17] dark:text-white"
          >
            {[tahun - 1, tahun, tahun + 1].map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </select>
        </div>

        {tipePeriode === 'BULANAN' ? (
          <div>
            <label className="block text-[11px] font-semibold text-[#55695E] dark:text-[#9BB2A5] mb-1">
              Bulan
            </label>
            <select
              value={bulan}
              onChange={(e) => onChangeFilter({ bulan: e.target.value })}
              className="w-full px-3 py-2 rounded-xl bg-[#F6FAF7] dark:bg-[#0B1410] border border-[#DCE7DF] dark:border-[#243B31] font-semibold text-[#0F1E17] dark:text-white"
            >
              {MONTH_OPTIONS.map((m) => (
                <option key={m.val} value={m.val}>
                  {m.label}
                </option>
              ))}
            </select>
          </div>
        ) : tipePeriode === 'TRIWULAN' ? (
          <div>
            <label className="block text-[11px] font-semibold text-[#55695E] dark:text-[#9BB2A5] mb-1">
              Triwulan
            </label>
            <select
              value={triwulan}
              onChange={(e) => onChangeFilter({ triwulan: e.target.value as 'Q1' | 'Q2' | 'Q3' | 'Q4' })}
              className="w-full px-3 py-2 rounded-xl bg-[#F6FAF7] dark:bg-[#0B1410] border border-[#DCE7DF] dark:border-[#243B31] font-semibold text-[#0F1E17] dark:text-white"
            >
              <option value="Q1">Triwulan I (Jan–Mar)</option>
              <option value="Q2">Triwulan II (Apr–Jun)</option>
              <option value="Q3">Triwulan III (Jul–Sep)</option>
              <option value="Q4">Triwulan IV (Okt–Des)</option>
            </select>
          </div>
        ) : (
          <div className="flex items-end">
            <div className="w-full px-3 py-2 rounded-xl bg-[#ECF6F0] dark:bg-[#102019] border border-[#C6E4D0] dark:border-[#214233] text-[11px] font-semibold text-[#064E3B] dark:text-[#A7F3D0]">
              Rekap 12 Bulan Penuh · {tahun}
            </div>
          </div>
        )}
      </div>
    );

    const sum = analytics.summary;
    const todayDmy = formatDmy(new Date().toISOString().slice(0, 10));
    const printedAt = formatIndoDateTime(new Date().toISOString());
    const analisisLines = (analisisText || analytics.pdsaNarrative || '')
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean);
    const fmtPct = (v: number | null) => (v === null ? 'TDD' : `${v.toFixed(1)}%`);

    const slideTitles = [
      'Sampul Laporan Intensif & Perinatologi',
      'Ringkasan Eksekutif & Kesiapan Alat Kritis',
      'Performa Unit Intensif & Perinatologi',
      'Capaian Indikator Mutu Unit (IMU)',
      '6 Sasaran Keselamatan Pasien (SKP)',
      'Top Diagnosis ICD-10 & Distribusi Jaminan',
      'Profil Neonatal & Ringkasan Readmisi (Agregat)',
      'Analisis Mutu, Rekomendasi PDSA & Pengesahan',
    ];

    const a4Preview = (
      <div className="space-y-5 text-slate-900">
        <OfficialA4KopSurat
          reportTitle="Laporan Kinerja & Mutu Pelayanan Intensif & Perinatologi"
          unitName={`Instalasi Pelayanan Intensif & Perinatologi · ${analytics.meta.cakupanLabel}`}
          periodLabel={analytics.meta.periodeLabel}
          printedAt={printedAt}
          extraMeta={`Kapasitas ${sum.kapasitasBed} Bed · Data Agregat Tanpa Identitas Pasien`}
        />

        <div className="space-y-2">
          <div className="text-[11px] font-extrabold text-[#064E3B] uppercase tracking-wide">
            1. Ringkasan Efisiensi &amp; Kesiapan Alat Kritis
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {[
              { l: 'BOR', v: `${sum.bor.toFixed(1)}%`, sub: `Status ${sum.borStatus} · ${sum.kapasitasBed} Bed` },
              { l: 'ALOS / TOI', v: `${sum.alos.toFixed(1)} / ${sum.toi.toFixed(1)} hr`, sub: `BTO ${sum.bto.toFixed(1)}x · HP ${sum.hp}` },
              { l: 'NDR / GDR', v: `${sum.ndr.toFixed(1)} / ${sum.gdr.toFixed(1)}‰`, sub: `Masuk ${sum.masuk} · Keluar ${sum.keluar}` },
              { l: 'VUR Ventilator', v: `${sum.vur.toFixed(1)}%`, sub: `Vent ${lifeSupport.ventilator.used}/${lifeSupport.ventilator.total} · Ink ${lifeSupport.incubator.used}/${lifeSupport.incubator.total}` },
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
            2. Perbandingan Unit Intensif &amp; Perinatologi
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-[10px] border-collapse border border-slate-200">
              <thead>
                <tr className="bg-[#064E3B] text-white">
                  <th className="p-1.5 text-left">Unit</th>
                  <th className="p-1.5 text-right">Bed</th>
                  <th className="p-1.5 text-right">Masuk</th>
                  <th className="p-1.5 text-right">Keluar</th>
                  <th className="p-1.5 text-right">BOR</th>
                  <th className="p-1.5 text-right">ALOS</th>
                  <th className="p-1.5 text-right">TOI</th>
                  <th className="p-1.5 text-right">VUR</th>
                  <th className="p-1.5 text-right">NDR</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 font-mono tabular-nums">
                {analytics.unitComparison.map((u) => (
                  <tr key={u.kodeUnit}>
                    <td className="p-1.5 font-sans font-semibold">{u.kodeUnit}</td>
                    <td className="p-1.5 text-right">{u.kapasitasBed}</td>
                    <td className="p-1.5 text-right">{u.masuk}</td>
                    <td className="p-1.5 text-right">{u.keluar}</td>
                    <td className="p-1.5 text-right font-bold">{u.bor.toFixed(1)}%</td>
                    <td className="p-1.5 text-right">{u.alos.toFixed(1)}</td>
                    <td className="p-1.5 text-right">{u.toi.toFixed(1)}</td>
                    <td className="p-1.5 text-right">{u.vur.toFixed(1)}%</td>
                    <td className="p-1.5 text-right">{u.ndr.toFixed(1)}‰</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="space-y-1.5">
          <div className="text-[11px] font-extrabold text-[#064E3B] uppercase tracking-wide">
            3. Capaian Indikator Mutu Unit (IMU) &amp; 6 SKP
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-[10px] border-collapse border border-slate-200">
              <thead>
                <tr className="bg-[#15803D] text-white">
                  <th className="p-1.5 text-left">Kode</th>
                  <th className="p-1.5 text-left">Indikator Mutu</th>
                  <th className="p-1.5 text-right">N/D</th>
                  <th className="p-1.5 text-right">Capaian</th>
                  <th className="p-1.5 text-right">Target</th>
                  <th className="p-1.5 text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {analytics.imuList.map((m) => (
                  <tr key={m.kode}>
                    <td className="p-1.5 font-mono font-bold text-[#064E3B]">{m.kode}</td>
                    <td className="p-1.5">{m.nama}</td>
                    <td className="p-1.5 text-right font-mono tabular-nums">{m.numerator}/{m.denominator}</td>
                    <td className="p-1.5 text-right font-mono font-bold tabular-nums">{fmtPct(m.capaian)}</td>
                    <td className="p-1.5 text-right font-mono">{m.targetText}</td>
                    <td className="p-1.5 text-right font-bold">{m.status}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="space-y-1.5">
          <div className="text-[11px] font-extrabold text-[#064E3B] uppercase tracking-wide">
            4. Analisis Mutu &amp; Rekomendasi (PDSA)
          </div>
          <div className="rounded-xl bg-slate-50 border border-slate-200 p-3 space-y-1 text-xs text-slate-700 leading-relaxed">
            {analisisLines.length > 0 ? (
              analisisLines.map((line, i) => <p key={i}>• {line}</p>)
            ) : (
              <p className="text-slate-500">Belum ada narasi analisis.</p>
            )}
          </div>
        </div>

        <OfficialA4SignatureBlock signatories={signatories} todayDmy={todayDmy} />
      </div>
    );

    const renderIpiSlide = () => {
      switch (slideIndex) {
        case 1:
          return (
            <div className="text-center space-y-3">
              <div className="text-xs font-semibold uppercase tracking-widest text-emerald-200">
                Laporan Kinerja &amp; Mutu Layanan
              </div>
              <h2 className="text-2xl sm:text-3xl font-extrabold leading-tight">
                Pelayanan Intensif &amp; Perinatologi
              </h2>
              <p className="text-sm text-emerald-100">
                {analytics.meta.cakupanLabel} · Periode {analytics.meta.periodeLabel}
              </p>
              <p className="text-xs text-emerald-200 pt-2">
                Disusun oleh: {signatories.pembuatNama} ({signatories.pembuatJabatan})
              </p>
            </div>
          );
        case 2:
          return (
            <div className="grid grid-cols-3 gap-2.5">
              {[
                ['BOR', `${sum.bor.toFixed(1)}%`, `Status ${sum.borStatus} · ${sum.kapasitasBed} Bed`],
                ['ALOS / TOI', `${sum.alos.toFixed(1)} / ${sum.toi.toFixed(1)} hr`, `BTO ${sum.bto.toFixed(1)}x · HP ${sum.hp}`],
                ['NDR / GDR', `${sum.ndr.toFixed(1)} / ${sum.gdr.toFixed(1)}‰`, `Masuk ${sum.masuk} · Keluar ${sum.keluar}`],
                ['VUR', `${sum.vur.toFixed(1)}%`, `${sum.ventDays} hari ventilator`],
                ['Ventilator / CPAP', `${lifeSupport.ventilator.used}/${lifeSupport.ventilator.total} · ${lifeSupport.cpap.used}/${lifeSupport.cpap.total}`, 'Terpakai / Total'],
                ['Inkubator / Monitor', `${lifeSupport.incubator.used}/${lifeSupport.incubator.total} · ${lifeSupport.monitor.used}/${lifeSupport.monitor.total}`, 'Kesiapan Alat Kritis'],
              ].map(([k, v, sub]) => (
                <div key={k} className="rounded-xl bg-[#F3FAF5] border border-[#C6E4D0] p-3">
                  <div className="text-[10px] font-bold text-[#15803D]">{k}</div>
                  <div className="text-lg font-extrabold font-mono tabular-nums text-[#0F1E17]">{v}</div>
                  <div className="text-[9px] text-[#55695E]">{sub}</div>
                </div>
              ))}
            </div>
          );
        case 3:
          return (
            <table className="w-full text-[10px] border-collapse">
              <thead>
                <tr className="bg-[#064E3B] text-white">
                  <th className="p-1.5 text-left">Unit</th>
                  <th className="p-1.5 text-right">Bed</th>
                  <th className="p-1.5 text-right">Masuk</th>
                  <th className="p-1.5 text-right">Keluar</th>
                  <th className="p-1.5 text-right">BOR</th>
                  <th className="p-1.5 text-right">ALOS</th>
                  <th className="p-1.5 text-right">TOI</th>
                  <th className="p-1.5 text-right">VUR</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 font-mono tabular-nums">
                {analytics.unitComparison.map((u) => (
                  <tr key={u.kodeUnit}>
                    <td className="p-1.5 font-sans font-semibold">{u.kodeUnit}</td>
                    <td className="p-1.5 text-right">{u.kapasitasBed}</td>
                    <td className="p-1.5 text-right">{u.masuk}</td>
                    <td className="p-1.5 text-right">{u.keluar}</td>
                    <td className="p-1.5 text-right font-bold">{u.bor.toFixed(1)}%</td>
                    <td className="p-1.5 text-right">{u.alos.toFixed(1)}</td>
                    <td className="p-1.5 text-right">{u.toi.toFixed(1)}</td>
                    <td className="p-1.5 text-right">{u.vur.toFixed(1)}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          );
        case 4:
          return (
            <table className="w-full text-[9.5px] border-collapse">
              <thead>
                <tr className="bg-[#15803D] text-white">
                  <th className="p-1 text-left">Kode</th>
                  <th className="p-1 text-left">Indikator Mutu Unit</th>
                  <th className="p-1 text-right">N/D</th>
                  <th className="p-1 text-right">Capaian</th>
                  <th className="p-1 text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {analytics.imuList.slice(0, 10).map((m) => (
                  <tr key={m.kode}>
                    <td className="p-1 font-mono font-bold text-[#064E3B]">{m.kode}</td>
                    <td className="p-1">{m.nama}</td>
                    <td className="p-1 text-right font-mono tabular-nums">{m.numerator}/{m.denominator}</td>
                    <td className="p-1 text-right font-mono font-bold tabular-nums">{fmtPct(m.capaian)}</td>
                    <td className="p-1 text-right font-bold">{m.status}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          );
        case 5:
          return (
            <table className="w-full text-[10px] border-collapse">
              <thead>
                <tr className="bg-[#064E3B] text-white">
                  <th className="p-1.5 text-left">SKP</th>
                  <th className="p-1.5 text-left">Sasaran Keselamatan Pasien</th>
                  <th className="p-1.5 text-right">N/D</th>
                  <th className="p-1.5 text-right">Capaian</th>
                  <th className="p-1.5 text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {analytics.skpSummary.map((s) => (
                  <tr key={s.key}>
                    <td className="p-1.5 font-mono font-bold text-[#064E3B]">{s.key}</td>
                    <td className="p-1.5">{s.nama}</td>
                    <td className="p-1.5 text-right font-mono tabular-nums">{s.num}/{s.den}</td>
                    <td className="p-1.5 text-right font-mono font-bold tabular-nums">{fmtPct(s.capaian)}</td>
                    <td className="p-1.5 text-right font-bold">{s.status}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          );
        case 6: {
          const jamEntries = Object.entries(analytics.distributions.jaminan).sort((a, b) => b[1] - a[1]).slice(0, 6);
          return (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-[10px]">
              <table className="w-full border-collapse">
                <thead>
                  <tr className="bg-[#064E3B] text-white">
                    <th className="p-1.5 text-left">Top ICD-10</th>
                    <th className="p-1.5 text-right">Kasus</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {(analytics.top10Icd.length ? analytics.top10Icd.slice(0, 6) : [{ label: 'Belum ada data', jumlah: 0 }]).map((d, i) => (
                    <tr key={i}><td className="p-1.5">{d.label}</td><td className="p-1.5 text-right font-mono font-bold">{d.jumlah}</td></tr>
                  ))}
                </tbody>
              </table>
              <table className="w-full border-collapse">
                <thead>
                  <tr className="bg-[#15803D] text-white">
                    <th className="p-1.5 text-left">Jaminan</th>
                    <th className="p-1.5 text-right">Jumlah</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {(jamEntries.length ? jamEntries : [['Belum ada data', 0] as const]).map(([k, v], i) => (
                    <tr key={i}><td className="p-1.5">{k}</td><td className="p-1.5 text-right font-mono font-bold">{v}</td></tr>
                  ))}
                </tbody>
              </table>
            </div>
          );
        }
        case 7:
          return (
            <div className="space-y-3 text-[10px]">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <table className="w-full border-collapse">
                  <thead>
                    <tr className="bg-[#064E3B] text-white">
                      <th className="p-1.5 text-left">Berat Badan Lahir</th>
                      <th className="p-1.5 text-right">Bayi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {analytics.neonatalAnalytics.bblKeys.map((k) => (
                      <tr key={k}><td className="p-1.5">{k}</td><td className="p-1.5 text-right font-mono font-bold">{analytics.neonatalAnalytics.bblTotals[k] || 0}</td></tr>
                    ))}
                  </tbody>
                </table>
                <table className="w-full border-collapse">
                  <thead>
                    <tr className="bg-[#15803D] text-white">
                      <th className="p-1.5 text-left">APGAR</th>
                      <th className="p-1.5 text-right">Mnt 1</th>
                      <th className="p-1.5 text-right">Mnt 5</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 font-mono tabular-nums">
                    {analytics.neonatalAnalytics.apgarKeys.map((k) => (
                      <tr key={k}>
                        <td className="p-1.5 font-sans">{k}</td>
                        <td className="p-1.5 text-right font-bold">{analytics.neonatalAnalytics.apgar1Totals[k] || 0}</td>
                        <td className="p-1.5 text-right font-bold">{analytics.neonatalAnalytics.apgar5Totals[k] || 0}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="rounded-xl bg-[#F3FAF5] border border-[#C6E4D0] p-2.5 text-xs font-semibold text-[#064E3B]">
                Readmisi Periode Aktif (Agregat Bebas PII): {analytics.readmissionCases.length} kasus (ICU &lt;72 jam / PICU &lt;48 jam)
              </div>
            </div>
          );
        default:
          return (
            <div className="space-y-3 text-xs">
              <div className="space-y-1.5">
                {analisisLines.slice(0, 5).map((line, i) => (
                  <p key={i} className="rounded-xl bg-[#F6FAF7] border border-[#DCE5DF] p-2 text-slate-700">
                    • {line}
                  </p>
                ))}
              </div>
              <div className="rounded-xl bg-slate-50 border border-slate-200 p-2.5 text-[11px] text-center font-semibold text-slate-800">
                Mengetahui: {signatories.mengetahuiNama} ({signatories.mengetahuiJabatan}) · Pembuat: {signatories.pembuatNama} ({signatories.pembuatJabatan})
              </div>
            </div>
          );
      }
    };

    return (
      <UnitReportWorkspaceShell
        unitLabel={`Intensif & Perinatologi · ${analytics.meta.cakupanLabel}`}
        periodLabel={analytics.meta.periodeLabel}
        pptxSlideCount={8}
        previewMode={previewMode}
        onPreviewModeChange={setPreviewMode}
        downloading={downloading}
        onDownloadPdf={handleDownloadPdf}
        onDownloadPptx={handleDownloadPptx}
        filterBar={filterSlot}
        analisisText={analisisText}
        onAnalisisChange={(val) => {
          setAnalisisEdited(true);
          setAnalisisText(val);
        }}
        onResetAnalisis={() => {
          setAnalisisEdited(false);
          setAnalisisText(analytics.pdsaNarrative || '');
          onToast('Narasi analisis dikembalikan ke hasil otomatis.', 'info');
        }}
        signatories={signatories}
        onSignatoriesChange={handleSignatoriesChange}
        a4Preview={a4Preview}
        pptxPreview={
          <OfficialPptxSlideFrame
            slideIndex={slideIndex}
            totalSlides={8}
            slideTitle={slideTitles[slideIndex - 1] || slideTitles[0]}
            unitName={`Intensif & Perinatologi · ${analytics.meta.cakupanLabel}`}
            periodLabel={analytics.meta.periodeLabel}
            isCover={slideIndex === 1}
            onSlideChange={setSlideIndex}
          >
            {renderIpiSlide()}
          </OfficialPptxSlideFrame>
        }
        historyRows={reportHistoryRows}
        historyTitle="Riwayat Ekspor Laporan Resmi IPI & Perinatologi"
      />
    );
  }

  // MASTER DATA MODE
  const hcuBeds = bundle.beds.filter((b) => b.kodeUnit === 'HCU');
  const hcuOccupied = hcuBeds.filter((b) => b.statusBed === 'OCCUPIED').length;
  const activeRefMeta = REF_TABS.find((t) => t.key === refTab) || REF_TABS[0];
  const filteredRefs = bundle.references.filter((r) => r.kategori === refTab);

  return (
    <div className="space-y-5">
      {/* Saklar Ekspansi 5 Bed HCU Lantai 4 */}
      <div className="rounded-3xl bg-gradient-to-r from-[#064E3B] to-[#0F6A44] text-white p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4 shadow-sm">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-2 text-xs font-bold text-emerald-200">
            <Power className="w-4 h-4" />
            SAKLAR EKSPANSI KAPASITAS · SK DIREKTUR RSUD RENGASDENGKLOK
          </div>
          <h3 className="text-lg font-extrabold">
            5 Bed High Care Unit (HCU) Lantai 4 — Status: {bundle.hcuActive ? 'AKTIF (24 Bed Total)' : 'NON-AKTIF (19 Bed Standar)'}
          </h3>
          <p className="text-xs text-emerald-100/90 max-w-2xl">
            Saat diaktifkan, 5 bed HCU otomatis muncul di Bed Board, Layar TV Publik, opsi Mutasi Step-Down dari ICU, dan pembagi perhitungan BOR. Sistem melarang penonaktifan apabila masih ada bed HCU berstatus OCCUPIED ({hcuOccupied} terisi saat ini).
          </p>
        </div>

        <button
          type="button"
          disabled={togglingHcu}
          onClick={handleToggleHcu}
          className={`inline-flex items-center justify-center gap-2 px-5 py-3 rounded-2xl text-xs font-extrabold transition-colors cursor-pointer shrink-0 disabled:opacity-60 ${
            bundle.hcuActive
              ? 'bg-white text-[#064E3B] hover:bg-emerald-50'
              : 'bg-[#10B981] text-[#052E23] hover:bg-[#34D399]'
          }`}
        >
          <Power className="w-4 h-4" />
          {togglingHcu
            ? 'Memproses...'
            : bundle.hcuActive
              ? 'Nonaktifkan 5 Bed HCU'
              : 'Aktifkan 5 Bed HCU Lantai 4'}
        </button>
      </div>

      {/* Master Bed CRUD */}
      <div className="bg-white dark:bg-[#111D18] border border-[#DCE7DF] dark:border-[#243B31] rounded-3xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-bold text-[#0F1E17] dark:text-white flex items-center gap-2">
            <BedDouble className="w-4 h-4 text-[#15803D] dark:text-[#34D399]" />
            Master Tempat Tidur Intensif &amp; Perinatologi ({bundle.beds.length} Terdaftar)
          </h3>
          <button
            type="button"
            onClick={() => setConfirmResetOpen(true)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-amber-300 dark:border-amber-700 text-amber-700 dark:text-amber-300 text-xs font-bold hover:bg-amber-50 dark:hover:bg-amber-950/30 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" /> Reset Data Demo
          </button>
        </div>

        <form onSubmit={handleAddBed} className="grid grid-cols-1 sm:grid-cols-6 gap-2.5 bg-[#F6FAF7] dark:bg-[#0B1410] p-3.5 rounded-2xl border border-[#DCE7DF] dark:border-[#243B31]">
          <select
            value={newBedUnit}
            onChange={(e) => setNewBedUnit(e.target.value as IpiUnitCode)}
            className="px-3 py-2 rounded-xl bg-white dark:bg-[#111D18] border border-[#DCE7DF] dark:border-[#243B31] text-xs font-semibold"
          >
            {IPI_UNIT_ORDER.map((u) => (
              <option key={u} value={u}>
                {u}
              </option>
            ))}
          </select>
          <input
            value={newBedNo}
            onChange={(e) => setNewBedNo(e.target.value)}
            placeholder="No Bed (mis. ICU-08)"
            className="px-3 py-2 rounded-xl bg-white dark:bg-[#111D18] border border-[#DCE7DF] dark:border-[#243B31] text-xs"
          />
          <input
            value={newBedLantai}
            onChange={(e) => setNewBedLantai(e.target.value)}
            placeholder="Lantai (mis. Lantai 3)"
            className="px-3 py-2 rounded-xl bg-white dark:bg-[#111D18] border border-[#DCE7DF] dark:border-[#243B31] text-xs"
          />
          <select
            value={newBedTipe}
            onChange={(e) => setNewBedTipe(e.target.value)}
            className="px-3 py-2 rounded-xl bg-white dark:bg-[#111D18] border border-[#DCE7DF] dark:border-[#243B31] text-xs"
          >
            <option value="Reguler">Reguler</option>
            <option value="Isolasi">Isolasi</option>
            <option value="Inkubator">Inkubator</option>
            <option value="Box Bayi">Box Bayi</option>
          </select>
          <input
            value={newBedCatatan}
            onChange={(e) => setNewBedCatatan(e.target.value)}
            placeholder="Catatan (opsional)"
            className="px-3 py-2 rounded-xl bg-white dark:bg-[#111D18] border border-[#DCE7DF] dark:border-[#243B31] text-xs"
          />
          <button
            type="submit"
            disabled={savingBed}
            className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-[#064E3B] hover:bg-[#053D2E] text-white text-xs font-bold cursor-pointer disabled:opacity-60"
          >
            <Plus className="w-3.5 h-3.5" /> Tambah Bed
          </button>
        </form>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-[#DCE7DF] dark:border-[#243B31] text-[11px] uppercase text-[#55695E] dark:text-[#9BB2A5]">
                <th className="py-2.5 px-3">Unit</th>
                <th className="py-2.5 px-3">No. Bed</th>
                <th className="py-2.5 px-3">Lantai</th>
                <th className="py-2.5 px-3">Tipe</th>
                <th className="py-2.5 px-3">Status</th>
                <th className="py-2.5 px-3">Aktif</th>
                <th className="py-2.5 px-3 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EEF3F0] dark:divide-[#1D2F27]">
              {bundle.beds.map((b) => (
                <tr key={b.idBed} className="hover:bg-[#F6FAF7] dark:hover:bg-[#15241D]">
                  <td className="py-2 px-3 font-bold text-[#064E3B] dark:text-[#34D399]">{b.kodeUnit}</td>
                  <td className="py-2 px-3 font-mono font-bold text-[#0F1E17] dark:text-white">{b.noBed}</td>
                  <td className="py-2 px-3 text-[#55695E] dark:text-[#9BB2A5]">{b.lantai}</td>
                  <td className="py-2 px-3">
                    {b.tipeBed}
                    {b.catatanBed ? <span className="text-[#55695E] dark:text-[#9BB2A5]"> · {b.catatanBed}</span> : null}
                  </td>
                  <td className="py-2 px-3 font-mono font-bold">{b.statusBed}</td>
                  <td className="py-2 px-3">
                    {b.isActive ? (
                      <span className="inline-flex items-center gap-1 text-[#15803D] dark:text-[#34D399] font-bold">
                        <CheckCircle2 className="w-3.5 h-3.5" /> Aktif
                      </span>
                    ) : (
                      <span className="text-slate-400 font-semibold">Non-Aktif</span>
                    )}
                  </td>
                  <td className="py-2 px-3 text-right">
                    <button
                      type="button"
                      disabled={b.statusBed === 'OCCUPIED'}
                      onClick={() => setConfirmDeleteBed(b)}
                      title={b.statusBed === 'OCCUPIED' ? 'Bed sedang terisi pasien' : 'Hapus Bed'}
                      className="p-1.5 rounded-lg text-[#55695E] hover:text-red-600 disabled:opacity-30 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Master Referensi CRUD */}
      <div className="bg-white dark:bg-[#111D18] border border-[#DCE7DF] dark:border-[#243B31] rounded-3xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-bold text-[#0F1E17] dark:text-white flex items-center gap-2">
            <Database className="w-4 h-4 text-[#15803D] dark:text-[#34D399]" />
            Master Referensi (DPJP, Alat Kritis, Jaminan, Asal, Cara Keluar, ICD-10)
          </h3>
          <div className="flex flex-wrap gap-1.5">
            {REF_TABS.map((t) => (
              <button
                key={t.key}
                type="button"
                onClick={() => {
                  setRefTab(t.key);
                  setEditingRefId('');
                  setRefKode('');
                  setRefNilai('');
                  setRefSubInfo('');
                }}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                  refTab === t.key
                    ? 'bg-[#064E3B] text-white'
                    : 'bg-[#F6FAF7] dark:bg-[#0B1410] text-[#55695E] dark:text-[#9BB2A5]'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>

        {refTab === 'DPJP' ? (
          <div className="space-y-3">
            <div className="p-3.5 rounded-2xl bg-[#ECF6F0] dark:bg-[#102019] border border-[#C6E4D0] dark:border-[#214233] flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex items-start gap-2.5 text-[#064E3B] dark:text-[#A7F3D0]">
                <CheckCircle2 className="w-4 h-4 text-[#15803D] dark:text-[#34D399] shrink-0 mt-0.5" />
                <div>
                  <p className="font-bold">Tersinkronisasi Otomatis dengan Master Data Dokter RSUD</p>
                  <p className="text-[11px] text-[#1E3A2D] dark:text-[#9BB2A5] mt-0.5">
                    Daftar DPJP Utama, DPJP Konsulen, DPJP Sebelumnya (Readmisi), dan Mutasi di modul Intensif &amp; Perinatologi diambil langsung dari menu <strong>Master Data</strong> terpusat agar seragam dengan IGD, Rawat Inap, dan BDRS. Untuk menambah atau mengubah dokter, kelola melalui menu <strong>Master Data</strong>.
                  </p>
                </div>
              </div>
              <span className="px-2.5 py-1 rounded-lg bg-[#064E3B] text-white font-mono font-bold text-[11px] shrink-0">
                {doctors.filter((d) => d.statusAktif).length} Aktif / {doctors.length} Total
              </span>
            </div>

            <div className="overflow-x-auto max-h-80 overflow-y-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-[#DCE7DF] dark:border-[#243B31] text-[11px] uppercase text-[#55695E] dark:text-[#9BB2A5]">
                    <th className="py-2 px-3">Kode</th>
                    <th className="py-2 px-3">Nama Dokter / DPJP</th>
                    <th className="py-2 px-3">Spesialisasi</th>
                    <th className="py-2 px-3">NIP / SIP</th>
                    <th className="py-2 px-3 text-right">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EEF3F0] dark:divide-[#1D2F27]">
                  {doctors.map((doc) => (
                    <tr key={doc.id} className="hover:bg-[#F6FAF7] dark:hover:bg-[#15241D]">
                      <td className="py-2 px-3 font-mono font-bold text-[#064E3B] dark:text-[#34D399]">{doc.id}</td>
                      <td className="py-2 px-3 font-semibold text-[#0F1E17] dark:text-white">{doc.nama}</td>
                      <td className="py-2 px-3 text-[#55695E] dark:text-[#9BB2A5]">{doc.spesialisasi || '-'}</td>
                      <td className="py-2 px-3 font-mono text-[#55695E] dark:text-[#9BB2A5]">{doc.nipSip || '-'}</td>
                      <td className="py-2 px-3 text-right">
                        {doc.statusAktif ? (
                          <span className="inline-flex items-center gap-1 text-[#15803D] dark:text-[#34D399] font-bold">
                            <CheckCircle2 className="w-3.5 h-3.5" /> Aktif
                          </span>
                        ) : (
                          <span className="text-slate-400 font-semibold">Non-Aktif</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        ) : (
          <>
            <form onSubmit={handleSaveRef} className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 bg-[#F6FAF7] dark:bg-[#0B1410] p-3.5 rounded-2xl border border-[#DCE7DF] dark:border-[#243B31]">
              <input
                value={refKode}
                onChange={(e) => setRefKode(e.target.value)}
                placeholder={activeRefMeta.codePlaceholder}
                className="sm:col-span-3 px-3 py-2 rounded-xl bg-white dark:bg-[#111D18] border border-[#DCE7DF] dark:border-[#243B31] text-xs font-mono"
              />
              <input
                value={refNilai}
                onChange={(e) => setRefNilai(e.target.value)}
                placeholder={activeRefMeta.valuePlaceholder}
                className="sm:col-span-4 px-3 py-2 rounded-xl bg-white dark:bg-[#111D18] border border-[#DCE7DF] dark:border-[#243B31] text-xs"
              />
              <input
                value={refSubInfo}
                onChange={(e) => setRefSubInfo(e.target.value)}
                placeholder={activeRefMeta.subPlaceholder}
                className="sm:col-span-3 px-3 py-2 rounded-xl bg-white dark:bg-[#111D18] border border-[#DCE7DF] dark:border-[#243B31] text-xs"
              />
              <button
                type="submit"
                disabled={savingRef}
                className="sm:col-span-2 inline-flex items-center justify-center gap-1 px-3 py-2 rounded-xl bg-[#15803D] hover:bg-[#166534] text-white text-xs font-bold cursor-pointer disabled:opacity-60"
              >
                {editingRefId ? <Save className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
                {editingRefId ? 'Perbarui' : 'Simpan'}
              </button>
            </form>

            <div className="overflow-x-auto max-h-80 overflow-y-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-[#DCE7DF] dark:border-[#243B31] text-[11px] uppercase text-[#55695E] dark:text-[#9BB2A5]">
                    <th className="py-2 px-3">Kode</th>
                    <th className="py-2 px-3">{refTab === 'ALAT_KRITIS' ? 'Total Unit' : 'Nilai / Nama'}</th>
                    <th className="py-2 px-3">Keterangan</th>
                    <th className="py-2 px-3 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EEF3F0] dark:divide-[#1D2F27]">
                  {filteredRefs.map((r) => (
                    <tr key={r.id} className="hover:bg-[#F6FAF7] dark:hover:bg-[#15241D]">
                      <td className="py-2 px-3 font-mono font-bold text-[#064E3B] dark:text-[#34D399]">{r.kode}</td>
                      <td className="py-2 px-3 font-semibold text-[#0F1E17] dark:text-white">{r.nilai}</td>
                      <td className="py-2 px-3 text-[#55695E] dark:text-[#9BB2A5]">{r.subInfo || '-'}</td>
                      <td className="py-2 px-3 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingRefId(r.id);
                            setRefKode(r.kode);
                            setRefNilai(r.nilai);
                            setRefSubInfo(r.subInfo);
                          }}
                          className="p-1.5 rounded-lg text-[#55695E] hover:text-[#15803D] cursor-pointer mr-1"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteRef(r)}
                          className="p-1.5 rounded-lg text-[#55695E] hover:text-red-600 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>

      {/* Confirm Delete Bed Modal */}
      {confirmDeleteBed && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-[#111D18] border border-[#DCE7DF] dark:border-[#243B31] rounded-3xl max-w-sm w-full p-6 space-y-4 shadow-xl">
            <h4 className="text-base font-bold text-[#0F1E17] dark:text-white">Hapus Master Bed?</h4>
            <p className="text-xs text-[#55695E] dark:text-[#9BB2A5]">
              Bed <strong className="font-mono text-[#0F1E17] dark:text-white">{confirmDeleteBed.noBed}</strong> ({confirmDeleteBed.kodeUnit}) akan dihapus dari daftar kapasitas ruang.
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmDeleteBed(null)}
                className="px-4 py-2 rounded-xl border border-[#DCE7DF] dark:border-[#243B31] text-xs font-semibold cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleDeleteBed}
                className="px-4 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-bold cursor-pointer"
              >
                Ya, Hapus
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Confirm Delete Reference Modal */}
      {confirmDeleteRef && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-[#111D18] border border-[#DCE7DF] dark:border-[#243B31] rounded-3xl max-w-sm w-full p-6 space-y-4 shadow-xl">
            <h4 className="text-base font-bold text-[#0F1E17] dark:text-white">Hapus Item Referensi?</h4>
            <p className="text-xs text-[#55695E] dark:text-[#9BB2A5]">
              Referensi <strong className="font-mono text-[#0F1E17] dark:text-white">{confirmDeleteRef.kode}</strong> ({confirmDeleteRef.nilai}) akan dihapus.
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmDeleteRef(null)}
                className="px-4 py-2 rounded-xl border border-[#DCE7DF] dark:border-[#243B31] text-xs font-semibold cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleDeleteRef}
                className="px-4 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-bold cursor-pointer"
              >
                Ya, Hapus
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Confirm Reset Demo Modal */}
      {confirmResetOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-[#111D18] border border-[#DCE7DF] dark:border-[#243B31] rounded-3xl max-w-sm w-full p-6 space-y-4 shadow-xl">
            <div className="flex items-center gap-2 text-amber-600 dark:text-amber-400">
              <AlertTriangle className="w-5 h-5" />
              <h4 className="text-base font-bold">Reset Data Simulasi IPI?</h4>
            </div>
            <p className="text-xs text-[#55695E] dark:text-[#9BB2A5] leading-relaxed">
              Seluruh data bed, pasien, 6 SKP, dan log SDM/Kendala modul Intensif &amp; Perinatologi akan dikembalikan ke data awal simulasi RSUD Rengasdengklok.
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmResetOpen(false)}
                className="px-4 py-2 rounded-xl border border-[#DCE7DF] dark:border-[#243B31] text-xs font-semibold cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={resetting}
                onClick={handleResetDemo}
                className="px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold cursor-pointer disabled:opacity-60"
              >
                {resetting ? 'Mereset...' : 'Ya, Reset'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
