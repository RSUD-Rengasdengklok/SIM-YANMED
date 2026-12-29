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

export type RoleCode =
  | 'SUPER_ADMIN'
  | 'MANAJEMEN'
  | 'KA_INSTALASI'
  | 'KEPALA_UNIT'
  | 'MOD'
  | 'STAF_UNIT';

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
  ranapZone?: RanapZoneCode | null;
  rajalPoliScope?: string[] | null;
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
  pmkpChecks?: Record<string, boolean>;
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

// --- Instalasi Rawat Inap (SIM-RANAP) Domain Types ---

export type RanapZoneCode = 'Z01' | 'Z02' | 'Z03' | 'Z04' | 'Z05';
export type RanapBedStatus = 'READY' | 'OCCUPIED' | 'CLEANING' | 'MAINTENANCE';
export type RanapEpisodeStatus = 'DIRAWAT' | 'PULANG' | 'DIRUJUK' | 'MENINGGAL' | 'PINDAH_ZONA';
export type RanapClassCode = 'VVIP' | 'VIP' | 'Kelas 1' | 'Kelas 2' | 'Kelas 3' | 'ISO';
export type RanapAgeGroup = 'Neonatus' | 'Balita' | 'Anak' | 'Dewasa' | 'Lansia';
export type RanapRiskLevel = 'Rendah' | 'Sedang' | 'Tinggi';

export interface RanapZoneMeta {
  kode: RanapZoneCode;
  nama: string;
  lantai: string;
  peruntukan: string;
  totalBed: number;
}

export interface RanapBed {
  id: string; // e.g., Z01-301-B1
  kodeBed: string; // e.g., RI-BED-001
  kodeZona: RanapZoneCode;
  namaZona: string;
  lantai: string;
  peruntukan: string;
  noKamar: string;
  noBed: string;
  kelas: RanapClassCode;
  statusBed: RanapBedStatus;
  activeEpisodeId?: string;
  catatanBed: string;
  updatedAt: string;
}

export interface RanapEpisode {
  id: string;
  timestampInput: string;
  periodeBulan: string; // YYYY-MM
  periodeTriwulan: string; // Q1-Q4
  tahun: number;
  sifMasuk: ShiftCode;
  petugasInput: string;
  kodeZona: RanapZoneCode;
  namaZona: string;
  noKamar: string;
  noBed: string;
  kelasPerawatan: RanapClassCode;
  bedId: string;
  statusRawat: RanapEpisodeStatus;
  // Identitas & Admisi
  noRm: string;
  namaPasien: string;
  nik: string;
  jenisKelamin: 'Laki-laki' | 'Perempuan';
  tanggalLahir: string; // YYYY-MM-DD
  usiaThn: number;
  kategoriUsia: RanapAgeGroup;
  jenisJaminan: string;
  asalMasuk: string;
  asalFaskes: string;
  jenisKunjungan: 'Baru' | 'Lama';
  statusPasien: 'Non Infeksius' | 'Infeksius';
  tglMasuk: string; // YYYY-MM-DD
  jamBedReady: string; // HH:MM
  jamMasuk: string; // HH:MM
  durasiTransferMenit: number | null;
  dpjp: string;
  spesialisasi: string;
  kodeIcd10: string;
  diagnosisMasuk: string;
  diagnosisKeluar: string;
  kasusTb: 'Tidak' | 'Ya';
  identifikasiPasien: 'Ya' | 'Tidak';
  skorRisikoJatuh: RanapRiskLevel;
  // Mutu & Keselamatan
  asesmenKepSelesai: string; // YYYY-MM-DDTHH:MM or HH:MM or ''
  asesmenMedisSelesai: string; // YYYY-MM-DDTHH:MM or HH:MM or ''
  statusAsesmen24J: 'Patuh' | 'Tidak Patuh' | 'Menunggu';
  upayaCegahJatuh: 'Ya' | 'Tidak';
  kejadianJatuhCacat: 'Tidak' | 'Ya';
  kejadianHais: 'Tidak' | 'Ya';
  kejadianIdo: 'Tidak' | 'Ya';
  jenisInsiden: string;
  sasaranKeselamatan: string;
  surveilancePpi: string;
  rencanaPulang: boolean;
  // Kepulangan / Discharge
  tglKeluar: string; // YYYY-MM-DD or ''
  jamAccPulang: string; // HH:MM or ''
  jamKeluar: string; // HH:MM or ''
  durasiDokumenPulangMenit: number | null;
  caraKeluar: string;
  kategoriMeninggal: '' | '< 48 Jam' | '>= 48 Jam';
  lamaDirawatLos: number | null;
  alasanRujuk: string;
  alasanAps: string;
  catatanKlinis: string;
  updatedAt: string;
}

export interface RanapQualityLog {
  id: string;
  tanggal: string; // YYYY-MM-DD
  periodeBulan: string;
  kodeZona: RanapZoneCode;
  namaZona: string;
  episodeId: string;
  noRm: string;
  namaPasien: string;
  dpjp: string;
  jamVisite: string; // HH:MM
  visiteOleh: string;
  statusVisite: 'Patuh' | 'Tidak Patuh';
  observasiIdentifikasi: 'Ya' | 'Tidak';
  observasiJatuh: 'Ya' | 'Tidak';
  petugasPencatat: string;
  createdAt: string;
}

export interface RanapShiftCensus {
  id: string;
  tanggal: string; // YYYY-MM-DD
  periodeBulan: string;
  periodeTriwulan: string;
  tahun: number;
  kodeZona: RanapZoneCode;
  namaZona: string;
  sif: ShiftCode;
  petugasPj: string;
  pasienAwal: number;
  pasienMasuk: number;
  pindahMasuk: number;
  pulangHidup: number;
  pulangAps: number;
  dirujuk: number;
  meninggalKurang48: number;
  meninggalLebih48: number;
  pindahKeluar: number;
  pasienSisaAkhir: number;
  nihilMutasi: boolean;
  statusKonfirmasi: 'Terkonfirmasi' | 'Draft';
  catatanOperan: string;
  timestampKonfirmasi: string;
}

export interface RanapIcd10Item {
  kode: string;
  nama: string;
  spesialisasi: string;
}

export interface RanapSettings {
  borMin: number;
  borMax: number;
  alosMin: number;
  alosMax: number;
  toiMin: number;
  toiMax: number;
  btoMinThn: number;
  btoMaxThn: number;
  ndrMaxPermil: number;
  gdrMaxPermil: number;
  targetAsesmen24J: number;
  targetVisite: number;
  targetJatuh: number;
  targetIdentifikasi: number;
  targetApsMax: number;
  targetHaisMax: number;
  targetTransferMenit: number;
  targetPulangMenit: number;
}

export interface RanapReferences {
  jaminan: string[];
  asalMasuk: string[];
  asalFaskes: string[];
  caraKeluar: string[];
  jenisInsiden: string[];
  sasaranKeselamatan: string[];
  surveilancePpi: string[];
  icd10List: RanapIcd10Item[];
}

export type RanapBayiStatus =
  | 'RAWAT_GABUNG'
  | 'PULANG_BERSAMA_IBU'
  | 'PINDAH_PERINA'
  | 'PINDAH_NICU'
  | 'DIRUJUK'
  | 'MENINGGAL';

export interface RanapBayiRawatGabung {
  id: string;
  episodeIbuId: string;
  noRmIbu: string;
  namaIbu: string;
  kodeZona: RanapZoneCode;
  namaZona: string;
  noKamar: string;
  noBed: string;
  noRmBayi: string;
  namaBayi: string;
  jenisKelamin: 'Laki-laki' | 'Perempuan';
  caraLahir: string;
  tglLahir: string; // YYYY-MM-DD
  jamLahir: string; // HH:mm
  tglGabung: string; // YYYY-MM-DD
  jamGabung: string; // HH:mm
  beratLahirGram: number;
  dpjpAnak: string;
  statusBayi: RanapBayiStatus;
  tglKeluar: string; // YYYY-MM-DD or ''
  jamKeluar: string; // HH:mm or ''
  alasanStatus: string;
  catatanKlinis: string;
  petugasInput: string;
  timestampInput: string;
  updatedAt: string;
}

export interface RanapBayiSummary {
  aktifSaatIni: number;
  totalPeriode: number;
  normalPeriode: number;
  scPeriode: number;
  lainnyaPeriode: number;
  pulangBersamaIbu: number;
  pindahPerina: number;
  pindahNicu: number;
  dirujuk: number;
  meninggal: number;
  aktifPerZona: Record<RanapZoneCode, number>;
}

export interface RanapAnnualSeriesItem {
  key: string;
  title: string;
  group: 'demografi' | 'klinis' | 'keselamatan';
  categories: string[];
  rows: Array<{ label: string; months: number[]; total: number }>;
  monthTotals: number[];
  grandTotal: number;
}

export interface RanapAsesmenMonthlyPoint {
  monthIndex: number;
  shortLabel: string;
  num: number;
  denum: number;
  pct: number;
  target: number;
  status: '' | 'TERCAPAI' | 'BELUM TERCAPAI';
}

export interface RanapReportSignatories {
  jabatanPembuat: string;
  namaPembuat: string;
  nipPembuat: string;
  jabatanMengetahui: string;
  namaMengetahui: string;
  nipMengetahui: string;
  rtlPdsa: string;
}

export type FatmawatiAsuhanJenis = 'HAMIL' | 'NIFAS' | 'BAYI_SEHAT';
export type FatmawatiAsuhanStatus = 'PEMANTAUAN' | 'SELESAI' | 'DIRUJUK';
export type FatmawatiAsuhanKondisi = 'NORMAL' | 'DENGAN_PENYULIT';
export type FatmawatiKinerjaKey =
  | 'asuhan_hamil'
  | 'asuhan_nifas_normal'
  | 'obs_nifas_penyulit'
  | 'kb_pasca_nifas'
  | 'asuhan_bayi_sehat';

export interface FatmawatiAsuhanRecord {
  idAsuhan: string;
  timestampInput: string;
  tanggal: string; // YYYY-MM-DD
  jam: string; // HH:mm
  periodeBulan: string; // YYYY-MM
  tahun: number;
  shift: ShiftCode;
  jenisAsuhan: FatmawatiAsuhanJenis;
  statusAsuhan: FatmawatiAsuhanStatus;
  statusKondisi: FatmawatiAsuhanKondisi;
  kbPascaNifas: 'Ya' | 'Tidak';
  metodeKb: string;
  linkedEpisodeId: string;
  linkedBayiId: string;
  noKamar: string;
  noBed: string;
  noRm: string;
  namaPasien: string;
  bidanPenanggungJawab: string;
  tdSistolik: string;
  tdDiastolik: string;
  nadi: string;
  suhu: string;
  rr: string;
  parameterKhusus: Record<string, string>;
  soapS: string;
  soapO: string;
  soapA: string;
  soapP: string;
  checklist: Record<string, boolean>;
  catatanTambahan: string;
}

export interface FatmawatiKinerjaDef {
  key: FatmawatiKinerjaKey;
  nomor: number;
  label: string;
  shortLabel: string;
  sumber: string;
}

export interface FatmawatiKinerjaItemSummary {
  key: FatmawatiKinerjaKey;
  nomor: number;
  label: string;
  shortLabel: string;
  realisasi: number;
  target: number | null;
  capaianPct: number | null;
  status: 'TERCAPAI' | 'EVALUASI' | 'TDD';
}

export interface FatmawatiKinerjaBidanRow {
  nama: string;
  totalAsuhan: number;
  hamil: number;
  nifasNormal: number;
  nifasPenyulit: number;
  bayiSehat: number;
  checklistPct: number | null;
  soapLengkapPct: number | null;
  kinerja: Record<FatmawatiKinerjaKey, number>;
  totalKinerja: number;
}

export interface FatmawatiAsuhanKinerjaResult {
  totalAsuhan: number;
  byJenis: Record<FatmawatiAsuhanJenis, number>;
  byStatus: Record<FatmawatiAsuhanStatus, number>;
  avgChecklistPct: number | null;
  soapLengkapPct: number | null;
  kbByMetode: Array<{ metode: string; count: number }>;
  bayiGabungZ01Count: number;
  bayiLinkedCount: number;
  kinerjaItems: FatmawatiKinerjaItemSummary[];
  bidanRows: FatmawatiKinerjaBidanRow[];
  totalKinerja: number;
  filteredAsuhan: FatmawatiAsuhanRecord[];
}

export interface FatmawatiAsuhanPrefill {
  jenisAsuhan: FatmawatiAsuhanJenis;
  noKamar: string;
  noBed: string;
  noRm: string;
  namaPasien: string;
  linkedEpisodeId: string;
  linkedBayiId: string;
  bidanPenanggungJawab: string;
  statusKondisi: FatmawatiAsuhanKondisi;
  parameterKhusus?: Record<string, string>;
}

export interface RanapBootstrapBundle {
  beds: RanapBed[];
  episodes: RanapEpisode[];
  qualityLogs: RanapQualityLog[];
  census: RanapShiftCensus[];
  bayiRawatGabung: RanapBayiRawatGabung[];
  asuhanFatmawati?: FatmawatiAsuhanRecord[];
  fatmawatiTargets?: Partial<Record<FatmawatiKinerjaKey, number | null>>;
  settings: RanapSettings;
  references: RanapReferences;
}

export interface RanapPublicTvBed {
  id: string;
  kodeZona: RanapZoneCode;
  namaZona: string;
  lantai: string;
  peruntukan: string;
  noKamar: string;
  noBed: string;
  kelas: RanapClassCode;
  statusBed: RanapBedStatus;
}

export interface RanapPublicTvZoneSummary {
  kodeZona: RanapZoneCode;
  namaZona: string;
  lantai: string;
  peruntukan: string;
  total: number;
  ready: number;
  occupied: number;
  cleaning: number;
  maintenance: number;
  borPercent: number;
}

export interface RanapPublicTvClassSummary {
  kelas: RanapClassCode;
  total: number;
  ready: number;
  occupied: number;
  cleaning: number;
  maintenance: number;
}

export interface RanapPublicTvSummary {
  updatedAt: string;
  totals: {
    total: number;
    ready: number;
    occupied: number;
    cleaning: number;
    maintenance: number;
    borPercent: number;
  };
  zones: RanapPublicTvZoneSummary[];
  classes: RanapPublicTvClassSummary[];
  beds: RanapPublicTvBed[];
}

export interface RanapEfficiencyMetrics {
  jumlahBed: number;
  jumlahHariPeriode: number;
  hariPerawatan: number;
  totalLamaDirawat: number;
  pasienKeluarTotal: number;
  pasienKeluarHidup: number;
  pasienMeninggalKurang48: number;
  pasienMeninggalLebih48: number;
  pasienMasuk: number;
  bor: number;
  alos: number;
  toi: number;
  bto: number;
  btoAnnualized: number;
  ndr: number;
  gdr: number;
}

export interface RanapQualityIndicator {
  kode: string;
  kategori: 'IMP-U' | 'INM' | 'SPM' | 'PERDIR';
  nama: string;
  numerator: number;
  denominator: number;
  capaian: number;
  satuan: '%' | 'mnt';
  targetLabel: string;
  targetValue: number;
  direction: 'min' | 'max';
  status: 'TERCAPAI' | 'EVALUASI' | 'BELUM ADA DATA';
}

export interface RanapMonthlyPoint {
  monthIndex: number;
  label: string;
  shortLabel: string;
  admisi: number;
  pulang: number;
  hariPerawatan: number;
  bor: number;
  alos: number;
  toi: number;
  bto: number;
  ndr: number;
  gdr: number;
  transferPatuhPct: number;
  pulangPatuhPct: number;
  visitePatuhPct: number;
  asesmen24JPct: number;
  apsCount: number;
  haisCount: number;
  meninggalCount: number;
}

export interface RanapAnalyticsResult {
  scopeLabel: string;
  periodLabel: string;
  year: number;
  efficiency: RanapEfficiencyMetrics;
  indicators: RanapQualityIndicator[];
  topIcd10: Array<{ kode: string; nama: string; jumlah: number }>;
  byJaminan: Array<{ label: string; jumlah: number }>;
  byAsalMasuk: Array<{ label: string; jumlah: number }>;
  byCaraKeluar: Array<{ label: string; jumlah: number }>;
  byZone: Array<{
    kodeZona: RanapZoneCode;
    namaZona: string;
    totalBed: number;
    aktif: number;
    admisi: number;
    pulang: number;
    bor: number;
    alos: number;
    toi: number;
    bto: number;
    ndr: number;
    gdr: number;
  }>;
  monthly: RanapMonthlyPoint[];
  annualSeries: RanapAnnualSeriesItem[];
  asesmenAwalMonthly: RanapAsesmenMonthlyPoint[];
  asesmenAwalTotal: {
    num: number;
    denum: number;
    pct: number;
    target: number;
    status: '' | 'TERCAPAI' | 'BELUM TERCAPAI';
  };
  bayiRawatGabung: RanapBayiSummary;
  censusCompliancePct: number;
  rtlAuto: string;
  barberJohnsonPoint: {
    toi: number;
    alos: number;
    bor: number;
    btoAnnualized: number;
    inEfficientRegion: boolean;
  };
}

/* ============================================================================
 * MODUL TERPADU IGD & PONEK (FlowTrack RSUD Rengasdengklok)
 * ============================================================================ */

export type IgdZoneCode =
  | 'RESUSITASI'
  | 'KUNING_BEDAH'
  | 'KUNING_MEDIK'
  | 'HIJAU'
  | 'PONEK'
  | 'ISOLASI';

export type IgdTriageLevel = 'MERAH' | 'KUNING' | 'HIJAU' | 'HITAM';

export type IgdFlowStage =
  | 'ARRIVED'
  | 'TRIAGED'
  | 'DOCTOR_ASSESSMENT'
  | 'DIAGNOSTIC_AND_CONSULT'
  | 'DECISION_MADE'
  | 'BOARDING_ADMISSION'
  | 'COMPLETED';

export type IgdSupportStatus = 'NONE' | 'ORDERED' | 'IN_PROGRESS' | 'COMPLETED';

export type IgdDisposition = 'PENDING' | 'RAWAT_INAP' | 'PULANG' | 'RUJUK' | 'MENINGGAL';

export type IgdTargetWard =
  | ''
  | 'BANGSAL_UMUM'
  | 'ICU'
  | 'HCU'
  | 'NICU_PICU'
  | 'KAMAR_OPERASI'
  | 'ISOLASI_INAP';

export type IgdStaffCategory = 'DOKTER_IGD' | 'PERAWAT_IGD' | 'BIDAN_PONEK';

export interface IgdBed {
  bedNumber: string;
  zone: IgdZoneCode;
  zoneLabel: string;
  capacityType: string;
}

export interface IgdStaff {
  staffId: string;
  nipSip: string;
  fullName: string;
  category: IgdStaffCategory;
  specialtyOrUnit: string;
  phone: string;
  schedule: string;
  status: 'AKTIF' | 'CUTI_NONAKTIF';
  updatedAt: string;
}

export interface IgdSupportItem {
  status: IgdSupportStatus;
  note: string;
  updatedAt: string;
}

export interface IgdSpecialistConsultItem extends IgdSupportItem {
  specialistName: string;
}

export interface IgdSupportServices {
  lab: IgdSupportItem;
  radiology: IgdSupportItem;
  pharmacy: IgdSupportItem;
  specialistConsult: IgdSpecialistConsultItem;
}

export interface IgdTimestamps {
  arrivalAt: string;
  triageAt: string;
  doctorSeenAt: string;
  diagnosticOrderAt: string;
  diagnosticResultAt: string;
  consultRequestedAt: string;
  consultAnsweredAt: string;
  decisionAt: string;
  departureAt: string;
}

export interface IgdPatient {
  id: string;
  mrNumber: string;
  name: string;
  age: number;
  gender: 'L' | 'P';
  arrivalMode: string;
  chiefComplaint: string;
  kodeIcd10?: string;
  workingDiagnosis: string;
  triage: IgdTriageLevel;
  zone: IgdZoneCode;
  bedNumber: string;
  doctorInCharge: string;
  nurseInCharge: string;
  flowStage: IgdFlowStage;
  timestamps: IgdTimestamps;
  supportServices: IgdSupportServices;
  disposition: IgdDisposition;
  targetWard: IgdTargetWard;
  bottleneckReason: string;
  notes: string;
  linkedPonekId?: string;
  updatedAt: string;
}

export interface IgdStateBundle {
  beds: IgdBed[];
  staff: IgdStaff[];
  patients: IgdPatient[];
}

export interface IgdBootstrapResponse {
  beds: IgdBed[];
  staff: IgdStaff[];
  patients: IgdPatient[];
  serverTime: string;
}

export interface IgdPublicTvPayload {
  serverTime: string;
  totalBeds: number;
  summary: {
    activeCount: number;
    redCount: number;
    yellowCount: number;
    greenAndPonekCount: number;
    boardingCount: number;
    freeBeds: number;
  };
  patients: Array<
    Pick<
      IgdPatient,
      | 'id'
      | 'mrNumber'
      | 'name'
      | 'age'
      | 'gender'
      | 'triage'
      | 'zone'
      | 'bedNumber'
      | 'doctorInCharge'
      | 'nurseInCharge'
      | 'flowStage'
      | 'timestamps'
      | 'supportServices'
      | 'disposition'
      | 'targetWard'
      | 'bottleneckReason'
    >
  >;
}

/* ============================================================================
 * MODUL REKAM MEDIS (RM) — KODING & KLAIM TERPADU
 * Diadaptasi dari logika Casemix: fokus koding penuh (Belum & Sudah Dicoding),
 * Pending Tahap 1 & 2, Kunci Periode Bulanan, dan Import Cerdas.
 * Tanpa verifikasi berkas & tanpa upload PDF/Google Drive.
 * ============================================================================ */

export type RmCodingStatus = 'Sudah' | 'Belum';
export type RmFinalStatus = 'LENGKAP' | 'BELUM LENGKAP' | 'PENDING';
export type RmServiceType = 'Rawat Inap' | 'Rawat Jalan';
export type RmPendingStage = 'Tahap_1' | 'Tahap_2';
export type RmLockModuleScope = 'ALL' | 'CBGS_REGULER' | 'PENDING_1' | 'PENDING_2';
export type RmImportKind = 'REKAP_INAP' | 'REKAP_JALAN' | 'SEMONGKO' | 'TXT_EKLAIM' | 'PENDING_T1' | 'PENDING_T2';

export interface RmClaimInap {
  id: string;
  noSep: string;
  parentSep?: string;
  namaPasien: string;
  noRm: string;
  hakKelas: string;
  namaRuangan: string;
  nomorKamar: string;
  kelasRawat: string;
  tanggalRegistrasi: string; // YYYY-MM-DD
  tanggalPulang: string; // YYYY-MM-DD
  tanggalAcuanKlaim: string; // YYYY-MM-DD
  periodYm: string; // YYYY-MM
  namaDpjp: string;
  icd10: string; // comma-separated codes, e.g. "A91, E87.6"
  icd9: string; // comma-separated codes, e.g. "99.18, 99.04"
  tarifInacbg: number;
  statusPending: 'Ya' | 'Tidak';
  alasanPending: string;
  rujukEksternal: 'Ya' | 'Tidak';
  rsRujukan: string;
  tindakLanjut?: string;
  statusKoding: RmCodingStatus;
  statusAkhir: RmFinalStatus;
  isBayiSehat: boolean;
  isKonsulInternal?: boolean;
  jenisKelamin: 'Laki-laki' | 'Perempuan' | '';
  tanggalLahir: string; // YYYY-MM-DD or ''
  usiaPasien: string;
  catatan: string;
  sourceImport: string;
  updatedBy: string;
  updatedAt: string;
}

export interface RmClaimJalan {
  id: string;
  noSep: string; // supports KONSUL_* prefix for Konsul Internal
  parentSep: string;
  namaPasien: string;
  noRm: string;
  jenisLayanan: string; // Poliklinik name or 'IGD'
  tanggalRegistrasi: string; // YYYY-MM-DD
  tanggalAcuanKlaim: string; // YYYY-MM-DD
  periodYm: string; // YYYY-MM
  dpjp: string;
  icd10: string;
  icd9: string;
  tarifInacbg: number;
  statusPending: 'Ya' | 'Tidak';
  alasanPending: string;
  rujukEksternal: 'Ya' | 'Tidak';
  rsRujukan: string;
  tindakLanjut: string;
  statusKoding: RmCodingStatus;
  ketTidakLengkap: string;
  statusAkhir: RmFinalStatus;
  isKonsulInternal: boolean;
  masukRanapExcluded: boolean;
  jenisKelamin: 'Laki-laki' | 'Perempuan' | '';
  tanggalLahir: string;
  usiaPasien: string;
  catatan: string;
  sourceImport: string;
  updatedBy: string;
  updatedAt: string;
}

export interface RmClaimPending {
  id: string;
  tahap: RmPendingStage;
  jenisLayanan: RmServiceType;
  noSep: string;
  namaPasien: string;
  noRm: string;
  namaRuangan: string;
  tanggalRegistrasi: string;
  tanggalPulang: string;
  tanggalAcuanKlaim: string;
  periodYm: string;
  namaDpjp: string;
  icd10Asal: string;
  icd9Asal: string;
  tarifAsal: number;
  icd10: string;
  icd9: string;
  tarifInacbg: number;
  alasanPending: string;
  statusRevisi: string; // e.g. '' | '[SELESAI REVISI]' | '[TXT E-KLAIM REVISI]' | '[PENDING TAHAP 2]'
  statusKoding: RmCodingStatus;
  selesaiRevisi: boolean;
  catatan: string;
  updatedBy: string;
  updatedAt: string;
}

export interface RmDataLock {
  lockId: string;
  moduleScope: RmLockModuleScope;
  periodYm: string; // YYYY-MM
  isLocked: boolean;
  reason: string;
  lockedBy: string;
  lockedAt: string;
}

export interface RmBootstrapBundle {
  inap: RmClaimInap[];
  jalan: RmClaimJalan[];
  pending: RmClaimPending[];
  locks: RmDataLock[];
  serverTime: string;
}

export interface RmImportSummary {
  kind: RmImportKind;
  insertedCount: number;
  updatedCount: number;
  queuedUncodedCount: number;
  alreadyCodedCount: number;
  skippedLockedCount: number;
  skippedDuplicateCount: number;
  excludedIgdToRanapCount: number;
  skippedInvalidCount: number;
  message: string;
  warnings: string[];
}

/* ============================================================================
 * MODUL INTENSIF & PERINATOLOGI (ICU, PICU, NICU, PERINA & EKSPANSI HCU)
 * Standar SK Direktur No. 000.8.1.1/337/RSUD-Rdk/XI/2026 & Pedoman PMKP RSUD
 * ============================================================================ */

export type IpiUnitCode = 'ICU' | 'PICU' | 'NICU' | 'PERINA' | 'HCU';
export type IpiScopeCode = 'ALL' | 'NICU_PERINA' | IpiUnitCode;
export type IpiBedStatus = 'READY' | 'OCCUPIED' | 'CLEANING' | 'MAINTENANCE';
export type IpiCareStatus =
  | 'DIRAWAT'
  | 'RENCANA_PINDAH'
  | 'PINDAH_UNIT'
  | 'PINDAH_RANAP'
  | 'PULANG'
  | 'DIRUJUK'
  | 'MENINGGAL';
export type IpiPeriodType = 'BULANAN' | 'TRIWULAN' | 'TAHUNAN';
export type IpiImuStatus = 'TERCAPAI' | 'EVALUASI' | 'TDD';
export type IpiRefCategory = 'DPJP' | 'ALAT_KRITIS' | 'JAMINAN' | 'ASAL_MASUK' | 'CARA_KELUAR' | 'ICD10';

export interface IpiBed {
  idBed: string;
  kodeUnit: IpiUnitCode;
  namaUnit: string;
  lantai: string;
  tipeBed: string; // 'Reguler' | 'Isolasi' | 'Inkubator' | 'Box Bayi'
  noBed: string;
  isActive: boolean; // HCU default false (ekspansi 5 bed)
  statusBed: IpiBedStatus;
  activeEpisodeId: string;
  catatanBed: string;
}

export interface IpiRefItem {
  id: string;
  kategori: IpiRefCategory;
  kode: string;
  nilai: string;
  subInfo: string;
}

export interface IpiEpisode {
  idEpisode: string;
  timestampInput: string;
  periodeBulan: string; // '01'..'12'
  periodeTriwulan: 'Q1' | 'Q2' | 'Q3' | 'Q4';
  tahun: number;
  sifMasuk: ShiftCode;
  petugasInput: string;
  kodeUnit: IpiUnitCode;
  namaUnit: string;
  idBed: string;
  noBed: string;
  tipeBed: string;
  statusRawat: IpiCareStatus;
  noRm: string;
  namaPasien: string;
  nik: string;
  jenisKelamin: 'L' | 'P';
  tanggalLahir: string; // YYYY-MM-DD
  usiaTeks: string;
  kategoriUsia: string;
  jenisJaminan: string;
  asalMasuk: string;
  tglMasuk: string; // YYYY-MM-DD
  jamMasuk: string; // HH:mm
  dpjpUtama: string;
  dpjpKonsulen: string;
  kodeIcd10: string;
  diagnosisMasuk: string;
  diagnosisKeluar: string;
  alatBantuNapas: string; // 'Tanpa Alat' | 'O2 Kanul/NRM' | 'HFNC' | 'CPAP' | 'Ventilator Mekanik'
  tglMulaiVentilator: string;
  tglLepasVentilator: string;
  totalHariVentilator: number;
  pakaiInkubator: boolean;
  pakaiMonitor: boolean;
  // ICU fields
  kriteriaPrioritasIcu: string; // 'Prioritas 1' | 'Prioritas 2' | 'Prioritas 3' | 'N/A'
  skorApacheSofa: string;
  isReadmissionIcu72j: boolean;
  jamSejakKeluarSebelumnya: number | null;
  kejadianJatuhCacat: boolean;
  // PICU fields
  kondisiPindahRanap: string; // 'Stabil' | 'Belum Stabil' | 'N/A'
  isReadmissionPicu48j: boolean;
  alasanMasukKembali: string;
  dpjpSebelumnya: string;
  // NICU & Perina fields (14 parameter neonatal lengkap)
  beratLahirGram: number | null;
  kategoriBbl: string; // 'Makrosomia (>4000gr)' | 'BBL Normal (2500 gr s/d 4000 gr)' | 'BBLR (< 2500 gr)' | 'BBLSR (1000 gr - 1500 gr)' | 'N/A'
  keteranganBbl: string;
  statusPenangananBblr: string; // 'N/A' | 'Berhasil' | 'Tidak Berhasil'
  kriteriaInklusiBblr: string; // 'N/A' | 'Inklusi' | 'Eksklusi'
  usiaGestasiMinggu: string;
  apgarMenit1: number | null;
  kriteriaAsfiksiaApgar: string; // 'Iya' | 'Tidak' | 'N/A'
  terpasangAlatNapasAsf: string; // 'Iya' | 'Tidak' | 'N/A'
  apgarMenit5: number | null;
  kriteriaInklusiAsfiksia: string; // 'N/A' | 'Inklusi' | 'Eksklusi'
  apgar15: string;
  tempatLahir: string; // 'Dalam RSUD' | 'Luar RSUD / Rujukan' | 'N/A'
  eksklusiKongenitalFatal: boolean;
  kasusAsfiksia: string; // 'Ya' | 'Tidak' | 'N/A'
  outcomeAsfiksia: string; // 'Berhasil' | 'Gagal' | 'N/A'
  pelaksanaanImd1Jam: string; // 'Ya' | 'Tidak' | 'Eksklusi' | 'N/A'
  pelaksanaanPmk: string; // 'Ya' | 'Tidak' | 'Eksklusi' | 'N/A'
  edukasiAsiEksklusif: string; // 'Ya' | 'Tidak' | 'N/A'
  // Keselamatan Pasien (IKP, SKP, Risiko Jatuh) & Surveilans PPI
  risikoJatuh: string; // 'Rendah' | 'Sedang' | 'Tinggi'
  upayaCegahJatuh: string; // 'Patuh' | 'Tidak Patuh' | 'N/A'
  identifikasiPasien: string; // 'Patuh' | 'Tidak Patuh'
  jenisInsiden: string; // 'Tidak Cedera' | 'Kondisi Potensial Cedera' | 'Kejadian Nyaris Cedera' | 'Kejadian Tidak Cedera' | 'Kejadian Tidak Diharapkan' | 'Sentinel'
  sasaranKeselamatan: string; // 'Tidak Ada' | 'Identitas Pasien' | 'Komunikasi Efektif' | 'Keamanan Obat' | 'Tepat Operasi' | 'Risiko Infeksi' | 'Pasien Jatuh'
  statusInfeksius: string; // 'Non Infeksius' | 'Infeksius'
  surveilansPpi: string; // 'Tidak Ada' | 'Phlebitis' | 'Infeksi Saluran Darah' | 'Infeksi Saluran Kemih' | 'Infeksi Daerah Operasi' | 'Hospital Acquired Pneumonia' | 'Ventilator Acquired Pneumonia'
  // Discharge & Mutasi fields
  tglKeluar: string;
  jamKeluar: string;
  caraKeluar: string;
  unitTujuanPindah: string;
  kategoriMeninggal: string; // '<48 Jam' | '>=48 Jam' | ''
  lamaDirawatLos: number;
  kejadianVapHais: boolean;
  catatanKlinis: string;
  parentEpisodeId?: string;
}

export interface IpiShiftCensus {
  idSensus: string;
  tanggal: string; // YYYY-MM-DD
  periodeBulan: string;
  periodeTriwulan: 'Q1' | 'Q2' | 'Q3' | 'Q4';
  tahun: number;
  kodeUnit: IpiUnitCode;
  namaUnit: string;
  sif: ShiftCode;
  petugasPj: string;
  pasienAwal: number;
  pasienMasuk: number;
  pindahMasuk: number;
  keluarHidupPindah: number;
  pulangAps: number;
  dirujuk: number;
  meninggalKurang48: number;
  meninggalLebih48: number;
  pasienSisaAkhir: number;
  jmlPasienVentilator: number;
  jmlPerawatJaga: number;
  statusRasioPerawat: string;
  statusKonfirmasi: string; // 'Ada Pasien/Mutasi' | 'Nihil Pasien/Mutasi'
  catatanOperan: string;
  timestampKonfirmasi: string;
}

export interface IpiSkpLog {
  idLog: string;
  tanggal: string; // YYYY-MM-DD
  periodeBulan: string;
  periodeTriwulan: 'Q1' | 'Q2' | 'Q3' | 'Q4';
  tahun: number;
  kodeUnit: IpiUnitCode;
  sif: ShiftCode;
  skp1Num: number;
  skp1Den: number;
  skp2Num: number;
  skp2Den: number;
  skp3Num: number;
  skp3Den: number;
  skp4Num: number;
  skp4Den: number;
  skp5Num: number;
  skp5Den: number;
  skp6Num: number;
  skp6Den: number;
  petugasInput: string;
}

export interface IpiLogRecord {
  idRecord: string;
  timestamp: string;
  tipeRecord: 'SDM_UNIT' | 'KENDALA_RTL' | 'LAPORAN';
  periodeBulan: string;
  tahun: number;
  kodeUnit: IpiUnitCode | 'ALL';
  pembuat: string;
  judulAtauKategori: string;
  detailDeskripsi: string;
  tindakLanjutAtauFormat: string;
  statusTindakLanjut: string;
}

export interface IpiReadmissionCheck {
  isReadmission: boolean;
  thresholdHours: number;
  jamSelisih: number | null;
  idEpisodeSebelumnya?: string;
  tglKeluarSebelumnya?: string;
  diagnosisSebelumnya?: string;
  dpjpSebelumnya?: string;
}

export interface IpiReadmissionDetailItem {
  idEpisode: string;
  monthIndex: number; // 0..11
  bulanLabel: string;
  unit: 'ICU (<72j)' | 'PICU (<48j)';
  kodeUnit: 'ICU' | 'PICU';
  tglMasuk: string;
  jamMasuk: string;
  namaPasien: string;
  noRm: string;
  alasanMasukKembali: string;
  jamSelisih: number | null;
  kodeIcd10: string;
  diagnosis: string;
  dpjpUtama: string;
  dpjpSebelumnya: string;
}

export interface IpiReadmissionAnnualSummary {
  year: number;
  months: string[];
  icuCounts: number[];
  picuCounts: number[];
  totalCounts: number[];
  totalIcu: number;
  totalPicu: number;
  grandTotal: number;
  details: IpiReadmissionDetailItem[];
}

export interface IpiLifeSupportItem {
  kode: string;
  nama: string;
  used: number;
  total: number;
  available: number;
}

export interface IpiLifeSupportSummary {
  ventilator: IpiLifeSupportItem;
  incubator: IpiLifeSupportItem;
  cpap: IpiLifeSupportItem;
  monitor: IpiLifeSupportItem;
  infantWarmer: IpiLifeSupportItem;
  syringePump: IpiLifeSupportItem;
  infusionPump: IpiLifeSupportItem;
  beds: {
    ready: number;
    occupied: number;
    cleaning: number;
    maintenance: number;
    total: number;
  };
}

export interface IpiUnitMetrics {
  kodeUnit: IpiUnitCode;
  namaUnit: string;
  kapasitasBed: number;
  hariPeriode: number;
  hp: number;
  ld: number;
  masuk: number;
  keluar: number;
  meninggalKurang48: number;
  meninggalLebih48: number;
  bor: number;
  alos: number;
  toi: number;
  bto: number;
  ndr: number;
  gdr: number;
  ventDays: number;
  vur: number;
}

export interface IpiImuItem {
  kode: string;
  unit: IpiUnitCode;
  nama: string;
  numerator: number;
  denominator: number;
  capaian: number | null;
  targetText: string;
  targetVal: number;
  targetOp: '>=' | '<' | '<=' | '==';
  status: IpiImuStatus;
  keterangan: string;
}

export interface IpiSkpSummaryItem {
  key: string;
  nama: string;
  num: number;
  den: number;
  capaian: number | null;
  target: number;
  status: IpiImuStatus;
}

export interface IpiAnnualSeriesMatrix {
  keys: string[];
  counts: Record<string, number[]>;
}

export interface IpiAnnualImuMonthPoint {
  num: number;
  den: number;
  pct: number | null;
  status: IpiImuStatus;
}

export interface IpiAnnualImuReport {
  kode: string;
  unit: IpiUnitCode | 'KESELAMATAN';
  nama: string;
  numLabel: string;
  denLabel: string;
  targetOp: '>=' | '<' | '<=' | '==';
  targetVal: number;
  targetText: string;
  months: IpiAnnualImuMonthPoint[];
  total: IpiAnnualImuMonthPoint;
}

export interface IpiNeonatalAnalytics {
  bblKeys: string[];
  bblTotals: Record<string, number>;
  bblSeries12: Record<string, number[]>;
  apgarKeys: string[];
  apgar1Totals: Record<string, number>;
  apgar5Totals: Record<string, number>;
  apgar1Series12: Record<string, number[]>;
  apgar5Series12: Record<string, number[]>;
}

export interface IpiAnalyticsResult {
  meta: {
    cakupan: IpiScopeCode;
    cakupanLabel: string;
    tipePeriode: IpiPeriodType;
    periodeLabel: string;
    tahun: number;
    generatedAt: string;
  };
  summary: {
    kapasitasBed: number;
    hariPeriode: number;
    hp: number;
    ld: number;
    masuk: number;
    keluar: number;
    bor: number;
    borStatus: 'IDEAL' | 'UNDER' | 'OVERLOAD';
    alos: number;
    toi: number;
    bto: number;
    ndr: number;
    gdr: number;
    ventDays: number;
    vur: number;
  };
  shiftCompliance: {
    filled: number;
    expected: number;
    persen: number;
  };
  unitComparison: IpiUnitMetrics[];
  imuList: IpiImuItem[];
  annualImuReports: IpiAnnualImuReport[];
  readmissionCases: Array<{
    unit: string;
    idEpisode: string;
    noRm: string;
    nama: string;
    tglMasuk: string;
    jamSelisih: number | null;
    kodeIcd10: string;
    diagnosis: string;
    dpjpUtama: string;
    dpjpSebelumnya: string;
    alasanMasukKembali: string;
  }>;
  readmissionAnnual: IpiReadmissionAnnualSummary;
  skpSummary: IpiSkpSummaryItem[];
  trends: {
    labels: string[];
    masuk: number[];
    ventDays: number[];
  };
  distributions: {
    jaminan: Record<string, number>;
    asalMasuk: Record<string, number>;
    caraKeluar: Record<string, number>;
    gender: { L: number; P: number };
    usia: Record<string, number>;
  };
  top10Icd: Array<{ label: string; jumlah: number }>;
  sdmList: IpiLogRecord[];
  kendalaList: IpiLogRecord[];
  pdsaNarrative: string;
  neonatalAnalytics: IpiNeonatalAnalytics;
  annualBreakdown: {
    year: number;
    months: Array<{ label: string; shortLabel: string }>;
    series: {
      sif: IpiAnnualSeriesMatrix;
      unit: IpiAnnualSeriesMatrix;
      gender: IpiAnnualSeriesMatrix;
      jaminan: IpiAnnualSeriesMatrix;
      asal: IpiAnnualSeriesMatrix;
      caraKeluar: IpiAnnualSeriesMatrix;
      jenisInsiden: IpiAnnualSeriesMatrix;
      sasaranKeselamatan: IpiAnnualSeriesMatrix;
      risikoJatuh: IpiAnnualSeriesMatrix;
      statusPasien: IpiAnnualSeriesMatrix;
      surveilansPpi: IpiAnnualSeriesMatrix;
      bbl: IpiAnnualSeriesMatrix;
      apgar1: IpiAnnualSeriesMatrix;
      apgar5: IpiAnnualSeriesMatrix;
      readmission: IpiAnnualSeriesMatrix;
    };
    mutuPelayanan: Array<{
      bor: number;
      alos: number;
      toi: number;
      bto: number;
      ndr: number;
      gdr: number;
    }>;
  };
}

export interface IpiBootstrapBundle {
  beds: IpiBed[];
  episodes: IpiEpisode[];
  census: IpiShiftCensus[];
  skpLogs: IpiSkpLog[];
  logs: IpiLogRecord[];
  references: IpiRefItem[];
  hcuActive: boolean;
  activeUnits: IpiUnitCode[];
  serverTime: string;
  supabaseFallbackNotice?: string;
}

export interface IpiPublicTvUnitSummary {
  kodeUnit: IpiUnitCode;
  namaUnit: string;
  lantai: string;
  total: number;
  ready: number;
  occupied: number;
  cleaning: number;
  maintenance: number;
  borPercent: number;
  beds: Array<{
    idBed: string;
    noBed: string;
    tipeBed: string;
    statusBed: IpiBedStatus;
  }>;
}

export interface IpiPublicTvPayload {
  updatedAt: string;
  hcuActive: boolean;
  lifeSupport: IpiLifeSupportSummary;
  units: IpiPublicTvUnitSummary[];
}

export interface IpiReportSignatories {
  jabatanPembuat: string;
  namaPembuat: string;
  nipPembuat: string;
  jabatanMengetahui: string;
  namaMengetahui: string;
  nipMengetahui: string;
  rtlPdsa: string;
}

// =========================================================================
// RAWAT JALAN (SIM-RAWAT JALAN) — 10 UNIT (LOKET-RAJAL + 9 POLIKLINIK)
// =========================================================================

export type RajalPoliCode =
  | 'LOKET-RAJAL'
  | 'POLI-PD'
  | 'POLI-BDH'
  | 'POLI-ANK'
  | 'POLI-OBG'
  | 'POLI-SRF'
  | 'POLI-GIGI'
  | 'POLI-VAKSIN'
  | 'POLI-MCU'
  | 'POLI-DOTS';

export type RajalPoliStatus = 'Buka' | 'Istirahat' | 'Tutup' | 'Tidak Praktik' | 'Penuh';
export type RajalJamBukaStatus = 'Tepat Waktu' | 'Terlambat' | 'Tidak Praktik' | 'Buka Lebih Awal';
export type RajalVisitStatus = 'Menunggu' | 'Skrining' | 'Diperiksa' | 'Penunjang' | 'Selesai' | 'Batal';
export type RajalJenisPasien = 'Baru' | 'Lama';
export type RajalJenisInsiden =
  | 'Tidak Cedera'
  | 'Kondisi Potensial Cedera'
  | 'Kejadian Nyaris Cedera'
  | 'Kejadian Tidak Cedera'
  | 'Kejadian Tidak Diharapkan'
  | 'Sentinel';
export type RajalPeriodType = 'BULANAN' | 'TRIWULAN' | 'TAHUNAN';
export type RajalTriwulan = 'Q1' | 'Q2' | 'Q3' | 'Q4';
export type RajalAnnualCategoryKey =
  | 'poli'
  | 'dpjp'
  | 'ikp'
  | 'jenis'
  | 'caraDaftar'
  | 'jaminan'
  | 'gender'
  | 'usia'
  | 'disposisi';
export type RajalYesNo = 'Ya' | 'Tidak';
export type RajalSkpLogCategory = 'SKP' | 'IKM' | 'SDM' | 'KENDALA' | 'LAPORAN';
export type RajalRefCategory =
  | 'DPJP'
  | 'JAMINAN'
  | 'CARA_DAFTAR'
  | 'DISPOSISI'
  | 'PENYEBAB_LAMA'
  | 'MOMEN_ID'
  | 'PROFESI'
  | 'ICD10'
  | 'TARGET_MUTU';

export interface RajalPoli {
  kodePoli: RajalPoliCode | string;
  namaPoli: string;
  lokasi: string;
  isKlinis: boolean;
  jamBukaStd: string; // HH:mm
  jamTutupStd: string; // HH:mm
  hariPraktik: string;
  dpjpUtama: string;
  kuotaHarian: number;
  statusAktif: boolean;
}

export type RajalSesiPelayanan = 'Pagi' | 'Siang';

export interface RajalVisit {
  id: string;
  tanggal: string; // YYYY-MM-DD
  sesiPelayanan?: RajalSesiPelayanan;
  kodePoli: string;
  noRm: string;
  namaPasien: string;
  nik?: string;
  jk: 'L' | 'P';
  tglLahir: string; // YYYY-MM-DD
  umur: number;
  jenisPasien: RajalJenisPasien;
  caraDaftar: string; // Onsite | Mobile JKN | Online | Anjungan | Rujukan
  jaminan: string;
  dpjp: string;
  jamDaftar: string; // HH:mm
  jamSkrining: string; // HH:mm
  jamDokter: string; // HH:mm
  jamSelesai: string; // HH:mm
  wtrjMenit: number | null;
  statusWtrj: 'Patuh (<=60m)' | 'Tidak Patuh (>60m)' | 'Eksklusi' | 'Belum Dihitung';
  penyebabTungguLama: string;
  eksklusiWtrj: boolean;
  icd10: string;
  diagnosa: string;
  penunjangLab: boolean;
  penunjangRad: boolean;
  penunjangFarmasi: boolean;
  rmeLengkap24j: boolean;
  asesmenRisikoJatuh: boolean;
  skriningRisikoJatuh: 'Rendah' | 'Sedang' | 'Tinggi';
  jenisInsiden?: RajalJenisInsiden | string;
  disposisi: string;
  statusKunjungan: RajalVisitStatus;
  catatan: string;
  createdBy: string;
  updatedAt: string;
}

export interface RajalJamBuka {
  id: string;
  tanggal: string; // YYYY-MM-DD
  kodePoli: string;
  dpjp: string;
  jamStandar: string; // HH:mm
  jamAktual: string; // HH:mm
  selisihMenit: number;
  status: RajalJamBukaStatus;
  alasan: string;
  tindakLanjut: string;
  createdBy: string;
  updatedAt: string;
}

export interface RajalSensus {
  id: string;
  tanggal: string; // YYYY-MM-DD
  kodePoli: string;
  totalKunjungan: number;
  pasienBaru: number;
  pasienLama: number;
  totalSelesai: number;
  totalBatal: number;
  avgWtrjMenit: number;
  patuhWtrjCount: number;
  statusTutup: 'Tutup Tepat Waktu' | 'Tutup Terlambat';
  waktuTutup: string; // HH:mm
  catatan: string;
  closedBy: string;
  updatedAt: string;
}

export interface RajalIdentifikasiSurvey {
  id: string;
  tanggal: string; // YYYY-MM-DD
  kodePoli: string;
  profesi: string;
  namaPetugas: string;
  momen: string;
  noRm: string;
  tanyaNama: RajalYesNo;
  tanyaTglLahir: RajalYesNo;
  verbal: RajalYesNo;
  visual: RajalYesNo;
  patuh: boolean;
  catatan: string;
  observer: string;
  updatedAt: string;
}

export interface RajalSkpKendalaLog {
  id: string;
  tanggal: string; // YYYY-MM-DD
  kategori: RajalSkpLogCategory;
  kodePoli: string;
  judul: string;
  subKategori: string; // SKP-1..SKP-6, IKM, SDM, Kendala, PDF/PPTX
  nilaiNumerik: number | null;
  denominator: number | null;
  status: 'Open' | 'Proses' | 'Selesai' | 'Tercapai' | 'Perlu Perbaikan';
  uraian: string;
  rtlPdsa: string;
  pic: string;
  targetSelesai: string; // YYYY-MM-DD
  createdBy: string;
  updatedAt: string;
}

export interface RajalRefItem {
  id: string;
  kategori: RajalRefCategory;
  kode: string;
  label: string;
  extra?: string;
  statusAktif: boolean;
}

export interface RajalStateBundle {
  polis: RajalPoli[];
  visits: RajalVisit[];
  jamBuka: RajalJamBuka[];
  sensus: RajalSensus[];
  identifikasi: RajalIdentifikasiSurvey[];
  logs: RajalSkpKendalaLog[];
  references: RajalRefItem[];
}

export interface RajalBootstrapBundle extends RajalStateBundle {
  serverTime: string;
  supabaseFallbackNotice?: string;
}

export interface RajalPublicTvPoliCard {
  kodePoli: string;
  namaPoli: string;
  lokasi: string;
  isKlinis: boolean;
  jamBukaStd: string;
  jamTutupStd: string;
  jamAktual: string | null;
  statusJamBuka: RajalJamBukaStatus | 'Belum Input';
  statusSensus: 'Sudah Tutup' | 'Berjalan' | 'Belum Input';
  totalKunjunganHariIni: number;
  menunggu: number;
  selesai: number;
  avgWtrjMenit: number | null;
  patuhWtrjPercent: number | null;
}

export interface RajalPublicTvPayload {
  updatedAt: string;
  tanggal: string;
  totalKunjunganHariIni: number;
  avgWtrjMenit: number | null;
  patuhWtrjPercent: number | null;
  jamBukaTepatPercent: number | null;
  poliTutupCount: number;
  poliKlinisTotal: number;
  polis: RajalPublicTvPoliCard[];
}

export interface RajalReminderItem {
  kodePoli: string;
  namaPoli: string;
  jenis: 'BELUM_JAM_BUKA' | 'BELUM_TUTUP_SENSUS' | 'WTRJ_RENDAH' | 'IDENTIFIKASI_BELUM_CUKUP';
  severity: 'info' | 'warning' | 'critical';
  pesan: string;
}

export interface RajalMonthlyMatrixRow {
  month: number; // 1..12
  label: string;
  kunjungan: number;
  pasienBaru: number;
  pasienLama: number;
  wtrjNum: number;
  wtrjDen: number;
  wtrjPercent: number | null;
  avgWtrj: number | null;
  jamBukaNum: number;
  jamBukaDen: number;
  jamBukaPercent: number | null;
  idNum: number;
  idDen: number;
  idPercent: number | null;
  rmeNum: number;
  rmeDen: number;
  rmePercent: number | null;
  jatuhNum: number;
  jatuhDen: number;
  jatuhPercent: number | null;
  penunjangCount: number;
  rujukInapCount: number;
  rujukBalikCount: number;
  batalCount: number;
  ikmScore: number | null;
  skpAvgPercent: number | null;
}

export interface RajalPoliComparisonRow {
  kodePoli: string;
  namaPoli: string;
  isKlinis: boolean;
  kunjungan: number;
  pasienBaru: number;
  pasienLama: number;
  wtrjPercent: number | null;
  avgWtrj: number | null;
  jamBukaPercent: number | null;
  idPercent: number | null;
  rmePercent: number | null;
  jatuhPercent: number | null;
  sensusTutupCount: number;
}

export interface RajalDailyComplianceCell {
  day: number;
  dateStr: string;
  jamBukaOk: boolean;
  hasVisit: boolean;
  sensusClosed: boolean;
  visitCount: number;
  status: 'LENGKAP' | 'PARSIAL' | 'BELUM' | 'LIBUR';
}

export interface RajalDailyComplianceRow {
  kodePoli: string;
  namaPoli: string;
  days: RajalDailyComplianceCell[];
  closedDays: number;
  totalWorkDays: number;
  compliancePercent: number;
}

export interface RajalDpjpStat {
  dpjp: string;
  poli: string;
  total: number;
  baru: number;
  lama: number;
  avgWtrj: number | null;
  wtrjPersen: number | null;
  insidenCount: number;
}

export interface RajalAnnualSeriesMatrix {
  keys: string[];
  counts: Record<string, number[]>;
}

export interface RajalIkpSummary {
  yearTotalAman: number;
  yearTotalInsiden: number;
  yearSentinel: number;
  periodTotalAman: number;
  periodTotalInsiden: number;
  periodSentinel: number;
}

export interface RajalAnalyticsResult {
  year: number;
  month: number; // 0 = all months
  periodType: RajalPeriodType;
  triwulan: RajalTriwulan;
  selectedPoli: string; // 'ALL' or kodePoli
  kpi: {
    totalKunjungan: number;
    pasienBaru: number;
    pasienLama: number;
    wtrjPercent: number | null;
    wtrjNum: number;
    wtrjDen: number;
    avgWtrjMenit: number | null;
    jamBukaPercent: number | null;
    jamBukaNum: number;
    jamBukaDen: number;
    idPercent: number | null;
    idNum: number;
    idDen: number;
    idPopulasiN: number;
    idSampleTarget: number;
    idSampleTargetSlovin: number;
  };
  clinicalStrip: {
    rmeLengkapPercent: number | null;
    rmeNum: number;
    rmeDen: number;
    risikoJatuhPercent: number | null;
    jatuhNum: number;
    jatuhDen: number;
    penunjangOrderCount: number;
    penunjangPercent: number | null;
    rujukInapCount: number;
    rujukBalikCount: number;
    batalCount: number;
  };
  monthlyMatrix: RajalMonthlyMatrixRow[];
  poliComparison: RajalPoliComparisonRow[];
  perDpjp: RajalDpjpStat[];
  ikpSummary: RajalIkpSummary;
  annualSeries: Record<RajalAnnualCategoryKey, RajalAnnualSeriesMatrix>;
  topDiagnosa: Array<{ icd10: string; diagnosa: string; count: number }>;
  jaminanBreakdown: Array<{ label: string; count: number }>;
  caraDaftarBreakdown: Array<{ label: string; count: number }>;
  genderBreakdown: Array<{ label: string; count: number }>;
  usiaBreakdown: Array<{ label: string; count: number }>;
  disposisiBreakdown: Array<{ label: string; count: number }>;
  ikpBreakdown: Array<{ label: string; count: number }>;
  penyebabLamaBreakdown: Array<{ label: string; count: number }>;
  identifikasiByUnit: Array<{ kodePoli: string; namaPoli: string; patuh: number; total: number; percent: number }>;
  identifikasiByProfesi: Array<{ profesi: string; patuh: number; total: number; percent: number }>;
  identifikasiByMomen: Array<{ momen: string; patuh: number; total: number; percent: number }>;
  identifikasiKomponenGagal: {
    tanyaNama: number;
    tanyaTglLahir: number;
    verbal: number;
    visual: number;
    totalTidakPatuh: number;
  };
  dailyCompliance: RajalDailyComplianceRow[];
  skpSummary: Array<{ subKategori: string; label: string; percent: number | null; count: number }>;
  ikmAvg: number | null;
}

export interface RajalReportSignatories {
  jabatanPembuat: string;
  namaPembuat: string;
  nipPembuat: string;
  jabatanMengetahui: string;
  namaMengetahui: string;
  nipMengetahui: string;
  rtlPdsa: string;
}

export interface RajalPmkpSyncMetrics {
  year: number;
  month: number;
  wtrj: { numerator: number; denominator: number; hasData: boolean };
  jamBuka: { numerator: number; denominator: number; hasData: boolean };
  identifikasi: { numerator: number; denominator: number; hasData: boolean };
}


