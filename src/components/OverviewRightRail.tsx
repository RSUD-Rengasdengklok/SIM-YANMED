import { useMemo, useState } from 'react';
import { CheckCircle2, Plus, Search } from 'lucide-react';
import {
  AnalyticsSummary,
  ServiceRecord,
  UnitCode,
  UserProfile,
} from '../shared/types';
import { ROLE_LABELS, UNIT_MAP } from '../shared/unitsData';
import { formatPct } from '../shared/dateUtils';
import type { UnitDashboardSummary } from '../hooks/useOverviewUnitDashboards';

interface OverviewRightRailProps {
  user: UserProfile;
  analytics: AnalyticsSummary;
  records: ServiceRecord[];
  unitScope: UnitCode | 'ALL';
  unitDashboardsByCode: Map<UnitCode, UnitDashboardSummary>;
  liveTotals: { liveVolume: number; avgSlaPct: number | null };
  canCrossUnit: boolean;
  canQuickInput: boolean;
  canAccessRadiologi: boolean;
  canAccessIbs: boolean;
  canAccessLab: boolean;
  onSelectUnit: (code: UnitCode) => void;
  onOpenModule: (tab: 'rajal' | 'igd' | 'ranap' | 'ipi' | 'bdrs' | 'radiologi' | 'ibs' | 'laboratorium' | 'rm' | 'operasional') => void;
  onQuickInput: () => void;
  onOpenVerify: (rec: ServiceRecord) => void;
  onEditProfile: () => void;
}

const AVATAR_SWATCHES = [
  'bg-[#E6F5EC] text-[#15803D] dark:bg-[#163125] dark:text-[#34D399]',
  'bg-[#E6F4F1] text-[#0F766E] dark:bg-[#13332E] dark:text-[#5EEAD4]',
  'bg-[#ECFDF5] text-[#065F46] dark:bg-[#0F2E24] dark:text-[#6EE7B7]',
  'bg-[#EBF5FF] text-[#0369A1] dark:bg-[#12293F] dark:text-[#7DD3FC]',
  'bg-[#FEF7E6] text-[#B45309] dark:bg-[#332612] dark:text-[#FCD34D]',
  'bg-[#F1F5F2] text-[#334155] dark:bg-[#1B2B24] dark:text-[#CBD5E1]',
];

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'RS';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

export function OverviewRightRail({
  user,
  analytics,
  records,
  unitScope,
  unitDashboardsByCode,
  liveTotals,
  canCrossUnit,
  canQuickInput,
  canAccessRadiologi,
  canAccessIbs,
  canAccessLab,
  onSelectUnit,
  onOpenModule,
  onQuickInput,
  onOpenVerify,
  onEditProfile,
}: OverviewRightRailProps) {
  const [query, setQuery] = useState('');
  const [directoryTab, setDirectoryTab] = useState<'units' | 'queue'>('units');

  const focusedCode =
    unitScope !== 'ALL' ? unitScope : user.unitCode !== 'ALL' ? user.unitCode : null;
  const focusedLive = focusedCode ? unitDashboardsByCode.get(focusedCode) : undefined;

  const profileVolume = focusedLive
    ? focusedLive.liveVolume
    : liveTotals.liveVolume > 0
    ? liveTotals.liveVolume
    : analytics.kpi.totalKunjungan;

  const profileSlaText = focusedLive
    ? focusedLive.liveSlaPct === null
      ? 'TDD'
      : `${Math.round(focusedLive.liveSlaPct)}%`
    : liveTotals.liveVolume > 0
    ? liveTotals.avgSlaPct === null
      ? 'TDD'
      : `${Math.round(liveTotals.avgSlaPct)}%`
    : `${Math.round(analytics.kpi.capaianSla)}%`;

  const pendingQueue = useMemo(() => {
    const q = query.trim().toLowerCase();
    return records
      .filter((r) => !r.waktuEkspertise)
      .filter((r) => unitScope === 'ALL' || r.unitCode === unitScope)
      .filter(
        (r) =>
          !q ||
          r.namaPasien.toLowerCase().includes(q) ||
          r.jenisPemeriksaan.toLowerCase().includes(q) ||
          r.noRm.toLowerCase().includes(q)
      )
      .sort((a, b) => (a.prioritas === 'Kritis' ? -1 : b.prioritas === 'Kritis' ? 1 : 0));
  }, [records, unitScope, query]);

  const filteredUnits = useMemo(() => {
    const q = query.trim().toLowerCase();
    return analytics.byUnit
      .slice()
      .sort((a, b) => {
        const liveA = unitDashboardsByCode.get(a.unitCode);
        const liveB = unitDashboardsByCode.get(b.unitCode);
        const hasA = liveA ? 1 : 0;
        const hasB = liveB ? 1 : 0;
        if (hasA !== hasB) return hasB - hasA;
        const volA = liveA ? liveA.liveVolume : a.total;
        const volB = liveB ? liveB.liveVolume : b.total;
        return volB - volA;
      })
      .filter(
        (u) =>
          !q ||
          u.shortName.toLowerCase().includes(q) ||
          u.unitName.toLowerCase().includes(q) ||
          u.unitCode.toLowerCase().includes(q)
      );
  }, [analytics.byUnit, unitDashboardsByCode, query]);

  const handleUnitClick = (unitCode: UnitCode) => {
    if (unitCode === 'RJ') {
      onOpenModule('rajal');
      return;
    }
    if (unitCode === 'IGD') {
      onOpenModule('igd');
      return;
    }
    if (unitCode === 'RI') {
      onOpenModule('ranap');
      return;
    }
    if (unitCode === 'ICU') {
      onOpenModule('ipi');
      return;
    }
    if (unitCode === 'BDR') {
      onOpenModule('bdrs');
      return;
    }
    if (unitCode === 'RAD' && canAccessRadiologi) {
      onOpenModule('radiologi');
      return;
    }
    if (unitCode === 'IBS' && canAccessIbs) {
      onOpenModule('ibs');
      return;
    }
    if (unitCode === 'LAB' && canAccessLab) {
      onOpenModule('laboratorium');
      return;
    }
    if (unitCode === 'RM') {
      onOpenModule('rm');
      return;
    }
    if (canCrossUnit) {
      onSelectUnit(unitCode);
    } else {
      onOpenModule('operasional');
    }
  };

  return (
    <aside className="w-full lg:w-[300px] xl:w-[324px] shrink-0 bg-[#ECF4EF] dark:bg-[#101B16] border-t lg:border-t-0 lg:border-l border-[#D9E7DE] dark:border-[#1D3027] px-6 py-7 flex flex-col gap-7">
      {/* User Profile Card with Dynamic RSUD Emerald Initials Avatar */}
      <div className="flex flex-col items-center text-center">
        <button
          type="button"
          onClick={onEditProfile}
          title="Edit Profil Akun"
          className="group relative flex flex-col items-center cursor-pointer focus:outline-none"
        >
          <div className="w-[104px] h-[104px] rounded-[26px] bg-gradient-to-br from-[#064E3B] via-[#0F6A44] to-[#15803D] shadow-[0_14px_30px_-14px_rgba(6,78,59,0.5)] ring-4 ring-white/80 dark:ring-[#1E3329] flex items-center justify-center transition-transform duration-200 group-hover:scale-[1.03]">
            <span className="text-[32px] font-extrabold tracking-tight text-white select-none">
              {getInitials(user.namaLengkap)}
            </span>
          </div>
          <span className="-mt-3.5 relative z-10 px-3.5 py-1 rounded-full bg-white dark:bg-[#172820] text-[#15803D] dark:text-[#34D399] border border-[#DCE7DF] dark:border-[#243B31] text-[11px] font-bold shadow-[0_4px_12px_-4px_rgba(6,78,59,0.18)] whitespace-nowrap">
            {ROLE_LABELS[user.role]}
          </span>
        </button>

        <h3 className="mt-3.5 text-[16px] font-bold text-[#0F1E17] dark:text-white leading-snug">
          {user.namaLengkap}
        </h3>
        <p className="text-xs text-[#55695E] dark:text-[#9BB2A5] mt-0.5 truncate max-w-full">
          @{user.username} · {user.unitCode === 'ALL' ? 'Lintas 15 Unit' : UNIT_MAP[user.unitCode]?.shortName}
        </p>

        {/* Two-column KPI stats with vertical hairline divider */}
        <div className="w-full mt-6 pt-1 grid grid-cols-2 items-center">
          <div className="flex flex-col items-center pr-3 border-r border-[#D3E3D9] dark:border-[#21362C]">
            <span className="text-[22px] font-extrabold font-mono tabular-nums text-[#0F1E17] dark:text-white leading-none">
              {profileVolume.toLocaleString('id-ID')}
            </span>
            <span className="text-[11px] font-medium text-[#55695E] dark:text-[#9BB2A5] mt-1.5">
              {focusedLive?.unitCode === 'RI' || focusedLive?.unitCode === 'ICU'
                ? 'Bed Terisi'
                : 'Layanan Aktif'}
            </span>
          </div>
          <div className="flex flex-col items-center pl-3">
            <span className="text-[22px] font-extrabold font-mono tabular-nums text-[#15803D] dark:text-[#34D399] leading-none">
              {profileSlaText}
            </span>
            <span className="text-[11px] font-medium text-[#55695E] dark:text-[#9BB2A5] mt-1.5">
              {focusedLive?.unitCode === 'RI' || focusedLive?.unitCode === 'ICU'
                ? 'Okupansi BOR'
                : 'Capaian SLA'}
            </span>
          </div>
        </div>
      </div>

      {/* Directory List ("Unit Layanan" & "Antrean") */}
      <div className="flex-1 flex flex-col min-h-0">
        <div className="flex items-center justify-between gap-2 mb-3.5">
          <h4 className="text-[16px] font-bold text-[#0F1E17] dark:text-white">
            {directoryTab === 'units' ? 'Unit Layanan' : 'Antrean Aktif'}
          </h4>
          <div className="flex items-center gap-2.5">
            <span className="text-xs font-mono tabular-nums font-semibold text-[#55695E] dark:text-[#9BB2A5]">
              {directoryTab === 'units' ? analytics.byUnit.length : pendingQueue.length}
            </span>
            {canQuickInput && (
              <button
                type="button"
                onClick={onQuickInput}
                title="Input Data Baru"
                className="w-6 h-6 rounded-full bg-[#15803D] hover:bg-[#166534] text-white flex items-center justify-center shadow-[0_4px_12px_-3px_rgba(21,128,61,0.55)] transition-transform hover:scale-105 cursor-pointer shrink-0"
              >
                <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
              </button>
            )}
          </div>
        </div>

        {/* Rounded white pill search */}
        <div className="flex items-center gap-2 px-3.5 py-2.5 rounded-full bg-white dark:bg-[#14231C] border border-[#DCE7DF] dark:border-[#22382E] shadow-[0_4px_14px_-8px_rgba(6,78,59,0.12)] mb-3">
          <Search className="w-3.5 h-3.5 text-[#55695E] dark:text-[#9BB2A5] shrink-0" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={directoryTab === 'units' ? 'Cari unit layanan...' : 'Cari pasien / No. RM...'}
            className="w-full bg-transparent text-xs text-[#0F1E17] dark:text-white placeholder:text-[#789083] dark:placeholder:text-[#6E877A] focus:outline-none"
          />
        </div>

        {/* Clean segmented toggle */}
        <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-[#DFECE4] dark:bg-[#16261F] mb-3.5">
          <button
            type="button"
            onClick={() => setDirectoryTab('units')}
            className={`py-1.5 px-2 rounded-lg text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
              directoryTab === 'units'
                ? 'bg-white dark:bg-[#1E352B] text-[#0F1E17] dark:text-white shadow-xs'
                : 'text-[#55695E] dark:text-[#9BB2A5] hover:text-[#0F1E17] dark:hover:text-white'
            }`}
          >
            15 Unit
          </button>
          <button
            type="button"
            onClick={() => setDirectoryTab('queue')}
            className={`py-1.5 px-2 rounded-lg text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
              directoryTab === 'queue'
                ? 'bg-white dark:bg-[#1E352B] text-[#0F1E17] dark:text-white shadow-xs'
                : 'text-[#55695E] dark:text-[#9BB2A5] hover:text-[#0F1E17] dark:hover:text-white'
            }`}
          >
            Antrean ({pendingQueue.length})
          </button>
        </div>

        {/* Scrollable clean items list */}
        <div className="space-y-1.5 overflow-y-auto pr-1 max-h-[360px] lg:max-h-[420px]">
          {directoryTab === 'units' ? (
            filteredUnits.length > 0 ? (
              filteredUnits.slice(0, 15).map((u, idx) => {
                const isSelected = unitScope === u.unitCode;
                const swatch = AVATAR_SWATCHES[idx % AVATAR_SWATCHES.length];
                const live = unitDashboardsByCode.get(u.unitCode);
                const rowMetric = live
                  ? `${live.liveVolume.toLocaleString('id-ID')} ${
                      u.unitCode === 'RI' || u.unitCode === 'ICU' ? 'terisi' : 'layanan'
                    } · ${live.liveSlaPct === null ? 'TDD' : `${live.liveSlaPct.toFixed(1)}%`}`
                  : `${u.total} layanan · ${formatPct(u.capaianSla)}`;
                return (
                  <button
                    key={u.unitCode}
                    type="button"
                    onClick={() => handleUnitClick(u.unitCode)}
                    className={`w-full flex items-center gap-3 px-2.5 py-2 rounded-2xl text-left transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-white dark:bg-[#172820] shadow-xs ring-1 ring-[#C6E4D0] dark:ring-[#244A39]'
                        : 'hover:bg-white/75 dark:hover:bg-[#15241D]'
                    }`}
                  >
                    <div
                      className={`w-10 h-10 rounded-full flex items-center justify-center text-[11px] font-extrabold font-mono shrink-0 ring-2 ring-white dark:ring-[#101B16] ${swatch}`}
                    >
                      {u.unitCode.slice(0, 3)}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <p className="text-[13px] font-bold text-[#0F1E17] dark:text-white truncate">
                          {u.shortName}
                        </p>
                        {live && (
                          <span
                            title="Modul terintegrasi live"
                            className="w-1.5 h-1.5 rounded-full bg-[#10B981] shrink-0"
                          />
                        )}
                      </div>
                      <p className="text-[11px] font-mono tabular-nums text-[#55695E] dark:text-[#9BB2A5] truncate mt-0.5">
                        {rowMetric}
                      </p>
                    </div>
                  </button>
                );
              })
            ) : (
              <p className="text-xs text-[#55695E] dark:text-[#9BB2A5] text-center py-6">
                Unit tidak ditemukan.
              </p>
            )
          ) : pendingQueue.length > 0 ? (
            pendingQueue.slice(0, 8).map((rec, idx) => {
              const swatch = AVATAR_SWATCHES[idx % AVATAR_SWATCHES.length];
              return (
                <button
                  key={rec.id}
                  type="button"
                  onClick={() => onOpenVerify(rec)}
                  className="w-full flex items-center gap-3 px-2.5 py-2 rounded-2xl text-left hover:bg-white/80 dark:hover:bg-[#15241D] transition-colors cursor-pointer group"
                >
                  <div
                    className={`w-10 h-10 rounded-full flex items-center justify-center text-[11px] font-extrabold shrink-0 ring-2 ring-white dark:ring-[#101B16] ${swatch}`}
                  >
                    {getInitials(rec.namaPasien)}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-[13px] font-bold text-[#0F1E17] dark:text-white truncate">
                      {rec.namaPasien}
                    </p>
                    <p className="text-[11px] text-[#55695E] dark:text-[#9BB2A5] truncate mt-0.5">
                      {UNIT_MAP[rec.unitCode]?.shortName} · <span className="font-mono tabular-nums">{rec.waktuDaftar}</span>
                    </p>
                  </div>
                  <CheckCircle2 className="w-4 h-4 text-[#8DA598] group-hover:text-[#15803D] dark:group-hover:text-[#34D399] shrink-0 transition-colors" />
                </button>
              );
            })
          ) : (
            <p className="text-xs text-[#55695E] dark:text-[#9BB2A5] text-center py-6">
              Seluruh antrean verifikasi telah selesai.
            </p>
          )}
        </div>
      </div>
    </aside>
  );
}
