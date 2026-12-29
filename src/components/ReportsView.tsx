import { useMemo, useState } from 'react';
import {
  AnalyticsSummary,
  AuditLogItem,
  PeriodFilter,
  ReportLogItem,
  ServiceRecord,
  UserProfile,
} from '../shared/types';
import { apiFetch } from '../lib/api';
import { formatDmy } from '../shared/dateUtils';
import { buildMainReportDataset } from '../shared/institutionalReport';
import { InstitutionalReportStudio } from './InstitutionalReportStudio';

function getPeriodLabel(filter: PeriodFilter): string {
  if (filter.periodeTipe === 'Bulanan') return `Bulan ${filter.periodeBulan}`;
  if (filter.periodeTipe === 'Triwulan') return `Triwulan ${filter.triwulan} Tahun ${filter.tahun}`;
  if (filter.periodeTipe === 'Tahunan') return `Tahun ${filter.tahun}`;
  return `${formatDmy(filter.startDate)} s.d. ${formatDmy(filter.endDate)}`;
}

interface ReportsViewProps {
  analytics: AnalyticsSummary;
  filter: PeriodFilter;
  onFilterChange: (next: PeriodFilter) => void;
  records: ServiceRecord[];
  auditLogs: AuditLogItem[];
  reportLogs: ReportLogItem[];
  user: UserProfile;
  canIncludeAudit: boolean;
  onReportLogged: (logs: ReportLogItem[]) => void;
  onToast: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

export function ReportsView({
  analytics,
  filter,
  onFilterChange,
  records,
  auditLogs,
  reportLogs,
  user,
  canIncludeAudit,
  onReportLogged,
  onToast,
}: ReportsViewProps) {
  const [aiNarrative, setAiNarrative] = useState<string[] | null>(null);
  const [aiTimestamp, setAiTimestamp] = useState('');
  const [generatingAi, setGeneratingAi] = useState(false);

  const periodLabel = getPeriodLabel(filter);

  const dataset = useMemo(
    () => buildMainReportDataset(analytics, filter, user, aiNarrative || undefined),
    [analytics, filter, user, aiNarrative]
  );

  const logExport = async (format: 'PDF' | 'PPTX' | 'EXCEL') => {
    try {
      const res = await apiFetch<{ reportLogs: ReportLogItem[] }>('/api/reports/log', {
        method: 'POST',
        body: JSON.stringify({
          format,
          unitScope: analytics.unitScope,
          periodeTipe: filter.periodeTipe,
          periodeLabel: periodLabel,
          totalPasien: analytics.kpi.totalKunjungan,
          capaianMutu: analytics.kpi.capaianSla,
          angkaReject: analytics.kpi.angkaReject,
        }),
      });
      onReportLogged(res.reportLogs);
    } catch {
      // Non-blocking after download
    }
  };

  const handleDownloadExcel = async () => {
    const { exportReportExcel } = await import('../lib/exports');
    exportReportExcel(analytics, filter, records, auditLogs, canIncludeAudit);
    await logExport('EXCEL');
    onToast(`Workbook Excel (${periodLabel}) berhasil diunduh (teranonimisasi UU PDP).`, 'success');
  };

  const handleGenerateAiNarrative = async () => {
    setGeneratingAi(true);
    try {
      const res = await apiFetch<{ points: string[]; generatedAt: string }>('/api/ai/executive-summary', {
        method: 'POST',
        body: JSON.stringify({
          unitScope: analytics.unitScope,
          filter,
          periodLabel,
        }),
      });
      setAiNarrative(res.points);
      setAiTimestamp(res.generatedAt);
      onToast('Narasi eksekutif mutu AI berhasil disusun dan diterapkan ke laporan.', 'success');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Gagal menyusun narasi AI.', 'error');
    } finally {
      setGeneratingAi(false);
    }
  };

  const filterSlot = (
    <div className="space-y-3">
      <div>
        <h3 className="text-sm font-bold text-[#0F1E17] dark:text-white">Parameter Periode Laporan</h3>
        <p className="text-[11px] text-[#55695E] dark:text-[#9BB2A5]">
          {dataset.unitName} · Data agregat teranonimisasi (patuh UU PDP)
          {aiTimestamp ? ` · AI diperbarui ${aiTimestamp}` : ''}
        </p>
      </div>
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
        <div>
          <label className="block text-[11px] font-semibold text-[#55695E] dark:text-[#9BB2A5] mb-1">
            Tipe Periode
          </label>
          <select
            value={filter.periodeTipe}
            onChange={(e) => onFilterChange({ ...filter, periodeTipe: e.target.value as PeriodFilter['periodeTipe'] })}
            className="w-full px-3 py-1.5 rounded-xl bg-[#F6FAF7] dark:bg-[#0B1410] border border-[#DCE5DF] dark:border-[#243B31] text-xs font-semibold text-[#0F1E17] dark:text-white"
          >
            <option value="Bulanan">Bulanan</option>
            <option value="Triwulan">Triwulan</option>
            <option value="Tahunan">Tahunan</option>
          </select>
        </div>

        {filter.periodeTipe === 'Bulanan' && (
          <div>
            <label className="block text-[11px] font-semibold text-[#55695E] dark:text-[#9BB2A5] mb-1">Bulan</label>
            <input
              type="month"
              value={filter.periodeBulan}
              onChange={(e) => onFilterChange({ ...filter, periodeBulan: e.target.value })}
              className="w-full px-3 py-1.5 rounded-xl bg-[#F6FAF7] dark:bg-[#0B1410] border border-[#DCE5DF] dark:border-[#243B31] text-xs font-mono text-[#0F1E17] dark:text-white"
            />
          </div>
        )}

        {filter.periodeTipe === 'Triwulan' && (
          <div>
            <label className="block text-[11px] font-semibold text-[#55695E] dark:text-[#9BB2A5] mb-1">Triwulan</label>
            <select
              value={filter.triwulan}
              onChange={(e) => onFilterChange({ ...filter, triwulan: e.target.value as PeriodFilter['triwulan'] })}
              className="w-full px-3 py-1.5 rounded-xl bg-[#F6FAF7] dark:bg-[#0B1410] border border-[#DCE5DF] dark:border-[#243B31] text-xs font-semibold text-[#0F1E17] dark:text-white"
            >
              <option value="Q1">Q1 (Jan–Mar)</option>
              <option value="Q2">Q2 (Apr–Jun)</option>
              <option value="Q3">Q3 (Jul–Sep)</option>
              <option value="Q4">Q4 (Okt–Des)</option>
            </select>
          </div>
        )}

        <div>
          <label className="block text-[11px] font-semibold text-[#55695E] dark:text-[#9BB2A5] mb-1">Tahun</label>
          <select
            value={filter.tahun}
            onChange={(e) => onFilterChange({ ...filter, tahun: Number(e.target.value) })}
            className="w-full px-3 py-1.5 rounded-xl bg-[#F6FAF7] dark:bg-[#0B1410] border border-[#DCE5DF] dark:border-[#243B31] text-xs font-mono font-semibold text-[#0F1E17] dark:text-white"
          >
            <option value={2026}>2026</option>
            <option value={2025}>2025</option>
          </select>
        </div>
      </div>
    </div>
  );

  const historyPanel = (
    <div className="bg-white dark:bg-[#111D18] border border-[#DCE5DF] dark:border-[#243B31] rounded-3xl p-5 space-y-3">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-sm font-bold text-[#0F1E17] dark:text-white">Riwayat Unduhan Laporan</h3>
          <p className="text-[11px] text-[#55695E] dark:text-[#9BB2A5]">
            Tercatat otomatis untuk keperluan audit mutu rumah sakit
          </p>
        </div>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 max-h-56 overflow-y-auto pr-1">
        {reportLogs.length === 0 ? (
          <p className="text-xs text-[#55695E] dark:text-[#9BB2A5] py-4 col-span-full text-center">
            Belum ada riwayat ekspor.
          </p>
        ) : (
          reportLogs.slice(0, 12).map((log) => (
            <div
              key={log.id}
              className="p-3 rounded-2xl bg-[#F3F6F4] dark:bg-[#0D1713] border border-[#E5EDE8] dark:border-[#1E3129]"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-[#15803D] dark:text-[#34D399] font-mono">{log.format}</span>
                <span className="text-[11px] text-[#55695E] dark:text-[#9BB2A5]">
                  {log.unitScope === 'ALL' ? 'Lintas Unit' : log.unitScope}
                </span>
              </div>
              <p className="text-xs font-medium text-[#0F1E17] dark:text-white mt-1 truncate">{log.periodeLabel}</p>
              <p className="text-[11px] text-[#55695E] dark:text-[#9BB2A5] mt-0.5 truncate">
                {log.pembuat} · {log.timestamp}
              </p>
            </div>
          ))
        )}
      </div>
    </div>
  );

  return (
    <InstitutionalReportStudio
      dataset={dataset}
      filterSlot={filterSlot}
      extraRightFooter={historyPanel}
      onExportExcel={handleDownloadExcel}
      onGenerateAiNarrative={handleGenerateAiNarrative}
      generatingAi={generatingAi}
      onExportCompleted={(fmt) => {
        void logExport(fmt === 'PPTX_16x9' ? 'PPTX' : 'PDF');
      }}
      onToast={onToast}
    />
  );
}
