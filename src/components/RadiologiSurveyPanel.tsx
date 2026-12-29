import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Pencil,
  RefreshCw,
  Save,
  Search,
  ShieldCheck,
  Trash2,
  UserCheck,
  X,
} from 'lucide-react';
import type {
  MasterDataBundle,
  RadiologiSurveyIdentifikasiRecord,
  ServiceRecord,
  UserProfile,
} from '../shared/types';
import { formatDmy, normalizeIsoDate } from '../shared/dateUtils';
import {
  evaluateRadSurveyStatus,
  RAD_DEFAULT_SIGNATORIES,
  RAD_SURVEY_MOMEN_LIST,
  RAD_SURVEY_PROFESI_LIST,
  RAD_SURVEY_UNIT_LIST,
} from '../shared/radiologi';
import { apiFetch } from '../lib/api';
import { IndoDateInput } from './IndoDateInput';

interface RadiologiSurveyPanelProps {
  user: UserProfile;
  master: MasterDataBundle;
  recentRadRecords: ServiceRecord[];
  onToast: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

function getMonthBoundsIso() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const lastDay = new Date(y, now.getMonth() + 1, 0).getDate();
  return {
    today: `${y}-${m}-${String(now.getDate()).padStart(2, '0')}`,
    start: `${y}-${m}-01`,
    end: `${y}-${m}-${String(lastDay).padStart(2, '0')}`,
  };
}

export function RadiologiSurveyPanel({
  user,
  master,
  recentRadRecords,
  onToast,
}: RadiologiSurveyPanelProps) {
  const bounds = useMemo(() => getMonthBoundsIso(), []);
  const [startDate, setStartDate] = useState(bounds.start);
  const [endDate, setEndDate] = useState(bounds.end);
  const [search, setSearch] = useState('');
  const [records, setRecords] = useState<RadiologiSurveyIdentifikasiRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<RadiologiSurveyIdentifikasiRecord | null>(null);
  const [showPatientPicker, setShowPatientPicker] = useState(false);

  // Editable Form PMKP PDF signatory (default dr. B Rexy Apriandi Wijaya, Sp.Rad per user confirmation)
  const [pdfKepalaNama, setPdfKepalaNama] = useState(RAD_DEFAULT_SIGNATORIES.pembuatNama);
  const [pdfKepalaNip, setPdfKepalaNip] = useState(RAD_DEFAULT_SIGNATORIES.pembuatNip);

  // Inline Form state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [tanggalObservasi, setTanggalObservasi] = useState(bounds.today);
  const [jamObservasi, setJamObservasi] = useState(() => new Date().toTimeString().slice(0, 5));
  const [noRm, setNoRm] = useState('');
  const [namaPasien, setNamaPasien] = useState('');
  const [namaPetugas, setNamaPetugas] = useState('');
  const [profesiPetugas, setProfesiPetugas] = useState('Petugas Radiologi');
  const [unitRuangan, setUnitRuangan] = useState('Radiologi');
  const [selectedMomen, setSelectedMomen] = useState<string[]>(['Sebelum Pemeriksaan Pasien']);
  const [tanyaNama, setTanyaNama] = useState(true);
  const [tanyaTglLahir, setTanyaTglLahir] = useState(true);
  const [metodeVerbal, setMetodeVerbal] = useState(true);
  const [metodeVisual, setMetodeVisual] = useState(true);
  const [keteranganTambahan, setKeteranganTambahan] = useState('');

  const radStaffOptions = useMemo(
    () => master.staffList.filter((s) => s.unitCode === 'RAD').map((s) => s.nama),
    [master.staffList]
  );

  const loadSurvey = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams();
      if (startDate) qs.set('startDate', startDate);
      if (endDate) qs.set('endDate', endDate);
      const res = await apiFetch<{ records: RadiologiSurveyIdentifikasiRecord[] }>(
        `/api/radiologi/survey?${qs.toString()}`
      );
      setRecords(Array.isArray(res.records) ? res.records : []);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Gagal memuat data Survey Identifikasi.', 'error');
    } finally {
      setLoading(false);
    }
  }, [startDate, endDate, onToast]);

  useEffect(() => {
    void loadSurvey();
  }, [loadSurvey]);

  const liveEval = evaluateRadSurveyStatus(tanyaNama, tanyaTglLahir, metodeVerbal, metodeVisual);

  const resetForm = () => {
    setEditingId(null);
    setTanggalObservasi(bounds.today);
    setJamObservasi(new Date().toTimeString().slice(0, 5));
    setNoRm('');
    setNamaPasien('');
    setNamaPetugas('');
    setProfesiPetugas('Petugas Radiologi');
    setUnitRuangan('Radiologi');
    setSelectedMomen(['Sebelum Pemeriksaan Pasien']);
    setTanyaNama(true);
    setTanyaTglLahir(true);
    setMetodeVerbal(true);
    setMetodeVisual(true);
    setKeteranganTambahan('');
  };

  const handleEdit = (rec: RadiologiSurveyIdentifikasiRecord) => {
    setEditingId(rec.idObservasi);
    setTanggalObservasi(rec.tanggalObservasi);
    setJamObservasi(rec.jamObservasi);
    setNoRm(rec.noRm);
    setNamaPasien(rec.namaPasien);
    setNamaPetugas(rec.namaPetugas);
    setProfesiPetugas(rec.profesiPetugas);
    setUnitRuangan(rec.unitRuangan);
    setSelectedMomen([rec.momenIdentifikasi]);
    setTanyaNama(rec.tanyaNama);
    setTanyaTglLahir(rec.tanyaTglLahir);
    setMetodeVerbal(rec.metodeVerbal);
    setMetodeVisual(rec.metodeVisual);
    setKeteranganTambahan(rec.keteranganTambahan);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const toggleMomen = (momen: string) => {
    if (editingId) {
      setSelectedMomen([momen]);
      return;
    }
    setSelectedMomen((prev) =>
      prev.includes(momen) ? prev.filter((x) => x !== momen) : [...prev, momen]
    );
  };

  const handleQuickFillPatient = (rec: ServiceRecord) => {
    setNoRm(rec.noRm || '');
    setNamaPasien(rec.namaPasien || '');
    if (rec.petugas && !namaPetugas) setNamaPetugas(rec.petugas);
    setShowPatientPicker(false);
    onToast('Data pasien RAD berhasil disalin ke formulir observasi.', 'info');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!namaPetugas.trim()) {
      onToast('Nama Petugas yang diobservasi wajib diisi.', 'error');
      return;
    }
    if (selectedMomen.length === 0) {
      onToast('Pilih minimal 1 Momen Identifikasi.', 'error');
      return;
    }
    setSaving(true);
    try {
      if (editingId) {
        await apiFetch(`/api/radiologi/survey/${encodeURIComponent(editingId)}`, {
          method: 'PUT',
          body: JSON.stringify({
            tanggalObservasi,
            jamObservasi,
            noRm,
            namaPasien,
            namaPetugas: namaPetugas.trim(),
            profesiPetugas,
            unitRuangan,
            momenIdentifikasi: selectedMomen[0],
            tanyaNama,
            tanyaTglLahir,
            metodeVerbal,
            metodeVisual,
            keteranganTambahan,
          }),
        });
        onToast('Data observasi Survey Identifikasi berhasil diperbarui.', 'success');
      } else {
        const res = await apiFetch<{ count: number; localFallback?: boolean }>(
          '/api/radiologi/survey/batch',
          {
            method: 'POST',
            body: JSON.stringify({
              tanggalObservasi,
              jamObservasi,
              noRm,
              namaPasien,
              namaPetugas: namaPetugas.trim(),
              profesiPetugas,
              unitRuangan,
              momenList: selectedMomen,
              tanyaNama,
              tanyaTglLahir,
              metodeVerbal,
              metodeVisual,
              keteranganTambahan,
            }),
          }
        );
        onToast(
          res.localFallback
            ? `${res.count} observasi tersimpan lokal (jalankan migrasi SQL Supabase untuk sinkron cloud).`
            : `${res.count} observasi Survey Identifikasi berhasil disimpan & disinkronkan ke PMKP (INM-03).`,
          res.localFallback ? 'info' : 'success'
        );
      }
      resetForm();
      await loadSurvey();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Gagal menyimpan observasi Survey INM.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setSaving(true);
    try {
      await apiFetch(`/api/radiologi/survey/${encodeURIComponent(deleteTarget.idObservasi)}`, {
        method: 'DELETE',
      });
      onToast(`Observasi ${deleteTarget.idObservasi} berhasil dihapus.`, 'success');
      setDeleteTarget(null);
      await loadSurvey();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Gagal menghapus observasi.', 'error');
    } finally {
      setSaving(false);
    }
  };

  // Stats calculation
  const stats = useMemo(() => {
    const denom = records.length;
    let num = 0;
    let failNama = 0;
    let failTgl = 0;
    let failVerbal = 0;
    let failVisual = 0;

    const byUnit = new Map<string, { total: number; patuh: number }>();
    RAD_SURVEY_UNIT_LIST.forEach((u) => byUnit.set(u, { total: 0, patuh: 0 }));

    const byMomen = new Map<string, { total: number; patuh: number }>();
    RAD_SURVEY_MOMEN_LIST.forEach((m) => byMomen.set(m, { total: 0, patuh: 0 }));

    const byProfesi = new Map<string, { total: number; patuh: number }>();
    RAD_SURVEY_PROFESI_LIST.forEach((p) => byProfesi.set(p, { total: 0, patuh: 0 }));

    for (const r of records) {
      const ok = r.statusKepatuhan === 'Patuh';
      if (ok) num++;
      if (!r.tanyaNama) failNama++;
      if (!r.tanyaTglLahir) failTgl++;
      if (!r.metodeVerbal) failVerbal++;
      if (!r.metodeVisual) failVisual++;

      const u = byUnit.get(r.unitRuangan) || { total: 0, patuh: 0 };
      u.total++;
      if (ok) u.patuh++;
      byUnit.set(r.unitRuangan, u);

      const m = byMomen.get(r.momenIdentifikasi) || { total: 0, patuh: 0 };
      m.total++;
      if (ok) m.patuh++;
      byMomen.set(r.momenIdentifikasi, m);

      const p = byProfesi.get(r.profesiPetugas) || { total: 0, patuh: 0 };
      p.total++;
      if (ok) p.patuh++;
      byProfesi.set(r.profesiPetugas, p);
    }

    const pct = denom > 0 ? (num / denom) * 100 : 0;
    const status = denom === 0 ? 'TDD' : pct >= 100 ? 'TERCAPAI' : 'TIDAK TERCAPAI';

    return {
      denom,
      num,
      pct,
      status,
      failNama,
      failTgl,
      failVerbal,
      failVisual,
      byUnit: Array.from(byUnit.entries()),
      byMomen: Array.from(byMomen.entries()),
      byProfesi: Array.from(byProfesi.entries()),
    };
  }, [records]);

  const filteredLog = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return records;
    return records.filter((r) => {
      const hay = `${r.idObservasi} ${r.noRm} ${r.namaPasien} ${r.namaPetugas} ${r.profesiPetugas} ${r.unitRuangan} ${r.momenIdentifikasi} ${r.statusKepatuhan}`.toLowerCase();
      return hay.includes(q);
    });
  }, [records, search]);

  const rangeLabel = `${formatDmy(startDate)} s.d. ${formatDmy(endDate)}`;

  const handleExportCsv = async () => {
    const { exportRadSurveyCsv } = await import('../lib/radiologiExports');
    exportRadSurveyCsv(records, rangeLabel);
    onToast('File CSV Survey Identifikasi (INM) berhasil diunduh.', 'success');
  };

  const handleExportPmkpPdf = async () => {
    const { exportRadSurveyPmkpPdf } = await import('../lib/radiologiExports');
    exportRadSurveyPmkpPdf(records, rangeLabel, {
      kepalaNama: pdfKepalaNama,
      kepalaNip: pdfKepalaNip,
      observerName: user.namaLengkap,
    });
    onToast('Formulir PMKP PDF (A4 Lanskap) berhasil diunduh.', 'success');
  };

  const inputCls =
    'w-full px-3 py-2 rounded-xl bg-[#F6FAF7] dark:bg-[#0B1410] border border-[#DCE7DF] dark:border-[#1E3129] text-xs text-[#0F1E17] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#15803D]/25';

  return (
    <div className="space-y-5">
      {/* Header & Filter Bar */}
      <div className="rounded-2xl bg-white dark:bg-[#111D18] border border-[#DCE7DF] dark:border-[#1E3129] p-4 flex flex-col xl:flex-row xl:items-center justify-between gap-3">
        <div>
          <h3 className="text-sm font-bold text-[#0F1E17] dark:text-white flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-[#0F766E] dark:text-teal-400" />
            Survey Identifikasi Pasien (INM-03) — Unit Radiologi
          </h3>
          <p className="text-[11px] text-[#55695E] dark:text-[#9BB2A5] mt-0.5">
            Otomatis terakumulasi ke indikator INM-03 &amp; IMPRS-01 modul Mutu PMKP · Identitas pasien mengikuti status privasi UU PDP
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setStartDate(bounds.today);
              setEndDate(bounds.today);
            }}
            className="px-2.5 py-1.5 rounded-xl border border-[#DCE7DF] dark:border-[#1E3129] text-[11px] font-semibold hover:bg-[#F6FAF7] dark:hover:bg-[#182922] cursor-pointer"
          >
            Hari Ini
          </button>
          <button
            type="button"
            onClick={() => {
              setStartDate(bounds.start);
              setEndDate(bounds.end);
            }}
            className="px-2.5 py-1.5 rounded-xl border border-[#DCE7DF] dark:border-[#1E3129] text-[11px] font-semibold hover:bg-[#F6FAF7] dark:hover:bg-[#182922] cursor-pointer"
          >
            Bulan Ini
          </button>
          <div className="w-[140px]">
            <IndoDateInput
              value={formatDmy(startDate)}
              onChange={(v) => {
                const iso = normalizeIsoDate(v);
                if (iso) setStartDate(iso);
              }}
              className="!py-1.5 !text-xs"
            />
          </div>
          <span className="text-xs text-[#55695E]">s.d.</span>
          <div className="w-[140px]">
            <IndoDateInput
              value={formatDmy(endDate)}
              onChange={(v) => {
                const iso = normalizeIsoDate(v);
                if (iso) setEndDate(iso);
              }}
              className="!py-1.5 !text-xs"
            />
          </div>
          <button
            type="button"
            onClick={() => void loadSurvey()}
            disabled={loading}
            className="p-2 rounded-xl border border-[#DCE7DF] dark:border-[#1E3129] hover:bg-[#F6FAF7] dark:hover:bg-[#182922] cursor-pointer disabled:opacity-50"
            title="Muat ulang"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          </button>
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#ECFDF5] dark:bg-[#10251C] border border-[#A7F3D0] dark:border-[#1F4A38] text-[#065F46] dark:text-[#34D399] text-xs font-bold cursor-pointer whitespace-nowrap"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            CSV INM
          </button>
          <button
            type="button"
            onClick={handleExportPmkpPdf}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#1D4ED8] hover:bg-[#1E40AF] text-white text-xs font-bold cursor-pointer whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            Form PMKP PDF
          </button>
        </div>
      </div>

      {/* Inline Survey Form */}
      <form
        onSubmit={handleSubmit}
        className="rounded-2xl bg-white dark:bg-[#111D18] border border-[#DCE7DF] dark:border-[#1E3129] p-5 space-y-4"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h4 className="text-sm font-bold text-[#0F1E17] dark:text-white">
              {editingId ? `Edit Observasi ${editingId}` : 'Input Survey Identifikasi Pasien (Inline)'}
            </h4>
            <p className="text-[11px] text-[#55695E] dark:text-[#9BB2A5]">
              {editingId
                ? 'Mode edit memilih 1 momen observasi.'
                : 'Centang beberapa momen sekaligus untuk input batch cepat dalam satu interaksi.'}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setShowPatientPicker((v) => !v)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#E8F5EC] dark:bg-[#163125] text-[#15803D] dark:text-[#34D399] text-xs font-bold cursor-pointer whitespace-nowrap"
            >
              <UserCheck className="w-3.5 h-3.5" />
              Ambil Pasien RAD
            </button>
            <span
              className={`px-3 py-1 rounded-full text-xs font-bold ${
                liveEval.statusKepatuhan === 'Patuh'
                  ? 'bg-blue-100 text-[#1D4ED8] dark:bg-blue-950/50 dark:text-blue-300'
                  : 'bg-red-100 text-[#DC2626] dark:bg-red-950/50 dark:text-red-300'
              }`}
            >
              Status Otomatis: {liveEval.statusKepatuhan.toUpperCase()} ({liveEval.catatanVerbalVisual})
            </span>
          </div>
        </div>

        {/* Quick Patient Picker */}
        {showPatientPicker && (
          <div className="rounded-xl bg-[#F6FAF7] dark:bg-[#0B1410] border border-[#DCE7DF] dark:border-[#1E3129] p-3 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold text-[#0F1E17] dark:text-white">
                Pilih dari 10 Transaksi Radiologi Terbaru:
              </span>
              <button
                type="button"
                onClick={() => setShowPatientPicker(false)}
                className="p-1 text-[#55695E] hover:text-[#0F1E17] cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
            {recentRadRecords.length === 0 ? (
              <p className="text-[11px] text-[#55695E]">Belum ada transaksi Radiologi tercatat.</p>
            ) : (
              <div className="flex flex-wrap gap-1.5">
                {recentRadRecords.slice(0, 10).map((r) => (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => handleQuickFillPatient(r)}
                    className="px-2.5 py-1.5 rounded-lg bg-white dark:bg-[#111D18] border border-[#DCE7DF] dark:border-[#1E3129] text-[11px] hover:border-[#15803D] cursor-pointer text-left"
                  >
                    <span className="font-mono font-bold text-[#15803D] dark:text-[#34D399]">{r.noRm}</span>{' '}
                    · {r.namaPasien} ({formatDmy(r.tanggalMasuk)})
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <label className="space-y-1">
            <span className="text-[11px] font-semibold text-[#55695E] dark:text-[#9BB2A5]">Tanggal Observasi *</span>
            <IndoDateInput
              value={formatDmy(tanggalObservasi)}
              onChange={(v) => {
                const iso = normalizeIsoDate(v);
                if (iso) setTanggalObservasi(iso);
              }}
              className="!py-2 !text-xs"
            />
          </label>
          <label className="space-y-1">
            <span className="text-[11px] font-semibold text-[#55695E] dark:text-[#9BB2A5]">Jam Observasi (WIB)</span>
            <input
              type="time"
              value={jamObservasi}
              onChange={(e) => setJamObservasi(e.target.value)}
              className={`${inputCls} font-mono`}
            />
          </label>
          <label className="space-y-1">
            <span className="text-[11px] font-semibold text-[#55695E] dark:text-[#9BB2A5]">No. RM Pasien</span>
            <input
              value={noRm}
              onChange={(e) => setNoRm(e.target.value)}
              placeholder="Contoh: 001234"
              className={`${inputCls} font-mono`}
            />
          </label>
          <label className="space-y-1">
            <span className="text-[11px] font-semibold text-[#55695E] dark:text-[#9BB2A5]">Nama Pasien</span>
            <input
              value={namaPasien}
              onChange={(e) => setNamaPasien(e.target.value)}
              placeholder="Nama pasien diobservasi"
              className={inputCls}
            />
          </label>
          <label className="space-y-1">
            <span className="text-[11px] font-semibold text-[#55695E] dark:text-[#9BB2A5]">Nama Petugas Diobservasi *</span>
            <input
              required
              list="rad-survey-staff-list"
              value={namaPetugas}
              onChange={(e) => setNamaPetugas(e.target.value)}
              placeholder="Ketik atau pilih radiografer"
              className={inputCls}
            />
            <datalist id="rad-survey-staff-list">
              {radStaffOptions.map((n) => (
                <option key={n} value={n} />
              ))}
            </datalist>
          </label>
          <label className="space-y-1">
            <span className="text-[11px] font-semibold text-[#55695E] dark:text-[#9BB2A5]">Profesi Petugas</span>
            <select
              value={profesiPetugas}
              onChange={(e) => setProfesiPetugas(e.target.value)}
              className={inputCls}
            >
              {RAD_SURVEY_PROFESI_LIST.map((p) => (
                <option key={p} value={p}>{p}</option>
              ))}
            </select>
          </label>
          <label className="space-y-1">
            <span className="text-[11px] font-semibold text-[#55695E] dark:text-[#9BB2A5]">Unit / Ruangan</span>
            <select
              value={unitRuangan}
              onChange={(e) => setUnitRuangan(e.target.value)}
              className={inputCls}
            >
              {RAD_SURVEY_UNIT_LIST.map((u) => (
                <option key={u} value={u}>{u}</option>
              ))}
            </select>
          </label>
          <label className="space-y-1">
            <span className="text-[11px] font-semibold text-[#55695E] dark:text-[#9BB2A5]">Keterangan Tambahan</span>
            <input
              value={keteranganTambahan}
              onChange={(e) => setKeteranganTambahan(e.target.value)}
              placeholder="Catatan singkat (opsional)"
              className={inputCls}
            />
          </label>
        </div>

        {/* 9 Momen Identifikasi */}
        <div className="space-y-2">
          <span className="text-[11px] font-bold text-[#0F1E17] dark:text-white">
            Momen Identifikasi (9 Standar PMKP) *
          </span>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
            {RAD_SURVEY_MOMEN_LIST.map((m, idx) => {
              const checked = selectedMomen.includes(m);
              return (
                <label
                  key={m}
                  className={`flex items-start gap-2 px-3 py-2 rounded-xl border text-xs cursor-pointer transition-colors ${
                    checked
                      ? 'bg-[#ECFDF5] dark:bg-[#10251C] border-[#15803D] text-[#064E3B] dark:text-emerald-200 font-semibold'
                      : 'bg-[#F6FAF7] dark:bg-[#0B1410] border-[#DCE7DF] dark:border-[#1E3129] text-[#55695E] dark:text-[#9BB2A5]'
                  }`}
                >
                  <input
                    type={editingId ? 'radio' : 'checkbox'}
                    checked={checked}
                    onChange={() => toggleMomen(m)}
                    className="mt-0.5 accent-[#15803D]"
                  />
                  <span>
                    {idx + 1}. {m}
                  </span>
                </label>
              );
            })}
          </div>
        </div>

        {/* 4 Kriteria Ya / Tidak */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-1">
          {(
            [
              ['Tanya Nama Lengkap', tanyaNama, setTanyaNama],
              ['Tanya Tanggal Lahir', tanyaTglLahir, setTanyaTglLahir],
              ['Metode Verbal (Aktif)', metodeVerbal, setMetodeVerbal],
              ['Metode Visual (Gelang/Berkas)', metodeVisual, setMetodeVisual],
            ] as const
          ).map(([lbl, val, setter]) => (
            <div
              key={lbl}
              className="rounded-xl border border-[#DCE7DF] dark:border-[#1E3129] bg-[#F6FAF7] dark:bg-[#0B1410] p-3 flex items-center justify-between gap-2"
            >
              <span className="text-xs font-semibold text-[#0F1E17] dark:text-white">{lbl}</span>
              <div className="inline-flex rounded-lg overflow-hidden border border-[#DCE7DF] dark:border-[#1E3129] shrink-0">
                <button
                  type="button"
                  onClick={() => setter(true)}
                  className={`px-2.5 py-1 text-[11px] font-bold cursor-pointer ${
                    val ? 'bg-[#15803D] text-white' : 'bg-white dark:bg-[#111D18] text-[#55695E]'
                  }`}
                >
                  Ya
                </button>
                <button
                  type="button"
                  onClick={() => setter(false)}
                  className={`px-2.5 py-1 text-[11px] font-bold cursor-pointer ${
                    !val ? 'bg-[#DC2626] text-white' : 'bg-white dark:bg-[#111D18] text-[#55695E]'
                  }`}
                >
                  Tidak
                </button>
              </div>
            </div>
          ))}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#EEF3F0] dark:border-[#1D2F27]">
          <div className="flex flex-wrap items-center gap-2 text-[11px] text-[#55695E] dark:text-[#9BB2A5]">
            <span className="font-semibold">Penandatangan PDF PMKP:</span>
            <input
              value={pdfKepalaNama}
              onChange={(e) => setPdfKepalaNama(e.target.value)}
              placeholder="Nama Kepala Instalasi Radiologi"
              className="px-2.5 py-1 rounded-lg bg-[#F6FAF7] dark:bg-[#0B1410] border border-[#DCE7DF] dark:border-[#1E3129] text-[11px] text-[#0F1E17] dark:text-white w-56"
            />
            <input
              value={pdfKepalaNip}
              onChange={(e) => setPdfKepalaNip(e.target.value)}
              placeholder="NIP (opsional)"
              className="px-2.5 py-1 rounded-lg bg-[#F6FAF7] dark:bg-[#0B1410] border border-[#DCE7DF] dark:border-[#1E3129] text-[11px] font-mono text-[#0F1E17] dark:text-white w-44"
            />
          </div>

          <div className="flex items-center gap-2">
            {editingId && (
              <button
                type="button"
                onClick={resetForm}
                className="px-3.5 py-2 rounded-xl border border-[#DCE7DF] dark:border-[#1E3129] text-xs font-semibold cursor-pointer"
              >
                Batal Edit
              </button>
            )}
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#064E3B] hover:bg-[#053D2E] dark:bg-[#15803D] text-white text-xs font-bold cursor-pointer disabled:opacity-60"
            >
              <Save className="w-3.5 h-3.5" />
              {saving
                ? 'Menyimpan...'
                : editingId
                  ? 'Simpan Perubahan'
                  : `Simpan Observasi (${selectedMomen.length})`}
            </button>
          </div>
        </div>
      </form>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="rounded-2xl bg-white dark:bg-[#111D18] border border-[#DCE7DF] dark:border-[#1E3129] p-5 flex items-center justify-between gap-4">
          <div className="space-y-1">
            <p className="text-xs font-semibold text-[#55695E] dark:text-[#9BB2A5]">
              Capaian INM Kepatuhan Identifikasi Pasien
            </p>
            <p
              className={`text-3xl font-extrabold font-mono tabular-nums ${
                stats.status === 'TERCAPAI'
                  ? 'text-[#1D4ED8] dark:text-blue-400'
                  : stats.status === 'TIDAK TERCAPAI'
                    ? 'text-[#DC2626] dark:text-red-400'
                    : 'text-[#55695E]'
              }`}
            >
              {stats.denom > 0 ? `${stats.pct.toFixed(2)}%` : 'TDD'}
            </p>
            <p className="text-xs text-[#55695E] dark:text-[#9BB2A5]">
              Numerator: <strong className="font-mono text-[#0F1E17] dark:text-white">{stats.num}</strong> · Denominator:{' '}
              <strong className="font-mono text-[#0F1E17] dark:text-white">{stats.denom}</strong> · Target: <strong>100%</strong>
            </p>
          </div>
          <div
            className={`px-3.5 py-2 rounded-xl text-xs font-extrabold flex items-center gap-1.5 ${
              stats.status === 'TERCAPAI'
                ? 'bg-blue-50 text-[#1D4ED8] dark:bg-blue-950/40 dark:text-blue-300'
                : stats.status === 'TIDAK TERCAPAI'
                  ? 'bg-red-50 text-[#DC2626] dark:bg-red-950/40 dark:text-red-300'
                  : 'bg-[#F3F6F4] text-[#55695E] dark:bg-[#182922]'
            }`}
          >
            {stats.status === 'TERCAPAI' ? (
              <CheckCircle2 className="w-4 h-4" />
            ) : (
              <AlertCircle className="w-4 h-4" />
            )}
            {stats.status}
          </div>
        </div>

        <div className="rounded-2xl bg-white dark:bg-[#111D18] border border-[#DCE7DF] dark:border-[#1E3129] p-5 space-y-2.5">
          <h4 className="text-xs font-bold text-[#0F1E17] dark:text-white">
            Analisis Komponen Ketidakpatuhan (Jumlah "Tidak")
          </h4>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            {[
              ['Tanya Nama', stats.failNama],
              ['Tanya Tgl Lahir', stats.failTgl],
              ['Metode Verbal', stats.failVerbal],
              ['Metode Visual', stats.failVisual],
            ].map(([lbl, cnt]) => (
              <div
                key={lbl as string}
                className="rounded-xl bg-[#F6FAF7] dark:bg-[#0B1410] border border-[#DCE7DF] dark:border-[#1E3129] p-3 text-center"
              >
                <p className={`text-xl font-extrabold font-mono ${Number(cnt) > 0 ? 'text-[#DC2626]' : 'text-[#15803D]'}`}>
                  {cnt}
                </p>
                <p className="text-[10px] font-medium text-[#55695E] dark:text-[#9BB2A5] mt-0.5">{lbl}</p>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* 3 Breakdown Cards */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {[
          { title: 'Kepatuhan per Unit / Ruangan', rows: stats.byUnit },
          { title: 'Kepatuhan per 9 Momen', rows: stats.byMomen },
          { title: 'Kepatuhan per Profesi', rows: stats.byProfesi },
        ].map((card) => (
          <div
            key={card.title}
            className="rounded-2xl bg-white dark:bg-[#111D18] border border-[#DCE7DF] dark:border-[#1E3129] p-4 space-y-2.5"
          >
            <h4 className="text-xs font-bold text-[#0F1E17] dark:text-white">{card.title}</h4>
            <div className="space-y-2 max-h-[260px] overflow-y-auto pr-1">
              {card.rows.map(([label, v]) => {
                const pct = v.total > 0 ? (v.patuh / v.total) * 100 : 0;
                return (
                  <div key={label} className="space-y-0.5">
                    <div className="flex items-center justify-between gap-2 text-[11px]">
                      <span className="truncate text-[#0F1E17] dark:text-white">{label}</span>
                      <span className="font-mono whitespace-nowrap font-semibold text-[#55695E] dark:text-[#9BB2A5]">
                        {v.total > 0 ? `${v.patuh}/${v.total} (${pct.toFixed(0)}%)` : '-'}
                      </span>
                    </div>
                    <div className="h-1.5 rounded-full bg-[#EEF3F0] dark:bg-[#1D2F27] overflow-hidden">
                      <div
                        className={`h-full rounded-full ${
                          v.total === 0 ? 'bg-transparent' : pct >= 100 ? 'bg-[#1D4ED8]' : 'bg-[#DC2626]'
                        }`}
                        style={{ width: `${Math.min(100, pct)}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        ))}
      </div>

      {/* Observation Log Table */}
      <section className="rounded-2xl bg-white dark:bg-[#111D18] border border-[#DCE7DF] dark:border-[#1E3129] overflow-hidden">
        <div className="px-5 py-3.5 border-b border-[#DCE7DF] dark:border-[#1E3129] flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <h4 className="text-sm font-bold text-[#0F1E17] dark:text-white">
            Log Observasi Survey Identifikasi ({filteredLog.length})
          </h4>
          <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-[#F6FAF7] dark:bg-[#0B1410] border border-[#DCE7DF] dark:border-[#1E3129] sm:w-72">
            <Search className="w-3.5 h-3.5 text-[#55695E] shrink-0" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari RM, pasien, petugas, momen..."
              className="w-full bg-transparent text-xs text-[#0F1E17] dark:text-white focus:outline-none"
            />
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs border-collapse min-w-[920px]">
            <thead>
              <tr className="bg-[#F6FAF7] dark:bg-[#0D1713] border-b border-[#DCE7DF] dark:border-[#1E3129] text-[10px] font-bold uppercase tracking-wider text-[#55695E] dark:text-[#9BB2A5]">
                <th className="py-2.5 px-4 text-left">ID / Waktu</th>
                <th className="py-2.5 px-4 text-left">Pasien (UU PDP)</th>
                <th className="py-2.5 px-4 text-left">Petugas &amp; Unit</th>
                <th className="py-2.5 px-4 text-left">Momen Identifikasi</th>
                <th className="py-2.5 px-4 text-center">Kriteria (N/T/Vb/Vs)</th>
                <th className="py-2.5 px-4 text-center">Status</th>
                <th className="py-2.5 px-4 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EEF3F0] dark:divide-[#1D2F27]">
              {filteredLog.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-[#55695E] dark:text-[#9BB2A5]">
                    Belum ada observasi Survey Identifikasi pada rentang tanggal ini.
                  </td>
                </tr>
              ) : (
                filteredLog.map((r) => (
                  <tr key={r.idObservasi} className="hover:bg-[#F7FAF8] dark:hover:bg-[#15241D]">
                    <td className="py-2.5 px-4 whitespace-nowrap align-top">
                      <div className="font-mono font-bold text-[#0F1E17] dark:text-white">{r.idObservasi}</div>
                      <div className="text-[11px] font-mono text-[#55695E]">{formatDmy(r.tanggalObservasi)} · {r.jamObservasi}</div>
                    </td>
                    <td className="py-2.5 px-4 align-top">
                      <div className="font-semibold text-[#0F1E17] dark:text-white">{r.namaPasien || '-'}</div>
                      <div className="text-[11px] font-mono text-[#55695E]">{r.noRm || '-'}</div>
                    </td>
                    <td className="py-2.5 px-4 align-top">
                      <div className="font-medium text-[#0F1E17] dark:text-white">{r.namaPetugas}</div>
                      <div className="text-[11px] text-[#55695E]">{r.profesiPetugas} · {r.unitRuangan}</div>
                    </td>
                    <td className="py-2.5 px-4 align-top max-w-[230px]">
                      <div className="font-medium text-[#0F1E17] dark:text-white">{r.momenIdentifikasi}</div>
                      {r.keteranganTambahan && (
                        <div className="text-[11px] text-[#55695E] truncate" title={r.keteranganTambahan}>
                          {r.keteranganTambahan}
                        </div>
                      )}
                    </td>
                    <td className="py-2.5 px-4 text-center font-mono text-[11px] align-top whitespace-nowrap">
                      {[r.tanyaNama, r.tanyaTglLahir, r.metodeVerbal, r.metodeVisual].map((ok, i) => (
                        <span
                          key={i}
                          className={`inline-block w-5 text-center font-bold ${ok ? 'text-[#15803D]' : 'text-[#DC2626]'}`}
                        >
                          {ok ? 'Y' : 'T'}
                        </span>
                      ))}
                      <div className="text-[10px] font-sans text-[#55695E]">{r.catatanVerbalVisual}</div>
                    </td>
                    <td className="py-2.5 px-4 text-center align-top whitespace-nowrap">
                      <span
                        className={`inline-flex px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          r.statusKepatuhan === 'Patuh'
                            ? 'bg-blue-100 text-[#1D4ED8] dark:bg-blue-950/50 dark:text-blue-300'
                            : 'bg-red-100 text-[#DC2626] dark:bg-red-950/50 dark:text-red-300'
                        }`}
                      >
                        {r.statusKepatuhan}
                      </span>
                    </td>
                    <td className="py-2.5 px-4 text-right align-top whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => handleEdit(r)}
                        className="p-1.5 rounded-lg hover:bg-[#E8F5EC] dark:hover:bg-[#163125] text-[#55695E] hover:text-[#15803D] cursor-pointer"
                        title="Edit Observasi"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(r)}
                        className="p-1.5 rounded-lg hover:bg-red-50 dark:hover:bg-red-950/40 text-[#55695E] hover:text-red-600 cursor-pointer"
                        title="Hapus Observasi"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* In-app delete confirmation modal */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-[#111D18] border border-[#DCE7DF] dark:border-[#1E3129] rounded-2xl w-full max-w-sm p-5 space-y-4 shadow-xl">
            <h4 className="text-sm font-bold text-[#0F1E17] dark:text-white">Konfirmasi Hapus Observasi</h4>
            <p className="text-xs text-[#55695E] dark:text-[#9BB2A5] leading-relaxed">
              Yakin ingin menghapus observasi <strong className="font-mono text-[#0F1E17] dark:text-white">{deleteTarget.idObservasi}</strong>?
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="px-3.5 py-2 rounded-xl border border-[#DCE7DF] dark:border-[#1E3129] text-xs font-semibold cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={confirmDelete}
                className="px-3.5 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-semibold cursor-pointer disabled:opacity-60"
              >
                Ya, Hapus
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
