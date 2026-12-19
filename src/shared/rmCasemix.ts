import {
  DoctorMasterItem,
  RmClaimInap,
  RmClaimJalan,
  RmClaimPending,
  RmCodingStatus,
  RmDataLock,
  RmFinalStatus,
  RmLockModuleScope,
  RmPendingStage,
  UserProfile,
} from './types.ts';
import { INPATIENT_ZONES } from './inpatientRooms.ts';
import { DEFAULT_DOCTORS } from './unitsData.ts';

/* ============================================================================
 * RBAC Helpers — Unit Rekam Medis (RM)
 * ============================================================================ */

export function canAccessRmModule(user: UserProfile | null | undefined): boolean {
  if (!user) return false;
  if (user.role === 'SUPER_ADMIN' || user.role === 'MANAJEMEN') return true;
  if (user.unitCode === 'ALL' || user.unitCode === 'RM') return true;
  return false;
}

export function canWriteRm(user: UserProfile | null | undefined): boolean {
  if (!user) return false;
  if (user.role === 'SUPER_ADMIN' || user.role === 'MANAJEMEN') return true;
  return user.unitCode === 'RM';
}

export function canDeleteRm(user: UserProfile | null | undefined): boolean {
  if (!user) return false;
  if (user.role === 'SUPER_ADMIN' || user.role === 'MANAJEMEN') return true;
  return user.unitCode === 'RM' && user.role === 'KEPALA_UNIT';
}

export function canManageRmLocks(user: UserProfile | null | undefined): boolean {
  return Boolean(user && user.role === 'SUPER_ADMIN');
}

/* ============================================================================
 * Display & Label Constants
 * ============================================================================ */

export const RM_LOCK_SCOPE_LABELS: Record<RmLockModuleScope, string> = {
  ALL: 'Semua Modul RM',
  CBGS_REGULER: 'CBGS Reguler (Ranap & Rajal/IGD)',
  PENDING_1: 'Pending Tahap 1',
  PENDING_2: 'Pending Tahap 2',
};

export const RM_LOCK_SCOPES: RmLockModuleScope[] = [
  'ALL',
  'CBGS_REGULER',
  'PENDING_1',
  'PENDING_2',
];

export const RM_OUTPATIENT_POLI_LIST = [
  'IGD',
  'PONEK / VK',
  'Poli Penyakit Dalam',
  'Poli Kebidanan & Kandungan',
  'Poli Anak',
  'Poli Bedah',
  'Poli Saraf',
  'Poli Jantung',
  'Poli Paru',
  'Poli Mata',
  'Poli THT',
  'Poli Kulit & Kelamin',
  'Poli Gigi & Mulut',
  'Poli Orthopedi',
  'Poli Rehab Medik',
  'Hemodialisa',
];

export const RM_KELAS_LIST = ['Kelas 1', 'Kelas 2', 'Kelas 3', 'VIP', 'VVIP', 'ISO', 'ICU', 'NICU/PICU'];

export const RM_TINDAK_LANJUT_OPTIONS = [
  'Pulang',
  'Pulang Sehat / Sembuh',
  'Kontrol Poliklinik',
  'Kembali ke FKTP',
  'Rujuk PRB',
  'Konsul Internal',
  'Rawat Bersama (2 DPJP)',
  'Rujuk Eksternal',
  'Dirawat / Rawat Inap',
  'Rawat Inap Terjadwal',
  'Atas Permintaan Sendiri (APS)',
  'Meninggal',
];

export const RM_RS_RUJUKAN_OPTIONS = [
  'RSUD Karawang - Kab. Karawang',
  'RS Bayukarta - Kab. Karawang',
  'RS Primaya Karawang - Kab. Karawang',
  'RS Hermina Karawang - Kab. Karawang',
  'RS Lira Medika - Kab. Karawang',
  'RS Mandaya Karawang - Kab. Karawang',
  'RS Rosela Karawang - Kab. Karawang',
  'RS Hastien - Kab. Karawang',
  'RS Dewi Sri - Kab. Karawang',
  'RS Karya Husada - Kab. Karawang',
  'RS Islam Karawang - Kab. Karawang',
  'RS Izza - Kab. Karawang',
  'RSUP Dr. Hasan Sadikin (RSHS) - Kota Bandung',
  'RSUPN Dr. Cipto Mangunkusumo (RSCM) - Kota Jakarta Pusat',
  'RSUP Persahabatan - Kota Jakarta Timur',
  'RS Jantung dan Pembuluh Darah Harapan Kita - Kota Jakarta Barat',
  'RS Kanker Dharmais - Kota Jakarta Barat',
  'RS Mata Cicendo - Kota Bandung',
];

export interface RmPeriodDateFilter {
  hari: string; // 'ALL' | '01'..'31'
  bulan: string; // 'ALL' | '01'..'12'
  triwulan: string; // 'ALL' | 'Q1' | 'Q2' | 'Q3' | 'Q4'
  tahun: string; // 'ALL' | '2026' | ...
  kalender: string; // '' | 'YYYY-MM-DD'
}

export function getQuarterFromMonth(monthNum: number): 'Q1' | 'Q2' | 'Q3' | 'Q4' {
  if (monthNum <= 3) return 'Q1';
  if (monthNum <= 6) return 'Q2';
  if (monthNum <= 9) return 'Q3';
  return 'Q4';
}

export function matchesRmPeriodDateFilter(dateIso: string, periodYm: string, f: RmPeriodDateFilter): boolean {
  const cleanDate = normalizeRmDate(dateIso);
  const ym = cleanDate ? cleanDate.slice(0, 7) : normalizeLockPeriodYm(periodYm);
  const yr = ym ? ym.slice(0, 4) : '';
  const mo = ym ? ym.slice(5, 7) : '';
  const dy = cleanDate ? cleanDate.slice(8, 10) : '';

  if (f.kalender) {
    return cleanDate === f.kalender;
  }
  if (f.tahun !== 'ALL' && yr !== f.tahun) return false;
  if (f.triwulan !== 'ALL') {
    const moNum = Number(mo);
    if (!moNum || getQuarterFromMonth(moNum) !== f.triwulan) return false;
  }
  if (f.bulan !== 'ALL' && mo !== f.bulan) return false;
  if (f.hari !== 'ALL' && dy !== f.hari) return false;
  return true;
}

export function computeUsiaPasien(tglLahirIso: string, refDateIso?: string): string {
  const birth = normalizeRmDate(tglLahirIso);
  if (!birth) return '';
  const ref = normalizeRmDate(refDateIso) || new Date().toISOString().slice(0, 10);
  const b = new Date(`${birth}T00:00:00Z`);
  const r = new Date(`${ref}T00:00:00Z`);
  if (Number.isNaN(b.getTime()) || Number.isNaN(r.getTime()) || b > r) return '';

  let years = r.getUTCFullYear() - b.getUTCFullYear();
  let months = r.getUTCMonth() - b.getUTCMonth();
  let days = r.getUTCDate() - b.getUTCDate();
  if (days < 0) {
    const prevMonthLastDay = new Date(Date.UTC(r.getUTCFullYear(), r.getUTCMonth(), 0)).getUTCDate();
    days += prevMonthLastDay;
    months -= 1;
  }
  if (months < 0) {
    months += 12;
    years -= 1;
  }
  if (years >= 2) return `${years} thn`;
  if (years === 1) return months > 0 ? `1 thn ${months} bln` : '1 thn';
  if (months >= 1) return days > 0 ? `${months} bln ${days} hr` : `${months} bln`;
  return `${Math.max(0, days)} hr`;
}

export function suggestGenderFromName(namaPasien: string): 'Laki-laki' | 'Perempuan' | '' {
  const s = String(namaPasien || '').trim().toUpperCase();
  if (/^(TN\.?|BPK\.?|BAPAK|SDR\.?|MR\.?)\s/.test(s)) return 'Laki-laki';
  if (/^(NY\.?|NN\.?|IBU|SDRI\.?|MRS\.?|MS\.?)\s/.test(s)) return 'Perempuan';
  return '';
}

export function buildKonsulSepId(parentSep?: string, noRm?: string, isRanap?: boolean): string {
  const prefix = isRanap ? 'RB' : 'KONSUL';
  const base = extractCanonicalBpjsSep(parentSep) || normalizeRmKey(noRm) || Date.now().toString(36).toUpperCase();
  const suffix = String(Math.floor(100 + Math.random() * 899));
  return `${prefix}_${base.slice(-8)}_${suffix}`;
}

/* ============================================================================
 * Period Lock Guards (Kunci Periode Bulanan — Tanpa Verifikasi Berkas)
 * ============================================================================ */

export function normalizeLockPeriodYm(rawPeriod: unknown): string {
  const s = String(rawPeriod || '').trim();
  const mIso = s.match(/^(\d{4})-(\d{1,2})/);
  if (mIso) {
    const yr = Number(mIso[1]);
    const mo = Number(mIso[2]);
    if (yr >= 2000 && yr <= 2100 && mo >= 1 && mo <= 12) {
      return `${yr}-${String(mo).padStart(2, '0')}`;
    }
  }
  const mSlash = s.match(/^(\d{1,2})[/-](\d{4})$/);
  if (mSlash) {
    const mo = Number(mSlash[1]);
    const yr = Number(mSlash[2]);
    if (yr >= 2000 && yr <= 2100 && mo >= 1 && mo <= 12) {
      return `${yr}-${String(mo).padStart(2, '0')}`;
    }
  }
  return '';
}

export function formatPeriodYmLabel(periodYm: string): string {
  const ym = normalizeLockPeriodYm(periodYm);
  if (!ym) return periodYm || '-';
  const [y, m] = ym.split('-');
  const names = [
    'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
    'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember',
  ];
  const idx = Math.max(0, Math.min(11, Number(m) - 1));
  return `${names[idx]} ${y}`;
}

export function findActiveLockForPeriod(
  locks: RmDataLock[] | undefined | null,
  scope: Exclude<RmLockModuleScope, 'ALL'>,
  periodYm: string
): RmDataLock | null {
  if (!Array.isArray(locks) || locks.length === 0) return null;
  const ym = normalizeLockPeriodYm(periodYm);
  if (!ym) return null;
  return (
    locks.find(
      (l) =>
        l.isLocked &&
        l.periodYm === ym &&
        (l.moduleScope === 'ALL' || l.moduleScope === scope)
    ) || null
  );
}

export function buildLockId(scope: RmLockModuleScope, periodYm: string): string {
  return `${scope}__${normalizeLockPeriodYm(periodYm)}`;
}

/* ============================================================================
 * Smart BPJS SEP & Date Parsing (Anti-swap DD/MM vs MM/DD)
 * ============================================================================ */

export function extractCanonicalBpjsSep(rawSep: unknown): string {
  const s = String(rawSep || '').trim().toUpperCase().replace(/\s+/g, '');
  if (!s || s === '-') return '';
  const m = s.match(/(\d{4}[A-Z]\d{3}\d{4}[A-Z]\d{6})/);
  if (m) return m[1];
  const mLoose = s.match(/(\d{4}[A-Z]\d{3}\d{2}\d{2}[A-Z0-9]{7})/);
  if (mLoose) return mLoose[1];
  return '';
}

export function extractSepYearMonth(rawSep: unknown): { year: number; month: number; ym: string } | null {
  const clean = String(rawSep || '').trim().toUpperCase();
  if (!clean || clean === '-') return null;
  // Standard 19-char BPJS SEP: e.g. 0131R0410726V000725 -> MMYY at digits 9-12 (after 4 digits + 1 letter + 3 digits)
  const m = clean.match(/^\d{4}[A-Z]\d{3}(\d{2})(\d{2})/);
  if (m) {
    const mo = Number(m[1]);
    const yr = 2000 + Number(m[2]);
    if (mo >= 1 && mo <= 12 && yr >= 2020 && yr <= 2099) {
      return { year: yr, month: mo, ym: `${yr}-${String(mo).padStart(2, '0')}` };
    }
  }
  const mAlt = clean.match(/\d{4}[A-Z]\d{3}(\d{2})(\d{2})[A-Z]\d{6}/);
  if (mAlt) {
    const mo = Number(mAlt[1]);
    const yr = 2000 + Number(mAlt[2]);
    if (mo >= 1 && mo <= 12 && yr >= 2020 && yr <= 2099) {
      return { year: yr, month: mo, ym: `${yr}-${String(mo).padStart(2, '0')}` };
    }
  }
  return null;
}

export function normalizeRmDate(raw: unknown, sepHint?: string): string {
  if (raw === null || raw === undefined || raw === '') return '';
  if (typeof raw === 'number' && Number.isFinite(raw) && raw > 25000 && raw < 80000) {
    // Excel serial date (1900 epoch)
    const utcDays = Math.floor(raw - 25569);
    const dt = new Date(utcDays * 86400 * 1000);
    if (!Number.isNaN(dt.getTime())) {
      return dt.toISOString().slice(0, 10);
    }
  }
  if (raw instanceof Date && !Number.isNaN(raw.getTime())) {
    const y = raw.getFullYear();
    const m = String(raw.getMonth() + 1).padStart(2, '0');
    const d = String(raw.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }
  const s = String(raw).trim();
  if (!s || s === '-') return '';

  // ISO YYYY-MM-DD (optionally with time)
  const mIso = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (mIso) {
    const y = Number(mIso[1]);
    let mo = Number(mIso[2]);
    let d = Number(mIso[3]);
    // Fix common Excel swap when SEP month contradicts month/day
    const sepYm = extractSepYearMonth(sepHint);
    if (sepYm && y === sepYm.year && mo !== sepYm.month && d === sepYm.month && mo <= 12) {
      const tmp = mo;
      mo = d;
      d = tmp;
    }
    if (y >= 1900 && y <= 2100 && mo >= 1 && mo <= 12 && d >= 1 && d <= 31) {
      return `${y}-${String(mo).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    }
  }

  // DD/MM/YYYY or MM/DD/YYYY (smart swap check using SEP MMYY)
  const mDmy = s.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})/);
  if (mDmy) {
    let a = Number(mDmy[1]);
    let b = Number(mDmy[2]);
    const y = Number(mDmy[3]);
    const sepYm = extractSepYearMonth(sepHint);
    if (a <= 12 && b <= 12 && sepYm && y === sepYm.year) {
      if (a === sepYm.month && b !== sepYm.month) {
        // MM/DD/YYYY detected
        const tmp = a;
        a = b;
        b = tmp;
      }
    } else if (b > 12 && a <= 12) {
      // Clearly MM/DD/YYYY
      const tmp = a;
      a = b;
      b = tmp;
    }
    if (y >= 1900 && y <= 2100 && b >= 1 && b <= 12 && a >= 1 && a <= 31) {
      return `${y}-${String(b).padStart(2, '0')}-${String(a).padStart(2, '0')}`;
    }
  }

  // Indonesian short month text e.g. "12 Jul 2026"
  const mTxt = s.match(/(\d{1,2})\s+([A-Za-z]{3,9})\s+(\d{4})/);
  if (mTxt) {
    const day = Number(mTxt[1]);
    const monStr = mTxt[2].toLowerCase().slice(0, 3);
    const yr = Number(mTxt[3]);
    const monMap: Record<string, number> = {
      jan: 1, feb: 2, mar: 3, apr: 4, mei: 5, may: 5, jun: 6,
      jul: 7, agu: 8, aug: 8, sep: 9, okt: 10, oct: 10, nov: 11, des: 12, dec: 12,
    };
    const mo = monMap[monStr];
    if (mo && day >= 1 && day <= 31) {
      return `${yr}-${String(mo).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    }
  }

  // Fallback compact YYYYMMDD
  const mCompact = s.match(/^(\d{4})(\d{2})(\d{2})/);
  if (mCompact) {
    const y = Number(mCompact[1]);
    const mo = Number(mCompact[2]);
    const d = Number(mCompact[3]);
    if (y >= 1900 && y <= 2100 && mo >= 1 && mo <= 12 && d >= 1 && d <= 31) {
      return `${y}-${String(mo).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    }
  }

  return '';
}

export function extractPeriodYmFromRecord(
  tglAcuan?: string,
  tglPulang?: string,
  tglReg?: string,
  noSep?: string
): string {
  for (const c of [tglAcuan, tglPulang, tglReg]) {
    const norm = normalizeRmDate(c, noSep);
    if (norm) return norm.slice(0, 7);
  }
  const sepYm = extractSepYearMonth(noSep);
  if (sepYm) return sepYm.ym;
  return new Date().toISOString().slice(0, 7);
}

export function formatRmMoney(val: number): string {
  const n = Number(val || 0);
  if (!Number.isFinite(n)) return 'Rp 0';
  return `Rp ${Math.round(n).toLocaleString('id-ID')}`;
}

export function parseTarifNumber(raw: unknown): number {
  if (typeof raw === 'number' && Number.isFinite(raw)) return Math.max(0, Math.round(raw));
  const s = String(raw || '').trim();
  if (!s || s === '-') return 0;
  // Remove Rp, spaces
  const cleaned = s.replace(/rp\.?/gi, '').replace(/\s+/g, '');
  if (!cleaned) return 0;
  // Indonesian thousands separator e.g. 4.500.000,50
  if (cleaned.includes('.') && cleaned.includes(',')) {
    const lastDot = cleaned.lastIndexOf('.');
    const lastComma = cleaned.lastIndexOf(',');
    if (lastComma > lastDot) {
      return Math.max(0, Math.round(Number(cleaned.replace(/\./g, '').replace(',', '.')) || 0));
    }
    return Math.max(0, Math.round(Number(cleaned.replace(/,/g, '')) || 0));
  }
  if (/^\d{1,3}(\.\d{3})+$/.test(cleaned)) {
    return Math.max(0, Math.round(Number(cleaned.replace(/\./g, '')) || 0));
  }
  if (/^\d{1,3}(,\d{3})+$/.test(cleaned)) {
    return Math.max(0, Math.round(Number(cleaned.replace(/,/g, '')) || 0));
  }
  const num = Number(cleaned.replace(/[^0-9.-]/g, ''));
  return Number.isFinite(num) ? Math.max(0, Math.round(num)) : 0;
}

/* ============================================================================
 * Entity Normalizers (23 RSUD Doctors, 5 Zones / 123 Beds, Poli, RS Rujukan)
 * ============================================================================ */

function coreDoctorKey(name: string): string {
  return String(name || '')
    .toLowerCase()
    .replace(/\b(dr\.?|drg\.?|sp\.?\s*[a-z]{1,6}|m\.?\s*kes|m\.?\s*ked|s\.?\s*ked|subsp\.?.*|fics|finasim|fi?ha)\b/gi, ' ')
    .replace(/[^a-z0-9]+/g, '')
    .trim();
}

export function normalizeDpjpName(raw: unknown, doctors?: DoctorMasterItem[]): string {
  const s = String(raw || '').trim();
  if (!s || s === '-') return '';
  const list = (doctors && doctors.length > 0 ? doctors : DEFAULT_DOCTORS).map((d) => d.nama);
  const inputCore = coreDoctorKey(s);
  if (!inputCore) return s;

  const exact = list.find((n) => n.toLowerCase() === s.toLowerCase());
  if (exact) return exact;

  for (const name of list) {
    const docCore = coreDoctorKey(name);
    if (docCore && (docCore === inputCore || docCore.includes(inputCore) || inputCore.includes(docCore))) {
      return name;
    }
  }
  return s;
}

export function normalizeInpatientRoom(raw: unknown): { namaRuangan: string; kelasRawat: string; nomorKamar: string } {
  const s = String(raw || '').trim();
  if (!s) return { namaRuangan: '', kelasRawat: '', nomorKamar: '' };
  const up = s.toUpperCase();

  // Extract room number if present (301..610, VVIP-1, VIP-2, ISOLASI-1)
  const mKamar = up.match(/\b(VVIP[- ]?\d|VIP[- ]?\d|ISOLASI[- ]?\d|[3-6]\d{2})\b/);
  const nomorKamar = mKamar ? mKamar[1].replace(/\s+/g, '-') : '';

  if (up.includes('ICU') || up.includes('ICCU') || up.includes('HCU')) {
    return { namaRuangan: 'ICU / HCU', kelasRawat: 'ICU', nomorKamar };
  }
  if (up.includes('NICU') || up.includes('PICU') || up.includes('PERINA')) {
    return { namaRuangan: 'NICU / PICU', kelasRawat: 'NICU/PICU', nomorKamar };
  }
  if (up.includes('VK') || up.includes('PONEK') || up.includes('BERSALIN')) {
    return { namaRuangan: 'PONEK / VK', kelasRawat: 'Kelas 3', nomorKamar };
  }

  // Match official 5 RSUD zones
  for (const z of INPATIENT_ZONES) {
    const zToken = z.zona.toUpperCase().replace(/^ZONA\s+/, '');
    if (up.includes(zToken)) {
      const roomMeta = nomorKamar ? z.rooms.find((r) => r.kamar.toUpperCase() === nomorKamar) : undefined;
      return { namaRuangan: z.zona, kelasRawat: roomMeta?.kelas || '', nomorKamar };
    }
    if (nomorKamar) {
      const roomMeta = z.rooms.find((r) => r.kamar.toUpperCase() === nomorKamar);
      if (roomMeta) {
        return { namaRuangan: z.zona, kelasRawat: roomMeta.kelas, nomorKamar: roomMeta.kamar };
      }
    }
  }

  return { namaRuangan: s, kelasRawat: '', nomorKamar };
}

export function normalizeOutpatientPoli(raw: unknown): string {
  const s = String(raw || '').trim();
  if (!s) return 'Poli Umum';
  const up = s.toUpperCase();
  if (up.includes('IGD') || up.includes('UGD') || up.includes('GAWAT DARURAT')) return 'IGD';
  if (up.includes('PONEK') || up.includes('VK') || up.includes('BERSALIN')) return 'PONEK / VK';
  if (up.includes('DALAM') || up.includes('INTERNA') || up === 'INT') return 'Poli Penyakit Dalam';
  if (up.includes('OBG') || up.includes('KEBIDANAN') || up.includes('KANDUNGAN')) return 'Poli Kebidanan & Kandungan';
  if (up.includes('ANAK') || up.includes('PED')) return 'Poli Anak';
  if (up.includes('BEDAH') && !up.includes('ORTHO')) return 'Poli Bedah';
  if (up.includes('SARAF') || up.includes('NEURO')) return 'Poli Saraf';
  if (up.includes('JANTUNG') || up.includes('KARDIO')) return 'Poli Jantung';
  if (up.includes('PARU') || up.includes('PULMO')) return 'Poli Paru';
  if (up.includes('MATA') || up.includes('OFTAL')) return 'Poli Mata';
  if (up.includes('THT')) return 'Poli THT';
  if (up.includes('KULIT') || up.includes('KELAMIN') || up.includes('DV')) return 'Poli Kulit & Kelamin';
  if (up.includes('GIGI')) return 'Poli Gigi & Mulut';
  if (up.includes('ORTHO') || up.includes('ORTO')) return 'Poli Orthopedi';
  if (up.includes('REHAB') || up.includes('FISIO')) return 'Poli Rehab Medik';
  if (up.includes('HEMODIALISA') || up === 'HD') return 'Hemodialisa';
  return s.startsWith('Poli') ? s : `Poli ${s}`;
}

export function normalizeRsRujukan(raw: unknown, tindakLanjut?: string): {
  rujukEksternal: 'Ya' | 'Tidak';
  rsRujukan: string;
} {
  const rs = String(raw || '').trim();
  const tl = String(tindakLanjut || '').trim();
  const combined = `${rs} ${tl}`.toUpperCase();
  if (!rs && !tl) return { rujukEksternal: 'Tidak', rsRujukan: '' };

  // Exclude FKTP / Puskesmas return visits from external hospital referral
  if (/(KEMBALI\s+KE\s+FKTP|PUSKESMAS|PKM\b|KLINIK\s+PRATAMA|BALAI\s+PENGOBATAN)/i.test(combined)) {
    return { rujukEksternal: 'Tidak', rsRujukan: '' };
  }

  const hasRujukSignal =
    /(DIRUJUK|RUJUK\s+KE|RUJUKAN\s+EKSTERNAL|\bRSUD\b|\bRSUP\b|\bRSAU\b|\bRSAD\b|\bRS\s+[A-Z]|\bRSHS\b|\bRSCM\b)/i.test(
      combined
    );
  if (!hasRujukSignal && (!rs || rs === '-')) {
    return { rujukEksternal: 'Tidak', rsRujukan: '' };
  }

  const clean = rs && rs !== '-' ? rs.replace(/\s+/g, ' ').trim() : '';
  let canon = clean;
  if (/KARAWANG/i.test(clean) && /RSUD/i.test(clean)) canon = 'RSUD Karawang';
  else if (/RSHS|HASAN\s+SADIKIN/i.test(clean)) canon = 'RSUP Dr. Hasan Sadikin';
  else if (/RSCM|CIPTO/i.test(clean)) canon = 'RSUPN Dr. Cipto Mangunkusumo';
  else if (/SUBANG/i.test(clean) && /RSUD/i.test(clean)) canon = 'RSUD Subang';
  else if (/BEKASI/i.test(clean) && /RSUD/i.test(clean)) canon = 'RSUD Bekasi';
  else if (/FATMAWATI/i.test(clean)) canon = 'RSUP Fatmawati';
  else if (/HASANAH|DELIMA|LIRA\s+MEDIKA/i.test(clean)) canon = clean;

  return { rujukEksternal: canon || hasRujukSignal ? 'Ya' : 'Tidak', rsRujukan: canon };
}

export function normalizeIcdList(raw: unknown): string {
  const s = String(raw || '').trim();
  if (!s || s === '-') return '';
  const tokens = s
    .split(/[;,|]+/)
    .map((t) => t.trim().toUpperCase())
    .filter((t) => t && t !== '-' && /^[A-Z0-9][A-Z0-9.]{1,8}$/.test(t));
  return Array.from(new Set(tokens)).join(', ');
}

export function splitIcdCodes(val: string | undefined | null): string[] {
  if (!val) return [];
  return String(val)
    .split(/[;,|]+/)
    .map((t) => t.trim().toUpperCase())
    .filter((t) => t && t !== '-');
}

export function isKonsulInternalRecord(noSep: string, jenisLayanan?: string): boolean {
  const s = String(noSep || '').trim().toUpperCase();
  const l = String(jenisLayanan || '').trim().toUpperCase();
  if (l === 'IGD') return false;
  return /^(KONSUL|RB)_/.test(s);
}

export function isBayiSehatRecord(noSep: string, namaPasien: string, jenisRawat: 'Rawat Inap' | 'Rawat Jalan'): boolean {
  if (jenisRawat !== 'Rawat Inap') return false;
  const s = String(noSep || '').trim();
  const n = String(namaPasien || '').trim().toUpperCase();
  return (!s || s === '-') && /^(BY\.?|BAYI)\b/.test(n);
}

/* ============================================================================
 * Coding Status & Completeness Evaluator (Tanpa Verifikasi Berkas & Tanpa PDF)
 * ============================================================================ */

export function computeCodingAndCompleteness(params: {
  jenisRawat: 'Rawat Inap' | 'Rawat Jalan';
  noSep: string;
  namaPasien: string;
  jenisLayanan?: string;
  tanggalAcuanKlaim: string;
  icd10: string;
  icd9: string;
  tarifInacbg: number;
  statusPending: 'Ya' | 'Tidak';
  forceKonsul?: boolean;
  forceBayiSehat?: boolean;
}): {
  statusKoding: RmCodingStatus;
  statusAkhir: RmFinalStatus;
  missingItems: string[];
  ketTidakLengkap: string;
  isKonsulInternal: boolean;
  isBayiSehat: boolean;
} {
  const cleanSep = String(params.noSep || '').trim();
  const isKonsulInternal =
    Boolean(params.forceKonsul) || isKonsulInternalRecord(cleanSep, params.jenisLayanan);
  const isBayiSehat =
    !isKonsulInternal &&
    (Boolean(params.forceBayiSehat) || isBayiSehatRecord(cleanSep, params.namaPasien, params.jenisRawat));
  const hasIcd10 = splitIcdCodes(params.icd10).length > 0;
  const hasIcd9 = splitIcdCodes(params.icd9).length > 0;
  const statusKoding: RmCodingStatus =
    hasIcd10 || ((isKonsulInternal || isBayiSehat) && hasIcd9) ? 'Sudah' : 'Belum';

  const missing: string[] = [];
  if (isKonsulInternal || isBayiSehat) {
    if (statusKoding !== 'Sudah') missing.push('Koding');
  } else {
    if (!cleanSep || cleanSep === '-') missing.push('No. SEP');
    if (!params.tanggalAcuanKlaim || params.tanggalAcuanKlaim === '-') missing.push('Tanggal Acuan');
    if (statusKoding !== 'Sudah') missing.push('Koding ICD');
    if (Number(params.tarifInacbg || 0) <= 0) missing.push('Tarif INA-CBG');
  }

  let statusAkhir: RmFinalStatus;
  if (params.statusPending === 'Ya') {
    statusAkhir = 'PENDING';
  } else {
    statusAkhir = missing.length === 0 ? 'LENGKAP' : 'BELUM LENGKAP';
  }

  const ketTidakLengkap =
    statusAkhir === 'PENDING'
      ? ''
      : missing.length === 0
        ? ''
        : missing.length === 1
          ? `Belum Input ${missing[0]}`
          : missing.length === 2
            ? `Belum Input ${missing[0]} & ${missing[1]}`
            : `Belum Input ${missing.slice(0, -1).join(', ')}, dan ${missing[missing.length - 1]}`;

  return { statusKoding, statusAkhir, missingItems: missing, ketTidakLengkap, isKonsulInternal, isBayiSehat };
}

export function normalizePendingStage(val: unknown): RmPendingStage | '' {
  const s = String(val || '').trim().toUpperCase();
  if (!s || s === '-') return '';
  if (/(TAHAP[\s_-]*2|KE[\s_-]*2|BATCH[\s_-]*2|^2$)/.test(s)) return 'Tahap_2';
  if (/(TAHAP[\s_-]*1|KE[\s_-]*1|BATCH[\s_-]*1|^1$)/.test(s)) return 'Tahap_1';
  return '';
}

export function normalizeRmKey(val: unknown): string {
  return String(val || '').trim().replace(/[^0-9]/g, '').replace(/^0+/, '');
}

export function dateDiffDays(aIso: string, bIso: string): number | null {
  if (!aIso || !bIso) return null;
  const da = Date.parse(`${aIso.slice(0, 10)}T00:00:00Z`);
  const db = Date.parse(`${bIso.slice(0, 10)}T00:00:00Z`);
  if (Number.isNaN(da) || Number.isNaN(db)) return null;
  return Math.round((db - da) / 86400000);
}

/**
 * Deduplikasi otomatis IGD / Rawat Jalan -> Masuk Rawat Inap (selisih <= 3 hari).
 */
export function markIgdToRanapDuplicates(
  jalanList: RmClaimJalan[],
  inapList: RmClaimInap[]
): { updatedJalan: RmClaimJalan[]; excludedCount: number } {
  const inapByRm = new Map<string, RmClaimInap[]>();
  for (const r of inapList) {
    const key = normalizeRmKey(r.noRm);
    if (!key) continue;
    const arr = inapByRm.get(key) || [];
    arr.push(r);
    inapByRm.set(key, arr);
  }

  let excludedCount = 0;
  const updatedJalan = jalanList.map((j) => {
    if (j.isKonsulInternal) return j;
    const key = normalizeRmKey(j.noRm);
    const candidates = key ? inapByRm.get(key) : undefined;
    if (!candidates || candidates.length === 0) {
      return j.masukRanapExcluded ? { ...j, masukRanapExcluded: false } : j;
    }
    const isIgd = j.jenisLayanan.toUpperCase() === 'IGD' || j.jenisLayanan.toUpperCase().includes('PONEK');
    const maxDiff = isIgd ? 3 : 1;
    const matched = candidates.some((inp) => {
      const diff = dateDiffDays(j.tanggalRegistrasi, inp.tanggalRegistrasi);
      return diff !== null && diff >= 0 && diff <= maxDiff;
    });
    if (matched) excludedCount++;
    return j.masukRanapExcluded === matched ? j : { ...j, masukRanapExcluded: matched };
  });

  return { updatedJalan, excludedCount };
}

/* ============================================================================
 * Smart Import Header Mapping Helpers (Excel Rekap, Semongko, TXT E-Klaim, Pending)
 * ============================================================================ */

function normHeader(h: unknown): string {
  return String(h || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

export function pickRowValue(row: Record<string, unknown>, aliases: string[]): unknown {
  const keys = Object.keys(row);
  const normAliases = aliases.map(normHeader);
  // 1) exact match
  for (const alias of normAliases) {
    const found = keys.find((k) => normHeader(k) === alias);
    if (found !== undefined && row[found] !== undefined && row[found] !== null && String(row[found]).trim() !== '') {
      return row[found];
    }
  }
  // 2) includes match
  for (const alias of normAliases) {
    if (alias.length < 3) continue;
    const found = keys.find((k) => normHeader(k).includes(alias));
    if (found !== undefined && row[found] !== undefined && row[found] !== null && String(row[found]).trim() !== '') {
      return row[found];
    }
  }
  return '';
}

export interface ParsedRmImportPayload {
  inapDrafts?: Partial<RmClaimInap>[];
  jalanDrafts?: Partial<RmClaimJalan>[];
  pendingDrafts?: Partial<RmClaimPending>[];
  eklaimDrafts?: Array<{
    noSep: string;
    icd10: string;
    icd9: string;
    tarifInacbg: number;
    ptd: string;
    dischargeStatus: string;
    tanggalPulang: string;
    namaPasien: string;
    noRm: string;
  }>;
  semongkoCount?: number;
  warnings: string[];
}

export function parseRekapInapRows(rows: Record<string, unknown>[], doctors?: DoctorMasterItem[]): ParsedRmImportPayload {
  const warnings: string[] = [];
  const inapDrafts: Partial<RmClaimInap>[] = [];

  rows.forEach((row, idx) => {
    const rawSep = String(pickRowValue(row, ['no sep', 'no_sep', 'sep', 'nomor sep']) || '').trim();
    const namaPasien = String(pickRowValue(row, ['nama pasien', 'nama_pasien', 'nama', 'pasien']) || '').trim();
    const noRm = String(pickRowValue(row, ['no rm', 'no_rm', 'mrn', 'rekam medis', 'no mr']) || '').trim();
    if (!namaPasien && !rawSep && !noRm) return;
    if (!namaPasien) {
      warnings.push(`Baris ${idx + 2}: nama pasien kosong, dilewati.`);
      return;
    }

    const canonSep = extractCanonicalBpjsSep(rawSep) || rawSep;
    const tglReg = normalizeRmDate(
      pickRowValue(row, ['tanggal registrasi', 'tgl registrasi', 'tgl masuk', 'tanggal masuk', 'admission date']),
      canonSep
    );
    const tglPulang = normalizeRmDate(
      pickRowValue(row, ['tanggal pulang', 'tgl pulang', 'discharge date', 'tgl keluar']),
      canonSep
    );
    const tglAcuan =
      normalizeRmDate(pickRowValue(row, ['tanggal acuan klaim', 'tgl acuan', 'tgl klaim', 'tanggal klaim']), canonSep) ||
      tglPulang ||
      tglReg;
    const periodYm = extractPeriodYmFromRecord(tglAcuan, tglPulang, tglReg, canonSep);

    const roomRaw = pickRowValue(row, ['nama ruangan', 'ruangan', 'bangsal', 'ward', 'ruang rawat']);
    const roomInfo = normalizeInpatientRoom(roomRaw);
    const icd10 = normalizeIcdList(pickRowValue(row, ['icd 10', 'icd10', 'diaglist', 'diagnosa', 'kode icd 10']));
    const icd9 = normalizeIcdList(pickRowValue(row, ['icd 9', 'icd9', 'proclist', 'prosedur', 'tindakan', 'kode icd 9']));
    const tarifInacbg = parseTarifNumber(pickRowValue(row, ['tarif inacbg', 'tarif', 'total tarif', 'ina cbg', 'nilai klaim']));
    const pendingRaw = String(pickRowValue(row, ['status pending', 'pending']) || '').toLowerCase();
    const statusPending: 'Ya' | 'Tidak' = pendingRaw === 'ya' || pendingRaw === 'pending' || pendingRaw === 'true' ? 'Ya' : 'Tidak';
    const rsInfo = normalizeRsRujukan(pickRowValue(row, ['rs rujukan', 'rujukan', 'faskes tujuan']));

    const evalRes = computeCodingAndCompleteness({
      jenisRawat: 'Rawat Inap',
      noSep: canonSep || '-',
      namaPasien,
      tanggalAcuanKlaim: tglAcuan,
      icd10,
      icd9,
      tarifInacbg,
      statusPending,
    });

    inapDrafts.push({
      noSep: canonSep || '-',
      namaPasien,
      noRm,
      hakKelas: String(pickRowValue(row, ['hak kelas', 'hak_kelas']) || '').trim(),
      namaRuangan: roomInfo.namaRuangan,
      nomorKamar: String(pickRowValue(row, ['nomor kamar', 'no kamar', 'kamar']) || roomInfo.nomorKamar).trim(),
      kelasRawat: String(pickRowValue(row, ['kelas rawat', 'kelas']) || roomInfo.kelasRawat).trim(),
      tanggalRegistrasi: tglReg,
      tanggalPulang: tglPulang,
      tanggalAcuanKlaim: tglAcuan,
      periodYm,
      namaDpjp: normalizeDpjpName(pickRowValue(row, ['nama dpjp', 'dpjp', 'dokter']), doctors),
      icd10,
      icd9,
      tarifInacbg: evalRes.isBayiSehat ? 0 : tarifInacbg,
      statusPending,
      alasanPending: String(pickRowValue(row, ['alasan pending', 'keterangan pending']) || '').trim(),
      rujukEksternal: rsInfo.rujukEksternal,
      rsRujukan: rsInfo.rsRujukan,
      statusKoding: evalRes.statusKoding,
      statusAkhir: evalRes.statusAkhir,
      isBayiSehat: evalRes.isBayiSehat,
      jenisKelamin: String(pickRowValue(row, ['jenis kelamin', 'jk', 'gender']) || '').toLowerCase().startsWith('p')
        ? 'Perempuan'
        : String(pickRowValue(row, ['jenis kelamin', 'jk', 'gender']) || '').toLowerCase().startsWith('l')
          ? 'Laki-laki'
          : '',
      tanggalLahir: normalizeRmDate(pickRowValue(row, ['tanggal lahir', 'tgl lahir', 'dob'])),
      usiaPasien: String(pickRowValue(row, ['usia', 'umur']) || '').trim(),
      catatan: String(pickRowValue(row, ['catatan', 'keterangan']) || '').trim(),
    });
  });

  return { inapDrafts, warnings };
}

export function parseRekapJalanRows(rows: Record<string, unknown>[], doctors?: DoctorMasterItem[]): ParsedRmImportPayload {
  const warnings: string[] = [];
  const jalanDrafts: Partial<RmClaimJalan>[] = [];

  rows.forEach((row, idx) => {
    const rawSep = String(pickRowValue(row, ['no sep', 'no_sep', 'sep', 'nomor sep']) || '').trim();
    const namaPasien = String(pickRowValue(row, ['nama pasien', 'nama_pasien', 'nama', 'pasien']) || '').trim();
    const noRm = String(pickRowValue(row, ['no rm', 'no_rm', 'mrn', 'rekam medis', 'no mr']) || '').trim();
    if (!namaPasien && !rawSep && !noRm) return;
    if (!namaPasien) {
      warnings.push(`Baris ${idx + 2}: nama pasien kosong, dilewati.`);
      return;
    }

    const canonSep = extractCanonicalBpjsSep(rawSep) || rawSep;
    const jenisLayanan = normalizeOutpatientPoli(pickRowValue(row, ['jenis layanan', 'poli', 'poliklinik', 'unit', 'instalasi']));
    const tglReg = normalizeRmDate(pickRowValue(row, ['tanggal registrasi', 'tgl registrasi', 'tgl kunjungan', 'tanggal']), canonSep);
    const tglAcuan = normalizeRmDate(pickRowValue(row, ['tanggal acuan klaim', 'tgl acuan', 'tgl klaim']), canonSep) || tglReg;
    const periodYm = extractPeriodYmFromRecord(tglAcuan, '', tglReg, canonSep);

    const icd10 = normalizeIcdList(pickRowValue(row, ['icd 10', 'icd10', 'diaglist', 'diagnosa']));
    const icd9 = normalizeIcdList(pickRowValue(row, ['icd 9', 'icd9', 'proclist', 'prosedur', 'tindakan']));
    const tarifInacbg = parseTarifNumber(pickRowValue(row, ['tarif inacbg', 'tarif', 'total tarif', 'ina cbg']));
    const pendingRaw = String(pickRowValue(row, ['status pending', 'pending']) || '').toLowerCase();
    const statusPending: 'Ya' | 'Tidak' = pendingRaw === 'ya' || pendingRaw === 'pending' || pendingRaw === 'true' ? 'Ya' : 'Tidak';
    const tindakLanjut = String(pickRowValue(row, ['tindak lanjut', 'cara pulang', 'disposition']) || '').trim();
    const rsInfo = normalizeRsRujukan(pickRowValue(row, ['rs rujukan', 'rujukan', 'faskes tujuan']), tindakLanjut);

    const evalRes = computeCodingAndCompleteness({
      jenisRawat: 'Rawat Jalan',
      noSep: canonSep || '-',
      namaPasien,
      jenisLayanan,
      tanggalAcuanKlaim: tglAcuan,
      icd10,
      icd9,
      tarifInacbg,
      statusPending,
    });

    jalanDrafts.push({
      noSep: canonSep || '-',
      parentSep: String(pickRowValue(row, ['parent sep', 'sep induk']) || '').trim(),
      namaPasien,
      noRm,
      jenisLayanan,
      tanggalRegistrasi: tglReg,
      tanggalAcuanKlaim: tglAcuan,
      periodYm,
      dpjp: normalizeDpjpName(pickRowValue(row, ['dpjp', 'nama dpjp', 'dokter']), doctors),
      icd10,
      icd9,
      tarifInacbg: evalRes.isKonsulInternal ? 0 : tarifInacbg,
      statusPending,
      alasanPending: String(pickRowValue(row, ['alasan pending', 'keterangan pending']) || '').trim(),
      rujukEksternal: rsInfo.rujukEksternal,
      rsRujukan: rsInfo.rsRujukan,
      tindakLanjut,
      statusKoding: evalRes.statusKoding,
      ketTidakLengkap: evalRes.ketTidakLengkap,
      statusAkhir: evalRes.statusAkhir,
      isKonsulInternal: evalRes.isKonsulInternal,
      masukRanapExcluded: false,
      jenisKelamin: String(pickRowValue(row, ['jenis kelamin', 'jk', 'gender']) || '').toLowerCase().startsWith('p')
        ? 'Perempuan'
        : String(pickRowValue(row, ['jenis kelamin', 'jk', 'gender']) || '').toLowerCase().startsWith('l')
          ? 'Laki-laki'
          : '',
      tanggalLahir: normalizeRmDate(pickRowValue(row, ['tanggal lahir', 'tgl lahir', 'dob'])),
      usiaPasien: String(pickRowValue(row, ['usia', 'umur']) || '').trim(),
      catatan: String(pickRowValue(row, ['catatan', 'keterangan']) || '').trim(),
    });
  });

  return { jalanDrafts, warnings };
}

/**
 * Aggregator file Semongko (penempatan / pindah kamar rawat inap):
 * menggabungkan perpindahan kamar satu episode menjadi tanggal masuk paling awal,
 * tanggal pulang paling akhir, dan ruangan/kamar/kelas terakhir.
 */
export function parseSemongkoRows(rows: Record<string, unknown>[], doctors?: DoctorMasterItem[]): ParsedRmImportPayload {
  const warnings: string[] = [];
  const grouped = new Map<string, Array<{
    noSep: string;
    noRm: string;
    namaPasien: string;
    tglMasuk: string;
    tglPulang: string;
    room: string;
    kamar: string;
    kelas: string;
    dpjp: string;
  }>>();

  rows.forEach((row) => {
    const rawSep = String(pickRowValue(row, ['no sep', 'sep', 'nomor sep']) || '').trim();
    const canonSep = extractCanonicalBpjsSep(rawSep) || rawSep;
    const noRm = String(pickRowValue(row, ['no rm', 'mrn', 'no mr', 'rekam medis']) || '').trim();
    const namaPasien = String(pickRowValue(row, ['nama pasien', 'nama', 'pasien']) || '').trim();
    if (!noRm && !canonSep) return;
    const key = canonSep && canonSep !== '-' ? `SEP:${canonSep}` : `RM:${normalizeRmKey(noRm)}`;
    const tglMasuk = normalizeRmDate(pickRowValue(row, ['tgl masuk', 'tanggal masuk', 'masuk ruangan', 'tgl registrasi']), canonSep);
    const tglPulang = normalizeRmDate(pickRowValue(row, ['tgl keluar', 'tanggal keluar', 'tgl pulang', 'keluar ruangan']), canonSep);
    const room = String(pickRowValue(row, ['ruangan', 'nama ruangan', 'bangsal', 'unit']) || '').trim();
    const kamar = String(pickRowValue(row, ['kamar', 'no kamar', 'nomor kamar', 'bed']) || '').trim();
    const kelas = String(pickRowValue(row, ['kelas', 'kelas rawat']) || '').trim();
    const dpjp = normalizeDpjpName(pickRowValue(row, ['dpjp', 'nama dpjp', 'dokter']), doctors);

    const arr = grouped.get(key) || [];
    arr.push({ noSep: canonSep || '-', noRm, namaPasien, tglMasuk, tglPulang, room, kamar, kelas, dpjp });
    grouped.set(key, arr);
  });

  const inapDrafts: Partial<RmClaimInap>[] = [];
  for (const [, events] of grouped) {
    const sorted = [...events].sort((a, b) => (a.tglMasuk || a.tglPulang).localeCompare(b.tglMasuk || b.tglPulang));
    const earliestIn = sorted.find((e) => e.tglMasuk)?.tglMasuk || '';
    const latestOut = [...sorted].reverse().find((e) => e.tglPulang)?.tglPulang || '';
    const finalEvt = sorted[sorted.length - 1];
    const normRoom = normalizeInpatientRoom(finalEvt.room || finalEvt.kamar);
    const tglAcuan = latestOut || earliestIn;
    const periodYm = extractPeriodYmFromRecord(tglAcuan, latestOut, earliestIn, finalEvt.noSep);

    inapDrafts.push({
      noSep: finalEvt.noSep,
      noRm: finalEvt.noRm,
      namaPasien: finalEvt.namaPasien || `Pasien RM ${finalEvt.noRm}`,
      namaRuangan: normRoom.namaRuangan,
      nomorKamar: finalEvt.kamar || normRoom.nomorKamar,
      kelasRawat: finalEvt.kelas || normRoom.kelasRawat,
      tanggalRegistrasi: earliestIn,
      tanggalPulang: latestOut,
      tanggalAcuanKlaim: tglAcuan,
      periodYm,
      namaDpjp: finalEvt.dpjp || sorted.find((e) => e.dpjp)?.dpjp || '',
      sourceImport: 'Semongko',
    });
  }

  if (inapDrafts.length === 0) {
    warnings.push('Tidak ditemukan baris penempatan kamar Semongko yang valid.');
  }
  return { inapDrafts, semongkoCount: inapDrafts.length, warnings };
}

/**
 * Parser TXT E-Klaim (TSV dengan header PTD, DISCHARGE_STATUS, DIAGLIST, PROCLIST, TOTAL_TARIF).
 */
export function parseTxtEklaimRows(rows: Record<string, unknown>[]): ParsedRmImportPayload {
  const warnings: string[] = [];
  const eklaimDrafts: NonNullable<ParsedRmImportPayload['eklaimDrafts']> = [];

  rows.forEach((row) => {
    const rawSep = String(pickRowValue(row, ['sep', 'no sep', 'nomor sep', 'nosep']) || '').trim();
    const canonSep = extractCanonicalBpjsSep(rawSep) || rawSep;
    if (!canonSep || canonSep === '-') return;
    const icd10 = normalizeIcdList(pickRowValue(row, ['diaglist', 'icd 10', 'icd10', 'diagnosis']));
    const icd9 = normalizeIcdList(pickRowValue(row, ['proclist', 'icd 9', 'icd9', 'procedure']));
    const tarifInacbg = parseTarifNumber(pickRowValue(row, ['total tarif', 'total_tarif', 'tarif inacbg', 'tarif', 'tarif rs']));
    const ptd = String(pickRowValue(row, ['ptd', 'jenis rawat']) || '').trim();
    const dischargeStatus = String(pickRowValue(row, ['discharge status', 'discharge_status', 'cara pulang']) || '').trim();
    const tanggalPulang = normalizeRmDate(pickRowValue(row, ['discharge date', 'discharge_date', 'tgl pulang', 'tanggal pulang']), canonSep);
    const namaPasien = String(pickRowValue(row, ['nama pasien', 'nama_pasien', 'nama']) || '').trim();
    const noRm = String(pickRowValue(row, ['mrn', 'no rm', 'no_rm']) || '').trim();

    eklaimDrafts.push({
      noSep: canonSep,
      icd10,
      icd9,
      tarifInacbg,
      ptd,
      dischargeStatus,
      tanggalPulang,
      namaPasien,
      noRm,
    });
  });

  if (eklaimDrafts.length === 0) {
    warnings.push('Tidak ditemukan baris TXT E-Klaim dengan kolom SEP yang valid.');
  }
  return { eklaimDrafts, warnings };
}

export function parsePendingRows(
  rows: Record<string, unknown>[],
  stage: RmPendingStage,
  doctors?: DoctorMasterItem[]
): ParsedRmImportPayload {
  const warnings: string[] = [];
  const pendingDrafts: Partial<RmClaimPending>[] = [];

  rows.forEach((row) => {
    const rawSep = String(pickRowValue(row, ['no sep', 'sep', 'nomor sep']) || '').trim();
    const canonSep = extractCanonicalBpjsSep(rawSep) || rawSep;
    const namaPasien = String(pickRowValue(row, ['nama pasien', 'nama', 'pasien']) || '').trim();
    if (!canonSep && !namaPasien) return;

    const jnsRaw = String(pickRowValue(row, ['jenis layanan', 'jenis rawat', 'rawat', 'layanan']) || '').toUpperCase();
    const jenisLayanan = jnsRaw.includes('INAP') || jnsRaw === 'RI' ? 'Rawat Inap' : 'Rawat Jalan';
    const tglReg = normalizeRmDate(pickRowValue(row, ['tanggal registrasi', 'tgl registrasi', 'tgl masuk']), canonSep);
    const tglPulang = normalizeRmDate(pickRowValue(row, ['tanggal pulang', 'tgl pulang', 'tgl keluar']), canonSep);
    const tglAcuan = normalizeRmDate(pickRowValue(row, ['tanggal acuan klaim', 'tgl acuan', 'tgl klaim']), canonSep) || tglPulang || tglReg;
    const icd10 = normalizeIcdList(pickRowValue(row, ['icd 10', 'icd10', 'diaglist', 'diagnosa']));
    const icd9 = normalizeIcdList(pickRowValue(row, ['icd 9', 'icd9', 'proclist', 'prosedur']));
    const tarifInacbg = parseTarifNumber(pickRowValue(row, ['tarif inacbg', 'tarif', 'total tarif']));

    pendingDrafts.push({
      tahap: stage,
      jenisLayanan,
      noSep: canonSep || '-',
      namaPasien: namaPasien || `Pasien ${canonSep}`,
      noRm: String(pickRowValue(row, ['no rm', 'mrn', 'no mr']) || '').trim(),
      namaRuangan: String(pickRowValue(row, ['nama ruangan', 'ruangan', 'poli']) || '').trim(),
      tanggalRegistrasi: tglReg,
      tanggalPulang: tglPulang,
      tanggalAcuanKlaim: tglAcuan,
      periodYm: extractPeriodYmFromRecord(tglAcuan, tglPulang, tglReg, canonSep),
      namaDpjp: normalizeDpjpName(pickRowValue(row, ['nama dpjp', 'dpjp', 'dokter']), doctors),
      icd10Asal: icd10,
      icd9Asal: icd9,
      tarifAsal: tarifInacbg,
      icd10,
      icd9,
      tarifInacbg,
      alasanPending: String(pickRowValue(row, ['alasan pending', 'alasan', 'keterangan pending', 'catatan verifikator']) || 'Konfirmasi koding & resume medis').trim(),
      statusKoding: icd10 ? 'Sudah' : 'Belum',
      statusRevisi: '',
      selesaiRevisi: false,
      catatan: String(pickRowValue(row, ['catatan', 'keterangan']) || '').trim(),
    });
  });

  if (pendingDrafts.length === 0) {
    warnings.push(`Tidak ditemukan baris Pending ${stage === 'Tahap_2' ? 'Tahap 2' : 'Tahap 1'} yang valid.`);
  }
  return { pendingDrafts, warnings };
}
