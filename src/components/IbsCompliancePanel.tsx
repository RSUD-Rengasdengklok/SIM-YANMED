import { useMemo, useState } from 'react';
import { Check, Plus, Trash2 } from 'lucide-react';
import {
  getIbsWibToday,
  IBS_SHIFTS,
  type IbsKamarOk,
  type IbsKendalaRtl,
  type IbsLingkunganSkpLog,
  type IbsSdmRecord,
  type IbsShift,
  type IbsShiftSensus,
  type IbsTargets,
} from '../shared/ibs';

interface IbsCompliancePanelProps {
  tahun: number;
  bulan: number;
  kamarOk: IbsKamarOk[];
  shiftSensus: IbsShiftSensus[];
  lingkunganLogs: IbsLingkunganSkpLog[];
  sdmRecords: IbsSdmRecord[];
  kendalaRtl: IbsKendalaRtl[];
  targets: IbsTargets;
  canWrite: boolean;
  onSaveShift: (entry: IbsShiftSensus) => Promise<void>;
  onSaveLingkungan: (entry: IbsLingkunganSkpLog) => Promise<void>;
  onSaveSdm: (entry: IbsSdmRecord) => Promise<void>;
  onSaveRtl: (entry: IbsKendalaRtl) => Promise<void>;
  onDeleteRtl: (id: string) => Promise<void>;
}

type CTab = 'shift' | 'env' | 'sdm';

export function IbsCompliancePanel({
  tahun,
  bulan,
  kamarOk,
  shiftSensus,
  lingkunganLogs,
  sdmRecords,
  kendalaRtl,
  targets,
  canWrite,
  onSaveShift,
  onSaveLingkungan,
  onSaveSdm,
  onSaveRtl,
  onDeleteRtl,
}: IbsCompliancePanelProps) {
  const [ctab, setCtab] = useState<CTab>('shift');
  const [shiftDate, setShiftDate] = useState(getIbsWibToday());
  const [shiftName, setShiftName] = useState<IbsShift>('Pagi (07:45-15:45)');
  const [shiftStatus, setShiftStatus] = useState<'Terverifikasi' | 'Valid Nihil'>('Terverifikasi');
  const [shiftNote, setShiftNote] = useState('');
  const [busy, setBusy] = useState(false);

  const [envDraft, setEnvDraft] = useState<Omit<IbsLingkunganSkpLog, 'idLog' | 'periodeBulan' | 'periodeTriwulan' | 'tahun' | 'statusSuhuKelembapan' | 'petugasInput'>>({
    tanggal: getIbsWibToday(),
    shift: 'Pagi (07:45-15:45)',
    kamarOk: kamarOk.find((r) => r.aktif)?.kodeOk || 'OK-1',
    suhuOkC: 21.5,
    kelembapanPersen: 50,
    cekHepaTekanan: true,
    cekMesinAnestesi: true,
    cekCrashCart: true,
    statusDekontaminasiKultur: 'Sesuai',
    skp1Num: 4, skp1Den: 4,
    skp2Num: 4, skp2Den: 4,
    skp3Num: 2, skp3Den: 2,
    skp4Num: 4, skp4Den: 4,
    skp5Num: 19, skp5Den: 20,
    skp6Num: 4, skp6Den: 4,
  });

  const [rtlDraft, setRtlDraft] = useState({
    kategori: 'Operasional',
    masalah: '',
    upayaRtl: '',
    targetWaktu: getIbsWibToday(),
    statusRtl: 'Open' as IbsKendalaRtl['statusRtl'],
  });

  const [sdmEditing, setSdmEditing] = useState<IbsSdmRecord | null>(null);

  const daysInMonth = useMemo(() => new Date(Date.UTC(tahun, bulan, 0)).getUTCDate(), [tahun, bulan]);
  const shiftMap = useMemo(() => {
    const m = new Map<string, IbsShiftSensus>();
    shiftSensus.forEach((s) => m.set(`${s.tanggal}|${s.shift}`, s));
    return m;
  }, [shiftSensus]);

  const monthSdm = useMemo(
    () => sdmRecords.filter((r) => r.tahun === tahun && r.periodeBulan === bulan),
    [sdmRecords, tahun, bulan]
  );

  const monthRtl = useMemo(
    () => kendalaRtl.filter((r) => r.tahun === tahun && r.periodeBulan === bulan),
    [kendalaRtl, tahun, bulan]
  );

  const pct = (n: number, d: number) => (d > 0 ? `${((n / d) * 100).toFixed(1)}%` : 'TDD');

  const handleSubmitShift = async (statusOverride?: 'Terverifikasi' | 'Valid Nihil', dateOverride?: string, shiftOverride?: IbsShift) => {
    setBusy(true);
    try {
      const tgl = dateOverride || shiftDate;
      const sh = shiftOverride || shiftName;
      const st = statusOverride || shiftStatus;
      await onSaveShift({
        idSensus: `SNS-${tgl}-${sh.slice(0, 4)}`,
        tanggal: tgl,
        periodeBulan: Number(tgl.split('-')[1]) || bulan,
        periodeTriwulan: Math.ceil((Number(tgl.split('-')[1]) || bulan) / 3),
        tahun: Number(tgl.split('-')[0]) || tahun,
        shift: sh,
        petugasPj: '',
        totalOpTerlaksana: 0,
        opElektif: 0,
        opCitoJamKerja: 0,
        opCitoLuarJam: 0,
        opDitunda: 0,
        opDibatalkan: 0,
        statusKonfirmasi: st,
        catatanOperan: shiftNote || (st === 'Valid Nihil' ? 'Nihil tindakan operasi pada shift ini.' : 'Shift diverifikasi.'),
        timestampKonfirmasi: new Date().toISOString(),
      });
      setShiftNote('');
    } finally {
      setBusy(false);
    }
  };

  const handleSubmitEnv = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      await onSaveLingkungan({
        ...envDraft,
        idLog: `ENV-${Date.now()}`,
        periodeBulan: bulan,
        periodeTriwulan: Math.ceil(bulan / 3),
        tahun,
        statusSuhuKelembapan: 'Sesuai Standar',
        petugasInput: '',
      });
    } finally {
      setBusy(false);
    }
  };

  const handleSubmitRtl = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rtlDraft.masalah.trim() || !rtlDraft.upayaRtl.trim()) return;
    setBusy(true);
    try {
      await onSaveRtl({
        id: `RTL-${Date.now()}`,
        periodeBulan: bulan,
        tahun,
        pembuat: '',
        ...rtlDraft,
        timestamp: new Date().toISOString(),
      });
      setRtlDraft({ kategori: 'Operasional', masalah: '', upayaRtl: '', targetWaktu: getIbsWibToday(), statusRtl: 'Open' });
    } finally {
      setBusy(false);
    }
  };

  const inputCls =
    'w-full rounded-lg border border-[#DCE7DF] dark:border-[#1E3129] bg-white dark:bg-[#0B1410] px-3 py-1.5 text-xs text-[#0F1E17] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#15803D]/30';
  const labelCls = 'block text-[11px] font-semibold text-[#55695E] dark:text-[#9BB2A5] mb-1';

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap gap-1.5">
        {(
          [
            ['shift', 'Tutup Shift & Matriks 1-31'],
            ['env', 'Lingkungan OK & 6 SKP'],
            ['sdm', 'SDM Bulanan & Permasalahan / RTL'],
          ] as const
        ).map(([k, lbl]) => (
          <button
            key={k}
            type="button"
            onClick={() => setCtab(k)}
            className={`px-3.5 py-2 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer ${
              ctab === k
                ? 'bg-[#15803D] text-white'
                : 'bg-white dark:bg-[#111D18] border border-[#DCE7DF] dark:border-[#1E3129] text-[#55695E] dark:text-[#9BB2A5]'
            }`}
          >
            {lbl}
          </button>
        ))}
      </div>

      {/* TAB 1: Shift 1-31 Matrix */}
      {ctab === 'shift' && (
        <div className="rounded-2xl bg-white dark:bg-[#111D18] border border-[#DCE7DF] dark:border-[#1E3129] p-5 space-y-5">
          {canWrite && (
            <div className="grid grid-cols-1 md:grid-cols-12 gap-3 pb-4 border-b border-[#DCE7DF] dark:border-[#1E3129] items-end">
              <div className="md:col-span-2">
                <label className={labelCls}>Tanggal</label>
                <input type="date" className={inputCls} value={shiftDate} onChange={(e) => setShiftDate(e.target.value)} />
              </div>
              <div className="md:col-span-3">
                <label className={labelCls}>Shift</label>
                <select className={inputCls} value={shiftName} onChange={(e) => setShiftName(e.target.value as IbsShift)}>
                  {IBS_SHIFTS.map((s) => <option key={s} value={s}>{s}</option>)}
                </select>
              </div>
              <div className="md:col-span-2">
                <label className={labelCls}>Status</label>
                <select className={inputCls} value={shiftStatus} onChange={(e) => setShiftStatus(e.target.value as 'Terverifikasi' | 'Valid Nihil')}>
                  <option value="Terverifikasi">Terverifikasi</option>
                  <option value="Valid Nihil">Valid Nihil</option>
                </select>
              </div>
              <div className="md:col-span-3">
                <label className={labelCls}>Catatan Operan</label>
                <input className={inputCls} value={shiftNote} onChange={(e) => setShiftNote(e.target.value)} placeholder="Catatan serah terima..." />
              </div>
              <div className="md:col-span-2">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => handleSubmitShift()}
                  className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-[#15803D] text-white text-xs font-semibold hover:bg-[#116931] cursor-pointer"
                >
                  <Check className="w-3.5 h-3.5" />
                  Tutup Shift
                </button>
              </div>
            </div>
          )}

          <div>
            <h4 className="text-xs font-bold text-[#0F1E17] dark:text-white mb-2">
              Matriks Kepatuhan Tutup Shift 1–{daysInMonth} ({bulan}/{tahun})
            </h4>
            <p className="text-[11px] text-[#55695E] dark:text-[#9BB2A5] mb-3">
              Klik sel kosong untuk menandai cepat <strong>Valid Nihil</strong>. Kode: V = Terverifikasi · N = Valid Nihil · - = Belum Tutup.
            </p>
            <div className="overflow-x-auto">
              <table className="w-full text-[11px] font-mono border-collapse">
                <thead>
                  <tr className="border-b border-[#DCE7DF] dark:border-[#1E3129] text-[#55695E] dark:text-[#9BB2A5]">
                    <th className="py-1.5 pr-2 text-left font-sans font-semibold whitespace-nowrap">Shift</th>
                    {Array.from({ length: daysInMonth }, (_, i) => i + 1).map((d) => (
                      <th key={d} className="py-1.5 px-1 text-center w-7">{d}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EDF3EE] dark:divide-[#192A22]">
                  {IBS_SHIFTS.map((sh) => (
                    <tr key={sh}>
                      <td className="py-2 pr-2 font-sans font-semibold text-[#0F1E17] dark:text-white whitespace-nowrap">{sh.split(' ')[0]}</td>
                      {Array.from({ length: daysInMonth }, (_, i) => i + 1).map((d) => {
                        const tgl = `${tahun}-${String(bulan).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
                        const rec = shiftMap.get(`${tgl}|${sh}`);
                        const code = rec?.statusKonfirmasi === 'Terverifikasi' ? 'V' : rec?.statusKonfirmasi === 'Valid Nihil' ? 'N' : '-';
                        const cls =
                          code === 'V'
                            ? 'bg-emerald-100 text-[#15803D] dark:bg-emerald-950/70 dark:text-[#34D399]'
                            : code === 'N'
                            ? 'bg-sky-100 text-sky-700 dark:bg-sky-950/70 dark:text-sky-300'
                            : 'bg-[#F6FAF7] text-[#9BA8A0] dark:bg-[#0B1410] dark:text-[#4B6157] hover:bg-emerald-50';
                        return (
                          <td key={d} className="p-0.5 text-center">
                            <button
                              type="button"
                              disabled={!canWrite || busy}
                              onClick={() => canWrite && handleSubmitShift(rec ? 'Terverifikasi' : 'Valid Nihil', tgl, sh)}
                              title={`${tgl} · ${sh}: ${rec?.statusKonfirmasi || 'Belum tutup'}`}
                              className={`w-6 h-6 rounded text-[10px] font-bold cursor-pointer ${cls}`}
                            >
                              {code}
                            </button>
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: Lingkungan OK & 6 SKP */}
      {ctab === 'env' && (
        <div className="space-y-5">
          {canWrite && (
            <form onSubmit={handleSubmitEnv} className="rounded-2xl bg-white dark:bg-[#111D18] border border-[#DCE7DF] dark:border-[#1E3129] p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h4 className="text-sm font-bold text-[#0F1E17] dark:text-white">Input Monitoring Lingkungan OK &amp; 6 SKP</h4>
                <span className="text-[11px] font-mono text-[#55695E] dark:text-[#9BB2A5]">
                  Standar: {targets.suhuMin}–{targets.suhuMax}°C · {targets.lembapMin}–{targets.lembapMax}% RH
                </span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                <div>
                  <label className={labelCls}>Tanggal</label>
                  <input type="date" className={inputCls} value={envDraft.tanggal} onChange={(e) => setEnvDraft({ ...envDraft, tanggal: e.target.value })} />
                </div>
                <div>
                  <label className={labelCls}>Kamar OK</label>
                  <select className={inputCls} value={envDraft.kamarOk} onChange={(e) => setEnvDraft({ ...envDraft, kamarOk: e.target.value })}>
                    {kamarOk.filter((r) => r.aktif).map((r) => <option key={r.kodeOk} value={r.kodeOk}>{r.kodeOk}</option>)}
                  </select>
                </div>
                <div>
                  <label className={labelCls}>Suhu (°C)</label>
                  <input type="number" step="0.1" className={inputCls} value={envDraft.suhuOkC} onChange={(e) => setEnvDraft({ ...envDraft, suhuOkC: Number(e.target.value) })} />
                </div>
                <div>
                  <label className={labelCls}>Kelembapan (%)</label>
                  <input type="number" className={inputCls} value={envDraft.kelembapanPersen} onChange={(e) => setEnvDraft({ ...envDraft, kelembapanPersen: Number(e.target.value) })} />
                </div>
                <div>
                  <label className={labelCls}>Dekontaminasi</label>
                  <select className={inputCls} value={envDraft.statusDekontaminasiKultur} onChange={(e) => setEnvDraft({ ...envDraft, statusDekontaminasiKultur: e.target.value as 'Sesuai' | 'Perlu Tindak Lanjut' })}>
                    <option value="Sesuai">Sesuai</option>
                    <option value="Perlu Tindak Lanjut">Perlu Tindak Lanjut</option>
                  </select>
                </div>
              </div>
              <div className="flex flex-wrap gap-5 text-xs text-[#0F1E17] dark:text-white">
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input type="checkbox" checked={envDraft.cekHepaTekanan} onChange={(e) => setEnvDraft({ ...envDraft, cekHepaTekanan: e.target.checked })} />
                  Tekanan Positif HEPA Normal
                </label>
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input type="checkbox" checked={envDraft.cekMesinAnestesi} onChange={(e) => setEnvDraft({ ...envDraft, cekMesinAnestesi: e.target.checked })} />
                  Mesin Anestesi Siap
                </label>
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input type="checkbox" checked={envDraft.cekCrashCart} onChange={(e) => setEnvDraft({ ...envDraft, cekCrashCart: e.target.checked })} />
                  Crash Cart / Defibrilator Siap
                </label>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 pt-3 border-t border-[#EDF3EE] dark:border-[#192A22]">
                {(
                  [
                    ['SKP 1 Identifikasi', 'skp1Num', 'skp1Den'],
                    ['SKP 2 Komunikasi', 'skp2Num', 'skp2Den'],
                    ['SKP 3 High Alert', 'skp3Num', 'skp3Den'],
                    ['SKP 4 Tepat Lokasi', 'skp4Num', 'skp4Den'],
                    ['SKP 5 Hand Hygiene', 'skp5Num', 'skp5Den'],
                    ['SKP 6 Cegah Jatuh', 'skp6Num', 'skp6Den'],
                  ] as const
                ).map(([lbl, nk, dk]) => (
                  <div key={nk} className="space-y-1">
                    <div className="text-[10px] font-semibold text-[#55695E] dark:text-[#9BB2A5] flex justify-between">
                      <span>{lbl}</span>
                      <span className="font-mono text-[#15803D] dark:text-[#34D399]">{pct(envDraft[nk], envDraft[dk])}</span>
                    </div>
                    <div className="grid grid-cols-2 gap-1">
                      <input type="number" min={0} className={inputCls} value={envDraft[nk]} onChange={(e) => setEnvDraft({ ...envDraft, [nk]: Number(e.target.value) })} title="Numerator" />
                      <input type="number" min={0} className={inputCls} value={envDraft[dk]} onChange={(e) => setEnvDraft({ ...envDraft, [dk]: Number(e.target.value) })} title="Denominator" />
                    </div>
                  </div>
                ))}
              </div>
              <div className="flex justify-end">
                <button type="submit" disabled={busy} className="px-4 py-2 rounded-lg bg-[#15803D] text-white text-xs font-semibold hover:bg-[#116931] cursor-pointer">
                  Simpan Log Lingkungan &amp; 6 SKP
                </button>
              </div>
            </form>
          )}

          <div className="rounded-2xl bg-white dark:bg-[#111D18] border border-[#DCE7DF] dark:border-[#1E3129] p-5 overflow-x-auto">
            <h4 className="text-xs font-bold text-[#0F1E17] dark:text-white mb-3">Riwayat Lingkungan OK &amp; SKP</h4>
            <table className="w-full text-xs border-collapse">
              <thead>
                <tr className="border-b border-[#DCE7DF] dark:border-[#1E3129] text-[#55695E] dark:text-[#9BB2A5]">
                  <th className="py-2 pr-3 text-left font-semibold">Tanggal / OK</th>
                  <th className="py-2 px-2 text-right font-semibold">Suhu / RH</th>
                  <th className="py-2 px-2 text-center font-semibold">Status</th>
                  <th className="py-2 px-2 text-center font-semibold">SKP 1</th>
                  <th className="py-2 px-2 text-center font-semibold">SKP 4</th>
                  <th className="py-2 pl-2 text-center font-semibold">SKP 5</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EDF3EE] dark:divide-[#192A22]">
                {lingkunganLogs.map((l) => (
                  <tr key={l.idLog}>
                    <td className="py-2 pr-3 font-mono text-[#0F1E17] dark:text-white">{l.tanggal} · {l.kamarOk}</td>
                    <td className="py-2 px-2 text-right font-mono tabular-nums">{l.suhuOkC}°C · {l.kelembapanPersen}%</td>
                    <td className={`py-2 px-2 text-center font-semibold ${l.statusSuhuKelembapan === 'Sesuai Standar' ? 'text-[#15803D] dark:text-[#34D399]' : 'text-rose-600 dark:text-rose-400'}`}>
                      {l.statusSuhuKelembapan}
                    </td>
                    <td className="py-2 px-2 text-center font-mono">{pct(l.skp1Num, l.skp1Den)}</td>
                    <td className="py-2 px-2 text-center font-mono">{pct(l.skp4Num, l.skp4Den)}</td>
                    <td className="py-2 pl-2 text-center font-mono">{pct(l.skp5Num, l.skp5Den)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 3: SDM & Permasalahan / RTL */}
      {ctab === 'sdm' && (
        <div className="space-y-5">
          <div className="rounded-2xl bg-white dark:bg-[#111D18] border border-[#DCE7DF] dark:border-[#1E3129] p-5 overflow-x-auto">
            <h4 className="text-sm font-bold text-[#0F1E17] dark:text-white mb-3">
              Rekap SDM Bulanan IBS (10 Petugas Resmi) — {bulan}/{tahun}
            </h4>
            <table className="w-full text-xs border-collapse">
              <thead>
                <tr className="border-b border-[#DCE7DF] dark:border-[#1E3129] text-[#55695E] dark:text-[#9BB2A5]">
                  <th className="py-2 pr-3 text-left font-semibold">Nama Petugas</th>
                  <th className="py-2 pr-2 text-left font-semibold">Jabatan</th>
                  <th className="py-2 px-2 text-right font-semibold">HK</th>
                  <th className="py-2 px-2 text-right font-semibold">S/I/C</th>
                  <th className="py-2 px-2 text-right font-semibold">Jml Op</th>
                  <th className="py-2 px-2 text-right font-semibold">Cito Luar</th>
                  <th className="py-2 px-2 text-right font-semibold">On-Call</th>
                  {canWrite && <th className="py-2 pl-2 text-right font-semibold">Ubah</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EDF3EE] dark:divide-[#192A22]">
                {monthSdm.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="py-6 text-center text-[#55695E] dark:text-[#9BB2A5]">
                      Belum ada rekap SDM pada bulan {bulan}/{tahun}.
                    </td>
                  </tr>
                ) : (
                  monthSdm.map((r) => (
                    <tr key={r.id}>
                      <td className="py-2 pr-3 font-medium text-[#0F1E17] dark:text-white">{r.nama}</td>
                      <td className="py-2 pr-2 text-[#55695E] dark:text-[#9BB2A5]">{r.jabatan}</td>
                      <td className="py-2 px-2 text-right font-mono tabular-nums">{r.hariKerja}</td>
                      <td className="py-2 px-2 text-right font-mono tabular-nums">{r.sakit}/{r.izin}/{r.cuti}</td>
                      <td className="py-2 px-2 text-right font-mono tabular-nums font-bold text-[#15803D] dark:text-[#34D399]">{r.jmlOperasi}</td>
                      <td className="py-2 px-2 text-right font-mono tabular-nums">{r.dinasCitoLuarJam}</td>
                      <td className="py-2 px-2 text-right font-mono tabular-nums">{r.jagaOnCall}</td>
                      {canWrite && (
                        <td className="py-2 pl-2 text-right">
                          <button
                            type="button"
                            onClick={() => setSdmEditing({ ...r })}
                            className="text-[#15803D] dark:text-[#34D399] font-semibold cursor-pointer hover:underline"
                          >
                            Edit
                          </button>
                        </td>
                      )}
                    </tr>
                  ))
                )}
              </tbody>
            </table>

            {sdmEditing && (
              <div className="mt-4 pt-4 border-t border-[#DCE7DF] dark:border-[#1E3129] grid grid-cols-2 sm:grid-cols-6 gap-2.5 items-end">
                <div className="col-span-2">
                  <div className="text-xs font-bold text-[#0F1E17] dark:text-white mb-1">{sdmEditing.nama}</div>
                </div>
                <div>
                  <label className={labelCls}>Hari Kerja</label>
                  <input type="number" className={inputCls} value={sdmEditing.hariKerja} onChange={(e) => setSdmEditing({ ...sdmEditing, hariKerja: Number(e.target.value) })} />
                </div>
                <div>
                  <label className={labelCls}>Jml Operasi</label>
                  <input type="number" className={inputCls} value={sdmEditing.jmlOperasi} onChange={(e) => setSdmEditing({ ...sdmEditing, jmlOperasi: Number(e.target.value) })} />
                </div>
                <div>
                  <label className={labelCls}>Cito Luar Jam</label>
                  <input type="number" className={inputCls} value={sdmEditing.dinasCitoLuarJam} onChange={(e) => setSdmEditing({ ...sdmEditing, dinasCitoLuarJam: Number(e.target.value) })} />
                </div>
                <div className="flex gap-1.5">
                  <button
                    type="button"
                    onClick={async () => {
                      await onSaveSdm(sdmEditing);
                      setSdmEditing(null);
                    }}
                    className="flex-1 py-1.5 rounded-lg bg-[#15803D] text-white text-xs font-semibold cursor-pointer"
                  >
                    Simpan
                  </button>
                  <button type="button" onClick={() => setSdmEditing(null)} className="px-2 py-1.5 rounded-lg border border-[#DCE7DF] dark:border-[#1E3129] text-xs cursor-pointer">
                    Tutup
                  </button>
                </div>
              </div>
            )}
          </div>

          <div className="rounded-2xl bg-white dark:bg-[#111D18] border border-[#DCE7DF] dark:border-[#1E3129] p-5 space-y-4">
            <h4 className="text-sm font-bold text-[#0F1E17] dark:text-white">Log Permasalahan &amp; Rencana Tindak Lanjut (PDSA)</h4>
            {canWrite && (
              <form onSubmit={handleSubmitRtl} className="grid grid-cols-1 md:grid-cols-12 gap-2.5 items-end pb-4 border-b border-[#DCE7DF] dark:border-[#1E3129]">
                <div className="md:col-span-2">
                  <label className={labelCls}>Kategori</label>
                  <select className={inputCls} value={rtlDraft.kategori} onChange={(e) => setRtlDraft({ ...rtlDraft, kategori: e.target.value })}>
                    <option value="Operasional">Operasional</option>
                    <option value="Faktor Pasien">Faktor Pasien</option>
                    <option value="Sarana / Alkes">Sarana / Alkes</option>
                    <option value="SDM">SDM</option>
                    <option value="Mutu / SKP">Mutu / SKP</option>
                  </select>
                </div>
                <div className="md:col-span-3">
                  <label className={labelCls}>Permasalahan</label>
                  <input className={inputCls} required value={rtlDraft.masalah} onChange={(e) => setRtlDraft({ ...rtlDraft, masalah: e.target.value })} placeholder="Uraikan kendala..." />
                </div>
                <div className="md:col-span-3">
                  <label className={labelCls}>Upaya / RTL</label>
                  <input className={inputCls} required value={rtlDraft.upayaRtl} onChange={(e) => setRtlDraft({ ...rtlDraft, upayaRtl: e.target.value })} placeholder="Rencana tindak lanjut..." />
                </div>
                <div className="md:col-span-2">
                  <label className={labelCls}>Target Waktu</label>
                  <input type="date" className={inputCls} value={rtlDraft.targetWaktu} onChange={(e) => setRtlDraft({ ...rtlDraft, targetWaktu: e.target.value })} />
                </div>
                <div className="md:col-span-2">
                  <button type="submit" disabled={busy} className="w-full inline-flex items-center justify-center gap-1 py-2 rounded-lg bg-[#15803D] text-white text-xs font-semibold hover:bg-[#116931] cursor-pointer">
                    <Plus className="w-3.5 h-3.5" />
                    Tambah RTL
                  </button>
                </div>
              </form>
            )}
            <div className="space-y-2.5">
              {monthRtl.length === 0 ? (
                <div className="text-xs text-[#55695E] dark:text-[#9BB2A5] py-4 text-center">Belum ada kendala/RTL pada bulan ini.</div>
              ) : (
                monthRtl.map((r) => (
                  <div key={r.id} className="flex flex-wrap items-start justify-between gap-3 py-3 border-b border-[#EDF3EE] dark:border-[#192A22] last:border-b-0">
                    <div className="space-y-0.5 max-w-2xl">
                      <div className="text-[11px] font-semibold text-[#55695E] dark:text-[#9BB2A5]">
                        {r.kategori} · Target <span className="font-mono">{r.targetWaktu}</span> · {r.statusRtl}
                      </div>
                      <div className="text-xs font-bold text-[#0F1E17] dark:text-white">{r.masalah}</div>
                      <div className="text-xs text-[#55695E] dark:text-[#9BB2A5]">RTL: {r.upayaRtl}</div>
                    </div>
                    {canWrite && (
                      <div className="flex items-center gap-2">
                        <select
                          value={r.statusRtl}
                          onChange={(e) => onSaveRtl({ ...r, statusRtl: e.target.value as IbsKendalaRtl['statusRtl'] })}
                          className="rounded-lg border border-[#DCE7DF] dark:border-[#1E3129] bg-[#F6FAF7] dark:bg-[#0B1410] px-2 py-1 text-[11px] font-semibold cursor-pointer"
                        >
                          <option value="Open">Open</option>
                          <option value="Proses">Proses</option>
                          <option value="Selesai">Selesai</option>
                        </select>
                        <button type="button" onClick={() => onDeleteRtl(r.id)} className="p-1.5 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded cursor-pointer">
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
