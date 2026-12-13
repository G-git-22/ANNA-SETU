import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Play,
  RefreshCw,
  Sliders,
  Truck,
} from 'lucide-react';
import { DevPlaceholderBanner } from '../components/DevPlaceholderBanner';
import { ErrorBanner, LoadingSpinner } from '../components/Feedback';
import { StatCard } from '../components/StatCard';
import { StatusBadge } from '../components/StatusBadge';
import { useToast } from '../components/ToastProvider';
import {
  fetchReliefPulseOverview,
  getAuthToken,
  optimizeReliefPulseInApi,
  recordPulseEventInApi,
  transitionPulseTransferInApi,
  type PulseCentreStatus,
  type PulseTransfer,
} from '../services/api';
import { DEV_RELIEF_CENTRES } from '../utils/devData';

function buildPreviewStatuses(): PulseCentreStatus[] {
  return DEV_RELIEF_CENTRES.map((c, idx) => {
    const stock = idx === 4 ? 8500 : c.allocatedKg; // Showcase surplus at Cauvery
    const demand = c.demandKg;
    const deficit = Math.max(0, demand - stock);
    const surplus = Math.max(0, stock - Math.max(demand, 500));
    const ratio = demand > 0 ? Number((stock / demand).toFixed(2)) : 1;
    const severity: PulseCentreStatus['severity'] =
      surplus > 0
        ? 'SURPLUS'
        : ratio < 0.4 || c.status === 'critical'
        ? 'CRITICAL'
        : ratio < 0.65
        ? 'HIGH'
        : ratio < 0.9
        ? 'MODERATE'
        : 'STABLE';
    return {
      centre_id: idx + 1,
      centre_code: c.code,
      centre_name: c.name,
      daily_demand_kg: demand,
      current_stock_kg: stock,
      stock_deficit_kg: deficit,
      transferable_surplus_kg: surplus,
      satisfaction_ratio: ratio,
      severity,
      urgency_score: Number((c.priorityWeight * (severity === 'CRITICAL' ? 3 : 1.5)).toFixed(2)),
    };
  });
}

export const ReliefPulsePage: React.FC = () => {
  const { showToast } = useToast();
  const [centres, setCentres] = useState<PulseCentreStatus[]>([]);
  const [transfers, setTransfers] = useState<PulseTransfer[]>([]);
  const [syncedAt, setSyncedAt] = useState<string>('');
  const [usingApi, setUsingApi] = useState(false);
  const [loading, setLoading] = useState(true);
  const [apiError, setApiError] = useState('');

  // Operational update form
  const [eventCentreId, setEventCentreId] = useState<number>(1);
  const [eventType, setEventType] = useState('stock_update');
  const [deltaStock, setDeltaStock] = useState('500');
  const [deltaFamilies, setDeltaFamilies] = useState('0');
  const [notes, setNotes] = useState('');

  // Simulation controls (clearly isolated from operational state)
  const [simSurgeCentreId, setSimSurgeCentreId] = useState<number>(1);
  const [simDemandAddKg, setSimDemandAddKg] = useState(2000);
  const [simSurplusCentreId, setSimSurplusCentreId] = useState<number>(5);
  const [simSurplusAddKg, setSimSurplusAddKg] = useState(2500);

  const loadOverview = useCallback(async () => {
    setApiError('');
    if (getAuthToken()) {
      const res = await fetchReliefPulseOverview();
      if (res.ok && res.data) {
        setCentres(res.data.centres);
        setTransfers(res.data.transfers);
        setSyncedAt(new Date(res.data.synced_at).toLocaleTimeString());
        setUsingApi(true);
        setLoading(false);
        return;
      }
      setApiError(res.error || 'Failed to synchronize Relief Pulse from backend.');
      setUsingApi(true);
      setLoading(false);
      return;
    }

    setCentres(buildPreviewStatuses());
    setTransfers([]);
    setSyncedAt(`${new Date().toLocaleTimeString()} (Preview)`);
    setUsingApi(false);
    setLoading(false);
  }, []);

  useEffect(() => {
    loadOverview();
    const timer = setInterval(loadOverview, 15000);
    return () => clearInterval(timer);
  }, [loadOverview]);

  const handleRecordEvent = async (e: React.FormEvent) => {
    e.preventDefault();
    setApiError('');
    const dStock = Number(deltaStock);
    const dFam = Number(deltaFamilies);
    if (!Number.isFinite(dStock) || !Number.isFinite(dFam)) {
      setApiError('Enter valid numbers for stock and family changes.');
      return;
    }

    if (!usingApi) {
      showToast('Preview mode: sign in to persist live operational events.', 'info');
      return;
    }

    const res = await recordPulseEventInApi({
      centre_id: eventCentreId,
      event_type: eventType,
      delta_stock_kg: dStock,
      delta_families: Math.round(dFam),
      notes: notes.trim(),
      idempotency_key: `RP-${Date.now()}`,
    });
    if (!res.ok) {
      setApiError(res.error || 'Event rejected by backend.');
      return;
    }
    setNotes('');
    showToast('Operational update recorded in MySQL.');
    loadOverview();
  };

  const handleOptimize = async () => {
    setApiError('');
    if (!usingApi) {
      showToast('Sign in to run and persist OR-Tools redistribution plans.', 'info');
      return;
    }
    const res = await optimizeReliefPulseInApi(true);
    if (!res.ok) {
      setApiError(res.error || 'Redistribution optimizer failed.');
      return;
    }
    showToast(
      `Proposed transfers for ${res.plan?.expected_shortage_reduction_kg ?? 0} kg shortage reduction.`
    );
    loadOverview();
  };

  const handleTransition = async (
    id: number,
    action: 'approve' | 'reject' | 'dispatch' | 'receive' | 'cancel' | 'fail'
  ) => {
    setApiError('');
    const res = await transitionPulseTransferInApi(id, action);
    if (!res.ok) {
      setApiError(res.error || `Failed to ${action} transfer.`);
      return;
    }
    showToast(`Transfer updated (${action.toUpperCase()}).`);
    loadOverview();
  };

  const totalUnmet = centres.reduce((s, c) => s + c.stock_deficit_kg, 0);
  const totalSurplus = centres.reduce((s, c) => s + c.transferable_surplus_kg, 0);
  const criticalCount = centres.filter((c) => c.severity === 'CRITICAL').length;

  // Client-side simulated scenario preview (explicitly labelled simulated)
  const simulatedPreview = useMemo(() => {
    if (centres.length === 0) return { transferKg: 0, sourceName: '', destName: '' };
    const src = centres.find((c) => c.centre_id === simSurplusCentreId) ?? centres[0];
    const dst = centres.find((c) => c.centre_id === simSurgeCentreId) ?? centres[0];
    const availSurplus = src.transferable_surplus_kg + simSurplusAddKg;
    const needed = dst.stock_deficit_kg + simDemandAddKg;
    return {
      transferKg: Math.min(availSurplus, needed),
      sourceName: src.centre_name,
      destName: dst.centre_name,
    };
  }, [centres, simSurplusCentreId, simSurplusAddKg, simSurgeCentreId, simDemandAddKg]);

  if (loading) return <LoadingSpinner label="Synchronizing Relief Pulse..." />;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        {!usingApi && (
          <DevPlaceholderBanner context="Previewing Relief Pulse locally; sign in with an active FastAPI session for live MySQL shortage detection and transfer approvals." />
        )}
        <div className="flex items-center gap-2 text-xs text-[#526176] dark:text-[#C0CBD9]">
          <span>Last synced: {syncedAt || 'Not synced'}</span>
          <button type="button" onClick={loadOverview} className="btn-secondary px-2.5 py-1 text-xs">
            <RefreshCw className="h-3.5 w-3.5" /> Sync
          </button>
        </div>
      </div>

      {apiError && <ErrorBanner message={apiError} onRetry={loadOverview} />}

      {/* KPI Summary */}
      <div data-tour="rpulse-kpis" className="grid gap-4 sm:grid-cols-3">
        <StatCard
          title="Critical Shortage Centres"
          value={criticalCount}
          subtitle="Requires immediate redistribution"
          icon={AlertTriangle}
          accent="rose"
        />
        <StatCard
          title="Total Unmet Demand"
          value={`${totalUnmet.toLocaleString()} kg`}
          subtitle="Aggregate deficit across camps"
          icon={Activity}
          accent="amber"
        />
        <StatCard
          title="Transferable Surplus"
          value={`${totalSurplus.toLocaleString()} kg`}
          subtitle="Safe excess above min reserves"
          icon={Truck}
          accent="emerald"
        />
      </div>

      {/* Live Centre Classification + Operational Update Form */}
      <div className="grid gap-6 lg:grid-cols-12">
        <div data-tour="rpulse-centres" className="card-surface overflow-hidden lg:col-span-7">
          <div className="flex items-center justify-between border-b border-[#E9EDF2] px-5 py-4 dark:border-[#26364C]">
            <h2 className="text-sm font-semibold">Live Centre Shortage &amp; Surplus Status</h2>
            <button type="button" onClick={handleOptimize} className="btn-emerald px-3 py-1.5 text-xs">
              <Play className="h-3.5 w-3.5" /> Run Redistribution Optimizer
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-[#E9EDF2] text-left text-xs dark:divide-[#26364C]">
              <thead className="bg-[#F7F9FC] text-[#526176] dark:bg-[#111C2E] dark:text-[#94A3B8]">
                <tr>
                  <th className="px-4 py-3">Centre</th>
                  <th className="px-4 py-3">Stock / Demand</th>
                  <th className="px-4 py-3">Deficit / Surplus</th>
                  <th className="px-4 py-3">Severity</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E9EDF2] dark:divide-[#26364C]">
                {centres.map((c) => (
                  <tr key={c.centre_id}>
                    <td className="px-4 py-3 font-semibold">{c.centre_name}</td>
                    <td className="px-4 py-3 font-mono">
                      {c.current_stock_kg.toLocaleString()} / {c.daily_demand_kg.toLocaleString()} kg
                    </td>
                    <td className="px-4 py-3 font-mono">
                      {c.stock_deficit_kg > 0
                        ? `-${c.stock_deficit_kg.toLocaleString()} kg`
                        : `+${c.transferable_surplus_kg.toLocaleString()} kg`}
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={c.severity} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <form onSubmit={handleRecordEvent} className="card-surface space-y-3 p-5 lg:col-span-5">
          <h2 className="text-sm font-semibold">Record Live Operational Update</h2>
          <div>
            <label htmlFor="rp-centre" className="block text-xs font-semibold text-[#526176] dark:text-[#C0CBD9]">
              Relief Centre
            </label>
            <select
              id="rp-centre"
              value={eventCentreId}
              onChange={(e) => setEventCentreId(Number(e.target.value))}
              className="input-field mt-1"
            >
              {centres.map((c) => (
                <option key={c.centre_id} value={c.centre_id}>
                  {c.centre_name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="rp-type" className="block text-xs font-semibold text-[#526176] dark:text-[#C0CBD9]">
              Event Type
            </label>
            <select
              id="rp-type"
              value={eventType}
              onChange={(e) => setEventType(e.target.value)}
              className="input-field mt-1"
            >
              <option value="stock_update">Available Stock Adjustment</option>
              <option value="food_received">Food Received (+)</option>
              <option value="food_distributed">Food Distributed (-)</option>
              <option value="family_registration">New Family Registration</option>
              <option value="shortage_report">Emergency Shortage Report</option>
              <option value="surplus_report">Report Transferable Surplus</option>
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="rp-dstock" className="block text-xs font-semibold text-[#526176] dark:text-[#C0CBD9]">
                Stock Delta (kg)
              </label>
              <input
                id="rp-dstock"
                type="number"
                value={deltaStock}
                onChange={(e) => setDeltaStock(e.target.value)}
                className="input-field mt-1"
              />
            </div>
            <div>
              <label htmlFor="rp-dfam" className="block text-xs font-semibold text-[#526176] dark:text-[#C0CBD9]">
                New Families
              </label>
              <input
                id="rp-dfam"
                type="number"
                value={deltaFamilies}
                onChange={(e) => setDeltaFamilies(e.target.value)}
                className="input-field mt-1"
              />
            </div>
          </div>
          <div>
            <label htmlFor="rp-notes" className="block text-xs font-semibold text-[#526176] dark:text-[#C0CBD9]">
              Field Notes
            </label>
            <input
              id="rp-notes"
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="e.g., Monsoon convoy arrived"
              className="input-field mt-1"
            />
          </div>
          <button type="submit" className="btn-primary w-full">
            Record Validated Event
          </button>
        </form>
      </div>

      {/* Human-Approved Transfer Workflow */}
      <div data-tour="rpulse-transfers" className="card-surface p-5">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold">Human-Approved Redistribution Queue</h2>
          <CheckCircle2 className="h-4 w-4 text-[#087F5B] dark:text-[#42C99A]" />
        </div>
        {transfers.length === 0 ? (
          <p className="mt-3 text-xs text-[#526176] dark:text-[#C0CBD9]">
            No redistribution transfers queued. Click &ldquo;Run Redistribution Optimizer&rdquo; to generate proposals.
          </p>
        ) : (
          <div className="mt-3 overflow-x-auto">
            <table className="min-w-full divide-y divide-[#E9EDF2] text-left text-xs dark:divide-[#26364C]">
              <thead>
                <tr className="text-[#526176] dark:text-[#94A3B8]">
                  <th className="py-2 pr-4">Code</th>
                  <th className="py-2 pr-4">Route</th>
                  <th className="py-2 pr-4">Quantity</th>
                  <th className="py-2 pr-4">Status</th>
                  <th className="py-2">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E9EDF2] dark:divide-[#26364C]">
                {transfers.map((t) => (
                  <tr key={t.id}>
                    <td className="py-2.5 pr-4 font-mono font-semibold">{t.transfer_code}</td>
                    <td className="py-2.5 pr-4">
                      {t.source_centre_name} <ArrowRight className="inline h-3 w-3" /> {t.dest_centre_name}
                    </td>
                    <td className="py-2.5 pr-4 font-mono">{t.quantity_kg.toLocaleString()} kg</td>
                    <td className="py-2.5 pr-4">
                      <StatusBadge status={t.status} />
                    </td>
                    <td className="flex flex-wrap gap-1.5 py-2.5">
                      {t.status === 'PROPOSED' && (
                        <>
                          <button type="button" onClick={() => handleTransition(t.id, 'approve')} className="btn-emerald px-2 py-1 text-[11px]">
                            Approve
                          </button>
                          <button type="button" onClick={() => handleTransition(t.id, 'reject')} className="btn-secondary px-2 py-1 text-[11px]">
                            Reject
                          </button>
                        </>
                      )}
                      {t.status === 'APPROVED' && (
                        <>
                          <button type="button" onClick={() => handleTransition(t.id, 'dispatch')} className="btn-primary px-2 py-1 text-[11px]">
                            Dispatch
                          </button>
                          <button type="button" onClick={() => handleTransition(t.id, 'cancel')} className="btn-secondary px-2 py-1 text-[11px]">
                            Cancel
                          </button>
                        </>
                      )}
                      {t.status === 'DISPATCHED' && (
                        <>
                          <button type="button" onClick={() => handleTransition(t.id, 'receive')} className="btn-emerald px-2 py-1 text-[11px]">
                            Confirm Receipt
                          </button>
                          <button type="button" onClick={() => handleTransition(t.id, 'fail')} className="btn-secondary px-2 py-1 text-[11px]">
                            Mark Failed
                          </button>
                        </>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Clearly Labelled Simulation Mode */}
      <div className="card-surface p-5">
        <div className="flex items-center gap-2">
          <Sliders className="h-4 w-4 text-[#087F5B] dark:text-[#42C99A]" />
          <h2 className="text-sm font-semibold">
            Redistribution Scenario Simulation (Does Not Modify Operational Records)
          </h2>
        </div>
        <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label className="block text-xs font-semibold">Surplus Source Centre</label>
            <select
              value={simSurplusCentreId}
              onChange={(e) => setSimSurplusCentreId(Number(e.target.value))}
              className="input-field mt-1"
            >
              {centres.map((c) => (
                <option key={c.centre_id} value={c.centre_id}>
                  {c.centre_name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold">Extra Surplus (+kg)</label>
            <input
              type="number"
              min={0}
              value={simSurplusAddKg}
              onChange={(e) => setSimSurplusAddKg(Number(e.target.value))}
              className="input-field mt-1"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold">Shortage Target Centre</label>
            <select
              value={simSurgeCentreId}
              onChange={(e) => setSimSurgeCentreId(Number(e.target.value))}
              className="input-field mt-1"
            >
              {centres.map((c) => (
                <option key={c.centre_id} value={c.centre_id}>
                  {c.centre_name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold">Demand Surge (+kg)</label>
            <input
              type="number"
              min={0}
              value={simDemandAddKg}
              onChange={(e) => setSimDemandAddKg(Number(e.target.value))}
              className="input-field mt-1"
            />
          </div>
        </div>
        <div className="mt-4 rounded-xl bg-[#E5F5EE] p-3.5 text-xs text-[#17243A] dark:bg-[#183D35] dark:text-[#F1F5F9]">
          <strong>Simulated Recommendation:</strong> Transfer{' '}
          <span className="font-mono font-bold">
            {simulatedPreview.transferKg.toLocaleString()} kg
          </span>{' '}
          from <strong>{simulatedPreview.sourceName}</strong> to{' '}
          <strong>{simulatedPreview.destName}</strong>.
        </div>
      </div>
    </div>
  );
};
