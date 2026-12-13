import React, { useMemo, useState } from 'react';
import { Sliders } from 'lucide-react';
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
import { DEV_RELIEF_CENTRES } from '../utils/devData';
import { computeFairAllocation } from '../utils/math';

export const EmergencySimulatorPage: React.FC = () => {
  const [supplyShockPct, setSupplyShockPct] = useState(-20);
  const [demandSurgePct, setDemandSurgePct] = useState(15);

  const baseSupply = 35000;
  const simulatedSupply = Math.max(0, Math.round(baseSupply * (1 + supplyShockPct / 100)));

  const comparison = useMemo(() => {
    const baseCentres = DEV_RELIEF_CENTRES.map((c) => ({
      id: c.id,
      name: c.name,
      families: c.affectedFamilies,
      priorityWeight: c.priorityWeight,
      demandKg: c.demandKg,
    }));

    const shockedCentres = baseCentres.map((c) => ({
      ...c,
      families: Math.round(c.families * (1 + demandSurgePct / 100)),
      demandKg: Math.round(c.demandKg * (1 + demandSurgePct / 100)),
    }));

    const baseline = computeFairAllocation(baseSupply, baseCentres, 'max-min');
    const simulated = computeFairAllocation(simulatedSupply, shockedCentres, 'max-min');

    const chartRows = baseline.items.map((b, idx) => ({
      centre: b.centreName.split(' ')[0],
      BaselinePct: b.satisfactionPercent,
      SimulatedPct: simulated.items[idx]?.satisfactionPercent ?? 0,
    }));

    return { baseline, simulated, chartRows };
  }, [simulatedSupply, demandSurgePct]);

  return (
    <div className="space-y-6">
      <div data-tour="es-controls" className="card-surface p-5 sm:p-6">
        <div className="flex items-center gap-2.5">
          <Sliders className="h-5 w-5 text-[#0F8A5F]" aria-hidden="true" />
          <div>
            <h2 className="text-base font-semibold text-[#0F2744]">
              Disaster Shock &amp; Surge Simulator
            </h2>
            <p className="text-xs text-slate-500">
              Stress-test equitable allocation under supply disruption or displacement surges
            </p>
          </div>
        </div>

        <div className="mt-6 grid gap-6 sm:grid-cols-2">
          <div>
            <div className="flex justify-between text-xs font-semibold text-slate-700">
              <span>Supply Change (%)</span>
              <span className="font-mono text-[#0F2744]">
                {supplyShockPct > 0 ? `+${supplyShockPct}%` : `${supplyShockPct}%`} (
                {simulatedSupply.toLocaleString()} kg)
              </span>
            </div>
            <input
              type="range"
              min={-60}
              max={40}
              step={5}
              value={supplyShockPct}
              onChange={(e) => setSupplyShockPct(Number(e.target.value))}
              className="mt-2 w-full accent-[#0F8A5F]"
              aria-label="Supply shock percentage"
            />
          </div>

          <div>
            <div className="flex justify-between text-xs font-semibold text-slate-700">
              <span>Demand Surge (%)</span>
              <span className="font-mono text-[#0F2744]">+{demandSurgePct}%</span>
            </div>
            <input
              type="range"
              min={0}
              max={80}
              step={5}
              value={demandSurgePct}
              onChange={(e) => setDemandSurgePct(Number(e.target.value))}
              className="mt-2 w-full accent-[#0F2744]"
              aria-label="Demand surge percentage"
            />
          </div>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div data-tour="es-comparison" className="card-surface p-5">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Baseline Fairness Index
          </p>
          <p className="mt-1.5 text-2xl font-bold text-[#0F2744]">
            {comparison.baseline.jainFairnessPercent}%
          </p>
        </div>
        <div data-tour="es-comparison" className="card-surface p-5">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Simulated Fairness Index
          </p>
          <p className="mt-1.5 text-2xl font-bold text-[#0F8A5F]">
            {comparison.simulated.jainFairnessPercent}%
          </p>
        </div>
      </div>

      <div data-tour="es-comparison" className="card-surface p-5">
        <h3 className="text-sm font-semibold text-[#0F2744]">
          Satisfaction Ratio (%): Baseline vs. Simulated Emergency
        </h3>
        <div className="mt-4 h-72 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={comparison.chartRows}>
              <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
              <XAxis dataKey="centre" tick={{ fontSize: 12, fill: '#475569' }} />
              <YAxis domain={[0, 100]} tick={{ fontSize: 12, fill: '#475569' }} />
              <Tooltip />
              <Legend wrapperStyle={{ fontSize: '12px' }} />
              <Bar dataKey="BaselinePct" name="Baseline (%)" fill="#0F2744" radius={[4, 4, 0, 0]} />
              <Bar dataKey="SimulatedPct" name="Simulated (%)" fill="#0F8A5F" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
};
