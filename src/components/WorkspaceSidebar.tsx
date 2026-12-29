import type { ComponentType } from 'react';
import {
  ChevronDown,
  ChevronRight,
  KeyRound,
  LogOut,
  PanelLeftClose,
  PanelLeftOpen,
  X,
} from 'lucide-react';
import rsudLogo from '../assets/images/logo-rsud-rengasdengklok.png';
import {
  isTabbedModule,
  MODULE_SUB_TABS,
  type TabbedModuleKey,
} from '../shared/moduleNav';
import type { ModuleTabState } from '../hooks/useModuleSubTabs';

export interface SidebarNavItem {
  key: string;
  label: string;
  shortLabel: string;
  icon: ComponentType<{ className?: string }>;
}

interface WorkspaceSidebarProps {
  visibleNav: SidebarNavItem[];
  activeModule: string;
  expandedModule: string | null;
  collapsed: boolean;
  logoFailed: boolean;
  allowedSubTabsMap: Partial<Record<TabbedModuleKey, string[]>>;
  getModuleState: (mod: TabbedModuleKey) => ModuleTabState;
  onLogoError: () => void;
  onToggleCollapsed: () => void;
  onSelectModule: (key: string) => void;
  onToggleExpand: (key: string) => void;
  onOpenSubTab: (mod: TabbedModuleKey, subKey: string) => void;
  onOpenChangePass: () => void;
  onLogout: () => void;
}

export function WorkspaceSidebar({
  visibleNav,
  activeModule,
  expandedModule,
  collapsed,
  logoFailed,
  allowedSubTabsMap,
  getModuleState,
  onLogoError,
  onToggleCollapsed,
  onSelectModule,
  onToggleExpand,
  onOpenSubTab,
  onOpenChangePass,
  onLogout,
}: WorkspaceSidebarProps) {
  return (
    <aside
      className={`hidden md:flex shrink-0 bg-[#FBFDFB] dark:bg-[#0E1813] border-r border-[#DCE7DF] dark:border-[#1B2D25] flex-col justify-between py-4 select-none transition-[width] duration-200 ${
        collapsed ? 'w-[78px] items-center px-1.5' : 'w-[248px] px-3'
      }`}
    >
      <div className="flex flex-col gap-3 w-full min-h-0 flex-1">
        {/* Brand + Collapse Toggle */}
        <div
          className={`flex items-center shrink-0 ${
            collapsed ? 'flex-col gap-2 justify-center' : 'justify-between px-1'
          }`}
        >
          <button
            type="button"
            onClick={() => onSelectModule('ringkasan')}
            title="SIM-YANMED RSUD Rengasdengklok"
            className="flex items-center gap-2.5 min-w-0 cursor-pointer group"
          >
            <span className="w-10 h-10 rounded-2xl bg-white dark:bg-[#13231C] border border-[#DCE7DF] dark:border-[#243B31] p-1 flex items-center justify-center shrink-0 shadow-xs transition-transform group-hover:scale-105">
              {!logoFailed ? (
                <img
                  src={rsudLogo}
                  alt="Logo RSUD Rengasdengklok"
                  referrerPolicy="no-referrer"
                  onError={onLogoError}
                  className="w-full h-full object-contain"
                />
              ) : (
                <span className="w-full h-full rounded-xl bg-[#15803D] text-white font-extrabold text-xs flex items-center justify-center">
                  RS
                </span>
              )}
            </span>
            {!collapsed && (
              <span className="text-left min-w-0">
                <span className="block text-[13px] font-extrabold tracking-tight text-[#0F1E17] dark:text-white truncate">
                  SIM-YANMED
                </span>
                <span className="block text-[10px] font-medium text-[#5B7466] dark:text-[#7E998B] truncate">
                  RSUD Rengasdengklok
                </span>
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={onToggleCollapsed}
            title={collapsed ? 'Rentangkan Menu Samping' : 'Ciutkan Menu Samping'}
            aria-label={collapsed ? 'Rentangkan menu samping' : 'Ciutkan menu samping'}
            className="w-8 h-8 rounded-xl text-[#6B8275] dark:text-[#7E998B] hover:bg-[#EAF4EE] dark:hover:bg-[#162920] hover:text-[#15803D] dark:hover:text-[#34D399] flex items-center justify-center transition-colors cursor-pointer shrink-0"
          >
            {collapsed ? (
              <PanelLeftOpen className="w-4 h-4" />
            ) : (
              <PanelLeftClose className="w-4 h-4" />
            )}
          </button>
        </div>

        {/* Navigation List */}
        <nav className="flex flex-col gap-1 w-full overflow-y-auto no-scrollbar pr-0.5 flex-1">
          {visibleNav.map((item) => {
            const Icon = item.icon;
            const isActiveMod = activeModule === item.key;
            const modKey: TabbedModuleKey | null = isTabbedModule(item.key) ? item.key : null;
            const hasSubTabs = modKey !== null;
            const isExpanded = !collapsed && modKey !== null && expandedModule === modKey;

            const subDefs = modKey
              ? MODULE_SUB_TABS[modKey].filter((d) => {
                  const allowed = allowedSubTabsMap[modKey];
                  return !allowed || allowed.includes(d.key);
                })
              : [];
            const modState = modKey ? getModuleState(modKey) : null;

            if (collapsed) {
              return (
                <button
                  key={item.key}
                  type="button"
                  title={item.label}
                  onClick={() => onSelectModule(item.key)}
                  className={`w-full py-1.5 px-1 rounded-2xl flex flex-col items-center justify-center gap-0.5 transition-all cursor-pointer ${
                    isActiveMod
                      ? 'text-[#064E3B] dark:text-[#34D399]'
                      : 'text-[#6B8275] dark:text-[#7E998B] hover:text-[#0F1E17] dark:hover:text-white'
                  }`}
                >
                  <span
                    className={`w-9 h-9 rounded-xl flex items-center justify-center transition-colors ${
                      isActiveMod
                        ? 'bg-[#E6F4EC] dark:bg-[#163125] text-[#15803D] dark:text-[#34D399]'
                        : 'hover:bg-[#F1F7F3] dark:hover:bg-[#13221B]'
                    }`}
                  >
                    <Icon className="w-[18px] h-[18px]" />
                  </span>
                  <span
                    className={`text-[9.5px] leading-tight truncate max-w-[66px] ${
                      isActiveMod ? 'font-bold text-[#0F1E17] dark:text-white' : 'font-medium'
                    }`}
                  >
                    {item.shortLabel}
                  </span>
                </button>
              );
            }

            return (
              <div key={item.key} className="w-full">
                <div
                  className={`w-full flex items-center rounded-xl transition-colors ${
                    isActiveMod
                      ? 'bg-[#E6F4EC] dark:bg-[#163125] text-[#064E3B] dark:text-[#34D399]'
                      : 'text-[#4D6659] dark:text-[#96B0A1] hover:bg-[#F0F6F2] dark:hover:bg-[#14231C] hover:text-[#0F1E17] dark:hover:text-white'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => {
                      if (hasSubTabs) {
                        if (isActiveMod) {
                          onToggleExpand(item.key);
                        } else {
                          onSelectModule(item.key);
                        }
                      } else {
                        onSelectModule(item.key);
                      }
                    }}
                    className="flex-1 min-w-0 flex items-center gap-2.5 px-2.5 py-2 text-left cursor-pointer"
                  >
                    <Icon
                      className={`w-[17px] h-[17px] shrink-0 ${
                        isActiveMod ? 'text-[#15803D] dark:text-[#34D399]' : ''
                      }`}
                    />
                    <span
                      className={`text-[12.5px] truncate ${
                        isActiveMod ? 'font-bold text-[#0F1E17] dark:text-white' : 'font-medium'
                      }`}
                    >
                      {item.label}
                    </span>
                  </button>

                  {hasSubTabs && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onToggleExpand(item.key);
                      }}
                      aria-label={
                        isExpanded
                          ? `Lipat sub-bagian ${item.label}`
                          : `Buka sub-bagian ${item.label}`
                      }
                      className="p-2 text-[#6B8275] dark:text-[#7E998B] hover:text-[#15803D] dark:hover:text-[#34D399] cursor-pointer shrink-0"
                    >
                      {isExpanded ? (
                        <ChevronDown className="w-3.5 h-3.5" />
                      ) : (
                        <ChevronRight className="w-3.5 h-3.5" />
                      )}
                    </button>
                  )}
                </div>

                {/* Collapsible Sub-Sections */}
                {modKey && isExpanded && subDefs.length > 0 && (
                  <div className="ml-5 pl-2.5 mt-1 mb-1.5 border-l border-[#CFE0D5] dark:border-[#243B31] space-y-0.5">
                    {subDefs.map((sub) => {
                      const isSubOpen = Boolean(modState?.openTabs.includes(sub.key));
                      const isSubActive = isActiveMod && modState?.activeTab === sub.key;
                      return (
                        <button
                          key={sub.key}
                          type="button"
                          onClick={() => onOpenSubTab(modKey, sub.key)}
                          title={sub.label}
                          className={`w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg text-[11.5px] text-left transition-colors cursor-pointer ${
                            isSubActive
                              ? 'bg-[#15803D] text-white font-bold shadow-2xs'
                              : isSubOpen
                                ? 'text-[#064E3B] dark:text-[#A7F3D0] bg-[#EEF6F1] dark:bg-[#14271E] font-semibold hover:bg-[#E1F0E7] dark:hover:bg-[#1A3327]'
                                : 'text-[#556E61] dark:text-[#8DA799] font-medium hover:bg-[#F1F7F3] dark:hover:bg-[#13221B] hover:text-[#0F1E17] dark:hover:text-white'
                          }`}
                        >
                          <span className="truncate">{sub.shortLabel || sub.label}</span>
                          {isSubOpen && !isSubActive && (
                            <span
                              className="w-1.5 h-1.5 rounded-full bg-[#15803D] dark:bg-[#34D399] shrink-0"
                              title="Sedang terbuka di bilah tab"
                            />
                          )}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </nav>
      </div>

      {/* Bottom Utility Actions */}
      <div
        className={`pt-3 border-t border-[#E4EEE7] dark:border-[#1B2D25] flex shrink-0 ${
          collapsed ? 'flex-col items-center gap-1.5' : 'items-center gap-1.5'
        }`}
      >
        <button
          type="button"
          title="Ubah Password"
          onClick={onOpenChangePass}
          className={`rounded-xl text-[#6B8275] dark:text-[#7E998B] hover:bg-[#EAF4EE] dark:hover:bg-[#162920] hover:text-[#15803D] dark:hover:text-[#34D399] flex items-center justify-center transition-colors cursor-pointer ${
            collapsed ? 'w-10 h-10' : 'flex-1 gap-1.5 py-2 px-2 text-xs font-semibold'
          }`}
        >
          <KeyRound className="w-4 h-4 shrink-0" />
          {!collapsed && <span className="truncate">Password</span>}
        </button>
        <button
          type="button"
          title="Keluar"
          onClick={onLogout}
          className={`rounded-xl text-[#6B8275] dark:text-[#7E998B] hover:bg-red-50 dark:hover:bg-red-950/40 hover:text-red-600 dark:hover:text-red-400 flex items-center justify-center transition-colors cursor-pointer ${
            collapsed ? 'w-10 h-10' : 'flex-1 gap-1.5 py-2 px-2 text-xs font-semibold'
          }`}
        >
          <LogOut className="w-4 h-4 shrink-0" />
          {!collapsed && <span className="truncate">Keluar</span>}
        </button>
      </div>
    </aside>
  );
}

interface MobileSubMenuDrawerProps {
  open: boolean;
  onClose: () => void;
  visibleNav: SidebarNavItem[];
  activeModule: string;
  allowedSubTabsMap: Partial<Record<TabbedModuleKey, string[]>>;
  getModuleState: (mod: TabbedModuleKey) => ModuleTabState;
  onSelectModule: (key: string) => void;
  onOpenSubTab: (mod: TabbedModuleKey, subKey: string) => void;
}

export function MobileSubMenuDrawer({
  open,
  onClose,
  visibleNav,
  activeModule,
  allowedSubTabsMap,
  getModuleState,
  onSelectModule,
  onOpenSubTab,
}: MobileSubMenuDrawerProps) {
  if (!open) return null;

  return (
    <div className="md:hidden fixed inset-0 z-50 flex">
      <div
        className="fixed inset-0 bg-black/45 backdrop-blur-[1px]"
        onClick={onClose}
        aria-hidden="true"
      />
      <div className="relative z-10 w-[280px] max-w-[85vw] h-full bg-[#FBFDFB] dark:bg-[#0E1813] border-r border-[#DCE7DF] dark:border-[#1B2D25] flex flex-col p-4 shadow-2xl">
        <div className="flex items-center justify-between pb-3 border-b border-[#E4EEE7] dark:border-[#1B2D25]">
          <div>
            <p className="text-sm font-extrabold text-[#0F1E17] dark:text-white">Menu &amp; Sub-Bagian</p>
            <p className="text-[11px] text-[#5B7466] dark:text-[#7E998B]">SIM-YANMED RSUD</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup menu"
            className="w-8 h-8 rounded-xl hover:bg-[#EAF4EE] dark:hover:bg-[#162920] flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4 text-[#0F1E17] dark:text-white" />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto py-3 space-y-1">
          {visibleNav.map((item) => {
            const Icon = item.icon;
            const isActiveMod = activeModule === item.key;
            const modKey: TabbedModuleKey | null = isTabbedModule(item.key) ? item.key : null;
            const hasSubTabs = modKey !== null;
            const subDefs = modKey
              ? MODULE_SUB_TABS[modKey].filter((d) => {
                  const allowed = allowedSubTabsMap[modKey];
                  return !allowed || allowed.includes(d.key);
                })
              : [];
            const modState = modKey ? getModuleState(modKey) : null;

            return (
              <div key={item.key} className="space-y-1">
                <button
                  type="button"
                  onClick={() => {
                    onSelectModule(item.key);
                    if (!hasSubTabs) onClose();
                  }}
                  className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs font-semibold cursor-pointer ${
                    isActiveMod
                      ? 'bg-[#E6F4EC] dark:bg-[#163125] text-[#064E3B] dark:text-[#34D399]'
                      : 'text-[#4D6659] dark:text-[#96B0A1] hover:bg-[#F0F6F2] dark:hover:bg-[#14231C]'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span className="truncate">{item.label}</span>
                </button>

                {modKey && isActiveMod && subDefs.length > 0 && (
                  <div className="ml-5 pl-2.5 border-l border-[#CFE0D5] dark:border-[#243B31] space-y-0.5 pb-1">
                    {subDefs.map((sub) => {
                      const isSubOpen = Boolean(modState?.openTabs.includes(sub.key));
                      const isSubActive = modState?.activeTab === sub.key;
                      return (
                        <button
                          key={sub.key}
                          type="button"
                          onClick={() => {
                            onOpenSubTab(modKey, sub.key);
                            onClose();
                          }}
                          className={`w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg text-xs text-left cursor-pointer ${
                            isSubActive
                              ? 'bg-[#15803D] text-white font-bold'
                              : isSubOpen
                                ? 'bg-[#EEF6F1] dark:bg-[#14271E] text-[#064E3B] dark:text-[#A7F3D0] font-semibold'
                                : 'text-[#556E61] dark:text-[#8DA799]'
                          }`}
                        >
                          <span className="truncate">{sub.label}</span>
                          {isSubOpen && !isSubActive && (
                            <span className="w-1.5 h-1.5 rounded-full bg-[#15803D] shrink-0" />
                          )}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </nav>
      </div>
    </div>
  );
}
