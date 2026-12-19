interface Time24InputProps {
  value: string; // HH:MM or ''
  onChange: (val: string) => void;
  allowEmpty?: boolean;
}

const HOURS = Array.from({ length: 24 }, (_, i) => String(i).padStart(2, '0'));
const MINUTES = Array.from({ length: 60 }, (_, i) => String(i).padStart(2, '0'));

export function Time24Input({ value, onChange, allowEmpty = false }: Time24InputProps) {
  const [h = '', m = ''] = value && value.includes(':') ? value.split(':') : ['', ''];

  const handleHour = (nextH: string) => {
    if (!nextH) {
      onChange('');
      return;
    }
    onChange(`${nextH}:${m || '00'}`);
  };

  const handleMin = (nextM: string) => {
    if (!nextM) {
      onChange('');
      return;
    }
    onChange(`${h || '00'}:${nextM}`);
  };

  return (
    <div className="flex items-center gap-1.5 bg-[#F3F6F4] dark:bg-[#16261F] border border-[#DCE5DF] dark:border-[#243B31] rounded-xl px-2.5 py-2">
      <select
        value={h}
        onChange={(e) => handleHour(e.target.value)}
        className="flex-1 bg-transparent text-sm font-mono font-semibold text-center text-[#0F1E17] dark:text-white focus:outline-none"
        aria-label="Jam (24 jam)"
      >
        {allowEmpty && <option value="">--</option>}
        {HOURS.map((hr) => (
          <option key={hr} value={hr} className="bg-white dark:bg-[#111D18]">{hr}</option>
        ))}
      </select>
      <span className="font-mono font-bold text-slate-400">:</span>
      <select
        value={m}
        onChange={(e) => handleMin(e.target.value)}
        className="flex-1 bg-transparent text-sm font-mono font-semibold text-center text-[#0F1E17] dark:text-white focus:outline-none"
        aria-label="Menit"
      >
        {allowEmpty && <option value="">--</option>}
        {MINUTES.map((mn) => (
          <option key={mn} value={mn} className="bg-white dark:bg-[#111D18]">{mn}</option>
        ))}
      </select>
      <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 pr-1">WIB</span>
    </div>
  );
}
