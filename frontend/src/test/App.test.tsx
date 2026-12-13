import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import App from '../App';
import {
  boundedPartitionCount,
  checkRamanujanCongruences,
  computeFairAllocation,
  countPackagingConfigurations,
  exactPartitionCount,
  generateStructuredKitConfigurations,
  hardyRamanujanSafe,
} from '../utils/math';

describe('ANNA-SETU Mathematical Core', () => {
  it('computes exact integer partitions p(n) accurately', () => {
    expect(exactPartitionCount(0)).toBe(1n);
    expect(exactPartitionCount(4)).toBe(5n);
    expect(exactPartitionCount(5)).toBe(7n);
    expect(exactPartitionCount(6)).toBe(11n);
    expect(exactPartitionCount(10)).toBe(42n);
  });

  it('verifies Ramanujan congruences mod 5, 7, 11', () => {
    const checks4 = checkRamanujanCongruences(4, exactPartitionCount(4));
    const mod5 = checks4.find((c) => c.modulus === 5);
    expect(mod5?.appliesToN).toBe(true);
    expect(mod5?.divisible).toBe(true);
  });

  it('computes bounded partitions, packaging configs, and overflow-safe asymptotics', () => {
    expect(boundedPartitionCount(5, 2, null)).toBe(3n);
    expect(countPackagingConfigurations(20, [1, 2, 5])).toBe(29n);
    const large = hardyRamanujanSafe(100000);
    expect(large.overflowed).toBe(true);
    expect(large.floatValue).toBeNull();
    expect(large.scientific).toContain('e+');
  });

  it('computes equitable allocation with Jain fairness index and enforces demand caps', () => {
    const res = computeFairAllocation(1000, [
      { id: '1', name: 'A', families: 100, priorityWeight: 1, demandKg: 600 },
      { id: '2', name: 'B', families: 100, priorityWeight: 1, demandKg: 600 },
    ]);
    expect(res.totalAllocatedKg).toBe(1000);
    expect(res.jainFairnessPercent).toBe(100);

    // Supply > total demand (1200) must never over-allocate
    const overSupply = computeFairAllocation(5000, [
      { id: '1', name: 'A', families: 100, priorityWeight: 1, demandKg: 600 },
      { id: '2', name: 'B', families: 100, priorityWeight: 1, demandKg: 600 },
    ]);
    expect(overSupply.totalAllocatedKg).toBe(1200);

    // Zero supply returns 0 allocated
    const zeroSupply = computeFairAllocation(0, [
      { id: '1', name: 'A', families: 100, priorityWeight: 1, demandKg: 600 },
    ]);
    expect(zeroSupply.totalAllocatedKg).toBe(0);
  });

  it('benchmarks proportional vs max-min strategies on identical skewed dataset', () => {
    const skewedCentres = [
      { id: '1', name: 'High-Need Camp', families: 400, priorityWeight: 1.5, demandKg: 10000 },
      { id: '2', name: 'Medium Camp', families: 200, priorityWeight: 1.0, demandKg: 5000 },
      { id: '3', name: 'Small Camp', families: 100, priorityWeight: 1.2, demandKg: 2500 },
    ];
    const supply = 8000;
    const prop = computeFairAllocation(supply, skewedCentres, 'proportional');
    const maxMin = computeFairAllocation(supply, skewedCentres, 'max-min');

    expect(prop.totalAllocatedKg).toBe(supply);
    expect(maxMin.totalAllocatedKg).toBe(supply);
    expect(maxMin.jainFairnessPercent).toBeGreaterThanOrEqual(prop.jainFairnessPercent);
    prop.items.forEach((item) => {
      expect(item.allocatedKg).toBeGreaterThanOrEqual(0);
      expect(item.allocatedKg).toBeLessThanOrEqual(item.demandKg);
    });
    expect(maxMin.distributionVariance).toBeLessThanOrEqual(prop.distributionVariance);
  });

  it('generates 29 structured relief-kit configurations for 20 kg with [1,2,5] and detects impossible kits', () => {
    const kits = generateStructuredKitConfigurations(20, [1, 2, 5], null, 20);
    expect(kits.totalConfigurations).toBe(29n);
    expect(kits.configurations).toHaveLength(29);
    expect(kits.configurations.every((k) => k.totalWeightKg === 20 && k.remainingKg === 0 && k.feasible)).toBe(true);

    const impossible = generateStructuredKitConfigurations(3, [2, 5]);
    expect(impossible.totalConfigurations).toBe(0n);
    expect(impossible.infeasibleReason).toContain('Impossible combination');
  });
});

describe('ANNA-SETU Frontend Routing', () => {
  it('renders the public landing page', async () => {
    render(<App />);
    expect(
      await screen.findByRole('heading', {
        level: 1,
        name: /Mathematical Intelligence for Equitable Humanitarian Food Distribution/i,
      })
    ).toBeInTheDocument();
  });
});
