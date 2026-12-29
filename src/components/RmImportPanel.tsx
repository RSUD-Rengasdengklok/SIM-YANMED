import { useMemo, useRef, useState } from 'react';

import { AlertTriangle, CheckCircle2, FileSpreadsheet, UploadCloud } from 'lucide-react';
import type {
  MasterDataBundle,
  RmDataLock,
  RmImportKind,
  RmImportSummary,
} from '../shared/types';
import {
  extractPeriodYmFromRecord,
  findActiveLockForPeriod,
  formatRmMoney,
  parsePendingRows,
  parseRekapInapRows,
  parseRekapJalanRows,
  parseSemongkoRows,
  parseTxtEklaimRows,
  ParsedRmImportPayload,
} from '../shared/rmCasemix';

interface RmImportPanelProps {
  master: MasterDataBundle;
  locks: RmDataLock[];
  canWrite: boolean;
  onExecuteImport: (kind: RmImportKind, rows: Record<string, unknown>[]) => Promise<RmImportSummary>;
}

const IMPORT_OPTIONS: Array<{ kind: RmImportKind; label: string; desc: string; accept: string }> = [
  {
    kind: 'REKAP_INAP',
    label: 'Excel Rekap Rawat Inap',
    desc: 'Pasien tanpa kode ICD otomatis masuk ke antrean Belum Dicoding.',
    accept: '.xlsx,.xls,.csv,.tsv',
  },
  {
    kind: 'REKAP_JALAN',
    label: 'Excel Rekap Rawat Jalan / IGD',
    desc: 'Mendukung Konsul Internal (KONSUL_) & pemisahan otomatis IGD → Ranap.',
    accept: '.xlsx,.xls,.csv,.tsv',
  },
  {
    kind: 'SEMONGKO',
    label: 'File Semongko (Penempatan Kamar)',
    desc: 'Menggabungkan pindah kamar menjadi tanggal masuk awal, pulang akhir & bed final.',
    accept: '.xlsx,.xls,.csv,.tsv',
  },
  {
    kind: 'TXT_EKLAIM',
    label: 'TXT E-Klaim (Revisi Pending)',
    desc: 'Memperbarui Pending Tahap 2 > Tahap 1 tanpa menimpa klaim reguler asli.',
    accept: '.txt,.tsv,.csv,.xlsx',
  },
  {
    kind: 'PENDING_T1',
    label: 'Daftar Pending Tahap 1',
    desc: 'Menambahkan daftar kasus Pending Tahap 1 ke tabel revisi terpisah.',
    accept: '.xlsx,.xls,.csv,.tsv',
  },
  {
    kind: 'PENDING_T2',
    label: 'Daftar Pending Tahap 2',
    desc: 'Menambahkan kasus Pending Tahap 2 tanpa mengubah histori Tahap 1.',
    accept: '.xlsx,.xls,.csv,.tsv',
  },
];

export function RmImportPanel({ master, locks, canWrite, onExecuteImport }: RmImportPanelProps) {
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [kind, setKind] = useState<RmImportKind>('REKAP_INAP');
  const [fileName, setFileName] = useState('');
  const [parsing, setParsing] = useState(false);
  const [importing, setImporting] = useState(false);
  const [parsed, setParsed] = useState<ParsedRmImportPayload | null>(null);
  const [lastSummary, setLastSummary] = useState<RmImportSummary | null>(null);
  const [errorMsg, setErrorMsg] = useState('');

  const rowsForUpload = useMemo<Record<string, unknown>[]>(() => {
    if (!parsed) return [];
    if (kind === 'REKAP_INAP' || kind === 'SEMONGKO') return (parsed.inapDrafts || []) as Record<string, unknown>[];
    if (kind === 'REKAP_JALAN') return (parsed.jalanDrafts || []) as Record<string, unknown>[];
    if (kind === 'TXT_EKLAIM') return (parsed.eklaimDrafts || []) as Record<string, unknown>[];
    return (parsed.pendingDrafts || []) as Record<string, unknown>[];
  }, [parsed, kind]);

  const previewStats = useMemo(() => {
    const scope =
      kind === 'PENDING_T2'
        ? 'PENDING_2'
        : kind === 'PENDING_T1'
          ? 'PENDING_1'
          : 'CBGS_REGULER';
    let uncoded = 0;
    let coded = 0;
    let locked = 0;
    for (const r of rowsForUpload) {
      const ym = extractPeriodYmFromRecord(
        String(r.tanggalAcuanKlaim || ''),
        String(r.tanggalPulang || ''),
        String(r.tanggalRegistrasi || ''),
        String(r.noSep || '')
      );
      if (kind !== 'TXT_EKLAIM' && findActiveLockForPeriod(locks, scope, ym)) locked++;
      if (String(r.icd10 || '').trim()) coded++;
      else uncoded++;
    }
    return { total: rowsForUpload.length, uncoded, coded, locked };
  }, [rowsForUpload, kind, locks]);

  const handleFileSelected = async (file: File) => {
    setErrorMsg('');
    setLastSummary(null);
    setParsing(true);
    setFileName(file.name);
    try {
      const XLSX = await import('xlsx');
      const ext = file.name.toLowerCase().split('.').pop() || '';
      let rawRows: Record<string, unknown>[] = [];
      if (ext === 'txt' || ext === 'tsv') {
        const text = await file.text();
        const wb = XLSX.read(text, { type: 'string', FS: '\t', raw: false });
        const ws = wb.Sheets[wb.SheetNames[0]];
        rawRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(ws, { defval: '' });
      } else {
        const buf = await file.arrayBuffer();
        const wb = XLSX.read(buf, { type: 'array', cellDates: false });
        const ws = wb.Sheets[wb.SheetNames[0]];
        rawRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(ws, { defval: '' });
      }

      let result: ParsedRmImportPayload;
      if (kind === 'REKAP_INAP') result = parseRekapInapRows(rawRows, master.dokterList);
      else if (kind === 'REKAP_JALAN') result = parseRekapJalanRows(rawRows, master.dokterList);
      else if (kind === 'SEMONGKO') result = parseSemongkoRows(rawRows, master.dokterList);
      else if (kind === 'TXT_EKLAIM') result = parseTxtEklaimRows(rawRows);
      else result = parsePendingRows(rawRows, kind === 'PENDING_T2' ? 'Tahap_2' : 'Tahap_1', master.dokterList);

      setParsed(result);
    } catch (err) {
      setParsed(null);
      setErrorMsg(err instanceof Error ? err.message : 'Gagal membaca file import.');
    } finally {
      setParsing(false);
    }
  };

  const handleConfirmImport = async () => {
    if (rowsForUpload.length === 0) return;
    setImporting(true);
    setErrorMsg('');
    try {
      const summary = await onExecuteImport(kind, rowsForUpload);
      setLastSummary(summary);
      setParsed(null);
      setFileName('');
      if (fileRef.current) fileRef.current.value = '';
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal menyimpan hasil import.');
    } finally {
      setImporting(false);
    }
  };

  const activeOpt = IMPORT_OPTIONS.find((o) => o.kind === kind)!;

  return (
    <div className="space-y-4">
      <div className="bg-white dark:bg-[#111D18] border border-[#DCE5DF] dark:border-[#243B31] rounded-3xl p-5 space-y-4">
        <div>
          <h3 className="text-base font-bold text-[#0F1E17] dark:text-white">Import Cerdas Rekam Medis</h3>
          <p className="text-xs text-[#55695E] dark:text-[#9BB2A5] mt-0.5">
            Pembacaan otomatis tanggal No. SEP BPJS (MMYY), normalisasi 23 dokter resmi &amp; 5 zona Rawat Inap. Baris tanpa ICD masuk antrean Belum Dicoding.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
          {IMPORT_OPTIONS.map((opt) => {
            const active = kind === opt.kind;
            return (
              <button
                key={opt.kind}
                type="button"
                onClick={() => {
                  setKind(opt.kind);
                  setParsed(null);
                  setErrorMsg('');
                  setLastSummary(null);
                }}
                className={`text-left p-3.5 rounded-2xl border transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#EAF5EE] dark:bg-[#163125] border-[#15803D] dark:border-[#34D399]'
                    : 'bg-[#FAFBF9] dark:bg-[#0D1713] border-[#DCE5DF] dark:border-[#243B31] hover:border-[#15803D]/60'
                }`}
              >
                <p className="text-xs font-bold text-[#0F1E17] dark:text-white">{opt.label}</p>
                <p className="text-[11px] text-[#55695E] dark:text-[#9BB2A5] mt-1 leading-snug">{opt.desc}</p>
              </button>
            );
          })}
        </div>

        <div className="border-2 border-dashed border-[#C7D7CD] dark:border-[#284539] rounded-2xl p-6 text-center bg-[#F7FAF8] dark:bg-[#0D1713]">
          <UploadCloud className="w-8 h-8 mx-auto text-[#15803D] dark:text-[#34D399]" />
          <p className="text-sm font-semibold text-[#0F1E17] dark:text-white mt-2">
            {fileName ? `File dipilih: ${fileName}` : `Pilih file untuk ${activeOpt.label}`}
          </p>
          <p className="text-xs text-[#55695E] dark:text-[#9BB2A5] mt-1">
            Format didukung: {activeOpt.accept} · Diproses lokal di browser sebelum disimpan.
          </p>
          <input
            ref={fileRef}
            type="file"
            accept={activeOpt.accept}
            disabled={!canWrite || parsing}
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void handleFileSelected(f);
            }}
            className="hidden"
          />
          <button
            type="button"
            disabled={!canWrite || parsing}
            onClick={() => fileRef.current?.click()}
            className="mt-4 inline-flex items-center gap-1.5 px-4 py-2 rounded-2xl bg-[#064E3B] hover:bg-[#053D2E] dark:bg-[#15803D] dark:hover:bg-[#166534] text-white text-xs font-bold cursor-pointer disabled:opacity-50"
          >
            <FileSpreadsheet className="w-4 h-4" />
            {parsing ? 'Membaca File...' : 'Pilih File'}
          </button>
        </div>

        {errorMsg && (
          <div className="p-3 rounded-2xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800 flex items-center gap-2 text-xs text-rose-700 dark:text-rose-300">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        {lastSummary && (
          <div className="p-4 rounded-2xl bg-[#EAF5EE] dark:bg-[#163125] border border-[#C6E4D0] dark:border-[#244A39] text-xs space-y-1.5">
            <div className="flex items-center gap-2 font-bold text-[#064E3B] dark:text-[#34D399]">
              <CheckCircle2 className="w-4 h-4" />
              <span>{lastSummary.message}</span>
            </div>
            {lastSummary.excludedIgdToRanapCount > 0 && (
              <p className="text-[#55695E] dark:text-[#9BB2A5]">
                {lastSummary.excludedIgdToRanapCount} kunjungan IGD/Rajal otomatis ditandai masuk Rawat Inap.
              </p>
            )}
            {lastSummary.warnings.slice(0, 4).map((w, i) => (
              <p key={i} className="text-amber-700 dark:text-amber-300">
                • {w}
              </p>
            ))}
          </div>
        )}
      </div>

      {/* Preview Table */}
      {parsed && (
        <div className="bg-white dark:bg-[#111D18] border border-[#DCE5DF] dark:border-[#243B31] rounded-3xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h4 className="text-sm font-bold text-[#0F1E17] dark:text-white">
                Pratinjau Hasil Normalisasi ({previewStats.total} baris)
              </h4>
              <p className="text-xs text-[#55695E] dark:text-[#9BB2A5] mt-0.5 font-mono tabular-nums">
                Antrean Belum Dicoding: <strong className="text-amber-700 dark:text-amber-300">{previewStats.uncoded}</strong> ·
                Sudah Dicoding: <strong className="text-[#15803D] dark:text-[#34D399]">{previewStats.coded}</strong>
                {previewStats.locked > 0 ? ` · Dilewati (Periode Terkunci): ${previewStats.locked}` : ''}
              </p>
            </div>
            <button
              type="button"
              disabled={importing || rowsForUpload.length === 0 || !canWrite}
              onClick={() => void handleConfirmImport()}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-2xl bg-[#064E3B] hover:bg-[#053D2E] dark:bg-[#15803D] dark:hover:bg-[#166534] text-white text-xs font-bold cursor-pointer disabled:opacity-50"
            >
              {importing ? 'Menyimpan...' : 'Simpan Hasil Import'}
            </button>
          </div>

          {parsed.warnings.length > 0 && (
            <div className="p-3 rounded-2xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 text-xs text-amber-800 dark:text-amber-300 space-y-1">
              {parsed.warnings.slice(0, 5).map((w, i) => (
                <p key={i}>• {w}</p>
              ))}
            </div>
          )}

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-[#DCE5DF] dark:border-[#243B31] text-[11px] font-bold uppercase tracking-wider text-[#55695E] dark:text-[#9BB2A5]">
                  <th className="py-2.5 px-3">No. SEP</th>
                  <th className="py-2.5 px-3">Pasien / No. RM</th>
                  <th className="py-2.5 px-3">Ruangan / Layanan</th>
                  <th className="py-2.5 px-3">Periode</th>
                  <th className="py-2.5 px-3">ICD-10 / ICD-9</th>
                  <th className="py-2.5 px-3 text-right">Tarif INA-CBG</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EEF3F0] dark:divide-[#1D2F27]">
                {rowsForUpload.slice(0, 15).map((row, idx) => (
                  <tr key={idx}>
                    <td className="py-2 px-3 font-mono tabular-nums text-[#0F1E17] dark:text-white whitespace-nowrap">
                      {String(row.noSep || '-')}
                    </td>
                    <td className="py-2 px-3">
                      <p className="font-semibold text-[#0F1E17] dark:text-white">{String(row.namaPasien || '-')}</p>
                      <p className="text-[11px] font-mono text-[#55695E] dark:text-[#9BB2A5]">{String(row.noRm || '-')}</p>
                    </td>
                    <td className="py-2 px-3 text-[#55695E] dark:text-[#9BB2A5]">
                      {String(row.namaRuangan || row.jenisLayanan || '-')}
                    </td>
                    <td className="py-2 px-3 font-mono tabular-nums text-[#55695E] dark:text-[#9BB2A5]">
                      {String(row.periodYm || row.tanggalPulang || '-')}
                    </td>
                    <td className="py-2 px-3 font-mono tabular-nums">
                      {String(row.icd10 || '').trim() ? (
                        <span className="text-[#15803D] dark:text-[#34D399] font-semibold">
                          {String(row.icd10)}
                          {row.icd9 ? ` / ${String(row.icd9)}` : ''}
                        </span>
                      ) : (
                        <span className="text-amber-700 dark:text-amber-300 font-semibold">Belum Dicoding</span>
                      )}
                    </td>
                    <td className="py-2 px-3 text-right font-mono tabular-nums text-[#0F1E17] dark:text-white">
                      {formatRmMoney(Number(row.tarifInacbg || 0))}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {rowsForUpload.length > 15 && (
              <p className="text-[11px] text-[#55695E] dark:text-[#9BB2A5] pt-2 px-3">
                Menampilkan 15 baris pertama dari total {rowsForUpload.length} baris siap disimpan.
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
