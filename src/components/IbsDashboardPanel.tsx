import { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  buildIbs12MonthMatrix,
  computeIbsTeamStats,
  formatPctOrTdd,
  getRecapExtractor,
  MONTH_SHORT_ID,
  type IbsOperation,
  type IbsQualityIndicatorSummary,
  type IbsRecapCategoryKey,
  type IbsShiftSensus,
  type IbsLingkunganSkpLog,
} from '../shared/ibs';

interface IbsDashboardPanelProps {
  tahun: number;
  periodeLabel: string;
  periodOps: IbsOperation[];
  yearOps: IbsOperation[];
  indicators: IbsQualityIndicatorSummary[];
  shiftSensus: IbsShiftSensus[];
  lingkunganLogs: IbsLingkunganSkpLog[];
}

const RECAP_CATEGORIES: Array<{ key: IbsRecapCategoryKey; label: string }> = [
  { key: 'sifat', label: 'Sifat' },
  { key: 'shift', label: 'Shift' },
  { key: 'kamarOk', label: 'Kamar OK' },
  { key: 'ksm', label: 'KSM / SMF' },
  { key: 'luka', label: 'Luka' },
  { key: 'golongan', label: 'Golongan' },
  { key: 'anestesi', label: 'Anestesi' },
  { key: 'caraBayar', label: 'Cara Bayar' },
  { key: 'asal', label: 'Asal Pasien' },
  { key: 'keluar', label: 'Cara Keluar' },
  { key: 'gender', label: 'Jenis Kelamin' },
];

const TEAM_ROLES: Array<{
  key: 'dokterOperator' | 'dokterAnestesi' | 'dokterAnakStandby' | 'perawatInstrumen' | 'penataAnestesi';
  label: string;
}> = [
  { key: 'dokterOperator', label: 'Dokter Operator' },
  { key: 'dokterAnestesi', label: 'Dokter Anestesi' },
  { key: 'dokterAnakStandby', label: 'Dokter Anak' },
  { key: 'perawatInstrumen', label: 'Perawat Instrumen' },
  { key: 'penataAnestesi', label: 'Penata Anestesi' },
];

export function IbsDashboardPanel({
  tahun,
  periodeLabel,
  periodOps,
  yearOps,
  indicators,
  shiftSensus,
  lingkunganLogs,
}: IbsDashboardPanelProps) {
  const [dailyMode, setDailyMode] = useState<'total' | 'sifat' | 'shift'>('total');
  const [selectedIndId, setSelectedIndId] = useState<string>('ALL');
  const [recapCat, setRecapCat] = useState<IbsRecapCategoryKey>('ksm');
  const [teamRole, setTeamRole] = useState<typeof TEAM_ROLES[number]['key']>('dokterOperator');

  const stats = useMemo(() => {
    const active = periodOps.filter((o) => o.statusPelaksanaan !== 'Dibatalkan');
    const elektif = active.filter((o) => o.sifatOperasi.toLowerCase().includes('elektif')).length;
    const cito = active.filter((o) => o.sifatOperasi.toLowerCase().includes('cito')).length;
    const citoLuar = active.filter((o) => o.sifatOperasi.toLowerCase().includes('luar jam')).length;
    const odcs = active.filter((o) => o.sifatOperasi.includes('ODCS')).length;
    const scKat1 = active.filter((o) => o.isScEmergensiKat1).length;
    const infeksius = active.filter((o) => o.statusInfeksi === 'Infeksius').length;
    const tunda = periodOps.filter((o) => o.statusPelaksanaan === 'Ditunda' || o.isDitundaLebih1Jam).length;
    const batal = periodOps.filter((o) => o.statusPelaksanaan === 'Dibatalkan').length;
    const paCount = active.filter((o) => o.pemeriksaanPa).length;
    const durasiArr = active.map((o) => o.durasiOperasiMenit).filter((v): v is number => v !== null && v > 0);
    const avgDurasi = durasiArr.length > 0 ? Math.round(durasiArr.reduce((a, b) => a + b, 0) / durasiArr.length) : 0;
    const envOk = lingkunganLogs.filter((l) => l.statusSuhuKelembapan === 'Sesuai Standar').length;
    const envPct = lingkunganLogs.length > 0 ? (envOk / lingkunganLogs.length) * 100 : null;
    const shiftDone = shiftSensus.filter((s) => s.statusKonfirmasi !== 'Menunggu').length;
    const shiftPct = shiftSensus.length > 0 ? (shiftDone / shiftSensus.length) * 100 : null;
    const zeroIncidents = active.filter(
      (o) => !o.insidenSalahSisi && !o.insidenSalahTindakan && !o.insidenTertinggalInstrumen && !o.insidenTertinggalKassaBendaAsing && !o.meninggalMejaOp
    ).length;
    const safetyPct = active.length > 0 ? (zeroIncidents / active.length) * 100 : null;
    return {
      total: active.length,
      elektif,
      cito,
      citoLuar,
      odcs,
      scKat1,
      infeksius,
      tunda,
      batal,
      paCount,
      avgDurasi,
      envPct,
      shiftDone,
      shiftPct,
      safetyPct,
    };
  }, [periodOps, shiftSensus, lingkunganLogs]);

  const dailyData = useMemo(() => {
    const map = new Map<string, { tgl: string; total: number; elektif: number; cito: number; pagi: number; sore: number; malam: number }>();
    for (const op of periodOps) {
      if (op.statusPelaksanaan === 'Dibatalkan') continue;
      const key = op.tglOperasi;
      if (!map.has(key)) {
        map.set(key, { tgl: key.slice(5), total: 0, elektif: 0, cito: 0, pagi: 0, sore: 0, malam: 0 });
      }
      const row = map.get(key)!;
      row.total += 1;
      if (op.sifatOperasi.toLowerCase().includes('cito')) row.cito += 1;
      else row.elektif += 1;
      if (op.shiftPelaksanaan.startsWith('Pagi')) row.pagi += 1;
      else if (op.shiftPelaksanaan.startsWith('Sore')) row.sore += 1;
      else row.malam += 1;
    }
    return Array.from(map.entries())
      .sort((a, b) => a[0].localeCompare(b[0]))
      .map(([, v]) => v);
  }, [periodOps]);

  const monthlyTotals = useMemo(
    () =>
      MONTH_SHORT_ID.map((m, idx) => {
        const mOps = yearOps.filter((o) => o.periodeBulan === idx + 1 && o.statusPelaksanaan !== 'Dibatalkan');
        return {
          bulan: m,
          elektif: mOps.filter((o) => !o.sifatOperasi.toLowerCase().includes('cito')).length,
          cito: mOps.filter((o) => o.sifatOperasi.toLowerCase().includes('cito')).length,
        };
      }),
    [yearOps]
  );

  const activeIndicators = useMemo(
    () => (selectedIndId === 'ALL' ? indicators : indicators.filter((i) => i.id === selectedIndId)),
    [indicators, selectedIndId]
  );

  const recapMatrix = useMemo(
    () => buildIbs12MonthMatrix(yearOps, getRecapExtractor(recapCat)),
    [yearOps, recapCat]
  );

  const teamStats = useMemo(
    () => computeIbsTeamStats(periodOps, teamRole),
    [periodOps, teamRole]
  );

  const kpiCards = [
    { label: 'Total Operasi', value: stats.total, sub: `${periodeLabel}`, accent: 'text-[#15803D] dark:text-[#34D399]' },
    { label: 'Elektif', value: stats.elektif, sub: 'Terjadwal', accent: 'text-[#0F1E17] dark:text-white' },
    { label: 'Cito / Darurat', value: stats.cito, sub: `${stats.citoLuar} luar jam`, accent: 'text-rose-600 dark:text-rose-400' },
    { label: 'ODCS', value: stats.odcs, sub: 'One Day Care', accent: 'text-sky-600 dark:text-sky-400' },
    { label: 'SC Emergensi Kat 1', value: stats.scKat1, sub: 'Target <= 30 mnt', accent: 'text-rose-600 dark:text-rose-400' },
    { label: 'Kasus Infeksius', value: stats.infeksius, sub: 'Dekontaminasi khusus', accent: 'text-amber-600 dark:text-amber-400' },
    { label: 'Tunda > 1 Jam', value: stats.tunda, sub: 'INM-06 (<= 5%)', accent: 'text-amber-600 dark:text-amber-400' },
    { label: 'Dibatalkan', value: stats.batal, sub: 'Rekap alasan', accent: 'text-[#55695E] dark:text-[#9BB2A5]' },
  ];

  return (
    <div className="space-y-6">
      {/* 8 KPI Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
        {kpiCards.map((c) => (
          <div
            key={c.label}
            className="rounded-2xl bg-white dark:bg-[#111D18] border border-[#DCE7DF] dark:border-[#1E3129] p-4"
          >
            <div className="text-xs font-medium text-[#55695E] dark:text-[#9BB2A5]">{c.label}</div>
            <div className={`mt-1.5 text-2xl font-extrabold font-mono tabular-nums ${c.accent}`}>
              {c.value}
            </div>
            <div className="mt-1 text-[11px] text-[#55695E] dark:text-[#9BB2A5]">{c.sub}</div>
          </div>
        ))}
      </div>

      {/* 6 Operational Strip */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3 rounded-2xl bg-white dark:bg-[#111D18] border border-[#DCE7DF] dark:border-[#1E3129] px-4 py-3.5 divide-y md:divide-y-0 md:divide-x divide-[#DCE7DF] dark:divide-[#1E3129]">
        {[
          { label: 'Rata Durasi Op', value: `${stats.avgDurasi} mnt` },
          { label: 'Pemeriksaan PA', value: `${stats.paCount} kasus` },
          { label: 'Tutup Shift', value: formatPctOrTdd(stats.shiftPct, 1) },
          { label: 'Lingkungan OK', value: formatPctOrTdd(stats.envPct, 1) },
          { label: 'Zero Incident', value: formatPctOrTdd(stats.safetyPct, 1) },
          { label: 'Log Validasi Shift', value: `${stats.shiftDone} shift` },
        ].map((item, idx) => (
          <div key={item.label} className={`${idx > 0 ? 'md:pl-4' : ''} pt-2 md:pt-0`}>
            <div className="text-[11px] text-[#55695E] dark:text-[#9BB2A5]">{item.label}</div>
            <div className="text-sm font-bold font-mono tabular-nums text-[#0F1E17] dark:text-white mt-0.5">
              {item.value}
            </div>
          </div>
        ))}
      </div>

      {/* Daily Trend + 12-Month Volume */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
        <div className="rounded-2xl bg-white dark:bg-[#111D18] border border-[#DCE7DF] dark:border-[#1E3129] p-5">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
            <div>
              <h3 className="text-sm font-bold text-[#0F1E17] dark:text-white">Tren Pasien Operasi Harian</h3>
              <p className="text-xs text-[#55695E] dark:text-[#9BB2A5]">{periodeLabel}</p>
            </div>
            <div className="flex items-center gap-1 p-1 rounded-lg bg-[#F0F6F2] dark:bg-[#172820]">
              {(
                [
                  ['total', 'Total'],
                  ['sifat', 'Elektif/Cito'],
                  ['shift', 'Shift'],
                ] as const
              ).map(([k, lbl]) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => setDailyMode(k)}
                  className={`px-2.5 py-1 rounded-md text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                    dailyMode === k
                      ? 'bg-white dark:bg-[#0B1410] text-[#15803D] dark:text-[#34D399]'
                      : 'text-[#55695E] dark:text-[#9BB2A5] hover:text-[#0F1E17] dark:hover:text-white'
                  }`}
                >
                  {lbl}
                </button>
              ))}
            </div>
          </div>
          <div className="h-[230px]">
            {dailyData.length === 0 ? (
              <div className="h-full flex items-center justify-center text-xs text-[#55695E] dark:text-[#9BB2A5]">
                Belum ada operasi terlaksana pada periode ini.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={dailyData} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#DCE7DF" strokeOpacity={0.5} />
                  <XAxis dataKey="tgl" tick={{ fontSize: 11, fill: '#55695E' }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#55695E' }} />
                  <Tooltip />
                  {dailyMode === 'total' && <Bar dataKey="total" name="Total" fill="#15803D" radius={[4, 4, 0, 0]} />}
                  {dailyMode === 'sifat' && (
                    <>
                      <Bar dataKey="elektif" name="Elektif/ODCS" stackId="a" fill="#15803D" />
                      <Bar dataKey="cito" name="Cito" stackId="a" fill="#DC2626" radius={[4, 4, 0, 0]} />
                    </>
                  )}
                  {dailyMode === 'shift' && (
                    <>
                      <Bar dataKey="pagi" name="Pagi" stackId="b" fill="#0F766E" />
                      <Bar dataKey="sore" name="Sore On-Call" stackId="b" fill="#D97706" />
                      <Bar dataKey="malam" name="Malam On-Call" stackId="b" fill="#475569" radius={[4, 4, 0, 0]} />
                    </>
                  )}
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        <div className="rounded-2xl bg-white dark:bg-[#111D18] border border-[#DCE7DF] dark:border-[#1E3129] p-5">
          <div className="mb-4">
            <h3 className="text-sm font-bold text-[#0F1E17] dark:text-white">Volume Operasi 12 Bulan ({tahun})</h3>
            <p className="text-xs text-[#55695E] dark:text-[#9BB2A5]">Perbandingan Elektif/ODCS vs Cito per bulan</p>
          </div>
          <div className="h-[230px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={monthlyTotals} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#DCE7DF" strokeOpacity={0.5} />
                <XAxis dataKey="bulan" tick={{ fontSize: 11, fill: '#55695E' }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#55695E' }} />
                <Tooltip />
                <Bar dataKey="elektif" name="Elektif/ODCS" stackId="y" fill="#15803D" />
                <Bar dataKey="cito" name="Cito" stackId="y" fill="#DC2626" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* 10 Quality Indicators (Anti-Bug TDD) */}
      <div className="rounded-2xl bg-white dark:bg-[#111D18] border border-[#DCE7DF] dark:border-[#1E3129] p-5">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div>
            <h3 className="text-sm font-bold text-[#0F1E17] dark:text-white">
              10 Indikator Mutu Resmi IBS (Rumus Anti-Bug TDD)
            </h3>
            <p className="text-xs text-[#55695E] dark:text-[#9BB2A5]">
              Agregasi = Total Numerator / Total Denominator · Jika denominator 0 ditampilkan sebagai TDD
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setSelectedIndId('ALL')}
              className={`px-2.5 py-1 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer border ${
                selectedIndId === 'ALL'
                  ? 'bg-[#15803D] text-white border-[#15803D]'
                  : 'bg-transparent text-[#55695E] dark:text-[#9BB2A5] border-[#DCE7DF] dark:border-[#1E3129]'
              }`}
            >
              Semua 10
            </button>
            {indicators.map((ind) => (
              <button
                key={ind.id}
                type="button"
                onClick={() => setSelectedIndId(ind.id)}
                className={`px-2.5 py-1 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer border ${
                  selectedIndId === ind.id
                    ? 'bg-[#15803D] text-white border-[#15803D]'
                    : 'bg-transparent text-[#55695E] dark:text-[#9BB2A5] border-[#DCE7DF] dark:border-[#1E3129]'
                }`}
              >
                {ind.code}
              </button>
            ))}
          </div>
        </div>

        {/* Summary Matrix of 10 Indicators */}
        <div className="overflow-x-auto">
          <table className="w-full text-xs border-collapse">
            <thead>
              <tr className="border-b border-[#DCE7DF] dark:border-[#1E3129] text-left text-[#55695E] dark:text-[#9BB2A5]">
                <th className="py-2 pr-3 font-semibold whitespace-nowrap">Kode</th>
                <th className="py-2 pr-3 font-semibold">Indikator Mutu</th>
                <th className="py-2 px-2 font-semibold text-center whitespace-nowrap">Target</th>
                <th className="py-2 px-2 font-semibold text-right whitespace-nowrap">Num / Den</th>
                <th className="py-2 px-2 font-semibold text-right whitespace-nowrap">Capaian</th>
                <th className="py-2 pl-2 font-semibold text-center whitespace-nowrap">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EDF3EE] dark:divide-[#192A22]">
              {activeIndicators.map((ind) => (
                <tr key={ind.id} className="hover:bg-[#F6FAF7] dark:hover:bg-[#14231C]">
                  <td className="py-2.5 pr-3 font-mono font-bold text-[#0F1E17] dark:text-white whitespace-nowrap">{ind.code}</td>
                  <td className="py-2.5 pr-3">
                    <div className="font-semibold text-[#0F1E17] dark:text-white">{ind.title}</div>
                    <div className="text-[11px] text-[#55695E] dark:text-[#9BB2A5]">{ind.formulaNote}</div>
                  </td>
                  <td className="py-2.5 px-2 text-center font-mono tabular-nums text-[#55695E] dark:text-[#9BB2A5] whitespace-nowrap">{ind.targetLabel}</td>
                  <td className="py-2.5 px-2 text-right font-mono tabular-nums text-[#0F1E17] dark:text-white whitespace-nowrap">{ind.num} / {ind.den}</td>
                  <td className="py-2.5 px-2 text-right font-mono tabular-nums font-bold text-[#0F1E17] dark:text-white whitespace-nowrap">{formatPctOrTdd(ind.pct)}</td>
                  <td className="py-2.5 pl-2 text-center whitespace-nowrap">
                    {ind.achieved === null ? (
                      <span className="text-[#55695E] dark:text-[#9BB2A5] font-semibold">TDD</span>
                    ) : ind.achieved ? (
                      <span className="text-[#15803D] dark:text-[#34D399] font-semibold">Tercapai</span>
                    ) : (
                      <span className="text-rose-600 dark:text-rose-400 font-semibold">Evaluasi</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Focused 12-month Line Chart when a single indicator is selected */}
        {activeIndicators.length === 1 && (
          <div className="mt-5 pt-5 border-t border-[#DCE7DF] dark:border-[#1E3129]">
            <div className="text-xs font-bold text-[#0F1E17] dark:text-white mb-3">
              Tren 12 Bulan {activeIndicators[0].code} — {activeIndicators[0].shortTitle} ({tahun})
            </div>
            <div className="h-[220px]">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart
                  data={activeIndicators[0].monthly.map((m) => ({
                    bulan: MONTH_SHORT_ID[m.month - 1],
                    pct: m.pct,
                  }))}
                  margin={{ top: 10, right: 16, left: -12, bottom: 0 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#DCE7DF" strokeOpacity={0.5} />
                  <XAxis dataKey="bulan" tick={{ fontSize: 11, fill: '#55695E' }} />
                  <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: '#55695E' }} unit="%" />
                  <Tooltip formatter={(val) => (val == null ? ['TDD', 'Capaian'] : [`${val}%`, 'Capaian'])} />
                  <ReferenceLine y={activeIndicators[0].target} stroke="#D97706" strokeDasharray="4 4" label={{ value: `Target ${activeIndicators[0].targetLabel}`, fontSize: 10, fill: '#D97706' }} />
                  <Line type="monotone" dataKey="pct" stroke="#15803D" strokeWidth={2.5} dot={{ r: 3.5 }} connectNulls={false} />
                </LineChart>
              </ResponsiveContainer>
            </div>
            <div className="mt-3 overflow-x-auto">
              <table className="w-full text-[11px] font-mono tabular-nums border-collapse">
                <thead>
                  <tr className="border-b border-[#DCE7DF] dark:border-[#1E3129] text-[#55695E] dark:text-[#9BB2A5]">
                    <th className="py-1.5 text-left font-sans">Baris</th>
                    {MONTH_SHORT_ID.map((m) => <th key={m} className="py-1.5 px-1.5 text-center">{m}</th>)}
                  </tr>
                </thead>
                <tbody>
                  <tr className="border-b border-[#EDF3EE] dark:border-[#192A22]">
                    <td className="py-1.5 font-sans font-semibold text-[#55695E] dark:text-[#9BB2A5]">Num/Den</td>
                    {activeIndicators[0].monthly.map((c) => (
                      <td key={c.month} className="py-1.5 px-1.5 text-center text-[#0F1E17] dark:text-white">{c.num}/{c.den}</td>
                    ))}
                  </tr>
                  <tr>
                    <td className="py-1.5 font-sans font-semibold text-[#55695E] dark:text-[#9BB2A5]">Capaian</td>
                    {activeIndicators[0].monthly.map((c) => (
                      <td key={c.month} className={`py-1.5 px-1.5 text-center font-bold ${c.achieved === null ? 'text-[#55695E] dark:text-[#9BB2A5]' : c.achieved ? 'text-[#15803D] dark:text-[#34D399]' : 'text-rose-600 dark:text-rose-400'}`}>
                        {c.pct === null ? 'TDD' : `${c.pct.toFixed(0)}%`}
                      </td>
                    ))}
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      {/* 11-Category 12-Month Recap Matrix */}
      <div className="rounded-2xl bg-white dark:bg-[#111D18] border border-[#DCE7DF] dark:border-[#1E3129] p-5">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
          <div>
            <h3 className="text-sm font-bold text-[#0F1E17] dark:text-white">
              Matriks Rekapitulasi 12 Bulan ({tahun})
            </h3>
            <p className="text-xs text-[#55695E] dark:text-[#9BB2A5]">Pilih salah satu dari 11 kategori resmi IBS</p>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {RECAP_CATEGORIES.map((c) => (
              <button
                key={c.key}
                type="button"
                onClick={() => setRecapCat(c.key)}
                className={`px-2.5 py-1 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer border ${
                  recapCat === c.key
                    ? 'bg-[#15803D] text-white border-[#15803D]'
                    : 'bg-transparent text-[#55695E] dark:text-[#9BB2A5] border-[#DCE7DF] dark:border-[#1E3129]'
                }`}
              >
                {c.label}
              </button>
            ))}
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs border-collapse">
            <thead>
              <tr className="border-b border-[#DCE7DF] dark:border-[#1E3129] text-[#55695E] dark:text-[#9BB2A5]">
                <th className="py-2 pr-3 text-left font-semibold whitespace-nowrap">Kategori</th>
                {MONTH_SHORT_ID.map((m) => (
                  <th key={m} className="py-2 px-1.5 text-center font-semibold">{m}</th>
                ))}
                <th className="py-2 pl-2 text-right font-semibold">Total</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EDF3EE] dark:divide-[#192A22]">
              {recapMatrix.length === 0 ? (
                <tr>
                  <td colSpan={14} className="py-6 text-center text-[#55695E] dark:text-[#9BB2A5]">
                    Belum ada transaksi pada tahun {tahun}.
                  </td>
                </tr>
              ) : (
                recapMatrix.map((row) => (
                  <tr key={row.label} className="hover:bg-[#F6FAF7] dark:hover:bg-[#14231C]">
                    <td className="py-2 pr-3 font-medium text-[#0F1E17] dark:text-white whitespace-nowrap">{row.label}</td>
                    {row.months.map((v, i) => (
                      <td key={i} className={`py-2 px-1.5 text-center font-mono tabular-nums ${v > 0 ? 'text-[#0F1E17] dark:text-white font-semibold' : 'text-[#9BA8A0] dark:text-[#4B6157]'}`}>
                        {v}
                      </td>
                    ))}
                    <td className="py-2 pl-2 text-right font-mono tabular-nums font-bold text-[#15803D] dark:text-[#34D399]">
                      {row.total}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* 5-Role Team Analytics */}
      <div className="rounded-2xl bg-white dark:bg-[#111D18] border border-[#DCE7DF] dark:border-[#1E3129] p-5">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
          <div>
            <h3 className="text-sm font-bold text-[#0F1E17] dark:text-white">Analitik Tim Bedah (5 Peran)</h3>
            <p className="text-xs text-[#55695E] dark:text-[#9BB2A5]">{periodeLabel}</p>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {TEAM_ROLES.map((r) => (
              <button
                key={r.key}
                type="button"
                onClick={() => setTeamRole(r.key)}
                className={`px-2.5 py-1 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer border ${
                  teamRole === r.key
                    ? 'bg-[#15803D] text-white border-[#15803D]'
                    : 'bg-transparent text-[#55695E] dark:text-[#9BB2A5] border-[#DCE7DF] dark:border-[#1E3129]'
                }`}
              >
                {r.label}
              </button>
            ))}
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs border-collapse">
            <thead>
              <tr className="border-b border-[#DCE7DF] dark:border-[#1E3129] text-[#55695E] dark:text-[#9BB2A5]">
                <th className="py-2 pr-3 text-left font-semibold">Nama Petugas / Dokter</th>
                <th className="py-2 px-3 text-right font-semibold">Elektif</th>
                <th className="py-2 px-3 text-right font-semibold">Cito</th>
                <th className="py-2 pl-3 text-right font-semibold">Total Operasi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EDF3EE] dark:divide-[#192A22]">
              {teamStats.length === 0 ? (
                <tr>
                  <td colSpan={4} className="py-6 text-center text-[#55695E] dark:text-[#9BB2A5]">
                    Belum ada data tim untuk peran ini pada {periodeLabel}.
                  </td>
                </tr>
              ) : (
                teamStats.map((t) => (
                  <tr key={t.nama} className="hover:bg-[#F6FAF7] dark:hover:bg-[#14231C]">
                    <td className="py-2 pr-3 font-medium text-[#0F1E17] dark:text-white">{t.nama}</td>
                    <td className="py-2 px-3 text-right font-mono tabular-nums text-[#0F1E17] dark:text-white">{t.elektif}</td>
                    <td className="py-2 px-3 text-right font-mono tabular-nums text-rose-600 dark:text-rose-400">{t.cito}</td>
                    <td className="py-2 pl-3 text-right font-mono tabular-nums font-bold text-[#15803D] dark:text-[#34D399]">{t.total}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
