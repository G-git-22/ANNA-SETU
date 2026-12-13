import React, { useEffect, useMemo, useState } from 'react';
import { Check, ChevronRight, Cpu, Play } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { DevPlaceholderBanner } from '../components/DevPlaceholderBanner';
import { ErrorBanner } from '../components/Feedback';
import { HelpTooltip } from '../components/HelpTooltip';
import { usePreferences } from '../components/PreferencesProvider';
import { useToast } from '../components/ToastProvider';
import {
  createAllocationRunInApi,
  createMultiCommodityAllocationInApi,
  fetchAllocationRunsFromApi,
  fetchCentresFromApi,
  fetchResourcesFromApi,
  getAuthToken,
  type MultiCommodityAllocationResult,
  type SavedAllocationRun,
} from '../services/api';
import { DEV_RELIEF_CENTRES, DEV_RESOURCE_INVENTORY } from '../utils/devData';
import { getChartPalette } from '../utils/chartTheme';
import { computeFairAllocation } from '../utils/math';

type Strategy = 'equal' | 'proportional' | 'max-min';

export const AllocationEnginePage: React.FC = () => {
  const { resolvedTheme } = usePreferences();
  const chart = getChartPalette(resolvedTheme);
  const { showToast } = useToast();
  const [step, setStep] = useState<number>(1);
  const [centresSource, setCentresSource] = useState(DEV_RELIEF_CENTRES);
  const [resourcesSource, setResourcesSource] = useState(DEV_RESOURCE_INVENTORY);
  const [savedRuns, setSavedRuns] = useState<SavedAllocationRun[]>([]);
  const [usingApi, setUsingApi] = useState(false);

  const [selectedResourceIds, setSelectedResourceIds] = useState<string[]>(
    DEV_RESOURCE_INVENTORY.map((r) => r.id)
  );
  const [selectedCentreIds, setSelectedCentreIds] = useState<string[]>(
    DEV_RELIEF_CENTRES.map((c) => c.id)
  );
  const [supplyOverrideKg, setSupplyOverrideKg] = useState('35000');
  const [strategy, setStrategy] = useState<Strategy>('max-min');
  const [selectedKit] = useState<{
    id: string;
    totalWeightKg: number;
    packageCount: number;
    packageCounts: Record<string, number>;
  } | null>(() => {
    try {
      const raw = localStorage.getItem('anna_setu_selected_kit');
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  });
  const [hasRun, setHasRun] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  // Multi-commodity FEFO & nutritional optimization state
  const [enforceFefo, setEnforceFefo] = useState(true);
  const [minKcalPerFamily, setMinKcalPerFamily] = useState('12000');
  const [minProteinPerFamily, setMinProteinPerFamily] = useState('300');
  const [mcSubmitting, setMcSubmitting] = useState(false);
  const [mcError, setMcError] = useState('');
  const [mcResult, setMcResult] = useState<MultiCommodityAllocationResult | null>(null);

  useEffect(() => {
    if (!getAuthToken()) return;
    Promise.all([
      fetchCentresFromApi(),
      fetchResourcesFromApi(),
      fetchAllocationRunsFromApi(),
    ]).then(([cRows, rRows, runs]) => {
      if (cRows) {
        setCentresSource(cRows);
        setSelectedCentreIds(cRows.map((c) => c.id));
        setUsingApi(true);
      }
      if (rRows) {
        setResourcesSource(rRows);
        setSelectedResourceIds(rRows.map((r) => r.id));
      }
      if (runs) {
        setSavedRuns(runs);
      }
    });
  }, []);

  const selectedPoolMax = useMemo(
    () =>
      resourcesSource
        .filter((r) => selectedResourceIds.includes(r.id))
        .reduce((s, r) => s + r.availableKg, 0),
    [selectedResourceIds, resourcesSource]
  );

  const activeCentres = useMemo(
    () =>
      centresSource
        .filter((c) => selectedCentreIds.includes(c.id))
        .map((c) => ({
          id: c.id,
          name: c.name,
          families: c.affectedFamilies,
          priorityWeight: c.priorityWeight,
          demandKg: c.demandKg,
        })),
    [selectedCentreIds, centresSource]
  );

  const parsedSupply = Number(supplyOverrideKg);
  const validSupply =
    Number.isFinite(parsedSupply) && parsedSupply >= 0 ? parsedSupply : 0;

  // Compute all 3 strategies deterministically for transparent comparison
  const resultsByStrategy = useMemo(() => {
    const equalCentres = activeCentres.map((c) => ({
      ...c,
      priorityWeight: 1,
      demandKg: Math.round(
        activeCentres.reduce((s, x) => s + x.demandKg, 0) /
          Math.max(1, activeCentres.length)
      ),
    }));
    return {
      equal: computeFairAllocation(validSupply, equalCentres, 'proportional'),
      proportional: computeFairAllocation(validSupply, activeCentres, 'proportional'),
      'max-min': computeFairAllocation(validSupply, activeCentres, 'max-min'),
    };
  }, [validSupply, activeCentres]);

  const activeResult = resultsByStrategy[strategy];
  const totalDemand = activeCentres.reduce((s, c) => s + c.demandKg, 0);
  const unmetKg = Math.max(0, totalDemand - activeResult.totalAllocatedKg);
  const utilizationPct =
    validSupply > 0
      ? Math.min(100, Number(((activeResult.totalAllocatedKg / validSupply) * 100).toFixed(1)))
      : 0;

  const toggleItem = (id: string, list: string[], setter: (v: string[]) => void) => {
    setter(list.includes(id) ? list.filter((x) => x !== id) : [...list, id]);
  };

  const handleRun = async () => {
    setError('');
    if (activeCentres.length === 0) {
      setError('Select at least one relief centre in Step 2.');
      return;
    }
    if (!Number.isFinite(parsedSupply) || parsedSupply <= 0) {
      setError('Enter a positive food supply quantity (kg).');
      return;
    }
    setSubmitting(true);
    const apiRes = await createAllocationRunInApi({
      available_kg: validSupply,
      objective: strategy,
      idempotency_key: `UI-${Date.now()}`,
    });
    setSubmitting(false);

    if (getAuthToken() && !apiRes.ok) {
      // Do not silently substitute fake data when an authenticated API call fails
      setError(apiRes.error || 'Allocation request failed on backend.');
      return;
    }

    setHasRun(true);
    setStep(6);
    if (apiRes.ok) {
      const updatedRuns = await fetchAllocationRunsFromApi();
      if (updatedRuns) setSavedRuns(updatedRuns);
      showToast(`Saved ${apiRes.run_code} to database (${apiRes.fairness_index}% fairness).`);
    } else {
      showToast(`Computed locally (${strategy}): ${activeResult.jainFairnessPercent}% fairness.`);
    }
  };

  const strategyComparison = [
    { strategy: 'Equal', fairness: resultsByStrategy.equal.jainFairnessPercent },
    { strategy: 'Proportional', fairness: resultsByStrategy.proportional.jainFairnessPercent },
    { strategy: 'Optimized Fair', fairness: resultsByStrategy['max-min'].jainFairnessPercent },
  ];

  const handleRunMultiCommodity = async () => {
    setMcError('');
    if (!getAuthToken()) {
      setMcError('Sign in with an active FastAPI session to run OR-Tools multi-commodity FEFO optimization against MySQL inventory.');
      return;
    }
    const rIds = selectedResourceIds.map((id) => Number(id)).filter((n) => Number.isInteger(n) && n > 0);
    const cIds = selectedCentreIds.map((id) => Number(id)).filter((n) => Number.isInteger(n) && n > 0);

    setMcSubmitting(true);
    const res = await createMultiCommodityAllocationInApi({
      resource_ids: rIds.length > 0 ? rIds : undefined,
      centre_ids: cIds.length > 0 ? cIds : undefined,
      min_kcal_per_family: Math.max(0, Number(minKcalPerFamily) || 12000),
      min_protein_g_per_family: Math.max(0, Number(minProteinPerFamily) || 300),
      enforce_fefo: enforceFefo,
      idempotency_key: `MCUI-${Date.now()}`,
    });
    setMcSubmitting(false);

    if (!res.ok || !res.result) {
      setMcError(res.error || 'Multi-commodity optimization failed.');
      return;
    }

    setMcResult(res.result);
    const [updatedRuns, updatedResources] = await Promise.all([
      fetchAllocationRunsFromApi(),
      fetchResourcesFromApi('fefo'),
    ]);
    if (updatedRuns) setSavedRuns(updatedRuns);
    if (updatedResources) setResourcesSource(updatedResources);
    showToast(`Multi-commodity FEFO run ${res.result.run_code} completed (${res.result.solver_status}).`);
  };

  return (
    <div className="space-y-6">
      {!usingApi && (
        <DevPlaceholderBanner context="Operational inputs use development placeholders; sign in with an active FastAPI session to load and persist live MySQL records." />
      )}

      {/* 6-Step Wizard */}
      <div data-tour="ae-wizard" className="card-surface p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
          <div className="flex items-center gap-2.5">
            <Cpu className="h-5 w-5 text-[#0F8A5F]" aria-hidden="true" />
            <div>
              <h2 className="text-base font-semibold text-[#0F2744]">
                6-Step Equitable Allocation Workflow
              </h2>
              <p className="text-xs text-slate-500">
                Configure resources, centres, constraints, and fairness strategy
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1.5">
            {[1, 2, 3, 4, 5, 6].map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setStep(s)}
                className={`flex h-7 w-7 items-center justify-center rounded-full text-xs font-semibold transition-colors ${
                  step === s
                    ? 'bg-[#0F8A5F] text-white'
                    : step > s
                    ? 'bg-emerald-100 text-emerald-800'
                    : 'bg-slate-100 text-slate-500'
                }`}
                aria-label={`Step ${s}`}
              >
                {step > s ? <Check className="h-3.5 w-3.5" /> : s}
              </button>
            ))}
          </div>
        </div>

        {error && (
          <div className="mt-4">
            <ErrorBanner message={error} />
          </div>
        )}

        <div className="mt-5">
          {step === 1 && (
            <div className="space-y-3">
              <h3 className="text-sm font-semibold text-[#0F2744]">
                Step 1: Select Available Food Resources ({selectedPoolMax.toLocaleString()} kg selected)
              </h3>
              <div className="grid gap-2.5 sm:grid-cols-2">
                {resourcesSource.map((r) => (
                  <label
                    key={r.id}
                    className="flex cursor-pointer items-center justify-between rounded-xl border border-slate-200 p-3 hover:bg-slate-50"
                  >
                    <div className="flex items-center gap-2.5">
                      <input
                        type="checkbox"
                        checked={selectedResourceIds.includes(r.id)}
                        onChange={() => toggleItem(r.id, selectedResourceIds, setSelectedResourceIds)}
                        className="h-4 w-4 accent-[#0F8A5F]"
                      />
                      <span className="text-xs font-semibold text-[#0F2744]">{r.name}</span>
                    </div>
                    <span className="font-mono text-xs text-[#0F8A5F]">
                      {r.availableKg.toLocaleString()} kg
                    </span>
                  </label>
                ))}
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-3">
              <h3 className="text-sm font-semibold text-[#0F2744]">
                Step 2: Select Relief Centres &amp; Demand ({activeCentres.length} selected)
              </h3>
              <div className="grid gap-2.5 sm:grid-cols-2">
                {centresSource.map((c) => (
                  <label
                    key={c.id}
                    className="flex cursor-pointer items-center justify-between rounded-xl border border-slate-200 p-3 hover:bg-slate-50"
                  >
                    <div className="flex items-center gap-2.5">
                      <input
                        type="checkbox"
                        checked={selectedCentreIds.includes(c.id)}
                        onChange={() => toggleItem(c.id, selectedCentreIds, setSelectedCentreIds)}
                        className="h-4 w-4 accent-[#0F8A5F]"
                      />
                      <div>
                        <p className="text-xs font-semibold text-[#0F2744]">{c.name}</p>
                        <p className="text-[11px] text-slate-500">
                          {c.affectedFamilies} families · Weight {c.priorityWeight}x
                        </p>
                      </div>
                    </div>
                    <span className="font-mono text-xs text-slate-700">
                      {c.demandKg.toLocaleString()} kg
                    </span>
                  </label>
                ))}
              </div>
            </div>
          )}

          {step === 3 && (
            <div className="space-y-3">
              <div className="flex items-center gap-2">
                <h3 className="text-sm font-semibold text-[#0F2744]">
                  Step 3: Configure Supply Constraint &amp; Priorities
                </h3>
                <HelpTooltip
                  title="Optimization Constraints"
                  description="Total allocated food cannot exceed the available supply pool or any centre's verified demand."
                />
              </div>
              <div className="max-w-sm">
                <label htmlFor="ae-supply" className="block text-xs font-semibold text-slate-700">
                  Dispatch Supply Pool (kg)
                </label>
                <input
                  id="ae-supply"
                  type="number"
                  min={1}
                  value={supplyOverrideKg}
                  onChange={(e) => setSupplyOverrideKg(e.target.value)}
                  className="input-field mt-1"
                />
                <p className="mt-1 text-[11px] text-slate-500">
                  Selected warehouse pool ceiling: {selectedPoolMax.toLocaleString()} kg
                </p>
              </div>
            </div>
          )}

          {step === 4 && (
            <div className="space-y-3">
              <h3 className="text-sm font-semibold text-[#0F2744]">
                Step 4: Select Allocation Strategy
              </h3>
              <div className="grid gap-3 sm:grid-cols-3">
                {[
                  {
                    id: 'equal' as const,
                    title: 'Equal Allocation',
                    desc: 'Splits supply evenly across centres regardless of family count.',
                  },
                  {
                    id: 'proportional' as const,
                    title: 'Proportional Allocation',
                    desc: 'Allocates strictly in proportion to weighted demand.',
                  },
                  {
                    id: 'max-min' as const,
                    title: 'Optimized Fair Allocation',
                    desc: 'Max-Min equity protecting the most deprived relief centres first.',
                  },
                ].map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setStrategy(opt.id)}
                    className={`rounded-xl border p-4 text-left transition-colors ${
                      strategy === opt.id
                        ? 'border-[#0F8A5F] bg-emerald-50/70'
                        : 'border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    <p className="text-xs font-bold text-[#0F2744]">{opt.title}</p>
                    <p className="mt-1 text-[11px] text-slate-600">{opt.desc}</p>
                  </button>
                ))}
              </div>
            </div>
          )}

          {step === 5 && (
            <div className="space-y-3">
              <h3 className="text-sm font-semibold text-[#0F2744]">
                Step 5: Review &amp; Run Calculation
              </h3>
              <p className="text-xs text-slate-600">
                Ready to allocate <strong>{validSupply.toLocaleString()} kg</strong> across{' '}
                <strong>{activeCentres.length}</strong> relief centres using{' '}
                <strong>{strategy}</strong> strategy.
              </p>
              <button type="button" onClick={handleRun} disabled={submitting} className="btn-emerald">
                <Play className="h-4 w-4" /> {submitting ? 'Saving Allocation...' : 'Execute Allocation Solver'}
              </button>
            </div>
          )}

          {step === 6 && (
            <p className="text-xs text-slate-600">
              Showing deterministic results for <strong>{strategy}</strong> across{' '}
              <strong>{activeCentres.length}</strong> centres. Adjust any step above to recompute.
            </p>
          )}
        </div>

        <div className="mt-5 flex items-center justify-between border-t border-slate-100 pt-4">
          <button
            type="button"
            onClick={() => setStep((s) => Math.max(1, s - 1))}
            disabled={step === 1}
            className="btn-secondary px-3 py-1.5 text-xs"
          >
            Previous Step
          </button>
          <div className="flex gap-2">
            {step < 5 && (
              <button
                type="button"
                onClick={() => setStep((s) => Math.min(6, s + 1))}
                className="btn-primary px-3.5 py-1.5 text-xs"
              >
                Next Step <ChevronRight className="h-3.5 w-3.5" />
              </button>
            )}
            {step === 5 && (
              <button type="button" onClick={handleRun} className="btn-emerald px-3.5 py-1.5 text-xs">
                Run Calculation
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Step 6 Results */}
      {hasRun && (
        <div data-tour="ae-results" className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-4">
            <div className="card-surface p-4">
              <p className="text-xs text-slate-500">Allocated Total</p>
              <p className="mt-1 text-xl font-bold text-[#0F8A5F]">
                {activeResult.totalAllocatedKg.toLocaleString()} kg
              </p>
            </div>
            <div className="card-surface p-4">
              <p className="text-xs text-slate-500">Remaining Unmet Demand</p>
              <p className="mt-1 text-xl font-bold text-rose-700">
                {unmetKg.toLocaleString()} kg
              </p>
            </div>
            <div className="card-surface p-4">
              <p className="text-xs text-slate-500">Resource Utilization</p>
              <p className="mt-1 text-xl font-bold text-[#0F2744]">{utilizationPct}%</p>
            </div>
            <div className="card-surface p-4">
              <p className="text-xs text-slate-500">Jain Fairness &amp; Variance</p>
              <p className="mt-1 text-xl font-bold text-[#0F8A5F]">
                {activeResult.jainFairnessPercent}%
              </p>
              <p className="mt-0.5 font-mono text-[11px] text-[#526176] dark:text-[#94A3B8]">
                Var: {activeResult.distributionVariance}
              </p>
            </div>
          </div>

          {selectedKit && (
            <div className="rounded-xl border border-[#087F5B]/30 bg-[#E5F5EE] px-4 py-3 text-xs text-[#17243A] dark:border-[#42C99A]/30 dark:bg-[#183D35] dark:text-[#F1F5F9]">
              <strong>Active Ramanujan Relief-Kit ({selectedKit.id}):</strong>{' '}
              {selectedKit.totalWeightKg} kg per kit ({selectedKit.packageCount} packages:{' '}
              {Object.entries(selectedKit.packageCounts)
                .filter(([, cnt]) => cnt > 0)
                .map(([sz, cnt]) => `${cnt}×${sz}kg`)
                .join(' + ')}
              ) — supports{' '}
              <span className="font-mono font-bold">
                {Math.floor(activeResult.totalAllocatedKg / Math.max(1, selectedKit.totalWeightKg)).toLocaleString()}
              </span>{' '}
              complete kits from {activeResult.totalAllocatedKg.toLocaleString()} kg allocated.
            </div>
          )}

          <div className="grid gap-6 lg:grid-cols-12">
            <div className="card-surface p-5 lg:col-span-8">
              <h3 className="text-sm font-semibold text-[#0F2744]">
                Centre-Wise Allocated vs. Demand (kg)
              </h3>
              <div className="mt-4 h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={activeResult.items}>
                    <CartesianGrid strokeDasharray="3 3" stroke={chart.grid} />
                    <XAxis dataKey="centreName" tick={{ fontSize: 11, fill: chart.axisText }} />
                    <YAxis tick={{ fontSize: 12, fill: chart.axisText }} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: chart.tooltipBg,
                        borderColor: chart.tooltipBorder,
                        color: chart.tooltipText,
                        borderRadius: '0.75rem',
                      }}
                    />
                    <Legend wrapperStyle={{ fontSize: '12px', color: chart.axisText }} />
                    <Bar dataKey="allocatedKg" name="Allocated (kg)" fill={chart.allocated} radius={[4, 4, 0, 0]} />
                    <Bar dataKey="demandKg" name="Demand (kg)" fill={chart.demand} radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="card-surface p-5 lg:col-span-4">
              <h3 className="text-sm font-semibold text-[#0F2744]">
                Strategy Fairness Comparison (%)
              </h3>
              <div className="mt-4 h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={strategyComparison}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                    <XAxis dataKey="strategy" tick={{ fontSize: 11, fill: '#475569' }} />
                    <YAxis domain={[0, 100]} tick={{ fontSize: 12, fill: '#475569' }} />
                    <Tooltip />
                    <Bar dataKey="fairness" name="Fairness (%)" fill="#0F8A5F" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>
        </div>
      )}

      {savedRuns.length > 0 && (
        <div className="card-surface p-5">
          <h3 className="text-sm font-semibold text-[#17243A] dark:text-[#F1F5F9]">
            Saved Backend Allocation Runs
          </h3>
          <div className="mt-3 overflow-x-auto">
            <table className="min-w-full divide-y divide-[#E9EDF2] text-left text-xs dark:divide-[#26364C]">
              <thead className="text-[#526176] dark:text-[#94A3B8]">
                <tr>
                  <th className="py-2 pr-4">Run Code</th>
                  <th className="py-2 pr-4">Objective</th>
                  <th className="py-2 pr-4">Allocated (kg)</th>
                  <th className="py-2 pr-4">Fairness</th>
                  <th className="py-2">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E9EDF2] dark:divide-[#26364C]">
                {savedRuns.slice(0, 5).map((run) => (
                  <tr key={run.id}>
                    <td className="py-2 pr-4 font-mono font-semibold">{run.run_code}</td>
                    <td className="py-2 pr-4">{run.objective}</td>
                    <td className="py-2 pr-4">{run.total_allocated_kg.toLocaleString()} kg</td>
                    <td className="py-2 pr-4">{run.fairness_index}%</td>
                    <td className="py-2">{run.status}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Multi-Commodity FEFO & Nutritional OR-Tools Engine */}
      <div className="card-surface p-5 sm:p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4 dark:border-[#26364C]">
          <div>
            <h3 className="text-base font-semibold text-[#17243A] dark:text-[#F1F5F9]">
              Multi-Commodity FEFO &amp; Nutritional Optimization (OR-Tools CP-SAT)
            </h3>
            <p className="text-xs text-[#526176] dark:text-[#94A3B8]">
              Dispatches near-expiry batches first (FEFO), balances Grains/Pulses/Oils nutrition, and links Ramanujan feasible kit counts.
            </p>
          </div>
          <button
            type="button"
            onClick={handleRunMultiCommodity}
            disabled={mcSubmitting}
            className="btn-emerald px-4 py-2 text-xs"
          >
            <Play className="h-3.5 w-3.5" />
            {mcSubmitting ? 'Optimizing...' : 'Run Multi-Commodity FEFO'}
          </button>
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <label className="flex items-center gap-2 rounded-xl border border-[#DFE5EC] p-3 text-xs font-medium text-[#17243A] dark:border-[#304158] dark:text-[#F1F5F9]">
            <input
              type="checkbox"
              checked={enforceFefo}
              onChange={(e) => setEnforceFefo(e.target.checked)}
              className="h-4 w-4 accent-[#087F5B]"
            />
            Enforce FEFO Expiry Priority
          </label>
          <div>
            <label className="block text-xs font-semibold text-[#526176] dark:text-[#94A3B8]">
              Target kcal / Family
            </label>
            <input
              type="number"
              min={0}
              value={minKcalPerFamily}
              onChange={(e) => setMinKcalPerFamily(e.target.value)}
              className="input-field mt-1"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#526176] dark:text-[#94A3B8]">
              Target Protein (g) / Family
            </label>
            <input
              type="number"
              min={0}
              value={minProteinPerFamily}
              onChange={(e) => setMinProteinPerFamily(e.target.value)}
              className="input-field mt-1"
            />
          </div>
        </div>

        {mcError && <ErrorBanner message={mcError} />}

        {mcResult && (
          <div className="space-y-4">
            <div className="rounded-xl border border-[#087F5B]/30 bg-[#E5F5EE] p-4 text-xs text-[#17243A] dark:border-[#42C99A]/30 dark:bg-[#183D35] dark:text-[#F1F5F9]">
              <p className="font-semibold">{mcResult.explanation_summary}</p>
              {mcResult.warnings.length > 0 && (
                <ul className="mt-2 list-disc pl-4 text-amber-800 dark:text-amber-300">
                  {mcResult.warnings.map((w, idx) => (
                    <li key={idx}>{w}</li>
                  ))}
                </ul>
              )}
            </div>

            <div className="overflow-x-auto">
              <h4 className="mb-2 text-xs font-semibold uppercase tracking-wider text-[#526176] dark:text-[#94A3B8]">
                Centre Nutritional Coverage
              </h4>
              <table className="min-w-full divide-y divide-[#E9EDF2] text-left text-xs dark:divide-[#26364C]">
                <thead>
                  <tr className="text-[#526176] dark:text-[#94A3B8]">
                    <th className="py-2 pr-3">Centre</th>
                    <th className="py-2 pr-3">Allocated / Demand</th>
                    <th className="py-2 pr-3">kcal %</th>
                    <th className="py-2 pr-3">Protein %</th>
                    <th className="py-2">Decision Rationale</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E9EDF2] dark:divide-[#26364C]">
                  {mcResult.centre_outcomes.map((o) => (
                    <tr key={o.centre_id}>
                      <td className="py-2 pr-3 font-semibold">{o.centre_name}</td>
                      <td className="py-2 pr-3">
                        {o.allocated_kg.toLocaleString()} / {o.demand_kg.toLocaleString()} kg ({o.satisfaction_percent}%)
                      </td>
                      <td className="py-2 pr-3">{o.kcal_coverage_percent}%</td>
                      <td className="py-2 pr-3">{o.protein_coverage_percent}%</td>
                      <td className="py-2 text-[#526176] dark:text-[#C0CBD9]">{o.rationale}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="overflow-x-auto">
              <h4 className="mb-2 text-xs font-semibold uppercase tracking-wider text-[#526176] dark:text-[#94A3B8]">
                FEFO Commodity Lines &amp; Ramanujan Packaging Configurations
              </h4>
              <table className="min-w-full divide-y divide-[#E9EDF2] text-left text-xs dark:divide-[#26364C]">
                <thead>
                  <tr className="text-[#526176] dark:text-[#94A3B8]">
                    <th className="py-2 pr-3">Centre</th>
                    <th className="py-2 pr-3">Batch (SKU)</th>
                    <th className="py-2 pr-3">Expiry</th>
                    <th className="py-2 pr-3">Allocated</th>
                    <th className="py-2 pr-3">Ramanujan Configs</th>
                    <th className="py-2">Kit Breakdown &amp; Rationale</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E9EDF2] dark:divide-[#26364C]">
                  {mcResult.commodity_lines.map((ln, i) => (
                    <tr key={`${ln.centre_id}-${ln.resource_id}-${i}`}>
                      <td className="py-2 pr-3 font-medium">{ln.centre_code}</td>
                      <td className="py-2 pr-3">
                        {ln.item_name} <span className="font-mono text-[11px] text-slate-500">({ln.sku})</span>
                      </td>
                      <td className="py-2 pr-3">{ln.expiry_window_days}d</td>
                      <td className="py-2 pr-3 font-semibold text-[#087F5B]">{ln.allocated_kg} kg</td>
                      <td className="py-2 pr-3 font-mono">{ln.packaging_config_count}</td>
                      <td className="py-2 text-[#526176] dark:text-[#C0CBD9]">
                        {Object.entries(ln.sample_kit_breakdown)
                          .map(([k, v]) => `${v}×${k}`)
                          .join(' + ')}{' '}
                        — {ln.rationale}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
