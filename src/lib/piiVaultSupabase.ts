import { supabase } from './supabase';
import type { PiiVaultEntry, PiiVaultMap } from '../shared/patientPrivacy';
import type { UserProfile } from '../shared/types';

function isMissingVaultResourceError(error: { code?: string; message?: string } | null): boolean {
  if (!error) return false;
  const code = String(error.code || '');
  const msg = String(error.message || '').toLowerCase();
  return (
    code === '42P01' ||
    code === '42883' ||
    code === 'PGRST202' ||
    code === 'PGRST205' ||
    msg.includes('could not find the table') ||
    msg.includes('could not find the function') ||
    msg.includes('does not exist')
  );
}

/**
 * Best-effort deposit of original patient names/NIK into the Supabase write-only RPC vault.
 * Never throws on missing migration so clinical saving always succeeds with masked data.
 */
export async function upsertPatientPiiVaultSupabase(entries: PiiVaultEntry[]): Promise<void> {
  if (!supabase || entries.length === 0) return;

  // Deduplicate by vaultKey before sending to RPC
  const dedup = new Map<string, PiiVaultEntry>();
  for (const e of entries) {
    if (!e.vaultKey) continue;
    const prev = dedup.get(e.vaultKey);
    dedup.set(e.vaultKey, {
      vaultKey: e.vaultKey,
      noRm: e.noRm || prev?.noRm,
      namaPasien: e.namaPasien || prev?.namaPasien,
      namaIbu: e.namaIbu || prev?.namaIbu,
      namaBayi: e.namaBayi || prev?.namaBayi,
      nik: e.nik || prev?.nik,
      updatedAt: e.updatedAt || new Date().toISOString(),
    });
  }

  const payload = Array.from(dedup.values());
  if (payload.length === 0) return;

  try {
    const { error } = await supabase.rpc('deposit_patient_pii_vault', {
      p_entries: payload,
    });
    if (error && !isMissingVaultResourceError(error)) {
      console.warn('[PII Vault] Gagal menyimpan entri brankas:', error.message);
    }
  } catch {
    // Non-blocking: transactional tables still save masked values cleanly
  }
}

/**
 * Strictly Super Admin-only read of the Supabase PII vault.
 */
export async function fetchPatientPiiVaultSupabase(user: UserProfile): Promise<PiiVaultMap> {
  if (user.role !== 'SUPER_ADMIN') {
    throw new Error('Akses ditolak. Hanya Super Admin yang dapat membuka sensor nama pasien dan NIK.');
  }
  if (!supabase) {
    throw new Error('Supabase belum dikonfigurasi.');
  }

  const { data, error } = await supabase
    .from('patient_pii_vault')
    .select('vault_key, no_rm, nama_pasien, nama_ibu, nama_bayi, nik, updated_at')
    .limit(10000);

  if (error) {
    if (isMissingVaultResourceError(error)) {
      throw new Error(
        'Tabel brankas privasi (patient_pii_vault) belum dibuat di Supabase. Jalankan skrip supabase_migrate_patient_pii_vault.sql di SQL Editor Supabase terlebih dahulu.'
      );
    }
    throw new Error(error.message || 'Gagal membuka brankas privasi pasien.');
  }

  const map: PiiVaultMap = {};
  for (const row of (data || []) as Array<Record<string, unknown>>) {
    const vaultKey = String(row.vault_key || '').trim();
    if (!vaultKey) continue;
    map[vaultKey] = {
      vaultKey,
      noRm: row.no_rm ? String(row.no_rm) : undefined,
      namaPasien: row.nama_pasien ? String(row.nama_pasien) : undefined,
      namaIbu: row.nama_ibu ? String(row.nama_ibu) : undefined,
      namaBayi: row.nama_bayi ? String(row.nama_bayi) : undefined,
      nik: row.nik ? String(row.nik) : undefined,
      updatedAt: row.updated_at ? String(row.updated_at) : new Date().toISOString(),
    };
  }
  return map;
}

/**
 * Clears all rows in patient_pii_vault during Super Admin Fresh Hospital Reset.
 */
export async function clearPatientPiiVaultSupabase(): Promise<void> {
  if (!supabase) return;
  try {
    const { error } = await supabase.from('patient_pii_vault').delete().neq('vault_key', '');
    if (error && !isMissingVaultResourceError(error)) {
      console.warn('[PII Vault] Gagal mengosongkan brankas:', error.message);
    }
  } catch {
    // Best-effort cleanup
  }
}
