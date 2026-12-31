import React, { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  LabelList,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  PONEK_MONTH_NAMES,
  PONEK_MONTH_SHORT,
  PonekAnalyticsResult,
  PonekAnnualBreakdown,
  PonekMutuEval,
  PonekPeriodeTipe,
  PonekScopeMode,
} from '../shared/ponek';

const BREAKDOWN_TABS: Array<{ key: keyof PonekAnnualBreakdown; label: string }> = [
  { key: 'shift', label: 'Shift' },
  { key: 'triase', label: 'Triase PONEK' },
  { key: 'persalinan', label: 'Persalinan VK' },
  { key: 'kategoriSC', label: 'Kategori SC (I-III)' },
  { key: 'kinerjaVK', label: 'Kinerja VK PONEK' },
  { key: 'asalRujukan', label: 'Asal Rujukan' },
  { key: 'jaminan', label: 'Jaminan' },
];

interface PonekDashboardPanelProps {
  analytics: PonekAnalyticsResult;
  cakupan: PonekScopeMode;
  onCakupanChange: (next: PonekScopeMode) => void;
  tipePeriode: PonekPeriodeTipe;
  onTipePeriodeChange: (next: PonekPeriodeTipe) => void;
  tahun: number;
  onTahunChange: (next: number) => void;
  bulan: number;
  onBulanChange: (next: number) => void;
  triwulan: 'Q1' | 'Q2' | 'Q3' | 'Q4';
  onTriwulanChange: (next: 'Q1' | 'Q2' | 'Q3' | 'Q4') => void;
}

const PIE_COLORS = ['#1D4ED8', '#059669', '#0284C7', '#D97706', '#64748B', '#0D9488'];

function fmtMutuValue(ev: PonekMutuEval): string {
  if (ev.status === 'TDD' || ev.capaian === null) return 'TDD';
  return `${ev.capaian.toFixed(1)}%`;
}

function statusClass(status: PonekMutuEval['status']): string {
  if (status === 'TERCAPAI') return 'text-emerald-700 dark:text-emerald-400';
  if (status === 'EVALUASI') return 'text-amber-700 dark:text-amber-400';
  return 'text-slate-500 dark:text-slate-400';
}

function statusLabel(status: PonekMutuEval['status']): string {
  if (status === 'TERCAPAI') return 'Tercapai';
  if (status === 'EVALUASI') return 'Evaluasi';
  return 'TDD (Nihil Kasus)';
}

export function PonekDashboardPanel({
  analytics,
  cakupan,
  onCakupanChange,
  tipePeriode,
  onTipePeriodeChange,
  tahun,
  onTahunChange,
  bulan,
  onBulanChange,
  triwulan,
  onTriwulanChange,
}: PonekDashboardPanelProps) {
  const i8 = analytics.indikator8;
  const sc = analytics.rekapKategoriSc;
  const [breakdownKey, setBreakdownKey] = useState<keyof PonekAnnualBreakdown>('kategoriSC');
  const activeMatrixRows = analytics.annualBreakdown?.[breakdownKey] || [];

  const mutuCards = useMemo(
    () => [
      {
        code: 'INM / IMU 1',
        title: 'Waktu Tanggap SC Emergensi Kat I ≤ 30 mnt',
        eval: i8.m1_scCito,
        targetLabel: 'Target ≥ 80%',
        note: 'PMKP INM-04 ≥80% · IMU-VK-01 profil lokal 100%',
      },
      {
        code: 'IMU 2',
        title: 'Penanganan PEB / Eklamsia Sesuai SPO',
        eval: i8.m2_pebSpo,
        targetLabel: 'Target 100%',
        note: 'Protokol MgSO4 & antihipertensi lengkap',
      },
      {
        code: 'SPM 3',
        title: 'Response Time IGD PONEK ≤ 5 Menit',
        eval: i8.m3_respTime,
        targetLabel: 'Target 100%',
        note: i8.m3_respTime.avgMenit !== null && i8.m3_respTime.avgMenit !== undefined
          ? `Rata-rata ${i8.m3_respTime.avgMenit} mnt`
          : 'Mendukung lintas tengah malam',
      },
      {
        code: 'SPM 4a / 4b / 4c',
        title: 'Kematian Ibu (Perdarahan / PEB / Sepsis)',
        eval: i8.m4_kematianIbu.perdarahan,
        targetLabel: '≤1% / ≤30% / ≤0,2%',
        note: `PEB: ${fmtMutuValue(i8.m4_kematianIbu.peb)} · Sepsis: ${fmtMutuValue(i8.m4_kematianIbu.sepsis)} · Total: ${i8.m4_kematianIbu.totalMeninggal}`,
      },
      {
        code: 'SPM 5',
        title: 'Angka Persalinan Seksio Sesarea (SC Rate)',
        eval: i8.m5_scRate,
        targetLabel: 'Target ≤ 20%',
        note: 'Rasio SC dari persalinan definitif',
      },
      {
        code: 'IMU 6a & 6b',
        title: 'Asuhan VK Lengkap & IMD 1 Jam',
        eval: i8.m6_asuhanVk,
        targetLabel: 'Asuhan 100% · IMD ≥80%',
        note: `IMD 1 Jam: ${fmtMutuValue(i8.m6_imd)} (${i8.m6_imd.num}/${i8.m6_imd.denum})`,
      },
      {
        code: 'SPM 7',
        title: 'Kompetensi Tim PONEK Terlatih',
        eval: i8.m7_timTerlatih,
        targetLabel: 'Target 100%',
        note: `${i8.m7_timTerlatih.num} dari ${i8.m7_timTerlatih.denum} bidan bersertifikat`,
      },
      {
        code: 'SPM 8a & 8b',
        title: 'KB Pasca Salin & Kepuasan Pasien (IKM)',
        eval: i8.m8_kepuasan,
        targetLabel: 'KB 100% · IKM ≥80%',
        note: `KB Pasca Salin: ${fmtMutuValue(i8.m8_kb)} (${i8.m8_kb.num}/${i8.m8_kb.denum})`,
      },
    ],
    [i8]
  );

  const mutuChartData = useMemo(
    () => [
      { name: 'SC Cito', capaian: i8.m1_scCito.capaian ?? 0, target: 80, label: fmtMutuValue(i8.m1_scCito) },
      { name: 'PEB SPO', capaian: i8.m2_pebSpo.capaian ?? 0, target: 100, label: fmtMutuValue(i8.m2_pebSpo) },
      { name: 'Resp ≤5m', capaian: i8.m3_respTime.capaian ?? 0, target: 100, label: fmtMutuValue(i8.m3_respTime) },
      { name: 'SC Rate', capaian: i8.m5_scRate.capaian ?? 0, target: 20, label: fmtMutuValue(i8.m5_scRate) },
      { name: 'Asuhan VK', capaian: i8.m6_asuhanVk.capaian ?? 0, target: 100, label: fmtMutuValue(i8.m6_asuhanVk) },
      { name: 'IMD 1J', capaian: i8.m6_imd.capaian ?? 0, target: 80, label: fmtMutuValue(i8.m6_imd) },
      { name: 'SDM Latih', capaian: i8.m7_timTerlatih.capaian ?? 0, target: 100, label: fmtMutuValue(i8.m7_timTerlatih) },
      { name: 'IKM', capaian: i8.m8_kepuasan.capaian ?? 0, target: 80, label: fmtMutuValue(i8.m8_kepuasan) },
    ],
    [i8]
  );

  const topRujukanChart = useMemo(
    () =>
      analytics.topRujukan.slice(0, 8).map((r) => ({
        nama: r.nama.replace('Puskesmas ', 'PKM ').slice(0, 22),
        full: r.nama,
        jumlah: r.jumlah,
      })),
    [analytics.topRujukan]
  );

  return (
    <div className="space-y-6">
      {/* Toolbar filter cakupan & periode */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3 pb-4 border-b border-slate-200 dark:border-[#1E3328]">
        <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-[#13201A] w-fit">
          {([
            { id: 'GABUNGAN', label: 'Gabungan' },
            { id: 'IGD_PONEK', label: 'IGD PONEK' },
            { id: 'VK_BERSALIN', label: 'VK Bersalin' },
          ] as const).map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => onCakupanChange(opt.id)}
              className={`px-3.5 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                cakupan === opt.id
                  ? opt.id === 'VK_BERSALIN'
                    ? 'bg-blue-600 text-white'
                    : 'bg-emerald-600 text-white'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={tipePeriode}
            onChange={(e) => onTipePeriodeChange(e.target.value as PonekPeriodeTipe)}
            className="h-9 px-3 rounded-lg text-xs font-semibold bg-white dark:bg-[#111C17] border border-slate-200 dark:border-[#243B30] text-slate-800 dark:text-slate-100"
          >
            <option value="BULANAN">Bulanan</option>
            <option value="TRIWULAN">Triwulanan</option>
            <option value="TAHUNAN">Tahunan</option>
          </select>

          {tipePeriode === 'BULANAN' && (
            <select
              value={bulan}
              onChange={(e) => onBulanChange(Number(e.target.value))}
              className="h-9 px-3 rounded-lg text-xs font-semibold bg-white dark:bg-[#111C17] border border-slate-200 dark:border-[#243B30] text-slate-800 dark:text-slate-100"
            >
              {PONEK_MONTH_NAMES.map((m, idx) => (
                <option key={m} value={idx + 1}>
                  {m}
                </option>
              ))}
            </select>
          )}

          {tipePeriode === 'TRIWULAN' && (
            <select
              value={triwulan}
              onChange={(e) => onTriwulanChange(e.target.value as 'Q1' | 'Q2' | 'Q3' | 'Q4')}
              className="h-9 px-3 rounded-lg text-xs font-semibold bg-white dark:bg-[#111C17] border border-slate-200 dark:border-[#243B30] text-slate-800 dark:text-slate-100"
            >
              <option value="Q1">Triwulan I (Q1)</option>
              <option value="Q2">Triwulan II (Q2)</option>
              <option value="Q3">Triwulan III (Q3)</option>
              <option value="Q4">Triwulan IV (Q4)</option>
            </select>
          )}

          <select
            value={tahun}
            onChange={(e) => onTahunChange(Number(e.target.value))}
            className="h-9 px-3 rounded-lg text-xs font-semibold font-mono tabular-nums bg-white dark:bg-[#111C17] border border-slate-200 dark:border-[#243B30] text-slate-800 dark:text-slate-100"
          >
            {[tahun - 1, tahun, tahun + 1].map((yr) => (
              <option key={yr} value={yr}>
                {yr}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Ringkasan KPI Utama */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        <div className="rounded-xl bg-white dark:bg-[#111C17] border border-slate-200 dark:border-[#1E3328] p-4">
          <p className="text-xs text-slate-500 dark:text-slate-400">Kunjungan IGD PONEK</p>
          <p className="mt-1.5 text-2xl font-bold font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
            {analytics.summary.totalPonek}
          </p>
          <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
            Triase &amp; stabilisasi kegawatdaruratan
          </p>
        </div>
        <div className="rounded-xl bg-white dark:bg-[#111C17] border border-slate-200 dark:border-[#1E3328] p-4">
          <p className="text-xs text-slate-500 dark:text-slate-400">Transfer 1-Klik ke VK</p>
          <p className="mt-1.5 text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-white">
            {analytics.summary.totalTransferVk}
          </p>
          <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">Alur terhubung PONEK → VK</p>
        </div>
        <div className="rounded-xl bg-white dark:bg-[#111C17] border border-blue-200/80 dark:border-blue-900/60 p-4">
          <p className="text-xs text-slate-500 dark:text-slate-400">Kunjungan Kamar VK</p>
          <p className="mt-1.5 text-2xl font-bold font-mono tabular-nums text-blue-700 dark:text-blue-400">
            {analytics.summary.totalVk}
          </p>
          <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
            SC Kat I: <strong>{sc.kat1}</strong> · Kat II/III: <strong>{sc.kat2 + sc.kat3}</strong> · KB: <strong>{i8.m8_kb.num}</strong>
          </p>
        </div>
        <div className="rounded-xl bg-white dark:bg-[#111C17] border border-blue-200/80 dark:border-blue-900/60 p-4">
          <p className="text-xs text-slate-500 dark:text-slate-400">Persalinan Definitif</p>
          <p className="mt-1.5 text-2xl font-bold font-mono tabular-nums text-blue-700 dark:text-blue-400">
            {analytics.summary.totalPersalinan}
          </p>
          <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">Non-observasi &amp; non-kuret</p>
        </div>
        <div className="rounded-xl bg-white dark:bg-[#111C17] border border-slate-200 dark:border-[#1E3328] p-4 col-span-2 lg:col-span-1">
          <p className="text-xs text-slate-500 dark:text-slate-400">Bayi Lahir</p>
          <p className="mt-1.5 text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-white">
            {analytics.summary.luaranBayi.totalBayi}
          </p>
          <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
            Bugar {analytics.summary.luaranBayi.hidupBugar} · Asfiksia {analytics.summary.luaranBayi.asfiksia} · BBLR{' '}
            {analytics.summary.luaranBayi.bblr + analytics.summary.luaranBayi.bblsr}
          </p>
        </div>
      </div>

      {/* 8 Indikator Mutu Resmi (Logika TDD) */}
      <div>
        <div className="flex flex-wrap items-baseline justify-between gap-2 mb-3">
          <h3 className="text-sm font-bold text-slate-900 dark:text-white">
            8 Indikator Mutu Resmi PONEK &amp; VK ({analytics.meta.labelPeriode})
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Pembagi nol otomatis ditampilkan sebagai TDD (Tidak Dapat Dinilai)
          </p>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
          {mutuCards.map((c) => (
            <div
              key={c.code}
              className="rounded-xl bg-white dark:bg-[#111C17] border border-slate-200 dark:border-[#1E3328] p-4 flex flex-col justify-between gap-2"
            >
              <div>
                <div className="flex items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                  <span className="font-mono font-semibold">{c.code}</span>
                  <span className={`font-semibold ${statusClass(c.eval.status)}`}>{statusLabel(c.eval.status)}</span>
                </div>
                <p className="mt-1.5 text-xs font-semibold text-slate-800 dark:text-slate-100 leading-snug">{c.title}</p>
              </div>
              <div>
                <div className="flex items-baseline justify-between gap-2">
                  <span className="text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-white">
                    {fmtMutuValue(c.eval)}
                  </span>
                  <span className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
                    {c.eval.num}/{c.eval.denum}
                  </span>
                </div>
                <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                  {c.targetLabel} · {c.note}
                </p>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* 4 Grafik Interaktif Berlabel Angka */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Grafik 1: Tren PONEK vs VK */}
        <div className="rounded-xl bg-white dark:bg-[#111C17] border border-slate-200 dark:border-[#1E3328] p-4">
          <div className="mb-3">
            <h4 className="text-sm font-bold text-slate-900 dark:text-white">Tren Kunjungan PONEK vs VK ({tahun})</h4>
            <p className="text-xs text-slate-500 dark:text-slate-400">Emerald: IGD Kebidanan/PONEK · Biru: Kamar Bersalin VK</p>
          </div>
          <div className="h-[260px]">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={analytics.trenBulanan} margin={{ top: 18, right: 16, left: -12, bottom: 4 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" strokeOpacity={0.5} />
                <XAxis dataKey="bulan" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} allowDecimals={false} />
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Line type="monotone" dataKey="ponek" name="IGD PONEK" stroke="#059669" strokeWidth={2.5} dot={{ r: 3 }}>
                  <LabelList dataKey="ponek" position="top" fontSize={10} fill="#059669" />
                </Line>
                <Line type="monotone" dataKey="vk" name="VK Bersalin" stroke="#1D4ED8" strokeWidth={2.5} dot={{ r: 3 }}>
                  <LabelList dataKey="vk" position="bottom" fontSize={10} fill="#1D4ED8" />
                </Line>
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Grafik 2: Komposisi Jenis Persalinan */}
        <div className="rounded-xl bg-white dark:bg-[#111C17] border border-slate-200 dark:border-[#1E3328] p-4">
          <div className="mb-3">
            <h4 className="text-sm font-bold text-slate-900 dark:text-white">Komposisi Jenis Persalinan VK</h4>
            <p className="text-xs text-slate-500 dark:text-slate-400">{analytics.meta.labelPeriode}</p>
          </div>
          <div className="h-[260px]">
            {analytics.jenisPersalinanVk.length === 0 ? (
              <div className="h-full flex items-center justify-center text-xs text-slate-500 dark:text-slate-400">
                Belum ada data persalinan VK pada periode ini.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={analytics.jenisPersalinanVk}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="48%"
                    outerRadius={82}
                    label={({ value }) => String(value)}
                  >
                    {analytics.jenisPersalinanVk.map((entry, idx) => (
                      <Cell key={entry.name} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip />
                  <Legend wrapperStyle={{ fontSize: 10 }} />
                </PieChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        {/* Grafik 3: Capaian Mutu vs Target */}
        <div className="rounded-xl bg-white dark:bg-[#111C17] border border-slate-200 dark:border-[#1E3328] p-4">
          <div className="mb-3">
            <h4 className="text-sm font-bold text-slate-900 dark:text-white">Capaian Indikator Mutu vs Target (%)</h4>
            <p className="text-xs text-slate-500 dark:text-slate-400">Nilai nol pada periode tanpa kasus tergolong TDD</p>
          </div>
          <div className="h-[260px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={mutuChartData} margin={{ top: 18, right: 12, left: -12, bottom: 4 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" strokeOpacity={0.5} />
                <XAxis dataKey="name" tick={{ fontSize: 10 }} />
                <YAxis domain={[0, 110]} tick={{ fontSize: 11 }} />
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Bar dataKey="capaian" name="Capaian (%)" fill="#059669" radius={[4, 4, 0, 0]}>
                  <LabelList dataKey="capaian" position="top" fontSize={9.5} />
                </Bar>
                <Bar dataKey="target" name="Target (%)" fill="#94A3B8" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Grafik 4: Top Jejaring Rujukan */}
        <div className="rounded-xl bg-white dark:bg-[#111C17] border border-slate-200 dark:border-[#1E3328] p-4">
          <div className="mb-3">
            <h4 className="text-sm font-bold text-slate-900 dark:text-white">Top Jejaring Rujukan Maternal</h4>
            <p className="text-xs text-slate-500 dark:text-slate-400">15 Puskesmas Karawang Utara, BPM &amp; Datang Sendiri</p>
          </div>
          <div className="h-[260px]">
            {topRujukanChart.length === 0 ? (
              <div className="h-full flex items-center justify-center text-xs text-slate-500 dark:text-slate-400">
                Belum ada data rujukan pada periode ini.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={topRujukanChart} layout="vertical" margin={{ top: 4, right: 28, left: 10, bottom: 4 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" strokeOpacity={0.5} />
                  <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11 }} />
                  <YAxis type="category" dataKey="nama" width={125} tick={{ fontSize: 10 }} />
                  <Tooltip />
                  <Bar dataKey="jumlah" name="Kasus" fill="#1D4ED8" radius={[0, 4, 4, 0]}>
                    <LabelList dataKey="jumlah" position="right" fontSize={10} />
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>
      </div>

      {/* Matriks Breakdown 12 Bulan */}
      <div className="rounded-xl bg-white dark:bg-[#111C17] border border-slate-200 dark:border-[#1E3328] p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h4 className="text-sm font-bold text-slate-900 dark:text-white">
              Matriks Breakdown 12 Bulan ({tahun})
            </h4>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Distribusi tahunan lintas shift, triase, jenis persalinan, SC Kategori I–III &amp; 7 butir Kinerja VK PONEK
            </p>
          </div>
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
            {BREAKDOWN_TABS.map((t) => (
              <button
                key={t.key}
                type="button"
                onClick={() => setBreakdownKey(t.key)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer ${
                  breakdownKey === t.key
                    ? 'bg-emerald-600 text-white'
                    : 'bg-slate-100 dark:bg-[#162720] text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-[#1E3328] text-left text-slate-500 dark:text-slate-400">
                <th className="py-2 pr-3 min-w-[200px]">Kategori / Uraian</th>
                {PONEK_MONTH_SHORT.map((m) => (
                  <th key={m} className="py-2 px-1.5 text-right font-mono">{m}</th>
                ))}
                <th className="py-2 pl-3 text-right font-bold text-slate-700 dark:text-slate-200">Total</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-[#1A2D24]">
              {activeMatrixRows.map((row) => (
                <tr key={row.label}>
                  <td className="py-2 pr-3 font-medium text-slate-800 dark:text-slate-200">{row.label}</td>
                  {row.months.map((val, i) => (
                    <td
                      key={`${row.label}-${i}`}
                      className={`py-2 px-1.5 text-right font-mono tabular-nums ${
                        val > 0 ? 'text-slate-900 dark:text-white font-semibold' : 'text-slate-300 dark:text-slate-600'
                      }`}
                    >
                      {val}
                    </td>
                  ))}
                  <td className="py-2 pl-3 text-right font-mono tabular-nums font-bold text-emerald-700 dark:text-emerald-400">
                    {row.total}
                  </td>
                </tr>
              ))}
              {activeMatrixRows.length === 0 && (
                <tr>
                  <td colSpan={14} className="py-6 text-center text-slate-400">
                    Belum ada data pada dimensi ini untuk tahun {tahun}.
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
