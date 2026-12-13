import React, { useEffect, useState } from 'react';
import { CheckCircle2, Compass, RefreshCw, Save } from 'lucide-react';
import { ErrorBanner } from '../components/Feedback';
import { usePreferences, type FontScale, type ThemeMode } from '../components/PreferencesProvider';
import { useToast } from '../components/ToastProvider';
import { useWalkthrough } from '../components/walkthrough/WalkthroughProvider';
import { fetchBackendHealth } from '../services/api';
import type { AppSettings } from '../types';

export const SettingsPage: React.FC = () => {
  const { resetAllTours } = useWalkthrough();
  const { showToast } = useToast();
  const { theme, setTheme, fontScale, setFontScale, reducedMotion, setReducedMotion } =
    usePreferences();
  const [settings, setSettings] = useState<AppSettings>({
    organizationName: 'INFINOVA Relief Coalition',
    defaultRationPerFamilyKg: 25,
    fairnessObjective: 'max-min',
    apiBaseUrl: import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000/api/v1',
    autoRefreshHealth: true,
  });

  const [savedNotice, setSavedNotice] = useState(false);
  const [error, setError] = useState('');
  const [apiStatus, setApiStatus] = useState<string>('Checking...');

  const checkHealth = async () => {
    setApiStatus('Checking...');
    const res = await fetchBackendHealth();
    setApiStatus(res.reachable ? `Connected (${res.data?.version})` : `Offline (${res.error})`);
  };

  useEffect(() => {
    checkHealth();
  }, []);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSavedNotice(false);

    if (!settings.organizationName.trim()) {
      setError('Organization name cannot be empty.');
      return;
    }
    if (settings.defaultRationPerFamilyKg <= 0) {
      setError('Default daily ration must be greater than 0 kg.');
      return;
    }

    localStorage.setItem('anna_setu_settings', JSON.stringify(settings));
    setSavedNotice(true);
  };

  return (
    <div className="max-w-3xl space-y-6">
      <div className="card-surface p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-[#0F2744]">
              Backend &amp; Environment Diagnostics
            </h2>
            <p className="text-xs text-slate-500">
              Configured endpoint: <code className="font-mono">{settings.apiBaseUrl}</code>
            </p>
          </div>
          <div className="flex items-center gap-3">
            <span className="text-xs font-medium text-slate-700">{apiStatus}</span>
            <button type="button" onClick={checkHealth} className="btn-secondary px-3 py-1.5 text-xs">
              <RefreshCw className="h-3.5 w-3.5" /> Ping API
            </button>
          </div>
        </div>
      </div>

      <form onSubmit={handleSave} className="card-surface space-y-5 p-5 sm:p-6">
        <h2 className="text-base font-semibold text-[#0F2744]">
          Operational Defaults
        </h2>

        {error && <ErrorBanner message={error} />}
        {savedNotice && (
          <div className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-medium text-emerald-800">
            <CheckCircle2 className="h-4 w-4 text-[#0F8A5F]" />
            Preferences saved locally.
          </div>
        )}

        <div>
          <label className="block text-xs font-semibold text-slate-700">
            Organization Name
          </label>
          <input
            type="text"
            value={settings.organizationName}
            onChange={(e) =>
              setSettings((s) => ({ ...s, organizationName: e.target.value }))
            }
            className="input-field mt-1.5"
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="block text-xs font-semibold text-slate-700">
              Default Ration per Family (kg)
            </label>
            <input
              type="number"
              min={1}
              value={settings.defaultRationPerFamilyKg}
              onChange={(e) =>
                setSettings((s) => ({
                  ...s,
                  defaultRationPerFamilyKg: Number(e.target.value),
                }))
              }
              className="input-field mt-1.5"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700">
              Default Fairness Objective
            </label>
            <select
              value={settings.fairnessObjective}
              onChange={(e) =>
                setSettings((s) => ({
                  ...s,
                  fairnessObjective: e.target.value as AppSettings['fairnessObjective'],
                }))
              }
              className="input-field mt-1.5"
            >
              <option value="max-min">Max-Min Equity</option>
              <option value="proportional">Weighted Proportional</option>
              <option value="jain-index">Jain Fairness Index</option>
            </select>
          </div>
        </div>

        <div className="flex justify-end">
          <button type="submit" className="btn-primary">
            <Save className="h-4 w-4" /> Save Settings
          </button>
        </div>
      </form>

      <div className="card-surface space-y-4 p-5 sm:p-6">
        <h2 className="text-base font-semibold text-[#0F2744] dark:text-white">
          Appearance &amp; Accessibility
        </h2>
        <div className="grid gap-4 sm:grid-cols-3">
          <div>
            <label htmlFor="pref-theme" className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Theme Mode
            </label>
            <select
              id="pref-theme"
              value={theme}
              onChange={(e) => setTheme(e.target.value as ThemeMode)}
              className="input-field mt-1"
            >
              <option value="light">Light Theme</option>
              <option value="dark">Dark Theme</option>
              <option value="system">System Default</option>
            </select>
          </div>
          <div>
            <label htmlFor="pref-font" className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Font Size
            </label>
            <select
              id="pref-font"
              value={fontScale}
              onChange={(e) => setFontScale(e.target.value as FontScale)}
              className="input-field mt-1"
            >
              <option value="sm">Compact (14px)</option>
              <option value="md">Standard (16px)</option>
              <option value="lg">Large (17px)</option>
            </select>
          </div>
          <div className="flex items-end pb-2">
            <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-300">
              <input
                type="checkbox"
                checked={reducedMotion}
                onChange={(e) => setReducedMotion(e.target.checked)}
                className="h-4 w-4 accent-[#10A878]"
              />
              Reduced Motion
            </label>
          </div>
        </div>
      </div>

      <div className="card-surface flex flex-wrap items-center justify-between gap-4 p-5 sm:p-6">
        <div>
          <h2 className="text-base font-semibold text-[#0F2744]">
            Interactive Walkthroughs
          </h2>
          <p className="text-xs text-slate-500">
            Reset completion state so guided tours can be replayed across all modules.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            resetAllTours();
            showToast('All page walkthroughs have been reset.');
          }}
          className="btn-secondary"
        >
          <Compass className="h-4 w-4 text-[#0F8A5F]" /> Reset Walkthroughs
        </button>
      </div>
    </div>
  );
};
