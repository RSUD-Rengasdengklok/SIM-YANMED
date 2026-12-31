import { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Download,
  Edit3,
  Plus,
  Search,
  Send,
  Trash2,
  X,
} from 'lucide-react';
import { apiFetch } from '../lib/api';

import {
  formatDateIdDisplay,
  formatDurasiText,
  getLabWibToday,
  hitungDurasiMenitLintasMalam,
  hitungUsiaDanKategori,
  LAB_RUJUKAN_TEMPAT_OPTIONS,
  normalizeTime24,
  type LabRujukanKeluar,
  type LabStateBundle,
} from '../shared/lab';
import { buildLabDokterOptions } from '../shared/labDokterPengirim';

interface LabRujukanKeluarPanelProps {
  state: LabStateBundle;
  filterYear: number;
  filterMonth: number;
  canWrite: boolean;
  canDelete: boolean;
  onRefresh: () => void;
  onToast: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

const MONTHS = [
  'Semua Bulan',
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
];

const emptyForm = (today: string) => ({
  idRujukan: '',
  tanggal: today,
  namaPasien: '',
  noRm: '',
  tglLahir: '',
  namaPemeriksaan: '',
  jamPengambilan: '08:00:00',
  jamSelesai: '',
  dokterPengirim: '',
  asalRuangan: '',
  validator: '',
  tempatRujukan: LAB_RUJUKAN_TEMPAT_OPTIONS[0] as string,
  hasil: '',
  statusHasil: 'Menunggu Hasil' as 'Menunggu Hasil' | 'Selesai',
});

export function LabRujukanKeluarPanel({
  state,
  filterYear,
  filterMonth,
  canWrite,
  canDelete,
  onRefresh,
  onToast,
}: LabRujukanKeluarPanelProps) {
  const today = getLabWibToday();
  const [fMonth, setFMonth] = useState<number>(filterMonth);
  const [fYear, setFYear] = useState<number>(filterYear);
  const [fTempat, setFTempat] = useState<string>('ALL');
  const [fStatus, setFStatus] = useState<string>('ALL');
  const [search, setSearch] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [modalMode, setModalMode] = useState<'CREATE' | 'UPDATE_HASIL'>('CREATE');
  const [form, setForm] = useState(() => emptyForm(today));
  const [saving, setSaving] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const allRows = state.rujukanKeluar || [];

  const tempatList = useMemo(() => {
    const s = new Set<string>(LAB_RUJUKAN_TEMPAT_OPTIONS);
    allRows.forEach((r) => {
      if (r.tempatRujukan) s.add(r.tempatRujukan);
    });
    return Array.from(s).sort();
  }, [allRows]);

  const dokterOptions = useMemo(() => {
    const extra: string[] = [
      ...allRows.map((r) => r.dokterPengirim),
      ...state.transactions.map((t) => t.dokterPengirim),
    ];
    return buildLabDokterOptions(extra);
  }, [allRows, state.transactions]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return allRows
      .filter((r) => {
        if (r.tahun !== fYear) return false;
        if (fMonth > 0 && r.periodeBulan !== fMonth) return false;
        if (fTempat !== 'ALL' && r.tempatRujukan !== fTempat) return false;
        if (fStatus !== 'ALL' && r.statusHasil !== fStatus) return false;
        if (q) {
          const hay = `${r.namaPasien} ${r.noRm} ${r.namaPemeriksaan} ${r.tempatRujukan} ${r.dokterPengirim} ${r.asalRuangan} ${r.validator} ${r.hasil}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => `${b.tanggal} ${b.jamPengambilan}`.localeCompare(`${a.tanggal} ${a.jamPengambilan}`));
  }, [allRows, fYear, fMonth, fTempat, fStatus, search]);

  const kpis = useMemo(() => {
    const total = filtered.length;
    const menunggu = filtered.filter((r) => r.statusHasil === 'Menunggu Hasil').length;
    const selesai = filtered.filter((r) => r.statusHasil === 'Selesai').length;
    const durItems = filtered.filter((r) => typeof r.durasiMenit === 'number' && r.durasiMenit >= 0);
    const avgDur =
      durItems.length > 0
        ? Math.round(durItems.reduce((s, r) => s + Number(r.durasiMenit || 0), 0) / durItems.length)
        : null;
    return { total, menunggu, selesai, avgDur };
  }, [filtered]);

  const liveAge = useMemo(() => {
    if (!form.tglLahir || !form.tanggal) return null;
    return hitungUsiaDanKategori(form.tglLahir, form.tanggal);
  }, [form.tglLahir, form.tanggal]);

  const liveDurasi = useMemo(() => {
    if (!form.jamPengambilan || !form.jamSelesai) return null;
    const m = hitungDurasiMenitLintasMalam(form.jamPengambilan, form.jamSelesai);
    return m !== null ? { menit: m, text: formatDurasiText(m) } : null;
  }, [form.jamPengambilan, form.jamSelesai]);

  const openCreate = () => {
    setForm(emptyForm(today));
    setModalMode('CREATE');
    setModalOpen(true);
  };

  const openUpdateHasil = (row: LabRujukanKeluar) => {
    const nowTime = new Date(Date.now() + 7 * 60 * 60 * 1000).toISOString().slice(11, 19);
    setForm({
      idRujukan: row.idRujukan,
      tanggal: row.tanggal,
      namaPasien: row.namaPasien,
      noRm: row.noRm,
      tglLahir: row.tglLahir || '',
      namaPemeriksaan: row.namaPemeriksaan,
      jamPengambilan: row.jamPengambilan || '08:00:00',
      jamSelesai: row.jamSelesai || nowTime,
      dokterPengirim: row.dokterPengirim || '',
      asalRuangan: row.asalRuangan || '',
      validator: row.validator || '',
      tempatRujukan: row.tempatRujukan || LAB_RUJUKAN_TEMPAT_OPTIONS[0],
      hasil: row.hasil === 'Menunggu hasil dari lab rujukan' ? '' : row.hasil || '',
      statusHasil: 'Selesai',
    });
    setModalMode('UPDATE_HASIL');
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canWrite) return;
    if (!form.namaPasien.trim() || !form.noRm.trim() || !form.namaPemeriksaan.trim() || !form.tempatRujukan.trim()) {
      onToast('Nama Pasien, No. RM, Nama Pemeriksaan, dan Tempat Rujukan wajib diisi.', 'error');
      return;
    }
    setSaving(true);
    try {
      await apiFetch('/api/lab/rujukan-keluar', {
        method: 'POST',
        body: JSON.stringify({
          ...form,
          jamPengambilan: normalizeTime24(form.jamPengambilan) || '08:00:00',
          jamSelesai: normalizeTime24(form.jamSelesai),
        }),
      });
      setModalOpen(false);
      onToast(
        modalMode === 'UPDATE_HASIL'
          ? 'Hasil rujukan keluar berhasil diperbarui.'
          : 'Data rujukan lab keluar berhasil dicatat.',
        'success'
      );
      onRefresh();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Gagal menyimpan data rujukan keluar.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!canDelete) return;
    try {
      await apiFetch(`/api/lab/rujukan-keluar/${encodeURIComponent(id)}`, { method: 'DELETE' });
      setConfirmDeleteId(null);
      onToast('Data rujukan keluar dihapus.', 'info');
      onRefresh();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Gagal menghapus data rujukan keluar.', 'error');
    }
  };

  const handleExportCsv = async () => {
    const { downloadLabCsv } = await import('../lib/labExports');
    const headers = [
      'No',
      'Tanggal',
      'Nama Pasien',
      'No RM',
      'Tanggal Lahir',
      'Usia',
      'Kategori Usia',
      'Nama Pemeriksaan',
      'Jam Pengambilan',
      'Jam Selesai',
      'Durasi',
      'Nama Dokter Pengirim',
      'Asal Ruangan',
      'Validator',
      'Tempat Rujukan',
      'Hasil',
    ];
    const rows = filtered.map((r, idx) => [
      idx + 1,
      formatDateIdDisplay(r.tanggal),
      r.namaPasien,
      r.noRm,
      r.tglLahir ? formatDateIdDisplay(r.tglLahir) : '-',
      r.usia !== '' ? `${r.usia} th` : '-',
      r.kategoriUsia || '-',
      r.namaPemeriksaan,
      r.jamPengambilan || '-',
      r.jamSelesai || '-',
      r.durasiText || 'Menunggu Hasil',
      r.dokterPengirim || '-',
      r.asalRuangan || '-',
      r.validator || '-',
      r.tempatRujukan,
      r.hasil || '-',
    ]);
    const label = fMonth > 0 ? `${fYear}_${String(fMonth).padStart(2, '0')}` : `${fYear}_TAHUNAN`;
    downloadLabCsv(`RUJUKAN_LAB_KELUAR_16_KOLOM_${label}.csv`, headers, rows);
    onToast(`CSV 16 kolom (${rows.length} baris) berhasil diunduh.`, 'success');
  };

  return (
    <div className="space-y-4">
      {/* 4 KPI Summary Cards */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="rounded-xl border border-emerald-900/10 bg-white p-4 dark:border-white/10 dark:bg-[#0D1A15]">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Total Rujukan Keluar</p>
          <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-[#064E3B] dark:text-emerald-300">
            {kpis.total}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
            {fMonth > 0 ? `${MONTHS[fMonth]} ${fYear}` : `Tahun ${fYear}`}
          </p>
        </div>
        <div className="rounded-xl border border-emerald-900/10 bg-white p-4 dark:border-white/10 dark:bg-[#0D1A15]">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Menunggu Hasil</p>
          <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-amber-600 dark:text-amber-400">
            {kpis.menunggu}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">Belum ada jam selesai</p>
        </div>
        <div className="rounded-xl border border-emerald-900/10 bg-white p-4 dark:border-white/10 dark:bg-[#0D1A15]">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Selesai</p>
          <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-[#15803D] dark:text-[#34D399]">
            {kpis.selesai}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">Hasil diterima & tercatat</p>
        </div>
        <div className="rounded-xl border border-emerald-900/10 bg-white p-4 dark:border-white/10 dark:bg-[#0D1A15]">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Rata-Rata Durasi</p>
          <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-[#0F766E] dark:text-teal-300">
            {kpis.avgDur === null ? 'TDD' : formatDurasiText(kpis.avgDur)}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">Lintas malam otomatis</p>
        </div>
      </div>

      {/* Filter & Actions Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-900/10 bg-white p-3.5 dark:border-white/10 dark:bg-[#0D1A15]">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari pasien, No. RM, tes, lab..."
              className="w-52 rounded-lg border border-slate-200 bg-white py-1.5 pl-8 pr-3 text-xs text-slate-800 dark:border-white/10 dark:bg-[#09130F] dark:text-slate-100"
            />
          </div>
          <select
            value={fMonth}
            onChange={(e) => setFMonth(Number(e.target.value))}
            className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs dark:border-white/10 dark:bg-[#09130F] dark:text-slate-100"
          >
            {MONTHS.map((m, idx) => (
              <option key={m} value={idx}>{m}</option>
            ))}
          </select>
          <select
            value={fYear}
            onChange={(e) => setFYear(Number(e.target.value))}
            className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-mono text-xs tabular-nums dark:border-white/10 dark:bg-[#09130F] dark:text-slate-100"
          >
            {[2025, 2026, 2027].map((y) => (
              <option key={y} value={y}>{y}</option>
            ))}
          </select>
          <select
            value={fTempat}
            onChange={(e) => setFTempat(e.target.value)}
            className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs dark:border-white/10 dark:bg-[#09130F] dark:text-slate-100"
          >
            <option value="ALL">Semua Lab Rujukan</option>
            {tempatList.map((t) => (
              <option key={t} value={t}>{t}</option>
            ))}
          </select>
          <select
            value={fStatus}
            onChange={(e) => setFStatus(e.target.value)}
            className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs dark:border-white/10 dark:bg-[#09130F] dark:text-slate-100"
          >
            <option value="ALL">Semua Status</option>
            <option value="Menunggu Hasil">Menunggu Hasil</option>
            <option value="Selesai">Selesai</option>
          </select>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-white/10 dark:bg-white/5 dark:text-slate-200"
          >
            <Download className="h-3.5 w-3.5" /> Ekspor CSV 16 Kolom
          </button>
          {canWrite && (
            <button
              type="button"
              onClick={openCreate}
              className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg bg-[#064E3B] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#15803D]"
            >
              <Plus className="h-3.5 w-3.5" /> Catat Rujukan Keluar
            </button>
          )}
        </div>
      </div>

      {/* 16-Column RSUD Table */}
      <div className="overflow-hidden rounded-xl border border-emerald-900/10 bg-white dark:border-white/10 dark:bg-[#0D1A15]">
        <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3 dark:border-white/10">
          <div>
            <h4 className="text-sm font-bold text-slate-900 dark:text-white">
              Daftar Rujukan Lab Keluar (Format 16 Kolom RSUD)
            </h4>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Pasien RSUD yang sampelnya dirujuk keluar ke lab mitra · {filtered.length} baris ditampilkan
            </p>
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[1380px] text-left text-xs">
            <thead className="bg-emerald-50/70 text-[11px] font-semibold text-[#064E3B] dark:bg-emerald-950/40 dark:text-emerald-200">
              <tr>
                <th className="px-2.5 py-2.5 text-center">No</th>
                <th className="px-2.5 py-2.5">Tanggal</th>
                <th className="px-2.5 py-2.5">Nama Pasien</th>
                <th className="px-2.5 py-2.5">No RM</th>
                <th className="px-2.5 py-2.5">Tgl Lahir</th>
                <th className="px-2.5 py-2.5 text-center">Usia</th>
                <th className="px-2.5 py-2.5">Kategori Usia</th>
                <th className="px-2.5 py-2.5">Nama Pemeriksaan</th>
                <th className="px-2.5 py-2.5">Jam Ambil</th>
                <th className="px-2.5 py-2.5">Jam Selesai</th>
                <th className="px-2.5 py-2.5">Durasi</th>
                <th className="px-2.5 py-2.5">Dokter Pengirim</th>
                <th className="px-2.5 py-2.5">Asal Ruangan</th>
                <th className="px-2.5 py-2.5">Validator</th>
                <th className="px-2.5 py-2.5">Tempat Rujukan</th>
                <th className="px-2.5 py-2.5">Hasil & Status</th>
                {(canWrite || canDelete) && <th className="px-2.5 py-2.5 text-right">Aksi</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-white/5">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={17} className="px-4 py-10 text-center text-xs text-slate-400">
                    Belum ada catatan rujukan lab keluar pada filter periode ini.
                  </td>
                </tr>
              ) : (
                filtered.map((r, idx) => (
                  <tr key={r.idRujukan} className="hover:bg-emerald-50/30 dark:hover:bg-white/[0.03]">
                    <td className="px-2.5 py-2 text-center font-mono tabular-nums text-slate-500">{idx + 1}</td>
                    <td className="px-2.5 py-2 font-mono tabular-nums whitespace-nowrap">{formatDateIdDisplay(r.tanggal)}</td>
                    <td className="px-2.5 py-2 font-medium text-slate-900 dark:text-slate-100">{r.namaPasien}</td>
                    <td className="px-2.5 py-2 font-mono tabular-nums">{r.noRm}</td>
                    <td className="px-2.5 py-2 font-mono tabular-nums whitespace-nowrap">{r.tglLahir ? formatDateIdDisplay(r.tglLahir) : '-'}</td>
                    <td className="px-2.5 py-2 text-center font-mono tabular-nums">{r.usia !== '' ? `${r.usia} th` : '-'}</td>
                    <td className="px-2.5 py-2 text-slate-600 dark:text-slate-300">{r.kategoriUsia || '-'}</td>
                    <td className="max-w-[210px] px-2.5 py-2 text-slate-800 dark:text-slate-200">{r.namaPemeriksaan}</td>
                    <td className="px-2.5 py-2 font-mono tabular-nums whitespace-nowrap">{r.jamPengambilan || '-'}</td>
                    <td className="px-2.5 py-2 font-mono tabular-nums whitespace-nowrap">{r.jamSelesai || '-'}</td>
                    <td className={`px-2.5 py-2 font-mono text-[11px] tabular-nums whitespace-nowrap font-semibold ${r.statusHasil === 'Selesai' ? 'text-[#0F766E] dark:text-teal-300' : 'text-amber-600 dark:text-amber-400'}`}>
                      {r.durasiText || 'Menunggu Hasil'}
                    </td>
                    <td className="px-2.5 py-2 text-slate-700 dark:text-slate-300">{r.dokterPengirim || '-'}</td>
                    <td className="px-2.5 py-2 text-slate-700 dark:text-slate-300">{r.asalRuangan || '-'}</td>
                    <td className="px-2.5 py-2 text-slate-700 dark:text-slate-300">{r.validator || '-'}</td>
                    <td className="px-2.5 py-2 font-medium text-[#064E3B] dark:text-emerald-300">{r.tempatRujukan}</td>
                    <td className="max-w-[200px] px-2.5 py-2">
                      <span className={`inline-flex items-center gap-1 text-[11px] font-semibold ${r.statusHasil === 'Selesai' ? 'text-[#15803D] dark:text-[#34D399]' : 'text-amber-600 dark:text-amber-400'}`}>
                        {r.statusHasil === 'Selesai' ? <CheckCircle2 className="h-3 w-3 shrink-0" /> : <Clock className="h-3 w-3 shrink-0" />}
                        {r.statusHasil}
                      </span>
                      <div className="truncate text-[11px] text-slate-500 dark:text-slate-400" title={r.hasil}>
                        {r.hasil || '-'}
                      </div>
                    </td>
                    {(canWrite || canDelete) && (
                      <td className="px-2.5 py-2 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          {canWrite && (
                            <button
                              type="button"
                              onClick={() => openUpdateHasil(r)}
                              title="Update Hasil & Jam Selesai"
                              className="inline-flex items-center gap-1 rounded-md border border-emerald-700/20 bg-emerald-50 px-2 py-1 text-[11px] font-semibold text-[#064E3B] hover:bg-emerald-100 dark:bg-emerald-950/50 dark:text-emerald-200"
                            >
                              <Edit3 className="h-3 w-3" /> Hasil
                            </button>
                          )}
                          {canDelete && (
                            confirmDeleteId === r.idRujukan ? (
                              <div className="inline-flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => handleDelete(r.idRujukan)}
                                  className="rounded-md bg-rose-600 px-2 py-1 text-[10px] font-bold text-white hover:bg-rose-700"
                                >
                                  Hapus
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteId(null)}
                                  className="rounded-md border border-slate-300 px-1.5 py-1 text-[10px] text-slate-600 dark:border-white/20 dark:text-slate-300"
                                >
                                  Batal
                                </button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(r.idRujukan)}
                                title="Hapus data rujukan"
                                className="rounded-md p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/40"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            )
                          )}
                        </div>
                      </td>
                    )}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Create / Update Hasil Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-emerald-900/15 bg-white p-5 shadow-xl dark:border-white/15 dark:bg-[#0D1A15]">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3 dark:border-white/10">
              <div className="flex items-center gap-2">
                <Send className="h-4 w-4 text-[#064E3B] dark:text-emerald-300" />
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  {modalMode === 'UPDATE_HASIL'
                    ? 'Update Hasil & Jam Selesai Rujukan Keluar'
                    : 'Catat Pengiriman Rujukan Lab Keluar'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-white/10"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSave} className="mt-4 space-y-3 text-xs">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-slate-600 dark:text-slate-300">Tanggal *</label>
                  <input
                    type="date"
                    required
                    value={form.tanggal}
                    onChange={(e) => setForm({ ...form, tanggal: e.target.value })}
                    className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 font-mono dark:border-white/10 dark:bg-[#09130F] dark:text-slate-100"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-slate-600 dark:text-slate-300">No. RM *</label>
                  <input
                    required
                    placeholder="00-xx-xx-xx"
                    value={form.noRm}
                    onChange={(e) => setForm({ ...form, noRm: e.target.value })}
                    className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 font-mono dark:border-white/10 dark:bg-[#09130F] dark:text-slate-100"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-slate-600 dark:text-slate-300">Tanggal Lahir</label>
                  <input
                    type="date"
                    value={form.tglLahir}
                    onChange={(e) => setForm({ ...form, tglLahir: e.target.value })}
                    className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 font-mono dark:border-white/10 dark:bg-[#09130F] dark:text-slate-100"
                  />
                  {liveAge && (
                    <p className="mt-0.5 text-[10px] text-[#0F766E] dark:text-teal-300">
                      Usia otomatis: {liveAge.usiaThn} th · {liveAge.kategoriUsia}
                    </p>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-slate-600 dark:text-slate-300">Nama Pasien *</label>
                  <input
                    required
                    value={form.namaPasien}
                    onChange={(e) => setForm({ ...form, namaPasien: e.target.value })}
                    className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 dark:border-white/10 dark:bg-[#09130F] dark:text-slate-100"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-slate-600 dark:text-slate-300">Tempat Rujukan *</label>
                  <input
                    list="lab-rujukan-list"
                    required
                    value={form.tempatRujukan}
                    onChange={(e) => setForm({ ...form, tempatRujukan: e.target.value })}
                    placeholder="Pilih atau ketik lab mitra"
                    className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 dark:border-white/10 dark:bg-[#09130F] dark:text-slate-100"
                  />
                  <datalist id="lab-rujukan-list">
                    {tempatList.map((t) => <option key={t} value={t} />)}
                  </datalist>
                </div>
              </div>

              <div>
                <label className="mb-1 block text-[11px] font-semibold text-slate-600 dark:text-slate-300">Nama Pemeriksaan *</label>
                <input
                  required
                  placeholder="Contoh: ANA, Anti Ds DNA / Biopsi PA"
                  value={form.namaPemeriksaan}
                  onChange={(e) => setForm({ ...form, namaPemeriksaan: e.target.value })}
                  className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 dark:border-white/10 dark:bg-[#09130F] dark:text-slate-100"
                />
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-slate-600 dark:text-slate-300">Jam Pengambilan (24j)</label>
                  <input
                    placeholder="HH:mm:ss"
                    value={form.jamPengambilan}
                    onChange={(e) => setForm({ ...form, jamPengambilan: e.target.value })}
                    className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 font-mono dark:border-white/10 dark:bg-[#09130F] dark:text-slate-100"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-slate-600 dark:text-slate-300">Jam Selesai (24j)</label>
                  <input
                    placeholder="Kosongkan jika belum selesai"
                    value={form.jamSelesai}
                    onChange={(e) => setForm({ ...form, jamSelesai: e.target.value })}
                    className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 font-mono dark:border-white/10 dark:bg-[#09130F] dark:text-slate-100"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-slate-600 dark:text-slate-300">Status & Durasi</label>
                  <select
                    value={form.statusHasil}
                    onChange={(e) => setForm({ ...form, statusHasil: e.target.value as 'Menunggu Hasil' | 'Selesai' })}
                    className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 dark:border-white/10 dark:bg-[#09130F] dark:text-slate-100"
                  >
                    <option value="Menunggu Hasil">Menunggu Hasil</option>
                    <option value="Selesai">Selesai</option>
                  </select>
                  <p className="mt-0.5 font-mono text-[10px] text-[#0F766E] dark:text-teal-300">
                    {liveDurasi ? `Durasi: ${liveDurasi.text}` : 'Durasi: Menunggu Hasil'}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-slate-600 dark:text-slate-300">Dokter Pengirim</label>
                  <input
                    list="lab-ruj-dokter-list"
                    value={form.dokterPengirim}
                    onChange={(e) => setForm({ ...form, dokterPengirim: e.target.value })}
                    placeholder="Pilih atau ketik dr. ..."
                    className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 dark:border-white/10 dark:bg-[#09130F] dark:text-slate-100"
                  />
                  <datalist id="lab-ruj-dokter-list">
                    {dokterOptions.map((d) => (
                      <option key={`${d.kode}-${d.nama}`} value={d.nama}>
                        {d.smf}
                      </option>
                    ))}
                  </datalist>
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-slate-600 dark:text-slate-300">Asal Ruangan</label>
                  <input
                    value={form.asalRuangan}
                    onChange={(e) => setForm({ ...form, asalRuangan: e.target.value })}
                    className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 dark:border-white/10 dark:bg-[#09130F] dark:text-slate-100"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-slate-600 dark:text-slate-300">Validator</label>
                  <input
                    value={form.validator}
                    onChange={(e) => setForm({ ...form, validator: e.target.value })}
                    className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 dark:border-white/10 dark:bg-[#09130F] dark:text-slate-100"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-[11px] font-semibold text-slate-600 dark:text-slate-300">Hasil Pemeriksaan / Catatan</label>
                <textarea
                  rows={2}
                  value={form.hasil}
                  onChange={(e) => setForm({ ...form, hasil: e.target.value })}
                  placeholder="Isi ringkasan hasil atau biarkan kosong bila menunggu hasil"
                  className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 dark:border-white/10 dark:bg-[#09130F] dark:text-slate-100"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-white/10 dark:text-slate-200"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-lg bg-[#064E3B] px-4 py-2 text-xs font-bold text-white hover:bg-[#15803D] disabled:opacity-60"
                >
                  {saving ? 'Menyimpan...' : modalMode === 'UPDATE_HASIL' ? 'Simpan Hasil' : 'Simpan Rujukan'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
