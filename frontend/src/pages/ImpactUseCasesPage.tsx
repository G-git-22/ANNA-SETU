import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, CloudRain, Mountain, Truck, Warehouse } from 'lucide-react';

const USE_CASES = [
  {
    icon: CloudRain,
    title: 'Monsoon Flood-Relief Coordination',
    desc: 'When river basins flood and cut off road corridors, ANNA-SETU prioritizes marooned camps with high vulnerable-population ratios while preserving baseline rations across all hubs.',
  },
  {
    icon: Warehouse,
    title: 'Municipal & Regional Food Banks',
    desc: 'Helps food banks split multi-category donations (grains, pulses, infant nutrition) across community kitchens with transparent fairness scores.',
  },
  {
    icon: Mountain,
    title: 'Remote & High-Altitude Outposts',
    desc: 'Combines priority weights with discrete packaging configuration counting (1 kg, 2 kg, 5 kg packs) for helicopter or mule-train dispatch.',
  },
  {
    icon: Truck,
    title: 'Emergency Shock Preparedness',
    desc: 'Allows disaster-response planners to simulate 30% supply disruptions or sudden displacement surges before committing convoy routes.',
  },
];

export const ImpactUseCasesPage: React.FC = () => {
  return (
    <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:px-8">
      <div className="max-w-3xl">
        <p className="text-xs font-semibold uppercase tracking-wider text-[#0F8A5F]">
          Real-World Applications
        </p>
        <h1 className="mt-2 text-3xl font-bold tracking-tight text-[#0F2744]">
          Where better decisions reach further.
        </h1>
        <p className="mt-3 text-base leading-relaxed text-slate-600">
          Designed for high-accountability relief operations where every kilogram of food
          must be allocated fairly, rapidly, and with an auditable rationale.
        </p>
      </div>

      <div className="mt-10 grid gap-6 sm:grid-cols-2">
        {USE_CASES.map((item) => {
          const Icon = item.icon;
          return (
            <div key={item.title} className="card-surface p-6 transition-shadow hover:shadow-elevated">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#0F2744] text-white">
                <Icon className="h-5 w-5 text-[#10B981]" aria-hidden="true" />
              </div>
              <h2 className="mt-4 text-lg font-semibold text-[#0F2744]">{item.title}</h2>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">{item.desc}</p>
            </div>
          );
        })}
      </div>

      <div className="mt-10 card-surface flex flex-wrap items-center justify-between gap-4 p-6">
        <div>
          <h3 className="text-base font-semibold text-[#0F2744]">
            Test a simulated flood-relief scenario
          </h3>
          <p className="text-sm text-slate-600">
            Explore the Emergency Simulator or run a step-by-step equitable allocation.
          </p>
        </div>
        <div className="flex flex-wrap gap-3">
          <Link to="/emergency-simulator" className="btn-emerald">
            Open Emergency Simulator <ArrowRight className="h-4 w-4" />
          </Link>
          <Link to="/allocation-engine" className="btn-secondary">
            Allocation Engine
          </Link>
        </div>
      </div>
    </div>
  );
};
