import React, { useEffect, useState } from 'react';
import { ArrowRight, X } from 'lucide-react';
import {
  calcPonekMinutesDiff,
  getPonekWibNowHhmm,
  getPonekWibToday,
  KINERJA_VK_PONEK_ITEMS,
  normalizeKategoriSc,
  PONEK_ASAL_RUJUKAN_OPTIONS,
  PONEK_DISPOSISI_OPTIONS,
  PONEK_JENIS_PERSALINAN_OPTIONS,
  PONEK_KATEGORI_KASUS_OPTIONS,
  PONEK_KB_OPTIONS,
  PONEK_KONDISI_IBU_OPTIONS,
  PONEK_PERDARAHAN_OPTIONS,
  PONEK_SHIFTS,
  PONEK_TRIASE_OPTIONS,
  PonekBed,
  PonekKategoriSc,
  PonekReferenceData,
  PonekShiftName,
  PonekTrxRecord,
  PonekVisitStatus,
  VkStatus,
  VkTrxRecord,
} from '../shared/ponek';

const KATEGORI_SC_OPTIONS: Array<{ value: PonekKategoriSc; label: string }> = [
  { value: 'Tidak Ada', label: 'Tidak Ada (Non-SC)' },
  { value: 'Kategori I', label: 'Kategori I — Emergensi (≤ 30 mnt / Code Green)' },
  { value: 'Kategori II', label: 'Kategori II — Mendesak (Urgent)' },
  { value: 'Kategori III', label: 'Kategori III — Dini / Terencana (Elektif)' },
];

interface PonekPatientModalProps {
  open: boolean;
  initial: Partial<PonekTrxRecord> | null;
  bedsPonek: PonekBed[];
  refs: PonekReferenceData;
  saving: boolean;
  onClose: () => void;
  onSave: (payload: Record<string, unknown>) => Promise<void>;
}

export function PonekPatientModal({ open, initial, bedsPonek, refs, saving, onClose, onSave }: PonekPatientModalProps) {
  const [form, setForm] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!open) return;
    setForm({
      idPonek: initial?.idPonek || '',
      tglDatang: initial?.tglDatang?.slice(0, 10) || getPonekWibToday(),
      sif: initial?.sif || 'SIF 1 Pagi',
      kodeBedPonek: initial?.kodeBedPonek || '',
      statusKunjungan: initial?.statusKunjungan || 'OBSERVASI',
      noRm: initial?.noRm || '',
      namaPasien: initial?.namaPasien || '',
      nik: initial?.nik || '',
      tanggalLahir: initial?.tanggalLahir || '',
      alamatKecamatan: initial?.alamatKecamatan || 'Rengasdengklok',
      jenisJaminan: initial?.jenisJaminan || 'BPJS Kesehatan',
      asalRujukan: initial?.asalRujukan || 'Datang Sendiri',
      namaFaskesPerujuk: initial?.namaFaskesPerujuk || 'Datang Sendiri (Non-Rujukan)',
      kategoriKasus: initial?.kategoriKasus || 'Obstetri / Hamil-Bersalin',
      statusGpa: initial?.statusGpa || '',
      usiaKehamilanMgg: String(initial?.usiaKehamilanMgg ?? ''),
      triasePonek: initial?.triasePonek || 'KUNING - Emergensi',
      jamDatang: initial?.jamDatang || getPonekWibNowHhmm(),
      jamDilayani: initial?.jamDilayani || getPonekWibNowHhmm(),
      dokterJagaIgd: initial?.dokterJagaIgd || refs.dokterJaga[0]?.nama || '',
      dpjpObgyn: initial?.dpjpObgyn || refs.dpjpObgyn[0]?.nama || '',
      kodeIcd10: initial?.kodeIcd10 || 'O80',
      diagnosisPonek: initial?.diagnosisPonek || 'Partus Spontan / Persalinan Normal Tunggal',
      kasusPebEklamsia: initial?.kasusPebEklamsia || 'Tidak',
      penangananPebSesuaiSpo: initial?.penangananPebSesuaiSpo || 'Ya - MgSO4 & Protokol Lengkap',
      kasusPerdarahanMaternal: initial?.kasusPerdarahanMaternal || 'Tidak',
      kasusSepsisMaternal: initial?.kasusSepsisMaternal || 'Tidak',
      indikasiScCitoKat1: normalizeKategoriSc(initial) === 'Kategori I' ? 'Ya' : 'Tidak',
      kategoriSc: normalizeKategoriSc(initial),
      kategoriKinerjaVk: initial?.kategoriKinerjaVk || '',
      jamKeputusanScT1: initial?.jamKeputusanScT1 || '',
      jamInsisiIbsT2: initial?.jamInsisiIbsT2 || '',
      disposisiAkhir: initial?.disposisiAkhir || 'Observasi PONEK',
      catatanStabilisasi: initial?.catatanStabilisasi || '',
    });
  }, [open, initial, refs]);

  if (!open) return null;

  const rtPreview = calcPonekMinutesDiff(form.jamDatang, form.jamDilayani);
  const isScKat1 = form.kategoriSc === 'Kategori I';
  const scPreview = isScKat1 ? calcPonekMinutesDiff(form.jamKeputusanScT1, form.jamInsisiIbsT2) : null;

  const set = (k: string, v: string) => setForm((prev) => ({ ...prev, [k]: v }));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await onSave(form);
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-[2px] flex items-center justify-center p-3">
      <div className="w-full max-w-3xl max-h-[90vh] overflow-y-auto rounded-2xl bg-white dark:bg-[#0F1A15] border border-slate-200 dark:border-[#1E3328] shadow-xl">
        <div className="sticky top-0 z-10 flex items-center justify-between px-5 py-4 bg-emerald-700 text-white rounded-t-2xl">
          <div>
            <h3 className="text-sm font-bold">{form.idPonek ? `Edit Pasien PONEK (${form.idPonek})` : 'Input Pasien IGD Kebidanan / PONEK'}</h3>
            <p className="text-[11px] text-emerald-100">Response Time &amp; SC Cito T1–T2 otomatis mendukung lintas tengah malam</p>
          </div>
          <button type="button" onClick={onClose} className="p-1.5 rounded-lg hover:bg-white/15 cursor-pointer" aria-label="Tutup">
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4 text-xs">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <label className="space-y-1">
              <span className="font-semibold text-slate-700 dark:text-slate-300">Tanggal Datang *</span>
              <input type="date" required value={form.tglDatang || ''} onChange={(e) => set('tglDatang', e.target.value)} className="w-full h-9 px-2.5 rounded-lg border border-slate-200 dark:border-[#243B30] bg-white dark:bg-[#13201A] font-mono" />
            </label>
            <label className="space-y-1">
              <span className="font-semibold text-slate-700 dark:text-slate-300">Shift</span>
              <select value={form.sif || 'SIF 1 Pagi'} onChange={(e) => set('sif', e.target.value as PonekShiftName)} className="w-full h-9 px-2.5 rounded-lg border border-slate-200 dark:border-[#243B30] bg-white dark:bg-[#13201A]">
                {PONEK_SHIFTS.map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
            </label>
            <label className="space-y-1">
              <span className="font-semibold text-slate-700 dark:text-slate-300">Bed PONEK (Opsional)</span>
              <select value={form.kodeBedPonek || ''} onChange={(e) => set('kodeBedPonek', e.target.value)} className="w-full h-9 px-2.5 rounded-lg border border-slate-200 dark:border-[#243B30] bg-white dark:bg-[#13201A]">
                <option value="">-- Tanpa Bed / Observasi Singkat --</option>
                {bedsPonek.map((b) => (
                  <option key={b.idBed} value={b.idBed}>{b.idBed} ({b.statusBed})</option>
                ))}
              </select>
            </label>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <label className="space-y-1">
              <span className="font-semibold text-slate-700 dark:text-slate-300">No. RM *</span>
              <input required value={form.noRm || ''} onChange={(e) => set('noRm', e.target.value)} placeholder="01-1234" className="w-full h-9 px-2.5 rounded-lg border border-slate-200 dark:border-[#243B30] bg-white dark:bg-[#13201A] font-mono" />
            </label>
            <label className="space-y-1 md:col-span-2">
              <span className="font-semibold text-slate-700 dark:text-slate-300">Nama Pasien *</span>
              <input required value={form.namaPasien || ''} onChange={(e) => set('namaPasien', e.target.value)} placeholder="Ny. ..." className="w-full h-9 px-2.5 rounded-lg border border-slate-200 dark:border-[#243B30] bg-white dark:bg-[#13201A]" />
            </label>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <label className="space-y-1">
              <span className="font-semibold text-slate-700 dark:text-slate-300">NIK (Opsional, terlindung)</span>
              <input value={form.nik || ''} onChange={(e) => set('nik', e.target.value)} className="w-full h-9 px-2.5 rounded-lg border border-slate-200 dark:border-[#243B30] bg-white dark:bg-[#13201A] font-mono" />
            </label>
            <label className="space-y-1">
              <span className="font-semibold text-slate-700 dark:text-slate-300">Tanggal Lahir</span>
              <input type="date" value={form.tanggalLahir || ''} onChange={(e) => set('tanggalLahir', e.target.value)} className="w-full h-9 px-2.5 rounded-lg border border-slate-200 dark:border-[#243B30] bg-white dark:bg-[#13201A]" />
            </label>
            <label className="space-y-1">
              <span className="font-semibold text-slate-700 dark:text-slate-300">Jaminan</span>
              <select value={form.jenisJaminan || 'BPJS Kesehatan'} onChange={(e) => set('jenisJaminan', e.target.value)} className="w-full h-9 px-2.5 rounded-lg border border-slate-200 dark:border-[#243B30] bg-white dark:bg-[#13201A]">
                {refs.jaminan.map((j) => <option key={j} value={j}>{j}</option>)}
              </select>
            </label>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <label className="space-y-1">
              <span className="font-semibold text-slate-700 dark:text-slate-300">Asal Rujukan</span>
              <select value={form.asalRujukan || 'Datang Sendiri'} onChange={(e) => set('asalRujukan', e.target.value)} className="w-full h-9 px-2.5 rounded-lg border border-slate-200 dark:border-[#243B30] bg-white dark:bg-[#13201A]">
                {PONEK_ASAL_RUJUKAN_OPTIONS.map((o) => <option key={o} value={o}>{o}</option>)}
              </select>
            </label>
            <label className="space-y-1 md:col-span-2">
              <span className="font-semibold text-slate-700 dark:text-slate-300">Faskes Perujuk</span>
              <select value={form.namaFaskesPerujuk || ''} onChange={(e) => set('namaFaskesPerujuk', e.target.value)} className="w-full h-9 px-2.5 rounded-lg border border-slate-200 dark:border-[#243B30] bg-white dark:bg-[#13201A]">
                {refs.faskesPerujuk.map((f) => <option key={f.kode} value={f.nama}>{f.nama}</option>)}
              </select>
            </label>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <label className="space-y-1">
              <span className="font-semibold text-slate-700 dark:text-slate-300">Triase</span>
              <select value={form.triasePonek || 'KUNING - Emergensi'} onChange={(e) => set('triasePonek', e.target.value)} className="w-full h-9 px-2.5 rounded-lg border border-slate-200 dark:border-[#243B30] bg-white dark:bg-[#13201A]">
                {PONEK_TRIASE_OPTIONS.map((t) => <option key={t} value={t}>{t}</option>)}
              </select>
            </label>
            <label className="space-y-1">
              <span className="font-semibold text-slate-700 dark:text-slate-300">Kategori Kasus</span>
              <select value={form.kategoriKasus || ''} onChange={(e) => set('kategoriKasus', e.target.value)} className="w-full h-9 px-2.5 rounded-lg border border-slate-200 dark:border-[#243B30] bg-white dark:bg-[#13201A]">
                {PONEK_KATEGORI_KASUS_OPTIONS.map((k) => <option key={k} value={k}>{k}</option>)}
              </select>
            </label>
            <label className="space-y-1">
              <span className="font-semibold text-slate-700 dark:text-slate-300">GPA</span>
              <input value={form.statusGpa || ''} onChange={(e) => set('statusGpa', e.target.value)} placeholder="G2P1A0" className="w-full h-9 px-2.5 rounded-lg border border-slate-200 dark:border-[#243B30] bg-white dark:bg-[#13201A]" />
            </label>
            <label className="space-y-1">
              <span className="font-semibold text-slate-700 dark:text-slate-300">UK (Minggu)</span>
              <input type="number" value={form.usiaKehamilanMgg || ''} onChange={(e) => set('usiaKehamilanMgg', e.target.value)} className="w-full h-9 px-2.5 rounded-lg border border-slate-200 dark:border-[#243B30] bg-white dark:bg-[#13201A] font-mono" />
            </label>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-4 gap-3 items-end">
            <label className="space-y-1">
              <span className="font-semibold text-slate-700 dark:text-slate-300">Jam Datang</span>
              <input type="time" value={form.jamDatang || ''} onChange={(e) => set('jamDatang', e.target.value)} className="w-full h-9 px-2.5 rounded-lg border border-slate-200 dark:border-[#243B30] bg-white dark:bg-[#13201A] font-mono" />
            </label>
            <label className="space-y-1">
              <span className="font-semibold text-slate-700 dark:text-slate-300">Jam Dilayani</span>
              <input type="time" value={form.jamDilayani || ''} onChange={(e) => set('jamDilayani', e.target.value)} className="w-full h-9 px-2.5 rounded-lg border border-slate-200 dark:border-[#243B30] bg-white dark:bg-[#13201A] font-mono" />
            </label>
            <div className="h-9 flex items-center px-3 rounded-lg bg-slate-50 dark:bg-[#13201A] border border-slate-200 dark:border-[#243B30] font-mono tabular-nums col-span-2">
              <span className="text-slate-600 dark:text-slate-300">
                Response Time:{' '}
                <strong className={rtPreview !== null && rtPreview <= 5 ? 'text-emerald-700 dark:text-emerald-400' : 'text-rose-700 dark:text-rose-400'}>
                  {rtPreview === null ? '-' : `${rtPreview} mnt (${rtPreview <= 5 ? 'Sesuai ≤5 mnt' : 'Melebihi >5 mnt'})`}
                </strong>
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <label className="space-y-1">
              <span className="font-semibold text-slate-700 dark:text-slate-300">Dokter Jaga</span>
              <select value={form.dokterJagaIgd || ''} onChange={(e) => set('dokterJagaIgd', e.target.value)} className="w-full h-9 px-2.5 rounded-lg border border-slate-200 dark:border-[#243B30] bg-white dark:bg-[#13201A]">
                {refs.dokterJaga.map((d) => <option key={d.kode} value={d.nama}>{d.nama}</option>)}
              </select>
            </label>
            <label className="space-y-1">
              <span className="font-semibold text-slate-700 dark:text-slate-300">DPJP Sp.OG</span>
              <select value={form.dpjpObgyn || ''} onChange={(e) => set('dpjpObgyn', e.target.value)} className="w-full h-9 px-2.5 rounded-lg border border-slate-200 dark:border-[#243B30] bg-white dark:bg-[#13201A]">
                {refs.dpjpObgyn.map((d) => <option key={d.kode} value={d.nama}>{d.nama}</option>)}
              </select>
            </label>
            <label className="space-y-1">
              <span className="font-semibold text-slate-700 dark:text-slate-300">ICD-10</span>
              <select
                value={form.kodeIcd10 || ''}
                onChange={(e) => {
                  const kode = e.target.value;
                  const found = refs.icd10.find((i) => i.kode === kode);
                  setForm((p) => ({ ...p, kodeIcd10: kode, diagnosisPonek: found ? found.nama : p.diagnosisPonek }));
                }}
                className="w-full h-9 px-2.5 rounded-lg border border-slate-200 dark:border-[#243B30] bg-white dark:bg-[#13201A]"
              >
                {refs.icd10.map((i) => <option key={i.kode} value={i.kode}>{i.kode} — {i.nama}</option>)}
              </select>
            </label>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2 border-t border-slate-200 dark:border-[#1E3328]">
            <label className="space-y-1">
              <span className="font-semibold text-slate-700 dark:text-slate-300">PEB / Eklamsia</span>
              <select value={form.kasusPebEklamsia || 'Tidak'} onChange={(e) => set('kasusPebEklamsia', e.target.value)} className="w-full h-9 px-2.5 rounded-lg border border-slate-200 dark:border-[#243B30] bg-white dark:bg-[#13201A]">
                <option value="Tidak">Tidak</option>
                <option value="Ya">Ya</option>
              </select>
            </label>
            <label className="space-y-1">
              <span className="font-semibold text-slate-700 dark:text-slate-300">Perdarahan Maternal</span>
              <select value={form.kasusPerdarahanMaternal || 'Tidak'} onChange={(e) => set('kasusPerdarahanMaternal', e.target.value)} className="w-full h-9 px-2.5 rounded-lg border border-slate-200 dark:border-[#243B30] bg-white dark:bg-[#13201A]">
                {PONEK_PERDARAHAN_OPTIONS.map((o) => <option key={o} value={o}>{o}</option>)}
              </select>
            </label>
          </div>

          {form.kasusPebEklamsia === 'Ya' && (
            <label className="block space-y-1">
              <span className="font-semibold text-slate-700 dark:text-slate-300">Penanganan PEB Sesuai SPO</span>
              <select value={form.penangananPebSesuaiSpo || ''} onChange={(e) => set('penangananPebSesuaiSpo', e.target.value)} className="w-full h-9 px-2.5 rounded-lg border border-slate-200 dark:border-[#243B30] bg-white dark:bg-[#13201A]">
                <option value="Ya - MgSO4 & Protokol Lengkap">Ya - MgSO4 &amp; Protokol Lengkap</option>
                <option value="Tidak - Belum Lengkap">Tidak - Belum Lengkap</option>
              </select>
            </label>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 p-3 rounded-xl bg-slate-50 dark:bg-[#13201A] border border-slate-200 dark:border-[#243B30]">
            <label className="space-y-1">
              <span className="font-semibold text-rose-700 dark:text-rose-300">Kategori SC (Jika Ada Rencana / Tindakan SC)</span>
              <select
                value={form.kategoriSc || 'Tidak Ada'}
                onChange={(e) => {
                  const val = e.target.value as PonekKategoriSc;
                  setForm((p) => ({
                    ...p,
                    kategoriSc: val,
                    indikasiScCitoKat1: val === 'Kategori I' ? 'Ya' : 'Tidak',
                  }));
                }}
                className="w-full h-9 px-2.5 rounded-lg border border-slate-200 dark:border-[#243B30] bg-white dark:bg-[#0F1A15]"
              >
                {KATEGORI_SC_OPTIONS.map((o) => (
                  <option key={o.value} value={o.value}>{o.label}</option>
                ))}
              </select>
            </label>
            <label className="space-y-1">
              <span className="font-semibold text-slate-700 dark:text-slate-300">Kategori Kinerja VK PONEK (Opsional)</span>
              <select
                value={form.kategoriKinerjaVk || ''}
                onChange={(e) => set('kategoriKinerjaVk', e.target.value)}
                className="w-full h-9 px-2.5 rounded-lg border border-slate-200 dark:border-[#243B30] bg-white dark:bg-[#0F1A15]"
              >
                <option value="">-- Otomatis dari Diagnosis/Tindakan --</option>
                {KINERJA_VK_PONEK_ITEMS.map((it) => (
                  <option key={it.code} value={it.code}>{it.no}. {it.label}</option>
                ))}
              </select>
            </label>
            {isScKat1 ? (
              <div className="md:col-span-2 grid grid-cols-1 md:grid-cols-3 gap-3 items-end pt-1">
                <label className="space-y-1">
                  <span className="font-semibold text-slate-700 dark:text-slate-300">Jam Keputusan SC (T1)</span>
                  <input type="time" value={form.jamKeputusanScT1 || ''} onChange={(e) => set('jamKeputusanScT1', e.target.value)} className="w-full h-9 px-2.5 rounded-lg border border-slate-200 dark:border-[#243B30] bg-white dark:bg-[#0F1A15] font-mono" />
                </label>
                <label className="space-y-1">
                  <span className="font-semibold text-slate-700 dark:text-slate-300">Jam Insisi IBS (T2)</span>
                  <input type="time" value={form.jamInsisiIbsT2 || ''} onChange={(e) => set('jamInsisiIbsT2', e.target.value)} className="w-full h-9 px-2.5 rounded-lg border border-slate-200 dark:border-[#243B30] bg-white dark:bg-[#0F1A15] font-mono" />
                </label>
                <div className="h-9 flex items-center px-3 rounded-lg bg-white dark:bg-[#0F1A15] border border-slate-200 dark:border-[#243B30] font-mono tabular-nums">
                  Durasi:{' '}
                  <strong className={`ml-1 ${scPreview !== null && scPreview <= 30 ? 'text-emerald-700 dark:text-emerald-400' : 'text-rose-700 dark:text-rose-400'}`}>
                    {scPreview === null ? '-' : `${scPreview} mnt`}
                  </strong>
                </div>
              </div>
            ) : (
              <p className="md:col-span-2 text-[11px] text-slate-500 dark:text-slate-400">
                Hanya <strong>Kategori I (Emergensi)</strong> yang membuka input jam T1–T2 dan dihitung pada indikator INM Waktu Tanggap SC ≤ 30 menit.
              </p>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <label className="space-y-1">
              <span className="font-semibold text-slate-700 dark:text-slate-300">Status Kunjungan</span>
              <select value={form.statusKunjungan || 'OBSERVASI'} onChange={(e) => set('statusKunjungan', e.target.value as PonekVisitStatus)} className="w-full h-9 px-2.5 rounded-lg border border-slate-200 dark:border-[#243B30] bg-white dark:bg-[#13201A]">
                <option value="OBSERVASI">OBSERVASI (Aktif di Bed)</option>
                <option value="SELESAI_TRANSFER_VK">SELESAI_TRANSFER_VK</option>
                <option value="SELESAI_CITO_IBS">SELESAI_CITO_IBS</option>
                <option value="SELESAI_RANAP">SELESAI_RANAP</option>
                <option value="PULANG">PULANG</option>
                <option value="DIRUJUK">DIRUJUK</option>
                <option value="MENINGGAL">MENINGGAL</option>
              </select>
            </label>
            <label className="space-y-1">
              <span className="font-semibold text-slate-700 dark:text-slate-300">Disposisi Akhir</span>
              <select value={form.disposisiAkhir || 'Observasi PONEK'} onChange={(e) => set('disposisiAkhir', e.target.value)} className="w-full h-9 px-2.5 rounded-lg border border-slate-200 dark:border-[#243B30] bg-white dark:bg-[#13201A]">
                {PONEK_DISPOSISI_OPTIONS.map((o) => <option key={o} value={o}>{o}</option>)}
              </select>
            </label>
          </div>

          <label className="block space-y-1">
            <span className="font-semibold text-slate-700 dark:text-slate-300">Catatan Stabilisasi</span>
            <textarea rows={2} value={form.catatanStabilisasi || ''} onChange={(e) => set('catatanStabilisasi', e.target.value)} className="w-full px-2.5 py-2 rounded-lg border border-slate-200 dark:border-[#243B30] bg-white dark:bg-[#13201A]" />
          </label>

          <div className="flex justify-end gap-2 pt-2 border-t border-slate-200 dark:border-[#1E3328]">
            <button type="button" onClick={onClose} className="px-4 py-2 rounded-lg text-xs font-semibold border border-slate-200 dark:border-[#243B30] text-slate-700 dark:text-slate-200 cursor-pointer">
              Batal
            </button>
            <button type="submit" disabled={saving} className="px-4 py-2 rounded-lg text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white disabled:opacity-50 cursor-pointer">
              {saving ? 'Menyimpan...' : 'Simpan Data PONEK'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

interface TransferVkModalProps {
  open: boolean;
  source: PonekTrxRecord | null;
  readyBedsVk: PonekBed[];
  saving: boolean;
  onClose: () => void;
  onConfirm: (idPonek: string, targetIdBedVk: string, catatanTransfer: string) => Promise<void>;
}

export function TransferVkModal({ open, source, readyBedsVk, saving, onClose, onConfirm }: TransferVkModalProps) {
  const [targetBed, setTargetBed] = useState('');
  const [catatan, setCatatan] = useState('');

  useEffect(() => {
    if (open) {
      setTargetBed(readyBedsVk[0]?.idBed || '');
      setCatatan('');
    }
  }, [open, readyBedsVk]);

  if (!open || !source) return null;

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-[2px] flex items-center justify-center p-3">
      <div className="w-full max-w-lg rounded-2xl bg-white dark:bg-[#0F1A15] border border-slate-200 dark:border-[#1E3328] shadow-xl overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 bg-blue-700 text-white">
          <div className="flex items-center gap-2">
            <ArrowRight className="w-4 h-4" />
            <h3 className="text-sm font-bold">Transfer 1-Klik PONEK ke Kamar Bersalin (VK)</h3>
          </div>
          <button type="button" onClick={onClose} className="p-1.5 rounded-lg hover:bg-white/15 cursor-pointer" aria-label="Tutup">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4 text-xs">
          <div className="rounded-xl bg-slate-50 dark:bg-[#13201A] border border-slate-200 dark:border-[#1E3328] p-3.5 space-y-1">
            <p className="font-bold text-slate-900 dark:text-white">{source.namaPasien}</p>
            <p className="text-slate-600 dark:text-slate-300 font-mono">
              {source.idPonek} · RM {source.noRm} · {source.statusGpa || '-'} · UK {source.usiaKehamilanMgg || '-'} mgg
            </p>
            <p className="text-slate-600 dark:text-slate-300">{source.kodeIcd10} — {source.diagnosisPonek}</p>
            <p className="text-slate-500 dark:text-slate-400">DPJP: {source.dpjpObgyn || '-'}</p>
          </div>

          <label className="block space-y-1">
            <span className="font-semibold text-slate-700 dark:text-slate-300">Pilih Bed VK Tujuan (Opsional)</span>
            <select value={targetBed} onChange={(e) => setTargetBed(e.target.value)} className="w-full h-9 px-2.5 rounded-lg border border-slate-200 dark:border-[#243B30] bg-white dark:bg-[#13201A]">
              <option value="">-- Tanpa Pilih Bed (Langsung ke VK) --</option>
              {readyBedsVk.map((b) => (
                <option key={b.idBed} value={b.idBed}>{b.idBed} — {b.labelBed}</option>
              ))}
            </select>
            {readyBedsVk.length === 0 && (
              <p className="text-[11px] text-amber-700 dark:text-amber-400 pt-1">
                Tidak ada bed VK berstatus Siap Pakai saat ini. Transfer tetap dapat dilanjutkan tanpa memilih bed.
              </p>
            )}
          </label>

          <label className="block space-y-1">
            <span className="font-semibold text-slate-700 dark:text-slate-300">Catatan Operan Transfer</span>
            <textarea rows={3} value={catatan} onChange={(e) => setCatatan(e.target.value)} placeholder="Ringkasan kondisi ibu, DJJ, terapi terakhir..." className="w-full px-2.5 py-2 rounded-lg border border-slate-200 dark:border-[#243B30] bg-white dark:bg-[#13201A]" />
          </label>

          <div className="flex justify-end gap-2 pt-2 border-t border-slate-200 dark:border-[#1E3328]">
            <button type="button" onClick={onClose} className="px-4 py-2 rounded-lg font-semibold border border-slate-200 dark:border-[#243B30] cursor-pointer">
              Batal
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={() => onConfirm(source.idPonek, targetBed, catatan)}
              className="px-4 py-2 rounded-lg font-semibold bg-blue-600 hover:bg-blue-700 text-white disabled:opacity-50 cursor-pointer"
            >
              {saving ? 'Mentransfer...' : 'Konfirmasi Transfer ke VK'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

interface VkPatientModalProps {
  open: boolean;
  initial: Partial<VkTrxRecord> | null;
  bedsVk: PonekBed[];
  refs: PonekReferenceData;
  saving: boolean;
  onClose: () => void;
  onSave: (payload: Record<string, unknown>) => Promise<void>;
}

export function VkPatientModal({ open, initial, bedsVk, refs, saving, onClose, onSave }: VkPatientModalProps) {
  const [form, setForm] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!open) return;
    setForm({
      idVk: initial?.idVk || '',
      idPonekAsal: initial?.idPonekAsal || '',
      tglMasukVk: initial?.tglMasukVk?.slice(0, 10) || getPonekWibToday(),
      sifPersalinan: initial?.sifPersalinan || 'SIF 1 Pagi',
      kodeBedVk: initial?.kodeBedVk || '',
      statusVk: initial?.statusVk || 'KALA_I',
      noRmIbu: initial?.noRmIbu || '',
      namaIbu: initial?.namaIbu || '',
      nikIbu: initial?.nikIbu || '',
      jenisJaminan: initial?.jenisJaminan || 'BPJS Kesehatan',
      asalRujukan: initial?.asalRujukan || 'Datang Sendiri',
      namaFaskesPerujuk: initial?.namaFaskesPerujuk || 'Datang Sendiri (Non-Rujukan)',
      statusGpa: initial?.statusGpa || '',
      usiaKehamilanMgg: String(initial?.usiaKehamilanMgg ?? ''),
      dpjpObgyn: initial?.dpjpObgyn || refs.dpjpObgyn[0]?.nama || '',
      bidanPenolongUtama: initial?.bidanPenolongUtama || refs.bidanVk[0]?.nama || '',
      bidanAsisten: initial?.bidanAsisten || '',
      dokterAnakStandby: initial?.dokterAnakStandby || '',
      kodeIcd10: initial?.kodeIcd10 || 'O80',
      diagnosisPersalinan: initial?.diagnosisPersalinan || 'Partus Spontan / Persalinan Normal Tunggal',
      jenisTindakanPersalinan: initial?.jenisTindakanPersalinan || 'Partus Spontan / Normal',
      tglJamLahir: initial?.tglJamLahir || '',
      pemantauanPartograf: initial?.pemantauanPartograf || 'Lengkap',
      manajemenAktifKala3: initial?.manajemenAktifKala3 || 'Ya',
      pengawasanKala4_2Jam: initial?.pengawasanKala4_2Jam || 'Ya',
      penangananPebEklamsiaVk: initial?.penangananPebEklamsiaVk || 'N/A',
      kejadianPerdarahanHpp: initial?.kejadianPerdarahanHpp || 'Tidak',
      kejadianSepsisIbu: initial?.kejadianSepsisIbu || 'Tidak',
      kondisiAkhirIbu: initial?.kondisiAkhirIbu || 'Hidup - Stabil',
      pelayananKbPascaSalin: initial?.pelayananKbPascaSalin || 'Tidak',
      jumlahBayiLahir: String(initial?.jumlahBayiLahir ?? 0),
      jenisKelaminBayi: initial?.jenisKelaminBayi || '',
      beratLahirGram: String(initial?.beratLahirGram ?? ''),
      panjangBadanCm: String(initial?.panjangBadanCm ?? ''),
      apgar15: initial?.apgar15 || '',
      kondisiLahirBayi: initial?.kondisiLahirBayi || '',
      pelaksanaanImd1Jam: initial?.pelaksanaanImd1Jam || 'N/A',
      tujuanRawatIbu: initial?.tujuanRawatIbu || 'Zona Fatmawati',
      tujuanRawatBayi: initial?.tujuanRawatBayi || '',
      catatanPersalinan: initial?.catatanPersalinan || '',
      kategoriSc: normalizeKategoriSc(initial),
      kategoriKinerjaVk: initial?.kategoriKinerjaVk || '',
    });
  }, [open, initial, refs]);

  if (!open) return null;

  const set = (k: string, v: string) => setForm((prev) => ({ ...prev, [k]: v }));

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-[2px] flex items-center justify-center p-3">
      <div className="w-full max-w-3xl max-h-[90vh] overflow-y-auto rounded-2xl bg-white dark:bg-[#0F1A15] border border-slate-200 dark:border-[#1E3328] shadow-xl">
        <div className="sticky top-0 z-10 flex items-center justify-between px-5 py-4 bg-blue-700 text-white rounded-t-2xl">
          <div>
            <h3 className="text-sm font-bold">{form.idVk ? `Edit Persalinan VK (${form.idVk})` : 'Input Persalinan Kamar Bersalin (VK)'}</h3>
            <p className="text-[11px] text-blue-100">Asuhan Partograf, MAK III, Kala IV 2 Jam, IMD 1 Jam, Kategori SC (I/II/III), KB Pasca Nifas &amp; Kinerja VK PONEK</p>
          </div>
          <button type="button" onClick={onClose} className="p-1.5 rounded-lg hover:bg-white/15 cursor-pointer" aria-label="Tutup">
            <X className="w-4 h-4" />
          </button>
        </div>

        <form
          onSubmit={async (e) => {
            e.preventDefault();
            await onSave(form);
          }}
          className="p-5 space-y-4 text-xs"
        >
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <label className="space-y-1">
              <span className="font-semibold text-slate-700 dark:text-slate-300">Tanggal Masuk VK *</span>
              <input type="date" required value={form.tglMasukVk || ''} onChange={(e) => set('tglMasukVk', e.target.value)} className="w-full h-9 px-2.5 rounded-lg border border-slate-200 dark:border-[#243B30] bg-white dark:bg-[#13201A] font-mono" />
            </label>
            <label className="space-y-1">
              <span className="font-semibold text-slate-700 dark:text-slate-300">Bed VK (Opsional)</span>
              <select value={form.kodeBedVk || ''} onChange={(e) => set('kodeBedVk', e.target.value)} className="w-full h-9 px-2.5 rounded-lg border border-slate-200 dark:border-[#243B30] bg-white dark:bg-[#13201A]">
                <option value="">-- Tanpa Pilih Bed --</option>
                {bedsVk.map((b) => <option key={b.idBed} value={b.idBed}>{b.idBed} ({b.kategoriKomplikasi})</option>)}
              </select>
            </label>
            <label className="space-y-1">
              <span className="font-semibold text-slate-700 dark:text-slate-300">Status VK</span>
              <select value={form.statusVk || 'KALA_I'} onChange={(e) => set('statusVk', e.target.value as VkStatus)} className="w-full h-9 px-2.5 rounded-lg border border-slate-200 dark:border-[#243B30] bg-white dark:bg-[#13201A]">
                <option value="KALA_I">KALA_I (Aktif)</option>
                <option value="KALA_II_III">KALA_II_III (Aktif)</option>
                <option value="KALA_IV_2JAM">KALA_IV_2JAM (Aktif)</option>
                <option value="SELESAI_PINDAH_FATMAWATI">SELESAI_PINDAH_FATMAWATI</option>
                <option value="SELESAI_PINDAH_IBS">SELESAI_PINDAH_IBS</option>
                <option value="PULANG">PULANG</option>
                <option value="DIRUJUK">DIRUJUK</option>
                <option value="MENINGGAL">MENINGGAL</option>
              </select>
            </label>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <label className="space-y-1">
              <span className="font-semibold text-slate-700 dark:text-slate-300">No. RM Ibu *</span>
              <input required value={form.noRmIbu || ''} onChange={(e) => set('noRmIbu', e.target.value)} className="w-full h-9 px-2.5 rounded-lg border border-slate-200 dark:border-[#243B30] bg-white dark:bg-[#13201A] font-mono" />
            </label>
            <label className="space-y-1 md:col-span-2">
              <span className="font-semibold text-slate-700 dark:text-slate-300">Nama Ibu *</span>
              <input required value={form.namaIbu || ''} onChange={(e) => set('namaIbu', e.target.value)} className="w-full h-9 px-2.5 rounded-lg border border-slate-200 dark:border-[#243B30] bg-white dark:bg-[#13201A]" />
            </label>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <label className="space-y-1">
              <span className="font-semibold text-slate-700 dark:text-slate-300">DPJP Sp.OG</span>
              <select value={form.dpjpObgyn || ''} onChange={(e) => set('dpjpObgyn', e.target.value)} className="w-full h-9 px-2.5 rounded-lg border border-slate-200 dark:border-[#243B30] bg-white dark:bg-[#13201A]">
                {refs.dpjpObgyn.map((d) => <option key={d.kode} value={d.nama}>{d.nama}</option>)}
              </select>
            </label>
            <label className="space-y-1">
              <span className="font-semibold text-slate-700 dark:text-slate-300">Bidan Penolong Utama</span>
              <select value={form.bidanPenolongUtama || ''} onChange={(e) => set('bidanPenolongUtama', e.target.value)} className="w-full h-9 px-2.5 rounded-lg border border-slate-200 dark:border-[#243B30] bg-white dark:bg-[#13201A]">
                {refs.bidanVk.map((b) => <option key={b.kode} value={b.nama}>{b.nama}</option>)}
              </select>
            </label>
            <label className="space-y-1">
              <span className="font-semibold text-slate-700 dark:text-slate-300">Dokter Anak Standby</span>
              <select value={form.dokterAnakStandby || ''} onChange={(e) => set('dokterAnakStandby', e.target.value)} className="w-full h-9 px-2.5 rounded-lg border border-slate-200 dark:border-[#243B30] bg-white dark:bg-[#13201A]">
                <option value="">-- Tidak Ada --</option>
                {refs.dpjpAnak.map((d) => <option key={d.kode} value={d.nama}>{d.nama}</option>)}
              </select>
            </label>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <label className="space-y-1">
              <span className="font-semibold text-slate-700 dark:text-slate-300">Jenis Tindakan Persalinan</span>
              <select value={form.jenisTindakanPersalinan || ''} onChange={(e) => set('jenisTindakanPersalinan', e.target.value)} className="w-full h-9 px-2.5 rounded-lg border border-slate-200 dark:border-[#243B30] bg-white dark:bg-[#13201A]">
                {PONEK_JENIS_PERSALINAN_OPTIONS.map((o) => <option key={o} value={o}>{o}</option>)}
              </select>
            </label>
            <label className="space-y-1">
              <span className="font-semibold text-slate-700 dark:text-slate-300">Kondisi Akhir Ibu</span>
              <select value={form.kondisiAkhirIbu || 'Hidup - Stabil'} onChange={(e) => set('kondisiAkhirIbu', e.target.value)} className="w-full h-9 px-2.5 rounded-lg border border-slate-200 dark:border-[#243B30] bg-white dark:bg-[#13201A]">
                {PONEK_KONDISI_IBU_OPTIONS.map((o) => <option key={o} value={o}>{o}</option>)}
              </select>
            </label>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-6 gap-3 pt-2 border-t border-slate-200 dark:border-[#1E3328]">
            <label className="space-y-1">
              <span className="font-semibold text-slate-700 dark:text-slate-300">Partograf</span>
              <select value={form.pemantauanPartograf || 'Lengkap'} onChange={(e) => set('pemantauanPartograf', e.target.value)} className="w-full h-9 px-2 rounded-lg border border-slate-200 dark:border-[#243B30] bg-white dark:bg-[#13201A]">
                <option value="Lengkap">Lengkap</option>
                <option value="Tidak Lengkap">Tidak Lengkap</option>
                <option value="N/A">N/A</option>
              </select>
            </label>
            <label className="space-y-1">
              <span className="font-semibold text-slate-700 dark:text-slate-300">MAK Kala III</span>
              <select value={form.manajemenAktifKala3 || 'Ya'} onChange={(e) => set('manajemenAktifKala3', e.target.value)} className="w-full h-9 px-2 rounded-lg border border-slate-200 dark:border-[#243B30] bg-white dark:bg-[#13201A]">
                <option value="Ya">Ya</option>
                <option value="Tidak">Tidak</option>
                <option value="N/A">N/A</option>
              </select>
            </label>
            <label className="space-y-1">
              <span className="font-semibold text-slate-700 dark:text-slate-300">Kala IV 2 Jam</span>
              <select value={form.pengawasanKala4_2Jam || 'Ya'} onChange={(e) => set('pengawasanKala4_2Jam', e.target.value)} className="w-full h-9 px-2 rounded-lg border border-slate-200 dark:border-[#243B30] bg-white dark:bg-[#13201A]">
                <option value="Ya">Ya</option>
                <option value="Tidak">Tidak</option>
                <option value="N/A">N/A</option>
              </select>
            </label>
            <label className="space-y-1">
              <span className="font-semibold text-slate-700 dark:text-slate-300">IMD 1 Jam</span>
              <select value={form.pelaksanaanImd1Jam || 'N/A'} onChange={(e) => set('pelaksanaanImd1Jam', e.target.value)} className="w-full h-9 px-2 rounded-lg border border-slate-200 dark:border-[#243B30] bg-white dark:bg-[#13201A]">
                <option value="N/A">N/A</option>
                <option value="Ya">Ya</option>
                <option value="Tidak">Tidak</option>
                <option value="Eksklusi">Eksklusi</option>
              </select>
            </label>
            <label className="space-y-1">
              <span className="font-semibold text-slate-700 dark:text-slate-300">PEB VK</span>
              <select value={form.penangananPebEklamsiaVk || 'N/A'} onChange={(e) => set('penangananPebEklamsiaVk', e.target.value)} className="w-full h-9 px-2 rounded-lg border border-slate-200 dark:border-[#243B30] bg-white dark:bg-[#13201A]">
                <option value="N/A">N/A</option>
                <option value="Sesuai SPO">Sesuai SPO</option>
                <option value="Tidak Sesuai SPO">Tidak Sesuai SPO</option>
              </select>
            </label>
            <label className="space-y-1">
              <span className="font-semibold text-slate-700 dark:text-slate-300">KB Pasca Nifas</span>
              <select value={form.pelayananKbPascaSalin || 'Tidak'} onChange={(e) => set('pelayananKbPascaSalin', e.target.value)} className="w-full h-9 px-2 rounded-lg border border-slate-200 dark:border-[#243B30] bg-white dark:bg-[#13201A]">
                {PONEK_KB_OPTIONS.map((o) => <option key={o} value={o}>{o}</option>)}
              </select>
            </label>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 p-3 rounded-xl bg-slate-50 dark:bg-[#13201A] border border-slate-200 dark:border-[#243B30]">
            <label className="space-y-1">
              <span className="font-semibold text-rose-700 dark:text-rose-300">Kategori SC (Jika Persalinan SC)</span>
              <select
                value={form.kategoriSc || 'Tidak Ada'}
                onChange={(e) => set('kategoriSc', e.target.value)}
                className="w-full h-9 px-2.5 rounded-lg border border-slate-200 dark:border-[#243B30] bg-white dark:bg-[#0F1A15]"
              >
                {KATEGORI_SC_OPTIONS.map((o) => (
                  <option key={o.value} value={o.value}>{o.label}</option>
                ))}
              </select>
            </label>
            <label className="space-y-1">
              <span className="font-semibold text-slate-700 dark:text-slate-300">Kategori Kinerja VK PONEK (Opsional)</span>
              <select
                value={form.kategoriKinerjaVk || ''}
                onChange={(e) => set('kategoriKinerjaVk', e.target.value)}
                className="w-full h-9 px-2.5 rounded-lg border border-slate-200 dark:border-[#243B30] bg-white dark:bg-[#0F1A15]"
              >
                <option value="">-- Otomatis dari Diagnosis/Tindakan --</option>
                {KINERJA_VK_PONEK_ITEMS.map((it) => (
                  <option key={it.code} value={it.code}>{it.no}. {it.label}</option>
                ))}
              </select>
            </label>
          </div>

          <div className="rounded-xl bg-blue-50/70 dark:bg-blue-950/25 border border-blue-200/80 dark:border-blue-900/50 px-3.5 py-2.5 text-[11px] text-blue-900 dark:text-blue-200">
            <strong>Catatan Register Bayi Baru Lahir:</strong> Input Register Bayi Baru Lahir dikelola oleh unit <strong>Perinatologi</strong> sehingga tidak perlu diisi di menu Kamar Bersalin (VK). Data bayi historis pada kunjungan lama tetap tersimpan aman.
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t border-slate-200 dark:border-[#1E3328]">
            <button type="button" onClick={onClose} className="px-4 py-2 rounded-lg font-semibold border border-slate-200 dark:border-[#243B30] cursor-pointer">
              Batal
            </button>
            <button type="submit" disabled={saving} className="px-4 py-2 rounded-lg font-semibold bg-blue-600 hover:bg-blue-700 text-white disabled:opacity-50 cursor-pointer">
              {saving ? 'Menyimpan...' : 'Simpan Data VK'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
