import type {
  RanapAnalyticsResult,
  RanapAnnualSeriesItem,
  RanapAsesmenMonthlyPoint,
  RanapAutoSensusPreview,
  RanapBayiRawatGabung,
  RanapBayiStatus,
  RanapBayiSummary,
  RanapBed,
  RanapClassCode,
  RanapEfficiencyMetrics,
  RanapEpisode,
  RanapIcd10Item,
  RanapMonthlyPoint,
  RanapPublicTvClassSummary,
  RanapPublicTvSummary,
  RanapPublicTvZoneSummary,
  RanapQualityIndicator,
  RanapQualityLog,
  RanapReferences,
  RanapSensusCalendarRow,
  RanapSensusComplianceMatrix,
  RanapSensusComplianceSummary,
  RanapSensusShift,
  RanapSensusZoneCompliance,
  RanapSettings,
  RanapZoneCode,
  RanapZoneMeta,
  ShiftCode,
} from './types.ts';
import { INPATIENT_BEDS } from './inpatientRooms.ts';

export const RANAP_ZONES: RanapZoneMeta[] = [
  { kode: 'Z01', nama: 'Zona Fatmawati', lantai: 'Lantai 3', peruntukan: 'KIA (Kebidanan & Kandungan)', totalBed: 17 },
  { kode: 'Z02', nama: 'Zona Soekarni', lantai: 'Lantai 4', peruntukan: 'Dewasa Laki-laki (Bedah & Penyakit Dalam)', totalBed: 17 },
  { kode: 'Z03', nama: 'Zona Sutan Syahrir', lantai: 'Lantai 5', peruntukan: 'Anak (Pediatri)', totalBed: 32 },
  { kode: 'Z04', nama: 'Zona Soekarno', lantai: 'Lantai 6', peruntukan: 'Bebas (VVIP, VIP, Kelas 1)', totalBed: 26 },
  { kode: 'Z05', nama: 'Zona M. Hatta', lantai: 'Lantai 5', peruntukan: 'Dewasa Perempuan (Bedah & Penyakit Dalam)', totalBed: 31 },
];

export const RANAP_ZONE_NAME_TO_CODE: Record<string, RanapZoneCode> = {
  'Zona Fatmawati': 'Z01',
  'Zona Soekarni': 'Z02',
  'Zona Sutan Syahrir': 'Z03',
  'Zona Soekarno': 'Z04',
  'Zona M. Hatta': 'Z05',
};

export const RANAP_ZONE_MAP: Record<RanapZoneCode, RanapZoneMeta> = {
  Z01: RANAP_ZONES[0],
  Z02: RANAP_ZONES[1],
  Z03: RANAP_ZONES[2],
  Z04: RANAP_ZONES[3],
  Z05: RANAP_ZONES[4],
};

export interface RanapZoneCoordinatorPreset {
  username: string;
  namaLengkap: string;
  jabatan: string;
  ranapZone: RanapZoneCode;
}

export const RANAP_ZONE_COORDINATORS: RanapZoneCoordinatorPreset[] = [
  {
    username: 'koord_fatmawati',
    namaLengkap: 'Koordinator Zona Fatmawati',
    jabatan: 'Koordinator Zona Fatmawati (Lt. 3 · KIA)',
    ranapZone: 'Z01',
  },
  {
    username: 'koord_soekarni',
    namaLengkap: 'Koordinator Zona Soekarni',
    jabatan: 'Koordinator Zona Soekarni (Lt. 4 · Dewasa Laki-laki)',
    ranapZone: 'Z02',
  },
  {
    username: 'koord_syahrir',
    namaLengkap: 'Koordinator Zona Sutan Syahrir',
    jabatan: 'Koordinator Zona Sutan Syahrir (Lt. 5 · Anak)',
    ranapZone: 'Z03',
  },
  {
    username: 'koord_soekarno',
    namaLengkap: 'Koordinator Zona Soekarno',
    jabatan: 'Koordinator Zona Soekarno (Lt. 6 · VVIP/VIP/Kelas 1)',
    ranapZone: 'Z04',
  },
  {
    username: 'koord_hatta',
    namaLengkap: 'Koordinator Zona M. Hatta',
    jabatan: 'Koordinator Zona M. Hatta (Lt. 5 · Dewasa Perempuan)',
    ranapZone: 'Z05',
  },
];

const VALID_RANAP_ZONES = new Set<string>(['Z01', 'Z02', 'Z03', 'Z04', 'Z05']);

export function normalizeRanapZone(value: unknown): RanapZoneCode | null {
  const code = String(value || '').trim().toUpperCase();
  return VALID_RANAP_ZONES.has(code) ? (code as RanapZoneCode) : null;
}

export function getRanapAssignedZone(
  user: { role: string; unitCode: string; ranapZone?: RanapZoneCode | null } | null | undefined
): RanapZoneCode | null {
  if (!user) return null;
  if (user.role === 'SUPER_ADMIN' || user.role === 'MANAJEMEN') return null;
  if (user.unitCode !== 'RI') return null;
  if (user.role === 'KEPALA_UNIT') return null;
  return normalizeRanapZone(user.ranapZone);
}

export function isRanapZoneCoordinator(
  user: { role: string; unitCode: string; ranapZone?: RanapZoneCode | null } | null | undefined
): boolean {
  return Boolean(getRanapAssignedZone(user));
}

export function canWriteRanapAny(
  user: { role: string; unitCode: string; ranapZone?: RanapZoneCode | null } | null | undefined
): boolean {
  if (!user) return false;
  if (user.role === 'SUPER_ADMIN') return true;
  if (user.unitCode !== 'RI') return false;
  if (user.role === 'KEPALA_UNIT') return true;
  if (user.role === 'STAF_UNIT') return Boolean(normalizeRanapZone(user.ranapZone));
  return false;
}

export function canWriteRanapZone(
  user: { role: string; unitCode: string; ranapZone?: RanapZoneCode | null } | null | undefined,
  zoneCode: RanapZoneCode
): boolean {
  if (!user) return false;
  if (user.role === 'SUPER_ADMIN') return true;
  if (user.unitCode !== 'RI') return false;
  if (user.role === 'KEPALA_UNIT') return true;
  if (user.role === 'STAF_UNIT') {
    const assigned = normalizeRanapZone(user.ranapZone);
    // Fail closed: RI staff without an assigned zone cannot edit; zone coordinators are strictly locked to their zone
    return assigned ? assigned === zoneCode : false;
  }
  return false;
}

export function canDeleteRanapEpisode(
  user: { role: string; unitCode: string; ranapZone?: RanapZoneCode | null } | null | undefined
): boolean {
  if (!user) return false;
  return user.role === 'SUPER_ADMIN' || (user.unitCode === 'RI' && user.role === 'KEPALA_UNIT');
}

export function canEditRanapTargets(
  user: { role: string; unitCode: string; ranapZone?: RanapZoneCode | null } | null | undefined
): boolean {
  if (!user) return false;
  return (
    user.role === 'SUPER_ADMIN' ||
    user.role === 'MANAJEMEN' ||
    (user.unitCode === 'RI' && user.role === 'KEPALA_UNIT')
  );
}

export const RANAP_CLASS_ORDER: RanapClassCode[] = [
  'VVIP',
  'VIP',
  'Kelas 1',
  'Kelas 2',
  'Kelas 3',
  'ISO',
];

export const RANAP_JAMINAN_LIST = [
  'BPJS Kesehatan',
  'UHC / Karawang Sehat',
  'Umum',
  'Jasa Raharja',
  'Asuransi Swasta',
  'Perusahaan',
  'Kemenkes RI',
];

export const RANAP_ASAL_MASUK_LIST = [
  'IGD',
  'Rawat Jalan',
  'PONEK / VK',
  'Pindah Zona',
  'ICU / HCU / Perina',
  'Rujukan Faskes Lain',
];

export const RANAP_ASAL_FASKES_LIST = [
  'Datang Sendiri',
  'Rumah Sakit',
  'Puskesmas',
  'Klinik',
];

export const RANAP_CARA_KELUAR_LIST = [
  'Pulang Sembuh / Perbaikan',
  'Pulang Paksa (APS)',
  'Dirujuk',
  'Meninggal < 48 Jam',
  'Meninggal >= 48 Jam',
  'Pindah Zona / Ruang Intensif',
];

export const RANAP_JENIS_INSIDEN_LIST = [
  'Tidak Cedera',
  'KPC (Kondisi Potensial Cedera)',
  'KNC (Kejadian Nyaris Cedera)',
  'KTC (Kejadian Tidak Cedera)',
  'KTD (Kejadian Tidak Diharapkan)',
  'Sentinel',
];

export const RANAP_SKP_LIST = [
  'SKP 1 · Ketepatan Identifikasi Pasien',
  'SKP 2 · Komunikasi Efektif',
  'SKP 3 · Keamanan Obat High-Alert',
  'SKP 4 · Kepastian Tepat Lokasi/Prosedur/Pasien',
  'SKP 5 · Pengurangan Risiko Infeksi',
  'SKP 6 · Pengurangan Risiko Pasien Jatuh',
];

export const RANAP_PPI_LIST = [
  'Tidak Ada',
  'Phlebitis',
  'Infeksi Saluran Darah',
  'Infeksi Saluran Kemih',
  'Infeksi Daerah Operasi',
  'Hospital Acquired Pneumonia',
  'Ventilator Acquired Pneumonia',
];

export const RANAP_ALASAN_RUJUK_LIST = [
  'Tidak Dirujuk',
  'SDM',
  'Fasilitas',
  'Obat',
  'APS',
  'Lainnya',
];

export const RANAP_ALASAN_APS_LIST = [
  'Tidak APS',
  'Biaya',
  'Jarak',
  'Tidak Puas',
  'Keluarga',
  'Lainnya',
];

export const RANAP_CARA_LAHIR_LIST = [
  'Persalinan Normal (Spontan)',
  'Sectio Caesarea (SC)',
  'Vakum / Forsep',
  'Lahir di Luar / Rujukan',
];

export const RANAP_BAYI_STATUS_LIST: Array<{ value: RanapBayiStatus; label: string; shortLabel: string }> = [
  { value: 'RAWAT_GABUNG', label: 'Aktif Rawat Gabung', shortLabel: 'Rawat Gabung' },
  { value: 'PULANG_BERSAMA_IBU', label: 'Pulang Bersama Ibu', shortLabel: 'Pulang Bersama Ibu' },
  { value: 'PINDAH_PERINA', label: 'Pindah Perinatologi', shortLabel: 'Pindah Perina' },
  { value: 'PINDAH_NICU', label: 'Pindah NICU', shortLabel: 'Pindah NICU' },
  { value: 'DIRUJUK', label: 'Dirujuk', shortLabel: 'Dirujuk' },
  { value: 'MENINGGAL', label: 'Meninggal', shortLabel: 'Meninggal' },
];

export function canManageRanapMasters(
  user: { role: string; unitCode: string } | null | undefined
): boolean {
  if (!user) return false;
  return user.role === 'SUPER_ADMIN' || (user.unitCode === 'RI' && user.role === 'KEPALA_UNIT');
}

export function isObgynMotherEpisode(ep: RanapEpisode, attachedBabyCount = 0): boolean {
  if (attachedBabyCount > 0) return true;
  if (ep.jenisKelamin !== 'Perempuan') return false;
  if (ep.kodeZona === 'Z01') return true;
  const dpjpLower = String(ep.dpjp || '').toLowerCase();
  const spesLower = String(ep.spesialisasi || '').toLowerCase();
  return (
    dpjpLower.includes('sp.og') ||
    spesLower.includes('kebidanan') ||
    spesLower.includes('kandungan') ||
    spesLower.includes('obgyn')
  );
}

export function needsRanapQualityCompletion(ep: RanapEpisode): boolean {
  if (ep.statusRawat !== 'DIRAWAT') return false;
  return (
    ep.statusAsesmen24J !== 'Patuh' ||
    !ep.asesmenKepSelesai.trim() ||
    !ep.asesmenMedisSelesai.trim()
  );
}

export const RANAP_ICD10_LIST: RanapIcd10Item[] = [
  { kode: 'A91', nama: 'Dengue Haemorrhagic Fever (DHF)', spesialisasi: 'Anak / Penyakit Dalam' },
  { kode: 'A01.0', nama: 'Demam Tifoid (Typhoid Fever)', spesialisasi: 'Anak / Penyakit Dalam' },
  { kode: 'J18.0', nama: 'Bronkopneumonia', spesialisasi: 'Anak / Penyakit Dalam' },
  { kode: 'A09', nama: 'Gastroenteritis Akut (GEA) dengan Dehidrasi', spesialisasi: 'Anak / Penyakit Dalam' },
  { kode: 'K30', nama: 'Dispepsia Fungsional / Sindrom Dispepsia', spesialisasi: 'Penyakit Dalam' },
  { kode: 'I10', nama: 'Hipertensi Esensial / Urgensi', spesialisasi: 'Penyakit Dalam' },
  { kode: 'E11', nama: 'Diabetes Melitus Tipe 2', spesialisasi: 'Penyakit Dalam' },
  { kode: 'O80', nama: 'Partus Spontan Tunggal', spesialisasi: 'Kebidanan & Kandungan' },
  { kode: 'O82', nama: 'Persalinan Sectio Caesarea (SC)', spesialisasi: 'Kebidanan & Kandungan' },
  { kode: 'O14', nama: 'Preeklampsia Berat (PEB)', spesialisasi: 'Kebidanan & Kandungan' },
  { kode: 'O21', nama: 'Hiperemesis Gravidarum', spesialisasi: 'Kebidanan & Kandungan' },
  { kode: 'O03', nama: 'Abortus Inkomplit / Spontan', spesialisasi: 'Kebidanan & Kandungan' },
  { kode: 'K35', nama: 'Apendisitis Akut', spesialisasi: 'Bedah' },
  { kode: 'K40', nama: 'Hernia Inguinalis', spesialisasi: 'Bedah' },
  { kode: 'A15', nama: 'Tuberkulosis (TB) Paru Terkonfirmasi', spesialisasi: 'Penyakit Dalam' },
  { kode: 'N39.0', nama: 'Infeksi Saluran Kemih (ISK)', spesialisasi: 'Penyakit Dalam / Anak' },
  { kode: 'R56.0', nama: 'Kejang Demam Sederhana / Kompleks', spesialisasi: 'Anak' },
  { kode: 'J45', nama: 'Asma Bronkial Eksaserbasi Akut', spesialisasi: 'Anak / Penyakit Dalam' },
  { kode: 'I50', nama: 'Gagal Jantung Kongestif (CHF)', spesialisasi: 'Penyakit Dalam' },
  { kode: 'I63', nama: 'Stroke Iskemik / Infark Serebri', spesialisasi: 'Penyakit Dalam' },
  { kode: 'N18', nama: 'Penyakit Ginjal Kronis (CKD)', spesialisasi: 'Penyakit Dalam' },
  { kode: 'D64.9', nama: 'Anemia Berat', spesialisasi: 'Penyakit Dalam / Obgyn' },
  { kode: 'L02', nama: 'Abses Kutis / Selulitis', spesialisasi: 'Bedah' },
  { kode: 'S06', nama: 'Cedera Kepala Ringan / Sedang', spesialisasi: 'Bedah' },
  { kode: 'K80', nama: 'Kolelitiasis / Kolesistitis Akut', spesialisasi: 'Bedah / Penyakit Dalam' },
];

export const DEFAULT_RANAP_SETTINGS: RanapSettings = {
  borMin: 60,
  borMax: 85,
  alosMin: 3,
  alosMax: 9,
  toiMin: 1,
  toiMax: 3,
  btoMinThn: 40,
  btoMaxThn: 50,
  ndrMaxPermil: 25,
  gdrMaxPermil: 45,
  targetAsesmen24J: 100,
  targetVisite: 80,
  targetJatuh: 100,
  targetIdentifikasi: 100,
  targetApsMax: 5,
  targetHaisMax: 1.5,
  targetTransferMenit: 60,
  targetPulangMenit: 120,
};

export const DEFAULT_RANAP_REFERENCES: RanapReferences = {
  jaminan: RANAP_JAMINAN_LIST,
  asalMasuk: RANAP_ASAL_MASUK_LIST,
  asalFaskes: RANAP_ASAL_FASKES_LIST,
  caraKeluar: RANAP_CARA_KELUAR_LIST,
  jenisInsiden: RANAP_JENIS_INSIDEN_LIST,
  sasaranKeselamatan: RANAP_SKP_LIST,
  surveilancePpi: RANAP_PPI_LIST,
  icd10List: RANAP_ICD10_LIST,
};

export const MONTH_LABELS_ID = [
  'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
  'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember',
];
export const MONTH_SHORT_ID = [
  'Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun',
  'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des',
];

export function buildInitialRanapBeds(nowIso = new Date().toISOString()): RanapBed[] {
  return INPATIENT_BEDS.map((b) => {
    const kodeZona = RANAP_ZONE_NAME_TO_CODE[b.zona] || 'Z01';
    const bedNum = b.bed.replace(/[^0-9]/g, '') || '1';
    return {
      id: `${kodeZona}-${b.kamar}-B${bedNum}`,
      kodeBed: b.kode,
      kodeZona,
      namaZona: b.zona,
      lantai: b.lantai,
      peruntukan: b.peruntukan,
      noKamar: b.kamar,
      noBed: b.bed,
      kelas: b.kelas as RanapClassCode,
      statusBed: 'READY',
      catatanBed: '',
      updatedAt: nowIso,
    };
  });
}

export function getTodayWibIso(): string {
  const now = new Date();
  const wib = new Date(now.getTime() + 7 * 60 * 60 * 1000);
  return wib.toISOString().slice(0, 10);
}

export function getCurrentWibTime(): string {
  const now = new Date();
  const wib = new Date(now.getTime() + 7 * 60 * 60 * 1000);
  return wib.toISOString().slice(11, 16);
}

export function computeRanapAgeGroup(tanggalLahir: string, refDate = getTodayWibIso()): { usiaThn: number; kategoriUsia: RanapEpisode['kategoriUsia'] } {
  const birth = new Date(`${tanggalLahir}T00:00:00Z`);
  const ref = new Date(`${refDate}T00:00:00Z`);
  if (Number.isNaN(birth.getTime()) || Number.isNaN(ref.getTime())) {
    return { usiaThn: 0, kategoriUsia: 'Dewasa' };
  }
  const diffDays = Math.max(0, Math.floor((ref.getTime() - birth.getTime()) / 86400000));
  let years = ref.getUTCFullYear() - birth.getUTCFullYear();
  const m = ref.getUTCMonth() - birth.getUTCMonth();
  if (m < 0 || (m === 0 && ref.getUTCDate() < birth.getUTCDate())) {
    years -= 1;
  }
  const usiaThn = Math.max(0, years);
  if (diffDays <= 28) return { usiaThn, kategoriUsia: 'Neonatus' };
  if (usiaThn < 5) return { usiaThn, kategoriUsia: 'Balita' };
  if (usiaThn < 18) return { usiaThn, kategoriUsia: 'Anak' };
  if (usiaThn >= 60) return { usiaThn, kategoriUsia: 'Lansia' };
  return { usiaThn, kategoriUsia: 'Dewasa' };
}

export function parseTimeToMinutes(hhmm: string): number | null {
  const m = String(hhmm || '').trim().match(/^(\d{1,2}):(\d{2})/);
  if (!m) return null;
  const h = Number(m[1]);
  const min = Number(m[2]);
  if (h < 0 || h > 23 || min < 0 || min > 59) return null;
  return h * 60 + min;
}

export function diffMinutesWrap(startHhmm: string, endHhmm: string): number | null {
  const s = parseTimeToMinutes(startHhmm);
  const e = parseTimeToMinutes(endHhmm);
  if (s === null || e === null) return null;
  let d = e - s;
  if (d < 0) d += 1440;
  return d;
}

export function calculateLosDays(tglMasuk: string, tglKeluar: string): number {
  const a = new Date(`${tglMasuk}T00:00:00Z`);
  const b = new Date(`${tglKeluar}T00:00:00Z`);
  if (Number.isNaN(a.getTime()) || Number.isNaN(b.getTime())) return 1;
  const diff = Math.round((b.getTime() - a.getTime()) / 86400000);
  return Math.max(1, diff);
}

export function isVisiteTimeCompliant(jamVisite: string): boolean {
  const mins = parseTimeToMinutes(jamVisite);
  if (mins === null) return false;
  return mins >= 6 * 60 && mins <= 14 * 60;
}

export function evaluateAsesmen24JStatus(
  asesmenKepSelesai: string,
  asesmenMedisSelesai: string
): RanapEpisode['statusAsesmen24J'] {
  const hasKep = Boolean(String(asesmenKepSelesai || '').trim());
  const hasMed = Boolean(String(asesmenMedisSelesai || '').trim());
  if (hasKep && hasMed) return 'Patuh';
  if (!hasKep && !hasMed) return 'Menunggu';
  return 'Tidak Patuh';
}

export function getQuarterFromIso(isoDate: string): string {
  const m = Number(isoDate.slice(5, 7)) || 1;
  if (m <= 3) return 'Q1';
  if (m <= 6) return 'Q2';
  if (m <= 9) return 'Q3';
  return 'Q4';
}

export function buildPublicTvSummary(
  beds: RanapBed[],
  nowIso = new Date().toISOString(),
  episodes: RanapEpisode[] = [],
  bayiList: RanapBayiRawatGabung[] = []
): RanapPublicTvSummary {
  const zoneMap = new Map<RanapZoneCode, RanapPublicTvZoneSummary>();
  for (const z of RANAP_ZONES) {
    zoneMap.set(z.kode, {
      kodeZona: z.kode,
      namaZona: z.nama,
      lantai: z.lantai,
      peruntukan: z.peruntukan,
      total: 0,
      ready: 0,
      occupied: 0,
      cleaning: 0,
      maintenance: 0,
      rencanaPulang: 0,
      bayiRawatGabung: 0,
      borPercent: 0,
    });
  }

  const classMap = new Map<RanapClassCode, RanapPublicTvClassSummary>();
  for (const cls of RANAP_CLASS_ORDER) {
    classMap.set(cls, {
      kelas: cls,
      total: 0,
      ready: 0,
      occupied: 0,
      cleaning: 0,
      maintenance: 0,
    });
  }

  // Zero-PII aggregate counts for Rencana Pulang & Bayi Rawat Gabung (Non-BOR)
  let totalRencanaPulang = 0;
  for (const ep of episodes) {
    if (ep.statusRawat === 'DIRAWAT' && ep.rencanaPulang) {
      totalRencanaPulang += 1;
      const zs = zoneMap.get(ep.kodeZona);
      if (zs) zs.rencanaPulang += 1;
    }
  }

  let totalBayiRg = 0;
  for (const b of bayiList) {
    if (b.statusBayi === 'RAWAT_GABUNG') {
      totalBayiRg += 1;
      const zs = zoneMap.get(b.kodeZona);
      if (zs) zs.bayiRawatGabung += 1;
    }
  }

  let total = 0;
  let ready = 0;
  let occupied = 0;
  let cleaning = 0;
  let maintenance = 0;

  // Zero-PII projection: strictly room/zone/class/status only
  const publicBeds = beds.map((b) => {
    total += 1;
    if (b.statusBed === 'READY') ready += 1;
    else if (b.statusBed === 'OCCUPIED') occupied += 1;
    else if (b.statusBed === 'CLEANING') cleaning += 1;
    else maintenance += 1;

    const zs = zoneMap.get(b.kodeZona);
    if (zs) {
      zs.total += 1;
      if (b.statusBed === 'READY') zs.ready += 1;
      else if (b.statusBed === 'OCCUPIED') zs.occupied += 1;
      else if (b.statusBed === 'CLEANING') zs.cleaning += 1;
      else zs.maintenance += 1;
    }

    const cs = classMap.get(b.kelas);
    if (cs) {
      cs.total += 1;
      if (b.statusBed === 'READY') cs.ready += 1;
      else if (b.statusBed === 'OCCUPIED') cs.occupied += 1;
      else if (b.statusBed === 'CLEANING') cs.cleaning += 1;
      else cs.maintenance += 1;
    }

    return {
      id: b.id,
      kodeZona: b.kodeZona,
      namaZona: b.namaZona,
      lantai: b.lantai,
      peruntukan: b.peruntukan,
      noKamar: b.noKamar,
      noBed: b.noBed,
      kelas: b.kelas,
      statusBed: b.statusBed,
    };
  });

  const zones = Array.from(zoneMap.values()).map((z) => ({
    ...z,
    borPercent: z.total > 0 ? Number(((z.occupied / z.total) * 100).toFixed(1)) : 0,
  }));

  const classes = Array.from(classMap.values()).filter((c) => c.total > 0);

  return {
    updatedAt: nowIso,
    totals: {
      total,
      ready,
      occupied,
      cleaning,
      maintenance,
      rencanaPulang: totalRencanaPulang,
      bayiRawatGabung: totalBayiRg,
      borPercent: total > 0 ? Number(((occupied / total) * 100).toFixed(1)) : 0,
    },
    zones,
    classes,
    beds: publicBeds,
  };
}

export function detectWibShiftCode(now: Date = new Date()): ShiftCode {
  const hourStr = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Jakarta',
    hour: '2-digit',
    hour12: false,
  }).format(now);
  const hour = Number(hourStr);
  if (hour >= 7 && hour < 14) return 'SIF 1';
  if (hour >= 14 && hour < 21) return 'SIF 2';
  return 'SIF 3';
}

export function formatShiftLabelWib(sif: ShiftCode): string {
  if (sif === 'SIF 1') return 'SIF 1 Pagi (07:00 – 14:00 WIB)';
  if (sif === 'SIF 2') return 'SIF 2 Siang (14:00 – 21:00 WIB)';
  return 'SIF 3 Malam (21:00 – 07:00 WIB)';
}

export function computeAutoSensusPreview(
  episodes: RanapEpisode[],
  tanggal: string,
  kodeZona: RanapZoneCode,
  sif: ShiftCode
): RanapAutoSensusPreview {
  const targetTgl = (tanggal || getTodayWibIso()).slice(0, 10);
  let aktifSaatIni = 0;
  let pasienMasuk = 0;
  let pindahMasuk = 0;
  let pulangHidup = 0;
  let pulangAps = 0;
  let dirujuk = 0;
  let meninggalKurang48 = 0;
  let meninggalLebih48 = 0;
  let pindahKeluar = 0;

  for (const ep of episodes) {
    if (ep.kodeZona !== kodeZona) continue;
    const tm = String(ep.tglMasuk || '').slice(0, 10);
    const tk = String(ep.tglKeluar || '').slice(0, 10);

    if (ep.statusRawat === 'DIRAWAT') {
      aktifSaatIni += 1;
    }
    if (tm === targetTgl && (!sif || ep.sifMasuk === sif)) {
      if (ep.asalMasuk.toLowerCase().includes('pindah')) pindahMasuk += 1;
      else pasienMasuk += 1;
    }
    if (tk === targetTgl && ep.statusRawat !== 'DIRAWAT') {
      const ck = String(ep.caraKeluar || '').toLowerCase();
      if (ck.includes('aps')) pulangAps += 1;
      else if (ck.includes('dirujuk') || ep.statusRawat === 'DIRUJUK') dirujuk += 1;
      else if (ck.includes('< 48') || ep.kategoriMeninggal === '< 48 Jam') meninggalKurang48 += 1;
      else if (ck.includes('>= 48') || ep.kategoriMeninggal === '>= 48 Jam') meninggalLebih48 += 1;
      else if (ck.includes('pindah') || ep.statusRawat === 'PINDAH_ZONA') pindahKeluar += 1;
      else if (ck || ep.statusRawat === 'PULANG') pulangHidup += 1;
    }
  }

  const totalKeluar =
    pulangHidup + pulangAps + dirujuk + meninggalKurang48 + meninggalLebih48 + pindahKeluar;
  const pasienAwal = Math.max(0, aktifSaatIni - pasienMasuk - pindahMasuk + totalKeluar);
  const pasienSisaAkhir = Math.max(0, pasienAwal + pasienMasuk + pindahMasuk - totalKeluar);

  return {
    tanggal: targetTgl,
    kodeZona,
    sif,
    pasienAwal,
    pasienMasuk,
    pindahMasuk,
    pulangHidup,
    pulangAps,
    dirujuk,
    meninggalKurang48,
    meninggalLebih48,
    pindahKeluar,
    pasienSisaAkhir,
  };
}

export function computeSensusComplianceMatrix(
  sensusShifts: RanapSensusShift[],
  bayiList: RanapBayiRawatGabung[],
  year: number,
  month: number,
  focusZona: RanapZoneCode
): RanapSensusComplianceMatrix {
  const mm = String(month).padStart(2, '0');
  const ym = `${year}-${mm}`;
  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const todayIso = getTodayWibIso();
  const currentShift = detectWibShiftCode();

  const shiftMap = new Map<string, RanapSensusShift>();
  for (const s of sensusShifts) {
    const dt = String(s.tanggal || '').slice(0, 10);
    if (dt.slice(0, 7) !== ym) continue;
    shiftMap.set(`${dt}|${s.kodeZona}|${s.sif}`, s);
  }

  let maxDay = daysInMonth;
  if (ym === todayIso.slice(0, 7)) {
    maxDay = Number(todayIso.slice(8, 10));
  } else if (ym > todayIso.slice(0, 7)) {
    maxDay = 0;
  }

  const shiftsOrdered: ShiftCode[] = ['SIF 1', 'SIF 2', 'SIF 3'];
  const zoneCompliance: RanapSensusZoneCompliance[] = RANAP_ZONES.map((z) => {
    const expected = maxDay * 3;
    let filled = 0;
    for (let d = 1; d <= maxDay; d += 1) {
      const ds = `${ym}-${String(d).padStart(2, '0')}`;
      for (const sf of shiftsOrdered) {
        if (shiftMap.has(`${ds}|${z.kode}|${sf}`)) filled += 1;
      }
    }
    return {
      kodeZona: z.kode,
      namaZona: z.nama,
      filled,
      expected,
      pct: expected > 0 ? Number(((filled / expected) * 100).toFixed(1)) : 0,
    };
  });

  const calendar: RanapSensusCalendarRow[] = [];
  for (let day = 1; day <= daysInMonth; day += 1) {
    const dStr = `${ym}-${String(day).padStart(2, '0')}`;
    const shifts = {} as RanapSensusCalendarRow['shifts'];
    for (const sf of shiftsOrdered) {
      const rec = shiftMap.get(`${dStr}|${focusZona}|${sf}`);
      if (rec) {
        const isNihil =
          rec.statusKonfirmasi.toLowerCase().includes('nihil') ||
          rec.statusKonfirmasi.toLowerCase().includes('tidak ada');
        shifts[sf] = {
          status: isNihil ? 'NIHIL_TERKONFIRMASI' : 'TERISI',
          sisa: Number(rec.pasienSisaAkhir || 0),
          petugas: rec.petugasPj || '',
          catatan: rec.catatanOperan || '',
          record: rec,
        };
      } else {
        shifts[sf] = {
          status: dStr > todayIso ? 'MENDATANG' : 'BELUM_LAPOR',
          sisa: null,
          petugas: '',
          catatan: '',
        };
      }
    }
    calendar.push({ tanggal: dStr, day, shifts });
  }

  const totalFilled = zoneCompliance.reduce((a, b) => a + b.filled, 0);
  const totalExpected = zoneCompliance.reduce((a, b) => a + b.expected, 0);
  const currentShiftDone = shiftMap.has(`${todayIso}|${focusZona}|${currentShift}`);

  const activeBayiPerZona: Record<RanapZoneCode, number> = {
    Z01: 0,
    Z02: 0,
    Z03: 0,
    Z04: 0,
    Z05: 0,
  };
  for (const b of bayiList) {
    if (b.statusBayi === 'RAWAT_GABUNG' && b.kodeZona in activeBayiPerZona) {
      activeBayiPerZona[b.kodeZona] += 1;
    }
  }

  return {
    tahun: year,
    bulan: month,
    focusZona,
    todayIso,
    currentShift,
    currentShiftDone,
    totalCompliancePct: totalExpected > 0 ? Number(((totalFilled / totalExpected) * 100).toFixed(1)) : 0,
    totalFilled,
    totalExpected,
    zoneCompliance,
    calendar,
    activeBayiFocusZona: activeBayiPerZona[focusZona] || 0,
    activeBayiPerZona,
  };
}

function getDateRangeForPeriod(
  periodType: 'Bulanan' | 'Triwulan' | 'Tahunan',
  year: number,
  month: number,
  quarter: 'Q1' | 'Q2' | 'Q3' | 'Q4'
): { start: string; end: string; days: number; label: string } {
  if (periodType === 'Bulanan') {
    const mm = String(month).padStart(2, '0');
    const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate();
    return {
      start: `${year}-${mm}-01`,
      end: `${year}-${mm}-${String(lastDay).padStart(2, '0')}`,
      days: lastDay,
      label: `${MONTH_LABELS_ID[month - 1]} ${year}`,
    };
  }
  if (periodType === 'Triwulan') {
    const qIdx = quarter === 'Q1' ? 0 : quarter === 'Q2' ? 3 : quarter === 'Q3' ? 6 : 9;
    const startM = qIdx + 1;
    const endM = qIdx + 3;
    const lastDay = new Date(Date.UTC(year, endM, 0)).getUTCDate();
    const start = `${year}-${String(startM).padStart(2, '0')}-01`;
    const end = `${year}-${String(endM).padStart(2, '0')}-${String(lastDay).padStart(2, '0')}`;
    const d1 = new Date(`${start}T00:00:00Z`).getTime();
    const d2 = new Date(`${end}T00:00:00Z`).getTime();
    const days = Math.round((d2 - d1) / 86400000) + 1;
    return { start, end, days, label: `Triwulan ${quarter} ${year}` };
  }
  const isLeap = (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
  return {
    start: `${year}-01-01`,
    end: `${year}-12-31`,
    days: isLeap ? 366 : 365,
    label: `Tahun ${year}`,
  };
}

function overlapDays(epStart: string, epEnd: string, winStart: string, winEnd: string): number {
  const s = epStart > winStart ? epStart : winStart;
  const e = epEnd < winEnd ? epEnd : winEnd;
  if (e < s) return 0;
  const ds = new Date(`${s}T00:00:00Z`).getTime();
  const de = new Date(`${e}T00:00:00Z`).getTime();
  return Math.max(1, Math.round((de - ds) / 86400000) + 1);
}

function shiftRank(sif: ShiftCode): number {
  if (sif === 'SIF 3') return 3;
  if (sif === 'SIF 2') return 2;
  return 1;
}

function calcEfficiency(
  episodes: RanapEpisode[],
  jumlahBed: number,
  winStart: string,
  winEnd: string,
  days: number,
  sensusShifts: RanapSensusShift[] = []
): { metrics: RanapEfficiencyMetrics; sensusDayZoneCount: number; hpSource: 'SENSUS' | 'HYBRID' | 'EPISODE' } {
  const today = getTodayWibIso();
  const effectiveEnd = winEnd < today ? winEnd : today;

  // 1) Hari Perawatan dari Sensus Shift akhir hari (SIF 3 / shift terbaru per tanggal & zona)
  const hpByDayZone = new Map<string, { rank: number; sisa: number }>();
  for (const s of sensusShifts) {
    const dt = String(s.tanggal || '').slice(0, 10);
    if (dt < winStart || dt > winEnd) continue;
    const key = `${dt}|${s.kodeZona}`;
    const r = shiftRank(s.sif);
    const prev = hpByDayZone.get(key);
    if (!prev || r >= prev.rank) {
      hpByDayZone.set(key, { rank: r, sisa: Number(s.pasienSisaAkhir || 0) });
    }
  }
  let sensusHP = 0;
  for (const v of hpByDayZone.values()) {
    sensusHP += v.sisa;
  }

  // 2) Fallback overlap transaksi episode
  let overlapHP = 0;
  for (const ep of episodes) {
    const epEnd = ep.tglKeluar || (ep.statusRawat === 'DIRAWAT' ? effectiveEnd : ep.tglMasuk);
    overlapHP += overlapDays(ep.tglMasuk, epEnd, winStart, winEnd);
  }

  const sensusDayZoneCount = hpByDayZone.size;
  let hariPerawatan = overlapHP;
  let hpSource: 'SENSUS' | 'HYBRID' | 'EPISODE' = 'EPISODE';
  if (sensusDayZoneCount > 0) {
    if (sensusHP >= overlapHP) {
      hariPerawatan = sensusHP;
      hpSource = 'SENSUS';
    } else {
      hariPerawatan = overlapHP;
      hpSource = 'HYBRID';
    }
  }

  const pasienMasuk = episodes.filter((e) => e.tglMasuk >= winStart && e.tglMasuk <= winEnd).length;
  const keluarList = episodes.filter(
    (e) => e.statusRawat !== 'DIRAWAT' && e.tglKeluar && e.tglKeluar >= winStart && e.tglKeluar <= winEnd
  );

  const pasienKeluarTotal = keluarList.length;
  const totalLamaDirawat = keluarList.reduce(
    (acc, e) => acc + (e.lamaDirawatLos ?? calculateLosDays(e.tglMasuk, e.tglKeluar)),
    0
  );
  const pasienMeninggalKurang48 = keluarList.filter(
    (e) => e.statusRawat === 'MENINGGAL' && e.kategoriMeninggal === '< 48 Jam'
  ).length;
  const pasienMeninggalLebih48 = keluarList.filter(
    (e) => e.statusRawat === 'MENINGGAL' && e.kategoriMeninggal === '>= 48 Jam'
  ).length;
  const pasienKeluarHidup = Math.max(0, pasienKeluarTotal - pasienMeninggalKurang48 - pasienMeninggalLebih48);

  const denomBedDays = Math.max(1, jumlahBed * days);
  const bor = Math.min(100, Number(((hariPerawatan / denomBedDays) * 100).toFixed(1)));
  const alos = pasienKeluarTotal > 0 ? Number((totalLamaDirawat / pasienKeluarTotal).toFixed(2)) : 0;
  const toi = pasienKeluarTotal > 0
    ? Number((Math.max(0, jumlahBed * days - hariPerawatan) / pasienKeluarTotal).toFixed(2))
    : 0;
  const bto = jumlahBed > 0 ? Number((pasienKeluarTotal / jumlahBed).toFixed(2)) : 0;
  const btoAnnualized = days > 0 ? Number(((bto * 365) / days).toFixed(1)) : 0;
  const ndr = pasienKeluarTotal > 0 ? Number(((pasienMeninggalLebih48 / pasienKeluarTotal) * 1000).toFixed(1)) : 0;
  const gdr = pasienKeluarTotal > 0
    ? Number((((pasienMeninggalKurang48 + pasienMeninggalLebih48) / pasienKeluarTotal) * 1000).toFixed(1))
    : 0;

  return {
    metrics: {
      jumlahBed,
      jumlahHariPeriode: days,
      hariPerawatan,
      totalLamaDirawat,
      pasienKeluarTotal,
      pasienKeluarHidup,
      pasienMeninggalKurang48,
      pasienMeninggalLebih48,
      pasienMasuk,
      bor,
      alos,
      toi,
      bto,
      btoAnnualized,
      ndr,
      gdr,
    },
    sensusDayZoneCount,
    hpSource,
  };
}

function buildQualityIndicator(
  kode: string,
  kategori: RanapQualityIndicator['kategori'],
  nama: string,
  numerator: number,
  denominator: number,
  targetValue: number,
  targetLabel: string,
  direction: 'min' | 'max'
): RanapQualityIndicator {
  const capaian = denominator > 0 ? Number(((numerator / denominator) * 100).toFixed(1)) : 0;
  let status: RanapQualityIndicator['status'] = 'BELUM ADA DATA';
  if (denominator > 0) {
    status = direction === 'min' ? (capaian >= targetValue ? 'TERCAPAI' : 'EVALUASI') : (capaian <= targetValue ? 'TERCAPAI' : 'EVALUASI');
  }
  return {
    kode,
    kategori,
    nama,
    numerator,
    denominator,
    capaian,
    satuan: '%',
    targetLabel,
    targetValue,
    direction,
    status,
  };
}

function normalizeIncidentLabel(raw: string): string {
  const s = String(raw || '').trim().toLowerCase();
  if (!s || s.includes('tidak cedera') && !s.includes('ktc') && !s.includes('kejadian')) return 'Tidak Cedera';
  if (s.includes('kpc') || s.includes('potensial')) return 'Kondisi Potensial Cedera';
  if (s.includes('knc') || s.includes('nyaris')) return 'Kejadian Nyaris Cedera';
  if (s.includes('ktc') || s.includes('kejadian tidak cedera')) return 'Kejadian Tidak Cedera';
  if (s.includes('ktd') || s.includes('tidak diharapkan')) return 'Kejadian Tidak Diharapkan';
  if (s.includes('sentinel')) return 'Sentinel';
  return 'Tidak Cedera';
}

function normalizeSkpLabel(raw: string, identifikasi: string): string {
  const s = String(raw || '').trim().toLowerCase();
  if (!s) return identifikasi === 'Ya' ? 'Identitas Pasien' : 'Tidak Ada';
  if (s.includes('skp 1') || s.includes('identif')) return 'Identitas Pasien';
  if (s.includes('skp 2') || s.includes('komunikasi')) return 'Komunikasi Efektif';
  if (s.includes('skp 3') || s.includes('obat')) return 'Keamanan Obat';
  if (s.includes('skp 4') || s.includes('operasi') || s.includes('prosedur')) return 'Tepat Operasi';
  if (s.includes('skp 5') || s.includes('infeksi')) return 'Risiko Infeksi';
  if (s.includes('skp 6') || s.includes('jatuh')) return 'Pasien Jatuh';
  return 'Tidak Ada';
}

function normalizePpiLabel(raw: string, ido: string, hais: string): string {
  const s = String(raw || '').trim().toLowerCase();
  if (s.includes('phlebitis')) return 'Phlebitis';
  if (s === 'isd' || s.includes('saluran darah')) return 'Infeksi Saluran Darah';
  if (s === 'isk' || s.includes('saluran kemih')) return 'Infeksi Saluran Kemih';
  if (s === 'ido' || s.includes('daerah operasi')) return 'Infeksi Daerah Operasi';
  if (s === 'hap' || s.includes('hospital acquired')) return 'Hospital Acquired Pneumonia';
  if (s === 'vap' || s.includes('ventilator acquired')) return 'Ventilator Acquired Pneumonia';
  if (ido === 'Ya') return 'Infeksi Daerah Operasi';
  if (hais === 'Ya') return 'Phlebitis';
  return 'Tidak Ada';
}

function normalizeAlasanRujuk(raw: string, caraKeluar: string): string {
  const s = String(raw || '').trim();
  const low = s.toLowerCase();
  if (!s) return caraKeluar.toLowerCase().includes('dirujuk') ? 'Fasilitas' : 'Tidak Dirujuk';
  if (low === 'tidak dirujuk') return 'Tidak Dirujuk';
  if (low.includes('sdm') || low.includes('spesialis') || low.includes('dokter')) return 'SDM';
  if (low.includes('fasilitas') || low.includes('alat') || low.includes('ruang') || low.includes('icu')) return 'Fasilitas';
  if (low.includes('obat')) return 'Obat';
  if (low.includes('aps') || low.includes('keluarga')) return 'APS';
  return 'Lainnya';
}

function normalizeAlasanAps(raw: string, caraKeluar: string): string {
  const s = String(raw || '').trim();
  const low = s.toLowerCase();
  if (!s) return caraKeluar.toLowerCase().includes('aps') ? 'Keluarga' : 'Tidak APS';
  if (low === 'tidak aps') return 'Tidak APS';
  if (low.includes('biaya')) return 'Biaya';
  if (low.includes('jarak')) return 'Jarak';
  if (low.includes('puas') || low.includes('pelayanan')) return 'Tidak Puas';
  if (low.includes('keluarga') || low.includes('permintaan')) return 'Keluarga';
  return 'Lainnya';
}

function makeAnnualSeries(
  key: string,
  title: string,
  group: RanapAnnualSeriesItem['group'],
  baseCategories: string[],
  items: RanapEpisode[],
  monthIdxFn: (ep: RanapEpisode) => number,
  catFn: (ep: RanapEpisode) => string
): RanapAnnualSeriesItem {
  const ordered: string[] = [];
  const seen = new Set<string>();
  const addCat = (c: string) => {
    const clean = String(c || '').trim() || 'Lainnya';
    if (!seen.has(clean)) {
      seen.add(clean);
      ordered.push(clean);
    }
  };
  baseCategories.forEach(addCat);

  const matrix = new Map<string, number[]>();
  const ensureRow = (cat: string) => {
    addCat(cat);
    let arr = matrix.get(cat);
    if (!arr) {
      arr = new Array(12).fill(0);
      matrix.set(cat, arr);
    }
    return arr;
  };
  ordered.forEach((c) => ensureRow(c));

  for (const ep of items) {
    const mIdx = monthIdxFn(ep);
    if (mIdx < 0 || mIdx > 11) continue;
    const cat = String(catFn(ep) || '').trim() || 'Lainnya';
    const row = ensureRow(cat);
    row[mIdx] += 1;
  }

  const monthTotals = new Array(12).fill(0);
  const rows = ordered.map((label) => {
    const months = matrix.get(label) || new Array(12).fill(0);
    let total = 0;
    for (let i = 0; i < 12; i += 1) {
      total += months[i];
      monthTotals[i] += months[i];
    }
    return { label, months, total };
  });
  const grandTotal = monthTotals.reduce((a, b) => a + b, 0);
  return { key, title, group, categories: ordered, rows, monthTotals, grandTotal };
}

export function computeRanapBayiSummary(
  bayiList: RanapBayiRawatGabung[],
  zoneScope: RanapZoneCode | 'ALL',
  winStart: string,
  winEnd: string
): RanapBayiSummary {
  const aktifPerZona: Record<RanapZoneCode, number> = { Z01: 0, Z02: 0, Z03: 0, Z04: 0, Z05: 0 };
  const summary: RanapBayiSummary = {
    aktifSaatIni: 0,
    totalPeriode: 0,
    normalPeriode: 0,
    scPeriode: 0,
    lainnyaPeriode: 0,
    pulangBersamaIbu: 0,
    pindahPerina: 0,
    pindahNicu: 0,
    dirujuk: 0,
    meninggal: 0,
    aktifPerZona,
  };

  for (const b of bayiList) {
    if (b.statusBayi === 'RAWAT_GABUNG' && b.kodeZona in aktifPerZona) {
      aktifPerZona[b.kodeZona] += 1;
    }
    if (zoneScope !== 'ALL' && b.kodeZona !== zoneScope) continue;
    if (b.statusBayi === 'RAWAT_GABUNG') summary.aktifSaatIni += 1;
    const tg = (b.tglGabung || b.tglLahir || '').slice(0, 10);
    const tk = (b.tglKeluar || '').slice(0, 10);
    const inPeriod = (tg >= winStart && tg <= winEnd) || (tk >= winStart && tk <= winEnd);
    if (inPeriod) {
      summary.totalPeriode += 1;
      const cl = b.caraLahir.toLowerCase();
      if (cl.includes('sc') || cl.includes('sectio')) summary.scPeriode += 1;
      else if (cl.includes('normal') || cl.includes('spontan')) summary.normalPeriode += 1;
      else summary.lainnyaPeriode += 1;
      if (b.statusBayi === 'PULANG_BERSAMA_IBU') summary.pulangBersamaIbu += 1;
      else if (b.statusBayi === 'PINDAH_PERINA') summary.pindahPerina += 1;
      else if (b.statusBayi === 'PINDAH_NICU') summary.pindahNicu += 1;
      else if (b.statusBayi === 'DIRUJUK') summary.dirujuk += 1;
      else if (b.statusBayi === 'MENINGGAL') summary.meninggal += 1;
    }
  }
  return summary;
}

export function generateRanapRtlAuto(
  efficiency: RanapEfficiencyMetrics,
  indicators: RanapQualityIndicator[],
  settings: RanapSettings,
  bayiSummary: RanapBayiSummary,
  sensusCompliance?: RanapSensusComplianceSummary
): string {
  const lines: string[] = [];
  if (efficiency.bor < settings.borMin) {
    lines.push(`1. BOR aktual ${efficiency.bor}% masih di bawah rentang ideal (${settings.borMin}–${settings.borMax}%): perkuat koordinasi admisi IGD/Poliklinik dan percepat konfirmasi bed READY.`);
  } else if (efficiency.bor > settings.borMax) {
    lines.push(`1. BOR aktual ${efficiency.bor}% melampaui batas ideal (${settings.borMin}–${settings.borMax}%): aktifkan protokol rencana pulang dini dan percepat turn-around pembersihan kamar.`);
  } else {
    lines.push(`1. Efisiensi penggunaan tempat tidur berada dalam rentang ideal (BOR ${efficiency.bor}%, ALOS ${efficiency.alos} hr, TOI ${efficiency.toi} hr): pertahankan disiplin alur admisi dan pemulangan.`);
  }

  const evalInds = indicators.filter((i) => i.status === 'EVALUASI');
  if (evalInds.length > 0) {
    lines.push(
      `2. Prioritas perbaikan indikator mutu (PDSA): ${evalInds
        .slice(0, 3)
        .map((i) => `${i.nama} (${i.capaian}% vs target ${i.targetLabel})`)
        .join('; ')}.`
    );
  } else {
    lines.push('2. Seluruh indikator mutu klinis yang tercatat telah memenuhi target: lanjutkan audit kepatuhan harian per shift.');
  }

  if (sensusCompliance && sensusCompliance.expected > 0) {
    lines.push(
      `3. Kepatuhan pelaporan Sensus Shift (SHRI) tercatat ${sensusCompliance.pct}% (${sensusCompliance.filled}/${sensusCompliance.expected} shift): ${
        sensusCompliance.pct < 90
          ? 'tingkatkan disiplin pengisian operan SIF 1/2/3 oleh PJ shift lintas 5 zona.'
          : 'pertahankan ketepatan pelaporan sensus setiap pergantian shift.'
      }`
    );
  } else {
    lines.push(
      `3. Pengawasan keselamatan pasien (identifikasi, pencegahan jatuh, surveilans PPI) lintas 5 zona dilaksanakan konsisten setiap pergantian jaga.`
    );
  }

  if (bayiSummary.totalPeriode > 0 || bayiSummary.aktifSaatIni > 0) {
    lines.push(
      `4. Bayi Rawat Gabung (Non-BOR Kemenkes): ${bayiSummary.aktifSaatIni} aktif saat ini, ${bayiSummary.totalPeriode} pada periode laporan (${bayiSummary.pulangBersamaIbu} pulang bersama ibu, ${bayiSummary.pindahPerina} eskalasi Perinatologi, ${bayiSummary.pindahNicu} NICU).`
    );
  }
  return lines.join('\n');
}

export function computeRanapAnalytics(
  beds: RanapBed[],
  episodes: RanapEpisode[],
  qualityLogs: RanapQualityLog[],
  settings: RanapSettings,
  zoneScope: RanapZoneCode | 'ALL',
  periodType: 'Bulanan' | 'Triwulan' | 'Tahunan',
  year: number,
  month: number,
  quarter: 'Q1' | 'Q2' | 'Q3' | 'Q4',
  bayiList: RanapBayiRawatGabung[] = [],
  references: RanapReferences = DEFAULT_RANAP_REFERENCES,
  sensusShifts: RanapSensusShift[] = []
): RanapAnalyticsResult {
  const range = getDateRangeForPeriod(periodType, year, month, quarter);
  const scopedBeds = zoneScope === 'ALL' ? beds : beds.filter((b) => b.kodeZona === zoneScope);
  const scopedEpisodes = zoneScope === 'ALL' ? episodes : episodes.filter((e) => e.kodeZona === zoneScope);
  const scopedQuality = zoneScope === 'ALL' ? qualityLogs : qualityLogs.filter((q) => q.kodeZona === zoneScope);
  const scopedSensus = zoneScope === 'ALL' ? sensusShifts : sensusShifts.filter((s) => s.kodeZona === zoneScope);

  const effWrap = calcEfficiency(scopedEpisodes, scopedBeds.length || 123, range.start, range.end, range.days, scopedSensus);
  const efficiency = effWrap.metrics;

  const todayIso = getTodayWibIso();
  const effectiveComplianceEnd = range.end < todayIso ? range.end : todayIso;
  let effectiveDays = 0;
  if (effectiveComplianceEnd >= range.start) {
    const d1 = new Date(`${range.start}T00:00:00Z`).getTime();
    const d2 = new Date(`${effectiveComplianceEnd}T00:00:00Z`).getTime();
    effectiveDays = Math.max(0, Math.round((d2 - d1) / 86400000) + 1);
  }
  const zoneCount = zoneScope === 'ALL' ? RANAP_ZONES.length : 1;
  const expectedShifts = effectiveDays * 3 * zoneCount;
  const uniqueSensusKeys = new Set<string>();
  for (const s of scopedSensus) {
    const dt = String(s.tanggal || '').slice(0, 10);
    if (dt >= range.start && dt <= effectiveComplianceEnd) {
      uniqueSensusKeys.add(`${dt}|${s.kodeZona}|${s.sif}`);
    }
  }
  const filledShifts = uniqueSensusKeys.size;
  const sensusCompliance: RanapSensusComplianceSummary = {
    filled: filledShifts,
    expected: expectedShifts,
    pct: expectedShifts > 0 ? Number(((filledShifts / expectedShifts) * 100).toFixed(1)) : 0,
    sensusDayZoneCount: effWrap.sensusDayZoneCount,
    hpSource: effWrap.hpSource,
  };

  const periodEps = scopedEpisodes.filter(
    (e) =>
      (e.tglMasuk >= range.start && e.tglMasuk <= range.end) ||
      (e.tglKeluar && e.tglKeluar >= range.start && e.tglKeluar <= range.end)
  );
  const periodDischarged = scopedEpisodes.filter(
    (e) => e.statusRawat !== 'DIRAWAT' && e.tglKeluar && e.tglKeluar >= range.start && e.tglKeluar <= range.end
  );
  const periodLogs = scopedQuality.filter((q) => q.tanggal >= range.start && q.tanggal <= range.end);

  const asesmenPatuh = periodEps.filter((e) => e.statusAsesmen24J === 'Patuh').length;
  const identPatuh = periodEps.filter((e) => e.identifikasiPasien === 'Ya').length;
  const jatuhPatuh = periodEps.filter((e) => e.upayaCegahJatuh === 'Ya').length;
  const jatuhCacat = periodEps.filter((e) => e.kejadianJatuhCacat === 'Ya').length;
  const haisCount = periodEps.filter((e) => e.kejadianHais === 'Ya').length;
  const idoCount = periodEps.filter((e) => e.kejadianIdo === 'Ya').length;
  const apsCount = periodDischarged.filter((e) => e.caraKeluar.toLowerCase().includes('aps')).length;
  const transferWithTime = periodEps.filter((e) => e.durasiTransferMenit !== null);
  const transferPatuh = transferWithTime.filter((e) => (e.durasiTransferMenit ?? 999) <= settings.targetTransferMenit).length;
  const pulangWithTime = periodDischarged.filter((e) => e.durasiDokumenPulangMenit !== null);
  const pulangPatuh = pulangWithTime.filter((e) => (e.durasiDokumenPulangMenit ?? 999) <= settings.targetPulangMenit).length;
  const visitePatuh = periodLogs.filter((q) => q.statusVisite === 'Patuh').length;

  const indicators: RanapQualityIndicator[] = [
    buildQualityIndicator('IND-01', 'IMP-U', 'Kelengkapan Asesmen Awal Medis & Kep <= 24 Jam', asesmenPatuh, periodEps.length, settings.targetAsesmen24J, `>= ${settings.targetAsesmen24J}%`, 'min'),
    buildQualityIndicator('IND-02', 'INM', 'Kepatuhan Waktu Visite Dokter (06:00-14:00 WIB)', visitePatuh, periodLogs.length, settings.targetVisite, `>= ${settings.targetVisite}%`, 'min'),
    buildQualityIndicator('IND-03', 'INM', 'Kepatuhan Identifikasi Pasien', identPatuh, periodEps.length, settings.targetIdentifikasi, `>= ${settings.targetIdentifikasi}%`, 'min'),
    buildQualityIndicator('IND-04', 'INM', 'Kepatuhan Upaya Pencegahan Risiko Jatuh', jatuhPatuh, periodEps.length, settings.targetJatuh, `>= ${settings.targetJatuh}%`, 'min'),
    buildQualityIndicator('IND-05', 'SPM', 'Kejadian Pasien Jatuh Berakibat Kecacatan', jatuhCacat, periodEps.length, 0, '0%', 'max'),
    buildQualityIndicator('IND-06', 'SPM', 'Angka Kejadian Infeksi Nosokomial (HAIs)', haisCount, periodEps.length, settings.targetHaisMax, `<= ${settings.targetHaisMax}%`, 'max'),
    buildQualityIndicator('IND-07', 'SPM', 'Angka Infeksi Daerah Operasi (IDO)', idoCount, periodEps.length, 2, '<= 2%', 'max'),
    buildQualityIndicator('IND-08', 'SPM', 'Angka Pulang Atas Permintaan Sendiri (APS)', apsCount, periodDischarged.length, settings.targetApsMax, `<= ${settings.targetApsMax}%`, 'max'),
    buildQualityIndicator('IND-09', 'PERDIR', `Ketepatan Transfer Pasien Baru (<= ${settings.targetTransferMenit} mnt)`, transferPatuh, transferWithTime.length, 85, '>= 85%', 'min'),
    buildQualityIndicator('IND-10', 'PERDIR', `Ketepatan Dokumen Pulang (<= ${settings.targetPulangMenit} mnt)`, pulangPatuh, pulangWithTime.length, 85, '>= 85%', 'min'),
  ];

  // Top 10 ICD-10
  const icdMap = new Map<string, { kode: string; nama: string; jumlah: number }>();
  for (const ep of periodEps) {
    const k = (ep.kodeIcd10 || 'LAIN').trim().toUpperCase();
    const nama = ep.diagnosisMasuk || ep.diagnosisKeluar || k;
    const prev = icdMap.get(k);
    if (prev) prev.jumlah += 1;
    else icdMap.set(k, { kode: k, nama, jumlah: 1 });
  }
  const topIcd10 = Array.from(icdMap.values())
    .sort((a, b) => b.jumlah - a.jumlah)
    .slice(0, 10);

  const countBy = (items: string[]) => {
    const m = new Map<string, number>();
    for (const it of items) {
      const key = it.trim() || 'Lainnya';
      m.set(key, (m.get(key) || 0) + 1);
    }
    return Array.from(m.entries())
      .map(([label, jumlah]) => ({ label, jumlah }))
      .sort((a, b) => b.jumlah - a.jumlah);
  };

  const byJaminan = countBy(periodEps.map((e) => e.jenisJaminan));
  const byAsalMasuk = countBy(periodEps.map((e) => e.asalMasuk));
  const byCaraKeluar = countBy(periodDischarged.map((e) => e.caraKeluar));

  const byZone = RANAP_ZONES.map((z) => {
    const zBeds = beds.filter((b) => b.kodeZona === z.kode);
    const zEps = episodes.filter((e) => e.kodeZona === z.kode);
    const zSensus = sensusShifts.filter((s) => s.kodeZona === z.kode);
    const zEff = calcEfficiency(zEps, zBeds.length || z.totalBed, range.start, range.end, range.days, zSensus).metrics;
    const aktif = zBeds.filter((b) => b.statusBed === 'OCCUPIED').length;
    return {
      kodeZona: z.kode,
      namaZona: z.nama,
      totalBed: zBeds.length || z.totalBed,
      aktif,
      admisi: zEff.pasienMasuk,
      pulang: zEff.pasienKeluarTotal,
      bor: zEff.bor,
      alos: zEff.alos,
      toi: zEff.toi,
      bto: zEff.bto,
      ndr: zEff.ndr,
      gdr: zEff.gdr,
    };
  });

  const monthly: RanapMonthlyPoint[] = [];
  const asesmenAwalMonthly: RanapAsesmenMonthlyPoint[] = [];
  let totAsesNum = 0;
  let totAsesDenum = 0;

  for (let m = 1; m <= 12; m += 1) {
    const mm = String(m).padStart(2, '0');
    const lastDay = new Date(Date.UTC(year, m, 0)).getUTCDate();
    const mStart = `${year}-${mm}-01`;
    const mEnd = `${year}-${mm}-${String(lastDay).padStart(2, '0')}`;
    const mEff = calcEfficiency(scopedEpisodes, scopedBeds.length || 123, mStart, mEnd, lastDay, scopedSensus).metrics;
    const mEps = scopedEpisodes.filter((e) => e.tglMasuk >= mStart && e.tglMasuk <= mEnd);
    const mOut = scopedEpisodes.filter((e) => e.statusRawat !== 'DIRAWAT' && e.tglKeluar >= mStart && e.tglKeluar <= mEnd);
    const mLogs = scopedQuality.filter((q) => q.tanggal >= mStart && q.tanggal <= mEnd);
    const mTr = mEps.filter((e) => e.durasiTransferMenit !== null);
    const mPl = mOut.filter((e) => e.durasiDokumenPulangMenit !== null);
    const mAsesNum = mEps.filter((e) => e.statusAsesmen24J === 'Patuh').length;
    const mAsesDenum = mEps.length;
    const mAsesPct = mAsesDenum > 0 ? Number(((mAsesNum / mAsesDenum) * 100).toFixed(2)) : 0;
    totAsesNum += mAsesNum;
    totAsesDenum += mAsesDenum;

    asesmenAwalMonthly.push({
      monthIndex: m,
      shortLabel: MONTH_SHORT_ID[m - 1],
      num: mAsesNum,
      denum: mAsesDenum,
      pct: mAsesPct,
      target: settings.targetAsesmen24J,
      status: mAsesDenum === 0 ? '' : mAsesPct >= settings.targetAsesmen24J ? 'TERCAPAI' : 'BELUM TERCAPAI',
    });

    monthly.push({
      monthIndex: m,
      label: `${MONTH_LABELS_ID[m - 1]} ${year}`,
      shortLabel: MONTH_SHORT_ID[m - 1],
      admisi: mEff.pasienMasuk,
      pulang: mEff.pasienKeluarTotal,
      hariPerawatan: mEff.hariPerawatan,
      bor: mEff.bor,
      alos: mEff.alos,
      toi: mEff.toi,
      bto: mEff.bto,
      ndr: mEff.ndr,
      gdr: mEff.gdr,
      transferPatuhPct: mTr.length > 0 ? Number(((mTr.filter((e) => (e.durasiTransferMenit ?? 999) <= settings.targetTransferMenit).length / mTr.length) * 100).toFixed(1)) : 0,
      pulangPatuhPct: mPl.length > 0 ? Number(((mPl.filter((e) => (e.durasiDokumenPulangMenit ?? 999) <= settings.targetPulangMenit).length / mPl.length) * 100).toFixed(1)) : 0,
      visitePatuhPct: mLogs.length > 0 ? Number(((mLogs.filter((q) => q.statusVisite === 'Patuh').length / mLogs.length) * 100).toFixed(1)) : 0,
      asesmen24JPct: mAsesDenum > 0 ? Number(((mAsesNum / mAsesDenum) * 100).toFixed(1)) : 0,
      apsCount: mOut.filter((e) => e.caraKeluar.toLowerCase().includes('aps')).length,
      haisCount: mEps.filter((e) => e.kejadianHais === 'Ya').length,
      meninggalCount: mEff.pasienMeninggalKurang48 + mEff.pasienMeninggalLebih48,
    });
  }

  const totAsesPct = totAsesDenum > 0 ? Number(((totAsesNum / totAsesDenum) * 100).toFixed(2)) : 0;
  const asesmenAwalTotal = {
    num: totAsesNum,
    denum: totAsesDenum,
    pct: totAsesPct,
    target: settings.targetAsesmen24J,
    status: (totAsesDenum === 0 ? '' : totAsesPct >= settings.targetAsesmen24J ? 'TERCAPAI' : 'BELUM TERCAPAI') as '' | 'TERCAPAI' | 'BELUM TERCAPAI',
  };

  // 16 Annual Monthly Series (Januari - Desember, strictly Non-Bayi RG)
  const yearStr = String(year);
  const yearZoneIn = scopedEpisodes.filter((e) => e.tglMasuk.slice(0, 4) === yearStr);
  const yearZoneOut = scopedEpisodes.filter(
    (e) => e.statusRawat !== 'DIRAWAT' && e.tglKeluar && e.tglKeluar.slice(0, 4) === yearStr
  );
  const outOrIn = yearZoneOut.length > 0 ? yearZoneOut : yearZoneIn;
  const mIdxMasuk = (e: RanapEpisode) => Number(e.tglMasuk.slice(5, 7)) - 1;
  const mIdxKeluar = (e: RanapEpisode) => Number((e.tglKeluar || e.tglMasuk).slice(5, 7)) - 1;
  const mIdxOutOrIn = (e: RanapEpisode) =>
    e.tglKeluar && e.tglKeluar.slice(0, 4) === yearStr ? Number(e.tglKeluar.slice(5, 7)) - 1 : mIdxMasuk(e);

  const annualSeries: RanapAnnualSeriesItem[] = [
    makeAnnualSeries('sif', '1. Kunjungan per Shift (SIF)', 'demografi', ['SIF 1', 'SIF 2', 'SIF 3'], yearZoneIn, mIdxMasuk, (e) => e.sifMasuk || 'SIF 1'),
    makeAnnualSeries('usia', '2. Kategori Usia Pasien', 'demografi', ['Balita', 'Anak', 'Dewasa', 'Lansia'], yearZoneIn, mIdxMasuk, (e) => (e.kategoriUsia === 'Neonatus' ? 'Balita' : e.kategoriUsia || 'Dewasa')),
    makeAnnualSeries('gender', '3. Jenis Kelamin', 'demografi', ['Laki-laki', 'Perempuan'], yearZoneIn, mIdxMasuk, (e) => e.jenisKelamin),
    makeAnnualSeries('jaminan', '4. Jenis Jaminan Pembiayaan', 'demografi', references.jaminan, yearZoneIn, mIdxMasuk, (e) => e.jenisJaminan || 'BPJS Kesehatan'),
    makeAnnualSeries('asal', '5. Asal Pasien Masuk', 'demografi', references.asalMasuk, yearZoneIn, mIdxMasuk, (e) => e.asalMasuk || 'IGD'),
    makeAnnualSeries('asalFaskes', '6. Asal Faskes Perujuk', 'demografi', references.asalFaskes, yearZoneIn, mIdxMasuk, (e) => e.asalFaskes || 'Datang Sendiri'),
    makeAnnualSeries('kunjungan', '7. Jenis Kunjungan (Baru / Lama)', 'demografi', ['Baru', 'Lama'], yearZoneIn, mIdxMasuk, (e) => e.jenisKunjungan || 'Baru'),
    makeAnnualSeries('dpjp', '8. Distribusi Pasien per DPJP', 'klinis', [], yearZoneIn, mIdxMasuk, (e) => e.dpjp || 'Lainnya'),
    makeAnnualSeries('spesialisasi', '9. Distribusi per Spesialisasi', 'klinis', [], yearZoneIn, mIdxMasuk, (e) => e.spesialisasi || 'Lainnya'),
    makeAnnualSeries('caraKeluar', '10. Cara Keluar Pasien', 'klinis', references.caraKeluar, yearZoneOut, mIdxKeluar, (e) => e.caraKeluar || 'Pulang Sembuh / Perbaikan'),
    makeAnnualSeries('alasanRujuk', '11. Alasan Rujuk Eksternal', 'klinis', RANAP_ALASAN_RUJUK_LIST, outOrIn, mIdxOutOrIn, (e) => normalizeAlasanRujuk(e.alasanRujuk, e.caraKeluar)),
    makeAnnualSeries('alasanAps', '12. Alasan Pulang Paksa (APS)', 'klinis', RANAP_ALASAN_APS_LIST, outOrIn, mIdxOutOrIn, (e) => normalizeAlasanAps(e.alasanAps, e.caraKeluar)),
    makeAnnualSeries(
      'jenisInsiden',
      '13. Jenis Insiden Keselamatan Pasien',
      'keselamatan',
      ['Tidak Cedera', 'Kondisi Potensial Cedera', 'Kejadian Nyaris Cedera', 'Kejadian Tidak Cedera', 'Kejadian Tidak Diharapkan', 'Sentinel'],
      yearZoneIn,
      mIdxMasuk,
      (e) => normalizeIncidentLabel(e.jenisInsiden)
    ),
    makeAnnualSeries(
      'sasaranKeselamatan',
      '14. Sasaran Keselamatan Pasien (SKP)',
      'keselamatan',
      ['Identitas Pasien', 'Komunikasi Efektif', 'Keamanan Obat', 'Tepat Operasi', 'Risiko Infeksi', 'Pasien Jatuh', 'Tidak Ada'],
      yearZoneIn,
      mIdxMasuk,
      (e) => normalizeSkpLabel(e.sasaranKeselamatan, e.identifikasiPasien)
    ),
    makeAnnualSeries('statusPasien', '15. Status Pasien (Infeksius / Non Infeksius)', 'keselamatan', ['Infeksius', 'Non Infeksius'], yearZoneIn, mIdxMasuk, (e) =>
      e.statusPasien || (e.kasusTb === 'Ya' || e.kelasPerawatan === 'ISO' ? 'Infeksius' : 'Non Infeksius')
    ),
    makeAnnualSeries(
      'surveilancePpi',
      '16. Surveilans PPI (HAIs)',
      'keselamatan',
      ['Phlebitis', 'Infeksi Saluran Darah', 'Infeksi Saluran Kemih', 'Infeksi Daerah Operasi', 'Hospital Acquired Pneumonia', 'Ventilator Acquired Pneumonia', 'Tidak Ada'],
      yearZoneIn,
      mIdxMasuk,
      (e) => normalizePpiLabel(e.surveilancePpi, e.kejadianIdo, e.kejadianHais)
    ),
  ];

  const bayiRawatGabung = computeRanapBayiSummary(bayiList, zoneScope, range.start, range.end);
  const rtlAuto = generateRanapRtlAuto(efficiency, indicators, settings, bayiRawatGabung, sensusCompliance);

  const inEfficientRegion =
    efficiency.bor >= settings.borMin &&
    efficiency.bor <= settings.borMax &&
    efficiency.alos >= settings.alosMin &&
    efficiency.alos <= settings.alosMax &&
    efficiency.toi >= settings.toiMin &&
    efficiency.toi <= settings.toiMax;

  return {
    scopeLabel: zoneScope === 'ALL' ? `Semua 5 Zona Rawat Inap (${scopedBeds.length || 123} Bed)` : `${RANAP_ZONE_MAP[zoneScope].nama} (${scopedBeds.length} Bed)`,
    periodLabel: range.label,
    year,
    efficiency,
    indicators,
    topIcd10,
    byJaminan,
    byAsalMasuk,
    byCaraKeluar,
    byZone,
    monthly,
    annualSeries,
    asesmenAwalMonthly,
    asesmenAwalTotal,
    bayiRawatGabung,
    sensusCompliance,
    rtlAuto,
    barberJohnsonPoint: {
      toi: efficiency.toi,
      alos: efficiency.alos,
      bor: efficiency.bor,
      btoAnnualized: efficiency.btoAnnualized,
      inEfficientRegion,
    },
  };
}
