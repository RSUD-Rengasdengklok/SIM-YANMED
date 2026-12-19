import { FormEvent, useMemo, useState } from 'react';
import { BedDouble, Pencil, Plus, Search, Stethoscope, Trash2, Users, X } from 'lucide-react';
import type {
  DoctorMasterItem,
  IgdBed,
  IgdStaff,
  IgdStaffCategory,
  IgdZoneCode,
} from '../shared/types';
import {
  formatIgdStaffCategoryLabel,
  IGD_STAFF_CATEGORIES,
  IGD_ZONE_MAP,
  IGD_ZONES,
} from '../shared/igd';

interface IgdMasterPanelProps {
  beds: IgdBed[];
  staff: IgdStaff[];
  officialDoctors: DoctorMasterItem[];
  occupiedBedSet: Set<string>;
  canManage: boolean;
  onSaveBed: (isEdit: boolean, origBedNumber: string, payload: IgdBed) => Promise<void>;
  onDeleteBed: (bedNumber: string) => Promise<void>;
  onSaveStaff: (isEdit: boolean, staffId: string, payload: Partial<IgdStaff>) => Promise<void>;
  onDeleteStaff: (staffId: string) => Promise<void>;
}

export function IgdMasterPanel({
  beds,
  staff,
  officialDoctors,
  occupiedBedSet,
  canManage,
  onSaveBed,
  onDeleteBed,
  onSaveStaff,
  onDeleteStaff,
}: IgdMasterPanelProps) {
  const [section, setSection] = useState<'beds' | 'staff' | 'dpjp'>('beds');
  const [bedSearch, setBedSearch] = useState('');
  const [bedZoneFilter, setBedZoneFilter] = useState<IgdZoneCode | 'ALL'>('ALL');
  const [staffSearch, setStaffSearch] = useState('');
  const [staffCatFilter, setStaffCatFilter] = useState<IgdStaffCategory | 'ALL'>('ALL');

  const [bedModal, setBedModal] = useState<{ open: boolean; isEdit: boolean; orig: string; form: IgdBed } | null>(null);
  const [staffModal, setStaffModal] = useState<{ open: boolean; isEdit: boolean; id: string; form: Partial<IgdStaff> } | null>(null);
  const [confirmDel, setConfirmDel] = useState<{ type: 'bed' | 'staff'; id: string; label: string } | null>(null);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  const filteredBeds = useMemo(
    () =>
      beds.filter((b) => {
        if (bedZoneFilter !== 'ALL' && b.zone !== bedZoneFilter) return false;
        if (!bedSearch.trim()) return true;
        const q = bedSearch.toLowerCase();
        return b.bedNumber.toLowerCase().includes(q) || b.capacityType.toLowerCase().includes(q) || b.zoneLabel.toLowerCase().includes(q);
      }),
    [beds, bedZoneFilter, bedSearch]
  );

  const filteredStaff = useMemo(
    () =>
      staff.filter((s) => {
        if (staffCatFilter !== 'ALL' && s.category !== staffCatFilter) return false;
        if (!staffSearch.trim()) return true;
        const q = staffSearch.toLowerCase();
        return s.fullName.toLowerCase().includes(q) || s.specialtyOrUnit.toLowerCase().includes(q) || s.staffId.toLowerCase().includes(q);
      }),
    [staff, staffCatFilter, staffSearch]
  );

  const submitBed = async (e: FormEvent) => {
    e.preventDefault();
    if (!bedModal) return;
    setErr('');
    setBusy(true);
    try {
      await onSaveBed(bedModal.isEdit, bedModal.orig, {
        ...bedModal.form,
        bedNumber: bedModal.form.bedNumber.trim().toUpperCase(),
        zoneLabel: IGD_ZONE_MAP[bedModal.form.zone]?.zoneLabel || bedModal.form.zone,
      });
      setBedModal(null);
    } catch (error) {
      setErr(error instanceof Error ? error.message : 'Gagal menyimpan data bed.');
    } finally {
      setBusy(false);
    }
  };

  const submitStaff = async (e: FormEvent) => {
    e.preventDefault();
    if (!staffModal) return;
    setErr('');
    setBusy(true);
    try {
      await onSaveStaff(staffModal.isEdit, staffModal.id, staffModal.form);
      setStaffModal(null);
    } catch (error) {
      setErr(error instanceof Error ? error.message : 'Gagal menyimpan data tenaga medis.');
    } finally {
      setBusy(false);
    }
  };

  const runDelete = async () => {
    if (!confirmDel) return;
    setErr('');
    setBusy(true);
    try {
      if (confirmDel.type === 'bed') await onDeleteBed(confirmDel.id);
      else await onDeleteStaff(confirmDel.id);
      setConfirmDel(null);
    } catch (error) {
      setErr(error instanceof Error ? error.message : 'Gagal menghapus data.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Sub-navigation */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-xl border border-slate-200 bg-slate-100 p-1 dark:border-emerald-900/60 dark:bg-[#071A11]">
          <button
            type="button"
            onClick={() => setSection('beds')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-bold transition ${
              section === 'beds' ? 'bg-white text-emerald-800 shadow-xs dark:bg-emerald-800 dark:text-white' : 'text-slate-600 dark:text-emerald-200/70'
            }`}
          >
            <BedDouble className="h-3.5 w-3.5" /> Master Bed ({beds.length})
          </button>
          <button
            type="button"
            onClick={() => setSection('staff')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-bold transition ${
              section === 'staff' ? 'bg-white text-emerald-800 shadow-xs dark:bg-emerald-800 dark:text-white' : 'text-slate-600 dark:text-emerald-200/70'
            }`}
          >
            <Users className="h-3.5 w-3.5" /> Staf IGD & PONEK ({staff.length})
          </button>
          <button
            type="button"
            onClick={() => setSection('dpjp')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-bold transition ${
              section === 'dpjp' ? 'bg-white text-emerald-800 shadow-xs dark:bg-emerald-800 dark:text-white' : 'text-slate-600 dark:text-emerald-200/70'
            }`}
          >
            <Stethoscope className="h-3.5 w-3.5" /> 23 DPJP Resmi RSUD ({officialDoctors.length})
          </button>
        </div>

        {canManage && section === 'beds' && (
          <button
            type="button"
            onClick={() =>
              setBedModal({
                open: true,
                isEdit: false,
                orig: '',
                form: { bedNumber: '', zone: 'KUNING_MEDIK', zoneLabel: IGD_ZONE_MAP.KUNING_MEDIK.zoneLabel, capacityType: 'Observasi Medik' },
              })
            }
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#15803D] px-3.5 py-2 text-xs font-bold text-white hover:bg-[#166534]"
          >
            <Plus className="h-3.5 w-3.5" /> Tambah Bed
          </button>
        )}
        {canManage && section === 'staff' && (
          <button
            type="button"
            onClick={() =>
              setStaffModal({
                open: true,
                isEdit: false,
                id: '',
                form: { fullName: '', nipSip: '', category: 'PERAWAT_IGD', specialtyOrUnit: '', phone: '', schedule: 'Shift Pagi / Siang', status: 'AKTIF' },
              })
            }
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#15803D] px-3.5 py-2 text-xs font-bold text-white hover:bg-[#166534]"
          >
            <Plus className="h-3.5 w-3.5" /> Tambah Nakes
          </button>
        )}
      </div>

      {err && (
        <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-2.5 text-xs font-semibold text-rose-700 dark:text-rose-300">
          {err}
        </div>
      )}

      {/* BEDS TABLE */}
      {section === 'beds' && (
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white dark:border-emerald-900/60 dark:bg-[#0B1F16]">
          <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 px-4 py-3 dark:border-emerald-900/60">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-400" />
              <input
                value={bedSearch}
                onChange={(e) => setBedSearch(e.target.value)}
                placeholder="Cari nomor bed atau kapasitas..."
                className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pl-8 pr-3 text-xs text-slate-800 focus:border-emerald-600 focus:outline-none dark:border-emerald-900 dark:bg-[#071A11] dark:text-white"
              />
            </div>
            <select
              value={bedZoneFilter}
              onChange={(e) => setBedZoneFilter(e.target.value as IgdZoneCode | 'ALL')}
              className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700 dark:border-emerald-900 dark:bg-[#071A11] dark:text-emerald-100"
            >
              <option value="ALL">Semua Zona</option>
              {IGD_ZONES.map((z) => <option key={z.key} value={z.key}>{z.shortLabel}</option>)}
            </select>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-[11px] uppercase tracking-wide text-slate-500 dark:bg-[#071A11] dark:text-emerald-200/70">
                <tr>
                  <th className="px-4 py-2.5">Nomor Bed</th>
                  <th className="px-4 py-2.5">Zona</th>
                  <th className="px-4 py-2.5">Peruntukan / Kapasitas</th>
                  <th className="px-4 py-2.5">Status Saat Ini</th>
                  {canManage && <th className="px-4 py-2.5 text-right">Aksi</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-emerald-900/40">
                {filteredBeds.map((b) => {
                  const occ = occupiedBedSet.has(b.bedNumber.toUpperCase());
                  return (
                    <tr key={b.bedNumber}>
                      <td className="px-4 py-2.5 font-mono font-bold text-slate-900 dark:text-white">{b.bedNumber}</td>
                      <td className="px-4 py-2.5 text-slate-700 dark:text-emerald-100">{IGD_ZONE_MAP[b.zone]?.shortLabel || b.zoneLabel}</td>
                      <td className="px-4 py-2.5 text-slate-600 dark:text-emerald-200/70">{b.capacityType}</td>
                      <td className="px-4 py-2.5">
                        <span className={`font-semibold ${occ ? 'text-amber-700 dark:text-amber-300' : 'text-emerald-700 dark:text-emerald-400'}`}>
                          {occ ? 'Terisi Pasien Aktif' : 'Siap / Kosong'}
                        </span>
                      </td>
                      {canManage && (
                        <td className="px-4 py-2.5 text-right">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => setBedModal({ open: true, isEdit: true, orig: b.bedNumber, form: { ...b } })}
                              className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 dark:text-emerald-200/70 dark:hover:bg-emerald-900/40"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              disabled={occ}
                              onClick={() => setConfirmDel({ type: 'bed', id: b.bedNumber, label: `Bed ${b.bedNumber}` })}
                              className="rounded-lg p-1.5 text-rose-600 hover:bg-rose-50 disabled:opacity-30 dark:text-rose-400 dark:hover:bg-rose-950/50"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* STAFF TABLE */}
      {section === 'staff' && (
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white dark:border-emerald-900/60 dark:bg-[#0B1F16]">
          <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 px-4 py-3 dark:border-emerald-900/60">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-400" />
              <input
                value={staffSearch}
                onChange={(e) => setStaffSearch(e.target.value)}
                placeholder="Cari nama dokter jaga, perawat, atau bidan..."
                className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pl-8 pr-3 text-xs text-slate-800 focus:border-emerald-600 focus:outline-none dark:border-emerald-900 dark:bg-[#071A11] dark:text-white"
              />
            </div>
            <select
              value={staffCatFilter}
              onChange={(e) => setStaffCatFilter(e.target.value as IgdStaffCategory | 'ALL')}
              className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700 dark:border-emerald-900 dark:bg-[#071A11] dark:text-emerald-100"
            >
              <option value="ALL">Semua Kategori</option>
              {IGD_STAFF_CATEGORIES.map((c) => <option key={c.key} value={c.key}>{c.label}</option>)}
            </select>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-[11px] uppercase tracking-wide text-slate-500 dark:bg-[#071A11] dark:text-emerald-200/70">
                <tr>
                  <th className="px-4 py-2.5">ID / Nama Lengkap</th>
                  <th className="px-4 py-2.5">Kategori</th>
                  <th className="px-4 py-2.5">Unit / Tugas</th>
                  <th className="px-4 py-2.5">Jadwal & Kontak</th>
                  <th className="px-4 py-2.5">Status</th>
                  {canManage && <th className="px-4 py-2.5 text-right">Aksi</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-emerald-900/40">
                {filteredStaff.map((s) => (
                  <tr key={s.staffId}>
                    <td className="px-4 py-2.5">
                      <div className="font-bold text-slate-900 dark:text-white">{s.fullName}</div>
                      <div className="font-mono text-[11px] text-slate-500 dark:text-emerald-200/60">{s.staffId}{s.nipSip ? ` · ${s.nipSip}` : ''}</div>
                    </td>
                    <td className="px-4 py-2.5 font-semibold text-emerald-700 dark:text-emerald-300">
                      {formatIgdStaffCategoryLabel(s.category)}
                    </td>
                    <td className="px-4 py-2.5 text-slate-600 dark:text-emerald-200/70">{s.specialtyOrUnit || '-'}</td>
                    <td className="px-4 py-2.5 text-slate-600 dark:text-emerald-200/70">
                      <div>{s.schedule || '-'}</div>
                      <div className="font-mono text-[11px] text-slate-400">{s.phone || '-'}</div>
                    </td>
                    <td className="px-4 py-2.5">
                      <span className={`font-semibold ${s.status === 'AKTIF' ? 'text-emerald-700 dark:text-emerald-400' : 'text-slate-400'}`}>
                        {s.status === 'AKTIF' ? 'Aktif' : 'Cuti / Nonaktif'}
                      </span>
                    </td>
                    {canManage && (
                      <td className="px-4 py-2.5 text-right">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => setStaffModal({ open: true, isEdit: true, id: s.staffId, form: { ...s } })}
                            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 dark:text-emerald-200/70 dark:hover:bg-emerald-900/40"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDel({ type: 'staff', id: s.staffId, label: s.fullName })}
                            className="rounded-lg p-1.5 text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/50"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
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
      )}

      {/* OFFICIAL 23 DPJP READ-ONLY */}
      {section === 'dpjp' && (
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white dark:border-emerald-900/60 dark:bg-[#0B1F16]">
          <div className="border-b border-slate-200 px-4 py-3 text-xs text-slate-600 dark:border-emerald-900/60 dark:text-emerald-200/80">
            Daftar <strong>23 dokter resmi RSUD Rengasdengklok</strong> terhubung langsung ke menu <em>Data Master</em> dan dipakai otomatis pada pilihan <strong>Konsul DPJP Spesialis</strong> IGD &amp; PONEK.
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-[11px] uppercase tracking-wide text-slate-500 dark:bg-[#071A11] dark:text-emerald-200/70">
                <tr>
                  <th className="px-4 py-2.5">Kode</th>
                  <th className="px-4 py-2.5">Nama Dokter</th>
                  <th className="px-4 py-2.5">Spesialisasi</th>
                  <th className="px-4 py-2.5">Jadwal</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-emerald-900/40">
                {officialDoctors.map((doc) => (
                  <tr key={doc.id}>
                    <td className="px-4 py-2.5 font-mono text-slate-500 dark:text-emerald-200/60">{doc.id}</td>
                    <td className="px-4 py-2.5 font-bold text-slate-900 dark:text-white">{doc.nama}</td>
                    <td className="px-4 py-2.5 text-emerald-700 dark:text-emerald-300">{doc.spesialisasi}</td>
                    <td className="px-4 py-2.5 text-slate-600 dark:text-emerald-200/70">{doc.jadwal || '-'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Bed Modal */}
      {bedModal?.open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
          <form onSubmit={submitBed} className="w-full max-w-md space-y-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl dark:border-emerald-900/60 dark:bg-[#0B1F16]">
            <div className="flex items-center justify-between">
              <h4 className="text-sm font-extrabold text-slate-900 dark:text-white">{bedModal.isEdit ? 'Edit Master Bed' : 'Tambah Master Bed'}</h4>
              <button type="button" onClick={() => setBedModal(null)} className="text-slate-400 hover:text-slate-600"><X className="h-4 w-4" /></button>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-emerald-100">Nomor Bed</label>
              <input
                required
                value={bedModal.form.bedNumber}
                onChange={(e) => setBedModal({ ...bedModal, form: { ...bedModal.form, bedNumber: e.target.value } })}
                placeholder="Misal: PNK-04"
                className="w-full rounded-xl border border-slate-300 px-3 py-2 font-mono text-sm dark:border-emerald-800 dark:bg-[#071A11] dark:text-white"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-emerald-100">Zona</label>
              <select
                value={bedModal.form.zone}
                onChange={(e) => setBedModal({ ...bedModal, form: { ...bedModal.form, zone: e.target.value as IgdZoneCode } })}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm dark:border-emerald-800 dark:bg-[#071A11] dark:text-white"
              >
                {IGD_ZONES.map((z) => <option key={z.key} value={z.key}>{z.shortLabel}</option>)}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-emerald-100">Kapasitas / Peruntukan</label>
              <input
                value={bedModal.form.capacityType}
                onChange={(e) => setBedModal({ ...bedModal, form: { ...bedModal.form, capacityType: e.target.value } })}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm dark:border-emerald-800 dark:bg-[#071A11] dark:text-white"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setBedModal(null)} className="rounded-xl border border-slate-300 px-3.5 py-2 text-xs font-semibold dark:border-emerald-800 dark:text-emerald-100">Batal</button>
              <button type="submit" disabled={busy} className="rounded-xl bg-[#15803D] px-4 py-2 text-xs font-bold text-white disabled:opacity-60">Simpan</button>
            </div>
          </form>
        </div>
      )}

      {/* Staff Modal */}
      {staffModal?.open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
          <form onSubmit={submitStaff} className="w-full max-w-md space-y-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl dark:border-emerald-900/60 dark:bg-[#0B1F16]">
            <div className="flex items-center justify-between">
              <h4 className="text-sm font-extrabold text-slate-900 dark:text-white">{staffModal.isEdit ? 'Edit Tenaga Medis' : 'Tambah Tenaga Medis'}</h4>
              <button type="button" onClick={() => setStaffModal(null)} className="text-slate-400 hover:text-slate-600"><X className="h-4 w-4" /></button>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-emerald-100">Nama Lengkap *</label>
              <input
                required
                value={staffModal.form.fullName || ''}
                onChange={(e) => setStaffModal({ ...staffModal, form: { ...staffModal.form, fullName: e.target.value } })}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm dark:border-emerald-800 dark:bg-[#071A11] dark:text-white"
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-emerald-100">Kategori</label>
                <select
                  value={staffModal.form.category || 'PERAWAT_IGD'}
                  onChange={(e) => setStaffModal({ ...staffModal, form: { ...staffModal.form, category: e.target.value as IgdStaffCategory } })}
                  className="w-full rounded-xl border border-slate-300 px-2.5 py-2 text-xs dark:border-emerald-800 dark:bg-[#071A11] dark:text-white"
                >
                  {IGD_STAFF_CATEGORIES.map((c) => <option key={c.key} value={c.key}>{c.label}</option>)}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-emerald-100">Status</label>
                <select
                  value={staffModal.form.status || 'AKTIF'}
                  onChange={(e) => setStaffModal({ ...staffModal, form: { ...staffModal.form, status: e.target.value as 'AKTIF' | 'CUTI_NONAKTIF' } })}
                  className="w-full rounded-xl border border-slate-300 px-2.5 py-2 text-xs dark:border-emerald-800 dark:bg-[#071A11] dark:text-white"
                >
                  <option value="AKTIF">Aktif</option>
                  <option value="CUTI_NONAKTIF">Cuti / Nonaktif</option>
                </select>
              </div>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-emerald-100">Unit / Penugasan</label>
              <input
                value={staffModal.form.specialtyOrUnit || ''}
                onChange={(e) => setStaffModal({ ...staffModal, form: { ...staffModal.form, specialtyOrUnit: e.target.value } })}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm dark:border-emerald-800 dark:bg-[#071A11] dark:text-white"
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-emerald-100">NIP / SIP</label>
                <input
                  value={staffModal.form.nipSip || ''}
                  onChange={(e) => setStaffModal({ ...staffModal, form: { ...staffModal.form, nipSip: e.target.value } })}
                  className="w-full rounded-xl border border-slate-300 px-2.5 py-2 font-mono text-xs dark:border-emerald-800 dark:bg-[#071A11] dark:text-white"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-emerald-100">Kontak / WA</label>
                <input
                  value={staffModal.form.phone || ''}
                  onChange={(e) => setStaffModal({ ...staffModal, form: { ...staffModal.form, phone: e.target.value } })}
                  className="w-full rounded-xl border border-slate-300 px-2.5 py-2 font-mono text-xs dark:border-emerald-800 dark:bg-[#071A11] dark:text-white"
                />
              </div>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-emerald-100">Jadwal Shift</label>
              <input
                value={staffModal.form.schedule || ''}
                onChange={(e) => setStaffModal({ ...staffModal, form: { ...staffModal.form, schedule: e.target.value } })}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm dark:border-emerald-800 dark:bg-[#071A11] dark:text-white"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setStaffModal(null)} className="rounded-xl border border-slate-300 px-3.5 py-2 text-xs font-semibold dark:border-emerald-800 dark:text-emerald-100">Batal</button>
              <button type="submit" disabled={busy} className="rounded-xl bg-[#15803D] px-4 py-2 text-xs font-bold text-white disabled:opacity-60">Simpan</button>
            </div>
          </form>
        </div>
      )}

      {/* Confirm Delete Modal */}
      {confirmDel && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
          <div className="w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl dark:border-emerald-900/60 dark:bg-[#0B1F16]">
            <h4 className="text-sm font-extrabold text-slate-900 dark:text-white">Konfirmasi Hapus</h4>
            <p className="mt-2 text-xs text-slate-600 dark:text-emerald-200/80">
              Hapus permanen <strong>{confirmDel.label}</strong> dari master IGD &amp; PONEK?
            </p>
            <div className="mt-4 flex justify-end gap-2">
              <button type="button" onClick={() => setConfirmDel(null)} className="rounded-xl border border-slate-300 px-3.5 py-2 text-xs font-semibold dark:border-emerald-800 dark:text-emerald-100">Batal</button>
              <button type="button" disabled={busy} onClick={runDelete} className="rounded-xl bg-rose-600 px-4 py-2 text-xs font-bold text-white hover:bg-rose-700">Ya, Hapus</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
