import { FormEvent, useEffect, useMemo, useState } from 'react';
import { AlertTriangle, CheckCircle2, Lock, Plus, Trash2, X } from 'lucide-react';
import type {
  MasterDataBundle,
  RmClaimInap,
  RmClaimJalan,
  RmClaimPending,
  RmDataLock,
  RmPendingStage,
} from '../shared/types';
import {
  computeCodingAndCompleteness,
  extractPeriodYmFromRecord,
  findActiveLockForPeriod,
  formatPeriodYmLabel,
  formatRmMoney,
  normalizeIcdList,
  RM_KELAS_LIST,
  RM_OUTPATIENT_POLI_LIST,
  splitIcdCodes,
} from '../shared/rmCasemix';
import { INPATIENT_ZONES } from '../shared/inpatientRooms';
import { IcdAutocomplete } from './IcdAutocomplete';

export type RmModalMode =
  | { kind: 'inap'; record: RmClaimInap | null }
  | { kind: 'jalan'; record: RmClaimJalan | null }
  | { kind: 'pending'; record: RmClaimPending | null; defaultStage: RmPendingStage };

interface RmClaimModalProps {
  mode: RmModalMode | null;
  master: MasterDataBundle;
  locks: RmDataLock[];
  onClose: () => void;
  onSaveInap: (payload: Record<string, unknown>, id?: string) => Promise<void>;
  onSaveJalan: (payload: Record<string, unknown>, id?: string) => Promise<void>;
  onSavePending: (payload: Record<string, unknown>, id?: string) => Promise<void>;
}

function MultiIcdField({
  kind,
  label,
  codes,
  onChange,
  disabled,
}: {
  kind: 'icd10' | 'icd9';
  label: string;
  codes: string[];
  onChange: (next: string[]) => void;
  disabled?: boolean;
}) {
  const [labelsMap, setLabelsMap] = useState<Record<string, string>>({});

  const addCode = (entry: { code: string; display: string }) => {
    const clean = entry.code.trim().toUpperCase();
    if (!clean) return;
    if (!codes.includes(clean)) {
      onChange([...codes, clean]);
    }
    setLabelsMap((prev) => ({ ...prev, [clean]: entry.display }));
  };

  const removeCode = (code: string) => {
    onChange(codes.filter((c) => c !== code));
  };

  return (
    <div className="space-y-2">
      <IcdAutocomplete
        kind={kind}
        label={label}
        disabled={disabled}
        placeholder={
          kind === 'icd10'
            ? 'Ketik kode (mis. A91) atau diagnosis untuk menambahkan...'
            : 'Ketik kode (mis. 99.18) atau prosedur untuk menambahkan...'
        }
        onSelect={addCode}
      />
      {codes.length > 0 ? (
        <div className="flex flex-wrap gap-1.5">
          {codes.map((code, i) => (
            <span
              key={code}
              className="inline-flex items-center gap-1.5 pl-2.5 pr-1.5 py-1 rounded-xl bg-[#EAF5EE] dark:bg-[#163125] border border-[#CBE4D3] dark:border-[#244A39] text-[11px] font-medium text-[#064E3B] dark:text-[#34D399]"
              title={labelsMap[code] || code}
            >
              <span className="font-mono font-bold tabular-nums">{code}</span>
              {i === 0 && kind === 'icd10' && (
                <span className="text-[10px] text-[#55695E] dark:text-[#9BB2A5]">Utama</span>
              )}
              {!disabled && (
                <button
                  type="button"
                  onClick={() => removeCode(code)}
                  aria-label={`Hapus kode ${code}`}
                  className="p-0.5 rounded-md hover:bg-[#064E3B]/10 dark:hover:bg-white/10 cursor-pointer"
                >
                  <X className="w-3 h-3" />
                </button>
              )}
            </span>
          ))}
        </div>
      ) : (
        <p className="text-[11px] text-[#55695E] dark:text-[#9BB2A5]">
          Belum ada kode {kind === 'icd10' ? 'ICD-10' : 'ICD-9-CM'} ditambahkan.
        </p>
      )}
    </div>
  );
}

export function RmClaimModal({
  mode,
  master,
  locks,
  onClose,
  onSaveInap,
  onSaveJalan,
  onSavePending,
}: RmClaimModalProps) {
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState('');

  const [noSep, setNoSep] = useState('');
  const [parentSep, setParentSep] = useState('');
  const [namaPasien, setNamaPasien] = useState('');
  const [noRm, setNoRm] = useState('');
  const [namaRuangan, setNamaRuangan] = useState('Zona Soekarni');
  const [nomorKamar, setNomorKamar] = useState('');
  const [kelasRawat, setKelasRawat] = useState('Kelas 3');
  const [hakKelas, setHakKelas] = useState('Kelas 3');
  const [jenisLayanan, setJenisLayanan] = useState('Poli Penyakit Dalam');
  const [pendingServiceType, setPendingServiceType] = useState<'Rawat Inap' | 'Rawat Jalan'>('Rawat Inap');
  const [pendingStage, setPendingStage] = useState<RmPendingStage>('Tahap_1');
  const [tglReg, setTglReg] = useState('');
  const [tglPulang, setTglPulang] = useState('');
  const [tglAcuan, setTglAcuan] = useState('');
  const [dpjp, setDpjp] = useState('');
  const [icd10Codes, setIcd10Codes] = useState<string[]>([]);
  const [icd9Codes, setIcd9Codes] = useState<string[]>([]);
  const [tarifInacbg, setTarifInacbg] = useState('0');
  const [statusPending, setStatusPending] = useState<'Ya' | 'Tidak'>('Tidak');
  const [alasanPending, setAlasanPending] = useState('');
  const [selesaiRevisi, setSelesaiRevisi] = useState(false);
  const [tindakLanjut, setTindakLanjut] = useState('');
  const [rsRujukan, setRsRujukan] = useState('');
  const [catatan, setCatatan] = useState('');

  useEffect(() => {
    if (!mode) return;
    setErr('');
    const today = new Date().toISOString().slice(0, 10);
    if (mode.kind === 'inap') {
      const r = mode.record;
      setNoSep(r?.noSep || '');
      setParentSep('');
      setNamaPasien(r?.namaPasien || '');
      setNoRm(r?.noRm || '');
      setNamaRuangan(r?.namaRuangan || 'Zona Soekarni');
      setNomorKamar(r?.nomorKamar || '');
      setKelasRawat(r?.kelasRawat || 'Kelas 3');
      setHakKelas(r?.hakKelas || 'Kelas 3');
      setTglReg(r?.tanggalRegistrasi || today);
      setTglPulang(r?.tanggalPulang || today);
      setTglAcuan(r?.tanggalAcuanKlaim || today);
      setDpjp(r?.namaDpjp || master.dokterList[0]?.nama || '');
      setIcd10Codes(splitIcdCodes(r?.icd10));
      setIcd9Codes(splitIcdCodes(r?.icd9));
      setTarifInacbg(String(r?.tarifInacbg ?? 0));
      setStatusPending(r?.statusPending || 'Tidak');
      setAlasanPending(r?.alasanPending || '');
      setRsRujukan(r?.rsRujukan || '');
      setCatatan(r?.catatan || '');
    } else if (mode.kind === 'jalan') {
      const r = mode.record;
      setNoSep(r?.noSep || '');
      setParentSep(r?.parentSep || '');
      setNamaPasien(r?.namaPasien || '');
      setNoRm(r?.noRm || '');
      setJenisLayanan(r?.jenisLayanan || 'Poli Penyakit Dalam');
      setTglReg(r?.tanggalRegistrasi || today);
      setTglPulang('');
      setTglAcuan(r?.tanggalAcuanKlaim || today);
      setDpjp(r?.dpjp || master.dokterList[0]?.nama || '');
      setIcd10Codes(splitIcdCodes(r?.icd10));
      setIcd9Codes(splitIcdCodes(r?.icd9));
      setTarifInacbg(String(r?.tarifInacbg ?? 0));
      setStatusPending(r?.statusPending || 'Tidak');
      setAlasanPending(r?.alasanPending || '');
      setTindakLanjut(r?.tindakLanjut || '');
      setRsRujukan(r?.rsRujukan || '');
      setCatatan(r?.catatan || '');
    } else {
      const r = mode.record;
      setPendingStage(r?.tahap || mode.defaultStage);
      setPendingServiceType(r?.jenisLayanan || 'Rawat Inap');
      setNoSep(r?.noSep || '');
      setNamaPasien(r?.namaPasien || '');
      setNoRm(r?.noRm || '');
      setNamaRuangan(r?.namaRuangan || 'Zona Soekarni');
      setTglReg(r?.tanggalRegistrasi || today);
      setTglPulang(r?.tanggalPulang || today);
      setTglAcuan(r?.tanggalAcuanKlaim || today);
      setDpjp(r?.namaDpjp || master.dokterList[0]?.nama || '');
      setIcd10Codes(splitIcdCodes(r?.icd10));
      setIcd9Codes(splitIcdCodes(r?.icd9));
      setTarifInacbg(String(r?.tarifInacbg ?? 0));
      setAlasanPending(r?.alasanPending || '');
      setSelesaiRevisi(Boolean(r?.selesaiRevisi));
      setCatatan(r?.catatan || '');
    }
  }, [mode, master.dokterList]);

  useEffect(() => {
    if (!mode) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [mode, onClose]);

  const effectivePeriodYm = useMemo(() => {
    return extractPeriodYmFromRecord(tglAcuan, tglPulang, tglReg, noSep);
  }, [tglAcuan, tglPulang, tglReg, noSep]);

  const activeLock = useMemo(() => {
    if (!mode) return null;
    const scope =
      mode.kind === 'pending'
        ? pendingStage === 'Tahap_2'
          ? 'PENDING_2'
          : 'PENDING_1'
        : 'CBGS_REGULER';
    return findActiveLockForPeriod(locks, scope, effectivePeriodYm);
  }, [mode, locks, pendingStage, effectivePeriodYm]);

  const liveEval = useMemo(() => {
    if (!mode) return null;
    const icd10Str = icd10Codes.join(', ');
    const icd9Str = icd9Codes.join(', ');
    const tarifNum = Math.max(0, Number(tarifInacbg.replace(/[^0-9]/g, '')) || 0);
    if (mode.kind === 'pending') {
      const hasKoding = icd10Codes.length > 0;
      return {
        statusKoding: hasKoding ? 'Sudah' : 'Belum',
        statusAkhir: selesaiRevisi ? 'LENGKAP' : 'PENDING',
        missingItems: hasKoding ? [] : ['Koding ICD-10'],
      };
    }
    return computeCodingAndCompleteness({
      jenisRawat: mode.kind === 'inap' ? 'Rawat Inap' : 'Rawat Jalan',
      noSep: noSep || '-',
      namaPasien,
      jenisLayanan: mode.kind === 'jalan' ? jenisLayanan : undefined,
      tanggalAcuanKlaim: tglAcuan || tglPulang || tglReg,
      icd10: icd10Str,
      icd9: icd9Str,
      tarifInacbg: tarifNum,
      statusPending,
    });
  }, [mode, icd10Codes, icd9Codes, tarifInacbg, noSep, namaPasien, jenisLayanan, tglAcuan, tglPulang, tglReg, statusPending, selesaiRevisi]);

  if (!mode) return null;

  const isEditing = Boolean(mode.record);
  const isQuickCoding =
    isEditing &&
    mode.record &&
    'statusKoding' in mode.record &&
    mode.record.statusKoding === 'Belum';

  const modalTitle =
    mode.kind === 'pending'
      ? isEditing
        ? `Edit Koding Revisi (${pendingStage === 'Tahap_2' ? 'Pending Tahap 2' : 'Pending Tahap 1'})`
        : 'Tambah Kasus Pending Baru'
      : isQuickCoding
        ? `Coding Sekarang — ${namaPasien || 'Pasien'}`
        : isEditing
          ? `Edit Koding ${mode.kind === 'inap' ? 'Rawat Inap' : 'Rawat Jalan / IGD'}`
          : `Tambah Klaim ${mode.kind === 'inap' ? 'Rawat Inap' : 'Rawat Jalan / IGD'}`;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (activeLock) {
      setErr(`Periode ${formatPeriodYmLabel(effectivePeriodYm)} dikunci (${activeLock.reason}).`);
      return;
    }
    if (!namaPasien.trim()) {
      setErr('Nama pasien wajib diisi.');
      return;
    }
    setErr('');
    setSaving(true);
    try {
      const tarifNum = Math.max(0, Number(tarifInacbg.replace(/[^0-9]/g, '')) || 0);
      const icd10 = normalizeIcdList(icd10Codes.join(', '));
      const icd9 = normalizeIcdList(icd9Codes.join(', '));
      if (mode.kind === 'inap') {
        await onSaveInap(
          {
            noSep: noSep.trim() || '-',
            namaPasien: namaPasien.trim(),
            noRm: noRm.trim(),
            hakKelas,
            namaRuangan,
            nomorKamar,
            kelasRawat,
            tanggalRegistrasi: tglReg,
            tanggalPulang: tglPulang,
            tanggalAcuanKlaim: tglAcuan || tglPulang || tglReg,
            namaDpjp: dpjp,
            icd10,
            icd9,
            tarifInacbg: tarifNum,
            statusPending,
            alasanPending: statusPending === 'Ya' ? alasanPending.trim() : '',
            rsRujukan: rsRujukan.trim(),
            rujukEksternal: rsRujukan.trim() ? 'Ya' : 'Tidak',
            catatan: catatan.trim(),
          },
          mode.record?.id
        );
      } else if (mode.kind === 'jalan') {
        await onSaveJalan(
          {
            noSep: noSep.trim() || '-',
            parentSep: parentSep.trim(),
            namaPasien: namaPasien.trim(),
            noRm: noRm.trim(),
            jenisLayanan,
            tanggalRegistrasi: tglReg,
            tanggalAcuanKlaim: tglAcuan || tglReg,
            dpjp,
            icd10,
            icd9,
            tarifInacbg: tarifNum,
            statusPending,
            alasanPending: statusPending === 'Ya' ? alasanPending.trim() : '',
            tindakLanjut: tindakLanjut.trim(),
            rsRujukan: rsRujukan.trim(),
            rujukEksternal: rsRujukan.trim() ? 'Ya' : 'Tidak',
            catatan: catatan.trim(),
          },
          mode.record?.id
        );
      } else {
        await onSavePending(
          {
            tahap: pendingStage,
            jenisLayanan: pendingServiceType,
            noSep: noSep.trim() || '-',
            namaPasien: namaPasien.trim(),
            noRm: noRm.trim(),
            namaRuangan,
            tanggalRegistrasi: tglReg,
            tanggalPulang: tglPulang,
            tanggalAcuanKlaim: tglAcuan || tglPulang || tglReg,
            namaDpjp: dpjp,
            icd10,
            icd9,
            tarifInacbg: tarifNum,
            alasanPending: alasanPending.trim(),
            selesaiRevisi,
            catatan: catatan.trim(),
          },
          mode.record?.id
        );
      }
      onClose();
    } catch (error) {
      setErr(error instanceof Error ? error.message : 'Gagal menyimpan data koding.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/50 backdrop-blur-[1px] flex items-center justify-center p-3 sm:p-5"
      role="dialog"
      aria-modal="true"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="bg-white dark:bg-[#111D18] border border-[#DCE5DF] dark:border-[#243B31] rounded-3xl w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden shadow-2xl">
        <div className="px-6 py-4 border-b border-[#E6EEE9] dark:border-[#1E3129] flex items-center justify-between gap-3">
          <div className="min-w-0">
            <h3 className="text-base font-bold text-[#0F1E17] dark:text-white truncate">{modalTitle}</h3>
            <p className="text-xs text-[#55695E] dark:text-[#9BB2A5] mt-0.5">
              Gunakan kamus resmi ICD-10 (18.542 kode) &amp; ICD-9-CM (4.626 kode). Tanpa unggah PDF.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup"
            className="p-2 rounded-xl text-[#55695E] hover:bg-[#F3F6F4] dark:hover:bg-[#182922] cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="overflow-y-auto px-6 py-5 space-y-5 flex-1">
          {activeLock && (
            <div className="p-3 rounded-2xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 flex items-start gap-2.5 text-xs text-amber-800 dark:text-amber-300">
              <Lock className="w-4 h-4 shrink-0 mt-0.5" />
              <div>
                <p className="font-bold">Periode {formatPeriodYmLabel(effectivePeriodYm)} Terkunci</p>
                <p className="mt-0.5">
                  {activeLock.reason || 'Periode sudah ditutup oleh Super Admin.'} Perubahan tidak dapat disimpan sebelum kunci dibuka.
                </p>
              </div>
            </div>
          )}

          {err && (
            <div className="p-3 rounded-2xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800 flex items-center gap-2 text-xs text-rose-700 dark:text-rose-300">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>{err}</span>
            </div>
          )}

          {/* Live Status Preview */}
          {liveEval && (
            <div className="p-3.5 rounded-2xl bg-[#F6F9F7] dark:bg-[#0D1713] border border-[#E0EAE3] dark:border-[#1E3129] flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-2">
                {liveEval.statusKoding === 'Sudah' ? (
                  <CheckCircle2 className="w-4 h-4 text-[#15803D] dark:text-[#34D399]" />
                ) : (
                  <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400" />
                )}
                <span className="font-semibold text-[#0F1E17] dark:text-white">
                  Status Koding:{' '}
                  <span
                    className={
                      liveEval.statusKoding === 'Sudah'
                        ? 'text-[#15803D] dark:text-[#34D399]'
                        : 'text-amber-700 dark:text-amber-300'
                    }
                  >
                    {liveEval.statusKoding === 'Sudah' ? 'Sudah Dicoding' : 'Belum Dicoding (Antrean)'}
                  </span>
                </span>
              </div>
              <span className="font-mono text-[11px] text-[#55695E] dark:text-[#9BB2A5]">
                Status Klaim: <strong className="text-[#0F1E17] dark:text-white">{liveEval.statusAkhir}</strong>
                {liveEval.missingItems.length > 0 ? ` · Kurang: ${liveEval.missingItems.join(', ')}` : ''}
              </span>
            </div>
          )}

          {/* Coding Section (Prioritized at top when quick coding!) */}
          <div className="space-y-4 p-4 rounded-2xl border border-[#DCE5DF] dark:border-[#243B31] bg-[#FAFDFB] dark:bg-[#0F1A15]">
            <p className="text-xs font-bold uppercase tracking-wider text-[#15803D] dark:text-[#34D399]">
              Koding Diagnosis &amp; Prosedur
            </p>
            <MultiIcdField
              kind="icd10"
              label="ICD-10 (Diagnosis Utama & Sekunder)"
              codes={icd10Codes}
              onChange={setIcd10Codes}
              disabled={Boolean(activeLock)}
            />
            <MultiIcdField
              kind="icd9"
              label="ICD-9-CM (Prosedur / Tindakan)"
              codes={icd9Codes}
              onChange={setIcd9Codes}
              disabled={Boolean(activeLock)}
            />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
              <div>
                <label className="block text-xs font-semibold mb-1 text-[#0F1E17] dark:text-slate-200">
                  Tarif INA-CBG (Rp)
                </label>
                <input
                  type="number"
                  min={0}
                  step={1000}
                  disabled={Boolean(activeLock)}
                  value={tarifInacbg}
                  onChange={(e) => setTarifInacbg(e.target.value)}
                  className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-white dark:bg-[#16261F] border border-[#DCE5DF] dark:border-[#243B31] rounded-xl text-[#0F1E17] dark:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-[#15803D]/50"
                />
                <p className="mt-1 text-[11px] font-mono text-[#55695E] dark:text-[#9BB2A5]">
                  {formatRmMoney(Number(tarifInacbg || 0))}
                </p>
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1 text-[#0F1E17] dark:text-slate-200">
                  DPJP (23 Dokter Resmi)
                </label>
                <select
                  disabled={Boolean(activeLock)}
                  value={dpjp}
                  onChange={(e) => setDpjp(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-white dark:bg-[#16261F] border border-[#DCE5DF] dark:border-[#243B31] rounded-xl text-[#0F1E17] dark:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-[#15803D]/50"
                >
                  <option value="">-- Pilih DPJP --</option>
                  {master.dokterList.map((d) => (
                    <option key={d.id} value={d.nama}>
                      {d.nama}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          {/* Patient & Visit Identity */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold mb-1 text-[#0F1E17] dark:text-slate-200">
                Nama Pasien *
              </label>
              <input
                type="text"
                required
                disabled={Boolean(activeLock)}
                value={namaPasien}
                onChange={(e) => setNamaPasien(e.target.value)}
                placeholder="mis. Tn. Hendrawan Kusuma"
                className="w-full px-3 py-2 text-sm bg-[#F3F6F4] dark:bg-[#16261F] border border-[#DCE5DF] dark:border-[#243B31] rounded-xl text-[#0F1E17] dark:text-white"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1 text-[#0F1E17] dark:text-slate-200">
                No. RM
              </label>
              <input
                type="text"
                disabled={Boolean(activeLock)}
                value={noRm}
                onChange={(e) => setNoRm(e.target.value)}
                placeholder="00-148201"
                className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-[#F3F6F4] dark:bg-[#16261F] border border-[#DCE5DF] dark:border-[#243B31] rounded-xl text-[#0F1E17] dark:text-white"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold mb-1 text-[#0F1E17] dark:text-slate-200">
                No. SEP BPJS <span className="font-normal text-[#55695E]">(- untuk Bayi Sehat)</span>
              </label>
              <input
                type="text"
                disabled={Boolean(activeLock)}
                value={noSep}
                onChange={(e) => setNoSep(e.target.value)}
                placeholder="0131R0410726V000725"
                className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-[#F3F6F4] dark:bg-[#16261F] border border-[#DCE5DF] dark:border-[#243B31] rounded-xl text-[#0F1E17] dark:text-white"
              />
            </div>
            {mode.kind === 'jalan' ? (
              <div>
                <label className="block text-xs font-semibold mb-1 text-[#0F1E17] dark:text-slate-200">
                  Poliklinik / Unit
                </label>
                <select
                  disabled={Boolean(activeLock)}
                  value={jenisLayanan}
                  onChange={(e) => setJenisLayanan(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-[#F3F6F4] dark:bg-[#16261F] border border-[#DCE5DF] dark:border-[#243B31] rounded-xl text-[#0F1E17] dark:text-white"
                >
                  {RM_OUTPATIENT_POLI_LIST.map((p) => (
                    <option key={p} value={p}>
                      {p}
                    </option>
                  ))}
                </select>
              </div>
            ) : (
              <div>
                <label className="block text-xs font-semibold mb-1 text-[#0F1E17] dark:text-slate-200">
                  Ruangan / Zona
                </label>
                <select
                  disabled={Boolean(activeLock)}
                  value={namaRuangan}
                  onChange={(e) => setNamaRuangan(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-[#F3F6F4] dark:bg-[#16261F] border border-[#DCE5DF] dark:border-[#243B31] rounded-xl text-[#0F1E17] dark:text-white"
                >
                  {INPATIENT_ZONES.map((z) => (
                    <option key={z.zona} value={z.zona}>
                      {z.zona} ({z.lantai})
                    </option>
                  ))}
                  <option value="ICU / HCU">ICU / HCU</option>
                  <option value="NICU / PICU">NICU / PICU</option>
                  <option value="PONEK / VK">PONEK / VK</option>
                </select>
              </div>
            )}
          </div>

          {mode.kind === 'inap' && (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-semibold mb-1 text-[#0F1E17] dark:text-slate-200">
                  No. Kamar
                </label>
                <input
                  type="text"
                  disabled={Boolean(activeLock)}
                  value={nomorKamar}
                  onChange={(e) => setNomorKamar(e.target.value)}
                  placeholder="mis. 402"
                  className="w-full px-3 py-2 text-sm font-mono bg-[#F3F6F4] dark:bg-[#16261F] border border-[#DCE5DF] dark:border-[#243B31] rounded-xl text-[#0F1E17] dark:text-white"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1 text-[#0F1E17] dark:text-slate-200">
                  Kelas Rawat
                </label>
                <select
                  disabled={Boolean(activeLock)}
                  value={kelasRawat}
                  onChange={(e) => setKelasRawat(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-[#F3F6F4] dark:bg-[#16261F] border border-[#DCE5DF] dark:border-[#243B31] rounded-xl text-[#0F1E17] dark:text-white"
                >
                  {RM_KELAS_LIST.map((k) => (
                    <option key={k} value={k}>
                      {k}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1 text-[#0F1E17] dark:text-slate-200">
                  Hak Kelas
                </label>
                <select
                  disabled={Boolean(activeLock)}
                  value={hakKelas}
                  onChange={(e) => setHakKelas(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-[#F3F6F4] dark:bg-[#16261F] border border-[#DCE5DF] dark:border-[#243B31] rounded-xl text-[#0F1E17] dark:text-white"
                >
                  {RM_KELAS_LIST.map((k) => (
                    <option key={k} value={k}>
                      {k}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          )}

          {mode.kind === 'pending' && (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-semibold mb-1 text-[#0F1E17] dark:text-slate-200">
                  Tahap Pending
                </label>
                <select
                  disabled={Boolean(activeLock) || isEditing}
                  value={pendingStage}
                  onChange={(e) => setPendingStage(e.target.value as RmPendingStage)}
                  className="w-full px-3 py-2 text-sm bg-[#F3F6F4] dark:bg-[#16261F] border border-[#DCE5DF] dark:border-[#243B31] rounded-xl text-[#0F1E17] dark:text-white"
                >
                  <option value="Tahap_1">Tahap 1</option>
                  <option value="Tahap_2">Tahap 2</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1 text-[#0F1E17] dark:text-slate-200">
                  Jenis Layanan
                </label>
                <select
                  disabled={Boolean(activeLock)}
                  value={pendingServiceType}
                  onChange={(e) => setPendingServiceType(e.target.value as 'Rawat Inap' | 'Rawat Jalan')}
                  className="w-full px-3 py-2 text-sm bg-[#F3F6F4] dark:bg-[#16261F] border border-[#DCE5DF] dark:border-[#243B31] rounded-xl text-[#0F1E17] dark:text-white"
                >
                  <option value="Rawat Inap">Rawat Inap</option>
                  <option value="Rawat Jalan">Rawat Jalan / IGD</option>
                </select>
              </div>
              <div className="flex items-end pb-1.5">
                <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#0F1E17] dark:text-white cursor-pointer">
                  <input
                    type="checkbox"
                    disabled={Boolean(activeLock)}
                    checked={selesaiRevisi}
                    onChange={(e) => setSelesaiRevisi(e.target.checked)}
                    className="rounded accent-[#15803D]"
                  />
                  Tandai [SELESAI REVISI]
                </label>
              </div>
            </div>
          )}

          {/* Dates */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold mb-1 text-[#0F1E17] dark:text-slate-200">
                Tanggal Registrasi
              </label>
              <input
                type="date"
                disabled={Boolean(activeLock)}
                value={tglReg}
                onChange={(e) => setTglReg(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono bg-[#F3F6F4] dark:bg-[#16261F] border border-[#DCE5DF] dark:border-[#243B31] rounded-xl text-[#0F1E17] dark:text-white"
              />
            </div>
            {mode.kind !== 'jalan' && (
              <div>
                <label className="block text-xs font-semibold mb-1 text-[#0F1E17] dark:text-slate-200">
                  Tanggal Pulang
                </label>
                <input
                  type="date"
                  disabled={Boolean(activeLock)}
                  value={tglPulang}
                  onChange={(e) => setTglPulang(e.target.value)}
                  className="w-full px-3 py-2 text-sm font-mono bg-[#F3F6F4] dark:bg-[#16261F] border border-[#DCE5DF] dark:border-[#243B31] rounded-xl text-[#0F1E17] dark:text-white"
                />
              </div>
            )}
            <div>
              <label className="block text-xs font-semibold mb-1 text-[#0F1E17] dark:text-slate-200">
                Tanggal Acuan Klaim
              </label>
              <input
                type="date"
                disabled={Boolean(activeLock)}
                value={tglAcuan}
                onChange={(e) => setTglAcuan(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono bg-[#F3F6F4] dark:bg-[#16261F] border border-[#DCE5DF] dark:border-[#243B31] rounded-xl text-[#0F1E17] dark:text-white"
              />
            </div>
          </div>

          {mode.kind !== 'pending' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold mb-1 text-[#0F1E17] dark:text-slate-200">
                  Status Pending
                </label>
                <select
                  disabled={Boolean(activeLock)}
                  value={statusPending}
                  onChange={(e) => setStatusPending(e.target.value as 'Ya' | 'Tidak')}
                  className="w-full px-3 py-2 text-sm bg-[#F3F6F4] dark:bg-[#16261F] border border-[#DCE5DF] dark:border-[#243B31] rounded-xl text-[#0F1E17] dark:text-white"
                >
                  <option value="Tidak">Tidak Pending</option>
                  <option value="Ya">Pending</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1 text-[#0F1E17] dark:text-slate-200">
                  RS Rujukan Eksternal (kosong jika FKTP)
                </label>
                <input
                  type="text"
                  disabled={Boolean(activeLock)}
                  value={rsRujukan}
                  onChange={(e) => setRsRujukan(e.target.value)}
                  placeholder="mis. RSUD Karawang"
                  className="w-full px-3 py-2 text-sm bg-[#F3F6F4] dark:bg-[#16261F] border border-[#DCE5DF] dark:border-[#243B31] rounded-xl text-[#0F1E17] dark:text-white"
                />
              </div>
            </div>
          )}

          {mode.kind === 'jalan' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold mb-1 text-[#0F1E17] dark:text-slate-200">
                  Tindak Lanjut
                </label>
                <input
                  type="text"
                  disabled={Boolean(activeLock)}
                  value={tindakLanjut}
                  onChange={(e) => setTindakLanjut(e.target.value)}
                  placeholder="Kontrol Ulang / Kembali ke FKTP / Dirujuk"
                  className="w-full px-3 py-2 text-sm bg-[#F3F6F4] dark:bg-[#16261F] border border-[#DCE5DF] dark:border-[#243B31] rounded-xl text-[#0F1E17] dark:text-white"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1 text-[#0F1E17] dark:text-slate-200">
                  SEP Induk (khusus KONSUL_)
                </label>
                <input
                  type="text"
                  disabled={Boolean(activeLock)}
                  value={parentSep}
                  onChange={(e) => setParentSep(e.target.value)}
                  placeholder="Kosong jika bukan konsul internal"
                  className="w-full px-3 py-2 text-sm font-mono bg-[#F3F6F4] dark:bg-[#16261F] border border-[#DCE5DF] dark:border-[#243B31] rounded-xl text-[#0F1E17] dark:text-white"
                />
              </div>
            </div>
          )}

          {(mode.kind === 'pending' || statusPending === 'Ya') && (
            <div>
              <label className="block text-xs font-semibold mb-1 text-[#0F1E17] dark:text-slate-200">
                Alasan Pending
              </label>
              <textarea
                rows={2}
                disabled={Boolean(activeLock)}
                value={alasanPending}
                onChange={(e) => setAlasanPending(e.target.value)}
                placeholder="Klarifikasi diagnosis utama, indikasi tindakan, atau penyesuaian koding..."
                className="w-full px-3 py-2 text-sm bg-[#F3F6F4] dark:bg-[#16261F] border border-[#DCE5DF] dark:border-[#243B31] rounded-xl text-[#0F1E17] dark:text-white"
              />
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold mb-1 text-[#0F1E17] dark:text-slate-200">
              Catatan Koding RM
            </label>
            <textarea
              rows={2}
              disabled={Boolean(activeLock)}
              value={catatan}
              onChange={(e) => setCatatan(e.target.value)}
              placeholder="Catatan tambahan coder RM..."
              className="w-full px-3 py-2 text-sm bg-[#F3F6F4] dark:bg-[#16261F] border border-[#DCE5DF] dark:border-[#243B31] rounded-xl text-[#0F1E17] dark:text-white"
            />
          </div>

          <div className="pt-2 flex items-center justify-end gap-2 border-t border-[#E6EEE9] dark:border-[#1E3129]">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-2xl border border-[#DCE5DF] dark:border-[#243B31] text-xs font-semibold text-[#55695E] dark:text-[#9BB2A5] hover:text-[#0F1E17] dark:hover:text-white cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={saving || Boolean(activeLock)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-2xl bg-[#064E3B] hover:bg-[#053D2E] dark:bg-[#15803D] dark:hover:bg-[#166534] text-white text-xs font-bold cursor-pointer disabled:opacity-50"
            >
              <Plus className="w-3.5 h-3.5" />
              {saving ? 'Menyimpan...' : isQuickCoding ? 'Simpan Hasil Koding' : 'Simpan Data'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export function RmDeleteConfirmModal({
  title,
  description,
  open,
  busy,
  onCancel,
  onConfirm,
}: {
  title: string;
  description: string;
  open: boolean;
  busy: boolean;
  onCancel: () => void;
  onConfirm: () => Promise<void>;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCancel();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open, onCancel]);

  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-50 bg-black/50 backdrop-blur-[1px] flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onCancel();
      }}
    >
      <div className="bg-white dark:bg-[#111D18] border border-[#DCE5DF] dark:border-[#243B31] rounded-3xl w-full max-w-md p-6 space-y-4 shadow-2xl">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-2xl bg-rose-100 dark:bg-rose-950/50 text-rose-600 dark:text-rose-400 flex items-center justify-center shrink-0">
            <Trash2 className="w-5 h-5" />
          </div>
          <div>
            <h4 className="text-base font-bold text-[#0F1E17] dark:text-white">{title}</h4>
            <p className="text-xs text-[#55695E] dark:text-[#9BB2A5] mt-1">{description}</p>
          </div>
        </div>
        <div className="flex items-center justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onCancel}
            className="px-4 py-2 rounded-2xl border border-[#DCE5DF] dark:border-[#243B31] text-xs font-semibold text-[#55695E] dark:text-[#9BB2A5] cursor-pointer"
          >
            Batal
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => void onConfirm()}
            className="px-4 py-2 rounded-2xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold cursor-pointer disabled:opacity-50"
          >
            {busy ? 'Menghapus...' : 'Hapus'}
          </button>
        </div>
      </div>
    </div>
  );
}
