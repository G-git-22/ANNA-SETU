import React from 'react';
import { Link } from 'react-router-dom';
import { Compass, HeartHandshake, Shield, Users } from 'lucide-react';

export const AboutPage: React.FC = () => {
  return (
    <div className="mx-auto max-w-5xl px-4 py-12 sm:px-6 lg:px-8">
      <div className="max-w-3xl">
        <p className="text-xs font-semibold uppercase tracking-wider text-[#0F8A5F]">
          About ANNA-SETU
        </p>
        <h1 className="mt-2 text-3xl font-bold tracking-tight text-[#0F2744] dark:text-white">
          Human care. Mathematical clarity.
        </h1>
        <p className="mt-4 text-base leading-relaxed text-slate-600">
          In disaster-relief operations, food supplies rarely match immediate demand.
          Ad-hoc manual distribution often leaves remote or smaller camps
          under-served while over-allocating to accessible hubs. ANNA-SETU
          (&ldquo;Food Bridge&rdquo;), developed by Team INFINOVA, replaces guesswork
          with verifiable mathematical equity.
        </p>
      </div>

      <div className="mt-10 grid gap-6 sm:grid-cols-2">
        {[
          {
            icon: HeartHandshake,
            title: 'Humanitarian Mission',
            body: 'Designed for NGOs, municipal food banks, and state disaster response authorities coordinating multi-centre emergency rations.',
          },
          {
            icon: Compass,
            title: 'Principled Equity',
            body: 'Combines vulnerability weighting with Max-Min and Jain Fairness metrics so no community falls below critical survival thresholds.',
          },
          {
            icon: Shield,
            title: 'Auditability & Trust',
            body: 'Every allocation run records deterministic inputs, solver constraints, and plain-language AI explanations for donor accountability.',
          },
          {
            icon: Users,
            title: 'Team INFINOVA',
            body: 'Built as a production-grade full-stack platform uniting Python, FastAPI, MySQL 8, OR-Tools, React, TypeScript, and Gemini AI.',
          },
        ].map((card) => {
          const Icon = card.icon;
          return (
            <div key={card.title} className="card-surface p-6">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#0F8A5F]/10 text-[#0F8A5F]">
                <Icon className="h-5 w-5" aria-hidden="true" />
              </div>
              <h2 className="mt-4 text-lg font-semibold text-[#0F2744] dark:text-white">{card.title}</h2>
              <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300">{card.body}</p>
            </div>
          );
        })}
      </div>

      <div className="mt-10 card-surface flex flex-wrap items-center justify-between gap-4 p-6">
        <div>
          <h3 className="text-base font-semibold text-[#0F2744]">
            Ready to inspect the operational workspace?
          </h3>
          <p className="text-sm text-slate-600">
            Explore the Command Centre or run live partition computations in the Mathematical Lab.
          </p>
        </div>
        <div className="flex gap-3">
          <Link to="/command-centre" className="btn-primary">
            Command Centre
          </Link>
          <Link to="/math-lab" className="btn-secondary">
            Mathematical Lab
          </Link>
        </div>
      </div>
    </div>
  );
};
