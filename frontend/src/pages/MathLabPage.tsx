import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Boxes, Calculator, CheckCircle2, Info, Layers, Sparkles } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ErrorBanner, LoadingSpinner } from '../components/Feedback';
import { PartitionBlocks3D } from '../components/three/PartitionBlocks3D';
import { useToast } from '../components/ToastProvider';
import {
  computeBoundedPartitions,
  computePackagingConfigurations,
  computePartitions,
} from '../services/api';
import type {
  BoundedPartitionResult,
  PackagingConfigResult,
  PartitionComputation,
  StructuredKitConfig,
} from '../types';
import { exactPartitionCount, hardyRamanujanApprox } from '../utils/math';

export const MathLabPage: React.FC = () => {
  const navigate = useNavigate();
  const { showToast } = useToast();
  // 1. Exact & Hardy-Ramanujan state
  const [inputN, setInputN] = useState('14');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<PartitionComputation | null>(null);

  // 2. Bounded partition state
  const [boundedN, setBoundedN] = useState('12');
  const [maxParts, setMaxParts] = useState('4');
  const [maxPartSize, setMaxPartSize] = useState('5');
  const [boundedResult, setBoundedResult] = useState<BoundedPartitionResult | null>(null);
  const [boundedError, setBoundedError] = useState('');

  // 3. Packaging configuration state
  const [qtyKg, setQtyKg] = useState('20');
  const [sizesInput, setSizesInput] = useState('1, 2, 5');
  const [maxPkgs, setMaxPkgs] = useState('');
  const [pkgResult, setPkgResult] = useState<PackagingConfigResult | null>(null);
  const [pkgError, setPkgError] = useState('');

  const runCalculation = async (nVal: number) => {
    setLoading(true);
    setError('');
    try {
      const data = await computePartitions(nVal, true);
      setResult(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Calculation failed.');
    } finally {
      setLoading(false);
    }
  };

  const runBounded = async (nVal: number, partsVal: number | null, sizeVal: number | null) => {
    setBoundedError('');
    try {
      const res = await computeBoundedPartitions(nVal, partsVal, sizeVal);
      setBoundedResult(res);
    } catch (err) {
      setBoundedError(err instanceof Error ? err.message : 'Bounded calculation failed.');
    }
  };

  const runPackaging = async (qty: number, sizes: number[], maxP: number | null) => {
    setPkgError('');
    try {
      const res = await computePackagingConfigurations(qty, sizes, maxP);
      setPkgResult(res);
    } catch (err) {
      setPkgError(err instanceof Error ? err.message : 'Packaging calculation failed.');
    }
  };

  useEffect(() => {
    runCalculation(14);
    runBounded(12, 4, 5);
    runPackaging(20, [1, 2, 5], null);
  }, []);

  const handlePartitionSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = Number(inputN);
    if (!Number.isInteger(parsed) || parsed < 1 || parsed > 100000) {
      setError('Please enter a positive integer n between 1 and 100,000.');
      return;
    }
    runCalculation(parsed);
  };

  const handleBoundedSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const nVal = Number(boundedN);
    const pVal = maxParts.trim() === '' ? null : Number(maxParts);
    const sVal = maxPartSize.trim() === '' ? null : Number(maxPartSize);

    if (!Number.isInteger(nVal) || nVal < 0 || nVal > 500) {
      setBoundedError('n must be an integer between 0 and 500.');
      return;
    }
    if (pVal !== null && (!Number.isInteger(pVal) || pVal < 0)) {
      setBoundedError('Max parts must be a non-negative integer.');
      return;
    }
    if (sVal !== null && (!Number.isInteger(sVal) || sVal < 0)) {
      setBoundedError('Max part size must be a non-negative integer.');
      return;
    }
    runBounded(nVal, pVal, sVal);
  };

  const handlePackagingSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const qty = Number(qtyKg);
    const sizes = sizesInput
      .split(',')
      .map((s) => Number(s.trim()))
      .filter((num) => Number.isFinite(num));
    const maxP = maxPkgs.trim() === '' ? null : Number(maxPkgs);

    if (!Number.isInteger(qty) || qty < 0 || qty > 1000) {
      setPkgError('Quantity must be an integer between 0 and 1,000 kg.');
      return;
    }
    if (sizes.length === 0 || sizes.some((s) => !Number.isInteger(s) || s <= 0)) {
      setPkgError('Provide comma-separated positive integers for allowed package sizes (e.g., 1, 2, 5).');
      return;
    }
    if (maxP !== null && (!Number.isInteger(maxP) || maxP < 0)) {
      setPkgError('Max packages must be a non-negative integer.');
      return;
    }
    runPackaging(qty, sizes, maxP);
  };

  const growthCurve = useMemo(() => {
    const maxN = Math.min(Math.max(result?.n ?? 14, 10), 40);
    const points: Array<{ n: number; Exact: number; HardyRamanujan: number }> = [];
    for (let k = 1; k <= maxN; k += 1) {
      points.push({
        n: k,
        Exact: Number(exactPartitionCount(k)),
        HardyRamanujan: Number(hardyRamanujanApprox(k).toFixed(2)),
      });
    }
    return points;
  }, [result?.n]);

  return (
    <div className="space-y-6">
      {/* Module 1 & 2: Exact p(n) & Hardy-Ramanujan Approximation */}
      <div data-tour="ml-input" className="card-surface p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-[#0F2744]">
              Ramanujan Integer Partition &amp; Hardy–Ramanujan Lab
            </h2>
            <p className="text-xs text-slate-500">
              Computes exact p(n) (for n ≤ 2,000), overflow-safe Hardy–Ramanujan asymptotic estimate, and congruences.
            </p>
          </div>
          {result && (
            <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-slate-700">
              Source: {result.source === 'backend-api' ? 'FastAPI Backend' : 'Local Exact BigInt Engine'}
            </span>
          )}
        </div>

        <form onSubmit={handlePartitionSubmit} className="mt-4 flex flex-wrap items-end gap-3">
          <div className="w-full sm:w-56">
            <label htmlFor="partition-n" className="block text-xs font-semibold text-slate-700">
              Positive Integer n (1 – 100,000)
            </label>
            <input
              id="partition-n"
              type="number"
              min={1}
              max={100000}
              value={inputN}
              onChange={(e) => setInputN(e.target.value)}
              className="input-field mt-1"
            />
          </div>
          <button type="submit" disabled={loading} className="btn-primary">
            <Calculator className="h-4 w-4" /> Compute p(n)
          </button>
          <div className="flex flex-wrap gap-2">
            {[4, 5, 6, 14, 50, 500].map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => {
                  setInputN(String(preset));
                  runCalculation(preset);
                }}
                className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100"
              >
                n = {preset}
              </button>
            ))}
          </div>
        </form>

        {error && (
          <div className="mt-4">
            <ErrorBanner message={error} />
          </div>
        )}
      </div>

      {loading && <LoadingSpinner label="Computing exact and asymptotic partition metrics..." />}

      {result && !loading && (
        <>
          <div className="flex items-start gap-3 rounded-xl border border-sky-200 bg-sky-50/80 px-4 py-3 text-xs text-sky-900">
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-sky-700" aria-hidden="true" />
            <div>
              <span className="font-semibold">Asymptotic Notice: </span>
              <span>{result.asymptoticNote}</span>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div className="card-surface p-5">
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Exact Partition Count p({result.n})
              </p>
              <p className="mt-2 break-all font-mono text-xl font-bold text-[#0F2744]">
                {result.exactFeasible && result.exactPN
                  ? result.exactPN.length > 24
                    ? `${result.exactPN.slice(0, 14)}... (${result.exactPN.length} digits)`
                    : result.exactPN
                  : 'Exceeds DP cap (n > 2000)'}
              </p>
              <p className="mt-1 text-xs text-slate-500">Dynamic programming exact integer</p>
            </div>

            <div className="card-surface p-5">
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Hardy–Ramanujan Estimate
              </p>
              <p className="mt-2 font-mono text-xl font-bold text-[#0F8A5F]">
                {result.hardyRamanujanApprox !== null
                  ? result.hardyRamanujanApprox.toLocaleString(undefined, {
                      maximumFractionDigits: 2,
                    })
                  : result.hardyRamanujanScientific}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                log10 ≈ {result.hardyRamanujanLog10}{' '}
                {result.overflowedIeee754 ? '(IEEE-754 safe scientific)' : ''}
              </p>
            </div>

            <div className="card-surface p-5">
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Approximation Relative Error
              </p>
              <p className="mt-2 font-mono text-xl font-bold text-[#0F2744]">
                {result.relativeErrorPercent !== null
                  ? `${result.relativeErrorPercent.toFixed(4)}%`
                  : 'N/A (large n)'}
              </p>
              <p className="mt-1 text-xs text-slate-500">Converges toward 0% as n → ∞</p>
            </div>
          </div>

          {/* Visualizations: Growth Curve + Length Distribution + Congruences */}
          <div className="grid gap-6 lg:grid-cols-12">
            <div className="card-surface p-5 lg:col-span-7">
              <h3 className="text-sm font-semibold text-[#0F2744]">
                Exact p(k) vs. Hardy–Ramanujan Approximation (k = 1..{growthCurve.length})
              </h3>
              <div className="mt-4 h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={growthCurve}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                    <XAxis dataKey="n" tick={{ fontSize: 12, fill: '#475569' }} />
                    <YAxis tick={{ fontSize: 12, fill: '#475569' }} />
                    <Tooltip />
                    <Legend wrapperStyle={{ fontSize: '12px' }} />
                    <Line type="monotone" dataKey="Exact" stroke="#0F2744" strokeWidth={2} dot={false} />
                    <Line
                      type="monotone"
                      dataKey="HardyRamanujan"
                      name="Hardy-Ramanujan"
                      stroke="#0F8A5F"
                      strokeWidth={2}
                      strokeDasharray="4 4"
                      dot={false}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div data-tour="ml-congruences" className="card-surface p-5 lg:col-span-5">
              <div className="flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-[#0F8A5F]" aria-hidden="true" />
                <h3 className="text-sm font-semibold text-[#0F2744]">
                  Ramanujan Congruence Verification
                </h3>
              </div>
              <p className="mt-1 text-xs text-slate-500">
                Checks whether n = {result.n} satisfies Ramanujan&apos;s divisibility theorems.
              </p>

              <div className="mt-4 space-y-3">
                {result.congruences.length === 0 ? (
                  <p className="text-xs text-slate-500">
                    Congruence divisibility check requires exact p(n) (n ≤ 2000).
                  </p>
                ) : (
                  result.congruences.map((c) => (
                    <div
                      key={c.modulus}
                      className={`rounded-xl border p-3.5 ${
                        c.appliesToN && c.divisible
                          ? 'border-emerald-200 bg-emerald-50/70'
                          : 'border-slate-200 bg-slate-50/60'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-xs font-semibold text-[#0F2744]">
                          {c.expression}
                        </span>
                        {c.appliesToN ? (
                          <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#0F8A5F]">
                            <CheckCircle2 className="h-3.5 w-3.5" /> Verified
                          </span>
                        ) : (
                          <span className="text-xs text-slate-400">Not triggered</span>
                        )}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>

          {result.samplePartitions.length > 0 && (
            <PartitionBlocks3D n={result.n} partitions={result.samplePartitions} />
          )}

          {result.lengthDistribution.length > 0 && (
            <div className="card-surface p-5">
              <h3 className="text-sm font-semibold text-[#0F2744]">
                Partition Length Distribution for n = {result.n} (Count by Number of Parts)
              </h3>
              <div className="mt-4 h-56 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={result.lengthDistribution}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                    <XAxis dataKey="parts" tick={{ fontSize: 12, fill: '#475569' }} />
                    <YAxis tick={{ fontSize: 12, fill: '#475569' }} />
                    <Tooltip />
                    <Bar dataKey="count" name="Partitions" fill="#0F2744" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          )}
        </>
      )}

      {/* Module 1 & 4: Bounded Partitions & Food Packaging Configurations */}
      <div className="grid gap-6 lg:grid-cols-2">
        {/* Bounded Integer Partitions */}
        <div data-tour="ml-input" className="card-surface p-5 sm:p-6">
          <div className="flex items-center gap-2">
            <Layers className="h-5 w-5 text-[#0F8A5F]" aria-hidden="true" />
            <h2 className="text-base font-semibold text-[#0F2744]">
              Bounded Integer Partitions
            </h2>
          </div>
          <p className="mt-1 text-xs text-slate-500">
            Count partitions of n with upper bounds on number of parts and/or maximum part size.
          </p>

          <form onSubmit={handleBoundedSubmit} className="mt-4 space-y-3">
            {boundedError && <ErrorBanner message={boundedError} />}
            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700">n</label>
                <input
                  type="number"
                  min={0}
                  max={500}
                  value={boundedN}
                  onChange={(e) => setBoundedN(e.target.value)}
                  className="input-field mt-1"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700">Max Parts</label>
                <input
                  type="number"
                  min={0}
                  value={maxParts}
                  onChange={(e) => setMaxParts(e.target.value)}
                  placeholder="Optional"
                  className="input-field mt-1"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700">Max Size</label>
                <input
                  type="number"
                  min={0}
                  value={maxPartSize}
                  onChange={(e) => setMaxPartSize(e.target.value)}
                  placeholder="Optional"
                  className="input-field mt-1"
                />
              </div>
            </div>
            <button type="submit" className="btn-primary">
              Compute Bounded Count
            </button>
          </form>

          {boundedResult && (
            <div className="mt-4 rounded-xl bg-slate-50 p-4">
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Bounded Partition Count
              </p>
              <p className="mt-1 font-mono text-2xl font-bold text-[#0F2744]">
                {boundedResult.count}
              </p>
            </div>
          )}
        </div>

        {/* Food Packaging Configuration */}
        <div data-tour="ml-packaging" className="card-surface p-5 sm:p-6">
          <div className="flex items-center gap-2">
            <Boxes className="h-5 w-5 text-[#0F8A5F]" aria-hidden="true" />
            <h2 className="text-base font-semibold text-[#0F2744]">
              Food Packaging Configurations
            </h2>
          </div>
          <p className="mt-1 text-xs text-slate-500">
            Count valid ways to package a food quantity using allowed discrete package sizes.
          </p>

          <form onSubmit={handlePackagingSubmit} className="mt-4 space-y-3">
            {pkgError && <ErrorBanner message={pkgError} />}
            <div className="grid gap-3 sm:grid-cols-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700">Quantity (kg)</label>
                <input
                  type="number"
                  min={0}
                  max={1000}
                  value={qtyKg}
                  onChange={(e) => setQtyKg(e.target.value)}
                  className="input-field mt-1"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Sizes (kg, CSV)
                </label>
                <input
                  type="text"
                  value={sizesInput}
                  onChange={(e) => setSizesInput(e.target.value)}
                  placeholder="1, 2, 5"
                  className="input-field mt-1"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Max Packages
                </label>
                <input
                  type="number"
                  min={0}
                  value={maxPkgs}
                  onChange={(e) => setMaxPkgs(e.target.value)}
                  placeholder="Optional"
                  className="input-field mt-1"
                />
              </div>
            </div>
            <button type="submit" className="btn-emerald">
              Count Packaging Configurations
            </button>
          </form>

          {pkgResult && (
            <div className="mt-4 space-y-3">
              <div className="rounded-xl bg-emerald-50/70 p-4 ring-1 ring-emerald-200">
                <p className="text-xs font-semibold uppercase tracking-wider text-emerald-800">
                  Valid Packaging Configurations ({pkgResult.quantityKg} kg)
                </p>
                <p className="mt-1 font-mono text-2xl font-bold text-[#0F2744]">
                  {pkgResult.configurationCount}
                </p>
                <p className="mt-1.5 text-xs text-slate-600">{pkgResult.explanatoryNote}</p>
              </div>
              {pkgResult.infeasibleReason && (
                <ErrorBanner message={pkgResult.infeasibleReason} />
              )}
              {pkgResult.structuredConfigurations.length > 0 && (
                <div className="max-h-56 overflow-auto rounded-lg border border-[#DFE5EC] dark:border-[#304158]">
                  <table className="min-w-full divide-y divide-[#E9EDF2] text-left text-[11px] dark:divide-[#26364C]">
                    <thead className="bg-[#F7F9FC] text-[#526176] dark:bg-[#111C2E] dark:text-[#94A3B8]">
                      <tr>
                        <th className="px-2.5 py-2">Kit</th>
                        <th className="px-2.5 py-2">Packages</th>
                        <th className="px-2.5 py-2">Count</th>
                        <th className="px-2.5 py-2">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E9EDF2] dark:divide-[#26364C]">
                      {pkgResult.structuredConfigurations.slice(0, 12).map((kit: StructuredKitConfig) => (
                        <tr key={kit.id}>
                          <td className="px-2.5 py-2 font-mono font-semibold">{kit.totalWeightKg} kg</td>
                          <td className="px-2.5 py-2 font-mono">
                            {Object.entries(kit.packageCounts)
                              .filter(([, cnt]) => cnt > 0)
                              .map(([sz, cnt]) => `${cnt}×${sz}kg`)
                              .join(' + ')}
                          </td>
                          <td className="px-2.5 py-2">{kit.packageCount}</td>
                          <td className="px-2.5 py-2">
                            <button
                              type="button"
                              disabled={!kit.feasible}
                              onClick={() => {
                                localStorage.setItem('anna_setu_selected_kit', JSON.stringify(kit));
                                showToast(`Selected ${kit.id} (${kit.totalWeightKg} kg) for Allocation Engine.`);
                                navigate('/allocation-engine');
                              }}
                              className="text-[#087F5B] hover:underline disabled:opacity-40 dark:text-[#42C99A]"
                            >
                              Use Kit →
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
