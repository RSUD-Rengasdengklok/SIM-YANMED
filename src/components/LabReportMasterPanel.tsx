import { useEffect, useMemo, useState } from 'react';
import { Download, Plus, RefreshCw, Trash2 } from 'lucide-react';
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
import { formatDmy, formatIndoDateTime } from '../shared/dateUtils';
import {
  OfficialA4KopSurat,
  OfficialA4SignatureBlock,
  OfficialPptxSlideFrame,
  UnitReportWorkspaceShell,
  type UnitReportHistoryRow,
} from './OfficialReportLetterhead';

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

const LAB_PPTX_SLIDES = [
  '1. Sampul Laporan Mutu & Utilitas Laboratorium',
  '2. Ringkasan Kinerja & Utilisasi',
  '3. Capaian 6 Indikator Mutu Resmi (TDD)',
  '4. Matriks Tren 12 Bulan Indikator Mutu',
  '5. Distribusi per Kategori Pemeriksaan',
  '6. Sebaran Instalasi Asal & Penjamin',
  '7. Top 15 Pemeriksaan Terbanyak',
  '8. Evaluasi Nilai Kritis TBAK (INM 1)',
  '9. PMI/QC Harian Alat & Suhu Kulkas Reagen',
  '10. Kepatuhan 6 Sasaran Keselamatan Pasien',
  '11. Siklus Peningkatan Mutu (PDSA)',
  '12. Pengesahan Laporan Mutu Laboratorium',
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
  const [previewMode, setPreviewMode] = useState<'pdf' | 'pptx'>('pdf');
  const [slideIdx, setSlideIdx] = useState<number>(1);
  const [downloading, setDownloading] = useState<'PDF' | 'PPTX' | 'XLSX' | null>(null);

  useEffect(() => {
    setSig(state.signatories);
  }, [state.signatories]);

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

  const historyRows = useMemo<UnitReportHistoryRow[]>(
    () =>
      (state.reportLogs || []).slice(0, 12).map((l) => ({
        id: l.id,
        timestamp: l.timestamp.slice(0, 16).replace('T', ' '),
        format:
          l.jenis === 'PDF_A4'
            ? 'PDF A4'
            : l.jenis === 'PPTX_12'
              ? 'PPTX 12 Slide'
              : l.jenis,
        periodeLabel: l.periodeLabel,
        ringkasan: l.catatan || '-',
        pembuat: l.pembuat || '-',
      })),
    [state.reportLogs]
  );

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
      setDownloading('PDF');
      try {
        await apiFetch('/api/lab/signatories', { method: 'PUT', body: JSON.stringify(sig) }).catch(() => {});
        const { exportLabExecutivePdfA4 } = await import('../lib/labExports');
        await exportLabExecutivePdfA4(stats, { ...state, signatories: sig }, state.transactions);
        await apiFetch('/api/lab/reports/log', {
          method: 'POST',
          body: JSON.stringify({ jenis: 'PDF_A4', periodeLabel: stats.periodeLabel, catatan: 'Ekspor PDF A4 Eksekutif' }),
        }).catch(() => {});
        onToast('Laporan PDF A4 Eksekutif berhasil diunduh.', 'success');
        onRefresh();
      } catch (err) {
        onToast(err instanceof Error ? err.message : 'Gagal menyusun PDF A4.', 'error');
      } finally {
        setDownloading(null);
      }
    };

    const handleDownloadPptx = async () => {
      setDownloading('PPTX');
      try {
        await apiFetch('/api/lab/signatories', { method: 'PUT', body: JSON.stringify(sig) }).catch(() => {});
        const { exportLabExecutivePptx12 } = await import('../lib/labExports');
        await exportLabExecutivePptx12(stats, { ...state, signatories: sig });
        await apiFetch('/api/lab/reports/log', {
          method: 'POST',
          body: JSON.stringify({ jenis: 'PPTX_12', periodeLabel: stats.periodeLabel, catatan: 'Ekspor PPTX 12 Slide' }),
        }).catch(() => {});
        onToast('Presentasi PPTX 12 Slide berhasil diunduh.', 'success');
        onRefresh();
      } catch (err) {
        onToast(err instanceof Error ? err.message : 'Gagal menyusun PPTX 12 Slide.', 'error');
      } finally {
        setDownloading(null);
      }
    };

    const sumberLabel =
      stats.sumberData === 'NUHA_RIKJANG' ? 'Arsip NUHA Rikjang' : 'Utilitas Harian Analis';
    const printedAt = formatIndoDateTime(new Date().toISOString());
    const todayDmy = formatDmy(new Date().toISOString().slice(0, 10));

    const officialSig = {
      mengetahuiJabatan: sig.pengetahuiLabel,
      mengetahuiNama: sig.pengetahuiNama,
      mengetahuiNip: sig.pengetahuiNip,
      thirdJabatan: sig.pejabatMengetahuiLabel || '',
      thirdNama: sig.pejabatMengetahuiNama || '',
      thirdNip: sig.pejabatMengetahuiNip || '',
      pembuatJabatan: sig.pembuatLabel,
      pembuatNama: sig.pembuatNama,
      pembuatNip: sig.pembuatNip,
      kotaTanggal: sig.kotaTanggal,
    };

    const a4Preview = (
      <div className="space-y-5 text-xs text-slate-800">
        <OfficialA4KopSurat
          reportTitle="LAPORAN EKSEKUTIF MUTU & UTILITAS LABORATORIUM"
          unitName="INSTALASI LABORATORIUM"
          periodLabel={stats.periodeLabel}
          printedAt={printedAt}
          extraMeta={`Sumber: ${sumberLabel} · Data Agregat Tanpa Identitas Pasien`}
        />

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-center font-mono tabular-nums">
          <div className="rounded-xl bg-slate-50 border border-slate-200 p-2.5">
            <div className="font-sans text-[10px] text-slate-500">Kunjungan</div>
            <div className="text-lg font-extrabold text-[#064E3B]">{stats.kpis.totalKunjungan}</div>
          </div>
          <div className="rounded-xl bg-slate-50 border border-slate-200 p-2.5">
            <div className="font-sans text-[10px] text-slate-500">Item Parameter</div>
            <div className="text-lg font-extrabold text-[#064E3B]">{stats.kpis.totalTestItem}</div>
          </div>
          <div className="rounded-xl bg-slate-50 border border-slate-200 p-2.5">
            <div className="font-sans text-[10px] text-slate-500">Rata-rata TAT</div>
            <div className="text-lg font-extrabold text-[#064E3B]">
              {stats.kpis.avgTatMenit === null ? 'TDD' : `${stats.kpis.avgTatMenit} mnt`}
            </div>
          </div>
          <div className="rounded-xl bg-slate-50 border border-slate-200 p-2.5">
            <div className="font-sans text-[10px] text-slate-500">Estimasi Omzet</div>
            <div className="text-sm font-extrabold text-[#15803D] pt-1">
              {formatRupiah(stats.kpis.totalOmzetRp)}
            </div>
          </div>
        </div>

        <div>
          <div className="text-[11px] font-bold text-[#064E3B] uppercase tracking-wide mb-1.5">
            1. Capaian 6 Indikator Mutu Resmi (Anti-Bug TDD)
          </div>
          <div className="overflow-x-auto border border-slate-200 rounded-lg">
            <table className="w-full text-left text-[11px]">
              <thead className="bg-[#064E3B] text-white">
                <tr>
                  <th className="p-2 font-semibold">Kode</th>
                  <th className="p-2 font-semibold">Indikator Mutu</th>
                  <th className="p-2 text-center font-semibold">Target</th>
                  <th className="p-2 text-center font-semibold">Num/Den</th>
                  <th className="p-2 text-center font-semibold">Capaian</th>
                  <th className="p-2 text-center font-semibold">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 font-mono tabular-nums">
                {stats.indicators.map((i) => (
                  <tr key={i.code}>
                    <td className="p-2 font-bold">{i.code}</td>
                    <td className="p-2 font-sans text-slate-900">{i.label}</td>
                    <td className="p-2 text-center text-slate-600">{i.targetLabel}</td>
                    <td className="p-2 text-center">{i.num}/{i.den}</td>
                    <td className="p-2 text-center font-bold text-[#064E3B]">{formatPctTdd(i.pct)}</td>
                    <td
                      className={`p-2 text-center font-sans font-bold ${
                        i.status === 'TDD'
                          ? 'text-slate-500'
                          : i.status === 'TERCAPAI'
                            ? 'text-emerald-700'
                            : 'text-rose-600'
                      }`}
                    >
                      {i.status === 'TDD' ? 'TDD' : i.status === 'TERCAPAI' ? 'Tercapai' : 'Evaluasi'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="rounded-lg bg-slate-50 border border-slate-200 p-3 space-y-1.5 text-[11px]">
          <div className="font-bold text-[#064E3B] uppercase tracking-wide">
            2. Siklus Peningkatan Mutu (PDSA)
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <div><strong>PLAN:</strong> {sig.narasiPdsaPlan || '-'}</div>
            <div><strong>DO:</strong> {sig.narasiPdsaDo || '-'}</div>
            <div><strong>STUDY:</strong> {sig.narasiPdsaStudy || '-'}</div>
            <div><strong>ACT:</strong> {sig.narasiPdsaAct || '-'}</div>
          </div>
        </div>

        <OfficialA4SignatureBlock signatories={officialSig} todayDmy={todayDmy} />
      </div>
    );

    const pptxPreview = (
      <OfficialPptxSlideFrame
        slideIndex={slideIdx}
        totalSlides={12}
        slideTitle={LAB_PPTX_SLIDES[slideIdx - 1] || `Slide ${slideIdx}`}
        unitName="Instalasi Laboratorium"
        periodLabel={stats.periodeLabel}
        isCover={slideIdx === 1 || slideIdx === 12}
        onSlideChange={setSlideIdx}
      >
        {slideIdx === 1 && (
          <div className="text-center space-y-3">
            <div className="text-xs font-semibold uppercase tracking-widest text-emerald-200">
              Laporan Mutu &amp; Utilitas · {sumberLabel}
            </div>
            <h3 className="text-2xl sm:text-4xl font-extrabold tracking-tight text-white">
              Instalasi Laboratorium
            </h3>
            <p className="text-sm sm:text-base text-emerald-100">
              Periode {stats.periodeLabel} · {sig.pengetahuiNama}
            </p>
          </div>
        )}
        {slideIdx === 2 && (
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 h-full content-center">
            {[
              ['Total Kunjungan', String(stats.kpis.totalKunjungan)],
              ['Item Parameter', String(stats.kpis.totalTestItem)],
              ['Request CITO', String(stats.kpis.totalCito)],
              ['Rujukan Luar', String(stats.kpis.totalRujukan)],
              ['Rata-rata TAT', stats.kpis.avgTatMenit === null ? 'TDD' : `${stats.kpis.avgTatMenit} mnt`],
              ['Estimasi Omzet', formatRupiah(stats.kpis.totalOmzetRp)],
            ].map(([l, v]) => (
              <div key={l} className="rounded-xl bg-slate-50 border border-slate-200 p-3.5">
                <div className="text-[10px] text-slate-500 font-semibold">{l}</div>
                <div className="text-xl font-extrabold font-mono tabular-nums text-[#064E3B] mt-1">{v}</div>
              </div>
            ))}
          </div>
        )}
        {slideIdx === 3 && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {stats.indicators.map((ind) => (
              <div key={ind.code} className="rounded-xl bg-slate-50 border border-slate-200 p-3 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-[10px] font-mono font-bold text-emerald-700">{ind.code} · Target {ind.targetLabel}</div>
                  <div className="text-xs font-semibold text-slate-900 truncate">{ind.label}</div>
                </div>
                <div className="text-base font-extrabold font-mono tabular-nums text-[#064E3B] shrink-0">
                  {formatPctTdd(ind.pct)}
                </div>
              </div>
            ))}
          </div>
        )}
        {slideIdx === 11 && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            {[
              ['PLAN', sig.narasiPdsaPlan],
              ['DO', sig.narasiPdsaDo],
              ['STUDY', sig.narasiPdsaStudy],
              ['ACT', sig.narasiPdsaAct],
            ].map(([k, v]) => (
              <div key={k} className="rounded-xl bg-slate-50 border border-slate-200 p-3">
                <div className="text-[11px] font-bold text-[#064E3B]">{k}</div>
                <p className="text-[11px] text-slate-700 mt-1 leading-relaxed">{v || '-'}</p>
              </div>
            ))}
          </div>
        )}
        {slideIdx === 12 && (
          <div className="text-center space-y-4">
            <h3 className="text-xl sm:text-2xl font-extrabold text-white">
              Pengesahan Laporan Mutu Laboratorium
            </h3>
            <p className="text-xs text-emerald-100">{sig.kotaTanggal}</p>
            <div className={`grid gap-3 pt-2 ${sig.pejabatMengetahuiNama ? 'grid-cols-3' : 'grid-cols-2'}`}>
              <div className="rounded-xl bg-white/10 p-3 text-xs">
                <div className="text-emerald-200">{sig.pembuatLabel}</div>
                <div className="font-bold text-white mt-4">{sig.pembuatNama}</div>
                <div className="font-mono text-[10px] text-emerald-100">{sig.pembuatNip}</div>
              </div>
              <div className="rounded-xl bg-white/10 p-3 text-xs">
                <div className="text-emerald-200">{sig.pengetahuiLabel}</div>
                <div className="font-bold text-white mt-4">{sig.pengetahuiNama}</div>
                <div className="font-mono text-[10px] text-emerald-100">{sig.pengetahuiNip}</div>
              </div>
              {sig.pejabatMengetahuiNama && (
                <div className="rounded-xl bg-white/10 p-3 text-xs">
                  <div className="text-emerald-200">{sig.pejabatMengetahuiLabel || 'Mengetahui'}</div>
                  <div className="font-bold text-white mt-4">{sig.pejabatMengetahuiNama}</div>
                  <div className="font-mono text-[10px] text-emerald-100">{sig.pejabatMengetahuiNip || ''}</div>
                </div>
              )}
            </div>
          </div>
        )}
        {![1, 2, 3, 11, 12].includes(slideIdx) && (
          <div className="h-full flex items-center justify-center">
            <div className="rounded-xl bg-slate-50 border border-slate-200 p-5 text-center max-w-lg space-y-2">
              <div className="text-sm font-bold text-[#064E3B]">{LAB_PPTX_SLIDES[slideIdx - 1]}</div>
              <p className="text-xs text-slate-600 leading-relaxed">
                Slide ini memuat tabel dan matriks otomatis dari periode{' '}
                <strong>{stats.periodeLabel}</strong> ({stats.kpis.totalKunjungan} kunjungan,{' '}
                {stats.kpis.totalTestItem} item parameter, {state.kritisLogs.length} log nilai kritis,{' '}
                {state.pmiQcLogs.length} log PMI/QC harian).
              </p>
            </div>
          </div>
        )}
      </OfficialPptxSlideFrame>
    );

    const textareaCls =
      'w-full px-3 py-1.5 rounded-xl bg-[#F6FAF7] dark:bg-[#0B1410] border border-[#DCE7DF] dark:border-[#1E3129] text-xs text-[#0F1E17] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#15803D]/25';

    return (
      <UnitReportWorkspaceShell
        unitLabel={`Instalasi Laboratorium · ${sumberLabel}`}
        periodLabel={stats.periodeLabel}
        pptxSlideCount={12}
        previewMode={previewMode}
        onPreviewModeChange={setPreviewMode}
        downloading={downloading}
        onDownloadPdf={handleDownloadPdf}
        onDownloadPptx={handleDownloadPptx}
        onSaveDraft={saveSignatories}
        savingDraft={savingSig}
        analisisText={sig.narasiPdsaPlan}
        onAnalisisChange={(next) => setSig((prev) => ({ ...prev, narasiPdsaPlan: next }))}
        onResetAnalisis={() => setSig(state.signatories)}
        analisisLabel="Narasi PDSA — PLAN (Dapat Diedit)"
        extraConfigSlot={
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-2">
            <div>
              <label className="text-[10px] font-bold uppercase text-[#55695E] dark:text-[#9BB2A5]">
                PDSA — DO
              </label>
              <textarea
                rows={2}
                value={sig.narasiPdsaDo}
                onChange={(e) => setSig((prev) => ({ ...prev, narasiPdsaDo: e.target.value }))}
                className={textareaCls}
              />
            </div>
            <div>
              <label className="text-[10px] font-bold uppercase text-[#55695E] dark:text-[#9BB2A5]">
                PDSA — STUDY
              </label>
              <textarea
                rows={2}
                value={sig.narasiPdsaStudy}
                onChange={(e) => setSig((prev) => ({ ...prev, narasiPdsaStudy: e.target.value }))}
                className={textareaCls}
              />
            </div>
            <div>
              <label className="text-[10px] font-bold uppercase text-[#55695E] dark:text-[#9BB2A5]">
                PDSA — ACT
              </label>
              <textarea
                rows={2}
                value={sig.narasiPdsaAct}
                onChange={(e) => setSig((prev) => ({ ...prev, narasiPdsaAct: e.target.value }))}
                className={textareaCls}
              />
            </div>
          </div>
        }
        signatories={officialSig}
        onSignatoriesChange={(patch) =>
          setSig((prev) => ({
            ...prev,
            ...(patch.kotaTanggal !== undefined ? { kotaTanggal: patch.kotaTanggal } : {}),
            ...(patch.mengetahuiJabatan !== undefined ? { pengetahuiLabel: patch.mengetahuiJabatan } : {}),
            ...(patch.mengetahuiNama !== undefined ? { pengetahuiNama: patch.mengetahuiNama } : {}),
            ...(patch.mengetahuiNip !== undefined ? { pengetahuiNip: patch.mengetahuiNip } : {}),
            ...(patch.thirdJabatan !== undefined ? { pejabatMengetahuiLabel: patch.thirdJabatan } : {}),
            ...(patch.thirdNama !== undefined ? { pejabatMengetahuiNama: patch.thirdNama } : {}),
            ...(patch.thirdNip !== undefined ? { pejabatMengetahuiNip: patch.thirdNip } : {}),
            ...(patch.pembuatJabatan !== undefined ? { pembuatLabel: patch.pembuatJabatan } : {}),
            ...(patch.pembuatNama !== undefined ? { pembuatNama: patch.pembuatNama } : {}),
            ...(patch.pembuatNip !== undefined ? { pembuatNip: patch.pembuatNip } : {}),
          }))
        }
        showKotaTanggal
        showThirdSignatory
        a4Preview={a4Preview}
        pptxPreview={pptxPreview}
        historyRows={historyRows}
        historyTitle="Riwayat Unduhan Laporan Laboratorium"
      />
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
