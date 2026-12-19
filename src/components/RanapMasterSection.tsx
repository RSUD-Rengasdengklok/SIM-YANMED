import { FormEvent, useEffect, useMemo, useState } from 'react';
import { BedDouble, CheckCircle2, Pencil, Plus, Trash2, X } from 'lucide-react';
import type {
  MasterDataBundle,
  RanapBed,
  RanapBootstrapBundle,
  RanapClassCode,
  RanapSettings,
  RanapZoneCode,
} from '../shared/types';
import { RANAP_CLASS_ORDER, RANAP_ZONES } from '../shared/ranap';
import { apiFetch } from '../lib/api';
import { IcdMasterBrowser } from './IcdMasterBrowser';

interface RanapMasterSectionProps {
  ranap: RanapBootstrapBundle;
  master: MasterDataBundle;
  canEditSettings: boolean;
  canManageMasters: boolean;
  onUpdated: (next: RanapBootstrapBundle, message: string) => void;
  onToast: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

const CARD_CLS =
  'bg-white dark:bg-[#111D18] border border-[#DCE5DF] dark:border-[#243B31] rounded-3xl';
const INPUT_CLS =
  'w-full px-3 py-2 rounded-xl bg-[#F6F9F7] dark:bg-[#0D1713] border border-[#DCE5DF] dark:border-[#243B31] text-xs text-[#0F1E17] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#15803D]/25 focus:border-[#15803D]';
const LABEL_CLS = 'block text-[11px] font-semibold text-[#55695E] dark:text-[#9BB2A5] mb-1';

export function RanapMasterSection({
  ranap,
  master,
  canEditSettings,
  canManageMasters,
  onUpdated,
  onToast,
}: RanapMasterSectionProps) {
  const [settingsDraft, setSettingsDraft] = useState<RanapSettings>(ranap.settings);
  const [savingSettings, setSavingSettings] = useState(false);

  // Master Bed CRUD state
  const [bedZoneFilter, setBedZoneFilter] = useState<RanapZoneCode | 'ALL'>('ALL');
  const [bedModalOpen, setBedModalOpen] = useState(false);
  const [editingBed, setEditingBed] = useState<RanapBed | null>(null);
  const [bedKodeZona, setBedKodeZona] = useState<RanapZoneCode>('Z01');
  const [bedNoKamar, setBedNoKamar] = useState('');
  const [bedNoBed, setBedNoBed] = useState('');
  const [bedKelas, setBedKelas] = useState<RanapClassCode>('Kelas 3');
  const [bedCatatan, setBedCatatan] = useState('');
  const [savingBed, setSavingBed] = useState(false);
  const [deletingBed, setDeletingBed] = useState<RanapBed | null>(null);

  // Master Reference CRUD state
  const [refJaminan, setRefJaminan] = useState<string[]>(ranap.references.jaminan);
  const [refAsalMasuk, setRefAsalMasuk] = useState<string[]>(ranap.references.asalMasuk);
  const [refCaraKeluar, setRefCaraKeluar] = useState<string[]>(ranap.references.caraKeluar);
  const [newJaminan, setNewJaminan] = useState('');
  const [newAsalMasuk, setNewAsalMasuk] = useState('');
  const [newCaraKeluar, setNewCaraKeluar] = useState('');
  const [savingRefs, setSavingRefs] = useState(false);

  useEffect(() => {
    setSettingsDraft(ranap.settings);
    setRefJaminan(ranap.references.jaminan);
    setRefAsalMasuk(ranap.references.asalMasuk);
    setRefCaraKeluar(ranap.references.caraKeluar);
  }, [ranap.settings, ranap.references]);

  const filteredMasterBeds = useMemo(
    () =>
      ranap.beds.filter((b) => (bedZoneFilter === 'ALL' ? true : b.kodeZona === bedZoneFilter)),
    [ranap.beds, bedZoneFilter]
  );

  const handleSaveSettings = async (e: FormEvent) => {
    e.preventDefault();
    setSavingSettings(true);
    try {
      const res = await apiFetch<{ ranap: RanapBootstrapBundle; message: string }>(
        '/api/ranap/settings',
        {
          method: 'PUT',
          body: JSON.stringify(settingsDraft),
        }
      );
      onUpdated(res.ranap, res.message);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Gagal menyimpan target indikator.', 'error');
    } finally {
      setSavingSettings(false);
    }
  };

  const openCreateBed = () => {
    setEditingBed(null);
    setBedKodeZona(bedZoneFilter === 'ALL' ? 'Z01' : bedZoneFilter);
    setBedNoKamar('');
    setBedNoBed('');
    setBedKelas('Kelas 3');
    setBedCatatan('');
    setBedModalOpen(true);
  };

  const openEditBed = (bed: RanapBed) => {
    setEditingBed(bed);
    setBedKodeZona(bed.kodeZona);
    setBedNoKamar(bed.noKamar);
    setBedNoBed(bed.noBed);
    setBedKelas(bed.kelas);
    setBedCatatan(bed.catatanBed || '');
    setBedModalOpen(true);
  };

  const handleSubmitBed = async (e: FormEvent) => {
    e.preventDefault();
    setSavingBed(true);
    try {
      const payload = {
        kodeZona: bedKodeZona,
        noKamar: bedNoKamar.trim(),
        noBed: bedNoBed.trim(),
        kelas: bedKelas,
        catatanBed: bedCatatan.trim(),
      };
      const res = editingBed
        ? await apiFetch<{ ranap: RanapBootstrapBundle; message: string }>(
            `/api/ranap/beds/${encodeURIComponent(editingBed.id)}`,
            { method: 'PUT', body: JSON.stringify(payload) }
          )
        : await apiFetch<{ ranap: RanapBootstrapBundle; message: string }>('/api/ranap/beds', {
            method: 'POST',
            body: JSON.stringify(payload),
          });
      onUpdated(res.ranap, res.message);
      setBedModalOpen(false);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Gagal menyimpan Master Bed.', 'error');
    } finally {
      setSavingBed(false);
    }
  };

  const handleDeleteBed = async () => {
    if (!deletingBed) return;
    try {
      const res = await apiFetch<{ ranap: RanapBootstrapBundle; message: string }>(
        `/api/ranap/beds/${encodeURIComponent(deletingBed.id)}`,
        { method: 'DELETE' }
      );
      onUpdated(res.ranap, res.message);
      setDeletingBed(null);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Gagal menghapus Master Bed.', 'error');
    }
  };

  const saveReferences = async (
    nextJaminan = refJaminan,
    nextAsal = refAsalMasuk,
    nextCara = refCaraKeluar
  ) => {
    setSavingRefs(true);
    try {
      const res = await apiFetch<{ ranap: RanapBootstrapBundle; message: string }>(
        '/api/ranap/references',
        {
          method: 'PUT',
          body: JSON.stringify({
            jaminan: nextJaminan,
            asalMasuk: nextAsal,
            caraKeluar: nextCara,
          }),
        }
      );
      onUpdated(res.ranap, res.message);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Gagal menyimpan referensi Rawat Inap.', 'error');
    } finally {
      setSavingRefs(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* 1. Target Efisiensi & Mutu */}
      <form onSubmit={handleSaveSettings} className={`${CARD_CLS} p-5 space-y-4`}>
        <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[#E6EEE9] dark:border-[#1E3129]">
          <div>
            <h3 className="text-sm font-bold text-[#0F1E17] dark:text-white">
              Target Efisiensi Barber-Johnson &amp; Indikator Mutu
            </h3>
            <p className="text-xs text-[#55695E] dark:text-[#9BB2A5]">
              Standar Kemenkes RI / Depkes untuk evaluasi BOR, ALOS, TOI, BTO, NDR, GDR, dan mutu klinis
            </p>
          </div>
          {canEditSettings && (
            <button
              type="submit"
              disabled={savingSettings}
              className="px-4 py-2 rounded-xl bg-[#064E3B] dark:bg-[#15803D] hover:bg-[#053D2E] disabled:opacity-60 text-white text-xs font-bold cursor-pointer"
            >
              {savingSettings ? 'Menyimpan...' : 'Simpan Target'}
            </button>
          )}
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          {(
            [
              ['borMin', 'BOR Min (%)'],
              ['borMax', 'BOR Max (%)'],
              ['alosMin', 'ALOS Min (hr)'],
              ['alosMax', 'ALOS Max (hr)'],
              ['toiMin', 'TOI Min (hr)'],
              ['toiMax', 'TOI Max (hr)'],
              ['btoMinThn', 'BTO Min (/thn)'],
              ['btoMaxThn', 'BTO Max (/thn)'],
              ['ndrMaxPermil', 'NDR Max (‰)'],
              ['gdrMaxPermil', 'GDR Max (‰)'],
              ['targetAsesmen24J', 'Asesmen 24J (%)'],
              ['targetVisite', 'Visite <=14:00 (%)'],
              ['targetJatuh', 'Cegah Jatuh (%)'],
              ['targetIdentifikasi', 'Identifikasi (%)'],
              ['targetApsMax', 'APS Max (%)'],
              ['targetHaisMax', 'HAIs Max (%)'],
              ['targetTransferMenit', 'Transfer IGD (mnt)'],
              ['targetPulangMenit', 'Dok. Pulang (mnt)'],
            ] as const
          ).map(([key, label]) => (
            <div key={key}>
              <label className={LABEL_CLS}>{label}</label>
              <input
                type="number"
                step="0.1"
                disabled={!canEditSettings}
                value={settingsDraft[key]}
                onChange={(e) =>
                  setSettingsDraft((prev) => ({ ...prev, [key]: Number(e.target.value) }))
                }
                className={`${INPUT_CLS} font-mono tabular-nums disabled:opacity-70`}
              />
            </div>
          ))}
        </div>
      </form>

      {/* 2. CRUD Master Ruangan & Tempat Tidur */}
      <div className={`${CARD_CLS} overflow-hidden`}>
        <div className="px-5 py-4 border-b border-[#E6EEE9] dark:border-[#1E3129] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-bold text-[#0F1E17] dark:text-white flex items-center gap-2">
              <BedDouble className="w-4 h-4 text-[#15803D] dark:text-[#34D399]" />
              Master Ruangan &amp; Tempat Tidur ({filteredMasterBeds.length} / {ranap.beds.length} bed)
            </h3>
            <p className="text-xs text-[#55695E] dark:text-[#9BB2A5]">
              Tambah, ubah kelas/kamar, atau hapus slot bed kosong (bed OCCUPIED terlindungi dari penghapusan)
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={bedZoneFilter}
              onChange={(e) => setBedZoneFilter(e.target.value as RanapZoneCode | 'ALL')}
              className="px-3 py-2 rounded-xl bg-[#F6F9F7] dark:bg-[#0D1713] border border-[#DCE5DF] dark:border-[#243B31] text-xs font-semibold text-[#0F1E17] dark:text-white"
            >
              <option value="ALL">Semua 5 Zona</option>
              {RANAP_ZONES.map((z) => (
                <option key={z.kode} value={z.kode}>{z.nama}</option>
              ))}
            </select>
            {canManageMasters && (
              <button
                type="button"
                onClick={openCreateBed}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#064E3B] dark:bg-[#15803D] hover:bg-[#053D2E] text-white text-xs font-bold cursor-pointer whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5" />
                Tambah Bed
              </button>
            )}
          </div>
        </div>

        <div className="overflow-x-auto max-h-[420px]">
          <table className="w-full text-left border-collapse text-xs">
            <thead className="sticky top-0 bg-[#F7FAF8] dark:bg-[#0D1713] z-10">
              <tr className="border-b border-[#DCE5DF] dark:border-[#243B31] text-[11px] font-bold text-[#55695E] dark:text-[#9BB2A5]">
                <th className="py-2.5 px-4">Kode Bed</th>
                <th className="py-2.5 px-4">Zona</th>
                <th className="py-2.5 px-3">Kamar</th>
                <th className="py-2.5 px-3">No. Bed</th>
                <th className="py-2.5 px-3">Kelas</th>
                <th className="py-2.5 px-3">Status</th>
                {canManageMasters && <th className="py-2.5 px-4 text-right">Aksi</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EEF3F0] dark:divide-[#1D2F27]">
              {filteredMasterBeds.map((b) => (
                <tr key={b.id} className="hover:bg-[#F7FAF8] dark:hover:bg-[#15241D]">
                  <td className="py-2 px-4 font-mono text-[11px] text-[#55695E] dark:text-[#9BB2A5]">{b.kodeBed}</td>
                  <td className="py-2 px-4 font-semibold text-[#0F1E17] dark:text-white whitespace-nowrap">{b.namaZona}</td>
                  <td className="py-2 px-3 font-mono">{b.noKamar}</td>
                  <td className="py-2 px-3 font-mono font-semibold">{b.noBed}</td>
                  <td className="py-2 px-3">{b.kelas}</td>
                  <td className="py-2 px-3">
                    <span
                      className={`font-bold text-[11px] ${
                        b.statusBed === 'READY'
                          ? 'text-[#15803D] dark:text-[#34D399]'
                          : b.statusBed === 'OCCUPIED'
                            ? 'text-[#064E3B] dark:text-emerald-200'
                            : b.statusBed === 'CLEANING'
                              ? 'text-amber-700 dark:text-amber-300'
                              : 'text-rose-700 dark:text-rose-300'
                      }`}
                    >
                      {b.statusBed}
                    </span>
                  </td>
                  {canManageMasters && (
                    <td className="py-2 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          title="Edit Master Bed"
                          onClick={() => openEditBed(b)}
                          className="p-1.5 rounded-xl border border-[#DCE5DF] dark:border-[#243B31] text-[#55695E] hover:text-[#15803D] cursor-pointer"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          title={b.statusBed === 'OCCUPIED' ? 'Bed sedang terisi pasien' : 'Hapus Bed'}
                          disabled={b.statusBed === 'OCCUPIED'}
                          onClick={() => setDeletingBed(b)}
                          className="p-1.5 rounded-xl border border-[#DCE5DF] dark:border-[#243B31] text-[#55695E] hover:text-red-600 cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* 3. CRUD Master Referensi & ICD-10 Browser */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className={`${CARD_CLS} p-5 space-y-3`}>
          <h4 className="text-sm font-bold text-[#0F1E17] dark:text-white">
            Jaminan Pembiayaan ({refJaminan.length})
          </h4>
          <ul className="space-y-1.5 text-xs text-[#0F1E17] dark:text-slate-200">
            {refJaminan.map((item) => (
              <li key={item} className="flex items-center justify-between gap-2">
                <span className="flex items-center gap-2 min-w-0">
                  <CheckCircle2 className="w-3.5 h-3.5 text-[#15803D] dark:text-[#34D399] shrink-0" />
                  <span className="truncate">{item}</span>
                </span>
                {canManageMasters && refJaminan.length > 1 && (
                  <button
                    type="button"
                    disabled={savingRefs}
                    onClick={() => {
                      const next = refJaminan.filter((x) => x !== item);
                      setRefJaminan(next);
                      saveReferences(next, refAsalMasuk, refCaraKeluar);
                    }}
                    className="text-[#55695E] hover:text-red-600 cursor-pointer p-0.5"
                    aria-label={`Hapus ${item}`}
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </li>
            ))}
          </ul>
          {canManageMasters && (
            <div className="flex gap-1.5 pt-2">
              <input
                value={newJaminan}
                onChange={(e) => setNewJaminan(e.target.value)}
                placeholder="Tambah jaminan..."
                className={INPUT_CLS}
              />
              <button
                type="button"
                disabled={savingRefs || !newJaminan.trim()}
                onClick={() => {
                  const val = newJaminan.trim();
                  if (!val || refJaminan.includes(val)) return;
                  const next = [...refJaminan, val];
                  setRefJaminan(next);
                  setNewJaminan('');
                  saveReferences(next, refAsalMasuk, refCaraKeluar);
                }}
                className="px-3 py-2 rounded-xl bg-[#064E3B] dark:bg-[#15803D] text-white text-xs font-bold cursor-pointer disabled:opacity-50"
              >
                +
              </button>
            </div>
          )}
          <p className="text-[11px] text-[#55695E] dark:text-[#9BB2A5] pt-2 border-t border-[#E6EEE9] dark:border-[#1E3129]">
            Daftar DPJP terhubung langsung ke <strong>{master.dokterList.length} dokter resmi</strong> RSUD Rengasdengklok.
          </p>
        </div>

        <div className={`${CARD_CLS} p-5 space-y-3`}>
          <h4 className="text-sm font-bold text-[#0F1E17] dark:text-white">
            Asal Masuk ({refAsalMasuk.length}) &amp; Cara Keluar ({refCaraKeluar.length})
          </h4>
          <div className="space-y-1.5">
            <p className="text-[11px] font-bold text-[#55695E] dark:text-[#9BB2A5]">Asal Masuk</p>
            <ul className="space-y-1 text-xs text-[#0F1E17] dark:text-slate-200">
              {refAsalMasuk.map((a) => (
                <li key={a} className="flex items-center justify-between gap-2">
                  <span>• {a}</span>
                  {canManageMasters && refAsalMasuk.length > 1 && (
                    <button
                      type="button"
                      disabled={savingRefs}
                      onClick={() => {
                        const next = refAsalMasuk.filter((x) => x !== a);
                        setRefAsalMasuk(next);
                        saveReferences(refJaminan, next, refCaraKeluar);
                      }}
                      className="text-[#55695E] hover:text-red-600 cursor-pointer p-0.5"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  )}
                </li>
              ))}
            </ul>
            {canManageMasters && (
              <div className="flex gap-1.5 pt-1">
                <input
                  value={newAsalMasuk}
                  onChange={(e) => setNewAsalMasuk(e.target.value)}
                  placeholder="Tambah asal masuk..."
                  className={INPUT_CLS}
                />
                <button
                  type="button"
                  disabled={savingRefs || !newAsalMasuk.trim()}
                  onClick={() => {
                    const val = newAsalMasuk.trim();
                    if (!val || refAsalMasuk.includes(val)) return;
                    const next = [...refAsalMasuk, val];
                    setRefAsalMasuk(next);
                    setNewAsalMasuk('');
                    saveReferences(refJaminan, next, refCaraKeluar);
                  }}
                  className="px-3 py-2 rounded-xl bg-[#064E3B] dark:bg-[#15803D] text-white text-xs font-bold cursor-pointer disabled:opacity-50"
                >
                  +
                </button>
              </div>
            )}
          </div>

          <div className="pt-2 border-t border-[#E6EEE9] dark:border-[#1E3129] space-y-1.5">
            <p className="text-[11px] font-bold text-[#55695E] dark:text-[#9BB2A5]">Cara Keluar</p>
            <ul className="space-y-1 text-xs text-[#0F1E17] dark:text-slate-200">
              {refCaraKeluar.map((c) => (
                <li key={c} className="flex items-center justify-between gap-2">
                  <span>• {c}</span>
                  {canManageMasters && refCaraKeluar.length > 1 && (
                    <button
                      type="button"
                      disabled={savingRefs}
                      onClick={() => {
                        const next = refCaraKeluar.filter((x) => x !== c);
                        setRefCaraKeluar(next);
                        saveReferences(refJaminan, refAsalMasuk, next);
                      }}
                      className="text-[#55695E] hover:text-red-600 cursor-pointer p-0.5"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  )}
                </li>
              ))}
            </ul>
            {canManageMasters && (
              <div className="flex gap-1.5 pt-1">
                <input
                  value={newCaraKeluar}
                  onChange={(e) => setNewCaraKeluar(e.target.value)}
                  placeholder="Tambah cara keluar..."
                  className={INPUT_CLS}
                />
                <button
                  type="button"
                  disabled={savingRefs || !newCaraKeluar.trim()}
                  onClick={() => {
                    const val = newCaraKeluar.trim();
                    if (!val || refCaraKeluar.includes(val)) return;
                    const next = [...refCaraKeluar, val];
                    setRefCaraKeluar(next);
                    setNewCaraKeluar('');
                    saveReferences(refJaminan, refAsalMasuk, next);
                  }}
                  className="px-3 py-2 rounded-xl bg-[#064E3B] dark:bg-[#15803D] text-white text-xs font-bold cursor-pointer disabled:opacity-50"
                >
                  +
                </button>
              </div>
            )}
          </div>
        </div>

        <div className={`${CARD_CLS} p-5`}>
          <IcdMasterBrowser defaultKind="icd10" compact onToast={onToast} />
        </div>
      </div>

      {/* Add/Edit Bed Modal */}
      {bedModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={handleSubmitBed}
            className="bg-white dark:bg-[#111D18] border border-[#DCE5DF] dark:border-[#243B31] rounded-3xl w-full max-w-md shadow-2xl"
          >
            <div className="px-6 py-4 border-b border-[#E6EEE9] dark:border-[#1E3129] flex items-center justify-between">
              <h3 className="text-base font-bold text-[#0F1E17] dark:text-white">
                {editingBed ? `Edit Bed · ${editingBed.kodeBed}` : 'Tambah Master Bed Baru'}
              </h3>
              <button type="button" onClick={() => setBedModalOpen(false)} className="p-1.5 text-[#55695E] cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-6 space-y-3.5">
              <div>
                <label className={LABEL_CLS}>Zona Rawat Inap</label>
                <select
                  value={bedKodeZona}
                  onChange={(e) => setBedKodeZona(e.target.value as RanapZoneCode)}
                  className={INPUT_CLS}
                >
                  {RANAP_ZONES.map((z) => (
                    <option key={z.kode} value={z.kode}>{z.nama} ({z.lantai})</option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className={LABEL_CLS}>Nomor Kamar *</label>
                  <input required value={bedNoKamar} onChange={(e) => setBedNoKamar(e.target.value)} placeholder="Contoh: R.205" className={INPUT_CLS} />
                </div>
                <div>
                  <label className={LABEL_CLS}>Nomor Bed *</label>
                  <input required value={bedNoBed} onChange={(e) => setBedNoBed(e.target.value)} placeholder="Contoh: Bed 1" className={INPUT_CLS} />
                </div>
              </div>
              <div>
                <label className={LABEL_CLS}>Kelas Perawatan</label>
                <select value={bedKelas} onChange={(e) => setBedKelas(e.target.value as RanapClassCode)} className={INPUT_CLS}>
                  {RANAP_CLASS_ORDER.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className={LABEL_CLS}>Catatan Bed (Opsional)</label>
                <input value={bedCatatan} onChange={(e) => setBedCatatan(e.target.value)} placeholder="Keterangan fasilitas bed..." className={INPUT_CLS} />
              </div>
            </div>
            <div className="px-6 py-4 border-t border-[#E6EEE9] dark:border-[#1E3129] flex justify-end gap-2">
              <button type="button" onClick={() => setBedModalOpen(false)} className="px-4 py-2 rounded-xl border border-[#DCE5DF] dark:border-[#243B31] text-xs font-semibold cursor-pointer">
                Batal
              </button>
              <button type="submit" disabled={savingBed} className="px-5 py-2 rounded-xl bg-[#064E3B] dark:bg-[#15803D] text-white text-xs font-bold cursor-pointer disabled:opacity-60">
                {savingBed ? 'Menyimpan...' : editingBed ? 'Simpan Perubahan' : 'Tambah Bed'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Delete Bed Confirmation */}
      {deletingBed && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-[#111D18] border border-[#DCE5DF] dark:border-[#243B31] rounded-3xl w-full max-w-sm p-6 space-y-4 shadow-xl">
            <h3 className="text-base font-bold text-[#0F1E17] dark:text-white">Konfirmasi Hapus Bed</h3>
            <p className="text-xs text-[#55695E] dark:text-[#9BB2A5] leading-relaxed">
              Hapus <strong className="text-[#0F1E17] dark:text-white">{deletingBed.namaZona} · {deletingBed.noKamar} {deletingBed.noBed}</strong> dari Master Tempat Tidur?
            </p>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setDeletingBed(null)} className="px-4 py-2 rounded-xl border border-[#DCE5DF] dark:border-[#243B31] text-xs font-semibold cursor-pointer">
                Batal
              </button>
              <button type="button" onClick={handleDeleteBed} className="px-4 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-semibold cursor-pointer">
                Ya, Hapus
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
