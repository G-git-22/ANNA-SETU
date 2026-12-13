import React, { useState } from 'react';
import { motion } from 'framer-motion';

interface PartitionBlocks3DProps {
  n: number;
  partitions: number[][];
}

/**
 * Interactive 3D-perspective integer partition block visualizer showing how
 * an integer n decomposes into distinct discrete parts.
 */
export const PartitionBlocks3D: React.FC<PartitionBlocks3DProps> = ({
  n,
  partitions,
}) => {
  const [selectedIdx, setSelectedIdx] = useState(0);

  if (!partitions || partitions.length === 0) return null;
  const active = partitions[Math.min(selectedIdx, partitions.length - 1)] ?? [];

  return (
    <div className="card-surface p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-semibold text-[#101B2D] dark:text-white">
            3D Partition Block Decomposition (n = {n})
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Select any partition below to animate its discrete block transformation
          </p>
        </div>
        <span className="rounded-lg bg-[#DDF5EA] px-2.5 py-1 font-mono text-xs font-semibold text-[#101B2D]">
          [{active.join(' + ')}] = {n}
        </span>
      </div>

      {/* 3D Perspective Block Stack */}
      <div className="mt-4 flex min-h-[96px] flex-wrap items-end gap-2.5 rounded-xl bg-slate-50 p-4 dark:bg-[#101B2D]">
        {active.map((part, idx) => (
          <motion.div
            key={`${selectedIdx}-${idx}-${part}`}
            initial={{ opacity: 0, y: 12, scale: 0.9 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ duration: 0.22, delay: idx * 0.04 }}
            style={{ width: `${Math.max(36, part * 18)}px` }}
            className="flex h-11 items-center justify-center rounded-lg border-b-4 border-[#047857] bg-[#10A878] font-mono text-xs font-bold text-white shadow-md"
            title={`Part size: ${part}`}
          >
            {part}
          </motion.div>
        ))}
      </div>

      {/* Partition Selector Pills */}
      <div className="mt-4 flex flex-wrap gap-1.5">
        {partitions.slice(0, 14).map((p, idx) => (
          <button
            key={`${idx}-${p.join('-')}`}
            type="button"
            onClick={() => setSelectedIdx(idx)}
            className={`rounded-md px-2.5 py-1 font-mono text-[11px] transition-colors ${
              idx === selectedIdx
                ? 'bg-[#101B2D] text-white dark:bg-[#10A878]'
                : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-[#17243A] dark:text-slate-200'
            }`}
          >
            {p.join('+')}
          </button>
        ))}
      </div>
    </div>
  );
};
