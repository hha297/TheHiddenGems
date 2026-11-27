/** WGS84 latitude/longitude coordinate. */
export type Coordinates = {
  latitude: number;
  longitude: number;
};

/** Geographic bounding box for viewport queries (south-west → north-east). */
export type GeoBounds = {
  southWest: Coordinates;
  northEast: Coordinates;
};

export type GeoPoint = Coordinates & {
  /** Optional altitude in meters. */
  altitude?: number;
};
