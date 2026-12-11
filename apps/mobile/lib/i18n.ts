import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import * as Localization from 'expo-localization';
import * as SecureStore from 'expo-secure-store';
import {
  createI18nInitOptions,
  DEFAULT_LOCALE,
  NAMESPACES,
  resolveLocale,
  resources,
  type AppLocale,
} from '@hiddengems/i18n';

const STORAGE_KEY = 'hiddengems.locale';

export async function readStoredLocale(): Promise<AppLocale> {
  try {
    const stored = await SecureStore.getItemAsync(STORAGE_KEY);
    return resolveLocale([stored, Localization.getLocales()[0]?.languageCode]);
  } catch {
    return DEFAULT_LOCALE;
  }
}

export async function persistLocale(locale: AppLocale) {
  try {
    await SecureStore.setItemAsync(STORAGE_KEY, locale);
  } catch {
    // Locale still applies in-memory if native storage is unavailable.
  }
}

function syncResourceBundles() {
  for (const locale of Object.keys(resources) as AppLocale[]) {
    for (const ns of NAMESPACES) {
      i18n.addResourceBundle(locale, ns, resources[locale][ns], true, true);
    }
  }
}

if (!i18n.isInitialized) {
  void i18n.use(initReactI18next).init(createI18nInitOptions(DEFAULT_LOCALE));
} else if (__DEV__) {
  // Fast Refresh can update locale JSON without re-init; refresh bundles in place.
  syncResourceBundles();
}

export { i18n };
