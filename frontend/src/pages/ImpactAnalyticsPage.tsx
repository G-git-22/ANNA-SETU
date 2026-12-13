import React, { useCallback, useEffect, useState } from 'react';
import { Award, Download, HeartHandshake, RefreshCw, TrendingUp } from 'lucide-react';
import {
  Area,
  AreaChart,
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
import { EmptyState, ErrorBanner, LoadingSpinner } from '../components/Feedback';
import { usePreferences } from '../components/PreferencesProvider';
import { StatCard } from '../components/StatCard';
import {
  downloadAnalyticsReport,
  fetchAnalyticsOverview,
  type AnalyticsOverviewData,
} from '../services/api';
import { getChartPalette } from '../utils/chartTheme';
import { DEV_FAMILY_DEMANDS, DEV_RELIEF_CENTRES, DEV_RESOURCE_INVENTORY } from '../utils/devData';

function buildFallbackOverview(): AnalyticsOverviewData {
  const totalSupply = DEV_RESOURCE_INVENTORY.reduce((s, r) => s + r.availableKg, 0);
  const totalDemand = DEV_RELIEF_CENTRES.reduce((s, c) => s + c.demandKg, 0);
  const totalAlloc = DEV_RELIEF_CENTRES.reduce((s, c) => s + c.allocatedKg, 0);
  const totalFamilies = DEV_RELIEF_CENTRES.reduce((s, c) => s + c.affectedFamilies, 0);
  const totalVuln = DEV_FAMILY_DEMANDS.reduce((s, d) => s + d.vulnerableMembers, 0);

  return {
    generated_at: new Date().toISOString(),
    summary: {
      total_centres: DEV_RELIEF_CENTRES.length,
      total_families: totalFamilies,
      total_vulnerable_members: totalVuln,
      total_supply_kg: totalSupply,
      total_reserved_kg: 0,
      total_demand_kg: totalDemand,
      total_allocated_kg: totalAlloc,
      total_unmet_kg: Math.max(0, totalDemand - totalAlloc),
      latest_fairness_index: 94.1,
      latest_run_code: 'DEV-PREVIEW',
      latest_objective: 'max-min',
      solver_status: 'development_placeholder',
    },
    centre_allocations: DEV_RELIEF_CENTRES.map((c, idx) => ({
      centre_id: idx + 1,
      centre_code: c.code,
      centre_name: c.name,
      region: c.region,
      affected_families: c.affectedFamilies,
      vulnerable_members: DEV_FAMILY_DEMANDS[idx]?.vulnerableMembers ?? 50,
      demand_kg: c.demandKg,
      allocated_kg: c.allocatedKg,
      unmet_kg: Math.max(0, c.demandKg - c.allocatedKg),
      satisfaction_percent: Number(((c.allocatedKg / c.demandKg) * 100).toFixed(1)),
      status: c.status,
    })),
    historical_trends: [
      { run_code: 'RUN-01', objective: 'proportional', total_allocated_kg: 22000, fairness_index: 86.4, created_at: 'Day 1' },
      { run_code: 'RUN-02', objective: 'max-min', total_allocated_kg: 28000, fairness_index: 91.2, created_at: 'Day 2' },
      { run_code: 'RUN-03', objective: 'max-min', total_allocated_kg: 35000, fairness_index: 94.1, created_at: 'Day 3' },
    ],
    scenario_comparisons: [
      { id: 1, name: '20% Supply Shock + 15% Surge', supply_shock_pct: -20, demand_surge_pct: 15, baseline_fairness: 94.1, simulated_fairness: 91.8 },
      { id: 2, name: '30% Supply Shock', supply_shock_pct: -30, demand_surge_pct: 0, baseline_fairness: 94.1, simulated_fairness: 90.4 },
    ],
  };
}

function triggerDownload(filename: string, content: string, mime: string) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export const ImpactAnalyticsPage: React.FC = () => {
  const { resolvedTheme } = usePreferences();
  const chart = getChartPalette(resolvedTheme);
  const [data, setData] = useState<AnalyticsOverviewData | null>(null);
  const [usingApi, setUsingApi] = useState(false);
  const [loading, setLoading] = useState(true);
  const [reportError, setReportError] = useState('');

  const loadAnalytics = useCallback(async () => {
    setLoading(true);
    const live = await fetchAnalyticsOverview();
    if (live) {
      setData(live);
      setUsingApi(true);
    } else {
      setData(buildFallbackOverview());
      setUsingApi(false);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    loadAnalytics();
  }, [loadAnalytics]);

  const handleDownload = async (format: 'markdown' | 'json') => {
    setReportError('');
    if (usingApi) {
      const res = await downloadAnalyticsReport(format);
      if (res.ok && res.content) {
        triggerDownload(
          res.filename,
          res.content,
          format === 'json' ? 'application/json' : 'text/markdown'
        );
        return;
      }
      setReportError(res.error || 'Failed to generate report.');
      return;
    }

    if (!data) return;
    if (format === 'json') {
      triggerDownload('anna-setu-preview-report.json', JSON.stringify(data, null, 2), 'application/json');
    } else {
      const md = [
        '# ANNA-SETU Humanitarian Food Allocation Report (Preview)',
        `Generated: ${data.generated_at}`,
        `Available Supply: ${data.summary.total_supply_kg} kg`,
        `Total Demand: ${data.summary.total_demand_kg} kg`,
        `Total Unmet Demand: ${data.summary.total_unmet_kg} kg`,
        `Jain Fairness Index: ${data.summary.latest_fairness_index}%`,
      ].join('\n');
      triggerDownload('anna-setu-preview-report.md', md, 'text/markdown');
    }
  };

  if (loading) {
    return <LoadingSpinner label="Loading humanitarian impact analytics..." />;
  }

  if (!data || data.centre_allocations.length === 0) {
    return (
      <EmptyState
        title="No analytics data available"
        description="Register relief centres and execute an allocation run to populate analytics."
      />
    );
  }

  const demandVsSupplyData = [
    { name: 'Supply vs. Demand', Supply: data.summary.total_supply_kg, Demand: data.summary.total_demand_kg, Allocated: data.summary.total_allocated_kg },
  ];

  return (
    <div className="space-y-6">
      {!usingApi && (
        <DevPlaceholderBanner context="Showing development placeholder analytics because no authenticated FastAPI session is active." />
      )}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={loadAnalytics} className="btn-secondary">
            <RefreshCw className="h-4 w-4" /> Refresh Analytics
          </button>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={() => handleDownload('markdown')} className="btn-primary">
            <Download className="h-4 w-4" /> Report (.md)
          </button>
          <button type="button" onClick={() => handleDownload('json')} className="btn-emerald">
            <Download className="h-4 w-4" /> Report (.json)
          </button>
        </div>
      </div>

      {reportError && <ErrorBanner message={reportError} />}

      <div data-tour="ia-kpis" className="grid gap-4 sm:grid-cols-3">
        <StatCard
          title="Jain Fairness Index"
          value={`${data.summary.latest_fairness_index}%`}
          subtitle={`Objective: ${data.summary.latest_objective ?? 'N/A'}`}
          icon={Award}
          accent="emerald"
        />
        <StatCard
          title="Affected & Vulnerable"
          value={data.summary.total_families.toLocaleString()}
          subtitle={`${data.summary.total_vulnerable_members.toLocaleString()} vulnerable individuals`}
          icon={HeartHandshake}
          accent="navy"
        />
        <StatCard
          title="Total Unmet Demand"
          value={`${data.summary.total_unmet_kg.toLocaleString()} kg`}
          subtitle={`Supply: ${data.summary.total_supply_kg.toLocaleString()} kg`}
          icon={TrendingUp}
          accent="amber"
        />
      </div>

      {/* Centre-wise Allocation & Unmet Demand + Demand vs Supply */}
      <div data-tour="ia-charts" className="grid gap-6 lg:grid-cols-12">
        <div className="card-surface p-5 lg:col-span-7">
          <h2 className="text-sm font-semibold text-[#0F2744]">
            Centre-Wise Allocation &amp; Unmet Demand (kg)
          </h2>
          <div className="mt-4 h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.centre_allocations}>
                <CartesianGrid strokeDasharray="3 3" stroke={chart.grid} />
                <XAxis dataKey="centre_code" tick={{ fontSize: 11, fill: chart.axisText }} />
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
                <Bar dataKey="allocated_kg" name="Allocated (kg)" fill={chart.allocated} radius={[4, 4, 0, 0]} />
                <Bar dataKey="unmet_kg" name="Unmet (kg)" fill={chart.unmet} radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="card-surface p-5 lg:col-span-5">
          <h2 className="text-sm font-semibold text-[#0F2744]">
            Aggregate Demand vs. Available Supply (kg)
          </h2>
          <div className="mt-4 h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={demandVsSupplyData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="name" tick={{ fontSize: 12, fill: '#475569' }} />
                <YAxis tick={{ fontSize: 12, fill: '#475569' }} />
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <Bar dataKey="Supply" fill="#0F8A5F" radius={[4, 4, 0, 0]} />
                <Bar dataKey="Demand" fill="#0F2744" radius={[4, 4, 0, 0]} />
                <Bar dataKey="Allocated" fill="#3B82F6" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Vulnerability Coverage + Historical Fairness Trends */}
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="card-surface p-5">
          <h2 className="text-sm font-semibold text-[#0F2744]">
            Vulnerability Coverage by Centre
          </h2>
          <div className="mt-4 h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.centre_allocations}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="centre_code" tick={{ fontSize: 11, fill: '#475569' }} />
                <YAxis tick={{ fontSize: 12, fill: '#475569' }} />
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <Bar dataKey="affected_families" name="Families" fill="#0F2744" radius={[4, 4, 0, 0]} />
                <Bar dataKey="vulnerable_members" name="Vulnerable" fill="#0F8A5F" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="card-surface p-5">
          <h2 className="text-sm font-semibold text-[#0F2744]">
            Historical Fairness Index Trend (%)
          </h2>
          <div className="mt-4 h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={data.historical_trends}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="run_code" tick={{ fontSize: 11, fill: '#475569' }} />
                <YAxis domain={[70, 100]} tick={{ fontSize: 12, fill: '#475569' }} />
                <Tooltip />
                <Area
                  type="monotone"
                  dataKey="fairness_index"
                  name="Fairness (%)"
                  stroke="#0F8A5F"
                  fill="#0F8A5F"
                  fillOpacity={0.18}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Emergency Scenario Comparisons */}
      <div className="card-surface p-5">
        <h2 className="text-sm font-semibold text-[#0F2744]">
          Emergency Scenario Fairness Comparisons
        </h2>
        {data.scenario_comparisons.length === 0 ? (
          <p className="mt-2 text-xs text-slate-500">No saved simulation scenarios yet.</p>
        ) : (
          <div className="mt-4 overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
              <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-4 py-3">Scenario</th>
                  <th className="px-4 py-3">Supply Shock</th>
                  <th className="px-4 py-3">Demand Surge</th>
                  <th className="px-4 py-3">Baseline Fairness</th>
                  <th className="px-4 py-3">Simulated Fairness</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white">
                {data.scenario_comparisons.map((s) => (
                  <tr key={s.id}>
                    <td className="px-4 py-3 font-semibold text-[#0F2744]">{s.name}</td>
                    <td className="px-4 py-3 text-slate-600">{s.supply_shock_pct}%</td>
                    <td className="px-4 py-3 text-slate-600">+{s.demand_surge_pct}%</td>
                    <td className="px-4 py-3 text-slate-700">{s.baseline_fairness}%</td>
                    <td className="px-4 py-3 font-semibold text-[#0F8A5F]">{s.simulated_fairness}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
