import React, { Suspense, lazy } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Sigma } from 'lucide-react';

const MathLattice3D = lazy(() =>
  import('../components/three/MathLattice3D').then((m) => ({ default: m.MathLattice3D }))
);

export const MathFoundationPage: React.FC = () => {
  return (
    <div className="mx-auto max-w-5xl px-4 py-12 sm:px-6 lg:px-8">
      <div className="grid items-center gap-8 lg:grid-cols-12">
        <div className="lg:col-span-7">
          <p className="text-xs font-semibold uppercase tracking-wider text-[#0F8A5F]">
            Theoretical Core
          </p>
          <h1 className="mt-2 text-3xl font-bold tracking-tight text-[#0F2744]">
            Mathematical Intelligence
          </h1>
          <p className="mt-3 text-base text-slate-600">
            ANNA-SETU grounds discrete food-unit packaging in Srinivasa Ramanujan&apos;s
            partition theory while keeping equitable food allocation cleanly separated
            inside the optimization engine.
          </p>
        </div>
        <div className="lg:col-span-5">
          <Suspense
            fallback={
              <div className="flex h-[240px] items-center justify-center rounded-xl bg-[#0F2744] text-xs text-slate-300">
                Loading 3D Partition Lattice...
              </div>
            }
          >
            <MathLattice3D />
          </Suspense>
        </div>
      </div>

      <div className="mt-10 grid gap-6 md:grid-cols-2">
        <div className="card-surface p-6">
          <div className="flex items-center gap-2 text-[#0F8A5F]">
            <Sigma className="h-5 w-5" aria-hidden="true" />
            <h2 className="text-lg font-semibold text-[#0F2744]">
              Integer Partition Function p(n)
            </h2>
          </div>
          <p className="mt-3 text-sm leading-relaxed text-slate-600">
            Given <code>n</code> discrete food-ration units, <code>p(n)</code> counts
            the number of distinct ways to decompose those units into positive
            integer parts without regard to order. Dynamic programming computes{' '}
            <code>p(n)</code> exactly.
          </p>
          <div className="mt-4 rounded-lg bg-slate-50 p-3 font-mono text-xs text-[#0F2744]">
            p(5) = 7: [5], [4+1], [3+2], [3+1+1], [2+2+1], [2+1+1+1], [1+1+1+1+1]
          </div>
        </div>

        <div className="card-surface p-6">
          <h2 className="text-lg font-semibold text-[#0F2744]">
            Hardy–Ramanujan Asymptotic Formula
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-slate-600">
            For large supply pools <code>n</code>, Hardy and Ramanujan proved an
            asymptotic estimate (not an exact formula):
          </p>
          <div className="mt-4 rounded-lg bg-slate-50 p-3 font-mono text-xs text-[#0F2744]">
            p(n) ~ (1 / (4n * sqrt(3))) * exp(pi * sqrt(2n / 3))
          </div>
          <p className="mt-3 text-xs text-slate-500">
            ANNA-SETU uses 60-digit Decimal arithmetic to avoid IEEE-754 overflow for large n.
          </p>
        </div>

        <div className="card-surface p-6">
          <h2 className="text-lg font-semibold text-[#0F2744]">
            Ramanujan&apos;s Congruences
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-slate-600">
            Ramanujan discovered remarkable divisibility symmetries in{' '}
            <code>p(n)</code>:
          </p>
          <ul className="mt-3 space-y-1.5 font-mono text-xs text-[#0F2744]">
            <li>• p(5k + 4) ≡ 0 (mod 5)</li>
            <li>• p(7k + 5) ≡ 0 (mod 7)</li>
            <li>• p(11k + 6) ≡ 0 (mod 11)</li>
          </ul>
          <p className="mt-3 text-xs text-slate-500">
            Verified live in the Mathematical Lab to validate exact DP correctness.
          </p>
        </div>

        <div className="card-surface p-6">
          <h2 className="text-lg font-semibold text-[#0F2744]">
            Jain&apos;s Fairness Index &amp; Max-Min Equity
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-slate-600">
            To measure equity across <code>k</code> centres with satisfaction ratios{' '}
            <code>r_1, ..., r_k</code>, the Allocation Engine computes:
          </p>
          <div className="mt-4 rounded-lg bg-slate-50 p-3 font-mono text-xs text-[#0F2744]">
            J(r) = (sum(r_i))^2 / (k * sum(r_i^2)) ∈ [1/k, 1]
          </div>
          <p className="mt-3 text-xs text-slate-500">
            A score of 100% indicates perfectly proportional satisfaction across all
            communities.
          </p>
        </div>
      </div>

      <div className="mt-8">
        <Link to="/math-lab" className="btn-emerald">
          Open Interactive Mathematical Lab <ArrowRight className="h-4 w-4" />
        </Link>
      </div>
    </div>
  );
};
