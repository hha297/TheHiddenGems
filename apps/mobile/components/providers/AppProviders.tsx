import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { StyleSheet } from 'react-native';
import { I18nextProvider } from 'react-i18next';
import { getTheme, type ThemeMode } from '@hiddengems/design-tokens';
import { type AppLocale, resolveLocale } from '@hiddengems/i18n';
import { AuthProvider } from '@/components/providers/AuthProvider';
import { SheetProvider } from '@/components/sheets/SheetProvider';
import { ToastProvider } from '@/components/feedback/ToastProvider';
import { ConfirmDialogProvider } from '@/components/feedback/ConfirmDialog';
import { i18n, persistLocale, readStoredLocale } from '@/lib/i18n';
import { persistThemeMode, readStoredThemeMode } from '@/lib/theme-mode';

type AppContextValue = {
  locale: AppLocale;
  setLocale: (locale: AppLocale) => void;
  themeMode: ThemeMode;
  setThemeMode: (mode: ThemeMode) => void;
  colors: ReturnType<typeof getTheme>['color'];
};

const AppContext = createContext<AppContextValue | null>(null);

export function useAppChrome() {
  const value = useContext(AppContext);
  if (!value) throw new Error('useAppChrome must be used within AppProviders');
  return value;
}

export function AppProviders({ children }: { children: React.ReactNode }) {
  const [locale, setLocaleState] = useState<AppLocale>('en');
  const [themeMode, setThemeModeState] = useState<ThemeMode>('light');

  useEffect(() => {
    void readStoredLocale().then((next) => {
      setLocaleState(next);
      void i18n.changeLanguage(next);
    });
    void readStoredThemeMode().then(setThemeModeState);
  }, []);

  const colors = useMemo(() => getTheme(themeMode).color, [themeMode]);

  const value = useMemo<AppContextValue>(
    () => ({
      locale,
      setLocale: (next) => {
        const resolved = resolveLocale([next]);
        setLocaleState(resolved);
        void persistLocale(resolved);
        void i18n.changeLanguage(resolved);
      },
      themeMode,
      setThemeMode: (mode) => {
        setThemeModeState(mode);
        void persistThemeMode(mode);
      },
      colors,
    }),
    [locale, themeMode, colors],
  );

  return (
    <GestureHandlerRootView style={[styles.root, { backgroundColor: colors.background }]}>
      <I18nextProvider i18n={i18n}>
        <AppContext.Provider value={value}>
          <AuthProvider>
            <ToastProvider>
              <ConfirmDialogProvider>
                <SheetProvider>{children}</SheetProvider>
              </ConfirmDialogProvider>
            </ToastProvider>
          </AuthProvider>
        </AppContext.Provider>
      </I18nextProvider>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
});
