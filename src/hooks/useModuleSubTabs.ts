import { useCallback, useEffect, useState } from 'react';
import {
  MODULE_SUB_TABS,
  TABBED_MODULE_KEYS,
  type TabbedModuleKey,
} from '../shared/moduleNav';

export interface ModuleTabState {
  openTabs: string[];
  activeTab: string | null;
}

export type WorkspaceSubTabsState = Record<TabbedModuleKey, ModuleTabState>;

const STORAGE_PREFIX = 'simyanmed_subtabs_v1';
const SIDEBAR_COLLAPSED_KEY = 'simyanmed_sidebar_collapsed_v1';

function buildDefaultState(): WorkspaceSubTabsState {
  const out = {} as WorkspaceSubTabsState;
  for (const mod of TABBED_MODULE_KEYS) {
    const firstKey = MODULE_SUB_TABS[mod][0]?.key ?? null;
    out[mod] = {
      openTabs: firstKey ? [firstKey] : [],
      activeTab: firstKey,
    };
  }
  return out;
}

function sanitizeModuleState(
  moduleKey: TabbedModuleKey,
  raw: Partial<ModuleTabState> | undefined,
  allowedKeys?: Set<string>
): ModuleTabState {
  const validKeys = new Set(MODULE_SUB_TABS[moduleKey].map((d) => d.key));
  const isAllowed = (k: string) => validKeys.has(k) && (!allowedKeys || allowedKeys.has(k));

  if (!raw || !Array.isArray(raw.openTabs)) {
    const first = MODULE_SUB_TABS[moduleKey].find((d) => isAllowed(d.key))?.key ?? null;
    return { openTabs: first ? [first] : [], activeTab: first };
  }

  const dedup: string[] = [];
  for (const k of raw.openTabs) {
    if (typeof k === 'string' && isAllowed(k) && !dedup.includes(k)) {
      dedup.push(k);
    }
  }

  if (dedup.length === 0) {
    return { openTabs: [], activeTab: null };
  }

  const activeTab =
    typeof raw.activeTab === 'string' && dedup.includes(raw.activeTab)
      ? raw.activeTab
      : dedup[0];

  return { openTabs: dedup, activeTab };
}

function readStoredState(userId: string | null | undefined): WorkspaceSubTabsState {
  if (!userId) return buildDefaultState();
  try {
    const raw = window.localStorage.getItem(`${STORAGE_PREFIX}:${userId}`);
    if (!raw) return buildDefaultState();
    const parsed = JSON.parse(raw) as Partial<Record<TabbedModuleKey, Partial<ModuleTabState>>>;
    const out = {} as WorkspaceSubTabsState;
    for (const mod of TABBED_MODULE_KEYS) {
      out[mod] = sanitizeModuleState(mod, parsed?.[mod]);
    }
    return out;
  } catch {
    return buildDefaultState();
  }
}

export function useModuleSubTabs(
  userId: string | null | undefined,
  allowedMap: Partial<Record<TabbedModuleKey, string[]>>
) {
  const [state, setState] = useState<WorkspaceSubTabsState>(() => readStoredState(userId));
  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem(SIDEBAR_COLLAPSED_KEY) === '1';
    } catch {
      return false;
    }
  });

  // Reload state when user changes (e.g. logout/login different account)
  useEffect(() => {
    setState(readStoredState(userId));
  }, [userId]);

  // Persist sub-tab workspace state to localStorage
  useEffect(() => {
    if (!userId) return;
    try {
      window.localStorage.setItem(`${STORAGE_PREFIX}:${userId}`, JSON.stringify(state));
    } catch {
      // Ignore storage quota / privacy mode errors
    }
  }, [userId, state]);

  // Persist sidebar collapsed state
  useEffect(() => {
    try {
      window.localStorage.setItem(SIDEBAR_COLLAPSED_KEY, sidebarCollapsed ? '1' : '0');
    } catch {
      // Ignore
    }
  }, [sidebarCollapsed]);

  const getModuleState = useCallback(
    (moduleKey: TabbedModuleKey): ModuleTabState => {
      const allowed = allowedMap[moduleKey];
      const allowedSet = allowed ? new Set(allowed) : undefined;
      return sanitizeModuleState(moduleKey, state[moduleKey], allowedSet);
    },
    [state, allowedMap]
  );

  const openSubTab = useCallback((moduleKey: TabbedModuleKey, subTabKey: string) => {
    const valid = MODULE_SUB_TABS[moduleKey].some((d) => d.key === subTabKey);
    if (!valid) return;
    setState((prev) => {
      const current = prev[moduleKey] ?? { openTabs: [], activeTab: null };
      const openTabs = current.openTabs.includes(subTabKey)
        ? current.openTabs
        : [...current.openTabs, subTabKey];
      if (current.activeTab === subTabKey && openTabs.length === current.openTabs.length) {
        return prev;
      }
      return {
        ...prev,
        [moduleKey]: {
          openTabs,
          activeTab: subTabKey,
        },
      };
    });
  }, []);

  const closeSubTab = useCallback(
    (moduleKey: TabbedModuleKey, subTabKey: string) => {
      setState((prev) => {
        const current = prev[moduleKey];
        if (!current) return prev;
        const idx = current.openTabs.indexOf(subTabKey);
        if (idx === -1) return prev;
        const nextOpen = current.openTabs.filter((k) => k !== subTabKey);
        let nextActive = current.activeTab;
        if (current.activeTab === subTabKey) {
          if (nextOpen.length === 0) {
            nextActive = null;
          } else {
            nextActive = nextOpen[Math.min(idx, nextOpen.length - 1)];
          }
        }
        return {
          ...prev,
          [moduleKey]: {
            openTabs: nextOpen,
            activeTab: nextActive,
          },
        };
      });
    },
    []
  );

  const closeOtherSubTabs = useCallback(
    (moduleKey: TabbedModuleKey) => {
      setState((prev) => {
        const current = prev[moduleKey];
        if (!current || !current.activeTab) return prev;
        if (current.openTabs.length <= 1) return prev;
        return {
          ...prev,
          [moduleKey]: {
            openTabs: [current.activeTab],
            activeTab: current.activeTab,
          },
        };
      });
    },
    []
  );

  const closeAllSubTabs = useCallback((moduleKey: TabbedModuleKey) => {
    setState((prev) => ({
      ...prev,
      [moduleKey]: {
        openTabs: [],
        activeTab: null,
      },
    }));
  }, []);

  return {
    getModuleState,
    openSubTab,
    closeSubTab,
    closeOtherSubTabs,
    closeAllSubTabs,
    sidebarCollapsed,
    setSidebarCollapsed,
  };
}
