interface CircularRingProps {
  percent: number;
  color: string;
  size?: number;
  strokeWidth?: number;
  label?: string;
}

export function CircularRing({
  percent,
  color,
  size = 64,
  strokeWidth = 6,
  label,
}: CircularRingProps) {
  const clamped = Math.max(0, Math.min(100, percent));
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (clamped / 100) * circumference;

  return (
    <div className="relative inline-flex items-center justify-center shrink-0" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="currentColor"
          strokeWidth={strokeWidth}
          className="text-slate-200 dark:text-slate-800"
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={color}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          style={{ transition: 'stroke-dashoffset 0.35s ease' }}
        />
      </svg>
      <span className="absolute text-xs font-bold font-mono tabular-nums text-[#0F1E17] dark:text-white">
        {label ?? `${Math.round(clamped)}%`}
      </span>
    </div>
  );
}
