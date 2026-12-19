import { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { ServiceRecord } from '../shared/types';
import { calculateWaitDuration } from '../shared/dateUtils';
import { apiFetch } from '../lib/api';
import { Time24Input } from './Time24Input';

interface VerifyModalProps {
  record: ServiceRecord | null;
  onClose: () => void;
  onUpdated: (rec: ServiceRecord) => void;
  onToast: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

export function VerifyModal({ record, onClose, onUpdated, onToast }: VerifyModalProps) {
  const [waktu, setWaktu] = useState('09:00');
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!record) return;
    const now = new Date();
    setWaktu(`${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`);
    setNote(record.nilaiTambahan || '');
  }, [record]);

  if (!record) return null;

  const previewDuration = calculateWaitDuration(record.waktuDaftar, waktu);
  const handleSave = async () => {
    if (!waktu) {
      onToast('Pilih waktu selesai / ekspertise (24 jam WIB).', 'error');
      return;
    }
    setSaving(true);
    try {
      const res = await apiFetch<{ record: ServiceRecord }>(`/api/records/${record.id}/verify`, {
        method: 'PATCH',
        body: JSON.stringify({ waktuEkspertise: waktu, nilaiTambahan: note }),
      });
      onUpdated(res.record);
      onClose();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Gagal menyimpan verifikasi.', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white dark:bg-[#111D18] border border-[#DCE5DF] dark:border-[#243B31] rounded-3xl w-full max-w-md p-6 space-y-4 shadow-xl">
        <div className="flex items-center justify-between">
          <h3 className="text-base font-bold text-[#0F1E17] dark:text-white">
            {record.unitCode === 'RAD' ? 'Input Waktu Ekspertise' : 'Verifikasi Hasil Layanan'}
          </h3>
          <button type="button" onClick={onClose} className="text-slate-400 hover:text-slate-700 dark:hover:text-white">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="rounded-2xl bg-[#F3F6F4] dark:bg-[#16261F] p-4 text-xs space-y-1">
          <div className="font-bold text-[#0F1E17] dark:text-white">
            {record.namaPasien} · <span className="font-mono">{record.noRm}</span>
          </div>
          <div className="text-slate-600 dark:text-slate-300">{record.jenisPemeriksaan}</div>
          <div className="font-mono text-slate-500">
            Daftar: {record.waktuDaftar} WIB · Selesai Foto/Tindakan: {record.waktuFotoSelesai} WIB
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold mb-1.5">
            Waktu Hasil Selesai (Mendukung Lintas Tengah Malam SIF 3)
          </label>
          <Time24Input value={waktu} onChange={setWaktu} />
          {previewDuration !== null && (
            <div className="text-xs text-slate-500 dark:text-slate-400 mt-1.5 font-mono">
              Estimasi durasi total: <strong className="text-[#15803D] dark:text-emerald-400">{previewDuration} menit</strong>
            </div>
          )}
        </div>

        <div>
          <label className="block text-xs font-semibold mb-1">Ringkasan / Catatan Hasil (Opsional)</label>
          <input
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Contoh: Hasil sudah dilaporkan ke DPJP"
            className="w-full px-3.5 py-2 text-sm bg-[#F3F6F4] dark:bg-[#16261F] border border-[#DCE5DF] dark:border-[#243B31] rounded-xl"
          />
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-semibold border border-[#DCE5DF] dark:border-[#243B31] rounded-xl"
          >
            Batal
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={handleSave}
            className="px-5 py-2 text-xs font-semibold text-white bg-[#15803D] hover:bg-[#166534] disabled:opacity-60 rounded-xl"
          >
            {saving ? 'Menyimpan...' : 'Simpan Verifikasi'}
          </button>
        </div>
      </div>
    </div>
  );
}
