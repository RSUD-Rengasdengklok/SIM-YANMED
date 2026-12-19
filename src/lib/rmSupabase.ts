import { supabase } from './supabase';
import type {
  RmBootstrapBundle,
  RmClaimInap,
  RmClaimJalan,
  RmClaimPending,
  RmDataLock,
  RmImportKind,
  RmImportSummary,
  RmLockModuleScope,
  UserProfile,
} from '../shared/types';
import {
  buildLockId,
  canAccessRmModule,
  canDeleteRm,
  canManageRmLocks,
  canWriteRm,
  computeCodingAndCompleteness,
  computeUsiaPasien,
  extractCanonicalBpjsSep,
  extractPeriodYmFromRecord,
  findActiveLockForPeriod,
  formatPeriodYmLabel,
  normalizeDpjpName,
  normalizeIcdList,
  normalizeInpatientRoom,
  normalizeLockPeriodYm,
  normalizeOutpatientPoli,
  normalizeRmDate,
  normalizeRsRujukan,
  parseTarifNumber,
  RM_LOCK_SCOPES,
} from '../shared/rmCasemix';

const MISSING_MIGRATION_MSG =
  'Tabel Rekam Medis (RM) belum tersedia di Supabase. Jalankan file supabase_migrate_rm_casemix.sql di SQL Editor Supabase terlebih dahulu.';

function isMissingRelation(err: { code?: string; message?: string } | null | undefined): boolean {
  if (!err) return false;
  const code = String(err.code || '');
  const msg = String(err.message || '').toLowerCase();
  return (
    code === '42P01' ||
    code === 'PGRST205' ||
    msg.includes('could not find the table') ||
    msg.includes('does not exist')
  );
}

function requireClient() {
  if (!supabase) throw new Error('Supabase belum dikonfigurasi.');
  return supabase;
}

function mapInap(r: Record<string, unknown>): RmClaimInap {
  return {
    id: String(r.id || ''),
    noSep: String(r.no_sep || '-'),
    parentSep: String(r.parent_sep || ''),
    namaPasien: String(r.nama_pasien || ''),
    noRm: String(r.no_rm || ''),
    hakKelas: String(r.hak_kelas || ''),
    namaRuangan: String(r.nama_ruangan || ''),
    nomorKamar: String(r.nomor_kamar || ''),
    kelasRawat: String(r.kelas_rawat || ''),
    tanggalRegistrasi: String(r.tanggal_registrasi || ''),
    tanggalPulang: String(r.tanggal_pulang || ''),
    tanggalAcuanKlaim: String(r.tanggal_acuan_klaim || ''),
    periodYm: String(r.period_ym || ''),
    namaDpjp: String(r.nama_dpjp || ''),
    icd10: String(r.icd_10 || ''),
    icd9: String(r.icd_9 || ''),
    tarifInacbg: Number(r.tarif_inacbg || 0),
    statusPending: r.status_pending === 'Ya' ? 'Ya' : 'Tidak',
    alasanPending: String(r.alasan_pending || ''),
    rujukEksternal: r.rujuk_eksternal === 'Ya' ? 'Ya' : 'Tidak',
    rsRujukan: String(r.rs_rujukan || ''),
    tindakLanjut: String(r.tindak_lanjut || ''),
    statusKoding: r.status_koding === 'Sudah' ? 'Sudah' : 'Belum',
    statusAkhir: (String(r.status_akhir || 'BELUM LENGKAP') as RmClaimInap['statusAkhir']),
    isBayiSehat: Boolean(r.is_bayi_sehat),
    isKonsulInternal: Boolean(r.is_konsul_internal),
    jenisKelamin: (String(r.jenis_kelamin || '') as RmClaimInap['jenisKelamin']),
    tanggalLahir: String(r.tanggal_lahir || ''),
    usiaPasien: String(r.usia_pasien || ''),
    catatan: String(r.catatan || ''),
    sourceImport: String(r.source_import || 'Input Manual'),
    updatedBy: String(r.updated_by || ''),
    updatedAt: String(r.updated_at || new Date().toISOString()),
  };
}

function inapToDb(r: RmClaimInap) {
  return {
    id: r.id,
    no_sep: r.noSep,
    parent_sep: r.parentSep || '',
    nama_pasien: r.namaPasien,
    no_rm: r.noRm,
    hak_kelas: r.hakKelas,
    nama_ruangan: r.namaRuangan,
    nomor_kamar: r.nomorKamar,
    kelas_rawat: r.kelasRawat,
    tanggal_registrasi: r.tanggalRegistrasi,
    tanggal_pulang: r.tanggalPulang,
    tanggal_acuan_klaim: r.tanggalAcuanKlaim,
    period_ym: r.periodYm,
    nama_dpjp: r.namaDpjp,
    icd_10: r.icd10,
    icd_9: r.icd9,
    tarif_inacbg: r.tarifInacbg,
    status_pending: r.statusPending,
    alasan_pending: r.alasanPending,
    rujuk_eksternal: r.rujukEksternal,
    rs_rujukan: r.rsRujukan,
    tindak_lanjut: r.tindakLanjut || '',
    status_koding: r.statusKoding,
    status_akhir: r.statusAkhir,
    is_bayi_sehat: r.isBayiSehat,
    is_konsul_internal: Boolean(r.isKonsulInternal),
    jenis_kelamin: r.jenisKelamin,
    tanggal_lahir: r.tanggalLahir,
    usia_pasien: r.usiaPasien,
    catatan: r.catatan,
    source_import: r.sourceImport,
    updated_by: r.updatedBy,
    updated_at: r.updatedAt,
  };
}

function mapJalan(r: Record<string, unknown>): RmClaimJalan {
  return {
    id: String(r.id || ''),
    noSep: String(r.no_sep || '-'),
    parentSep: String(r.parent_sep || ''),
    namaPasien: String(r.nama_pasien || ''),
    noRm: String(r.no_rm || ''),
    jenisLayanan: String(r.jenis_layanan || 'Poli Umum'),
    tanggalRegistrasi: String(r.tanggal_registrasi || ''),
    tanggalAcuanKlaim: String(r.tanggal_acuan_klaim || ''),
    periodYm: String(r.period_ym || ''),
    dpjp: String(r.dpjp || ''),
    icd10: String(r.icd_10 || ''),
    icd9: String(r.icd_9 || ''),
    tarifInacbg: Number(r.tarif_inacbg || 0),
    statusPending: r.status_pending === 'Ya' ? 'Ya' : 'Tidak',
    alasanPending: String(r.alasan_pending || ''),
    rujukEksternal: r.rujuk_eksternal === 'Ya' ? 'Ya' : 'Tidak',
    rsRujukan: String(r.rs_rujukan || ''),
    tindakLanjut: String(r.tindak_lanjut || ''),
    statusKoding: r.status_koding === 'Sudah' ? 'Sudah' : 'Belum',
    ketTidakLengkap: String(r.ket_tidak_lengkap || ''),
    statusAkhir: (String(r.status_akhir || 'BELUM LENGKAP') as RmClaimJalan['statusAkhir']),
    isKonsulInternal: Boolean(r.is_konsul_internal),
    masukRanapExcluded: Boolean(r.masuk_ranap_excluded),
    jenisKelamin: (String(r.jenis_kelamin || '') as RmClaimJalan['jenisKelamin']),
    tanggalLahir: String(r.tanggal_lahir || ''),
    usiaPasien: String(r.usia_pasien || ''),
    catatan: String(r.catatan || ''),
    sourceImport: String(r.source_import || 'Input Manual'),
    updatedBy: String(r.updated_by || ''),
    updatedAt: String(r.updated_at || new Date().toISOString()),
  };
}

function jalanToDb(r: RmClaimJalan) {
  return {
    id: r.id,
    no_sep: r.noSep,
    parent_sep: r.parentSep,
    nama_pasien: r.namaPasien,
    no_rm: r.noRm,
    jenis_layanan: r.jenisLayanan,
    tanggal_registrasi: r.tanggalRegistrasi,
    tanggal_acuan_klaim: r.tanggalAcuanKlaim,
    period_ym: r.periodYm,
    dpjp: r.dpjp,
    icd_10: r.icd10,
    icd_9: r.icd9,
    tarif_inacbg: r.tarifInacbg,
    status_pending: r.statusPending,
    alasan_pending: r.alasanPending,
    rujuk_eksternal: r.rujukEksternal,
    rs_rujukan: r.rsRujukan,
    tindak_lanjut: r.tindakLanjut,
    status_koding: r.statusKoding,
    ket_tidak_lengkap: r.ketTidakLengkap,
    status_akhir: r.statusAkhir,
    is_konsul_internal: r.isKonsulInternal,
    masuk_ranap_excluded: r.masukRanapExcluded,
    jenis_kelamin: r.jenisKelamin,
    tanggal_lahir: r.tanggalLahir,
    usia_pasien: r.usiaPasien,
    catatan: r.catatan,
    source_import: r.sourceImport,
    updated_by: r.updatedBy,
    updated_at: r.updatedAt,
  };
}

function mapPending(r: Record<string, unknown>): RmClaimPending {
  return {
    id: String(r.id || ''),
    tahap: r.tahap === 'Tahap_2' ? 'Tahap_2' : 'Tahap_1',
    jenisLayanan: r.jenis_layanan === 'Rawat Inap' ? 'Rawat Inap' : 'Rawat Jalan',
    noSep: String(r.no_sep || '-'),
    namaPasien: String(r.nama_pasien || ''),
    noRm: String(r.no_rm || ''),
    namaRuangan: String(r.nama_ruangan || ''),
    tanggalRegistrasi: String(r.tanggal_registrasi || ''),
    tanggalPulang: String(r.tanggal_pulang || ''),
    tanggalAcuanKlaim: String(r.tanggal_acuan_klaim || ''),
    periodYm: String(r.period_ym || ''),
    namaDpjp: String(r.nama_dpjp || ''),
    icd10Asal: String(r.icd_10_asal || ''),
    icd9Asal: String(r.icd_9_asal || ''),
    tarifAsal: Number(r.tarif_asal || 0),
    icd10: String(r.icd_10 || ''),
    icd9: String(r.icd_9 || ''),
    tarifInacbg: Number(r.tarif_inacbg || 0),
    alasanPending: String(r.alasan_pending || ''),
    statusRevisi: String(r.status_revisi || ''),
    statusKoding: r.status_koding === 'Sudah' ? 'Sudah' : 'Belum',
    selesaiRevisi: Boolean(r.selesai_revisi),
    catatan: String(r.catatan || ''),
    updatedBy: String(r.updated_by || ''),
    updatedAt: String(r.updated_at || new Date().toISOString()),
  };
}

function pendingToDb(r: RmClaimPending) {
  return {
    id: r.id,
    tahap: r.tahap,
    jenis_layanan: r.jenisLayanan,
    no_sep: r.noSep,
    nama_pasien: r.namaPasien,
    no_rm: r.noRm,
    nama_ruangan: r.namaRuangan,
    tanggal_registrasi: r.tanggalRegistrasi,
    tanggal_pulang: r.tanggalPulang,
    tanggal_acuan_klaim: r.tanggalAcuanKlaim,
    period_ym: r.periodYm,
    nama_dpjp: r.namaDpjp,
    icd_10_asal: r.icd10Asal,
    icd_9_asal: r.icd9Asal,
    tarif_asal: r.tarifAsal,
    icd_10: r.icd10,
    icd_9: r.icd9,
    tarif_inacbg: r.tarifInacbg,
    alasan_pending: r.alasanPending,
    status_revisi: r.statusRevisi,
    status_koding: r.statusKoding,
    selesai_revisi: r.selesaiRevisi,
    catatan: r.catatan,
    updated_by: r.updatedBy,
    updated_at: r.updatedAt,
  };
}

function mapLock(r: Record<string, unknown>): RmDataLock {
  return {
    lockId: String(r.lock_id || ''),
    moduleScope: (String(r.module_scope || 'ALL') as RmLockModuleScope),
    periodYm: String(r.period_ym || ''),
    isLocked: Boolean(r.is_locked),
    reason: String(r.reason || ''),
    lockedBy: String(r.locked_by || ''),
    lockedAt: String(r.locked_at || new Date().toISOString()),
  };
}

async function loadRmBundle(): Promise<RmBootstrapBundle> {
  const sb = requireClient();
  const [inapRes, jalanRes, pendingRes, locksRes] = await Promise.all([
    sb.from('rm_claims_inap').select('*').order('updated_at', { ascending: false }).limit(2000),
    sb.from('rm_claims_jalan').select('*').order('updated_at', { ascending: false }).limit(2000),
    sb.from('rm_claims_pending').select('*').order('updated_at', { ascending: false }).limit(2000),
    sb.from('rm_data_locks').select('*').order('period_ym', { ascending: false }),
  ]);
  const firstErr = inapRes.error || jalanRes.error || pendingRes.error || locksRes.error;
  if (firstErr) {
    throw new Error(isMissingRelation(firstErr) ? MISSING_MIGRATION_MSG : firstErr.message);
  }
  return {
    inap: ((inapRes.data || []) as Record<string, unknown>[]).map(mapInap),
    jalan: ((jalanRes.data || []) as Record<string, unknown>[]).map(mapJalan),
    pending: ((pendingRes.data || []) as Record<string, unknown>[]).map(mapPending),
    locks: ((locksRes.data || []) as Record<string, unknown>[]).map(mapLock),
    serverTime: new Date().toISOString(),
  };
}

function buildInap(b: Record<string, unknown>, actorName: string, old?: RmClaimInap): RmClaimInap {
  const rawSep = String(b.noSep ?? old?.noSep ?? '-').trim() || '-';
  const noSep = rawSep === '-' || /^(KONSUL|RB)_/i.test(rawSep) ? rawSep : extractCanonicalBpjsSep(rawSep) || rawSep;
  const namaPasien = String(b.namaPasien ?? old?.namaPasien ?? '').trim();
  const tglReg = normalizeRmDate(b.tanggalRegistrasi ?? old?.tanggalRegistrasi ?? '', noSep);
  const tglPulang = normalizeRmDate(b.tanggalPulang ?? old?.tanggalPulang ?? '', noSep);
  const tglAcuan = normalizeRmDate(b.tanggalAcuanKlaim ?? old?.tanggalAcuanKlaim ?? '', noSep) || tglPulang || tglReg;
  const periodYm = extractPeriodYmFromRecord(tglAcuan, tglPulang, tglReg, noSep);
  const icd10 = normalizeIcdList(b.icd10 ?? old?.icd10 ?? '');
  const icd9 = normalizeIcdList(b.icd9 ?? old?.icd9 ?? '');
  const tarif = parseTarifNumber(b.tarifInacbg ?? old?.tarifInacbg ?? 0);
  const statusPending: 'Ya' | 'Tidak' = (b.statusPending ?? old?.statusPending) === 'Ya' ? 'Ya' : 'Tidak';
  const room = normalizeInpatientRoom(b.namaRuangan ?? old?.namaRuangan ?? '');
  const tindakLanjut = String(b.tindakLanjut ?? old?.tindakLanjut ?? '').trim();
  const ev = computeCodingAndCompleteness({
    jenisRawat: 'Rawat Inap',
    noSep,
    namaPasien,
    tanggalAcuanKlaim: tglAcuan,
    icd10,
    icd9,
    tarifInacbg: tarif,
    statusPending,
    forceKonsul: typeof b.isKonsulInternal === 'boolean' ? b.isKonsulInternal : old?.isKonsulInternal,
    forceBayiSehat: typeof b.isBayiSehat === 'boolean' ? b.isBayiSehat : undefined,
  });
  const rs = normalizeRsRujukan(b.rsRujukan ?? old?.rsRujukan ?? '', tindakLanjut);
  const rujukEksternal: 'Ya' | 'Tidak' =
    b.rujukEksternal === 'Ya' || b.rujukEksternal === 'Tidak' ? b.rujukEksternal : rs.rujukEksternal;
  const tglLahir = normalizeRmDate(b.tanggalLahir ?? old?.tanggalLahir ?? '');
  const usiaRaw = String(b.usiaPasien ?? old?.usiaPasien ?? '').trim();
  const usiaPasien = usiaRaw || computeUsiaPasien(tglLahir, tglReg || tglAcuan);

  return {
    id: old?.id || `RM-RI-${Date.now().toString(36).toUpperCase()}-${Math.floor(100 + Math.random() * 899)}`,
    noSep,
    parentSep: String(b.parentSep ?? old?.parentSep ?? '').trim(),
    namaPasien,
    noRm: String(b.noRm ?? old?.noRm ?? '').trim(),
    hakKelas: String(b.hakKelas ?? old?.hakKelas ?? '').trim(),
    namaRuangan: room.namaRuangan || String(b.namaRuangan ?? old?.namaRuangan ?? '').trim(),
    nomorKamar: String(b.nomorKamar ?? old?.nomorKamar ?? room.nomorKamar).trim(),
    kelasRawat: String(b.kelasRawat ?? old?.kelasRawat ?? room.kelasRawat).trim(),
    tanggalRegistrasi: tglReg,
    tanggalPulang: tglPulang,
    tanggalAcuanKlaim: tglAcuan,
    periodYm,
    namaDpjp: normalizeDpjpName(b.namaDpjp ?? old?.namaDpjp ?? ''),
    icd10,
    icd9,
    tarifInacbg: ev.isBayiSehat || ev.isKonsulInternal ? 0 : tarif,
    statusPending,
    alasanPending: statusPending === 'Ya' ? String(b.alasanPending ?? old?.alasanPending ?? '').trim() : '',
    rujukEksternal,
    rsRujukan: rujukEksternal === 'Ya' ? rs.rsRujukan || String(b.rsRujukan ?? old?.rsRujukan ?? '').trim() : '',
    tindakLanjut,
    statusKoding: ev.statusKoding,
    statusAkhir: ev.statusAkhir,
    isBayiSehat: ev.isBayiSehat,
    isKonsulInternal: ev.isKonsulInternal,
    jenisKelamin: b.jenisKelamin === 'Perempuan' || b.jenisKelamin === 'Laki-laki' ? b.jenisKelamin : old?.jenisKelamin || '',
    tanggalLahir: tglLahir,
    usiaPasien,
    catatan: String(b.catatan ?? old?.catatan ?? '').trim(),
    sourceImport: String(b.sourceImport ?? old?.sourceImport ?? 'Input Manual'),
    updatedBy: actorName,
    updatedAt: new Date().toISOString(),
  };
}

function buildJalan(b: Record<string, unknown>, actorName: string, old?: RmClaimJalan): RmClaimJalan {
  const rawSep = String(b.noSep ?? old?.noSep ?? '-').trim() || '-';
  const noSep = rawSep === '-' || /^(KONSUL|RB)_/i.test(rawSep) ? rawSep : extractCanonicalBpjsSep(rawSep) || rawSep;
  const namaPasien = String(b.namaPasien ?? old?.namaPasien ?? '').trim();
  const jenisLayanan = normalizeOutpatientPoli(b.jenisLayanan ?? old?.jenisLayanan ?? 'Poli Umum');
  const tglReg = normalizeRmDate(b.tanggalRegistrasi ?? old?.tanggalRegistrasi ?? '', noSep);
  const tglAcuan = normalizeRmDate(b.tanggalAcuanKlaim ?? old?.tanggalAcuanKlaim ?? '', noSep) || tglReg;
  const periodYm = extractPeriodYmFromRecord(tglAcuan, '', tglReg, noSep);
  const icd10 = normalizeIcdList(b.icd10 ?? old?.icd10 ?? '');
  const icd9 = normalizeIcdList(b.icd9 ?? old?.icd9 ?? '');
  const tarif = parseTarifNumber(b.tarifInacbg ?? old?.tarifInacbg ?? 0);
  const statusPending: 'Ya' | 'Tidak' = (b.statusPending ?? old?.statusPending) === 'Ya' ? 'Ya' : 'Tidak';
  const tindakLanjut = String(b.tindakLanjut ?? old?.tindakLanjut ?? '').trim();
  const ev = computeCodingAndCompleteness({
    jenisRawat: 'Rawat Jalan',
    noSep,
    namaPasien,
    jenisLayanan,
    tanggalAcuanKlaim: tglAcuan,
    icd10,
    icd9,
    tarifInacbg: tarif,
    statusPending,
    forceKonsul: typeof b.isKonsulInternal === 'boolean' ? b.isKonsulInternal : old?.isKonsulInternal,
  });
  const rs = normalizeRsRujukan(b.rsRujukan ?? old?.rsRujukan ?? '', tindakLanjut);
  const rujukEksternal: 'Ya' | 'Tidak' =
    b.rujukEksternal === 'Ya' || b.rujukEksternal === 'Tidak' ? b.rujukEksternal : rs.rujukEksternal;
  const tglLahir = normalizeRmDate(b.tanggalLahir ?? old?.tanggalLahir ?? '');
  const usiaRaw = String(b.usiaPasien ?? old?.usiaPasien ?? '').trim();
  const usiaPasien = usiaRaw || computeUsiaPasien(tglLahir, tglReg || tglAcuan);

  return {
    id: old?.id || `RM-RJ-${Date.now().toString(36).toUpperCase()}-${Math.floor(100 + Math.random() * 899)}`,
    noSep,
    parentSep: String(b.parentSep ?? old?.parentSep ?? '').trim(),
    namaPasien,
    noRm: String(b.noRm ?? old?.noRm ?? '').trim(),
    jenisLayanan,
    tanggalRegistrasi: tglReg,
    tanggalAcuanKlaim: tglAcuan,
    periodYm,
    dpjp: normalizeDpjpName(b.dpjp ?? old?.dpjp ?? ''),
    icd10,
    icd9,
    tarifInacbg: ev.isKonsulInternal ? 0 : tarif,
    statusPending,
    alasanPending: statusPending === 'Ya' ? String(b.alasanPending ?? old?.alasanPending ?? '').trim() : '',
    rujukEksternal,
    rsRujukan: rujukEksternal === 'Ya' ? rs.rsRujukan || String(b.rsRujukan ?? old?.rsRujukan ?? '').trim() : '',
    tindakLanjut,
    statusKoding: ev.statusKoding,
    ketTidakLengkap: ev.ketTidakLengkap,
    statusAkhir: ev.statusAkhir,
    isKonsulInternal: ev.isKonsulInternal,
    masukRanapExcluded: old?.masukRanapExcluded || false,
    jenisKelamin: b.jenisKelamin === 'Perempuan' || b.jenisKelamin === 'Laki-laki' ? b.jenisKelamin : old?.jenisKelamin || '',
    tanggalLahir: tglLahir,
    usiaPasien,
    catatan: String(b.catatan ?? old?.catatan ?? '').trim(),
    sourceImport: String(b.sourceImport ?? old?.sourceImport ?? 'Input Manual'),
    updatedBy: actorName,
    updatedAt: new Date().toISOString(),
  };
}

export async function handleRmSupabaseRequest<T>(
  rawPath: string,
  method: string,
  body: Record<string, unknown>,
  user: UserProfile | null
): Promise<T | null> {
  if (!rawPath.startsWith('/api/rm/')) return null;
  if (!user) throw new Error('Sesi tidak valid. Silakan login kembali.');
  const sb = requireClient();

  if (rawPath === '/api/rm/bootstrap' && method === 'GET') {
    if (!canAccessRmModule(user)) {
      throw new Error('Akses terbatas untuk unit Rekam Medis (RM), Manajemen, dan Super Admin.');
    }
    return (await loadRmBundle()) as unknown as T;
  }

  if (rawPath === '/api/rm/inap' && method === 'POST') {
    if (!canWriteRm(user)) throw new Error('Tidak memiliki izin menambah klaim Rawat Inap.');
    const bundle = await loadRmBundle();
    const rec = buildInap(body, user.namaLengkap);
    const lock = findActiveLockForPeriod(bundle.locks, 'CBGS_REGULER', rec.periodYm);
    if (lock) throw new Error(`Periode ${formatPeriodYmLabel(rec.periodYm)} sedang dikunci (${lock.reason}).`);
    const { error } = await sb.from('rm_claims_inap').insert(inapToDb(rec));
    if (error) throw new Error(isMissingRelation(error) ? MISSING_MIGRATION_MSG : error.message);
    return { ...(await loadRmBundle()), record: rec, message: `Data ${rec.namaPasien} tersimpan.` } as unknown as T;
  }

  const inapMatch = rawPath.match(/^\/api\/rm\/inap\/([^/]+)$/);
  if (inapMatch && method === 'PUT') {
    if (!canWriteRm(user)) throw new Error('Tidak memiliki izin mengubah klaim Rawat Inap.');
    const id = decodeURIComponent(inapMatch[1]);
    const bundle = await loadRmBundle();
    const old = bundle.inap.find((r) => r.id === id);
    if (!old) throw new Error('Data klaim Rawat Inap tidak ditemukan.');
    if (findActiveLockForPeriod(bundle.locks, 'CBGS_REGULER', old.periodYm)) {
      throw new Error(`Periode ${formatPeriodYmLabel(old.periodYm)} sedang dikunci.`);
    }
    const updated = buildInap(body, user.namaLengkap, old);
    const { error } = await sb.from('rm_claims_inap').update(inapToDb(updated)).eq('id', id);
    if (error) throw new Error(error.message);
    return { ...(await loadRmBundle()), record: updated, message: `Koding ${updated.namaPasien} tersimpan.` } as unknown as T;
  }

  if (inapMatch && method === 'DELETE') {
    if (!canDeleteRm(user)) throw new Error('Hanya Kepala Unit RM, Manajemen, atau Super Admin yang dapat menghapus data.');
    const id = decodeURIComponent(inapMatch[1]);
    const { error } = await sb.from('rm_claims_inap').delete().eq('id', id);
    if (error) throw new Error(error.message);
    return { ...(await loadRmBundle()), message: 'Data klaim berhasil dihapus.' } as unknown as T;
  }

  if (rawPath === '/api/rm/jalan' && method === 'POST') {
    if (!canWriteRm(user)) throw new Error('Tidak memiliki izin menambah klaim Rawat Jalan/IGD.');
    const bundle = await loadRmBundle();
    const rec = buildJalan(body, user.namaLengkap);
    const lock = findActiveLockForPeriod(bundle.locks, 'CBGS_REGULER', rec.periodYm);
    if (lock) throw new Error(`Periode ${formatPeriodYmLabel(rec.periodYm)} sedang dikunci.`);
    const { error } = await sb.from('rm_claims_jalan').insert(jalanToDb(rec));
    if (error) throw new Error(isMissingRelation(error) ? MISSING_MIGRATION_MSG : error.message);
    return { ...(await loadRmBundle()), record: rec, message: `Data ${rec.namaPasien} tersimpan.` } as unknown as T;
  }

  const jalanMatch = rawPath.match(/^\/api\/rm\/jalan\/([^/]+)$/);
  if (jalanMatch && method === 'PUT') {
    if (!canWriteRm(user)) throw new Error('Tidak memiliki izin mengubah klaim Rawat Jalan/IGD.');
    const id = decodeURIComponent(jalanMatch[1]);
    const bundle = await loadRmBundle();
    const old = bundle.jalan.find((r) => r.id === id);
    if (!old) throw new Error('Data klaim Rawat Jalan/IGD tidak ditemukan.');
    if (findActiveLockForPeriod(bundle.locks, 'CBGS_REGULER', old.periodYm)) {
      throw new Error(`Periode ${formatPeriodYmLabel(old.periodYm)} sedang dikunci.`);
    }
    const updated = buildJalan(body, user.namaLengkap, old);
    const { error } = await sb.from('rm_claims_jalan').update(jalanToDb(updated)).eq('id', id);
    if (error) throw new Error(error.message);
    return { ...(await loadRmBundle()), record: updated, message: `Koding ${updated.namaPasien} tersimpan.` } as unknown as T;
  }

  if (jalanMatch && method === 'DELETE') {
    if (!canDeleteRm(user)) throw new Error('Hanya Kepala Unit RM, Manajemen, atau Super Admin yang dapat menghapus data.');
    const id = decodeURIComponent(jalanMatch[1]);
    const { error } = await sb.from('rm_claims_jalan').delete().eq('id', id);
    if (error) throw new Error(error.message);
    return { ...(await loadRmBundle()), message: 'Data klaim berhasil dihapus.' } as unknown as T;
  }

  if (rawPath === '/api/rm/pending' && method === 'POST') {
    if (!canWriteRm(user)) throw new Error('Tidak memiliki izin menambah data Pending.');
    const bundle = await loadRmBundle();
    const tahap = body.tahap === 'Tahap_2' ? 'Tahap_2' : 'Tahap_1';
    const scope = tahap === 'Tahap_2' ? 'PENDING_2' : 'PENDING_1';
    const noSep = String(body.noSep || '-').trim() || '-';
    const tglReg = normalizeRmDate(body.tanggalRegistrasi || '', noSep);
    const tglPulang = normalizeRmDate(body.tanggalPulang || '', noSep);
    const tglAcuan = normalizeRmDate(body.tanggalAcuanKlaim || '', noSep) || tglPulang || tglReg;
    const periodYm = extractPeriodYmFromRecord(tglAcuan, tglPulang, tglReg, noSep);
    if (findActiveLockForPeriod(bundle.locks, scope, periodYm)) {
      throw new Error(`Periode ${formatPeriodYmLabel(periodYm)} sedang dikunci.`);
    }
    const icd10 = normalizeIcdList(body.icd10 || '');
    const icd9 = normalizeIcdList(body.icd9 || '');
    const tarif = parseTarifNumber(body.tarifInacbg || 0);
    const selesai = Boolean(body.selesaiRevisi);
    const rec: RmClaimPending = {
      id: `RM-${tahap === 'Tahap_2' ? 'PD2' : 'PD1'}-${Date.now().toString(36).toUpperCase()}`,
      tahap,
      jenisLayanan: body.jenisLayanan === 'Rawat Inap' ? 'Rawat Inap' : 'Rawat Jalan',
      noSep: noSep === '-' ? '-' : extractCanonicalBpjsSep(noSep) || noSep,
      namaPasien: String(body.namaPasien || `Pasien ${noSep}`).trim(),
      noRm: String(body.noRm || '').trim(),
      namaRuangan: String(body.namaRuangan || '').trim(),
      tanggalRegistrasi: tglReg,
      tanggalPulang: tglPulang,
      tanggalAcuanKlaim: tglAcuan,
      periodYm,
      namaDpjp: normalizeDpjpName(body.namaDpjp || ''),
      icd10Asal: normalizeIcdList(body.icd10Asal || icd10),
      icd9Asal: normalizeIcdList(body.icd9Asal || icd9),
      tarifAsal: parseTarifNumber(body.tarifAsal || tarif),
      icd10,
      icd9,
      tarifInacbg: tarif,
      alasanPending: String(body.alasanPending || '').trim(),
      statusRevisi: selesai ? '[SELESAI REVISI]' : tahap === 'Tahap_2' ? '[PENDING TAHAP 2]' : '',
      statusKoding: icd10 ? 'Sudah' : 'Belum',
      selesaiRevisi: selesai,
      catatan: String(body.catatan || '').trim(),
      updatedBy: user.namaLengkap,
      updatedAt: new Date().toISOString(),
    };
    const { error } = await sb.from('rm_claims_pending').insert(pendingToDb(rec));
    if (error) throw new Error(isMissingRelation(error) ? MISSING_MIGRATION_MSG : error.message);
    return { ...(await loadRmBundle()), record: rec, message: 'Data Pending tersimpan.' } as unknown as T;
  }

  const pendEscMatch = rawPath.match(/^\/api\/rm\/pending\/([^/]+)\/escalate$/);
  if (pendEscMatch && method === 'POST') {
    if (!canWriteRm(user)) throw new Error('Tidak memiliki izin mengeskalasi Pending.');
    const id = decodeURIComponent(pendEscMatch[1]);
    const bundle = await loadRmBundle();
    const src = bundle.pending.find((p) => p.id === id);
    if (!src) throw new Error('Data Pending Tahap 1 tidak ditemukan.');
    if (findActiveLockForPeriod(bundle.locks, 'PENDING_2', src.periodYm)) {
      throw new Error(`Periode ${formatPeriodYmLabel(src.periodYm)} pada Pending Tahap 2 sedang dikunci.`);
    }
    const escalated: RmClaimPending = {
      ...src,
      id: `RM-PD2-${Date.now().toString(36).toUpperCase()}`,
      tahap: 'Tahap_2',
      icd10Asal: src.icd10 || src.icd10Asal,
      icd9Asal: src.icd9 || src.icd9Asal,
      tarifAsal: src.tarifInacbg || src.tarifAsal,
      alasanPending: String(body.alasanPending || src.alasanPending || 'Eskalasi Pending Tahap 2').trim(),
      statusRevisi: '[PENDING TAHAP 2]',
      selesaiRevisi: false,
      updatedBy: user.namaLengkap,
      updatedAt: new Date().toISOString(),
    };
    const { error } = await sb.from('rm_claims_pending').insert(pendingToDb(escalated));
    if (error) throw new Error(error.message);
    return { ...(await loadRmBundle()), record: escalated, message: `${src.namaPasien} dieskalasi ke Pending Tahap 2.` } as unknown as T;
  }

  const pendMatch = rawPath.match(/^\/api\/rm\/pending\/([^/]+)$/);
  if (pendMatch && method === 'PUT') {
    if (!canWriteRm(user)) throw new Error('Tidak memiliki izin mengubah data Pending.');
    const id = decodeURIComponent(pendMatch[1]);
    const bundle = await loadRmBundle();
    const old = bundle.pending.find((p) => p.id === id);
    if (!old) throw new Error('Data Pending tidak ditemukan.');
    const icd10 = normalizeIcdList(body.icd10 ?? old.icd10);
    const icd9 = normalizeIcdList(body.icd9 ?? old.icd9);
    const selesaiRevisi = body.selesaiRevisi !== undefined ? Boolean(body.selesaiRevisi) : old.selesaiRevisi;
    let statusRevisi = String(body.statusRevisi ?? old.statusRevisi).trim();
    if (selesaiRevisi && !/\[SELESAI REVISI\]/i.test(statusRevisi)) statusRevisi = `${statusRevisi} [SELESAI REVISI]`.trim();
    if (!selesaiRevisi) statusRevisi = statusRevisi.replace(/\[SELESAI REVISI\]/gi, '').trim();
    const updated: RmClaimPending = {
      ...old,
      icd10,
      icd9,
      tarifInacbg: parseTarifNumber(body.tarifInacbg ?? old.tarifInacbg),
      alasanPending: body.alasanPending !== undefined ? String(body.alasanPending).trim() : old.alasanPending,
      catatan: body.catatan !== undefined ? String(body.catatan).trim() : old.catatan,
      statusKoding: icd10 ? 'Sudah' : 'Belum',
      selesaiRevisi,
      statusRevisi,
      updatedBy: user.namaLengkap,
      updatedAt: new Date().toISOString(),
    };
    const { error } = await sb.from('rm_claims_pending').update(pendingToDb(updated)).eq('id', id);
    if (error) throw new Error(error.message);
    return { ...(await loadRmBundle()), record: updated, message: `Revisi ${updated.namaPasien} tersimpan.` } as unknown as T;
  }

  if (pendMatch && method === 'DELETE') {
    if (!canDeleteRm(user)) throw new Error('Hanya Kepala Unit RM, Manajemen, atau Super Admin yang dapat menghapus data Pending.');
    const id = decodeURIComponent(pendMatch[1]);
    const { error } = await sb.from('rm_claims_pending').delete().eq('id', id);
    if (error) throw new Error(error.message);
    return { ...(await loadRmBundle()), message: 'Data Pending berhasil dihapus.' } as unknown as T;
  }

  if (rawPath === '/api/rm/bulk-delete' && method === 'POST') {
    if (!canDeleteRm(user)) throw new Error('Hanya Kepala Unit RM, Manajemen, atau Super Admin yang dapat menghapus massal.');
    const target = String(body.target || 'inap');
    const ids = Array.isArray(body.ids) ? (body.ids as string[]) : [];
    const table = target === 'jalan' ? 'rm_claims_jalan' : target === 'pending' ? 'rm_claims_pending' : 'rm_claims_inap';
    if (ids.length > 0) {
      const { error } = await sb.from(table).delete().in('id', ids);
      if (error) throw new Error(error.message);
    }
    return { ...(await loadRmBundle()), message: `${ids.length} baris diproses untuk penghapusan.` } as unknown as T;
  }

  if (rawPath === '/api/rm/import' && method === 'POST') {
    if (!canWriteRm(user)) throw new Error('Tidak memiliki izin mengimpor data ke modul RM.');
    const bundle = await loadRmBundle();
    const kind = String(body.kind || 'REKAP_INAP') as RmImportKind;
    const rows = Array.isArray(body.rows) ? (body.rows as Record<string, unknown>[]) : [];
    const summary: RmImportSummary = {
      kind,
      insertedCount: 0,
      updatedCount: 0,
      queuedUncodedCount: 0,
      alreadyCodedCount: 0,
      skippedLockedCount: 0,
      skippedDuplicateCount: 0,
      excludedIgdToRanapCount: 0,
      skippedInvalidCount: 0,
      message: '',
      warnings: [],
    };
    if (kind === 'REKAP_INAP' || kind === 'SEMONGKO') {
      const upserts: Record<string, unknown>[] = [];
      for (const draft of rows) {
        if (!String(draft.namaPasien || '').trim()) { summary.skippedInvalidCount++; continue; }
        const rec = buildInap({ ...draft, sourceImport: kind === 'SEMONGKO' ? 'Semongko' : 'Excel Rekap' }, user.namaLengkap);
        if (findActiveLockForPeriod(bundle.locks, 'CBGS_REGULER', rec.periodYm)) { summary.skippedLockedCount++; continue; }
        const existing = rec.noSep !== '-' ? bundle.inap.find((r) => r.noSep.toUpperCase() === rec.noSep.toUpperCase()) : undefined;
        if (existing) {
          upserts.push(inapToDb(buildInap({ ...existing, ...draft, icd10: String(draft.icd10 || '').trim() || existing.icd10, icd9: String(draft.icd9 || '').trim() || existing.icd9 }, user.namaLengkap, existing)));
          summary.updatedCount++;
        } else {
          upserts.push(inapToDb(rec));
          summary.insertedCount++;
        }
        if (rec.statusKoding === 'Sudah') summary.alreadyCodedCount++;
        else summary.queuedUncodedCount++;
      }
      if (upserts.length > 0) {
        const { error } = await sb.from('rm_claims_inap').upsert(upserts);
        if (error) throw new Error(isMissingRelation(error) ? MISSING_MIGRATION_MSG : error.message);
      }
    } else if (kind === 'REKAP_JALAN') {
      const upserts: Record<string, unknown>[] = [];
      for (const draft of rows) {
        if (!String(draft.namaPasien || '').trim()) { summary.skippedInvalidCount++; continue; }
        const rec = buildJalan({ ...draft, sourceImport: 'Excel Rekap' }, user.namaLengkap);
        if (findActiveLockForPeriod(bundle.locks, 'CBGS_REGULER', rec.periodYm)) { summary.skippedLockedCount++; continue; }
        upserts.push(jalanToDb(rec));
        summary.insertedCount++;
        if (rec.statusKoding === 'Sudah') summary.alreadyCodedCount++;
        else summary.queuedUncodedCount++;
      }
      if (upserts.length > 0) {
        const { error } = await sb.from('rm_claims_jalan').upsert(upserts);
        if (error) throw new Error(isMissingRelation(error) ? MISSING_MIGRATION_MSG : error.message);
      }
    } else if (kind === 'TXT_EKLAIM') {
      for (const draft of rows) {
        const sep = extractCanonicalBpjsSep(draft.noSep) || String(draft.noSep || '').trim().toUpperCase();
        if (!sep || sep === '-') { summary.skippedInvalidCount++; continue; }
        const target =
          bundle.pending.find((p) => p.tahap === 'Tahap_2' && p.noSep.toUpperCase() === sep) ||
          bundle.pending.find((p) => p.tahap === 'Tahap_1' && p.noSep.toUpperCase() === sep);
        if (!target) { summary.skippedInvalidCount++; continue; }
        const scope = target.tahap === 'Tahap_2' ? 'PENDING_2' : 'PENDING_1';
        if (findActiveLockForPeriod(bundle.locks, scope, target.periodYm)) { summary.skippedLockedCount++; continue; }
        const nextIcd10 = normalizeIcdList(draft.icd10) || target.icd10;
        const nextIcd9 = normalizeIcdList(draft.icd9) || target.icd9;
        const nextRev = target.statusRevisi.includes('[TXT E-KLAIM REVISI]')
          ? target.statusRevisi
          : `${target.statusRevisi} [TXT E-KLAIM REVISI]`.trim();
        await sb
          .from('rm_claims_pending')
          .update({
            icd_10: nextIcd10,
            icd_9: nextIcd9,
            tarif_inacbg: parseTarifNumber(draft.tarifInacbg) || target.tarifInacbg,
            status_koding: nextIcd10 ? 'Sudah' : 'Belum',
            status_revisi: nextRev,
            updated_by: user.namaLengkap,
            updated_at: new Date().toISOString(),
          })
          .eq('id', target.id);
        summary.updatedCount++;
      }
    } else if (kind === 'PENDING_T1' || kind === 'PENDING_T2') {
      const stage = kind === 'PENDING_T2' ? 'Tahap_2' : 'Tahap_1';
      const scope = stage === 'Tahap_2' ? 'PENDING_2' : 'PENDING_1';
      const inserts: Record<string, unknown>[] = [];
      for (const draft of rows) {
        const noSep = String(draft.noSep || '-').trim() || '-';
        const periodYm = extractPeriodYmFromRecord(String(draft.tanggalAcuanKlaim || ''), String(draft.tanggalPulang || ''), String(draft.tanggalRegistrasi || ''), noSep);
        if (findActiveLockForPeriod(bundle.locks, scope, periodYm)) { summary.skippedLockedCount++; continue; }
        const icd10 = normalizeIcdList(draft.icd10 || '');
        const icd9 = normalizeIcdList(draft.icd9 || '');
        const tarif = parseTarifNumber(draft.tarifInacbg || 0);
        inserts.push(pendingToDb({
          id: `RM-${stage === 'Tahap_2' ? 'PD2' : 'PD1'}-${Date.now().toString(36).toUpperCase()}-${Math.floor(100 + Math.random() * 899)}`,
          tahap: stage,
          jenisLayanan: draft.jenisLayanan === 'Rawat Inap' ? 'Rawat Inap' : 'Rawat Jalan',
          noSep,
          namaPasien: String(draft.namaPasien || `Pasien ${noSep}`).trim(),
          noRm: String(draft.noRm || '').trim(),
          namaRuangan: String(draft.namaRuangan || '').trim(),
          tanggalRegistrasi: normalizeRmDate(draft.tanggalRegistrasi || '', noSep),
          tanggalPulang: normalizeRmDate(draft.tanggalPulang || '', noSep),
          tanggalAcuanKlaim: normalizeRmDate(draft.tanggalAcuanKlaim || '', noSep),
          periodYm,
          namaDpjp: normalizeDpjpName(draft.namaDpjp || ''),
          icd10Asal: icd10,
          icd9Asal: icd9,
          tarifAsal: tarif,
          icd10,
          icd9,
          tarifInacbg: tarif,
          alasanPending: String(draft.alasanPending || '').trim(),
          statusRevisi: stage === 'Tahap_2' ? '[PENDING TAHAP 2]' : '',
          statusKoding: icd10 ? 'Sudah' : 'Belum',
          selesaiRevisi: false,
          catatan: String(draft.catatan || '').trim(),
          updatedBy: user.namaLengkap,
          updatedAt: new Date().toISOString(),
        }));
        summary.insertedCount++;
      }
      if (inserts.length > 0) {
        const { error } = await sb.from('rm_claims_pending').insert(inserts);
        if (error) throw new Error(error.message);
      }
    }
    summary.message = `Import ${kind}: ${summary.insertedCount} baru, ${summary.updatedCount} diperbarui.`;
    return { ...(await loadRmBundle()), summary } as unknown as T;
  }

  if (rawPath === '/api/rm/locks' && method === 'POST') {
    if (!canManageRmLocks(user)) throw new Error('Hanya Super Admin yang dapat mengatur Kunci Periode.');
    const rawScope = String(body.moduleScope || 'ALL') as RmLockModuleScope;
    const moduleScope = RM_LOCK_SCOPES.includes(rawScope) ? rawScope : 'ALL';
    const periodYm = normalizeLockPeriodYm(body.periodYm);
    if (!periodYm) throw new Error('Periode bulan (YYYY-MM) tidak valid.');
    const lockId = buildLockId(moduleScope, periodYm);
    const { error } = await sb.from('rm_data_locks').upsert({
      lock_id: lockId,
      module_scope: moduleScope,
      period_ym: periodYm,
      is_locked: body.isLocked !== false,
      reason: String(body.reason || '').trim(),
      locked_by: user.namaLengkap,
      locked_at: new Date().toISOString(),
    });
    if (error) throw new Error(isMissingRelation(error) ? MISSING_MIGRATION_MSG : error.message);
    return { ...(await loadRmBundle()), message: `Periode ${formatPeriodYmLabel(periodYm)} diperbarui.` } as unknown as T;
  }

  const lockMatch = rawPath.match(/^\/api\/rm\/locks\/([^/]+)$/);
  if (lockMatch && method === 'PATCH') {
    if (!canManageRmLocks(user)) throw new Error('Hanya Super Admin yang dapat mengubah Kunci Periode.');
    const lockId = decodeURIComponent(lockMatch[1]);
    const { error } = await sb
      .from('rm_data_locks')
      .update({
        is_locked: Boolean(body.isLocked),
        locked_by: user.namaLengkap,
        locked_at: new Date().toISOString(),
      })
      .eq('lock_id', lockId);
    if (error) throw new Error(error.message);
    return { ...(await loadRmBundle()), message: 'Status kunci periode diperbarui.' } as unknown as T;
  }

  if (lockMatch && method === 'DELETE') {
    if (!canManageRmLocks(user)) throw new Error('Hanya Super Admin yang dapat menghapus aturan Kunci Periode.');
    const lockId = decodeURIComponent(lockMatch[1]);
    const { error } = await sb.from('rm_data_locks').delete().eq('lock_id', lockId);
    if (error) throw new Error(error.message);
    return { ...(await loadRmBundle()), message: 'Aturan kunci periode dihapus.' } as unknown as T;
  }

  return null;
}
