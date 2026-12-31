import { FormEvent, useEffect, useMemo, useState } from 'react';
import { AlertCircle, CheckCircle2, Search, X } from 'lucide-react';
import type {
  RajalJamBuka,
  RajalJamBukaStatus,
  RajalJenisPasien,
  RajalPoli,
  RajalRefItem,
  RajalSesiPelayanan,
  RajalSkpKendalaLog,
  RajalSkpLogCategory,
  RajalVisit,
  RajalVisitStatus,
  RajalYesNo,
} from '../shared/types';
import {
  calcAgeYears,
  computeIdentifikasiPatuh,
  computeJamBukaMeta,
  computeStatusWtrj,
  computeWtrjMinutes,
  detectRajalSesiFromTime,
  getWibNowHhmm,
  getWibToday,
  RAJAL_IKP_CATEGORIES,
  RAJAL_SKP_ITEMS,
} from '../shared/rajal';
import { formatDmy } from '../shared/dateUtils';
import { apiFetch } from '../lib/api';

const INPUT_CLS =
  'w-full px-3 py-2 rounded-xl bg-[#F3F6F4] dark:bg-[#0B1410] border border-[#DCE5DF] dark:border-[#243B31] text-sm text-[#0F1E17] dark:text-white focus:outline-none focus:border-[#15803D]';
const LABEL_CLS = 'block text-xs font-semibold text-[#0F1E17] dark:text-white mb-1';

function ModalShell({
  title,
  subtitle,
  maxWidth = 'max-w-2xl',
  onClose,
  children,
}: {
  title: string;
  subtitle?: string;
  maxWidth?: string;
  onClose: () => void;
  children: React.ReactNode;
}) {
  return (
    <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
      <div
        className={`bg-white dark:bg-[#111D18] border border-[#DCE5DF] dark:border-[#243B31] rounded-3xl w-full ${maxWidth} shadow-2xl my-auto`}
      >
        <div className="flex items-start justify-between gap-3 px-6 py-4 border-b border-[#E6EEE9] dark:border-[#1E3129]">
          <div>
            <h3 className="text-base font-bold text-[#0F1E17] dark:text-white">{title}</h3>
            {subtitle && (
              <p className="text-xs text-[#55695E] dark:text-[#9BB2A5] mt-0.5">{subtitle}</p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup modal"
            className="text-[#55695E] hover:text-[#0F1E17] dark:hover:text-white cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
        <div className="p-6 max-h-[82vh] overflow-y-auto">{children}</div>
      </div>
    </div>
  );
}

/* ============================================================================
 * Visit CRUD Modal (with No. RM Auto-Lookup & Live WTRJ Preview)
 * ============================================================================ */

export function RajalVisitModal({
  open,
  editItem,
  polis,
  references,
  defaultPoli,
  onClose,
  onSaved,
  onToast,
}: {
  open: boolean;
  editItem: RajalVisit | null;
  polis: RajalPoli[];
  references: RajalRefItem[];
  defaultPoli?: string;
  onClose: () => void;
  onSaved: () => void;
  onToast: (msg: string, type?: 'success' | 'error' | 'info') => void;
}) {
  const clinPolis = useMemo(() => polis.filter((p) => p.isKlinis && p.statusAktif), [polis]);
  const dpjpOpts = useMemo(() => references.filter((r) => r.kategori === 'DPJP' && r.statusAktif), [references]);
  const jaminanOpts = useMemo(() => references.filter((r) => r.kategori === 'JAMINAN' && r.statusAktif), [references]);
  const caraDaftarOpts = useMemo(() => references.filter((r) => r.kategori === 'CARA_DAFTAR' && r.statusAktif), [references]);
  const disposisiOpts = useMemo(() => references.filter((r) => r.kategori === 'DISPOSISI' && r.statusAktif), [references]);
  const penyebabOpts = useMemo(() => references.filter((r) => r.kategori === 'PENYEBAB_LAMA' && r.statusAktif), [references]);
  const icdOpts = useMemo(() => references.filter((r) => r.kategori === 'ICD10' && r.statusAktif), [references]);

  const [tanggal, setTanggal] = useState(getWibToday());
  const [sesiPelayanan, setSesiPelayanan] = useState<RajalSesiPelayanan>('Pagi');
  const [kodePoli, setKodePoli] = useState(defaultPoli || clinPolis[0]?.kodePoli || 'POLI-PD');
  const [noRm, setNoRm] = useState('');
  const [namaPasien, setNamaPasien] = useState('');
  const [nik, setNik] = useState('');
  const [jk, setJk] = useState<'L' | 'P'>('L');
  const [tglLahir, setTglLahir] = useState('1988-05-12');
  const [jenisPasien, setJenisPasien] = useState<RajalJenisPasien>('Lama');
  const [caraDaftar, setCaraDaftar] = useState('Loket / APM Mandiri');
  const [jaminan, setJaminan] = useState('BPJS Kesehatan');
  const [dpjp, setDpjp] = useState('');
  const [jamDaftar, setJamDaftar] = useState('07:45');
  const [jamSkrining, setJamSkrining] = useState('08:05');
  const [jamDokter, setJamDokter] = useState('08:25');
  const [jamSelesai, setJamSelesai] = useState('08:40');
  const [eksklusiWtrj, setEksklusiWtrj] = useState(false);
  const [penyebabTungguLama, setPenyebabTungguLama] = useState('');
  const [icd10, setIcd10] = useState('');
  const [diagnosa, setDiagnosa] = useState('');
  const [penunjangLab, setPenunjangLab] = useState(false);
  const [penunjangRad, setPenunjangRad] = useState(false);
  const [penunjangFarmasi, setPenunjangFarmasi] = useState(true);
  const [rmeLengkap24j, setRmeLengkap24j] = useState(true);
  const [asesmenRisikoJatuh, setAsesmenRisikoJatuh] = useState(true);
  const [skriningRisikoJatuh, setSkriningRisikoJatuh] = useState<'Rendah' | 'Sedang' | 'Tinggi'>('Rendah');
  const [jenisInsiden, setJenisInsiden] = useState<string>('Tidak Cedera');
  const [disposisi, setDisposisi] = useState('Pulang (Selesai Pelayanan)');
  const [statusKunjungan, setStatusKunjungan] = useState<RajalVisitStatus>('Selesai');
  const [catatan, setCatatan] = useState('');
  const [lookingUp, setLookingUp] = useState(false);
  const [lookupHint, setLookupHint] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setLookupHint('');
    if (editItem) {
      setTanggal(editItem.tanggal);
      setSesiPelayanan(editItem.sesiPelayanan || 'Pagi');
      setKodePoli(editItem.kodePoli);
      setNoRm(editItem.noRm);
      setNamaPasien(editItem.namaPasien);
      setNik(editItem.nik || '');
      setJk(editItem.jk);
      setTglLahir(editItem.tglLahir || '1988-05-12');
      setJenisPasien(editItem.jenisPasien);
      setCaraDaftar(editItem.caraDaftar);
      setJaminan(editItem.jaminan);
      setDpjp(editItem.dpjp);
      setJamDaftar(editItem.jamDaftar);
      setJamSkrining(editItem.jamSkrining);
      setJamDokter(editItem.jamDokter);
      setJamSelesai(editItem.jamSelesai);
      setEksklusiWtrj(editItem.eksklusiWtrj);
      setPenyebabTungguLama(editItem.penyebabTungguLama);
      setIcd10(editItem.icd10);
      setDiagnosa(editItem.diagnosa);
      setPenunjangLab(editItem.penunjangLab);
      setPenunjangRad(editItem.penunjangRad);
      setPenunjangFarmasi(editItem.penunjangFarmasi);
      setRmeLengkap24j(editItem.rmeLengkap24j);
      setAsesmenRisikoJatuh(editItem.asesmenRisikoJatuh);
      setSkriningRisikoJatuh(editItem.skriningRisikoJatuh);
      setJenisInsiden(editItem.jenisInsiden || 'Tidak Cedera');
      setDisposisi(editItem.disposisi);
      setStatusKunjungan(editItem.statusKunjungan);
      setCatatan(editItem.catatan);
    } else {
      const targetPoli = defaultPoli && defaultPoli !== 'ALL' ? defaultPoli : clinPolis[0]?.kodePoli || 'POLI-PD';
      const poliObj = clinPolis.find((p) => p.kodePoli === targetPoli);
      setTanggal(getWibToday());
      const nowHr = Number(getWibNowHhmm().slice(0, 2));
      setSesiPelayanan(nowHr >= 12 ? 'Siang' : 'Pagi');
      setKodePoli(targetPoli);
      setNoRm('');
      setNamaPasien('');
      setNik('');
      setJk('L');
      setTglLahir('1988-05-12');
      setJenisPasien('Baru');
      setCaraDaftar(caraDaftarOpts[0]?.label || 'Loket / APM Mandiri');
      setJaminan(jaminanOpts[0]?.label || 'BPJS Kesehatan');
      setDpjp(poliObj?.dpjpUtama || dpjpOpts[0]?.label || '');
      setJamDaftar('07:45');
      setJamSkrining('08:05');
      setJamDokter(getWibNowHhmm());
      setJamSelesai('');
      setEksklusiWtrj(false);
      setPenyebabTungguLama('');
      setIcd10('');
      setDiagnosa('');
      setPenunjangLab(false);
      setPenunjangRad(false);
      setPenunjangFarmasi(true);
      setRmeLengkap24j(true);
      setAsesmenRisikoJatuh(true);
      setSkriningRisikoJatuh('Rendah');
      setJenisInsiden('Tidak Cedera');
      setDisposisi(disposisiOpts[0]?.label || 'Pulang (Selesai Pelayanan)');
      setStatusKunjungan('Selesai');
      setCatatan('');
    }
  }, [open, editItem, defaultPoli, clinPolis, caraDaftarOpts, jaminanOpts, dpjpOpts, disposisiOpts]);

  if (!open) return null;

  const wtrjMin = computeWtrjMinutes(jamDaftar, jamDokter);
  const wtrjStatus = computeStatusWtrj(wtrjMin, eksklusiWtrj);
  const umur = calcAgeYears(tglLahir);

  const handleLookupRm = async () => {
    const clean = noRm.trim();
    if (!clean) return;
    setLookingUp(true);
    setLookupHint('');
    try {
      const res = await apiFetch<{
        found: boolean;
        patient?: {
          noRm: string;
          namaPasien: string;
          nik?: string;
          jk: 'L' | 'P';
          tglLahir: string;
          umur: number;
          jaminan: string;
          totalKunjungan: number;
          lastTanggal: string;
          lastPoli: string;
        };
      }>(`/api/rajal/patients/lookup/${encodeURIComponent(clean)}`);
      if (res.found && res.patient) {
        setNamaPasien(res.patient.namaPasien);
        if (res.patient.nik) setNik(res.patient.nik);
        setJk(res.patient.jk);
        if (res.patient.tglLahir) setTglLahir(res.patient.tglLahir);
        if (res.patient.jaminan) setJaminan(res.patient.jaminan);
        setJenisPasien('Lama');
        setLookupHint(`Pasien lama ditemukan (${res.patient.totalKunjungan} kunjungan sebelumnya, terakhir ${res.patient.lastTanggal}).`);
      } else {
        setJenisPasien('Baru');
        setLookupHint('No. RM belum ada di riwayat — ditandai sebagai Pasien Baru.');
      }
    } catch {
      setLookupHint('Pencarian otomatis tidak tersedia saat ini.');
    } finally {
      setLookingUp(false);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!eksklusiWtrj && wtrjMin !== null && wtrjMin > 60 && !penyebabTungguLama.trim()) {
      onToast('WTRJ melebihi 60 menit — mohon pilih Penyebab Tunggu Lama terlebih dahulu.', 'error');
      return;
    }
    setSaving(true);
    try {
      const payload = {
        tanggal,
        sesiPelayanan,
        kodePoli,
        noRm: noRm.trim(),
        namaPasien: namaPasien.trim(),
        nik: nik.replace(/\D+/g, '').slice(0, 16),
        jk,
        tglLahir,
        umur,
        jenisPasien,
        caraDaftar,
        jaminan,
        dpjp,
        jamDaftar,
        jamSkrining,
        jamDokter,
        jamSelesai,
        eksklusiWtrj,
        penyebabTungguLama,
        icd10,
        diagnosa,
        penunjangLab,
        penunjangRad,
        penunjangFarmasi,
        rmeLengkap24j,
        asesmenRisikoJatuh,
        skriningRisikoJatuh,
        jenisInsiden,
        disposisi,
        statusKunjungan,
        catatan,
      };
      if (editItem) {
        await apiFetch(`/api/rajal/visits/${encodeURIComponent(editItem.id)}`, {
          method: 'PUT',
          body: JSON.stringify(payload),
        });
        onToast('Data kunjungan berhasil diperbarui & disinkronkan ke PMKP.', 'success');
      } else {
        await apiFetch('/api/rajal/visits', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        onToast('Kunjungan Rawat Jalan berhasil disimpan & disinkronkan ke PMKP.', 'success');
      }
      onSaved();
      onClose();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Gagal menyimpan kunjungan.', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <ModalShell
      title={editItem ? `Edit Kunjungan · ${editItem.id}` : 'Input Kunjungan Rawat Jalan'}
      subtitle="Ketik No. RM untuk isi otomatis identitas pasien lama dan hitung WTRJ otomatis"
      maxWidth="max-w-3xl"
      onClose={onClose}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
          <div className="sm:col-span-3">
            <label className={LABEL_CLS}>
              Tanggal <span className="font-mono font-normal">({formatDmy(tanggal)})</span>
            </label>
            <input type="date" required value={tanggal} onChange={(e) => setTanggal(e.target.value)} className={INPUT_CLS} />
          </div>
          <div className="sm:col-span-3">
            <label className={LABEL_CLS}>Sesi Pelayanan</label>
            <select
              value={sesiPelayanan}
              onChange={(e) => setSesiPelayanan(e.target.value as RajalSesiPelayanan)}
              className={INPUT_CLS}
            >
              <option value="Pagi">Pagi (07:00–11:30)</option>
              <option value="Siang">Siang (11:30–14:30)</option>
            </select>
          </div>
          <div className="sm:col-span-6">
            <label className={LABEL_CLS}>Poliklinik Tujuan</label>
            <select
              value={kodePoli}
              onChange={(e) => {
                const next = e.target.value;
                setKodePoli(next);
                const found = clinPolis.find((p) => p.kodePoli === next);
                if (found?.dpjpUtama && !editItem) setDpjp(found.dpjpUtama);
              }}
              className={INPUT_CLS}
            >
              {clinPolis.map((p) => (
                <option key={p.kodePoli} value={p.kodePoli}>
                  {p.namaPoli}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* No RM lookup */}
        <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
          <div className="sm:col-span-4">
            <label className={LABEL_CLS}>No. RM</label>
            <div className="flex gap-1.5">
              <input
                required
                value={noRm}
                onChange={(e) => setNoRm(e.target.value)}
                onBlur={handleLookupRm}
                placeholder="RM-001234"
                className={`${INPUT_CLS} font-mono`}
              />
              <button
                type="button"
                onClick={handleLookupRm}
                disabled={lookingUp}
                title="Cari riwayat No. RM"
                className="px-3 rounded-xl border border-[#DCE5DF] dark:border-[#243B31] text-[#15803D] dark:text-[#34D399] hover:bg-[#E8F5EC] dark:hover:bg-[#163125] cursor-pointer shrink-0"
              >
                <Search className="w-4 h-4" />
              </button>
            </div>
          </div>
          <div className="sm:col-span-5">
            <label className={LABEL_CLS}>Nama Pasien</label>
            <input required value={namaPasien} onChange={(e) => setNamaPasien(e.target.value)} placeholder="Nama lengkap pasien" className={INPUT_CLS} />
          </div>
          <div className="sm:col-span-3">
            <label className={LABEL_CLS}>JK / Status</label>
            <div className="grid grid-cols-2 gap-1.5">
              <select value={jk} onChange={(e) => setJk(e.target.value as 'L' | 'P')} className={INPUT_CLS}>
                <option value="L">L</option>
                <option value="P">P</option>
              </select>
              <select value={jenisPasien} onChange={(e) => setJenisPasien(e.target.value as RajalJenisPasien)} className={INPUT_CLS}>
                <option value="Baru">Baru</option>
                <option value="Lama">Lama</option>
              </select>
            </div>
          </div>
        </div>
        {lookupHint && (
          <p className="text-[11px] font-medium text-[#15803D] dark:text-[#34D399] -mt-2">{lookupHint}</p>
        )}
        <div>
          <label className={LABEL_CLS}>NIK Pasien (Opsional · 16 Digit, Tidak Tampil di TV Publik)</label>
          <input
            value={nik}
            onChange={(e) => setNik(e.target.value.replace(/\D+/g, '').slice(0, 16))}
            placeholder="3215xxxxxxxxxxxx (opsional)"
            maxLength={16}
            className={`${INPUT_CLS} font-mono`}
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
          <div>
            <label className={LABEL_CLS}>Tgl Lahir ({umur} th)</label>
            <input type="date" value={tglLahir} onChange={(e) => setTglLahir(e.target.value)} className={INPUT_CLS} />
          </div>
          <div>
            <label className={LABEL_CLS}>Jaminan</label>
            <select value={jaminan} onChange={(e) => setJaminan(e.target.value)} className={INPUT_CLS}>
              {jaminanOpts.map((o) => <option key={o.id} value={o.label}>{o.label}</option>)}
            </select>
          </div>
          <div>
            <label className={LABEL_CLS}>Cara Daftar</label>
            <select value={caraDaftar} onChange={(e) => setCaraDaftar(e.target.value)} className={INPUT_CLS}>
              {caraDaftarOpts.map((o) => <option key={o.id} value={o.label}>{o.label}</option>)}
            </select>
          </div>
          <div>
            <label className={LABEL_CLS}>DPJP</label>
            <select value={dpjp} onChange={(e) => setDpjp(e.target.value)} className={INPUT_CLS}>
              <option value="">-- Pilih DPJP --</option>
              {dpjpOpts.map((o) => <option key={o.id} value={o.label}>{o.label}</option>)}
            </select>
          </div>
        </div>

        {/* Timestamps + Live WTRJ */}
        <div className="rounded-2xl border border-[#DCE5DF] dark:border-[#243B31] bg-[#F6FAF7] dark:bg-[#0D1713] p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-bold text-[#0F1E17] dark:text-white">Waktu Pelayanan &amp; Hitung WTRJ (INM-05)</span>
            <span
              className={`text-xs font-mono font-bold tabular-nums ${
                wtrjStatus === 'Patuh (<=60m)'
                  ? 'text-[#15803D] dark:text-[#34D399]'
                  : wtrjStatus === 'Tidak Patuh (>60m)'
                    ? 'text-rose-600 dark:text-rose-400'
                    : 'text-[#55695E] dark:text-[#9BB2A5]'
              }`}
            >
              {wtrjMin !== null ? `${wtrjMin} menit · ` : ''}{wtrjStatus}
            </span>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div>
              <label className={LABEL_CLS}>Jam Daftar (24J)</label>
              <input
                type="time"
                required
                value={jamDaftar}
                onChange={(e) => {
                  const v = e.target.value;
                  setJamDaftar(v);
                  if (!editItem && v) setSesiPelayanan(detectRajalSesiFromTime(v));
                }}
                className={`${INPUT_CLS} font-mono tabular-nums`}
              />
            </div>
            <div>
              <label className={LABEL_CLS}>Jam Skrining (24J)</label>
              <input type="time" value={jamSkrining} onChange={(e) => setJamSkrining(e.target.value)} className={`${INPUT_CLS} font-mono tabular-nums`} />
            </div>
            <div>
              <label className={LABEL_CLS}>Jam Dokter (24J)</label>
              <input type="time" value={jamDokter} onChange={(e) => setJamDokter(e.target.value)} className={`${INPUT_CLS} font-mono tabular-nums`} />
            </div>
            <div>
              <label className={LABEL_CLS}>Jam Selesai (24J)</label>
              <input type="time" value={jamSelesai} onChange={(e) => setJamSelesai(e.target.value)} className={`${INPUT_CLS} font-mono tabular-nums`} />
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-center">
            <label className="flex items-center gap-2 text-xs text-[#0F1E17] dark:text-white cursor-pointer">
              <input type="checkbox" checked={eksklusiWtrj} onChange={(e) => setEksklusiWtrj(e.target.checked)} className="w-4 h-4 accent-[#15803D]" />
              <span>Eksklusi WTRJ (daring terlambat &gt;60m / tindakan khusus)</span>
            </label>
            <select
              value={penyebabTungguLama}
              onChange={(e) => setPenyebabTungguLama(e.target.value)}
              required={!eksklusiWtrj && wtrjMin !== null && wtrjMin > 60}
              className={`${INPUT_CLS} ${!eksklusiWtrj && wtrjMin !== null && wtrjMin > 60 && !penyebabTungguLama ? 'border-rose-500 dark:border-rose-500' : ''}`}
            >
              <option value="">
                {!eksklusiWtrj && wtrjMin !== null && wtrjMin > 60
                  ? 'Wajib pilih Penyebab Tunggu Lama (>60 mnt)*'
                  : 'Penyebab tunggu lama (bila >60 mnt)'}
              </option>
              {penyebabOpts.map((o) => <option key={o.id} value={o.label}>{o.label}</option>)}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className={LABEL_CLS}>Kode ICD-10</label>
            <select
              value={icd10}
              onChange={(e) => {
                const code = e.target.value;
                setIcd10(code);
                const found = icdOpts.find((o) => o.kode === code);
                if (found) setDiagnosa(found.label);
              }}
              className={INPUT_CLS}
            >
              <option value="">-- Pilih ICD-10 --</option>
              {icdOpts.map((o) => <option key={o.id} value={o.kode}>{o.kode} — {o.label}</option>)}
            </select>
          </div>
          <div className="sm:col-span-2">
            <label className={LABEL_CLS}>Diagnosa</label>
            <input value={diagnosa} onChange={(e) => setDiagnosa(e.target.value)} placeholder="Diagnosa kerja / utama" className={INPUT_CLS} />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div>
            <label className={LABEL_CLS}>Disposisi Akhir</label>
            <select value={disposisi} onChange={(e) => setDisposisi(e.target.value)} className={INPUT_CLS}>
              {disposisiOpts.map((o) => <option key={o.id} value={o.label}>{o.label}</option>)}
            </select>
          </div>
          <div>
            <label className={LABEL_CLS}>Status Kunjungan</label>
            <select value={statusKunjungan} onChange={(e) => setStatusKunjungan(e.target.value as RajalVisitStatus)} className={INPUT_CLS}>
              {(['Menunggu', 'Skrining', 'Diperiksa', 'Penunjang', 'Selesai', 'Batal'] as RajalVisitStatus[]).map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
          </div>
          <div>
            <label className={LABEL_CLS}>Skrining Risiko Jatuh</label>
            <select value={skriningRisikoJatuh} onChange={(e) => setSkriningRisikoJatuh(e.target.value as 'Rendah' | 'Sedang' | 'Tinggi')} className={INPUT_CLS}>
              <option value="Rendah">Rendah</option>
              <option value="Sedang">Sedang</option>
              <option value="Tinggi">Tinggi</option>
            </select>
          </div>
          <div>
            <label className={LABEL_CLS}>Status Insiden (IKP)</label>
            <select value={jenisInsiden} onChange={(e) => setJenisInsiden(e.target.value)} className={INPUT_CLS}>
              {RAJAL_IKP_CATEGORIES.map((kat) => (
                <option key={kat} value={kat}>{kat}</option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex flex-wrap gap-x-5 gap-y-2 text-xs text-[#0F1E17] dark:text-white pt-1">
          <label className="inline-flex items-center gap-1.5 cursor-pointer">
            <input type="checkbox" checked={penunjangLab} onChange={(e) => setPenunjangLab(e.target.checked)} className="w-4 h-4 accent-[#15803D]" /> Lab
          </label>
          <label className="inline-flex items-center gap-1.5 cursor-pointer">
            <input type="checkbox" checked={penunjangRad} onChange={(e) => setPenunjangRad(e.target.checked)} className="w-4 h-4 accent-[#15803D]" /> Radiologi
          </label>
          <label className="inline-flex items-center gap-1.5 cursor-pointer">
            <input type="checkbox" checked={penunjangFarmasi} onChange={(e) => setPenunjangFarmasi(e.target.checked)} className="w-4 h-4 accent-[#15803D]" /> Farmasi
          </label>
          <label className="inline-flex items-center gap-1.5 cursor-pointer">
            <input type="checkbox" checked={rmeLengkap24j} onChange={(e) => setRmeLengkap24j(e.target.checked)} className="w-4 h-4 accent-[#15803D]" /> RME Lengkap ≤24J
          </label>
          <label className="inline-flex items-center gap-1.5 cursor-pointer">
            <input type="checkbox" checked={asesmenRisikoJatuh} onChange={(e) => setAsesmenRisikoJatuh(e.target.checked)} className="w-4 h-4 accent-[#15803D]" /> Asesmen Risiko Jatuh
          </label>
        </div>

        <div>
          <label className={LABEL_CLS}>Catatan Tambahan (opsional)</label>
          <input value={catatan} onChange={(e) => setCatatan(e.target.value)} placeholder="Catatan alur pelayanan..." className={INPUT_CLS} />
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <button type="button" onClick={onClose} className="px-4 py-2 rounded-xl border border-[#DCE5DF] dark:border-[#243B31] text-xs font-semibold cursor-pointer">
            Batal
          </button>
          <button type="submit" disabled={saving} className="px-5 py-2 rounded-xl bg-[#064E3B] hover:bg-[#053D2E] dark:bg-[#15803D] text-white text-xs font-bold disabled:opacity-60 cursor-pointer">
            {saving ? 'Menyimpan...' : editItem ? 'Simpan Perubahan' : 'Simpan Kunjungan'}
          </button>
        </div>
      </form>
    </ModalShell>
  );
}

/* ============================================================================
 * Jam Buka Poli Modal
 * ============================================================================ */

export function RajalJamBukaModal({
  open,
  polis,
  defaultPoli,
  editItem,
  onClose,
  onSaved,
  onToast,
}: {
  open: boolean;
  polis: RajalPoli[];
  defaultPoli?: string;
  editItem?: RajalJamBuka | null;
  onClose: () => void;
  onSaved: () => void;
  onToast: (msg: string, type?: 'success' | 'error' | 'info') => void;
}) {
  const clinPolis = useMemo(() => polis.filter((p) => p.isKlinis && p.statusAktif), [polis]);
  const [tanggal, setTanggal] = useState(getWibToday());
  const [kodePoli, setKodePoli] = useState(defaultPoli || clinPolis[0]?.kodePoli || 'POLI-PD');
  const [dpjp, setDpjp] = useState('');
  const [jamStandar, setJamStandar] = useState('07:30');
  const [jamAktual, setJamAktual] = useState('07:30');
  const [tidakPraktik, setTidakPraktik] = useState(false);
  const [alasan, setAlasan] = useState('');
  const [tindakLanjut, setTindakLanjut] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    if (editItem) {
      setTanggal(editItem.tanggal);
      setKodePoli(editItem.kodePoli);
      setDpjp(editItem.dpjp);
      setJamStandar(editItem.jamStandar);
      setJamAktual(editItem.jamAktual);
      setTidakPraktik(editItem.status === 'Tidak Praktik');
      setAlasan(editItem.alasan);
      setTindakLanjut(editItem.tindakLanjut);
    } else {
      const target = defaultPoli && defaultPoli !== 'ALL' ? defaultPoli : clinPolis[0]?.kodePoli || 'POLI-PD';
      const p = clinPolis.find((x) => x.kodePoli === target);
      setTanggal(getWibToday());
      setKodePoli(target);
      setDpjp(p?.dpjpUtama || '');
      setJamStandar(p?.jamBukaStd || '07:30');
      setJamAktual(p?.jamBukaStd || '07:30');
      setTidakPraktik(false);
      setAlasan('');
      setTindakLanjut('');
    }
  }, [open, editItem, defaultPoli, clinPolis]);

  if (!open) return null;

  const meta = computeJamBukaMeta(jamStandar, jamAktual, tidakPraktik ? ('Tidak Praktik' as RajalJamBukaStatus) : undefined);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await apiFetch('/api/rajal/jam-buka', {
        method: 'POST',
        body: JSON.stringify({
          id: editItem?.id,
          tanggal,
          kodePoli,
          dpjp,
          jamStandar,
          jamAktual,
          status: tidakPraktik ? 'Tidak Praktik' : undefined,
          alasan,
          tindakLanjut,
        }),
      });
      onToast('Jam buka poliklinik berhasil dicatat & disinkronkan ke PMKP.', 'success');
      onSaved();
      onClose();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Gagal menyimpan jam buka.', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <ModalShell
      title="Catat Jam Buka Poliklinik (IMU-RJ-02)"
      subtitle="Selisih menit dan status ketepatan dihitung otomatis terhadap jadwal standar"
      maxWidth="max-w-lg"
      onClose={onClose}
    >
      <form onSubmit={handleSubmit} className="space-y-3.5">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className={LABEL_CLS}>Tanggal</label>
            <input type="date" required value={tanggal} onChange={(e) => setTanggal(e.target.value)} className={INPUT_CLS} />
          </div>
          <div>
            <label className={LABEL_CLS}>Poliklinik</label>
            <select
              value={kodePoli}
              onChange={(e) => {
                const next = e.target.value;
                setKodePoli(next);
                const p = clinPolis.find((x) => x.kodePoli === next);
                if (p) {
                  setJamStandar(p.jamBukaStd);
                  setDpjp(p.dpjpUtama);
                }
              }}
              className={INPUT_CLS}
            >
              {clinPolis.map((p) => (
                <option key={p.kodePoli} value={p.kodePoli}>{p.namaPoli}</option>
              ))}
            </select>
          </div>
        </div>
        <div>
          <label className={LABEL_CLS}>DPJP Praktik</label>
          <input value={dpjp} onChange={(e) => setDpjp(e.target.value)} placeholder="Nama dokter spesialis" className={INPUT_CLS} />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className={LABEL_CLS}>Jam Standar</label>
            <input type="time" required value={jamStandar} onChange={(e) => setJamStandar(e.target.value)} className={`${INPUT_CLS} font-mono`} />
          </div>
          <div>
            <label className={LABEL_CLS}>Jam Aktual Buka</label>
            <input type="time" disabled={tidakPraktik} required={!tidakPraktik} value={jamAktual} onChange={(e) => setJamAktual(e.target.value)} className={`${INPUT_CLS} font-mono disabled:opacity-50`} />
          </div>
        </div>
        <label className="flex items-center gap-2 text-xs text-[#0F1E17] dark:text-white cursor-pointer">
          <input type="checkbox" checked={tidakPraktik} onChange={(e) => setTidakPraktik(e.target.checked)} className="w-4 h-4 accent-[#15803D]" />
          <span>Tidak Praktik (Cuti / Eksklusi)</span>
        </label>
        <div className="rounded-xl bg-[#F6FAF7] dark:bg-[#0D1713] border border-[#DCE5DF] dark:border-[#243B31] px-3.5 py-2.5 text-xs flex items-center justify-between">
          <span className="text-[#55695E] dark:text-[#9BB2A5]">Status Otomatis</span>
          <span className={`font-bold font-mono ${meta.status === 'Terlambat' ? 'text-rose-600 dark:text-rose-400' : 'text-[#15803D] dark:text-[#34D399]'}`}>
            {meta.status} ({meta.selisihMenit > 0 ? `+${meta.selisihMenit}` : meta.selisihMenit} mnt)
          </span>
        </div>
        <div>
          <label className={LABEL_CLS}>Alasan (bila terlambat / tidak praktik)</label>
          <input value={alasan} onChange={(e) => setAlasan(e.target.value)} placeholder="Contoh: Operasi cito di IBS / rapat komite" className={INPUT_CLS} />
        </div>
        <div>
          <label className={LABEL_CLS}>Tindak Lanjut</label>
          <input value={tindakLanjut} onChange={(e) => setTindakLanjut(e.target.value)} placeholder="Contoh: Konfirmasi ke loket & informasikan ke pasien" className={INPUT_CLS} />
        </div>
        <div className="flex justify-end gap-2 pt-2">
          <button type="button" onClick={onClose} className="px-4 py-2 rounded-xl border border-[#DCE5DF] dark:border-[#243B31] text-xs font-semibold cursor-pointer">
            Batal
          </button>
          <button type="submit" disabled={saving} className="px-5 py-2 rounded-xl bg-[#064E3B] hover:bg-[#053D2E] dark:bg-[#15803D] text-white text-xs font-bold disabled:opacity-60 cursor-pointer">
            {saving ? 'Menyimpan...' : 'Simpan Jam Buka'}
          </button>
        </div>
      </form>
    </ModalShell>
  );
}

/* ============================================================================
 * Survey Identifikasi Pasien (INM-03) Modal
 * ============================================================================ */

export function RajalIdentifikasiModal({
  open,
  polis,
  references,
  defaultPoli,
  onClose,
  onSaved,
  onToast,
}: {
  open: boolean;
  polis: RajalPoli[];
  references: RajalRefItem[];
  defaultPoli?: string;
  onClose: () => void;
  onSaved: () => void;
  onToast: (msg: string, type?: 'success' | 'error' | 'info') => void;
}) {
  const momenOpts = useMemo(() => references.filter((r) => r.kategori === 'MOMEN_ID' && r.statusAktif), [references]);
  const profesiOpts = useMemo(() => references.filter((r) => r.kategori === 'PROFESI' && r.statusAktif), [references]);

  const [tanggal, setTanggal] = useState(getWibToday());
  const [kodePoli, setKodePoli] = useState(defaultPoli || polis[0]?.kodePoli || 'POLI-PD');
  const [profesi, setProfesi] = useState(profesiOpts[0]?.label || 'Perawat');
  const [namaPetugas, setNamaPetugas] = useState('');
  const [momen, setMomen] = useState(momenOpts[0]?.label || 'Sebelum Pemeriksaan Pasien');
  const [noRm, setNoRm] = useState('');
  const [tanyaNama, setTanyaNama] = useState<RajalYesNo>('Ya');
  const [tanyaTglLahir, setTanyaTglLahir] = useState<RajalYesNo>('Ya');
  const [verbal, setVerbal] = useState<RajalYesNo>('Ya');
  const [visual, setVisual] = useState<RajalYesNo>('Ya');
  const [catatan, setCatatan] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setTanggal(getWibToday());
    setKodePoli(defaultPoli && defaultPoli !== 'ALL' ? defaultPoli : polis[0]?.kodePoli || 'POLI-PD');
    setProfesi(profesiOpts[0]?.label || 'Perawat');
    setMomen(momenOpts[0]?.label || 'Sebelum Pemeriksaan Pasien');
    setNamaPetugas('');
    setNoRm('');
    setTanyaNama('Ya');
    setTanyaTglLahir('Ya');
    setVerbal('Ya');
    setVisual('Ya');
    setCatatan('');
  }, [open, defaultPoli, polis, profesiOpts, momenOpts]);

  if (!open) return null;

  const patuh = computeIdentifikasiPatuh(tanyaNama, tanyaTglLahir, verbal, visual);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await apiFetch('/api/rajal/identifikasi', {
        method: 'POST',
        body: JSON.stringify({
          tanggal,
          kodePoli,
          profesi,
          namaPetugas: namaPetugas.trim(),
          momen,
          noRm: noRm.trim(),
          tanyaNama,
          tanyaTglLahir,
          verbal,
          visual,
          catatan,
        }),
      });
      onToast(`Observasi identifikasi disimpan (${patuh ? 'PATUH' : 'TIDAK PATUH'}) & disinkronkan ke PMKP.`, 'success');
      onSaved();
      onClose();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Gagal menyimpan observasi.', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <ModalShell
      title="Input Observasi Identifikasi Pasien (INM-03)"
      subtitle="Dinilai PATUH jika seluruh 4 kriteria (Nama, Tanggal Lahir, Verbal, Visual) dijawab Ya"
      maxWidth="max-w-xl"
      onClose={onClose}
    >
      <form onSubmit={handleSubmit} className="space-y-3.5">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className={LABEL_CLS}>Tanggal Observasi</label>
            <input type="date" required value={tanggal} onChange={(e) => setTanggal(e.target.value)} className={INPUT_CLS} />
          </div>
          <div>
            <label className={LABEL_CLS}>Unit / Poliklinik</label>
            <select value={kodePoli} onChange={(e) => setKodePoli(e.target.value)} className={INPUT_CLS}>
              {polis.map((p) => <option key={p.kodePoli} value={p.kodePoli}>{p.namaPoli}</option>)}
            </select>
          </div>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className={LABEL_CLS}>Profesi Petugas</label>
            <select value={profesi} onChange={(e) => setProfesi(e.target.value)} className={INPUT_CLS}>
              {profesiOpts.map((o) => <option key={o.id} value={o.label}>{o.label}</option>)}
            </select>
          </div>
          <div>
            <label className={LABEL_CLS}>No. RM Pasien (opsional)</label>
            <input value={noRm} onChange={(e) => setNoRm(e.target.value)} placeholder="RM-..." className={`${INPUT_CLS} font-mono`} />
          </div>
        </div>
        <div>
          <label className={LABEL_CLS}>Momen Identifikasi (6 Momen Resmi)</label>
          <select value={momen} onChange={(e) => setMomen(e.target.value)} className={INPUT_CLS}>
            {momenOpts.map((o) => <option key={o.id} value={o.label}>{o.label}</option>)}
          </select>
        </div>
        <div>
          <label className={LABEL_CLS}>Inisial / Nama Petugas Diobservasi (opsional)</label>
          <input value={namaPetugas} onChange={(e) => setNamaPetugas(e.target.value)} placeholder="Inisial petugas" className={INPUT_CLS} />
        </div>

        <div className="grid grid-cols-2 gap-3 pt-1">
          {(
            [
              ['Tanya Nama Lengkap', tanyaNama, setTanyaNama],
              ['Tanya Tanggal Lahir', tanyaTglLahir, setTanyaTglLahir],
              ['Konfirmasi Verbal', verbal, setVerbal],
              ['Cek Visual (Gelang/RM)', visual, setVisual],
            ] as const
          ).map(([label, val, setter]) => (
            <div key={label} className="rounded-xl border border-[#DCE5DF] dark:border-[#243B31] p-3 flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-[#0F1E17] dark:text-white">{label}</span>
              <select
                value={val}
                onChange={(e) => setter(e.target.value as RajalYesNo)}
                className="px-2 py-1 rounded-lg bg-[#F3F6F4] dark:bg-[#0B1410] border border-[#DCE5DF] dark:border-[#243B31] text-xs font-bold"
              >
                <option value="Ya">Ya</option>
                <option value="Tidak">Tidak</option>
              </select>
            </div>
          ))}
        </div>

        <div
          className={`rounded-xl px-4 py-2.5 flex items-center gap-2 text-xs font-bold border ${
            patuh
              ? 'bg-[#E8F5EC] dark:bg-[#163125] border-[#B6DEC3] dark:border-[#244A39] text-[#15803D] dark:text-[#34D399]'
              : 'bg-rose-50 dark:bg-rose-950/40 border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300'
          }`}
        >
          {patuh ? <CheckCircle2 className="w-4 h-4" /> : <AlertCircle className="w-4 h-4" />}
          <span>Hasil Evaluasi Otomatis: {patuh ? 'PATUH' : 'TIDAK PATUH'}</span>
        </div>

        <div>
          <label className={LABEL_CLS}>Catatan Observer</label>
          <input value={catatan} onChange={(e) => setCatatan(e.target.value)} placeholder="Catatan singkat umpan balik..." className={INPUT_CLS} />
        </div>
        <div className="flex justify-end gap-2 pt-2">
          <button type="button" onClick={onClose} className="px-4 py-2 rounded-xl border border-[#DCE5DF] dark:border-[#243B31] text-xs font-semibold cursor-pointer">
            Batal
          </button>
          <button type="submit" disabled={saving} className="px-5 py-2 rounded-xl bg-[#064E3B] hover:bg-[#053D2E] dark:bg-[#15803D] text-white text-xs font-bold disabled:opacity-60 cursor-pointer">
            {saving ? 'Menyimpan...' : 'Simpan Observasi'}
          </button>
        </div>
      </form>
    </ModalShell>
  );
}

/* ============================================================================
 * Log SKP / IKM / SDM / Kendala RTL Modal
 * ============================================================================ */

export function RajalLogModal({
  open,
  editItem,
  polis,
  onClose,
  onSaved,
  onToast,
}: {
  open: boolean;
  editItem: RajalSkpKendalaLog | null;
  polis: RajalPoli[];
  onClose: () => void;
  onSaved: () => void;
  onToast: (msg: string, type?: 'success' | 'error' | 'info') => void;
}) {
  const [tanggal, setTanggal] = useState(getWibToday());
  const [kategori, setKategori] = useState<RajalSkpLogCategory>('KENDALA');
  const [kodePoli, setKodePoli] = useState('ALL');
  const [subKategori, setSubKategori] = useState('Kendala');
  const [judul, setJudul] = useState('');
  const [nilaiNumerik, setNilaiNumerik] = useState('');
  const [denominator, setDenominator] = useState('');
  const [status, setStatus] = useState<RajalSkpKendalaLog['status']>('Open');
  const [uraian, setUraian] = useState('');
  const [rtlPdsa, setRtlPdsa] = useState('');
  const [pic, setPic] = useState('');
  const [targetSelesai, setTargetSelesai] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    if (editItem) {
      setTanggal(editItem.tanggal);
      setKategori(editItem.kategori);
      setKodePoli(editItem.kodePoli);
      setSubKategori(editItem.subKategori);
      setJudul(editItem.judul);
      setNilaiNumerik(editItem.nilaiNumerik === null ? '' : String(editItem.nilaiNumerik));
      setDenominator(editItem.denominator === null ? '' : String(editItem.denominator));
      setStatus(editItem.status);
      setUraian(editItem.uraian);
      setRtlPdsa(editItem.rtlPdsa);
      setPic(editItem.pic);
      setTargetSelesai(editItem.targetSelesai);
    } else {
      setTanggal(getWibToday());
      setKategori('KENDALA');
      setKodePoli('ALL');
      setSubKategori('Kendala');
      setJudul('');
      setNilaiNumerik('');
      setDenominator('');
      setStatus('Open');
      setUraian('');
      setRtlPdsa('');
      setPic('');
      setTargetSelesai('');
    }
  }, [open, editItem]);

  if (!open) return null;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        tanggal,
        kategori,
        kodePoli,
        subKategori,
        judul: judul.trim(),
        nilaiNumerik: nilaiNumerik === '' ? null : Number(nilaiNumerik),
        denominator: denominator === '' ? null : Number(denominator),
        status,
        uraian,
        rtlPdsa,
        pic,
        targetSelesai,
      };
      if (editItem) {
        await apiFetch(`/api/rajal/logs/${encodeURIComponent(editItem.id)}`, {
          method: 'PUT',
          body: JSON.stringify(payload),
        });
      } else {
        await apiFetch('/api/rajal/logs', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
      }
      onToast('Log berhasil disimpan.', 'success');
      onSaved();
      onClose();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Gagal menyimpan log.', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <ModalShell
      title={editItem ? 'Edit Log SKP / IKM / Kendala' : 'Tambah Log SKP / IKM / SDM / Kendala RTL'}
      maxWidth="max-w-xl"
      onClose={onClose}
    >
      <form onSubmit={handleSubmit} className="space-y-3.5">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className={LABEL_CLS}>
              Tanggal <span className="font-mono font-normal">({formatDmy(tanggal)})</span>
            </label>
            <input type="date" required value={tanggal} onChange={(e) => setTanggal(e.target.value)} className={INPUT_CLS} />
          </div>
          <div>
            <label className={LABEL_CLS}>Kategori</label>
            <select
              value={kategori}
              onChange={(e) => {
                const k = e.target.value as RajalSkpLogCategory;
                setKategori(k);
                setSubKategori(k === 'SKP' ? 'SKP-1' : k);
              }}
              className={INPUT_CLS}
            >
              <option value="SKP">SKP (1–6)</option>
              <option value="IKM">IKM (Kepuasan)</option>
              <option value="SDM">SDM / Kehadiran</option>
              <option value="KENDALA">Kendala &amp; RTL</option>
            </select>
          </div>
          <div>
            <label className={LABEL_CLS}>Unit / Poli</label>
            <select value={kodePoli} onChange={(e) => setKodePoli(e.target.value)} className={INPUT_CLS}>
              <option value="ALL">Seluruh Rawat Jalan</option>
              {polis.map((p) => <option key={p.kodePoli} value={p.kodePoli}>{p.namaPoli}</option>)}
            </select>
          </div>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className={LABEL_CLS}>Sub-Kategori</label>
            {kategori === 'SKP' ? (
              <select value={subKategori} onChange={(e) => setSubKategori(e.target.value)} className={INPUT_CLS}>
                {RAJAL_SKP_ITEMS.map((s) => (
                  <option key={s.code} value={s.code}>{s.code} — {s.label}</option>
                ))}
              </select>
            ) : (
              <input value={subKategori} onChange={(e) => setSubKategori(e.target.value)} className={INPUT_CLS} />
            )}
          </div>
          <div>
            <label className={LABEL_CLS}>Status</label>
            <select value={status} onChange={(e) => setStatus(e.target.value as RajalSkpKendalaLog['status'])} className={INPUT_CLS}>
              {(['Open', 'Proses', 'Selesai', 'Tercapai', 'Perlu Perbaikan'] as const).map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
          </div>
        </div>
        <div>
          <label className={LABEL_CLS}>Judul / Ringkasan</label>
          <input required value={judul} onChange={(e) => setJudul(e.target.value)} placeholder="Contoh: Audit kebersihan tangan bulan ini" className={INPUT_CLS} />
        </div>
        {(kategori === 'SKP' || kategori === 'IKM' || kategori === 'SDM') && (
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={LABEL_CLS}>
                {kategori === 'IKM' ? 'Indeks Kepuasan / IKM (0–100 · Target ≥ 76,61)' : 'Numerator / Nilai'}
              </label>
              <input type="number" step="0.01" value={nilaiNumerik} onChange={(e) => setNilaiNumerik(e.target.value)} className={`${INPUT_CLS} font-mono tabular-nums`} />
            </div>
            {kategori !== 'IKM' && (
              <div>
                <label className={LABEL_CLS}>Denominator / Total</label>
                <input type="number" step="1" value={denominator} onChange={(e) => setDenominator(e.target.value)} className={`${INPUT_CLS} font-mono tabular-nums`} />
              </div>
            )}
          </div>
        )}
        <div>
          <label className={LABEL_CLS}>Uraian</label>
          <textarea rows={2} value={uraian} onChange={(e) => setUraian(e.target.value)} className={INPUT_CLS} />
        </div>
        <div>
          <label className={LABEL_CLS}>Rencana Tindak Lanjut (RTL) / PDSA</label>
          <textarea rows={2} value={rtlPdsa} onChange={(e) => setRtlPdsa(e.target.value)} className={INPUT_CLS} />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className={LABEL_CLS}>PIC</label>
            <input value={pic} onChange={(e) => setPic(e.target.value)} placeholder="Penanggung jawab" className={INPUT_CLS} />
          </div>
          <div>
            <label className={LABEL_CLS}>Target Selesai</label>
            <input type="date" value={targetSelesai} onChange={(e) => setTargetSelesai(e.target.value)} className={INPUT_CLS} />
          </div>
        </div>
        <div className="flex justify-end gap-2 pt-2">
          <button type="button" onClick={onClose} className="px-4 py-2 rounded-xl border border-[#DCE5DF] dark:border-[#243B31] text-xs font-semibold cursor-pointer">
            Batal
          </button>
          <button type="submit" disabled={saving} className="px-5 py-2 rounded-xl bg-[#064E3B] hover:bg-[#053D2E] dark:bg-[#15803D] text-white text-xs font-bold disabled:opacity-60 cursor-pointer">
            {saving ? 'Menyimpan...' : 'Simpan Log'}
          </button>
        </div>
      </form>
    </ModalShell>
  );
}

export function RajalIdentifikasiBatchModal({
  open,
  polis,
  references,
  defaultPoli,
  onClose,
  onSaved,
  onToast,
}: {
  open: boolean;
  polis: RajalPoli[];
  references: RajalRefItem[];
  defaultPoli?: string;
  onClose: () => void;
  onSaved: () => void;
  onToast: (msg: string, type?: 'success' | 'error' | 'info') => void;
}) {
  const profesiOpts = useMemo(() => references.filter((r) => r.kategori === 'PROFESI' && r.statusAktif), [references]);
  const momenOpts = useMemo(() => references.filter((r) => r.kategori === 'MOMEN_ID' && r.statusAktif), [references]);

  const [tanggal, setTanggal] = useState(getWibToday());
  const [kodePoli, setKodePoli] = useState(defaultPoli || polis[0]?.kodePoli || 'POLI-PD');
  const [profesi, setProfesi] = useState('Perawat');
  const [namaPetugas, setNamaPetugas] = useState('');
  const [noRm, setNoRm] = useState('');
  const [catatan, setCatatan] = useState('');
  const [rows, setRows] = useState<
    Array<{
      momen: string;
      selected: boolean;
      tanyaNama: RajalYesNo;
      tanyaTglLahir: RajalYesNo;
      verbal: RajalYesNo;
      visual: RajalYesNo;
    }>
  >([]);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setTanggal(getWibToday());
    setKodePoli(defaultPoli && defaultPoli !== 'ALL' ? defaultPoli : polis[0]?.kodePoli || 'POLI-PD');
    setProfesi(profesiOpts[0]?.label || 'Perawat');
    setNamaPetugas('');
    setNoRm('');
    setCatatan('');
    setRows(
      momenOpts.map((m, idx) => ({
        momen: m.label,
        selected: idx === 0 || idx === 1,
        tanyaNama: 'Ya',
        tanyaTglLahir: 'Ya',
        verbal: 'Ya',
        visual: 'Ya',
      }))
    );
  }, [open, defaultPoli, polis, profesiOpts, momenOpts]);

  if (!open) return null;

  const selectedRows = rows.filter((r) => r.selected);

  const toggleRow = (idx: number) => {
    setRows((prev) => prev.map((r, i) => (i === idx ? { ...r, selected: !r.selected } : r)));
  };

  const toggleCrit = (idx: number, key: 'tanyaNama' | 'tanyaTglLahir' | 'verbal' | 'visual') => {
    setRows((prev) =>
      prev.map((r, i) => (i === idx ? { ...r, [key]: r[key] === 'Ya' ? 'Tidak' : 'Ya' } : r))
    );
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (selectedRows.length === 0) {
      onToast('Centang minimal satu momen identifikasi.', 'error');
      return;
    }
    setSaving(true);
    try {
      await apiFetch('/api/rajal/identifikasi/batch', {
        method: 'POST',
        body: JSON.stringify({
          tanggal,
          kodePoli,
          profesi,
          namaPetugas: namaPetugas.trim(),
          noRm: noRm.trim(),
          catatan: catatan.trim(),
          items: selectedRows.map((r) => ({
            momen: r.momen,
            tanyaNama: r.tanyaNama,
            tanyaTglLahir: r.tanyaTglLahir,
            verbal: r.verbal,
            visual: r.visual,
          })),
        }),
      });
      onToast(`${selectedRows.length} observasi batch INM berhasil disimpan & disinkronkan ke PMKP.`, 'success');
      onSaved();
      onClose();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Gagal menyimpan observasi batch.', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <ModalShell
      title="Input Observasi Batch Multi-Momen (INM-03)"
      subtitle="Catat beberapa momen identifikasi pada satu kunjungan pasien sekaligus"
      maxWidth="max-w-3xl"
      onClose={onClose}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
          <div>
            <label className={LABEL_CLS}>Tanggal</label>
            <input type="date" required value={tanggal} onChange={(e) => setTanggal(e.target.value)} className={INPUT_CLS} />
          </div>
          <div className="sm:col-span-2">
            <label className={LABEL_CLS}>Unit / Poliklinik</label>
            <select value={kodePoli} onChange={(e) => setKodePoli(e.target.value)} className={INPUT_CLS}>
              {polis.map((p) => (
                <option key={p.kodePoli} value={p.kodePoli}>
                  {p.namaPoli}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className={LABEL_CLS}>No. RM (Opsional)</label>
            <input value={noRm} onChange={(e) => setNoRm(e.target.value)} placeholder="RM-xxxx" className={`${INPUT_CLS} font-mono`} />
          </div>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className={LABEL_CLS}>Profesi Petugas</label>
            <select value={profesi} onChange={(e) => setProfesi(e.target.value)} className={INPUT_CLS}>
              {profesiOpts.map((p) => (
                <option key={p.id} value={p.label}>
                  {p.label}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className={LABEL_CLS}>Nama Petugas yang Diamati</label>
            <input
              value={namaPetugas}
              onChange={(e) => setNamaPetugas(e.target.value)}
              placeholder="Nama petugas / inisial"
              className={INPUT_CLS}
            />
          </div>
        </div>

        <div className="overflow-x-auto border border-[#DCE5DF] dark:border-[#243B31] rounded-2xl">
          <table className="w-full text-xs">
            <thead>
              <tr className="bg-[#F3F6F4] dark:bg-[#0D1813] text-[#55695E] dark:text-[#9BB2A5]">
                <th className="px-3 py-2 text-left font-semibold">Pilih Momen</th>
                <th className="px-2 py-2 text-center font-semibold">Nama</th>
                <th className="px-2 py-2 text-center font-semibold">Tgl Lahir</th>
                <th className="px-2 py-2 text-center font-semibold">Verbal</th>
                <th className="px-2 py-2 text-center font-semibold">Visual</th>
                <th className="px-3 py-2 text-center font-semibold">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EBF2EE] dark:divide-[#1D2F27]">
              {rows.map((r, idx) => {
                const patuh = computeIdentifikasiPatuh(r.tanyaNama, r.tanyaTglLahir, r.verbal, r.visual);
                return (
                  <tr
                    key={r.momen}
                    className={r.selected ? 'bg-[#ECFDF5]/60 dark:bg-[#0E2B20]/40' : 'opacity-65'}
                  >
                    <td className="px-3 py-2">
                      <label className="flex items-start gap-2 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={r.selected}
                          onChange={() => toggleRow(idx)}
                          className="mt-0.5 w-4 h-4 accent-[#15803D]"
                        />
                        <span className="font-semibold text-[#0F1E17] dark:text-white leading-snug">{r.momen}</span>
                      </label>
                    </td>
                    {(['tanyaNama', 'tanyaTglLahir', 'verbal', 'visual'] as const).map((k) => (
                      <td key={k} className="px-2 py-2 text-center">
                        <button
                          type="button"
                          disabled={!r.selected}
                          onClick={() => toggleCrit(idx, k)}
                          className={`px-2 py-1 rounded-lg text-[11px] font-bold cursor-pointer disabled:cursor-not-allowed ${
                            r[k] === 'Ya'
                              ? 'bg-[#DCFCE7] text-[#15803D] dark:bg-[#143326] dark:text-emerald-300'
                              : 'bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300'
                          }`}
                        >
                          {r[k]}
                        </button>
                      </td>
                    ))}
                    <td
                      className={`px-3 py-2 text-center font-bold whitespace-nowrap ${
                        !r.selected
                          ? 'text-[#94A3B8]'
                          : patuh
                            ? 'text-[#15803D] dark:text-emerald-400'
                            : 'text-rose-600 dark:text-rose-400'
                      }`}
                    >
                      {!r.selected ? '—' : patuh ? 'PATUH' : 'TIDAK'}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <div>
          <label className={LABEL_CLS}>Catatan Tambahan (Opsional)</label>
          <input value={catatan} onChange={(e) => setCatatan(e.target.value)} placeholder="Catatan observasi lapangan..." className={INPUT_CLS} />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#E6EEE9] dark:border-[#1E3129]">
          <span className="text-xs text-[#55695E] dark:text-[#9BB2A5] font-mono tabular-nums">
            Terpilih: <strong className="text-[#0F1E17] dark:text-white">{selectedRows.length}</strong> momen
          </span>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl border border-[#DCE5DF] dark:border-[#243B31] text-xs font-semibold cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={saving || selectedRows.length === 0}
              className="px-5 py-2 rounded-xl bg-[#15803D] hover:bg-[#166534] text-white text-xs font-bold disabled:opacity-60 cursor-pointer"
            >
              {saving ? 'Menyimpan...' : `Simpan ${selectedRows.length} Observasi`}
            </button>
          </div>
        </div>
      </form>
    </ModalShell>
  );
}

/* ============================================================================
 * Master Poliklinik Create / Edit Modal & Confirm Delete Modal
 * ============================================================================ */

export function RajalPoliEditModal({
  poli,
  createMode = false,
  onClose,
  onSaved,
  onToast,
}: {
  poli: RajalPoli | null;
  createMode?: boolean;
  onClose: () => void;
  onSaved: () => void;
  onToast: (msg: string, type?: 'success' | 'error' | 'info') => void;
}) {
  const [kodePoli, setKodePoli] = useState('');
  const [namaPoli, setNamaPoli] = useState('');
  const [lokasi, setLokasi] = useState('Lantai 1');
  const [isKlinis, setIsKlinis] = useState(true);
  const [jamBukaStd, setJamBukaStd] = useState('07:30');
  const [jamTutupStd, setJamTutupStd] = useState('14:30');
  const [hariPraktik, setHariPraktik] = useState('Senin - Jumat');
  const [dpjpUtama, setDpjpUtama] = useState('');
  const [kuotaHarian, setKuotaHarian] = useState(40);
  const [statusAktif, setStatusAktif] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (createMode) {
      setKodePoli('');
      setNamaPoli('');
      setLokasi('Lantai 1');
      setIsKlinis(true);
      setJamBukaStd('07:30');
      setJamTutupStd('14:30');
      setHariPraktik('Senin - Jumat');
      setDpjpUtama('');
      setKuotaHarian(40);
      setStatusAktif(true);
      return;
    }
    if (!poli) return;
    setKodePoli(poli.kodePoli);
    setNamaPoli(poli.namaPoli);
    setLokasi(poli.lokasi);
    setIsKlinis(poli.isKlinis);
    setJamBukaStd(poli.jamBukaStd);
    setJamTutupStd(poli.jamTutupStd);
    setHariPraktik(poli.hariPraktik);
    setDpjpUtama(poli.dpjpUtama);
    setKuotaHarian(poli.kuotaHarian);
    setStatusAktif(poli.statusAktif);
  }, [poli, createMode]);

  if (!createMode && !poli) return null;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const cleanCode = kodePoli.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
    if (!cleanCode) {
      onToast('Kode poliklinik wajib diisi.', 'error');
      return;
    }
    setSaving(true);
    try {
      await apiFetch('/api/rajal/master/polis', {
        method: createMode ? 'POST' : 'PUT',
        body: JSON.stringify({
          kodePoli: createMode ? cleanCode : poli!.kodePoli,
          namaPoli: namaPoli.trim(),
          lokasi: lokasi.trim(),
          isKlinis,
          jamBukaStd,
          jamTutupStd,
          hariPraktik,
          dpjpUtama,
          kuotaHarian: Number(kuotaHarian) || 0,
          statusAktif,
        }),
      });
      onToast(
        createMode
          ? `Unit baru ${cleanCode} berhasil ditambahkan.`
          : `Master ${poli!.kodePoli} berhasil diperbarui.`,
        'success'
      );
      onSaved();
      onClose();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Gagal menyimpan poliklinik.', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <ModalShell
      title={createMode ? 'Tambah Unit / Poliklinik Baru' : `Edit Unit · ${poli!.kodePoli}`}
      maxWidth="max-w-lg"
      onClose={onClose}
    >
      <form onSubmit={handleSubmit} className="space-y-3.5">
        {createMode && (
          <div>
            <label className={LABEL_CLS}>Kode Poliklinik (Unik)</label>
            <input
              required
              value={kodePoli}
              onChange={(e) => setKodePoli(e.target.value.toUpperCase().replace(/[^A-Z0-9_-]/g, ''))}
              placeholder="Contoh: POLI-JANTUNG"
              className={`${INPUT_CLS} font-mono`}
            />
          </div>
        )}
        <div>
          <label className={LABEL_CLS}>Nama Unit / Poliklinik</label>
          <input required value={namaPoli} onChange={(e) => setNamaPoli(e.target.value)} className={INPUT_CLS} />
        </div>
        <div>
          <label className={LABEL_CLS}>Lokasi</label>
          <input value={lokasi} onChange={(e) => setLokasi(e.target.value)} className={INPUT_CLS} />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className={LABEL_CLS}>Jam Buka Standar</label>
            <input type="time" value={jamBukaStd} onChange={(e) => setJamBukaStd(e.target.value)} className={`${INPUT_CLS} font-mono`} />
          </div>
          <div>
            <label className={LABEL_CLS}>Jam Tutup Standar</label>
            <input type="time" value={jamTutupStd} onChange={(e) => setJamTutupStd(e.target.value)} className={`${INPUT_CLS} font-mono`} />
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className={LABEL_CLS}>Hari Praktik</label>
            <input value={hariPraktik} onChange={(e) => setHariPraktik(e.target.value)} className={INPUT_CLS} />
          </div>
          <div>
            <label className={LABEL_CLS}>Kuota Harian</label>
            <input type="number" min={1} value={kuotaHarian} onChange={(e) => setKuotaHarian(Number(e.target.value))} className={`${INPUT_CLS} font-mono`} />
          </div>
        </div>
        <div>
          <label className={LABEL_CLS}>DPJP Utama / Koordinator</label>
          <input value={dpjpUtama} onChange={(e) => setDpjpUtama(e.target.value)} className={INPUT_CLS} />
        </div>
        <div className="flex flex-wrap gap-5">
          <label className="flex items-center gap-2 text-xs text-[#0F1E17] dark:text-white cursor-pointer">
            <input type="checkbox" checked={isKlinis} onChange={(e) => setIsKlinis(e.target.checked)} className="w-4 h-4 accent-[#15803D]" />
            <span>Poliklinik Klinis</span>
          </label>
          <label className="flex items-center gap-2 text-xs text-[#0F1E17] dark:text-white cursor-pointer">
            <input type="checkbox" checked={statusAktif} onChange={(e) => setStatusAktif(e.target.checked)} className="w-4 h-4 accent-[#15803D]" />
            <span>Unit Aktif</span>
          </label>
        </div>
        <div className="flex justify-end gap-2 pt-2">
          <button type="button" onClick={onClose} className="px-4 py-2 rounded-xl border border-[#DCE5DF] dark:border-[#243B31] text-xs font-semibold cursor-pointer">
            Batal
          </button>
          <button type="submit" disabled={saving} className="px-5 py-2 rounded-xl bg-[#064E3B] dark:bg-[#15803D] text-white text-xs font-bold disabled:opacity-60 cursor-pointer">
            {saving ? 'Menyimpan...' : createMode ? 'Tambah Unit' : 'Simpan Perubahan'}
          </button>
        </div>
      </form>
    </ModalShell>
  );
}

export function RajalConfirmDeleteModal({
  title,
  message,
  onCancel,
  onConfirm,
}: {
  title: string;
  message: string;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  return (
    <ModalShell title={title} maxWidth="max-w-sm" onClose={onCancel}>
      <div className="space-y-4">
        <p className="text-xs text-[#55695E] dark:text-[#9BB2A5] leading-relaxed">{message}</p>
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onCancel} className="px-4 py-2 rounded-xl border border-[#DCE5DF] dark:border-[#243B31] text-xs font-semibold cursor-pointer">
            Batal
          </button>
          <button type="button" onClick={onConfirm} className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold cursor-pointer">
            Ya, Hapus
          </button>
        </div>
      </div>
    </ModalShell>
  );
}
