import React from 'react';

interface BrandLogoProps {
  compact?: boolean;
  darkText?: boolean;
}

export const BrandLogo: React.FC<BrandLogoProps> = ({
  compact = false,
  darkText = true,
}) => {
  return (
    <div className="inline-flex items-center gap-2.5">
      <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full border ${darkText ? 'border-[var(--brand-primary)] text-[var(--brand-primary)]' : 'border-white/40 text-white'}`}>
        <svg width="28" height="28" viewBox="0 0 32 32" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 25H28M6 24V18C6 7 26 7 26 18V24M11 24V18C11 12 21 12 21 18V24M16 12V4M16 8C11 8 10 4 10 4C14 3 16 5 16 8ZM16 6C20 6 23 3 23 3C19 1 16 3 16 6Z"/></svg>
      </div>
      {!compact && (
        <div className="leading-tight">
          <span
            className={`block text-base font-bold tracking-tight ${
              darkText ? 'text-[var(--brand-primary)]' : 'text-white'
            }`}
          >
            ANNA-SETU
          </span>
          <span
            className={`block text-[10px] font-medium uppercase tracking-wider ${
              darkText ? 'text-slate-500 dark:text-slate-300' : 'text-slate-300'
            }`}
          >
            Team INFINOVA
          </span>
        </div>
      )}
    </div>
  );
};
