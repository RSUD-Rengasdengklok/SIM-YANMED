export type PmkpCategory = 'INM' | 'IMP_RS' | 'IMU';

export type PmkpTargetOperator = '>=' | '<=' | '<' | '=';

export type PmkpUnitMeasure = 'PERCENT' | 'INDEX';

export type PmkpPeriodicity = 'MONTHLY' | 'SEMESTER';

export type PmkpDataMode = 'AUTO_HYBRID' | 'MANUAL';

export type PmkpValidationStatus =
  | 'BELUM_INPUT'
  | 'DRAFT_UNIT'
  | 'MENUNGGU_KARU'
  | 'MENUNGGU_PMKP'
  | 'VALID'
  | 'VALID_DENGAN_CATATAN'
  | 'TIDAK_VALID';

export type PmkpPdsaDecision = 'BELUM' | 'ADOPSI' | 'ADAPTASI' | 'ABANDON';

export type IkpJenis = 'KPC' | 'KNC' | 'KTC' | 'KTD' | 'SENTINEL';

export type IkpRiskBand = 'BIRU' | 'HIJAU' | 'KUNING' | 'MERAH';

export type IkpInvestigationStatus =
  | 'DILAPORKAN'
  | 'INVESTIGASI_SEDERHANA'
  | 'PROSES_RCA'
  | 'SELESAI';

export type AhrqCategoryLevel = 'STRENGTH' | 'NEUTRAL' | 'WEAKNESS';

export interface PmkpUnitDef {
  code: string;
  name: string;
  shortName: string;
  isPmkpOnly: boolean;
  mappedHospitalUnitCode?: string;
}

export interface PmkpIndicatorProfile {
  dasarPemikiran: string;
  dimensiMutu: string;
  tujuan: string;
  definisiOperasional: string;
  jenisIndikator: string;
  numeratorDesc: string;
  denominatorDesc: string;
  kriteriaInklusi: string;
  kriteriaEksklusi: string;
  formulaText: string;
  metodePengumpulan: string;
  sumberData: string;
  instrumen: string;
  besarSampel: string;
  caraSampling: string;
  frekuensiAnalisis: string;
  penanggungJawab: string;
}

export interface PmkpIndicatorDef {
  id: string;
  code: string;
  order: number;
  category: PmkpCategory;
  subCategory?: string;
  unitCode: string;
  unitLabel: string;
  title: string;
  shortTitle: string;
  targetValue: number;
  targetOperator: PmkpTargetOperator;
  targetDisplay: string;
  unitMeasure: PmkpUnitMeasure;
  periodicity: PmkpPeriodicity;
  dataMode: PmkpDataMode;
  autoSourceNote?: string;
  linkedIndicatorIds?: string[];
  profile: PmkpIndicatorProfile;
}

export interface PmkpPdsaRecord {
  plan?: string;
  doAction?: string;
  baselineValue?: number | null;
  postValue?: number | null;
  studyAnalysis?: string;
  decision: PmkpPdsaDecision;
  actNote?: string;
  updatedAt?: string;
  updatedBy?: string;
}

export interface PmkpMonthlyEntry {
  id: string;
  indicatorId: string;
  month: string; // YYYY-MM
  useManualOverride: boolean;
  isZeroConfirmed: boolean;
  numerator: number | null;
  denominator: number | null;
  indexScore: number | null;
  evidenceNote: string;
  validationStatus: PmkpValidationStatus;
  picSubmittedAt?: string;
  picSubmittedBy?: string;
  karuVerifiedAt?: string;
  karuVerifiedBy?: string;
  karuNote?: string;
  pmkpValidatedAt?: string;
  pmkpValidatedBy?: string;
  pmkpValidationNote?: string;
  pdsa?: PmkpPdsaRecord;
  updatedAt: string;
  updatedBy: string;
}

export interface PmkpIkpReport {
  id: string;
  reportNumber: string;
  incidentDate: string; // YYYY-MM-DD
  incidentTime: string; // HH:mm
  reportedAt: string; // ISO string
  patientDeidentified: boolean;
  patientName: string;
  medicalRecordNumber: string;
  patientAge: string;
  patientGender: 'Laki-laki' | 'Perempuan' | 'Tidak Diketahui';
  payerType: 'Umum' | 'BPJS' | 'Asuransi Lain';
  unitCode: string;
  unitName: string;
  incidentTitle: string;
  chronology: string;
  jenisInsiden: IkpJenis;
  firstReporterRole: string;
  affectedTarget: 'Pasien' | 'Keluarga' | 'Karyawan' | 'Pengunjung';
  outcomeSeverity: 'Tidak ada cedera' | 'Cedera Ringan' | 'Cedera Sedang' | 'Cedera Berat / Meninggal';
  immediateAction: string;
  actionProvider: string;
  dampakScore: number; // 1-5
  probabilitasScore: number; // 1-5
  riskBand: IkpRiskBand;
  slaDays: number;
  investigationType: 'Investigasi Sederhana' | 'RCA (Root Cause Analysis)';
  investigationPic: string;
  investigationStatus: IkpInvestigationStatus;
  rootCauseSummary: string;
  capaRecommendation: string;
  completedAt?: string;
  createdBy: string;
  updatedAt: string;
}

export interface PmkpCultureSurveyResponse {
  id: string;
  submittedAt: string;
  periodYear: number;
  unitUtama: string;
  masaKerja: string;
  profesi: string;
  profesiLainnya?: string;
  answers: Record<string, number>; // A1..A10, B1..B4, C1..C5, D1..D3, E1..E6 (1..5)
}

export interface PmkpStateBundle {
  entries: Record<string, PmkpMonthlyEntry>; // key: `${month}__${indicatorId}`
  ikpReports: PmkpIkpReport[];
  cultureSurveys: PmkpCultureSurveyResponse[];
}

export interface PmkpAutoMetric {
  numerator: number;
  denominator: number;
  indexScore?: number | null;
  sourceDetail: string;
  hasLiveSignal: boolean;
}

export interface PmkpComputedIndicator {
  def: PmkpIndicatorDef;
  month: string;
  autoMetric: PmkpAutoMetric;
  entry: PmkpMonthlyEntry | null;
  effectiveSource: 'AUTO' | 'MANUAL' | 'NONE';
  numerator: number | null;
  denominator: number | null;
  achievedValue: number | null;
  isZeroConfirmed: boolean;
  meetsTarget: boolean | null;
  validationStatus: PmkpValidationStatus;
  pdsaDecision: PmkpPdsaDecision;
  trend12Months: Array<{
    month: string;
    label: string;
    value: number | null;
    meetsTarget: boolean | null;
    validationStatus: PmkpValidationStatus;
  }>;
}

export const PMKP_GOVERNANCE = {
  documentTitle: 'Pedoman Peningkatan Mutu dan Keselamatan Pasien (PMKP) RSUD Rengasdengklok Tahun 2025',
  documentNumber: '800.1.10.2/42/RSUD-Rdk/XI/2025',
  effectiveDate: '24 Desember 2025',
  direktur: 'dr. Irwan Hermawan',
  direkturNip: '198203072010011015',
  ketuaKomiteMutu: 'dr. Iin Indriati, MAP',
  ketuaKomiteMutuNip: '197008272010012001',
  wakilKomiteMutu: 'dr. Hatim Alwan',
  sekretaris: ['dr. Dina Sekar', 'dr. Rusmiati, MM'],
  subkomitePeningkatanMutu: 'dr. Erick Kristianto A, Sp.A',
  subkomiteKeselamatanPasien: 'dr. Noval Fajrian C.',
  subkomiteManajemenRisiko: 'Nur M Waris, A.Md.T',
  kemenkesDeadlineDay: 10,
} as const;

export const PMKP_UNITS: PmkpUnitDef[] = [
  { code: 'RJ', name: 'Instalasi Rawat Jalan', shortName: 'Rawat Jalan', isPmkpOnly: false, mappedHospitalUnitCode: 'RJ' },
  { code: 'RI', name: 'Instalasi Rawat Inap', shortName: 'Rawat Inap', isPmkpOnly: false, mappedHospitalUnitCode: 'RI' },
  { code: 'IGD', name: 'Instalasi Gawat Darurat (IGD)', shortName: 'IGD', isPmkpOnly: false, mappedHospitalUnitCode: 'IGD' },
  { code: 'ICU', name: 'Instalasi Perawatan Intensif (ICU)', shortName: 'ICU', isPmkpOnly: false, mappedHospitalUnitCode: 'ICU' },
  { code: 'PICU', name: 'PICU', shortName: 'PICU', isPmkpOnly: false, mappedHospitalUnitCode: 'PICU' },
  { code: 'NICU', name: 'NICU', shortName: 'NICU', isPmkpOnly: false, mappedHospitalUnitCode: 'NICU' },
  { code: 'PERINA', name: 'Perinatologi (Perina)', shortName: 'Perina', isPmkpOnly: false, mappedHospitalUnitCode: 'PERINA' },
  { code: 'IBS', name: 'Instalasi Bedah Sentral (IBS)', shortName: 'IBS / OK', isPmkpOnly: false, mappedHospitalUnitCode: 'IBS' },
  { code: 'VK', name: 'Ruang Bersalin (VK)', shortName: 'VK / Bersalin', isPmkpOnly: false, mappedHospitalUnitCode: 'VK' },
  { code: 'GIZ', name: 'Instalasi Gizi', shortName: 'Gizi', isPmkpOnly: false, mappedHospitalUnitCode: 'GIZ' },
  { code: 'FAR', name: 'Instalasi Farmasi', shortName: 'Farmasi', isPmkpOnly: false, mappedHospitalUnitCode: 'FAR' },
  { code: 'RAD', name: 'Instalasi Radiologi', shortName: 'Radiologi', isPmkpOnly: false, mappedHospitalUnitCode: 'RAD' },
  { code: 'LAB', name: 'Instalasi Laboratorium', shortName: 'Laboratorium', isPmkpOnly: false, mappedHospitalUnitCode: 'LAB' },
  { code: 'RM', name: 'Instalasi Rekam Medis', shortName: 'Rekam Medis', isPmkpOnly: false, mappedHospitalUnitCode: 'RM' },
  { code: 'PENDAFTARAN', name: 'Unit Pendaftaran / TPP (Khusus PMKP)', shortName: 'Pendaftaran', isPmkpOnly: true },
  { code: 'CSSD', name: 'CSSD / IPSRS Alat Kesehatan', shortName: 'CSSD / IPSRS', isPmkpOnly: false, mappedHospitalUnitCode: 'CSSD' },
  { code: 'SANITASI', name: 'Unit Sanitasi & Kesling (Khusus PMKP)', shortName: 'Sanitasi', isPmkpOnly: true },
  { code: 'K3', name: 'Unit K3RS (Khusus PMKP)', shortName: 'K3RS', isPmkpOnly: true },
  { code: 'PJZ', name: 'Unit Pemulasaraan Jenazah', shortName: 'Pemulasaraan Jenazah', isPmkpOnly: false, mappedHospitalUnitCode: 'PJZ' },
  { code: 'IT', name: 'Instalasi IT / SIMRS (Khusus PMKP)', shortName: 'IT / SIMRS', isPmkpOnly: true },
];

export const PMKP_UNIT_MAP = new Map<string, PmkpUnitDef>(PMKP_UNITS.map((u) => [u.code, u]));

export interface UnitPmkpCheckDef {
  key: string;
  label: string;
  indicatorCodes: string[];
  helper: string;
}

export const UNIT_RECORD_PMKP_CHECKS: Record<string, UnitPmkpCheckDef[]> = {
  RJ: [
    { key: 'rj_wait_le_60', label: 'Waktu tunggu rawat jalan <= 60 menit', indicatorCodes: ['INM-05', 'IMPRS-09', 'IMU-RJ-01'], helper: 'Sejak kontak pendaftaran hingga dilayani dokter spesialis' },
    { key: 'rj_open_08', label: 'Poliklinik buka tepat pukul 08:00 WIB', indicatorCodes: ['IMU-RJ-02'], helper: 'Kesesuaian jam buka pelayanan dokter spesialis' },
  ],
  RI: [
    { key: 'ri_visite_06_14', label: 'Visite dokter dilakukan pukul 06.00–14.00', indicatorCodes: ['INM-07'], helper: 'Kepatuhan waktu visite DPJP rawat inap' },
    { key: 'ri_asesmen_24h', label: 'Asesmen awal pasien baru lengkap <= 24 jam', indicatorCodes: ['IMU-RI-01'], helper: 'Asesmen awal medis & keperawatan lengkap' },
    { key: 'ri_cp_patuh', label: 'Pelayanan PPA patuh Clinical Pathway', indicatorCodes: ['INM-10'], helper: 'Hipertensi, DM, TB, HIV, atau Keganasan' },
    { key: 'ri_jatuh_3upaya', label: '3 upaya pencegahan risiko jatuh lengkap', indicatorCodes: ['INM-11', 'IMPRS-06'], helper: 'Asesmen awal, asesmen ulang, dan intervensi jatuh' },
  ],
  IGD: [
    { key: 'igd_respon_le_5', label: 'Respon time gawat darurat <= 5 menit', indicatorCodes: ['IMU-IGD-01'], helper: 'Sejak pasien tiba di IGD hingga diperiksa dokter' },
  ],
  ICU: [
    { key: 'icu_fall_severe', label: 'Ada kejadian pasien jatuh berat/cacat/meninggal', indicatorCodes: ['IMU-ICU-01'], helper: 'Centang hanya jika terjadi insiden jatuh berat (target 0%)' },
    { key: 'icu_readmit_72h', label: 'Pasien kembali ke ICU kasus sama < 72 jam', indicatorCodes: ['IMU-ICU-02'], helper: 'Readmisi tak terencana < 72 jam (target < 3%)' },
  ],
  PICU: [
    { key: 'picu_readmit_48h', label: 'Pasien kembali ke PICU kasus sama < 48 jam', indicatorCodes: ['IMU-PICU-01'], helper: 'Readmisi tak terencana < 48 jam (target < 3%)' },
    { key: 'picu_transfer_stabil', label: 'Pindah ke Rawat Inap dalam keadaan STABIL', indicatorCodes: ['IMU-PICU-02'], helper: 'Memenuhi kriteria stabilitas hemodinamik, respirasi, neurologis' },
  ],
  NICU: [
    { key: 'nicu_bblr_hidup', label: 'Bayi BBLR (1500–2500 gr) pulang hidup/sembuh', indicatorCodes: ['IMU-NICU-01'], helper: 'Keberhasilan penanganan BBLR' },
    { key: 'nicu_asfiksia_hidup', label: 'Bayi Asfiksia Neonatorum berhasil ditangani (hidup)', indicatorCodes: ['IMU-NICU-02'], helper: 'Resusitasi berhasil dan pernapasan stabil' },
  ],
  PERINA: [
    { key: 'perina_imd_1h', label: 'Pelaksanaan IMD segera pasca lahir selama 1 jam', indicatorCodes: ['IMU-PERINA-01'], helper: 'Kontak kulit langsung skin-to-skin >= 1 jam' },
    { key: 'perina_pmk', label: 'Pelaksanaan Perawatan Metode Kanguru (PMK)', indicatorCodes: ['IMU-PERINA-02'], helper: 'Bayi BBLR/prematur stabil dilakukan PMK' },
    { key: 'perina_edukasi_asi', label: 'Edukasi pemberian ASI Eksklusif tercatat', indicatorCodes: ['IMU-PERINA-03'], helper: 'Terdokumentasi di catatan edukasi terintegrasi' },
  ],
  IBS: [
    { key: 'ibs_ssc_lengkap', label: 'Checklist Sign In – Time Out – Sign Out lengkap', indicatorCodes: ['IMPRS-04', 'IMU-IBS-01'], helper: 'Surgical Safety Checklist diisi penuh' },
    { key: 'ibs_zero_foreign', label: 'Tidak ada benda asing tertinggal pasca operasi', indicatorCodes: ['IMU-IBS-02'], helper: 'Hitung kassa dan instrumen lengkap sebelum penutupan' },
    { key: 'ibs_tunda_gt_1j', label: 'Operasi elektif tertunda > 1 jam (non-medis)', indicatorCodes: ['INM-06'], helper: 'Centang jika jadwal operasi elektif tertunda > 1 jam (target <= 5%)' },
  ],
  VK: [
    { key: 'vk_sc_cito_30m', label: 'Waktu tanggap SC Cito Kat. I <= 30 menit', indicatorCodes: ['INM-04', 'IMPRS-07', 'IMU-VK-01'], helper: 'Sejak keputusan SC emergensi sampai insisi kulit' },
    { key: 'vk_peb_protap', label: 'Penanganan PEB/Eklamsia sesuai protap (MgSO4 + antihipertensi)', indicatorCodes: ['IMU-VK-02'], helper: 'Tata laksana lengkap sesuai PPK' },
  ],
  GIZ: [
    { key: 'giz_tepat_waktu', label: 'Pemberian makan pasien tepat jadwal', indicatorCodes: ['IMU-GIZ-01'], helper: 'Pagi 06:30–07:30, Siang 11:00–12:00, Sore 16:30–18:00' },
    { key: 'giz_tepat_diet', label: 'Pemberian diet tepat jenis, bentuk & nilai gizi', indicatorCodes: ['IMU-GIZ-02'], helper: 'Sesuai instruksi dokter & ahli gizi' },
    { key: 'giz_sisa_gt_20', label: 'Sisa makanan pasien > 20% porsi tersaji', indicatorCodes: ['IMU-GIZ-03'], helper: 'Centang jika sisa makanan melebihi 20% (target <= 20%)' },
  ],
  FAR: [
    { key: 'far_fornas', label: 'Resep (R/) sesuai Formularium Nasional', indicatorCodes: ['INM-09'], helper: 'Kepatuhan peresepan FORNAS' },
    { key: 'far_double_check', label: 'Double check obat High Alert (2 paraf lengkap)', indicatorCodes: ['IMPRS-03', 'IMU-FAR-01'], helper: 'Verifikasi ganda sebelum penyerahan obat High Alert' },
    { key: 'far_zero_error', label: 'Penyerahan obat tanpa kesalahan (Zero Dispensing Error)', indicatorCodes: ['IMU-FAR-02'], helper: 'Tepat pasien, tepat obat, tepat dosis, tepat aturan pakai' },
  ],
  RAD: [
    { key: 'rad_thorax_24h', label: 'Hasil expertise foto thorax non-cito <= 24 jam', indicatorCodes: ['IMU-RAD-01'], helper: 'Sejak selesai ekspose hingga hasil divalidasi Sp.Rad' },
    { key: 'rad_reject_foto', label: 'Terjadi reject / pengulangan foto rontgen', indicatorCodes: ['IMU-RAD-02'], helper: 'Centang jika foto rusak/diulang karena kesalahan teknis (target <= 2%)' },
  ],
  LAB: [
    { key: 'lab_kritis_30m', label: 'Pelaporan hasil kritis laboratorium <= 30 menit', indicatorCodes: ['INM-08', 'IMPRS-02', 'IMU-LAB-01'], helper: 'Dilaporkan dengan metode TBaK ke DPJP/perawat' },
    { key: 'lab_tat_tepat', label: 'Waktu tunggu hasil (TAT) sesuai standar SPM', indicatorCodes: ['IMU-LAB-02'], helper: 'Darah rutin/Cito <= 60 mnt, Kimia darah <= 120 mnt' },
    { key: 'lab_zero_nsi', label: 'Tidak ada kejadian tertusuk jarum/alat tajam (NSI)', indicatorCodes: ['IMU-LAB-03'], helper: 'Kepatuhan Universal Precaution petugas lab' },
  ],
  RM: [
    { key: 'rm_resume_24h', label: 'Kelengkapan pengisian resume medis <= 1x24 jam', indicatorCodes: ['IMU-RM-01'], helper: 'Seluruh 8 item wajib & tanda tangan DPJP lengkap' },
    { key: 'rm_coding_24h', label: 'Pengisian coding harian <= 1x24 jam', indicatorCodes: ['IMU-RM-02'], helper: 'Coding ICD-10 / ICD-9-CM selesai dalam 24 jam' },
  ],
  CSSD: [
    { key: 'cssd_alkes_jadwal', label: 'Pemeliharaan preventif alat kesehatan sesuai jadwal', indicatorCodes: ['IMU-CSSD-01'], helper: 'Tercatat pada logbook/kartu pemeliharaan' },
  ],
  PJZ: [
    { key: 'pjz_dekontaminasi', label: 'Kebersihan & dekontaminasi ruang jenazah sesuai SPO', indicatorCodes: ['IMU-PJZ-01'], helper: 'Pasca tindakan + rutin 2x/hari + bebas darah & bau' },
  ],
};

export const ALLOWED_PMKP_CHECK_KEYS = new Set<string>(
  Object.values(UNIT_RECORD_PMKP_CHECKS).flat().map((c) => c.key)
);

export function sanitizePmkpChecks(input: unknown): Record<string, boolean> | undefined {
  if (!input || typeof input !== 'object' || Array.isArray(input)) return undefined;
  const out: Record<string, boolean> = {};
  for (const [k, v] of Object.entries(input as Record<string, unknown>)) {
    if (ALLOWED_PMKP_CHECK_KEYS.has(k) && typeof v === 'boolean') {
      out[k] = v;
    }
  }
  return Object.keys(out).length > 0 ? out : undefined;
}

export const PMKP_INDICATORS: PmkpIndicatorDef[] = [
  // ======================== 13 INM (Tabel 7–19, Permenkes 30/2022) ========================
  {
    id: 'INM-01',
    code: 'INM-01',
    order: 1,
    category: 'INM',
    subCategory: 'Nasional (Permenkes 30/2022)',
    unitCode: 'RS',
    unitLabel: 'Seluruh Unit (Komite PPI)',
    title: 'Kepatuhan Kebersihan Tangan (Hand Hygiene)',
    shortTitle: 'Kebersihan Tangan (5 Momen WHO)',
    targetValue: 85,
    targetOperator: '>=',
    targetDisplay: '>= 85%',
    unitMeasure: 'PERCENT',
    periodicity: 'MONTHLY',
    dataMode: 'MANUAL',
    linkedIndicatorIds: ['IMPRS-05'],
    profile: {
      dasarPemikiran: 'Permenkes Keselamatan Pasien & PPI di Fasyankes. Kepatuhan cuci tangan sesuai 5 momen WHO merupakan intervensi utama mencegah HAIs.',
      dimensiMutu: 'Keselamatan',
      tujuan: 'Mengukur kepatuhan pemberi layanan kesehatan melakukan kebersihan tangan guna menjamin keselamatan petugas dan pasien.',
      definisiOperasional: 'Kebersihan tangan menggunakan sabun & air mengalir atau handrub alkohol 60–80% sesuai 5 indikasi (Five Moments WHO) dan 6 langkah benar.',
      jenisIndikator: 'Proses',
      numeratorDesc: 'Jumlah tindakan kebersihan tangan yang dilakukan dengan benar',
      denominatorDesc: 'Jumlah total peluang kebersihan tangan yang seharusnya dilakukan dalam periode observasi',
      kriteriaInklusi: 'Seluruh peluang yang dimiliki oleh pemberi pelayanan terindikasi kebersihan tangan',
      kriteriaEksklusi: 'Tidak ada',
      formulaText: '(Jumlah tindakan kebersihan tangan benar / Total peluang kebersihan tangan) x 100%',
      metodePengumpulan: 'Observasi langsung (sesi maks. 20 menit, maks. 3 petugas per sesi)',
      sumberData: 'Hasil observasi Komite PPI RS',
      instrumen: 'Formulir Kepatuhan Kebersihan Tangan',
      besarSampel: 'Minimal 200 peluang per bulan',
      caraSampling: 'Non probability Sampling - Consecutive sampling',
      frekuensiAnalisis: 'Bulanan, Triwulanan, Tahunan',
      penanggungJawab: 'Komite PPI RS',
    },
  },
  {
    id: 'INM-02',
    code: 'INM-02',
    order: 2,
    category: 'INM',
    subCategory: 'Nasional (Permenkes 30/2022)',
    unitCode: 'RS',
    unitLabel: 'Seluruh Unit (Komite PPI)',
    title: 'Kepatuhan Penggunaan Alat Pelindung Diri (APD)',
    shortTitle: 'Penggunaan APD Sesuai Indikasi',
    targetValue: 100,
    targetOperator: '>=',
    targetDisplay: '100%',
    unitMeasure: 'PERCENT',
    periodicity: 'MONTHLY',
    dataMode: 'MANUAL',
    profile: {
      dasarPemikiran: 'Permenkes Keselamatan Pasien, PPI, K3 Fasyankes, dan Petunjuk Teknis APD untuk melindungi petugas dan pasien dari transmisi infeksi.',
      dimensiMutu: 'Keselamatan',
      tujuan: 'Mengukur kepatuhan petugas RS menggunakan APD sesuai indikasi risiko transmisi (kontak, droplet, airborne).',
      definisiOperasional: 'Kepatuhan petugas menggunakan APD secara tepat dan lengkap sesuai indikasi tindakan yang berisiko terpapar darah/cairan tubuh atau transmisi infeksi.',
      jenisIndikator: 'Proses',
      numeratorDesc: 'Jumlah petugas yang patuh menggunakan APD sesuai indikasi dalam periode observasi',
      denominatorDesc: 'Jumlah seluruh petugas yang terindikasi menggunakan APD dalam periode observasi',
      kriteriaInklusi: 'Semua petugas yang terindikasi harus menggunakan APD',
      kriteriaEksklusi: 'Tidak ada',
      formulaText: '(Jumlah petugas patuh APD sesuai indikasi / Seluruh petugas terindikasi APD) x 100%',
      metodePengumpulan: 'Observasi',
      sumberData: 'Hasil observasi kepatuhan APD',
      instrumen: 'Formulir Observasi Kepatuhan Penggunaan APD',
      besarSampel: 'Total sampel (populasi <= 30) atau Rumus Slovin (> 30)',
      caraSampling: 'Non probability Sampling - Consecutive sampling',
      frekuensiAnalisis: 'Bulanan, Triwulanan, Tahunan',
      penanggungJawab: 'Komite PPI RS',
    },
  },
  {
    id: 'INM-03',
    code: 'INM-03',
    order: 3,
    category: 'INM',
    subCategory: 'Nasional (Permenkes 30/2022)',
    unitCode: 'RS',
    unitLabel: 'Seluruh Unit Pelayanan',
    title: 'Kepatuhan Identifikasi Pasien',
    shortTitle: 'Identifikasi Pasien (Min. 2 Identitas)',
    targetValue: 100,
    targetOperator: '>=',
    targetDisplay: '100%',
    unitMeasure: 'PERCENT',
    periodicity: 'MONTHLY',
    dataMode: 'MANUAL',
    linkedIndicatorIds: ['IMPRS-01'],
    profile: {
      dasarPemikiran: 'Permenkes Keselamatan Pasien. Ketepatan identifikasi mencegah kesalahan fatal (salah pasien, salah obat, salah prosedur).',
      dimensiMutu: 'Keselamatan',
      tujuan: 'Mengukur kepatuhan pemberi pelayanan melakukan identifikasi pasien secara benar sebelum intervensi.',
      definisiOperasional: 'Proses identifikasi visual dan/atau verbal menggunakan minimal 2 penanda identitas (nama lengkap, tanggal lahir, no. RM, atau NIK) sebelum pengobatan, tindakan invasif, prosedur diagnostik, dan kondisi khusus.',
      jenisIndikator: 'Proses',
      numeratorDesc: 'Jumlah pemberi pelayanan yang melakukan identifikasi pasien secara benar dalam periode observasi',
      denominatorDesc: 'Jumlah pemberi pelayanan yang diobservasi dalam periode observasi',
      kriteriaInklusi: 'Semua pemberi pelayanan yang memberikan pelayanan kesehatan',
      kriteriaEksklusi: 'Tidak ada',
      formulaText: '(Jumlah identifikasi benar / Jumlah diobservasi) x 100%',
      metodePengumpulan: 'Observasi',
      sumberData: 'Hasil observasi kepatuhan identifikasi',
      instrumen: 'Formulir Observasi Kepatuhan Identifikasi Pasien',
      besarSampel: 'Total sampel (<= 30) atau Rumus Slovin (> 30)',
      caraSampling: 'Non probability Sampling - Consecutive sampling',
      frekuensiAnalisis: 'Bulanan, Triwulanan, Tahunan',
      penanggungJawab: 'Kepala Bidang Pelayanan Medik dan Keperawatan',
    },
  },
  {
    id: 'INM-04',
    code: 'INM-04',
    order: 4,
    category: 'INM',
    subCategory: 'Nasional (Permenkes 30/2022)',
    unitCode: 'VK',
    unitLabel: 'VK / IBS (PONEK)',
    title: 'Waktu Tanggap Operasi Seksio Sesarea Emergensi (<= 30 Menit)',
    shortTitle: 'Waktu Tanggap SC Emergensi Kat. I',
    targetValue: 80,
    targetOperator: '>=',
    targetDisplay: '>= 80%',
    unitMeasure: 'PERCENT',
    periodicity: 'MONTHLY',
    dataMode: 'AUTO_HYBRID',
    autoSourceNote: 'Agregasi otomatis dari checklist PMKP layanan VK (`vk_sc_cito_30m`)',
    linkedIndicatorIds: ['IMPRS-07', 'IMU-VK-01'],
    profile: {
      dasarPemikiran: 'UU Rumah Sakit & upaya penurunan Angka Kematian Ibu (AKI) dan bayi pada kegawatdaruratan obstetri.',
      dimensiMutu: 'Tepat Waktu, Efektif, Keselamatan',
      tujuan: 'Tergambarnya pelayanan kegawatdaruratan operasi seksio sesarea kategori I yang cepat dan tepat.',
      definisiOperasional: 'Waktu yang dibutuhkan pasien SC emergensi kategori I (ancaman langsung jiwa ibu/janin) sejak diputuskan operasi sampai dimulainya insisi kulit <= 30 menit.',
      jenisIndikator: 'Proses',
      numeratorDesc: 'Jumlah pasien SC emergensi kategori I yang mendapat tindakan <= 30 menit',
      denominatorDesc: 'Jumlah seluruh pasien yang diputuskan SC emergensi kategori I',
      kriteriaInklusi: 'SC emergensi kategori I (fetal distress menetap, prolaps tali pusat, gagal vakum/forsep, ruptur uteri, perdarahan antepartum aktif)',
      kriteriaEksklusi: 'Tidak ada',
      formulaText: '(Jumlah SC emergensi Kat. I <= 30 menit / Total SC emergensi Kat. I) x 100%',
      metodePengumpulan: 'Retrospektif',
      sumberData: 'Rekam medik dan laporan operasi',
      instrumen: 'Formulir Waktu Tanggap Seksio Sesarea Emergensi',
      besarSampel: 'Total sampel',
      caraSampling: 'Total sampel',
      frekuensiAnalisis: 'Bulanan, Triwulanan, Tahunan',
      penanggungJawab: 'Direktur Pelayanan Medik dan Keperawatan',
    },
  },
  {
    id: 'INM-05',
    code: 'INM-05',
    order: 5,
    category: 'INM',
    subCategory: 'Nasional (Permenkes 30/2022)',
    unitCode: 'RJ',
    unitLabel: 'Instalasi Rawat Jalan',
    title: 'Waktu Tunggu Rawat Jalan (<= 60 Menit)',
    shortTitle: 'Waktu Tunggu Rawat Jalan <= 60 mnt',
    targetValue: 80,
    targetOperator: '>=',
    targetDisplay: '>= 80%',
    unitMeasure: 'PERCENT',
    periodicity: 'MONTHLY',
    dataMode: 'AUTO_HYBRID',
    autoSourceNote: 'Agregasi otomatis dari checklist PMKP layanan RJ (`rj_wait_le_60`)',
    linkedIndicatorIds: ['IMPRS-09', 'IMU-RJ-01'],
    profile: {
      dasarPemikiran: 'UU Rumah Sakit. Ketepatan waktu pelayanan rawat jalan mencegah ketidakpuasan dan keterlambatan diagnosis.',
      dimensiMutu: 'Berorientasi kepada pasien, Tepat waktu',
      tujuan: 'Tergambarnya waktu tunggu pasien rawat jalan sebagai dasar perbaikan efisiensi layanan.',
      definisiOperasional: 'Waktu mulai pasien kontak petugas pendaftaran (atau konfirmasi online / cetak anjungan mandiri) sampai mendapat pelayanan dokter/dokter spesialis <= 60 menit.',
      jenisIndikator: 'Proses',
      numeratorDesc: 'Jumlah pasien rawat jalan dengan waktu tunggu <= 60 menit',
      denominatorDesc: 'Jumlah pasien rawat jalan yang diobservasi',
      kriteriaInklusi: 'Pasien yang berobat di rawat jalan',
      kriteriaEksklusi: 'Pasien online/anjungan mandiri datang > 60 menit dari jadwal; pasien dengan tindakan medis sebelumnya',
      formulaText: '(Jumlah pasien RJ waktu tunggu <= 60 menit / Jumlah pasien RJ diobservasi) x 100%',
      metodePengumpulan: 'Retrospektif',
      sumberData: 'Catatan pendaftaran RJ, Rekam Medik RJ, Formulir waktu tunggu',
      instrumen: 'Formulir Waktu Tunggu Rawat Jalan',
      besarSampel: 'Total sampel (<= 30) atau Rumus Slovin (> 30)',
      caraSampling: 'Probability Sampling - Simple / Stratified Random Sampling',
      frekuensiAnalisis: 'Bulanan, Triwulanan, Tahunan',
      penanggungJawab: 'Kepala Instalasi Rawat Jalan',
    },
  },
  {
    id: 'INM-06',
    code: 'INM-06',
    order: 6,
    category: 'INM',
    subCategory: 'Nasional (Permenkes 30/2022)',
    unitCode: 'IBS',
    unitLabel: 'Instalasi Bedah Sentral (IBS)',
    title: 'Penundaan Operasi Elektif (> 1 Jam)',
    shortTitle: 'Penundaan Operasi Elektif > 1 Jam',
    targetValue: 5,
    targetOperator: '<=',
    targetDisplay: '<= 5%',
    unitMeasure: 'PERCENT',
    periodicity: 'MONTHLY',
    dataMode: 'AUTO_HYBRID',
    autoSourceNote: 'Agregasi otomatis dari checklist PMKP layanan IBS (`ibs_tunda_gt_1j`)',
    profile: {
      dasarPemikiran: 'UU Rumah Sakit. Ketepatan jadwal operasi elektif menghindari komplikasi dan meningkatkan efisiensi kamar bedah.',
      dimensiMutu: 'Tepat waktu, Efisien, Berorientasi pada pasien',
      tujuan: 'Tergambarnya ketepatan pelayanan bedah dan penjadwalan operasi elektif.',
      definisiOperasional: 'Tindakan operasi terencana/elektif yang tertunda lebih dari 1 jam dari jadwal operasi yang telah ditentukan.',
      jenisIndikator: 'Proses',
      numeratorDesc: 'Jumlah pasien yang jadwal operasi elektifnya tertunda lebih dari 1 jam',
      denominatorDesc: 'Jumlah seluruh pasien operasi elektif',
      kriteriaInklusi: 'Pasien operasi elektif',
      kriteriaEksklusi: 'Penundaan operasi atas indikasi medis',
      formulaText: '(Jumlah operasi elektif tertunda > 1 jam / Total pasien operasi elektif) x 100%',
      metodePengumpulan: 'Retrospektif',
      sumberData: 'Catatan jadwal operasi dan pelaksanaan operasi IBS',
      instrumen: 'Formulir Penundaan Operasi',
      besarSampel: 'Total sampel (<= 30) atau Rumus Slovin (> 30)',
      caraSampling: 'Probability Sampling - Simple Random Sampling',
      frekuensiAnalisis: 'Bulanan, Triwulanan, Tahunan',
      penanggungJawab: 'Kepala Instalasi Bedah Sentral',
    },
  },
  {
    id: 'INM-07',
    code: 'INM-07',
    order: 7,
    category: 'INM',
    subCategory: 'Nasional (Permenkes 30/2022)',
    unitCode: 'RI',
    unitLabel: 'Instalasi Rawat Inap',
    title: 'Kepatuhan Waktu Visite Dokter (06.00 – 14.00)',
    shortTitle: 'Kepatuhan Waktu Visite DPJP',
    targetValue: 80,
    targetOperator: '>=',
    targetDisplay: '>= 80%',
    unitMeasure: 'PERCENT',
    periodicity: 'MONTHLY',
    dataMode: 'AUTO_HYBRID',
    autoSourceNote: 'Agregasi otomatis dari checklist PMKP layanan RI (`ri_visite_06_14`)',
    profile: {
      dasarPemikiran: 'UU Praktik Kedokteran & Pelayanan Publik. Pelayanan berorientasi kebutuhan pasien melalui visite dokter tepat waktu.',
      dimensiMutu: 'Berorientasi kepada pasien',
      tujuan: 'Tergambarnya kepatuhan dokter melakukan visitasi pasien rawat inap pada pukul 06.00 – 14.00.',
      definisiOperasional: 'Waktu kunjungan dokter penanggung jawab untuk melihat perkembangan pasien rawat inap pada rentang pukul 06.00–14.00 WIB.',
      jenisIndikator: 'Proses',
      numeratorDesc: 'Jumlah pasien yang divisite dokter pada pukul 06.00 – 14.00',
      denominatorDesc: 'Jumlah pasien rawat inap yang diobservasi',
      kriteriaInklusi: 'Visite dokter pada pasien rawat inap',
      kriteriaEksklusi: 'Pasien baru masuk rawat inap hari itu; pasien konsul',
      formulaText: '(Jumlah pasien divisite 06.00–14.00 / Jumlah pasien diobservasi) x 100%',
      metodePengumpulan: 'Retrospektif',
      sumberData: 'Laporan visite rawat inap dalam rekam medik',
      instrumen: 'Formulir Waktu Kepatuhan Visite Dokter',
      besarSampel: 'Total sampel (<= 30) atau Rumus Slovin (> 30)',
      caraSampling: 'Probability Sampling - Simple Random Sampling',
      frekuensiAnalisis: 'Bulanan, Triwulanan, Tahunan',
      penanggungJawab: 'Kepala Instalasi Rawat Inap',
    },
  },
  {
    id: 'INM-08',
    code: 'INM-08',
    order: 8,
    category: 'INM',
    subCategory: 'Nasional (Permenkes 30/2022)',
    unitCode: 'LAB',
    unitLabel: 'Instalasi Laboratorium',
    title: 'Pelaporan Hasil Kritis Laboratorium (<= 30 Menit)',
    shortTitle: 'Hasil Kritis Lab <= 30 Menit',
    targetValue: 100,
    targetOperator: '>=',
    targetDisplay: '100%',
    unitMeasure: 'PERCENT',
    periodicity: 'MONTHLY',
    dataMode: 'AUTO_HYBRID',
    autoSourceNote: 'Agregasi otomatis dari checklist PMKP layanan Lab (`lab_kritis_30m`)',
    linkedIndicatorIds: ['IMPRS-02', 'IMU-LAB-01'],
    profile: {
      dasarPemikiran: 'Permenkes Keselamatan Pasien. Hasil kritis menunjukkan kondisi mengancam jiwa yang butuh keputusan klinis segera.',
      dimensiMutu: 'Tepat waktu, Keselamatan',
      tujuan: 'Tergambarnya kecepatan pelayanan laboratorium dan sistem pelaporan nilai kritis terdokumentasi.',
      definisiOperasional: 'Waktu sejak hasil kritis keluar dan diverifikasi dokter/analis hingga dilaporkan kepada dokter pengirim (TBaK) <= 30 menit.',
      jenisIndikator: 'Proses',
      numeratorDesc: 'Jumlah hasil kritis laboratorium yang dilaporkan <= 30 menit',
      denominatorDesc: 'Jumlah hasil kritis laboratorium yang diobservasi',
      kriteriaInklusi: 'Semua hasil pemeriksaan laboratorium yang memenuhi kategori nilai kritis',
      kriteriaEksklusi: 'Tidak ada',
      formulaText: '(Jumlah hasil kritis lab dilaporkan <= 30 mnt / Total hasil kritis lab) x 100%',
      metodePengumpulan: 'Retrospektif / Konkuren',
      sumberData: 'Catatan data laporan hasil Tes Kritis Laboratorium',
      instrumen: 'Formulir Pelaporan Nilai Kritis Laboratorium',
      besarSampel: 'Total sampel (<= 30) atau Rumus Slovin (> 30)',
      caraSampling: 'Probability Sampling - Simple / Systemic Random Sampling',
      frekuensiAnalisis: 'Bulanan, Triwulanan, Tahunan',
      penanggungJawab: 'Kepala Instalasi Laboratorium',
    },
  },
  {
    id: 'INM-09',
    code: 'INM-09',
    order: 9,
    category: 'INM',
    subCategory: 'Nasional (Permenkes 30/2022)',
    unitCode: 'FAR',
    unitLabel: 'Instalasi Farmasi',
    title: 'Kepatuhan Penggunaan Formularium Nasional',
    shortTitle: 'Kepatuhan Formularium Nasional',
    targetValue: 80,
    targetOperator: '>=',
    targetDisplay: '>= 80%',
    unitMeasure: 'PERCENT',
    periodicity: 'MONTHLY',
    dataMode: 'AUTO_HYBRID',
    autoSourceNote: 'Agregasi otomatis dari checklist PMKP layanan Farmasi (`far_fornas`)',
    profile: {
      dasarPemikiran: 'Keputusan Menkes tentang Formularium Nasional guna mewujudkan pelayanan obat berbasis bukti, efektif, dan efisien.',
      dimensiMutu: 'Efisien dan Efektif',
      tujuan: 'Terwujudnya pelayanan obat yang efektif dan efisien sesuai daftar Formularium Nasional.',
      definisiOperasional: 'Peresepan obat (R/ recipe dalam lembar resep) oleh DPJP sesuai daftar obat di Formularium Nasional dalam program JKN.',
      jenisIndikator: 'Proses',
      numeratorDesc: 'Jumlah R/ recipe dalam lembar resep yang sesuai Formularium Nasional',
      denominatorDesc: 'Jumlah R/ recipe dalam lembar resep yang diobservasi',
      kriteriaInklusi: 'Resep yang dilayani di RS',
      kriteriaEksklusi: 'Obat luar FORNAS yang disetujui Komite Medik & Direktur; stok obat nasional e-katalog kosong',
      formulaText: '(Jumlah R/ sesuai FORNAS / Jumlah R/ diobservasi) x 100%',
      metodePengumpulan: 'Retrospektif',
      sumberData: 'Lembar resep di Instalasi Farmasi',
      instrumen: 'Formulir Kepatuhan Penggunaan Formularium Nasional',
      besarSampel: 'Total sampel (<= 30) atau Rumus Slovin (> 30)',
      caraSampling: 'Probability Sampling - Simple / Systemic Random Sampling',
      frekuensiAnalisis: 'Bulanan, Triwulanan, Tahunan',
      penanggungJawab: 'Kepala Instalasi Farmasi',
    },
  },
  {
    id: 'INM-10',
    code: 'INM-10',
    order: 10,
    category: 'INM',
    subCategory: 'Nasional (Permenkes 30/2022)',
    unitCode: 'RI',
    unitLabel: 'Bidang Yanmed / Komite Medik',
    title: 'Kepatuhan Terhadap Alur Klinis (Clinical Pathway)',
    shortTitle: 'Kepatuhan Clinical Pathway (5 Penyakit)',
    targetValue: 80,
    targetOperator: '>=',
    targetDisplay: '>= 80%',
    unitMeasure: 'PERCENT',
    periodicity: 'MONTHLY',
    dataMode: 'AUTO_HYBRID',
    autoSourceNote: 'Agregasi otomatis dari checklist PMKP layanan RI (`ri_cp_patuh`)',
    profile: {
      dasarPemikiran: 'UU Praktik Kedokteran & Standar Pelayanan Kedokteran. Prioritas nasional 5 penyakit: Hipertensi, Diabetes Mellitus, TB, HIV, dan Keganasan.',
      dimensiMutu: 'Efektif, Integrasi',
      tujuan: 'Menjamin kepatuhan PPA terhadap standar pelayanan terintegrasi dan meningkatkan mutu klinis RS.',
      definisiOperasional: 'Pelayanan terintegrasi oleh Profesional Pemberi Asuhan (PPA) sesuai Clinical Pathway yang ditetapkan rumah sakit.',
      jenisIndikator: 'Proses',
      numeratorDesc: 'Jumlah pelayanan oleh PPA yang sesuai dengan clinical pathway',
      denominatorDesc: 'Jumlah seluruh pelayanan oleh PPA pada kasus clinical pathway yang diobservasi',
      kriteriaInklusi: 'Pasien dengan diagnosis dalam ruang lingkup clinical pathway (Hipertensi, DM, TB, HIV, Keganasan)',
      kriteriaEksklusi: 'Pasien APS, pasien meninggal, atau variasi klinis sesuai indikasi medis',
      formulaText: '(Jumlah pelayanan PPA patuh CP / Total pelayanan CP diobservasi) x 100%',
      metodePengumpulan: 'Retrospektif',
      sumberData: 'Rekam medis pasien',
      instrumen: 'Formulir Kepatuhan Clinical Pathway',
      besarSampel: 'Total sampel (<= 30) atau Rumus Slovin (> 30)',
      caraSampling: 'Probability Sampling - Stratified Random Sampling',
      frekuensiAnalisis: 'Bulanan, Triwulanan, Tahunan',
      penanggungJawab: 'Bidang Pelayanan Medik, Komite Medik, Komite Keperawatan & Nakes Lain',
    },
  },
  {
    id: 'INM-11',
    code: 'INM-11',
    order: 11,
    category: 'INM',
    subCategory: 'Nasional (Permenkes 30/2022)',
    unitCode: 'RI',
    unitLabel: 'Bidang Keperawatan & Komite KP',
    title: 'Kepatuhan Upaya Pencegahan Risiko Pasien Jatuh',
    shortTitle: 'Pencegahan Risiko Pasien Jatuh',
    targetValue: 100,
    targetOperator: '>=',
    targetDisplay: '100%',
    unitMeasure: 'PERCENT',
    periodicity: 'MONTHLY',
    dataMode: 'AUTO_HYBRID',
    autoSourceNote: 'Agregasi otomatis dari checklist PMKP layanan RI (`ri_jatuh_3upaya`)',
    linkedIndicatorIds: ['IMPRS-06'],
    profile: {
      dasarPemikiran: 'Permenkes Keselamatan Pasien. Mencegah cedera tambahan akibat pasien jatuh selama perawatan.',
      dimensiMutu: 'Keselamatan pasien',
      tujuan: 'Mengukur kepatuhan pemberi pelayanan menjalankan ketiga upaya pencegahan pasien jatuh di rawat inap.',
      definisiOperasional: 'Pelaksanaan lengkap 3 upaya pada pasien rawat inap berisiko tinggi jatuh: (a) Asesmen awal risiko jatuh, (b) Asesmen ulang risiko jatuh, dan (c) Intervensi pencegahan risiko jatuh.',
      jenisIndikator: 'Proses',
      numeratorDesc: 'Jumlah pasien rawat inap berisiko tinggi jatuh yang mendapat ketiga upaya pencegahan jatuh',
      denominatorDesc: 'Jumlah pasien rawat inap berisiko tinggi jatuh yang diobservasi',
      kriteriaInklusi: 'Pasien rawat inap berisiko tinggi jatuh',
      kriteriaEksklusi: 'Pasien meninggal, gangguan jiwa pasca fase akut, atau pasien menolak intervensi',
      formulaText: '(Jumlah pasien risiko tinggi jatuh dapat 3 upaya / Total pasien risiko tinggi jatuh) x 100%',
      metodePengumpulan: 'Retrospektif',
      sumberData: 'Data sekunder Rekam Medis',
      instrumen: 'Formulir Upaya Pencegahan Risiko Pasien Jatuh',
      besarSampel: 'Total sampel (<= 30) atau Rumus Slovin (> 30)',
      caraSampling: 'Probability Sampling - Stratified Random Sampling',
      frekuensiAnalisis: 'Bulanan, Triwulanan, Tahunan',
      penanggungJawab: 'Bidang Keperawatan dan Komite Keselamatan Pasien',
    },
  },
  {
    id: 'INM-12',
    code: 'INM-12',
    order: 12,
    category: 'INM',
    subCategory: 'Nasional (Permenkes 30/2022)',
    unitCode: 'RS',
    unitLabel: 'Bagian Humas / Unit Pengaduan',
    title: 'Kecepatan Waktu Tanggap Komplain',
    shortTitle: 'Waktu Tanggap Komplain (M/K/H)',
    targetValue: 80,
    targetOperator: '>=',
    targetDisplay: '>= 80%',
    unitMeasure: 'PERCENT',
    periodicity: 'MONTHLY',
    dataMode: 'MANUAL',
    profile: {
      dasarPemikiran: 'UU Rumah Sakit Pasal 32 tentang hak pasien mengajukan pengaduan atas kualitas pelayanan.',
      dimensiMutu: 'Berorientasi pada pasien',
      tujuan: 'Tergambarnya kecepatan rumah sakit merespon dan menindaklanjuti keluhan pasien sesuai grading risiko.',
      definisiOperasional: 'Rentang waktu tanggap & tindak lanjut komplain lisan/tertulis/media berdasarkan grading: Merah <= 1x24 jam, Kuning <= 3 hari, Hijau <= 7 hari.',
      jenisIndikator: 'Proses',
      numeratorDesc: 'Jumlah komplain yang ditanggapi dan ditindaklanjuti sesuai waktu grading',
      denominatorDesc: 'Jumlah komplain yang disurvei/diterima',
      kriteriaInklusi: 'Semua komplain (lisan, tertulis, dan media massa)',
      kriteriaEksklusi: 'Tidak ada',
      formulaText: '(Jumlah komplain ditindaklanjuti sesuai grading / Jumlah komplain) x 100%',
      metodePengumpulan: 'Retrospektif',
      sumberData: 'Data sekunder catatan komplain Humas',
      instrumen: 'Formulir Komplain & Laporan Tindak Lanjut Komplain',
      besarSampel: 'Total sampel (<= 30) atau Rumus Slovin (> 30)',
      caraSampling: 'Probability Sampling - Simple Random Sampling',
      frekuensiAnalisis: 'Bulanan, Triwulanan, Tahunan',
      penanggungJawab: 'Kepala Bagian Humas / Unit Pengaduan',
    },
  },
  {
    id: 'INM-13',
    code: 'INM-13',
    order: 13,
    category: 'INM',
    subCategory: 'Nasional (Permenkes 30/2022)',
    unitCode: 'RS',
    unitLabel: 'Bagian Humas (Seluruh Unit)',
    title: 'Kepuasan Pasien (Indeks 9 Unsur PermenPAN-RB 14/2017)',
    shortTitle: 'Indeks Kepuasan Pasien (Semesteran)',
    targetValue: 76.61,
    targetOperator: '>=',
    targetDisplay: '>= 76,61% (Indeks)',
    unitMeasure: 'INDEX',
    periodicity: 'SEMESTER',
    dataMode: 'MANUAL',
    linkedIndicatorIds: ['IMPRS-08'],
    profile: {
      dasarPemikiran: 'UU Pelayanan Publik & PermenPAN-RB No. 14 Tahun 2017 tentang Pedoman Penyusunan Survei Kepuasan Masyarakat.',
      dimensiMutu: 'Berorientasi kepada pasien',
      tujuan: 'Mengukur tingkat kepuasan masyarakat sebagai dasar peningkatan mutu seluruh unit pelayanan.',
      definisiOperasional: 'Indeks hasil pengukuran 9 unsur SKM: Persyaratan, Prosedur, Waktu Penyelesaian, Biaya/Tarif, Produk Layanan, Kompetensi, Perilaku, Penanganan Pengaduan, Sarana & Prasarana.',
      jenisIndikator: 'Outcome',
      numeratorDesc: 'Tidak ada (berupa skor Indeks Kepuasan Masyarakat)',
      denominatorDesc: 'Tidak ada (sampel ditentukan tabel Krejcie & Morgan)',
      kriteriaInklusi: 'Seluruh pasien penerima pelayanan RS',
      kriteriaEksklusi: 'Pasien yang tidak kompeten mengisi kuesioner dan tanpa pendamping keluarga',
      formulaText: '(Total nilai persepsi seluruh responden / Total unsur terisi seluruh responden) x 100%',
      metodePengumpulan: 'Survei (Semesteran)',
      sumberData: 'Hasil survei kuesioner SKM',
      instrumen: 'Kuesioner 9 Unsur Kepuasan Pasien',
      besarSampel: 'Sesuai tabel sampel Krejcie dan Morgan',
      caraSampling: 'Stratified Random Sampling',
      frekuensiAnalisis: 'Semesteran, Tahunan',
      penanggungJawab: 'Kepala Bagian Humas',
    },
  },

  // ======================== 10 IMP-RS (Tabel 21–30) ========================
  {
    id: 'IMPRS-01',
    code: 'IMPRS-01',
    order: 14,
    category: 'IMP_RS',
    subCategory: 'Sasaran SKP 1',
    unitCode: 'RS',
    unitLabel: 'Seluruh Unit (SKP 1)',
    title: 'SKP 1: Kepatuhan Identifikasi Pasien',
    shortTitle: 'SKP 1 · Identifikasi Pasien',
    targetValue: 100,
    targetOperator: '>=',
    targetDisplay: '100%',
    unitMeasure: 'PERCENT',
    periodicity: 'MONTHLY',
    dataMode: 'AUTO_HYBRID',
    autoSourceNote: 'Tersinkronisasi dengan INM-03 (Kepatuhan Identifikasi Pasien)',
    linkedIndicatorIds: ['INM-03'],
    profile: {
      dasarPemikiran: 'Pertahanan pertama keselamatan pasien untuk mencegah kesalahan fatal (salah pasien, salah prosedur, salah pengobatan).',
      dimensiMutu: 'Keselamatan',
      tujuan: 'Mengukur kepatuhan identifikasi minimal 2 identitas pasien pada setiap tindakan pelayanan.',
      definisiOperasional: 'Identifikasi visual/verbal menggunakan minimal 2 identitas (nama lengkap, tanggal lahir, no. RM, NIK) sebelum obat, transfusi, pengambilan sampel, atau tindakan.',
      jenisIndikator: 'Proses',
      numeratorDesc: 'Jumlah pemberi pelayanan melakukan identifikasi pasien secara benar',
      denominatorDesc: 'Jumlah pemberi pelayanan yang diobservasi',
      kriteriaInklusi: 'Semua pemberi pelayanan kesehatan',
      kriteriaEksklusi: 'Tidak ada',
      formulaText: '(Jumlah identifikasi benar / Total diobservasi) x 100%',
      metodePengumpulan: 'Observasi',
      sumberData: 'Hasil observasi SKP 1',
      instrumen: 'Formulir Observasi Kepatuhan Identifikasi Pasien',
      besarSampel: 'Total sampel (<= 30) atau Slovin (> 30)',
      caraSampling: 'Non probability Sampling - Consecutive sampling',
      frekuensiAnalisis: 'Bulanan, Triwulanan, Tahunan',
      penanggungJawab: 'Kepala Bidang Pelayanan Medik dan Keperawatan',
    },
  },
  {
    id: 'IMPRS-02',
    code: 'IMPRS-02',
    order: 15,
    category: 'IMP_RS',
    subCategory: 'Sasaran SKP 2',
    unitCode: 'LAB',
    unitLabel: 'Instalasi Laboratorium (SKP 2)',
    title: 'SKP 2: Pelaporan Hasil Kritis Laboratorium (<= 30 Menit)',
    shortTitle: 'SKP 2 · Hasil Kritis Lab',
    targetValue: 100,
    targetOperator: '>=',
    targetDisplay: '100%',
    unitMeasure: 'PERCENT',
    periodicity: 'MONTHLY',
    dataMode: 'AUTO_HYBRID',
    autoSourceNote: 'Tersinkronisasi dengan INM-08 & IMU-LAB-01 (`lab_kritis_30m`)',
    linkedIndicatorIds: ['INM-08', 'IMU-LAB-01'],
    profile: {
      dasarPemikiran: 'Kecepatan penanganan kondisi mengancam jiwa melalui komunikasi efektif TBaK hasil kritis.',
      dimensiMutu: 'Tepat waktu, Keselamatan',
      tujuan: 'Memastikan seluruh hasil kritis laboratorium dilaporkan <= 30 menit dengan metode TBaK.',
      definisiOperasional: 'Rentang waktu sejak hasil kritis diverifikasi analis/dokter hingga diterima DPJP/perawat <= 30 menit.',
      jenisIndikator: 'Proses',
      numeratorDesc: 'Jumlah hasil kritis laboratorium dilaporkan <= 30 menit',
      denominatorDesc: 'Jumlah seluruh hasil kritis laboratorium',
      kriteriaInklusi: 'Semua pemeriksaan lab masuk kategori nilai kritis SK Direktur',
      kriteriaEksklusi: 'Tidak ada',
      formulaText: '(Jumlah hasil kritis dilaporkan <= 30 mnt / Total hasil kritis) x 100%',
      metodePengumpulan: 'Retrospektif / Konkuren',
      sumberData: 'Buku Register Pelaporan Nilai Kritis Laboratorium',
      instrumen: 'Formulir Pelaporan Nilai Kritis Laboratorium',
      besarSampel: 'Total sampel (<= 30) atau Slovin (> 30)',
      caraSampling: 'Simple / Systemic Random Sampling',
      frekuensiAnalisis: 'Bulanan, Triwulanan, Tahunan',
      penanggungJawab: 'Kepala Instalasi Laboratorium',
    },
  },
  {
    id: 'IMPRS-03',
    code: 'IMPRS-03',
    order: 16,
    category: 'IMP_RS',
    subCategory: 'Sasaran SKP 3',
    unitCode: 'FAR',
    unitLabel: 'Instalasi Farmasi (SKP 3)',
    title: 'SKP 3: Kepatuhan Pelaksanaan Double Check Obat High Alert',
    shortTitle: 'SKP 3 · Double Check High Alert',
    targetValue: 100,
    targetOperator: '>=',
    targetDisplay: '100%',
    unitMeasure: 'PERCENT',
    periodicity: 'MONTHLY',
    dataMode: 'AUTO_HYBRID',
    autoSourceNote: 'Agregasi otomatis dari checklist PMKP Farmasi (`far_double_check`) & IMU-FAR-01',
    linkedIndicatorIds: ['IMU-FAR-01'],
    profile: {
      dasarPemikiran: 'Permenkes 72/2016 & Permenkes 11/2017. Double check merupakan barrier pertahanan terakhir keamanan obat berisiko tinggi.',
      dimensiMutu: 'Keselamatan Pasien, Ketepatan',
      tujuan: 'Mencegah medication error pada penyerahan obat kategori High Alert (Elektrolit Konsentrat, NORUM/LASA, Sitostatika, Narkotika, Insulin, Heparin).',
      definisiOperasional: 'Verifikasi ganda independen oleh 2 petugas kompeten (dibuktikan 2 paraf lengkap) sebelum penyerahan resep obat High Alert.',
      jenisIndikator: 'Proses',
      numeratorDesc: 'Jumlah resep obat High Alert dilakukan double check (2 paraf lengkap)',
      denominatorDesc: 'Jumlah seluruh resep obat High Alert yang dilayani',
      kriteriaInklusi: 'Semua resep rawat inap & rawat jalan mengandung >= 1 obat High Alert',
      kriteriaEksklusi: 'Resep obat High Alert batal/stok kosong',
      formulaText: '(Jumlah resep High Alert di-double check / Total resep High Alert dilayani) x 100%',
      metodePengumpulan: 'Concurrent / Retrospective',
      sumberData: 'Lembar Resep & Lembar Telaah Resep / Checklist Verifikasi Obat',
      instrumen: 'Lembar Resep dan Lembar Telaah Resep',
      besarSampel: 'Total sampel (<= 30) atau Slovin (> 30)',
      caraSampling: 'Total sampling',
      frekuensiAnalisis: 'Bulanan, Triwulanan, Tahunan',
      penanggungJawab: 'Kepala Instalasi Farmasi',
    },
  },
  {
    id: 'IMPRS-04',
    code: 'IMPRS-04',
    order: 17,
    category: 'IMP_RS',
    subCategory: 'Sasaran SKP 4',
    unitCode: 'IBS',
    unitLabel: 'Instalasi Bedah Sentral (SKP 4)',
    title: 'SKP 4: Kepatuhan Pelaksanaan Sign In – Time Out – Sign Out',
    shortTitle: 'SKP 4 · Surgical Safety Checklist',
    targetValue: 100,
    targetOperator: '>=',
    targetDisplay: '100%',
    unitMeasure: 'PERCENT',
    periodicity: 'MONTHLY',
    dataMode: 'AUTO_HYBRID',
    autoSourceNote: 'Agregasi otomatis dari checklist PMKP IBS (`ibs_ssc_lengkap`) & IMU-IBS-01',
    linkedIndicatorIds: ['IMU-IBS-01'],
    profile: {
      dasarPemikiran: 'Mencegah operasi salah sisi, salah prosedur, salah pasien, dan tertinggalnya instrumen bedah.',
      dimensiMutu: 'Keselamatan pasien',
      tujuan: 'Memastikan keselamatan pasien pada seluruh tindakan pembedahan.',
      definisiOperasional: 'Pengisian lengkap Surgical Safety Checklist meliputi Sign In (sebelum induksi), Time Out (sebelum insisi), dan Sign Out (sebelum penutupan luka).',
      jenisIndikator: 'Proses',
      numeratorDesc: 'Jumlah pelaksanaan Sign In, Time Out, dan Sign Out lengkap sesuai standar',
      denominatorDesc: 'Jumlah pasien yang dioperasi pada periode tersebut',
      kriteriaInklusi: 'Seluruh pasien operasi dengan anestesi umum dan spinal',
      kriteriaEksklusi: 'Tidak ada',
      formulaText: '(Jumlah SSC lengkap sesuai standar / Jumlah pasien operasi) x 100%',
      metodePengumpulan: 'Concurrent',
      sumberData: 'BRM pasien operasi',
      instrumen: 'Formulir Sign In, Time Out, dan Sign Out',
      besarSampel: 'Total sampel (<= 30) atau Slovin (> 30)',
      caraSampling: 'Total sampling',
      frekuensiAnalisis: 'Triwulanan, Tahunan',
      penanggungJawab: 'Kepala Instalasi Bedah Sentral, PIC Data',
    },
  },
  {
    id: 'IMPRS-05',
    code: 'IMPRS-05',
    order: 18,
    category: 'IMP_RS',
    subCategory: 'Sasaran SKP 5',
    unitCode: 'RS',
    unitLabel: 'Seluruh Unit (SKP 5 / PPI)',
    title: 'SKP 5: Kepatuhan Kebersihan Tangan (Hand Hygiene)',
    shortTitle: 'SKP 5 · Hand Hygiene (PPI)',
    targetValue: 85,
    targetOperator: '>=',
    targetDisplay: '>= 85%',
    unitMeasure: 'PERCENT',
    periodicity: 'MONTHLY',
    dataMode: 'AUTO_HYBRID',
    autoSourceNote: 'Tersinkronisasi dengan INM-01 (Kepatuhan Kebersihan Tangan)',
    linkedIndicatorIds: ['INM-01'],
    profile: {
      dasarPemikiran: 'Indikator dasar pencegahan Infeksi Terkait Pelayanan Kesehatan (HAIs).',
      dimensiMutu: 'Keselamatan',
      tujuan: 'Menurunkan risiko transmisi infeksi melalui kepatuhan 5 momen cuci tangan WHO.',
      definisiOperasional: 'Tindakan cuci tangan dengan sabun/air mengalir atau handrub alkohol 60–80% sesuai 5 momen WHO.',
      jenisIndikator: 'Proses',
      numeratorDesc: 'Jumlah tindakan kebersihan tangan yang dilakukan',
      denominatorDesc: 'Jumlah total peluang kebersihan tangan dalam periode observasi',
      kriteriaInklusi: 'Seluruh peluang kebersihan tangan pemberi pelayanan',
      kriteriaEksklusi: 'Tidak ada',
      formulaText: '(Jumlah tindakan kebersihan tangan / Total peluang) x 100%',
      metodePengumpulan: 'Observasi',
      sumberData: 'Hasil observasi Komite PPI RS',
      instrumen: 'Formulir Kepatuhan Kebersihan Tangan',
      besarSampel: 'Minimal 200 peluang',
      caraSampling: 'Non probability Sampling - Consecutive sampling',
      frekuensiAnalisis: 'Bulanan, Triwulanan, Tahunan',
      penanggungJawab: 'Komite PPI RS',
    },
  },
  {
    id: 'IMPRS-06',
    code: 'IMPRS-06',
    order: 19,
    category: 'IMP_RS',
    subCategory: 'Sasaran SKP 6',
    unitCode: 'RI',
    unitLabel: 'Instalasi Rawat Inap (SKP 6)',
    title: 'SKP 6: Kepatuhan Upaya Pencegahan Risiko Pasien Jatuh',
    shortTitle: 'SKP 6 · Pencegahan Pasien Jatuh',
    targetValue: 100,
    targetOperator: '>=',
    targetDisplay: '100%',
    unitMeasure: 'PERCENT',
    periodicity: 'MONTHLY',
    dataMode: 'AUTO_HYBRID',
    autoSourceNote: 'Tersinkronisasi dengan INM-11 (`ri_jatuh_3upaya`)',
    linkedIndicatorIds: ['INM-11'],
    profile: {
      dasarPemikiran: 'Mencegah cedera tambahan, perpanjangan LOS, dan risiko tuntutan akibat pasien jatuh di rumah sakit.',
      dimensiMutu: 'Keselamatan pasien',
      tujuan: 'Memastikan pelaksanaan 3 upaya pencegahan risiko jatuh pada pasien rawat inap berisiko tinggi.',
      definisiOperasional: 'Terlaksananya asesmen awal, asesmen ulang, dan intervensi pencegahan risiko jatuh sesuai standar RS.',
      jenisIndikator: 'Proses',
      numeratorDesc: 'Jumlah pasien rawat inap berisiko tinggi jatuh mendapat 3 upaya pencegahan',
      denominatorDesc: 'Jumlah pasien rawat inap berisiko tinggi jatuh yang diobservasi',
      kriteriaInklusi: 'Pasien rawat inap berisiko tinggi jatuh',
      kriteriaEksklusi: 'Pasien meninggal, gangguan jiwa pasca fase akut, menolak intervensi',
      formulaText: '(Pasien risiko tinggi jatuh dapat 3 upaya / Total pasien risiko tinggi jatuh) x 100%',
      metodePengumpulan: 'Retrospektif',
      sumberData: 'Rekam medis pasien',
      instrumen: 'Formulir Upaya Pencegahan Risiko Pasien Jatuh',
      besarSampel: 'Total sampel (<= 30) atau Slovin (> 30)',
      caraSampling: 'Stratified Random Sampling',
      frekuensiAnalisis: 'Bulanan, Triwulanan, Tahunan',
      penanggungJawab: 'Bidang Keperawatan dan Komite Keselamatan Pasien',
    },
  },
  {
    id: 'IMPRS-07',
    code: 'IMPRS-07',
    order: 20,
    category: 'IMP_RS',
    subCategory: 'Klinis Prioritas',
    unitCode: 'VK',
    unitLabel: 'VK / IBS (Klinis Prioritas)',
    title: 'Klinis Prioritas: Waktu Tanggap Operasi SC Emergensi (<= 30 Menit)',
    shortTitle: 'Klinis Prioritas · SC Emergensi',
    targetValue: 80,
    targetOperator: '>=',
    targetDisplay: '>= 80%',
    unitMeasure: 'PERCENT',
    periodicity: 'MONTHLY',
    dataMode: 'AUTO_HYBRID',
    autoSourceNote: 'Tersinkronisasi dengan INM-04 & IMU-VK-01 (`vk_sc_cito_30m`)',
    linkedIndicatorIds: ['INM-04', 'IMU-VK-01'],
    profile: {
      dasarPemikiran: 'Menyelamatkan ibu dan bayi sesuai layanan unggulan RS; keterlambatan menit berisiko kematian/brain damage.',
      dimensiMutu: 'Tepat waktu, Efektif, Keselamatan',
      tujuan: 'Memastikan kecepatan respon operasi SC emergensi kategori I <= 30 menit.',
      definisiOperasional: 'Waktu sejak diputuskan operasi SC emergensi kategori I hingga dimulainya insisi kulit <= 30 menit.',
      jenisIndikator: 'Proses',
      numeratorDesc: 'Jumlah pasien SC emergensi kategori I dilayani <= 30 menit',
      denominatorDesc: 'Jumlah pasien diputuskan SC emergensi kategori I',
      kriteriaInklusi: 'SC emergensi kategori I (ancaman langsung jiwa ibu/janin)',
      kriteriaEksklusi: 'Tidak ada',
      formulaText: '(Jumlah SC emergensi Kat. I <= 30 mnt / Total SC emergensi Kat. I) x 100%',
      metodePengumpulan: 'Retrospektif',
      sumberData: 'Rekam medik dan laporan operasi',
      instrumen: 'Formulir Waktu Tanggap Seksio Sesarea Emergensi',
      besarSampel: 'Total sampel',
      caraSampling: 'Total sampel',
      frekuensiAnalisis: 'Bulanan, Triwulanan, Tahunan',
      penanggungJawab: 'Direktur Pelayanan Medik dan Keperawatan',
    },
  },
  {
    id: 'IMPRS-08',
    code: 'IMPRS-08',
    order: 21,
    category: 'IMP_RS',
    subCategory: 'Tujuan Strategis RS',
    unitCode: 'RS',
    unitLabel: 'Bagian Humas (Tujuan Strategis)',
    title: 'Tujuan Strategis RS: Kepuasan Pasien (Indeks Semesteran)',
    shortTitle: 'Tujuan Strategis · Kepuasan Pasien',
    targetValue: 76.61,
    targetOperator: '>=',
    targetDisplay: '>= 76,61% (Indeks)',
    unitMeasure: 'INDEX',
    periodicity: 'SEMESTER',
    dataMode: 'AUTO_HYBRID',
    autoSourceNote: 'Tersinkronisasi dengan INM-13 (Kepuasan Pasien)',
    linkedIndicatorIds: ['INM-13'],
    profile: {
      dasarPemikiran: 'Reputasi, loyalitas, dan keberlangsungan operasional rumah sakit melalui outcome kepuasan masyarakat.',
      dimensiMutu: 'Berorientasi kepada pasien',
      tujuan: 'Mengukur tingkat kepuasan masyarakat berdasarkan 9 unsur PermenPAN-RB 14/2017.',
      definisiOperasional: 'Indeks kepuasan pasien hasil survei 9 unsur pelayanan publik secara semesteran.',
      jenisIndikator: 'Outcome',
      numeratorDesc: 'Tidak ada (berupa skor Indeks)',
      denominatorDesc: 'Tidak ada (sampel Krejcie & Morgan)',
      kriteriaInklusi: 'Seluruh pasien RS',
      kriteriaEksklusi: 'Pasien tidak kompeten mengisi tanpa keluarga pendamping',
      formulaText: '(Total nilai persepsi / Total unsur terisi) x 100%',
      metodePengumpulan: 'Survei (Semesteran)',
      sumberData: 'Hasil survei SKM',
      instrumen: 'Kuesioner 9 Unsur Kepuasan Pasien',
      besarSampel: 'Tabel sampel Krejcie & Morgan',
      caraSampling: 'Stratified Random Sampling',
      frekuensiAnalisis: 'Semesteran, Tahunan',
      penanggungJawab: 'Kepala Bagian Humas',
    },
  },
  {
    id: 'IMPRS-09',
    code: 'IMPRS-09',
    order: 22,
    category: 'IMP_RS',
    subCategory: 'Perbaikan Sistem',
    unitCode: 'RJ',
    unitLabel: 'Instalasi Rawat Jalan (Perbaikan Sistem)',
    title: 'Perbaikan Sistem: Waktu Tunggu Rawat Jalan (<= 60 Menit)',
    shortTitle: 'Perbaikan Sistem · Waktu Tunggu RJ',
    targetValue: 80,
    targetOperator: '>=',
    targetDisplay: '>= 80%',
    unitMeasure: 'PERCENT',
    periodicity: 'MONTHLY',
    dataMode: 'AUTO_HYBRID',
    autoSourceNote: 'Tersinkronisasi dengan INM-05 & IMU-RJ-01 (`rj_wait_le_60`)',
    linkedIndicatorIds: ['INM-05', 'IMU-RJ-01'],
    profile: {
      dasarPemikiran: 'Efisiensi proses dari pendaftaran, rekam medis, hingga dokter memeriksa; mengurangi sumber komplain terbesar di Rawat Jalan.',
      dimensiMutu: 'Berorientasi kepada pasien, Tepat waktu',
      tujuan: 'Meningkatkan efisiensi alur pelayanan rawat jalan agar waktu tunggu <= 60 menit.',
      definisiOperasional: 'Waktu sejak pasien kontak petugas pendaftaran hingga mendapat pelayanan dokter spesialis <= 60 menit.',
      jenisIndikator: 'Proses',
      numeratorDesc: 'Jumlah pasien rawat jalan waktu tunggu <= 60 menit',
      denominatorDesc: 'Jumlah pasien rawat jalan diobservasi',
      kriteriaInklusi: 'Pasien rawat jalan',
      kriteriaEksklusi: 'Pasien online datang > 60 menit dari jadwal; pasien dengan tindakan sebelumnya',
      formulaText: '(Jumlah pasien RJ waktu tunggu <= 60 mnt / Total diobservasi) x 100%',
      metodePengumpulan: 'Retrospektif',
      sumberData: 'Catatan pendaftaran & Rekam Medik RJ',
      instrumen: 'Formulir Waktu Tunggu Rawat Jalan',
      besarSampel: 'Total sampel (<= 30) atau Slovin (> 30)',
      caraSampling: 'Simple / Stratified Random Sampling',
      frekuensiAnalisis: 'Bulanan, Triwulanan, Tahunan',
      penanggungJawab: 'Kepala Instalasi Rawat Jalan',
    },
  },
  {
    id: 'IMPRS-10',
    code: 'IMPRS-10',
    order: 23,
    category: 'IMP_RS',
    subCategory: 'Manajemen Risiko',
    unitCode: 'PENDAFTARAN',
    unitLabel: 'Unit Pendaftaran / RM (Manajemen Risiko)',
    title: 'Manajemen Risiko: Kelengkapan Pengisian General Consent (6 Item)',
    shortTitle: 'Manajemen Risiko · General Consent',
    targetValue: 80,
    targetOperator: '>=',
    targetDisplay: '>= 80%',
    unitMeasure: 'PERCENT',
    periodicity: 'MONTHLY',
    dataMode: 'AUTO_HYBRID',
    autoSourceNote: 'Tersinkronisasi dengan IMU-REG-01 (Unit Pendaftaran)',
    linkedIndicatorIds: ['IMU-REG-01'],
    profile: {
      dasarPemikiran: 'Permenkes 6/2024 SPM RS. General Consent adalah instrumen pengendali risiko mediko-legal dan administratif fundamental.',
      dimensiMutu: 'Keselamatan Pasien, Efisiensi Administrasi, Kepastian Hukum',
      tujuan: 'Memberikan perlindungan hukum RS & Nakes serta memastikan pasien memahami hak dan kewajiban sebelum layanan.',
      definisiOperasional: 'Formulir General Consent lengkap 100% pada 6 poin: (1) Identitas Pasien & PJ, (2) Hubungan PJ, (3) Centang pilihan persetujuan/penolakan, (4) TTD & Nama Pasien/Wali, (5) TTD & Nama Petugas Saksi RS, (6) Tanggal & Jam.',
      jenisIndikator: 'Proses & Output',
      numeratorDesc: 'Jumlah formulir General Consent terisi lengkap 100% (6 poin)',
      denominatorDesc: 'Jumlah total sampel formulir General Consent yang diperiksa',
      kriteriaInklusi: 'Seluruh pasien baru (Rawat Jalan & Rawat Inap) di TPP',
      kriteriaEksklusi: 'Pasien lama yang General Consent-nya masih berlaku',
      formulaText: '(Jumlah General Consent Lengkap / Total Sampel diaudit) x 100%',
      metodePengumpulan: 'Audit Retrospektif atau Concurrent',
      sumberData: 'Berkas Rekam Medis (Lembar General Consent)',
      instrumen: 'Checklist Audit General Consent',
      besarSampel: 'Total populasi atau Sampling acak (misal 100 berkas/bulan)',
      caraSampling: 'Total sampling / Random sampling',
      frekuensiAnalisis: 'Bulanan',
      penanggungJawab: 'Kepala Instalasi Pendaftaran / Rekam Medis',
    },
  },

  // ======================== 39 IMU ACROSS 20 UNITS (Tabel 32–69) ========================
  // 1. Rawat Jalan (2)
  {
    id: 'IMU-RJ-01',
    code: 'IMU-RJ-01',
    order: 24,
    category: 'IMU',
    unitCode: 'RJ',
    unitLabel: 'Rawat Jalan',
    title: 'Waktu Tunggu Rawat Jalan <= 60 Menit',
    shortTitle: 'Waktu Tunggu RJ <= 60 mnt',
    targetValue: 80,
    targetOperator: '>=',
    targetDisplay: '>= 80%',
    unitMeasure: 'PERCENT',
    periodicity: 'MONTHLY',
    dataMode: 'AUTO_HYBRID',
    autoSourceNote: 'Agregasi otomatis dari checklist RJ (`rj_wait_le_60`) & sinkron INM-05',
    linkedIndicatorIds: ['INM-05', 'IMPRS-09'],
    profile: {
      dasarPemikiran: 'UU Rumah Sakit. Memastikan ketepatan pelayanan rawat jalan agar mencegah keterlambatan diagnosis dan komplain.',
      dimensiMutu: 'Berorientasi kepada pasien, Tepat waktu',
      tujuan: 'Tergambarnya waktu tunggu pasien di poliklinik sebagai dasar perbaikan layanan.',
      definisiOperasional: 'Waktu mulai kontak petugas pendaftaran hingga mendapat pelayanan dokter/dokter spesialis <= 60 menit.',
      jenisIndikator: 'Proses',
      numeratorDesc: 'Jumlah pasien rawat jalan dengan waktu tunggu <= 60 menit',
      denominatorDesc: 'Jumlah pasien rawat jalan yang diobservasi',
      kriteriaInklusi: 'Pasien yang berobat di rawat jalan',
      kriteriaEksklusi: 'Pasien online datang > 60 mnt dari jadwal; pasien ada tindakan sebelumnya',
      formulaText: '(Jumlah pasien RJ waktu tunggu <= 60 mnt / Total diobservasi) x 100%',
      metodePengumpulan: 'Retrospektif',
      sumberData: 'Catatan pendaftaran, Rekam Medik RJ, Formulir waktu tunggu',
      instrumen: 'Formulir Waktu Tunggu Rawat Jalan',
      besarSampel: 'Total sampel (<= 30) atau Slovin (> 30)',
      caraSampling: 'Simple / Stratified Random Sampling',
      frekuensiAnalisis: 'Bulanan, Triwulanan, Tahunan',
      penanggungJawab: 'Kepala Instalasi Rawat Jalan',
    },
  },
  {
    id: 'IMU-RJ-02',
    code: 'IMU-RJ-02',
    order: 25,
    category: 'IMU',
    unitCode: 'RJ',
    unitLabel: 'Rawat Jalan',
    title: 'Kesesuaian Jam Buka Pelayanan Rawat Jalan (08:00 WIB)',
    shortTitle: 'Kesesuaian Jam Buka 08:00 WIB',
    targetValue: 100,
    targetOperator: '>=',
    targetDisplay: '100%',
    unitMeasure: 'PERCENT',
    periodicity: 'MONTHLY',
    dataMode: 'AUTO_HYBRID',
    autoSourceNote: 'Agregasi otomatis dari checklist RJ (`rj_open_08`)',
    profile: {
      dasarPemikiran: 'UU Rumah Sakit. Ketidaksesuaian jam buka poliklinik menurunkan kepercayaan dan kepuasan pasien.',
      dimensiMutu: 'Berorientasi kepada pasien, Tepat waktu',
      tujuan: 'Tergambarnya kepatuhan jam buka pelayanan dokter spesialis pukul 08:00 WIB.',
      definisiOperasional: 'Jam dimulainya pelayanan dokter spesialis tepat pukul 08:00 WIB; perubahan jadwal harus diinformasikan minimal H-1.',
      jenisIndikator: 'Proses',
      numeratorDesc: 'Jumlah hari pelayanan rawat jalan yang buka tepat pukul 08:00 WIB',
      denominatorDesc: 'Jumlah hari pelayanan rawat jalan yang diobservasi',
      kriteriaInklusi: 'Hari pelayanan rawat jalan',
      kriteriaEksklusi: 'Perubahan jam buka akibat tindakan operasi emergensi oleh dokter spesialis',
      formulaText: '(Hari buka pukul 08:00 / Jumlah hari pelayanan RJ diobservasi) x 100%',
      metodePengumpulan: 'Retrospektif',
      sumberData: 'Papan informasi jadwal & RM pasien pertama dilayani',
      instrumen: 'Formulir Jam Buka Pelayanan Rawat Jalan',
      besarSampel: 'Total sampel (<= 30) atau Slovin (> 30)',
      caraSampling: 'Simple / Stratified Random Sampling',
      frekuensiAnalisis: 'Bulanan, Triwulanan, Tahunan',
      penanggungJawab: 'Kepala Instalasi Rawat Jalan',
    },
  },

  // 2. Rawat Inap (2)
  {
    id: 'IMU-RI-01',
    code: 'IMU-RI-01',
    order: 26,
    category: 'IMU',
    unitCode: 'RI',
    unitLabel: 'Rawat Inap',
    title: 'Kelengkapan Asesmen Awal Pasien Baru dalam 24 Jam',
    shortTitle: 'Asesmen Awal Pasien Baru <= 24 Jam',
    targetValue: 100,
    targetOperator: '>=',
    targetDisplay: '100%',
    unitMeasure: 'PERCENT',
    periodicity: 'MONTHLY',
    dataMode: 'AUTO_HYBRID',
    autoSourceNote: 'Agregasi otomatis dari checklist RI (`ri_asesmen_24h`)',
    profile: {
      dasarPemikiran: 'UU 17/2023 Kesehatan. Golden time 24 jam asesmen awal menjamin rencana asuhan tepat dan kesinambungan pelayanan.',
      dimensiMutu: 'Keselamatan Pasien, Kesinambungan Pelayanan, Ketepatan Waktu',
      tujuan: 'Memastikan seluruh pasien baru rawat inap memperoleh pengkajian awal medis & keperawatan lengkap <= 24 jam.',
      definisiOperasional: 'Terisinya lengkap formulir RM 1 (anamnesis, pemeriksaan fisik, diagnosis, rencana asuhan, tanggal, jam, TTD DPJP & perawat) maksimal 24 jam sejak masuk ruang rawat inap.',
      jenisIndikator: 'Proses',
      numeratorDesc: 'Jumlah rekam medis pasien baru asesmen awalnya terisi lengkap <= 24 jam',
      denominatorDesc: 'Jumlah pasien baru rawat inap yang diobservasi',
      kriteriaInklusi: 'Seluruh pasien baru masuk rawat inap (dari IGD maupun Poliklinik)',
      kriteriaEksklusi: 'Tidak ada',
      formulaText: '(Pengkajian awal pasien baru lengkap <= 24 jam / Total pasien baru RI) x 100%',
      metodePengumpulan: 'Retrospective / Concurrent',
      sumberData: 'Formulir RM 1 Asesmen Awal Medis & Keperawatan',
      instrumen: 'Formulir Pengkajian Awal Pasien Rawat Inap',
      besarSampel: 'Total sampel (<= 30) atau Slovin (> 30)',
      caraSampling: 'Total sampling',
      frekuensiAnalisis: 'Bulanan, Triwulanan, Tahunan',
      penanggungJawab: 'Kepala Instalasi Rawat Inap',
    },
  },
  {
    id: 'IMU-RI-02',
    code: 'IMU-RI-02',
    order: 27,
    category: 'IMU',
    unitCode: 'RI',
    unitLabel: 'Rawat Inap',
    title: 'Kepuasan Pasien Rawat Inap (Indeks Semesteran)',
    shortTitle: 'Kepuasan Pasien Rawat Inap',
    targetValue: 90,
    targetOperator: '>=',
    targetDisplay: '>= 90% (Indeks)',
    unitMeasure: 'INDEX',
    periodicity: 'SEMESTER',
    dataMode: 'MANUAL',
    profile: {
      dasarPemikiran: 'UU Pelayanan Publik & PermenPAN-RB 14/2017 tentang Survei Kepuasan Masyarakat.',
      dimensiMutu: 'Berorientasi kepada pasien',
      tujuan: 'Mengukur tingkat kepuasan pasien rawat inap sebagai dasar perbaikan mutu ruang perawatan.',
      definisiOperasional: 'Indeks kepuasan pasien rawat inap terhadap 9 unsur pelayanan publik secara semesteran.',
      jenisIndikator: 'Outcome',
      numeratorDesc: 'Tidak ada (berupa skor Indeks)',
      denominatorDesc: 'Tidak ada (sampel Krejcie & Morgan)',
      kriteriaInklusi: 'Seluruh pasien rawat inap',
      kriteriaEksklusi: 'Pasien tidak kompeten mengisi kuesioner tanpa keluarga pendamping',
      formulaText: '(Total nilai persepsi responden RI / Total unsur terisi) x 100%',
      metodePengumpulan: 'Survei (Semesteran)',
      sumberData: 'Hasil survei kuesioner rawat inap',
      instrumen: 'Kuesioner 9 Unsur Kepuasan Pasien',
      besarSampel: 'Tabel sampel Krejcie dan Morgan',
      caraSampling: 'Stratified Random Sampling',
      frekuensiAnalisis: 'Semesteran, Tahunan',
      penanggungJawab: 'Kepala Bagian Humas',
    },
  },

  // 3. IGD (1)
  {
    id: 'IMU-IGD-01',
    code: 'IMU-IGD-01',
    order: 28,
    category: 'IMU',
    unitCode: 'IGD',
    unitLabel: 'IGD',
    title: 'Kecepatan Waktu Tanggap Darurat (Respon Time <= 5 Menit)',
    shortTitle: 'Respon Time IGD <= 5 Menit',
    targetValue: 100,
    targetOperator: '>=',
    targetDisplay: '100%',
    unitMeasure: 'PERCENT',
    periodicity: 'MONTHLY',
    dataMode: 'AUTO_HYBRID',
    autoSourceNote: 'Agregasi otomatis dari data IGD (`state.igd`) & checklist IGD (`igd_respon_le_5`)',
    profile: {
      dasarPemikiran: 'Permenkes 47/2018 Kegawatdaruratan & Kepmenkes 856/2009 Standar IGD yang mensyaratkan waktu tanggap dokter < 5 menit.',
      dimensiMutu: 'Berorientasi kepada pasien, Tepat waktu',
      tujuan: 'Menurunkan angka kematian dan kecacatan akibat keterlambatan penanganan gawat darurat.',
      definisiOperasional: 'Selisih waktu sejak pasien gawat darurat tiba di pintu IGD hingga diperiksa dokter / mendapat pertolongan pertama <= 5 menit.',
      jenisIndikator: 'Proses',
      numeratorDesc: 'Jumlah pasien gawat darurat dilayani <= 5 menit sejak tiba di IGD',
      denominatorDesc: 'Jumlah pasien gawat darurat IGD yang diobservasi',
      kriteriaInklusi: 'Seluruh pasien IGD (Triase Merah, Kuning, Hijau) yang butuh pemeriksaan dokter',
      kriteriaEksklusi: 'Situasi bencana massal (disaster), pasien non-gawat darurat, pasien DOA',
      formulaText: '(Jumlah pasien IGD dilayani <= 5 mnt / Total pasien IGD diobservasi) x 100%',
      metodePengumpulan: 'Concurrent (Sensus Harian)',
      sumberData: 'Kartu Status IGD / Formulir Triase',
      instrumen: 'Formulir Rekam Medis Catatan Jam Datang vs Jam Diperiksa',
      besarSampel: 'Total sampel (<= 30) atau Slovin (> 30)',
      caraSampling: 'Total sampling',
      frekuensiAnalisis: 'Bulanan, Triwulanan, Tahunan',
      penanggungJawab: 'Kepala Instalasi Gawat Darurat',
    },
  },

  // 4. ICU (2)
  {
    id: 'IMU-ICU-01',
    code: 'IMU-ICU-01',
    order: 29,
    category: 'IMU',
    unitCode: 'ICU',
    unitLabel: 'ICU',
    title: 'Tidak Adanya Kejadian Pasien Jatuh Berakibat Kecacatan/Kematian',
    shortTitle: 'Kejadian Pasien Jatuh Berat/Mati (ICU)',
    targetValue: 0,
    targetOperator: '<=',
    targetDisplay: '0%',
    unitMeasure: 'PERCENT',
    periodicity: 'MONTHLY',
    dataMode: 'AUTO_HYBRID',
    autoSourceNote: 'Agregasi otomatis dari checklist ICU (`icu_fall_severe`) / IKP ICU (Profil Resmi Tabel 37: target 0%)',
    profile: {
      dasarPemikiran: 'Permenkes 11/2017 Keselamatan Pasien. Cedera berat/kematian akibat jatuh adalah Kejadian Sentinel yang dapat dicegah.',
      dimensiMutu: 'Keselamatan (Safety)',
      tujuan: 'Mencegah cedera permanen/kematian akibat jatuh pada pasien ICU.',
      definisiOperasional: 'Persentase kejadian pasien ICU jatuh yang mengakibatkan kecacatan permanen atau kematian dibanding total pasien dirawat (Profil Resmi Tabel 37: Target 0%).',
      jenisIndikator: 'Outcome & Indikator Sentinel',
      numeratorDesc: 'Jumlah kejadian pasien ICU jatuh yang mengakibatkan kecacatan atau kematian',
      denominatorDesc: 'Jumlah seluruh pasien yang dirawat di ICU pada periode yang sama',
      kriteriaInklusi: 'Semua pasien ICU mengalami insiden jatuh dengan cedera berat atau kematian',
      kriteriaEksklusi: 'Jatuh tanpa cedera/cedera ringan; jatuh disengaja (percobaan bunuh diri)',
      formulaText: '(Jumlah pasien jatuh cacat/mati / Jumlah seluruh pasien dirawat ICU) x 100%',
      metodePengumpulan: 'Pelaporan IKP secara concurrent',
      sumberData: 'Laporan Insiden Keselamatan Pasien',
      instrumen: 'Formulir Laporan Insiden Internal',
      besarSampel: 'Total sampling',
      caraSampling: 'Total sampling',
      frekuensiAnalisis: 'Bulanan, Triwulanan, Tahunan',
      penanggungJawab: 'Kepala Instalasi ICU',
    },
  },
  {
    id: 'IMU-ICU-02',
    code: 'IMU-ICU-02',
    order: 30,
    category: 'IMU',
    unitCode: 'ICU',
    unitLabel: 'ICU',
    title: 'Pasien Kembali ke Perawatan Intensif (ICU) Kasus Sama < 72 Jam',
    shortTitle: 'Readmisi ICU < 72 Jam (Kasus Sama)',
    targetValue: 3,
    targetOperator: '<',
    targetDisplay: '< 3%',
    unitMeasure: 'PERCENT',
    periodicity: 'MONTHLY',
    dataMode: 'AUTO_HYBRID',
    autoSourceNote: 'Agregasi otomatis dari checklist ICU (`icu_readmit_72h`) & data IPI (`state.ipi`)',
    profile: {
      dasarPemikiran: 'Kepmenkes 129/2008 SPM RS. Readmisi dini < 72 jam menandakan perawatan awal atau stabilisasi pindah ruang belum optimal.',
      dimensiMutu: 'Berorientasi kepada pasien',
      tujuan: 'Mengukur efektivitas layanan intensif dengan melacak readmisi ICU < 72 jam kasus sama.',
      definisiOperasional: 'Jumlah pasien dirawat kembali ke ICU dari ruang rawat inap dengan kasus medis yang sama dalam < 72 jam sejak keluar ICU.',
      jenisIndikator: 'Proses',
      numeratorDesc: 'Jumlah pasien kembali ke ICU dengan kasus sama < 72 jam',
      denominatorDesc: 'Jumlah seluruh pasien yang keluar dari ICU (hidup) pada periode yang sama',
      kriteriaInklusi: 'Semua pasien keluar hidup dari ICU',
      kriteriaEksklusi: 'Tidak ada',
      formulaText: '(Jumlah pasien kembali ICU kasus sama < 72 jam / Pasien keluar hidup ICU) x 100%',
      metodePengumpulan: 'Retrospektif',
      sumberData: 'Rekam medis & CPPT ICU',
      instrumen: 'Formulir CPPT & Register ICU',
      besarSampel: 'Total sampel (<= 30) atau Slovin (> 30)',
      caraSampling: 'Total sampling',
      frekuensiAnalisis: 'Bulanan, Triwulanan, Tahunan',
      penanggungJawab: 'Kepala Instalasi ICU',
    },
  },

  // 5. PICU (2)
  {
    id: 'IMU-PICU-01',
    code: 'IMU-PICU-01',
    order: 31,
    category: 'IMU',
    unitCode: 'PICU',
    unitLabel: 'PICU',
    title: 'Pasien Kembali ke Perawatan PICU Kasus Sama < 48 Jam',
    shortTitle: 'Readmisi PICU < 48 Jam (Kasus Sama)',
    targetValue: 3,
    targetOperator: '<',
    targetDisplay: '< 3%',
    unitMeasure: 'PERCENT',
    periodicity: 'MONTHLY',
    dataMode: 'AUTO_HYBRID',
    autoSourceNote: 'Agregasi otomatis dari checklist PICU (`picu_readmit_48h`) (Profil Resmi Tabel 39: target < 3%)',
    profile: {
      dasarPemikiran: 'Kepmenkes 129/2008 SPM RS. Memantau kualitas stabilisasi pasien anak sebelum pindah ruang rawat biasa.',
      dimensiMutu: 'Berorientasi kepada pasien',
      tujuan: 'Melacak persentase pasien anak yang harus kembali ke PICU <= 48 jam dengan diagnosis sama.',
      definisiOperasional: 'Pasien anak yang sudah alih rawat dari PICU ke bangsal namun memburuk dan masuk kembali ke PICU <= 48 jam dengan kasus/komplikasi berhubungan (Profil Resmi Tabel 39: Target < 3%).',
      jenisIndikator: 'Outcome',
      numeratorDesc: 'Jumlah pasien kembali dirawat di PICU <= 48 jam dengan kasus sama',
      denominatorDesc: 'Jumlah seluruh pasien keluar hidup dari PICU pada periode sama',
      kriteriaInklusi: 'Semua pasien readmission ke PICU dari rawat inap <= 48 jam',
      kriteriaEksklusi: 'Planned readmission pasca operasi elektif; diagnosis baru yang tidak berhubungan',
      formulaText: '(Jumlah pasien kembali PICU <= 48 jam / Pasien keluar hidup PICU) x 100%',
      metodePengumpulan: 'Retrospektif',
      sumberData: 'Buku Register Masuk & Keluar PICU, CPPT',
      instrumen: 'Formulir CPPT',
      besarSampel: 'Total sampel (<= 30) atau Slovin (> 30)',
      caraSampling: 'Total sampling',
      frekuensiAnalisis: 'Bulanan, Triwulanan, Tahunan',
      penanggungJawab: 'Kepala Instalasi PICU',
    },
  },
  {
    id: 'IMU-PICU-02',
    code: 'IMU-PICU-02',
    order: 32,
    category: 'IMU',
    unitCode: 'PICU',
    unitLabel: 'PICU',
    title: 'Persentase Pasien PICU Pindah ke Ruang Rawat Inap dalam Keadaan Stabil',
    shortTitle: 'Pasien PICU Pindah RI Stabil',
    targetValue: 85,
    targetOperator: '>=',
    targetDisplay: '>= 85%',
    unitMeasure: 'PERCENT',
    periodicity: 'MONTHLY',
    dataMode: 'AUTO_HYBRID',
    autoSourceNote: 'Agregasi otomatis dari checklist PICU (`picu_transfer_stabil`)',
    profile: {
      dasarPemikiran: 'Pasien anak memiliki cadangan fisiologis terbatas; pemindahan sebelum stabil berisiko Code Blue di bangsal.',
      dimensiMutu: 'Keselamatan, Efektivitas, Kesinambungan Pelayanan',
      tujuan: 'Menjamin pasien anak dipindahkan dari PICU memenuhi kriteria stabilitas fisiologis.',
      definisiOperasional: 'Pasien keluar PICU menuju bangsal yang memenuhi kriteria stabil hemodinamik, respirasi, dan neurologis sesuai panduan DPJP.',
      jenisIndikator: 'Outcome',
      numeratorDesc: 'Jumlah pasien PICU pindah ke Rawat Inap dalam kondisi STABIL',
      denominatorDesc: 'Jumlah total pasien PICU dipindahkan ke Rawat Inap dalam bulan sama',
      kriteriaInklusi: 'Semua pasien PICU yang diputuskan alih rawat ke ruang rawat inap',
      kriteriaEksklusi: 'Pasien meninggal di PICU, APS/PAP, rujuk RS lain, atau pulang langsung',
      formulaText: '(Jumlah pasien pindah stabil / Seluruh pasien pindah ke rawat inap) x 100%',
      metodePengumpulan: 'Retrospektif (CPPT) / Concurrent (Ceklis Transfer)',
      sumberData: 'Catatan pemindahan pasien PICU',
      instrumen: 'Checklist Transfer & CPPT',
      besarSampel: 'Total sampel (<= 30) atau Slovin (> 30)',
      caraSampling: 'Total sampling',
      frekuensiAnalisis: 'Bulanan, Triwulanan, Tahunan',
      penanggungJawab: 'Kepala Instalasi PICU',
    },
  },

  // 6. NICU (2)
  {
    id: 'IMU-NICU-01',
    code: 'IMU-NICU-01',
    order: 33,
    category: 'IMU',
    unitCode: 'NICU',
    unitLabel: 'NICU',
    title: 'Kemampuan Menangani BBLR (1500 – 2500 gram)',
    shortTitle: 'Kemampuan Menangani BBLR',
    targetValue: 80,
    targetOperator: '>=',
    targetDisplay: '>= 80%',
    unitMeasure: 'PERCENT',
    periodicity: 'MONTHLY',
    dataMode: 'AUTO_HYBRID',
    autoSourceNote: 'Agregasi otomatis dari checklist NICU (`nicu_bblr_hidup`) (Profil Resmi Tabel 40: target >= 80%)',
    profile: {
      dasarPemikiran: 'BBLR penyebab utama kematian neonatal; memastikan kompetensi termoregulasi, nutrisi, dan pencegahan infeksi.',
      dimensiMutu: 'Keselamatan dan Kompetensi Teknis',
      tujuan: 'Menurunkan angka kematian bayi BBLR dan memastikan pulang dalam kondisi sehat.',
      definisiOperasional: 'Persentase bayi berat badan lahir 1500–2500 gram yang dirawat di NICU/Perinatologi dan berhasil pulang hidup/sembuh (Profil Resmi Tabel 40: Target >= 80%).',
      jenisIndikator: 'Outcome',
      numeratorDesc: 'Jumlah bayi BBLR (1500–2500 gr) yang pulang hidup/sembuh',
      denominatorDesc: 'Jumlah seluruh bayi BBLR (1500–2500 gr) yang dirawat pada periode sama',
      kriteriaInklusi: 'Semua bayi baru lahir 1500–2500 gr dirawat di RS',
      kriteriaEksklusi: 'Kelainan kongenital berat fatal, BBLSR < 1500 gr / > 2500 gr, rujukan moribund',
      formulaText: '(Jumlah BBLR pulang hidup / Seluruh BBLR dirawat) x 100%',
      metodePengumpulan: 'Retrospective',
      sumberData: 'Register Perinatologi / NICU dan Rekam Medis',
      instrumen: 'Formulir Sensus Harian Perinatologi / Register Pasien Pulang',
      besarSampel: 'Total sampel (<= 30) atau Slovin (> 30)',
      caraSampling: 'Total sampling',
      frekuensiAnalisis: 'Bulanan, Triwulanan, Tahunan',
      penanggungJawab: 'Kepala Instalasi NICU',
    },
  },
  {
    id: 'IMU-NICU-02',
    code: 'IMU-NICU-02',
    order: 34,
    category: 'IMU',
    unitCode: 'NICU',
    unitLabel: 'NICU',
    title: 'Keberhasilan Penanganan Asfiksia Neonatorum',
    shortTitle: 'Penanganan Asfiksia Neonatorum',
    targetValue: 80,
    targetOperator: '>=',
    targetDisplay: '>= 80%',
    unitMeasure: 'PERCENT',
    periodicity: 'MONTHLY',
    dataMode: 'AUTO_HYBRID',
    autoSourceNote: 'Agregasi otomatis dari checklist NICU (`nicu_asfiksia_hidup`)',
    profile: {
      dasarPemikiran: 'Asfiksia neonatorum penyebab utama kematian bayi baru lahir; penanganan Golden Minute menentukan prognosis.',
      dimensiMutu: 'Keselamatan dan Kompetensi Teknis',
      tujuan: 'Menurunkan mortalitas bayi akibat asfiksia dan mencegah kecacatan hipoksia.',
      definisiOperasional: 'Bayi baru lahir dengan APGAR Score < 7 menit ke-1 yang berhasil diselamatkan (hidup) dan pernapasan stabil setelah resusitasi neonatus.',
      jenisIndikator: 'Outcome',
      numeratorDesc: 'Jumlah bayi asfiksia yang berhasil ditangani (hidup)',
      denominatorDesc: 'Jumlah seluruh bayi lahir dengan asfiksia pada periode sama',
      kriteriaInklusi: 'Semua bayi baru lahir didiagnosis Asfiksia (APGAR < 7) di VK atau OK',
      kriteriaEksklusi: 'Stillbirth/IUFD, kelainan kongenital mayor lethal, BBLSR < 1000 gr',
      formulaText: '(Jumlah bayi asfiksia hidup / Seluruh bayi asfiksia) x 100%',
      metodePengumpulan: 'Retrospective',
      sumberData: 'Register Persalinan, Register Perinatologi, Rekam Medis',
      instrumen: 'Formulir Sensus Harian / Buku Register',
      besarSampel: 'Total sampel (<= 30) atau Slovin (> 30)',
      caraSampling: 'Total sampling',
      frekuensiAnalisis: 'Bulanan, Triwulanan, Tahunan',
      penanggungJawab: 'Kepala Instalasi NICU',
    },
  },

  // 7. Perina (3)
  {
    id: 'IMU-PERINA-01',
    code: 'IMU-PERINA-01',
    order: 35,
    category: 'IMU',
    unitCode: 'PERINA',
    unitLabel: 'Perinatologi (Perina)',
    title: 'Pelaksanaan IMD Pada Bayi Baru Lahir Segera Selama 1 Jam',
    shortTitle: 'Pelaksanaan IMD 1 Jam',
    targetValue: 80,
    targetOperator: '>=',
    targetDisplay: '>= 80%',
    unitMeasure: 'PERCENT',
    periodicity: 'MONTHLY',
    dataMode: 'AUTO_HYBRID',
    autoSourceNote: 'Agregasi otomatis dari checklist Perina (`perina_imd_1h`)',
    profile: {
      dasarPemikiran: 'PP No. 33 Tahun 2012 tentang Pemberian ASI Eksklusif mewajibkan IMD minimal 1 jam segera setelah lahir.',
      dimensiMutu: 'Berorientasi kepada pasien, Tepat waktu',
      tujuan: 'Mengidentifikasi keberhasilan pelaksanaan Inisiasi Menyusu Dini selama 1 jam.',
      definisiOperasional: 'Kontak kulit langsung (skin-to-skin) bayi baru lahir bugar di dada ibu minimal 1 jam segera pasca persalinan.',
      jenisIndikator: 'Proses (Retrospektif)',
      numeratorDesc: 'Jumlah pelaksanaan IMD selama 1 jam pada bayi baru lahir',
      denominatorDesc: 'Jumlah total persalinan/kelahiran yang memenuhi kriteria',
      kriteriaInklusi: 'Bayi lahir cukup bulan bugar melalui persalinan normal, alat, atau SC',
      kriteriaEksklusi: 'Ibu komplikasi mengancam jiwa (HPP/PEB), bayi prematur/BBLR, kelainan bawaan berat, kontraindikasi menyusui, hipotermia < 36,5°C',
      formulaText: '(Jumlah pelaksanaan IMD 1 jam / Total persalinan inklusi) x 100%',
      metodePengumpulan: 'Total sampling',
      sumberData: 'Rekam medis pasien',
      instrumen: 'Lembar Observasi Implementasi IMD',
      besarSampel: 'Total sampel (<= 30) atau Slovin (> 30)',
      caraSampling: 'Total sampling',
      frekuensiAnalisis: 'Bulanan, Triwulanan, Tahunan',
      penanggungJawab: 'Kepala Instalasi Perina',
    },
  },
  {
    id: 'IMU-PERINA-02',
    code: 'IMU-PERINA-02',
    order: 36,
    category: 'IMU',
    unitCode: 'PERINA',
    unitLabel: 'Perinatologi (Perina)',
    title: 'Pelaksanaan Perawatan Metode Kanguru (PMK)',
    shortTitle: 'Perawatan Metode Kanguru (PMK)',
    targetValue: 80,
    targetOperator: '>=',
    targetDisplay: '>= 80%',
    unitMeasure: 'PERCENT',
    periodicity: 'MONTHLY',
    dataMode: 'AUTO_HYBRID',
    autoSourceNote: 'Agregasi otomatis dari checklist Perina (`perina_pmk`)',
    profile: {
      dasarPemikiran: 'UU Kesehatan; PMK pada bayi BBLR/prematur stabil berfungsi menstabilkan suhu tubuh setara inkubator dan mendukung ASI eksklusif.',
      dimensiMutu: 'Berorientasi kepada pasien',
      tujuan: 'Mengukur persentase pelaksanaan PMK pada bayi BBLR atau prematur stabil.',
      definisiOperasional: 'Kontak kulit ke kulit dini dan kontinu bayi BBLR/prematur (< 2500 gr) stabil di dada ibu/ayah.',
      jenisIndikator: 'Proses (Retrospektif)',
      numeratorDesc: 'Jumlah pelaksanaan PMK pada bayi BBLR/prematur',
      denominatorDesc: 'Jumlah total bayi BBLR atau prematur yang memenuhi kriteria',
      kriteriaInklusi: 'Bayi BBLR (< 2500 gr) stabil klinis, refleks isap baik, pengasuh siap',
      kriteriaEksklusi: 'Kondisi tidak stabil/distres napas berat, BB > 2500 gr, kelainan kongenital sianotik, pengasuh sakit/menolak',
      formulaText: '(Jumlah pelaksanaan PMK / Total bayi BBLR atau prematur inklusi) x 100%',
      metodePengumpulan: 'Total sampling',
      sumberData: 'Rekam medis pasien',
      instrumen: 'Lembar Observasi Perawatan PMK',
      besarSampel: 'Total sampel (<= 30) atau Slovin (> 30)',
      caraSampling: 'Total sampling',
      frekuensiAnalisis: 'Bulanan, Triwulanan, Tahunan',
      penanggungJawab: 'Kepala Instalasi Perina',
    },
  },
  {
    id: 'IMU-PERINA-03',
    code: 'IMU-PERINA-03',
    order: 37,
    category: 'IMU',
    unitCode: 'PERINA',
    unitLabel: 'Perinatologi (Perina)',
    title: 'Edukasi Pemberian ASI Eksklusif',
    shortTitle: 'Edukasi ASI Eksklusif',
    targetValue: 80,
    targetOperator: '>=',
    targetDisplay: '>= 80%',
    unitMeasure: 'PERCENT',
    periodicity: 'MONTHLY',
    dataMode: 'AUTO_HYBRID',
    autoSourceNote: 'Agregasi otomatis dari checklist Perina (`perina_edukasi_asi`) (Profil Resmi Tabel 44: target >= 80%)',
    profile: {
      dasarPemikiran: 'UU Kesehatan; edukasi terstruktur kepada ibu meningkatkan pengetahuan dan keberhasilan ASI eksklusif 0–6 bulan.',
      dimensiMutu: 'Berorientasi kepada pasien',
      tujuan: 'Mengukur pelaksanaan edukasi pemberian ASI Eksklusif kepada orang tua bayi di Perinatologi.',
      definisiOperasional: 'Penyuluhan terstruktur tentang definisi, cara, dan manfaat ASI eksklusif 0–6 bulan terdokumentasi pada catatan edukasi terintegrasi (Profil Resmi Tabel 44: Target >= 80%).',
      jenisIndikator: 'Proses (Retrospektif)',
      numeratorDesc: 'Jumlah pelaksanaan edukasi pemberian ASI Eksklusif',
      denominatorDesc: 'Jumlah total bayi yang dirawat di perinatologi',
      kriteriaInklusi: 'Semua orang tua (ibu) bayi yang dirawat di Perina',
      kriteriaEksklusi: 'Orang tua menolak edukasi, penyakit metabolik bawaan (galaktosemia), kelainan fisik mulut parah',
      formulaText: '(Jumlah edukasi ASI Eksklusif / Total bayi dirawat di Perina) x 100%',
      metodePengumpulan: 'Total sampling',
      sumberData: 'Catatan edukasi pasien terintegrasi',
      instrumen: 'Lembar Catatan Edukasi Pasien Terintegrasi',
      besarSampel: 'Total sampel (<= 30) atau Slovin (> 30)',
      caraSampling: 'Total sampling',
      frekuensiAnalisis: 'Bulanan, Triwulanan, Tahunan',
      penanggungJawab: 'Kepala Instalasi Perina',
    },
  },

  // 8. IBS (2)
  {
    id: 'IMU-IBS-01',
    code: 'IMU-IBS-01',
    order: 38,
    category: 'IMU',
    unitCode: 'IBS',
    unitLabel: 'IBS / OK',
    title: 'Kepatuhan Pelaksanaan Sign In – Time Out – Sign Out pada Pasien Operasi',
    shortTitle: 'Sign In – Time Out – Sign Out',
    targetValue: 100,
    targetOperator: '>=',
    targetDisplay: '100%',
    unitMeasure: 'PERCENT',
    periodicity: 'MONTHLY',
    dataMode: 'AUTO_HYBRID',
    autoSourceNote: 'Agregasi otomatis dari checklist IBS (`ibs_ssc_lengkap`) & sinkron IMPRS-04',
    linkedIndicatorIds: ['IMPRS-04'],
    profile: {
      dasarPemikiran: 'UU Rumah Sakit; mencegah kesalahan sisi, prosedur, dan pasien operasi.',
      dimensiMutu: 'Keselamatan pasien',
      tujuan: 'Memastikan kepatuhan lengkap Surgical Safety Checklist pada seluruh tindakan bedah.',
      definisiOperasional: 'Terlaksananya Sign In, Time Out, dan Sign Out secara lengkap dihadiri tim bedah dan anestesi.',
      jenisIndikator: 'Proses',
      numeratorDesc: 'Jumlah pelaksanaan Sign In, Time Out, dan Sign Out lengkap sesuai standar',
      denominatorDesc: 'Jumlah pasien operasi pada periode tersebut',
      kriteriaInklusi: 'Seluruh pasien operasi anestesi umum dan spinal',
      kriteriaEksklusi: 'Tidak ada',
      formulaText: '(Jumlah SSC lengkap / Jumlah pasien operasi) x 100%',
      metodePengumpulan: 'Concurrent',
      sumberData: 'BRM pasien operasi',
      instrumen: 'Formulir Sign In, Time Out, dan Sign Out',
      besarSampel: 'Total sampel (<= 30) atau Slovin (> 30)',
      caraSampling: 'Total sampling',
      frekuensiAnalisis: 'Triwulanan, Tahunan',
      penanggungJawab: 'Kepala Instalasi Bedah Sentral, PIC Data',
    },
  },
  {
    id: 'IMU-IBS-02',
    code: 'IMU-IBS-02',
    order: 39,
    category: 'IMU',
    unitCode: 'IBS',
    unitLabel: 'IBS / OK',
    title: 'Tidak Ada Kejadian Tertinggalnya Benda Asing Setelah Operasi',
    shortTitle: 'Zero Benda Asing Pasca Operasi',
    targetValue: 100,
    targetOperator: '>=',
    targetDisplay: '100%',
    unitMeasure: 'PERCENT',
    periodicity: 'MONTHLY',
    dataMode: 'AUTO_HYBRID',
    autoSourceNote: 'Agregasi otomatis dari checklist IBS (`ibs_zero_foreign`)',
    profile: {
      dasarPemikiran: 'UU Rumah Sakit; tertinggalnya benda asing pasca operasi adalah kejadian sentinel yang mengancam nyawa.',
      dimensiMutu: 'Keselamatan pasien',
      tujuan: 'Tergambarnya keselamatan pasien pembedahan tanpa kejadian benda asing tertinggal.',
      definisiOperasional: 'Tindakan pembedahan tanpa tertinggalnya kassa, kapas, gunting, atau instrumen bedah dalam tubuh pasien.',
      jenisIndikator: 'Proses',
      numeratorDesc: 'Jumlah tindakan operasi tanpa kejadian benda asing tertinggal',
      denominatorDesc: 'Jumlah seluruh pasien operasi pada periode tersebut',
      kriteriaInklusi: 'Semua pasien yang dilakukan tindakan operasi',
      kriteriaEksklusi: 'Tidak ada',
      formulaText: '(Jumlah operasi tanpa benda asing tertinggal / Total operasi) x 100%',
      metodePengumpulan: 'Observasi',
      sumberData: 'Catatan operasi pasien',
      instrumen: 'Formulir Laporan Operasi Pasien',
      besarSampel: 'Total sampel (<= 30) atau Slovin (> 30)',
      caraSampling: 'Total sampling',
      frekuensiAnalisis: 'Triwulanan, Tahunan',
      penanggungJawab: 'Kepala Instalasi Bedah Sentral, PIC Data',
    },
  },

  // 9. VK (2)
  {
    id: 'IMU-VK-01',
    code: 'IMU-VK-01',
    order: 40,
    category: 'IMU',
    unitCode: 'VK',
    unitLabel: 'VK / Bersalin',
    title: 'Waktu Tanggap Operasi Seksio Sesarea Cito <= 30 Menit',
    shortTitle: 'Waktu Tanggap SC Cito <= 30 mnt',
    targetValue: 100,
    targetOperator: '>=',
    targetDisplay: '100%',
    unitMeasure: 'PERCENT',
    periodicity: 'MONTHLY',
    dataMode: 'AUTO_HYBRID',
    autoSourceNote: 'Agregasi otomatis dari checklist VK (`vk_sc_cito_30m`) (Profil Resmi Tabel 47: target 100%)',
    linkedIndicatorIds: ['INM-04', 'IMPRS-07'],
    profile: {
      dasarPemikiran: 'Permenkes 6/2024 SPM RS & standar internasional Decision to Delivery Interval (DDI <= 30 menit) untuk crash section.',
      dimensiMutu: 'Keselamatan, Ketepatan Waktu, Berfokus pada Pasien',
      tujuan: 'Menurunkan mortalitas/morbiditas ibu dan bayi serta memastikan kesiapan tim emergensi VK & OK.',
      definisiOperasional: 'Rentang waktu sejak keputusan SC Cito Grade 1 oleh DPJP hingga insisi kulit <= 30 menit (Profil Resmi Tabel 47: Target 100%).',
      jenisIndikator: 'Proses',
      numeratorDesc: 'Jumlah pasien SC Cito (Grade 1) dilayani dalam <= 30 menit',
      denominatorDesc: 'Jumlah seluruh pasien SC Cito (Grade 1) pada periode sama',
      kriteriaInklusi: 'SC Cito Grade 1 (fetal distress, prolaps tali pusat, perdarahan antepartum masif, ruptur uteri)',
      kriteriaEksklusi: 'SC Elektif, SC Grade 2/3, pasien/keluarga menunda informed consent',
      formulaText: '(Jumlah SC Cito <= 30 mnt / Total SC Cito Grade 1) x 100%',
      metodePengumpulan: 'Total sampling',
      sumberData: 'CPPT, Laporan Operasi, Formulir Pemantauan Mutu Unit',
      instrumen: 'Formulir Audit Waktu Tanggap SC Cito',
      besarSampel: 'Total sampling',
      caraSampling: 'Total sampling',
      frekuensiAnalisis: 'Bulanan, Triwulanan, Tahunan',
      penanggungJawab: 'Kepala Instalasi VK',
    },
  },
  {
    id: 'IMU-VK-02',
    code: 'IMU-VK-02',
    order: 41,
    category: 'IMU',
    unitCode: 'VK',
    unitLabel: 'VK / Bersalin',
    title: 'Penanganan Pre Eklamsi / Eklamsi Sesuai Protap',
    shortTitle: 'Penanganan PEB / Eklamsia',
    targetValue: 100,
    targetOperator: '>=',
    targetDisplay: '100%',
    unitMeasure: 'PERCENT',
    periodicity: 'MONTHLY',
    dataMode: 'AUTO_HYBRID',
    autoSourceNote: 'Agregasi otomatis dari checklist VK (`vk_peb_protap`)',
    profile: {
      dasarPemikiran: 'Permenkes 6/2024 SPM RS; MgSO4 adalah gold standard menurunkan risiko eklamsia 50% dan kematian ibu.',
      dimensiMutu: 'Keselamatan, Efektivitas, Kompetensi Teknis',
      tujuan: 'Mencegah kejang eklamsia, stroke akibat hipertensi berat, dan menurunkan AKI.',
      definisiOperasional: 'Tata laksana PEB/Eklamsia sesuai PPK meliputi MgSO4 (loading & maintenance), anti-hipertensi bila TD >= 160/110 mmHg, dan pemantauan tanda keracunan MgSO4.',
      jenisIndikator: 'Proses (Retrospektif)',
      numeratorDesc: 'Jumlah pasien PEB/Eklamsia mendapat penatalaksanaan lengkap sesuai protokol',
      denominatorDesc: 'Jumlah seluruh pasien diagnosis tegak PEB/Eklamsia',
      kriteriaInklusi: 'Ibu hamil/bersalin/nifas dengan PEB (TD >= 160/110, proteinuria >= +2 / impending) atau Eklamsia',
      kriteriaEksklusi: 'Kontraindikasi MgSO4 (Myasthenia Gravis, gagal ginjal anuria, depresi napas), DOA, APS sebelum terapi',
      formulaText: '(Jumlah PEB/Eklamsi ditangani sesuai Protap / Total PEB/Eklamsi) x 100%',
      metodePengumpulan: 'Concurrent / Retrospective (Sensus Harian)',
      sumberData: 'Rekam Medis (Instruksi Dokter & Catatan Obat), Register VK / IGD PONEK',
      instrumen: 'Lembar Catatan Rekam Medis Pasien',
      besarSampel: 'Total sampling',
      caraSampling: 'Total sampling',
      frekuensiAnalisis: 'Bulanan, Triwulanan, Tahunan',
      penanggungJawab: 'Kepala Instalasi VK',
    },
  },

  // 10. Gizi (3)
  {
    id: 'IMU-GIZ-01',
    code: 'IMU-GIZ-01',
    order: 42,
    category: 'IMU',
    unitCode: 'GIZ',
    unitLabel: 'Instalasi Gizi',
    title: 'Ketepatan Waktu Pemberian Makan Pasien',
    shortTitle: 'Ketepatan Waktu Makan Pasien',
    targetValue: 100,
    targetOperator: '>=',
    targetDisplay: '100%',
    unitMeasure: 'PERCENT',
    periodicity: 'MONTHLY',
    dataMode: 'AUTO_HYBRID',
    autoSourceNote: 'Agregasi otomatis dari checklist Gizi (`giz_tepat_waktu`)',
    profile: {
      dasarPemikiran: 'Permenkes 6/2024 SPM RS & UU 17/2023 Kesehatan; jadwal makan teratur menjaga metabolisme dan menunjang terapi.',
      dimensiMutu: 'Berorientasi kepada pasien, Tepat waktu',
      tujuan: 'Mengukur efektivitas pelayanan gizi agar pasien menerima makanan sesuai jadwal.',
      definisiOperasional: 'Penyajian makan sesuai jadwal: Pagi 06:30–07:30, Siang 11:00–12:00, Sore 16:30–18:00.',
      jenisIndikator: 'Proses (Retrospektif)',
      numeratorDesc: 'Jumlah pasien rawat inap mendapat makanan tepat waktu',
      denominatorDesc: 'Jumlah seluruh pasien rawat inap yang disurvei',
      kriteriaInklusi: 'Semua pasien rawat inap yang menerima pelayanan diet',
      kriteriaEksklusi: 'Pasien puasa, nutrisi parenteral, ICU, tidak sadar, diet cair',
      formulaText: '(Pasien RI mendapat makan tepat waktu / Seluruh pasien RI disurvei) x 100%',
      metodePengumpulan: 'Total sampling',
      sumberData: 'Laporan jam pemberian makan pasien',
      instrumen: 'Formulir Ketepatan Waktu Pemberian Makan Pasien',
      besarSampel: 'Total sampling',
      caraSampling: 'Total sampling',
      frekuensiAnalisis: 'Bulanan, Triwulanan, Tahunan',
      penanggungJawab: 'Kepala Instalasi Gizi',
    },
  },
  {
    id: 'IMU-GIZ-02',
    code: 'IMU-GIZ-02',
    order: 43,
    category: 'IMU',
    unitCode: 'GIZ',
    unitLabel: 'Instalasi Gizi',
    title: 'Ketepatan Pemberian Diet Pasien',
    shortTitle: 'Ketepatan Diet Pasien',
    targetValue: 100,
    targetOperator: '>=',
    targetDisplay: '100%',
    unitMeasure: 'PERCENT',
    periodicity: 'MONTHLY',
    dataMode: 'AUTO_HYBRID',
    autoSourceNote: 'Agregasi otomatis dari checklist Gizi (`giz_tepat_diet`)',
    profile: {
      dasarPemikiran: 'Permenkes 6/2024 SPM RS & UU 17/2023 Kesehatan; kesesuaian diet menunjang efektivitas terapi klinis.',
      dimensiMutu: 'Berorientasi kepada pasien tepat diet',
      tujuan: 'Memastikan makanan yang diberikan sesuai pesanan diet dan kebutuhan gizi pasien tanpa kesalahan.',
      definisiOperasional: 'Kesesuaian jenis, bentuk diet, serta nilai gizi (kalori, protein, lemak, karbohidrat) antara pesanan dan penyajian.',
      jenisIndikator: 'Proses (Retrospektif)',
      numeratorDesc: 'Jumlah pasien rawat inap yang mendapat diet sesuai',
      denominatorDesc: 'Jumlah seluruh pasien rawat inap yang disurvei',
      kriteriaInklusi: 'Pasien rawat inap menerima asuhan gizi (skor skrining >= 2)',
      kriteriaEksklusi: 'Pasien puasa, skor skrining gizi < 2',
      formulaText: '(Jumlah pemberian diet tepat / Seluruh pemberian diet) x 100%',
      metodePengumpulan: 'Total sampling',
      sumberData: 'Catatan ahli gizi dalam rekam medis pasien',
      instrumen: 'Formulir Ketepatan Diet',
      besarSampel: 'Total sampling',
      caraSampling: 'Total sampling',
      frekuensiAnalisis: 'Bulanan, Triwulanan, Tahunan',
      penanggungJawab: 'Kepala Instalasi Gizi',
    },
  },
  {
    id: 'IMU-GIZ-03',
    code: 'IMU-GIZ-03',
    order: 44,
    category: 'IMU',
    unitCode: 'GIZ',
    unitLabel: 'Instalasi Gizi',
    title: 'Sisa Makan Pasien <= 20%',
    shortTitle: 'Sisa Makan Pasien <= 20%',
    targetValue: 20,
    targetOperator: '<=',
    targetDisplay: '<= 20%',
    unitMeasure: 'PERCENT',
    periodicity: 'MONTHLY',
    dataMode: 'AUTO_HYBRID',
    autoSourceNote: 'Agregasi otomatis dari checklist Gizi (`giz_sisa_gt_20`)',
    profile: {
      dasarPemikiran: 'Permenkes 6/2024 SPM RS; sisa makanan <= 20% mencerminkan kecukupan asupan nutrisi dan kepuasan pasien.',
      dimensiMutu: 'Efektivitas & Efisiensi Gizi',
      tujuan: 'Menjamin kecukupan nutrisi pasien untuk mempercepat pemulihan.',
      definisiOperasional: 'Persentase volume/porsi makanan yang tidak dihabiskan pasien dari porsi disajikan.',
      jenisIndikator: 'Survei',
      numeratorDesc: 'Jumlah porsi dengan sisa makan pasien (> 20%) / volume sisa makan',
      denominatorDesc: 'Jumlah seluruh porsi makanan yang disajikan/diobservasi',
      kriteriaInklusi: 'Semua pasien rawat inap berdiet TKTP dan non-diet',
      kriteriaEksklusi: 'Pasien puasa, nutrisi parenteral, ICU, tidak sadar, diet cair',
      formulaText: '(Jumlah sisa makan pasien / Seluruh porsi makanan diobservasi) x 100%',
      metodePengumpulan: 'Simple / Systemic Random Sampling',
      sumberData: 'Hasil observasi sisa makanan',
      instrumen: 'Lembar Catatan Observasi Sisa Makan',
      besarSampel: 'Simple Random Sampling',
      caraSampling: 'Simple Random Sampling',
      frekuensiAnalisis: 'Bulanan, Triwulanan, Tahunan',
      penanggungJawab: 'Kepala Instalasi Gizi',
    },
  },

  // 11. Farmasi (2)
  {
    id: 'IMU-FAR-01',
    code: 'IMU-FAR-01',
    order: 45,
    category: 'IMU',
    unitCode: 'FAR',
    unitLabel: 'Instalasi Farmasi',
    title: 'Kepatuhan Pelaksanaan Double Check pada Penyerahan Obat High Alert',
    shortTitle: 'Double Check Obat High Alert',
    targetValue: 100,
    targetOperator: '>=',
    targetDisplay: '100%',
    unitMeasure: 'PERCENT',
    periodicity: 'MONTHLY',
    dataMode: 'AUTO_HYBRID',
    autoSourceNote: 'Agregasi otomatis dari checklist Farmasi (`far_double_check`) & sinkron IMPRS-03',
    linkedIndicatorIds: ['IMPRS-03'],
    profile: {
      dasarPemikiran: 'Permenkes 72/2016 & Permenkes 11/2017; double check mencegah kesalahan fatal obat High Alert.',
      dimensiMutu: 'Keselamatan Pasien dan Ketepatan',
      tujuan: 'Mencegah salah jenis, salah dosis, atau salah pasien pada obat High Alert.',
      definisiOperasional: 'Verifikasi ganda 2 paraf lengkap oleh 2 petugas farmasi sebelum obat High Alert diserahkan.',
      jenisIndikator: 'Proses',
      numeratorDesc: 'Jumlah resep obat High Alert telah dilakukan double check (2 paraf)',
      denominatorDesc: 'Jumlah seluruh resep obat High Alert yang dilayani',
      kriteriaInklusi: 'Semua resep RI & RJ mengandung >= 1 item obat High Alert',
      kriteriaEksklusi: 'Resep High Alert tidak terlayani (stok kosong/batal)',
      formulaText: '(Resep High Alert di-double check / Seluruh resep High Alert dilayani) x 100%',
      metodePengumpulan: 'Concurrent / Retrospective',
      sumberData: 'Lembar Resep & Lembar Telaah Resep',
      instrumen: 'Lembar Resep dan Telaah Resep',
      besarSampel: 'Total sampel (<= 30) atau Slovin (> 30)',
      caraSampling: 'Total sampling',
      frekuensiAnalisis: 'Bulanan, Triwulanan, Tahunan',
      penanggungJawab: 'Kepala Instalasi Farmasi',
    },
  },
  {
    id: 'IMU-FAR-02',
    code: 'IMU-FAR-02',
    order: 46,
    category: 'IMU',
    unitCode: 'FAR',
    unitLabel: 'Instalasi Farmasi',
    title: 'Tidak Adanya Kejadian Kesalahan Pemberian Obat (Zero Dispensing Error)',
    shortTitle: 'Zero Dispensing Error',
    targetValue: 100,
    targetOperator: '>=',
    targetDisplay: '100%',
    unitMeasure: 'PERCENT',
    periodicity: 'MONTHLY',
    dataMode: 'AUTO_HYBRID',
    autoSourceNote: 'Agregasi otomatis dari checklist Farmasi (`far_zero_error`)',
    profile: {
      dasarPemikiran: 'Kepmenkes 129/2008 SPM RS & Permenkes 11/2017; medication error adalah penyebab cedera yang paling dapat dicegah.',
      dimensiMutu: 'Keselamatan dan Efektivitas',
      tujuan: 'Memastikan obat diserahkan tepat pasien, tepat obat, tepat dosis, dan tepat aturan pakai.',
      definisiOperasional: 'Resep yang dilayani tanpa kesalahan obat, dosis, jumlah, pasien, atau etiket (0 kejadian kesalahan).',
      jenisIndikator: 'Outcome',
      numeratorDesc: 'Jumlah seluruh pasien/resep dilayani farmasi tanpa kesalahan pemberian obat',
      denominatorDesc: 'Jumlah seluruh pasien/resep dilayani farmasi dalam bulan sama',
      kriteriaInklusi: 'Seluruh resep (RJ, RI, IGD) dilayani sampai tahap penyerahan',
      kriteriaEksklusi: 'Resep batal sebelum disiapkan; prescribing error dikoreksi apoteker sebelum disiapkan (KNC)',
      formulaText: '(Jumlah resep dilayani benar / Seluruh resep dilayani) x 100%',
      metodePengumpulan: 'Retrospective (IKP/Complain/Retur) atau Concurrent',
      sumberData: 'Laporan IKP, Buku Complain, Catatan Retur Salah Ambil',
      instrumen: 'Lembar Resep dan Telaah Resep',
      besarSampel: 'Total sampling',
      caraSampling: 'Total sampling',
      frekuensiAnalisis: 'Bulanan, Triwulanan, Tahunan',
      penanggungJawab: 'Kepala Instalasi Farmasi',
    },
  },

  // 12. Radiologi (2)
  {
    id: 'IMU-RAD-01',
    code: 'IMU-RAD-01',
    order: 47,
    category: 'IMU',
    unitCode: 'RAD',
    unitLabel: 'Instalasi Radiologi',
    title: 'Kepatuhan Waktu Tunggu Hasil Expertise Foto Thorax <= 24 Jam (Non-Cito)',
    shortTitle: 'Expertise Foto Thorax <= 24 Jam',
    targetValue: 80,
    targetOperator: '>=',
    targetDisplay: '>= 80%',
    unitMeasure: 'PERCENT',
    periodicity: 'MONTHLY',
    dataMode: 'AUTO_HYBRID',
    autoSourceNote: 'Agregasi otomatis dari checklist Radiologi (`rad_thorax_24h`)',
    profile: {
      dasarPemikiran: 'Permenkes 6/2024 SPM RS; ketepatan waktu expertise mempercepat penegakan diagnosis DPJP.',
      dimensiMutu: 'Ketepatan Waktu, Efisiensi, Kenyamanan Pasien',
      tujuan: 'Mengukur kecepatan pelayanan radiologi dari ekspose hingga hasil expertise siap diserahkan.',
      definisiOperasional: 'Selisih waktu selesai foto thorax oleh radiografer sampai hasil bacaan divalidasi Sp.Rad <= 24 jam.',
      jenisIndikator: 'Proses & Output',
      numeratorDesc: 'Jumlah hasil foto Thorax selesai diexpertise dalam waktu <= 24 jam',
      denominatorDesc: 'Jumlah seluruh pemeriksaan foto Thorax non-cito yang diobservasi',
      kriteriaInklusi: 'Pemeriksaan Thorax Rawat Jalan rutin dan MCU',
      kriteriaEksklusi: 'Pasien CITO/IGD; kerusakan alat (downtime) atau gangguan PACS/listrik tercatat logbook',
      formulaText: '(Jumlah hasil Thorax <= 24 jam / Seluruh foto Thorax) x 100%',
      metodePengumpulan: 'Retrospective (Log RIS/SIMRS)',
      sumberData: 'RIS / SIMRS & Buku Register Ekspedisi Radiologi',
      instrumen: 'Logbook Waktu Radiologi',
      besarSampel: 'Total sampling',
      caraSampling: 'Total sampling',
      frekuensiAnalisis: 'Triwulanan',
      penanggungJawab: 'Kepala Instalasi Radiologi',
    },
  },
  {
    id: 'IMU-RAD-02',
    code: 'IMU-RAD-02',
    order: 48,
    category: 'IMU',
    unitCode: 'RAD',
    unitLabel: 'Instalasi Radiologi',
    title: 'Angka Kejadian Reject / Pengulangan Foto Rontgen',
    shortTitle: 'Reject / Pengulangan Foto Rontgen',
    targetValue: 2,
    targetOperator: '<=',
    targetDisplay: '<= 2%',
    unitMeasure: 'PERCENT',
    periodicity: 'MONTHLY',
    dataMode: 'AUTO_HYBRID',
    autoSourceNote: 'Agregasi otomatis dari checklist Radiologi (`rad_reject_foto`)',
    profile: {
      dasarPemikiran: 'Permenkes 6/2024 SPM RS & prinsip proteksi radiasi ALARA (As Low As Reasonably Achievable).',
      dimensiMutu: 'Efisiensi, Efektivitas, Keselamatan Pasien',
      tujuan: 'Meminimalkan paparan radiasi berulang dan menjamin kualitas citra radiografi.',
      definisiOperasional: 'Pengambilan ulang foto rontgen konvensional akibat kegagalan teknis (eksposi, posisi, gerak, pemrosesan citra).',
      jenisIndikator: 'Proses & Output',
      numeratorDesc: 'Jumlah foto rontgen rusak/diulang (reject) dalam satu bulan',
      denominatorDesc: 'Jumlah total seluruh pemeriksaan foto rontgen dalam bulan sama',
      kriteriaInklusi: 'Seluruh pemeriksaan radiografi konvensional (General X-Ray)',
      kriteriaEksklusi: 'CT-Scan, MRI, USG; pengulangan atas permintaan klinis tambahan dokter; mesin mati mendadak',
      formulaText: '(Jumlah foto reject / Total pemeriksaan foto rontgen) x 100%',
      metodePengumpulan: 'Retrospective',
      sumberData: 'Buku Register Reject Analysis / PACS',
      instrumen: 'Logbook Reject Analysis Radiologi',
      besarSampel: 'Total sampling',
      caraSampling: 'Total sampling',
      frekuensiAnalisis: 'Triwulanan',
      penanggungJawab: 'Kepala Instalasi Radiologi',
    },
  },

  // 13. Laboratorium (3)
  {
    id: 'IMU-LAB-01',
    code: 'IMU-LAB-01',
    order: 49,
    category: 'IMU',
    unitCode: 'LAB',
    unitLabel: 'Instalasi Laboratorium',
    title: 'Pelaporan Hasil Kritis Laboratorium <= 30 Menit',
    shortTitle: 'Pelaporan Hasil Kritis <= 30 mnt',
    targetValue: 100,
    targetOperator: '>=',
    targetDisplay: '100%',
    unitMeasure: 'PERCENT',
    periodicity: 'MONTHLY',
    dataMode: 'AUTO_HYBRID',
    autoSourceNote: 'Agregasi otomatis dari checklist Lab (`lab_kritis_30m`) & sinkron INM-08/IMPRS-02',
    linkedIndicatorIds: ['INM-08', 'IMPRS-02'],
    profile: {
      dasarPemikiran: 'Permenkes 6/2024 SPM RS & SKP 2; golden time pelaporan nilai kritis < 30 menit menyelamatkan nyawa pasien.',
      dimensiMutu: 'Keselamatan Pasien, Ketepatan Waktu, Efektivitas',
      tujuan: 'Mencegah keterlambatan penatalaksanaan kondisi gawat darurat pasien.',
      definisiOperasional: 'Waktu sejak validasi hasil nilai kritis oleh petugas lab sampai dilaporkan & diterima DPJP/perawat (TBaK) <= 30 menit.',
      jenisIndikator: 'Proses & Output',
      numeratorDesc: 'Jumlah hasil kritis laboratorium yang dilaporkan <= 30 menit',
      denominatorDesc: 'Jumlah seluruh hasil laboratorium kategori nilai kritis pada periode sama',
      kriteriaInklusi: 'Semua pemeriksaan lab (DL, Kimia, Elektrolit, AGD, dll) dalam daftar Nilai Kritis SK Direktur',
      kriteriaEksklusi: 'POCT di ruangan (bila dibedakan regulasi RS); force majeure komunikasi total',
      formulaText: '(Jumlah hasil kritis dilaporkan <= 30 mnt / Seluruh hasil kritis) x 100%',
      metodePengumpulan: 'Concurrent (Harian)',
      sumberData: 'Buku Ekspedisi / Register Pelaporan Nilai Kritis Lab',
      instrumen: 'Register Pelaporan Nilai Kritis',
      besarSampel: 'Total sampling',
      caraSampling: 'Total sampling',
      frekuensiAnalisis: 'Bulanan',
      penanggungJawab: 'Kepala Instalasi Laboratorium',
    },
  },
  {
    id: 'IMU-LAB-02',
    code: 'IMU-LAB-02',
    order: 50,
    category: 'IMU',
    unitCode: 'LAB',
    unitLabel: 'Instalasi Laboratorium',
    title: 'Ketepatan Hasil Tunggu Pasien (Turn Around Time / TAT)',
    shortTitle: 'Ketepatan Waktu Tunggu Lab (TAT)',
    targetValue: 80,
    targetOperator: '>=',
    targetDisplay: '>= 80%',
    unitMeasure: 'PERCENT',
    periodicity: 'MONTHLY',
    dataMode: 'AUTO_HYBRID',
    autoSourceNote: 'Agregasi otomatis dari checklist Lab (`lab_tat_tepat`)',
    profile: {
      dasarPemikiran: 'Permenkes 6/2024 SPM RS; waktu tunggu lab cepat mempercepat keputusan klinis dan mengurangi antrean.',
      dimensiMutu: 'Ketepatan Waktu, Efisiensi, Berorientasi pada Pasien',
      tujuan: 'Tergambarnya kecepatan pelayanan laboratorium sesuai standar SPM.',
      definisiOperasional: 'Tenggang waktu pengambilan sampel sampai hasil tervalidasi siap diserahkan: Darah Rutin/Cito <= 60 menit, Kimia Darah rutin <= 120 menit.',
      jenisIndikator: 'Proses & Output',
      numeratorDesc: 'Jumlah pasien/sampel dengan hasil lab keluar tepat waktu sesuai standar',
      denominatorDesc: 'Jumlah seluruh pasien/sampel yang diperiksa laboratorium',
      kriteriaInklusi: 'Pemeriksaan Darah Rutin dan Kimia Klinik dasar (GDS, Ureum, Creatinin, SGOT, SGPT)',
      kriteriaEksklusi: 'Pemeriksaan rujukan luar, pemeriksaan khusus (Kultur, PA, Hormon), force majeure kerusakan alat',
      formulaText: '(Jumlah hasil tepat waktu / Total seluruh pemeriksaan) x 100%',
      metodePengumpulan: 'Retrospective (LIS) / Concurrent',
      sumberData: 'LIS atau Buku Register Penerimaan Sampel & Penyerahan Hasil',
      instrumen: 'Logbook TAT Laboratorium',
      besarSampel: 'Total sampling',
      caraSampling: 'Total sampling',
      frekuensiAnalisis: 'Bulanan',
      penanggungJawab: 'Kepala Instalasi Laboratorium',
    },
  },
  {
    id: 'IMU-LAB-03',
    code: 'IMU-LAB-03',
    order: 51,
    category: 'IMU',
    unitCode: 'LAB',
    unitLabel: 'Instalasi Laboratorium',
    title: 'Tidak Ada Kejadian Cedera Tertusuk Jarum / Alat Tajam (Needlestick Injury)',
    shortTitle: 'Zero Needlestick Injury (Lab)',
    targetValue: 100,
    targetOperator: '>=',
    targetDisplay: '100%',
    unitMeasure: 'PERCENT',
    periodicity: 'MONTHLY',
    dataMode: 'AUTO_HYBRID',
    autoSourceNote: 'Agregasi otomatis dari checklist Lab (`lab_zero_nsi`)',
    profile: {
      dasarPemikiran: 'Permenkes 6/2024; cedera tertusuk jarum berisiko penularan HIV, Hepatitis B, dan Hepatitis C pada petugas lab.',
      dimensiMutu: 'Keselamatan, Keamanan, Manajemen Risiko',
      tujuan: 'Melindungi keselamatan petugas laboratorium dan memonitor kepatuhan Universal Precaution.',
      definisiOperasional: 'Persentase petugas sampling laboratorium yang bebas dari luka tusuk/gores jarum suntik, lanset, atau benda tajam medis.',
      jenisIndikator: 'Proses & Output',
      numeratorDesc: 'Jumlah petugas laboratorium yang tidak tertusuk jarum/benda tajam dalam satu bulan',
      denominatorDesc: 'Jumlah seluruh petugas laboratorium yang melakukan pengambilan sampel',
      kriteriaInklusi: 'Seluruh staf area laboratorium (Analis, Dokter Patologi, Admin sampling, CS khusus Lab)',
      kriteriaEksklusi: 'Cedera yang terjadi di luar lingkungan kerja laboratorium',
      formulaText: '(Jumlah petugas tidak tertusuk jarum / Seluruh petugas sampling) x 100%',
      metodePengumpulan: 'Event-based (Investigasi / RCA setiap 1 kejadian)',
      sumberData: 'Laporan Insiden Keselamatan (Formulir K3RS / PPI)',
      instrumen: 'Formulir Insiden K3RS / PPI',
      besarSampel: 'Total sampling',
      caraSampling: 'Total sampling',
      frekuensiAnalisis: 'Bulanan',
      penanggungJawab: 'Kepala Instalasi Laboratorium',
    },
  },

  // 14. Rekam Medis (2)
  {
    id: 'IMU-RM-01',
    code: 'IMU-RM-01',
    order: 52,
    category: 'IMU',
    unitCode: 'RM',
    unitLabel: 'Instalasi Rekam Medis',
    title: 'Kelengkapan Pengisian Resume Medis 1x24 Jam Setelah Selesai Pelayanan',
    shortTitle: 'Kelengkapan Resume Medis <= 24 Jam',
    targetValue: 80,
    targetOperator: '>=',
    targetDisplay: '>= 80%',
    unitMeasure: 'PERCENT',
    periodicity: 'MONTHLY',
    dataMode: 'AUTO_HYBRID',
    autoSourceNote: 'Agregasi otomatis dari data RM (`state.rm`) & checklist RM (`rm_resume_24h`)',
    profile: {
      dasarPemikiran: 'Permenkes 6/2024 SPM RS; resume medis lengkap <= 24 jam menjaga kesinambungan informasi klinis dan kelancaran klaim.',
      dimensiMutu: 'Kesinambungan Pelayanan, Efisiensi, Ketepatan Waktu',
      tujuan: 'Menjamin kesinambungan informasi medis, mempercepat klaim, dan tertib hukum rekam medis.',
      definisiOperasional: 'Seluruh 8 item wajib resume medis pulang terisi lengkap & ditandatangani DPJP serta kembali ke RM dalam <= 24 jam pasca pulang.',
      jenisIndikator: 'Proses & Output',
      numeratorDesc: 'Jumlah resume medis pasien pulang terisi lengkap & kembali <= 1x24 jam',
      denominatorDesc: 'Jumlah total pasien pulang pada periode yang sama',
      kriteriaInklusi: 'Seluruh berkas pasien pulang rawat inap',
      kriteriaEksklusi: 'Tidak ada',
      formulaText: '(Jumlah Resume Lengkap <= 24 Jam / Total Pasien Pulang) x 100%',
      metodePengumpulan: 'Retrospektif (Harian saat berkas kembali ke RM)',
      sumberData: 'Berkas Rekam Medis & Buku Ekspedisi Pengembalian RM',
      instrumen: 'Checklist Kelengkapan Resume Medis',
      besarSampel: 'Total sampling',
      caraSampling: 'Total sampling',
      frekuensiAnalisis: 'Bulanan',
      penanggungJawab: 'Kepala Instalasi Rekam Medis',
    },
  },
  {
    id: 'IMU-RM-02',
    code: 'IMU-RM-02',
    order: 53,
    category: 'IMU',
    unitCode: 'RM',
    unitLabel: 'Instalasi Rekam Medis',
    title: 'Persentase Pengisian Coding Harian (<= 1x24 Jam)',
    shortTitle: 'Pengisian Coding Harian <= 24 Jam',
    targetValue: 80,
    targetOperator: '>=',
    targetDisplay: '>= 80%',
    unitMeasure: 'PERCENT',
    periodicity: 'MONTHLY',
    dataMode: 'AUTO_HYBRID',
    autoSourceNote: 'Agregasi otomatis dari checklist RM (`rm_coding_24h`)',
    profile: {
      dasarPemikiran: 'Mencegah backlog berkas klaim BPJS/Asuransi dan mempercepat grouping INA-CBGs.',
      dimensiMutu: 'Efisiensi, Efektivitas, Ketepatan Waktu',
      tujuan: 'Memastikan berkas rekam medis yang masuk unit Casemix/Coding selesai dikoding dalam 1x24 jam.',
      definisiOperasional: 'Persentase berkas rekam medis RJ, IGD, dan RI yang telah dikoding ICD-10/ICD-9-CM dalam 1x24 jam.',
      jenisIndikator: 'Proses & Output',
      numeratorDesc: 'Jumlah berkas pasien RJ, IGD, RI dikoding dalam 1x24 jam',
      denominatorDesc: 'Jumlah seluruh berkas rekam medis pasien dalam 1 bulan',
      kriteriaInklusi: 'Semua berkas lengkap yang diserahkan ke unit coding',
      kriteriaEksklusi: 'Berkas dikembalikan (retensi) karena resume belum terisi, diagnosis tidak terbaca, atau penunjang belum lengkap',
      formulaText: '(Jumlah berkas dikoding tepat <= 24 jam / Total berkas diaudit) x 100%',
      metodePengumpulan: 'Concurrent (Setiap hari kerja)',
      sumberData: 'Buku Ekspedisi Serah Terima Berkas RM & Logbook Harian Koder / SIMRS',
      instrumen: 'Logbook Harian Koder',
      besarSampel: 'Total sampling',
      caraSampling: 'Total sampling',
      frekuensiAnalisis: 'Triwulanan',
      penanggungJawab: 'Kepala Instalasi Rekam Medis',
    },
  },

  // 15. Pendaftaran — PMKP ONLY (2)
  {
    id: 'IMU-REG-01',
    code: 'IMU-REG-01',
    order: 54,
    category: 'IMU',
    unitCode: 'PENDAFTARAN',
    unitLabel: 'Pendaftaran (Khusus PMKP)',
    title: 'Kelengkapan Pengisian General Consent Setelah Registrasi Pasien (6 Item)',
    shortTitle: 'Kelengkapan General Consent (6 Item)',
    targetValue: 80,
    targetOperator: '>=',
    targetDisplay: '>= 80%',
    unitMeasure: 'PERCENT',
    periodicity: 'MONTHLY',
    dataMode: 'MANUAL',
    linkedIndicatorIds: ['IMPRS-10'],
    profile: {
      dasarPemikiran: 'Permenkes 6/2024 SPM RS. General Consent adalah pintu gerbang aspek mediko-legal registrasi pasien.',
      dimensiMutu: 'Keselamatan Pasien, Efisiensi Administrasi, Kepastian Hukum',
      tujuan: 'Memberikan perlindungan hukum bagi RS & tenaga kesehatan serta tertib administrasi rekam medis.',
      definisiOperasional: 'Lengkap 100% pada 6 poin wajib General Consent: Identitas Pasien & PJ, Hubungan PJ, Centang pilihan persetujuan, TTD Pasien/Wali, TTD Petugas Saksi, Tanggal & Jam.',
      jenisIndikator: 'Proses & Output',
      numeratorDesc: 'Jumlah formulir General Consent terisi lengkap 100%',
      denominatorDesc: 'Jumlah total sampel formulir General Consent yang diperiksa',
      kriteriaInklusi: 'Seluruh pasien baru (RJ & RI) di Tempat Pendaftaran Pasien (TPP)',
      kriteriaEksklusi: 'Pasien lama yang General Consent-nya masih berlaku',
      formulaText: '(Jumlah General Consent Lengkap / Total Sampel diaudit) x 100%',
      metodePengumpulan: 'Audit Retrospektif / Concurrent',
      sumberData: 'Berkas Rekam Medis (Lembar General Consent)',
      instrumen: 'Checklist Audit General Consent',
      besarSampel: 'Total populasi atau Sampling (100 berkas/bulan)',
      caraSampling: 'Total / Random sampling',
      frekuensiAnalisis: 'Bulanan',
      penanggungJawab: 'Kepala Instalasi Pendaftaran / Rekam Medis',
    },
  },
  {
    id: 'IMU-REG-02',
    code: 'IMU-REG-02',
    order: 55,
    category: 'IMU',
    unitCode: 'PENDAFTARAN',
    unitLabel: 'Pendaftaran (Khusus PMKP)',
    title: 'Kelengkapan Pengisian Data Identitas Pasien (8 Item Wajib)',
    shortTitle: 'Kelengkapan Data Identitas (8 Item)',
    targetValue: 80,
    targetOperator: '>=',
    targetDisplay: '>= 80%',
    unitMeasure: 'PERCENT',
    periodicity: 'MONTHLY',
    dataMode: 'MANUAL',
    profile: {
      dasarPemikiran: 'Permenkes 6/2024 SPM RS; mencegah duplikasi nomor RM dan mendukung integrasi SATUSEHAT/BPJS.',
      dimensiMutu: 'Keselamatan Pasien, Efisiensi Administrasi, Akuntabilitas Hukum',
      tujuan: 'Mencegah kesalahan identifikasi pasien dan memastikan kontak darurat keluarga tercatat.',
      definisiOperasional: 'Terisinya 8 data wajib pasien baru di RM 1 / SIMRS: Nama Lengkap, No. RM, Tanggal Lahir, Jenis Kelamin, NIK, Alamat Lengkap, No. Telepon/HP, Penanggung Jawab & Kontaknya.',
      jenisIndikator: 'Proses & Output',
      numeratorDesc: 'Jumlah formulir/data pasien baru terisi lengkap 100% pada 8 item wajib',
      denominatorDesc: 'Jumlah total sampel formulir/data pasien baru yang diperiksa',
      kriteriaInklusi: 'Seluruh pasien baru (RJ, RI, IGD) pada periode observasi',
      kriteriaEksklusi: 'Pasien tanpa identitas (Mr. X) saat gawat darurat; pasien lama',
      formulaText: '(Jumlah Formulir Identitas Lengkap / Total Sampel diaudit) x 100%',
      metodePengumpulan: 'Audit Retrospektif / Audit Sistem SIMRS',
      sumberData: 'Formulir RM 1 atau Database Pendaftaran SIMRS',
      instrumen: 'Checklist Kelengkapan Identitas / Query SIMRS',
      besarSampel: 'Total populasi atau Sampling (50–100 berkas/bulan)',
      caraSampling: 'Total / Random sampling',
      frekuensiAnalisis: 'Triwulanan',
      penanggungJawab: 'Kepala Instalasi Pendaftaran / Rekam Medis',
    },
  },

  // 16. CSSD (1)
  {
    id: 'IMU-CSSD-01',
    code: 'IMU-CSSD-01',
    order: 56,
    category: 'IMU',
    unitCode: 'CSSD',
    unitLabel: 'CSSD / IPSRS',
    title: 'Pelaksanaan Pemeliharaan Alat Kesehatan Sesuai Jadwal',
    shortTitle: 'Pemeliharaan Alkes Sesuai Jadwal',
    targetValue: 100,
    targetOperator: '>=',
    targetDisplay: '100%',
    unitMeasure: 'PERCENT',
    periodicity: 'MONTHLY',
    dataMode: 'AUTO_HYBRID',
    autoSourceNote: 'Agregasi otomatis dari checklist CSSD (`cssd_alkes_jadwal`)',
    profile: {
      dasarPemikiran: 'UU 44/2009 Rumah Sakit; ketersediaan alat medis siap pakai & terkalibrasi mencegah kerusakan mendadak.',
      dimensiMutu: 'Keselamatan, Efektivitas, Kesinambungan Pelayanan',
      tujuan: 'Mengukur kepatuhan pemeliharaan preventif alat kesehatan sesuai jadwal bulanan.',
      definisiOperasional: 'Pemeliharaan preventif (cek fisik, pembersihan, penyetelan, uji fungsi) dilakukan tepat jadwal program kerja.',
      jenisIndikator: 'Proses',
      numeratorDesc: 'Jumlah alat kesehatan dilakukan pemeliharaan tepat waktu sesuai jadwal',
      denominatorDesc: 'Jumlah seluruh alat kesehatan dijadwalkan dipelihara bulan tersebut',
      kriteriaInklusi: 'Semua alat kesehatan medis dalam jadwal pemeliharaan berkala',
      kriteriaEksklusi: 'Alat rusak berat dalam usulan penghapusan; alat sedang service pihak ketiga',
      formulaText: '(Alat dipelihara sesuai jadwal / Alat dijadwalkan dipelihara) x 100%',
      metodePengumpulan: 'Concurrent (Logbook/Kartu Pemeliharaan)',
      sumberData: 'Kartu Inventaris Alat, Jadwal Pemeliharaan, Logbook IPSRS',
      instrumen: 'Form Ceklis Pemeliharaan Alat & Sensus Harian IPSRS',
      besarSampel: 'Total populasi',
      caraSampling: 'Total sampling',
      frekuensiAnalisis: 'Bulanan',
      penanggungJawab: 'Kepala Unit CSSD / IPSRS',
    },
  },

  // 17. Sanitasi — PMKP ONLY (2)
  {
    id: 'IMU-SAN-01',
    code: 'IMU-SAN-01',
    order: 57,
    category: 'IMU',
    unitCode: 'SANITASI',
    unitLabel: 'Sanitasi (Khusus PMKP)',
    title: 'Ketepatan Jadwal Pengambilan Limbah Medis oleh Petugas',
    shortTitle: 'Pengambilan Limbah Medis (07–09 & 15–16)',
    targetValue: 100,
    targetOperator: '>=',
    targetDisplay: '100%',
    unitMeasure: 'PERCENT',
    periodicity: 'MONTHLY',
    dataMode: 'MANUAL',
    profile: {
      dasarPemikiran: 'UU 32/2009 LH, Permen LHK 59/2016, Permenkes 7/2019 Kesling RS; mencegah penumpukan limbah B3 dan risiko HAIs.',
      dimensiMutu: 'Keselamatan, Kenyamanan, Efektivitas',
      tujuan: 'Memastikan tidak ada penumpukan limbah padat medis (kantong kuning/safety box) di unit pelayanan.',
      definisiOperasional: 'Pengangkutan limbah padat medis dari unit ke TPS B3 sesuai jadwal 2x/hari: Pagi 07.00–09.00 dan Sore 15.00–16.00.',
      jenisIndikator: 'Proses',
      numeratorDesc: 'Jumlah frekuensi pengambilan limbah medis tepat waktu sesuai jadwal dalam sebulan',
      denominatorDesc: 'Jumlah total frekuensi pengambilan limbah medis yang seharusnya dalam sebulan',
      kriteriaInklusi: 'Pengambilan limbah padat medis (infeksius, benda tajam) di seluruh unit',
      kriteriaEksklusi: 'Limbah domestik (kantong hitam); pengambilan on-call insidentil',
      formulaText: '(Jumlah pengambilan tepat waktu / Total jadwal pengambilan sebulan) x 100%',
      metodePengumpulan: 'Concurrent (Logbook Harian)',
      sumberData: 'Logbook Harian Pengangkutan Limbah & Buku Ekspedisi Limbah B3',
      instrumen: 'Form Ceklis Ketepatan Waktu Pengangkutan Limbah',
      besarSampel: 'Total jadwal bulanan',
      caraSampling: 'Total sampling',
      frekuensiAnalisis: 'Bulanan',
      penanggungJawab: 'Kepala Unit Sanitasi',
    },
  },
  {
    id: 'IMU-SAN-02',
    code: 'IMU-SAN-02',
    order: 58,
    category: 'IMU',
    unitCode: 'SANITASI',
    unitLabel: 'Sanitasi (Khusus PMKP)',
    title: 'Ketepatan Jadwal Pengambilan Limbah Non-Medis oleh Petugas',
    shortTitle: 'Pengambilan Limbah Non-Medis (09–10 & 15–16)',
    targetValue: 100,
    targetOperator: '>=',
    targetDisplay: '100%',
    unitMeasure: 'PERCENT',
    periodicity: 'MONTHLY',
    dataMode: 'MANUAL',
    profile: {
      dasarPemikiran: 'UU 32/2009 LH & Permenkes 7/2019; mencegah perkembangbiakan vektor penyakit dan bau tidak sedap.',
      dimensiMutu: 'Kenyamanan, Keselamatan (Pengendalian Vektor), Efisiensi',
      tujuan: 'Mencegah penumpukan sampah domestik dan menjaga lingkungan RS tetap bersih.',
      definisiOperasional: 'Pengangkutan limbah padat domestik (kantong hitam) ke TPS Domestik sesuai jadwal: Pagi 09.00–10.00 dan Sore 15.00–16.00.',
      jenisIndikator: 'Proses',
      numeratorDesc: 'Jumlah frekuensi pengambilan limbah non-medis tepat waktu sesuai jadwal',
      denominatorDesc: 'Jumlah total frekuensi pengambilan limbah non-medis seharusnya dalam sebulan',
      kriteriaInklusi: 'Limbah padat domestik dari area pelayanan, administrasi, dapur gizi, dan parkir',
      kriteriaEksklusi: 'Limbah medis (kuning), limbah B3 (baterai/lampu/oli), limbah konstruksi',
      formulaText: '(Jumlah pengambilan tepat waktu / Total jadwal pengambilan sebulan) x 100%',
      metodePengumpulan: 'Concurrent (Logbook Harian)',
      sumberData: 'Logbook / Kartu Kendali Kebersihan (Cleaning Service)',
      instrumen: 'Ceklis Ketepatan Waktu Pengangkutan Sampah Domestik',
      besarSampel: 'Total jadwal bulanan',
      caraSampling: 'Total sampling',
      frekuensiAnalisis: 'Bulanan',
      penanggungJawab: 'Kepala Unit Sanitasi',
    },
  },

  // 18. K3 — PMKP ONLY (2)
  {
    id: 'IMU-K3-01',
    code: 'IMU-K3-01',
    order: 59,
    category: 'IMU',
    unitCode: 'K3',
    unitLabel: 'K3RS (Khusus PMKP)',
    title: 'Kepatuhan Pemakaian Alat Pelindung Diri (APD) K3',
    shortTitle: 'Kepatuhan Pemakaian APD (K3)',
    targetValue: 80,
    targetOperator: '>=',
    targetDisplay: '>= 80%',
    unitMeasure: 'PERCENT',
    periodicity: 'MONTHLY',
    dataMode: 'MANUAL',
    profile: {
      dasarPemikiran: 'Permenkes K3RS; mencegah kecelakaan kerja, Penyakit Akibat Kerja (PAK), dan kontaminasi silang.',
      dimensiMutu: 'Keselamatan, Efektivitas, Manajemen Risiko',
      tujuan: 'Melindungi petugas dari bahaya biologis, kimia, dan fisik di tempat kerja.',
      definisiOperasional: 'Ketaatan petugas menggunakan SEMUA item APD yang dipersyaratkan secara lengkap dan benar saat bekerja.',
      jenisIndikator: 'Proses',
      numeratorDesc: 'Jumlah petugas diamati menggunakan APD lengkap dan benar saat bekerja',
      denominatorDesc: 'Jumlah total petugas yang diamati pada periode tersebut',
      kriteriaInklusi: 'Semua petugas yang sedang melakukan pekerjaannya',
      kriteriaEksklusi: 'Tidak ada',
      formulaText: '(Jumlah petugas patuh APD / Seluruh petugas diamati) x 100%',
      metodePengumpulan: 'Observasi Harian / Mingguan (Sidak Acak)',
      sumberData: 'Lembar Ceklis Kepatuhan APD / Laporan Safety Patrol',
      instrumen: 'Form Audit Kepatuhan APD',
      besarSampel: 'Total peluang observasi',
      caraSampling: 'Observasi Sidak Acak',
      frekuensiAnalisis: 'Bulanan',
      penanggungJawab: 'Kepala Unit Sanitasi / Tim K3RS',
    },
  },
  {
    id: 'IMU-K3-02',
    code: 'IMU-K3-02',
    order: 60,
    category: 'IMU',
    unitCode: 'K3',
    unitLabel: 'K3RS (Khusus PMKP)',
    title: 'Ketepatan Waktu Pelaporan & Investigasi Insiden Kecelakaan Kerja',
    shortTitle: 'Pelaporan & Investigasi KAK/PAHK',
    targetValue: 100,
    targetOperator: '>=',
    targetDisplay: '100%',
    unitMeasure: 'PERCENT',
    periodicity: 'MONTHLY',
    dataMode: 'MANUAL',
    profile: {
      dasarPemikiran: 'UU 1/1970 Keselamatan Kerja & Permenkes 66/2016 K3RS; investigasi tepat waktu mencegah berulangnya kecelakaan kerja.',
      dimensiMutu: 'Keselamatan, Ketepatan Waktu, Efisiensi',
      tujuan: 'Mengetahui akar masalah kecelakaan kerja, memastikan perbaikan segera, dan memenuhi kewajiban legal.',
      definisiOperasional: 'Terselesaikannya laporan investigasi KAK/PAHK sesuai batas waktu: Laporan awal <= 2x24 jam, Investigasi Sederhana <= 7 hari kerja, RCA <= 45 hari kerja.',
      jenisIndikator: 'Proses & Output',
      numeratorDesc: 'Jumlah laporan investigasi kecelakaan kerja selesai tepat waktu sesuai standar',
      denominatorDesc: 'Jumlah total insiden kecelakaan kerja terjadi dan dilaporkan dalam sebulan',
      kriteriaInklusi: 'Semua KAK dan PAHK menimpa karyawan RS (Medis, Non-Medis, Outsourcing) di RS',
      kriteriaEksklusi: 'Kecelakaan di luar jam kerja; Insiden Keselamatan Pasien (ranah IKP)',
      formulaText: '(Laporan investigasi tepat waktu / Seluruh insiden kecelakaan kerja) x 100%',
      metodePengumpulan: 'Event-based (Setiap ada kejadian)',
      sumberData: 'Logbook Insiden K3RS / Laporan Tahunan K3',
      instrumen: 'Formulir Pemantauan Insiden K3',
      besarSampel: 'Total kejadian',
      caraSampling: 'Total sampling',
      frekuensiAnalisis: 'Triwulanan',
      penanggungJawab: 'Kepala Unit Sanitasi / Tim K3RS',
    },
  },

  // 19. Pemulasaraan Jenazah (1)
  {
    id: 'IMU-PJZ-01',
    code: 'IMU-PJZ-01',
    order: 61,
    category: 'IMU',
    unitCode: 'PJZ',
    unitLabel: 'Pemulasaraan Jenazah',
    title: 'Kepatuhan Pelaksanaan Kebersihan & Dekontaminasi Ruang Jenazah',
    shortTitle: 'Kebersihan & Dekontaminasi Ruang Jenazah',
    targetValue: 100,
    targetOperator: '>=',
    targetDisplay: '100%',
    unitMeasure: 'PERCENT',
    periodicity: 'MONTHLY',
    dataMode: 'AUTO_HYBRID',
    autoSourceNote: 'Agregasi otomatis dari checklist Pemulasaraan Jenazah (`pjz_dekontaminasi`)',
    profile: {
      dasarPemikiran: 'Ruang jenazah adalah area High Risk penularan infeksi cairan tubuh dan paparan bahan kimia disinfektan/formalin.',
      dimensiMutu: 'Keselamatan, Kenyamanan, Efektivitas',
      tujuan: 'Memutus rantai penularan penyakit dan menjamin ruang jenazah selalu higienis & ready to use.',
      definisiOperasional: 'Patuh bila terpenuhi: (1) Dekontaminasi langsung pasca pemulasaraan, (2) Pembersihan rutin minimal 2x/hari, (3) Bebas bercak darah & bau menyengat.',
      jenisIndikator: 'Proses',
      numeratorDesc: 'Jumlah hari prosedur kebersihan & dekontaminasi dilakukan sesuai standar (ceklis 100%)',
      denominatorDesc: 'Jumlah hari dalam satu bulan pemantauan',
      kriteriaInklusi: 'Ruang pemulasaraan, ruang ganti petugas, dan area Cold Storage',
      kriteriaEksklusi: 'Ruang administrasi dan ruang tunggu keluarga',
      formulaText: '(Jumlah hari ceklis kebersihan lengkap / Jumlah hari dalam sebulan) x 100%',
      metodePengumpulan: 'Harian (Supervisi Kebersihan)',
      sumberData: 'Kartu Kontrol / Logbook Kebersihan Ruang Jenazah',
      instrumen: 'Ceklis Supervisi Kebersihan K3 Lingkungan',
      besarSampel: 'Total hari dalam bulan',
      caraSampling: 'Total sampling',
      frekuensiAnalisis: 'Bulanan',
      penanggungJawab: 'Kepala Instalasi Pemulasaraan Jenazah',
    },
  },

  // 20. IT — PMKP ONLY (1)
  {
    id: 'IMU-IT-01',
    code: 'IMU-IT-01',
    order: 62,
    category: 'IMU',
    unitCode: 'IT',
    unitLabel: 'IT / SIMRS (Khusus PMKP)',
    title: 'Ketepatan Waktu Penyelesaian Permasalahan Perangkat < 30 Menit (Software & Hardware)',
    shortTitle: 'Penyelesaian Gangguan IT < 30 Menit',
    targetValue: 100,
    targetOperator: '>=',
    targetDisplay: '100%',
    unitMeasure: 'PERCENT',
    periodicity: 'MONTHLY',
    dataMode: 'MANUAL',
    profile: {
      dasarPemikiran: 'Penyelesaian cepat gangguan perangkat kerja meminimalkan downtime pelayanan klinis dan administrasi SIMRS.',
      dimensiMutu: 'Efisiensi, Aksesibilitas, Responsivitas',
      tujuan: 'Mengukur efisiensi & responsivitas tim IT serta mengidentifikasi bottleneck layanan teknis.',
      definisiOperasional: 'Proporsi tiket insiden/permintaan layanan hardware atau software pengguna akhir yang selesai & ditutup sesuai SLA < 30 menit.',
      jenisIndikator: 'Proses',
      numeratorDesc: 'Jumlah total tiket insiden/layanan perangkat selesai tepat waktu (< 30 menit)',
      denominatorDesc: 'Jumlah total tiket insiden/layanan perangkat yang diselesaikan (ditutup)',
      kriteriaInklusi: 'Semua tiket kegagalan fungsi/konfigurasi PC, laptop, monitor, keyboard, mouse, software standar berstatus Closed',
      kriteriaEksklusi: 'Permintaan pengadaan perangkat baru; tiket Open/On Hold; gangguan infrastruktur server/network core',
      formulaText: '(Tiket selesai < 30 menit / Total tiket insiden dilayani) x 100%',
      metodePengumpulan: 'Harian / Mingguan (Ticketing ITSM)',
      sumberData: 'Sistem Ticketing IT (ITSM)',
      instrumen: 'Laporan Otomatis Sistem Ticketing (Query Report)',
      besarSampel: 'Total tiket ditutup',
      caraSampling: 'Total sampling',
      frekuensiAnalisis: 'Bulanan',
      penanggungJawab: 'Kepala Instalasi IT',
    },
  },
];

export const PMKP_INDICATOR_MAP = new Map<string, PmkpIndicatorDef>(
  PMKP_INDICATORS.map((item) => [item.id, item])
);

// ======================== TARGET EVALUATION & FORMATTING ========================

export function evaluatePmkpTarget(
  value: number | null,
  targetValue: number,
  operator: PmkpTargetOperator
): boolean | null {
  if (value === null || !Number.isFinite(value)) return null;
  switch (operator) {
    case '>=':
      return value >= targetValue;
    case '<=':
      return value <= targetValue;
    case '<':
      return value < targetValue;
    case '=':
      return Math.abs(value - targetValue) < 0.001;
    default:
      return value >= targetValue;
  }
}

export function formatPmkpValue(
  value: number | null,
  unitMeasure: PmkpUnitMeasure,
  isZeroConfirmed?: boolean
): string {
  if (value === null || !Number.isFinite(value)) {
    return isZeroConfirmed ? 'TDD (0 Sampel)' : '—';
  }
  const formatted = Number.isInteger(value) ? value.toString() : value.toFixed(2).replace(/\.00$/, '');
  return unitMeasure === 'INDEX' ? `${formatted} (Indeks)` : `${formatted}%`;
}

export function getValidationStatusMeta(status: PmkpValidationStatus): {
  label: string;
  shortLabel: string;
  tone: 'slate' | 'amber' | 'sky' | 'emerald' | 'rose';
} {
  switch (status) {
    case 'VALID':
      return { label: 'Valid (Disahkan PMKP)', shortLabel: 'Valid', tone: 'emerald' };
    case 'VALID_DENGAN_CATATAN':
      return { label: 'Valid dengan Catatan', shortLabel: 'Valid + Catatan', tone: 'sky' };
    case 'TIDAK_VALID':
      return { label: 'Tidak Valid (Revisi Unit)', shortLabel: 'Revisi Unit', tone: 'rose' };
    case 'MENUNGGU_PMKP':
      return { label: 'Menunggu Validasi Komite PMKP', shortLabel: 'Verifikasi Karu', tone: 'sky' };
    case 'MENUNGGU_KARU':
      return { label: 'Menunggu Verifikasi Kepala Unit', shortLabel: 'Menunggu Karu', tone: 'amber' };
    case 'DRAFT_UNIT':
      return { label: 'Draft PIC Unit', shortLabel: 'Draft Unit', tone: 'slate' };
    default:
      return { label: 'Belum Diinput', shortLabel: 'Belum Input', tone: 'slate' };
  }
}

export function getPdsaDecisionMeta(decision: PmkpPdsaDecision): {
  label: string;
  subtitle: string;
  tone: 'slate' | 'emerald' | 'amber' | 'rose';
} {
  switch (decision) {
    case 'ADOPSI':
      return { label: 'Adopsi', subtitle: 'Standardisasi SPO & monitoring rutin', tone: 'emerald' };
    case 'ADAPTASI':
      return { label: 'Adaptasi', subtitle: 'Modifikasi strategi Siklus PDSA 2', tone: 'amber' };
    case 'ABANDON':
      return { label: 'Abandon', subtitle: 'Hentikan strategi & lakukan RCA ulang', tone: 'rose' };
    default:
      return { label: 'Belum Evaluasi', subtitle: 'Belum ada keputusan Act', tone: 'slate' };
  }
}

// ======================== RISK GRADING MATRIX 5x5 (Pedoman hal. 15–18) ========================

export const IKP_DAMPAK_SCALE = [
  { score: 1, label: 'Tidak Signifikan', desc: 'Tidak ada cedera, tidak ada penanganan medis tambahan' },
  { score: 2, label: 'Minor', desc: 'Cedera ringan (lecet), cukup P3K, tidak memperpanjang LOS' },
  { score: 3, label: 'Moderat', desc: 'Cedera sedang (luka robek/jahit), fungsi terganggu sementara, LOS memanjang' },
  { score: 4, label: 'Mayor', desc: 'Cedera luas/berat, kehilangan fungsi permanen, kerugian material besar' },
  { score: 5, label: 'Katastropik', desc: 'Kematian tidak terkait penyakit atau kerusakan permanen fatal' },
] as const;

export const IKP_PROBABILITAS_SCALE = [
  { score: 1, label: 'Sangat Jarang', desc: 'Mungkin terjadi dalam > 5 tahun' },
  { score: 2, label: 'Jarang', desc: 'Mungkin terjadi dalam 2 – 5 tahun' },
  { score: 3, label: 'Mungkin', desc: 'Mungkin terjadi tiap 1 – 2 tahun' },
  { score: 4, label: 'Sering', desc: 'Mungkin terjadi beberapa kali dalam setahun' },
  { score: 5, label: 'Sangat Sering', desc: 'Terjadi dalam hitungan minggu atau bulan' },
] as const;

export const IKP_JENIS_LIST: Array<{ value: IkpJenis; label: string; desc: string }> = [
  { value: 'KPC', label: 'KPC', desc: 'Kondisi Potensial Cedera (belum terjadi, berpotensi)' },
  { value: 'KNC', label: 'KNC', desc: 'Kejadian Nyaris Cedera (dicegah sebelum mengenai pasien)' },
  { value: 'KTC', label: 'KTC', desc: 'Kejadian Tidak Cedera (mengenai pasien, tidak luka)' },
  { value: 'KTD', label: 'KTD', desc: 'Kejadian Tidak Diharapkan (pasien mengalami cedera/luka)' },
  { value: 'SENTINEL', label: 'SENTINEL', desc: 'Kematian atau cedera permanen berat / kriteria sentinel RS' },
];

export function computeIkpRiskGrading(dampak: number, probabilitas: number): {
  band: IkpRiskBand;
  levelLabel: string;
  slaDays: number;
  investigationType: 'Investigasi Sederhana' | 'RCA (Root Cause Analysis)';
  pic: string;
  actionSummary: string;
} {
  const d = Math.max(1, Math.min(5, Math.round(dampak)));
  const p = Math.max(1, Math.min(5, Math.round(probabilitas)));

  // Exact Pedoman PMKP 2025 Matrix (page 18):
  // Dampak 1: P 1-3 = BIRU (Low), P 4-5 = HIJAU (Moderate)
  // Dampak 2: P 1-2 = BIRU (Low), P 3-5 = HIJAU (Moderate)
  // Dampak 3: P 1-2 = HIJAU (Moderate), P 3-5 = KUNING (High)
  // Dampak 4: P 1-2 = KUNING (High), P 3-5 = MERAH (Extreme)
  // Dampak 5: P 1-5 = MERAH (Extreme)
  let band: IkpRiskBand = 'BIRU';
  if (d === 5 || (d === 4 && p >= 3)) {
    band = 'MERAH';
  } else if ((d === 4 && p <= 2) || (d === 3 && p >= 3)) {
    band = 'KUNING';
  } else if ((d === 3 && p <= 2) || (d === 2 && p >= 3) || (d === 1 && p >= 4)) {
    band = 'HIJAU';
  } else {
    band = 'BIRU';
  }

  switch (band) {
    case 'MERAH':
      return {
        band: 'MERAH',
        levelLabel: 'Extreme (Ekstrem)',
        slaDays: 45,
        investigationType: 'RCA (Root Cause Analysis)',
        pic: 'Tim Keselamatan Pasien RS (TKPRS) + Direktur',
        actionSummary: 'Prioritas tinggi, Immediate Action perbaikan segera & RCA maks. 45 hari',
      };
    case 'KUNING':
      return {
        band: 'KUNING',
        levelLabel: 'High (Tinggi)',
        slaDays: 45,
        investigationType: 'RCA (Root Cause Analysis)',
        pic: 'Tim Keselamatan Pasien RS (TKPRS)',
        actionSummary: 'Bentuk tim RCA, analisis sistem mendalam & rekomendasi maks. 45 hari',
      };
    case 'HIJAU':
      return {
        band: 'HIJAU',
        levelLabel: 'Moderate (Sedang)',
        slaDays: 14,
        investigationType: 'Investigasi Sederhana',
        pic: 'Kepala Ruangan / Unit (Verifikasi TKPRS)',
        actionSummary: 'Investigasi sederhana maks. 14 hari & diteruskan ke TKPRS/Komite Mutu',
      };
    default:
      return {
        band: 'BIRU',
        levelLabel: 'Low (Rendah)',
        slaDays: 7,
        investigationType: 'Investigasi Sederhana',
        pic: 'Kepala Ruangan / Unit',
        actionSummary: 'Investigasi sederhana maks. 7 hari, diselesaikan dan diarsipkan di unit',
      };
  }
}

export function isIkpReportedWithin48h(incidentDate: string, incidentTime: string, reportedAtIso: string): boolean {
  try {
    const safeTime = /^\d{2}:\d{2}$/.test(incidentTime) ? incidentTime : '00:00';
    const incidentMs = Date.parse(`${incidentDate}T${safeTime}:00`);
    const reportedMs = Date.parse(reportedAtIso);
    if (!Number.isFinite(incidentMs) || !Number.isFinite(reportedMs)) return true;
    const diffHours = (reportedMs - incidentMs) / (1000 * 60 * 60);
    return diffHours <= 48;
  } catch {
    return true;
  }
}

// ======================== AHRQ SAFETY CULTURE SURVEY (Lampiran 2 hal. 195–201) ========================

export interface AhrqSectionDef {
  id: 'A' | 'B' | 'C' | 'D' | 'E';
  title: string;
  scaleType: 'AGREEMENT' | 'FREQUENCY';
  scaleLabels: [string, string, string, string, string];
}

export interface AhrqQuestionDef {
  id: string;
  section: 'A' | 'B' | 'C' | 'D' | 'E';
  number: number;
  text: string;
  isNegative: boolean;
}

export const AHRQ_SECTIONS: AhrqSectionDef[] = [
  {
    id: 'A',
    title: 'Bagian A: Staf & Kerjasama Tim Unit',
    scaleType: 'AGREEMENT',
    scaleLabels: ['1 · STS', '2 · TS', '3 · N', '4 · S', '5 · SS'],
  },
  {
    id: 'B',
    title: 'Bagian B: Harapan & Tindakan Atasan',
    scaleType: 'AGREEMENT',
    scaleLabels: ['1 · STS', '2 · TS', '3 · N', '4 · S', '5 · SS'],
  },
  {
    id: 'C',
    title: 'Bagian C: Komunikasi & Umpan Balik',
    scaleType: 'FREQUENCY',
    scaleLabels: ['1 · TP', '2 · J', '3 · KK', '4 · SR', '5 · SL'],
  },
  {
    id: 'D',
    title: 'Bagian D: Frekuensi Pelaporan Kejadian',
    scaleType: 'FREQUENCY',
    scaleLabels: ['1 · TP', '2 · J', '3 · KK', '4 · SR', '5 · SL'],
  },
  {
    id: 'E',
    title: 'Bagian E: Dukungan Manajemen Rumah Sakit',
    scaleType: 'AGREEMENT',
    scaleLabels: ['1 · STS', '2 · TS', '3 · N', '4 · S', '5 · SS'],
  },
];

export const AHRQ_QUESTIONS: AhrqQuestionDef[] = [
  // Bagian A (10 items; negative: A6, A8)
  { id: 'A1', section: 'A', number: 1, text: 'Orang-orang di unit ini saling mendukung satu sama lain.', isNegative: false },
  { id: 'A2', section: 'A', number: 2, text: 'Kami memiliki cukup staf untuk menangani beban kerja.', isNegative: false },
  { id: 'A3', section: 'A', number: 3, text: 'Bila ada pekerjaan yang menumpuk/sibuk, staf unit lain sering membantu kami.', isNegative: false },
  { id: 'A4', section: 'A', number: 4, text: 'Kami bekerja layaknya sebuah tim yang solid untuk menyelesaikan pekerjaan.', isNegative: false },
  { id: 'A5', section: 'A', number: 5, text: 'Staf di unit ini diperlakukan dengan hormat oleh rekan kerjanya.', isNegative: false },
  { id: 'A6', section: 'A', number: 6, text: 'Staf merasa khawatir jika kesalahan yang mereka buat dicatat dalam laporan personalia (takut dihukum).', isNegative: true },
  { id: 'A7', section: 'A', number: 7, text: 'Kami secara aktif melakukan hal-hal untuk meningkatkan keselamatan pasien.', isNegative: false },
  { id: 'A8', section: 'A', number: 8, text: 'Kami menggunakan lebih banyak tenaga bantuan/honorer daripada yang seharusnya demi keselamatan pasien.', isNegative: true },
  { id: 'A9', section: 'A', number: 9, text: 'Bila terjadi kesalahan, kami fokus membicarakan masalahnya, bukan orangnya (siapa yang salah).', isNegative: false },
  { id: 'A10', section: 'A', number: 10, text: 'Setelah kami membuat perubahan untuk meningkatkan keselamatan pasien, kami mengevaluasi efektivitasnya.', isNegative: false },

  // Bagian B (4 items; negative: B3, B4)
  { id: 'B1', section: 'B', number: 1, text: 'Atasan saya memberikan pujian jika melihat pekerjaan dilakukan sesuai prosedur keselamatan.', isNegative: false },
  { id: 'B2', section: 'B', number: 2, text: 'Atasan saya serius mempertimbangkan masukan staf untuk meningkatkan keselamatan pasien.', isNegative: false },
  { id: 'B3', section: 'B', number: 3, text: 'Atasan saya hanya menekankan kecepatan kerja meski harus mengabaikan jalan pintas/prosedur keselamatan.', isNegative: true },
  { id: 'B4', section: 'B', number: 4, text: 'Atasan saya mengabaikan masalah keselamatan pasien yang terjadi berulang kali.', isNegative: true },

  // Bagian C (5 items; negative: C5)
  { id: 'C1', section: 'C', number: 1, text: 'Kami diberitahu mengenai kesalahan/insiden yang terjadi di unit ini.', isNegative: false },
  { id: 'C2', section: 'C', number: 2, text: 'Staf berani bicara jika melihat sesuatu yang dapat membahayakan pasien.', isNegative: false },
  { id: 'C3', section: 'C', number: 3, text: 'Staf merasa bebas untuk bertanya keputusan/tindakan dari yang lebih senior/berwenang.', isNegative: false },
  { id: 'C4', section: 'C', number: 4, text: 'Di unit ini, kami mendiskusikan cara-cara untuk mencegah agar kesalahan tidak terulang kembali.', isNegative: false },
  { id: 'C5', section: 'C', number: 5, text: 'Staf takut untuk bertanya bila ada hal yang belum jelas/tidak benar.', isNegative: true },

  // Bagian D (3 items; all positive)
  { id: 'D1', section: 'D', number: 1, text: 'Bila kesalahan terlanjur dibuat namun diketahui dan diperbaiki SEBELUM mengenai pasien (KNC), seberapa sering hal ini dilaporkan?', isNegative: false },
  { id: 'D2', section: 'D', number: 2, text: 'Bila kesalahan terlanjur dibuat dan mengenai pasien tetapi TIDAK mencederai pasien (KTC), seberapa sering hal ini dilaporkan?', isNegative: false },
  { id: 'D3', section: 'D', number: 3, text: 'Bila kesalahan terlanjur dibuat dan mencederai pasien (KTD), seberapa sering hal ini dilaporkan?', isNegative: false },

  // Bagian E (6 items; negative: E3, E4, E6)
  { id: 'E1', section: 'E', number: 1, text: 'Manajemen RS membuat iklim kerja yang mendukung keselamatan pasien.', isNegative: false },
  { id: 'E2', section: 'E', number: 2, text: 'Unit-unit di RS bekerja sama dengan baik untuk memberikan pelayanan terbaik.', isNegative: false },
  { id: 'E3', section: 'E', number: 3, text: 'Perpindahan informasi pasien antar unit sering kali bermasalah/hilang.', isNegative: true },
  { id: 'E4', section: 'E', number: 4, text: 'Sering kali tidak menyenangkan bekerja sama dengan staf dari unit lain.', isNegative: true },
  { id: 'E5', section: 'E', number: 5, text: 'Tindakan manajemen RS menunjukkan bahwa keselamatan pasien adalah prioritas utama.', isNegative: false },
  { id: 'E6', section: 'E', number: 6, text: 'Manajemen RS tampak tertarik pada keselamatan pasien hanya setelah terjadi insiden besar.', isNegative: true },
];

export const AHRQ_NEGATIVE_IDS = new Set(AHRQ_QUESTIONS.filter((q) => q.isNegative).map((q) => q.id));

export const AHRQ_DEMOGRAFI = {
  masaKerja: ['Kurang dari 1 tahun', '1 - 5 tahun', '6 - 10 tahun', 'Lebih dari 10 tahun'],
  profesi: [
    'Dokter',
    'Perawat',
    'Bidan',
    'Farmasi/Apoteker',
    'Tenaga Penunjang Medis (Lab, Radiologi, Gizi)',
    'Administrasi/Manajemen',
    'Lainnya',
  ],
  unitUtama: [
    'IGD',
    'Rawat Inap Bedah',
    'Rawat Inap Non-Bedah/Penyakit Dalam',
    'ICU',
    'Kamar Operasi',
    'Rawat Jalan',
    'Penunjang',
  ],
} as const;

export function classifyAhrqPositiveRate(pct: number): {
  level: AhrqCategoryLevel;
  label: string;
  action: string;
} {
  if (pct > 75) {
    return {
      level: 'STRENGTH',
      label: 'Area Kekuatan (Strength)',
      action: 'Budaya keselamatan sangat kuat. Pertahankan.',
    };
  }
  if (pct >= 50) {
    return {
      level: 'NEUTRAL',
      label: 'Area Menengah (Neutral)',
      action: 'Cukup baik, tetapi ada potensi masalah. Perlu pemantauan.',
    };
  }
  return {
    level: 'WEAKNESS',
    label: 'Area Kelemahan (Weakness)',
    action: 'Budaya keselamatan lemah. Perlu perbaikan prioritas segera.',
  };
}

export interface AhrqAnalyticsSummary {
  respondentCount: number;
  overallPositiveRate: number;
  overallCategory: { level: AhrqCategoryLevel; label: string; action: string };
  bySection: Array<{
    sectionId: 'A' | 'B' | 'C' | 'D' | 'E';
    title: string;
    questionCount: number;
    positiveAnswers: number;
    totalAnswers: number;
    positiveRate: number;
    category: { level: AhrqCategoryLevel; label: string; action: string };
  }>;
  byUnit: Array<{
    unitUtama: string;
    respondents: number;
    positiveRate: number;
    category: { level: AhrqCategoryLevel; label: string; action: string };
  }>;
  byQuestion: Array<{
    id: string;
    section: 'A' | 'B' | 'C' | 'D' | 'E';
    text: string;
    isNegative: boolean;
    positiveRate: number;
    category: { level: AhrqCategoryLevel; label: string; action: string };
  }>;
  nonPunitiveItemRate: number;
}

export function computeAhrqAnalytics(responses: PmkpCultureSurveyResponse[]): AhrqAnalyticsSummary {
  const n = responses.length;
  let totalPos = 0;
  let totalAns = 0;

  const qPos: Record<string, number> = {};
  const qTot: Record<string, number> = {};
  const secPos: Record<string, number> = {};
  const secTot: Record<string, number> = {};
  const unitMap = new Map<string, { respondents: number; pos: number; tot: number }>();

  for (const r of responses) {
    const unitKey = r.unitUtama || 'Lainnya';
    const uAcc = unitMap.get(unitKey) || { respondents: 0, pos: 0, tot: 0 };
    uAcc.respondents += 1;

    for (const q of AHRQ_QUESTIONS) {
      const raw = r.answers[q.id];
      if (typeof raw !== 'number' || raw < 1 || raw > 5) continue;
      // Reverse scoring for the 8 negative items (Lampiran 2 hal. 200): 1->5, 2->4, 3->3, 4->2, 5->1
      const adjusted = q.isNegative ? 6 - raw : raw;
      const isPositive = adjusted >= 4;

      totalAns += 1;
      secTot[q.section] = (secTot[q.section] || 0) + 1;
      qTot[q.id] = (qTot[q.id] || 0) + 1;
      uAcc.tot += 1;

      if (isPositive) {
        totalPos += 1;
        secPos[q.section] = (secPos[q.section] || 0) + 1;
        qPos[q.id] = (qPos[q.id] || 0) + 1;
        uAcc.pos += 1;
      }
    }
    unitMap.set(unitKey, uAcc);
  }

  const overallPositiveRate = totalAns > 0 ? Number(((totalPos / totalAns) * 100).toFixed(1)) : 0;

  const bySection = AHRQ_SECTIONS.map((sec) => {
    const pos = secPos[sec.id] || 0;
    const tot = secTot[sec.id] || 0;
    const rate = tot > 0 ? Number(((pos / tot) * 100).toFixed(1)) : 0;
    return {
      sectionId: sec.id,
      title: sec.title,
      questionCount: AHRQ_QUESTIONS.filter((q) => q.section === sec.id).length,
      positiveAnswers: pos,
      totalAnswers: tot,
      positiveRate: rate,
      category: classifyAhrqPositiveRate(rate),
    };
  });

  const byUnit = Array.from(unitMap.entries())
    .map(([unitUtama, u]) => {
      const rate = u.tot > 0 ? Number(((u.pos / u.tot) * 100).toFixed(1)) : 0;
      return {
        unitUtama,
        respondents: u.respondents,
        positiveRate: rate,
        category: classifyAhrqPositiveRate(rate),
      };
    })
    .sort((a, b) => b.positiveRate - a.positiveRate);

  const byQuestion = AHRQ_QUESTIONS.map((q) => {
    const pos = qPos[q.id] || 0;
    const tot = qTot[q.id] || 0;
    const rate = tot > 0 ? Number(((pos / tot) * 100).toFixed(1)) : 0;
    return {
      id: q.id,
      section: q.section,
      text: q.text,
      isNegative: q.isNegative,
      positiveRate: rate,
      category: classifyAhrqPositiveRate(rate),
    };
  });

  const nonPunitiveItem = byQuestion.find((q) => q.id === 'A6');

  return {
    respondentCount: n,
    overallPositiveRate,
    overallCategory: classifyAhrqPositiveRate(overallPositiveRate),
    bySection,
    byUnit,
    byQuestion,
    nonPunitiveItemRate: nonPunitiveItem?.positiveRate ?? 0,
  };
}
