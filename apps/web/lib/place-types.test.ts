import { describe, expect, it } from 'vitest';
import {
  isPlaceTypeCompatibleWithCategory,
  placeTypesForCategory,
} from '@hiddengems/categories';

describe('place type taxonomy', () => {
  it('maps nature category to natural / outdoor types', () => {
    const types = placeTypesForCategory('nature').map((t) => t.slug);
    expect(types).toContain('natural_feature');
    expect(types).toContain('trail_route');
    expect(types).not.toContain('food_drink_venue');
  });

  it('rejects incompatible category/type pairs', () => {
    expect(isPlaceTypeCompatibleWithCategory('food_drink_venue', 'nature')).toBe(false);
    expect(isPlaceTypeCompatibleWithCategory('food_drink_venue', 'food-drink')).toBe(true);
  });

  it('clears invalid combinations when category changes', () => {
    expect(isPlaceTypeCompatibleWithCategory('retail_store', 'attractions')).toBe(false);
    expect(isPlaceTypeCompatibleWithCategory('viewpoint', 'attractions')).toBe(true);
  });
});
