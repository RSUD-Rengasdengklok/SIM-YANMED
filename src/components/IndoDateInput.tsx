import { useEffect, useMemo, useRef, useState } from 'react';
import { Calendar, ChevronLeft, ChevronRight } from 'lucide-react';
import { formatDmy, maskDmyInput, normalizeIsoDate } from '../shared/dateUtils';

interface IndoDateInputProps {
  value: string; // dd/mm/yyyy
  onChange: (val: string) => void;
  placeholder?: string;
  required?: boolean;
  className?: string;
  disabled?: boolean;
}

const BULAN_ID = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
];

const HARI_ID = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];

function getTodayDmy(): string {
  const now = new Date();
  return `${String(now.getDate()).padStart(2, '0')}/${String(now.getMonth() + 1).padStart(2, '0')}/${now.getFullYear()}`;
}

function parseCurrentValue(val: string): { year: number; month: number; day: number } | null {
  const trimmed = String(val || '').trim();
  if (!trimmed) return null;
  if (!/^\d{2}\/\d{2}\/\d{4}$/.test(trimmed) && !/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return null;
  const iso = normalizeIsoDate(trimmed);
  if (!iso || iso.length !== 10) return null;
  const [y, m, d] = iso.split('-').map(Number);
  if (!y || !m || !d || m < 1 || m > 12 || d < 1 || d > 31) return null;
  return { year: y, month: m - 1, day: d };
}

export function IndoDateInput({
  value,
  onChange,
  placeholder = 'dd/mm/yyyy',
  required = false,
  className = '',
  disabled = false,
}: IndoDateInputProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const todayDmy = getTodayDmy();
  const todayParsed = parseCurrentValue(todayDmy) || {
    year: new Date().getFullYear(),
    month: new Date().getMonth(),
    day: new Date().getDate(),
  };

  const selected = parseCurrentValue(value);
  const [open, setOpen] = useState(false);
  const [viewYear, setViewYear] = useState<number>(selected?.year ?? todayParsed.year);
  const [viewMonth, setViewMonth] = useState<number>(selected?.month ?? todayParsed.month);

  useEffect(() => {
    if (!open) return;
    const cur = parseCurrentValue(value);
    if (cur) {
      setViewYear(cur.year);
      setViewMonth(cur.month);
    }
  }, [open, value]);

  useEffect(() => {
    if (!open) return;
    const handleOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, [open]);

  const years = useMemo(() => {
    const maxY = todayParsed.year + 5;
    const list: number[] = [];
    for (let y = maxY; y >= 1920; y--) {
      list.push(y);
    }
    return list;
  }, [todayParsed.year]);

  const calendarCells = useMemo(() => {
    const firstDayOfWeek = new Date(viewYear, viewMonth, 1).getDay();
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
    const cells: Array<number | null> = [];
    for (let i = 0; i < firstDayOfWeek; i++) cells.push(null);
    for (let d = 1; d <= daysInMonth; d++) cells.push(d);
    while (cells.length % 7 !== 0) cells.push(null);
    return cells;
  }, [viewYear, viewMonth]);

  const shiftMonth = (delta: number) => {
    const dt = new Date(viewYear, viewMonth + delta, 1);
    setViewYear(dt.getFullYear());
    setViewMonth(dt.getMonth());
  };

  const selectDay = (day: number) => {
    const iso = `${viewYear}-${String(viewMonth + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    onChange(formatDmy(iso));
    setOpen(false);
  };

  return (
    <div ref={containerRef} className="relative w-full">
      <div className="relative flex items-center">
        <input
          type="text"
          inputMode="numeric"
          maxLength={10}
          required={required}
          disabled={disabled}
          value={value}
          placeholder={placeholder}
          onChange={(e) => onChange(maskDmyInput(e.target.value))}
          className={`w-full pl-3.5 pr-10 py-2 text-sm font-mono bg-[#F3F6F4] dark:bg-[#16261F] border border-[#DCE5DF] dark:border-[#243B31] rounded-xl text-[#0F1E17] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#15803D]/25 focus:border-[#15803D] disabled:opacity-60 ${className}`}
        />
        <button
          type="button"
          disabled={disabled}
          onClick={() => setOpen((o) => !o)}
          title="Buka Kalender (dd/mm/yyyy)"
          aria-label="Pilih tanggal dari kalender"
          className="absolute right-1.5 p-1.5 rounded-lg text-slate-500 hover:text-[#15803D] hover:bg-emerald-50 dark:text-slate-400 dark:hover:text-emerald-300 dark:hover:bg-emerald-950/60 transition-colors disabled:opacity-40"
        >
          <Calendar className="w-4 h-4" />
        </button>
      </div>

      {open && !disabled && (
        <div className="absolute left-0 mt-1.5 w-[276px] z-50 rounded-2xl border border-[#DCE5DF] dark:border-[#243B31] bg-white dark:bg-[#0F1B16] shadow-xl p-3">
          {/* Header Bulan & Tahun */}
          <div className="flex items-center justify-between gap-1.5 mb-2.5">
            <button
              type="button"
              onClick={() => shiftMonth(-1)}
              className="p-1.5 rounded-lg border border-[#DCE5DF] dark:border-[#243B31] text-slate-600 dark:text-slate-300 hover:bg-emerald-50 dark:hover:bg-emerald-950/50"
              aria-label="Bulan sebelumnya"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
            </button>
            <div className="flex items-center gap-1 flex-1 min-w-0">
              <select
                value={viewMonth}
                onChange={(e) => setViewMonth(Number(e.target.value))}
                className="flex-1 min-w-0 text-xs font-semibold bg-[#F3F6F4] dark:bg-[#16261F] border border-[#DCE5DF] dark:border-[#243B31] rounded-lg px-1.5 py-1 text-[#0F1E17] dark:text-white focus:outline-none"
                aria-label="Pilih bulan"
              >
                {BULAN_ID.map((m, idx) => (
                  <option key={m} value={idx} className="bg-white dark:bg-[#111D18]">
                    {m}
                  </option>
                ))}
              </select>
              <select
                value={viewYear}
                onChange={(e) => setViewYear(Number(e.target.value))}
                className="w-[70px] text-xs font-mono font-semibold bg-[#F3F6F4] dark:bg-[#16261F] border border-[#DCE5DF] dark:border-[#243B31] rounded-lg px-1.5 py-1 text-[#0F1E17] dark:text-white focus:outline-none"
                aria-label="Pilih tahun"
              >
                {years.map((y) => (
                  <option key={y} value={y} className="bg-white dark:bg-[#111D18]">
                    {y}
                  </option>
                ))}
              </select>
            </div>
            <button
              type="button"
              onClick={() => shiftMonth(1)}
              className="p-1.5 rounded-lg border border-[#DCE5DF] dark:border-[#243B31] text-slate-600 dark:text-slate-300 hover:bg-emerald-50 dark:hover:bg-emerald-950/50"
              aria-label="Bulan berikutnya"
            >
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Nama Hari */}
          <div className="grid grid-cols-7 gap-0.5 mb-1">
            {HARI_ID.map((h, idx) => (
              <div
                key={h}
                className={`text-center text-[10px] font-bold py-1 ${
                  idx === 0 ? 'text-rose-500 dark:text-rose-400' : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                {h}
              </div>
            ))}
          </div>

          {/* Grid Tanggal */}
          <div className="grid grid-cols-7 gap-0.5">
            {calendarCells.map((day, idx) => {
              if (day === null) return <div key={`empty-${idx}`} className="h-8" />;
              const isSelected =
                selected !== null &&
                selected.year === viewYear &&
                selected.month === viewMonth &&
                selected.day === day;
              const isToday =
                todayParsed.year === viewYear &&
                todayParsed.month === viewMonth &&
                todayParsed.day === day;
              return (
                <button
                  key={`d-${day}`}
                  type="button"
                  onClick={() => selectDay(day)}
                  className={`h-8 w-full rounded-lg text-xs font-mono font-semibold transition-colors ${
                    isSelected
                      ? 'bg-[#15803D] text-white shadow-sm'
                      : isToday
                        ? 'bg-emerald-50 dark:bg-emerald-950/60 text-[#15803D] dark:text-emerald-300 ring-1 ring-[#15803D]/50'
                        : 'text-[#0F1E17] dark:text-slate-200 hover:bg-emerald-50 dark:hover:bg-emerald-950/40'
                  }`}
                >
                  {day}
                </button>
              );
            })}
          </div>

          {/* Footer Aksi */}
          <div className="flex items-center justify-between gap-2 mt-2.5 pt-2 border-t border-[#E6EEE9] dark:border-[#1E332A]">
            <button
              type="button"
              onClick={() => {
                onChange(todayDmy);
                setOpen(false);
              }}
              className="text-[11px] font-semibold text-[#15803D] dark:text-emerald-400 hover:underline"
            >
              Hari Ini ({todayDmy})
            </button>
            <div className="flex items-center gap-2">
              {!required && value && (
                <button
                  type="button"
                  onClick={() => {
                    onChange('');
                    setOpen(false);
                  }}
                  className="text-[11px] font-semibold text-slate-500 hover:text-rose-600 dark:text-slate-400"
                >
                  Hapus
                </button>
              )}
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="text-[11px] font-semibold px-2 py-0.5 rounded-md bg-slate-100 dark:bg-[#16261F] text-slate-600 dark:text-slate-300"
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
