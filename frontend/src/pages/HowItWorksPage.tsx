import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Bot, Cpu, Database, FileCheck2 } from 'lucide-react';

const STEPS = [
  {
    step: '01',
    icon: Database,
    title: 'Ingest Relief Centre & Inventory Data',
    desc: 'Field coordinators register relief centres, affected family counts, vulnerability weights, and verified warehouse food stocks.',
  },
  {
    step: '02',
    icon: Cpu,
    title: 'Partition & Optimize Ration Splits',
    desc: 'The mathematical engine models discrete ration-unit partitions and solves for equitable distribution using dynamic programming and OR-Tools.',
  },
  {
    step: '03',
    icon: FileCheck2,
    title: 'Stress-Test with Emergency Simulator',
    desc: 'Planners simulate supply shortages or sudden displacement surges to verify resilience before approving dispatch.',
  },
  {
    step: '04',
    icon: Bot,
    title: 'Explain & Audit with Gemini AI',
    desc: 'AI Decision Assistant summarizes why each centre received its exact share, making decisions transparent to communities and auditors.',
  },
];

export const HowItWorksPage: React.FC = () => {
  return (
    <div className="mx-auto max-w-5xl px-4 py-12 sm:px-6 lg:px-8">
      <div className="max-w-3xl">
        <p className="text-xs font-semibold uppercase tracking-wider text-[#0F8A5F]">
          Operational Workflow
        </p>
        <h1 className="mt-2 text-3xl font-bold tracking-tight text-[#0F2744]">
          How ANNA-SETU Works
        </h1>
        <p className="mt-3 text-base text-slate-600">
          A four-stage pipeline from raw field demand to verified, fair food dispatch.
        </p>
      </div>

      <div className="mt-10 space-y-5">
        {STEPS.map((item) => {
          const Icon = item.icon;
          return (
            <div
              key={item.step}
              className="card-surface flex flex-col gap-4 p-6 sm:flex-row sm:items-start"
            >
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[#0F2744] text-sm font-bold text-white">
                {item.step}
              </div>
              <div className="flex-1">
                <div className="flex items-center gap-2">
                  <Icon className="h-4 w-4 text-[#0F8A5F]" aria-hidden="true" />
                  <h2 className="text-lg font-semibold text-[#0F2744]">{item.title}</h2>
                </div>
                <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
                  {item.desc}
                </p>
              </div>
            </div>
          );
        })}
      </div>

      <div className="mt-10 flex flex-wrap gap-3">
        <Link to="/allocation-engine" className="btn-primary">
          Try the Allocation Engine <ArrowRight className="h-4 w-4" />
        </Link>
        <Link to="/mathematics" className="btn-secondary">
          Read Mathematical Foundation
        </Link>
      </div>
    </div>
  );
};
