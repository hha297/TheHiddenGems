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

type PlaceLocationFields = {
  addressLine?: string | null;
  locality?: string | null;
  region?: string | null;
  countryCode?: string | null;
};

/**
 * Prefer street/address line when present; otherwise locality + region.
 * Country is shown in the active UI locale — never append a second country
 * when the address already contains the English (or ISO) form.
 */
export function formatPlaceLocationLine(
  place: PlaceLocationFields,
  locale = 'en',
): string {
  const countryLocal = formatCountryName(place.countryCode, locale);
  const countryEn = formatCountryName(place.countryCode, 'en');
  const address = place.addressLine?.trim() || null;

  if (address) {
    if (!countryLocal) return address;

    let result = address;
    const code = place.countryCode?.trim().toUpperCase();

    if (code) {
      result = result.replace(
        new RegExp(`(^|[\\s,])(${escapeRegExp(code)})(?=$|[\\s,])`, 'gi'),
        (_match, prefix: string) => `${prefix}${countryLocal}`,
      );
    }

    if (
      countryEn &&
      countryEn.toLowerCase() !== countryLocal.toLowerCase()
    ) {
      result = result.replace(
        new RegExp(`\\b${escapeRegExp(countryEn)}\\b`, 'gi'),
        countryLocal,
      );
    }

    const lower = result.toLowerCase();
    const hasLocal = lower.includes(countryLocal.toLowerCase());
    const hasEn = Boolean(countryEn && lower.includes(countryEn.toLowerCase()));
    if (!hasLocal && !hasEn) {
      result = `${result}, ${countryLocal}`;
    }

    return result.replace(/,\s*,+/g, ',').replace(/\s+/g, ' ').trim();
  }

  const parts: string[] = [];
  const locality = place.locality?.trim() || null;
  const region = place.region?.trim() || null;
  if (locality) parts.push(locality);
  if (region && region.toLowerCase() !== locality?.toLowerCase()) parts.push(region);
  if (countryLocal) parts.push(countryLocal);
  return parts.join(', ');
}
