import { describe, expect, it } from 'vitest';
import { VERIFICATION_PROFILES } from './verification-profiles';
import {
  fieldDataAvailability,
  splitProfileFields,
  verifyUiStatus,
} from './verify-field-presentation';

describe('verify field presentation', () => {
  const attractionPlace = {
    name: 'Aikataulunäyttö Myyrmäki',
    description: null,
    addressLine: null,
    locality: null,
    region: null,
    countryCode: null,
    coordinates: { latitude: 60.26023, longitude: 24.85731 },
  };

  it('separates data availability from verification status', () => {
    expect(fieldDataAvailability('name', attractionPlace)).toBe('provided');
    expect(fieldDataAvailability('description', attractionPlace)).toBe('not_provided');
    expect(fieldDataAvailability('existence', attractionPlace)).toBe('claim_only');
    expect(fieldDataAvailability('location', attractionPlace)).toBe('provided');

    expect(
      verifyUiStatus({ availability: 'not_provided', verificationStatus: 'verified' }),
    ).toBe('not_provided');
    expect(
      verifyUiStatus({ availability: 'provided', verificationStatus: 'verified' }),
    ).toBe('community_verified');
    expect(
      verifyUiStatus({ availability: 'provided', verificationStatus: 'unverified' }),
    ).toBe('not_verified');
    expect(
      verifyUiStatus({ availability: 'claim_only', verificationStatus: 'needs_review' }),
    ).toBe('needs_review');
  });

  it('splits confirmable vs missing contribution fields for attraction profile', () => {
    const { confirmable, missing } = splitProfileFields(
      VERIFICATION_PROFILES.attraction.fields,
      attractionPlace,
    );

    expect(confirmable.map((f) => f.key)).toEqual([
      'existence',
      'name',
      'location',
      'accessible',
    ]);
    expect(missing.map((f) => f.key)).toEqual(['description']);
  });

  it('does not treat missing optional fields as confirmable', () => {
    const { confirmable, missing } = splitProfileFields(
      VERIFICATION_PROFILES.attraction.fields,
      {
        name: 'Named place',
        description: 'Has text',
        coordinates: { latitude: 1, longitude: 2 },
      },
    );
    expect(confirmable.map((f) => f.key)).toContain('description');
    expect(missing).toHaveLength(0);
  });
});
