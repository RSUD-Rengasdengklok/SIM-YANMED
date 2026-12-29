import { useMemo, useState } from 'react';
import type {
  RanapBootstrapBundle,
  RanapZoneCode,
  UserProfile,
} from '../shared/types';
import { computeRanapAnalytics, MONTH_LABELS_ID, RANAP_ZONES } from '../shared/ranap';

import { buildRanapReportDataset } from '../shared/institutionalReport';
import { InstitutionalReportStudio } from './InstitutionalReportStudio';

interface RanapReportPanelProps {
  ranap: RanapBootstrapBundle;
  user: UserProfile;
  onToast: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

const INPUT_CLS =
  'w-full px-3 py-1.5 rounded-xl bg-[#F6FAF7] dark:bg-[#0B1410] border border-[#DCE5DF] dark:border-[#243B31] text-xs font-semibold text-[#0F1E17] dark:text-white focus:outline-none focus:border-[#15803D]';
const LABEL_CLS = 'block text-[11px] font-semibold text-[#55695E] dark:text-[#9BB2A5] mb-1';

export function RanapReportPanel({ ranap, user, onToast }: RanapReportPanelProps) {
  const now = new Date();
  const [zoneScope, setZoneScope] = useState<RanapZoneCode | 'ALL'>('ALL');
  const [periodType, setPeriodType] = useState<'Bulanan' | 'Triwulan' | 'Tahunan'>('Tahunan');
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth() + 1);
  const [quarter, setQuarter] = useState<'Q1' | 'Q2' | 'Q3' | 'Q4'>('Q4');

  const analytics = useMemo(
    () =>
      computeRanapAnalytics(
        ranap.beds,
        ranap.episodes,
        ranap.qualityLogs,
        ranap.settings,
        zoneScope,
        periodType,
        year,
        month,
        quarter,
        ranap.bayiRawatGabung || [],
        ranap.census || [],
        ranap.references
      ),
    [
      ranap.beds,
      ranap.episodes,
      ranap.qualityLogs,
      ranap.settings,
      ranap.bayiRawatGabung,
      ranap.census,
      ranap.references,
      zoneScope,
      periodType,
      year,
      month,
      quarter,
    ]
  );

  const dataset = useMemo(
    () => buildRanapReportDataset(ranap, analytics, zoneScope, periodType, year, month, quarter, user),
    [ranap, analytics, zoneScope, periodType, year, month, quarter, user]
  );

  const filterSlot = (
    <div className="space-y-3">
      <div>
        <h3 className="text-sm font-bold text-[#0F1E17] dark:text-white">Parameter Laporan Rawat Inap</h3>
        <p className="text-[11px] text-[#55695E] dark:text-[#9BB2A5]">
          5 Zona ({ranap.beds.length} Bed) · Barber-Johnson, 10 Indikator Mutu &amp; Bayi Rawat Gabung (Non-BOR)
        </p>
      </div>

      <div className="space-y-2.5">
        <div>
          <label className={LABEL_CLS}>Cakupan Zona</label>
          <select
            value={zoneScope}
            onChange={(e) => setZoneScope(e.target.value as RanapZoneCode | 'ALL')}
            className={INPUT_CLS}
          >
            <option value="ALL">Semua 5 Zona ({ranap.beds.length} Bed)</option>
            {RANAP_ZONES.map((z) => (
              <option key={z.kode} value={z.kode}>
                {z.nama}
              </option>
            ))}
          </select>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
          <div>
            <label className={LABEL_CLS}>Periode</label>
            <select
              value={periodType}
              onChange={(e) => setPeriodType(e.target.value as 'Bulanan' | 'Triwulan' | 'Tahunan')}
              className={INPUT_CLS}
            >
              <option value="Tahunan">Tahunan</option>
              <option value="Triwulan">Triwulan</option>
              <option value="Bulanan">Bulanan</option>
            </select>
          </div>
          <div>
            <label className={LABEL_CLS}>Tahun</label>
            <input
              type="number"
              value={year}
              onChange={(e) => setYear(Number(e.target.value) || now.getFullYear())}
              className={`${INPUT_CLS} font-mono`}
            />
          </div>
          {periodType === 'Bulanan' && (
            <div>
              <label className={LABEL_CLS}>Bulan</label>
              <select value={month} onChange={(e) => setMonth(Number(e.target.value))} className={INPUT_CLS}>
                {MONTH_LABELS_ID.map((m, i) => (
                  <option key={m} value={i + 1}>
                    {m}
                  </option>
                ))}
              </select>
            </div>
          )}
          {periodType === 'Triwulan' && (
            <div>
              <label className={LABEL_CLS}>Triwulan</label>
              <select
                value={quarter}
                onChange={(e) => setQuarter(e.target.value as 'Q1' | 'Q2' | 'Q3' | 'Q4')}
                className={INPUT_CLS}
              >
                <option value="Q1">Q1 (Jan–Mar)</option>
                <option value="Q2">Q2 (Apr–Jun)</option>
                <option value="Q3">Q3 (Jul–Sep)</option>
                <option value="Q4">Q4 (Okt–Des)</option>
              </select>
            </div>
          )}
        </div>
      </div>
    </div>
  );

  return (
    <InstitutionalReportStudio
      dataset={dataset}
      filterSlot={filterSlot}
      onExportExcel={async () => {
        const { exportRanapExcel } = await import('../lib/ranapExports');
        exportRanapExcel(analytics, ranap.settings, ranap.bayiRawatGabung || []);
        onToast('Workbook Excel Rawat Inap (.xlsx) berhasil diunduh.', 'success');
      }}
      onToast={onToast}
    />
  );
}
