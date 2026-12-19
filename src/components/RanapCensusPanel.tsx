import { FormEvent, useEffect, useMemo, useState } from 'react';
import { Baby, RefreshCw, Check } from 'lucide-react';
import type {
  RanapBootstrapBundle,
  RanapZoneCode,
  ShiftCode,
} from '../shared/types';
import {
  computeSuggestedShiftCensus,
  getTodayWibIso,
  RANAP_ZONE_MAP,
  RANAP_ZONES,
} from '../shared/ranap';
import { detectActiveShift, formatDmy, normalizeIsoDate } from '../shared/dateUtils';
import { apiFetch } from '../lib/api';
import { IndoDateInput } from './IndoDateInput';

interface RanapCensusPanelProps {
  ranap: RanapBootstrapBundle;
  canWrite: boolean;
  assignedZone?: RanapZoneCode | null;
  defaultStaffName: string;
  onUpdated: (next: RanapBootstrapBundle, message: string) => void;
  onToast: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

const NUM_INPUT =
  'w-full px-3 py-2 rounded-xl bg-[#F6F9F7] dark:bg-[#0D1713] border border-[#DCE5DF] dark:border-[#243B31] text-sm font-mono tabular-nums text-right text-[#0F1E17] dark:text-white focus:outline-none focus:border-[#15803D]';

export function RanapCensusPanel({
  ranap,
  canWrite,
  assignedZone = null,
  defaultStaffName,
  onUpdated,
  onToast,
}: RanapCensusPanelProps) {
  const [tanggalDmy, setTanggalDmy] = useState(formatDmy(getTodayWibIso()));
  const [kodeZona, setKodeZona] = useState<RanapZoneCode>(assignedZone || 'Z01');
  const [sif, setSif] = useState<ShiftCode>(detectActiveShift());
  const [matrixMonth, setMatrixMonth] = useState(getTodayWibIso().slice(0, 7));

  useEffect(() => {
    if (assignedZone) setKodeZona(assignedZone);
  }, [assignedZone]);

  const tanggalIso = /^\d{2}\/\d{2}\/\d{4}$/.test(tanggalDmy) ? normalizeIsoDate(tanggalDmy) : getTodayWibIso();
  const activeZone = assignedZone || kodeZona;
  const activeBayiZone = useMemo(
    () => (ranap.bayiRawatGabung || []).filter((b) => b.kodeZona === activeZone && b.statusBayi === 'RAWAT_GABUNG'),
    [ranap.bayiRawatGabung, activeZone]
  );

  const [pasienAwal, setPasienAwal] = useState(0);
  const [pasienMasuk, setPasienMasuk] = useState(0);
  const [pindahMasuk, setPindahMasuk] = useState(0);
  const [pulangHidup, setPulangHidup] = useState(0);
  const [pulangAps, setPulangAps] = useState(0);
  const [dirujuk, setDirujuk] = useState(0);
  const [meninggalKurang48, setMeninggalKurang48] = useState(0);
  const [meninggalLebih48, setMeninggalLebih48] = useState(0);
  const [pindahKeluar, setPindahKeluar] = useState(0);
  const [nihilMutasi, setNihilMutasi] = useState(false);
  const [catatanOperan, setCatatanOperan] = useState('');
  const [saving, setSaving] = useState(false);

  const sisaAkhir = Math.max(
    0,
    pasienAwal +
      pasienMasuk +
      pindahMasuk -
      (pulangHidup + pulangAps + dirujuk + meninggalKurang48 + meninggalLebih48 + pindahKeluar)
  );

  const pullAuto = (t = tanggalIso, z = activeZone, s = sif) => {
    const sug = computeSuggestedShiftCensus(ranap.episodes, t, z, s);
    setPasienAwal(sug.pasienAwal);
    setPasienMasuk(sug.pasienMasuk);
    setPindahMasuk(sug.pindahMasuk);
    setPulangHidup(sug.pulangHidup);
    setPulangAps(sug.pulangAps);
    setDirujuk(sug.dirujuk);
    setMeninggalKurang48(sug.meninggalKurang48);
    setMeninggalLebih48(sug.meninggalLebih48);
    setPindahKeluar(sug.pindahKeluar);
    const totalMutasi =
      sug.pasienMasuk + sug.pindahMasuk + sug.pulangHidup + sug.pulangAps + sug.dirujuk + sug.meninggalKurang48 + sug.meninggalLebih48 + sug.pindahKeluar;
    setNihilMutasi(totalMutasi === 0);
    onToast(`Angka sensus otomatis ditarik untuk ${z} ${s}.`, 'info');
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await apiFetch<{ ranap: RanapBootstrapBundle; message: string }>('/api/ranap/census', {
        method: 'POST',
        body: JSON.stringify({
          tanggal: tanggalIso,
          kodeZona: activeZone,
          sif,
          petugasPj: defaultStaffName,
          pasienAwal,
          pasienMasuk,
          pindahMasuk,
          pulangHidup,
          pulangAps,
          dirujuk,
          meninggalKurang48,
          meninggalLebih48,
          pindahKeluar,
          pasienSisaAkhir: sisaAkhir,
          nihilMutasi,
          catatanOperan,
        }),
      });
      onUpdated(res.ranap, res.message);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Gagal menyimpan sensus shift.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const daysInMonth = useMemo(() => {
    const [y, m] = matrixMonth.split('-').map(Number);
    if (!y || !m) return [];
    const total = new Date(Date.UTC(y, m, 0)).getUTCDate();
    return Array.from({ length: total }, (_, i) => `${matrixMonth}-${String(i + 1).padStart(2, '0')}`);
  }, [matrixMonth]);

  const censusLookup = useMemo(() => {
    const map = new Map<string, { confirmed: number; nihil: number }>();
    for (const c of ranap.census) {
      if (c.periodeBulan !== matrixMonth) continue;
      const key = `${c.tanggal}|${c.kodeZona}`;
      const prev = map.get(key) || { confirmed: 0, nihil: 0 };
      prev.confirmed += 1;
      if (c.nihilMutasi) prev.nihil += 1;
      map.set(key, prev);
    }
    return map;
  }, [ranap.census, matrixMonth]);

  const totalConfirmedMonth = ranap.census.filter((c) => c.periodeBulan === matrixMonth).length;

  return (
    <div className="space-y-6">
      {/* Input / Konfirmasi Sensus Shift */}
      <form
        onSubmit={handleSubmit}
        className="bg-white dark:bg-[#111D18] border border-[#DCE5DF] dark:border-[#243B31] rounded-3xl p-5 space-y-5"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-bold text-[#0F1E17] dark:text-white">
              Konfirmasi Sensus Harian 3 Shift
            </h3>
            <p className="text-xs text-[#55695E] dark:text-[#9BB2A5]">
              Tarik angka otomatis dari transaksi pasien lalu verifikasi operan shift
            </p>
          </div>
          <button
            type="button"
            onClick={() => pullAuto()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-2xl bg-[#E8F5EC] dark:bg-[#163125] hover:bg-[#D5ECDC] text-[#064E3B] dark:text-[#34D399] text-xs font-bold cursor-pointer whitespace-nowrap shrink-0"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Tarik Angka Otomatis
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className="block text-[11px] font-semibold text-[#55695E] dark:text-[#9BB2A5] mb-1">Tanggal (dd/mm/yyyy)</label>
            <IndoDateInput
              value={tanggalDmy}
              onChange={setTanggalDmy}
              className="!py-2 !px-3 !text-xs !bg-[#F6F9F7] dark:!bg-[#0D1713]"
            />
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-[#55695E] dark:text-[#9BB2A5] mb-1">Zona Rawat Inap</label>
            <select
              value={assignedZone || kodeZona}
              disabled={Boolean(assignedZone)}
              onChange={(e) => setKodeZona(e.target.value as RanapZoneCode)}
              className="w-full px-3 py-2 rounded-xl bg-[#F6F9F7] dark:bg-[#0D1713] border border-[#DCE5DF] dark:border-[#243B31] text-xs text-[#0F1E17] dark:text-white disabled:opacity-75"
            >
              {RANAP_ZONES.map((z) => (
                <option key={z.kode} value={z.kode}>
                  {z.kode} · {z.nama} ({z.totalBed} bed)
                </option>
              ))}
            </select>
            {assignedZone && (
              <p className="mt-1 text-[10px] text-[#55695E] dark:text-[#9BB2A5]">
                Input sensus terkunci pada <strong className="text-[#0F1E17] dark:text-white">{RANAP_ZONE_MAP[assignedZone].nama}</strong>. Matriks bulanan tetap dapat dipantau lintas zona.
              </p>
            )}
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-[#55695E] dark:text-[#9BB2A5] mb-1">Shift Jaga</label>
            <select
              value={sif}
              onChange={(e) => setSif(e.target.value as ShiftCode)}
              className="w-full px-3 py-2 rounded-xl bg-[#F6F9F7] dark:bg-[#0D1713] border border-[#DCE5DF] dark:border-[#243B31] text-xs text-[#0F1E17] dark:text-white"
            >
              <option value="SIF 1">SIF 1 (07:00–14:00 WIB)</option>
              <option value="SIF 2">SIF 2 (14:00–21:00 WIB)</option>
              <option value="SIF 3">SIF 3 (21:00–07:00 WIB)</option>
            </select>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
          {[
            ['Pasien Awal', pasienAwal, setPasienAwal],
            ['Masuk Baru', pasienMasuk, setPasienMasuk],
            ['Pindah Masuk', pindahMasuk, setPindahMasuk],
            ['Pulang Hidup', pulangHidup, setPulangHidup],
            ['Pulang APS', pulangAps, setPulangAps],
            ['Dirujuk', dirujuk, setDirujuk],
            ['Mati < 48 Jam', meninggalKurang48, setMeninggalKurang48],
            ['Mati >= 48 Jam', meninggalLebih48, setMeninggalLebih48],
            ['Pindah Keluar', pindahKeluar, setPindahKeluar],
          ].map(([label, val, setter]) => (
            <div key={label as string}>
              <label className="block text-[11px] font-semibold text-[#55695E] dark:text-[#9BB2A5] mb-1">
                {label as string}
              </label>
              <input
                type="number"
                min={0}
                value={val as number}
                onChange={(e) => (setter as (n: number) => void)(Math.max(0, Number(e.target.value) || 0))}
                className={NUM_INPUT}
              />
            </div>
          ))}
          <div>
            <label className="block text-[11px] font-semibold text-[#15803D] dark:text-[#34D399] mb-1">
              Sisa Akhir (Otomatis)
            </label>
            <div className="w-full px-3 py-2 rounded-xl bg-[#E8F5EC] dark:bg-[#163125] border border-[#C6E4D0] dark:border-[#244A39] text-sm font-bold font-mono tabular-nums text-right text-[#064E3B] dark:text-[#34D399]">
              {sisaAkhir}
            </div>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
          <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#0F1E17] dark:text-white cursor-pointer">
            <input
              type="checkbox"
              checked={nihilMutasi}
              onChange={(e) => setNihilMutasi(e.target.checked)}
              className="w-4 h-4 accent-[#15803D] cursor-pointer"
            />
            <span>Nihil Mutasi (tidak ada pasien masuk/keluar pada shift ini)</span>
          </label>
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-[#FDF2F8] dark:bg-[#3B1225] border border-[#FBCFE8] dark:border-[#6B2142] text-[11px] text-[#9D174D] dark:text-[#FBCFE8]">
            <Baby className="w-3.5 h-3.5 text-[#BE185D] dark:text-[#F472B6] shrink-0" />
            <span>
              Bayi Rawat Gabung Aktif di {RANAP_ZONE_MAP[activeZone].nama}:{' '}
              <strong className="font-mono tabular-nums">{activeBayiZone.length}</strong>{' '}
              <span className="opacity-80">(Non-BOR Kemenkes · tidak menambah Sisa Akhir)</span>
            </span>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
          <input
            value={catatanOperan}
            onChange={(e) => setCatatanOperan(e.target.value)}
            placeholder="Catatan operan shift (kondisi kritis, persiapan operasi, rencana pulang besok)..."
            className="flex-1 px-3.5 py-2 rounded-xl bg-[#F6F9F7] dark:bg-[#0D1713] border border-[#DCE5DF] dark:border-[#243B31] text-xs text-[#0F1E17] dark:text-white"
          />
          {canWrite && (
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center justify-center gap-1.5 px-5 py-2.5 rounded-2xl bg-[#064E3B] hover:bg-[#053D2E] dark:bg-[#15803D] dark:hover:bg-[#166534] text-white text-xs font-bold cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-60"
            >
              <Check className="w-4 h-4" />
              {saving ? 'Menyimpan...' : 'Konfirmasi Sensus'}
            </button>
          )}
        </div>
      </form>

      {/* Matriks Kepatuhan Bulanan */}
      <div className="bg-white dark:bg-[#111D18] border border-[#DCE5DF] dark:border-[#243B31] rounded-3xl p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-bold text-[#0F1E17] dark:text-white">
              Matriks Kepatuhan Sensus Bulanan
            </h3>
            <p className="text-xs text-[#55695E] dark:text-[#9BB2A5]">
              {totalConfirmedMonth} shift terkonfirmasi pada bulan {matrixMonth} · Angka sel menunjukkan jumlah shift selesai (maks 3)
            </p>
          </div>
          <input
            type="month"
            value={matrixMonth}
            onChange={(e) => setMatrixMonth(e.target.value)}
            className="px-3 py-2 rounded-xl bg-[#F6F9F7] dark:bg-[#0D1713] border border-[#DCE5DF] dark:border-[#243B31] text-xs font-mono text-[#0F1E17] dark:text-white"
          />
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-[#DCE5DF] dark:border-[#243B31] text-[10px] font-bold text-[#55695E] dark:text-[#9BB2A5]">
                <th className="py-2 pr-3 sticky left-0 bg-white dark:bg-[#111D18]">Zona</th>
                {daysInMonth.map((d) => (
                  <th key={d} className="py-2 px-1 text-center font-mono">
                    {d.slice(8, 10)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EEF3F0] dark:divide-[#1D2F27]">
              {RANAP_ZONES.map((z) => (
                <tr key={z.kode}>
                  <td className="py-2 pr-3 font-semibold text-[#0F1E17] dark:text-white whitespace-nowrap sticky left-0 bg-white dark:bg-[#111D18]">
                    {z.nama}
                  </td>
                  {daysInMonth.map((d) => {
                    const cell = censusLookup.get(`${d}|${z.kode}`);
                    const count = cell?.confirmed || 0;
                    const cls =
                      count >= 3
                        ? 'bg-[#15803D] text-white'
                        : count > 0
                          ? 'bg-amber-100 dark:bg-amber-900/40 text-amber-800 dark:text-amber-300'
                          : 'bg-[#F3F6F4] dark:bg-[#0D1713] text-[#9BB2A5] dark:text-[#445C51]';
                    return (
                      <td key={d} className="py-1.5 px-0.5 text-center">
                        <span
                          title={`${z.nama} · ${d}: ${count}/3 shift`}
                          className={`inline-flex w-5 h-5 items-center justify-center rounded-md font-mono text-[10px] font-bold ${cls}`}
                        >
                          {count || '·'}
                        </span>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Riwayat Terakhir */}
      <div className="bg-white dark:bg-[#111D18] border border-[#DCE5DF] dark:border-[#243B31] rounded-3xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-[#E6EEE9] dark:border-[#1E3129]">
          <h4 className="text-sm font-bold text-[#0F1E17] dark:text-white">Riwayat Sensus Shift Terbaru</h4>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-[#DCE5DF] dark:border-[#243B31] text-[11px] font-bold text-[#55695E] dark:text-[#9BB2A5]">
                <th className="py-2.5 px-4">Tanggal · Shift</th>
                <th className="py-2.5 px-4">Zona</th>
                <th className="py-2.5 px-3 text-right">Awal</th>
                <th className="py-2.5 px-3 text-right">Masuk</th>
                <th className="py-2.5 px-3 text-right">Keluar</th>
                <th className="py-2.5 px-3 text-right">Sisa</th>
                <th className="py-2.5 px-4">Catatan Operan</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EEF3F0] dark:divide-[#1D2F27]">
              {ranap.census.slice(0, 15).map((c) => (
                <tr key={c.id} className="hover:bg-[#F7FAF8] dark:hover:bg-[#15241D]">
                  <td className="py-2.5 px-4 font-mono whitespace-nowrap">
                    {formatDmy(c.tanggal)} · {c.sif}
                  </td>
                  <td className="py-2.5 px-4 font-semibold text-[#0F1E17] dark:text-white whitespace-nowrap">{c.namaZona}</td>
                  <td className="py-2.5 px-3 text-right font-mono tabular-nums">{c.pasienAwal}</td>
                  <td className="py-2.5 px-3 text-right font-mono tabular-nums text-[#15803D] dark:text-[#34D399]">
                    +{c.pasienMasuk + c.pindahMasuk}
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono tabular-nums text-amber-700 dark:text-amber-300">
                    -{c.pulangHidup + c.pulangAps + c.dirujuk + c.meninggalKurang48 + c.meninggalLebih48 + c.pindahKeluar}
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono tabular-nums font-bold">{c.pasienSisaAkhir}</td>
                  <td className="py-2.5 px-4 text-[#55695E] dark:text-[#9BB2A5] max-w-xs truncate">
                    {c.nihilMutasi ? 'Nihil Mutasi · ' : ''}{c.catatanOperan || '—'}
                  </td>
                </tr>
              ))}
              {ranap.census.length === 0 && (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-[#55695E] dark:text-[#9BB2A5]">
                    Belum ada sensus shift yang dikonfirmasi.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
