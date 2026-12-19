import { FormEvent, useState } from 'react';
import { Lock, Trash2, Unlock } from 'lucide-react';
import type { RmDataLock, RmLockModuleScope } from '../shared/types';
import {
  formatPeriodYmLabel,
  RM_LOCK_SCOPE_LABELS,
  RM_LOCK_SCOPES,
} from '../shared/rmCasemix';

interface RmLockPanelProps {
  locks: RmDataLock[];
  canManage: boolean;
  onUpsertLock: (payload: { moduleScope: RmLockModuleScope; periodYm: string; reason: string; isLocked: boolean }) => Promise<void>;
  onToggleLock: (lockId: string, nextLocked: boolean) => Promise<void>;
  onDeleteLock: (lockId: string) => Promise<void>;
}

export function RmLockPanel({
  locks,
  canManage,
  onUpsertLock,
  onToggleLock,
  onDeleteLock,
}: RmLockPanelProps) {
  const defaultMonth = new Date().toISOString().slice(0, 7);
  const [periodYm, setPeriodYm] = useState(defaultMonth);
  const [moduleScope, setModuleScope] = useState<RmLockModuleScope>('ALL');
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!canManage || !periodYm || !reason.trim()) return;
    setBusy(true);
    try {
      await onUpsertLock({ moduleScope, periodYm, reason: reason.trim(), isLocked: true });
      setReason('');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="bg-white dark:bg-[#111D18] border border-[#DCE5DF] dark:border-[#243B31] rounded-3xl p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h3 className="text-base font-bold text-[#0F1E17] dark:text-white">
              Kunci Periode Bulanan RM
            </h3>
            <p className="text-xs text-[#55695E] dark:text-[#9BB2A5] mt-0.5">
              Melindungi periode bulan yang sudah final agar tidak berubah karena edit, hapus, atau import ulang.
            </p>
          </div>
          {!canManage && (
            <span className="text-xs font-semibold text-[#55695E] dark:text-[#9BB2A5]">
              Hanya Super Admin yang dapat mengubah kunci
            </span>
          )}
        </div>

        {canManage && (
          <form onSubmit={handleSubmit} className="grid grid-cols-1 md:grid-cols-12 gap-3 p-4 rounded-2xl bg-[#F6F9F7] dark:bg-[#0D1713] border border-[#E0EAE3] dark:border-[#1E3129]">
            <div className="md:col-span-3">
              <label className="block text-[11px] font-semibold mb-1 text-[#0F1E17] dark:text-slate-200">
                Periode Bulan
              </label>
              <input
                type="month"
                required
                value={periodYm}
                onChange={(e) => setPeriodYm(e.target.value)}
                className="w-full px-3 py-2 text-xs font-mono bg-white dark:bg-[#16261F] border border-[#DCE5DF] dark:border-[#243B31] rounded-xl text-[#0F1E17] dark:text-white"
              />
            </div>
            <div className="md:col-span-3">
              <label className="block text-[11px] font-semibold mb-1 text-[#0F1E17] dark:text-slate-200">
                Cakupan Modul
              </label>
              <select
                value={moduleScope}
                onChange={(e) => setModuleScope(e.target.value as RmLockModuleScope)}
                className="w-full px-3 py-2 text-xs bg-white dark:bg-[#16261F] border border-[#DCE5DF] dark:border-[#243B31] rounded-xl text-[#0F1E17] dark:text-white"
              >
                {RM_LOCK_SCOPES.map((s) => (
                  <option key={s} value={s}>
                    {RM_LOCK_SCOPE_LABELS[s]}
                  </option>
                ))}
              </select>
            </div>
            <div className="md:col-span-4">
              <label className="block text-[11px] font-semibold mb-1 text-[#0F1E17] dark:text-slate-200">
                Alasan Penutupan *
              </label>
              <input
                type="text"
                required
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="mis. Closing klaim BPJS sudah dikirim"
                className="w-full px-3 py-2 text-xs bg-white dark:bg-[#16261F] border border-[#DCE5DF] dark:border-[#243B31] rounded-xl text-[#0F1E17] dark:text-white"
              />
            </div>
            <div className="md:col-span-2 flex items-end">
              <button
                type="submit"
                disabled={busy}
                className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-[#064E3B] hover:bg-[#053D2E] dark:bg-[#15803D] dark:hover:bg-[#166534] text-white text-xs font-bold cursor-pointer disabled:opacity-50"
              >
                <Lock className="w-3.5 h-3.5" />
                Kunci
              </button>
            </div>
          </form>
        )}

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-[#DCE5DF] dark:border-[#243B31] text-[11px] font-bold uppercase tracking-wider text-[#55695E] dark:text-[#9BB2A5]">
                <th className="py-3 px-3">Periode</th>
                <th className="py-3 px-3">Cakupan</th>
                <th className="py-3 px-3">Status</th>
                <th className="py-3 px-3">Alasan &amp; Oleh</th>
                {canManage && <th className="py-3 px-3 text-right">Aksi</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EEF3F0] dark:divide-[#1D2F27]">
              {locks.length === 0 ? (
                <tr>
                  <td colSpan={canManage ? 5 : 4} className="py-10 text-center text-xs text-[#55695E] dark:text-[#9BB2A5]">
                    Belum ada periode bulan yang dikunci.
                  </td>
                </tr>
              ) : (
                locks.map((l) => (
                  <tr key={l.lockId}>
                    <td className="py-3 px-3 font-mono tabular-nums font-bold text-[#0F1E17] dark:text-white whitespace-nowrap">
                      {formatPeriodYmLabel(l.periodYm)}
                    </td>
                    <td className="py-3 px-3 text-xs text-[#55695E] dark:text-[#9BB2A5]">
                      {RM_LOCK_SCOPE_LABELS[l.moduleScope]}
                    </td>
                    <td className="py-3 px-3">
                      <span
                        className={`text-xs font-bold ${
                          l.isLocked
                            ? 'text-amber-700 dark:text-amber-300'
                            : 'text-[#15803D] dark:text-[#34D399]'
                        }`}
                      >
                        {l.isLocked ? 'Terkunci' : 'Terbuka'}
                      </span>
                    </td>
                    <td className="py-3 px-3 text-xs">
                      <p className="text-[#0F1E17] dark:text-white">{l.reason || '-'}</p>
                      <p className="text-[11px] text-[#55695E] dark:text-[#9BB2A5]">Oleh {l.lockedBy}</p>
                    </td>
                    {canManage && (
                      <td className="py-3 px-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => void onToggleLock(l.lockId, !l.isLocked)}
                            title={l.isLocked ? 'Buka Kunci' : 'Kunci Kembali'}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border border-[#DCE5DF] dark:border-[#243B31] text-xs font-semibold text-[#0F1E17] dark:text-white hover:border-[#15803D] cursor-pointer"
                          >
                            {l.isLocked ? <Unlock className="w-3.5 h-3.5" /> : <Lock className="w-3.5 h-3.5" />}
                            {l.isLocked ? 'Buka' : 'Kunci'}
                          </button>
                          <button
                            type="button"
                            onClick={() => void onDeleteLock(l.lockId)}
                            title="Hapus Aturan Kunci"
                            className="p-1.5 rounded-xl border border-[#DCE5DF] dark:border-[#243B31] text-[#55695E] hover:text-rose-600 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    )}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
