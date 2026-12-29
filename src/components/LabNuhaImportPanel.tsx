import { useMemo, useRef, useState } from 'react';

import { ArrowLeftRight, FileSpreadsheet, RotateCcw, Upload } from 'lucide-react';
import { apiFetch } from '../lib/api';
import {
  cleanNamaPemeriksaanNuha,
  computeNuhaReconciliation,
  deteksiRujukanLuar,
  formatRupiah,
  getLabWibToday,
  parseRupiahToNumber,
  parseSelisihWaktuToMinutes,
  type LabNuhaArchiveBundle,
  type LabStateBundle,
  type NuhaMasterRow,
  type NuhaRikjangRow,
} from '../shared/lab';

interface LabNuhaImportPanelProps {
  state: LabStateBundle;
  nuha: LabNuhaArchiveBundle;
  filterYear: number;
  filterMonth: number;
  canWrite: boolean;
  onRefresh: () => void;
  onToast: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

function pickField(obj: Record<string, unknown>, candidates: string[]): string {
  const keys = Object.keys(obj);
  for (const c of candidates) {
    const exact = keys.find((k) => k.trim().toLowerCase() === c.toLowerCase());
    if (exact) return String(obj[exact] ?? '').trim();
  }
  for (const c of candidates) {
    const partial = keys.find((k) => k.trim().toLowerCase().includes(c.toLowerCase()));
    if (partial) return String(obj[partial] ?? '').trim();
  }
  return '';
}

function normalizeYmd(val: string, fallback: string): string {
  const s = String(val || '').trim();
  if (!s) return fallback;
  const iso = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (iso) return `${iso[1]}-${iso[2]}-${iso[3]}`;
  const dmy = s.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})/);
  if (dmy) return `${dmy[3]}-${dmy[2].padStart(2, '0')}-${dmy[1].padStart(2, '0')}`;
  return fallback;
}

export function LabNuhaImportPanel({
  state,
  nuha,
  filterYear,
  filterMonth,
  canWrite,
  onRefresh,
  onToast,
}: LabNuhaImportPanelProps) {
  const [tipeImport, setTipeImport] = useState<'FILE1_MASTER' | 'FILE3_RIKJANG'>('FILE3_RIKJANG');
  const [modeDuplikat, setModeDuplikat] = useState<'SKIP' | 'APPEND'>('SKIP');
  const [importing, setImporting] = useState(false);
  const [progressText, setProgressText] = useState('');
  const fileRef = useRef<HTMLInputElement | null>(null);

  const recon = useMemo(
    () => computeNuhaReconciliation(state, nuha, filterYear, filterMonth),
    [state, nuha, filterYear, filterMonth]
  );

  const totalOmzetF3 = useMemo(
    () => nuha.rikjangRows.reduce((s, r) => s + (r.hargaRp || 0), 0),
    [nuha.rikjangRows]
  );

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !canWrite) return;
    setImporting(true);
    setProgressText(`Membaca ${file.name}...`);
    try {
      const XLSX = await import('xlsx');
      const buffer = await file.arrayBuffer();
      const wb = XLSX.read(buffer, { type: 'array' });
      const firstSheet = wb.Sheets[wb.SheetNames[0]];
      const rawJson = XLSX.utils.sheet_to_json<Record<string, unknown>>(firstSheet, { defval: '' });
      if (rawJson.length === 0) {
        onToast('Berkas Excel/CSV tidak memiliki baris data.', 'error');
        return;
      }

      const fallbackDate = getLabWibToday();
      const batchId = `${tipeImport === 'FILE1_MASTER' ? 'IMP-F1' : 'IMP-F3'}-${Date.now()}`;
      const CHUNK = 400;

      if (tipeImport === 'FILE1_MASTER') {
        const parsed: NuhaMasterRow[] = rawJson.map((raw, idx) => {
          const tanggal = normalizeYmd(pickField(raw, ['tanggal', 'tgl daftar', 'tgl']), fallbackDate);
          const [yStr, mStr] = tanggal.split('-');
          const noLab = pickField(raw, ['no lab', 'nomor lab', 'kode lab', 'no_lab']) || `NL-${idx + 1}`;
          const noRm = pickField(raw, ['no rm', 'norm', 'no. rm', 'mrn']) || '-';
          const rawTest = pickField(raw, ['pemeriksaan', 'nama pemeriksaan', 'tindakan', 'test']);
          const rawCols: Record<string, string> = {};
          Object.keys(raw).slice(0, 25).forEach((k) => { rawCols[k] = String(raw[k] ?? ''); });
          return {
            rowKey: `F1|${tanggal}|${noLab}|${noRm}|${idx}`,
            batchId,
            tanggal,
            tahun: Number(yStr) || filterYear,
            periodeBulan: Math.min(12, Math.max(1, Number(mStr) || filterMonth)),
            noLab,
            noRm,
            namaPasien: pickField(raw, ['nama pasien', 'pasien', 'nama']) || '-',
            jenisKelamin: pickField(raw, ['jk', 'jenis kelamin', 'kelamin']) || '-',
            usia: pickField(raw, ['usia', 'umur']) || '-',
            instalasi: pickField(raw, ['instalasi', 'asal', 'unit']) || 'RAWAT JALAN',
            ruanganPoli: pickField(raw, ['ruangan', 'poli', 'bangsal']) || '-',
            dokterPengirim: pickField(raw, ['dokter', 'dpjp', 'pengirim']) || '-',
            penjamin: pickField(raw, ['penjamin', 'asuransi', 'cara bayar']) || 'BPJS',
            kategori: pickField(raw, ['kategori', 'kelompok', 'jenis']) || 'Hematologi',
            daftarTest: cleanNamaPemeriksaanNuha(rawTest).join(', '),
            jenisRequest: /cito|stat/i.test(pickField(raw, ['cito', 'prioritas', 'jenis request'])) ? 'CITO' : 'Reguler',
            rawCols,
          };
        });

        for (let i = 0; i < parsed.length; i += CHUNK) {
          setProgressText(`Mengimpor chunk ${Math.min(i + CHUNK, parsed.length)} / ${parsed.length}...`);
          await apiFetch('/api/lab/nuha/import', {
            method: 'POST',
            body: JSON.stringify({
              tipeImport: 'FILE1_MASTER',
              fileName: file.name,
              periodeLabel: `${String(filterMonth).padStart(2, '0')}/${filterYear}`,
              modeDuplikat,
              batchId: i === 0 ? batchId : `${batchId}-C${i}`,
              rows: parsed.slice(i, i + CHUNK),
            }),
          });
        }
        onToast(`Berhasil mengimpor ${parsed.length} baris NUHA File 1 (Master).`, 'success');
      } else {
        const parsed: NuhaRikjangRow[] = rawJson.map((raw, idx) => {
          const tanggal = normalizeYmd(pickField(raw, ['tanggal', 'tgl daftar', 'tgl']), fallbackDate);
          const [yStr, mStr] = tanggal.split('-');
          const noLab = pickField(raw, ['no lab', 'nomor lab', 'no_lab']) || `NL-${idx + 1}`;
          const noRm = pickField(raw, ['no rm', 'norm', 'no. rm']) || '-';
          const namaTestAsli = pickField(raw, ['nama pemeriksaan', 'pemeriksaan', 'tindakan', 'nama tarif', 'test']) || 'Pemeriksaan Lab';
          const namaTestBersih = cleanNamaPemeriksaanNuha(namaTestAsli)[0] || namaTestAsli;
          const rujukan = deteksiRujukanLuar(namaTestAsli);
          const hargaRp = parseRupiahToNumber(pickField(raw, ['harga', 'tarif', 'omzet', 'biaya', 'nominal']));
          const tatMenit = parseSelisihWaktuToMinutes(pickField(raw, ['selisih waktu', 'selisih', 'tat', 'waktu tunggu', 'durasi']));
          const isCito = /cito|stat/i.test(pickField(raw, ['cito', 'prioritas', 'request']));
          const targetTatMenit = rujukan.isRujukan ? 1440 : isCito ? 30 : 120;
          const rawCols: Record<string, string> = {};
          Object.keys(raw).slice(0, 28).forEach((k) => { rawCols[k] = String(raw[k] ?? ''); });
          return {
            rowKey: `F3|${tanggal}|${noLab}|${namaTestBersih.toLowerCase()}|${hargaRp}`,
            batchId,
            tanggal,
            tahun: Number(yStr) || filterYear,
            periodeBulan: Math.min(12, Math.max(1, Number(mStr) || filterMonth)),
            noLab,
            noRm,
            namaPasien: pickField(raw, ['nama pasien', 'pasien', 'nama']) || '-',
            instalasi: pickField(raw, ['instalasi', 'asal', 'unit']) || 'RAWAT JALAN',
            ruanganPoli: pickField(raw, ['ruangan', 'poli', 'bangsal']) || '-',
            penjamin: pickField(raw, ['penjamin', 'asuransi', 'cara bayar']) || 'BPJS',
            namaTestBersih,
            namaTestAsli,
            kategori: pickField(raw, ['kategori', 'kelompok']) || 'Kimia Klinik',
            jenisRequest: isCito ? 'CITO' : 'Reguler',
            isRujukanLuar: rujukan.isRujukan,
            labRujukan: rujukan.tujuan,
            hargaRp,
            tatMenit,
            targetTatMenit,
            statusTat: tatMenit <= targetTatMenit ? 'Patuh' : 'Tidak Patuh',
            rawCols,
          };
        });

        await apiFetch('/api/lab/nuha/import', {
          method: 'POST',
          body: JSON.stringify({
            tipeImport: 'FILE3_RIKJANG',
            fileName: file.name,
            periodeLabel: `${String(filterMonth).padStart(2, '0')}/${filterYear}`,
            modeDuplikat,
            batchId,
            rows: parsed,
          }),
        });
        onToast(`Berhasil mengimpor ${parsed.length} baris NUHA File 3 (Rikjang & Omzet).`, 'success');
      }
      onRefresh();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Gagal membaca berkas Excel/CSV NUHA.', 'error');
    } finally {
      setImporting(false);
      setProgressText('');
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  const handleRollback = async (batchId: string) => {
    if (!canWrite) return;
    try {
      await apiFetch(`/api/lab/nuha/batches/${encodeURIComponent(batchId)}/rollback`, { method: 'POST' });
      onToast(`Batch ${batchId} berhasil di-rollback.`, 'info');
      onRefresh();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Gagal melakukan rollback batch.', 'error');
    }
  };

  return (
    <div className="space-y-5">
      {/* KPI Archive */}
      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-3">
        <div className="rounded-2xl border border-emerald-900/10 bg-white p-4 shadow-sm dark:border-white/10 dark:bg-[#0D1A15]">
          <p className="text-xs text-slate-500">Arsip NUHA File 1 (Master 25 Kolom)</p>
          <p className="mt-1 font-mono text-2xl font-bold text-[#064E3B] dark:text-emerald-300">
            {nuha.masterRows.length.toLocaleString('id-ID')} <span className="text-xs font-sans font-normal text-slate-400">baris</span>
          </p>
        </div>
        <div className="rounded-2xl border border-emerald-900/10 bg-white p-4 shadow-sm dark:border-white/10 dark:bg-[#0D1A15]">
          <p className="text-xs text-slate-500">Arsip NUHA File 3 (Rikjang 28 Kolom)</p>
          <p className="mt-1 font-mono text-2xl font-bold text-[#0F766E] dark:text-teal-300">
            {nuha.rikjangRows.length.toLocaleString('id-ID')} <span className="text-xs font-sans font-normal text-slate-400">baris</span>
          </p>
        </div>
        <div className="rounded-2xl border border-emerald-900/10 bg-white p-4 shadow-sm dark:border-white/10 dark:bg-[#0D1A15]">
          <p className="text-xs text-slate-500">Total Omzet Terarsip (File 3)</p>
          <p className="mt-1 font-mono text-2xl font-bold text-[#15803D] dark:text-[#34D399]">
            {formatRupiah(totalOmzetF3)}
          </p>
        </div>
      </div>

      {/* Upload Box */}
      <div className="rounded-2xl border border-emerald-900/10 bg-white p-5 shadow-sm dark:border-white/10 dark:bg-[#0D1A15]">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h3 className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
              <FileSpreadsheet className="h-4 w-4 text-[#0F766E]" />
              Unggah Arsip Excel / CSV SIMRS NUHA (Penyimpanan Terpisah)
            </h3>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Pembersihan otomatis simbol <code className="font-mono">#</code> / <code className="font-mono">|</code>, penguraian nominal <code className="font-mono">Rp</code> & <code className="font-mono">Selisih Waktu</code>, deteksi anti-duplikat, serta dukungan rollback batch.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={tipeImport}
              onChange={(e) => setTipeImport(e.target.value as 'FILE1_MASTER' | 'FILE3_RIKJANG')}
              className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold dark:border-white/10 dark:bg-[#09130F]"
            >
              <option value="FILE1_MASTER">File 1 — Master (25 Kolom)</option>
              <option value="FILE3_RIKJANG">File 3 — Rikjang & Omzet (28 Kolom)</option>
            </select>
            <select
              value={modeDuplikat}
              onChange={(e) => setModeDuplikat(e.target.value as 'SKIP' | 'APPEND')}
              className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs dark:border-white/10 dark:bg-[#09130F]"
            >
              <option value="SKIP">Lewati Duplikat (Aman)</option>
              <option value="APPEND">Tambahkan Semua</option>
            </select>
            <input ref={fileRef} type="file" accept=".xlsx,.xls,.csv" onChange={handleFileChange} className="hidden" />
            <button
              type="button"
              disabled={!canWrite || importing}
              onClick={() => fileRef.current?.click()}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#064E3B] px-4 py-2 text-xs font-bold text-white hover:bg-[#15803D] disabled:opacity-50"
            >
              <Upload className="h-3.5 w-3.5" />
              {importing ? progressText || 'Mengimpor...' : 'Pilih Berkas Excel / CSV'}
            </button>
          </div>
        </div>
      </div>

      {/* Reconciliation Table */}
      <div className="overflow-hidden rounded-2xl border border-emerald-900/10 bg-white shadow-sm dark:border-white/10 dark:bg-[#0D1A15]">
        <div className="flex items-center gap-2 border-b border-slate-100 px-4 py-3 dark:border-white/10">
          <ArrowLeftRight className="h-4 w-4 text-[#0F766E]" />
          <h4 className="text-sm font-bold text-slate-900 dark:text-white">
            Rekonsiliasi Utilitas Analis vs NUHA F1 / F3 ({recon.periode})
          </h4>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[600px] text-left text-xs">
            <thead className="bg-emerald-50/70 text-[11px] uppercase tracking-wider text-[#064E3B] dark:bg-emerald-950/40 dark:text-emerald-200">
              <tr>
                <th className="px-4 py-2.5">Metrik</th>
                <th className="px-3 py-2.5 text-center">Utilitas Analis</th>
                <th className="px-3 py-2.5 text-center">NUHA File 1</th>
                <th className="px-3 py-2.5 text-center">NUHA File 3</th>
                <th className="px-4 py-2.5 text-right">Selisih (Analis − F3)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-mono tabular-nums dark:divide-white/5">
              <tr>
                <td className="px-4 py-2.5 font-sans font-semibold">Total Kunjungan Pasien</td>
                <td className="px-3 py-2.5 text-center">{recon.utilVisits}</td>
                <td className="px-3 py-2.5 text-center">{recon.f1Visits}</td>
                <td className="px-3 py-2.5 text-center">{recon.f3Visits}</td>
                <td className={`px-4 py-2.5 text-right font-bold ${recon.selisihVisitUtilVsF3 === 0 ? 'text-[#15803D]' : 'text-amber-600'}`}>{recon.selisihVisitUtilVsF3}</td>
              </tr>
              <tr>
                <td className="px-4 py-2.5 font-sans font-semibold">Total Item Parameter Test</td>
                <td className="px-3 py-2.5 text-center">{recon.utilTests}</td>
                <td className="px-3 py-2.5 text-center">—</td>
                <td className="px-3 py-2.5 text-center">{recon.f3Tests}</td>
                <td className={`px-4 py-2.5 text-right font-bold ${recon.selisihTestUtilVsF3 === 0 ? 'text-[#15803D]' : 'text-amber-600'}`}>{recon.selisihTestUtilVsF3}</td>
              </tr>
              <tr>
                <td className="px-4 py-2.5 font-sans font-semibold">Estimasi Omzet Rikjang</td>
                <td className="px-3 py-2.5 text-center">{formatRupiah(recon.utilOmzet)}</td>
                <td className="px-3 py-2.5 text-center">—</td>
                <td className="px-3 py-2.5 text-center">{formatRupiah(recon.f3Omzet)}</td>
                <td className="px-4 py-2.5 text-right font-bold">{formatRupiah(recon.selisihOmzet)}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      {/* Batch History & Rollback */}
      <div className="overflow-hidden rounded-2xl border border-emerald-900/10 bg-white shadow-sm dark:border-white/10 dark:bg-[#0D1A15]">
        <div className="border-b border-slate-100 px-4 py-3 dark:border-white/10">
          <h4 className="text-sm font-bold text-slate-900 dark:text-white">Riwayat Batch Import & Rollback</h4>
        </div>
        {nuha.batches.length === 0 ? (
          <p className="py-8 text-center text-xs text-slate-400">Belum ada riwayat unggahan berkas NUHA.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[680px] text-left text-xs">
              <thead className="bg-slate-50 text-[11px] uppercase tracking-wider text-slate-500 dark:bg-white/5">
                <tr>
                  <th className="px-3 py-2">Batch ID</th>
                  <th className="px-3 py-2">Tipe / File</th>
                  <th className="px-3 py-2 text-center">Masuk / Skip</th>
                  <th className="px-3 py-2 text-center">Status</th>
                  <th className="px-3 py-2 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-white/5">
                {nuha.batches.map((b) => (
                  <tr key={b.batchId}>
                    <td className="px-3 py-2 font-mono text-[11px]">{b.batchId}<div className="font-sans text-[10px] text-slate-400">{b.uploader}</div></td>
                    <td className="px-3 py-2"><div className="font-semibold">{b.tipeImport === 'FILE1_MASTER' ? 'File 1 Master' : 'File 3 Rikjang'}</div><div className="text-[11px] text-slate-400">{b.fileName}</div></td>
                    <td className="px-3 py-2 text-center font-mono">{b.insertedRows} / {b.skippedRows}</td>
                    <td className={`px-3 py-2 text-center font-semibold ${b.status === 'SELESAI' ? 'text-[#15803D]' : 'text-slate-400'}`}>{b.status}</td>
                    <td className="px-3 py-2 text-right">
                      {b.status === 'SELESAI' && canWrite && (
                        <button type="button" onClick={() => handleRollback(b.batchId)} className="inline-flex items-center gap-1 rounded-lg border border-rose-200 px-2.5 py-1 text-[11px] font-semibold text-rose-600 hover:bg-rose-50 dark:border-rose-500/30 dark:hover:bg-rose-950/30">
                          <RotateCcw className="h-3 w-3" /> Rollback
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
