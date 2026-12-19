import { useEffect, useMemo, useState } from 'react';
import { Check, Copy, RefreshCw, Search } from 'lucide-react';
import {
  getCachedIcdDataset,
  getQuickIcdEntries,
  ICD_META,
  IcdDataset,
  IcdKind,
  loadIcdCatalog,
  searchIcdCatalog,
} from '../lib/icdCatalog';

interface IcdMasterBrowserProps {
  defaultKind?: IcdKind;
  compact?: boolean;
  onToast?: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

const ICD10_PREFIXES = [
  'Semua',
  'A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J', 'K', 'L', 'M',
  'N', 'O', 'P', 'Q', 'R', 'S', 'T', 'U', 'V', 'W', 'X', 'Y', 'Z',
];

const ICD9_PREFIXES = ['Semua', '0', '1', '2', '3', '4', '5', '6', '7', '8', '9'];

export function IcdMasterBrowser({
  defaultKind = 'icd10',
  compact = false,
  onToast,
}: IcdMasterBrowserProps) {
  const [kind, setKind] = useState<IcdKind>(defaultKind);
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [prefix, setPrefix] = useState('Semua');
  const [dataset, setDataset] = useState<IcdDataset | null>(() => getCachedIcdDataset(defaultKind));
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [copiedKey, setCopiedKey] = useState('');

  const meta = ICD_META[kind];
  const prefixOptions = kind === 'icd10' ? ICD10_PREFIXES : ICD9_PREFIXES;

  const fetchCatalog = async (targetKind: IcdKind, forceRetry = false) => {
    const cached = getCachedIcdDataset(targetKind);
    if (!forceRetry && cached) {
      setDataset(cached);
      setErrorMsg('');
      return;
    }
    setLoading(true);
    setErrorMsg('');
    try {
      const loaded = await loadIcdCatalog(targetKind, forceRetry);
      setDataset(loaded);
    } catch (err) {
      setDataset(null);
      setErrorMsg(
        err instanceof Error ? err.message : `Gagal memuat kamus ${ICD_META[targetKind].label}.`
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    setPrefix('Semua');
    void fetchCatalog(kind, false);
  }, [kind]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(search);
    }, 100);
    return () => window.clearTimeout(timer);
  }, [search]);

  const results = useMemo(() => {
    const activePrefix = prefix === 'Semua' ? '' : prefix;
    const trimmed = debouncedSearch.trim();
    const limit = compact ? 50 : 80;

    if (!dataset) {
      if (!trimmed && !activePrefix) {
        const quick = getQuickIcdEntries(kind);
        return { items: quick, totalMatches: quick.length };
      }
      return searchIcdCatalog(getQuickIcdEntries(kind), trimmed, {
        limit,
        prefixFilter: activePrefix,
      });
    }

    if (!trimmed && !activePrefix && kind === 'icd10' && compact) {
      // Pada panel ringkas Rawat Inap, tampilkan 25 tersering saat kosong
      return {
        items: getQuickIcdEntries('icd10'),
        totalMatches: dataset.total,
      };
    }

    return searchIcdCatalog(dataset.entries, trimmed, {
      limit,
      prefixFilter: activePrefix,
    });
  }, [dataset, debouncedSearch, prefix, kind, compact]);

  const handleCopy = async (code: string, display: string, rowKey: string) => {
    try {
      await navigator.clipboard.writeText(code);
      setCopiedKey(rowKey);
      window.setTimeout(() => {
        setCopiedKey((prev) => (prev === rowKey ? '' : prev));
      }, 1600);
      if (onToast) {
        onToast(`Kode ${code} (${display.slice(0, 48)}${display.length > 48 ? '...' : ''}) disalin.`, 'success');
      }
    } catch {
      if (onToast) {
        onToast('Gagal menyalin kode ke clipboard.', 'error');
      }
    }
  };

  return (
    <div className={compact ? 'space-y-3' : 'space-y-4'}>
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h3
            className={
              compact
                ? 'text-sm font-bold text-[#0F1E17] dark:text-white'
                : 'text-base font-bold text-[#0F1E17] dark:text-white'
            }
          >
            Kamus Master {meta.label}
          </h3>
          <p className="text-xs text-[#55695E] dark:text-[#9BB2A5] mt-0.5 tabular-nums">
            {meta.version} · {(dataset?.total ?? meta.expectedTotal).toLocaleString('id-ID')} entri
            resmi
            {!compact && ' · Klik kode untuk menyalin'}
          </p>
        </div>

        <div className="inline-flex items-center gap-1 p-1 bg-[#F3F6F4] dark:bg-[#0B1410] border border-[#DCE5DF] dark:border-[#243B31] rounded-xl self-start sm:self-auto">
          <button
            type="button"
            onClick={() => setKind('icd10')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
              kind === 'icd10'
                ? 'bg-white dark:bg-[#182922] text-[#15803D] dark:text-[#34D399] shadow-xs'
                : 'text-[#55695E] dark:text-[#9BB2A5] hover:text-[#0F1E17] dark:hover:text-white'
            }`}
          >
            ICD-10 (18.542)
          </button>
          <button
            type="button"
            onClick={() => setKind('icd9')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
              kind === 'icd9'
                ? 'bg-white dark:bg-[#182922] text-[#15803D] dark:text-[#34D399] shadow-xs'
                : 'text-[#55695E] dark:text-[#9BB2A5] hover:text-[#0F1E17] dark:hover:text-white'
            }`}
          >
            ICD-9-CM (4.626)
          </button>
        </div>
      </div>

      <div className="flex flex-col sm:flex-row sm:items-center gap-2.5">
        <div className="relative flex-1">
          <Search
            className="w-4 h-4 text-[#55695E] dark:text-[#9BB2A5] pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2"
            aria-hidden="true"
          />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={meta.placeholder}
            className="w-full pl-10 pr-4 py-2 rounded-xl bg-white dark:bg-[#111D18] border border-[#DCE5DF] dark:border-[#243B31] text-sm text-[#0F1E17] dark:text-white placeholder:text-[#6B7F74] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#15803D]/50"
          />
        </div>

        <select
          value={prefix}
          onChange={(e) => setPrefix(e.target.value)}
          aria-label="Filter awalan kode"
          className="px-3 py-2 rounded-xl bg-white dark:bg-[#111D18] border border-[#DCE5DF] dark:border-[#243B31] text-sm text-[#0F1E17] dark:text-white sm:w-40"
        >
          {prefixOptions.map((opt) => (
            <option key={opt} value={opt}>
              {opt === 'Semua' ? 'Semua Bab / Awalan' : `Awalan ${opt}`}
            </option>
          ))}
        </select>
      </div>

      {errorMsg && (
        <div className="px-4 py-3 rounded-xl border border-rose-200 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/30 flex items-center justify-between gap-3 text-xs text-rose-700 dark:text-rose-300">
          <span>{errorMsg}</span>
          <button
            type="button"
            onClick={() => void fetchCatalog(kind, true)}
            className="inline-flex items-center gap-1.5 font-semibold whitespace-nowrap shrink-0 underline cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Coba Lagi
          </button>
        </div>
      )}

      <div className="bg-white dark:bg-[#111D18] border border-[#DCE5DF] dark:border-[#243B31] rounded-2xl overflow-hidden">
        <div className="px-4 py-2.5 border-b border-[#E6EEE9] dark:border-[#1E3129] flex items-center justify-between text-xs text-[#55695E] dark:text-[#9BB2A5]">
          <span className="tabular-nums">
            {loading
              ? `Memuat data master ${meta.label}...`
              : compact && !debouncedSearch.trim() && prefix === 'Semua' && kind === 'icd10'
                ? `Menampilkan 25 diagnosis tersering dari ${results.totalMatches.toLocaleString('id-ID')} kode`
                : `Menampilkan ${results.items.length.toLocaleString('id-ID')} dari ${results.totalMatches.toLocaleString('id-ID')} hasil`}
          </span>
          <span className="font-mono text-[11px]">{meta.version}</span>
        </div>

        <div className={`${compact ? 'max-h-72' : 'max-h-[540px]'} overflow-y-auto`}>
          {loading && !dataset ? (
            <div className="p-4 space-y-2.5" aria-busy="true">
              {Array.from({ length: compact ? 5 : 8 }).map((_, idx) => (
                <div
                  key={idx}
                  className="h-9 rounded-lg bg-[#EEF3F0] dark:bg-[#1A2B23] animate-pulse"
                />
              ))}
            </div>
          ) : results.items.length === 0 ? (
            <div className="px-4 py-10 text-center text-sm text-[#55695E] dark:text-[#9BB2A5]">
              <p className="font-semibold text-[#0F1E17] dark:text-slate-200">
                Kode atau istilah tidak ditemukan
              </p>
              <p className="text-xs mt-1">
                Coba ubah kata kunci atau pilih awalan bab lain.
              </p>
            </div>
          ) : (
            <table className="w-full text-left border-collapse">
              <thead className="sticky top-0 bg-[#F6FAF8] dark:bg-[#15241D] border-b border-[#E6EEE9] dark:border-[#1E3129] text-[11px] font-semibold text-[#55695E] dark:text-[#9BB2A5]">
                <tr>
                  <th className="py-2.5 px-4 w-24">Kode</th>
                  <th className="py-2.5 px-3">
                    {kind === 'icd10' ? 'Nama Diagnosis' : 'Nama Tindakan / Kelompok'}
                  </th>
                  <th className="py-2.5 px-3 w-28 hidden sm:table-cell">Keterangan</th>
                  <th className="py-2.5 px-4 w-24 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EEF3F0] dark:divide-[#1D2F27] text-xs">
                {results.items.map((item) => {
                  const rowKey = `${kind}-${item.code}-${item.groupKind ?? 0}-${item.display}`;
                  const isCopied = copiedKey === rowKey;
                  return (
                    <tr
                      key={rowKey}
                      className="hover:bg-[#F7FBF9] dark:hover:bg-[#15261F] transition-colors"
                    >
                      <td className="py-2.5 px-4 font-mono tabular-nums font-bold text-[#15803D] dark:text-[#34D399] whitespace-nowrap align-top">
                        {item.code}
                      </td>
                      <td className="py-2.5 px-3 text-[#0F1E17] dark:text-slate-100 leading-snug align-top">
                        {item.display}
                      </td>
                      <td className="py-2.5 px-3 text-[#55695E] dark:text-[#9BB2A5] hidden sm:table-cell whitespace-nowrap align-top">
                        {item.groupKind === 1
                          ? 'Kelompok'
                          : item.groupKind === 2
                            ? 'Tindakan'
                            : item.meta || meta.label}
                      </td>
                      <td className="py-2.5 px-4 text-right align-top whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => void handleCopy(item.code, item.display, rowKey)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[#DCE5DF] dark:border-[#243B31] text-[11px] font-semibold text-[#0F1E17] dark:text-slate-200 hover:bg-[#EAF3EE] dark:hover:bg-[#1A3027] cursor-pointer"
                        >
                          {isCopied ? (
                            <>
                              <Check className="w-3 h-3 text-[#15803D] dark:text-[#34D399]" />
                              Disalin
                            </>
                          ) : (
                            <>
                              <Copy className="w-3 h-3" />
                              Salin
                            </>
                          )}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
}
