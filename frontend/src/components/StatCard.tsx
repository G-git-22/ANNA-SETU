import React from 'react';
import type { LucideIcon } from 'lucide-react';

interface StatCardProps {
  title: string;
  value: React.ReactNode;
  subtitle?: string;
  icon: LucideIcon;
  accent?: 'navy' | 'emerald' | 'amber' | 'rose';
  loading?: boolean;
}

const ACCENT_CLASSES: Record<NonNullable<StatCardProps['accent']>, string> = {
  navy: 'bg-[#EBF2F9] text-[#315B88] dark:bg-[#1D2C43] dark:text-[#80A9D6]',
  emerald: 'bg-[#E5F5EE] text-[#087F5B] dark:bg-[#183D35] dark:text-[#42C99A]',
  amber: 'bg-[#FEF6E6] text-[#A96808] dark:bg-[#382913] dark:text-[#F2B84B]',
  rose: 'bg-[#FDF0F0] text-[#C43D43] dark:bg-[#3B1B22] dark:text-[#FF7379]',
};

export const StatCard: React.FC<StatCardProps> = ({
  title,
  value,
  subtitle,
  icon: Icon,
  accent = 'navy',
  loading = false,
}) => {
  return (
    <div className="stat-card card-surface p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[10px] font-semibold uppercase leading-relaxed tracking-[0.1em] text-[var(--text-secondary)]">
            {title}
          </p>
          {loading ? (
            <div className="shimmer-skeleton mt-2 h-8 w-24 rounded" />
          ) : (
            <p className="mt-2 text-[1.9rem] font-normal leading-none tracking-tight text-[var(--text-primary)]">
              {value}
            </p>
          )}
          {subtitle && (
            <p className="mt-2 text-xs leading-relaxed text-[var(--text-secondary)]">
              {subtitle}
            </p>
          )}
        </div>
        <div
          className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${ACCENT_CLASSES[accent]}`}
        >
          <Icon className="h-5 w-5" aria-hidden="true" />
        </div>
      </div>
    </div>
  );
};
