import { useMemo, useState } from 'react';
import { Activity, BedDouble, Check, Search, X } from 'lucide-react';
import type { RanapBed } from '../shared/types';
import { IPI_UNIT_LABELS, IPI_UNIT_ORDER } from '../shared/ipi';
import { RANAP_ZONES } from '../shared/ranap';
import type { ReadyIntensiveBedOption } from './RanapEpisodeModals';

export const IPI_BED_PREFIX = 'IPI:';

type FilterScope = 'ALL' | 'RANAP' | 'IPI';

interface RanapBedTargetPickerProps {
  label: string;
  value: string;
  onChange: (nextValue: string) => void;
  readyBeds: RanapBed[];
  intensiveBeds: ReadyIntensiveBedOption[];
  showFloorInGroup?: boolean;
  errorMessage?: string;
}

export function RanapBedTargetPicker({
  label,
  value,
  onChange,
  readyBeds,
  intensiveBeds,
  showFloorInGroup = false,
  errorMessage,
}: RanapBedTargetPickerProps) {
  const [query, setQuery] = useState('');
  const [scope, setScope] = useState<FilterScope>('ALL');

  const readyIntensiveBeds = useMemo(
    () => intensiveBeds.filter((b) => b.isActive !== false && b.statusBed === 'READY'),
    [intensiveBeds]
  );

  const normalizedQuery = query.trim().toLowerCase();

  const filteredRanap = useMemo(() => {
    if (scope === 'IPI') return [];
    if (!normalizedQuery) return readyBeds;
    return readyBeds.filter((b) => {
      const hay = `${b.noKamar} ${b.noBed} ${b.kelas} ${b.namaZona} ${b.kodeZona} ${b.lantai || ''} biasa ranap rawat inap`.toLowerCase();
      return hay.includes(normalizedQuery);
    });
  }, [readyBeds, scope, normalizedQuery]);

  const filteredIntensive = useMemo(() => {
    if (scope === 'RANAP') return [];
    if (!normalizedQuery) return readyIntensiveBeds;
    return readyIntensiveBeds.filter((b) => {
      const unitLabel = IPI_UNIT_LABELS[b.kodeUnit] || b.namaUnit;
      const hay = `${b.noBed} ${b.kodeUnit} ${b.namaUnit} ${unitLabel} ${b.lantai} ${b.tipeBed} ${b.catatanBed || ''} intensif intensive ipi`.toLowerCase();
      return hay.includes(normalizedQuery);
    });
  }, [readyIntensiveBeds, scope, normalizedQuery]);

  const ranapGroups = useMemo(() => {
    return RANAP_ZONES.map((z) => ({
      key: `RANAP-${z.kode}`,
      title: showFloorInGroup ? `${z.nama} · ${z.lantai}` : z.nama,
      items: filteredRanap.filter((b) => b.kodeZona === z.kode),
    })).filter((g) => g.items.length > 0);
  }, [filteredRanap, showFloorInGroup]);

  const ipiGroups = useMemo(() => {
    return IPI_UNIT_ORDER.map((unitCode) => ({
      key: `IPI-${unitCode}`,
      unitCode,
      title: `Ruang Intensif · ${IPI_UNIT_LABELS[unitCode]}`,
      items: filteredIntensive.filter((b) => b.kodeUnit === unitCode),
    })).filter((g) => g.items.length > 0);
  }, [filteredIntensive]);

  const selectedSummary = useMemo(() => {
    if (!value) return null;
    if (value.startsWith(IPI_BED_PREFIX)) {
      const idBed = value.slice(IPI_BED_PREFIX.length);
      const found = readyIntensiveBeds.find((b) => b.idBed === idBed);
      if (!found) return null;
      return {
        isIntensive: true,
        label: `Ruang Intensif · ${found.namaUnit} · ${found.noBed} (${found.tipeBed})`,
      };
    }
    const found = readyBeds.find((b) => b.id === value);
    if (!found) return null;
    return {
      isIntensive: false,
      label: `${found.namaZona} · ${found.noKamar} · ${found.noBed} (${found.kelas})`,
    };
  }, [value, readyBeds, readyIntensiveBeds]);

  const totalAll = readyBeds.length + readyIntensiveBeds.length;
  const totalMatches = filteredRanap.length + filteredIntensive.length;

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <label className="block text-[11px] font-semibold text-[#55695E] dark:text-[#9BB2A5]">
          {label}
        </label>
        <span className="text-[11px] font-medium text-[#6B8175] dark:text-[#8DA898] tabular-nums">
          {totalMatches} dari {totalAll} READY
        </span>
      </div>

      {/* Search Bar */}
      <div className="relative">
        <Search
          className="w-3.5 h-3.5 text-[#6B8175] dark:text-[#8DA898] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
          aria-hidden="true"
        />
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Cari kamar, bed, kelas, zona, atau ICU/PICU/NICU/PERINA/HCU..."
          className="w-full pl-9 pr-8 py-2 rounded-xl bg-[#F6F9F7] dark:bg-[#0D1713] border border-[#DCE5DF] dark:border-[#243B31] text-xs text-[#0F1E17] dark:text-white placeholder:text-[#7B9285] dark:placeholder:text-[#6E887A] focus:outline-none focus:ring-2 focus:ring-[#15803D]/25 focus:border-[#15803D]"
        />
        {query && (
          <button
            type="button"
            onClick={() => setQuery('')}
            aria-label="Hapus pencarian"
            className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#6B8175] hover:text-[#0F1E17] dark:hover:text-white cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      {/* Quick Filter Segmented Control */}
      <div className="flex items-center gap-1 p-1 rounded-xl bg-[#EDF3EE] dark:bg-[#0B1511] border border-[#DCE5DF] dark:border-[#20332A]">
        {(
          [
            { key: 'ALL', text: 'Semua', count: totalAll },
            { key: 'RANAP', text: 'Biasa (Ranap)', count: readyBeds.length },
            { key: 'IPI', text: 'Intensif (IPI)', count: readyIntensiveBeds.length },
          ] as Array<{ key: FilterScope; text: string; count: number }>
        ).map((tab) => {
          const active = scope === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => setScope(tab.key)}
              className={[
                'flex-1 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold transition-colors whitespace-nowrap tabular-nums cursor-pointer',
                active
                  ? tab.key === 'IPI'
                    ? 'bg-sky-600 text-white shadow-xs'
                    : 'bg-white dark:bg-[#162720] text-[#0F1E17] dark:text-white shadow-xs'
                  : 'text-[#55695E] dark:text-[#9BB2A5] hover:text-[#0F1E17] dark:hover:text-white',
              ].join(' ')}
            >
              {tab.text} ({tab.count})
            </button>
          );
        })}
      </div>

      {/* Scrollable Grouped Results */}
      <div
        className={[
          'max-h-56 overflow-y-auto rounded-2xl border bg-[#FBFDFB] dark:bg-[#0C1612] divide-y divide-[#E6EEE9] dark:divide-[#1C2F26]',
          errorMessage
            ? 'border-rose-400 dark:border-rose-500/70'
            : 'border-[#DCE5DF] dark:border-[#243B31]',
        ].join(' ')}
      >
        {totalMatches === 0 ? (
          <div className="px-4 py-6 text-center space-y-2">
            <p className="text-xs text-[#55695E] dark:text-[#9BB2A5]">
              {totalAll === 0
                ? 'Tidak ada tempat tidur berstatus READY saat ini.'
                : 'Tidak ada bed yang cocok dengan pencarian Anda.'}
            </p>
            {(query || scope !== 'ALL') && (
              <button
                type="button"
                onClick={() => {
                  setQuery('');
                  setScope('ALL');
                }}
                className="text-xs font-semibold text-[#15803D] dark:text-emerald-400 hover:underline cursor-pointer"
              >
                Reset pencarian &amp; filter
              </button>
            )}
          </div>
        ) : (
          <>
            {ranapGroups.map((group) => (
              <div key={group.key}>
                <div className="sticky top-0 z-10 flex items-center justify-between px-3 py-1.5 bg-[#EDF3EE] dark:bg-[#12201A] border-b border-[#DCE5DF] dark:border-[#1E3329] text-[10.5px] font-bold text-[#3B5246] dark:text-[#A9C4B5]">
                  <span className="truncate">{group.title}</span>
                  <span className="tabular-nums shrink-0 ml-2">{group.items.length} READY</span>
                </div>
                <div className="divide-y divide-[#EDF3EE] dark:divide-[#172820]">
                  {group.items.map((b) => {
                    const selected = value === b.id;
                    return (
                      <button
                        key={b.id}
                        type="button"
                        onClick={() => onChange(b.id)}
                        className={[
                          'w-full flex items-center justify-between gap-3 px-3 py-2 text-left text-xs transition-colors cursor-pointer',
                          selected
                            ? 'bg-[#E7F5EC] dark:bg-[#123322] text-[#0D5B2B] dark:text-emerald-200 font-semibold'
                            : 'hover:bg-[#F2F7F4] dark:hover:bg-[#14231C] text-[#0F1E17] dark:text-white',
                        ].join(' ')}
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <BedDouble
                            className={`w-3.5 h-3.5 shrink-0 ${
                              selected ? 'text-[#15803D] dark:text-emerald-400' : 'text-[#6B8175] dark:text-[#7E9A8A]'
                            }`}
                          />
                          <span className="truncate">
                            {b.noKamar} · {b.noBed}
                          </span>
                          <span className="text-[#6B8175] dark:text-[#8DA898] shrink-0">· {b.kelas}</span>
                        </div>
                        {selected && (
                          <span className="inline-flex items-center gap-1 text-[10.5px] font-semibold text-[#15803D] dark:text-emerald-300 shrink-0">
                            <Check className="w-3.5 h-3.5" />
                            Terpilih
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}

            {ipiGroups.map((group) => (
              <div key={group.key}>
                <div className="sticky top-0 z-10 flex items-center justify-between px-3 py-1.5 bg-sky-50 dark:bg-sky-950/60 border-b border-sky-200/80 dark:border-sky-900/70 text-[10.5px] font-bold text-sky-900 dark:text-sky-200">
                  <span className="truncate">{group.title}</span>
                  <span className="tabular-nums shrink-0 ml-2">{group.items.length} READY</span>
                </div>
                <div className="divide-y divide-sky-100/80 dark:divide-sky-950/70">
                  {group.items.map((b) => {
                    const optionVal = `${IPI_BED_PREFIX}${b.idBed}`;
                    const selected = value === optionVal;
                    return (
                      <button
                        key={b.idBed}
                        type="button"
                        onClick={() => onChange(optionVal)}
                        className={[
                          'w-full flex items-center justify-between gap-3 px-3 py-2 text-left text-xs transition-colors cursor-pointer',
                          selected
                            ? 'bg-sky-100/90 dark:bg-sky-900/45 text-sky-950 dark:text-sky-100 font-semibold'
                            : 'hover:bg-sky-50/70 dark:hover:bg-sky-950/35 text-[#0F1E17] dark:text-white',
                        ].join(' ')}
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <Activity
                            className={`w-3.5 h-3.5 shrink-0 ${
                              selected ? 'text-sky-700 dark:text-sky-300' : 'text-sky-600/80 dark:text-sky-400/80'
                            }`}
                          />
                          <span className="truncate font-medium">{b.noBed}</span>
                          <span className="text-[#5A7078] dark:text-sky-200/70 truncate">
                            · {b.lantai} · {b.tipeBed}
                          </span>
                        </div>
                        {selected && (
                          <span className="inline-flex items-center gap-1 text-[10.5px] font-semibold text-sky-700 dark:text-sky-300 shrink-0">
                            <Check className="w-3.5 h-3.5" />
                            Terpilih
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </>
        )}
      </div>

      {/* Selected Summary / Validation */}
      {errorMessage ? (
        <p className="text-[11px] font-semibold text-rose-600 dark:text-rose-400">{errorMessage}</p>
      ) : selectedSummary ? (
        <p
          className={`text-[11px] font-medium ${
            selectedSummary.isIntensive
              ? 'text-sky-800 dark:text-sky-300'
              : 'text-[#156C35] dark:text-emerald-300'
          }`}
        >
          Terpilih: <strong>{selectedSummary.label}</strong>
        </p>
      ) : (
        <p className="text-[11px] text-[#6B8175] dark:text-[#8DA898]">
          Pilih salah satu bed biasa (Rawat Inap) atau Ruang Intensif (ICU/PICU/NICU/PERINA/HCU).
        </p>
      )}
    </div>
  );
}
