import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import * as Localization from 'expo-localization';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  createI18nInitOptions,
  DEFAULT_LOCALE,
  resolveLocale,
  type AppLocale,
} from '@hiddengems/i18n';

const STORAGE_KEY = 'hiddengems.locale';

export async function readStoredLocale(): Promise<AppLocale> {
  try {
    const stored = await AsyncStorage.getItem(STORAGE_KEY);
    return resolveLocale([stored, Localization.getLocales()[0]?.languageCode]);
  } catch {
    return DEFAULT_LOCALE;
  }
}

export async function persistLocale(locale: AppLocale) {
  await AsyncStorage.setItem(STORAGE_KEY, locale);
}

if (!i18n.isInitialized) {
  void i18n.use(initReactI18next).init(createI18nInitOptions(DEFAULT_LOCALE));
}

export { i18n };
