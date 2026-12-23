import { useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import type {
  IbsKamarOk,
  IbsRefCategory,
  IbsRefItem,
  IbsTindakanMaster,
} from '../shared/ibs';

interface IbsMasterPanelProps {
  kamarOk: IbsKamarOk[];
  tindakan: IbsTindakanMaster[];
  referensi: IbsRefItem[];
  canManage: boolean;
  onToggleRoomAktif: (kodeOk: string, aktif: boolean) => Promise<void>;
  onAddRoom: (room: IbsKamarOk) => Promise<void>;
  onDeleteRoom: (kodeOk: string) => Promise<void>;
  onSaveTindakan: (item: IbsTindakanMaster) => Promise<void>;
  onDeleteTindakan: (kode: string) => Promise<void>;
  onSaveReferensi: (item: IbsRefItem) => Promise<void>;
  onDeleteReferensi: (id: string) => Promise<void>;
}

type MTab = 'KAMAR_OK' | 'TINDAKAN' | IbsRefCategory;

const MASTER_TABS: Array<{ key: MTab; label: string }> = [
  { key: 'KAMAR_OK', label: 'Kamar OK' },
  { key: 'TINDAKAN', label: '25 Tindakan ICD-10' },
  { key: 'DOKTER_OPERATOR', label: 'Dokter Operator' },
  { key: 'DOKTER_ANESTESI', label: 'Dokter Anestesi' },
  { key: 'DOKTER_ANAK', label: 'Dokter Anak' },
  { key: 'SDM_IBS', label: '10 SDM IBS' },
  { key: 'CARA_BAYAR', label: 'Cara Bayar' },
  { key: 'ALASAN_TUNDA_BATAL', label: 'Alasan Tunda/Batal' },
  { key: 'RUANGAN_ASAL', label: 'Asal Pasien' },
  { key: 'TUJUAN_PASCA_OP', label: 'Cara Keluar' },
];

export function IbsMasterPanel({
  kamarOk,
  tindakan,
  referensi,
  canManage,
  onToggleRoomAktif,
  onAddRoom,
  onDeleteRoom,
  onSaveTindakan,
  onDeleteTindakan,
  onSaveReferensi,
  onDeleteReferensi,
}: IbsMasterPanelProps) {
  const [mtab, setMtab] = useState<MTab>('KAMAR_OK');
  const [confirmDelete, setConfirmDelete] = useState<{ label: string; run: () => Promise<void> } | null>(null);

  const [newRoom, setNewRoom] = useState({ kodeOk: '', namaOk: '', tipeLayanan: '' });
  const [newTindakan, setNewTindakan] = useState<IbsTindakanMaster>({
    kodeTindakan: '',
    namaTindakan: '',
    ksmSmf: 'Bedah Umum',
    defaultGolongan: 'Operasi Sedang',
    defaultLuka: 'Operasi Bersih',
    defaultIcd10: '',
    defaultDiagnosis: '',
  });
  const [newRef, setNewRef] = useState({ kode: '', nilai: '', subInfo: '' });

  const inputCls =
    'w-full rounded-lg border border-[#DCE7DF] dark:border-[#1E3129] bg-white dark:bg-[#0B1410] px-2.5 py-1.5 text-xs text-[#0F1E17] dark:text-white';

  const currentRefs =
    mtab !== 'KAMAR_OK' && mtab !== 'TINDAKAN'
      ? referensi.filter((r) => r.kategori === mtab)
      : [];

  return (
    <div className="rounded-2xl bg-white dark:bg-[#111D18] border border-[#DCE7DF] dark:border-[#1E3129] p-5 space-y-5">
      <div className="flex flex-wrap gap-1.5 pb-3 border-b border-[#DCE7DF] dark:border-[#1E3129]">
        {MASTER_TABS.map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => setMtab(t.key)}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer ${
              mtab === t.key
                ? 'bg-[#15803D] text-white'
                : 'bg-[#F0F6F2] dark:bg-[#172820] text-[#55695E] dark:text-[#9BB2A5]'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* KAMAR OK + OK-3 Expansion Toggle */}
      {mtab === 'KAMAR_OK' && (
        <div className="space-y-4">
          {canManage && (
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (!newRoom.kodeOk.trim() || !newRoom.namaOk.trim()) return;
                await onAddRoom({
                  kodeOk: newRoom.kodeOk.trim().toUpperCase(),
                  namaOk: newRoom.namaOk.trim(),
                  tipeLayanan: newRoom.tipeLayanan.trim() || 'Umum / Spesialistik',
                  aktif: true,
                  statusSaatIni: 'READY',
                  idOperasiAktif: '',
                  catatan: '',
                });
                setNewRoom({ kodeOk: '', namaOk: '', tipeLayanan: '' });
              }}
              className="grid grid-cols-1 sm:grid-cols-4 gap-2.5 pb-3 border-b border-[#EDF3EE] dark:border-[#192A22]"
            >
              <input className={inputCls} placeholder="Kode (mis. OK-4)" value={newRoom.kodeOk} onChange={(e) => setNewRoom({ ...newRoom, kodeOk: e.target.value })} />
              <input className={inputCls} placeholder="Nama Kamar OK" value={newRoom.namaOk} onChange={(e) => setNewRoom({ ...newRoom, namaOk: e.target.value })} />
              <input className={inputCls} placeholder="Tipe Layanan" value={newRoom.tipeLayanan} onChange={(e) => setNewRoom({ ...newRoom, tipeLayanan: e.target.value })} />
              <button type="submit" className="inline-flex items-center justify-center gap-1 rounded-lg bg-[#15803D] text-white text-xs font-semibold py-2 cursor-pointer">
                <Plus className="w-3.5 h-3.5" /> Tambah Kamar
              </button>
            </form>
          )}
          <div className="divide-y divide-[#EDF3EE] dark:divide-[#192A22]">
            {kamarOk.map((r) => (
              <div key={r.kodeOk} className="py-3 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="font-bold text-sm text-[#0F1E17] dark:text-white">
                    <span className="font-mono">{r.kodeOk}</span> — {r.namaOk}
                  </div>
                  <div className="text-xs text-[#55695E] dark:text-[#9BB2A5]">
                    {r.tipeLayanan} · {r.catatan || r.statusSaatIni}
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    disabled={!canManage}
                    onClick={() => onToggleRoomAktif(r.kodeOk, !r.aktif)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                      r.aktif
                        ? 'bg-emerald-50 text-[#15803D] border border-emerald-200 dark:bg-emerald-950/50 dark:text-[#34D399] dark:border-emerald-900'
                        : 'bg-slate-100 text-slate-600 border border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700'
                    }`}
                  >
                    {r.aktif ? 'Aktif' : 'Non-Aktif (Ekspansi)'}
                  </button>
                  {canManage && r.kodeOk !== 'OK-1' && r.kodeOk !== 'OK-2' && (
                    <button
                      type="button"
                      onClick={() => setConfirmDelete({ label: r.kodeOk, run: () => onDeleteRoom(r.kodeOk) })}
                      className="p-1.5 text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 25 TINDAKAN ICD-10 */}
      {mtab === 'TINDAKAN' && (
        <div className="space-y-4">
          {canManage && (
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (!newTindakan.kodeTindakan.trim() || !newTindakan.namaTindakan.trim()) return;
                await onSaveTindakan(newTindakan);
                setNewTindakan({
                  kodeTindakan: '',
                  namaTindakan: '',
                  ksmSmf: 'Bedah Umum',
                  defaultGolongan: 'Operasi Sedang',
                  defaultLuka: 'Operasi Bersih',
                  defaultIcd10: '',
                  defaultDiagnosis: '',
                });
              }}
              className="grid grid-cols-1 sm:grid-cols-6 gap-2 pb-3 border-b border-[#EDF3EE] dark:border-[#192A22]"
            >
              <input className={inputCls} placeholder="Kode (TND-026)" value={newTindakan.kodeTindakan} onChange={(e) => setNewTindakan({ ...newTindakan, kodeTindakan: e.target.value })} />
              <input className={`${inputCls} sm:col-span-2`} placeholder="Nama Tindakan" value={newTindakan.namaTindakan} onChange={(e) => setNewTindakan({ ...newTindakan, namaTindakan: e.target.value })} />
              <input className={inputCls} placeholder="ICD-10 (O82)" value={newTindakan.defaultIcd10} onChange={(e) => setNewTindakan({ ...newTindakan, defaultIcd10: e.target.value })} />
              <input className={inputCls} placeholder="KSM/SMF" value={newTindakan.ksmSmf} onChange={(e) => setNewTindakan({ ...newTindakan, ksmSmf: e.target.value })} />
              <button type="submit" className="inline-flex items-center justify-center gap-1 rounded-lg bg-[#15803D] text-white text-xs font-semibold py-2 cursor-pointer">
                <Plus className="w-3.5 h-3.5" /> Tambah
              </button>
            </form>
          )}
          <div className="overflow-x-auto max-h-[420px]">
            <table className="w-full text-xs border-collapse">
              <thead className="sticky top-0 bg-white dark:bg-[#111D18]">
                <tr className="border-b border-[#DCE7DF] dark:border-[#1E3129] text-left text-[#55695E] dark:text-[#9BB2A5]">
                  <th className="py-2 pr-2 font-semibold">Kode</th>
                  <th className="py-2 pr-3 font-semibold">Nama Tindakan</th>
                  <th className="py-2 px-2 font-semibold">KSM</th>
                  <th className="py-2 px-2 font-semibold">Gol / Luka</th>
                  <th className="py-2 px-2 font-semibold">ICD-10</th>
                  {canManage && <th className="py-2 pl-2 text-right font-semibold">Hapus</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EDF3EE] dark:divide-[#192A22]">
                {tindakan.map((t) => (
                  <tr key={t.kodeTindakan}>
                    <td className="py-2 pr-2 font-mono text-[#55695E] dark:text-[#9BB2A5] whitespace-nowrap">{t.kodeTindakan}</td>
                    <td className="py-2 pr-3 font-medium text-[#0F1E17] dark:text-white">{t.namaTindakan}</td>
                    <td className="py-2 px-2 whitespace-nowrap">{t.ksmSmf}</td>
                    <td className="py-2 px-2 whitespace-nowrap text-[#55695E] dark:text-[#9BB2A5]">{t.defaultGolongan} · {t.defaultLuka}</td>
                    <td className="py-2 px-2 font-mono font-bold text-[#15803D] dark:text-[#34D399]">{t.defaultIcd10}</td>
                    {canManage && (
                      <td className="py-2 pl-2 text-right">
                        <button
                          type="button"
                          onClick={() => setConfirmDelete({ label: t.namaTindakan, run: () => onDeleteTindakan(t.kodeTindakan) })}
                          className="p-1 text-rose-600 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* REFERENSI (Dokter, 10 SDM, Cara Bayar, Alasan, Asal, Cara Keluar) */}
      {mtab !== 'KAMAR_OK' && mtab !== 'TINDAKAN' && (
        <div className="space-y-4">
          {canManage && (
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (!newRef.nilai.trim()) return;
                await onSaveReferensi({
                  id: `ref-${Date.now()}`,
                  kategori: mtab,
                  kode: newRef.kode.trim() || `${mtab.slice(0, 3)}-${String(Date.now()).slice(-3)}`,
                  nilai: newRef.nilai.trim(),
                  subInfo: newRef.subInfo.trim(),
                });
                setNewRef({ kode: '', nilai: '', subInfo: '' });
              }}
              className="grid grid-cols-1 sm:grid-cols-4 gap-2 pb-3 border-b border-[#EDF3EE] dark:border-[#192A22]"
            >
              <input className={inputCls} placeholder="Kode (opsional)" value={newRef.kode} onChange={(e) => setNewRef({ ...newRef, kode: e.target.value })} />
              <input className={inputCls} placeholder="Nama / Nilai" value={newRef.nilai} onChange={(e) => setNewRef({ ...newRef, nilai: e.target.value })} />
              <input className={inputCls} placeholder="Keterangan / Spesialisasi" value={newRef.subInfo} onChange={(e) => setNewRef({ ...newRef, subInfo: e.target.value })} />
              <button type="submit" className="inline-flex items-center justify-center gap-1 rounded-lg bg-[#15803D] text-white text-xs font-semibold py-2 cursor-pointer">
                <Plus className="w-3.5 h-3.5" /> Tambah
              </button>
            </form>
          )}
          <div className="divide-y divide-[#EDF3EE] dark:divide-[#192A22]">
            {currentRefs.map((r) => (
              <div key={r.id} className="py-2.5 flex items-center justify-between gap-3 text-xs">
                <div>
                  <span className="font-mono text-[#55695E] dark:text-[#9BB2A5] mr-2">{r.kode}</span>
                  <span className="font-semibold text-[#0F1E17] dark:text-white">{r.nilai}</span>
                  {r.subInfo && <span className="text-[#55695E] dark:text-[#9BB2A5]"> · {r.subInfo}</span>}
                </div>
                {canManage && (
                  <button
                    type="button"
                    onClick={() => setConfirmDelete({ label: r.nilai, run: () => onDeleteReferensi(r.id) })}
                    className="p-1 text-rose-600 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* In-App Delete Confirm */}
      {confirmDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-sm rounded-2xl bg-white dark:bg-[#111D18] border border-[#DCE7DF] dark:border-[#1E3129] p-5 space-y-4 shadow-2xl">
            <h4 className="text-sm font-bold text-[#0F1E17] dark:text-white">Hapus Data Master?</h4>
            <p className="text-xs text-[#55695E] dark:text-[#9BB2A5]">
              Item <strong>{confirmDelete.label}</strong> akan dihapus dari master data IBS.
            </p>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setConfirmDelete(null)} className="px-3 py-1.5 rounded-lg border border-[#DCE7DF] dark:border-[#1E3129] text-xs cursor-pointer">
                Batal
              </button>
              <button
                type="button"
                onClick={async () => {
                  await confirmDelete.run();
                  setConfirmDelete(null);
                }}
                className="px-3.5 py-1.5 rounded-lg bg-rose-600 text-white text-xs font-semibold cursor-pointer"
              >
                Hapus
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
