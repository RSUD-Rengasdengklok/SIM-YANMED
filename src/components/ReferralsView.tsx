import { FormEvent, useMemo, useState } from 'react';
import { ArrowRight, CheckCircle2, Plus, Send, X } from 'lucide-react';
import {
  CrossUnitReferral,
  MasterDataBundle,
  PriorityLevel,
  UnitCode,
  UserProfile,
} from '../shared/types';
import { HOSPITAL_UNITS, UNIT_MAP } from '../shared/unitsData';
import { apiFetch } from '../lib/api';

interface ReferralsViewProps {
  referrals: CrossUnitReferral[];
  user: UserProfile;
  master: MasterDataBundle;
  unitScope: UnitCode | 'ALL';
  canCreate: boolean;
  canInputRecord: boolean;
  onReferralCreated: (ref: CrossUnitReferral) => void;
  onReferralUpdated: (ref: CrossUnitReferral) => void;
  onProcessToRecord: (ref: CrossUnitReferral) => void;
  onToast: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

export function ReferralsView({
  referrals,
  user,
  master,
  unitScope,
  canCreate,
  canInputRecord,
  onReferralCreated,
  onReferralUpdated,
  onProcessToRecord,
  onToast,
}: ReferralsViewProps) {
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'Menunggu' | 'Diproses' | 'Selesai'>('ALL');
  const [priorityFilter, setPriorityFilter] = useState<'ALL' | PriorityLevel>('ALL');
  const [openCreate, setOpenCreate] = useState(false);

  const defaultFrom: UnitCode = user.unitCode === 'ALL' ? 'IGD' : user.unitCode;
  const [fromUnit, setFromUnit] = useState<UnitCode>(defaultFrom);
  const [toUnit, setToUnit] = useState<UnitCode>(defaultFrom === 'RAD' ? 'LAB' : 'RAD');
  const [noRm, setNoRm] = useState('');
  const [namaPasien, setNamaPasien] = useState('');
  const [dpjp, setDpjp] = useState(master.dokterList[0]?.nama || '');
  const [prioritas, setPrioritas] = useState<PriorityLevel>('Normal');
  const [tindakanDiminta, setTindakanDiminta] = useState('');
  const [catatanKlinis, setCatatanKlinis] = useState('');
  const [saving, setSaving] = useState(false);

  const canChooseFrom = user.role === 'SUPER_ADMIN' || user.role === 'MANAJEMEN';

  const targetExams = useMemo(
    () => master.pemeriksaan.filter((e) => e.unitCode === toUnit && e.statusAktif),
    [master.pemeriksaan, toUnit]
  );

  const filtered = useMemo(() => {
    return referrals.filter((r) => {
      if (unitScope !== 'ALL' && r.fromUnit !== unitScope && r.toUnit !== unitScope) return false;
      if (statusFilter !== 'ALL' && r.status !== statusFilter) return false;
      if (priorityFilter !== 'ALL' && r.prioritas !== priorityFilter) return false;
      return true;
    });
  }, [referrals, unitScope, statusFilter, priorityFilter]);

  const counts = useMemo(() => {
    const scoped = referrals.filter((r) => unitScope === 'ALL' || r.fromUnit === unitScope || r.toUnit === unitScope);
    return {
      total: scoped.length,
      menunggu: scoped.filter((r) => r.status === 'Menunggu').length,
      diproses: scoped.filter((r) => r.status === 'Diproses').length,
      selesai: scoped.filter((r) => r.status === 'Selesai').length,
    };
  }, [referrals, unitScope]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await apiFetch<{ referral: CrossUnitReferral }>('/api/referrals', {
        method: 'POST',
        body: JSON.stringify({
          fromUnit: canChooseFrom ? fromUnit : defaultFrom,
          toUnit,
          noRm,
          namaPasien,
          dpjp,
          prioritas,
          tindakanDiminta,
          catatanKlinis,
        }),
      });
      onReferralCreated(res.referral);
      onToast(`Rujukan ke ${UNIT_MAP[toUnit].shortName} berhasil dikirim secara real-time.`, 'success');
      setOpenCreate(false);
      setNoRm('');
      setNamaPasien('');
      setTindakanDiminta('');
      setCatatanKlinis('');
      setPrioritas('Normal');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Gagal mengirim rujukan lintas unit.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleStatusChange = async (ref: CrossUnitReferral, next: 'Menunggu' | 'Diproses' | 'Selesai') => {
    try {
      const res = await apiFetch<{ referral: CrossUnitReferral }>(`/api/referrals/${ref.id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status: next }),
      });
      onReferralUpdated(res.referral);
      onToast(`Status rujukan ${ref.id} diubah ke ${next}.`, 'success');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Gagal memperbarui status rujukan.', 'error');
    }
  };

  return (
    <div className="space-y-5">
      {/* Header Summary */}
      <div className="bg-white dark:bg-[#111D18] border border-[#DCE5DF] dark:border-[#243B31] rounded-3xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-bold text-[#0F1E17] dark:text-white">Integrasi Rujukan Lintas Unit</h2>
          <p className="text-sm text-[#55695E] dark:text-[#9BB2A5] mt-0.5">
            {counts.total} rujukan · {counts.menunggu} menunggu · {counts.diproses} diproses · {counts.selesai} selesai
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center bg-[#F3F6F4] dark:bg-[#0B1410] p-1 rounded-2xl border border-[#DCE5DF] dark:border-[#243B31]">
            {(['ALL', 'Menunggu', 'Diproses', 'Selesai'] as const).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  statusFilter === st
                    ? 'bg-white dark:bg-[#182922] text-[#15803D] dark:text-[#34D399] shadow-xs'
                    : 'text-[#55695E] dark:text-[#9BB2A5] hover:text-[#0F1E17] dark:hover:text-white'
                }`}
              >
                {st === 'ALL' ? 'Semua' : st}
              </button>
            ))}
          </div>

          <select
            value={priorityFilter}
            onChange={(e) => setPriorityFilter(e.target.value as 'ALL' | PriorityLevel)}
            className="px-3 py-2 rounded-2xl bg-[#F3F6F4] dark:bg-[#0B1410] border border-[#DCE5DF] dark:border-[#243B31] text-xs font-medium text-[#0F1E17] dark:text-white"
          >
            <option value="ALL">Semua Prioritas</option>
            <option value="Kritis">Kritis</option>
            <option value="Cito">Cito</option>
            <option value="Normal">Normal</option>
          </select>

          {canCreate && (
            <button
              type="button"
              onClick={() => setOpenCreate(true)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-2xl bg-[#15803D] hover:bg-[#166534] text-white text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0"
            >
              <Plus className="w-4 h-4" />
              Kirim Rujukan
            </button>
          )}
        </div>
      </div>

      {/* Referral List */}
      <div className="bg-white dark:bg-[#111D18] border border-[#DCE5DF] dark:border-[#243B31] rounded-3xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#DCE5DF] dark:border-[#243B31] text-[11px] font-bold uppercase tracking-wider text-[#55695E] dark:text-[#9BB2A5]">
                <th className="py-3.5 px-4">ID & Waktu</th>
                <th className="py-3.5 px-4">Alur Unit</th>
                <th className="py-3.5 px-4">Pasien & DPJP</th>
                <th className="py-3.5 px-4">Tindakan Diminta</th>
                <th className="py-3.5 px-4">Prioritas</th>
                <th className="py-3.5 px-4">Status</th>
                <th className="py-3.5 px-4 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EEF3F0] dark:divide-[#1D2F27] text-sm">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-[#55695E] dark:text-[#9BB2A5]">
                    Tidak ada rujukan lintas unit pada filter ini.
                  </td>
                </tr>
              ) : (
                filtered.map((ref) => {
                  const priorityClass =
                    ref.prioritas === 'Kritis'
                      ? 'text-red-600 dark:text-red-400 font-bold'
                      : ref.prioritas === 'Cito'
                        ? 'text-amber-600 dark:text-amber-400 font-semibold'
                        : 'text-[#55695E] dark:text-[#9BB2A5]';

                  const statusClass =
                    ref.status === 'Selesai'
                      ? 'text-[#15803D] dark:text-[#34D399]'
                      : ref.status === 'Diproses'
                        ? 'text-sky-600 dark:text-sky-400'
                        : 'text-amber-600 dark:text-amber-400';

                  return (
                    <tr key={ref.id} className="hover:bg-[#F7FAF8] dark:hover:bg-[#15241D] transition-colors">
                      <td className="py-3.5 px-4 align-top">
                        <div className="font-mono text-xs font-semibold text-[#0F1E17] dark:text-white">{ref.id}</div>
                        <div className="text-[11px] text-[#55695E] dark:text-[#9BB2A5] mt-0.5">{ref.createdAt}</div>
                      </td>
                      <td className="py-3.5 px-4 align-top">
                        <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0F1E17] dark:text-white whitespace-nowrap">
                          <span>{UNIT_MAP[ref.fromUnit]?.shortName || ref.fromUnit}</span>
                          <ArrowRight className="w-3.5 h-3.5 text-[#15803D] dark:text-[#34D399]" />
                          <span>{UNIT_MAP[ref.toUnit]?.shortName || ref.toUnit}</span>
                        </div>
                        <div className="text-[11px] text-[#55695E] dark:text-[#9BB2A5] mt-0.5">Oleh {ref.createdBy}</div>
                      </td>
                      <td className="py-3.5 px-4 align-top">
                        <div className="font-semibold text-[#0F1E17] dark:text-white">{ref.namaPasien}</div>
                        <div className="text-xs text-[#55695E] dark:text-[#9BB2A5] font-mono">
                          {ref.noRm} · <span className="font-sans">{ref.dpjp}</span>
                        </div>
                      </td>
                      <td className="py-3.5 px-4 align-top max-w-xs">
                        <div className="font-medium text-[#0F1E17] dark:text-white">{ref.tindakanDiminta}</div>
                        {ref.catatanKlinis && (
                          <div className="text-xs text-[#55695E] dark:text-[#9BB2A5] mt-0.5 line-clamp-2">
                            {ref.catatanKlinis}
                          </div>
                        )}
                      </td>
                      <td className="py-3.5 px-4 align-top">
                        <span className={`text-xs ${priorityClass}`}>{ref.prioritas}</span>
                      </td>
                      <td className="py-3.5 px-4 align-top">
                        <div className={`text-xs font-semibold ${statusClass}`}>{ref.status}</div>
                        {ref.recordId && (
                          <div className="text-[11px] font-mono text-[#55695E] dark:text-[#9BB2A5] mt-0.5">
                            {ref.recordId}
                          </div>
                        )}
                      </td>
                      <td className="py-3.5 px-4 align-top text-right">
                        <div className="inline-flex items-center gap-1.5 justify-end">
                          {ref.status === 'Menunggu' && canInputRecord && (user.role === 'SUPER_ADMIN' || user.role === 'MANAJEMEN' || user.unitCode === ref.toUnit) && (
                            <button
                              type="button"
                              onClick={() => onProcessToRecord(ref)}
                              className="px-3 py-1.5 rounded-xl bg-[#15803D] hover:bg-[#166534] text-white text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0"
                            >
                              Proses ke Input Unit
                            </button>
                          )}
                          {ref.status === 'Menunggu' && (
                            <button
                              type="button"
                              onClick={() => handleStatusChange(ref, 'Diproses')}
                              className="px-2.5 py-1.5 rounded-xl border border-[#DCE5DF] dark:border-[#243B31] text-xs font-medium text-[#0F1E17] dark:text-white hover:bg-[#F3F6F4] dark:hover:bg-[#182922] cursor-pointer whitespace-nowrap shrink-0"
                            >
                              Terima
                            </button>
                          )}
                          {ref.status === 'Diproses' && (
                            <button
                              type="button"
                              onClick={() => handleStatusChange(ref, 'Selesai')}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border border-[#15803D]/30 text-xs font-semibold text-[#15803D] dark:text-[#34D399] hover:bg-[#E8F5EC] dark:hover:bg-[#163125] cursor-pointer whitespace-nowrap shrink-0"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              Selesai
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Create Referral Modal */}
      {openCreate && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-[#111D18] border border-[#DCE5DF] dark:border-[#243B31] rounded-3xl w-full max-w-lg p-6 space-y-5 shadow-xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-[#0F1E17] dark:text-white">Kirim Rujukan Lintas Unit</h3>
                <p className="text-xs text-[#55695E] dark:text-[#9BB2A5]">Notifikasi otomatis dikirim ke unit tujuan secara real-time</p>
              </div>
              <button type="button" onClick={() => setOpenCreate(false)} className="text-slate-400 hover:text-slate-700 dark:hover:text-white cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-[#55695E] dark:text-[#9BB2A5]">Unit Asal</label>
                  <select
                    value={canChooseFrom ? fromUnit : defaultFrom}
                    disabled={!canChooseFrom}
                    onChange={(e) => setFromUnit(e.target.value as UnitCode)}
                    className="w-full px-3 py-2.5 rounded-xl bg-[#F3F6F4] dark:bg-[#0B1410] border border-[#DCE5DF] dark:border-[#243B31] text-sm text-[#0F1E17] dark:text-white disabled:opacity-60"
                  >
                    {HOSPITAL_UNITS.map((u) => (
                      <option key={u.code} value={u.code}>{u.shortName} ({u.category === 'Pelayanan Medis' ? 'Yanmed' : 'Penunjang'})</option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-[#55695E] dark:text-[#9BB2A5]">Unit Tujuan</label>
                  <select
                    value={toUnit}
                    onChange={(e) => {
                      setToUnit(e.target.value as UnitCode);
                      setTindakanDiminta('');
                    }}
                    className="w-full px-3 py-2.5 rounded-xl bg-[#F3F6F4] dark:bg-[#0B1410] border border-[#DCE5DF] dark:border-[#243B31] text-sm text-[#0F1E17] dark:text-white"
                  >
                    {HOSPITAL_UNITS.map((u) => (
                      <option key={u.code} value={u.code}>{u.shortName}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-[#55695E] dark:text-[#9BB2A5]">No. RM</label>
                  <input
                    required
                    value={noRm}
                    onChange={(e) => setNoRm(e.target.value)}
                    placeholder="Contoh: 00-45-21"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#F3F6F4] dark:bg-[#0B1410] border border-[#DCE5DF] dark:border-[#243B31] text-sm font-mono text-[#0F1E17] dark:text-white"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-[#55695E] dark:text-[#9BB2A5]">Nama Pasien</label>
                  <input
                    required
                    value={namaPasien}
                    onChange={(e) => setNamaPasien(e.target.value)}
                    placeholder="Nama lengkap pasien"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#F3F6F4] dark:bg-[#0B1410] border border-[#DCE5DF] dark:border-[#243B31] text-sm text-[#0F1E17] dark:text-white"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-[#55695E] dark:text-[#9BB2A5]">Dokter DPJP</label>
                  <select
                    value={dpjp}
                    onChange={(e) => setDpjp(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-xl bg-[#F3F6F4] dark:bg-[#0B1410] border border-[#DCE5DF] dark:border-[#243B31] text-sm text-[#0F1E17] dark:text-white"
                  >
                    {master.dokterList.filter((d) => d.statusAktif).map((d) => (
                      <option key={d.id} value={d.nama}>{d.nama}</option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-[#55695E] dark:text-[#9BB2A5]">Prioritas</label>
                  <select
                    value={prioritas}
                    onChange={(e) => setPrioritas(e.target.value as PriorityLevel)}
                    className="w-full px-3 py-2.5 rounded-xl bg-[#F3F6F4] dark:bg-[#0B1410] border border-[#DCE5DF] dark:border-[#243B31] text-sm text-[#0F1E17] dark:text-white"
                  >
                    <option value="Normal">Normal</option>
                    <option value="Cito">Cito</option>
                    <option value="Kritis">Kritis</option>
                  </select>
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-[#55695E] dark:text-[#9BB2A5]">Tindakan / Pemeriksaan Diminta</label>
                <input
                  required
                  list="referral-exam-suggestions"
                  value={tindakanDiminta}
                  onChange={(e) => setTindakanDiminta(e.target.value)}
                  placeholder="Pilih dari katalog atau ketik tindakan"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#F3F6F4] dark:bg-[#0B1410] border border-[#DCE5DF] dark:border-[#243B31] text-sm text-[#0F1E17] dark:text-white"
                />
                <datalist id="referral-exam-suggestions">
                  {targetExams.map((ex) => (
                    <option key={ex.kode} value={ex.nama} />
                  ))}
                </datalist>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-[#55695E] dark:text-[#9BB2A5]">Catatan Klinis / Indikasi</label>
                <textarea
                  rows={3}
                  value={catatanKlinis}
                  onChange={(e) => setCatatanKlinis(e.target.value)}
                  placeholder="Ringkasan keluhan, indikasi pemeriksaan, atau instruksi khusus"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#F3F6F4] dark:bg-[#0B1410] border border-[#DCE5DF] dark:border-[#243B31] text-sm text-[#0F1E17] dark:text-white resize-none"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setOpenCreate(false)}
                  className="px-4 py-2 rounded-xl border border-[#DCE5DF] dark:border-[#243B31] text-sm font-medium text-[#55695E] dark:text-[#9BB2A5] cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-[#15803D] hover:bg-[#166534] text-white text-sm font-semibold disabled:opacity-60 cursor-pointer"
                >
                  <Send className="w-4 h-4" />
                  {saving ? 'Mengirim...' : 'Kirim Rujukan'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
