import { useMemo, useState } from 'react';
import { AlertTriangle, CheckCircle2, ClipboardCheck, Plus, Thermometer, Trash2, Wrench } from 'lucide-react';
import { apiFetch } from '../lib/api';
import {
  extractLabTargets,
  getLabWibToday,
  LAB_SHIFTS,
  type LabQcStatus,
  type LabSdmKendalaLog,
  type LabShift,
  type LabStateBundle,
} from '../shared/lab';

interface LabShiftQcPanelProps {
  state: LabStateBundle;
  canWrite: boolean;
  onRefresh: () => void;
  onToast: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

const QC_OPTIONS: LabQcStatus[] = ['In-Control (OK)', 'Warning', 'Out-of-Control'];

export function LabShiftQcPanel({ state, canWrite, onRefresh, onToast }: LabShiftQcPanelProps) {
  const [sub, setSub] = useState<'SHIFT' | 'PMI' | 'SDM'>('SHIFT');
  const today = getLabWibToday();
  const targets = extractLabTargets(state.referensi);

  // Shift closure state
  const [sTgl, setSTgl] = useState(today);
  const [sSif, setSSif] = useState<LabShift>('SIF 1 Pagi');
  const [sPj, setSPj] = useState(state.referensi.find((r) => r.kategori === 'ANALIS_ATLM')?.nilai || '');
  const [sCatatan, setSCatatan] = useState('');

  const autoPreview = useMemo(() => {
    const txs = state.transactions.filter((t) => t.tanggalDaftar === sTgl && t.sif === sSif);
    const kritis = state.kritisLogs.filter((k) => k.tanggal === sTgl && k.sif === sSif);
    return {
      totalPasien: txs.length,
      totalCito: txs.filter((t) => t.jenisRequest === 'CITO').length,
      totalTest: txs.reduce((s, t) => s + (t.jumlahParameterTest || t.daftarPemeriksaan.length), 0),
      jmlKritis: kritis.length,
      jmlReject: txs.filter((t) => t.statusSampel === 'Reject / Ulang').length,
      jmlRujukan: txs.filter((t) => t.statusRujukanLuar).length,
    };
  }, [state.transactions, state.kritisLogs, sTgl, sSif]);

  const last14Days = useMemo(() => {
    const arr: string[] = [];
    for (let i = 0; i < 14; i++) {
      const d = new Date(`${today}T12:00:00Z`);
      d.setUTCDate(d.getUTCDate() - i);
      arr.push(d.toISOString().slice(0, 10));
    }
    return arr;
  }, [today]);

  // PMI/QC state
  const [qTgl, setQTgl] = useState(today);
  const [qSif, setQSif] = useState<LabShift>('SIF 1 Pagi');
  const [qcHema, setQcHema] = useState<LabQcStatus>('In-Control (OK)');
  const [qcKimia, setQcKimia] = useState<LabQcStatus>('In-Control (OK)');
  const [qcUrin, setQcUrin] = useState<LabQcStatus>('In-Control (OK)');
  const [qcImuno, setQcImuno] = useState<LabQcStatus>('In-Control (OK)');
  const [suhuRuang, setSuhuRuang] = useState(21.5);
  const [suhuKulkas, setSuhuKulkas] = useState(4.5);
  const [nsi, setNsi] = useState(0);
  const [k3Detail, setK3Detail] = useState('Nihil insiden K3.');
  const [skp1Num, setSkp1Num] = useState(15);
  const [skp1Den, setSkp1Den] = useState(15);
  const [skp5Num, setSkp5Num] = useState(15);
  const [skp5Den, setSkp5Den] = useState(15);

  const kulkasOk = suhuKulkas >= targets.suhuKulkasMin && suhuKulkas <= targets.suhuKulkasMax;

  // SDM / Kendala state
  const [tipeRec, setTipeRec] = useState<LabSdmKendalaLog['tipeRecord']>('KENDALA_REAGEN');
  const [judul, setJudul] = useState('');
  const [kategori, setKategori] = useState('Reagen Kimia Klinik');
  const [detail, setDetail] = useState('');
  const [rtl, setRtl] = useState('');
  const [statusRtl, setStatusRtl] = useState<LabSdmKendalaLog['statusRtl']>('Open');

  const saveShift = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canWrite) return;
    try {
      await apiFetch('/api/lab/shifts', {
        method: 'POST',
        body: JSON.stringify({
          tanggal: sTgl,
          sif: sSif,
          petugasPj: sPj,
          totalPasienShift: autoPreview.totalPasien,
          totalCito: autoPreview.totalCito,
          totalTestItem: autoPreview.totalTest,
          jmlNilaiKritis: autoPreview.jmlKritis,
          jmlSampelReject: autoPreview.jmlReject,
          jmlRujukanLuar: autoPreview.jmlRujukan,
          statusKonfirmasi: autoPreview.totalPasien > 0 ? 'Terverifikasi' : 'Valid Nihil',
          catatanOperanAlatReagen: sCatatan.trim() || '-',
        }),
      });
      setSCatatan('');
      onToast(`Tutup ${sSif} (${sTgl}) tersimpan.`, 'success');
      onRefresh();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Gagal menyimpan tutup shift.', 'error');
    }
  };

  const savePmi = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canWrite) return;
    try {
      await apiFetch('/api/lab/pmi-qc', {
        method: 'POST',
        body: JSON.stringify({
          tanggal: qTgl,
          sif: qSif,
          qcHematologi: qcHema,
          qcKimiaKlinik: qcKimia,
          qcUrinalisa: qcUrin,
          qcImunoserologi: qcImuno,
          suhuRuanganC: Number(suhuRuang),
          suhuKulkasReagenC: Number(suhuKulkas),
          insidenTertusukJarumNsi: Number(nsi),
          detailInsidenK3: k3Detail,
          skp1Num: Number(skp1Num),
          skp1Den: Number(skp1Den),
          skp2Num: 0,
          skp2Den: 0,
          skp3Num: 10,
          skp3Den: 10,
          skp5Num: Number(skp5Num),
          skp5Den: Number(skp5Den),
          skp6Num: 10,
          skp6Den: 10,
        }),
      });
      onToast(kulkasOk ? 'Log PMI/QC & suhu tersimpan.' : 'Tersimpan dengan PERINGATAN: suhu kulkas di luar 2–8°C!', kulkasOk ? 'success' : 'info');
      onRefresh();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Gagal menyimpan log PMI/QC.', 'error');
    }
  };

  const saveSdm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canWrite || !judul.trim()) return;
    try {
      await apiFetch('/api/lab/sdm-kendala', {
        method: 'POST',
        body: JSON.stringify({
          tipeRecord: tipeRec,
          periodeBulan: Number(today.split('-')[1]),
          tahun: Number(today.split('-')[0]),
          judulAtauNama: judul.trim(),
          kategoriAtauJabatan: kategori.trim() || '-',
          nilaiAngka1: 0,
          nilaiAngka2: 0,
          detailDeskripsi: detail.trim() || '-',
          rencanaTindakLanjut: rtl.trim() || '-',
          statusRtl,
        }),
      });
      setJudul('');
      setDetail('');
      setRtl('');
      onToast('Log SDM / Kendala & RTL berhasil disimpan.', 'success');
      onRefresh();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Gagal menyimpan log SDM/Kendala.', 'error');
    }
  };

  const deleteSdm = async (id: string) => {
    try {
      await apiFetch(`/api/lab/sdm-kendala/${encodeURIComponent(id)}`, { method: 'DELETE' });
      onToast('Log dihapus.', 'info');
      onRefresh();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Gagal menghapus log.', 'error');
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2 rounded-2xl border border-emerald-900/10 bg-white p-3 shadow-sm dark:border-white/10 dark:bg-[#0D1A15]">
        {([
          ['SHIFT', 'Tutup 3 Shift & Matriks 14 Hari', ClipboardCheck],
          ['PMI', 'PMI/QC Alat, Suhu 2–8°C & K3/SKP', Thermometer],
          ['SDM', 'SDM & Kendala Reagen/Alat (RTL)', Wrench],
        ] as const).map(([id, label, Icon]) => (
          <button
            key={id}
            type="button"
            onClick={() => setSub(id)}
            className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
              sub === id
                ? 'bg-[#064E3B] text-white'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-white/5 dark:text-slate-300'
            }`}
          >
            <Icon className="h-3.5 w-3.5" />
            {label}
          </button>
        ))}
      </div>

      {sub === 'SHIFT' && (
        <div className="grid grid-cols-1 gap-4 xl:grid-cols-5">
          <form onSubmit={saveShift} className="xl:col-span-2 space-y-3 rounded-2xl border border-emerald-900/10 bg-white p-4 shadow-sm dark:border-white/10 dark:bg-[#0D1A15]">
            <h4 className="text-sm font-bold text-slate-900 dark:text-white">Tutup Shift Harian (SIF 1/2/3)</h4>
            <div className="grid grid-cols-2 gap-2.5">
              <input type="date" value={sTgl} onChange={(e) => setSTgl(e.target.value)} className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs dark:border-white/10 dark:bg-[#09130F]" />
              <select value={sSif} onChange={(e) => setSSif(e.target.value as LabShift)} className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs dark:border-white/10 dark:bg-[#09130F]">
                {LAB_SHIFTS.map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
            </div>
            <input placeholder="Petugas PJ Shift" value={sPj} onChange={(e) => setSPj(e.target.value)} className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs dark:border-white/10 dark:bg-[#09130F]" />
            <div className="grid grid-cols-3 gap-2 rounded-xl bg-emerald-50/70 p-3 text-center font-mono text-xs dark:bg-emerald-950/30">
              <div><div className="text-[10px] font-sans text-slate-500">Pasien</div><div className="font-bold text-[#064E3B] dark:text-emerald-300">{autoPreview.totalPasien}</div></div>
              <div><div className="text-[10px] font-sans text-slate-500">Item Test</div><div className="font-bold">{autoPreview.totalTest}</div></div>
              <div><div className="text-[10px] font-sans text-slate-500">CITO</div><div className="font-bold text-rose-600">{autoPreview.totalCito}</div></div>
              <div><div className="text-[10px] font-sans text-slate-500">Kritis</div><div className="font-bold text-rose-600">{autoPreview.jmlKritis}</div></div>
              <div><div className="text-[10px] font-sans text-slate-500">Reject</div><div className="font-bold">{autoPreview.jmlReject}</div></div>
              <div><div className="text-[10px] font-sans text-slate-500">Rujukan</div><div className="font-bold text-amber-600">{autoPreview.jmlRujukan}</div></div>
            </div>
            <textarea rows={3} placeholder="Catatan operan alat, stok reagen, sampel rujukan..." value={sCatatan} onChange={(e) => setSCatatan(e.target.value)} className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs dark:border-white/10 dark:bg-[#09130F]" />
            {canWrite && (
              <button type="submit" className="w-full rounded-xl bg-[#064E3B] py-2 text-xs font-bold text-white hover:bg-[#15803D]">
                Konfirmasi Tutup Shift
              </button>
            )}
          </form>

          <div className="xl:col-span-3 overflow-hidden rounded-2xl border border-emerald-900/10 bg-white shadow-sm dark:border-white/10 dark:bg-[#0D1A15]">
            <div className="border-b border-slate-100 px-4 py-3 dark:border-white/10">
              <h4 className="text-sm font-bold text-slate-900 dark:text-white">Matriks Monitoring 14 Hari (3 Shift)</h4>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-emerald-50/70 text-[11px] uppercase tracking-wider text-[#064E3B] dark:bg-emerald-950/40 dark:text-emerald-200">
                  <tr>
                    <th className="px-3 py-2">Tanggal</th>
                    {LAB_SHIFTS.map((s) => <th key={s} className="px-3 py-2 text-center">{s}</th>)}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-mono text-[11px] dark:divide-white/5">
                  {last14Days.map((d) => (
                    <tr key={d}>
                      <td className="px-3 py-2 font-semibold">{d}</td>
                      {LAB_SHIFTS.map((s) => {
                        const found = state.shiftSensus.find((x) => x.tanggal === d && x.sif === s);
                        return (
                          <td key={s} className="px-3 py-2 text-center">
                            {found ? (
                              <span className="inline-flex items-center gap-1 font-sans font-semibold text-[#15803D] dark:text-[#34D399]">
                                <CheckCircle2 className="h-3.5 w-3.5" /> {found.totalPasienShift} px
                              </span>
                            ) : (
                              <span className="font-sans text-slate-300 dark:text-slate-600">—</span>
                            )}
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

      {sub === 'PMI' && (
        <div className="grid grid-cols-1 gap-4 xl:grid-cols-5">
          <form onSubmit={savePmi} className="xl:col-span-2 space-y-3 rounded-2xl border border-emerald-900/10 bg-white p-4 shadow-sm dark:border-white/10 dark:bg-[#0D1A15]">
            <h4 className="text-sm font-bold text-slate-900 dark:text-white">Input PMI/QC 4 Alat & Suhu Kulkas</h4>
            <div className="grid grid-cols-2 gap-2.5">
              <input type="date" value={qTgl} onChange={(e) => setQTgl(e.target.value)} className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs dark:border-white/10 dark:bg-[#09130F]" />
              <select value={qSif} onChange={(e) => setQSif(e.target.value as LabShift)} className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs dark:border-white/10 dark:bg-[#09130F]">
                {LAB_SHIFTS.map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-2.5 text-xs">
              {([
                ['Hematologi Analyzer', qcHema, setQcHema],
                ['Kimia Klinik Analyzer', qcKimia, setQcKimia],
                ['Urinalisa Analyzer', qcUrin, setQcUrin],
                ['Imunoserologi / Rapid', qcImuno, setQcImuno],
              ] as const).map(([lbl, val, setter]) => (
                <div key={lbl}>
                  <label className="mb-1 block text-[11px] font-semibold text-slate-500">{lbl}</label>
                  <select value={val} onChange={(e) => setter(e.target.value as LabQcStatus)} className="w-full rounded-lg border border-slate-200 px-2 py-1.5 text-xs dark:border-white/10 dark:bg-[#09130F]">
                    {QC_OPTIONS.map((o) => <option key={o} value={o}>{o}</option>)}
                  </select>
                </div>
              ))}
            </div>
            <div className="grid grid-cols-3 gap-2.5">
              <div>
                <label className="mb-1 block text-[11px] font-semibold text-slate-500">Suhu Ruang (°C)</label>
                <input type="number" step="0.1" value={suhuRuang} onChange={(e) => setSuhuRuang(Number(e.target.value))} className="w-full rounded-lg border border-slate-200 px-2 py-1.5 font-mono text-xs dark:border-white/10 dark:bg-[#09130F]" />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-semibold text-slate-500">Kulkas ({targets.suhuKulkasMin}–{targets.suhuKulkasMax}°C)</label>
                <input type="number" step="0.1" value={suhuKulkas} onChange={(e) => setSuhuKulkas(Number(e.target.value))} className={`w-full rounded-lg border px-2 py-1.5 font-mono text-xs font-bold dark:bg-[#09130F] ${kulkasOk ? 'border-emerald-400 text-[#15803D]' : 'border-rose-500 text-rose-600'}`} />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-semibold text-slate-500">Insiden NSI</label>
                <input type="number" min={0} value={nsi} onChange={(e) => setNsi(Number(e.target.value))} className="w-full rounded-lg border border-slate-200 px-2 py-1.5 font-mono text-xs dark:border-white/10 dark:bg-[#09130F]" />
              </div>
            </div>
            {!kulkasOk && (
              <div className="flex items-center gap-2 rounded-lg bg-rose-50 px-3 py-2 text-[11px] font-semibold text-rose-700 dark:bg-rose-950/40 dark:text-rose-300">
                <AlertTriangle className="h-4 w-4 shrink-0" />
                Peringatan Dini: Suhu kulkas reagen ({suhuKulkas}°C) di luar rentang standar {targets.suhuKulkasMin}–{targets.suhuKulkasMax}°C!
              </div>
            )}
            <div className="grid grid-cols-2 gap-2.5 text-[11px]">
              <div className="rounded-lg bg-slate-50 p-2 dark:bg-white/5">
                <span className="font-semibold">SKP 1 Identifikasi</span>
                <div className="mt-1 flex gap-1">
                  <input type="number" value={skp1Num} onChange={(e) => setSkp1Num(Number(e.target.value))} className="w-full rounded border border-slate-200 px-1.5 py-1 font-mono dark:border-white/10 dark:bg-[#09130F]" />
                  <span>/</span>
                  <input type="number" value={skp1Den} onChange={(e) => setSkp1Den(Number(e.target.value))} className="w-full rounded border border-slate-200 px-1.5 py-1 font-mono dark:border-white/10 dark:bg-[#09130F]" />
                </div>
              </div>
              <div className="rounded-lg bg-slate-50 p-2 dark:bg-white/5">
                <span className="font-semibold">SKP 5 Kebersihan Tangan</span>
                <div className="mt-1 flex gap-1">
                  <input type="number" value={skp5Num} onChange={(e) => setSkp5Num(Number(e.target.value))} className="w-full rounded border border-slate-200 px-1.5 py-1 font-mono dark:border-white/10 dark:bg-[#09130F]" />
                  <span>/</span>
                  <input type="number" value={skp5Den} onChange={(e) => setSkp5Den(Number(e.target.value))} className="w-full rounded border border-slate-200 px-1.5 py-1 font-mono dark:border-white/10 dark:bg-[#09130F]" />
                </div>
              </div>
            </div>
            <input placeholder="Detail insiden K3 / NSI (bila ada)" value={k3Detail} onChange={(e) => setK3Detail(e.target.value)} className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs dark:border-white/10 dark:bg-[#09130F]" />
            {canWrite && (
              <button type="submit" className="w-full rounded-xl bg-[#064E3B] py-2 text-xs font-bold text-white hover:bg-[#15803D]">
                Simpan Log PMI/QC & Suhu
              </button>
            )}
          </form>

          <div className="xl:col-span-3 overflow-hidden rounded-2xl border border-emerald-900/10 bg-white shadow-sm dark:border-white/10 dark:bg-[#0D1A15]">
            <div className="border-b border-slate-100 px-4 py-3 dark:border-white/10">
              <h4 className="text-sm font-bold text-slate-900 dark:text-white">Riwayat PMI/QC, Suhu Reagen & NSI</h4>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[660px] text-left text-xs">
                <thead className="bg-emerald-50/70 text-[11px] uppercase tracking-wider text-[#064E3B] dark:bg-emerald-950/40 dark:text-emerald-200">
                  <tr>
                    <th className="px-3 py-2">Tgl / SIF</th>
                    <th className="px-2 py-2 text-center">4 Alat</th>
                    <th className="px-2 py-2 text-center">Kulkas</th>
                    <th className="px-2 py-2 text-center">Ruang</th>
                    <th className="px-2 py-2 text-center">NSI</th>
                    <th className="px-3 py-2 text-center">Status IMU 6</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-mono text-[11px] dark:divide-white/5">
                  {state.pmiQcLogs.map((p) => {
                    const okTemp = p.suhuKulkasReagenC >= targets.suhuKulkasMin && p.suhuKulkasReagenC <= targets.suhuKulkasMax;
                    return (
                      <tr key={p.idLog}>
                        <td className="px-3 py-2">{p.tanggal}<div className="font-sans text-[10px] text-slate-400">{p.sif}</div></td>
                        <td className="px-2 py-2 text-center font-sans text-[10px]">
                          {[p.qcHematologi, p.qcKimiaKlinik, p.qcUrinalisa, p.qcImunoserologi].filter((x) => x === 'In-Control (OK)').length}/4 OK
                        </td>
                        <td className={`px-2 py-2 text-center font-bold ${okTemp ? 'text-[#15803D]' : 'text-rose-600'}`}>{p.suhuKulkasReagenC}°C</td>
                        <td className="px-2 py-2 text-center">{p.suhuRuanganC}°C</td>
                        <td className={`px-2 py-2 text-center font-bold ${p.insidenTertusukJarumNsi > 0 ? 'text-rose-600' : 'text-slate-500'}`}>{p.insidenTertusukJarumNsi}</td>
                        <td className={`px-3 py-2 text-center font-sans font-bold ${p.statusPmiHarian === 'Patuh' ? 'text-[#15803D]' : 'text-rose-600'}`}>{p.statusPmiHarian}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {sub === 'SDM' && (
        <div className="grid grid-cols-1 gap-4 xl:grid-cols-5">
          <form onSubmit={saveSdm} className="xl:col-span-2 space-y-3 rounded-2xl border border-emerald-900/10 bg-white p-4 shadow-sm dark:border-white/10 dark:bg-[#0D1A15]">
            <h4 className="text-sm font-bold text-slate-900 dark:text-white">Catat SDM, Kendala Reagen/Alat & RTL</h4>
            <div className="grid grid-cols-2 gap-2.5">
              <select value={tipeRec} onChange={(e) => setTipeRec(e.target.value as LabSdmKendalaLog['tipeRecord'])} className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs dark:border-white/10 dark:bg-[#09130F]">
                <option value="KENDALA_REAGEN">Kendala Reagen</option>
                <option value="KENDALA_ALAT">Kendala Alat</option>
                <option value="SDM">SDM / ATLM</option>
                <option value="RTL_MUTU">RTL Mutu</option>
              </select>
              <select value={statusRtl} onChange={(e) => setStatusRtl(e.target.value as LabSdmKendalaLog['statusRtl'])} className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs dark:border-white/10 dark:bg-[#09130F]">
                <option value="Open">Open</option>
                <option value="Proses">Proses</option>
                <option value="Selesai">Selesai</option>
              </select>
            </div>
            <input required placeholder="Judul / Nama Item" value={judul} onChange={(e) => setJudul(e.target.value)} className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs dark:border-white/10 dark:bg-[#09130F]" />
            <input placeholder="Kategori / Jabatan" value={kategori} onChange={(e) => setKategori(e.target.value)} className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs dark:border-white/10 dark:bg-[#09130F]" />
            <textarea rows={2} placeholder="Deskripsi kendala / kondisi" value={detail} onChange={(e) => setDetail(e.target.value)} className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs dark:border-white/10 dark:bg-[#09130F]" />
            <textarea rows={2} placeholder="Rencana Tindak Lanjut (RTL)" value={rtl} onChange={(e) => setRtl(e.target.value)} className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs dark:border-white/10 dark:bg-[#09130F]" />
            {canWrite && (
              <button type="submit" className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-[#064E3B] py-2 text-xs font-bold text-white hover:bg-[#15803D]">
                <Plus className="h-3.5 w-3.5" /> Simpan Catatan
              </button>
            )}
          </form>

          <div className="xl:col-span-3 space-y-2.5">
            {state.sdmKendala.map((item) => (
              <div key={item.idRecord} className="rounded-2xl border border-emerald-900/10 bg-white p-4 shadow-sm dark:border-white/10 dark:bg-[#0D1A15]">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#0F766E] dark:text-teal-300">
                      {item.tipeRecord.replace('_', ' ')} • {item.kategoriAtauJabatan}
                    </span>
                    <h5 className="mt-0.5 text-sm font-bold text-slate-900 dark:text-white">{item.judulAtauNama}</h5>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className={`font-mono text-[11px] font-bold ${item.statusRtl === 'Selesai' ? 'text-[#15803D]' : item.statusRtl === 'Proses' ? 'text-amber-600' : 'text-rose-600'}`}>
                      {item.statusRtl}
                    </span>
                    {canWrite && (
                      <button type="button" onClick={() => deleteSdm(item.idRecord)} className="text-slate-400 hover:text-rose-600">
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>
                <p className="mt-1.5 text-xs text-slate-600 dark:text-slate-300">{item.detailDeskripsi}</p>
                <p className="mt-1 text-xs text-[#064E3B] dark:text-emerald-300"><strong>RTL:</strong> {item.rencanaTindakLanjut}</p>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
