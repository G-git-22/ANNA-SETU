import React, { useEffect, useState } from 'react';
import { Plus } from 'lucide-react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { DevPlaceholderBanner } from '../components/DevPlaceholderBanner';
import { ErrorBanner, Modal } from '../components/Feedback';
import { fetchResourcesFromApi } from '../services/api';
import type { ResourceItem } from '../types';
import { DEV_RESOURCE_INVENTORY } from '../utils/devData';

export const ResourceInventoryPage: React.FC = () => {
  const [items, setItems] = useState<ResourceItem[]>(DEV_RESOURCE_INVENTORY);
  const [usingApi, setUsingApi] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);

  useEffect(() => {
    fetchResourcesFromApi().then((rows) => {
      if (rows) {
        setItems(rows);
        setUsingApi(true);
      }
    });
  }, []);

  const [itemName, setItemName] = useState('');
  const [category, setCategory] = useState<ResourceItem['category']>('Grains');
  const [qty, setQty] = useState('2500');
  const [warehouse, setWarehouse] = useState('Central Depot A');
  const [error, setError] = useState('');

  const handleAddStock = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const parsedQty = Number(qty);
    if (!itemName.trim()) {
      setError('Resource item name is required.');
      return;
    }
    if (!Number.isFinite(parsedQty) || parsedQty <= 0) {
      setError('Available quantity (kg) must be positive.');
      return;
    }

    const next: ResourceItem = {
      id: `res-${Date.now()}`,
      sku: `SKU-${items.length + 10}`,
      name: itemName.trim(),
      category,
      availableKg: Math.round(parsedQty),
      reservedKg: 0,
      warehouse: warehouse.trim() || 'Central Depot A',
      expiryWindowDays: 120,
    };
    setItems((prev) => [next, ...prev]);
    setItemName('');
    setModalOpen(false);
  };

  const chartData = items.map((i) => ({
    name: i.category,
    Available: i.availableKg,
    Reserved: i.reservedKg,
  }));

  return (
    <div className="space-y-6">
      {!usingApi && <DevPlaceholderBanner />}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-[#0F2744]">
            Warehouse Food Stocks
          </h2>
          <p className="text-xs text-slate-500">
            Track available vs. reserved humanitarian food reserves
          </p>
        </div>
        <button type="button" onClick={() => setModalOpen(true)} className="btn-primary">
          <Plus className="h-4 w-4" /> Add Stock Batch
        </button>
      </div>

      <div data-tour="ri-chart" className="card-surface p-5">
        <h3 className="text-sm font-semibold text-[#0F2744]">Stock Levels by Commodity</h3>
        <div className="mt-4 h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chartData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
              <XAxis dataKey="name" tick={{ fontSize: 12, fill: '#475569' }} />
              <YAxis tick={{ fontSize: 12, fill: '#475569' }} />
              <Tooltip />
              <Bar dataKey="Available" fill="#0F8A5F" radius={[4, 4, 0, 0]} />
              <Bar dataKey="Reserved" fill="#0F2744" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div data-tour="ri-table" className="card-surface overflow-hidden">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
            <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-4 py-3">Commodity</th>
                <th className="px-4 py-3">Category</th>
                <th className="px-4 py-3">Available</th>
                <th className="px-4 py-3">Reserved</th>
                <th className="px-4 py-3">Warehouse</th>
                <th className="px-4 py-3">Shelf Window</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 bg-white">
              {items.map((item) => (
                <tr key={item.id} className="hover:bg-slate-50/70">
                  <td className="px-4 py-3.5">
                    <p className="font-semibold text-[#0F2744]">{item.name}</p>
                    <p className="text-xs text-slate-500">{item.sku}</p>
                  </td>
                  <td className="px-4 py-3.5 text-slate-600">{item.category}</td>
                  <td className="px-4 py-3.5 font-semibold text-[#0F8A5F]">
                    <div>{item.availableKg.toLocaleString()} kg</div>
                    <div className="mt-1 h-1.5 w-24 overflow-hidden rounded-full bg-slate-200">
                      <div
                        className={`h-full rounded-full ${
                          item.availableKg < 3500 ? 'bg-[#F5A623]' : 'bg-[#10A878]'
                        }`}
                        style={{
                          width: `${Math.min(100, Math.round((item.availableKg / 20000) * 100))}%`,
                        }}
                      />
                    </div>
                  </td>
                  <td className="px-4 py-3.5 text-slate-600">
                    {item.reservedKg.toLocaleString()} kg
                  </td>
                  <td className="px-4 py-3.5 text-slate-600">{item.warehouse}</td>
                  <td className="px-4 py-3.5 text-slate-600">{item.expiryWindowDays} days</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <Modal open={modalOpen} title="Add Food Resource Batch" onClose={() => setModalOpen(false)}>
        <form onSubmit={handleAddStock} className="space-y-4">
          {error && <ErrorBanner message={error} />}
          <div>
            <label className="block text-xs font-semibold text-slate-700">Item Name</label>
            <input
              type="text"
              value={itemName}
              onChange={(e) => setItemName(e.target.value)}
              placeholder="e.g., Whole Wheat Flour"
              className="input-field mt-1"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700">Category</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as ResourceItem['category'])}
                className="input-field mt-1"
              >
                <option value="Grains">Grains</option>
                <option value="Pulses">Pulses</option>
                <option value="Oils">Oils</option>
                <option value="Emergency Kits">Emergency Kits</option>
                <option value="Infant Nutrition">Infant Nutrition</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700">
                Available (kg)
              </label>
              <input
                type="number"
                min={1}
                value={qty}
                onChange={(e) => setQty(e.target.value)}
                className="input-field mt-1"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700">Warehouse</label>
            <input
              type="text"
              value={warehouse}
              onChange={(e) => setWarehouse(e.target.value)}
              className="input-field mt-1"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setModalOpen(false)} className="btn-secondary">
              Cancel
            </button>
            <button type="submit" className="btn-emerald">
              Add Batch
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
