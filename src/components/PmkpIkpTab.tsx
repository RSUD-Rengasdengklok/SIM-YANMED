import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  EyeOff,
  FileWarning,
  Plus,
  ShieldCheck,
  Trash2,
  X,
} from 'lucide-react';
import { UserProfile } from '../shared/types';
import {
  computeIkpRiskGrading,
  IKP_DAMPAK_SCALE,
  IKP_JENIS_LIST,
  IKP_PROBABILITAS_SCALE,
  IkpInvestigationStatus,
  IkpJenis,
  IkpRiskBand,
  isIkpReportedWithin48h,
  PMKP_UNITS,
  PmkpIkpReport,
} from '../shared/pmkp';
import { apiFetch } from '../lib/api';

interface PmkpIkpTabProps {
  user: UserProfile;
  reports: PmkpIkpReport[];
  onRefresh: () => void;
  onToast: (type: 'success' | 'error' | 'info', msg: string) => void;
}

function getBandStyle(band: IkpRiskBand): {
  cellBg: string;
  text: string;
  label: string;
  sla: string;
} {
  switch (band) {
    case 'MERAH':
      return {
        cellBg: 'bg-[#DC2626] text-white hover:bg-[#B91C1C]',
        text: 'text-[#B91C1C] dark:text-[#F87171]',
        label: 'MERAH · Extreme',
        sla: 'RCA ≤ 45 hr + Immediate Action',
      };
    case 'KUNING':
      return {
        cellBg: 'bg-[#EAB308] text-[#1F2937] hover:bg-[#CA8A04]',
        text: 'text-[#B45309] dark:text-[#FBBF24]',
        label: 'KUNING · High',
        sla: 'RCA ≤ 45 hr',
      };
    case 'HIJAU':
      return {
        cellBg: 'bg-[#15803D] text-white hover:bg-[#166534]',
        text: 'text-[#15803D] dark:text-[#4ADE80]',
        label: 'HIJAU · Moderate',
        sla: 'Investigasi Sederhana ≤ 14 hr',
      };
    default:
      return {
        cellBg: 'bg-[#2563EB] text-white hover:bg-[#1D4ED8]',
        text: 'text-[#1D4ED8] dark:text-[#60A5FA]',
        label: 'BIRU · Low',
        sla: 'Investigasi Sederhana ≤ 7 hr',
      };
  }
}

function getInvStatusLabel(status: IkpInvestigationStatus): string {
  switch (status) {
    case 'SELESAI':
      return 'Selesai & CAPA Terdokumentasi';
    case 'PROSES_RCA':
      return 'Proses RCA (TKPRS)';
    case 'INVESTIGASI_SEDERHANA':
      return 'Investigasi Sederhana (Unit)';
    default:
      return 'Dilaporkan (Menunggu Tindak Lanjut)';
  }
}

export const PmkpIkpTab: React.FC<PmkpIkpTabProps> = ({
  user,
  reports,
  onRefresh,
  onToast,
}) => {
  const [bandFilter, setBandFilter] = useState<'ALL' | IkpRiskBand>('ALL');
  const [jenisFilter, setJenisFilter] = useState<'ALL' | IkpJenis>('ALL');
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [selectedReport, setSelectedReport] = useState<PmkpIkpReport | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  // Create form state
  const todayIso = new Date().toISOString().slice(0, 10);
  const [incidentDate, setIncidentDate] = useState(todayIso);
  const [incidentTime, setIncidentTime] = useState('09:30');
  const [patientDeidentified, setPatientDeidentified] = useState(true);
  const [patientName, setPatientName] = useState('');
  const [medicalRecordNumber, setMedicalRecordNumber] = useState('');
  const [patientAge, setPatientAge] = useState('');
  const [patientGender, setPatientGender] = useState<'Laki-laki' | 'Perempuan' | 'Tidak Diketahui'>('Laki-laki');
  const [payerType, setPayerType] = useState<'Umum' | 'BPJS' | 'Asuransi Lain'>('BPJS');
  const [unitCode, setUnitCode] = useState<string>(user.unitCode || 'RI');
  const [incidentTitle, setIncidentTitle] = useState('');
  const [chronology, setChronology] = useState('');
  const [jenisInsiden, setJenisInsiden] = useState<IkpJenis>('KNC');
  const [firstReporterRole, setFirstReporterRole] = useState('Perawat');
  const [affectedTarget, setAffectedTarget] = useState<'Pasien' | 'Keluarga' | 'Karyawan' | 'Pengunjung'>('Pasien');
  const [outcomeSeverity, setOutcomeSeverity] = useState<
    'Tidak ada cedera' | 'Cedera Ringan' | 'Cedera Sedang' | 'Cedera Berat / Meninggal'
  >('Tidak ada cedera');
  const [immediateAction, setImmediateAction] = useState('');
  const [actionProvider, setActionProvider] = useState('Perawat');
  const [dampakScore, setDampakScore] = useState<number>(2);
  const [probabilitasScore, setProbabilitasScore] = useState<number>(2);

  // Investigation update state
  const [invStatus, setInvStatus] = useState<IkpInvestigationStatus>('INVESTIGASI_SEDERHANA');
  const [rootCauseSummary, setRootCauseSummary] = useState('');
  const [capaRecommendation, setCapaRecommendation] = useState('');
  const [regradeDampak, setRegradeDampak] = useState<number>(2);
  const [regradeProb, setRegradeProb] = useState<number>(2);

  const canDelete = user.role === 'SUPER_ADMIN' || user.role === 'MANAJEMEN';
  const canUpdateInvestigation =
    user.role === 'SUPER_ADMIN' ||
    user.role === 'MANAJEMEN' ||
    user.role === 'KA_INSTALASI' ||
    user.role === 'KEPALA_UNIT' ||
    user.role === 'MOD';

  const previewGrading = useMemo(
    () => computeIkpRiskGrading(dampakScore, probabilitasScore),
    [dampakScore, probabilitasScore]
  );

  const regradePreview = useMemo(
    () => computeIkpRiskGrading(regradeDampak, regradeProb),
    [regradeDampak, regradeProb]
  );

  const matrixCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const r of reports) {
      const key = `${r.probabilitasScore}-${r.dampakScore}`;
      counts[key] = (counts[key] || 0) + 1;
    }
    return counts;
  }, [reports]);

  const kpi = useMemo(() => {
    const total = reports.length;
    const within48h = reports.filter((r) =>
      isIkpReportedWithin48h(r.incidentDate, r.incidentTime, r.reportedAt)
    ).length;
    const highExtreme = reports.filter((r) => r.riskBand === 'KUNING' || r.riskBand === 'MERAH').length;
    const completed = reports.filter((r) => r.investigationStatus === 'SELESAI').length;
    return {
      total,
      within48hPct: total > 0 ? Math.round((within48h / total) * 100) : 100,
      within48h,
      highExtreme,
      completed,
    };
  }, [reports]);

  const filteredReports = useMemo(() => {
    return reports.filter((r) => {
      if (bandFilter !== 'ALL' && r.riskBand !== bandFilter) return false;
      if (jenisFilter !== 'ALL' && r.jenisInsiden !== jenisFilter) return false;
      return true;
    });
  }, [reports, bandFilter, jenisFilter]);

  const openCreateModal = () => {
    setIncidentDate(new Date().toISOString().slice(0, 10));
    setIncidentTime('09:30');
    setPatientDeidentified(true);
    setPatientName('');
    setMedicalRecordNumber('');
    setPatientAge('');
    setPatientGender('Laki-laki');
    setPayerType('BPJS');
    setUnitCode(PMKP_UNITS.some((u) => u.code === user.unitCode) ? (user.unitCode as string) : 'RI');
    setIncidentTitle('');
    setChronology('');
    setJenisInsiden('KNC');
    setFirstReporterRole('Perawat');
    setAffectedTarget('Pasien');
    setOutcomeSeverity('Tidak ada cedera');
    setImmediateAction('');
    setActionProvider('Perawat');
    setDampakScore(2);
    setProbabilitasScore(2);
    setShowCreateModal(true);
  };

  const openInvestigationModal = (r: PmkpIkpReport) => {
    setSelectedReport(r);
    setInvStatus(r.investigationStatus);
    setRootCauseSummary(r.rootCauseSummary || '');
    setCapaRecommendation(r.capaRecommendation || '');
    setRegradeDampak(r.dampakScore);
    setRegradeProb(r.probabilitasScore);
  };

  const handleCreateIkp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!incidentTitle.trim() || !chronology.trim()) {
      onToast('error', 'Judul insiden dan kronologis singkat wajib diisi.');
      return;
    }
    setSaving(true);
    try {
      await apiFetch('/api/pmkp/ikp', {
        method: 'POST',
        body: JSON.stringify({
          incidentDate,
          incidentTime,
          patientDeidentified,
          patientName: patientName.trim() || 'Inisial Pasien',
          medicalRecordNumber: medicalRecordNumber.trim() || '-',
          patientAge: patientAge.trim() || '-',
          patientGender,
          payerType,
          unitCode,
          incidentTitle: incidentTitle.trim(),
          chronology: chronology.trim(),
          jenisInsiden,
          firstReporterRole,
          affectedTarget,
          outcomeSeverity,
          immediateAction: immediateAction.trim() || 'Tindakan pertolongan pertama diberikan sesuai SPO.',
          actionProvider,
          dampakScore,
          probabilitasScore,
        }),
      });
      onToast('success', 'Laporan IKP tersimpan dengan grading risiko otomatis.');
      setShowCreateModal(false);
      onRefresh();
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Gagal menyimpan laporan IKP.');
    } finally {
      setSaving(false);
    }
  };

  const handleUpdateInvestigation = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedReport) return;
    setSaving(true);
    try {
      await apiFetch(`/api/pmkp/ikp/${encodeURIComponent(selectedReport.id)}`, {
        method: 'PUT',
        body: JSON.stringify({
          investigationStatus: invStatus,
          rootCauseSummary: rootCauseSummary.trim(),
          capaRecommendation: capaRecommendation.trim(),
          dampakScore: regradeDampak,
          probabilitasScore: regradeProb,
        }),
      });
      onToast('success', 'Status investigasi & rekomendasi CAPA diperbarui.');
      setSelectedReport(null);
      onRefresh();
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Gagal memperbarui investigasi IKP.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await apiFetch(`/api/pmkp/ikp/${encodeURIComponent(id)}`, { method: 'DELETE' });
      onToast('success', 'Laporan IKP dihapus.');
      setConfirmDeleteId(null);
      onRefresh();
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Gagal menghapus laporan IKP.');
    }
  };

  return (
    <div className="space-y-5">
      {/* Non-Punitive & 2x24h SLA Notice */}
      <div className="flex flex-col gap-3 rounded-xl border border-[#DCE5DF] bg-white p-4 sm:flex-row sm:items-center sm:justify-between dark:border-[#243B31] dark:bg-[#111E18]">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-[#064E3B] dark:text-[#6EE7B7]">
            <ShieldCheck className="h-3.5 w-3.5" />
            <span>Pelaporan IKP Non-Punitif (Just Culture) · Lampiran 3 Pedoman PMKP 2025</span>
          </div>
          <p className="text-sm text-[#374151] dark:text-[#D1D5DB]">
            Kewajiban lapor internal maksimal <strong className="font-semibold">2×24 jam</strong> sejak kejadian. Pelaporan bertujuan pembelajaran sistem (<em>no blame culture</em>) dengan opsi de-identifikasi pasien otomatis.
          </p>
        </div>
        <button
          type="button"
          onClick={openCreateModal}
          className="inline-flex shrink-0 items-center justify-center gap-2 rounded-lg bg-[#064E3B] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#04392B] dark:bg-[#15803D] dark:hover:bg-[#166534]"
        >
          <Plus className="h-4 w-4" />
          <span>Buat Laporan IKP Internal</span>
        </button>
      </div>

      {/* 4 KPI Strip */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-xl border border-[#DCE5DF] bg-white p-4 dark:border-[#243B31] dark:bg-[#111E18]">
          <div className="flex items-center justify-between text-xs font-medium text-[#6B7280] dark:text-[#9CA3AF]">
            <span>Total Laporan IKP</span>
            <FileWarning className="h-4 w-4 text-[#064E3B] dark:text-[#6EE7B7]" />
          </div>
          <div className="mt-2 font-mono text-2xl font-bold tabular-nums text-[#0F1F18] dark:text-white">
            {kpi.total}
          </div>
          <div className="mt-1 text-xs text-[#6B7280] dark:text-[#9CA3AF]">
            KPC · KNC · KTC · KTD · Sentinel
          </div>
        </div>

        <div className="rounded-xl border border-[#DCE5DF] bg-white p-4 dark:border-[#243B31] dark:bg-[#111E18]">
          <div className="flex items-center justify-between text-xs font-medium text-[#6B7280] dark:text-[#9CA3AF]">
            <span>Kepatuhan Lapor ≤ 2×24 Jam</span>
            <Clock className="h-4 w-4 text-[#15803D] dark:text-[#4ADE80]" />
          </div>
          <div className="mt-2 font-mono text-2xl font-bold tabular-nums text-[#15803D] dark:text-[#4ADE80]">
            {kpi.within48hPct}%
          </div>
          <div className="mt-1 text-xs text-[#6B7280] dark:text-[#9CA3AF]">
            {kpi.within48h} dari {kpi.total} tepat waktu
          </div>
        </div>

        <div className="rounded-xl border border-[#DCE5DF] bg-white p-4 dark:border-[#243B31] dark:bg-[#111E18]">
          <div className="flex items-center justify-between text-xs font-medium text-[#6B7280] dark:text-[#9CA3AF]">
            <span>Grading Kuning / Merah (Wajib RCA)</span>
            <AlertTriangle className="h-4 w-4 text-[#DC2626] dark:text-[#F87171]" />
          </div>
          <div className="mt-2 font-mono text-2xl font-bold tabular-nums text-[#B91C1C] dark:text-[#F87171]">
            {kpi.highExtreme}
          </div>
          <div className="mt-1 text-xs text-[#6B7280] dark:text-[#9CA3AF]">
            SLA TKPRS maksimal 45 hari
          </div>
        </div>

        <div className="rounded-xl border border-[#DCE5DF] bg-white p-4 dark:border-[#243B31] dark:bg-[#111E18]">
          <div className="flex items-center justify-between text-xs font-medium text-[#6B7280] dark:text-[#9CA3AF]">
            <span>Investigasi / CAPA Selesai</span>
            <CheckCircle2 className="h-4 w-4 text-[#15803D] dark:text-[#4ADE80]" />
          </div>
          <div className="mt-2 font-mono text-2xl font-bold tabular-nums text-[#0F1F18] dark:text-white">
            {kpi.completed}/{kpi.total}
          </div>
          <div className="mt-1 text-xs text-[#6B7280] dark:text-[#9CA3AF]">
            Status tuntas dengan rekomendasi sistem
          </div>
        </div>
      </div>

      {/* Interactive 5x5 Risk Grading Matrix */}
      <div className="rounded-xl border border-[#DCE5DF] bg-white p-5 dark:border-[#243B31] dark:bg-[#111E18]">
        <div className="flex flex-col gap-2 border-b border-[#E5ECE8] pb-3 sm:flex-row sm:items-center sm:justify-between dark:border-[#243B31]">
          <div>
            <h3 className="text-sm font-semibold text-[#0F1F18] dark:text-white">
              Matriks Grading Risiko 5×5 (Pedoman PMKP 2025 hal. 18)
            </h3>
            <p className="text-xs text-[#6B7280] dark:text-[#9CA3AF]">
              Klik pita warna untuk menyaring daftar laporan IKP berdasarkan tingkat risiko dan SLA investigasi.
            </p>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {(['ALL', 'BIRU', 'HIJAU', 'KUNING', 'MERAH'] as const).map((b) => (
              <button
                key={b}
                type="button"
                onClick={() => setBandFilter(b)}
                className={`rounded-md px-2.5 py-1 text-xs font-semibold transition ${
                  bandFilter === b
                    ? 'bg-[#064E3B] text-white dark:bg-[#15803D]'
                    : 'border border-[#DCE5DF] bg-white text-[#374151] hover:bg-[#F3F8F5] dark:border-[#243B31] dark:bg-[#0D1813] dark:text-[#D1D5DB]'
                }`}
              >
                {b === 'ALL' ? 'Semua Pita' : b}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-5 lg:grid-cols-12">
          <div className="overflow-x-auto lg:col-span-8">
            <table className="w-full border-collapse text-center text-xs">
              <thead>
                <tr>
                  <th className="border border-[#DCE5DF] bg-[#F6FAF7] px-2 py-2 text-left font-semibold text-[#374151] dark:border-[#243B31] dark:bg-[#0D1813] dark:text-[#D1D5DB]">
                    Probabilitas \ Dampak
                  </th>
                  {IKP_DAMPAK_SCALE.map((d) => (
                    <th
                      key={d.score}
                      className="border border-[#DCE5DF] bg-[#F6FAF7] px-2 py-2 font-semibold text-[#374151] dark:border-[#243B31] dark:bg-[#0D1813] dark:text-[#D1D5DB]"
                    >
                      {d.score} · {d.label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {[5, 4, 3, 2, 1].map((pScore) => {
                  const pMeta = IKP_PROBABILITAS_SCALE.find((x) => x.score === pScore)!;
                  return (
                    <tr key={pScore}>
                      <td className="border border-[#DCE5DF] bg-[#F6FAF7] px-2 py-2 text-left font-medium text-[#374151] dark:border-[#243B31] dark:bg-[#0D1813] dark:text-[#D1D5DB]">
                        {pScore} · {pMeta.label}
                      </td>
                      {[1, 2, 3, 4, 5].map((dScore) => {
                        const cell = computeIkpRiskGrading(dScore, pScore);
                        const style = getBandStyle(cell.band);
                        const count = matrixCounts[`${pScore}-${dScore}`] || 0;
                        const active = bandFilter === cell.band;
                        return (
                          <td key={dScore} className="border border-[#DCE5DF] p-0 dark:border-[#243B31]">
                            <button
                              type="button"
                              onClick={() => setBandFilter(active ? 'ALL' : cell.band)}
                              className={`flex h-11 w-full flex-col items-center justify-center px-1 transition ${style.cellBg} ${
                                active ? 'ring-2 ring-inset ring-white dark:ring-black' : ''
                              }`}
                              title={`${cell.band} (${cell.levelLabel}) · ${cell.actionSummary}`}
                            >
                              <span className="text-[10px] font-bold tracking-wide">{cell.band}</span>
                              <span className="font-mono text-xs font-bold tabular-nums">
                                {count > 0 ? `${count} kasus` : '0'}
                              </span>
                            </button>
                          </td>
                        );
                      })}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className="space-y-2.5 lg:col-span-4 text-xs">
            <div className="font-semibold text-[#0F1F18] dark:text-white">Ketentuan Tindak Lanjut &amp; SLA</div>
            {(['BIRU', 'HIJAU', 'KUNING', 'MERAH'] as IkpRiskBand[]).map((b) => {
              const st = getBandStyle(b);
              const count = reports.filter((r) => r.riskBand === b).length;
              return (
                <div
                  key={b}
                  className="flex items-start justify-between gap-2 border-b border-[#EEF3F0] pb-2 last:border-b-0 dark:border-[#1E332A]"
                >
                  <div>
                    <div className={`font-bold ${st.text}`}>{st.label}</div>
                    <div className="text-[#6B7280] dark:text-[#9CA3AF]">{st.sla}</div>
                  </div>
                  <div className="font-mono font-bold tabular-nums text-[#0F1F18] dark:text-white">
                    {count}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* IKP Table */}
      <div className="rounded-xl border border-[#DCE5DF] bg-white dark:border-[#243B31] dark:bg-[#111E18]">
        <div className="flex flex-col gap-3 border-b border-[#E5ECE8] p-4 sm:flex-row sm:items-center sm:justify-between dark:border-[#243B31]">
          <div>
            <h3 className="text-sm font-semibold text-[#0F1F18] dark:text-white">
              Daftar Laporan Insiden Keselamatan Pasien ({filteredReports.length})
            </h3>
            <p className="text-xs text-[#6B7280] dark:text-[#9CA3AF]">
              Klik &ldquo;Tindak Lanjut / RCA&rdquo; untuk memperbarui regrading TKPRS, akar masalah, dan CAPA.
            </p>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {(['ALL', 'KPC', 'KNC', 'KTC', 'KTD', 'SENTINEL'] as const).map((j) => (
              <button
                key={j}
                type="button"
                onClick={() => setJenisFilter(j)}
                className={`rounded-md px-2.5 py-1 text-xs font-medium transition ${
                  jenisFilter === j
                    ? 'bg-[#064E3B] text-white dark:bg-[#15803D]'
                    : 'border border-[#DCE5DF] bg-white text-[#374151] hover:bg-[#F3F8F5] dark:border-[#243B31] dark:bg-[#0D1813] dark:text-[#D1D5DB]'
                }`}
              >
                {j === 'ALL' ? 'Semua Jenis' : j}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-[#E5ECE8] bg-[#F6FAF7] text-xs font-semibold uppercase tracking-wide text-[#4B5563] dark:border-[#243B31] dark:bg-[#0D1813] dark:text-[#9CA3AF]">
              <tr>
                <th className="px-4 py-2.5">No. Laporan &amp; Waktu</th>
                <th className="px-4 py-2.5">Unit &amp; Pasien</th>
                <th className="px-4 py-2.5">Insiden &amp; Jenis</th>
                <th className="px-4 py-2.5">Grading 5×5</th>
                <th className="px-4 py-2.5">Investigasi &amp; SLA</th>
                <th className="px-4 py-2.5 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EEF3F0] dark:divide-[#1E332A]">
              {filteredReports.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-sm text-[#6B7280]">
                    Tidak ada laporan IKP pada filter yang dipilih.
                  </td>
                </tr>
              ) : (
                filteredReports.map((r) => {
                  const st = getBandStyle(r.riskBand);
                  const onTime48h = isIkpReportedWithin48h(r.incidentDate, r.incidentTime, r.reportedAt);
                  return (
                    <tr key={r.id} className="hover:bg-[#F9FCFA] dark:hover:bg-[#15241D]">
                      <td className="px-4 py-3 align-top">
                        <div className="font-mono text-xs font-bold text-[#0F1F18] dark:text-white">
                          {r.reportNumber}
                        </div>
                        <div className="mt-0.5 font-mono text-xs text-[#6B7280] dark:text-[#9CA3AF]">
                          {r.incidentDate} {r.incidentTime} WIB
                        </div>
                        <div
                          className={`mt-0.5 text-[11px] font-semibold ${
                            onTime48h
                              ? 'text-[#15803D] dark:text-[#4ADE80]'
                              : 'text-[#B91C1C] dark:text-[#F87171]'
                          }`}
                        >
                          {onTime48h ? 'Lapor ≤ 2×24 jam' : 'Melebihi 2×24 jam'}
                        </div>
                      </td>
                      <td className="px-4 py-3 align-top">
                        <div className="font-medium text-[#0F1F18] dark:text-white">{r.unitName}</div>
                        <div className="mt-0.5 text-xs text-[#6B7280] dark:text-[#9CA3AF]">
                          {r.patientName} · RM {r.medicalRecordNumber}
                        </div>
                        {r.patientDeidentified && (
                          <div className="mt-0.5 inline-flex items-center gap-1 text-[11px] text-[#064E3B] dark:text-[#6EE7B7]">
                            <EyeOff className="h-3 w-3" />
                            <span>Ter-deidentifikasi</span>
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3 align-top max-w-xs">
                        <div className="font-semibold text-[#0F1F18] dark:text-white">
                          {r.jenisInsiden} · {r.incidentTitle}
                        </div>
                        <div className="mt-0.5 line-clamp-2 text-xs text-[#4B5563] dark:text-[#9CA3AF]">
                          {r.chronology}
                        </div>
                      </td>
                      <td className="px-4 py-3 align-top">
                        <div className={`text-xs font-bold ${st.text}`}>{st.label}</div>
                        <div className="mt-0.5 font-mono text-xs text-[#6B7280] dark:text-[#9CA3AF]">
                          Dampak {r.dampakScore} × Prob {r.probabilitasScore}
                        </div>
                      </td>
                      <td className="px-4 py-3 align-top">
                        <div className="text-xs font-semibold text-[#0F1F18] dark:text-white">
                          {r.investigationType}
                        </div>
                        <div className="mt-0.5 text-xs text-[#6B7280] dark:text-[#9CA3AF]">
                          {getInvStatusLabel(r.investigationStatus)} · SLA {r.slaDays} hr
                        </div>
                      </td>
                      <td className="px-4 py-3 align-top text-right">
                        <div className="flex flex-col items-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => openInvestigationModal(r)}
                            className="rounded-md border border-[#DCE5DF] bg-white px-2.5 py-1 text-xs font-semibold text-[#064E3B] hover:bg-[#F3F8F5] dark:border-[#243B31] dark:bg-[#0D1813] dark:text-[#6EE7B7]"
                          >
                            {canUpdateInvestigation ? 'Tindak Lanjut / RCA' : 'Lihat Detail'}
                          </button>
                          {canDelete && (
                            confirmDeleteId === r.id ? (
                              <div className="inline-flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => handleDelete(r.id)}
                                  className="rounded bg-[#DC2626] px-2 py-0.5 text-xs font-semibold text-white"
                                >
                                  Hapus
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteId(null)}
                                  className="rounded border border-[#DCE5DF] px-2 py-0.5 text-xs text-[#4B5563]"
                                >
                                  Batal
                                </button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(r.id)}
                                className="inline-flex items-center gap-1 text-[11px] text-[#B91C1C] hover:underline dark:text-[#F87171]"
                              >
                                <Trash2 className="h-3 w-3" />
                                <span>Hapus</span>
                              </button>
                            )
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

      {/* Create IKP Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-[1px]">
          <div className="flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-xl border border-[#DCE5DF] bg-white shadow-xl dark:border-[#243B31] dark:bg-[#111E18]">
            <div className="flex items-center justify-between border-b border-[#E5ECE8] px-5 py-4 dark:border-[#243B31]">
              <div>
                <h3 className="text-base font-bold text-[#0F1F18] dark:text-white">
                  Form Laporan Insiden Keselamatan Pasien (Internal)
                </h3>
                <p className="text-xs text-[#6B7280] dark:text-[#9CA3AF]">
                  Lampiran 3 Pedoman PMKP 2025 · Non-punitif · Wajib lapor ≤ 2×24 jam
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowCreateModal(false)}
                className="rounded-lg p-1.5 text-[#6B7280] hover:bg-[#F3F8F5] dark:hover:bg-[#1B2F26]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleCreateIkp} className="flex-1 overflow-y-auto px-5 py-4 space-y-5">
              {/* De-identification Toggle & Patient Info */}
              <div className="space-y-3 rounded-lg border border-[#DCE5DF] bg-[#F6FAF7] p-4 dark:border-[#243B31] dark:bg-[#0D1813]">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold uppercase tracking-wide text-[#064E3B] dark:text-[#6EE7B7]">
                    Data Pasien &amp; Unit Kejadian
                  </span>
                  <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-[#374151] dark:text-[#D1D5DB]">
                    <input
                      type="checkbox"
                      checked={patientDeidentified}
                      onChange={(e) => setPatientDeidentified(e.target.checked)}
                      className="h-4 w-4 rounded border-[#DCE5DF] text-[#064E3B] focus:ring-[#15803D]"
                    />
                    <span>De-identifikasi otomatis (samarkan nama &amp; RM)</span>
                  </label>
                </div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div>
                    <label className="block text-xs font-medium text-[#374151] dark:text-[#D1D5DB]">
                      Nama / Inisial Pasien
                    </label>
                    <input
                      type="text"
                      value={patientName}
                      onChange={(e) => setPatientName(e.target.value)}
                      placeholder="Contoh: Tn. A.S."
                      className="mt-1 w-full rounded-lg border border-[#DCE5DF] bg-white px-3 py-1.5 text-sm dark:border-[#243B31] dark:bg-[#111E18] dark:text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#374151] dark:text-[#D1D5DB]">
                      No. Rekam Medis
                    </label>
                    <input
                      type="text"
                      value={medicalRecordNumber}
                      onChange={(e) => setMedicalRecordNumber(e.target.value)}
                      placeholder="Contoh: RM-2026-00412"
                      className="mt-1 w-full rounded-lg border border-[#DCE5DF] bg-white px-3 py-1.5 text-sm dark:border-[#243B31] dark:bg-[#111E18] dark:text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#374151] dark:text-[#D1D5DB]">
                      Umur / JK / Penanggung
                    </label>
                    <div className="mt-1 flex gap-1.5">
                      <input
                        type="text"
                        value={patientAge}
                        onChange={(e) => setPatientAge(e.target.value)}
                        placeholder="54 th"
                        className="w-20 rounded-lg border border-[#DCE5DF] bg-white px-2 py-1.5 text-sm dark:border-[#243B31] dark:bg-[#111E18] dark:text-white"
                      />
                      <select
                        value={patientGender}
                        onChange={(e) => setPatientGender(e.target.value as 'Laki-laki' | 'Perempuan' | 'Tidak Diketahui')}
                        className="flex-1 rounded-lg border border-[#DCE5DF] bg-white px-2 py-1.5 text-xs dark:border-[#243B31] dark:bg-[#111E18] dark:text-white"
                      >
                        <option value="Laki-laki">Laki-laki</option>
                        <option value="Perempuan">Perempuan</option>
                        <option value="Tidak Diketahui">N/A</option>
                      </select>
                      <select
                        value={payerType}
                        onChange={(e) => setPayerType(e.target.value as 'Umum' | 'BPJS' | 'Asuransi Lain')}
                        className="w-24 rounded-lg border border-[#DCE5DF] bg-white px-2 py-1.5 text-xs dark:border-[#243B31] dark:bg-[#111E18] dark:text-white"
                      >
                        <option value="BPJS">BPJS</option>
                        <option value="Umum">Umum</option>
                        <option value="Asuransi Lain">Asuransi</option>
                      </select>
                    </div>
                  </div>
                </div>
              </div>

              {/* Incident Details */}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div>
                  <label className="block text-xs font-medium text-[#374151] dark:text-[#D1D5DB]">Tanggal Kejadian</label>
                  <input
                    type="date"
                    value={incidentDate}
                    onChange={(e) => setIncidentDate(e.target.value)}
                    required
                    className="mt-1 w-full rounded-lg border border-[#DCE5DF] bg-white px-3 py-1.5 text-sm dark:border-[#243B31] dark:bg-[#0D1813] dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#374151] dark:text-[#D1D5DB]">Jam Kejadian (WIB)</label>
                  <input
                    type="time"
                    value={incidentTime}
                    onChange={(e) => setIncidentTime(e.target.value)}
                    required
                    className="mt-1 w-full rounded-lg border border-[#DCE5DF] bg-white px-3 py-1.5 text-sm dark:border-[#243B31] dark:bg-[#0D1813] dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#374151] dark:text-[#D1D5DB]">Unit Tempat Kejadian</label>
                  <select
                    value={unitCode}
                    onChange={(e) => setUnitCode(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-[#DCE5DF] bg-white px-3 py-1.5 text-sm dark:border-[#243B31] dark:bg-[#0D1813] dark:text-white"
                  >
                    {PMKP_UNITS.map((u) => (
                      <option key={u.code} value={u.code}>{u.name}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-medium text-[#374151] dark:text-[#D1D5DB]">Jenis Insiden</label>
                  <select
                    value={jenisInsiden}
                    onChange={(e) => setJenisInsiden(e.target.value as IkpJenis)}
                    className="mt-1 w-full rounded-lg border border-[#DCE5DF] bg-white px-3 py-1.5 text-sm dark:border-[#243B31] dark:bg-[#0D1813] dark:text-white"
                  >
                    {IKP_JENIS_LIST.map((j) => (
                      <option key={j.value} value={j.value}>{j.label} — {j.desc}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#374151] dark:text-[#D1D5DB]">Akibat Insiden</label>
                  <select
                    value={outcomeSeverity}
                    onChange={(e) => setOutcomeSeverity(e.target.value as typeof outcomeSeverity)}
                    className="mt-1 w-full rounded-lg border border-[#DCE5DF] bg-white px-3 py-1.5 text-sm dark:border-[#243B31] dark:bg-[#0D1813] dark:text-white"
                  >
                    <option value="Tidak ada cedera">Tidak ada cedera</option>
                    <option value="Cedera Ringan">Cedera Ringan</option>
                    <option value="Cedera Sedang">Cedera Sedang</option>
                    <option value="Cedera Berat / Meninggal">Cedera Berat / Meninggal</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#374151] dark:text-[#D1D5DB]">Judul Singkat Insiden *</label>
                <input
                  type="text"
                  required
                  value={incidentTitle}
                  onChange={(e) => setIncidentTitle(e.target.value)}
                  placeholder="Contoh: Nyaris salah dosis obat high alert / Pasien jatuh dari tempat tidur"
                  className="mt-1 w-full rounded-lg border border-[#DCE5DF] bg-white px-3 py-2 text-sm dark:border-[#243B31] dark:bg-[#0D1813] dark:text-white"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#374151] dark:text-[#D1D5DB]">Kronologis Singkat Kejadian *</label>
                <textarea
                  rows={3}
                  required
                  value={chronology}
                  onChange={(e) => setChronology(e.target.value)}
                  placeholder="Uraikan kronologi faktual secara objektif tanpa menyalahkan individu..."
                  className="mt-1 w-full rounded-lg border border-[#DCE5DF] bg-white px-3 py-2 text-sm dark:border-[#243B31] dark:bg-[#0D1813] dark:text-white"
                />
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div>
                  <label className="block text-xs font-medium text-[#374151] dark:text-[#D1D5DB]">Pelapor Pertama</label>
                  <select
                    value={firstReporterRole}
                    onChange={(e) => setFirstReporterRole(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-[#DCE5DF] bg-white px-3 py-1.5 text-sm dark:border-[#243B31] dark:bg-[#0D1813] dark:text-white"
                  >
                    {['Dokter', 'Perawat', 'Bidan', 'Farmasi', 'Analis/Penunjang', 'Admin', 'Lainnya'].map((r) => (
                      <option key={r} value={r}>{r}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#374151] dark:text-[#D1D5DB]">Insiden Terjadi Pada</label>
                  <select
                    value={affectedTarget}
                    onChange={(e) => setAffectedTarget(e.target.value as typeof affectedTarget)}
                    className="mt-1 w-full rounded-lg border border-[#DCE5DF] bg-white px-3 py-1.5 text-sm dark:border-[#243B31] dark:bg-[#0D1813] dark:text-white"
                  >
                    <option value="Pasien">Pasien</option>
                    <option value="Keluarga">Keluarga</option>
                    <option value="Karyawan">Karyawan</option>
                    <option value="Pengunjung">Pengunjung</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#374151] dark:text-[#D1D5DB]">Pemberi Tindakan Segera</label>
                  <select
                    value={actionProvider}
                    onChange={(e) => setActionProvider(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-[#DCE5DF] bg-white px-3 py-1.5 text-sm dark:border-[#243B31] dark:bg-[#0D1813] dark:text-white"
                  >
                    {['Dokter', 'Perawat', 'Bidan', 'Tim Code Blue', 'Farmasi', 'Lainnya'].map((p) => (
                      <option key={p} value={p}>{p}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#374151] dark:text-[#D1D5DB]">Tindakan Segera yang Dilakukan</label>
                <input
                  type="text"
                  value={immediateAction}
                  onChange={(e) => setImmediateAction(e.target.value)}
                  placeholder="Tindakan pertolongan pertama untuk mengamankan pasien..."
                  className="mt-1 w-full rounded-lg border border-[#DCE5DF] bg-white px-3 py-2 text-sm dark:border-[#243B31] dark:bg-[#0D1813] dark:text-white"
                />
              </div>

              {/* Live 5x5 Grading Selector */}
              <div className="space-y-3 rounded-lg border border-[#DCE5DF] bg-[#F6FAF7] p-4 dark:border-[#243B31] dark:bg-[#0D1813]">
                <div className="text-xs font-bold uppercase tracking-wide text-[#064E3B] dark:text-[#6EE7B7]">
                  Penilaian Awal Grading Risiko 5×5 (Dampak × Probabilitas)
                </div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="block text-xs font-medium text-[#374151] dark:text-[#D1D5DB]">Skor Dampak (1–5)</label>
                    <select
                      value={dampakScore}
                      onChange={(e) => setDampakScore(Number(e.target.value))}
                      className="mt-1 w-full rounded-lg border border-[#DCE5DF] bg-white px-3 py-2 text-sm dark:border-[#243B31] dark:bg-[#111E18] dark:text-white"
                    >
                      {IKP_DAMPAK_SCALE.map((d) => (
                        <option key={d.score} value={d.score}>{d.score} — {d.label} ({d.desc})</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#374151] dark:text-[#D1D5DB]">Skor Probabilitas (1–5)</label>
                    <select
                      value={probabilitasScore}
                      onChange={(e) => setProbabilitasScore(Number(e.target.value))}
                      className="mt-1 w-full rounded-lg border border-[#DCE5DF] bg-white px-3 py-2 text-sm dark:border-[#243B31] dark:bg-[#111E18] dark:text-white"
                    >
                      {IKP_PROBABILITAS_SCALE.map((p) => (
                        <option key={p.score} value={p.score}>{p.score} — {p.label} ({p.desc})</option>
                      ))}
                    </select>
                  </div>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#DCE5DF] pt-3 text-xs dark:border-[#243B31]">
                  <div>
                    <span className={`font-bold ${getBandStyle(previewGrading.band).text}`}>
                      Pita {previewGrading.band} ({previewGrading.levelLabel})
                    </span>
                    <span className="text-[#4B5563] dark:text-[#9CA3AF]">
                      {' · '}{previewGrading.investigationType} · SLA {previewGrading.slaDays} hari
                    </span>
                  </div>
                  <div className="font-medium text-[#374151] dark:text-[#D1D5DB]">
                    PIC: {previewGrading.pic}
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="rounded-lg border border-[#DCE5DF] px-4 py-2 text-sm font-medium text-[#374151] hover:bg-[#F3F8F5] dark:border-[#243B31] dark:text-[#D1D5DB]"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-lg bg-[#064E3B] px-4 py-2 text-sm font-semibold text-white hover:bg-[#04392B] disabled:opacity-50 dark:bg-[#15803D]"
                >
                  {saving ? 'Menyimpan...' : 'Simpan Laporan IKP'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Investigation & RCA Modal */}
      {selectedReport && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-[1px]">
          <div className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-xl border border-[#DCE5DF] bg-white shadow-xl dark:border-[#243B31] dark:bg-[#111E18]">
            <div className="flex items-center justify-between border-b border-[#E5ECE8] px-5 py-4 dark:border-[#243B31]">
              <div>
                <h3 className="text-base font-bold text-[#0F1F18] dark:text-white">
                  Investigasi &amp; Tindak Lanjut · {selectedReport.reportNumber}
                </h3>
                <p className="text-xs text-[#6B7280] dark:text-[#9CA3AF]">
                  {selectedReport.unitName} · {selectedReport.jenisInsiden} · {selectedReport.incidentDate}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedReport(null)}
                className="rounded-lg p-1.5 text-[#6B7280] hover:bg-[#F3F8F5] dark:hover:bg-[#1B2F26]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleUpdateInvestigation} className="flex-1 overflow-y-auto px-5 py-4 space-y-4">
              <div className="rounded-lg border border-[#DCE5DF] bg-[#F6FAF7] p-3.5 text-sm dark:border-[#243B31] dark:bg-[#0D1813]">
                <div className="font-semibold text-[#0F1F18] dark:text-white">{selectedReport.incidentTitle}</div>
                <p className="mt-1 text-xs text-[#4B5563] dark:text-[#D1D5DB]">{selectedReport.chronology}</p>
                <div className="mt-2 text-xs text-[#6B7280] dark:text-[#9CA3AF]">
                  Tindakan segera ({selectedReport.actionProvider}): {selectedReport.immediateAction}
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-medium text-[#374151] dark:text-[#D1D5DB]">
                    Regrading Dampak (1–5)
                  </label>
                  <select
                    disabled={!canUpdateInvestigation}
                    value={regradeDampak}
                    onChange={(e) => setRegradeDampak(Number(e.target.value))}
                    className="mt-1 w-full rounded-lg border border-[#DCE5DF] bg-white px-3 py-2 text-sm disabled:opacity-60 dark:border-[#243B31] dark:bg-[#0D1813] dark:text-white"
                  >
                    {IKP_DAMPAK_SCALE.map((d) => (
                      <option key={d.score} value={d.score}>{d.score} — {d.label}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#374151] dark:text-[#D1D5DB]">
                    Regrading Probabilitas (1–5)
                  </label>
                  <select
                    disabled={!canUpdateInvestigation}
                    value={regradeProb}
                    onChange={(e) => setRegradeProb(Number(e.target.value))}
                    className="mt-1 w-full rounded-lg border border-[#DCE5DF] bg-white px-3 py-2 text-sm disabled:opacity-60 dark:border-[#243B31] dark:bg-[#0D1813] dark:text-white"
                  >
                    {IKP_PROBABILITAS_SCALE.map((p) => (
                      <option key={p.score} value={p.score}>{p.score} — {p.label}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="text-xs text-[#4B5563] dark:text-[#9CA3AF]">
                Hasil Grading:{' '}
                <strong className={getBandStyle(regradePreview.band).text}>
                  {regradePreview.band} ({regradePreview.levelLabel})
                </strong>
                {' · '}{regradePreview.investigationType} · SLA {regradePreview.slaDays} hari · PIC: {regradePreview.pic}
              </div>

              <div>
                <label className="block text-xs font-medium text-[#374151] dark:text-[#D1D5DB]">
                  Status Tahap Investigasi
                </label>
                <select
                  disabled={!canUpdateInvestigation}
                  value={invStatus}
                  onChange={(e) => setInvStatus(e.target.value as IkpInvestigationStatus)}
                  className="mt-1 w-full rounded-lg border border-[#DCE5DF] bg-white px-3 py-2 text-sm disabled:opacity-60 dark:border-[#243B31] dark:bg-[#0D1813] dark:text-white"
                >
                  <option value="DILAPORKAN">Dilaporkan (Menunggu Investigasi)</option>
                  <option value="INVESTIGASI_SEDERHANA">Investigasi Sederhana (Karu / Unit)</option>
                  <option value="PROSES_RCA">Proses RCA (Tim Keselamatan Pasien RS)</option>
                  <option value="SELESAI">Selesai &amp; CAPA Terdokumentasi</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#374151] dark:text-[#D1D5DB]">
                  Ringkasan Akar Masalah (Investigasi Sederhana / RCA)
                </label>
                <textarea
                  rows={3}
                  disabled={!canUpdateInvestigation}
                  value={rootCauseSummary}
                  onChange={(e) => setRootCauseSummary(e.target.value)}
                  placeholder="Akar masalah sistemik (faktor proses, peralatan, komunikasi, bukan menyalahkan staf)..."
                  className="mt-1 w-full rounded-lg border border-[#DCE5DF] bg-white px-3 py-2 text-sm disabled:opacity-60 dark:border-[#243B31] dark:bg-[#0D1813] dark:text-white"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#374151] dark:text-[#D1D5DB]">
                  Rekomendasi Tindakan Korektif &amp; Preventif (CAPA)
                </label>
                <textarea
                  rows={3}
                  disabled={!canUpdateInvestigation}
                  value={capaRecommendation}
                  onChange={(e) => setCapaRecommendation(e.target.value)}
                  placeholder="Perbaikan SPO, edukasi ulang, pengadaan alat, atau redesain alur pelayanan..."
                  className="mt-1 w-full rounded-lg border border-[#DCE5DF] bg-white px-3 py-2 text-sm disabled:opacity-60 dark:border-[#243B31] dark:bg-[#0D1813] dark:text-white"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setSelectedReport(null)}
                  className="rounded-lg border border-[#DCE5DF] px-4 py-2 text-sm font-medium text-[#374151] dark:border-[#243B31] dark:text-[#D1D5DB]"
                >
                  Tutup
                </button>
                {canUpdateInvestigation && (
                  <button
                    type="submit"
                    disabled={saving}
                    className="rounded-lg bg-[#064E3B] px-4 py-2 text-sm font-semibold text-white hover:bg-[#04392B] disabled:opacity-50 dark:bg-[#15803D]"
                  >
                    {saving ? 'Menyimpan...' : 'Simpan Hasil Investigasi'}
                  </button>
                )}
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
