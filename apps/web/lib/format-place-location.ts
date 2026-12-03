import { SUPPORTED_LOCALES } from '@hiddengems/i18n';

function normalizeLocale(locale: string): string {
  const trimmed = locale.trim();
  return trimmed || 'en';
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/** ISO region code → localized country name (FI → Finland / Phần Lan). */
export function formatCountryName(
  countryCode: string | null | undefined,
  locale = 'en',
): string | null {
  if (!countryCode) return null;
  const code = countryCode.trim().toUpperCase();
  if (!/^[A-Z]{2}$/.test(code)) return countryCode.trim();
  try {
    return new Intl.DisplayNames([normalizeLocale(locale)], { type: 'region' }).of(code) ?? code;
  } catch {
    return code;
  }
}

/** All known display names for a country across app locales + ISO code. */
function countryNameAliases(countryCode: string | null | undefined): string[] {
  const code = countryCode?.trim().toUpperCase();
  if (!code || !/^[A-Z]{2}$/.test(code)) return [];

  const aliases = new Set<string>([code]);
  for (const locale of SUPPORTED_LOCALES) {
    const name = formatCountryName(code, locale);
    if (name) aliases.add(name);
  }
  // Common English short forms that geocoders sometimes emit.
  if (code === 'FI') aliases.add('Suomi');
  return Array.from(aliases).filter(Boolean);
}

type PlaceLocationFields = {
  addressLine?: string | null;
  locality?: string | null;
  region?: string | null;
  countryCode?: string | null;
};

/**
 * Prefer street/address line when present; otherwise locality + region.
 * Normalizes any stored country label (any UI locale / ISO) to the active locale once.
 */
export function formatPlaceLocationLine(
  place: PlaceLocationFields,
  locale = 'en',
): string {
  const countryLocal = formatCountryName(place.countryCode, locale);
  const address = place.addressLine?.trim() || null;

  if (address) {
    if (!countryLocal) return address;

    let result = address;
    const aliases = countryNameAliases(place.countryCode)
      .sort((a, b) => b.length - a.length);

    for (const alias of aliases) {
      result = result.replace(
        new RegExp(`(^|[\\s,])(${escapeRegExp(alias)})(?=$|[\\s,])`, 'gi'),
        '$1',
      );
    }

    result = result
      .replace(/,\s*,+/g, ',')
      .replace(/^[\s,]+|[\s,]+$/g, '')
      .replace(/\s+/g, ' ')
      .trim();

    if (!result) return countryLocal;
    return `${result}, ${countryLocal}`;
  }

  const parts: string[] = [];
  const locality = place.locality?.trim() || null;
  const region = place.region?.trim() || null;
  if (locality) parts.push(locality);
  if (region && region.toLowerCase() !== locality?.toLowerCase()) parts.push(region);
  if (countryLocal) parts.push(countryLocal);
  return parts.join(', ');
}
