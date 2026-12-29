import { supabase } from './supabase';
import {
  AuditLogItem,
  CrossUnitReferral,
  DoctorMasterItem,
  ExamMasterItem,
  FeatureKey,
  MasterDataBundle,
  ModalityMasterItem,
  NotificationItem,
  PeriodFilter,
  QualityTargets,
  ReportLogItem,
  RoleCode,
  RolePermissionsMap,
  ServiceRecord,
  StaffMasterItem,
  UnitCode,
  UserProfile,
} from '../shared/types';
import {
  ALASAN_REJECT_DEFAULT,
  ASAL_PASIEN_DEFAULT,
  buildDefaultTargets,
  DEFAULT_ROLE_PERMISSIONS,
  JAMINAN_DEFAULT,
  UKURAN_FILM_DEFAULT,
  UNIT_MAP,
} from '../shared/unitsData';
import {
  calculateAge,
  calculateWaitDuration,
  detectActiveShift,
  evaluateWaitStatus,
  formatIndoDateTime,
  getQuarter,
  normalizeIsoDate,
} from '../shared/dateUtils';
import { computeAnalytics } from '../shared/analytics';
import { buildDuplicateKey, MAX_SIMRS_IMPORT_ROWS } from '../shared/simrsImport';
import { handleBdrsSupabaseRequest } from './bdrsSupabase';
import { fetchPublicRanapTvSupabase, handleRanapSupabaseRequest } from './ranapSupabase';
import { fetchPublicIgdTvSupabase, handleIgdSupabaseRequest } from './igdSupabase';
import { fetchPublicIpiTvSupabase, handleIpiSupabaseRequest } from './ipiSupabase';
import { fetchPublicRajalTvSupabase, handleRajalSupabaseRequest } from './rajalSupabase';
import { fetchPublicIbsTvSupabase, handleIbsSupabaseRequest } from './ibsSupabase';
import { fetchPublicLabTvSupabase, handleLabSupabaseRequest } from './labSupabase';
import { fetchPublicPonekTvSupabase, handlePonekSupabaseRequest } from './ponekSupabase';
import { handlePmkpSupabaseRequest } from './pmkpSupabase';
import { handleRadiologiSupabaseRequest } from './radiologiSupabase';
import { normalizeRanapZone } from '../shared/ranap';
import { resetFreshHospitalSupabase } from './freshHospitalReset';
import { collectAndMaskPiiClone } from '../shared/patientPrivacy';
import {
  fetchPatientPiiVaultSupabase,
  upsertPatientPiiVaultSupabase,
} from './piiVaultSupabase';
import {
  clearPrivacyUnmaskSession,
  mergeSessionVaultEntries,
} from './privacySession';

const SKIP_SUPABASE_PII_MASK_PREFIXES = [
  '/api/auth',
  '/api/users',
  '/api/masters',
  '/api/targets',
  '/api/roles',
  '/api/privacy',
  '/api/admin',
  '/api/ai',
  '/api/reports/log',
  '/api/radiologi/sync-perda-2025',
];

export { fetchPublicRajalTvSupabase, fetchPublicIbsTvSupabase, fetchPublicLabTvSupabase, fetchPublicPonekTvSupabase };

let cachedProfile: UserProfile | null = null;
let cachedPermissions: RolePermissionsMap = structuredClone(DEFAULT_ROLE_PERMISSIONS);
let cachedTargets: QualityTargets = buildDefaultTargets();
let cachedRecords: ServiceRecord[] = [];
let cachedReferrals: CrossUnitReferral[] = [];
let cachedExams: ExamMasterItem[] = [];

export const INTERNAL_EMAIL_DOMAIN = 'rsud-rengasdengklok.local';

export function normalizeLoginEmail(input: string): string {
  const cleaned = input.trim().toLowerCase();
  if (!cleaned) return '';
  if (cleaned.includes('@')) return cleaned;
  const username = cleaned.replace(/[^a-z0-9._-]/g, '');
  if (!username) return '';
  return `${username}@${INTERNAL_EMAIL_DOMAIN}`;
}

function requireClient() {
  if (!supabase) {
    throw new Error('Supabase belum dikonfigurasi.');
  }
  return supabase;
}

export function mapDbRecord(row: Record<string, unknown>): ServiceRecord {
  return {
    id: String(row.id),
    unitCode: String(row.unit_code) as UnitCode,
    timestampInput: String(row.timestamp_input || ''),
    tanggalMasuk: String(row.tanggal_masuk || ''),
    periodeBulan: String(row.periode_bulan || ''),
    periodeTriwulan: String(row.periode_triwulan || ''),
    tahun: Number(row.tahun || new Date().getFullYear()),
    sif: (row.sif as ServiceRecord['sif']) || 'SIF 1',
    petugas: String(row.petugas || ''),
    dpjp: String(row.dpjp || ''),
    noRm: String(row.no_rm || ''),
    namaPasien: String(row.nama_pasien || ''),
    asalPasien: String(row.asal_pasien || ''),
    jenisKelamin: row.jenis_kelamin === 'Perempuan' ? 'Perempuan' : 'Laki-laki',
    tanggalLahir: String(row.tanggal_lahir || '1985-01-15'),
    usiaThn: Number(row.usia_thn || 0),
    usiaBln: Number(row.usia_bln || 0),
    usiaHari: Number(row.usia_hari || 0),
    kategoriUsia: (row.kategori_usia as ServiceRecord['kategoriUsia']) || 'Dewasa',
    jenisJaminan: String(row.jenis_jaminan || ''),
    modalitas: String(row.modalitas || ''),
    jenisPemeriksaan: String(row.jenis_pemeriksaan || ''),
    prioritas: (row.prioritas as ServiceRecord['prioritas']) || 'Normal',
    isThorax: Boolean(row.is_thorax),
    jumlahEkspose: Number(row.jumlah_ekspose || 1),
    dosisMgy: Number(row.dosis_mgy || 0),
    statusFilm: (row.status_film as ServiceRecord['statusFilm']) || 'Tanpa Film (Digital)',
    ukuranFilm: String(row.ukuran_film || 'Tidak Cetak'),
    jmlFilmTerpakai: Number(row.jml_film_terpakai || 0),
    jmlFilmDitolak: Number(row.jml_film_ditolak || 0),
    alasanReject: String(row.alasan_reject || ''),
    waktuDaftar: String(row.waktu_daftar || '08:00'),
    waktuFotoSelesai: String(row.waktu_foto_selesai || '08:00'),
    waktuEkspertise: String(row.waktu_ekspertise || ''),
    durasiMenit: row.durasi_menit === null || row.durasi_menit === undefined ? null : Number(row.durasi_menit),
    statusWaktuTunggu: String(row.status_waktu_tunggu || ''),
    catatanKlinis: String(row.catatan_klinis || ''),
    nilaiTambahan: String(row.nilai_tambahan || ''),
    referralId: row.referral_id ? String(row.referral_id) : undefined,
    updatedBy: row.updated_by ? String(row.updated_by) : undefined,
    updatedAt: row.updated_at ? String(row.updated_at) : undefined,
  };
}

function recordToDbRow(rec: ServiceRecord, userId?: string) {
  return {
    id: rec.id,
    unit_code: rec.unitCode,
    timestamp_input: rec.timestampInput,
    tanggal_masuk: rec.tanggalMasuk,
    periode_bulan: rec.periodeBulan,
    periode_triwulan: rec.periodeTriwulan,
    tahun: rec.tahun,
    sif: rec.sif,
    petugas: rec.petugas,
    dpjp: rec.dpjp,
    no_rm: rec.noRm,
    nama_pasien: rec.namaPasien,
    asal_pasien: rec.asalPasien,
    jenis_kelamin: rec.jenisKelamin,
    tanggal_lahir: rec.tanggalLahir,
    usia_thn: rec.usiaThn,
    usia_bln: rec.usiaBln,
    usia_hari: rec.usiaHari,
    kategori_usia: rec.kategoriUsia,
    jenis_jaminan: rec.jenisJaminan,
    modalitas: rec.modalitas,
    jenis_pemeriksaan: rec.jenisPemeriksaan,
    prioritas: rec.prioritas,
    is_thorax: rec.isThorax,
    jumlah_ekspose: rec.jumlahEkspose,
    dosis_mgy: rec.dosisMgy,
    status_film: rec.statusFilm,
    ukuran_film: rec.ukuranFilm,
    jml_film_terpakai: rec.jmlFilmTerpakai,
    jml_film_ditolak: rec.jmlFilmDitolak,
    alasan_reject: rec.alasanReject,
    waktu_daftar: rec.waktuDaftar,
    waktu_foto_selesai: rec.waktuFotoSelesai,
    waktu_ekspertise: rec.waktuEkspertise,
    durasi_menit: rec.durasiMenit,
    status_waktu_tunggu: rec.statusWaktuTunggu,
    catatan_klinis: rec.catatanKlinis || '',
    nilai_tambahan: rec.nilaiTambahan || '',
    referral_id: rec.referralId || null,
    created_by: userId || null,
    updated_by: rec.updatedBy || null,
  };
}

export function mapDbReferral(row: Record<string, unknown>): CrossUnitReferral {
  return {
    id: String(row.id),
    createdAt: row.created_at ? formatIndoDateTime(String(row.created_at)) : '',
    fromUnit: String(row.from_unit) as UnitCode,
    toUnit: String(row.to_unit) as UnitCode,
    noRm: String(row.no_rm || ''),
    namaPasien: String(row.nama_pasien || ''),
    dpjp: String(row.dpjp || ''),
    prioritas: (row.prioritas as CrossUnitReferral['prioritas']) || 'Normal',
    tindakanDiminta: String(row.tindakan_diminta || ''),
    catatanKlinis: String(row.catatan_klinis || ''),
    status: (row.status as CrossUnitReferral['status']) || 'Menunggu',
    createdBy: String(row.created_by || ''),
    recordId: row.record_id ? String(row.record_id) : undefined,
    updatedAt: row.updated_at ? formatIndoDateTime(String(row.updated_at)) : '',
  };
}

export function mapDbNotification(row: Record<string, unknown>): NotificationItem {
  return {
    id: String(row.id),
    createdAt: row.created_at ? formatIndoDateTime(String(row.created_at)) : '',
    title: String(row.title || ''),
    message: String(row.message || ''),
    severity: (row.severity as NotificationItem['severity']) || 'info',
    category: (row.category as NotificationItem['category']) || 'laporan',
    targetUnit: String(row.target_unit || 'ALL') as UnitCode | 'ALL',
    actorName: String(row.actor_name || ''),
    readBy: Array.isArray(row.read_by) ? (row.read_by as string[]) : [],
    relatedId: row.related_id ? String(row.related_id) : undefined,
  };
}

export function mapDbAudit(row: Record<string, unknown>): AuditLogItem {
  return {
    id: String(row.id),
    timestamp: row.timestamp ? formatIndoDateTime(String(row.timestamp)) : '',
    action: String(row.action) as AuditLogItem['action'],
    entity: String(row.entity || ''),
    entityId: String(row.entity_id || ''),
    unitCode: String(row.unit_code || 'ALL') as UnitCode | 'ALL',
    actorUsername: String(row.actor_username || ''),
    actorName: String(row.actor_name || ''),
    actorRole: String(row.actor_role || 'STAF_UNIT') as RoleCode,
    summary: String(row.summary || ''),
    oldData: (row.old_data as Record<string, unknown>) || null,
    newData: (row.new_data as Record<string, unknown>) || null,
  };
}

function mapDbReportLog(row: Record<string, unknown>): ReportLogItem {
  return {
    id: String(row.id),
    timestamp: row.timestamp ? formatIndoDateTime(String(row.timestamp)) : '',
    format: String(row.format) as ReportLogItem['format'],
    unitScope: String(row.unit_scope || 'ALL') as UnitCode | 'ALL',
    periodeTipe: String(row.periode_tipe || ''),
    periodeLabel: String(row.periode_label || ''),
    totalPasien: Number(row.total_pasien || 0),
    capaianMutu: Number(row.capaian_mutu || 0),
    angkaReject: Number(row.angka_reject || 0),
    pembuat: String(row.pembuat || ''),
  };
}

function mapDbProfile(row: Record<string, unknown>): UserProfile {
  return {
    id: String(row.id),
    username: String(row.username),
    namaLengkap: String(row.nama_lengkap),
    jabatan: String(row.jabatan || ''),
    nipStr: row.nip_str ? String(row.nip_str) : undefined,
    role: String(row.role) as RoleCode,
    unitCode: String(row.unit_code || 'RAD') as UnitCode | 'ALL',
    ranapZone: normalizeRanapZone(row.ranap_zone),
    rajalPoliScope: Array.isArray(row.rajal_poli_scope) ? (row.rajal_poli_scope as string[]) : null,
    statusAktif: Boolean(row.status_aktif),
  };
}

function rowsToRolePerms(rows: Record<string, unknown>[]): RolePermissionsMap {
  const map = structuredClone(DEFAULT_ROLE_PERMISSIONS);
  rows.forEach((r) => {
    const role = String(r.role) as RoleCode;
    if (!(role in map)) return;
    const keys: FeatureKey[] = [
      'dashboard', 'input_data', 'edit_data', 'hapus_data', 'verifikasi_hasil',
      'integrasi_rujukan', 'generate_laporan', 'master_data', 'audit_log',
      'manajemen_user_role', 'akses_lintas_unit',
    ];
    keys.forEach((k) => {
      if (typeof r[k] === 'boolean') map[role][k] = r[k] as boolean;
    });
  });
  return map;
}

function rowsToMasterBundle(rows: Record<string, unknown>[]): { master: MasterDataBundle; targets: QualityTargets } {
  const pemeriksaan: ExamMasterItem[] = [];
  const dokterList: DoctorMasterItem[] = [];
  const staffList: StaffMasterItem[] = [];
  const modalitasList: ModalityMasterItem[] = [];
  let targets = buildDefaultTargets();

  rows.forEach((row) => {
    const kat = String(row.kategori);
    const attr = (row.atribut as Record<string, unknown>) || {};
    const statusAktif = row.status_aktif !== false;
    if (kat === 'PEMERIKSAAN') {
      pemeriksaan.push({
        kode: String(row.kode),
        nama: String(row.nama),
        modalitas: String(attr.modalitas || ''),
        isThorax: Boolean(attr.isThorax),
        tarifRp: attr.tarifRp !== undefined ? Number(attr.tarifRp) : undefined,
        kelompokTarif: attr.kelompokTarif ? String(attr.kelompokTarif) : undefined,
        unitCode: String(row.unit_code || 'RAD') as UnitCode,
        statusAktif,
      });
    } else if (kat === 'DOKTER') {
      dokterList.push({
        id: String(row.kode),
        nama: String(row.nama),
        nipSip: String(attr.nipSip || ''),
        spesialisasi: String(attr.spesialisasi || ''),
        kontak: String(attr.kontak || ''),
        jadwal: String(attr.jadwal || ''),
        statusAktif,
      });
    } else if (kat === 'STAFF') {
      staffList.push({
        id: String(row.kode),
        nama: String(row.nama),
        nipStr: String(attr.nipStr || ''),
        jabatan: String(attr.jabatan || ''),
        unitCode: String(row.unit_code || 'RAD') as UnitCode,
        kontak: String(attr.kontak || ''),
        jadwal: String(attr.jadwal || ''),
        statusAktif,
      });
    } else if (kat === 'MODALITAS') {
      modalitasList.push({
        kode: String(row.kode),
        nama: String(row.nama),
        ruangan: String(attr.ruangan || ''),
        unitCode: String(row.unit_code || 'RAD') as UnitCode,
        statusAktif,
      });
    } else if (kat === 'TARGET_MUTU' && row.kode === 'TARGETS') {
      targets = { ...buildDefaultTargets(), ...(attr as Partial<QualityTargets>) };
    }
  });

  return {
    master: {
      pemeriksaan,
      dokterList,
      staffList,
      modalitasList,
      asalPasien: ASAL_PASIEN_DEFAULT,
      jaminan: JAMINAN_DEFAULT,
      ukuranFilm: UKURAN_FILM_DEFAULT,
      alasanReject: ALASAN_REJECT_DEFAULT,
    },
    targets,
  };
}

function parseFilterFromParams(params: URLSearchParams): PeriodFilter {
  const year = new Date().getFullYear();
  const bulan = `${year}-${String(new Date().getMonth() + 1).padStart(2, '0')}`;
  return {
    periodeTipe: (params.get('periodeTipe') as PeriodFilter['periodeTipe']) || 'Tahunan',
    tahun: Number(params.get('tahun') || year),
    periodeBulan: params.get('periodeBulan') || bulan,
    triwulan: (params.get('triwulan') as PeriodFilter['triwulan']) || 'Q1',
    startDate: params.get('startDate') || `${year}-01-01`,
    endDate: params.get('endDate') || `${year}-12-31`,
  };
}

async function fetchProfileAndPerms(userId: string) {
  const sb = requireClient();
  const { data: prof, error: profErr } = await sb
    .from('profiles')
    .select('*')
    .eq('id', userId)
    .maybeSingle();

  if (profErr) throw new Error(profErr.message);
  if (!prof) {
    throw new Error('Profil akun belum terdaftar di tabel public.profiles. Jalankan SQL promosi SUPER_ADMIN dari supabase_seed.sql.');
  }
  if (!prof.status_aktif) {
    throw new Error('Akun petugas Anda sedang dinonaktifkan.');
  }

  const { data: permsRows } = await sb.from('role_permissions').select('*');
  cachedPermissions = rowsToRolePerms((permsRows || []) as Record<string, unknown>[]);
  cachedProfile = mapDbProfile(prof as Record<string, unknown>);
  return { user: cachedProfile, permissions: cachedPermissions[cachedProfile.role] };
}

async function callEdgeFunction<T>(fnName: string, body: Record<string, unknown>): Promise<T> {
  const sb = requireClient();
  const { data, error } = await sb.functions.invoke(fnName, { body });
  if (error) {
    const rawMsg = error.message || '';
    if (
      rawMsg.includes('Failed to send a request to the Edge Function') ||
      rawMsg.includes('FunctionsFetchError')
    ) {
      throw new Error(
        `Edge Function "${fnName}" belum aktif/di-deploy di Supabase atau terblokir CORS. Deploy function "${fnName}" terlebih dahulu, atau gunakan file supabase_seed_users.sql di SQL Editor Supabase.`
      );
    }

    const ctx = (error as { context?: unknown }).context;
    if (ctx && typeof ctx === 'object' && 'status' in ctx && 'text' in ctx) {
      const resp = ctx as Response;
      try {
        const status = resp.status;
        const text = await resp.clone().text();
        let detail = '';
        if (text) {
          try {
            const parsed = JSON.parse(text) as { error?: string; message?: string; msg?: string };
            detail = String(parsed.error || parsed.message || parsed.msg || text);
          } catch {
            detail = text;
          }
        }
        if (status === 404) {
          throw new Error(
            `Edge Function "${fnName}" tidak ditemukan (HTTP 404). Pastikan nama fungsi di Supabase persis "${fnName}" dan sudah klik Deploy.`
          );
        }
        if (status === 401 && /invalid jwt|jwt/i.test(detail)) {
          throw new Error(
            `Token JWT ditolak oleh gateway Supabase (HTTP 401: ${detail}). Buka Edge Functions → ${fnName} → Settings, matikan "Verify JWT with legacy secret" (karena autentikasi sudah diverifikasi di dalam kode), lalu coba lagi.`
          );
        }
        if (detail) {
          throw new Error(`Edge Function "${fnName}" gagal (HTTP ${status}): ${detail}`);
        }
        throw new Error(`Edge Function "${fnName}" mengembalikan HTTP ${status}.`);
      } catch (inner) {
        if (inner instanceof Error && inner.message.includes('Edge Function')) {
          throw inner;
        }
        if (inner instanceof Error && inner.message.includes('Token JWT')) {
          throw inner;
        }
      }
    }

    throw new Error(rawMsg || `Gagal memanggil Edge Function ${fnName}.`);
  }
  if (data && typeof data === 'object' && 'error' in data && data.error) {
    throw new Error(String(data.error));
  }
  return data as T;
}

async function pushNotificationDb(
  title: string,
  message: string,
  severity: NotificationItem['severity'],
  category: NotificationItem['category'],
  targetUnit: UnitCode | 'ALL',
  actorName: string,
  relatedId?: string
) {
  const sb = requireClient();
  const id = `NTF-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).slice(2, 5)}`;
  await sb.from('notifications').insert({
    id,
    title,
    message,
    severity,
    category,
    target_unit: targetUnit,
    actor_name: actorName,
    read_by: [],
    related_id: relatedId || null,
  });
}

function nextRecordId(unitCode: UnitCode, isoDate: string): string {
  const year = isoDate.slice(0, 4);
  const rand = Math.floor(10000 + Math.random() * 89999);
  const ts = Date.now().toString(36).slice(-3).toUpperCase();
  return `${unitCode}-${year}-${rand}${ts}`;
}

export async function handleSupabaseApiRequest<T>(url: string, options: RequestInit = {}): Promise<T> {
  const sb = requireClient();
  const method = (options.method || 'GET').toUpperCase();
  const [rawPath, rawQuery = ''] = url.split('?');
  const params = new URLSearchParams(rawQuery);
  let body = options.body ? (JSON.parse(String(options.body)) as Record<string, unknown>) : {};

  // ---- Health ----
  if (rawPath === '/api/health') {
    return { ok: true, supabaseConfigured: true, geminiConfigured: true, mode: 'supabase' } as unknown as T;
  }

  // ---- Auth ----
  if (rawPath === '/api/auth/demo-accounts') {
    return { accounts: [], demoEnabled: false } as unknown as T;
  }

  // ---- Public Zero-PII Layar TV Ketersediaan Bed (tanpa login) ----
  if (rawPath === '/api/public/ranap-tv' && method === 'GET') {
    return (await fetchPublicRanapTvSupabase()) as unknown as T;
  }

  if (rawPath === '/api/public/igd-tv' && method === 'GET') {
    return (await fetchPublicIgdTvSupabase()) as unknown as T;
  }

  if (rawPath === '/api/public/ipi-tv' && method === 'GET') {
    return (await fetchPublicIpiTvSupabase()) as unknown as T;
  }

  if (rawPath === '/api/public/rajal-tv' && method === 'GET') {
    return (await fetchPublicRajalTvSupabase()) as unknown as T;
  }

  if (rawPath === '/api/public/ibs-tv' && method === 'GET') {
    return (await fetchPublicIbsTvSupabase()) as unknown as T;
  }

  if (rawPath === '/api/public/lab-tv' && method === 'GET') {
    return (await fetchPublicLabTvSupabase()) as unknown as T;
  }

  if (rawPath === '/api/public/ponek-tv' && method === 'GET') {
    return (await fetchPublicPonekTvSupabase()) as unknown as T;
  }

  if (rawPath === '/api/auth/login' && method === 'POST') {
    const rawIdentifier = String(body.username || body.email || '');
    const email = normalizeLoginEmail(rawIdentifier);
    const password = String(body.password || '');
    if (!email) {
      throw new Error('Masukkan username atau email petugas yang valid.');
    }
    const { data, error } = await sb.auth.signInWithPassword({ email, password });
    if (error || !data.user || !data.session) {
      throw new Error(error?.message || 'Username/email atau password tidak sesuai.');
    }
    const { user, permissions } = await fetchProfileAndPerms(data.user.id);
    await sb.from('audit_logs').insert({
      action: 'LOGIN',
      entity: 'auth',
      entity_id: user.id,
      unit_code: user.unitCode,
      actor_id: user.id,
      actor_username: user.username,
      actor_name: user.namaLengkap,
      actor_role: user.role,
      summary: `${user.namaLengkap} masuk ke sistem melalui Supabase Auth`,
    });
    return { token: data.session.access_token, user, permissions, mode: 'supabase' } as unknown as T;
  }

  if (rawPath === '/api/auth/logout' && method === 'POST') {
    await sb.auth.signOut();
    clearPrivacyUnmaskSession();
    cachedProfile = null;
    cachedRecords = [];
    cachedReferrals = [];
    return { ok: true } as unknown as T;
  }

  if (rawPath === '/api/auth/change-password' && method === 'POST') {
    const newPassword = String(body.newPassword || '');
    if (newPassword.length < 6) throw new Error('Password baru minimal 6 karakter.');
    const { error } = await sb.auth.updateUser({ password: newPassword });
    if (error) throw new Error(error.message);
    return { ok: true, message: 'Password berhasil diperbarui.' } as unknown as T;
  }

  // Ensure session & profile loaded for all authenticated routes
  const { data: sessionData } = await sb.auth.getSession();
  const authUser = sessionData.session?.user;
  if (!authUser) throw new Error('Sesi Supabase telah berakhir. Silakan login kembali.');
  if (!cachedProfile || cachedProfile.id !== authUser.id) {
    await fetchProfileAndPerms(authUser.id);
  }
  const user = cachedProfile!;
  const isAll = user.role === 'SUPER_ADMIN' || user.role === 'MANAJEMEN';

  // ---- Privacy: Super Admin Unmask / Lock PII ----
  if (rawPath === '/api/privacy/unmask' && method === 'POST') {
    if (user.role !== 'SUPER_ADMIN') {
      throw new Error('Akses ditolak. Hanya Super Admin yang dapat membuka sensor nama pasien dan NIK.');
    }
    const vault = await fetchPatientPiiVaultSupabase(user);
    const entryCount = Object.keys(vault).length;
    const unlockedAt = new Date().toISOString();
    await sb.from('audit_logs').insert({
      action: 'EXPORT',
      entity: 'privacy_unmask',
      entity_id: `UNMASK-${Date.now().toString(36).toUpperCase()}`,
      unit_code: 'ALL',
      actor_id: user.id,
      actor_username: user.username,
      actor_name: user.namaLengkap,
      actor_role: user.role,
      summary: `Super Admin (${user.namaLengkap}) membuka sensor Nama Pasien & NIK sementara`,
      new_data: { unlockedAt, entryCount },
    });
    return { success: true, vault, entryCount, unlockedAt } as unknown as T;
  }

  if (rawPath === '/api/privacy/lock' && method === 'POST') {
    if (user.role !== 'SUPER_ADMIN') {
      throw new Error('Akses ditolak. Hanya Super Admin yang dapat mengelola mode sensor.');
    }
    const lockedAt = new Date().toISOString();
    await sb.from('audit_logs').insert({
      action: 'UPDATE',
      entity: 'privacy_lock',
      entity_id: `LOCK-${Date.now().toString(36).toUpperCase()}`,
      unit_code: 'ALL',
      actor_id: user.id,
      actor_username: user.username,
      actor_name: user.namaLengkap,
      actor_role: user.role,
      summary: `Super Admin (${user.namaLengkap}) mengunci kembali sensor Nama Pasien & NIK`,
      new_data: { lockedAt },
    });
    return { success: true, lockedAt } as unknown as T;
  }

  // ---- Automatic PII Masking on all transactional writes in Supabase mode ----
  const isWriteMethod = method === 'POST' || method === 'PUT' || method === 'PATCH';
  const skipMask = SKIP_SUPABASE_PII_MASK_PREFIXES.some(
    (prefix) => rawPath === prefix || rawPath.startsWith(`${prefix}/`)
  );
  if (isWriteMethod && !skipMask && body && typeof body === 'object') {
    const { masked, entries } = collectAndMaskPiiClone(body);
    body = masked;
    if (entries.length > 0) {
      await upsertPatientPiiVaultSupabase(entries);
      mergeSessionVaultEntries(entries);
    }
  }

  if (rawPath === '/api/auth/profile' && method === 'PUT') {
    const namaLengkap = String(body.namaLengkap || '').trim();
    if (!namaLengkap) throw new Error('Nama Lengkap wajib diisi.');
    const jabatan = String(body.jabatan ?? '').trim();
    const nipStr = String(body.nipStr ?? '').trim() || null;

    const oldSnap = { ...user };
    const { data: updatedProf, error: updErr } = await sb
      .from('profiles')
      .update({
        nama_lengkap: namaLengkap,
        jabatan,
        nip_str: nipStr,
        updated_at: new Date().toISOString(),
      })
      .eq('id', user.id)
      .select()
      .maybeSingle();

    if (updErr) throw new Error(updErr.message);
    if (!updatedProf) {
      throw new Error(
        'Izin ubah profil mandiri belum aktif di Supabase. Jalankan file supabase_profile_self_update.sql di SQL Editor Supabase.'
      );
    }

    const updatedUser = mapDbProfile(updatedProf as Record<string, unknown>);
    cachedProfile = updatedUser;

    await sb.from('audit_logs').insert({
      action: 'UPDATE',
      entity: 'profiles',
      entity_id: updatedUser.username,
      unit_code: updatedUser.unitCode,
      actor_id: updatedUser.id,
      actor_username: updatedUser.username,
      actor_name: updatedUser.namaLengkap,
      actor_role: updatedUser.role,
      summary: `Memperbarui profil mandiri (${updatedUser.namaLengkap})`,
      old_data: oldSnap,
      new_data: updatedUser,
    });

    return { user: updatedUser } as unknown as T;
  }

  // ---- Bootstrap ----
  if (rawPath === '/api/bootstrap') {
    const reqUnit = params.get('unit') || 'ALL';
    const unitScope: UnitCode | 'ALL' = isAll
      ? reqUnit !== 'ALL' && reqUnit in UNIT_MAP ? (reqUnit as UnitCode) : 'ALL'
      : user.unitCode === 'ALL' ? 'RAD' : user.unitCode;
    const filter = parseFilterFromParams(params);

    const [masterRes, recRes, refRes, notifRes, auditRes, repRes] = await Promise.all([
      sb.from('master_data').select('*'),
      sb.from('service_records').select('*').order('tanggal_masuk', { ascending: false }).limit(2000),
      sb.from('cross_unit_referrals').select('*').order('created_at', { ascending: false }).limit(500),
      sb.from('notifications').select('*').order('created_at', { ascending: false }).limit(100),
      cachedPermissions[user.role].audit_log
        ? sb.from('audit_logs').select('*').order('timestamp', { ascending: false }).limit(300)
        : Promise.resolve({ data: [] }),
      sb.from('report_logs').select('*').order('timestamp', { ascending: false }).limit(100),
    ]);

    const { master, targets } = rowsToMasterBundle((masterRes.data || []) as Record<string, unknown>[]);
    cachedTargets = targets;
    cachedExams = master.pemeriksaan;
    cachedRecords = ((recRes.data || []) as Record<string, unknown>[]).map(mapDbRecord);
    cachedReferrals = ((refRes.data || []) as Record<string, unknown>[]).map(mapDbReferral);

    return {
      user,
      permissions: cachedPermissions[user.role],
      master,
      targets,
      activeShift: detectActiveShift(),
      supabaseConfigured: true,
      geminiConfigured: true,
      records: cachedRecords,
      referrals: cachedReferrals,
      notifications: ((notifRes.data || []) as Record<string, unknown>[]).map(mapDbNotification),
      auditLogs: ((auditRes.data || []) as Record<string, unknown>[]).map(mapDbAudit),
      reportLogs: ((repRes.data || []) as Record<string, unknown>[]).map(mapDbReportLog),
      analytics: computeAnalytics(cachedRecords, targets, unitScope, filter, cachedExams),
    } as unknown as T;
  }

  // ---- Analytics ----
  if (rawPath === '/api/analytics') {
    const reqUnit = params.get('unit') || 'ALL';
    const unitScope: UnitCode | 'ALL' = isAll
      ? reqUnit !== 'ALL' && reqUnit in UNIT_MAP ? (reqUnit as UnitCode) : 'ALL'
      : user.unitCode === 'ALL' ? 'RAD' : user.unitCode;
    return computeAnalytics(cachedRecords, cachedTargets, unitScope, parseFilterFromParams(params), cachedExams) as unknown as T;
  }

  // ---- Records CRUD ----
  if (rawPath === '/api/records' && method === 'POST') {
    const unitCode = String(body.unitCode || (user.unitCode === 'ALL' ? 'RAD' : user.unitCode)) as UnitCode;
    const tanggalMasuk = normalizeIsoDate(String(body.tanggalMasuk || new Date().toISOString().slice(0, 10)));
    const tanggalLahir = normalizeIsoDate(String(body.tanggalLahir || '1985-01-15'));
    const [yStr, mStr] = tanggalMasuk.split('-');
    const age = calculateAge(tanggalLahir, tanggalMasuk);
    const jenisPemeriksaan = String(body.jenisPemeriksaan || '').trim();
    const isThorax = unitCode === 'RAD' && (body.isThorax === true || jenisPemeriksaan.toLowerCase().includes('thorax'));
    const statusFilm: ServiceRecord['statusFilm'] =
      body.statusFilm === 'Baik' || body.statusFilm === 'Reject' ? body.statusFilm : 'Tanpa Film (Digital)';
    const waktuDaftar = String(body.waktuDaftar || '08:00').slice(0, 5);
    const waktuFotoSelesai = String(body.waktuFotoSelesai || waktuDaftar).slice(0, 5);
    const waktuEkspertise = String(body.waktuEkspertise || '').slice(0, 5);
    const slaMax = unitCode === 'RAD' ? cachedTargets.thoraxMaxMinutes : cachedTargets.byUnit[unitCode]?.slaMaxMinutes ?? UNIT_MAP[unitCode].slaMaxMinutes;
    const durasiMenit = calculateWaitDuration(waktuDaftar, waktuEkspertise);
    const statusWaktuTunggu = evaluateWaitStatus(unitCode, isThorax, waktuEkspertise, durasiMenit, slaMax);

    const rec: ServiceRecord = {
      id: nextRecordId(unitCode, tanggalMasuk),
      unitCode,
      timestampInput: formatIndoDateTime(new Date().toISOString()),
      tanggalMasuk,
      periodeBulan: `${yStr}-${mStr}`,
      periodeTriwulan: getQuarter(parseInt(mStr, 10) || 1),
      tahun: parseInt(yStr, 10) || new Date().getFullYear(),
      sif: (body.sif as ServiceRecord['sif']) || detectActiveShift(),
      petugas: String(body.petugas || user.namaLengkap),
      dpjp: String(body.dpjp || '-'),
      noRm: String(body.noRm || '').trim(),
      namaPasien: String(body.namaPasien || '').trim(),
      asalPasien: String(body.asalPasien || 'IGD'),
      jenisKelamin: body.jenisKelamin === 'Perempuan' ? 'Perempuan' : 'Laki-laki',
      tanggalLahir,
      usiaThn: age.thn,
      usiaBln: age.bln,
      usiaHari: age.hari,
      kategoriUsia: age.kategori,
      jenisJaminan: String(body.jenisJaminan || 'BPJS Kesehatan'),
      modalitas: String(body.modalitas || UNIT_MAP[unitCode].defaultLocations[0] || '-'),
      jenisPemeriksaan,
      prioritas: (body.prioritas as ServiceRecord['prioritas']) || 'Normal',
      isThorax,
      jumlahEkspose: Math.max(1, Number(body.jumlahEkspose || 1)),
      dosisMgy: Math.max(0, Number(body.dosisMgy || 0)),
      statusFilm,
      ukuranFilm: statusFilm === 'Tanpa Film (Digital)' ? 'Tidak Cetak' : String(body.ukuranFilm || '11 x 14'),
      jmlFilmTerpakai: statusFilm === 'Tanpa Film (Digital)' ? 0 : Math.max(1, Number(body.jmlFilmTerpakai || 1)),
      jmlFilmDitolak: statusFilm === 'Reject' ? Math.max(1, Number(body.jmlFilmDitolak || 1)) : 0,
      alasanReject: statusFilm === 'Reject' ? String(body.alasanReject || 'Posisi') : '',
      waktuDaftar,
      waktuFotoSelesai,
      waktuEkspertise,
      durasiMenit,
      statusWaktuTunggu,
      catatanKlinis: String(body.catatanKlinis || ''),
      nilaiTambahan: String(body.nilaiTambahan || ''),
      referralId: body.referralId ? String(body.referralId) : undefined,
      updatedBy: user.namaLengkap,
    };

    const { data, error } = await sb.from('service_records').insert(recordToDbRow(rec, user.id)).select().single();
    if (error) throw new Error(error.message);
    const saved = mapDbRecord(data as Record<string, unknown>);
    cachedRecords = [saved, ...cachedRecords.filter((r) => r.id !== saved.id)];

    if (saved.referralId) {
      await sb.from('cross_unit_referrals').update({
        status: saved.waktuEkspertise ? 'Selesai' : 'Diproses',
        record_id: saved.id,
      }).eq('id', saved.referralId);
    }

    if (saved.prioritas === 'Kritis' || saved.statusFilm === 'Reject' || saved.statusWaktuTunggu === 'Melebihi Standar') {
      await pushNotificationDb(
        `${UNIT_MAP[saved.unitCode].shortName} · Perlu Perhatian`,
        `${saved.jenisPemeriksaan} (${saved.noRm}) dicatat oleh ${user.namaLengkap}.`,
        saved.prioritas === 'Kritis' ? 'critical' : 'warning',
        saved.statusWaktuTunggu === 'Melebihi Standar' ? 'sla' : 'ekspertise',
        saved.unitCode,
        user.namaLengkap,
        saved.id
      );
    }

    return { record: saved } as unknown as T;
  }

  if (rawPath === '/api/records/bulk' && method === 'POST') {
    const rawItems = Array.isArray(body.records) ? (body.records as Record<string, unknown>[]) : [];
    const skipDuplicates = body.skipDuplicates !== false;
    const sourceLabel = String(body.sourceLabel || 'Impor SIMRS').trim().slice(0, 80);
    if (rawItems.length === 0) throw new Error('Tidak ada baris data yang dipilih untuk disimpan.');
    if (rawItems.length > MAX_SIMRS_IMPORT_ROWS) {
      throw new Error(`Maksimal ${MAX_SIMRS_IMPORT_ROWS} baris per gelombang impor.`);
    }

    const existingKeys = new Set<string>(
      cachedRecords.map((r) => buildDuplicateKey(r.unitCode, r.tanggalMasuk, r.noRm, r.jenisPemeriksaan))
    );
    const toInsert: ServiceRecord[] = [];
    let skippedCount = 0;

    for (const item of rawItems) {
      const requestedUnit = String(item.unitCode || (user.unitCode === 'ALL' ? 'RAD' : user.unitCode)) as UnitCode;
      if (!(requestedUnit in UNIT_MAP)) {
        skippedCount++;
        continue;
      }
      if (!isAll && requestedUnit !== user.unitCode) {
        throw new Error('Anda hanya dapat mengimpor data ke unit tugas Anda.');
      }
      const noRm = String(item.noRm || '').trim();
      const namaPasien = String(item.namaPasien || '').trim();
      const jenisPemeriksaan = String(item.jenisPemeriksaan || '').trim();
      if (!noRm || !namaPasien || !jenisPemeriksaan) {
        skippedCount++;
        continue;
      }
      const tanggalMasuk = normalizeIsoDate(String(item.tanggalMasuk || new Date().toISOString().slice(0, 10)));
      const dupKey = buildDuplicateKey(requestedUnit, tanggalMasuk, noRm, jenisPemeriksaan);
      if (skipDuplicates && existingKeys.has(dupKey)) {
        skippedCount++;
        continue;
      }
      existingKeys.add(dupKey);

      const tanggalLahir = normalizeIsoDate(String(item.tanggalLahir || '1985-01-15'));
      const [yStr, mStr] = tanggalMasuk.split('-');
      const age = calculateAge(tanggalLahir, tanggalMasuk);
      const isThorax =
        requestedUnit === 'RAD' &&
        (item.isThorax === true || jenisPemeriksaan.toLowerCase().includes('thorax'));
      const statusFilm: ServiceRecord['statusFilm'] =
        item.statusFilm === 'Baik' || item.statusFilm === 'Reject' ? item.statusFilm : 'Tanpa Film (Digital)';
      const waktuDaftar = String(item.waktuDaftar || '08:00').slice(0, 5);
      const waktuFotoSelesai = String(item.waktuFotoSelesai || waktuDaftar).slice(0, 5);
      const waktuEkspertise = String(item.waktuEkspertise || '').slice(0, 5);
      const slaMax =
        requestedUnit === 'RAD'
          ? cachedTargets.thoraxMaxMinutes
          : cachedTargets.byUnit[requestedUnit]?.slaMaxMinutes ?? UNIT_MAP[requestedUnit].slaMaxMinutes;
      const durasiMenit = calculateWaitDuration(waktuDaftar, waktuEkspertise);
      const statusWaktuTunggu = evaluateWaitStatus(requestedUnit, isThorax, waktuEkspertise, durasiMenit, slaMax);

      toInsert.push({
        id: `${nextRecordId(requestedUnit, tanggalMasuk)}${toInsert.length.toString(36).slice(-2).toUpperCase()}`,
        unitCode: requestedUnit,
        timestampInput: formatIndoDateTime(new Date().toISOString()),
        tanggalMasuk,
        periodeBulan: `${yStr}-${mStr}`,
        periodeTriwulan: getQuarter(parseInt(mStr, 10) || 1),
        tahun: parseInt(yStr, 10) || new Date().getFullYear(),
        sif: (item.sif as ServiceRecord['sif']) || detectActiveShift(),
        petugas: String(item.petugas || user.namaLengkap),
        dpjp: String(item.dpjp || '-'),
        noRm,
        namaPasien,
        asalPasien: String(item.asalPasien || 'IGD'),
        jenisKelamin: item.jenisKelamin === 'Perempuan' ? 'Perempuan' : 'Laki-laki',
        tanggalLahir,
        usiaThn: age.thn,
        usiaBln: age.bln,
        usiaHari: age.hari,
        kategoriUsia: age.kategori,
        jenisJaminan: String(item.jenisJaminan || 'BPJS Kesehatan'),
        modalitas: String(item.modalitas || UNIT_MAP[requestedUnit].defaultLocations[0] || '-'),
        jenisPemeriksaan,
        prioritas: (item.prioritas as ServiceRecord['prioritas']) || 'Normal',
        isThorax,
        jumlahEkspose: Math.max(1, Number(item.jumlahEkspose || 1)),
        dosisMgy: Math.max(0, Number(item.dosisMgy || 0)),
        statusFilm,
        ukuranFilm: statusFilm === 'Tanpa Film (Digital)' ? 'Tidak Cetak' : String(item.ukuranFilm || '11 x 14'),
        jmlFilmTerpakai: statusFilm === 'Tanpa Film (Digital)' ? 0 : Math.max(1, Number(item.jmlFilmTerpakai || 1)),
        jmlFilmDitolak: statusFilm === 'Reject' ? Math.max(1, Number(item.jmlFilmDitolak || 1)) : 0,
        alasanReject: statusFilm === 'Reject' ? String(item.alasanReject || 'Posisi') : '',
        waktuDaftar,
        waktuFotoSelesai,
        waktuEkspertise,
        durasiMenit,
        statusWaktuTunggu,
        catatanKlinis: String(item.catatanKlinis || ''),
        nilaiTambahan: String(item.nilaiTambahan || ''),
        updatedBy: user.namaLengkap,
      });
    }

    const inserted: ServiceRecord[] = [];
    const chunkSize = 50;
    for (let i = 0; i < toInsert.length; i += chunkSize) {
      const chunk = toInsert.slice(i, i + chunkSize).map((r) => recordToDbRow(r, user.id));
      const { data, error } = await sb.from('service_records').insert(chunk).select();
      if (error) throw new Error(error.message);
      const mapped = ((data || []) as Record<string, unknown>[]).map(mapDbRecord);
      inserted.push(...mapped);
    }

    if (inserted.length > 0) {
      const insertedIds = new Set(inserted.map((r) => r.id));
      cachedRecords = [...inserted, ...cachedRecords.filter((r) => !insertedIds.has(r.id))];
      const targetUnitSummary: UnitCode | 'ALL' = inserted[0].unitCode;
      await sb.from('audit_logs').insert({
        action: 'INSERT',
        entity: 'service_records',
        entity_id: `BULK-${Date.now().toString(36).toUpperCase()}`,
        unit_code: targetUnitSummary,
        actor_id: user.id,
        actor_username: user.username,
        actor_name: user.namaLengkap,
        actor_role: user.role,
        summary: `Impor massal SIMRS (${sourceLabel}): ${inserted.length} data disimpan, ${skippedCount} dilewati`,
        new_data: { sourceLabel, insertedCount: inserted.length, skippedCount },
      });
      const criticalCount = inserted.filter((r) => r.prioritas === 'Kritis').length;
      await pushNotificationDb(
        `Impor SIMRS Selesai (${inserted.length} Data)`,
        `${user.namaLengkap} mengimpor ${inserted.length} transaksi dari ${sourceLabel}${skippedCount > 0 ? `, ${skippedCount} duplikat dilewati` : ''}.`,
        criticalCount > 0 ? 'warning' : 'success',
        'ekspertise',
        targetUnitSummary,
        user.namaLengkap
      );
    }

    return {
      inserted,
      insertedCount: inserted.length,
      skippedCount,
      message:
        inserted.length > 0
          ? `${inserted.length} data berhasil disimpan${skippedCount > 0 ? `, ${skippedCount} duplikat/tidak lengkap dilewati` : ''}.`
          : `Tidak ada data baru yang disimpan (${skippedCount} duplikat/tidak lengkap dilewati).`,
    } as unknown as T;
  }

  const verifyMatch = rawPath.match(/^\/api\/records\/([^/]+)\/verify$/);
  if (verifyMatch && method === 'PATCH') {
    const id = decodeURIComponent(verifyMatch[1]);
    const existing = cachedRecords.find((r) => r.id === id);
    if (!existing) throw new Error('Data transaksi tidak ditemukan.');
    const waktuEkspertise = String(body.waktuEkspertise || '').slice(0, 5);
    const slaMax = existing.unitCode === 'RAD' ? cachedTargets.thoraxMaxMinutes : cachedTargets.byUnit[existing.unitCode]?.slaMaxMinutes ?? UNIT_MAP[existing.unitCode].slaMaxMinutes;
    const durasiMenit = calculateWaitDuration(existing.waktuDaftar, waktuEkspertise);
    const statusWaktuTunggu = evaluateWaitStatus(existing.unitCode, existing.isThorax, waktuEkspertise, durasiMenit, slaMax);
    const { data, error } = await sb
      .from('service_records')
      .update({
        waktu_ekspertise: waktuEkspertise,
        durasi_menit: durasiMenit,
        status_waktu_tunggu: statusWaktuTunggu,
        nilai_tambahan: body.nilaiTambahan !== undefined ? String(body.nilaiTambahan) : existing.nilaiTambahan || '',
        updated_by: user.namaLengkap,
      })
      .eq('id', id)
      .select()
      .single();
    if (error) throw new Error(error.message);
    const updated = mapDbRecord(data as Record<string, unknown>);
    cachedRecords = cachedRecords.map((r) => (r.id === updated.id ? updated : r));
    return { record: updated } as unknown as T;
  }

  const recIdMatch = rawPath.match(/^\/api\/records\/([^/]+)$/);
  if (recIdMatch && method === 'PUT') {
    const id = decodeURIComponent(recIdMatch[1]);
    const existing = cachedRecords.find((r) => r.id === id);
    if (!existing) throw new Error('Data transaksi tidak ditemukan.');
    const tanggalMasuk = normalizeIsoDate(String(body.tanggalMasuk || existing.tanggalMasuk));
    const tanggalLahir = normalizeIsoDate(String(body.tanggalLahir || existing.tanggalLahir));
    const [yStr, mStr] = tanggalMasuk.split('-');
    const age = calculateAge(tanggalLahir, tanggalMasuk);
    const waktuDaftar = String(body.waktuDaftar || existing.waktuDaftar).slice(0, 5);
    const waktuEkspertise = String(body.waktuEkspertise ?? existing.waktuEkspertise).slice(0, 5);
    const isThorax = existing.unitCode === 'RAD' && (body.isThorax === true || String(body.jenisPemeriksaan || existing.jenisPemeriksaan).toLowerCase().includes('thorax'));
    const slaMax = existing.unitCode === 'RAD' ? cachedTargets.thoraxMaxMinutes : cachedTargets.byUnit[existing.unitCode]?.slaMaxMinutes ?? UNIT_MAP[existing.unitCode].slaMaxMinutes;
    const durasiMenit = calculateWaitDuration(waktuDaftar, waktuEkspertise);
    const statusWaktuTunggu = evaluateWaitStatus(existing.unitCode, isThorax, waktuEkspertise, durasiMenit, slaMax);
    const merged: ServiceRecord = {
      ...existing,
      ...body,
      id,
      unitCode: existing.unitCode,
      tanggalMasuk,
      tanggalLahir,
      periodeBulan: `${yStr}-${mStr}`,
      periodeTriwulan: getQuarter(parseInt(mStr, 10) || 1),
      tahun: parseInt(yStr, 10) || existing.tahun,
      usiaThn: age.thn,
      usiaBln: age.bln,
      usiaHari: age.hari,
      kategoriUsia: age.kategori,
      isThorax,
      waktuDaftar,
      waktuEkspertise,
      durasiMenit,
      statusWaktuTunggu,
      updatedBy: user.namaLengkap,
    };
    const { data, error } = await sb.from('service_records').update(recordToDbRow(merged)).eq('id', id).select().single();
    if (error) throw new Error(error.message);
    const updated = mapDbRecord(data as Record<string, unknown>);
    cachedRecords = cachedRecords.map((r) => (r.id === updated.id ? updated : r));
    return { record: updated } as unknown as T;
  }

  if (recIdMatch && method === 'DELETE') {
    const id = decodeURIComponent(recIdMatch[1]);
    const { error } = await sb.from('service_records').delete().eq('id', id);
    if (error) throw new Error(error.message);
    cachedRecords = cachedRecords.filter((r) => r.id !== id);
    return { ok: true, id } as unknown as T;
  }

  // ---- Referrals ----
  if (rawPath === '/api/referrals' && method === 'POST') {
    const fromUnit = (isAll ? String(body.fromUnit || 'IGD') : user.unitCode) as UnitCode;
    const toUnit = String(body.toUnit || 'RAD') as UnitCode;
    const id = `RJK-${new Date().getFullYear()}-${Date.now().toString(36).slice(-4).toUpperCase()}`;
    const { data, error } = await sb
      .from('cross_unit_referrals')
      .insert({
        id,
        from_unit: fromUnit,
        to_unit: toUnit,
        no_rm: String(body.noRm || '').trim(),
        nama_pasien: String(body.namaPasien || '').trim(),
        dpjp: String(body.dpjp || '-'),
        prioritas: String(body.prioritas || 'Normal'),
        tindakan_diminta: String(body.tindakanDiminta || '').trim(),
        catatan_klinis: String(body.catatanKlinis || ''),
        status: 'Menunggu',
        created_by: user.namaLengkap,
      })
      .select()
      .single();
    if (error) throw new Error(error.message);
    const referral = mapDbReferral(data as Record<string, unknown>);
    cachedReferrals = [referral, ...cachedReferrals];
    await pushNotificationDb(
      `Rujukan ${referral.prioritas}: ${UNIT_MAP[fromUnit].shortName} → ${UNIT_MAP[toUnit].shortName}`,
      `${referral.tindakanDiminta} (${referral.noRm})`,
      referral.prioritas === 'Kritis' ? 'critical' : referral.prioritas === 'Cito' ? 'warning' : 'info',
      'rujukan',
      toUnit,
      user.namaLengkap,
      referral.id
    );
    return { referral } as unknown as T;
  }

  const refMatch = rawPath.match(/^\/api\/referrals\/([^/]+)\/status$/);
  if (refMatch && method === 'PATCH') {
    const id = decodeURIComponent(refMatch[1]);
    const { data, error } = await sb
      .from('cross_unit_referrals')
      .update({ status: String(body.status) })
      .eq('id', id)
      .select()
      .single();
    if (error) throw new Error(error.message);
    const referral = mapDbReferral(data as Record<string, unknown>);
    cachedReferrals = cachedReferrals.map((r) => (r.id === id ? referral : r));
    return { referral } as unknown as T;
  }

  // ---- Notifications ----
  const notifReadMatch = rawPath.match(/^\/api\/notifications\/([^/]+)\/read$/);
  if (notifReadMatch && method === 'POST') {
    const id = decodeURIComponent(notifReadMatch[1]);
    const { data: curr } = await sb.from('notifications').select('read_by').eq('id', id).maybeSingle();
    const list = Array.isArray(curr?.read_by) ? (curr.read_by as string[]) : [];
    if (!list.includes(user.id)) {
      await sb.from('notifications').update({ read_by: [...list, user.id] }).eq('id', id);
    }
    return { ok: true } as unknown as T;
  }

  if (rawPath === '/api/notifications/read-all' && method === 'POST') {
    const { data: all } = await sb.from('notifications').select('id, read_by');
    for (const row of all || []) {
      const list = Array.isArray(row.read_by) ? (row.read_by as string[]) : [];
      if (!list.includes(user.id)) {
        await sb.from('notifications').update({ read_by: [...list, user.id] }).eq('id', row.id);
      }
    }
    return { ok: true } as unknown as T;
  }

  // ---- Master Data & Targets ----
  const masterPostMatch = rawPath.match(/^\/api\/masters\/([^/]+)$/);
  if (masterPostMatch && method === 'POST') {
    const kind = masterPostMatch[1];
    const kode = String(body.kode || body.id || `${kind.slice(0, 3).toUpperCase()}-${Date.now().toString(36).slice(-4).toUpperCase()}`);
    const unitCode = String(body.unitCode || 'ALL');
    const kategori =
      kind === 'doctor' ? 'DOKTER' : kind === 'staff' ? 'STAFF' : kind === 'exam' ? 'PEMERIKSAAN' : 'MODALITAS';
    const prefix = kind === 'doctor' ? 'DOC' : kind === 'staff' ? 'STF' : kind === 'exam' ? 'EXM' : 'MOD';
    const atribut =
      kind === 'doctor'
        ? { nipSip: body.nipSip || '', spesialisasi: body.spesialisasi || '', kontak: body.kontak || '', jadwal: body.jadwal || '' }
        : kind === 'staff'
          ? { nipStr: body.nipStr || '', jabatan: body.jabatan || '', kontak: body.kontak || '', jadwal: body.jadwal || '' }
          : kind === 'exam'
            ? {
                modalitas: body.modalitas || '',
                isThorax: Boolean(body.isThorax),
                tarifRp: body.tarifRp !== undefined && body.tarifRp !== '' ? Number(body.tarifRp) : 0,
                kelompokTarif: body.kelompokTarif ? String(body.kelompokTarif) : '',
              }
            : { ruangan: body.ruangan || '' };
    const { error } = await sb.from('master_data').upsert({
      id: `${prefix}-${kode}`,
      kategori,
      unit_code: kind === 'doctor' ? 'ALL' : unitCode,
      kode,
      nama: String(body.nama || ''),
      atribut,
      status_aktif: true,
    });
    if (error) throw new Error(error.message);
    const { data: rows } = await sb.from('master_data').select('*');
    const { master } = rowsToMasterBundle((rows || []) as Record<string, unknown>[]);
    cachedExams = master.pemeriksaan;
    return { master } as unknown as T;
  }

  const masterDelMatch = rawPath.match(/^\/api\/masters\/([^/]+)\/([^/]+)$/);
  if (masterDelMatch && method === 'DELETE') {
    const [, kind, id] = masterDelMatch;
    const prefix = kind === 'doctor' ? 'DOC' : kind === 'staff' ? 'STF' : kind === 'exam' ? 'EXM' : 'MOD';
    await sb.from('master_data').delete().eq('id', `${prefix}-${decodeURIComponent(id)}`);
    const { data: rows } = await sb.from('master_data').select('*');
    const { master } = rowsToMasterBundle((rows || []) as Record<string, unknown>[]);
    cachedExams = master.pemeriksaan;
    return { master } as unknown as T;
  }

  if (rawPath === '/api/targets' && method === 'PUT') {
    const nextTargets: QualityTargets = structuredClone(cachedTargets);
    if (body.thoraxMaxMinutes !== undefined) nextTargets.thoraxMaxMinutes = Number(body.thoraxMaxMinutes);
    if (body.thoraxTargetPercent !== undefined) nextTargets.thoraxTargetPercent = Number(body.thoraxTargetPercent);
    if (body.rejectMaxPercent !== undefined) nextTargets.rejectMaxPercent = Number(body.rejectMaxPercent);
    if (body.unitCode && String(body.unitCode) in UNIT_MAP) {
      nextTargets.byUnit[String(body.unitCode)] = {
        slaMaxMinutes: Number(body.slaMaxMinutes || 60),
        targetPercent: Number(body.targetPercent || 85),
        secondaryTargetPercent: Number(body.secondaryTargetPercent ?? 90),
      };
    }
    const { error } = await sb.from('master_data').upsert({
      id: 'TGT-GLOBAL',
      kategori: 'TARGET_MUTU',
      unit_code: 'ALL',
      kode: 'TARGETS',
      nama: 'Target Mutu & SLA RSUD',
      atribut: nextTargets,
      status_aktif: true,
    });
    if (error) throw new Error(error.message);
    cachedTargets = nextTargets;
    return { targets: nextTargets } as unknown as T;
  }

  // ---- Users & RBAC (baca langsung via RLS; mutasi akun Auth via Edge Function admin-users) ----
  if (rawPath === '/api/users-rbac' && method === 'GET') {
    const [profRes, permsRes] = await Promise.all([
      sb.from('profiles').select('*').order('created_at', { ascending: true }),
      sb.from('role_permissions').select('*'),
    ]);
    if (profRes.error) throw new Error(profRes.error.message);
    if (permsRes.error) throw new Error(permsRes.error.message);
    cachedPermissions = rowsToRolePerms((permsRes.data || []) as Record<string, unknown>[]);
    return {
      users: ((profRes.data || []) as Record<string, unknown>[]).map(mapDbProfile),
      rolePermissions: cachedPermissions,
    } as unknown as T;
  }

  if (rawPath === '/api/users/seed-all-units' && method === 'POST') {
    const res = await callEdgeFunction<{
      createdCount: number;
      skippedCount: number;
      errors?: string[];
      profiles: Record<string, unknown>[];
      rolePermissions: Record<string, unknown>[];
    }>('admin-users', {
      action: 'seed-all-units',
      defaultPassword: String(body.defaultPassword || ''),
    });
    return {
      createdCount: res.createdCount,
      skippedCount: res.skippedCount,
      errors: Array.isArray(res.errors) ? res.errors : [],
      users: (res.profiles || []).map(mapDbProfile),
      rolePermissions: rowsToRolePerms(res.rolePermissions || []),
    } as unknown as T;
  }

  if (rawPath === '/api/users' && method === 'POST') {
    const res = await callEdgeFunction<{ profiles: Record<string, unknown>[]; rolePermissions: Record<string, unknown>[] }>(
      'admin-users',
      { action: 'create-or-update', ...body }
    );
    return {
      users: (res.profiles || []).map(mapDbProfile),
      rolePermissions: rowsToRolePerms(res.rolePermissions || []),
    } as unknown as T;
  }

  const resetMatch = rawPath.match(/^\/api\/users\/([^/]+)\/reset-password$/);
  if (resetMatch && method === 'POST') {
    return callEdgeFunction<T>('admin-users', {
      action: 'reset-password',
      username: decodeURIComponent(resetMatch[1]),
      newPassword: body.newPassword,
    });
  }

  const editUserMatch = rawPath.match(/^\/api\/users\/([^/]+)$/);
  if (editUserMatch && method === 'PUT') {
    const targetUsername = decodeURIComponent(editUserMatch[1]).trim().toLowerCase();
    const namaLengkap = String(body.namaLengkap || '').trim();
    if (!namaLengkap) throw new Error('Nama Lengkap wajib diisi.');
    const jabatan = String(body.jabatan || '').trim();
    const nipStr = String(body.nipStr || '').trim() || null;
    const validRoles: RoleCode[] = ['SUPER_ADMIN', 'MANAJEMEN', 'KA_INSTALASI', 'KEPALA_UNIT', 'MOD', 'STAF_UNIT'];
    const role: RoleCode = validRoles.includes(body.role as RoleCode) ? (body.role as RoleCode) : 'STAF_UNIT';
    const rawUnit = String(body.unitCode || 'RAD');
    const unitCode: UnitCode | 'ALL' =
      role === 'SUPER_ADMIN' || role === 'MANAJEMEN' || role === 'MOD'
        ? 'ALL'
        : rawUnit in UNIT_MAP
          ? (rawUnit as UnitCode)
          : 'RAD';
    const ranapZone = unitCode === 'RI' && role === 'STAF_UNIT' ? normalizeRanapZone(body.ranapZone) : null;
    const rajalPoliScope =
      unitCode === 'RJ' && Array.isArray(body.rajalPoliScope)
        ? (body.rajalPoliScope as string[]).filter(Boolean)
        : null;
    const isSelf = targetUsername === user.username.toLowerCase();
    const statusAktif = isSelf ? true : body.statusAktif !== false;

    const { data: oldProf, error: findErr } = await sb
      .from('profiles')
      .select('*')
      .eq('username', targetUsername)
      .maybeSingle();
    if (findErr) throw new Error(findErr.message);
    if (!oldProf) throw new Error('Akun petugas tidak ditemukan.');

    const updatePayload: Record<string, unknown> = {
      nama_lengkap: namaLengkap,
      jabatan,
      nip_str: nipStr,
      role,
      unit_code: unitCode,
      ranap_zone: ranapZone,
      status_aktif: statusAktif,
      updated_at: new Date().toISOString(),
    };
    if (rajalPoliScope !== null || 'rajal_poli_scope' in oldProf) {
      updatePayload.rajal_poli_scope = rajalPoliScope;
    }

    const { data: updatedProf, error: updErr } = await sb
      .from('profiles')
      .update(updatePayload)
      .eq('id', oldProf.id)
      .select()
      .single();
    if (updErr) throw new Error(updErr.message);

    await sb.from('audit_logs').insert({
      action: 'UPDATE',
      entity: 'profiles',
      entity_id: targetUsername,
      unit_code: unitCode,
      actor_id: user.id,
      actor_username: user.username,
      actor_name: user.namaLengkap,
      actor_role: user.role,
      summary: `Mengedit profil akun ${targetUsername} (${namaLengkap} · ${role})`,
      old_data: oldProf,
      new_data: updatedProf,
    });

    const [profRes, permsRes] = await Promise.all([
      sb.from('profiles').select('*').order('created_at', { ascending: true }),
      sb.from('role_permissions').select('*'),
    ]);
    return {
      users: ((profRes.data || []) as Record<string, unknown>[]).map(mapDbProfile),
      rolePermissions: rowsToRolePerms((permsRes.data || []) as Record<string, unknown>[]),
    } as unknown as T;
  }

  const delUserMatch = rawPath.match(/^\/api\/users\/([^/]+)$/);
  if (delUserMatch && method === 'DELETE') {
    const res = await callEdgeFunction<{ profiles: Record<string, unknown>[]; rolePermissions: Record<string, unknown>[] }>(
      'admin-users',
      { action: 'delete', username: decodeURIComponent(delUserMatch[1]) }
    );
    return {
      users: (res.profiles || []).map(mapDbProfile),
      rolePermissions: rowsToRolePerms(res.rolePermissions || []),
    } as unknown as T;
  }

  if (rawPath === '/api/rbac' && method === 'PUT') {
    const incoming = body.rolePermissions as RolePermissionsMap;
    const rows = (Object.keys(incoming) as RoleCode[]).map((role) => ({
      role,
      ...incoming[role],
    }));
    const { error } = await sb.from('role_permissions').upsert(rows);
    if (error) throw new Error(error.message);
    cachedPermissions = incoming;
    return { rolePermissions: incoming } as unknown as T;
  }

  // ---- Report Logs & Audit Logs ----
  if (rawPath === '/api/reports/log' && method === 'POST') {
    const id = `LAP-${Date.now().toString(36).toUpperCase()}`;
    await sb.from('report_logs').insert({
      id,
      format: String(body.format || 'PDF'),
      unit_scope: String(body.unitScope || 'ALL'),
      periode_tipe: String(body.periodeTipe || 'Tahunan'),
      periode_label: String(body.periodeLabel || ''),
      total_pasien: Number(body.totalPasien || 0),
      capaian_mutu: Number(body.capaianMutu || 0),
      angka_reject: Number(body.angkaReject || 0),
      pembuat: user.namaLengkap,
    });
    const { data } = await sb.from('report_logs').select('*').order('timestamp', { ascending: false }).limit(100);
    return { reportLogs: ((data || []) as Record<string, unknown>[]).map(mapDbReportLog) } as unknown as T;
  }

  if (rawPath === '/api/audit-logs' && method === 'GET') {
    const { data } = await sb.from('audit_logs').select('*').order('timestamp', { ascending: false }).limit(300);
    return { logs: ((data || []) as Record<string, unknown>[]).map(mapDbAudit) } as unknown as T;
  }

  // ---- AI via Supabase Edge Function ai-assistant ----
  if (rawPath === '/api/ai/extract-record' && method === 'POST') {
    const unitCode = String(body.unitCode || 'RAD');
    const { data: examRows } = await sb.from('master_data').select('nama, atribut').eq('kategori', 'PEMERIKSAAN').eq('unit_code', unitCode);
    const { data: docRows } = await sb.from('master_data').select('nama').eq('kategori', 'DOKTER');
    return callEdgeFunction<T>('ai-assistant', {
      action: 'extract-record',
      unitCode,
      noteText: body.noteText,
      catalogNames: (examRows || []).map((e) => `${e.nama} [${(e.atribut as Record<string, unknown>)?.modalitas || ''}]`),
      doctors: (docRows || []).map((d) => String(d.nama)),
    });
  }

  if (rawPath === '/api/ai/map-simrs-columns' && method === 'POST') {
    return callEdgeFunction<T>('ai-assistant', {
      action: 'map-simrs-columns',
      unitCode: String(body.unitCode || 'RAD'),
      headers: body.headers,
      sampleRows: body.sampleRows,
    });
  }

  if (rawPath === '/api/ai/parse-simrs-batch' && method === 'POST') {
    const unitCode = String(body.unitCode || 'RAD');
    const [examRes, docRes, modRes] = await Promise.all([
      sb.from('master_data').select('nama').eq('kategori', 'PEMERIKSAAN').eq('unit_code', unitCode),
      sb.from('master_data').select('nama').eq('kategori', 'DOKTER'),
      sb.from('master_data').select('nama').eq('kategori', 'MODALITAS').eq('unit_code', unitCode),
    ]);
    return callEdgeFunction<T>('ai-assistant', {
      action: 'parse-simrs-batch',
      unitCode,
      textContent: body.textContent,
      mediaBase64: body.mediaBase64,
      mediaMimeType: body.mediaMimeType,
      catalogNames: (examRes.data || []).map((e) => String(e.nama)),
      doctors: (docRes.data || []).map((d) => String(d.nama)),
      locations: (modRes.data || []).map((m) => String(m.nama)),
    });
  }

  if (rawPath === '/api/ai/executive-summary' && method === 'POST') {
    const unitScope = (body.unitScope as UnitCode | 'ALL') || 'ALL';
    const filter = (body.filter as PeriodFilter) || parseFilterFromParams(new URLSearchParams());
    const analytics = computeAnalytics(cachedRecords, cachedTargets, unitScope, filter);
    return callEdgeFunction<T>('ai-assistant', {
      action: 'executive-summary',
      payload: {
        periode: body.periodLabel,
        kpi: analytics.kpi,
        perbandinganUnit: analytics.byUnit,
        topTindakan: analytics.top10Exams,
      },
    });
  }

  if (rawPath === '/api/ai/detect-anomalies' && method === 'POST') {
    const unitScope = (body.unitScope as UnitCode | 'ALL') || 'ALL';
    const filter = (body.filter as PeriodFilter) || parseFilterFromParams(new URLSearchParams());
    const analytics = computeAnalytics(cachedRecords, cachedTargets, unitScope, filter);
    return callEdgeFunction<T>('ai-assistant', {
      action: 'detect-anomalies',
      payload: {
        kpi: analytics.kpi,
        pendingReferrals: cachedReferrals.filter((r) => r.status !== 'Selesai').length,
        units: analytics.byUnit,
        rejectReasons: analytics.byAlasanReject,
      },
    });
  }

  if (rawPath === '/api/admin/reset-transactional-data' && method === 'POST') {
    const result = await resetFreshHospitalSupabase(
      cachedProfile,
      String(body.confirmation || '')
    );
    cachedRecords = [];
    cachedReferrals = [];
    return result as unknown as T;
  }

  const bdrsHandled = await handleBdrsSupabaseRequest<T>(rawPath, method, body, cachedProfile);
  if (bdrsHandled !== null) {
    return bdrsHandled;
  }

  const ranapHandled = await handleRanapSupabaseRequest<T>(rawPath, method, body, cachedProfile);
  if (ranapHandled !== null) {
    return ranapHandled;
  }

  const igdHandled = await handleIgdSupabaseRequest<T>(rawPath, method, body, cachedProfile);
  if (igdHandled !== null) {
    return igdHandled;
  }

  const ipiHandled = await handleIpiSupabaseRequest<T>(rawPath, params, method, body, cachedProfile);
  if (ipiHandled !== null) {
    return ipiHandled;
  }

  const rajalHandled = await handleRajalSupabaseRequest<T>(rawPath, params, method, body, cachedProfile);
  if (rajalHandled !== null) {
    return rajalHandled;
  }

  const ibsHandled = await handleIbsSupabaseRequest<T>(rawPath, params, method, body, cachedProfile);
  if (ibsHandled !== null) {
    return ibsHandled;
  }

  const labHandled = await handleLabSupabaseRequest<T>(rawPath, params, method, body, cachedProfile);
  if (labHandled !== null) {
    return labHandled;
  }

  const ponekHandled = await handlePonekSupabaseRequest<T>(rawPath, params, method, body, cachedProfile);
  if (ponekHandled !== null) {
    return ponekHandled;
  }

  const radHandled = await handleRadiologiSupabaseRequest<T>(
    rawPath,
    params,
    method,
    body,
    user,
    rowsToMasterBundle
  );
  if (radHandled !== null) {
    if (rawPath === '/api/radiologi/sync-perda-2025' && radHandled && typeof radHandled === 'object' && 'master' in radHandled) {
      cachedExams = ((radHandled as { master?: MasterDataBundle }).master?.pemeriksaan) || cachedExams;
    }
    return radHandled;
  }

  const pmkpHandled = await handlePmkpSupabaseRequest<T>(
    rawPath,
    params,
    method,
    body,
    cachedProfile,
    cachedRecords
  );
  if (pmkpHandled !== null) {
    return pmkpHandled;
  }

  throw new Error(`Endpoint ${method} ${rawPath} tidak didukung pada mode Supabase.`);
}
