import React, { useEffect, useState } from 'react';
import { ChevronDown, Plus, Search, Trash2 } from 'lucide-react';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { DevPlaceholderBanner } from '../components/DevPlaceholderBanner';
import { EmptyState, ErrorBanner, Modal } from '../components/Feedback';
import { StatusBadge } from '../components/StatusBadge';
import { useToast } from '../components/ToastProvider';
import { createCentreInApi, fetchCentresFromApi } from '../services/api';
import type { CentreStatus, ReliefCentre } from '../types';
import { DEV_RELIEF_CENTRES } from '../utils/devData';

export const ReliefCentresPage: React.FC = () => {
  const { showToast } = useToast();
  const [centres, setCentres] = useState<ReliefCentre[]>(DEV_RELIEF_CENTRES);
  const [usingApi, setUsingApi] = useState(false);
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | CentreStatus>('all');
  const [modalOpen, setModalOpen] = useState(false);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [archiveTarget, setArchiveTarget] = useState<ReliefCentre | null>(null);

  useEffect(() => {
    fetchCentresFromApi().then((rows) => {
      if (rows) {
        setCentres(rows);
        setUsingApi(true);
      }
    });
  }, []);

  const [name, setName] = useState('');
  const [region, setRegion] = useState('');
  const [families, setFamilies] = useState('150');
  const [weight, setWeight] = useState('1.1');
  const [formError, setFormError] = useState('');

  const filtered = centres.filter((c) => {
    const matchesQuery =
      c.name.toLowerCase().includes(query.toLowerCase()) ||
      c.code.toLowerCase().includes(query.toLowerCase()) ||
      c.region.toLowerCase().includes(query.toLowerCase());
    const matchesStatus = statusFilter === 'all' || c.status === statusFilter;
    return matchesQuery && matchesStatus;
  });

  const handleAddCentre = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    const parsedFamilies = Number(families);
    const parsedWeight = Number(weight);

    if (!name.trim() || !region.trim()) {
      setFormError('Centre name and region are required.');
      return;
    }
    if (!Number.isFinite(parsedFamilies) || parsedFamilies <= 0) {
      setFormError('Affected families must be a positive number.');
      return;
    }
    if (!Number.isFinite(parsedWeight) || parsedWeight < 0.5 || parsedWeight > 3) {
      setFormError('Priority weight must be between 0.5 and 3.0.');
      return;
    }

    const code = `RC-NEW-0${centres.length + 1}`;
    if (usingApi) {
      const res = await createCentreInApi({
        code,
        name: name.trim(),
        region: region.trim(),
        affected_families: Math.round(parsedFamilies),
        priority_weight: Number(parsedWeight.toFixed(2)),
      });
      if (!res.ok) {
        setFormError(res.error || 'Failed to save relief centre.');
        return;
      }
      const refreshed = await fetchCentresFromApi();
      if (refreshed) setCentres(refreshed);
    } else {
      const next: ReliefCentre = {
        id: `rc-${Date.now()}`,
        code,
        name: name.trim(),
        region: region.trim(),
        affectedFamilies: Math.round(parsedFamilies),
        priorityWeight: Number(parsedWeight.toFixed(2)),
        allocatedKg: 0,
        demandKg: Math.round(parsedFamilies * 25),
        status: 'active',
        coordinator: 'Assigned Coordinator',
      };
      setCentres((prev) => [next, ...prev]);
    }
    setName('');
    setRegion('');
    setModalOpen(false);
  };

  return (
    <div className="space-y-6">
      {!usingApi && <DevPlaceholderBanner />}

      <div data-tour="rc-controls" className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-1 flex-col gap-3 sm:flex-row">
          <div className="relative flex-1 max-w-md">
            <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-slate-400" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search by centre, code, or region..."
              className="input-field pl-9"
            />
          </div>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'all' | CentreStatus)}
            className="input-field sm:w-44"
            aria-label="Filter by status"
          >
            <option value="all">All Statuses</option>
            <option value="critical">Critical</option>
            <option value="active">Active</option>
            <option value="standby">Standby</option>
          </select>
        </div>
        <button type="button" onClick={() => setModalOpen(true)} className="btn-primary">
          <Plus className="h-4 w-4" /> Add Relief Centre
        </button>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          title="No matching relief centres"
          description="Try clearing your search filter or register a new relief centre."
          action={
            <button
              type="button"
              onClick={() => {
                setQuery('');
                setStatusFilter('all');
              }}
              className="btn-secondary"
            >
              Reset Filters
            </button>
          }
        />
      ) : (
        <div data-tour="rc-table" className="card-surface overflow-hidden">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
              <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-4 py-3">Centre</th>
                  <th className="px-4 py-3">Region</th>
                  <th className="px-4 py-3">Families</th>
                  <th className="px-4 py-3">Weight</th>
                  <th className="px-4 py-3">Allocated / Demand</th>
                  <th className="px-4 py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white dark:divide-slate-800 dark:bg-[#17243A]">
                {filtered.map((centre) => {
                  const isExpanded = expandedId === centre.id;
                  return (
                    <React.Fragment key={centre.id}>
                      <tr className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                        <td className="px-4 py-3.5">
                          <button
                            type="button"
                            onClick={() => setExpandedId(isExpanded ? null : centre.id)}
                            className="flex items-center gap-2 text-left"
                          >
                            <ChevronDown
                              className={`h-4 w-4 text-slate-400 transition-transform ${
                                isExpanded ? 'rotate-180' : ''
                              }`}
                            />
                            <div>
                              <p className="font-semibold text-[#0F2744] dark:text-white">{centre.name}</p>
                              <p className="text-xs text-slate-500">{centre.code}</p>
                            </div>
                          </button>
                        </td>
                        <td className="px-4 py-3.5 text-slate-600 dark:text-slate-300">{centre.region}</td>
                        <td className="px-4 py-3.5 font-medium text-[#0F2744] dark:text-white">
                          {centre.affectedFamilies.toLocaleString()}
                        </td>
                        <td className="px-4 py-3.5 text-slate-600 dark:text-slate-300">{centre.priorityWeight}x</td>
                        <td className="px-4 py-3.5 text-slate-700 dark:text-slate-300">
                          {centre.allocatedKg.toLocaleString()} / {centre.demandKg.toLocaleString()} kg
                        </td>
                        <td className="px-4 py-3.5">
                          <div className="flex items-center gap-2">
                            <StatusBadge status={centre.status} />
                            <button
                              type="button"
                              onClick={() => setArchiveTarget(centre)}
                              aria-label={`Archive ${centre.name}`}
                              className="rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-[#E05252]"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                      {isExpanded && (
                        <tr className="bg-slate-50/70 dark:bg-[#101B2D]">
                          <td colSpan={6} className="px-6 py-3 text-xs text-slate-600 dark:text-slate-300">
                            <div className="flex flex-wrap gap-6">
                              <span>
                                <strong>Coordinator:</strong> {centre.coordinator}
                              </span>
                              <span>
                                <strong>Unmet Gap:</strong>{' '}
                                {Math.max(0, centre.demandKg - centre.allocatedKg).toLocaleString()} kg
                              </span>
                              <span>
                                <strong>Priority Factor:</strong> {centre.priorityWeight}x
                              </span>
                            </div>
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <Modal open={modalOpen} title="Register Relief Centre" onClose={() => setModalOpen(false)}>
        <form onSubmit={handleAddCentre} className="space-y-4">
          {formError && <ErrorBanner message={formError} />}
          <div>
            <label className="block text-xs font-semibold text-slate-700">Centre Name</label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g., Mahanadi Flood Hub"
              className="input-field mt-1"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700">Region</label>
            <input
              type="text"
              value={region}
              onChange={(e) => setRegion(e.target.value)}
              placeholder="e.g., Odisha Coastal"
              className="input-field mt-1"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700">
                Affected Families
              </label>
              <input
                type="number"
                min={1}
                value={families}
                onChange={(e) => setFamilies(e.target.value)}
                className="input-field mt-1"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700">
                Priority Weight
              </label>
              <input
                type="number"
                step="0.1"
                min={0.5}
                max={3}
                value={weight}
                onChange={(e) => setWeight(e.target.value)}
                className="input-field mt-1"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setModalOpen(false)} className="btn-secondary">
              Cancel
            </button>
            <button type="submit" className="btn-emerald">
              Save Centre
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(archiveTarget)}
        title="Archive Relief Centre?"
        message={`Are you sure you want to remove ${archiveTarget?.name ?? ''} from the active distribution roster?`}
        confirmLabel="Archive Centre"
        onCancel={() => setArchiveTarget(null)}
        onConfirm={() => {
          if (archiveTarget) {
            setCentres((prev) => prev.filter((c) => c.id !== archiveTarget.id));
            showToast(`Archived ${archiveTarget.name}.`, 'warning');
          }
          setArchiveTarget(null);
        }}
      />
    </div>
  );
};
