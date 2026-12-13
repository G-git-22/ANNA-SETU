import React, { createContext, useContext, useEffect, useState } from 'react';

export type ThemeMode = 'light' | 'dark' | 'system';
export type FontScale = 'sm' | 'md' | 'lg';

interface PreferencesContextValue {
  theme: ThemeMode;
  resolvedTheme: 'light' | 'dark';
  setTheme: (t: ThemeMode) => void;
  fontScale: FontScale;
  setFontScale: (s: FontScale) => void;
  reducedMotion: boolean;
  setReducedMotion: (v: boolean) => void;
}

const PreferencesContext = createContext<PreferencesContextValue>({
  theme: 'light',
  resolvedTheme: 'light',
  setTheme: () => {},
  fontScale: 'md',
  setFontScale: () => {},
  reducedMotion: false,
  setReducedMotion: () => {},
});

export const PreferencesProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const [theme, setTheme] = useState<ThemeMode>(() => {
    return (localStorage.getItem('anna_setu_theme') as ThemeMode) || 'light';
  });
  const [fontScale, setFontScale] = useState<FontScale>(() => {
    return (localStorage.getItem('anna_setu_font_scale') as FontScale) || 'md';
  });
  const [reducedMotion, setReducedMotion] = useState<boolean>(() => {
    const saved = localStorage.getItem('anna_setu_reduced_motion');
    if (saved !== null) return saved === 'true';
    return (
      typeof window !== 'undefined' &&
      Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)
    );
  });

  const [systemDark, setSystemDark] = useState<boolean>(() => {
    return (
      typeof window !== 'undefined' &&
      Boolean(window.matchMedia?.('(prefers-color-scheme: dark)').matches)
    );
  });

  useEffect(() => {
    const mq = window.matchMedia?.('(prefers-color-scheme: dark)');
    if (!mq) return;
    const handler = (e: MediaQueryListEvent) => setSystemDark(e.matches);
    mq.addEventListener?.('change', handler);
    return () => mq.removeEventListener?.('change', handler);
  }, []);

  const resolvedTheme: 'light' | 'dark' =
    theme === 'system' ? (systemDark ? 'dark' : 'light') : theme;

  useEffect(() => {
    localStorage.setItem('anna_setu_theme', theme);
    const root = document.documentElement;
    root.classList.toggle('dark', resolvedTheme === 'dark');
    root.dataset.theme = resolvedTheme;
  }, [theme, resolvedTheme]);

  useEffect(() => {
    localStorage.setItem('anna_setu_font_scale', fontScale);
    const root = document.documentElement;
    root.style.fontSize = fontScale === 'sm' ? '14px' : fontScale === 'lg' ? '17px' : '16px';
  }, [fontScale]);

  useEffect(() => {
    localStorage.setItem('anna_setu_reduced_motion', String(reducedMotion));
    document.documentElement.classList.toggle('reduce-motion', reducedMotion);
  }, [reducedMotion]);

  return (
    <PreferencesContext.Provider
      value={{
        theme,
        resolvedTheme,
        setTheme,
        fontScale,
        setFontScale,
        reducedMotion,
        setReducedMotion,
      }}
    >
      {children}
    </PreferencesContext.Provider>
  );
};

export function usePreferences(): PreferencesContextValue {
  return useContext(PreferencesContext);
}
