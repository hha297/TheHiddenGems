import { describe, expect, it } from 'vitest';
import {
  applicableFieldsForPlace,
  COMMUNITY_CONFIRMATION_THRESHOLD,
  deriveOverallVerification,
  evaluateFieldVerification,
  profileForPlace,
  requiredFieldsForPlace,
} from './place-verification-policy';

describe('place verification policy', () => {
  it('uses natural profile for nature place types without address requirements', () => {
    const place = {
      name: 'Hidden Falls',
      placeType: 'natural_feature',
      categorySlug: 'nature',
      hasCoordinates: true,
    };
    expect(profileForPlace(place).id).toBe('natural');
    expect(requiredFieldsForPlace(place)).toEqual(['existence', 'location']);
    expect(applicableFieldsForPlace(place)).toContain('access_point');
    expect(applicableFieldsForPlace(place)).not.toContain('opening_hours');
    expect(applicableFieldsForPlace(place)).not.toContain('address');
  });

  it('uses business profile for food venues', () => {
    const place = {
      name: 'Cafe',
      placeType: 'food_drink_venue',
      categorySlug: 'food-drink',
      hasCoordinates: true,
    };
    expect(profileForPlace(place).id).toBe('business');
    expect(requiredFieldsForPlace(place)).toEqual([
      'existence',
      'name',
      'location',
      'operational',
    ]);
    expect(applicableFieldsForPlace(place)).toContain('opening_hours');
  });

  it('uses trail profile for trail routes', () => {
    const place = {
      name: 'Ridge Trail',
      placeType: 'trail_route',
      categorySlug: 'nature',
      hasCoordinates: true,
    };
    expect(profileForPlace(place).id).toBe('trail');
    expect(requiredFieldsForPlace(place)).toEqual(['existence', 'location']);
    expect(applicableFieldsForPlace(place)).toContain('trail_condition');
  });

  it('uses generic profile for legacy null place type (no category guess)', () => {
    expect(profileForPlace({ categorySlug: 'nature' }).id).toBe('generic');
    expect(profileForPlace({ categorySlug: 'housing' }).id).toBe('generic');
    expect(profileForPlace({ placeType: null, categorySlug: 'food-drink' }).id).toBe(
      'generic',
    );
    expect(requiredFieldsForPlace({ categorySlug: 'nature' })).toEqual([
      'existence',
      'location',
    ]);
  });

  it('needs 5 eligible confirms and does not verify on conflicts/reports', () => {
    expect(COMMUNITY_CONFIRMATION_THRESHOLD).toBe(5);

    expect(
      evaluateFieldVerification({
        eligibleConfirmCount: 4,
        disagreeCount: 0,
        openOutdatedReportCount: 0,
        recentlyChanged: false,
      }),
    ).toBe('unverified');

    expect(
      evaluateFieldVerification({
        eligibleConfirmCount: 5,
        disagreeCount: 0,
        openOutdatedReportCount: 0,
        recentlyChanged: false,
      }),
    ).toBe('verified');

    expect(
      evaluateFieldVerification({
        eligibleConfirmCount: 5,
        disagreeCount: 0,
        openOutdatedReportCount: 3,
        recentlyChanged: false,
      }),
    ).toBe('needs_review');
  });

  it('derives overall status from required fields only', () => {
    expect(
      deriveOverallVerification({
        requiredFieldStatuses: ['verified', 'verified'],
      }),
    ).toBe('verified');

    expect(
      deriveOverallVerification({
        requiredFieldStatuses: ['verified', 'unverified'],
      }),
    ).toBe('unverified');

    expect(
      deriveOverallVerification({
        requiredFieldStatuses: ['verified', 'needs_review'],
      }),
    ).toBe('needs_review');
  });
});
