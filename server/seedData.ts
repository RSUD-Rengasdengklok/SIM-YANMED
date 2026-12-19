import crypto from 'crypto';
import {
  AuditLogItem,
  BdrsBootstrapBundle,
  CrossUnitReferral,
  MasterDataBundle,
  NotificationItem,
  QualityTargets,
  ReportLogItem,
  RolePermissionsMap,
  ServiceRecord,
  ShiftCode,
  UnitCode,
  UserProfile,
} from '../src/shared/types.ts';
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
    seedPass: string
  ): StoredUser => {
    const { hash, salt } = hashPassword(seedPass);
    return {
      id,
      username,
      namaLengkap,
      jabatan,
      role,
      unitCode,
      statusAktif: true,
      passwordHash: hash,
      passwordSalt: salt,
    };
  };

  // Users use env override if provided; otherwise demo password matches username+'2026' (easy for admin to change/claim)
  const adminPass = process.env.DEMO_ADMIN_PASSCODE?.trim() || 'rsud2026';

  const users: StoredUser[] = [
    makeUser('USR-001', 'manajemen', 'dr. Hendra Wijaya, Sp.Rad', 'Kabid Pelayanan Medis', 'MANAJEMEN', 'ALL', adminPass),
    makeUser('USR-002', 'admin', 'Tim IT & Yanmed RSUD', 'Super Administrator SIMRS', 'SUPER_ADMIN', 'ALL', adminPass),
    makeUser('USR-003', 'radiologi', 'Ahmad Fauzi, A.Md.Rad', 'Kepala Unit Radiologi', 'KEPALA_UNIT', 'RAD', 'rad2026'),
    makeUser('USR-004', 'rad1', 'Siti Nurhaliza, A.Md.Rad', 'Radiografer Pelaksana', 'STAF_UNIT', 'RAD', 'rad2026'),
    makeUser('USR-005', 'lab', 'Dina Mariani, A.Md.AK', 'Koordinator Laboratorium', 'KEPALA_UNIT', 'LAB', 'lab2026'),
    makeUser('USR-006', 'farmasi', 'apt. Rina Wulandari, S.Farm', 'Kepala Instalasi Farmasi', 'KEPALA_UNIT', 'FAR', 'far2026'),
    makeUser('USR-007', 'igd', 'dr. Dimas Pratama', 'Koordinator IGD 24 Jam', 'KEPALA_UNIT', 'IGD', 'igd2026'),
    makeUser('USR-008', 'ranap', 'Ns. Desi Ratnasari, S.Kep', 'Koordinator Rawat Inap', 'KEPALA_UNIT', 'RI', 'ranap2026'),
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
  };
}
