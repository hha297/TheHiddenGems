import { describe, expect, it } from 'vitest';
import { createPlaceSchema } from './place.js';

describe('createPlaceSchema', () => {
  it('accepts a valid place payload', () => {
    const result = createPlaceSchema.safeParse({
      name: 'Hidden Waterfall',
      coordinates: { latitude: 60.17, longitude: 24.94 },
      countryCode: 'fi',
    });

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.countryCode).toBe('FI');
    }
  });

  it('rejects invalid coordinates', () => {
    const result = createPlaceSchema.safeParse({
      name: 'Bad Place',
      coordinates: { latitude: 120, longitude: 24.94 },
    });

    expect(result.success).toBe(false);
  });
});
