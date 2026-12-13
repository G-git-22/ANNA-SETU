import React from 'react';
import { Scale } from 'lucide-react';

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
      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#0F2744] text-white shadow-sm ring-1 ring-white/10">
        <Scale className="h-5 w-5 text-[#10B981]" aria-hidden="true" />
      </div>
      {!compact && (
        <div className="leading-tight">
          <span
            className={`block text-base font-bold tracking-tight ${
              darkText ? 'text-[#0F2744]' : 'text-white'
            }`}
          >
            ANNA-SETU
          </span>
          <span
            className={`block text-[10px] font-medium uppercase tracking-wider ${
              darkText ? 'text-slate-500' : 'text-slate-300'
            }`}
          >
            Team INFINOVA
          </span>
        </div>
      )}
    </div>
  );
};
