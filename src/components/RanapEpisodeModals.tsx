import { FormEvent, useEffect, useMemo, useState } from 'react';
import { X } from 'lucide-react';
import type {
  MasterDataBundle,
  RanapBed,
  RanapEpisode,
  RanapReferences,
  RanapRiskLevel,
  RanapZoneCode,
  ShiftCode,
} from '../shared/types';
import {
  calculateLosDays,
  diffMinutesWrap,
  getCurrentWibTime,
  getTodayWibIso,
  isVisiteTimeCompliant,
  RANAP_ZONE_MAP,
  RANAP_ZONES,
} from '../shared/ranap';
import { detectActiveShift } from '../shared/dateUtils';
import { apiFetch } from '../lib/api';

const INPUT_CLS =
  'w-full px-3 py-2 rounded-xl bg-[#F6F9F7] dark:bg-[#0D1713] border border-[#DCE5DF] dark:border-[#243B31] text-xs text-[#0F1E17] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#15803D]/25 focus:border-[#15803D]';
const LABEL_CLS = 'block text-[11px] font-semibold text-[#55695E] dark:text-[#9BB2A5] mb-1';

interface AdmissionProps {
  open: boolean;
  onClose: () => void;
  beds: RanapBed[];
  initialBed: RanapBed | null;
  editEpisode: RanapEpisode | null;
  assignedZone?: RanapZoneCode | null;
  master: MasterDataBundle;
  references: RanapReferences;
  onSaved: (ranap: unknown, message: string) => void;
  onToast: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

export function RanapAdmissionModal({
  open,
  onClose,
  beds,
  initialBed,
  editEpisode,
  assignedZone = null,
  master,
  references,
  onSaved,
  onToast,
}: AdmissionProps) {
  const readyBeds = useMemo(
    () =>
      beds.filter(
        (b) => b.statusBed === 'READY' && (!assignedZone || b.kodeZona === assignedZone)
      ),
    [beds, assignedZone]
  );
  const doctors = useMemo(
    () => master.dokterList.filter((d) => d.statusAktif),
    [master.dokterList]
  );

  const [bedId, setBedId] = useState('');
  const [noRm, setNoRm] = useState('');
  const [namaPasien, setNamaPasien] = useState('');
  const [nik, setNik] = useState('');
  const [jenisKelamin, setJenisKelamin] = useState<'Laki-laki' | 'Perempuan'>('Laki-laki');
  const [tanggalLahir, setTanggalLahir] = useState('1988-05-15');
  const [jenisJaminan, setJenisJaminan] = useState('BPJS Kesehatan');
  const [asalMasuk, setAsalMasuk] = useState('IGD');
  const [asalFaskes, setAsalFaskes] = useState('Datang Sendiri');
  const [jenisKunjungan, setJenisKunjungan] = useState<'Baru' | 'Lama'>('Baru');
  const [statusPasien, setStatusPasien] = useState<'Non Infeksius' | 'Infeksius'>('Non Infeksius');
  const [tglMasuk, setTglMasuk] = useState(getTodayWibIso());
  const [sifMasuk, setSifMasuk] = useState<ShiftCode>(detectActiveShift());
  const [jamBedReady, setJamBedReady] = useState('');
  const [jamMasuk, setJamMasuk] = useState(getCurrentWibTime());
  const [dpjp, setDpjp] = useState('');
  const [kodeIcd10, setKodeIcd10] = useState('');
  const [diagnosisMasuk, setDiagnosisMasuk] = useState('');
  const [kasusTb, setKasusTb] = useState<'Tidak' | 'Ya'>('Tidak');
  const [identifikasiPasien, setIdentifikasiPasien] = useState<'Ya' | 'Tidak'>('Ya');
  const [skorRisikoJatuh, setSkorRisikoJatuh] = useState<RanapRiskLevel>('Rendah');
  const [rencanaPulang, setRencanaPulang] = useState(false);
  const [catatanKlinis, setCatatanKlinis] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    if (editEpisode) {
      setBedId(editEpisode.bedId);
      setNoRm(editEpisode.noRm);
      setNamaPasien(editEpisode.namaPasien);
      setNik(editEpisode.nik);
      setJenisKelamin(editEpisode.jenisKelamin);
      setTanggalLahir(editEpisode.tanggalLahir);
      setJenisJaminan(editEpisode.jenisJaminan);
      setAsalMasuk(editEpisode.asalMasuk);
      setAsalFaskes(editEpisode.asalFaskes);
      setJenisKunjungan(editEpisode.jenisKunjungan);
      setStatusPasien(editEpisode.statusPasien);
      setTglMasuk(editEpisode.tglMasuk);
      setSifMasuk(editEpisode.sifMasuk);
      setJamBedReady(editEpisode.jamBedReady);
      setJamMasuk(editEpisode.jamMasuk);
      setDpjp(editEpisode.dpjp);
      setKodeIcd10(editEpisode.kodeIcd10);
      setDiagnosisMasuk(editEpisode.diagnosisMasuk);
      setKasusTb(editEpisode.kasusTb);
      setIdentifikasiPasien(editEpisode.identifikasiPasien);
      setSkorRisikoJatuh(editEpisode.skorRisikoJatuh);
      setRencanaPulang(editEpisode.rencanaPulang);
      setCatatanKlinis(editEpisode.catatanKlinis);
    } else {
      const allowedInitial =
        initialBed && (!assignedZone || initialBed.kodeZona === assignedZone)
          ? initialBed
          : null;
      const targetBed = allowedInitial || readyBeds[0] || null;
      setBedId(targetBed?.id || '');
      setNoRm('');
      setNamaPasien('');
      setNik('');
      setJenisKelamin(targetBed?.kodeZona === 'Z01' ? 'Perempuan' : targetBed?.kodeZona === 'Z02' ? 'Laki-laki' : 'Laki-laki');
      setTanggalLahir('1988-05-15');
      setJenisJaminan('BPJS Kesehatan');
      setAsalMasuk(targetBed?.kodeZona === 'Z01' ? 'PONEK / VK' : 'IGD');
      setAsalFaskes('Datang Sendiri');
      setJenisKunjungan('Baru');
      setStatusPasien(targetBed?.kelas === 'ISO' ? 'Infeksius' : 'Non Infeksius');
      setTglMasuk(getTodayWibIso());
      setSifMasuk(detectActiveShift());
      setJamBedReady('');
      setJamMasuk(getCurrentWibTime());
      setDpjp(doctors[0]?.nama || '');
      setKodeIcd10('');
      setDiagnosisMasuk('');
      setKasusTb('Tidak');
      setIdentifikasiPasien('Ya');
      setSkorRisikoJatuh('Rendah');
      setRencanaPulang(false);
      setCatatanKlinis('');
    }
  }, [open, editEpisode, initialBed, readyBeds, doctors, assignedZone]);

  if (!open) return null;

  const transferPreview = jamBedReady ? diffMinutesWrap(jamBedReady, jamMasuk) : null;

  const handleIcdSelect = (code: string) => {
    setKodeIcd10(code);
    const match = references.icd10List.find((x) => x.kode === code);
    if (match) setDiagnosisMasuk(match.nama);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!editEpisode && !bedId) {
      onToast('Pilih tempat tidur READY terlebih dahulu.', 'error');
      return;
    }
    setSaving(true);
    try {
      const selectedDoc = doctors.find((d) => d.nama === dpjp);
      const payload = {
        bedId,
        noRm,
        namaPasien,
        nik,
        jenisKelamin,
        tanggalLahir,
        jenisJaminan,
        asalMasuk,
        asalFaskes,
        jenisKunjungan,
        statusPasien,
        tglMasuk,
        sifMasuk,
        jamBedReady,
        jamMasuk,
        dpjp,
        spesialisasi: selectedDoc?.spesialisasi || '',
        kodeIcd10,
        diagnosisMasuk,
        kasusTb,
        identifikasiPasien,
        skorRisikoJatuh,
        rencanaPulang,
        catatanKlinis,
      };
      const res = editEpisode
        ? await apiFetch<{ ranap: unknown; message: string }>(`/api/ranap/episodes/${editEpisode.id}`, {
            method: 'PUT',
            body: JSON.stringify(payload),
          })
        : await apiFetch<{ ranap: unknown; message: string }>('/api/ranap/episodes', {
            method: 'POST',
            body: JSON.stringify(payload),
          });
      onSaved(res.ranap, res.message);
      onClose();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Gagal menyimpan admisi pasien.', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
      <form
        onSubmit={handleSubmit}
        className="bg-white dark:bg-[#111D18] border border-[#DCE5DF] dark:border-[#243B31] rounded-3xl w-full max-w-3xl max-h-[92vh] overflow-y-auto shadow-2xl"
      >
        <div className="sticky top-0 bg-white dark:bg-[#111D18] border-b border-[#E6EEE9] dark:border-[#1E3129] px-6 py-4 flex items-center justify-between">
          <div>
            <h3 className="text-base font-bold text-[#0F1E17] dark:text-white">
              {editEpisode ? `Edit Episode · ${editEpisode.id}` : 'Admisi Pasien Rawat Inap'}
            </h3>
            <p className="text-xs text-[#55695E] dark:text-[#9BB2A5]">
              {editEpisode
                ? `${editEpisode.namaZona} · Kamar ${editEpisode.noKamar} · ${editEpisode.noBed} (${editEpisode.kelasPerawatan})`
                : 'Pilih bed berstatus READY lalu lengkapi data klinis pasien.'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup"
            className="w-9 h-9 rounded-xl border border-[#DCE5DF] dark:border-[#243B31] flex items-center justify-center text-[#55695E] hover:text-[#0F1E17] dark:hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-4">
          {!editEpisode && (
            <div>
              <label className={LABEL_CLS}>Tempat Tidur Tujuan (Status READY)</label>
              <select
                required
                value={bedId}
                onChange={(e) => setBedId(e.target.value)}
                className={INPUT_CLS}
              >
                <option value="">-- Pilih Tempat Tidur --</option>
                {RANAP_ZONES.map((z) => {
                  const zReady = readyBeds.filter((b) => b.kodeZona === z.kode);
                  if (zReady.length === 0) return null;
                  return (
                    <optgroup key={z.kode} label={`${z.nama} · ${z.lantai} (${zReady.length} READY)`}>
                      {zReady.map((b) => (
                        <option key={b.id} value={b.id}>
                          {b.noKamar} · {b.noBed} ({b.kelas})
                        </option>
                      ))}
                    </optgroup>
                  );
                })}
              </select>
              {assignedZone && (
                <p className="mt-1 text-[11px] text-[#55695E] dark:text-[#9BB2A5]">
                  Zona aktif: <strong className="text-[#0F1E17] dark:text-white">{RANAP_ZONE_MAP[assignedZone].nama}</strong> — hanya bed zona sendiri yang dapat dipilih untuk admisi.
                </p>
              )}
              {readyBeds.length === 0 && (
                <p className="mt-1 text-[11px] font-semibold text-amber-700 dark:text-amber-300">
                  Tidak ada tempat tidur berstatus READY pada {assignedZone ? RANAP_ZONE_MAP[assignedZone].nama : 'unit ini'}.
                </p>
              )}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className={LABEL_CLS}>No. RM *</label>
              <input required value={noRm} onChange={(e) => setNoRm(e.target.value)} placeholder="00-123456" className={`${INPUT_CLS} font-mono`} />
            </div>
            <div className="sm:col-span-2">
              <label className={LABEL_CLS}>Nama Lengkap Pasien *</label>
              <input required value={namaPasien} onChange={(e) => setNamaPasien(e.target.value)} placeholder="Nama pasien sesuai RM" className={INPUT_CLS} />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
            <div>
              <label className={LABEL_CLS}>NIK (Opsional)</label>
              <input value={nik} onChange={(e) => setNik(e.target.value)} placeholder="16 digit" className={`${INPUT_CLS} font-mono`} />
            </div>
            <div>
              <label className={LABEL_CLS}>Jenis Kelamin</label>
              <select value={jenisKelamin} onChange={(e) => setJenisKelamin(e.target.value as 'Laki-laki' | 'Perempuan')} className={INPUT_CLS}>
                <option value="Laki-laki">Laki-laki</option>
                <option value="Perempuan">Perempuan</option>
              </select>
            </div>
            <div>
              <label className={LABEL_CLS}>Tanggal Lahir</label>
              <input type="date" required value={tanggalLahir} onChange={(e) => setTanggalLahir(e.target.value)} className={`${INPUT_CLS} font-mono`} />
            </div>
            <div>
              <label className={LABEL_CLS}>Jenis Jaminan</label>
              <select value={jenisJaminan} onChange={(e) => setJenisJaminan(e.target.value)} className={INPUT_CLS}>
                {references.jaminan.map((j) => (
                  <option key={j} value={j}>{j}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
            <div>
              <label className={LABEL_CLS}>Asal Masuk</label>
              <select value={asalMasuk} onChange={(e) => setAsalMasuk(e.target.value)} className={INPUT_CLS}>
                {references.asalMasuk.map((a) => (
                  <option key={a} value={a}>{a}</option>
                ))}
              </select>
            </div>
            <div>
              <label className={LABEL_CLS}>Asal Faskes</label>
              <select value={asalFaskes} onChange={(e) => setAsalFaskes(e.target.value)} className={INPUT_CLS}>
                {references.asalFaskes.map((a) => (
                  <option key={a} value={a}>{a}</option>
                ))}
              </select>
            </div>
            <div>
              <label className={LABEL_CLS}>Kunjungan</label>
              <select value={jenisKunjungan} onChange={(e) => setJenisKunjungan(e.target.value as 'Baru' | 'Lama')} className={INPUT_CLS}>
                <option value="Baru">Baru</option>
                <option value="Lama">Lama</option>
              </select>
            </div>
            <div>
              <label className={LABEL_CLS}>Status Pasien</label>
              <select value={statusPasien} onChange={(e) => setStatusPasien(e.target.value as 'Non Infeksius' | 'Infeksius')} className={INPUT_CLS}>
                <option value="Non Infeksius">Non Infeksius</option>
                <option value="Infeksius">Infeksius</option>
              </select>
            </div>
          </div>

          {!editEpisode && (
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
              <div>
                <label className={LABEL_CLS}>Tanggal Masuk</label>
                <input type="date" required value={tglMasuk} onChange={(e) => setTglMasuk(e.target.value)} className={`${INPUT_CLS} font-mono`} />
              </div>
              <div>
                <label className={LABEL_CLS}>Shift Masuk</label>
                <select value={sifMasuk} onChange={(e) => setSifMasuk(e.target.value as ShiftCode)} className={INPUT_CLS}>
                  <option value="SIF 1">SIF 1 (07:00–14:00)</option>
                  <option value="SIF 2">SIF 2 (14:00–21:00)</option>
                  <option value="SIF 3">SIF 3 (21:00–07:00)</option>
                </select>
              </div>
              <div>
                <label className={LABEL_CLS}>Jam Bed Ready (WIB)</label>
                <input type="time" value={jamBedReady} onChange={(e) => setJamBedReady(e.target.value)} className={`${INPUT_CLS} font-mono`} />
              </div>
              <div>
                <label className={LABEL_CLS}>
                  Jam Masuk {transferPreview !== null ? `(${transferPreview} mnt)` : '(WIB)'}
                </label>
                <input type="time" required value={jamMasuk} onChange={(e) => setJamMasuk(e.target.value)} className={`${INPUT_CLS} font-mono`} />
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className={LABEL_CLS}>DPJP (23 Dokter Resmi RSUD)</label>
              <select required value={dpjp} onChange={(e) => setDpjp(e.target.value)} className={INPUT_CLS}>
                {doctors.map((d) => (
                  <option key={d.id} value={d.nama}>
                    {d.nama} ({d.spesialisasi})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className={LABEL_CLS}>Pilih Cepat ICD-10 Tersering</label>
              <select
                value={references.icd10List.some((x) => x.kode === kodeIcd10) ? kodeIcd10 : ''}
                onChange={(e) => handleIcdSelect(e.target.value)}
                className={INPUT_CLS}
              >
                <option value="">-- 25 Diagnosis ICD-10 Tersering --</option>
                {references.icd10List.map((i) => (
                  <option key={i.kode} value={i.kode}>
                    {i.kode} · {i.nama}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
            <div>
              <label className={LABEL_CLS}>Kode ICD-10</label>
              <input value={kodeIcd10} onChange={(e) => setKodeIcd10(e.target.value)} placeholder="A91" className={`${INPUT_CLS} font-mono uppercase`} />
            </div>
            <div className="sm:col-span-3">
              <label className={LABEL_CLS}>Diagnosis Masuk *</label>
              <input required value={diagnosisMasuk} onChange={(e) => setDiagnosisMasuk(e.target.value)} placeholder="Contoh: Dengue Haemorrhagic Fever (DHF)" className={INPUT_CLS} />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className={LABEL_CLS}>Kasus TB</label>
              <select value={kasusTb} onChange={(e) => setKasusTb(e.target.value as 'Tidak' | 'Ya')} className={INPUT_CLS}>
                <option value="Tidak">Tidak</option>
                <option value="Ya">Ya (Suspek / Terkonfirmasi)</option>
              </select>
            </div>
            <div>
              <label className={LABEL_CLS}>Identifikasi Pasien</label>
              <select value={identifikasiPasien} onChange={(e) => setIdentifikasiPasien(e.target.value as 'Ya' | 'Tidak')} className={INPUT_CLS}>
                <option value="Ya">Ya (Patuh)</option>
                <option value="Tidak">Tidak Patuh</option>
              </select>
            </div>
            <div>
              <label className={LABEL_CLS}>Skor Risiko Jatuh</label>
              <select value={skorRisikoJatuh} onChange={(e) => setSkorRisikoJatuh(e.target.value as RanapRiskLevel)} className={INPUT_CLS}>
                <option value="Rendah">Rendah</option>
                <option value="Sedang">Sedang</option>
                <option value="Tinggi">Tinggi</option>
              </select>
            </div>
          </div>

          <div className="flex items-center gap-2.5 pt-1">
            <input
              id="ranap-rencana-pulang"
              type="checkbox"
              checked={rencanaPulang}
              onChange={(e) => setRencanaPulang(e.target.checked)}
              className="w-4 h-4 accent-[#15803D] cursor-pointer"
            />
            <label htmlFor="ranap-rencana-pulang" className="text-xs font-semibold text-[#0F1E17] dark:text-white cursor-pointer">
              Tandai sebagai Rencana Pulang pada papan tempat tidur
            </label>
          </div>

          <div>
            <label className={LABEL_CLS}>Catatan Klinis / Operan</label>
            <textarea rows={2} value={catatanKlinis} onChange={(e) => setCatatanKlinis(e.target.value)} className={INPUT_CLS} placeholder="Catatan singkat untuk tim jaga ruangan..." />
          </div>
        </div>

        <div className="sticky bottom-0 bg-white dark:bg-[#111D18] border-t border-[#E6EEE9] dark:border-[#1E3129] px-6 py-4 flex justify-end gap-2">
          <button type="button" onClick={onClose} className="px-4 py-2 rounded-xl border border-[#DCE5DF] dark:border-[#243B31] text-xs font-semibold cursor-pointer">
            Batal
          </button>
          <button
            type="submit"
            disabled={saving}
            className="px-5 py-2 rounded-xl bg-[#064E3B] hover:bg-[#053D2E] dark:bg-[#15803D] dark:hover:bg-[#166534] text-white text-xs font-bold cursor-pointer disabled:opacity-60"
          >
            {saving ? 'Menyimpan...' : editEpisode ? 'Simpan Perubahan' : 'Simpan Admisi'}
          </button>
        </div>
      </form>
    </div>
  );
}

interface QualityModalProps {
  episode: RanapEpisode | null;
  onClose: () => void;
  references: RanapReferences;
  onSaved: (ranap: unknown, message: string) => void;
  onToast: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

export function RanapQualityModal({ episode, onClose, references, onSaved, onToast }: QualityModalProps) {
  const [asesmenKep, setAsesmenKep] = useState('');
  const [asesmenMed, setAsesmenMed] = useState('');
  const [tanggalVisite, setTanggalVisite] = useState(getTodayWibIso());
  const [jamVisite, setJamVisite] = useState('');
  const [visiteOleh, setVisiteOleh] = useState('');
  const [identifikasi, setIdentifikasi] = useState<'Ya' | 'Tidak'>('Ya');
  const [upayaJatuh, setUpayaJatuh] = useState<'Ya' | 'Tidak'>('Ya');
  const [risikoJatuh, setRisikoJatuh] = useState<RanapRiskLevel>('Rendah');
  const [jatuhCacat, setJatuhCacat] = useState<'Tidak' | 'Ya'>('Tidak');
  const [hais, setHais] = useState<'Tidak' | 'Ya'>('Tidak');
  const [ido, setIdo] = useState<'Tidak' | 'Ya'>('Tidak');
  const [jenisInsiden, setJenisInsiden] = useState('Tidak Cedera');
  const [skp, setSkp] = useState('SKP 1 · Ketepatan Identifikasi Pasien');
  const [ppi, setPpi] = useState('Tidak Ada');
  const [rencanaPulang, setRencanaPulang] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!episode) return;
    setAsesmenKep(episode.asesmenKepSelesai);
    setAsesmenMed(episode.asesmenMedisSelesai);
    setTanggalVisite(getTodayWibIso());
    setJamVisite('');
    setVisiteOleh(episode.dpjp);
    setIdentifikasi(episode.identifikasiPasien);
    setUpayaJatuh(episode.upayaCegahJatuh);
    setRisikoJatuh(episode.skorRisikoJatuh);
    setJatuhCacat(episode.kejadianJatuhCacat);
    setHais(episode.kejadianHais);
    setIdo(episode.kejadianIdo);
    setJenisInsiden(episode.jenisInsiden);
    setSkp(episode.sasaranKeselamatan);
    setPpi(episode.surveilancePpi);
    setRencanaPulang(episode.rencanaPulang);
  }, [episode]);

  if (!episode) return null;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await apiFetch<{ ranap: unknown; message: string }>(`/api/ranap/episodes/${episode.id}/quality`, {
        method: 'POST',
        body: JSON.stringify({
          asesmenKepSelesai: asesmenKep,
          asesmenMedisSelesai: asesmenMed,
          tanggalVisite,
          jamVisite,
          visiteOleh,
          identifikasiPasien: identifikasi,
          upayaCegahJatuh: upayaJatuh,
          skorRisikoJatuh: risikoJatuh,
          kejadianJatuhCacat: jatuhCacat,
          kejadianHais: hais,
          kejadianIdo: ido,
          jenisInsiden,
          sasaranKeselamatan: skp,
          surveilancePpi: ppi,
          rencanaPulang,
        }),
      });
      onSaved(res.ranap, res.message);
      onClose();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Gagal menyimpan log mutu.', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
      <form
        onSubmit={handleSubmit}
        className="bg-white dark:bg-[#111D18] border border-[#DCE5DF] dark:border-[#243B31] rounded-3xl w-full max-w-2xl max-h-[92vh] overflow-y-auto shadow-2xl"
      >
        <div className="px-6 py-4 border-b border-[#E6EEE9] dark:border-[#1E3129] flex items-center justify-between">
          <div>
            <h3 className="text-base font-bold text-[#0F1E17] dark:text-white">Mutu &amp; Visite Harian</h3>
            <p className="text-xs text-[#55695E] dark:text-[#9BB2A5]">
              {episode.namaPasien} · <span className="font-mono">{episode.noRm}</span> · {episode.namaZona} {episode.noKamar}
            </p>
          </div>
          <button type="button" onClick={onClose} aria-label="Tutup" className="w-9 h-9 rounded-xl border border-[#DCE5DF] dark:border-[#243B31] flex items-center justify-center cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className={LABEL_CLS}>Asesmen Keperawatan Selesai (≤ 8 Jam)</label>
              <input value={asesmenKep} onChange={(e) => setAsesmenKep(e.target.value)} placeholder="Contoh: 2026-12-19T09:30" className={`${INPUT_CLS} font-mono`} />
            </div>
            <div>
              <label className={LABEL_CLS}>Asesmen Medis Selesai (≤ 24 Jam)</label>
              <input value={asesmenMed} onChange={(e) => setAsesmenMed(e.target.value)} placeholder="Contoh: 2026-12-19T11:15" className={`${INPUT_CLS} font-mono`} />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-3.5 rounded-2xl bg-[#F6F9F7] dark:bg-[#0D1713] border border-[#E6EEE9] dark:border-[#1E3129]">
            <div>
              <label className={LABEL_CLS}>Tanggal Visite</label>
              <input type="date" value={tanggalVisite} onChange={(e) => setTanggalVisite(e.target.value)} className={`${INPUT_CLS} font-mono`} />
            </div>
            <div>
              <label className={LABEL_CLS}>
                Jam Visite DPJP {jamVisite ? (isVisiteTimeCompliant(jamVisite) ? '· Patuh' : '· Di Luar 06–14') : '(06:00–14:00)'}
              </label>
              <input type="time" value={jamVisite} onChange={(e) => setJamVisite(e.target.value)} className={`${INPUT_CLS} font-mono`} />
            </div>
            <div>
              <label className={LABEL_CLS}>Visite Oleh</label>
              <input value={visiteOleh} onChange={(e) => setVisiteOleh(e.target.value)} className={INPUT_CLS} />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className={LABEL_CLS}>Identifikasi Pasien</label>
              <select value={identifikasi} onChange={(e) => setIdentifikasi(e.target.value as 'Ya' | 'Tidak')} className={INPUT_CLS}>
                <option value="Ya">Ya (Patuh)</option>
                <option value="Tidak">Tidak Patuh</option>
              </select>
            </div>
            <div>
              <label className={LABEL_CLS}>Upaya Cegah Jatuh</label>
              <select value={upayaJatuh} onChange={(e) => setUpayaJatuh(e.target.value as 'Ya' | 'Tidak')} className={INPUT_CLS}>
                <option value="Ya">Ya (Patuh)</option>
                <option value="Tidak">Tidak Patuh</option>
              </select>
            </div>
            <div>
              <label className={LABEL_CLS}>Risiko Jatuh</label>
              <select value={risikoJatuh} onChange={(e) => setRisikoJatuh(e.target.value as RanapRiskLevel)} className={INPUT_CLS}>
                <option value="Rendah">Rendah</option>
                <option value="Sedang">Sedang</option>
                <option value="Tinggi">Tinggi</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className={LABEL_CLS}>Kejadian Jatuh Cacat</label>
              <select value={jatuhCacat} onChange={(e) => setJatuhCacat(e.target.value as 'Tidak' | 'Ya')} className={INPUT_CLS}>
                <option value="Tidak">Tidak</option>
                <option value="Ya">Ya</option>
              </select>
            </div>
            <div>
              <label className={LABEL_CLS}>Kejadian HAIs</label>
              <select value={hais} onChange={(e) => setHais(e.target.value as 'Tidak' | 'Ya')} className={INPUT_CLS}>
                <option value="Tidak">Tidak</option>
                <option value="Ya">Ya</option>
              </select>
            </div>
            <div>
              <label className={LABEL_CLS}>Kejadian IDO</label>
              <select value={ido} onChange={(e) => setIdo(e.target.value as 'Tidak' | 'Ya')} className={INPUT_CLS}>
                <option value="Tidak">Tidak</option>
                <option value="Ya">Ya</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className={LABEL_CLS}>Jenis Insiden</label>
              <select value={jenisInsiden} onChange={(e) => setJenisInsiden(e.target.value)} className={INPUT_CLS}>
                {references.jenisInsiden.map((j) => (
                  <option key={j} value={j}>{j}</option>
                ))}
              </select>
            </div>
            <div>
              <label className={LABEL_CLS}>Sasaran Keselamatan (SKP)</label>
              <select value={skp} onChange={(e) => setSkp(e.target.value)} className={INPUT_CLS}>
                {references.sasaranKeselamatan.map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
            </div>
            <div>
              <label className={LABEL_CLS}>Surveilans PPI</label>
              <select value={ppi} onChange={(e) => setPpi(e.target.value)} className={INPUT_CLS}>
                {references.surveilancePpi.map((p) => (
                  <option key={p} value={p}>{p}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <input
              id="quality-rencana-pulang"
              type="checkbox"
              checked={rencanaPulang}
              onChange={(e) => setRencanaPulang(e.target.checked)}
              className="w-4 h-4 accent-[#15803D] cursor-pointer"
            />
            <label htmlFor="quality-rencana-pulang" className="text-xs font-semibold text-[#0F1E17] dark:text-white cursor-pointer">
              Rencana Pulang (tampilkan penanda pada papan tempat tidur)
            </label>
          </div>
        </div>

        <div className="px-6 py-4 border-t border-[#E6EEE9] dark:border-[#1E3129] flex justify-end gap-2">
          <button type="button" onClick={onClose} className="px-4 py-2 rounded-xl border border-[#DCE5DF] dark:border-[#243B31] text-xs font-semibold cursor-pointer">
            Batal
          </button>
          <button type="submit" disabled={saving} className="px-5 py-2 rounded-xl bg-[#064E3B] dark:bg-[#15803D] text-white text-xs font-bold cursor-pointer disabled:opacity-60">
            {saving ? 'Menyimpan...' : 'Simpan Log Mutu'}
          </button>
        </div>
      </form>
    </div>
  );
}

interface TransferModalProps {
  episode: RanapEpisode | null;
  beds: RanapBed[];
  onClose: () => void;
  onSaved: (ranap: unknown, message: string) => void;
  onToast: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

export function RanapTransferModal({ episode, beds, onClose, onSaved, onToast }: TransferModalProps) {
  const readyBeds = useMemo(() => beds.filter((b) => b.statusBed === 'READY'), [beds]);
  const [targetBedId, setTargetBedId] = useState('');
  const [tglMutasi, setTglMutasi] = useState(getTodayWibIso());
  const [jamMutasi, setJamMutasi] = useState(getCurrentWibTime());
  const [catatan, setCatatan] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!episode) return;
    setTargetBedId(readyBeds[0]?.id || '');
    setTglMutasi(getTodayWibIso());
    setJamMutasi(getCurrentWibTime());
    setCatatan('');
  }, [episode, readyBeds]);

  if (!episode) return null;

  const targetBed = beds.find((b) => b.id === targetBedId);
  const isCrossZone = targetBed && targetBed.kodeZona !== episode.kodeZona;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!targetBedId) return;
    setSaving(true);
    try {
      const res = await apiFetch<{ ranap: unknown; message: string }>(`/api/ranap/episodes/${episode.id}/transfer`, {
        method: 'POST',
        body: JSON.stringify({ targetBedId, tglMutasi, jamMutasi, catatanKlinis: catatan }),
      });
      onSaved(res.ranap, res.message);
      onClose();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Gagal memindahkan pasien.', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
      <form onSubmit={handleSubmit} className="bg-white dark:bg-[#111D18] border border-[#DCE5DF] dark:border-[#243B31] rounded-3xl w-full max-w-lg shadow-2xl">
        <div className="px-6 py-4 border-b border-[#E6EEE9] dark:border-[#1E3129] flex items-center justify-between">
          <div>
            <h3 className="text-base font-bold text-[#0F1E17] dark:text-white">Mutasi Kamar / Pindah Zona</h3>
            <p className="text-xs text-[#55695E] dark:text-[#9BB2A5]">
              Dari {episode.namaZona} · {episode.noKamar} · {episode.noBed}
            </p>
          </div>
          <button type="button" onClick={onClose} aria-label="Tutup" className="w-9 h-9 rounded-xl border border-[#DCE5DF] dark:border-[#243B31] flex items-center justify-center cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-4">
          <div>
            <label className={LABEL_CLS}>Bed Tujuan (Hanya READY)</label>
            <select required value={targetBedId} onChange={(e) => setTargetBedId(e.target.value)} className={INPUT_CLS}>
              {RANAP_ZONES.map((z) => {
                const zReady = readyBeds.filter((b) => b.kodeZona === z.kode);
                if (zReady.length === 0) return null;
                return (
                  <optgroup key={z.kode} label={`${z.nama} (${zReady.length} READY)`}>
                    {zReady.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.noKamar} · {b.noBed} ({b.kelas})
                      </option>
                    ))}
                  </optgroup>
                );
              })}
            </select>
            {isCrossZone && (
              <p className="text-[11px] text-amber-700 dark:text-amber-300 mt-1.5">
                Pindah lintas zona akan menutup segmen lama (PINDAH_ZONA + hitung LOS) dan membuka episode lanjutan di {targetBed.namaZona}.
              </p>
            )}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={LABEL_CLS}>Tanggal Mutasi</label>
              <input type="date" required value={tglMutasi} onChange={(e) => setTglMutasi(e.target.value)} className={`${INPUT_CLS} font-mono`} />
            </div>
            <div>
              <label className={LABEL_CLS}>Jam Mutasi (WIB)</label>
              <input type="time" required value={jamMutasi} onChange={(e) => setJamMutasi(e.target.value)} className={`${INPUT_CLS} font-mono`} />
            </div>
          </div>

          <div>
            <label className={LABEL_CLS}>Alasan / Catatan Mutasi</label>
            <input value={catatan} onChange={(e) => setCatatan(e.target.value)} placeholder="Contoh: Naik kelas / alih rawat spesialisasi" className={INPUT_CLS} />
          </div>
        </div>

        <div className="px-6 py-4 border-t border-[#E6EEE9] dark:border-[#1E3129] flex justify-end gap-2">
          <button type="button" onClick={onClose} className="px-4 py-2 rounded-xl border border-[#DCE5DF] dark:border-[#243B31] text-xs font-semibold cursor-pointer">
            Batal
          </button>
          <button type="submit" disabled={saving || !targetBedId} className="px-5 py-2 rounded-xl bg-[#064E3B] dark:bg-[#15803D] text-white text-xs font-bold cursor-pointer disabled:opacity-60">
            {saving ? 'Memproses...' : 'Proses Mutasi'}
          </button>
        </div>
      </form>
    </div>
  );
}

interface DischargeModalProps {
  episode: RanapEpisode | null;
  references: RanapReferences;
  onClose: () => void;
  onSaved: (ranap: unknown, message: string) => void;
  onToast: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

export function RanapDischargeModal({ episode, references, onClose, onSaved, onToast }: DischargeModalProps) {
  const [tglKeluar, setTglKeluar] = useState(getTodayWibIso());
  const [jamAccPulang, setJamAccPulang] = useState('10:00');
  const [jamKeluar, setJamKeluar] = useState(getCurrentWibTime());
  const [caraKeluar, setCaraKeluar] = useState('Pulang Sembuh / Perbaikan');
  const [diagnosisKeluar, setDiagnosisKeluar] = useState('');
  const [alasanRujuk, setAlasanRujuk] = useState('');
  const [alasanAps, setAlasanAps] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!episode) return;
    setTglKeluar(getTodayWibIso());
    setJamAccPulang('10:00');
    setJamKeluar(getCurrentWibTime());
    setCaraKeluar(references.caraKeluar[0] || 'Pulang Sembuh / Perbaikan');
    setDiagnosisKeluar(episode.diagnosisKeluar || episode.diagnosisMasuk);
    setAlasanRujuk('');
    setAlasanAps('');
  }, [episode, references.caraKeluar]);

  if (!episode) return null;

  const losPreview = calculateLosDays(episode.tglMasuk, tglKeluar);
  const docDurasi = jamAccPulang ? diffMinutesWrap(jamAccPulang, jamKeluar) : null;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await apiFetch<{ ranap: unknown; message: string }>(`/api/ranap/episodes/${episode.id}/discharge`, {
        method: 'POST',
        body: JSON.stringify({
          tglKeluar,
          jamAccPulang,
          jamKeluar,
          caraKeluar,
          diagnosisKeluar,
          alasanRujuk,
          alasanAps,
        }),
      });
      onSaved(res.ranap, res.message);
      onClose();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Gagal memproses pulang pasien.', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
      <form onSubmit={handleSubmit} className="bg-white dark:bg-[#111D18] border border-[#DCE5DF] dark:border-[#243B31] rounded-3xl w-full max-w-xl shadow-2xl">
        <div className="px-6 py-4 border-b border-[#E6EEE9] dark:border-[#1E3129] flex items-center justify-between">
          <div>
            <h3 className="text-base font-bold text-[#0F1E17] dark:text-white">Proses Pulang / Discharge</h3>
            <p className="text-xs text-[#55695E] dark:text-[#9BB2A5]">
              {episode.namaPasien} · Masuk <span className="font-mono">{episode.tglMasuk}</span> · Estimasi LOS{' '}
              <strong className="font-mono text-[#0F1E17] dark:text-white">{losPreview} hari</strong>
            </p>
          </div>
          <button type="button" onClick={onClose} aria-label="Tutup" className="w-9 h-9 rounded-xl border border-[#DCE5DF] dark:border-[#243B31] flex items-center justify-center cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className={LABEL_CLS}>Tanggal Keluar</label>
              <input type="date" required value={tglKeluar} onChange={(e) => setTglKeluar(e.target.value)} className={`${INPUT_CLS} font-mono`} />
            </div>
            <div>
              <label className={LABEL_CLS}>Jam ACC Pulang</label>
              <input type="time" value={jamAccPulang} onChange={(e) => setJamAccPulang(e.target.value)} className={`${INPUT_CLS} font-mono`} />
            </div>
            <div>
              <label className={LABEL_CLS}>
                Jam Keluar {docDurasi !== null ? `(${docDurasi} mnt)` : ''}
              </label>
              <input type="time" required value={jamKeluar} onChange={(e) => setJamKeluar(e.target.value)} className={`${INPUT_CLS} font-mono`} />
            </div>
          </div>

          <div>
            <label className={LABEL_CLS}>Cara Keluar</label>
            <select value={caraKeluar} onChange={(e) => setCaraKeluar(e.target.value)} className={INPUT_CLS}>
              {references.caraKeluar.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          </div>

          {caraKeluar.toLowerCase().includes('dirujuk') && (
            <div>
              <label className={LABEL_CLS}>Alasan Rujuk</label>
              <input value={alasanRujuk} onChange={(e) => setAlasanRujuk(e.target.value)} placeholder="Contoh: Memerlukan layanan sub-spesialis" className={INPUT_CLS} />
            </div>
          )}

          {caraKeluar.toLowerCase().includes('aps') && (
            <div>
              <label className={LABEL_CLS}>Alasan Pulang Paksa (APS)</label>
              <input value={alasanAps} onChange={(e) => setAlasanAps(e.target.value)} placeholder="Contoh: Permintaan keluarga" className={INPUT_CLS} />
            </div>
          )}

          <div>
            <label className={LABEL_CLS}>Diagnosis Keluar</label>
            <input required value={diagnosisKeluar} onChange={(e) => setDiagnosisKeluar(e.target.value)} className={INPUT_CLS} />
          </div>

          <p className="text-[11px] text-[#55695E] dark:text-[#9BB2A5]">
            Setelah disimpan, tempat tidur {episode.noKamar} · {episode.noBed} otomatis beralih ke status <strong>CLEANING</strong>.
          </p>
        </div>

        <div className="px-6 py-4 border-t border-[#E6EEE9] dark:border-[#1E3129] flex justify-end gap-2">
          <button type="button" onClick={onClose} className="px-4 py-2 rounded-xl border border-[#DCE5DF] dark:border-[#243B31] text-xs font-semibold cursor-pointer">
            Batal
          </button>
          <button type="submit" disabled={saving} className="px-5 py-2 rounded-xl bg-[#064E3B] dark:bg-[#15803D] text-white text-xs font-bold cursor-pointer disabled:opacity-60">
            {saving ? 'Menyimpan...' : 'Konfirmasi Pulang'}
          </button>
        </div>
      </form>
    </div>
  );
}
