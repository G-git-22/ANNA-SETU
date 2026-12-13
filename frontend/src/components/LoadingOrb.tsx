import React from 'react';

export const LoadingOrb: React.FC<{ label?: string }> = ({
  label = 'Synchronizing intelligence engine...',
}) => (
  <div className="flex flex-col items-center justify-center gap-3 py-10">
    <div className="relative flex h-12 w-12 items-center justify-center">
      <span className="absolute inset-0 animate-ping rounded-full bg-[#10A878]/25" />
      <span className="h-7 w-7 rounded-full bg-gradient-to-tr from-[#101B2D] to-[#10A878] shadow-md" />
    </div>
    <p className="text-xs font-medium text-slate-500 dark:text-slate-400">{label}</p>
  </div>
);

export const SkeletonCard: React.FC = () => (
  <div className="card-surface p-5">
    <div className="shimmer-skeleton h-3 w-24 rounded" />
    <div className="shimmer-skeleton mt-3 h-7 w-32 rounded" />
    <div className="shimmer-skeleton mt-2 h-3 w-20 rounded" />
  </div>
);
