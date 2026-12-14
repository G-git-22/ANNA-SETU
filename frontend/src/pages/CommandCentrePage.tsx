import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  Boxes,
  Building2,
  CheckCircle2,
  Cpu,
  Gauge,
  HeartHandshake,
  Plus,
  Scale,
  Sliders,
  Users,
} from 'lucide-react';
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
import { AnimatedCounter } from '../components/AnimatedCounter';
import { DataRing3D } from '../components/DataRing3D';
import { DevPlaceholderBanner } from '../components/DevPlaceholderBanner';
import { HelpTooltip } from '../components/HelpTooltip';
import { usePreferences } from '../components/PreferencesProvider';
import { StatCard } from '../components/StatCard';
import { StatusBadge } from '../components/StatusBadge';
import { fetchBackendHealth } from '../services/api';
import { getChartPalette } from '../utils/chartTheme';
import {
  DEV_FAMILY_DEMANDS,
  DEV_RECENT_ACTIVITIES,
  DEV_RELIEF_CENTRES,
  DEV_RESOURCE_INVENTORY,
} from '../utils/devData';

export const CommandCentrePage: React.FC = () => {
  const { resolvedTheme } = usePreferences();
  const chart = getChartPalette(resolvedTheme);
  const [backendOnline, setBackendOnline] = useState<boolean | null>(null);
  const [customizeOpen, setCustomizeOpen] = useState(false);
  const [widgets, setWidgets] = useState(() => {
    try {
      const saved = localStorage.getItem('anna_setu_cc_widgets');
      return saved
        ? JSON.parse(saved)
        : { kpis: true, rings: true, chart: true, activity: true };
    } catch {
      return { kpis: true, rings: true, chart: true, activity: true };
    }
  });

  const toggleWidget = (key: 'kpis' | 'rings' | 'chart' | 'activity') => {
    setWidgets((prev: Record<string, boolean>) => {
      const next = { ...prev, [key]: !prev[key] };
      localStorage.setItem('anna_setu_cc_widgets', JSON.stringify(next));
      return next;
    });
  };

  useEffect(() => {
    fetchBackendHealth().then((res) => setBackendOnline(res.reachable));
  }, []);

  const totalCentres = DEV_RELIEF_CENTRES.length;
  const totalFamilies = DEV_RELIEF_CENTRES.reduce((s, c) => s + c.affectedFamilies, 0);
  const vulnerableFamilies = DEV_FAMILY_DEMANDS.reduce((s, d) => s + d.vulnerableMembers, 0);
  const availableResourcesKg = DEV_RESOURCE_INVENTORY.reduce(
    (s, r) => s + r.availableKg,
    0
  );
  const allocatedKg = DEV_RELIEF_CENTRES.reduce((s, c) => s + c.allocatedKg, 0);
  const totalDemandKg = DEV_RELIEF_CENTRES.reduce((s, c) => s + c.demandKg, 0);
  const unmetDemandKg = Math.max(0, totalDemandKg - allocatedKg);
  const utilizationPct = Math.min(
    100,
    Math.round((allocatedKg / Math.max(1, availableResourcesKg)) * 100)
  );
  const criticalCentres = DEV_RELIEF_CENTRES.filter((c) => c.status === 'critical');

  const chartData = DEV_RELIEF_CENTRES.map((c) => ({
    name: c.code.replace('RC-', ''),
    Allocated: c.allocatedKg,
    Demand: c.demandKg,
  }));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <DevPlaceholderBanner />
        <div className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-600 shadow-sm">
          <span
            className={`h-2 w-2 rounded-full ${
              backendOnline === true
                ? 'bg-emerald-500'
                : backendOnline === false
                ? 'bg-amber-500'
                : 'bg-slate-300'
            }`}
          />
          <span>
            API:{' '}
            {backendOnline === true
              ? 'FastAPI Connected'
              : backendOnline === false
              ? 'Offline (Local Mode)'
              : 'Checking...'}
          </span>
        </div>
      </div>

      {/* Quick Actions & Customize Widgets */}
      <div
        data-tour="cc-quick-actions"
        className="card-surface flex flex-wrap items-center justify-between gap-3 p-4"
      >
        <div className="flex items-center gap-3">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Quick Actions
          </p>
          <button
            type="button"
            onClick={() => setCustomizeOpen((v) => !v)}
            className="text-xs font-semibold text-[#10A878] hover:underline"
          >
            {customizeOpen ? 'Hide Widget Controls' : 'Customize Widgets'}
          </button>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link to="/relief-centres" className="btn-secondary px-3 py-1.5 text-xs">
            <Plus className="h-3.5 w-3.5" /> Add Relief Centre
          </Link>
          <Link to="/family-demands" className="btn-secondary px-3 py-1.5 text-xs">
            Update Family Demand
          </Link>
          <Link to="/resource-inventory" className="btn-secondary px-3 py-1.5 text-xs">
            Update Inventory
          </Link>
          <Link to="/allocation-engine" className="btn-emerald px-3 py-1.5 text-xs">
            <Cpu className="h-3.5 w-3.5" /> Run Allocation
          </Link>
          <Link to="/emergency-simulator" className="btn-primary px-3 py-1.5 text-xs">
            <Sliders className="h-3.5 w-3.5" /> Emergency Simulation
          </Link>
        </div>
      </div>

      {customizeOpen && (
        <div className="card-surface flex flex-wrap items-center gap-4 p-4 text-xs">
          <span className="font-semibold text-slate-500">Visible Widgets:</span>
          {([
            ['kpis', 'KPI Overview'],
            ['rings', '3D Data Rings'],
            ['chart', 'Distribution Chart'],
            ['activity', 'Recent Activity'],
          ] as const).map(([key, label]) => (
            <label key={key} className="inline-flex cursor-pointer items-center gap-1.5">
              <input
                type="checkbox"
                checked={widgets[key]}
                onChange={() => toggleWidget(key)}
                className="accent-[#10A878]"
              />
              <span>{label}</span>
            </label>
          ))}
        </div>
      )}

      {/* Overview Metrics */}
      {widgets.kpis && (
      <div data-tour="cc-kpis" className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard
            title="Available Food Supply"
            value={<AnimatedCounter value={availableResourcesKg} suffix=" kg" />}
            subtitle="Verified warehouse stock"
            icon={Boxes}
            accent="emerald"
          />
          <StatCard
            title="Total Demand"
            value={<AnimatedCounter value={totalDemandKg} suffix=" kg" />}
            subtitle={`${allocatedKg.toLocaleString()} kg allocated`}
            icon={Scale}
            accent="navy"
          />
          <StatCard
            title="Unmet Demand"
            value={<AnimatedCounter value={unmetDemandKg} suffix=" kg" />}
            subtitle="Queued for next dispatch"
            icon={AlertTriangle}
            accent="amber"
          />
          <div className="card-surface flex flex-col justify-between p-5">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-slate-500">
                Fairness Index
              </span>
              <HelpTooltip
                title="Jain's Fairness Index"
                description="Measures equity across relief centres from 0% to 100%, where 100% means equal satisfaction ratio across all communities."
              />
            </div>
            <p className="mt-2 text-[1.7rem] font-bold leading-none text-[#0F8A5F]">
              <AnimatedCounter value={94.1} decimals={1} suffix="%" />
            </p>
            <p className="mt-2 text-xs text-slate-500">Weighted Max-Min equity</p>
          </div>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard
            title="Relief Centres"
            value={<AnimatedCounter value={totalCentres} />}
            subtitle={`${criticalCentres.length} critical alerts`}
            icon={Building2}
            accent="navy"
          />
          <StatCard
            title="Affected Families"
            value={<AnimatedCounter value={totalFamilies} />}
            subtitle="Across active relief zones"
            icon={Users}
            accent="navy"
          />
          <StatCard
            title="Vulnerable Members"
            value={<AnimatedCounter value={vulnerableFamilies} />}
            subtitle="Priority nutrition tracking"
            icon={HeartHandshake}
            accent="emerald"
          />
          <StatCard
            title="Resource Utilization"
            value={<AnimatedCounter value={utilizationPct} suffix="%" />}
            subtitle="Allocated vs. available pool"
            icon={Gauge}
            accent="emerald"
          />
        </div>
      </div>
      )}

      {widgets.rings && (
        <div className="card-surface flex flex-wrap items-center justify-around gap-6 p-5">
          <DataRing3D percent={utilizationPct} label="Resource Utilization" />
          <DataRing3D percent={Math.round((allocatedKg / totalDemandKg) * 100)} label="Demand Satisfaction" />
          <DataRing3D percent={94.1} label="Jain Fairness Index" />
        </div>
      )}

      {/* Emergency Alerts */}
      {criticalCentres.length > 0 && (
        <div className="rounded-xl border border-rose-200 bg-rose-50/80 px-4 py-3 text-xs text-rose-900">
          <span className="font-semibold">Critical Shortage Alerts: </span>
          {criticalCentres.map((c) => `${c.name} (${c.demandKg - c.allocatedKg} kg unmet)`).join(' · ')}
        </div>
      )}

      {/* Charts + Recent Activity */}
      <div data-tour="cc-charts" className="grid gap-6 lg:grid-cols-12">
        <div className="card-surface p-5 lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold text-[#0F2744] dark:text-white">
                Supply Allocation vs. Centre Demand (kg)
              </h2>
              <p className="text-xs text-slate-500">
                Comparison across active humanitarian relief centres
              </p>
            </div>
            <Link to="/allocation-engine" className="text-xs font-semibold text-[#0F8A5F] hover:underline">
              Open 6-Step Solver →
            </Link>
          </div>
          <div className="mt-4 h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={chart.grid} />
                <XAxis dataKey="name" tick={{ fontSize: 12, fill: chart.axisText }} />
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
                <Bar dataKey="Allocated" fill={chart.allocated} radius={[4, 4, 0, 0]} />
                <Bar dataKey="Demand" fill={chart.demand} radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="card-surface p-5 lg:col-span-5">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-[#0F2744] dark:text-white">
              Recent Allocation Activity
            </h2>
            <CheckCircle2 className="h-4 w-4 text-[#0F8A5F]" aria-hidden="true" />
          </div>
          <div className="mt-4 divide-y divide-slate-100">
            {DEV_RECENT_ACTIVITIES.map((act) => (
              <div key={act.id} className="flex items-start justify-between gap-3 py-3">
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-[#0F2744] dark:text-white">
                    {act.centreName}
                  </p>
                  <p className="mt-0.5 text-xs text-slate-500">
                    {act.unitsKg.toLocaleString()} kg · {act.method}
                  </p>
                  <p className="mt-0.5 text-[11px] text-slate-400">{act.timestamp}</p>
                </div>
                <div className="flex shrink-0 flex-col items-end gap-1">
                  <StatusBadge status={act.status} />
                  <span className="text-[11px] font-medium text-slate-600">
                    Fairness {act.fairnessScore}%
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
