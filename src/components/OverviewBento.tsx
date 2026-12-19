import { useMemo, useState } from 'react';
import {
  ArrowRight,
  CalendarClock,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  FileBarChart2,
  Plus,
  Sparkles,
} from 'lucide-react';
import {
  AiAnomalyResult,
  AnalyticsSummary,
  CrossUnitReferral,
  NotificationItem,
  PeriodFilter,
  ServiceRecord,
  ShiftCode,
  UnitCode,
  UserProfile,
} from '../shared/types';
import { UNIT_MAP } from '../shared/unitsData';
import { formatPct } from '../shared/dateUtils';
import { apiFetch } from '../lib/api';
import { CircularRing } from './CircularRing';

interface OverviewBentoProps {
  user: UserProfile;
  analytics: AnalyticsSummary;
  filter: PeriodFilter;
  unitScope: UnitCode | 'ALL';
  activeShift: ShiftCode;
  records: ServiceRecord[];
  referrals: CrossUnitReferral[];
  notifications: NotificationItem[];
  onQuickInput: (openAi?: boolean) => void;
  onOpenVerify: (rec: ServiceRecord) => void;
  onMarkRead: (id: string) => void;
  onMarkAllRead: () => void;
  onSelectUnit: (code: UnitCode) => void;
  onNavigateTab: (tab: 'operasional' | 'integrasi' | 'laporan') => void;
  onToast: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

const DAY_LABELS = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'];

export function OverviewBento({
  user,
  analytics,
  filter,
  unitScope,
  activeShift,
  records,
  referrals,
  notifications,
  onQuickInput,
  onOpenVerify,
  onMarkRead,
  onMarkAllRead,
  onSelectUnit,
  onNavigateTab,
  onToast,
}: OverviewBentoProps) {
  const [selectedDayOffset, setSelectedDayOffset] = useState(0);
  const [anomalyResult, setAnomalyResult] = useState<AiAnomalyResult | null>(null);
  const [scanningAi, setScanningAi] = useState(false);

  const firstName = user.namaLengkap.split(' ')[0] || user.namaLengkap;
  const scopeLabel =
    unitScope === 'ALL' ? '15 Unit Yanmed & Penunjang' : UNIT_MAP[unitScope].name;

  const weekDays = useMemo(() => {
    const today = new Date();
    const currentDay = (today.getDay() + 6) % 7; // Mon=0
    const monday = new Date(today);
    monday.setDate(today.getDate() - currentDay + selectedDayOffset * 7);
    return Array.from({ length: 7 }, (_, i) => {
      const d = new Date(monday);
      d.setDate(monday.getDate() + i);
      return {
        label: DAY_LABELS[i],
        dateNum: d.getDate(),
        isToday: d.toDateString() === today.toDateString(),
      };
    });
  }, [selectedDayOffset]);

  const monthHeading = useMemo(() => {
    const d = new Date();
    d.setDate(d.getDate() + selectedDayOffset * 7);
    return d.toLocaleDateString('id-ID', { month: 'long', year: 'numeric' });
  }, [selectedDayOffset]);

  const priorityQueue = useMemo(() => {
    const scopedRecs = records.filter((r) => unitScope === 'ALL' || r.unitCode === unitScope);
    const pendingRecs = scopedRecs
      .filter((r) => !r.waktuEkspertise)
      .sort((a, b) => (a.prioritas === 'Kritis' ? -1 : b.prioritas === 'Kritis' ? 1 : 0));
    const urgentRefs = referrals.filter(
      (r) =>
        r.status === 'Menunggu' &&
        (unitScope === 'ALL' || r.toUnit === unitScope || r.fromUnit === unitScope)
    );
    return { pendingRecs: pendingRecs.slice(0, 3), totalPending: pendingRecs.length, urgentRefs: urgentRefs.slice(0, 2) };
  }, [records, referrals, unitScope]);

  const recentRecords = useMemo(() => {
    return records
      .filter((r) => unitScope === 'ALL' || r.unitCode === unitScope)
      .slice(0, 4);
  }, [records, unitScope]);

  const unreadNotifs = useMemo(
    () => notifications.filter((n) => !n.readBy.includes(user.id)),
    [notifications, user.id]
  );

  const handleRunAnomalyScan = async () => {
    setScanningAi(true);
    try {
      const res = await apiFetch<AiAnomalyResult>('/api/ai/detect-anomalies', {
        method: 'POST',
        body: JSON.stringify({ unitScope, filter }),
      });
      setAnomalyResult(res);
      onToast('Analisis anomali SLA AI selesai dijalankan.', 'success');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Gagal menjalankan analisis AI.', 'error');
    } finally {
      setScanningAi(false);
    }
  };

  const secondaryRingPct =
    unitScope === 'RAD' || unitScope === 'ALL'
      ? Math.max(0, Math.min(100, 100 - analytics.kpi.angkaReject * 10))
      : analytics.kpi.capaianSla;

  return (
    <div className="space-y-5">
      {/* Row 1: Greeting + Quick Action Tile + 3 Illustrated Feature Tiles (adapting reference mockup) */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-stretch">
        <div className="xl:col-span-5 flex flex-col justify-center py-2 pr-2">
          <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-[#0F1E17] dark:text-white leading-[1.12]">
            Halo, {firstName}!
          </h1>
          <p className="text-xl sm:text-2xl font-semibold text-[#15803D] dark:text-[#34D399] mt-1 leading-snug">
            Apa prioritas layanan hari ini?
          </p>
          <p className="text-sm text-[#55695E] dark:text-[#9BB2A5] mt-2.5 max-w-md leading-relaxed">
            Cakupan aktif: <span className="font-semibold text-[#0F1E17] dark:text-white">{scopeLabel}</span> · Shift berjalan: <span className="font-mono font-semibold text-[#15803D] dark:text-[#34D399]">{activeShift}</span>
          </p>
        </div>

        <div className="xl:col-span-7 grid grid-cols-2 sm:grid-cols-4 gap-3.5">
          {/* Dashed + Quick Input Tile */}
          <button
            type="button"
            onClick={() => onQuickInput(false)}
            className="rounded-3xl border-2 border-dashed border-[#B7D4C1] dark:border-[#2B4A3C] bg-[#F2F7F4]/80 dark:bg-[#111D18]/80 hover:border-[#15803D] hover:bg-[#E8F5EC] dark:hover:bg-[#163125] p-4 flex flex-col items-center justify-center gap-2.5 transition-colors cursor-pointer min-h-[138px]"
          >
            <div className="w-10 h-10 rounded-xl bg-[#15803D] text-white flex items-center justify-center shadow-sm">
              <Plus className="w-5 h-5" />
            </div>
            <span className="text-xs font-bold text-[#0F1E17] dark:text-white text-center">Input Baru</span>
          </button>

          {/* Illustrated Tile 1: AI Auto Input */}
          <button
            type="button"
            onClick={() => onQuickInput(true)}
            className="rounded-3xl bg-white dark:bg-[#111D18] border border-[#DCE5DF] dark:border-[#243B31] hover:border-[#15803D] p-4 flex flex-col justify-between text-left transition-all cursor-pointer shadow-[0_6px_22px_-12px_rgba(6,78,59,0.12)] min-h-[138px]"
          >
            <svg viewBox="0 0 64 48" className="w-14 h-11 mx-auto" fill="none">
              <rect x="10" y="6" width="32" height="36" rx="6" className="fill-[#E8F5EC] dark:fill-[#163125] stroke-[#15803D] dark:stroke-[#34D399]" strokeWidth="2" />
              <line x1="17" y1="16" x2="35" y2="16" className="stroke-[#15803D] dark:stroke-[#34D399]" strokeWidth="2" strokeLinecap="round" />
              <line x1="17" y1="23" x2="32" y2="23" className="stroke-[#55695E] dark:stroke-[#9BB2A5]" strokeWidth="2" strokeLinecap="round" />
              <line x1="17" y1="30" x2="28" y2="30" className="stroke-[#55695E] dark:stroke-[#9BB2A5]" strokeWidth="2" strokeLinecap="round" />
              <circle cx="46" cy="30" r="10" className="fill-[#15803D]" />
              <path d="M46 24.5L47.4 28.6L51.5 30L47.4 31.4L46 35.5L44.6 31.4L40.5 30L44.6 28.6L46 24.5Z" fill="white" />
            </svg>
            <div className="mt-2">
              <p className="text-xs font-bold text-[#0F1E17] dark:text-white leading-tight">Input Otomatis AI</p>
              <p className="text-[11px] text-[#55695E] dark:text-[#9BB2A5] mt-0.5 leading-snug">Ekstrak catatan klinis</p>
            </div>
          </button>

          {/* Illustrated Tile 2: Sync Units */}
          <button
            type="button"
            onClick={() => onNavigateTab('integrasi')}
            className="rounded-3xl bg-white dark:bg-[#111D18] border border-[#DCE5DF] dark:border-[#243B31] hover:border-[#15803D] p-4 flex flex-col justify-between text-left transition-all cursor-pointer shadow-[0_6px_22px_-12px_rgba(6,78,59,0.12)] min-h-[138px]"
          >
            <svg viewBox="0 0 64 48" className="w-14 h-11 mx-auto" fill="none">
              <rect x="6" y="10" width="22" height="18" rx="4" className="fill-[#E8F5EC] dark:fill-[#163125] stroke-[#15803D] dark:stroke-[#34D399]" strokeWidth="2" />
              <rect x="36" y="20" width="22" height="18" rx="4" className="fill-[#064E3B] stroke-[#064E3B]" strokeWidth="2" />
              <path d="M29 18H40C42 18 44 19 44 20" className="stroke-[#15803D] dark:stroke-[#34D399]" strokeWidth="2" strokeLinecap="round" />
              <path d="M35 30H24C22 30 20 29 20 28" className="stroke-[#10B981]" strokeWidth="2" strokeLinecap="round" />
              <circle cx="17" cy="19" r="3" className="fill-[#15803D]" />
              <circle cx="47" cy="29" r="3" className="fill-[#34D399]" />
            </svg>
            <div className="mt-2">
              <p className="text-xs font-bold text-[#0F1E17] dark:text-white leading-tight">Sinkronisasi Unit</p>
              <p className="text-[11px] text-[#55695E] dark:text-[#9BB2A5] mt-0.5 leading-snug">Rujukan lintas 15 unit</p>
            </div>
          </button>

          {/* Illustrated Tile 3: Export Reports */}
          <button
            type="button"
            onClick={() => onNavigateTab('laporan')}
            className="rounded-3xl bg-white dark:bg-[#111D18] border border-[#DCE5DF] dark:border-[#243B31] hover:border-[#15803D] p-4 flex flex-col justify-between text-left transition-all cursor-pointer shadow-[0_6px_22px_-12px_rgba(6,78,59,0.12)] min-h-[138px]"
          >
            <svg viewBox="0 0 64 48" className="w-14 h-11 mx-auto" fill="none">
              <rect x="8" y="8" width="48" height="32" rx="6" className="fill-[#E8F5EC] dark:fill-[#163125] stroke-[#15803D] dark:stroke-[#34D399]" strokeWidth="2" />
              <rect x="16" y="25" width="6" height="9" rx="1.5" className="fill-[#10B981]" />
              <rect x="26" y="19" width="6" height="15" rx="1.5" className="fill-[#15803D]" />
              <rect x="36" y="14" width="6" height="20" rx="1.5" className="fill-[#064E3B] dark:fill-[#34D399]" />
              <path d="M46 16L50 16M46 21L50 21M46 26L50 26" className="stroke-[#55695E] dark:stroke-[#9BB2A5]" strokeWidth="2" strokeLinecap="round" />
            </svg>
            <div className="mt-2">
              <p className="text-xs font-bold text-[#0F1E17] dark:text-white leading-tight">Laporan Otomatis</p>
              <p className="text-[11px] text-[#55695E] dark:text-[#9BB2A5] mt-0.5 leading-snug">PDF, PPTX &amp; Excel</p>
            </div>
          </button>
        </div>
      </div>

      {/* Row 2: 3-Column Bento (Notifikasi | Antrean Prioritas | Jadwal Shift) */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Notifications Card */}
        <div className="bg-white dark:bg-[#111D18] border border-[#DCE5DF] dark:border-[#243B31] rounded-3xl p-5 flex flex-col justify-between shadow-[0_8px_28px_-14px_rgba(6,78,59,0.12)]">
          <div>
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-base font-bold text-[#0F1E17] dark:text-white">
                Notifikasi Real-time
                {unreadNotifs.length > 0 && (
                  <span className="ml-2 text-xs font-mono font-bold text-[#15803D] dark:text-[#34D399]">
                    ({unreadNotifs.length})
                  </span>
                )}
              </h3>
              {unreadNotifs.length > 0 && (
                <button
                  type="button"
                  onClick={onMarkAllRead}
                  className="text-xs font-semibold text-[#15803D] dark:text-[#34D399] hover:underline cursor-pointer"
                >
                  Tandai semua
                </button>
              )}
            </div>

            <div className="space-y-3">
              {notifications.slice(0, 3).map((n) => {
                const isUnread = !n.readBy.includes(user.id);
                const sevColor =
                  n.severity === 'critical'
                    ? 'text-red-600 dark:text-red-400'
                    : n.severity === 'warning'
                      ? 'text-amber-600 dark:text-amber-400'
                      : n.severity === 'success'
                        ? 'text-[#15803D] dark:text-[#34D399]'
                        : 'text-sky-600 dark:text-sky-400';

                return (
                  <div
                    key={n.id}
                    className={`rounded-2xl p-3.5 border transition-colors ${
                      isUnread
                        ? 'bg-[#F3FAF5] dark:bg-[#15281F] border-[#C6E4D0] dark:border-[#244A39]'
                        : 'bg-[#FAFBF9] dark:bg-[#0E1814] border-[#E8EFEA] dark:border-[#1E3129]'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className={`text-xs font-bold truncate ${sevColor}`}>{n.title}</p>
                        <p className="text-xs text-[#334155] dark:text-slate-300 mt-1 line-clamp-2 leading-relaxed">
                          {n.message}
                        </p>
                        <p className="text-[11px] text-[#55695E] dark:text-[#9BB2A5] mt-1.5 font-mono">
                          {n.createdAt}
                        </p>
                      </div>
                      {isUnread && (
                        <button
                          type="button"
                          onClick={() => onMarkRead(n.id)}
                          title="Tandai dibaca"
                          className="p-1.5 rounded-xl hover:bg-white dark:hover:bg-[#1D352A] text-[#15803D] dark:text-[#34D399] shrink-0 cursor-pointer"
                        >
                          <Check className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
              {notifications.length === 0 && (
                <p className="text-xs text-[#55695E] dark:text-[#9BB2A5] py-8 text-center">
                  Belum ada notifikasi penting saat ini.
                </p>
              )}
            </div>
          </div>
        </div>

        {/* Priority Queue Card (matching "Assignments" card) */}
        <div className="bg-white dark:bg-[#111D18] border border-[#DCE5DF] dark:border-[#243B31] rounded-3xl p-5 flex flex-col justify-between shadow-[0_8px_28px_-14px_rgba(6,78,59,0.12)]">
          <div>
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-base font-bold text-[#0F1E17] dark:text-white">Antrean Prioritas</h3>
              <button
                type="button"
                onClick={() => onNavigateTab('operasional')}
                className="text-xs font-semibold text-[#55695E] dark:text-[#9BB2A5] hover:text-[#15803D] cursor-pointer"
              >
                Lihat ({priorityQueue.totalPending})
              </button>
            </div>

            <div className="space-y-3">
              {priorityQueue.pendingRecs.slice(0, 2).map((rec) => (
                <div
                  key={rec.id}
                  className="rounded-2xl p-3.5 bg-[#FAFBF9] dark:bg-[#0E1814] border border-[#E5EDE8] dark:border-[#1E3129]"
                >
                  <div className="flex items-center justify-between gap-2 text-[11px] font-semibold">
                    <span className="text-[#55695E] dark:text-[#9BB2A5]">
                      {UNIT_MAP[rec.unitCode].shortName} · {rec.sif}
                    </span>
                    <span className={rec.prioritas === 'Kritis' ? 'text-red-600 dark:text-red-400' : rec.prioritas === 'Cito' ? 'text-amber-600 dark:text-amber-400' : 'text-[#15803D] dark:text-[#34D399]'}>
                      {rec.prioritas}
                    </span>
                  </div>
                  <p className="text-sm font-bold text-[#0F1E17] dark:text-white mt-1.5 line-clamp-1">
                    {rec.jenisPemeriksaan}
                  </p>
                  <div className="flex items-center justify-between mt-2.5">
                    <span className="text-xs text-[#55695E] dark:text-[#9BB2A5] font-mono">
                      Daftar {rec.waktuDaftar} WIB
                    </span>
                    <button
                      type="button"
                      onClick={() => onOpenVerify(rec)}
                      className="px-3 py-1 rounded-xl bg-[#E8F5EC] dark:bg-[#163125] text-[#15803D] dark:text-[#34D399] text-xs font-bold hover:bg-[#15803D] hover:text-white transition-colors cursor-pointer"
                    >
                      Verifikasi
                    </button>
                  </div>
                </div>
              ))}

              {priorityQueue.urgentRefs.slice(0, 1).map((rf) => (
                <div
                  key={rf.id}
                  className="rounded-2xl p-3.5 bg-[#FFFBF2] dark:bg-[#1E1A11] border border-[#F1E2BD] dark:border-[#3F341D]"
                >
                  <div className="flex items-center justify-between text-[11px] font-semibold">
                    <span className="text-amber-700 dark:text-amber-400">
                      Rujukan {UNIT_MAP[rf.fromUnit].shortName} → {UNIT_MAP[rf.toUnit].shortName}
                    </span>
                    <span className="text-amber-700 dark:text-amber-400">{rf.prioritas}</span>
                  </div>
                  <p className="text-xs font-semibold text-[#0F1E17] dark:text-white mt-1 line-clamp-1">
                    {rf.tindakanDiminta} ({rf.noRm})
                  </p>
                </div>
              ))}

              {priorityQueue.pendingRecs.length === 0 && priorityQueue.urgentRefs.length === 0 && (
                <p className="text-xs text-[#55695E] dark:text-[#9BB2A5] py-6 text-center">
                  Seluruh antrean verifikasi telah selesai diproses.
                </p>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={() => onQuickInput(false)}
            className="mt-4 w-full py-2.5 rounded-2xl bg-[#E8F5EC] dark:bg-[#163125] hover:bg-[#15803D] text-[#15803D] dark:text-[#34D399] hover:text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Input Transaksi Baru
          </button>
        </div>

        {/* Weekly Shift Calendar Card (matching reference Calendar card) */}
        <div className="bg-white dark:bg-[#111D18] border border-[#DCE5DF] dark:border-[#243B31] rounded-3xl p-5 flex flex-col shadow-[0_8px_28px_-14px_rgba(6,78,59,0.12)]">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-base font-bold text-[#0F1E17] dark:text-white capitalize">{monthHeading}</h3>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setSelectedDayOffset((v) => v - 1)}
                className="p-1.5 rounded-xl hover:bg-[#F3F6F4] dark:hover:bg-[#182922] text-[#55695E] dark:text-[#9BB2A5] cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setSelectedDayOffset((v) => v + 1)}
                className="p-1.5 rounded-xl hover:bg-[#F3F6F4] dark:hover:bg-[#182922] text-[#55695E] dark:text-[#9BB2A5] cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-7 gap-1 text-center mb-4">
            {weekDays.map((wd) => (
              <div key={wd.label} className="flex flex-col items-center gap-1.5">
                <span className="text-[11px] font-medium text-[#55695E] dark:text-[#9BB2A5]">{wd.label}</span>
                <span
                  className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold font-mono ${
                    wd.isToday
                      ? 'bg-[#15803D] text-white'
                      : 'text-[#0F1E17] dark:text-white'
                  }`}
                >
                  {wd.dateNum}
                </span>
              </div>
            ))}
          </div>

          <div className="space-y-3 mt-1">
            {(
              [
                ['SIF 1', '07:00 – 14:00 WIB', 'Shift Pagi · Poli & Diagnostik'],
                ['SIF 2', '14:00 – 21:00 WIB', 'Shift Sore · IGD & Rawat Inap'],
                ['SIF 3', '21:00 – 07:00 WIB', 'Shift Malam · Siaga 24 Jam'],
              ] as const
            ).map(([code, hours, desc]) => {
              const active = activeShift === code;
              return (
                <div
                  key={code}
                  className={`flex items-center gap-3 p-2.5 rounded-2xl border ${
                    active
                      ? 'bg-[#E8F5EC] dark:bg-[#163125] border-[#B7DFC3] dark:border-[#24533C]'
                      : 'border-transparent'
                  }`}
                >
                  <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${active ? 'bg-[#15803D] text-white' : 'bg-[#F3F6F4] dark:bg-[#0D1713] text-[#55695E] dark:text-[#9BB2A5]'}`}>
                    <CalendarClock className="w-4 h-4" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-bold text-[#0F1E17] dark:text-white">
                      {code} {active && <span className="text-[#15803D] dark:text-[#34D399]">· Aktif</span>}
                    </p>
                    <p className="text-[11px] text-[#55695E] dark:text-[#9BB2A5] font-mono truncate">
                      {hours} · <span className="font-sans">{desc}</span>
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Row 3: 3-Column Bento (Unit/Recent Progress | Featured Emerald AI Card | CircularRing Mutu) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Progress & Load Card */}
        <div className="lg:col-span-5 bg-white dark:bg-[#111D18] border border-[#DCE5DF] dark:border-[#243B31] rounded-3xl p-5 shadow-[0_8px_28px_-14px_rgba(6,78,59,0.12)]">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-base font-bold text-[#0F1E17] dark:text-white">
              {unitScope === 'ALL' ? 'Beban & SLA Unit Teratas' : 'Transaksi Terbaru Unit'}
            </h3>
            <span className="text-xs font-mono font-semibold text-[#55695E] dark:text-[#9BB2A5]">
              {analytics.kpi.totalKunjungan} layanan
            </span>
          </div>

          <div className="space-y-3.5">
            {unitScope === 'ALL'
              ? analytics.byUnit
                  .slice()
                  .sort((a, b) => b.total - a.total)
                  .slice(0, 5)
                  .map((u) => (
                    <button
                      key={u.unitCode}
                      type="button"
                      onClick={() => onSelectUnit(u.unitCode)}
                      className="w-full text-left flex items-center gap-3 p-2 -mx-2 rounded-2xl hover:bg-[#F3F6F4] dark:hover:bg-[#16261F] transition-colors cursor-pointer"
                    >
                      <div className="w-32 shrink-0">
                        <p className="text-xs font-bold text-[#0F1E17] dark:text-white truncate">{u.shortName}</p>
                        <p className="text-[11px] text-[#55695E] dark:text-[#9BB2A5] font-mono">
                          {u.total} · {u.pending} antre
                        </p>
                      </div>
                      <div className="flex-1 flex items-center gap-2.5">
                        <span className="text-xs font-mono font-bold w-11 text-right text-[#0F1E17] dark:text-white">
                          {Math.round(u.capaianSla)}%
                        </span>
                        <div className="flex-1 h-2 rounded-full bg-[#E8EFEA] dark:bg-[#1D2F27] overflow-hidden">
                          <div
                            className={`h-full rounded-full ${u.status === 'TERCAPAI' ? 'bg-[#15803D]' : 'bg-amber-500'}`}
                            style={{ width: `${Math.min(100, Math.max(4, u.capaianSla))}%` }}
                          />
                        </div>
                      </div>
                    </button>
                  ))
              : recentRecords.map((rec) => {
                  const pct = rec.durasiMenit === null ? 35 : Math.min(100, Math.round((rec.durasiMenit / 180) * 100));
                  return (
                    <div key={rec.id} className="flex items-center gap-3 py-1.5 border-b last:border-b-0 border-[#EEF3F0] dark:border-[#1D2F27]">
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-bold text-[#0F1E17] dark:text-white truncate">{rec.jenisPemeriksaan}</p>
                        <p className="text-[11px] text-[#55695E] dark:text-[#9BB2A5] font-mono">
                          {rec.noRm} · {rec.waktuDaftar} WIB
                        </p>
                      </div>
                      <div className="w-28 flex items-center gap-2 shrink-0">
                        <span className="text-[11px] font-mono font-semibold text-[#55695E] dark:text-[#9BB2A5]">
                          {rec.durasiMenit !== null ? `${rec.durasiMenit}m` : 'Antre'}
                        </span>
                        <div className="flex-1 h-2 rounded-full bg-[#E8EFEA] dark:bg-[#1D2F27] overflow-hidden">
                          <div
                            className={`h-full rounded-full ${rec.statusWaktuTunggu === 'Melebihi Standar' ? 'bg-red-500' : 'bg-[#15803D]'}`}
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                    </div>
                  );
                })}
          </div>
        </div>

        {/* Featured Emerald AI Card (matching purple promo card in mockup) */}
        <div className="lg:col-span-3 rounded-3xl bg-gradient-to-br from-[#064E3B] via-[#0F6A44] to-[#15803D] text-white p-5 flex flex-col justify-between shadow-[0_12px_30px_-14px_rgba(6,78,59,0.55)]">
          <div>
            <div className="w-11 h-11 rounded-2xl bg-white/15 flex items-center justify-center mb-4">
              <Sparkles className="w-5 h-5 text-emerald-100" />
            </div>
            <h3 className="text-lg font-extrabold leading-snug">Deteksi Anomali SLA AI</h3>
            <p className="text-xs text-emerald-100/90 mt-2 leading-relaxed">
              Pindai otomatis lonjakan waktu tunggu, antrean kritis, dan rasio reject lintas unit.
            </p>

            {anomalyResult && (
              <div className="mt-3 p-3 rounded-2xl bg-black/20 border border-white/15 text-[11px] space-y-1.5 max-h-32 overflow-y-auto">
                <p className="font-semibold text-emerald-100">{anomalyResult.summary}</p>
                {anomalyResult.anomalies.slice(0, 2).map((a, i) => (
                  <p key={i} className="text-white/90">• {a.title}: {a.recommendation}</p>
                ))}
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={handleRunAnomalyScan}
            disabled={scanningAi}
            className="mt-4 w-full py-2.5 rounded-2xl bg-[#042F24] hover:bg-[#022119] text-white text-xs font-bold transition-colors disabled:opacity-60 cursor-pointer"
          >
            {scanningAi ? 'Memindai data...' : 'Jalankan Analisis AI'}
          </button>
        </div>

        {/* Circular Progress Rings + Quick Report Action */}
        <div className="lg:col-span-4 flex flex-col gap-4">
          <div className="grid grid-cols-2 gap-4">
            <div className="bg-white dark:bg-[#111D18] border border-[#DCE5DF] dark:border-[#243B31] rounded-3xl p-4 flex flex-col justify-between gap-3 shadow-[0_8px_28px_-14px_rgba(6,78,59,0.12)]">
              <div className="flex items-center gap-3">
                <CircularRing
                  percent={unitScope === 'RAD' ? analytics.kpi.capaianThorax : analytics.kpi.capaianSla}
                  color={analytics.kpi.slaStatus === 'TERCAPAI' ? '#15803D' : '#D97706'}
                  size={56}
                  strokeWidth={6}
                />
                <div className="min-w-0">
                  <p className="text-[11px] font-bold uppercase tracking-wide text-[#15803D] dark:text-[#34D399]">
                    {unitScope === 'RAD' ? 'Thorax SLA' : 'SLA Unit'}
                  </p>
                  <p className="text-xs font-bold text-[#0F1E17] dark:text-white truncate">
                    {unitScope === 'RAD' ? analytics.kpi.thoraxStatus : analytics.kpi.slaStatus}
                  </p>
                </div>
              </div>
              <p className="text-[11px] text-[#55695E] dark:text-[#9BB2A5]">
                Rata-rata durasi: <span className="font-mono font-semibold text-[#0F1E17] dark:text-white">{analytics.kpi.rataDurasiMenit} mnt</span>
              </p>
            </div>

            <div className="bg-white dark:bg-[#111D18] border border-[#DCE5DF] dark:border-[#243B31] rounded-3xl p-4 flex flex-col justify-between gap-3 shadow-[0_8px_28px_-14px_rgba(6,78,59,0.12)]">
              <div className="flex items-center gap-3">
                <CircularRing
                  percent={secondaryRingPct}
                  color={analytics.kpi.rejectStatus === 'TERCAPAI' ? '#0EA5E9' : '#DC2626'}
                  size={56}
                  strokeWidth={6}
                  label={unitScope === 'RAD' || unitScope === 'ALL' ? formatPct(analytics.kpi.angkaReject) : `${Math.round(secondaryRingPct)}%`}
                />
                <div className="min-w-0">
                  <p className="text-[11px] font-bold uppercase tracking-wide text-sky-600 dark:text-sky-400">
                    {unitScope === 'RAD' || unitScope === 'ALL' ? 'Reject Film' : 'Kepatuhan'}
                  </p>
                  <p className="text-xs font-bold text-[#0F1E17] dark:text-white truncate">
                    {unitScope === 'RAD' || unitScope === 'ALL' ? analytics.kpi.rejectStatus : `${analytics.kpi.kasusKritis} Kritis`}
                  </p>
                </div>
              </div>
              <p className="text-[11px] text-[#55695E] dark:text-[#9BB2A5]">
                {unitScope === 'RAD' || unitScope === 'ALL'
                  ? `Batas <= ${analytics.targets.rejectMaxPercent}%`
                  : `${analytics.kpi.menungguVerifikasi} antrean aktif`}
              </p>
            </div>
          </div>

          <div className="flex-1 bg-white dark:bg-[#111D18] border border-[#DCE5DF] dark:border-[#243B31] rounded-3xl p-5 flex flex-col justify-between shadow-[0_8px_28px_-14px_rgba(6,78,59,0.12)]">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-sm font-bold text-[#0F1E17] dark:text-white">Ringkasan Mutu Siap Ekspor</p>
                <p className="text-xs text-[#55695E] dark:text-[#9BB2A5] mt-1 leading-relaxed">
                  Unduh PDF resmi, deck PPTX 8 slide, atau workbook Excel lintas unit dalam satu klik.
                </p>
              </div>
              <Clock className="w-4 h-4 text-[#15803D] dark:text-[#34D399] shrink-0 mt-0.5" />
            </div>

            <div className="flex items-center gap-2 mt-4">
              <button
                type="button"
                onClick={() => onNavigateTab('integrasi')}
                className="flex-1 py-2 px-3 rounded-xl border border-[#DCE5DF] dark:border-[#243B31] text-xs font-semibold text-[#0F1E17] dark:text-white hover:bg-[#F3F6F4] dark:hover:bg-[#182922] cursor-pointer whitespace-nowrap"
              >
                Rujukan Unit
              </button>
              <button
                type="button"
                onClick={() => onNavigateTab('laporan')}
                className="flex-1 py-2 px-3 rounded-xl bg-[#15803D] hover:bg-[#166534] text-white text-xs font-bold inline-flex items-center justify-center gap-1 cursor-pointer whitespace-nowrap"
              >
                <FileBarChart2 className="w-3.5 h-3.5" />
                Pusat Laporan
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
