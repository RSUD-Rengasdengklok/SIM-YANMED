import {
  RajalAnalyticsResult,
  RajalAnnualCategoryKey,
  RajalAnnualSeriesMatrix,
  RajalAutoSensusPreview,
  RajalDailyComplianceCell,
  RajalDailyComplianceRow,
  RajalDpjpStat,
  RajalJamBuka,
  RajalJamBukaStatus,
  RajalJenisInsiden,
  RajalMonthlyMatrixRow,
  RajalPeriodType,
  RajalPmkpSyncMetrics,
  RajalPoli,
  RajalPoliComparisonRow,
  RajalPublicTvPayload,
  RajalPublicTvPoliCard,
  RajalRefItem,
  RajalReminderItem,
  RajalSensus,
  RajalSesiPelayanan,
  RajalStateBundle,
  RajalTriwulan,
  RajalVisit,
  RajalYesNo,
  UserProfile,
} from './types';
import { MONTH_SHORTS_ID } from './unitsData';

export const RAJAL_IKP_CATEGORIES: RajalJenisInsiden[] = [
  'Tidak Cedera',
  'Kondisi Potensial Cedera',
  'Kejadian Nyaris Cedera',
  'Kejadian Tidak Cedera',
  'Kejadian Tidak Diharapkan',
  'Sentinel',
];

export const RAJAL_USIA_CATEGORIES = [
  'Balita (<5 Thn)',
  'Anak & Remaja (5-17 Thn)',
  'Dewasa (18-59 Thn)',
  'Lansia (>=60 Thn)',
] as const;

export function normalizeRajalJenisInsiden(raw: unknown): RajalJenisInsiden {
  const s = String(raw || '').trim();
  const matched = RAJAL_IKP_CATEGORIES.find((k) => k.toLowerCase() === s.toLowerCase());
  return matched || 'Tidak Cedera';
}

export function calcRajalUsiaKategori(umur: number): (typeof RAJAL_USIA_CATEGORIES)[number] {
  if (!Number.isFinite(umur) || umur < 5) return 'Balita (<5 Thn)';
  if (umur <= 17) return 'Anak & Remaja (5-17 Thn)';
  if (umur <= 59) return 'Dewasa (18-59 Thn)';
  return 'Lansia (>=60 Thn)';
}

export function getMonthsForTriwulan(triwulan: RajalTriwulan): number[] {
  if (triwulan === 'Q1') return [1, 2, 3];
  if (triwulan === 'Q2') return [4, 5, 6];
  if (triwulan === 'Q3') return [7, 8, 9];
  return [10, 11, 12];
}

export const RAJAL_DEFAULT_POLIS: RajalPoli[] = [
  {
    kodePoli: 'LOKET-RAJAL',
    namaPoli: 'Pendaftaran / Admision Rawat Jalan',
    lokasi: 'Lantai 1 · Lobby Utama',
    isKlinis: false,
    jamBukaStd: '07:00',
    jamTutupStd: '14:00',
    hariPraktik: 'Senin - Jumat',
    dpjpUtama: 'Koordinator Admision',
    kuotaHarian: 300,
    statusAktif: true,
  },
  {
    kodePoli: 'POLI-PD',
    namaPoli: 'Poliklinik Penyakit Dalam',
    lokasi: 'Lantai 1 · Sayap A',
    isKlinis: true,
    jamBukaStd: '07:30',
    jamTutupStd: '14:30',
    hariPraktik: 'Senin - Jumat',
    dpjpUtama: 'dr. Ryan Tresna Putra, Sp.PD',
    kuotaHarian: 60,
    statusAktif: true,
  },
  {
    kodePoli: 'POLI-BDH',
    namaPoli: 'Poliklinik Bedah Umum',
    lokasi: 'Lantai 1 · Sayap A',
    isKlinis: true,
    jamBukaStd: '07:30',
    jamTutupStd: '14:30',
    hariPraktik: 'Senin - Jumat',
    dpjpUtama: 'dr. Ditto Rudifar Pribadi, Sp.B',
    kuotaHarian: 45,
    statusAktif: true,
  },
  {
    kodePoli: 'POLI-ANK',
    namaPoli: 'Poliklinik Anak',
    lokasi: 'Lantai 1 · Sayap B',
    isKlinis: true,
    jamBukaStd: '07:30',
    jamTutupStd: '14:30',
    hariPraktik: 'Senin - Jumat',
    dpjpUtama: 'dr. Erick Kristianto Adityatama, Sp.A',
    kuotaHarian: 55,
    statusAktif: true,
  },
  {
    kodePoli: 'POLI-OBG',
    namaPoli: 'Poliklinik Kebidanan & Kandungan (Obgyn)',
    lokasi: 'Lantai 1 · Sayap B',
    isKlinis: true,
    jamBukaStd: '07:30',
    jamTutupStd: '14:30',
    hariPraktik: 'Senin - Jumat',
    dpjpUtama: 'dr. Yandi Jayaprana, Sp.OG',
    kuotaHarian: 50,
    statusAktif: true,
  },
  {
    kodePoli: 'POLI-SRF',
    namaPoli: 'Poliklinik Saraf / Neurologi',
    lokasi: 'Lantai 1 · Sayap C',
    isKlinis: true,
    jamBukaStd: '07:30',
    jamTutupStd: '14:30',
    hariPraktik: 'Senin - Jumat',
    dpjpUtama: 'dr. Fitriani Tri Rahayu, Sp.N',
    kuotaHarian: 40,
    statusAktif: true,
  },
  {
    kodePoli: 'POLI-GIGI',
    namaPoli: 'Poliklinik Gigi dan Mulut',
    lokasi: 'Lantai 1 · Sayap C',
    isKlinis: true,
    jamBukaStd: '07:30',
    jamTutupStd: '14:30',
    hariPraktik: 'Senin - Jumat',
    dpjpUtama: 'drg. Poli Gigi RSUD',
    kuotaHarian: 30,
    statusAktif: true,
  },
  {
    kodePoli: 'POLI-VAKSIN',
    namaPoli: 'Poliklinik Vaksin',
    lokasi: 'Lantai 1 · Wing Timur',
    isKlinis: true,
    jamBukaStd: '08:00',
    jamTutupStd: '14:00',
    hariPraktik: 'Senin - Jumat',
    dpjpUtama: 'Dokter PJ Vaksin',
    kuotaHarian: 35,
    statusAktif: true,
  },
  {
    kodePoli: 'POLI-MCU',
    namaPoli: 'Poliklinik Medical Check Up (MCU)',
    lokasi: 'Lantai 1 · Wing Timur',
    isKlinis: true,
    jamBukaStd: '08:00',
    jamTutupStd: '14:00',
    hariPraktik: 'Senin - Jumat',
    dpjpUtama: 'Dokter PJ MCU',
    kuotaHarian: 30,
    statusAktif: true,
  },
  {
    kodePoli: 'POLI-DOTS',
    namaPoli: 'Poliklinik TB DOTS',
    lokasi: 'Lantai 1 · Ruang Isolasi DOTS',
    isKlinis: true,
    jamBukaStd: '07:30',
    jamTutupStd: '14:00',
    hariPraktik: 'Senin - Jumat',
    dpjpUtama: 'Dokter Tim DOTS RSUD',
    kuotaHarian: 25,
    statusAktif: true,
  },
];

export const RAJAL_DEFAULT_REFERENCES: RajalRefItem[] = [
  // DPJP
  { id: 'RJREF-DPJP-01', kategori: 'DPJP', kode: 'DPJP-01', label: 'dr. Ryan Tresna Putra, Sp.PD', extra: 'POLI-PD', statusAktif: true },
  { id: 'RJREF-DPJP-02', kategori: 'DPJP', kode: 'DPJP-02', label: 'dr. Rury Maharani Adna, Sp.PD', extra: 'POLI-PD', statusAktif: true },
  { id: 'RJREF-DPJP-03', kategori: 'DPJP', kode: 'DPJP-03', label: 'dr. Ditto Rudifar Pribadi, Sp.B', extra: 'POLI-BDH', statusAktif: true },
  { id: 'RJREF-DPJP-04', kategori: 'DPJP', kode: 'DPJP-04', label: 'dr. Erick Kristianto Adityatama, Sp.A', extra: 'POLI-ANK', statusAktif: true },
  { id: 'RJREF-DPJP-05', kategori: 'DPJP', kode: 'DPJP-05', label: 'dr. Nia Kaniasari Definingsih, Sp.A', extra: 'POLI-ANK', statusAktif: true },
  { id: 'RJREF-DPJP-06', kategori: 'DPJP', kode: 'DPJP-06', label: 'dr. Yandi Jayaprana, Sp.OG', extra: 'POLI-OBG', statusAktif: true },
  { id: 'RJREF-DPJP-07', kategori: 'DPJP', kode: 'DPJP-07', label: 'dr. Jeffri Syahputra, Sp.OG', extra: 'POLI-OBG', statusAktif: true },
  { id: 'RJREF-DPJP-08', kategori: 'DPJP', kode: 'DPJP-08', label: 'dr. Pasca Alfajra, Sp.OG', extra: 'POLI-OBG', statusAktif: true },
  { id: 'RJREF-DPJP-09', kategori: 'DPJP', kode: 'DPJP-09', label: 'dr. Fitriani Tri Rahayu, Sp.N', extra: 'POLI-SRF', statusAktif: true },
  { id: 'RJREF-DPJP-10', kategori: 'DPJP', kode: 'DPJP-10', label: 'drg. Poli Gigi RSUD', extra: 'POLI-GIGI', statusAktif: true },
  { id: 'RJREF-DPJP-11', kategori: 'DPJP', kode: 'DPJP-11', label: 'Dokter PJ MCU / Vaksin', extra: 'POLI-MCU,POLI-VAKSIN', statusAktif: true },
  { id: 'RJREF-DPJP-12', kategori: 'DPJP', kode: 'DPJP-12', label: 'Dokter Tim DOTS RSUD', extra: 'POLI-DOTS', statusAktif: true },

  // 6 Momen Identifikasi Pasien (INM)
  { id: 'RJREF-MOM-01', kategori: 'MOMEN_ID', kode: 'MOM-01', label: 'Sebelum Pemeriksaan Pasien', extra: 'Skrining perawat/bidan & pemeriksaan dokter', statusAktif: true },
  { id: 'RJREF-MOM-02', kategori: 'MOMEN_ID', kode: 'MOM-02', label: 'Sebelum Melakukan Prosedur Diagnostik dan Terapi', extra: 'USG, EKG, tindakan gigi, rawat luka, nebulizer, MCU', statusAktif: true },
  { id: 'RJREF-MOM-03', kategori: 'MOMEN_ID', kode: 'MOM-03', label: 'Sebelum Pemberian Obat / Injeksi / Vaksinasi', extra: 'Poli Vaksin, injeksi poli, pemberian OAT DOTS', statusAktif: true },
  { id: 'RJREF-MOM-04', kategori: 'MOMEN_ID', kode: 'MOM-04', label: 'Sebelum Pengambilan Darah / Spesimen', extra: 'Sputum TB DOTS, swab, pap smear', statusAktif: true },
  { id: 'RJREF-MOM-05', kategori: 'MOMEN_ID', kode: 'MOM-05', label: 'Saat Pendaftaran / Verifikasi Admision & Penyerahan Dokumen', extra: 'Loket/APM, penyerahan SEP/SPRI/Rujukan', statusAktif: true },
  { id: 'RJREF-MOM-06', kategori: 'MOMEN_ID', kode: 'MOM-06', label: 'Sebelum Pemberian Cairan Intravena / Tindakan Khusus Poli', extra: 'Tindakan infus/terapi parenteral poli', statusAktif: true },

  // 7 Profesi Petugas
  { id: 'RJREF-PRF-01', kategori: 'PROFESI', kode: 'PRF-01', label: 'Dokter', extra: 'Medis', statusAktif: true },
  { id: 'RJREF-PRF-02', kategori: 'PROFESI', kode: 'PRF-02', label: 'Perawat', extra: 'Keperawatan', statusAktif: true },
  { id: 'RJREF-PRF-03', kategori: 'PROFESI', kode: 'PRF-03', label: 'Bidan', extra: 'Kebidanan', statusAktif: true },
  { id: 'RJREF-PRF-04', kategori: 'PROFESI', kode: 'PRF-04', label: 'Admision / Petugas Loket', extra: 'Registrasi', statusAktif: true },
  { id: 'RJREF-PRF-05', kategori: 'PROFESI', kode: 'PRF-05', label: 'Perawat Gigi', extra: 'Keperawatan Gigi', statusAktif: true },
  { id: 'RJREF-PRF-06', kategori: 'PROFESI', kode: 'PRF-06', label: 'Petugas TB DOTS', extra: 'Program DOTS', statusAktif: true },
  { id: 'RJREF-PRF-07', kategori: 'PROFESI', kode: 'PRF-07', label: 'Apoteker / Asisten', extra: 'Farmasi', statusAktif: true },

  // Jaminan
  { id: 'RJREF-JAM-01', kategori: 'JAMINAN', kode: 'JAM-01', label: 'BPJS Kesehatan', extra: 'JKN', statusAktif: true },
  { id: 'RJREF-JAM-02', kategori: 'JAMINAN', kode: 'JAM-02', label: 'UHC / Karawang Sehat', extra: 'Pemda', statusAktif: true },
  { id: 'RJREF-JAM-03', kategori: 'JAMINAN', kode: 'JAM-03', label: 'Umum', extra: 'Mandiri', statusAktif: true },
  { id: 'RJREF-JAM-04', kategori: 'JAMINAN', kode: 'JAM-04', label: 'Jasa Raharja', extra: 'KLL', statusAktif: true },
  { id: 'RJREF-JAM-05', kategori: 'JAMINAN', kode: 'JAM-05', label: 'Asuransi Swasta', extra: 'Swasta', statusAktif: true },
  { id: 'RJREF-JAM-06', kategori: 'JAMINAN', kode: 'JAM-06', label: 'Perusahaan', extra: 'Korporasi', statusAktif: true },
  { id: 'RJREF-JAM-07', kategori: 'JAMINAN', kode: 'JAM-07', label: 'Kemenkes RI', extra: 'Program', statusAktif: true },

  // Cara Daftar
  { id: 'RJREF-DFR-01', kategori: 'CARA_DAFTAR', kode: 'DFR-01', label: 'Loket / APM Mandiri', extra: 'Onsite', statusAktif: true },
  { id: 'RJREF-DFR-02', kategori: 'CARA_DAFTAR', kode: 'DFR-02', label: 'Mobile JKN', extra: 'Online BPJS', statusAktif: true },
  { id: 'RJREF-DFR-03', kategori: 'CARA_DAFTAR', kode: 'DFR-03', label: 'WhatsApp / Pendaftaran Daring', extra: 'Online RSUD', statusAktif: true },
  { id: 'RJREF-DFR-04', kategori: 'CARA_DAFTAR', kode: 'DFR-04', label: 'Rujukan Internal / IGD', extra: 'Internal', statusAktif: true },

  // Disposisi Akhir
  { id: 'RJREF-DSP-01', kategori: 'DISPOSISI', kode: 'DSP-01', label: 'Pulang (Selesai Pelayanan)', extra: 'Selesai', statusAktif: true },
  { id: 'RJREF-DSP-02', kategori: 'DISPOSISI', kode: 'DSP-02', label: 'Kontrol Ulang Poliklinik', extra: 'Kontrol', statusAktif: true },
  { id: 'RJREF-DSP-03', kategori: 'DISPOSISI', kode: 'DSP-03', label: 'Rujuk Balik (PRB ke FKTP)', extra: 'PRB', statusAktif: true },
  { id: 'RJREF-DSP-04', kategori: 'DISPOSISI', kode: 'DSP-04', label: 'Rawat Inap (SPRI)', extra: 'Ranap', statusAktif: true },
  { id: 'RJREF-DSP-05', kategori: 'DISPOSISI', kode: 'DSP-05', label: 'Alih Rawat ke IGD', extra: 'IGD', statusAktif: true },
  { id: 'RJREF-DSP-06', kategori: 'DISPOSISI', kode: 'DSP-06', label: 'Dirujuk ke RS Lain', extra: 'Rujuk', statusAktif: true },

  // Penyebab Tunggu Lama
  { id: 'RJREF-PYB-01', kategori: 'PENYEBAB_LAMA', kode: 'PYB-01', label: 'DPJP Terlambat / Ada Operasi Cito', extra: 'SDM', statusAktif: true },
  { id: 'RJREF-PYB-02', kategori: 'PENYEBAB_LAMA', kode: 'PYB-02', label: 'Lonjakan Antrean Pasien', extra: 'Kapasitas', statusAktif: true },
  { id: 'RJREF-PYB-03', kategori: 'PENYEBAB_LAMA', kode: 'PYB-03', label: 'Kendala Jaringan / SIMRS / V-Claim', extra: 'IT', statusAktif: true },
  { id: 'RJREF-PYB-04', kategori: 'PENYEBAB_LAMA', kode: 'PYB-04', label: 'Menunggu Berkas / Hasil Penunjang', extra: 'Alur', statusAktif: true },
  { id: 'RJREF-PYB-05', kategori: 'PENYEBAB_LAMA', kode: 'PYB-05', label: 'Pasien Memerlukan Tindakan Khusus', extra: 'Klinis', statusAktif: true },

  // Target Mutu
  { id: 'RJREF-TGT-01', kategori: 'TARGET_MUTU', kode: 'Target_WTRJ_Menit', label: '60', extra: 'Menit', statusAktif: true },
  { id: 'RJREF-TGT-02', kategori: 'TARGET_MUTU', kode: 'Target_WTRJ_Persen', label: '80', extra: 'Persen', statusAktif: true },
  { id: 'RJREF-TGT-03', kategori: 'TARGET_MUTU', kode: 'Target_JamBuka_Persen', label: '100', extra: 'Persen', statusAktif: true },
  { id: 'RJREF-TGT-04', kategori: 'TARGET_MUTU', kode: 'Target_Identifikasi_INM', label: '100', extra: 'Persen', statusAktif: true },
  { id: 'RJREF-TGT-05', kategori: 'TARGET_MUTU', kode: 'Target_RME_24J_Persen', label: '100', extra: 'Persen', statusAktif: true },
  { id: 'RJREF-TGT-06', kategori: 'TARGET_MUTU', kode: 'Target_Kepuasan_SPM', label: '76.61', extra: 'Indeks IKM', statusAktif: true },
  { id: 'RJREF-TGT-07', kategori: 'TARGET_MUTU', kode: 'SKP1_Identifikasi', label: '100', extra: 'Persen', statusAktif: true },
  { id: 'RJREF-TGT-08', kategori: 'TARGET_MUTU', kode: 'SKP2_Komunikasi', label: '95', extra: 'Persen', statusAktif: true },
  { id: 'RJREF-TGT-09', kategori: 'TARGET_MUTU', kode: 'SKP3_HighAlert', label: '100', extra: 'Persen', statusAktif: true },
  { id: 'RJREF-TGT-10', kategori: 'TARGET_MUTU', kode: 'SKP4_TepatProsedur', label: '100', extra: 'Persen', statusAktif: true },
  { id: 'RJREF-TGT-11', kategori: 'TARGET_MUTU', kode: 'SKP5_HandHygiene', label: '85', extra: 'Persen', statusAktif: true },
  { id: 'RJREF-TGT-12', kategori: 'TARGET_MUTU', kode: 'SKP6_Jatuh', label: '100', extra: 'Persen', statusAktif: true },

  // ICD-10 (30 Kode Resmi RSUD)
  { id: 'RJREF-ICD-01', kategori: 'ICD10', kode: 'I10', label: 'Hipertensi Esensial (Primer)', extra: 'POLI-PD', statusAktif: true },
  { id: 'RJREF-ICD-02', kategori: 'ICD10', kode: 'E11.9', label: 'Diabetes Melitus Tipe 2 Tanpa Komplikasi', extra: 'POLI-PD', statusAktif: true },
  { id: 'RJREF-ICD-03', kategori: 'ICD10', kode: 'K30', label: 'Dispepsia Fungsional', extra: 'POLI-PD', statusAktif: true },
  { id: 'RJREF-ICD-04', kategori: 'ICD10', kode: 'I25.9', label: 'Penyakit Jantung Iskemik Kronik', extra: 'POLI-PD', statusAktif: true },
  { id: 'RJREF-ICD-05', kategori: 'ICD10', kode: 'J45.9', label: 'Asma Bronkial Tidak Spesifik', extra: 'POLI-PD', statusAktif: true },
  { id: 'RJREF-ICD-06', kategori: 'ICD10', kode: 'N39.0', label: 'Infeksi Saluran Kemih (ISK)', extra: 'POLI-PD', statusAktif: true },
  { id: 'RJREF-ICD-07', kategori: 'ICD10', kode: 'J06.9', label: 'Infeksi Saluran Pernapasan Akut (ISPA)', extra: 'POLI-ANK', statusAktif: true },
  { id: 'RJREF-ICD-08', kategori: 'ICD10', kode: 'J18.9', label: 'Bronkopneumonia Tidak Spesifik', extra: 'POLI-ANK', statusAktif: true },
  { id: 'RJREF-ICD-09', kategori: 'ICD10', kode: 'A09', label: 'Gastroenteritis / Diare Akut', extra: 'POLI-ANK', statusAktif: true },
  { id: 'RJREF-ICD-10', kategori: 'ICD10', kode: 'R50.9', label: 'Febris / Demam Tidak Spesifik', extra: 'POLI-ANK', statusAktif: true },
  { id: 'RJREF-ICD-11', kategori: 'ICD10', kode: 'A15.0', label: 'Tuberkulosis Paru Terkonfirmasi Bakteriologis', extra: 'POLI-DOTS', statusAktif: true },
  { id: 'RJREF-ICD-12', kategori: 'ICD10', kode: 'A16.2', label: 'Tuberkulosis Paru Tanpa Konfirmasi Bakteriologis', extra: 'POLI-DOTS', statusAktif: true },
  { id: 'RJREF-ICD-13', kategori: 'ICD10', kode: 'Z34.9', label: 'Pengawasan Kehamilan Normal (ANC)', extra: 'POLI-OBG', statusAktif: true },
  { id: 'RJREF-ICD-14', kategori: 'ICD10', kode: 'O80', label: 'Kontrol Nifas Persalinan Normal', extra: 'POLI-OBG', statusAktif: true },
  { id: 'RJREF-ICD-15', kategori: 'ICD10', kode: 'O82', label: 'Kontrol Pasca Operasi Sesar (SC)', extra: 'POLI-OBG', statusAktif: true },
  { id: 'RJREF-ICD-16', kategori: 'ICD10', kode: 'N92.0', label: 'Menstruasi Berlebih / Menoragia', extra: 'POLI-OBG', statusAktif: true },
  { id: 'RJREF-ICD-17', kategori: 'ICD10', kode: 'K02.9', label: 'Karies Gigi Tidak Spesifik', extra: 'POLI-GIGI', statusAktif: true },
  { id: 'RJREF-ICD-18', kategori: 'ICD10', kode: 'K04.0', label: 'Pulpitis Akut / Kronik', extra: 'POLI-GIGI', statusAktif: true },
  { id: 'RJREF-ICD-19', kategori: 'ICD10', kode: 'K05.1', label: 'Gingivitis Kronik', extra: 'POLI-GIGI', statusAktif: true },
  { id: 'RJREF-ICD-20', kategori: 'ICD10', kode: 'I69.3', label: 'Sekuele Infark Serebri (Pasca Stroke)', extra: 'POLI-SRF', statusAktif: true },
  { id: 'RJREF-ICD-21', kategori: 'ICD10', kode: 'G44.2', label: 'Tension-Type Headache', extra: 'POLI-SRF', statusAktif: true },
  { id: 'RJREF-ICD-22', kategori: 'ICD10', kode: 'M54.5', label: 'Low Back Pain (Nyeri Punggung Bawah)', extra: 'POLI-SRF', statusAktif: true },
  { id: 'RJREF-ICD-23', kategori: 'ICD10', kode: 'G40.9', label: 'Epilepsi Tidak Spesifik', extra: 'POLI-SRF', statusAktif: true },
  { id: 'RJREF-ICD-24', kategori: 'ICD10', kode: 'K40.9', label: 'Hernia Inguinalis Tanpa Obstruksi', extra: 'POLI-BDH', statusAktif: true },
  { id: 'RJREF-ICD-25', kategori: 'ICD10', kode: 'L02.9', label: 'Abses Kutis / Furunkel', extra: 'POLI-BDH', statusAktif: true },
  { id: 'RJREF-ICD-26', kategori: 'ICD10', kode: 'K64.9', label: 'Hemoroid Tidak Spesifik', extra: 'POLI-BDH', statusAktif: true },
  { id: 'RJREF-ICD-27', kategori: 'ICD10', kode: 'D17.9', label: 'Lipoma Tidak Spesifik', extra: 'POLI-BDH', statusAktif: true },
  { id: 'RJREF-ICD-28', kategori: 'ICD10', kode: 'Z09.0', label: 'Kontrol Pasca Tindakan Bedah', extra: 'POLI-BDH', statusAktif: true },
  { id: 'RJREF-ICD-29', kategori: 'ICD10', kode: 'Z00.0', label: 'Pemeriksaan Kesehatan Umum (Medical Check Up)', extra: 'POLI-MCU', statusAktif: true },
  { id: 'RJREF-ICD-30', kategori: 'ICD10', kode: 'Z23', label: 'Kebutuhan Imunisasi / Vaksinasi', extra: 'POLI-VAKSIN', statusAktif: true },
];

export const RAJAL_SKP_ITEMS = [
  { code: 'SKP-1', label: 'Ketepatan Identifikasi Pasien', target: 100 },
  { code: 'SKP-2', label: 'Peningkatan Komunikasi Efektif', target: 95 },
  { code: 'SKP-3', label: 'Keamanan Obat High Alert / LASA', target: 100 },
  { code: 'SKP-4', label: 'Kepastian Tepat Pasien/Lokasi/Prosedur', target: 100 },
  { code: 'SKP-5', label: 'Kepatuhan Kebersihan Tangan', target: 85 },
  { code: 'SKP-6', label: 'Pengurangan Risiko Pasien Jatuh', target: 100 },
];

export const RAJAL_PPTX_SLIDES_OUTLINE: Array<{ slide: number; title: string; focus: string }> = [
  { slide: 1, title: 'Sampul Laporan Eksekutif Rawat Jalan', focus: 'Identitas RSUD Rengasdengklok, periode laporan, dan ruang lingkup 10 unit' },
  { slide: 2, title: 'Ringkasan Eksekutif & 4 KPI Utama', focus: 'Total kunjungan, WTRJ ≤60 mnt, kesesuaian jam buka, & identifikasi pasien' },
  { slide: 3, title: 'Tren Kunjungan Pasien Baru vs Lama (12 Bulan)', focus: 'Komposisi kunjungan bulanan dan pola beban kerja poliklinik' },
  { slide: 4, title: 'Capaian Waktu Tunggu Rawat Jalan (INM-05)', focus: 'Tren persentase ≤60 menit, rata-rata menit, & penyebab keterlambatan' },
  { slide: 5, title: 'Kesesuaian Jam Buka Poliklinik (IMU-RJ-02)', focus: 'Ketepatan jam praktik DPJP dibandingkan jadwal standar 07:30/08:00' },
  { slide: 6, title: 'Survey INM Identifikasi Pasien (INM-03)', focus: 'Kepatuhan per profesi, 6 momen identifikasi, & pemenuhan target sampel' },
  { slide: 7, title: 'Perbandingan Kinerja 9 Poliklinik', focus: 'Matriks kunjungan, WTRJ, jam buka, RME 24J, dan risiko jatuh per poli' },
  { slide: 8, title: '10 Besar Diagnosa (ICD-10) & Jaminan', focus: 'Distribusi morbiditas rawat jalan, BPJS/UHC/Umum, & kanal pendaftaran' },
  { slide: 9, title: 'Mutu Klinis: RME 24 Jam, Risiko Jatuh & Penunjang', focus: 'Kelengkapan dokumentasi, skrining jatuh, order Lab/Rad/Farmasi, & disposisi' },
  { slide: 10, title: 'Kepatuhan Sensus Harian & 6 Sasaran SKP', focus: 'Kedisiplinan tutup poli 14:00 WIB, capaian SKP 1–6, dan indeks IKM' },
  { slide: 11, title: 'Kendala Lapangan, RTL / PDSA & Tanda Tangan', focus: 'Rencana tindak lanjut prioritas, PIC, tenggat, dan pengesahan pimpinan' },
];

export const RAJAL_MENU_GUIDES: Record<
  'dashboard' | 'pelayanan' | 'riwayat' | 'identifikasi' | 'kepatuhan' | 'laporan' | 'master',
  { title: string; steps: string[]; note: string }
> = {
  dashboard: {
    title: 'Panduan Dashboard & Indikator Mutu',
    steps: [
      'Gunakan filter Periode (Bulanan, Triwulan, atau Tahunan), Tahun, dan Poliklinik untuk memperbarui KPI, matriks 3 IMU (5 baris resmi), grafik DPJP, dan laporan IKP 12 bulan.',
      'Angka WTRJ ≤60 mnt (INM-05), Jam Buka Poli (IMU-RJ-02), dan Survey Identifikasi (INM-03) otomatis disinkronkan ke Menu Mutu PMKP.',
      'Telusuri tab Rekapitulasi Tahunan 12 Bulan (9 kategori) dan pantau indikator berwarna merah/kuning untuk segera menyusun RTL/PDSA di sub-menu Kepatuhan & 6 SKP.',
    ],
    note: 'Target resmi Pedoman PMKP RSUD Rengasdengklok: WTRJ ≤60 mnt ≥80%, Jam Buka Tepat Waktu 100%, Identifikasi Pasien 100%, Zero Sentinel.',
  },
  pelayanan: {
    title: 'Panduan Pelayanan Harian & Jam Buka Poli',
    steps: [
      'Gunakan sub-tab Live 9 Poliklinik, Daftar Kunjungan, dan Log Jam Buka Dokter untuk memantau operasional harian secara fokus.',
      'Klik tombol + Pasien langsung pada kartu poliklinik untuk mencatat kunjungan dengan sesi Pagi/Siang, NIK opsional, dan status IKP (default: Tidak Cedera).',
      'Pastikan Jam Daftar dan Jam Dilayani Dokter terisi agar durasi WTRJ (menit) dan status kepatuhan dihitung otomatis.',
    ],
    note: 'Centang Eksklusi WTRJ hanya bila memenuhi kriteria pedoman. NIK bersifat rahasia dan tidak pernah ditampilkan di Layar TV Publik.',
  },
  riwayat: {
    title: 'Panduan Riwayat Pasien Rawat Jalan',
    steps: [
      'Cari pasien berdasarkan No. RM, nama, diagnosa ICD-10, atau poliklinik tujuan.',
      'Pilih salah satu kunjungan untuk membuka kartu ringkasan lintas kunjungan satu pasien (jumlah kunjungan, rata-rata WTRJ, poli terakhir).',
      'Gunakan tombol Ekspor CSV untuk mengunduh rekap yang dibutuhkan tim rekam medis atau audit mutu internal.',
    ],
    note: 'Data identitas pasien hanya dapat diakses oleh petugas yang memiliki akun resmi dan hak akses sesuai unit.',
  },
  identifikasi: {
    title: 'Panduan Survey INM Identifikasi Pasien',
    steps: [
      'Pilih rumus sampel tunggal PMKP/INM (64/20%/128) atau Slovin (e=5%) serta isi Override Populasi N bila diperlukan.',
      'Gunakan Input Observasi Batch Multi-Momen untuk mencatat beberapa momen identifikasi pada satu kunjungan pasien sekaligus.',
      'Pantau tabel 5 baris resmi, analisis komponen tidak patuh, dan rekap per Unit/Momen/Profesi; unduh CSV INM atau Form PMKP PDF kapan saja.',
    ],
    note: 'Observasi dinilai PATUH hanya jika keempat kriteria terpenuhi: Tanya Nama, Tanya Tanggal Lahir, Verbal, dan Visual.',
  },
  kepatuhan: {
    title: 'Panduan Kepatuhan Sensus, 6 SKP & Kendala RTL',
    steps: [
      'Lakukan Tutup Poli / Sensus Harian setiap selesai pelayanan (ideal ≤14:00 WIB) untuk mengisi matriks kepatuhan 31 hari otomatis.',
      'Catat log bulanan SKP 1–6, skor IKM, kondisi SDM, dan kendala operasional lengkap dengan rencana tindak lanjut (RTL/PDSA).',
      'Tandai kendala yang sudah ditangani menjadi Selesai agar progres monitoring manajemen tetap akurat.',
    ],
    note: 'Poliklinik yang belum input jam buka atau belum tutup sensus melewati pukul 14:00 WIB akan muncul pada lonceng pengingat.',
  },
  laporan: {
    title: 'Panduan Laporan PDF A4 & Presentasi PPTX 11 Slide',
    steps: [
      'Isi nama & NIP penandatangan (otomatis tersimpan di browser) dan gunakan tombol Reset Otomatis untuk menyusun narasi RTL/PDSA dari capaian periode aktif.',
      'Periksa hasil lewat Pratinjau Interaktif PDF A4 maupun Panggung Slide PPTX 1–11 sebelum mengunduh file final.',
      'Setiap pengunduhan dicatat ke riwayat laporan agar arsip pelaporan bulanan ke Direksi terdokumentasi.',
    ],
    note: 'Seluruh laporan eksekutif bersifat agregat (Zero-PII) tanpa mencantumkan nama lengkap, NIK, atau identitas pribadi pasien.',
  },
  master: {
    title: 'Panduan Master Poliklinik & Referensi',
    steps: [
      'Tambah, perbarui, atau nonaktifkan/hapus unit layanan poliklinik beserta jam buka/tutup standar, lokasi lantai, DPJP utama, dan kuota harian.',
      'Kelola referensi dropdown (DPJP, ICD-10, Jaminan, Cara Daftar, Disposisi, Penyebab Tunggu Lama) dan 12 Target Mutu termasuk SKP 1–6.',
      'Perubahan master poliklinik langsung diterapkan pada papan Live TV Rawat Jalan dan formulir input.',
    ],
    note: 'Pengubahan data master hanya tersedia untuk Super Admin, Manajemen, dan Ka. Instalasi.',
  },
};

export function getWibToday(date = new Date()): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Jakarta',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date);
  const y = parts.find((p) => p.type === 'year')?.value ?? '2026';
  const m = parts.find((p) => p.type === 'month')?.value ?? '01';
  const d = parts.find((p) => p.type === 'day')?.value ?? '01';
  return `${y}-${m}-${d}`;
}

export function getWibNowHhmm(date = new Date()): string {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Jakarta',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(date);
  const h = parts.find((p) => p.type === 'hour')?.value ?? '08';
  const m = parts.find((p) => p.type === 'minute')?.value ?? '00';
  return `${h}:${m}`;
}

export function timeToMinutes(hhmm: string | null | undefined): number | null {
  if (!hhmm) return null;
  const match = /^(\d{1,2}):(\d{2})/.exec(hhmm.trim());
  if (!match) return null;
  const hh = Number(match[1]);
  const mm = Number(match[2]);
  if (!Number.isFinite(hh) || !Number.isFinite(mm) || hh < 0 || hh > 23 || mm < 0 || mm > 59) return null;
  return hh * 60 + mm;
}

export function detectRajalSesiFromTime(hhmm: string | null | undefined): RajalSesiPelayanan {
  const m = timeToMinutes(hhmm);
  if (m === null) return 'Pagi';
  return m < 11 * 60 + 30 ? 'Pagi' : 'Siang';
}

export function computeRajalAutoSensusPreview(
  visits: RajalVisit[],
  jamBuka: RajalJamBuka[],
  sensus: RajalSensus[],
  tanggal: string,
  kodePoli: string
): RajalAutoSensusPreview {
  const allRows = visits.filter((v) => v.tanggal === tanggal && v.kodePoli === kodePoli);
  const activeRows = allRows.filter((v) => v.statusKunjungan !== 'Batal');
  const wRows = activeRows.filter((v) => !v.eksklusiWtrj && v.wtrjMenit !== null);
  const wNum = wRows.filter((v) => (v.wtrjMenit ?? 999) <= 60).length;
  const wAvg =
    wRows.length > 0
      ? Number((wRows.reduce((s, v) => s + (v.wtrjMenit ?? 0), 0) / wRows.length).toFixed(1))
      : null;
  const jb = jamBuka.find((j) => j.tanggal === tanggal && j.kodePoli === kodePoli);
  const sn = sensus.find((s) => s.tanggal === tanggal && s.kodePoli === kodePoli);

  return {
    tanggal,
    kodePoli,
    totalKunjungan: activeRows.length,
    pasienBaru: activeRows.filter((v) => v.jenisPasien === 'Baru').length,
    pasienLama: activeRows.filter((v) => v.jenisPasien === 'Lama').length,
    batal: allRows.length - activeRows.length,
    wtrjNum: wNum,
    wtrjDen: wRows.length,
    wtrjPercent: wRows.length > 0 ? Number(((wNum / wRows.length) * 100).toFixed(1)) : null,
    avgWtrjMenit: wAvg,
    rmeLengkap: activeRows.filter((v) => v.rmeLengkap24j).length,
    penunjangOrder: activeRows.filter((v) => v.penunjangLab || v.penunjangRad || v.penunjangFarmasi).length,
    jamBukaStatus: jb ? jb.status : 'Belum Input',
    jamAktual: jb ? jb.jamAktual : null,
    sensusClosed: Boolean(sn),
  };
}

export function diffMinutes(startHhmm: string, endHhmm: string): number | null {
  const s = timeToMinutes(startHhmm);
  const e = timeToMinutes(endHhmm);
  if (s === null || e === null) return null;
  return e - s;
}

export function computeWtrjMinutes(jamDaftar: string, jamDokter: string): number | null {
  const diff = diffMinutes(jamDaftar, jamDokter);
  if (diff === null || diff < 0) return null;
  return diff;
}

export function computeStatusWtrj(
  minutes: number | null,
  eksklusi: boolean
): 'Patuh (<=60m)' | 'Tidak Patuh (>60m)' | 'Eksklusi' | 'Belum Dihitung' {
  if (eksklusi) return 'Eksklusi';
  if (minutes === null) return 'Belum Dihitung';
  return minutes <= 60 ? 'Patuh (<=60m)' : 'Tidak Patuh (>60m)';
}

export function computeJamBukaMeta(
  jamStandar: string,
  jamAktual: string,
  overrideStatus?: RajalJamBukaStatus
): { selisihMenit: number; status: RajalJamBukaStatus } {
  if (overrideStatus === 'Tidak Praktik') {
    return { selisihMenit: 0, status: 'Tidak Praktik' };
  }
  const diff = diffMinutes(jamStandar, jamAktual);
  if (diff === null) {
    return { selisihMenit: 0, status: overrideStatus || 'Tepat Waktu' };
  }
  if (diff < -5) return { selisihMenit: diff, status: 'Buka Lebih Awal' };
  if (diff <= 5) return { selisihMenit: diff, status: 'Tepat Waktu' };
  return { selisihMenit: diff, status: 'Terlambat' };
}

export function computeInmSampleTarget(population: number): number {
  const n = Math.max(0, Math.round(population));
  if (n < 64) return n;
  if (n <= 319) return 64;
  if (n <= 639) return Math.ceil(n * 0.2);
  return 128;
}

export function computeSlovinSampleTarget(population: number, errorMargin = 0.05): number {
  const n = Math.max(0, Math.round(population));
  if (n <= 30) return n;
  return Math.ceil(n / (1 + n * errorMargin * errorMargin));
}

export function computeIdentifikasiPatuh(
  tanyaNama: RajalYesNo,
  tanyaTglLahir: RajalYesNo,
  verbal: RajalYesNo,
  visual: RajalYesNo
): boolean {
  return tanyaNama === 'Ya' && tanyaTglLahir === 'Ya' && verbal === 'Ya' && visual === 'Ya';
}

export function calcAgeYears(tglLahir: string, refDate = new Date()): number {
  if (!tglLahir) return 0;
  const parsed = new Date(tglLahir);
  if (Number.isNaN(parsed.getTime())) return 0;
  let age = refDate.getFullYear() - parsed.getFullYear();
  const m = refDate.getMonth() - parsed.getMonth();
  if (m < 0 || (m === 0 && refDate.getDate() < parsed.getDate())) age -= 1;
  return Math.max(0, age);
}

// =========================================================================
// RBAC & POLIKLINIK SCOPING HELPERS
// =========================================================================

export function canAccessRajalModule(user: UserProfile | null | undefined): boolean {
  if (!user) return false;
  if (
    user.role === 'SUPER_ADMIN' ||
    user.role === 'MANAJEMEN' ||
    user.role === 'KA_INSTALASI' ||
    user.role === 'MOD'
  ) {
    return true;
  }
  return user.unitCode === 'ALL' || user.unitCode === 'RJ';
}

export function canManageRajalMaster(user: UserProfile | null | undefined): boolean {
  if (!user) return false;
  return (
    user.role === 'SUPER_ADMIN' ||
    user.role === 'MANAJEMEN' ||
    user.role === 'KA_INSTALASI'
  );
}

export function canDeleteRajal(user: UserProfile | null | undefined): boolean {
  if (!user) return false;
  return (
    user.role === 'SUPER_ADMIN' ||
    user.role === 'MANAJEMEN' ||
    user.role === 'KA_INSTALASI' ||
    user.role === 'KEPALA_UNIT'
  );
}

export function canEditRajalOperational(user: UserProfile | null | undefined): boolean {
  if (!user) return false;
  return user.role !== 'MANAJEMEN';
}

export function canAccessRajalPoli(user: UserProfile | null | undefined, kodePoli: string): boolean {
  if (!user) return false;
  if (
    user.role === 'SUPER_ADMIN' ||
    user.role === 'MANAJEMEN' ||
    user.role === 'KA_INSTALASI' ||
    user.role === 'MOD' ||
    user.unitCode === 'ALL'
  ) {
    return true;
  }
  if (!user.rajalPoliScope || user.rajalPoliScope.length === 0) {
    return user.unitCode === 'RJ';
  }
  if (user.rajalPoliScope.includes('ALL')) return true;
  return user.rajalPoliScope.includes(kodePoli);
}

export function filterRajalPolisForUser(polis: RajalPoli[], user: UserProfile | null | undefined): RajalPoli[] {
  if (!user) return [];
  return polis.filter((p) => canAccessRajalPoli(user, p.kodePoli));
}

function pct(num: number, den: number): number | null {
  if (den <= 0) return null;
  return Number(((num / den) * 100).toFixed(1));
}

function parseYm(dateStr: string): { year: number; month: number; day: number } {
  const parts = (dateStr || '').split('-');
  return {
    year: Number(parts[0]) || 0,
    month: Number(parts[1]) || 0,
    day: Number(parts[2]) || 0,
  };
}

export function computeRajalAnalytics(
  state: RajalStateBundle,
  year: number,
  month: number,
  selectedPoli = 'ALL',
  periodType: RajalPeriodType = 'BULANAN',
  triwulan: RajalTriwulan = 'Q1'
): RajalAnalyticsResult {
  const activePolis = state.polis.filter((p) => p.statusAktif);
  const poliFilter = (kode: string) => selectedPoli === 'ALL' || kode === selectedPoli;
  const yearFilter = (tgl: string) => parseYm(tgl).year === year;
  const qMonths = getMonthsForTriwulan(triwulan);
  const periodFilter = (tgl: string) => {
    const ym = parseYm(tgl);
    if (ym.year !== year) return false;
    if (periodType === 'TAHUNAN') return true;
    if (periodType === 'TRIWULAN') return qMonths.includes(ym.month);
    return month === 0 || ym.month === month;
  };

  const visitsYear = state.visits.filter((v) => yearFilter(v.tanggal) && poliFilter(v.kodePoli));
  const visitsPeriod = visitsYear.filter((v) => periodFilter(v.tanggal));
  const jbYear = state.jamBuka.filter((j) => yearFilter(j.tanggal) && poliFilter(j.kodePoli));
  const jbPeriod = jbYear.filter((j) => periodFilter(j.tanggal));
  const idYear = state.identifikasi.filter((s) => yearFilter(s.tanggal) && poliFilter(s.kodePoli));
  const idPeriod = idYear.filter((s) => periodFilter(s.tanggal));
  const logsYear = state.logs.filter((l) => yearFilter(l.tanggal) && poliFilter(l.kodePoli === 'ALL' ? (selectedPoli === 'ALL' ? 'ALL' : selectedPoli) : l.kodePoli));
  const logsPeriod = logsYear.filter((l) => periodFilter(l.tanggal));

  // KPI calculations
  const nonBatalVisits = visitsPeriod.filter((v) => v.statusKunjungan !== 'Batal');
  const wtrjEligible = nonBatalVisits.filter((v) => !v.eksklusiWtrj && v.wtrjMenit !== null);
  const wtrjNum = wtrjEligible.filter((v) => (v.wtrjMenit ?? 999) <= 60).length;
  const wtrjDen = wtrjEligible.length;
  const avgWtrjMenit =
    wtrjDen > 0
      ? Number((wtrjEligible.reduce((s, v) => s + (v.wtrjMenit ?? 0), 0) / wtrjDen).toFixed(1))
      : null;

  const jbEligible = jbPeriod.filter((j) => j.status !== 'Tidak Praktik');
  const jbNum = jbEligible.filter((j) => j.status === 'Tepat Waktu' || j.status === 'Buka Lebih Awal').length;
  const jbDen = jbEligible.length;

  const idNum = idPeriod.filter((s) => s.patuh).length;
  const idDen = idPeriod.length;

  const rmeNum = nonBatalVisits.filter((v) => v.rmeLengkap24j).length;
  const rmeDen = nonBatalVisits.length;
  const jatuhNum = nonBatalVisits.filter((v) => v.asesmenRisikoJatuh).length;
  const jatuhDen = nonBatalVisits.length;
  const penunjangOrderCount = nonBatalVisits.filter((v) => v.penunjangLab || v.penunjangRad || v.penunjangFarmasi).length;
  const rujukInapCount = nonBatalVisits.filter((v) => v.disposisi.toLowerCase().includes('rawat inap')).length;
  const rujukBalikCount = nonBatalVisits.filter((v) => v.disposisi.toLowerCase().includes('rujuk balik')).length;
  const batalCount = visitsPeriod.filter((v) => v.statusKunjungan === 'Batal').length;

  // 12-month matrix
  const monthlyMatrix: RajalMonthlyMatrixRow[] = Array.from({ length: 12 }, (_, idx) => {
    const m = idx + 1;
    const mv = visitsYear.filter((v) => parseYm(v.tanggal).month === m);
    const mvActive = mv.filter((v) => v.statusKunjungan !== 'Batal');
    const mw = mvActive.filter((v) => !v.eksklusiWtrj && v.wtrjMenit !== null);
    const mwNum = mw.filter((v) => (v.wtrjMenit ?? 999) <= 60).length;
    const mjb = jbYear.filter((j) => parseYm(j.tanggal).month === m && j.status !== 'Tidak Praktik');
    const mjbNum = mjb.filter((j) => j.status === 'Tepat Waktu' || j.status === 'Buka Lebih Awal').length;
    const mid = idYear.filter((s) => parseYm(s.tanggal).month === m);
    const midNum = mid.filter((s) => s.patuh).length;
    const mLogs = logsYear.filter((l) => parseYm(l.tanggal).month === m);
    const ikmLogs = mLogs.filter((l) => l.kategori === 'IKM' && l.nilaiNumerik !== null);
    const skpLogs = mLogs.filter((l) => l.kategori === 'SKP' && l.nilaiNumerik !== null && (l.denominator ?? 0) > 0);
    const skpAvg =
      skpLogs.length > 0
        ? Number(
            (
              skpLogs.reduce((acc, l) => acc + ((l.nilaiNumerik ?? 0) / (l.denominator || 1)) * 100, 0) /
              skpLogs.length
            ).toFixed(1)
          )
        : null;
    const ikmScore =
      ikmLogs.length > 0
        ? Number((ikmLogs.reduce((acc, l) => acc + (l.nilaiNumerik ?? 0), 0) / ikmLogs.length).toFixed(1))
        : null;

    return {
      month: m,
      label: MONTH_SHORTS_ID[idx],
      kunjungan: mv.length,
      pasienBaru: mv.filter((v) => v.jenisPasien === 'Baru').length,
      pasienLama: mv.filter((v) => v.jenisPasien === 'Lama').length,
      wtrjNum: mwNum,
      wtrjDen: mw.length,
      wtrjPercent: pct(mwNum, mw.length),
      avgWtrj: mw.length > 0 ? Number((mw.reduce((s, v) => s + (v.wtrjMenit ?? 0), 0) / mw.length).toFixed(1)) : null,
      jamBukaNum: mjbNum,
      jamBukaDen: mjb.length,
      jamBukaPercent: pct(mjbNum, mjb.length),
      idNum: midNum,
      idDen: mid.length,
      idPercent: pct(midNum, mid.length),
      rmeNum: mvActive.filter((v) => v.rmeLengkap24j).length,
      rmeDen: mvActive.length,
      rmePercent: pct(mvActive.filter((v) => v.rmeLengkap24j).length, mvActive.length),
      jatuhNum: mvActive.filter((v) => v.asesmenRisikoJatuh).length,
      jatuhDen: mvActive.length,
      jatuhPercent: pct(mvActive.filter((v) => v.asesmenRisikoJatuh).length, mvActive.length),
      penunjangCount: mvActive.filter((v) => v.penunjangLab || v.penunjangRad || v.penunjangFarmasi).length,
      rujukInapCount: mvActive.filter((v) => v.disposisi.toLowerCase().includes('rawat inap')).length,
      rujukBalikCount: mvActive.filter((v) => v.disposisi.toLowerCase().includes('rujuk balik')).length,
      batalCount: mv.filter((v) => v.statusKunjungan === 'Batal').length,
      ikmScore,
      skpAvgPercent: skpAvg,
    };
  });

  // Poli comparison
  const poliComparison: RajalPoliComparisonRow[] = activePolis
    .filter((p) => p.isKlinis)
    .map((p) => {
      const pv = state.visits.filter((v) => periodFilter(v.tanggal) && v.kodePoli === p.kodePoli);
      const pvAct = pv.filter((v) => v.statusKunjungan !== 'Batal');
      const pw = pvAct.filter((v) => !v.eksklusiWtrj && v.wtrjMenit !== null);
      const pjb = state.jamBuka.filter((j) => periodFilter(j.tanggal) && j.kodePoli === p.kodePoli && j.status !== 'Tidak Praktik');
      const pid = state.identifikasi.filter((s) => periodFilter(s.tanggal) && s.kodePoli === p.kodePoli);
      const ps = state.sensus.filter((s) => periodFilter(s.tanggal) && s.kodePoli === p.kodePoli);
      return {
        kodePoli: p.kodePoli,
        namaPoli: p.namaPoli.replace('Poliklinik ', ''),
        isKlinis: p.isKlinis,
        kunjungan: pv.length,
        pasienBaru: pv.filter((v) => v.jenisPasien === 'Baru').length,
        pasienLama: pv.filter((v) => v.jenisPasien === 'Lama').length,
        wtrjPercent: pct(pw.filter((v) => (v.wtrjMenit ?? 999) <= 60).length, pw.length),
        avgWtrj: pw.length > 0 ? Number((pw.reduce((s, v) => s + (v.wtrjMenit ?? 0), 0) / pw.length).toFixed(1)) : null,
        jamBukaPercent: pct(pjb.filter((j) => j.status === 'Tepat Waktu' || j.status === 'Buka Lebih Awal').length, pjb.length),
        idPercent: pct(pid.filter((s) => s.patuh).length, pid.length),
        rmePercent: pct(pvAct.filter((v) => v.rmeLengkap24j).length, pvAct.length),
        jatuhPercent: pct(pvAct.filter((v) => v.asesmenRisikoJatuh).length, pvAct.length),
        sensusTutupCount: ps.length,
      };
    });

  // Top Diagnosa ICD-10
  const dxMap = new Map<string, { icd10: string; diagnosa: string; count: number }>();
  nonBatalVisits.forEach((v) => {
    if (!v.icd10) return;
    const prev = dxMap.get(v.icd10);
    if (prev) prev.count += 1;
    else dxMap.set(v.icd10, { icd10: v.icd10, diagnosa: v.diagnosa || v.icd10, count: 1 });
  });
  const topDiagnosa = Array.from(dxMap.values()).sort((a, b) => b.count - a.count).slice(0, 10);

  // Breakdowns
  const countBy = (arr: string[]) => {
    const map = new Map<string, number>();
    arr.forEach((k) => {
      const label = (k || '').trim();
      if (!label) return;
      map.set(label, (map.get(label) || 0) + 1);
    });
    return Array.from(map.entries())
      .map(([label, count]) => ({ label, count }))
      .sort((a, b) => b.count - a.count);
  };

  const jaminanBreakdown = countBy(nonBatalVisits.map((v) => v.jaminan));
  const caraDaftarBreakdown = countBy(nonBatalVisits.map((v) => v.caraDaftar));
  const genderBreakdown = countBy(nonBatalVisits.map((v) => (v.jk === 'P' ? 'Perempuan' : 'Laki-laki')));
  const usiaBreakdown = countBy(nonBatalVisits.map((v) => calcRajalUsiaKategori(v.umur)));
  const disposisiBreakdown = countBy(nonBatalVisits.map((v) => v.disposisi || 'Lainnya'));
  const ikpBreakdown = countBy(nonBatalVisits.map((v) => normalizeRajalJenisInsiden(v.jenisInsiden)));
  const penyebabLamaBreakdown = countBy(
    nonBatalVisits.filter((v) => (v.wtrjMenit ?? 0) > 60).map((v) => v.penyebabTungguLama || 'Belum Dicatat')
  );

  // Per-DPJP summary for active period
  const dpjpMap = new Map<
    string,
    { dpjp: string; poliSet: Set<string>; total: number; baru: number; lama: number; wtrjSum: number; wtrjDen: number; wtrjNum: number; insidenCount: number }
  >();
  nonBatalVisits.forEach((v) => {
    const name = (v.dpjp || 'Belum Ditentukan').trim() || 'Belum Ditentukan';
    const poliShort = (activePolis.find((p) => p.kodePoli === v.kodePoli)?.namaPoli || v.kodePoli).replace('Poliklinik ', '');
    let entry = dpjpMap.get(name);
    if (!entry) {
      entry = { dpjp: name, poliSet: new Set<string>(), total: 0, baru: 0, lama: 0, wtrjSum: 0, wtrjDen: 0, wtrjNum: 0, insidenCount: 0 };
      dpjpMap.set(name, entry);
    }
    entry.poliSet.add(poliShort);
    entry.total += 1;
    if (v.jenisPasien === 'Baru') entry.baru += 1;
    else entry.lama += 1;
    if (!v.eksklusiWtrj && v.wtrjMenit !== null) {
      entry.wtrjDen += 1;
      entry.wtrjSum += v.wtrjMenit;
      if (v.wtrjMenit <= 60) entry.wtrjNum += 1;
    }
    if (normalizeRajalJenisInsiden(v.jenisInsiden) !== 'Tidak Cedera') {
      entry.insidenCount += 1;
    }
  });
  const perDpjp: RajalDpjpStat[] = Array.from(dpjpMap.values())
    .map((e) => ({
      dpjp: e.dpjp,
      poli: Array.from(e.poliSet).join(', '),
      total: e.total,
      baru: e.baru,
      lama: e.lama,
      avgWtrj: e.wtrjDen > 0 ? Number((e.wtrjSum / e.wtrjDen).toFixed(1)) : null,
      wtrjPersen: pct(e.wtrjNum, e.wtrjDen),
      insidenCount: e.insidenCount,
    }))
    .sort((a, b) => b.total - a.total || a.dpjp.localeCompare(b.dpjp));

  // IKP Summary (Year + Active Period)
  const activeYearVisits = visitsYear.filter((v) => v.statusKunjungan !== 'Batal');
  let yearTotalAman = 0;
  let yearTotalInsiden = 0;
  let yearSentinel = 0;
  activeYearVisits.forEach((v) => {
    const ikp = normalizeRajalJenisInsiden(v.jenisInsiden);
    if (ikp === 'Tidak Cedera') yearTotalAman += 1;
    else {
      yearTotalInsiden += 1;
      if (ikp === 'Sentinel') yearSentinel += 1;
    }
  });
  let periodTotalAman = 0;
  let periodTotalInsiden = 0;
  let periodSentinel = 0;
  nonBatalVisits.forEach((v) => {
    const ikp = normalizeRajalJenisInsiden(v.jenisInsiden);
    if (ikp === 'Tidak Cedera') periodTotalAman += 1;
    else {
      periodTotalInsiden += 1;
      if (ikp === 'Sentinel') periodSentinel += 1;
    }
  });

  // 9-Category 12-Month Annual Series
  const buildSeries12 = (
    initialKeys: string[],
    getKey: (v: RajalStateBundle['visits'][number]) => string
  ): RajalAnnualSeriesMatrix => {
    const counts: Record<string, number[]> = {};
    const keys: string[] = [];
    const ensure = (k: string) => {
      const clean = k || 'Lainnya';
      if (!counts[clean]) {
        counts[clean] = Array(12).fill(0);
        keys.push(clean);
      }
      return counts[clean];
    };
    initialKeys.forEach((k) => ensure(k));
    activeYearVisits.forEach((v) => {
      const mIdx = parseYm(v.tanggal).month - 1;
      if (mIdx >= 0 && mIdx < 12) {
        ensure(getKey(v))[mIdx] += 1;
      }
    });
    return { keys, counts };
  };

  const poliNames = activePolis.filter((p) => p.isKlinis).map((p) => p.namaPoli.replace('Poliklinik ', ''));
  const dpjpNamesFromRef = state.references.filter((r) => r.kategori === 'DPJP' && r.statusAktif).map((r) => r.label);
  const dpjpNamesUsed = Array.from(new Set([...dpjpNamesFromRef, ...activeYearVisits.map((v) => v.dpjp || 'Belum Ditentukan')]));
  const jaminanNames = Array.from(new Set([
    ...state.references.filter((r) => r.kategori === 'JAMINAN' && r.statusAktif).map((r) => r.label),
    ...activeYearVisits.map((v) => v.jaminan),
  ]));
  const caraDaftarNames = Array.from(new Set([
    ...state.references.filter((r) => r.kategori === 'CARA_DAFTAR' && r.statusAktif).map((r) => r.label),
    ...activeYearVisits.map((v) => v.caraDaftar),
  ]));
  const disposisiNames = Array.from(new Set([
    ...state.references.filter((r) => r.kategori === 'DISPOSISI' && r.statusAktif).map((r) => r.label),
    ...activeYearVisits.map((v) => v.disposisi || 'Lainnya'),
  ]));

  const annualSeries: Record<RajalAnnualCategoryKey, RajalAnnualSeriesMatrix> = {
    poli: buildSeries12(poliNames, (v) => {
      const p = activePolis.find((x) => x.kodePoli === v.kodePoli);
      return p ? p.namaPoli.replace('Poliklinik ', '') : v.kodePoli;
    }),
    dpjp: buildSeries12(dpjpNamesUsed, (v) => (v.dpjp || 'Belum Ditentukan').trim() || 'Belum Ditentukan'),
    ikp: buildSeries12([...RAJAL_IKP_CATEGORIES], (v) => normalizeRajalJenisInsiden(v.jenisInsiden)),
    jenis: buildSeries12(['Baru', 'Lama'], (v) => (v.jenisPasien === 'Baru' ? 'Baru' : 'Lama')),
    caraDaftar: buildSeries12(caraDaftarNames, (v) => v.caraDaftar || 'Lainnya'),
    jaminan: buildSeries12(jaminanNames, (v) => v.jaminan || 'Lainnya'),
    gender: buildSeries12(['Laki-laki', 'Perempuan'], (v) => (v.jk === 'P' ? 'Perempuan' : 'Laki-laki')),
    usia: buildSeries12([...RAJAL_USIA_CATEGORIES], (v) => calcRajalUsiaKategori(v.umur)),
    disposisi: buildSeries12(disposisiNames, (v) => v.disposisi || 'Lainnya'),
  };

  // Identifikasi by unit, profesi, momen & failed components
  const idUnitMap = new Map<string, { patuh: number; total: number }>();
  const idProfMap = new Map<string, { patuh: number; total: number }>();
  const idMomMap = new Map<string, { patuh: number; total: number }>();
  const idKomponenGagal = {
    tanyaNama: 0,
    tanyaTglLahir: 0,
    verbal: 0,
    visual: 0,
    totalTidakPatuh: 0,
  };
  idPeriod.forEach((s) => {
    const uEntry = idUnitMap.get(s.kodePoli) || { patuh: 0, total: 0 };
    uEntry.total += 1;
    if (s.patuh) uEntry.patuh += 1;
    idUnitMap.set(s.kodePoli, uEntry);

    const pEntry = idProfMap.get(s.profesi) || { patuh: 0, total: 0 };
    pEntry.total += 1;
    if (s.patuh) pEntry.patuh += 1;
    idProfMap.set(s.profesi, pEntry);

    const mEntry = idMomMap.get(s.momen) || { patuh: 0, total: 0 };
    mEntry.total += 1;
    if (s.patuh) mEntry.patuh += 1;
    idMomMap.set(s.momen, mEntry);

    if (!s.patuh) {
      idKomponenGagal.totalTidakPatuh += 1;
      if (s.tanyaNama !== 'Ya') idKomponenGagal.tanyaNama += 1;
      if (s.tanyaTglLahir !== 'Ya') idKomponenGagal.tanyaTglLahir += 1;
      if (s.verbal !== 'Ya') idKomponenGagal.verbal += 1;
      if (s.visual !== 'Ya') idKomponenGagal.visual += 1;
    }
  });

  const identifikasiByUnit = Array.from(idUnitMap.entries())
    .map(([kodePoli, v]) => ({
      kodePoli,
      namaPoli: (state.polis.find((p) => p.kodePoli === kodePoli)?.namaPoli || kodePoli).replace('Poliklinik ', ''),
      patuh: v.patuh,
      total: v.total,
      percent: pct(v.patuh, v.total) ?? 0,
    }))
    .sort((a, b) => b.total - a.total);
  const identifikasiByProfesi = Array.from(idProfMap.entries())
    .map(([profesi, v]) => ({ profesi, patuh: v.patuh, total: v.total, percent: pct(v.patuh, v.total) ?? 0 }))
    .sort((a, b) => b.total - a.total);
  const identifikasiByMomen = Array.from(idMomMap.entries())
    .map(([momen, v]) => ({ momen, patuh: v.patuh, total: v.total, percent: pct(v.patuh, v.total) ?? 0 }))
    .sort((a, b) => b.total - a.total);

  // Daily 31-day compliance matrix (for selected month, or end of quarter / current month)
  const targetMonth =
    periodType === 'TRIWULAN'
      ? qMonths[0]
      : periodType === 'TAHUNAN'
        ? new Date().getMonth() + 1
        : month > 0
          ? month
          : new Date().getMonth() + 1;
  const todayWib = getWibToday();
  const daysInMonth = new Date(year, targetMonth, 0).getDate();
  const dailyCompliance: RajalDailyComplianceRow[] = activePolis
    .filter((p) => p.isKlinis && poliFilter(p.kodePoli))
    .map((p) => {
      const days: RajalDailyComplianceCell[] = [];
      let closedDays = 0;
      let totalWorkDays = 0;
      for (let d = 1; d <= daysInMonth; d++) {
        const dt = new Date(year, targetMonth - 1, d);
        const dow = dt.getDay();
        const isWeekend = dow === 0 || dow === 6;
        const dateStr = `${year}-${String(targetMonth).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
        const jb = state.jamBuka.some((j) => j.tanggal === dateStr && j.kodePoli === p.kodePoli);
        const visitCount = state.visits.filter((v) => v.tanggal === dateStr && v.kodePoli === p.kodePoli).length;
        const sensusClosed = state.sensus.some((s) => s.tanggal === dateStr && s.kodePoli === p.kodePoli);
        if (isWeekend) {
          days.push({ day: d, dateStr, jamBukaOk: jb, hasVisit: visitCount > 0, sensusClosed, visitCount, status: 'LIBUR' });
        } else if (dateStr > todayWib) {
          days.push({ day: d, dateStr, jamBukaOk: jb, hasVisit: visitCount > 0, sensusClosed, visitCount, status: 'MENDATANG' });
        } else {
          totalWorkDays += 1;
          if (sensusClosed) closedDays += 1;
          const status = sensusClosed && jb ? 'LENGKAP' : sensusClosed || jb || visitCount > 0 ? 'PARSIAL' : 'BELUM';
          days.push({ day: d, dateStr, jamBukaOk: jb, hasVisit: visitCount > 0, sensusClosed, visitCount, status });
        }
      }
      return {
        kodePoli: p.kodePoli,
        namaPoli: p.namaPoli.replace('Poliklinik ', ''),
        days,
        closedDays,
        totalWorkDays,
        compliancePercent: totalWorkDays > 0 ? pct(closedDays, totalWorkDays) ?? 0 : 0,
      };
    });

  // SKP Summary
  const skpSummary = RAJAL_SKP_ITEMS.map((item) => {
    const matched = logsPeriod.filter((l) => l.kategori === 'SKP' && l.subKategori === item.code);
    const num = matched.reduce((s, l) => s + (l.nilaiNumerik ?? 0), 0);
    const den = matched.reduce((s, l) => s + (l.denominator ?? 0), 0);
    return {
      subKategori: item.code,
      label: item.label,
      percent: pct(num, den),
      count: matched.length,
    };
  });

  const ikmPeriodLogs = logsPeriod.filter((l) => l.kategori === 'IKM' && l.nilaiNumerik !== null);
  const ikmAvg =
    ikmPeriodLogs.length > 0
      ? Number((ikmPeriodLogs.reduce((s, l) => s + (l.nilaiNumerik ?? 0), 0) / ikmPeriodLogs.length).toFixed(2))
      : null;

  return {
    year,
    month,
    periodType,
    triwulan,
    selectedPoli,
    kpi: {
      totalKunjungan: visitsPeriod.length,
      pasienBaru: visitsPeriod.filter((v) => v.jenisPasien === 'Baru').length,
      pasienLama: visitsPeriod.filter((v) => v.jenisPasien === 'Lama').length,
      wtrjPercent: pct(wtrjNum, wtrjDen),
      wtrjNum,
      wtrjDen,
      avgWtrjMenit,
      jamBukaPercent: pct(jbNum, jbDen),
      jamBukaNum: jbNum,
      jamBukaDen: jbDen,
      idPercent: pct(idNum, idDen),
      idNum,
      idDen,
      idPopulasiN: nonBatalVisits.length,
      idSampleTarget: computeInmSampleTarget(nonBatalVisits.length),
      idSampleTargetSlovin: computeSlovinSampleTarget(nonBatalVisits.length),
    },
    clinicalStrip: {
      rmeLengkapPercent: pct(rmeNum, rmeDen),
      rmeNum,
      rmeDen,
      risikoJatuhPercent: pct(jatuhNum, jatuhDen),
      jatuhNum,
      jatuhDen,
      penunjangOrderCount,
      penunjangPercent: pct(penunjangOrderCount, nonBatalVisits.length),
      rujukInapCount,
      rujukBalikCount,
      batalCount,
    },
    monthlyMatrix,
    poliComparison,
    perDpjp,
    ikpSummary: {
      yearTotalAman,
      yearTotalInsiden,
      yearSentinel,
      periodTotalAman,
      periodTotalInsiden,
      periodSentinel,
    },
    annualSeries,
    topDiagnosa,
    jaminanBreakdown,
    caraDaftarBreakdown,
    genderBreakdown,
    usiaBreakdown,
    disposisiBreakdown,
    ikpBreakdown,
    penyebabLamaBreakdown,
    identifikasiByUnit,
    identifikasiByProfesi,
    identifikasiByMomen,
    identifikasiKomponenGagal: idKomponenGagal,
    dailyCompliance,
    skpSummary,
    ikmAvg,
  };
}

export function ensureRajalStateUpgraded(bundle: RajalStateBundle): boolean {
  let changed = false;
  const oldDitto = 'dr. Ditto Ruldifar Pribadi, Sp.B';
  const newDitto = 'dr. Ditto Rudifar Pribadi, Sp.B';

  bundle.polis.forEach((p) => {
    if (p.dpjpUtama === oldDitto) {
      p.dpjpUtama = newDitto;
      changed = true;
    }
  });
  bundle.references.forEach((r) => {
    if (r.kategori === 'DPJP' && r.label === oldDitto) {
      r.label = newDitto;
      changed = true;
    }
  });
  bundle.visits.forEach((v) => {
    if (v.dpjp === oldDitto) {
      v.dpjp = newDitto;
      changed = true;
    }
  });
  bundle.jamBuka.forEach((j) => {
    if (j.dpjp === oldDitto) {
      j.dpjp = newDitto;
      changed = true;
    }
  });

  // Ensure 6 SKP target references exist while preserving Target_Kepuasan_SPM (76.61)
  const skpTargets = RAJAL_DEFAULT_REFERENCES.filter(
    (r) => r.kategori === 'TARGET_MUTU' && r.kode.startsWith('SKP')
  );
  skpTargets.forEach((t) => {
    if (!bundle.references.some((r) => r.kategori === 'TARGET_MUTU' && r.kode === t.kode)) {
      bundle.references.push({ ...t });
      changed = true;
    }
  });

  return changed;
}

export function buildRajalAutoNarasiRtl(analytics: RajalAnalyticsResult, periodLabel: string): string {
  const { kpi, clinicalStrip, ikpSummary, penyebabLamaBreakdown, identifikasiKomponenGagal } = analytics;
  const wtrjText = kpi.wtrjPercent === null ? 'belum ada data (TDD)' : `${kpi.wtrjPercent.toFixed(1)}% (target ≥80%)`;
  const jbText = kpi.jamBukaPercent === null ? 'belum ada data (TDD)' : `${kpi.jamBukaPercent.toFixed(1)}% (target 100%)`;
  const idText = kpi.idPercent === null ? 'belum ada data (TDD)' : `${kpi.idPercent.toFixed(1)}% (target 100%)`;
  const topPenyebab = penyebabLamaBreakdown[0]?.label;
  const gapParts: string[] = [];

  if (kpi.wtrjPercent !== null && kpi.wtrjPercent < 80) {
    gapParts.push(
      `optimalkan alur antrean & penjadwalan dokter untuk menekan WTRJ >60 mnt${topPenyebab ? ` (faktor utama: ${topPenyebab})` : ''}`
    );
  }
  if (kpi.jamBukaPercent !== null && kpi.jamBukaPercent < 100) {
    gapParts.push('lakukan konfirmasi jadwal DPJP lebih awal serta pengumuman perubahan jam praktik di ruang tunggu');
  }
  if (kpi.idPercent !== null && kpi.idPercent < 100) {
    const failedLabels: string[] = [];
    if (identifikasiKomponenGagal.tanyaNama > 0) failedLabels.push(`Tanya Nama (${identifikasiKomponenGagal.tanyaNama})`);
    if (identifikasiKomponenGagal.tanyaTglLahir > 0) failedLabels.push(`Tgl Lahir (${identifikasiKomponenGagal.tanyaTglLahir})`);
    if (identifikasiKomponenGagal.verbal > 0) failedLabels.push(`Verbal (${identifikasiKomponenGagal.verbal})`);
    if (identifikasiKomponenGagal.visual > 0) failedLabels.push(`Visual (${identifikasiKomponenGagal.visual})`);
    gapParts.push(
      `briefing penguatan 4 kriteria identifikasi pasien INM${failedLabels.length ? ` (fokus: ${failedLabels.join(', ')})` : ''}`
    );
  }
  if (ikpSummary.periodTotalInsiden > 0) {
    gapParts.push(`evaluasi akar masalah atas ${ikpSummary.periodTotalInsiden} laporan IKP pada periode ini (Sentinel: ${ikpSummary.periodSentinel})`);
  }

  const lines = [
    `Evaluasi Periode ${periodLabel}: Total ${kpi.totalKunjungan} kunjungan (Baru ${kpi.pasienBaru}, Lama ${kpi.pasienLama}). Capaian WTRJ ≤60 mnt ${wtrjText}, Jam Buka Poli ${jbText}, Identifikasi Pasien INM ${idText}, RME 24 Jam ${clinicalStrip.rmeLengkapPercent === null ? 'TDD' : `${clinicalStrip.rmeLengkapPercent.toFixed(1)}%`}, dan Zero Sentinel (${ikpSummary.periodSentinel} kasus).`,
    gapParts.length > 0
      ? `Rencana Tindak Lanjut (RTL / PDSA): ${gapParts.map((g, i) => `(${i + 1}) ${g}`).join('; ')}.`
      : 'Rencana Tindak Lanjut (RTL / PDSA): Seluruh indikator utama mencapai target; pertahankan disiplin monitoring jam buka, verifikasi 2 identitas pasien, dan penutupan sensus harian maksimal pukul 14:00 WIB.',
  ];
  return lines.join(' ');
}

export function computeRajalReminders(
  state: RajalStateBundle,
  todayStr = getWibToday(),
  nowHhmm = getWibNowHhmm()
): RajalReminderItem[] {
  const reminders: RajalReminderItem[] = [];
  const nowMin = timeToMinutes(nowHhmm) ?? 0;
  const clinPolis = state.polis.filter((p) => p.statusAktif && p.isKlinis);
  const { year, month } = parseYm(todayStr);

  clinPolis.forEach((p) => {
    const shortName = p.namaPoli.replace('Poliklinik ', 'Poli ');
    const hasJb = state.jamBuka.some((j) => j.tanggal === todayStr && j.kodePoli === p.kodePoli);
    const hasSensus = state.sensus.some((s) => s.tanggal === todayStr && s.kodePoli === p.kodePoli);
    const stdMin = timeToMinutes(p.jamBukaStd) ?? 450;

    if (!hasJb && nowMin >= stdMin + 15) {
      reminders.push({
        kodePoli: p.kodePoli,
        namaPoli: shortName,
        jenis: 'BELUM_JAM_BUKA',
        severity: nowMin >= 600 ? 'critical' : 'warning',
        pesan: `Jam buka aktual belum dicatat (jadwal ${p.jamBukaStd} WIB).`,
      });
    }

    if (!hasSensus && nowMin >= 14 * 60) {
      reminders.push({
        kodePoli: p.kodePoli,
        namaPoli: shortName,
        jenis: 'BELUM_TUTUP_SENSUS',
        severity: 'critical',
        pesan: 'Sensus harian / tutup poli belum dikonfirmasi melewati 14:00 WIB.',
      });
    }

    const pVisits = state.visits.filter((v) => v.tanggal === todayStr && v.kodePoli === p.kodePoli && v.statusKunjungan !== 'Batal' && !v.eksklusiWtrj && v.wtrjMenit !== null);
    if (pVisits.length >= 3) {
      const ok = pVisits.filter((v) => (v.wtrjMenit ?? 999) <= 60).length;
      const pPct = (ok / pVisits.length) * 100;
      if (pPct < 80) {
        reminders.push({
          kodePoli: p.kodePoli,
          namaPoli: shortName,
          jenis: 'WTRJ_RENDAH',
          severity: 'warning',
          pesan: `WTRJ ≤60 mnt hari ini ${pPct.toFixed(0)}% (di bawah target 80%).`,
        });
      }
    }
  });

  // Check monthly identification sample target
  const monthVisits = state.visits.filter((v) => {
    const ym = parseYm(v.tanggal);
    return ym.year === year && ym.month === month && v.statusKunjungan !== 'Batal';
  }).length;
  const monthIdCount = state.identifikasi.filter((s) => {
    const ym = parseYm(s.tanggal);
    return ym.year === year && ym.month === month;
  }).length;
  const targetSample = computeInmSampleTarget(monthVisits);
  if (targetSample > 0 && monthIdCount < targetSample) {
    reminders.push({
      kodePoli: 'ALL',
      namaPoli: 'Instalasi Rawat Jalan',
      jenis: 'IDENTIFIKASI_BELUM_CUKUP',
      severity: 'info',
      pesan: `Survey Identifikasi Pasien bulan ini ${monthIdCount}/${targetSample} observasi.`,
    });
  }

  return reminders;
}

export function computeRajalPublicTvPayload(
  state: RajalStateBundle,
  todayStr = getWibToday()
): RajalPublicTvPayload {
  const clinPolis = state.polis.filter((p) => p.statusAktif && p.isKlinis);
  const cards: RajalPublicTvPoliCard[] = clinPolis.map((p) => {
    const jb = state.jamBuka.find((j) => j.tanggal === todayStr && j.kodePoli === p.kodePoli);
    const sn = state.sensus.find((s) => s.tanggal === todayStr && s.kodePoli === p.kodePoli);
    const pv = state.visits.filter((v) => v.tanggal === todayStr && v.kodePoli === p.kodePoli && v.statusKunjungan !== 'Batal');
    const pw = pv.filter((v) => !v.eksklusiWtrj && v.wtrjMenit !== null);
    const avg = pw.length > 0 ? Number((pw.reduce((s, v) => s + (v.wtrjMenit ?? 0), 0) / pw.length).toFixed(0)) : null;
    const patuh = pw.length > 0 ? pct(pw.filter((v) => (v.wtrjMenit ?? 999) <= 60).length, pw.length) : null;

    return {
      kodePoli: p.kodePoli,
      namaPoli: p.namaPoli.replace('Poliklinik ', ''),
      lokasi: p.lokasi,
      isKlinis: p.isKlinis,
      jamBukaStd: p.jamBukaStd,
      jamTutupStd: p.jamTutupStd,
      jamAktual: jb ? jb.jamAktual : null,
      statusJamBuka: jb ? jb.status : 'Belum Input',
      statusSensus: sn ? 'Sudah Tutup' : pv.length > 0 || jb ? 'Berjalan' : 'Belum Input',
      totalKunjunganHariIni: pv.length,
      menunggu: pv.filter((v) => v.statusKunjungan === 'Menunggu' || v.statusKunjungan === 'Skrining').length,
      selesai: pv.filter((v) => v.statusKunjungan === 'Selesai').length,
      avgWtrjMenit: avg,
      patuhWtrjPercent: patuh,
    };
  });

  const todayVisits = state.visits.filter((v) => v.tanggal === todayStr && v.statusKunjungan !== 'Batal');
  const todayWtrj = todayVisits.filter((v) => !v.eksklusiWtrj && v.wtrjMenit !== null);
  const todayJb = state.jamBuka.filter((j) => j.tanggal === todayStr && j.status !== 'Tidak Praktik');

  return {
    updatedAt: new Date().toISOString(),
    tanggal: todayStr,
    totalKunjunganHariIni: todayVisits.length,
    avgWtrjMenit:
      todayWtrj.length > 0
        ? Number((todayWtrj.reduce((s, v) => s + (v.wtrjMenit ?? 0), 0) / todayWtrj.length).toFixed(0))
        : null,
    patuhWtrjPercent: pct(todayWtrj.filter((v) => (v.wtrjMenit ?? 999) <= 60).length, todayWtrj.length),
    jamBukaTepatPercent: pct(
      todayJb.filter((j) => j.status === 'Tepat Waktu' || j.status === 'Buka Lebih Awal').length,
      todayJb.length
    ),
    poliTutupCount: cards.filter((c) => c.statusSensus === 'Sudah Tutup').length,
    poliKlinisTotal: clinPolis.length,
    polis: cards,
  };
}

export function computeRajalPmkpSyncMetrics(
  state: RajalStateBundle,
  year: number,
  month: number
): RajalPmkpSyncMetrics {
  const matchMonth = (tgl: string) => {
    const ym = parseYm(tgl);
    return ym.year === year && ym.month === month;
  };

  const wVisits = state.visits.filter(
    (v) => matchMonth(v.tanggal) && v.statusKunjungan !== 'Batal' && !v.eksklusiWtrj && v.wtrjMenit !== null
  );
  const wNum = wVisits.filter((v) => (v.wtrjMenit ?? 999) <= 60).length;

  const jbLogs = state.jamBuka.filter((j) => matchMonth(j.tanggal) && j.status !== 'Tidak Praktik');
  const jbNum = jbLogs.filter((j) => j.status === 'Tepat Waktu' || j.status === 'Buka Lebih Awal').length;

  const idLogs = state.identifikasi.filter((s) => matchMonth(s.tanggal));
  const idNum = idLogs.filter((s) => s.patuh).length;

  return {
    year,
    month,
    wtrj: { numerator: wNum, denominator: wVisits.length, hasData: wVisits.length > 0 },
    jamBuka: { numerator: jbNum, denominator: jbLogs.length, hasData: jbLogs.length > 0 },
    identifikasi: { numerator: idNum, denominator: idLogs.length, hasData: idLogs.length > 0 },
  };
}
