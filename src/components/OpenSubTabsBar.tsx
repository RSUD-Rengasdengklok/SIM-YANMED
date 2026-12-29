import type { ReactNode } from 'react';
import { Check, FolderOpen, X } from 'lucide-react';
import type { SubTabDefinition } from '../shared/moduleNav';

interface OpenSubTabsBarProps {
  tabs: SubTabDefinition[];
  openTabs: string[];
  activeTab: string | null;
  onSelect: (key: string) => void;
  onClose: (key: string) => void;
  onCloseOthers: () => void;
  onCloseAll: () => void;
}

export function OpenSubTabsBar({
  tabs,
  openTabs,
  activeTab,
  onSelect,
  onClose,
  onCloseOthers,
  onCloseAll,
}: OpenSubTabsBarProps) {
  const tabMap = new Map(tabs.map((t) => [t.key, t]));
  const canCloseAll = openTabs.length > 0;
  const canCloseOthers = openTabs.length > 1 && Boolean(activeTab);

  return (
    <div
      className="px-4 sm:px-6 lg:px-8 py-2 bg-[#EEF5F0] dark:bg-[#0D1712] border-y border-[#D8E5DC] dark:border-[#1D3027] flex items-center gap-2 overflow-x-auto no-scrollbar shrink-0"
      role="tablist"
      aria-label="Sub-bagian yang sedang terbuka"
    >
      <button
        type="button"
        disabled={!canCloseAll}
        onClick={onCloseAll}
        className={`px-2.5 py-1.5 rounded-lg text-[11.5px] font-semibold border whitespace-nowrap shrink-0 transition-colors ${
          canCloseAll
            ? 'bg-white dark:bg-[#13211B] border-[#C9DBD0] dark:border-[#243B31] text-[#354E41] dark:text-[#CBE0D4] hover:border-red-300 hover:text-red-600 dark:hover:text-red-400 cursor-pointer'
            : 'bg-[#E6EEE9] dark:bg-[#111C17] border-[#D8E5DC] dark:border-[#1C2D25] text-[#8DA296] dark:text-[#4F695C] cursor-not-allowed'
        }`}
      >
        Tutup Semua
      </button>

      <button
        type="button"
        disabled={!canCloseOthers}
        onClick={onCloseOthers}
        className={`px-2.5 py-1.5 rounded-lg text-[11.5px] font-semibold border whitespace-nowrap shrink-0 transition-colors ${
          canCloseOthers
            ? 'bg-white dark:bg-[#13211B] border-[#C9DBD0] dark:border-[#243B31] text-[#354E41] dark:text-[#CBE0D4] hover:border-amber-300 hover:text-amber-700 dark:hover:text-amber-300 cursor-pointer'
            : 'bg-[#E6EEE9] dark:bg-[#111C17] border-[#D8E5DC] dark:border-[#1C2D25] text-[#8DA296] dark:text-[#4F695C] cursor-not-allowed'
        }`}
      >
        Tutup Selain
      </button>

      <div className="w-px h-5 bg-[#CFE0D5] dark:bg-[#23392F] shrink-0 mx-0.5" />

      {openTabs.length === 0 ? (
        <span className="text-[11.5px] italic text-[#6B8275] dark:text-[#7E998B] whitespace-nowrap px-1">
          Tidak ada sub-bagian terbuka
        </span>
      ) : (
        openTabs.map((key) => {
          const def = tabMap.get(key);
          if (!def) return null;
          const isActive = activeTab === key;
          const displayLabel = def.shortLabel || def.label;
          return (
            <div
              key={key}
              role="tab"
              aria-selected={isActive}
              title={def.label}
              className={`group inline-flex items-center gap-1.5 rounded-lg border text-[12px] whitespace-nowrap shrink-0 transition-all ${
                isActive
                  ? 'bg-[#15803D] dark:bg-[#166534] border-[#15803D] dark:border-[#22C55E]/40 text-white font-bold shadow-xs pl-2.5 pr-1.5 py-1'
                  : 'bg-[#FBFDFB] dark:bg-[#13211B] border-[#C9DBD0] dark:border-[#243B31] text-[#3F594C] dark:text-[#B3C8BC] hover:bg-white dark:hover:bg-[#192B23] hover:border-[#9EC4AD] font-semibold pl-2.5 pr-1.5 py-1'
              }`}
            >
              <button
                type="button"
                onClick={() => onSelect(key)}
                className="inline-flex items-center gap-1.5 cursor-pointer"
              >
                {isActive && (
                  <span className="w-4 h-4 rounded-full bg-white text-[#15803D] flex items-center justify-center shrink-0">
                    <Check className="w-2.5 h-2.5 stroke-[3]" />
                  </span>
                )}
                <span>{displayLabel}</span>
              </button>

              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onClose(key);
                }}
                aria-label={`Tutup sub-bagian ${def.label}`}
                title={`Tutup ${def.label}`}
                className={`w-4 h-4 rounded-full flex items-center justify-center transition-colors cursor-pointer shrink-0 ${
                  isActive
                    ? 'bg-white/20 hover:bg-rose-500 text-white'
                    : 'bg-rose-500/90 hover:bg-rose-600 text-white'
                }`}
              >
                <X className="w-2.5 h-2.5 stroke-[2.75]" />
              </button>
            </div>
          );
        })
      )}
    </div>
  );
}

interface EmptySubTabsStateProps {
  moduleName: string;
  tabs: SubTabDefinition[];
  onOpen: (key: string) => void;
}

export function EmptySubTabsState({ moduleName, tabs, onOpen }: EmptySubTabsStateProps) {
  return (
    <div className="bg-white dark:bg-[#111D18] border border-dashed border-[#C7DBD0] dark:border-[#243B31] rounded-3xl p-8 sm:p-10 text-center space-y-5">
      <div className="w-12 h-12 rounded-2xl bg-[#E6F4EC] dark:bg-[#163125] text-[#15803D] dark:text-[#34D399] flex items-center justify-center mx-auto">
        <FolderOpen className="w-6 h-6" />
      </div>
      <div className="space-y-1.5 max-w-md mx-auto">
        <h3 className="text-base font-bold text-[#0F1E17] dark:text-white">
          Belum ada sub-bagian terbuka di {moduleName}
        </h3>
        <p className="text-xs text-[#55695E] dark:text-[#9BB2A5]">
          Pilih sub-bagian dari menu sebelah kiri atau klik salah satu pintasan di bawah ini untuk membukanya ke bilah tab.
        </p>
      </div>
      <div className="flex flex-wrap items-center justify-center gap-2 max-w-2xl mx-auto">
        {tabs.map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => onOpen(t.key)}
            className="px-3.5 py-2 rounded-xl bg-[#F3FAF5] dark:bg-[#15281F] hover:bg-[#15803D] hover:text-white border border-[#C6E4D0] dark:border-[#244A39] text-xs font-semibold text-[#064E3B] dark:text-[#34D399] transition-colors cursor-pointer"
          >
            {t.label}
          </button>
        ))}
      </div>
    </div>
  );
}

interface SubTabKeepAliveProps {
  tabKey: string;
  activeKey: string | null;
  openKeys: string[];
  children: ReactNode;
}

/**
 * Mounts tab content lazily the first time it is added to `openKeys`,
 * keeps it alive (hidden) when switching to another open tab so filters
 * and form drafts stay intact, and unmounts it once removed from `openKeys`.
 */
export function SubTabKeepAlive({ tabKey, activeKey, openKeys, children }: SubTabKeepAliveProps) {
  if (!openKeys.includes(tabKey)) return null;
  const isActive = activeKey === tabKey;
  return (
    <div className={isActive ? 'block' : 'hidden'} aria-hidden={!isActive}>
      {children}
    </div>
  );
}
