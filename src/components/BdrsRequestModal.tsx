import { FormEvent, useEffect, useMemo, useState } from 'react';
import { X } from 'lucide-react';
import type {
  BdrsBloodBag,
  BdrsComponentItem,
  BdrsRequest,
  BdrsRequestStatus,
  BloodGroup,
  DoctorMasterItem,
  RhesusType,
} from '../shared/types';
import {
  BDRS_DEFAULT_CROSSMATCH_TEMPLATE,
  BDRS_REQUEST_ROOMS,
  BDRS_REQUEST_STATUSES,
  BDRS_STAFF_LIST,
  BLOOD_GROUPS,
  daysUntilExpiry,
  getTodayIsoLocal,
  RHESUS_OPTIONS,
} from '../shared/bdrs';
import { formatDmy, normalizeIsoDate } from '../shared/dateUtils';
import { IndoDateInput } from './IndoDateInput';
import { apiFetch } from '../lib/api';

interface BdrsRequestModalProps {
  open: boolean;
  onClose: () => void;
  editRequest: BdrsRequest | null;
  bags: BdrsBloodBag[];
  components: BdrsComponentItem[];
  doctors: DoctorMasterItem[];
  staffNames: string[];
  defaultStaffName: string;
  onSaved: (message: string) => void;
  onToast: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

export function BdrsRequestModal({
  open,
  onClose,
  editRequest,
  bags,
  components,
  doctors,
  staffNames,
  defaultStaffName,
  onSaved,
  onToast,
}: BdrsRequestModalProps) {
  const [tglPermintaanDmy, setTglPermintaanDmy] = useState('');
  const [noRm, setNoRm] = useState('');
  const [namaPasien, setNamaPasien] = useState('');
  const [jenisKelamin, setJenisKelamin] = useState<'Laki-laki' | 'Perempuan'>('Perempuan');
  const [golDarah, setGolDarah] = useState<BloodGroup>('O');
  const [rhesus, setRhesus] = useState<RhesusType>('Positif (+)');
  const [komponen, setKomponen] = useState('PRC');
  const [jumlahKantong, setJumlahKantong] = useState(1);
  const [ruangan, setRuangan] = useState(BDRS_REQUEST_ROOMS[0]);
  const [dokterPengirim, setDokterPengirim] = useState('');
  const [diagnosa, setDiagnosa] = useState('');
  const [indikasiTransfusi, setIndikasiTransfusi] = useState('');
  const [hbPasien, setHbPasien] = useState('');
  const [petugasPemeriksa, setPetugasPemeriksa] = useState('');
  const [hasilCrossmatch, setHasilCrossmatch] = useState(BDRS_DEFAULT_CROSSMATCH_TEMPLATE);
  const [status, setStatus] = useState<BdrsRequestStatus>('Menunggu');
  const [selectedBagNos, setSelectedBagNos] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);

  const staffOptions = useMemo(() => {
    const merged = Array.from(new Set([...staffNames, ...BDRS_STAFF_LIST].filter(Boolean)));
    return merged;
  }, [staffNames]);

  useEffect(() => {
    if (!open) return;
    if (editRequest) {
      setTglPermintaanDmy(formatDmy(editRequest.tglPermintaan));
      setNoRm(editRequest.noRm);
      setNamaPasien(editRequest.namaPasien);
      setJenisKelamin(editRequest.jenisKelamin);
      setGolDarah(editRequest.golDarah);
      setRhesus(editRequest.rhesus);
      setKomponen(editRequest.komponen);
      setJumlahKantong(editRequest.jumlahKantong);
      setRuangan(editRequest.ruangan || BDRS_REQUEST_ROOMS[0]);
      setDokterPengirim(editRequest.dokterPengirim);
      setDiagnosa(editRequest.diagnosa);
      setIndikasiTransfusi(editRequest.indikasiTransfusi);
      setHbPasien(editRequest.hbPasien);
      setPetugasPemeriksa(editRequest.petugasPemeriksa || defaultStaffName);
      setHasilCrossmatch(editRequest.hasilCrossmatch || BDRS_DEFAULT_CROSSMATCH_TEMPLATE);
      setStatus(editRequest.status);
      setSelectedBagNos(
        editRequest.kantongDiberikan
          ? editRequest.kantongDiberikan.split(',').map((s) => s.trim()).filter(Boolean)
          : []
      );
    } else {
      setTglPermintaanDmy(formatDmy(getTodayIsoLocal()));
      setNoRm('');
      setNamaPasien('');
      setJenisKelamin('Perempuan');
      setGolDarah('O');
      setRhesus('Positif (+)');
      setKomponen('PRC');
      setJumlahKantong(1);
      setRuangan(BDRS_REQUEST_ROOMS[0]);
      setDokterPengirim(doctors[0]?.nama || '');
      setDiagnosa('');
      setIndikasiTransfusi('');
      setHbPasien('');
      setPetugasPemeriksa(defaultStaffName || staffOptions[0] || '');
      setHasilCrossmatch(BDRS_DEFAULT_CROSSMATCH_TEMPLATE);
      setStatus('Menunggu');
      setSelectedBagNos([]);
    }
  }, [open, editRequest, doctors, defaultStaffName, staffOptions]);

  const compatibleBags = useMemo(() => {
    const today = getTodayIsoLocal();
    return bags
      .filter((b) => {
        if (b.golDarah !== golDarah || b.rhesus !== rhesus) return false;
        if (String(b.komponen).toUpperCase() !== String(komponen).toUpperCase()) return false;
        if (editRequest && b.requestId === editRequest.id) return true;
        if (b.statusKantong !== 'Tersedia') return false;
        const diff = daysUntilExpiry(b.tglKadaluarsa, today);
        return diff !== null && diff >= 0;
      })
      .sort((a, b) => a.tglKadaluarsa.localeCompare(b.tglKadaluarsa));
  }, [bags, golDarah, rhesus, komponen, editRequest]);

  if (!open) return null;

  const toggleBag = (noKantong: string) => {
    setSelectedBagNos((prev) =>
      prev.includes(noKantong) ? prev.filter((x) => x !== noKantong) : [...prev, noKantong]
    );
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const isoDate = normalizeIsoDate(tglPermintaanDmy);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) {
      onToast('Format tanggal permintaan harus dd/mm/yyyy.', 'error');
      return;
    }
    if (!namaPasien.trim()) {
      onToast('Nama pasien wajib diisi.', 'error');
      return;
    }
    setSaving(true);
    try {
      const payload = {
        tglPermintaan: isoDate,
        noRm: noRm.trim(),
        namaPasien: namaPasien.trim(),
        jenisKelamin,
        golDarah,
        rhesus,
        komponen,
        jumlahKantong,
        ruangan,
        dokterPengirim,
        diagnosa: diagnosa.trim(),
        indikasiTransfusi: indikasiTransfusi.trim(),
        hbPasien: hbPasien.trim(),
        petugasPemeriksa,
        hasilCrossmatch: hasilCrossmatch.trim(),
        status,
        selectedBagNumbers:
          status === 'Dibatalkan' || status === 'Menunggu' ? [] : selectedBagNos,
      };
      const url = editRequest
        ? `/api/bdrs/requests/${encodeURIComponent(editRequest.id)}`
        : '/api/bdrs/requests';
      const res = await apiFetch<{ message?: string }>(url, {
        method: editRequest ? 'PUT' : 'POST',
        body: JSON.stringify(payload),
      });
      onSaved(res.message || 'Data permintaan darah berhasil disimpan.');
      onClose();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Gagal menyimpan permintaan darah.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const specialistDoctors = doctors.filter((d) => /sp\./i.test(d.nama) || /spesialis/i.test(d.spesialisasi));
  const gpDoctors = doctors.filter((d) => !specialistDoctors.includes(d));

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 backdrop-blur-[2px] p-3 md:p-6 overflow-y-auto">
      <div className="w-full max-w-3xl bg-white dark:bg-[#111D18] border border-[#DCE5DF] dark:border-[#243B31] rounded-2xl shadow-2xl overflow-hidden my-auto">
        <div className="px-5 py-4 border-b border-[#E2E9E5] dark:border-[#22362D] flex items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-[#0F1E17] dark:text-white">
              {editRequest ? `Ubah Permintaan · ${editRequest.id}` : 'Input Permintaan Darah & Crossmatch'}
            </h2>
            <p className="text-xs text-[#556B60] dark:text-[#98B2A5] mt-0.5">
              Pilih kantong manual atau biarkan kosong saat status Terpenuhi untuk alokasi otomatis FEFO.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup form permintaan"
            className="p-2 rounded-lg text-[#556B60] hover:bg-[#EDF3EF] dark:hover:bg-[#1A2C24]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4 max-h-[78vh] overflow-y-auto">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
            <div>
              <label className="block text-xs font-medium text-[#3A4F44] dark:text-[#B9CEC3] mb-1">
                Tanggal Permintaan
              </label>
              <IndoDateInput value={tglPermintaanDmy} onChange={setTglPermintaanDmy} />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#3A4F44] dark:text-[#B9CEC3] mb-1">
                No. Rekam Medis
              </label>
              <input
                value={noRm}
                onChange={(e) => setNoRm(e.target.value)}
                placeholder="RM-2026-00xxx"
                className="w-full px-3 py-2 text-sm font-mono bg-[#F6F9F7] dark:bg-[#16261F] border border-[#DCE5DF] dark:border-[#243B31] rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#3A4F44] dark:text-[#B9CEC3] mb-1">
                Jenis Kelamin
              </label>
              <select
                value={jenisKelamin}
                onChange={(e) => setJenisKelamin(e.target.value === 'Laki-laki' ? 'Laki-laki' : 'Perempuan')}
                className="w-full px-3 py-2 text-sm bg-[#F6F9F7] dark:bg-[#16261F] border border-[#DCE5DF] dark:border-[#243B31] rounded-lg"
              >
                <option value="Perempuan">Perempuan</option>
                <option value="Laki-laki">Laki-laki</option>
              </select>
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-[#3A4F44] dark:text-[#B9CEC3] mb-1">
                Nama Pasien
              </label>
              <input
                required
                value={namaPasien}
                onChange={(e) => setNamaPasien(e.target.value)}
                placeholder="Contoh: Ny. Ratna Sari Dewi"
                className="w-full px-3 py-2 text-sm bg-[#F6F9F7] dark:bg-[#16261F] border border-[#DCE5DF] dark:border-[#243B31] rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#3A4F44] dark:text-[#B9CEC3] mb-1">
                Kadar Hb (g/dL)
              </label>
              <input
                value={hbPasien}
                onChange={(e) => setHbPasien(e.target.value)}
                placeholder="Contoh: 6.8"
                className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-[#F6F9F7] dark:bg-[#16261F] border border-[#DCE5DF] dark:border-[#243B31] rounded-lg"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#3A4F44] dark:text-[#B9CEC3] mb-1">
                Golongan Darah
              </label>
              <select
                value={golDarah}
                onChange={(e) => {
                  setGolDarah(e.target.value as BloodGroup);
                  setSelectedBagNos([]);
                }}
                className="w-full px-3 py-2 text-sm font-semibold bg-[#F6F9F7] dark:bg-[#16261F] border border-[#DCE5DF] dark:border-[#243B31] rounded-lg"
              >
                {BLOOD_GROUPS.map((g) => (
                  <option key={g} value={g}>{g}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#3A4F44] dark:text-[#B9CEC3] mb-1">
                Rhesus
              </label>
              <select
                value={rhesus}
                onChange={(e) => {
                  setRhesus(e.target.value as RhesusType);
                  setSelectedBagNos([]);
                }}
                className="w-full px-3 py-2 text-sm bg-[#F6F9F7] dark:bg-[#16261F] border border-[#DCE5DF] dark:border-[#243B31] rounded-lg"
              >
                {RHESUS_OPTIONS.map((r) => (
                  <option key={r} value={r}>{r}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#3A4F44] dark:text-[#B9CEC3] mb-1">
                Komponen Darah
              </label>
              <select
                value={komponen}
                onChange={(e) => {
                  setKomponen(e.target.value);
                  setSelectedBagNos([]);
                }}
                className="w-full px-3 py-2 text-sm bg-[#F6F9F7] dark:bg-[#16261F] border border-[#DCE5DF] dark:border-[#243B31] rounded-lg"
              >
                {components.map((c) => (
                  <option key={c.kode} value={c.kode}>{c.kode} — {c.nama}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#3A4F44] dark:text-[#B9CEC3] mb-1">
                Jumlah Kantong
              </label>
              <input
                type="number"
                min={1}
                max={20}
                value={jumlahKantong}
                onChange={(e) => setJumlahKantong(Math.max(1, Number(e.target.value) || 1))}
                className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-[#F6F9F7] dark:bg-[#16261F] border border-[#DCE5DF] dark:border-[#243B31] rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#3A4F44] dark:text-[#B9CEC3] mb-1">
                Ruangan Peminta
              </label>
              <select
                value={ruangan}
                onChange={(e) => setRuangan(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-[#F6F9F7] dark:bg-[#16261F] border border-[#DCE5DF] dark:border-[#243B31] rounded-lg"
              >
                {BDRS_REQUEST_ROOMS.map((r) => (
                  <option key={r} value={r}>{r}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#3A4F44] dark:text-[#B9CEC3] mb-1">
                Dokter Pengirim (DPJP)
              </label>
              <select
                value={dokterPengirim}
                onChange={(e) => setDokterPengirim(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-[#F6F9F7] dark:bg-[#16261F] border border-[#DCE5DF] dark:border-[#243B31] rounded-lg"
              >
                <option value="">-- Pilih Dokter --</option>
                {specialistDoctors.length > 0 && (
                  <optgroup label="Dokter Spesialis">
                    {specialistDoctors.map((d) => (
                      <option key={d.id} value={d.nama}>{d.nama}</option>
                    ))}
                  </optgroup>
                )}
                {gpDoctors.length > 0 && (
                  <optgroup label="Dokter IGD / Umum">
                    {gpDoctors.map((d) => (
                      <option key={d.id} value={d.nama}>{d.nama}</option>
                    ))}
                  </optgroup>
                )}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#3A4F44] dark:text-[#B9CEC3] mb-1">
                Petugas Pemeriksa
              </label>
              <select
                value={petugasPemeriksa}
                onChange={(e) => setPetugasPemeriksa(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-[#F6F9F7] dark:bg-[#16261F] border border-[#DCE5DF] dark:border-[#243B31] rounded-lg"
              >
                {staffOptions.map((n) => (
                  <option key={n} value={n}>{n}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#3A4F44] dark:text-[#B9CEC3] mb-1">
                Status Permintaan
              </label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as BdrsRequestStatus)}
                className="w-full px-3 py-2 text-sm font-medium bg-[#F6F9F7] dark:bg-[#16261F] border border-[#DCE5DF] dark:border-[#243B31] rounded-lg"
              >
                {BDRS_REQUEST_STATUSES.map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#3A4F44] dark:text-[#B9CEC3] mb-1">
                Diagnosa
              </label>
              <input
                value={diagnosa}
                onChange={(e) => setDiagnosa(e.target.value)}
                placeholder="Contoh: HPP ec Atonia Uteri"
                className="w-full px-3 py-2 text-sm bg-[#F6F9F7] dark:bg-[#16261F] border border-[#DCE5DF] dark:border-[#243B31] rounded-lg"
              />
            </div>

            <div className="sm:col-span-3">
              <label className="block text-xs font-medium text-[#3A4F44] dark:text-[#B9CEC3] mb-1">
                Indikasi Transfusi
              </label>
              <input
                value={indikasiTransfusi}
                onChange={(e) => setIndikasiTransfusi(e.target.value)}
                placeholder="Contoh: Anemia Gravis Hb 5.4 g/dL / Syok Hipovolemik"
                className="w-full px-3 py-2 text-sm bg-[#F6F9F7] dark:bg-[#16261F] border border-[#DCE5DF] dark:border-[#243B31] rounded-lg"
              />
            </div>

            <div className="sm:col-span-3">
              <label className="block text-xs font-medium text-[#3A4F44] dark:text-[#B9CEC3] mb-1">
                Hasil Uji Silang Serasi (Crossmatch)
              </label>
              <input
                value={hasilCrossmatch}
                onChange={(e) => setHasilCrossmatch(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono bg-[#F6F9F7] dark:bg-[#16261F] border border-[#DCE5DF] dark:border-[#243B31] rounded-lg"
              />
            </div>
          </div>

          {status !== 'Dibatalkan' && status !== 'Menunggu' && (
            <div className="pt-3 border-t border-[#E2E9E5] dark:border-[#22362D]">
              <div className="flex items-center justify-between mb-2">
                <p className="text-xs font-semibold text-[#0F1E17] dark:text-white">
                  Pemilihan Kantong Kompatibel (urut FEFO)
                </p>
                <span className="text-xs font-mono tabular-nums text-[#556B60] dark:text-[#98B2A5]">
                  Terpilih {selectedBagNos.length} / {jumlahKantong} · Tersedia {compatibleBags.length}
                </span>
              </div>
              {compatibleBags.length === 0 ? (
                <p className="text-xs text-rose-700 dark:text-rose-300 bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900 rounded-lg px-3 py-2">
                  Belum ada kantong {golDarah} {rhesus} ({komponen}) yang tersedia dan belum kadaluarsa.
                </p>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2 max-h-40 overflow-y-auto">
                  {compatibleBags.map((bag) => {
                    const checked = selectedBagNos.includes(bag.noKantong);
                    const sisa = daysUntilExpiry(bag.tglKadaluarsa) ?? 0;
                    return (
                      <button
                        key={bag.id}
                        type="button"
                        onClick={() => toggleBag(bag.noKantong)}
                        className={`text-left px-3 py-2 rounded-lg border text-xs transition-colors ${
                          checked
                            ? 'bg-[#E6F4EC] dark:bg-[#173A2B] border-[#15803D] text-[#064E3B] dark:text-emerald-200'
                            : 'bg-[#F6F9F7] dark:bg-[#16261F] border-[#DCE5DF] dark:border-[#243B31] text-[#3A4F44] dark:text-[#C5D8CE] hover:border-[#15803D]/50'
                        }`}
                      >
                        <div className="font-mono font-semibold">{bag.noKantong}</div>
                        <div className="text-[11px] opacity-80 tabular-nums mt-0.5">
                          Exp {formatDmy(bag.tglKadaluarsa)} · H-{sisa}
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          <div className="pt-4 border-t border-[#E2E9E5] dark:border-[#22362D] flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-medium rounded-lg border border-[#DCE5DF] dark:border-[#243B31] text-[#3A4F44] dark:text-[#C5D8CE] hover:bg-[#EDF3EF] dark:hover:bg-[#1A2C24]"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2 text-xs font-semibold text-white bg-[#064E3B] hover:bg-[#15803D] disabled:opacity-60 rounded-lg transition-colors"
            >
              {saving ? 'Menyimpan...' : editRequest ? 'Simpan Perubahan' : 'Simpan Permintaan'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
