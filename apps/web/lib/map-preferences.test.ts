import { describe, expect, it } from 'vitest';
import { formatDistanceMeters } from './map-preferences';

describe('formatDistanceMeters', () => {
  it('formats kilometers for larger distances', () => {
    expect(formatDistanceMeters(2500, 'en', 'km')).toMatch(/2\.5/);
  });

  it('formats meters for short distances', () => {
    expect(formatDistanceMeters(120, 'en', 'km')).toMatch(/120/);
  });

  it('formats miles when preferred', () => {
    expect(formatDistanceMeters(1609.344, 'en', 'mi')).toMatch(/1/);
  });
});
