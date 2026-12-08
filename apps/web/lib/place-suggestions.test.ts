import { describe, expect, it } from 'vitest';
import {
  dbPatchFromSuggestion,
  isOutdatedReportReason,
  placeSuggestionPatchSchema,
} from './place-suggestions';
import { isPlaceVerificationStatus } from './place-verification';

describe('placeSuggestionPatchSchema', () => {
  it('accepts a valid partial patch', () => {
    const parsed = placeSuggestionPatchSchema.safeParse({
      name: 'Hidden Falls',
      countryCode: 'fi',
    });
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.countryCode).toBe('FI');
    }
  });

  it('rejects empty patches', () => {
    expect(placeSuggestionPatchSchema.safeParse({}).success).toBe(false);
  });

  it('rejects unknown keys', () => {
    expect(
      placeSuggestionPatchSchema.safeParse({ name: 'X', secret: true }).success,
    ).toBe(false);
  });

  it('accepts report-only closed / hours issues without applyable columns', () => {
    expect(
      placeSuggestionPatchSchema.safeParse({
        operationalClosed: true,
        submitterNote: 'Boarded up when I visited',
      }).success,
    ).toBe(true);
    expect(
      placeSuggestionPatchSchema.safeParse({
        openingHours: 'Mon–Fri 10–18',
        fieldNotes: { openingHours: 'Hours on the door differ' },
      }).success,
    ).toBe(true);
  });
});

describe('dbPatchFromSuggestion', () => {
  it('maps camelCase fields to db columns', () => {
    expect(
      dbPatchFromSuggestion({
        name: 'A',
        addressLine: 'B',
        coordinates: { longitude: 24.9, latitude: 60.1 },
      }),
    ).toEqual({
      name: 'A',
      address_line: 'B',
      location: 'SRID=4326;POINT(24.9 60.1)',
    });
  });
});

describe('outdated report reasons', () => {
  it('detects outdated taxonomy', () => {
    expect(isOutdatedReportReason('outdated_closed')).toBe(true);
    expect(isOutdatedReportReason('spam')).toBe(false);
  });
});

describe('verification status', () => {
  it('accepts only known statuses', () => {
    expect(isPlaceVerificationStatus('verified')).toBe(true);
    expect(isPlaceVerificationStatus('approved')).toBe(false);
  });
});
