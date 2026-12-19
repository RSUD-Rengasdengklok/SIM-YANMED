import { FormEvent, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Baby,
  CheckCircle2,
  IdCard,
  Lock,
  Plus,
  Stethoscope,
  Trash2,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import type {
  MasterDataBundle,
  RmClaimInap,
  RmClaimJalan,
  RmClaimPending,
  RmDataLock,
  RmPendingStage,
} from '../shared/types';
import {
  buildKonsulSepId,
  computeCodingAndCompleteness,
  computeUsiaPasien,
  extractPeriodYmFromRecord,
  findActiveLockForPeriod,
  formatPeriodYmLabel,
  formatRmMoney,
  normalizeIcdList,
  normalizeInpatientRoom,
  normalizeRsRujukan,
  RM_KELAS_LIST,
  RM_OUTPATIENT_POLI_LIST,
  RM_RS_RUJUKAN_OPTIONS,
  RM_TINDAK_LANJUT_OPTIONS,
  splitIcdCodes,
  suggestGenderFromName,
} from '../shared/rmCasemix';
import { INPATIENT_ZONES } from '../shared/inpatientRooms';
import { IcdAutocomplete } from './IcdAutocomplete';

export interface RmKonsulPrefill {
  kind: 'inap' | 'jalan';
  parentSep: string;
  namaPasien: string;
  noRm: string;
  jenisKelamin: 'Laki-laki' | 'Perempuan' | '';
  tanggalLahir: string;
  tanggalRegistrasi: string;
  tanggalPulang?: string;
  namaRuangan?: string;
  nomorKamar?: string;
  kelasRawat?: string;
  hakKelas?: string;
  jenisLayanan?: string;
}

export type RmModalMode =
  | { kind: 'inap'; record: RmClaimInap | null; prefillKonsul?: RmKonsulPrefill }
  | { kind: 'jalan'; record: RmClaimJalan | null; prefillKonsul?: RmKonsulPrefill }
  | { kind: 'pending'; record: RmClaimPending | null; defaultStage: RmPendingStage };

type KategoriBaris = 'AUTO' | 'REGULER' | 'KONSUL' | 'BAYI_SEHAT';

interface RmClaimModalProps {
  mode: RmModalMode | null;
  master: MasterDataBundle;
  locks: RmDataLock[];
  onClose: () => void;
  onStartSecondDpjpKonsul?: (prefill: RmKonsulPrefill) => void;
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
        <div className="space-y-1.5">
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
          {codes.some((c) => labelsMap[c]) && (
            <div className="p-2 rounded-xl bg-[#F3FAF5] dark:bg-[#10221A] border border-[#D4E8DA] dark:border-[#1E3B2E] text-[11px] font-mono text-[#064E3B] dark:text-[#9CE4BE] space-y-0.5">
              {codes.map((c) =>
                labelsMap[c] ? (
                  <p key={c} className="truncate">
                    <strong>{c}</strong> — {labelsMap[c]}
                  </p>
                ) : null
              )}
            </div>
          )}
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
  onStartSecondDpjpKonsul,
  onSaveInap,
  onSaveJalan,
  onSavePending,
}: RmClaimModalProps) {
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState('');

  // Service switch allowed when creating a new regular claim
  const [serviceChoice, setServiceChoice] = useState<'Rawat Inap' | 'Rawat Jalan' | 'IGD'>('Rawat Inap');
  const [kategoriBaris, setKategoriBaris] = useState<KategoriBaris>('AUTO');

  const [noSep, setNoSep] = useState('');
  const [parentSep, setParentSep] = useState('');
  const [namaPasien, setNamaPasien] = useState('');
  const [noRm, setNoRm] = useState('');
  const [jenisKelamin, setJenisKelamin] = useState<'Laki-laki' | 'Perempuan' | ''>('');
  const [tanggalLahir, setTanggalLahir] = useState('');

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
  const [rujukEksternal, setRujukEksternal] = useState<'Ya' | 'Tidak'>('Tidak');
  const [catatan, setCatatan] = useState('');

  useEffect(() => {
    if (!mode) return;
    setErr('');
    const today = new Date().toISOString().slice(0, 10);

    if (mode.kind === 'inap') {
      const r = mode.record;
      const pf = mode.prefillKonsul;
      setServiceChoice('Rawat Inap');
      if (pf) {
        setKategoriBaris('KONSUL');
        setNoSep(buildKonsulSepId(pf.parentSep, pf.noRm, true));
        setParentSep(pf.parentSep);
        setNamaPasien(pf.namaPasien);
        setNoRm(pf.noRm);
        setJenisKelamin(pf.jenisKelamin);
        setTanggalLahir(pf.tanggalLahir);
        setNamaRuangan(pf.namaRuangan || 'Zona Soekarni');
        setNomorKamar(pf.nomorKamar || '');
        setKelasRawat(pf.kelasRawat || 'Kelas 3');
        setHakKelas(pf.hakKelas || 'Kelas 3');
        setTglReg(pf.tanggalRegistrasi || today);
        setTglPulang(pf.tanggalPulang || today);
        setTglAcuan(pf.tanggalPulang || pf.tanggalRegistrasi || today);
        setDpjp('');
        setIcd10Codes([]);
        setIcd9Codes([]);
        setTarifInacbg('0');
        setStatusPending('Tidak');
        setAlasanPending('');
        setTindakLanjut('Rawat Bersama (2 DPJP)');
        setRsRujukan('');
        setRujukEksternal('Tidak');
        setCatatan('Koding dokter konsultan / Rawat Bersama (2 DPJP).');
      } else {
        setKategoriBaris(
          r?.isKonsulInternal ? 'KONSUL' : r?.isBayiSehat ? 'BAYI_SEHAT' : 'AUTO'
        );
        setNoSep(r?.noSep || '');
        setParentSep(r?.parentSep || '');
        setNamaPasien(r?.namaPasien || '');
        setNoRm(r?.noRm || '');
        setJenisKelamin(r?.jenisKelamin || '');
        setTanggalLahir(r?.tanggalLahir || '');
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
        setTindakLanjut(r?.tindakLanjut || '');
        setRsRujukan(r?.rsRujukan || '');
        setRujukEksternal(r?.rujukEksternal || 'Tidak');
        setCatatan(r?.catatan || '');
      }
    } else if (mode.kind === 'jalan') {
      const r = mode.record;
      const pf = mode.prefillKonsul;
      const isIgd = (r?.jenisLayanan || pf?.jenisLayanan || '').toUpperCase() === 'IGD';
      setServiceChoice(isIgd ? 'IGD' : 'Rawat Jalan');
      if (pf) {
        setKategoriBaris('KONSUL');
        setNoSep(buildKonsulSepId(pf.parentSep, pf.noRm, false));
        setParentSep(pf.parentSep);
        setNamaPasien(pf.namaPasien);
        setNoRm(pf.noRm);
        setJenisKelamin(pf.jenisKelamin);
        setTanggalLahir(pf.tanggalLahir);
        setJenisLayanan(pf.jenisLayanan && pf.jenisLayanan !== 'IGD' ? pf.jenisLayanan : 'Poli Penyakit Dalam');
        setTglReg(pf.tanggalRegistrasi || today);
        setTglPulang('');
        setTglAcuan(pf.tanggalRegistrasi || today);
        setDpjp('');
        setIcd10Codes([]);
        setIcd9Codes([]);
        setTarifInacbg('0');
        setStatusPending('Tidak');
        setAlasanPending('');
        setTindakLanjut('Konsul Internal');
        setRsRujukan('');
        setRujukEksternal('Tidak');
        setCatatan('Koding dokter konsultan (Konsul Internal ≤ 7 hari).');
      } else {
        setKategoriBaris(r?.isKonsulInternal ? 'KONSUL' : 'AUTO');
        setNoSep(r?.noSep || '');
        setParentSep(r?.parentSep || '');
        setNamaPasien(r?.namaPasien || '');
        setNoRm(r?.noRm || '');
        setJenisKelamin(r?.jenisKelamin || '');
        setTanggalLahir(r?.tanggalLahir || '');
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
        setRujukEksternal(r?.rujukEksternal || 'Tidak');
        setCatatan(r?.catatan || '');
      }
    } else {
      const r = mode.record;
      setKategoriBaris('REGULER');
      setPendingStage(r?.tahap || mode.defaultStage);
      setPendingServiceType(r?.jenisLayanan || 'Rawat Inap');
      setNoSep(r?.noSep || '');
      setParentSep('');
      setNamaPasien(r?.namaPasien || '');
      setNoRm(r?.noRm || '');
      setJenisKelamin('');
      setTanggalLahir('');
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
      setTindakLanjut('');
      setRsRujukan('');
      setRujukEksternal('Tidak');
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

  const effectiveIsRanap = useMemo(() => {
    if (!mode) return true;
    if (mode.kind === 'pending') return pendingServiceType === 'Rawat Inap';
    if (mode.record) return mode.kind === 'inap';
    return serviceChoice === 'Rawat Inap';
  }, [mode, pendingServiceType, serviceChoice]);

  const computedUsia = useMemo(() => {
    const auto = computeUsiaPasien(tanggalLahir, tglReg || tglAcuan);
    if (auto) return auto;
    if (mode && mode.record && 'usiaPasien' in mode.record) {
      return mode.record.usiaPasien || '';
    }
    return '';
  }, [tanggalLahir, tglReg, tglAcuan, mode]);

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
        statusKoding: hasKoding ? ('Sudah' as const) : ('Belum' as const),
        statusAkhir: selesaiRevisi ? ('LENGKAP' as const) : ('PENDING' as const),
        missingItems: hasKoding ? [] : ['Koding ICD-10'],
        isKonsulInternal: false,
        isBayiSehat: false,
      };
    }
    return computeCodingAndCompleteness({
      jenisRawat: effectiveIsRanap ? 'Rawat Inap' : 'Rawat Jalan',
      noSep: noSep || '-',
      namaPasien,
      jenisLayanan: effectiveIsRanap ? undefined : serviceChoice === 'IGD' ? 'IGD' : jenisLayanan,
      tanggalAcuanKlaim: tglAcuan || tglPulang || tglReg,
      icd10: icd10Str,
      icd9: icd9Str,
      tarifInacbg: tarifNum,
      statusPending,
      forceKonsul: kategoriBaris === 'KONSUL' ? true : kategoriBaris === 'REGULER' || kategoriBaris === 'BAYI_SEHAT' ? false : undefined,
      forceBayiSehat: kategoriBaris === 'BAYI_SEHAT' ? true : kategoriBaris === 'REGULER' || kategoriBaris === 'KONSUL' ? false : undefined,
    });
  }, [
    mode,
    icd10Codes,
    icd9Codes,
    tarifInacbg,
    noSep,
    namaPasien,
    effectiveIsRanap,
    serviceChoice,
    jenisLayanan,
    tglAcuan,
    tglPulang,
    tglReg,
    statusPending,
    selesaiRevisi,
    kategoriBaris,
  ]);

  if (!mode) return null;

  const isEditing = Boolean(mode.record);
  const isQuickCoding =
    isEditing &&
    mode.record &&
    'statusKoding' in mode.record &&
    mode.record.statusKoding === 'Belum';

  const isKonsulActive = Boolean(liveEval?.isKonsulInternal);
  const isBayiSehatActive = Boolean(liveEval?.isBayiSehat);

  const modalTitle =
    mode.kind === 'pending'
      ? isEditing
        ? `Revisi Kasus Pending (${pendingStage === 'Tahap_2' ? 'Tahap 2' : 'Tahap 1'})`
        : 'Tambah Kasus Pending BPJS'
      : mode.prefillKonsul
        ? `Input DPJP ke-2 (Konsul Internal) — ${namaPasien || 'Pasien'}`
        : isQuickCoding
          ? `Coding Sekarang — ${namaPasien || 'Pasien'}`
          : isEditing
            ? `Edit Koding ${effectiveIsRanap ? 'Rawat Inap' : serviceChoice === 'IGD' ? 'IGD' : 'Rawat Jalan'}`
            : 'Input Pasien & Koding Klaim SEP';

  const handleNamaChange = (val: string) => {
    setNamaPasien(val);
    if (!jenisKelamin) {
      const suggested = suggestGenderFromName(val);
      if (suggested) setJenisKelamin(suggested);
    }
  };

  const handleBedChange = (val: string) => {
    setNomorKamar(val);
    const norm = normalizeInpatientRoom(val);
    if (norm.kelasRawat) setKelasRawat(norm.kelasRawat);
    if (norm.namaRuangan && norm.namaRuangan !== val) setNamaRuangan(norm.namaRuangan);
  };

  const handleRsRujukanChange = (val: string) => {
    setRsRujukan(val);
    const norm = normalizeRsRujukan(val, tindakLanjut);
    setRujukEksternal(norm.rujukEksternal);
  };

  const handleTindakLanjutChange = (val: string) => {
    setTindakLanjut(val);
    if (/kembali ke fktp/i.test(val)) {
      setRujukEksternal('Tidak');
      setRsRujukan('');
    } else if (/rujuk\s*eksternal|dirujuk/i.test(val)) {
      setRujukEksternal('Ya');
    } else if (/konsul internal|rawat bersama/i.test(val) && kategoriBaris === 'AUTO' && mode.kind !== 'pending') {
      setKategoriBaris('KONSUL');
      if (!/^(KONSUL|RB)_/i.test(noSep)) {
        if (noSep && noSep !== '-') setParentSep(noSep);
        setNoSep(buildKonsulSepId(noSep, noRm, effectiveIsRanap));
      }
      setTarifInacbg('0');
    }
  };

  const handleConvertCurrentToKonsul = () => {
    if (mode.kind === 'pending') return;
    setKategoriBaris('KONSUL');
    if (noSep && noSep !== '-' && !/^(KONSUL|RB)_/i.test(noSep)) {
      setParentSep(noSep);
      setNoSep(buildKonsulSepId(noSep, noRm, effectiveIsRanap));
    } else if (!noSep || noSep === '-') {
      setNoSep(buildKonsulSepId(parentSep, noRm, effectiveIsRanap));
    }
    setTarifInacbg('0');
    if (!tindakLanjut) {
      setTindakLanjut(effectiveIsRanap ? 'Rawat Bersama (2 DPJP)' : 'Konsul Internal');
    }
  };

  const handleTriggerSecondDpjp = () => {
    if (!onStartSecondDpjpKonsul || mode.kind === 'pending') return;
    const cleanParent = /^(KONSUL|RB)_/i.test(noSep) ? parentSep : noSep;
    onStartSecondDpjpKonsul({
      kind: effectiveIsRanap ? 'inap' : 'jalan',
      parentSep: cleanParent && cleanParent !== '-' ? cleanParent : '',
      namaPasien,
      noRm,
      jenisKelamin,
      tanggalLahir,
      tanggalRegistrasi: tglReg,
      tanggalPulang: tglPulang,
      namaRuangan,
      nomorKamar,
      kelasRawat,
      hakKelas,
      jenisLayanan: serviceChoice === 'IGD' ? 'Poli Penyakit Dalam' : jenisLayanan,
    });
  };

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
      const tarifNum =
        isKonsulActive || isBayiSehatActive
          ? 0
          : Math.max(0, Number(tarifInacbg.replace(/[^0-9]/g, '')) || 0);
      const icd10 = normalizeIcdList(icd10Codes.join(', '));
      const icd9 = normalizeIcdList(icd9Codes.join(', '));

      if (mode.kind === 'pending') {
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
      } else if (effectiveIsRanap) {
        const finalSep = isBayiSehatActive
          ? '-'
          : isKonsulActive && !/^(KONSUL|RB)_/i.test(noSep.trim())
            ? buildKonsulSepId(parentSep || noSep, noRm, true)
            : noSep.trim() || '-';
        await onSaveInap(
          {
            noSep: finalSep,
            parentSep: isKonsulActive ? parentSep.trim() : '',
            namaPasien: namaPasien.trim(),
            noRm: noRm.trim(),
            jenisKelamin,
            tanggalLahir,
            usiaPasien: computedUsia,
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
            tindakLanjut: tindakLanjut.trim(),
            rsRujukan: rujukEksternal === 'Ya' ? rsRujukan.trim() : '',
            rujukEksternal,
            isKonsulInternal: isKonsulActive,
            isBayiSehat: isBayiSehatActive,
            catatan: catatan.trim(),
          },
          mode.kind === 'inap' ? mode.record?.id : undefined
        );
      } else {
        const finalSep =
          isKonsulActive && !/^(KONSUL|RB)_/i.test(noSep.trim())
            ? buildKonsulSepId(parentSep || noSep, noRm, false)
            : noSep.trim() || '-';
        await onSaveJalan(
          {
            noSep: finalSep,
            parentSep: isKonsulActive ? parentSep.trim() : '',
            namaPasien: namaPasien.trim(),
            noRm: noRm.trim(),
            jenisKelamin,
            tanggalLahir,
            usiaPasien: computedUsia,
            jenisLayanan: serviceChoice === 'IGD' ? 'IGD' : jenisLayanan,
            tanggalRegistrasi: tglReg,
            tanggalAcuanKlaim: tglAcuan || tglReg,
            dpjp,
            icd10,
            icd9,
            tarifInacbg: tarifNum,
            statusPending,
            alasanPending: statusPending === 'Ya' ? alasanPending.trim() : '',
            tindakLanjut: tindakLanjut.trim(),
            rsRujukan: rujukEksternal === 'Ya' ? rsRujukan.trim() : '',
            rujukEksternal,
            isKonsulInternal: isKonsulActive,
            catatan: catatan.trim(),
          },
          mode.kind === 'jalan' ? mode.record?.id : undefined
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
      <div className="bg-white dark:bg-[#111D18] border border-[#DCE5DF] dark:border-[#243B31] rounded-3xl w-full max-w-4xl max-h-[92vh] flex flex-col overflow-hidden shadow-2xl">
        {/* Emerald Modal Header */}
        <div className="px-6 py-4 bg-[#064E3B] dark:bg-[#0D3B28] text-white flex items-center justify-between gap-3">
          <div className="min-w-0">
            <h3 className="text-base font-bold truncate">{modalTitle}</h3>
            <p className="text-xs text-emerald-100/90 mt-0.5">
              Formulir Kendali Mutu Koding ICD-10 (18.542 kode), ICD-9-CM (4.626 kode) &amp; Tarif INA-CBG · Tanpa unggah PDF
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup"
            className="p-2 rounded-xl text-emerald-100 hover:bg-white/15 cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="overflow-y-auto px-5 sm:px-6 py-5 space-y-4 flex-1">
          {activeLock && (
            <div className="p-3.5 rounded-2xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 flex items-start gap-2.5 text-xs text-amber-800 dark:text-amber-300">
              <Lock className="w-4 h-4 shrink-0 mt-0.5" />
              <div>
                <p className="font-bold">Periode {formatPeriodYmLabel(effectivePeriodYm)} Terkunci</p>
                <p className="mt-0.5">
                  {activeLock.reason || 'Periode sudah ditutup oleh Super Admin.'} Perubahan tidak dapat disimpan sebelum kunci dibuka.
                </p>
              </div>
            </div>
          )}

          {mode.kind === 'pending' && (
            <div className="p-3.5 rounded-2xl bg-[#F3FAF5] dark:bg-[#10241C] border border-[#C6E4D0] dark:border-[#244A39] text-xs text-[#064E3B] dark:text-[#9CE4BE] space-y-1">
              <p className="font-bold">
                Mode Revisi Kasus Pending — Proteksi Data Reguler Aktif
              </p>
              <p>
                Hasil koreksi koding ICD-10/ICD-9-CM dan tarif INA-CBG disimpan pada tabel khusus Pending sehingga data klaim reguler sebelumnya tetap utuh.
              </p>
            </div>
          )}

          {err && (
            <div className="p-3 rounded-2xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800 flex items-center gap-2 text-xs text-rose-700 dark:text-rose-300">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>{err}</span>
            </div>
          )}

          {/* Live Status Preview Strip */}
          {liveEval && (
            <div className="px-4 py-3 rounded-2xl bg-[#F6F9F7] dark:bg-[#0D1713] border border-[#E0EAE3] dark:border-[#1E3129] flex flex-wrap items-center justify-between gap-2 text-xs">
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
                {liveEval.missingItems.length > 0 ? ` · Kurang: ${liveEval.missingItems.join(', ')}` : ' · Siap Klaim'}
              </span>
            </div>
          )}

          {/* BENTO SECTION 1: KODING KLINIS (Ditempatkan di atas saat Coding Sekarang, atau di bawah Identitas saat Input Baru) */}
          <div className="flex flex-col gap-4">
            {/* SECTION A: IDENTITAS, DEMOGRAFI & LAYANAN */}
            <div className={`space-y-3.5 p-4 rounded-2xl border border-[#DCE5DF] dark:border-[#243B31] bg-white dark:bg-[#0F1A15] ${isQuickCoding ? 'order-2' : 'order-1'}`}>
              <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-[#E6EEE9] dark:border-[#1E3129]">
                <div className="flex items-center gap-2">
                  <span className="w-7 h-7 rounded-xl bg-[#EAF5EE] dark:bg-[#163125] text-[#15803D] dark:text-[#34D399] flex items-center justify-center shrink-0">
                    <IdCard className="w-4 h-4" />
                  </span>
                  <div>
                    <p className="text-[11px] font-medium text-[#55695E] dark:text-[#9BB2A5]">
                      Bagian 1 · Administrasi &amp; Demografi Pasien
                    </p>
                    <h4 className="text-xs font-bold text-[#0F1E17] dark:text-white">
                      Identitas, Usia Otomatis, Layanan &amp; Tanggal Acuan Klaim
                    </h4>
                  </div>
                </div>
                <span className="text-[11px] font-mono text-[#55695E] dark:text-[#9BB2A5]">
                  Periode {formatPeriodYmLabel(effectivePeriodYm)}
                </span>
              </div>

              {/* Row 1: SEP, Nama, No RM */}
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
                <div className="sm:col-span-4">
                  <label className="block text-xs font-semibold mb-1 text-[#0F1E17] dark:text-slate-200">
                    Nomor SEP <span className="font-normal text-[#55695E]">(kosong jika Bayi Sehat)</span>
                  </label>
                  <input
                    type="text"
                    disabled={Boolean(activeLock)}
                    value={noSep}
                    onChange={(e) => setNoSep(e.target.value)}
                    placeholder="0131R0410726V000725"
                    className="w-full px-3 py-2 text-xs font-mono tabular-nums bg-[#F3F6F4] dark:bg-[#16261F] border border-[#DCE5DF] dark:border-[#243B31] rounded-xl text-[#0F1E17] dark:text-white"
                  />
                </div>
                <div className="sm:col-span-5">
                  <label className="block text-xs font-semibold mb-1 text-[#0F1E17] dark:text-slate-200">
                    Nama Pasien *
                  </label>
                  <input
                    type="text"
                    required
                    disabled={Boolean(activeLock)}
                    value={namaPasien}
                    onChange={(e) => handleNamaChange(e.target.value)}
                    placeholder="mis. Tn. Hendrawan Kusuma / By. Ny. Sari"
                    className="w-full px-3 py-2 text-xs bg-[#F3F6F4] dark:bg-[#16261F] border border-[#DCE5DF] dark:border-[#243B31] rounded-xl text-[#0F1E17] dark:text-white"
                  />
                </div>
                <div className="sm:col-span-3">
                  <label className="block text-xs font-semibold mb-1 text-[#0F1E17] dark:text-slate-200">
                    No. RM
                  </label>
                  <input
                    type="text"
                    disabled={Boolean(activeLock)}
                    value={noRm}
                    onChange={(e) => setNoRm(e.target.value)}
                    placeholder="00-148201"
                    className="w-full px-3 py-2 text-xs font-mono tabular-nums bg-[#F3F6F4] dark:bg-[#16261F] border border-[#DCE5DF] dark:border-[#243B31] rounded-xl text-[#0F1E17] dark:text-white"
                  />
                </div>
              </div>

              {/* Row 2: Demografi (Jenis Kelamin, Tgl Lahir, Usia Otomatis) */}
              {mode.kind !== 'pending' && (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-xs font-semibold mb-1 text-[#0F1E17] dark:text-slate-200">
                      Jenis Kelamin
                    </label>
                    <select
                      disabled={Boolean(activeLock)}
                      value={jenisKelamin}
                      onChange={(e) => setJenisKelamin(e.target.value as 'Laki-laki' | 'Perempuan' | '')}
                      className="w-full px-3 py-2 text-xs bg-[#F3F6F4] dark:bg-[#16261F] border border-[#DCE5DF] dark:border-[#243B31] rounded-xl text-[#0F1E17] dark:text-white"
                    >
                      <option value="">-- Pilih Jenis Kelamin --</option>
                      <option value="Laki-laki">Laki-laki</option>
                      <option value="Perempuan">Perempuan</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1 text-[#0F1E17] dark:text-slate-200">
                      Tanggal Lahir
                    </label>
                    <input
                      type="date"
                      disabled={Boolean(activeLock)}
                      value={tanggalLahir}
                      onChange={(e) => setTanggalLahir(e.target.value)}
                      className="w-full px-3 py-2 text-xs font-mono tabular-nums bg-[#F3F6F4] dark:bg-[#16261F] border border-[#DCE5DF] dark:border-[#243B31] rounded-xl text-[#0F1E17] dark:text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1 text-[#0F1E17] dark:text-slate-200">
                      Usia Pasien (Otomatis)
                    </label>
                    <div className="px-3 py-2 rounded-xl bg-[#F6F9F7] dark:bg-[#0D1713] border border-[#DCE5DF] dark:border-[#243B31] flex items-center justify-between text-xs min-h-[34px]">
                      <span className="font-mono tabular-nums font-bold text-[#15803D] dark:text-[#34D399]">
                        {computedUsia || '-'}
                      </span>
                      <span className="text-[11px] text-[#55695E] dark:text-[#9BB2A5]">vs Tgl Reg</span>
                    </div>
                  </div>
                </div>
              )}

              {/* Row 3: Layanan + Tanggal */}
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                {mode.kind !== 'pending' ? (
                  <div>
                    <label className="block text-xs font-semibold mb-1 text-[#0F1E17] dark:text-slate-200">
                      Jenis Layanan *
                    </label>
                    <select
                      disabled={Boolean(activeLock) || isEditing}
                      value={serviceChoice}
                      onChange={(e) => setServiceChoice(e.target.value as 'Rawat Inap' | 'Rawat Jalan' | 'IGD')}
                      className="w-full px-3 py-2 text-xs bg-[#F3F6F4] dark:bg-[#16261F] border border-[#DCE5DF] dark:border-[#243B31] rounded-xl text-[#0F1E17] dark:text-white disabled:opacity-60"
                    >
                      <option value="Rawat Inap">Rawat Inap</option>
                      <option value="Rawat Jalan">Rawat Jalan</option>
                      <option value="IGD">IGD</option>
                    </select>
                  </div>
                ) : (
                  <div>
                    <label className="block text-xs font-semibold mb-1 text-[#0F1E17] dark:text-slate-200">
                      Tahap &amp; Layanan
                    </label>
                    <div className="grid grid-cols-2 gap-1.5">
                      <select
                        disabled={Boolean(activeLock) || isEditing}
                        value={pendingStage}
                        onChange={(e) => setPendingStage(e.target.value as RmPendingStage)}
                        className="px-2 py-2 text-xs bg-[#F3F6F4] dark:bg-[#16261F] border border-[#DCE5DF] dark:border-[#243B31] rounded-xl text-[#0F1E17] dark:text-white"
                      >
                        <option value="Tahap_1">Tahap 1</option>
                        <option value="Tahap_2">Tahap 2</option>
                      </select>
                      <select
                        disabled={Boolean(activeLock)}
                        value={pendingServiceType}
                        onChange={(e) => setPendingServiceType(e.target.value as 'Rawat Inap' | 'Rawat Jalan')}
                        className="px-2 py-2 text-xs bg-[#F3F6F4] dark:bg-[#16261F] border border-[#DCE5DF] dark:border-[#243B31] rounded-xl text-[#0F1E17] dark:text-white"
                      >
                        <option value="Rawat Inap">Ranap</option>
                        <option value="Rawat Jalan">Rajal/IGD</option>
                      </select>
                    </div>
                  </div>
                )}

                <div>
                  <label className="block text-xs font-semibold mb-1 text-[#0F1E17] dark:text-slate-200">
                    Tanggal Registrasi *
                  </label>
                  <input
                    type="date"
                    disabled={Boolean(activeLock)}
                    value={tglReg}
                    onChange={(e) => {
                      setTglReg(e.target.value);
                      if (!isEditing && !effectiveIsRanap) setTglAcuan(e.target.value);
                    }}
                    className="w-full px-3 py-2 text-xs font-mono bg-[#F3F6F4] dark:bg-[#16261F] border border-[#DCE5DF] dark:border-[#243B31] rounded-xl text-[#0F1E17] dark:text-white"
                  />
                </div>

                {effectiveIsRanap ? (
                  <div>
                    <label className="block text-xs font-semibold mb-1 text-[#0F1E17] dark:text-slate-200">
                      Tanggal Pulang
                    </label>
                    <input
                      type="date"
                      disabled={Boolean(activeLock)}
                      value={tglPulang}
                      onChange={(e) => {
                        setTglPulang(e.target.value);
                        if (!isEditing) setTglAcuan(e.target.value);
                      }}
                      className="w-full px-3 py-2 text-xs font-mono bg-[#F3F6F4] dark:bg-[#16261F] border border-[#DCE5DF] dark:border-[#243B31] rounded-xl text-[#0F1E17] dark:text-white"
                    />
                  </div>
                ) : (
                  <div>
                    <label className="block text-xs font-semibold mb-1 text-[#0F1E17] dark:text-slate-200">
                      Poliklinik / Unit
                    </label>
                    <select
                      disabled={Boolean(activeLock) || serviceChoice === 'IGD'}
                      value={serviceChoice === 'IGD' ? 'IGD' : jenisLayanan}
                      onChange={(e) => setJenisLayanan(e.target.value)}
                      className="w-full px-3 py-2 text-xs bg-[#F3F6F4] dark:bg-[#16261F] border border-[#DCE5DF] dark:border-[#243B31] rounded-xl text-[#0F1E17] dark:text-white disabled:opacity-60"
                    >
                      {RM_OUTPATIENT_POLI_LIST.map((p) => (
                        <option key={p} value={p}>
                          {p}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                <div>
                  <label className="block text-xs font-semibold mb-1 text-[#15803D] dark:text-[#34D399]">
                    Tanggal Acuan Klaim *
                  </label>
                  <input
                    type="date"
                    disabled={Boolean(activeLock)}
                    value={tglAcuan}
                    onChange={(e) => setTglAcuan(e.target.value)}
                    className="w-full px-3 py-2 text-xs font-mono font-semibold bg-[#F3F6F4] dark:bg-[#16261F] border border-[#15803D]/50 dark:border-[#34D399]/40 rounded-xl text-[#0F1E17] dark:text-white"
                  />
                </div>
              </div>

              {/* Row 4: Kelas & Ruangan (Rawat Inap) */}
              {effectiveIsRanap && (
                <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                  <div>
                    <label className="block text-xs font-semibold mb-1 text-[#0F1E17] dark:text-slate-200">
                      Hak Kelas BPJS
                    </label>
                    <select
                      disabled={Boolean(activeLock)}
                      value={hakKelas}
                      onChange={(e) => setHakKelas(e.target.value)}
                      className="w-full px-3 py-2 text-xs bg-[#F3F6F4] dark:bg-[#16261F] border border-[#DCE5DF] dark:border-[#243B31] rounded-xl text-[#0F1E17] dark:text-white"
                    >
                      <option value="-">-- Pilih Hak Kelas --</option>
                      <option value="Kelas 1">Kelas 1</option>
                      <option value="Kelas 2">Kelas 2</option>
                      <option value="Kelas 3">Kelas 3</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1 text-[#0F1E17] dark:text-slate-200">
                      Kelas Kunjungan
                    </label>
                    <select
                      disabled={Boolean(activeLock)}
                      value={kelasRawat}
                      onChange={(e) => setKelasRawat(e.target.value)}
                      className="w-full px-3 py-2 text-xs bg-[#F3F6F4] dark:bg-[#16261F] border border-[#DCE5DF] dark:border-[#243B31] rounded-xl text-[#0F1E17] dark:text-white"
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
                      No. Bed / Kamar
                    </label>
                    <input
                      type="text"
                      disabled={Boolean(activeLock)}
                      value={nomorKamar}
                      onChange={(e) => handleBedChange(e.target.value)}
                      placeholder="Cth: 402 / VIP-1"
                      className="w-full px-3 py-2 text-xs font-mono bg-[#F3F6F4] dark:bg-[#16261F] border border-[#DCE5DF] dark:border-[#243B31] rounded-xl text-[#0F1E17] dark:text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1 text-[#0F1E17] dark:text-slate-200">
                      Nama Ruangan / Zona
                    </label>
                    <select
                      disabled={Boolean(activeLock)}
                      value={namaRuangan}
                      onChange={(e) => setNamaRuangan(e.target.value)}
                      className="w-full px-3 py-2 text-xs bg-[#F3F6F4] dark:bg-[#16261F] border border-[#DCE5DF] dark:border-[#243B31] rounded-xl text-[#0F1E17] dark:text-white"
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
                </div>
              )}

              {/* Row 5: Tindak Lanjut & RS Rujukan Eksternal */}
              {mode.kind !== 'pending' && (
                <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
                  <div className="sm:col-span-5">
                    <label className="block text-xs font-semibold mb-1 text-[#0F1E17] dark:text-slate-200">
                      Tindak Lanjut Pasien
                    </label>
                    <input
                      type="text"
                      list="rm_list_tindak_lanjut"
                      disabled={Boolean(activeLock)}
                      value={tindakLanjut}
                      onChange={(e) => handleTindakLanjutChange(e.target.value)}
                      placeholder="Pulang / Kontrol / Konsul Internal / Rujuk Eksternal"
                      className="w-full px-3 py-2 text-xs bg-[#F3F6F4] dark:bg-[#16261F] border border-[#DCE5DF] dark:border-[#243B31] rounded-xl text-[#0F1E17] dark:text-white"
                    />
                    <datalist id="rm_list_tindak_lanjut">
                      {RM_TINDAK_LANJUT_OPTIONS.map((opt) => (
                        <option key={opt} value={opt} />
                      ))}
                    </datalist>
                  </div>
                  <div className="sm:col-span-7">
                    <label className="block text-xs font-semibold mb-1 text-rose-700 dark:text-rose-300">
                      RS Rujukan Eksternal <span className="font-normal text-[#55695E]">(kosong jika tidak dirujuk / kembali ke FKTP)</span>
                    </label>
                    <input
                      type="text"
                      list="rm_list_rs_rujukan"
                      disabled={Boolean(activeLock)}
                      value={rsRujukan}
                      onChange={(e) => handleRsRujukanChange(e.target.value)}
                      placeholder="Ketik atau pilih RS tujuan rujukan..."
                      className="w-full px-3 py-2 text-xs bg-[#F3F6F4] dark:bg-[#16261F] border border-[#DCE5DF] dark:border-[#243B31] rounded-xl text-[#0F1E17] dark:text-white"
                    />
                    <datalist id="rm_list_rs_rujukan">
                      {RM_RS_RUJUKAN_OPTIONS.map((opt) => (
                        <option key={opt} value={opt} />
                      ))}
                    </datalist>
                  </div>
                </div>
              )}
            </div>

            {/* SECTION B: AREA KODING ICD, TARIF & KONSUL 2 DPJP */}
            <div className={`space-y-3.5 p-4 rounded-2xl border border-[#DCE5DF] dark:border-[#243B31] bg-[#FAFDFB] dark:bg-[#0E1914] ${isQuickCoding ? 'order-1' : 'order-2'}`}>
              <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-[#E6EEE9] dark:border-[#1E3129]">
                <div className="flex items-center gap-2">
                  <span className="w-7 h-7 rounded-xl bg-[#EAF5EE] dark:bg-[#163125] text-[#15803D] dark:text-[#34D399] flex items-center justify-center shrink-0">
                    <Stethoscope className="w-4 h-4" />
                  </span>
                  <div>
                    <p className="text-[11px] font-medium text-[#55695E] dark:text-[#9BB2A5]">
                      Bagian 2 · Koding Klinis &amp; Klaim
                    </p>
                    <h4 className="text-xs font-bold text-[#0F1E17] dark:text-white">
                      Area Koding ICD-10 / ICD-9-CM, Tarif INA-CBG &amp; Konsul 2 DPJP
                    </h4>
                  </div>
                </div>

                {mode.kind !== 'pending' && !activeLock && (
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <button
                      type="button"
                      onClick={handleConvertCurrentToKonsul}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-[#EAF5EE] dark:bg-[#163125] text-[#064E3B] dark:text-[#34D399] text-[11px] font-bold cursor-pointer whitespace-nowrap hover:bg-[#D5ECDC]"
                      title="Ubah baris ini menjadi baris Konsul Internal (batas ≤ 7 hari dari SEP Induk)"
                    >
                      <Users className="w-3.5 h-3.5" />
                      Jadikan Baris Ini Konsul
                    </button>
                    {onStartSecondDpjpKonsul && (
                      <button
                        type="button"
                        onClick={handleTriggerSecondDpjp}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border border-[#15803D] text-[#15803D] dark:text-[#34D399] text-[11px] font-bold cursor-pointer whitespace-nowrap hover:bg-[#EAF5EE] dark:hover:bg-[#163125]"
                        title="Buat baris koding baru untuk DPJP ke-2 pada pasien yang sama agar ICD tidak tercampur"
                      >
                        <UserPlus className="w-3.5 h-3.5" />
                        + Input ke-2 (DPJP Konsul Baru)
                      </button>
                    )}
                  </div>
                )}
              </div>

              {/* Kategori Baris Klaim */}
              {mode.kind !== 'pending' && (
                <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-center p-3 rounded-xl bg-[#F3F6F4] dark:bg-[#111D18] border border-[#E0EAE3] dark:border-[#1E3129]">
                  <div className="sm:col-span-5">
                    <p className="text-xs font-bold text-[#0F1E17] dark:text-white">Kategori / Perlakuan Baris Klaim</p>
                    <p className="text-[11px] text-[#55695E] dark:text-[#9BB2A5]">
                      Batas Konsul Internal: maksimal ≤ 7 hari dari SEP Induk
                    </p>
                  </div>
                  <div className="sm:col-span-7">
                    <select
                      disabled={Boolean(activeLock)}
                      value={kategoriBaris}
                      onChange={(e) => {
                        const next = e.target.value as KategoriBaris;
                        setKategoriBaris(next);
                        if (next === 'KONSUL') {
                          if (!/^(KONSUL|RB)_/i.test(noSep)) {
                            if (noSep && noSep !== '-') setParentSep(noSep);
                            setNoSep(buildKonsulSepId(noSep, noRm, effectiveIsRanap));
                          }
                          setTarifInacbg('0');
                        } else if (next === 'BAYI_SEHAT') {
                          setNoSep('-');
                          setTarifInacbg('0');
                        }
                      }}
                      className="w-full px-3 py-2 text-xs font-semibold bg-white dark:bg-[#16261F] border border-[#DCE5DF] dark:border-[#243B31] rounded-xl text-[#0F1E17] dark:text-white"
                    >
                      <option value="AUTO">Otomatis (Deteksi dari No. SEP / Nama BY / Prefix KONSUL)</option>
                      <option value="REGULER">SEP Utama / Klaim Reguler (Acuan Klaim BPJS)</option>
                      <option value="KONSUL">Konsul Internal / Rawat Bersama (2 DPJP, ≤ 7 Hari)</option>
                      {effectiveIsRanap && (
                        <option value="BAYI_SEHAT">Pasien Bayi Sehat (Tanpa SEP Mandiri — Gabung Klaim Ibu)</option>
                      )}
                    </select>
                  </div>
                </div>
              )}

              {/* Contextual Konsul / Bayi Sehat Banner */}
              {isKonsulActive && mode.kind !== 'pending' && (
                <div className="p-3 rounded-xl bg-[#EAF5EE] dark:bg-[#122B21] border border-[#CBE4D3] dark:border-[#244A39] text-xs space-y-2">
                  <p className="font-bold text-[#064E3B] dark:text-[#34D399]">
                    Mode Baris Koding Konsul Internal / Rawat Bersama (2 DPJP)
                  </p>
                  <p className="text-[#0F1E17] dark:text-emerald-100/90 text-[11px]">
                    Baris ini tidak menggandakan jumlah SEP Utama dan tarif otomatis bernilai Rp 0. Tautkan Nomor SEP Induk agar tersanding di halaman Konsul Internal.
                  </p>
                  <div className="max-w-sm">
                    <label className="block text-[11px] font-semibold mb-1 text-[#064E3B] dark:text-emerald-200">
                      Nomor SEP Induk (Acuan DPJP Utama)
                    </label>
                    <input
                      type="text"
                      disabled={Boolean(activeLock)}
                      value={parentSep}
                      onChange={(e) => setParentSep(e.target.value)}
                      placeholder="0131R0410726V000725"
                      className="w-full px-3 py-1.5 text-xs font-mono bg-white dark:bg-[#0D1713] border border-[#CBE4D3] dark:border-[#244A39] rounded-xl text-[#0F1E17] dark:text-white"
                    />
                  </div>
                </div>
              )}

              {isBayiSehatActive && mode.kind !== 'pending' && (
                <div className="p-3 rounded-xl bg-[#F3FAF5] dark:bg-[#122B21] border border-[#CBE4D3] dark:border-[#244A39] text-xs flex items-start gap-2.5">
                  <Baby className="w-4 h-4 text-[#15803D] dark:text-[#34D399] shrink-0 mt-0.5" />
                  <div>
                    <p className="font-bold text-[#064E3B] dark:text-[#34D399]">
                      Terdeteksi Pasien Bayi Sehat (Cukup Dikoding ICD-10 / ICD-9-CM)
                    </p>
                    <p className="text-[11px] text-[#55695E] dark:text-[#9BB2A5] mt-0.5">
                      Klaim digabung ke SEP Ibu tanpa tarif mandiri. Setelah kode ICD diisi, status otomatis menjadi LENGKAP.
                    </p>
                  </div>
                </div>
              )}

              {/* DPJP & Tarif */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold mb-1 text-[#0F1E17] dark:text-slate-200">
                    Dokter DPJP (1 Baris = 1 DPJP agar ICD tidak tercampur)
                  </label>
                  <select
                    disabled={Boolean(activeLock)}
                    value={dpjp}
                    onChange={(e) => setDpjp(e.target.value)}
                    className="w-full px-3 py-2 text-xs bg-white dark:bg-[#16261F] border border-[#DCE5DF] dark:border-[#243B31] rounded-xl text-[#0F1E17] dark:text-white"
                  >
                    <option value="">-- Pilih Dokter DPJP --</option>
                    {master.dokterList.map((d) => (
                      <option key={d.id} value={d.nama}>
                        {d.nama}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1 text-[#0F1E17] dark:text-slate-200">
                    Tarif INA-CBG (Rp){' '}
                    <span className="font-normal text-[#55695E]">
                      {isKonsulActive || isBayiSehatActive ? '(Otomatis Rp 0)' : '(Isi di SEP Utama)'}
                    </span>
                  </label>
                  <input
                    type="number"
                    min={0}
                    step={1000}
                    disabled={Boolean(activeLock) || isKonsulActive || isBayiSehatActive}
                    value={isKonsulActive || isBayiSehatActive ? '0' : tarifInacbg}
                    onChange={(e) => setTarifInacbg(e.target.value)}
                    className="w-full px-3 py-2 text-xs font-mono tabular-nums font-semibold bg-white dark:bg-[#16261F] border border-[#DCE5DF] dark:border-[#243B31] rounded-xl text-[#0F1E17] dark:text-white disabled:opacity-60"
                  />
                  <p className="mt-1 text-[11px] font-mono tabular-nums text-[#55695E] dark:text-[#9BB2A5]">
                    {formatRmMoney(isKonsulActive || isBayiSehatActive ? 0 : Number(tarifInacbg || 0))}
                  </p>
                </div>
              </div>

              {/* Multi-ICD-10 & ICD-9-CM */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5">
                <MultiIcdField
                  kind="icd10"
                  label="Kode Diagnosa (ICD-10) — Utama & Sekunder"
                  codes={icd10Codes}
                  onChange={setIcd10Codes}
                  disabled={Boolean(activeLock)}
                />
                <MultiIcdField
                  kind="icd9"
                  label="Kode Tindakan (ICD-9-CM) — Prosedur"
                  codes={icd9Codes}
                  onChange={setIcd9Codes}
                  disabled={Boolean(activeLock)}
                />
              </div>

              {/* Rujuk Eksternal & Status Pending */}
              {mode.kind !== 'pending' ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                  <div>
                    <label className="block text-xs font-semibold mb-1 text-[#0F1E17] dark:text-slate-200">
                      Rujuk Eksternal?
                    </label>
                    <select
                      disabled={Boolean(activeLock)}
                      value={rujukEksternal}
                      onChange={(e) => {
                        const v = e.target.value as 'Ya' | 'Tidak';
                        setRujukEksternal(v);
                        if (v === 'Tidak') setRsRujukan('');
                      }}
                      className="w-full px-3 py-2 text-xs bg-white dark:bg-[#16261F] border border-[#DCE5DF] dark:border-[#243B31] rounded-xl text-[#0F1E17] dark:text-white"
                    >
                      <option value="Tidak">Tidak</option>
                      <option value="Ya">Ya (Dirujuk ke RS Lain)</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1 text-amber-700 dark:text-amber-300">
                      Status Pending BPJS
                    </label>
                    <select
                      disabled={Boolean(activeLock)}
                      value={statusPending}
                      onChange={(e) => setStatusPending(e.target.value as 'Ya' | 'Tidak')}
                      className="w-full px-3 py-2 text-xs font-semibold bg-white dark:bg-[#16261F] border border-[#DCE5DF] dark:border-[#243B31] rounded-xl text-[#0F1E17] dark:text-white"
                    >
                      <option value="Tidak">Tidak (Klaim Reguler Normal)</option>
                      <option value="Ya">Ya (Kasus Pending BPJS)</option>
                    </select>
                  </div>
                </div>
              ) : (
                <div className="pt-1">
                  <label className="inline-flex items-center gap-2 text-xs font-bold text-[#064E3B] dark:text-[#34D399] cursor-pointer">
                    <input
                      type="checkbox"
                      disabled={Boolean(activeLock)}
                      checked={selesaiRevisi}
                      onChange={(e) => setSelesaiRevisi(e.target.checked)}
                      className="rounded accent-[#15803D]"
                    />
                    Selesai Koreksi Pending → Tandai [SELESAI REVISI]
                  </label>
                </div>
              )}

              {(mode.kind === 'pending' || statusPending === 'Ya') && (
                <div>
                  <label className="block text-xs font-semibold mb-1 text-amber-700 dark:text-amber-300">
                    Alasan Pending BPJS / Catatan Koreksi
                  </label>
                  <textarea
                    rows={2}
                    disabled={Boolean(activeLock)}
                    value={alasanPending}
                    onChange={(e) => setAlasanPending(e.target.value)}
                    placeholder="Klarifikasi diagnosis utama, indikasi tindakan, atau penyesuaian koding..."
                    className="w-full px-3 py-2 text-xs bg-white dark:bg-[#16261F] border border-[#DCE5DF] dark:border-[#243B31] rounded-xl text-[#0F1E17] dark:text-white"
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
                  className="w-full px-3 py-2 text-xs bg-white dark:bg-[#16261F] border border-[#DCE5DF] dark:border-[#243B31] rounded-xl text-[#0F1E17] dark:text-white"
                />
              </div>
            </div>
          </div>

          <div className="pt-3 flex items-center justify-end gap-2 border-t border-[#E6EEE9] dark:border-[#1E3129]">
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
