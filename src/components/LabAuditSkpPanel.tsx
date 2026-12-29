import { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Download,
  Plus,
  ShieldCheck,
  Trash2,
  XCircle,
} from 'lucide-react';
import { apiFetch } from '../lib/api';

import {
  formatDateIdDisplay,
  formatPctTdd,
  getLabWibToday,
  LAB_SKP_MOMEN_OPTIONS,
  normalizeTime24,
  safeRateTdd,
  type LabAuditSkpJenis,
  type LabStateBundle,
} from '../shared/lab';

interface LabAuditSkpPanelProps {
  state: LabStateBundle;
  filterYear: number;
  filterMonth: number;
  canWrite: boolean;
  canDelete: boolean;
  onRefresh: () => void;
  onToast: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

const MONTHS = [
  'Semua Bulan',
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
];

const SKP_DEFS: Array<{ kode: 'SKP 1' | 'SKP 2' | 'SKP 3' | 'SKP 5' | 'SKP 6'; nama: string; desc: string }> = [
  { kode: 'SKP 1', nama: 'Identifikasi Pasien', desc: '4 syarat PMKP: Nama, Tgl Lahir, Verbal & Visual' },
  { kode: 'SKP 2', nama: 'Komunikasi Efektif (TBAK)', desc: 'Otomatis sinkron dari Log Nilai Kritis TBAK' },
  { kode: 'SKP 3', nama: 'Keamanan Reagen & B3', desc: 'Pelabelan, suhu, tanggal ED & limbah B3' },
  { kode: 'SKP 5', nama: '5 Momen WHO & APD', desc: 'Kebersihan tangan & APD lengkap petugas' },
  { kode: 'SKP 6', nama: 'Risiko Pasien Jatuh', desc: 'Asesmen & pendampingan ruang flebotomi' },
];

export function LabAuditSkpPanel({
  state,
  filterYear,
  filterMonth,
  canWrite,
  canDelete,
  onRefresh,
  onToast,
}: LabAuditSkpPanelProps) {
  const today = getLabWibToday();
  const [fMonth, setFMonth] = useState<number>(filterMonth);
  const [fYear, setFYear] = useState<number>(filterYear);
  const [jenisFilter, setJenisFilter] = useState<'ALL' | 'SKP 1' | 'SKP 2' | 'SKP 3' | 'SKP 5' | 'SKP 6'>('ALL');
  const [petugasFilter, setPetugasFilter] = useState<string>('ALL');

  // Form state
  const [jenisForm, setJenisForm] = useState<LabAuditSkpJenis>('SKP 1');
  const [tanggal, setTanggal] = useState(today);
  const [jam, setJam] = useState('08:30:00');
  const [namaPetugas, setNamaPetugas] = useState(
    state.referensi.find((r) => r.kategori === 'ANALIS_ATLM')?.nilai || ''
  );
  const [profesi, setProfesi] = useState('Analis Lab (ATLM)');
  const [unit, setUnit] = useState('Laboratorium Sentral');
  const [noRm, setNoRm] = useState('');
  const [namaPasien, setNamaPasien] = useState('');
  const [momen, setMomen] = useState(LAB_SKP_MOMEN_OPTIONS['SKP 1'][0]);
  const [tanyaNama, setTanyaNama] = useState<'Ya' | 'Tidak'>('Ya');
  const [tanyaTgl, setTanyaTgl] = useState<'Ya' | 'Tidak'>('Ya');
  const [caraVerbal, setCaraVerbal] = useState<'Ya' | 'Tidak'>('Ya');
  const [caraVisual, setCaraVisual] = useState<'Ya' | 'Tidak'>('Ya');
  const [metodeLain, setMetodeLain] = useState('');
  const [statusLain, setStatusLain] = useState<'Patuh' | 'Tidak Patuh'>('Patuh');
  const [ket, setKet] = useState('');
  const [saving, setSaving] = useState(false);

  const atlmOptions = useMemo(
    () => state.referensi.filter((r) => r.kategori === 'ANALIS_ATLM').map((r) => r.nilai),
    [state.referensi]
  );

  const allAudit = state.auditSkp || [];
  const allKritis = state.kritisLogs || [];

  const periodAudit = useMemo(
    () =>
      allAudit.filter((a) => a.tahun === fYear && (fMonth === 0 || a.periodeBulan === fMonth)),
    [allAudit, fYear, fMonth]
  );

  const periodKritis = useMemo(
    () =>
      allKritis.filter((k) => k.tahun === fYear && (fMonth === 0 || k.periodeBulan === fMonth)),
    [allKritis, fYear, fMonth]
  );

  const skpSummary = useMemo(() => {
    const nkDen = periodKritis.length;
    const nkNum = periodKritis.filter((k) => k.statusKepatuhan30Mnt === 'Patuh').length;
    return SKP_DEFS.map((d) => {
      if (d.kode === 'SKP 2') {
        return { ...d, sumber: 'Otomatis TBAK', num: nkNum, den: nkDen, pct: safeRateTdd(nkNum, nkDen) };
      }
      const list = periodAudit.filter((r) => r.jenisSkp === d.kode);
      const den = list.length;
      const num = list.filter((r) => r.statusKepatuhan === 'Patuh').length;
      return { ...d, sumber: 'Observasi Petugas', num, den, pct: safeRateTdd(num, den) };
    });
  }, [periodAudit, periodKritis]);

  const petugasList = useMemo(() => {
    const s = new Set<string>();
    periodAudit.forEach((a) => {
      if (a.namaPetugas) s.add(a.namaPetugas);
    });
    return Array.from(s).sort();
  }, [periodAudit]);

  const filtered = useMemo(
    () =>
      periodAudit
        .filter((r) => {
          if (jenisFilter !== 'ALL' && jenisFilter !== 'SKP 2' && r.jenisSkp !== jenisFilter) return false;
          if (petugasFilter !== 'ALL' && r.namaPetugas !== petugasFilter) return false;
          return true;
        })
        .sort((a, b) => `${b.tanggalObservasi} ${b.jamObservasi}`.localeCompare(`${a.tanggalObservasi} ${a.jamObservasi}`)),
    [periodAudit, jenisFilter, petugasFilter]
  );

  const rekapPerPetugas = useMemo(() => {
    const map = new Map<string, { nama: string; profesi: string; patuh: number; total: number }>();
    periodAudit.forEach((r) => {
      if (jenisFilter !== 'ALL' && jenisFilter !== 'SKP 2' && r.jenisSkp !== jenisFilter) return;
      const cur = map.get(r.namaPetugas) || { nama: r.namaPetugas, profesi: r.profesiPetugas, patuh: 0, total: 0 };
      cur.total += 1;
      if (r.statusKepatuhan === 'Patuh') cur.patuh += 1;
      map.set(r.namaPetugas, cur);
    });
    return Array.from(map.values())
      .map((x) => ({ ...x, pct: safeRateTdd(x.patuh, x.total) }))
      .sort((a, b) => b.total - a.total);
  }, [periodAudit, jenisFilter]);

  const rekapPerMomen = useMemo(() => {
    const map = new Map<string, { momen: string; patuh: number; total: number }>();
    periodAudit.forEach((r) => {
      if (jenisFilter !== 'ALL' && jenisFilter !== 'SKP 2' && r.jenisSkp !== jenisFilter) return;
      const key = `${r.jenisSkp} · ${r.momenObservasi}`;
      const cur = map.get(key) || { momen: key, patuh: 0, total: 0 };
      cur.total += 1;
      if (r.statusKepatuhan === 'Patuh') cur.patuh += 1;
      map.set(key, cur);
    });
    return Array.from(map.values())
      .map((x) => ({ ...x, pct: safeRateTdd(x.patuh, x.total) }))
      .sort((a, b) => b.total - a.total);
  }, [periodAudit, jenisFilter]);

  const autoSkp1Status =
    tanyaNama === 'Ya' && tanyaTgl === 'Ya' && caraVerbal === 'Ya' && caraVisual === 'Ya'
      ? 'Patuh'
      : 'Tidak Patuh';
  const autoSkp1Metode =
    caraVerbal === 'Ya' && caraVisual === 'Ya'
      ? 'Verbal & Visual'
      : caraVerbal === 'Ya'
        ? 'Verbal'
        : caraVisual === 'Ya'
          ? 'Visual'
          : 'Tidak Dilakukan';

  const handleJenisFormChange = (next: LabAuditSkpJenis) => {
    setJenisForm(next);
    setMomen(LAB_SKP_MOMEN_OPTIONS[next][0]);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canWrite) return;
    if (!namaPetugas.trim() || !momen.trim()) {
      onToast('Nama Petugas dan Momen Observasi wajib diisi.', 'error');
      return;
    }
    setSaving(true);
    try {
      await apiFetch('/api/lab/audit-skp', {
        method: 'POST',
        body: JSON.stringify({
          tanggalObservasi: tanggal,
          jamObservasi: normalizeTime24(jam) || '08:30:00',
          jenisSkp: jenisForm,
          namaPetugas: namaPetugas.trim(),
          profesiPetugas: profesi,
          unitRuangan: unit.trim() || 'Laboratorium',
          noRmPasien: noRm.trim(),
          namaPasien: namaPasien.trim(),
          momenObservasi: momen,
          tanyaNama: jenisForm === 'SKP 1' ? tanyaNama : '',
          tanyaTglLahir: jenisForm === 'SKP 1' ? tanyaTgl : '',
          caraVerbal: jenisForm === 'SKP 1' ? caraVerbal : '',
          caraVisual: jenisForm === 'SKP 1' ? caraVisual : '',
          metodeTindakan: jenisForm === 'SKP 1' ? autoSkp1Metode : metodeLain.trim(),
          statusKepatuhan: jenisForm === 'SKP 1' ? autoSkp1Status : statusLain,
          keteranganTambahan: ket.trim(),
        }),
      });
      setNoRm('');
      setNamaPasien('');
      setKet('');
      setMetodeLain('');
      onToast(`Observasi ${jenisForm} untuk ${namaPetugas.trim()} berhasil disimpan.`, 'success');
      onRefresh();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Gagal menyimpan audit SKP.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!canDelete) return;
    try {
      await apiFetch(`/api/lab/audit-skp/${encodeURIComponent(id)}`, { method: 'DELETE' });
      onToast('Observasi audit SKP dihapus.', 'info');
      onRefresh();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Gagal menghapus observasi audit SKP.', 'error');
    }
  };

  const handleExportCsv = async () => {
    const { downloadLabCsv } = await import('../lib/labExports');
    const headers = [
      'ID Audit',
      'Tanggal',
      'Jam',
      'Jenis SKP',
      'Nama Petugas',
      'Profesi',
      'Unit Ruangan',
      'No RM Pasien',
      'Nama Pasien',
      'Momen Observasi',
      'Tanya Nama',
      'Tanya Tgl Lahir',
      'Verbal',
      'Visual',
      'Metode Tindakan',
      'Status Kepatuhan',
      'Keterangan',
      'Auditor',
    ];
    const rows = filtered.map((r) => [
      r.idAudit,
      formatDateIdDisplay(r.tanggalObservasi),
      r.jamObservasi,
      r.jenisSkp,
      r.namaPetugas,
      r.profesiPetugas,
      r.unitRuangan,
      r.noRmPasien || '-',
      r.namaPasien || '-',
      r.momenObservasi,
      r.tanyaNama || '-',
      r.tanyaTglLahir || '-',
      r.caraVerbal || '-',
      r.caraVisual || '-',
      r.metodeTindakan || '-',
      r.statusKepatuhan,
      r.keteranganTambahan || '-',
      r.auditor,
    ]);
    const label = fMonth > 0 ? `${fYear}_${String(fMonth).padStart(2, '0')}` : `${fYear}_TAHUNAN`;
    downloadLabCsv(`DATA_OBSERVASI_AUDIT_SKP_LAB_${label}.csv`, headers, rows);
    onToast(`CSV Audit SKP (${rows.length} observasi) berhasil diunduh.`, 'success');
  };

  return (
    <div className="space-y-4">
      {/* 5 SKP Summary Cards */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
        {skpSummary.map((s) => {
          const active = jenisFilter === s.kode;
          return (
            <button
              key={s.kode}
              type="button"
              onClick={() => setJenisFilter(active ? 'ALL' : s.kode)}
              className={`rounded-xl border p-3.5 text-left transition ${
                active
                  ? 'border-[#064E3B] bg-emerald-50/80 dark:border-emerald-400 dark:bg-emerald-950/50'
                  : 'border-emerald-900/10 bg-white hover:bg-emerald-50/40 dark:border-white/10 dark:bg-[#0D1A15] dark:hover:bg-white/[0.03]'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="font-mono text-[11px] font-bold text-[#0F766E] dark:text-teal-300">{s.kode}</span>
                <span className="text-[10px] text-slate-400">{s.num}/{s.den}</span>
              </div>
              <p className="mt-1 text-xs font-semibold text-slate-900 dark:text-slate-100">{s.nama}</p>
              <p className={`mt-1.5 font-mono text-xl font-bold tabular-nums ${s.pct === null ? 'text-slate-400' : s.pct >= 100 ? 'text-[#15803D] dark:text-[#34D399]' : 'text-rose-600 dark:text-rose-400'}`}>
                {formatPctTdd(s.pct)}
              </p>
              <p className="mt-0.5 text-[10px] text-slate-500 dark:text-slate-400">{s.sumber}</p>
            </button>
          );
        })}
      </div>

      {/* Filters & Export */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-900/10 bg-white p-3.5 dark:border-white/10 dark:bg-[#0D1A15]">
        <div className="flex flex-wrap items-center gap-2">
          <select value={fMonth} onChange={(e) => setFMonth(Number(e.target.value))} className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs dark:border-white/10 dark:bg-[#09130F] dark:text-slate-100">
            {MONTHS.map((m, idx) => <option key={m} value={idx}>{m}</option>)}
          </select>
          <select value={fYear} onChange={(e) => setFYear(Number(e.target.value))} className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-mono text-xs tabular-nums dark:border-white/10 dark:bg-[#09130F] dark:text-slate-100">
            {[2025, 2026, 2027].map((y) => <option key={y} value={y}>{y}</option>)}
          </select>
          <select value={jenisFilter} onChange={(e) => setJenisFilter(e.target.value as typeof jenisFilter)} className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs dark:border-white/10 dark:bg-[#09130F] dark:text-slate-100">
            <option value="ALL">Semua SKP (1, 3, 5, 6)</option>
            <option value="SKP 1">SKP 1 — Identifikasi Pasien</option>
            <option value="SKP 2">SKP 2 — Nilai Kritis TBAK (Otomatis)</option>
            <option value="SKP 3">SKP 3 — Reagen & B3</option>
            <option value="SKP 5">SKP 5 — Hand Hygiene & APD</option>
            <option value="SKP 6">SKP 6 — Risiko Pasien Jatuh</option>
          </select>
          <select value={petugasFilter} onChange={(e) => setPetugasFilter(e.target.value)} className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs dark:border-white/10 dark:bg-[#09130F] dark:text-slate-100">
            <option value="ALL">Semua Petugas</option>
            {petugasList.map((p) => <option key={p} value={p}>{p}</option>)}
          </select>
        </div>
        <button
          type="button"
          onClick={handleExportCsv}
          className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-white/10 dark:bg-white/5 dark:text-slate-200"
        >
          <Download className="h-3.5 w-3.5" /> Ekspor CSV Audit SKP
        </button>
      </div>

      {/* Dedicated SKP 2 Auto-Sync View */}
      {jenisFilter === 'SKP 2' ? (
        <div className="overflow-hidden rounded-xl border border-emerald-900/10 bg-white dark:border-white/10 dark:bg-[#0D1A15]">
          <div className="border-b border-slate-100 px-4 py-3 dark:border-white/10">
            <h4 className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
              <ShieldCheck className="h-4 w-4 text-[#15803D] dark:text-[#34D399]" />
              SKP 2 — Komunikasi Efektif (Otomatis dari Log Nilai Kritis TBAK)
            </h4>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Tidak memerlukan input ganda. Setiap pencatatan nilai kritis pada tab Nilai Kritis TBAK langsung menyuplai capaian SKP 2.
            </p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[780px] text-left text-xs">
              <thead className="bg-emerald-50/70 text-[11px] font-semibold text-[#064E3B] dark:bg-emerald-950/40 dark:text-emerald-200">
                <tr>
                  <th className="px-3 py-2.5">Tanggal</th>
                  <th className="px-3 py-2.5">No RM / Pasien</th>
                  <th className="px-3 py-2.5">Parameter Kritis</th>
                  <th className="px-3 py-2.5 text-center">Durasi</th>
                  <th className="px-3 py-2.5">Pelapor / Penerima</th>
                  <th className="px-3 py-2.5 text-center">Status ≤30 mnt</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-white/5">
                {periodKritis.length === 0 ? (
                  <tr><td colSpan={6} className="px-4 py-8 text-center text-slate-400">Belum ada log nilai kritis TBAK pada periode ini.</td></tr>
                ) : (
                  periodKritis.map((k) => (
                    <tr key={k.idKritis}>
                      <td className="px-3 py-2 font-mono tabular-nums">{formatDateIdDisplay(k.tanggal)}</td>
                      <td className="px-3 py-2"><span className="font-mono">{k.noRm}</span> · {k.namaPasien}</td>
                      <td className="px-3 py-2">{k.parameterKritis} ({k.nilaiHasilKritis})</td>
                      <td className="px-3 py-2 text-center font-mono tabular-nums">{k.durasiLaporMenit} mnt</td>
                      <td className="px-3 py-2 text-slate-600 dark:text-slate-300">{k.petugasPelapor} → {k.namaPenerimaLaporan}</td>
                      <td className={`px-3 py-2 text-center font-semibold ${k.statusKepatuhan30Mnt === 'Patuh' ? 'text-[#15803D] dark:text-[#34D399]' : 'text-rose-600 dark:text-rose-400'}`}>
                        {k.statusKepatuhan30Mnt}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 xl:grid-cols-5">
          {/* Left: Observation Form */}
          <form onSubmit={handleSave} className="xl:col-span-2 space-y-3 rounded-xl border border-emerald-900/10 bg-white p-4 dark:border-white/10 dark:bg-[#0D1A15]">
            <div>
              <h4 className="text-sm font-bold text-slate-900 dark:text-white">Catat Observasi Audit SKP</h4>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">SKP 2 otomatis tersinkron dari tab Nilai Kritis TBAK</p>
            </div>
            <div className="grid grid-cols-2 gap-2.5 text-xs">
              <div>
                <label className="mb-1 block text-[11px] font-semibold text-slate-500">Jenis SKP</label>
                <select value={jenisForm} onChange={(e) => handleJenisFormChange(e.target.value as LabAuditSkpJenis)} className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 dark:border-white/10 dark:bg-[#09130F] dark:text-slate-100">
                  <option value="SKP 1">SKP 1 — Identifikasi</option>
                  <option value="SKP 3">SKP 3 — Reagen & B3</option>
                  <option value="SKP 5">SKP 5 — Hand Hygiene & APD</option>
                  <option value="SKP 6">SKP 6 — Risiko Jatuh</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-semibold text-slate-500">Tanggal</label>
                <input type="date" value={tanggal} onChange={(e) => setTanggal(e.target.value)} className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 font-mono dark:border-white/10 dark:bg-[#09130F] dark:text-slate-100" />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2.5 text-xs">
              <div>
                <label className="mb-1 block text-[11px] font-semibold text-slate-500">Jam (24j)</label>
                <input value={jam} onChange={(e) => setJam(e.target.value)} placeholder="HH:mm:ss" className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 font-mono dark:border-white/10 dark:bg-[#09130F] dark:text-slate-100" />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-semibold text-slate-500">Profesi</label>
                <input value={profesi} onChange={(e) => setProfesi(e.target.value)} className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 dark:border-white/10 dark:bg-[#09130F] dark:text-slate-100" />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2.5 text-xs">
              <div>
                <label className="mb-1 block text-[11px] font-semibold text-slate-500">Nama Petugas *</label>
                <input list="lab-skp-petugas-list" required value={namaPetugas} onChange={(e) => setNamaPetugas(e.target.value)} className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 dark:border-white/10 dark:bg-[#09130F] dark:text-slate-100" />
                <datalist id="lab-skp-petugas-list">
                  {atlmOptions.map((n) => <option key={n} value={n} />)}
                </datalist>
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-semibold text-slate-500">Unit / Ruangan</label>
                <input value={unit} onChange={(e) => setUnit(e.target.value)} className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 dark:border-white/10 dark:bg-[#09130F] dark:text-slate-100" />
              </div>
            </div>
            <div className="text-xs">
              <label className="mb-1 block text-[11px] font-semibold text-slate-500">Momen Observasi *</label>
              <select value={momen} onChange={(e) => setMomen(e.target.value)} className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 dark:border-white/10 dark:bg-[#09130F] dark:text-slate-100">
                {LAB_SKP_MOMEN_OPTIONS[jenisForm].map((m) => <option key={m} value={m}>{m}</option>)}
              </select>
            </div>

            {jenisForm === 'SKP 1' ? (
              <div className="space-y-2 rounded-lg bg-slate-50 p-3 text-xs dark:bg-white/[0.03]">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-slate-700 dark:text-slate-200">4 Syarat Identifikasi PMKP</span>
                  <span className={`font-mono text-[11px] font-bold ${autoSkp1Status === 'Patuh' ? 'text-[#15803D] dark:text-[#34D399]' : 'text-rose-600 dark:text-rose-400'}`}>
                    {autoSkp1Status} · {autoSkp1Metode}
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {([
                    ['Tanya Nama', tanyaNama, setTanyaNama],
                    ['Tanya Tgl Lahir', tanyaTgl, setTanyaTgl],
                    ['Cara Verbal', caraVerbal, setCaraVerbal],
                    ['Cara Visual', caraVisual, setCaraVisual],
                  ] as const).map(([label, val, setter]) => (
                    <label key={label} className="flex items-center justify-between rounded border border-slate-200 bg-white px-2.5 py-1.5 dark:border-white/10 dark:bg-[#09130F]">
                      <span className="text-[11px]">{label}</span>
                      <select value={val} onChange={(e) => setter(e.target.value as 'Ya' | 'Tidak')} className="bg-transparent font-semibold text-[#064E3B] focus:outline-none dark:text-emerald-300">
                        <option value="Ya">Ya</option>
                        <option value="Tidak">Tidak</option>
                      </select>
                    </label>
                  ))}
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-2.5 text-xs">
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-slate-500">Metode / Tindakan</label>
                  <input value={metodeLain} onChange={(e) => setMetodeLain(e.target.value)} placeholder="Mis. Handrub, FIFO..." className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 dark:border-white/10 dark:bg-[#09130F] dark:text-slate-100" />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-slate-500">Status Kepatuhan</label>
                  <select value={statusLain} onChange={(e) => setStatusLain(e.target.value as 'Patuh' | 'Tidak Patuh')} className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 dark:border-white/10 dark:bg-[#09130F] dark:text-slate-100">
                    <option value="Patuh">Patuh</option>
                    <option value="Tidak Patuh">Tidak Patuh</option>
                  </select>
                </div>
              </div>
            )}

            <div className="grid grid-cols-2 gap-2.5 text-xs">
              <input placeholder="No. RM Pasien (opsional)" value={noRm} onChange={(e) => setNoRm(e.target.value)} className="rounded-lg border border-slate-200 px-2.5 py-1.5 font-mono dark:border-white/10 dark:bg-[#09130F] dark:text-slate-100" />
              <input placeholder="Nama Pasien (opsional)" value={namaPasien} onChange={(e) => setNamaPasien(e.target.value)} className="rounded-lg border border-slate-200 px-2.5 py-1.5 dark:border-white/10 dark:bg-[#09130F] dark:text-slate-100" />
            </div>
            <textarea rows={2} placeholder="Keterangan tambahan / temuan observasi" value={ket} onChange={(e) => setKet(e.target.value)} className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs dark:border-white/10 dark:bg-[#09130F] dark:text-slate-100" />
            {canWrite && (
              <button type="submit" disabled={saving} className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-[#064E3B] py-2 text-xs font-bold text-white hover:bg-[#15803D] disabled:opacity-60">
                <Plus className="h-3.5 w-3.5" /> {saving ? 'Menyimpan...' : 'Simpan Observasi SKP'}
              </button>
            )}
          </form>

          {/* Right: Rekap per Petugas, Rekap per Momen & Log Table */}
          <div className="xl:col-span-3 space-y-4">
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              <div className="overflow-hidden rounded-xl border border-emerald-900/10 bg-white dark:border-white/10 dark:bg-[#0D1A15]">
                <div className="border-b border-slate-100 px-3.5 py-2.5 text-xs font-bold text-slate-900 dark:border-white/10 dark:text-white">
                  Rekap per Petugas
                </div>
                <div className="max-h-52 overflow-y-auto">
                  <table className="w-full text-left text-xs">
                    <tbody className="divide-y divide-slate-100 dark:divide-white/5">
                      {rekapPerPetugas.length === 0 ? (
                        <tr><td className="px-3.5 py-5 text-center text-slate-400">Belum ada observasi.</td></tr>
                      ) : (
                        rekapPerPetugas.map((p) => (
                          <tr key={p.nama}>
                            <td className="px-3.5 py-2">
                              <div className="font-semibold text-slate-800 dark:text-slate-100">{p.nama}</div>
                              <div className="text-[10px] text-slate-500">{p.profesi}</div>
                            </td>
                            <td className="px-3 py-2 text-right font-mono tabular-nums text-[11px]">{p.patuh}/{p.total}</td>
                            <td className={`px-3.5 py-2 text-right font-mono tabular-nums font-bold ${p.pct !== null && p.pct >= 100 ? 'text-[#15803D] dark:text-[#34D399]' : 'text-amber-600 dark:text-amber-400'}`}>
                              {formatPctTdd(p.pct)}
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="overflow-hidden rounded-xl border border-emerald-900/10 bg-white dark:border-white/10 dark:bg-[#0D1A15]">
                <div className="border-b border-slate-100 px-3.5 py-2.5 text-xs font-bold text-slate-900 dark:border-white/10 dark:text-white">
                  Rekap per Momen
                </div>
                <div className="max-h-52 overflow-y-auto">
                  <table className="w-full text-left text-xs">
                    <tbody className="divide-y divide-slate-100 dark:divide-white/5">
                      {rekapPerMomen.length === 0 ? (
                        <tr><td className="px-3.5 py-5 text-center text-slate-400">Belum ada observasi.</td></tr>
                      ) : (
                        rekapPerMomen.map((m) => (
                          <tr key={m.momen}>
                            <td className="px-3.5 py-2 text-[11px] text-slate-700 dark:text-slate-200">{m.momen}</td>
                            <td className="px-2 py-2 text-right font-mono tabular-nums text-[11px]">{m.patuh}/{m.total}</td>
                            <td className={`px-3.5 py-2 text-right font-mono tabular-nums font-bold ${m.pct !== null && m.pct >= 100 ? 'text-[#15803D] dark:text-[#34D399]' : 'text-amber-600 dark:text-amber-400'}`}>
                              {formatPctTdd(m.pct)}
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>

            <div className="overflow-hidden rounded-xl border border-emerald-900/10 bg-white dark:border-white/10 dark:bg-[#0D1A15]">
              <div className="border-b border-slate-100 px-4 py-2.5 text-xs font-bold text-slate-900 dark:border-white/10 dark:text-white">
                Log Observasi Audit SKP ({filtered.length} catatan)
              </div>
              <div className="overflow-x-auto max-h-[380px]">
                <table className="w-full min-w-[680px] text-left text-xs">
                  <thead className="sticky top-0 bg-emerald-50 text-[11px] font-semibold text-[#064E3B] dark:bg-emerald-950 dark:text-emerald-200">
                    <tr>
                      <th className="px-3 py-2">Tgl / Jam</th>
                      <th className="px-2.5 py-2">SKP</th>
                      <th className="px-2.5 py-2">Petugas</th>
                      <th className="px-2.5 py-2">Momen & Metode</th>
                      <th className="px-2.5 py-2 text-center">Status</th>
                      {canDelete && <th className="px-2.5 py-2 text-right" />}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-white/5">
                    {filtered.length === 0 ? (
                      <tr><td colSpan={6} className="px-4 py-8 text-center text-slate-400">Belum ada observasi pada filter ini.</td></tr>
                    ) : (
                      filtered.map((r) => (
                        <tr key={r.idAudit} className="hover:bg-emerald-50/30 dark:hover:bg-white/[0.03]">
                          <td className="px-3 py-2 font-mono text-[11px] tabular-nums whitespace-nowrap">
                            {formatDateIdDisplay(r.tanggalObservasi)}
                            <div className="text-[10px] text-slate-400">{r.jamObservasi}</div>
                          </td>
                          <td className="px-2.5 py-2 font-mono text-[11px] font-bold text-[#0F766E] dark:text-teal-300">{r.jenisSkp}</td>
                          <td className="px-2.5 py-2">
                            <div className="font-medium text-slate-900 dark:text-slate-100">{r.namaPetugas}</div>
                            <div className="text-[10px] text-slate-500">{r.unitRuangan}</div>
                          </td>
                          <td className="px-2.5 py-2">
                            <div className="text-[11px] text-slate-800 dark:text-slate-200">{r.momenObservasi}</div>
                            <div className="text-[10px] text-slate-500">
                              {r.metodeTindakan || '-'}{r.auditor ? ` · Auditor: ${r.auditor}` : ''}
                            </div>
                          </td>
                          <td className="px-2.5 py-2 text-center">
                            <span className={`inline-flex items-center gap-1 text-[11px] font-semibold ${r.statusKepatuhan === 'Patuh' ? 'text-[#15803D] dark:text-[#34D399]' : 'text-rose-600 dark:text-rose-400'}`}>
                              {r.statusKepatuhan === 'Patuh' ? <CheckCircle2 className="h-3.5 w-3.5" /> : <XCircle className="h-3.5 w-3.5" />}
                              {r.statusKepatuhan}
                            </span>
                          </td>
                          {canDelete && (
                            <td className="px-2.5 py-2 text-right">
                              <button type="button" onClick={() => handleDelete(r.idAudit)} className="rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/40">
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </td>
                          )}
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
