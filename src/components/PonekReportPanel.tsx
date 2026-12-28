import { useMemo, useState } from 'react';
import { History } from 'lucide-react';
import type { UserProfile } from '../shared/types';
import {
  buildPonekShiftMatrices,
  computePonekAnalytics,
  getPonekScopeLabel,
  getPonekWibToday,
  PONEK_MONTH_NAMES,
  type PonekPeriodeTipe,
  type PonekScopeMode,
  type PonekStateBundle,
} from '../shared/ponek';
import { buildPonekReportDataset } from '../shared/institutionalReport';
import { apiFetch } from '../lib/api';
import { InstitutionalReportStudio } from './InstitutionalReportStudio';

interface PonekReportPanelProps {
  state: PonekStateBundle;
  user: UserProfile;
  onRefresh: () => void;
  onToast: (msg: string, tone?: 'success' | 'error' | 'info') => void;
}

const INPUT_CLS =
  'w-full px-3 py-1.5 rounded-xl bg-[#F6FAF7] dark:bg-[#0B1410] border border-[#DCE5DF] dark:border-[#243B31] text-xs font-semibold text-[#0F1E17] dark:text-white focus:outline-none focus:border-[#15803D]';
const LABEL_CLS = 'block text-[11px] font-semibold text-[#55695E] dark:text-[#9BB2A5] mb-1';

const FORMAT_LABELS: Record<'PDF_A4' | 'PDF_16x9' | 'PPTX_16x9', string> = {
  PDF_A4: 'PDF A4 Resmi',
  PDF_16x9: 'Presentasi PDF 16:9',
  PPTX_16x9: 'Presentasi PPTX 16:9',
};

export function PonekReportPanel({ state, user, onRefresh, onToast }: PonekReportPanelProps) {
  const today = getPonekWibToday();
  const [cakupan, setCakupan] = useState<PonekScopeMode>('GABUNGAN');
  const [tipePeriode, setTipePeriode] = useState<PonekPeriodeTipe>('BULANAN');
  const [tahun, setTahun] = useState(Number(today.slice(0, 4)));
  const [bulan, setBulan] = useState(Number(today.slice(5, 7)));
  const [triwulan, setTriwulan] = useState<'Q1' | 'Q2' | 'Q3' | 'Q4'>(
    `Q${Math.min(4, Math.max(1, Math.ceil(Number(today.slice(5, 7)) / 3)))}` as 'Q1' | 'Q2' | 'Q3' | 'Q4'
  );

  const analytics = useMemo(
    () => computePonekAnalytics(state, { cakupan, tipePeriode, tahun, bulan, triwulan }),
    [state, cakupan, tipePeriode, tahun, bulan, triwulan]
  );

  const shiftMatrices = useMemo(
    () => buildPonekShiftMatrices(state, tahun, bulan),
    [state, tahun, bulan]
  );

  const dataset = useMemo(
    () => buildPonekReportDataset(state, analytics, shiftMatrices, user),
    [state, analytics, shiftMatrices, user]
  );

  const exportHistory = useMemo(
    () =>
      state.sdmKendala
        .filter((r) => r.tipeRecord === 'LAPORAN')
        .sort((a, b) => b.timestamp.localeCompare(a.timestamp))
        .slice(0, 15),
    [state.sdmKendala]
  );

  const handleLogExport = async (format: 'PDF_A4' | 'PDF_16x9' | 'PPTX_16x9') => {
    const scopeLabel = getPonekScopeLabel(cakupan);
    const s = analytics.summary;
    try {
      await apiFetch('/api/ponek/sdm-kendala', {
        method: 'POST',
        body: JSON.stringify({
          tipeRecord: 'LAPORAN',
          periodeBulan: `${tahun}-${String(bulan).padStart(2, '0')}`,
          tahun,
          subUnit: cakupan,
          judulAtauNama: `Ekspor ${FORMAT_LABELS[format]} · ${scopeLabel}`,
          kategoriAtauJabatan: format,
          nilaiAngka1: s.totalPonek,
          nilaiAngka2: s.totalPersalinan,
          detailDeskripsi: `Periode ${analytics.meta.labelPeriode} · PONEK ${s.totalPonek} · Transfer VK ${s.totalTransferVk} · Persalinan ${s.totalPersalinan} · Bebas PII`,
          rencanaTindakLanjut: FORMAT_LABELS[format],
          statusRtl: 'Selesai',
        }),
      });
      onRefresh();
    } catch {
      // Berkas sudah berhasil diunduh; abaikan bila pencatatan riwayat gagal sementara
    }
  };

  const isVk = cakupan === 'VK_BERSALIN';

  const filterSlot = (
    <div className="space-y-3">
      <div>
        <h3 className="text-sm font-bold text-[#0F1E17] dark:text-white">
          Parameter Laporan PONEK &amp; VK
        </h3>
        <p className="text-[11px] text-[#55695E] dark:text-[#9BB2A5]">
          3 mode cakupan · Bebas PII (tanpa nama/RM/NIK) · Sinkron dua arah dengan Zona PONEK IGD
          {isVk ? (
            <span className="ml-1.5 font-semibold text-blue-700 dark:text-blue-400">
              · Fokus Kamar Bersalin (VK)
            </span>
          ) : null}
        </p>
      </div>

      <div className="space-y-2.5">
        <div>
          <label className={LABEL_CLS}>Mode Cakupan</label>
          <select
            value={cakupan}
            onChange={(e) => setCakupan(e.target.value as PonekScopeMode)}
            className={`${INPUT_CLS} ${isVk ? 'focus:border-blue-600' : ''}`}
          >
            <option value="GABUNGAN">Gabungan (PONEK + VK)</option>
            <option value="IGD_PONEK">IGD Kebidanan / PONEK saja</option>
            <option value="VK_BERSALIN">Kamar Bersalin (VK) saja</option>
          </select>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
          <div>
            <label className={LABEL_CLS}>Periode</label>
            <select
              value={tipePeriode}
              onChange={(e) => setTipePeriode(e.target.value as PonekPeriodeTipe)}
              className={INPUT_CLS}
            >
              <option value="BULANAN">Bulanan</option>
              <option value="TRIWULAN">Triwulanan</option>
              <option value="TAHUNAN">Tahunan</option>
            </select>
          </div>

          <div>
            <label className={LABEL_CLS}>Tahun</label>
            <input
              type="number"
              value={tahun}
              onChange={(e) => setTahun(Number(e.target.value) || Number(today.slice(0, 4)))}
              className={`${INPUT_CLS} font-mono tabular-nums`}
            />
          </div>

          {tipePeriode === 'BULANAN' && (
            <div>
              <label className={LABEL_CLS}>Bulan</label>
              <select
                value={bulan}
                onChange={(e) => setBulan(Number(e.target.value))}
                className={INPUT_CLS}
              >
                {PONEK_MONTH_NAMES.map((m, i) => (
                  <option key={m} value={i + 1}>
                    {m}
                  </option>
                ))}
              </select>
            </div>
          )}

          {tipePeriode === 'TRIWULAN' && (
            <div>
              <label className={LABEL_CLS}>Triwulan</label>
              <select
                value={triwulan}
                onChange={(e) => setTriwulan(e.target.value as 'Q1' | 'Q2' | 'Q3' | 'Q4')}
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

  const exportHistoryFooter = (
    <div className="rounded-2xl bg-white dark:bg-[#111D18] border border-[#DCE5DF] dark:border-[#243B31] p-4 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <h4 className="inline-flex items-center gap-1.5 text-xs font-bold text-[#0F1E17] dark:text-white">
          <History className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400" />
          Riwayat Ekspor Laporan Resmi PONEK &amp; VK
        </h4>
        <span className="text-[11px] font-mono tabular-nums text-[#55695E] dark:text-[#9BB2A5]">
          {exportHistory.length} catatan
        </span>
      </div>

      {exportHistory.length === 0 ? (
        <p className="py-4 text-center text-xs text-[#55695E] dark:text-[#9BB2A5]">
          Belum ada riwayat ekspor laporan. Setiap unduhan PDF A4, PDF 16:9, atau PPTX 16:9 akan tercatat otomatis di sini.
        </p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-[11px]">
            <thead>
              <tr className="border-b border-[#DCE5DF] dark:border-[#243B31] text-[#55695E] dark:text-[#9BB2A5]">
                <th className="py-2 pr-3 font-semibold">Waktu</th>
                <th className="py-2 pr-3 font-semibold">Format &amp; Cakupan</th>
                <th className="py-2 pr-3 font-semibold">Ringkasan Periode</th>
                <th className="py-2 font-semibold">Petugas</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EEF3F0] dark:divide-[#1B2D25]">
              {exportHistory.map((row) => (
                <tr key={row.idRecord} className="text-[#0F1E17] dark:text-emerald-50/90">
                  <td className="py-2 pr-3 font-mono tabular-nums whitespace-nowrap text-[#55695E] dark:text-[#9BB2A5]">
                    {row.timestamp.slice(0, 16)}
                  </td>
                  <td className="py-2 pr-3 font-semibold whitespace-nowrap">
                    {row.judulAtauNama}
                  </td>
                  <td className="py-2 pr-3 text-[#55695E] dark:text-[#9BB2A5]">
                    {row.detailDeskripsi}
                  </td>
                  <td className="py-2 whitespace-nowrap text-[#55695E] dark:text-[#9BB2A5]">
                    {row.pembuat}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );

  return (
    <InstitutionalReportStudio
      dataset={dataset}
      filterSlot={filterSlot}
      extraRightFooter={exportHistoryFooter}
      onExportCompleted={(fmt) => {
        void handleLogExport(fmt);
      }}
      onToast={onToast}
    />
  );
}
