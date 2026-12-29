import React, { useEffect, useMemo, useState } from 'react';
import {
  Baby,
  CheckCircle2,
  ClipboardList,
  Download,
  FileDown,
  HeartPulse,
  Pencil,
  Plus,
  Search,
  Settings2,
  Trash2,
  X,
} from 'lucide-react';
import { apiFetch } from '../lib/api';
import type {
  FatmawatiAsuhanJenis,
  FatmawatiAsuhanKondisi,
  FatmawatiAsuhanPrefill,
  FatmawatiAsuhanRecord,
  FatmawatiAsuhanStatus,
  FatmawatiKinerjaKey,
  RanapBootstrapBundle,
  ShiftCode,
  UserProfile,
} from '../shared/types';
import {
  computeFatmawatiChecklistStats,
  computeFatmawatiKinerja,
  FATMAWATI_ASUHAN_CHECKLISTS,
  FATMAWATI_ASUHAN_LABELS,
  FATMAWATI_KB_METHODS,
  FATMAWATI_KINERJA_DEFS,
  getFatmawatiWibToday,
} from '../shared/fatmawati';

interface RanapFatmawatiPanelProps {
  ranap: RanapBootstrapBundle;
  user: UserProfile;
  canEdit: boolean;
  canDelete: boolean;
  canManageTargets: boolean;
  prefill: FatmawatiAsuhanPrefill | null;
  onPrefillHandled: () => void;
  onUpdated: (nextRanap: RanapBootstrapBundle) => void;
  onToast: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

const INPUT_CLS =
  'w-full px-3 py-1.5 rounded-xl bg-[#F6FAF7] dark:bg-[#0B1410] border border-[#DCE5DF] dark:border-[#243B31] text-xs text-[#0F1E17] dark:text-white focus:outline-none focus:border-[#15803D]';
const LABEL_CLS = 'block text-[11px] font-semibold text-[#55695E] dark:text-[#9BB2A5] mb-1';

const JENIS_ORDER: FatmawatiAsuhanJenis[] = ['HAMIL', 'NIFAS', 'BAYI_SEHAT'];

const PARAM_FIELDS: Record<
  FatmawatiAsuhanJenis,
  Array<{ key: string; label: string; placeholder: string }>
> = {
  HAMIL: [
    { key: 'gpa', label: 'Status GPA', placeholder: 'G2P1A0' },
    { key: 'ukMgg', label: 'Usia Kehamilan (mgg)', placeholder: '34' },
    { key: 'tfu', label: 'TFU', placeholder: '29 cm' },
    { key: 'djj', label: 'DJJ', placeholder: '142 x/mnt' },
    { key: 'diagnosis', label: 'Diagnosis / Keluhan Utama', placeholder: 'Observasi kehamilan' },
  ],
  NIFAS: [
    { key: 'hariNifas', label: 'Hari / Jam Nifas', placeholder: 'Hari ke-1' },
    { key: 'tfu', label: 'TFU', placeholder: '2 jari bawah pusat' },
    { key: 'kontraksi', label: 'Kontraksi Uterus', placeholder: 'Baik / Keras' },
    { key: 'lokia', label: 'Lokia / Perdarahan', placeholder: 'Rubra normal' },
    { key: 'luka', label: 'Luka Perineum / SC', placeholder: 'Bersih, kering' },
    { key: 'laktasi', label: 'Laktasi & Eliminasi', placeholder: 'ASI lancar / BAK spontan' },
  ],
  BAYI_SEHAT: [
    { key: 'beratLahir', label: 'Berat Lahir (gram)', placeholder: '3150' },
    { key: 'caraLahir', label: 'Cara Lahir', placeholder: 'Normal / Spontan' },
    { key: 'jenisKelamin', label: 'Jenis Kelamin', placeholder: 'Perempuan / Laki-laki' },
    { key: 'ikterik', label: 'Skrining Ikterik', placeholder: 'Tidak ada' },
    { key: 'taliPusat', label: 'Kondisi Tali Pusat', placeholder: 'Bersih, kering' },
    { key: 'dpjpAnak', label: 'DPJP Anak', placeholder: 'dr. Sp.A' },
  ],
};

function currentWibTimeShort(): string {
  return new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Jakarta',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(new Date());
}

function emptyChecklist(jenis: FatmawatiAsuhanJenis): Record<string, boolean> {
  const out: Record<string, boolean> = {};
  for (const item of FATMAWATI_ASUHAN_CHECKLISTS[jenis]) out[item.key] = false;
  return out;
}

export function RanapFatmawatiPanel({
  ranap,
  user,
  canEdit,
  canDelete,
  canManageTargets,
  prefill,
  onPrefillHandled,
  onUpdated,
  onToast,
}: RanapFatmawatiPanelProps) {
  const today = getFatmawatiWibToday();
  const [fStart, setFStart] = useState(`${today.slice(0, 7)}-01`);
  const [fEnd, setFEnd] = useState(today);
  const [fJenis, setFJenis] = useState<FatmawatiAsuhanJenis | 'ALL'>('ALL');
  const [fStatus, setFStatus] = useState<FatmawatiAsuhanStatus | 'ALL'>('ALL');
  const [fKeyword, setFKeyword] = useState('');

  // Form Modal
  const [formOpen, setFormOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [editingId, setEditingId] = useState<string>('');
  const [tanggal, setTanggal] = useState(today);
  const [jam, setJam] = useState(currentWibTimeShort());
  const [shift, setShift] = useState<ShiftCode>('SIF 1');
  const [jenisAsuhan, setJenisAsuhan] = useState<FatmawatiAsuhanJenis>('NIFAS');
  const [statusAsuhan, setStatusAsuhan] = useState<FatmawatiAsuhanStatus>('PEMANTAUAN');
  const [statusKondisi, setStatusKondisi] = useState<FatmawatiAsuhanKondisi>('NORMAL');
  const [kbPascaNifas, setKbPascaNifas] = useState<'Ya' | 'Tidak'>('Tidak');
  const [metodeKb, setMetodeKb] = useState('IUD Pasca Salin');
  const [linkedEpisodeId, setLinkedEpisodeId] = useState('');
  const [linkedBayiId, setLinkedBayiId] = useState('');
  const [noKamar, setNoKamar] = useState('');
  const [noBed, setNoBed] = useState('');
  const [noRm, setNoRm] = useState('');
  const [namaPasien, setNamaPasien] = useState('');
  const [bidan, setBidan] = useState(user.namaLengkap || 'Bidan Fatmawati');
  const [tdSistolik, setTdSistolik] = useState('');
  const [tdDiastolik, setTdDiastolik] = useState('');
  const [nadi, setNadi] = useState('');
  const [suhu, setSuhu] = useState('');
  const [rr, setRr] = useState('');
  const [parameterKhusus, setParameterKhusus] = useState<Record<string, string>>({});
  const [soapS, setSoapS] = useState('');
  const [soapO, setSoapO] = useState('');
  const [soapA, setSoapA] = useState('');
  const [soapP, setSoapP] = useState('');
  const [checklist, setChecklist] = useState<Record<string, boolean>>(() => emptyChecklist('NIFAS'));
  const [catatanTambahan, setCatatanTambahan] = useState('');

  // Target Modal
  const [targetOpen, setTargetOpen] = useState(false);
  const [targetDraft, setTargetDraft] = useState<Record<FatmawatiKinerjaKey, string>>({
    asuhan_hamil: '',
    asuhan_nifas_normal: '',
    obs_nifas_penyulit: '',
    kb_pasca_nifas: '',
    asuhan_bayi_sehat: '',
  });

  // Delete Confirm Modal
  const [deleteTarget, setDeleteTarget] = useState<FatmawatiAsuhanRecord | null>(null);

  const openNewForm = (pf?: FatmawatiAsuhanPrefill | null) => {
    const j: FatmawatiAsuhanJenis = pf?.jenisAsuhan || 'NIFAS';
    setEditingId('');
    setTanggal(getFatmawatiWibToday());
    setJam(currentWibTimeShort());
    setShift('SIF 1');
    setJenisAsuhan(j);
    setStatusAsuhan('PEMANTAUAN');
    setStatusKondisi(j === 'NIFAS' ? pf?.statusKondisi || 'NORMAL' : 'NORMAL');
    setKbPascaNifas('Tidak');
    setMetodeKb('IUD Pasca Salin');
    setLinkedEpisodeId(pf?.linkedEpisodeId || '');
    setLinkedBayiId(pf?.linkedBayiId || '');
    setNoKamar(pf?.noKamar || '');
    setNoBed(pf?.noBed || '');
    setNoRm(pf?.noRm || '');
    setNamaPasien(pf?.namaPasien || '');
    setBidan(pf?.bidanPenanggungJawab || user.namaLengkap || 'Bidan Fatmawati');
    setTdSistolik('');
    setTdDiastolik('');
    setNadi('');
    setSuhu('');
    setRr('');
    setParameterKhusus(pf?.parameterKhusus ? { ...pf.parameterKhusus } : {});
    setSoapS('');
    setSoapO('');
    setSoapA('');
    setSoapP('');
    setChecklist(emptyChecklist(j));
    setCatatanTambahan('');
    setFormOpen(true);
  };

  const openEditForm = (rec: FatmawatiAsuhanRecord) => {
    setEditingId(rec.idAsuhan);
    setTanggal(rec.tanggal);
    setJam(rec.jam);
    setShift(rec.shift);
    setJenisAsuhan(rec.jenisAsuhan);
    setStatusAsuhan(rec.statusAsuhan);
    setStatusKondisi(rec.statusKondisi);
    setKbPascaNifas(rec.kbPascaNifas);
    setMetodeKb(rec.metodeKb || 'IUD Pasca Salin');
    setLinkedEpisodeId(rec.linkedEpisodeId || '');
    setLinkedBayiId(rec.linkedBayiId || '');
    setNoKamar(rec.noKamar || '');
    setNoBed(rec.noBed || '');
    setNoRm(rec.noRm || '');
    setNamaPasien(rec.namaPasien || '');
    setBidan(rec.bidanPenanggungJawab || user.namaLengkap || 'Bidan Fatmawati');
    setTdSistolik(rec.tdSistolik || '');
    setTdDiastolik(rec.tdDiastolik || '');
    setNadi(rec.nadi || '');
    setSuhu(rec.suhu || '');
    setRr(rec.rr || '');
    setParameterKhusus({ ...(rec.parameterKhusus || {}) });
    setSoapS(rec.soapS || '');
    setSoapO(rec.soapO || '');
    setSoapA(rec.soapA || '');
    setSoapP(rec.soapP || '');
    setChecklist({ ...emptyChecklist(rec.jenisAsuhan), ...(rec.checklist || {}) });
    setCatatanTambahan(rec.catatanTambahan || '');
    setFormOpen(true);
  };

  useEffect(() => {
    if (!prefill) return;
    if (canEdit) {
      openNewForm(prefill);
    }
    onPrefillHandled();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [prefill]);

  const summary = useMemo(
    () =>
      computeFatmawatiKinerja(ranap, {
        tglAwal: fStart,
        tglAkhir: fEnd,
        jenisAsuhan: fJenis,
        statusAsuhan: fStatus,
      }),
    [ranap, fStart, fEnd, fJenis, fStatus]
  );

  const visibleRows = useMemo(() => {
    const kw = fKeyword.trim().toLowerCase();
    if (!kw) return summary.filteredAsuhan;
    return summary.filteredAsuhan.filter((a) =>
      [
        a.idAsuhan,
        a.noRm,
        a.namaPasien,
        a.bidanPenanggungJawab,
        a.noKamar,
        a.noBed,
        FATMAWATI_ASUHAN_LABELS[a.jenisAsuhan].label,
        a.metodeKb,
        a.soapA,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase()
        .includes(kw)
    );
  }, [summary.filteredAsuhan, fKeyword]);

  const handleJenisChange = (next: FatmawatiAsuhanJenis) => {
    setJenisAsuhan(next);
    if (next !== 'NIFAS') {
      setStatusKondisi('NORMAL');
      setKbPascaNifas('Tidak');
    }
    setChecklist((prev) => {
      const base = emptyChecklist(next);
      for (const k of Object.keys(base)) {
        if (prev[k] !== undefined) base[k] = prev[k];
      }
      return base;
    });
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!namaPasien.trim()) {
      onToast('Nama pasien wajib diisi.', 'error');
      return;
    }
    setSaving(true);
    try {
      const res = await apiFetch<{ ranap: RanapBootstrapBundle; message?: string }>(
        '/api/ranap/fatmawati-asuhan',
        {
          method: 'POST',
          body: JSON.stringify({
            idAsuhan: editingId || undefined,
            tanggal,
            jam,
            shift,
            jenisAsuhan,
            statusAsuhan,
            statusKondisi: jenisAsuhan === 'NIFAS' ? statusKondisi : 'NORMAL',
            kbPascaNifas: jenisAsuhan === 'NIFAS' ? kbPascaNifas : 'Tidak',
            metodeKb: jenisAsuhan === 'NIFAS' && kbPascaNifas === 'Ya' ? metodeKb : '',
            linkedEpisodeId,
            linkedBayiId,
            noKamar,
            noBed,
            noRm,
            namaPasien: namaPasien.trim(),
            bidanPenanggungJawab: bidan.trim() || user.namaLengkap || 'Bidan Fatmawati',
            tdSistolik,
            tdDiastolik,
            nadi,
            suhu,
            rr,
            parameterKhusus,
            soapS,
            soapO,
            soapA,
            soapP,
            checklist,
            catatanTambahan,
          }),
        }
      );
      onUpdated(res.ranap);
      setFormOpen(false);
      onToast(res.message || 'Asuhan Kebidanan Fatmawati tersimpan.', 'success');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Gagal menyimpan Asuhan Fatmawati.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setSaving(true);
    try {
      const res = await apiFetch<{ ranap: RanapBootstrapBundle; message?: string }>(
        `/api/ranap/fatmawati-asuhan/${encodeURIComponent(deleteTarget.idAsuhan)}`,
        { method: 'DELETE' }
      );
      onUpdated(res.ranap);
      setDeleteTarget(null);
      onToast(res.message || 'Catatan Asuhan Fatmawati dihapus.', 'success');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Gagal menghapus catatan.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const openTargetModal = () => {
    const t = ranap.fatmawatiTargets || {};
    setTargetDraft({
      asuhan_hamil: t.asuhan_hamil ? String(t.asuhan_hamil) : '',
      asuhan_nifas_normal: t.asuhan_nifas_normal ? String(t.asuhan_nifas_normal) : '',
      obs_nifas_penyulit: t.obs_nifas_penyulit ? String(t.obs_nifas_penyulit) : '',
      kb_pasca_nifas: t.kb_pasca_nifas ? String(t.kb_pasca_nifas) : '',
      asuhan_bayi_sehat: t.asuhan_bayi_sehat ? String(t.asuhan_bayi_sehat) : '',
    });
    setTargetOpen(true);
  };

  const handleSaveTargets = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload: Record<string, number | null> = {};
      for (const def of FATMAWATI_KINERJA_DEFS) {
        const raw = targetDraft[def.key].trim();
        payload[def.key] = raw === '' ? null : Math.max(1, Math.round(Number(raw) || 0));
      }
      const res = await apiFetch<{ ranap: RanapBootstrapBundle; message?: string }>(
        '/api/ranap/fatmawati-targets',
        { method: 'PUT', body: JSON.stringify(payload) }
      );
      onUpdated(res.ranap);
      setTargetOpen(false);
      onToast(res.message || 'Target bulanan 5 Kinerja Fatmawati tersimpan.', 'success');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Gagal menyimpan target.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const buildExportRows = () => ({
    headers: [
      'ID',
      'Tanggal',
      'Jam',
      'Shift',
      'Jenis Asuhan',
      'No RM',
      'Nama Pasien',
      'Kamar/Bed',
      'Kondisi',
      'KB Pasca Nifas',
      'Checklist %',
      'SOAP',
      'Bidan',
      'Status',
    ],
    rows: visibleRows.map((a) => {
      const ck = computeFatmawatiChecklistStats(a);
      return [
        a.idAsuhan,
        a.tanggal,
        a.jam,
        a.shift,
        FATMAWATI_ASUHAN_LABELS[a.jenisAsuhan].label,
        a.noRm,
        a.namaPasien,
        [a.noKamar, a.noBed].filter(Boolean).join(' / ') || '-',
        a.jenisAsuhan === 'NIFAS'
          ? a.statusKondisi === 'DENGAN_PENYULIT'
            ? 'Dengan Penyulit'
            : 'Normal'
          : '-',
        a.kbPascaNifas === 'Ya' ? a.metodeKb || 'Ya' : 'Tidak',
        `${ck.pct}%`,
        ck.soapComplete ? 'Lengkap' : 'Belum',
        a.bidanPenanggungJawab,
        a.statusAsuhan,
      ];
    }),
  });

  const handleExportCsv = async () => {
    const exp = buildExportRows();
    const { exportFatmawatiCsv } = await import('../lib/ranapExports');
    exportFatmawatiCsv(`asuhan-fatmawati-${fStart}-${fEnd}`, exp.headers, exp.rows);
    onToast('CSV Asuhan Kebidanan Fatmawati berhasil diunduh.', 'success');
  };

  const handleExportPdf = async () => {
    const exp = buildExportRows();
    const { exportFatmawatiPdf } = await import('../lib/ranapExports');
    exportFatmawatiPdf(
      'Asuhan Kebidanan & 5 Kinerja Fatmawati (Z01)',
      `Periode: ${fStart} s.d. ${fEnd} · Total Catatan: ${exp.rows.length} · Total Kinerja: ${summary.totalKinerja}`,
      exp.headers,
      exp.rows,
      `asuhan-fatmawati-${fStart}-${fEnd}`
    );
    onToast('PDF Asuhan Kebidanan Fatmawati berhasil diunduh.', 'success');
  };

  const handleExportKinerjaCsv = async () => {
    const headers = [
      'Bidan / Petugas',
      ...FATMAWATI_KINERJA_DEFS.map((d) => `${d.nomor}. ${d.shortLabel}`),
      'Total Kinerja',
      'Checklist %',
      'SOAP %',
    ];
    const rows = summary.bidanRows.map((b) => [
      b.nama,
      ...FATMAWATI_KINERJA_DEFS.map((d) => b.kinerja[d.key]),
      b.totalKinerja,
      b.checklistPct !== null ? `${b.checklistPct.toFixed(1)}%` : 'TDD',
      b.soapLengkapPct !== null ? `${b.soapLengkapPct.toFixed(1)}%` : 'TDD',
    ]);
    const { exportFatmawatiCsv } = await import('../lib/ranapExports');
    exportFatmawatiCsv(`kinerja-fatmawati-${fStart}-${fEnd}`, headers, rows);
    onToast('CSV Rekap 5 Kinerja Fatmawati berhasil diunduh.', 'success');
  };

  const formChecklistStats = computeFatmawatiChecklistStats({
    jenisAsuhan,
    checklist,
    soapS,
    soapO,
    soapA,
    soapP,
  });

  return (
    <div className="space-y-5">
      {/* Header Banner */}
      <div className="rounded-2xl border border-emerald-200 dark:border-emerald-900/60 bg-white dark:bg-[#0F1A15] p-4 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="text-sm font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
            <HeartPulse className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
            Asuhan Kebidanan &amp; 5 Kinerja Zona Fatmawati (Z01 · KIA Lantai 3)
          </h3>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            Dokumentasi SOAP terstruktur + checklist klinis 6 butir. Capaian <strong>Asuhan Bayi Sehat</strong> otomatis terdeduplikasi dengan data <strong>Bayi Rawat Gabung Z01</strong> ({summary.bayiLinkedCount}/{summary.bayiGabungZ01Count} bayi sudah dilengkapi SOAP).
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {canManageTargets && (
            <button
              type="button"
              onClick={openTargetModal}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-[#243B30] bg-white dark:bg-[#13201A] text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-[#1A2D24] cursor-pointer"
            >
              <Settings2 className="w-3.5 h-3.5 text-emerald-600" /> Target Opsional
            </button>
          )}
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-[#243B30] bg-white dark:bg-[#13201A] text-xs font-semibold cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" /> CSV
          </button>
          <button
            type="button"
            onClick={handleExportPdf}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300 text-xs font-semibold cursor-pointer"
          >
            <FileDown className="w-3.5 h-3.5" /> PDF
          </button>
          {canEdit && (
            <button
              type="button"
              onClick={() => openNewForm(null)}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" /> Catat Asuhan
            </button>
          )}
        </div>
      </div>

      {/* KPI Strip: 3 Care Types + Checklist + SOAP */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
        <div className="rounded-xl border border-emerald-200 dark:border-emerald-900/50 bg-white dark:bg-[#0F1A15] p-3.5">
          <p className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">Asuhan Hamil</p>
          <p className="mt-1 text-2xl font-extrabold font-mono tabular-nums text-slate-900 dark:text-white">
            {summary.byJenis.HAMIL}
          </p>
        </div>
        <div className="rounded-xl border border-teal-200 dark:border-teal-900/50 bg-white dark:bg-[#0F1A15] p-3.5">
          <p className="text-[11px] font-semibold text-teal-700 dark:text-teal-400">Asuhan Nifas</p>
          <p className="mt-1 text-2xl font-extrabold font-mono tabular-nums text-slate-900 dark:text-white">
            {summary.byJenis.NIFAS}
          </p>
        </div>
        <div className="rounded-xl border border-sky-200 dark:border-sky-900/50 bg-white dark:bg-[#0F1A15] p-3.5">
          <p className="text-[11px] font-semibold text-sky-700 dark:text-sky-400 flex items-center gap-1">
            <Baby className="w-3.5 h-3.5" /> Bayi Sehat (SOAP)
          </p>
          <p className="mt-1 text-2xl font-extrabold font-mono tabular-nums text-slate-900 dark:text-white">
            {summary.byJenis.BAYI_SEHAT}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-[#1E3328] bg-white dark:bg-[#0F1A15] p-3.5">
          <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">Kepatuhan Checklist</p>
          <p className="mt-1 text-2xl font-extrabold font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
            {summary.avgChecklistPct !== null ? `${summary.avgChecklistPct.toFixed(1)}%` : 'TDD'}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-[#1E3328] bg-white dark:bg-[#0F1A15] p-3.5">
          <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">Kelengkapan SOAP</p>
          <p className="mt-1 text-2xl font-extrabold font-mono tabular-nums text-slate-900 dark:text-white">
            {summary.soapLengkapPct !== null ? `${summary.soapLengkapPct.toFixed(1)}%` : 'TDD'}
          </p>
        </div>
      </div>

      {/* 5 Kinerja Fatmawati Strip */}
      <section className="rounded-2xl border border-slate-200 dark:border-[#1E3328] bg-white dark:bg-[#0F1A15] p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h4 className="text-xs font-extrabold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
              5 Poin Kinerja Zona Fatmawati (Otomatis &amp; Terdeduplikasi)
            </h4>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Periode {fStart} s.d. {fEnd} · Total Realisasi: <strong>{summary.totalKinerja}</strong> poin layanan
            </p>
          </div>
          <button
            type="button"
            onClick={handleExportKinerjaCsv}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 dark:border-[#243B30] text-[11px] font-semibold cursor-pointer"
          >
            <Download className="w-3 h-3" /> CSV Kinerja
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          {summary.kinerjaItems.map((it) => (
            <div
              key={it.key}
              className="rounded-xl border border-slate-200 dark:border-[#1E3328] bg-[#F6FAF7] dark:bg-[#13201A] p-3.5 flex flex-col justify-between gap-2"
            >
              <p className="text-[11px] font-bold text-slate-700 dark:text-slate-200 leading-snug">
                {it.nomor}. {it.label}
              </p>
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-2xl font-extrabold font-mono tabular-nums text-slate-900 dark:text-white">
                  {it.realisasi}
                </span>
                <span className="text-xs font-mono text-slate-500">
                  {it.target !== null ? `Target ${it.target}` : 'TDD'}
                </span>
              </div>
              <div className="flex items-center justify-between text-[11px] font-bold">
                <span
                  className={
                    it.status === 'TERCAPAI'
                      ? 'text-emerald-700 dark:text-emerald-400'
                      : it.status === 'EVALUASI'
                        ? 'text-amber-700 dark:text-amber-400'
                        : 'text-slate-400'
                  }
                >
                  {it.status === 'TDD' ? 'Target opsional' : `${it.capaianPct?.toFixed(1) ?? 0}% · ${it.status}`}
                </span>
              </div>
            </div>
          ))}
        </div>

        {/* Matriks Kinerja per Bidan */}
        <div className="pt-2 overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-[#1E3328] text-left text-slate-500 dark:text-slate-400">
                <th className="py-2 pr-2">Bidan / Petugas</th>
                {FATMAWATI_KINERJA_DEFS.map((d) => (
                  <th key={d.key} className="py-2 px-2 text-center whitespace-nowrap" title={d.label}>
                    {d.nomor}. {d.shortLabel}
                  </th>
                ))}
                <th className="py-2 px-2 text-right">Total</th>
                <th className="py-2 px-2 text-right">Checklist</th>
                <th className="py-2 pl-2 text-right">SOAP</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-[#1A2D24]">
              {summary.bidanRows.map((b) => (
                <tr key={b.nama}>
                  <td className="py-2 pr-2 font-semibold whitespace-nowrap">{b.nama}</td>
                  {FATMAWATI_KINERJA_DEFS.map((d) => (
                    <td key={d.key} className="py-2 px-2 text-center font-mono tabular-nums">
                      {b.kinerja[d.key]}
                    </td>
                  ))}
                  <td className="py-2 px-2 text-right font-mono tabular-nums font-bold text-emerald-700 dark:text-emerald-400">
                    {b.totalKinerja}
                  </td>
                  <td className="py-2 px-2 text-right font-mono tabular-nums">
                    {b.checklistPct !== null ? `${b.checklistPct.toFixed(0)}%` : 'TDD'}
                  </td>
                  <td className="py-2 pl-2 text-right font-mono tabular-nums">
                    {b.soapLengkapPct !== null ? `${b.soapLengkapPct.toFixed(0)}%` : 'TDD'}
                  </td>
                </tr>
              ))}
              {summary.bidanRows.length === 0 && (
                <tr>
                  <td colSpan={9} className="py-5 text-center text-slate-400">
                    Belum ada capaian kinerja bidan pada periode ini.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Filters & Records Table */}
      <section className="rounded-2xl border border-slate-200 dark:border-[#1E3328] bg-white dark:bg-[#0F1A15] p-4 space-y-3">
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5 text-xs">
          <label className="space-y-1">
            <span className="font-semibold text-slate-600 dark:text-slate-400">Tanggal Mulai</span>
            <input type="date" value={fStart} onChange={(e) => setFStart(e.target.value)} className={INPUT_CLS} />
          </label>
          <label className="space-y-1">
            <span className="font-semibold text-slate-600 dark:text-slate-400">Tanggal Akhir</span>
            <input type="date" value={fEnd} onChange={(e) => setFEnd(e.target.value)} className={INPUT_CLS} />
          </label>
          <label className="space-y-1">
            <span className="font-semibold text-slate-600 dark:text-slate-400">Jenis Asuhan</span>
            <select
              value={fJenis}
              onChange={(e) => setFJenis(e.target.value as FatmawatiAsuhanJenis | 'ALL')}
              className={INPUT_CLS}
            >
              <option value="ALL">Semua Jenis</option>
              {JENIS_ORDER.map((j) => (
                <option key={j} value={j}>
                  {FATMAWATI_ASUHAN_LABELS[j].label}
                </option>
              ))}
            </select>
          </label>
          <label className="space-y-1">
            <span className="font-semibold text-slate-600 dark:text-slate-400">Status</span>
            <select
              value={fStatus}
              onChange={(e) => setFStatus(e.target.value as FatmawatiAsuhanStatus | 'ALL')}
              className={INPUT_CLS}
            >
              <option value="ALL">Semua Status</option>
              <option value="PEMANTAUAN">PEMANTAUAN</option>
              <option value="SELESAI">SELESAI</option>
              <option value="DIRUJUK">DIRUJUK</option>
            </select>
          </label>
          <label className="space-y-1 col-span-2 sm:col-span-1">
            <span className="font-semibold text-slate-600 dark:text-slate-400">Cari</span>
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2" />
              <input
                type="text"
                value={fKeyword}
                onChange={(e) => setFKeyword(e.target.value)}
                placeholder="Nama / RM / Bidan / KB"
                className={`${INPUT_CLS} pl-8`}
              />
            </div>
          </label>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-[#1E3328] text-left text-slate-500 dark:text-slate-400">
                <th className="py-2 pr-2">ID / Tanggal</th>
                <th className="py-2 px-2">Jenis</th>
                <th className="py-2 px-2">Pasien &amp; Kamar</th>
                <th className="py-2 px-2">Kondisi / KB</th>
                <th className="py-2 px-2 text-center">Checklist</th>
                <th className="py-2 px-2 text-center">SOAP</th>
                <th className="py-2 px-2">Bidan</th>
                <th className="py-2 px-2">Status</th>
                <th className="py-2 pl-2 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-[#1A2D24]">
              {visibleRows.map((a) => {
                const ck = computeFatmawatiChecklistStats(a);
                const meta = FATMAWATI_ASUHAN_LABELS[a.jenisAsuhan];
                return (
                  <tr key={a.idAsuhan}>
                    <td className="py-2 pr-2 font-mono whitespace-nowrap">
                      <div className="font-semibold text-slate-900 dark:text-white">{a.idAsuhan}</div>
                      <div className="text-[11px] text-slate-500">
                        {a.tanggal} · {a.jam} ({a.shift})
                      </div>
                    </td>
                    <td className="py-2 px-2 whitespace-nowrap">
                      <span className={`inline-block px-2 py-0.5 rounded-md border text-[11px] font-semibold ${meta.badgeClass}`}>
                        {meta.shortLabel}
                      </span>
                    </td>
                    <td className="py-2 px-2">
                      <div className="font-semibold text-slate-900 dark:text-white">{a.namaPasien}</div>
                      <div className="text-[11px] font-mono text-slate-500">
                        RM {a.noRm || '-'} {a.noKamar ? `· Kmr ${a.noKamar}/${a.noBed}` : ''}
                      </div>
                    </td>
                    <td className="py-2 px-2 text-[11px]">
                      <div>
                        {a.jenisAsuhan === 'NIFAS'
                          ? a.statusKondisi === 'DENGAN_PENYULIT'
                            ? 'Dengan Penyulit'
                            : 'Nifas Normal'
                          : a.jenisAsuhan === 'BAYI_SEHAT'
                            ? 'Neonatus Sehat'
                            : 'Observasi Hamil'}
                      </div>
                      {a.kbPascaNifas === 'Ya' && (
                        <div className="font-semibold text-emerald-700 dark:text-emerald-400">
                          KB: {a.metodeKb || 'Ya'}
                        </div>
                      )}
                    </td>
                    <td className="py-2 px-2 text-center font-mono tabular-nums font-bold">
                      {ck.checked}/{ck.total} ({ck.pct}%)
                    </td>
                    <td className="py-2 px-2 text-center">
                      {ck.soapComplete ? (
                        <span className="inline-flex items-center gap-0.5 text-[11px] font-bold text-emerald-700 dark:text-emerald-400">
                          <CheckCircle2 className="w-3.5 h-3.5" /> Lengkap
                        </span>
                      ) : (
                        <span className="text-[11px] font-semibold text-amber-600 dark:text-amber-400">Belum</span>
                      )}
                    </td>
                    <td className="py-2 px-2 whitespace-nowrap">{a.bidanPenanggungJawab}</td>
                    <td className="py-2 px-2 text-[11px] font-semibold">{a.statusAsuhan}</td>
                    <td className="py-2 pl-2 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        {canEdit && (
                          <button
                            type="button"
                            onClick={() => openEditForm(a)}
                            className="p-1.5 rounded-md border border-slate-200 dark:border-[#243B30] hover:bg-slate-50 dark:hover:bg-[#1A2D24] cursor-pointer"
                            aria-label="Edit Asuhan"
                          >
                            <Pencil className="w-3 h-3" />
                          </button>
                        )}
                        {canDelete && (
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(a)}
                            className="p-1.5 rounded-md border border-rose-200 dark:border-rose-900 text-rose-600 cursor-pointer"
                            aria-label="Hapus Asuhan"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
              {visibleRows.length === 0 && (
                <tr>
                  <td colSpan={9} className="py-8 text-center text-slate-400">
                    Tidak ada catatan Asuhan Kebidanan Fatmawati sesuai filter.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Form Modal */}
      {formOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-[2px] flex items-center justify-center p-4 overflow-y-auto">
          <form
            onSubmit={handleSave}
            className="w-full max-w-3xl max-h-[92vh] overflow-y-auto rounded-2xl bg-white dark:bg-[#0F1A15] border border-slate-200 dark:border-[#1E3328] shadow-2xl p-5 space-y-4"
          >
            <div className="flex items-start justify-between gap-2 pb-2 border-b border-slate-200 dark:border-[#1E3328]">
              <div>
                <h3 className="text-sm font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
                  <ClipboardList className="w-4 h-4 text-emerald-600" />
                  {editingId ? `Edit Asuhan Fatmawati (${editingId})` : 'Catat Asuhan Kebidanan Zona Fatmawati (Z01)'}
                </h3>
                <p className="text-[11px] text-slate-500">
                  {FATMAWATI_ASUHAN_LABELS[jenisAsuhan].subtitle}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setFormOpen(false)}
                className="p-1 rounded-lg hover:bg-slate-100 dark:hover:bg-[#1A2D24] cursor-pointer"
                aria-label="Tutup"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Jenis Asuhan Tabs */}
            <div className="grid grid-cols-3 gap-2">
              {JENIS_ORDER.map((j) => (
                <button
                  key={j}
                  type="button"
                  onClick={() => handleJenisChange(j)}
                  className={`py-2 px-3 rounded-xl text-xs font-bold border transition-colors cursor-pointer ${
                    jenisAsuhan === j
                      ? 'bg-emerald-600 text-white border-emerald-600'
                      : 'bg-[#F6FAF7] dark:bg-[#13201A] text-slate-700 dark:text-slate-300 border-slate-200 dark:border-[#243B30]'
                  }`}
                >
                  {FATMAWATI_ASUHAN_LABELS[j].shortLabel}
                </button>
              ))}
            </div>

            {/* Identitas & Kinerja Flags */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div>
                <label className={LABEL_CLS}>Tanggal</label>
                <input type="date" value={tanggal} onChange={(e) => setTanggal(e.target.value)} className={INPUT_CLS} required />
              </div>
              <div>
                <label className={LABEL_CLS}>Jam</label>
                <input type="time" value={jam} onChange={(e) => setJam(e.target.value)} className={INPUT_CLS} required />
              </div>
              <div>
                <label className={LABEL_CLS}>Shift</label>
                <select value={shift} onChange={(e) => setShift(e.target.value as ShiftCode)} className={INPUT_CLS}>
                  <option value="SIF 1">SIF 1 (Pagi)</option>
                  <option value="SIF 2">SIF 2 (Sore)</option>
                  <option value="SIF 3">SIF 3 (Malam)</option>
                </select>
              </div>
              <div>
                <label className={LABEL_CLS}>Status Asuhan</label>
                <select
                  value={statusAsuhan}
                  onChange={(e) => setStatusAsuhan(e.target.value as FatmawatiAsuhanStatus)}
                  className={INPUT_CLS}
                >
                  <option value="PEMANTAUAN">PEMANTAUAN</option>
                  <option value="SELESAI">SELESAI</option>
                  <option value="DIRUJUK">DIRUJUK</option>
                </select>
              </div>

              <div className="col-span-2">
                <label className={LABEL_CLS}>Nama Pasien (Ibu / Bayi) *</label>
                <input
                  type="text"
                  value={namaPasien}
                  onChange={(e) => setNamaPasien(e.target.value)}
                  placeholder="Contoh: Ny. Siti Aminah / By. Ny. Siti"
                  className={INPUT_CLS}
                  required
                />
              </div>
              <div>
                <label className={LABEL_CLS}>No. RM</label>
                <input type="text" value={noRm} onChange={(e) => setNoRm(e.target.value)} placeholder="310402" className={INPUT_CLS} />
              </div>
              <div>
                <label className={LABEL_CLS}>Kamar / Bed</label>
                <div className="grid grid-cols-2 gap-1.5">
                  <input type="text" value={noKamar} onChange={(e) => setNoKamar(e.target.value)} placeholder="301" className={INPUT_CLS} />
                  <input type="text" value={noBed} onChange={(e) => setNoBed(e.target.value)} placeholder="Bed 1" className={INPUT_CLS} />
                </div>
              </div>

              <div className="col-span-2">
                <label className={LABEL_CLS}>Bidan Penanggung Jawab *</label>
                <input
                  type="text"
                  value={bidan}
                  onChange={(e) => setBidan(e.target.value)}
                  placeholder="Nama Bidan"
                  className={INPUT_CLS}
                  required
                />
              </div>

              {jenisAsuhan === 'NIFAS' && (
                <>
                  <div>
                    <label className={LABEL_CLS}>Kondisi Nifas</label>
                    <select
                      value={statusKondisi}
                      onChange={(e) => setStatusKondisi(e.target.value as FatmawatiAsuhanKondisi)}
                      className={INPUT_CLS}
                    >
                      <option value="NORMAL">Nifas Normal</option>
                      <option value="DENGAN_PENYULIT">Dengan Penyulit</option>
                    </select>
                  </div>
                  <div>
                    <label className={LABEL_CLS}>Pelayanan KB Pasca Nifas</label>
                    <select
                      value={kbPascaNifas}
                      onChange={(e) => setKbPascaNifas(e.target.value as 'Ya' | 'Tidak')}
                      className={INPUT_CLS}
                    >
                      <option value="Tidak">Tidak</option>
                      <option value="Ya">Ya (Masuk Kinerja KB)</option>
                    </select>
                  </div>
                  {kbPascaNifas === 'Ya' && (
                    <div className="col-span-2">
                      <label className={LABEL_CLS}>Metode KB Pasca Nifas</label>
                      <select value={metodeKb} onChange={(e) => setMetodeKb(e.target.value)} className={INPUT_CLS}>
                        {FATMAWATI_KB_METHODS.map((m) => (
                          <option key={m} value={m}>
                            {m}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}
                </>
              )}
            </div>

            {/* Tanda Vital */}
            <div className="grid grid-cols-3 sm:grid-cols-5 gap-2.5">
              <div>
                <label className={LABEL_CLS}>TD Sistolik</label>
                <input type="text" value={tdSistolik} onChange={(e) => setTdSistolik(e.target.value)} placeholder="120" className={INPUT_CLS} />
              </div>
              <div>
                <label className={LABEL_CLS}>TD Diastolik</label>
                <input type="text" value={tdDiastolik} onChange={(e) => setTdDiastolik(e.target.value)} placeholder="80" className={INPUT_CLS} />
              </div>
              <div>
                <label className={LABEL_CLS}>Nadi (x/mnt)</label>
                <input type="text" value={nadi} onChange={(e) => setNadi(e.target.value)} placeholder="82" className={INPUT_CLS} />
              </div>
              <div>
                <label className={LABEL_CLS}>Suhu (°C)</label>
                <input type="text" value={suhu} onChange={(e) => setSuhu(e.target.value)} placeholder="36.6" className={INPUT_CLS} />
              </div>
              <div>
                <label className={LABEL_CLS}>RR (x/mnt)</label>
                <input type="text" value={rr} onChange={(e) => setRr(e.target.value)} placeholder="18" className={INPUT_CLS} />
              </div>
            </div>

            {/* Parameter Khusus */}
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
              {PARAM_FIELDS[jenisAsuhan].map((f) => (
                <div key={f.key}>
                  <label className={LABEL_CLS}>{f.label}</label>
                  <input
                    type="text"
                    value={parameterKhusus[f.key] || ''}
                    onChange={(e) =>
                      setParameterKhusus((prev) => ({ ...prev, [f.key]: e.target.value }))
                    }
                    placeholder={f.placeholder}
                    className={INPUT_CLS}
                  />
                </div>
              ))}
            </div>

            {/* SOAP */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
              <div>
                <label className={LABEL_CLS}>S — Subjektif</label>
                <textarea rows={2} value={soapS} onChange={(e) => setSoapS(e.target.value)} placeholder="Keluhan / anamnesis pasien..." className={INPUT_CLS} />
              </div>
              <div>
                <label className={LABEL_CLS}>O — Objektif</label>
                <textarea rows={2} value={soapO} onChange={(e) => setSoapO(e.target.value)} placeholder="Temuan pemeriksaan fisik & penunjang..." className={INPUT_CLS} />
              </div>
              <div>
                <label className={LABEL_CLS}>A — Asesmen</label>
                <textarea rows={2} value={soapA} onChange={(e) => setSoapA(e.target.value)} placeholder="Diagnosis kebidanan / masalah..." className={INPUT_CLS} />
              </div>
              <div>
                <label className={LABEL_CLS}>P — Penatalaksanaan</label>
                <textarea rows={2} value={soapP} onChange={(e) => setSoapP(e.target.value)} placeholder="Rencana asuhan, terapi, edukasi..." className={INPUT_CLS} />
              </div>
            </div>

            {/* Checklist 6 Butir */}
            <div className="rounded-xl border border-emerald-200 dark:border-emerald-900/50 bg-[#F6FAF7] dark:bg-[#13201A] p-3.5 space-y-2">
              <div className="flex items-center justify-between text-xs font-bold text-emerald-800 dark:text-emerald-300">
                <span>Checklist Klinis ({FATMAWATI_ASUHAN_LABELS[jenisAsuhan].shortLabel})</span>
                <span className="font-mono tabular-nums">
                  {formChecklistStats.checked}/{formChecklistStats.total} ({formChecklistStats.pct}%)
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {FATMAWATI_ASUHAN_CHECKLISTS[jenisAsuhan].map((item) => (
                  <label key={item.key} className="flex items-start gap-2 text-xs text-slate-700 dark:text-slate-200 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={Boolean(checklist[item.key])}
                      onChange={(e) =>
                        setChecklist((prev) => ({ ...prev, [item.key]: e.target.checked }))
                      }
                      className="mt-0.5 accent-emerald-600"
                    />
                    <span>{item.label}</span>
                  </label>
                ))}
              </div>
            </div>

            <div>
              <label className={LABEL_CLS}>Catatan Tambahan / Tautan</label>
              <input
                type="text"
                value={catatanTambahan}
                onChange={(e) => setCatatanTambahan(e.target.value)}
                placeholder="Catatan koordinasi DPJP / tindak lanjut..."
                className={INPUT_CLS}
              />
              {(linkedEpisodeId || linkedBayiId) && (
                <p className="mt-1 text-[10px] font-mono text-emerald-700 dark:text-emerald-400">
                  Terhubung: {linkedEpisodeId ? `Episode ${linkedEpisodeId}` : ''} {linkedBayiId ? `· Bayi ${linkedBayiId}` : ''}
                </p>
              )}
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-200 dark:border-[#1E3328]">
              <button
                type="button"
                onClick={() => setFormOpen(false)}
                className="px-4 py-2 rounded-xl border border-slate-200 dark:border-[#243B30] text-xs font-semibold cursor-pointer"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold disabled:opacity-50 cursor-pointer"
              >
                {saving ? 'Menyimpan...' : editingId ? 'Simpan Perubahan' : 'Simpan Asuhan'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Target Opsional Modal */}
      {targetOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-[2px] flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveTargets}
            className="w-full max-w-lg rounded-2xl bg-white dark:bg-[#0F1A15] border border-slate-200 dark:border-[#1E3328] shadow-xl p-5 space-y-4"
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  Target Bulanan Opsional — 5 Kinerja Fatmawati
                </h3>
                <p className="text-[11px] text-slate-500">Kosongkan kolom untuk menampilkan status TDD.</p>
              </div>
              <button type="button" onClick={() => setTargetOpen(false)} className="p-1 rounded-lg hover:bg-slate-100 dark:hover:bg-[#1A2D24] cursor-pointer" aria-label="Tutup">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-2.5">
              {FATMAWATI_KINERJA_DEFS.map((def) => (
                <div key={def.key} className="flex items-center gap-3">
                  <label className="flex-1 text-xs font-medium text-slate-700 dark:text-slate-200">
                    {def.nomor}. {def.label}
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={targetDraft[def.key]}
                    onChange={(e) =>
                      setTargetDraft((prev) => ({ ...prev, [def.key]: e.target.value }))
                    }
                    placeholder="TDD"
                    className="w-24 px-3 py-1.5 rounded-xl bg-[#F6FAF7] dark:bg-[#0B1410] border border-[#DCE5DF] dark:border-[#243B31] text-xs font-mono text-right"
                  />
                </div>
              ))}
            </div>
            <div className="flex justify-end gap-2 pt-2 border-t border-slate-200 dark:border-[#1E3328]">
              <button type="button" onClick={() => setTargetOpen(false)} className="px-4 py-2 rounded-xl border border-slate-200 dark:border-[#243B30] text-xs font-semibold cursor-pointer">
                Batal
              </button>
              <button type="submit" disabled={saving} className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold disabled:opacity-50 cursor-pointer">
                {saving ? 'Menyimpan...' : 'Simpan Target'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* In-app Delete Confirm Modal */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-[2px] flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl bg-white dark:bg-[#0F1A15] border border-slate-200 dark:border-[#1E3328] shadow-xl p-5 space-y-4">
            <div className="flex items-start justify-between gap-2">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">Konfirmasi Hapus Asuhan</h3>
              <button type="button" onClick={() => setDeleteTarget(null)} className="p-1 rounded-lg hover:bg-slate-100 dark:hover:bg-[#1A2D24] cursor-pointer" aria-label="Tutup">
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-300">
              Hapus catatan <strong>{deleteTarget.idAsuhan} — {deleteTarget.namaPasien}</strong> secara permanen?
            </p>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setDeleteTarget(null)} className="px-4 py-2 rounded-xl border border-slate-200 dark:border-[#243B30] text-xs font-semibold cursor-pointer">
                Batal
              </button>
              <button type="button" disabled={saving} onClick={handleConfirmDelete} className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold disabled:opacity-50 cursor-pointer">
                {saving ? 'Menghapus...' : 'Ya, Hapus'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
