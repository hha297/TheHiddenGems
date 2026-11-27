'use client';

import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { I18nextProvider } from 'react-i18next';
import { type AppLocale, resolveLocale } from '@hiddengems/i18n';
import { AuthProvider } from '@/components/providers/AuthProvider';
import { ToastProvider } from '@/components/ui/toast';
import { i18n, persistLocale, readStoredLocale } from '@/lib/i18n';

type ThemeMode = 'light' | 'dark';

type AppContextValue = {
  locale: AppLocale;
  setLocale: (locale: AppLocale) => void;
  theme: ThemeMode;
  setTheme: (theme: ThemeMode) => void;
  toggleTheme: () => void;
};

const AppContext = createContext<AppContextValue | null>(null);

export function useAppChrome() {
  const value = useContext(AppContext);
  if (!value) throw new Error('useAppChrome must be used within AppProviders');
  return value;
}

export function AppProviders({ children }: { children: React.ReactNode }) {
  const [locale, setLocaleState] = useState<AppLocale>('en');
  const [theme, setThemeState] = useState<ThemeMode>('light');
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const nextLocale = readStoredLocale();
    setLocaleState(nextLocale);
    void i18n.changeLanguage(nextLocale);

    const storedTheme = window.localStorage.getItem('hiddengems.theme');
    const initialTheme: ThemeMode =
      storedTheme === 'dark' || storedTheme === 'light'
        ? storedTheme
        : window.matchMedia('(prefers-color-scheme: dark)').matches
          ? 'dark'
          : 'light';
    setThemeState(initialTheme);
    document.documentElement.dataset.theme = initialTheme;
    setReady(true);
  }, []);

  useEffect(() => {
    if (!ready) return;
    document.documentElement.dataset.theme = theme;
    window.localStorage.setItem('hiddengems.theme', theme);
  }, [theme, ready]);

  const value = useMemo<AppContextValue>(
    () => ({
      locale,
      setLocale: (next) => {
        const resolved = resolveLocale([next]);
        setLocaleState(resolved);
        persistLocale(resolved);
        void i18n.changeLanguage(resolved);
      },
      theme,
      setTheme: setThemeState,
      toggleTheme: () => setThemeState((prev) => (prev === 'light' ? 'dark' : 'light')),
    }),
    [locale, theme],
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
