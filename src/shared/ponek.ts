import type { UserProfile } from './types';

export type PonekSubUnit = 'IGD_PONEK' | 'VK_BERSALIN';
export type PonekScopeMode = 'GABUNGAN' | 'IGD_PONEK' | 'VK_BERSALIN';
export type PonekPeriodeTipe = 'BULANAN' | 'TRIWULAN' | 'TAHUNAN';
export type PonekShiftName = 'SIF 1 Pagi' | 'SIF 2 Sore' | 'SIF 3 Malam';
export type PonekBedStatus = 'READY' | 'OCCUPIED' | 'CLEANING' | 'MAINTENANCE';
export type PonekVisitStatus =
  | 'OBSERVASI'
  | 'SELESAI_TRANSFER_VK'
  | 'SELESAI_CITO_IBS'
  | 'SELESAI_RANAP'
  | 'PULANG'
  | 'DIRUJUK'
  | 'MENINGGAL';
export type VkStatus =
  | 'KALA_I'
  | 'KALA_II_III'
  | 'KALA_IV_2JAM'
  | 'SELESAI_PINDAH_FATMAWATI'
  | 'SELESAI_PINDAH_IBS'
  | 'PULANG'
  | 'DIRUJUK'
  | 'MENINGGAL';
export type PonekKitStatus = 'Siap Pakai' | 'Perlu Isi Ulang' | 'Rusak / Kalibrasi';
export type PonekSdmRecordType =
  | 'SDM_SERTIFIKASI_PONEK'
  | 'KEPUASAN_BULANAN'
  | 'CODE_GREEN_DRILL'
  | 'KENDALA_RTL'
  | 'LAPORAN';

export type PonekAsuhanJenis = 'HAMIL' | 'POST_PARTUM' | 'BAYI_SEHAT' | 'ABORTUS';
export type PonekAsuhanStatus = 'PEMANTAUAN' | 'SELESAI' | 'DIRUJUK';
export type PonekAsuhanKondisi = 'NORMAL' | 'DENGAN_PENYULIT';
export type PonekKinerjaKey =
  | 'obs_hamil'
  | 'obs_lahir_normal'
  | 'obs_lahir_penyulit'
  | 'obs_nifas_normal'
  | 'obs_nifas_penyulit'
  | 'tindakan_gawat_maternal'
  | 'kb_pasca_nifas';

export type PonekKategoriSc = 'Tidak Ada' | 'Kategori I' | 'Kategori II' | 'Kategori III';

export type PonekKinerjaVkCode =
  | 'OBSERVASI_HAMIL'
  | 'MELAHIRKAN_NORMAL'
  | 'MELAHIRKAN_PENYULIT'
  | 'NIFAS_NORMAL'
  | 'NIFAS_PENYULIT'
  | 'KEGAWATDARURATAN_MATERNAL'
  | 'KB_PASCA_NIFAS';

export interface PonekKinerjaVkDef {
  no: number;
  code: PonekKinerjaVkCode;
  label: string;
}

export const KINERJA_VK_PONEK_ITEMS: PonekKinerjaVkDef[] = [
  { no: 1, code: 'OBSERVASI_HAMIL', label: 'Melakukan observasi pasien hamil' },
  { no: 2, code: 'MELAHIRKAN_NORMAL', label: 'Melakukan observasi pasien melahirkan normal' },
  { no: 3, code: 'MELAHIRKAN_PENYULIT', label: 'Melakukan observasi pasien melahirkan dengan penyulit' },
  { no: 4, code: 'NIFAS_NORMAL', label: 'Melakukan observasi pasien nifas normal' },
  { no: 5, code: 'NIFAS_PENYULIT', label: 'Melakukan observasi pasien nifas dengan penyulit' },
  { no: 6, code: 'KEGAWATDARURATAN_MATERNAL', label: 'Melakukan tindakan penanganan kegawatdaruratan maternal' },
  { no: 7, code: 'KB_PASCA_NIFAS', label: 'Melakukan pelayanan KB pasca nifas' },
];

export interface PonekKategoriScRekap {
  kat1: number;
  kat2: number;
  kat3: number;
  total: number;
  ponekKat1: number;
  ponekKat2: number;
  ponekKat3: number;
  vkKat1: number;
  vkKat2: number;
  vkKat3: number;
}

export interface PonekKinerjaVkRow {
  no: number;
  code: PonekKinerjaVkCode;
  label: string;
  ponek: number;
  vk: number;
  total: number;
}

export interface PonekKinerjaVkRekap {
  items: PonekKinerjaVkRow[];
  totalPonek: number;
  totalVk: number;
  grandTotal: number;
}

export interface PonekAnnualMatrixRow {
  label: string;
  months: number[];
  total: number;
}

export interface PonekAnnualBreakdown {
  shift: PonekAnnualMatrixRow[];
  triase: PonekAnnualMatrixRow[];
  persalinan: PonekAnnualMatrixRow[];
  kategoriSC: PonekAnnualMatrixRow[];
  kinerjaVK: PonekAnnualMatrixRow[];
  asalRujukan: PonekAnnualMatrixRow[];
  jaminan: PonekAnnualMatrixRow[];
}

export interface PonekAsuhanChecklistDef {
  key: string;
  label: string;
}

export interface PonekAsuhanRecord {
  idAsuhan: string;
  timestampInput: string;
  tanggal: string; // YYYY-MM-DD
  jam: string; // HH:mm
  periodeBulan: string; // YYYY-MM
  tahun: number;
  shift: PonekShiftName;
  subUnit: PonekSubUnit;
  jenisAsuhan: PonekAsuhanJenis;
  statusAsuhan: PonekAsuhanStatus;
  statusKondisi: PonekAsuhanKondisi;
  isGawatMaternal: 'Ya' | 'Tidak';
  kbPascaNifas: 'Ya' | 'Tidak';
  metodeKb: string;
  linkedPonekId: string;
  linkedVkId: string;
  kodeBed: string;
  noRm: string;
  namaPasien: string;
  bidanPenanggungJawab: string;
  // Tanda vital & parameter klinis khusus (ringan & fleksibel per jenis)
  tdSistolik: string;
  tdDiastolik: string;
  nadi: string;
  suhu: string;
  rr: string;
  parameterKhusus: Record<string, string>;
  // SOAP terstruktur
  soapS: string;
  soapO: string;
  soapA: string;
  soapP: string;
  // Checklist klinis
  checklist: Record<string, boolean>;
  catatanTambahan: string;
}

export interface PonekKinerjaDef {
  key: PonekKinerjaKey;
  nomor: number;
  label: string;
  shortLabel: string;
  sumber: string;
}

export interface PonekKinerjaItemSummary {
  key: PonekKinerjaKey;
  nomor: number;
  label: string;
  shortLabel: string;
  realisasi: number;
  target: number | null;
  capaianPct: number | null;
  status: 'TERCAPAI' | 'EVALUASI' | 'TDD';
}

export interface PonekKinerjaBidanRow {
  nama: string;
  totalAsuhan: number;
  hamil: number;
  postPartum: number;
  bayiSehat: number;
  abortus: number;
  checklistPct: number | null;
  soapLengkapPct: number | null;
  kinerja: Record<PonekKinerjaKey, number>;
  totalKinerja: number;
}

export interface PonekAsuhanKinerjaResult {
  totalAsuhan: number;
  byJenis: Record<PonekAsuhanJenis, number>;
  byStatus: Record<PonekAsuhanStatus, number>;
  avgChecklistPct: number | null;
  soapLengkapPct: number | null;
  kbByMetode: Array<{ metode: string; count: number }>;
  kinerjaItems: PonekKinerjaItemSummary[];
  bidanRows: PonekKinerjaBidanRow[];
  totalKinerja: number;
  filteredAsuhan: PonekAsuhanRecord[];
}

export interface PonekBed {
  idBed: string;
  subUnit: PonekSubUnit;
  namaRuangan: string;
  labelBed: string;
  kategoriKomplikasi: string;
  statusAktif: boolean;
  statusBed: PonekBedStatus;
  idTransaksiAktif: string;
  catatanBed: string;
}

export interface PonekTrxRecord {
  idPonek: string;
  timestampInput: string;
  tglDatang: string; // YYYY-MM-DD
  periodeBulan: string; // YYYY-MM
  periodeTriwulan: 'Q1' | 'Q2' | 'Q3' | 'Q4';
  tahun: number;
  sif: PonekShiftName;
  petugasInput: string;
  kodeBedPonek: string;
  statusKunjungan: PonekVisitStatus;
  noRm: string;
  namaPasien: string;
  nik: string;
  tanggalLahir: string;
  usiaThn: number;
  kategoriUsia: string;
  alamatKecamatan: string;
  jenisJaminan: string;
  asalRujukan: string;
  namaFaskesPerujuk: string;
  kategoriKasus: string;
  statusGpa: string;
  usiaKehamilanMgg: number | string;
  triasePonek: string;
  jamDatang: string; // HH:mm
  jamDilayani: string; // HH:mm
  responseTimeMenit: number | null;
  statusResponse5Mnt: string;
  dokterJagaIgd: string;
  dpjpObgyn: string;
  kodeIcd10: string;
  diagnosisPonek: string;
  kasusPebEklamsia: 'Ya' | 'Tidak';
  penangananPebSesuaiSpo: string;
  kasusPerdarahanMaternal: string;
  kasusSepsisMaternal: 'Ya' | 'Tidak';
  indikasiScCitoKat1: 'Ya' | 'Tidak';
  kategoriSc?: PonekKategoriSc;
  kategoriKinerjaVk?: string;
  jamKeputusanScT1: string;
  jamInsisiIbsT2: string;
  durasiTanggapScMenit: number | null;
  statusSc30Mnt: string;
  disposisiAkhir: string;
  idVkTerkait: string;
  catatanStabilisasi: string;
  linkedIgdId?: string;
}

export interface VkTrxRecord {
  idVk: string;
  idPonekAsal: string;
  timestampInput: string;
  tglMasukVk: string; // YYYY-MM-DD
  periodeBulan: string; // YYYY-MM
  periodeTriwulan: 'Q1' | 'Q2' | 'Q3' | 'Q4';
  tahun: number;
  sifPersalinan: PonekShiftName;
  petugasInput: string;
  kodeBedVk: string;
  statusVk: VkStatus;
  noRmIbu: string;
  namaIbu: string;
  nikIbu: string;
  tanggalLahirIbu: string;
  usiaIbuThn: number;
  jenisJaminan: string;
  asalRujukan: string;
  namaFaskesPerujuk: string;
  statusGpa: string;
  usiaKehamilanMgg: number | string;
  dpjpObgyn: string;
  bidanPenolongUtama: string;
  bidanAsisten: string;
  dokterAnakStandby: string;
  kodeIcd10: string;
  diagnosisPersalinan: string;
  jenisTindakanPersalinan: string;
  tglJamLahir: string;
  pemantauanPartograf: 'Lengkap' | 'Tidak Lengkap' | 'N/A';
  manajemenAktifKala3: 'Ya' | 'Tidak' | 'N/A';
  pengawasanKala4_2Jam: 'Ya' | 'Tidak' | 'N/A';
  penangananPebEklamsiaVk: 'Sesuai SPO' | 'Tidak Sesuai SPO' | 'N/A';
  kejadianPerdarahanHpp: 'Ya' | 'Tidak';
  kejadianSepsisIbu: 'Ya' | 'Tidak';
  kondisiAkhirIbu: string;
  pelayananKbPascaSalin: string;
  jumlahBayiLahir: number;
  jenisKelaminBayi: string;
  beratLahirGram: number | string;
  kategoriBbl: string;
  panjangBadanCm: number | string;
  apgar15: string;
  kondisiLahirBayi: string;
  pelaksanaanImd1Jam: 'Ya' | 'Tidak' | 'Eksklusi' | 'N/A';
  tujuanRawatIbu: string;
  tujuanRawatBayi: string;
  catatanPersalinan: string;
  kategoriSc?: PonekKategoriSc;
  kategoriKinerjaVk?: string;
}

export interface PonekAlatSkpLog {
  idLog: string;
  tanggal: string;
  periodeBulan: string;
  periodeTriwulan: 'Q1' | 'Q2' | 'Q3' | 'Q4';
  tahun: number;
  subUnit: PonekSubUnit;
  sif: PonekShiftName;
  cekKitMgso4Peb: PonekKitStatus;
  cekKitHppPerdarahan: PonekKitStatus;
  cekInfantWarmerResus: PonekKitStatus;
  cekCtgDoppler: PonekKitStatus;
  cekPartusSetSteril: PonekKitStatus;
  cekCrashCartOksigen: PonekKitStatus;
  skp1IdentifikasiIbuBayiNum: number;
  skp1IdentifikasiIbuBayiDenum: number;
  skp2KomunikasiNum: number;
  skp2KomunikasiDenum: number;
  skp3HighAlertMgso4OksitosinNum: number;
  skp3HighAlertMgso4OksitosinDenum: number;
  skp4TepatProsedurNum: number;
  skp4TepatProsedurDenum: number;
  skp5HandHygieneNum: number;
  skp5HandHygieneDenum: number;
  skp6CegahJatuhNum: number;
  skp6CegahJatuhDenum: number;
  petugasInput: string;
}

export interface PonekSdmKendalaRecord {
  idRecord: string;
  timestamp: string;
  tipeRecord: PonekSdmRecordType;
  periodeBulan: string;
  tahun: number;
  subUnit: PonekScopeMode;
  pembuat: string;
  judulAtauNama: string;
  kategoriAtauJabatan: string;
  nilaiAngka1: number | '';
  nilaiAngka2: number | '';
  detailDeskripsi: string;
  rencanaTindakLanjut: string;
  statusRtl: 'Selesai' | 'Proses' | 'Tertunda';
}

export interface PonekRefEntry {
  kode: string;
  nama: string;
  info: string;
}

export interface PonekReferenceData {
  dpjpObgyn: PonekRefEntry[];
  dpjpAnak: PonekRefEntry[];
  dpjpAnestesi: PonekRefEntry[];
  dokterJaga: PonekRefEntry[];
  perawatPonek: PonekRefEntry[];
  bidanVk: PonekRefEntry[];
  faskesPerujuk: PonekRefEntry[];
  jaminan: string[];
  icd10: Array<{ kode: string; nama: string }>;
  targets: Record<string, number>;
}

export interface PonekStateBundle {
  beds: PonekBed[];
  ponekTrx: PonekTrxRecord[];
  vkTrx: VkTrxRecord[];
  alatSkp: PonekAlatSkpLog[];
  sdmKendala: PonekSdmKendalaRecord[];
  asuhanKebidanan?: PonekAsuhanRecord[];
  kinerjaTargets?: Partial<Record<PonekKinerjaKey, number>>;
  ref: PonekReferenceData;
}

export interface PonekMutuEval {
  num: number;
  denum: number;
  capaian: number | null;
  target: number;
  isMax: boolean;
  status: 'TERCAPAI' | 'EVALUASI' | 'TDD';
  avgMenit?: number | null;
}

export interface PonekAnalyticsResult {
  meta: {
    cakupan: PonekScopeMode;
    tipePeriode: PonekPeriodeTipe;
    tahun: number;
    bulan: number;
    periodeBulan: string;
    triwulan: 'Q1' | 'Q2' | 'Q3' | 'Q4';
    labelPeriode: string;
  };
  summary: {
    totalPonek: number;
    totalTransferVk: number;
    totalVk: number;
    totalPersalinan: number;
    luaranBayi: {
      hidupBugar: number;
      asfiksia: number;
      stillbirth: number;
      normalBbl: number;
      bblr: number;
      bblsr: number;
      makrosomia: number;
      totalBayi: number;
    };
  };
  indikator8: {
    m1_scCito: PonekMutuEval;
    m2_pebSpo: PonekMutuEval;
    m3_respTime: PonekMutuEval;
    m4_kematianIbu: {
      perdarahan: PonekMutuEval;
      peb: PonekMutuEval;
      sepsis: PonekMutuEval;
      totalMeninggal: number;
    };
    m5_scRate: PonekMutuEval;
    m6_asuhanVk: PonekMutuEval;
    m6_imd: PonekMutuEval;
    m7_timTerlatih: PonekMutuEval;
    m8_kb: PonekMutuEval;
    m8_kepuasan: PonekMutuEval;
  };
  trenBulanan: Array<{ bulan: string; periode: string; ponek: number; vk: number }>;
  triasePonek: { Merah: number; Kuning: number; Hijau: number };
  disposisiPonek: Record<string, number>;
  jenisPersalinanVk: Array<{ name: string; value: number }>;
  topRujukan: Array<{ nama: string; jumlah: number }>;
  jaminan: Array<{ nama: string; jumlah: number }>;
  topIcd10: Array<{ diagnosis: string; jumlah: number }>;
  kesiapanKit: Array<{ item: string; siap: number; total: number; persen: number | null }>;
  skp6: Array<{ kode: string; nama: string; res: PonekMutuEval }>;
  kendalaRtl: PonekSdmKendalaRecord[];
  sdmSertifikasi: PonekSdmKendalaRecord[];
  rekapKategoriSc: PonekKategoriScRekap;
  rekapKinerjaVkPonek: PonekKinerjaVkRekap;
  annualBreakdown: PonekAnnualBreakdown;
}

export interface PonekLogInmScRow {
  tanggal: string;
  noRm: string;
  namaPasien: string;
  diagnosis: string;
  jamT1: string;
  jamT2: string;
  durasiMenit: number | null;
  status: string;
}

export interface PonekPublicTvPayload {
  updatedAt: string;
  tanggal: string;
  ponek: {
    totalBeds: number;
    occupied: number;
    ready: number;
    cleaning: number;
    maintenance: number;
    todayCount: number;
    merah: number;
    kuning: number;
    hijau: number;
    scCitoToday: number;
    avgRespMenit: number | null;
    beds: Array<{ idBed: string; labelShort: string; kategori: string; statusBed: PonekBedStatus; triase?: string }>;
  };
  vk: {
    totalBeds: number;
    occupied: number;
    ready: number;
    cleaning: number;
    maintenance: number;
    todayCount: number;
    kalaI: number;
    kalaII_III: number;
    kalaIV: number;
    lahirHidupToday: number;
    scToday: number;
    beds: Array<{ idBed: string; labelShort: string; kategori: string; statusBed: PonekBedStatus; statusVk?: string }>;
  };
}

export interface PonekPmkpSyncMetrics {
  year: number;
  month: number;
  scCito: { numerator: number; denominator: number; hasData: boolean };
  pebSpo: { numerator: number; denominator: number; hasData: boolean };
}

export interface PonekReportSignatories {
  jabatanKetua: string;
  namaKetua: string;
  nipKetua: string;
  jabatanKoordinator: string;
  namaKoordinator: string;
  nipKoordinator: string;
  jabatanKabid: string;
  namaKabid: string;
  nipKabid: string;
  catatanRtl: string;
}

export const PONEK_SHIFTS: PonekShiftName[] = ['SIF 1 Pagi', 'SIF 2 Sore', 'SIF 3 Malam'];

export const PONEK_SHIFT_HOURS: Record<PonekShiftName, string> = {
  'SIF 1 Pagi': '07:30–14:00',
  'SIF 2 Sore': '14:00–20:30',
  'SIF 3 Malam': '20:30–07:30',
};

export const PONEK_MONTH_NAMES = [
  'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
  'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember',
];

export const PONEK_MONTH_SHORT = [
  'Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun',
  'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des',
];

export const PONEK_TRIASE_OPTIONS = [
  'MERAH - Resusitasi',
  'KUNING - Emergensi',
  'HIJAU - Non-Urgent',
] as const;

export const PONEK_ASAL_RUJUKAN_OPTIONS = [
  'Datang Sendiri',
  'Rujukan Puskesmas',
  'Rujukan Bidan Praktik Mandiri / BPM',
  'Rujukan Klinik Pratama / RS Lain',
  'Konsul Poliklinik / IGD Umum',
] as const;

export const PONEK_KATEGORI_KASUS_OPTIONS = [
  'Obstetri / Hamil-Bersalin',
  'Ginekologi',
  'Nifas / Postpartum',
  'Neonatal / BBL',
] as const;

export const PONEK_PERDARAHAN_OPTIONS = [
  'Tidak',
  'Antepartum / Plasenta Previa',
  'Solusio Plasenta',
  'Postpartum / HPP',
  'Abortus / Perdarahan Awal',
] as const;

export const PONEK_DISPOSISI_OPTIONS = [
  'Observasi PONEK',
  'Transfer ke Kamar Bersalin (VK)',
  'Cito SC ke IBS',
  'Rawat Inap Nifas / Fatmawati',
  'Pulang Rawat Jalan',
  'Rujuk RS Lebih Tinggi',
  'Meninggal',
] as const;

export const PONEK_JENIS_PERSALINAN_OPTIONS = [
  'Observasi Inpartu / Belum Bersalin',
  'Partus Spontan / Normal',
  'Persalinan dengan Penyulit / Induksi',
  'Persalinan Tindakan (Vakum / Forsep)',
  'Persalinan Seksio Sesarea / SC (Transfer IBS)',
  'Kuretase / Evakuasi Abortus',
] as const;

export const PONEK_KONDISI_IBU_OPTIONS = [
  'Hidup - Stabil',
  'Hidup - Pemantauan Intensif / ICU',
  'Dirujuk',
  'Meninggal - Perdarahan',
  'Meninggal - PEB/Eklamsia',
  'Meninggal - Sepsis',
  'Meninggal - Penyebab Lain',
] as const;

export const PONEK_KONDISI_BAYI_OPTIONS = [
  '',
  'Lahir Hidup - Bugar',
  'Lahir Hidup - Asfiksia',
  'Lahir Mati / Stillbirth',
] as const;

export const PONEK_KB_OPTIONS = [
  'Tidak',
  'IUD Post-Plasenta',
  'Implan',
  'Suntik KB',
  'MOW / Tubektomi',
  'Konseling KB Mantap',
] as const;

export const PONEK_KIT_STATUS_OPTIONS: PonekKitStatus[] = [
  'Siap Pakai',
  'Perlu Isi Ulang',
  'Rusak / Kalibrasi',
];

export const PONEK_DEFAULT_SIGNATORIES: PonekReportSignatories = {
  jabatanKetua: 'Ketua Tim PONEK / Ka. Instalasi',
  namaKetua: 'dr. Yandi Jayaprana, Sp.OG',
  nipKetua: '503/8096/271/SIP.DS/XI/DPMPTSP/2025',
  jabatanKoordinator: 'Koordinator VK & PONEK',
  namaKoordinator: 'Ita Novitasari, A.Md.Keb.',
  nipKoordinator: '',
  jabatanKabid: 'Kepala Bidang Pelayanan Kesehatan',
  namaKabid: 'Kepala Bidang Yankes RSUD',
  nipKabid: '',
  catatanRtl: '',
};

export const PONEK_INITIAL_BEDS: PonekBed[] = [
  { idBed: 'PNK-01', subUnit: 'IGD_PONEK', namaRuangan: 'IGD Kebidanan / PONEK Lt. 1', labelBed: 'PONEK 01 (Triase & Stabilisasi Maternal-Neonatal)', kategoriKomplikasi: 'Emergensi', statusAktif: true, statusBed: 'READY', idTransaksiAktif: '', catatanBed: 'Bed Electric, CTG, Infant Warmer, O2, Monitor' },
  { idBed: 'VK-01', subUnit: 'VK_BERSALIN', namaRuangan: 'Kamar Bersalin (VK)', labelBed: 'VK 01 (Persalinan & Observasi)', kategoriKomplikasi: 'Bersalin', statusAktif: true, statusBed: 'READY', idTransaksiAktif: '', catatanBed: 'Partus Set Steril, CTG, Monitor' },
  { idBed: 'VK-02', subUnit: 'VK_BERSALIN', namaRuangan: 'Kamar Bersalin (VK)', labelBed: 'VK 02 (Persalinan & Observasi)', kategoriKomplikasi: 'Bersalin', statusAktif: true, statusBed: 'READY', idTransaksiAktif: '', catatanBed: 'Syringe Pump MgSO4, Infusion Pump' },
  { idBed: 'VK-03', subUnit: 'VK_BERSALIN', namaRuangan: 'Kamar Bersalin (VK)', labelBed: 'VK 03 (Persalinan & Observasi)', kategoriKomplikasi: 'Bersalin', statusAktif: true, statusBed: 'READY', idTransaksiAktif: '', catatanBed: 'Kit HPP, Pulse Oximeter, Meja Mayo' },
  { idBed: 'VK-04', subUnit: 'VK_BERSALIN', namaRuangan: 'Kamar Bersalin (VK)', labelBed: 'VK 04 (Persalinan & Observasi)', kategoriKomplikasi: 'Bersalin', statusAktif: true, statusBed: 'READY', idTransaksiAktif: '', catatanBed: 'Infant Warmer, Crash Cart' },
];

export const PONEK_INITIAL_REFERENCES: PonekReferenceData = {
  dpjpObgyn: [
    { kode: 'SPOG-01', nama: 'dr. Yandi Jayaprana, Sp.OG', info: 'Ketua Tim PONEK / Ka. Instalasi' },
    { kode: 'SPOG-02', nama: 'dr. Jeffri Syahputra, Sp.OG', info: 'Dokter Spesialis Obgyn' },
    { kode: 'SPOG-03', nama: 'dr. Pasca Alfajra, Sp.OG', info: 'Dokter Spesialis Obgyn' },
  ],
  dpjpAnak: [
    { kode: 'SPA-01', nama: 'dr. Nia Kaniasari Definingsih, Sp.A', info: 'Standby Resusitasi Neonatal' },
    { kode: 'SPA-02', nama: 'dr. Erick Kristianto Adityatama, Sp.A', info: 'Standby Resusitasi Neonatal' },
  ],
  dpjpAnestesi: [
    { kode: 'SPAN-01', nama: 'dr. Muhammad Husain, Sp.An', info: 'Tim PONEK / Anestesi SC Cito' },
  ],
  dokterJaga: [
    { kode: 'DU-01', nama: 'dr. Delia Putri Dzahri', info: 'Dokter Umum Tim PONEK' },
    { kode: 'DU-02', nama: 'dr. Aisyah Nuur Ramdhani', info: 'Dokter Umum Tim PONEK' },
    { kode: 'DU-03', nama: 'dr. Jaga IGD Kebidanan', info: 'Dokter Jaga Shift' },
  ],
  perawatPonek: [
    { kode: 'PRW-01', nama: 'Atika Suri, A.Md.Kep.', info: 'Perawat Tim PONEK' },
    { kode: 'PRW-02', nama: 'Zatnika Sari, S.Kep., Ners.', info: 'Perawat Tim PONEK' },
  ],
  bidanVk: [
    { kode: 'BD-01', nama: 'Ita Novitasari, A.Md.Keb.', info: 'Koordinator VK & PONEK | Terlatih PONEK' },
    { kode: 'BD-02', nama: 'Rina Kamelia, A.Md.Keb.', info: 'PJ Shift PONEK & VK | Terlatih PONEK' },
    ...Array.from({ length: 18 }, (_, idx) => {
      const n = idx + 3;
      const code = `BD-${String(n).padStart(2, '0')}`;
      return {
        kode: code,
        nama: `Bidan Pelaksana ${n}, A.Md.Keb.`,
        info: n <= 17 ? 'Bidan Pelaksana | Terlatih PONEK' : 'Bidan Pelaksana | Belum Pelatihan PONEK',
      };
    }),
  ],
  faskesPerujuk: [
    'Puskesmas Rengasdengklok',
    'Puskesmas Kalangsari',
    'Puskesmas Kutawaluya',
    'Puskesmas Jayakerta',
    'Puskesmas Medangasem',
    'Puskesmas Tirtajaya',
    'Puskesmas Batujaya',
    'Puskesmas Pakisjaya',
    'Puskesmas Pedes',
    'Puskesmas Sungai Buntu',
    'Puskesmas Cibuaya',
    'Puskesmas Kertamukti',
    'Puskesmas Rawamerta',
    'Puskesmas Cilebar',
    'Puskesmas Tempuran',
    'Bidan Praktik Mandiri (BPM)',
    'Klinik Pratama / RS Lain',
    'Datang Sendiri (Non-Rujukan)',
  ].map((nama, idx) => ({
    kode: `FKS-${idx + 1}`,
    nama,
    info: idx < 15 ? 'Puskesmas Jejaring Karawang Utara' : 'Non-Puskesmas',
  })),
  jaminan: [
    'BPJS Kesehatan',
    'UHC / Karawang Sehat',
    'Umum',
    'Jasa Raharja',
    'Asuransi Swasta',
    'Perusahaan',
    'Kemenkes RI',
  ],
  icd10: [
    { kode: 'O80', nama: 'Partus Spontan / Persalinan Normal Tunggal' },
    { kode: 'O82', nama: 'Persalinan Melalui Seksio Sesarea (SC)' },
    { kode: 'O14.1', nama: 'Pre-Eklamsia Berat (PEB)' },
    { kode: 'O15', nama: 'Eklamsia' },
    { kode: 'O42', nama: 'Ketuban Pecah Dini (KPD)' },
    { kode: 'O44', nama: 'Plasenta Previa' },
    { kode: 'O45', nama: 'Solusio Plasenta' },
    { kode: 'O72', nama: 'Perdarahan Postpartum (HPP)' },
    { kode: 'O03', nama: 'Abortus Inkomplit' },
    { kode: 'O00', nama: 'Kehamilan Ektopik Terganggu (KET)' },
    { kode: 'O63', nama: 'Partus Lama / Kala I-II Memanjang' },
    { kode: 'O64', nama: 'Partus Macet / Malpresentasi / CPD' },
    { kode: 'O68', nama: 'Gawat Janin / Fetal Distress' },
    { kode: 'O60', nama: 'Persalinan Prematurus (Preterm Labor)' },
    { kode: 'O21', nama: 'Hiperemesis Gravidarum' },
    { kode: 'O85', nama: 'Sepsis Puerperalis' },
    { kode: 'O34.2', nama: 'Bekas Seksio Sesarea (BSC / Maternal Care Scar)' },
    { kode: 'O14.0', nama: 'Pre-Eklamsia Ringan / Sedang' },
    { kode: 'O32', nama: 'Letak Sungsang / Kelainan Presentasi' },
    { kode: 'O30', nama: 'Kehamilan Kembar / Gemelli' },
    { kode: 'O41.0', nama: 'Oligohidramnion' },
    { kode: 'O48', nama: 'Kehamilan Postterm / Lewat Waktu' },
    { kode: 'O99.0', nama: 'Anemia dalam Kehamilan / Persalinan' },
    { kode: 'P21', nama: 'Asfiksia Neonatorum' },
    { kode: 'P07', nama: 'Bayi Berat Lahir Rendah (BBLR / Prematur)' },
  ],
  targets: {
    Target_SC_Cito_Menit: 30,
    Target_SC_Cito_Persen: 80,
    Target_PEB_SPO_Persen: 100,
    Target_Response_Menit: 5,
    Target_Response_Persen: 100,
    Target_Kematian_Perdarahan_Max: 1,
    Target_Kematian_PEB_Max: 30,
    Target_Kematian_Sepsis_Max: 0.2,
    Target_SC_Rate_Max: 20,
    Target_Asuhan_VK_Persen: 100,
    Target_IMD_Persen: 80,
    Target_TimPonekTerlatih_Persen: 100,
    Target_KB_Mantap_Persen: 100,
    Target_Kepuasan_Persen: 80,
  },
};

// ============================================================================
// RBAC HELPERS (Unified SIM-YANMED Auth)
// ============================================================================

export function canAccessPonekModule(user: UserProfile | null | undefined): boolean {
  if (!user) return false;
  if (user.role === 'SUPER_ADMIN' || user.role === 'MANAJEMEN' || user.role === 'MOD') return true;
  if (user.unitCode === 'ALL' || user.unitCode === 'VK' || user.unitCode === 'IGD') return true;
  return user.username.toLowerCase().includes('ponek') || user.username.toLowerCase().includes('vk');
}

export function canEditPonekOperational(user: UserProfile | null | undefined): boolean {
  if (!user) return false;
  if (user.role === 'MANAJEMEN') return false;
  if (user.role === 'SUPER_ADMIN' || user.role === 'KA_INSTALASI') return true;
  if (user.role === 'KEPALA_UNIT' || user.role === 'STAF_UNIT') {
    return (
      user.unitCode === 'ALL' ||
      user.unitCode === 'VK' ||
      user.unitCode === 'IGD' ||
      user.username.toLowerCase().includes('ponek')
    );
  }
  return false;
}

export function canManagePonekSdmKendala(user: UserProfile | null | undefined): boolean {
  if (!user) return false;
  if (user.role === 'MANAJEMEN') return false;
  if (user.role === 'SUPER_ADMIN' || user.role === 'KA_INSTALASI' || user.role === 'MOD') return true;
  if (user.role === 'KEPALA_UNIT' && (user.unitCode === 'ALL' || user.unitCode === 'VK')) return true;
  return false;
}

export function canDeletePonek(user: UserProfile | null | undefined): boolean {
  if (!user) return false;
  return user.role === 'SUPER_ADMIN' || user.role === 'KA_INSTALASI' || (user.role === 'KEPALA_UNIT' && user.unitCode === 'VK');
}

// ============================================================================
// DATE, TIME (CROSS-MIDNIGHT SAFE), AGE & BBL HELPERS
// ============================================================================

export function getPonekWibToday(): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Jakarta',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date());
  const y = parts.find((p) => p.type === 'year')?.value ?? '2026';
  const m = parts.find((p) => p.type === 'month')?.value ?? '01';
  const d = parts.find((p) => p.type === 'day')?.value ?? '01';
  return `${y}-${m}-${d}`;
}

export function getPonekWibNowHhmm(): string {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Jakarta',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(new Date());
  const h = parts.find((p) => p.type === 'hour')?.value ?? '08';
  const m = parts.find((p) => p.type === 'minute')?.value ?? '00';
  return `${h}:${m}`;
}

export function getPonekWibHour(): number {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Jakarta',
    hour: '2-digit',
    hour12: false,
  }).formatToParts(new Date());
  return Number(parts.find((p) => p.type === 'hour')?.value ?? 8);
}

export function getPonekPeriodeInfo(tglStr?: string): {
  tanggal: string;
  tahun: number;
  bulanNum: number;
  periodeBulan: string;
  periodeTriwulan: 'Q1' | 'Q2' | 'Q3' | 'Q4';
} {
  const s = String(tglStr || getPonekWibToday()).slice(0, 10);
  const [yS, mS] = s.split('-');
  const tahun = Number(yS) || new Date().getFullYear();
  const bulanNum = Number(mS) || new Date().getMonth() + 1;
  const periodeBulan = `${tahun}-${String(bulanNum).padStart(2, '0')}`;
  const qNum = Math.min(4, Math.max(1, Math.ceil(bulanNum / 3)));
  return {
    tanggal: s,
    tahun,
    bulanNum,
    periodeBulan,
    periodeTriwulan: `Q${qNum}` as 'Q1' | 'Q2' | 'Q3' | 'Q4',
  };
}

export function calcPonekAgeYears(tglLahirStr?: string, refDateStr?: string): { usia: number; kategori: string } {
  if (!tglLahirStr) return { usia: 0, kategori: 'Dewasa (20-35 Thn)' };
  const dob = new Date(`${String(tglLahirStr).slice(0, 10)}T00:00:00`);
  const ref = refDateStr ? new Date(`${String(refDateStr).slice(0, 10)}T00:00:00`) : new Date();
  if (Number.isNaN(dob.getTime())) return { usia: 0, kategori: 'Dewasa (20-35 Thn)' };
  let age = ref.getFullYear() - dob.getFullYear();
  const m = ref.getMonth() - dob.getMonth();
  if (m < 0 || (m === 0 && ref.getDate() < dob.getDate())) age -= 1;
  if (age < 0) age = 0;
  let kategori = 'Dewasa (20-35 Thn)';
  if (age < 1) kategori = 'Neonatus/Bayi (<1 Thn)';
  else if (age < 20) kategori = 'Remaja / Risiko Usia Muda (<20 Thn)';
  else if (age > 35) kategori = 'Risiko Usia >35 Thn';
  return { usia: age, kategori };
}

/**
 * Selisih menit (jamAkhir - jamMulai) aman lintas tengah malam (Shift 3: 23:50 -> 00:12 = 22 mnt).
 */
export function calcPonekMinutesDiff(jamMulai?: string, jamAkhir?: string): number | null {
  if (!jamMulai || !jamAkhir) return null;
  const p1 = String(jamMulai).trim().split(':');
  const p2 = String(jamAkhir).trim().split(':');
  if (p1.length < 2 || p2.length < 2) return null;
  const h1 = Number(p1[0]);
  const min1 = Number(p1[1]);
  const h2 = Number(p2[0]);
  const min2 = Number(p2[1]);
  if (!Number.isFinite(h1) || !Number.isFinite(min1) || !Number.isFinite(h2) || !Number.isFinite(min2)) return null;
  let diff = h2 * 60 + min2 - (h1 * 60 + min1);
  if (diff < 0) diff += 1440;
  return diff;
}

export function classifyBbl(gram?: number | string): string {
  const g = Number(gram);
  if (!Number.isFinite(g) || g <= 0) return '';
  if (g < 1500) return 'BBLSR (<1500g)';
  if (g <= 2500) return 'BBLR (1500-2500g)';
  if (g <= 4000) return 'Normal (2501-4000g)';
  return 'Makrosomia (>4000g)';
}

export function evalPonekMutu(num: number, denum: number, target: number, isMax: boolean): PonekMutuEval {
  if (!denum || denum <= 0) {
    return { num: 0, denum: 0, capaian: null, target, isMax, status: 'TDD' };
  }
  const pct = Math.round((num / denum) * 1000) / 10;
  const ok = isMax ? pct <= target : pct >= target;
  return { num, denum, capaian: pct, target, isMax, status: ok ? 'TERCAPAI' : 'EVALUASI' };
}

export function generatePonekSeqId(existingIds: string[], prefix: string, tahun: number): string {
  const head = `${prefix}-${tahun}-`;
  let maxNum = 0;
  for (const id of existingIds) {
    if (id.startsWith(head)) {
      const n = Number(id.slice(head.length));
      if (Number.isFinite(n) && n > maxNum) maxNum = n;
    }
  }
  return `${head}${String(maxNum + 1).padStart(5, '0')}`;
}

export function formatPonekPeriodeLabel(tipe: PonekPeriodeTipe, tahun: number, bulan: number, triwulan: string): string {
  if (tipe === 'TAHUNAN') return `Tahun ${tahun}`;
  if (tipe === 'TRIWULAN') return `Triwulan ${triwulan} ${tahun}`;
  const mName = PONEK_MONTH_NAMES[Math.max(0, Math.min(11, bulan - 1))] || `Bulan ${bulan}`;
  return `${mName} ${tahun}`;
}

export function getPonekScopeLabel(cakupan: PonekScopeMode): string {
  if (cakupan === 'IGD_PONEK') return 'IGD Kebidanan / PONEK';
  if (cakupan === 'VK_BERSALIN') return 'Kamar Bersalin (VK)';
  return 'Gabungan PONEK & VK';
}

export function getVkActiveStatuses(): VkStatus[] {
  return ['KALA_I', 'KALA_II_III', 'KALA_IV_2JAM'];
}

export function normalizeKategoriSc(
  row?: Partial<Pick<PonekTrxRecord, 'kategoriSc' | 'indikasiScCitoKat1'>> &
    Partial<Pick<VkTrxRecord, 'kategoriSc' | 'jenisTindakanPersalinan'>> | null
): PonekKategoriSc {
  if (!row) return 'Tidak Ada';
  const raw = String(row.kategoriSc || '').trim();
  if (raw === 'Kategori I' || raw === 'Kategori II' || raw === 'Kategori III' || raw === 'Tidak Ada') {
    return raw;
  }
  if (raw.includes('III') || raw === '3') return 'Kategori III';
  if (raw.includes('II') || raw === '2') return 'Kategori II';
  if (raw.includes('I') || raw === '1') return 'Kategori I';
  if ('indikasiScCitoKat1' in row && row.indikasiScCitoKat1 === 'Ya') return 'Kategori I';
  if ('jenisTindakanPersalinan' in row && String(row.jenisTindakanPersalinan || '').includes('SC')) {
    return 'Kategori II';
  }
  return 'Tidak Ada';
}

export function classifyKinerjaVkPonek(
  row: Partial<PonekTrxRecord> | Partial<VkTrxRecord>,
  source: 'PONEK' | 'VK'
): PonekKinerjaVkCode {
  const manual = String(row.kategoriKinerjaVk || '').trim();
  if (manual) {
    const found = KINERJA_VK_PONEK_ITEMS.find((it) => it.code === manual || it.label === manual);
    if (found) return found.code;
  }
  const pRow = row as Partial<PonekTrxRecord>;
  const vRow = row as Partial<VkTrxRecord>;
  const diag = String((source === 'VK' ? vRow.diagnosisPersalinan : pRow.diagnosisPonek) || '').toLowerCase();
  const note = String((source === 'VK' ? vRow.catatanPersalinan : pRow.catatanStabilisasi) || '').toLowerCase();
  const txt = `${diag} ${note}`;
  const icd = String(row.kodeIcd10 || '').toUpperCase();
  const hasNifas =
    txt.includes('nifas') ||
    txt.includes('puerper') ||
    txt.includes('postpartum') ||
    txt.includes('post partum') ||
    icd.startsWith('O85') ||
    icd.startsWith('O72');
  const isPeb =
    source === 'VK'
      ? Boolean(vRow.penangananPebEklamsiaVk && vRow.penangananPebEklamsiaVk !== 'N/A')
      : pRow.kasusPebEklamsia === 'Ya';
  const isHpp =
    source === 'VK'
      ? vRow.kejadianPerdarahanHpp === 'Ya'
      : Boolean(pRow.kasusPerdarahanMaternal && pRow.kasusPerdarahanMaternal !== 'Tidak');
  const isSepsis = (source === 'VK' ? vRow.kejadianSepsisIbu : pRow.kasusSepsisMaternal) === 'Ya';
  const hasComplication = isPeb || isHpp || isSepsis;
  const katSc = normalizeKategoriSc(row);

  if (source === 'PONEK') {
    const triase = String(pRow.triasePonek || '').toUpperCase();
    if (hasNifas) return hasComplication ? 'NIFAS_PENYULIT' : 'NIFAS_NORMAL';
    if (hasComplication || katSc === 'Kategori I' || icd.startsWith('O00') || icd.startsWith('O03') || triase.includes('MERAH')) {
      return 'KEGAWATDARURATAN_MATERNAL';
    }
    if (txt.includes('inpartu') || txt.includes('kala ') || icd.startsWith('O80')) {
      return katSc !== 'Tidak Ada' || icd.startsWith('O63') || icd.startsWith('O64') || icd.startsWith('O68')
        ? 'MELAHIRKAN_PENYULIT'
        : 'MELAHIRKAN_NORMAL';
    }
    return 'OBSERVASI_HAMIL';
  }

  const jns = String(vRow.jenisTindakanPersalinan || '').toLowerCase();
  if (hasNifas) return hasComplication ? 'NIFAS_PENYULIT' : 'NIFAS_NORMAL';
  if (
    jns.includes('penyulit') ||
    jns.includes('induksi') ||
    jns.includes('vakum') ||
    jns.includes('forceps') ||
    jns.includes('sc') ||
    katSc !== 'Tidak Ada' ||
    hasComplication
  ) {
    return 'MELAHIRKAN_PENYULIT';
  }
  if (jns.includes('spontan') || jns.includes('normal')) {
    return 'MELAHIRKAN_NORMAL';
  }
  return 'OBSERVASI_HAMIL';
}

export function buildRekapKategoriSc(
  ponekRows: PonekTrxRecord[] = [],
  vkRows: VkTrxRecord[] = []
): PonekKategoriScRekap {
  let pKat1 = 0;
  let pKat2 = 0;
  let pKat3 = 0;
  let vKat1 = 0;
  let vKat2 = 0;
  let vKat3 = 0;
  const ponekWithSc: Record<string, boolean> = {};

  for (const p of ponekRows) {
    const k = normalizeKategoriSc(p);
    if (k === 'Kategori I') {
      pKat1 += 1;
      ponekWithSc[p.idPonek] = true;
    } else if (k === 'Kategori II') {
      pKat2 += 1;
      ponekWithSc[p.idPonek] = true;
    } else if (k === 'Kategori III') {
      pKat3 += 1;
      ponekWithSc[p.idPonek] = true;
    }
  }
  for (const v of vkRows) {
    if (v.idPonekAsal && ponekWithSc[v.idPonekAsal]) continue;
    const k = normalizeKategoriSc(v);
    if (k === 'Kategori I') vKat1 += 1;
    else if (k === 'Kategori II') vKat2 += 1;
    else if (k === 'Kategori III') vKat3 += 1;
  }
  const kat1 = pKat1 + vKat1;
  const kat2 = pKat2 + vKat2;
  const kat3 = pKat3 + vKat3;
  return {
    kat1,
    kat2,
    kat3,
    total: kat1 + kat2 + kat3,
    ponekKat1: pKat1,
    ponekKat2: pKat2,
    ponekKat3: pKat3,
    vkKat1: vKat1,
    vkKat2: vKat2,
    vkKat3: vKat3,
  };
}

export function buildRekapKinerjaVkPonek(
  ponekRows: PonekTrxRecord[] = [],
  vkRows: VkTrxRecord[] = []
): PonekKinerjaVkRekap {
  const map: Record<PonekKinerjaVkCode, PonekKinerjaVkRow> = {} as Record<PonekKinerjaVkCode, PonekKinerjaVkRow>;
  for (const it of KINERJA_VK_PONEK_ITEMS) {
    map[it.code] = { no: it.no, code: it.code, label: it.label, ponek: 0, vk: 0, total: 0 };
  }
  for (const p of ponekRows) {
    const code = classifyKinerjaVkPonek(p, 'PONEK');
    if (map[code]) map[code].ponek += 1;
  }
  for (const v of vkRows) {
    const code = classifyKinerjaVkPonek(v, 'VK');
    if (map[code]) map[code].vk += 1;
    const kb = String(v.pelayananKbPascaSalin || '').trim();
    if (code !== 'KB_PASCA_NIFAS' && kb && kb !== 'Tidak' && kb !== '-' && kb !== 'N/A') {
      map.KB_PASCA_NIFAS.vk += 1;
    }
  }
  let totalPonek = 0;
  let totalVk = 0;
  let grandTotal = 0;
  const items = KINERJA_VK_PONEK_ITEMS.map((it) => {
    const row = map[it.code];
    row.total = row.ponek + row.vk;
    totalPonek += row.ponek;
    totalVk += row.vk;
    grandTotal += row.total;
    return row;
  });
  return { items, totalPonek, totalVk, grandTotal };
}

function buildAnnual12MonthMatrix<T>(
  rows: T[],
  labels: string[],
  getMonthIdx: (item: T) => number,
  getLabel: (item: T) => string
): PonekAnnualMatrixRow[] {
  const map: Record<string, number[]> = {};
  for (const lbl of labels) {
    map[lbl] = Array(12).fill(0);
  }
  for (const r of rows) {
    const mIdx = getMonthIdx(r);
    if (mIdx < 0 || mIdx > 11) continue;
    const lbl = getLabel(r) || 'Lainnya';
    if (!map[lbl]) map[lbl] = Array(12).fill(0);
    map[lbl][mIdx] += 1;
  }
  const orderedLabels = [...labels, ...Object.keys(map).filter((k) => !labels.includes(k))];
  return orderedLabels
    .map((label) => {
      const months = map[label] || Array(12).fill(0);
      const total = months.reduce((a, b) => a + b, 0);
      return { label, months, total };
    })
    .filter((r) => labels.includes(r.label) || r.total > 0);
}

export function recomputePonekDerived(rec: Partial<PonekTrxRecord>): {
  usiaThn: number;
  kategoriUsia: string;
  responseTimeMenit: number | null;
  statusResponse5Mnt: string;
  durasiTanggapScMenit: number | null;
  statusSc30Mnt: string;
  kategoriSc: PonekKategoriSc;
} {
  const pInfo = getPonekPeriodeInfo(rec.tglDatang);
  const ageInfo = calcPonekAgeYears(rec.tanggalLahir, pInfo.tanggal);
  const rtMin = calcPonekMinutesDiff(rec.jamDatang, rec.jamDilayani);
  const statusResponse5Mnt = rtMin === null ? '' : rtMin <= 5 ? 'Sesuai <= 5 mnt' : 'Melebihi > 5 mnt';

  const kategoriSc = normalizeKategoriSc(rec);
  let durasiTanggapScMenit: number | null = null;
  let statusSc30Mnt = '';
  if (kategoriSc === 'Kategori I' && rec.jamKeputusanScT1 && rec.jamInsisiIbsT2) {
    const scDiff = calcPonekMinutesDiff(rec.jamKeputusanScT1, rec.jamInsisiIbsT2);
    if (scDiff !== null) {
      durasiTanggapScMenit = scDiff;
      statusSc30Mnt = scDiff <= 30 ? 'Sesuai <= 30 mnt' : 'Melebihi > 30 mnt';
    }
  }

  return {
    usiaThn: rec.usiaThn && rec.usiaThn > 0 ? rec.usiaThn : ageInfo.usia,
    kategoriUsia: ageInfo.kategori,
    responseTimeMenit: rtMin,
    statusResponse5Mnt,
    durasiTanggapScMenit,
    statusSc30Mnt,
    kategoriSc,
  };
}

// ============================================================================
// 8 INDIKATOR MUTU & ANALITIK (3 CAKUPAN + LOGIKA TDD)
// ============================================================================

export function computePonekAnalytics(
  state: PonekStateBundle,
  params: { cakupan?: PonekScopeMode; tipePeriode?: PonekPeriodeTipe; tahun?: number; bulan?: number; triwulan?: 'Q1' | 'Q2' | 'Q3' | 'Q4' }
): PonekAnalyticsResult {
  const cakupan: PonekScopeMode = params.cakupan || 'GABUNGAN';
  const tipePeriode: PonekPeriodeTipe = params.tipePeriode || 'BULANAN';
  const todayInfo = getPonekPeriodeInfo(getPonekWibToday());
  const tahun = Number(params.tahun || todayInfo.tahun);
  const bulan = Number(params.bulan || todayInfo.bulanNum);
  const periodeBulan = `${tahun}-${String(bulan).padStart(2, '0')}`;
  const triwulan: 'Q1' | 'Q2' | 'Q3' | 'Q4' =
    params.triwulan || (`Q${Math.min(4, Math.max(1, Math.ceil(bulan / 3)))}` as 'Q1' | 'Q2' | 'Q3' | 'Q4');

  const matchPeriod = (row: { tahun: number; periodeBulan: string; periodeTriwulan?: string }) => {
    if (Number(row.tahun) !== tahun) return false;
    if (tipePeriode === 'BULANAN') return row.periodeBulan === periodeBulan;
    if (tipePeriode === 'TRIWULAN') return row.periodeTriwulan === triwulan;
    return true;
  };

  const ponek = state.ponekTrx.filter(matchPeriod);
  const vk = state.vkTrx.filter(matchPeriod);
  const alatSkp = state.alatSkp.filter(matchPeriod);
  const sdmAll = state.sdmKendala;

  // 1. INM/IMU 1: Waktu Tanggap SC Emergensi Kat I <= 30 mnt (Target >= 80%)
  const scCases = ponek.filter((r) => normalizeKategoriSc(r) === 'Kategori I');
  const scOk = scCases.filter((r) => r.durasiTanggapScMenit !== null && Number(r.durasiTanggapScMenit) <= 30).length;
  const m1_scCito = evalPonekMutu(scOk, scCases.length, 80, false);

  // 2. IMU 2: Penanganan PEB / Eklamsia Sesuai SPO PONEK (Target 100%)
  const pebPonek = ponek.filter((r) => r.kasusPebEklamsia === 'Ya');
  const pebVkOnly = vk.filter((r) => !r.idPonekAsal && r.penangananPebEklamsiaVk && r.penangananPebEklamsiaVk !== 'N/A');
  let pebNum = 0;
  let pebDenum = 0;
  if (cakupan !== 'VK_BERSALIN') {
    pebDenum += pebPonek.length;
    pebNum += pebPonek.filter((r) => String(r.penangananPebSesuaiSpo).startsWith('Ya')).length;
  }
  if (cakupan !== 'IGD_PONEK') {
    const vkPebSet =
      cakupan === 'VK_BERSALIN'
        ? vk.filter((r) => r.penangananPebEklamsiaVk && r.penangananPebEklamsiaVk !== 'N/A')
        : pebVkOnly;
    pebDenum += vkPebSet.length;
    pebNum += vkPebSet.filter((r) => r.penangananPebEklamsiaVk === 'Sesuai SPO').length;
  }
  const m2_pebSpo = evalPonekMutu(pebNum, pebDenum, 100, false);

  // 3. SPM 3: Response Time IGD PONEK <= 5 mnt (Target 100%)
  const rtValid = ponek.filter((r) => r.responseTimeMenit !== null && Number.isFinite(Number(r.responseTimeMenit)));
  const rtOk = rtValid.filter((r) => Number(r.responseTimeMenit) <= 5).length;
  const rtAvg =
    rtValid.length > 0
      ? Math.round((rtValid.reduce((a, b) => a + Number(b.responseTimeMenit || 0), 0) / rtValid.length) * 10) / 10
      : null;
  const m3_respTime = evalPonekMutu(rtOk, rtValid.length, 100, false);
  m3_respTime.avgMenit = rtAvg;

  // 4. SPM 4: Kematian Ibu (Perdarahan <=1%, PEB <=30%, Sepsis <=0.2%)
  const hppCases = vk.filter((r) => r.kejadianPerdarahanHpp === 'Ya');
  const hppMati = hppCases.filter((r) => r.kondisiAkhirIbu === 'Meninggal - Perdarahan').length;
  const pebVkCases = vk.filter((r) => r.penangananPebEklamsiaVk && r.penangananPebEklamsiaVk !== 'N/A');
  const pebMati = pebVkCases.filter((r) => r.kondisiAkhirIbu === 'Meninggal - PEB/Eklamsia').length;
  const sepCases = vk.filter((r) => r.kejadianSepsisIbu === 'Ya');
  const sepMati = sepCases.filter((r) => r.kondisiAkhirIbu === 'Meninggal - Sepsis').length;
  const m4_kematianIbu = {
    perdarahan: evalPonekMutu(hppMati, hppCases.length, 1, true),
    peb: evalPonekMutu(pebMati, pebVkCases.length, 30, true),
    sepsis: evalPonekMutu(sepMati, sepCases.length, 0.2, true),
    totalMeninggal: vk.filter((r) => String(r.kondisiAkhirIbu).startsWith('Meninggal')).length,
  };

  // 5. SPM 5: SC Rate (Target <= 20%)
  const persalinanValid = vk.filter((r) => {
    const jt = String(r.jenisTindakanPersalinan || '');
    return jt && !jt.includes('Observasi') && !jt.includes('Kuretase');
  });
  const scTotal = persalinanValid.filter((r) => String(r.jenisTindakanPersalinan).includes('SC')).length;
  const m5_scRate = evalPonekMutu(scTotal, persalinanValid.length, 20, true);

  // 6. IMU 6: Kepatuhan Asuhan VK (100%) & IMD 1 Jam (>= 80%)
  const asuhanInklusi = vk.filter((r) => r.pemantauanPartograf !== 'N/A' && r.manajemenAktifKala3 !== 'N/A');
  const asuhanOk = asuhanInklusi.filter(
    (r) => r.pemantauanPartograf === 'Lengkap' && r.manajemenAktifKala3 === 'Ya' && r.pengawasanKala4_2Jam === 'Ya'
  ).length;
  const imdInklusi = vk.filter((r) => r.pelaksanaanImd1Jam === 'Ya' || r.pelaksanaanImd1Jam === 'Tidak');
  const imdOk = imdInklusi.filter((r) => r.pelaksanaanImd1Jam === 'Ya').length;
  const m6_asuhanVk = evalPonekMutu(asuhanOk, asuhanInklusi.length, 100, false);
  const m6_imd = evalPonekMutu(imdOk, imdInklusi.length, 80, false);

  // 7. SPM 7: Kompetensi Tim PONEK Terlatih (Target 100%)
  const sdmSert = sdmAll.filter((r) => r.tipeRecord === 'SDM_SERTIFIKASI_PONEK');
  const terlatih = sdmSert.length > 0 ? sdmSert.filter((r) => Number(r.nilaiAngka1) === 1).length : 17;
  const totalBidan = sdmSert.length > 0 ? sdmSert.length : 20;
  const m7_timTerlatih = evalPonekMutu(terlatih, totalBidan, 100, false);

  // 8. SPM 8: KB Pasca Salin (100%) & Kepuasan IKM (>= 80%)
  const kbInklusi = persalinanValid.filter((r) => r.pelayananKbPascaSalin && r.pelayananKbPascaSalin !== 'Tidak');
  const m8_kb = evalPonekMutu(kbInklusi.length, persalinanValid.length, 100, false);
  const kepuasanRows = sdmAll.filter((r) => r.tipeRecord === 'KEPUASAN_BULANAN' && matchPeriod(r));
  const kepNum = kepuasanRows.reduce((a, b) => a + Number(b.nilaiAngka1 || 0), 0);
  const kepDen = kepuasanRows.reduce((a, b) => a + Number(b.nilaiAngka2 || 0), 0);
  const m8_kepuasan = evalPonekMutu(kepNum, kepDen, 80, false);

  // Tren Bulanan (Jan-Des)
  const trenBulanan = PONEK_MONTH_SHORT.map((lbl, idx) => {
    const pb = `${tahun}-${String(idx + 1).padStart(2, '0')}`;
    return {
      bulan: lbl,
      periode: pb,
      ponek: state.ponekTrx.filter((r) => r.periodeBulan === pb).length,
      vk: state.vkTrx.filter((r) => r.periodeBulan === pb).length,
    };
  });

  // Triase & Disposisi PONEK
  const triasePonek = { Merah: 0, Kuning: 0, Hijau: 0 };
  const disposisiPonek: Record<string, number> = {};
  for (const r of ponek) {
    if (String(r.triasePonek).includes('MERAH')) triasePonek.Merah += 1;
    else if (String(r.triasePonek).includes('KUNING')) triasePonek.Kuning += 1;
    else triasePonek.Hijau += 1;
    const d = r.disposisiAkhir || 'Observasi PONEK';
    disposisiPonek[d] = (disposisiPonek[d] || 0) + 1;
  }

  // Jenis Persalinan & Luaran Bayi
  const jenisMap: Record<string, number> = {};
  const luaranBayi = {
    hidupBugar: 0,
    asfiksia: 0,
    stillbirth: 0,
    normalBbl: 0,
    bblr: 0,
    bblsr: 0,
    makrosomia: 0,
    totalBayi: 0,
  };
  for (const r of vk) {
    const jt = r.jenisTindakanPersalinan || 'Lainnya';
    jenisMap[jt] = (jenisMap[jt] || 0) + 1;
    const jb = Number(r.jumlahBayiLahir || 0);
    if (jb > 0) {
      luaranBayi.totalBayi += jb;
      const kl = String(r.kondisiLahirBayi || '');
      if (kl.includes('Bugar')) luaranBayi.hidupBugar += jb;
      else if (kl.includes('Asfiksia')) luaranBayi.asfiksia += jb;
      else if (kl.includes('Mati') || kl.includes('Stillbirth')) luaranBayi.stillbirth += jb;
      const kb = String(r.kategoriBbl || '');
      if (kb.includes('BBLSR')) luaranBayi.bblsr += jb;
      else if (kb.includes('BBLR')) luaranBayi.bblr += jb;
      else if (kb.includes('Makrosomia')) luaranBayi.makrosomia += jb;
      else if (kb) luaranBayi.normalBbl += jb;
    }
  }
  const jenisPersalinanVk = Object.entries(jenisMap)
    .map(([name, value]) => ({ name, value }))
    .sort((a, b) => b.value - a.value);

  // Jejaring Rujukan, Jaminan & Top 10 ICD-10
  const rujukanMap: Record<string, number> = {};
  const jaminanMap: Record<string, number> = {};
  const icdMap: Record<string, number> = {};
  const demoSrc =
    cakupan === 'VK_BERSALIN'
      ? vk
      : cakupan === 'IGD_PONEK'
        ? ponek
        : [...ponek, ...vk.filter((v) => !v.idPonekAsal)];

  for (const r of demoSrc) {
    const isVk = 'idVk' in r;
    const fk = r.namaFaskesPerujuk || r.asalRujukan || 'Datang Sendiri';
    rujukanMap[fk] = (rujukanMap[fk] || 0) + 1;
    const jm = r.jenisJaminan || 'BPJS Kesehatan';
    jaminanMap[jm] = (jaminanMap[jm] || 0) + 1;
    const diagName = isVk ? r.diagnosisPersalinan : r.diagnosisPonek;
    const icd = `${r.kodeIcd10 || '-'} - ${diagName || 'Lainnya'}`;
    icdMap[icd] = (icdMap[icd] || 0) + 1;
  }

  const topRujukan = Object.entries(rujukanMap)
    .map(([nama, jumlah]) => ({ nama, jumlah }))
    .sort((a, b) => b.jumlah - a.jumlah)
    .slice(0, 10);
  const jaminan = Object.entries(jaminanMap)
    .map(([nama, jumlah]) => ({ nama, jumlah }))
    .sort((a, b) => b.jumlah - a.jumlah);
  const topIcd10 = Object.entries(icdMap)
    .map(([diagnosis, jumlah]) => ({ diagnosis, jumlah }))
    .sort((a, b) => b.jumlah - a.jumlah)
    .slice(0, 10);

  // Kesiapan Kit Emergency & 6 SKP
  const kitDefs: Array<{ key: keyof PonekAlatSkpLog; label: string }> = [
    { key: 'cekKitMgso4Peb', label: 'Kit MgSO4 / PEB' },
    { key: 'cekKitHppPerdarahan', label: 'Kit HPP / Perdarahan' },
    { key: 'cekInfantWarmerResus', label: 'Infant Warmer & Resus' },
    { key: 'cekCtgDoppler', label: 'CTG / Fetal Doppler' },
    { key: 'cekPartusSetSteril', label: 'Partus Set Steril' },
    { key: 'cekCrashCartOksigen', label: 'Crash Cart & Oksigen' },
  ];
  const kesiapanKit = kitDefs.map(({ key, label }) => {
    const siap = alatSkp.filter((r) => r[key] === 'Siap Pakai').length;
    return {
      item: label,
      siap,
      total: alatSkp.length,
      persen: alatSkp.length > 0 ? Math.round((siap / alatSkp.length) * 1000) / 10 : null,
    };
  });

  const sumSkp = (numKey: keyof PonekAlatSkpLog, denKey: keyof PonekAlatSkpLog) => {
    const n = alatSkp.reduce((a, b) => a + Number(b[numKey] || 0), 0);
    const d = alatSkp.reduce((a, b) => a + Number(b[denKey] || 0), 0);
    return evalPonekMutu(n, d, 100, false);
  };
  const skp6 = [
    { kode: 'SKP 1', nama: 'Identifikasi Gelang Ibu & Bayi', res: sumSkp('skp1IdentifikasiIbuBayiNum', 'skp1IdentifikasiIbuBayiDenum') },
    { kode: 'SKP 2', nama: 'Komunikasi Efektif SBAR / TBAK', res: sumSkp('skp2KomunikasiNum', 'skp2KomunikasiDenum') },
    { kode: 'SKP 3', nama: 'Obat High Alert (MgSO4 / Oksitosin)', res: sumSkp('skp3HighAlertMgso4OksitosinNum', 'skp3HighAlertMgso4OksitosinDenum') },
    { kode: 'SKP 4', nama: 'Tepat Lokasi & Prosedur Persalinan / SC', res: sumSkp('skp4TepatProsedurNum', 'skp4TepatProsedurDenum') },
    { kode: 'SKP 5', nama: 'Kepatuhan Kebersihan Tangan (Hand Hygiene)', res: sumSkp('skp5HandHygieneNum', 'skp5HandHygieneDenum') },
    { kode: 'SKP 6', nama: 'Pencegahan Risiko Pasien Jatuh', res: sumSkp('skp6CegahJatuhNum', 'skp6CegahJatuhDenum') },
  ];

  const kendalaRtl = sdmAll.filter((r) => (r.tipeRecord === 'KENDALA_RTL' || r.tipeRecord === 'CODE_GREEN_DRILL') && matchPeriod(r));
  const rekapKategoriSc = buildRekapKategoriSc(ponek, vk);
  const rekapKinerjaVkPonek = buildRekapKinerjaVkPonek(ponek, vk);

  const ponekYear = state.ponekTrx.filter((r) => Number(r.tahun) === tahun);
  const vkYear = state.vkTrx.filter((r) => Number(r.tahun) === tahun);
  const pbToIdx = (pb: string) => {
    const m = Number(String(pb || '').slice(5, 7));
    return m >= 1 && m <= 12 ? m - 1 : -1;
  };
  const ponekScYearIds = new Set(
    ponekYear.filter((p) => normalizeKategoriSc(p) !== 'Tidak Ada').map((p) => p.idPonek)
  );
  const scYearItems = [
    ...ponekYear
      .map((p) => ({ pb: p.periodeBulan, k: normalizeKategoriSc(p) }))
      .filter((x) => x.k !== 'Tidak Ada'),
    ...vkYear
      .filter((v) => !(v.idPonekAsal && ponekScYearIds.has(v.idPonekAsal)))
      .map((v) => ({ pb: v.periodeBulan, k: normalizeKategoriSc(v) }))
      .filter((x) => x.k !== 'Tidak Ada'),
  ];
  const kinerjaYearItems = [
    ...ponekYear.map((p) => ({ pb: p.periodeBulan, code: classifyKinerjaVkPonek(p, 'PONEK') })),
    ...vkYear.flatMap((v) => {
      const code = classifyKinerjaVkPonek(v, 'VK');
      const items = [{ pb: v.periodeBulan, code }];
      const kb = String(v.pelayananKbPascaSalin || '').trim();
      if (code !== 'KB_PASCA_NIFAS' && kb && kb !== 'Tidak' && kb !== '-' && kb !== 'N/A') {
        items.push({ pb: v.periodeBulan, code: 'KB_PASCA_NIFAS' as PonekKinerjaVkCode });
      }
      return items;
    }),
  ];
  const demoYear =
    cakupan === 'VK_BERSALIN'
      ? vkYear
      : cakupan === 'IGD_PONEK'
        ? ponekYear
        : [...ponekYear, ...vkYear.filter((v) => !v.idPonekAsal)];

  const annualBreakdown: PonekAnnualBreakdown = {
    shift: buildAnnual12MonthMatrix(
      [
        ...ponekYear.map((p) => ({ pb: p.periodeBulan, s: p.sif })),
        ...vkYear.filter((v) => !v.idPonekAsal).map((v) => ({ pb: v.periodeBulan, s: v.sifPersalinan })),
      ],
      [...PONEK_SHIFTS],
      (x) => pbToIdx(x.pb),
      (x) => x.s || 'SIF 1 Pagi'
    ),
    triase: buildAnnual12MonthMatrix(
      ponekYear,
      ['MERAH - Resusitasi', 'KUNING - Emergensi', 'HIJAU - Non-Urgent'],
      (x) => pbToIdx(x.periodeBulan),
      (x) => {
        if (String(x.triasePonek).includes('MERAH')) return 'MERAH - Resusitasi';
        if (String(x.triasePonek).includes('KUNING')) return 'KUNING - Emergensi';
        return 'HIJAU - Non-Urgent';
      }
    ),
    persalinan: buildAnnual12MonthMatrix(
      vkYear,
      ['Partus Spontan / Normal', 'Partus dengan Penyulit / Induksi', 'Vakum / Forceps', 'Sectio Caesarea (SC) Emergensi', 'Sectio Caesarea (SC) Elektif', 'Observasi Inpartu / Belum Bersalin'],
      (x) => pbToIdx(x.periodeBulan),
      (x) => x.jenisTindakanPersalinan || 'Lainnya'
    ),
    kategoriSC: buildAnnual12MonthMatrix(
      scYearItems,
      ['Kategori I', 'Kategori II', 'Kategori III'],
      (x) => pbToIdx(x.pb),
      (x) => x.k
    ),
    kinerjaVK: buildAnnual12MonthMatrix(
      kinerjaYearItems,
      KINERJA_VK_PONEK_ITEMS.map((it) => it.label),
      (x) => pbToIdx(x.pb),
      (x) => KINERJA_VK_PONEK_ITEMS.find((it) => it.code === x.code)?.label || KINERJA_VK_PONEK_ITEMS[0].label
    ),
    asalRujukan: buildAnnual12MonthMatrix(
      demoYear,
      [...PONEK_ASAL_RUJUKAN_OPTIONS],
      (x) => pbToIdx(x.periodeBulan),
      (x) => x.asalRujukan || 'Datang Sendiri'
    ),
    jaminan: buildAnnual12MonthMatrix(
      demoYear,
      ['BPJS Kesehatan', 'Umum / Pribadi', 'Asuransi Lain / Korporasi', 'SKTM / Jampersal'],
      (x) => pbToIdx(x.periodeBulan),
      (x) => x.jenisJaminan || 'BPJS Kesehatan'
    ),
  };

  return {
    meta: {
      cakupan,
      tipePeriode,
      tahun,
      bulan,
      periodeBulan,
      triwulan,
      labelPeriode: formatPonekPeriodeLabel(tipePeriode, tahun, bulan, triwulan),
    },
    summary: {
      totalPonek: ponek.length,
      totalTransferVk: ponek.filter((r) => r.statusKunjungan === 'SELESAI_TRANSFER_VK').length,
      totalVk: vk.length,
      totalPersalinan: persalinanValid.length,
      luaranBayi,
    },
    indikator8: {
      m1_scCito,
      m2_pebSpo,
      m3_respTime,
      m4_kematianIbu,
      m5_scRate,
      m6_asuhanVk,
      m6_imd,
      m7_timTerlatih,
      m8_kb,
      m8_kepuasan,
    },
    trenBulanan,
    triasePonek,
    disposisiPonek,
    jenisPersalinanVk,
    topRujukan,
    jaminan,
    topIcd10,
    kesiapanKit,
    skp6,
    kendalaRtl,
    sdmSertifikasi: sdmSert,
    rekapKategoriSc,
    rekapKinerjaVkPonek,
    annualBreakdown,
  };
}

// ============================================================================
// HISTORY, 6 MULTI-REKAP & LOG HARIAN VALIDASI INM SC CITO
// ============================================================================

export function buildPonekLogInmSc(state: PonekStateBundle, tahun: number, bulanNum: number): PonekLogInmScRow[] {
  const daysInMonth = new Date(tahun, bulanNum, 0).getDate();
  const prefix = `${tahun}-${String(bulanNum).padStart(2, '0')}`;
  const byDate: Record<string, PonekTrxRecord[]> = {};
  for (const p of state.ponekTrx) {
    if (p.periodeBulan === prefix && normalizeKategoriSc(p) === 'Kategori I') {
      const d = p.tglDatang.slice(0, 10);
      if (!byDate[d]) byDate[d] = [];
      byDate[d].push(p);
    }
  }
  const out: PonekLogInmScRow[] = [];
  for (let day = 1; day <= daysInMonth; day += 1) {
    const dStr = `${prefix}-${String(day).padStart(2, '0')}`;
    const list = byDate[dStr] || [];
    if (list.length === 0) {
      out.push({
        tanggal: dStr,
        noRm: '-',
        namaPasien: 'Nihil',
        diagnosis: 'Tidak ada kasus SC Emergensi Kat I',
        jamT1: '-',
        jamT2: '-',
        durasiMenit: null,
        status: 'Nihil',
      });
    } else {
      for (const c of list) {
        out.push({
          tanggal: dStr,
          noRm: c.noRm,
          namaPasien: c.namaPasien,
          diagnosis: `${c.kodeIcd10 ? `${c.kodeIcd10} - ` : ''}${c.diagnosisPonek}`,
          jamT1: c.jamKeputusanScT1 || '-',
          jamT2: c.jamInsisiIbsT2 || '-',
          durasiMenit: c.durasiTanggapScMenit,
          status: c.statusSc30Mnt || 'Belum Lengkap',
        });
      }
    }
  }
  return out;
}

export function buildPonekMultiRekap(
  state: PonekStateBundle,
  filters: {
    tglMulai?: string;
    tglAkhir?: string;
    keyword?: string;
    subUnit?: PonekScopeMode;
    triase?: string;
    jaminan?: string;
    asalRujukan?: string;
    dpjp?: string;
    kasusEmergensi?: string;
    jenisPersalinan?: string;
  }
) {
  const kw = String(filters.keyword || '').toLowerCase().trim();
  const tStart = filters.tglMulai || '2000-01-01';
  const tEnd = filters.tglAkhir || '2099-12-31';

  const historyPonek = state.ponekTrx
    .filter((p) => {
      const d = p.tglDatang.slice(0, 10);
      if (d < tStart || d > tEnd) return false;
      if (filters.subUnit === 'VK_BERSALIN') return false;
      if (filters.triase && filters.triase !== 'ALL' && !p.triasePonek.includes(filters.triase)) return false;
      if (filters.jaminan && filters.jaminan !== 'ALL' && p.jenisJaminan !== filters.jaminan) return false;
      if (filters.asalRujukan && filters.asalRujukan !== 'ALL' && p.asalRujukan !== filters.asalRujukan) return false;
      if (filters.dpjp && filters.dpjp !== 'ALL' && p.dpjpObgyn !== filters.dpjp) return false;
      if (filters.kasusEmergensi === 'PEB' && p.kasusPebEklamsia !== 'Ya') return false;
      if (filters.kasusEmergensi === 'HPP' && (!p.kasusPerdarahanMaternal || p.kasusPerdarahanMaternal === 'Tidak')) return false;
      if (filters.kasusEmergensi === 'SC_CITO' && normalizeKategoriSc(p) !== 'Kategori I') return false;
      if (filters.kasusEmergensi === 'SC_KAT1' && normalizeKategoriSc(p) !== 'Kategori I') return false;
      if (filters.kasusEmergensi === 'SC_KAT2' && normalizeKategoriSc(p) !== 'Kategori II') return false;
      if (filters.kasusEmergensi === 'SC_KAT3' && normalizeKategoriSc(p) !== 'Kategori III') return false;
      if (kw) {
        const hay = `${p.idPonek} ${p.noRm} ${p.namaPasien} ${p.namaFaskesPerujuk} ${p.diagnosisPonek} ${p.kodeIcd10}`.toLowerCase();
        if (!hay.includes(kw)) return false;
      }
      return true;
    })
    .slice()
    .sort((a, b) => (a.tglDatang < b.tglDatang ? 1 : a.tglDatang > b.tglDatang ? -1 : b.idPonek.localeCompare(a.idPonek)));

  const historyVkDanBayi = state.vkTrx
    .filter((v) => {
      const d = v.tglMasukVk.slice(0, 10);
      if (d < tStart || d > tEnd) return false;
      if (filters.subUnit === 'IGD_PONEK') return false;
      if (filters.jaminan && filters.jaminan !== 'ALL' && v.jenisJaminan !== filters.jaminan) return false;
      if (filters.asalRujukan && filters.asalRujukan !== 'ALL' && v.asalRujukan !== filters.asalRujukan) return false;
      if (filters.dpjp && filters.dpjp !== 'ALL' && v.dpjpObgyn !== filters.dpjp) return false;
      if (filters.jenisPersalinan && filters.jenisPersalinan !== 'ALL' && !v.jenisTindakanPersalinan.includes(filters.jenisPersalinan)) return false;
      if (filters.kasusEmergensi === 'PEB' && v.penangananPebEklamsiaVk === 'N/A') return false;
      if (filters.kasusEmergensi === 'HPP' && v.kejadianPerdarahanHpp !== 'Ya') return false;
      if (filters.kasusEmergensi === 'SC_KAT1' && normalizeKategoriSc(v) !== 'Kategori I') return false;
      if (filters.kasusEmergensi === 'SC_KAT2' && normalizeKategoriSc(v) !== 'Kategori II') return false;
      if (filters.kasusEmergensi === 'SC_KAT3' && normalizeKategoriSc(v) !== 'Kategori III') return false;
      if (kw) {
        const hay = `${v.idVk} ${v.noRmIbu} ${v.namaIbu} ${v.namaFaskesPerujuk} ${v.diagnosisPersalinan} ${v.kodeIcd10}`.toLowerCase();
        if (!hay.includes(kw)) return false;
      }
      return true;
    })
    .slice()
    .sort((a, b) => (a.tglMasukVk < b.tglMasukVk ? 1 : a.tglMasukVk > b.tglMasukVk ? -1 : b.idVk.localeCompare(a.idVk)));

  const rekapKegawatdaruratan = {
    pebEklamsia: 0,
    perdarahan: 0,
    sepsis: 0,
    abortus: 0,
    ket: 0,
    partusMacet: 0,
    scCito: 0,
    bblr: 0,
    asfiksia: 0,
  };
  for (const p of historyPonek) {
    if (p.kasusPebEklamsia === 'Ya') rekapKegawatdaruratan.pebEklamsia += 1;
    if (p.kasusPerdarahanMaternal && p.kasusPerdarahanMaternal !== 'Tidak') rekapKegawatdaruratan.perdarahan += 1;
    if (p.kasusSepsisMaternal === 'Ya') rekapKegawatdaruratan.sepsis += 1;
    if (p.kodeIcd10.startsWith('O03') || p.diagnosisPonek.toLowerCase().includes('abortus')) rekapKegawatdaruratan.abortus += 1;
    if (p.kodeIcd10.startsWith('O00') || p.diagnosisPonek.toLowerCase().includes('ektopik')) rekapKegawatdaruratan.ket += 1;
    if (p.kodeIcd10.startsWith('O64') || p.diagnosisPonek.toLowerCase().includes('macet')) rekapKegawatdaruratan.partusMacet += 1;
    if (normalizeKategoriSc(p) === 'Kategori I') rekapKegawatdaruratan.scCito += 1;
  }
  for (const v of historyVkDanBayi) {
    if (v.kejadianPerdarahanHpp === 'Ya') rekapKegawatdaruratan.perdarahan += 1;
    if (v.kategoriBbl.includes('BBL')) rekapKegawatdaruratan.bblr += 1;
    if (v.kondisiLahirBayi.includes('Asfiksia')) rekapKegawatdaruratan.asfiksia += 1;
  }

  const rujukanMap: Record<string, { faskes: string; kategori: string; jumlahPonek: number; transferVk: number; rujukKeluar: number }> = {};
  for (const p of historyPonek) {
    const key = p.namaFaskesPerujuk || p.asalRujukan || 'Datang Sendiri';
    if (!rujukanMap[key]) {
      rujukanMap[key] = { faskes: key, kategori: p.asalRujukan, jumlahPonek: 0, transferVk: 0, rujukKeluar: 0 };
    }
    rujukanMap[key].jumlahPonek += 1;
    if (p.statusKunjungan === 'SELESAI_TRANSFER_VK') rujukanMap[key].transferVk += 1;
    if (p.statusKunjungan === 'DIRUJUK') rujukanMap[key].rujukKeluar += 1;
  }
  const rekapJejaringRujukan = Object.values(rujukanMap).sort((a, b) => b.jumlahPonek - a.jumlahPonek);

  const timMap: Record<string, { nama: string; peran: string; ponek: number; vk: number; scCito: number }> = {};
  const addTim = (nama: string, peran: string, field: 'ponek' | 'vk' | 'scCito') => {
    if (!nama) return;
    if (!timMap[nama]) timMap[nama] = { nama, peran, ponek: 0, vk: 0, scCito: 0 };
    timMap[nama][field] += 1;
  };
  for (const p of historyPonek) {
    addTim(p.dpjpObgyn, 'DPJP Sp.OG', 'ponek');
    addTim(p.dokterJagaIgd, 'Dokter Jaga', 'ponek');
    if (normalizeKategoriSc(p) === 'Kategori I') addTim(p.dpjpObgyn, 'DPJP Sp.OG', 'scCito');
  }
  for (const v of historyVkDanBayi) {
    addTim(v.dpjpObgyn, 'DPJP Sp.OG', 'vk');
    addTim(v.bidanPenolongUtama, 'Bidan Penolong', 'vk');
  }
  const rekapKinerjaTim = Object.values(timMap).sort((a, b) => b.ponek + b.vk - (a.ponek + a.vk));

  const sertifikasiPonek = state.sdmKendala.filter((s) => s.tipeRecord === 'SDM_SERTIFIKASI_PONEK');
  const pEnd = getPonekPeriodeInfo(filters.tglAkhir || getPonekWibToday());
  const logHarianInmSc = buildPonekLogInmSc(state, pEnd.tahun, pEnd.bulanNum);

  const rekapKategoriSc = buildRekapKategoriSc(historyPonek, historyVkDanBayi);
  const rekapKinerjaVkPonek = buildRekapKinerjaVkPonek(historyPonek, historyVkDanBayi);

  return {
    historyPonek,
    historyVkDanBayi,
    rekapKegawatdaruratan,
    rekapJejaringRujukan,
    rekapKinerjaTim,
    sertifikasiPonek,
    logHarianInmSc,
    rekapKategoriSc,
    rekapKinerjaVkPonek,
  };
}

export function buildPonekAutoNarasiRtl(analytics: PonekAnalyticsResult): string {
  const i8 = analytics.indikator8;
  const lines: string[] = [];
  if (i8.m1_scCito.status === 'EVALUASI') {
    lines.push(
      `Waktu Tanggap SC Emergensi <=30 menit berada di ${i8.m1_scCito.capaian}% (${i8.m1_scCito.num}/${i8.m1_scCito.denum}, target >=80%). Perlu percepatan aktivasi paralel Code Green ke Tim OK dan Anestesi.`
    );
  }
  if (i8.m3_respTime.status === 'EVALUASI') {
    lines.push(
      `Response Time IGD PONEK <=5 menit berada di ${i8.m3_respTime.capaian}% (rata-rata ${i8.m3_respTime.avgMenit ?? '-'} mnt). Perlu audit alur triase maternal di pintu utama.`
    );
  }
  if (i8.m5_scRate.status === 'EVALUASI') {
    lines.push(
      `SC Rate sebesar ${i8.m5_scRate.capaian}% (target monitoring <=20%). Lanjutkan evaluasi indikasi medis SC melalui audit maternal mingguan.`
    );
  }
  if (i8.m7_timTerlatih.status === 'EVALUASI') {
    const belum = i8.m7_timTerlatih.denum - i8.m7_timTerlatih.num;
    lines.push(
      `Kompetensi Tim PONEK Terlatih ${i8.m7_timTerlatih.capaian}% (${i8.m7_timTerlatih.num}/${i8.m7_timTerlatih.denum}). Ajukan jadwal diklat PONEK untuk ${belum} bidan tersisa.`
    );
  }
  if (lines.length === 0) {
    lines.push(
      `Pelayanan ${getPonekScopeLabel(analytics.meta.cakupan)} periode ${analytics.meta.labelPeriode} berjalan baik. Pertahankan kesiapan Kit Emergency PONEK, kepatuhan partograf, serta ketepatan tutup 3 shift.`
    );
  }
  return lines.join(' ');
}

// ============================================================================
// PMKP AUTO-SYNC & ZERO-PII PUBLIC TV PAYLOAD
// ============================================================================

export function computePonekPmkpSyncMetrics(state: PonekStateBundle, year: number, month: number): PonekPmkpSyncMetrics {
  const prefix = `${year}-${String(month).padStart(2, '0')}`;
  const ponek = state.ponekTrx.filter((p) => p.periodeBulan === prefix);
  const vk = state.vkTrx.filter((v) => v.periodeBulan === prefix);

  const scCases = ponek.filter((p) => normalizeKategoriSc(p) === 'Kategori I');
  const scOk = scCases.filter((p) => p.durasiTanggapScMenit !== null && Number(p.durasiTanggapScMenit) <= 30).length;

  const pebPonek = ponek.filter((p) => p.kasusPebEklamsia === 'Ya');
  const pebVkOnly = vk.filter((v) => !v.idPonekAsal && v.penangananPebEklamsiaVk && v.penangananPebEklamsiaVk !== 'N/A');
  const pebDen = pebPonek.length + pebVkOnly.length;
  const pebNum =
    pebPonek.filter((p) => String(p.penangananPebSesuaiSpo).startsWith('Ya')).length +
    pebVkOnly.filter((v) => v.penangananPebEklamsiaVk === 'Sesuai SPO').length;

  return {
    year,
    month,
    scCito: { numerator: scOk, denominator: scCases.length, hasData: scCases.length > 0 },
    pebSpo: { numerator: pebNum, denominator: pebDen, hasData: pebDen > 0 },
  };
}

export function computePonekPublicTvPayload(state: PonekStateBundle, tanggal?: string): PonekPublicTvPayload {
  const tgl = (tanggal || getPonekWibToday()).slice(0, 10);
  const ponekMap = new Map(state.ponekTrx.map((p) => [p.idPonek, p]));
  const vkMap = new Map(state.vkTrx.map((v) => [v.idVk, v]));

  const ponekToday = state.ponekTrx.filter((p) => p.tglDatang.slice(0, 10) === tgl || p.statusKunjungan === 'OBSERVASI');
  const activeVkSet = new Set<string>(getVkActiveStatuses());
  const vkToday = state.vkTrx.filter((v) => v.tglMasukVk.slice(0, 10) === tgl || activeVkSet.has(v.statusVk));

  const pBeds = state.beds.filter((b) => b.subUnit === 'IGD_PONEK' && b.statusAktif);
  const vBeds = state.beds.filter((b) => b.subUnit === 'VK_BERSALIN' && b.statusAktif);

  let merah = 0;
  let kuning = 0;
  let hijau = 0;
  let scCitoToday = 0;
  let rtSum = 0;
  let rtCnt = 0;
  for (const p of ponekToday) {
    if (p.triasePonek.includes('MERAH')) merah += 1;
    else if (p.triasePonek.includes('KUNING')) kuning += 1;
    else hijau += 1;
    if (normalizeKategoriSc(p) === 'Kategori I') scCitoToday += 1;
    if (p.responseTimeMenit !== null && Number.isFinite(Number(p.responseTimeMenit))) {
      rtSum += Number(p.responseTimeMenit);
      rtCnt += 1;
    }
  }

  let kalaI = 0;
  let kalaII_III = 0;
  let kalaIV = 0;
  let lahirHidupToday = 0;
  let scToday = 0;
  for (const v of vkToday) {
    if (v.statusVk === 'KALA_I') kalaI += 1;
    else if (v.statusVk === 'KALA_II_III') kalaII_III += 1;
    else if (v.statusVk === 'KALA_IV_2JAM') kalaIV += 1;
    if (v.kondisiLahirBayi.includes('Hidup')) lahirHidupToday += Number(v.jumlahBayiLahir || 1);
    if (v.jenisTindakanPersalinan.includes('SC')) scToday += 1;
  }

  return {
    updatedAt: new Date().toISOString(),
    tanggal: tgl,
    ponek: {
      totalBeds: pBeds.length,
      occupied: pBeds.filter((b) => b.statusBed === 'OCCUPIED').length,
      ready: pBeds.filter((b) => b.statusBed === 'READY').length,
      cleaning: pBeds.filter((b) => b.statusBed === 'CLEANING').length,
      maintenance: pBeds.filter((b) => b.statusBed === 'MAINTENANCE').length,
      todayCount: ponekToday.length,
      merah,
      kuning,
      hijau,
      scCitoToday,
      avgRespMenit: rtCnt > 0 ? Math.round((rtSum / rtCnt) * 10) / 10 : null,
      beds: pBeds.map((b) => {
        const pt = b.idTransaksiAktif ? ponekMap.get(b.idTransaksiAktif) : undefined;
        const triase = pt ? (pt.triasePonek.includes('MERAH') ? 'Merah' : pt.triasePonek.includes('KUNING') ? 'Kuning' : 'Hijau') : undefined;
        return {
          idBed: b.idBed,
          labelShort: b.idBed,
          kategori: b.kategoriKomplikasi,
          statusBed: b.statusBed,
          triase,
        };
      }),
    },
    vk: {
      totalBeds: vBeds.length,
      occupied: vBeds.filter((b) => b.statusBed === 'OCCUPIED').length,
      ready: vBeds.filter((b) => b.statusBed === 'READY').length,
      cleaning: vBeds.filter((b) => b.statusBed === 'CLEANING').length,
      maintenance: vBeds.filter((b) => b.statusBed === 'MAINTENANCE').length,
      todayCount: vkToday.length,
      kalaI,
      kalaII_III,
      kalaIV,
      lahirHidupToday,
      scToday,
      beds: vBeds.map((b) => {
        const pt = b.idTransaksiAktif ? vkMap.get(b.idTransaksiAktif) : undefined;
        return {
          idBed: b.idBed,
          labelShort: b.idBed,
          kategori: b.kategoriKomplikasi,
          statusBed: b.statusBed,
          statusVk: pt ? pt.statusVk : undefined,
        };
      }),
    },
  };
}

// ============================================================================
// ASUHAN KEBIDANAN (4 JENIS) & 7 POIN KINERJA VK / PONEK
// ============================================================================

export const PONEK_ASUHAN_LABELS: Record<PonekAsuhanJenis, { label: string; shortLabel: string; subtitle: string; badgeClass: string }> = {
  HAMIL: {
    label: 'Asuhan Pasien Hamil',
    shortLabel: 'Pasien Hamil',
    subtitle: 'ANC / Intranatal / Gawat Obstetri',
    badgeClass: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300',
  },
  POST_PARTUM: {
    label: 'Asuhan Post Partum',
    shortLabel: 'Post Partum',
    subtitle: 'Nifas & Pemantauan Kala IV',
    badgeClass: 'bg-blue-100 text-blue-800 dark:bg-blue-950/60 dark:text-blue-300',
  },
  BAYI_SEHAT: {
    label: 'Asuhan Bayi Sehat',
    shortLabel: 'Bayi Sehat',
    subtitle: 'Neonatus Normal & Rawat Gabung',
    badgeClass: 'bg-teal-100 text-teal-800 dark:bg-teal-950/60 dark:text-teal-300',
  },
  ABORTUS: {
    label: 'Asuhan Pasien Abortus',
    shortLabel: 'Abortus',
    subtitle: 'Stabilisasi & Pemantauan Pasca Abortus',
    badgeClass: 'bg-rose-100 text-rose-800 dark:bg-rose-950/60 dark:text-rose-300',
  },
};

export const PONEK_ASUHAN_CHECKLISTS: Record<PonekAsuhanJenis, PonekAsuhanChecklistDef[]> = {
  HAMIL: [
    { key: 'anamnesis_risiko', label: 'Anamnesis & skrining faktor risiko kehamilan' },
    { key: 'ttv_lengkap', label: 'Pemeriksaan tanda vital lengkap (TD, N, S, RR)' },
    { key: 'djj_ctg', label: 'Pemantauan DJJ / CTG & kondisi janin' },
    { key: 'leopold_vt', label: 'Pemeriksaan Leopold / VT sesuai indikasi' },
    { key: 'edukasi_bahaya', label: 'Edukasi tanda bahaya kehamilan & KIE' },
    { key: 'kolaborasi_dpjp', label: 'Kolaborasi DPJP Sp.OG / rencana tindak lanjut' },
  ],
  POST_PARTUM: [
    { key: 'perdarahan_tonus', label: 'Pemantauan perdarahan, lokia & kontraksi uterus' },
    { key: 'perawatan_luka', label: 'Evaluasi & perawatan perineum / luka SC' },
    { key: 'laktasi_bonding', label: 'Evaluasi menyusui dini, laktasi & bonding' },
    { key: 'mobilisasi_nutrisi', label: 'Mobilisasi dini, nutrisi & pemantauan BAK' },
    { key: 'terapi_nifas', label: 'Pemberian uterotonika / Fe / Vit A sesuai instruksi' },
    { key: 'edukasi_nifas', label: 'Edukasi tanda bahaya nifas & KB pasca salin' },
  ],
  BAYI_SEHAT: [
    { key: 'imd_skin', label: 'Pelaksanaan IMD & kontak kulit ibu-bayi' },
    { key: 'hangat_hipotermi', label: 'Menjaga kehangatan & pencegahan hipotermi' },
    { key: 'salep_vitk', label: 'Pemberian salep mata & injeksi Vitamin K1' },
    { key: 'hb0_indikasi', label: 'Imunisasi Hepatitis B0 sesuai indikasi' },
    { key: 'tali_pusat', label: 'Perawatan tali pusat bersih & kering' },
    { key: 'konseling_asi', label: 'Konseling ASI eksklusif & tanda bahaya neonatus' },
  ],
  ABORTUS: [
    { key: 'stabilisasi_iv', label: 'Stabilisasi hemodinamik & akses cairan IV' },
    { key: 'evaluasi_syok', label: 'Penilaian jumlah perdarahan & tanda syok' },
    { key: 'kolaborasi_evakuasi', label: 'Kolaborasi DPJP / USG / rencana medikamentosa' },
    { key: 'dukungan_psikososial', label: 'Dukungan emosional & konseling psikososial' },
    { key: 'edukasi_pasca', label: 'Edukasi tanda bahaya & pemulihan pasca abortus' },
    { key: 'konseling_kb_kontrol', label: 'Konseling KB & jadwal kontrol ulang' },
  ],
};

export const PONEK_KB_METHODS = [
  'IUD Pasca Salin',
  'Implan',
  'Suntik KB',
  'Pil KB',
  'MOW (Steril)',
  'Kondom',
  'Konseling Saja',
] as const;

export const PONEK_ABORTUS_TYPES = [
  'Abortus Imminens',
  'Abortus Insipiens',
  'Abortus Inkomplit',
  'Abortus Komplit',
  'Missed Abortion',
] as const;

export const PONEK_KINERJA_DEFS: PonekKinerjaDef[] = [
  { key: 'obs_hamil', nomor: 1, label: 'Melakukan observasi pasien hamil', shortLabel: 'Obs. Hamil', sumber: 'Asuhan Hamil & PONEK' },
  { key: 'obs_lahir_normal', nomor: 2, label: 'Melakukan observasi pasien melahirkan normal', shortLabel: 'Lahir Normal', sumber: 'Transaksi VK' },
  { key: 'obs_lahir_penyulit', nomor: 3, label: 'Melakukan observasi pasien melahirkan dengan penyulit', shortLabel: 'Lahir Penyulit', sumber: 'Transaksi VK' },
  { key: 'obs_nifas_normal', nomor: 4, label: 'Melakukan observasi pasien nifas normal', shortLabel: 'Nifas Normal', sumber: 'Asuhan Post Partum' },
  { key: 'obs_nifas_penyulit', nomor: 5, label: 'Melakukan observasi pasien nifas dengan penyulit', shortLabel: 'Nifas Penyulit', sumber: 'Asuhan Post Partum' },
  { key: 'tindakan_gawat_maternal', nomor: 6, label: 'Melakukan tindakan penanganan kegawatdaruratan maternal', shortLabel: 'Gawat Maternal', sumber: 'PONEK & Asuhan' },
  { key: 'kb_pasca_nifas', nomor: 7, label: 'Melakukan pelayanan KB pasca nifas', shortLabel: 'KB Pasca Nifas', sumber: 'Asuhan & VK' },
];

export function computeAsuhanChecklistStats(rec: Pick<PonekAsuhanRecord, 'jenisAsuhan' | 'checklist' | 'soapS' | 'soapO' | 'soapA' | 'soapP'>) {
  const defs = PONEK_ASUHAN_CHECKLISTS[rec.jenisAsuhan] || [];
  const total = defs.length;
  const checked = defs.reduce((sum, d) => sum + (rec.checklist?.[d.key] ? 1 : 0), 0);
  const pct = total > 0 ? Math.round((checked / total) * 1000) / 10 : 100;
  const soapComplete =
    Boolean(String(rec.soapS || '').trim()) &&
    Boolean(String(rec.soapO || '').trim()) &&
    Boolean(String(rec.soapA || '').trim()) &&
    Boolean(String(rec.soapP || '').trim());
  return { checked, total, pct, soapComplete };
}

export function isPonekGawatMaternal(p: PonekTrxRecord): boolean {
  const txt = `${p.kategoriKasus || ''} ${p.diagnosisPonek || ''}`.toLowerCase();
  return (
    p.kasusPebEklamsia === 'Ya' ||
    p.kasusSepsisMaternal === 'Ya' ||
    p.indikasiScCitoKat1 === 'Ya' ||
    (Boolean(p.kasusPerdarahanMaternal) && p.kasusPerdarahanMaternal !== 'Tidak') ||
    txt.includes('abortus') ||
    txt.includes('ket') ||
    txt.includes('eklamsia') ||
    txt.includes('peb') ||
    txt.includes('hpp') ||
    txt.includes('perdarahan') ||
    txt.includes('sepsis') ||
    txt.includes('partus macet')
  );
}

export function isVkPenyulit(v: VkTrxRecord): boolean {
  const jt = String(v.jenisTindakanPersalinan || '').toLowerCase();
  return (
    jt.includes('sc') ||
    jt.includes('seksio') ||
    jt.includes('penyulit') ||
    jt.includes('induksi') ||
    jt.includes('vakum') ||
    jt.includes('forsep') ||
    v.kejadianPerdarahanHpp === 'Ya' ||
    v.penangananPebEklamsiaVk === 'Sesuai SPO' ||
    v.kejadianSepsisIbu === 'Ya' ||
    String(v.kondisiLahirBayi || '').includes('Asfiksia')
  );
}

export interface PonekAsuhanPrefill {
  jenisAsuhan: PonekAsuhanJenis;
  subUnit: PonekSubUnit;
  kodeBed: string;
  noRm: string;
  namaPasien: string;
  linkedPonekId: string;
  linkedVkId: string;
  bidanPenanggungJawab: string;
  statusKondisi: PonekAsuhanKondisi;
  isGawatMaternal: 'Ya' | 'Tidak';
  shift: PonekShiftName;
  parameterKhusus?: Record<string, string>;
}

export function suggestAsuhanFromPonek(p: PonekTrxRecord): PonekAsuhanPrefill {
  const txt = `${p.kategoriKasus || ''} ${p.diagnosisPonek || ''}`.toLowerCase();
  const isAbortus = txt.includes('abortus');
  const isGawat = isPonekGawatMaternal(p);
  return {
    jenisAsuhan: isAbortus ? 'ABORTUS' : 'HAMIL',
    subUnit: 'IGD_PONEK',
    kodeBed: p.kodeBedPonek || 'PNK-01',
    noRm: p.noRm,
    namaPasien: p.namaPasien,
    linkedPonekId: p.idPonek,
    linkedVkId: p.idVkTerkait || '',
    bidanPenanggungJawab: p.petugasInput || '',
    statusKondisi: isGawat ? 'DENGAN_PENYULIT' : 'NORMAL',
    isGawatMaternal: isGawat ? 'Ya' : 'Tidak',
    shift: p.sif,
    parameterKhusus: {
      gpa: p.statusGpa || '',
      ukMgg: p.usiaKehamilanMgg ? String(p.usiaKehamilanMgg) : '',
      diagnosis: p.diagnosisPonek || '',
    },
  };
}

export function suggestAsuhanFromVk(v: VkTrxRecord, targetJenis: PonekAsuhanJenis = 'POST_PARTUM'): PonekAsuhanPrefill {
  const penyulit = isVkPenyulit(v);
  return {
    jenisAsuhan: targetJenis,
    subUnit: 'VK_BERSALIN',
    kodeBed: v.kodeBedVk || 'VK-01',
    noRm: v.noRmIbu,
    namaPasien: targetJenis === 'BAYI_SEHAT' ? `By. ${v.namaIbu}` : v.namaIbu,
    linkedPonekId: v.idPonekAsal || '',
    linkedVkId: v.idVk,
    bidanPenanggungJawab: v.bidanPenolongUtama || v.petugasInput || '',
    statusKondisi: penyulit ? 'DENGAN_PENYULIT' : 'NORMAL',
    isGawatMaternal: penyulit ? 'Ya' : 'Tidak',
    shift: v.sifPersalinan,
    parameterKhusus:
      targetJenis === 'BAYI_SEHAT'
        ? {
            beratLahir: v.beratLahirGram ? `${v.beratLahirGram}` : '',
            panjangBadan: v.panjangBadanCm ? `${v.panjangBadanCm}` : '',
            apgar: v.apgar15 || '',
            imd: v.pelaksanaanImd1Jam || 'Ya',
          }
        : {
            gpa: v.statusGpa || '',
            ukMgg: v.usiaKehamilanMgg ? String(v.usiaKehamilanMgg) : '',
            jamPascaSalin: '2',
          },
  };
}

function emptyKinerjaMap(): Record<PonekKinerjaKey, number> {
  return {
    obs_hamil: 0,
    obs_lahir_normal: 0,
    obs_lahir_penyulit: 0,
    obs_nifas_normal: 0,
    obs_nifas_penyulit: 0,
    tindakan_gawat_maternal: 0,
    kb_pasca_nifas: 0,
  };
}

export function computePonekAsuhanKinerja(
  state: PonekStateBundle,
  filters: {
    tglAwal?: string;
    tglAkhir?: string;
    cakupan?: PonekScopeMode;
    jenisAsuhan?: PonekAsuhanJenis | 'ALL';
  } = {}
): PonekAsuhanKinerjaResult {
  const cakupan = filters.cakupan || 'GABUNGAN';
  const matchDate = (ymd: string) => {
    const d = String(ymd || '').slice(0, 10);
    if (filters.tglAwal && d < filters.tglAwal) return false;
    if (filters.tglAkhir && d > filters.tglAkhir) return false;
    return true;
  };

  const allAsuhan = Array.isArray(state.asuhanKebidanan) ? state.asuhanKebidanan : [];
  const filteredAsuhan = allAsuhan
    .filter((a) => {
      if (!matchDate(a.tanggal)) return false;
      if (cakupan !== 'GABUNGAN' && a.subUnit !== cakupan) return false;
      if (filters.jenisAsuhan && filters.jenisAsuhan !== 'ALL' && a.jenisAsuhan !== filters.jenisAsuhan) return false;
      return true;
    })
    .sort((a, b) => `${b.tanggal} ${b.jam}`.localeCompare(`${a.tanggal} ${a.jam}`));

  const scopeAsuhanForKinerja = allAsuhan.filter((a) => {
    if (!matchDate(a.tanggal)) return false;
    if (cakupan !== 'GABUNGAN' && a.subUnit !== cakupan) return false;
    return true;
  });

  const ponekFiltered =
    cakupan === 'VK_BERSALIN'
      ? []
      : state.ponekTrx.filter((p) => matchDate(p.tglDatang));
  const vkFiltered =
    cakupan === 'IGD_PONEK'
      ? []
      : state.vkTrx.filter((v) => matchDate(v.tglMasukVk));

  const totals = emptyKinerjaMap();
  const byJenis: Record<PonekAsuhanJenis, number> = { HAMIL: 0, POST_PARTUM: 0, BAYI_SEHAT: 0, ABORTUS: 0 };
  const byStatus: Record<PonekAsuhanStatus, number> = { PEMANTAUAN: 0, SELESAI: 0, DIRUJUK: 0 };
  const kbMethodMap: Record<string, number> = {};

  const bidanMap: Record<
    string,
    {
      row: PonekKinerjaBidanRow;
      ckSum: number;
      ckCount: number;
      soapOk: number;
      soapTotal: number;
    }
  > = {};

  const ensureBidan = (namaRaw: string) => {
    const nama = String(namaRaw || '').trim() || 'Petugas Belum Diisi';
    if (!bidanMap[nama]) {
      bidanMap[nama] = {
        row: {
          nama,
          totalAsuhan: 0,
          hamil: 0,
          postPartum: 0,
          bayiSehat: 0,
          abortus: 0,
          checklistPct: null,
          soapLengkapPct: null,
          kinerja: emptyKinerjaMap(),
          totalKinerja: 0,
        },
        ckSum: 0,
        ckCount: 0,
        soapOk: 0,
        soapTotal: 0,
      };
    }
    return bidanMap[nama];
  };

  const addKinerja = (bidan: string, key: PonekKinerjaKey, inc = 1) => {
    totals[key] += inc;
    const entry = ensureBidan(bidan);
    entry.row.kinerja[key] += inc;
    entry.row.totalKinerja += inc;
  };

  const linkedPonekHamilOrAbortus = new Set<string>();
  const linkedPonekGawat = new Set<string>();
  const linkedVkKb = new Set<string>();

  let ckTotalPctSum = 0;
  let ckCountAll = 0;
  let soapCompleteAll = 0;

  for (const a of scopeAsuhanForKinerja) {
    byJenis[a.jenisAsuhan] += 1;
    byStatus[a.statusAsuhan] += 1;
    const stats = computeAsuhanChecklistStats(a);
    ckTotalPctSum += stats.pct;
    ckCountAll += 1;
    if (stats.soapComplete) soapCompleteAll += 1;

    const entry = ensureBidan(a.bidanPenanggungJawab);
    entry.row.totalAsuhan += 1;
    if (a.jenisAsuhan === 'HAMIL') entry.row.hamil += 1;
    else if (a.jenisAsuhan === 'POST_PARTUM') entry.row.postPartum += 1;
    else if (a.jenisAsuhan === 'BAYI_SEHAT') entry.row.bayiSehat += 1;
    else if (a.jenisAsuhan === 'ABORTUS') entry.row.abortus += 1;
    entry.ckSum += stats.pct;
    entry.ckCount += 1;
    entry.soapTotal += 1;
    if (stats.soapComplete) entry.soapOk += 1;

    if (a.jenisAsuhan === 'HAMIL') {
      addKinerja(a.bidanPenanggungJawab, 'obs_hamil');
      if (a.linkedPonekId) linkedPonekHamilOrAbortus.add(a.linkedPonekId);
      if (a.isGawatMaternal === 'Ya') {
        addKinerja(a.bidanPenanggungJawab, 'tindakan_gawat_maternal');
        if (a.linkedPonekId) linkedPonekGawat.add(a.linkedPonekId);
      }
    } else if (a.jenisAsuhan === 'POST_PARTUM') {
      addKinerja(
        a.bidanPenanggungJawab,
        a.statusKondisi === 'DENGAN_PENYULIT' ? 'obs_nifas_penyulit' : 'obs_nifas_normal'
      );
      if (a.isGawatMaternal === 'Ya') {
        addKinerja(a.bidanPenanggungJawab, 'tindakan_gawat_maternal');
        if (a.linkedPonekId) linkedPonekGawat.add(a.linkedPonekId);
      }
      if (a.kbPascaNifas === 'Ya') {
        addKinerja(a.bidanPenanggungJawab, 'kb_pasca_nifas');
        const m = String(a.metodeKb || 'Konseling Saja').trim() || 'Konseling Saja';
        kbMethodMap[m] = (kbMethodMap[m] || 0) + 1;
        if (a.linkedVkId) linkedVkKb.add(a.linkedVkId);
      }
    } else if (a.jenisAsuhan === 'ABORTUS') {
      addKinerja(a.bidanPenanggungJawab, 'tindakan_gawat_maternal');
      if (a.linkedPonekId) {
        linkedPonekHamilOrAbortus.add(a.linkedPonekId);
        linkedPonekGawat.add(a.linkedPonekId);
      }
      if (a.kbPascaNifas === 'Ya') {
        addKinerja(a.bidanPenanggungJawab, 'kb_pasca_nifas');
        const m = String(a.metodeKb || 'Konseling Saja').trim() || 'Konseling Saja';
        kbMethodMap[m] = (kbMethodMap[m] || 0) + 1;
      }
    }
  }

  // Deduplicated counts from PONEK transactions
  for (const p of ponekFiltered) {
    const gawat = isPonekGawatMaternal(p);
    if (gawat) {
      if (!linkedPonekGawat.has(p.idPonek)) {
        addKinerja(p.petugasInput, 'tindakan_gawat_maternal');
      }
    } else if (!linkedPonekHamilOrAbortus.has(p.idPonek)) {
      addKinerja(p.petugasInput, 'obs_hamil');
    }
  }

  // Counts from VK delivery transactions (distinct delivery observations + deduplicated KB)
  for (const v of vkFiltered) {
    const bidan = v.bidanPenolongUtama || v.petugasInput;
    if (isVkPenyulit(v)) {
      addKinerja(bidan, 'obs_lahir_penyulit');
    } else {
      addKinerja(bidan, 'obs_lahir_normal');
    }
    const kbVal = String(v.pelayananKbPascaSalin || '').trim();
    if (
      kbVal &&
      !['tidak', 'belum', '-', 'n/a'].includes(kbVal.toLowerCase()) &&
      !linkedVkKb.has(v.idVk)
    ) {
      addKinerja(bidan, 'kb_pasca_nifas');
      kbMethodMap[kbVal] = (kbMethodMap[kbVal] || 0) + 1;
    }
  }

  const targets = state.kinerjaTargets || {};
  const kinerjaItems: PonekKinerjaItemSummary[] = PONEK_KINERJA_DEFS.map((def) => {
    const realisasi = totals[def.key];
    const rawTarget = targets[def.key];
    const target = typeof rawTarget === 'number' && rawTarget > 0 ? rawTarget : null;
    const capaianPct = target !== null ? Math.round((realisasi / target) * 1000) / 10 : null;
    const status: PonekKinerjaItemSummary['status'] =
      target === null ? 'TDD' : realisasi >= target ? 'TERCAPAI' : 'EVALUASI';
    return {
      key: def.key,
      nomor: def.nomor,
      label: def.label,
      shortLabel: def.shortLabel,
      realisasi,
      target,
      capaianPct,
      status,
    };
  });

  const bidanRows: PonekKinerjaBidanRow[] = Object.values(bidanMap)
    .map((entry) => ({
      ...entry.row,
      checklistPct: entry.ckCount > 0 ? Math.round((entry.ckSum / entry.ckCount) * 10) / 10 : null,
      soapLengkapPct: entry.soapTotal > 0 ? Math.round((entry.soapOk / entry.soapTotal) * 1000) / 10 : null,
    }))
    .sort((a, b) => b.totalKinerja - a.totalKinerja || b.totalAsuhan - a.totalAsuhan);

  const kbByMetode = Object.entries(kbMethodMap)
    .map(([metode, count]) => ({ metode, count }))
    .sort((a, b) => b.count - a.count);

  const totalKinerja = Object.values(totals).reduce((s, n) => s + n, 0);

  return {
    totalAsuhan: scopeAsuhanForKinerja.length,
    byJenis,
    byStatus,
    avgChecklistPct: ckCountAll > 0 ? Math.round((ckTotalPctSum / ckCountAll) * 10) / 10 : null,
    soapLengkapPct: ckCountAll > 0 ? Math.round((soapCompleteAll / ckCountAll) * 1000) / 10 : null,
    kbByMetode,
    kinerjaItems,
    bidanRows,
    totalKinerja,
    filteredAsuhan,
  };
}

