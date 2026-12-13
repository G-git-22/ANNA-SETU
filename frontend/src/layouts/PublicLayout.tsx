import React, { useState } from 'react';
import { Link, NavLink, Outlet } from 'react-router-dom';
import { ArrowRight, Compass, Menu, X } from 'lucide-react';
import { BrandLogo } from '../components/BrandLogo';
import { useWalkthrough } from '../components/walkthrough/WalkthroughProvider';

const PUBLIC_NAV = [
  { to: '/', label: 'Home', end: true },
  { to: '/about', label: 'About' },
  { to: '/how-it-works', label: 'How It Works' },
  { to: '/mathematics', label: 'Mathematical Intelligence' },
  { to: '/impact', label: 'Impact & Use Cases' },
];

export const PublicLayout: React.FC = () => {
  const [mobileOpen, setMobileOpen] = useState(false);
  const { hasTourForCurrentPage, startTour } = useWalkthrough();

  return (
    <div className="flex min-h-screen flex-col bg-[#F7F9FC] text-[#17243A] dark:bg-[#0D1422] dark:text-[#F1F5F9]">
      <header className="sticky top-0 z-40 border-b border-[#DFE5EC] bg-white/95 backdrop-blur dark:border-[#304158] dark:bg-[#111C2E]/95">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3.5 sm:px-6 lg:px-8">
          <Link to="/" aria-label="ANNA-SETU Home">
            <BrandLogo />
          </Link>

          <nav className="hidden items-center gap-5 lg:flex" aria-label="Primary">
            {PUBLIC_NAV.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  `text-sm font-medium transition-colors ${
                    isActive
                      ? 'text-[#087F5B] dark:text-[#42C99A]'
                      : 'text-[#526176] hover:text-[#17243A] dark:text-[#C0CBD9] dark:hover:text-[#F1F5F9]'
                  }`
                }
              >
                {item.label}
              </NavLink>
            ))}
          </nav>

          <div className="hidden items-center gap-2.5 lg:flex">
            {hasTourForCurrentPage && (
              <button
                type="button"
                onClick={startTour}
                className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-2 text-xs font-medium text-slate-600 hover:bg-slate-100 hover:text-[#0F2744]"
              >
                <Compass className="h-3.5 w-3.5 text-[#0F8A5F]" aria-hidden="true" />
                Walkthrough
              </button>
            )}
            <Link to="/login" className="btn-secondary px-3.5 py-2 text-xs">
              Sign In
            </Link>
            <Link to="/command-centre" className="btn-primary px-3.5 py-2 text-xs">
              Command Centre
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            className="inline-flex items-center justify-center rounded-lg p-2 text-slate-600 hover:bg-slate-100 lg:hidden"
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileOpen}
          >
            {mobileOpen ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
          </button>
        </div>

        {mobileOpen && (
          <div className="border-t border-slate-200 bg-white px-4 py-4 lg:hidden">
            <nav className="flex flex-col gap-2" aria-label="Mobile Primary">
              {PUBLIC_NAV.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  onClick={() => setMobileOpen(false)}
                  className={({ isActive }) =>
                    `rounded-lg px-3 py-2.5 text-sm font-medium ${
                      isActive
                        ? 'bg-[#0F8A5F]/10 text-[#0F8A5F]'
                        : 'text-slate-700 hover:bg-slate-50'
                    }`
                  }
                >
                  {item.label}
                </NavLink>
              ))}
              <div className="mt-3 flex flex-col gap-2 border-t border-slate-100 pt-3">
                {hasTourForCurrentPage && (
                  <button
                    type="button"
                    onClick={() => {
                      setMobileOpen(false);
                      startTour();
                    }}
                    className="btn-secondary w-full"
                  >
                    <Compass className="h-4 w-4 text-[#0F8A5F]" /> Take a Walkthrough
                  </button>
                )}
                <Link
                  to="/login"
                  onClick={() => setMobileOpen(false)}
                  className="btn-secondary w-full"
                >
                  Sign In
                </Link>
                <Link
                  to="/command-centre"
                  onClick={() => setMobileOpen(false)}
                  className="btn-primary w-full"
                >
                  Open Command Centre
                </Link>
              </div>
            </nav>
          </div>
        )}
      </header>

      <main className="flex-1">
        <Outlet />
      </main>

      <footer className="border-t border-slate-200 bg-[#0F2744] text-slate-300">
        <div className="mx-auto grid max-w-7xl gap-8 px-4 py-10 sm:px-6 md:grid-cols-3 lg:px-8">
          <div>
            <BrandLogo darkText={false} />
            <p className="mt-3 max-w-xs text-xs leading-relaxed text-slate-300">
              Mathematical Intelligence for Equitable Humanitarian Food Distribution.
              Built by Team INFINOVA.
            </p>
          </div>
          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-white">
              Platform
            </h3>
            <ul className="mt-3 space-y-2 text-xs">
              <li>
                <Link to="/about" className="hover:text-white">
                  About ANNA-SETU
                </Link>
              </li>
              <li>
                <Link to="/how-it-works" className="hover:text-white">
                  How It Works
                </Link>
              </li>
              <li>
                <Link to="/mathematics" className="hover:text-white">
                  Mathematical Intelligence
                </Link>
              </li>
              <li>
                <Link to="/impact" className="hover:text-white">
                  Impact &amp; Use Cases
                </Link>
              </li>
            </ul>
          </div>
          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-white">
              Operations &amp; Tools
            </h3>
            <ul className="mt-3 space-y-2 text-xs">
              <li>
                <Link to="/command-centre" className="hover:text-white">
                  Command Centre
                </Link>
              </li>
              <li>
                <Link to="/math-lab" className="hover:text-white">
                  Mathematical Lab
                </Link>
              </li>
              <li>
                <Link to="/allocation-engine" className="hover:text-white">
                  Allocation Engine
                </Link>
              </li>
              <li>
                <Link to="/reports" className="hover:text-white">
                  Reports &amp; Exports
                </Link>
              </li>
            </ul>
          </div>
        </div>
        <div className="border-t border-white/10 py-4 text-center text-xs text-slate-400">
          © {new Date().getFullYear()} ANNA-SETU · Team INFINOVA · Humanitarian Technology Platform
        </div>
      </footer>
    </div>
  );
};
