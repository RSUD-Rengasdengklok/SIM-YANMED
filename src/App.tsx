/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeftRight,
  Baby,
  BedDouble,
  Bell,
  Check,
  CheckCircle2,
  ChevronDown,
  ClipboardCheck,
  ClipboardList,
  Database,
  Download,
  Droplets,
  Eye,
  EyeOff,
  FileBarChart2,
  FileCheck2,
  FlaskConical,
  HeartPulse,
  KeyRound,
  LayoutGrid,
  LogOut,
  Menu,
  Moon,
  Pencil,
  Plus,
  ScanLine,
  Scissors,
  Search,
  ShieldAlert,
  ShieldCheck,
  Siren,
  Sparkles,
  Stethoscope,
  Sun,
  Trash2,
  UserCog,
  X,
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
import { canAccessPonekModule } from './shared/ponek';
import { canAccessIpiModule, canManageIpiMaster } from './shared/ipi';
import { canAccessRajalModule, canManageRajalMaster } from './shared/rajal';
import { canAccessRadiologiModule } from './shared/radiologi';
import { canAccessIbsModule } from './shared/ibs';
import { canAccessLabModule } from './shared/lab';
import { canAccessRmModule } from './shared/rmCasemix';
import { isTabbedModule, MODULE_SUB_TABS, type TabbedModuleKey } from './shared/moduleNav';
import { useModuleSubTabs } from './hooks/useModuleSubTabs';
import { OpenSubTabsBar } from './components/OpenSubTabsBar';
import { MobileSubMenuDrawer, WorkspaceSidebar } from './components/WorkspaceSidebar';
import { detectActiveShift, formatDmy, formatPct } from './shared/dateUtils';
import { apiFetch, buildFilterQuery, getAuthToken, setAuthToken } from './lib/api';
import { isSupabaseEnabled, supabase } from './lib/supabase';
import { mapDbAudit, mapDbNotification, mapDbRecord, mapDbReferral } from './lib/supabaseService';
import { LoginView } from './components/LoginView';
import { OverviewBento } from './components/OverviewBento';
import { OverviewRightRail } from './components/OverviewRightRail';
import { useOverviewUnitDashboards } from './hooks/useOverviewUnitDashboards';
import { ChangePasswordModal } from './components/ChangePasswordModal';
import { EditProfileModal } from './components/EditProfileModal';
import type { TvSlideTab } from './components/UnifiedTvDisplay';
import type { PiiVaultMap } from './shared/patientPrivacy';
import {
  applyClientPrivacyTransform,
  clearPrivacyUnmaskSession,
  getPrivacyUnlockedAt,
  isPrivacyUnmaskActive,
  PRIVACY_AUTO_LOCK_MS,
  setPrivacyUnmaskSession,
  subscribePrivacySession,
} from './lib/privacySession';

const ChartsSuite = lazy(() =>
  import('./components/ChartsSuite').then((m) => ({ default: m.ChartsSuite }))
);
const RecordModal = lazy(() =>
  import('./components/RecordModal').then((m) => ({ default: m.RecordModal }))
);
const VerifyModal = lazy(() =>
  import('./components/VerifyModal').then((m) => ({ default: m.VerifyModal }))
);
const ReferralsView = lazy(() =>
  import('./components/ReferralsView').then((m) => ({ default: m.ReferralsView }))
);
const ReportsView = lazy(() =>
  import('./components/ReportsView').then((m) => ({ default: m.ReportsView }))
);
const MasterDataView = lazy(() =>
  import('./components/MasterDataView').then((m) => ({ default: m.MasterDataView }))
);
const AuditLogView = lazy(() =>
  import('./components/AuditLogView').then((m) => ({ default: m.AuditLogView }))
);
const UsersRbacView = lazy(() =>
  import('./components/UsersRbacView').then((m) => ({ default: m.UsersRbacView }))
);
const SimrsImportModal = lazy(() =>
  import('./components/SimrsImportModal').then((m) => ({ default: m.SimrsImportModal }))
);
const BdrsView = lazy(() =>
  import('./components/BdrsView').then((m) => ({ default: m.BdrsView }))
);
const RanapView = lazy(() =>
  import('./components/RanapView').then((m) => ({ default: m.RanapView }))
);
const IgdView = lazy(() =>
  import('./components/IgdView').then((m) => ({ default: m.IgdView }))
);
const PonekView = lazy(() =>
  import('./components/PonekView').then((m) => ({ default: m.PonekView }))
);
const IpiView = lazy(() =>
  import('./components/IpiView').then((m) => ({ default: m.IpiView }))
);
const RmView = lazy(() =>
  import('./components/RmView').then((m) => ({ default: m.RmView }))
);
const PmkpView = lazy(() =>
  import('./components/PmkpView').then((m) => ({ default: m.PmkpView }))
);
const RajalView = lazy(() =>
  import('./components/RajalView').then((m) => ({ default: m.RajalView }))
);
const RadiologiView = lazy(() =>
  import('./components/RadiologiView').then((m) => ({ default: m.RadiologiView }))
);
const IbsView = lazy(() =>
  import('./components/IbsView').then((m) => ({ default: m.IbsView }))
);
const LabView = lazy(() =>
  import('./components/LabView').then((m) => ({ default: m.LabView }))
);
const UnifiedTvDisplay = lazy(() =>
  import('./components/UnifiedTvDisplay').then((m) => ({ default: m.UnifiedTvDisplay }))
);

type NavTab =
  | 'ringkasan'
  | 'operasional'
  | 'rajal'
  | 'igd'
  | 'ponek'
  | 'ranap'
  | 'ipi'
  | 'bdrs'
  | 'radiologi'
  | 'ibs'
  | 'laboratorium'
  | 'rm'
  | 'pmkp'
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
  const [expandedModule, setExpandedModule] = useState<string | null>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [bdrsRefreshTick, setBdrsRefreshTick] = useState(0);
  const [ranapRefreshTick, setRanapRefreshTick] = useState(0);
  const [igdRefreshTick, setIgdRefreshTick] = useState(0);
  const [ponekRefreshTick, setPonekRefreshTick] = useState(0);
  const [focusPonekId, setFocusPonekId] = useState<string | null>(null);
  const [ipiRefreshTick, setIpiRefreshTick] = useState(0);
  const [rajalRefreshTick, setRajalRefreshTick] = useState(0);
  const [ibsRefreshTick, setIbsRefreshTick] = useState(0);
  const [labRefreshTick, setLabRefreshTick] = useState(0);
  const [rmRefreshTick, setRmRefreshTick] = useState(0);
  const [pmkpRefreshTick, setPmkpRefreshTick] = useState(0);
  const [tvState, setTvState] = useState<{ open: boolean; defaultTab: TvSlideTab }>({
    open: false,
    defaultTab: 'ranap',
  });
  const [unitScope, setUnitScope] = useState<UnitCode | 'ALL'>('ALL');
  const [recordModalForceUnit, setRecordModalForceUnit] = useState<UnitCode | null>(null);
  const [filter, setFilter] = useState<PeriodFilter>({
    periodeTipe: 'Tahunan',
    tahun: DEFAULT_YEAR,
    periodeBulan: DEFAULT_MONTH,
    triwulan: 'Q1',
    startDate: `${DEFAULT_YEAR}-01-01`,
    endDate: `${DEFAULT_YEAR}-12-31`,
  });

  const [globalSearch, setGlobalSearch] = useState('');
  const [searchOpen, setSearchOpen] = useState(false);
  const [logoFailed, setLogoFailed] = useState(false);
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
  const [privacyUnmasked, setPrivacyUnmasked] = useState(() => isPrivacyUnmaskActive());
  const [privacyModalOpen, setPrivacyModalOpen] = useState(false);
  const [privacyBusy, setPrivacyBusy] = useState(false);
  const [privacyMinutesLeft, setPrivacyMinutesLeft] = useState(15);

  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const wsRef = useRef<WebSocket | null>(null);
  const reconnectTimerRef = useRef<number | null>(null);
  const skipBootstrapAnalyticsRef = useRef(false);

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
        skipBootstrapAnalyticsRef.current = true;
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

  const bumpAllModuleTicks = useCallback(() => {
    setBdrsRefreshTick((n) => n + 1);
    setRanapRefreshTick((n) => n + 1);
    setIgdRefreshTick((n) => n + 1);
    setPonekRefreshTick((n) => n + 1);
    setIpiRefreshTick((n) => n + 1);
    setRajalRefreshTick((n) => n + 1);
    setIbsRefreshTick((n) => n + 1);
    setLabRefreshTick((n) => n + 1);
    setRmRefreshTick((n) => n + 1);
    setPmkpRefreshTick((n) => n + 1);
  }, []);

  const handleLockPrivacy = useCallback(
    async (isAuto = false) => {
      clearPrivacyUnmaskSession();
      setPrivacyUnmasked(false);
      setPrivacyModalOpen(false);
      try {
        if (getAuthToken() && user?.role === 'SUPER_ADMIN') {
          await apiFetch('/api/privacy/lock', { method: 'POST' });
        }
      } catch {
        // Ignore lock audit errors on transient network issues
      }
      bumpAllModuleTicks();
      if (user) {
        await loadBootstrap(unitScope);
      }
      pushToast(
        isAuto
          ? 'Sensor Nama Pasien & NIK otomatis dikunci kembali setelah 15 menit.'
          : 'Sensor Nama Pasien & NIK kembali diaktifkan untuk seluruh tampilan & ekspor.',
        'info'
      );
    },
    [bumpAllModuleTicks, loadBootstrap, pushToast, unitScope, user]
  );

  const handleUnlockPrivacy = useCallback(async () => {
    if (!user || user.role !== 'SUPER_ADMIN' || privacyBusy) return;
    setPrivacyBusy(true);
    try {
      const res = await apiFetch<{
        success: boolean;
        vault: PiiVaultMap;
        entryCount: number;
        unlockedAt: string;
      }>('/api/privacy/unmask', { method: 'POST' });
      setPrivacyUnmaskSession(res.vault || {});
      setPrivacyUnmasked(true);
      setPrivacyMinutesLeft(Math.ceil(PRIVACY_AUTO_LOCK_MS / 60000));
      setPrivacyModalOpen(false);
      bumpAllModuleTicks();
      await loadBootstrap(unitScope);
      pushToast(
        `Mode Buka Sensor aktif untuk sesi Super Admin (${res.entryCount} entri identitas). Otomatis terkunci dalam 15 menit.`,
        'success'
      );
    } catch (err) {
      pushToast(
        err instanceof Error ? err.message : 'Gagal membuka sensor identitas pasien.',
        'error'
      );
    } finally {
      setPrivacyBusy(false);
    }
  }, [bumpAllModuleTicks, loadBootstrap, privacyBusy, pushToast, unitScope, user]);

  // Keep React state synced with in-memory privacy session
  useEffect(() => {
    return subscribePrivacySession(() => {
      setPrivacyUnmasked(isPrivacyUnmaskActive());
    });
  }, []);

  // Auto-lock PII reveal after 15 minutes and update countdown label
  useEffect(() => {
    if (!privacyUnmasked) return;
    if (!user || user.role !== 'SUPER_ADMIN') {
      clearPrivacyUnmaskSession();
      setPrivacyUnmasked(false);
      return;
    }
    const unlockedAt = getPrivacyUnlockedAt() ?? Date.now();
    const updateRemaining = () => {
      const elapsed = Date.now() - unlockedAt;
      const remainingMs = Math.max(0, PRIVACY_AUTO_LOCK_MS - elapsed);
      setPrivacyMinutesLeft(Math.max(1, Math.ceil(remainingMs / 60000)));
      if (remainingMs <= 0) {
        void handleLockPrivacy(true);
      }
    };
    updateRemaining();
    const intervalId = window.setInterval(updateRemaining, 30000);
    const timeoutId = window.setTimeout(() => {
      void handleLockPrivacy(true);
    }, Math.max(1000, PRIVACY_AUTO_LOCK_MS - (Date.now() - unlockedAt)));
    return () => {
      window.clearInterval(intervalId);
      window.clearTimeout(timeoutId);
    };
  }, [privacyUnmasked, user, handleLockPrivacy]);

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
        clearPrivacyUnmaskSession();
        setPrivacyUnmasked(false);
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
    if (skipBootstrapAnalyticsRef.current) {
      skipBootstrapAnalyticsRef.current = false;
      return;
    }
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
            const rec = applyClientPrivacyTransform(
              mapDbRecord(payload.new as Record<string, unknown>),
              '/ws'
            );
            setRecords((prev) => (prev.some((p) => p.id === rec.id) ? prev : [rec, ...prev]));
          } else if (payload.eventType === 'UPDATE') {
            const rec = applyClientPrivacyTransform(
              mapDbRecord(payload.new as Record<string, unknown>),
              '/ws'
            );
            setRecords((prev) => prev.map((p) => (p.id === rec.id ? rec : p)));
          } else if (payload.eventType === 'DELETE') {
            const oldId = String((payload.old as Record<string, unknown>)?.id || '');
            if (oldId) setRecords((prev) => prev.filter((p) => p.id !== oldId));
          }
          refreshAnalytics(unitScope, filter);
        })
        .on('postgres_changes', { event: '*', schema: 'public', table: 'cross_unit_referrals' }, (payload) => {
          if (payload.eventType === 'INSERT') {
            const rf = applyClientPrivacyTransform(
              mapDbReferral(payload.new as Record<string, unknown>),
              '/ws'
            );
            setReferrals((prev) => (prev.some((p) => p.id === rf.id) ? prev : [rf, ...prev]));
          } else if (payload.eventType === 'UPDATE') {
            const rf = applyClientPrivacyTransform(
              mapDbReferral(payload.new as Record<string, unknown>),
              '/ws'
            );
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
            const rec = applyClientPrivacyTransform(msg.payload as ServiceRecord, '/ws');
            setRecords((prev) => (prev.some((p) => p.id === rec.id) ? prev : [rec, ...prev]));
            refreshAnalytics(unitScope, filter);
          } else if (msg.event === 'records:bulk_created') {
            const payload = applyClientPrivacyTransform(
              msg.payload as { records?: ServiceRecord[] },
              '/ws'
            );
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
            const rec = applyClientPrivacyTransform(msg.payload as ServiceRecord, '/ws');
            setRecords((prev) => prev.map((p) => (p.id === rec.id ? rec : p)));
            refreshAnalytics(unitScope, filter);
            setPmkpRefreshTick((n) => n + 1);
          } else if (msg.event === 'bdrs:updated') {
            setBdrsRefreshTick((n) => n + 1);
          } else if (msg.event === 'ranap:updated') {
            setRanapRefreshTick((n) => n + 1);
            setPmkpRefreshTick((n) => n + 1);
          } else if (msg.event === 'igd:updated') {
            setIgdRefreshTick((n) => n + 1);
            setPmkpRefreshTick((n) => n + 1);
          } else if (msg.event === 'ponek:updated') {
            setPonekRefreshTick((n) => n + 1);
            setPmkpRefreshTick((n) => n + 1);
          } else if (msg.event === 'ipi:updated') {
            setIpiRefreshTick((n) => n + 1);
            setPmkpRefreshTick((n) => n + 1);
          } else if (msg.event === 'rajal:updated') {
            setRajalRefreshTick((n) => n + 1);
            setPmkpRefreshTick((n) => n + 1);
          } else if (msg.event === 'ibs:updated') {
            setIbsRefreshTick((n) => n + 1);
          } else if (msg.event === 'lab:updated') {
            setLabRefreshTick((n) => n + 1);
            setPmkpRefreshTick((n) => n + 1);
          } else if (msg.event === 'rm:updated') {
            setRmRefreshTick((n) => n + 1);
            setPmkpRefreshTick((n) => n + 1);
          } else if (msg.event === 'pmkp:updated') {
            setPmkpRefreshTick((n) => n + 1);
          } else if (msg.event === 'record:deleted') {
            const { id } = msg.payload as { id: string };
            setRecords((prev) => prev.filter((p) => p.id !== id));
            refreshAnalytics(unitScope, filter);
            setPmkpRefreshTick((n) => n + 1);
          } else if (msg.event === 'referral:created') {
            const rf = applyClientPrivacyTransform(msg.payload as CrossUnitReferral, '/ws');
            setReferrals((prev) => (prev.some((p) => p.id === rf.id) ? prev : [rf, ...prev]));
          } else if (msg.event === 'referral:updated') {
            const rf = applyClientPrivacyTransform(msg.payload as CrossUnitReferral, '/ws');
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
          } else if (msg.event === 'system:reset') {
            clearPrivacyUnmaskSession();
            setPrivacyUnmasked(false);
            setRecords([]);
            setReferrals([]);
            setNotifications([]);
            setAuditLogs([]);
            setReportLogs([]);
            bumpAllModuleTicks();
            refreshAnalytics(unitScope, filter);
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
    clearPrivacyUnmaskSession();
    setPrivacyUnmasked(false);
    setPrivacyModalOpen(false);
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
    const { exportReportExcel } = await import('./lib/exports');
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

  const canIgdSafe = user ? canAccessIgdModule(user) : false;
  const canRajalSafe = user ? canAccessRajalModule(user) : false;
  const canRanapSafe = user
    ? user.unitCode === 'ALL' || ['RI', 'IGD', 'VK', 'ICU', 'IBS'].includes(user.unitCode)
    : false;
  const canPonekSafe = user ? canAccessPonekModule(user) : false;
  const canIpiSafe = user ? canAccessIpiModule(user) : false;
  const canBdrsSafe = user ? user.unitCode === 'ALL' || user.unitCode === 'BDR' : false;
  const canRadiologiSafe = user ? canAccessRadiologiModule(user) : false;
  const canIbsSafe = user ? canAccessIbsModule(user) : false;
  const canLabSafe = user ? canAccessLabModule(user) : false;
  const canRmSafe = user ? canAccessRmModule(user) : false;

  const allowedSubTabsMap = useMemo<Partial<Record<TabbedModuleKey, string[]>>>(() => {
    if (!user) return {};
    return {
      rajal: MODULE_SUB_TABS.rajal
        .filter((d) => d.key !== 'master' || canManageRajalMaster(user))
        .map((d) => d.key),
      ipi: MODULE_SUB_TABS.ipi
        .filter((d) => d.key !== 'master' || canManageIpiMaster(user))
        .map((d) => d.key),
      radiologi: MODULE_SUB_TABS.radiologi
        .filter(
          (d) =>
            (d.key !== 'laporan' || Boolean(permissions.generate_laporan)) &&
            (d.key !== 'master' || Boolean(permissions.master_data))
        )
        .map((d) => d.key),
    };
  }, [user, permissions.generate_laporan, permissions.master_data]);

  const {
    getModuleState,
    openSubTab,
    closeSubTab,
    closeOtherSubTabs,
    closeAllSubTabs,
    sidebarCollapsed,
    setSidebarCollapsed,
  } = useModuleSubTabs(user?.id, allowedSubTabsMap);

  // Auto-expand the active module in the left sidebar when switching modules
  useEffect(() => {
    if (isTabbedModule(activeTab)) {
      setExpandedModule(activeTab);
    }
  }, [activeTab]);

  const overviewUnitTicks = useMemo(
    () => ({
      rajal: rajalRefreshTick,
      igd: igdRefreshTick,
      ponek: ponekRefreshTick,
      ranap: ranapRefreshTick,
      ipi: ipiRefreshTick,
      bdrs: bdrsRefreshTick,
      ibs: ibsRefreshTick,
      lab: labRefreshTick,
      rm: rmRefreshTick,
    }),
    [
      rajalRefreshTick,
      igdRefreshTick,
      ponekRefreshTick,
      ranapRefreshTick,
      ipiRefreshTick,
      bdrsRefreshTick,
      ibsRefreshTick,
      labRefreshTick,
      rmRefreshTick,
    ]
  );

  const {
    summaries: unitDashboards,
    byUnitCode: unitDashboardsByCode,
    totals: liveOverviewTotals,
    loading: unitDashboardsLoading,
  } = useOverviewUnitDashboards({
    enabled: Boolean(user) && activeTab === 'ringkasan',
    canAccessRajal: canRajalSafe,
    canAccessIgd: canIgdSafe,
    canAccessPonek: canPonekSafe,
    canAccessRanap: canRanapSafe,
    canAccessIpi: canIpiSafe,
    canAccessBdrs: canBdrsSafe,
    canAccessRadiologi: canRadiologiSafe,
    canAccessIbs: canIbsSafe,
    canAccessLab: canLabSafe,
    canAccessRm: canRmSafe,
    analytics,
    unitTicks: overviewUnitTicks,
  });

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
          <Suspense fallback={<TvLoadingOverlay />}>
            <UnifiedTvDisplay
              defaultTab={tvState.defaultTab}
              isPublic={true}
              onClose={() => setTvState((s) => ({ ...s, open: false }))}
            />
          </Suspense>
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

  const canIgd = canAccessIgdModule(user);
  const canPonek = canAccessPonekModule(user);
  const canRajal = canAccessRajalModule(user);
  const canRanap = user.unitCode === 'ALL' || ['RI', 'IGD', 'VK', 'ICU', 'IBS'].includes(user.unitCode);
  const canIpi = canAccessIpiModule(user);
  const canBdrs = user.unitCode === 'ALL' || user.unitCode === 'BDR';
  const canRadiologi = canAccessRadiologiModule(user);
  const canIbs = canAccessIbsModule(user);
  const canLab = canAccessLabModule(user);
  const canRm = canAccessRmModule(user);

  const navItems: Array<{ key: NavTab; label: string; shortLabel: string; icon: typeof LayoutGrid; show: boolean }> = [
    { key: 'ringkasan', label: 'Overview', shortLabel: 'Beranda', icon: LayoutGrid, show: can('dashboard') },
    { key: 'operasional', label: 'Operasional', shortLabel: 'Operasional', icon: ClipboardList, show: can('dashboard') },
    { key: 'rajal', label: 'Rawat Jalan', shortLabel: 'Rawat Jalan', icon: Stethoscope, show: canRajal },
    { key: 'igd', label: 'IGD Umum', shortLabel: 'IGD', icon: Siren, show: canIgd },
    { key: 'ponek', label: 'PONEK & VK', shortLabel: 'PONEK', icon: Baby, show: canPonek },
    { key: 'ranap', label: 'Rawat Inap', shortLabel: 'Rawat Inap', icon: BedDouble, show: canRanap },
    { key: 'ipi', label: 'Intensif & Perina', shortLabel: 'Intensif', icon: HeartPulse, show: canIpi },
    { key: 'bdrs', label: 'BDRS', shortLabel: 'BDRS', icon: Droplets, show: canBdrs },
    { key: 'radiologi', label: 'Radiologi', shortLabel: 'Radiologi', icon: ScanLine, show: canRadiologi },
    { key: 'ibs', label: 'Kamar Operasi (IBS)', shortLabel: 'IBS / OK', icon: Scissors, show: canIbs },
    { key: 'laboratorium', label: 'Laboratorium', shortLabel: 'Lab', icon: FlaskConical, show: canLab },
    { key: 'rm', label: 'Rekam Medis', shortLabel: 'Rekam Medis', icon: FileCheck2, show: canRm },
    { key: 'pmkp', label: 'Mutu PMKP', shortLabel: 'Mutu PMKP', icon: ClipboardCheck, show: can('dashboard') },
    { key: 'integrasi', label: 'Integrasi Rujukan', shortLabel: 'Integrasi', icon: ArrowLeftRight, show: can('integrasi_rujukan') },
    { key: 'laporan', label: 'Pusat Laporan', shortLabel: 'Laporan', icon: FileBarChart2, show: can('generate_laporan') },
    { key: 'master', label: 'Master Data', shortLabel: 'Master', icon: Database, show: can('master_data') },
    { key: 'audit', label: 'Audit Log', shortLabel: 'Audit', icon: ShieldAlert, show: can('audit_log') },
    { key: 'rbac', label: 'Hak Akses', shortLabel: 'Hak Akses', icon: ShieldCheck, show: can('manajemen_user_role') },
  ];

  const visibleNav = navItems.filter((item) => item.show);
  const activeNavMeta = visibleNav.find((item) => item.key === activeTab) || visibleNav[0];
  const modalDefaultUnit: UnitCode =
    recordModalForceUnit ||
    referralForRecord?.toUnit ||
    (unitScope === 'ALL' ? (user.unitCode === 'ALL' ? 'RAD' : user.unitCode) : unitScope);

  const activeSubTabModule: TabbedModuleKey | null = isTabbedModule(activeTab) ? activeTab : null;
  const activeModSubState = activeSubTabModule ? getModuleState(activeSubTabModule) : null;
  const activeModAllowedDefs = activeSubTabModule
    ? MODULE_SUB_TABS[activeSubTabModule].filter((d) => {
        const allowed = allowedSubTabsMap[activeSubTabModule];
        return !allowed || allowed.includes(d.key);
      })
    : [];

  return (
    <div className="min-h-screen bg-[#E6EFE9] dark:bg-[#070E0B] text-[#0F1E17] dark:text-white p-0 md:p-3 lg:p-4 transition-colors">
      {/* Main 3-Column Rounded Workspace Canvas */}
      <div className="max-w-[1480px] mx-auto min-h-[calc(100vh-2rem)] bg-[#F6FAF7] dark:bg-[#0B1410] md:rounded-[28px] border border-[#D4E2D9] dark:border-[#1B2E25] shadow-[0_24px_70px_-28px_rgba(6,78,59,0.2)] flex overflow-hidden">
        {/* Column 1: Expandable Accordion Sidebar / Compact Rail (Desktop) */}
        <WorkspaceSidebar
          visibleNav={visibleNav}
          activeModule={activeTab}
          expandedModule={expandedModule}
          collapsed={sidebarCollapsed}
          logoFailed={logoFailed}
          allowedSubTabsMap={allowedSubTabsMap}
          getModuleState={getModuleState}
          onLogoError={() => setLogoFailed(true)}
          onToggleCollapsed={() => setSidebarCollapsed((v) => !v)}
          onSelectModule={(key) => {
            setActiveTab(key as NavTab);
            if (isTabbedModule(key)) setExpandedModule(key);
          }}
          onToggleExpand={(key) => {
            setExpandedModule((prev) => (prev === key ? null : key));
          }}
          onOpenSubTab={(mod, subKey) => {
            setActiveTab(mod as NavTab);
            setExpandedModule(mod);
            openSubTab(mod, subKey);
          }}
          onOpenChangePass={() => setChangePassOpen(true)}
          onLogout={handleLogout}
        />

        {/* Column 2: Center Workspace Content */}
        <div className="flex-1 min-w-0 flex flex-col bg-[#F6FAF7] dark:bg-[#0B1410]">
          {/* Clean Minimal Single-Row Header */}
          <header className="px-4 sm:px-6 lg:px-8 pt-5 pb-3.5 flex items-center justify-between gap-3 sticky top-0 z-30 bg-[#F6FAF7]/95 dark:bg-[#0B1410]/95 backdrop-blur-xs">
            <div className="flex items-center gap-2.5 min-w-0">
              <button
                type="button"
                onClick={() => setMobileMenuOpen(true)}
                aria-label="Buka menu dan sub-bagian"
                className="md:hidden w-9 h-9 rounded-xl bg-white dark:bg-[#111D18] border border-[#DCE7DF] dark:border-[#243B31] flex items-center justify-center text-[#0F1E17] dark:text-white shrink-0 cursor-pointer"
              >
                <Menu className="w-[18px] h-[18px]" />
              </button>
              <h1 className="text-lg sm:text-[21px] font-bold tracking-tight text-[#0F1E17] dark:text-white whitespace-nowrap truncate">
                {activeNavMeta?.label || 'Overview'}
              </h1>
            </div>

            {/* Minimal Right Utility Controls */}
            <div className="flex items-center gap-2 sm:gap-2.5 ml-auto">
              {/* Expandable Search Input */}
              {searchOpen ? (
                <div className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-white dark:bg-[#111D18] border border-[#DCE7DF] dark:border-[#243B31] w-44 sm:w-56 shadow-xs">
                  <Search className="w-3.5 h-3.5 text-[#55695E] shrink-0" />
                  <input
                    value={globalSearch}
                    onChange={(e) => {
                      setGlobalSearch(e.target.value);
                      if (activeTab === 'ringkasan' && e.target.value.trim().length >= 3) {
                        setActiveTab('operasional');
                      }
                    }}
                    placeholder="Cari No. RM / tindakan..."
                    autoFocus
                    className="bg-transparent text-xs text-[#0F1E17] dark:text-white placeholder:text-[#789083] focus:outline-none w-full"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      setGlobalSearch('');
                      setSearchOpen(false);
                    }}
                    aria-label="Tutup pencarian"
                    className="text-[#789083] hover:text-[#0F1E17] dark:hover:text-white cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setSearchOpen(true)}
                  title="Cari transaksi / No. RM"
                  aria-label="Cari transaksi"
                  className="w-9 h-9 rounded-full hover:bg-[#E7F2EB] dark:hover:bg-[#162720] flex items-center justify-center text-[#0F1E17] dark:text-[#E2F1E8] transition-colors cursor-pointer shrink-0"
                >
                  <Search className="w-[18px] h-[18px]" />
                </button>
              )}

              {/* Unit Switcher (compact, for Manajemen / Super Admin) */}
              {can('akses_lintas_unit') && (
                <select
                  value={unitScope}
                  onChange={(e) => setUnitScope(e.target.value as UnitCode | 'ALL')}
                  aria-label="Pilih Unit Dashboard"
                  className="hidden sm:block px-3 py-1.5 rounded-full bg-white dark:bg-[#111D18] border border-[#DCE7DF] dark:border-[#243B31] text-xs font-semibold text-[#0F1E17] dark:text-white max-w-[165px] cursor-pointer"
                >
                  <option value="ALL">Semua 15 Unit</option>
                  {HOSPITAL_UNITS.map((u) => (
                    <option key={u.code} value={u.code}>
                      {u.shortName}
                    </option>
                  ))}
                </select>
              )}

              {/* Super Admin-Only Patient PII Masking Toggle */}
              {user.role === 'SUPER_ADMIN' && (
                <button
                  type="button"
                  onClick={() => {
                    if (privacyUnmasked) {
                      void handleLockPrivacy(false);
                    } else {
                      setPrivacyModalOpen(true);
                    }
                  }}
                  title={
                    privacyUnmasked
                      ? `Sensor Nama Pasien & NIK sedang terbuka (otomatis terkunci dalam ~${privacyMinutesLeft} menit). Klik untuk mengunci kembali.`
                      : 'Nama Pasien & NIK disensor otomatis. Klik untuk membuka sementara khusus Super Admin.'
                  }
                  className={`inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-full border text-xs font-bold transition-colors cursor-pointer shrink-0 ${
                    privacyUnmasked
                      ? 'bg-amber-50 dark:bg-amber-950/50 border-amber-400 dark:border-amber-600 text-amber-800 dark:text-amber-300 hover:bg-amber-100 dark:hover:bg-amber-900/50'
                      : 'bg-[#F0FAF3] dark:bg-[#12261D] border-[#C6E4D0] dark:border-[#244A39] text-[#15803D] dark:text-[#34D399] hover:bg-[#E1F4E7] dark:hover:bg-[#183427]'
                  }`}
                >
                  {privacyUnmasked ? (
                    <>
                      <Eye className="w-3.5 h-3.5 shrink-0" />
                      <span className="hidden md:inline">Sensor Terbuka · Kunci</span>
                      <span className="text-[10px] font-mono opacity-80">{privacyMinutesLeft}m</span>
                    </>
                  ) : (
                    <>
                      <EyeOff className="w-3.5 h-3.5 shrink-0" />
                      <span className="hidden md:inline">Sensor PII Aktif</span>
                    </>
                  )}
                </button>
              )}

              {/* Notification Bell Dropdown */}
              <div className="relative" ref={notifMenuRef}>
                <button
                  type="button"
                  onClick={() => {
                    setProfileOpen(false);
                    setNotifOpen((v) => !v);
                  }}
                  title="Notifikasi Real-time"
                  aria-label="Notifikasi"
                  className="relative w-9 h-9 rounded-full hover:bg-[#E7F2EB] dark:hover:bg-[#162720] flex items-center justify-center text-[#0F1E17] dark:text-[#E2F1E8] transition-colors cursor-pointer shrink-0"
                >
                  <Bell className="w-[18px] h-[18px]" />
                  {unreadCount > 0 && (
                    <span className="absolute top-1 right-1 min-w-[16px] h-[16px] px-1 rounded-full bg-red-600 text-white text-[9px] font-bold font-mono flex items-center justify-center">
                      {unreadCount > 9 ? '9+' : unreadCount}
                    </span>
                  )}
                </button>

                {notifOpen && (
                  <div className="absolute right-0 mt-2 w-80 sm:w-96 bg-white dark:bg-[#111D18] border border-[#DCE7DF] dark:border-[#243B31] rounded-3xl shadow-2xl p-4 z-50 space-y-3">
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

              {/* Clean Single Theme Icon Button */}
              <button
                type="button"
                onClick={() => setDarkMode((v) => !v)}
                title={darkMode ? 'Beralih ke Mode Terang' : 'Beralih ke Mode Gelap'}
                aria-label="Ubah tema"
                className="w-9 h-9 rounded-full hover:bg-[#E7F2EB] dark:hover:bg-[#162720] flex items-center justify-center text-[#0F1E17] dark:text-[#E2F1E8] transition-colors cursor-pointer shrink-0"
              >
                {darkMode ? <Sun className="w-[18px] h-[18px]" /> : <Moon className="w-[18px] h-[18px]" />}
              </button>

              {/* Non-Overview Utility Actions (Export, Input Data, Profile Dropdown) */}
              {activeTab !== 'ringkasan' && (
                <>
                  {can('generate_laporan') && (
                    <button
                      type="button"
                      onClick={handleQuickExcelExport}
                      className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#E8F5EC] dark:bg-[#163125] hover:bg-[#D5ECDC] dark:hover:bg-[#1E4432] text-[#15803D] dark:text-[#34D399] text-xs font-bold cursor-pointer whitespace-nowrap shrink-0 transition-colors"
                    >
                      <Download className="w-3.5 h-3.5" />
                      Export
                    </button>
                  )}

                  {can('input_data') && (
                    <button
                      type="button"
                      onClick={() => {
                        setEditingRecord(null);
                        setReferralForRecord(null);
                        setRecordModalAi(false);
                        setRecordModalOpen(true);
                      }}
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#064E3B] hover:bg-[#053D2E] dark:bg-[#15803D] dark:hover:bg-[#166534] text-white text-xs font-bold cursor-pointer whitespace-nowrap shrink-0 transition-colors"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      Input Data
                    </button>
                  )}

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
                      className="inline-flex items-center gap-1.5 pl-1 pr-2 py-1 rounded-full bg-white dark:bg-[#111D18] border border-[#DCE7DF] dark:border-[#243B31] hover:border-[#15803D] transition-colors cursor-pointer shrink-0"
                    >
                      <span className="w-7 h-7 rounded-full bg-[#064E3B] dark:bg-[#15803D] text-white text-[11px] font-bold flex items-center justify-center shrink-0 select-none">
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
                        className="absolute right-0 mt-2 w-72 bg-white dark:bg-[#111D18] border border-[#DCE7DF] dark:border-[#243B31] rounded-3xl shadow-2xl p-2 z-50"
                      >
                        <div className="p-3 rounded-2xl bg-[#F6FAF7] dark:bg-[#0D1713] border border-[#E6EEE9] dark:border-[#1E3129] flex items-start gap-3">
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
                              {user.unitCode === 'RI' && user.ranapZone ? ` · ${RANAP_ZONE_MAP[user.ranapZone]?.nama}` : ''}
                            </p>
                          </div>
                        </div>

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
                </>
              )}
            </div>
          </header>

          {/* Flexible Open Sub-Tabs Bar (Active Tabbed Module Only) */}
          {activeSubTabModule && activeModSubState && (
            <OpenSubTabsBar
              tabs={activeModAllowedDefs}
              openTabs={activeModSubState.openTabs}
              activeTab={activeModSubState.activeTab}
              onSelect={(subKey) => openSubTab(activeSubTabModule, subKey)}
              onClose={(subKey) => closeSubTab(activeSubTabModule, subKey)}
              onCloseOthers={() => closeOtherSubTabs(activeSubTabModule)}
              onCloseAll={() => closeAllSubTabs(activeSubTabModule)}
            />
          )}

          {/* Main Scrollable Content */}
          <main className="flex-1 px-4 sm:px-6 lg:px-8 pb-24 md:pb-8 pt-4 space-y-6 overflow-x-hidden">
            {activeTab === 'ringkasan' && (
              <div className="space-y-8">
                <OverviewBento
                  user={user}
                  analytics={analytics}
                  filter={filter}
                  unitScope={unitScope}
                  activeShift={activeShift}
                  records={records}
                  referrals={referrals}
                  unitDashboards={unitDashboards}
                  unitDashboardsLoading={unitDashboardsLoading}
                  canAccessRajal={canRajal}
                  canAccessIgd={canIgd}
                  canAccessRanap={canRanap}
                  canAccessIpi={canIpi}
                  canAccessBdrs={canBdrs}
                  canAccessRadiologi={canRadiologi}
                  canAccessIbs={canIbs}
                  canAccessLab={canLab}
                  canAccessRm={canRm}
                  canAccessIntegrasi={can('integrasi_rujukan')}
                  canAccessLaporan={can('generate_laporan')}
                  canAccessMaster={can('master_data')}
                  canInputData={can('input_data')}
                  onQuickInput={(openAi) => {
                    setEditingRecord(null);
                    setReferralForRecord(null);
                    setRecordModalForceUnit(null);
                    setRecordModalAi(Boolean(openAi));
                    setRecordModalOpen(true);
                  }}
                  onOpenVerify={(rec) => setVerifyingRecord(rec)}
                  onNavigateTab={(tab) => setActiveTab(tab)}
                  onOpenTvDisplay={(tab) => setTvState({ open: true, defaultTab: tab || 'ranap' })}
                  onToast={pushToast}
                />

                {/* Mobile/Tablet Right Rail Flow */}
                <div className="lg:hidden rounded-[24px] overflow-hidden border border-[#DCE7DF] dark:border-[#1D3027]">
                  <OverviewRightRail
                    user={user}
                    analytics={analytics}
                    records={records}
                    unitScope={unitScope}
                    unitDashboardsByCode={unitDashboardsByCode}
                    liveTotals={liveOverviewTotals}
                    canCrossUnit={can('akses_lintas_unit')}
                    canQuickInput={can('input_data')}
                    canAccessRadiologi={canRadiologi}
                    canAccessIbs={canIbs}
                    canAccessLab={canLab}
                    onSelectUnit={(code) => {
                      if (can('akses_lintas_unit')) setUnitScope(code);
                    }}
                    onOpenModule={(tab) => setActiveTab(tab)}
                    onQuickInput={() => {
                      setEditingRecord(null);
                      setReferralForRecord(null);
                      setRecordModalAi(false);
                      setRecordModalOpen(true);
                    }}
                    onOpenVerify={(rec) => setVerifyingRecord(rec)}
                    onEditProfile={() => setEditProfileOpen(true)}
                  />
                </div>

                {/* 15-Unit Cross-Comparison Matrix (Below fold, RSUD Emerald styling) */}
                {unitScope === 'ALL' && (
                  <section className="space-y-4">
                    <div className="flex items-center gap-4">
                      <h3 className="text-[16px] font-bold text-[#0F1E17] dark:text-white whitespace-nowrap">
                        Performa 15 Unit Pelayanan
                      </h3>
                      <div className="flex-1 h-px bg-[#DCE7DF] dark:bg-[#1E3129]" />
                      <span className="text-xs font-mono text-[#15803D] dark:text-[#34D399] font-semibold whitespace-nowrap">
                        6 Yanmed · 9 Penunjang
                      </span>
                    </div>

                    <div className="bg-white dark:bg-[#111D18] border border-[#DCE7DF] dark:border-[#243B31] rounded-[24px] p-4 sm:p-5 overflow-x-auto">
                      <table className="w-full text-left border-collapse text-sm">
                        <thead>
                          <tr className="border-b border-[#E6EFE9] dark:border-[#243B31] text-[11px] font-semibold text-[#55695E] dark:text-[#9BB2A5]">
                            <th className="py-2.5 px-3">Unit</th>
                            <th className="py-2.5 px-3">Kategori</th>
                            <th className="py-2.5 px-3 text-right">Volume</th>
                            <th className="py-2.5 px-3 text-right">Antrean</th>
                            <th className="py-2.5 px-3 text-right">Kritis</th>
                            <th className="py-2.5 px-3 text-right">Rata Durasi</th>
                            <th className="py-2.5 px-3 text-right">SLA %</th>
                            <th className="py-2.5 px-3 text-right">Status</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#EEF4F0] dark:divide-[#1D2F27]">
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
                  </section>
                )}

                {/* Full Multi-Unit 12-Month Chart.js Analytics Suite */}
                <Suspense fallback={<ChartLoadingSkeleton />}>
                  <ChartsSuite analytics={analytics} darkMode={darkMode} />
                </Suspense>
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

            <Suspense fallback={<ModuleLoadingSkeleton />}>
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
                  externalActiveSubTab={getModuleState('master').activeTab}
                  externalOpenSubTabs={getModuleState('master').openTabs}
                  onExternalSubTabChange={(t) => openSubTab('master', t)}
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
                  onOpenPonekModule={
                    canPonek
                      ? (id) => {
                          setFocusPonekId(id || null);
                          setActiveTab('ponek');
                          if (id) openSubTab('ponek', 'board');
                        }
                      : undefined
                  }
                  onToast={pushToast}
                  externalActiveSubTab={getModuleState('igd').activeTab}
                  externalOpenSubTabs={getModuleState('igd').openTabs}
                  onExternalSubTabChange={(t) => openSubTab('igd', t)}
                />
              )}

              {activeTab === 'ponek' && canPonek && (
                <PonekView
                  user={user}
                  refreshTick={ponekRefreshTick}
                  focusPonekId={focusPonekId}
                  onFocusHandled={() => setFocusPonekId(null)}
                  onDataChanged={() => {
                    setPonekRefreshTick((n) => n + 1);
                    setIgdRefreshTick((n) => n + 1);
                    setPmkpRefreshTick((n) => n + 1);
                  }}
                  onOpenTvDisplay={() => setTvState({ open: true, defaultTab: 'ponek' })}
                  onToast={pushToast}
                  externalActiveSubTab={getModuleState('ponek').activeTab}
                  externalOpenSubTabs={getModuleState('ponek').openTabs}
                  onExternalSubTabChange={(t) => openSubTab('ponek', t)}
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
                    externalActiveSubTab={getModuleState('ranap').activeTab}
                    externalOpenSubTabs={getModuleState('ranap').openTabs}
                    onExternalSubTabChange={(t) => openSubTab('ranap', t)}
                  />
                )}

              {activeTab === 'ipi' && canIpi && (
                <IpiView
                  user={user}
                  master={master}
                  refreshTrigger={ipiRefreshTick}
                  onOpenTvDisplay={() => setTvState({ open: true, defaultTab: 'ipi' })}
                  onToast={pushToast}
                  externalActiveSubTab={getModuleState('ipi').activeTab}
                  externalOpenSubTabs={getModuleState('ipi').openTabs}
                  onExternalSubTabChange={(t) => openSubTab('ipi', t)}
                />
              )}

              {activeTab === 'bdrs' && (user.unitCode === 'ALL' || user.unitCode === 'BDR') && (
                <BdrsView
                  user={user}
                  master={master}
                  isDark={darkMode}
                  onToast={pushToast}
                  refreshTrigger={bdrsRefreshTick}
                  externalActiveSubTab={getModuleState('bdrs').activeTab}
                  externalOpenSubTabs={getModuleState('bdrs').openTabs}
                  onExternalSubTabChange={(t) => openSubTab('bdrs', t)}
                />
              )}

              {activeTab === 'radiologi' && canRadiologi && (
                <RadiologiView
                  user={user}
                  records={records}
                  master={master}
                  targets={targets}
                  reportLogs={reportLogs}
                  darkMode={darkMode}
                  canInput={can('input_data')}
                  canEdit={can('edit_data')}
                  canDelete={can('hapus_data')}
                  canVerify={can('verifikasi_hasil')}
                  canGenerateReport={can('generate_laporan')}
                  canManageMaster={can('master_data')}
                  onInputNew={() => {
                    setEditingRecord(null);
                    setReferralForRecord(null);
                    setRecordModalForceUnit('RAD');
                    setRecordModalAi(false);
                    setRecordModalOpen(true);
                  }}
                  onEditRecord={(rec) => {
                    setEditingRecord(rec);
                    setReferralForRecord(null);
                    setRecordModalForceUnit('RAD');
                    setRecordModalAi(false);
                    setRecordModalOpen(true);
                  }}
                  onVerifyRecord={(rec) => setVerifyingRecord(rec)}
                  onDeleteRecord={(rec) => setDeleteTarget(rec)}
                  onMasterUpdated={setMaster}
                  onTargetsUpdated={(nextT) => {
                    setTargets(nextT);
                    refreshAnalytics(unitScope, filter);
                  }}
                  onReportLogsUpdated={setReportLogs}
                  onToast={pushToast}
                  externalActiveSubTab={getModuleState('radiologi').activeTab}
                  externalOpenSubTabs={getModuleState('radiologi').openTabs}
                  onExternalSubTabChange={(t) => openSubTab('radiologi', t)}
                />
              )}

              {activeTab === 'ibs' && canIbs && (
                <IbsView
                  user={user}
                  refreshTrigger={ibsRefreshTick}
                  onOpenTvDisplay={() => setTvState({ open: true, defaultTab: 'ibs' })}
                  externalActiveSubTab={getModuleState('ibs').activeTab}
                  externalOpenSubTabs={getModuleState('ibs').openTabs}
                  onExternalSubTabChange={(t) => openSubTab('ibs', t)}
                />
              )}

              {activeTab === 'laboratorium' && canLab && (
                <LabView
                  user={user}
                  refreshTick={labRefreshTick}
                  onOpenTvDisplay={() => setTvState({ open: true, defaultTab: 'lab' })}
                  onToast={pushToast}
                  externalActiveSubTab={getModuleState('laboratorium').activeTab}
                  externalOpenSubTabs={getModuleState('laboratorium').openTabs}
                  onExternalSubTabChange={(t) => openSubTab('laboratorium', t)}
                />
              )}

              {activeTab === 'rm' && canAccessRmModule(user) && (
                <RmView
                  user={user}
                  master={master}
                  isDark={darkMode}
                  refreshTrigger={rmRefreshTick}
                  onToast={pushToast}
                  externalActiveSubTab={getModuleState('rm').activeTab}
                  externalOpenSubTabs={getModuleState('rm').openTabs}
                  onExternalSubTabChange={(t) => openSubTab('rm', t)}
                />
              )}

              {activeTab === 'pmkp' && can('dashboard') && (
                <PmkpView
                  user={user}
                  isDark={darkMode}
                  refreshTrigger={pmkpRefreshTick}
                  onToast={pushToast}
                  externalActiveSubTab={getModuleState('pmkp').activeTab}
                  externalOpenSubTabs={getModuleState('pmkp').openTabs}
                  onExternalSubTabChange={(t) => openSubTab('pmkp', t)}
                />
              )}

              {activeTab === 'rajal' && canRajal && (
                <RajalView
                  user={user}
                  refreshTrigger={rajalRefreshTick}
                  onOpenTvDisplay={() => setTvState({ open: true, defaultTab: 'rajal' })}
                  onToast={pushToast}
                  externalActiveSubTab={getModuleState('rajal').activeTab}
                  externalOpenSubTabs={getModuleState('rajal').openTabs}
                  onExternalSubTabChange={(t) => openSubTab('rajal', t)}
                />
              )}

              {activeTab === 'rbac' && can('manajemen_user_role') && (
                <UsersRbacView
                  currentUser={user}
                  onRbacUpdated={(map) => {
                    if (user && map[user.role]) setPermissions(map[user.role]);
                  }}
                  onFreshHospitalReset={async () => {
                    setRecords([]);
                    setReferrals([]);
                    setNotifications([]);
                    setAuditLogs([]);
                    setReportLogs([]);
                    setBdrsRefreshTick((n) => n + 1);
                    setRanapRefreshTick((n) => n + 1);
                    setIgdRefreshTick((n) => n + 1);
                    setPonekRefreshTick((n) => n + 1);
                    setIpiRefreshTick((n) => n + 1);
                    setRajalRefreshTick((n) => n + 1);
                    setIbsRefreshTick((n) => n + 1);
                    setLabRefreshTick((n) => n + 1);
                    setRmRefreshTick((n) => n + 1);
                    setPmkpRefreshTick((n) => n + 1);
                    await loadBootstrap(unitScope);
                  }}
                  onToast={pushToast}
                />
              )}
            </Suspense>
          </main>
        </div>

        {/* Column 3: Right Contextual Profile & Unit Directory Rail (Desktop, Overview tab) */}
        {activeTab === 'ringkasan' && (
          <div className="hidden lg:flex">
            <OverviewRightRail
              user={user}
              analytics={analytics}
              records={records}
              unitScope={unitScope}
              unitDashboardsByCode={unitDashboardsByCode}
              liveTotals={liveOverviewTotals}
              canCrossUnit={can('akses_lintas_unit')}
              canQuickInput={can('input_data')}
              canAccessRadiologi={canRadiologi}
              canAccessIbs={canIbs}
              canAccessLab={canLab}
              onSelectUnit={(code) => {
                if (can('akses_lintas_unit')) setUnitScope(code);
              }}
              onOpenModule={(tab) => setActiveTab(tab)}
              onQuickInput={() => {
                setEditingRecord(null);
                setReferralForRecord(null);
                setRecordModalAi(false);
                setRecordModalOpen(true);
              }}
              onOpenVerify={(rec) => setVerifyingRecord(rec)}
              onEditProfile={() => setEditProfileOpen(true)}
            />
          </div>
        )}
      </div>

      {/* Mobile Bottom Navigation */}
      <nav className="md:hidden fixed bottom-0 inset-x-0 bg-[#FBFDFB] dark:bg-[#0E1813] border-t border-[#DCE7DF] dark:border-[#1B2D25] px-2 py-2 flex items-center justify-around z-40">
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
              <span>{item.shortLabel}</span>
            </button>
          );
        })}
      </nav>

      <MobileSubMenuDrawer
        open={mobileMenuOpen}
        onClose={() => setMobileMenuOpen(false)}
        visibleNav={visibleNav}
        activeModule={activeTab}
        allowedSubTabsMap={allowedSubTabsMap}
        getModuleState={getModuleState}
        onSelectModule={(key) => {
          setActiveTab(key as NavTab);
          if (isTabbedModule(key)) setExpandedModule(key);
        }}
        onOpenSubTab={(mod, subKey) => {
          setActiveTab(mod as NavTab);
          setExpandedModule(mod);
          openSubTab(mod, subKey);
        }}
      />

      {/* Modals (lazy-loaded on first open) */}
      {recordModalOpen && (
        <Suspense fallback={null}>
          <RecordModal
            open={recordModalOpen}
            onClose={() => {
              setRecordModalOpen(false);
              setEditingRecord(null);
              setReferralForRecord(null);
              setRecordModalForceUnit(null);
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
            canChooseUnit={recordModalForceUnit ? false : can('akses_lintas_unit')}
            defaultStaffName={user.namaLengkap}
            editRecord={editingRecord}
            fromReferral={referralForRecord}
            initialOpenAi={recordModalAi}
            onOpenSimrsImport={() => setSimrsImportOpen(true)}
            onToast={pushToast}
          />
        </Suspense>
      )}

      {simrsImportOpen && (
        <Suspense fallback={null}>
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
        </Suspense>
      )}

      {verifyingRecord && (
        <Suspense fallback={null}>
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
        </Suspense>
      )}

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

      {/* Super Admin PII Unmask Confirmation Modal */}
      {privacyModalOpen && user.role === 'SUPER_ADMIN' && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-[#111D18] border border-[#DCE5DF] dark:border-[#243B31] rounded-3xl w-full max-w-md p-6 space-y-4 shadow-xl">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-2xl bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 flex items-center justify-center shrink-0">
                <ShieldAlert className="w-5 h-5" />
              </div>
              <div className="space-y-1">
                <h3 className="text-base font-bold text-[#0F1E17] dark:text-white">
                  Buka Sensor Nama Pasien & NIK?
                </h3>
                <p className="text-xs text-[#55695E] dark:text-[#9BB2A5] leading-relaxed">
                  Secara bawaan seluruh Nama Pasien dan NIK disensor (contoh:{' '}
                  <span className="font-mono font-semibold text-[#0F1E17] dark:text-white">Tn. Ah*** Su*****</span>{' '}
                  &amp;{' '}
                  <span className="font-mono font-semibold text-[#0F1E17] dark:text-white">3215********0001</span>),
                  sementara No. RM tetap utuh.
                </p>
              </div>
            </div>

            <div className="rounded-2xl bg-[#F6FAF7] dark:bg-[#0D1713] border border-[#E6EEE9] dark:border-[#1E3129] p-3.5 text-xs text-[#3C5147] dark:text-[#B4C8BC] space-y-1.5">
              <p>• Hanya berlaku sementara pada sesi Super Admin Anda (tidak memengaruhi layar pengguna lain).</p>
              <p>• Seluruh tampilan modul serta unduhan PDF/Excel/CSV akan menampilkan identitas asli selama mode ini aktif.</p>
              <p>• Aktivitas pembukaan sensor dicatat otomatis pada <strong>Audit Log</strong> dan terkunci otomatis setelah <strong>15 menit</strong> atau saat logout.</p>
            </div>

            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                disabled={privacyBusy}
                onClick={() => setPrivacyModalOpen(false)}
                className="px-4 py-2 rounded-xl border border-[#DCE5DF] dark:border-[#243B31] text-xs font-semibold text-[#0F1E17] dark:text-white cursor-pointer disabled:opacity-50"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={privacyBusy}
                onClick={() => void handleUnlockPrivacy()}
                className="px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold cursor-pointer disabled:opacity-60 inline-flex items-center gap-1.5"
              >
                <Eye className="w-3.5 h-3.5" />
                {privacyBusy ? 'Membuka Brankas...' : 'Ya, Buka Sensor Sementara'}
              </button>
            </div>
          </div>
        </div>
      )}

      {tvState.open && (
        <Suspense fallback={<TvLoadingOverlay />}>
          <UnifiedTvDisplay
            defaultTab={tvState.defaultTab}
            isPublic={false}
            onClose={() => setTvState((s) => ({ ...s, open: false }))}
          />
        </Suspense>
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

function ModuleLoadingSkeleton() {
  return (
    <div className="space-y-4 animate-pulse" aria-label="Memuat modul">
      <div className="h-24 rounded-3xl bg-white/80 dark:bg-[#111D18] border border-[#DCE5DF] dark:border-[#243B31]" />
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {[0, 1, 2, 3].map((i) => (
          <div
            key={i}
            className="h-28 rounded-2xl bg-white/80 dark:bg-[#111D18] border border-[#DCE5DF] dark:border-[#243B31]"
          />
        ))}
      </div>
      <div className="h-72 rounded-3xl bg-white/80 dark:bg-[#111D18] border border-[#DCE5DF] dark:border-[#243B31]" />
    </div>
  );
}

function ChartLoadingSkeleton() {
  return (
    <div className="h-64 rounded-3xl bg-white/80 dark:bg-[#111D18] border border-[#DCE5DF] dark:border-[#243B31] animate-pulse" />
  );
}

function TvLoadingOverlay() {
  return (
    <div className="fixed inset-0 z-50 bg-[#0A130F] flex items-center justify-center">
      <p className="text-sm font-semibold text-[#9BB2A5]">Memuat Layar TV Informasi...</p>
    </div>
  );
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
