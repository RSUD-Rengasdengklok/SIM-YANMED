import { ChangeEvent, DragEvent, useEffect, useMemo, useRef, useState } from 'react';
import type * as XLSX from 'xlsx';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  ClipboardPaste,
  FileSpreadsheet,
  FileText,
  Image as ImageIcon,
  Loader2,
  Pencil,
  RefreshCw,
  Search,
  Sparkles,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  MasterDataBundle,
  PriorityLevel,
  ServiceRecord,
  ShiftCode,
  SimrsBulkImportResult,
  SimrsColumnMappingItem,
  SimrsDraftRowInput,
  SimrsImportDraftRow,
  SimrsImportFieldKey,
  SimrsImportSourceType,
  UnitCode,
} from '../shared/types';
import { HOSPITAL_UNITS, UNIT_MAP } from '../shared/unitsData';
import { formatDmy } from '../shared/dateUtils';
import {
  ALLOWED_SIMRS_MEDIA_MIMES,
  ALLOWED_SIMRS_SPREADSHEET_EXTS,
  applyColumnMappingToRows,
  evaluateDraftRows,
  inferSimrsColumnMappingLocal,
  MAX_SIMRS_IMPORT_ROWS,
  MAX_SIMRS_MEDIA_BYTES,
  MAX_SIMRS_SPREADSHEET_BYTES,
  normalizeExtractedRow,
  SIMRS_TARGET_FIELDS,
} from '../shared/simrsImport';
import { apiFetch } from '../lib/api';

interface SimrsImportModalProps {
  open: boolean;
  onClose: () => void;
  master: MasterDataBundle;
  existingRecords: ServiceRecord[];
  defaultUnit: UnitCode;
  canChooseUnit: boolean;
  defaultStaffName: string;
  onImported: (result: SimrsBulkImportResult) => void;
  onToast: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

const SAMPLE_PASTE_TEXT = `No. RM\tNama Pasien\tTanggal\tJK\tAsal\tJaminan\tDPJP\tTindakan\tPrioritas\tJam Daftar\tJam Selesai
00-14-88-12\tSiti Rahmawati\t19/12/2026\tP\tIGD\tBPJS Kesehatan\tdr. Ryan Tresna Putra, Sp.PD\tFoto Thorax PA\tCito\t08:15\t09:10
00-14-88-13\tAhmad Fauzi\t19/12/2026\tL\tRawat Jalan\tUmum\tdr. Ditto Ruldifar Pribadi, Sp.B\tUSG Abdomen\tNormal\t08:40\t09:25
00-14-88-14\tNurlaela\t19/12/2026\tP\tRawat Inap\tBPJS Kesehatan\tdr. Yandi Jayaprana, Sp.OG\tFoto Thorax AP\tKritis\t09:00\t`;

function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result || '');
      const commaIdx = result.indexOf(',');
      resolve(commaIdx >= 0 ? result.slice(commaIdx + 1) : result);
    };
    reader.onerror = () => reject(new Error('Gagal membaca file dari perangkat.'));
    reader.readAsDataURL(file);
  });
}

function isSpecialistDoctor(name: string, spesialis: string): boolean {
  return /\bsp\./i.test(name) || (!/umum|igd|\bgp\b/i.test(spesialis) && Boolean(spesialis));
}

export function SimrsImportModal({
  open,
  onClose,
  master,
  existingRecords,
  defaultUnit,
  canChooseUnit,
  defaultStaffName,
  onImported,
  onToast,
}: SimrsImportModalProps) {
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [unitCode, setUnitCode] = useState<UnitCode>(defaultUnit);
  const [sourceType, setSourceType] = useState<SimrsImportSourceType>('excel');

  // Excel / CSV state
  const [spreadsheetName, setSpreadsheetName] = useState('');
  const [workbookRef, setWorkbookRef] = useState<XLSX.WorkBook | null>(null);
  const [sheetNames, setSheetNames] = useState<string[]>([]);
  const [activeSheet, setActiveSheet] = useState('');
  const [rawHeaders, setRawHeaders] = useState<string[]>([]);
  const [rawRows, setRawRows] = useState<Record<string, unknown>[]>([]);
  const [mappings, setMappings] = useState<SimrsColumnMappingItem[]>([]);
  const [mappingNote, setMappingNote] = useState('');
  const [mappingUsedFallback, setMappingUsedFallback] = useState(false);

  // Copy-paste text state
  const [pasteText, setPasteText] = useState('');

  // Media (photo / PDF) state
  const [mediaFile, setMediaFile] = useState<File | null>(null);
  const [mediaPreviewUrl, setMediaPreviewUrl] = useState('');

  // Processing & errors
  const [dragActive, setDragActive] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [processingLabel, setProcessingLabel] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  // Step 3 review state
  const [draftRows, setDraftRows] = useState<SimrsImportDraftRow[]>([]);
  const [reviewFilter, setReviewFilter] = useState<'all' | 'baru' | 'duplikat' | 'perlu_cek'>('all');
  const [reviewSearch, setReviewSearch] = useState('');
  const [skipDuplicates, setSkipDuplicates] = useState(true);
  const [editingRowId, setEditingRowId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [aiSummaryNote, setAiSummaryNote] = useState('');

  const spreadsheetInputRef = useRef<HTMLInputElement | null>(null);
  const mediaInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!open) return;
    setUnitCode(defaultUnit);
    setStep(1);
    setSourceType('excel');
    setErrorMsg('');
    setProcessing(false);
    setProcessingLabel('');
    setSpreadsheetName('');
    setWorkbookRef(null);
    setSheetNames([]);
    setActiveSheet('');
    setRawHeaders([]);
    setRawRows([]);
    setMappings([]);
    setMappingNote('');
    setMappingUsedFallback(false);
    setPasteText('');
    setMediaFile(null);
    if (mediaPreviewUrl) {
      URL.revokeObjectURL(mediaPreviewUrl);
      setMediaPreviewUrl('');
    }
    setDraftRows([]);
    setReviewFilter('all');
    setReviewSearch('');
    setEditingRowId(null);
    setSkipDuplicates(true);
    setAiSummaryNote('');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, defaultUnit]);

  useEffect(() => {
    return () => {
      if (mediaPreviewUrl) URL.revokeObjectURL(mediaPreviewUrl);
    };
  }, [mediaPreviewUrl]);

  const unitDef = UNIT_MAP[unitCode];

  const doctorGroups = useMemo(() => {
    const activeDocs = master.dokterList.filter((d) => d.statusAktif);
    const spesialis = activeDocs.filter((d) => isSpecialistDoctor(d.nama, d.spesialisasi));
    const umum = activeDocs.filter((d) => !isSpecialistDoctor(d.nama, d.spesialisasi));
    return { spesialis, umum };
  }, [master.dokterList]);

  const modalityGroups = useMemo(() => {
    const active = master.modalitasList.filter((x) => x.unitCode === unitCode && x.statusAktif);
    if (active.length > 0) {
      const map = new Map<string, string[]>();
      for (const m of active) {
        const key = m.ruangan || unitDef.shortName;
        const arr = map.get(key) || [];
        arr.push(m.nama);
        map.set(key, arr);
      }
      return Array.from(map.entries()).map(([label, items]) => ({ label, items }));
    }
    return [{ label: unitDef.shortName, items: unitDef.defaultLocations }];
  }, [master.modalitasList, unitCode, unitDef]);

  const unitExamNames = useMemo(
    () => master.pemeriksaan.filter((e) => e.unitCode === unitCode && e.statusAktif).map((e) => e.nama),
    [master.pemeriksaan, unitCode]
  );

  const summary = useMemo(() => {
    const total = draftRows.length;
    const baru = draftRows.filter((r) => r.status === 'baru').length;
    const duplikat = draftRows.filter((r) => r.status === 'duplikat').length;
    const perluCek = draftRows.filter((r) => r.status === 'perlu_cek').length;
    const selectedCount = draftRows.filter((r) => r.selected).length;
    return { total, baru, duplikat, perluCek, selectedCount };
  }, [draftRows]);

  const visibleDraftRows = useMemo(() => {
    const q = reviewSearch.trim().toLowerCase();
    return draftRows.filter((r) => {
      if (reviewFilter !== 'all' && r.status !== reviewFilter) return false;
      if (
        q &&
        !r.data.noRm.toLowerCase().includes(q) &&
        !r.data.namaPasien.toLowerCase().includes(q) &&
        !r.data.jenisPemeriksaan.toLowerCase().includes(q) &&
        !(r.data.dpjp || '').toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [draftRows, reviewFilter, reviewSearch]);

  const editingRow = useMemo(
    () => draftRows.find((r) => r.rowId === editingRowId) || null,
    [draftRows, editingRowId]
  );

  const loadSheetData = async (wb: XLSX.WorkBook, sheetName: string) => {
    const ws = wb.Sheets[sheetName];
    if (!ws) return;
    const XLSX = await import('xlsx');
    const matrix = XLSX.utils.sheet_to_json<unknown[]>(ws, { header: 1, defval: '' });
    if (matrix.length === 0) {
      setErrorMsg('Sheet yang dipilih kosong.');
      setRawHeaders([]);
      setRawRows([]);
      return;
    }

    // Find the most likely header row within first 8 rows (handles SIMRS report titles on top)
    let headerIdx = 0;
    let maxNonEmpty = 0;
    for (let i = 0; i < Math.min(8, matrix.length); i++) {
      const nonEmpty = (matrix[i] || []).filter((cell) => String(cell ?? '').trim() !== '').length;
      if (nonEmpty > maxNonEmpty && nonEmpty >= 2) {
        maxNonEmpty = nonEmpty;
        headerIdx = i;
      }
    }

    const headerCells = (matrix[headerIdx] || []).map((h, i) => {
      const t = String(h ?? '').trim();
      return t || `Kolom_${i + 1}`;
    });

    // Deduplicate identical header names cleanly
    const seen = new Map<string, number>();
    const uniqueHeaders = headerCells.map((h) => {
      const cnt = seen.get(h) || 0;
      seen.set(h, cnt + 1);
      return cnt === 0 ? h : `${h} (${cnt + 1})`;
    });

    const dataRows: Record<string, unknown>[] = [];
    for (let r = headerIdx + 1; r < matrix.length; r++) {
      const rowArr = matrix[r] || [];
      const hasVal = rowArr.some((c) => String(c ?? '').trim() !== '');
      if (!hasVal) continue;
      const obj: Record<string, unknown> = {};
      uniqueHeaders.forEach((h, ci) => {
        obj[h] = rowArr[ci] ?? '';
      });
      dataRows.push(obj);
      if (dataRows.length >= MAX_SIMRS_IMPORT_ROWS) break;
    }

    setActiveSheet(sheetName);
    setRawHeaders(uniqueHeaders);
    setRawRows(dataRows);
    setErrorMsg('');
  };

  const handleSpreadsheetFile = async (file: File) => {
    setErrorMsg('');
    const lowerName = file.name.toLowerCase();
    const validExt = ALLOWED_SIMRS_SPREADSHEET_EXTS.some((ext) => lowerName.endsWith(ext));
    if (!validExt) {
      setErrorMsg('Format tidak didukung. Pilih file Excel (.xlsx, .xls) atau CSV (.csv).');
      return;
    }
    if (file.size > MAX_SIMRS_SPREADSHEET_BYTES) {
      setErrorMsg('Ukuran file Excel/CSV melebihi batas maksimal 5 MB.');
      return;
    }
    try {
      const XLSX = await import('xlsx');
      const buf = await file.arrayBuffer();
      const wb = XLSX.read(buf, { type: 'array' });
      if (wb.SheetNames.length === 0) {
        setErrorMsg('Workbook Excel tidak memiliki sheet yang dapat dibaca.');
        return;
      }
      setWorkbookRef(wb);
      setSheetNames(wb.SheetNames);
      setSpreadsheetName(file.name);
      await loadSheetData(wb, wb.SheetNames[0]);
    } catch {
      setErrorMsg('Gagal membaca file Excel/CSV. Pastikan file tidak rusak atau terenkripsi password.');
    }
  };

  const handleMediaFile = (file: File) => {
    setErrorMsg('');
    const mime = file.type.toLowerCase();
    const lowerName = file.name.toLowerCase();
    const extOk =
      lowerName.endsWith('.png') ||
      lowerName.endsWith('.jpg') ||
      lowerName.endsWith('.jpeg') ||
      lowerName.endsWith('.webp') ||
      lowerName.endsWith('.pdf');
    if (!ALLOWED_SIMRS_MEDIA_MIMES.includes(mime) && !extOk) {
      setErrorMsg('Format file tidak didukung. Gunakan foto (.png, .jpg, .webp) atau dokumen PDF (.pdf).');
      return;
    }
    if (file.size > MAX_SIMRS_MEDIA_BYTES) {
      setErrorMsg('Ukuran foto/PDF melebihi batas maksimal 10 MB.');
      return;
    }
    if (mediaPreviewUrl) URL.revokeObjectURL(mediaPreviewUrl);
    setMediaFile(file);
    if (mime.startsWith('image/') || /\.(png|jpe?g|webp)$/i.test(lowerName)) {
      setMediaPreviewUrl(URL.createObjectURL(file));
    } else {
      setMediaPreviewUrl('');
    }
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragActive(false);
    const f = e.dataTransfer.files?.[0];
    if (!f) return;
    if (sourceType === 'excel') void handleSpreadsheetFile(f);
    if (sourceType === 'media') handleMediaFile(f);
  };

  const handleProceedFromStep1 = async () => {
    setErrorMsg('');
    if (sourceType === 'excel') {
      if (rawHeaders.length === 0 || rawRows.length === 0) {
        setErrorMsg('Unggah file Excel/CSV yang berisi minimal 1 baris data.');
        return;
      }
      setStep(2);
      setProcessing(true);
      setProcessingLabel('AI sedang memetakan nama kolom ekspor SIMRS...');
      setMappingUsedFallback(false);
      setMappingNote('');
      try {
        const res = await apiFetch<{
          mappings: SimrsColumnMappingItem[];
          usedAi?: boolean;
          note?: string;
        }>('/api/ai/map-simrs-columns', {
          method: 'POST',
          body: JSON.stringify({
            unitCode,
            headers: rawHeaders,
            sampleRows: rawRows.slice(0, 4),
          }),
        });
        const hydrated = res.mappings.map((m) => ({
          ...m,
          sampleValue: rawRows[0] ? String(rawRows[0][m.sourceColumn] ?? '').trim().slice(0, 60) : '',
        }));
        setMappings(hydrated);
        setMappingNote(res.note || 'Pemetaan kolom otomatis oleh AI selesai. Periksa sebelum lanjut.');
      } catch {
        // Graceful deterministic Indonesian synonym fallback
        const local = inferSimrsColumnMappingLocal(rawHeaders, rawRows[0]);
        setMappings(local);
        setMappingUsedFallback(true);
        setMappingNote(
          'Layanan AI sedang belum tersedia — kolom dipetakan otomatis menggunakan kamus SIMRS lokal. Anda dapat menyesuaikan dropdown di bawah.'
        );
      } finally {
        setProcessing(false);
        setProcessingLabel('');
      }
      return;
    }

    if (sourceType === 'text') {
      if (pasteText.trim().length < 10) {
        setErrorMsg('Tempelkan data teks dari SIMRS minimal 10 karakter terlebih dahulu.');
        return;
      }
      await runAiBatchExtraction({ textContent: pasteText.trim() });
      return;
    }

    if (sourceType === 'media') {
      if (!mediaFile) {
        setErrorMsg('Pilih file foto atau PDF hasil ekspor SIMRS terlebih dahulu.');
        return;
      }
      try {
        setStep(2);
        setProcessing(true);
        setProcessingLabel('Menyiapkan dokumen dan mengirim ke pembaca AI...');
        const b64 = await fileToBase64(mediaFile);
        const mime =
          mediaFile.type ||
          (mediaFile.name.toLowerCase().endsWith('.pdf') ? 'application/pdf' : 'image/jpeg');
        await runAiBatchExtraction({ mediaBase64: b64, mediaMimeType: mime });
      } catch (err) {
        setProcessing(false);
        setProcessingLabel('');
        setErrorMsg(err instanceof Error ? err.message : 'Gagal membaca file dokumen.');
      }
    }
  };

  const runAiBatchExtraction = async (payload: {
    textContent?: string;
    mediaBase64?: string;
    mediaMimeType?: string;
  }) => {
    setStep(2);
    setProcessing(true);
    setErrorMsg('');
    setProcessingLabel(
      payload.mediaBase64
        ? 'AI sedang membaca tabel & tulisan dari foto/PDF SIMRS...'
        : 'AI sedang mengurai baris teks salin-tempel SIMRS...'
    );
    try {
      const res = await apiFetch<{ rows: Record<string, unknown>[]; summaryNote?: string }>(
        '/api/ai/parse-simrs-batch',
        {
          method: 'POST',
          body: JSON.stringify({
            unitCode,
            ...payload,
          }),
        }
      );
      if (!res.rows || res.rows.length === 0) {
        setErrorMsg(
          'AI tidak menemukan baris pasien yang terbaca jelas. Pastikan foto/PDF tidak buram atau teks berisi kolom pasien.'
        );
        return;
      }
      const normalized = res.rows
        .slice(0, MAX_SIMRS_IMPORT_ROWS)
        .map((r) => normalizeExtractedRow(r, unitCode, master, defaultStaffName));
      const evaluated = evaluateDraftRows(normalized, existingRecords);
      setDraftRows(evaluated);
      setAiSummaryNote(res.summaryNote || `${evaluated.length} baris berhasil diekstrak dari dokumen.`);
      setReviewFilter('all');
      setStep(3);
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Gagal membaca dokumen SIMRS dengan AI. Periksa koneksi atau deployment Edge Function ai-assistant.'
      );
    } finally {
      setProcessing(false);
      setProcessingLabel('');
    }
  };

  const handleApplyExcelMapping = () => {
    const mapped = applyColumnMappingToRows(rawRows, mappings, unitCode, master, defaultStaffName);
    if (mapped.length === 0) {
      setErrorMsg('Tidak ada baris valid yang terbentuk dari pemetaan saat ini. Pastikan minimal No. RM, Nama, atau Tindakan terpetakan.');
      return;
    }
    const evaluated = evaluateDraftRows(mapped, existingRecords);
    setDraftRows(evaluated);
    setAiSummaryNote(`${evaluated.length} baris terbaca dari ${spreadsheetName} (Sheet: ${activeSheet}).`);
    setReviewFilter('all');
    setErrorMsg('');
    setStep(3);
  };

  const updateRowSelection = (rowId: string, selected: boolean) => {
    setDraftRows((prev) => prev.map((r) => (r.rowId === rowId ? { ...r, selected } : r)));
  };

  const updateRowField = (rowId: string, patch: Partial<SimrsDraftRowInput>) => {
    setDraftRows((prev) => {
      const selMap = new Map(prev.map((r) => [r.rowId, r.selected]));
      const ids = prev.map((r) => r.rowId);
      const nextInputs = prev.map((r) =>
        r.rowId === rowId
          ? {
              ...r.data,
              ...patch,
              isThorax:
                r.data.unitCode === 'RAD' &&
                String(patch.jenisPemeriksaan ?? r.data.jenisPemeriksaan)
                  .toLowerCase()
                  .includes('thorax'),
            }
          : r.data
      );
      return evaluateDraftRows(nextInputs, existingRecords, selMap, ids);
    });
  };

  const deleteDraftRow = (rowId: string) => {
    setDraftRows((prev) => {
      const remaining = prev.filter((r) => r.rowId !== rowId);
      const selMap = new Map(remaining.map((r) => [r.rowId, r.selected]));
      const ids = remaining.map((r) => r.rowId);
      return evaluateDraftRows(
        remaining.map((r) => r.data),
        existingRecords,
        selMap,
        ids
      );
    });
    if (editingRowId === rowId) setEditingRowId(null);
  };

  const selectAllNew = () => {
    setDraftRows((prev) => prev.map((r) => ({ ...r, selected: r.status === 'baru' })));
  };

  const clearSelection = () => {
    setDraftRows((prev) => prev.map((r) => ({ ...r, selected: false })));
  };

  const handleBulkSave = async () => {
    const selectedRows = draftRows.filter((r) => r.selected);
    if (selectedRows.length === 0) {
      onToast('Pilih minimal 1 baris data untuk disimpan.', 'info');
      return;
    }
    const incompleteSelected = selectedRows.filter(
      (r) => !r.data.noRm.trim() || !r.data.namaPasien.trim() || !r.data.jenisPemeriksaan.trim()
    );
    if (incompleteSelected.length > 0) {
      setErrorMsg(
        `Terdapat ${incompleteSelected.length} baris terpilih yang No. RM, Nama Pasien, atau Tindakan-nya masih kosong. Lengkapi atau hapus centang terlebih dahulu.`
      );
      return;
    }

    setSaving(true);
    setErrorMsg('');
    try {
      const sourceLabel =
        sourceType === 'excel'
          ? spreadsheetName || 'Excel/CSV'
          : sourceType === 'media'
            ? mediaFile?.name || 'Foto/PDF'
            : 'Salin-Tempel Teks';
      const res = await apiFetch<SimrsBulkImportResult>('/api/records/bulk', {
        method: 'POST',
        body: JSON.stringify({
          records: selectedRows.map((r) => r.data),
          skipDuplicates,
          sourceLabel,
        }),
      });
      onImported(res);
      onClose();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal menyimpan data impor massal.');
    } finally {
      setSaving(false);
    }
  };

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-2 sm:p-4">
      <div className="bg-white dark:bg-[#111D18] border border-[#DCE5DF] dark:border-[#243B31] rounded-[28px] w-full max-w-6xl max-h-[92vh] flex flex-col shadow-2xl overflow-hidden">
        {/* Modal Header */}
        <div className="px-5 sm:px-6 py-4 border-b border-[#E0EAE3] dark:border-[#1E3129] flex items-center justify-between gap-3 shrink-0 bg-[#FAFBF9] dark:bg-[#0D1713]">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-2xl bg-[#15803D] text-white flex items-center justify-center shrink-0">
              <Sparkles className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base sm:text-lg font-bold text-[#0F1E17] dark:text-white truncate">
                Impor Cerdas SIMRS (AI)
              </h2>
              <p className="text-xs text-[#55695E] dark:text-[#9BB2A5] truncate">
                Excel/CSV, teks salin-tempel, atau foto/PDF → tinjau tabel → simpan massal
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup jendela impor"
            className="w-9 h-9 rounded-2xl border border-[#DCE5DF] dark:border-[#243B31] flex items-center justify-center text-[#55695E] dark:text-[#9BB2A5] hover:text-[#0F1E17] dark:hover:text-white cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* 3-Step Stepper */}
        <div className="px-5 sm:px-6 py-3 border-b border-[#E0EAE3] dark:border-[#1E3129] flex items-center justify-between gap-2 bg-white dark:bg-[#111D18] shrink-0 overflow-x-auto">
          <div className="flex items-center gap-3 sm:gap-5">
            {(
              [
                [1, 'Sumber Data'],
                [2, sourceType === 'excel' ? 'Pemetaan Kolom' : 'Pembacaan AI'],
                [3, 'Tinjau & Simpan'],
              ] as const
            ).map(([num, label], idx) => {
              const active = step === num;
              const done = step > num;
              return (
                <div key={num} className="flex items-center gap-2 shrink-0">
                  <span
                    className={`w-6 h-6 rounded-full text-xs font-bold font-mono flex items-center justify-center ${
                      done
                        ? 'bg-[#15803D] text-white'
                        : active
                          ? 'bg-[#064E3B] dark:bg-[#15803D] text-white'
                          : 'bg-[#EEF3F0] dark:bg-[#182922] text-[#55695E] dark:text-[#9BB2A5]'
                    }`}
                  >
                    {done ? '✓' : num}
                  </span>
                  <span
                    className={`text-xs font-semibold whitespace-nowrap ${
                      active || done
                        ? 'text-[#0F1E17] dark:text-white'
                        : 'text-[#55695E] dark:text-[#9BB2A5]'
                    }`}
                  >
                    {label}
                  </span>
                  {idx < 2 && <div className="w-6 sm:w-10 h-px bg-[#DCE5DF] dark:bg-[#243B31] ml-1" />}
                </div>
              );
            })}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <span className="text-[11px] font-semibold text-[#55695E] dark:text-[#9BB2A5] hidden sm:inline">
              Unit Tujuan:
            </span>
            {canChooseUnit && step === 1 ? (
              <select
                value={unitCode}
                onChange={(e) => setUnitCode(e.target.value as UnitCode)}
                className="px-3 py-1.5 rounded-xl bg-[#F3F6F4] dark:bg-[#0B1410] border border-[#DCE5DF] dark:border-[#243B31] text-xs font-semibold text-[#0F1E17] dark:text-white"
              >
                {HOSPITAL_UNITS.map((u) => (
                  <option key={u.code} value={u.code}>
                    {u.shortName}
                  </option>
                ))}
              </select>
            ) : (
              <span className="px-2.5 py-1 rounded-xl bg-[#E8F5EC] dark:bg-[#163125] text-[#15803D] dark:text-[#34D399] text-xs font-bold whitespace-nowrap">
                {unitDef.shortName}
              </span>
            )}
          </div>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-4">
          {errorMsg && (
            <div className="p-3.5 rounded-2xl bg-red-50 dark:bg-red-950/35 border border-red-200 dark:border-red-900/60 flex items-start gap-2.5 text-xs text-red-700 dark:text-red-300">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <div className="flex-1">{errorMsg}</div>
            </div>
          )}

          {/* ================= STEP 1: SUMBER DATA ================= */}
          {step === 1 && (
            <div className="space-y-5">
              {/* 3 Source Tabs */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                {(
                  [
                    {
                      key: 'excel' as const,
                      title: 'File Excel / CSV',
                      desc: 'Tarikan .xlsx, .xls, atau .csv (maks. 5 MB)',
                      icon: FileSpreadsheet,
                    },
                    {
                      key: 'text' as const,
                      title: 'Salin-Tempel Teks',
                      desc: 'Copy-paste tabel SIMRS, laporan, atau catatan',
                      icon: ClipboardPaste,
                    },
                    {
                      key: 'media' as const,
                      title: 'Foto / PDF Dokumen',
                      desc: 'Tangkapan layar, foto cetak, atau PDF (maks. 10 MB)',
                      icon: ImageIcon,
                    },
                  ]
                ).map((t) => {
                  const Icon = t.icon;
                  const active = sourceType === t.key;
                  return (
                    <button
                      key={t.key}
                      type="button"
                      onClick={() => {
                        setSourceType(t.key);
                        setErrorMsg('');
                      }}
                      className={`p-4 rounded-2xl border text-left transition-all cursor-pointer flex items-start gap-3 ${
                        active
                          ? 'bg-[#F3FAF5] dark:bg-[#14291F] border-[#15803D] ring-1 ring-[#15803D]/30'
                          : 'bg-[#FAFBF9] dark:bg-[#0D1713] border-[#DCE5DF] dark:border-[#243B31] hover:border-[#15803D]/60'
                      }`}
                    >
                      <div
                        className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                          active
                            ? 'bg-[#15803D] text-white'
                            : 'bg-[#E8EFEA] dark:bg-[#1A2D25] text-[#55695E] dark:text-[#9BB2A5]'
                        }`}
                      >
                        <Icon className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-[#0F1E17] dark:text-white">{t.title}</p>
                        <p className="text-[11px] text-[#55695E] dark:text-[#9BB2A5] mt-0.5 leading-snug">
                          {t.desc}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Tab 1: Excel / CSV */}
              {sourceType === 'excel' && (
                <div className="space-y-4">
                  <div
                    onDragOver={(e) => {
                      e.preventDefault();
                      setDragActive(true);
                    }}
                    onDragLeave={() => setDragActive(false)}
                    onDrop={handleDrop}
                    onClick={() => spreadsheetInputRef.current?.click()}
                    className={`border-2 border-dashed rounded-3xl p-8 text-center transition-all cursor-pointer ${
                      dragActive
                        ? 'border-[#15803D] bg-[#F3FAF5] dark:bg-[#14291F]'
                        : 'border-[#C9D8CE] dark:border-[#263F34] bg-[#FAFBF9] dark:bg-[#0D1713] hover:border-[#15803D]'
                    }`}
                  >
                    <input
                      ref={spreadsheetInputRef}
                      type="file"
                      accept=".xlsx,.xls,.csv"
                      className="hidden"
                      onChange={(e: ChangeEvent<HTMLInputElement>) => {
                        const f = e.target.files?.[0];
                        if (f) void handleSpreadsheetFile(f);
                        e.target.value = '';
                      }}
                    />
                    <div className="w-12 h-12 rounded-2xl bg-[#E8F5EC] dark:bg-[#163125] text-[#15803D] dark:text-[#34D399] flex items-center justify-center mx-auto mb-3">
                      <Upload className="w-6 h-6" />
                    </div>
                    <p className="text-sm font-bold text-[#0F1E17] dark:text-white">
                      {spreadsheetName ? spreadsheetName : 'Tarik & lepas file Excel/CSV SIMRS di sini'}
                    </p>
                    <p className="text-xs text-[#55695E] dark:text-[#9BB2A5] mt-1">
                      atau klik untuk memilih file dari komputer (maksimal {MAX_SIMRS_IMPORT_ROWS} baris per gelombang)
                    </p>
                  </div>

                  {rawHeaders.length > 0 && (
                    <div className="p-4 rounded-2xl bg-[#F3FAF5] dark:bg-[#14291F] border border-[#C6E4D0] dark:border-[#244A39] space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2 text-xs font-bold text-[#064E3B] dark:text-[#34D399]">
                          <CheckCircle2 className="w-4 h-4" />
                          <span>
                            Terbaca <span className="font-mono tabular-nums">{rawRows.length}</span> baris &middot;{' '}
                            <span className="font-mono tabular-nums">{rawHeaders.length}</span> kolom
                          </span>
                        </div>
                        {sheetNames.length > 1 && (
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-semibold text-[#55695E] dark:text-[#9BB2A5]">Sheet:</span>
                            <select
                              value={activeSheet}
                              onChange={(e) => {
                                if (workbookRef) loadSheetData(workbookRef, e.target.value);
                              }}
                              className="px-2.5 py-1 rounded-xl bg-white dark:bg-[#0B1410] border border-[#C6E4D0] dark:border-[#244A39] text-xs font-semibold"
                            >
                              {sheetNames.map((s) => (
                                <option key={s} value={s}>
                                  {s}
                                </option>
                              ))}
                            </select>
                          </div>
                        )}
                      </div>
                      <div className="text-[11px] text-[#55695E] dark:text-[#9BB2A5] truncate">
                        Kolom terdeteksi: <span className="font-mono">{rawHeaders.join(' · ')}</span>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Tab 2: Salin-Tempel Teks */}
              {sourceType === 'text' && (
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <label className="text-xs font-bold text-[#0F1E17] dark:text-white">
                      Tempelkan tabel atau daftar kunjungan dari SIMRS
                    </label>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setPasteText(SAMPLE_PASTE_TEXT)}
                        className="px-3 py-1 rounded-xl bg-[#E8F5EC] dark:bg-[#163125] text-[#15803D] dark:text-[#34D399] text-xs font-semibold cursor-pointer hover:bg-[#D5ECDC]"
                      >
                        Muat Contoh Format
                      </button>
                      {pasteText && (
                        <button
                          type="button"
                          onClick={() => setPasteText('')}
                          className="px-2.5 py-1 rounded-xl border border-[#DCE5DF] dark:border-[#243B31] text-xs font-semibold text-[#55695E] dark:text-[#9BB2A5] cursor-pointer"
                        >
                          Bersihkan
                        </button>
                      )}
                    </div>
                  </div>
                  <textarea
                    rows={10}
                    value={pasteText}
                    onChange={(e) => setPasteText(e.target.value)}
                    placeholder="Contoh: salin langsung blok baris dari Excel/SIMRS, laporan shift WhatsApp, atau daftar kunjungan pasien..."
                    className="w-full p-4 rounded-2xl bg-[#FAFBF9] dark:bg-[#0D1713] border border-[#DCE5DF] dark:border-[#243B31] text-xs font-mono text-[#0F1E17] dark:text-white focus:outline-none focus:border-[#15803D] leading-relaxed"
                  />
                  <p className="text-[11px] text-[#55695E] dark:text-[#9BB2A5]">
                    AI akan memisahkan tiap baris pasien, mencocokkan nama dokter spesialis/IGD serta kamar/bed master secara otomatis. Data tidak disimpan pada riwayat model AI.
                  </p>
                </div>
              )}

              {/* Tab 3: Foto / PDF */}
              {sourceType === 'media' && (
                <div className="space-y-4">
                  <div
                    onDragOver={(e) => {
                      e.preventDefault();
                      setDragActive(true);
                    }}
                    onDragLeave={() => setDragActive(false)}
                    onDrop={handleDrop}
                    onClick={() => mediaInputRef.current?.click()}
                    className={`border-2 border-dashed rounded-3xl p-8 text-center transition-all cursor-pointer ${
                      dragActive
                        ? 'border-[#15803D] bg-[#F3FAF5] dark:bg-[#14291F]'
                        : 'border-[#C9D8CE] dark:border-[#263F34] bg-[#FAFBF9] dark:bg-[#0D1713] hover:border-[#15803D]'
                    }`}
                  >
                    <input
                      ref={mediaInputRef}
                      type="file"
                      accept="image/png,image/jpeg,image/webp,application/pdf"
                      className="hidden"
                      onChange={(e: ChangeEvent<HTMLInputElement>) => {
                        const f = e.target.files?.[0];
                        if (f) handleMediaFile(f);
                        e.target.value = '';
                      }}
                    />
                    <div className="w-12 h-12 rounded-2xl bg-[#E8F5EC] dark:bg-[#163125] text-[#15803D] dark:text-[#34D399] flex items-center justify-center mx-auto mb-3">
                      <FileText className="w-6 h-6" />
                    </div>
                    <p className="text-sm font-bold text-[#0F1E17] dark:text-white">
                      {mediaFile ? mediaFile.name : 'Unggah foto tabel, screenshot SIMRS, atau PDF'}
                    </p>
                    <p className="text-xs text-[#55695E] dark:text-[#9BB2A5] mt-1">
                      Mendukung PNG, JPG, WEBP, atau PDF hingga 10 MB
                    </p>
                  </div>

                  {mediaFile && (
                    <div className="p-4 rounded-2xl bg-[#FAFBF9] dark:bg-[#0D1713] border border-[#DCE5DF] dark:border-[#243B31] flex flex-col sm:flex-row items-center gap-4">
                      {mediaPreviewUrl ? (
                        <img
                          src={mediaPreviewUrl}
                          alt="Pratinjau dokumen SIMRS"
                          className="w-36 h-24 object-cover rounded-xl border border-[#DCE5DF] dark:border-[#243B31] shrink-0"
                        />
                      ) : (
                        <div className="w-16 h-20 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/50 flex items-center justify-center text-red-600 dark:text-red-400 font-bold text-xs shrink-0">
                          PDF
                        </div>
                      )}
                      <div className="flex-1 min-w-0 text-center sm:text-left">
                        <p className="text-sm font-bold text-[#0F1E17] dark:text-white truncate">
                          {mediaFile.name}
                        </p>
                        <p className="text-xs text-[#55695E] dark:text-[#9BB2A5] font-mono mt-0.5">
                          {(mediaFile.size / 1024).toFixed(0)} KB · {mediaFile.type || 'Dokumen'}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setMediaFile(null);
                          if (mediaPreviewUrl) {
                            URL.revokeObjectURL(mediaPreviewUrl);
                            setMediaPreviewUrl('');
                          }
                        }}
                        className="px-3 py-1.5 rounded-xl border border-[#DCE5DF] dark:border-[#243B31] text-xs font-semibold text-red-600 dark:text-red-400 cursor-pointer"
                      >
                        Ganti File
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* ================= STEP 2: PEMETAAN / PEMBACAAN AI ================= */}
          {step === 2 && (
            <div className="space-y-4">
              {processing ? (
                <div className="py-16 text-center space-y-4">
                  <div className="w-14 h-14 rounded-3xl bg-[#E8F5EC] dark:bg-[#163125] text-[#15803D] dark:text-[#34D399] flex items-center justify-center mx-auto">
                    <Loader2 className="w-7 h-7 animate-spin" />
                  </div>
                  <div className="space-y-1">
                    <p className="text-base font-bold text-[#0F1E17] dark:text-white">
                      {processingLabel || 'Memproses data SIMRS...'}
                    </p>
                    <p className="text-xs text-[#55695E] dark:text-[#9BB2A5]">
                      Mohon tunggu beberapa detik. Sistem juga mencocokkan nama dokter dan kamar/bed master.
                    </p>
                  </div>
                </div>
              ) : sourceType === 'excel' ? (
                <div className="space-y-4">
                  {mappingNote && (
                    <div
                      className={`p-3.5 rounded-2xl border text-xs flex items-start gap-2.5 ${
                        mappingUsedFallback
                          ? 'bg-amber-50 dark:bg-amber-950/30 border-amber-200 dark:border-amber-900/50 text-amber-800 dark:text-amber-300'
                          : 'bg-[#F3FAF5] dark:bg-[#14291F] border-[#C6E4D0] dark:border-[#244A39] text-[#064E3B] dark:text-[#34D399]'
                      }`}
                    >
                      <Sparkles className="w-4 h-4 shrink-0 mt-0.5" />
                      <span>{mappingNote}</span>
                    </div>
                  )}

                  <div className="border border-[#DCE5DF] dark:border-[#243B31] rounded-2xl overflow-hidden">
                    <div className="overflow-x-auto">
                      <table className="w-full text-left border-collapse text-xs">
                        <thead>
                          <tr className="bg-[#F6F9F7] dark:bg-[#0D1713] border-b border-[#DCE5DF] dark:border-[#243B31] text-[11px] font-bold uppercase tracking-wider text-[#55695E] dark:text-[#9BB2A5]">
                            <th className="py-3 px-4">Kolom Sumber ({spreadsheetName})</th>
                            <th className="py-3 px-4">Contoh Isi Baris 1</th>
                            <th className="py-3 px-4 w-72">Petakan ke Field Aplikasi</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#EEF3F0] dark:divide-[#1D2F27]">
                          {mappings.map((m, idx) => (
                            <tr key={m.sourceColumn} className="hover:bg-[#FAFBF9] dark:hover:bg-[#15241D]">
                              <td className="py-2.5 px-4 font-semibold text-[#0F1E17] dark:text-white">
                                {m.sourceColumn}
                              </td>
                              <td className="py-2.5 px-4 font-mono text-[#55695E] dark:text-[#9BB2A5] max-w-xs truncate">
                                {m.sampleValue || '—'}
                              </td>
                              <td className="py-2.5 px-4">
                                <select
                                  value={m.targetField}
                                  onChange={(e) => {
                                    const nextField = e.target.value as SimrsImportFieldKey;
                                    setMappings((prev) =>
                                      prev.map((item, i) =>
                                        i === idx ? { ...item, targetField: nextField } : item
                                      )
                                    );
                                  }}
                                  className={`w-full px-3 py-1.5 rounded-xl border text-xs font-semibold ${
                                    m.targetField !== 'ignore'
                                      ? 'bg-[#F3FAF5] dark:bg-[#14291F] border-[#86EFAC] dark:border-[#1E563A] text-[#064E3B] dark:text-[#34D399]'
                                      : 'bg-white dark:bg-[#0B1410] border-[#DCE5DF] dark:border-[#243B31] text-[#55695E] dark:text-[#9BB2A5]'
                                  }`}
                                >
                                  {SIMRS_TARGET_FIELDS.map((f) => (
                                    <option key={f.key} value={f.key}>
                                      {f.label}{f.required ? ' *' : ''}
                                    </option>
                                  ))}
                                </select>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="py-12 text-center space-y-4">
                  <p className="text-sm text-[#55695E] dark:text-[#9BB2A5]">
                    Pembacaan dokumen berhenti karena kendala di atas. Silakan coba ulang atau kembali ke Langkah 1.
                  </p>
                  <button
                    type="button"
                    onClick={() => void handleProceedFromStep1()}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-2xl bg-[#15803D] text-white text-xs font-bold cursor-pointer"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    Coba Baca Ulang
                  </button>
                </div>
              )}
            </div>
          )}

          {/* ================= STEP 3: TINJAU & SIMPAN MASSAL ================= */}
          {step === 3 && (
            <div className="space-y-4">
              {aiSummaryNote && (
                <div className="px-4 py-2.5 rounded-2xl bg-[#F3FAF5] dark:bg-[#14291F] border border-[#C6E4D0] dark:border-[#244A39] text-xs text-[#064E3B] dark:text-[#34D399] flex items-center gap-2">
                  <Sparkles className="w-4 h-4 shrink-0" />
                  <span>{aiSummaryNote}</span>
                </div>
              )}

              {/* Summary Strip */}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                <div className="p-3.5 rounded-2xl bg-[#FAFBF9] dark:bg-[#0D1713] border border-[#DCE5DF] dark:border-[#243B31]">
                  <p className="text-[11px] font-semibold text-[#55695E] dark:text-[#9BB2A5]">Total Dibaca</p>
                  <p className="text-xl font-extrabold font-mono tabular-nums text-[#0F1E17] dark:text-white mt-0.5">
                    {summary.total}
                  </p>
                </div>
                <div className="p-3.5 rounded-2xl bg-[#F3FAF5] dark:bg-[#13291E] border border-[#C6E4D0] dark:border-[#224A37]">
                  <p className="text-[11px] font-semibold text-[#15803D] dark:text-[#34D399]">Siap Disimpan (Baru)</p>
                  <p className="text-xl font-extrabold font-mono tabular-nums text-[#064E3B] dark:text-[#34D399] mt-0.5">
                    {summary.baru}
                  </p>
                </div>
                <div className="p-3.5 rounded-2xl bg-[#F4F6F5] dark:bg-[#141D1A] border border-[#DCE5DF] dark:border-[#243B31]">
                  <p className="text-[11px] font-semibold text-[#55695E] dark:text-[#9BB2A5]">Duplikat Dilewati</p>
                  <p className="text-xl font-extrabold font-mono tabular-nums text-[#55695E] dark:text-[#B4C6BC] mt-0.5">
                    {summary.duplikat}
                  </p>
                </div>
                <div className="p-3.5 rounded-2xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900/50">
                  <p className="text-[11px] font-semibold text-amber-700 dark:text-amber-300">Perlu Dilengkapi</p>
                  <p className="text-xl font-extrabold font-mono tabular-nums text-amber-700 dark:text-amber-300 mt-0.5">
                    {summary.perluCek}
                  </p>
                </div>
              </div>

              {/* Controls Toolbar */}
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center bg-[#F3F6F4] dark:bg-[#0B1410] p-1 rounded-2xl border border-[#DCE5DF] dark:border-[#243B31]">
                  {(
                    [
                      ['all', `Semua (${summary.total})`],
                      ['baru', `Baru (${summary.baru})`],
                      ['duplikat', `Duplikat (${summary.duplikat})`],
                      ['perlu_cek', `Perlu Cek (${summary.perluCek})`],
                    ] as const
                  ).map(([k, lbl]) => (
                    <button
                      key={k}
                      type="button"
                      onClick={() => setReviewFilter(k)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-semibold cursor-pointer whitespace-nowrap ${
                        reviewFilter === k
                          ? 'bg-white dark:bg-[#182922] text-[#15803D] dark:text-[#34D399] shadow-xs'
                          : 'text-[#55695E] dark:text-[#9BB2A5]'
                      }`}
                    >
                      {lbl}
                    </button>
                  ))}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-2xl bg-[#F3F6F4] dark:bg-[#0B1410] border border-[#DCE5DF] dark:border-[#243B31]">
                    <Search className="w-3.5 h-3.5 text-[#55695E]" />
                    <input
                      value={reviewSearch}
                      onChange={(e) => setReviewSearch(e.target.value)}
                      placeholder="Cari RM / nama / tindakan..."
                      className="bg-transparent text-xs text-[#0F1E17] dark:text-white focus:outline-none w-44"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={selectAllNew}
                    className="px-3 py-1.5 rounded-xl border border-[#DCE5DF] dark:border-[#243B31] text-xs font-semibold text-[#15803D] dark:text-[#34D399] cursor-pointer whitespace-nowrap hover:bg-[#F3FAF5] dark:hover:bg-[#14291F]"
                  >
                    Pilih Semua Baru
                  </button>
                  <button
                    type="button"
                    onClick={clearSelection}
                    className="px-3 py-1.5 rounded-xl border border-[#DCE5DF] dark:border-[#243B31] text-xs font-semibold text-[#55695E] dark:text-[#9BB2A5] cursor-pointer whitespace-nowrap"
                  >
                    Kosongkan
                  </button>
                </div>
              </div>

              {/* Staging Table */}
              <div className="border border-[#DCE5DF] dark:border-[#243B31] rounded-2xl overflow-hidden">
                <div className="overflow-x-auto max-h-[420px]">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead className="sticky top-0 z-10 bg-[#F6F9F7] dark:bg-[#0D1713] border-b border-[#DCE5DF] dark:border-[#243B31]">
                      <tr className="text-[11px] font-bold uppercase tracking-wider text-[#55695E] dark:text-[#9BB2A5]">
                        <th className="py-3 px-3 w-10 text-center">Pilih</th>
                        <th className="py-3 px-3">Status</th>
                        <th className="py-3 px-3">Tgl / Jam</th>
                        <th className="py-3 px-3">Pasien &amp; No. RM</th>
                        <th className="py-3 px-3">Tindakan / Layanan</th>
                        <th className="py-3 px-3">DPJP &amp; Lokasi</th>
                        <th className="py-3 px-3 text-right">Aksi</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#EEF3F0] dark:divide-[#1D2F27]">
                      {visibleDraftRows.length === 0 ? (
                        <tr>
                          <td colSpan={7} className="py-10 text-center text-[#55695E] dark:text-[#9BB2A5]">
                            Tidak ada baris yang cocok dengan filter saat ini.
                          </td>
                        </tr>
                      ) : (
                        visibleDraftRows.map((row) => (
                          <tr
                            key={row.rowId}
                            className={`transition-colors ${
                              row.status === 'duplikat'
                                ? 'bg-[#F7F9F8]/70 dark:bg-[#0F1714]/60 opacity-80'
                                : row.status === 'perlu_cek'
                                  ? 'bg-amber-50/40 dark:bg-amber-950/15'
                                  : 'hover:bg-[#F7FAF8] dark:hover:bg-[#15241D]'
                            }`}
                          >
                            <td className="py-3 px-3 text-center align-top">
                              <input
                                type="checkbox"
                                checked={row.selected}
                                onChange={(e) => updateRowSelection(row.rowId, e.target.checked)}
                                className="w-4 h-4 accent-[#15803D] cursor-pointer mt-0.5"
                              />
                            </td>
                            <td className="py-3 px-3 align-top whitespace-nowrap">
                              {row.status === 'baru' && (
                                <span className="text-[11px] font-bold text-[#15803D] dark:text-[#34D399]">
                                  Baru
                                </span>
                              )}
                              {row.status === 'duplikat' && (
                                <div>
                                  <span className="text-[11px] font-bold text-[#55695E] dark:text-[#9BB2A5]">
                                    Duplikat — dilewati
                                  </span>
                                  <div className="text-[10px] text-[#55695E] dark:text-[#9BB2A5] font-mono">
                                    {row.duplicateReason}
                                  </div>
                                </div>
                              )}
                              {row.status === 'perlu_cek' && (
                                <div>
                                  <span className="text-[11px] font-bold text-amber-700 dark:text-amber-300">
                                    Perlu cek
                                  </span>
                                  <div className="text-[10px] text-amber-700 dark:text-amber-400">
                                    {row.issues.join(', ')}
                                  </div>
                                </div>
                              )}
                            </td>
                            <td className="py-3 px-3 align-top whitespace-nowrap font-mono tabular-nums text-[#0F1E17] dark:text-white">
                              <div>{formatDmy(row.data.tanggalMasuk)}</div>
                              <div className="text-[10px] text-[#55695E] dark:text-[#9BB2A5]">
                                {row.data.waktuDaftar || '08:00'} → {row.data.waktuEkspertise || 'Menunggu'}
                              </div>
                            </td>
                            <td className="py-3 px-3 align-top min-w-[160px]">
                              <div className="font-semibold text-[#0F1E17] dark:text-white">
                                {row.data.namaPasien || <span className="text-red-500 italic">(Nama kosong)</span>}
                              </div>
                              <div className="text-[11px] font-mono text-[#55695E] dark:text-[#9BB2A5]">
                                {row.data.noRm || <span className="text-red-500 font-sans italic">(RM kosong)</span>}
                                {' · '}
                                <span className="font-sans">{row.data.asalPasien}</span>
                              </div>
                            </td>
                            <td className="py-3 px-3 align-top min-w-[170px]">
                              <div className="font-medium text-[#0F1E17] dark:text-white">
                                {row.data.jenisPemeriksaan || (
                                  <span className="text-red-500 italic">(Tindakan kosong)</span>
                                )}
                              </div>
                              <div className="text-[10px] text-[#55695E] dark:text-[#9BB2A5]">
                                {row.data.jenisJaminan}
                                {row.data.prioritas && row.data.prioritas !== 'Normal' && (
                                  <span className="text-amber-600 dark:text-amber-400 font-semibold">
                                    {' '}
                                    · {row.data.prioritas}
                                  </span>
                                )}
                              </div>
                            </td>
                            <td className="py-3 px-3 align-top min-w-[160px]">
                              <div className="text-[#0F1E17] dark:text-white">{row.data.dpjp || '-'}</div>
                              <div className="text-[10px] text-[#55695E] dark:text-[#9BB2A5]">
                                {row.data.modalitas || '-'}
                              </div>
                            </td>
                            <td className="py-3 px-3 align-top text-right whitespace-nowrap">
                              <div className="inline-flex items-center gap-1">
                                <button
                                  type="button"
                                  title="Edit baris ini"
                                  onClick={() => setEditingRowId(row.rowId)}
                                  className="p-1.5 rounded-xl border border-[#DCE5DF] dark:border-[#243B31] text-[#55695E] dark:text-[#9BB2A5] hover:text-[#15803D] cursor-pointer"
                                >
                                  <Pencil className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  title="Hapus baris dari antrean impor"
                                  onClick={() => deleteDraftRow(row.rowId)}
                                  className="p-1.5 rounded-xl border border-[#DCE5DF] dark:border-[#243B31] text-[#55695E] dark:text-[#9BB2A5] hover:text-red-600 cursor-pointer"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>

              <label className="inline-flex items-center gap-2 text-xs text-[#55695E] dark:text-[#9BB2A5] cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={skipDuplicates}
                  onChange={(e) => setSkipDuplicates(e.target.checked)}
                  className="w-4 h-4 accent-[#15803D]"
                />
                <span>Lewati otomatis di server apabila data dengan No. RM, tanggal, dan tindakan yang sama sudah tersimpan</span>
              </label>
            </div>
          )}
        </div>

        {/* Sticky Footer */}
        <div className="px-5 sm:px-6 py-3.5 border-t border-[#E0EAE3] dark:border-[#1E3129] bg-[#FAFBF9] dark:bg-[#0D1713] flex items-center justify-between gap-3 shrink-0">
          <div>
            {step > 1 && (
              <button
                type="button"
                disabled={processing || saving}
                onClick={() => {
                  setErrorMsg('');
                  if (step === 3 && sourceType === 'excel') setStep(2);
                  else setStep(1);
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-2xl border border-[#DCE5DF] dark:border-[#243B31] text-xs font-semibold text-[#0F1E17] dark:text-white cursor-pointer disabled:opacity-50"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                Kembali
              </button>
            )}
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              disabled={processing || saving}
              onClick={onClose}
              className="px-4 py-2 rounded-2xl border border-[#DCE5DF] dark:border-[#243B31] text-xs font-semibold text-[#55695E] dark:text-[#9BB2A5] cursor-pointer"
            >
              Batal
            </button>

            {step === 1 && (
              <button
                type="button"
                onClick={() => void handleProceedFromStep1()}
                className="inline-flex items-center gap-1.5 px-5 py-2 rounded-2xl bg-[#064E3B] hover:bg-[#053D2E] dark:bg-[#15803D] dark:hover:bg-[#166534] text-white text-xs font-bold cursor-pointer whitespace-nowrap"
              >
                {sourceType === 'excel' ? 'Petakan Kolom (AI)' : 'Baca dengan AI'}
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            )}

            {step === 2 && sourceType === 'excel' && !processing && (
              <button
                type="button"
                onClick={handleApplyExcelMapping}
                className="inline-flex items-center gap-1.5 px-5 py-2 rounded-2xl bg-[#064E3B] hover:bg-[#053D2E] dark:bg-[#15803D] dark:hover:bg-[#166534] text-white text-xs font-bold cursor-pointer whitespace-nowrap"
              >
                Tinjau Data ({rawRows.length} Baris)
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            )}

            {step === 3 && (
              <button
                type="button"
                disabled={saving || summary.selectedCount === 0}
                onClick={() => void handleBulkSave()}
                className="inline-flex items-center gap-1.5 px-5 py-2 rounded-2xl bg-[#064E3B] hover:bg-[#053D2E] dark:bg-[#15803D] dark:hover:bg-[#166534] text-white text-xs font-bold cursor-pointer whitespace-nowrap disabled:opacity-50"
              >
                {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                Simpan Terpilih ({summary.selectedCount} Data)
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Inline Row Edit Sub-Modal */}
      {editingRow && (
        <div className="fixed inset-0 z-[60] bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-[#111D18] border border-[#DCE5DF] dark:border-[#243B31] rounded-3xl w-full max-w-2xl p-5 sm:p-6 space-y-4 shadow-2xl max-h-[88vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-[#0F1E17] dark:text-white">
                Edit Baris Draf Impor
              </h3>
              <button
                type="button"
                onClick={() => setEditingRowId(null)}
                className="w-8 h-8 rounded-xl border border-[#DCE5DF] dark:border-[#243B31] flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <label className="space-y-1">
                <span className="font-semibold text-[#55695E] dark:text-[#9BB2A5]">No. RM *</span>
                <input
                  value={editingRow.data.noRm}
                  onChange={(e) => updateRowField(editingRow.rowId, { noRm: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl bg-[#F6F9F7] dark:bg-[#0D1713] border border-[#DCE5DF] dark:border-[#243B31] font-mono text-[#0F1E17] dark:text-white"
                />
              </label>

              <label className="space-y-1">
                <span className="font-semibold text-[#55695E] dark:text-[#9BB2A5]">Nama Pasien *</span>
                <input
                  value={editingRow.data.namaPasien}
                  onChange={(e) => updateRowField(editingRow.rowId, { namaPasien: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl bg-[#F6F9F7] dark:bg-[#0D1713] border border-[#DCE5DF] dark:border-[#243B31] text-[#0F1E17] dark:text-white"
                />
              </label>

              <label className="space-y-1">
                <span className="font-semibold text-[#55695E] dark:text-[#9BB2A5]">Tanggal Layanan *</span>
                <input
                  type="date"
                  value={editingRow.data.tanggalMasuk}
                  onChange={(e) => updateRowField(editingRow.rowId, { tanggalMasuk: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl bg-[#F6F9F7] dark:bg-[#0D1713] border border-[#DCE5DF] dark:border-[#243B31] font-mono text-[#0F1E17] dark:text-white"
                />
              </label>

              <label className="space-y-1">
                <span className="font-semibold text-[#55695E] dark:text-[#9BB2A5]">Prioritas</span>
                <select
                  value={editingRow.data.prioritas || 'Normal'}
                  onChange={(e) => updateRowField(editingRow.rowId, { prioritas: e.target.value as PriorityLevel })}
                  className="w-full px-3 py-2 rounded-xl bg-[#F6F9F7] dark:bg-[#0D1713] border border-[#DCE5DF] dark:border-[#243B31] text-[#0F1E17] dark:text-white"
                >
                  <option value="Normal">Normal</option>
                  <option value="Cito">Cito</option>
                  <option value="Kritis">Kritis</option>
                </select>
              </label>

              <label className="space-y-1 sm:col-span-2">
                <span className="font-semibold text-[#55695E] dark:text-[#9BB2A5]">
                  Jenis Pemeriksaan / Tindakan *
                </span>
                <input
                  list="simrs-exam-datalist"
                  value={editingRow.data.jenisPemeriksaan}
                  onChange={(e) => updateRowField(editingRow.rowId, { jenisPemeriksaan: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl bg-[#F6F9F7] dark:bg-[#0D1713] border border-[#DCE5DF] dark:border-[#243B31] text-[#0F1E17] dark:text-white"
                />
                <datalist id="simrs-exam-datalist">
                  {unitExamNames.map((n) => (
                    <option key={n} value={n} />
                  ))}
                </datalist>
              </label>

              <label className="space-y-1">
                <span className="font-semibold text-[#55695E] dark:text-[#9BB2A5]">Dokter DPJP</span>
                <select
                  value={editingRow.data.dpjp || ''}
                  onChange={(e) => updateRowField(editingRow.rowId, { dpjp: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl bg-[#F6F9F7] dark:bg-[#0D1713] border border-[#DCE5DF] dark:border-[#243B31] text-[#0F1E17] dark:text-white"
                >
                  <option value="">-- Pilih Dokter --</option>
                  {doctorGroups.spesialis.length > 0 && (
                    <optgroup label="Dokter Spesialis">
                      {doctorGroups.spesialis.map((d) => (
                        <option key={d.id} value={d.nama}>
                          {d.nama} ({d.spesialisasi})
                        </option>
                      ))}
                    </optgroup>
                  )}
                  {doctorGroups.umum.length > 0 && (
                    <optgroup label="Dokter IGD / Umum (GP)">
                      {doctorGroups.umum.map((d) => (
                        <option key={d.id} value={d.nama}>
                          {d.nama}
                        </option>
                      ))}
                    </optgroup>
                  )}
                </select>
              </label>

              <label className="space-y-1">
                <span className="font-semibold text-[#55695E] dark:text-[#9BB2A5]">
                  {unitCode === 'RI' ? 'Kamar / Bed Rawat Inap' : 'Modalitas / Ruangan'}
                </span>
                <select
                  value={editingRow.data.modalitas || ''}
                  onChange={(e) => updateRowField(editingRow.rowId, { modalitas: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl bg-[#F6F9F7] dark:bg-[#0D1713] border border-[#DCE5DF] dark:border-[#243B31] text-[#0F1E17] dark:text-white"
                >
                  <option value="">-- Pilih Lokasi --</option>
                  {modalityGroups.map((grp) => (
                    <optgroup key={grp.label} label={grp.label}>
                      {grp.items.map((item) => (
                        <option key={`${grp.label}-${item}`} value={item}>
                          {item}
                        </option>
                      ))}
                    </optgroup>
                  ))}
                </select>
              </label>

              <label className="space-y-1">
                <span className="font-semibold text-[#55695E] dark:text-[#9BB2A5]">Shift</span>
                <select
                  value={editingRow.data.sif || 'SIF 1'}
                  onChange={(e) => updateRowField(editingRow.rowId, { sif: e.target.value as ShiftCode })}
                  className="w-full px-3 py-2 rounded-xl bg-[#F6F9F7] dark:bg-[#0D1713] border border-[#DCE5DF] dark:border-[#243B31] text-[#0F1E17] dark:text-white"
                >
                  <option value="SIF 1">SIF 1 (Pagi)</option>
                  <option value="SIF 2">SIF 2 (Sore)</option>
                  <option value="SIF 3">SIF 3 (Malam)</option>
                </select>
              </label>

              <label className="space-y-1">
                <span className="font-semibold text-[#55695E] dark:text-[#9BB2A5]">Jam Daftar / Order</span>
                <input
                  type="time"
                  value={editingRow.data.waktuDaftar || '08:00'}
                  onChange={(e) => updateRowField(editingRow.rowId, { waktuDaftar: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl bg-[#F6F9F7] dark:bg-[#0D1713] border border-[#DCE5DF] dark:border-[#243B31] font-mono text-[#0F1E17] dark:text-white"
                />
              </label>

              <label className="space-y-1">
                <span className="font-semibold text-[#55695E] dark:text-[#9BB2A5]">Jam Ekspertise / Selesai</span>
                <input
                  type="time"
                  value={editingRow.data.waktuEkspertise || ''}
                  onChange={(e) => updateRowField(editingRow.rowId, { waktuEkspertise: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl bg-[#F6F9F7] dark:bg-[#0D1713] border border-[#DCE5DF] dark:border-[#243B31] font-mono text-[#0F1E17] dark:text-white"
                />
              </label>

              <label className="space-y-1">
                <span className="font-semibold text-[#55695E] dark:text-[#9BB2A5]">Jaminan</span>
                <select
                  value={editingRow.data.jenisJaminan || 'BPJS Kesehatan'}
                  onChange={(e) => updateRowField(editingRow.rowId, { jenisJaminan: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl bg-[#F6F9F7] dark:bg-[#0D1713] border border-[#DCE5DF] dark:border-[#243B31] text-[#0F1E17] dark:text-white"
                >
                  {master.jaminan.map((j) => (
                    <option key={j} value={j}>
                      {j}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setEditingRowId(null)}
                className="px-5 py-2 rounded-2xl bg-[#15803D] text-white text-xs font-bold cursor-pointer"
              >
                Selesai Edit Baris
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
