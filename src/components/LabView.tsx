import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  BarChart3,
  ClipboardCheck,
  Database,
  FileBarChart2,
  FileSpreadsheet,
  FlaskConical,
  History,
  MonitorPlay,
  PlusCircle,
} from 'lucide-react';
import { apiFetch } from '../lib/api';
import type { UserProfile } from '../shared/types';
import {
  canManageLabMaster,
  canWriteLabOperations,
  computeLabDashboardStats,
  getLabQuarter,
  getLabWibToday,
  type LabDataSourceMode,
  type LabNuhaArchiveBundle,
  type LabPeriodMode,
  type LabStateBundle,
} from '../shared/lab';
import { LabDashboardPanel } from './LabDashboardPanel';
import { LabInputQueuePanel } from './LabInputQueuePanel';
import { LabHistoryPanel } from './LabHistoryPanel';
import { LabShiftQcPanel } from './LabShiftQcPanel';
import { LabNuhaImportPanel } from './LabNuhaImportPanel';
import { LabReportMasterPanel } from './LabReportMasterPanel';

interface LabViewProps {
  user: UserProfile;
  refreshTick: number;
  onOpenTvDisplay: () => void;
  onToast: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

type LabBootstrapResponse = LabStateBundle & {
  nuha: LabNuhaArchiveBundle;
  storageMode?: string;
};

type LabTabId = 'dashboard' | 'input' | 'tbak' | 'rekap' | 'shift' | 'nuha' | 'report' | 'master';

const TABS: Array<{ id: LabTabId; label: string; icon: typeof BarChart3 }> = [
  { id: 'dashboard', label: 'Dashboard 6 Mutu', icon: BarChart3 },
  { id: 'input', label: 'Input & Antrean', icon: PlusCircle },
  { id: 'tbak', label: 'Nilai Kritis TBAK', icon: AlertTriangle },
  { id: 'rekap', label: 'History & 5 Rekap', icon: History },
  { id: 'shift', label: 'Shift, PMI/QC & SDM', icon: ClipboardCheck },
  { id: 'nuha', label: 'Import NUHA F1/F3', icon: FileSpreadsheet },
  { id: 'report', label: 'Laporan PDF/PPTX', icon: FileBarChart2 },
  { id: 'master', label: 'Master 85+ Test', icon: Database },
];

export function LabView({ user, refreshTick, onOpenTvDisplay, onToast }: LabViewProps) {
  const today = getLabWibToday();
  const [yNow, mNow] = today.split('-').map(Number);

  const [tab, setTab] = useState<LabTabId>('dashboard');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [data, setData] = useState<LabBootstrapResponse | null>(null);

  const [sumberData, setSumberData] = useState<LabDataSourceMode>('UTILITAS');
  const [periodMode, setPeriodMode] = useState<LabPeriodMode>('BULANAN');
  const [filterYear, setFilterYear] = useState(yNow || 2026);
  const [filterMonth, setFilterMonth] = useState(mNow || 12);
  const [filterQuarter, setFilterQuarter] = useState(getLabQuarter(mNow || 12));

  const canWrite = canWriteLabOperations(user);
  const canDelete = canManageLabMaster(user);
  const canMaster = canManageLabMaster(user);

  const loadData = useCallback(async () => {
    try {
      setError('');
      const res = await apiFetch<LabBootstrapResponse>('/api/lab/bootstrap');
      setData(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memuat modul Laboratorium.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData, refreshTick]);

  const stats = useMemo(() => {
    if (!data) return null;
    return computeLabDashboardStats(
      data,
      data.nuha,
      sumberData,
      periodMode,
      filterYear,
      filterMonth,
      filterQuarter
    );
  }, [data, sumberData, periodMode, filterYear, filterMonth, filterQuarter]);

  if (loading && !data) {
    return (
      <div className="rounded-2xl border border-emerald-900/10 bg-white p-12 text-center text-sm text-slate-500 dark:border-white/10 dark:bg-[#0D1A15]">
        Memuat SIM-Laboratorium RSUD Rengasdengklok...
      </div>
    );
  }

  if (error || !data || !stats) {
    return (
      <div className="rounded-2xl border border-rose-200 bg-rose-50 p-6 text-sm text-rose-700 dark:border-rose-500/30 dark:bg-rose-950/30 dark:text-rose-200">
        {error || 'Data Laboratorium belum tersedia.'}
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Header Banner */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-[#064E3B] px-5 py-4 text-white shadow-sm">
        <div className="flex items-center gap-3.5">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-white/15">
            <FlaskConical className="h-6 w-6 text-emerald-200" />
          </div>
          <div>
            <h2 className="text-lg font-bold tracking-tight">SIM-Laboratorium Patologi Klinik</h2>
            <p className="text-xs text-emerald-100/90">
              RSUD Rengasdengklok • {data.masterTests.length} Pemeriksaan • 6 Indikator Mutu (TDD) • Arsip NUHA Terpisah
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onOpenTvDisplay}
          className="inline-flex items-center gap-2 rounded-xl bg-white/15 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-white/25"
        >
          <MonitorPlay className="h-4 w-4 text-emerald-200" />
          Layar TV Antrean Lab (Zero-PII)
        </button>
      </div>

      {/* Horizontal Sub-Menu Tabs */}
      <div className="flex flex-wrap gap-1.5 rounded-2xl border border-emerald-900/10 bg-white p-2 shadow-sm dark:border-white/10 dark:bg-[#0D1A15]">
        {TABS.map((t) => {
          const Icon = t.icon;
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold transition ${
                active
                  ? 'bg-[#064E3B] text-white shadow-sm'
                  : 'text-slate-600 hover:bg-emerald-50 hover:text-[#064E3B] dark:text-slate-300 dark:hover:bg-white/5 dark:hover:text-emerald-200'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {t.label}
            </button>
          );
        })}
      </div>

      {/* Active Sub-Menu Panel */}
      {tab === 'dashboard' && (
        <LabDashboardPanel
          stats={stats}
          sumberData={sumberData}
          onSumberChange={setSumberData}
          periodMode={periodMode}
          onPeriodModeChange={setPeriodMode}
          filterYear={filterYear}
          onYearChange={setFilterYear}
          filterMonth={filterMonth}
          onMonthChange={setFilterMonth}
          filterQuarter={filterQuarter}
          onQuarterChange={setFilterQuarter}
          nuhaRowCount={data.nuha.rikjangRows.length}
        />
      )}

      {tab === 'input' && (
        <LabInputQueuePanel
          state={data}
          canWrite={canWrite}
          canDelete={canDelete}
          onRefresh={loadData}
          onToast={onToast}
        />
      )}

      {tab === 'tbak' && (
        <LabHistoryPanel
          mode="tbak"
          state={data}
          filterYear={filterYear}
          filterMonth={filterMonth}
          canWrite={canWrite}
          canDelete={canDelete}
          onRefresh={loadData}
          onToast={onToast}
        />
      )}

      {tab === 'rekap' && (
        <LabHistoryPanel
          mode="rekap"
          state={data}
          filterYear={filterYear}
          filterMonth={filterMonth}
          canWrite={canWrite}
          canDelete={canDelete}
          onRefresh={loadData}
          onToast={onToast}
        />
      )}

      {tab === 'shift' && (
        <LabShiftQcPanel
          state={data}
          canWrite={canWrite}
          onRefresh={loadData}
          onToast={onToast}
        />
      )}

      {tab === 'nuha' && (
        <LabNuhaImportPanel
          state={data}
          nuha={data.nuha}
          filterYear={filterYear}
          filterMonth={filterMonth}
          canWrite={canWrite}
          onRefresh={loadData}
          onToast={onToast}
        />
      )}

      {tab === 'report' && (
        <LabReportMasterPanel
          mode="report"
          state={data}
          stats={stats}
          canManageMaster={canMaster}
          onRefresh={loadData}
          onToast={onToast}
        />
      )}

      {tab === 'master' && (
        <LabReportMasterPanel
          mode="master"
          state={data}
          stats={stats}
          canManageMaster={canMaster}
          onRefresh={loadData}
          onToast={onToast}
        />
      )}
    </div>
  );
}
