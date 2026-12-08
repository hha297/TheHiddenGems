import { describe, expect, it } from 'vitest';
import { buildItineraryExportText } from './collection-itinerary';

describe('buildItineraryExportText', () => {
  it('formats days and route summary', () => {
    const text = buildItineraryExportText({
      collectionTitle: 'Archipelago weekend',
      metricsSummary: '42 km · 3 h',
      days: [
        { title: 'Day 1 — Coast', dayIndex: 1, placeNames: ['Harbor', 'Cliff'] },
        { title: null, dayIndex: 2, placeNames: ['Forest trail'] },
      ],
    });
    expect(text).toContain('Archipelago weekend');
    expect(text).toContain('Route: 42 km · 3 h');
    expect(text).toContain('Day 1 — Coast');
    expect(text).toContain('  1. Harbor');
    expect(text).toContain('Day 2');
    expect(text).toContain('— Shared from The Hidden Gems');
  });
});
