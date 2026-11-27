import { describe, expect, it } from 'vitest';
import { NAMESPACES, resources } from './resources.js';
import { SUPPORTED_LOCALES } from './locales.js';

describe('i18n resources', () => {
  it('has matching namespaces for every locale', () => {
    for (const locale of SUPPORTED_LOCALES) {
      for (const ns of NAMESPACES) {
        expect(resources[locale][ns]).toBeTruthy();
      }
    }
  });

  it('keeps English keys present in other locales', () => {
    const walk = (value: unknown, path = ''): string[] => {
      if (typeof value !== 'object' || value === null) return [path];
      return Object.entries(value as Record<string, unknown>).flatMap(([key, child]) =>
        walk(child, path ? `${path}.${key}` : key),
      );
    };

    const enKeys = new Set(walk(resources.en));
    for (const locale of SUPPORTED_LOCALES) {
      if (locale === 'en') continue;
      const keys = new Set(walk(resources[locale]));
      for (const key of enKeys) {
        expect(keys.has(key), `${locale} missing ${key}`).toBe(true);
      }
    }
  });
});
