import crypto from 'crypto';
import {
  AuditLogItem,
  BdrsBootstrapBundle,
  CrossUnitReferral,
  IgdBed,
  IgdPatient,
  IgdStaff,
  MasterDataBundle,
  NotificationItem,
  QualityTargets,
  RanapBayiRawatGabung,
  RanapBootstrapBundle,
  RanapEpisode,
  RanapQualityLog,
  RanapShiftCensus,
  ReportLogItem,
  RmClaimInap,
  RmClaimJalan,
  RmClaimPending,
  RmDataLock,
  RolePermissionsMap,
  ServiceRecord,
  ShiftCode,
  UnitCode,
  UserProfile,
} from '../src/shared/types.ts';
import {
  buildLockId,
  computeCodingAndCompleteness,
  markIgdToRanapDuplicates,
} from '../src/shared/rmCasemix.ts';
import {
  createDefaultIgdStaff,
  createInitialIgdPatients,
  DEFAULT_IGD_BEDS,
} from '../src/shared/igd.ts';
import {
  buildInitialRanapBeds,
  calculateLosDays,
  computeRanapAgeGroup,
  computeSuggestedShiftCensus,
  DEFAULT_RANAP_REFERENCES,
  DEFAULT_RANAP_SETTINGS,
  diffMinutesWrap,
  getQuarterFromIso,
  getTodayWibIso,
  isVisiteTimeCompliant,
  RANAP_ICD10_LIST,
  RANAP_ZONES,
} from '../src/shared/ranap.ts';
import {
  addDaysIso,
  DEFAULT_BDRS_COMPONENTS,
  DEFAULT_BDRS_SETTINGS,
  DEFAULT_BDRS_UTD_SOURCES,
  getTodayIsoLocal,
} from '../src/shared/bdrs.ts';
import {
  ALASAN_REJECT_DEFAULT,
  ASAL_PASIEN_DEFAULT,
  buildAllUnitExams,
  buildAllUnitStaff,
  buildDefaultTargets,
  DEFAULT_DOCTORS,
  DEFAULT_ROLE_PERMISSIONS,
  HOSPITAL_UNITS,
  JAMINAN_DEFAULT,
  UKURAN_FILM_DEFAULT,
} from '../src/shared/unitsData.ts';
import { buildInpatientModalities } from '../src/shared/inpatientRooms.ts';
import {
  calculateAge,
  calculateWaitDuration,
  evaluateWaitStatus,
  formatIndoDateTime,
  getQuarter,
} from '../src/shared/dateUtils.ts';
import { RADIOLOGY_146_EXAMS } from '../src/shared/radiologyCatalog.ts';

export interface StoredUser extends UserProfile {
  passwordHash: string;
  passwordSalt: string;
}

export interface IgdStateBundle {
  beds: IgdBed[];
  staff: IgdStaff[];
  patients: IgdPatient[];
}

export interface RmStateBundle {
  inap: RmClaimInap[];
  jalan: RmClaimJalan[];
  pending: RmClaimPending[];
  locks: RmDataLock[];
}

export interface PersistedState {
  users: StoredUser[];
  rolePermissions: RolePermissionsMap;
  master: MasterDataBundle;
  targets: QualityTargets;
  records: ServiceRecord[];
  referrals: CrossUnitReferral[];
  notifications: NotificationItem[];
  auditLogs: AuditLogItem[];
  reportLogs: ReportLogItem[];
  bdrs?: BdrsBootstrapBundle;
  ranap?: RanapBootstrapBundle;
  igd?: IgdStateBundle;
  rm?: RmStateBundle;
}

export function createInitialIgdSeed(): IgdStateBundle {
  return {
    beds: DEFAULT_IGD_BEDS.map((b) => ({ ...b })),
    staff: createDefaultIgdStaff(),
    patients: createInitialIgdPatients(),
  };
}

export function createInitialRmSeed(): RmStateBundle {
  const nowIso = new Date().toISOString();
  const today = getTodayWibIso();
  const ymNow = today.slice(0, 7);
  const shiftMonth = (baseYm: string, delta: number) => {
    const [y, m] = baseYm.split('-').map(Number);
    const dt = new Date(Date.UTC(y, m - 1 + delta, 1));
    return `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, '0')}`;
  };
  const ymPrev = shiftMonth(ymNow, -1);
  const ymLocked = shiftMonth(ymNow, -2);
  const mmYy = (ym: string) => `${ym.slice(5, 7)}${ym.slice(2, 4)}`;

  const makeInap = (raw: Omit<RmClaimInap, 'statusKoding' | 'statusAkhir' | 'isBayiSehat' | 'periodYm' | 'updatedAt' | 'updatedBy' | 'sourceImport'> & { sourceImport?: string }): RmClaimInap => {
    const ev = computeCodingAndCompleteness({
      jenisRawat: 'Rawat Inap',
      noSep: raw.noSep,
      namaPasien: raw.namaPasien,
      tanggalAcuanKlaim: raw.tanggalAcuanKlaim,
      icd10: raw.icd10,
      icd9: raw.icd9,
      tarifInacbg: raw.tarifInacbg,
      statusPending: raw.statusPending,
    });
    return {
      ...raw,
      periodYm: (raw.tanggalAcuanKlaim || raw.tanggalPulang || raw.tanggalRegistrasi || `${ymNow}-01`).slice(0, 7),
      statusKoding: ev.statusKoding,
      statusAkhir: ev.statusAkhir,
      isBayiSehat: ev.isBayiSehat,
      sourceImport: raw.sourceImport || 'Seed Demo',
      updatedBy: 'Sistem RM',
      updatedAt: nowIso,
    };
  };

  const makeJalan = (raw: Omit<RmClaimJalan, 'statusKoding' | 'ketTidakLengkap' | 'statusAkhir' | 'isKonsulInternal' | 'masukRanapExcluded' | 'periodYm' | 'updatedAt' | 'updatedBy' | 'sourceImport'> & { sourceImport?: string }): RmClaimJalan => {
    const ev = computeCodingAndCompleteness({
      jenisRawat: 'Rawat Jalan',
      noSep: raw.noSep,
      namaPasien: raw.namaPasien,
      jenisLayanan: raw.jenisLayanan,
      tanggalAcuanKlaim: raw.tanggalAcuanKlaim,
      icd10: raw.icd10,
      icd9: raw.icd9,
      tarifInacbg: raw.tarifInacbg,
      statusPending: raw.statusPending,
    });
    return {
      ...raw,
      periodYm: (raw.tanggalAcuanKlaim || raw.tanggalRegistrasi || `${ymNow}-01`).slice(0, 7),
      statusKoding: ev.statusKoding,
      ketTidakLengkap: ev.ketTidakLengkap,
      statusAkhir: ev.statusAkhir,
      isKonsulInternal: ev.isKonsulInternal,
      masukRanapExcluded: false,
      sourceImport: raw.sourceImport || 'Seed Demo',
      updatedBy: 'Sistem RM',
      updatedAt: nowIso,
    };
  };

  const inap: RmClaimInap[] = [
    // Belum Dicoding (Antrean Koding aktif bulan ini)
    makeInap({
      id: 'RM-RI-001',
      noSep: `0131R041${mmYy(ymNow)}V000101`,
      namaPasien: 'Tn. Dede Supriadi',
      noRm: '00-148201',
      hakKelas: 'Kelas 3',
      namaRuangan: 'Zona Soekarni',
      nomorKamar: '402',
      kelasRawat: 'Kelas 3',
      tanggalRegistrasi: `${ymNow}-04`,
      tanggalPulang: `${ymNow}-08`,
      tanggalAcuanKlaim: `${ymNow}-08`,
      namaDpjp: 'dr. Ryan Tresna Putra, Sp.PD',
      icd10: '',
      icd9: '',
      tarifInacbg: 0,
      statusPending: 'Tidak',
      alasanPending: '',
      rujukEksternal: 'Tidak',
      rsRujukan: '',
      jenisKelamin: 'Laki-laki',
      tanggalLahir: '1978-05-14',
      usiaPasien: '48 thn',
      catatan: 'Menunggu koding diagnosis demam berdarah & terapi cairan dari resume medis.',
      sourceImport: 'Semongko',
    }),
    makeInap({
      id: 'RM-RI-002',
      noSep: `0131R041${mmYy(ymNow)}V000102`,
      namaPasien: 'Ny. Siti Rahmawati',
      noRm: '00-148215',
      hakKelas: 'Kelas 2',
      namaRuangan: 'Zona Fatmawati',
      nomorKamar: '304',
      kelasRawat: 'Kelas 2',
      tanggalRegistrasi: `${ymNow}-06`,
      tanggalPulang: `${ymNow}-09`,
      tanggalAcuanKlaim: `${ymNow}-09`,
      namaDpjp: 'dr. Yandi Jayaprana, Sp.OG',
      icd10: '',
      icd9: '',
      tarifInacbg: 0,
      statusPending: 'Tidak',
      alasanPending: '',
      rujukEksternal: 'Tidak',
      rsRujukan: '',
      jenisKelamin: 'Perempuan',
      tanggalLahir: '1995-09-21',
      usiaPasien: '31 thn',
      catatan: 'Post SC elektif, menunggu koding prosedur ICD-9-CM 74.1.',
      sourceImport: 'Excel Rekap',
    }),
    makeInap({
      id: 'RM-RI-003',
      noSep: `0131R041${mmYy(ymNow)}V000103`,
      namaPasien: 'An. Fajar Ramadhan',
      noRm: '00-148229',
      hakKelas: 'Kelas 3',
      namaRuangan: 'Zona Sutan Syahrir',
      nomorKamar: '503',
      kelasRawat: 'Kelas 3',
      tanggalRegistrasi: `${ymNow}-09`,
      tanggalPulang: `${ymNow}-12`,
      tanggalAcuanKlaim: `${ymNow}-12`,
      namaDpjp: 'dr. Erick Kristianto Adityatama, Sp.A',
      icd10: '',
      icd9: '',
      tarifInacbg: 0,
      statusPending: 'Tidak',
      alasanPending: '',
      rujukEksternal: 'Tidak',
      rsRujukan: '',
      jenisKelamin: 'Laki-laki',
      tanggalLahir: '2020-02-11',
      usiaPasien: '6 thn',
      catatan: 'Diare akut dehidrasi ringan-sedang, belum dikoding.',
    }),
    // Sudah Dicoding (Bulan ini)
    makeInap({
      id: 'RM-RI-004',
      noSep: `0131R041${mmYy(ymNow)}V000104`,
      namaPasien: 'Tn. Hendrawan Kusuma',
      noRm: '00-147910',
      hakKelas: 'Kelas 1',
      namaRuangan: 'Zona Soekarno',
      nomorKamar: '602',
      kelasRawat: 'Kelas 1',
      tanggalRegistrasi: `${ymNow}-01`,
      tanggalPulang: `${ymNow}-05`,
      tanggalAcuanKlaim: `${ymNow}-05`,
      namaDpjp: 'dr. Ditto Ruldifar Pribadi, Sp.B',
      icd10: 'K35.8',
      icd9: '47.09, 99.21',
      tarifInacbg: 6420000,
      statusPending: 'Tidak',
      alasanPending: '',
      rujukEksternal: 'Tidak',
      rsRujukan: '',
      jenisKelamin: 'Laki-laki',
      tanggalLahir: '1989-07-02',
      usiaPasien: '37 thn',
      catatan: 'Apendektomi akut tanpa komplikasi.',
    }),
    makeInap({
      id: 'RM-RI-005',
      noSep: `0131R041${mmYy(ymNow)}V000105`,
      namaPasien: 'Ny. Aminah Sari',
      noRm: '00-147944',
      hakKelas: 'Kelas 3',
      namaRuangan: 'Zona M. Hatta',
      nomorKamar: '511',
      kelasRawat: 'Kelas 3',
      tanggalRegistrasi: `${ymNow}-02`,
      tanggalPulang: `${ymNow}-07`,
      tanggalAcuanKlaim: `${ymNow}-07`,
      namaDpjp: 'dr. Rury Maharani Adna, Sp.PD',
      icd10: 'A91, E87.6',
      icd9: '99.18, 99.04',
      tarifInacbg: 4850000,
      statusPending: 'Ya',
      alasanPending: 'Klarifikasi indikasi transfusi PRC & hasil trombosit serial.',
      rujukEksternal: 'Tidak',
      rsRujukan: '',
      jenisKelamin: 'Perempuan',
      tanggalLahir: '1984-11-18',
      usiaPasien: '42 thn',
      catatan: 'Eskalasi revisi berada di Pending Tahap 1.',
    }),
    // Bayi Sehat tanpa SEP
    makeInap({
      id: 'RM-RI-006',
      noSep: '-',
      namaPasien: 'BY. Ny. Siti Rahmawati',
      noRm: '00-148216',
      hakKelas: 'Kelas 2',
      namaRuangan: 'Zona Fatmawati',
      nomorKamar: '304',
      kelasRawat: 'Kelas 2',
      tanggalRegistrasi: `${ymNow}-06`,
      tanggalPulang: `${ymNow}-09`,
      tanggalAcuanKlaim: `${ymNow}-09`,
      namaDpjp: 'dr. Erick Kristianto Adityatama, Sp.A',
      icd10: 'Z38.0',
      icd9: '99.55',
      tarifInacbg: 0,
      statusPending: 'Tidak',
      alasanPending: '',
      rujukEksternal: 'Tidak',
      rsRujukan: '',
      jenisKelamin: 'Perempuan',
      tanggalLahir: `${ymNow}-06`,
      usiaPasien: '3 hari',
      catatan: 'Bayi sehat lahir SC tunggal.',
    }),
    // Bulan Lalu (Sudah Dicoding)
    makeInap({
      id: 'RM-RI-007',
      noSep: `0131R041${mmYy(ymPrev)}V000210`,
      namaPasien: 'Tn. Bambang Sudrajat',
      noRm: '00-145812',
      hakKelas: 'VIP',
      namaRuangan: 'Zona Soekarno',
      nomorKamar: 'VIP-2',
      kelasRawat: 'VIP',
      tanggalRegistrasi: `${ymPrev}-10`,
      tanggalPulang: `${ymPrev}-15`,
      tanggalAcuanKlaim: `${ymPrev}-15`,
      namaDpjp: 'dr. Fitriani Tri Rahayu, Sp.N',
      icd10: 'I63.9, I10',
      icd9: '87.03, 99.18',
      tarifInacbg: 7890000,
      statusPending: 'Tidak',
      alasanPending: '',
      rujukEksternal: 'Ya',
      rsRujukan: 'RSUD Karawang',
      jenisKelamin: 'Laki-laki',
      tanggalLahir: '1963-03-27',
      usiaPasien: '63 thn',
      catatan: 'Rujuk evaluasi trombektomi lanjutan.',
    }),
    // Periode Terkunci (2 bulan lalu)
    makeInap({
      id: 'RM-RI-008',
      noSep: `0131R041${mmYy(ymLocked)}V000301`,
      namaPasien: 'Ny. Kartika Dewi',
      noRm: '00-142900',
      hakKelas: 'Kelas 3',
      namaRuangan: 'Zona M. Hatta',
      nomorKamar: '514',
      kelasRawat: 'Kelas 3',
      tanggalRegistrasi: `${ymLocked}-08`,
      tanggalPulang: `${ymLocked}-13`,
      tanggalAcuanKlaim: `${ymLocked}-13`,
      namaDpjp: 'dr. Rury Maharani Adna, Sp.PD',
      icd10: 'E11.9, J18.9',
      icd9: '93.96, 87.44',
      tarifInacbg: 5310000,
      statusPending: 'Tidak',
      alasanPending: '',
      rujukEksternal: 'Tidak',
      rsRujukan: '',
      jenisKelamin: 'Perempuan',
      tanggalLahir: '1970-10-05',
      usiaPasien: '56 thn',
      catatan: 'Periode sudah ditutup & dikunci Super Admin.',
    }),
  ];

  const rawJalan: RmClaimJalan[] = [
    // Belum Dicoding (Antrean Rawat Jalan & IGD)
    makeJalan({
      id: 'RM-RJ-001',
      noSep: `0131R041${mmYy(ymNow)}V000501`,
      parentSep: '',
      namaPasien: 'Tn. Wahyudi',
      noRm: '00-148301',
      jenisLayanan: 'Poli Penyakit Dalam',
      tanggalRegistrasi: `${ymNow}-10`,
      tanggalAcuanKlaim: `${ymNow}-10`,
      dpjp: 'dr. Ryan Tresna Putra, Sp.PD',
      icd10: '',
      icd9: '',
      tarifInacbg: 0,
      statusPending: 'Tidak',
      alasanPending: '',
      rujukEksternal: 'Tidak',
      rsRujukan: '',
      tindakLanjut: 'Kontrol Ulang',
      jenisKelamin: 'Laki-laki',
      tanggalLahir: '1975-08-19',
      usiaPasien: '51 thn',
      catatan: 'Kontrol DM tipe 2, menunggu koding ICD-10.',
    }),
    makeJalan({
      id: 'RM-RJ-002',
      noSep: `0131R041${mmYy(ymNow)}V000502`,
      parentSep: '',
      namaPasien: 'An. Nabila Azzahra',
      noRm: '00-148309',
      jenisLayanan: 'IGD',
      tanggalRegistrasi: `${ymNow}-11`,
      tanggalAcuanKlaim: `${ymNow}-11`,
      dpjp: 'dr. Erick Kristianto Adityatama, Sp.A',
      icd10: '',
      icd9: '',
      tarifInacbg: 0,
      statusPending: 'Tidak',
      alasanPending: '',
      rujukEksternal: 'Tidak',
      rsRujukan: '',
      tindakLanjut: 'Kembali ke FKTP',
      jenisKelamin: 'Perempuan',
      tanggalLahir: '2021-06-12',
      usiaPasien: '5 thn',
      catatan: 'Observasi febris selesai, pulang ke FKTP asal.',
    }),
    // Sudah Dicoding
    makeJalan({
      id: 'RM-RJ-003',
      noSep: `0131R041${mmYy(ymNow)}V000503`,
      parentSep: '',
      namaPasien: 'Ny. Elis Komalasari',
      noRm: '00-147982',
      jenisLayanan: 'Poli Kebidanan & Kandungan',
      tanggalRegistrasi: `${ymNow}-05`,
      tanggalAcuanKlaim: `${ymNow}-05`,
      dpjp: 'dr. Jeffri Syahputra, Sp.OG',
      icd10: 'Z34.9',
      icd9: '88.78',
      tarifInacbg: 285000,
      statusPending: 'Tidak',
      alasanPending: '',
      rujukEksternal: 'Tidak',
      rsRujukan: '',
      tindakLanjut: 'Kontrol Ulang',
      jenisKelamin: 'Perempuan',
      tanggalLahir: '1997-01-23',
      usiaPasien: '29 thn',
      catatan: 'ANC rutin trimester 3 + USG obstetri.',
    }),
    // Konsul Internal (tanpa tarif)
    makeJalan({
      id: 'RM-RJ-004',
      noSep: `KONSUL_${mmYy(ymNow)}_001`,
      parentSep: `0131R041${mmYy(ymNow)}V000503`,
      namaPasien: 'Ny. Elis Komalasari',
      noRm: '00-147982',
      jenisLayanan: 'Poli Penyakit Dalam',
      tanggalRegistrasi: `${ymNow}-05`,
      tanggalAcuanKlaim: `${ymNow}-05`,
      dpjp: 'dr. Rury Maharani Adna, Sp.PD',
      icd10: 'O24.4',
      icd9: '',
      tarifInacbg: 0,
      statusPending: 'Tidak',
      alasanPending: '',
      rujukEksternal: 'Tidak',
      rsRujukan: '',
      tindakLanjut: 'Selesai Konsul',
      jenisKelamin: 'Perempuan',
      tanggalLahir: '1997-01-23',
      usiaPasien: '29 thn',
      catatan: 'Konsul internal evaluasi gula darah gestasional.',
    }),
    // IGD yang masuk Ranap (akan otomatis ditandai masukRanapExcluded)
    makeJalan({
      id: 'RM-RJ-005',
      noSep: `0131R041${mmYy(ymNow)}V000505`,
      parentSep: '',
      namaPasien: 'Tn. Dede Supriadi',
      noRm: '00-148201',
      jenisLayanan: 'IGD',
      tanggalRegistrasi: `${ymNow}-04`,
      tanggalAcuanKlaim: `${ymNow}-04`,
      dpjp: 'dr. Ryan Tresna Putra, Sp.PD',
      icd10: 'A91',
      icd9: '',
      tarifInacbg: 0,
      statusPending: 'Tidak',
      alasanPending: '',
      rujukEksternal: 'Tidak',
      rsRujukan: '',
      tindakLanjut: 'Masuk Rawat Inap',
      jenisKelamin: 'Laki-laki',
      tanggalLahir: '1978-05-14',
      usiaPasien: '48 thn',
      catatan: 'Otomatis dikecualikan dari rekap Rajal karena masuk Rawat Inap (RM-RI-001).',
    }),
    // Bulan lalu rujukan eksternal
    makeJalan({
      id: 'RM-RJ-006',
      noSep: `0131R041${mmYy(ymPrev)}V000612`,
      parentSep: '',
      namaPasien: 'Tn. Agus Salim',
      noRm: '00-145990',
      jenisLayanan: 'Poli Saraf',
      tanggalRegistrasi: `${ymPrev}-18`,
      tanggalAcuanKlaim: `${ymPrev}-18`,
      dpjp: 'dr. Fitriani Tri Rahayu, Sp.N',
      icd10: 'I69.3',
      icd9: '87.03',
      tarifInacbg: 365000,
      statusPending: 'Tidak',
      alasanPending: '',
      rujukEksternal: 'Ya',
      rsRujukan: 'RSUP Dr. Hasan Sadikin',
      tindakLanjut: 'Dirujuk',
      jenisKelamin: 'Laki-laki',
      tanggalLahir: '1968-12-09',
      usiaPasien: '58 thn',
      catatan: 'Rujuk DSA ke RSUP.',
    }),
  ];

  const { updatedJalan: jalan } = markIgdToRanapDuplicates(rawJalan, inap);

  const pending: RmClaimPending[] = [
    {
      id: 'RM-PD1-001',
      tahap: 'Tahap_1',
      jenisLayanan: 'Rawat Inap',
      noSep: `0131R041${mmYy(ymNow)}V000105`,
      namaPasien: 'Ny. Aminah Sari',
      noRm: '00-147944',
      namaRuangan: 'Zona M. Hatta',
      tanggalRegistrasi: `${ymNow}-02`,
      tanggalPulang: `${ymNow}-07`,
      tanggalAcuanKlaim: `${ymNow}-07`,
      periodYm: ymNow,
      namaDpjp: 'dr. Rury Maharani Adna, Sp.PD',
      icd10Asal: 'A91',
      icd9Asal: '99.18',
      tarifAsal: 4200000,
      icd10: 'A91, E87.6',
      icd9: '99.18, 99.04',
      tarifInacbg: 4850000,
      alasanPending: 'Klarifikasi indikasi transfusi PRC & hasil trombosit serial.',
      statusRevisi: '',
      statusKoding: 'Sudah',
      selesaiRevisi: false,
      catatan: 'Tambahkan kode sekunder hipokalemia sesuai lab.',
      updatedBy: 'Sistem RM',
      updatedAt: nowIso,
    },
    {
      id: 'RM-PD1-002',
      tahap: 'Tahap_1',
      jenisLayanan: 'Rawat Jalan',
      noSep: `0131R041${mmYy(ymPrev)}V000688`,
      namaPasien: 'Tn. Suryadi',
      noRm: '00-146120',
      namaRuangan: 'Poli Bedah',
      tanggalRegistrasi: `${ymPrev}-20`,
      tanggalPulang: `${ymPrev}-20`,
      tanggalAcuanKlaim: `${ymPrev}-20`,
      periodYm: ymPrev,
      namaDpjp: 'dr. Ditto Ruldifar Pribadi, Sp.B',
      icd10Asal: 'L02.4',
      icd9Asal: '',
      tarifAsal: 210000,
      icd10: 'L02.4',
      icd9: '86.04',
      tarifInacbg: 410000,
      alasanPending: 'Kode prosedur insisi drainase abses belum dicantumkan.',
      statusRevisi: '[SELESAI REVISI]',
      statusKoding: 'Sudah',
      selesaiRevisi: true,
      catatan: 'Revisi ICD-9-CM 86.04 selesai.',
      updatedBy: 'Sistem RM',
      updatedAt: nowIso,
    },
    {
      id: 'RM-PD2-001',
      tahap: 'Tahap_2',
      jenisLayanan: 'Rawat Inap',
      noSep: `0131R041${mmYy(ymPrev)}V000240`,
      namaPasien: 'Ny. Mulyati',
      noRm: '00-145605',
      namaRuangan: 'Zona Soekarni',
      tanggalRegistrasi: `${ymPrev}-12`,
      tanggalPulang: `${ymPrev}-17`,
      tanggalAcuanKlaim: `${ymPrev}-17`,
      periodYm: ymPrev,
      namaDpjp: 'dr. Rury Maharani Adna, Sp.PD',
      icd10Asal: 'J18.9',
      icd9Asal: '93.96',
      tarifAsal: 5100000,
      icd10: '',
      icd9: '',
      tarifInacbg: 0,
      alasanPending: 'Eskalasi tahap 2: konfirmasi ulang diagnosa utama sepsis vs pneumonia.',
      statusRevisi: '[PENDING TAHAP 2]',
      statusKoding: 'Belum',
      selesaiRevisi: false,
      catatan: 'Menunggu input koding revisi ulang dari coder senior.',
      updatedBy: 'Sistem RM',
      updatedAt: nowIso,
    },
  ];

  const locks: RmDataLock[] = [
    {
      lockId: buildLockId('ALL', ymLocked),
      moduleScope: 'ALL',
      periodYm: ymLocked,
      isLocked: true,
      reason: 'Closing klaim bulanan sudah diserahkan ke BPJS Kesehatan.',
      lockedBy: 'Super Admin SIM-YANMED',
      lockedAt: nowIso,
    },
  ];

  return { inap, jalan, pending, locks };
}

export function createInitialRanapSeed(): RanapBootstrapBundle {
  const todayIso = getTodayWibIso();
  const nowIso = new Date().toISOString();
  const beds = buildInitialRanapBeds(nowIso);
  const episodes: RanapEpisode[] = [];
  const qualityLogs: RanapQualityLog[] = [];
  const census: RanapShiftCensus[] = [];
  const bayiRawatGabung: RanapBayiRawatGabung[] = [];

  const syntheticNames = [
    ['Ny. Sari Wulandari', 'Perempuan'], ['Tn. Hendra Gunawan', 'Laki-laki'],
    ['An. Raffa Pratama', 'Laki-laki'], ['Ny. Dewi Lestari', 'Perempuan'],
    ['Tn. Agus Santoso', 'Laki-laki'], ['Ny. Fitriani Rahma', 'Perempuan'],
    ['An. Keisha Putri', 'Perempuan'], ['Tn. Dedi Kurniawan', 'Laki-laki'],
    ['Ny. Rina Marlina', 'Perempuan'], ['Tn. Eko Prasetyo', 'Laki-laki'],
    ['Ny. Nadia Safitri', 'Perempuan'], ['An. Bima Saputra', 'Laki-laki'],
    ['Tn. Wahyu Hidayat', 'Laki-laki'], ['Ny. Yuni Kartika', 'Perempuan'],
    ['Tn. Bambang Wijaya', 'Laki-laki'], ['Ny. Maya Puspita', 'Perempuan'],
    ['An. Alif Rahman', 'Laki-laki'], ['Tn. Irfan Hakim', 'Laki-laki'],
    ['Ny. Tuti Handayani', 'Perempuan'], ['Tn. Rudi Hartono', 'Laki-laki'],
  ] as const;

  const zoneDoctors: Record<string, string[]> = {
    Z01: ['dr. Yandi Jayaprana, Sp.OG', 'dr. Jeffri Syahputra, Sp.OG', 'dr. Pasca Alfajra, Sp.OG'],
    Z02: ['dr. Ryan Tresna Putra, Sp.PD', 'dr. Ditto Ruldifar Pribadi, Sp.B'],
    Z03: ['dr. Erick Kristianto Adityatama, Sp.A'],
    Z04: ['dr. Rury Maharani Adna, Sp.PD', 'dr. Ryan Tresna Putra, Sp.PD', 'dr. Ditto Ruldifar Pribadi, Sp.B'],
    Z05: ['dr. Rury Maharani Adna, Sp.PD', 'dr. Fitriani Tri Rahayu, Sp.N', 'dr. Ditto Ruldifar Pribadi, Sp.B'],
  };

  const jaminanPool = ['BPJS Kesehatan', 'BPJS Kesehatan', 'UHC / Karawang Sehat', 'Umum', 'BPJS Kesehatan', 'Asuransi Swasta'];
  const asalPool = ['IGD', 'Rawat Jalan', 'PONEK / VK', 'IGD', 'Rujukan Faskes Lain'];
  const shiftPool: ShiftCode[] = ['SIF 1', 'SIF 2', 'SIF 3'];

  const shiftDate = (daysAgo: number) => addDaysIso(todayIso, -daysAgo);

  // Active OCCUPIED beds (~55% occupied across all 5 zones, plus a few CLEANING & MAINTENANCE)
  const targetOccupiedPerZone: Record<string, number> = { Z01: 10, Z02: 11, Z03: 20, Z04: 15, Z05: 19 };
  let epSeq = 1;

  for (const z of RANAP_ZONES) {
    const zBeds = beds.filter((b) => b.kodeZona === z.kode);
    const occCount = Math.min(zBeds.length, targetOccupiedPerZone[z.kode] || 8);
    for (let i = 0; i < occCount; i += 1) {
      const bed = zBeds[i];
      const [nama, jk] = syntheticNames[(epSeq + i) % syntheticNames.length];
      const daysIn = (epSeq % 5) + 1;
      const tglMasuk = shiftDate(daysIn);
      const birthYear = z.kode === 'Z03' ? 2018 + (i % 6) : z.kode === 'Z01' ? 1992 + (i % 10) : 1962 + (i % 38);
      const tanggalLahir = `${birthYear}-${String(((i % 12) + 1)).padStart(2, '0')}-${String(((i % 24) + 1)).padStart(2, '0')}`;
      const age = computeRanapAgeGroup(tanggalLahir, tglMasuk);
      const icd = RANAP_ICD10_LIST[(epSeq * 3 + i) % RANAP_ICD10_LIST.length];
      const dpjpList = zoneDoctors[z.kode];
      const dpjp = dpjpList[i % dpjpList.length];
      const jamBedReady = `${String(7 + (i % 12)).padStart(2, '0')}:00`;
      const transferMins = 22 + ((epSeq * 7) % 52);
      const readyMins = (7 + (i % 12)) * 60;
      const inMins = (readyMins + transferMins) % 1440;
      const jamMasuk = `${String(Math.floor(inMins / 60)).padStart(2, '0')}:${String(inMins % 60).padStart(2, '0')}`;
      const epId = `RNP-${tglMasuk.slice(0, 4)}-${String(epSeq).padStart(4, '0')}`;

      const ep: RanapEpisode = {
        id: epId,
        timestampInput: nowIso,
        periodeBulan: tglMasuk.slice(0, 7),
        periodeTriwulan: getQuarterFromIso(tglMasuk),
        tahun: Number(tglMasuk.slice(0, 4)),
        sifMasuk: shiftPool[epSeq % 3],
        petugasInput: 'Perawat Jaga Rawat Inap',
        kodeZona: z.kode,
        namaZona: z.nama,
        noKamar: bed.noKamar,
        noBed: bed.noBed,
        kelasPerawatan: bed.kelas,
        bedId: bed.id,
        statusRawat: 'DIRAWAT',
        noRm: `00-${String(140000 + epSeq * 13).padStart(6, '0')}`,
        namaPasien: nama,
        nik: '',
        jenisKelamin: z.kode === 'Z01' ? 'Perempuan' : z.kode === 'Z02' ? 'Laki-laki' : jk,
        tanggalLahir,
        usiaThn: age.usiaThn,
        kategoriUsia: age.kategoriUsia,
        jenisJaminan: jaminanPool[epSeq % jaminanPool.length],
        asalMasuk: z.kode === 'Z01' && i % 2 === 0 ? 'PONEK / VK' : asalPool[epSeq % asalPool.length],
        asalFaskes: i % 4 === 0 ? 'Puskesmas' : 'Datang Sendiri',
        jenisKunjungan: i % 3 === 0 ? 'Lama' : 'Baru',
        statusPasien: bed.kelas === 'ISO' ? 'Infeksius' : 'Non Infeksius',
        tglMasuk,
        jamBedReady,
        jamMasuk,
        durasiTransferMenit: diffMinutesWrap(jamBedReady, jamMasuk),
        dpjp,
        spesialisasi: icd.spesialisasi,
        kodeIcd10: icd.kode,
        diagnosisMasuk: icd.nama,
        diagnosisKeluar: '',
        kasusTb: icd.kode === 'A15' ? 'Ya' : 'Tidak',
        identifikasiPasien: 'Ya',
        skorRisikoJatuh: i % 4 === 0 ? 'Tinggi' : i % 2 === 0 ? 'Sedang' : 'Rendah',
        asesmenKepSelesai: `${tglMasuk}T09:30`,
        asesmenMedisSelesai: i === occCount - 1 && z.kode !== 'Z05' ? '' : `${tglMasuk}T11:15`,
        statusAsesmen24J: i === occCount - 1 && z.kode !== 'Z05' ? 'Menunggu' : 'Patuh',
        upayaCegahJatuh: 'Ya',
        kejadianJatuhCacat: 'Tidak',
        kejadianHais: 'Tidak',
        kejadianIdo: 'Tidak',
        jenisInsiden: 'Tidak Cedera',
        sasaranKeselamatan: 'SKP 1 · Ketepatan Identifikasi Pasien',
        surveilancePpi: 'Tidak Ada',
        rencanaPulang: i % 6 === 0,
        tglKeluar: '',
        jamAccPulang: '',
        jamKeluar: '',
        durasiDokumenPulangMenit: null,
        caraKeluar: '',
        kategoriMeninggal: '',
        lamaDirawatLos: null,
        alasanRujuk: '',
        alasanAps: '',
        catatanKlinis: i % 6 === 0 ? 'Menunggu resume medis & administrasi pulang.' : '',
        updatedAt: nowIso,
      };
      episodes.push(ep);
      bed.statusBed = 'OCCUPIED';
      bed.activeEpisodeId = ep.id;

      // Add a sample visite log for each active patient
      const jamVisite = i % 5 === 0 ? '14:35' : `${String(8 + (i % 5)).padStart(2, '0')}:20`;
      qualityLogs.push({
        id: `VSL-${String(epSeq).padStart(4, '0')}`,
        tanggal: todayIso,
        periodeBulan: todayIso.slice(0, 7),
        kodeZona: z.kode,
        namaZona: z.nama,
        episodeId: ep.id,
        noRm: ep.noRm,
        namaPasien: ep.namaPasien,
        dpjp: ep.dpjp,
        jamVisite,
        visiteOleh: ep.dpjp,
        statusVisite: isVisiteTimeCompliant(jamVisite) ? 'Patuh' : 'Tidak Patuh',
        observasiIdentifikasi: 'Ya',
        observasiJatuh: 'Ya',
        petugasPencatat: 'Perawat Jaga Rawat Inap',
        createdAt: nowIso,
      });

      epSeq += 1;
    }

    // Mark 1 bed CLEANING and occasionally 1 MAINTENANCE per zone for realistic board
    if (zBeds[occCount]) {
      zBeds[occCount].statusBed = 'CLEANING';
      zBeds[occCount].catatanBed = 'Pembersihan & disinfeksi pasca pasien pulang';
    }
    if ((z.kode === 'Z02' || z.kode === 'Z05') && zBeds[occCount + 1]) {
      zBeds[occCount + 1].statusBed = 'MAINTENANCE';
      zBeds[occCount + 1].catatanBed = 'Perbaikan regulator oksigen dinding';
    }
  }

  // Historical discharged episodes over past 11 months for rich Barber-Johnson & trend charts
  const currentYear = Number(todayIso.slice(0, 4));
  const currentMonth = Number(todayIso.slice(5, 7));
  for (let m = 1; m <= currentMonth; m += 1) {
    const dischargedInMonth = 28;
    for (let k = 0; k < dischargedInMonth; k += 1) {
      const z = RANAP_ZONES[(m + k) % RANAP_ZONES.length];
      const zBed = beds.find((b) => b.kodeZona === z.kode)!;
      const [nama, jk] = syntheticNames[(epSeq + k) % syntheticNames.length];
      const icd = RANAP_ICD10_LIST[(m * 2 + k) % RANAP_ICD10_LIST.length];
      const los = 3 + ((m + k) % 5);
      const startDay = Math.min(20, 1 + (k % 19));
      const tglMasuk = `${currentYear}-${String(m).padStart(2, '0')}-${String(startDay).padStart(2, '0')}`;
      const rawOut = addDaysIso(tglMasuk, los);
      const tglKeluar = rawOut > todayIso ? todayIso : rawOut;
      const isAps = k === 13;
      const isRujuk = k === 21;
      const isMatiLt48 = k === 25 && m % 3 === 0;
      const isMatiGte48 = k === 26 && m % 4 === 0;
      const statusRawat: RanapEpisode['statusRawat'] =
        isMatiLt48 || isMatiGte48 ? 'MENINGGAL' : isRujuk ? 'DIRUJUK' : 'PULANG';
      const caraKeluar = isMatiLt48
        ? 'Meninggal < 48 Jam'
        : isMatiGte48
          ? 'Meninggal >= 48 Jam'
          : isRujuk
            ? 'Dirujuk'
            : isAps
              ? 'Pulang Paksa (APS)'
              : 'Pulang Sembuh / Perbaikan';
      const docMins = k % 7 === 0 ? 135 : 70 + ((k * 9) % 45);
      const dpjpList = zoneDoctors[z.kode];
      const dpjp = dpjpList[k % dpjpList.length];
      const epId = `RNP-${currentYear}-${String(epSeq).padStart(4, '0')}`;
      episodes.push({
        id: epId,
        timestampInput: nowIso,
        periodeBulan: tglMasuk.slice(0, 7),
        periodeTriwulan: getQuarterFromIso(tglMasuk),
        tahun: currentYear,
        sifMasuk: shiftPool[k % 3],
        petugasInput: 'Perawat Jaga Rawat Inap',
        kodeZona: z.kode,
        namaZona: z.nama,
        noKamar: zBed.noKamar,
        noBed: zBed.noBed,
        kelasPerawatan: zBed.kelas,
        bedId: zBed.id,
        statusRawat,
        noRm: `00-${String(120000 + epSeq * 17).padStart(6, '0')}`,
        namaPasien: nama,
        nik: '',
        jenisKelamin: z.kode === 'Z01' ? 'Perempuan' : z.kode === 'Z02' ? 'Laki-laki' : jk,
        tanggalLahir: z.kode === 'Z03' ? '2020-05-12' : '1984-08-19',
        usiaThn: z.kode === 'Z03' ? 6 : 42,
        kategoriUsia: z.kode === 'Z03' ? 'Anak' : 'Dewasa',
        jenisJaminan: jaminanPool[(m + k) % jaminanPool.length],
        asalMasuk: asalPool[(m + k) % asalPool.length],
        asalFaskes: 'Datang Sendiri',
        jenisKunjungan: k % 2 === 0 ? 'Baru' : 'Lama',
        statusPasien: 'Non Infeksius',
        tglMasuk,
        jamBedReady: '08:00',
        jamMasuk: k % 8 === 0 ? '09:15' : '08:40',
        durasiTransferMenit: k % 8 === 0 ? 75 : 40,
        dpjp,
        spesialisasi: icd.spesialisasi,
        kodeIcd10: icd.kode,
        diagnosisMasuk: icd.nama,
        diagnosisKeluar: icd.nama,
        kasusTb: icd.kode === 'A15' ? 'Ya' : 'Tidak',
        identifikasiPasien: 'Ya',
        skorRisikoJatuh: k % 3 === 0 ? 'Sedang' : 'Rendah',
        asesmenKepSelesai: `${tglMasuk}T09:10`,
        asesmenMedisSelesai: k % 11 === 0 ? '' : `${tglMasuk}T11:30`,
        statusAsesmen24J: k % 11 === 0 ? 'Tidak Patuh' : 'Patuh',
        upayaCegahJatuh: 'Ya',
        kejadianJatuhCacat: 'Tidak',
        kejadianHais: k === 18 && m % 3 === 0 ? 'Ya' : 'Tidak',
        kejadianIdo: 'Tidak',
        jenisInsiden: 'Tidak Cedera',
        sasaranKeselamatan: 'SKP 1 · Ketepatan Identifikasi Pasien',
        surveilancePpi: k === 18 && m % 3 === 0 ? 'Phlebitis' : 'Tidak Ada',
        rencanaPulang: false,
        tglKeluar,
        jamAccPulang: '10:00',
        jamKeluar: `${String(10 + Math.floor(docMins / 60)).padStart(2, '0')}:${String(docMins % 60).padStart(2, '0')}`,
        durasiDokumenPulangMenit: docMins,
        caraKeluar,
        kategoriMeninggal: isMatiLt48 ? '< 48 Jam' : isMatiGte48 ? '>= 48 Jam' : '',
        lamaDirawatLos: calculateLosDays(tglMasuk, tglKeluar),
        alasanRujuk: isRujuk ? 'Memerlukan tindakan sub-spesialis lanjutan' : '',
        alasanAps: isAps ? 'Permintaan keluarga' : '',
        catatanKlinis: '',
        updatedAt: nowIso,
      });
      epSeq += 1;
    }
  }

  // Initial shift census entries for yesterday & today SIF 1
  const yesterday = addDaysIso(todayIso, -1);
  for (const z of RANAP_ZONES) {
    const sug = computeSuggestedShiftCensus(episodes, yesterday, z.kode, 'SIF 1');
    census.push({
      id: `SNS-${yesterday}-${z.kode}-SIF1`,
      ...sug,
      petugasPj: `Perawat Jaga ${z.nama}`,
      nihilMutasi: sug.pasienMasuk === 0 && sug.pulangHidup === 0,
      statusKonfirmasi: 'Terkonfirmasi',
      catatanOperan: 'Operan rutin shift berjalan tertib dan kondusif.',
      timestampKonfirmasi: nowIso,
    });
  }

  // Seed 5 demo Bayi Rawat Gabung (Non-BOR Kemenkes) linked to Z01 Fatmawati KIA mothers
  const activeZ01Mothers = episodes.filter((e) => e.kodeZona === 'Z01' && e.statusRawat === 'DIRAWAT');
  const dischargedZ01Mother = episodes.find((e) => e.kodeZona === 'Z01' && e.statusRawat === 'PULANG');
  if (activeZ01Mothers[0]) {
    const m0 = activeZ01Mothers[0];
    bayiRawatGabung.push({
      id: `BRG-${m0.tglMasuk.slice(0, 4)}-0001`,
      episodeIbuId: m0.id,
      noRmIbu: m0.noRm,
      namaIbu: m0.namaPasien,
      kodeZona: m0.kodeZona,
      namaZona: m0.namaZona,
      noKamar: m0.noKamar,
      noBed: m0.noBed,
      noRmBayi: '00-910001',
      namaBayi: `By. ${m0.namaPasien}`,
      jenisKelamin: 'Laki-laki',
      tglLahir: m0.tglMasuk,
      jamLahir: '09:40',
      tglGabung: m0.tglMasuk,
      jamGabung: '10:30',
      beratLahirGram: 3180,
      caraLahir: 'SC (Sectio Caesarea)',
      dpjpAnak: 'dr. Erick Kristianto Adityatama, Sp.A',
      statusBayi: 'RAWAT_GABUNG',
      tglKeluar: '',
      jamKeluar: '',
      alasanStatus: '',
      catatanKlinis: 'Menyusu ASI eksklusif baik, ikterus (-), refleks isap kuat.',
      petugasInput: 'Bidan Jaga Fatmawati',
      timestampInput: nowIso,
      updatedAt: nowIso,
    });
  }
  if (activeZ01Mothers[1]) {
    const m1 = activeZ01Mothers[1];
    bayiRawatGabung.push(
      {
        id: `BRG-${m1.tglMasuk.slice(0, 4)}-0002`,
        episodeIbuId: m1.id,
        noRmIbu: m1.noRm,
        namaIbu: m1.namaPasien,
        kodeZona: m1.kodeZona,
        namaZona: m1.namaZona,
        noKamar: m1.noKamar,
        noBed: m1.noBed,
        noRmBayi: '00-910002',
        namaBayi: `By. ${m1.namaPasien} I (Gemelli)`,
        jenisKelamin: 'Perempuan',
        tglLahir: m1.tglMasuk,
        jamLahir: '14:15',
        tglGabung: m1.tglMasuk,
        jamGabung: '15:00',
        beratLahirGram: 2740,
        caraLahir: 'Normal / Spontan',
        dpjpAnak: 'dr. Erick Kristianto Adityatama, Sp.A',
        statusBayi: 'RAWAT_GABUNG',
        tglKeluar: '',
        jamKeluar: '',
        alasanStatus: '',
        catatanKlinis: 'Bayi kembar I stabil, suhu aksila 36,8 C, IMD berhasil.',
        petugasInput: 'Bidan Jaga Fatmawati',
        timestampInput: nowIso,
        updatedAt: nowIso,
      },
      {
        id: `BRG-${m1.tglMasuk.slice(0, 4)}-0003`,
        episodeIbuId: m1.id,
        noRmIbu: m1.noRm,
        namaIbu: m1.namaPasien,
        kodeZona: m1.kodeZona,
        namaZona: m1.namaZona,
        noKamar: m1.noKamar,
        noBed: m1.noBed,
        noRmBayi: '00-910003',
        namaBayi: `By. ${m1.namaPasien} II (Gemelli)`,
        jenisKelamin: 'Laki-laki',
        tglLahir: m1.tglMasuk,
        jamLahir: '14:22',
        tglGabung: m1.tglMasuk,
        jamGabung: '15:00',
        beratLahirGram: 2650,
        caraLahir: 'Normal / Spontan',
        dpjpAnak: 'dr. Erick Kristianto Adityatama, Sp.A',
        statusBayi: 'RAWAT_GABUNG',
        tglKeluar: '',
        jamKeluar: '',
        alasanStatus: '',
        catatanKlinis: 'Bayi kembar II stabil, observasi glukosa sewaktu normal.',
        petugasInput: 'Bidan Jaga Fatmawati',
        timestampInput: nowIso,
        updatedAt: nowIso,
      }
    );
  }
  if (activeZ01Mothers[2]) {
    const m2 = activeZ01Mothers[2];
    bayiRawatGabung.push({
      id: `BRG-${m2.tglMasuk.slice(0, 4)}-0004`,
      episodeIbuId: m2.id,
      noRmIbu: m2.noRm,
      namaIbu: m2.namaPasien,
      kodeZona: m2.kodeZona,
      namaZona: m2.namaZona,
      noKamar: m2.noKamar,
      noBed: m2.noBed,
      noRmBayi: '00-910004',
      namaBayi: `By. ${m2.namaPasien}`,
      jenisKelamin: 'Laki-laki',
      tglLahir: m2.tglMasuk,
      jamLahir: '06:50',
      tglGabung: m2.tglMasuk,
      jamGabung: '07:45',
      beratLahirGram: 2480,
      caraLahir: 'SC (Sectio Caesarea)',
      dpjpAnak: 'dr. Erick Kristianto Adityatama, Sp.A',
      statusBayi: 'PINDAH_PERINA',
      tglKeluar: todayIso,
      jamKeluar: '11:20',
      alasanStatus: 'Ikterus neonatorum Kramer III, perlu fototerapi di Perinatologi.',
      catatanKlinis: 'Alih rawat ke Ruang Perinatologi untuk observasi bilirubin & fototerapi.',
      petugasInput: 'Bidan Jaga Fatmawati',
      timestampInput: nowIso,
      updatedAt: nowIso,
    });
  }
  if (dischargedZ01Mother) {
    const md = dischargedZ01Mother;
    bayiRawatGabung.push({
      id: `BRG-${md.tglMasuk.slice(0, 4)}-0005`,
      episodeIbuId: md.id,
      noRmIbu: md.noRm,
      namaIbu: md.namaPasien,
      kodeZona: md.kodeZona,
      namaZona: md.namaZona,
      noKamar: md.noKamar,
      noBed: md.noBed,
      noRmBayi: '00-910005',
      namaBayi: `By. ${md.namaPasien}`,
      jenisKelamin: 'Perempuan',
      tglLahir: md.tglMasuk,
      jamLahir: '10:05',
      tglGabung: md.tglMasuk,
      jamGabung: '10:45',
      beratLahirGram: 3290,
      caraLahir: 'Normal / Spontan',
      dpjpAnak: 'dr. Erick Kristianto Adityatama, Sp.A',
      statusBayi: 'PULANG_BERSAMA_IBU',
      tglKeluar: md.tglKeluar || todayIso,
      jamKeluar: md.jamKeluar || '11:30',
      alasanStatus: 'Pulang bersama Ibu',
      catatanKlinis: 'Pulang sehat bersama ibu, edukasi imunisasi Hb0 & kontrol poli anak.',
      petugasInput: 'Bidan Jaga Fatmawati',
      timestampInput: nowIso,
      updatedAt: nowIso,
    });
  }

  return {
    beds,
    episodes,
    qualityLogs,
    census,
    bayiRawatGabung,
    settings: { ...DEFAULT_RANAP_SETTINGS },
    references: structuredClone(DEFAULT_RANAP_REFERENCES),
  };
}

export function createInitialBdrsSeed(): BdrsBootstrapBundle {
  const todayIso = getTodayIsoLocal();
  const nowIso = new Date().toISOString();
  return {
    components: DEFAULT_BDRS_COMPONENTS.map((c) => ({ ...c })),
    utdSources: DEFAULT_BDRS_UTD_SOURCES.map((u) => ({ ...u })),
    settings: { ...DEFAULT_BDRS_SETTINGS },
    restocks: [
      {
        id: 'RST-001',
        tglRestok: addDaysIso(todayIso, -10),
        namaUtd: 'UTD PMI Kabupaten Karawang',
        noBeritaAcara: 'BA/PMI-KRW/X/2026/081',
        golDarah: 'O',
        rhesus: 'Positif (+)',
        komponen: 'PRC',
        jumlahKantong: 6,
        daftarNoKantong: 'KTG-O001, KTG-O002, KTG-O003, KTG-O004, KTG-O005, KTG-O006',
        tglSadap: addDaysIso(todayIso, -12),
        tglKadaluarsa: addDaysIso(todayIso, 20),
        volumeMl: 250,
        petugasPenerima: 'Budi Purnomo',
        keterangan: 'Droping Rutin Mingguan',
        createdAt: nowIso,
      },
      {
        id: 'RST-002',
        tglRestok: addDaysIso(todayIso, -5),
        namaUtd: 'UTD PMI Kabupaten Karawang',
        noBeritaAcara: 'BA/PMI-KRW/X/2026/094',
        golDarah: 'A',
        rhesus: 'Positif (+)',
        komponen: 'PRC',
        jumlahKantong: 5,
        daftarNoKantong: 'KTG-A001, KTG-A002, KTG-A003, KTG-A004, KTG-A005',
        tglSadap: addDaysIso(todayIso, -7),
        tglKadaluarsa: addDaysIso(todayIso, 25),
        volumeMl: 250,
        petugasPenerima: 'Luthfiyah Rohadatul Aisy, Amd.AK',
        keterangan: 'Droping Tambahan',
        createdAt: nowIso,
      },
    ],
    bags: [
      { id: 'BAG-001', noKantong: 'KTG-O001', golDarah: 'O', rhesus: 'Positif (+)', komponen: 'PRC', volumeMl: 250, tglSadap: addDaysIso(todayIso, -25), tglKadaluarsa: addDaysIso(todayIso, 4), asalUtd: 'UTD PMI Kabupaten Karawang', statusKantong: 'Tersedia', restockId: 'RST-001', updatedAt: todayIso },
      { id: 'BAG-002', noKantong: 'KTG-O002', golDarah: 'O', rhesus: 'Positif (+)', komponen: 'PRC', volumeMl: 250, tglSadap: addDaysIso(todayIso, -15), tglKadaluarsa: addDaysIso(todayIso, 18), asalUtd: 'UTD PMI Kabupaten Karawang', statusKantong: 'Tersedia', restockId: 'RST-001', updatedAt: todayIso },
      { id: 'BAG-003', noKantong: 'KTG-O003', golDarah: 'O', rhesus: 'Positif (+)', komponen: 'WB', volumeMl: 350, tglSadap: addDaysIso(todayIso, -12), tglKadaluarsa: addDaysIso(todayIso, 22), asalUtd: 'UTD PMI Kabupaten Karawang', statusKantong: 'Tersedia', restockId: 'RST-001', updatedAt: todayIso },
      { id: 'BAG-004', noKantong: 'KTG-O004', golDarah: 'O', rhesus: 'Negatif (-)', komponen: 'PRC', volumeMl: 250, tglSadap: addDaysIso(todayIso, -10), tglKadaluarsa: addDaysIso(todayIso, 24), asalUtd: 'UTD PMI Kabupaten Karawang', statusKantong: 'Tersedia', restockId: 'RST-001', updatedAt: todayIso },
      { id: 'BAG-005', noKantong: 'KTG-O005', golDarah: 'O', rhesus: 'Positif (+)', komponen: 'FFP', volumeMl: 200, tglSadap: addDaysIso(todayIso, -10), tglKadaluarsa: addDaysIso(todayIso, 180), asalUtd: 'UTD PMI Kabupaten Karawang', statusKantong: 'Tersedia', restockId: 'RST-001', updatedAt: todayIso },
      { id: 'BAG-006', noKantong: 'KTG-O006', golDarah: 'O', rhesus: 'Positif (+)', komponen: 'PRC', volumeMl: 250, tglSadap: addDaysIso(todayIso, -20), tglKadaluarsa: addDaysIso(todayIso, 12), asalUtd: 'UTD PMI Kabupaten Karawang', statusKantong: 'Terpakai', restockId: 'RST-001', requestId: 'PRM-001', updatedAt: todayIso },
      { id: 'BAG-007', noKantong: 'KTG-A001', golDarah: 'A', rhesus: 'Positif (+)', komponen: 'PRC', volumeMl: 250, tglSadap: addDaysIso(todayIso, -22), tglKadaluarsa: addDaysIso(todayIso, 5), asalUtd: 'UTD PMI Kabupaten Karawang', statusKantong: 'Tersedia', restockId: 'RST-002', updatedAt: todayIso },
      { id: 'BAG-008', noKantong: 'KTG-A002', golDarah: 'A', rhesus: 'Positif (+)', komponen: 'PRC', volumeMl: 250, tglSadap: addDaysIso(todayIso, -7), tglKadaluarsa: addDaysIso(todayIso, 26), asalUtd: 'UTD PMI Kabupaten Karawang', statusKantong: 'Tersedia', restockId: 'RST-002', updatedAt: todayIso },
      { id: 'BAG-009', noKantong: 'KTG-A003', golDarah: 'A', rhesus: 'Positif (+)', komponen: 'WB', volumeMl: 350, tglSadap: addDaysIso(todayIso, -7), tglKadaluarsa: addDaysIso(todayIso, 26), asalUtd: 'UTD PMI Kabupaten Karawang', statusKantong: 'Tersedia', restockId: 'RST-002', updatedAt: todayIso },
      { id: 'BAG-010', noKantong: 'KTG-A004', golDarah: 'A', rhesus: 'Positif (+)', komponen: 'TC', volumeMl: 60, tglSadap: addDaysIso(todayIso, -2), tglKadaluarsa: addDaysIso(todayIso, 3), asalUtd: 'UTD PMI Kabupaten Karawang', statusKantong: 'Tersedia', restockId: 'RST-002', updatedAt: todayIso },
      { id: 'BAG-011', noKantong: 'KTG-B001', golDarah: 'B', rhesus: 'Positif (+)', komponen: 'PRC', volumeMl: 250, tglSadap: addDaysIso(todayIso, -14), tglKadaluarsa: addDaysIso(todayIso, 19), asalUtd: 'UTD PMI Kabupaten Karawang', statusKantong: 'Tersedia', restockId: 'RST-002', updatedAt: todayIso },
      { id: 'BAG-012', noKantong: 'KTG-B002', golDarah: 'B', rhesus: 'Positif (+)', komponen: 'WB', volumeMl: 350, tglSadap: addDaysIso(todayIso, -14), tglKadaluarsa: addDaysIso(todayIso, 19), asalUtd: 'UTD PMI Kabupaten Karawang', statusKantong: 'Tersedia', restockId: 'RST-002', updatedAt: todayIso },
      { id: 'BAG-013', noKantong: 'KTG-B003', golDarah: 'B', rhesus: 'Positif (+)', komponen: 'FFP', volumeMl: 200, tglSadap: addDaysIso(todayIso, -14), tglKadaluarsa: addDaysIso(todayIso, 210), asalUtd: 'UTD PMI Kabupaten Karawang', statusKantong: 'Tersedia', restockId: 'RST-002', updatedAt: todayIso },
      { id: 'BAG-014', noKantong: 'KTG-AB01', golDarah: 'AB', rhesus: 'Positif (+)', komponen: 'PRC', volumeMl: 250, tglSadap: addDaysIso(todayIso, -8), tglKadaluarsa: addDaysIso(todayIso, 25), asalUtd: 'UTD PMI Kabupaten Bekasi', statusKantong: 'Tersedia', restockId: 'RST-002', updatedAt: todayIso },
      { id: 'BAG-015', noKantong: 'KTG-AB02', golDarah: 'AB', rhesus: 'Positif (+)', komponen: 'TC', volumeMl: 60, tglSadap: addDaysIso(todayIso, -1), tglKadaluarsa: addDaysIso(todayIso, 4), asalUtd: 'UTD PMI Kabupaten Bekasi', statusKantong: 'Tersedia', restockId: 'RST-002', updatedAt: todayIso },
    ],
    requests: [
      {
        id: 'PRM-001',
        tglPermintaan: todayIso,
        noRm: 'RM-2026-00142',
        namaPasien: 'Ny. Ratna Sari Dewi',
        jenisKelamin: 'Perempuan',
        golDarah: 'O',
        rhesus: 'Positif (+)',
        komponen: 'PRC',
        jumlahKantong: 1,
        ruangan: 'Ruang PONEK / VK Bersalin',
        dokterPengirim: 'dr. Yandi Jayaprana, Sp.OG',
        diagnosa: 'Perdarahan Post Partum (HPP) ec Atonia Uteri',
        indikasiTransfusi: 'Hb 6.8 g/dL, Syok Hipovolemik',
        hbPasien: '6.8',
        petugasPemeriksa: 'Budi Purnomo',
        hasilCrossmatch: 'Mayor (-) Minor (-) Auto Control (-) -> Kompatibel',
        kantongDiberikan: 'KTG-O006',
        status: 'Terpenuhi',
        tglSelesai: nowIso,
        createdAt: nowIso,
        updatedAt: nowIso,
      },
      {
        id: 'PRM-002',
        tglPermintaan: todayIso,
        noRm: 'RM-2026-00189',
        namaPasien: 'Tn. Suhendar Atmaja',
        jenisKelamin: 'Laki-laki',
        golDarah: 'A',
        rhesus: 'Positif (+)',
        komponen: 'PRC',
        jumlahKantong: 2,
        ruangan: 'Instalasi Gawat Darurat (IGD)',
        dokterPengirim: 'dr. Ryan Tresna Putra, Sp.PD',
        diagnosa: 'Anemia Gravis ec Melena / Perdarahan Saluran Cerna',
        indikasiTransfusi: 'Anemia Gravis Hb 5.4 g/dL',
        hbPasien: '5.4',
        petugasPemeriksa: 'Detia Eka Putri, A.Md.Kes',
        hasilCrossmatch: 'Mayor (-) Minor (-) -> Kompatibel',
        kantongDiberikan: '',
        status: 'Siap Diambil',
        createdAt: nowIso,
        updatedAt: nowIso,
      },
      {
        id: 'PRM-003',
        tglPermintaan: todayIso,
        noRm: 'RM-2026-00205',
        namaPasien: 'Ny. Fitriani Kusuma',
        jenisKelamin: 'Perempuan',
        golDarah: 'B',
        rhesus: 'Positif (+)',
        komponen: 'PRC',
        jumlahKantong: 1,
        ruangan: 'Instalasi Bedah Sentral (Kamar Operasi)',
        dokterPengirim: 'dr. Pasca Alfajra, Sp.OG',
        diagnosa: 'Kista Ovarium Permagna Pro Laparotomi',
        indikasiTransfusi: 'Persiapan Operasi Laparotomi',
        hbPasien: '9.2',
        petugasPemeriksa: 'Sultan Rahmat Kurniawan, A.Md.Kes',
        hasilCrossmatch: 'Sedang Proses Inkubasi',
        kantongDiberikan: '',
        status: 'Pemeriksaan Crossmatch',
        createdAt: nowIso,
        updatedAt: nowIso,
      },
    ],
  };
}

export function hashPassword(password: string, existingSalt?: string): { hash: string; salt: string } {
  const salt = existingSalt || crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return { hash, salt };
}

export function verifyPassword(password: string, salt: string, expectedHash: string): boolean {
  const computed = crypto.scryptSync(password, salt, 64);
  const expected = Buffer.from(expectedHash, 'hex');
  if (computed.length !== expected.length) return false;
  return crypto.timingSafeEqual(computed, expected);
}

// Deterministic pseudo-random generator for crisp, realistic initial seed data
function createRng(seed = 20261218) {
  let s = seed;
  return () => {
    s = (s * 1664525 + 1013904223) % 4294967296;
    return s / 4294967296;
  };
}

const SAMPLE_PATIENT_NAMES = [
  ['H. Dedi Supriyadi', 'Laki-laki', '1961-04-12'],
  ['Ny. Kartini', 'Perempuan', '1957-11-18'],
  ['Agus Salim', 'Laki-laki', '1982-08-03'],
  ['Siti Aminah', 'Perempuan', '1991-02-24'],
  ['M. Iqbal Fauzi', 'Laki-laki', '2022-06-15'],
  ['Nayla Putri', 'Perempuan', '2014-09-09'],
  ['Budi Hartono', 'Laki-laki', '1975-05-20'],
  ['Sri Mulyani', 'Perempuan', '1968-12-01'],
  ['Rizal Maulana', 'Laki-laki', '1998-03-14'],
  ['Dewi Sartika', 'Perempuan', '1989-07-27'],
  ['H. Asep Sunandar', 'Laki-laki', '1954-10-08'],
  ['Rani Rahmawati', 'Perempuan', '2001-01-19'],
  ['Dadan Kurnia', 'Laki-laki', '1979-11-30'],
  ['Fitriani Zahra', 'Perempuan', '2023-04-05'],
  ['Tatang Sutarman', 'Laki-laki', '1964-06-22'],
  ['Yuni Shara', 'Perempuan', '1985-08-17'],
  ['Hendra Gunawan', 'Laki-laki', '1993-09-11'],
  ['Lilis Suryani', 'Perempuan', '1971-03-29'],
  ['Raka Aditya', 'Laki-laki', '2016-12-10'],
  ['Neng Euis', 'Perempuan', '1995-05-03'],
] as const;

export function createInitialSeedState(): PersistedState {
  const rng = createRng(42026);
  const now = new Date();
  const currentYear = now.getFullYear();
  const currentMonth = now.getMonth() + 1;

  const makeUser = (
    id: string,
    username: string,
    namaLengkap: string,
    jabatan: string,
    role: UserProfile['role'],
    unitCode: UnitCode | 'ALL',
    seedPass: string,
    ranapZone?: UserProfile['ranapZone']
  ): StoredUser => {
    const { hash, salt } = hashPassword(seedPass);
    return {
      id,
      username,
      namaLengkap,
      jabatan,
      role,
      unitCode,
      ranapZone: ranapZone ?? null,
      statusAktif: true,
      passwordHash: hash,
      passwordSalt: salt,
    };
  };

  // Users use env override if provided; otherwise demo password matches unit+'2026' (easy for admin to change/claim)
  const adminPass = process.env.DEMO_ADMIN_PASSCODE?.trim() || 'rsud2026';

  const users: StoredUser[] = [
    makeUser('USR-001', 'manajemen', 'dr. Hendra Wijaya, Sp.Rad', 'Kabid Pelayanan Medis', 'MANAJEMEN', 'ALL', adminPass),
    makeUser('USR-002', 'admin', 'Tim IT & Yanmed RSUD', 'Super Administrator SIMRS', 'SUPER_ADMIN', 'ALL', adminPass),
    makeUser('USR-003', 'radiologi', 'Ahmad Fauzi, A.Md.Rad', 'Kepala Unit Radiologi', 'KEPALA_UNIT', 'RAD', 'rad2026'),
    makeUser('USR-004', 'rad1', 'Siti Nurhaliza, A.Md.Rad', 'Radiografer Pelaksana', 'STAF_UNIT', 'RAD', 'rad2026'),
    makeUser('USR-005', 'lab', 'Dina Mariani, A.Md.AK', 'Koordinator Laboratorium', 'KEPALA_UNIT', 'LAB', 'lab2026'),
    makeUser('USR-006', 'farmasi', 'apt. Rina Wulandari, S.Farm', 'Kepala Instalasi Farmasi', 'KEPALA_UNIT', 'FAR', 'far2026'),
    makeUser('USR-007', 'igd', 'dr. Dimas Pratama', 'Koordinator IGD 24 Jam', 'KEPALA_UNIT', 'IGD', 'igd2026'),
    makeUser('USR-008', 'ranap', 'Ns. Desi Ratnasari, S.Kep', 'Kepala Unit Rawat Inap', 'KEPALA_UNIT', 'RI', 'ranap2026', null),
    makeUser('USR-009', 'rajal', 'Ns. Mega Utami, S.Kep', 'Koordinator Rawat Jalan', 'KEPALA_UNIT', 'RJ', 'rajal2026'),
    makeUser('USR-010', 'icu', 'Ns. Wahyu Hidayat, S.Kep', 'Koordinator ICU/PICU/NICU', 'KEPALA_UNIT', 'ICU', 'icu2026'),
    makeUser('USR-011', 'ibs', 'Ns. Heri Susanto, S.Kep', 'Koordinator Kamar Operasi (IBS)', 'KEPALA_UNIT', 'IBS', 'ibs2026'),
    makeUser('USR-012', 'vk', 'Bd. Siti Aminah, S.Tr.Keb', 'Koordinator VK / Kebidanan', 'KEPALA_UNIT', 'VK', 'vk2026'),
    makeUser('USR-013', 'gizi', 'Fitria Lestari, S.Gz', 'Koordinator Gizi', 'KEPALA_UNIT', 'GIZ', 'gizi2026'),
    makeUser('USR-014', 'rehab', 'Arif Rahman, Ftr', 'Koordinator Rehab Medik', 'KEPALA_UNIT', 'REH', 'rehab2026'),
    makeUser('USR-015', 'bdrs', 'Budi Purnomo', 'Koordinator Teknis Bank Darah (BDRS)', 'KEPALA_UNIT', 'BDR', 'bdrs2026'),
    makeUser('USR-016', 'rm', 'Indra Gunawan, A.Md.RMIK', 'Koordinator Rekam Medis', 'KEPALA_UNIT', 'RM', 'rm2026'),
    makeUser('USR-017', 'cssd', 'Supriadi, A.Md.Kep', 'Koordinator CSSD', 'KEPALA_UNIT', 'CSSD', 'cssd2026'),
    makeUser('USR-018', 'jenazah', 'M. Ridwan, S.Kom', 'Koordinator Pemulasaraan Jenazah', 'KEPALA_UNIT', 'PJZ', 'pjz2026'),
    makeUser('USR-019', 'koord_fatmawati', 'Koordinator Zona Fatmawati', 'Koordinator Zona Fatmawati (Lt. 3 · KIA)', 'STAF_UNIT', 'RI', 'ranap2026', 'Z01'),
    makeUser('USR-020', 'koord_soekarni', 'Koordinator Zona Soekarni', 'Koordinator Zona Soekarni (Lt. 4 · Dewasa Laki-laki)', 'STAF_UNIT', 'RI', 'ranap2026', 'Z02'),
    makeUser('USR-021', 'koord_syahrir', 'Koordinator Zona Sutan Syahrir', 'Koordinator Zona Sutan Syahrir (Lt. 5 · Anak)', 'STAF_UNIT', 'RI', 'ranap2026', 'Z03'),
    makeUser('USR-022', 'koord_soekarno', 'Koordinator Zona Soekarno', 'Koordinator Zona Soekarno (Lt. 6 · VVIP/VIP/Kelas 1)', 'STAF_UNIT', 'RI', 'ranap2026', 'Z04'),
    makeUser('USR-023', 'koord_hatta', 'Koordinator Zona M. Hatta', 'Koordinator Zona M. Hatta (Lt. 5 · Dewasa Perempuan)', 'STAF_UNIT', 'RI', 'ranap2026', 'Z05'),
    makeUser('USR-024', 'bidan_ponek', 'Bd. Dewi Lestari, S.Tr.Keb', 'Bidan Koordinator PONEK', 'STAF_UNIT', 'VK', 'vk2026', null),
  ];

  const master: MasterDataBundle = {
    pemeriksaan: buildAllUnitExams(),
    dokterList: [...DEFAULT_DOCTORS],
    staffList: buildAllUnitStaff(),
    modalitasList: [
      { kode: 'MOD-01', nama: 'Digital Radiografi X-Ray', ruangan: 'Ruang DR-01 (Instalasi Radiologi)', unitCode: 'RAD', statusAktif: true },
      { kode: 'MOD-02', nama: 'CT-Scan (Somato)', ruangan: 'Ruang CT-Scan Lt. 1', unitCode: 'RAD', statusAktif: true },
      { kode: 'MOD-03', nama: 'USG 2D', ruangan: 'Ruang USG-01', unitCode: 'RAD', statusAktif: true },
      { kode: 'MOD-04', nama: 'USG 3D', ruangan: 'Ruang USG-02 (Obgyn / 3D-4D)', unitCode: 'RAD', statusAktif: true },
      { kode: 'MOD-05', nama: 'Portable X-Ray', ruangan: 'Mobile Unit IGD / ICU / PICU / NICU', unitCode: 'RAD', statusAktif: true },
      ...buildInpatientModalities(),
    ],
    asalPasien: [...ASAL_PASIEN_DEFAULT],
    jaminan: [...JAMINAN_DEFAULT],
    ukuranFilm: [...UKURAN_FILM_DEFAULT],
    alasanReject: [...ALASAN_REJECT_DEFAULT],
  };

  const targets = buildDefaultTargets();
  const records: ServiceRecord[] = [];
  const shifts: ShiftCode[] = ['SIF 1', 'SIF 2', 'SIF 3'];

  const pad = (n: number, len = 2) => String(n).padStart(len, '0');

  let seqByUnit: Record<string, number> = {};
  const nextId = (unitCode: UnitCode) => {
    seqByUnit[unitCode] = (seqByUnit[unitCode] || 0) + 1;
    return `${unitCode}-${currentYear}-${pad(seqByUnit[unitCode], 5)}`;
  };

  // Seed 12 months of rich Radiology data (for full 12-month analytics & quality charts)
  for (let m = 1; m <= 12; m++) {
    const count = m === currentMonth ? 18 : 10 + Math.floor(rng() * 8);
    const maxDay = m === currentMonth ? Math.min(28, now.getDate()) : 27;
    for (let i = 0; i < count; i++) {
      const day = Math.max(1, 1 + Math.floor(rng() * maxDay));
      const isoDate = `${currentYear}-${pad(m)}-${pad(day)}`;
      const pat = SAMPLE_PATIENT_NAMES[Math.floor(rng() * SAMPLE_PATIENT_NAMES.length)];
      const sif = shifts[Math.floor(rng() * (rng() > 0.72 ? 3 : 2))];
      const age = calculateAge(pat[2], isoDate);
      // 45% thorax for strong quality chart visibility
      const pickExam =
        rng() < 0.45
          ? RADIOLOGY_146_EXAMS.filter((e) => e[2])[Math.floor(rng() * 12)]
          : RADIOLOGY_146_EXAMS[Math.floor(rng() * RADIOLOGY_146_EXAMS.length)];
      const doc = DEFAULT_DOCTORS[Math.floor(rng() * DEFAULT_DOCTORS.length)];
      const rad = master.staffList.filter((s) => s.unitCode === 'RAD')[
        Math.floor(rng() * 7)
      ];
      const asal = ASAL_PASIEN_DEFAULT[Math.floor(rng() * (rng() < 0.7 ? 4 : ASAL_PASIEN_DEFAULT.length))];
      const jaminan =
        rng() < 0.62
          ? 'BPJS Kesehatan'
          : JAMINAN_DEFAULT[Math.floor(rng() * JAMINAN_DEFAULT.length)];

      const startHour = sif === 'SIF 1' ? 7 + Math.floor(rng() * 6) : sif === 'SIF 2' ? 14 + Math.floor(rng() * 6) : 22 + Math.floor(rng() * 2);
      const startMin = Math.floor(rng() * 59);
      const waktuDaftar = `${pad(startHour % 24)}:${pad(startMin)}`;
      const fotoMinTotal = startHour * 60 + startMin + 10 + Math.floor(rng() * 20);
      const waktuFotoSelesai = `${pad(Math.floor(fotoMinTotal / 60) % 24)}:${pad(fotoMinTotal % 60)}`;

      const isPending = m === currentMonth && i >= count - 3;
      // Inject slight SLA variance in certain months so EVALUASI & TERCAPAI both show clearly
      const forceSlow = m === 4 || m === 9 ? rng() < 0.35 : rng() < 0.12;
      const ekspDelta = forceSlow ? 190 + Math.floor(rng() * 75) : 45 + Math.floor(rng() * 110);
      const ekspMinTotal = startHour * 60 + startMin + ekspDelta;
      const waktuEkspertise = isPending
        ? ''
        : `${pad(Math.floor(ekspMinTotal / 60) % 24)}:${pad(ekspMinTotal % 60)}`;
      const durasi = calculateWaitDuration(waktuDaftar, waktuEkspertise);
      const statusWT = evaluateWaitStatus('RAD', pickExam[2], waktuEkspertise, durasi, targets.thoraxMaxMinutes);

      const isFilm = rng() < 0.4;
      const isReject = isFilm && rng() < (m === 7 ? 0.15 : 0.04);
      const statusFilm: ServiceRecord['statusFilm'] = isReject
        ? 'Reject'
        : isFilm
          ? 'Baik'
          : 'Tanpa Film (Digital)';

      records.push({
        id: nextId('RAD'),
        unitCode: 'RAD',
        timestampInput: `${pad(day)}/${pad(m)}/${currentYear} ${waktuDaftar} WIB`,
        tanggalMasuk: isoDate,
        periodeBulan: `${currentYear}-${pad(m)}`,
        periodeTriwulan: getQuarter(m),
        tahun: currentYear,
        sif,
        petugas: rad.nama,
        dpjp: doc.nama,
        noRm: `00-24-${pad(10 + Math.floor(rng() * 88))}-${pad(10 + Math.floor(rng() * 88))}`,
        namaPasien: pat[0],
        asalPasien: asal,
        jenisKelamin: pat[1],
        tanggalLahir: pat[2],
        usiaThn: age.thn,
        usiaBln: age.bln,
        usiaHari: age.hari,
        kategoriUsia: age.kategori,
        jenisJaminan: jaminan,
        modalitas: pickExam[1],
        jenisPemeriksaan: pickExam[0],
        prioritas: asal === 'IGD' || asal === 'ICU' ? (rng() < 0.35 ? 'Kritis' : 'Cito') : 'Normal',
        isThorax: pickExam[2],
        jumlahEkspose: isReject ? 2 : 1,
        dosisMgy: Number((0.28 + rng() * 0.45).toFixed(2)),
        statusFilm,
        ukuranFilm: statusFilm === 'Tanpa Film (Digital)' ? 'Tidak Cetak' : UKURAN_FILM_DEFAULT[1 + Math.floor(rng() * 3)],
        jmlFilmTerpakai: statusFilm === 'Tanpa Film (Digital)' ? 0 : 1,
        jmlFilmDitolak: isReject ? 1 : 0,
        alasanReject: isReject ? ALASAN_REJECT_DEFAULT[Math.floor(rng() * ALASAN_REJECT_DEFAULT.length)] : '',
        waktuDaftar,
        waktuFotoSelesai,
        waktuEkspertise,
        durasiMenit: durasi,
        statusWaktuTunggu: statusWT,
        catatanKlinis: pickExam[2] ? 'Evaluasi paru & kardiomegali' : 'Evaluasi klinis sesuai permintaan DPJP',
      });
    }
  }

  // Seed realistic records across all 14 other units (current & recent months)
  HOSPITAL_UNITS.filter((u) => u.code !== 'RAD').forEach((unit) => {
    const unitStaff = master.staffList.filter((s) => s.unitCode === unit.code);
    for (let mOffset = 0; mOffset < 4; mOffset++) {
      let m = currentMonth - mOffset;
      let y = currentYear;
      if (m <= 0) {
        m += 12;
        y -= 1;
      }
      const n = mOffset === 0 ? 10 : 6;
      for (let i = 0; i < n; i++) {
        const day = Math.max(1, 1 + Math.floor(rng() * (mOffset === 0 ? Math.min(28, now.getDate()) : 27)));
        const isoDate = `${y}-${pad(m)}-${pad(day)}`;
        const pat = SAMPLE_PATIENT_NAMES[Math.floor(rng() * SAMPLE_PATIENT_NAMES.length)];
        const age = calculateAge(pat[2], isoDate);
        const sif = shifts[Math.floor(rng() * 3)];
        const doc = DEFAULT_DOCTORS[Math.floor(rng() * DEFAULT_DOCTORS.length)];
        const stf = unitStaff[Math.floor(rng() * Math.max(1, unitStaff.length))];
        const exam = unit.examCatalog[Math.floor(rng() * unit.examCatalog.length)];
        const loc = unit.defaultLocations[Math.floor(rng() * unit.defaultLocations.length)];
        const asal = ASAL_PASIEN_DEFAULT[Math.floor(rng() * 5)];
        const jaminan = rng() < 0.68 ? 'BPJS Kesehatan' : JAMINAN_DEFAULT[Math.floor(rng() * JAMINAN_DEFAULT.length)];
        const prioritas: ServiceRecord['prioritas'] =
          unit.code === 'IGD' || unit.code === 'ICU' || unit.code === 'IBS' || unit.code === 'VK'
            ? rng() < 0.3 ? 'Kritis' : 'Cito'
            : rng() < 0.15 ? 'Cito' : 'Normal';

        const startH = sif === 'SIF 1' ? 7 + Math.floor(rng() * 6) : sif === 'SIF 2' ? 14 + Math.floor(rng() * 6) : 21 + Math.floor(rng() * 3);
        const startM = Math.floor(rng() * 58);
        const waktuDaftar = `${pad(startH % 24)}:${pad(startM)}`;
        const isPending = mOffset === 0 && i >= n - 2;
        const slowChance = unit.code === 'FAR' || unit.code === 'LAB' ? 0.24 : 0.11;
        const durDelta = rng() < slowChance
          ? unit.slaMaxMinutes + 12 + Math.floor(rng() * 35)
          : Math.max(2, Math.floor(unit.slaMaxMinutes * (0.35 + rng() * 0.55)));
        const endTotal = startH * 60 + startM + durDelta;
        const waktuEkspertise = isPending ? '' : `${pad(Math.floor(endTotal / 60) % 24)}:${pad(endTotal % 60)}`;
        const durasi = calculateWaitDuration(waktuDaftar, waktuEkspertise);
        const statusWT = evaluateWaitStatus(unit.code, false, waktuEkspertise, durasi, unit.slaMaxMinutes);

        records.push({
          id: nextId(unit.code),
          unitCode: unit.code,
          timestampInput: `${pad(day)}/${pad(m)}/${y} ${waktuDaftar} WIB`,
          tanggalMasuk: isoDate,
          periodeBulan: `${y}-${pad(m)}`,
          periodeTriwulan: getQuarter(m),
          tahun: y,
          sif,
          petugas: stf?.nama || unit.defaultStaff[0],
          dpjp: doc.nama,
          noRm: `00-24-${pad(10 + Math.floor(rng() * 88))}-${pad(10 + Math.floor(rng() * 88))}`,
          namaPasien: pat[0],
          asalPasien: asal,
          jenisKelamin: pat[1],
          tanggalLahir: pat[2],
          usiaThn: age.thn,
          usiaBln: age.bln,
          usiaHari: age.hari,
          kategoriUsia: age.kategori,
          jenisJaminan: jaminan,
          modalitas: loc,
          jenisPemeriksaan: exam,
          prioritas,
          isThorax: false,
          jumlahEkspose: 1,
          dosisMgy: 0,
          statusFilm: 'Tanpa Film (Digital)',
          ukuranFilm: 'Tidak Cetak',
          jmlFilmTerpakai: 0,
          jmlFilmDitolak: 0,
          alasanReject: '',
          waktuDaftar,
          waktuFotoSelesai: waktuDaftar,
          waktuEkspertise,
          durasiMenit: durasi,
          statusWaktuTunggu: statusWT,
          catatanKlinis: `Pelayanan ${unit.shortName} · ${exam}`,
          nilaiTambahan: prioritas === 'Kritis' ? 'Prioritas tinggi - pantau DPJP' : 'Sesuai SOP unit',
        });
      }
    }
  });

  // Sort newest first
  records.sort((a, b) => (a.tanggalMasuk < b.tanggalMasuk ? 1 : a.tanggalMasuk > b.tanggalMasuk ? -1 : a.id < b.id ? 1 : -1));

  const nowWib = formatIndoDateTime(now.toISOString());
  const referrals: CrossUnitReferral[] = [
    {
      id: 'RJK-2026-0001',
      createdAt: nowWib,
      fromUnit: 'IGD',
      toUnit: 'RAD',
      noRm: '00-24-88-11',
      namaPasien: 'H. Dedi Supriyadi',
      dpjp: 'dr. Hendra Wijaya, Sp.Rad',
      prioritas: 'Kritis',
      tindakanDiminta: 'Portable Thorax IGD',
      catatanKlinis: 'Sesak berat, SpO2 89% on NRM, curiga efusi pleura bilateral',
      status: 'Menunggu',
      createdBy: 'dr. Dimas Pratama',
      updatedAt: nowWib,
    },
    {
      id: 'RJK-2026-0002',
      createdAt: nowWib,
      fromUnit: 'VK',
      toUnit: 'BDR',
      noRm: '00-24-89-42',
      namaPasien: 'Ny. Kartini',
      dpjp: 'dr. Yandi Jayaprana, Sp.OG',
      prioritas: 'Cito',
      tindakanDiminta: 'Permintaan PRC (Packed Red Cell) 2 Kolf',
      catatanKlinis: 'Persiapan SC Cito, Hb 8.1 g/dL, Gol O Rh+',
      status: 'Diproses',
      createdBy: 'Bd. Siti Aminah, S.Tr.Keb',
      updatedAt: nowWib,
    },
    {
      id: 'RJK-2026-0003',
      createdAt: nowWib,
      fromUnit: 'RI',
      toUnit: 'LAB',
      noRm: '00-24-87-54',
      namaPasien: 'Budi Hartono',
      dpjp: 'dr. Rury Maharani Adna, Sp.PD',
      prioritas: 'Cito',
      tindakanDiminta: 'Elektrolit (Na, K, Cl) & Troponin I',
      catatanKlinis: 'Nyeri dada atipikal di Ruang Melati Bed 04',
      status: 'Menunggu',
      createdBy: 'Ns. Desi Ratnasari, S.Kep',
      updatedAt: nowWib,
    },
    {
      id: 'RJK-2026-0004',
      createdAt: nowWib,
      fromUnit: 'IBS',
      toUnit: 'CSSD',
      noRm: '00-24-86-19',
      namaPasien: 'Siti Aminah',
      dpjp: 'dr. Ditto Rudifar Pribadi, Sp.B',
      prioritas: 'Normal',
      tindakanDiminta: 'Sterilisasi Set Bedah Mayor (Autoclave)',
      catatanKlinis: 'Set OK-1 pasca operasi laparatomi, butuh siap shift sore',
      status: 'Diproses',
      createdBy: 'Ns. Heri Susanto, S.Kep',
      updatedAt: nowWib,
    },
  ];

  const notifications: NotificationItem[] = [
    {
      id: 'NTF-0001',
      createdAt: nowWib,
      title: 'Rujukan Kritis: IGD → Radiologi',
      message: 'Permintaan Portable Thorax IGD (No. RM 00-24-88-11) membutuhkan tindakan dan ekspertise segera.',
      severity: 'critical',
      category: 'rujukan',
      targetUnit: 'RAD',
      actorName: 'dr. Dimas Pratama',
      readBy: [],
      relatedId: 'RJK-2026-0001',
    },
    {
      id: 'NTF-0002',
      createdAt: nowWib,
      title: 'Permintaan Darah Cito: VK → BDRS',
      message: '2 kolf PRC untuk persiapan SC Cito sedang dalam proses crossmatch di Bank Darah.',
      severity: 'warning',
      category: 'rujukan',
      targetUnit: 'BDR',
      actorName: 'Bd. Siti Aminah, S.Tr.Keb',
      readBy: [],
      relatedId: 'RJK-2026-0002',
    },
    {
      id: 'NTF-0003',
      createdAt: nowWib,
      title: 'Evaluasi SLA Farmasi & Laboratorium',
      message: 'Beberapa transaksi resep/sampel Cito mendekati batas waktu tunggu. Tinjau antrean unit atau jalankan Deteksi Anomali AI.',
      severity: 'info',
      category: 'sla',
      targetUnit: 'ALL',
      actorName: 'Sistem Pemantauan Mutu',
      readBy: [],
    },
  ];

  const auditLogs: AuditLogItem[] = [
    {
      id: 'AUD-0001',
      timestamp: nowWib,
      action: 'INSERT',
      entity: 'cross_unit_referrals',
      entityId: 'RJK-2026-0001',
      unitCode: 'IGD',
      actorUsername: 'igd',
      actorName: 'dr. Dimas Pratama',
      actorRole: 'KEPALA_UNIT',
      summary: 'Membuat rujukan kritis Portable Thorax IGD ke Unit Radiologi',
      oldData: null,
      newData: { fromUnit: 'IGD', toUnit: 'RAD', prioritas: 'Kritis', tindakanDiminta: 'Portable Thorax IGD' },
    },
    {
      id: 'AUD-0002',
      timestamp: nowWib,
      action: 'UPDATE',
      entity: 'cross_unit_referrals',
      entityId: 'RJK-2026-0002',
      unitCode: 'BDR',
      actorUsername: 'bdrs',
      actorName: 'Eko Prasetyo, A.Md.AK',
      actorRole: 'KEPALA_UNIT',
      summary: 'Memperbarui status permintaan darah PRC 2 kolf dari Menunggu menjadi Diproses',
      oldData: { status: 'Menunggu' },
      newData: { status: 'Diproses' },
    },
  ];

  const reportLogs: ReportLogItem[] = [
    {
      id: 'LAP-20261201-0900',
      timestamp: `01/${pad(currentMonth)}/${currentYear} 09:00 WIB`,
      format: 'PDF',
      unitScope: 'RAD',
      periodeTipe: 'Bulanan',
      periodeLabel: `Bulan ${currentYear}-${pad(Math.max(1, currentMonth - 1))}`,
      totalPasien: records.filter((r) => r.unitCode === 'RAD').length,
      capaianMutu: 84.5,
      angkaReject: 1.4,
      pembuat: 'Ahmad Fauzi, A.Md.Rad',
    },
  ];

  return {
    users,
    rolePermissions: structuredClone(DEFAULT_ROLE_PERMISSIONS),
    master,
    targets,
    records,
    referrals,
    notifications,
    auditLogs,
    reportLogs,
    bdrs: createInitialBdrsSeed(),
    ranap: createInitialRanapSeed(),
    igd: createInitialIgdSeed(),
    rm: createInitialRmSeed(),
  };
}
