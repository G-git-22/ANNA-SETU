import React, { useState } from 'react';
import { HelpCircle } from 'lucide-react';

interface HelpTooltipProps {
  title: string;
  description: string;
}

export const HelpTooltip: React.FC<HelpTooltipProps> = ({ title, description }) => {
  const [open, setOpen] = useState(false);

  return (
    <span className="relative inline-flex items-center">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        onBlur={() => setTimeout(() => setOpen(false), 150)}
        aria-label={`Help: ${title}`}
        aria-expanded={open}
        className="inline-flex h-5 w-5 items-center justify-center rounded-full text-[#526176] transition-colors hover:bg-[#F7F9FC] hover:text-[#17243A] focus:outline-none focus:ring-2 focus:ring-[#087F5B]/40 dark:text-[#94A3B8] dark:hover:bg-[#1D2C43] dark:hover:text-[#F1F5F9]"
      >
        <HelpCircle className="h-3.5 w-3.5" aria-hidden="true" />
      </button>
      {open && (
        <div
          role="tooltip"
          className="absolute bottom-full left-1/2 z-50 mb-2 w-64 -translate-x-1/2 rounded-xl border border-[#DFE5EC] bg-white p-3 text-left shadow-elevated dark:border-[#304158] dark:bg-[#1D2C43]"
        >
          <p className="text-xs font-semibold text-[#17243A] dark:text-[#F1F5F9]">{title}</p>
          <p className="mt-1 text-[11px] leading-relaxed text-[#526176] dark:text-[#C0CBD9]">
            {description}
          </p>
        </div>
      )}
    </span>
  );
};
