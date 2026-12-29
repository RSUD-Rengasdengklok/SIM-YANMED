import { useMemo, useState } from 'react';
import {
  ShieldCheck,
  Trash2,
  Users,
  Wrench,
} from 'lucide-react';
import type {
  IpiBootstrapBundle,
  IpiLogRecord,
  IpiSkpLog,
  IpiUnitCode,
  ShiftCode,
} from '../shared/types';
import {
  aggregateIpiSkp,
  IPI_UNIT_LABELS,
} from '../shared/ipi';
import { detectActiveShift, formatDmy, normalizeIsoDate } from '../shared/dateUtils';
import { apiFetch } from '../lib/api';
import { IndoDateInput } from './IndoDateInput';

function todayDmy() {
  const d = new Date();
  return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}`;
}

interface IpiSensusSkpPanelProps {
  mode: 'sensus' | 'sdm';
  activeUnits: IpiUnitCode[];
  skpLogs: IpiSkpLog[];
  logs: IpiLogRecord[];
  onUpdated: (bundle: IpiBootstrapBundle, msg: string) => void;
  onError: (msg: string) => void;
}

export function IpiSensusSkpPanel({
  mode,
  activeUnits,
  skpLogs,
  logs,
  onUpdated,
  onError,
}: IpiSensusSkpPanelProps) {
  const [sdmSubTab, setSdmSubTab] = useState<'KENDALA_RTL' | 'SDM_UNIT'>('KENDALA_RTL');

  // Period month/year for 6 SKP recap
  const now = new Date();
  const [calYear, setCalYear] = useState(now.getFullYear());
  const [calMonth, setCalMonth] = useState(String(now.getMonth() + 1).padStart(2, '0'));

  // 6 SKP Form
  const [skpTglDmy, setSkpTglDmy] = useState(todayDmy());
  const [skpUnit, setSkpUnit] = useState<IpiUnitCode>(activeUnits[0] || 'ICU');
  const [skpSif, setSkpSif] = useState<ShiftCode>(detectActiveShift());
  const [skpVals, setSkpVals] = useState({
    skp1Num: 10, skp1Den: 10,
    skp2Num: 10, skp2Den: 10,
    skp3Num: 8, skp3Den: 8,
    skp4Num: 6, skp4Den: 6,
    skp5Num: 18, skp5Den: 20,
    skp6Num: 10, skp6Den: 10,
  });
  const [savingSkp, setSavingSkp] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  // SDM / Kendala Form
  const [logUnit, setLogUnit] = useState<IpiUnitCode | 'ALL'>('ICU');
  const [logJudul, setLogJudul] = useState('');
  const [logDetail, setLogDetail] = useState('');
  const [logRtl, setLogRtl] = useState('');
  const [logStatus, setLogStatus] = useState('Dalam Proses');
  const [savingLog, setSavingLog] = useState(false);

  const skpSummary = useMemo(() => {
    const filtered = skpLogs.filter(
      (x) => x.tahun === calYear && x.periodeBulan === calMonth && x.kodeUnit === skpUnit
    );
    return aggregateIpiSkp(filtered);
  }, [skpLogs, calYear, calMonth, skpUnit]);

  const handleSaveSkp = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingSkp(true);
    try {
      const res = await apiFetch<IpiBootstrapBundle & { message?: string }>('/api/ipi/skp', {
        method: 'POST',
        body: JSON.stringify({
          tanggal: normalizeIsoDate(skpTglDmy),
          kodeUnit: skpUnit,
          sif: skpSif,
          ...skpVals,
        }),
      });
      onUpdated(res, res.message || 'Observasi 6 SKP berhasil disimpan.');
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Gagal menyimpan observasi 6 SKP.');
    } finally {
      setSavingSkp(false);
    }
  };

  const handleDeleteSkp = async (idLog: string) => {
    try {
      const res = await apiFetch<IpiBootstrapBundle & { message?: string }>(`/api/ipi/skp/${idLog}`, {
        method: 'DELETE',
      });
      setConfirmDeleteId(null);
      onUpdated(res, res.message || 'Log SKP dihapus.');
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Gagal menghapus log SKP.');
    }
  };

  const handleSaveLog = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!logJudul.trim()) {
      onError('Judul / Kategori wajib diisi.');
      return;
    }
    setSavingLog(true);
    try {
      const res = await apiFetch<IpiBootstrapBundle & { message?: string }>('/api/ipi/logs', {
        method: 'POST',
        body: JSON.stringify({
          tipeRecord: sdmSubTab,
          kodeUnit: logUnit,
          judulAtauKategori: logJudul.trim(),
          detailDeskripsi: logDetail.trim(),
          tindakLanjutAtauFormat: logRtl.trim(),
          statusTindakLanjut: logStatus,
        }),
      });
      setLogJudul('');
      setLogDetail('');
      setLogRtl('');
      onUpdated(res, res.message || 'Catatan berhasil disimpan.');
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Gagal menyimpan catatan.');
    } finally {
      setSavingLog(false);
    }
  };

  const handleDeleteLog = async (idRecord: string) => {
    try {
      const res = await apiFetch<IpiBootstrapBundle & { message?: string }>(`/api/ipi/logs/${idRecord}`, {
        method: 'DELETE',
      });
      setConfirmDeleteId(null);
      onUpdated(res, res.message || 'Catatan dihapus.');
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Gagal menghapus catatan.');
    }
  };

  if (mode === 'sdm') {
    const filteredLogs = logs.filter((l) => l.tipeRecord === sdmSubTab);
    return (
      <div className="space-y-5">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setSdmSubTab('KENDALA_RTL')}
            className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-bold rounded-xl ${
              sdmSubTab === 'KENDALA_RTL'
                ? 'bg-[#064E3B] text-white'
                : 'bg-white dark:bg-[#11221B] border border-[#D8E6DD] dark:border-[#1F352A] text-slate-600 dark:text-emerald-200'
            }`}
          >
            <Wrench className="w-4 h-4" /> Kendala Alkes / Sarpras &amp; RTL ({logs.filter((l) => l.tipeRecord === 'KENDALA_RTL').length})
          </button>
          <button
            type="button"
            onClick={() => setSdmSubTab('SDM_UNIT')}
            className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-bold rounded-xl ${
              sdmSubTab === 'SDM_UNIT'
                ? 'bg-[#064E3B] text-white'
                : 'bg-white dark:bg-[#11221B] border border-[#D8E6DD] dark:border-[#1F352A] text-slate-600 dark:text-emerald-200'
            }`}
          >
            <Users className="w-4 h-4" /> Komposisi SDM Unit ({logs.filter((l) => l.tipeRecord === 'SDM_UNIT').length})
          </button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          <form
            onSubmit={handleSaveLog}
            className="p-5 rounded-2xl bg-white dark:bg-[#11221B] border border-[#D8E6DD] dark:border-[#1F352A] space-y-3.5 h-fit"
          >
            <h3 className="font-bold text-sm text-[#0F1E17] dark:text-white">
              {sdmSubTab === 'SDM_UNIT' ? 'Tambah / Perbarui Data SDM Unit' : 'Laporkan Kendala Alkes / Sarpras'}
            </h3>
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-emerald-200/80 mb-1">Unit</label>
              <select
                value={logUnit}
                onChange={(e) => setLogUnit(e.target.value as IpiUnitCode | 'ALL')}
                className="w-full px-3 py-2 text-sm bg-[#F3F6F4] dark:bg-[#16261F] border border-[#DCE5DF] dark:border-[#243B31] rounded-xl text-[#0F1E17] dark:text-white"
              >
                <option value="ALL">Seluruh Instalasi IPI</option>
                {activeUnits.map((u) => (
                  <option key={u} value={u}>{IPI_UNIT_LABELS[u]}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-emerald-200/80 mb-1">
                {sdmSubTab === 'SDM_UNIT' ? 'Judul Komposisi SDM *' : 'Judul Kendala / Alkes *'}
              </label>
              <input
                type="text"
                required
                value={logJudul}
                onChange={(e) => setLogJudul(e.target.value)}
                placeholder={sdmSubTab === 'SDM_UNIT' ? 'Contoh: Ketenagaan Shift ICU Lt. 3' : 'Contoh: Kalibrasi Ventilator #4'}
                className="w-full px-3 py-2 text-sm bg-[#F3F6F4] dark:bg-[#16261F] border border-[#DCE5DF] dark:border-[#243B31] rounded-xl text-[#0F1E17] dark:text-white"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-emerald-200/80 mb-1">Deskripsi Detail</label>
              <textarea
                rows={3}
                value={logDetail}
                onChange={(e) => setLogDetail(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-[#F3F6F4] dark:bg-[#16261F] border border-[#DCE5DF] dark:border-[#243B31] rounded-xl text-[#0F1E17] dark:text-white"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-emerald-200/80 mb-1">Rencana Tindak Lanjut (RTL)</label>
              <textarea
                rows={2}
                value={logRtl}
                onChange={(e) => setLogRtl(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-[#F3F6F4] dark:bg-[#16261F] border border-[#DCE5DF] dark:border-[#243B31] rounded-xl text-[#0F1E17] dark:text-white"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-emerald-200/80 mb-1">Status</label>
              <select
                value={logStatus}
                onChange={(e) => setLogStatus(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-[#F3F6F4] dark:bg-[#16261F] border border-[#DCE5DF] dark:border-[#243B31] rounded-xl text-[#0F1E17] dark:text-white"
              >
                <option value="Dalam Proses">Dalam Proses</option>
                <option value="Selesai">Selesai / Terpenuhi</option>
                <option value="Eskalasi Manajemen">Eskalasi Manajemen</option>
              </select>
            </div>
            <button
              type="submit"
              disabled={savingLog}
              className="w-full py-2.5 text-sm font-bold rounded-xl bg-[#064E3B] hover:bg-[#065F46] text-white disabled:opacity-50"
            >
              {savingLog ? 'Menyimpan...' : 'Simpan Catatan'}
            </button>
          </form>

          <div className="lg:col-span-2 space-y-3">
            {filteredLogs.length === 0 ? (
              <div className="p-8 rounded-2xl bg-white dark:bg-[#11221B] border border-[#D8E6DD] dark:border-[#1F352A] text-center text-sm text-slate-500">
                Belum ada catatan pada kategori ini.
              </div>
            ) : (
              filteredLogs.map((item) => (
                <div
                  key={item.idRecord}
                  className="p-4 rounded-2xl bg-white dark:bg-[#11221B] border border-[#D8E6DD] dark:border-[#1F352A] space-y-2"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2 mb-1">
                        <span className="px-2 py-0.5 rounded-md text-[10px] font-mono font-bold bg-[#064E3B]/10 text-[#064E3B] dark:bg-emerald-400/15 dark:text-emerald-300">
                          {item.kodeUnit}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded-md text-[10px] font-bold ${
                            item.statusTindakLanjut.includes('Selesai') || item.statusTindakLanjut.includes('Terpenuhi')
                              ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/50 dark:text-emerald-300'
                              : 'bg-amber-100 text-amber-800 dark:bg-amber-900/50 dark:text-amber-300'
                          }`}
                        >
                          {item.statusTindakLanjut}
                        </span>
                      </div>
                      <h4 className="font-bold text-sm text-[#0F1E17] dark:text-white">{item.judulAtauKategori}</h4>
                    </div>
                    {confirmDeleteId === item.idRecord ? (
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleDeleteLog(item.idRecord)}
                          className="px-2.5 py-1 text-xs font-bold rounded-lg bg-rose-600 text-white"
                        >
                          Hapus
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="px-2 py-1 text-xs font-semibold rounded-lg bg-slate-100 dark:bg-[#162920] text-slate-600 dark:text-slate-300"
                        >
                          Batal
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(item.idRecord)}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                        title="Hapus catatan"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                  <p className="text-xs text-slate-600 dark:text-emerald-100/80">{item.detailDeskripsi}</p>
                  {item.tindakLanjutAtauFormat && (
                    <div className="p-2.5 rounded-xl bg-[#F4F9F6] dark:bg-[#162920] text-xs text-[#064E3B] dark:text-emerald-200">
                      <span className="font-bold">RTL:</span> {item.tindakLanjutAtauFormat}
                    </div>
                  )}
                  <p className="text-[11px] text-slate-400">Oleh {item.pembuat}</p>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex items-center gap-2 text-sm font-bold text-[#0F1E17] dark:text-white">
          <ShieldCheck className="w-4 h-4 text-[#15803D]" />
          Observasi Harian 6 Sasaran Keselamatan Pasien (SKP)
        </div>
        <div className="flex items-center gap-2">
          <select
            value={calMonth}
            onChange={(e) => setCalMonth(e.target.value)}
            aria-label="Filter bulan rekap SKP"
            className="px-2.5 py-1.5 text-xs font-semibold bg-white dark:bg-[#16261F] border border-[#DCE5DF] dark:border-[#243B31] rounded-xl text-[#0F1E17] dark:text-white"
          >
            {Array.from({ length: 12 }, (_, i) => {
              const v = String(i + 1).padStart(2, '0');
              return <option key={v} value={v}>Bulan {v}</option>;
            })}
          </select>
          <input
            type="number"
            value={calYear}
            onChange={(e) => setCalYear(Number(e.target.value))}
            aria-label="Filter tahun rekap SKP"
            className="w-20 px-2.5 py-1.5 text-xs font-mono font-semibold bg-white dark:bg-[#16261F] border border-[#DCE5DF] dark:border-[#243B31] rounded-xl text-[#0F1E17] dark:text-white"
          />
        </div>
      </div>

      {/* 6 SKP HARIAN */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
          <form
            onSubmit={handleSaveSkp}
            className="xl:col-span-5 p-5 rounded-2xl bg-white dark:bg-[#11221B] border border-[#D8E6DD] dark:border-[#1F352A] space-y-4 h-fit"
          >
            <h3 className="font-bold text-sm text-[#0F1E17] dark:text-white">
              Input Observasi Harian 6 SKP (Numerator / Denominator)
            </h3>
            <div className="grid grid-cols-3 gap-2.5">
              <div>
                <label className="block text-[11px] font-semibold text-slate-500 mb-1">Tanggal</label>
                <IndoDateInput value={skpTglDmy} onChange={setSkpTglDmy} required />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-500 mb-1">Unit</label>
                <select
                  value={skpUnit}
                  onChange={(e) => setSkpUnit(e.target.value as IpiUnitCode)}
                  className="w-full px-2.5 py-2 text-xs font-semibold bg-[#F3F6F4] dark:bg-[#16261F] border border-[#DCE5DF] dark:border-[#243B31] rounded-xl text-[#0F1E17] dark:text-white"
                >
                  {activeUnits.map((u) => (
                    <option key={u} value={u}>{u}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-500 mb-1">Shift</label>
                <select
                  value={skpSif}
                  onChange={(e) => setSkpSif(e.target.value as ShiftCode)}
                  className="w-full px-2.5 py-2 text-xs font-mono font-semibold bg-[#F3F6F4] dark:bg-[#16261F] border border-[#DCE5DF] dark:border-[#243B31] rounded-xl text-[#0F1E17] dark:text-white"
                >
                  <option value="SIF 1">SIF 1</option>
                  <option value="SIF 2">SIF 2</option>
                  <option value="SIF 3">SIF 3</option>
                </select>
              </div>
            </div>

            <div className="space-y-2.5">
              {(
                [
                  { label: 'SKP 1 · Identifikasi Pasien (100%)', nKey: 'skp1Num', dKey: 'skp1Den' },
                  { label: 'SKP 2 · Komunikasi SBAR/TBAK (95%)', nKey: 'skp2Num', dKey: 'skp2Den' },
                  { label: 'SKP 3 · Keamanan Obat High Alert (100%)', nKey: 'skp3Num', dKey: 'skp3Den' },
                  { label: 'SKP 4 · Tepat Prosedur & Pasien (100%)', nKey: 'skp4Num', dKey: 'skp4Den' },
                  { label: 'SKP 5 · Kebersihan Tangan / PPI (85%)', nKey: 'skp5Num', dKey: 'skp5Den' },
                  { label: 'SKP 6 · Pencegahan Risiko Jatuh (100%)', nKey: 'skp6Num', dKey: 'skp6Den' },
                ] as const
              ).map((item) => (
                <div key={item.nKey} className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-[#F6FAF7] dark:bg-[#162920]">
                  <span className="text-xs font-semibold text-[#0F1E17] dark:text-white">{item.label}</span>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <input
                      type="number"
                      min={0}
                      value={skpVals[item.nKey]}
                      onChange={(e) => setSkpVals((p) => ({ ...p, [item.nKey]: Math.max(0, Number(e.target.value)) }))}
                      className="w-14 px-2 py-1 text-xs font-mono font-bold text-center bg-white dark:bg-[#0F1E17] border border-[#DCE5DF] dark:border-[#243B31] rounded-lg"
                      aria-label={`Numerator ${item.label}`}
                    />
                    <span className="font-mono text-slate-400">/</span>
                    <input
                      type="number"
                      min={0}
                      value={skpVals[item.dKey]}
                      onChange={(e) => setSkpVals((p) => ({ ...p, [item.dKey]: Math.max(0, Number(e.target.value)) }))}
                      className="w-14 px-2 py-1 text-xs font-mono font-bold text-center bg-white dark:bg-[#0F1E17] border border-[#DCE5DF] dark:border-[#243B31] rounded-lg"
                      aria-label={`Denominator ${item.label}`}
                    />
                  </div>
                </div>
              ))}
            </div>

            <button
              type="submit"
              disabled={savingSkp}
              className="w-full py-2.5 text-sm font-bold rounded-xl bg-[#064E3B] hover:bg-[#065F46] text-white disabled:opacity-50"
            >
              {savingSkp ? 'Menyimpan...' : 'Simpan Observasi 6 SKP'}
            </button>
          </form>

          <div className="xl:col-span-7 space-y-4">
            <div className="p-5 rounded-2xl bg-white dark:bg-[#11221B] border border-[#D8E6DD] dark:border-[#1F352A] space-y-3">
              <h3 className="font-bold text-sm text-[#0F1E17] dark:text-white">
                Rekap Capaian 6 SKP · {skpUnit} (Bulan {calMonth}/{calYear})
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {skpSummary.map((s) => (
                  <div key={s.key} className="p-3.5 rounded-xl bg-[#F8FBF9] dark:bg-[#162920] border border-[#DCE8E0] dark:border-[#243B31] flex items-center justify-between gap-2">
                    <div>
                      <p className="text-xs font-bold text-[#0F1E17] dark:text-white">{s.nama}</p>
                      <p className="text-[11px] font-mono text-slate-500 mt-0.5">
                        {s.num} / {s.den} · Target &ge;{s.target}%
                      </p>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="text-base font-mono font-bold text-[#064E3B] dark:text-emerald-300">
                        {s.capaian === null ? 'TDD' : `${s.capaian.toFixed(1)}%`}
                      </p>
                      <span
                        className={`inline-block px-2 py-0.5 rounded text-[10px] font-bold ${
                          s.status === 'TERCAPAI'
                            ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/50 dark:text-emerald-300'
                            : s.status === 'EVALUASI'
                              ? 'bg-rose-100 text-rose-800 dark:bg-rose-900/50 dark:text-rose-300'
                              : 'bg-slate-200 text-slate-700 dark:bg-slate-700 dark:text-slate-300'
                        }`}
                      >
                        {s.status}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="p-5 rounded-2xl bg-white dark:bg-[#11221B] border border-[#D8E6DD] dark:border-[#1F352A] space-y-3">
              <h3 className="font-bold text-sm text-[#0F1E17] dark:text-white">Riwayat Log Observasi 6 SKP Terbaru</h3>
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="bg-[#EEF5F0] dark:bg-[#162920] text-[#064E3B] dark:text-emerald-300">
                      <th className="text-left px-3 py-2 rounded-l-lg">Tanggal</th>
                      <th className="text-left px-2 py-2">Unit/Shift</th>
                      <th className="text-right px-2 py-2">SKP1</th>
                      <th className="text-right px-2 py-2">SKP2</th>
                      <th className="text-right px-2 py-2">SKP5 (PPI)</th>
                      <th className="text-right px-2 py-2">SKP6</th>
                      <th className="text-right px-3 py-2 rounded-r-lg">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E4EFE8] dark:divide-[#1F352A] font-mono">
                    {skpLogs.slice(0, 12).map((row) => (
                      <tr key={row.idLog}>
                        <td className="px-3 py-2">{formatDmy(row.tanggal)}</td>
                        <td className="px-2 py-2 font-sans font-semibold">{row.kodeUnit} · {row.sif}</td>
                        <td className="px-2 py-2 text-right">{row.skp1Num}/{row.skp1Den}</td>
                        <td className="px-2 py-2 text-right">{row.skp2Num}/{row.skp2Den}</td>
                        <td className="px-2 py-2 text-right">{row.skp5Num}/{row.skp5Den}</td>
                        <td className="px-2 py-2 text-right">{row.skp6Num}/{row.skp6Den}</td>
                        <td className="px-3 py-2 text-right">
                          {confirmDeleteId === row.idLog ? (
                            <span className="inline-flex gap-1">
                              <button type="button" onClick={() => handleDeleteSkp(row.idLog)} className="px-2 py-0.5 bg-rose-600 text-white rounded text-[10px] font-sans font-bold">Ya</button>
                              <button type="button" onClick={() => setConfirmDeleteId(null)} className="px-2 py-0.5 bg-slate-200 dark:bg-slate-700 rounded text-[10px] font-sans">Batal</button>
                            </span>
                          ) : (
                            <button type="button" onClick={() => setConfirmDeleteId(row.idLog)} className="text-slate-400 hover:text-rose-600">
                              <Trash2 className="w-3.5 h-3.5 inline" />
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
      </div>
    </div>
  );
}
