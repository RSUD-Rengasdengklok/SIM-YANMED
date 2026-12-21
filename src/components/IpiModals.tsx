import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRightLeft,
  Baby,
  BedDouble,
  HeartPulse,
  LogOut,
  Pencil,
  ShieldAlert,
  ShieldCheck,
  Stethoscope,
  Wind,
  X,
} from 'lucide-react';
import type {
  DoctorMasterItem,
  IpiBed,
  IpiBootstrapBundle,
  IpiEpisode,
  IpiReadmissionCheck,
  IpiRefItem,
  ShiftCode,
} from '../shared/types';
import {
  calcIpiKategoriBbl,
  calcIpiUsia,
  IPI_ALAT_BANTU_OPTIONS,
  IPI_BBL_KEYS,
  IPI_IDENTIFIKASI_OPTIONS,
  IPI_JENIS_INSIDEN_OPTIONS,
  IPI_RISIKO_JATUH_OPTIONS,
  IPI_SASARAN_KESELAMATAN_OPTIONS,
  IPI_STATUS_INFEKSIUS_OPTIONS,
  IPI_SURVEILANS_PPI_OPTIONS,
  IPI_UNIT_LABELS,
  IPI_UPAYA_CEGAH_JATUH_OPTIONS,
  parseIpiApgarScores,
} from '../shared/ipi';
import { detectActiveShift, formatDmy, normalizeIsoDate } from '../shared/dateUtils';
import { apiFetch } from '../lib/api';
import { IndoDateInput } from './IndoDateInput';
import { Time24Input } from './Time24Input';

function getTodayDmy(): string {
  const now = new Date();
  return `${String(now.getDate()).padStart(2, '0')}/${String(now.getMonth() + 1).padStart(2, '0')}/${now.getFullYear()}`;
}

function getNowHm(): string {
  const now = new Date();
  return `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
}

function buildDpjpOptions(doctors: DoctorMasterItem[] | undefined, references: IpiRefItem[] = []): string[] {
  const active = (doctors || [])
    .filter((d) => d.statusAktif && d.nama.trim())
    .map((d) => d.nama.trim());
  if (active.length > 0) return Array.from(new Set(active));
  const fallback = references
    .filter((r) => r.kategori === 'DPJP' && r.nilai.trim())
    .map((r) => r.nilai.trim());
  return Array.from(new Set(fallback));
}

function withPreservedOption(options: string[], currentValue: string): string[] {
  const clean = currentValue.trim();
  if (clean && !options.includes(clean)) {
    return [clean, ...options];
  }
  return options;
}

/* ============================================================================
 * 1. MODAL ADMISI ADAPTIF + DETEKTOR READMISSION OTOMATIS
 * ============================================================================ */
interface IpiAdmissionModalProps {
  open: boolean;
  beds: IpiBed[];
  references: IpiRefItem[];
  doctors?: DoctorMasterItem[];
  preselectedBedId?: string;
  onClose: () => void;
  onSuccess: (bundle: IpiBootstrapBundle, message: string) => void;
  onError: (msg: string) => void;
}

export function IpiAdmissionModal({
  open,
  beds,
  references,
  doctors,
  preselectedBedId,
  onClose,
  onSuccess,
  onError,
}: IpiAdmissionModalProps) {
  const readyBeds = useMemo(
    () => beds.filter((b) => b.isActive && b.statusBed === 'READY'),
    [beds]
  );

  const dpjpOptions = useMemo(() => buildDpjpOptions(doctors, references), [doctors, references]);
  const jaminanList = useMemo(() => references.filter((r) => r.kategori === 'JAMINAN'), [references]);
  const asalList = useMemo(() => references.filter((r) => r.kategori === 'ASAL_MASUK'), [references]);
  const icdList = useMemo(() => references.filter((r) => r.kategori === 'ICD10'), [references]);

  const [idBed, setIdBed] = useState('');
  const [noRm, setNoRm] = useState('');
  const [namaPasien, setNamaPasien] = useState('');
  const [nik, setNik] = useState('');
  const [jenisKelamin, setJenisKelamin] = useState<'L' | 'P'>('L');
  const [tglLahirDmy, setTglLahirDmy] = useState('');
  const [jenisJaminan, setJenisJaminan] = useState('BPJS Kesehatan');
  const [asalMasuk, setAsalMasuk] = useState('IGD');
  const [tglMasukDmy, setTglMasukDmy] = useState(getTodayDmy());
  const [jamMasuk, setJamMasuk] = useState(getNowHm());
  const [sifMasuk, setSifMasuk] = useState<ShiftCode>(detectActiveShift());
  const [dpjpUtama, setDpjpUtama] = useState('');
  const [dpjpKonsulen, setDpjpKonsulen] = useState('');
  const [kodeIcd10, setKodeIcd10] = useState('');
  const [diagnosisMasuk, setDiagnosisMasuk] = useState('');
  const [alatBantuNapas, setAlatBantuNapas] = useState<string>('O2 Kanul/NRM');
  const [pakaiInkubator, setPakaiInkubator] = useState(false);
  const [pakaiMonitor, setPakaiMonitor] = useState(true);
  // ICU
  const [kriteriaPrioritasIcu, setKriteriaPrioritasIcu] = useState('Prioritas 1');
  const [skorApacheSofa, setSkorApacheSofa] = useState('');
  // NICU / PERINA (14 parameter neonatal)
  const [beratLahirGram, setBeratLahirGram] = useState('');
  const [keteranganBbl, setKeteranganBbl] = useState('');
  const [kriteriaInklusiBblr, setKriteriaInklusiBblr] = useState('N/A');
  const [statusPenangananBblr, setStatusPenangananBblr] = useState('N/A');
  const [usiaGestasiMinggu, setUsiaGestasiMinggu] = useState('37');
  const [apgarMenit1, setApgarMenit1] = useState('8');
  const [apgarMenit5, setApgarMenit5] = useState('9');
  const [kriteriaAsfiksiaApgar, setKriteriaAsfiksiaApgar] = useState('Tidak');
  const [terpasangAlatNapasAsf, setTerpasangAlatNapasAsf] = useState('N/A');
  const [kriteriaInklusiAsfiksia, setKriteriaInklusiAsfiksia] = useState('N/A');
  const [tempatLahir, setTempatLahir] = useState('Dalam RSUD');
  const [eksklusiKongenitalFatal, setEksklusiKongenitalFatal] = useState(false);
  const [kasusAsfiksia, setKasusAsfiksia] = useState('Tidak');
  const [pelaksanaanImd1Jam, setPelaksanaanImd1Jam] = useState('Ya');
  const [pelaksanaanPmk, setPelaksanaanPmk] = useState('Eksklusi');
  const [edukasiAsiEksklusif, setEdukasiAsiEksklusif] = useState('Ya');
  // Keselamatan Pasien (IKP, SKP, Risiko Jatuh) & Surveilans PPI (7 field)
  const [risikoJatuh, setRisikoJatuh] = useState('Tinggi');
  const [upayaCegahJatuh, setUpayaCegahJatuh] = useState('Patuh');
  const [identifikasiPasien, setIdentifikasiPasien] = useState('Patuh');
  const [jenisInsiden, setJenisInsiden] = useState('Tidak Cedera');
  const [sasaranKeselamatan, setSasaranKeselamatan] = useState('Tidak Ada');
  const [statusInfeksius, setStatusInfeksius] = useState('Non Infeksius');
  const [surveilansPpi, setSurveilansPpi] = useState('Tidak Ada');
  const [catatanKlinis, setCatatanKlinis] = useState('');

  // Auto-readmission detector state
  const [readmCheck, setReadmCheck] = useState<IpiReadmissionCheck | null>(null);
  const [konfirmasiKasusSama, setKonfirmasiKasusSama] = useState(true);
  const [alasanMasukKembali, setAlasanMasukKembali] = useState('');
  const [dpjpSebelumnya, setDpjpSebelumnya] = useState('');
  const [checkingReadm, setCheckingReadm] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    const target = preselectedBedId || readyBeds[0]?.idBed || '';
    setIdBed(target);
    setNoRm('');
    setNamaPasien('');
    setNik('');
    setJenisKelamin('L');
    setTglLahirDmy('');
    setJenisJaminan(jaminanList[0]?.nilai || 'BPJS Kesehatan');
    setAsalMasuk('IGD');
    setTglMasukDmy(getTodayDmy());
    setJamMasuk(getNowHm());
    setSifMasuk(detectActiveShift());
    setDpjpUtama(dpjpOptions[0] || '');
    setDpjpKonsulen('');
    setKodeIcd10('');
    setDiagnosisMasuk('');
    setAlatBantuNapas('O2 Kanul/NRM');
    setPakaiMonitor(true);
    setKriteriaPrioritasIcu('Prioritas 1');
    setSkorApacheSofa('');
    setBeratLahirGram('');
    setKeteranganBbl('');
    setKriteriaInklusiBblr('N/A');
    setStatusPenangananBblr('N/A');
    setUsiaGestasiMinggu('37');
    setApgarMenit1('8');
    setApgarMenit5('9');
    setKriteriaAsfiksiaApgar('Tidak');
    setTerpasangAlatNapasAsf('N/A');
    setKriteriaInklusiAsfiksia('N/A');
    setTempatLahir('Dalam RSUD');
    setEksklusiKongenitalFatal(false);
    setKasusAsfiksia('Tidak');
    setPelaksanaanImd1Jam('Ya');
    setPelaksanaanPmk('Eksklusi');
    setEdukasiAsiEksklusif('Ya');
    setRisikoJatuh('Tinggi');
    setUpayaCegahJatuh('Patuh');
    setIdentifikasiPasien('Patuh');
    setJenisInsiden('Tidak Cedera');
    setSasaranKeselamatan('Tidak Ada');
    setStatusInfeksius('Non Infeksius');
    setSurveilansPpi('Tidak Ada');
    setCatatanKlinis('');
    setReadmCheck(null);
    setKonfirmasiKasusSama(true);
    setAlasanMasukKembali('');
    setDpjpSebelumnya('');
  }, [open, preselectedBedId, readyBeds, dpjpOptions, jaminanList]);

  const selectedBed = useMemo(() => readyBeds.find((b) => b.idBed === idBed) || null, [readyBeds, idBed]);
  const kodeUnit = selectedBed?.kodeUnit || 'ICU';
  const isNeo = kodeUnit === 'NICU' || kodeUnit === 'PERINA';

  useEffect(() => {
    if (!selectedBed) return;
    if (selectedBed.kodeUnit === 'NICU') {
      setPakaiInkubator(true);
      setAsalMasuk('PONEK / VK');
      setRisikoJatuh('Tinggi');
      setUpayaCegahJatuh('Patuh');
    } else if (selectedBed.kodeUnit === 'PERINA') {
      setPakaiInkubator(false);
      setAsalMasuk('PONEK / VK');
      setRisikoJatuh('Sedang');
      setUpayaCegahJatuh('N/A');
    } else {
      setPakaiInkubator(false);
      setRisikoJatuh('Tinggi');
      setUpayaCegahJatuh('Patuh');
    }
  }, [selectedBed]);

  // Auto-readmission check on No. RM blur / change (debounced) for ICU & PICU
  useEffect(() => {
    if (!open || (kodeUnit !== 'ICU' && kodeUnit !== 'PICU')) {
      setReadmCheck(null);
      return;
    }
    const cleanRm = noRm.trim();
    if (cleanRm.length < 4) {
      setReadmCheck(null);
      return;
    }
    const timer = window.setTimeout(async () => {
      setCheckingReadm(true);
      try {
        const qs = new URLSearchParams({
          noRm: cleanRm,
          kodeUnit,
          tglMasuk: normalizeIsoDate(tglMasukDmy),
          jamMasuk,
        });
        const res = await apiFetch<IpiReadmissionCheck>(`/api/ipi/check-readmission?${qs.toString()}`);
        setReadmCheck(res);
        if (res.isReadmission && res.dpjpSebelumnya) {
          setDpjpSebelumnya(res.dpjpSebelumnya);
        }
      } catch {
        setReadmCheck(null);
      } finally {
        setCheckingReadm(false);
      }
    }, 380);
    return () => window.clearTimeout(timer);
  }, [open, noRm, kodeUnit, tglMasukDmy, jamMasuk]);

  const usiaPreview = useMemo(() => {
    if (tglLahirDmy.length !== 10) return '';
    const res = calcIpiUsia(normalizeIsoDate(tglLahirDmy), kodeUnit, normalizeIsoDate(tglMasukDmy));
    return `${res.usiaTeks} · ${res.kategoriUsia}`;
  }, [tglLahirDmy, kodeUnit, tglMasukDmy]);

  const bblBadge = useMemo(() => {
    if (!isNeo || !beratLahirGram) return '';
    return calcIpiKategoriBbl(Number(beratLahirGram));
  }, [isNeo, beratLahirGram]);

  if (!open) return null;

  const handleIcdSelect = (val: string) => {
    const found = icdList.find((x) => x.kode === val);
    setKodeIcd10(val);
    if (found) setDiagnosisMasuk(found.nilai);
  };

  const handleBeratLahirChange = (val: string) => {
    setBeratLahirGram(val);
    const num = Number(val);
    if (!val || isNaN(num) || num <= 0) {
      setKeteranganBbl('');
      setKriteriaInklusiBblr('N/A');
      setStatusPenangananBblr('N/A');
      return;
    }
    const kat = calcIpiKategoriBbl(num);
    setKeteranganBbl(kat);
    if (num < 2500) {
      setKriteriaInklusiBblr(eksklusiKongenitalFatal ? 'Eksklusi' : 'Inklusi');
      if (kodeUnit === 'PERINA') setPelaksanaanPmk('Ya');
    } else {
      setKriteriaInklusiBblr('N/A');
      setStatusPenangananBblr('N/A');
      if (kodeUnit === 'PERINA') setPelaksanaanPmk('Eksklusi');
    }
  };

  const handleApgar1Change = (val: string) => {
    setApgarMenit1(val);
    const num = val === '' ? null : Number(val);
    if (num !== null && !isNaN(num) && num < 7) {
      setKriteriaAsfiksiaApgar('Iya');
      setKasusAsfiksia('Ya');
      setKriteriaInklusiAsfiksia('Inklusi');
      setTerpasangAlatNapasAsf(alatBantuNapas !== 'Tanpa Alat' ? 'Iya' : 'Tidak');
    } else if (num !== null && !isNaN(num) && num >= 7) {
      setKriteriaAsfiksiaApgar('Tidak');
      setKasusAsfiksia('Tidak');
      setKriteriaInklusiAsfiksia('N/A');
      setTerpasangAlatNapasAsf('N/A');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!idBed) {
      onError('Pilih bed tujuan berstatus READY terlebih dahulu.');
      return;
    }
    if (!noRm.trim() || !namaPasien.trim()) {
      onError('No. RM dan Nama Pasien wajib diisi.');
      return;
    }
    setSaving(true);
    try {
      const m1Num = isNeo && apgarMenit1 !== '' ? Number(apgarMenit1) : null;
      const m5Num = isNeo && apgarMenit5 !== '' ? Number(apgarMenit5) : null;
      const res = await apiFetch<IpiBootstrapBundle & { message?: string }>('/api/ipi/episodes', {
        method: 'POST',
        body: JSON.stringify({
          idBed,
          noRm: noRm.trim(),
          namaPasien: namaPasien.trim(),
          nik: nik.trim(),
          jenisKelamin,
          tanggalLahir: tglLahirDmy.length === 10 ? normalizeIsoDate(tglLahirDmy) : '',
          jenisJaminan,
          asalMasuk,
          tglMasuk: normalizeIsoDate(tglMasukDmy),
          jamMasuk,
          sifMasuk,
          dpjpUtama,
          dpjpKonsulen,
          kodeIcd10,
          diagnosisMasuk,
          alatBantuNapas,
          pakaiInkubator,
          pakaiMonitor,
          kriteriaPrioritasIcu,
          skorApacheSofa,
          konfirmasiKasusSama,
          alasanMasukKembali: readmCheck?.isReadmission && konfirmasiKasusSama ? alasanMasukKembali.trim() : '',
          dpjpSebelumnya:
            readmCheck?.isReadmission && konfirmasiKasusSama
              ? dpjpSebelumnya.trim() || readmCheck.dpjpSebelumnya || ''
              : '',
          beratLahirGram: isNeo && beratLahirGram ? Number(beratLahirGram) : null,
          keteranganBbl: isNeo ? keteranganBbl || bblBadge || 'N/A' : 'N/A',
          kriteriaInklusiBblr: isNeo ? kriteriaInklusiBblr : 'N/A',
          statusPenangananBblr: isNeo ? statusPenangananBblr : 'N/A',
          usiaGestasiMinggu,
          apgarMenit1: m1Num,
          apgarMenit5: m5Num,
          apgar15: isNeo ? `${m1Num ?? '-'}/${m5Num ?? '-'}` : 'N/A',
          kriteriaAsfiksiaApgar: isNeo ? kriteriaAsfiksiaApgar : 'N/A',
          terpasangAlatNapasAsf: isNeo ? terpasangAlatNapasAsf : 'N/A',
          kriteriaInklusiAsfiksia: isNeo ? kriteriaInklusiAsfiksia : 'N/A',
          tempatLahir,
          eksklusiKongenitalFatal,
          kasusAsfiksia,
          pelaksanaanImd1Jam,
          pelaksanaanPmk,
          edukasiAsiEksklusif,
          risikoJatuh,
          upayaCegahJatuh,
          identifikasiPasien,
          jenisInsiden,
          sasaranKeselamatan,
          statusInfeksius,
          surveilansPpi,
          kejadianVapHais: surveilansPpi === 'Ventilator Acquired Pneumonia',
          catatanKlinis,
        }),
      });
      onSuccess(res, res.message || 'Admisi pasien berhasil disimpan.');
      onClose();
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Gagal menyimpan admisi pasien.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-sm p-4">
      <div className="w-full max-w-3xl max-h-[92vh] flex flex-col bg-white dark:bg-[#0F1E17] border border-[#D8E6DD] dark:border-[#1F352A] rounded-2xl shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 bg-[#064E3B] text-white">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-white/15 flex items-center justify-center">
              <BedDouble className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-bold text-base">Admisi Pasien Adaptif · {IPI_UNIT_LABELS[kodeUnit]}</h3>
              <p className="text-xs text-emerald-100/90">
                Form klinis otomatis menyesuaikan indikator mutu {kodeUnit} & deteksi readmission
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-white/15 transition-colors"
            aria-label="Tutup modal admisi"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="overflow-y-auto p-6 space-y-5">
          {/* Bed & Waktu Masuk */}
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3.5">
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-600 dark:text-emerald-200/80 mb-1">
                Bed Tujuan (READY) *
              </label>
              <select
                value={idBed}
                onChange={(e) => setIdBed(e.target.value)}
                required
                className="w-full px-3.5 py-2 text-sm bg-[#F3F6F4] dark:bg-[#16261F] border border-[#DCE5DF] dark:border-[#243B31] rounded-xl text-[#0F1E17] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#15803D]/25"
              >
                {readyBeds.length === 0 && <option value="">Tidak ada bed READY</option>}
                {readyBeds.map((b) => (
                  <option key={b.idBed} value={b.idBed}>
                    {b.noBed} — {b.kodeUnit} ({b.tipeBed} · {b.lantai})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-emerald-200/80 mb-1">
                Tgl Masuk (dd/mm/yyyy)
              </label>
              <IndoDateInput value={tglMasukDmy} onChange={setTglMasukDmy} required />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-emerald-200/80 mb-1">
                Jam Masuk (24J WIB)
              </label>
              <Time24Input value={jamMasuk} onChange={setJamMasuk} />
            </div>
          </div>

          {/* Identitas Pasien */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-emerald-200/80 mb-1">
                No. Rekam Medis (No. RM) *
              </label>
              <input
                type="text"
                required
                value={noRm}
                onChange={(e) => setNoRm(e.target.value)}
                placeholder="Contoh: 00-28-45-10"
                className="w-full px-3.5 py-2 text-sm font-mono bg-[#F3F6F4] dark:bg-[#16261F] border border-[#DCE5DF] dark:border-[#243B31] rounded-xl text-[#0F1E17] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#15803D]/25"
              />
              {checkingReadm && (
                <p className="text-[11px] text-emerald-700 dark:text-emerald-400 mt-1">
                  Memeriksa riwayat readmission {kodeUnit}...
                </p>
              )}
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-600 dark:text-emerald-200/80 mb-1">
                Nama Lengkap Pasien *
              </label>
              <input
                type="text"
                required
                value={namaPasien}
                onChange={(e) => setNamaPasien(e.target.value)}
                placeholder="Tn. / Ny. / An. / By. Ny. ..."
                className="w-full px-3.5 py-2 text-sm bg-[#F3F6F4] dark:bg-[#16261F] border border-[#DCE5DF] dark:border-[#243B31] rounded-xl text-[#0F1E17] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#15803D]/25"
              />
            </div>
          </div>

          {/* Auto-Readmission Alert Banner */}
          {readmCheck?.isReadmission && (
            <div className="p-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-700/60 flex items-start gap-3">
              <AlertTriangle className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
              <div className="flex-1 text-xs space-y-2">
                <p className="font-bold text-amber-900 dark:text-amber-200">
                  DETEKSI READMISSION OTOMATIS ({kodeUnit} &lt;{readmCheck.thresholdHours} JAM)
                </p>
                <p className="text-amber-800 dark:text-amber-300/90">
                  No. RM <span className="font-mono font-bold">{noRm.toUpperCase()}</span> tercatat keluar hidup dari {kodeUnit} pada{' '}
                  <span className="font-mono font-semibold">{formatDmy(readmCheck.tglKeluarSebelumnya || '')}</span> (selisih{' '}
                  <span className="font-mono font-bold">{readmCheck.jamSelisih} jam</span>) · Diagnosis sebelumnya:{' '}
                  <span className="font-semibold">{readmCheck.diagnosisSebelumnya}</span>
                  {readmCheck.dpjpSebelumnya ? (
                    <>
                      {' '}
                      · DPJP sebelumnya: <span className="font-semibold">{readmCheck.dpjpSebelumnya}</span>
                    </>
                  ) : null}
                  .
                </p>
                <label className="inline-flex items-center gap-2 font-semibold text-amber-950 dark:text-amber-100 cursor-pointer pt-0.5">
                  <input
                    type="checkbox"
                    checked={konfirmasiKasusSama}
                    onChange={(e) => setKonfirmasiKasusSama(e.target.checked)}
                    className="rounded border-amber-400 text-amber-600 focus:ring-amber-500"
                  />
                  Konfirmasi kasus / diagnosis sama (masuk numerator IMU Readmission {kodeUnit})
                </label>

                {konfirmasiKasusSama && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1.5 border-t border-amber-200/80 dark:border-amber-800/60">
                    <div>
                      <label className="block text-[11px] font-bold text-amber-900 dark:text-amber-200 mb-1">
                        Alasan Masuk Kembali (Readmisi)
                      </label>
                      <input
                        type="text"
                        value={alasanMasukKembali}
                        onChange={(e) => setAlasanMasukKembali(e.target.value)}
                        placeholder="Contoh: Sesak napas memberat / kejang berulang pasca step-down"
                        className="w-full px-3 py-1.5 text-xs bg-white dark:bg-[#0F1E17] border border-amber-300 dark:border-amber-700/70 rounded-xl text-[#0F1E17] dark:text-white focus:outline-none focus:ring-2 focus:ring-amber-500/30"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-amber-900 dark:text-amber-200 mb-1">
                        DPJP Sebelumnya
                      </label>
                      <select
                        value={dpjpSebelumnya}
                        onChange={(e) => setDpjpSebelumnya(e.target.value)}
                        className="w-full px-3 py-1.5 text-xs bg-white dark:bg-[#0F1E17] border border-amber-300 dark:border-amber-700/70 rounded-xl text-[#0F1E17] dark:text-white focus:outline-none focus:ring-2 focus:ring-amber-500/30"
                      >
                        <option value="">-- Pilih DPJP Sebelumnya --</option>
                        {withPreservedOption(dpjpOptions, dpjpSebelumnya).map((name) => (
                          <option key={name} value={name}>
                            {name}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Demografi & Asal Masuk */}
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3.5">
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-emerald-200/80 mb-1">
                Jenis Kelamin
              </label>
              <select
                value={jenisKelamin}
                onChange={(e) => setJenisKelamin(e.target.value as 'L' | 'P')}
                className="w-full px-3 py-2 text-sm bg-[#F3F6F4] dark:bg-[#16261F] border border-[#DCE5DF] dark:border-[#243B31] rounded-xl text-[#0F1E17] dark:text-white"
              >
                <option value="L">Laki-laki</option>
                <option value="P">Perempuan</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-emerald-200/80 mb-1">
                Tgl Lahir (dd/mm/yyyy)
              </label>
              <IndoDateInput value={tglLahirDmy} onChange={setTglLahirDmy} />
              {usiaPreview && (
                <p className="text-[11px] font-mono text-emerald-700 dark:text-emerald-400 mt-0.5">{usiaPreview}</p>
              )}
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-emerald-200/80 mb-1">
                Jaminan
              </label>
              <select
                value={jenisJaminan}
                onChange={(e) => setJenisJaminan(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-[#F3F6F4] dark:bg-[#16261F] border border-[#DCE5DF] dark:border-[#243B31] rounded-xl text-[#0F1E17] dark:text-white"
              >
                {jaminanList.map((j) => (
                  <option key={j.id} value={j.nilai}>{j.nilai}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-emerald-200/80 mb-1">
                Asal Masuk / Shift
              </label>
              <div className="flex gap-1.5">
                <select
                  value={asalMasuk}
                  onChange={(e) => setAsalMasuk(e.target.value)}
                  className="flex-1 min-w-0 px-2.5 py-2 text-xs bg-[#F3F6F4] dark:bg-[#16261F] border border-[#DCE5DF] dark:border-[#243B31] rounded-xl text-[#0F1E17] dark:text-white"
                >
                  {asalList.map((a) => (
                    <option key={a.id} value={a.nilai}>{a.nilai}</option>
                  ))}
                </select>
                <select
                  value={sifMasuk}
                  onChange={(e) => setSifMasuk(e.target.value as ShiftCode)}
                  className="w-20 px-2 py-2 text-xs font-mono bg-[#F3F6F4] dark:bg-[#16261F] border border-[#DCE5DF] dark:border-[#243B31] rounded-xl text-[#0F1E17] dark:text-white"
                >
                  <option value="SIF 1">SIF 1</option>
                  <option value="SIF 2">SIF 2</option>
                  <option value="SIF 3">SIF 3</option>
                </select>
              </div>
            </div>
          </div>

          {/* DPJP & Diagnosis ICD-10 */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-emerald-200/80 mb-1">
                DPJP Utama
              </label>
              <select
                value={dpjpUtama}
                onChange={(e) => setDpjpUtama(e.target.value)}
                className="w-full px-3.5 py-2 text-sm bg-[#F3F6F4] dark:bg-[#16261F] border border-[#DCE5DF] dark:border-[#243B31] rounded-xl text-[#0F1E17] dark:text-white"
              >
                {withPreservedOption(dpjpOptions, dpjpUtama).map((name) => (
                  <option key={name} value={name}>{name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-emerald-200/80 mb-1">
                DPJP Konsulen (Opsional)
              </label>
              <select
                value={dpjpKonsulen}
                onChange={(e) => setDpjpKonsulen(e.target.value)}
                className="w-full px-3.5 py-2 text-sm bg-[#F3F6F4] dark:bg-[#16261F] border border-[#DCE5DF] dark:border-[#243B31] rounded-xl text-[#0F1E17] dark:text-white"
              >
                <option value="">-- Tidak Ada --</option>
                {withPreservedOption(dpjpOptions, dpjpKonsulen).map((name) => (
                  <option key={name} value={name}>{name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-emerald-200/80 mb-1">
                Pilih Cepat ICD-10 Kritis/Neonatal
              </label>
              <select
                value={kodeIcd10}
                onChange={(e) => handleIcdSelect(e.target.value)}
                className="w-full px-3.5 py-2 text-sm bg-[#F3F6F4] dark:bg-[#16261F] border border-[#DCE5DF] dark:border-[#243B31] rounded-xl text-[#0F1E17] dark:text-white"
              >
                <option value="">-- Pilih Kode ICD-10 --</option>
                {icdList.map((ic) => (
                  <option key={ic.id} value={ic.kode}>
                    {ic.kode} — {ic.nilai}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-emerald-200/80 mb-1">
                Diagnosis Masuk
              </label>
              <input
                type="text"
                value={diagnosisMasuk}
                onChange={(e) => setDiagnosisMasuk(e.target.value)}
                placeholder="Diagnosis kerja saat masuk"
                className="w-full px-3.5 py-2 text-sm bg-[#F3F6F4] dark:bg-[#16261F] border border-[#DCE5DF] dark:border-[#243B31] rounded-xl text-[#0F1E17] dark:text-white"
              />
            </div>
          </div>

          {/* Life-Support Equipment */}
          <div className="p-4 rounded-xl bg-[#F3F8F5] dark:bg-[#13261E] border border-[#D4E6DB] dark:border-[#233F32] space-y-3">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#064E3B] dark:text-emerald-300">
              <Wind className="w-4 h-4" /> Alat Bantu Hidup (Life-Support)
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-center">
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-emerald-200/80 mb-1">
                  Alat Bantu Napas
                </label>
                <select
                  value={alatBantuNapas}
                  onChange={(e) => setAlatBantuNapas(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-white dark:bg-[#0F1E17] border border-[#DCE5DF] dark:border-[#243B31] rounded-xl text-[#0F1E17] dark:text-white"
                >
                  {IPI_ALAT_BANTU_OPTIONS.map((opt) => (
                    <option key={opt} value={opt}>{opt}</option>
                  ))}
                </select>
              </div>
              <label className="flex items-center gap-2.5 text-sm font-medium text-slate-700 dark:text-slate-200 pt-4 cursor-pointer">
                <input
                  type="checkbox"
                  checked={pakaiInkubator}
                  onChange={(e) => setPakaiInkubator(e.target.checked)}
                  className="w-4 h-4 rounded text-[#15803D] focus:ring-[#15803D]"
                />
                Memakai Baby Incubator
              </label>
              <label className="flex items-center gap-2.5 text-sm font-medium text-slate-700 dark:text-slate-200 pt-4 cursor-pointer">
                <input
                  type="checkbox"
                  checked={pakaiMonitor}
                  onChange={(e) => setPakaiMonitor(e.target.checked)}
                  className="w-4 h-4 rounded text-[#15803D] focus:ring-[#15803D]"
                />
                Terpasang Patient Monitor
              </label>
            </div>
          </div>

          {/* Adaptive Unit-Specific Clinical Block */}
          {kodeUnit === 'ICU' && (
            <div className="p-4 rounded-xl bg-emerald-50/60 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800/60 space-y-3">
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#064E3B] dark:text-emerald-300">
                <HeartPulse className="w-4 h-4" /> Parameter Klinis Khusus ICU
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-emerald-200/80 mb-1">
                    Kriteria Prioritas Masuk ICU
                  </label>
                  <select
                    value={kriteriaPrioritasIcu}
                    onChange={(e) => setKriteriaPrioritasIcu(e.target.value)}
                    className="w-full px-3.5 py-2 text-sm bg-white dark:bg-[#0F1E17] border border-[#DCE5DF] dark:border-[#243B31] rounded-xl text-[#0F1E17] dark:text-white"
                  >
                    <option value="Prioritas 1">Prioritas 1 (Sakit Kritis / Tidak Stabil)</option>
                    <option value="Prioritas 2">Prioritas 2 (Pemantauan Intensif Risiko Tinggi)</option>
                    <option value="Prioritas 3">Prioritas 3 (Kritis dengan Kemungkinan Pulih Kecil)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-emerald-200/80 mb-1">
                    Skor APACHE II / SOFA
                  </label>
                  <input
                    type="text"
                    value={skorApacheSofa}
                    onChange={(e) => setSkorApacheSofa(e.target.value)}
                    placeholder="Contoh: APACHE II: 18 / SOFA: 8"
                    className="w-full px-3.5 py-2 text-sm font-mono bg-white dark:bg-[#0F1E17] border border-[#DCE5DF] dark:border-[#243B31] rounded-xl text-[#0F1E17] dark:text-white"
                  />
                </div>
              </div>
            </div>
          )}

          {isNeo && (
            <div className="p-4 rounded-xl bg-emerald-50/70 dark:bg-[#12261E] border border-[#C6E2D1] dark:border-[#244537] space-y-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#064E3B] dark:text-emerald-300">
                  <Baby className="w-4 h-4" /> Parameter Neonatal Lengkap ({kodeUnit} · 14 Indikator)
                </div>
                {bblBadge && (
                  <span className="px-2.5 py-0.5 rounded-md text-xs font-mono font-bold bg-[#064E3B] text-white">
                    {bblBadge}
                  </span>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-emerald-200/80 mb-1">
                    Berat Lahir (gram)
                  </label>
                  <input
                    type="number"
                    min={300}
                    max={6500}
                    value={beratLahirGram}
                    onChange={(e) => handleBeratLahirChange(e.target.value)}
                    placeholder="Contoh: 1850"
                    className="w-full px-3 py-2 text-sm font-mono bg-white dark:bg-[#0F1E17] border border-[#DCE5DF] dark:border-[#243B31] rounded-xl text-[#0F1E17] dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-emerald-200/80 mb-1">
                    Keterangan BBL
                  </label>
                  <select
                    value={keteranganBbl || bblBadge || ''}
                    onChange={(e) => setKeteranganBbl(e.target.value)}
                    className="w-full px-2.5 py-2 text-xs bg-white dark:bg-[#0F1E17] border border-[#DCE5DF] dark:border-[#243B31] rounded-xl text-[#0F1E17] dark:text-white"
                  >
                    <option value="">-- Otomatis dari Gram --</option>
                    {IPI_BBL_KEYS.map((k) => (
                      <option key={k} value={k}>{k}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-emerald-200/80 mb-1">
                    Gestasi (Minggu)
                  </label>
                  <input
                    type="text"
                    value={usiaGestasiMinggu}
                    onChange={(e) => setUsiaGestasiMinggu(e.target.value)}
                    placeholder="34"
                    className="w-full px-3 py-2 text-sm font-mono bg-white dark:bg-[#0F1E17] border border-[#DCE5DF] dark:border-[#243B31] rounded-xl text-[#0F1E17] dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-emerald-200/80 mb-1">
                    Tempat Lahir
                  </label>
                  <select
                    value={tempatLahir}
                    onChange={(e) => setTempatLahir(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-white dark:bg-[#0F1E17] border border-[#DCE5DF] dark:border-[#243B31] rounded-xl text-[#0F1E17] dark:text-white"
                  >
                    <option value="Dalam RSUD">Dalam RSUD (Inborn)</option>
                    <option value="Luar RSUD / Rujukan">Luar RSUD (Outborn)</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-emerald-200/80 mb-1">
                    APGAR Menit 1 (0–10)
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={10}
                    value={apgarMenit1}
                    onChange={(e) => handleApgar1Change(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono bg-white dark:bg-[#0F1E17] border border-[#DCE5DF] dark:border-[#243B31] rounded-xl text-[#0F1E17] dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-emerald-200/80 mb-1">
                    APGAR Menit 5 (0–10)
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={10}
                    value={apgarMenit5}
                    onChange={(e) => setApgarMenit5(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono bg-white dark:bg-[#0F1E17] border border-[#DCE5DF] dark:border-[#243B31] rounded-xl text-[#0F1E17] dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-emerald-200/80 mb-1">
                    Kriteria Asfiksia (APGAR &lt;7)
                  </label>
                  <select
                    value={kriteriaAsfiksiaApgar}
                    onChange={(e) => {
                      setKriteriaAsfiksiaApgar(e.target.value);
                      setKasusAsfiksia(e.target.value === 'Iya' ? 'Ya' : 'Tidak');
                    }}
                    className="w-full px-3 py-2 text-sm bg-white dark:bg-[#0F1E17] border border-[#DCE5DF] dark:border-[#243B31] rounded-xl text-[#0F1E17] dark:text-white"
                  >
                    <option value="Tidak">Tidak</option>
                    <option value="Iya">Iya (Asfiksia)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-emerald-200/80 mb-1">
                    Terpasang Alat Napas Asf.
                  </label>
                  <select
                    value={terpasangAlatNapasAsf}
                    onChange={(e) => setTerpasangAlatNapasAsf(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-white dark:bg-[#0F1E17] border border-[#DCE5DF] dark:border-[#243B31] rounded-xl text-[#0F1E17] dark:text-white"
                  >
                    <option value="N/A">N/A</option>
                    <option value="Iya">Iya</option>
                    <option value="Tidak">Tidak</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 items-center">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-emerald-200/80 mb-1">
                    Kriteria Inklusi BBLR
                  </label>
                  <select
                    value={kriteriaInklusiBblr}
                    onChange={(e) => setKriteriaInklusiBblr(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-white dark:bg-[#0F1E17] border border-[#DCE5DF] dark:border-[#243B31] rounded-xl text-[#0F1E17] dark:text-white"
                  >
                    <option value="N/A">N/A</option>
                    <option value="Inklusi">Inklusi</option>
                    <option value="Eksklusi">Eksklusi</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-emerald-200/80 mb-1">
                    Penanganan BBLR
                  </label>
                  <select
                    value={statusPenangananBblr}
                    onChange={(e) => setStatusPenangananBblr(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-white dark:bg-[#0F1E17] border border-[#DCE5DF] dark:border-[#243B31] rounded-xl text-[#0F1E17] dark:text-white"
                  >
                    <option value="N/A">Belum Ditentukan</option>
                    <option value="Berhasil">Berhasil</option>
                    <option value="Tidak Berhasil">Tidak Berhasil</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-emerald-200/80 mb-1">
                    Kriteria Inklusi Asfiksia
                  </label>
                  <select
                    value={kriteriaInklusiAsfiksia}
                    onChange={(e) => setKriteriaInklusiAsfiksia(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-white dark:bg-[#0F1E17] border border-[#DCE5DF] dark:border-[#243B31] rounded-xl text-[#0F1E17] dark:text-white"
                  >
                    <option value="N/A">N/A</option>
                    <option value="Inklusi">Inklusi</option>
                    <option value="Eksklusi">Eksklusi</option>
                  </select>
                </div>
                <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-200 pt-4 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={eksklusiKongenitalFatal}
                    onChange={(e) => {
                      setEksklusiKongenitalFatal(e.target.checked);
                      if (e.target.checked) setKriteriaInklusiBblr('Eksklusi');
                    }}
                    className="rounded text-[#15803D]"
                  />
                  Eksklusi Kongenital Fatal
                </label>
              </div>

              {kodeUnit === 'PERINA' && (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1 border-t border-[#C6E2D1] dark:border-[#244537]">
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 dark:text-emerald-200/80 mb-1">
                      Pelaksanaan IMD 1 Jam
                    </label>
                    <select
                      value={pelaksanaanImd1Jam}
                      onChange={(e) => setPelaksanaanImd1Jam(e.target.value)}
                      className="w-full px-3 py-2 text-sm bg-white dark:bg-[#0F1E17] border border-[#DCE5DF] dark:border-[#243B31] rounded-xl text-[#0F1E17] dark:text-white"
                    >
                      <option value="Ya">Ya</option>
                      <option value="Tidak">Tidak</option>
                      <option value="Eksklusi">Eksklusi Medis</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 dark:text-emerald-200/80 mb-1">
                      Perawatan Metode Kanguru (PMK)
                    </label>
                    <select
                      value={pelaksanaanPmk}
                      onChange={(e) => setPelaksanaanPmk(e.target.value)}
                      className="w-full px-3 py-2 text-sm bg-white dark:bg-[#0F1E17] border border-[#DCE5DF] dark:border-[#243B31] rounded-xl text-[#0F1E17] dark:text-white"
                    >
                      <option value="Ya">Ya</option>
                      <option value="Tidak">Tidak</option>
                      <option value="Eksklusi">Eksklusi / Non-BBLR</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 dark:text-emerald-200/80 mb-1">
                      Edukasi ASI Eksklusif
                    </label>
                    <select
                      value={edukasiAsiEksklusif}
                      onChange={(e) => setEdukasiAsiEksklusif(e.target.value)}
                      className="w-full px-3 py-2 text-sm bg-white dark:bg-[#0F1E17] border border-[#DCE5DF] dark:border-[#243B31] rounded-xl text-[#0F1E17] dark:text-white"
                    >
                      <option value="Ya">Ya (Teredukasi)</option>
                      <option value="Tidak">Tidak</option>
                    </select>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Pemantauan Keselamatan Pasien (IKP, SKP, Risiko Jatuh) & Surveilans PPI */}
          <div className="p-4 rounded-xl bg-[#F3F8F5] dark:bg-[#13261E] border border-[#D4E6DB] dark:border-[#233F32] space-y-3">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#064E3B] dark:text-emerald-300">
              <ShieldCheck className="w-4 h-4" /> Keselamatan Pasien (IKP, SKP, Risiko Jatuh) & Surveilans PPI
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-emerald-200/80 mb-1">
                  Risiko Jatuh
                </label>
                <select
                  value={risikoJatuh}
                  onChange={(e) => {
                    setRisikoJatuh(e.target.value);
                    setUpayaCegahJatuh(e.target.value === 'Tinggi' ? 'Patuh' : 'N/A');
                  }}
                  className="w-full px-3 py-2 text-sm bg-white dark:bg-[#0F1E17] border border-[#DCE5DF] dark:border-[#243B31] rounded-xl text-[#0F1E17] dark:text-white"
                >
                  {IPI_RISIKO_JATUH_OPTIONS.map((o) => (
                    <option key={o} value={o}>{o}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-emerald-200/80 mb-1">
                  Upaya Cegah Jatuh (IMU SKP)
                </label>
                <select
                  value={upayaCegahJatuh}
                  onChange={(e) => setUpayaCegahJatuh(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-white dark:bg-[#0F1E17] border border-[#DCE5DF] dark:border-[#243B31] rounded-xl text-[#0F1E17] dark:text-white"
                >
                  {IPI_UPAYA_CEGAH_JATUH_OPTIONS.map((o) => (
                    <option key={o} value={o}>{o}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-emerald-200/80 mb-1">
                  Identifikasi Pasien (SKP 1)
                </label>
                <select
                  value={identifikasiPasien}
                  onChange={(e) => setIdentifikasiPasien(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-white dark:bg-[#0F1E17] border border-[#DCE5DF] dark:border-[#243B31] rounded-xl text-[#0F1E17] dark:text-white"
                >
                  {IPI_IDENTIFIKASI_OPTIONS.map((o) => (
                    <option key={o} value={o}>{o}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-emerald-200/80 mb-1">
                  Jenis Insiden (IKP)
                </label>
                <select
                  value={jenisInsiden}
                  onChange={(e) => setJenisInsiden(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-white dark:bg-[#0F1E17] border border-[#DCE5DF] dark:border-[#243B31] rounded-xl text-[#0F1E17] dark:text-white"
                >
                  {IPI_JENIS_INSIDEN_OPTIONS.map((o) => (
                    <option key={o} value={o}>{o}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-emerald-200/80 mb-1">
                  Sasaran Keselamatan (SKP)
                </label>
                <select
                  value={sasaranKeselamatan}
                  onChange={(e) => setSasaranKeselamatan(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-white dark:bg-[#0F1E17] border border-[#DCE5DF] dark:border-[#243B31] rounded-xl text-[#0F1E17] dark:text-white"
                >
                  {IPI_SASARAN_KESELAMATAN_OPTIONS.map((o) => (
                    <option key={o} value={o}>{o}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-emerald-200/80 mb-1">
                  Status Pasien / Surveilans PPI
                </label>
                <div className="grid grid-cols-2 gap-1.5">
                  <select
                    value={statusInfeksius}
                    onChange={(e) => setStatusInfeksius(e.target.value)}
                    className="w-full px-2 py-2 text-xs bg-white dark:bg-[#0F1E17] border border-[#DCE5DF] dark:border-[#243B31] rounded-xl text-[#0F1E17] dark:text-white"
                  >
                    {IPI_STATUS_INFEKSIUS_OPTIONS.map((o) => (
                      <option key={o} value={o}>{o}</option>
                    ))}
                  </select>
                  <select
                    value={surveilansPpi}
                    onChange={(e) => setSurveilansPpi(e.target.value)}
                    className="w-full px-2 py-2 text-xs bg-white dark:bg-[#0F1E17] border border-[#DCE5DF] dark:border-[#243B31] rounded-xl text-[#0F1E17] dark:text-white"
                  >
                    {IPI_SURVEILANS_PPI_OPTIONS.map((o) => (
                      <option key={o} value={o}>{o}</option>
                    ))}
                  </select>
                </div>
              </div>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-emerald-200/80 mb-1">
              Catatan Klinis Awal
            </label>
            <textarea
              rows={2}
              value={catatanKlinis}
              onChange={(e) => setCatatanKlinis(e.target.value)}
              placeholder="Ringkasan kondisi hemodinamik, tanda vital, atau instruksi awal DPJP..."
              className="w-full px-3.5 py-2 text-sm bg-[#F3F6F4] dark:bg-[#16261F] border border-[#DCE5DF] dark:border-[#243B31] rounded-xl text-[#0F1E17] dark:text-white"
            />
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-[#DCE5DF] dark:border-[#1F352A]">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-semibold rounded-xl border border-[#DCE5DF] dark:border-[#243B31] text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#16261F]"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={saving || readyBeds.length === 0}
              className="px-5 py-2 text-sm font-bold rounded-xl bg-[#064E3B] hover:bg-[#065F46] text-white disabled:opacity-50"
            >
              {saving ? 'Menyimpan...' : 'Simpan Admisi Pasien'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

/* ============================================================================
 * 2. MODAL EDIT LENGKAP EPISODE PASIEN (AKTIF & RIWAYAT KELUAR)
 * ============================================================================ */
interface IpiEditEpisodeModalProps {
  episode: IpiEpisode | null;
  references: IpiRefItem[];
  doctors?: DoctorMasterItem[];
  onClose: () => void;
  onSuccess: (bundle: IpiBootstrapBundle, message: string) => void;
  onError: (msg: string) => void;
}

export function IpiEditEpisodeModal({
  episode,
  references,
  doctors,
  onClose,
  onSuccess,
  onError,
}: IpiEditEpisodeModalProps) {
  const dpjpOptions = useMemo(() => buildDpjpOptions(doctors, references), [doctors, references]);
  const jaminanList = useMemo(() => references.filter((r) => r.kategori === 'JAMINAN'), [references]);
  const asalList = useMemo(() => references.filter((r) => r.kategori === 'ASAL_MASUK'), [references]);
  const icdList = useMemo(() => references.filter((r) => r.kategori === 'ICD10'), [references]);
  const caraKeluarList = useMemo(() => references.filter((r) => r.kategori === 'CARA_KELUAR'), [references]);

  // Identitas & Admisi
  const [tglMasukDmy, setTglMasukDmy] = useState('');
  const [jamMasuk, setJamMasuk] = useState('08:00');
  const [sifMasuk, setSifMasuk] = useState<ShiftCode>('SIF 1');
  const [noRm, setNoRm] = useState('');
  const [namaPasien, setNamaPasien] = useState('');
  const [nik, setNik] = useState('');
  const [jenisKelamin, setJenisKelamin] = useState<'L' | 'P'>('L');
  const [tglLahirDmy, setTglLahirDmy] = useState('');
  const [jenisJaminan, setJenisJaminan] = useState('BPJS Kesehatan');
  const [asalMasuk, setAsalMasuk] = useState('IGD');
  const [dpjpUtama, setDpjpUtama] = useState('');
  const [dpjpKonsulen, setDpjpKonsulen] = useState('');
  const [kodeIcd10, setKodeIcd10] = useState('');
  const [diagnosisMasuk, setDiagnosisMasuk] = useState('');
  // Alat Bantu Hidup
  const [alatBantuNapas, setAlatBantuNapas] = useState('O2 Kanul/NRM');
  const [tglMulaiVentDmy, setTglMulaiVentDmy] = useState('');
  const [tglLepasVentDmy, setTglLepasVentDmy] = useState('');
  const [pakaiInkubator, setPakaiInkubator] = useState(false);
  const [pakaiMonitor, setPakaiMonitor] = useState(true);
  // ICU / PICU & Readmisi
  const [kriteriaPrioritasIcu, setKriteriaPrioritasIcu] = useState('Prioritas 1');
  const [skorApacheSofa, setSkorApacheSofa] = useState('');
  const [kejadianJatuhCacat, setKejadianJatuhCacat] = useState(false);
  const [kondisiPindahRanap, setKondisiPindahRanap] = useState('N/A');
  const [kejadianVapHais, setKejadianVapHais] = useState(false);
  const [isReadmission, setIsReadmission] = useState(false);
  const [alasanMasukKembali, setAlasanMasukKembali] = useState('');
  const [dpjpSebelumnya, setDpjpSebelumnya] = useState('');
  // Neonatal (14 Parameter)
  const [beratLahirGram, setBeratLahirGram] = useState('');
  const [keteranganBbl, setKeteranganBbl] = useState('');
  const [kriteriaInklusiBblr, setKriteriaInklusiBblr] = useState('N/A');
  const [statusPenangananBblr, setStatusPenangananBblr] = useState('N/A');
  const [usiaGestasiMinggu, setUsiaGestasiMinggu] = useState('');
  const [apgarMenit1, setApgarMenit1] = useState('');
  const [apgarMenit5, setApgarMenit5] = useState('');
  const [kriteriaAsfiksiaApgar, setKriteriaAsfiksiaApgar] = useState('Tidak');
  const [terpasangAlatNapasAsf, setTerpasangAlatNapasAsf] = useState('N/A');
  const [kriteriaInklusiAsfiksia, setKriteriaInklusiAsfiksia] = useState('N/A');
  const [tempatLahir, setTempatLahir] = useState('Dalam RSUD');
  const [eksklusiKongenitalFatal, setEksklusiKongenitalFatal] = useState(false);
  const [kasusAsfiksia, setKasusAsfiksia] = useState('Tidak');
  const [outcomeAsfiksia, setOutcomeAsfiksia] = useState('N/A');
  const [pelaksanaanImd1Jam, setPelaksanaanImd1Jam] = useState('Ya');
  const [pelaksanaanPmk, setPelaksanaanPmk] = useState('Eksklusi');
  const [edukasiAsiEksklusif, setEdukasiAsiEksklusif] = useState('Ya');
  // Keselamatan Pasien & Surveilans PPI (7 field)
  const [risikoJatuh, setRisikoJatuh] = useState('Sedang');
  const [upayaCegahJatuh, setUpayaCegahJatuh] = useState('N/A');
  const [identifikasiPasien, setIdentifikasiPasien] = useState('Patuh');
  const [jenisInsiden, setJenisInsiden] = useState('Tidak Cedera');
  const [sasaranKeselamatan, setSasaranKeselamatan] = useState('Tidak Ada');
  const [statusInfeksius, setStatusInfeksius] = useState('Non Infeksius');
  const [surveilansPpi, setSurveilansPpi] = useState('Tidak Ada');
  // Data Kepulangan (untuk Riwayat / Non-DIRAWAT)
  const [tglKeluarDmy, setTglKeluarDmy] = useState('');
  const [jamKeluar, setJamKeluar] = useState('');
  const [caraKeluar, setCaraKeluar] = useState('');
  const [diagnosisKeluar, setDiagnosisKeluar] = useState('');
  const [unitTujuanPindah, setUnitTujuanPindah] = useState('');
  const [catatanKlinis, setCatatanKlinis] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!episode) return;
    const parsedApgar = parseIpiApgarScores(episode.apgar15);
    setTglMasukDmy(episode.tglMasuk ? formatDmy(episode.tglMasuk) : getTodayDmy());
    setJamMasuk(episode.jamMasuk || '08:00');
    setSifMasuk(episode.sifMasuk || 'SIF 1');
    setNoRm(episode.noRm);
    setNamaPasien(episode.namaPasien);
    setNik(episode.nik || '');
    setJenisKelamin(episode.jenisKelamin || 'L');
    setTglLahirDmy(episode.tanggalLahir ? formatDmy(episode.tanggalLahir) : '');
    setJenisJaminan(episode.jenisJaminan || 'BPJS Kesehatan');
    setAsalMasuk(episode.asalMasuk || 'IGD');
    setDpjpUtama(episode.dpjpUtama || '');
    setDpjpKonsulen(episode.dpjpKonsulen || '');
    setKodeIcd10(episode.kodeIcd10 || '');
    setDiagnosisMasuk(episode.diagnosisMasuk || '');
    setAlatBantuNapas(episode.alatBantuNapas || 'Tanpa Alat');
    setTglMulaiVentDmy(episode.tglMulaiVentilator ? formatDmy(episode.tglMulaiVentilator) : '');
    setTglLepasVentDmy(episode.tglLepasVentilator ? formatDmy(episode.tglLepasVentilator) : '');
    setPakaiInkubator(episode.pakaiInkubator);
    setPakaiMonitor(episode.pakaiMonitor);
    setKriteriaPrioritasIcu(episode.kriteriaPrioritasIcu || 'Prioritas 1');
    setSkorApacheSofa(episode.skorApacheSofa === 'N/A' ? '' : episode.skorApacheSofa);
    setKejadianJatuhCacat(episode.kejadianJatuhCacat);
    setKondisiPindahRanap(episode.kondisiPindahRanap || 'N/A');
    setKejadianVapHais(episode.kejadianVapHais);
    setIsReadmission(
      episode.kodeUnit === 'ICU'
        ? Boolean(episode.isReadmissionIcu72j)
        : episode.kodeUnit === 'PICU'
          ? Boolean(episode.isReadmissionPicu48j)
          : false
    );
    setAlasanMasukKembali(episode.alasanMasukKembali || '');
    setDpjpSebelumnya(episode.dpjpSebelumnya || '');
    setBeratLahirGram(episode.beratLahirGram !== null && episode.beratLahirGram !== undefined ? String(episode.beratLahirGram) : '');
    setKeteranganBbl(episode.keteranganBbl && episode.keteranganBbl !== 'N/A' ? episode.keteranganBbl : episode.kategoriBbl !== 'N/A' ? episode.kategoriBbl : '');
    setKriteriaInklusiBblr(episode.kriteriaInklusiBblr || 'N/A');
    setStatusPenangananBblr(episode.statusPenangananBblr || 'N/A');
    setUsiaGestasiMinggu(episode.usiaGestasiMinggu === 'N/A' ? '' : episode.usiaGestasiMinggu);
    const m1 = episode.apgarMenit1 !== null && episode.apgarMenit1 !== undefined ? episode.apgarMenit1 : parsedApgar.m1;
    const m5 = episode.apgarMenit5 !== null && episode.apgarMenit5 !== undefined ? episode.apgarMenit5 : parsedApgar.m5;
    setApgarMenit1(m1 !== null ? String(m1) : '');
    setApgarMenit5(m5 !== null ? String(m5) : '');
    setKriteriaAsfiksiaApgar(episode.kriteriaAsfiksiaApgar && episode.kriteriaAsfiksiaApgar !== 'N/A' ? episode.kriteriaAsfiksiaApgar : episode.kasusAsfiksia === 'Ya' ? 'Iya' : 'Tidak');
    setTerpasangAlatNapasAsf(episode.terpasangAlatNapasAsf || 'N/A');
    setKriteriaInklusiAsfiksia(episode.kriteriaInklusiAsfiksia || 'N/A');
    setTempatLahir(episode.tempatLahir === 'N/A' ? 'Dalam RSUD' : episode.tempatLahir);
    setEksklusiKongenitalFatal(episode.eksklusiKongenitalFatal);
    setKasusAsfiksia(episode.kasusAsfiksia || 'Tidak');
    setOutcomeAsfiksia(episode.outcomeAsfiksia || 'N/A');
    setPelaksanaanImd1Jam(episode.pelaksanaanImd1Jam || 'Ya');
    setPelaksanaanPmk(episode.pelaksanaanPmk || 'Eksklusi');
    setEdukasiAsiEksklusif(episode.edukasiAsiEksklusif || 'Ya');
    setRisikoJatuh(episode.risikoJatuh || 'Sedang');
    setUpayaCegahJatuh(episode.upayaCegahJatuh || 'N/A');
    setIdentifikasiPasien(episode.identifikasiPasien || 'Patuh');
    setJenisInsiden(episode.jenisInsiden || 'Tidak Cedera');
    setSasaranKeselamatan(episode.sasaranKeselamatan || 'Tidak Ada');
    setStatusInfeksius(episode.statusInfeksius || 'Non Infeksius');
    setSurveilansPpi(episode.surveilansPpi || (episode.kejadianVapHais ? 'Ventilator Acquired Pneumonia' : 'Tidak Ada'));
    setTglKeluarDmy(episode.tglKeluar ? formatDmy(episode.tglKeluar) : '');
    setJamKeluar(episode.jamKeluar || '');
    setCaraKeluar(episode.caraKeluar || '');
    setDiagnosisKeluar(episode.diagnosisKeluar || '');
    setUnitTujuanPindah(episode.unitTujuanPindah || '');
    setCatatanKlinis(episode.catatanKlinis || '');
  }, [episode]);

  if (!episode) return null;

  const isNeo = episode.kodeUnit === 'NICU' || episode.kodeUnit === 'PERINA';
  const isHistory = episode.statusRawat !== 'DIRAWAT';
  const liveBblBadge = isNeo && beratLahirGram ? calcIpiKategoriBbl(Number(beratLahirGram)) : '';

  const handleBeratChange = (val: string) => {
    setBeratLahirGram(val);
    const num = Number(val);
    if (!val || isNaN(num) || num <= 0) return;
    const kat = calcIpiKategoriBbl(num);
    setKeteranganBbl(kat);
    if (num < 2500) {
      setKriteriaInklusiBblr(eksklusiKongenitalFatal ? 'Eksklusi' : 'Inklusi');
    } else {
      setKriteriaInklusiBblr('N/A');
    }
  };

  const handleApgar1Change = (val: string) => {
    setApgarMenit1(val);
    const num = val === '' ? null : Number(val);
    if (num !== null && !isNaN(num) && num < 7) {
      setKriteriaAsfiksiaApgar('Iya');
      setKasusAsfiksia('Ya');
      if (kriteriaInklusiAsfiksia === 'N/A') setKriteriaInklusiAsfiksia('Inklusi');
    } else if (num !== null && !isNaN(num) && num >= 7) {
      setKriteriaAsfiksiaApgar('Tidak');
      setKasusAsfiksia('Tidak');
    }
  };

  const handleIcdPick = (kode: string) => {
    setKodeIcd10(kode);
    const found = icdList.find((x) => x.kode === kode);
    if (found) setDiagnosisMasuk(found.nilai);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!noRm.trim() || !namaPasien.trim()) {
      onError('No. RM dan Nama Pasien tidak boleh kosong.');
      return;
    }
    setSaving(true);
    try {
      const m1Num = isNeo && apgarMenit1 !== '' ? Number(apgarMenit1) : null;
      const m5Num = isNeo && apgarMenit5 !== '' ? Number(apgarMenit5) : null;
      const res = await apiFetch<IpiBootstrapBundle & { message?: string }>(`/api/ipi/episodes/${episode.idEpisode}`, {
        method: 'PUT',
        body: JSON.stringify({
          tglMasuk: tglMasukDmy.length === 10 ? normalizeIsoDate(tglMasukDmy) : episode.tglMasuk,
          jamMasuk,
          sifMasuk,
          noRm: noRm.trim(),
          namaPasien: namaPasien.trim(),
          nik: nik.trim(),
          jenisKelamin,
          tanggalLahir: tglLahirDmy.length === 10 ? normalizeIsoDate(tglLahirDmy) : '',
          jenisJaminan,
          asalMasuk,
          dpjpUtama,
          dpjpKonsulen,
          kodeIcd10,
          diagnosisMasuk,
          alatBantuNapas,
          tglMulaiVentilator: tglMulaiVentDmy.length === 10 ? normalizeIsoDate(tglMulaiVentDmy) : '',
          tglLepasVentilator: tglLepasVentDmy.length === 10 ? normalizeIsoDate(tglLepasVentDmy) : '',
          pakaiInkubator,
          pakaiMonitor,
          kriteriaPrioritasIcu,
          skorApacheSofa,
          kejadianJatuhCacat,
          kondisiPindahRanap,
          kejadianVapHais: kejadianVapHais || surveilansPpi === 'Ventilator Acquired Pneumonia',
          isReadmissionIcu72j: episode.kodeUnit === 'ICU' ? isReadmission : episode.isReadmissionIcu72j,
          isReadmissionPicu48j: episode.kodeUnit === 'PICU' ? isReadmission : episode.isReadmissionPicu48j,
          alasanMasukKembali:
            episode.kodeUnit === 'ICU' || episode.kodeUnit === 'PICU'
              ? alasanMasukKembali.trim()
              : episode.alasanMasukKembali || '',
          dpjpSebelumnya:
            episode.kodeUnit === 'ICU' || episode.kodeUnit === 'PICU'
              ? dpjpSebelumnya.trim()
              : episode.dpjpSebelumnya || '',
          beratLahirGram: isNeo && beratLahirGram ? Number(beratLahirGram) : null,
          keteranganBbl: isNeo ? keteranganBbl || liveBblBadge || 'N/A' : 'N/A',
          kriteriaInklusiBblr: isNeo ? kriteriaInklusiBblr : 'N/A',
          statusPenangananBblr: isNeo ? statusPenangananBblr : 'N/A',
          usiaGestasiMinggu: isNeo ? usiaGestasiMinggu : 'N/A',
          apgarMenit1: m1Num,
          apgarMenit5: m5Num,
          apgar15: isNeo ? `${m1Num ?? '-'}/${m5Num ?? '-'}` : 'N/A',
          kriteriaAsfiksiaApgar: isNeo ? kriteriaAsfiksiaApgar : 'N/A',
          terpasangAlatNapasAsf: isNeo ? terpasangAlatNapasAsf : 'N/A',
          kriteriaInklusiAsfiksia: isNeo ? kriteriaInklusiAsfiksia : 'N/A',
          tempatLahir: isNeo ? tempatLahir : 'N/A',
          eksklusiKongenitalFatal: isNeo ? eksklusiKongenitalFatal : false,
          kasusAsfiksia: isNeo ? kasusAsfiksia : 'N/A',
          outcomeAsfiksia: isNeo ? outcomeAsfiksia : 'N/A',
          pelaksanaanImd1Jam: episode.kodeUnit === 'PERINA' ? pelaksanaanImd1Jam : 'N/A',
          pelaksanaanPmk: episode.kodeUnit === 'PERINA' ? pelaksanaanPmk : 'N/A',
          edukasiAsiEksklusif: episode.kodeUnit === 'PERINA' ? edukasiAsiEksklusif : 'N/A',
          risikoJatuh,
          upayaCegahJatuh,
          identifikasiPasien,
          jenisInsiden,
          sasaranKeselamatan,
          statusInfeksius,
          surveilansPpi,
          ...(isHistory
            ? {
                tglKeluar: tglKeluarDmy.length === 10 ? normalizeIsoDate(tglKeluarDmy) : episode.tglKeluar,
                jamKeluar,
                caraKeluar,
                diagnosisKeluar,
                unitTujuanPindah,
              }
            : {}),
          catatanKlinis,
        }),
      });
      onSuccess(res, res.message || 'Data episode berhasil diperbarui.');
      onClose();
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Gagal memperbarui data episode.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-sm p-4">
      <div className="w-full max-w-4xl max-h-[92vh] flex flex-col bg-white dark:bg-[#0F1E17] border border-[#D8E6DD] dark:border-[#1F352A] rounded-2xl shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 bg-[#064E3B] text-white">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-white/15 flex items-center justify-center">
              <Pencil className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-bold text-base">
                Edit Data Lengkap Pasien ({isHistory ? 'Riwayat Keluar' : 'Pasien Aktif'}) · {episode.noBed}
              </h3>
              <p className="text-xs text-emerald-100/90">
                {episode.idEpisode} · {episode.kodeUnit} · Status: {episode.statusRawat}
              </p>
            </div>
          </div>
          <button type="button" onClick={onClose} className="p-1.5 rounded-lg hover:bg-white/15" aria-label="Tutup modal edit">
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="overflow-y-auto p-6 space-y-5">
          {/* 1. Identitas & Waktu Admisi */}
          <div className="space-y-3">
            <p className="text-xs font-bold uppercase tracking-wider text-[#064E3B] dark:text-emerald-300">
              1. Identitas Pasien, Waktu Admisi & Diagnosis
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-emerald-200/80 mb-1">Tgl Masuk</label>
                <IndoDateInput value={tglMasukDmy} onChange={setTglMasukDmy} required />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-emerald-200/80 mb-1">Jam Masuk (24J)</label>
                <Time24Input value={jamMasuk} onChange={setJamMasuk} />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-emerald-200/80 mb-1">Shift Masuk</label>
                <select value={sifMasuk} onChange={(e) => setSifMasuk(e.target.value as ShiftCode)} className="w-full px-3 py-2 text-sm bg-[#F3F6F4] dark:bg-[#16261F] border border-[#DCE5DF] dark:border-[#243B31] rounded-xl text-[#0F1E17] dark:text-white">
                  <option value="SIF 1">SIF 1</option>
                  <option value="SIF 2">SIF 2</option>
                  <option value="SIF 3">SIF 3</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-emerald-200/80 mb-1">No. RM *</label>
                <input type="text" required value={noRm} onChange={(e) => setNoRm(e.target.value)} className="w-full px-3 py-2 text-sm font-mono bg-[#F3F6F4] dark:bg-[#16261F] border border-[#DCE5DF] dark:border-[#243B31] rounded-xl text-[#0F1E17] dark:text-white" />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-600 dark:text-emerald-200/80 mb-1">Nama Pasien *</label>
                <input type="text" required value={namaPasien} onChange={(e) => setNamaPasien(e.target.value)} className="w-full px-3 py-2 text-sm bg-[#F3F6F4] dark:bg-[#16261F] border border-[#DCE5DF] dark:border-[#243B31] rounded-xl text-[#0F1E17] dark:text-white" />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-emerald-200/80 mb-1">Jenis Kelamin</label>
                <select value={jenisKelamin} onChange={(e) => setJenisKelamin(e.target.value as 'L' | 'P')} className="w-full px-3 py-2 text-sm bg-[#F3F6F4] dark:bg-[#16261F] border border-[#DCE5DF] dark:border-[#243B31] rounded-xl text-[#0F1E17] dark:text-white">
                  <option value="L">Laki-laki</option>
                  <option value="P">Perempuan</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-emerald-200/80 mb-1">Tgl Lahir</label>
                <IndoDateInput value={tglLahirDmy} onChange={setTglLahirDmy} />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-emerald-200/80 mb-1">Jaminan</label>
                <select value={jenisJaminan} onChange={(e) => setJenisJaminan(e.target.value)} className="w-full px-3 py-2 text-sm bg-[#F3F6F4] dark:bg-[#16261F] border border-[#DCE5DF] dark:border-[#243B31] rounded-xl text-[#0F1E17] dark:text-white">
                  {jaminanList.map((j) => (
                    <option key={j.id} value={j.nilai}>{j.nilai}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-emerald-200/80 mb-1">Asal Masuk</label>
                <select value={asalMasuk} onChange={(e) => setAsalMasuk(e.target.value)} className="w-full px-3 py-2 text-sm bg-[#F3F6F4] dark:bg-[#16261F] border border-[#DCE5DF] dark:border-[#243B31] rounded-xl text-[#0F1E17] dark:text-white">
                  {asalList.map((a) => (
                    <option key={a.id} value={a.nilai}>{a.nilai}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-emerald-200/80 mb-1">DPJP Utama</label>
                <select value={dpjpUtama} onChange={(e) => setDpjpUtama(e.target.value)} className="w-full px-3 py-2 text-sm bg-[#F3F6F4] dark:bg-[#16261F] border border-[#DCE5DF] dark:border-[#243B31] rounded-xl text-[#0F1E17] dark:text-white">
                  {withPreservedOption(dpjpOptions, dpjpUtama).map((name) => (
                    <option key={name} value={name}>{name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-emerald-200/80 mb-1">DPJP Konsulen</label>
                <select value={dpjpKonsulen} onChange={(e) => setDpjpKonsulen(e.target.value)} className="w-full px-3 py-2 text-sm bg-[#F3F6F4] dark:bg-[#16261F] border border-[#DCE5DF] dark:border-[#243B31] rounded-xl text-[#0F1E17] dark:text-white">
                  <option value="">-- Tidak Ada --</option>
                  {withPreservedOption(dpjpOptions, dpjpKonsulen).map((name) => (
                    <option key={name} value={name}>{name}</option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-emerald-200/80 mb-1">ICD-10</label>
                <select value={kodeIcd10} onChange={(e) => handleIcdPick(e.target.value)} className="w-full px-3 py-2 text-sm bg-[#F3F6F4] dark:bg-[#16261F] border border-[#DCE5DF] dark:border-[#243B31] rounded-xl text-[#0F1E17] dark:text-white">
                  <option value="">-- Pilih / Tetap ({kodeIcd10 || '-'}) --</option>
                  {icdList.map((ic) => (
                    <option key={ic.id} value={ic.kode}>{ic.kode} — {ic.nilai}</option>
                  ))}
                </select>
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-600 dark:text-emerald-200/80 mb-1">Diagnosis Masuk</label>
                <input type="text" value={diagnosisMasuk} onChange={(e) => setDiagnosisMasuk(e.target.value)} className="w-full px-3 py-2 text-sm bg-[#F3F6F4] dark:bg-[#16261F] border border-[#DCE5DF] dark:border-[#243B31] rounded-xl text-[#0F1E17] dark:text-white" />
              </div>
            </div>
          </div>

          {/* 2. Life Support & Ventilator */}
          <div className="p-4 rounded-xl bg-[#F3F8F5] dark:bg-[#13261E] border border-[#D4E6DB] dark:border-[#233F32] space-y-3">
            <p className="text-xs font-bold uppercase tracking-wider text-[#064E3B] dark:text-emerald-300 flex items-center gap-2">
              <Wind className="w-4 h-4" /> 2. Alat Bantu Hidup & Pemantauan Ventilator
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-emerald-200/80 mb-1">Alat Bantu Napas</label>
                <select value={alatBantuNapas} onChange={(e) => setAlatBantuNapas(e.target.value)} className="w-full px-3 py-2 text-sm bg-white dark:bg-[#0F1E17] border border-[#DCE5DF] dark:border-[#243B31] rounded-xl text-[#0F1E17] dark:text-white">
                  {IPI_ALAT_BANTU_OPTIONS.map((opt) => (
                    <option key={opt} value={opt}>{opt}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-emerald-200/80 mb-1">Tgl Mulai Ventilator</label>
                <IndoDateInput value={tglMulaiVentDmy} onChange={setTglMulaiVentDmy} />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-emerald-200/80 mb-1">Tgl Lepas Ventilator</label>
                <IndoDateInput value={tglLepasVentDmy} onChange={setTglLepasVentDmy} />
              </div>
            </div>
            <div className="flex flex-wrap gap-5 pt-1">
              <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer">
                <input type="checkbox" checked={pakaiInkubator} onChange={(e) => setPakaiInkubator(e.target.checked)} className="rounded text-[#15803D]" />
                Pakai Inkubator
              </label>
              <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer">
                <input type="checkbox" checked={pakaiMonitor} onChange={(e) => setPakaiMonitor(e.target.checked)} className="rounded text-[#15803D]" />
                Pakai Monitor
              </label>
              <label className="flex items-center gap-2 text-xs font-semibold text-rose-700 dark:text-rose-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={kejadianVapHais}
                  onChange={(e) => {
                    setKejadianVapHais(e.target.checked);
                    if (e.target.checked) setSurveilansPpi('Ventilator Acquired Pneumonia');
                    else if (surveilansPpi === 'Ventilator Acquired Pneumonia') setSurveilansPpi('Tidak Ada');
                  }}
                  className="rounded text-rose-600"
                />
                Kejadian VAP / HAIs
              </label>
              {episode.kodeUnit === 'ICU' && (
                <label className="flex items-center gap-2 text-xs font-semibold text-rose-700 dark:text-rose-300 cursor-pointer">
                  <input type="checkbox" checked={kejadianJatuhCacat} onChange={(e) => setKejadianJatuhCacat(e.target.checked)} className="rounded text-rose-600" />
                  Kejadian Jatuh Cacat/Mati (IMU ICU)
                </label>
              )}
            </div>
          </div>

          {/* 3. Keselamatan Pasien & Surveilans PPI (7 Field) */}
          <div className="p-4 rounded-xl bg-[#F3F8F5] dark:bg-[#13261E] border border-[#D4E6DB] dark:border-[#233F32] space-y-3">
            <p className="text-xs font-bold uppercase tracking-wider text-[#064E3B] dark:text-emerald-300 flex items-center gap-2">
              <ShieldCheck className="w-4 h-4" /> 3. Keselamatan Pasien (IKP, SKP, Risiko Jatuh) & Surveilans PPI
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-emerald-200/80 mb-1">Risiko Jatuh</label>
                <select
                  value={risikoJatuh}
                  onChange={(e) => {
                    setRisikoJatuh(e.target.value);
                    if (e.target.value === 'Tinggi' && upayaCegahJatuh === 'N/A') setUpayaCegahJatuh('Patuh');
                  }}
                  className="w-full px-3 py-2 text-sm bg-white dark:bg-[#0F1E17] border border-[#DCE5DF] dark:border-[#243B31] rounded-xl text-[#0F1E17] dark:text-white"
                >
                  {IPI_RISIKO_JATUH_OPTIONS.map((o) => <option key={o} value={o}>{o}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-emerald-200/80 mb-1">Upaya Cegah Jatuh</label>
                <select value={upayaCegahJatuh} onChange={(e) => setUpayaCegahJatuh(e.target.value)} className="w-full px-3 py-2 text-sm bg-white dark:bg-[#0F1E17] border border-[#DCE5DF] dark:border-[#243B31] rounded-xl text-[#0F1E17] dark:text-white">
                  {IPI_UPAYA_CEGAH_JATUH_OPTIONS.map((o) => <option key={o} value={o}>{o}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-emerald-200/80 mb-1">Identifikasi Pasien</label>
                <select value={identifikasiPasien} onChange={(e) => setIdentifikasiPasien(e.target.value)} className="w-full px-3 py-2 text-sm bg-white dark:bg-[#0F1E17] border border-[#DCE5DF] dark:border-[#243B31] rounded-xl text-[#0F1E17] dark:text-white">
                  {IPI_IDENTIFIKASI_OPTIONS.map((o) => <option key={o} value={o}>{o}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-emerald-200/80 mb-1">Status Infeksius</label>
                <select value={statusInfeksius} onChange={(e) => setStatusInfeksius(e.target.value)} className="w-full px-3 py-2 text-sm bg-white dark:bg-[#0F1E17] border border-[#DCE5DF] dark:border-[#243B31] rounded-xl text-[#0F1E17] dark:text-white">
                  {IPI_STATUS_INFEKSIUS_OPTIONS.map((o) => <option key={o} value={o}>{o}</option>)}
                </select>
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-emerald-200/80 mb-1">Jenis Insiden (IKP)</label>
                <select value={jenisInsiden} onChange={(e) => setJenisInsiden(e.target.value)} className="w-full px-3 py-2 text-sm bg-white dark:bg-[#0F1E17] border border-[#DCE5DF] dark:border-[#243B31] rounded-xl text-[#0F1E17] dark:text-white">
                  {IPI_JENIS_INSIDEN_OPTIONS.map((o) => <option key={o} value={o}>{o}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-emerald-200/80 mb-1">Sasaran Keselamatan (SKP)</label>
                <select value={sasaranKeselamatan} onChange={(e) => setSasaranKeselamatan(e.target.value)} className="w-full px-3 py-2 text-sm bg-white dark:bg-[#0F1E17] border border-[#DCE5DF] dark:border-[#243B31] rounded-xl text-[#0F1E17] dark:text-white">
                  {IPI_SASARAN_KESELAMATAN_OPTIONS.map((o) => <option key={o} value={o}>{o}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-emerald-200/80 mb-1">Surveilans PPI / HAIs</label>
                <select
                  value={surveilansPpi}
                  onChange={(e) => {
                    setSurveilansPpi(e.target.value);
                    setKejadianVapHais(e.target.value === 'Ventilator Acquired Pneumonia');
                  }}
                  className="w-full px-3 py-2 text-sm bg-white dark:bg-[#0F1E17] border border-[#DCE5DF] dark:border-[#243B31] rounded-xl text-[#0F1E17] dark:text-white"
                >
                  {IPI_SURVEILANS_PPI_OPTIONS.map((o) => <option key={o} value={o}>{o}</option>)}
                </select>
              </div>
            </div>
          </div>

          {/* 4. Parameter Khusus Unit (ICU / PICU / NICU & PERINA 14 Parameter) */}
          {episode.kodeUnit === 'ICU' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-emerald-200/80 mb-1">Prioritas ICU</label>
                <select value={kriteriaPrioritasIcu} onChange={(e) => setKriteriaPrioritasIcu(e.target.value)} className="w-full px-3.5 py-2 text-sm bg-[#F3F6F4] dark:bg-[#16261F] border border-[#DCE5DF] dark:border-[#243B31] rounded-xl text-[#0F1E17] dark:text-white">
                  <option value="Prioritas 1">Prioritas 1</option>
                  <option value="Prioritas 2">Prioritas 2</option>
                  <option value="Prioritas 3">Prioritas 3</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-emerald-200/80 mb-1">Skor APACHE II / SOFA</label>
                <input type="text" value={skorApacheSofa} onChange={(e) => setSkorApacheSofa(e.target.value)} className="w-full px-3.5 py-2 text-sm font-mono bg-[#F3F6F4] dark:bg-[#16261F] border border-[#DCE5DF] dark:border-[#243B31] rounded-xl text-[#0F1E17] dark:text-white" />
              </div>
            </div>
          )}

          {episode.kodeUnit === 'PICU' && (
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-emerald-200/80 mb-1">Kondisi Pindah Ranap (IMU PICU)</label>
              <select value={kondisiPindahRanap} onChange={(e) => setKondisiPindahRanap(e.target.value)} className="w-full sm:w-1/2 px-3.5 py-2 text-sm bg-[#F3F6F4] dark:bg-[#16261F] border border-[#DCE5DF] dark:border-[#243B31] rounded-xl text-[#0F1E17] dark:text-white">
                <option value="N/A">N/A (Belum Pindah)</option>
                <option value="Stabil">Stabil</option>
                <option value="Belum Stabil">Belum Stabil</option>
              </select>
            </div>
          )}

          {(episode.kodeUnit === 'ICU' || episode.kodeUnit === 'PICU') && (
            <div className="p-4 rounded-xl bg-amber-50/70 dark:bg-amber-950/25 border border-amber-300/80 dark:border-amber-800/60 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-bold uppercase tracking-wider text-amber-900 dark:text-amber-300 flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400" />
                  Status &amp; Detail Readmisi ({episode.kodeUnit === 'ICU' ? 'ICU <72 Jam' : 'PICU <48 Jam'})
                </p>
                {episode.jamSejakKeluarSebelumnya !== null && episode.jamSejakKeluarSebelumnya !== undefined && (
                  <span className="px-2 py-0.5 rounded-md text-[11px] font-mono font-bold bg-amber-100 text-amber-900 dark:bg-amber-900/50 dark:text-amber-200">
                    Selisih: {episode.jamSejakKeluarSebelumnya} jam
                  </span>
                )}
              </div>

              <label className="inline-flex items-center gap-2 text-xs font-bold text-amber-950 dark:text-amber-100 cursor-pointer">
                <input
                  type="checkbox"
                  checked={isReadmission}
                  onChange={(e) => setIsReadmission(e.target.checked)}
                  className="rounded border-amber-400 text-amber-600 focus:ring-amber-500"
                />
                Tandai Kasus Readmisi (Masuk Numerator IMU Readmission {episode.kodeUnit})
              </label>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-amber-900 dark:text-amber-200 mb-1">
                    Alasan Masuk Kembali
                  </label>
                  <input
                    type="text"
                    value={alasanMasukKembali}
                    onChange={(e) => setAlasanMasukKembali(e.target.value)}
                    placeholder="Contoh: Perburukan gagal napas / kejang berulang"
                    className="w-full px-3 py-2 text-sm bg-white dark:bg-[#0F1E17] border border-amber-300 dark:border-amber-700/70 rounded-xl text-[#0F1E17] dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-amber-900 dark:text-amber-200 mb-1">
                    DPJP Sebelumnya
                  </label>
                  <select
                    value={dpjpSebelumnya}
                    onChange={(e) => setDpjpSebelumnya(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-white dark:bg-[#0F1E17] border border-amber-300 dark:border-amber-700/70 rounded-xl text-[#0F1E17] dark:text-white"
                  >
                    <option value="">-- Pilih DPJP Sebelumnya --</option>
                    {withPreservedOption(dpjpOptions, dpjpSebelumnya).map((name) => (
                      <option key={name} value={name}>
                        {name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>
          )}

          {isNeo && (
            <div className="p-4 rounded-xl bg-emerald-50/70 dark:bg-[#12261E] border border-[#C6E2D1] dark:border-[#244537] space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-bold uppercase tracking-wider text-[#064E3B] dark:text-emerald-300 flex items-center gap-2">
                  <Baby className="w-4 h-4" /> 4. Parameter Neonatal Lengkap ({episode.kodeUnit} · BBL, BBLR, Asfiksia & APGAR 1&apos;/5&apos;)
                </p>
                {liveBblBadge && (
                  <span className="px-2.5 py-0.5 rounded-md text-xs font-mono font-bold bg-[#064E3B] text-white">
                    {liveBblBadge}
                  </span>
                )}
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-emerald-200/80 mb-1">Berat Lahir (gram)</label>
                  <input type="number" min={300} max={6500} value={beratLahirGram} onChange={(e) => handleBeratChange(e.target.value)} className="w-full px-3 py-2 text-sm font-mono bg-white dark:bg-[#0F1E17] border border-[#DCE5DF] dark:border-[#243B31] rounded-xl text-[#0F1E17] dark:text-white" />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-emerald-200/80 mb-1">Keterangan BBL</label>
                  <select value={keteranganBbl} onChange={(e) => setKeteranganBbl(e.target.value)} className="w-full px-2.5 py-2 text-xs bg-white dark:bg-[#0F1E17] border border-[#DCE5DF] dark:border-[#243B31] rounded-xl text-[#0F1E17] dark:text-white">
                    <option value="">-- Otomatis --</option>
                    {IPI_BBL_KEYS.map((k) => <option key={k} value={k}>{k}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-emerald-200/80 mb-1">Gestasi (Minggu)</label>
                  <input type="text" value={usiaGestasiMinggu} onChange={(e) => setUsiaGestasiMinggu(e.target.value)} className="w-full px-3 py-2 text-sm font-mono bg-white dark:bg-[#0F1E17] border border-[#DCE5DF] dark:border-[#243B31] rounded-xl text-[#0F1E17] dark:text-white" />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-emerald-200/80 mb-1">Tempat Lahir</label>
                  <select value={tempatLahir} onChange={(e) => setTempatLahir(e.target.value)} className="w-full px-3 py-2 text-sm bg-white dark:bg-[#0F1E17] border border-[#DCE5DF] dark:border-[#243B31] rounded-xl text-[#0F1E17] dark:text-white">
                    <option value="Dalam RSUD">Dalam RSUD</option>
                    <option value="Luar RSUD / Rujukan">Luar RSUD / Rujukan</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-emerald-200/80 mb-1">APGAR Menit 1</label>
                  <input type="number" min={0} max={10} value={apgarMenit1} onChange={(e) => handleApgar1Change(e.target.value)} className="w-full px-3 py-2 text-sm font-mono bg-white dark:bg-[#0F1E17] border border-[#DCE5DF] dark:border-[#243B31] rounded-xl text-[#0F1E17] dark:text-white" />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-emerald-200/80 mb-1">APGAR Menit 5</label>
                  <input type="number" min={0} max={10} value={apgarMenit5} onChange={(e) => setApgarMenit5(e.target.value)} className="w-full px-3 py-2 text-sm font-mono bg-white dark:bg-[#0F1E17] border border-[#DCE5DF] dark:border-[#243B31] rounded-xl text-[#0F1E17] dark:text-white" />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-emerald-200/80 mb-1">Kriteria Asfiksia</label>
                  <select value={kriteriaAsfiksiaApgar} onChange={(e) => { setKriteriaAsfiksiaApgar(e.target.value); setKasusAsfiksia(e.target.value === 'Iya' ? 'Ya' : 'Tidak'); }} className="w-full px-3 py-2 text-sm bg-white dark:bg-[#0F1E17] border border-[#DCE5DF] dark:border-[#243B31] rounded-xl text-[#0F1E17] dark:text-white">
                    <option value="Tidak">Tidak</option>
                    <option value="Iya">Iya</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-emerald-200/80 mb-1">Alat Napas Asfiksia</label>
                  <select value={terpasangAlatNapasAsf} onChange={(e) => setTerpasangAlatNapasAsf(e.target.value)} className="w-full px-3 py-2 text-sm bg-white dark:bg-[#0F1E17] border border-[#DCE5DF] dark:border-[#243B31] rounded-xl text-[#0F1E17] dark:text-white">
                    <option value="N/A">N/A</option>
                    <option value="Iya">Iya</option>
                    <option value="Tidak">Tidak</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-emerald-200/80 mb-1">Inklusi BBLR</label>
                  <select value={kriteriaInklusiBblr} onChange={(e) => setKriteriaInklusiBblr(e.target.value)} className="w-full px-3 py-2 text-sm bg-white dark:bg-[#0F1E17] border border-[#DCE5DF] dark:border-[#243B31] rounded-xl text-[#0F1E17] dark:text-white">
                    <option value="N/A">N/A</option>
                    <option value="Inklusi">Inklusi</option>
                    <option value="Eksklusi">Eksklusi</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-emerald-200/80 mb-1">Penanganan BBLR</label>
                  <select value={statusPenangananBblr} onChange={(e) => setStatusPenangananBblr(e.target.value)} className="w-full px-3 py-2 text-sm bg-white dark:bg-[#0F1E17] border border-[#DCE5DF] dark:border-[#243B31] rounded-xl text-[#0F1E17] dark:text-white">
                    <option value="N/A">N/A</option>
                    <option value="Berhasil">Berhasil</option>
                    <option value="Tidak Berhasil">Tidak Berhasil</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-emerald-200/80 mb-1">Inklusi Asfiksia</label>
                  <select value={kriteriaInklusiAsfiksia} onChange={(e) => setKriteriaInklusiAsfiksia(e.target.value)} className="w-full px-3 py-2 text-sm bg-white dark:bg-[#0F1E17] border border-[#DCE5DF] dark:border-[#243B31] rounded-xl text-[#0F1E17] dark:text-white">
                    <option value="N/A">N/A</option>
                    <option value="Inklusi">Inklusi</option>
                    <option value="Eksklusi">Eksklusi</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-emerald-200/80 mb-1">Outcome Asfiksia</label>
                  <select value={outcomeAsfiksia} onChange={(e) => setOutcomeAsfiksia(e.target.value)} className="w-full px-3 py-2 text-sm bg-white dark:bg-[#0F1E17] border border-[#DCE5DF] dark:border-[#243B31] rounded-xl text-[#0F1E17] dark:text-white">
                    <option value="N/A">N/A</option>
                    <option value="Berhasil">Berhasil</option>
                    <option value="Gagal">Gagal</option>
                  </select>
                </div>
              </div>

              {episode.kodeUnit === 'PERINA' && (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1 border-t border-[#C6E2D1] dark:border-[#244537]">
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 dark:text-emerald-200/80 mb-1">IMD 1 Jam</label>
                    <select value={pelaksanaanImd1Jam} onChange={(e) => setPelaksanaanImd1Jam(e.target.value)} className="w-full px-3 py-2 text-sm bg-white dark:bg-[#0F1E17] border border-[#DCE5DF] dark:border-[#243B31] rounded-xl text-[#0F1E17] dark:text-white">
                      <option value="Ya">Ya</option>
                      <option value="Tidak">Tidak</option>
                      <option value="Eksklusi">Eksklusi</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 dark:text-emerald-200/80 mb-1">PMK / Kanguru</label>
                    <select value={pelaksanaanPmk} onChange={(e) => setPelaksanaanPmk(e.target.value)} className="w-full px-3 py-2 text-sm bg-white dark:bg-[#0F1E17] border border-[#DCE5DF] dark:border-[#243B31] rounded-xl text-[#0F1E17] dark:text-white">
                      <option value="Ya">Ya</option>
                      <option value="Tidak">Tidak</option>
                      <option value="Eksklusi">Eksklusi</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 dark:text-emerald-200/80 mb-1">Edukasi ASI</label>
                    <select value={edukasiAsiEksklusif} onChange={(e) => setEdukasiAsiEksklusif(e.target.value)} className="w-full px-3 py-2 text-sm bg-white dark:bg-[#0F1E17] border border-[#DCE5DF] dark:border-[#243B31] rounded-xl text-[#0F1E17] dark:text-white">
                      <option value="Ya">Ya</option>
                      <option value="Tidak">Tidak</option>
                    </select>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* 5. Data Kepulangan (Khusus Pasien Riwayat / Sudah Keluar) */}
          {isHistory && (
            <div className="p-4 rounded-xl bg-amber-50/60 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-800/50 space-y-3">
              <p className="text-xs font-bold uppercase tracking-wider text-amber-900 dark:text-amber-300">
                5. Koreksi Data Kepulangan / Resume Keluar (Riwayat)
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-emerald-200/80 mb-1">Tgl Keluar</label>
                  <IndoDateInput value={tglKeluarDmy} onChange={setTglKeluarDmy} />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-emerald-200/80 mb-1">Jam Keluar</label>
                  <Time24Input value={jamKeluar} onChange={setJamKeluar} />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-600 dark:text-emerald-200/80 mb-1">Cara Keluar</label>
                  <select value={caraKeluar} onChange={(e) => setCaraKeluar(e.target.value)} className="w-full px-3 py-2 text-sm bg-white dark:bg-[#0F1E17] border border-[#DCE5DF] dark:border-[#243B31] rounded-xl text-[#0F1E17] dark:text-white">
                    {caraKeluarList.map((c) => <option key={c.id} value={c.nilai}>{c.nilai}</option>)}
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-emerald-200/80 mb-1">Diagnosis Keluar</label>
                  <input type="text" value={diagnosisKeluar} onChange={(e) => setDiagnosisKeluar(e.target.value)} className="w-full px-3 py-2 text-sm bg-white dark:bg-[#0F1E17] border border-[#DCE5DF] dark:border-[#243B31] rounded-xl text-[#0F1E17] dark:text-white" />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-emerald-200/80 mb-1">Ruang / RS Tujuan</label>
                  <input type="text" value={unitTujuanPindah} onChange={(e) => setUnitTujuanPindah(e.target.value)} className="w-full px-3 py-2 text-sm bg-white dark:bg-[#0F1E17] border border-[#DCE5DF] dark:border-[#243B31] rounded-xl text-[#0F1E17] dark:text-white" />
                </div>
              </div>
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-emerald-200/80 mb-1">Catatan Klinis</label>
            <textarea
              rows={2}
              value={catatanKlinis}
              onChange={(e) => setCatatanKlinis(e.target.value)}
              className="w-full px-3.5 py-2 text-sm bg-[#F3F6F4] dark:bg-[#16261F] border border-[#DCE5DF] dark:border-[#243B31] rounded-xl text-[#0F1E17] dark:text-white"
            />
          </div>

          <div className="flex justify-end gap-2.5 pt-2 border-t border-[#DCE5DF] dark:border-[#1F352A]">
            <button type="button" onClick={onClose} className="px-4 py-2 text-sm font-semibold rounded-xl border border-[#DCE5DF] dark:border-[#243B31] text-slate-600 dark:text-slate-300">
              Batal
            </button>
            <button type="submit" disabled={saving} className="px-5 py-2 text-sm font-bold rounded-xl bg-[#064E3B] hover:bg-[#065F46] text-white disabled:opacity-50">
              {saving ? 'Menyimpan...' : 'Simpan Perubahan Episode'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

/* ============================================================================
 * 3. MODAL MUTASI 1-KLIK STEP-UP / STEP-DOWN
 * ============================================================================ */
interface IpiMutasiModalProps {
  episode: IpiEpisode | null;
  beds: IpiBed[];
  references?: IpiRefItem[];
  doctors?: DoctorMasterItem[];
  onClose: () => void;
  onSuccess: (bundle: IpiBootstrapBundle, message: string) => void;
  onError: (msg: string) => void;
}

export function IpiMutasiModal({
  episode,
  beds,
  references,
  doctors,
  onClose,
  onSuccess,
  onError,
}: IpiMutasiModalProps) {
  const readyTargets = useMemo(
    () => beds.filter((b) => b.isActive && b.statusBed === 'READY' && b.idBed !== episode?.idBed),
    [beds, episode]
  );
  const dpjpOptions = useMemo(() => buildDpjpOptions(doctors, references || []), [doctors, references]);

  const [targetIdBed, setTargetIdBed] = useState('');
  const [tglMutasiDmy, setTglMutasiDmy] = useState(getTodayDmy());
  const [jamMutasi, setJamMutasi] = useState(getNowHm());
  const [dpjpUtama, setDpjpUtama] = useState('');
  const [alasan, setAlasan] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!episode) return;
    // Prefer logical step-down/step-up target first (e.g. NICU -> PERINA, PERINA -> NICU, ICU -> HCU)
    const preferredUnit =
      episode.kodeUnit === 'NICU'
        ? 'PERINA'
        : episode.kodeUnit === 'PERINA'
          ? 'NICU'
          : episode.kodeUnit === 'ICU'
            ? 'HCU'
            : 'ICU';
    const pref = readyTargets.find((b) => b.kodeUnit === preferredUnit);
    setTargetIdBed(pref?.idBed || readyTargets[0]?.idBed || '');
    setTglMutasiDmy(getTodayDmy());
    setJamMutasi(getNowHm());
    setDpjpUtama(episode.dpjpUtama || dpjpOptions[0] || '');
    setAlasan(
      episode.kodeUnit === 'NICU'
        ? 'Kondisi stabil, Step-Down ke Perinatologi'
        : episode.kodeUnit === 'PERINA'
          ? 'Perburukan klinis, Step-Up ke NICU'
          : 'Penyesuaian intensitas perawatan'
    );
  }, [episode, readyTargets, dpjpOptions]);

  if (!episode) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!targetIdBed) {
      onError('Pilih bed tujuan yang berstatus READY.');
      return;
    }
    setSaving(true);
    try {
      const res = await apiFetch<IpiBootstrapBundle & { message?: string }>(`/api/ipi/episodes/${episode.idEpisode}/mutasi`, {
        method: 'POST',
        body: JSON.stringify({
          targetIdBed,
          tglMutasi: normalizeIsoDate(tglMutasiDmy),
          jamMutasi,
          dpjpUtama: dpjpUtama.trim() || episode.dpjpUtama,
          alasan,
        }),
      });
      onSuccess(res, res.message || 'Mutasi 1-klik berhasil dijalankan.');
      onClose();
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Gagal menjalankan mutasi pasien.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-sm p-4">
      <div className="w-full max-w-lg bg-white dark:bg-[#0F1E17] border border-[#D8E6DD] dark:border-[#1F352A] rounded-2xl shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 bg-[#064E3B] text-white">
          <div className="flex items-center gap-3">
            <ArrowRightLeft className="w-5 h-5" />
            <div>
              <h3 className="font-bold text-base">Mutasi 1-Klik (Step-Up / Step-Down)</h3>
              <p className="text-xs text-emerald-100/90">
                {episode.namaPasien} · Dari {episode.noBed} ({episode.kodeUnit})
              </p>
            </div>
          </div>
          <button type="button" onClick={onClose} className="p-1.5 rounded-lg hover:bg-white/15">
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/60 text-xs text-emerald-900 dark:text-emerald-200">
            Sistem akan otomatis menutup episode di <strong>{episode.noBed}</strong>, mengubah bed lama menjadi{' '}
            <strong>CLEANING</strong>, dan membuat episode lanjutan tertaut di bed tujuan.
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-emerald-200/80 mb-1">
              Bed Tujuan (READY) *
            </label>
            <select
              value={targetIdBed}
              onChange={(e) => setTargetIdBed(e.target.value)}
              required
              className="w-full px-3.5 py-2 text-sm bg-[#F3F6F4] dark:bg-[#16261F] border border-[#DCE5DF] dark:border-[#243B31] rounded-xl text-[#0F1E17] dark:text-white"
            >
              {readyTargets.length === 0 && <option value="">Tidak ada bed tujuan READY</option>}
              {readyTargets.map((b) => (
                <option key={b.idBed} value={b.idBed}>
                  {b.noBed} — {b.kodeUnit} ({b.tipeBed} · {b.lantai})
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-emerald-200/80 mb-1">
                Tgl Mutasi (dd/mm/yyyy)
              </label>
              <IndoDateInput value={tglMutasiDmy} onChange={setTglMutasiDmy} required />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-emerald-200/80 mb-1">
                Jam Mutasi (24J WIB)
              </label>
              <Time24Input value={jamMutasi} onChange={setJamMutasi} />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-emerald-200/80 mb-1">
              DPJP Utama Unit Tujuan (Opsional)
            </label>
            <select
              value={dpjpUtama}
              onChange={(e) => setDpjpUtama(e.target.value)}
              className="w-full px-3.5 py-2 text-sm bg-[#F3F6F4] dark:bg-[#16261F] border border-[#DCE5DF] dark:border-[#243B31] rounded-xl text-[#0F1E17] dark:text-white"
            >
              {withPreservedOption(dpjpOptions, dpjpUtama).map((name) => (
                <option key={name} value={name}>
                  {name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-emerald-200/80 mb-1">
              Alasan Klinis Mutasi
            </label>
            <input
              type="text"
              value={alasan}
              onChange={(e) => setAlasan(e.target.value)}
              className="w-full px-3.5 py-2 text-sm bg-[#F3F6F4] dark:bg-[#16261F] border border-[#DCE5DF] dark:border-[#243B31] rounded-xl text-[#0F1E17] dark:text-white"
            />
          </div>

          <div className="flex justify-end gap-2.5 pt-2 border-t border-[#DCE5DF] dark:border-[#1F352A]">
            <button type="button" onClick={onClose} className="px-4 py-2 text-sm font-semibold rounded-xl border border-[#DCE5DF] dark:border-[#243B31] text-slate-600 dark:text-slate-300">
              Batal
            </button>
            <button
              type="submit"
              disabled={saving || readyTargets.length === 0}
              className="px-5 py-2 text-sm font-bold rounded-xl bg-[#064E3B] hover:bg-[#065F46] text-white disabled:opacity-50"
            >
              {saving ? 'Memindahkan...' : 'Jalankan Mutasi 1-Klik'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

/* ============================================================================
 * 4. MODAL DISCHARGE / PULANG / PINDAH RANAP (VALIDASI IMU PICU & NICU)
 * ============================================================================ */
interface IpiDischargeModalProps {
  episode: IpiEpisode | null;
  references: IpiRefItem[];
  onClose: () => void;
  onSuccess: (bundle: IpiBootstrapBundle, message: string) => void;
  onError: (msg: string) => void;
}

export function IpiDischargeModal({
  episode,
  references,
  onClose,
  onSuccess,
  onError,
}: IpiDischargeModalProps) {
  const caraKeluarList = useMemo(
    () => references.filter((r) => r.kategori === 'CARA_KELUAR'),
    [references]
  );

  const [tglKeluarDmy, setTglKeluarDmy] = useState(getTodayDmy());
  const [jamKeluar, setJamKeluar] = useState(getNowHm());
  const [caraKeluar, setCaraKeluar] = useState('Pindah Ruang Rawat Inap');
  const [diagnosisKeluar, setDiagnosisKeluar] = useState('');
  const [unitTujuanPindah, setUnitTujuanPindah] = useState('');
  const [kondisiPindahRanap, setKondisiPindahRanap] = useState('Stabil');
  const [outcomeAsfiksia, setOutcomeAsfiksia] = useState('Berhasil');
  const [statusPenangananBblr, setStatusPenangananBblr] = useState('Berhasil');
  const [kriteriaInklusiBblr, setKriteriaInklusiBblr] = useState('N/A');
  const [kriteriaInklusiAsfiksia, setKriteriaInklusiAsfiksia] = useState('N/A');
  const [pelaksanaanImd1Jam, setPelaksanaanImd1Jam] = useState('Ya');
  const [pelaksanaanPmk, setPelaksanaanPmk] = useState('Eksklusi');
  const [edukasiAsiEksklusif, setEdukasiAsiEksklusif] = useState('Ya');
  const [catatanKlinis, setCatatanKlinis] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!episode) return;
    setTglKeluarDmy(getTodayDmy());
    setJamKeluar(getNowHm());
    setCaraKeluar(episode.kodeUnit === 'PERINA' ? 'Pulang Sembuh / Perbaikan' : 'Pindah Ruang Rawat Inap');
    setDiagnosisKeluar(episode.diagnosisMasuk);
    setUnitTujuanPindah('');
    setKondisiPindahRanap('Stabil');
    setOutcomeAsfiksia(episode.outcomeAsfiksia && episode.outcomeAsfiksia !== 'N/A' ? episode.outcomeAsfiksia : 'Berhasil');
    const isBblr = episode.beratLahirGram !== null && episode.beratLahirGram < 2500;
    setStatusPenangananBblr(episode.statusPenangananBblr && episode.statusPenangananBblr !== 'N/A' ? episode.statusPenangananBblr : isBblr ? 'Berhasil' : 'N/A');
    setKriteriaInklusiBblr(episode.kriteriaInklusiBblr || (isBblr ? 'Inklusi' : 'N/A'));
    setKriteriaInklusiAsfiksia(episode.kriteriaInklusiAsfiksia || (episode.kasusAsfiksia === 'Ya' ? 'Inklusi' : 'N/A'));
    setPelaksanaanImd1Jam(episode.pelaksanaanImd1Jam || 'Ya');
    setPelaksanaanPmk(episode.pelaksanaanPmk || (isBblr ? 'Ya' : 'Eksklusi'));
    setEdukasiAsiEksklusif(episode.edukasiAsiEksklusif || 'Ya');
    setCatatanKlinis('');
  }, [episode]);

  if (!episode) return null;

  const isNeo = episode.kodeUnit === 'NICU' || episode.kodeUnit === 'PERINA';
  const isBblrCase = isNeo && episode.beratLahirGram !== null && episode.beratLahirGram < 2500;
  const needPicuCheck = episode.kodeUnit === 'PICU' && caraKeluar === 'Pindah Ruang Rawat Inap';
  const needNicuAsfiksiaCheck = episode.kodeUnit === 'NICU' && (episode.kasusAsfiksia === 'Ya' || episode.kriteriaAsfiksiaApgar === 'Iya');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await apiFetch<IpiBootstrapBundle & { message?: string }>(
        `/api/ipi/episodes/${episode.idEpisode}/discharge`,
        {
          method: 'POST',
          body: JSON.stringify({
            tglKeluar: normalizeIsoDate(tglKeluarDmy),
            jamKeluar,
            caraKeluar,
            diagnosisKeluar,
            unitTujuanPindah,
            kondisiPindahRanap: needPicuCheck ? kondisiPindahRanap : 'N/A',
            outcomeAsfiksia: needNicuAsfiksiaCheck ? outcomeAsfiksia : episode.outcomeAsfiksia,
            ...(isNeo
              ? {
                  statusPenangananBblr: isBblrCase ? statusPenangananBblr : 'N/A',
                  kriteriaInklusiBblr: isBblrCase ? kriteriaInklusiBblr : 'N/A',
                  kriteriaInklusiAsfiksia: needNicuAsfiksiaCheck ? kriteriaInklusiAsfiksia : episode.kriteriaInklusiAsfiksia,
                  pelaksanaanImd1Jam: episode.kodeUnit === 'PERINA' ? pelaksanaanImd1Jam : 'N/A',
                  pelaksanaanPmk: episode.kodeUnit === 'PERINA' ? pelaksanaanPmk : 'N/A',
                  edukasiAsiEksklusif: episode.kodeUnit === 'PERINA' ? edukasiAsiEksklusif : 'N/A',
                }
              : {}),
            catatanKlinis,
          }),
        }
      );
      onSuccess(res, res.message || 'Pasien berhasil dipulangkan.');
      onClose();
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Gagal memproses discharge pasien.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-sm p-4">
      <div className="w-full max-w-xl max-h-[92vh] flex flex-col bg-white dark:bg-[#0F1E17] border border-[#D8E6DD] dark:border-[#1F352A] rounded-2xl shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 bg-[#064E3B] text-white">
          <div className="flex items-center gap-3">
            <LogOut className="w-5 h-5" />
            <div>
              <h3 className="font-bold text-base">Discharge / Pemulangan · {episode.noBed}</h3>
              <p className="text-xs text-emerald-100/90">
                {episode.namaPasien} ({episode.noRm}) · Masuk {formatDmy(episode.tglMasuk)}
              </p>
            </div>
          </div>
          <button type="button" onClick={onClose} className="p-1.5 rounded-lg hover:bg-white/15">
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="overflow-y-auto p-6 space-y-4">
          <div className="grid grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-emerald-200/80 mb-1">
                Tgl Keluar (dd/mm/yyyy)
              </label>
              <IndoDateInput value={tglKeluarDmy} onChange={setTglKeluarDmy} required />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-emerald-200/80 mb-1">
                Jam Keluar (24J WIB)
              </label>
              <Time24Input value={jamKeluar} onChange={setJamKeluar} />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-emerald-200/80 mb-1">
              Cara Keluar *
            </label>
            <select
              value={caraKeluar}
              onChange={(e) => setCaraKeluar(e.target.value)}
              required
              className="w-full px-3.5 py-2 text-sm bg-[#F3F6F4] dark:bg-[#16261F] border border-[#DCE5DF] dark:border-[#243B31] rounded-xl text-[#0F1E17] dark:text-white"
            >
              {caraKeluarList.map((c) => (
                <option key={c.id} value={c.nilai}>{c.nilai}</option>
              ))}
            </select>
          </div>

          {needPicuCheck && (
            <div className="p-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-700/60 space-y-2">
              <div className="flex items-center gap-2 text-xs font-bold text-amber-900 dark:text-amber-200">
                <ShieldAlert className="w-4 h-4" /> Wajib Konfirmasi IMU PICU (Pindah Ruang Rawat Inap)
              </div>
              <select
                value={kondisiPindahRanap}
                onChange={(e) => setKondisiPindahRanap(e.target.value)}
                required
                className="w-full px-3 py-2 text-sm bg-white dark:bg-[#0F1E17] border border-amber-300 dark:border-amber-700 rounded-xl text-[#0F1E17] dark:text-white"
              >
                <option value="Stabil">Stabil (Memenuhi Kriteria Transfer PICU)</option>
                <option value="Belum Stabil">Belum Stabil</option>
              </select>
            </div>
          )}

          {needNicuAsfiksiaCheck && (
            <div className="p-3.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-300 dark:border-emerald-700/60 space-y-2.5">
              <div className="flex items-center gap-2 text-xs font-bold text-emerald-900 dark:text-emerald-200">
                <Stethoscope className="w-4 h-4" /> Konfirmasi IMU NICU (Outcome Kasus Asfiksia)
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 dark:text-emerald-200/80 mb-1">Outcome Asfiksia</label>
                  <select
                    value={outcomeAsfiksia}
                    onChange={(e) => setOutcomeAsfiksia(e.target.value)}
                    required
                    className="w-full px-3 py-2 text-sm bg-white dark:bg-[#0F1E17] border border-emerald-300 dark:border-emerald-700 rounded-xl text-[#0F1E17] dark:text-white"
                  >
                    <option value="Berhasil">Berhasil Ditangani</option>
                    <option value="Gagal">Gagal / Meninggal</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 dark:text-emerald-200/80 mb-1">Inklusi Asfiksia</label>
                  <select
                    value={kriteriaInklusiAsfiksia}
                    onChange={(e) => setKriteriaInklusiAsfiksia(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-white dark:bg-[#0F1E17] border border-emerald-300 dark:border-emerald-700 rounded-xl text-[#0F1E17] dark:text-white"
                  >
                    <option value="Inklusi">Inklusi</option>
                    <option value="Eksklusi">Eksklusi</option>
                  </select>
                </div>
              </div>
            </div>
          )}

          {isBblrCase && (
            <div className="p-3.5 rounded-xl bg-emerald-50/70 dark:bg-[#12261E] border border-[#C6E2D1] dark:border-[#244537] space-y-2">
              <div className="flex items-center gap-2 text-xs font-bold text-[#064E3B] dark:text-emerald-300">
                <Baby className="w-4 h-4" /> Konfirmasi Outcome Penanganan BBLR ({episode.beratLahirGram} gr)
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 dark:text-emerald-200/80 mb-1">Status Penanganan BBLR</label>
                  <select value={statusPenangananBblr} onChange={(e) => setStatusPenangananBblr(e.target.value)} className="w-full px-3 py-2 text-sm bg-white dark:bg-[#0F1E17] border border-[#DCE5DF] dark:border-[#243B31] rounded-xl text-[#0F1E17] dark:text-white">
                    <option value="Berhasil">Berhasil</option>
                    <option value="Tidak Berhasil">Tidak Berhasil</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 dark:text-emerald-200/80 mb-1">Kriteria Inklusi BBLR</label>
                  <select value={kriteriaInklusiBblr} onChange={(e) => setKriteriaInklusiBblr(e.target.value)} className="w-full px-3 py-2 text-sm bg-white dark:bg-[#0F1E17] border border-[#DCE5DF] dark:border-[#243B31] rounded-xl text-[#0F1E17] dark:text-white">
                    <option value="Inklusi">Inklusi</option>
                    <option value="Eksklusi">Eksklusi</option>
                  </select>
                </div>
              </div>
            </div>
          )}

          {episode.kodeUnit === 'PERINA' && (
            <div className="p-3.5 rounded-xl bg-[#F3F8F5] dark:bg-[#13261E] border border-[#D4E6DB] dark:border-[#233F32] space-y-2">
              <p className="text-xs font-bold text-[#064E3B] dark:text-emerald-300">Konfirmasi IMU Perinatologi (IMD, PMK & ASI)</p>
              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 dark:text-emerald-200/80 mb-1">IMD 1 Jam</label>
                  <select value={pelaksanaanImd1Jam} onChange={(e) => setPelaksanaanImd1Jam(e.target.value)} className="w-full px-2 py-1.5 text-xs bg-white dark:bg-[#0F1E17] border border-[#DCE5DF] dark:border-[#243B31] rounded-lg text-[#0F1E17] dark:text-white">
                    <option value="Ya">Ya</option>
                    <option value="Tidak">Tidak</option>
                    <option value="Eksklusi">Eksklusi</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 dark:text-emerald-200/80 mb-1">PMK</label>
                  <select value={pelaksanaanPmk} onChange={(e) => setPelaksanaanPmk(e.target.value)} className="w-full px-2 py-1.5 text-xs bg-white dark:bg-[#0F1E17] border border-[#DCE5DF] dark:border-[#243B31] rounded-lg text-[#0F1E17] dark:text-white">
                    <option value="Ya">Ya</option>
                    <option value="Tidak">Tidak</option>
                    <option value="Eksklusi">Eksklusi</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 dark:text-emerald-200/80 mb-1">Edukasi ASI</label>
                  <select value={edukasiAsiEksklusif} onChange={(e) => setEdukasiAsiEksklusif(e.target.value)} className="w-full px-2 py-1.5 text-xs bg-white dark:bg-[#0F1E17] border border-[#DCE5DF] dark:border-[#243B31] rounded-lg text-[#0F1E17] dark:text-white">
                    <option value="Ya">Ya</option>
                    <option value="Tidak">Tidak</option>
                  </select>
                </div>
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-emerald-200/80 mb-1">
                Diagnosis Keluar
              </label>
              <input
                type="text"
                value={diagnosisKeluar}
                onChange={(e) => setDiagnosisKeluar(e.target.value)}
                className="w-full px-3.5 py-2 text-sm bg-[#F3F6F4] dark:bg-[#16261F] border border-[#DCE5DF] dark:border-[#243B31] rounded-xl text-[#0F1E17] dark:text-white"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-emerald-200/80 mb-1">
                Ruang / RS Tujuan (Opsional)
              </label>
              <input
                type="text"
                value={unitTujuanPindah}
                onChange={(e) => setUnitTujuanPindah(e.target.value)}
                placeholder="Contoh: Ruang Melati / RS Rujukan"
                className="w-full px-3.5 py-2 text-sm bg-[#F3F6F4] dark:bg-[#16261F] border border-[#DCE5DF] dark:border-[#243B31] rounded-xl text-[#0F1E17] dark:text-white"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-emerald-200/80 mb-1">
              Catatan Resume Keluar
            </label>
            <textarea
              rows={2}
              value={catatanKlinis}
              onChange={(e) => setCatatanKlinis(e.target.value)}
              className="w-full px-3.5 py-2 text-sm bg-[#F3F6F4] dark:bg-[#16261F] border border-[#DCE5DF] dark:border-[#243B31] rounded-xl text-[#0F1E17] dark:text-white"
            />
          </div>

          <div className="flex justify-end gap-2.5 pt-2 border-t border-[#DCE5DF] dark:border-[#1F352A]">
            <button type="button" onClick={onClose} className="px-4 py-2 text-sm font-semibold rounded-xl border border-[#DCE5DF] dark:border-[#243B31] text-slate-600 dark:text-slate-300">
              Batal
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2 text-sm font-bold rounded-xl bg-rose-600 hover:bg-rose-700 text-white disabled:opacity-50"
            >
              {saving ? 'Memproses...' : 'Konfirmasi Discharge (Bed -> CLEANING)'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
