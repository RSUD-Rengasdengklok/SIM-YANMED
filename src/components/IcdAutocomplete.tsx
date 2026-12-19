import { KeyboardEvent, useEffect, useId, useMemo, useRef, useState } from 'react';
import { Loader2, RefreshCw, Search, X } from 'lucide-react';
import {
  getCachedIcdDataset,
  getQuickIcdEntries,
  ICD_META,
  IcdDataset,
  IcdEntry,
  IcdKind,
  loadIcdCatalog,
  searchIcdCatalog,
} from '../lib/icdCatalog';

interface IcdAutocompleteProps {
  kind: IcdKind;
  label?: string;
  valueCode?: string;
  valueDisplay?: string;
  placeholder?: string;
  onSelect: (entry: { code: string; display: string }) => void;
  onClear?: () => void;
  disabled?: boolean;
  helperText?: string;
  className?: string;
  inputClassName?: string;
  labelClassName?: string;
}

export function IcdAutocomplete({
  kind,
  label,
  valueCode = '',
  valueDisplay = '',
  placeholder,
  onSelect,
  onClear,
  disabled = false,
  helperText,
  className = '',
  inputClassName = '',
  labelClassName = '',
}: IcdAutocompleteProps) {
  const meta = ICD_META[kind];
  const listboxId = useId();
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);

  const [dataset, setDataset] = useState<IcdDataset | null>(() => getCachedIcdDataset(kind));
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  // Reset saat kind berubah
  useEffect(() => {
    setDataset(getCachedIcdDataset(kind));
    setErrorMsg('');
    setQuery('');
    setDebouncedQuery('');
    setActiveIndex(0);
  }, [kind]);

  // Debounce ringan 100ms agar pencarian 18.542 baris tetap mulus
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedQuery(query);
    }, 100);
    return () => window.clearTimeout(timer);
  }, [query]);

  // Tutup dropdown saat klik di luar
  useEffect(() => {
    if (!open) return;
    const handlePointerDown = (ev: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(ev.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handlePointerDown);
    return () => document.removeEventListener('mousedown', handlePointerDown);
  }, [open]);

  const ensureLoaded = async (forceRetry = false) => {
    if (!forceRetry && getCachedIcdDataset(kind)) {
      setDataset(getCachedIcdDataset(kind));
      setErrorMsg('');
      return;
    }
    setLoading(true);
    setErrorMsg('');
    try {
      const loaded = await loadIcdCatalog(kind, forceRetry);
      setDataset(loaded);
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : `Gagal memuat kamus ${meta.label}. Anda tetap bisa memakai daftar tersering.`
      );
    } finally {
      setLoading(false);
    }
  };

  const quickEntries = useMemo(() => getQuickIcdEntries(kind), [kind]);

  const searchResult = useMemo(() => {
    const trimmed = debouncedQuery.trim();
    if (!trimmed) {
      return {
        items: quickEntries,
        totalMatches: dataset ? dataset.total : meta.expectedTotal,
        isQuickList: true,
      };
    }

    const pool = dataset ? dataset.entries : quickEntries;
    const res = searchIcdCatalog(pool, trimmed, { limit: 50 });
    return { ...res, isQuickList: false };
  }, [debouncedQuery, dataset, quickEntries, meta.expectedTotal]);

  useEffect(() => {
    setActiveIndex(0);
  }, [searchResult.items.length, debouncedQuery, open]);

  const handleFocus = () => {
    if (disabled) return;
    setOpen(true);
    void ensureLoaded(false);
  };

  const handleChoose = (entry: IcdEntry) => {
    onSelect({ code: entry.code, display: entry.display });
    setQuery('');
    setDebouncedQuery('');
    setOpen(false);
  };

  const handleClear = () => {
    setQuery('');
    setDebouncedQuery('');
    if (onClear) onClear();
    inputRef.current?.focus();
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (!open && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
      setOpen(true);
      void ensureLoaded(false);
      return;
    }
    if (!open) return;

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (searchResult.items.length > 0) {
        setActiveIndex((prev) => (prev + 1) % searchResult.items.length);
      }
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (searchResult.items.length > 0) {
        setActiveIndex((prev) => (prev - 1 + searchResult.items.length) % searchResult.items.length);
      }
    } else if (e.key === 'Enter') {
      if (searchResult.items[activeIndex]) {
        e.preventDefault();
        handleChoose(searchResult.items[activeIndex]);
      }
    } else if (e.key === 'Escape') {
      e.preventDefault();
      setOpen(false);
    }
  };

  const hasSelected = Boolean(valueCode);

  return (
    <div ref={containerRef} className={`relative ${className}`}>
      {label && (
        <label
          className={
            labelClassName ||
            'block text-xs font-semibold mb-1 text-[#0F1E17] dark:text-slate-200'
          }
        >
          {label}
        </label>
      )}

      <div className="relative flex items-center">
        <Search
          className="w-3.5 h-3.5 text-[#55695E] dark:text-[#9BB2A5] pointer-events-none absolute left-3"
          aria-hidden="true"
        />
        <input
          ref={inputRef}
          type="text"
          role="combobox"
          aria-expanded={open}
          aria-controls={listboxId}
          aria-autocomplete="list"
          disabled={disabled}
          value={open ? query : query || (hasSelected ? `${valueCode} — ${valueDisplay}` : '')}
          onFocus={handleFocus}
          onChange={(e) => {
            setQuery(e.target.value);
            if (!open) {
              setOpen(true);
              void ensureLoaded(false);
            }
          }}
          onKeyDown={handleKeyDown}
          placeholder={
            hasSelected && open
              ? `Terpilih: ${valueCode} · Ketik untuk ganti...`
              : placeholder || meta.placeholder
          }
          className={
            inputClassName ||
            'w-full pl-8 pr-8 py-2 text-sm bg-[#F3F6F4] dark:bg-[#16261F] border border-[#DCE5DF] dark:border-[#243B31] rounded-xl text-[#0F1E17] dark:text-white placeholder:text-[#6B7F74] dark:placeholder:text-[#7E9689] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#15803D]/50 disabled:opacity-60'
          }
        />

        {loading ? (
          <Loader2
            className="w-3.5 h-3.5 text-[#15803D] dark:text-[#34D399] animate-spin absolute right-3"
            aria-label="Memuat kamus ICD"
          />
        ) : (hasSelected || query) && !disabled ? (
          <button
            type="button"
            onClick={handleClear}
            title="Hapus pilihan"
            aria-label={`Hapus pilihan ${meta.label}`}
            className="absolute right-2 p-1 rounded-lg text-[#55695E] dark:text-[#9BB2A5] hover:text-[#0F1E17] dark:hover:text-white cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        ) : null}
      </div>

      {helperText && (
        <p className="mt-1 text-[11px] text-[#55695E] dark:text-[#9BB2A5]">{helperText}</p>
      )}

      {open && !disabled && (
        <div
          id={listboxId}
          role="listbox"
          className="absolute z-50 left-0 right-0 mt-1.5 bg-white dark:bg-[#111D18] border border-[#DCE5DF] dark:border-[#243B31] rounded-2xl shadow-lg overflow-hidden"
        >
          <div className="px-3 py-2 border-b border-[#E6EEE9] dark:border-[#1E3129] flex items-center justify-between gap-2 text-[11px] text-[#55695E] dark:text-[#9BB2A5]">
            <span className="truncate">
              {searchResult.isQuickList
                ? kind === 'icd10'
                  ? `25 diagnosis tersering · ${meta.label}`
                  : `14 tindakan umum · ${meta.label}`
                : dataset
                  ? `Menampilkan ${searchResult.items.length} dari ${searchResult.totalMatches.toLocaleString('id-ID')} hasil`
                  : `Mencari di daftar tersering (${searchResult.items.length} hasil)`}
            </span>
            <span className="font-mono tabular-nums shrink-0 text-[10px]">
              {loading
                ? 'Memuat...'
                : dataset
                  ? `${dataset.total.toLocaleString('id-ID')} kode`
                  : meta.version}
            </span>
          </div>

          {errorMsg && (
            <div className="px-3 py-2 border-b border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/30 flex items-center justify-between gap-2 text-[11px] text-rose-700 dark:text-rose-300">
              <span className="truncate">{errorMsg}</span>
              <button
                type="button"
                onClick={() => void ensureLoaded(true)}
                className="inline-flex items-center gap-1 font-semibold whitespace-nowrap shrink-0 underline cursor-pointer"
              >
                <RefreshCw className="w-3 h-3" />
                Coba Lagi
              </button>
            </div>
          )}

          <div className="max-h-64 overflow-y-auto divide-y divide-[#EEF3F0] dark:divide-[#1D2F27]">
            {searchResult.items.length === 0 ? (
              <div className="px-4 py-6 text-center text-xs text-[#55695E] dark:text-[#9BB2A5]">
                <p className="font-semibold text-[#0F1E17] dark:text-slate-200">
                  Tidak ada kode {meta.label} yang cocok
                </p>
                <p className="mt-1">
                  Coba gunakan kode (mis. {kind === 'icd10' ? 'A91' : '47.09'}) atau istilah bahasa
                  Inggris/Latin sesuai standar {meta.version}.
                </p>
              </div>
            ) : (
              searchResult.items.map((item, idx) => {
                const isActive = idx === activeIndex;
                const isSelected = valueCode === item.code && (!valueDisplay || valueDisplay === item.display);
                return (
                  <button
                    key={`${item.code}-${item.groupKind ?? 0}-${item.display}`}
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    onMouseEnter={() => setActiveIndex(idx)}
                    onMouseDown={(e) => {
                      e.preventDefault();
                      handleChoose(item);
                    }}
                    className={`w-full text-left px-3 py-2 flex items-start justify-between gap-3 transition-colors cursor-pointer ${
                      isActive
                        ? 'bg-[#EAF3EE] dark:bg-[#193026]'
                        : isSelected
                          ? 'bg-[#F3F8F5] dark:bg-[#14251D]'
                          : 'hover:bg-[#F6FAF8] dark:hover:bg-[#15241D]'
                    }`}
                  >
                    <div className="min-w-0 flex-1 flex items-start gap-2.5">
                      <span className="font-mono tabular-nums text-xs font-bold text-[#15803D] dark:text-[#34D399] shrink-0 w-14">
                        {item.code}
                      </span>
                      <span className="text-xs text-[#0F1E17] dark:text-slate-100 leading-snug">
                        {item.display}
                      </span>
                    </div>
                    <span className="text-[11px] text-[#55695E] dark:text-[#9BB2A5] shrink-0 whitespace-nowrap">
                      {item.groupKind === 1
                        ? 'Kelompok'
                        : item.groupKind === 2
                          ? 'Tindakan'
                          : item.meta || ''}
                    </span>
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}
