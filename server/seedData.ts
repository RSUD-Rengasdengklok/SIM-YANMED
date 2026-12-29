import crypto from 'crypto';
import {
  AuditLogItem,
  BdrsBootstrapBundle,
  CrossUnitReferral,
  IgdBed,
  IgdPatient,
  IgdStaff,
  IpiBed,
  IpiEpisode,
  IpiLogRecord,
  IpiRefItem,
  IpiSkpLog,
  MasterDataBundle,
  NotificationItem,
  QualityTargets,
  RanapBootstrapBundle,
  ReportLogItem,
  RmClaimInap,
  RmClaimJalan,
  RmClaimPending,
  RmDataLock,
  RolePermissionsMap,
  ServiceRecord,
  UnitCode,
  UserProfile,
} from '../src/shared/types.ts';
import {
  createDefaultIgdStaff,
  DEFAULT_IGD_BEDS,
} from '../src/shared/igd.ts';
import {
  buildInitialRanapBeds,
  DEFAULT_RANAP_REFERENCES,
  DEFAULT_RANAP_SETTINGS,
} from '../src/shared/ranap.ts';
import {
  DEFAULT_BDRS_COMPONENTS,
  DEFAULT_BDRS_SETTINGS,
  DEFAULT_BDRS_UTD_SOURCES,
} from '../src/shared/bdrs.ts';
import {
  ALASAN_REJECT_DEFAULT,
  ASAL_PASIEN_DEFAULT,
  buildAllUnitExams,
  buildAllUnitStaff,
  buildDefaultTargets,
  DEFAULT_DOCTORS,
  DEFAULT_ROLE_PERMISSIONS,
  JAMINAN_DEFAULT,
  UKURAN_FILM_DEFAULT,
} from '../src/shared/unitsData.ts';
import { buildInpatientModalities } from '../src/shared/inpatientRooms.ts';
import {
  IPI_DEFAULT_BEDS,
  IPI_DEFAULT_REFERENCES,
} from '../src/shared/ipi.ts';
import type { PmkpStateBundle } from '../src/shared/pmkp.ts';
import { createInitialPmkpSeed } from '../src/shared/pmkpSeed.ts';
import type { RajalStateBundle } from '../src/shared/types.ts';
import { createInitialRajalSeed } from '../src/shared/rajalSeed.ts';
import type { IbsStateBundle } from '../src/shared/ibs.ts';
import { createInitialIbsSeed } from '../src/shared/ibsSeed.ts';
import type { LabNuhaArchiveBundle, LabStateBundle } from '../src/shared/lab.ts';
import { createInitialLabNuhaSeed, createInitialLabSeed } from '../src/shared/labSeed.ts';
import type { PonekStateBundle } from '../src/shared/ponek.ts';
import { createInitialPonekSeed } from '../src/shared/ponekSeed.ts';

export {
  createInitialPmkpSeed,
  createInitialRajalSeed,
  createInitialIbsSeed,
  createInitialLabSeed,
  createInitialLabNuhaSeed,
  createInitialPonekSeed,
};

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

export interface IpiStateBundle {
  beds: IpiBed[];
  episodes: IpiEpisode[];
  skpLogs: IpiSkpLog[];
  logs: IpiLogRecord[];
  references: IpiRefItem[];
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
  ipi?: IpiStateBundle;
  pmkp?: PmkpStateBundle;
  rajal?: RajalStateBundle;
  ibs?: IbsStateBundle;
  lab?: LabStateBundle;
  labNuha?: LabNuhaArchiveBundle;
  ponek?: PonekStateBundle;
}

export function createInitialIgdSeed(): IgdStateBundle {
  return {
    beds: DEFAULT_IGD_BEDS.map((b) => ({ ...b })),
    staff: createDefaultIgdStaff(),
    patients: [],
  };
}

export function createInitialRmSeed(): RmStateBundle {
  return {
    inap: [],
    jalan: [],
    pending: [],
    locks: [],
  };
}

export function createInitialRanapSeed(): RanapBootstrapBundle {
  const nowIso = new Date().toISOString();
  const beds = buildInitialRanapBeds(nowIso).map((b) => ({
    ...b,
    statusBed: 'READY' as const,
    activeEpisodeId: undefined,
    catatanBed: '',
  }));

  return {
    beds,
    episodes: [],
    qualityLogs: [],
    bayiRawatGabung: [],
    asuhanFatmawati: [],
    fatmawatiTargets: {},
    settings: { ...DEFAULT_RANAP_SETTINGS },
    references: structuredClone(DEFAULT_RANAP_REFERENCES),
  };
}

export function createInitialBdrsSeed(): BdrsBootstrapBundle {
  return {
    components: DEFAULT_BDRS_COMPONENTS.map((c) => ({ ...c })),
    utdSources: DEFAULT_BDRS_UTD_SOURCES.map((u) => ({ ...u })),
    settings: { ...DEFAULT_BDRS_SETTINGS },
    restocks: [],
    bags: [],
    requests: [],
  };
}

export function createInitialIpiSeed(): IpiStateBundle {
  return {
    beds: IPI_DEFAULT_BEDS.map((b) => ({
      ...b,
      statusBed: 'READY',
      activeEpisodeId: '',
    })),
    episodes: [],
    skpLogs: [],
    logs: [],
    references: IPI_DEFAULT_REFERENCES.map((r) => ({ ...r })),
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

export function createInitialSeedState(): PersistedState {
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

  return {
    users,
    rolePermissions: structuredClone(DEFAULT_ROLE_PERMISSIONS),
    master,
    targets: buildDefaultTargets(),
    records: [],
    referrals: [],
    notifications: [],
    auditLogs: [],
    reportLogs: [],
    bdrs: createInitialBdrsSeed(),
    ranap: createInitialRanapSeed(),
    igd: createInitialIgdSeed(),
    rm: createInitialRmSeed(),
    ipi: createInitialIpiSeed(),
    pmkp: createInitialPmkpSeed(),
    rajal: createInitialRajalSeed(),
    ibs: createInitialIbsSeed(),
    lab: createInitialLabSeed(),
    labNuha: createInitialLabNuhaSeed(),
    ponek: createInitialPonekSeed(),
  };
}
