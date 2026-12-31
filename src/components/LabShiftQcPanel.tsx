import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  ClipboardCheck,
  Plus,
  RefreshCw,
  ShieldCheck,
  Thermometer,
  Trash2,
  Wrench,
} from 'lucide-react';
import { apiFetch } from '../lib/api';
import { formatDmy } from '../shared/dateUtils';
import {
  computeAutoSensusLabPreview,
  computeLabComplianceMatrix14Days,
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
  onOpenAuditSkp?: () => void;
}

const QC_OPTIONS: LabQcStatus[] = ['In-Control (OK)', 'Warning', 'Out-of-Control'];

export function LabShiftQcPanel({ state, canWrite, onRefresh, onToast, onOpenAuditSkp }: LabShiftQcPanelProps) {
  const [sub, setSub] = useState<'PMI' | 'SDM'>('PMI');
  const today = getLabWibToday();
  const targets = extractLabTargets(state.referensi);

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

  const kulkasOk = suhuKulkas >= targets.suhuKulkasMin && suhuKulkas <= targets.suhuKulkasMax;

  // Konfirmasi Tutup Shift & Matriks 14 Hari
  const [sTgl, setSTgl] = useState(today);
  const [sSif, setSSif] = useState<LabShift>('SIF 1 Pagi');
  const [sPj, setSPj] = useState('');
  const [sCatatan, setSCatatan] = useState('');
  const [sSaving, setSSaving] = useState(false);

  const autoPreview = useMemo(
    () => computeAutoSensusLabPreview(state.transactions, sTgl, sSif),
    [state.transactions, sTgl, sSif]
  );
  const matrix14 = useMemo(
    () => computeLabComplianceMatrix14Days(state.sensusShift || [], state.pmiQcLogs, today),
    [state.sensusShift, state.pmiQcLogs, today]
  );

  const saveSensusShift = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canWrite) return;
    setSSaving(true);
    try {
      const res = await apiFetch<{ updated?: boolean }>('/api/lab/sensus-shift', {
        method: 'POST',
        body: JSON.stringify({
          tanggal: sTgl,
          sif: sSif,
          petugasPj: sPj.trim() || undefined,
          totalPasienShift: autoPreview.totalPasienShift,
          totalCito: autoPreview.totalCito,
          totalTestItem: autoPreview.totalTestItem,
          jmlNilaiKritis: autoPreview.jmlNilaiKritis,
          jmlSampelReject: autoPreview.jmlSampelReject,
          jmlRujukanLuar: autoPreview.jmlRujukanLuar,
          statusKonfirmasi: autoPreview.statusKonfirmasi,
          catatanOperanAlatReagen: sCatatan.trim(),
        }),
      });
      setSCatatan('');
      onToast(
        res.updated
          ? `Konfirmasi Tutup Shift ${sSif} (${formatDmy(sTgl)}) diperbarui.`
          : `Konfirmasi Tutup Shift ${sSif} (${formatDmy(sTgl)}) tersimpan.`,
        'success'
      );
      onRefresh();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Gagal menyimpan konfirmasi tutup shift.', 'error');
    } finally {
      setSSaving(false);
    }
  };

  // SDM / Kendala state
  const [tipeRec, setTipeRec] = useState<LabSdmKendalaLog['tipeRecord']>('KENDALA_REAGEN');
  const [judul, setJudul] = useState('');
  const [kategori, setKategori] = useState('Reagen Kimia Klinik');
  const [detail, setDetail] = useState('');
  const [rtl, setRtl] = useState('');
  const [statusRtl, setStatusRtl] = useState<LabSdmKendalaLog['statusRtl']>('Open');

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
          skp1Num: 0,
          skp1Den: 0,
          skp2Num: 0,
          skp2Den: 0,
          skp3Num: 0,
          skp3Den: 0,
          skp5Num: 0,
          skp5Den: 0,
          skp6Num: 0,
          skp6Den: 0,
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

      {sub === 'PMI' && (
        <div className="space-y-4">
          {/* Konfirmasi Tutup Shift (Pratinjau Otomatis) + Matriks Kepatuhan 14 Hari */}
          <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
            <form
              onSubmit={saveSensusShift}
              className="xl:col-span-5 space-y-3 rounded-2xl border border-emerald-900/10 bg-white p-4 shadow-sm dark:border-white/10 dark:bg-[#0D1A15]"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h4 className="flex items-center gap-1.5 text-sm font-bold text-slate-900 dark:text-white">
                    <ClipboardCheck className="h-4 w-4 text-[#064E3B] dark:text-emerald-300" />
                    Konfirmasi Tutup Shift (Otomatis)
                  </h4>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Ringkasan dihitung otomatis dari transaksi pasien pada tanggal &amp; shift terpilih.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5 text-xs">
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-slate-500 dark:text-slate-400">Tanggal</label>
                  <input
                    type="date"
                    value={sTgl}
                    onChange={(e) => setSTgl(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs dark:border-white/10 dark:bg-[#09130F] dark:text-white"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-slate-500 dark:text-slate-400">Shift</label>
                  <select
                    value={sSif}
                    onChange={(e) => setSSif(e.target.value as LabShift)}
                    className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs dark:border-white/10 dark:bg-[#09130F] dark:text-white"
                  >
                    {LAB_SHIFTS.map((s) => <option key={s} value={s}>{s}</option>)}
                  </select>
                </div>
              </div>

              {/* Pratinjau Otomatis */}
              <div className="rounded-xl border border-emerald-200/70 bg-emerald-50/50 p-3 dark:border-emerald-800/40 dark:bg-emerald-950/25">
                <div className="mb-2 flex items-center justify-between text-[11px]">
                  <span className="font-semibold text-[#064E3B] dark:text-emerald-200">
                    Pratinjau Otomatis · {formatDmy(sTgl)}
                  </span>
                  <span className={`font-bold ${autoPreview.totalPasienShift > 0 ? 'text-[#15803D] dark:text-emerald-300' : 'text-slate-500 dark:text-slate-400'}`}>
                    {autoPreview.statusKonfirmasi}
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-2 text-center font-mono tabular-nums">
                  <div className="border-r border-emerald-200/70 pr-1 dark:border-emerald-800/50">
                    <div className="text-[10px] font-sans text-slate-500 dark:text-slate-400">Pasien</div>
                    <div className="text-sm font-bold text-slate-900 dark:text-white">{autoPreview.totalPasienShift}</div>
                  </div>
                  <div className="border-r border-emerald-200/70 pr-1 dark:border-emerald-800/50">
                    <div className="text-[10px] font-sans text-slate-500 dark:text-slate-400">CITO</div>
                    <div className="text-sm font-bold text-rose-600 dark:text-rose-400">{autoPreview.totalCito}</div>
                  </div>
                  <div>
                    <div className="text-[10px] font-sans text-slate-500 dark:text-slate-400">Item Test</div>
                    <div className="text-sm font-bold text-[#0F766E] dark:text-teal-300">{autoPreview.totalTestItem}</div>
                  </div>
                  <div className="border-r border-t border-emerald-200/70 pt-1.5 pr-1 dark:border-emerald-800/50">
                    <div className="text-[10px] font-sans text-slate-500 dark:text-slate-400">Kritis</div>
                    <div className="text-xs font-bold text-amber-700 dark:text-amber-300">{autoPreview.jmlNilaiKritis}</div>
                  </div>
                  <div className="border-r border-t border-emerald-200/70 pt-1.5 pr-1 dark:border-emerald-800/50">
                    <div className="text-[10px] font-sans text-slate-500 dark:text-slate-400">Reject</div>
                    <div className="text-xs font-bold text-slate-700 dark:text-slate-200">{autoPreview.jmlSampelReject}</div>
                  </div>
                  <div className="border-t border-emerald-200/70 pt-1.5 dark:border-emerald-800/50">
                    <div className="text-[10px] font-sans text-slate-500 dark:text-slate-400">Rujukan</div>
                    <div className="text-xs font-bold text-sky-700 dark:text-sky-300">{autoPreview.jmlRujukanLuar}</div>
                  </div>
                </div>
              </div>

              <div className="space-y-2 text-xs">
                <input
                  value={sPj}
                  onChange={(e) => setSPj(e.target.value)}
                  placeholder="Nama Petugas PJ Shift (opsional, otomatis akun aktif)"
                  className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs dark:border-white/10 dark:bg-[#09130F] dark:text-white"
                />
                <textarea
                  rows={2}
                  value={sCatatan}
                  onChange={(e) => setSCatatan(e.target.value)}
                  placeholder="Catatan operan alat / stok reagen / kendala shift"
                  className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs dark:border-white/10 dark:bg-[#09130F] dark:text-white"
                />
              </div>

              {canWrite && (
                <button
                  type="submit"
                  disabled={sSaving}
                  className="w-full rounded-xl bg-[#064E3B] py-2 text-xs font-bold text-white hover:bg-[#15803D] disabled:opacity-50"
                >
                  {sSaving ? 'Menyimpan...' : 'Simpan Konfirmasi Tutup Shift'}
                </button>
              )}
            </form>

            {/* Matriks Kepatuhan 14 Hari */}
            <div className="xl:col-span-7 overflow-hidden rounded-2xl border border-emerald-900/10 bg-white shadow-sm dark:border-white/10 dark:bg-[#0D1A15]">
              <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3 dark:border-white/10">
                <div>
                  <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                    Matriks Kepatuhan 3 Shift &amp; PMI/QC (14 Hari Terakhir)
                  </h4>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Hijau = Terkonfirmasi / Patuh · Kuning = Evaluasi · Merah = Belum diisi.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={onRefresh}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-100 dark:border-white/10 dark:text-slate-200 dark:hover:bg-white/5"
                >
                  <RefreshCw className="h-3 w-3" /> Muat Ulang
                </button>
              </div>
              <div className="overflow-x-auto max-h-[320px] overflow-y-auto">
                <table className="w-full min-w-[520px] border-collapse text-center text-xs tabular-nums">
                  <thead className="sticky top-0 bg-emerald-50/90 text-[11px] font-semibold uppercase tracking-wide text-[#064E3B] dark:bg-[#0B231A] dark:text-emerald-200">
                    <tr>
                      <th className="px-3 py-2 text-left">Tanggal</th>
                      <th className="px-2 py-2">SIF 1 Pagi</th>
                      <th className="px-2 py-2">SIF 2 Sore</th>
                      <th className="px-2 py-2">SIF 3 Malam</th>
                      <th className="px-2 py-2">PMI/QC &amp; Suhu</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-[11px] dark:divide-white/5">
                    {matrix14.map((row) => {
                      const renderShiftCell = (st: 'TERKONFIRMASI' | 'BELUM', cnt: number) =>
                        st === 'TERKONFIRMASI' ? (
                          <span className="font-semibold text-[#15803D] dark:text-emerald-300">OK ({cnt})</span>
                        ) : (
                          <span className="font-medium text-rose-600/80 dark:text-rose-400">Belum</span>
                        );
                      return (
                        <tr key={row.tanggal} className="hover:bg-slate-50/60 dark:hover:bg-white/[0.02]">
                          <td className="px-3 py-1.5 text-left font-mono font-medium text-slate-700 dark:text-slate-200">
                            {formatDmy(row.tanggal)}
                          </td>
                          <td className="px-2 py-1.5">{renderShiftCell(row.sif1, row.sif1Pasien)}</td>
                          <td className="px-2 py-1.5">{renderShiftCell(row.sif2, row.sif2Pasien)}</td>
                          <td className="px-2 py-1.5">{renderShiftCell(row.sif3, row.sif3Pasien)}</td>
                          <td className="px-2 py-1.5">
                            {row.pmi === 'PATUH' ? (
                              <span className="font-semibold text-[#15803D] dark:text-emerald-300">
                                Patuh{row.suhuKulkas !== undefined ? ` (${row.suhuKulkas}°C)` : ''}
                              </span>
                            ) : row.pmi === 'EVALUASI' ? (
                              <span className="font-semibold text-amber-700 dark:text-amber-300">
                                Evaluasi{row.suhuKulkas !== undefined ? ` (${row.suhuKulkas}°C)` : ''}
                              </span>
                            ) : (
                              <span className="font-medium text-rose-600/80 dark:text-rose-400">Belum</span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 xl:grid-cols-5">
            <form onSubmit={savePmi} className="xl:col-span-2 space-y-3 rounded-2xl border border-emerald-900/10 bg-white p-4 shadow-sm dark:border-white/10 dark:bg-[#0D1A15]">
              <h4 className="text-sm font-bold text-slate-900 dark:text-white">Input PMI/QC 4 Alat &amp; Suhu Kulkas</h4>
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
            <div className="rounded-xl border border-emerald-200/80 bg-emerald-50/70 p-3 text-xs dark:border-emerald-800/50 dark:bg-emerald-950/30">
              <div className="flex items-start gap-2">
                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#064E3B] dark:text-emerald-300" />
                <div className="space-y-1">
                  <p className="font-semibold text-[#064E3B] dark:text-emerald-200">
                    Input Kepatuhan SKP Kini Terintegrasi
                  </p>
                  <p className="text-[11px] leading-relaxed text-slate-600 dark:text-slate-300">
                    <strong>SKP 1, 3, 5, dan 6</strong> dicatat per observasi petugas pada tab <strong>Audit SKP Petugas</strong>, sedangkan <strong>SKP 2</strong> otomatis tersinkron dari log <strong>Nilai Kritis TBAK</strong>.
                  </p>
                  {onOpenAuditSkp && (
                    <button
                      type="button"
                      onClick={onOpenAuditSkp}
                      className="mt-1 inline-flex items-center gap-1 rounded-lg bg-[#064E3B] px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-[#15803D]"
                    >
                      Buka Audit SKP Petugas <ArrowRight className="h-3 w-3" />
                    </button>
                  )}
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
