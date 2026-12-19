import { maskDmyInput } from '../shared/dateUtils';

interface IndoDateInputProps {
  value: string; // dd/mm/yyyy
  onChange: (val: string) => void;
  placeholder?: string;
  required?: boolean;
  className?: string;
}

export function IndoDateInput({
  value,
  onChange,
  placeholder = 'dd/mm/yyyy',
  required = false,
  className = '',
}: IndoDateInputProps) {
  return (
    <input
      type="text"
      inputMode="numeric"
      maxLength={10}
      required={required}
      value={value}
      placeholder={placeholder}
      onChange={(e) => onChange(maskDmyInput(e.target.value))}
      className={`w-full px-3.5 py-2 text-sm font-mono bg-[#F3F6F4] dark:bg-[#16261F] border border-[#DCE5DF] dark:border-[#243B31] rounded-xl text-[#0F1E17] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#15803D]/25 focus:border-[#15803D] ${className}`}
    />
  );
}
