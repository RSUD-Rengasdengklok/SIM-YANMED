import { useMemo, useState } from 'react';
import { Download, FileText, Search } from 'lucide-react';
import {
  formatPctOrTdd,
  type IbsOperation,
  type IbsRefItem,
  type IbsSignatories,
  type IbsTargets,
} from '../shared/ibs';


interface IbsHistoryPanelProps {
  periodeLabel: string;
  tahun: number;
  bulan: number;
  periodOps: IbsOperation[];
  referensi: IbsRefItem[];
  targets: IbsTargets;
  signatories: IbsSignatories;
  onLogReport: (jenis: 'CSV' | 'PDF_INM', catatan: string) => void;
}

type HistoryTab = 'log' | 'rekap22' | 'elektif' | 'cito' | 'infeksius' | 'tunda' | 'inm';

const HISTORY_TABS: Array<{ key: HistoryTab; label: string }> = [
  { key: 'log', label: '1. Log Operasi' },
  { key: 'rekap22', label: '2. Rekap 22 Item KSM' },
  { key: 'elektif', label: '3. Elektif' },
  { key: 'cito', label: '4. Cito & Indeks 10 SDM' },
  { key: 'infeksius', label: '5. Infeksius' },
  { key: 'tunda', label: '6. Tunda & Batal' },
  { key: 'inm', label: '7. Log Validasi INM' },
];

export function IbsHistoryPanel({
  periodeLabel,
  tahun,
  bulan,
  periodOps,
  referensi,
  targets,
  signatories,
  onLogReport,
}: IbsHistoryPanelProps) {
  const [tab, setTab] = useState<HistoryTab>('log');
  const [query, setQuery] = useState('');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return periodOps;
    return periodOps.filter((o) =>
      `${o.idOperasi} ${o.noRm} ${o.namaPasien} ${o.namaTindakanOperasi} ${o.dokterOperator} ${o.ksmSmf} ${o.kodeIcd10}`
        .toLowerCase()
        .includes(q)
    );
  }, [periodOps, query]);

  const ksmNames = useMemo(() => {
    const set = new Set<string>(['Bedah Umum', 'Bedah Kebidanan']);
    filtered.forEach((o) => { if (o.ksmSmf) set.add(o.ksmSmf); });
    return Array.from(set);
  }, [filtered]);

  const rekap22Rows = useMemo(() => {
    const rows: Array<{ no: number; item: string; fn: (o: IbsOperation) => boolean }> = [
      { no: 1, item: 'Total Pasien Terjadwal', fn: () => true },
      { no: 2, item: 'Total Operasi Terlaksana', fn: (o) => o.statusPelaksanaan !== 'Dibatalkan' && o.statusPelaksanaan !== 'Ditunda' },
      { no: 3, item: 'Operasi Elektif', fn: (o) => o.sifatOperasi.toLowerCase().includes('elektif') },
      { no: 4, item: 'Operasi Cito (Dalam Jam Kerja)', fn: (o) => o.sifatOperasi.includes('Dalam Jam') },
      { no: 5, item: 'Operasi Cito (Di Luar Jam / On-Call)', fn: (o) => o.sifatOperasi.includes('Luar Jam') },
      { no: 6, item: 'ODCS (One Day Care Surgery)', fn: (o) => o.sifatOperasi.includes('ODCS') },
      { no: 7, item: 'SC Emergensi Kategori 1', fn: (o) => o.isScEmergensiKat1 },
      { no: 8, item: 'Golongan Operasi Kecil', fn: (o) => o.golonganOperasi.includes('Kecil') },
      { no: 9, item: 'Golongan Operasi Sedang', fn: (o) => o.golonganOperasi.includes('Sedang') },
      { no: 10, item: 'Golongan Operasi Besar', fn: (o) => o.golonganOperasi.includes('Besar') },
      { no: 11, item: 'Golongan Operasi Khusus', fn: (o) => o.golonganOperasi.includes('Khusus') },
      { no: 12, item: 'Luka Operasi Bersih', fn: (o) => o.klasifikasiLuka === 'Operasi Bersih' },
      { no: 13, item: 'Luka Operasi Bersih Tercemar', fn: (o) => o.klasifikasiLuka === 'Operasi Bersih Tercemar' },
      { no: 14, item: 'Luka Operasi Tercemar', fn: (o) => o.klasifikasiLuka === 'Operasi Tercemar' },
      { no: 15, item: 'Luka Operasi Kotor', fn: (o) => o.klasifikasiLuka === 'Operasi Kotor' },
      { no: 16, item: 'Kasus Infeksius', fn: (o) => o.statusInfeksi === 'Infeksius' },
      { no: 17, item: 'Anestesi Umum (General)', fn: (o) => o.jenisAnestesi.includes('Umum') },
      { no: 18, item: 'Anestesi Regional', fn: (o) => o.jenisAnestesi.includes('Regional') },
      { no: 19, item: 'Anestesi Lokal', fn: (o) => o.jenisAnestesi.includes('Lokal') },
      { no: 20, item: 'Pemeriksaan PA (Patologi Anatomi)', fn: (o) => o.pemeriksaanPa },
      { no: 21, item: 'Operasi Ditunda (> 1 Jam / Reschedule)', fn: (o) => o.statusPelaksanaan === 'Ditunda' || o.isDitundaLebih1Jam },
      { no: 22, item: 'Operasi Dibatalkan', fn: (o) => o.statusPelaksanaan === 'Dibatalkan' },
    ];
    return rows.map((r) => {
      const byKsm = ksmNames.map((k) => filtered.filter((o) => o.ksmSmf === k && r.fn(o)).length);
      return { ...r, byKsm, total: byKsm.reduce((a, b) => a + b, 0) };
    });
  }, [filtered, ksmNames]);

  const sdmCitoIndex = useMemo(() => {
    const sdmList = referensi.filter((r) => r.kategori === 'SDM_IBS');
    return sdmList.map((s) => {
      const ops = filtered.filter(
        (o) =>
          o.perawatInstrumen === s.nilai ||
          o.perawatSirkuler === s.nilai ||
          o.penataAnestesi === s.nilai
      );
      const cito = ops.filter((o) => o.sifatOperasi.toLowerCase().includes('cito')).length;
      const citoLuar = ops.filter((o) => o.sifatOperasi.includes('Luar Jam')).length;
      return { kode: s.kode, nama: s.nilai, role: s.subInfo.split('|')[0]?.trim() || 'SDM IBS', total: ops.length, cito, citoLuar };
    });
  }, [referensi, filtered]);

  const dailyInmRows = useMemo(() => {
    const daysInMonth = new Date(Date.UTC(tahun, bulan, 0)).getUTCDate();
    const out: Array<{
      tanggal: string;
      scTotal: number;
      scPatuh: number;
      elTotal: number;
      tundaGt1J: number;
      status: string;
    }> = [];
    for (let d = 1; d <= daysInMonth; d += 1) {
      const tgl = `${tahun}-${String(bulan).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      const dayOps = filtered.filter((o) => o.tglOperasi === tgl);
      const sc = dayOps.filter((o) => o.isScEmergensiKat1 && o.statusPelaksanaan !== 'Dibatalkan');
      const scPatuh = sc.filter((o) => o.durasiTanggapScCitoMenit !== null && o.durasiTanggapScCitoMenit <= targets.scCitoMenit);
      const el = dayOps.filter((o) => o.sifatOperasi.toLowerCase().includes('elektif'));
      const tunda = el.filter((o) => o.isDitundaLebih1Jam);
      out.push({
        tanggal: tgl,
        scTotal: sc.length,
        scPatuh: scPatuh.length,
        elTotal: el.length,
        tundaGt1J: tunda.length,
        status: dayOps.length === 0 ? 'Valid Nihil' : 'Ada Transaksi',
      });
    }
    return out;
  }, [tahun, bulan, filtered, targets.scCitoMenit]);

  const handleCsv = async () => {
    const { downloadIbsOperationsCsv } = await import('../lib/ibsExports');
    downloadIbsOperationsCsv(filtered, periodeLabel);
    onLogReport('CSV', `Ekspor ${filtered.length} baris operasi`);
  };

  const handlePdfInm = async () => {
    const { exportIbsInmPdf } = await import('../lib/ibsExports');
    exportIbsInmPdf(periodeLabel, dailyInmRows, signatories);
    onLogReport('PDF_INM', `Lampiran Validasi INM (${dailyInmRows.length} hari)`);
  };

  const simpleOpsTable = (rows: IbsOperation[], emptyLabel: string) => (
    <div className="overflow-x-auto">
      <table className="w-full text-xs border-collapse">
        <thead>
          <tr className="border-b border-[#DCE7DF] dark:border-[#1E3129] text-left text-[#55695E] dark:text-[#9BB2A5]">
            <th className="py-2 pr-3 font-semibold whitespace-nowrap">Tanggal</th>
            <th className="py-2 pr-3 font-semibold">Pasien & RM</th>
            <th className="py-2 pr-3 font-semibold">Tindakan / ICD-10</th>
            <th className="py-2 px-2 font-semibold whitespace-nowrap">KSM / OK</th>
            <th className="py-2 px-2 font-semibold whitespace-nowrap">Operator</th>
            <th className="py-2 px-2 font-semibold whitespace-nowrap">Metrik</th>
            <th className="py-2 pl-2 text-right font-semibold whitespace-nowrap">Status</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-[#EDF3EE] dark:divide-[#192A22]">
          {rows.length === 0 ? (
            <tr>
              <td colSpan={7} className="py-8 text-center text-[#55695E] dark:text-[#9BB2A5]">{emptyLabel}</td>
            </tr>
          ) : (
            rows.map((o) => (
              <tr key={o.idOperasi} className="hover:bg-[#F6FAF7] dark:hover:bg-[#14231C]">
                <td className="py-2.5 pr-3 font-mono whitespace-nowrap">
                  <div className="font-semibold text-[#0F1E17] dark:text-white">{o.tglOperasi}</div>
                  <div className="text-[11px] text-[#55695E] dark:text-[#9BB2A5]">{o.shiftPelaksanaan.split(' ')[0]}</div>
                </td>
                <td className="py-2.5 pr-3">
                  <div className="font-semibold text-[#0F1E17] dark:text-white">{o.namaPasien}</div>
                  <div className="text-[11px] font-mono text-[#55695E] dark:text-[#9BB2A5]">RM {o.noRm} · {o.caraBayar}</div>
                </td>
                <td className="py-2.5 pr-3 max-w-[260px]">
                  <div className="font-medium text-[#0F1E17] dark:text-white truncate">{o.namaTindakanOperasi}</div>
                  <div className="text-[11px] font-mono text-[#55695E] dark:text-[#9BB2A5]">{o.kodeIcd10 || '-'} · {o.statusInfeksi}</div>
                </td>
                <td className="py-2.5 px-2 whitespace-nowrap text-[#0F1E17] dark:text-white">
                  {o.ksmSmf} · <span className="font-mono">{o.kamarOk}</span>
                </td>
                <td className="py-2.5 px-2 whitespace-nowrap text-[#55695E] dark:text-[#9BB2A5]">{o.dokterOperator}</td>
                <td className="py-2.5 px-2 whitespace-nowrap font-mono text-[11px] text-[#0F1E17] dark:text-white">
                  {o.isScEmergensiKat1
                    ? `SC ${o.durasiTanggapScCitoMenit ?? '-'}m`
                    : o.durasiOperasiMenit !== null
                    ? `${o.durasiOperasiMenit}m`
                    : o.kategoriAlasanTundaBatal || '-'}
                </td>
                <td className="py-2.5 pl-2 text-right whitespace-nowrap font-semibold text-[#15803D] dark:text-[#34D399]">
                  {o.statusPelaksanaan}
                </td>
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  );

  return (
    <div className="rounded-2xl bg-white dark:bg-[#111D18] border border-[#DCE7DF] dark:border-[#1E3129] p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="relative flex-1 min-w-[220px] max-w-sm">
          <Search className="w-3.5 h-3.5 text-[#55695E] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Cari pasien, No. RM, ICD-10, dokter..."
            className="w-full pl-9 pr-3 py-2 rounded-lg border border-[#DCE7DF] dark:border-[#1E3129] bg-[#F6FAF7] dark:bg-[#0B1410] text-xs text-[#0F1E17] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#15803D]/30"
          />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleCsv}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#DCE7DF] dark:border-[#1E3129] text-xs font-semibold text-[#0F1E17] dark:text-white hover:bg-[#F6FAF7] dark:hover:bg-[#172820] whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5 text-[#15803D] dark:text-[#34D399]" />
            Ekspor CSV
          </button>
          <button
            type="button"
            onClick={handlePdfInm}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#15803D] text-white text-xs font-semibold hover:bg-[#116931] whitespace-nowrap shrink-0 cursor-pointer"
          >
            <FileText className="w-3.5 h-3.5" />
            Lampiran PDF INM
          </button>
        </div>
      </div>

      {/* 7 Recap Tabs */}
      <div className="flex flex-wrap gap-1.5 pb-2 border-b border-[#DCE7DF] dark:border-[#1E3129]">
        {HISTORY_TABS.map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => setTab(t.key)}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
              tab === t.key
                ? 'bg-[#15803D] text-white'
                : 'bg-[#F0F6F2] dark:bg-[#172820] text-[#55695E] dark:text-[#9BB2A5] hover:text-[#0F1E17] dark:hover:text-white'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'log' && simpleOpsTable(filtered, 'Tidak ada data operasi pada periode ini.')}

      {tab === 'rekap22' && (
        <div className="overflow-x-auto">
          <table className="w-full text-xs border-collapse">
            <thead>
              <tr className="border-b border-[#DCE7DF] dark:border-[#1E3129] text-[#55695E] dark:text-[#9BB2A5]">
                <th className="py-2 pr-2 text-center font-semibold w-10">No</th>
                <th className="py-2 pr-3 text-left font-semibold">Uraian 22 Item Resmi IBS</th>
                {ksmNames.map((k) => (
                  <th key={k} className="py-2 px-2 text-right font-semibold whitespace-nowrap">{k}</th>
                ))}
                <th className="py-2 pl-2 text-right font-semibold">Total</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EDF3EE] dark:divide-[#192A22]">
              {rekap22Rows.map((r) => (
                <tr key={r.no} className="hover:bg-[#F6FAF7] dark:hover:bg-[#14231C]">
                  <td className="py-2 pr-2 text-center font-mono text-[#55695E] dark:text-[#9BB2A5]">{r.no}</td>
                  <td className="py-2 pr-3 font-medium text-[#0F1E17] dark:text-white">{r.item}</td>
                  {r.byKsm.map((v, i) => (
                    <td key={i} className="py-2 px-2 text-right font-mono tabular-nums text-[#0F1E17] dark:text-white">{v}</td>
                  ))}
                  <td className="py-2 pl-2 text-right font-mono tabular-nums font-bold text-[#15803D] dark:text-[#34D399]">{r.total}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'elektif' &&
        simpleOpsTable(
          filtered.filter((o) => o.sifatOperasi.toLowerCase().includes('elektif')),
          'Tidak ada operasi elektif pada periode ini.'
        )}

      {tab === 'cito' && (
        <div className="space-y-6">
          {simpleOpsTable(
            filtered.filter((o) => o.sifatOperasi.toLowerCase().includes('cito')),
            'Tidak ada operasi Cito pada periode ini.'
          )}
          <div className="pt-4 border-t border-[#DCE7DF] dark:border-[#1E3129]">
            <h4 className="text-xs font-bold text-[#0F1E17] dark:text-white mb-2">
              Indeks Keterlibatan Cito — 10 SDM Resmi IBS
            </h4>
            <div className="overflow-x-auto">
              <table className="w-full text-xs border-collapse">
                <thead>
                  <tr className="border-b border-[#DCE7DF] dark:border-[#1E3129] text-[#55695E] dark:text-[#9BB2A5]">
                    <th className="py-2 pr-3 text-left font-semibold">Kode</th>
                    <th className="py-2 pr-3 text-left font-semibold">Nama Petugas</th>
                    <th className="py-2 pr-3 text-left font-semibold">Peran</th>
                    <th className="py-2 px-2 text-right font-semibold">Total Op</th>
                    <th className="py-2 px-2 text-right font-semibold">Cito</th>
                    <th className="py-2 pl-2 text-right font-semibold">Cito Luar Jam</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EDF3EE] dark:divide-[#192A22]">
                  {sdmCitoIndex.map((s) => (
                    <tr key={s.kode}>
                      <td className="py-2 pr-3 font-mono text-[#55695E] dark:text-[#9BB2A5]">{s.kode}</td>
                      <td className="py-2 pr-3 font-medium text-[#0F1E17] dark:text-white">{s.nama}</td>
                      <td className="py-2 pr-3 text-[#55695E] dark:text-[#9BB2A5]">{s.role}</td>
                      <td className="py-2 px-2 text-right font-mono tabular-nums font-bold text-[#0F1E17] dark:text-white">{s.total}</td>
                      <td className="py-2 px-2 text-right font-mono tabular-nums text-rose-600 dark:text-rose-400">{s.cito}</td>
                      <td className="py-2 pl-2 text-right font-mono tabular-nums text-amber-600 dark:text-amber-400">{s.citoLuar}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {tab === 'infeksius' &&
        simpleOpsTable(
          filtered.filter((o) => o.statusInfeksi === 'Infeksius'),
          'Nihil kasus operasi infeksius pada periode ini.'
        )}

      {tab === 'tunda' &&
        simpleOpsTable(
          filtered.filter(
            (o) =>
              o.statusPelaksanaan === 'Ditunda' ||
              o.statusPelaksanaan === 'Dibatalkan' ||
              o.isDitundaLebih1Jam
          ),
          'Nihil operasi ditunda atau dibatalkan pada periode ini.'
        )}

      {tab === 'inm' && (
        <div className="space-y-3">
          <div className="text-xs text-[#55695E] dark:text-[#9BB2A5]">
            Log harian validasi <strong>SC Emergensi Kat 1 (&lt;= {targets.scCitoMenit} menit)</strong> &amp; <strong>Penundaan Elektif &gt; 1 Jam (INM-06)</strong> bulan berjalan termasuk hari <strong>Valid Nihil</strong>.
            Total SC Kat 1:{' '}
            <span className="font-mono font-bold text-[#0F1E17] dark:text-white">
              {formatPctOrTdd(
                dailyInmRows.reduce((a, r) => a + r.scTotal, 0) > 0
                  ? (dailyInmRows.reduce((a, r) => a + r.scPatuh, 0) /
                      dailyInmRows.reduce((a, r) => a + r.scTotal, 0)) *
                      100
                  : null
              )}
            </span>
          </div>
          <div className="overflow-x-auto max-h-[420px]">
            <table className="w-full text-xs border-collapse">
              <thead className="sticky top-0 bg-white dark:bg-[#111D18]">
                <tr className="border-b border-[#DCE7DF] dark:border-[#1E3129] text-[#55695E] dark:text-[#9BB2A5]">
                  <th className="py-2 pr-3 text-left font-semibold">Tanggal</th>
                  <th className="py-2 px-2 text-right font-semibold">SC Kat 1</th>
                  <th className="py-2 px-2 text-right font-semibold">SC &lt;=30 mnt</th>
                  <th className="py-2 px-2 text-right font-semibold">Jadwal Elektif</th>
                  <th className="py-2 px-2 text-right font-semibold">Tunda &gt;1 Jam</th>
                  <th className="py-2 pl-2 text-right font-semibold">Keterangan</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EDF3EE] dark:divide-[#192A22]">
                {dailyInmRows.map((r) => (
                  <tr key={r.tanggal}>
                    <td className="py-1.5 pr-3 font-mono text-[#0F1E17] dark:text-white">{r.tanggal}</td>
                    <td className="py-1.5 px-2 text-right font-mono tabular-nums">{r.scTotal}</td>
                    <td className="py-1.5 px-2 text-right font-mono tabular-nums text-[#15803D] dark:text-[#34D399] font-semibold">{r.scPatuh}</td>
                    <td className="py-1.5 px-2 text-right font-mono tabular-nums">{r.elTotal}</td>
                    <td className="py-1.5 px-2 text-right font-mono tabular-nums text-amber-600 dark:text-amber-400">{r.tundaGt1J}</td>
                    <td className={`py-1.5 pl-2 text-right text-[11px] font-semibold ${r.status === 'Valid Nihil' ? 'text-[#55695E] dark:text-[#9BB2A5]' : 'text-[#15803D] dark:text-[#34D399]'}`}>
                      {r.status}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
