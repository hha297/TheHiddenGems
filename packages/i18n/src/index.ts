export {
  DEFAULT_LOCALE,
  LOCALE_META,
  SUPPORTED_LOCALES,
  isAppLocale,
  resolveLocale,
  type AppLocale,
} from './locales.js';

export { NAMESPACES, resources, type TranslationNamespace } from './resources.js';

import { DEFAULT_LOCALE } from './locales.js';
import { NAMESPACES, resources } from './resources.js';

export function createI18nInitOptions(locale: string = DEFAULT_LOCALE) {
  return {
    resources,
    lng: locale,
    fallbackLng: DEFAULT_LOCALE,
    defaultNS: 'common' as const,
    ns: [...NAMESPACES],
    interpolation: { escapeValue: false },
    returnNull: false,
  };
}
