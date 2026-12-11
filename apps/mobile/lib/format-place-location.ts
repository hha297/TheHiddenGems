import { SUPPORTED_LOCALES } from '@hiddengems/i18n';
import { geoProvider } from '@/lib/geo/provider';

function normalizeLocale(locale: string): string {
  const trimmed = locale.trim();
  return trimmed || 'en';
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function normalizeToken(value: string): string {
  return value.trim().replace(/\s+/g, ' ').toLocaleLowerCase();
}

/** ISO region code → localized country name (FI → Finland). Never show raw codes in UI. */
export function formatCountryName(
  countryCode: string | null | undefined,
  locale = 'en',
): string | null {
  if (!countryCode) return null;
  const code = countryCode.trim().toUpperCase();
  if (!code) return null;

  if (/^[A-Z]{2}$/.test(code)) {
    try {
      const name = new Intl.DisplayNames([normalizeLocale(locale)], { type: 'region' }).of(code);
      if (name && name !== code) return name;
    } catch {
      // Hermes / older runtimes may lack DisplayNames.
    }
    const fallback = geoProvider.listCountries().find((entry) => entry.code === code);
    if (fallback?.name) return fallback.name;
  }

  return countryCode.trim();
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
  if (code === 'FI') aliases.add('Suomi');
  return Array.from(aliases).filter(Boolean);
}

function isCountryAlias(
  value: string | null | undefined,
  aliases: string[],
): boolean {
  if (!value) return false;
  const token = normalizeToken(value);
  return aliases.some((alias) => normalizeToken(alias) === token);
}

/** Drop country-label duplicates from a freeform address; keep non-country user text. */
function stripCountryAliases(address: string, aliases: string[]): string {
  let result = address;
  for (const alias of [...aliases].sort((a, b) => b.length - a.length)) {
    result = result.replace(
      new RegExp(`(^|[\\s,·;/|])(${escapeRegExp(alias)})(?=$|[\\s,·;/|])`, 'gi'),
      '$1',
    );
  }

  return result
    .replace(/[·,;/|]\s*[·,;/|]+/g, ',')
    .replace(/,\s*,+/g, ',')
    .replace(/^[\s,·;/|]+|[\s,·;/|]+$/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

type PlaceLocationFields = {
  addressLine?: string | null;
  locality?: string | null;
  region?: string | null;
  countryCode?: string | null;
};

/**
 * Prefer street/address when present; strip country labels already in the address
 * then append the localized country once — never re-append locality/region.
 * Region/locality values that are just another language of the country are dropped.
 */
export function formatPlaceLocationLine(
  place: PlaceLocationFields,
  locale = 'en',
): string {
  const countryLocal = formatCountryName(place.countryCode, locale);
  const aliases = countryNameAliases(place.countryCode);
  const address = place.addressLine?.trim() || null;

  if (address) {
    if (!countryLocal) return address;

    const result = stripCountryAliases(address, aliases);
    if (!result) return countryLocal;
    return `${result}, ${countryLocal}`;
  }

  const parts: string[] = [];
  const locality = place.locality?.trim() || null;
  const region = place.region?.trim() || null;

  if (locality && !isCountryAlias(locality, aliases)) parts.push(locality);
  if (
    region &&
    !isCountryAlias(region, aliases) &&
    normalizeToken(region) !== normalizeToken(locality ?? '')
  ) {
    parts.push(region);
  }
  if (countryLocal) parts.push(countryLocal);

  // Final pass: drop any leftover country-alias tokens (keep localized country once).
  const seen = new Set<string>();
  const cleaned: string[] = [];
  for (const part of parts) {
    const key = normalizeToken(part);
    if (isCountryAlias(part, aliases)) {
      if (!countryLocal) continue;
      const localKey = normalizeToken(countryLocal);
      if (seen.has(localKey)) continue;
      seen.add(localKey);
      cleaned.push(countryLocal);
      continue;
    }
    if (seen.has(key)) continue;
    seen.add(key);
    cleaned.push(part);
  }

  return cleaned.join(', ');
}
