import { FormEvent, useMemo, useState } from 'react';
import { Plus, Save, Trash2 } from 'lucide-react';
import { MasterDataBundle, QualityTargets, UnitCode } from '../shared/types';
import { HOSPITAL_UNITS, UNIT_MAP } from '../shared/unitsData';
import { apiFetch } from '../lib/api';
import { IcdMasterBrowser } from './IcdMasterBrowser';

import { MODULE_SUB_TABS } from '../shared/moduleNav';
import { EmptySubTabsState, SubTabKeepAlive } from './OpenSubTabsBar';

interface MasterDataViewProps {
  master: MasterDataBundle;
  targets: QualityTargets;
  onMasterUpdated: (m: MasterDataBundle) => void;
  onTargetsUpdated: (t: QualityTargets) => void;
  onToast: (msg: string, type?: 'success' | 'error' | 'info') => void;
  externalActiveSubTab?: string | null;
  externalOpenSubTabs?: string[];
  onExternalSubTabChange?: (tab: string) => void;
}

type MasterTab = 'doctor' | 'staff' | 'exam' | 'modality' | 'icd' | 'targets';

export function MasterDataView({
  master,
  targets,
  onMasterUpdated,
  onTargetsUpdated,
  onToast,
  externalActiveSubTab,
  externalOpenSubTabs,
  onExternalSubTabChange,
}: MasterDataViewProps) {
  const [localTab, setLocalTab] = useState<MasterTab>('doctor');
  const isSubTabControlled =
    externalOpenSubTabs !== undefined && onExternalSubTabChange !== undefined;
  const tab = (
    isSubTabControlled ? (externalActiveSubTab ?? null) : localTab
  ) as MasterTab | null;
  const openTabs = isSubTabControlled ? externalOpenSubTabs : [localTab];
  const setTab = (next: MasterTab) => {
    if (isSubTabControlled) onExternalSubTabChange(next);
    else setLocalTab(next);
  };
  const [unitFilter, setUnitFilter] = useState<UnitCode | 'ALL'>('RAD');
  const [search, setSearch] = useState('');

  // Inline add forms
  const [docNama, setDocNama] = useState('');
  const [docNip, setDocNip] = useState('');
  const [docSpec, setDocSpec] = useState('SMF Radiologi');

  const [staffNama, setStaffNama] = useState('');
  const [staffJabatan, setStaffJabatan] = useState('Radiografer');
  const [staffUnit, setStaffUnit] = useState<UnitCode>('RAD');

  const [examNama, setExamNama] = useState('');
  const [examUnit, setExamUnit] = useState<UnitCode>('RAD');
  const [examMod, setExamMod] = useState('CR / DR');
  const [examThorax, setExamThorax] = useState(false);

  const [modNama, setModNama] = useState('');
  const [modRuang, setModRuang] = useState('Ruang Pemeriksaan 1');
  const [modUnit, setModUnit] = useState<UnitCode>('RAD');

  const [thoraxMaxMinutes, setThoraxMaxMinutes] = useState(targets.thoraxMaxMinutes);
  const [thoraxTargetPercent, setThoraxTargetPercent] = useState(targets.thoraxTargetPercent);
  const [rejectMaxPercent, setRejectMaxPercent] = useState(targets.rejectMaxPercent);
  const [targetUnitCode, setTargetUnitCode] = useState<UnitCode>('LAB');
  const [unitSlaMax, setUnitSlaMax] = useState(targets.byUnit.LAB?.slaMaxMinutes ?? 120);
  const [unitTargetPct, setUnitTargetPct] = useState(targets.byUnit.LAB?.targetPercent ?? 85);

  const q = search.trim().toLowerCase();

  const filteredDoctors = useMemo(
    () => master.dokterList.filter((d) => !q || d.nama.toLowerCase().includes(q) || d.spesialisasi.toLowerCase().includes(q)),
    [master.dokterList, q]
  );

  const filteredStaff = useMemo(
    () =>
      master.staffList.filter(
        (s) =>
          (unitFilter === 'ALL' || s.unitCode === unitFilter) &&
          (!q || s.nama.toLowerCase().includes(q) || s.jabatan.toLowerCase().includes(q))
      ),
    [master.staffList, unitFilter, q]
  );

  const filteredExams = useMemo(
    () =>
      master.pemeriksaan.filter(
        (e) =>
          (unitFilter === 'ALL' || e.unitCode === unitFilter) &&
          (!q || e.nama.toLowerCase().includes(q) || e.modalitas.toLowerCase().includes(q))
      ),
    [master.pemeriksaan, unitFilter, q]
  );

  const filteredMods = useMemo(
    () =>
      master.modalitasList.filter(
        (m) =>
          (unitFilter === 'ALL' || m.unitCode === unitFilter) &&
          (!q || m.nama.toLowerCase().includes(q) || m.ruangan.toLowerCase().includes(q))
      ),
    [master.modalitasList, unitFilter, q]
  );

  const handleAdd = async (kind: 'doctor' | 'staff' | 'exam' | 'modality', payload: Record<string, unknown>, reset: () => void) => {
    try {
      const res = await apiFetch<{ master: MasterDataBundle }>(`/api/masters/${kind}`, {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      onMasterUpdated(res.master);
      reset();
      onToast('Data master berhasil ditambahkan & dicatat di audit log.', 'success');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Gagal menyimpan data master.', 'error');
    }
  };

  const handleDelete = async (kind: 'doctor' | 'staff' | 'exam' | 'modality', id: string) => {
    try {
      const res = await apiFetch<{ master: MasterDataBundle }>(`/api/masters/${kind}/${encodeURIComponent(id)}`, {
        method: 'DELETE',
      });
      onMasterUpdated(res.master);
      onToast('Data master dihapus.', 'info');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Gagal menghapus data master.', 'error');
    }
  };

  const handleSaveTargets = async (e: FormEvent) => {
    e.preventDefault();
    try {
      const res = await apiFetch<{ targets: QualityTargets }>('/api/targets', {
        method: 'PUT',
        body: JSON.stringify({
          thoraxMaxMinutes,
          thoraxTargetPercent,
          rejectMaxPercent,
          unitCode: targetUnitCode,
          slaMaxMinutes: unitSlaMax,
          targetPercent: unitTargetPct,
        }),
      });
      onTargetsUpdated(res.targets);
      onToast('Parameter target mutu & SLA berhasil diperbarui.', 'success');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Gagal memperbarui target mutu.', 'error');
    }
  };

  return (
    <div className="space-y-5">
      <div className="bg-white dark:bg-[#111D18] border border-[#DCE5DF] dark:border-[#243B31] rounded-3xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-bold text-[#0F1E17] dark:text-white">Master Data &amp; Target Mutu</h2>
          <p className="text-sm text-[#55695E] dark:text-[#9BB2A5] mt-0.5">
            {master.dokterList.length} DPJP · {master.staffList.length} petugas · {master.pemeriksaan.length} katalog tindakan
          </p>
        </div>

        {!isSubTabControlled && (
          <div className="flex flex-wrap items-center gap-1.5 bg-[#F3F6F4] dark:bg-[#0B1410] p-1 rounded-2xl border border-[#DCE5DF] dark:border-[#243B31]">
            {(
              [
                ['doctor', 'Dokter DPJP'],
                ['staff', 'Petugas Unit'],
                ['exam', 'Tindakan'],
                ['modality', 'Modalitas'],
                ['icd', 'Kamus ICD'],
                ['targets', 'Target SLA'],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setTab(key)}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0 ${
                  tab === key
                    ? 'bg-white dark:bg-[#182922] text-[#15803D] dark:text-[#34D399] shadow-xs'
                    : 'text-[#55695E] dark:text-[#9BB2A5]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        )}
      </div>

      {isSubTabControlled && openTabs.length === 0 && (
        <EmptySubTabsState
          moduleName="Master Data"
          tabs={MODULE_SUB_TABS.master}
          onOpen={(k) => setTab(k as MasterTab)}
        />
      )}

      {tab && tab !== 'targets' && tab !== 'icd' && (
        <div className="flex flex-wrap items-center gap-3">
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari nama, spesialisasi, atau modalitas..."
            className="flex-1 min-w-[220px] px-4 py-2.5 rounded-2xl bg-white dark:bg-[#111D18] border border-[#DCE5DF] dark:border-[#243B31] text-sm text-[#0F1E17] dark:text-white"
          />
          {tab !== 'doctor' && (
            <select
              value={unitFilter}
              onChange={(e) => setUnitFilter(e.target.value as UnitCode | 'ALL')}
              className="px-3.5 py-2.5 rounded-2xl bg-white dark:bg-[#111D18] border border-[#DCE5DF] dark:border-[#243B31] text-sm text-[#0F1E17] dark:text-white"
            >
              <option value="ALL">Semua 15 Unit</option>
              {HOSPITAL_UNITS.map((u) => (
                <option key={u.code} value={u.code}>{u.shortName}</option>
              ))}
            </select>
          )}
        </div>
      )}

      {/* DOCTOR TAB */}
      <SubTabKeepAlive tabKey="doctor" activeKey={tab} openKeys={openTabs}>
        <div className="space-y-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleAdd('doctor', { nama: docNama, nipSip: docNip, spesialisasi: docSpec }, () => {
                setDocNama('');
                setDocNip('');
              });
            }}
            className="bg-white dark:bg-[#111D18] border border-[#DCE5DF] dark:border-[#243B31] rounded-3xl p-4 grid grid-cols-1 md:grid-cols-4 gap-3"
          >
            <input required value={docNama} onChange={(e) => setDocNama(e.target.value)} placeholder="Nama lengkap & gelar dokter" className="px-3.5 py-2 rounded-xl bg-[#F3F6F4] dark:bg-[#0B1410] border border-[#DCE5DF] dark:border-[#243B31] text-sm text-[#0F1E17] dark:text-white" />
            <input value={docNip} onChange={(e) => setDocNip(e.target.value)} placeholder="NIP / SIP" className="px-3.5 py-2 rounded-xl bg-[#F3F6F4] dark:bg-[#0B1410] border border-[#DCE5DF] dark:border-[#243B31] text-sm text-[#0F1E17] dark:text-white" />
            <input value={docSpec} onChange={(e) => setDocSpec(e.target.value)} placeholder="SMF / Spesialisasi" className="px-3.5 py-2 rounded-xl bg-[#F3F6F4] dark:bg-[#0B1410] border border-[#DCE5DF] dark:border-[#243B31] text-sm text-[#0F1E17] dark:text-white" />
            <button type="submit" className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-[#15803D] hover:bg-[#166534] text-white text-sm font-semibold cursor-pointer">
              <Plus className="w-4 h-4" /> Tambah DPJP
            </button>
          </form>

          <div className="bg-white dark:bg-[#111D18] border border-[#DCE5DF] dark:border-[#243B31] rounded-3xl overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-[#DCE5DF] dark:border-[#243B31] text-[11px] font-bold uppercase text-[#55695E] dark:text-[#9BB2A5]">
                  <th className="py-3 px-4">ID</th>
                  <th className="py-3 px-4">Nama Dokter</th>
                  <th className="py-3 px-4">Spesialisasi</th>
                  <th className="py-3 px-4">Jadwal</th>
                  <th className="py-3 px-4 text-right">Hapus</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EEF3F0] dark:divide-[#1D2F27]">
                {filteredDoctors.map((d) => (
                  <tr key={d.id}>
                    <td className="py-3 px-4 font-mono text-xs text-[#55695E] dark:text-[#9BB2A5]">{d.id}</td>
                    <td className="py-3 px-4 font-semibold text-[#0F1E17] dark:text-white">{d.nama}</td>
                    <td className="py-3 px-4 text-[#55695E] dark:text-[#9BB2A5]">{d.spesialisasi}</td>
                    <td className="py-3 px-4 text-[#55695E] dark:text-[#9BB2A5]">{d.jadwal}</td>
                    <td className="py-3 px-4 text-right">
                      <button type="button" onClick={() => handleDelete('doctor', d.id)} className="text-slate-400 hover:text-red-600 cursor-pointer">
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </SubTabKeepAlive>

      {/* STAFF TAB */}
      <SubTabKeepAlive tabKey="staff" activeKey={tab} openKeys={openTabs}>
        <div className="space-y-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleAdd('staff', { nama: staffNama, jabatan: staffJabatan, unitCode: staffUnit }, () => setStaffNama(''));
            }}
            className="bg-white dark:bg-[#111D18] border border-[#DCE5DF] dark:border-[#243B31] rounded-3xl p-4 grid grid-cols-1 md:grid-cols-4 gap-3"
          >
            <input required value={staffNama} onChange={(e) => setStaffNama(e.target.value)} placeholder="Nama petugas" className="px-3.5 py-2 rounded-xl bg-[#F3F6F4] dark:bg-[#0B1410] border border-[#DCE5DF] dark:border-[#243B31] text-sm text-[#0F1E17] dark:text-white" />
            <input value={staffJabatan} onChange={(e) => setStaffJabatan(e.target.value)} placeholder="Jabatan" className="px-3.5 py-2 rounded-xl bg-[#F3F6F4] dark:bg-[#0B1410] border border-[#DCE5DF] dark:border-[#243B31] text-sm text-[#0F1E17] dark:text-white" />
            <select value={staffUnit} onChange={(e) => setStaffUnit(e.target.value as UnitCode)} className="px-3.5 py-2 rounded-xl bg-[#F3F6F4] dark:bg-[#0B1410] border border-[#DCE5DF] dark:border-[#243B31] text-sm text-[#0F1E17] dark:text-white">
              {HOSPITAL_UNITS.map((u) => <option key={u.code} value={u.code}>{u.shortName}</option>)}
            </select>
            <button type="submit" className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-[#15803D] hover:bg-[#166534] text-white text-sm font-semibold cursor-pointer">
              <Plus className="w-4 h-4" /> Tambah Petugas
            </button>
          </form>

          <div className="bg-white dark:bg-[#111D18] border border-[#DCE5DF] dark:border-[#243B31] rounded-3xl overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-[#DCE5DF] dark:border-[#243B31] text-[11px] font-bold uppercase text-[#55695E] dark:text-[#9BB2A5]">
                  <th className="py-3 px-4">ID</th>
                  <th className="py-3 px-4">Nama Petugas</th>
                  <th className="py-3 px-4">Unit</th>
                  <th className="py-3 px-4">Jabatan</th>
                  <th className="py-3 px-4 text-right">Hapus</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EEF3F0] dark:divide-[#1D2F27]">
                {filteredStaff.map((s) => (
                  <tr key={s.id}>
                    <td className="py-3 px-4 font-mono text-xs text-[#55695E] dark:text-[#9BB2A5]">{s.id}</td>
                    <td className="py-3 px-4 font-semibold text-[#0F1E17] dark:text-white">{s.nama}</td>
                    <td className="py-3 px-4 text-[#15803D] dark:text-[#34D399] font-medium">{UNIT_MAP[s.unitCode]?.shortName}</td>
                    <td className="py-3 px-4 text-[#55695E] dark:text-[#9BB2A5]">{s.jabatan}</td>
                    <td className="py-3 px-4 text-right">
                      <button type="button" onClick={() => handleDelete('staff', s.id)} className="text-slate-400 hover:text-red-600 cursor-pointer">
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </SubTabKeepAlive>

      {/* EXAMS TAB */}
      <SubTabKeepAlive tabKey="exam" activeKey={tab} openKeys={openTabs}>
        <div className="space-y-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleAdd('exam', { nama: examNama, unitCode: examUnit, modalitas: examMod, isThorax: examThorax }, () => {
                setExamNama('');
                setExamThorax(false);
              });
            }}
            className="bg-white dark:bg-[#111D18] border border-[#DCE5DF] dark:border-[#243B31] rounded-3xl p-4 grid grid-cols-1 md:grid-cols-5 gap-3 items-center"
          >
            <input required value={examNama} onChange={(e) => setExamNama(e.target.value)} placeholder="Nama pemeriksaan / tindakan" className="md:col-span-2 px-3.5 py-2 rounded-xl bg-[#F3F6F4] dark:bg-[#0B1410] border border-[#DCE5DF] dark:border-[#243B31] text-sm text-[#0F1E17] dark:text-white" />
            <select value={examUnit} onChange={(e) => setExamUnit(e.target.value as UnitCode)} className="px-3 py-2 rounded-xl bg-[#F3F6F4] dark:bg-[#0B1410] border border-[#DCE5DF] dark:border-[#243B31] text-sm text-[#0F1E17] dark:text-white">
              {HOSPITAL_UNITS.map((u) => <option key={u.code} value={u.code}>{u.shortName}</option>)}
            </select>
            <input value={examMod} onChange={(e) => setExamMod(e.target.value)} placeholder="Modalitas / Lokasi" className="px-3 py-2 rounded-xl bg-[#F3F6F4] dark:bg-[#0B1410] border border-[#DCE5DF] dark:border-[#243B31] text-sm text-[#0F1E17] dark:text-white" />
            <button type="submit" className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-[#15803D] hover:bg-[#166534] text-white text-sm font-semibold cursor-pointer">
              <Plus className="w-4 h-4" /> Tambah
            </button>
          </form>

          <div className="bg-white dark:bg-[#111D18] border border-[#DCE5DF] dark:border-[#243B31] rounded-3xl overflow-x-auto max-h-[520px] overflow-y-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead className="sticky top-0 bg-white dark:bg-[#111D18]">
                <tr className="border-b border-[#DCE5DF] dark:border-[#243B31] text-[11px] font-bold uppercase text-[#55695E] dark:text-[#9BB2A5]">
                  <th className="py-3 px-4">Kode</th>
                  <th className="py-3 px-4">Nama Tindakan / Pemeriksaan</th>
                  <th className="py-3 px-4">Unit</th>
                  <th className="py-3 px-4">Modalitas</th>
                  <th className="py-3 px-4 text-right">Hapus</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EEF3F0] dark:divide-[#1D2F27]">
                {filteredExams.slice(0, 180).map((ex) => (
                  <tr key={ex.kode}>
                    <td className="py-2.5 px-4 font-mono text-xs text-[#55695E] dark:text-[#9BB2A5]">{ex.kode}</td>
                    <td className="py-2.5 px-4 font-medium text-[#0F1E17] dark:text-white">
                      {ex.nama} {ex.isThorax && <span className="text-[11px] font-semibold text-[#15803D] dark:text-[#34D399] ml-1">· Thorax</span>}
                    </td>
                    <td className="py-2.5 px-4 text-xs text-[#55695E] dark:text-[#9BB2A5]">{UNIT_MAP[ex.unitCode]?.shortName}</td>
                    <td className="py-2.5 px-4 text-xs text-[#55695E] dark:text-[#9BB2A5]">{ex.modalitas}</td>
                    <td className="py-2.5 px-4 text-right">
                      <button type="button" onClick={() => handleDelete('exam', ex.kode)} className="text-slate-400 hover:text-red-600 cursor-pointer">
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </SubTabKeepAlive>

      {/* MODALITIES TAB */}
      <SubTabKeepAlive tabKey="modality" activeKey={tab} openKeys={openTabs}>
        <div className="space-y-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleAdd('modality', { nama: modNama, ruangan: modRuang, unitCode: modUnit }, () => setModNama(''));
            }}
            className="bg-white dark:bg-[#111D18] border border-[#DCE5DF] dark:border-[#243B31] rounded-3xl p-4 grid grid-cols-1 md:grid-cols-4 gap-3"
          >
            <input required value={modNama} onChange={(e) => setModNama(e.target.value)} placeholder="Nama alat / modalitas" className="px-3.5 py-2 rounded-xl bg-[#F3F6F4] dark:bg-[#0B1410] border border-[#DCE5DF] dark:border-[#243B31] text-sm text-[#0F1E17] dark:text-white" />
            <input value={modRuang} onChange={(e) => setModRuang(e.target.value)} placeholder="Ruangan / lokasi" className="px-3.5 py-2 rounded-xl bg-[#F3F6F4] dark:bg-[#0B1410] border border-[#DCE5DF] dark:border-[#243B31] text-sm text-[#0F1E17] dark:text-white" />
            <select value={modUnit} onChange={(e) => setModUnit(e.target.value as UnitCode)} className="px-3 py-2 rounded-xl bg-[#F3F6F4] dark:bg-[#0B1410] border border-[#DCE5DF] dark:border-[#243B31] text-sm text-[#0F1E17] dark:text-white">
              {HOSPITAL_UNITS.map((u) => <option key={u.code} value={u.code}>{u.shortName}</option>)}
            </select>
            <button type="submit" className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-[#15803D] hover:bg-[#166534] text-white text-sm font-semibold cursor-pointer">
              <Plus className="w-4 h-4" /> Tambah Alat
            </button>
          </form>

          <div className="bg-white dark:bg-[#111D18] border border-[#DCE5DF] dark:border-[#243B31] rounded-3xl overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-[#DCE5DF] dark:border-[#243B31] text-[11px] font-bold uppercase text-[#55695E] dark:text-[#9BB2A5]">
                  <th className="py-3 px-4">Kode</th>
                  <th className="py-3 px-4">Modalitas / Alat</th>
                  <th className="py-3 px-4">Ruangan</th>
                  <th className="py-3 px-4">Unit</th>
                  <th className="py-3 px-4 text-right">Hapus</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EEF3F0] dark:divide-[#1D2F27]">
                {filteredMods.map((m) => (
                  <tr key={m.kode}>
                    <td className="py-3 px-4 font-mono text-xs text-[#55695E] dark:text-[#9BB2A5]">{m.kode}</td>
                    <td className="py-3 px-4 font-semibold text-[#0F1E17] dark:text-white">{m.nama}</td>
                    <td className="py-3 px-4 text-[#55695E] dark:text-[#9BB2A5]">{m.ruangan}</td>
                    <td className="py-3 px-4 text-xs text-[#15803D] dark:text-[#34D399]">{UNIT_MAP[m.unitCode]?.shortName}</td>
                    <td className="py-3 px-4 text-right">
                      <button type="button" onClick={() => handleDelete('modality', m.kode)} className="text-slate-400 hover:text-red-600 cursor-pointer">
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </SubTabKeepAlive>

      {/* TARGETS TAB */}
      <SubTabKeepAlive tabKey="targets" activeKey={tab} openKeys={openTabs}>
        <form onSubmit={handleSaveTargets} className="bg-white dark:bg-[#111D18] border border-[#DCE5DF] dark:border-[#243B31] rounded-3xl p-6 space-y-6">
          <div>
            <h3 className="text-base font-bold text-[#0F1E17] dark:text-white">Parameter Standar Mutu Global (Radiologi)</h3>
            <p className="text-xs text-[#55695E] dark:text-[#9BB2A5] mt-0.5">Digunakan sebagai ambang evaluasi otomatis &amp; notifikasi SLA</p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mt-4">
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-[#55695E] dark:text-[#9BB2A5]">Batas Waktu Foto Thorax (Menit)</label>
                <input type="number" min={15} max={720} value={thoraxMaxMinutes} onChange={(e) => setThoraxMaxMinutes(Number(e.target.value))} className="w-full px-3.5 py-2.5 rounded-xl bg-[#F3F6F4] dark:bg-[#0B1410] border border-[#DCE5DF] dark:border-[#243B31] text-sm font-mono text-[#0F1E17] dark:text-white" />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-[#55695E] dark:text-[#9BB2A5]">Target Capaian Thorax (%)</label>
                <input type="number" min={1} max={100} value={thoraxTargetPercent} onChange={(e) => setThoraxTargetPercent(Number(e.target.value))} className="w-full px-3.5 py-2.5 rounded-xl bg-[#F3F6F4] dark:bg-[#0B1410] border border-[#DCE5DF] dark:border-[#243B31] text-sm font-mono text-[#0F1E17] dark:text-white" />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-[#55695E] dark:text-[#9BB2A5]">Batas Maks Reject Film (%)</label>
                <input type="number" step="0.1" min={0.1} max={20} value={rejectMaxPercent} onChange={(e) => setRejectMaxPercent(Number(e.target.value))} className="w-full px-3.5 py-2.5 rounded-xl bg-[#F3F6F4] dark:bg-[#0B1410] border border-[#DCE5DF] dark:border-[#243B31] text-sm font-mono text-[#0F1E17] dark:text-white" />
              </div>
            </div>
          </div>

          <div className="border-t border-[#DCE5DF] dark:border-[#243B31] pt-5">
            <h3 className="text-base font-bold text-[#0F1E17] dark:text-white">Target SLA Per Unit</h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mt-4">
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-[#55695E] dark:text-[#9BB2A5]">Pilih Unit</label>
                <select
                  value={targetUnitCode}
                  onChange={(e) => {
                    const code = e.target.value as UnitCode;
                    setTargetUnitCode(code);
                    setUnitSlaMax(targets.byUnit[code]?.slaMaxMinutes ?? UNIT_MAP[code].slaMaxMinutes);
                    setUnitTargetPct(targets.byUnit[code]?.targetPercent ?? UNIT_MAP[code].targetPercent);
                  }}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#F3F6F4] dark:bg-[#0B1410] border border-[#DCE5DF] dark:border-[#243B31] text-sm text-[#0F1E17] dark:text-white"
                >
                  {HOSPITAL_UNITS.map((u) => <option key={u.code} value={u.code}>{u.name}</option>)}
                </select>
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-[#55695E] dark:text-[#9BB2A5]">SLA Maksimal (Menit)</label>
                <input type="number" min={5} value={unitSlaMax} onChange={(e) => setUnitSlaMax(Number(e.target.value))} className="w-full px-3.5 py-2.5 rounded-xl bg-[#F3F6F4] dark:bg-[#0B1410] border border-[#DCE5DF] dark:border-[#243B31] text-sm font-mono text-[#0F1E17] dark:text-white" />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-[#55695E] dark:text-[#9BB2A5]">Target Capaian (%)</label>
                <input type="number" min={1} max={100} value={unitTargetPct} onChange={(e) => setUnitTargetPct(Number(e.target.value))} className="w-full px-3.5 py-2.5 rounded-xl bg-[#F3F6F4] dark:bg-[#0B1410] border border-[#DCE5DF] dark:border-[#243B31] text-sm font-mono text-[#0F1E17] dark:text-white" />
              </div>
            </div>
          </div>

          <div className="flex justify-end">
            <button type="submit" className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-2xl bg-[#15803D] hover:bg-[#166534] text-white text-sm font-semibold cursor-pointer">
              <Save className="w-4 h-4" />
              Simpan Parameter Mutu
            </button>
          </div>
        </form>
      </SubTabKeepAlive>
      <SubTabKeepAlive tabKey="icd" activeKey={tab} openKeys={openTabs}>
        <div className="bg-white dark:bg-[#111D18] border border-[#DCE5DF] dark:border-[#243B31] rounded-3xl p-5">
          <IcdMasterBrowser defaultKind="icd10" onToast={onToast} />
        </div>
      </SubTabKeepAlive>
    </div>
  );
}
