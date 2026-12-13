import React, { useEffect, useState } from 'react';
import { Download, FileCode2, FileText } from 'lucide-react';
import { DevPlaceholderBanner } from '../components/DevPlaceholderBanner';
import { ErrorBanner, LoadingSpinner } from '../components/Feedback';
import { useToast } from '../components/ToastProvider';
import {
  downloadAnalyticsReport,
  fetchAnalyticsOverview,
  type AnalyticsOverviewData,
} from '../services/api';
import { DEV_RELIEF_CENTRES, DEV_RESOURCE_INVENTORY } from '../utils/devData';

function triggerDownload(filename: string, content: string, mime: string) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export const ReportsPage: React.FC = () => {
  const { showToast } = useToast();
  const [data, setData] = useState<AnalyticsOverviewData | null>(null);
  const [usingApi, setUsingApi] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    fetchAnalyticsOverview().then((live) => {
      if (live) {
        setData(live);
        setUsingApi(true);
      } else {
        const totalSupply = DEV_RESOURCE_INVENTORY.reduce((s, r) => s + r.availableKg, 0);
        const totalDemand = DEV_RELIEF_CENTRES.reduce((s, c) => s + c.demandKg, 0);
        const totalAlloc = DEV_RELIEF_CENTRES.reduce((s, c) => s + c.allocatedKg, 0);
        setData({
          generated_at: new Date().toISOString(),
          summary: {
            total_centres: DEV_RELIEF_CENTRES.length,
            total_families: DEV_RELIEF_CENTRES.reduce((s, c) => s + c.affectedFamilies, 0),
            total_vulnerable_members: 607,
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
            vulnerable_members: 60,
            demand_kg: c.demandKg,
            allocated_kg: c.allocatedKg,
            unmet_kg: Math.max(0, c.demandKg - c.allocatedKg),
            satisfaction_percent: Number(((c.allocatedKg / c.demandKg) * 100).toFixed(1)),
            status: c.status,
          })),
          historical_trends: [],
          scenario_comparisons: [],
        });
        setUsingApi(false);
      }
      setLoading(false);
    });
  }, []);

  const handleDownload = async (format: 'markdown' | 'json' | 'csv') => {
    setError('');
    if (usingApi) {
      const res = await downloadAnalyticsReport(format);
      if (res.ok && res.content) {
        triggerDownload(
          res.filename,
          res.content,
          format === 'json' ? 'application/json' : format === 'csv' ? 'text/csv' : 'text/markdown'
        );
        showToast(`Downloaded ${res.filename} from verified database.`);
        return;
      }
      setError(res.error || 'Failed to generate report.');
      return;
    }
    if (!data) return;
    if (format === 'json') {
      triggerDownload('anna-setu-preview-report.json', JSON.stringify(data, null, 2), 'application/json');
      showToast('Downloaded development preview JSON report.', 'info');
    } else if (format === 'csv') {
      const csvRows = [
        ['Centre Code', 'Centre Name', 'Region', 'Families', 'Demand (kg)', 'Allocated (kg)', 'Unmet (kg)', 'Satisfaction (%)'].join(','),
        ...data.centre_allocations.map((c) =>
          [c.centre_code, `"${c.centre_name}"`, `"${c.region}"`, c.affected_families, c.demand_kg, c.allocated_kg, c.unmet_kg, c.satisfaction_percent].join(',')
        ),
      ];
      triggerDownload('anna-setu-preview-report.csv', csvRows.join('\n'), 'text/csv');
      showToast('Downloaded development preview CSV report.', 'info');
    } else {
      const lines = [
        '# ANNA-SETU Humanitarian Food Allocation Report (Preview)',
        `Generated: ${data.generated_at}`,
        `Available Supply: ${data.summary.total_supply_kg} kg`,
        `Total Demand: ${data.summary.total_demand_kg} kg`,
        `Total Unmet Demand: ${data.summary.total_unmet_kg} kg`,
        `Jain Fairness Index: ${data.summary.latest_fairness_index}%`,
      ];
      triggerDownload('anna-setu-preview-report.md', lines.join('\n'), 'text/markdown');
      showToast('Downloaded development preview Markdown report.', 'info');
    }
  };

  if (loading) return <LoadingSpinner label="Preparing allocation audit report..." />;

  return (
    <div className="space-y-6">
      {!usingApi && (
        <DevPlaceholderBanner context="Sign in with a FastAPI session to export live MySQL 8 database reports; currently previewing development placeholders." />
      )}
      {error && <ErrorBanner message={error} />}

      <div
        data-tour="rp-actions"
        className="card-surface flex flex-wrap items-center justify-between gap-4 p-5 sm:p-6"
      >
        <div>
          <h2 className="text-base font-semibold text-[#0F2744]">
            Export Auditable Humanitarian Report
          </h2>
          <p className="text-xs text-slate-500">
            Includes scenario details, resource availability, centre-wise allocations, fairness metrics, and unmet demand.
          </p>
        </div>
        <div className="flex flex-wrap gap-2.5">
          <button type="button" onClick={() => handleDownload('markdown')} className="btn-primary">
            <FileText className="h-4 w-4" />
            <Download className="h-3.5 w-3.5" /> Markdown (.md)
          </button>
          <button type="button" onClick={() => handleDownload('csv')} className="btn-secondary">
            <Download className="h-3.5 w-3.5" /> CSV (.csv)
          </button>
          <button type="button" onClick={() => window.print()} className="btn-secondary">
            <FileText className="h-4 w-4" /> Print / Save PDF
          </button>
          <button type="button" onClick={() => handleDownload('json')} className="btn-emerald">
            <FileCode2 className="h-4 w-4" />
            <Download className="h-3.5 w-3.5" /> JSON (.json)
          </button>
        </div>
      </div>

      {data && (
        <div className="card-surface p-6">
          <h3 className="text-sm font-semibold text-[#0F2744]">Report Summary Preview</h3>
          <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-xl bg-slate-50 p-4">
              <p className="text-xs text-slate-500">Solver Status</p>
              <p className="mt-1 font-mono text-sm font-semibold text-[#0F2744]">
                {data.summary.solver_status}
              </p>
            </div>
            <div className="rounded-xl bg-slate-50 p-4">
              <p className="text-xs text-slate-500">Available Supply</p>
              <p className="mt-1 font-mono text-sm font-semibold text-[#0F8A5F]">
                {data.summary.total_supply_kg.toLocaleString()} kg
              </p>
            </div>
            <div className="rounded-xl bg-slate-50 p-4">
              <p className="text-xs text-slate-500">Unmet Demand</p>
              <p className="mt-1 font-mono text-sm font-semibold text-rose-700">
                {data.summary.total_unmet_kg.toLocaleString()} kg
              </p>
            </div>
            <div className="rounded-xl bg-slate-50 p-4">
              <p className="text-xs text-slate-500">Fairness Index</p>
              <p className="mt-1 font-mono text-sm font-semibold text-[#0F2744]">
                {data.summary.latest_fairness_index}%
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
