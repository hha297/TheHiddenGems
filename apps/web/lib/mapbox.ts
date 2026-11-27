import { createMapProviderConfig } from '@hiddengems/api/mapbox';
import { getPublicEnv } from './env';

export function getMapProviderConfig() {
  const env = getPublicEnv();
  return createMapProviderConfig(env.mapboxAccessToken);
}
