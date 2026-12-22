import React, { useEffect, useMemo, useRef, useState } from 'react';
import Chart from 'chart.js/auto';
import {
  AlertCircle,
  BookOpen,
  Check,
  CheckCircle2,
  ClipboardEdit,
  LineChart,
  RefreshCw,
  RotateCcw,
  Save,
  Send,
  ShieldCheck,
  TrendingUp,
  X,
} from 'lucide-react';
import { UserProfile } from '../shared/types';
import {
  evaluatePmkpTarget,
  formatPmkpValue,
  getPdsaDecisionMeta,
  getValidationStatusMeta,
  PMKP_UNIT_MAP,
  PmkpComputedIndicator,
  PmkpPdsaDecision,
} from '../shared/pmkp';
import { apiFetch } from '../lib/api';

type DrawerTab = 'input' | 'trend' | 'profile' | 'pdsa';

interface PmkpDetailDrawerProps {
  item: PmkpComputedIndicator;
  month: string;
  monthLabel: string;
  user: UserProfile;
  isDark: boolean;
  onClose: () => void;
  onSaved: () => void;
  onToast: (text: string, type?: 'success' | 'error' | 'info') => void;
}

const TONE_TEXT: Record<'slate' | 'amber' | 'sky' | 'emerald' | 'rose', string> = {
  slate: 'text-[#52655A] dark:text-[#98B2A4]',
  amber: 'text-[#B45309] dark:text-[#FBBF24]',
  sky: 'text-[#0369A1] dark:text-[#38BDF8]',
  emerald: 'text-[#15803D] dark:text-[#4ADE80]',
  rose: 'text-[#B91C1C] dark:text-[#F87171]',
};

const TONE_DOT: Record<'slate' | 'amber' | 'sky' | 'emerald' | 'rose', string> = {
  slate: 'bg-[#94A3B8]',
  amber: 'bg-[#D97706]',
  sky: 'bg-[#0284C7]',
  emerald: 'bg-[#15803D]',
  rose: 'bg-[#DC2626]',
};

const PDSA_OPTIONS: Array<{ value: PmkpPdsaDecision; title: string; subtitle: string }> = [
  { value: 'BELUM', title: 'Belum Evaluasi', subtitle: 'Tahap pengumpulan data' },
  { value: 'ADOPSI', title: 'Adopsi', subtitle: 'Target tercapai & stabil; standardisasi SPO' },
  { value: 'ADAPTASI', title: 'Adaptasi', subtitle: 'Membaik sebagian; lanjut PDSA Siklus 2' },
  { value: 'ABANDON', title: 'Abandon', subtitle: 'Tidak efektif; hentikan & RCA ulang' },
];

export const PmkpDetailDrawer: React.FC<PmkpDetailDrawerProps> = ({
  item,
  month,
  monthLabel,
  user,
  isDark,
  onClose,
  onSaved,
  onToast,
}) => {
  const [activeTab, setActiveTab] = useState<DrawerTab>('input');
  const [saving, setSaving] = useState(false);

  const isIndex = item.def.unitMeasure === 'INDEX';
  const unitInfo = PMKP_UNIT_MAP.get(item.def.unitCode);
  const canVerifyKaru = ['KEPALA_UNIT', 'KA_INSTALASI', 'MOD', 'MANAJEMEN', 'SUPER_ADMIN'].includes(user.role);
  const canValidatePmkp = ['MANAJEMEN', 'SUPER_ADMIN'].includes(user.role);

  // Entry form state
  const [useManualOverride, setUseManualOverride] = useState<boolean>(
    item.def.dataMode === 'MANUAL' || Boolean(item.entry?.useManualOverride)
  );
  const [isZeroConfirmed, setIsZeroConfirmed] = useState<boolean>(Boolean(item.entry?.isZeroConfirmed));
  const [numeratorStr, setNumeratorStr] = useState<string>(
    item.entry?.numerator !== null && item.entry?.numerator !== undefined
      ? String(item.entry.numerator)
      : item.autoMetric.hasLiveSignal
        ? String(item.autoMetric.numerator)
        : ''
  );
  const [denominatorStr, setDenominatorStr] = useState<string>(
    item.entry?.denominator !== null && item.entry?.denominator !== undefined
      ? String(item.entry.denominator)
      : item.autoMetric.hasLiveSignal
        ? String(item.autoMetric.denominator)
        : ''
  );
  const [indexScoreStr, setIndexScoreStr] = useState<string>(
    item.entry?.indexScore !== null && item.entry?.indexScore !== undefined
      ? String(item.entry.indexScore)
      : item.autoMetric.indexScore !== null && item.autoMetric.indexScore !== undefined
        ? String(item.autoMetric.indexScore)
        : ''
  );
  const [evidenceNote, setEvidenceNote] = useState<string>(item.entry?.evidenceNote || '');

  // Verification / validation notes
  const [karuNote, setKaruNote] = useState<string>(item.entry?.karuNote || '');
  const [pmkpNote, setPmkpNote] = useState<string>(item.entry?.pmkpValidationNote || '');

  // PDSA form state
  const [pdsaPlan, setPdsaPlan] = useState<string>(item.entry?.pdsa?.plan || '');
  const [pdsaDo, setPdsaDo] = useState<string>(item.entry?.pdsa?.doAction || '');
  const [pdsaBaseline, setPdsaBaseline] = useState<string>(
    item.entry?.pdsa?.baselineValue !== null && item.entry?.pdsa?.baselineValue !== undefined
      ? String(item.entry.pdsa.baselineValue)
      : ''
  );
  const [pdsaPost, setPdsaPost] = useState<string>(
    item.entry?.pdsa?.postValue !== null && item.entry?.pdsa?.postValue !== undefined
      ? String(item.entry.pdsa.postValue)
      : item.achievedValue !== null
        ? String(item.achievedValue)
        : ''
  );
  const [pdsaStudy, setPdsaStudy] = useState<string>(item.entry?.pdsa?.studyAnalysis || '');
  const [pdsaDecision, setPdsaDecision] = useState<PmkpPdsaDecision>(item.entry?.pdsa?.decision || 'BELUM');
  const [pdsaActNote, setPdsaActNote] = useState<string>(item.entry?.pdsa?.actNote || '');

  // Sync local state if selected indicator or month changes
  useEffect(() => {
    setUseManualOverride(item.def.dataMode === 'MANUAL' || Boolean(item.entry?.useManualOverride));
    setIsZeroConfirmed(Boolean(item.entry?.isZeroConfirmed));
    setNumeratorStr(
      item.entry?.numerator !== null && item.entry?.numerator !== undefined
        ? String(item.entry.numerator)
        : item.autoMetric.hasLiveSignal
          ? String(item.autoMetric.numerator)
          : ''
    );
    setDenominatorStr(
      item.entry?.denominator !== null && item.entry?.denominator !== undefined
        ? String(item.entry.denominator)
        : item.autoMetric.hasLiveSignal
          ? String(item.autoMetric.denominator)
          : ''
    );
    setIndexScoreStr(
      item.entry?.indexScore !== null && item.entry?.indexScore !== undefined
        ? String(item.entry.indexScore)
        : item.autoMetric.indexScore !== null && item.autoMetric.indexScore !== undefined
          ? String(item.autoMetric.indexScore)
          : ''
    );
    setEvidenceNote(item.entry?.evidenceNote || '');
    setKaruNote(item.entry?.karuNote || '');
    setPmkpNote(item.entry?.pmkpValidationNote || '');
    setPdsaPlan(item.entry?.pdsa?.plan || '');
    setPdsaDo(item.entry?.pdsa?.doAction || '');
    setPdsaBaseline(
      item.entry?.pdsa?.baselineValue !== null && item.entry?.pdsa?.baselineValue !== undefined
        ? String(item.entry.pdsa.baselineValue)
        : ''
    );
    setPdsaPost(
      item.entry?.pdsa?.postValue !== null && item.entry?.pdsa?.postValue !== undefined
        ? String(item.entry.pdsa.postValue)
        : item.achievedValue !== null
          ? String(item.achievedValue)
          : ''
    );
    setPdsaStudy(item.entry?.pdsa?.studyAnalysis || '');
    setPdsaDecision(item.entry?.pdsa?.decision || 'BELUM');
    setPdsaActNote(item.entry?.pdsa?.actNote || '');
  }, [item]);

  // ESC closes drawer
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  // Live preview of entered value
  const previewValue = useMemo<number | null>(() => {
    if (!useManualOverride && item.def.dataMode === 'AUTO_HYBRID') {
      if (isIndex) return item.autoMetric.indexScore ?? null;
      if (item.autoMetric.hasLiveSignal && item.autoMetric.denominator > 0) {
        return Number(((item.autoMetric.numerator / item.autoMetric.denominator) * 100).toFixed(2));
      }
      return null;
    }
    if (isZeroConfirmed) return null;
    if (isIndex) {
      const val = Number(indexScoreStr);
      return indexScoreStr.trim() !== '' && Number.isFinite(val) ? Number(val.toFixed(2)) : null;
    }
    const n = Number(numeratorStr);
    const d = Number(denominatorStr);
    if (numeratorStr.trim() === '' || denominatorStr.trim() === '' || !Number.isFinite(n) || !Number.isFinite(d) || d <= 0) {
      return null;
    }
    return Number(((n / d) * 100).toFixed(2));
  }, [denominatorStr, indexScoreStr, isIndex, isZeroConfirmed, item.autoMetric, item.def.dataMode, numeratorStr, useManualOverride]);

  const previewMeetsTarget = evaluatePmkpTarget(previewValue, item.def.targetValue, item.def.targetOperator);
  const valMeta = getValidationStatusMeta(item.validationStatus);
  const pdsaMeta = getPdsaDecisionMeta(item.pdsaDecision);

  // Chart.js Run Chart
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const chartRef = useRef<Chart | null>(null);

  useEffect(() => {
    if (activeTab !== 'trend' || !canvasRef.current) return;
    if (chartRef.current) {
      chartRef.current.destroy();
      chartRef.current = null;
    }

    const labels = item.trend12Months.map((t) => t.label);
    const values = item.trend12Months.map((t) => t.value);
    const targetLine = item.trend12Months.map(() => item.def.targetValue);

    const gridColor = isDark ? 'rgba(255,255,255,0.08)' : 'rgba(15,30,23,0.08)';
    const textColor = isDark ? '#A7C0B3' : '#52655A';
    const lineColor = isDark ? '#34D399' : '#064E3B';
    const fillColor = isDark ? 'rgba(52,211,153,0.12)' : 'rgba(6,78,59,0.08)';
    const targetColor = isDark ? '#F59E0B' : '#B45309';

    const maxData = values.reduce<number>((acc, v) => (v !== null && v > acc ? v : acc), item.def.targetValue);
    const suggestedMax = item.def.targetValue <= 5 ? Math.max(10, Math.ceil(maxData + 2)) : 105;

    chartRef.current = new Chart(canvasRef.current, {
      type: 'line',
      data: {
        labels,
        datasets: [
          {
            label: isIndex ? 'Indeks Capaian' : 'Capaian (%)',
            data: values,
            borderColor: lineColor,
            backgroundColor: fillColor,
            borderWidth: 2.5,
            fill: true,
            tension: 0.25,
            spanGaps: true,
            pointRadius: 4,
            pointHoverRadius: 6,
            pointBackgroundColor: item.trend12Months.map((pt) => {
              if (pt.meetsTarget === true) return isDark ? '#34D399' : '#15803D';
              if (pt.meetsTarget === false) return isDark ? '#F87171' : '#DC2626';
              return isDark ? '#64748B' : '#94A3B8';
            }),
            pointBorderColor: isDark ? '#0B1410' : '#FFFFFF',
            pointBorderWidth: 1.5,
          },
          {
            label: `Target (${item.def.targetDisplay})`,
            data: targetLine,
            borderColor: targetColor,
            borderWidth: 1.75,
            borderDash: [6, 4],
            fill: false,
            pointRadius: 0,
            pointHoverRadius: 0,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        interaction: { mode: 'index', intersect: false },
        plugins: {
          legend: {
            position: 'top',
            align: 'end',
            labels: {
              color: textColor,
              boxWidth: 12,
              boxHeight: 2,
              font: { size: 11, weight: 'bold' },
            },
          },
          tooltip: {
            backgroundColor: isDark ? '#12221B' : '#0F1E17',
            titleColor: '#FFFFFF',
            bodyColor: '#E2ECE6',
            borderColor: isDark ? '#2A4539' : '#263B30',
            borderWidth: 1,
            padding: 10,
            callbacks: {
              label: (ctx) => {
                const v = ctx.parsed.y;
                if (v === null || v === undefined) return `${ctx.dataset.label}: Belum input`;
                return `${ctx.dataset.label}: ${isIndex ? `${v.toFixed(2)} (Indeks)` : `${v.toFixed(2)}%`}`;
              },
            },
          },
        },
        scales: {
          x: {
            grid: { display: false },
            ticks: { color: textColor, font: { size: 11 } },
          },
          y: {
            beginAtZero: true,
            suggestedMax,
            grid: { color: gridColor },
            ticks: {
              color: textColor,
              font: { size: 11 },
              callback: (v) => (isIndex ? String(v) : `${v}%`),
            },
          },
        },
      },
    });

    return () => {
      chartRef.current?.destroy();
      chartRef.current = null;
    };
  }, [activeTab, isDark, isIndex, item.def.targetDisplay, item.def.targetValue, item.trend12Months]);

  const handleSaveEntry = async (submitToKaru: boolean, resetToAuto = false) => {
    setSaving(true);
    try {
      const payload = resetToAuto
        ? { month, resetToAuto: true }
        : {
            month,
            useManualOverride: item.def.dataMode === 'MANUAL' ? true : useManualOverride,
            isZeroConfirmed,
            numerator: isIndex ? null : isZeroConfirmed ? 0 : numeratorStr.trim() === '' ? null : Number(numeratorStr),
            denominator: isIndex ? null : isZeroConfirmed ? 0 : denominatorStr.trim() === '' ? null : Number(denominatorStr),
            indexScore: isIndex && !isZeroConfirmed && indexScoreStr.trim() !== '' ? Number(indexScoreStr) : null,
            evidenceNote: evidenceNote.trim(),
            submitToKaru,
          };

      await apiFetch(`/api/pmkp/entries/${encodeURIComponent(item.def.id)}`, {
        method: 'PUT',
        body: JSON.stringify(payload),
      });

      onToast(
        resetToAuto
          ? 'Berhasil dikembalikan ke agregasi otomatis transaksi.'
          : submitToKaru
            ? 'Data diajukan ke Kepala Unit untuk verifikasi tahap 2.'
            : 'Draft capaian indikator tersimpan.',
        'success'
      );
      onSaved();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Gagal menyimpan capaian indikator.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleVerifyKaru = async (approved: boolean) => {
    setSaving(true);
    try {
      await apiFetch(`/api/pmkp/entries/${encodeURIComponent(item.def.id)}/verify-karu`, {
        method: 'POST',
        body: JSON.stringify({ month, approved, karuNote: karuNote.trim() }),
      });
      onToast(
        approved
          ? 'Verifikasi Kepala Unit selesai. Diteruskan ke Komite PMKP.'
          : 'Data dikembalikan ke PIC Unit untuk perbaikan.',
        'success'
      );
      onSaved();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Gagal memverifikasi data.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleValidatePmkp = async (decision: 'VALID' | 'VALID_DENGAN_CATATAN' | 'TIDAK_VALID') => {
    setSaving(true);
    try {
      await apiFetch(`/api/pmkp/entries/${encodeURIComponent(item.def.id)}/validate-pmkp`, {
        method: 'POST',
        body: JSON.stringify({ month, decision, pmkpValidationNote: pmkpNote.trim() }),
      });
      onToast(`Status validasi Komite PMKP ditetapkan: ${decision.replace(/_/g, ' ')}.`, 'success');
      onSaved();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Gagal memvalidasi data di tingkat PMKP.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleSavePdsa = async () => {
    setSaving(true);
    try {
      await apiFetch(`/api/pmkp/entries/${encodeURIComponent(item.def.id)}/pdsa`, {
        method: 'PUT',
        body: JSON.stringify({
          month,
          plan: pdsaPlan.trim(),
          doAction: pdsaDo.trim(),
          baselineValue: pdsaBaseline.trim() === '' ? null : Number(pdsaBaseline),
          postValue: pdsaPost.trim() === '' ? null : Number(pdsaPost),
          studyAnalysis: pdsaStudy.trim(),
          decision: pdsaDecision,
          actNote: pdsaActNote.trim(),
        }),
      });
      onToast('Evaluasi PDSA berhasil disimpan.', 'success');
      onSaved();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Gagal menyimpan evaluasi PDSA.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const pdsaDelta = useMemo<number | null>(() => {
    const b = Number(pdsaBaseline);
    const p = Number(pdsaPost);
    if (pdsaBaseline.trim() === '' || pdsaPost.trim() === '' || !Number.isFinite(b) || !Number.isFinite(p)) {
      return null;
    }
    return Number((p - b).toFixed(2));
  }, [pdsaBaseline, pdsaPost]);

  const stage1Done = Boolean(item.entry?.picSubmittedAt) || item.validationStatus !== 'BELUM_INPUT' && item.validationStatus !== 'DRAFT_UNIT';
  const stage2Done = ['MENUNGGU_PMKP', 'VALID', 'VALID_DENGAN_CATATAN'].includes(item.validationStatus);
  const stage3Done = ['VALID', 'VALID_DENGAN_CATATAN'].includes(item.validationStatus);

  const profileRows: Array<{ label: string; value: string }> = [
    { label: 'Dasar Pemikiran', value: item.def.profile.dasarPemikiran },
    { label: 'Dimensi Mutu', value: item.def.profile.dimensiMutu },
    { label: 'Tujuan', value: item.def.profile.tujuan },
    { label: 'Definisi Operasional', value: item.def.profile.definisiOperasional },
    { label: 'Jenis Indikator', value: item.def.profile.jenisIndikator },
    { label: 'Satuan Pengukuran', value: item.def.unitMeasure === 'INDEX' ? 'Indeks (Skala 0–100)' : 'Persentase (%)' },
    { label: 'Numerator (Pembilang)', value: item.def.profile.numeratorDesc },
    { label: 'Denominator (Penyebut)', value: item.def.profile.denominatorDesc },
    { label: 'Target Pencapaian', value: `${item.def.targetDisplay}${item.def.periodicity === 'SEMESTER' ? ' (Semesteran)' : ' (Bulanan)'}` },
    { label: 'Kriteria Inklusi', value: item.def.profile.kriteriaInklusi },
    { label: 'Kriteria Eksklusi', value: item.def.profile.kriteriaEksklusi },
    { label: 'Formula', value: item.def.profile.formulaText },
    { label: 'Metode Pengumpulan Data', value: item.def.profile.metodePengumpulan },
    { label: 'Sumber Data', value: item.def.profile.sumberData },
    { label: 'Instrumen Pengambilan Data', value: item.def.profile.instrumen },
    { label: 'Besar Sampel', value: item.def.profile.besarSampel },
    { label: 'Cara Pengambilan Sampel', value: item.def.profile.caraSampling },
    { label: 'Frekuensi Analisis', value: item.def.profile.frekuensiAnalisis },
    { label: 'Penanggung Jawab', value: item.def.profile.penanggungJawab },
  ];

  const tabs: Array<{ key: DrawerTab; label: string; icon: typeof ClipboardEdit }> = [
    { key: 'input', label: 'Input & Validasi', icon: ClipboardEdit },
    { key: 'trend', label: 'Run Chart 12 Bln', icon: LineChart },
    { key: 'profile', label: 'Kamus Indikator', icon: BookOpen },
    { key: 'pdsa', label: 'Evaluasi PDSA', icon: TrendingUp },
  ];

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      {/* Backdrop */}
      <button
        type="button"
        aria-label="Tutup panel detail"
        onClick={onClose}
        className="absolute inset-0 bg-[#07120E]/50 backdrop-blur-[1px]"
      />

      {/* Drawer Panel */}
      <div className="relative z-10 w-full max-w-[720px] h-full bg-[#FFFFFF] dark:bg-[#0E1813] border-l border-[#DCE5DF] dark:border-[#243B31] shadow-2xl flex flex-col">
        {/* Header */}
        <div className="px-6 py-4 border-b border-[#DCE5DF] dark:border-[#243B31] shrink-0">
          <div className="flex items-start justify-between gap-4">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] font-medium text-[#52655A] dark:text-[#98B2A4]">
                <span className="font-mono font-bold text-[#064E3B] dark:text-[#4ADE80]">{item.def.code}</span>
                <span>·</span>
                <span>{item.def.category === 'IMP_RS' ? 'IMP-RS' : item.def.category}</span>
                <span>·</span>
                <span>{unitInfo?.shortName || item.def.unitLabel}</span>
                {unitInfo?.isPmkpOnly && (
                  <>
                    <span>·</span>
                    <span className="text-[#B45309] dark:text-[#FBBF24]">Khusus PMKP</span>
                  </>
                )}
                <span>·</span>
                <span>{monthLabel}</span>
              </div>
              <h2 className="mt-1 text-[16px] font-bold leading-snug text-[#0F1E17] dark:text-white">
                {item.def.title}
              </h2>
              <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-[12px]">
                <span className="text-[#52655A] dark:text-[#98B2A4]">
                  Target: <strong className="font-mono text-[#0F1E17] dark:text-white">{item.def.targetDisplay}</strong>
                </span>
                <span className="text-[#52655A] dark:text-[#98B2A4]">
                  Capaian:{' '}
                  <strong
                    className={`font-mono ${
                      item.meetsTarget === true
                        ? 'text-[#15803D] dark:text-[#4ADE80]'
                        : item.meetsTarget === false
                          ? 'text-[#B91C1C] dark:text-[#F87171]'
                          : 'text-[#0F1E17] dark:text-white'
                    }`}
                  >
                    {formatPmkpValue(item.achievedValue, item.def.unitMeasure, item.isZeroConfirmed)}
                  </strong>
                </span>
                <span className={`inline-flex items-center gap-1.5 font-medium ${TONE_TEXT[valMeta.tone]}`}>
                  <span className={`w-1.5 h-1.5 rounded-full ${TONE_DOT[valMeta.tone]}`} />
                  {valMeta.shortLabel}
                </span>
                <span className="text-[#52655A] dark:text-[#98B2A4]">
                  PDSA: <strong className={TONE_TEXT[pdsaMeta.tone]}>{pdsaMeta.label}</strong>
                </span>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg text-[#52655A] dark:text-[#98B2A4] hover:bg-[#EDF4EF] dark:hover:bg-[#172820] transition-colors shrink-0"
              aria-label="Tutup"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Clean underline tabs */}
          <div className="mt-4 flex items-center gap-5 overflow-x-auto border-b border-transparent -mb-4">
            {tabs.map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setActiveTab(tab.key)}
                  className={`pb-3 inline-flex items-center gap-1.5 text-[12.5px] font-semibold whitespace-nowrap border-b-2 transition-colors ${
                    active
                      ? 'border-[#064E3B] dark:border-[#34D399] text-[#064E3B] dark:text-[#34D399]'
                      : 'border-transparent text-[#52655A] dark:text-[#98B2A4] hover:text-[#0F1E17] dark:hover:text-white'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-6 bg-[#F8FBF9] dark:bg-[#0B1410]">
          {/* TAB 1: INPUT & 3-STAGE VALIDATION */}
          {activeTab === 'input' && (
            <>
              {/* Source & Auto-aggregation banner */}
              <section className="rounded-xl border border-[#DCE5DF] dark:border-[#243B31] bg-white dark:bg-[#0E1813] p-4 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#EBF1ED] dark:border-[#1D3028]">
                  <div>
                    <h3 className="text-[13px] font-bold text-[#0F1E17] dark:text-white">
                      Sumber & Input Capaian ({monthLabel})
                    </h3>
                    <p className="text-[11.5px] text-[#52655A] dark:text-[#98B2A4]">
                      {item.def.dataMode === 'AUTO_HYBRID'
                        ? item.autoMetric.sourceDetail || 'Terhubung ke agregasi otomatis transaksi operasional'
                        : 'Input manual bulanan/semesteran sesuai instrumen resmi Pedoman PMKP 2025'}
                    </p>
                  </div>
                  {item.def.dataMode === 'AUTO_HYBRID' && item.autoMetric.hasLiveSignal && (
                    <span className="text-[11px] font-mono text-[#15803D] dark:text-[#4ADE80]">
                      Auto: {isIndex ? item.autoMetric.indexScore ?? '-' : `${item.autoMetric.numerator}/${item.autoMetric.denominator}`}
                    </span>
                  )}
                </div>

                {/* Toggle mode for AUTO_HYBRID indicators */}
                {item.def.dataMode === 'AUTO_HYBRID' && (
                  <div className="flex flex-wrap items-center justify-between gap-3 py-1">
                    <label className="inline-flex items-center gap-2.5 text-[12.5px] font-medium text-[#0F1E17] dark:text-white cursor-pointer">
                      <input
                        type="checkbox"
                        checked={useManualOverride}
                        onChange={(e) => setUseManualOverride(e.target.checked)}
                        className="w-4 h-4 accent-[#064E3B] rounded"
                      />
                      <span>Gunakan input / koreksi manual PMKP (override otomatis)</span>
                    </label>
                    {item.entry?.useManualOverride && (
                      <button
                        type="button"
                        disabled={saving}
                        onClick={() => handleSaveEntry(false, true)}
                        className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-[#0369A1] dark:text-[#38BDF8] hover:underline disabled:opacity-50"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        Reset ke Otomatis
                      </button>
                    )}
                  </div>
                )}

                {/* Explicit Zero / TDD Confirmation (SPO hal. 192) */}
                <label className="flex items-start gap-2.5 text-[12px] text-[#3E5247] dark:text-[#B3C8BC] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isZeroConfirmed}
                    disabled={item.def.dataMode === 'AUTO_HYBRID' && !useManualOverride}
                    onChange={(e) => setIsZeroConfirmed(e.target.checked)}
                    className="mt-0.5 w-4 h-4 accent-[#064E3B] rounded"
                  />
                  <span>
                    <strong className="text-[#0F1E17] dark:text-white">Konfirmasi Nihil / 0 Sampel (TDD)</strong> — centang
                    bila tidak ada pasien/kejadian yang memenuhi kriteria inklusi bulan ini (SPO hal. 192: formulir wajib
                    dikonfirmasi 0/TDD, tidak dibiarkan kosong).
                  </span>
                </label>

                {/* Inputs */}
                {isIndex ? (
                  <div>
                    <label className="block text-[11.5px] font-semibold text-[#52655A] dark:text-[#98B2A4] mb-1">
                      Skor Indeks Kepuasan (0–100){item.def.periodicity === 'SEMESTER' ? ' · Semesteran' : ''}
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      max="100"
                      value={isZeroConfirmed ? '' : indexScoreStr}
                      disabled={isZeroConfirmed || (item.def.dataMode === 'AUTO_HYBRID' && !useManualOverride)}
                      onChange={(e) => setIndexScoreStr(e.target.value)}
                      placeholder="Contoh: 82.45"
                      className="w-full max-w-[240px] px-3 py-2 text-[13px] font-mono rounded-lg border border-[#C9D8CE] dark:border-[#2A4438] bg-white dark:bg-[#0B1410] text-[#0F1E17] dark:text-white disabled:opacity-50"
                    />
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-[11.5px] font-semibold text-[#52655A] dark:text-[#98B2A4] mb-1">
                        Numerator (Pembilang)
                      </label>
                      <input
                        type="number"
                        min="0"
                        step="1"
                        value={isZeroConfirmed ? '0' : numeratorStr}
                        disabled={isZeroConfirmed || (item.def.dataMode === 'AUTO_HYBRID' && !useManualOverride)}
                        onChange={(e) => setNumeratorStr(e.target.value)}
                        placeholder="0"
                        className="w-full px-3 py-2 text-[13px] font-mono rounded-lg border border-[#C9D8CE] dark:border-[#2A4438] bg-white dark:bg-[#0B1410] text-[#0F1E17] dark:text-white disabled:opacity-50"
                      />
                      <p className="mt-1 text-[10.5px] text-[#6B7F73] dark:text-[#7E988B] leading-snug">
                        {item.def.profile.numeratorDesc}
                      </p>
                    </div>
                    <div>
                      <label className="block text-[11.5px] font-semibold text-[#52655A] dark:text-[#98B2A4] mb-1">
                        Denominator (Penyebut)
                      </label>
                      <input
                        type="number"
                        min="0"
                        step="1"
                        value={isZeroConfirmed ? '0' : denominatorStr}
                        disabled={isZeroConfirmed || (item.def.dataMode === 'AUTO_HYBRID' && !useManualOverride)}
                        onChange={(e) => setDenominatorStr(e.target.value)}
                        placeholder="0"
                        className="w-full px-3 py-2 text-[13px] font-mono rounded-lg border border-[#C9D8CE] dark:border-[#2A4438] bg-white dark:bg-[#0B1410] text-[#0F1E17] dark:text-white disabled:opacity-50"
                      />
                      <p className="mt-1 text-[10.5px] text-[#6B7F73] dark:text-[#7E988B] leading-snug">
                        {item.def.profile.denominatorDesc}
                      </p>
                    </div>
                  </div>
                )}

                {/* Preview calculated bar */}
                <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-[#EBF1ED] dark:border-[#1D3028] text-[12.5px]">
                  <span className="text-[#52655A] dark:text-[#98B2A4]">Pratinjau Perhitungan</span>
                  <div className="flex items-center gap-3 font-mono">
                    <strong className="text-[#0F1E17] dark:text-white">
                      {formatPmkpValue(previewValue, item.def.unitMeasure, isZeroConfirmed)}
                    </strong>
                    <span className="text-[#6B7F73] dark:text-[#7E988B]">vs {item.def.targetDisplay}</span>
                    {previewMeetsTarget === true && (
                      <span className="inline-flex items-center gap-1 font-sans font-semibold text-[#15803D] dark:text-[#4ADE80]">
                        <CheckCircle2 className="w-3.5 h-3.5" /> Tercapai
                      </span>
                    )}
                    {previewMeetsTarget === false && (
                      <span className="inline-flex items-center gap-1 font-sans font-semibold text-[#B91C1C] dark:text-[#F87171]">
                        <AlertCircle className="w-3.5 h-3.5" /> Di Bawah Target
                      </span>
                    )}
                  </div>
                </div>

                <div>
                  <label className="block text-[11.5px] font-semibold text-[#52655A] dark:text-[#98B2A4] mb-1">
                    Bukti Pendukung / Catatan Logbook
                  </label>
                  <textarea
                    rows={2}
                    value={evidenceNote}
                    onChange={(e) => setEvidenceNote(e.target.value)}
                    placeholder="Contoh: Nomor arsip sensus harian, catatan audit sampel, atau penjelasan kondisi khusus..."
                    className="w-full px-3 py-2 text-[12.5px] rounded-lg border border-[#C9D8CE] dark:border-[#2A4438] bg-white dark:bg-[#0B1410] text-[#0F1E17] dark:text-white"
                  />
                </div>

                <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => handleSaveEntry(false, false)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-[12.5px] font-semibold border border-[#C9D8CE] dark:border-[#2A4438] text-[#0F1E17] dark:text-white hover:bg-[#EDF4EF] dark:hover:bg-[#172820] disabled:opacity-50"
                  >
                    <Save className="w-3.5 h-3.5" />
                    Simpan Draft
                  </button>
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => handleSaveEntry(true, false)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-[12.5px] font-semibold bg-[#064E3B] text-white hover:bg-[#04392B] dark:bg-[#15803D] dark:hover:bg-[#166534] disabled:opacity-50"
                  >
                    <Send className="w-3.5 h-3.5" />
                    Ajukan ke Kepala Unit
                  </button>
                </div>
              </section>

              {/* 3-Stage Validation Workflow (SPO hal. 173–175) */}
              <section className="rounded-xl border border-[#DCE5DF] dark:border-[#243B31] bg-white dark:bg-[#0E1813] p-4 space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h3 className="text-[13px] font-bold text-[#0F1E17] dark:text-white">
                      Alur Validasi 3-Tahap (SPO hal. 173–175)
                    </h3>
                    <p className="text-[11.5px] text-[#52655A] dark:text-[#98B2A4]">
                      Status saat ini: <strong className={TONE_TEXT[valMeta.tone]}>{valMeta.label}</strong>
                    </p>
                  </div>
                </div>

                {/* Stepper */}
                <div className="grid grid-cols-3 gap-3 pt-1">
                  {[
                    { step: 1, title: 'Pengumpulan PIC', done: stage1Done, by: item.entry?.picSubmittedBy },
                    { step: 2, title: 'Verifikasi Karu', done: stage2Done, by: item.entry?.karuVerifiedBy },
                    { step: 3, title: 'Validasi PMKP', done: stage3Done, by: item.entry?.pmkpValidatedBy },
                  ].map((s) => (
                    <div
                      key={s.step}
                      className="pb-2 border-b-2 transition-colors"
                      style={{
                        borderColor: s.done
                          ? isDark
                            ? '#34D399'
                            : '#15803D'
                          : isDark
                            ? '#243B31'
                            : '#DCE5DF',
                      }}
                    >
                      <div className="flex items-center gap-1.5 text-[11.5px] font-bold text-[#0F1E17] dark:text-white">
                        {s.done ? (
                          <Check className="w-3.5 h-3.5 text-[#15803D] dark:text-[#4ADE80]" />
                        ) : (
                          <span className="font-mono text-[#6B7F73] dark:text-[#7E988B]">{s.step}.</span>
                        )}
                        <span>{s.title}</span>
                      </div>
                      <p className="mt-0.5 text-[10.5px] text-[#6B7F73] dark:text-[#7E988B] truncate">
                        {s.by || 'Belum selesai'}
                      </p>
                    </div>
                  ))}
                </div>

                {/* Stage 2: Kepala Unit Verification */}
                {canVerifyKaru && (
                  <div className="pt-3 border-t border-[#EBF1ED] dark:border-[#1D3028] space-y-2">
                    <label className="block text-[11.5px] font-semibold text-[#0F1E17] dark:text-white">
                      Tahap 2 · Verifikasi Kepala Ruangan / Unit
                    </label>
                    <input
                      type="text"
                      value={karuNote}
                      onChange={(e) => setKaruNote(e.target.value)}
                      placeholder="Catatan verifikasi rasionalitas angka & logbook unit..."
                      className="w-full px-3 py-1.5 text-[12.5px] rounded-lg border border-[#C9D8CE] dark:border-[#2A4438] bg-white dark:bg-[#0B1410] text-[#0F1E17] dark:text-white"
                    />
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        disabled={saving}
                        onClick={() => handleVerifyKaru(true)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[12px] font-semibold bg-[#0369A1] text-white hover:bg-[#075985] disabled:opacity-50"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Setujui & Kirim ke PMKP
                      </button>
                      <button
                        type="button"
                        disabled={saving}
                        onClick={() => handleVerifyKaru(false)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[12px] font-semibold border border-[#E5B8B8] dark:border-[#5E2828] text-[#B91C1C] dark:text-[#F87171] hover:bg-[#FEF2F2] dark:hover:bg-[#2A1515] disabled:opacity-50"
                      >
                        Kembalikan ke PIC
                      </button>
                    </div>
                  </div>
                )}

                {/* Stage 3: Komite PMKP Validation */}
                {canValidatePmkp && (
                  <div className="pt-3 border-t border-[#EBF1ED] dark:border-[#1D3028] space-y-2">
                    <label className="block text-[11.5px] font-semibold text-[#0F1E17] dark:text-white">
                      Tahap 3 · Validasi Komite PMKP
                    </label>
                    <input
                      type="text"
                      value={pmkpNote}
                      onChange={(e) => setPmkpNote(e.target.value)}
                      placeholder="Catatan audit sampel 5–10% atau crosscheck SIMRS..."
                      className="w-full px-3 py-1.5 text-[12.5px] rounded-lg border border-[#C9D8CE] dark:border-[#2A4438] bg-white dark:bg-[#0B1410] text-[#0F1E17] dark:text-white"
                    />
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        disabled={saving}
                        onClick={() => handleValidatePmkp('VALID')}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[12px] font-semibold bg-[#15803D] text-white hover:bg-[#166534] disabled:opacity-50"
                      >
                        <ShieldCheck className="w-3.5 h-3.5" />
                        Valid
                      </button>
                      <button
                        type="button"
                        disabled={saving}
                        onClick={() => handleValidatePmkp('VALID_DENGAN_CATATAN')}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[12px] font-semibold border border-[#BBD9EA] dark:border-[#214B63] text-[#0369A1] dark:text-[#38BDF8] hover:bg-[#F0F9FF] dark:hover:bg-[#122633] disabled:opacity-50"
                      >
                        Valid dgn Catatan
                      </button>
                      <button
                        type="button"
                        disabled={saving}
                        onClick={() => handleValidatePmkp('TIDAK_VALID')}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[12px] font-semibold border border-[#E5B8B8] dark:border-[#5E2828] text-[#B91C1C] dark:text-[#F87171] hover:bg-[#FEF2F2] dark:hover:bg-[#2A1515] disabled:opacity-50"
                      >
                        Tidak Valid (Revisi)
                      </button>
                    </div>
                  </div>
                )}

                {!canVerifyKaru && !canValidatePmkp && (
                  <p className="text-[11.5px] text-[#6B7F73] dark:text-[#7E988B] pt-2 border-t border-[#EBF1ED] dark:border-[#1D3028]">
                    Verifikasi Tahap 2 dilakukan oleh Kepala Unit, dan Validasi Tahap 3 oleh Komite PMKP / Manajemen.
                  </p>
                )}
              </section>
            </>
          )}

          {/* TAB 2: RUN CHART 12 BULAN */}
          {activeTab === 'trend' && (
            <section className="rounded-xl border border-[#DCE5DF] dark:border-[#243B31] bg-white dark:bg-[#0E1813] p-4 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-[13px] font-bold text-[#0F1E17] dark:text-white">
                    Run Chart 12 Bulan Terakhir
                  </h3>
                  <p className="text-[11.5px] text-[#52655A] dark:text-[#98B2A4]">
                    Perbandingan capaian bulanan terhadap garis target resmi ({item.def.targetDisplay}).
                  </p>
                </div>
                <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[#52655A] dark:text-[#98B2A4]">
                  <RefreshCw className="w-3 h-3" />
                  Titik hijau = tercapai · merah = di bawah target
                </span>
              </div>

              <div className="h-[260px] w-full">
                <canvas ref={canvasRef} />
              </div>

              <div className="overflow-x-auto border-t border-[#EBF1ED] dark:border-[#1D3028] pt-3">
                <table className="w-full text-[12px]">
                  <thead>
                    <tr className="text-left text-[#52655A] dark:text-[#98B2A4] border-b border-[#DCE5DF] dark:border-[#243B31]">
                      <th className="py-2 pr-3 font-semibold">Periode</th>
                      <th className="py-2 px-3 font-semibold text-right">Capaian</th>
                      <th className="py-2 px-3 font-semibold text-center">Target</th>
                      <th className="py-2 pl-3 font-semibold">Validasi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EEF3F0] dark:divide-[#192A22]">
                    {item.trend12Months.map((row) => {
                      const stMeta = getValidationStatusMeta(row.validationStatus);
                      return (
                        <tr key={row.month} className={row.month === month ? 'bg-[#EDF5F0] dark:bg-[#14251E]' : ''}>
                          <td className="py-2 pr-3 font-medium text-[#0F1E17] dark:text-white">
                            {row.label} <span className="text-[11px] font-mono text-[#6B7F73] dark:text-[#7E988B]">({row.month})</span>
                          </td>
                          <td className="py-2 px-3 text-right font-mono font-semibold text-[#0F1E17] dark:text-white tabular-nums">
                            {formatPmkpValue(row.value, item.def.unitMeasure)}
                          </td>
                          <td className="py-2 px-3 text-center">
                            {row.meetsTarget === true ? (
                              <span className="text-[#15803D] dark:text-[#4ADE80] font-semibold">Tercapai</span>
                            ) : row.meetsTarget === false ? (
                              <span className="text-[#B91C1C] dark:text-[#F87171] font-semibold">Belum</span>
                            ) : (
                              <span className="text-[#6B7F73] dark:text-[#7E988B]">—</span>
                            )}
                          </td>
                          <td className={`py-2 pl-3 font-medium ${TONE_TEXT[stMeta.tone]}`}>
                            {stMeta.shortLabel}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </section>
          )}

          {/* TAB 3: KAMUS / PROFIL INDIKATOR (17+ fields) */}
          {activeTab === 'profile' && (
            <section className="rounded-xl border border-[#DCE5DF] dark:border-[#243B31] bg-white dark:bg-[#0E1813] p-4">
              <h3 className="text-[13px] font-bold text-[#0F1E17] dark:text-white mb-3">
                Profil Resmi / Kamus Indikator (Pedoman PMKP 2025)
              </h3>
              <dl className="divide-y divide-[#EEF3F0] dark:divide-[#192A22]">
                {profileRows.map((row) => (
                  <div key={row.label} className="py-2.5 grid grid-cols-1 sm:grid-cols-[190px_1fr] gap-1 sm:gap-4 text-[12.5px]">
                    <dt className="font-semibold text-[#52655A] dark:text-[#98B2A4]">{row.label}</dt>
                    <dd className="text-[#0F1E17] dark:text-[#E8F1EC] leading-relaxed whitespace-pre-line">{row.value}</dd>
                  </div>
                ))}
              </dl>
            </section>
          )}

          {/* TAB 4: EVALUASI PDSA (SPO hal. 193–194) */}
          {activeTab === 'pdsa' && (
            <section className="rounded-xl border border-[#DCE5DF] dark:border-[#243B31] bg-white dark:bg-[#0E1813] p-4 space-y-4">
              <div className="pb-3 border-b border-[#EBF1ED] dark:border-[#1D3028]">
                <h3 className="text-[13px] font-bold text-[#0F1E17] dark:text-white">
                  Siklus Evaluasi Perbaikan PDSA (SPO hal. 193–194)
                </h3>
                <p className="text-[11.5px] text-[#52655A] dark:text-[#98B2A4]">
                  Bandingkan capaian awal (baseline) vs sesudah intervensi, lalu tetapkan keputusan Act: Adopsi, Adaptasi, atau Abandon.
                </p>
              </div>

              <div>
                <label className="block text-[11.5px] font-semibold text-[#52655A] dark:text-[#98B2A4] mb-1">
                  Plan — Rencana Intervensi & Target Perbaikan
                </label>
                <textarea
                  rows={2}
                  value={pdsaPlan}
                  onChange={(e) => setPdsaPlan(e.target.value)}
                  placeholder="Apa akar masalah yang akan diselesaikan dan target perbaikan?"
                  className="w-full px-3 py-2 text-[12.5px] rounded-lg border border-[#C9D8CE] dark:border-[#2A4438] bg-white dark:bg-[#0B1410] text-[#0F1E17] dark:text-white"
                />
              </div>

              <div>
                <label className="block text-[11.5px] font-semibold text-[#52655A] dark:text-[#98B2A4] mb-1">
                  Do — Pelaksanaan Uji Coba Intervensi
                </label>
                <textarea
                  rows={2}
                  value={pdsaDo}
                  onChange={(e) => setPdsaDo(e.target.value)}
                  placeholder="Tindakan perbaikan apa yang diujicobakan, kapan dimulai, dan di unit mana?"
                  className="w-full px-3 py-2 text-[12.5px] rounded-lg border border-[#C9D8CE] dark:border-[#2A4438] bg-white dark:bg-[#0B1410] text-[#0F1E17] dark:text-white"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
                <div>
                  <label className="block text-[11.5px] font-semibold text-[#52655A] dark:text-[#98B2A4] mb-1">
                    Baseline ({isIndex ? 'Indeks' : '%'})
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    value={pdsaBaseline}
                    onChange={(e) => setPdsaBaseline(e.target.value)}
                    placeholder="74.5"
                    className="w-full px-3 py-2 text-[13px] font-mono rounded-lg border border-[#C9D8CE] dark:border-[#2A4438] bg-white dark:bg-[#0B1410] text-[#0F1E17] dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-[11.5px] font-semibold text-[#52655A] dark:text-[#98B2A4] mb-1">
                    Pasca-Intervensi ({isIndex ? 'Indeks' : '%'})
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    value={pdsaPost}
                    onChange={(e) => setPdsaPost(e.target.value)}
                    placeholder="86.0"
                    className="w-full px-3 py-2 text-[13px] font-mono rounded-lg border border-[#C9D8CE] dark:border-[#2A4438] bg-white dark:bg-[#0B1410] text-[#0F1E17] dark:text-white"
                  />
                </div>
                <div className="py-2 px-3 rounded-lg border border-[#EBF1ED] dark:border-[#1D3028] text-[12px]">
                  <span className="text-[#52655A] dark:text-[#98B2A4] block text-[10.5px]">Selisih (Delta)</span>
                  <strong
                    className={`font-mono text-[14px] ${
                      pdsaDelta === null
                        ? 'text-[#6B7F73] dark:text-[#7E988B]'
                        : pdsaDelta >= 0
                          ? item.def.targetOperator === '<=' || item.def.targetOperator === '<'
                            ? 'text-[#B91C1C] dark:text-[#F87171]'
                            : 'text-[#15803D] dark:text-[#4ADE80]'
                          : item.def.targetOperator === '<=' || item.def.targetOperator === '<'
                            ? 'text-[#15803D] dark:text-[#4ADE80]'
                            : 'text-[#B91C1C] dark:text-[#F87171]'
                    }`}
                  >
                    {pdsaDelta === null ? '—' : `${pdsaDelta > 0 ? '+' : ''}${pdsaDelta}${isIndex ? '' : '%'}`}
                  </strong>
                </div>
              </div>

              <div>
                <label className="block text-[11.5px] font-semibold text-[#52655A] dark:text-[#98B2A4] mb-1">
                  Study — Analisis Dampak Perbandingan Data
                </label>
                <textarea
                  rows={2}
                  value={pdsaStudy}
                  onChange={(e) => setPdsaStudy(e.target.value)}
                  placeholder="Ringkasan hasil perbandingan baseline vs sesudah perbaikan terhadap target..."
                  className="w-full px-3 py-2 text-[12.5px] rounded-lg border border-[#C9D8CE] dark:border-[#2A4438] bg-white dark:bg-[#0B1410] text-[#0F1E17] dark:text-white"
                />
              </div>

              <div>
                <label className="block text-[11.5px] font-semibold text-[#52655A] dark:text-[#98B2A4] mb-2">
                  Act — Keputusan Tindak Lanjut
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {PDSA_OPTIONS.map((opt) => {
                    const active = pdsaDecision === opt.value;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => setPdsaDecision(opt.value)}
                        className={`text-left px-3 py-2.5 rounded-lg border transition-colors ${
                          active
                            ? 'border-[#064E3B] dark:border-[#34D399] bg-[#EDF5F0] dark:bg-[#142920]'
                            : 'border-[#DCE5DF] dark:border-[#243B31] hover:bg-[#F3F8F5] dark:hover:bg-[#15241D]'
                        }`}
                      >
                        <div className="text-[12.5px] font-bold text-[#0F1E17] dark:text-white">{opt.title}</div>
                        <div className="text-[11px] text-[#52655A] dark:text-[#98B2A4]">{opt.subtitle}</div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label className="block text-[11.5px] font-semibold text-[#52655A] dark:text-[#98B2A4] mb-1">
                  Catatan Keputusan / Revisi SPO
                </label>
                <textarea
                  rows={2}
                  value={pdsaActNote}
                  onChange={(e) => setPdsaActNote(e.target.value)}
                  placeholder="Rencana standardisasi SPO, modifikasi Siklus 2, atau penjadwalan RCA ulang..."
                  className="w-full px-3 py-2 text-[12.5px] rounded-lg border border-[#C9D8CE] dark:border-[#2A4438] bg-white dark:bg-[#0B1410] text-[#0F1E17] dark:text-white"
                />
              </div>

              <div className="flex justify-end pt-1">
                <button
                  type="button"
                  disabled={saving}
                  onClick={handleSavePdsa}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-[12.5px] font-semibold bg-[#064E3B] text-white hover:bg-[#04392B] dark:bg-[#15803D] dark:hover:bg-[#166534] disabled:opacity-50"
                >
                  <Save className="w-3.5 h-3.5" />
                  Simpan Evaluasi PDSA
                </button>
              </div>
            </section>
          )}
        </div>
      </div>
    </div>
  );
};
