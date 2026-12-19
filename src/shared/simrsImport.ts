import {
  MasterDataBundle,
  PriorityLevel,
  ServiceRecord,
  ShiftCode,
  SimrsColumnMappingItem,
  SimrsDraftRowInput,
  SimrsImportDraftRow,
  SimrsImportFieldKey,
  UnitCode,
} from './types.ts';
import { ASAL_PASIEN_DEFAULT, JAMINAN_DEFAULT, UNIT_MAP } from './unitsData.ts';
import { detectActiveShift, normalizeIsoDate } from './dateUtils.ts';

export const MAX_SIMRS_IMPORT_ROWS = 300;
export const MAX_SIMRS_SPREADSHEET_BYTES = 5 * 1024 * 1024; // 5 MB
export const MAX_SIMRS_MEDIA_BYTES = 10 * 1024 * 1024; // 10 MB

export const ALLOWED_SIMRS_SPREADSHEET_EXTS = ['.xlsx', '.xls', '.csv'];
export const ALLOWED_SIMRS_MEDIA_MIMES = [
  'image/png',
  'image/jpeg',
  'image/jpg',
  'image/webp',
  'application/pdf',
];

export interface SimrsFieldMeta {
  key: SimrsImportFieldKey;
  label: string;
  required?: boolean;
  group: 'Utama' | 'Pasien' | 'Layanan' | 'Waktu & SLA' | 'Radiologi' | 'Catatan';
}

export const SIMRS_TARGET_FIELDS: SimrsFieldMeta[] = [
  { key: 'ignore', label: '— Abaikan kolom ini —', group: 'Utama' },
  { key: 'noRm', label: 'No. RM', required: true, group: 'Pasien' },
  { key: 'namaPasien', label: 'Nama Pasien', required: true, group: 'Pasien' },
  { key: 'tanggalMasuk', label: 'Tanggal Layanan', required: true, group: 'Utama' },
  { key: 'jenisPemeriksaan', label: 'Jenis Pemeriksaan / Tindakan', required: true, group: 'Layanan' },
  { key: 'modalitas', label: 'Modalitas / Kamar / Ruang / Bed', group: 'Layanan' },
  { key: 'dpjp', label: 'Dokter DPJP / Pengirim', group: 'Layanan' },
  { key: 'petugas', label: 'Petugas Pelaksana', group: 'Layanan' },
  { key: 'asalPasien', label: 'Asal Pasien / Poli', group: 'Pasien' },
  { key: 'jenisJaminan', label: 'Jaminan / Cara Bayar', group: 'Pasien' },
  { key: 'tanggalLahir', label: 'Tanggal Lahir', group: 'Pasien' },
  { key: 'usiaThn', label: 'Usia (Tahun)', group: 'Pasien' },
  { key: 'jenisKelamin', label: 'Jenis Kelamin', group: 'Pasien' },
  { key: 'prioritas', label: 'Prioritas (Normal/Cito/Kritis)', group: 'Layanan' },
  { key: 'sif', label: 'Shift (SIF 1/2/3)', group: 'Waktu & SLA' },
  { key: 'waktuDaftar', label: 'Jam Daftar / Order', group: 'Waktu & SLA' },
  { key: 'waktuFotoSelesai', label: 'Jam Foto / Tindakan Selesai', group: 'Waktu & SLA' },
  { key: 'waktuEkspertise', label: 'Jam Ekspertise / Verifikasi', group: 'Waktu & SLA' },
  { key: 'statusFilm', label: 'Status Film', group: 'Radiologi' },
  { key: 'ukuranFilm', label: 'Ukuran Film', group: 'Radiologi' },
  { key: 'jmlFilmTerpakai', label: 'Jml Film Terpakai', group: 'Radiologi' },
  { key: 'jmlFilmDitolak', label: 'Jml Film Reject', group: 'Radiologi' },
  { key: 'alasanReject', label: 'Alasan Reject Film', group: 'Radiologi' },
  { key: 'jumlahEkspose', label: 'Jumlah Ekspose', group: 'Radiologi' },
  { key: 'dosisMgy', label: 'Dosis (mGy)', group: 'Radiologi' },
  { key: 'catatanKlinis', label: 'Catatan Klinis / Diagnosa', group: 'Catatan' },
  { key: 'nilaiTambahan', label: 'Nilai Tambahan / Keterangan', group: 'Catatan' },
];

export const VALID_SIMRS_FIELD_KEYS = new Set<SimrsImportFieldKey>(
  SIMRS_TARGET_FIELDS.map((f) => f.key)
);

const HEADER_SYNONYMS: Array<{ field: SimrsImportFieldKey; patterns: RegExp[] }> = [
  { field: 'noRm', patterns: [/\bno\.?\s*rm\b/i, /\bnorm\b/i, /\bmrn\b/i, /rekam\s*medis/i, /medrec/i, /\bno\.?\s*cm\b/i, /\bno\.?\s*pasien\b/i] },
  { field: 'namaPasien', patterns: [/nama\s*pasien/i, /^nama$/i, /\bpasien\b/i, /patient\s*name/i] },
  { field: 'tanggalLahir', patterns: [/tgl\.?\s*lahir/i, /tanggal\s*lahir/i, /\bdob\b/i, /birth/i] },
  { field: 'tanggalMasuk', patterns: [/tgl\.?\s*masuk/i, /tanggal\s*masuk/i, /tgl\.?\s*periksa/i, /tgl\.?\s*layanan/i, /tgl\.?\s*tindakan/i, /tgl\.?\s*order/i, /tgl\.?\s*kunjungan/i, /^tanggal$/i, /^tgl$/i, /^date$/i] },
  { field: 'usiaThn', patterns: [/^usia/i, /^umur/i, /^age$/i] },
  { field: 'jenisKelamin', patterns: [/jenis\s*kelamin/i, /\bjk\b/i, /kelamin/i, /gender/i, /^sex$/i] },
  { field: 'asalPasien', patterns: [/asal\s*pasien/i, /poli\s*asal/i, /unit\s*asal/i, /ruang\s*asal/i, /instalasi\s*asal/i, /^asal$/i, /^poli$/i] },
  { field: 'jenisJaminan', patterns: [/jaminan/i, /cara\s*bayar/i, /penjamin/i, /asuransi/i, /pembayaran/i, /\bbpjs\b/i] },
  { field: 'dpjp', patterns: [/\bdpjp\b/i, /dokter/i, /dr\.?\s*pengirim/i, /spesialis/i, /konsulen/i] },
  { field: 'petugas', patterns: [/petugas/i, /radiografer/i, /perawat/i, /bidan/i, /analis/i, /apoteker/i, /operator/i, /pelaksana/i] },
  { field: 'modalitas', patterns: [/modalitas/i, /kamar/i, /bed/i, /ruang/i, /zona/i, /alat/i, /unit\s*layanan/i, /lokasi/i] },
  { field: 'jenisPemeriksaan', patterns: [/jenis\s*pemeriksaan/i, /pemeriksaan/i, /tindakan/i, /layanan/i, /prosedur/i, /item/i, /tarif/i, /diagnosa\s*utama/i, /obat/i, /menu\s*diet/i] },
  { field: 'prioritas', patterns: [/prioritas/i, /urgensi/i, /cito/i, /kritis/i, /sifat/i] },
  { field: 'sif', patterns: [/\bsif\b/i, /\bshift\b/i, /jaga/i] },
  { field: 'waktuDaftar', patterns: [/waktu\s*daftar/i, /jam\s*daftar/i, /jam\s*order/i, /jam\s*masuk/i, /mulai/i, /jam\s*registrasi/i, /pendaftaran/i] },
  { field: 'waktuFotoSelesai', patterns: [/jam\s*foto/i, /waktu\s*foto/i, /selesai\s*tindakan/i, /jam\s*tindakan/i, /jam\s*periksa/i] },
  { field: 'waktuEkspertise', patterns: [/ekspertise/i, /verifikasi/i, /jam\s*selesai/i, /waktu\s*selesai/i, /jam\s*hasil/i, /waktu\s*hasil/i, /acc/i, /validasi/i] },
  { field: 'statusFilm', patterns: [/status\s*film/i, /hasil\s*film/i] },
  { field: 'ukuranFilm', patterns: [/ukuran\s*film/i, /size\s*film/i] },
  { field: 'jmlFilmTerpakai', patterns: [/film\s*terpakai/i, /jml\s*film/i, /jumlah\s*film/i] },
  { field: 'jmlFilmDitolak', patterns: [/film\s*reject/i, /film\s*ditolak/i, /jml\s*reject/i, /jumlah\s*reject/i] },
  { field: 'alasanReject', patterns: [/alasan\s*reject/i, /penyebab\s*reject/i, /keterangan\s*reject/i] },
  { field: 'jumlahEkspose', patterns: [/ekspose/i, /expose/i] },
  { field: 'dosisMgy', patterns: [/dosis/i, /mgy/i] },
  { field: 'catatanKlinis', patterns: [/catatan\s*klinis/i, /indikasi/i, /keluhan/i, /diagnosa/i, /anamnes/i] },
  { field: 'nilaiTambahan', patterns: [/nilai\s*tambahan/i, /keterangan/i, /\bket\.?\b/i, /catatan$/i, /notes?/i, /hasil/i] },
];

export function inferSimrsColumnMappingLocal(
  headers: string[],
  sampleRow?: Record<string, unknown>
): SimrsColumnMappingItem[] {
  const used = new Set<SimrsImportFieldKey>();
  return headers.map((col) => {
    const clean = col.trim();
    let matched: SimrsImportFieldKey = 'ignore';
    let confidence: SimrsColumnMappingItem['confidence'] = 'low';

    for (const rule of HEADER_SYNONYMS) {
      if (used.has(rule.field)) continue;
      if (rule.patterns.some((re) => re.test(clean))) {
        matched = rule.field;
        confidence = 'high';
        used.add(rule.field);
        break;
      }
    }

    const sampleVal = sampleRow ? String(sampleRow[col] ?? '').trim().slice(0, 60) : '';
    return {
      sourceColumn: col,
      targetField: matched,
      confidence,
      sampleValue: sampleVal,
    };
  });
}

function normText(v: unknown): string {
  return String(v ?? '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ');
}

function normRm(v: unknown): string {
  return String(v ?? '')
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '');
}

export function buildDuplicateKey(
  unitCode: UnitCode,
  tanggalMasuk: string,
  noRm: string,
  jenisPemeriksaan: string
): string {
  return [
    unitCode,
    normalizeIsoDate(tanggalMasuk),
    normRm(noRm),
    normText(jenisPemeriksaan),
  ].join('|');
}

export function parseFlexibleDateToIso(raw: unknown, fallback = ''): string {
  if (raw === null || raw === undefined || raw === '') return fallback;

  // Handle Excel serial date numbers (e.g. 45678)
  if (typeof raw === 'number' && raw > 20000 && raw < 75000) {
    const epoch = new Date(Date.UTC(1899, 11, 30));
    const dt = new Date(epoch.getTime() + raw * 86400000);
    if (!isNaN(dt.getTime())) return dt.toISOString().slice(0, 10);
  }

  const s = String(raw).trim();
  if (!s) return fallback;

  // YYYY-MM-DD (or with time)
  const isoMatch = s.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})/);
  if (isoMatch) {
    const y = isoMatch[1];
    const m = isoMatch[2].padStart(2, '0');
    const d = isoMatch[3].padStart(2, '0');
    return `${y}-${m}-${d}`;
  }

  // DD/MM/YYYY or DD-MM-YYYY (Indonesian default)
  const dmyMatch = s.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})/);
  if (dmyMatch) {
    const d = dmyMatch[1].padStart(2, '0');
    const m = dmyMatch[2].padStart(2, '0');
    const y = dmyMatch[3];
    return `${y}-${m}-${d}`;
  }

  // Indonesian month names (e.g. "15 Jan 2026" or "15 Desember 2026")
  const months: Record<string, string> = {
    jan: '01', januari: '01',
    feb: '02', februari: '02',
    mar: '03', maret: '03',
    apr: '04', april: '04',
    mei: '05', may: '05',
    jun: '06', juni: '06',
    jul: '07', juli: '07',
    agu: '08', agt: '08', agustus: '08', aug: '08',
    sep: '09', sept: '09', september: '09',
    okt: '10', oktober: '10', oct: '10',
    nov: '11', november: '11',
    des: '12', desember: '12', dec: '12',
  };
  const named = s.toLowerCase().match(/(\d{1,2})\s+([a-z]+)\s+(\d{4})/);
  if (named && months[named[2]]) {
    return `${named[3]}-${months[named[2]]}-${named[1].padStart(2, '0')}`;
  }

  // Try numeric string Excel serial
  if (/^\d{5}(\.\d+)?$/.test(s)) {
    const num = parseFloat(s);
    if (num > 20000 && num < 75000) {
      const epoch = new Date(Date.UTC(1899, 11, 30));
      const dt = new Date(epoch.getTime() + num * 86400000);
      if (!isNaN(dt.getTime())) return dt.toISOString().slice(0, 10);
    }
  }

  return fallback;
}

export function parseFlexibleTime(raw: unknown, fallback = ''): string {
  if (raw === null || raw === undefined || raw === '') return fallback;

  // Excel fractional time (0 <= x < 1)
  if (typeof raw === 'number' && raw >= 0 && raw < 1) {
    const totalMins = Math.round(raw * 1440);
    const hh = String(Math.floor(totalMins / 60) % 24).padStart(2, '0');
    const mm = String(totalMins % 60).padStart(2, '0');
    return `${hh}:${mm}`;
  }

  const s = String(raw).trim();
  const m = s.match(/(\d{1,2})[:.](\d{2})/);
  if (m) {
    const hh = Math.min(23, Math.max(0, parseInt(m[1], 10)));
    const mm = Math.min(59, Math.max(0, parseInt(m[2], 10)));
    return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
  }
  return fallback;
}

function normalizeGender(raw: unknown): 'Laki-laki' | 'Perempuan' {
  const s = normText(raw);
  if (s === 'p' || s.startsWith('perem') || s === 'f' || s.startsWith('wan') || s.startsWith('female')) {
    return 'Perempuan';
  }
  return 'Laki-laki';
}

function normalizePriority(raw: unknown): PriorityLevel {
  const s = normText(raw);
  if (s.includes('kritis') || s.includes('emerg') || s.includes('stat')) return 'Kritis';
  if (s.includes('cito') || s.includes('urgent') || s.includes('segera')) return 'Cito';
  return 'Normal';
}

function normalizeShift(raw: unknown, waktuDaftar?: string): ShiftCode {
  const s = normText(raw);
  if (s.includes('1') || s.includes('pagi')) return 'SIF 1';
  if (s.includes('2') || s.includes('sore') || s.includes('siang')) return 'SIF 2';
  if (s.includes('3') || s.includes('malam')) return 'SIF 3';
  if (waktuDaftar && /^\d{2}:\d{2}$/.test(waktuDaftar)) {
    const h = parseInt(waktuDaftar.slice(0, 2), 10);
    if (h >= 7 && h < 14) return 'SIF 1';
    if (h >= 14 && h < 21) return 'SIF 2';
    return 'SIF 3';
  }
  return detectActiveShift();
}

function fuzzyMatchBest(value: string, candidates: string[]): string | null {
  const q = normText(value);
  if (!q || candidates.length === 0) return null;

  // Exact match
  const exact = candidates.find((c) => normText(c) === q);
  if (exact) return exact;

  // Strip titles for doctor matching (e.g. "dr. ", ", Sp.PD")
  const simplify = (s: string) =>
    normText(s)
      .replace(/^dr\.?\s*/i, '')
      .replace(/,?\s*sp\.[a-z-]+/gi, '')
      .replace(/,?\s*m\.?[a-z]+/gi, '')
      .replace(/[^a-z0-9\s]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();

  const sq = simplify(value);
  if (!sq) return null;

  const contained = candidates.find((c) => {
    const sc = simplify(c);
    return sc && (sc.includes(sq) || sq.includes(sc));
  });
  if (contained) return contained;

  // Token overlap score
  const qTokens = sq.split(' ').filter((t) => t.length >= 2);
  let bestCand: string | null = null;
  let bestScore = 0;
  for (const c of candidates) {
    const cTokens = simplify(c).split(' ').filter((t) => t.length >= 2);
    if (cTokens.length === 0) continue;
    let hits = 0;
    for (const qt of qTokens) {
      if (cTokens.some((ct) => ct === qt || ct.startsWith(qt) || qt.startsWith(ct))) hits++;
    }
    const score = hits / Math.max(qTokens.length, 1);
    if (score > bestScore && score >= 0.6) {
      bestScore = score;
      bestCand = c;
    }
  }
  return bestCand;
}

function normalizeStatusFilm(raw: unknown): ServiceRecord['statusFilm'] {
  const s = normText(raw);
  if (s.includes('reject') || s.includes('tolak') || s.includes('gagal')) return 'Reject';
  if (s.includes('baik') || s.includes('ok') || s.includes('cetak')) return 'Baik';
  return 'Tanpa Film (Digital)';
}

export function normalizeExtractedRow(
  raw: Record<string, unknown>,
  unitCode: UnitCode,
  master: MasterDataBundle,
  defaultStaffName: string
): SimrsDraftRowInput {
  const unitDef = UNIT_MAP[unitCode];
  const todayIso = new Date().toISOString().slice(0, 10);

  const tanggalMasuk = parseFlexibleDateToIso(raw.tanggalMasuk, todayIso);
  let tanggalLahir = parseFlexibleDateToIso(raw.tanggalLahir, '');
  if (!tanggalLahir && raw.usiaThn !== undefined && raw.usiaThn !== '') {
    const ageNum = parseInt(String(raw.usiaThn).replace(/\D/g, ''), 10);
    if (!isNaN(ageNum) && ageNum >= 0 && ageNum <= 125) {
      const yr = parseInt(tanggalMasuk.slice(0, 4), 10) - ageNum;
      tanggalLahir = `${yr}-01-15`;
    }
  }
  if (!tanggalLahir) tanggalLahir = '1985-01-15';

  const waktuDaftar = parseFlexibleTime(raw.waktuDaftar, '08:00');
  const waktuFotoSelesai = parseFlexibleTime(raw.waktuFotoSelesai, waktuDaftar);
  const waktuEkspertise = parseFlexibleTime(raw.waktuEkspertise, '');

  const doctorNames = master.dokterList.filter((d) => d.statusAktif).map((d) => d.nama);
  const rawDpjp = String(raw.dpjp ?? '').trim();
  const matchedDpjp = rawDpjp ? fuzzyMatchBest(rawDpjp, doctorNames) || rawDpjp : doctorNames[0] || '-';

  const unitModalities = master.modalitasList
    .filter((m) => m.unitCode === unitCode && m.statusAktif)
    .map((m) => m.nama);
  const locCandidates = unitModalities.length > 0 ? unitModalities : unitDef.defaultLocations;
  const rawMod = String(raw.modalitas ?? '').trim();
  const matchedMod = rawMod ? fuzzyMatchBest(rawMod, locCandidates) || rawMod : locCandidates[0] || '-';

  const unitExams = master.pemeriksaan
    .filter((e) => e.unitCode === unitCode && e.statusAktif)
    .map((e) => e.nama);
  const rawExam = String(raw.jenisPemeriksaan ?? '').trim();
  const matchedExam = rawExam ? fuzzyMatchBest(rawExam, unitExams) || rawExam : '';

  const asalCandidates = master.asalPasien.length > 0 ? master.asalPasien : ASAL_PASIEN_DEFAULT;
  const rawAsal = String(raw.asalPasien ?? '').trim();
  const matchedAsal = rawAsal ? fuzzyMatchBest(rawAsal, asalCandidates) || rawAsal : asalCandidates[0] || 'IGD';

  const jaminanCandidates = master.jaminan.length > 0 ? master.jaminan : JAMINAN_DEFAULT;
  const rawJaminan = String(raw.jenisJaminan ?? '').trim();
  const matchedJaminan = rawJaminan
    ? fuzzyMatchBest(rawJaminan, jaminanCandidates) || rawJaminan
    : jaminanCandidates[0] || 'BPJS Kesehatan';

  const statusFilm = unitCode === 'RAD' ? normalizeStatusFilm(raw.statusFilm) : 'Tanpa Film (Digital)';

  return {
    unitCode,
    tanggalMasuk,
    sif: normalizeShift(raw.sif, waktuDaftar),
    petugas: String(raw.petugas ?? '').trim() || defaultStaffName,
    dpjp: matchedDpjp,
    noRm: String(raw.noRm ?? '').trim(),
    namaPasien: String(raw.namaPasien ?? '').trim(),
    asalPasien: matchedAsal,
    jenisKelamin: normalizeGender(raw.jenisKelamin),
    tanggalLahir,
    jenisJaminan: matchedJaminan,
    modalitas: matchedMod,
    jenisPemeriksaan: matchedExam,
    prioritas: normalizePriority(raw.prioritas),
    isThorax: unitCode === 'RAD' && matchedExam.toLowerCase().includes('thorax'),
    jumlahEkspose: Math.max(1, Number(raw.jumlahEkspose || 1) || 1),
    dosisMgy: Math.max(0, Number(raw.dosisMgy || 0) || 0),
    statusFilm,
    ukuranFilm: statusFilm === 'Tanpa Film (Digital)' ? 'Tidak Cetak' : String(raw.ukuranFilm || '11 x 14'),
    jmlFilmTerpakai: statusFilm === 'Tanpa Film (Digital)' ? 0 : Math.max(1, Number(raw.jmlFilmTerpakai || 1) || 1),
    jmlFilmDitolak: statusFilm === 'Reject' ? Math.max(1, Number(raw.jmlFilmDitolak || 1) || 1) : 0,
    alasanReject: statusFilm === 'Reject' ? String(raw.alasanReject || 'Posisi') : '',
    waktuDaftar,
    waktuFotoSelesai,
    waktuEkspertise,
    catatanKlinis: String(raw.catatanKlinis ?? '').trim(),
    nilaiTambahan: String(raw.nilaiTambahan ?? '').trim(),
  };
}

export function applyColumnMappingToRows(
  rawRows: Record<string, unknown>[],
  mappings: SimrsColumnMappingItem[],
  unitCode: UnitCode,
  master: MasterDataBundle,
  defaultStaffName: string
): SimrsDraftRowInput[] {
  const limited = rawRows.slice(0, MAX_SIMRS_IMPORT_ROWS);
  const out: SimrsDraftRowInput[] = [];

  for (const row of limited) {
    const mapped: Record<string, unknown> = {};
    let hasContent = false;
    for (const m of mappings) {
      if (m.targetField === 'ignore') continue;
      const val = row[m.sourceColumn];
      if (val !== undefined && val !== null && String(val).trim() !== '') {
        mapped[m.targetField] = val;
        hasContent = true;
      }
    }
    if (!hasContent) continue;
    // Skip obvious blank/summary footer rows (no RM & no name & no exam)
    if (!mapped.noRm && !mapped.namaPasien && !mapped.jenisPemeriksaan) continue;
    out.push(normalizeExtractedRow(mapped, unitCode, master, defaultStaffName));
  }

  return out;
}

export function evaluateDraftRows(
  draftInputs: SimrsDraftRowInput[],
  existingRecords: ServiceRecord[],
  preserveSelectionByRowId?: Map<string, boolean>,
  existingRowIds?: string[]
): SimrsImportDraftRow[] {
  const existingMap = new Map<string, string>();
  for (const rec of existingRecords) {
    const k = buildDuplicateKey(rec.unitCode, rec.tanggalMasuk, rec.noRm, rec.jenisPemeriksaan);
    if (!existingMap.has(k)) existingMap.set(k, rec.id);
  }

  const seenBatchKeys = new Map<string, number>();

  return draftInputs.map((data, idx) => {
    const rowId = existingRowIds?.[idx] || `TMP-${idx + 1}-${Math.random().toString(36).slice(2, 6)}`;
    const issues: string[] = [];

    if (!data.noRm.trim()) issues.push('No. RM kosong');
    if (!data.namaPasien.trim()) issues.push('Nama pasien kosong');
    if (!data.jenisPemeriksaan.trim()) issues.push('Tindakan/pemeriksaan kosong');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(data.tanggalMasuk)) issues.push('Format tanggal tidak valid');

    let duplicateOfId: string | undefined;
    let duplicateReason: string | undefined;

    if (data.noRm.trim() && data.jenisPemeriksaan.trim() && /^\d{4}-\d{2}-\d{2}$/.test(data.tanggalMasuk)) {
      const dupKey = buildDuplicateKey(data.unitCode, data.tanggalMasuk, data.noRm, data.jenisPemeriksaan);
      const dbMatch = existingMap.get(dupKey);
      if (dbMatch) {
        duplicateOfId = dbMatch;
        duplicateReason = `Sudah ada (${dbMatch})`;
      } else if (seenBatchKeys.has(dupKey)) {
        const firstIdx = seenBatchKeys.get(dupKey)!;
        duplicateReason = `Ganda dengan baris #${firstIdx + 1}`;
      } else {
        seenBatchKeys.set(dupKey, idx);
      }
    }

    const status: SimrsImportDraftRow['status'] =
      duplicateReason ? 'duplikat' : issues.length > 0 ? 'perlu_cek' : 'baru';

    const preserved = preserveSelectionByRowId?.get(rowId);
    const selected = preserved !== undefined ? preserved : status === 'baru';

    return {
      rowId,
      selected,
      status,
      issues,
      duplicateOfId,
      duplicateReason,
      data,
    };
  });
}
