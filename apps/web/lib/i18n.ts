'use client';

import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import {
  createI18nInitOptions,
  DEFAULT_LOCALE,
  resolveLocale,
  type AppLocale,
} from '@hiddengems/i18n';

const STORAGE_KEY = 'hiddengems.locale';

export function readStoredLocale(): AppLocale {
  if (typeof window === 'undefined') return DEFAULT_LOCALE;
  return resolveLocale([
    window.localStorage.getItem(STORAGE_KEY),
    navigator.language,
  ]);
}

export function persistLocale(locale: AppLocale) {
  if (typeof window === 'undefined') return;
  window.localStorage.setItem(STORAGE_KEY, locale);
}

if (!i18n.isInitialized) {
  void i18n.use(initReactI18next).init(createI18nInitOptions(DEFAULT_LOCALE));
}

export { i18n };
