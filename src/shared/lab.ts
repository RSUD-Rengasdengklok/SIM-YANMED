import type { UserProfile } from './types';

export type LabShift = 'SIF 1 Pagi' | 'SIF 2 Sore' | 'SIF 3 Malam';
export type LabPeriodMode = 'BULANAN' | 'TRIWULAN' | 'TAHUNAN';
export type LabDataSourceMode = 'UTILITAS' | 'NUHA_RIKJANG';
export type LabSampleStatus = 'Diterima' | 'Diproses' | 'Validasi' | 'Selesai' | 'Reject / Ulang';
export type LabQcStatus = 'In-Control (OK)' | 'Warning' | 'Out-of-Control';

export const LAB_CATEGORIES = [
  'Hematologi',
  'Kimia Klinik',
  'Imunoserologi',
  'Urinalisis',
  'Feses',
  'Mikrobiologi',
  'Napza',
  'Bank Darah / Produk Darah',
  'Patologi Anatomi & Rujukan Khusus',
] as const;

export type LabCategory = (typeof LAB_CATEGORIES)[number];

export const LAB_SHIFTS: LabShift[] = ['SIF 1 Pagi', 'SIF 2 Sore', 'SIF 3 Malam'];

export type LabRefCategory =
  | 'DPJP_LAB'
  | 'ANALIS_ATLM'
  | 'INSTALASI_ASAL'
  | 'ASURANSI'
  | 'NILAI_KRITIS'
  | 'TARGET_MUTU';

export interface LabTestMaster {
  kodeTest: string;
  namaPemeriksaan: string;
  kategoriUtilitas: string;
  standarTatRegulerMnt: number;
  standarTatCitoMnt: number;
  isRujukanLuar: boolean;
  kodeLabRujukan: string;
  tarifRikjangRp: number;
  statusAktif: boolean;
  subKelompok?: string;
}

export const LAB_TAT_8_CATEGORIES = [
  'Hematologi',
  'Napza',
  'Kimia Klinik',
  'Serologi',
  'Urinalisis',
  'Mikrobiologi',
  'Feses',
  'Hemostasis',
] as const;

export type LabTat8Category = (typeof LAB_TAT_8_CATEGORIES)[number];

export const LAB_RUJUKAN_TEMPAT_OPTIONS = [
  'Prodia Karawang',
  'Pramita Karawang',
  'Cito Karawang',
  'RSUD Karawang',
  'Labkesda Kab. Karawang',
  'Lab PA WAS',
  'RS Hermina Karawang',
] as const;

export type LabAuditSkpJenis = 'SKP 1' | 'SKP 3' | 'SKP 5' | 'SKP 6';

export const LAB_SKP_MOMEN_OPTIONS: Record<LabAuditSkpJenis, string[]> = {
  'SKP 1': [
    'Sebelum Pengambilan Sampel (Flebotomi)',
    'Sebelum Pelabelan Tabung Sampel',
    'Sebelum Penyerahan Hasil Lab',
    'Sebelum Tindakan Pemeriksaan Khusus',
  ],
  'SKP 3': [
    'Pelabelan Reagen & Larutan B3',
    'Penyimpanan Suhu & Tanggal ED Reagen',
    'Pemisahan Limbah Infeksius / B3 Tajam',
    'Tanda Peringatan High-Alert / B3',
  ],
  'SKP 5': [
    'Momen 1: Sebelum Kontak Pasien',
    'Momen 2: Sebelum Tindakan Aseptik',
    'Momen 3: Setelah Terpapar Cairan Tubuh',
    'Momen 4: Setelah Kontak Pasien',
    'Momen 5: Setelah Kontak Lingkungan Pasien',
    'Kepatuhan Penggunaan APD Lengkap',
  ],
  'SKP 6': [
    'Identifikasi Pasien Risiko Jatuh di Ruang Tunggu',
    'Penggunaan Kursi Flebotomi Aman / Berpegangan',
    'Pendampingan Pasien Lansia / Lemah',
    'Edukasi Risiko Jatuh & Tanda Peringatan Lantai',
  ],
};

export interface LabRujukanKeluar {
  idRujukan: string;
  timestampInput: string;
  tanggal: string; // YYYY-MM-DD
  periodeBulan: number; // 1-12
  tahun: number;
  namaPasien: string;
  noRm: string;
  tglLahir: string; // YYYY-MM-DD
  usia: number | string;
  kategoriUsia: string;
  namaPemeriksaan: string;
  jamPengambilan: string; // HH:mm:ss or HH:mm
  jamSelesai: string; // HH:mm:ss or HH:mm
  durasiMenit: number | null;
  durasiText: string;
  dokterPengirim: string;
  asalRuangan: string;
  validator: string;
  tempatRujukan: string;
  hasil: string;
  statusHasil: 'Menunggu Hasil' | 'Selesai';
  petugasInput: string;
}

export interface LabAuditSkpPetugas {
  idAudit: string;
  timestampInput: string;
  tanggalObservasi: string; // YYYY-MM-DD
  jamObservasi: string; // HH:mm:ss or HH:mm
  periodeBulan: number; // 1-12
  tahun: number;
  jenisSkp: LabAuditSkpJenis;
  namaPetugas: string;
  profesiPetugas: string;
  unitRuangan: string;
  noRmPasien: string;
  namaPasien: string;
  momenObservasi: string;
  tanyaNama: 'Ya' | 'Tidak' | '';
  tanyaTglLahir: 'Ya' | 'Tidak' | '';
  caraVerbal: 'Ya' | 'Tidak' | '';
  caraVisual: 'Ya' | 'Tidak' | '';
  metodeTindakan: string;
  statusKepatuhan: 'Patuh' | 'Tidak Patuh';
  keteranganTambahan: string;
  auditor: string;
}

export interface LabRefItem {
  id: string;
  kategori: LabRefCategory;
  kode: string;
  nilai: string;
  subInfo: string;
}

export interface LabTargets {
  nilaiKritisMenit: number;
  nilaiKritisPersen: number;
  zeroNsiPersen: number;
  tatPersen: number;
  zeroSalahSerahPersen: number;
  rejectSampelMax: number;
  pmiQcPersen: number;
  suhuKulkasMin: number;
  suhuKulkasMax: number;
}

export interface LabTransaction {
  idTransaksi: string;
  timestampInput: string;
  nomorLabNuha: string;
  tanggalDaftar: string; // YYYY-MM-DD
  periodeBulan: number; // 1-12
  periodeTriwulan: number; // 1-4
  tahun: number;
  sif: LabShift;
  analisInput: string;
  analisProses: string;
  analisValidasi: string;
  dpjpLab: string;

  // Identitas pasien (internal saja, TIDAK pernah keluar ke TV publik)
  noRm: string;
  namaPasien: string;
  nik: string;
  jenisKelamin: 'L' | 'P';
  tanggalLahir: string; // YYYY-MM-DD
  usiaThn: number;
  kategoriUsia: string;
  kecamatan: string;

  // Klinis & Asal
  instalasiAsal: string;
  ruanganPoliAsal: string;
  dokterPengirim: string;
  asuransiJaminan: string;
  diagnosa: string;
  jenisRequest: 'Reguler' | 'CITO';
  kategoriUtama: string;
  daftarPemeriksaan: string[];
  jumlahParameterTest: number;
  statusRujukanLuar: boolean;
  labRujukanTujuan: string;
  estimasiTarifRikjang: number;

  // Waktu & Mutu TAT
  jamDaftar: string; // HH:mm
  jamSamplingTerima: string; // HH:mm
  jamValidasiHasil: string; // HH:mm
  tatMenit: number | null;
  targetTatMenit: number;
  statusTat: 'Patuh' | 'Tidak Patuh' | 'Menunggu';
  statusSampel: LabSampleStatus;
  adaNilaiKritis: boolean;
  statusPenyerahanHasil: 'Benar' | 'Salah Serah' | 'Belum Diserahkan';
  catatan?: string;
}

export interface LabCriticalTbakLog {
  idKritis: string;
  idTransaksi: string;
  tanggal: string; // YYYY-MM-DD
  periodeBulan: number;
  periodeTriwulan: number;
  tahun: number;
  sif: LabShift;
  noRm: string;
  namaPasien: string;
  instalasiRuangan: string;
  parameterKritis: string;
  nilaiHasilKritis: string;
  jamHasilValidasi: string; // HH:mm
  jamLaporUnitDpjp: string; // HH:mm
  durasiLaporMenit: number;
  statusKepatuhan30Mnt: 'Patuh' | 'Tidak Patuh';
  metodeTbakLengkap: boolean;
  petugasPelapor: string;
  namaPenerimaLaporan: string;
  jamKonfirmasiDpjp: string;
  catatanTindakLanjut: string;
}

export interface LabPmiQcLog {
  idLog: string;
  tanggal: string;
  periodeBulan: number;
  periodeTriwulan: number;
  tahun: number;
  sif: LabShift;
  qcHematologi: LabQcStatus;
  qcKimiaKlinik: LabQcStatus;
  qcUrinalisa: LabQcStatus;
  qcImunoserologi: LabQcStatus;
  statusPmiHarian: 'Patuh' | 'Perlu Evaluasi';
  suhuRuanganC: number;
  suhuKulkasReagenC: number;
  statusSuhuReagen: 'Sesuai Standar (2-8°C)' | 'Di Luar Standar';
  insidenTertusukJarumNsi: number;
  detailInsidenK3: string;
  skp1Num: number;
  skp1Den: number;
  skp2Num: number;
  skp2Den: number;
  skp3Num: number;
  skp3Den: number;
  skp5Num: number;
  skp5Den: number;
  skp6Num: number;
  skp6Den: number;
  petugasInput: string;
}

export interface LabSdmKendalaLog {
  idRecord: string;
  timestamp: string;
  tipeRecord: 'SDM' | 'KENDALA_REAGEN' | 'KENDALA_ALAT' | 'RTL_MUTU';
  periodeBulan: number;
  tahun: number;
  pembuat: string;
  judulAtauNama: string;
  kategoriAtauJabatan: string;
  nilaiAngka1: number;
  nilaiAngka2: number;
  detailDeskripsi: string;
  rencanaTindakLanjut: string;
  statusRtl: 'Open' | 'Proses' | 'Selesai';
}

export interface LabSignatories {
  kotaTanggal: string;
  pembuatLabel: string;
  pembuatNama: string;
  pembuatNip: string;
  pengetahuiLabel: string;
  pengetahuiNama: string;
  pengetahuiNip: string;
  pejabatMengetahuiLabel?: string;
  pejabatMengetahuiNama?: string;
  pejabatMengetahuiNip?: string;
  narasiPdsaPlan: string;
  narasiPdsaDo: string;
  narasiPdsaStudy: string;
  narasiPdsaAct: string;
}

export interface LabReportLog {
  id: string;
  timestamp: string;
  jenis: 'PDF_A4' | 'PPTX_12' | 'CSV_REKAP' | 'PDF_REKAP';
  periodeLabel: string;
  pembuat: string;
  catatan: string;
}

export interface LabSensusShiftLog {
  idSensus: string;
  tanggal: string; // YYYY-MM-DD
  periodeBulan: number;
  periodeTriwulan: number;
  tahun: number;
  sif: LabShift;
  petugasPj: string;
  totalPasienShift: number;
  totalCito: number;
  totalTestItem: number;
  jmlNilaiKritis: number;
  jmlSampelReject: number;
  jmlRujukanLuar: number;
  statusKonfirmasi: 'Ada Pemeriksaan' | 'Nihil Pemeriksaan';
  catatanOperanAlatReagen: string;
  timestampKonfirmasi: string;
}

export interface LabAutoSensusPreview {
  tanggal: string;
  sif: LabShift;
  totalPasienShift: number;
  totalCito: number;
  totalTestItem: number;
  jmlNilaiKritis: number;
  jmlSampelReject: number;
  jmlRujukanLuar: number;
  statusKonfirmasi: 'Ada Pemeriksaan' | 'Nihil Pemeriksaan';
}

export interface LabComplianceDayRow {
  tanggal: string; // YYYY-MM-DD
  sif1: 'TERKONFIRMASI' | 'BELUM';
  sif2: 'TERKONFIRMASI' | 'BELUM';
  sif3: 'TERKONFIRMASI' | 'BELUM';
  pmi: 'PATUH' | 'EVALUASI' | 'BELUM';
  sif1Pasien: number;
  sif2Pasien: number;
  sif3Pasien: number;
  suhuKulkas?: number;
}

export interface LabStateBundle {
  transactions: LabTransaction[];
  kritisLogs: LabCriticalTbakLog[];
  rujukanKeluar?: LabRujukanKeluar[];
  auditSkp?: LabAuditSkpPetugas[];
  sensusShift?: LabSensusShiftLog[];
  pmiQcLogs: LabPmiQcLog[];
  sdmKendala: LabSdmKendalaLog[];
  masterTests: LabTestMaster[];
  masterVersion?: string;
  referensi: LabRefItem[];
  signatories: LabSignatories;
  reportLogs: LabReportLog[];
  updatedAt: string;
}

// ========================= SEPARATE NUHA ARCHIVE =========================

export interface NuhaImportBatch {
  batchId: string;
  timestamp: string;
  tipeImport: 'FILE1_MASTER' | 'FILE3_RIKJANG';
  fileName: string;
  periodeLabel: string;
  uploader: string;
  totalRows: number;
  insertedRows: number;
  skippedRows: number;
  status: 'SELESAI' | 'ROLLED_BACK';
}

export interface NuhaMasterRow {
  rowKey: string;
  batchId: string;
  tanggal: string; // YYYY-MM-DD
  periodeBulan: number;
  tahun: number;
  noLab: string;
  noRm: string;
  namaPasien: string;
  jenisKelamin: string;
  usia: string;
  instalasi: string;
  ruanganPoli: string;
  dokterPengirim: string;
  penjamin: string;
  kategori: string;
  daftarTest: string;
  jenisRequest: 'Reguler' | 'CITO';
  rawCols: Record<string, string>;
}

export interface NuhaRikjangRow {
  rowKey: string;
  batchId: string;
  tanggal: string; // YYYY-MM-DD
  periodeBulan: number;
  tahun: number;
  noLab: string;
  noRm: string;
  namaPasien: string;
  instalasi: string;
  ruanganPoli: string;
  penjamin: string;
  namaTestBersih: string;
  namaTestAsli: string;
  kategori: string;
  jenisRequest: 'Reguler' | 'CITO';
  isRujukanLuar: boolean;
  labRujukan: string;
  hargaRp: number;
  tatMenit: number;
  targetTatMenit: number;
  statusTat: 'Patuh' | 'Tidak Patuh';
  rawCols: Record<string, string>;
}

export interface LabNuhaArchiveBundle {
  masterRows: NuhaMasterRow[];
  rikjangRows: NuhaRikjangRow[];
  batches: NuhaImportBatch[];
  updatedAt: string;
}

// ============================== RBAC (NO MOD) ==============================

export function canAccessLabModule(profile: UserProfile | null | undefined): boolean {
  if (!profile) return false;
  if (profile.role === 'MOD') return false;
  if (
    profile.role === 'SUPER_ADMIN' ||
    profile.role === 'MANAJEMEN' ||
    profile.role === 'KA_INSTALASI'
  ) {
    return true;
  }
  return profile.unitCode === 'LAB';
}

export function canWriteLabOperations(profile: UserProfile | null | undefined): boolean {
  if (!canAccessLabModule(profile) || !profile) return false;
  if (profile.role === 'MANAJEMEN') return false;
  return (
    profile.role === 'SUPER_ADMIN' ||
    profile.role === 'KA_INSTALASI' ||
    profile.unitCode === 'LAB'
  );
}

export function canDeleteLabOperation(profile: UserProfile | null | undefined): boolean {
  if (!canAccessLabModule(profile) || !profile) return false;
  return (
    profile.role === 'SUPER_ADMIN' ||
    profile.role === 'KA_INSTALASI' ||
    (profile.role === 'KEPALA_UNIT' && profile.unitCode === 'LAB')
  );
}

export function canManageLabMaster(profile: UserProfile | null | undefined): boolean {
  return canDeleteLabOperation(profile);
}

// ========================= TIME, PARSING & REFERRAL ========================

export function getLabWibToday(): string {
  const now = new Date();
  const wib = new Date(now.getTime() + 7 * 60 * 60 * 1000);
  return wib.toISOString().slice(0, 10);
}

export function getLabQuarter(month1to12: number): number {
  return Math.min(4, Math.max(1, Math.ceil(month1to12 / 3)));
}

export function parseTimeToMinutes(hm: string): number | null {
  if (!hm) return null;
  const m = String(hm).trim().match(/^(\d{1,2}):(\d{2})/);
  if (!m) return null;
  const h = Number(m[1]);
  const min = Number(m[2]);
  if (h < 0 || h > 23 || min < 0 || min > 59) return null;
  return h * 60 + min;
}

/**
 * Hitung durasi lintas tengah malam (modulo 24 jam / 1440 menit)
 * Aman untuk SIF 3 Malam (contoh 23:45 -> 00:25 = 40 menit).
 */
export function hitungDurasiMenitLintasMalam(jamMulai: string, jamSelesai: string): number | null {
  const a = parseTimeToMinutes(jamMulai);
  const b = parseTimeToMinutes(jamSelesai);
  if (a === null || b === null) return null;
  let diff = b - a;
  if (diff < 0) diff += 1440;
  return diff;
}

export function normalizeTime24(raw: string): string {
  const s = String(raw || '').trim();
  if (!s) return '';
  const m = s.match(/^(\d{1,2}):(\d{2})(?::(\d{2}))?/);
  if (!m) return '';
  const h = Math.min(23, Math.max(0, Number(m[1])));
  const min = Math.min(59, Math.max(0, Number(m[2])));
  const sec = Math.min(59, Math.max(0, Number(m[3] || 0)));
  return `${String(h).padStart(2, '0')}:${String(min).padStart(2, '0')}:${String(sec).padStart(2, '0')}`;
}

export function formatDurasiText(menit: number | null): string {
  if (menit === null || !Number.isFinite(menit) || menit < 0) return 'Menunggu Hasil';
  if (menit < 60) return `${Math.round(menit)} menit`;
  const h = Math.floor(menit / 60);
  const m = Math.round(menit % 60);
  if (h >= 24) {
    const d = Math.floor(h / 24);
    const rh = h % 24;
    return `${d} hari ${rh} jam ${m} mnt`;
  }
  return m > 0 ? `${h} jam ${m} mnt` : `${h} jam`;
}

export function formatDateIdDisplay(ymd: string): string {
  const m = String(ymd || '').match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!m) return ymd || '-';
  return `${m[3]}/${m[2]}/${m[1]}`;
}

export function splitTestsSafe(raw: string | string[]): string[] {
  if (Array.isArray(raw)) {
    return raw.map((s) => String(s || '').trim()).filter(Boolean);
  }
  return String(raw || '')
    .split(/,(?![^()]*\))/)
    .map((s) => s.trim())
    .filter(Boolean);
}

export function detectShiftBucket(rawSif: string): 1 | 2 | 3 {
  const s = String(rawSif || '').toLowerCase();
  if (s.includes('3') || s.includes('malam')) return 3;
  if (s.includes('2') || s.includes('sore')) return 2;
  return 1;
}

export function mapTatBucket8(testName: string, fallbackKat?: string): LabTat8Category {
  const t = String(testName || '').toLowerCase();
  if (/\b(pt|aptt|inr|ct|bt|tt)\b|prothrombin|thromboplastin|trombin time|clotting time|pembekuan|pendarahan|perdarahan|d-dimer|fibrinogen|agregasi trombosit|protein [cs]\b|hemostasis/.test(t)) return 'Hemostasis';
  if (/napza|amphet|metamphet|methamp|thc|canab|cannab|mariyuana|benzo|morph|ophium|coccain|cocain|opiat|barbiturat|mdma|gorilla|phencyclidine|alkohol|narkoba/.test(t)) return 'Napza';
  if (/feses|faeces|tinja|darah samar|swab dubur|benzidine/.test(t)) return 'Feses';
  if (/urin|sedimen|esbach|bence jones|protein kuantitatif|reduksi protein|tes kehamilan|tes titer beta hcg|plano/.test(t)) return 'Urinalisis';
  if (/bta|gram|kultur|jamur|koh|mikrobiolog|sputum|swab|sekret|difteri|diphteri|tcm|genexpert/.test(t)) return 'Mikrobiologi';
  if (/hbsag|hbe ag|anti hav|anti hbc|anti hbe|anti hiv|hiv|hcv|aca ig|syphilis|sifilis|vdrl|tpha|widal|tubex|dengue|ns\s*1|igg|igm|iga|ige|crp|rheumatoid|rf|asto|ana\b|anti ds dna|komplemen|interleukin|prokalsitonin|covid|sars|afp|ca-125|ca-15-3|ca-19-9|cea|cyfra|nse|psa|imuno|serolog|crossmatch|coombs|incompatible|imltd|uji saring nat|apheresis|leukodepleted|darah biasa|rhesus|bdrs/.test(t)) return 'Serologi';
  if (/glukosa|gds|gdp|gd2pp|ttgo|hba1c|ureum|kreatinin|creatinin|cystatin|cct|asam urat|sgot|sgpt|ast|alt|bilirubin|kolesterol|cholesterol|trigliserida|hdl|ldl|albumin|globulin|protein|fosfor|fospor|elektrolit|natrium|kalium|clorida|klorida|kalsium|calsium|magnesium|agd|analisa gas darah|bga|kimia|troponin|ckmb|\bck\b|ldh|amilase|amylase|lipase|gama gt|gamma|ggt|alkali|alkaline|kolinesterase|ammonia|bicarbonate|fructosamine|homocysteine|iron|uibc|apo [ab]|ceruloplasmin|ferritin|nt-pro bnp|myoglobin|t3|t4|tsh|estradiol|fsh|\blh\b|kortisol|paratiroid|progresteron|prolaktin|testoteron|growth hormon|beta hcg kuantitatif|cairan|sperma|antibodi vagina/.test(t)) return 'Kimia Klinik';
  if (/hematologi|darah rutin|darah lengkap|hb|hemoglobin|leukosit|trombosit|eritrosit|hematokrit|led|retikulosit|mdt|morfologi|golongan darah|it ratio|inklusi|feritin|transferin|asam folat|vitamin b12|g6pd|eosinofil|malaria|filaria/.test(t)) return 'Hematologi';
  const fk = String(fallbackKat || '').toLowerCase();
  if (fk.includes('napza')) return 'Napza';
  if (fk.includes('kimia')) return 'Kimia Klinik';
  if (fk.includes('imuno') || fk.includes('serolog') || fk.includes('bank darah')) return 'Serologi';
  if (fk.includes('urin')) return 'Urinalisis';
  if (fk.includes('mikro')) return 'Mikrobiologi';
  if (fk.includes('feses')) return 'Feses';
  return 'Hematologi';
}

export function hitungUsiaDanKategori(
  tglLahir: string,
  tglDaftar: string
): { usiaThn: number; kategoriUsia: string } {
  if (!tglLahir || !tglDaftar) return { usiaThn: 0, kategoriUsia: 'Dewasa' };
  const d1 = new Date(`${tglLahir}T00:00:00`);
  const d2 = new Date(`${tglDaftar}T00:00:00`);
  if (Number.isNaN(d1.getTime()) || Number.isNaN(d2.getTime()) || d2 < d1) {
    return { usiaThn: 0, kategoriUsia: 'Dewasa' };
  }
  const days = Math.floor((d2.getTime() - d1.getTime()) / (1000 * 60 * 60 * 24));
  const years = Math.floor(days / 365.25);
  let kat = 'Dewasa';
  if (days <= 365) kat = 'Bayi/Balita';
  else if (years < 5) kat = 'Bayi/Balita';
  else if (years < 12) kat = 'Anak';
  else if (years < 18) kat = 'Remaja';
  else if (years >= 60) kat = 'Lansia';
  return { usiaThn: years, kategoriUsia: kat };
}

export function deteksiRujukanLuar(namaTest: string): {
  isRujukan: boolean;
  tujuan: string;
} {
  const s = String(namaTest || '').trim();
  const upper = s.toUpperCase();
  if (/\[H\]|\(H\)/.test(upper)) return { isRujukan: true, tujuan: 'Lab Rujukan (H)' };
  if (/\(P\)|\[P\]/.test(upper)) return { isRujukan: true, tujuan: 'Lab Rujukan (P)' };
  if (/\(D\)|\[D\]/.test(upper)) return { isRujukan: true, tujuan: 'Lab Rujukan (D)' };
  if (/\(W\)|\[W\]/.test(upper)) return { isRujukan: true, tujuan: 'Lab Rujukan (W)' };
  if (/\(K\)|\[K\]/.test(upper)) return { isRujukan: true, tujuan: 'Lab Rujukan (K)' };
  if (upper.includes('- WAS') || upper.includes('WAS')) {
    return { isRujukan: true, tujuan: 'Lab Patologi Anatomi (WAS)' };
  }
  return { isRujukan: false, tujuan: 'Internal RSUD' };
}

export function cleanNamaPemeriksaanNuha(raw: string): string[] {
  const txt = String(raw || '').trim();
  if (!txt) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  const parts = txt.includes('#') || txt.includes('|') ? txt.split(/[#|]+/) : txt.split(',');
  for (const part of parts) {
    const clean = part.replace(/^[\s\-•]+/, '').trim();
    if (!clean) continue;
    const key = clean.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      out.push(clean);
    }
  }
  return out;
}

export function parseRupiahToNumber(rawPrice: unknown): number {
  if (typeof rawPrice === 'number') return Number.isFinite(rawPrice) ? Math.round(rawPrice) : 0;
  let s = String(rawPrice ?? '').replace(/Rp/gi, '').replace(/\s+/g, '');
  if (!s) return 0;
  if (s.includes(',')) s = s.split(',')[0];
  const clean = s.replace(/[^\d-]/g, '');
  return parseInt(clean, 10) || 0;
}

export function parseSelisihWaktuToMinutes(rawStr: unknown): number {
  if (typeof rawStr === 'number') return Number.isFinite(rawStr) ? round2(rawStr) : 0;
  const s = String(rawStr ?? '').toLowerCase().trim();
  if (!s) return 0;
  const hari = parseInt((s.match(/(\d+)\s*hari/) || [])[1] || '0', 10);
  const jam = parseInt((s.match(/(\d+)\s*jam/) || [])[1] || '0', 10);
  const menit = parseInt((s.match(/(\d+)\s*menit/) || [])[1] || '0', 10);
  const detik = parseInt((s.match(/(\d+)\s*detik/) || [])[1] || '0', 10);
  if (hari || jam || menit || detik) {
    return round2(hari * 1440 + jam * 60 + menit + detik / 60);
  }
  const hm = s.match(/^(\d{1,2}):(\d{2})(?::(\d{2}))?$/);
  if (hm) {
    return round2(
      parseInt(hm[1], 10) * 60 +
        parseInt(hm[2], 10) +
        parseInt(hm[3] || '0', 10) / 60
    );
  }
  const num = parseFloat(s.replace(',', '.'));
  return Number.isFinite(num) ? round2(num) : 0;
}

export function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

export function safeRateTdd(num: number, den: number): number | null {
  if (!den || den <= 0) return null;
  return round2((num / den) * 100);
}

export function formatPctTdd(rate: number | null): string {
  if (rate === null || !Number.isFinite(rate)) return 'TDD';
  return `${rate.toFixed(1)}%`;
}

export function formatRupiah(val: number): string {
  return `Rp ${Math.round(val || 0).toLocaleString('id-ID')}`;
}

export function extractLabTargets(referensi: LabRefItem[]): LabTargets {
  const num = (kode: string, fallback: number) => {
    const found = referensi.find((r) => r.kategori === 'TARGET_MUTU' && r.kode === kode);
    const parsed = found ? Number(found.nilai) : NaN;
    return Number.isFinite(parsed) ? parsed : fallback;
  };
  return {
    nilaiKritisMenit: num('Target_NilaiKritis_Menit', 30),
    nilaiKritisPersen: num('Target_NilaiKritis_Persen', 100),
    zeroNsiPersen: num('Target_ZeroNSI_Persen', 100),
    tatPersen: num('Target_TAT_Persen', 80),
    zeroSalahSerahPersen: num('Target_ZeroSalahSerah_Persen', 100),
    rejectSampelMax: num('Target_RejectSampel_Max', 2),
    pmiQcPersen: num('Target_PMI_QC_Persen', 100),
    suhuKulkasMin: num('Suhu_Kulkas_Min', 2),
    suhuKulkasMax: num('Suhu_Kulkas_Max', 8),
  };
}

export function enrichLabTransaction(
  trx: LabTransaction,
  masterTests: LabTestMaster[],
  targets: LabTargets
): LabTransaction {
  const [yStr, mStr] = (trx.tanggalDaftar || getLabWibToday()).split('-');
  const tahun = Number(yStr) || new Date().getFullYear();
  const periodeBulan = Math.min(12, Math.max(1, Number(mStr) || 1));
  const periodeTriwulan = getLabQuarter(periodeBulan);
  const { usiaThn, kategoriUsia } = hitungUsiaDanKategori(trx.tanggalLahir, trx.tanggalDaftar);

  const selectedNames = Array.isArray(trx.daftarPemeriksaan)
    ? trx.daftarPemeriksaan.filter(Boolean)
    : [];
  const lookup = new Map<string, LabTestMaster>();
  for (const m of masterTests) lookup.set(m.namaPemeriksaan.toLowerCase(), m);

  let tarif = 0;
  let maxTargetTat = trx.jenisRequest === 'CITO' ? 30 : 60;
  let isRujukan = false;
  let rujukanTujuan = 'Internal RSUD';
  let katUtama = trx.kategoriUtama || 'Hematologi';

  if (selectedNames.length > 0) {
    maxTargetTat = 0;
    selectedNames.forEach((name, idx) => {
      const m = lookup.get(name.toLowerCase());
      if (m) {
        if (idx === 0) katUtama = m.kategoriUtilitas;
        tarif += m.tarifRikjangRp || 0;
        const candTat = trx.jenisRequest === 'CITO' ? m.standarTatCitoMnt : m.standarTatRegulerMnt;
        if (candTat > maxTargetTat) maxTargetTat = candTat;
        if (m.isRujukanLuar) {
          isRujukan = true;
          rujukanTujuan = m.kodeLabRujukan || deteksiRujukanLuar(name).tujuan;
        }
      } else {
        const ref = deteksiRujukanLuar(name);
        if (ref.isRujukan) {
          isRujukan = true;
          rujukanTujuan = ref.tujuan;
        }
        const fallbackTat = trx.jenisRequest === 'CITO' ? 30 : 60;
        if (fallbackTat > maxTargetTat) maxTargetTat = fallbackTat;
      }
    });
  }

  if (maxTargetTat <= 0) maxTargetTat = trx.jenisRequest === 'CITO' ? 30 : 60;
  const startClock = trx.jamSamplingTerima || trx.jamDaftar;
  const tatMenit =
    trx.statusSampel === 'Selesai' && trx.jamValidasiHasil && startClock
      ? hitungDurasiMenitLintasMalam(startClock, trx.jamValidasiHasil)
      : trx.jamValidasiHasil && startClock
        ? hitungDurasiMenitLintasMalam(startClock, trx.jamValidasiHasil)
        : null;

  let statusTat: LabTransaction['statusTat'] = 'Menunggu';
  if (tatMenit !== null) {
    statusTat = tatMenit <= maxTargetTat ? 'Patuh' : 'Tidak Patuh';
  }
  if (targets.tatPersen < 0) statusTat = 'Menunggu'; // keeps lint happy on target usage

  return {
    ...trx,
    tahun,
    periodeBulan,
    periodeTriwulan,
    usiaThn,
    kategoriUsia,
    kategoriUtama: katUtama,
    daftarPemeriksaan: selectedNames,
    jumlahParameterTest: Math.max(selectedNames.length, trx.jumlahParameterTest || 0),
    statusRujukanLuar: isRujukan,
    labRujukanTujuan: rujukanTujuan,
    estimasiTarifRikjang: tarif > 0 ? tarif : trx.estimasiTarifRikjang || 0,
    targetTatMenit: maxTargetTat,
    tatMenit,
    statusTat,
  };
}

// ===================== 6 OFFICIAL QUALITY INDICATORS (TDD) =================

export interface LabIndicatorCard {
  code: string;
  label: string;
  targetLabel: string;
  targetValue: number;
  direction: 'GTE' | 'LTE';
  num: number;
  den: number;
  pct: number | null;
  status: 'TDD' | 'TERCAPAI' | 'PERLU_EVALUASI';
  detail: string;
}

export interface LabMonthlyPoint {
  bulan: number;
  label: string;
  totalKunjungan: number;
  totalTest: number;
  inm1Pct: number | null;
  imu2Pct: number | null;
  tatPct: number | null;
  zeroSalahPct: number | null;
  rejectPct: number | null;
  pmiPct: number | null;
  omzetRp: number;
}

export interface LabTat8Row {
  kategori: LabTat8Category;
  jumlahPemeriksaan: number;
  jumlahTepatWaktu: number;
  capaian: number | null;
}

export interface LabTatBreakdown8 {
  rows: LabTat8Row[];
  totalPemeriksaan: number;
  totalTepatWaktu: number;
  capaian: number | null;
  target: number;
  status: 'TDD' | 'TERCAPAI' | 'EVALUASI';
}

export interface LabDailyVisitRow {
  tanggal: string;
  pasien: number;
  itemTest: number;
  sif1: number;
  sif2: number;
  sif3: number;
  itemSif1: number;
  itemSif2: number;
  itemSif3: number;
  cito: number;
  reguler: number;
  tatSesuai: number;
  tatTotal: number;
  kritis: number;
  nilaiRp: number;
}

export interface LabDailyVisitsSummary {
  rows: LabDailyVisitRow[];
  totalHariAktif: number;
  totalPasien: number;
  totalItem: number;
  avgPasien: number;
  avgItem: number;
  peakDate: string;
  peakPasien: number;
  peakItem: number;
}

export interface LabShiftBulananRow {
  bulan: number;
  label: string;
  sif1Pasien: number;
  sif2Pasien: number;
  sif3Pasien: number;
  totalPasien: number;
  sif1Item: number;
  sif2Item: number;
  sif3Item: number;
  totalItem: number;
}

export interface LabShiftBulananSummary {
  months: LabShiftBulananRow[];
  periodeTotals: {
    sif1Pasien: number;
    sif2Pasien: number;
    sif3Pasien: number;
    sif1Item: number;
    sif2Item: number;
    sif3Item: number;
  };
  tahunanTotals: {
    sif1Pasien: number;
    sif2Pasien: number;
    sif3Pasien: number;
    totalPasien: number;
    sif1Item: number;
    sif2Item: number;
    sif3Item: number;
    totalItem: number;
  };
}

export interface LabTestInstalasiRow {
  nama: string;
  kategori: string;
  isRujukan: boolean;
  rawatJalan: number;
  rawatDarurat: number;
  rawatInap: number;
  jumlah: number;
}

export interface LabMutu12BulanRow {
  kode: string;
  nama: string;
  target: number;
  operator: '>=' | '<=';
  months: Array<{
    bulan: number;
    label: string;
    num: number;
    den: number;
    pct: number | null;
    status: 'TDD' | 'TERCAPAI' | 'EVALUASI';
  }>;
  tahunan: {
    num: number;
    den: number;
    pct: number | null;
    status: 'TDD' | 'TERCAPAI' | 'EVALUASI';
  };
}

export interface LabDashboardStats {
  sumberData: LabDataSourceMode;
  periodeLabel: string;
  kpis: {
    totalKunjungan: number;
    totalTestItem: number;
    totalCito: number;
    totalRujukan: number;
    totalOmzetRp: number;
    avgTatMenit: number | null;
    totalNilaiKritis: number;
    totalReject: number;
  };
  indicators: LabIndicatorCard[];
  monthlySeries: LabMonthlyPoint[];
  mutu12Bulan: LabMutu12BulanRow[];
  tatBreakdown8: LabTatBreakdown8;
  dailyVisits: LabDailyVisitsSummary;
  shiftBulanan: LabShiftBulananSummary;
  byCategory: Array<{ name: string; count: number; omzetRp: number }>;
  byInstalasi: Array<{ name: string; count: number }>;
  byAsuransi: Array<{ name: string; count: number }>;
  byShift: Array<{ name: string; count: number }>;
  allTests: LabTestInstalasiRow[];
  top15Tests: Array<{ name: string; count: number; kategori: string; isRujukan: boolean }>;
  skpSummary: Array<{ kode: string; label: string; sumber: string; num: number; den: number; pct: number | null }>;
}

const MONTH_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agt', 'Sep', 'Okt', 'Nov', 'Des'];

function matchesPeriod(
  tahun: number,
  bulan: number,
  mode: LabPeriodMode,
  filterYear: number,
  filterMonth: number,
  filterQuarter: number
): boolean {
  if (tahun !== filterYear) return false;
  if (mode === 'BULANAN') return bulan === filterMonth;
  if (mode === 'TRIWULAN') return getLabQuarter(bulan) === filterQuarter;
  return true;
}

function makeIndicator(
  code: string,
  label: string,
  targetLabel: string,
  targetValue: number,
  direction: 'GTE' | 'LTE',
  num: number,
  den: number,
  detail: string
): LabIndicatorCard {
  const pct = safeRateTdd(num, den);
  let status: LabIndicatorCard['status'] = 'TDD';
  if (pct !== null) {
    status = direction === 'GTE' ? (pct >= targetValue ? 'TERCAPAI' : 'PERLU_EVALUASI') : (pct <= targetValue ? 'TERCAPAI' : 'PERLU_EVALUASI');
  }
  return { code, label, targetLabel, targetValue, direction, num, den, pct, status, detail };
}

export function computeLabDashboardStats(
  state: LabStateBundle,
  nuha: LabNuhaArchiveBundle | null,
  sumberData: LabDataSourceMode,
  mode: LabPeriodMode,
  filterYear: number,
  filterMonth: number,
  filterQuarter: number
): LabDashboardStats {
  const targets = extractLabTargets(state.referensi);
  const periodeLabel =
    mode === 'BULANAN'
      ? `${MONTH_SHORT[filterMonth - 1]} ${filterYear}`
      : mode === 'TRIWULAN'
        ? `Triwulan ${filterQuarter} ${filterYear}`
        : `Tahun ${filterYear}`;

  const txInPeriod = state.transactions.filter((t) =>
    matchesPeriod(t.tahun, t.periodeBulan, mode, filterYear, filterMonth, filterQuarter)
  );
  const kritisInPeriod = state.kritisLogs.filter((k) =>
    matchesPeriod(k.tahun, k.periodeBulan, mode, filterYear, filterMonth, filterQuarter)
  );
  const pmiInPeriod = state.pmiQcLogs.filter((p) =>
    matchesPeriod(p.tahun, p.periodeBulan, mode, filterYear, filterMonth, filterQuarter)
  );
  const rujukanKeluarInPeriod = (state.rujukanKeluar || []).filter((r) =>
    matchesPeriod(r.tahun, r.periodeBulan, mode, filterYear, filterMonth, filterQuarter)
  );
  const auditSkpInPeriod = (state.auditSkp || []).filter((a) =>
    matchesPeriod(a.tahun, a.periodeBulan, mode, filterYear, filterMonth, filterQuarter)
  );
  const nuhaInPeriod = (nuha?.rikjangRows || []).filter((r) =>
    matchesPeriod(r.tahun, r.periodeBulan, mode, filterYear, filterMonth, filterQuarter)
  );

  // Helper: classify installation into 3 official RSUD buckets
  const classifyInst3 = (ins: string): 'rawatJalan' | 'rawatDarurat' | 'rawatInap' => {
    const s = String(ins || '').toUpperCase();
    if (s.includes('IGD') || s.includes('DARURAT') || s.includes('UGD')) return 'rawatDarurat';
    if (
      s.includes('INAP') ||
      s.includes('ICU') ||
      s.includes('PICU') ||
      s.includes('NICU') ||
      s.includes('HCU') ||
      s.includes('PERINA') ||
      s.includes('VK') ||
      s.includes('PONEK') ||
      s.includes('IBS') ||
      s.includes('BEDAH')
    ) {
      return 'rawatInap';
    }
    return 'rawatJalan';
  };

  const countTxTatItems = (t: LabTransaction): number => {
    const items = splitTestsSafe(t.daftarPemeriksaan);
    return items.length > 0 ? items.length : Math.max(1, t.jumlahParameterTest || 1);
  };

  // Counters based on selected source
  const useNuha = sumberData === 'NUHA_RIKJANG';
  const totalKunjungan = useNuha
    ? new Set(nuhaInPeriod.map((r) => r.noLab || r.noRm + r.tanggal)).size
    : txInPeriod.length;
  const totalTestItem = useNuha
    ? nuhaInPeriod.length
    : txInPeriod.reduce((s, t) => s + (t.jumlahParameterTest || splitTestsSafe(t.daftarPemeriksaan).length || 1), 0);
  const totalCito = useNuha
    ? nuhaInPeriod.filter((r) => r.jenisRequest === 'CITO').length
    : txInPeriod.filter((t) => t.jenisRequest === 'CITO').length;
  let totalRujukan = useNuha
    ? nuhaInPeriod.filter((r) => r.isRujukanLuar).length
    : txInPeriod.filter((t) => t.statusRujukanLuar).length;
  if (rujukanKeluarInPeriod.length > 0) {
    totalRujukan = rujukanKeluarInPeriod.length;
  }
  const totalOmzetRp = useNuha
    ? nuhaInPeriod.reduce((s, r) => s + (r.hargaRp || 0), 0)
    : txInPeriod.reduce((s, t) => s + (t.estimasiTarifRikjang || 0), 0);

  // TAT (SPM/IMU 3) — per item pemeriksaan + 8 kategori resmi
  const tatValidatedTx = txInPeriod.filter((t) => t.tatMenit !== null && t.statusSampel !== 'Reject / Ulang');
  let tatDenItems = 0;
  let tatNumItems = 0;
  let avgTatMenit: number | null = null;

  const tatCatMap: Record<LabTat8Category, { jumlahPemeriksaan: number; jumlahTepatWaktu: number }> = {
    Hematologi: { jumlahPemeriksaan: 0, jumlahTepatWaktu: 0 },
    Napza: { jumlahPemeriksaan: 0, jumlahTepatWaktu: 0 },
    'Kimia Klinik': { jumlahPemeriksaan: 0, jumlahTepatWaktu: 0 },
    Serologi: { jumlahPemeriksaan: 0, jumlahTepatWaktu: 0 },
    Urinalisis: { jumlahPemeriksaan: 0, jumlahTepatWaktu: 0 },
    Mikrobiologi: { jumlahPemeriksaan: 0, jumlahTepatWaktu: 0 },
    Feses: { jumlahPemeriksaan: 0, jumlahTepatWaktu: 0 },
    Hemostasis: { jumlahPemeriksaan: 0, jumlahTepatWaktu: 0 },
  };

  if (useNuha) {
    const validNuha = nuhaInPeriod.filter((r) => r.tatMenit > 0);
    tatDenItems = validNuha.length;
    tatNumItems = validNuha.filter((r) => r.statusTat === 'Patuh').length;
    avgTatMenit =
      validNuha.length > 0
        ? round2(validNuha.reduce((s, r) => s + r.tatMenit, 0) / validNuha.length)
        : null;
    for (const r of validNuha) {
      const b = mapTatBucket8(r.namaTestBersih, r.kategori);
      tatCatMap[b].jumlahPemeriksaan += 1;
      if (r.statusTat === 'Patuh') tatCatMap[b].jumlahTepatWaktu += 1;
    }
  } else {
    avgTatMenit =
      tatValidatedTx.length > 0
        ? round2(tatValidatedTx.reduce((s, t) => s + (t.tatMenit || 0), 0) / tatValidatedTx.length)
        : null;
    for (const t of tatValidatedTx) {
      const ok = t.statusTat === 'Patuh';
      const items = splitTestsSafe(t.daftarPemeriksaan);
      const list = items.length > 0 ? items : [t.kategoriUtama || 'Hematologi'];
      tatDenItems += list.length;
      if (ok) tatNumItems += list.length;
      for (const name of list) {
        const b = mapTatBucket8(name, t.kategoriUtama);
        tatCatMap[b].jumlahPemeriksaan += 1;
        if (ok) tatCatMap[b].jumlahTepatWaktu += 1;
      }
    }
  }

  const tat8Rows: LabTat8Row[] = LAB_TAT_8_CATEGORIES.map((k) => {
    const o = tatCatMap[k];
    return {
      kategori: k,
      jumlahPemeriksaan: o.jumlahPemeriksaan,
      jumlahTepatWaktu: o.jumlahTepatWaktu,
      capaian: safeRateTdd(o.jumlahTepatWaktu, o.jumlahPemeriksaan),
    };
  });
  const tat8TotDen = tat8Rows.reduce((s, r) => s + r.jumlahPemeriksaan, 0);
  const tat8TotNum = tat8Rows.reduce((s, r) => s + r.jumlahTepatWaktu, 0);
  const tat8Cap = safeRateTdd(tat8TotNum, tat8TotDen);
  const tatBreakdown8: LabTatBreakdown8 = {
    rows: tat8Rows,
    totalPemeriksaan: tat8TotDen,
    totalTepatWaktu: tat8TotNum,
    capaian: tat8Cap,
    target: targets.tatPersen,
    status: tat8Cap === null ? 'TDD' : tat8Cap >= targets.tatPersen ? 'TERCAPAI' : 'EVALUASI',
  };

  // INM 1: Nilai kritis <= 30 menit TBAK
  const inm1Den = kritisInPeriod.length;
  const inm1Num = kritisInPeriod.filter(
    (k) => k.durasiLaporMenit <= targets.nilaiKritisMenit && k.metodeTbakLengkap
  ).length;

  // IMU 2: Zero Insiden Tertusuk Jarum (NSI)
  const nsiEvents = pmiInPeriod.reduce((s, p) => s + (Number(p.insidenTertusukJarumNsi) || 0), 0);
  const imu2Den = pmiInPeriod.length;
  const imu2Num = Math.max(0, pmiInPeriod.filter((p) => (Number(p.insidenTertusukJarumNsi) || 0) === 0).length);

  // SPM/IMU 4: Zero Kesalahan Penyerahan Hasil Lab
  const serahEligible = txInPeriod.filter((t) => t.statusPenyerahanHasil !== 'Belum Diserahkan');
  const imu4Den = serahEligible.length;
  const imu4Num = serahEligible.filter((t) => t.statusPenyerahanHasil === 'Benar').length;

  // IMU 5: Angka Penolakan / Pengulangan Sampel (<= 2%)
  const rejectCount = txInPeriod.filter((t) => t.statusSampel === 'Reject / Ulang').length;
  const imu5Den = txInPeriod.length;
  const imu5Num = rejectCount;

  // IMU 6: Kepatuhan PMI/QC Harian Alat & Suhu Kulkas Reagen 2-8°C
  const imu6Den = pmiInPeriod.length;
  const imu6Num = pmiInPeriod.filter(
    (p) =>
      p.statusPmiHarian === 'Patuh' &&
      p.suhuKulkasReagenC >= targets.suhuKulkasMin &&
      p.suhuKulkasReagenC <= targets.suhuKulkasMax
  ).length;

  const indicators: LabIndicatorCard[] = [
    makeIndicator(
      'INM 1',
      'Pelaporan Hasil Kritis ≤30 mnt TBAK',
      `≥ ${targets.nilaiKritisPersen}%`,
      targets.nilaiKritisPersen,
      'GTE',
      inm1Num,
      inm1Den,
      `${inm1Num}/${inm1Den} laporan kritis patuh TBAK ≤${targets.nilaiKritisMenit} mnt`
    ),
    makeIndicator(
      'IMU 2',
      'Zero Insiden Tertusuk Jarum (NSI)',
      `≥ ${targets.zeroNsiPersen}%`,
      targets.zeroNsiPersen,
      'GTE',
      imu2Num,
      imu2Den,
      `${nsiEvents} kejadian NSI dari ${imu2Den} log K3 shift`
    ),
    makeIndicator(
      'SPM/IMU 3',
      'Ketepatan Waktu Tunggu (TAT)',
      `≥ ${targets.tatPersen}%`,
      targets.tatPersen,
      'GTE',
      tatNumItems,
      tatDenItems,
      `${tatNumItems}/${tatDenItems} item pemeriksaan selesai sesuai standar TAT`
    ),
    makeIndicator(
      'SPM/IMU 4',
      'Zero Salah Penyerahan Hasil',
      `≥ ${targets.zeroSalahSerahPersen}%`,
      targets.zeroSalahSerahPersen,
      'GTE',
      imu4Num,
      imu4Den,
      `${imu4Num}/${imu4Den} hasil diserahkan tepat pasien`
    ),
    makeIndicator(
      'IMU 5',
      'Angka Penolakan / Ulang Sampel',
      `≤ ${targets.rejectSampelMax}%`,
      targets.rejectSampelMax,
      'LTE',
      imu5Num,
      imu5Den,
      `${imu5Num}/${imu5Den} sampel ditolak / perlu ulang`
    ),
    makeIndicator(
      'IMU 6',
      'PMI/QC Alat & Suhu 2–8°C',
      `≥ ${targets.pmiQcPersen}%`,
      targets.pmiQcPersen,
      'GTE',
      imu6Num,
      imu6Den,
      `${imu6Num}/${imu6Den} log alat in-control & suhu sesuai`
    ),
  ];

  // 12-Month Matrix & Shift Bulanan
  const shiftBulananMonths: LabShiftBulananRow[] = [];
  const monthlySeries: LabMonthlyPoint[] = MONTH_SHORT.map((label, idx) => {
    const m = idx + 1;
    const mTx = state.transactions.filter((t) => t.tahun === filterYear && t.periodeBulan === m);
    const mKr = state.kritisLogs.filter((k) => k.tahun === filterYear && k.periodeBulan === m);
    const mPmi = state.pmiQcLogs.filter((p) => p.tahun === filterYear && p.periodeBulan === m);
    const mNuha = (nuha?.rikjangRows || []).filter((r) => r.tahun === filterYear && r.periodeBulan === m);

    const sRow: LabShiftBulananRow = {
      bulan: m,
      label,
      sif1Pasien: 0,
      sif2Pasien: 0,
      sif3Pasien: 0,
      totalPasien: 0,
      sif1Item: 0,
      sif2Item: 0,
      sif3Item: 0,
      totalItem: 0,
    };

    if (useNuha) {
      for (const r of mNuha) {
        const b = detectShiftBucket(r.rawCols?.Shift || r.rawCols?.Sif || r.rawCols?.['Jam Order'] || '');
        if (b === 1) { sRow.sif1Pasien += 1; sRow.sif1Item += 1; }
        else if (b === 2) { sRow.sif2Pasien += 1; sRow.sif2Item += 1; }
        else { sRow.sif3Pasien += 1; sRow.sif3Item += 1; }
        sRow.totalPasien += 1;
        sRow.totalItem += 1;
      }
    } else {
      for (const t of mTx) {
        const cnt = t.jumlahParameterTest || splitTestsSafe(t.daftarPemeriksaan).length || 1;
        const b = detectShiftBucket(t.sif);
        if (b === 1) { sRow.sif1Pasien += 1; sRow.sif1Item += cnt; }
        else if (b === 2) { sRow.sif2Pasien += 1; sRow.sif2Item += cnt; }
        else { sRow.sif3Pasien += 1; sRow.sif3Item += cnt; }
        sRow.totalPasien += 1;
        sRow.totalItem += cnt;
      }
    }
    shiftBulananMonths.push(sRow);

    let mTatDen = 0;
    let mTatNum = 0;
    if (useNuha) {
      const mValid = mNuha.filter((r) => r.tatMenit > 0);
      mTatDen = mValid.length;
      mTatNum = mValid.filter((r) => r.statusTat === 'Patuh').length;
    } else {
      for (const t of mTx) {
        if (t.tatMenit !== null && t.statusSampel !== 'Reject / Ulang') {
          const cnt = countTxTatItems(t);
          mTatDen += cnt;
          if (t.statusTat === 'Patuh') mTatNum += cnt;
        }
      }
    }

    const mSerah = mTx.filter((t) => t.statusPenyerahanHasil !== 'Belum Diserahkan');
    return {
      bulan: m,
      label,
      totalKunjungan: useNuha ? new Set(mNuha.map((r) => r.noLab || r.noRm + r.tanggal)).size : mTx.length,
      totalTest: useNuha
        ? mNuha.length
        : mTx.reduce((s, t) => s + (t.jumlahParameterTest || splitTestsSafe(t.daftarPemeriksaan).length || 1), 0),
      inm1Pct: safeRateTdd(
        mKr.filter((k) => k.durasiLaporMenit <= targets.nilaiKritisMenit && k.metodeTbakLengkap).length,
        mKr.length
      ),
      imu2Pct: safeRateTdd(
        mPmi.filter((p) => (Number(p.insidenTertusukJarumNsi) || 0) === 0).length,
        mPmi.length
      ),
      tatPct: safeRateTdd(mTatNum, mTatDen),
      zeroSalahPct: safeRateTdd(
        mSerah.filter((t) => t.statusPenyerahanHasil === 'Benar').length,
        mSerah.length
      ),
      rejectPct: safeRateTdd(
        mTx.filter((t) => t.statusSampel === 'Reject / Ulang').length,
        mTx.length
      ),
      pmiPct: safeRateTdd(
        mPmi.filter(
          (p) =>
            p.statusPmiHarian === 'Patuh' &&
            p.suhuKulkasReagenC >= targets.suhuKulkasMin &&
            p.suhuKulkasReagenC <= targets.suhuKulkasMax
        ).length,
        mPmi.length
      ),
      omzetRp: useNuha
        ? mNuha.reduce((s, r) => s + (r.hargaRp || 0), 0)
        : mTx.reduce((s, t) => s + (t.estimasiTarifRikjang || 0), 0),
    };
  });

  // Matriks Resmi 12 Bulan (Σ Laporan Indikator Mutu Format PMKP & SIM-IBS)
  const mutu12Bulan: LabMutu12BulanRow[] = indicators.map((ind, idx) => {
    let totNum = 0;
    let totDen = 0;
    const months = MONTH_SHORT.map((label, mIdx) => {
      const m = mIdx + 1;
      const mTx = state.transactions.filter((t) => t.tahun === filterYear && t.periodeBulan === m);
      const mKr = state.kritisLogs.filter((k) => k.tahun === filterYear && k.periodeBulan === m);
      const mPmi = state.pmiQcLogs.filter((p) => p.tahun === filterYear && p.periodeBulan === m);
      const mNuha = (nuha?.rikjangRows || []).filter((r) => r.tahun === filterYear && r.periodeBulan === m);

      let num = 0;
      let den = 0;
      if (idx === 0) {
        den = mKr.length;
        num = mKr.filter((k) => k.durasiLaporMenit <= targets.nilaiKritisMenit && k.metodeTbakLengkap).length;
      } else if (idx === 1) {
        den = mPmi.length;
        num = mPmi.filter((p) => (Number(p.insidenTertusukJarumNsi) || 0) === 0).length;
      } else if (idx === 2) {
        if (useNuha) {
          const mv = mNuha.filter((r) => r.tatMenit > 0);
          den = mv.length;
          num = mv.filter((r) => r.statusTat === 'Patuh').length;
        } else {
          for (const t of mTx) {
            if (t.tatMenit !== null && t.statusSampel !== 'Reject / Ulang') {
              const cnt = countTxTatItems(t);
              den += cnt;
              if (t.statusTat === 'Patuh') num += cnt;
            }
          }
        }
      } else if (idx === 3) {
        const ms = mTx.filter((t) => t.statusPenyerahanHasil !== 'Belum Diserahkan');
        den = ms.length;
        num = ms.filter((t) => t.statusPenyerahanHasil === 'Benar').length;
      } else if (idx === 4) {
        den = mTx.length;
        num = mTx.filter((t) => t.statusSampel === 'Reject / Ulang').length;
      } else {
        den = mPmi.length;
        num = mPmi.filter(
          (p) =>
            p.statusPmiHarian === 'Patuh' &&
            p.suhuKulkasReagenC >= targets.suhuKulkasMin &&
            p.suhuKulkasReagenC <= targets.suhuKulkasMax
        ).length;
      }
      totNum += num;
      totDen += den;
      const pct = safeRateTdd(num, den);
      const op: '>=' | '<=' = ind.direction === 'LTE' ? '<=' : '>=';
      const status: 'TDD' | 'TERCAPAI' | 'EVALUASI' =
        pct === null ? 'TDD' : op === '<=' ? (pct <= ind.targetValue ? 'TERCAPAI' : 'EVALUASI') : pct >= ind.targetValue ? 'TERCAPAI' : 'EVALUASI';
      return { bulan: m, label, num, den, pct, status };
    });
    const op: '>=' | '<=' = ind.direction === 'LTE' ? '<=' : '>=';
    const annPct = safeRateTdd(totNum, totDen);
    const annStatus: 'TDD' | 'TERCAPAI' | 'EVALUASI' =
      annPct === null ? 'TDD' : op === '<=' ? (annPct <= ind.targetValue ? 'TERCAPAI' : 'EVALUASI') : annPct >= ind.targetValue ? 'TERCAPAI' : 'EVALUASI';
    return {
      kode: ind.code,
      nama: ind.label,
      target: ind.targetValue,
      operator: op,
      months,
      tahunan: { num: totNum, den: totDen, pct: annPct, status: annStatus },
    };
  });

  // Distributions, Daily Visits, Shift Totals & Full Test Breakdown
  const catMap = new Map<string, { count: number; omzetRp: number }>();
  const insMap = new Map<string, number>();
  const asrMap = new Map<string, number>();
  const sifMap = new Map<string, number>();
  const dailyMap = new Map<string, LabDailyVisitRow>();
  const shiftPeriodTotals = {
    sif1Pasien: 0,
    sif2Pasien: 0,
    sif3Pasien: 0,
    sif1Item: 0,
    sif2Item: 0,
    sif3Item: 0,
  };
  const testMap = new Map<string, LabTestInstalasiRow>();
  const testLookup = new Map<string, LabTestMaster>();
  for (const m of state.masterTests) testLookup.set(m.namaPemeriksaan.toLowerCase(), m);

  const ensureDaily = (tgl: string): LabDailyVisitRow | null => {
    const key = String(tgl || '').slice(0, 10);
    if (key.length < 10) return null;
    let row = dailyMap.get(key);
    if (!row) {
      row = {
        tanggal: key,
        pasien: 0,
        itemTest: 0,
        sif1: 0,
        sif2: 0,
        sif3: 0,
        itemSif1: 0,
        itemSif2: 0,
        itemSif3: 0,
        cito: 0,
        reguler: 0,
        tatSesuai: 0,
        tatTotal: 0,
        kritis: 0,
        nilaiRp: 0,
      };
      dailyMap.set(key, row);
    }
    return row;
  };

  const addTestBreakdown = (name: string, instalasi: string, kategori: string, isRujukan: boolean) => {
    const existing = testMap.get(name) || {
      nama: name,
      kategori,
      isRujukan,
      rawatJalan: 0,
      rawatDarurat: 0,
      rawatInap: 0,
      jumlah: 0,
    };
    const b = classifyInst3(instalasi);
    existing[b] += 1;
    existing.jumlah += 1;
    testMap.set(name, existing);
  };

  if (useNuha) {
    for (const r of nuhaInPeriod) {
      const c = catMap.get(r.kategori || 'Lainnya') || { count: 0, omzetRp: 0 };
      c.count += 1;
      c.omzetRp += r.hargaRp || 0;
      catMap.set(r.kategori || 'Lainnya', c);
      insMap.set(r.instalasi || 'Lainnya', (insMap.get(r.instalasi || 'Lainnya') || 0) + 1);
      asrMap.set(r.penjamin || 'Lainnya', (asrMap.get(r.penjamin || 'Lainnya') || 0) + 1);

      const sb = detectShiftBucket(r.rawCols?.Shift || r.rawCols?.Sif || r.rawCols?.['Jam Order'] || '');
      if (sb === 1) { shiftPeriodTotals.sif1Pasien += 1; shiftPeriodTotals.sif1Item += 1; }
      else if (sb === 2) { shiftPeriodTotals.sif2Pasien += 1; shiftPeriodTotals.sif2Item += 1; }
      else { shiftPeriodTotals.sif3Pasien += 1; shiftPeriodTotals.sif3Item += 1; }

      const dRec = ensureDaily(r.tanggal);
      if (dRec) {
        dRec.pasien += 1;
        dRec.itemTest += 1;
        if (sb === 1) { dRec.sif1 += 1; dRec.itemSif1 += 1; }
        else if (sb === 2) { dRec.sif2 += 1; dRec.itemSif2 += 1; }
        else { dRec.sif3 += 1; dRec.itemSif3 += 1; }
        if (r.jenisRequest === 'CITO') dRec.cito += 1; else dRec.reguler += 1;
        if (r.tatMenit > 0) {
          dRec.tatTotal += 1;
          if (r.statusTat === 'Patuh') dRec.tatSesuai += 1;
        }
        dRec.nilaiRp += r.hargaRp || 0;
      }
      addTestBreakdown(r.namaTestBersih, r.instalasi, r.kategori, r.isRujukanLuar);
    }
  } else {
    for (const t of txInPeriod) {
      const cnt = t.jumlahParameterTest || splitTestsSafe(t.daftarPemeriksaan).length || 1;
      const c = catMap.get(t.kategoriUtama || 'Lainnya') || { count: 0, omzetRp: 0 };
      c.count += cnt;
      c.omzetRp += t.estimasiTarifRikjang || 0;
      catMap.set(t.kategoriUtama || 'Lainnya', c);
      insMap.set(t.instalasiAsal || 'Lainnya', (insMap.get(t.instalasiAsal || 'Lainnya') || 0) + 1);
      asrMap.set(t.asuransiJaminan || 'Lainnya', (asrMap.get(t.asuransiJaminan || 'Lainnya') || 0) + 1);
      sifMap.set(t.sif, (sifMap.get(t.sif) || 0) + 1);

      const sb = detectShiftBucket(t.sif);
      if (sb === 1) { shiftPeriodTotals.sif1Pasien += 1; shiftPeriodTotals.sif1Item += cnt; }
      else if (sb === 2) { shiftPeriodTotals.sif2Pasien += 1; shiftPeriodTotals.sif2Item += cnt; }
      else { shiftPeriodTotals.sif3Pasien += 1; shiftPeriodTotals.sif3Item += cnt; }

      const dRec = ensureDaily(t.tanggalDaftar);
      if (dRec) {
        dRec.pasien += 1;
        dRec.itemTest += cnt;
        if (sb === 1) { dRec.sif1 += 1; dRec.itemSif1 += cnt; }
        else if (sb === 2) { dRec.sif2 += 1; dRec.itemSif2 += cnt; }
        else { dRec.sif3 += 1; dRec.itemSif3 += cnt; }
        if (t.jenisRequest === 'CITO') dRec.cito += 1; else dRec.reguler += 1;
        if (t.tatMenit !== null && t.statusSampel !== 'Reject / Ulang') {
          const rowItems = countTxTatItems(t);
          dRec.tatTotal += rowItems;
          if (t.statusTat === 'Patuh') dRec.tatSesuai += rowItems;
        }
        if (t.adaNilaiKritis) dRec.kritis += 1;
        dRec.nilaiRp += t.estimasiTarifRikjang || 0;
      }

      for (const name of splitTestsSafe(t.daftarPemeriksaan)) {
        const master = testLookup.get(name.toLowerCase());
        addTestBreakdown(
          name,
          t.instalasiAsal,
          master?.kategoriUtilitas || t.kategoriUtama,
          master?.isRujukanLuar ?? deteksiRujukanLuar(name).isRujukan
        );
      }
    }
  }

  const dailyRows = Array.from(dailyMap.values()).sort((a, b) => a.tanggal.localeCompare(b.tanggal));
  let dSumPasien = 0;
  let dSumItem = 0;
  let dPeakPasien = 0;
  let dPeakDate = '';
  let dPeakItem = 0;
  for (const d of dailyRows) {
    dSumPasien += d.pasien;
    dSumItem += d.itemTest;
    if (d.pasien > dPeakPasien) {
      dPeakPasien = d.pasien;
      dPeakDate = d.tanggal;
      dPeakItem = d.itemTest;
    }
  }
  const dailyVisits: LabDailyVisitsSummary = {
    rows: dailyRows,
    totalHariAktif: dailyRows.length,
    totalPasien: dSumPasien,
    totalItem: dSumItem,
    avgPasien: dailyRows.length ? round2(dSumPasien / dailyRows.length) : 0,
    avgItem: dailyRows.length ? round2(dSumItem / dailyRows.length) : 0,
    peakDate: dPeakDate,
    peakPasien: dPeakPasien,
    peakItem: dPeakItem,
  };

  const shiftTahunanTotals = shiftBulananMonths.reduce(
    (acc, cur) => {
      acc.sif1Pasien += cur.sif1Pasien;
      acc.sif2Pasien += cur.sif2Pasien;
      acc.sif3Pasien += cur.sif3Pasien;
      acc.totalPasien += cur.totalPasien;
      acc.sif1Item += cur.sif1Item;
      acc.sif2Item += cur.sif2Item;
      acc.sif3Item += cur.sif3Item;
      acc.totalItem += cur.totalItem;
      return acc;
    },
    { sif1Pasien: 0, sif2Pasien: 0, sif3Pasien: 0, totalPasien: 0, sif1Item: 0, sif2Item: 0, sif3Item: 0, totalItem: 0 }
  );

  const allTests = Array.from(testMap.values()).sort((a, b) => b.jumlah - a.jumlah || a.nama.localeCompare(b.nama));

  // 6 SKP Summary — SKP 2 auto-sync from TBAK; SKP 1,3,5,6 prioritize Audit SKP Per Petugas with fallback to PMI
  const resolveSkp = (kode: 'SKP 1' | 'SKP 3' | 'SKP 5' | 'SKP 6', label: string, legacyNum: number, legacyDen: number) => {
    const obs = auditSkpInPeriod.filter((a) => a.jenisSkp === kode);
    if (obs.length > 0) {
      const den = obs.length;
      const num = obs.filter((a) => a.statusKepatuhan === 'Patuh').length;
      return { kode, label, sumber: `Audit Petugas (${den} obs)`, num, den, pct: safeRateTdd(num, den) };
    }
    return {
      kode,
      label,
      sumber: legacyDen > 0 ? 'Log Harian PMI' : 'Belum ada observasi',
      num: legacyNum,
      den: legacyDen,
      pct: safeRateTdd(legacyNum, legacyDen),
    };
  };

  const skp1Num = pmiInPeriod.reduce((s, p) => s + (p.skp1Num || 0), 0);
  const skp1Den = pmiInPeriod.reduce((s, p) => s + (p.skp1Den || 0), 0);
  const skp3Num = pmiInPeriod.reduce((s, p) => s + (p.skp3Num || 0), 0);
  const skp3Den = pmiInPeriod.reduce((s, p) => s + (p.skp3Den || 0), 0);
  const skp5Num = pmiInPeriod.reduce((s, p) => s + (p.skp5Num || 0), 0);
  const skp5Den = pmiInPeriod.reduce((s, p) => s + (p.skp5Den || 0), 0);
  const skp6Num = pmiInPeriod.reduce((s, p) => s + (p.skp6Num || 0), 0);
  const skp6Den = pmiInPeriod.reduce((s, p) => s + (p.skp6Den || 0), 0);

  return {
    sumberData,
    periodeLabel,
    kpis: {
      totalKunjungan,
      totalTestItem,
      totalCito,
      totalRujukan,
      totalOmzetRp,
      avgTatMenit,
      totalNilaiKritis: kritisInPeriod.length,
      totalReject: rejectCount,
    },
    indicators,
    monthlySeries,
    mutu12Bulan,
    tatBreakdown8,
    dailyVisits,
    shiftBulanan: {
      months: shiftBulananMonths,
      periodeTotals: shiftPeriodTotals,
      tahunanTotals: shiftTahunanTotals,
    },
    byCategory: Array.from(catMap.entries())
      .map(([name, v]) => ({ name, count: v.count, omzetRp: v.omzetRp }))
      .sort((a, b) => b.count - a.count),
    byInstalasi: Array.from(insMap.entries())
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count),
    byAsuransi: Array.from(asrMap.entries())
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count),
    byShift: Array.from(sifMap.entries()).map(([name, count]) => ({ name, count })),
    allTests,
    top15Tests: allTests.slice(0, 15).map((t) => ({
      name: t.nama,
      count: t.jumlah,
      kategori: t.kategori,
      isRujukan: t.isRujukan,
    })),
    skpSummary: [
      resolveSkp('SKP 1', 'Identifikasi Pasien & Sampel', skp1Num, skp1Den),
      { kode: 'SKP 2', label: 'Komunikasi Efektif (TBaK Kritis)', sumber: 'Otomatis Log Nilai Kritis', num: inm1Num, den: inm1Den, pct: safeRateTdd(inm1Num, inm1Den) },
      resolveSkp('SKP 3', 'Keamanan Reagen / B3', skp3Num, skp3Den),
      { kode: 'SKP 4', label: 'Tepat Prosedur / Pra-Analitik', sumber: 'Otomatis Penyerahan Hasil', num: imu4Num, den: imu4Den, pct: safeRateTdd(imu4Num, imu4Den) },
      resolveSkp('SKP 5', 'Kebersihan Tangan & APD / K3', skp5Num, skp5Den),
      resolveSkp('SKP 6', 'Mitigasi Risiko Jatuh Sampling', skp6Num, skp6Den),
    ],
  };
}

// ============================== 5 REKAP BUILDERS ===========================

export function computeLabRekapKategori(txs: LabTransaction[], masterTests: LabTestMaster[]) {
  const lookup = new Map<string, LabTestMaster>();
  for (const m of masterTests) lookup.set(m.namaPemeriksaan.toLowerCase(), m);
  const buckets = new Map<
    string,
    { kategori: string; totalTest: number; rajal: number; igd: number; ranap: number; rujukan: number; omzetRp: number }
  >();
  for (const cat of LAB_CATEGORIES) {
    buckets.set(cat, { kategori: cat, totalTest: 0, rajal: 0, igd: 0, ranap: 0, rujukan: 0, omzetRp: 0 });
  }
  for (const tx of txs) {
    const ins = tx.instalasiAsal.toUpperCase();
    const isIgd = ins.includes('IGD') || ins.includes('PONEK');
    const isRanap = ins.includes('INAP') || ins.includes('ICU') || ins.includes('PICU') || ins.includes('NICU');
    for (const name of tx.daftarPemeriksaan) {
      const m = lookup.get(name.toLowerCase());
      const kat = m?.kategoriUtilitas || tx.kategoriUtama || 'Hematologi';
      const b = buckets.get(kat) || {
        kategori: kat,
        totalTest: 0,
        rajal: 0,
        igd: 0,
        ranap: 0,
        rujukan: 0,
        omzetRp: 0,
      };
      b.totalTest += 1;
      if (isIgd) b.igd += 1;
      else if (isRanap) b.ranap += 1;
      else b.rajal += 1;
      if (m?.isRujukanLuar || deteksiRujukanLuar(name).isRujukan) b.rujukan += 1;
      b.omzetRp += m?.tarifRikjangRp || 0;
      buckets.set(kat, b);
    }
  }
  return Array.from(buckets.values());
}

export function computeLabFormatNuha83(txs: LabTransaction[], masterTests: LabTestMaster[]) {
  const map = new Map<
    string,
    {
      kodeTest: string;
      namaPemeriksaan: string;
      kategori: string;
      isRujukan: boolean;
      rajal: number;
      igd: number;
      ranap: number;
      total: number;
      omzetRp: number;
    }
  >();
  for (const m of masterTests) {
    map.set(m.namaPemeriksaan.toLowerCase(), {
      kodeTest: m.kodeTest,
      namaPemeriksaan: m.namaPemeriksaan,
      kategori: m.kategoriUtilitas,
      isRujukan: m.isRujukanLuar,
      rajal: 0,
      igd: 0,
      ranap: 0,
      total: 0,
      omzetRp: 0,
    });
  }
  for (const tx of txs) {
    const ins = tx.instalasiAsal.toUpperCase();
    const isIgd = ins.includes('IGD') || ins.includes('PONEK');
    const isRanap = ins.includes('INAP') || ins.includes('ICU') || ins.includes('PICU') || ins.includes('NICU');
    for (const name of tx.daftarPemeriksaan) {
      const key = name.toLowerCase();
      const m = masterTests.find((t) => t.namaPemeriksaan.toLowerCase() === key);
      const row = map.get(key) || {
        kodeTest: m?.kodeTest || '-',
        namaPemeriksaan: name,
        kategori: m?.kategoriUtilitas || tx.kategoriUtama,
        isRujukan: m?.isRujukanLuar ?? deteksiRujukanLuar(name).isRujukan,
        rajal: 0,
        igd: 0,
        ranap: 0,
        total: 0,
        omzetRp: 0,
      };
      if (isIgd) row.igd += 1;
      else if (isRanap) row.ranap += 1;
      else row.rajal += 1;
      row.total += 1;
      row.omzetRp += m?.tarifRikjangRp || 0;
      map.set(key, row);
    }
  }
  return Array.from(map.values()).sort((a, b) => b.total - a.total || a.kodeTest.localeCompare(b.kodeTest));
}

export function computeLabRekapAnalisDokter(txs: LabTransaction[]) {
  const analisMap = new Map<string, { nama: string; totalPasien: number; totalTest: number; cito: number; patuhTat: number; denTat: number }>();
  const dokterMap = new Map<string, { nama: string; totalPasien: number; totalTest: number; omzetRp: number }>();
  for (const tx of txs) {
    const aName = tx.analisValidasi || tx.analisProses || tx.analisInput || 'Belum Ditugaskan';
    const a = analisMap.get(aName) || { nama: aName, totalPasien: 0, totalTest: 0, cito: 0, patuhTat: 0, denTat: 0 };
    a.totalPasien += 1;
    a.totalTest += tx.jumlahParameterTest || tx.daftarPemeriksaan.length || 1;
    if (tx.jenisRequest === 'CITO') a.cito += 1;
    if (tx.tatMenit !== null && tx.statusSampel !== 'Reject / Ulang') {
      a.denTat += 1;
      if (tx.statusTat === 'Patuh') a.patuhTat += 1;
    }
    analisMap.set(aName, a);

    const dName = tx.dokterPengirim || tx.dpjpLab || '-';
    const d = dokterMap.get(dName) || { nama: dName, totalPasien: 0, totalTest: 0, omzetRp: 0 };
    d.totalPasien += 1;
    d.totalTest += tx.jumlahParameterTest || tx.daftarPemeriksaan.length || 1;
    d.omzetRp += tx.estimasiTarifRikjang || 0;
    dokterMap.set(dName, d);
  }
  return {
    analis: Array.from(analisMap.values()).sort((a, b) => b.totalTest - a.totalTest),
    dokter: Array.from(dokterMap.values()).sort((a, b) => b.totalPasien - a.totalPasien),
  };
}

export function computeLabRekapRujukanBdrs(txs: LabTransaction[]) {
  const rujukanMap = new Map<string, { tujuan: string; totalKasus: number; totalItem: number; omzetRp: number }>();
  const bdrsItems: Array<{ tanggal: string; noRm: string; instalasi: string; item: string; status: string; estimasiRp: number }> = [];
  for (const tx of txs) {
    if (tx.statusRujukanLuar) {
      const key = tx.labRujukanTujuan || 'Lab Rujukan Luar';
      const b = rujukanMap.get(key) || { tujuan: key, totalKasus: 0, totalItem: 0, omzetRp: 0 };
      b.totalKasus += 1;
      b.totalItem += tx.daftarPemeriksaan.filter((n) => deteksiRujukanLuar(n).isRujukan).length || 1;
      b.omzetRp += tx.estimasiTarifRikjang || 0;
      rujukanMap.set(key, b);
    }
    if (
      tx.kategoriUtama.includes('Bank Darah') ||
      tx.daftarPemeriksaan.some((n) => /prc|ffp|tc|whole blood|coombs/i.test(n))
    ) {
      bdrsItems.push({
        tanggal: tx.tanggalDaftar,
        noRm: tx.noRm,
        instalasi: tx.instalasiAsal,
        item: tx.daftarPemeriksaan.join(', '),
        status: tx.statusSampel,
        estimasiRp: tx.estimasiTarifRikjang,
      });
    }
  }
  return {
    rujukan: Array.from(rujukanMap.values()).sort((a, b) => b.totalKasus - a.totalKasus),
    bdrs: bdrsItems,
  };
}

// ============================== RECONCILIATION =============================

export function computeNuhaReconciliation(
  state: LabStateBundle,
  nuha: LabNuhaArchiveBundle,
  tahun: number,
  bulan: number
) {
  const utilTx = state.transactions.filter((t) => t.tahun === tahun && t.periodeBulan === bulan);
  const f1Rows = nuha.masterRows.filter((r) => r.tahun === tahun && r.periodeBulan === bulan);
  const f3Rows = nuha.rikjangRows.filter((r) => r.tahun === tahun && r.periodeBulan === bulan);

  const utilVisits = utilTx.length;
  const f1Visits = new Set(f1Rows.map((r) => r.noLab || `${r.noRm}-${r.tanggal}`)).size;
  const f3Visits = new Set(f3Rows.map((r) => r.noLab || `${r.noRm}-${r.tanggal}`)).size;

  const utilTests = utilTx.reduce((s, t) => s + (t.jumlahParameterTest || t.daftarPemeriksaan.length), 0);
  const f3Tests = f3Rows.length;

  const utilOmzet = utilTx.reduce((s, t) => s + (t.estimasiTarifRikjang || 0), 0);
  const f3Omzet = f3Rows.reduce((s, r) => s + (r.hargaRp || 0), 0);

  return {
    periode: `${MONTH_SHORT[bulan - 1]} ${tahun}`,
    utilVisits,
    f1Visits,
    f3Visits,
    selisihVisitUtilVsF3: utilVisits - f3Visits,
    utilTests,
    f3Tests,
    selisihTestUtilVsF3: utilTests - f3Tests,
    utilOmzet,
    f3Omzet,
    selisihOmzet: utilOmzet - f3Omzet,
  };
}

// ========================= ZERO-PII PUBLIC TV PAYLOAD ======================

export interface LabPublicTvQueueItem {
  kodeTiket: string;
  kategori: string;
  jenisRequest: 'Reguler' | 'CITO';
  instalasi: string;
  statusSampel: LabSampleStatus;
  jamMasuk: string;
  targetTatMenit: number;
  tatMenit: number | null;
}

export interface LabPublicTvPayload {
  tanggalWib: string;
  updatedAt: string;
  counters: {
    totalHariIni: number;
    diterima: number;
    diproses: number;
    validasi: number;
    selesai: number;
    citoAktif: number;
    patuhTatPersen: number | null;
  };
  queue: LabPublicTvQueueItem[];
}

export function computeLabPublicTvPayload(state: LabStateBundle, todayWib?: string): LabPublicTvPayload {
  const today = todayWib || getLabWibToday();
  const todayTxs = state.transactions.filter((t) => t.tanggalDaftar === today);
  const pool = todayTxs.length > 0 ? todayTxs : state.transactions.slice(0, 12);

  const selesaiItems = pool.filter((t) => t.statusSampel === 'Selesai' && t.tatMenit !== null);
  const patuhCount = selesaiItems.filter((t) => t.statusTat === 'Patuh').length;

  const queue: LabPublicTvQueueItem[] = pool
    .filter((t) => t.statusSampel !== 'Reject / Ulang')
    .sort((a, b) => {
      const rank = (s: LabSampleStatus) =>
        s === 'Diproses' ? 0 : s === 'Validasi' ? 1 : s === 'Diterima' ? 2 : 3;
      const rDiff = rank(a.statusSampel) - rank(b.statusSampel);
      if (rDiff !== 0) return rDiff;
      if (a.jenisRequest === 'CITO' && b.jenisRequest !== 'CITO') return -1;
      if (b.jenisRequest === 'CITO' && a.jenisRequest !== 'CITO') return 1;
      return b.jamDaftar.localeCompare(a.jamDaftar);
    })
    .slice(0, 14)
    .map((t, idx) => ({
      // Zero-PII: hanya kode tiket/urutan anonim, tanpa nama pasien, No. RM, maupun NIK
      kodeTiket: `LAB-${String(t.idTransaksi.slice(-4) || idx + 1).toUpperCase()}`,
      kategori: t.kategoriUtama,
      jenisRequest: t.jenisRequest,
      instalasi: t.instalasiAsal,
      statusSampel: t.statusSampel,
      jamMasuk: t.jamSamplingTerima || t.jamDaftar,
      targetTatMenit: t.targetTatMenit,
      tatMenit: t.tatMenit,
    }));

  return {
    tanggalWib: today,
    updatedAt: new Date().toISOString(),
    counters: {
      totalHariIni: pool.length,
      diterima: pool.filter((t) => t.statusSampel === 'Diterima').length,
      diproses: pool.filter((t) => t.statusSampel === 'Diproses').length,
      validasi: pool.filter((t) => t.statusSampel === 'Validasi').length,
      selesai: pool.filter((t) => t.statusSampel === 'Selesai').length,
      citoAktif: pool.filter((t) => t.jenisRequest === 'CITO' && t.statusSampel !== 'Selesai').length,
      patuhTatPersen: safeRateTdd(patuhCount, selesaiItems.length),
    },
    queue,
  };
}

// ============================== PMKP AUTO-SYNC =============================

export function computeLabPmkpSyncMetrics(state: LabStateBundle, year: number, month: number) {
  const targets = extractLabTargets(state.referensi);
  const mKr = state.kritisLogs.filter((k) => k.tahun === year && k.periodeBulan === month);
  const mTx = state.transactions.filter(
    (t) => t.tahun === year && t.periodeBulan === month && t.tatMenit !== null && t.statusSampel !== 'Reject / Ulang'
  );
  const mPmi = state.pmiQcLogs.filter((p) => p.tahun === year && p.periodeBulan === month);

  // Per-item pemeriksaan TAT calculation (consistent with SPM/IMU 3 reference)
  let tatDen = 0;
  let tatNum = 0;
  for (const t of mTx) {
    const items = splitTestsSafe(t.daftarPemeriksaan);
    const cnt = items.length > 0 ? items.length : Math.max(1, t.jumlahParameterTest || 1);
    tatDen += cnt;
    if (t.statusTat === 'Patuh') tatNum += cnt;
  }

  return {
    kritisNum: mKr.filter((k) => k.durasiLaporMenit <= targets.nilaiKritisMenit && k.metodeTbakLengkap).length,
    kritisDen: mKr.length,
    tatNum,
    tatDen,
    zeroNsiNum: mPmi.filter((p) => (Number(p.insidenTertusukJarumNsi) || 0) === 0).length,
    zeroNsiDen: mPmi.length,
  };
}

// ================= AUTO SENSUS SHIFT & 14-DAY COMPLIANCE ===================

export function computeAutoSensusLabPreview(
  transactions: LabTransaction[],
  tanggal: string,
  sif: LabShift
): LabAutoSensusPreview {
  const tgl = (tanggal || getLabWibToday()).slice(0, 10);
  const rows = transactions.filter((r) => r.tanggalDaftar === tgl && r.sif === sif);
  let totalCito = 0;
  let totalTestItem = 0;
  let jmlNilaiKritis = 0;
  let jmlSampelReject = 0;
  let jmlRujukanLuar = 0;
  for (const r of rows) {
    totalTestItem += Number(r.jumlahParameterTest) || (Array.isArray(r.daftarPemeriksaan) ? r.daftarPemeriksaan.length : 0);
    if (r.jenisRequest === 'CITO') totalCito += 1;
    if (r.adaNilaiKritis) jmlNilaiKritis += 1;
    if (String(r.statusSampel || '').toLowerCase().includes('reject')) jmlSampelReject += 1;
    if (r.statusRujukanLuar) jmlRujukanLuar += 1;
  }
  return {
    tanggal: tgl,
    sif,
    totalPasienShift: rows.length,
    totalCito,
    totalTestItem,
    jmlNilaiKritis,
    jmlSampelReject,
    jmlRujukanLuar,
    statusKonfirmasi: rows.length > 0 ? 'Ada Pemeriksaan' : 'Nihil Pemeriksaan',
  };
}

export function computeLabComplianceMatrix14Days(
  sensusShift: LabSensusShiftLog[] = [],
  pmiQcLogs: LabPmiQcLog[] = [],
  todayYmd: string = getLabWibToday()
): LabComplianceDayRow[] {
  const baseDate = new Date(`${todayYmd.slice(0, 10)}T00:00:00Z`);
  const rows: LabComplianceDayRow[] = [];
  for (let offset = 0; offset < 14; offset += 1) {
    const d = new Date(baseDate.getTime() - offset * 86400000);
    const tgl = d.toISOString().slice(0, 10);
    const daySensus = sensusShift.filter((s) => s.tanggal === tgl);
    const s1 = daySensus.find((s) => s.sif === 'SIF 1 Pagi');
    const s2 = daySensus.find((s) => s.sif === 'SIF 2 Sore');
    const s3 = daySensus.find((s) => s.sif === 'SIF 3 Malam');
    const dayPmi = pmiQcLogs.filter((p) => p.tanggal === tgl);
    let pmiStatus: LabComplianceDayRow['pmi'] = 'BELUM';
    let suhuKulkas: number | undefined;
    if (dayPmi.length > 0) {
      suhuKulkas = dayPmi[0].suhuKulkasReagenC;
      pmiStatus = dayPmi.every((p) => p.statusPmiHarian === 'Patuh') ? 'PATUH' : 'EVALUASI';
    }
    rows.push({
      tanggal: tgl,
      sif1: s1 ? 'TERKONFIRMASI' : 'BELUM',
      sif2: s2 ? 'TERKONFIRMASI' : 'BELUM',
      sif3: s3 ? 'TERKONFIRMASI' : 'BELUM',
      pmi: pmiStatus,
      sif1Pasien: s1?.totalPasienShift ?? 0,
      sif2Pasien: s2?.totalPasienShift ?? 0,
      sif3Pasien: s3?.totalPasienShift ?? 0,
      suhuKulkas,
    });
  }
  return rows;
}

// =============================== CSV HELPER ================================

export function labRowsToCsv(headers: string[], rows: Array<Array<string | number | boolean | null | undefined>>): string {
  const esc = (v: unknown) => {
    const s = String(v ?? '');
    if (/[",\n\r;]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
    return s;
  };
  return [headers.map(esc).join(','), ...rows.map((r) => r.map(esc).join(','))].join('\n');
}
