/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  ArrowLeftRight,
  BedDouble,
  Bell,
  Check,
  CheckCircle2,
  ChevronDown,
  ClipboardList,
  Database,
  Download,
  Droplets,
  FileBarChart2,
  FileCheck2,
  KeyRound,
  LayoutGrid,
  LogOut,
  Moon,
  Pencil,
  Plus,
  Search,
  ShieldAlert,
  ShieldCheck,
  Siren,
  Sparkles,
  Sun,
  Trash2,
  UserCog,
} from 'lucide-react';
import {
  AnalyticsSummary,
  AuditLogItem,
  CrossUnitReferral,
  FeatureKey,
  MasterDataBundle,
  NotificationItem,
  PeriodFilter,
  QualityTargets,
  ReportLogItem,
  RolePermissionsMap,
  ServiceRecord,
  ShiftCode,
  UnitCode,
  UserProfile,
} from './shared/types';
import { HOSPITAL_UNITS, ROLE_LABELS, UNIT_MAP } from './shared/unitsData';
import { RANAP_ZONE_MAP } from './shared/ranap';
import { canAccessIgdModule } from './shared/igd';
import { canAccessRmModule } from './shared/rmCasemix';
import { detectActiveShift, formatDmy, formatPct } from './shared/dateUtils';
import { apiFetch, buildFilterQuery, getAuthToken, setAuthToken } from './lib/api';
import { isSupabaseEnabled, supabase } from './lib/supabase';
import { mapDbAudit, mapDbNotification, mapDbRecord, mapDbReferral } from './lib/supabaseService';
import { exportReportExcel } from './lib/exports';
import { LoginView } from './components/LoginView';
import { OverviewBento } from './components/OverviewBento';
import { ChartsSuite } from './components/ChartsSuite';
import { RecordModal } from './components/RecordModal';
import { VerifyModal } from './components/VerifyModal';
import { ReferralsView } from './components/ReferralsView';
import { ReportsView } from './components/ReportsView';
import { MasterDataView } from './components/MasterDataView';
import { AuditLogView } from './components/AuditLogView';
import { UsersRbacView } from './components/UsersRbacView';
import { ChangePasswordModal } from './components/ChangePasswordModal';
import { EditProfileModal } from './components/EditProfileModal';
import { SimrsImportModal } from './components/SimrsImportModal';
import { BdrsView } from './components/BdrsView';
import { RanapView } from './components/RanapView';
import { IgdView } from './components/IgdView';
import { RmView } from './components/RmView';
import { TvSlideTab, UnifiedTvDisplay } from './components/UnifiedTvDisplay';

type NavTab =
  | 'ringkasan'
  | 'operasional'
  | 'igd'
  | 'ranap'
  | 'bdrs'
  | 'rm'
  | 'integrasi'
  | 'laporan'
  | 'master'
  | 'audit'
  | 'rbac';

interface ToastMessage {
  id: string;
  text: string;
  type: 'success' | 'error' | 'info';
}

interface BootstrapResponse {
  user: UserProfile;
  permissions: Record<FeatureKey, boolean>;
  master: MasterDataBundle;
  targets: QualityTargets;
  activeShift: ShiftCode;
  supabaseConfigured: boolean;
  geminiConfigured: boolean;
  records: ServiceRecord[];
  referrals: CrossUnitReferral[];
  notifications: NotificationItem[];
  auditLogs: AuditLogItem[];
  reportLogs: ReportLogItem[];
  analytics: AnalyticsSummary;
}

const DEFAULT_YEAR = new Date().getFullYear();
const DEFAULT_MONTH = `${DEFAULT_YEAR}-${String(new Date().getMonth() + 1).padStart(2, '0')}`;

export default function App() {
  const [darkMode, setDarkMode] = useState(false);
  const [supabaseConfigured, setSupabaseConfigured] = useState(isSupabaseEnabled);
  const [user, setUser] = useState<UserProfile | null>(null);
  const [permissions, setPermissions] = useState<Record<string, boolean>>({});
  const [loadingBoot, setLoadingBoot] = useState(false);
  const [checkingSession, setCheckingSession] = useState(isSupabaseEnabled);

  const [master, setMaster] = useState<MasterDataBundle | null>(null);
  const [targets, setTargets] = useState<QualityTargets | null>(null);
  const [activeShift, setActiveShift] = useState<ShiftCode>(detectActiveShift());
  const [records, setRecords] = useState<ServiceRecord[]>([]);
  const [referrals, setReferrals] = useState<CrossUnitReferral[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogItem[]>([]);
  const [reportLogs, setReportLogs] = useState<ReportLogItem[]>([]);
  const [analytics, setAnalytics] = useState<AnalyticsSummary | null>(null);

  const [activeTab, setActiveTab] = useState<NavTab>('ringkasan');
  const [bdrsRefreshTick, setBdrsRefreshTick] = useState(0);
  const [ranapRefreshTick, setRanapRefreshTick] = useState(0);
  const [igdRefreshTick, setIgdRefreshTick] = useState(0);
  const [rmRefreshTick, setRmRefreshTick] = useState(0);
  const [tvState, setTvState] = useState<{ open: boolean; defaultTab: TvSlideTab }>({
    open: false,
    defaultTab: 'ranap',
  });
  const [unitScope, setUnitScope] = useState<UnitCode | 'ALL'>('ALL');
  const [filter, setFilter] = useState<PeriodFilter>({
    periodeTipe: 'Tahunan',
    tahun: DEFAULT_YEAR,
    periodeBulan: DEFAULT_MONTH,
    triwulan: 'Q1',
    startDate: `${DEFAULT_YEAR}-01-01`,
    endDate: `${DEFAULT_YEAR}-12-31`,
  });

  const [globalSearch, setGlobalSearch] = useState('');
  const [opsFilter, setOpsFilter] = useState<'all' | 'pending' | 'thorax' | 'reject'>('all');
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const profileMenuRef = useRef<HTMLDivElement | null>(null);
  const notifMenuRef = useRef<HTMLDivElement | null>(null);

  // Modals
  const [recordModalOpen, setRecordModalOpen] = useState(false);
  const [recordModalAi, setRecordModalAi] = useState(false);
  const [editingRecord, setEditingRecord] = useState<ServiceRecord | null>(null);
  const [referralForRecord, setReferralForRecord] = useState<CrossUnitReferral | null>(null);
  const [verifyingRecord, setVerifyingRecord] = useState<ServiceRecord | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<ServiceRecord | null>(null);
  const [changePassOpen, setChangePassOpen] = useState(false);
  const [editProfileOpen, setEditProfileOpen] = useState(false);
  const [simrsImportOpen, setSimrsImportOpen] = useState(false);

  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const wsRef = useRef<WebSocket | null>(null);
  const reconnectTimerRef = useRef<number | null>(null);

  const pushToast = useCallback((text: string, type: 'success' | 'error' | 'info' = 'info') => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev.slice(-3), { id, text, type }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4200);
  }, []);

  // Apply Tailwind v4 dark mode class
  useEffect(() => {
    const root = document.documentElement;
    if (darkMode) root.classList.add('dark');
    else root.classList.remove('dark');
  }, [darkMode]);

  // Close header dropdowns on outside click or Escape key
  useEffect(() => {
    if (!profileOpen && !notifOpen) return;
    const handleMouseDown = (e: MouseEvent) => {
      const target = e.target as Node;
      if (profileOpen && profileMenuRef.current && !profileMenuRef.current.contains(target)) {
        setProfileOpen(false);
      }
      if (notifOpen && notifMenuRef.current && !notifMenuRef.current.contains(target)) {
        setNotifOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setProfileOpen(false);
        setNotifOpen(false);
      }
    };
    document.addEventListener('mousedown', handleMouseDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleMouseDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [profileOpen, notifOpen]);

  // Initial health check
  useEffect(() => {
    apiFetch<{ supabaseConfigured: boolean }>('/api/health')
      .then((res) => setSupabaseConfigured(Boolean(res.supabaseConfigured)))
      .catch(() => {});
  }, []);

  const can = useCallback((feat: FeatureKey) => Boolean(permissions[feat]), [permissions]);

  const refreshAnalytics = useCallback(
    async (scope: UnitCode | 'ALL', nextFilter: PeriodFilter) => {
      if (!getAuthToken()) return;
      try {
        const query = buildFilterQuery(scope, nextFilter);
        const data = await apiFetch<AnalyticsSummary>(`/api/analytics?${query}`);
        setAnalytics(data);
      } catch {
        // Ignore transient analytics error
      }
    },
    []
  );

  const loadBootstrap = useCallback(
    async (scopeOverride?: UnitCode | 'ALL') => {
      setLoadingBoot(true);
      try {
        const query = buildFilterQuery(scopeOverride ?? unitScope, filter);
        const data = await apiFetch<BootstrapResponse>(`/api/bootstrap?${query}`);
        setUser(data.user);
        setPermissions(data.permissions);
        setMaster(data.master);
        setTargets(data.targets);
        setActiveShift(data.activeShift);
        setSupabaseConfigured(data.supabaseConfigured);
        setRecords(data.records);
        setReferrals(data.referrals);
        setNotifications(data.notifications);
        setAuditLogs(data.auditLogs);
        setReportLogs(data.reportLogs);
        setAnalytics(data.analytics);
        const allowedScope =
          data.permissions.akses_lintas_unit ? (scopeOverride ?? 'ALL') : data.user.unitCode;
        setUnitScope(allowedScope);
      } catch (err) {
        pushToast(err instanceof Error ? err.message : 'Gagal memuat data sistem.', 'error');
      } finally {
        setLoadingBoot(false);
      }
    },
    [filter, unitScope, pushToast]
  );

  // Restore Supabase Auth session automatically on page refresh
  useEffect(() => {
    if (!isSupabaseEnabled || !supabase) {
      setCheckingSession(false);
      return;
    }

    let cancelled = false;
    supabase.auth
      .getSession()
      .then(async ({ data }) => {
        if (cancelled) return;
        const session = data.session;
        if (!session) {
          setCheckingSession(false);
          return;
        }
        setAuthToken(session.access_token);
        try {
          await loadBootstrap();
        } catch {
          await supabase?.auth.signOut().catch(() => {});
          setAuthToken('');
          setUser(null);
        } finally {
          if (!cancelled) setCheckingSession(false);
        }
      })
      .catch(() => {
        if (!cancelled) setCheckingSession(false);
      });

    const { data: authListener } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'TOKEN_REFRESHED' && session) {
        setAuthToken(session.access_token);
      } else if (event === 'SIGNED_OUT') {
        setAuthToken('');
        setUser(null);
        setMaster(null);
        setAnalytics(null);
        setRecords([]);
        setReferrals([]);
        setNotifications([]);
        setAuditLogs([]);
      }
    });

    return () => {
      cancelled = true;
      authListener.subscription.unsubscribe();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Refresh analytics when scope or period filter changes
  useEffect(() => {
    if (!user) return;
    refreshAnalytics(unitScope, filter);
  }, [unitScope, filter, user, refreshAnalytics]);

  // Real-time sync (Supabase Realtime on production / WebSocket on local demo)
  useEffect(() => {
    if (!user) return;

    if (isSupabaseEnabled && supabase) {
      const channel = supabase
        .channel('rsud-sim-yanmed-realtime')
        .on('postgres_changes', { event: '*', schema: 'public', table: 'service_records' }, (payload) => {
          if (payload.eventType === 'INSERT') {
            const rec = mapDbRecord(payload.new as Record<string, unknown>);
            setRecords((prev) => (prev.some((p) => p.id === rec.id) ? prev : [rec, ...prev]));
          } else if (payload.eventType === 'UPDATE') {
            const rec = mapDbRecord(payload.new as Record<string, unknown>);
            setRecords((prev) => prev.map((p) => (p.id === rec.id ? rec : p)));
          } else if (payload.eventType === 'DELETE') {
            const oldId = String((payload.old as Record<string, unknown>)?.id || '');
            if (oldId) setRecords((prev) => prev.filter((p) => p.id !== oldId));
          }
          refreshAnalytics(unitScope, filter);
        })
        .on('postgres_changes', { event: '*', schema: 'public', table: 'cross_unit_referrals' }, (payload) => {
          if (payload.eventType === 'INSERT') {
            const rf = mapDbReferral(payload.new as Record<string, unknown>);
            setReferrals((prev) => (prev.some((p) => p.id === rf.id) ? prev : [rf, ...prev]));
          } else if (payload.eventType === 'UPDATE') {
            const rf = mapDbReferral(payload.new as Record<string, unknown>);
            setReferrals((prev) => prev.map((p) => (p.id === rf.id ? rf : p)));
          }
        })
        .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'notifications' }, (payload) => {
          const n = mapDbNotification(payload.new as Record<string, unknown>);
          setNotifications((prev) => (prev.some((p) => p.id === n.id) ? prev : [n, ...prev]));
        })
        .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'audit_logs' }, (payload) => {
          const a = mapDbAudit(payload.new as Record<string, unknown>);
          setAuditLogs((prev) => (prev.some((p) => p.id === a.id) ? prev : [a, ...prev]));
        })
        .subscribe();

      return () => {
        supabase?.removeChannel(channel);
      };
    }

    const token = getAuthToken();
    if (!token) return;

    let cancelled = false;
    const connect = () => {
      if (cancelled) return;
      const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const ws = new WebSocket(`${proto}//${window.location.host}/ws?token=${encodeURIComponent(token)}`);
      wsRef.current = ws;

      ws.onmessage = (evt) => {
        try {
          const msg = JSON.parse(evt.data) as { event: string; payload: unknown };
          if (msg.event === 'record:created') {
            const rec = msg.payload as ServiceRecord;
            setRecords((prev) => (prev.some((p) => p.id === rec.id) ? prev : [rec, ...prev]));
            refreshAnalytics(unitScope, filter);
          } else if (msg.event === 'records:bulk_created') {
            const payload = msg.payload as { records?: ServiceRecord[] };
            const batch = Array.isArray(payload.records) ? payload.records : [];
            if (batch.length > 0) {
              setRecords((prev) => {
                const existingIds = new Set(prev.map((p) => p.id));
                const fresh = batch.filter((b) => !existingIds.has(b.id));
                return fresh.length > 0 ? [...fresh, ...prev] : prev;
              });
              refreshAnalytics(unitScope, filter);
            }
          } else if (msg.event === 'record:updated') {
            const rec = msg.payload as ServiceRecord;
            setRecords((prev) => prev.map((p) => (p.id === rec.id ? rec : p)));
            refreshAnalytics(unitScope, filter);
          } else if (msg.event === 'bdrs:updated') {
            setBdrsRefreshTick((n) => n + 1);
          } else if (msg.event === 'ranap:updated') {
            setRanapRefreshTick((n) => n + 1);
          } else if (msg.event === 'igd:updated') {
            setIgdRefreshTick((n) => n + 1);
          } else if (msg.event === 'rm:updated') {
            setRmRefreshTick((n) => n + 1);
          } else if (msg.event === 'record:deleted') {
            const { id } = msg.payload as { id: string };
            setRecords((prev) => prev.filter((p) => p.id !== id));
            refreshAnalytics(unitScope, filter);
          } else if (msg.event === 'referral:created') {
            const rf = msg.payload as CrossUnitReferral;
            setReferrals((prev) => (prev.some((p) => p.id === rf.id) ? prev : [rf, ...prev]));
          } else if (msg.event === 'referral:updated') {
            const rf = msg.payload as CrossUnitReferral;
            setReferrals((prev) => prev.map((p) => (p.id === rf.id ? rf : p)));
          } else if (msg.event === 'notification:created') {
            const n = msg.payload as NotificationItem;
            setNotifications((prev) => (prev.some((p) => p.id === n.id) ? prev : [n, ...prev]));
          } else if (msg.event === 'audit:created') {
            const a = msg.payload as AuditLogItem;
            setAuditLogs((prev) => (prev.some((p) => p.id === a.id) ? prev : [a, ...prev]));
          } else if (msg.event === 'master:updated') {
            setMaster(msg.payload as MasterDataBundle);
          } else if (msg.event === 'rbac:updated') {
            const map = msg.payload as RolePermissionsMap;
            if (user && map[user.role]) {
              setPermissions(map[user.role]);
            }
          }
        } catch {
          // Ignore malformed WS frame
        }
      };

      ws.onclose = () => {
        if (!cancelled) {
          reconnectTimerRef.current = window.setTimeout(connect, 4000);
        }
      };
    };

    connect();
    return () => {
      cancelled = true;
      if (reconnectTimerRef.current) window.clearTimeout(reconnectTimerRef.current);
      wsRef.current?.close();
    };
  }, [user, unitScope, filter, refreshAnalytics]);

  const handleLoginSuccess = async (payload: {
    token: string;
    user: UserProfile;
    permissions: Record<string, boolean>;
  }) => {
    setAuthToken(payload.token);
    const initialScope: UnitCode | 'ALL' =
      payload.permissions.akses_lintas_unit ? 'ALL' : payload.user.unitCode;
    setUnitScope(initialScope);
    await loadBootstrap(initialScope);
  };

  const handleLogout = async () => {
    setProfileOpen(false);
    setNotifOpen(false);
    try {
      await apiFetch('/api/auth/logout', { method: 'POST' });
    } catch {
      // ignore
    }
    wsRef.current?.close();
    setAuthToken('');
    setUser(null);
    setMaster(null);
    setAnalytics(null);
    setRecords([]);
    setReferrals([]);
    setNotifications([]);
    setAuditLogs([]);
    setActiveTab('ringkasan');
  };

  const handleMarkRead = async (id: string) => {
    if (!user) return;
    setNotifications((prev) =>
      prev.map((n) => (n.id === id && !n.readBy.includes(user.id) ? { ...n, readBy: [...n.readBy, user.id] } : n))
    );
    try {
      await apiFetch(`/api/notifications/${id}/read`, { method: 'POST' });
    } catch {
      // non-blocking
    }
  };

  const handleMarkAllRead = async () => {
    if (!user) return;
    setNotifications((prev) =>
      prev.map((n) => (n.readBy.includes(user.id) ? n : { ...n, readBy: [...n.readBy, user.id] }))
    );
    try {
      await apiFetch('/api/notifications/read-all', { method: 'POST' });
    } catch {
      // non-blocking
    }
  };

  const handleDeleteRecord = async () => {
    if (!deleteTarget) return;
    try {
      await apiFetch(`/api/records/${deleteTarget.id}`, { method: 'DELETE' });
      setRecords((prev) => prev.filter((r) => r.id !== deleteTarget.id));
      refreshAnalytics(unitScope, filter);
      pushToast(`Data ${deleteTarget.id} berhasil dihapus & tercatat di audit log.`, 'info');
      setDeleteTarget(null);
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Gagal menghapus data.', 'error');
    }
  };

  const handleQuickExcelExport = async () => {
    if (!analytics) return;
    exportReportExcel(analytics, filter, records, auditLogs, can('audit_log'));
    pushToast('Workbook Excel berhasil diunduh (data teranonimisasi UU PDP).', 'success');
    try {
      const res = await apiFetch<{ reportLogs: ReportLogItem[] }>('/api/reports/log', {
        method: 'POST',
        body: JSON.stringify({
          format: 'EXCEL',
          unitScope,
          periodeTipe: filter.periodeTipe,
          periodeLabel: `Tahun ${filter.tahun}`,
          totalPasien: analytics.kpi.totalKunjungan,
          capaianMutu: analytics.kpi.capaianSla,
          angkaReject: analytics.kpi.angkaReject,
        }),
      });
      setReportLogs(res.reportLogs);
    } catch {
      // ignore
    }
  };

  const unreadCount = useMemo(
    () => (user ? notifications.filter((n) => !n.readBy.includes(user.id)).length : 0),
    [notifications, user]
  );

  const filteredOpsRecords = useMemo(() => {
    const q = globalSearch.trim().toLowerCase();
    return records.filter((r) => {
      if (unitScope !== 'ALL' && r.unitCode !== unitScope) return false;
      if (opsFilter === 'pending' && r.waktuEkspertise) return false;
      if (opsFilter === 'thorax' && !r.isThorax) return false;
      if (opsFilter === 'reject' && r.statusFilm !== 'Reject') return false;
      if (
        q &&
        !r.namaPasien.toLowerCase().includes(q) &&
        !r.noRm.toLowerCase().includes(q) &&
        !r.jenisPemeriksaan.toLowerCase().includes(q) &&
        !r.id.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [records, unitScope, opsFilter, globalSearch]);

  if (checkingSession) {
    return (
      <div className="min-h-screen bg-[#EAF0EC] dark:bg-[#0A130F] flex items-center justify-center">
        <div className="text-center space-y-3">
          <div className="w-12 h-12 rounded-2xl bg-[#15803D] text-white flex items-center justify-center mx-auto font-bold text-lg">
            R
          </div>
          <p className="text-sm font-semibold text-[#0F1E17] dark:text-white">
            Memulihkan sesi SIM-YANMED RSUD Rengasdengklok...
          </p>
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <>
        {tvState.open ? (
          <UnifiedTvDisplay
            defaultTab={tvState.defaultTab}
            isPublic={true}
            onClose={() => setTvState((s) => ({ ...s, open: false }))}
          />
        ) : (
          <LoginView
            onSuccess={handleLoginSuccess}
            supabaseConfigured={supabaseConfigured}
            onOpenTvDisplay={() => setTvState({ open: true, defaultTab: 'ranap' })}
          />
        )}
        <ToastStack toasts={toasts} />
      </>
    );
  }

  if (loadingBoot || !master || !analytics || !targets) {
    return (
      <div className="min-h-screen bg-[#EAF0EC] dark:bg-[#0A130F] flex items-center justify-center">
        <div className="text-center space-y-3">
          <div className="w-12 h-12 rounded-2xl bg-[#15803D] text-white flex items-center justify-center mx-auto font-bold text-lg">
            R
          </div>
          <p className="text-sm font-semibold text-[#0F1E17] dark:text-white">
            Menyiapkan dashboard RSUD Rengasdengklok...
          </p>
        </div>
      </div>
    );
  }

  const navItems: Array<{ key: NavTab; label: string; icon: typeof LayoutGrid; show: boolean }> = [
    { key: 'ringkasan', label: 'Ringkasan', icon: LayoutGrid, show: can('dashboard') },
    { key: 'operasional', label: 'Operasional', icon: ClipboardList, show: can('dashboard') },
    {
      key: 'igd',
      label: 'IGD & PONEK',
      icon: Siren,
      show: canAccessIgdModule(user),
    },
    {
      key: 'ranap',
      label: 'Rawat Inap',
      icon: BedDouble,
      show: user.unitCode === 'ALL' || ['RI', 'IGD', 'VK', 'ICU', 'IBS'].includes(user.unitCode),
    },
    { key: 'bdrs', label: 'BDRS', icon: Droplets, show: user.unitCode === 'ALL' || user.unitCode === 'BDR' },
    { key: 'rm', label: 'Rekam Medis', icon: FileCheck2, show: canAccessRmModule(user) },
    { key: 'integrasi', label: 'Integrasi', icon: ArrowLeftRight, show: can('integrasi_rujukan') },
    { key: 'laporan', label: 'Laporan', icon: FileBarChart2, show: can('generate_laporan') },
    { key: 'master', label: 'Master Data', icon: Database, show: can('master_data') },
    { key: 'audit', label: 'Audit Log', icon: ShieldAlert, show: can('audit_log') },
    { key: 'rbac', label: 'Hak Akses', icon: ShieldCheck, show: can('manajemen_user_role') },
  ];

  const visibleNav = navItems.filter((item) => item.show);
  const modalDefaultUnit: UnitCode =
    referralForRecord?.toUnit || (unitScope === 'ALL' ? (user.unitCode === 'ALL' ? 'RAD' : user.unitCode) : unitScope);

  return (
    <div className="min-h-screen bg-[#E6EEE9] dark:bg-[#070E0B] text-[#0F1E17] dark:text-white p-0 md:p-3 lg:p-4 transition-colors">
      {/* Main Framed Canvas echoing reference mockup */}
      <div className="max-w-[1480px] mx-auto min-h-[calc(100vh-2rem)] bg-[#F6F9F7] dark:bg-[#0B1410] md:rounded-[34px] border border-[#D4E0D8] dark:border-[#1E3129] shadow-[0_24px_60px_-28px_rgba(6,78,59,0.22)] flex overflow-hidden">
        {/* Curved Green Left Navigation Rail (Desktop) */}
        <aside className="hidden md:flex w-[76px] shrink-0 bg-[#15803D] dark:bg-[#0D572B] rsud-curved-rail flex-col items-center justify-between py-6 text-white select-none">
          <div className="flex flex-col items-center gap-6">
            {/* Hospital Logo Emblem */}
            <div
              title="SIM-YANMED RSUD Rengasdengklok"
              className="w-11 h-11 rounded-2xl bg-white text-[#15803D] font-extrabold text-sm flex items-center justify-center shadow-sm"
            >
              RS
            </div>

            <nav className="flex flex-col items-center gap-2">
              {visibleNav.map((item) => {
                const Icon = item.icon;
                const active = activeTab === item.key;
                return (
                  <button
                    key={item.key}
                    type="button"
                    title={item.label}
                    onClick={() => setActiveTab(item.key)}
                    className={`w-11 h-11 rounded-2xl flex items-center justify-center transition-all cursor-pointer ${
                      active
                        ? 'bg-white text-[#15803D] shadow-md'
                        : 'text-emerald-100 hover:bg-white/15 hover:text-white'
                    }`}
                  >
                    <Icon className="w-5 h-5" />
                  </button>
                );
              })}
            </nav>
          </div>

          <div className="flex flex-col items-center gap-2">
            <button
              type="button"
              title="Ubah Password"
              onClick={() => setChangePassOpen(true)}
              className="w-10 h-10 rounded-2xl text-emerald-100 hover:bg-white/15 hover:text-white flex items-center justify-center cursor-pointer"
            >
              <KeyRound className="w-4 h-4" />
            </button>
            <button
              type="button"
              title="Keluar"
              onClick={handleLogout}
              className="w-10 h-10 rounded-2xl text-emerald-100 hover:bg-red-500/80 hover:text-white flex items-center justify-center cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </aside>

        {/* Right Workspace Content */}
        <div className="flex-1 min-w-0 flex flex-col">
          {/* Single-Row Top Bar */}
          <header className="px-4 sm:px-6 lg:px-8 py-4 border-b border-[#E0EAE3] dark:border-[#1B2D25] flex flex-wrap lg:flex-nowrap items-center justify-between gap-3 bg-[#F6F9F7]/90 dark:bg-[#0B1410]/90 backdrop-blur-xs sticky top-0 z-30">
            {/* Primary Top Tabs */}
            <div className="flex items-center gap-5 overflow-x-auto">
              {(
                [
                  ['ringkasan', 'Ringkasan', Activity],
                  ['operasional', 'Operasional', ClipboardList],
                  ['integrasi', 'Integrasi', ArrowLeftRight],
                ] as const
              )
                .filter(([k]) => (k === 'integrasi' ? can('integrasi_rujukan') : true))
                .map(([key, label, Icon]) => {
                  const active = activeTab === key;
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setActiveTab(key)}
                      className={`inline-flex items-center gap-1.5 pb-1 text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 border-b-2 ${
                        active
                          ? 'text-[#0F1E17] dark:text-white border-[#15803D]'
                          : 'text-[#55695E] dark:text-[#9BB2A5] border-transparent hover:text-[#0F1E17] dark:hover:text-white'
                      }`}
                    >
                      <Icon className="w-4 h-4" />
                      {label}
                    </button>
                  );
                })}
            </div>

            {/* Search + Controls */}
            <div className="flex items-center gap-2.5 flex-wrap sm:flex-nowrap ml-auto">
              {/* Unit Switcher (Manajemen / Super Admin only) */}
              {can('akses_lintas_unit') && (
                <select
                  value={unitScope}
                  onChange={(e) => setUnitScope(e.target.value as UnitCode | 'ALL')}
                  aria-label="Pilih Unit Dashboard"
                  className="px-3 py-2 rounded-2xl bg-white dark:bg-[#111D18] border border-[#DCE5DF] dark:border-[#243B31] text-xs font-semibold text-[#0F1E17] dark:text-white max-w-[190px]"
                >
                  <option value="ALL">Semua 15 Unit</option>
                  {HOSPITAL_UNITS.map((u) => (
                    <option key={u.code} value={u.code}>
                      {u.shortName}
                    </option>
                  ))}
                </select>
              )}

              {/* Search */}
              <div className="hidden xl:flex items-center gap-2 px-3.5 py-2 rounded-2xl bg-white dark:bg-[#111D18] border border-[#DCE5DF] dark:border-[#243B31] w-56">
                <Search className="w-4 h-4 text-[#55695E] shrink-0" />
                <input
                  value={globalSearch}
                  onChange={(e) => setGlobalSearch(e.target.value)}
                  placeholder="Cari No. RM / tindakan..."
                  className="bg-transparent text-xs text-[#0F1E17] dark:text-white focus:outline-none w-full"
                />
              </div>

              {/* Light / Dark Segmented Toggle */}
              <div className="flex items-center bg-white dark:bg-[#111D18] border border-[#DCE5DF] dark:border-[#243B31] p-0.5 rounded-2xl shrink-0">
                <button
                  type="button"
                  onClick={() => setDarkMode(false)}
                  className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-semibold cursor-pointer whitespace-nowrap ${
                    !darkMode ? 'bg-[#15803D] text-white' : 'text-[#55695E] dark:text-[#9BB2A5]'
                  }`}
                >
                  <Sun className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Light</span>
                </button>
                <button
                  type="button"
                  onClick={() => setDarkMode(true)}
                  className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-semibold cursor-pointer whitespace-nowrap ${
                    darkMode ? 'bg-[#15803D] text-white' : 'text-[#55695E] dark:text-[#9BB2A5]'
                  }`}
                >
                  <Moon className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Dark</span>
                </button>
              </div>

              {/* Notification Bell Dropdown */}
              <div className="relative" ref={notifMenuRef}>
                <button
                  type="button"
                  onClick={() => {
                    setProfileOpen(false);
                    setNotifOpen((v) => !v);
                  }}
                  className="relative w-9 h-9 rounded-2xl bg-white dark:bg-[#111D18] border border-[#DCE5DF] dark:border-[#243B31] flex items-center justify-center text-[#0F1E17] dark:text-white hover:border-[#15803D] cursor-pointer shrink-0"
                >
                  <Bell className="w-4 h-4" />
                  {unreadCount > 0 && (
                    <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-red-600 text-white text-[10px] font-bold font-mono flex items-center justify-center">
                      {unreadCount > 9 ? '9+' : unreadCount}
                    </span>
                  )}
                </button>

                {notifOpen && (
                  <div className="absolute right-0 mt-2 w-80 sm:w-96 bg-white dark:bg-[#111D18] border border-[#DCE5DF] dark:border-[#243B31] rounded-3xl shadow-2xl p-4 z-50 space-y-3">
                    <div className="flex items-center justify-between">
                      <h4 className="text-sm font-bold text-[#0F1E17] dark:text-white">Notifikasi Real-time</h4>
                      {unreadCount > 0 && (
                        <button
                          type="button"
                          onClick={handleMarkAllRead}
                          className="text-xs font-semibold text-[#15803D] dark:text-[#34D399] hover:underline cursor-pointer"
                        >
                          Tandai semua dibaca
                        </button>
                      )}
                    </div>
                    <div className="max-h-72 overflow-y-auto space-y-2 pr-1">
                      {notifications.slice(0, 12).map((n) => {
                        const unread = !n.readBy.includes(user.id);
                        return (
                          <div
                            key={n.id}
                            className={`p-3 rounded-2xl border text-xs ${
                              unread
                                ? 'bg-[#F3FAF5] dark:bg-[#15281F] border-[#C6E4D0] dark:border-[#244A39]'
                                : 'bg-[#FAFBF9] dark:bg-[#0E1814] border-[#E8EFEA] dark:border-[#1E3129]'
                            }`}
                          >
                            <div className="flex items-start justify-between gap-2">
                              <p className="font-bold text-[#0F1E17] dark:text-white">{n.title}</p>
                              {unread && (
                                <button
                                  type="button"
                                  onClick={() => handleMarkRead(n.id)}
                                  className="text-[#15803D] dark:text-[#34D399] cursor-pointer shrink-0"
                                >
                                  <Check className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>
                            <p className="text-[#55695E] dark:text-[#9BB2A5] mt-1">{n.message}</p>
                            <p className="text-[10px] font-mono text-[#55695E] dark:text-[#9BB2A5] mt-1">{n.createdAt}</p>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>

              {/* Quick Export .xlsx */}
              {can('generate_laporan') && (
                <button
                  type="button"
                  onClick={handleQuickExcelExport}
                  className="hidden sm:inline-flex items-center gap-1.5 px-3 py-2 rounded-2xl bg-[#E8F5EC] dark:bg-[#163125] hover:bg-[#D5ECDC] text-[#15803D] dark:text-[#34D399] text-xs font-bold cursor-pointer whitespace-nowrap shrink-0"
                >
                  <Download className="w-3.5 h-3.5" />
                  Export .xlsx
                </button>
              )}

              {/* Primary CTA */}
              {can('input_data') && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingRecord(null);
                    setReferralForRecord(null);
                    setRecordModalAi(false);
                    setRecordModalOpen(true);
                  }}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-2xl bg-[#064E3B] hover:bg-[#053D2E] dark:bg-[#15803D] dark:hover:bg-[#166534] text-white text-xs font-bold cursor-pointer whitespace-nowrap shrink-0"
                >
                  <Plus className="w-4 h-4" />
                  Input Data
                </button>
              )}

              {/* Account Profile Dropdown (Top-Right, always visible) */}
              <div className="relative shrink-0" ref={profileMenuRef}>
                <button
                  type="button"
                  onClick={() => {
                    setNotifOpen(false);
                    setProfileOpen((v) => !v);
                  }}
                  aria-expanded={profileOpen}
                  aria-haspopup="menu"
                  title={`Profil Akun · ${user.namaLengkap}`}
                  className="inline-flex items-center gap-1.5 pl-1 pr-2 py-1 rounded-2xl bg-white dark:bg-[#111D18] border border-[#DCE5DF] dark:border-[#243B31] hover:border-[#15803D] transition-colors cursor-pointer shrink-0"
                >
                  <span className="w-7 h-7 rounded-xl bg-[#064E3B] dark:bg-[#15803D] text-white text-[11px] font-bold flex items-center justify-center shrink-0 select-none">
                    {getInitials(user.namaLengkap)}
                  </span>
                  <ChevronDown
                    className={`w-3.5 h-3.5 text-[#55695E] dark:text-[#9BB2A5] transition-transform ${
                      profileOpen ? 'rotate-180' : ''
                    }`}
                  />
                </button>

                {profileOpen && (
                  <div
                    role="menu"
                    className="absolute right-0 mt-2 w-72 bg-white dark:bg-[#111D18] border border-[#DCE5DF] dark:border-[#243B31] rounded-3xl shadow-2xl p-2 z-50"
                  >
                    {/* User Identity Summary */}
                    <div className="p-3 rounded-2xl bg-[#F6F9F7] dark:bg-[#0D1713] border border-[#E6EEE9] dark:border-[#1E3129] flex items-start gap-3">
                      <div className="w-10 h-10 rounded-2xl bg-[#064E3B] dark:bg-[#15803D] text-white text-sm font-bold flex items-center justify-center shrink-0 select-none">
                        {getInitials(user.namaLengkap)}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-bold text-[#0F1E17] dark:text-white truncate">
                          {user.namaLengkap}
                        </p>
                        <p className="text-[11px] font-mono text-[#55695E] dark:text-[#9BB2A5] truncate">
                          @{user.username}
                        </p>
                        <p className="text-[11px] font-semibold text-[#15803D] dark:text-[#34D399] mt-1 truncate">
                          {ROLE_LABELS[user.role]}
                        </p>
                        <p className="text-[11px] text-[#55695E] dark:text-[#9BB2A5] truncate">
                          {user.unitCode === 'ALL'
                            ? 'Akses Lintas 15 Unit'
                            : UNIT_MAP[user.unitCode]?.shortName || user.unitCode}
                        </p>
                      </div>
                    </div>

                    {/* Menu Actions */}
                    <div className="pt-2 space-y-0.5">
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setProfileOpen(false);
                          setEditProfileOpen(true);
                        }}
                        className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-2xl text-xs font-semibold text-[#0F1E17] dark:text-white hover:bg-[#F3FAF5] dark:hover:bg-[#15281F] transition-colors cursor-pointer"
                      >
                        <UserCog className="w-4 h-4 text-[#15803D] dark:text-[#34D399]" />
                        <span>Edit Profil</span>
                      </button>
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setProfileOpen(false);
                          setChangePassOpen(true);
                        }}
                        className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-2xl text-xs font-semibold text-[#0F1E17] dark:text-white hover:bg-[#F3FAF5] dark:hover:bg-[#15281F] transition-colors cursor-pointer"
                      >
                        <KeyRound className="w-4 h-4 text-[#15803D] dark:text-[#34D399]" />
                        <span>Ubah Password</span>
                      </button>
                    </div>

                    <div className="my-1.5 border-t border-[#E6EEE9] dark:border-[#1E3129]" />

                    <button
                      type="button"
                      role="menuitem"
                      onClick={handleLogout}
                      className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-2xl text-xs font-semibold text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 transition-colors cursor-pointer"
                    >
                      <LogOut className="w-4 h-4" />
                      <span>Keluar</span>
                    </button>
                  </div>
                )}
              </div>
            </div>
          </header>

          {/* Main Scrollable Content */}
          <main className="flex-1 p-4 sm:p-6 lg:p-8 pb-24 md:pb-8 space-y-6 overflow-x-hidden">
            {/* Active User Context Bar (subtle, single line) */}
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#55695E] dark:text-[#9BB2A5]">
              <span>
                RSUD Rengasdengklok · <strong className="text-[#0F1E17] dark:text-white">{user.namaLengkap}</strong> · {ROLE_LABELS[user.role]}
                {user.unitCode !== 'ALL' ? ` · ${UNIT_MAP[user.unitCode].shortName}` : ' · Akses Lintas 15 Unit'}
                {user.unitCode === 'RI' && user.ranapZone ? ` · ${RANAP_ZONE_MAP[user.ranapZone]?.nama}` : ''}
              </span>
              <span className="font-mono">
                {supabaseConfigured ? 'Database: Supabase' : 'Mode Demo Terpadu'} · {filter.periodeTipe === 'Tahunan' ? `Tahun ${filter.tahun}` : filter.periodeTipe === 'Bulanan' ? filter.periodeBulan : `${filter.triwulan} ${filter.tahun}`}
              </span>
            </div>

            {activeTab === 'ringkasan' && (
              <div className="space-y-6">
                <OverviewBento
                  user={user}
                  analytics={analytics}
                  filter={filter}
                  unitScope={unitScope}
                  activeShift={activeShift}
                  records={records}
                  referrals={referrals}
                  notifications={notifications}
                  onQuickInput={(openAi) => {
                    setEditingRecord(null);
                    setReferralForRecord(null);
                    setRecordModalAi(Boolean(openAi));
                    setRecordModalOpen(true);
                  }}
                  onOpenVerify={(rec) => setVerifyingRecord(rec)}
                  onMarkRead={handleMarkRead}
                  onMarkAllRead={handleMarkAllRead}
                  onSelectUnit={(code) => {
                    if (can('akses_lintas_unit')) setUnitScope(code);
                  }}
                  onNavigateTab={(tab) => setActiveTab(tab)}
                  onToast={pushToast}
                />

                {/* 15-Unit Cross-Comparison Matrix (Manajemen / Super Admin viewing ALL) */}
                {unitScope === 'ALL' && (
                  <div className="bg-white dark:bg-[#111D18] border border-[#DCE5DF] dark:border-[#243B31] rounded-3xl p-5 space-y-4">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <div>
                        <h3 className="text-base font-bold text-[#0F1E17] dark:text-white">
                          Ringkasan Performa 15 Unit Pelayanan &amp; Penunjang Medis
                        </h3>
                        <p className="text-xs text-[#55695E] dark:text-[#9BB2A5]">
                          Klik baris unit untuk membuka dashboard khusus unit tersebut
                        </p>
                      </div>
                      <span className="text-xs font-mono text-[#15803D] dark:text-[#34D399] font-semibold">
                        6 Yanmed · 9 Penunjang
                      </span>
                    </div>

                    <div className="overflow-x-auto">
                      <table className="w-full text-left border-collapse text-sm">
                        <thead>
                          <tr className="border-b border-[#DCE5DF] dark:border-[#243B31] text-[11px] font-bold uppercase tracking-wider text-[#55695E] dark:text-[#9BB2A5]">
                            <th className="py-3 px-3">Unit</th>
                            <th className="py-3 px-3">Kategori</th>
                            <th className="py-3 px-3 text-right">Volume</th>
                            <th className="py-3 px-3 text-right">Antrean</th>
                            <th className="py-3 px-3 text-right">Kritis</th>
                            <th className="py-3 px-3 text-right">Rata Durasi</th>
                            <th className="py-3 px-3 text-right">SLA %</th>
                            <th className="py-3 px-3 text-right">Status</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#EEF3F0] dark:divide-[#1D2F27]">
                          {analytics.byUnit.map((u) => (
                            <tr
                              key={u.unitCode}
                              onClick={() => setUnitScope(u.unitCode)}
                              className="hover:bg-[#F3FAF5] dark:hover:bg-[#15241D] cursor-pointer transition-colors"
                            >
                              <td className="py-2.5 px-3 font-semibold text-[#0F1E17] dark:text-white whitespace-nowrap">
                                {u.shortName}
                              </td>
                              <td className="py-2.5 px-3 text-xs text-[#55695E] dark:text-[#9BB2A5] whitespace-nowrap">
                                {u.category}
                              </td>
                              <td className="py-2.5 px-3 text-right font-mono tabular-nums text-[#0F1E17] dark:text-white">{u.total}</td>
                              <td className="py-2.5 px-3 text-right font-mono tabular-nums text-[#55695E] dark:text-[#9BB2A5]">{u.pending}</td>
                              <td className="py-2.5 px-3 text-right font-mono tabular-nums text-red-600 dark:text-red-400">{u.kritis}</td>
                              <td className="py-2.5 px-3 text-right font-mono tabular-nums text-[#55695E] dark:text-[#9BB2A5]">{u.avgMinutes} mnt</td>
                              <td className="py-2.5 px-3 text-right font-mono tabular-nums font-bold text-[#0F1E17] dark:text-white">{formatPct(u.capaianSla)}</td>
                              <td className="py-2.5 px-3 text-right">
                                <span className={`text-xs font-bold ${u.status === 'TERCAPAI' ? 'text-[#15803D] dark:text-[#34D399]' : 'text-amber-600 dark:text-amber-400'}`}>
                                  {u.status}
                                </span>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}

                {/* Full Radiology / Multi-Unit 12-Month Chart.js Analytics Suite */}
                <ChartsSuite analytics={analytics} darkMode={darkMode} />
              </div>
            )}

            {activeTab === 'operasional' && (
              <div className="space-y-4">
                <div className="bg-white dark:bg-[#111D18] border border-[#DCE5DF] dark:border-[#243B31] rounded-3xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                  <div>
                    <h2 className="text-lg font-bold text-[#0F1E17] dark:text-white">
                      Data Operasional {unitScope === 'ALL' ? 'Lintas 15 Unit' : UNIT_MAP[unitScope].name}
                    </h2>
                    <p className="text-xs text-[#55695E] dark:text-[#9BB2A5] mt-0.5">
                      Menampilkan {Math.min(filteredOpsRecords.length, 150)} dari {filteredOpsRecords.length} transaksi tercatat
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <div className="flex items-center bg-[#F3F6F4] dark:bg-[#0B1410] p-1 rounded-2xl border border-[#DCE5DF] dark:border-[#243B31]">
                      {(
                        [
                          ['all', 'Semua'],
                          ['pending', 'Antrean'],
                          ['thorax', 'Mutu Thorax'],
                          ['reject', 'Film Reject'],
                        ] as const
                      ).map(([k, lbl]) => (
                        <button
                          key={k}
                          type="button"
                          onClick={() => setOpsFilter(k)}
                          className={`px-3 py-1.5 rounded-xl text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0 ${
                            opsFilter === k
                              ? 'bg-white dark:bg-[#182922] text-[#15803D] dark:text-[#34D399] shadow-xs'
                              : 'text-[#55695E] dark:text-[#9BB2A5]'
                          }`}
                        >
                          {lbl}
                        </button>
                      ))}
                    </div>

                    <input
                      value={globalSearch}
                      onChange={(e) => setGlobalSearch(e.target.value)}
                      placeholder="Filter nama / RM / tindakan..."
                      className="px-3.5 py-2 rounded-2xl bg-[#F3F6F4] dark:bg-[#0B1410] border border-[#DCE5DF] dark:border-[#243B31] text-xs text-[#0F1E17] dark:text-white xl:hidden"
                    />

                    {can('input_data') && (
                      <button
                        type="button"
                        onClick={() => setSimrsImportOpen(true)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-2xl bg-[#E8F5EC] dark:bg-[#163125] hover:bg-[#D5ECDC] dark:hover:bg-[#1E4432] border border-[#C6E4D0] dark:border-[#244A39] text-[#064E3B] dark:text-[#34D399] text-xs font-bold cursor-pointer whitespace-nowrap shrink-0 transition-colors"
                      >
                        <Sparkles className="w-3.5 h-3.5" />
                        Impor SIMRS (AI)
                      </button>
                    )}
                  </div>
                </div>

                <div className="bg-white dark:bg-[#111D18] border border-[#DCE5DF] dark:border-[#243B31] rounded-3xl overflow-hidden">
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-sm">
                      <thead>
                        <tr className="border-b border-[#DCE5DF] dark:border-[#243B31] text-[11px] font-bold uppercase tracking-wider text-[#55695E] dark:text-[#9BB2A5]">
                          <th className="py-3.5 px-4">ID / Tanggal</th>
                          <th className="py-3.5 px-4">Unit / Shift</th>
                          <th className="py-3.5 px-4">Pasien</th>
                          <th className="py-3.5 px-4">Pemeriksaan / Tindakan</th>
                          <th className="py-3.5 px-4">SLA &amp; Durasi</th>
                          <th className="py-3.5 px-4 text-right">Aksi</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#EEF3F0] dark:divide-[#1D2F27]">
                        {filteredOpsRecords.slice(0, 150).map((rec) => (
                          <tr key={rec.id} className="hover:bg-[#F7FAF8] dark:hover:bg-[#15241D]">
                            <td className="py-3 px-4 align-top">
                              <div className="font-mono text-xs font-semibold text-[#0F1E17] dark:text-white">{rec.id}</div>
                              <div className="text-[11px] text-[#55695E] dark:text-[#9BB2A5] font-mono">{formatDmy(rec.tanggalMasuk)}</div>
                            </td>
                            <td className="py-3 px-4 align-top">
                              <div className="text-xs font-semibold text-[#15803D] dark:text-[#34D399]">{UNIT_MAP[rec.unitCode].shortName}</div>
                              <div className="text-[11px] text-[#55695E] dark:text-[#9BB2A5]">{rec.sif} · {rec.modalitas}</div>
                            </td>
                            <td className="py-3 px-4 align-top">
                              <div className="font-semibold text-[#0F1E17] dark:text-white">{rec.namaPasien}</div>
                              <div className="text-xs text-[#55695E] dark:text-[#9BB2A5] font-mono">
                                {rec.noRm} · <span className="font-sans">{rec.usiaThn}th · {rec.asalPasien}</span>
                              </div>
                            </td>
                            <td className="py-3 px-4 align-top max-w-xs">
                              <div className="font-medium text-[#0F1E17] dark:text-white line-clamp-2">{rec.jenisPemeriksaan}</div>
                              <div className="text-[11px] text-[#55695E] dark:text-[#9BB2A5] mt-0.5">
                                {rec.dpjp}
                                {rec.statusFilm === 'Reject' && <span className="text-red-600 dark:text-red-400 font-semibold"> · Reject ({rec.alasanReject})</span>}
                                {rec.prioritas !== 'Normal' && <span className="text-amber-600 dark:text-amber-400 font-semibold"> · {rec.prioritas}</span>}
                              </div>
                            </td>
                            <td className="py-3 px-4 align-top whitespace-nowrap">
                              <div className="font-mono text-xs text-[#0F1E17] dark:text-white">
                                {rec.waktuDaftar} → {rec.waktuEkspertise || 'Menunggu'}
                              </div>
                              <div
                                className={`text-[11px] font-semibold mt-0.5 ${
                                  rec.statusWaktuTunggu === 'Sesuai Standar'
                                    ? 'text-[#15803D] dark:text-[#34D399]'
                                    : rec.statusWaktuTunggu === 'Melebihi Standar'
                                      ? 'text-red-600 dark:text-red-400'
                                      : 'text-amber-600 dark:text-amber-400'
                                }`}
                              >
                                {rec.durasiMenit !== null ? `${rec.durasiMenit} mnt · ` : ''}{rec.statusWaktuTunggu}
                              </div>
                            </td>
                            <td className="py-3 px-4 align-top text-right">
                              <div className="inline-flex items-center gap-1.5">
                                {!rec.waktuEkspertise && can('verifikasi_hasil') && (
                                  <button
                                    type="button"
                                    title="Verifikasi / Ekspertise"
                                    onClick={() => setVerifyingRecord(rec)}
                                    className="p-1.5 rounded-xl bg-[#E8F5EC] dark:bg-[#163125] text-[#15803D] dark:text-[#34D399] hover:bg-[#15803D] hover:text-white cursor-pointer"
                                  >
                                    <CheckCircle2 className="w-4 h-4" />
                                  </button>
                                )}
                                {can('edit_data') && (
                                  <button
                                    type="button"
                                    title="Edit Data"
                                    onClick={() => {
                                      setEditingRecord(rec);
                                      setReferralForRecord(null);
                                      setRecordModalAi(false);
                                      setRecordModalOpen(true);
                                    }}
                                    className="p-1.5 rounded-xl border border-[#DCE5DF] dark:border-[#243B31] text-[#55695E] hover:text-[#15803D] cursor-pointer"
                                  >
                                    <Pencil className="w-3.5 h-3.5" />
                                  </button>
                                )}
                                {can('hapus_data') && (
                                  <button
                                    type="button"
                                    title="Hapus Data"
                                    onClick={() => setDeleteTarget(rec)}
                                    className="p-1.5 rounded-xl border border-[#DCE5DF] dark:border-[#243B31] text-[#55695E] hover:text-red-600 cursor-pointer"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                )}
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            )}

            {activeTab === 'integrasi' && can('integrasi_rujukan') && (
              <ReferralsView
                referrals={referrals}
                user={user}
                master={master}
                unitScope={unitScope}
                canCreate={can('integrasi_rujukan')}
                canInputRecord={can('input_data')}
                onReferralCreated={(rf) =>
                  setReferrals((prev) => (prev.some((p) => p.id === rf.id) ? prev : [rf, ...prev]))
                }
                onReferralUpdated={(rf) =>
                  setReferrals((prev) => prev.map((p) => (p.id === rf.id ? rf : p)))
                }
                onProcessToRecord={(rf) => {
                  setEditingRecord(null);
                  setReferralForRecord(rf);
                  setRecordModalAi(false);
                  setRecordModalOpen(true);
                }}
                onToast={pushToast}
              />
            )}

            {activeTab === 'laporan' && can('generate_laporan') && (
              <ReportsView
                analytics={analytics}
                filter={filter}
                onFilterChange={setFilter}
                records={records}
                auditLogs={auditLogs}
                reportLogs={reportLogs}
                user={user}
                canIncludeAudit={can('audit_log')}
                onReportLogged={setReportLogs}
                onToast={pushToast}
              />
            )}

            {activeTab === 'master' && can('master_data') && (
              <MasterDataView
                master={master}
                targets={targets}
                onMasterUpdated={setMaster}
                onTargetsUpdated={(nextT) => {
                  setTargets(nextT);
                  refreshAnalytics(unitScope, filter);
                }}
                onToast={pushToast}
              />
            )}

            {activeTab === 'audit' && can('audit_log') && (
              <AuditLogView logs={auditLogs} unitScope={unitScope} />
            )}

            {activeTab === 'igd' && canAccessIgdModule(user) && (
              <IgdView
                user={user}
                master={master}
                refreshTick={igdRefreshTick}
                onOpenTvDisplay={() => setTvState({ open: true, defaultTab: 'igd' })}
                onToast={pushToast}
              />
            )}

            {activeTab === 'ranap' &&
              (user.unitCode === 'ALL' || ['RI', 'IGD', 'VK', 'ICU', 'IBS'].includes(user.unitCode)) && (
                <RanapView
                  user={user}
                  master={master}
                  isDark={darkMode}
                  onOpenTvDisplay={() => setTvState({ open: true, defaultTab: 'ranap' })}
                  onToast={pushToast}
                  refreshTrigger={ranapRefreshTick}
                />
              )}

            {activeTab === 'bdrs' && (user.unitCode === 'ALL' || user.unitCode === 'BDR') && (
              <BdrsView
                user={user}
                master={master}
                isDark={darkMode}
                onToast={pushToast}
                refreshTrigger={bdrsRefreshTick}
              />
            )}

            {activeTab === 'rm' && canAccessRmModule(user) && (
              <RmView
                user={user}
                master={master}
                isDark={darkMode}
                refreshTrigger={rmRefreshTick}
                onToast={pushToast}
              />
            )}

            {activeTab === 'rbac' && can('manajemen_user_role') && (
              <UsersRbacView
                onRbacUpdated={(map) => {
                  if (user && map[user.role]) setPermissions(map[user.role]);
                }}
                onToast={pushToast}
              />
            )}
          </main>
        </div>
      </div>

      {/* Mobile Bottom Navigation */}
      <nav className="md:hidden fixed bottom-0 inset-x-0 bg-white dark:bg-[#111D18] border-t border-[#DCE5DF] dark:border-[#243B31] px-2 py-2 flex items-center justify-around z-40">
        {visibleNav.slice(0, 5).map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.key;
          return (
            <button
              key={item.key}
              type="button"
              onClick={() => setActiveTab(item.key)}
              className={`flex flex-col items-center gap-0.5 px-2 py-1 rounded-xl text-[10px] font-semibold cursor-pointer ${
                active ? 'text-[#15803D] dark:text-[#34D399]' : 'text-[#55695E] dark:text-[#9BB2A5]'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Modals */}
      <RecordModal
        open={recordModalOpen}
        onClose={() => {
          setRecordModalOpen(false);
          setEditingRecord(null);
          setReferralForRecord(null);
        }}
        onSaved={(rec, isEdit) => {
          setRecords((prev) =>
            isEdit ? prev.map((p) => (p.id === rec.id ? rec : p)) : prev.some((p) => p.id === rec.id) ? prev : [rec, ...prev]
          );
          refreshAnalytics(unitScope, filter);
          pushToast(
            isEdit ? `Data ${rec.id} berhasil diperbarui.` : `Data baru ${rec.id} berhasil disimpan.`,
            'success'
          );
        }}
        master={master}
        defaultUnit={modalDefaultUnit}
        canChooseUnit={can('akses_lintas_unit')}
        defaultStaffName={user.namaLengkap}
        editRecord={editingRecord}
        fromReferral={referralForRecord}
        initialOpenAi={recordModalAi}
        onOpenSimrsImport={() => setSimrsImportOpen(true)}
        onToast={pushToast}
      />

      <SimrsImportModal
        open={simrsImportOpen}
        onClose={() => setSimrsImportOpen(false)}
        master={master}
        existingRecords={records}
        defaultUnit={modalDefaultUnit}
        canChooseUnit={can('akses_lintas_unit')}
        defaultStaffName={user.namaLengkap}
        onImported={(res) => {
          if (res.inserted.length > 0) {
            setRecords((prev) => {
              const existingIds = new Set(prev.map((p) => p.id));
              const fresh = res.inserted.filter((r) => !existingIds.has(r.id));
              return [...fresh, ...prev];
            });
            refreshAnalytics(unitScope, filter);
          }
          pushToast(res.message, res.insertedCount > 0 ? 'success' : 'info');
        }}
        onToast={pushToast}
      />

      <VerifyModal
        record={verifyingRecord}
        onClose={() => setVerifyingRecord(null)}
        onUpdated={(rec) => {
          setRecords((prev) => prev.map((p) => (p.id === rec.id ? rec : p)));
          refreshAnalytics(unitScope, filter);
          pushToast(`Verifikasi ${rec.id} selesai (${rec.durasiMenit} mnt · ${rec.statusWaktuTunggu}).`, 'success');
        }}
        onToast={pushToast}
      />

      <ChangePasswordModal
        open={changePassOpen}
        onClose={() => setChangePassOpen(false)}
        username={user.username}
        onToast={pushToast}
      />

      <EditProfileModal
        open={editProfileOpen}
        onClose={() => setEditProfileOpen(false)}
        user={user}
        onUpdated={(updatedUser) => setUser(updatedUser)}
        onToast={pushToast}
      />

      {/* Delete Confirmation Modal (No window.confirm) */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-[#111D18] border border-[#DCE5DF] dark:border-[#243B31] rounded-3xl w-full max-w-sm p-6 space-y-4 shadow-xl">
            <h3 className="text-base font-bold text-[#0F1E17] dark:text-white">Konfirmasi Hapus Data</h3>
            <p className="text-xs text-[#55695E] dark:text-[#9BB2A5] leading-relaxed">
              Anda yakin ingin menghapus transaksi <strong className="font-mono text-[#0F1E17] dark:text-white">{deleteTarget.id}</strong> ({deleteTarget.jenisPemeriksaan})? Snapshot data lama tetap tersimpan secara permanen di Audit Log.
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="px-4 py-2 rounded-xl border border-[#DCE5DF] dark:border-[#243B31] text-xs font-semibold cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleDeleteRecord}
                className="px-4 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-semibold cursor-pointer"
              >
                Ya, Hapus
              </button>
            </div>
          </div>
        </div>
      )}

      {tvState.open && (
        <UnifiedTvDisplay
          defaultTab={tvState.defaultTab}
          isPublic={false}
          onClose={() => setTvState((s) => ({ ...s, open: false }))}
        />
      )}

      <ToastStack toasts={toasts} />
    </div>
  );
}

function getInitials(fullName: string): string {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'U';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

function ToastStack({ toasts }: { toasts: ToastMessage[] }) {
  if (toasts.length === 0) return null;
  return (
    <div className="fixed bottom-16 md:bottom-5 right-5 z-[60] flex flex-col gap-2 max-w-sm">
      {toasts.map((t) => (
        <div
          key={t.id}
          className={`px-4 py-3 rounded-2xl text-xs font-semibold shadow-lg border ${
            t.type === 'success'
              ? 'bg-[#064E3B] text-white border-[#15803D]'
              : t.type === 'error'
                ? 'bg-red-600 text-white border-red-700'
                : 'bg-[#111D18] text-white border-[#243B31]'
          }`}
        >
          {t.text}
        </div>
      ))}
    </div>
  );
}
