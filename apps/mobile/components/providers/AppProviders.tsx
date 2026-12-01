import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { I18nextProvider } from 'react-i18next';
import { type AppLocale, resolveLocale } from '@hiddengems/i18n';
import { i18n, persistLocale, readStoredLocale } from '@/lib/i18n';

type AppContextValue = {
  locale: AppLocale;
  setLocale: (locale: AppLocale) => void;
};

const AppContext = createContext<AppContextValue | null>(null);

export function useAppChrome() {
  const value = useContext(AppContext);
  if (!value) throw new Error('useAppChrome must be used within AppProviders');
  return value;
}

export function AppProviders({ children }: { children: React.ReactNode }) {
  const [locale, setLocaleState] = useState<AppLocale>('en');

  useEffect(() => {
    void readStoredLocale().then((next) => {
      setLocaleState(next);
      void i18n.changeLanguage(next);
    });
  }, []);

  const value = useMemo<AppContextValue>(
    () => ({
      locale,
      setLocale: (next) => {
        const resolved = resolveLocale([next]);
        setLocaleState(resolved);
        void persistLocale(resolved);
        void i18n.changeLanguage(resolved);
      },
    }),
    [locale],
  );

  return (
    <I18nextProvider i18n={i18n}>
      <AppContext.Provider value={value}>{children}</AppContext.Provider>
    </I18nextProvider>
  );
}
