import { FormEvent, useMemo, useState } from 'react';
import {
  AlertCircle,
  Baby,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  RefreshCw,
  X,
} from 'lucide-react';
import type {
  RanapBootstrapBundle,
  RanapSensusShift,
  RanapZoneCode,
  ShiftCode,
  UserProfile,
} from '../shared/types';
import {
  canWriteRanapZone,
  computeAutoSensusPreview,
  computeSensusComplianceMatrix,
  detectWibShiftCode,
  formatShiftLabelWib,
  getRanapAssignedZone,
  getTodayWibIso,
  MONTH_LABELS_ID,
  RANAP_ZONE_MAP,
  RANAP_ZONES,
} from '../shared/ranap';
import { formatDmy, normalizeIsoDate } from '../shared/dateUtils';
import { apiFetch } from '../lib/api';
import { IndoDateInput } from './IndoDateInput';

interface RanapSensusPanelProps {
  ranap: RanapBootstrapBundle;
  user: UserProfile;
  zoneFilter: RanapZoneCode | 'ALL';
  onUpdated: (nextRanap: RanapBootstrapBundle, message: string) => void;
  onToast: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

const CARD_CLS =
  'bg-white dark:bg-[#111D18] border border-[#DCE5DF] dark:border-[#1E3129] rounded-3xl';
const INPUT_CLS =
  'w-full px-3 py-2 rounded-xl bg-[#F6FAF7] dark:bg-[#0B1410] border border-[#DCE5DF] dark:border-[#243B31] text-xs font-semibold text-[#0F1E17] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#15803D]/25 focus:border-[#15803D]';
const LABEL_CLS = 'block text-[11px] font-semibold text-[#55695E] dark:text-[#9BB2A5] mb-1';

const SHIFTS_ORDER: ShiftCode[] = ['SIF 1', 'SIF 2', 'SIF 3'];

function toValidIso(dmy: string, fallbackIso: string): string {
  const s = dmy.trim();
  if (/^\d{2}\/\d{2}\/\d{4}$/.test(s)) return normalizeIsoDate(s);
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
  return fallbackIso;
}

export function RanapSensusPanel({
  ranap,
  user,
  zoneFilter,
  onUpdated,
  onToast,
}: RanapSensusPanelProps) {
  const assignedZone = getRanapAssignedZone(user);
  const todayIso = getTodayWibIso();
  const initialYear = Number(todayIso.slice(0, 4)) || new Date().getFullYear();
  const initialMonth = Number(todayIso.slice(5, 7)) || new Date().getMonth() + 1;

  const [focusZona, setFocusZona] = useState<RanapZoneCode>(
    zoneFilter !== 'ALL' ? zoneFilter : assignedZone || 'Z01'
  );
  const [year, setYear] = useState(initialYear);
  const [month, setMonth] = useState(initialMonth);

  // Modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [formTglDmy, setFormTglDmy] = useState(formatDmy(todayIso));
  const [formZona, setFormZona] = useState<RanapZoneCode>(assignedZone || 'Z01');
  const [formSif, setFormSif] = useState<ShiftCode>(detectWibShiftCode());
  const [formPetugas, setFormPetugas] = useState(user.namaLengkap || 'Petugas Rawat Inap');
  const [pasienAwal, setPasienAwal] = useState(0);
  const [pasienMasuk, setPasienMasuk] = useState(0);
  const [pindahMasuk, setPindahMasuk] = useState(0);
  const [pulangHidup, setPulangHidup] = useState(0);
  const [pulangAps, setPulangAps] = useState(0);
  const [dirujuk, setDirujuk] = useState(0);
  const [meninggalKurang48, setMeninggalKurang48] = useState(0);
  const [meninggalLebih48, setMeninggalLebih48] = useState(0);
  const [pindahKeluar, setPindahKeluar] = useState(0);
  const [statusKonfirmasi, setStatusKonfirmasi] = useState<
    RanapSensusShift['statusKonfirmasi']
  >('Terkonfirmasi - Ada Pasien/Mutasi');
  const [catatanOperan, setCatatanOperan] = useState('');
  const [saving, setSaving] = useState(false);

  const sensusShifts = ranap.sensusShifts || [];
  const activeFocusZona: RanapZoneCode =
    zoneFilter !== 'ALL' ? zoneFilter : focusZona;

  const matrix = useMemo(
    () =>
      computeSensusComplianceMatrix(
        sensusShifts,
        ranap.bayiRawatGabung || [],
        year,
        month,
        activeFocusZona
      ),
    [sensusShifts, ranap.bayiRawatGabung, year, month, activeFocusZona]
  );

  const totalBayiAktif = useMemo(
    () =>
      Object.values(matrix.activeBayiPerZona).reduce((acc, n) => acc + n, 0),
    [matrix.activeBayiPerZona]
  );

  const canWriteFocus = canWriteRanapZone(user, activeFocusZona);
  const canWriteAny = RANAP_ZONES.some((z) => canWriteRanapZone(user, z.kode));

  const applyAutoNumbers = (tglIso: string, z: RanapZoneCode, sf: ShiftCode, notify = false) => {
    const preview = computeAutoSensusPreview(ranap.episodes, tglIso, z, sf);
    setPasienAwal(preview.pasienAwal);
    setPasienMasuk(preview.pasienMasuk);
    setPindahMasuk(preview.pindahMasuk);
    setPulangHidup(preview.pulangHidup);
    setPulangAps(preview.pulangAps);
    setDirujuk(preview.dirujuk);
    setMeninggalKurang48(preview.meninggalKurang48);
    setMeninggalLebih48(preview.meninggalLebih48);
    setPindahKeluar(preview.pindahKeluar);
    const hasMutasi =
      preview.pasienMasuk +
        preview.pindahMasuk +
        preview.pulangHidup +
        preview.pulangAps +
        preview.dirujuk +
        preview.meninggalKurang48 +
        preview.meninggalLebih48 +
        preview.pindahKeluar >
      0;
    setStatusKonfirmasi(
      hasMutasi || preview.pasienSisaAkhir > 0
        ? 'Terkonfirmasi - Ada Pasien/Mutasi'
        : 'Nihil - Tidak Ada Mutasi'
    );
    if (notify) {
      onToast(
        `Angka transaksi ${RANAP_ZONE_MAP[z].nama} (${formatDmy(tglIso)} · ${sf}) ditarik otomatis. Sisa akhir: ${preview.pasienSisaAkhir}.`,
        'info'
      );
    }
  };

  const openSensusModal = (
    tglIso = todayIso,
    targetZona: RanapZoneCode = assignedZone || activeFocusZona,
    targetSif: ShiftCode = matrix.currentShift,
    existing?: RanapSensusShift
  ) => {
    if (!canWriteRanapZone(user, targetZona)) {
      onToast(
        `Akses baca saja untuk ${RANAP_ZONE_MAP[targetZona].nama}. Anda hanya dapat mengisi sensus pada zona tugas Anda.`,
        'info'
      );
      return;
    }
    setFormTglDmy(formatDmy(tglIso));
    setFormZona(targetZona);
    setFormSif(targetSif);
    if (existing) {
      setFormPetugas(existing.petugasPj || user.namaLengkap || 'Petugas Rawat Inap');
      setPasienAwal(existing.pasienAwal);
      setPasienMasuk(existing.pasienMasuk);
      setPindahMasuk(existing.pindahMasuk);
      setPulangHidup(existing.pulangHidup);
      setPulangAps(existing.pulangAps);
      setDirujuk(existing.dirujuk);
      setMeninggalKurang48(existing.meninggalKurang48);
      setMeninggalLebih48(existing.meninggalLebih48);
      setPindahKeluar(existing.pindahKeluar);
      setStatusKonfirmasi(existing.statusKonfirmasi);
      setCatatanOperan(existing.catatanOperan);
    } else {
      setFormPetugas(user.namaLengkap || 'Petugas Rawat Inap');
      setCatatanOperan('');
      applyAutoNumbers(tglIso, targetZona, targetSif, false);
    }
    setModalOpen(true);
  };

  const liveSisaAkhir = Math.max(
    0,
    pasienAwal +
      pasienMasuk +
      pindahMasuk -
      (pulangHidup + pulangAps + dirujuk + meninggalKurang48 + meninggalLebih48 + pindahKeluar)
  );

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const tglIso = toValidIso(formTglDmy, todayIso);
    if (!canWriteRanapZone(user, formZona)) {
      onToast('Anda tidak memiliki izin mengisi sensus untuk zona terpilih.', 'error');
      return;
    }
    setSaving(true);
    try {
      const res = await apiFetch<{ ranap: RanapBootstrapBundle; message: string }>(
        '/api/ranap/sensus',
        {
          method: 'POST',
          body: JSON.stringify({
            tanggal: tglIso,
            kodeZona: formZona,
            sif: formSif,
            petugasPj: formPetugas,
            pasienAwal,
            pasienMasuk,
            pindahMasuk,
            pulangHidup,
            pulangAps,
            dirujuk,
            meninggalKurang48,
            meninggalLebih48,
            pindahKeluar,
            statusKonfirmasi,
            catatanOperan,
          }),
        }
      );
      onUpdated(res.ranap, res.message);
      setModalOpen(false);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Gagal menyimpan Sensus Shift.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleNumChange = (setter: (v: number) => void) => (raw: string) => {
    const n = Number(raw);
    setter(Number.isFinite(n) && n >= 0 ? Math.floor(n) : 0);
  };

  const focusZoneMeta = RANAP_ZONE_MAP[activeFocusZona];

  return (
    <div className="space-y-5">
      {/* Banner Shift Aktif */}
      <div className={`${CARD_CLS} p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4`}>
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2 text-xs text-[#55695E] dark:text-[#9BB2A5]">
            <span className="font-mono tabular-nums font-semibold text-[#0F1E17] dark:text-white">
              {formatDmy(matrix.todayIso)}
            </span>
            <span aria-hidden="true">·</span>
            <span>{formatShiftLabelWib(matrix.currentShift)}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums font-semibold text-[#15803D] dark:text-[#34D399]">
              Kepatuhan RS {matrix.totalCompliancePct}% ({matrix.totalFilled}/{matrix.totalExpected} shift)
            </span>
          </div>
          <h3 className="text-base font-bold text-[#0F1E17] dark:text-white">
            Sensus Harian Rawat Inap (SHRI) &amp; Matriks 3 Shift
          </h3>
          <p className="text-xs text-[#55695E] dark:text-[#9BB2A5]">
            Status shift berjalan di <strong className="text-[#0F1E17] dark:text-white">{focusZoneMeta.nama}</strong>:{' '}
            {matrix.currentShiftDone ? (
              <span className="font-semibold text-[#15803D] dark:text-[#34D399]">
                Sudah terkonfirmasi
              </span>
            ) : (
              <span className="font-semibold text-amber-700 dark:text-amber-300">
                Belum dilaporkan — segera isi saat operan shift
              </span>
            )}
          </p>
        </div>

        {canWriteAny && (
          <button
            type="button"
            onClick={() => openSensusModal(todayIso, assignedZone || activeFocusZona, matrix.currentShift)}
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-2xl bg-[#064E3B] hover:bg-[#053D2E] dark:bg-[#15803D] dark:hover:bg-[#166534] text-white text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer transition-colors"
          >
            <ClipboardCheck className="w-4 h-4" />
            Isi &amp; Konfirmasi Sensus Shift
          </button>
        )}
      </div>

      {/* Info Operan Bayi Rawat Gabung (Non-BOR Kemenkes) */}
      <div className="rounded-2xl bg-[#FDF2F8] dark:bg-[#2A101D] border border-[#FBCFE8] dark:border-[#5C1F3B] px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-2.5 text-[#831843] dark:text-[#FBCFE8]">
          <Baby className="w-4 h-4 text-[#BE185D] dark:text-[#F472B6] shrink-0" />
          <span>
            Info Operan Bayi Rawat Gabung (Non-BOR Kemenkes):{' '}
            <strong className="font-mono tabular-nums">{matrix.activeBayiFocusZona}</strong> bayi aktif di{' '}
            <strong>{focusZoneMeta.nama}</strong> · Total RS:{' '}
            <strong className="font-mono tabular-nums">{totalBayiAktif}</strong> bayi aktif (dicatat terpisah dari Pasien Sisa Akhir BOR dewasa).
          </span>
        </div>
        <span className="text-[11px] font-semibold text-[#9D174D] dark:text-[#F9A8D4] whitespace-nowrap">
          Non-BOR · Info Operan
        </span>
      </div>

      {/* Matriks Kepatuhan 5 Zona + Kalender */}
      <div className={`${CARD_CLS} p-5 space-y-5`}>
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-3">
          <div>
            <h4 className="text-sm font-bold text-[#0F1E17] dark:text-white">
              Matriks Kepatuhan Pelaporan 3 Shift · {focusZoneMeta.nama}
            </h4>
            <p className="text-xs text-[#55695E] dark:text-[#9BB2A5] mt-0.5">
              Klik sel merah &quot;Belum Lapor&quot; untuk melengkapi sensus shift terlewat, atau klik sel terisi untuk koreksi.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={activeFocusZona}
              disabled={zoneFilter !== 'ALL'}
              onChange={(e) => setFocusZona(e.target.value as RanapZoneCode)}
              aria-label="Pilih Zona Kalender Sensus"
              className="px-3 py-1.5 rounded-xl bg-[#F6FAF7] dark:bg-[#0B1410] border border-[#DCE5DF] dark:border-[#243B31] text-xs font-semibold text-[#0F1E17] dark:text-white disabled:opacity-60"
            >
              {RANAP_ZONES.map((z) => (
                <option key={z.kode} value={z.kode}>
                  {z.nama} ({z.lantai})
                </option>
              ))}
            </select>
            <select
              value={month}
              onChange={(e) => setMonth(Number(e.target.value))}
              aria-label="Pilih Bulan Sensus"
              className="px-3 py-1.5 rounded-xl bg-[#F6FAF7] dark:bg-[#0B1410] border border-[#DCE5DF] dark:border-[#243B31] text-xs font-semibold text-[#0F1E17] dark:text-white"
            >
              {MONTH_LABELS_ID.map((m, idx) => (
                <option key={m} value={idx + 1}>
                  {m}
                </option>
              ))}
            </select>
            <input
              type="number"
              value={year}
              onChange={(e) => setYear(Number(e.target.value) || initialYear)}
              aria-label="Tahun Sensus"
              className="w-20 px-3 py-1.5 rounded-xl bg-[#F6FAF7] dark:bg-[#0B1410] border border-[#DCE5DF] dark:border-[#243B31] text-xs font-mono tabular-nums font-semibold text-[#0F1E17] dark:text-white"
            />
          </div>
        </div>

        {/* 5 Kartu Kepatuhan Zona */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          {matrix.zoneCompliance.map((zc) => {
            const isSelected = zc.kodeZona === activeFocusZona;
            const toneBar =
              zc.pct >= 90
                ? 'bg-[#15803D]'
                : zc.pct >= 60
                ? 'bg-amber-500'
                : 'bg-rose-500';
            return (
              <button
                key={zc.kodeZona}
                type="button"
                onClick={() => {
                  if (zoneFilter === 'ALL') setFocusZona(zc.kodeZona);
                }}
                className={`text-left p-3.5 rounded-2xl border transition-colors cursor-pointer ${
                  isSelected
                    ? 'bg-[#F0F9F3] dark:bg-[#142A20] border-[#15803D]'
                    : 'bg-[#F6FAF7] dark:bg-[#0D1713] border-[#E6EEE9] dark:border-[#1E3129] hover:border-[#15803D]/50'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-bold text-[#0F1E17] dark:text-white truncate">
                    {zc.namaZona}
                  </span>
                  <span className="text-xs font-mono tabular-nums font-bold text-[#15803D] dark:text-[#34D399]">
                    {zc.pct}%
                  </span>
                </div>
                <div className="mt-2 h-1.5 rounded-full bg-[#DCE5DF] dark:bg-[#1E3129] overflow-hidden">
                  <div
                    className={`h-full rounded-full ${toneBar}`}
                    style={{ width: `${Math.min(100, zc.pct)}%` }}
                  />
                </div>
                <div className="mt-2 flex items-center justify-between text-[11px] text-[#55695E] dark:text-[#9BB2A5] font-mono tabular-nums">
                  <span>
                    {zc.filled}/{zc.expected} shift
                  </span>
                  <span>Bayi RG: {matrix.activeBayiPerZona[zc.kodeZona] || 0}</span>
                </div>
              </button>
            );
          })}
        </div>

        {/* Tabel Kalender Harian 3 Shift */}
        <div className="overflow-x-auto max-h-[460px] overflow-y-auto border border-[#DCE5DF] dark:border-[#1E3129] rounded-2xl">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#F6FAF7] dark:bg-[#0B1410] border-b border-[#DCE5DF] dark:border-[#1E3129] text-[#55695E] dark:text-[#9BB2A5] sticky top-0 z-10">
              <tr>
                <th className="py-3 px-4 font-bold whitespace-nowrap">Tanggal</th>
                <th className="py-3 px-4 font-bold whitespace-nowrap">SIF 1 (Pagi 07–14)</th>
                <th className="py-3 px-4 font-bold whitespace-nowrap">SIF 2 (Siang 14–21)</th>
                <th className="py-3 px-4 font-bold whitespace-nowrap">SIF 3 (Malam 21–07)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E6EEE9] dark:divide-[#1E3129]">
              {matrix.calendar.map((row) => {
                const isToday = row.tanggal === matrix.todayIso;
                return (
                  <tr
                    key={row.tanggal}
                    className={
                      isToday
                        ? 'bg-[#F0F9F3]/70 dark:bg-[#13291E]/60'
                        : 'hover:bg-[#F6FAF7]/60 dark:hover:bg-[#0D1713]/60'
                    }
                  >
                    <td className="py-2.5 px-4 whitespace-nowrap font-mono tabular-nums font-semibold text-[#0F1E17] dark:text-white">
                      {formatDmy(row.tanggal)}
                      {isToday && (
                        <span className="ml-2 font-sans text-[10px] font-bold text-[#15803D] dark:text-[#34D399]">
                          Hari Ini
                        </span>
                      )}
                    </td>
                    {SHIFTS_ORDER.map((sf) => {
                      const cell = row.shifts[sf];
                      if (cell.status === 'MENDATANG') {
                        return (
                          <td key={sf} className="py-2 px-4 text-[#94A3B8] dark:text-[#475569]">
                            <span className="inline-flex items-center gap-1 text-[11px]">
                              <Clock className="w-3 h-3" /> Mendatang
                            </span>
                          </td>
                        );
                      }
                      if (cell.status === 'BELUM_LAPOR') {
                        return (
                          <td key={sf} className="py-2 px-4">
                            <button
                              type="button"
                              disabled={!canWriteFocus}
                              onClick={() => openSensusModal(row.tanggal, activeFocusZona, sf)}
                              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-[11px] font-semibold transition-colors ${
                                canWriteFocus
                                  ? 'bg-rose-50 hover:bg-rose-100 dark:bg-rose-950/40 dark:hover:bg-rose-900/50 border-rose-200 dark:border-rose-800/60 text-rose-700 dark:text-rose-300 cursor-pointer'
                                  : 'bg-rose-50/60 dark:bg-rose-950/20 border-rose-200/60 dark:border-rose-900/40 text-rose-600/80 dark:text-rose-300/70 cursor-not-allowed'
                              }`}
                            >
                              <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                              Belum Lapor
                            </button>
                          </td>
                        );
                      }
                      const isNihil = cell.status === 'NIHIL_TERKONFIRMASI';
                      return (
                        <td key={sf} className="py-2 px-4">
                          <button
                            type="button"
                            onClick={() => {
                              if (canWriteFocus) {
                                openSensusModal(row.tanggal, activeFocusZona, sf, cell.record);
                              } else {
                                onToast(
                                  `${formatDmy(row.tanggal)} · ${sf} · Sisa ${cell.sisa} pasien · PJ: ${cell.petugas || '-'}${cell.catatan ? ` · Operan: ${cell.catatan}` : ''}`,
                                  'info'
                                );
                              }
                            }}
                            className={`text-left px-2.5 py-1.5 rounded-lg border text-[11px] transition-colors cursor-pointer ${
                              isNihil
                                ? 'bg-slate-50 hover:bg-slate-100 dark:bg-slate-800/60 dark:hover:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200'
                                : 'bg-[#ECFDF3] hover:bg-[#DCFCE7] dark:bg-[#132C20] dark:hover:bg-[#183828] border-[#BBF7D0] dark:border-[#1E4631] text-[#065F46] dark:text-[#6EE7B7]'
                            }`}
                          >
                            <div className="flex items-center gap-1.5 font-bold">
                              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                              <span className="font-mono tabular-nums">
                                {isNihil ? 'Nihil' : `Sisa ${cell.sisa ?? 0}`}
                              </span>
                            </div>
                            <div className="text-[10px] text-[#55695E] dark:text-[#9BB2A5] truncate max-w-[180px] mt-0.5">
                              {cell.petugas || 'Petugas'}
                              {cell.catatan ? ` · ${cell.catatan}` : ''}
                            </div>
                          </button>
                        </td>
                      );
                    })}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal Input & Konfirmasi Sensus Shift */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <form
            onSubmit={handleSubmit}
            className="bg-white dark:bg-[#111D18] border border-[#DCE5DF] dark:border-[#243B31] rounded-3xl w-full max-w-2xl max-h-[92vh] overflow-y-auto shadow-2xl"
          >
            <div className="sticky top-0 z-10 bg-white dark:bg-[#111D18] border-b border-[#E6EEE9] dark:border-[#1E3129] px-6 py-4 flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-[#0F1E17] dark:text-white">
                  Input &amp; Konfirmasi Sensus Shift (SHRI)
                </h3>
                <p className="text-xs text-[#55695E] dark:text-[#9BB2A5]">
                  Angka Pasien Sisa Akhir otomatis digunakan untuk perhitungan Hari Perawatan &amp; BOR.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                aria-label="Tutup modal sensus"
                className="w-9 h-9 rounded-xl border border-[#DCE5DF] dark:border-[#243B31] flex items-center justify-center text-[#55695E] hover:text-[#0F1E17] dark:hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className={LABEL_CLS}>Tanggal Sensus (dd/mm/yyyy)</label>
                  <IndoDateInput
                    required
                    value={formTglDmy}
                    onChange={setFormTglDmy}
                    className="!py-2 !px-3 !text-xs !bg-[#F6FAF7] dark:!bg-[#0B1410]"
                  />
                </div>
                <div>
                  <label className={LABEL_CLS}>Zona Keperawatan</label>
                  <select
                    value={formZona}
                    disabled={Boolean(assignedZone)}
                    onChange={(e) => setFormZona(e.target.value as RanapZoneCode)}
                    className={`${INPUT_CLS} disabled:opacity-70`}
                  >
                    {RANAP_ZONES.map((z) => (
                      <option key={z.kode} value={z.kode}>
                        {z.nama}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className={LABEL_CLS}>Shift Jaga</label>
                  <select
                    value={formSif}
                    onChange={(e) => setFormSif(e.target.value as ShiftCode)}
                    className={INPUT_CLS}
                  >
                    <option value="SIF 1">SIF 1 (Pagi 07–14)</option>
                    <option value="SIF 2">SIF 2 (Siang 14–21)</option>
                    <option value="SIF 3">SIF 3 (Malam 21–07)</option>
                  </select>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-2xl bg-[#F0F9F3] dark:bg-[#13291E] border border-[#C6E4D0] dark:border-[#1E4631]">
                <div className="text-xs text-[#064E3B] dark:text-[#A7F3D0]">
                  Tarik angka otomatis berdasarkan transaksi episode Rawat Inap pada tanggal &amp; shift terpilih.
                </div>
                <button
                  type="button"
                  onClick={() =>
                    applyAutoNumbers(toValidIso(formTglDmy, todayIso), formZona, formSif, true)
                  }
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-[#15803D] hover:bg-[#166534] text-white text-xs font-bold whitespace-nowrap cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  Tarik Angka Otomatis dari Transaksi
                </button>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                <div>
                  <label className={LABEL_CLS}>Pasien Awal Shift</label>
                  <input
                    type="number"
                    min={0}
                    value={pasienAwal}
                    onChange={(e) => handleNumChange(setPasienAwal)(e.target.value)}
                    className={`${INPUT_CLS} font-mono tabular-nums`}
                  />
                </div>
                <div>
                  <label className={LABEL_CLS}>Pasien Masuk Baru</label>
                  <input
                    type="number"
                    min={0}
                    value={pasienMasuk}
                    onChange={(e) => handleNumChange(setPasienMasuk)(e.target.value)}
                    className={`${INPUT_CLS} font-mono tabular-nums`}
                  />
                </div>
                <div>
                  <label className={LABEL_CLS}>Pindah Masuk (Zona Lain)</label>
                  <input
                    type="number"
                    min={0}
                    value={pindahMasuk}
                    onChange={(e) => handleNumChange(setPindahMasuk)(e.target.value)}
                    className={`${INPUT_CLS} font-mono tabular-nums`}
                  />
                </div>
                <div>
                  <label className={LABEL_CLS}>Pulang Hidup / Sembuh</label>
                  <input
                    type="number"
                    min={0}
                    value={pulangHidup}
                    onChange={(e) => handleNumChange(setPulangHidup)(e.target.value)}
                    className={`${INPUT_CLS} font-mono tabular-nums`}
                  />
                </div>
                <div>
                  <label className={LABEL_CLS}>Pulang Paksa (APS)</label>
                  <input
                    type="number"
                    min={0}
                    value={pulangAps}
                    onChange={(e) => handleNumChange(setPulangAps)(e.target.value)}
                    className={`${INPUT_CLS} font-mono tabular-nums`}
                  />
                </div>
                <div>
                  <label className={LABEL_CLS}>Dirujuk Eksternal</label>
                  <input
                    type="number"
                    min={0}
                    value={dirujuk}
                    onChange={(e) => handleNumChange(setDirujuk)(e.target.value)}
                    className={`${INPUT_CLS} font-mono tabular-nums`}
                  />
                </div>
                <div>
                  <label className={LABEL_CLS}>Meninggal &lt; 48 Jam</label>
                  <input
                    type="number"
                    min={0}
                    value={meninggalKurang48}
                    onChange={(e) => handleNumChange(setMeninggalKurang48)(e.target.value)}
                    className={`${INPUT_CLS} font-mono tabular-nums`}
                  />
                </div>
                <div>
                  <label className={LABEL_CLS}>Meninggal &gt;= 48 Jam</label>
                  <input
                    type="number"
                    min={0}
                    value={meninggalLebih48}
                    onChange={(e) => handleNumChange(setMeninggalLebih48)(e.target.value)}
                    className={`${INPUT_CLS} font-mono tabular-nums`}
                  />
                </div>
                <div>
                  <label className={LABEL_CLS}>Pindah Keluar (Zona/ICU)</label>
                  <input
                    type="number"
                    min={0}
                    value={pindahKeluar}
                    onChange={(e) => handleNumChange(setPindahKeluar)(e.target.value)}
                    className={`${INPUT_CLS} font-mono tabular-nums`}
                  />
                </div>
              </div>

              {/* Live Sisa Akhir */}
              <div className="p-4 rounded-2xl bg-[#F6FAF7] dark:bg-[#0B1410] border border-[#DCE5DF] dark:border-[#243B31] flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="text-[11px] font-semibold text-[#55695E] dark:text-[#9BB2A5]">
                    Pasien Sisa Akhir Shift (Otomatis)
                  </div>
                  <div className="text-[11px] text-[#55695E] dark:text-[#9BB2A5] mt-0.5">
                    Awal ({pasienAwal}) + Masuk ({pasienMasuk + pindahMasuk}) − Keluar (
                    {pulangHidup +
                      pulangAps +
                      dirujuk +
                      meninggalKurang48 +
                      meninggalLebih48 +
                      pindahKeluar}
                    )
                  </div>
                </div>
                <div className="text-3xl font-extrabold font-mono tabular-nums text-[#064E3B] dark:text-[#34D399]">
                  {liveSisaAkhir}
                  <span className="text-xs font-sans font-semibold text-[#55695E] dark:text-[#9BB2A5] ml-1.5">
                    pasien
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className={LABEL_CLS}>Status Konfirmasi Shift</label>
                  <select
                    value={statusKonfirmasi}
                    onChange={(e) =>
                      setStatusKonfirmasi(
                        e.target.value as RanapSensusShift['statusKonfirmasi']
                      )
                    }
                    className={INPUT_CLS}
                  >
                    <option value="Terkonfirmasi - Ada Pasien/Mutasi">
                      Terkonfirmasi - Ada Pasien/Mutasi
                    </option>
                    <option value="Nihil - Tidak Ada Mutasi">
                      Nihil - Tidak Ada Mutasi
                    </option>
                  </select>
                </div>
                <div>
                  <label className={LABEL_CLS}>Petugas Penanggung Jawab (PJ Shift)</label>
                  <input
                    required
                    value={formPetugas}
                    onChange={(e) => setFormPetugas(e.target.value)}
                    className={INPUT_CLS}
                  />
                </div>
              </div>

              <div>
                <label className={LABEL_CLS}>Catatan Operan Shift (Opsional)</label>
                <textarea
                  rows={2}
                  value={catatanOperan}
                  onChange={(e) => setCatatanOperan(e.target.value)}
                  placeholder="Contoh: 2 pasien rencana pulang besok pagi, 1 bed sedang pembersihan..."
                  className={INPUT_CLS}
                />
              </div>
            </div>

            <div className="sticky bottom-0 bg-white dark:bg-[#111D18] border-t border-[#E6EEE9] dark:border-[#1E3129] px-6 py-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="px-4 py-2 rounded-xl border border-[#DCE5DF] dark:border-[#243B31] text-xs font-semibold cursor-pointer"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-5 py-2 rounded-xl bg-[#064E3B] hover:bg-[#053D2E] dark:bg-[#15803D] dark:hover:bg-[#166534] text-white text-xs font-bold cursor-pointer disabled:opacity-60"
              >
                {saving ? 'Menyimpan...' : 'Simpan & Konfirmasi Sensus'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
