export const SUPPORTED_LOCALES = ['en', 'fi', 'sv', 'vi'] as const;

export type AppLocale = (typeof SUPPORTED_LOCALES)[number];

export const DEFAULT_LOCALE: AppLocale = 'en';

export const LOCALE_META: Record<
  AppLocale,
  { nativeName: string; englishName: string; /** ISO 3166-1 alpha-2 for assets */ flagCode: string }
> = {
  en: { nativeName: 'English', englishName: 'English', flagCode: 'gb' },
  fi: { nativeName: 'Suomi', englishName: 'Finnish', flagCode: 'fi' },
  sv: { nativeName: 'Svenska', englishName: 'Swedish', flagCode: 'se' },
  vi: { nativeName: 'Tiếng Việt', englishName: 'Vietnamese', flagCode: 'vn' },
};

export function isAppLocale(value: string): value is AppLocale {
  return (SUPPORTED_LOCALES as readonly string[]).includes(value);
}

export function resolveLocale(candidates: Array<string | null | undefined>): AppLocale {
  for (const candidate of candidates) {
    if (!candidate) continue;
    const normalized = candidate.toLowerCase().split('-')[0];
    if (normalized && isAppLocale(normalized)) return normalized;
  }
  return DEFAULT_LOCALE;
}
