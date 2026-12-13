import React from 'react';
import { Info } from 'lucide-react';

interface DevPlaceholderBannerProps {
  context?: string;
}

export const DevPlaceholderBanner: React.FC<DevPlaceholderBannerProps> = ({
  context = 'Operational records shown below use labelled development placeholders while MySQL CRUD endpoints are being finalized.',
}) => {
  return (
    <div
      role="status"
      className="flex items-start gap-3 rounded-xl border border-[#A96808]/25 bg-[#FEF6E6] px-4 py-3 text-xs text-[#A96808] dark:border-[#F2B84B]/30 dark:bg-[#382913] dark:text-[#F2B84B] sm:text-sm"
    >
      <Info className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
      <div>
        <span className="font-semibold">Development Placeholder Dataset: </span>
        <span>{context}</span>
      </div>
    </div>
  );
};
