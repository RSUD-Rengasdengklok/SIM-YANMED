import { useMemo, useState } from 'react';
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
import { buildIpiReportDataset } from '../shared/institutionalReport';
import { apiFetch } from '../lib/api';
import { InstitutionalReportStudio } from './InstitutionalReportStudio';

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

  const ipiDataset = useMemo(
    () =>
      buildIpiReportDataset(
        bundle,
        lifeSupport,
        analytics,
        cakupan,
        tipePeriode,
        tahun,
        bulan,
        triwulan,
        user
      ),
    [bundle, lifeSupport, analytics, cakupan, tipePeriode, tahun, bulan, triwulan, user]
  );

  const logReportExport = async (format: 'PDF_A4' | 'PDF_16x9' | 'PPTX_16x9') => {
    const labelMap: Record<'PDF_A4' | 'PDF_16x9' | 'PPTX_16x9', string> = {
      PDF_A4: 'PDF A4 Resmi',
      PDF_16x9: 'Presentasi PDF 16:9',
      PPTX_16x9: 'Presentasi PPTX 16:9',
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
          detailDeskripsi: `Periode ${analytics.meta.periodeLabel} · BOR ${analytics.summary.bor}% · VUR ${analytics.summary.vur}%`,
          tindakLanjutAtauFormat: format,
          statusTindakLanjut: 'Selesai',
        }),
      });
      onUpdated(res, `Laporan ${labelMap[format]} tercatat di riwayat ekspor.`);
    } catch {
      // File sudah diunduh dari studio; abaikan bila logging gagal
    }
  };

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

    return (
      <InstitutionalReportStudio
        dataset={ipiDataset}
        filterSlot={filterSlot}
        onExportCompleted={(fmt) => {
          void logReportExport(fmt);
        }}
        onToast={onToast}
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
                    Daftar DPJP Utama, DPJP Konsulen, DPJP Sebelumnya (Readmisi), dan Mutasi di modul Intensif &amp; Perinatologi diambil langsung dari menu <strong>Master Data</strong> terpusat agar seragam dengan IGD, Rawat Inap, BDRS, dan Rekam Medis. Untuk menambah atau mengubah dokter, kelola melalui menu <strong>Master Data</strong>.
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
              Seluruh data bed, pasien, sensus shift, 6 SKP, dan log SDM/Kendala modul Intensif &amp; Perinatologi akan dikembalikan ke data awal simulasi RSUD Rengasdengklok.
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
