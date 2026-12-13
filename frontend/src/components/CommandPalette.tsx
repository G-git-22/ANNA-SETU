import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  Compass,
  Moon,
  Search,
  Sun,
  X,
} from 'lucide-react';
import { usePreferences } from './PreferencesProvider';
import { useWalkthrough } from './walkthrough/WalkthroughProvider';

interface CommandItem {
  id: string;
  label: string;
  category: string;
  to?: string;
  action?: () => void;
}

const ROUTES: CommandItem[] = [
  { id: 'r-home', label: 'Public Landing Page', category: 'Public', to: '/' },
  { id: 'r-about', label: 'About ANNA-SETU', category: 'Public', to: '/about' },
  { id: 'r-how', label: 'How It Works', category: 'Public', to: '/how-it-works' },
  { id: 'r-mathpub', label: 'Mathematical Intelligence', category: 'Public', to: '/mathematics' },
  { id: 'r-impact', label: 'Impact & Use Cases', category: 'Public', to: '/impact' },
  { id: 'r-cc', label: 'Command Centre', category: 'Operations', to: '/command-centre' },
  { id: 'r-rpulse', label: 'Relief Pulse (Live Redistribution)', category: 'Operations', to: '/relief-pulse' },
  { id: 'r-rc', label: 'Relief Centres', category: 'Operations', to: '/relief-centres' },
  { id: 'r-fd', label: 'Family Demands', category: 'Operations', to: '/family-demands' },
  { id: 'r-ri', label: 'Resource Inventory', category: 'Operations', to: '/resource-inventory' },
  { id: 'r-ml', label: 'Mathematical Lab', category: 'Intelligence', to: '/math-lab' },
  { id: 'r-ae', label: 'Allocation Engine', category: 'Intelligence', to: '/allocation-engine' },
  { id: 'r-es', label: 'Emergency Simulator', category: 'Intelligence', to: '/emergency-simulator' },
  { id: 'r-ia', label: 'Impact Analytics', category: 'Analytics', to: '/impact-analytics' },
  { id: 'r-ai', label: 'AI Decision Assistant', category: 'Analytics', to: '/ai-assistant' },
  { id: 'r-rp', label: 'Reports & Audit Exports', category: 'Analytics', to: '/reports' },
  { id: 'r-st', label: 'Settings & Administration', category: 'System', to: '/settings' },
];

export const CommandPalette: React.FC<{
  open: boolean;
  onClose: () => void;
}> = ({ open, onClose }) => {
  const navigate = useNavigate();
  const { resolvedTheme, setTheme } = usePreferences();
  const { hasTourForCurrentPage, startTour } = useWalkthrough();
  const [query, setQuery] = useState('');

  useEffect(() => {
    if (!open) setQuery('');
  }, [open]);

  const items = useMemo(() => {
    const actions: CommandItem[] = [
      {
        id: 'act-theme',
        label: `Switch to ${resolvedTheme === 'dark' ? 'Light' : 'Dark'} Theme`,
        category: 'Preferences',
        action: () => setTheme(resolvedTheme === 'dark' ? 'light' : 'dark'),
      },
    ];
    if (hasTourForCurrentPage) {
      actions.push({
        id: 'act-tour',
        label: 'Start Page Walkthrough',
        category: 'Guidance',
        action: startTour,
      });
    }
    const all = [...actions, ...ROUTES];
    if (!query.trim()) return all;
    const q = query.toLowerCase();
    return all.filter(
      (i) => i.label.toLowerCase().includes(q) || i.category.toLowerCase().includes(q)
    );
  }, [query, resolvedTheme, setTheme, hasTourForCurrentPage, startTour]);

  if (!open) return null;

  const runItem = (item: CommandItem) => {
    onClose();
    if (item.to) navigate(item.to);
    if (item.action) item.action();
  };

  return (
    <div
      className="fixed inset-0 z-[80] flex items-start justify-center bg-[#091220]/60 p-4 pt-20 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Global Command Palette"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-elevated dark:border-slate-700 dark:bg-[#17243A]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-2.5 border-b border-slate-100 px-4 py-3 dark:border-slate-700">
          <Search className="h-4 w-4 text-slate-400" />
          <input
            type="text"
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Jump to page, run walkthrough, or toggle theme..."
            className="w-full bg-transparent text-sm text-[#101B2D] placeholder:text-slate-400 focus:outline-none dark:text-white"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close command palette"
            className="rounded p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-700"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <ul className="max-h-80 divide-y divide-slate-100 overflow-y-auto dark:divide-slate-700/60">
          {items.length === 0 ? (
            <li className="px-4 py-8 text-center text-xs text-slate-500">
              No matching pages or actions.
            </li>
          ) : (
            items.map((item) => (
              <li key={item.id}>
                <button
                  type="button"
                  onClick={() => runItem(item)}
                  className="flex w-full items-center justify-between px-4 py-3 text-left text-sm transition-colors hover:bg-slate-50 dark:hover:bg-slate-800/70"
                >
                  <div className="flex items-center gap-2.5">
                    {item.id === 'act-theme' ? (
                      resolvedTheme === 'dark' ? (
                        <Sun className="h-4 w-4 text-[#F5A623]" />
                      ) : (
                        <Moon className="h-4 w-4 text-[#101B2D]" />
                      )
                    ) : item.id === 'act-tour' ? (
                      <Compass className="h-4 w-4 text-[#10A878]" />
                    ) : (
                      <ArrowRight className="h-3.5 w-3.5 text-[#10A878]" />
                    )}
                    <span className="font-medium text-[#101B2D] dark:text-slate-100">
                      {item.label}
                    </span>
                  </div>
                  <span className="rounded bg-slate-100 px-2 py-0.5 text-[10px] font-semibold uppercase text-slate-500 dark:bg-slate-700 dark:text-slate-300">
                    {item.category}
                  </span>
                </button>
              </li>
            ))
          )}
        </ul>
      </div>
    </div>
  );
};
