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

  it('does not append a second country when address already has English name', () => {
    const line = formatPlaceLocationLine(
      {
        addressLine: 'Leiritie 1, 01600 Vantaa, Finland',
        countryCode: 'FI',
      },
      'vi',
    );
    expect(line).not.toMatch(/Finland/i);
    expect(line.toLowerCase().split('phần lan').length - 1).toBe(1);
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
