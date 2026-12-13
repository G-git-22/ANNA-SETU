import type { AllocationRunItem, CongruenceCheck } from '../types';

/**
 * Exact integer partition count p(n) via dynamic programming using BigInt.
 */
export function exactPartitionCount(n: number): bigint {
  if (!Number.isInteger(n) || n < 0) {
    throw new Error('n must be a non-negative integer');
  }
  const dp: bigint[] = new Array(n + 1).fill(0n);
  dp[0] = 1n;
  for (let part = 1; part <= n; part += 1) {
    for (let total = part; total <= n; total += 1) {
      dp[total] += dp[total - part];
    }
  }
  return dp[n];
}

/**
 * Leading-term Hardy-Ramanujan asymptotic approximation for p(n).
 */
export function hardyRamanujanApprox(n: number): number {
  if (n <= 0) return 1;
  const exponent = Math.PI * Math.sqrt((2 * n) / 3);
  const denominator = 4 * n * Math.sqrt(3);
  return Math.exp(exponent) / denominator;
}

export function hardyRamanujanSafe(n: number): {
  floatValue: number | null;
  scientific: string;
  log10Value: number;
  overflowed: boolean;
} {
  if (n <= 0) {
    return { floatValue: 1, scientific: '1.000000e+0', log10Value: 0, overflowed: false };
  }
  const lnVal = Math.PI * Math.sqrt((2 * n) / 3) - Math.log(4 * n * Math.sqrt(3));
  const log10Val = lnVal / Math.LN10;
  const exp10 = Math.floor(log10Val);
  const mantissa = Math.pow(10, log10Val - exp10);
  const scientific = `${mantissa.toFixed(6)}e+${exp10}`;
  const rawFloat = Math.exp(lnVal);
  const overflowed = !Number.isFinite(rawFloat);
  return {
    floatValue: overflowed ? null : rawFloat,
    scientific,
    log10Value: Number(log10Val.toFixed(6)),
    overflowed,
  };
}

export function boundedPartitionCount(
  n: number,
  maxParts: number | null = null,
  maxPartSize: number | null = null
): bigint {
  if (n < 0) throw new Error('n must be non-negative');
  if (n === 0) return 1n;
  if (maxParts === 0 || maxPartSize === 0) return 0n;

  const limitSize = maxPartSize === null ? n : Math.min(n, maxPartSize);
  const limitParts = maxParts === null ? n : Math.min(n, maxParts);

  const dp: bigint[][] = Array.from({ length: n + 1 }, () =>
    new Array<bigint>(limitParts + 1).fill(0n)
  );
  dp[0][0] = 1n;

  for (let part = 1; part <= limitSize; part += 1) {
    for (let total = part; total <= n; total += 1) {
      for (let parts = 1; parts <= limitParts; parts += 1) {
        dp[total][parts] += dp[total - part][parts - 1];
      }
    }
  }
  return dp[n].reduce((acc, v) => acc + v, 0n);
}

export function countPackagingConfigurations(
  quantity: number,
  allowedSizes: number[],
  maxPackages: number | null = null
): bigint {
  if (quantity < 0) throw new Error('Quantity must be non-negative');
  const uniqueSizes = Array.from(new Set(allowedSizes)).sort((a, b) => a - b);
  if (uniqueSizes.length === 0 || uniqueSizes.some((s) => !Number.isInteger(s) || s <= 0)) {
    throw new Error('Allowed package sizes must be positive integers');
  }
  if (quantity === 0) return 1n;
  if (maxPackages === 0) return 0n;

  if (maxPackages === null) {
    const dp = new Array<bigint>(quantity + 1).fill(0n);
    dp[0] = 1n;
    for (const size of uniqueSizes) {
      for (let total = size; total <= quantity; total += 1) {
        dp[total] += dp[total - size];
      }
    }
    return dp[quantity];
  }

  const dp2d: bigint[][] = Array.from({ length: quantity + 1 }, () =>
    new Array<bigint>(maxPackages + 1).fill(0n)
  );
  dp2d[0][0] = 1n;
  for (const size of uniqueSizes) {
    for (let total = size; total <= quantity; total += 1) {
      for (let cnt = 1; cnt <= maxPackages; cnt += 1) {
        dp2d[total][cnt] += dp2d[total - size][cnt - 1];
      }
    }
  }
  return dp2d[quantity].reduce((acc, v) => acc + v, 0n);
}

export function generatePackagingConfigurations(
  quantity: number,
  allowedSizes: number[],
  maxPackages: number | null = null,
  limit = 24
): number[][] {
  if (quantity <= 0 || quantity > 100 || allowedSizes.length === 0) return [];
  const sizes = Array.from(new Set(allowedSizes))
    .filter((s) => s > 0)
    .sort((a, b) => b - a);
  const results: number[][] = [];

  function backtrack(remaining: number, startIdx: number, current: number[]): void {
    if (results.length >= limit) return;
    if (remaining === 0) {
      results.push([...current]);
      return;
    }
    if (maxPackages !== null && current.length >= maxPackages) return;
    for (let i = startIdx; i < sizes.length; i += 1) {
      if (sizes[i] <= remaining) {
        current.push(sizes[i]);
        backtrack(remaining - sizes[i], i, current);
        current.pop();
      }
    }
  }

  backtrack(quantity, 0, []);
  return results;
}

export function generateStructuredKitConfigurations(
  targetKg: number,
  allowedSizes: number[],
  maxPackages: number | null = null,
  availableInventoryKg: number | null = null,
  limit = 50
) {
  const totalConfigurations = countPackagingConfigurations(targetKg, allowedSizes, maxPackages);
  const raw = generatePackagingConfigurations(targetKg, allowedSizes, maxPackages, limit);
  const sizesSorted = Array.from(new Set(allowedSizes)).sort((a, b) => b - a);

  const configurations = raw.map((parts, idx) => {
    const packageCounts: Record<string, number> = {};
    sizesSorted.forEach((s) => {
      packageCounts[String(s)] = 0;
    });
    parts.forEach((p) => {
      packageCounts[String(p)] = (packageCounts[String(p)] ?? 0) + 1;
    });
    const totalWeightKg = parts.reduce((a, b) => a + b, 0);
    const exceedsInventory =
      availableInventoryKg !== null && totalWeightKg > availableInventoryKg;
    const feasible = totalWeightKg === targetKg && !exceedsInventory;
    return {
      id: `KIT-${targetKg}-${idx + 1}`,
      packageCounts,
      totalWeightKg,
      packageCount: parts.length,
      remainingKg: Math.max(0, targetKg - totalWeightKg),
      feasible,
      feasibilityNote: exceedsInventory
        ? `Exceeds available inventory (${availableInventoryKg} kg)`
        : 'Feasible discrete kit configuration',
    };
  });

  const infeasibleReason =
    totalConfigurations === 0n
      ? `Impossible combination: ${targetKg} kg cannot be formed exactly from package sizes [${sizesSorted.join(', ')}] kg.`
      : null;

  return { totalConfigurations, configurations, infeasibleReason };
}

export function partitionLengthDistribution(
  n: number
): Array<{ parts: number; count: number }> {
  if (n <= 0 || n > 40) return [];
  const dp: number[][] = Array.from({ length: n + 1 }, () =>
    new Array<number>(n + 1).fill(0)
  );
  dp[0][0] = 1;
  for (let part = 1; part <= n; part += 1) {
    for (let total = part; total <= n; total += 1) {
      for (let len = 1; len <= n; len += 1) {
        dp[total][len] += dp[total - part][len - 1];
      }
    }
  }
  const out: Array<{ parts: number; count: number }> = [];
  for (let len = 1; len <= n; len += 1) {
    if (dp[n][len] > 0) out.push({ parts: len, count: dp[n][len] });
  }
  return out;
}

export function relativeErrorPercent(exact: bigint, approx: number): number {
  const exactNum = Number(exact);
  if (!Number.isFinite(exactNum) || exactNum === 0) return 0;
  return (Math.abs(approx - exactNum) / exactNum) * 100;
}

/**
 * Generate descending integer partitions of n (capped for UI responsiveness).
 */
export function generateSamplePartitions(n: number, limit = 24): number[][] {
  if (n < 0 || n > 25) return [];
  const results: number[][] = [];

  function backtrack(remaining: number, maxPart: number, current: number[]): void {
    if (results.length >= limit) return;
    if (remaining === 0) {
      results.push([...current]);
      return;
    }
    for (let part = Math.min(remaining, maxPart); part >= 1; part -= 1) {
      current.push(part);
      backtrack(remaining - part, part, current);
      current.pop();
    }
  }

  backtrack(n, n, []);
  return results;
}

/**
 * Evaluate Ramanujan's three classical congruences mod 5, 7, and 11.
 */
export function checkRamanujanCongruences(n: number, exactPN: bigint): CongruenceCheck[] {
  const rules: Array<{ mod: number; offset: number; expr: string }> = [
    { mod: 5, offset: 4, expr: 'p(5k + 4) ≡ 0 (mod 5)' },
    { mod: 7, offset: 5, expr: 'p(7k + 5) ≡ 0 (mod 7)' },
    { mod: 11, offset: 6, expr: 'p(11k + 6) ≡ 0 (mod 11)' },
  ];

  return rules.map(({ mod, offset, expr }) => {
    const applies = n >= offset && (n - offset) % mod === 0;
    const divisible = applies && exactPN % BigInt(mod) === 0n;
    return {
      modulus: mod,
      offset,
      appliesToN: applies,
      divisible,
      expression: expr,
    };
  });
}

/**
 * Compute deterministic weighted-proportional allocation with largest-remainder rounding
 * and Jain's Fairness Index across centre satisfaction ratios.
 */
export function computeFairAllocation(
  availableKg: number,
  centres: Array<{
    id: string;
    name: string;
    families: number;
    priorityWeight: number;
    demandKg: number;
  }>,
  objective: 'proportional' | 'max-min' | 'jain-index' = 'proportional'
): {
  items: AllocationRunItem[];
  jainFairnessPercent: number;
  distributionVariance: number;
  totalAllocatedKg: number;
} {
  if (availableKg <= 0 || centres.length === 0) {
    return {
      items: centres.map((c) => ({
        centreId: c.id,
        centreName: c.name,
        families: c.families,
        priorityWeight: c.priorityWeight,
        demandKg: c.demandKg,
        allocatedKg: 0,
        satisfactionPercent: 0,
      })),
      jainFairnessPercent: 0,
      distributionVariance: 0,
      totalAllocatedKg: 0,
    };
  }

  const totalDemand = centres.reduce((acc, c) => acc + c.demandKg, 0);
  const effectivePool = Math.min(Math.floor(availableKg), totalDemand);

  // Max-min prioritizes equalizing the lowest satisfaction ratio first
  if (objective === 'max-min') {
    const allocations = new Array(centres.length).fill(0);
    let remaining = effectivePool;

    while (remaining > 0) {
      let minIdx = -1;
      let minRatio = Infinity;
      for (let i = 0; i < centres.length; i += 1) {
        if (allocations[i] >= centres[i].demandKg) continue;
        const weightedRatio =
          allocations[i] / Math.max(1, centres[i].demandKg * centres[i].priorityWeight);
        if (weightedRatio < minRatio) {
          minRatio = weightedRatio;
          minIdx = i;
        }
      }
      if (minIdx === -1) break;
      const step = Math.min(remaining, Math.max(1, Math.floor(effectivePool / (centres.length * 20))));
      const cap = centres[minIdx].demandKg - allocations[minIdx];
      const delta = Math.min(step, cap, remaining);
      allocations[minIdx] += delta;
      remaining -= delta;
    }

    return buildAllocationSummary(centres, allocations);
  }

  // Weighted proportional / Jain-balanced allocation capped at demand
  const weights = centres.map((c) => Math.max(0.1, c.demandKg * c.priorityWeight));
  const totalWeight = weights.reduce((a, b) => a + b, 0);
  const raw = weights.map((w, i) => Math.min(centres[i].demandKg, (w / totalWeight) * effectivePool));
  const allocations = raw.map((v) => Math.floor(v));
  let remainder = effectivePool - allocations.reduce((a, b) => a + b, 0);

  const byFraction = centres
    .map((_, idx) => ({ idx, frac: raw[idx] - allocations[idx] }))
    .sort((a, b) => b.frac - a.frac);

  for (const entry of byFraction) {
    if (remainder <= 0) break;
    if (allocations[entry.idx] < centres[entry.idx].demandKg) {
      allocations[entry.idx] += 1;
      remainder -= 1;
    }
  }

  return buildAllocationSummary(centres, allocations);
}

function buildAllocationSummary(
  centres: Array<{
    id: string;
    name: string;
    families: number;
    priorityWeight: number;
    demandKg: number;
  }>,
  allocations: number[]
) {
  const items: AllocationRunItem[] = centres.map((c, idx) => {
    const allocatedKg = allocations[idx];
    const satisfactionPercent =
      c.demandKg > 0 ? Math.min(100, Number(((allocatedKg / c.demandKg) * 100).toFixed(1))) : 100;
    return {
      centreId: c.id,
      centreName: c.name,
      families: c.families,
      priorityWeight: c.priorityWeight,
      demandKg: c.demandKg,
      allocatedKg,
      satisfactionPercent,
    };
  });

  const ratios = items.map((i) => i.satisfactionPercent / 100);
  const sumR = ratios.reduce((a, b) => a + b, 0);
  const sumR2 = ratios.reduce((a, b) => a + b * b, 0);
  const jain = sumR2 > 0 ? (sumR * sumR) / (ratios.length * sumR2) : 0;
  const meanR = ratios.length > 0 ? sumR / ratios.length : 0;
  const variance =
    ratios.length > 0
      ? ratios.reduce((acc, r) => acc + (r - meanR) * (r - meanR), 0) / ratios.length
      : 0;

  return {
    items,
    jainFairnessPercent: Number((jain * 100).toFixed(1)),
    distributionVariance: Number(variance.toFixed(4)),
    totalAllocatedKg: allocations.reduce((a, b) => a + b, 0),
  };
}
