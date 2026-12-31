import { FormEvent, useEffect, useMemo, useState } from 'react';
import { Activity, Baby, X } from 'lucide-react';
import type {
  IpiUnitCode,
  MasterDataBundle,
  RanapBayiRawatGabung,
  RanapBayiStatus,
  RanapBed,
  RanapEpisode,
  RanapReferences,
  RanapRiskLevel,
  RanapZoneCode,
  ShiftCode,
} from '../shared/types';
import { IPI_ALAT_BANTU_OPTIONS, IPI_UNIT_LABELS, IPI_UNIT_ORDER } from '../shared/ipi';
import {
  calculateLosDays,
  diffMinutesWrap,
  getCurrentWibTime,
  getTodayWibIso,
  isVisiteTimeCompliant,
  RANAP_ALASAN_APS_LIST,
  RANAP_ALASAN_RUJUK_LIST,
  RANAP_BAYI_STATUS_LIST,
  RANAP_CARA_LAHIR_LIST,
  RANAP_ZONE_MAP,
  RANAP_ZONES,
} from '../shared/ranap';
import { detectActiveShift, formatDmy, normalizeIsoDate } from '../shared/dateUtils';
import { apiFetch } from '../lib/api';
import { IcdAutocomplete } from './IcdAutocomplete';
import { IndoDateInput } from './IndoDateInput';
import { Time24Input } from './Time24Input';

export interface ReadyIntensiveBedOption {
  idBed: string;
  kodeUnit: IpiUnitCode;
  namaUnit: string;
  lantai: string;
  tipeBed: string;
  noBed: string;
  statusBed: string;
  isActive: boolean;
  catatanBed?: string;
}

const IPI_VALUE_PREFIX = 'IPI:';

const INPUT_CLS =
  'w-full px-3 py-2 rounded-xl bg-[#F6F9F7] dark:bg-[#0D1713] border border-[#DCE5DF] dark:border-[#243B31] text-xs text-[#0F1E17] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#15803D]/25 focus:border-[#15803D]';
const LABEL_CLS = 'block text-[11px] font-semibold text-[#55695E] dark:text-[#9BB2A5] mb-1';
const DATE_CLS = '!py-2 !px-3 !text-xs !bg-[#F6F9F7] dark:!bg-[#0D1713]';

function toValidIso(dmy: string, fallbackIso: string): string {
  const s = dmy.trim();
  if (/^\d{2}\/\d{2}\/\d{4}$/.test(s)) return normalizeIsoDate(s);
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
  return fallbackIso;
}

interface AdmissionProps {
  open: boolean;
  onClose: () => void;
  beds: RanapBed[];
  intensiveBeds?: ReadyIntensiveBedOption[];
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
  intensiveBeds = [],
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
  const [tanggalLahirDmy, setTanggalLahirDmy] = useState('15/05/1988');
  const [jenisJaminan, setJenisJaminan] = useState('BPJS Kesehatan');
  const [asalMasuk, setAsalMasuk] = useState('IGD');
  const [asalFaskes, setAsalFaskes] = useState('Datang Sendiri');
  const [jenisKunjungan, setJenisKunjungan] = useState<'Baru' | 'Lama'>('Baru');
  const [statusPasien, setStatusPasien] = useState<'Non Infeksius' | 'Infeksius'>('Non Infeksius');
  const [tglMasukDmy, setTglMasukDmy] = useState(formatDmy(getTodayWibIso()));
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
  const [alatBantuNapas, setAlatBantuNapas] = useState<string>('Tanpa Alat');
  const [saving, setSaving] = useState(false);

  const selectedIpiBed = useMemo(() => {
    if (!bedId.startsWith(IPI_VALUE_PREFIX)) return null;
    const rawId = bedId.slice(IPI_VALUE_PREFIX.length);
    return intensiveBeds.find((b) => b.idBed === rawId) || null;
  }, [bedId, intensiveBeds]);
  const isIntensiveTarget = !editEpisode && Boolean(selectedIpiBed);

  useEffect(() => {
    if (!open) return;
    if (editEpisode) {
      setBedId(editEpisode.bedId);
      setNoRm(editEpisode.noRm);
      setNamaPasien(editEpisode.namaPasien);
      setNik(editEpisode.nik);
      setJenisKelamin(editEpisode.jenisKelamin);
      setTanggalLahirDmy(formatDmy(editEpisode.tanggalLahir));
      setJenisJaminan(editEpisode.jenisJaminan);
      setAsalMasuk(editEpisode.asalMasuk);
      setAsalFaskes(editEpisode.asalFaskes);
      setJenisKunjungan(editEpisode.jenisKunjungan);
      setStatusPasien(editEpisode.statusPasien);
      setTglMasukDmy(formatDmy(editEpisode.tglMasuk));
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
      setTanggalLahirDmy('15/05/1988');
      setJenisJaminan(references.jaminan[0] || 'BPJS Kesehatan');
      setAsalMasuk(targetBed?.kodeZona === 'Z01' ? 'PONEK / VK' : references.asalMasuk[0] || 'IGD');
      setAsalFaskes('Datang Sendiri');
      setJenisKunjungan('Baru');
      setStatusPasien(targetBed?.kelas === 'ISO' ? 'Infeksius' : 'Non Infeksius');
      setTglMasukDmy(formatDmy(getTodayWibIso()));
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
      setAlatBantuNapas('Tanpa Alat');
    }
  }, [open, editEpisode, initialBed, readyBeds, doctors, assignedZone, references.jaminan, references.asalMasuk]);

  if (!open) return null;

  const transferPreview = jamBedReady && jamMasuk ? diffMinutesWrap(jamBedReady, jamMasuk) : null;

  const handleIcdSelect = (entry: { code: string; display: string }) => {
    setKodeIcd10(entry.code);
    setDiagnosisMasuk(entry.display);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!editEpisode && !bedId) {
      onToast('Pilih tempat tidur READY terlebih dahulu.', 'error');
      return;
    }
    const tanggalLahirIso = toValidIso(tanggalLahirDmy, '1988-05-15');
    const tglMasukIso = toValidIso(tglMasukDmy, getTodayWibIso());
    setSaving(true);
    try {
      const selectedDoc = doctors.find((d) => d.nama === dpjp);
      const payload = {
        bedId,
        noRm,
        namaPasien,
        nik,
        jenisKelamin,
        tanggalLahir: tanggalLahirIso,
        jenisJaminan,
        asalMasuk,
        asalFaskes,
        jenisKunjungan,
        statusPasien,
        tglMasuk: tglMasukIso,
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
        : isIntensiveTarget && selectedIpiBed
          ? await apiFetch<{ ranap: unknown; message: string }>('/api/ranap/episodes/admit-intensive', {
              method: 'POST',
              body: JSON.stringify({
                ...payload,
                targetIpiBedId: selectedIpiBed.idBed,
                alatBantuNapas,
              }),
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
        <div className="sticky top-0 z-10 bg-white dark:bg-[#111D18] border-b border-[#E6EEE9] dark:border-[#1E3129] px-6 py-4 flex items-center justify-between">
          <div>
            <h3 className="text-base font-bold text-[#0F1E17] dark:text-white">
              {editEpisode ? `Edit Episode · ${editEpisode.id}` : 'Admisi Pasien Rawat Inap'}
            </h3>
            <p className="text-xs text-[#55695E] dark:text-[#9BB2A5]">
              {editEpisode
                ? `${editEpisode.namaZona} · Kamar ${editEpisode.noKamar} · ${editEpisode.noBed} (${editEpisode.kelasPerawatan})`
                : 'Pilih bed berstatus READY lalu lengkapi data klinis pasien (format tanggal dd/mm/yyyy).'}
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
            <div className="space-y-2.5">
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
                  {IPI_UNIT_ORDER.map((unitCode) => {
                    const uReady = intensiveBeds.filter((b) => b.kodeUnit === unitCode && b.statusBed === 'READY');
                    if (uReady.length === 0) return null;
                    return (
                      <optgroup key={`IPI-${unitCode}`} label={`Ruang Intensif · ${IPI_UNIT_LABELS[unitCode]} (${uReady.length} READY)`}>
                        {uReady.map((b) => (
                          <option key={b.idBed} value={`${IPI_VALUE_PREFIX}${b.idBed}`}>
                            {b.noBed} · {b.lantai} ({b.tipeBed})
                          </option>
                        ))}
                      </optgroup>
                    );
                  })}
                </select>
                {assignedZone && !isIntensiveTarget && (
                  <p className="mt-1 text-[11px] text-[#55695E] dark:text-[#9BB2A5]">
                    Zona aktif: <strong className="text-[#0F1E17] dark:text-white">{RANAP_ZONE_MAP[assignedZone].nama}</strong> — atau pilih unit Ruang Intensif (ICU/PICU/NICU/PERINA/HCU) bila diperlukan.
                  </p>
                )}
                {readyBeds.length === 0 && intensiveBeds.length === 0 && (
                  <p className="mt-1 text-[11px] font-semibold text-amber-700 dark:text-amber-300">
                    Tidak ada tempat tidur berstatus READY pada {assignedZone ? RANAP_ZONE_MAP[assignedZone].nama : 'unit ini'} maupun Ruang Intensif.
                  </p>
                )}
              </div>

              {isIntensiveTarget && selectedIpiBed && (
                <div className="rounded-2xl border border-sky-200 bg-sky-50/80 p-3 text-xs dark:border-sky-800/50 dark:bg-sky-950/30 space-y-2">
                  <div className="flex items-start gap-2 text-sky-900 dark:text-sky-200">
                    <Activity className="w-4 h-4 shrink-0 mt-0.5 text-sky-600 dark:text-sky-400" />
                    <p className="text-[11px] leading-relaxed">
                      <strong>Terintegrasi ke Modul Intensif (IPI):</strong> Pasien akan langsung didaftarkan aktif di{' '}
                      <strong>{selectedIpiBed.namaUnit} · {selectedIpiBed.noBed}</strong> dan status bed otomatis berubah menjadi <strong>OCCUPIED</strong>.
                    </p>
                  </div>
                  <div className="max-w-xs">
                    <label className="block text-[10px] font-semibold text-sky-800 dark:text-sky-300 mb-1">Alat Bantu Napas Awal</label>
                    <select
                      value={alatBantuNapas}
                      onChange={(e) => setAlatBantuNapas(e.target.value)}
                      className={INPUT_CLS}
                    >
                      {IPI_ALAT_BANTU_OPTIONS.map((opt) => (
                        <option key={opt} value={opt}>{opt}</option>
                      ))}
                    </select>
                  </div>
                </div>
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
              <label className={LABEL_CLS}>Tanggal Lahir (dd/mm/yyyy)</label>
              <IndoDateInput required value={tanggalLahirDmy} onChange={setTanggalLahirDmy} className={DATE_CLS} />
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
                <label className={LABEL_CLS}>Tanggal Masuk (dd/mm/yyyy)</label>
                <IndoDateInput required value={tglMasukDmy} onChange={setTglMasukDmy} className={DATE_CLS} />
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
                <label className={LABEL_CLS}>Jam Bed Ready (24J WIB)</label>
                <Time24Input value={jamBedReady} onChange={setJamBedReady} allowEmpty />
              </div>
              <div>
                <label className={LABEL_CLS}>
                  Jam Masuk {transferPreview !== null ? `(${transferPreview} mnt)` : '(24J WIB)'}
                </label>
                <Time24Input value={jamMasuk} onChange={setJamMasuk} />
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className={LABEL_CLS}>DPJP (Dokter Penanggung Jawab)</label>
              <select required value={dpjp} onChange={(e) => setDpjp(e.target.value)} className={INPUT_CLS}>
                {doctors.map((d) => (
                  <option key={d.id} value={d.nama}>
                    {d.nama} ({d.spesialisasi})
                  </option>
                ))}
              </select>
            </div>
            <IcdAutocomplete
              kind="icd10"
              label="Cari Diagnosis ICD-10 (25 Tersering + 18.542 Resmi)"
              labelClassName={LABEL_CLS}
              inputClassName={`${INPUT_CLS} pl-8 pr-8`}
              valueCode={kodeIcd10}
              valueDisplay={diagnosisMasuk}
              onSelect={handleIcdSelect}
              onClear={() => {
                setKodeIcd10('');
              }}
              placeholder="Ketik kode (A91) atau nama penyakit (dengue)..."
            />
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
            {saving ? 'Menyimpan...' : editEpisode ? 'Simpan Perubahan' : isIntensiveTarget ? 'Simpan Admisi Intensif' : 'Simpan Admisi'}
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
  const [tanggalVisiteDmy, setTanggalVisiteDmy] = useState(formatDmy(getTodayWibIso()));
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
    setTanggalVisiteDmy(formatDmy(getTodayWibIso()));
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

  const stampNow = () => `${getTodayWibIso()}T${getCurrentWibTime()}`;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await apiFetch<{ ranap: unknown; message: string }>(`/api/ranap/episodes/${episode.id}/quality`, {
        method: 'POST',
        body: JSON.stringify({
          asesmenKepSelesai: asesmenKep,
          asesmenMedisSelesai: asesmenMed,
          tanggalVisite: toValidIso(tanggalVisiteDmy, getTodayWibIso()),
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
              <div className="flex items-center justify-between mb-1">
                <label className="text-[11px] font-semibold text-[#55695E] dark:text-[#9BB2A5]">
                  Asesmen Keperawatan Selesai (≤ 8 Jam)
                </label>
                <button
                  type="button"
                  onClick={() => setAsesmenKep(stampNow())}
                  className="text-[10px] font-bold text-[#15803D] dark:text-[#34D399] hover:underline cursor-pointer"
                >
                  Isi Sekarang
                </button>
              </div>
              <input value={asesmenKep} onChange={(e) => setAsesmenKep(e.target.value)} placeholder="Contoh: 2026-12-19T09:30" className={`${INPUT_CLS} font-mono`} />
            </div>
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-[11px] font-semibold text-[#55695E] dark:text-[#9BB2A5]">
                  Asesmen Medis Selesai (≤ 24 Jam)
                </label>
                <button
                  type="button"
                  onClick={() => setAsesmenMed(stampNow())}
                  className="text-[10px] font-bold text-[#15803D] dark:text-[#34D399] hover:underline cursor-pointer"
                >
                  Isi Sekarang
                </button>
              </div>
              <input value={asesmenMed} onChange={(e) => setAsesmenMed(e.target.value)} placeholder="Contoh: 2026-12-19T11:15" className={`${INPUT_CLS} font-mono`} />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-3.5 rounded-2xl bg-[#F6F9F7] dark:bg-[#0D1713] border border-[#E6EEE9] dark:border-[#1E3129]">
            <div>
              <label className={LABEL_CLS}>Tanggal Visite (dd/mm/yyyy)</label>
              <IndoDateInput value={tanggalVisiteDmy} onChange={setTanggalVisiteDmy} className={DATE_CLS} />
            </div>
            <div>
              <label className={LABEL_CLS}>
                Jam Visite DPJP {jamVisite ? (isVisiteTimeCompliant(jamVisite) ? '· Patuh' : '· Di Luar 06–14') : '(06:00–14:00)'}
              </label>
              <Time24Input value={jamVisite} onChange={setJamVisite} allowEmpty />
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
  intensiveBeds?: ReadyIntensiveBedOption[];
  activeBabiesCount?: number;
  onClose: () => void;
  onSaved: (ranap: unknown, message: string) => void;
  onToast: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

export function RanapTransferModal({
  episode,
  beds,
  intensiveBeds = [],
  activeBabiesCount = 0,
  onClose,
  onSaved,
  onToast,
}: TransferModalProps) {
  const readyBeds = useMemo(() => beds.filter((b) => b.statusBed === 'READY'), [beds]);
  const [targetBedId, setTargetBedId] = useState('');
  const [tglMutasiDmy, setTglMutasiDmy] = useState(formatDmy(getTodayWibIso()));
  const [jamMutasi, setJamMutasi] = useState(getCurrentWibTime());
  const [alatBantuNapas, setAlatBantuNapas] = useState<string>('Tanpa Alat');
  const [catatan, setCatatan] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!episode) return;
    setTargetBedId(readyBeds[0]?.id || (intensiveBeds[0] ? `${IPI_VALUE_PREFIX}${intensiveBeds[0].idBed}` : ''));
    setTglMutasiDmy(formatDmy(getTodayWibIso()));
    setJamMutasi(getCurrentWibTime());
    setAlatBantuNapas('Tanpa Alat');
    setCatatan('');
  }, [episode, readyBeds, intensiveBeds]);

  if (!episode) return null;

  const isIntensiveTarget = targetBedId.startsWith(IPI_VALUE_PREFIX);
  const selectedIpiBed = isIntensiveTarget
    ? intensiveBeds.find((b) => b.idBed === targetBedId.slice(IPI_VALUE_PREFIX.length)) || null
    : null;
  const targetBed = !isIntensiveTarget ? beds.find((b) => b.id === targetBedId) : null;
  const isCrossZone = Boolean(targetBed && targetBed.kodeZona !== episode.kodeZona);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!targetBedId) return;
    setSaving(true);
    try {
      const payload = isIntensiveTarget && selectedIpiBed
        ? {
            targetIpiBedId: selectedIpiBed.idBed,
            tglMutasi: toValidIso(tglMutasiDmy, getTodayWibIso()),
            jamMutasi,
            alatBantuNapas,
            catatanKlinis: catatan,
          }
        : {
            targetBedId,
            tglMutasi: toValidIso(tglMutasiDmy, getTodayWibIso()),
            jamMutasi,
            catatanKlinis: catatan,
          };
      const res = await apiFetch<{ ranap: unknown; message: string }>(`/api/ranap/episodes/${episode.id}/transfer`, {
        method: 'POST',
        body: JSON.stringify(payload),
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
            <h3 className="text-base font-bold text-[#0F1E17] dark:text-white">Mutasi Kamar / Pindah Zona &amp; Intensif</h3>
            <p className="text-xs text-[#55695E] dark:text-[#9BB2A5]">
              Dari {episode.namaZona} · {episode.noKamar} · {episode.noBed}
            </p>
          </div>
          <button type="button" onClick={onClose} aria-label="Tutup" className="w-9 h-9 rounded-xl border border-[#DCE5DF] dark:border-[#243B31] flex items-center justify-center cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-4">
          {activeBabiesCount > 0 && (
            <div className="p-3 rounded-2xl bg-[#FDF2F8] dark:bg-[#3B1225] border border-[#FBCFE8] dark:border-[#6B2142] flex items-start gap-2.5">
              <Baby className="w-4 h-4 text-[#BE185D] dark:text-[#F472B6] shrink-0 mt-0.5" />
              <p className="text-xs text-[#9D174D] dark:text-[#FBCFE8]">
                {isIntensiveTarget
                  ? <>Pasien memiliki <strong>{activeBabiesCount} Bayi Rawat Gabung aktif</strong>. Saat ibu pindah ke Ruang Intensif, mohon tindak lanjuti penempatan bayi di daftar Rawat Gabung / Perina.</>
                  : <>Pasien ini memiliki <strong>{activeBabiesCount} Bayi Rawat Gabung aktif</strong>. Lokasi kamar &amp; zona bayi akan otomatis ikut pindah bersama Ibu.</>}
              </p>
            </div>
          )}

          <div>
            <label className={LABEL_CLS}>Bed Tujuan (Hanya READY)</label>
            <select required value={targetBedId} onChange={(e) => setTargetBedId(e.target.value)} className={INPUT_CLS}>
              <option value="">-- Pilih Bed Tujuan --</option>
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
              {IPI_UNIT_ORDER.map((unitCode) => {
                const uReady = intensiveBeds.filter((b) => b.kodeUnit === unitCode && b.statusBed === 'READY');
                if (uReady.length === 0) return null;
                return (
                  <optgroup key={`IPI-${unitCode}`} label={`Ruang Intensif · ${IPI_UNIT_LABELS[unitCode]} (${uReady.length} READY)`}>
                    {uReady.map((b) => (
                      <option key={b.idBed} value={`${IPI_VALUE_PREFIX}${b.idBed}`}>
                        {b.noBed} · {b.lantai} ({b.tipeBed})
                      </option>
                    ))}
                  </optgroup>
                );
              })}
            </select>
            {isCrossZone && targetBed && (
              <p className="text-[11px] text-amber-700 dark:text-amber-300 mt-1.5">
                Pindah lintas zona akan menutup segmen lama (PINDAH_ZONA + hitung LOS) dan membuka episode lanjutan di {targetBed.namaZona}.
              </p>
            )}
            {isIntensiveTarget && selectedIpiBed && (
              <div className="mt-2.5 rounded-2xl border border-sky-200 bg-sky-50/80 p-3 space-y-2 dark:border-sky-800/50 dark:bg-sky-950/30">
                <div className="flex items-start gap-2 text-[11px] text-sky-900 dark:text-sky-200 leading-relaxed">
                  <Activity className="w-4 h-4 shrink-0 mt-0.5 text-sky-600 dark:text-sky-400" />
                  <p>
                    Mutasi ke <strong>{selectedIpiBed.namaUnit} · {selectedIpiBed.noBed}</strong>: bed lama ({episode.noKamar}·{episode.noBed}) otomatis menjadi <strong>CLEANING</strong>, episode Ranap ditutup (<em>Pindah Ruang Intensif</em> + hitung LOS), dan bed IPI tujuan otomatis berubah menjadi <strong>OCCUPIED</strong>.
                  </p>
                </div>
                <div>
                  <label className="block text-[10px] font-semibold text-sky-800 dark:text-sky-300 mb-1">Alat Bantu Napas Awal (IPI)</label>
                  <select value={alatBantuNapas} onChange={(e) => setAlatBantuNapas(e.target.value)} className={INPUT_CLS}>
                    {IPI_ALAT_BANTU_OPTIONS.map((opt) => (
                      <option key={opt} value={opt}>{opt}</option>
                    ))}
                  </select>
                </div>
              </div>
            )}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={LABEL_CLS}>Tanggal Mutasi (dd/mm/yyyy)</label>
              <IndoDateInput required value={tglMutasiDmy} onChange={setTglMutasiDmy} className={DATE_CLS} />
            </div>
            <div>
              <label className={LABEL_CLS}>Jam Mutasi (24J WIB)</label>
              <Time24Input value={jamMutasi} onChange={setJamMutasi} />
            </div>
          </div>

          <div>
            <label className={LABEL_CLS}>Alasan / Catatan Mutasi</label>
            <input value={catatan} onChange={(e) => setCatatan(e.target.value)} placeholder={isIntensiveTarget ? 'Contoh: Perburukan klinis, perlu pemantauan intensif' : 'Contoh: Naik kelas / alih rawat spesialisasi'} className={INPUT_CLS} />
          </div>
        </div>

        <div className="px-6 py-4 border-t border-[#E6EEE9] dark:border-[#1E3129] flex justify-end gap-2">
          <button type="button" onClick={onClose} className="px-4 py-2 rounded-xl border border-[#DCE5DF] dark:border-[#243B31] text-xs font-semibold cursor-pointer">
            Batal
          </button>
          <button type="submit" disabled={saving || !targetBedId} className="px-5 py-2 rounded-xl bg-[#064E3B] dark:bg-[#15803D] text-white text-xs font-bold cursor-pointer disabled:opacity-60">
            {saving ? 'Memproses...' : isIntensiveTarget ? 'Proses Mutasi ke Intensif' : 'Proses Mutasi'}
          </button>
        </div>
      </form>
    </div>
  );
}

interface DischargeModalProps {
  episode: RanapEpisode | null;
  references: RanapReferences;
  activeBabies?: RanapBayiRawatGabung[];
  onClose: () => void;
  onSaved: (ranap: unknown, message: string) => void;
  onToast: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

export function RanapDischargeModal({
  episode,
  references,
  activeBabies = [],
  onClose,
  onSaved,
  onToast,
}: DischargeModalProps) {
  const [tglKeluarDmy, setTglKeluarDmy] = useState(formatDmy(getTodayWibIso()));
  const [jamAccPulang, setJamAccPulang] = useState('10:00');
  const [jamKeluar, setJamKeluar] = useState(getCurrentWibTime());
  const [caraKeluar, setCaraKeluar] = useState('Pulang Sembuh / Perbaikan');
  const [diagnosisKeluar, setDiagnosisKeluar] = useState('');
  const [alasanRujuk, setAlasanRujuk] = useState('');
  const [alasanAps, setAlasanAps] = useState('');
  const [pulangkanBayiRg, setPulangkanBayiRg] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!episode) return;
    setTglKeluarDmy(formatDmy(getTodayWibIso()));
    setJamAccPulang('10:00');
    setJamKeluar(getCurrentWibTime());
    setCaraKeluar(references.caraKeluar[0] || 'Pulang Sembuh / Perbaikan');
    setDiagnosisKeluar(episode.diagnosisKeluar || episode.diagnosisMasuk);
    setAlasanRujuk('');
    setAlasanAps('');
    setPulangkanBayiRg(true);
  }, [episode, references.caraKeluar]);

  if (!episode) return null;

  const tglKeluarIso = toValidIso(tglKeluarDmy, getTodayWibIso());
  const losPreview = calculateLosDays(episode.tglMasuk, tglKeluarIso);
  const docDurasi = jamAccPulang && jamKeluar ? diffMinutesWrap(jamAccPulang, jamKeluar) : null;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await apiFetch<{ ranap: unknown; message: string }>(`/api/ranap/episodes/${episode.id}/discharge`, {
        method: 'POST',
        body: JSON.stringify({
          tglKeluar: tglKeluarIso,
          jamAccPulang,
          jamKeluar,
          caraKeluar,
          diagnosisKeluar,
          alasanRujuk,
          alasanAps,
          pulangkanBayiRg,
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
    <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
      <form onSubmit={handleSubmit} className="bg-white dark:bg-[#111D18] border border-[#DCE5DF] dark:border-[#243B31] rounded-3xl w-full max-w-xl shadow-2xl">
        <div className="px-6 py-4 border-b border-[#E6EEE9] dark:border-[#1E3129] flex items-center justify-between">
          <div>
            <h3 className="text-base font-bold text-[#0F1E17] dark:text-white">Proses Pulang / Discharge</h3>
            <p className="text-xs text-[#55695E] dark:text-[#9BB2A5]">
              {episode.namaPasien} · Masuk <span className="font-mono">{formatDmy(episode.tglMasuk)}</span> · Estimasi LOS{' '}
              <strong className="font-mono text-[#0F1E17] dark:text-white">{losPreview} hari</strong>
            </p>
          </div>
          <button type="button" onClick={onClose} aria-label="Tutup" className="w-9 h-9 rounded-xl border border-[#DCE5DF] dark:border-[#243B31] flex items-center justify-center cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-4">
          {activeBabies.length > 0 && (
            <div className="p-3.5 rounded-2xl bg-[#FDF2F8] dark:bg-[#3B1225] border border-[#FBCFE8] dark:border-[#6B2142] space-y-2">
              <div className="flex items-center gap-2 text-xs font-bold text-[#9D174D] dark:text-[#FBCFE8]">
                <Baby className="w-4 h-4 text-[#BE185D] dark:text-[#F472B6]" />
                <span>Terdeteksi {activeBabies.length} Bayi Rawat Gabung (Non-BOR) aktif pada Ibu ini</span>
              </div>
              <p className="text-[11px] text-[#9D174D] dark:text-[#F9A8D4]">
                {activeBabies.map((b) => b.namaBayi).join(', ')}
              </p>
              <label className="flex items-center gap-2 text-xs font-semibold text-[#831843] dark:text-white cursor-pointer pt-0.5">
                <input
                  type="checkbox"
                  checked={pulangkanBayiRg}
                  onChange={(e) => setPulangkanBayiRg(e.target.checked)}
                  className="w-4 h-4 accent-[#BE185D] cursor-pointer"
                />
                <span>Pulangkan {activeBabies.length} Bayi Rawat Gabung bersamaan dengan Ibu</span>
              </label>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className={LABEL_CLS}>Tanggal Keluar (dd/mm/yyyy)</label>
              <IndoDateInput required value={tglKeluarDmy} onChange={setTglKeluarDmy} className={DATE_CLS} />
            </div>
            <div>
              <label className={LABEL_CLS}>Jam ACC Pulang (24J)</label>
              <Time24Input value={jamAccPulang} onChange={setJamAccPulang} allowEmpty />
            </div>
            <div>
              <label className={LABEL_CLS}>
                Jam Keluar {docDurasi !== null ? `(${docDurasi} mnt)` : '(24J)'}
              </label>
              <Time24Input value={jamKeluar} onChange={setJamKeluar} />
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
              <select value={alasanRujuk} onChange={(e) => setAlasanRujuk(e.target.value)} className={INPUT_CLS}>
                <option value="">-- Pilih Alasan Rujuk --</option>
                {RANAP_ALASAN_RUJUK_LIST.map((r) => (
                  <option key={r} value={r}>{r}</option>
                ))}
              </select>
            </div>
          )}

          {caraKeluar.toLowerCase().includes('aps') && (
            <div>
              <label className={LABEL_CLS}>Alasan Pulang Paksa (APS)</label>
              <select value={alasanAps} onChange={(e) => setAlasanAps(e.target.value)} className={INPUT_CLS}>
                <option value="">-- Pilih Alasan APS --</option>
                {RANAP_ALASAN_APS_LIST.map((r) => (
                  <option key={r} value={r}>{r}</option>
                ))}
              </select>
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

// --- MODAL BAYI RAWAT GABUNG (NON-BOR KEMENKES) ---
interface BayiModalProps {
  open: boolean;
  onClose: () => void;
  motherEpisode: RanapEpisode | null;
  eligibleMothers: RanapEpisode[];
  editBayi: RanapBayiRawatGabung | null;
  master: MasterDataBundle;
  onSaved: (ranap: unknown, message: string) => void;
  onToast: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

export function RanapBayiModal({
  open,
  onClose,
  motherEpisode,
  eligibleMothers,
  editBayi,
  master,
  onSaved,
  onToast,
}: BayiModalProps) {
  const pediatricDoctors = useMemo(() => {
    const active = master.dokterList.filter((d) => d.statusAktif);
    const spa = active.filter((d) => /sp\.a|anak/i.test(`${d.nama} ${d.spesialisasi}`));
    return spa.length > 0 ? [...spa, ...active.filter((d) => !spa.includes(d))] : active;
  }, [master.dokterList]);

  const [episodeIbuId, setEpisodeIbuId] = useState('');
  const [noRmBayi, setNoRmBayi] = useState('');
  const [namaBayi, setNamaBayi] = useState('');
  const [jenisKelamin, setJenisKelamin] = useState<'Laki-laki' | 'Perempuan'>('Laki-laki');
  const [tglLahirDmy, setTglLahirDmy] = useState(formatDmy(getTodayWibIso()));
  const [jamLahir, setJamLahir] = useState(getCurrentWibTime());
  const [beratLahirGram, setBeratLahirGram] = useState('3100');
  const [caraLahir, setCaraLahir] = useState<string>(RANAP_CARA_LAHIR_LIST[0]);
  const [dpjpAnak, setDpjpAnak] = useState('');
  const [statusBayi, setStatusBayi] = useState<RanapBayiStatus>('RAWAT_GABUNG');
  const [tglKeluarDmy, setTglKeluarDmy] = useState(formatDmy(getTodayWibIso()));
  const [jamKeluar, setJamKeluar] = useState(getCurrentWibTime());
  const [alasanStatus, setAlasanStatus] = useState('');
  const [catatanKlinis, setCatatanKlinis] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    if (editBayi) {
      setEpisodeIbuId(editBayi.episodeIbuId);
      setNoRmBayi(editBayi.noRmBayi);
      setNamaBayi(editBayi.namaBayi);
      setJenisKelamin(editBayi.jenisKelamin);
      setTglLahirDmy(formatDmy(editBayi.tglLahir));
      setJamLahir(editBayi.jamLahir || getCurrentWibTime());
      setBeratLahirGram(editBayi.beratLahirGram != null ? String(editBayi.beratLahirGram) : '');
      setCaraLahir(editBayi.caraLahir || RANAP_CARA_LAHIR_LIST[0]);
      setDpjpAnak(editBayi.dpjpAnak || pediatricDoctors[0]?.nama || '');
      setStatusBayi(editBayi.statusBayi);
      setTglKeluarDmy(editBayi.tglKeluar ? formatDmy(editBayi.tglKeluar) : formatDmy(getTodayWibIso()));
      setJamKeluar(editBayi.jamKeluar || getCurrentWibTime());
      setAlasanStatus(editBayi.alasanStatus || '');
      setCatatanKlinis(editBayi.catatanKlinis || '');
    } else {
      const m = motherEpisode || eligibleMothers[0] || null;
      setEpisodeIbuId(m?.id || '');
      setNoRmBayi('');
      setNamaBayi(m ? `By. ${m.namaPasien}` : '');
      setJenisKelamin('Laki-laki');
      setTglLahirDmy(formatDmy(m?.tglMasuk || getTodayWibIso()));
      setJamLahir(getCurrentWibTime());
      setBeratLahirGram('3100');
      setCaraLahir(RANAP_CARA_LAHIR_LIST[0]);
      setDpjpAnak(pediatricDoctors[0]?.nama || '');
      setStatusBayi('RAWAT_GABUNG');
      setTglKeluarDmy(formatDmy(getTodayWibIso()));
      setJamKeluar(getCurrentWibTime());
      setAlasanStatus('');
      setCatatanKlinis('');
    }
  }, [open, editBayi, motherEpisode, eligibleMothers, pediatricDoctors]);

  if (!open) return null;

  const selectedMother =
    motherEpisode || eligibleMothers.find((m) => m.id === episodeIbuId) || null;

  const handleMotherSelect = (nextId: string) => {
    setEpisodeIbuId(nextId);
    const found = eligibleMothers.find((m) => m.id === nextId);
    if (found && !editBayi && (!namaBayi || namaBayi.startsWith('By. '))) {
      setNamaBayi(`By. ${found.namaPasien}`);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!episodeIbuId) {
      onToast('Pilih pasien Ibu yang sedang dirawat terlebih dahulu.', 'error');
      return;
    }
    setSaving(true);
    try {
      const res = await apiFetch<{ ranap: unknown; message: string }>('/api/ranap/bayi', {
        method: 'POST',
        body: JSON.stringify({
          id: editBayi?.id,
          episodeIbuId,
          noRmBayi,
          namaBayi,
          jenisKelamin,
          tglLahir: toValidIso(tglLahirDmy, getTodayWibIso()),
          jamLahir,
          beratLahirGram: beratLahirGram ? Number(beratLahirGram) : null,
          caraLahir,
          dpjpAnak,
          statusBayi,
          tglKeluar: statusBayi === 'RAWAT_GABUNG' ? '' : toValidIso(tglKeluarDmy, getTodayWibIso()),
          jamKeluar: statusBayi === 'RAWAT_GABUNG' ? '' : jamKeluar,
          alasanStatus,
          catatanKlinis,
        }),
      });
      onSaved(res.ranap, res.message);
      onClose();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Gagal menyimpan data Bayi Rawat Gabung.', 'error');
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
        <div className="sticky top-0 z-10 bg-[#FDF2F8] dark:bg-[#3B1225] border-b border-[#FBCFE8] dark:border-[#6B2142] px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-2xl bg-[#BE185D] text-white flex items-center justify-center shrink-0">
              <Baby className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-[#831843] dark:text-white">
                {editBayi ? `Kelola Bayi Rawat Gabung · ${editBayi.id}` : 'Tambah Bayi Rawat Gabung (Non-BOR)'}
              </h3>
              <p className="text-xs text-[#9D174D] dark:text-[#FBCFE8]">
                Tercatat terpisah dari BOR tempat tidur dewasa sesuai standar sensus Kemenkes RI.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup"
            className="w-9 h-9 rounded-xl border border-[#FBCFE8] dark:border-[#6B2142] bg-white/80 dark:bg-[#2A0D1A] flex items-center justify-center text-[#9D174D] dark:text-[#FBCFE8] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-4">
          {editBayi ? (
            <div className="p-3 rounded-2xl bg-[#F6F9F7] dark:bg-[#0D1713] border border-[#DCE5DF] dark:border-[#243B31] text-xs">
              <span className="text-[#55695E] dark:text-[#9BB2A5]">Ibu:</span>{' '}
              <strong className="text-[#0F1E17] dark:text-white">{editBayi.namaIbu}</strong>{' '}
              <span className="font-mono text-[#55695E] dark:text-[#9BB2A5]">({editBayi.noRmIbu})</span> ·{' '}
              <span>{editBayi.namaZona} · {editBayi.noKamar} · {editBayi.noBed}</span>
            </div>
          ) : (
            <div>
              <label className={LABEL_CLS}>Pasien Ibu (Sedang Dirawat) *</label>
              <select
                required
                value={episodeIbuId}
                onChange={(e) => handleMotherSelect(e.target.value)}
                disabled={Boolean(motherEpisode)}
                className={`${INPUT_CLS} disabled:opacity-80`}
              >
                <option value="">-- Pilih Ibu yang Dirawat --</option>
                {(motherEpisode ? [motherEpisode] : eligibleMothers).map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.namaPasien} ({m.noRm}) · {m.namaZona} {m.noKamar} {m.noBed}
                  </option>
                ))}
              </select>
              {selectedMother && (
                <p className="mt-1 text-[11px] text-[#55695E] dark:text-[#9BB2A5]">
                  Lokasi otomatis mengikuti bed Ibu: <strong className="text-[#0F1E17] dark:text-white">{selectedMother.namaZona} · {selectedMother.noKamar} · {selectedMother.noBed}</strong> (mendukung bayi kembar / lebih dari 1 bayi).
                </p>
              )}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className={LABEL_CLS}>No. RM Bayi (Opsional)</label>
              <input value={noRmBayi} onChange={(e) => setNoRmBayi(e.target.value)} placeholder="00-91xxxx" className={`${INPUT_CLS} font-mono`} />
            </div>
            <div className="sm:col-span-2">
              <label className={LABEL_CLS}>Nama Bayi *</label>
              <input required value={namaBayi} onChange={(e) => setNamaBayi(e.target.value)} placeholder="By. Ny. ..." className={INPUT_CLS} />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
            <div>
              <label className={LABEL_CLS}>Jenis Kelamin</label>
              <select value={jenisKelamin} onChange={(e) => setJenisKelamin(e.target.value as 'Laki-laki' | 'Perempuan')} className={INPUT_CLS}>
                <option value="Laki-laki">Laki-laki</option>
                <option value="Perempuan">Perempuan</option>
              </select>
            </div>
            <div>
              <label className={LABEL_CLS}>Tanggal Lahir (dd/mm/yyyy)</label>
              <IndoDateInput required value={tglLahirDmy} onChange={setTglLahirDmy} className={DATE_CLS} />
            </div>
            <div>
              <label className={LABEL_CLS}>Jam Lahir (24J WIB)</label>
              <Time24Input value={jamLahir} onChange={setJamLahir} />
            </div>
            <div>
              <label className={LABEL_CLS}>Berat Lahir (gram)</label>
              <input
                type="number"
                min={400}
                max={7000}
                value={beratLahirGram}
                onChange={(e) => setBeratLahirGram(e.target.value)}
                placeholder="3100"
                className={`${INPUT_CLS} font-mono`}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className={LABEL_CLS}>Cara Lahir</label>
              <select value={caraLahir} onChange={(e) => setCaraLahir(e.target.value)} className={INPUT_CLS}>
                {RANAP_CARA_LAHIR_LIST.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>
            <div>
              <label className={LABEL_CLS}>DPJP Anak (Sp.A)</label>
              <select value={dpjpAnak} onChange={(e) => setDpjpAnak(e.target.value)} className={INPUT_CLS}>
                <option value="">-- Pilih DPJP Anak --</option>
                {pediatricDoctors.map((d) => (
                  <option key={d.id} value={d.nama}>
                    {d.nama} ({d.spesialisasi})
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Status & Eskalasi Klinis */}
          <div className="p-4 rounded-2xl bg-[#F6F9F7] dark:bg-[#0D1713] border border-[#DCE5DF] dark:border-[#243B31] space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className={LABEL_CLS}>Status Bayi / Eskalasi</label>
                <select
                  value={statusBayi}
                  onChange={(e) => setStatusBayi(e.target.value as RanapBayiStatus)}
                  className={INPUT_CLS}
                >
                  {RANAP_BAYI_STATUS_LIST.map((st) => (
                    <option key={st.value} value={st.value}>
                      {st.label}
                    </option>
                  ))}
                </select>
              </div>
              {statusBayi !== 'RAWAT_GABUNG' && (
                <>
                  <div>
                    <label className={LABEL_CLS}>Tgl Keluar / Pindah</label>
                    <IndoDateInput required value={tglKeluarDmy} onChange={setTglKeluarDmy} className={DATE_CLS} />
                  </div>
                  <div>
                    <label className={LABEL_CLS}>Jam Keluar / Pindah (24J)</label>
                    <Time24Input value={jamKeluar} onChange={setJamKeluar} />
                  </div>
                </>
              )}
            </div>
            {statusBayi !== 'RAWAT_GABUNG' && (
              <div>
                <label className={LABEL_CLS}>Alasan Eskalasi / Status Keluar</label>
                <input
                  value={alasanStatus}
                  onChange={(e) => setAlasanStatus(e.target.value)}
                  placeholder="Contoh: Ikterus Kramer III perlu fototerapi di Perinatologi / Pulang sehat bersama Ibu"
                  className={INPUT_CLS}
                />
              </div>
            )}
          </div>

          <div>
            <label className={LABEL_CLS}>Catatan Klinis Bayi</label>
            <textarea
              rows={2}
              value={catatanKlinis}
              onChange={(e) => setCatatanKlinis(e.target.value)}
              placeholder="IMD, ASI eksklusif, skor APGAR, ikterus, tanda vital..."
              className={INPUT_CLS}
            />
          </div>
        </div>

        <div className="sticky bottom-0 bg-white dark:bg-[#111D18] border-t border-[#E6EEE9] dark:border-[#1E3129] px-6 py-4 flex justify-end gap-2">
          <button type="button" onClick={onClose} className="px-4 py-2 rounded-xl border border-[#DCE5DF] dark:border-[#243B31] text-xs font-semibold cursor-pointer">
            Batal
          </button>
          <button
            type="submit"
            disabled={saving}
            className="px-5 py-2 rounded-xl bg-[#BE185D] hover:bg-[#9D174D] text-white text-xs font-bold cursor-pointer disabled:opacity-60"
          >
            {saving ? 'Menyimpan...' : editBayi ? 'Simpan Perubahan Bayi' : 'Simpan Bayi Rawat Gabung'}
          </button>
        </div>
      </form>
    </div>
  );
}
