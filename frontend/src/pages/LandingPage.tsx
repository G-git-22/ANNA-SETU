import React, { Suspense, lazy, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  BarChart3,
  Bot,
  Calculator,
  CheckCircle2,
  Compass,
  Cpu,
  ShieldCheck,
} from 'lucide-react';
import { OpeningHeroSlideshow } from '../components/OpeningHeroSlideshow';
import { useWalkthrough } from '../components/walkthrough/WalkthroughProvider';
import { exactPartitionCount, generateSamplePartitions } from '../utils/math';

const HeroGlobe3D = lazy(() =>
  import('../components/three/HeroGlobe3D').then((m) => ({ default: m.HeroGlobe3D }))
);

export const LandingPage: React.FC = () => {
  const { startTour } = useWalkthrough();
  const [demoN, setDemoN] = useState(6);
  const demoCount = exactPartitionCount(demoN).toString();
  const demoParts = generateSamplePartitions(demoN, 6);

  return (
    <div className="mesh-ivory-bg">
      {/* 0. Opening Editorial Humanitarian Slides (Problem & Solution) */}
      <OpeningHeroSlideshow />

      {/* 1 & 2. Immersive 3D Hero Section */}
      <section
        id="anna-setu-platform"
        className="subtle-grid-pattern border-b border-slate-200/80 bg-white/80 dark:border-slate-800 dark:bg-[#101B2D]"
      >
        <div className="mx-auto grid max-w-7xl items-center gap-10 px-4 py-12 sm:px-6 md:py-16 lg:grid-cols-12 lg:px-8">
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45 }}
            className="lg:col-span-6"
          >
            <span className="inline-flex items-center gap-2 rounded-full bg-[#DDF5EA] px-3.5 py-1 text-xs font-semibold text-[#101B2D]">
              Team INFINOVA · Humanitarian Decision-Support
            </span>
            <h1 className="fluid-hero-title animated-gradient-text mt-4 font-bold tracking-tight">
              Mathematical Intelligence for Equitable Humanitarian Food Distribution.
            </h1>
            <p className="mt-4 max-w-2xl text-base leading-relaxed text-slate-600 dark:text-slate-300">
              During disasters, food reserves rarely match immediate demand. ANNA-SETU
              equips relief coordinators with discrete partition modeling, constrained
              fairness optimization, and transparent AI explanations—so no vulnerable
              community is left behind.
            </p>
            <div data-tour="landing-cta" className="mt-7 flex flex-wrap gap-3">
              <Link to="/command-centre" className="btn-primary px-5 py-3">
                Explore ANNA-SETU
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
              <button
                type="button"
                onClick={startTour}
                className="btn-secondary px-5 py-3"
              >
                <Compass className="h-4 w-4 text-[#10A878]" aria-hidden="true" />
                Take a Walkthrough
              </button>
            </div>
          </motion.div>

          <div data-tour="landing-hero" className="lg:col-span-6">
            <Suspense
              fallback={
                <div className="flex h-[320px] items-center justify-center rounded-2xl bg-[#0F2744] text-xs text-slate-300 sm:h-[360px]">
                  Loading 3D Humanitarian Network...
                </div>
              }
            >
              <HeroGlobe3D />
            </Suspense>
          </div>
        </div>
      </section>

      {/* 6. Real-World Problem & 7. How ANNA-SETU Works */}
      <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="grid gap-8 lg:grid-cols-12">
          <div className="lg:col-span-5">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#0F8A5F]">
              The Challenge
            </p>
            <h2 className="mt-2 text-2xl font-bold tracking-tight text-[#0F2744]">
              Why Manual Food Allocation Fails Under Scarcity
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-slate-600">
              In acute emergencies, ad-hoc spreadsheet splits often over-supply easily
              accessible depots while leaving remote or high-vulnerability camps below
              minimum daily nutrition thresholds.
            </p>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:col-span-7">
            {[
              {
                title: '1. Verified Demand & Stock',
                body: 'Register relief centres, vulnerable family counts, and warehouse reserves with strict non-negative stock controls.',
              },
              {
                title: '2. Equitable Optimization',
                body: 'Compare Equal, Proportional, and Max-Min Fair strategies with Jain’s Fairness Index.',
              },
              {
                title: '3. Partition & Packaging Math',
                body: 'Model discrete ration packaging configurations and verify Ramanujan partition properties.',
              },
              {
                title: '4. Explainable Decisions',
                body: 'Gemini AI explains allocation outcomes strictly from verified backend records.',
              },
            ].map((step) => (
              <div key={step.title} className="card-surface p-5">
                <h3 className="text-sm font-semibold text-[#0F2744]">{step.title}</h3>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-600">{step.body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 8. Mathematical Intelligence & 9. Allocation Engine */}
      <section
        data-tour="landing-math"
        className="border-y border-slate-200/80 bg-white py-14"
      >
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl">
            <h2 className="text-2xl font-bold tracking-tight text-[#0F2744]">
              Core Intelligence Modules
            </h2>
            <p className="mt-2 text-sm text-slate-600">
              Cleanly separated mathematical analysis, equitable optimization, and
              humanitarian decision reporting.
            </p>
          </div>

          <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {[
              {
                icon: Calculator,
                title: 'Mathematical Lab',
                desc: 'Exact p(n) DP, Hardy–Ramanujan asymptotics, congruences, and packaging configuration counts.',
                to: '/math-lab',
              },
              {
                icon: Cpu,
                title: 'Allocation Engine',
                desc: '6-step guided solver balancing scarce stocks across centres with fairness metrics.',
                to: '/allocation-engine',
              },
              {
                icon: ShieldCheck,
                title: 'Emergency Simulator',
                desc: 'Stress-test supply drops and demand surges before committing convoy dispatches.',
                to: '/emergency-simulator',
              },
              {
                icon: BarChart3,
                title: 'Analytics & AI',
                desc: 'Multi-angle Recharts analytics, downloadable audit reports, and Gemini explanations.',
                to: '/impact-analytics',
              },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <Link
                  key={item.title}
                  to={item.to}
                  className="card-surface group flex flex-col justify-between p-6 transition-all hover:-translate-y-0.5 hover:shadow-elevated"
                >
                  <div>
                    <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#0F2744] text-white">
                      <Icon className="h-5 w-5 text-[#10B981]" aria-hidden="true" />
                    </div>
                    <h3 className="mt-4 text-base font-semibold text-[#0F2744]">
                      {item.title}
                    </h3>
                    <p className="mt-2 text-xs leading-relaxed text-slate-600">
                      {item.desc}
                    </p>
                  </div>
                  <span className="mt-4 inline-flex items-center gap-1 text-xs font-semibold text-[#0F8A5F] transition-all group-hover:gap-2">
                    Open module <ArrowRight className="h-3.5 w-3.5" />
                  </span>
                </Link>
              );
            })}
          </div>
        </div>
      </section>

      {/* 10. Interactive Integer Partition Mini-Demo */}
      <section className="mx-auto max-w-7xl px-4 pb-4 sm:px-6 lg:px-8">
        <div className="card-surface p-6 sm:p-8">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-[#10A878]">
                Live Combinatorial Preview
              </p>
              <h2 className="mt-1 text-xl font-bold text-[#101B2D] dark:text-white">
                Interactive Integer Partition Explorer
              </h2>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Slide n to compute exact p(n) via dynamic programming in real time.
              </p>
            </div>
            <div className="flex items-center gap-3">
              <input
                type="range"
                min={2}
                max={14}
                value={demoN}
                onChange={(e) => setDemoN(Number(e.target.value))}
                aria-label="Interactive partition demo value n"
                className="w-36 accent-[#10A878]"
              />
              <span className="rounded-lg bg-[#101B2D] px-3 py-1.5 font-mono text-xs font-bold text-white">
                n = {demoN} → p({demoN}) = {demoCount}
              </span>
            </div>
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            {demoParts.map((p, idx) => (
              <span
                key={`${idx}-${p.join('-')}`}
                className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 font-mono text-xs text-[#101B2D] dark:border-slate-700 dark:bg-[#101B2D] dark:text-slate-200"
              >
                {p.join(' + ')}
              </span>
            ))}
          </div>
        </div>
      </section>

      {/* 11. Humanitarian Applications Preview */}
      <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="card-surface flex flex-col items-start justify-between gap-6 p-6 sm:flex-row sm:items-center sm:p-8">
          <div className="max-w-2xl">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#0F8A5F]">
              <Bot className="h-4 w-4" /> Transparent Humanitarian Operations
            </div>
            <h2 className="mt-2 text-xl font-bold text-[#0F2744]">
              Ready for Flood Relief, Food Banks, and Disaster Response
            </h2>
            <ul className="mt-3 grid gap-2 text-xs text-slate-600 sm:grid-cols-2">
              <li className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-[#0F8A5F]" /> Role-based access &amp; audit trails
              </li>
              <li className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-[#0F8A5F]" /> Guided walkthrough on every screen
              </li>
            </ul>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link to="/impact" className="btn-secondary">
              View Use Cases
            </Link>
            <Link to="/command-centre" className="btn-emerald">
              Launch Command Centre
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
};
