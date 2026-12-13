import React, { useEffect, useState } from 'react';
import { Plus } from 'lucide-react';
import { DevPlaceholderBanner } from '../components/DevPlaceholderBanner';
import { EmptyState, ErrorBanner, Modal } from '../components/Feedback';
import { StatusBadge } from '../components/StatusBadge';
import { fetchDemandsFromApi } from '../services/api';
import type { FamilyDemand } from '../types';
import { DEV_FAMILY_DEMANDS } from '../utils/devData';

export const FamilyDemandsPage: React.FC = () => {
  const [demands, setDemands] = useState<FamilyDemand[]>(DEV_FAMILY_DEMANDS);
  const [usingApi, setUsingApi] = useState(false);
  const [urgencyFilter, setUrgencyFilter] = useState<'all' | 'high' | 'medium' | 'standard'>('all');
  const [modalOpen, setModalOpen] = useState(false);

  useEffect(() => {
    fetchDemandsFromApi().then((rows) => {
      if (rows) {
        setDemands(rows);
        setUsingApi(true);
      }
    });
  }, []);

  const [community, setCommunity] = useState('');
  const [centreName, setCentreName] = useState('Brahmaputra Basin Hub');
  const [families, setFamilies] = useState('120');
  const [vulnerable, setVulnerable] = useState('35');
  const [urgency, setUrgency] = useState<'high' | 'medium' | 'standard'>('high');
  const [error, setError] = useState('');

  const filtered = demands.filter(
    (d) => urgencyFilter === 'all' || d.urgencyLevel === urgencyFilter
  );

  const handleAddDemand = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const f = Number(families);
    const v = Number(vulnerable);

    if (!community.trim()) {
      setError('Community or ward name is required.');
      return;
    }
    if (!Number.isFinite(f) || f <= 0) {
      setError('Total families must be greater than zero.');
      return;
    }
    if (!Number.isFinite(v) || v < 0) {
      setError('Vulnerable members count cannot be negative.');
      return;
    }

    const next: FamilyDemand = {
      id: `fd-${Date.now()}`,
      centreCode: 'RC-FIELD',
      centreName,
      wardOrCommunity: community.trim(),
      totalFamilies: Math.round(f),
      vulnerableMembers: Math.round(v),
      dailyRationKg: Math.round(f * 25),
      urgencyLevel: urgency,
      lastVerified: 'Just now',
    };
    setDemands((prev) => [next, ...prev]);
    setCommunity('');
    setModalOpen(false);
  };

  return (
    <div className="space-y-6">
      {!usingApi && <DevPlaceholderBanner />}

      <div data-tour="fd-filters" className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          {(['all', 'high', 'medium', 'standard'] as const).map((level) => (
            <button
              key={level}
              type="button"
              onClick={() => setUrgencyFilter(level)}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold capitalize transition-colors ${
                urgencyFilter === level
                  ? 'bg-[#0F2744] text-white'
                  : 'bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-slate-50'
              }`}
            >
              {level}
            </button>
          ))}
        </div>

        <button type="button" onClick={() => setModalOpen(true)} className="btn-primary">
          <Plus className="h-4 w-4" /> Log Family Demand
        </button>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          title="No demand records match this filter"
          description="Switch urgency filter or log a new community demand assessment."
        />
      ) : (
        <div data-tour="fd-table" className="card-surface overflow-hidden">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
              <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-4 py-3">Community / Ward</th>
                  <th className="px-4 py-3">Relief Centre</th>
                  <th className="px-4 py-3">Families</th>
                  <th className="px-4 py-3">Vulnerable</th>
                  <th className="px-4 py-3">Required Ration</th>
                  <th className="px-4 py-3">Urgency</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white">
                {filtered.map((item) => (
                  <tr key={item.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3.5">
                      <p className="font-semibold text-[#0F2744]">{item.wardOrCommunity}</p>
                      <p className="text-xs text-slate-500">Verified {item.lastVerified}</p>
                    </td>
                    <td className="px-4 py-3.5 text-slate-600">{item.centreName}</td>
                    <td className="px-4 py-3.5 font-medium text-[#0F2744]">
                      {item.totalFamilies.toLocaleString()}
                    </td>
                    <td className="px-4 py-3.5 text-slate-600">
                      {item.vulnerableMembers.toLocaleString()}
                    </td>
                    <td className="px-4 py-3.5 text-slate-700">
                      {item.dailyRationKg.toLocaleString()} kg
                    </td>
                    <td className="px-4 py-3.5">
                      <StatusBadge status={item.urgencyLevel} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <Modal open={modalOpen} title="Log Community Family Demand" onClose={() => setModalOpen(false)}>
        <form onSubmit={handleAddDemand} className="space-y-4">
          {error && <ErrorBanner message={error} />}
          <div>
            <label className="block text-xs font-semibold text-slate-700">
              Community / Ward Name
            </label>
            <input
              type="text"
              value={community}
              onChange={(e) => setCommunity(e.target.value)}
              placeholder="e.g., Dhemaji Block 3"
              className="input-field mt-1"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700">Assigned Centre</label>
            <input
              type="text"
              value={centreName}
              onChange={(e) => setCentreName(e.target.value)}
              className="input-field mt-1"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700">Families</label>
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
                Vulnerable Individuals
              </label>
              <input
                type="number"
                min={0}
                value={vulnerable}
                onChange={(e) => setVulnerable(e.target.value)}
                className="input-field mt-1"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700">Urgency Level</label>
            <select
              value={urgency}
              onChange={(e) => setUrgency(e.target.value as 'high' | 'medium' | 'standard')}
              className="input-field mt-1"
            >
              <option value="high">High</option>
              <option value="medium">Medium</option>
              <option value="standard">Standard</option>
            </select>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setModalOpen(false)} className="btn-secondary">
              Cancel
            </button>
            <button type="submit" className="btn-emerald">
              Submit Demand
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
