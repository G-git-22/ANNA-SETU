import React, { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import { ArrowRight, Compass, Menu, X } from 'lucide-react';
import { BrandLogo } from '../components/BrandLogo';
import { useWalkthrough } from '../components/walkthrough/WalkthroughProvider';

const PUBLIC_NAV = [
  { to: '/', label: 'Home', end: true },
  { to: '/about', label: 'About' },
  { to: '/how-it-works', label: 'How It Works' },
  { to: '/mathematics', label: 'Mathematics' },
  { to: '/impact', label: 'Impact' },
];

export const PublicLayout: React.FC = () => {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [lifted, setLifted] = useState(false);
  const { hasTourForCurrentPage, startTour } = useWalkthrough();
  const { pathname } = useLocation();

  useEffect(() => {
    setMobileOpen(false);
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, [pathname]);

  useEffect(() => {
    const onScroll = () => setLifted(window.scrollY > 16);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  return (
    <div className="public-site flex min-h-screen flex-col bg-[var(--bg-main)] text-[var(--text-primary)]">
      <div className="bg-[#0C7A58] px-4 py-2 text-center text-[11px] font-semibold uppercase tracking-[0.14em] text-white">
        <Link to="/how-it-works" className="hover:underline">
          Equitable food distribution for relief teams. See how it works.
        </Link>
      </div>

      <header className={`public-header sticky top-0 z-40 transition-all duration-300 ${lifted ? 'px-3 pt-3 sm:px-5' : ''}`}>
        <div
          className={`mx-auto flex max-w-7xl items-center justify-between gap-4 bg-[var(--surface-primary)]/92 px-4 py-3 backdrop-blur transition-all duration-300 sm:px-6 ${
            lifted
              ? 'rounded-full border border-[var(--border-primary)] shadow-elevated lg:px-5'
              : 'border-b border-[var(--border-primary)] lg:px-8'
          }`}
        >
          <Link to="/" aria-label="ANNA-SETU Home">
            <BrandLogo />
          </Link>

          <nav className="hidden items-center gap-1 lg:flex" aria-label="Primary">
            {PUBLIC_NAV.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  `rounded-full px-3 py-2 text-sm font-medium transition-colors ${
                    isActive
                      ? 'bg-[var(--brand-soft)] text-[var(--brand-primary)]'
                      : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`
                }
              >
                {item.label}
              </NavLink>
            ))}
          </nav>

          <div className="hidden items-center gap-2 lg:flex">
            {hasTourForCurrentPage && (
              <button
                type="button"
                onClick={startTour}
                className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-2 text-xs font-medium text-[var(--text-secondary)] hover:bg-[#EEF3EE] dark:hover:bg-[#1D2C43]"
              >
                <Compass className="h-3.5 w-3.5 text-[var(--brand-primary)]" aria-hidden="true" />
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
            className="inline-flex items-center justify-center rounded-full border border-[var(--border-primary)] p-2 text-[var(--text-secondary)] hover:bg-[#EEF3EE] lg:hidden"
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileOpen}
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>

        {mobileOpen && (
          <div className="mx-auto mt-2 max-w-7xl rounded-3xl border border-[var(--border-primary)] bg-[var(--surface-primary)] px-4 py-4 shadow-elevated lg:hidden">
            <nav className="flex flex-col gap-1" aria-label="Mobile Primary">
              {PUBLIC_NAV.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  onClick={() => setMobileOpen(false)}
                  className={({ isActive }) =>
                    `rounded-full px-3 py-2.5 text-sm font-medium ${
                      isActive
                        ? 'bg-[var(--brand-soft)] text-[var(--brand-primary)]'
                        : 'text-[var(--text-secondary)] hover:bg-[#EEF3EE] dark:hover:bg-[#1D2C43]'
                    }`
                  }
                >
                  {item.label}
                </NavLink>
              ))}
              <div className="mt-3 flex flex-col gap-2 border-t border-[var(--divider-subtle)] pt-3">
                {hasTourForCurrentPage && (
                  <button
                    type="button"
                    onClick={() => {
                      setMobileOpen(false);
                      startTour();
                    }}
                    className="btn-secondary w-full"
                  >
                    <Compass className="h-4 w-4 text-[var(--brand-primary)]" /> Take a Walkthrough
                  </button>
                )}
                <Link to="/login" onClick={() => setMobileOpen(false)} className="btn-secondary w-full">
                  Sign In
                </Link>
                <Link to="/command-centre" onClick={() => setMobileOpen(false)} className="btn-primary w-full">
                  Open Command Centre
                </Link>
              </div>
            </nav>
          </div>
        )}
      </header>

      <main id="main-content" className="public-main flex-1">
        <Outlet />
      </main>

      <footer className="public-footer border-t border-[var(--border-primary)] bg-[var(--bg-main)] text-[var(--text-secondary)]">
        <div className="mx-auto grid max-w-7xl gap-10 px-4 py-14 sm:px-6 md:grid-cols-3 lg:px-8">
          <div>
            <BrandLogo />
            <p className="mt-4 max-w-xs text-sm leading-relaxed">
              Mathematical Intelligence for Equitable Humanitarian Food Distribution.
              Built by Team INFINOVA.
            </p>
          </div>
          <div>
            <h3 className="page-kicker">Platform</h3>
            <ul className="mt-4 space-y-2 text-sm">
              <li><Link to="/about" className="hover:text-[var(--text-primary)]">About ANNA-SETU</Link></li>
              <li><Link to="/how-it-works" className="hover:text-[var(--text-primary)]">How It Works</Link></li>
              <li><Link to="/mathematics" className="hover:text-[var(--text-primary)]">Mathematical Intelligence</Link></li>
              <li><Link to="/impact" className="hover:text-[var(--text-primary)]">Impact &amp; Use Cases</Link></li>
            </ul>
          </div>
          <div>
            <h3 className="page-kicker">Operations</h3>
            <ul className="mt-4 space-y-2 text-sm">
              <li><Link to="/command-centre" className="hover:text-[var(--text-primary)]">Command Centre</Link></li>
              <li><Link to="/math-lab" className="hover:text-[var(--text-primary)]">Mathematical Lab</Link></li>
              <li><Link to="/allocation-engine" className="hover:text-[var(--text-primary)]">Allocation Engine</Link></li>
              <li><Link to="/reports" className="hover:text-[var(--text-primary)]">Reports &amp; Exports</Link></li>
            </ul>
          </div>
        </div>
        <div className="border-t border-[var(--divider-subtle)] py-4 text-center text-xs text-[var(--text-muted)]">
          © {new Date().getFullYear()} ANNA-SETU · Team INFINOVA · Humanitarian Technology Platform
        </div>
      </footer>
    </div>
  );
};
