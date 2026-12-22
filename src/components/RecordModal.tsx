import { FormEvent, useEffect, useMemo, useState } from 'react';
import { Sparkles, X } from 'lucide-react';
import {
  AiExtractedRecord,
  CrossUnitReferral,
  MasterDataBundle,
  PriorityLevel,
  ServiceRecord,
  ShiftCode,
  UnitCode,
} from '../shared/types';
import { HOSPITAL_UNITS, UNIT_MAP } from '../shared/unitsData';
import { detectActiveShift, formatDmy, normalizeIsoDate } from '../shared/dateUtils';
import { apiFetch } from '../lib/api';
import { IndoDateInput } from './IndoDateInput';
import { Time24Input } from './Time24Input';
import {
  BDRS_REQUEST_STATUSES,
  BLOOD_COMPONENT_CODES,
  BLOOD_GROUPS,
  formatBdrsRecordSummary,
  RHESUS_OPTIONS,
} from '../shared/bdrs';
import type { BdrsRequestStatus, BloodGroup, RhesusType } from '../shared/types';
import { IcdAutocomplete } from './IcdAutocomplete';
import { applyIcdTagToText, parseIcdTagFromText } from '../lib/icdCatalog';
import { UNIT_RECORD_PMKP_CHECKS } from '../shared/pmkp';

interface RecordModalProps {
  open: boolean;
  onClose: () => void;
  onSaved: (record: ServiceRecord, isEdit: boolean) => void;
  master: MasterDataBundle;
  defaultUnit: UnitCode;
  canChooseUnit: boolean;
  defaultStaffName: string;
  editRecord?: ServiceRecord | null;
  fromReferral?: CrossUnitReferral | null;
  initialOpenAi?: boolean;
  onOpenSimrsImport?: () => void;
  onToast: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

export function RecordModal({
  open,
  onClose,
  onSaved,
  master,
  defaultUnit,
  canChooseUnit,
  defaultStaffName,
  editRecord,
  fromReferral,
  initialOpenAi = false,
  onOpenSimrsImport,
  onToast,
}: RecordModalProps) {
  const [unitCode, setUnitCode] = useState<UnitCode>(defaultUnit);
  const [tanggalDmy, setTanggalDmy] = useState('');
  const [sif, setSif] = useState<ShiftCode>('SIF 1');
  const [petugas, setPetugas] = useState('');
  const [dpjp, setDpjp] = useState('');
  const [noRm, setNoRm] = useState('');
  const [namaPasien, setNamaPasien] = useState('');
  const [tglLahirDmy, setTglLahirDmy] = useState('15/01/1985');
  const [jenisKelamin, setJenisKelamin] = useState<'Laki-laki' | 'Perempuan'>('Laki-laki');
  const [asalPasien, setAsalPasien] = useState('IGD');
  const [jenisJaminan, setJenisJaminan] = useState('BPJS Kesehatan');
  const [jenisPemeriksaan, setJenisPemeriksaan] = useState('');
  const [modalitas, setModalitas] = useState('');
  const [prioritas, setPrioritas] = useState<PriorityLevel>('Normal');
  const [jumlahEkspose, setJumlahEkspose] = useState(1);
  const [dosisMgy, setDosisMgy] = useState(0.32);
  const [statusFilm, setStatusFilm] = useState<ServiceRecord['statusFilm']>('Tanpa Film (Digital)');
  const [ukuranFilm, setUkuranFilm] = useState('11 x 14');
  const [jmlFilmTerpakai, setJmlFilmTerpakai] = useState(1);
  const [jmlFilmDitolak, setJmlFilmDitolak] = useState(1);
  const [alasanReject, setAlasanReject] = useState('Posisi');
  const [waktuDaftar, setWaktuDaftar] = useState('08:00');
  const [waktuFotoSelesai, setWaktuFotoSelesai] = useState('08:15');
  const [waktuEkspertise, setWaktuEkspertise] = useState('');
  const [catatanKlinis, setCatatanKlinis] = useState('');
  const [nilaiTambahan, setNilaiTambahan] = useState('');
  const [bdrsGol, setBdrsGol] = useState<BloodGroup>('O');
  const [bdrsRhesus, setBdrsRhesus] = useState<RhesusType>('Positif (+)');
  const [bdrsKomp, setBdrsKomp] = useState<string>('PRC');
  const [bdrsQty, setBdrsQty] = useState<number>(1);
  const [bdrsHb, setBdrsHb] = useState('');
  const [bdrsStatus, setBdrsStatus] = useState<BdrsRequestStatus>('Menunggu');
  const [showDropdown, setShowDropdown] = useState(false);
  const [selectedIcd10, setSelectedIcd10] = useState<{ code: string; display: string } | null>(null);
  const [selectedIcd9, setSelectedIcd9] = useState<{ code: string; display: string } | null>(null);
  const [pmkpChecks, setPmkpChecks] = useState<Record<string, boolean>>({});

  const [showAiBox, setShowAiBox] = useState(initialOpenAi);
  const [aiNote, setAiNote] = useState('');
  const [aiLoading, setAiLoading] = useState(false);
  const [aiHint, setAiHint] = useState('');
  const [saving, setSaving] = useState(false);

  const unitDef = UNIT_MAP[unitCode];

  const unitExams = useMemo(
    () => master.pemeriksaan.filter((e) => e.unitCode === unitCode && e.statusAktif),
    [master.pemeriksaan, unitCode]
  );

  const unitStaff = useMemo(() => {
    const list = master.staffList.filter((s) => s.unitCode === unitCode && s.statusAktif).map((s) => s.nama);
    return list.length > 0 ? list : unitDef.defaultStaff;
  }, [master.staffList, unitCode, unitDef]);

  const unitModalityGroups = useMemo(() => {
    const active = master.modalitasList.filter((x) => x.unitCode === unitCode && x.statusAktif);
    if (active.length > 0) {
      const grouped = new Map<string, string[]>();
      for (const item of active) {
        const key = item.ruangan || unitDef.shortName;
        const arr = grouped.get(key) || [];
        arr.push(item.nama);
        grouped.set(key, arr);
      }
      return Array.from(grouped.entries()).map(([label, items]) => ({ label, items }));
    }
    return [{ label: unitDef.shortName, items: unitDef.defaultLocations }];
  }, [master.modalitasList, unitCode, unitDef]);

  const unitModalities = useMemo(
    () => unitModalityGroups.flatMap((g) => g.items),
    [unitModalityGroups]
  );

  useEffect(() => {
    if (!open) return;
    const now = new Date();
    const todayIso = now.toISOString().slice(0, 10);
    const hhmm = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
    setShowAiBox(initialOpenAi);
    setAiHint('');
    setAiNote('');

    if (editRecord) {
      setUnitCode(editRecord.unitCode);
      setTanggalDmy(formatDmy(editRecord.tanggalMasuk));
      setSif(editRecord.sif);
      setPetugas(editRecord.petugas);
      setDpjp(editRecord.dpjp);
      setNoRm(editRecord.noRm);
      setNamaPasien(editRecord.namaPasien);
      setTglLahirDmy(formatDmy(editRecord.tanggalLahir));
      setJenisKelamin(editRecord.jenisKelamin);
      setAsalPasien(editRecord.asalPasien);
      setJenisJaminan(editRecord.jenisJaminan);
      setJenisPemeriksaan(editRecord.jenisPemeriksaan);
      setModalitas(editRecord.modalitas);
      setPrioritas(editRecord.prioritas);
      setJumlahEkspose(editRecord.jumlahEkspose);
      setDosisMgy(editRecord.dosisMgy);
      setStatusFilm(editRecord.statusFilm);
      setUkuranFilm(editRecord.ukuranFilm === 'Tidak Cetak' ? '11 x 14' : editRecord.ukuranFilm);
      setJmlFilmTerpakai(editRecord.jmlFilmTerpakai || 1);
      setJmlFilmDitolak(editRecord.jmlFilmDitolak || 1);
      setAlasanReject(editRecord.alasanReject || 'Posisi');
      setWaktuDaftar(editRecord.waktuDaftar);
      setWaktuFotoSelesai(editRecord.waktuFotoSelesai);
      setWaktuEkspertise(editRecord.waktuEkspertise);
      setCatatanKlinis(editRecord.catatanKlinis || '');
      setNilaiTambahan(editRecord.nilaiTambahan || '');
      const parsed10 = parseIcdTagFromText('icd10', editRecord.catatanKlinis || '');
      setSelectedIcd10(parsed10 ? { code: parsed10.code, display: parsed10.display } : null);
      const parsed9 = parseIcdTagFromText('icd9', editRecord.nilaiTambahan || '');
      setSelectedIcd9(
        parsed9 && (editRecord.unitCode === 'RM' || editRecord.unitCode === 'IBS')
          ? { code: parsed9.code, display: parsed9.display }
          : null
      );
      setPmkpChecks(editRecord.pmkpChecks ? { ...editRecord.pmkpChecks } : {});
    } else if (fromReferral) {
      setUnitCode(fromReferral.toUnit);
      setTanggalDmy(formatDmy(todayIso));
      setSif(detectActiveShift(now));
      setPetugas(defaultStaffName);
      setDpjp(fromReferral.dpjp);
      setNoRm(fromReferral.noRm);
      setNamaPasien(fromReferral.namaPasien);
      setTglLahirDmy('15/01/1985');
      setJenisKelamin('Laki-laki');
      setAsalPasien(UNIT_MAP[fromReferral.fromUnit]?.shortName === 'Rawat Inap' ? 'Rawat Inap' : fromReferral.fromUnit === 'IGD' ? 'IGD' : 'Rawat Jalan');
      setJenisJaminan('BPJS Kesehatan');
      setJenisPemeriksaan(fromReferral.tindakanDiminta);
      setModalitas(UNIT_MAP[fromReferral.toUnit].defaultLocations[0] || '');
      setPrioritas(fromReferral.prioritas);
      setWaktuDaftar(hhmm);
      setWaktuFotoSelesai(hhmm);
      setWaktuEkspertise('');
      setCatatanKlinis(fromReferral.catatanKlinis);
      setNilaiTambahan('');
      const ref10 = parseIcdTagFromText('icd10', fromReferral.catatanKlinis || '');
      setSelectedIcd10(ref10 ? { code: ref10.code, display: ref10.display } : null);
      setSelectedIcd9(null);
      setStatusFilm('Tanpa Film (Digital)');
      setPmkpChecks({});
    } else {
      const targetUnit = defaultUnit;
      setUnitCode(targetUnit);
      setTanggalDmy(formatDmy(todayIso));
      setSif(detectActiveShift(now));
      setPetugas(defaultStaffName);
      setDpjp(master.dokterList[0]?.nama || '');
      setNoRm('');
      setNamaPasien('');
      setTglLahirDmy('15/01/1985');
      setJenisKelamin('Laki-laki');
      setAsalPasien(master.asalPasien[0] || 'IGD');
      setJenisJaminan(master.jaminan[0] || 'BPJS Kesehatan');
      setJenisPemeriksaan('');
      setModalitas(UNIT_MAP[targetUnit].defaultLocations[0] || '');
      setPrioritas('Normal');
      setJumlahEkspose(1);
      setDosisMgy(0.32);
      setStatusFilm('Tanpa Film (Digital)');
      setWaktuDaftar(hhmm);
      setWaktuFotoSelesai(hhmm);
      setWaktuEkspertise('');
      setCatatanKlinis('');
      setNilaiTambahan('');
      setSelectedIcd10(null);
      setSelectedIcd9(null);
      setPmkpChecks({});
    }
  }, [open, editRecord, fromReferral, defaultUnit, defaultStaffName, initialOpenAi, master]);

  if (!open) return null;

  const filteredExams = unitExams
    .filter((e) => {
      const q = jenisPemeriksaan.trim().toLowerCase();
      return !q || e.nama.toLowerCase().includes(q) || e.modalitas.toLowerCase().includes(q);
    })
    .slice(0, 35);

  const handleAiExtract = async () => {
    if (aiNote.trim().length < 6) {
      onToast('Tempelkan catatan klinis atau rujukan terlebih dahulu.', 'error');
      return;
    }
    setAiLoading(true);
    setAiHint('');
    try {
      const res = await apiFetch<{ extracted: AiExtractedRecord }>('/api/ai/extract-record', {
        method: 'POST',
        body: JSON.stringify({ noteText: aiNote.trim(), unitCode }),
      });
      const ex = res.extracted;
      if (ex.noRm) setNoRm(ex.noRm);
      if (ex.namaPasien) setNamaPasien(ex.namaPasien);
      if (ex.tanggalLahir && /^\d{4}-\d{2}-\d{2}$/.test(ex.tanggalLahir)) {
        setTglLahirDmy(formatDmy(ex.tanggalLahir));
      }
      if (ex.jenisKelamin) setJenisKelamin(ex.jenisKelamin);
      if (ex.asalPasien && master.asalPasien.includes(ex.asalPasien)) setAsalPasien(ex.asalPasien);
      if (ex.jenisJaminan && master.jaminan.includes(ex.jenisJaminan)) setJenisJaminan(ex.jenisJaminan);
      if (ex.dpjp) setDpjp(ex.dpjp);
      if (ex.jenisPemeriksaan) setJenisPemeriksaan(ex.jenisPemeriksaan);
      if (ex.modalitas) setModalitas(ex.modalitas);
      if (ex.prioritas) setPrioritas(ex.prioritas);
      if (ex.catatanKlinis) setCatatanKlinis(ex.catatanKlinis);
      setAiHint(ex.confidenceNote || 'Data berhasil diekstrak. Mohon periksa kembali sebelum menyimpan.');
      onToast('Form berhasil diisi otomatis oleh AI.');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Ekstraksi AI gagal.', 'error');
    } finally {
      setAiLoading(false);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const tglIso = normalizeIsoDate(tanggalDmy);
    const tlIso = normalizeIsoDate(tglLahirDmy);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(tglIso) || !/^\d{4}-\d{2}-\d{2}$/.test(tlIso)) {
      onToast('Format tanggal harus dd/mm/yyyy (contoh: 18/12/2026).', 'error');
      return;
    }
    const foundExam = unitExams.find((x) => x.nama === jenisPemeriksaan.trim());
    setSaving(true);
    try {
      const body = {
        unitCode,
        tanggalMasuk: tglIso,
        sif,
        petugas,
        dpjp,
        noRm: noRm.trim(),
        namaPasien: namaPasien.trim(),
        tanggalLahir: tlIso,
        jenisKelamin,
        asalPasien,
        jenisJaminan,
        jenisPemeriksaan: jenisPemeriksaan.trim(),
        modalitas: modalitas || unitModalities[0] || '',
        prioritas,
        isThorax: unitCode === 'RAD' && (foundExam?.isThorax || jenisPemeriksaan.toLowerCase().includes('thorax')),
        jumlahEkspose,
        dosisMgy,
        statusFilm,
        ukuranFilm,
        jmlFilmTerpakai,
        jmlFilmDitolak,
        alasanReject,
        waktuDaftar,
        waktuFotoSelesai,
        waktuEkspertise,
        catatanKlinis,
        nilaiTambahan:
          unitCode === 'BDR'
            ? nilaiTambahan.trim() ||
              formatBdrsRecordSummary({
                golDarah: bdrsGol,
                rhesus: bdrsRhesus,
                komponen: bdrsKomp,
                jumlahKantong: bdrsQty,
                hbPasien: bdrsHb,
                status: bdrsStatus,
              })
            : nilaiTambahan,
        referralId: fromReferral?.id,
        pmkpChecks: Object.keys(pmkpChecks).length > 0 ? pmkpChecks : undefined,
      };
      if (editRecord) {
        const res = await apiFetch<{ record: ServiceRecord }>(`/api/records/${editRecord.id}`, {
          method: 'PUT',
          body: JSON.stringify(body),
        });
        onSaved(res.record, true);
      } else {
        const res = await apiFetch<{ record: ServiceRecord }>('/api/records', {
          method: 'POST',
          body: JSON.stringify(body),
        });
        onSaved(res.record, false);
      }
      onClose();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Gagal menyimpan data.', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-3 overflow-y-auto">
      <div className="bg-white dark:bg-[#111D18] border border-[#DCE5DF] dark:border-[#243B31] rounded-[28px] w-full max-w-3xl my-auto max-h-[92vh] flex flex-col overflow-hidden shadow-xl">
        <div className="px-6 py-4 border-b border-[#E2E9E5] dark:border-[#22362D] flex items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-bold text-[#0F1E17] dark:text-white">
              {editRecord
                ? `Edit Data · ${editRecord.id}`
                : fromReferral
                  ? `Proses Rujukan ${fromReferral.id} → ${unitDef.shortName}`
                  : `Input Layanan Baru · ${unitDef.shortName}`}
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {unitDef.description}
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setShowAiBox((v) => !v)}
              className={`px-3 py-1.5 text-xs font-semibold rounded-xl inline-flex items-center gap-1.5 border transition-colors whitespace-nowrap ${
                showAiBox
                  ? 'bg-[#15803D] text-white border-[#15803D]'
                  : 'border-[#15803D] text-[#15803D] dark:text-emerald-400 dark:border-emerald-500/60 hover:bg-emerald-50 dark:hover:bg-emerald-950/30'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Input AI</span>
            </button>
            {!editRecord && onOpenSimrsImport && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenSimrsImport();
                }}
                className="hidden sm:inline-flex px-3 py-1.5 text-xs font-semibold rounded-xl items-center gap-1.5 border border-[#DCE5DF] dark:border-[#243B31] text-[#0F1E17] dark:text-white hover:border-[#15803D] hover:text-[#15803D] dark:hover:text-[#34D399] transition-colors whitespace-nowrap cursor-pointer"
              >
                Impor SIMRS
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="p-2 text-slate-400 hover:text-slate-700 dark:hover:text-white"
              aria-label="Tutup"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-6 space-y-5">
          {/* AI Extraction Box */}
          {showAiBox && (
            <div className="rounded-2xl bg-[#F0F7F2] dark:bg-[#162B21] border border-[#BBDFC7] dark:border-[#284B39] p-4 space-y-3">
              <div className="flex items-center justify-between">
                <div className="text-xs font-bold text-[#0F5132] dark:text-emerald-300">
                  Ekstraksi Otomatis dari Teks Catatan / Rujukan Pasien
                </div>
                <span className="text-[11px] text-slate-500 dark:text-slate-400">Didukung AI Server-Side</span>
              </div>
              <textarea
                rows={3}
                value={aiNote}
                onChange={(e) => setAiNote(e.target.value)}
                placeholder="Contoh: Pasien Tn. Rahmat, RM 00-24-99-12, laki-laki, lahir 1972-05-10 dari IGD BPJS. Mohon foto Portable Thorax Cito curiga pneumonia, dr. Rury Sp.PD."
                className="w-full px-3.5 py-2 text-xs bg-white dark:bg-[#111D18] border border-[#DCE5DF] dark:border-[#243B31] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#15803D]/25"
              />
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-[11px] text-[#0F5132] dark:text-emerald-300">
                  {aiHint || 'Tempel catatan dokter lalu klik Isi Otomatis untuk mengisi seluruh kolom form.'}
                </div>
                <button
                  type="button"
                  disabled={aiLoading}
                  onClick={handleAiExtract}
                  className="px-4 py-2 text-xs font-semibold bg-[#15803D] hover:bg-[#166534] disabled:opacity-60 text-white rounded-xl inline-flex items-center gap-1.5 whitespace-nowrap"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>{aiLoading ? 'Menganalisis...' : 'Isi Otomatis dengan AI'}</span>
                </button>
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
            {canChooseUnit && !editRecord && !fromReferral && (
              <div className="sm:col-span-3">
                <label className="block text-xs font-semibold mb-1">Unit Layanan Tujuan</label>
                <select
                  value={unitCode}
                  onChange={(e) => {
                    const next = e.target.value as UnitCode;
                    setUnitCode(next);
                    setJenisPemeriksaan('');
                    setModalitas(UNIT_MAP[next].defaultLocations[0] || '');
                    if (next !== 'RM' && next !== 'IBS') {
                      setSelectedIcd9(null);
                      setNilaiTambahan((prev) => applyIcdTagToText('icd9', prev, null));
                    }
                    setPmkpChecks({});
                  }}
                  className="w-full px-3.5 py-2 text-sm bg-[#F3F6F4] dark:bg-[#16261F] border border-[#DCE5DF] dark:border-[#243B31] rounded-xl"
                >
                  {HOSPITAL_UNITS.map((u) => (
                    <option key={u.code} value={u.code}>
                      {u.category} · {u.name}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold mb-1">Tanggal Masuk (dd/mm/yyyy)</label>
              <IndoDateInput value={tanggalDmy} onChange={setTanggalDmy} required />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Shift (SIF)</label>
              <select
                value={sif}
                onChange={(e) => setSif(e.target.value as ShiftCode)}
                className="w-full px-3 py-2 text-sm bg-[#F3F6F4] dark:bg-[#16261F] border border-[#DCE5DF] dark:border-[#243B31] rounded-xl"
              >
                <option value="SIF 1">SIF 1 (07:00–14:00)</option>
                <option value="SIF 2">SIF 2 (14:00–21:00)</option>
                <option value="SIF 3">SIF 3 (21:00–07:00)</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Prioritas</label>
              <select
                value={prioritas}
                onChange={(e) => setPrioritas(e.target.value as PriorityLevel)}
                className="w-full px-3 py-2 text-sm bg-[#F3F6F4] dark:bg-[#16261F] border border-[#DCE5DF] dark:border-[#243B31] rounded-xl"
              >
                <option value="Normal">Normal</option>
                <option value="Cito">Cito</option>
                <option value="Kritis">Kritis</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1">No. Rekam Medis *</label>
              <input
                required
                value={noRm}
                onChange={(e) => setNoRm(e.target.value)}
                placeholder="00-24-XX-XX"
                className="w-full px-3.5 py-2 text-sm font-mono bg-[#F3F6F4] dark:bg-[#16261F] border border-[#DCE5DF] dark:border-[#243B31] rounded-xl"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold mb-1">Nama Lengkap Pasien *</label>
              <input
                required
                value={namaPasien}
                onChange={(e) => setNamaPasien(e.target.value)}
                placeholder="Nama sesuai berkas RM"
                className="w-full px-3.5 py-2 text-sm bg-[#F3F6F4] dark:bg-[#16261F] border border-[#DCE5DF] dark:border-[#243B31] rounded-xl"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1">Tanggal Lahir (dd/mm/yyyy)</label>
              <IndoDateInput value={tglLahirDmy} onChange={setTglLahirDmy} required />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Jenis Kelamin</label>
              <select
                value={jenisKelamin}
                onChange={(e) => setJenisKelamin(e.target.value as 'Laki-laki' | 'Perempuan')}
                className="w-full px-3 py-2 text-sm bg-[#F3F6F4] dark:bg-[#16261F] border border-[#DCE5DF] dark:border-[#243B31] rounded-xl"
              >
                <option value="Laki-laki">Laki-laki</option>
                <option value="Perempuan">Perempuan</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Asal Pasien</label>
              <select
                value={asalPasien}
                onChange={(e) => setAsalPasien(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-[#F3F6F4] dark:bg-[#16261F] border border-[#DCE5DF] dark:border-[#243B31] rounded-xl"
              >
                {master.asalPasien.map((a) => (
                  <option key={a} value={a}>{a}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1">Jenis Jaminan</label>
              <select
                value={jenisJaminan}
                onChange={(e) => setJenisJaminan(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-[#F3F6F4] dark:bg-[#16261F] border border-[#DCE5DF] dark:border-[#243B31] rounded-xl"
              >
                {master.jaminan.map((j) => (
                  <option key={j} value={j}>{j}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Dokter DPJP</label>
              <select
                value={dpjp}
                onChange={(e) => setDpjp(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-[#F3F6F4] dark:bg-[#16261F] border border-[#DCE5DF] dark:border-[#243B31] rounded-xl"
              >
                <optgroup label="Dokter Spesialis">
                  {master.dokterList
                    .filter((d) => !d.spesialisasi.toLowerCase().includes('umum') && !d.spesialisasi.toLowerCase().includes('igd'))
                    .map((d) => (
                      <option key={d.id} value={d.nama}>
                        {d.nama}{d.spesialisasi ? ` — ${d.spesialisasi}` : ''}
                      </option>
                    ))}
                </optgroup>
                <optgroup label="Dokter IGD / Umum (GP)">
                  {master.dokterList
                    .filter((d) => d.spesialisasi.toLowerCase().includes('umum') || d.spesialisasi.toLowerCase().includes('igd'))
                    .map((d) => (
                      <option key={d.id} value={d.nama}>{d.nama}</option>
                    ))}
                </optgroup>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Petugas Pelaksana</label>
              <select
                value={petugas}
                onChange={(e) => setPetugas(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-[#F3F6F4] dark:bg-[#16261F] border border-[#DCE5DF] dark:border-[#243B31] rounded-xl"
              >
                {unitStaff.map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
                {!unitStaff.includes(defaultStaffName) && (
                  <option value={defaultStaffName}>{defaultStaffName}</option>
                )}
              </select>
            </div>

            {/* Searchable Master Exam Picker */}
            <div className="sm:col-span-2 relative">
              <label className="block text-xs font-semibold mb-1">
                Jenis Pemeriksaan / Tindakan ({unitExams.length} Master) *
              </label>
              <input
                required
                autoComplete="off"
                value={jenisPemeriksaan}
                onFocus={() => setShowDropdown(true)}
                onBlur={() => setTimeout(() => setShowDropdown(false), 160)}
                onChange={(e) => {
                  setJenisPemeriksaan(e.target.value);
                  setShowDropdown(true);
                }}
                placeholder={unitCode === 'RAD' ? 'Ketik misal: thorax, ct-scan, usg...' : 'Pilih atau ketik tindakan unit...'}
                className="w-full px-3.5 py-2 text-sm bg-[#F3F6F4] dark:bg-[#16261F] border border-[#DCE5DF] dark:border-[#243B31] rounded-xl"
              />
              {showDropdown && (
                <div className="absolute left-0 right-0 top-full mt-1 bg-white dark:bg-[#111D18] border border-[#DCE5DF] dark:border-[#243B31] rounded-2xl shadow-xl max-h-52 overflow-y-auto z-50">
                  {filteredExams.length > 0 ? (
                    filteredExams.map((ex) => (
                      <button
                        key={ex.kode}
                        type="button"
                        onMouseDown={() => {
                          setJenisPemeriksaan(ex.nama);
                          setModalitas(ex.modalitas);
                          setShowDropdown(false);
                        }}
                        className="w-full text-left px-3.5 py-2 hover:bg-emerald-50 dark:hover:bg-[#1A2E25] border-b border-[#E2E9E5] dark:border-[#22362D] last:border-b-0 text-xs"
                      >
                        <div className="font-semibold text-[#0F1E17] dark:text-white">{ex.nama}</div>
                        <div className="text-[11px] text-slate-500">
                          {ex.modalitas}
                          {ex.isThorax ? ' · Indikator Mutu Thorax' : ''}
                        </div>
                      </button>
                    ))
                  ) : (
                    <div className="p-3 text-xs text-slate-400">Tidak ada yang cocok, input manual tetap diperbolehkan.</div>
                  )}
                </div>
              )}
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1">
                {unitCode === 'RAD'
                  ? 'Modalitas'
                  : unitCode === 'RI'
                    ? `Kamar / Tempat Tidur (${unitModalities.length} Bed)`
                    : 'Ruang / Lokasi'}
              </label>
              <select
                value={modalitas}
                onChange={(e) => setModalitas(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-[#F3F6F4] dark:bg-[#16261F] border border-[#DCE5DF] dark:border-[#243B31] rounded-xl"
              >
                {unitModalityGroups.length > 1
                  ? unitModalityGroups.map((group) => (
                      <optgroup key={group.label} label={group.label}>
                        {group.items.map((m) => (
                          <option key={m} value={m}>{m}</option>
                        ))}
                      </optgroup>
                    ))
                  : unitModalities.map((m) => (
                      <option key={m} value={m}>{m}</option>
                    ))}
              </select>
            </div>

            {/* Radiology-Specific Exposure, Dose & Film/Reject Controls */}
            {unitCode === 'RAD' && (
              <>
                <div>
                  <label className="block text-xs font-semibold mb-1">Jumlah Ekspose</label>
                  <input
                    type="number"
                    min={1}
                    value={jumlahEkspose}
                    onChange={(e) => setJumlahEkspose(Math.max(1, Number(e.target.value)))}
                    className="w-full px-3 py-2 text-sm font-mono bg-[#F3F6F4] dark:bg-[#16261F] border border-[#DCE5DF] dark:border-[#243B31] rounded-xl"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Dosis (mGy)</label>
                  <input
                    type="number"
                    step="0.01"
                    min={0}
                    value={dosisMgy}
                    onChange={(e) => setDosisMgy(Math.max(0, Number(e.target.value)))}
                    className="w-full px-3 py-2 text-sm font-mono bg-[#F3F6F4] dark:bg-[#16261F] border border-[#DCE5DF] dark:border-[#243B31] rounded-xl"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Status Film</label>
                  <select
                    value={statusFilm}
                    onChange={(e) => setStatusFilm(e.target.value as ServiceRecord['statusFilm'])}
                    className="w-full px-3 py-2 text-sm bg-[#F3F6F4] dark:bg-[#16261F] border border-[#DCE5DF] dark:border-[#243B31] rounded-xl"
                  >
                    <option value="Tanpa Film (Digital)">Tanpa Film (Digital)</option>
                    <option value="Baik">Baik (Cetak Film)</option>
                    <option value="Reject">Reject (Pengulangan)</option>
                  </select>
                </div>

                {statusFilm !== 'Tanpa Film (Digital)' && (
                  <>
                    <div>
                      <label className="block text-xs font-semibold mb-1">Ukuran Film</label>
                      <select
                        value={ukuranFilm}
                        onChange={(e) => setUkuranFilm(e.target.value)}
                        className="w-full px-3 py-2 text-sm bg-[#F3F6F4] dark:bg-[#16261F] border border-[#DCE5DF] dark:border-[#243B31] rounded-xl"
                      >
                        {master.ukuranFilm.filter((u) => u !== 'Tidak Cetak').map((u) => (
                          <option key={u} value={u}>{u}</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold mb-1">Jml Film Terpakai</label>
                      <input
                        type="number"
                        min={1}
                        value={jmlFilmTerpakai}
                        onChange={(e) => setJmlFilmTerpakai(Math.max(1, Number(e.target.value)))}
                        className="w-full px-3 py-2 text-sm font-mono bg-[#F3F6F4] dark:bg-[#16261F] border border-[#DCE5DF] dark:border-[#243B31] rounded-xl"
                      />
                    </div>
                    {statusFilm === 'Reject' && (
                      <>
                        <div>
                          <label className="block text-xs font-semibold text-rose-600 mb-1">Jml Film Ditolak</label>
                          <input
                            type="number"
                            min={1}
                            value={jmlFilmDitolak}
                            onChange={(e) => setJmlFilmDitolak(Math.max(1, Number(e.target.value)))}
                            className="w-full px-3 py-2 text-sm font-mono bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900 rounded-xl"
                          />
                        </div>
                        <div className="sm:col-span-2">
                          <label className="block text-xs font-semibold text-rose-600 mb-1">Alasan Reject</label>
                          <select
                            value={alasanReject}
                            onChange={(e) => setAlasanReject(e.target.value)}
                            className="w-full px-3 py-2 text-sm bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900 rounded-xl"
                          >
                            {master.alasanReject.map((r) => (
                              <option key={r} value={r}>{r}</option>
                            ))}
                          </select>
                        </div>
                      </>
                    )}
                  </>
                )}
              </>
            )}

            {unitCode === 'BDR' && (
              <>
                <div className="sm:col-span-3 pt-2 border-t border-[#E2E9E5] dark:border-[#22362D]">
                  <p className="text-xs font-semibold text-[#064E3B] dark:text-emerald-300">
                    Detail Permintaan Darah (BDRS)
                  </p>
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Golongan Darah</label>
                  <select
                    value={bdrsGol}
                    onChange={(e) => setBdrsGol(e.target.value as BloodGroup)}
                    className="w-full px-3 py-2 text-sm bg-[#F3F6F4] dark:bg-[#16261F] border border-[#DCE5DF] dark:border-[#243B31] rounded-xl"
                  >
                    {BLOOD_GROUPS.map((g) => (
                      <option key={g} value={g}>{g}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Rhesus</label>
                  <select
                    value={bdrsRhesus}
                    onChange={(e) => setBdrsRhesus(e.target.value as RhesusType)}
                    className="w-full px-3 py-2 text-sm bg-[#F3F6F4] dark:bg-[#16261F] border border-[#DCE5DF] dark:border-[#243B31] rounded-xl"
                  >
                    {RHESUS_OPTIONS.map((r) => (
                      <option key={r} value={r}>{r}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Komponen Darah</label>
                  <select
                    value={bdrsKomp}
                    onChange={(e) => setBdrsKomp(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-[#F3F6F4] dark:bg-[#16261F] border border-[#DCE5DF] dark:border-[#243B31] rounded-xl"
                  >
                    {BLOOD_COMPONENT_CODES.map((c) => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Jumlah Kantong</label>
                  <input
                    type="number"
                    min={1}
                    max={20}
                    value={bdrsQty}
                    onChange={(e) => setBdrsQty(Math.max(1, Number(e.target.value) || 1))}
                    className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-[#F3F6F4] dark:bg-[#16261F] border border-[#DCE5DF] dark:border-[#243B31] rounded-xl"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Kadar Hb (g/dL)</label>
                  <input
                    value={bdrsHb}
                    onChange={(e) => setBdrsHb(e.target.value)}
                    placeholder="Contoh: 6.8"
                    className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-[#F3F6F4] dark:bg-[#16261F] border border-[#DCE5DF] dark:border-[#243B31] rounded-xl"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Status Permintaan BDRS</label>
                  <select
                    value={bdrsStatus}
                    onChange={(e) => setBdrsStatus(e.target.value as BdrsRequestStatus)}
                    className="w-full px-3 py-2 text-sm bg-[#F3F6F4] dark:bg-[#16261F] border border-[#DCE5DF] dark:border-[#243B31] rounded-xl"
                  >
                    {BDRS_REQUEST_STATUSES.map((s) => (
                      <option key={s} value={s}>{s}</option>
                    ))}
                  </select>
                </div>
              </>
            )}

            <div className="sm:col-span-3 pt-2 border-t border-[#E2E9E5] dark:border-[#22362D] grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className={unitCode === 'RM' || unitCode === 'IBS' ? '' : 'sm:col-span-2'}>
                <IcdAutocomplete
                  kind="icd10"
                  label="Diagnosis ICD-10 (Opsional · 25 Tersering + 18.542 Resmi)"
                  valueCode={selectedIcd10?.code || ''}
                  valueDisplay={selectedIcd10?.display || ''}
                  onSelect={(entry) => {
                    setSelectedIcd10(entry);
                    setCatatanKlinis((prev) => applyIcdTagToText('icd10', prev, entry));
                  }}
                  onClear={() => {
                    setSelectedIcd10(null);
                    setCatatanKlinis((prev) => applyIcdTagToText('icd10', prev, null));
                  }}
                  helperText={
                    unitCode === 'RI'
                      ? 'Untuk kelola Bed Board 123 bed, sensus 3 shift, & discharge, gunakan menu Rawat Inap.'
                      : 'Tersimpan otomatis di kolom catatan klinis tanpa menimpa teks manual Anda.'
                  }
                />
              </div>

              {(unitCode === 'RM' || unitCode === 'IBS') && (
                <div>
                  <IcdAutocomplete
                    kind="icd9"
                    label="Kode Tindakan ICD-9-CM (Opsional · 4.626 Resmi)"
                    valueCode={selectedIcd9?.code || ''}
                    valueDisplay={selectedIcd9?.display || ''}
                    onSelect={(entry) => {
                      setSelectedIcd9(entry);
                      setNilaiTambahan((prev) => applyIcdTagToText('icd9', prev, entry));
                    }}
                    onClear={() => {
                      setSelectedIcd9(null);
                      setNilaiTambahan((prev) => applyIcdTagToText('icd9', prev, null));
                    }}
                    helperText="Khusus Rekam Medis & IBS. Tersimpan rapi di ringkasan hasil/tindakan."
                  />
                </div>
              )}
            </div>

            {/* 2-Stage Timing */}
            <div>
              <label className="block text-xs font-semibold mb-1">Waktu Daftar (24 Jam)</label>
              <Time24Input value={waktuDaftar} onChange={setWaktuDaftar} />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">
                {unitCode === 'RAD' ? 'Foto Selesai (24 Jam)' : 'Tindakan Mulai (24 Jam)'}
              </label>
              <Time24Input value={waktuFotoSelesai} onChange={setWaktuFotoSelesai} />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">
                {unitCode === 'RAD' ? 'Ekspertise (Opsional)' : 'Waktu Selesai / Verifikasi'}
              </label>
              <Time24Input value={waktuEkspertise} onChange={setWaktuEkspertise} allowEmpty />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold mb-1">{unitDef.customFieldLabel}</label>
              <input
                value={catatanKlinis}
                onChange={(e) => setCatatanKlinis(e.target.value)}
                placeholder={unitDef.customFieldPlaceholder}
                className="w-full px-3.5 py-2 text-sm bg-[#F3F6F4] dark:bg-[#16261F] border border-[#DCE5DF] dark:border-[#243B31] rounded-xl"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Ringkasan Hasil / Keterangan</label>
              <input
                value={nilaiTambahan}
                onChange={(e) => setNilaiTambahan(e.target.value)}
                placeholder="Opsional"
                className="w-full px-3.5 py-2 text-sm bg-[#F3F6F4] dark:bg-[#16261F] border border-[#DCE5DF] dark:border-[#243B31] rounded-xl"
              />
            </div>
          </div>

          {(UNIT_RECORD_PMKP_CHECKS[unitCode] || []).length > 0 && (
            <div className="rounded-xl border border-[#DCE5DF] dark:border-[#243B31] bg-[#F7FBF8] dark:bg-[#101D17] p-3.5 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-[#123325] dark:text-[#D9EDE2]">
                  Checklist Mutu PMKP (Opsional)
                </span>
                <span className="text-[11px] text-[#5B7468] dark:text-[#84A394]">
                  Tersinkron otomatis ke Menu Mutu PMKP
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {(UNIT_RECORD_PMKP_CHECKS[unitCode] || []).map((chk) => {
                  const checked = Boolean(pmkpChecks[chk.key]);
                  return (
                    <label
                      key={chk.key}
                      className="flex items-start gap-2 rounded-lg border border-[#DCE5DF] dark:border-[#243B31] bg-white dark:bg-[#0D1712] px-2.5 py-2 cursor-pointer hover:border-[#15803D]/50 transition-colors"
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={(e) =>
                          setPmkpChecks((prev) => ({ ...prev, [chk.key]: e.target.checked }))
                        }
                        className="mt-0.5 h-3.5 w-3.5 rounded border-[#B8CAC0] text-[#15803D] focus:ring-[#15803D]"
                      />
                      <span className="text-xs leading-snug text-[#1E3A2D] dark:text-[#D5E6DC]">
                        <span className="font-medium block">{chk.label}</span>
                        {chk.helper && (
                          <span className="text-[11px] text-[#60796D] dark:text-[#84A394]">
                            {chk.helper}
                          </span>
                        )}
                      </span>
                    </label>
                  );
                })}
              </div>
            </div>
          )}

          <div className="pt-4 border-t border-[#E2E9E5] dark:border-[#22362D] flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-semibold rounded-xl border border-[#DCE5DF] dark:border-[#243B31] text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-[#16261F]"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2 text-xs font-semibold text-white bg-[#15803D] hover:bg-[#166534] disabled:opacity-60 rounded-xl"
            >
              {saving ? 'Menyimpan...' : editRecord ? 'Simpan Perubahan' : 'Simpan Layanan'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
