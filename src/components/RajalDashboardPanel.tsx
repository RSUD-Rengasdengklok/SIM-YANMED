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
import { Activity, Clock, FileCheck2, ShieldCheck, Users } from 'lucide-react';
import type { RajalAnalyticsResult } from '../shared/types';

function fmtPct(v: number | null): string {
  return v === null ? '-' : `${v.toFixed(1)}%`;
}

function fmtMin(v: number | null): string {
  return v === null ? '-' : `${v.toFixed(1)} mnt`;
}

function metricTone(val: number | null, target: number): string {
  if (val === null) return 'text-[#55695E] dark:text-[#9BB2A5]';
  if (val >= target) return 'text-[#15803D] dark:text-emerald-400';
  if (val >= target - 15) return 'text-amber-600 dark:text-amber-400';
  return 'text-rose-600 dark:text-rose-400';
}

function statusText(val: number | null, target: number): string {
  if (val === null) return 'Belum Ada Data';
  if (val >= target) return 'Tercapai';
  if (val >= target - 15) return 'Perlu Pantau';
  return 'Perlu PDSA';
}

export function RajalDashboardPanel({
  analytics,
  periodLabel,
}: {
  analytics: RajalAnalyticsResult;
  periodLabel: string;
}) {
  const { kpi, clinicalStrip, monthlyMatrix, poliComparison, penyebabLamaBreakdown, topDiagnosa } =
    analytics;

  const kpiCards = [
    {
      label: 'Total Kunjungan',
      value: kpi.totalKunjungan.toLocaleString('id-ID'),
      sub: `Baru ${kpi.pasienBaru} · Lama ${kpi.pasienLama}`,
      target: '100% Terdata',
      status: kpi.totalKunjungan > 0 ? 'Aktif' : 'Belum Ada Data',
      valTone: 'text-[#0F1E17] dark:text-white',
      statusTone: kpi.totalKunjungan > 0 ? 'text-[#15803D] dark:text-emerald-400' : 'text-[#55695E] dark:text-[#9BB2A5]',
      icon: Users,
    },
    {
      label: 'WTRJ ≤60 mnt (INM-05)',
      value: fmtPct(kpi.wtrjPercent),
      sub: `${kpi.wtrjNum}/${kpi.wtrjDen} pasien · Rata ${fmtMin(kpi.avgWtrjMenit)}`,
      target: 'Target ≥80%',
      status: statusText(kpi.wtrjPercent, 80),
      valTone: metricTone(kpi.wtrjPercent, 80),
      statusTone: metricTone(kpi.wtrjPercent, 80),
      icon: Clock,
    },
    {
      label: 'Jam Buka Tepat Waktu',
      value: fmtPct(kpi.jamBukaPercent),
      sub: `${kpi.jamBukaNum}/${kpi.jamBukaDen} hari praktik`,
      target: 'Target 100%',
      status: statusText(kpi.jamBukaPercent, 100),
      valTone: metricTone(kpi.jamBukaPercent, 100),
      statusTone: metricTone(kpi.jamBukaPercent, 100),
      icon: Activity,
    },
    {
      label: 'Identifikasi Pasien (INM-03)',
      value: fmtPct(kpi.idPercent),
      sub: `${kpi.idNum}/${kpi.idDen} obs · Sampel min. ${kpi.idSampleTarget}`,
      target: 'Target 100%',
      status: statusText(kpi.idPercent, 100),
      valTone: metricTone(kpi.idPercent, 100),
      statusTone: metricTone(kpi.idPercent, 100),
      icon: ShieldCheck,
    },
  ];

  const chartMonthly = monthlyMatrix.map((m) => ({
    label: m.label,
    pasienBaru: m.pasienBaru,
    pasienLama: m.pasienLama,
    wtrjPercent: m.wtrjPercent,
  }));

  const penyebabData = penyebabLamaBreakdown.slice(0, 6).map((item) => ({
    name: item.label.length > 26 ? `${item.label.slice(0, 26)}…` : item.label,
    fullName: item.label,
    count: item.count,
  }));

  const topDxData = topDiagnosa.slice(0, 10).map((item) => ({
    code: item.icd10,
    diagnosa: item.diagnosa,
    count: item.count,
  }));

  return (
    <div className="space-y-5">
      {/* 4 Primary KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {kpiCards.map((card) => {
          const Icon = card.icon;
          return (
            <div
              key={card.label}
              className="rounded-2xl bg-white dark:bg-[#111D18] border border-[#DCE5DF] dark:border-[#243B31] p-4 flex flex-col justify-between gap-2"
            >
              <div className="flex items-start justify-between gap-2">
                <span className="text-xs font-semibold text-[#55695E] dark:text-[#9BB2A5]">
                  {card.label}
                </span>
                <Icon className="w-4 h-4 text-[#15803D] dark:text-emerald-400 shrink-0" />
              </div>
              <div className={`text-3xl font-extrabold font-mono tabular-nums tracking-tight ${card.valTone}`}>
                {card.value}
              </div>
              <div className="space-y-0.5 text-[11px]">
                <div className="text-[#55695E] dark:text-[#9BB2A5] font-mono tabular-nums">
                  {card.sub}
                </div>
                <div className="flex items-center justify-between pt-1 border-t border-[#EBF2EE] dark:border-[#1D2F27]">
                  <span className="text-[#55695E] dark:text-[#9BB2A5]">{card.target}</span>
                  <span className={`font-bold ${card.statusTone}`}>{card.status}</span>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* 4 Clinical Quality Strip Items */}
      <div className="rounded-2xl bg-white dark:bg-[#111D18] border border-[#DCE5DF] dark:border-[#243B31] grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-[#E6EEE9] dark:divide-[#1E3129]">
        <div className="p-4">
          <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[#55695E] dark:text-[#9BB2A5]">
            <FileCheck2 className="w-3.5 h-3.5 text-[#15803D] dark:text-emerald-400" />
            Kelengkapan RME 24 Jam
          </div>
          <div className={`text-xl font-extrabold font-mono tabular-nums mt-1 ${metricTone(clinicalStrip.rmeLengkapPercent, 100)}`}>
            {fmtPct(clinicalStrip.rmeLengkapPercent)}
          </div>
          <div className="text-[11px] text-[#55695E] dark:text-[#9BB2A5] font-mono tabular-nums">
            {clinicalStrip.rmeNum}/{clinicalStrip.rmeDen} kunjungan selesai
          </div>
        </div>
        <div className="p-4">
          <div className="text-[11px] font-semibold text-[#55695E] dark:text-[#9BB2A5]">
            Asesmen Risiko Jatuh
          </div>
          <div className={`text-xl font-extrabold font-mono tabular-nums mt-1 ${metricTone(clinicalStrip.risikoJatuhPercent, 100)}`}>
            {fmtPct(clinicalStrip.risikoJatuhPercent)}
          </div>
          <div className="text-[11px] text-[#55695E] dark:text-[#9BB2A5] font-mono tabular-nums">
            {clinicalStrip.jatuhNum}/{clinicalStrip.jatuhDen} terskrining
          </div>
        </div>
        <div className="p-4">
          <div className="text-[11px] font-semibold text-[#55695E] dark:text-[#9BB2A5]">
            Order Penunjang (Lab/Rad/Farm)
          </div>
          <div className="text-xl font-extrabold font-mono tabular-nums mt-1 text-[#0F1E17] dark:text-white">
            {clinicalStrip.penunjangOrderCount}
          </div>
          <div className="text-[11px] text-[#55695E] dark:text-[#9BB2A5] font-mono tabular-nums">
            {fmtPct(clinicalStrip.penunjangPercent)} dari kunjungan aktif
          </div>
        </div>
        <div className="p-4">
          <div className="text-[11px] font-semibold text-[#55695E] dark:text-[#9BB2A5]">
            Rujuk Inap · Rujuk Balik · Batal
          </div>
          <div className="text-xl font-extrabold font-mono tabular-nums mt-1 text-[#0F1E17] dark:text-white">
            {clinicalStrip.rujukInapCount}
            <span className="text-[#55695E] dark:text-[#9BB2A5] font-medium mx-1.5">/</span>
            {clinicalStrip.rujukBalikCount}
            <span className="text-[#55695E] dark:text-[#9BB2A5] font-medium mx-1.5">/</span>
            <span className="text-rose-600 dark:text-rose-400">{clinicalStrip.batalCount}</span>
          </div>
          <div className="text-[11px] text-[#55695E] dark:text-[#9BB2A5]">
            SPRI · PRB FKTP · Batal layanan
          </div>
        </div>
      </div>

      {/* Charts Row 1: Baru vs Lama & WTRJ vs Target 80% */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
        <div className="rounded-2xl bg-white dark:bg-[#111D18] border border-[#DCE5DF] dark:border-[#243B31] p-4">
          <div className="flex items-baseline justify-between gap-2 mb-3">
            <div>
              <h3 className="text-sm font-bold text-[#0F1E17] dark:text-white">
                Tren Kunjungan Baru vs Lama ({analytics.year})
              </h3>
              <p className="text-[11px] text-[#55695E] dark:text-[#9BB2A5]">
                Komposisi kunjungan bulanan · sinkron filter poliklinik
              </p>
            </div>
            <span className="text-[11px] font-semibold text-[#55695E] dark:text-[#9BB2A5]">
              Baru · Lama
            </span>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartMonthly} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#DCE5DF" strokeOpacity={0.5} />
                <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#64748B' }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#64748B' }} />
                <Tooltip
                  contentStyle={{
                    borderRadius: '12px',
                    borderColor: '#DCE5DF',
                    fontSize: '12px',
                  }}
                />
                <Bar dataKey="pasienBaru" name="Pasien Baru" stackId="a" fill="#15803D" radius={[0, 0, 0, 0]} />
                <Bar dataKey="pasienLama" name="Pasien Lama" stackId="a" fill="#6EE7B7" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-2xl bg-white dark:bg-[#111D18] border border-[#DCE5DF] dark:border-[#243B31] p-4">
          <div className="flex items-baseline justify-between gap-2 mb-3">
            <div>
              <h3 className="text-sm font-bold text-[#0F1E17] dark:text-white">
                Tren Capaian WTRJ ≤60 mnt vs Target 80%
              </h3>
              <p className="text-[11px] text-[#55695E] dark:text-[#9BB2A5]">
                Auto-sync ke INM-05 &amp; IMPRS-09 di Menu Mutu PMKP
              </p>
            </div>
            <span className="text-[11px] font-mono font-bold text-[#15803D] dark:text-emerald-400">
              Target ≥80%
            </span>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={chartMonthly} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#DCE5DF" strokeOpacity={0.5} />
                <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#64748B' }} />
                <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: '#64748B' }} />
                <Tooltip
                  formatter={(v: unknown) => [`${v ?? '-'}%`, 'WTRJ ≤60 mnt']}
                  contentStyle={{
                    borderRadius: '12px',
                    borderColor: '#DCE5DF',
                    fontSize: '12px',
                  }}
                />
                <ReferenceLine y={80} stroke="#D97706" strokeDasharray="5 4" label={{ value: 'Target 80%', position: 'insideTopRight', fill: '#D97706', fontSize: 10 }} />
                <Line
                  type="monotone"
                  dataKey="wtrjPercent"
                  name="WTRJ ≤60 mnt"
                  stroke="#064E3B"
                  strokeWidth={2.5}
                  dot={{ r: 3.5, fill: '#15803D' }}
                  connectNulls
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Charts Row 2: Penyebab Tunggu Lama & Top 10 ICD-10 */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
        <div className="rounded-2xl bg-white dark:bg-[#111D18] border border-[#DCE5DF] dark:border-[#243B31] p-4">
          <div className="mb-3">
            <h3 className="text-sm font-bold text-[#0F1E17] dark:text-white">
              Penyebab Waktu Tunggu &gt;60 Menit
            </h3>
            <p className="text-[11px] text-[#55695E] dark:text-[#9BB2A5]">
              Faktor penghambat utama · {periodLabel}
            </p>
          </div>
          {penyebabData.length === 0 ? (
            <div className="h-56 flex items-center justify-center text-xs text-[#55695E] dark:text-[#9BB2A5]">
              Tidak ada kasus waktu tunggu melebihi 60 menit pada periode ini.
            </div>
          ) : (
            <div className="h-56 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={penyebabData} layout="vertical" margin={{ top: 4, right: 16, left: 8, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#DCE5DF" strokeOpacity={0.45} horizontal={false} />
                  <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11, fill: '#64748B' }} />
                  <YAxis type="category" dataKey="name" width={155} tick={{ fontSize: 10.5, fill: '#475569' }} />
                  <Tooltip
                    formatter={(value: unknown) => [`${value ?? 0} kasus`, 'Frekuensi']}
                    contentStyle={{ borderRadius: '12px', borderColor: '#DCE5DF', fontSize: '12px' }}
                  />
                  <Bar dataKey="count" fill="#D97706" radius={[0, 6, 6, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="rounded-2xl bg-white dark:bg-[#111D18] border border-[#DCE5DF] dark:border-[#243B31] p-4">
          <div className="mb-3">
            <h3 className="text-sm font-bold text-[#0F1E17] dark:text-white">
              10 Besar Diagnosa (ICD-10)
            </h3>
            <p className="text-[11px] text-[#55695E] dark:text-[#9BB2A5]">
              Distribusi morbiditas rawat jalan · {periodLabel}
            </p>
          </div>
          {topDxData.length === 0 ? (
            <div className="h-56 flex items-center justify-center text-xs text-[#55695E] dark:text-[#9BB2A5]">
              Belum ada diagnosa ICD-10 tercatat pada periode ini.
            </div>
          ) : (
            <div className="h-56 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={topDxData} margin={{ top: 4, right: 8, left: -16, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#DCE5DF" strokeOpacity={0.45} />
                  <XAxis dataKey="code" tick={{ fontSize: 10.5, fill: '#64748B' }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#64748B' }} />
                  <Tooltip
                    formatter={(value: unknown, _name: unknown, item: { payload?: { diagnosa?: string } }) => [
                      `${value ?? 0} kasus`,
                      item?.payload?.diagnosa || 'Diagnosa',
                    ]}
                    contentStyle={{ borderRadius: '12px', borderColor: '#DCE5DF', fontSize: '12px' }}
                  />
                  <Bar dataKey="count" fill="#064E3B" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>

      {/* 12-Month 7-Dimension Matrix */}
      <div className="rounded-2xl bg-white dark:bg-[#111D18] border border-[#DCE5DF] dark:border-[#243B31] overflow-hidden">
        <div className="px-4 py-3 border-b border-[#E6EEE9] dark:border-[#1E3129] flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold text-[#0F1E17] dark:text-white">
              Matriks Kinerja 12 Bulan (7 Dimensi Mutu) — {analytics.year}
            </h3>
            <p className="text-[11px] text-[#55695E] dark:text-[#9BB2A5]">
              Kunjungan · WTRJ ≤60m · Jam Buka · Identifikasi INM · RME 24J · Risiko Jatuh · SKP/IKM
            </p>
          </div>
          <span className="text-[11px] text-[#55695E] dark:text-[#9BB2A5] font-mono tabular-nums">
            Sampel INM: {kpi.idSampleTarget} · Slovin e=5%: {kpi.idSampleTargetSlovin}
          </span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="bg-[#F3F6F4] dark:bg-[#0D1813] text-[#55695E] dark:text-[#9BB2A5] text-left">
                <th className="px-3 py-2.5 font-semibold">Bulan</th>
                <th className="px-3 py-2.5 font-semibold text-right">Kunj.</th>
                <th className="px-3 py-2.5 font-semibold text-right">Baru / Lama</th>
                <th className="px-3 py-2.5 font-semibold text-right">WTRJ %</th>
                <th className="px-3 py-2.5 font-semibold text-right">Jam Buka %</th>
                <th className="px-3 py-2.5 font-semibold text-right">ID INM %</th>
                <th className="px-3 py-2.5 font-semibold text-right">RME 24J %</th>
                <th className="px-3 py-2.5 font-semibold text-right">Jatuh %</th>
                <th className="px-3 py-2.5 font-semibold text-right">SKP / IKM</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EBF2EE] dark:divide-[#1D2F27] font-mono tabular-nums">
              {monthlyMatrix.map((m) => (
                <tr key={m.month} className="hover:bg-[#F8FBF9] dark:hover:bg-[#15241E]">
                  <td className="px-3 py-2 font-sans font-semibold text-[#0F1E17] dark:text-white">
                    {m.label}
                  </td>
                  <td className="px-3 py-2 text-right text-[#0F1E17] dark:text-white">{m.kunjungan}</td>
                  <td className="px-3 py-2 text-right text-[#55695E] dark:text-[#9BB2A5]">
                    {m.pasienBaru} / {m.pasienLama}
                  </td>
                  <td className={`px-3 py-2 text-right font-semibold ${metricTone(m.wtrjPercent, 80)}`}>
                    {fmtPct(m.wtrjPercent)}
                  </td>
                  <td className={`px-3 py-2 text-right font-semibold ${metricTone(m.jamBukaPercent, 100)}`}>
                    {fmtPct(m.jamBukaPercent)}
                  </td>
                  <td className={`px-3 py-2 text-right font-semibold ${metricTone(m.idPercent, 100)}`}>
                    {fmtPct(m.idPercent)}
                  </td>
                  <td className={`px-3 py-2 text-right font-semibold ${metricTone(m.rmePercent, 100)}`}>
                    {fmtPct(m.rmePercent)}
                  </td>
                  <td className={`px-3 py-2 text-right font-semibold ${metricTone(m.jatuhPercent, 100)}`}>
                    {fmtPct(m.jatuhPercent)}
                  </td>
                  <td className="px-3 py-2 text-right text-[#55695E] dark:text-[#9BB2A5]">
                    {fmtPct(m.skpAvgPercent)} / {m.ikmScore === null ? '-' : m.ikmScore.toFixed(1)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* 9-Poli Comparison Table */}
      <div className="rounded-2xl bg-white dark:bg-[#111D18] border border-[#DCE5DF] dark:border-[#243B31] overflow-hidden">
        <div className="px-4 py-3 border-b border-[#E6EEE9] dark:border-[#1E3129]">
          <h3 className="text-sm font-bold text-[#0F1E17] dark:text-white">
            Perbandingan Kinerja 9 Poliklinik
          </h3>
          <p className="text-[11px] text-[#55695E] dark:text-[#9BB2A5]">
            Ringkasan mutu klinis dan kedisiplinan sensus harian · {periodLabel}
          </p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="bg-[#F3F6F4] dark:bg-[#0D1813] text-[#55695E] dark:text-[#9BB2A5] text-left">
                <th className="px-3 py-2.5 font-semibold">Poliklinik</th>
                <th className="px-3 py-2.5 font-semibold text-right">Kunj.</th>
                <th className="px-3 py-2.5 font-semibold text-right">Baru / Lama</th>
                <th className="px-3 py-2.5 font-semibold text-right">WTRJ %</th>
                <th className="px-3 py-2.5 font-semibold text-right">Rata mnt</th>
                <th className="px-3 py-2.5 font-semibold text-right">Jam Buka %</th>
                <th className="px-3 py-2.5 font-semibold text-right">ID INM %</th>
                <th className="px-3 py-2.5 font-semibold text-right">RME 24J %</th>
                <th className="px-3 py-2.5 font-semibold text-right">Jatuh %</th>
                <th className="px-3 py-2.5 font-semibold text-right">Sensus</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EBF2EE] dark:divide-[#1D2F27] font-mono tabular-nums">
              {poliComparison.map((p) => (
                <tr key={p.kodePoli} className="hover:bg-[#F8FBF9] dark:hover:bg-[#15241E]">
                  <td className="px-3 py-2 font-sans font-semibold text-[#0F1E17] dark:text-white whitespace-nowrap">
                    {p.namaPoli}
                  </td>
                  <td className="px-3 py-2 text-right text-[#0F1E17] dark:text-white">{p.kunjungan}</td>
                  <td className="px-3 py-2 text-right text-[#55695E] dark:text-[#9BB2A5]">
                    {p.pasienBaru} / {p.pasienLama}
                  </td>
                  <td className={`px-3 py-2 text-right font-semibold ${metricTone(p.wtrjPercent, 80)}`}>
                    {fmtPct(p.wtrjPercent)}
                  </td>
                  <td className="px-3 py-2 text-right text-[#55695E] dark:text-[#9BB2A5]">
                    {fmtMin(p.avgWtrj)}
                  </td>
                  <td className={`px-3 py-2 text-right font-semibold ${metricTone(p.jamBukaPercent, 100)}`}>
                    {fmtPct(p.jamBukaPercent)}
                  </td>
                  <td className={`px-3 py-2 text-right font-semibold ${metricTone(p.idPercent, 100)}`}>
                    {fmtPct(p.idPercent)}
                  </td>
                  <td className={`px-3 py-2 text-right font-semibold ${metricTone(p.rmePercent, 100)}`}>
                    {fmtPct(p.rmePercent)}
                  </td>
                  <td className={`px-3 py-2 text-right font-semibold ${metricTone(p.jatuhPercent, 100)}`}>
                    {fmtPct(p.jatuhPercent)}
                  </td>
                  <td className="px-3 py-2 text-right text-[#55695E] dark:text-[#9BB2A5]">
                    {p.sensusTutupCount}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
