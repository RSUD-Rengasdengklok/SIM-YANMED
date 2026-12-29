import { supabase } from './supabase';
import type { UserProfile, RajalStateBundle } from '../shared/types';
import type { PonekStateBundle } from '../shared/ponek';
import type { IbsStateBundle } from '../shared/ibs';
import type { LabNuhaArchiveBundle, LabStateBundle } from '../shared/lab';
import { createInitialRajalSeed } from '../shared/rajalSeed';
import { createInitialPonekSeed } from '../shared/ponekSeed';
import { createInitialIbsSeed } from '../shared/ibsSeed';
import { createInitialLabNuhaSeed, createInitialLabSeed } from '../shared/labSeed';
import { clearPrivacyUnmaskSession } from './privacySession';
import { clearRajalMemoryCache } from './rajalSupabase';
import { clearPonekMemoryCache } from './ponekSupabase';
import { clearIbsMemoryCache } from './ibsSupabase';
import { clearLabMemoryCache } from './labSupabase';
import { clearIpiMemoryCache } from './ipiSupabase';
import { clearRadSurveyMemoryCache } from './radiologiSupabase';

export const FRESH_HOSPITAL_CONFIRMATION_PHRASE = 'RESET RUMAH SAKIT BARU';

export interface FreshHospitalResetResult {
  success: boolean;
  mode: 'supabase' | 'local';
  clearedModules: string[];
  warnings: string[];
  message: string;
  resetAt: string;
}

const MODULE_LOCAL_CACHE_KEYS = [
  'sim_yanmed_rajal_local_fallback_v1',
  'sim_yanmed_ibs_local_fallback_v1',
  'sim_yanmed_ponek_local_fallback_v1',
  'sim_yanmed_lab_local_fallback_v1',
  'sim_yanmed_lab_nuha_fallback_v1',
  'sim_yanmed_ipi_local_fallback_v1',
  'sim_yanmed_pmkp_local_fallback_v1',
];

export function clearBrowserModuleFallbackCaches(): void {
  clearPrivacyUnmaskSession();
  clearRajalMemoryCache();
  clearPonekMemoryCache();
  clearIbsMemoryCache();
  clearLabMemoryCache();
  clearIpiMemoryCache();
  clearRadSurveyMemoryCache();
  if (typeof window === 'undefined') return;
  try {
    for (const key of MODULE_LOCAL_CACHE_KEYS) {
      window.localStorage.removeItem(key);
    }
    window.localStorage.setItem('sim_yanmed_ipi_seeded_sb_v1', '1');
    window.localStorage.setItem('sim_yanmed_pmkp_seeded_sb_v1', '1');
  } catch {
    // ignore storage errors in restricted contexts
  }
}

function isMissingTableError(err: { code?: string; message?: string } | null | undefined): boolean {
  if (!err) return false;
  const code = String(err.code || '');
  const msg = String(err.message || '').toLowerCase();
  return (
    code === '42P01' ||
    code === 'PGRST205' ||
    msg.includes('does not exist') ||
    msg.includes('schema cache') ||
    msg.includes('could not find the table')
  );
}

function isPermissionError(err: { code?: string; message?: string } | null | undefined): boolean {
  if (!err) return false;
  const code = String(err.code || '');
  const msg = String(err.message || '').toLowerCase();
  return code === '42501' || msg.includes('row-level security') || msg.includes('permission denied');
}

export async function resetFreshHospitalSupabase(
  user: UserProfile | null,
  confirmationInput: string
): Promise<FreshHospitalResetResult> {
  if (!user || user.role !== 'SUPER_ADMIN') {
    throw new Error('Akses ditolak. Hanya Super Admin yang dapat mengosongkan data operasional rumah sakit.');
  }

  if (String(confirmationInput || '').trim() !== FRESH_HOSPITAL_CONFIRMATION_PHRASE) {
    throw new Error(`Frasa konfirmasi tidak sesuai. Ketik persis: ${FRESH_HOSPITAL_CONFIRMATION_PHRASE}`);
  }

  if (!supabase) {
    throw new Error('Koneksi Supabase belum tersedia.');
  }

  const sb = supabase;
  const nowIso = new Date().toISOString();
  const clearedModules: string[] = [];
  const warnings: string[] = [];

  // 1. Delete rows from all relational transactional & log tables (FK-safe order)
  const transactionalTables: Array<{ table: string; pkCol: string; label: string }> = [
    { table: 'service_records', pkCol: 'id', label: 'Transaksi Layanan Unit (Radiologi, Farmasi, Gizi, Rehab, CSSD, PJZ, dll.)' },
    { table: 'cross_unit_referrals', pkCol: 'id', label: 'Rujukan Lintas Unit' },
    { table: 'notifications', pkCol: 'id', label: 'Notifikasi Sistem' },
    { table: 'report_logs', pkCol: 'id', label: 'Riwayat Generate Laporan' },
    { table: 'audit_logs', pkCol: 'id', label: 'Audit Log Sistem' },
    { table: 'igd_patients', pkCol: 'id', label: 'Pasien IGD & Boarding' },
    { table: 'ranap_bayi_rawat_gabung', pkCol: 'id', label: 'Bayi Rawat Gabung' },
    { table: 'ranap_quality_logs', pkCol: 'id', label: 'Log Visite & Mutu Rawat Inap' },
    { table: 'ranap_shift_census', pkCol: 'id', label: 'Arsip Sensus Rawat Inap' },
    { table: 'ranap_episodes', pkCol: 'id', label: 'Episode Rawat Inap' },
    { table: 'ipi_skp_logs', pkCol: 'id_log', label: 'Log SKP Intensif & Perinatologi' },
    { table: 'ipi_logs', pkCol: 'id_record', label: 'Log Operasional & Kendala IPI' },
    { table: 'ipi_shift_census', pkCol: 'id_sensus', label: 'Arsip Sensus IPI' },
    { table: 'ipi_episodes', pkCol: 'id_episode', label: 'Episode Intensif & Perinatologi (ICU/PICU/NICU/Perina)' },
    { table: 'bdrs_requests', pkCol: 'id', label: 'Permintaan Darah BDRS' },
    { table: 'bdrs_blood_bags', pkCol: 'id', label: 'Stok Kantong Darah BDRS' },
    { table: 'bdrs_restocks', pkCol: 'id', label: 'Riwayat Restok Darah BDRS' },
    { table: 'rm_claims_inap', pkCol: 'id', label: 'Klaim RM / Casemix Rawat Inap' },
    { table: 'rm_claims_jalan', pkCol: 'id', label: 'Klaim RM / Casemix Rawat Jalan' },
    { table: 'rm_claims_pending', pkCol: 'id', label: 'Klaim Pending RM / Casemix' },
    { table: 'rm_data_locks', pkCol: 'lock_id', label: 'Kunci Periode RM / Casemix' },
    { table: 'pmkp_entries', pkCol: 'id', label: 'Capaian Bulanan PMKP' },
    { table: 'pmkp_ikp_reports', pkCol: 'id', label: 'Laporan Insiden Keselamatan Pasien (IKP)' },
    { table: 'pmkp_culture_surveys', pkCol: 'id', label: 'Survei Budaya Keselamatan Pasien' },
    { table: 'rad_survey_identifikasi', pkCol: 'id_observasi', label: 'Survey Identifikasi Pasien (INM) Radiologi' },
    { table: 'patient_pii_vault', pkCol: 'vault_key', label: 'Brankas Privasi Identitas Pasien' },
  ];

  for (const item of transactionalTables) {
    const { error } = await sb.from(item.table).delete().not(item.pkCol, 'is', null);
    if (!error) {
      clearedModules.push(item.label);
    } else if (isMissingTableError(error)) {
      // Optional/unmigrated table; safe to skip
    } else if (isPermissionError(error)) {
      warnings.push(`Tabel ${item.table} memerlukan izin SQL Editor (jalankan skrip supabase_reset_fresh_hospital.sql).`);
    } else {
      warnings.push(`Gagal membersihkan ${item.table}: ${error.message}`);
    }
  }

  // 2. Reset bed statuses to READY while preserving all bed master rows
  const ranapBedRes = await sb
    .from('ranap_beds')
    .update({ status_bed: 'READY', active_episode_id: null, catatan_bed: '', updated_at: nowIso })
    .not('id', 'is', null);
  if (ranapBedRes.error && !isMissingTableError(ranapBedRes.error)) {
    warnings.push(`Status bed Rawat Inap: ${ranapBedRes.error.message}`);
  } else if (!ranapBedRes.error) {
    clearedModules.push('Reset Status Tempat Tidur Rawat Inap -> READY');
  }

  const ipiBedRes = await sb
    .from('ipi_beds')
    .update({ status_bed: 'READY', active_episode_id: '', catatan_bed: '', updated_at: nowIso })
    .not('id_bed', 'is', null);
  if (ipiBedRes.error && !isMissingTableError(ipiBedRes.error)) {
    warnings.push(`Status bed Intensif/Perina: ${ipiBedRes.error.message}`);
  } else if (!ipiBedRes.error) {
    clearedModules.push('Reset Status Tempat Tidur ICU/PICU/NICU/Perina -> READY');
  }

  // 3. Clear Asuhan Fatmawati transactional records inside ranap_settings.custom_references while keeping masters & targets
  const ranapSetRes = await sb.from('ranap_settings').select('custom_references').eq('id', 'DEFAULT').maybeSingle();
  if (!ranapSetRes.error && ranapSetRes.data) {
    const existingCustom =
      ranapSetRes.data.custom_references && typeof ranapSetRes.data.custom_references === 'object'
        ? (ranapSetRes.data.custom_references as Record<string, unknown>)
        : {};
    const { error: updErr } = await sb
      .from('ranap_settings')
      .update({
        custom_references: { ...existingCustom, asuhanFatmawati: [] },
        updated_at: nowIso,
      })
      .eq('id', 'DEFAULT');
    if (updErr && !isMissingTableError(updErr)) {
      warnings.push(`Asuhan Fatmawati: ${updErr.message}`);
    } else if (!updErr) {
      clearedModules.push('Catatan Asuhan Kebidanan Fatmawati');
    }
  }

  // 4. Reset JSON state stores preserving 100% of master lists, beds (as READY), references, targets, signatories
  // 4a. Rawat Jalan (row id = 'default')
  const rajalGet = await sb.from('rajal_state_store').select('payload').eq('id', 'default').maybeSingle();
  if (!rajalGet.error) {
    const cur = (rajalGet.data?.payload || null) as RajalStateBundle | null;
    const base = createInitialRajalSeed();
    const nextRajal: RajalStateBundle = {
      polis: Array.isArray(cur?.polis) && cur.polis.length > 0 ? cur.polis : base.polis,
      references: Array.isArray(cur?.references) && cur.references.length > 0 ? cur.references : base.references,
      visits: [],
      jamBuka: [],
      sensus: [],
      identifikasi: [],
      logs: [],
    };
    const { error } = await sb
      .from('rajal_state_store')
      .upsert({ id: 'default', payload: nextRajal, updated_at: nowIso }, { onConflict: 'id' });
    await sb.from('rajal_state_store').delete().eq('id', 'singleton');
    if (error) warnings.push(`Rawat Jalan: ${error.message}`);
    else clearedModules.push('Transaksi & Log Rawat Jalan (Poliklinik)');
  } else if (!isMissingTableError(rajalGet.error)) {
    warnings.push(`Rawat Jalan: ${rajalGet.error.message}`);
  }

  // 4b. PONEK & VK (row id = 'default')
  const ponekGet = await sb.from('ponek_state').select('payload').eq('id', 'default').maybeSingle();
  if (!ponekGet.error) {
    const cur = (ponekGet.data?.payload || null) as PonekStateBundle | null;
    const base = createInitialPonekSeed();
    const bedsSource = Array.isArray(cur?.beds) && cur.beds.length > 0 ? cur.beds : base.beds;
    const nextPonek: PonekStateBundle = {
      beds: bedsSource.map((b) => ({
        ...b,
        statusBed: 'READY',
        idTransaksiAktif: '',
        catatanBed: '',
      })),
      ponekTrx: [],
      vkTrx: [],
      alatSkp: [],
      sdmKendala: [],
      asuhanKebidanan: [],
      kinerjaTargets: cur?.kinerjaTargets && typeof cur.kinerjaTargets === 'object' ? cur.kinerjaTargets : {},
      ref: cur?.ref && typeof cur.ref === 'object' ? cur.ref : base.ref,
    };
    const { error } = await sb
      .from('ponek_state')
      .upsert({ id: 'default', payload: nextPonek, updated_at: nowIso }, { onConflict: 'id' });
    if (error) warnings.push(`PONEK & VK: ${error.message}`);
    else clearedModules.push('Transaksi PONEK & VK Bersalin (Bed -> READY)');
  } else if (!isMissingTableError(ponekGet.error)) {
    warnings.push(`PONEK & VK: ${ponekGet.error.message}`);
  }

  // 4c. IBS / Kamar Operasi (row id = 'default')
  const ibsGet = await sb.from('ibs_state_store').select('payload').eq('id', 'default').maybeSingle();
  if (!ibsGet.error) {
    const cur = (ibsGet.data?.payload || null) as IbsStateBundle | null;
    const base = createInitialIbsSeed();
    const okSource = Array.isArray(cur?.kamarOk) && cur.kamarOk.length > 0 ? cur.kamarOk : base.kamarOk;
    const nextIbs: IbsStateBundle = {
      operations: [],
      lingkunganLogs: [],
      sdmRecords: [],
      kendalaRtl: [],
      reportLogs: [],
      kamarOk: okSource.map((r) => ({ ...r, statusSaatIni: 'READY', idOperasiAktif: '' })),
      tindakan: Array.isArray(cur?.tindakan) && cur.tindakan.length > 0 ? cur.tindakan : base.tindakan,
      referensi: Array.isArray(cur?.referensi) && cur.referensi.length > 0 ? cur.referensi : base.referensi,
      signatories: cur?.signatories
        ? { ...cur.signatories, narasiPdsa: '', rekomendasiEksekutif: '' }
        : base.signatories,
      updatedAt: nowIso,
    };
    const { error } = await sb
      .from('ibs_state_store')
      .upsert({ id: 'default', payload: nextIbs, updated_at: nowIso }, { onConflict: 'id' });
    await sb.from('ibs_state_store').delete().eq('id', 'singleton');
    if (error) warnings.push(`IBS: ${error.message}`);
    else clearedModules.push('Operasi & Log Kamar Bedah Sentral (OK -> READY)');
  } else if (!isMissingTableError(ibsGet.error)) {
    warnings.push(`IBS: ${ibsGet.error.message}`);
  }

  // 4d. Laboratorium (row id = 'default')
  const labGet = await sb.from('lab_state_store').select('payload').eq('id', 'default').maybeSingle();
  if (!labGet.error) {
    const cur = (labGet.data?.payload || null) as LabStateBundle | null;
    const base = createInitialLabSeed();
    const nextLab: LabStateBundle = {
      transactions: [],
      kritisLogs: [],
      rujukanKeluar: [],
      auditSkp: [],
      pmiQcLogs: [],
      sdmKendala: [],
      masterTests: Array.isArray(cur?.masterTests) && cur.masterTests.length > 0 ? cur.masterTests : base.masterTests,
      masterVersion: cur?.masterVersion || base.masterVersion,
      referensi: Array.isArray(cur?.referensi) && cur.referensi.length > 0 ? cur.referensi : base.referensi,
      signatories: cur?.signatories
        ? {
            ...cur.signatories,
            narasiPdsaPlan: '',
            narasiPdsaDo: '',
            narasiPdsaStudy: '',
            narasiPdsaAct: '',
          }
        : base.signatories,
      reportLogs: [],
      updatedAt: nowIso,
    };
    const { error } = await sb
      .from('lab_state_store')
      .upsert({ id: 'default', payload: nextLab, updated_at: nowIso }, { onConflict: 'id' });
    await sb.from('lab_state_store').delete().eq('id', 'singleton');
    if (error) warnings.push(`Laboratorium: ${error.message}`);
    else clearedModules.push('Transaksi, TBAK, PMI/QC & Log Laboratorium');
  } else if (!isMissingTableError(labGet.error)) {
    warnings.push(`Laboratorium: ${labGet.error.message}`);
  }

  // 4e. Lab NUHA Archive (row id = 'default')
  const nuhaGet = await sb.from('lab_nuha_store').select('payload').eq('id', 'default').maybeSingle();
  if (!nuhaGet.error) {
    const cur = (nuhaGet.data?.payload || null) as LabNuhaArchiveBundle | null;
    const base = createInitialLabNuhaSeed();
    const nextNuha: LabNuhaArchiveBundle = {
      masterRows: Array.isArray(cur?.masterRows) ? cur.masterRows : base.masterRows,
      rikjangRows: [],
      batches: [],
      updatedAt: nowIso,
    };
    const { error } = await sb
      .from('lab_nuha_store')
      .upsert({ id: 'default', payload: nextNuha, updated_at: nowIso }, { onConflict: 'id' });
    await sb.from('lab_nuha_store').delete().eq('id', 'singleton');
    if (error) warnings.push(`Arsip Lab NUHA: ${error.message}`);
    else clearedModules.push('Arsip Transaksi Lab NUHA');
  } else if (!isMissingTableError(nuhaGet.error)) {
    warnings.push(`Arsip Lab NUHA: ${nuhaGet.error.message}`);
  }

  // 5. Clear browser local fallback caches
  clearBrowserModuleFallbackCaches();

  const message =
    warnings.length === 0
      ? 'Seluruh data pasien, transaksi, dan log operasional berhasil dikosongkan. Seluruh data master, tempat tidur (READY), dan akun pengguna tetap aman.'
      : `Pembersihan selesai dengan ${warnings.length} catatan. Jalankan skrip supabase_reset_fresh_hospital.sql di Supabase SQL Editor bila ada tabel yang dibatasi kebijakan RLS.`;

  return {
    success: true,
    mode: 'supabase',
    clearedModules,
    warnings,
    message,
    resetAt: nowIso,
  };
}
