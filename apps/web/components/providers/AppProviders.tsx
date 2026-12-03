'use client';

import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { I18nextProvider } from 'react-i18next';
import { type AppLocale, resolveLocale } from '@hiddengems/i18n';
import { AuthProvider } from '@/components/providers/AuthProvider';
import { ToastProvider } from '@/components/ui/toast';
import { i18n, persistLocale, readStoredLocale } from '@/lib/i18n';

export type ThemePreference = 'light' | 'dark' | 'system';
type ResolvedTheme = 'light' | 'dark';

type AppContextValue = {
  locale: AppLocale;
  setLocale: (locale: AppLocale) => void;
  /** User preference including system. */
  themePreference: ThemePreference;
  setThemePreference: (theme: ThemePreference) => void;
  /** Resolved light/dark currently applied to the document. */
  theme: ResolvedTheme;
  setTheme: (theme: ResolvedTheme) => void;
  toggleTheme: () => void;
};

const AppContext = createContext<AppContextValue | null>(null);
const THEME_KEY = 'hiddengems.theme';

export function useAppChrome() {
  const value = useContext(AppContext);
  if (!value) throw new Error('useAppChrome must be used within AppProviders');
  return value;
}

function resolveTheme(preference: ThemePreference): ResolvedTheme {
  if (preference === 'light' || preference === 'dark') return preference;
  if (typeof window === 'undefined') return 'light';
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

function readStoredThemePreference(): ThemePreference {
  const stored = window.localStorage.getItem(THEME_KEY);
  if (stored === 'dark' || stored === 'light' || stored === 'system') return stored;
  return 'system';
}

export function AppProviders({ children }: { children: React.ReactNode }) {
  const [locale, setLocaleState] = useState<AppLocale>('en');
  const [themePreference, setThemePreferenceState] = useState<ThemePreference>('system');
  const [theme, setThemeState] = useState<ResolvedTheme>('light');
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const nextLocale = readStoredLocale();
    setLocaleState(nextLocale);
    void i18n.changeLanguage(nextLocale);

    const preference = readStoredThemePreference();
    setThemePreferenceState(preference);
    const resolved = resolveTheme(preference);
    setThemeState(resolved);
    document.documentElement.dataset.theme = resolved;
    setReady(true);
  }, []);

  useEffect(() => {
    if (!ready) return;
    const apply = () => {
      const resolved = resolveTheme(themePreference);
      setThemeState(resolved);
      document.documentElement.dataset.theme = resolved;
    };
    apply();
    window.localStorage.setItem(THEME_KEY, themePreference);

    if (themePreference !== 'system') return;
    const media = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = () => apply();
    media.addEventListener('change', onChange);
    return () => media.removeEventListener('change', onChange);
  }, [themePreference, ready]);

  const value = useMemo<AppContextValue>(
    () => ({
      locale,
      setLocale: (next) => {
        const resolved = resolveLocale([next]);
        setLocaleState(resolved);
        persistLocale(resolved);
        void i18n.changeLanguage(resolved);
      },
      themePreference,
      setThemePreference: setThemePreferenceState,
      theme,
      setTheme: (next) => setThemePreferenceState(next),
      toggleTheme: () =>
        setThemePreferenceState((prev) => {
          const current = prev === 'system' ? resolveTheme('system') : prev;
          return current === 'light' ? 'dark' : 'light';
        }),
    }),
    [locale, theme, themePreference],
  );

  return (
    <I18nextProvider i18n={i18n}>
      <AppContext.Provider value={value}>
        <ToastProvider>
          <AuthProvider>{children}</AuthProvider>
        </ToastProvider>
      </AppContext.Provider>
    </I18nextProvider>
  );
}
