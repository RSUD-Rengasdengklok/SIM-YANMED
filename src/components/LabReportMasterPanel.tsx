import { useState } from 'react';
import { Download, FileBarChart2, Plus, Presentation, RefreshCw, Save, Trash2 } from 'lucide-react';
import { apiFetch } from '../lib/api';

import {
  formatPctTdd,
  formatRupiah,
  LAB_CATEGORIES,
  type LabDashboardStats,
  type LabRefCategory,
  type LabSignatories,
  type LabStateBundle,
  type LabTestMaster,
} from '../shared/lab';
import { LAB_SUB_KELOMPOK_PERDA } from '../shared/labMasterPerda253';

interface LabReportMasterPanelProps {
  mode: 'report' | 'master';
  state: LabStateBundle;
  stats: LabDashboardStats;
  canManageMaster: boolean;
  onRefresh: () => void;
  onToast: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

const REF_CATS: Array<{ id: LabRefCategory; label: string }> = [
  { id: 'DPJP_LAB', label: 'DPJP Lab' },
  { id: 'ANALIS_ATLM', label: 'ATLM / Analis' },
  { id: 'INSTALASI_ASAL', label: 'Instalasi Asal' },
  { id: 'ASURANSI', label: 'Asuransi / Penjamin' },
  { id: 'NILAI_KRITIS', label: 'Nilai Kritis (10+)' },
  { id: 'TARGET_MUTU', label: 'Target Mutu & Suhu' },
];

export function LabReportMasterPanel({
  mode,
  state,
  stats,
  canManageMaster,
  onRefresh,
  onToast,
}: LabReportMasterPanelProps) {
  // Report state
  const [sig, setSig] = useState<LabSignatories>(state.signatories);
  const [savingSig, setSavingSig] = useState(false);

  // Master state
  const [masterTab, setMasterTab] = useState<'TESTS' | 'REF'>('TESTS');
  const [testSearch, setTestSearch] = useState('');
  const [subFilter, setSubFilter] = useState('ALL');
  const [confirmSync, setConfirmSync] = useState(false);
  const [syncingPerda, setSyncingPerda] = useState(false);
  const [newTest, setNewTest] = useState<LabTestMaster>({
    kodeTest: '',
    namaPemeriksaan: '',
    kategoriUtilitas: 'Hematologi',
    subKelompok: 'Hematologi',
    standarTatRegulerMnt: 60,
    standarTatCitoMnt: 30,
    isRujukanLuar: false,
    kodeLabRujukan: 'Internal RSUD',
    tarifRikjangRp: 50000,
    statusAktif: true,
  });
  const [refCat, setRefCat] = useState<LabRefCategory>('DPJP_LAB');
  const [refKode, setRefKode] = useState('');
  const [refNilai, setRefNilai] = useState('');
  const [refSub, setRefSub] = useState('');

  if (mode === 'report') {
    const saveSignatories = async () => {
      setSavingSig(true);
      try {
        await apiFetch('/api/lab/signatories', { method: 'PUT', body: JSON.stringify(sig) });
        onToast('Penanda tangan & narasi PDSA tersimpan otomatis.', 'success');
        onRefresh();
      } catch (err) {
        onToast(err instanceof Error ? err.message : 'Gagal menyimpan penanda tangan.', 'error');
      } finally {
        setSavingSig(false);
      }
    };

    const handleDownloadPdf = async () => {
      await apiFetch('/api/lab/signatories', { method: 'PUT', body: JSON.stringify(sig) }).catch(() => {});
      const { exportLabExecutivePdfA4 } = await import('../lib/labExports');
      exportLabExecutivePdfA4(stats, { ...state, signatories: sig }, state.transactions);
      await apiFetch('/api/lab/reports/log', {
        method: 'POST',
        body: JSON.stringify({ jenis: 'PDF_A4', periodeLabel: stats.periodeLabel, catatan: 'Ekspor PDF A4 Eksekutif' }),
      }).catch(() => {});
      onToast('Laporan PDF A4 Eksekutif berhasil diunduh.', 'success');
    };

    const handleDownloadPptx = async () => {
      await apiFetch('/api/lab/signatories', { method: 'PUT', body: JSON.stringify(sig) }).catch(() => {});
      const { exportLabExecutivePptx12 } = await import('../lib/labExports');
      await exportLabExecutivePptx12(stats, { ...state, signatories: sig });
      await apiFetch('/api/lab/reports/log', {
        method: 'POST',
        body: JSON.stringify({ jenis: 'PPTX_12', periodeLabel: stats.periodeLabel, catatan: 'Ekspor PPTX 12 Slide' }),
      }).catch(() => {});
      onToast('Presentasi PPTX 12 Slide berhasil diunduh.', 'success');
    };

    return (
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-5">
        {/* Left: Controls & Signatories */}
        <div className="xl:col-span-2 space-y-4 rounded-2xl border border-emerald-900/10 bg-white p-5 shadow-sm dark:border-white/10 dark:bg-[#0D1A15]">
          <h3 className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
            <FileBarChart2 className="h-4 w-4 text-[#064E3B] dark:text-emerald-300" />
            Konfigurasi Laporan PDF A4 & PPTX 12 Slide
          </h3>

          <div className="space-y-2.5 text-xs">
            <input value={sig.kotaTanggal} onChange={(e) => setSig({ ...sig, kotaTanggal: e.target.value })} placeholder="Kota, Tanggal" className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 dark:border-white/10 dark:bg-[#09130F]" />
            <div className="grid grid-cols-2 gap-2">
              <input value={sig.pembuatLabel} onChange={(e) => setSig({ ...sig, pembuatLabel: e.target.value })} placeholder="Jabatan Pembuat" className="rounded-lg border border-slate-200 px-2.5 py-1.5 dark:border-white/10 dark:bg-[#09130F]" />
              <input value={sig.pembuatNama} onChange={(e) => setSig({ ...sig, pembuatNama: e.target.value })} placeholder="Nama Pembuat" className="rounded-lg border border-slate-200 px-2.5 py-1.5 dark:border-white/10 dark:bg-[#09130F]" />
              <input value={sig.pembuatNip} onChange={(e) => setSig({ ...sig, pembuatNip: e.target.value })} placeholder="NIP Pembuat" className="col-span-2 rounded-lg border border-slate-200 px-2.5 py-1.5 font-mono text-[11px] dark:border-white/10 dark:bg-[#09130F]" />
              <input value={sig.pengetahuiLabel} onChange={(e) => setSig({ ...sig, pengetahuiLabel: e.target.value })} placeholder="Jabatan Ka. Inst" className="rounded-lg border border-slate-200 px-2.5 py-1.5 dark:border-white/10 dark:bg-[#09130F]" />
              <input value={sig.pengetahuiNama} onChange={(e) => setSig({ ...sig, pengetahuiNama: e.target.value })} placeholder="Nama Ka. Inst" className="rounded-lg border border-slate-200 px-2.5 py-1.5 font-semibold dark:border-white/10 dark:bg-[#09130F]" />
              <input value={sig.pengetahuiNip} onChange={(e) => setSig({ ...sig, pengetahuiNip: e.target.value })} placeholder="NIP Ka. Inst" className="col-span-2 rounded-lg border border-slate-200 px-2.5 py-1.5 font-mono text-[11px] dark:border-white/10 dark:bg-[#09130F]" />
              <div className="col-span-2 mt-1 border-t border-slate-100 pt-2 text-[11px] font-semibold text-[#064E3B] dark:border-white/10 dark:text-emerald-300">
                Pejabat Mengetahui (Opsional — Kolom Tanda Tangan ke-3)
              </div>
              <input value={sig.pejabatMengetahuiLabel || ''} onChange={(e) => setSig({ ...sig, pejabatMengetahuiLabel: e.target.value })} placeholder="Jabatan Pejabat Mengetahui" className="rounded-lg border border-slate-200 px-2.5 py-1.5 dark:border-white/10 dark:bg-[#09130F]" />
              <input value={sig.pejabatMengetahuiNama || ''} onChange={(e) => setSig({ ...sig, pejabatMengetahuiNama: e.target.value })} placeholder="Nama Pejabat Mengetahui" className="rounded-lg border border-slate-200 px-2.5 py-1.5 dark:border-white/10 dark:bg-[#09130F]" />
              <input value={sig.pejabatMengetahuiNip || ''} onChange={(e) => setSig({ ...sig, pejabatMengetahuiNip: e.target.value })} placeholder="NIP Pejabat Mengetahui" className="col-span-2 rounded-lg border border-slate-200 px-2.5 py-1.5 font-mono text-[11px] dark:border-white/10 dark:bg-[#09130F]" />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-semibold text-slate-500">Narasi PDSA — PLAN</label>
              <textarea rows={2} value={sig.narasiPdsaPlan} onChange={(e) => setSig({ ...sig, narasiPdsaPlan: e.target.value })} className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 dark:border-white/10 dark:bg-[#09130F]" />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-semibold text-slate-500">Narasi PDSA — DO</label>
              <textarea rows={2} value={sig.narasiPdsaDo} onChange={(e) => setSig({ ...sig, narasiPdsaDo: e.target.value })} className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 dark:border-white/10 dark:bg-[#09130F]" />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-semibold text-slate-500">Narasi PDSA — STUDY</label>
              <textarea rows={2} value={sig.narasiPdsaStudy} onChange={(e) => setSig({ ...sig, narasiPdsaStudy: e.target.value })} className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 dark:border-white/10 dark:bg-[#09130F]" />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-semibold text-slate-500">Narasi PDSA — ACT</label>
              <textarea rows={2} value={sig.narasiPdsaAct} onChange={(e) => setSig({ ...sig, narasiPdsaAct: e.target.value })} className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 dark:border-white/10 dark:bg-[#09130F]" />
            </div>
          </div>

          <div className="flex flex-wrap gap-2 pt-1">
            <button type="button" onClick={saveSignatories} disabled={savingSig} className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-700/30 bg-emerald-50 px-3 py-2 text-xs font-semibold text-[#064E3B] hover:bg-emerald-100 dark:bg-emerald-950/40 dark:text-emerald-200">
              <Save className="h-3.5 w-3.5" /> Simpan Draft
            </button>
            <button type="button" onClick={handleDownloadPdf} className="inline-flex items-center gap-1.5 rounded-xl bg-[#064E3B] px-3.5 py-2 text-xs font-bold text-white hover:bg-[#15803D]">
              <Download className="h-3.5 w-3.5" /> Unduh PDF A4
            </button>
            <button type="button" onClick={handleDownloadPptx} className="inline-flex items-center gap-1.5 rounded-xl bg-[#0F766E] px-3.5 py-2 text-xs font-bold text-white hover:bg-teal-800">
              <Presentation className="h-3.5 w-3.5" /> Unduh PPTX 12 Slide
            </button>
          </div>
        </div>

        {/* Right: Live A4 Preview */}
        <div className="xl:col-span-3 rounded-2xl border border-slate-200 bg-white p-6 shadow-md text-slate-900">
          <div className="rounded-xl bg-[#064E3B] p-4 text-white">
            <p className="text-[11px] font-semibold tracking-wider text-emerald-200">RSUD RENGASDENGKLOK — PRATINJAU DOKUMEN A4</p>
            <h4 className="mt-1 text-base font-bold">LAPORAN EKSEKUTIF MUTU & UTILITAS LABORATORIUM</h4>
            <p className="mt-0.5 text-xs text-emerald-100">
              Periode: {stats.periodeLabel} • Sumber: {stats.sumberData === 'NUHA_RIKJANG' ? 'Arsip NUHA Rikjang' : 'Utilitas Harian Analis'}
            </p>
          </div>

          <div className="mt-4 grid grid-cols-3 gap-2.5 text-center font-mono">
            <div className="rounded-lg bg-emerald-50 p-2.5"><div className="font-sans text-[10px] text-slate-500">Kunjungan</div><div className="text-lg font-bold text-[#064E3B]">{stats.kpis.totalKunjungan}</div></div>
            <div className="rounded-lg bg-emerald-50 p-2.5"><div className="font-sans text-[10px] text-slate-500">Item Test</div><div className="text-lg font-bold text-[#064E3B]">{stats.kpis.totalTestItem}</div></div>
            <div className="rounded-lg bg-emerald-50 p-2.5"><div className="font-sans text-[10px] text-slate-500">Omzet</div><div className="text-sm font-bold text-[#15803D]">{formatRupiah(stats.kpis.totalOmzetRp)}</div></div>
          </div>

          <table className="mt-4 w-full border border-slate-200 text-left text-[11px]">
            <thead className="bg-slate-100 font-bold text-slate-700">
              <tr>
                <th className="p-2">Kode</th>
                <th className="p-2">Indikator Mutu</th>
                <th className="p-2 text-center">Target</th>
                <th className="p-2 text-center">Capaian</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {stats.indicators.map((i) => (
                <tr key={i.code}>
                  <td className="p-2 font-mono font-bold">{i.code}</td>
                  <td className="p-2">{i.label}</td>
                  <td className="p-2 text-center font-mono">{i.targetLabel}</td>
                  <td className="p-2 text-center font-mono font-bold text-[#064E3B]">{formatPctTdd(i.pct)}</td>
                </tr>
              ))}
            </tbody>
          </table>

          <div className={`mt-5 grid gap-4 border-t border-slate-200 pt-4 text-center text-xs ${sig.pejabatMengetahuiNama ? 'grid-cols-3' : 'grid-cols-2'}`}>
            <div>
              <p className="text-slate-500">{sig.pembuatLabel}</p>
              <p className="mt-10 font-bold underline">{sig.pembuatNama}</p>
              <p className="text-[11px] text-slate-500">{sig.pembuatNip}</p>
            </div>
            <div>
              <p className="text-slate-500">{sig.kotaTanggal}</p>
              <p className="text-slate-500">{sig.pengetahuiLabel}</p>
              <p className="mt-6 font-bold underline">{sig.pengetahuiNama}</p>
              <p className="text-[11px] text-slate-500">{sig.pengetahuiNip}</p>
            </div>
            {sig.pejabatMengetahuiNama && (
              <div>
                <p className="text-slate-500">{sig.pejabatMengetahuiLabel || 'Mengetahui'}</p>
                <p className="mt-10 font-bold underline">{sig.pejabatMengetahuiNama}</p>
                <p className="text-[11px] text-slate-500">{sig.pejabatMengetahuiNip || '-'}</p>
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  // Master Data 253 Perda Tests & Referensi
  const filteredTests = state.masterTests.filter((t) => {
    if (subFilter !== 'ALL' && (t.subKelompok || '') !== subFilter) return false;
    const q = testSearch.trim().toLowerCase();
    if (!q) return true;
    return (
      t.kodeTest.toLowerCase().includes(q) ||
      t.namaPemeriksaan.toLowerCase().includes(q) ||
      t.kategoriUtilitas.toLowerCase().includes(q) ||
      (t.subKelompok || '').toLowerCase().includes(q)
    );
  });

  const handleExportMasterCsv = async () => {
    const { downloadLabCsv } = await import('../lib/labExports');
    downloadLabCsv(
      'Master_Data_Lab_Perda_6_2025_253_Item.csv',
      ['Kode', 'Nama Pemeriksaan', 'Sub-Kelompok Perda', 'Kategori Utilitas', 'TAT Reg (mnt)', 'TAT CITO (mnt)', 'Rujukan Luar', 'Lab Rujukan', 'Tarif Perda (Rp)', 'Status'],
      filteredTests.map((t) => [
        t.kodeTest,
        t.namaPemeriksaan,
        t.subKelompok || '-',
        t.kategoriUtilitas,
        t.standarTatRegulerMnt,
        t.standarTatCitoMnt,
        t.isRujukanLuar ? 'Ya' : 'Tidak',
        t.kodeLabRujukan,
        t.tarifRikjangRp,
        t.statusAktif ? 'Aktif' : 'Nonaktif',
      ])
    );
  };

  const handleSyncPerda = async () => {
    if (!canManageMaster) return;
    setSyncingPerda(true);
    try {
      const res = await apiFetch<{ count?: number; masterTests?: LabTestMaster[] }>('/api/lab/master/sync-perda', {
        method: 'POST',
      });
      setConfirmSync(false);
      onToast(
        `Katalog Master berhasil disinkronkan ke ${res.count ?? res.masterTests?.length ?? 253} pemeriksaan Perda Kab. Karawang No. 6/2025.`,
        'success'
      );
      onRefresh();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Gagal menyinkronkan Master Perda 6/2025.', 'error');
    } finally {
      setSyncingPerda(false);
    }
  };

  const handleSaveTest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canManageMaster) return;
    try {
      await apiFetch('/api/lab/master/tests', { method: 'POST', body: JSON.stringify(newTest) });
      setNewTest({ ...newTest, kodeTest: '', namaPemeriksaan: '' });
      onToast('Pemeriksaan berhasil disimpan ke katalog master.', 'success');
      onRefresh();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Gagal menyimpan master test.', 'error');
    }
  };

  const handleDeleteTest = async (kode: string) => {
    if (!canManageMaster) return;
    try {
      await apiFetch(`/api/lab/master/tests/${encodeURIComponent(kode)}`, { method: 'DELETE' });
      onToast(`Pemeriksaan ${kode} dihapus.`, 'info');
      onRefresh();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Gagal menghapus pemeriksaan.', 'error');
    }
  };

  const handleSaveRef = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canManageMaster || !refNilai.trim()) return;
    try {
      await apiFetch('/api/lab/master/referensi', {
        method: 'POST',
        body: JSON.stringify({ kategori: refCat, kode: refKode.trim(), nilai: refNilai.trim(), subInfo: refSub.trim() }),
      });
      setRefKode('');
      setRefNilai('');
      setRefSub('');
      onToast('Referensi Lab berhasil ditambahkan.', 'success');
      onRefresh();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Gagal menyimpan referensi.', 'error');
    }
  };

  const handleDeleteRef = async (id: string) => {
    if (!canManageMaster) return;
    try {
      await apiFetch(`/api/lab/master/referensi/${encodeURIComponent(id)}`, { method: 'DELETE' });
      onToast('Referensi dihapus.', 'info');
      onRefresh();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Gagal menghapus referensi.', 'error');
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-emerald-900/10 bg-white p-3.5 dark:border-white/10 dark:bg-[#0D1A15]">
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={() => setMasterTab('TESTS')} className={`whitespace-nowrap shrink-0 rounded-xl px-3.5 py-2 text-xs font-semibold ${masterTab === 'TESTS' ? 'bg-[#064E3B] text-white' : 'bg-slate-100 text-slate-700 dark:bg-white/5 dark:text-slate-300'}`}>
            Katalog {state.masterTests.length} Pemeriksaan
          </button>
          <button type="button" onClick={() => setMasterTab('REF')} className={`whitespace-nowrap shrink-0 rounded-xl px-3.5 py-2 text-xs font-semibold ${masterTab === 'REF' ? 'bg-[#064E3B] text-white' : 'bg-slate-100 text-slate-700 dark:bg-white/5 dark:text-slate-300'}`}>
            Referensi (DPJP, ATLM, Nilai Kritis & Target)
          </button>
        </div>
        {masterTab === 'TESTS' && (
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={subFilter}
              onChange={(e) => setSubFilter(e.target.value)}
              className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs dark:border-white/10 dark:bg-[#09130F] dark:text-slate-100"
            >
              <option value="ALL">Semua Sub-Kelompok (17)</option>
              {LAB_SUB_KELOMPOK_PERDA.map((sk) => (
                <option key={sk} value={sk}>{sk}</option>
              ))}
            </select>
            <input value={testSearch} onChange={(e) => setTestSearch(e.target.value)} placeholder="Cari kode / nama..." className="w-48 rounded-lg border border-slate-200 px-3 py-1.5 text-xs dark:border-white/10 dark:bg-[#09130F] dark:text-slate-100" />
            <button
              type="button"
              onClick={handleExportMasterCsv}
              className="whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 rounded-lg border border-emerald-700/25 bg-emerald-50 px-2.5 py-1.5 text-[11px] font-semibold text-[#064E3B] hover:bg-emerald-100 dark:border-emerald-500/30 dark:bg-emerald-950/40 dark:text-emerald-200"
            >
              <Download className="h-3.5 w-3.5" /> CSV
            </button>
            {canManageMaster && !confirmSync && (
              <button
                type="button"
                onClick={() => setConfirmSync(true)}
                className="whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 rounded-lg bg-[#0F766E] px-2.5 py-1.5 text-[11px] font-semibold text-white hover:bg-teal-800"
              >
                <RefreshCw className="h-3.5 w-3.5" /> Sinkron Master Perda 6/2025
              </button>
            )}
            {canManageMaster && confirmSync && (
              <div className="flex items-center gap-1.5 rounded-lg border border-amber-300 bg-amber-50 px-2 py-1 text-[11px] text-amber-800 dark:border-amber-500/40 dark:bg-amber-950/40 dark:text-amber-200">
                <span>Sinkron ke 253 item resmi?</span>
                <button
                  type="button"
                  disabled={syncingPerda}
                  onClick={handleSyncPerda}
                  className="rounded bg-[#064E3B] px-2 py-0.5 font-bold text-white hover:bg-[#15803D] disabled:opacity-50"
                >
                  {syncingPerda ? 'Proses...' : 'Ya'}
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmSync(false)}
                  className="rounded border border-slate-300 bg-white px-2 py-0.5 font-semibold text-slate-700 dark:border-white/20 dark:bg-[#09130F] dark:text-slate-200"
                >
                  Batal
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      {masterTab === 'TESTS' ? (
        <div className="space-y-4">
          {state.masterVersion && (
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Versi katalog aktif: <span className="font-mono font-semibold text-[#064E3B] dark:text-emerald-300">{state.masterVersion}</span> · Menampilkan {filteredTests.length} dari {state.masterTests.length} pemeriksaan (transaksi lama tetap aman saat sinkron).
            </p>
          )}
          {canManageMaster && (
            <form onSubmit={handleSaveTest} className="grid grid-cols-1 gap-2.5 rounded-2xl border border-emerald-900/10 bg-white p-4 sm:grid-cols-7 dark:border-white/10 dark:bg-[#0D1A15]">
              <input required placeholder="Kode (mis. KIM72)" value={newTest.kodeTest} onChange={(e) => setNewTest({ ...newTest, kodeTest: e.target.value })} className="rounded-lg border border-slate-200 px-2.5 py-1.5 font-mono text-xs dark:border-white/10 dark:bg-[#09130F]" />
              <input required placeholder="Nama Pemeriksaan" value={newTest.namaPemeriksaan} onChange={(e) => setNewTest({ ...newTest, namaPemeriksaan: e.target.value })} className="sm:col-span-2 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs dark:border-white/10 dark:bg-[#09130F]" />
              <select value={newTest.subKelompok || ''} onChange={(e) => setNewTest({ ...newTest, subKelompok: e.target.value })} className="rounded-lg border border-slate-200 px-2 py-1.5 text-xs dark:border-white/10 dark:bg-[#09130F]">
                {LAB_SUB_KELOMPOK_PERDA.map((sk) => <option key={sk} value={sk}>{sk}</option>)}
              </select>
              <select value={newTest.kategoriUtilitas} onChange={(e) => setNewTest({ ...newTest, kategoriUtilitas: e.target.value })} className="rounded-lg border border-slate-200 px-2 py-1.5 text-xs dark:border-white/10 dark:bg-[#09130F]">
                {LAB_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
              <input type="number" placeholder="Tarif Rp" value={newTest.tarifRikjangRp} onChange={(e) => setNewTest({ ...newTest, tarifRikjangRp: Number(e.target.value) })} className="rounded-lg border border-slate-200 px-2.5 py-1.5 font-mono text-xs dark:border-white/10 dark:bg-[#09130F]" />
              <button type="submit" className="inline-flex items-center justify-center gap-1 rounded-xl bg-[#064E3B] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#15803D]">
                <Plus className="h-3.5 w-3.5" /> Tambah
              </button>
            </form>
          )}
          <div className="overflow-hidden rounded-2xl border border-emerald-900/10 bg-white dark:border-white/10 dark:bg-[#0D1A15]">
            <div className="max-h-[520px] overflow-x-auto">
              <table className="w-full min-w-[860px] text-left text-xs">
                <thead className="sticky top-0 bg-emerald-50 text-[11px] uppercase tracking-wider text-[#064E3B] dark:bg-emerald-950 dark:text-emerald-200">
                  <tr>
                    <th className="px-3 py-2.5">Kode</th>
                    <th className="px-3 py-2.5">Nama Pemeriksaan</th>
                    <th className="px-3 py-2.5">Sub-Kelompok Perda</th>
                    <th className="px-3 py-2.5">Kategori</th>
                    <th className="px-2 py-2.5 text-center">TAT Reg/CITO</th>
                    <th className="px-2 py-2.5 text-center">Rujukan</th>
                    <th className="px-3 py-2.5 text-right">Tarif Perda</th>
                    {canManageMaster && <th className="px-2 py-2.5" />}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-white/5">
                  {filteredTests.map((t) => (
                    <tr key={t.kodeTest} className="hover:bg-emerald-50/30 dark:hover:bg-white/[0.03]">
                      <td className="px-3 py-1.5 font-mono text-[11px] font-bold">{t.kodeTest}</td>
                      <td className="px-3 py-1.5 font-medium">{t.namaPemeriksaan}</td>
                      <td className="px-3 py-1.5 text-[11px] text-[#0F766E] dark:text-teal-300">{t.subKelompok || '-'}</td>
                      <td className="px-3 py-1.5 text-[11px] text-slate-500">{t.kategoriUtilitas}</td>
                      <td className="px-2 py-1.5 text-center font-mono text-[11px]">{t.standarTatRegulerMnt} / {t.standarTatCitoMnt} m</td>
                      <td className="px-2 py-1.5 text-center text-[11px]">{t.isRujukanLuar ? <span className="font-semibold text-amber-600">{t.kodeLabRujukan}</span> : 'Internal'}</td>
                      <td className="px-3 py-1.5 text-right font-mono text-[11px]">{formatRupiah(t.tarifRikjangRp)}</td>
                      {canManageMaster && (
                        <td className="px-2 py-1.5 text-right">
                          <button type="button" onClick={() => handleDeleteTest(t.kodeTest)} className="text-slate-400 hover:text-rose-600"><Trash2 className="h-3.5 w-3.5" /></button>
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-1.5">
            {REF_CATS.map((c) => (
              <button key={c.id} type="button" onClick={() => setRefCat(c.id)} className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${refCat === c.id ? 'bg-[#0F766E] text-white' : 'bg-white border border-slate-200 text-slate-700 dark:bg-white/5 dark:border-white/10 dark:text-slate-300'}`}>
                {c.label}
              </button>
            ))}
          </div>
          {canManageMaster && (
            <form onSubmit={handleSaveRef} className="grid grid-cols-1 gap-2.5 rounded-2xl border border-emerald-900/10 bg-white p-4 shadow-sm sm:grid-cols-4 dark:border-white/10 dark:bg-[#0D1A15]">
              <input placeholder="Kode" value={refKode} onChange={(e) => setRefKode(e.target.value)} className="rounded-lg border border-slate-200 px-2.5 py-1.5 font-mono text-xs dark:border-white/10 dark:bg-[#09130F]" />
              <input required placeholder="Nilai / Nama" value={refNilai} onChange={(e) => setRefNilai(e.target.value)} className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs dark:border-white/10 dark:bg-[#09130F]" />
              <input placeholder="Keterangan / Satuan" value={refSub} onChange={(e) => setRefSub(e.target.value)} className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs dark:border-white/10 dark:bg-[#09130F]" />
              <button type="submit" className="inline-flex items-center justify-center gap-1 rounded-xl bg-[#064E3B] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#15803D]">
                <Plus className="h-3.5 w-3.5" /> Simpan Referensi
              </button>
            </form>
          )}
          <div className="overflow-hidden rounded-2xl border border-emerald-900/10 bg-white shadow-sm dark:border-white/10 dark:bg-[#0D1A15]">
            <table className="w-full text-left text-xs">
              <thead className="bg-emerald-50/70 text-[11px] uppercase tracking-wider text-[#064E3B] dark:bg-emerald-950/40 dark:text-emerald-200">
                <tr><th className="px-3 py-2">Kode</th><th className="px-3 py-2">Nilai</th><th className="px-3 py-2">Sub Info</th>{canManageMaster && <th className="px-2 py-2" />}</tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-white/5">
                {state.referensi.filter((r) => r.kategori === refCat).map((r) => (
                  <tr key={r.id}>
                    <td className="px-3 py-2 font-mono text-[11px] font-bold">{r.kode}</td>
                    <td className="px-3 py-2 font-medium">{r.nilai}</td>
                    <td className="px-3 py-2 text-slate-500">{r.subInfo}</td>
                    {canManageMaster && (
                      <td className="px-2 py-2 text-right">
                        <button type="button" onClick={() => handleDeleteRef(r.id)} className="text-slate-400 hover:text-rose-600"><Trash2 className="h-3.5 w-3.5" /></button>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
