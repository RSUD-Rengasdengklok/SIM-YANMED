import { FormEvent, useState } from 'react';
import { KeyRound, X } from 'lucide-react';
import { apiFetch } from '../lib/api';

interface ChangePasswordModalProps {
  open: boolean;
  onClose: () => void;
  username: string;
  onToast: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

export function ChangePasswordModal({ open, onClose, username, onToast }: ChangePasswordModalProps) {
  const [oldPassword, setOldPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [saving, setSaving] = useState(false);

  if (!open) return null;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (newPassword.length < 6) {
      onToast('Password baru minimal 6 karakter.', 'error');
      return;
    }
    if (newPassword !== confirmPassword) {
      onToast('Konfirmasi password baru tidak sesuai.', 'error');
      return;
    }
    setSaving(true);
    try {
      await apiFetch('/api/auth/change-password', {
        method: 'POST',
        body: JSON.stringify({ oldPassword, newPassword }),
      });
      onToast('Password akun Anda berhasil diperbarui.', 'success');
      setOldPassword('');
      setNewPassword('');
      setConfirmPassword('');
      onClose();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Gagal memperbarui password.', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white dark:bg-[#111D18] border border-[#DCE5DF] dark:border-[#243B31] rounded-3xl w-full max-w-md p-6 space-y-5 shadow-xl">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-2xl bg-[#E8F5EC] dark:bg-[#163125] text-[#15803D] dark:text-[#34D399] flex items-center justify-center">
              <KeyRound className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-base font-bold text-[#0F1E17] dark:text-white">Ubah Password</h3>
              <p className="text-xs text-[#55695E] dark:text-[#9BB2A5]">Akun: {username}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-slate-400 hover:text-slate-700 dark:hover:text-white cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-[#55695E] dark:text-[#9BB2A5]">Password Lama</label>
            <input
              type="password"
              required
              value={oldPassword}
              onChange={(e) => setOldPassword(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#F3F6F4] dark:bg-[#0B1410] border border-[#DCE5DF] dark:border-[#243B31] text-sm text-[#0F1E17] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#15803D]/30"
              placeholder="Masukkan password saat ini"
            />
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-[#55695E] dark:text-[#9BB2A5]">Password Baru</label>
            <input
              type="password"
              required
              minLength={6}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#F3F6F4] dark:bg-[#0B1410] border border-[#DCE5DF] dark:border-[#243B31] text-sm text-[#0F1E17] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#15803D]/30"
              placeholder="Minimal 6 karakter"
            />
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-[#55695E] dark:text-[#9BB2A5]">Konfirmasi Password Baru</label>
            <input
              type="password"
              required
              minLength={6}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#F3F6F4] dark:bg-[#0B1410] border border-[#DCE5DF] dark:border-[#243B31] text-sm text-[#0F1E17] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#15803D]/30"
              placeholder="Ulangi password baru"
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
              {saving ? 'Menyimpan...' : 'Simpan Password'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
