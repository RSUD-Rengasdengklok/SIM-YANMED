import { FormEvent, useMemo, useState } from 'react';
import { FileDown, FileText, Pencil, Plus, Presentation, Trash2 } from 'lucide-react';
import type {
  RajalAnalyticsResult,
  RajalPoli,
  RajalRefCategory,
  RajalRefItem,
  RajalReportSignatories,
  RajalSkpKendalaLog,
  UserProfile,
} from '../shared/types';
import { getWibToday, RAJAL_PPTX_SLIDES_OUTLINE } from '../shared/rajal';
import { exportRajalPdfA4, exportRajalPptx11Slides } from '../lib/rajalExports';
import { formatDmy } from '../shared/dateUtils';
import { apiFetch } from '../lib/api';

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
  const [signatories, setSignatories] = useState<RajalReportSignatories>({
    jabatanPembuat: 'Kepala Instalasi Rawat Jalan',
    namaPembuat: user.namaLengkap || '',
    nipPembuat: '',
    jabatanMengetahui: 'Direktur RSUD Rengasdengklok',
    namaMengetahui: 'dr. Irwan Hermawan',
    nipMengetahui: '198203072010011015',
    rtlPdsa:
      'Optimalisasi jadwal buka poliklinik tepat waktu, pemantauan antrean WTRJ ≤60 menit, dan verifikasi 4 kriteria identifikasi pasien INM secara konsisten.',
  });
  const [exporting, setExporting] = useState<'pdf' | 'pptx' | null>(null);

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
          <label className={LABEL_CLS}>Narasi Rencana Tindak Lanjut (RTL) / Siklus PDSA</label>
          <textarea
            rows={2}
            className={INPUT_CLS}
            value={signatories.rtlPdsa}
            onChange={(e) => setSignatories((s) => ({ ...s, rtlPdsa: e.target.value }))}
          />
        </div>
      </div>

      {/* Live A4 Summary Preview */}
      <div className="rounded-2xl bg-white dark:bg-[#111D18] border border-[#DCE5DF] dark:border-[#243B31] p-5">
        <div className="text-center border-b-2 border-[#15803D] pb-3 mb-4">
          <div className="text-[11px] font-bold text-[#15803D] dark:text-emerald-400 tracking-wide">
            PEMERINTAH KABUPATEN KARAWANG · DINAS KESEHATAN
          </div>
          <div className="text-lg font-extrabold text-[#0F1E17] dark:text-white mt-0.5">
            RSUD RENGASDENGKLOK
          </div>
          <div className="text-[11px] text-[#55695E] dark:text-[#9BB2A5]">
            Pratinjau Ringkasan Laporan Kinerja &amp; Mutu Rawat Jalan · {periodLabel}
          </div>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
          <div className="p-3 rounded-xl bg-[#F3F6F4] dark:bg-[#0D1813]">
            <div className="text-[11px] text-[#55695E] dark:text-[#9BB2A5]">Total Kunjungan</div>
            <div className="text-xl font-extrabold font-mono tabular-nums text-[#0F1E17] dark:text-white">
              {analytics.kpi.totalKunjungan}
            </div>
          </div>
          <div className="p-3 rounded-xl bg-[#F3F6F4] dark:bg-[#0D1813]">
            <div className="text-[11px] text-[#55695E] dark:text-[#9BB2A5]">WTRJ ≤60 mnt</div>
            <div className="text-xl font-extrabold font-mono tabular-nums text-[#15803D] dark:text-emerald-400">
              {fmtPct(analytics.kpi.wtrjPercent)}
            </div>
          </div>
          <div className="p-3 rounded-xl bg-[#F3F6F4] dark:bg-[#0D1813]">
            <div className="text-[11px] text-[#55695E] dark:text-[#9BB2A5]">Jam Buka Tepat</div>
            <div className="text-xl font-extrabold font-mono tabular-nums text-[#15803D] dark:text-emerald-400">
              {fmtPct(analytics.kpi.jamBukaPercent)}
            </div>
          </div>
          <div className="p-3 rounded-xl bg-[#F3F6F4] dark:bg-[#0D1813]">
            <div className="text-[11px] text-[#55695E] dark:text-[#9BB2A5]">Identifikasi INM</div>
            <div className="text-xl font-extrabold font-mono tabular-nums text-[#15803D] dark:text-emerald-400">
              {fmtPct(analytics.kpi.idPercent)}
            </div>
          </div>
        </div>
      </div>

      {/* 11-Slide PPTX Preview Grid */}
      <div className="rounded-2xl bg-white dark:bg-[#111D18] border border-[#DCE5DF] dark:border-[#243B31] p-4 space-y-3">
        <div>
          <h3 className="text-sm font-bold text-[#0F1E17] dark:text-white">
            Pratinjau Struktur 11 Slide Presentasi Eksekutif (PPTX)
          </h3>
          <p className="text-[11px] text-[#55695E] dark:text-[#9BB2A5]">
            Seluruh angka, grafik, tabel 9 poli, 10 besar ICD-10, SKP 1–6, dan pengesahan diisi otomatis dari filter aktif
          </p>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
          {RAJAL_PPTX_SLIDES_OUTLINE.map((s) => (
            <div
              key={s.slide}
              className="rounded-xl border border-[#DCE5DF] dark:border-[#243B31] bg-[#F8FBF9] dark:bg-[#0D1813] p-3 flex flex-col justify-between gap-2"
            >
              <div>
                <div className="text-[10px] font-mono font-bold text-[#15803D] dark:text-emerald-400">
                  SLIDE {String(s.slide).padStart(2, '0')} / 11
                </div>
                <div className="text-xs font-bold text-[#0F1E17] dark:text-white mt-0.5 leading-snug">
                  {s.title}
                </div>
              </div>
              <p className="text-[11px] text-[#55695E] dark:text-[#9BB2A5] leading-snug">{s.focus}</p>
            </div>
          ))}
        </div>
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
  onEditPoli,
  onDeleteRef,
  onRefresh,
  onToast,
}: {
  polis: RajalPoli[];
  references: RajalRefItem[];
  onEditPoli: (poli: RajalPoli) => void;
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
      {/* 10 Poli Master Table */}
      <div className="rounded-2xl bg-white dark:bg-[#111D18] border border-[#DCE5DF] dark:border-[#243B31] overflow-hidden">
        <div className="px-4 py-3 border-b border-[#E6EEE9] dark:border-[#1E3129]">
          <h3 className="text-sm font-bold text-[#0F1E17] dark:text-white">
            Master 10 Unit Layanan Rawat Jalan (1 Admision + 9 Poliklinik)
          </h3>
          <p className="text-[11px] text-[#55695E] dark:text-[#9BB2A5]">
            Jadwal standar menjadi acuan ketepatan jam buka poli dan layar informasi TV
          </p>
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
                  <td className="px-3 py-2.5 text-right">
                    <button
                      type="button"
                      onClick={() => onEditPoli(p)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[#DCE5DF] dark:border-[#243B31] text-xs font-semibold hover:bg-[#EBF2EE] dark:hover:bg-[#1E3129] cursor-pointer"
                    >
                      <Pencil className="w-3 h-3" /> Edit
                    </button>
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
