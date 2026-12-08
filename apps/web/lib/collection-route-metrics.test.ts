import { describe, expect, it } from 'vitest';
import {
  formatDistanceKm,
  formatDurationMinutes,
} from './collection-route-metrics';

describe('route metric formatters', () => {
  it('formats short and long distances', () => {
    expect(formatDistanceKm(420, 'en')).toBe('420 m');
    expect(formatDistanceKm(2450, 'en')).toMatch(/2\.5 km|2,5 km/);
  });

  it('formats durations', () => {
    expect(formatDurationMinutes(45, 'en')).toBe('1 min');
    expect(formatDurationMinutes(3600, 'en')).toBe('1 h');
    expect(formatDurationMinutes(5400, 'en')).toBe('1 h 30 min');
  });
});
