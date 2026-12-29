import React, { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  Baby,
  CheckCircle2,
  ClipboardList,
  Download,
  HeartPulse,
  Pencil,
  Plus,
  Search,
  Settings2,
  ShieldAlert,
  Trash2,
  X,
} from 'lucide-react';
import { apiFetch } from '../lib/api';
import type { UserProfile } from '../shared/types';
import {
  computeAsuhanChecklistStats,
  computePonekAsuhanKinerja,
  getPonekWibToday,
  PONEK_ABORTUS_TYPES,
  PONEK_ASUHAN_CHECKLISTS,
  PONEK_ASUHAN_LABELS,
  PONEK_KB_METHODS,
  PONEK_KINERJA_DEFS,
  PONEK_SHIFTS,
  type PonekAsuhanJenis,
  type PonekAsuhanKondisi,
  type PonekAsuhanPrefill,
  type PonekAsuhanRecord,
  type PonekAsuhanStatus,
  type PonekKinerjaKey,
  type PonekScopeMode,
  type PonekShiftName,
  type PonekStateBundle,
  type PonekSubUnit,
} from '../shared/ponek';

interface PonekAsuhanPanelProps {
  state: PonekStateBundle;
  user: UserProfile;
  canEdit: boolean;
  canDelete: boolean;
  canManageTargets: boolean;
  prefill: PonekAsuhanPrefill | null;
  onPrefillHandled: () => void;
  onChanged: () => void;
  onToast: (msg: string, tone?: 'success' | 'error' | 'info') => void;
}

const INPUT_CLS =
  'w-full px-3 py-1.5 rounded-xl bg-[#F6FAF7] dark:bg-[#0B1410] border border-[#DCE5DF] dark:border-[#243B31] text-xs text-[#0F1E17] dark:text-white focus:outline-none focus:border-[#15803D]';
const LABEL_CLS = 'block text-[11px] font-semibold text-[#55695E] dark:text-[#9BB2A5] mb-1';

const JENIS_ORDER: PonekAsuhanJenis[] = ['HAMIL', 'POST_PARTUM', 'BAYI_SEHAT', 'ABORTUS'];

const PARAM_FIELDS: Record<PonekAsuhanJenis, Array<{ key: string; label: string; placeholder: string; options?: readonly string[] }>> = {
  HAMIL: [
    { key: 'gpa', label: 'Status GPA', placeholder: 'G2P1A0' },
    { key: 'ukMgg', label: 'Usia Kehamilan (mgg)', placeholder: '38' },
    { key: 'tfu', label: 'TFU', placeholder: '32 cm' },
    { key: 'djj', label: 'DJJ', placeholder: '140 x/mnt' },
    { key: 'his', label: 'HIS / Kontraksi', placeholder: '3x10 mnt / 35 dtk' },
    { key: 'pembukaan', label: 'Pembukaan / Ketuban', placeholder: '3 cm, utuh' },
  ],
  POST_PARTUM: [
    { key: 'jamPascaSalin', label: 'Jam / Hari Pasca Salin', placeholder: '2 jam' },
    { key: 'tfu', label: 'TFU', placeholder: '2 jari bawah pusat' },
    { key: 'kontraksi', label: 'Kontraksi Uterus', placeholder: 'Keras / Baik' },
    { key: 'lokia', label: 'Lokia / Perdarahan', placeholder: 'Rubra normal (±100 cc)' },
    { key: 'luka', label: 'Perineum / Luka SC', placeholder: 'Bersih, tidak rembes' },
    { key: 'laktasi', label: 'Laktasi & BAK', placeholder: 'Lancar / BAK spontan' },
  ],
  BAYI_SEHAT: [
    { key: 'beratLahir', label: 'Berat Lahir (gram)', placeholder: '3100' },
    { key: 'panjangBadan', label: 'Panjang Badan (cm)', placeholder: '49' },
    { key: 'lingkarKepala', label: 'Lingkar Kepala (cm)', placeholder: '33' },
    { key: 'apgar', label: 'Skor Apgar (1\'/5\')', placeholder: '8/9' },
    { key: 'imd', label: 'Pelaksanaan IMD', placeholder: 'Ya', options: ['Ya', 'Tidak', 'Eksklusi'] },
    { key: 'asiStatus', label: 'ASI / Tali Pusat', placeholder: 'Aktif menghisap, kering' },
  ],
  ABORTUS: [
    { key: 'ukMgg', label: 'Usia Kehamilan (mgg)', placeholder: '10' },
    { key: 'jenisAbortus', label: 'Jenis Abortus', placeholder: 'Abortus Inkomplit', options: PONEK_ABORTUS_TYPES },
    { key: 'perdarahan', label: 'Perdarahan Pervaginam', placeholder: 'Sedang (gumpalan)' },
    { key: 'serviks', label: 'Status Serviks / Nyeri', placeholder: 'Terbuka 1 jari / Kram' },
    { key: 'hb', label: 'Kadar Hb (bila ada)', placeholder: '10.6 g/dL' },
    { key: 'rencanaEvakuasi', label: 'Rencana DPJP', placeholder: 'USG / Medikamentosa / Kuretase' },
  ],
};

function statusBadge(status: PonekAsuhanStatus): string {
  if (status === 'SELESAI') return 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300';
  if (status === 'DIRUJUK') return 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300';
  return 'bg-blue-100 text-blue-800 dark:bg-blue-950/60 dark:text-blue-300';
}

function statusLabel(status: PonekAsuhanStatus): string {
  if (status === 'SELESAI') return 'Selesai';
  if (status === 'DIRUJUK') return 'Dirujuk';
  return 'Pemantauan';
}

function makeEmptyForm(user: UserProfile, prefill?: PonekAsuhanPrefill | null): Omit<PonekAsuhanRecord, 'timestampInput' | 'periodeBulan' | 'tahun'> {
  const today = getPonekWibToday();
  const nowHm = new Date().toTimeString().slice(0, 5);
  const jenis: PonekAsuhanJenis = prefill?.jenisAsuhan || 'HAMIL';
  return {
    idAsuhan: '',
    tanggal: today,
    jam: nowHm,
    shift: prefill?.shift || 'SIF 1 Pagi',
    subUnit: prefill?.subUnit || 'VK_BERSALIN',
    jenisAsuhan: jenis,
    statusAsuhan: 'PEMANTAUAN',
    statusKondisi: prefill?.statusKondisi || 'NORMAL',
    isGawatMaternal: jenis === 'ABORTUS' ? 'Ya' : prefill?.isGawatMaternal || 'Tidak',
    kbPascaNifas: 'Tidak',
    metodeKb: '',
    linkedPonekId: prefill?.linkedPonekId || '',
    linkedVkId: prefill?.linkedVkId || '',
    kodeBed: prefill?.kodeBed || (prefill?.subUnit === 'IGD_PONEK' ? 'PNK-01' : 'VK-01'),
    noRm: prefill?.noRm || '',
    namaPasien: prefill?.namaPasien || '',
    bidanPenanggungJawab: prefill?.bidanPenanggungJawab || user.namaLengkap,
    tdSistolik: '',
    tdDiastolik: '',
    nadi: '',
    suhu: '',
    rr: '',
    parameterKhusus: { ...(prefill?.parameterKhusus || {}) },
    soapS: '',
    soapO: '',
    soapA: '',
    soapP: '',
    checklist: {},
    catatanTambahan: '',
  };
}

export function PonekAsuhanPanel({
  state,
  user,
  canEdit,
  canDelete,
  canManageTargets,
  prefill,
  onPrefillHandled,
  onChanged,
  onToast,
}: PonekAsuhanPanelProps) {
  const today = getPonekWibToday();
  const monthStart = `${today.slice(0, 7)}-01`;
  const [tglAwal, setTglAwal] = useState(monthStart);
  const [tglAkhir, setTglAkhir] = useState(today);
  const [cakupan, setCakupan] = useState<PonekScopeMode>('GABUNGAN');
  const [filterJenis, setFilterJenis] = useState<PonekAsuhanJenis | 'ALL'>('ALL');
  const [search, setSearch] = useState('');

  const [formOpen, setFormOpen] = useState(false);
  const [form, setForm] = useState(() => makeEmptyForm(user, null));
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<PonekAsuhanRecord | null>(null);
  const [targetModalOpen, setTargetModalOpen] = useState(false);
  const [targetDraft, setTargetDraft] = useState<Record<PonekKinerjaKey, string>>(() => ({
    obs_hamil: '',
    obs_lahir_normal: '',
    obs_lahir_penyulit: '',
    obs_nifas_normal: '',
    obs_nifas_penyulit: '',
    tindakan_gawat_maternal: '',
    kb_pasca_nifas: '',
  }));

  useEffect(() => {
    if (!prefill) return;
    setForm(makeEmptyForm(user, prefill));
    setFormOpen(true);
    onPrefillHandled();
  }, [prefill, user, onPrefillHandled]);

  const bidanOptions = useMemo(() => {
    const names = new Set<string>();
    for (const b of state.ref.bidanVk) names.add(b.nama);
    for (const p of state.ref.perawatPonek) names.add(p.nama);
    if (user.namaLengkap) names.add(user.namaLengkap);
    return Array.from(names);
  }, [state.ref.bidanVk, state.ref.perawatPonek, user.namaLengkap]);

  const result = useMemo(
    () =>
      computePonekAsuhanKinerja(state, {
        tglAwal,
        tglAkhir,
        cakupan,
        jenisAsuhan: filterJenis,
      }),
    [state, tglAwal, tglAkhir, cakupan, filterJenis]
  );

  const visibleRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return result.filteredAsuhan;
    return result.filteredAsuhan.filter((r) =>
      [r.idAsuhan, r.namaPasien, r.noRm, r.bidanPenanggungJawab, r.kodeBed, r.soapA, r.soapP, r.metodeKb]
        .join(' ')
        .toLowerCase()
        .includes(q)
    );
  }, [result.filteredAsuhan, search]);

  const openNew = (jenis: PonekAsuhanJenis = 'HAMIL') => {
    setForm({
      ...makeEmptyForm(user, null),
      jenisAsuhan: jenis,
      subUnit: jenis === 'ABORTUS' ? 'IGD_PONEK' : 'VK_BERSALIN',
      kodeBed: jenis === 'ABORTUS' ? 'PNK-01' : 'VK-01',
      isGawatMaternal: jenis === 'ABORTUS' ? 'Ya' : 'Tidak',
    });
    setFormOpen(true);
  };

  const openEdit = (rec: PonekAsuhanRecord) => {
    setForm({
      idAsuhan: rec.idAsuhan,
      tanggal: rec.tanggal,
      jam: rec.jam,
      shift: rec.shift,
      subUnit: rec.subUnit,
      jenisAsuhan: rec.jenisAsuhan,
      statusAsuhan: rec.statusAsuhan,
      statusKondisi: rec.statusKondisi,
      isGawatMaternal: rec.isGawatMaternal,
      kbPascaNifas: rec.kbPascaNifas,
      metodeKb: rec.metodeKb,
      linkedPonekId: rec.linkedPonekId,
      linkedVkId: rec.linkedVkId,
      kodeBed: rec.kodeBed,
      noRm: rec.noRm,
      namaPasien: rec.namaPasien,
      bidanPenanggungJawab: rec.bidanPenanggungJawab,
      tdSistolik: rec.tdSistolik,
      tdDiastolik: rec.tdDiastolik,
      nadi: rec.nadi,
      suhu: rec.suhu,
      rr: rec.rr,
      parameterKhusus: { ...(rec.parameterKhusus || {}) },
      soapS: rec.soapS,
      soapO: rec.soapO,
      soapA: rec.soapA,
      soapP: rec.soapP,
      checklist: { ...(rec.checklist || {}) },
      catatanTambahan: rec.catatanTambahan,
    });
    setFormOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.namaPasien.trim()) {
      onToast('Nama pasien wajib diisi.', 'error');
      return;
    }
    setSaving(true);
    try {
      const res = await apiFetch<{ message: string }>('/api/ponek/asuhan', {
        method: 'POST',
        body: JSON.stringify(form),
      });
      onToast(res.message || 'Asuhan Kebidanan tersimpan.', 'success');
      setFormOpen(false);
      onChanged();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Gagal menyimpan Asuhan Kebidanan.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setSaving(true);
    try {
      const res = await apiFetch<{ message: string }>(`/api/ponek/asuhan/${encodeURIComponent(deleteTarget.idAsuhan)}`, {
        method: 'DELETE',
      });
      onToast(res.message || 'Asuhan Kebidanan dihapus.', 'info');
      setDeleteTarget(null);
      onChanged();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Gagal menghapus catatan.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const openTargetModal = () => {
    const cur = state.kinerjaTargets || {};
    setTargetDraft({
      obs_hamil: cur.obs_hamil ? String(cur.obs_hamil) : '',
      obs_lahir_normal: cur.obs_lahir_normal ? String(cur.obs_lahir_normal) : '',
      obs_lahir_penyulit: cur.obs_lahir_penyulit ? String(cur.obs_lahir_penyulit) : '',
      obs_nifas_normal: cur.obs_nifas_normal ? String(cur.obs_nifas_normal) : '',
      obs_nifas_penyulit: cur.obs_nifas_penyulit ? String(cur.obs_nifas_penyulit) : '',
      tindakan_gawat_maternal: cur.tindakan_gawat_maternal ? String(cur.tindakan_gawat_maternal) : '',
      kb_pasca_nifas: cur.kb_pasca_nifas ? String(cur.kb_pasca_nifas) : '',
    });
    setTargetModalOpen(true);
  };

  const handleSaveTargets = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await apiFetch<{ message: string }>('/api/ponek/kinerja-targets', {
        method: 'PUT',
        body: JSON.stringify(targetDraft),
      });
      onToast(res.message || 'Target opsional tersimpan.', 'success');
      setTargetModalOpen(false);
      onChanged();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Gagal menyimpan target.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const buildExportData = () => {
    const headers = [
      'ID',
      'Tanggal',
      'Jam',
      'Sub-Unit',
      'Bed',
      'Jenis Asuhan',
      'No RM',
      'Pasien',
      'Bidan',
      'Kondisi',
      'Gawat',
      'KB Pasca Nifas',
      'Checklist %',
      'SOAP Lengkap',
      'Status',
    ];
    const rows = visibleRows.map((r) => {
      const st = computeAsuhanChecklistStats(r);
      return [
        r.idAsuhan,
        r.tanggal,
        r.jam,
        r.subUnit === 'IGD_PONEK' ? 'PONEK' : 'VK',
        r.kodeBed || '-',
        PONEK_ASUHAN_LABELS[r.jenisAsuhan].shortLabel,
        r.noRm || '-',
        r.namaPasien,
        r.bidanPenanggungJawab,
        r.statusKondisi === 'DENGAN_PENYULIT' ? 'Dengan Penyulit' : 'Normal',
        r.isGawatMaternal,
        r.kbPascaNifas === 'Ya' ? r.metodeKb || 'Ya' : 'Tidak',
        `${st.pct}%`,
        st.soapComplete ? 'Lengkap' : 'Belum Lengkap',
        statusLabel(r.statusAsuhan),
      ];
    });
    return { headers, rows };
  };

  const handleExportCsv = async () => {
    const { headers, rows } = buildExportData();
    const { exportPonekCsv } = await import('../lib/ponekExports');
    exportPonekCsv(`asuhan-kebidanan-${tglAwal}-${tglAkhir}`, headers, rows);
    onToast('CSV Asuhan Kebidanan berhasil diunduh.', 'success');
  };

  const handleExportPdf = async () => {
    const { headers, rows } = buildExportData();
    const { exportPonekHistoryPdf } = await import('../lib/ponekExports');
    exportPonekHistoryPdf(
      'Rekap Asuhan Kebidanan PONEK & VK',
      `Periode: ${tglAwal} s.d. ${tglAkhir} · Total: ${rows.length} catatan · Kepatuhan Checklist: ${result.avgChecklistPct ?? 'TDD'}%`,
      headers,
      rows,
      `asuhan-kebidanan-${tglAwal}-${tglAkhir}`
    );
    onToast('PDF Asuhan Kebidanan berhasil diunduh.', 'success');
  };

  const activeChecklistDefs = PONEK_ASUHAN_CHECKLISTS[form.jenisAsuhan];
  const formStats = computeAsuhanChecklistStats(form);

  return (
    <div className="space-y-5">
      {/* Header & Quick Actions */}
      <div className="rounded-2xl border border-[#DCE5DF] dark:border-[#243B31] bg-white dark:bg-[#0F1A15] p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h2 className="text-base font-bold text-[#0F1E17] dark:text-white flex items-center gap-2">
            <HeartPulse className="w-5 h-5 text-[#15803D] dark:text-[#34D399]" />
            Asuhan Kebidanan &amp; 7 Kinerja VK PONEK
          </h2>
          <p className="text-xs text-[#55695E] dark:text-[#9BB2A5] mt-0.5">
            Formulir SOAP terstruktur &amp; checklist klinis untuk pasien hamil, post partum, bayi sehat, dan abortus — terhitung otomatis ke kinerja kebidanan.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {canEdit && (
            <>
              <button
                type="button"
                onClick={() => openNew('HAMIL')}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#064E3B] hover:bg-[#053D2E] dark:bg-[#15803D] text-white text-xs font-bold cursor-pointer whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5" />
                Catat Asuhan
              </button>
              <button
                type="button"
                onClick={() => openNew('POST_PARTUM')}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-blue-200 dark:border-blue-800 bg-blue-50 dark:bg-blue-950/40 text-blue-800 dark:text-blue-300 text-xs font-semibold cursor-pointer whitespace-nowrap"
              >
                + Post Partum
              </button>
              <button
                type="button"
                onClick={() => openNew('BAYI_SEHAT')}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-teal-200 dark:border-teal-800 bg-teal-50 dark:bg-teal-950/40 text-teal-800 dark:text-teal-300 text-xs font-semibold cursor-pointer whitespace-nowrap"
              >
                <Baby className="w-3.5 h-3.5" />
                Bayi Sehat
              </button>
              <button
                type="button"
                onClick={() => openNew('ABORTUS')}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-rose-200 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 text-rose-800 dark:text-rose-300 text-xs font-semibold cursor-pointer whitespace-nowrap"
              >
                <ShieldAlert className="w-3.5 h-3.5" />
                Abortus
              </button>
            </>
          )}
        </div>
      </div>

      {/* 4 Asuhan KPI + Checklist / SOAP */}
      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3">
        {JENIS_ORDER.map((jenis) => {
          const meta = PONEK_ASUHAN_LABELS[jenis];
          const count = result.byJenis[jenis];
          const isSelected = filterJenis === jenis;
          return (
            <button
              key={jenis}
              type="button"
              onClick={() => setFilterJenis(isSelected ? 'ALL' : jenis)}
              className={`text-left rounded-2xl border p-3.5 transition-colors cursor-pointer ${
                isSelected
                  ? 'border-[#15803D] bg-[#ECFDF5] dark:bg-[#132920]'
                  : 'border-[#DCE5DF] dark:border-[#243B31] bg-white dark:bg-[#0F1A15] hover:border-[#15803D]/50'
              }`}
            >
              <div className="text-[11px] font-semibold text-[#55695E] dark:text-[#9BB2A5]">{meta.shortLabel}</div>
              <div className="text-2xl font-bold font-mono tabular-nums text-[#0F1E17] dark:text-white mt-1">{count}</div>
              <div className="text-[10px] text-[#55695E] dark:text-[#9BB2A5] truncate mt-0.5">{meta.subtitle}</div>
            </button>
          );
        })}
        <div className="rounded-2xl border border-[#DCE5DF] dark:border-[#243B31] bg-white dark:bg-[#0F1A15] p-3.5">
          <div className="text-[11px] font-semibold text-[#55695E] dark:text-[#9BB2A5]">Kepatuhan Checklist</div>
          <div className="text-2xl font-bold font-mono tabular-nums text-[#15803D] dark:text-[#34D399] mt-1">
            {result.avgChecklistPct !== null ? `${result.avgChecklistPct.toFixed(1)}%` : 'TDD'}
          </div>
          <div className="text-[10px] text-[#55695E] dark:text-[#9BB2A5] mt-0.5">{result.totalAsuhan} catatan periode</div>
        </div>
        <div className="rounded-2xl border border-[#DCE5DF] dark:border-[#243B31] bg-white dark:bg-[#0F1A15] p-3.5">
          <div className="text-[11px] font-semibold text-[#55695E] dark:text-[#9BB2A5]">SOAP Lengkap</div>
          <div className="text-2xl font-bold font-mono tabular-nums text-blue-700 dark:text-blue-400 mt-1">
            {result.soapLengkapPct !== null ? `${result.soapLengkapPct.toFixed(1)}%` : 'TDD'}
          </div>
          <div className="text-[10px] text-[#55695E] dark:text-[#9BB2A5] mt-0.5">S, O, A, dan P terisi</div>
        </div>
      </div>

      {/* 7 Poin Kinerja VK & PONEK */}
      <div className="rounded-2xl border border-[#DCE5DF] dark:border-[#243B31] bg-white dark:bg-[#0F1A15] p-4 sm:p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold text-[#0F1E17] dark:text-white flex items-center gap-2">
              <Activity className="w-4 h-4 text-[#15803D] dark:text-[#34D399]" />
              Rekap Otomatis 7 Indikator Kinerja VK &amp; PONEK
            </h3>
            <p className="text-[11px] text-[#55695E] dark:text-[#9BB2A5]">
              Dihitung otomatis dari catatan Asuhan Kebidanan &amp; transaksi PONEK/VK tanpa duplikasi.
            </p>
          </div>
          {canManageTargets && (
            <button
              type="button"
              onClick={openTargetModal}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[#DCE5DF] dark:border-[#243B31] text-xs font-semibold text-[#0F1E17] dark:text-white hover:border-[#15803D] cursor-pointer"
            >
              <Settings2 className="w-3.5 h-3.5" />
              Atur Target Opsional
            </button>
          )}
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-7 gap-2.5">
          {result.kinerjaItems.map((item) => {
            const tone =
              item.status === 'TERCAPAI'
                ? 'text-emerald-700 dark:text-emerald-300'
                : item.status === 'EVALUASI'
                  ? 'text-amber-700 dark:text-amber-300'
                  : 'text-[#55695E] dark:text-[#9BB2A5]';
            return (
              <div
                key={item.key}
                className="rounded-xl border border-[#E6EFE9] dark:border-[#1E3328] bg-[#F8FBF9] dark:bg-[#0B1410] p-3 flex flex-col justify-between gap-2"
              >
                <div className="text-[11px] font-semibold text-[#0F1E17] dark:text-slate-100 leading-snug">
                  <span className="font-mono text-[#15803D] dark:text-[#34D399] mr-1">{item.nomor}.</span>
                  {item.shortLabel}
                </div>
                <div className="flex items-baseline justify-between gap-1">
                  <span className="text-xl font-bold font-mono tabular-nums text-[#0F1E17] dark:text-white">
                    {item.realisasi}
                  </span>
                  <span className={`text-[10px] font-semibold font-mono ${tone}`}>
                    {item.target !== null ? `/${item.target} (${item.capaianPct}%)` : 'Target: —'}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Filters & Export Bar */}
      <div className="rounded-2xl border border-[#DCE5DF] dark:border-[#243B31] bg-white dark:bg-[#0F1A15] p-4 space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2.5 items-end">
          <div className="lg:col-span-2">
            <label className={LABEL_CLS}>Cari Pasien / RM / Bidan / Asesmen</label>
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-[#55695E] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Nama pasien, No. RM, bidan, bed..."
                className={`${INPUT_CLS} pl-8`}
              />
            </div>
          </div>
          <div>
            <label className={LABEL_CLS}>Dari Tanggal</label>
            <input type="date" value={tglAwal} onChange={(e) => setTglAwal(e.target.value)} className={INPUT_CLS} />
          </div>
          <div>
            <label className={LABEL_CLS}>Sampai Tanggal</label>
            <input type="date" value={tglAkhir} onChange={(e) => setTglAkhir(e.target.value)} className={INPUT_CLS} />
          </div>
          <div>
            <label className={LABEL_CLS}>Cakupan</label>
            <select value={cakupan} onChange={(e) => setCakupan(e.target.value as PonekScopeMode)} className={INPUT_CLS}>
              <option value="GABUNGAN">Gabungan PONEK &amp; VK</option>
              <option value="IGD_PONEK">IGD PONEK</option>
              <option value="VK_BERSALIN">Kamar Bersalin (VK)</option>
            </select>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleExportCsv}
              className="flex-1 inline-flex items-center justify-center gap-1 px-2.5 py-1.5 rounded-xl border border-[#DCE5DF] dark:border-[#243B31] text-xs font-semibold text-[#0F1E17] dark:text-white hover:border-[#15803D] cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              CSV
            </button>
            <button
              type="button"
              onClick={handleExportPdf}
              className="flex-1 inline-flex items-center justify-center gap-1 px-2.5 py-1.5 rounded-xl bg-[#064E3B] dark:bg-[#15803D] text-white text-xs font-semibold cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              PDF
            </button>
          </div>
        </div>

        {/* Records Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-[#E6EFE9] dark:border-[#243B31] text-[11px] text-[#55695E] dark:text-[#9BB2A5]">
                <th className="py-2.5 px-2.5 font-semibold">Tanggal / Unit</th>
                <th className="py-2.5 px-2.5 font-semibold">Jenis Asuhan</th>
                <th className="py-2.5 px-2.5 font-semibold">Pasien &amp; Bed</th>
                <th className="py-2.5 px-2.5 font-semibold">Bidan &amp; Tag Kinerja</th>
                <th className="py-2.5 px-2.5 font-semibold">Checklist &amp; SOAP</th>
                <th className="py-2.5 px-2.5 font-semibold">Status</th>
                <th className="py-2.5 px-2.5 text-right font-semibold">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EEF4F0] dark:divide-[#1D2F27]">
              {visibleRows.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-[#55695E] dark:text-[#9BB2A5]">
                    Belum ada catatan Asuhan Kebidanan pada filter ini.
                  </td>
                </tr>
              ) : (
                visibleRows.map((rec) => {
                  const st = computeAsuhanChecklistStats(rec);
                  const meta = PONEK_ASUHAN_LABELS[rec.jenisAsuhan];
                  return (
                    <tr key={rec.idAsuhan} className="hover:bg-[#F3FAF5] dark:hover:bg-[#13221B] align-top">
                      <td className="py-2.5 px-2.5 whitespace-nowrap">
                        <div className="font-mono font-semibold text-[#0F1E17] dark:text-white">{rec.tanggal}</div>
                        <div className="text-[11px] text-[#55695E] dark:text-[#9BB2A5]">
                          {rec.jam} · {rec.subUnit === 'IGD_PONEK' ? 'PONEK' : 'VK'}
                        </div>
                      </td>
                      <td className="py-2.5 px-2.5 whitespace-nowrap">
                        <span className={`inline-block px-2 py-0.5 rounded-lg text-[11px] font-semibold ${meta.badgeClass}`}>
                          {meta.shortLabel}
                        </span>
                        <div className="font-mono text-[10px] text-[#55695E] dark:text-[#9BB2A5] mt-1">{rec.idAsuhan}</div>
                      </td>
                      <td className="py-2.5 px-2.5 min-w-[160px]">
                        <div className="font-semibold text-[#0F1E17] dark:text-white">{rec.namaPasien}</div>
                        <div className="text-[11px] text-[#55695E] dark:text-[#9BB2A5] font-mono">
                          RM {rec.noRm || '-'} · {rec.kodeBed || '-'}
                        </div>
                      </td>
                      <td className="py-2.5 px-2.5 min-w-[180px]">
                        <div className="font-medium text-[#0F1E17] dark:text-slate-100">{rec.bidanPenanggungJawab}</div>
                        <div className="flex flex-wrap gap-1 mt-1">
                          <span
                            className={`text-[10px] font-semibold px-1.5 py-0.5 rounded ${
                              rec.statusKondisi === 'DENGAN_PENYULIT'
                                ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
                                : 'bg-slate-100 text-slate-700 dark:bg-[#1A2B23] dark:text-slate-300'
                            }`}
                          >
                            {rec.statusKondisi === 'DENGAN_PENYULIT' ? 'Dengan Penyulit' : 'Normal'}
                          </span>
                          {rec.isGawatMaternal === 'Ya' && (
                            <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-rose-100 text-rose-800 dark:bg-rose-950/60 dark:text-rose-300">
                              Gawat Maternal
                            </span>
                          )}
                          {rec.kbPascaNifas === 'Ya' && (
                            <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-teal-100 text-teal-800 dark:bg-teal-950/60 dark:text-teal-300">
                              KB: {rec.metodeKb || 'Ya'}
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="py-2.5 px-2.5 whitespace-nowrap">
                        <div className="flex items-center gap-1.5 font-mono font-semibold text-[#0F1E17] dark:text-white">
                          <CheckCircle2 className={`w-3.5 h-3.5 ${st.pct === 100 ? 'text-emerald-600' : 'text-amber-500'}`} />
                          {st.checked}/{st.total} ({st.pct}%)
                        </div>
                        <div className="text-[10px] mt-0.5 text-[#55695E] dark:text-[#9BB2A5]">
                          SOAP: {st.soapComplete ? 'Lengkap' : 'Belum lengkap'}
                        </div>
                      </td>
                      <td className="py-2.5 px-2.5 whitespace-nowrap">
                        <span className={`inline-block px-2 py-0.5 rounded-lg text-[11px] font-semibold ${statusBadge(rec.statusAsuhan)}`}>
                          {statusLabel(rec.statusAsuhan)}
                        </span>
                      </td>
                      <td className="py-2.5 px-2.5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          {canEdit && (
                            <button
                              type="button"
                              onClick={() => openEdit(rec)}
                              className="p-1.5 rounded-lg border border-[#DCE5DF] dark:border-[#243B31] text-[#0F1E17] dark:text-white hover:border-[#15803D] cursor-pointer"
                              aria-label="Edit Asuhan"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                          )}
                          {canDelete && (
                            <button
                              type="button"
                              onClick={() => setDeleteTarget(rec)}
                              className="p-1.5 rounded-lg border border-rose-200 dark:border-rose-900 text-rose-600 cursor-pointer"
                              aria-label="Hapus Asuhan"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal Form SOAP + Checklist Klinis */}
      {formOpen && (
        <div className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5 overflow-y-auto">
          <div className="bg-white dark:bg-[#0F1A15] border border-[#DCE5DF] dark:border-[#243B31] rounded-3xl w-full max-w-4xl max-h-[92vh] overflow-y-auto shadow-2xl">
            <div className="sticky top-0 z-10 bg-white dark:bg-[#0F1A15] border-b border-[#E6EFE9] dark:border-[#243B31] px-5 py-4 flex items-center justify-between gap-3">
              <div>
                <h3 className="text-sm sm:text-base font-bold text-[#0F1E17] dark:text-white flex items-center gap-2">
                  <ClipboardList className="w-4 h-4 text-[#15803D]" />
                  {form.idAsuhan ? `Edit ${form.idAsuhan}` : 'Catat Asuhan Kebidanan Baru'}
                </h3>
                <p className="text-[11px] text-[#55695E] dark:text-[#9BB2A5]">
                  Checklist terisi: {formStats.checked}/{formStats.total} ({formStats.pct}%) · SOAP:{' '}
                  {formStats.soapComplete ? 'Lengkap' : 'Belum lengkap'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setFormOpen(false)}
                className="p-2 rounded-xl border border-[#DCE5DF] dark:border-[#243B31] text-[#55695E] hover:text-[#0F1E17] cursor-pointer"
                aria-label="Tutup"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSave} className="p-5 space-y-5">
              {/* Jenis Asuhan Selector */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {JENIS_ORDER.map((jenis) => {
                  const meta = PONEK_ASUHAN_LABELS[jenis];
                  const active = form.jenisAsuhan === jenis;
                  return (
                    <button
                      key={jenis}
                      type="button"
                      onClick={() =>
                        setForm((prev) => ({
                          ...prev,
                          jenisAsuhan: jenis,
                          checklist: {},
                          isGawatMaternal: jenis === 'ABORTUS' ? 'Ya' : jenis === 'BAYI_SEHAT' ? 'Tidak' : prev.isGawatMaternal,
                          kbPascaNifas: jenis === 'POST_PARTUM' || jenis === 'ABORTUS' ? prev.kbPascaNifas : 'Tidak',
                        }))
                      }
                      className={`px-3 py-2.5 rounded-xl border text-left transition-colors cursor-pointer ${
                        active
                          ? 'border-[#15803D] bg-[#ECFDF5] dark:bg-[#132920]'
                          : 'border-[#DCE5DF] dark:border-[#243B31] hover:border-[#15803D]/50'
                      }`}
                    >
                      <div className="text-xs font-bold text-[#0F1E17] dark:text-white">{meta.shortLabel}</div>
                      <div className="text-[10px] text-[#55695E] dark:text-[#9BB2A5] truncate">{meta.subtitle}</div>
                    </button>
                  );
                })}
              </div>

              {/* Identitas & Metadata */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <div>
                  <label className={LABEL_CLS}>Tanggal</label>
                  <input type="date" value={form.tanggal} onChange={(e) => setForm({ ...form, tanggal: e.target.value })} className={INPUT_CLS} required />
                </div>
                <div>
                  <label className={LABEL_CLS}>Jam</label>
                  <input type="time" value={form.jam} onChange={(e) => setForm({ ...form, jam: e.target.value })} className={INPUT_CLS} required />
                </div>
                <div>
                  <label className={LABEL_CLS}>Sub-Unit</label>
                  <select
                    value={form.subUnit}
                    onChange={(e) => setForm({ ...form, subUnit: e.target.value as PonekSubUnit })}
                    className={INPUT_CLS}
                  >
                    <option value="IGD_PONEK">IGD PONEK (PNK-01)</option>
                    <option value="VK_BERSALIN">Kamar Bersalin / VK</option>
                  </select>
                </div>
                <div>
                  <label className={LABEL_CLS}>Shift</label>
                  <select value={form.shift} onChange={(e) => setForm({ ...form, shift: e.target.value as PonekShiftName })} className={INPUT_CLS}>
                    {PONEK_SHIFTS.map((s) => (
                      <option key={s} value={s}>{s}</option>
                    ))}
                  </select>
                </div>
                <div className="lg:col-span-2">
                  <label className={LABEL_CLS}>Nama Pasien *</label>
                  <input value={form.namaPasien} onChange={(e) => setForm({ ...form, namaPasien: e.target.value })} placeholder="Contoh: Ny. Ai Rohaeti" className={INPUT_CLS} required />
                </div>
                <div>
                  <label className={LABEL_CLS}>No. RM</label>
                  <input value={form.noRm} onChange={(e) => setForm({ ...form, noRm: e.target.value })} placeholder="100065" className={INPUT_CLS} />
                </div>
                <div>
                  <label className={LABEL_CLS}>Kode Bed</label>
                  <input value={form.kodeBed} onChange={(e) => setForm({ ...form, kodeBed: e.target.value })} placeholder="PNK-01 / VK-01" className={INPUT_CLS} />
                </div>
                <div className="lg:col-span-2">
                  <label className={LABEL_CLS}>Bidan Penanggung Jawab</label>
                  <input
                    list="ponek-bidan-list"
                    value={form.bidanPenanggungJawab}
                    onChange={(e) => setForm({ ...form, bidanPenanggungJawab: e.target.value })}
                    className={INPUT_CLS}
                  />
                  <datalist id="ponek-bidan-list">
                    {bidanOptions.map((n) => (
                      <option key={n} value={n} />
                    ))}
                  </datalist>
                </div>
                <div>
                  <label className={LABEL_CLS}>Status Asuhan</label>
                  <select value={form.statusAsuhan} onChange={(e) => setForm({ ...form, statusAsuhan: e.target.value as PonekAsuhanStatus })} className={INPUT_CLS}>
                    <option value="PEMANTAUAN">Pemantauan</option>
                    <option value="SELESAI">Selesai</option>
                    <option value="DIRUJUK">Dirujuk</option>
                  </select>
                </div>
                <div>
                  <label className={LABEL_CLS}>Kondisi (Kinerja)</label>
                  <select
                    value={form.statusKondisi}
                    onChange={(e) => setForm({ ...form, statusKondisi: e.target.value as PonekAsuhanKondisi })}
                    className={INPUT_CLS}
                  >
                    <option value="NORMAL">Normal</option>
                    <option value="DENGAN_PENYULIT">Dengan Penyulit</option>
                  </select>
                </div>
              </div>

              {/* Penanda Kinerja VK & PONEK */}
              {form.jenisAsuhan !== 'BAYI_SEHAT' && (
                <div className="rounded-2xl border border-[#DCE5DF] dark:border-[#243B31] bg-[#F8FBF9] dark:bg-[#0B1410] p-3.5 grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className={LABEL_CLS}>Kegawatdaruratan Maternal</label>
                    <select
                      value={form.jenisAsuhan === 'ABORTUS' ? 'Ya' : form.isGawatMaternal}
                      disabled={form.jenisAsuhan === 'ABORTUS'}
                      onChange={(e) => setForm({ ...form, isGawatMaternal: e.target.value as 'Ya' | 'Tidak' })}
                      className={INPUT_CLS}
                    >
                      <option value="Tidak">Tidak</option>
                      <option value="Ya">Ya (Hitung ke Poin 6)</option>
                    </select>
                  </div>
                  {(form.jenisAsuhan === 'POST_PARTUM' || form.jenisAsuhan === 'ABORTUS') && (
                    <>
                      <div>
                        <label className={LABEL_CLS}>Pelayanan KB Pasca Nifas</label>
                        <select
                          value={form.kbPascaNifas}
                          onChange={(e) =>
                            setForm({
                              ...form,
                              kbPascaNifas: e.target.value as 'Ya' | 'Tidak',
                              metodeKb: e.target.value === 'Ya' ? form.metodeKb || 'Konseling Saja' : '',
                            })
                          }
                          className={INPUT_CLS}
                        >
                          <option value="Tidak">Belum / Tidak</option>
                          <option value="Ya">Ya (Hitung ke Poin 7)</option>
                        </select>
                      </div>
                      {form.kbPascaNifas === 'Ya' && (
                        <div>
                          <label className={LABEL_CLS}>Metode KB</label>
                          <select
                            value={form.metodeKb}
                            onChange={(e) => setForm({ ...form, metodeKb: e.target.value })}
                            className={INPUT_CLS}
                          >
                            {PONEK_KB_METHODS.map((m) => (
                              <option key={m} value={m}>{m}</option>
                            ))}
                          </select>
                        </div>
                      )}
                    </>
                  )}
                </div>
              )}

              {/* TTV & Parameter Khusus */}
              <div className="space-y-2.5">
                <h4 className="text-xs font-bold text-[#0F1E17] dark:text-white">Tanda Vital &amp; Parameter Klinis</h4>
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
                  {form.jenisAsuhan !== 'BAYI_SEHAT' && (
                    <>
                      <div>
                        <label className={LABEL_CLS}>TD Sistolik</label>
                        <input value={form.tdSistolik} onChange={(e) => setForm({ ...form, tdSistolik: e.target.value })} placeholder="120" className={INPUT_CLS} />
                      </div>
                      <div>
                        <label className={LABEL_CLS}>TD Diastolik</label>
                        <input value={form.tdDiastolik} onChange={(e) => setForm({ ...form, tdDiastolik: e.target.value })} placeholder="80" className={INPUT_CLS} />
                      </div>
                    </>
                  )}
                  <div>
                    <label className={LABEL_CLS}>Nadi / HR (x/mnt)</label>
                    <input value={form.nadi} onChange={(e) => setForm({ ...form, nadi: e.target.value })} placeholder={form.jenisAsuhan === 'BAYI_SEHAT' ? '136' : '84'} className={INPUT_CLS} />
                  </div>
                  <div>
                    <label className={LABEL_CLS}>Suhu (°C)</label>
                    <input value={form.suhu} onChange={(e) => setForm({ ...form, suhu: e.target.value })} placeholder="36.7" className={INPUT_CLS} />
                  </div>
                  <div>
                    <label className={LABEL_CLS}>RR (x/mnt)</label>
                    <input value={form.rr} onChange={(e) => setForm({ ...form, rr: e.target.value })} placeholder={form.jenisAsuhan === 'BAYI_SEHAT' ? '44' : '20'} className={INPUT_CLS} />
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                  {PARAM_FIELDS[form.jenisAsuhan].map((pf) => (
                    <div key={pf.key}>
                      <label className={LABEL_CLS}>{pf.label}</label>
                      {pf.options ? (
                        <select
                          value={form.parameterKhusus[pf.key] || ''}
                          onChange={(e) =>
                            setForm({ ...form, parameterKhusus: { ...form.parameterKhusus, [pf.key]: e.target.value } })
                          }
                          className={INPUT_CLS}
                        >
                          <option value="">— Pilih —</option>
                          {pf.options.map((opt) => (
                            <option key={opt} value={opt}>{opt}</option>
                          ))}
                        </select>
                      ) : (
                        <input
                          value={form.parameterKhusus[pf.key] || ''}
                          onChange={(e) =>
                            setForm({ ...form, parameterKhusus: { ...form.parameterKhusus, [pf.key]: e.target.value } })
                          }
                          placeholder={pf.placeholder}
                          className={INPUT_CLS}
                        />
                      )}
                    </div>
                  ))}
                </div>
              </div>

              {/* SOAP */}
              <div className="space-y-2.5">
                <h4 className="text-xs font-bold text-[#0F1E17] dark:text-white">Dokumentasi SOAP</h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className={LABEL_CLS}>S — Subjektif (Keluhan / Anamnesis)</label>
                    <textarea rows={2} value={form.soapS} onChange={(e) => setForm({ ...form, soapS: e.target.value })} className={INPUT_CLS} placeholder="Keluhan utama pasien / kondisi ibu-bayi..." />
                  </div>
                  <div>
                    <label className={LABEL_CLS}>O — Objektif (Pemeriksaan Fisik / Penunjang)</label>
                    <textarea rows={2} value={form.soapO} onChange={(e) => setForm({ ...form, soapO: e.target.value })} className={INPUT_CLS} placeholder="Hasil TTV, pemeriksaan fisik, lab/CTG..." />
                  </div>
                  <div>
                    <label className={LABEL_CLS}>A — Asesmen (Diagnosis Kebidanan)</label>
                    <textarea rows={2} value={form.soapA} onChange={(e) => setForm({ ...form, soapA: e.target.value })} className={INPUT_CLS} placeholder="Diagnosis / masalah aktual & potensial..." />
                  </div>
                  <div>
                    <label className={LABEL_CLS}>P — Plan (Tatalaksana &amp; Evaluasi)</label>
                    <textarea rows={2} value={form.soapP} onChange={(e) => setForm({ ...form, soapP: e.target.value })} className={INPUT_CLS} placeholder="Rencana asuhan, terapi, edukasi, kolaborasi..." />
                  </div>
                </div>
              </div>

              {/* Checklist Klinis */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-bold text-[#0F1E17] dark:text-white">
                    Checklist Klinis — {PONEK_ASUHAN_LABELS[form.jenisAsuhan].label}
                  </h4>
                  <button
                    type="button"
                    onClick={() => {
                      const next: Record<string, boolean> = {};
                      const allTrue = activeChecklistDefs.every((d) => form.checklist[d.key]);
                      for (const d of activeChecklistDefs) next[d.key] = !allTrue;
                      setForm({ ...form, checklist: next });
                    }}
                    className="text-[11px] font-semibold text-[#15803D] dark:text-[#34D399] cursor-pointer"
                  >
                    {activeChecklistDefs.every((d) => form.checklist[d.key]) ? 'Kosongkan semua' : 'Centang semua'}
                  </button>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {activeChecklistDefs.map((item) => {
                    const checked = Boolean(form.checklist[item.key]);
                    return (
                      <label
                        key={item.key}
                        className={`flex items-start gap-2.5 p-2.5 rounded-xl border text-xs cursor-pointer transition-colors ${
                          checked
                            ? 'border-emerald-300 bg-emerald-50/70 dark:border-emerald-800 dark:bg-emerald-950/30 text-[#0F1E17] dark:text-white'
                            : 'border-[#DCE5DF] dark:border-[#243B31] text-[#55695E] dark:text-[#9BB2A5]'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={(e) =>
                            setForm({ ...form, checklist: { ...form.checklist, [item.key]: e.target.checked } })
                          }
                          className="mt-0.5 accent-[#15803D]"
                        />
                        <span>{item.label}</span>
                      </label>
                    );
                  })}
                </div>
              </div>

              <div>
                <label className={LABEL_CLS}>Catatan Tambahan (Opsional)</label>
                <input value={form.catatanTambahan} onChange={(e) => setForm({ ...form, catatanTambahan: e.target.value })} placeholder="Tindak lanjut, edukasi keluarga, jadwal kontrol..." className={INPUT_CLS} />
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-[#E6EFE9] dark:border-[#243B31]">
                <button
                  type="button"
                  onClick={() => setFormOpen(false)}
                  className="px-4 py-2 rounded-xl border border-[#DCE5DF] dark:border-[#243B31] text-xs font-semibold cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2 rounded-xl bg-[#064E3B] hover:bg-[#053D2E] dark:bg-[#15803D] text-white text-xs font-bold cursor-pointer disabled:opacity-60"
                >
                  {saving ? 'Menyimpan...' : 'Simpan Asuhan'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Target Opsional 7 Kinerja */}
      {targetModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-[#0F1A15] border border-[#DCE5DF] dark:border-[#243B31] rounded-3xl w-full max-w-lg p-5 space-y-4 shadow-xl">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-[#0F1E17] dark:text-white">
                Target Bulanan Opsional — 7 Kinerja VK &amp; PONEK
              </h3>
              <button type="button" onClick={() => setTargetModalOpen(false)} className="p-1.5 rounded-lg border border-[#DCE5DF] dark:border-[#243B31] cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-[11px] text-[#55695E] dark:text-[#9BB2A5]">
              Kosongkan bila tidak ingin menetapkan target (akan tampil sebagai realisasi saja tanpa target).
            </p>
            <form onSubmit={handleSaveTargets} className="space-y-3">
              {PONEK_KINERJA_DEFS.map((def) => (
                <div key={def.key} className="grid grid-cols-12 gap-2 items-center">
                  <label className="col-span-8 text-xs text-[#0F1E17] dark:text-slate-100">
                    <span className="font-mono text-[#15803D] dark:text-[#34D399] mr-1">{def.nomor}.</span>
                    {def.label}
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={targetDraft[def.key]}
                    onChange={(e) => setTargetDraft({ ...targetDraft, [def.key]: e.target.value })}
                    placeholder="Kosong"
                    className={`col-span-4 ${INPUT_CLS} font-mono text-right`}
                  />
                </div>
              ))}
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setTargetModalOpen(false)} className="px-4 py-2 rounded-xl border border-[#DCE5DF] dark:border-[#243B31] text-xs font-semibold cursor-pointer">
                  Batal
                </button>
                <button type="submit" disabled={saving} className="px-4 py-2 rounded-xl bg-[#064E3B] dark:bg-[#15803D] text-white text-xs font-bold cursor-pointer">
                  {saving ? 'Menyimpan...' : 'Simpan Target'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal (No window.confirm) */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-[#0F1A15] border border-[#DCE5DF] dark:border-[#243B31] rounded-3xl w-full max-w-sm p-5 space-y-4 shadow-xl">
            <h3 className="text-sm font-bold text-[#0F1E17] dark:text-white">Konfirmasi Hapus Asuhan</h3>
            <p className="text-xs text-[#55695E] dark:text-[#9BB2A5]">
              Hapus catatan <strong className="font-mono text-[#0F1E17] dark:text-white">{deleteTarget.idAsuhan}</strong> ({deleteTarget.namaPasien})? Rekap 7 Kinerja VK &amp; PONEK akan dihitung ulang otomatis.
            </p>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setDeleteTarget(null)} className="px-4 py-2 rounded-xl border border-[#DCE5DF] dark:border-[#243B31] text-xs font-semibold cursor-pointer">
                Batal
              </button>
              <button type="button" disabled={saving} onClick={handleDelete} className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold cursor-pointer">
                Ya, Hapus
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
