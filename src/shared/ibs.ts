import type { UserProfile } from './types';

export type IbsShift = 'Pagi (07:45-15:45)' | 'Sore On-Call' | 'Malam On-Call';
export type IbsRoomStatus = 'READY' | 'SEDANG_OPERASI' | 'STERILISASI' | 'MAINTENANCE';
export type IbsOpStatus =
  | 'Terjadwal'
  | 'Holding'
  | 'Berlangsung'
  | 'PACU'
  | 'Selesai'
  | 'Ditunda'
  | 'Dibatalkan';
export type IbsPeriodMode = 'BULANAN' | 'TRIWULAN' | 'TAHUNAN';
export type IbsYesNo = 'Ya' | 'Tidak';

export interface IbsKamarOk {
  kodeOk: string;
  namaOk: string;
  tipeLayanan: string;
  aktif: boolean;
  statusSaatIni: IbsRoomStatus;
  idOperasiAktif: string;
  catatan: string;
}

export interface IbsTindakanMaster {
  kodeTindakan: string;
  namaTindakan: string;
  ksmSmf: string;
  defaultGolongan: string;
  defaultLuka: string;
  defaultIcd10: string;
  defaultDiagnosis: string;
}

export type IbsRefCategory =
  | 'KSM'
  | 'DOKTER_OPERATOR'
  | 'DOKTER_ANESTESI'
  | 'DOKTER_ANAK'
  | 'SDM_IBS'
  | 'SIFAT_OPERASI'
  | 'STATUS_INFEKSI'
  | 'KLASIFIKASI_LUKA'
  | 'GOLONGAN_OPERASI'
  | 'JENIS_ANESTESI'
  | 'CARA_BAYAR'
  | 'RUANGAN_ASAL'
  | 'TUJUAN_PASCA_OP'
  | 'ALASAN_TUNDA_BATAL'
  | 'TARGET_MUTU';

export interface IbsRefItem {
  id: string;
  kategori: IbsRefCategory;
  kode: string;
  nilai: string;
  subInfo: string;
}

export interface IbsOperation {
  idOperasi: string;
  timestampInput: string;
  tglDaftarRencana: string; // YYYY-MM-DD
  tglOperasi: string; // YYYY-MM-DD
  periodeBulan: number; // 1-12
  periodeTriwulan: number; // 1-4
  tahun: number;
  shiftPelaksanaan: IbsShift;
  petugasInput: string;

  // Section 1: Identitas & Asal
  noRm: string;
  namaPasien: string;
  nik: string;
  jenisKelamin: 'L' | 'P';
  tanggalLahir: string; // YYYY-MM-DD
  usiaThn: number;
  kategoriUsia: string;
  ruanganAsal: string;
  caraBayar: string;

  // Section 2: Rencana, Kategori & Tim Bedah
  kamarOk: string;
  ksmSmf: string;
  sifatOperasi: string; // Elektif | Cito (Dalam Jam Kerja) | Cito (Di Luar Jam Kerja / On-Call) | ODCS
  isScEmergensiKat1: boolean;
  statusInfeksi: 'Non-Infeksius' | 'Infeksius';
  klasifikasiLuka: string;
  golonganOperasi: string;
  jenisAnestesi: string;
  dokterOperator: string;
  dokterAnestesi: string;
  dokterAnakStandby: string;
  perawatInstrumen: string;
  perawatSirkuler: string;
  penataAnestesi: string;
  kodeIcd10: string;
  diagnosisPreOp: string;
  diagnosisPostOp: string;
  kesesuaianDiagPrePost: 'Sesuai' | 'Tidak Sesuai' | 'Belum Diisi';
  namaTindakanOperasi: string;
  pemeriksaanPa: boolean;

  // Section 3: 8 Cap Waktu & Auto-Metrics
  jamJadwalRencana: string; // HH:mm
  jamKeputusanCitoT1: string;
  jamMasukHolding: string;
  jamMasukOk: string;
  jamMulaiAnestesi: string;
  jamInsisiMulaiT2: string;
  jamSelesaiOp: string;
  jamKeluarPacu: string;

  waktuTungguElektifHari: number | null;
  durasiTanggapScCitoMenit: number | null;
  keterlambatanMulaiMenit: number | null;
  durasiOperasiMenit: number | null;
  durasiPacuMenit: number | null;

  statusPelaksanaan: IbsOpStatus;
  isDitundaLebih1Jam: boolean;
  kategoriAlasanTundaBatal: string;
  alasanDetailTundaBatal: string;

  // Section 4: Keselamatan Bedah WHO SSC, Skor Pemulihan & Insiden
  betulPasienIdentitas: boolean;
  siteMarkingBetulSayatan: boolean;
  checklistSignIn: boolean;
  checklistTimeOut: boolean;
  checklistSignOut: boolean;
  statusSscLengkap: boolean;
  jenisSkorPacu: 'Aldrette' | 'Bromage' | 'Steward' | 'Tidak Berlaku';
  nilaiSkorPacu: string;
  ketepatanPenilaianAldrette: boolean;
  insidenSalahSisi: boolean;
  insidenSalahTindakan: boolean;
  insidenTertinggalInstrumen: boolean;
  insidenTertinggalKassaBendaAsing: boolean;
  komplikasiAnestesi: string;
  tujuanPascaOp: string;
  meninggalMejaOp: boolean;
  catatanKlinis: string;
}

export interface IbsShiftSensus {
  idSensus: string;
  tanggal: string; // YYYY-MM-DD
  periodeBulan: number;
  periodeTriwulan: number;
  tahun: number;
  shift: IbsShift;
  petugasPj: string;
  totalOpTerlaksana: number;
  opElektif: number;
  opCitoJamKerja: number;
  opCitoLuarJam: number;
  opDitunda: number;
  opDibatalkan: number;
  statusKonfirmasi: 'Terverifikasi' | 'Valid Nihil' | 'Menunggu';
  catatanOperan: string;
  timestampKonfirmasi: string;
}

export interface IbsLingkunganSkpLog {
  idLog: string;
  tanggal: string; // YYYY-MM-DD
  periodeBulan: number;
  periodeTriwulan: number;
  tahun: number;
  shift: IbsShift;
  kamarOk: string;
  suhuOkC: number;
  kelembapanPersen: number;
  statusSuhuKelembapan: 'Sesuai Standar' | 'Di Luar Standar';
  cekHepaTekanan: boolean;
  cekMesinAnestesi: boolean;
  cekCrashCart: boolean;
  statusDekontaminasiKultur: 'Sesuai' | 'Perlu Tindak Lanjut';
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

export interface IbsSdmRecord {
  id: string;
  periodeBulan: number;
  tahun: number;
  nama: string;
  jabatan: string;
  hariKerja: number;
  sakit: number;
  izin: number;
  alpa: number;
  cuti: number;
  keterlambatan: number;
  jmlOperasi: number;
  dinasCitoLuarJam: number;
  jagaOnCall: number;
}

export interface IbsKendalaRtl {
  id: string;
  periodeBulan: number;
  tahun: number;
  pembuat: string;
  masalah: string;
  kategori: string;
  upayaRtl: string;
  targetWaktu: string;
  statusRtl: 'Open' | 'Proses' | 'Selesai';
  timestamp: string;
}

export interface IbsReportLog {
  id: string;
  timestamp: string;
  jenis: 'PDF_A4' | 'PPTX_12' | 'PDF_INM' | 'CSV';
  periodeLabel: string;
  pembuat: string;
  catatan: string;
}

export interface IbsSignatories {
  kaInstalasiNama: string;
  kaInstalasiNip: string;
  kaInstalasiJabatan: string;
  mengetahuiNama: string;
  mengetahuiNip: string;
  mengetahuiJabatan: string;
  koordinatorNama: string;
  koordinatorNip: string;
  koordinatorJabatan: string;
  narasiPdsa: string;
  rekomendasiEksekutif: string;
}

export interface IbsTargets {
  scCitoMenit: number;
  scCitoPersen: number;
  penundaanMaxPersen: number;
  tungguElektifHari: number;
  tungguElektifPersen: number;
  sscPersen: number;
  aldrettePersen: number;
  bebasBendaAsingPersen: number;
  kematianMejaOpMax: number;
  tidakSalahSisiPersen: number;
  tidakSalahTindakanPersen: number;
  siteMarkingPersen: number;
  suhuMin: number;
  suhuMax: number;
  lembapMin: number;
  lembapMax: number;
}

export interface IbsStateBundle {
  operations: IbsOperation[];
  shiftSensus: IbsShiftSensus[];
  lingkunganLogs: IbsLingkunganSkpLog[];
  sdmRecords: IbsSdmRecord[];
  kendalaRtl: IbsKendalaRtl[];
  reportLogs: IbsReportLog[];
  kamarOk: IbsKamarOk[];
  tindakan: IbsTindakanMaster[];
  referensi: IbsRefItem[];
  signatories: IbsSignatories;
  updatedAt: string;
}

export interface IbsQualityMonthCell {
  month: number;
  num: number;
  den: number;
  pct: number | null; // null => TDD
  achieved: boolean | null;
}

export interface IbsQualityIndicatorSummary {
  id: string;
  code: string;
  shortTitle: string;
  title: string;
  category: 'INM' | 'IMPRS' | 'IMU' | 'KP';
  unit: '%';
  operator: '>=' | '<=';
  target: number;
  targetLabel: string;
  num: number;
  den: number;
  pct: number | null; // null => TDD
  achieved: boolean | null;
  monthly: IbsQualityMonthCell[];
  formulaNote: string;
}

export interface IbsPublicTvRoom {
  kodeOk: string;
  namaOk: string;
  tipeLayanan: string;
  statusSaatIni: IbsRoomStatus;
  activeLabel: string; // Anonymized e.g. "Bedah Kebidanan · Berlangsung"
  activeStart: string;
  activeSifat: string;
}

export interface IbsPublicTvQueueItem {
  queueCode: string; // Zero-PII anonymized code e.g. "OK-1 · #01"
  kamarOk: string;
  ksmSmf: string;
  sifatLabel: string;
  jamJadwal: string;
  status: IbsOpStatus;
}

export interface IbsPublicTvPayload {
  date: string;
  updatedAt: string;
  rooms: IbsPublicTvRoom[];
  counters: {
    totalHariIni: number;
    berlangsung: number;
    holding: number;
    pacu: number;
    selesai: number;
    terjadwal: number;
    ditundaBatal: number;
  };
  queue: IbsPublicTvQueueItem[];
}

export const IBS_SHIFTS: IbsShift[] = [
  'Pagi (07:45-15:45)',
  'Sore On-Call',
  'Malam On-Call',
];

export const IBS_OP_STATUSES: IbsOpStatus[] = [
  'Terjadwal',
  'Holding',
  'Berlangsung',
  'PACU',
  'Selesai',
  'Ditunda',
  'Dibatalkan',
];

export const IBS_ROOM_STATUSES: IbsRoomStatus[] = [
  'READY',
  'SEDANG_OPERASI',
  'STERILISASI',
  'MAINTENANCE',
];

export const MONTH_SHORT_ID = [
  'Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun',
  'Jul', 'Ags', 'Sep', 'Okt', 'Nov', 'Des',
];

export const MONTH_FULL_ID = [
  'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
  'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember',
];

// ============================================================================
// ACCESS CONTROL (MOD EXPLICITLY EXCLUDED!)
// ============================================================================

export function canAccessIbsModule(user: UserProfile | null | undefined): boolean {
  if (!user) return false;
  if (user.role === 'MOD') return false;
  if (
    user.role === 'SUPER_ADMIN' ||
    user.role === 'MANAJEMEN' ||
    user.role === 'KA_INSTALASI'
  ) {
    return true;
  }
  return user.unitCode === 'IBS';
}

export function canManageIbsMaster(user: UserProfile | null | undefined): boolean {
  if (!user || user.role === 'MOD') return false;
  return (
    user.role === 'SUPER_ADMIN' ||
    user.role === 'KA_INSTALASI' ||
    (user.unitCode === 'IBS' && user.role === 'KEPALA_UNIT')
  );
}

export function canWriteIbsOperations(user: UserProfile | null | undefined): boolean {
  if (!user || user.role === 'MOD') return false;
  if (user.role === 'MANAJEMEN') return false;
  return (
    user.role === 'SUPER_ADMIN' ||
    user.role === 'KA_INSTALASI' ||
    user.unitCode === 'IBS'
  );
}

export function canDeleteIbsOperation(user: UserProfile | null | undefined): boolean {
  if (!user || user.role === 'MOD') return false;
  return (
    user.role === 'SUPER_ADMIN' ||
    user.role === 'KA_INSTALASI' ||
    (user.unitCode === 'IBS' && user.role === 'KEPALA_UNIT')
  );
}

// ============================================================================
// DATE, TIME & AUTO-CALCULATION HELPERS
// ============================================================================

export function getIbsWibToday(): string {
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

export function parseHhmmToMinutes(hhmm: string): number | null {
  if (!hhmm || !/^\d{1,2}:\d{2}/.test(hhmm.trim())) return null;
  const [hStr, mStr] = hhmm.trim().split(':');
  const h = Number(hStr);
  const m = Number(mStr);
  if (!Number.isFinite(h) || !Number.isFinite(m) || h < 0 || h > 23 || m < 0 || m > 59) return null;
  return h * 60 + m;
}

export function diffMinutesCrossMidnight(startHhmm: string, endHhmm: string): number | null {
  const s = parseHhmmToMinutes(startHhmm);
  const e = parseHhmmToMinutes(endHhmm);
  if (s === null || e === null) return null;
  let d = e - s;
  if (d < -720) d += 1440; // crossed midnight
  return d >= 0 ? d : null;
}

export function diffDaysYmd(startYmd: string, endYmd: string): number | null {
  if (!startYmd || !endYmd) return null;
  const s = Date.parse(`${startYmd}T00:00:00Z`);
  const e = Date.parse(`${endYmd}T00:00:00Z`);
  if (!Number.isFinite(s) || !Number.isFinite(e)) return null;
  return Math.max(0, Math.round((e - s) / 86400000));
}

export function calcAgeFromBirth(birthYmd: string, refYmd: string): { usia: number; kategori: string } {
  if (!birthYmd) return { usia: 0, kategori: 'Dewasa (18-59 thn)' };
  const b = new Date(`${birthYmd}T00:00:00Z`);
  const r = refYmd ? new Date(`${refYmd}T00:00:00Z`) : new Date();
  if (Number.isNaN(b.getTime()) || Number.isNaN(r.getTime())) {
    return { usia: 0, kategori: 'Dewasa (18-59 thn)' };
  }
  let age = r.getUTCFullYear() - b.getUTCFullYear();
  const m = r.getUTCMonth() - b.getUTCMonth();
  if (m < 0 || (m === 0 && r.getUTCDate() < b.getUTCDate())) age -= 1;
  age = Math.max(0, age);
  let kategori = 'Dewasa (18-59 thn)';
  if (age < 1) kategori = 'Bayi (<1 thn)';
  else if (age <= 17) kategori = 'Anak (1-17 thn)';
  else if (age >= 60) kategori = 'Lansia (>=60 thn)';
  return { usia: age, kategori };
}

export function enrichIbsOperation(op: IbsOperation, targets?: IbsTargets): IbsOperation {
  const [yStr, mStr] = (op.tglOperasi || getIbsWibToday()).split('-');
  const tahun = Number(yStr) || new Date().getFullYear();
  const periodeBulan = Math.min(12, Math.max(1, Number(mStr) || 1));
  const periodeTriwulan = Math.ceil(periodeBulan / 3);

  const age = op.tanggalLahir
    ? calcAgeFromBirth(op.tanggalLahir, op.tglOperasi)
    : { usia: op.usiaThn || 0, kategori: op.kategoriUsia || 'Dewasa (18-59 thn)' };

  const isElektif = op.sifatOperasi.toLowerCase().includes('elektif');
  const waktuTungguElektifHari = isElektif
    ? diffDaysYmd(op.tglDaftarRencana, op.tglOperasi)
    : null;

  const durasiTanggapScCitoMenit =
    op.isScEmergensiKat1 && op.jamKeputusanCitoT1 && op.jamInsisiMulaiT2
      ? diffMinutesCrossMidnight(op.jamKeputusanCitoT1, op.jamInsisiMulaiT2)
      : null;

  let keterlambatanMulaiMenit: number | null = null;
  if (isElektif && op.jamJadwalRencana && op.jamInsisiMulaiT2) {
    const j = parseHhmmToMinutes(op.jamJadwalRencana);
    const t2 = parseHhmmToMinutes(op.jamInsisiMulaiT2);
    if (j !== null && t2 !== null) {
      const diff = t2 - j;
      keterlambatanMulaiMenit = diff > 0 ? diff : 0;
    }
  }

  const durasiOperasiMenit =
    op.jamInsisiMulaiT2 && op.jamSelesaiOp
      ? diffMinutesCrossMidnight(op.jamInsisiMulaiT2, op.jamSelesaiOp)
      : null;

  const durasiPacuMenit =
    op.jamSelesaiOp && op.jamKeluarPacu
      ? diffMinutesCrossMidnight(op.jamSelesaiOp, op.jamKeluarPacu)
      : null;

  const isDitundaLebih1Jam =
    op.isDitundaLebih1Jam ||
    (isElektif && keterlambatanMulaiMenit !== null && keterlambatanMulaiMenit > 60) ||
    (isElektif && op.statusPelaksanaan === 'Ditunda');

  const statusSscLengkap = Boolean(op.checklistSignIn && op.checklistTimeOut && op.checklistSignOut);

  let kesesuaianDiagPrePost: IbsOperation['kesesuaianDiagPrePost'] = 'Belum Diisi';
  if (op.diagnosisPreOp.trim() && op.diagnosisPostOp.trim()) {
    kesesuaianDiagPrePost =
      op.diagnosisPreOp.trim().toLowerCase() === op.diagnosisPostOp.trim().toLowerCase()
        ? 'Sesuai'
        : 'Tidak Sesuai';
  }

  // keep target parameter referenced safely for callers wanting threshold checks
  void targets;

  return {
    ...op,
    tahun,
    periodeBulan,
    periodeTriwulan,
    usiaThn: age.usia,
    kategoriUsia: age.kategori,
    waktuTungguElektifHari,
    durasiTanggapScCitoMenit,
    keterlambatanMulaiMenit,
    durasiOperasiMenit,
    durasiPacuMenit,
    isDitundaLebih1Jam,
    statusSscLengkap,
    kesesuaianDiagPrePost,
  };
}

export function extractIbsTargets(referensi: IbsRefItem[]): IbsTargets {
  const num = (kode: string, fallback: number) => {
    const found = referensi.find((r) => r.kategori === 'TARGET_MUTU' && r.kode === kode);
    const parsed = found ? Number(found.nilai) : NaN;
    return Number.isFinite(parsed) ? parsed : fallback;
  };
  return {
    scCitoMenit: num('Target_SC_Cito_Menit', 30),
    scCitoPersen: num('Target_SC_Cito_Persen', 80),
    penundaanMaxPersen: num('Target_Penundaan_Max_Persen', 5),
    tungguElektifHari: num('Target_Tunggu_Elektif_Hari', 2),
    tungguElektifPersen: num('Target_Tunggu_Elektif_Persen', 100),
    sscPersen: num('Target_SSC_Persen', 100),
    aldrettePersen: num('Target_Aldrette_Persen', 100),
    bebasBendaAsingPersen: num('Target_BebasBendaAsing_Persen', 100),
    kematianMejaOpMax: num('Target_KematianMejaOp_Max', 0),
    tidakSalahSisiPersen: num('Target_TidakSalahSisi_Persen', 100),
    tidakSalahTindakanPersen: num('Target_TidakSalahTindakan_Persen', 100),
    siteMarkingPersen: num('Target_SiteMarking_Persen', 100),
    suhuMin: num('Suhu_OK_Min', 19),
    suhuMax: num('Suhu_OK_Max', 24),
    lembapMin: num('Lembap_OK_Min', 40),
    lembapMax: num('Lembap_OK_Max', 60),
  };
}

export function filterIbsByPeriod<T extends { tahun: number; periodeBulan: number; periodeTriwulan: number }>(
  items: T[],
  mode: IbsPeriodMode,
  tahun: number,
  bulan: number,
  triwulan: number
): T[] {
  return items.filter((it) => {
    if (it.tahun !== tahun) return false;
    if (mode === 'BULANAN') return it.periodeBulan === bulan;
    if (mode === 'TRIWULAN') return it.periodeTriwulan === triwulan;
    return true;
  });
}

export function formatPctOrTdd(pct: number | null, digits = 2): string {
  if (pct === null || !Number.isFinite(pct)) return 'TDD';
  return `${pct.toFixed(digits).replace('.', ',')}%`;
}

export function getPeriodLabelId(mode: IbsPeriodMode, tahun: number, bulan: number, triwulan: number): string {
  if (mode === 'BULANAN') return `${MONTH_FULL_ID[bulan - 1] || 'Januari'} ${tahun}`;
  if (mode === 'TRIWULAN') return `Triwulan ${triwulan} ${tahun}`;
  return `Tahun ${tahun}`;
}

// ============================================================================
// ANTI-BUG TDD: 10 OFFICIAL QUALITY INDICATORS ENGINE
// ============================================================================

function evalTarget(pct: number | null, operator: '>=' | '<=', target: number): boolean | null {
  if (pct === null) return null;
  return operator === '>=' ? pct >= target : pct <= target;
}

export function computeIbs10QualityIndicators(
  allOperations: IbsOperation[],
  targets: IbsTargets,
  mode: IbsPeriodMode,
  tahun: number,
  bulan: number,
  triwulan: number,
  ksmFilter: string
): IbsQualityIndicatorSummary[] {
  const yearOps = allOperations.filter(
    (op) => op.tahun === tahun && (!ksmFilter || ksmFilter === 'ALL' || op.ksmSmf === ksmFilter)
  );
  const periodMonths =
    mode === 'BULANAN'
      ? [bulan]
      : mode === 'TRIWULAN'
      ? [(triwulan - 1) * 3 + 1, (triwulan - 1) * 3 + 2, (triwulan - 1) * 3 + 3]
      : [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];

  const defs: Array<{
    id: string;
    code: string;
    shortTitle: string;
    title: string;
    category: IbsQualityIndicatorSummary['category'];
    operator: '>=' | '<=';
    target: number;
    targetLabel: string;
    formulaNote: string;
    countFn: (ops: IbsOperation[]) => { num: number; den: number };
  }> = [
    {
      id: 'sc_cito',
      code: 'IM-01',
      shortTitle: 'Tanggap SC Kat 1',
      title: `Waktu Tanggap Operasi SC Emergensi Kategori 1 (<= ${targets.scCitoMenit} menit)`,
      category: 'INM',
      operator: '>=',
      target: targets.scCitoPersen,
      targetLabel: `>= ${targets.scCitoPersen}%`,
      formulaNote: 'Kasus SC Kat 1 dengan (T2 - T1) <= 30 menit / Total SC Kat 1 terlaksana',
      countFn: (ops) => {
        const sc = ops.filter(
          (o) => o.isScEmergensiKat1 && o.statusPelaksanaan !== 'Dibatalkan'
        );
        const ok = sc.filter(
          (o) => o.durasiTanggapScCitoMenit !== null && o.durasiTanggapScCitoMenit <= targets.scCitoMenit
        );
        return { num: ok.length, den: sc.length };
      },
    },
    {
      id: 'penundaan',
      code: 'INM-06',
      shortTitle: 'Penundaan > 1 Jam',
      title: 'Penundaan Operasi Elektif > 1 Jam (Non-Medis)',
      category: 'INM',
      operator: '<=',
      target: targets.penundaanMaxPersen,
      targetLabel: `<= ${targets.penundaanMaxPersen}%`,
      formulaNote: 'Operasi elektif tertunda > 60 menit / Total jadwal operasi elektif',
      countFn: (ops) => {
        const el = ops.filter((o) => o.sifatOperasi.toLowerCase().includes('elektif'));
        const tunda = el.filter((o) => o.isDitundaLebih1Jam);
        return { num: tunda.length, den: el.length };
      },
    },
    {
      id: 'tunggu_elektif',
      code: 'IM-03',
      shortTitle: 'Tunggu Elektif',
      title: `Waktu Tunggu Operasi Elektif (<= ${targets.tungguElektifHari} hari)`,
      category: 'IMU',
      operator: '>=',
      target: targets.tungguElektifPersen,
      targetLabel: `${targets.tungguElektifPersen}%`,
      formulaNote: 'Elektif terlaksana <= 2 hari sejak daftar / Total elektif terlaksana',
      countFn: (ops) => {
        const el = ops.filter(
          (o) =>
            o.sifatOperasi.toLowerCase().includes('elektif') &&
            o.statusPelaksanaan !== 'Dibatalkan' &&
            o.statusPelaksanaan !== 'Ditunda'
        );
        const ok = el.filter(
          (o) =>
            o.waktuTungguElektifHari !== null &&
            o.waktuTungguElektifHari <= targets.tungguElektifHari
        );
        return { num: ok.length, den: el.length };
      },
    },
    {
      id: 'ssc',
      code: 'IMPRS-04',
      shortTitle: 'WHO SSC Lengkap',
      title: 'Kelengkapan Surgical Safety Checklist (Sign In - Time Out - Sign Out)',
      category: 'IMPRS',
      operator: '>=',
      target: targets.sscPersen,
      targetLabel: `${targets.sscPersen}%`,
      formulaNote: 'Operasi dengan Sign In, Time Out & Sign Out lengkap / Total operasi terlaksana',
      countFn: (ops) => {
        const done = ops.filter((o) => o.statusPelaksanaan === 'Selesai' || o.statusPelaksanaan === 'PACU');
        return { num: done.filter((o) => o.statusSscLengkap).length, den: done.length };
      },
    },
    {
      id: 'aldrette',
      code: 'IM-05',
      shortTitle: 'Ketepatan Aldrette',
      title: 'Ketepatan Penilaian Skor Pemulihan (Aldrette / Bromage / Steward)',
      category: 'IMU',
      operator: '>=',
      target: targets.aldrettePersen,
      targetLabel: `${targets.aldrettePersen}%`,
      formulaNote: 'Pasien pasca-op dengan penilaian skor pemulihan tepat / Total operasi selesai',
      countFn: (ops) => {
        const done = ops.filter((o) => o.statusPelaksanaan === 'Selesai' || o.statusPelaksanaan === 'PACU');
        return { num: done.filter((o) => o.ketepatanPenilaianAldrette).length, den: done.length };
      },
    },
    {
      id: 'benda_asing',
      code: 'IMU-IBS-02',
      shortTitle: 'Bebas Benda Asing',
      title: 'Tidak Tertinggalnya Benda Asing, Kassa & Instrumen',
      category: 'IMU',
      operator: '>=',
      target: targets.bebasBendaAsingPersen,
      targetLabel: `${targets.bebasBendaAsingPersen}%`,
      formulaNote: 'Operasi bebas insiden benda asing & instrumen / Total operasi selesai',
      countFn: (ops) => {
        const done = ops.filter((o) => o.statusPelaksanaan === 'Selesai' || o.statusPelaksanaan === 'PACU');
        const clean = done.filter(
          (o) => !o.insidenTertinggalInstrumen && !o.insidenTertinggalKassaBendaAsing
        );
        return { num: clean.length, den: done.length };
      },
    },
    {
      id: 'kematian_meja_op',
      code: 'IM-07',
      shortTitle: 'Kematian Meja Op',
      title: 'Angka Kematian di Meja Operasi',
      category: 'KP',
      operator: '<=',
      target: targets.kematianMejaOpMax,
      targetLabel: `${targets.kematianMejaOpMax}%`,
      formulaNote: 'Pasien meninggal di meja operasi / Total operasi terlaksana',
      countFn: (ops) => {
        const done = ops.filter((o) => o.statusPelaksanaan === 'Selesai' || o.statusPelaksanaan === 'PACU');
        return { num: done.filter((o) => o.meninggalMejaOp).length, den: done.length };
      },
    },
    {
      id: 'tidak_salah_sisi',
      code: 'IM-08',
      shortTitle: 'Tepat Sisi Operasi',
      title: 'Kejadian Tidak Terjadinya Salah Sisi Operasi',
      category: 'KP',
      operator: '>=',
      target: targets.tidakSalahSisiPersen,
      targetLabel: `${targets.tidakSalahSisiPersen}%`,
      formulaNote: 'Operasi tanpa insiden salah sisi / Total operasi terlaksana',
      countFn: (ops) => {
        const done = ops.filter((o) => o.statusPelaksanaan === 'Selesai' || o.statusPelaksanaan === 'PACU');
        return { num: done.filter((o) => !o.insidenSalahSisi).length, den: done.length };
      },
    },
    {
      id: 'tidak_salah_tindakan',
      code: 'IM-09',
      shortTitle: 'Tepat Tindakan',
      title: 'Kejadian Tidak Terjadinya Salah Tindakan Operasi',
      category: 'KP',
      operator: '>=',
      target: targets.tidakSalahTindakanPersen,
      targetLabel: `${targets.tidakSalahTindakanPersen}%`,
      formulaNote: 'Operasi tanpa insiden salah tindakan / Total operasi terlaksana',
      countFn: (ops) => {
        const done = ops.filter((o) => o.statusPelaksanaan === 'Selesai' || o.statusPelaksanaan === 'PACU');
        return { num: done.filter((o) => !o.insidenSalahTindakan).length, den: done.length };
      },
    },
    {
      id: 'site_marking',
      code: 'IM-10',
      shortTitle: 'Site Marking',
      title: 'Kepatuhan Penandaan Lokasi Operasi (Site Marking)',
      category: 'KP',
      operator: '>=',
      target: targets.siteMarkingPersen,
      targetLabel: `${targets.siteMarkingPersen}%`,
      formulaNote: 'Operasi dengan site marking tepat sebelum insisi / Total operasi terlaksana',
      countFn: (ops) => {
        const done = ops.filter((o) => o.statusPelaksanaan === 'Selesai' || o.statusPelaksanaan === 'PACU');
        return { num: done.filter((o) => o.siteMarkingBetulSayatan).length, den: done.length };
      },
    },
  ];

  return defs.map((def) => {
    const monthly: IbsQualityMonthCell[] = [];
    for (let m = 1; m <= 12; m += 1) {
      const mOps = yearOps.filter((o) => o.periodeBulan === m);
      const { num, den } = def.countFn(mOps);
      const pct = den > 0 ? Number(((num / den) * 100).toFixed(2)) : null;
      monthly.push({ month: m, num, den, pct, achieved: evalTarget(pct, def.operator, def.target) });
    }

    // Anti-Bug TDD: aggregate raw numerator / raw denominator across selected months (NEVER avg of monthly %)
    const aggNum = monthly
      .filter((c) => periodMonths.includes(c.month))
      .reduce((acc, c) => acc + c.num, 0);
    const aggDen = monthly
      .filter((c) => periodMonths.includes(c.month))
      .reduce((acc, c) => acc + c.den, 0);
    const aggPct = aggDen > 0 ? Number(((aggNum / aggDen) * 100).toFixed(2)) : null;

    return {
      id: def.id,
      code: def.code,
      shortTitle: def.shortTitle,
      title: def.title,
      category: def.category,
      unit: '%',
      operator: def.operator,
      target: def.target,
      targetLabel: def.targetLabel,
      num: aggNum,
      den: aggDen,
      pct: aggPct,
      achieved: evalTarget(aggPct, def.operator, def.target),
      monthly,
      formulaNote: def.formulaNote,
    };
  });
}

// ============================================================================
// RECAP & ANALYTICS HELPERS (11 CATEGORIES, 5 ROLES, PMKP SYNC, PUBLIC TV)
// ============================================================================

export type IbsRecapCategoryKey =
  | 'sifat'
  | 'shift'
  | 'kamarOk'
  | 'ksm'
  | 'luka'
  | 'golongan'
  | 'anestesi'
  | 'caraBayar'
  | 'asal'
  | 'keluar'
  | 'gender';

export function buildIbs12MonthMatrix(
  yearOps: IbsOperation[],
  extractor: (op: IbsOperation) => string
): Array<{ label: string; months: number[]; total: number }> {
  const map = new Map<string, number[]>();
  for (const op of yearOps) {
    if (op.statusPelaksanaan === 'Dibatalkan') continue;
    const key = (extractor(op) || 'Lainnya').trim();
    if (!map.has(key)) map.set(key, Array(12).fill(0));
    const arr = map.get(key)!;
    arr[op.periodeBulan - 1] += 1;
  }
  return Array.from(map.entries())
    .map(([label, months]) => ({ label, months, total: months.reduce((a, b) => a + b, 0) }))
    .sort((a, b) => b.total - a.total);
}

export function getRecapExtractor(cat: IbsRecapCategoryKey): (op: IbsOperation) => string {
  switch (cat) {
    case 'sifat': return (o) => o.sifatOperasi || 'Elektif';
    case 'shift': return (o) => o.shiftPelaksanaan;
    case 'kamarOk': return (o) => o.kamarOk || 'OK-1';
    case 'ksm': return (o) => o.ksmSmf || 'Lainnya';
    case 'luka': return (o) => o.klasifikasiLuka || 'Operasi Bersih';
    case 'golongan': return (o) => o.golonganOperasi || 'Operasi Sedang';
    case 'anestesi': return (o) => o.jenisAnestesi || 'Anestesi Regional';
    case 'caraBayar': return (o) => o.caraBayar || 'BPJS Kesehatan';
    case 'asal': return (o) => o.ruanganAsal || 'Ranap';
    case 'keluar': return (o) => o.tujuanPascaOp || 'Ranap';
    case 'gender': return (o) => (o.jenisKelamin === 'P' ? 'Perempuan' : 'Laki-laki');
  }
}

export function computeIbsTeamStats(
  ops: IbsOperation[],
  roleKey: 'dokterOperator' | 'dokterAnestesi' | 'dokterAnakStandby' | 'perawatInstrumen' | 'penataAnestesi'
): Array<{ nama: string; total: number; elektif: number; cito: number }> {
  const map = new Map<string, { total: number; elektif: number; cito: number }>();
  for (const op of ops) {
    if (op.statusPelaksanaan === 'Dibatalkan') continue;
    const raw = (op[roleKey] || '').trim();
    if (!raw || raw === '-' || raw === 'Tidak Ada') continue;
    if (!map.has(raw)) map.set(raw, { total: 0, elektif: 0, cito: 0 });
    const entry = map.get(raw)!;
    entry.total += 1;
    if (op.sifatOperasi.toLowerCase().includes('cito')) entry.cito += 1;
    else entry.elektif += 1;
  }
  return Array.from(map.entries())
    .map(([nama, v]) => ({ nama, ...v }))
    .sort((a, b) => b.total - a.total);
}

export function computeIbsPmkpSyncMetrics(
  state: IbsStateBundle,
  tahun: number,
  bulan: number
): {
  inm06Num: number;
  inm06Den: number;
  sscNum: number;
  sscDen: number;
  zeroForeignNum: number;
  zeroForeignDen: number;
} {
  const ops = state.operations.filter((o) => o.tahun === tahun && o.periodeBulan === bulan);
  const elektif = ops.filter((o) => o.sifatOperasi.toLowerCase().includes('elektif'));
  const done = ops.filter((o) => o.statusPelaksanaan === 'Selesai' || o.statusPelaksanaan === 'PACU');
  return {
    inm06Num: elektif.filter((o) => o.isDitundaLebih1Jam).length,
    inm06Den: elektif.length,
    sscNum: done.filter((o) => o.statusSscLengkap).length,
    sscDen: done.length,
    zeroForeignNum: done.filter(
      (o) => !o.insidenTertinggalInstrumen && !o.insidenTertinggalKassaBendaAsing
    ).length,
    zeroForeignDen: done.length,
  };
}

export function computeIbsPublicTvPayload(
  state: IbsStateBundle,
  todayYmd: string
): IbsPublicTvPayload {
  const activeRooms = state.kamarOk.filter((r) => r.aktif);
  const todayOps = state.operations.filter((o) => o.tglOperasi === todayYmd);

  const rooms: IbsPublicTvRoom[] = activeRooms.map((room) => {
    const runningOp =
      todayOps.find((o) => o.kamarOk === room.kodeOk && o.statusPelaksanaan === 'Berlangsung') ||
      todayOps.find((o) => o.idOperasi === room.idOperasiAktif && o.statusPelaksanaan === 'Berlangsung');
    const statusSaatIni: IbsRoomStatus = runningOp ? 'SEDANG_OPERASI' : room.statusSaatIni;
    return {
      kodeOk: room.kodeOk,
      namaOk: room.namaOk,
      tipeLayanan: room.tipeLayanan,
      statusSaatIni,
      activeLabel: runningOp
        ? `${runningOp.ksmSmf} · Berlangsung`
        : statusSaatIni === 'STERILISASI'
        ? 'Proses Sterilisasi Ruang'
        : statusSaatIni === 'MAINTENANCE'
        ? 'Pemeliharaan Terjadwal'
        : 'Siap Layanan Operasi',
      activeStart: runningOp?.jamInsisiMulaiT2 || runningOp?.jamMasukOk || '',
      activeSifat: runningOp?.sifatOperasi?.toLowerCase().includes('cito') ? 'Cito' : runningOp ? 'Elektif' : '',
    };
  });

  const queue: IbsPublicTvQueueItem[] = todayOps
    .slice()
    .sort((a, b) => (a.jamJadwalRencana || '23:59').localeCompare(b.jamJadwalRencana || '23:59'))
    .map((op, idx) => ({
      queueCode: `${op.kamarOk} · #${String(idx + 1).padStart(2, '0')}`,
      kamarOk: op.kamarOk,
      ksmSmf: op.ksmSmf,
      sifatLabel: op.sifatOperasi.toLowerCase().includes('cito') ? 'Cito' : op.sifatOperasi.includes('ODCS') ? 'ODCS' : 'Elektif',
      jamJadwal: op.jamJadwalRencana || '-',
      status: op.statusPelaksanaan,
    }));

  return {
    date: todayYmd,
    updatedAt: new Date().toISOString(),
    rooms,
    counters: {
      totalHariIni: todayOps.length,
      berlangsung: todayOps.filter((o) => o.statusPelaksanaan === 'Berlangsung').length,
      holding: todayOps.filter((o) => o.statusPelaksanaan === 'Holding').length,
      pacu: todayOps.filter((o) => o.statusPelaksanaan === 'PACU').length,
      selesai: todayOps.filter((o) => o.statusPelaksanaan === 'Selesai').length,
      terjadwal: todayOps.filter((o) => o.statusPelaksanaan === 'Terjadwal').length,
      ditundaBatal: todayOps.filter(
        (o) => o.statusPelaksanaan === 'Ditunda' || o.statusPelaksanaan === 'Dibatalkan'
      ).length,
    },
    queue,
  };
}

export function exportIbsOperationsToCsv(ops: IbsOperation[]): string {
  const headers = [
    'ID_Operasi', 'Tgl_Daftar', 'Tgl_Operasi', 'Shift', 'Kamar_OK', 'No_RM', 'Nama_Pasien',
    'JK', 'Usia', 'Ruangan_Asal', 'Cara_Bayar', 'KSM_SMF', 'Sifat_Operasi', 'SC_Kat1',
    'Status_Infeksi', 'Klasifikasi_Luka', 'Golongan', 'Anestesi', 'Dokter_Operator',
    'Dokter_Anestesi', 'Dokter_Anak', 'Perawat_Instrumen', 'Perawat_Sirkuler', 'Penata_Anestesi',
    'ICD10', 'Diagnosis_Pre', 'Tindakan', 'Jam_Jadwal', 'T1_Cito', 'T2_Insisi', 'Jam_Selesai',
    'Tunggu_Hari', 'Tanggap_SC_Mnt', 'Tunda_Mnt', 'Durasi_Op_Mnt', 'Status', 'Tunda_Gt1J',
    'Alasan_Tunda_Batal', 'SSC_Lengkap', 'Site_Marking', 'Skor_PACU', 'Aldrette_Tepat',
    'Tujuan_Pasca_Op',
  ];
  const esc = (v: unknown) => {
    const s = String(v ?? '');
    return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const rows = ops.map((o) =>
    [
      o.idOperasi, o.tglDaftarRencana, o.tglOperasi, o.shiftPelaksanaan, o.kamarOk,
      o.noRm, o.namaPasien, o.jenisKelamin, o.usiaThn, o.ruanganAsal, o.caraBayar,
      o.ksmSmf, o.sifatOperasi, o.isScEmergensiKat1 ? 'Ya' : 'Tidak', o.statusInfeksi,
      o.klasifikasiLuka, o.golonganOperasi, o.jenisAnestesi, o.dokterOperator,
      o.dokterAnestesi, o.dokterAnakStandby, o.perawatInstrumen, o.perawatSirkuler,
      o.penataAnestesi, o.kodeIcd10, o.diagnosisPreOp, o.namaTindakanOperasi,
      o.jamJadwalRencana, o.jamKeputusanCitoT1, o.jamInsisiMulaiT2, o.jamSelesaiOp,
      o.waktuTungguElektifHari ?? '', o.durasiTanggapScCitoMenit ?? '',
      o.keterlambatanMulaiMenit ?? '', o.durasiOperasiMenit ?? '', o.statusPelaksanaan,
      o.isDitundaLebih1Jam ? 'Ya' : 'Tidak', o.kategoriAlasanTundaBatal,
      o.statusSscLengkap ? 'Ya' : 'Tidak', o.siteMarkingBetulSayatan ? 'Ya' : 'Tidak',
      o.nilaiSkorPacu, o.ketepatanPenilaianAldrette ? 'Ya' : 'Tidak', o.tujuanPascaOp,
    ]
      .map(esc)
      .join(',')
  );
  return [headers.join(','), ...rows].join('\n');
}
