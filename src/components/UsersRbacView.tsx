import { FormEvent, useEffect, useState } from 'react';
import { AlertTriangle, CheckCircle2, KeyRound, Pencil, Plus, RotateCcw, Save, Shield, Trash2, Users, X } from 'lucide-react';
import { FeatureKey, RanapZoneCode, RoleCode, RolePermissionsMap, UnitCode, UserProfile } from '../shared/types';
import { HOSPITAL_UNITS, ROLE_LABELS, UNIT_MAP } from '../shared/unitsData';
import { RANAP_ZONE_MAP, RANAP_ZONES } from '../shared/ranap';
import { RAJAL_DEFAULT_POLIS } from '../shared/rajal';
import { apiFetch } from '../lib/api';
import { isSupabaseEnabled } from '../lib/supabase';
import {
  clearBrowserModuleFallbackCaches,
  FRESH_HOSPITAL_CONFIRMATION_PHRASE,
  type FreshHospitalResetResult,
} from '../lib/freshHospitalReset';

interface UsersRbacViewProps {
  currentUser?: UserProfile | null;
  onRbacUpdated: (perms: RolePermissionsMap) => void;
  onFreshHospitalReset?: () => Promise<void> | void;
  onToast: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

const FEATURES: Array<{ key: FeatureKey; label: string }> = [
  { key: 'dashboard', label: 'Akses Dashboard' },
  { key: 'input_data', label: 'Input Data Transaksi' },
  { key: 'edit_data', label: 'Edit Data' },
  { key: 'hapus_data', label: 'Hapus Data' },
  { key: 'verifikasi_hasil', label: 'Verifikasi / Ekspertise' },
  { key: 'integrasi_rujukan', label: 'Rujukan Lintas Unit' },
  { key: 'generate_laporan', label: 'Ekspor PDF / PPT / Excel' },
  { key: 'master_data', label: 'Kelola Master Data & SLA' },
  { key: 'audit_log', label: 'Lihat Audit Log' },
  { key: 'manajemen_user_role', label: 'Kelola User & RBAC' },
  { key: 'akses_lintas_unit', label: 'Akses Semua 15 Unit' },
];

const ROLES: RoleCode[] = [
  'SUPER_ADMIN',
  'MANAJEMEN',
  'KA_INSTALASI',
  'KEPALA_UNIT',
  'MOD',
  'STAF_UNIT',
];

export function UsersRbacView({ currentUser, onRbacUpdated, onFreshHospitalReset, onToast }: UsersRbacViewProps) {
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [matrix, setMatrix] = useState<RolePermissionsMap | null>(null);
  const [loading, setLoading] = useState(true);
  const [savingRbac, setSavingRbac] = useState(false);

  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [namaLengkap, setNamaLengkap] = useState('');
  const [jabatan, setJabatan] = useState('Staf Unit');
  const [role, setRole] = useState<RoleCode>('STAF_UNIT');
  const [unitCode, setUnitCode] = useState<UnitCode>('RAD');
  const [ranapZone, setRanapZone] = useState<'' | RanapZoneCode>('');
  const [rajalPoliScope, setRajalPoliScope] = useState<string[]>([]);
  const [password, setPassword] = useState('');

  const [resetTarget, setResetTarget] = useState<UserProfile | null>(null);
  const [resetPass, setResetPass] = useState('');

  const [showBulkModal, setShowBulkModal] = useState(false);
  const [bulkPassword, setBulkPassword] = useState('');
  const [seedingBulk, setSeedingBulk] = useState(false);

  const [showFreshResetModal, setShowFreshResetModal] = useState(false);
  const [freshResetConfirm, setFreshResetConfirm] = useState('');
  const [runningFreshReset, setRunningFreshReset] = useState(false);
  const [freshResetResult, setFreshResetResult] = useState<FreshHospitalResetResult | null>(null);

  const [editTarget, setEditTarget] = useState<UserProfile | null>(null);
  const [editNama, setEditNama] = useState('');
  const [editJabatan, setEditJabatan] = useState('');
  const [editNipStr, setEditNipStr] = useState('');
  const [editRole, setEditRole] = useState<RoleCode>('STAF_UNIT');
  const [editUnit, setEditUnit] = useState<UnitCode>('RAD');
  const [editRanapZone, setEditRanapZone] = useState<'' | RanapZoneCode>('');
  const [editRajalPoliScope, setEditRajalPoliScope] = useState<string[]>([]);
  const [editAktif, setEditAktif] = useState(true);
  const [savingEdit, setSavingEdit] = useState(false);

  const isSuperAdmin = currentUser?.role === 'SUPER_ADMIN';

  const handleFreshHospitalReset = async (e: FormEvent) => {
    e.preventDefault();
    if (!isSuperAdmin) return;
    if (freshResetConfirm.trim() !== FRESH_HOSPITAL_CONFIRMATION_PHRASE) {
      onToast(`Ketik persis "${FRESH_HOSPITAL_CONFIRMATION_PHRASE}" untuk melanjutkan.`, 'error');
      return;
    }
    setRunningFreshReset(true);
    try {
      const res = await apiFetch<FreshHospitalResetResult>('/api/admin/reset-transactional-data', {
        method: 'POST',
        body: JSON.stringify({ confirmation: freshResetConfirm.trim() }),
      });
      clearBrowserModuleFallbackCaches();
      setFreshResetResult(res);
      setShowFreshResetModal(false);
      setFreshResetConfirm('');
      onToast(
        res.message || 'Seluruh data operasional berhasil dikosongkan. Data master tetap aman.',
        res.warnings && res.warnings.length > 0 ? 'info' : 'success'
      );
      await onFreshHospitalReset?.();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Gagal mengosongkan data operasional.', 'error');
    } finally {
      setRunningFreshReset(false);
    }
  };

  const openEditModal = (u: UserProfile) => {
    setEditTarget(u);
    setEditNama(u.namaLengkap);
    setEditJabatan(u.jabatan || '');
    setEditNipStr(u.nipStr || '');
    setEditRole(u.role);
    setEditUnit(u.unitCode === 'ALL' ? 'RAD' : u.unitCode);
    setEditRanapZone(u.ranapZone || '');
    setEditRajalPoliScope(Array.isArray(u.rajalPoliScope) ? u.rajalPoliScope : []);
    setEditAktif(u.statusAktif);
  };

  const toggleScopeCode = (list: string[], code: string): string[] =>
    list.includes(code) ? list.filter((c) => c !== code) : [...list, code];

  const handleSaveEdit = async (e: FormEvent) => {
    e.preventDefault();
    if (!editTarget) return;
    setSavingEdit(true);
    const isAllUnitRole = editRole === 'SUPER_ADMIN' || editRole === 'MANAJEMEN' || editRole === 'MOD';
    const isScopedRajal = !isAllUnitRole && editRole !== 'KA_INSTALASI' && editUnit === 'RJ';
    try {
      const res = await apiFetch<{ users: UserProfile[]; rolePermissions: RolePermissionsMap }>(
        `/api/users/${encodeURIComponent(editTarget.username)}`,
        {
          method: 'PUT',
          body: JSON.stringify({
            namaLengkap: editNama.trim(),
            jabatan: editJabatan.trim(),
            nipStr: editNipStr.trim(),
            role: editRole,
            unitCode: isAllUnitRole ? 'ALL' : editUnit,
            ranapZone:
              editRole === 'STAF_UNIT' && editUnit === 'RI' && editRanapZone
                ? editRanapZone
                : null,
            rajalPoliScope: isScopedRajal && editRajalPoliScope.length > 0 ? editRajalPoliScope : null,
            statusAktif: editAktif,
          }),
        }
      );
      setUsers(res.users);
      onToast(`Profil akun ${editTarget.username} berhasil diperbarui.`, 'success');
      setEditTarget(null);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Gagal memperbarui profil akun.', 'error');
    } finally {
      setSavingEdit(false);
    }
  };

  const loadData = async () => {
    setLoading(true);
    try {
      const res = await apiFetch<{ users: UserProfile[]; rolePermissions: RolePermissionsMap }>('/api/users-rbac');
      setUsers(res.users);
      setMatrix(res.rolePermissions);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Gagal memuat daftar pengguna & RBAC.', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleTogglePerm = (r: RoleCode, f: FeatureKey) => {
    if (!matrix) return;
    if (r === 'SUPER_ADMIN' && (f === 'manajemen_user_role' || f === 'akses_lintas_unit')) return;
    setMatrix({
      ...matrix,
      [r]: {
        ...matrix[r],
        [f]: !matrix[r][f],
      },
    });
  };

  const handleSaveRbac = async () => {
    if (!matrix) return;
    setSavingRbac(true);
    try {
      const res = await apiFetch<{ rolePermissions: RolePermissionsMap }>('/api/rbac', {
        method: 'PUT',
        body: JSON.stringify({ rolePermissions: matrix }),
      });
      setMatrix(res.rolePermissions);
      onRbacUpdated(res.rolePermissions);
      onToast('Matriks hak akses RBAC berhasil diperbarui & disinkronkan.', 'success');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Gagal menyimpan matriks RBAC.', 'error');
    } finally {
      setSavingRbac(false);
    }
  };

  const handleCreateUser = async (e: FormEvent) => {
    e.preventDefault();
    try {
      const isAllUnitRole = role === 'SUPER_ADMIN' || role === 'MANAJEMEN' || role === 'MOD';
      const assignedZone =
        role === 'STAF_UNIT' && unitCode === 'RI' && ranapZone ? ranapZone : null;
      const isScopedRajal = !isAllUnitRole && role !== 'KA_INSTALASI' && unitCode === 'RJ';
      const res = await apiFetch<{ users: UserProfile[]; rolePermissions: RolePermissionsMap }>('/api/users', {
        method: 'POST',
        body: JSON.stringify({
          username,
          email,
          namaLengkap,
          jabatan,
          role,
          unitCode: isAllUnitRole ? 'ALL' : unitCode,
          ranapZone: assignedZone,
          rajalPoliScope: isScopedRajal && rajalPoliScope.length > 0 ? rajalPoliScope : null,
          password,
        }),
      });
      setUsers(res.users);
      setUsername('');
      setEmail('');
      setNamaLengkap('');
      setRanapZone('');
      setRajalPoliScope([]);
      setPassword('');
      onToast('Akun petugas berhasil disimpan.', 'success');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Gagal menambah akun petugas.', 'error');
    }
  };

  const handleDeleteUser = async (u: UserProfile) => {
    try {
      const res = await apiFetch<{ users: UserProfile[] }>(`/api/users/${encodeURIComponent(u.username)}`, {
        method: 'DELETE',
      });
      setUsers(res.users);
      onToast(`Akun ${u.username} dihapus.`, 'info');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Gagal menghapus akun.', 'error');
    }
  };

  const handleResetPassword = async (e: FormEvent) => {
    e.preventDefault();
    if (!resetTarget) return;
    try {
      await apiFetch(`/api/users/${encodeURIComponent(resetTarget.username)}/reset-password`, {
        method: 'POST',
        body: JSON.stringify({ newPassword: resetPass }),
      });
      onToast(`Password untuk ${resetTarget.username} berhasil direset.`, 'success');
      setResetTarget(null);
      setResetPass('');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Gagal mereset password.', 'error');
    }
  };

  const handleSeedAllUnits = async (e: FormEvent) => {
    e.preventDefault();
    if (!isSupabaseEnabled) {
      onToast('Seluruh akun unit sudah tersedia secara otomatis pada mode demo lokal.', 'info');
      setShowBulkModal(false);
      return;
    }
    setSeedingBulk(true);
    try {
      const res = await apiFetch<{
        createdCount: number;
        skippedCount: number;
        errors?: string[];
        users: UserProfile[];
        rolePermissions: RolePermissionsMap;
      }>('/api/users/seed-all-units', {
        method: 'POST',
        body: JSON.stringify({ defaultPassword: bulkPassword }),
      });
      setUsers(res.users);
      const errList = Array.isArray(res.errors) ? res.errors : [];
      if (errList.length > 0) {
        const missingZoneCol = errList.some((m) => /ranap_zone/i.test(m));
        const firstErr = errList[0];
        onToast(
          missingZoneCol
            ? `Gagal membuat ${errList.length} akun karena kolom "ranap_zone" belum ada. Jalankan supabase_migrate_ranap_zones.sql di Supabase SQL Editor lalu coba lagi.`
            : `${res.createdCount} dibuat, ${res.skippedCount} dilewati, ${errList.length} gagal: ${firstErr}`,
          'error'
        );
        return;
      }
      onToast(
        `Selesai: ${res.createdCount} akun unit dibuat, ${res.skippedCount} sudah ada / dilewati.`,
        'success'
      );
      setBulkPassword('');
      setShowBulkModal(false);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Gagal membuat akun massal semua unit.', 'error');
    } finally {
      setSeedingBulk(false);
    }
  };

  if (loading) {
    return (
      <div className="bg-white dark:bg-[#111D18] border border-[#DCE5DF] dark:border-[#243B31] rounded-3xl p-10 text-center text-sm text-[#55695E] dark:text-[#9BB2A5]">
        Memuat konfigurasi pengguna &amp; matriks RBAC...
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* RBAC Matrix */}
      <div className="bg-white dark:bg-[#111D18] border border-[#DCE5DF] dark:border-[#243B31] rounded-3xl p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-[#E8F5EC] dark:bg-[#163125] text-[#15803D] dark:text-[#34D399] flex items-center justify-center shrink-0">
              <Shield className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-[#0F1E17] dark:text-white">Matriks Hak Akses (RBAC)</h2>
              <p className="text-xs text-[#55695E] dark:text-[#9BB2A5]">Perubahan berlaku real-time ke seluruh sesi pengguna</p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleSaveRbac}
            disabled={savingRbac}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-2xl bg-[#15803D] hover:bg-[#166534] text-white text-xs font-semibold disabled:opacity-60 cursor-pointer whitespace-nowrap shrink-0"
          >
            <Save className="w-4 h-4" />
            {savingRbac ? 'Menyimpan...' : 'Simpan Matriks RBAC'}
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-[#DCE5DF] dark:border-[#243B31] text-[11px] font-bold uppercase text-[#55695E] dark:text-[#9BB2A5]">
                <th className="py-3 px-3">Fitur / Kewenangan</th>
                {ROLES.map((r) => (
                  <th key={r} className="py-3 px-3 text-center whitespace-nowrap">{ROLE_LABELS[r]}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EEF3F0] dark:divide-[#1D2F27]">
              {FEATURES.map((feat) => (
                <tr key={feat.key}>
                  <td className="py-2.5 px-3 font-medium text-[#0F1E17] dark:text-white">{feat.label}</td>
                  {ROLES.map((r) => {
                    const checked = Boolean(matrix?.[r]?.[feat.key]);
                    const locked = r === 'SUPER_ADMIN' && (feat.key === 'manajemen_user_role' || feat.key === 'akses_lintas_unit');
                    return (
                      <td key={r} className="py-2.5 px-3 text-center">
                        <input
                          type="checkbox"
                          checked={checked}
                          disabled={locked}
                          onChange={() => handleTogglePerm(r, feat.key)}
                          className="w-4 h-4 accent-[#15803D] cursor-pointer disabled:opacity-50"
                        />
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add User */}
      <form
        onSubmit={handleCreateUser}
        className="bg-white dark:bg-[#111D18] border border-[#DCE5DF] dark:border-[#243B31] rounded-3xl p-5 space-y-3"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold text-[#0F1E17] dark:text-white">Tambah Akun Petugas Baru</h3>
            <p className="text-[11px] text-[#55695E] dark:text-[#9BB2A5] mt-0.5">
              Kosongkan email jika ingin petugas login cukup memakai username saja.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowBulkModal(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#15803D] text-[#15803D] dark:text-[#34D399] dark:border-[#34D399]/60 hover:bg-[#E8F5EC] dark:hover:bg-[#163125] text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0"
          >
            <Users className="w-3.5 h-3.5" /> Buat Akun 22 Unit &amp; Zona
          </button>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-7 gap-3">
          <input required value={username} onChange={(e) => setUsername(e.target.value)} placeholder="Username (wajib)" className="px-3 py-2 rounded-xl bg-[#F3F6F4] dark:bg-[#0B1410] border border-[#DCE5DF] dark:border-[#243B31] text-sm text-[#0F1E17] dark:text-white" />
          <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Email (opsional)" className="px-3 py-2 rounded-xl bg-[#F3F6F4] dark:bg-[#0B1410] border border-[#DCE5DF] dark:border-[#243B31] text-sm text-[#0F1E17] dark:text-white" />
          <input required value={namaLengkap} onChange={(e) => setNamaLengkap(e.target.value)} placeholder="Nama Lengkap" className="px-3 py-2 rounded-xl bg-[#F3F6F4] dark:bg-[#0B1410] border border-[#DCE5DF] dark:border-[#243B31] text-sm text-[#0F1E17] dark:text-white" />
          <input value={jabatan} onChange={(e) => setJabatan(e.target.value)} placeholder="Jabatan" className="px-3 py-2 rounded-xl bg-[#F3F6F4] dark:bg-[#0B1410] border border-[#DCE5DF] dark:border-[#243B31] text-sm text-[#0F1E17] dark:text-white" />
          <select value={role} onChange={(e) => setRole(e.target.value as RoleCode)} className="px-3 py-2 rounded-xl bg-[#F3F6F4] dark:bg-[#0B1410] border border-[#DCE5DF] dark:border-[#243B31] text-sm text-[#0F1E17] dark:text-white">
            {ROLES.map((r) => <option key={r} value={r}>{ROLE_LABELS[r]}</option>)}
          </select>
          <select
            value={unitCode}
            disabled={role === 'SUPER_ADMIN' || role === 'MANAJEMEN' || role === 'MOD'}
            onChange={(e) => setUnitCode(e.target.value as UnitCode)}
            className="px-3 py-2 rounded-xl bg-[#F3F6F4] dark:bg-[#0B1410] border border-[#DCE5DF] dark:border-[#243B31] text-sm text-[#0F1E17] dark:text-white disabled:opacity-50"
          >
            {HOSPITAL_UNITS.map((u) => <option key={u.code} value={u.code}>{u.shortName}</option>)}
          </select>
          <input required minLength={6} type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Password awal" className="px-3 py-2 rounded-xl bg-[#F3F6F4] dark:bg-[#0B1410] border border-[#DCE5DF] dark:border-[#243B31] text-sm text-[#0F1E17] dark:text-white" />
        </div>
        {role === 'STAF_UNIT' && unitCode === 'RI' && (
          <div className="flex flex-col sm:flex-row sm:items-center gap-2 pt-1">
            <label className="text-xs font-semibold text-[#0F1E17] dark:text-white shrink-0">
              Zona Rawat Inap (Koordinator Zona):
            </label>
            <select
              required
              value={ranapZone}
              onChange={(e) => setRanapZone(e.target.value as '' | RanapZoneCode)}
              className="sm:max-w-xs px-3 py-2 rounded-xl bg-[#F3F6F4] dark:bg-[#0B1410] border border-[#DCE5DF] dark:border-[#243B31] text-sm text-[#0F1E17] dark:text-white"
            >
              <option value="">-- Pilih Zona --</option>
              {RANAP_ZONES.map((z) => (
                <option key={z.kode} value={z.kode}>
                  {z.kode} · {z.nama} ({z.lantai})
                </option>
              ))}
            </select>
            <span className="text-[11px] text-[#55695E] dark:text-[#9BB2A5]">
              Staf unit Rawat Inap wajib ditugaskan ke salah satu zona.
            </span>
          </div>
        )}
        {role !== 'SUPER_ADMIN' &&
          role !== 'MANAJEMEN' &&
          role !== 'MOD' &&
          role !== 'KA_INSTALASI' &&
          unitCode === 'RJ' && (
            <div className="pt-1 space-y-1.5">
              <div className="text-xs font-semibold text-[#0F1E17] dark:text-white">
                Cakupan Poliklinik Rawat Jalan (opsional — kosongkan untuk akses seluruh poliklinik):
              </div>
              <div className="flex flex-wrap gap-2">
                {RAJAL_DEFAULT_POLIS.map((p) => (
                  <label
                    key={p.kodePoli}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl border border-[#DCE5DF] dark:border-[#243B31] bg-[#F3F6F4] dark:bg-[#0B1410] text-xs cursor-pointer"
                  >
                    <input
                      type="checkbox"
                      checked={rajalPoliScope.includes(p.kodePoli)}
                      onChange={() => setRajalPoliScope((prev) => toggleScopeCode(prev, p.kodePoli))}
                      className="w-3.5 h-3.5 accent-[#15803D]"
                    />
                    <span>{p.namaPoli.replace('Poliklinik ', '')}</span>
                  </label>
                ))}
              </div>
            </div>
          )}
        <div className="flex justify-end">
          <button type="submit" className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#15803D] hover:bg-[#166534] text-white text-xs font-semibold cursor-pointer">
            <Plus className="w-4 h-4" /> Simpan Akun
          </button>
        </div>
      </form>

      {/* Users Table */}
      <div className="bg-white dark:bg-[#111D18] border border-[#DCE5DF] dark:border-[#243B31] rounded-3xl overflow-x-auto">
        <table className="w-full text-left border-collapse text-sm">
          <thead>
            <tr className="border-b border-[#DCE5DF] dark:border-[#243B31] text-[11px] font-bold uppercase text-[#55695E] dark:text-[#9BB2A5]">
              <th className="py-3 px-4">Username</th>
              <th className="py-3 px-4">Nama &amp; Jabatan</th>
              <th className="py-3 px-4">Role</th>
              <th className="py-3 px-4">Akses Unit</th>
              <th className="py-3 px-4 text-right">Aksi</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#EEF3F0] dark:divide-[#1D2F27]">
            {users.map((u) => (
              <tr key={u.id}>
                <td className="py-3 px-4 font-mono text-xs font-semibold text-[#0F1E17] dark:text-white">
                  <div>{u.username}</div>
                  {!u.statusAktif && (
                    <span className="inline-block mt-0.5 text-[10px] font-sans font-semibold text-rose-600 dark:text-rose-400">
                      Nonaktif
                    </span>
                  )}
                </td>
                <td className="py-3 px-4">
                  <div className="font-semibold text-[#0F1E17] dark:text-white">{u.namaLengkap}</div>
                  <div className="text-xs text-[#55695E] dark:text-[#9BB2A5]">
                    {u.jabatan}{u.nipStr ? ` · ${u.nipStr}` : ''}
                  </div>
                </td>
                <td className="py-3 px-4 text-xs font-medium text-[#15803D] dark:text-[#34D399]">{ROLE_LABELS[u.role]}</td>
                <td className="py-3 px-4 text-xs text-[#55695E] dark:text-[#9BB2A5]">
                  {u.unitCode === 'ALL'
                    ? 'Semua 15 Unit'
                    : u.unitCode === 'RI'
                      ? `Rawat Inap · ${u.ranapZone ? RANAP_ZONE_MAP[u.ranapZone]?.nama : 'Semua 5 Zona'}`
                      : u.unitCode === 'RJ'
                        ? `Rawat Jalan · ${
                            u.rajalPoliScope && u.rajalPoliScope.length > 0
                              ? `${u.rajalPoliScope.length} poli (${u.rajalPoliScope.join(', ')})`
                              : 'Semua Poliklinik'
                          }`
                        : UNIT_MAP[u.unitCode]?.shortName}
                </td>
                <td className="py-3 px-4 text-right">
                  <div className="inline-flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => openEditModal(u)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl border border-[#15803D]/40 dark:border-[#34D399]/40 text-xs font-medium text-[#15803D] dark:text-[#34D399] hover:bg-[#E8F5EC] dark:hover:bg-[#163125] cursor-pointer whitespace-nowrap shrink-0"
                    >
                      <Pencil className="w-3.5 h-3.5" /> Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => setResetTarget(u)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl border border-[#DCE5DF] dark:border-[#243B31] text-xs font-medium text-[#0F1E17] dark:text-white hover:bg-[#F3F6F4] dark:hover:bg-[#182922] cursor-pointer whitespace-nowrap shrink-0"
                    >
                      <KeyRound className="w-3.5 h-3.5" /> Reset Password
                    </button>
                    <button type="button" onClick={() => handleDeleteUser(u)} className="text-slate-400 hover:text-red-600 cursor-pointer">
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Super Admin Data Maintenance: Reset to Fresh Hospital State */}
      {isSuperAdmin && (
        <div className="bg-white dark:bg-[#111D18] border border-red-200 dark:border-red-900/50 rounded-3xl p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-2xl bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900/60 flex items-center justify-center text-red-600 dark:text-red-400 shrink-0">
                <RotateCcw className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-[#0F1E17] dark:text-white">
                  Pemeliharaan Data — Reset ke Kondisi Rumah Sakit Baru
                </h3>
                <p className="text-xs text-[#55695E] dark:text-[#9BB2A5] mt-1 leading-relaxed">
                  Kosongkan seluruh data pasien, kunjungan, transaksi layanan, stok darah, klaim, PMKP/IKP, dan log operasional agar sistem mulai dari nol. Seluruh data master, tempat tidur, dan akun pengguna tetap dipertahankan.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                setFreshResetConfirm('');
                setShowFreshResetModal(true);
              }}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-2xl bg-red-600 hover:bg-red-700 text-white text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <RotateCcw className="w-4 h-4" /> Kosongkan Data Operasional
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-1">
            <div className="rounded-2xl bg-red-50/60 dark:bg-red-950/20 border border-red-200/80 dark:border-red-900/40 p-4 space-y-2">
              <div className="flex items-center gap-2 text-xs font-bold text-red-700 dark:text-red-400">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>Yang Dikosongkan (Menjadi 0)</span>
              </div>
              <ul className="text-xs text-[#4B5E54] dark:text-[#A9BEB2] space-y-1 list-disc list-inside leading-relaxed">
                <li>Data pasien, episode & transaksi seluruh 15 unit (IGD, Rajal, Ranap, PONEK/VK, ICU/PICU/NICU/Perina, IBS, Lab & NUHA, Radiologi, Farmasi, Gizi, Rehab, CSSD, PJZ)</li>
                <li>Catatan visite, asuhan kebidanan/Fatmawati, PMI/QC, SKP, lingkungan OK & rujukan eksternal</li>
                <li>Stok kantong darah, restok & permintaan darah BDRS serta klaim & kunci periode RM/Casemix</li>
                <li>Capaian bulanan PMKP, laporan IKP, survei budaya, rujukan lintas unit, notifikasi, riwayat laporan & audit log</li>
              </ul>
            </div>

            <div className="rounded-2xl bg-[#F3F8F5] dark:bg-[#0D1A14] border border-[#CBE5D4] dark:border-[#1F3A2C] p-4 space-y-2">
              <div className="flex items-center gap-2 text-xs font-bold text-[#15803D] dark:text-[#34D399]">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>Data Master yang Tetap Aman (Tidak Berubah)</span>
              </div>
              <ul className="text-xs text-[#4B5E54] dark:text-[#A9BEB2] space-y-1 list-disc list-inside leading-relaxed">
                <li>Seluruh akun pengguna, profil & matriks hak akses (RBAC)</li>
                <li>Master tempat tidur Rawat Inap, IGD, PONEK/VK, ICU/PICU/NICU/Perina & Kamar OK IBS (status otomatis kembali ke <strong>READY</strong>)</li>
                <li>Master poliklinik, dokter & DPJP, staf unit, modalitas, jaminan, target mutu/SLA & penandatangan</li>
                <li>Katalog 146 pemeriksaan Radiologi, 253 pemeriksaan Lab Perda, tindakan IBS & komponen/UTD BDRS</li>
              </ul>
            </div>
          </div>

          {isSupabaseEnabled && (
            <p className="text-[11px] text-[#55695E] dark:text-[#9BB2A5]">
              Mode Supabase aktif: pembersihan berjalan langsung ke tabel Supabase. Bila ada tabel arsip yang dibatasi kebijakan RLS, Anda juga dapat menjalankan skrip <span className="font-mono font-semibold text-[#0F1E17] dark:text-white">supabase_reset_fresh_hospital.sql</span> di Supabase SQL Editor.
            </p>
          )}

          {freshResetResult && (
            <div className="rounded-2xl bg-[#F3F6F4] dark:bg-[#0B1410] border border-[#DCE5DF] dark:border-[#243B31] p-4 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-[#15803D] dark:text-[#34D399]">
                  Reset terakhir selesai ({new Date(freshResetResult.resetAt).toLocaleString('id-ID')})
                </span>
                <button
                  type="button"
                  onClick={() => setFreshResetResult(null)}
                  className="text-slate-400 hover:text-slate-700 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <p className="text-xs text-[#4B5E54] dark:text-[#A9BEB2]">{freshResetResult.message}</p>
              {freshResetResult.warnings.length > 0 && (
                <ul className="text-[11px] text-amber-700 dark:text-amber-400 space-y-1 list-disc list-inside">
                  {freshResetResult.warnings.map((w, idx) => (
                    <li key={idx}>{w}</li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </div>
      )}

      {/* Fresh Hospital Reset Confirmation Modal */}
      {showFreshResetModal && isSuperAdmin && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-[#111D18] border border-red-200 dark:border-red-900/60 rounded-3xl w-full max-w-md p-6 space-y-4 shadow-xl">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5 text-red-600 dark:text-red-400">
                <AlertTriangle className="w-5 h-5" />
                <h3 className="text-base font-bold text-[#0F1E17] dark:text-white">
                  Konfirmasi Reset Rumah Sakit Baru
                </h3>
              </div>
              <button
                type="button"
                onClick={() => {
                  if (!runningFreshReset) setShowFreshResetModal(false);
                }}
                className="text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <p className="text-xs text-[#55695E] dark:text-[#9BB2A5] leading-relaxed">
              Tindakan ini akan menghapus <strong>seluruh data pasien, kunjungan, transaksi, stok darah, klaim, PMKP/IKP, dan log operasional</strong> secara permanen. Seluruh data master, daftar tempat tidur (READY), dan akun pengguna tidak akan berubah.
            </p>
            <form onSubmit={handleFreshHospitalReset} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-[#0F1E17] dark:text-white mb-1.5">
                  Ketik frasa konfirmasi berikut untuk melanjutkan:
                </label>
                <div className="px-3 py-2 rounded-xl bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900/50 text-xs font-mono font-bold text-red-700 dark:text-red-300 select-all mb-2">
                  {FRESH_HOSPITAL_CONFIRMATION_PHRASE}
                </div>
                <input
                  type="text"
                  required
                  value={freshResetConfirm}
                  onChange={(e) => setFreshResetConfirm(e.target.value)}
                  placeholder={FRESH_HOSPITAL_CONFIRMATION_PHRASE}
                  disabled={runningFreshReset}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#F3F6F4] dark:bg-[#0B1410] border border-[#DCE5DF] dark:border-[#243B31] text-sm font-mono text-[#0F1E17] dark:text-white"
                />
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  disabled={runningFreshReset}
                  onClick={() => setShowFreshResetModal(false)}
                  className="px-4 py-2 rounded-xl border border-[#DCE5DF] dark:border-[#243B31] text-xs font-medium cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={
                    runningFreshReset ||
                    freshResetConfirm.trim() !== FRESH_HOSPITAL_CONFIRMATION_PHRASE
                  }
                  className="px-4 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-semibold disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                >
                  {runningFreshReset ? 'Mengosongkan data...' : 'Ya, Kosongkan Data Operasional'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Reset Password Modal */}
      {resetTarget && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-[#111D18] border border-[#DCE5DF] dark:border-[#243B31] rounded-3xl w-full max-w-sm p-6 space-y-4 shadow-xl">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-[#0F1E17] dark:text-white">Reset Password</h3>
              <button type="button" onClick={() => setResetTarget(null)} className="text-slate-400 hover:text-slate-700 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <p className="text-xs text-[#55695E] dark:text-[#9BB2A5]">
              Tetapkan password sementara baru untuk akun <strong>{resetTarget.username}</strong> ({resetTarget.namaLengkap}).
            </p>
            <form onSubmit={handleResetPassword} className="space-y-4">
              <input
                type="password"
                required
                minLength={6}
                value={resetPass}
                onChange={(e) => setResetPass(e.target.value)}
                placeholder="Password baru (min. 6 karakter)"
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#F3F6F4] dark:bg-[#0B1410] border border-[#DCE5DF] dark:border-[#243B31] text-sm text-[#0F1E17] dark:text-white"
              />
              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => setResetTarget(null)} className="px-4 py-2 rounded-xl border border-[#DCE5DF] dark:border-[#243B31] text-xs font-medium cursor-pointer">
                  Batal
                </button>
                <button type="submit" className="px-4 py-2 rounded-xl bg-[#15803D] text-white text-xs font-semibold cursor-pointer">
                  Simpan
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      {/* Bulk Seed All Unit Accounts Modal */}
      {showBulkModal && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-[#111D18] border border-[#DCE5DF] dark:border-[#243B31] rounded-3xl w-full max-w-md p-6 space-y-4 shadow-xl">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-[#0F1E17] dark:text-white">Buat Akun 15 Unit + Manajemen + 5 Zona</h3>
              <button type="button" onClick={() => setShowBulkModal(false)} className="text-slate-400 hover:text-slate-700 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <p className="text-xs text-[#55695E] dark:text-[#9BB2A5] leading-relaxed">
              Sistem akan membuat <strong>22 akun username-only</strong> secara otomatis (<span className="font-mono">manajemen</span>,{' '}
              <span className="font-mono">radiologi</span>, <span className="font-mono">lab</span>, <span className="font-mono">farmasi</span>,{' '}
              <span className="font-mono">gizi</span>, <span className="font-mono">rehab</span>, <span className="font-mono">bdrs</span>,{' '}
              <span className="font-mono">rm</span>, <span className="font-mono">cssd</span>, <span className="font-mono">jenazah</span>,{' '}
              <span className="font-mono">igd</span>, <span className="font-mono">rajal</span>, <span className="font-mono">ranap</span>,{' '}
              <span className="font-mono">icu</span>, <span className="font-mono">ibs</span>, <span className="font-mono">vk</span>,{' '}
              <span className="font-mono">bidan_ponek</span>, <span className="font-mono">koord_fatmawati</span>,{' '}
              <span className="font-mono">koord_soekarni</span>, <span className="font-mono">koord_syahrir</span>,{' '}
              <span className="font-mono">koord_soekarno</span>, <span className="font-mono">koord_hatta</span>).
              Akun yang sudah ada akan dilewati.
            </p>
            <form onSubmit={handleSeedAllUnits} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-[#0F1E17] dark:text-white mb-1.5">
                  Password Awal Bersama (min. 8 karakter)
                </label>
                <input
                  type="password"
                  required
                  minLength={8}
                  value={bulkPassword}
                  onChange={(e) => setBulkPassword(e.target.value)}
                  placeholder="Tetapkan password sementara..."
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#F3F6F4] dark:bg-[#0B1410] border border-[#DCE5DF] dark:border-[#243B31] text-sm text-[#0F1E17] dark:text-white"
                />
                <p className="text-[11px] text-[#55695E] dark:text-[#9BB2A5] mt-1">
                  Sarankan setiap koordinator unit mengganti password setelah login pertama.
                </p>
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowBulkModal(false)}
                  className="px-4 py-2 rounded-xl border border-[#DCE5DF] dark:border-[#243B31] text-xs font-medium cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={seedingBulk}
                  className="px-4 py-2 rounded-xl bg-[#15803D] hover:bg-[#166534] text-white text-xs font-semibold disabled:opacity-60 cursor-pointer"
                >
                  {seedingBulk ? 'Membuat akun...' : 'Buat 22 Akun Unit & Zona'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      {/* Edit Account Modal */}
      {editTarget && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-[#111D18] border border-[#DCE5DF] dark:border-[#243B31] rounded-3xl w-full max-w-md p-6 space-y-4 shadow-xl">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-[#0F1E17] dark:text-white">Edit Akun Petugas</h3>
                <p className="text-xs font-mono text-[#55695E] dark:text-[#9BB2A5] mt-0.5">{editTarget.username}</p>
              </div>
              <button type="button" onClick={() => setEditTarget(null)} className="text-slate-400 hover:text-slate-700 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSaveEdit} className="space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-[#0F1E17] dark:text-white mb-1">Nama Lengkap</label>
                <input
                  required
                  value={editNama}
                  onChange={(e) => setEditNama(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#F3F6F4] dark:bg-[#0B1410] border border-[#DCE5DF] dark:border-[#243B31] text-sm text-[#0F1E17] dark:text-white"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-[#0F1E17] dark:text-white mb-1">Jabatan</label>
                  <input
                    value={editJabatan}
                    onChange={(e) => setEditJabatan(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#F3F6F4] dark:bg-[#0B1410] border border-[#DCE5DF] dark:border-[#243B31] text-sm text-[#0F1E17] dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#0F1E17] dark:text-white mb-1">NIP / STR (opsional)</label>
                  <input
                    value={editNipStr}
                    onChange={(e) => setEditNipStr(e.target.value)}
                    placeholder="Contoh: 19900101..."
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#F3F6F4] dark:bg-[#0B1410] border border-[#DCE5DF] dark:border-[#243B31] text-sm text-[#0F1E17] dark:text-white"
                  />
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-[#0F1E17] dark:text-white mb-1">Role</label>
                  <select
                    value={editRole}
                    onChange={(e) => setEditRole(e.target.value as RoleCode)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#F3F6F4] dark:bg-[#0B1410] border border-[#DCE5DF] dark:border-[#243B31] text-sm text-[#0F1E17] dark:text-white"
                  >
                    {ROLES.map((r) => (
                      <option key={r} value={r}>{ROLE_LABELS[r]}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#0F1E17] dark:text-white mb-1">Akses Unit</label>
                  <select
                    value={editUnit}
                    disabled={editRole === 'SUPER_ADMIN' || editRole === 'MANAJEMEN' || editRole === 'MOD'}
                    onChange={(e) => setEditUnit(e.target.value as UnitCode)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#F3F6F4] dark:bg-[#0B1410] border border-[#DCE5DF] dark:border-[#243B31] text-sm text-[#0F1E17] dark:text-white disabled:opacity-50"
                  >
                    {HOSPITAL_UNITS.map((u) => (
                      <option key={u.code} value={u.code}>{u.shortName}</option>
                    ))}
                  </select>
                </div>
              </div>
              {editRole === 'STAF_UNIT' && editUnit === 'RI' && (
                <div>
                  <label className="block text-xs font-semibold text-[#0F1E17] dark:text-white mb-1">
                    Zona Rawat Inap
                  </label>
                  <select
                    required
                    value={editRanapZone}
                    onChange={(e) => setEditRanapZone(e.target.value as '' | RanapZoneCode)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#F3F6F4] dark:bg-[#0B1410] border border-[#DCE5DF] dark:border-[#243B31] text-sm text-[#0F1E17] dark:text-white"
                  >
                    <option value="">-- Pilih Zona --</option>
                    {RANAP_ZONES.map((z) => (
                      <option key={z.kode} value={z.kode}>
                        {z.kode} · {z.nama} ({z.lantai})
                      </option>
                    ))}
                  </select>
                </div>
              )}
              {editRole !== 'SUPER_ADMIN' &&
                editRole !== 'MANAJEMEN' &&
                editRole !== 'MOD' &&
                editRole !== 'KA_INSTALASI' &&
                editUnit === 'RJ' && (
                  <div className="space-y-1.5">
                    <label className="block text-xs font-semibold text-[#0F1E17] dark:text-white">
                      Cakupan Poliklinik (kosong = semua poliklinik)
                    </label>
                    <div className="flex flex-wrap gap-1.5 max-h-32 overflow-y-auto">
                      {RAJAL_DEFAULT_POLIS.map((p) => (
                        <label
                          key={p.kodePoli}
                          className="inline-flex items-center gap-1.5 px-2 py-1 rounded-lg border border-[#DCE5DF] dark:border-[#243B31] bg-[#F3F6F4] dark:bg-[#0B1410] text-[11px] cursor-pointer"
                        >
                          <input
                            type="checkbox"
                            checked={editRajalPoliScope.includes(p.kodePoli)}
                            onChange={() =>
                              setEditRajalPoliScope((prev) => toggleScopeCode(prev, p.kodePoli))
                            }
                            className="w-3 h-3 accent-[#15803D]"
                          />
                          <span>{p.namaPoli.replace('Poliklinik ', '')}</span>
                        </label>
                      ))}
                    </div>
                  </div>
                )}
              <label className="flex items-center gap-2.5 pt-1 text-xs font-medium text-[#0F1E17] dark:text-white cursor-pointer">
                <input
                  type="checkbox"
                  checked={editAktif}
                  onChange={(e) => setEditAktif(e.target.checked)}
                  className="w-4 h-4 accent-[#15803D]"
                />
                <span>Akun Aktif (diizinkan masuk ke sistem)</span>
              </label>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditTarget(null)}
                  className="px-4 py-2 rounded-xl border border-[#DCE5DF] dark:border-[#243B31] text-xs font-medium cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={savingEdit}
                  className="px-4 py-2 rounded-xl bg-[#15803D] hover:bg-[#166534] text-white text-xs font-semibold disabled:opacity-60 cursor-pointer"
                >
                  {savingEdit ? 'Menyimpan...' : 'Simpan Perubahan'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
