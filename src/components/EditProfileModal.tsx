import { FormEvent, useEffect, useState } from 'react';
import { UserCog, X } from 'lucide-react';
import { UserProfile } from '../shared/types';
import { ROLE_LABELS, UNIT_MAP } from '../shared/unitsData';
import { apiFetch } from '../lib/api';

interface EditProfileModalProps {
  open: boolean;
  onClose: () => void;
  user: UserProfile;
  onUpdated: (user: UserProfile) => void;
  onToast: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

export function EditProfileModal({
  open,
  onClose,
  user,
  onUpdated,
  onToast,
}: EditProfileModalProps) {
  const [namaLengkap, setNamaLengkap] = useState(user.namaLengkap);
  const [jabatan, setJabatan] = useState(user.jabatan);
  const [nipStr, setNipStr] = useState(user.nipStr || '');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setNamaLengkap(user.namaLengkap);
    setJabatan(user.jabatan);
    setNipStr(user.nipStr || '');
  }, [open, user]);

  if (!open) return null;

  const unitLabel =
    user.unitCode === 'ALL' ? 'Akses Lintas 15 Unit' : UNIT_MAP[user.unitCode]?.name || user.unitCode;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const cleanedName = namaLengkap.trim();
    if (!cleanedName) {
      onToast('Nama Lengkap wajib diisi.', 'error');
      return;
    }

    setSaving(true);
    try {
      const res = await apiFetch<{ user: UserProfile }>('/api/auth/profile', {
        method: 'PUT',
        body: JSON.stringify({
          namaLengkap: cleanedName,
          jabatan: jabatan.trim(),
          nipStr: nipStr.trim(),
        }),
      });
      onUpdated(res.user);
      onToast('Profil akun Anda berhasil diperbarui.', 'success');
      onClose();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Gagal memperbarui profil.', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white dark:bg-[#111D18] border border-[#DCE5DF] dark:border-[#243B31] rounded-3xl w-full max-w-md p-6 space-y-5 shadow-xl">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-2xl bg-[#E8F5EC] dark:bg-[#163125] text-[#15803D] dark:text-[#34D399] flex items-center justify-center shrink-0">
              <UserCog className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-base font-bold text-[#0F1E17] dark:text-white">Edit Profil</h3>
              <p className="text-xs text-[#55695E] dark:text-[#9BB2A5]">
                Perbarui identitas tampilan akun Anda
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup"
            className="text-slate-400 hover:text-slate-700 dark:hover:text-white cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Locked Account Metadata */}
        <div className="p-3.5 rounded-2xl bg-[#F3F6F4] dark:bg-[#0B1410] border border-[#E0EAE3] dark:border-[#1E3129] space-y-1.5 text-xs">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[#55695E] dark:text-[#9BB2A5]">Username</span>
            <span className="font-mono font-semibold text-[#0F1E17] dark:text-white">@{user.username}</span>
          </div>
          <div className="flex items-center justify-between gap-2">
            <span className="text-[#55695E] dark:text-[#9BB2A5]">Role</span>
            <span className="font-semibold text-[#15803D] dark:text-[#34D399]">{ROLE_LABELS[user.role]}</span>
          </div>
          <div className="flex items-center justify-between gap-2">
            <span className="text-[#55695E] dark:text-[#9BB2A5]">Unit Tugas</span>
            <span className="font-semibold text-[#0F1E17] dark:text-white text-right">{unitLabel}</span>
          </div>
          <p className="text-[11px] text-[#55695E] dark:text-[#9BB2A5] pt-1 border-t border-[#E0EAE3] dark:border-[#1E3129]">
            Username, role, dan unit tugas hanya dapat diubah oleh Super Admin / Manajemen.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-[#55695E] dark:text-[#9BB2A5]">
              Nama Lengkap *
            </label>
            <input
              type="text"
              required
              value={namaLengkap}
              onChange={(e) => setNamaLengkap(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#F3F6F4] dark:bg-[#0B1410] border border-[#DCE5DF] dark:border-[#243B31] text-sm text-[#0F1E17] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#15803D]/30"
              placeholder="Masukkan nama lengkap Anda"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-[#55695E] dark:text-[#9BB2A5]">
              Jabatan
            </label>
            <input
              type="text"
              value={jabatan}
              onChange={(e) => setJabatan(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#F3F6F4] dark:bg-[#0B1410] border border-[#DCE5DF] dark:border-[#243B31] text-sm text-[#0F1E17] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#15803D]/30"
              placeholder="Contoh: Kepala Unit Radiologi"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-[#55695E] dark:text-[#9BB2A5]">
              NIP / STR
            </label>
            <input
              type="text"
              value={nipStr}
              onChange={(e) => setNipStr(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#F3F6F4] dark:bg-[#0B1410] border border-[#DCE5DF] dark:border-[#243B31] text-sm font-mono text-[#0F1E17] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#15803D]/30"
              placeholder="Opsional"
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl border border-[#DCE5DF] dark:border-[#243B31] text-sm font-medium text-[#55695E] dark:text-[#9BB2A5] hover:bg-[#F3F6F4] dark:hover:bg-[#16261F] cursor-pointer whitespace-nowrap shrink-0"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2 rounded-xl bg-[#15803D] hover:bg-[#166534] text-white text-sm font-semibold disabled:opacity-60 cursor-pointer whitespace-nowrap shrink-0"
            >
              {saving ? 'Menyimpan...' : 'Simpan Profil'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
