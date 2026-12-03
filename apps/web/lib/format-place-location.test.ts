import { describe, expect, it } from 'vitest';
import { formatCountryName, formatPlaceLocationLine } from './format-place-location';

describe('formatPlaceLocationLine', () => {
  it('replaces English country in address_line with localized name', () => {
    expect(
      formatPlaceLocationLine(
        {
          addressLine: 'Raappavuorentie 4, 01600 Vantaa, Finland',
          countryCode: 'FI',
        },
        'vi',
      ),
    ).toBe('Raappavuorentie 4, 01600 Vantaa, Phần Lan');
  });

  it('rewrites a Vietnamese-stored country when UI locale is English', () => {
    expect(
      formatPlaceLocationLine(
        {
          addressLine: 'Raikukuja 8, 01620 Vantaa, Phần Lan',
          countryCode: 'FI',
        },
        'en',
      ),
    ).toBe('Raikukuja 8, 01620 Vantaa, Finland');
  });

  it('does not double-append country when address mixes locales', () => {
    const line = formatPlaceLocationLine(
      {
        addressLine: 'Raikukuja 8, 01620 Vantaa, Phần Lan, Finland',
        countryCode: 'FI',
      },
      'en',
    );
    expect(line).toBe('Raikukuja 8, 01620 Vantaa, Finland');
    expect(line.toLowerCase()).not.toContain('phần lan');
  });

  it('keeps English when UI locale is en', () => {
    expect(
      formatPlaceLocationLine(
        {
          addressLine: 'Raappavuorentie 4, 01600 Vantaa, Finland',
          countryCode: 'FI',
        },
        'en',
      ),
    ).toBe('Raappavuorentie 4, 01600 Vantaa, Finland');
  });

  it('falls back to locality + localized country', () => {
    expect(
      formatPlaceLocationLine(
        {
          locality: 'Vantaa',
          region: 'Uusimaa',
          countryCode: 'FI',
        },
        'en',
      ),
    ).toBe('Vantaa, Uusimaa, Finland');
  });
});

describe('formatCountryName', () => {
  it('maps FI to Finland in English', () => {
    expect(formatCountryName('FI', 'en')).toBe('Finland');
  });

  it('maps FI to Phần Lan in Vietnamese', () => {
    expect(formatCountryName('fi', 'vi')).toBe('Phần Lan');
  });
});
