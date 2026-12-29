import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Activity,
  BarChart3,
  BookOpen,
  ChevronDown,
  ChevronUp,
  ClipboardCheck,
  Database,
  FileBarChart2,
  History,
  RefreshCw,
} from 'lucide-react';
import type { UserProfile } from '../shared/types';
import {
  canDeleteIbsOperation,
  canManageIbsMaster,
  canWriteIbsOperations,
  computeIbs10QualityIndicators,
  extractIbsTargets,
  filterIbsByPeriod,
  getIbsWibToday,
  getPeriodLabelId,
  MONTH_FULL_ID,
  type IbsKamarOk,
  type IbsKendalaRtl,
  type IbsLingkunganSkpLog,
  type IbsOperation,
  type IbsPeriodMode,
  type IbsRefItem,
  type IbsReportLog,
  type IbsRoomStatus,
  type IbsSdmRecord,
  type IbsShiftSensus,
  type IbsSignatories,
  type IbsStateBundle,
  type IbsTindakanMaster,
} from '../shared/ibs';
import { apiFetch } from '../lib/api';
import { IbsDashboardPanel } from './IbsDashboardPanel';
import { IbsLiveOkPanel } from './IbsLiveOkPanel';
import { IbsHistoryPanel } from './IbsHistoryPanel';
import { IbsCompliancePanel } from './IbsCompliancePanel';
import { IbsReportPanel } from './IbsReportPanel';
import { IbsMasterPanel } from './IbsMasterPanel';

import { MODULE_SUB_TABS } from '../shared/moduleNav';
import { EmptySubTabsState, SubTabKeepAlive } from './OpenSubTabsBar';

export type IbsSubMenu = 'dashboard' | 'live_ok' | 'history' | 'compliance' | 'reports' | 'master';

interface IbsViewProps {
  user: UserProfile;
  refreshTrigger?: number;
  onOpenTvDisplay: () => void;
  externalActiveSubTab?: string | null;
  externalOpenSubTabs?: string[];
  onExternalSubTabChange?: (tab: string) => void;
}

const SUB_MENUS: Array<{ key: IbsSubMenu; label: string; icon: typeof BarChart3; guide: string }> = [
  {
    key: 'dashboard',
    label: 'Dashboard & 10 Mutu',
    icon: BarChart3,
    guide: 'Pilih periode (Bulanan / Triwulan / Tahunan) dan KSM untuk memantau 8 KPI, tren harian, 10 indikator mutu rumus Anti-Bug TDD (0 denominator = TDD), dan matriks 12 bulan.',
  },
  {
    key: 'live_ok',
    label: 'Live OK & Jadwal',
    icon: Activity,
    guide: 'Pantau status OK-1/2/3 secara real-time. Klik "Jadwal / Input Operasi" untuk memilih preset 25 tindakan ICD-10 otomatis, atau klik "Fase" untuk memperbarui WHO SSC & Aldrette.',
  },
  {
    key: 'history',
    label: 'History & 7 Rekap',
    icon: History,
    guide: 'Telusuri 7 format rekap resmi termasuk Rekap 22 Item KSM, Indeks Cito 10 SDM, dan Log Validasi INM harian (termasuk hari Valid Nihil). Gunakan tombol Ekspor CSV atau Lampiran PDF INM.',
  },
  {
    key: 'compliance',
    label: 'Shift, OK & SDM',
    icon: ClipboardCheck,
    guide: 'Tutup shift harian pada matriks 1–31 (klik sel kosong untuk Valid Nihil), catat suhu/kelembapan OK serta 6 SKP, dan perbarui beban kerja 10 SDM serta log kendala/RTL (PDSA).',
  },
  {
    key: 'reports',
    label: 'Laporan PDF & PPTX',
    icon: FileBarChart2,
    guide: 'Sesuaikan penanda tangan dan narasi PDSA di panel kiri, tinjau langsung pratinjau PDF A4 atau 12 Slide PPTX di panel kanan, lalu unduh laporan resmi.',
  },
  {
    key: 'master',
    label: 'Master Data IBS',
    icon: Database,
    guide: 'Aktifkan/nonaktifkan kamar ekspansi OK-3, kelola 25 tindakan ICD-10, daftar dokter spesialis, 10 SDM resmi IBS, cara bayar, asal pasien, cara keluar, dan alasan tunda/batal.',
  },
];

export function IbsView({
  user,
  refreshTrigger = 0,
  onOpenTvDisplay,
  externalActiveSubTab,
  externalOpenSubTabs,
  onExternalSubTabChange,
}: IbsViewProps) {
  const today = getIbsWibToday();
  const [todayY, todayM] = today.split('-').map(Number);

  const [localSubMenu, setLocalSubMenu] = useState<IbsSubMenu>('dashboard');
  const isSubTabControlled =
    externalOpenSubTabs !== undefined && onExternalSubTabChange !== undefined;
  const subMenu = (
    isSubTabControlled ? (externalActiveSubTab ?? null) : localSubMenu
  ) as IbsSubMenu | null;
  const openTabs = isSubTabControlled ? externalOpenSubTabs : [localSubMenu];
  const setSubMenu = (next: IbsSubMenu) => {
    if (isSubTabControlled) onExternalSubTabChange(next);
    else setLocalSubMenu(next);
  };
  const [showGuide, setShowGuide] = useState(false);

  const [periodMode, setPeriodMode] = useState<IbsPeriodMode>('BULANAN');
  const [tahun, setTahun] = useState<number>(todayY || 2026);
  const [bulan, setBulan] = useState<number>(todayM || 12);
  const [triwulan, setTriwulan] = useState<number>(Math.ceil((todayM || 12) / 3));
  const [ksmFilter, setKsmFilter] = useState<string>('ALL');

  const [data, setData] = useState<(IbsStateBundle & { storageMode?: string }) | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [toast, setToast] = useState('');

  const canWrite = canWriteIbsOperations(user);
  const canDelete = canDeleteIbsOperation(user);
  const canManage = canManageIbsMaster(user);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast((cur) => (cur === msg ? '' : cur)), 3000);
  };

  const loadBootstrap = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await apiFetch<IbsStateBundle & { storageMode?: string }>('/api/ibs/bootstrap');
      setData(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memuat data modul IBS.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadBootstrap();
  }, [loadBootstrap, refreshTrigger]);

  const targets = useMemo(() => extractIbsTargets(data?.referensi || []), [data?.referensi]);
  const ksmOptions = useMemo(() => (data?.referensi || []).filter((r) => r.kategori === 'KSM'), [data?.referensi]);
  const periodeLabel = getPeriodLabelId(periodMode, tahun, bulan, triwulan);

  const filteredOps = useMemo(() => {
    const list = filterIbsByPeriod(data?.operations || [], periodMode, tahun, bulan, triwulan);
    if (ksmFilter === 'ALL') return list;
    return list.filter((o) => o.ksmSmf === ksmFilter);
  }, [data?.operations, periodMode, tahun, bulan, triwulan, ksmFilter]);

  const yearOps = useMemo(() => {
    const list = (data?.operations || []).filter((o) => o.tahun === tahun);
    if (ksmFilter === 'ALL') return list;
    return list.filter((o) => o.ksmSmf === ksmFilter);
  }, [data?.operations, tahun, ksmFilter]);

  const periodShifts = useMemo(
    () => filterIbsByPeriod(data?.shiftSensus || [], periodMode, tahun, bulan, triwulan),
    [data?.shiftSensus, periodMode, tahun, bulan, triwulan]
  );

  const periodEnv = useMemo(
    () => filterIbsByPeriod(data?.lingkunganLogs || [], periodMode, tahun, bulan, triwulan),
    [data?.lingkunganLogs, periodMode, tahun, bulan, triwulan]
  );

  const indicators = useMemo(
    () => computeIbs10QualityIndicators(data?.operations || [], targets, periodMode, tahun, bulan, triwulan, ksmFilter),
    [data?.operations, targets, periodMode, tahun, bulan, triwulan, ksmFilter]
  );

  const activeMeta = SUB_MENUS.find((s) => s.key === subMenu)!;

  // Mutation handlers
  const handleSaveOperation = async (op: IbsOperation, isEdit: boolean) => {
    if (isEdit) {
      await apiFetch(`/api/ibs/operations/${encodeURIComponent(op.idOperasi)}`, {
        method: 'PUT',
        body: JSON.stringify(op),
      });
      showToast('Data operasi berhasil diperbarui.');
    } else {
      await apiFetch('/api/ibs/operations', { method: 'POST', body: JSON.stringify(op) });
      showToast('Jadwal operasi baru tersimpan.');
    }
    await loadBootstrap();
  };

  const handleQuickPhase = async (idOperasi: string, patch: Partial<IbsOperation>) => {
    await apiFetch(`/api/ibs/operations/${encodeURIComponent(idOperasi)}/phase`, {
      method: 'POST',
      body: JSON.stringify(patch),
    });
    showToast('Fase klinis & WHO SSC diperbarui.');
    await loadBootstrap();
  };

  const handleDeleteOperation = async (idOperasi: string) => {
    await apiFetch(`/api/ibs/operations/${encodeURIComponent(idOperasi)}`, { method: 'DELETE' });
    showToast('Data operasi dihapus.');
    await loadBootstrap();
  };

  const handleUpdateRoomStatus = async (kodeOk: string, statusSaatIni: IbsRoomStatus) => {
    await apiFetch(`/api/ibs/rooms/${encodeURIComponent(kodeOk)}`, {
      method: 'PATCH',
      body: JSON.stringify({ statusSaatIni }),
    });
    showToast(`Status ${kodeOk} diubah ke ${statusSaatIni}.`);
    await loadBootstrap();
  };

  const handleToggleRoomAktif = async (kodeOk: string, aktif: boolean) => {
    await apiFetch(`/api/ibs/rooms/${encodeURIComponent(kodeOk)}`, {
      method: 'PATCH',
      body: JSON.stringify({ aktif }),
    });
    showToast(`${kodeOk} sekarang ${aktif ? 'Aktif' : 'Non-Aktif'}.`);
    await loadBootstrap();
  };

  const handleAddRoom = async (room: IbsKamarOk) => {
    await apiFetch('/api/ibs/rooms', { method: 'POST', body: JSON.stringify(room) });
    showToast(`Kamar ${room.kodeOk} ditambahkan.`);
    await loadBootstrap();
  };

  const handleDeleteRoom = async (kodeOk: string) => {
    await apiFetch(`/api/ibs/rooms/${encodeURIComponent(kodeOk)}`, { method: 'DELETE' });
    showToast(`Kamar ${kodeOk} dihapus.`);
    await loadBootstrap();
  };

  const handleSaveShift = async (entry: IbsShiftSensus) => {
    await apiFetch('/api/ibs/shifts', { method: 'POST', body: JSON.stringify(entry) });
    showToast(`Shift ${entry.tanggal} (${entry.statusKonfirmasi}) tersimpan.`);
    await loadBootstrap();
  };

  const handleSaveLingkungan = async (entry: IbsLingkunganSkpLog) => {
    await apiFetch('/api/ibs/lingkungan', { method: 'POST', body: JSON.stringify(entry) });
    showToast('Log lingkungan OK & 6 SKP tersimpan.');
    await loadBootstrap();
  };

  const handleSaveSdm = async (entry: IbsSdmRecord) => {
    await apiFetch('/api/ibs/sdm', { method: 'POST', body: JSON.stringify(entry) });
    showToast('Rekap SDM diperbarui.');
    await loadBootstrap();
  };

  const handleSaveRtl = async (entry: IbsKendalaRtl) => {
    await apiFetch('/api/ibs/rtl', { method: 'POST', body: JSON.stringify(entry) });
    showToast('Log permasalahan & RTL tersimpan.');
    await loadBootstrap();
  };

  const handleDeleteRtl = async (id: string) => {
    await apiFetch(`/api/ibs/rtl/${encodeURIComponent(id)}`, { method: 'DELETE' });
    showToast('Log RTL dihapus.');
    await loadBootstrap();
  };

  const handleSaveTindakan = async (item: IbsTindakanMaster) => {
    await apiFetch('/api/ibs/master/tindakan', { method: 'POST', body: JSON.stringify(item) });
    showToast('Master tindakan ICD-10 tersimpan.');
    await loadBootstrap();
  };

  const handleDeleteTindakan = async (kode: string) => {
    await apiFetch(`/api/ibs/master/tindakan/${encodeURIComponent(kode)}`, { method: 'DELETE' });
    showToast('Master tindakan dihapus.');
    await loadBootstrap();
  };

  const handleSaveReferensi = async (item: IbsRefItem) => {
    await apiFetch('/api/ibs/master/referensi', { method: 'POST', body: JSON.stringify(item) });
    showToast('Data referensi tersimpan.');
    await loadBootstrap();
  };

  const handleDeleteReferensi = async (id: string) => {
    await apiFetch(`/api/ibs/master/referensi/${encodeURIComponent(id)}`, { method: 'DELETE' });
    showToast('Data referensi dihapus.');
    await loadBootstrap();
  };

  const handleSaveSignatories = async (sig: IbsSignatories) => {
    await apiFetch('/api/ibs/signatories', { method: 'PUT', body: JSON.stringify(sig) });
    showToast('Penanda tangan & narasi PDSA tersimpan.');
    await loadBootstrap();
  };

  const handleLogReport = async (jenis: IbsReportLog['jenis'], catatan: string) => {
    try {
      await apiFetch('/api/ibs/reports/log', {
        method: 'POST',
        body: JSON.stringify({ jenis, periodeLabel, catatan }),
      });
      await loadBootstrap();
    } catch {
      // non-blocking log
    }
  };

  return (
    <div className="space-y-5">
      {/* Header & Global Period/KSM Controls */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-extrabold tracking-tight text-[#0F1E17] dark:text-white">
            Instalasi Bedah Sentral (SIM-IBS)
          </h2>
          <p className="text-xs text-[#55695E] dark:text-[#9BB2A5] mt-0.5">
            {periodeLabel} · RSUD Rengasdengklok · {data?.kamarOk.filter((r) => r.aktif).length ?? 2} Kamar OK Aktif
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={periodMode}
            onChange={(e) => setPeriodMode(e.target.value as IbsPeriodMode)}
            className="rounded-lg border border-[#DCE7DF] dark:border-[#1E3129] bg-white dark:bg-[#111D18] px-2.5 py-2 text-xs font-semibold text-[#0F1E17] dark:text-white cursor-pointer"
          >
            <option value="BULANAN">Bulanan</option>
            <option value="TRIWULAN">Triwulan</option>
            <option value="TAHUNAN">Tahunan</option>
          </select>

          {periodMode === 'BULANAN' && (
            <select
              value={bulan}
              onChange={(e) => setBulan(Number(e.target.value))}
              className="rounded-lg border border-[#DCE7DF] dark:border-[#1E3129] bg-white dark:bg-[#111D18] px-2.5 py-2 text-xs font-semibold text-[#0F1E17] dark:text-white cursor-pointer"
            >
              {MONTH_FULL_ID.map((m, i) => (
                <option key={m} value={i + 1}>{m}</option>
              ))}
            </select>
          )}

          {periodMode === 'TRIWULAN' && (
            <select
              value={triwulan}
              onChange={(e) => setTriwulan(Number(e.target.value))}
              className="rounded-lg border border-[#DCE7DF] dark:border-[#1E3129] bg-white dark:bg-[#111D18] px-2.5 py-2 text-xs font-semibold text-[#0F1E17] dark:text-white cursor-pointer"
            >
              <option value={1}>Triwulan 1</option>
              <option value={2}>Triwulan 2</option>
              <option value={3}>Triwulan 3</option>
              <option value={4}>Triwulan 4</option>
            </select>
          )}

          <select
            value={tahun}
            onChange={(e) => setTahun(Number(e.target.value))}
            className="rounded-lg border border-[#DCE7DF] dark:border-[#1E3129] bg-white dark:bg-[#111D18] px-2.5 py-2 text-xs font-mono font-semibold text-[#0F1E17] dark:text-white cursor-pointer"
          >
            {[todayY - 1, todayY, todayY + 1].map((y) => (
              <option key={y} value={y}>{y}</option>
            ))}
          </select>

          <select
            value={ksmFilter}
            onChange={(e) => setKsmFilter(e.target.value)}
            className="rounded-lg border border-[#DCE7DF] dark:border-[#1E3129] bg-white dark:bg-[#111D18] px-2.5 py-2 text-xs font-semibold text-[#0F1E17] dark:text-white cursor-pointer"
          >
            <option value="ALL">Semua KSM</option>
            {ksmOptions.map((k) => (
              <option key={k.id} value={k.nilai}>{k.nilai}</option>
            ))}
          </select>

          <button
            type="button"
            onClick={loadBootstrap}
            className="p-2 rounded-lg border border-[#DCE7DF] dark:border-[#1E3129] bg-white dark:bg-[#111D18] text-[#0F1E17] dark:text-white hover:bg-[#F0F6F2] dark:hover:bg-[#172820] cursor-pointer"
            title="Muat ulang data IBS"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {/* Sub-Menu Navigation */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#DCE7DF] dark:border-[#1E3129]">
        {!isSubTabControlled ? (
          <div className="flex flex-wrap items-center gap-1.5">
            {SUB_MENUS.map((m) => {
              const Icon = m.icon;
              const active = subMenu === m.key;
              return (
                <button
                  key={m.key}
                  type="button"
                  onClick={() => setSubMenu(m.key)}
                  className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                    active
                      ? 'bg-[#064E3B] text-white dark:bg-[#15803D]'
                      : 'bg-white dark:bg-[#111D18] text-[#55695E] dark:text-[#9BB2A5] border border-[#DCE7DF] dark:border-[#1E3129] hover:text-[#0F1E17] dark:hover:text-white'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  {m.label}
                </button>
              );
            })}
          </div>
        ) : (
          <span className="text-xs font-semibold text-[#55695E] dark:text-[#9BB2A5]">
            Instalasi Bedah Sentral (IBS)
          </span>
        )}
        <button
          type="button"
          onClick={() => setShowGuide((g) => !g)}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-[#15803D] dark:text-[#34D399] hover:bg-[#E8F5EC] dark:hover:bg-[#172820] whitespace-nowrap shrink-0 cursor-pointer"
        >
          <BookOpen className="w-3.5 h-3.5" />
          Panduan
          {showGuide ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
        </button>
      </div>

      {/* Collapsible Guide Banner */}
      {showGuide && subMenu && (
        <div className="rounded-xl bg-[#ECF4EF] dark:bg-[#13231C] border border-[#DCE7DF] dark:border-[#1E3129] px-4 py-3 text-xs text-[#0F1E17] dark:text-emerald-100">
          <strong>Panduan {activeMeta.label}:</strong> {activeMeta.guide}
        </div>
      )}

      {/* Toast & Error */}
      {toast && (
        <div className="rounded-xl bg-[#E8F5EC] dark:bg-emerald-950/60 border border-[#BCE3C8] dark:border-emerald-900 px-4 py-2.5 text-xs font-semibold text-[#15803D] dark:text-[#34D399]">
          {toast}
        </div>
      )}
      {error && (
        <div className="rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-900 px-4 py-3 text-xs text-rose-700 dark:text-rose-300">
          {error}
        </div>
      )}

      {loading && !data ? (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="h-24 rounded-2xl bg-[#EDF3EE] dark:bg-[#14231C] animate-pulse" />
          ))}
        </div>
      ) : data ? (
        <>
          {isSubTabControlled && openTabs.length === 0 && (
            <EmptySubTabsState
              moduleName="Kamar Operasi (IBS)"
              tabs={MODULE_SUB_TABS.ibs}
              onOpen={(k) => setSubMenu(k as IbsSubMenu)}
            />
          )}
          <SubTabKeepAlive tabKey="dashboard" activeKey={subMenu} openKeys={openTabs}>
            <IbsDashboardPanel
              tahun={tahun}
              periodeLabel={periodeLabel}
              periodOps={filteredOps}
              yearOps={yearOps}
              indicators={indicators}
              shiftSensus={periodShifts}
              lingkunganLogs={periodEnv}
            />
          </SubTabKeepAlive>
          <SubTabKeepAlive tabKey="live_ok" activeKey={subMenu} openKeys={openTabs}>
            <IbsLiveOkPanel
              kamarOk={data.kamarOk}
              operations={data.operations}
              tindakan={data.tindakan}
              referensi={data.referensi}
              targets={targets}
              canWrite={canWrite}
              canDelete={canDelete}
              onOpenTvDisplay={onOpenTvDisplay}
              onSaveOperation={handleSaveOperation}
              onQuickPhase={handleQuickPhase}
              onDeleteOperation={handleDeleteOperation}
              onUpdateRoomStatus={handleUpdateRoomStatus}
            />
          </SubTabKeepAlive>
          <SubTabKeepAlive tabKey="history" activeKey={subMenu} openKeys={openTabs}>
            <IbsHistoryPanel
              periodeLabel={periodeLabel}
              tahun={tahun}
              bulan={bulan}
              periodOps={filteredOps}
              referensi={data.referensi}
              targets={targets}
              signatories={data.signatories}
              onLogReport={handleLogReport}
            />
          </SubTabKeepAlive>
          <SubTabKeepAlive tabKey="compliance" activeKey={subMenu} openKeys={openTabs}>
            <IbsCompliancePanel
              tahun={tahun}
              bulan={bulan}
              kamarOk={data.kamarOk}
              shiftSensus={data.shiftSensus}
              lingkunganLogs={data.lingkunganLogs}
              sdmRecords={data.sdmRecords}
              kendalaRtl={data.kendalaRtl}
              targets={targets}
              canWrite={canWrite}
              onSaveShift={handleSaveShift}
              onSaveLingkungan={handleSaveLingkungan}
              onSaveSdm={handleSaveSdm}
              onSaveRtl={handleSaveRtl}
              onDeleteRtl={handleDeleteRtl}
            />
          </SubTabKeepAlive>
          <SubTabKeepAlive tabKey="reports" activeKey={subMenu} openKeys={openTabs}>
            <IbsReportPanel
              exportCtx={{
                periodeLabel,
                tahun,
                ksmLabel: ksmFilter === 'ALL' ? 'Semua KSM' : ksmFilter,
                periodOps: filteredOps,
                yearOps,
                indicators,
                shiftSensus: periodShifts,
                lingkunganLogs: periodEnv,
                sdmRecords: data.sdmRecords.filter((r) => r.tahun === tahun && (periodMode === 'TAHUNAN' || r.periodeBulan === bulan)),
                kendalaRtl: data.kendalaRtl.filter((r) => r.tahun === tahun && (periodMode === 'TAHUNAN' || r.periodeBulan === bulan)),
                signatories: data.signatories,
              }}
              reportLogs={data.reportLogs}
              onSaveSignatories={handleSaveSignatories}
              onLogReport={handleLogReport}
            />
          </SubTabKeepAlive>
          <SubTabKeepAlive tabKey="master" activeKey={subMenu} openKeys={openTabs}>
            <IbsMasterPanel
              kamarOk={data.kamarOk}
              tindakan={data.tindakan}
              referensi={data.referensi}
              canManage={canManage}
              onToggleRoomAktif={handleToggleRoomAktif}
              onAddRoom={handleAddRoom}
              onDeleteRoom={handleDeleteRoom}
              onSaveTindakan={handleSaveTindakan}
              onDeleteTindakan={handleDeleteTindakan}
              onSaveReferensi={handleSaveReferensi}
              onDeleteReferensi={handleDeleteReferensi}
            />
          </SubTabKeepAlive>
        </>
      ) : null}
    </div>
  );
}
