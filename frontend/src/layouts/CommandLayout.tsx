import React, { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import {
  Activity,
  BarChart3,
  Bell,
  Bot,
  Boxes,
  Building2,
  Calculator,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Compass,
  Cpu,
  FileText,
  Home,
  LayoutDashboard,
  Menu,
  Moon,
  Search,
  Settings,
  Sliders,
  Star,
  Sun,
  Users,
  X,
} from 'lucide-react';
import { BrandLogo } from '../components/BrandLogo';
import { CommandPalette } from '../components/CommandPalette';
import { GlobalAiCopilotDrawer } from '../components/GlobalAiCopilotDrawer';
import { usePreferences } from '../components/PreferencesProvider';
import { useWalkthrough } from '../components/walkthrough/WalkthroughProvider';

interface NavSection {
  title: string;
  items: Array<{
    to: string;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }>;
}

const NAV_SECTIONS: NavSection[] = [
  {
    title: 'Operations',
    items: [
      { to: '/command-centre', label: 'Command Centre', icon: LayoutDashboard },
      { to: '/relief-pulse', label: 'Relief Pulse', icon: Activity },
      { to: '/relief-centres', label: 'Relief Centres', icon: Building2 },
      { to: '/family-demands', label: 'Family Demands', icon: Users },
      { to: '/resource-inventory', label: 'Resource Inventory', icon: Boxes },
    ],
  },
  {
    title: 'Mathematical Core',
    items: [
      { to: '/math-lab', label: 'Mathematical Lab', icon: Calculator },
      { to: '/allocation-engine', label: 'Allocation Engine', icon: Cpu },
      { to: '/emergency-simulator', label: 'Emergency Simulator', icon: Sliders },
    ],
  },
  {
    title: 'Analytics & AI',
    items: [
      { to: '/impact-analytics', label: 'Impact Analytics', icon: BarChart3 },
      { to: '/ai-assistant', label: 'AI Decision Assistant', icon: Bot },
      { to: '/reports', label: 'Reports', icon: FileText },
      { to: '/settings', label: 'Settings & Admin', icon: Settings },
    ],
  },
];

const PAGE_META: Record<string, { title: string; subtitle: string }> = {
  '/command-centre': {
    title: 'Command Centre',
    subtitle: 'Live operational overview, equity metrics, and quick actions',
  },
  '/relief-pulse': {
    title: 'Relief Pulse',
    subtitle: 'Live humanitarian redistribution intelligence & approved transfers',
  },
  '/relief-centres': {
    title: 'Relief Centres',
    subtitle: 'Manage distribution hubs, priority weights, and shortage alerts',
  },
  '/family-demands': {
    title: 'Family Demands',
    subtitle: 'Track affected households, vulnerable members, and daily ration needs',
  },
  '/resource-inventory': {
    title: 'Resource Inventory',
    subtitle: 'Monitor food reserves, reserved stock, and shelf-life windows',
  },
  '/math-lab': {
    title: 'Mathematical Lab',
    subtitle: 'Explore integer partitions, Hardy–Ramanujan estimates, and congruences',
  },
  '/allocation-engine': {
    title: 'Allocation Engine',
    subtitle: 'Step-by-step equitable food distribution solver',
  },
  '/emergency-simulator': {
    title: 'Emergency Simulator',
    subtitle: 'Test supply shocks and demand surges before dispatch',
  },
  '/impact-analytics': {
    title: 'Impact Analytics',
    subtitle: 'Fairness comparisons, vulnerability coverage, and historical trends',
  },
  '/ai-assistant': {
    title: 'AI Decision Assistant',
    subtitle: 'Verified backend explanations powered by Google Gemini',
  },
  '/reports': {
    title: 'Reports & Audit Exports',
    subtitle: 'Generate downloadable Markdown and JSON allocation reports',
  },
  '/settings': {
    title: 'Settings & Administration',
    subtitle: 'Theme, accessibility preferences, and API diagnostics',
  },
};

export const CommandLayout: React.FC = () => {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(
    () => localStorage.getItem('anna_setu_sidebar_collapsed') === 'true'
  );
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({
    Operations: true,
    'Mathematical Core': true,
    'Analytics & AI': true,
  });
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [copilotOpen, setCopilotOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [notifications, setNotifications] = useState([
    { id: 'n1', text: 'Brahmaputra Basin Hub flagged as critical shortage.', time: 'Just now' },
    { id: 'n2', text: 'Kosi River Relief Camp demand verified.', time: '25m ago' },
  ]);
  const [favorites, setFavorites] = useState<string[]>(() => {
    try {
      return JSON.parse(localStorage.getItem('anna_setu_favorites') || '[]');
    } catch {
      return [];
    }
  });
  const [recentPaths, setRecentPaths] = useState<string[]>([]);

  const location = useLocation();
  const { resolvedTheme, setTheme } = usePreferences();
  const { hasTourForCurrentPage, startTour } = useWalkthrough();
  const meta = PAGE_META[location.pathname] ?? {
    title: 'Operations Workspace',
    subtitle: 'Equitable Humanitarian Food Distribution',
  };

  useEffect(() => {
    localStorage.setItem('anna_setu_sidebar_collapsed', String(collapsed));
  }, [collapsed]);

  useEffect(() => {
    setRecentPaths((prev) => [location.pathname, ...prev.filter((p) => p !== location.pathname)].slice(0, 4));
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, [location.pathname]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setPaletteOpen((v) => !v);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const toggleFavorite = (path: string) => {
    setFavorites((prev) => {
      const next = prev.includes(path) ? prev.filter((p) => p !== path) : [...prev, path];
      localStorage.setItem('anna_setu_favorites', JSON.stringify(next));
      return next;
    });
  };

  const isFav = favorites.includes(location.pathname);

  const SidebarContent = (isMobileDrawer: boolean) => {
    const compact = collapsed && !isMobileDrawer;
    return (
      <div className="workspace-sidebar flex h-full flex-col bg-[var(--sidebar)] text-slate-200">
        <div className="flex items-center justify-between border-b border-white/10 px-4 py-4">
          <Link to="/" onClick={() => setSidebarOpen(false)}>
            <BrandLogo compact={compact} darkText={false} />
          </Link>
          {isMobileDrawer ? (
            <button
              type="button"
              onClick={() => setSidebarOpen(false)}
              className="rounded-lg p-1.5 text-slate-300 hover:bg-white/10"
              aria-label="Close sidebar"
            >
              <X className="h-5 w-5" />
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setCollapsed((c) => !c)}
              className="hidden rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-white lg:inline-flex"
              aria-label={compact ? 'Expand sidebar' : 'Collapse sidebar'}
            >
              {compact ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
            </button>
          )}
        </div>

        <nav className="flex-1 space-y-5 overflow-y-auto px-3 py-4" aria-label="Workspace">
          {!compact && favorites.length > 0 && (
            <div>
              <p className="px-3 text-[10px] font-semibold uppercase tracking-wider text-amber-300/90">
                Favourites
              </p>
              <ul className="mt-1.5 space-y-1">
                {favorites.map((favPath) => (
                  <li key={favPath}>
                    <Link
                      to={favPath}
                      onClick={() => setSidebarOpen(false)}
                      className="flex items-center gap-2 rounded-lg px-3 py-1.5 text-xs font-medium text-slate-300 hover:bg-white/10 hover:text-white"
                    >
                      <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                      <span className="truncate">{PAGE_META[favPath]?.title ?? favPath}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {NAV_SECTIONS.map((section) => {
            const expanded = openGroups[section.title] ?? true;
            return (
              <div key={section.title}>
                {!compact && (
                  <button
                    type="button"
                    onClick={() =>
                      setOpenGroups((g) => ({ ...g, [section.title]: !expanded }))
                    }
                    className="flex w-full items-center justify-between px-3 text-[11px] font-semibold uppercase tracking-wider text-slate-400 hover:text-slate-200"
                  >
                    <span>{section.title}</span>
                    <ChevronDown
                      className={`h-3.5 w-3.5 transition-transform ${
                        expanded ? '' : '-rotate-90'
                      }`}
                    />
                  </button>
                )}
                {(expanded || compact) && (
                  <ul className="mt-2 space-y-1">
                    {section.items.map((item) => {
                      const Icon = item.icon;
                      return (
                        <li key={item.to}>
                          <NavLink
                            to={item.to}
                            title={compact ? item.label : undefined}
                            onClick={() => setSidebarOpen(false)}
                            className={({ isActive }) =>
                              `flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors ${
                                isActive
                                  ? 'bg-white/10 text-white shadow-[inset_3px_0_0_#42C99A]'
                                  : 'text-slate-300 hover:bg-white/10 hover:text-white'
                              } ${compact ? 'justify-center' : ''}`
                            }
                          >
                            <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                            {!compact && <span className="truncate">{item.label}</span>}
                          </NavLink>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
            );
          })}

          {!compact && recentPaths.length > 1 && (
            <div className="border-t border-white/10 pt-3">
              <p className="px-3 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                Recent
              </p>
              <ul className="mt-1.5 space-y-1">
                {recentPaths.slice(1, 4).map((p) => (
                  <li key={p}>
                    <Link
                      to={p}
                      className="block truncate rounded-lg px-3 py-1 text-xs text-slate-400 hover:bg-white/5 hover:text-white"
                    >
                      {PAGE_META[p]?.title ?? p}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </nav>

        <div className="border-t border-white/10 p-3">
          <Link
            to="/"
            className={`flex items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-medium text-slate-300 transition-colors hover:bg-white/10 hover:text-white ${
              compact ? 'justify-center' : ''
            }`}
          >
            <Home className="h-4 w-4" aria-hidden="true" />
            {!compact && <span>Public Website</span>}
          </Link>
        </div>
      </div>
    );
  };

  return (
    <div className="workspace-shell flex min-h-screen bg-[var(--bg-main)] text-[var(--text-primary)]">
      <aside
        className={`hidden shrink-0 transition-all duration-200 lg:fixed lg:inset-y-0 lg:block ${
          collapsed ? 'w-20' : 'w-64'
        }`}
      >
        {SidebarContent(false)}
      </aside>

      {sidebarOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-[#091220]/55"
            onClick={() => setSidebarOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative z-10 w-72 max-w-[85vw]">{SidebarContent(true)}</aside>
        </div>
      )}

      <div
        className={`flex min-w-0 flex-1 flex-col transition-all duration-200 ${
          collapsed ? 'lg:pl-20' : 'lg:pl-64'
        }`}
      >
        <header className="sticky top-0 z-30 flex items-center justify-between gap-3 border-b border-[var(--border-primary)] bg-[var(--surface-primary)]/95 px-4 py-3 backdrop-blur sm:px-6 lg:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="inline-flex items-center justify-center rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 lg:hidden"
              aria-label="Open navigation sidebar"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 text-[11px] font-medium text-slate-400">
                <Link to="/command-centre" className="hover:text-[#10A878]">
                  ANNA-SETU
                </Link>
                <span>/</span>
                <span className="truncate text-slate-600 dark:text-slate-300">{meta.title}</span>
              </div>
              <div className="flex items-center gap-2">
                <h1 className="truncate text-base font-bold text-[var(--text-primary)] sm:text-lg">
                  {meta.title}
                </h1>
                <button
                  type="button"
                  onClick={() => toggleFavorite(location.pathname)}
                  aria-label={isFav ? 'Remove page from favourites' : 'Add page to favourites'}
                  className="rounded p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-700"
                >
                  <Star
                    className={`h-3.5 w-3.5 ${
                      isFav ? 'fill-amber-400 text-amber-400' : ''
                    }`}
                  />
                </button>
              </div>
              <p className="mt-0.5 hidden truncate text-xs text-[var(--text-muted)] sm:block">
                {meta.subtitle}
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={() => setPaletteOpen(true)}
              className="btn-secondary hidden px-2.5 py-1.5 text-xs sm:inline-flex"
              title="Open global search & command palette (Ctrl+K)"
            >
              <Search className="h-3.5 w-3.5 text-slate-400" />
              <span>Search</span>
              <kbd className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] text-slate-500 dark:bg-slate-700 dark:text-slate-300">
                Ctrl+K
              </kbd>
            </button>

            {hasTourForCurrentPage && (
              <button
                type="button"
                onClick={startTour}
                className="btn-secondary px-2.5 py-1.5 text-xs"
                title="Take a guided walkthrough of this page"
              >
                <Compass className="h-3.5 w-3.5 text-[#10A878]" aria-hidden="true" />
                <span className="hidden md:inline">Take a Walkthrough</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setTheme(resolvedTheme === 'dark' ? 'light' : 'dark')}
              aria-label="Toggle theme"
              className="btn-secondary p-2"
            >
              {resolvedTheme === 'dark' ? (
                <Sun className="h-4 w-4 text-[#F5A623]" />
              ) : (
                <Moon className="h-4 w-4 text-slate-600" />
              )}
            </button>

            <div className="relative">
              <button
                type="button"
                onClick={() => setNotifOpen((v) => !v)}
                aria-label="Notifications"
                className="btn-secondary relative p-2"
              >
                <Bell className="h-4 w-4" />
                {notifications.length > 0 && (
                  <span className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-[#E05252]" />
                )}
              </button>
              {notifOpen && (
                <div className="absolute right-0 z-50 mt-2 w-72 rounded-2xl border border-slate-200 bg-white p-3 shadow-elevated dark:border-slate-700 dark:bg-[#17243A]">
                  <div className="flex items-center justify-between pb-2">
                    <span className="text-xs font-semibold">Operational Alerts</span>
                    <button
                      type="button"
                      onClick={() => setNotifications([])}
                      className="text-[11px] text-[#10A878] hover:underline"
                    >
                      Clear
                    </button>
                  </div>
                  {notifications.length === 0 ? (
                    <p className="py-4 text-center text-xs text-slate-400">No unread alerts.</p>
                  ) : (
                    <ul className="space-y-2">
                      {notifications.map((n) => (
                        <li
                          key={n.id}
                          className="rounded-lg bg-slate-50 p-2.5 text-xs dark:bg-[#101B2D]"
                        >
                          <p className="text-slate-700 dark:text-slate-200">{n.text}</p>
                          <p className="mt-0.5 text-[10px] text-slate-400">{n.time}</p>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => setCopilotOpen(true)}
              aria-label="Open AI Copilot"
              className="btn-emerald hidden items-center gap-1.5 px-3 py-1.5 text-xs sm:inline-flex"
            >
              <Bot className="h-3.5 w-3.5" />
              AI Copilot
            </button>

            <span className="hidden items-center gap-1.5 rounded-full bg-[#DDF5EA] px-2.5 py-1 text-xs font-medium text-[#101B2D] xl:inline-flex">
              <Activity className="h-3.5 w-3.5 text-[#10A878]" aria-hidden="true" />
              Ready
            </span>
          </div>
        </header>

        <main key={location.pathname} className="workspace-main mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          <Outlet />
        </main>
      </div>

      <CommandPalette open={paletteOpen} onClose={() => setPaletteOpen(false)} />
      <GlobalAiCopilotDrawer
        open={copilotOpen}
        onClose={() => setCopilotOpen(false)}
        currentPageTitle={meta.title}
      />
    </div>
  );
};
