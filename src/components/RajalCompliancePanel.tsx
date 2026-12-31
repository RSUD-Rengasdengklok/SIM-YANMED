import { FormEvent, useMemo, useState } from 'react';
import { CheckCircle2, ClipboardCheck, Pencil, Plus, Trash2 } from 'lucide-react';
import type {
  RajalAnalyticsResult,
  RajalJamBuka,
  RajalPoli,
  RajalSensus,
  RajalSkpKendalaLog,
  RajalSkpLogCategory,
  RajalVisit,
} from '../shared/types';
import { computeRajalAutoSensusPreview, getWibToday, RAJAL_SKP_ITEMS } from '../shared/rajal';
import { formatDmy } from '../shared/dateUtils';
import { apiFetch } from '../lib/api';

const INPUT_CLS =
  'px-3 py-2 rounded-xl bg-[#F3F6F4] dark:bg-[#0B1410] border border-[#DCE5DF] dark:border-[#243B31] text-xs text-[#0F1E17] dark:text-white focus:outline-none focus:border-[#15803D]';

function fmtPct(v: number | null): string {
  return v === null ? '-' : `${v.toFixed(1)}%`;
}

export function RajalCompliancePanel({
  analytics,
  polis,
  logs,
  visits = [],
  jamBuka = [],
  sensus = [],
  canEdit,
  canDelete,
  onAddLog,
  onEditLog,
  onDeleteLog,
  onRefresh,
  onToast,
}: {
  analytics: RajalAnalyticsResult;
  polis: RajalPoli[];
  logs: RajalSkpKendalaLog[];
  visits?: RajalVisit[];
  jamBuka?: RajalJamBuka[];
  sensus?: RajalSensus[];
  canEdit: boolean;
  canDelete: boolean;
  onAddLog: () => void;
  onEditLog: (item: RajalSkpKendalaLog) => void;
  onDeleteLog: (item: RajalSkpKendalaLog) => void;
  onRefresh: () => void;
  onToast: (msg: string, type?: 'success' | 'error' | 'info') => void;
}) {
  const clinPolis = useMemo(() => polis.filter((p) => p.isKlinis && p.statusAktif), [polis]);
  const [sensusDate, setSensusDate] = useState(getWibToday());
  const [sensusPoli, setSensusPoli] = useState(clinPolis[0]?.kodePoli || 'POLI-PD');
  const [sensusCatatan, setSensusCatatan] = useState('');
  const [closing, setClosing] = useState(false);

  const [catFilter, setCatFilter] = useState<'ALL' | RajalSkpLogCategory>('ALL');

  const autoSensus = useMemo(
    () => computeRajalAutoSensusPreview(visits, jamBuka, sensus, sensusDate, sensusPoli),
    [visits, jamBuka, sensus, sensusDate, sensusPoli]
  );

  const filteredLogs = useMemo(() => {
    return logs.filter((l) => {
      if (catFilter !== 'ALL' && l.kategori !== catFilter) return false;
      if (l.kategori === 'LAPORAN') return catFilter === 'LAPORAN';
      return true;
    });
  }, [logs, catFilter]);

  const handleCloseSensus = async (e: FormEvent) => {
    e.preventDefault();
    if (!sensusPoli || !sensusDate) return;
    setClosing(true);
    try {
      await apiFetch('/api/rajal/sensus/close', {
        method: 'POST',
        body: JSON.stringify({
          tanggal: sensusDate,
          kodePoli: sensusPoli,
          catatan: sensusCatatan.trim(),
        }),
      });
      setSensusCatatan('');
      onToast(`Sensus harian ${sensusPoli} tanggal ${formatDmy(sensusDate)} berhasil ditutup.`, 'success');
      onRefresh();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Gagal menutup sensus harian.', 'error');
    } finally {
      setClosing(false);
    }
  };

  const handleMarkDone = async (log: RajalSkpKendalaLog) => {
    try {
      await apiFetch(`/api/rajal/logs/${encodeURIComponent(log.id)}`, {
        method: 'PUT',
        body: JSON.stringify({ status: 'Selesai' }),
      });
      onToast('Status log diperbarui menjadi Selesai.', 'success');
      onRefresh();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Gagal memperbarui status.', 'error');
    }
  };

  const poliShort = (kode: string) => {
    if (kode === 'ALL') return 'Semua Poli';
    const found = polis.find((p) => p.kodePoli === kode);
    return found ? found.namaPoli.replace('Poliklinik ', '') : kode;
  };

  const dayList = analytics.dailyCompliance[0]?.days ?? [];
  const ikmStatus =
    analytics.ikmAvg === null
      ? { label: 'TDD', cls: 'text-[#55695E] dark:text-[#9BB2A5]' }
      : analytics.ikmAvg >= 76.61
        ? { label: 'TERCAPAI', cls: 'text-[#15803D] dark:text-emerald-400' }
        : { label: 'EVALUASI', cls: 'text-rose-600 dark:text-rose-400' };

  return (
    <div className="space-y-5">
      {/* Tutup Poli / Sensus Harian Panel */}
      {canEdit && (
        <form
          onSubmit={handleCloseSensus}
          className="rounded-2xl bg-white dark:bg-[#111D18] border border-[#DCE5DF] dark:border-[#243B31] p-4 space-y-3"
        >
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-[#0F1E17] dark:text-white flex items-center gap-2">
                <ClipboardCheck className="w-4 h-4 text-[#15803D] dark:text-emerald-400" />
                Tutup Poli / Konfirmasi Sensus Harian
              </h3>
              <p className="text-[11px] text-[#55695E] dark:text-[#9BB2A5]">
                Ideal ditutup maksimal pukul 14:00 WIB untuk memenuhi kepatuhan harian dan menonaktifkan pengingat.
              </p>
            </div>
            <span className="text-[11px] font-mono tabular-nums text-[#55695E] dark:text-[#9BB2A5]">
              Tgl Indonesia: {formatDmy(sensusDate)}
            </span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-12 gap-2.5">
            <input
              type="date"
              value={sensusDate}
              onChange={(e) => setSensusDate(e.target.value)}
              className={`${INPUT_CLS} md:col-span-2`}
              aria-label="Tanggal sensus"
              required
            />
            <select
              value={sensusPoli}
              onChange={(e) => setSensusPoli(e.target.value)}
              className={`${INPUT_CLS} md:col-span-3`}
              aria-label="Pilih poliklinik"
              required
            >
              {clinPolis.map((p) => (
                <option key={p.kodePoli} value={p.kodePoli}>
                  {p.namaPoli.replace('Poliklinik ', '')}
                </option>
              ))}
            </select>
            <input
              type="text"
              value={sensusCatatan}
              onChange={(e) => setSensusCatatan(e.target.value)}
              placeholder="Catatan penutupan (opsional, mis. semua pasien selesai)"
              className={`${INPUT_CLS} md:col-span-5`}
            />
            <button
              type="submit"
              disabled={closing}
              className="md:col-span-2 px-4 py-2 rounded-xl bg-[#15803D] hover:bg-[#166534] disabled:opacity-60 text-white text-xs font-bold cursor-pointer whitespace-nowrap"
            >
              {closing ? 'Menyimpan...' : autoSensus.sensusClosed ? 'Perbarui Sensus' : 'Tutup Poli'}
            </button>
          </div>

          {/* Pratinjau Angka Otomatis (Tarik Angka Otomatis) */}
          <div className="pt-2.5 border-t border-[#E6EEE9] dark:border-[#1E3129] flex flex-wrap items-center justify-between gap-x-5 gap-y-1.5 text-[11px] text-[#55695E] dark:text-[#9BB2A5]">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 font-mono tabular-nums">
              <span className="font-sans font-semibold text-[#0F1E17] dark:text-white">
                Pratinjau Otomatis:
              </span>
              <span>
                Kunj. <strong className="text-[#0F1E17] dark:text-white">{autoSensus.totalKunjungan}</strong>{' '}
                (B {autoSensus.pasienBaru} / L {autoSensus.pasienLama})
              </span>
              <span aria-hidden="true">·</span>
              <span>
                WTRJ ≤60m{' '}
                <strong className={autoSensus.wtrjPercent === null ? '' : autoSensus.wtrjPercent >= 80 ? 'text-[#15803D] dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}>
                  {fmtPct(autoSensus.wtrjPercent)}
                </strong>
                {autoSensus.avgWtrjMenit !== null ? ` (rata ${autoSensus.avgWtrjMenit}m)` : ''}
              </span>
              <span aria-hidden="true">·</span>
              <span>
                RME 24J <strong className="text-[#0F1E17] dark:text-white">{autoSensus.rmeLengkap}</strong>
              </span>
              <span aria-hidden="true">·</span>
              <span>
                Penunjang <strong className="text-[#0F1E17] dark:text-white">{autoSensus.penunjangOrder}</strong>
              </span>
              {autoSensus.batal > 0 && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>
                    Batal <strong className="text-rose-600 dark:text-rose-400">{autoSensus.batal}</strong>
                  </span>
                </>
              )}
            </div>
            <div className="flex items-center gap-2 font-sans">
              <span>
                Jam Buka:{' '}
                <strong className={autoSensus.jamBukaStatus === 'Belum Input' ? 'text-amber-600 dark:text-amber-400' : 'text-[#0F1E17] dark:text-white'}>
                  {autoSensus.jamBukaStatus}
                  {autoSensus.jamAktual ? ` (${autoSensus.jamAktual})` : ''}
                </strong>
              </span>
              <span aria-hidden="true">·</span>
              <span className={autoSensus.sensusClosed ? 'font-bold text-[#15803D] dark:text-emerald-400' : 'text-amber-600 dark:text-amber-400 font-semibold'}>
                {autoSensus.sensusClosed ? 'Sudah Ditutup' : 'Belum Ditutup'}
              </span>
            </div>
          </div>
        </form>
      )}

      {/* 31-Day Compliance Matrix */}
      <div className="rounded-2xl bg-white dark:bg-[#111D18] border border-[#DCE5DF] dark:border-[#243B31] overflow-hidden">
        <div className="px-4 py-3 border-b border-[#E6EEE9] dark:border-[#1E3129] flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold text-[#0F1E17] dark:text-white">
              Matriks Kepatuhan Input Harian (31 Hari)
            </h3>
            <p className="text-[11px] text-[#55695E] dark:text-[#9BB2A5]">
              Hijau = Lengkap (Jam Buka + Tutup Sensus) · Kuning = Parsial · Abu = Belum Input · Tanggal mendatang &amp; akhir pekan tidak dihitung penalti
            </p>
          </div>
          <div className="flex items-center gap-3 text-[11px] text-[#55695E] dark:text-[#9BB2A5]">
            <span className="inline-flex items-center gap-1">
              <span className="w-2.5 h-2.5 rounded-xs bg-[#15803D]" /> Lengkap
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="w-2.5 h-2.5 rounded-xs bg-amber-400" /> Parsial
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="w-2.5 h-2.5 rounded-xs bg-[#E2E8F0] dark:bg-[#243B31]" /> Belum
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="w-2.5 h-2.5 rounded-xs border border-dashed border-[#CBD5E1] dark:border-[#334E42]" /> Mendatang
            </span>
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-[11px]">
            <thead>
              <tr className="bg-[#F3F6F4] dark:bg-[#0D1813] text-[#55695E] dark:text-[#9BB2A5]">
                <th className="px-3 py-2 text-left font-semibold sticky left-0 bg-[#F3F6F4] dark:bg-[#0D1813] z-10 min-w-[140px]">
                  Poliklinik
                </th>
                {dayList.map((d) => (
                  <th key={d.day} className="px-1 py-2 text-center font-mono font-semibold w-6">
                    {d.day}
                  </th>
                ))}
                <th className="px-3 py-2 text-right font-semibold whitespace-nowrap">Kepatuhan</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EBF2EE] dark:divide-[#1D2F27]">
              {analytics.dailyCompliance.map((row) => (
                <tr key={row.kodePoli}>
                  <td className="px-3 py-2 font-semibold text-[#0F1E17] dark:text-white sticky left-0 bg-white dark:bg-[#111D18] z-10 whitespace-nowrap">
                    {row.namaPoli}
                  </td>
                  {row.days.map((cell) => {
                    const cls =
                      cell.status === 'LENGKAP'
                        ? 'bg-[#15803D] text-white'
                        : cell.status === 'PARSIAL'
                          ? 'bg-amber-400 text-[#0F1E17]'
                          : cell.status === 'LIBUR'
                            ? 'bg-transparent text-[#94A3B8]'
                            : cell.status === 'MENDATANG'
                              ? 'border border-dashed border-[#CBD5E1] dark:border-[#334E42] text-transparent'
                              : 'bg-[#E2E8F0] dark:bg-[#243B31] text-transparent';
                    return (
                      <td key={cell.day} className="px-0.5 py-1.5 text-center">
                        <span
                          title={`${row.namaPoli} · ${formatDmy(cell.dateStr)} · ${cell.status} (${cell.visitCount} kunj.)`}
                          className={`inline-flex items-center justify-center w-4 h-4 rounded-xs text-[9px] font-mono ${cls}`}
                        >
                          {cell.status === 'LIBUR' ? '·' : cell.status === 'LENGKAP' ? '✓' : ''}
                        </span>
                      </td>
                    );
                  })}
                  <td className="px-3 py-2 text-right font-mono tabular-nums font-bold text-[#0F1E17] dark:text-white whitespace-nowrap">
                    {row.totalWorkDays > 0 ? `${row.compliancePercent.toFixed(0)}%` : '-'}
                    <span className="text-[10px] font-normal text-[#55695E] dark:text-[#9BB2A5] ml-1">
                      ({row.closedDays}/{row.totalWorkDays})
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* SKP 1-6 & IKM Summary */}
      <div className="grid grid-cols-2 md:grid-cols-4 xl:grid-cols-7 gap-3">
        {analytics.skpSummary.map((s) => {
          const target = RAJAL_SKP_ITEMS.find((i) => i.code === s.subKategori)?.target ?? 100;
          const ok = s.percent !== null && s.percent >= target;
          return (
            <div
              key={s.subKategori}
              className="rounded-2xl bg-white dark:bg-[#111D18] border border-[#DCE5DF] dark:border-[#243B31] p-3"
            >
              <div className="flex items-center justify-between gap-1 text-[11px] font-bold text-[#55695E] dark:text-[#9BB2A5]">
                <span>{s.subKategori}</span>
                <span className="font-mono text-[10px]">≥{target}%</span>
              </div>
              <div
                className={`text-xl font-extrabold font-mono tabular-nums mt-1 ${
                  s.percent === null
                    ? 'text-[#55695E] dark:text-[#9BB2A5]'
                    : ok
                      ? 'text-[#15803D] dark:text-emerald-400'
                      : 'text-amber-600 dark:text-amber-400'
                }`}
              >
                {fmtPct(s.percent)}
              </div>
              <div className="text-[10px] text-[#55695E] dark:text-[#9BB2A5] mt-0.5 leading-snug line-clamp-2">
                {s.label}
              </div>
            </div>
          );
        })}
        <div className="rounded-2xl bg-[#ECFDF5] dark:bg-[#0E2B20] border border-[#BBF7D0] dark:border-[#1E4D3A] p-3">
          <div className="flex items-center justify-between gap-1 text-[11px] font-bold text-[#065F46] dark:text-emerald-300">
            <span>Indeks IKM</span>
            <span className={`font-sans text-[10px] font-bold ${ikmStatus.cls}`}>{ikmStatus.label}</span>
          </div>
          <div className="text-xl font-extrabold font-mono tabular-nums mt-1 text-[#064E3B] dark:text-white">
            {analytics.ikmAvg === null ? '-' : analytics.ikmAvg.toFixed(2)}
          </div>
          <div className="text-[10px] text-[#047857] dark:text-emerald-300/80 mt-0.5">
            Target SPM ≥76,61
          </div>
        </div>
      </div>

      {/* CRUD Log SKP / IKM / SDM / Kendala RTL */}
      <div className="rounded-2xl bg-white dark:bg-[#111D18] border border-[#DCE5DF] dark:border-[#243B31] overflow-hidden">
        <div className="px-4 py-3 border-b border-[#E6EEE9] dark:border-[#1E3129] flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold text-[#0F1E17] dark:text-white">
              Log 6 SKP, IKM, SDM &amp; Kendala RTL / PDSA
            </h3>
            <p className="text-[11px] text-[#55695E] dark:text-[#9BB2A5]">
              Dokumentasi tindak lanjut mutu dan kendala operasional harian
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={catFilter}
              onChange={(e) => setCatFilter(e.target.value as 'ALL' | RajalSkpLogCategory)}
              className={INPUT_CLS}
              aria-label="Filter kategori log"
            >
              <option value="ALL">Semua (Non-Laporan)</option>
              <option value="SKP">6 SKP</option>
              <option value="IKM">IKM Kepuasan</option>
              <option value="SDM">SDM &amp; Jadwal</option>
              <option value="KENDALA">Kendala &amp; RTL</option>
              <option value="LAPORAN">Riwayat Laporan</option>
            </select>
            {canEdit && (
              <button
                type="button"
                onClick={onAddLog}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#15803D] hover:bg-[#166534] text-white text-xs font-bold cursor-pointer whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5" />
                Tambah Log
              </button>
            )}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="bg-[#F3F6F4] dark:bg-[#0D1813] text-[#55695E] dark:text-[#9BB2A5] text-left">
                <th className="px-3 py-2.5 font-semibold">Tanggal</th>
                <th className="px-3 py-2.5 font-semibold">Kategori</th>
                <th className="px-3 py-2.5 font-semibold">Poliklinik</th>
                <th className="px-3 py-2.5 font-semibold">Judul &amp; Uraian</th>
                <th className="px-3 py-2.5 font-semibold text-right">Capaian</th>
                <th className="px-3 py-2.5 font-semibold">RTL / PDSA &amp; PIC</th>
                <th className="px-3 py-2.5 font-semibold">Status</th>
                {(canEdit || canDelete) && <th className="px-3 py-2.5 font-semibold text-right">Aksi</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EBF2EE] dark:divide-[#1D2F27]">
              {filteredLogs.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-4 py-10 text-center text-xs text-[#55695E] dark:text-[#9BB2A5]">
                    Belum ada catatan pada filter ini.
                  </td>
                </tr>
              ) : (
                filteredLogs.map((l) => {
                  const pctVal =
                    l.kategori === 'SKP' && l.nilaiNumerik !== null && (l.denominator ?? 0) > 0
                      ? `${(((l.nilaiNumerik ?? 0) / (l.denominator || 1)) * 100).toFixed(1)}%`
                      : l.nilaiNumerik !== null
                        ? String(l.nilaiNumerik)
                        : '-';
                  const stTone =
                    l.status === 'Selesai' || l.status === 'Tercapai'
                      ? 'text-[#15803D] dark:text-emerald-400'
                      : l.status === 'Perlu Perbaikan' || l.status === 'Open'
                        ? 'text-rose-600 dark:text-rose-400'
                        : 'text-amber-600 dark:text-amber-400';
                  return (
                    <tr key={l.id} className="hover:bg-[#F8FBF9] dark:hover:bg-[#15241E] align-top">
                      <td className="px-3 py-2.5 font-mono tabular-nums whitespace-nowrap text-[#55695E] dark:text-[#9BB2A5]">
                        {formatDmy(l.tanggal)}
                      </td>
                      <td className="px-3 py-2.5 whitespace-nowrap">
                        <div className="font-bold text-[#0F1E17] dark:text-white">{l.kategori}</div>
                        <div className="text-[10px] text-[#55695E] dark:text-[#9BB2A5]">{l.subKategori}</div>
                      </td>
                      <td className="px-3 py-2.5 whitespace-nowrap text-[#0F1E17] dark:text-white">
                        {poliShort(l.kodePoli)}
                      </td>
                      <td className="px-3 py-2.5 max-w-[260px]">
                        <div className="font-semibold text-[#0F1E17] dark:text-white">{l.judul}</div>
                        {l.uraian && (
                          <div className="text-[11px] text-[#55695E] dark:text-[#9BB2A5] mt-0.5 line-clamp-2">
                            {l.uraian}
                          </div>
                        )}
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono tabular-nums font-semibold text-[#0F1E17] dark:text-white whitespace-nowrap">
                        {pctVal}
                        {l.kategori === 'SKP' && l.denominator ? (
                          <div className="text-[10px] font-normal text-[#55695E] dark:text-[#9BB2A5]">
                            {l.nilaiNumerik}/{l.denominator}
                          </div>
                        ) : null}
                      </td>
                      <td className="px-3 py-2.5 max-w-[240px]">
                        <div className="text-[11px] text-[#0F1E17] dark:text-white line-clamp-2">
                          {l.rtlPdsa || '-'}
                        </div>
                        {l.pic && (
                          <div className="text-[10px] text-[#55695E] dark:text-[#9BB2A5] mt-0.5">
                            PIC: {l.pic}
                            {l.targetSelesai ? ` · Tenggat ${formatDmy(l.targetSelesai)}` : ''}
                          </div>
                        )}
                      </td>
                      <td className={`px-3 py-2.5 font-bold whitespace-nowrap ${stTone}`}>{l.status}</td>
                      {(canEdit || canDelete) && (
                        <td className="px-3 py-2.5 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1">
                            {canEdit && l.status !== 'Selesai' && l.status !== 'Tercapai' && (
                              <button
                                type="button"
                                title="Tandai Selesai"
                                onClick={() => handleMarkDone(l)}
                                className="p-1.5 rounded-lg text-[#15803D] hover:bg-emerald-50 dark:hover:bg-emerald-950/50 cursor-pointer"
                              >
                                <CheckCircle2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                            {canEdit && (
                              <button
                                type="button"
                                title="Edit Log"
                                onClick={() => onEditLog(l)}
                                className="p-1.5 rounded-lg text-[#55695E] hover:bg-[#EBF2EE] dark:hover:bg-[#1E3129] cursor-pointer"
                              >
                                <Pencil className="w-3.5 h-3.5" />
                              </button>
                            )}
                            {canDelete && (
                              <button
                                type="button"
                                title="Hapus Log"
                                onClick={() => onDeleteLog(l)}
                                className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/50 cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        </td>
                      )}
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
