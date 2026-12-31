import { useMemo, useState } from 'react';
import { Download, FileSpreadsheet, Plus, Trash2 } from 'lucide-react';
import { apiFetch } from '../lib/api';

import {
  computeLabFormatNuha83,
  computeLabRekapAnalisDokter,
  computeLabRekapKategori,
  computeLabRekapRujukanBdrs,
  formatPctTdd,
  formatRupiah,
  getLabWibToday,
  hitungDurasiMenitLintasMalam,
  LAB_SHIFTS,
  safeRateTdd,
  type LabShift,
  type LabStateBundle,
} from '../shared/lab';

interface LabHistoryPanelProps {
  mode: 'tbak' | 'rekap';
  state: LabStateBundle;
  filterYear: number;
  filterMonth: number;
  canWrite: boolean;
  canDelete: boolean;
  onRefresh: () => void;
  onToast: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

type RekapTab = 'LOG' | 'KATEGORI' | 'NUHA83' | 'ANALIS_DOKTER' | 'RUJUKAN_BDRS';

export function LabHistoryPanel({
  mode,
  state,
  filterYear,
  filterMonth,
  canWrite,
  canDelete,
  onRefresh,
  onToast,
}: LabHistoryPanelProps) {
  const [rekapTab, setRekapTab] = useState<RekapTab>('LOG');
  const [search, setSearch] = useState('');

  // Quick TBAK manual form
  const kritisParams = state.referensi.filter((r) => r.kategori === 'NILAI_KRITIS');
  const [tgl, setTgl] = useState(getLabWibToday());
  const [sif, setSif] = useState<LabShift>('SIF 1 Pagi');
  const [noRm, setNoRm] = useState('');
  const [namaPasien, setNamaPasien] = useState('');
  const [ruangan, setRuangan] = useState('IGD');
  const [param, setParam] = useState(kritisParams[0]?.nilai || '');
  const [nilai, setNilai] = useState('');
  const [jamValid, setJamValid] = useState('08:00');
  const [jamLapor, setJamLapor] = useState('08:15');
  const [penerima, setPenerima] = useState('');
  const [tbakOk, setTbakOk] = useState(true);

  const periodeLabel = `${String(filterMonth).padStart(2, '0')}/${filterYear}`;

  const txFiltered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return state.transactions.filter((t) => {
      if (t.tahun !== filterYear) return false;
      if (!q) return true;
      return (
        t.namaPasien.toLowerCase().includes(q) ||
        t.noRm.toLowerCase().includes(q) ||
        t.daftarPemeriksaan.some((x) => x.toLowerCase().includes(q))
      );
    });
  }, [state.transactions, filterYear, search]);

  const rekapKategori = useMemo(
    () => computeLabRekapKategori(txFiltered, state.masterTests),
    [txFiltered, state.masterTests]
  );
  const rekapNuha83 = useMemo(
    () => computeLabFormatNuha83(txFiltered, state.masterTests),
    [txFiltered, state.masterTests]
  );
  const rekapAnalisDokter = useMemo(
    () => computeLabRekapAnalisDokter(txFiltered),
    [txFiltered]
  );
  const rekapRujukanBdrs = useMemo(
    () => computeLabRekapRujukanBdrs(txFiltered),
    [txFiltered]
  );

  const handleAddTbak = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canWrite) return;
    const durasi = hitungDurasiMenitLintasMalam(jamValid, jamLapor) ?? 0;
    try {
      await apiFetch('/api/lab/kritis', {
        method: 'POST',
        body: JSON.stringify({
          idTransaksi: `MANUAL-${Date.now()}`,
          tanggal: tgl,
          sif,
          noRm: noRm.trim() || '-',
          namaPasien: namaPasien.trim() || '-',
          instalasiRuangan: ruangan,
          parameterKritis: param,
          nilaiHasilKritis: nilai.trim() || '-',
          jamHasilValidasi: jamValid,
          jamLaporUnitDpjp: jamLapor,
          durasiLaporMenit: durasi,
          metodeTbakLengkap: tbakOk,
          namaPenerimaLaporan: penerima.trim() || '-',
          jamKonfirmasiDpjp: jamLapor,
          catatanTindakLanjut: 'Input langsung Log TBAK.',
        }),
      });
      setNoRm('');
      setNamaPasien('');
      setNilai('');
      setPenerima('');
      onToast(`Log Nilai Kritis TBAK tersimpan (${durasi} mnt).`, 'success');
      onRefresh();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Gagal menambah log TBAK.', 'error');
    }
  };

  const handleDeleteTbak = async (id: string) => {
    if (!canDelete) return;
    try {
      await apiFetch(`/api/lab/kritis/${encodeURIComponent(id)}`, { method: 'DELETE' });
      onToast('Log TBAK dihapus.', 'info');
      onRefresh();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Gagal menghapus log TBAK.', 'error');
    }
  };

  const exportCurrentRekap = async (format: 'CSV' | 'PDF') => {
    const { downloadLabCsv, exportLabRekapPdf } = await import('../lib/labExports');
    if (rekapTab === 'LOG') {
      const headers = ['Tanggal', 'SIF', 'No RM', 'Pasien', 'Instalasi', 'Request', 'Pemeriksaan', 'TAT (mnt)', 'Status TAT', 'Tarif'];
      const rows = txFiltered.map((t) => [t.tanggalDaftar, t.sif, t.noRm, t.namaPasien, t.instalasiAsal, t.jenisRequest, t.daftarPemeriksaan.join('; '), t.tatMenit ?? '-', t.statusTat, t.estimasiTarifRikjang]);
      if (format === 'CSV') downloadLabCsv(`Log_Transaksi_Lab_${filterYear}.csv`, headers, rows);
      else exportLabRekapPdf('Log Transaksi Lab', periodeLabel, headers, rows.map((r) => r.map((c) => String(c ?? '-'))));
    } else if (rekapTab === 'KATEGORI') {
      const headers = ['Kategori', 'Total Test', 'Rajal', 'IGD/PONEK', 'Ranap/ICU', 'Rujukan', 'Estimasi Omzet (Rp)'];
      const rows = rekapKategori.map((r) => [r.kategori, r.totalTest, r.rajal, r.igd, r.ranap, r.rujukan, r.omzetRp]);
      if (format === 'CSV') downloadLabCsv(`Rekap_9_Kategori_${filterYear}.csv`, headers, rows);
      else exportLabRekapPdf('Rekap 9 Kategori Lab', periodeLabel, headers, rows);
    } else if (rekapTab === 'NUHA83') {
      const headers = ['Kode', 'Nama Pemeriksaan', 'Kategori', 'Rujukan', 'Rajal', 'IGD', 'Ranap', 'Total', 'Omzet (Rp)'];
      const rows = rekapNuha83.map((r) => [r.kodeTest, r.namaPemeriksaan, r.kategori, r.isRujukan ? 'Ya' : 'Internal', r.rajal, r.igd, r.ranap, r.total, r.omzetRp]);
      if (format === 'CSV') downloadLabCsv(`Format_NUHA_Per_Item_Test_${filterYear}.csv`, headers, rows);
      else exportLabRekapPdf('Format NUHA Per Item Test', periodeLabel, headers, rows);
    } else if (rekapTab === 'ANALIS_DOKTER') {
      const headers = ['Analis/ATLM', 'Pasien', 'Item Test', 'CITO', 'TAT Patuh'];
      const rows = rekapAnalisDokter.analis.map((a) => [a.nama, a.totalPasien, a.totalTest, a.cito, formatPctTdd(safeRateTdd(a.patuhTat, a.denTat))]);
      if (format === 'CSV') downloadLabCsv(`Rekap_Analis_${filterYear}.csv`, headers, rows);
      else exportLabRekapPdf('Produktivitas Analis ATLM', periodeLabel, headers, rows);
    } else {
      const headers = ['Tujuan Rujukan', 'Kasus', 'Item Test', 'Estimasi Omzet (Rp)'];
      const rows = rekapRujukanBdrs.rujukan.map((r) => [r.tujuan, r.totalKasus, r.totalItem, r.omzetRp]);
      if (format === 'CSV') downloadLabCsv(`Rekap_Rujukan_${filterYear}.csv`, headers, rows);
      else exportLabRekapPdf('Rujukan Eksternal & BDRS', periodeLabel, headers, rows);
    }
    onToast(`Ekspor ${format} berhasil diunduh.`, 'success');
  };

  if (mode === 'tbak') {
    const patuhCount = state.kritisLogs.filter((k) => k.statusKepatuhan30Mnt === 'Patuh').length;
    const pct = safeRateTdd(patuhCount, state.kritisLogs.length);
    return (
      <div className="space-y-4">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="rounded-2xl border border-emerald-900/10 bg-white p-4 dark:border-white/10 dark:bg-[#0D1A15]">
            <p className="text-xs text-slate-500">Total Laporan Kritis</p>
            <p className="mt-1 font-mono text-2xl font-bold text-slate-900 dark:text-white">{state.kritisLogs.length}</p>
          </div>
          <div className="rounded-2xl border border-emerald-900/10 bg-white p-4 dark:border-white/10 dark:bg-[#0D1A15]">
            <p className="text-xs text-slate-500">Patuh ≤30 Menit TBAK</p>
            <p className="mt-1 font-mono text-2xl font-bold text-[#15803D] dark:text-[#34D399]">{patuhCount}</p>
          </div>
          <div className="rounded-2xl border border-emerald-900/10 bg-white p-4 dark:border-white/10 dark:bg-[#0D1A15]">
            <p className="text-xs text-slate-500">Capaian INM 1 (TDD)</p>
            <p className="mt-1 font-mono text-2xl font-bold text-[#064E3B] dark:text-emerald-300">{formatPctTdd(pct)}</p>
          </div>
        </div>

        {canWrite && (
          <form onSubmit={handleAddTbak} className="rounded-2xl border border-emerald-900/10 bg-white p-4 shadow-sm dark:border-white/10 dark:bg-[#0D1A15]">
            <h4 className="mb-3 text-xs font-bold uppercase tracking-wider text-[#064E3B] dark:text-emerald-300">Tambah Log Nilai Kritis TBAK</h4>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-5">
              <input type="date" value={tgl} onChange={(e) => setTgl(e.target.value)} className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs dark:border-white/10 dark:bg-[#09130F]" />
              <select value={sif} onChange={(e) => setSif(e.target.value as LabShift)} className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs dark:border-white/10 dark:bg-[#09130F]">
                {LAB_SHIFTS.map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
              <input placeholder="No. RM" value={noRm} onChange={(e) => setNoRm(e.target.value)} className="rounded-lg border border-slate-200 px-2.5 py-1.5 font-mono text-xs dark:border-white/10 dark:bg-[#09130F]" />
              <input placeholder="Nama Pasien" value={namaPasien} onChange={(e) => setNamaPasien(e.target.value)} className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs dark:border-white/10 dark:bg-[#09130F]" />
              <input placeholder="Unit / Ruangan" value={ruangan} onChange={(e) => setRuangan(e.target.value)} className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs dark:border-white/10 dark:bg-[#09130F]" />
              <select value={param} onChange={(e) => setParam(e.target.value)} className="lg:col-span-2 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs dark:border-white/10 dark:bg-[#09130F]">
                {kritisParams.map((k) => <option key={k.id} value={k.nilai}>{k.nilai}</option>)}
              </select>
              <input placeholder="Nilai Kritis" value={nilai} onChange={(e) => setNilai(e.target.value)} className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs dark:border-white/10 dark:bg-[#09130F]" />
              <input type="time" value={jamValid} onChange={(e) => setJamValid(e.target.value)} title="Jam Hasil Validasi" className="rounded-lg border border-slate-200 px-2.5 py-1.5 font-mono text-xs dark:border-white/10 dark:bg-[#09130F]" />
              <input type="time" value={jamLapor} onChange={(e) => setJamLapor(e.target.value)} title="Jam Lapor Unit/DPJP" className="rounded-lg border border-slate-200 px-2.5 py-1.5 font-mono text-xs dark:border-white/10 dark:bg-[#09130F]" />
            </div>
            <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-3">
                <input placeholder="Penerima laporan (dr./Ns.)" value={penerima} onChange={(e) => setPenerima(e.target.value)} className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs dark:border-white/10 dark:bg-[#09130F]" />
                <label className="flex items-center gap-1.5 text-xs">
                  <input type="checkbox" checked={tbakOk} onChange={(e) => setTbakOk(e.target.checked)} />
                  TBaK Lengkap
                </label>
              </div>
              <button type="submit" className="inline-flex items-center gap-1 rounded-xl bg-rose-600 px-3.5 py-1.5 text-xs font-bold text-white hover:bg-rose-700">
                <Plus className="h-3.5 w-3.5" /> Catat TBAK
              </button>
            </div>
          </form>
        )}

        <div className="overflow-hidden rounded-2xl border border-emerald-900/10 bg-white shadow-sm dark:border-white/10 dark:bg-[#0D1A15]">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[780px] text-left text-xs">
              <thead className="bg-emerald-50/70 text-[11px] uppercase tracking-wider text-[#064E3B] dark:bg-emerald-950/40 dark:text-emerald-200">
                <tr>
                  <th className="px-3 py-2.5">Tanggal / SIF</th>
                  <th className="px-3 py-2.5">Pasien</th>
                  <th className="px-3 py-2.5">Parameter & Nilai</th>
                  <th className="px-3 py-2.5 text-center">Valid → Lapor</th>
                  <th className="px-3 py-2.5 text-center">Durasi</th>
                  <th className="px-3 py-2.5">Penerima</th>
                  <th className="px-3 py-2.5 text-center">Status INM 1</th>
                  {canDelete && <th className="px-2 py-2.5" />}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-white/5">
                {state.kritisLogs.map((k) => (
                  <tr key={k.idKritis} className="hover:bg-emerald-50/30 dark:hover:bg-white/[0.03]">
                    <td className="px-3 py-2 font-mono text-[11px]">{k.tanggal}<div className="text-slate-400">{k.sif}</div></td>
                    <td className="px-3 py-2"><div className="font-semibold">{k.namaPasien}</div><div className="font-mono text-[10px] text-slate-400">{k.noRm} • {k.instalasiRuangan}</div></td>
                    <td className="px-3 py-2"><div>{k.parameterKritis}</div><div className="font-mono text-[11px] font-bold text-rose-600 dark:text-rose-400">{k.nilaiHasilKritis}</div></td>
                    <td className="px-3 py-2 text-center font-mono text-[11px]">{k.jamHasilValidasi} → {k.jamLaporUnitDpjp}</td>
                    <td className="px-3 py-2 text-center font-mono font-bold">{k.durasiLaporMenit} mnt</td>
                    <td className="px-3 py-2 text-[11px]">{k.namaPenerimaLaporan}<div className="text-slate-400">{k.metodeTbakLengkap ? 'TBaK lengkap' : 'Tidak lengkap'}</div></td>
                    <td className={`px-3 py-2 text-center font-bold ${k.statusKepatuhan30Mnt === 'Patuh' ? 'text-[#15803D] dark:text-[#34D399]' : 'text-rose-600 dark:text-rose-400'}`}>
                      {k.statusKepatuhan30Mnt}
                    </td>
                    {canDelete && (
                      <td className="px-2 py-2">
                        <button type="button" onClick={() => handleDeleteTbak(k.idKritis)} className="text-slate-400 hover:text-rose-600">
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-emerald-900/10 bg-white p-3.5 shadow-sm dark:border-white/10 dark:bg-[#0D1A15]">
        <div className="flex flex-wrap gap-1.5">
          {([
            ['LOG', 'Log Transaksi'],
            ['KATEGORI', 'Rekap 9 Kategori'],
            ['NUHA83', 'Format NUHA Per Item Test'],
            ['ANALIS_DOKTER', 'Analis & Dokter'],
            ['RUJUKAN_BDRS', 'Rujukan & BDRS'],
          ] as Array<[RekapTab, string]>).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setRekapTab(id)}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                rekapTab === id
                  ? 'bg-[#064E3B] text-white'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-white/5 dark:text-slate-300'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari pasien / RM / test..."
            className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs dark:border-white/10 dark:bg-[#09130F]"
          />
          <button type="button" onClick={() => exportCurrentRekap('CSV')} className="inline-flex items-center gap-1 rounded-lg border border-emerald-700/30 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-[#064E3B] hover:bg-emerald-100 dark:bg-emerald-950/40 dark:text-emerald-200">
            <FileSpreadsheet className="h-3.5 w-3.5" /> CSV
          </button>
          <button type="button" onClick={() => exportCurrentRekap('PDF')} className="inline-flex items-center gap-1 rounded-lg bg-[#064E3B] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#15803D]">
            <Download className="h-3.5 w-3.5" /> PDF
          </button>
        </div>
      </div>

      <div className="overflow-hidden rounded-2xl border border-emerald-900/10 bg-white shadow-sm dark:border-white/10 dark:bg-[#0D1A15]">
        <div className="overflow-x-auto">
          {rekapTab === 'LOG' && (
            <table className="w-full min-w-[820px] text-left text-xs">
              <thead className="bg-emerald-50/70 text-[11px] uppercase tracking-wider text-[#064E3B] dark:bg-emerald-950/40 dark:text-emerald-200">
                <tr>
                  <th className="px-3 py-2.5">Tanggal / SIF</th>
                  <th className="px-3 py-2.5">No. RM / Pasien</th>
                  <th className="px-3 py-2.5">Instalasi</th>
                  <th className="px-3 py-2.5">Pemeriksaan</th>
                  <th className="px-3 py-2.5 text-center">TAT</th>
                  <th className="px-3 py-2.5 text-right">Tarif</th>
                  <th className="px-3 py-2.5 text-center">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-white/5">
                {txFiltered.map((t) => (
                  <tr key={t.idTransaksi} className="hover:bg-emerald-50/30 dark:hover:bg-white/[0.03]">
                    <td className="px-3 py-2 font-mono text-[11px]">{t.tanggalDaftar}<div className="text-slate-400">{t.sif}</div></td>
                    <td className="px-3 py-2"><div className="font-semibold">{t.namaPasien}</div><div className="font-mono text-[10px] text-slate-400">{t.noRm}</div></td>
                    <td className="px-3 py-2 text-[11px]">{t.instalasiAsal}<div className="text-slate-400">{t.asuransiJaminan}</div></td>
                    <td className="px-3 py-2 text-[11px] max-w-xs truncate" title={t.daftarPemeriksaan.join(', ')}>{t.daftarPemeriksaan.join(', ')}</td>
                    <td className="px-3 py-2 text-center font-mono text-[11px]">{t.tatMenit === null ? '-' : `${t.tatMenit}/${t.targetTatMenit} mnt`}<div className={t.statusTat === 'Patuh' ? 'text-[#15803D]' : t.statusTat === 'Tidak Patuh' ? 'text-rose-600' : 'text-slate-400'}>{t.statusTat}</div></td>
                    <td className="px-3 py-2 text-right font-mono text-[11px]">{formatRupiah(t.estimasiTarifRikjang)}</td>
                    <td className="px-3 py-2 text-center text-[11px] font-semibold">{t.statusSampel}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {rekapTab === 'KATEGORI' && (
            <table className="w-full min-w-[680px] text-left text-xs">
              <thead className="bg-emerald-50/70 text-[11px] uppercase tracking-wider text-[#064E3B] dark:bg-emerald-950/40 dark:text-emerald-200">
                <tr>
                  <th className="px-3 py-2.5">Kategori Pemeriksaan</th>
                  <th className="px-3 py-2.5 text-center">Rajal</th>
                  <th className="px-3 py-2.5 text-center">IGD/PONEK</th>
                  <th className="px-3 py-2.5 text-center">Ranap/ICU</th>
                  <th className="px-3 py-2.5 text-center">Rujukan</th>
                  <th className="px-3 py-2.5 text-center">Total Item</th>
                  <th className="px-3 py-2.5 text-right">Estimasi Omzet</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-mono tabular-nums dark:divide-white/5">
                {rekapKategori.map((r) => (
                  <tr key={r.kategori}>
                    <td className="px-3 py-2 font-sans font-semibold">{r.kategori}</td>
                    <td className="px-3 py-2 text-center">{r.rajal}</td>
                    <td className="px-3 py-2 text-center">{r.igd}</td>
                    <td className="px-3 py-2 text-center">{r.ranap}</td>
                    <td className="px-3 py-2 text-center text-amber-600">{r.rujukan}</td>
                    <td className="px-3 py-2 text-center font-bold text-[#064E3B] dark:text-emerald-300">{r.totalTest}</td>
                    <td className="px-3 py-2 text-right">{formatRupiah(r.omzetRp)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {rekapTab === 'NUHA83' && (
            <table className="w-full min-w-[740px] text-left text-xs">
              <thead className="bg-emerald-50/70 text-[11px] uppercase tracking-wider text-[#064E3B] dark:bg-emerald-950/40 dark:text-emerald-200">
                <tr>
                  <th className="px-3 py-2.5">Kode</th>
                  <th className="px-3 py-2.5">Nama Pemeriksaan</th>
                  <th className="px-3 py-2.5">Kategori</th>
                  <th className="px-2 py-2.5 text-center">Rajal</th>
                  <th className="px-2 py-2.5 text-center">IGD</th>
                  <th className="px-2 py-2.5 text-center">Ranap</th>
                  <th className="px-2 py-2.5 text-center">Total</th>
                  <th className="px-3 py-2.5 text-right">Omzet</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-mono tabular-nums dark:divide-white/5">
                {rekapNuha83.map((r) => (
                  <tr key={`${r.kodeTest}-${r.namaPemeriksaan}`} className={r.total > 0 ? 'bg-emerald-50/20 dark:bg-emerald-950/10' : ''}>
                    <td className="px-3 py-1.5 text-[11px] text-slate-500">{r.kodeTest}</td>
                    <td className="px-3 py-1.5 font-sans font-medium">{r.namaPemeriksaan}</td>
                    <td className="px-3 py-1.5 font-sans text-[11px] text-slate-500">{r.kategori}</td>
                    <td className="px-2 py-1.5 text-center">{r.rajal}</td>
                    <td className="px-2 py-1.5 text-center">{r.igd}</td>
                    <td className="px-2 py-1.5 text-center">{r.ranap}</td>
                    <td className="px-2 py-1.5 text-center font-bold">{r.total}</td>
                    <td className="px-3 py-1.5 text-right">{formatRupiah(r.omzetRp)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {rekapTab === 'ANALIS_DOKTER' && (
            <div className="grid grid-cols-1 gap-4 p-4 lg:grid-cols-2">
              <div>
                <h5 className="mb-2 text-xs font-bold uppercase tracking-wider text-[#064E3B] dark:text-emerald-300">Produktivitas Analis / ATLM</h5>
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-slate-200 text-[11px] text-slate-500 dark:border-white/10">
                    <tr><th className="py-1.5">Nama</th><th className="py-1.5 text-center">Pasien</th><th className="py-1.5 text-center">Test</th><th className="py-1.5 text-center">TAT Patuh</th></tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 font-mono dark:divide-white/5">
                    {rekapAnalisDokter.analis.map((a) => (
                      <tr key={a.nama}>
                        <td className="py-1.5 font-sans font-semibold">{a.nama}</td>
                        <td className="py-1.5 text-center">{a.totalPasien}</td>
                        <td className="py-1.5 text-center">{a.totalTest}</td>
                        <td className="py-1.5 text-center text-[#15803D]">{formatPctTdd(safeRateTdd(a.patuhTat, a.denTat))}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div>
                <h5 className="mb-2 text-xs font-bold uppercase tracking-wider text-[#0F766E] dark:text-teal-300">Dokter Pengirim</h5>
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-slate-200 text-[11px] text-slate-500 dark:border-white/10">
                    <tr><th className="py-1.5">Dokter</th><th className="py-1.5 text-center">Pasien</th><th className="py-1.5 text-right">Omzet</th></tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 font-mono dark:divide-white/5">
                    {rekapAnalisDokter.dokter.map((d) => (
                      <tr key={d.nama}>
                        <td className="py-1.5 font-sans font-medium">{d.nama}</td>
                        <td className="py-1.5 text-center">{d.totalPasien}</td>
                        <td className="py-1.5 text-right">{formatRupiah(d.omzetRp)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {rekapTab === 'RUJUKAN_BDRS' && (
            <div className="grid grid-cols-1 gap-4 p-4 lg:grid-cols-2">
              <div>
                <h5 className="mb-2 text-xs font-bold uppercase tracking-wider text-amber-700 dark:text-amber-300">Rujukan Eksternal ([H]/(P)/(D)/(W)/(K)/WAS)</h5>
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-slate-200 text-[11px] text-slate-500 dark:border-white/10">
                    <tr><th className="py-1.5">Tujuan</th><th className="py-1.5 text-center">Kasus</th><th className="py-1.5 text-right">Omzet</th></tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 font-mono dark:divide-white/5">
                    {rekapRujukanBdrs.rujukan.map((r) => (
                      <tr key={r.tujuan}>
                        <td className="py-1.5 font-sans font-semibold">{r.tujuan}</td>
                        <td className="py-1.5 text-center">{r.totalKasus}</td>
                        <td className="py-1.5 text-right">{formatRupiah(r.omzetRp)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div>
                <h5 className="mb-2 text-xs font-bold uppercase tracking-wider text-rose-700 dark:text-rose-300">Transaksi Bank Darah / Produk Darah</h5>
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-slate-200 text-[11px] text-slate-500 dark:border-white/10">
                    <tr><th className="py-1.5">Tgl / RM</th><th className="py-1.5">Item</th><th className="py-1.5 text-center">Status</th></tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-white/5">
                    {rekapRujukanBdrs.bdrs.map((b, i) => (
                      <tr key={`${b.noRm}-${i}`}>
                        <td className="py-1.5 font-mono text-[11px]">{b.tanggal}<div className="text-slate-400">{b.noRm}</div></td>
                        <td className="py-1.5 text-[11px]">{b.item}</td>
                        <td className="py-1.5 text-center text-[11px] font-semibold">{b.status}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
