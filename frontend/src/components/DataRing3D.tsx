import React from 'react';
import { usePreferences } from './PreferencesProvider';

interface DataRing3DProps {
  percent: number;
  label: string;
  size?: number;
  color?: string;
}

export const DataRing3D: React.FC<DataRing3DProps> = ({
  percent,
  label,
  size = 86,
  color,
}) => {
  const { resolvedTheme } = usePreferences();
  const activeColor = color ?? (resolvedTheme === 'dark' ? '#42C99A' : '#087F5B');
  const clamped = Math.max(0, Math.min(100, percent));
  const stroke = 8;
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (clamped / 100) * circumference;

  return (
    <div className="inline-flex flex-col items-center gap-1.5">
      <div className="relative" style={{ width: size, height: size }}>
        <svg width={size} height={size} className="-rotate-90 drop-shadow-sm">
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke="currentColor"
            strokeWidth={stroke}
            className="text-slate-200 dark:text-slate-700"
          />
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke={activeColor}
            strokeWidth={stroke}
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={offset}
            className="transition-all duration-700 ease-out"
          />
        </svg>
        <span className="absolute inset-0 flex items-center justify-center font-mono text-xs font-bold text-[#101B2D] dark:text-white">
          {clamped.toFixed(0)}%
        </span>
      </div>
      <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
        {label}
      </span>
    </div>
  );
};
