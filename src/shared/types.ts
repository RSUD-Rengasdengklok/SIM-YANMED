export type UnitCategory = 'Pelayanan Medis' | 'Penunjang Medis';

export type UnitCode =
  | 'RAD'
  | 'LAB'
  | 'FAR'
  | 'GIZ'
  | 'REH'
  | 'BDR'
  | 'RM'
  | 'CSSD'
  | 'PJZ'
  | 'IGD'
  | 'RJ'
  | 'RI'
  | 'ICU'
  | 'IBS'
  | 'VK';

export type RoleCode = 'SUPER_ADMIN' | 'MANAJEMEN' | 'KEPALA_UNIT' | 'STAF_UNIT';

export type FeatureKey =
  | 'dashboard'
  | 'input_data'
  | 'edit_data'
  | 'hapus_data'
  | 'verifikasi_hasil'
  | 'integrasi_rujukan'
  | 'generate_laporan'
  | 'master_data'
  | 'audit_log'
  | 'manajemen_user_role'
  | 'akses_lintas_unit';

export type ShiftCode = 'SIF 1' | 'SIF 2' | 'SIF 3';

export type AgeCategory = 'Balita' | 'Anak' | 'Dewasa' | 'Lansia';

export type PriorityLevel = 'Normal' | 'Cito' | 'Kritis';

export interface UnitDefinition {
  code: UnitCode;
  name: string;
  shortName: string;
  category: UnitCategory;
  slaLabel: string;
  slaMaxMinutes: number;
  targetPercent: number;
  secondaryMetricLabel: string;
  secondaryTargetPercent: number;
  secondaryDirection: 'max' | 'min';
  examCatalog: string[];
  defaultStaff: string[];
  defaultLocations: string[];
  customFieldLabel: string;
  customFieldPlaceholder: string;
  description: string;
}

export interface UserProfile {
  id: string;
  username: string;
  namaLengkap: string;
  jabatan: string;
  nipStr?: string;
  role: RoleCode;
  unitCode: UnitCode | 'ALL';
  statusAktif: boolean;
}

export type RolePermissionsMap = Record<RoleCode, Record<FeatureKey, boolean>>;

export interface ExamMasterItem {
  kode: string;
  nama: string;
  modalitas: string;
  isThorax: boolean;
  unitCode: UnitCode;
  statusAktif: boolean;
}

export interface DoctorMasterItem {
  id: string;
  nama: string;
  nipSip: string;
  spesialisasi: string;
  kontak: string;
  jadwal: string;
  statusAktif: boolean;
}

export interface StaffMasterItem {
  id: string;
  nama: string;
  nipStr: string;
  jabatan: string;
  unitCode: UnitCode;
  kontak: string;
  jadwal: string;
  statusAktif: boolean;
}

export interface ModalityMasterItem {
  kode: string;
  nama: string;
  ruangan: string;
  unitCode: UnitCode;
  statusAktif: boolean;
}

export interface QualityTargets {
  thoraxMaxMinutes: number;
  thoraxTargetPercent: number;
  rejectMaxPercent: number;
  byUnit: Record<string, { slaMaxMinutes: number; targetPercent: number; secondaryTargetPercent: number }>;
}

export interface MasterDataBundle {
  pemeriksaan: ExamMasterItem[];
  dokterList: DoctorMasterItem[];
  staffList: StaffMasterItem[];
  modalitasList: ModalityMasterItem[];
  asalPasien: string[];
  jaminan: string[];
  ukuranFilm: string[];
  alasanReject: string[];
}

export interface ServiceRecord {
  id: string;
  unitCode: UnitCode;
  timestampInput: string;
  tanggalMasuk: string; // YYYY-MM-DD
  periodeBulan: string; // YYYY-MM
  periodeTriwulan: string; // Q1-Q4
  tahun: number;
  sif: ShiftCode;
  petugas: string;
  dpjp: string;
  noRm: string;
  namaPasien: string;
  asalPasien: string;
  jenisKelamin: 'Laki-laki' | 'Perempuan';
  tanggalLahir: string; // YYYY-MM-DD
  usiaThn: number;
  usiaBln: number;
  usiaHari: number;
  kategoriUsia: AgeCategory;
  jenisJaminan: string;
  modalitas: string;
  jenisPemeriksaan: string;
  prioritas: PriorityLevel;
  // Radiology-specific & shared quality fields
  isThorax: boolean;
  jumlahEkspose: number;
  dosisMgy: number;
  statusFilm: 'Tanpa Film (Digital)' | 'Baik' | 'Reject';
  ukuranFilm: string;
  jmlFilmTerpakai: number;
  jmlFilmDitolak: number;
  alasanReject: string;
  // Workflow timing (2-stage)
  waktuDaftar: string; // HH:MM
  waktuFotoSelesai: string; // HH:MM
  waktuEkspertise: string; // HH:MM (or '' if pending)
  durasiMenit: number | null;
  statusWaktuTunggu: string;
  // Generic unit metadata
  catatanKlinis?: string;
  nilaiTambahan?: string;
  isFlaggedIssue?: boolean;
  referralId?: string;
  updatedBy?: string;
  updatedAt?: string;
}

export interface CrossUnitReferral {
  id: string;
  createdAt: string;
  fromUnit: UnitCode;
  toUnit: UnitCode;
  noRm: string;
  namaPasien: string;
  dpjp: string;
  prioritas: PriorityLevel;
  tindakanDiminta: string;
  catatanKlinis: string;
  status: 'Menunggu' | 'Diproses' | 'Selesai';
  createdBy: string;
  recordId?: string;
  updatedAt: string;
}

export interface NotificationItem {
  id: string;
  createdAt: string;
  title: string;
  message: string;
  severity: 'info' | 'warning' | 'critical' | 'success';
  category: 'laporan' | 'rujukan' | 'sla' | 'ekspertise' | 'audit';
  targetUnit: UnitCode | 'ALL';
  actorName: string;
  readBy: string[];
  relatedId?: string;
}

export interface AuditLogItem {
  id: string;
  timestamp: string;
  action: 'INSERT' | 'UPDATE' | 'DELETE' | 'LOGIN' | 'EXPORT' | 'RBAC';
  entity: string;
  entityId: string;
  unitCode: UnitCode | 'ALL';
  actorUsername: string;
  actorName: string;
  actorRole: RoleCode;
  summary: string;
  oldData: Record<string, unknown> | null;
  newData: Record<string, unknown> | null;
}

export interface ReportLogItem {
  id: string;
  timestamp: string;
  format: 'PDF' | 'PPTX' | 'EXCEL';
  unitScope: UnitCode | 'ALL';
  periodeTipe: string;
  periodeLabel: string;
  totalPasien: number;
  capaianMutu: number;
  angkaReject: number;
  pembuat: string;
}

export interface PeriodFilter {
  periodeTipe: 'Bulanan' | 'Triwulan' | 'Tahunan' | 'Kustom';
  tahun: number;
  periodeBulan: string;
  triwulan: 'Q1' | 'Q2' | 'Q3' | 'Q4';
  startDate: string;
  endDate: string;
}

export interface MonthlyBreakdownPoint {
  monthIndex: number;
  bulanKey: string;
  label: string;
  shortLabel: string;
  total: number;
  byShift: Record<ShiftCode, number>;
  byUsia: Record<AgeCategory, number>;
  byGender: Record<'Laki-laki' | 'Perempuan', number>;
  byJaminan: Record<string, number>;
  byAsal: Record<string, number>;
  thoraxTotal: number;
  thoraxSesuai: number;
  capaianThorax: number;
  thoraxStatus: 'TERCAPAI' | 'EVALUASI';
  filmTotal: number;
  filmReject: number;
  angkaReject: number;
  rejectStatus: 'TERCAPAI' | 'EVALUASI';
  slaTotal: number;
  slaSesuai: number;
  capaianSla: number;
}

export interface DailyTrendPoint {
  tanggal: string;
  label: string;
  fullDate: string;
  total: number;
  sif1: number;
  sif2: number;
  sif3: number;
  thorax: number;
  reject: number;
}

export interface AnalyticsSummary {
  unitScope: UnitCode | 'ALL';
  annualYear: number;
  targets: QualityTargets;
  kpi: {
    totalKunjungan: number;
    menungguVerifikasi: number;
    slaTotal: number;
    slaSesuai: number;
    capaianSla: number;
    slaStatus: 'TERCAPAI' | 'EVALUASI';
    thoraxTotal: number;
    thoraxSesuai: number;
    capaianThorax: number;
    thoraxStatus: 'TERCAPAI' | 'EVALUASI';
    totalFilmTerpakai: number;
    totalFilmReject: number;
    angkaReject: number;
    rejectStatus: 'TERCAPAI' | 'EVALUASI';
    kasusKritis: number;
    rataDurasiMenit: number;
  };
  annualQualitySummary: {
    thoraxTotal: number;
    thoraxSesuai: number;
    capaianThorax: number;
    thoraxStatus: 'TERCAPAI' | 'EVALUASI';
    filmTotal: number;
    filmReject: number;
    angkaReject: number;
    rejectStatus: 'TERCAPAI' | 'EVALUASI';
  };
  dailyTrend: DailyTrendPoint[];
  monthlyBreakdown: MonthlyBreakdownPoint[];
  byAsal: Record<string, number>;
  byJaminan: Record<string, number>;
  byUsia: Record<AgeCategory, number>;
  byGender: Record<'Laki-laki' | 'Perempuan', number>;
  byShift: Record<ShiftCode, number>;
  byModalitas: Record<string, number>;
  byAlasanReject: Record<string, number>;
  byUnit: Array<{
    unitCode: UnitCode;
    unitName: string;
    shortName: string;
    category: UnitCategory;
    total: number;
    pending: number;
    capaianSla: number;
    targetPercent: number;
    status: 'TERCAPAI' | 'EVALUASI';
    avgMinutes: number;
    kritis: number;
  }>;
  top10Exams: Array<{ nama: string; jumlah: number }>;
  allActiveExams: Array<{ nama: string; jumlah: number }>;
  narasi: string[];
}

export interface AiExtractedRecord {
  unitCode: UnitCode;
  noRm?: string;
  namaPasien?: string;
  tanggalLahir?: string;
  jenisKelamin?: 'Laki-laki' | 'Perempuan';
  asalPasien?: string;
  jenisJaminan?: string;
  dpjp?: string;
  jenisPemeriksaan?: string;
  modalitas?: string;
  prioritas?: PriorityLevel;
  catatanKlinis?: string;
  confidenceNote?: string;
}

export interface AiAnomalyResult {
  summary: string;
  anomalies: Array<{
    unitCode: UnitCode | 'ALL';
    severity: 'warning' | 'critical' | 'info';
    title: string;
    detail: string;
    recommendation: string;
  }>;
  generatedAt: string;
}

export type SimrsImportSourceType = 'excel' | 'text' | 'media';

export type SimrsImportFieldKey =
  | 'ignore'
  | 'noRm'
  | 'namaPasien'
  | 'tanggalMasuk'
  | 'tanggalLahir'
  | 'usiaThn'
  | 'jenisKelamin'
  | 'asalPasien'
  | 'jenisJaminan'
  | 'dpjp'
  | 'petugas'
  | 'modalitas'
  | 'jenisPemeriksaan'
  | 'prioritas'
  | 'sif'
  | 'waktuDaftar'
  | 'waktuFotoSelesai'
  | 'waktuEkspertise'
  | 'statusFilm'
  | 'ukuranFilm'
  | 'jmlFilmTerpakai'
  | 'jmlFilmDitolak'
  | 'alasanReject'
  | 'jumlahEkspose'
  | 'dosisMgy'
  | 'catatanKlinis'
  | 'nilaiTambahan';

export interface SimrsColumnMappingItem {
  sourceColumn: string;
  targetField: SimrsImportFieldKey;
  confidence?: 'high' | 'medium' | 'low';
  sampleValue?: string;
}

export interface SimrsDraftRowInput {
  unitCode: UnitCode;
  tanggalMasuk: string;
  sif?: ShiftCode;
  petugas?: string;
  dpjp?: string;
  noRm: string;
  namaPasien: string;
  asalPasien?: string;
  jenisKelamin?: 'Laki-laki' | 'Perempuan';
  tanggalLahir?: string;
  jenisJaminan?: string;
  modalitas?: string;
  jenisPemeriksaan: string;
  prioritas?: PriorityLevel;
  isThorax?: boolean;
  jumlahEkspose?: number;
  dosisMgy?: number;
  statusFilm?: ServiceRecord['statusFilm'];
  ukuranFilm?: string;
  jmlFilmTerpakai?: number;
  jmlFilmDitolak?: number;
  alasanReject?: string;
  waktuDaftar?: string;
  waktuFotoSelesai?: string;
  waktuEkspertise?: string;
  catatanKlinis?: string;
  nilaiTambahan?: string;
}

export type SimrsDraftStatus = 'baru' | 'duplikat' | 'perlu_cek';

export interface SimrsImportDraftRow {
  rowId: string;
  selected: boolean;
  status: SimrsDraftStatus;
  issues: string[];
  duplicateOfId?: string;
  duplicateReason?: string;
  data: SimrsDraftRowInput;
}

export interface SimrsBulkImportResult {
  inserted: ServiceRecord[];
  insertedCount: number;
  skippedCount: number;
  message: string;
}

// --- Bank Darah Rumah Sakit (BDRS) Domain Types ---

export type BloodGroup = 'A' | 'B' | 'AB' | 'O';
export type RhesusType = 'Positif (+)' | 'Negatif (-)';
export type BloodComponentCode = 'WB' | 'PRC' | 'TC' | 'FFP';
export type BdrsBagStatus = 'Tersedia' | 'Terpakai' | 'Kadaluarsa' | 'Dibatalkan';
export type BdrsRequestStatus =
  | 'Menunggu'
  | 'Pemeriksaan Crossmatch'
  | 'Siap Diambil'
  | 'Terpenuhi'
  | 'Dibatalkan';

export interface BdrsComponentItem {
  id: string;
  kode: BloodComponentCode | string;
  nama: string;
  suhuSimpan: string;
  masaSimpanHari: number;
  volumeDefaultMl: number;
  keterangan: string;
  hargaPengeluaranPmi: number;
  tarifPendapatanRs: number;
  statusAktif: boolean;
}

export interface BdrsUtdSource {
  id: string;
  kode: string;
  nama: string;
  kota: string;
  alamat: string;
  telepon: string;
  pic: string;
  statusAktif: boolean;
}

export interface BdrsSettings {
  minStokA: number;
  minStokB: number;
  minStokAb: number;
  minStokO: number;
  hargaPmiDefault: number;
  tarifRsDefault: number;
}

export interface BdrsBloodBag {
  id: string;
  noKantong: string;
  golDarah: BloodGroup;
  rhesus: RhesusType;
  komponen: BloodComponentCode | string;
  volumeMl: number;
  tglSadap: string; // YYYY-MM-DD
  tglKadaluarsa: string; // YYYY-MM-DD
  asalUtd: string;
  statusKantong: BdrsBagStatus;
  restockId?: string;
  requestId?: string;
  updatedAt: string;
}

export interface BdrsRestock {
  id: string;
  tglRestok: string; // YYYY-MM-DD
  namaUtd: string;
  noBeritaAcara: string;
  golDarah: BloodGroup;
  rhesus: RhesusType;
  komponen: BloodComponentCode | string;
  jumlahKantong: number;
  daftarNoKantong: string;
  tglSadap: string; // YYYY-MM-DD
  tglKadaluarsa: string; // YYYY-MM-DD
  volumeMl: number;
  petugasPenerima: string;
  keterangan: string;
  createdAt: string;
}

export interface BdrsRequest {
  id: string;
  tglPermintaan: string; // YYYY-MM-DD
  noRm: string;
  namaPasien: string;
  jenisKelamin: 'Laki-laki' | 'Perempuan';
  golDarah: BloodGroup;
  rhesus: RhesusType;
  komponen: BloodComponentCode | string;
  jumlahKantong: number;
  ruangan: string;
  dokterPengirim: string;
  diagnosa: string;
  indikasiTransfusi: string;
  hbPasien: string;
  petugasPemeriksa: string;
  hasilCrossmatch: string;
  kantongDiberikan: string; // comma-separated bag numbers
  status: BdrsRequestStatus;
  tglSelesai?: string;
  createdAt: string;
  updatedAt: string;
}

export interface BdrsBootstrapBundle {
  components: BdrsComponentItem[];
  utdSources: BdrsUtdSource[];
  settings: BdrsSettings;
  bags: BdrsBloodBag[];
  restocks: BdrsRestock[];
  requests: BdrsRequest[];
}

export interface BdrsLowStockAlert {
  golDarah: BloodGroup;
  available: number;
  minimum: number;
  deficit: number;
  severity: 'kritis' | 'waspada';
}

export interface BdrsMonthlyPoint {
  monthIndex: number;
  label: string;
  shortLabel: string;
  pasienUnik: number;
  jumlahKunjungan: number;
  jumlahKantong: number;
  pendapatan: number;
  pengeluaran: number;
  selisihGap: number;
  golA: number;
  golB: number;
  golO: number;
  golAB: number;
  wb: number;
  prc: number;
  tc: number;
  ffp: number;
  lakiUnik: number;
  perempuanUnik: number;
}

export interface BdrsRegisterRow {
  idPermintaan: string;
  visitSeq: number;
  tanggal: string;
  noRm: string;
  namaPasien: string;
  jenisKelamin: 'Laki-laki' | 'Perempuan';
  golDarah: BloodGroup;
  rhesus: RhesusType;
  komponen: string;
  jumlahKantong: number;
  ruangan: string;
  dokterPengirim: string;
  status: BdrsRequestStatus;
  hargaSatuanPmi: number;
  tarifSatuanRs: number;
  biayaPengeluaran: number;
  biayaPendapatan: number;
  selisihGap: number;
  kantongDiberikan: string;
}

export interface BdrsAnalyticsResult {
  totals: {
    pasienUnik: number;
    lakiUnik: number;
    perempuanUnik: number;
    jumlahKunjungan: number;
    jumlahKantong: number;
    pengeluaran: number;
    pendapatan: number;
    selisihGap: number;
  };
  byBloodGroup: Record<BloodGroup, number>;
  byComponent: Record<'WB' | 'PRC' | 'TC' | 'FFP', number>;
  months: BdrsMonthlyPoint[];
  registerRows: BdrsRegisterRow[];
}


