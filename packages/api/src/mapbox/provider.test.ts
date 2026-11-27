import { describe, expect, it } from 'vitest';
import { createMapProviderConfig, DEFAULT_MAPBOX_STYLES } from './provider.js';

describe('map provider config', () => {
  it('exposes the expected map styles', () => {
    const config = createMapProviderConfig('pk.test');
    expect(config.defaultStyle).toBe('standard');
    expect(Object.keys(config.styles)).toEqual(Object.keys(DEFAULT_MAPBOX_STYLES));
    expect(config.styles['satellite-streets'].label).toContain('labels');
  });
});
