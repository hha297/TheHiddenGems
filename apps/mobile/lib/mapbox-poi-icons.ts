import type { ComponentType } from 'react';
import type { MapStyleId } from '@hiddengems/types';
import {
  Beer,
  Bike,
  Building2,
  Bus,
  Coffee,
  Dumbbell,
  Fuel,
  Hotel,
  Landmark,
  MapPin,
  Mountain,
  ParkingCircle,
  Pill,
  School,
  ShoppingBag,
  TrainFront,
  Trees,
  UtensilsCrossed,
  Wine,
  type LucideProps,
} from 'lucide-react-native';

/**
 * Map Mapbox / OSM POI class, type, or maki icon names to Lucide icons.
 * Prefer exact maki/class; grocery before generic "food".
 */
const POI_ICON_BY_KEY: Record<string, ComponentType<LucideProps>> = {
  restaurant: UtensilsCrossed,
  food: UtensilsCrossed,
  fast_food: UtensilsCrossed,
  food_and_drink: UtensilsCrossed,
  sushi: UtensilsCrossed,
  pizza: UtensilsCrossed,
  cafe: Coffee,
  coffee: Coffee,
  bar: Beer,
  pub: Beer,
  nightlife: Wine,
  hotel: Hotel,
  lodging: Hotel,
  hostel: Hotel,
  motel: Hotel,
  fitness_centre: Dumbbell,
  fitness_center: Dumbbell,
  fitness: Dumbbell,
  gym: Dumbbell,
  sports: Dumbbell,
  pitch: Dumbbell,
  hospital: Pill,
  clinic: Pill,
  pharmacy: Pill,
  dentist: Pill,
  doctor: Pill,
  doctors: Pill,
  medical: Pill,
  shop: ShoppingBag,
  shopping: ShoppingBag,
  supermarket: ShoppingBag,
  grocery: ShoppingBag,
  convenience: ShoppingBag,
  mall: ShoppingBag,
  clothing_store: ShoppingBag,
  marketplace: ShoppingBag,
  food_and_drink_stores: ShoppingBag,
  store_like: ShoppingBag,
  museum: Landmark,
  gallery: Landmark,
  art: Landmark,
  theatre: Landmark,
  theater: Landmark,
  cinema: Landmark,
  arts_and_entertainment: Landmark,
  landmark: Landmark,
  monument: Landmark,
  historic: Landmark,
  castle: Landmark,
  place_of_worship: Landmark,
  church: Landmark,
  park: Trees,
  garden: Trees,
  nature: Trees,
  picnic_site: Trees,
  park_like: Trees,
  viewpoint: Mountain,
  mountain: Mountain,
  school: School,
  university: School,
  college: School,
  library: School,
  education: School,
  townhall: Building2,
  government: Building2,
  parking: ParkingCircle,
  fuel: Fuel,
  gas: Fuel,
  bank: Building2,
  atm: Building2,
  commercial_services: Building2,
  bus: Bus,
  bus_stop: Bus,
  rail: TrainFront,
  rail_metro: TrainFront,
  metro_rail: TrainFront,
  rail_light: TrainFront,
  light_rail: TrainFront,
  tram: TrainFront,
  train: TrainFront,
  station: TrainFront,
  ferry: Bus,
  bicycle: Bike,
  bicycle_share: Bike,
  bike: Bike,
  bike_share: Bike,
  aerialway: Mountain,
  gondola: Mountain,
  funicular: Mountain,
};

/**
 * Category → color family (shared across styles). Hex comes from `PALETTE_BY_STYLE`.
 */
type ChipFamily =
  | 'food'
  | 'cafe'
  | 'shop'
  | 'park'
  | 'arts'
  | 'lodging'
  | 'sport'
  | 'medical'
  | 'education'
  | 'commercial'
  | 'motorist'
  | 'civic'
  | 'bus'
  | 'rail'
  | 'bike';

export type PoiChipColors = {
  background: string;
  foreground: string;
  /** Light stroke for near-white discs (skip on dark basemap chips). */
  border?: string;
};

type Chip = PoiChipColors;

const WHITE = '#FFFFFF';
const INK = '#1F2937';
const LIGHT_BORDER = 'rgba(15, 23, 42, 0.18)';

const chip = (
  background: string,
  foreground: string = WHITE,
  opts?: { border?: boolean },
): Chip => ({
  background,
  foreground,
  ...(opts?.border ? { border: LIGHT_BORDER } : {}),
});

const FAMILY_BY_KEY: Record<string, ChipFamily> = {
  restaurant: 'food',
  food: 'food',
  fast_food: 'food',
  food_and_drink: 'food',
  bar: 'food',
  pub: 'food',
  beer: 'food',
  nightlife: 'food',
  // Cafe/bakery share food_and_drink tint on Standard / streets.
  cafe: 'cafe',
  coffee: 'cafe',
  bakery: 'cafe',
  shop: 'shop',
  shopping: 'shop',
  supermarket: 'shop',
  grocery: 'shop',
  convenience: 'shop',
  mall: 'shop',
  marketplace: 'shop',
  clothing_store: 'shop',
  food_and_drink_stores: 'shop',
  store_like: 'shop',
  florist: 'shop',
  garden_centre: 'shop',
  garden_center: 'shop',
  park: 'park',
  garden: 'park',
  viewpoint: 'park',
  park_like: 'park',
  picnic_site: 'park',
  dog_park: 'park',
  museum: 'arts',
  gallery: 'arts',
  theatre: 'arts',
  theater: 'arts',
  cinema: 'arts',
  arts_and_entertainment: 'arts',
  art: 'arts',
  historic: 'arts',
  landmark: 'arts',
  monument: 'arts',
  castle: 'arts',
  hotel: 'lodging',
  lodging: 'lodging',
  hostel: 'lodging',
  motel: 'lodging',
  fitness_centre: 'sport',
  fitness_center: 'sport',
  gym: 'sport',
  sport: 'sport',
  sports: 'sport',
  sport_and_leisure: 'sport',
  pitch: 'sport',
  hospital: 'medical',
  pharmacy: 'medical',
  medical: 'medical',
  doctor: 'medical',
  dentist: 'medical',
  clinic: 'medical',
  school: 'education',
  university: 'education',
  college: 'education',
  library: 'education',
  education: 'education',
  // Standard/streets: commercial_services + motorist + lodging share purple.
  bank: 'commercial',
  atm: 'commercial',
  commercial_services: 'commercial',
  post: 'commercial',
  gardener: 'commercial',
  laundry: 'commercial',
  fuel: 'motorist',
  parking: 'motorist',
  parking_garage: 'motorist',
  motorist: 'motorist',
  taxi: 'motorist',
  car: 'motorist',
  car_rental: 'motorist',
  car_repair: 'motorist',
  charging_station: 'motorist',
  // Transit stop labels (streets-v8 `transit_stop_label` maki/mode).
  bus: 'bus',
  bus_stop: 'bus',
  ferry: 'bus',
  rail: 'rail',
  rail_metro: 'rail',
  rail_light: 'rail',
  train: 'rail',
  station: 'rail',
  metro_rail: 'rail',
  light_rail: 'rail',
  tram: 'rail',
  monorail: 'rail',
  bicycle: 'bike',
  bicycle_share: 'bike',
  bike: 'bike',
  bike_share: 'bike',
  aerialway: 'rail',
  gondola: 'rail',
  funicular: 'rail',
  townhall: 'civic',
  government: 'civic',
  public_facilities: 'civic',
  place_of_worship: 'civic',
  religion: 'civic',
  church: 'civic',
};

/**
 * Hex from Mapbox style `poi-label` / `transit-label` expressions
 * (Standard daytime / outdoors-v12 / satellite-streets-v12 / light+dark mono).
 */
const PALETTE_BY_STYLE: Record<MapStyleId, Record<ChipFamily, Chip>> = {
  // Standard default theme @ brightness 0.3
  standard: {
    food: chip('#F57A00'),
    cafe: chip('#F57A00'),
    shop: chip('#2D87E1'),
    park: chip('#267915'),
    arts: chip('#F042B6'),
    lodging: chip('#664CE6'),
    sport: chip('#1891AA'),
    medical: chip('#F53D3D'),
    education: chip('#916130'),
    commercial: chip('#664CE6'),
    motorist: chip('#664CE6'),
    civic: chip('#586E84'),
    bus: chip('#2563EB'),
    rail: chip('#0F766E'),
    bike: chip('#059669'),
  },
  // light-v11: single gray POI tint
  light: {
    food: chip('#9D9E9F'),
    cafe: chip('#9D9E9F'),
    shop: chip('#9D9E9F'),
    park: chip('#9D9E9F'),
    arts: chip('#9D9E9F'),
    lodging: chip('#9D9E9F'),
    sport: chip('#9D9E9F'),
    medical: chip('#9D9E9F'),
    education: chip('#9D9E9F'),
    commercial: chip('#9D9E9F'),
    motorist: chip('#9D9E9F'),
    civic: chip('#9D9E9F'),
    bus: chip('#9D9E9F'),
    rail: chip('#9D9E9F'),
    bike: chip('#9D9E9F'),
  },
  // outdoors-v12 text-color match (most classes → default mauve-gray)
  outdoors: {
    food: chip('#AE6E13'),
    cafe: chip('#AE6E13'),
    shop: chip('#6B575E'),
    park: chip('#225309'),
    arts: chip('#6B575E'),
    lodging: chip('#6B575E'),
    sport: chip('#27619B'),
    medical: chip('#AF422C'),
    education: chip('#72471D'),
    commercial: chip('#6B575E'),
    motorist: chip('#6B575E'),
    civic: chip('#6B575E'),
    bus: chip('#27619B'),
    rail: chip('#1E3A5F'),
    bike: chip('#225309'),
  },
  // dark-v11: single gray — no light border
  dark: {
    food: chip('#878787'),
    cafe: chip('#878787'),
    shop: chip('#878787'),
    park: chip('#878787'),
    arts: chip('#878787'),
    lodging: chip('#878787'),
    sport: chip('#878787'),
    medical: chip('#878787'),
    education: chip('#878787'),
    commercial: chip('#878787'),
    motorist: chip('#878787'),
    civic: chip('#878787'),
    bus: chip('#878787'),
    rail: chip('#878787'),
    bike: chip('#878787'),
  },
  // satellite-streets-v12: white POIs + pale transit cyan; bordered light discs
  satellite: {
    food: chip('#FFFFFF', INK, { border: true }),
    cafe: chip('#FFFFFF', INK, { border: true }),
    shop: chip('#FFFFFF', INK, { border: true }),
    park: chip('#BFFFB2', INK, { border: true }),
    arts: chip('#FFFFFF', INK, { border: true }),
    lodging: chip('#FFFFFF', INK, { border: true }),
    sport: chip('#FFFFFF', INK, { border: true }),
    medical: chip('#FFB2B2', INK, { border: true }),
    education: chip('#FFD9B2', INK, { border: true }),
    commercial: chip('#FFFFFF', INK, { border: true }),
    motorist: chip('#FFFFFF', INK, { border: true }),
    civic: chip('#FFFFFF', INK, { border: true }),
    // transit-label ≈ hsl(204, 100%, 80%)
    bus: chip('#99D6FF', INK, { border: true }),
    rail: chip('#7EC8FF', INK, { border: true }),
    bike: chip('#99D6FF', INK, { border: true }),
  },
};
function normalizeKey(value: string | null | undefined): string {
  if (!value) return '';
  return value.trim().toLowerCase().replace(/[\s-]+/g, '_');
}

export type MapboxPoiCategoryInput = {
  class?: string | null;
  type?: string | null;
  maki?: string | null;
  category?: string | null;
  /** Raw Mapbox feature properties bag. */
  properties?: Record<string, unknown> | null;
};

function readProp(props: Record<string, unknown> | null | undefined, key: string): string | null {
  if (!props) return null;
  const value = props[key];
  return typeof value === 'string' ? value : null;
}

/** Icon identity — maki first; transit `mode` before generic class/type. */
function iconCandidateKeys(input: MapboxPoiCategoryInput): string[] {
  const props = input.properties ?? null;
  const raw = [
    readProp(props, 'maki'),
    input.maki,
    // streets-v8 transit_stop_label: bus / rail / metro_rail / bicycle / …
    readProp(props, 'mode'),
    readProp(props, 'class'),
    input.class,
    readProp(props, 'type'),
    input.type,
    readProp(props, 'category'),
    readProp(props, 'category_en'),
    input.category,
  ];
  const out: string[] = [];
  for (const value of raw) {
    const key = normalizeKey(value);
    if (key && !out.includes(key)) out.push(key);
  }
  return out;
}

/**
 * Color identity — `class` first (Standard tints discs by class).
 * maki/type only as fallback so pub≠purple and bank≠shop-blue.
 */
function colorCandidateKeys(input: MapboxPoiCategoryInput): string[] {
  const props = input.properties ?? null;
  const raw = [
    // Transit stops: mode/maki beat generic class when present.
    readProp(props, 'mode'),
    readProp(props, 'maki'),
    input.maki,
    readProp(props, 'class'),
    input.class,
    readProp(props, 'group'),
    readProp(props, 'type'),
    input.type,
    readProp(props, 'category'),
    readProp(props, 'category_en'),
    input.category,
  ];
  const out: string[] = [];
  for (const value of raw) {
    const key = normalizeKey(value);
    if (key && !out.includes(key)) out.push(key);
  }
  return out;
}

function resolveKeyMatch<T>(
  keys: string[],
  exact: Record<string, T>,
  fallback: (key: string) => T | null,
): T | null {
  for (const key of keys) {
    if (exact[key]) return exact[key]!;
  }
  for (const key of keys) {
    const hit = fallback(key);
    if (hit) return hit;
  }
  return null;
}

function iconFromPartialKey(key: string): ComponentType<LucideProps> | null {
  if (
    key.includes('supermarket') ||
    key.includes('grocery') ||
    key.includes('convenience') ||
    key.includes('marketplace') ||
    key.includes('food_and_drink_store') ||
    key.includes('store_like') ||
    key.includes('shop') ||
    key.includes('store') ||
    key.includes('market')
  ) {
    return ShoppingBag;
  }
  if (key.includes('restaurant') || key.includes('sushi') || key.includes('food_and_drink')) {
    return UtensilsCrossed;
  }
  if (key === 'food' || key.startsWith('food_')) return UtensilsCrossed;
  if (key.includes('cafe') || key.includes('coffee')) return Coffee;
  if (key.includes('bar') || key.includes('pub') || key.includes('nightlife')) return Beer;
  if (key.includes('hotel') || key.includes('lodging')) return Hotel;
  if (
    key.includes('museum') ||
    key.includes('theatre') ||
    key.includes('theater') ||
    key.includes('cinema') ||
    key.includes('gallery') ||
    key.includes('arts_and_entertainment')
  ) {
    return Landmark;
  }
  if (key.includes('park') || key.includes('garden')) return Trees;
  if (key.includes('gym') || key.includes('fitness') || key.includes('sport')) return Dumbbell;
  if (key.includes('school') || key.includes('university') || key.includes('library')) {
    return School;
  }
  if (key.includes('parking')) return ParkingCircle;
  if (key.includes('pharmacy') || key.includes('hospital') || key.includes('medical')) {
    return Pill;
  }
  if (key.includes('bank') || key.includes('atm') || key.includes('commercial_services')) {
    return Building2;
  }
  if (key.includes('bicycle') || key.includes('bike')) return Bike;
  if (
    key.includes('rail') ||
    key.includes('train') ||
    key.includes('metro') ||
    key.includes('tram') ||
    key === 'station'
  ) {
    return TrainFront;
  }
  if (key.includes('bus') || key.includes('ferry')) return Bus;
  if (key.includes('book') || key.includes('library')) return School;
  if (key.includes('beauty') || key.includes('nail') || key.includes('salon')) return ShoppingBag;
  return null;
}

function familyFromPartialKey(key: string): ChipFamily | null {
  if (
    key.includes('supermarket') ||
    key.includes('grocery') ||
    key.includes('convenience') ||
    key.includes('marketplace') ||
    key.includes('food_and_drink_store') ||
    key.includes('store_like') ||
    key.includes('garden_centre') ||
    key.includes('garden_center') ||
    key.includes('florist') ||
    key.includes('shop') ||
    key.includes('store') ||
    key.includes('market')
  ) {
    return 'shop';
  }
  // Service "gardener" before park "garden".
  if (key.includes('gardener') || key.includes('commercial_services') || key.includes('bank') || key.includes('atm')) {
    return 'commercial';
  }
  if (
    key.includes('bicycle') ||
    key.includes('bike') ||
    key.includes('cycle')
  ) {
    return 'bike';
  }
  if (
    key.includes('rail') ||
    key.includes('train') ||
    key.includes('metro') ||
    key.includes('tram') ||
    key.includes('subway') ||
    key === 'station'
  ) {
    return 'rail';
  }
  if (key.includes('bus') || key.includes('ferry')) {
    return 'bus';
  }
  if (
    key.includes('taxi') ||
    key.includes('parking') ||
    key.includes('motorist') ||
    key.includes('fuel') ||
    key.includes('charging') ||
    key === 'car' ||
    key.startsWith('car_')
  ) {
    return 'motorist';
  }
  if (
    key.includes('theatre') ||
    key.includes('theater') ||
    key.includes('cinema') ||
    key.includes('museum') ||
    key.includes('gallery') ||
    key.includes('arts_and_entertainment') ||
    key.includes('historic') ||
    key.includes('landmark')
  ) {
    return 'arts';
  }
  if (key.includes('restaurant') || key.includes('sushi') || key.includes('food_and_drink')) {
    return 'food';
  }
  if (key.includes('bar') || key.includes('pub') || key.includes('nightlife') || key.includes('beer')) {
    return 'food';
  }
  if (key === 'food' || key.startsWith('food_')) return 'food';
  if (key.includes('cafe') || key.includes('coffee') || key.includes('bakery')) return 'cafe';
  if (key.includes('hotel') || key.includes('lodging')) return 'lodging';
  if (key.includes('park') || key.includes('garden') || key.includes('viewpoint')) return 'park';
  if (key.includes('gym') || key.includes('fitness') || key.includes('sport')) return 'sport';
  if (key.includes('school') || key.includes('university') || key.includes('education')) {
    return 'education';
  }
  if (key.includes('pharmacy') || key.includes('hospital') || key.includes('medical')) {
    return 'medical';
  }
  return null;
}

function resolveChipFamily(input: MapboxPoiCategoryInput): ChipFamily | null {
  return resolveKeyMatch(colorCandidateKeys(input), FAMILY_BY_KEY, familyFromPartialKey);
}

export function getMapboxPoiIcon(
  input: MapboxPoiCategoryInput,
): ComponentType<LucideProps> {
  return resolveKeyMatch(iconCandidateKeys(input), POI_ICON_BY_KEY, iconFromPartialKey) ?? MapPin;
}

/**
 * Chip colors by POI class + active map style (hand-tuned palettes, not live Mapbox).
 */
export function getMapboxPoiChipColors(
  input: MapboxPoiCategoryInput,
  styleId: MapStyleId = 'standard',
): PoiChipColors | null {
  const family = resolveChipFamily(input);
  if (!family) return null;
  const palette = PALETTE_BY_STYLE[styleId] ?? PALETTE_BY_STYLE.standard;
  return palette[family] ?? null;
}

/**
 * Prefer a stable i18n slug for transit / Mapbox aliases
 * (e.g. tram → light_rail, bus_stop → bus).
 */
function canonicalPoiCategoryKey(key: string): string {
  const aliases: Record<string, string> = {
    bus_stop: 'bus',
    tram: 'light_rail',
    tram_stop: 'light_rail',
    train: 'rail',
    train_station: 'rail',
    railway: 'rail',
    subway: 'metro_rail',
    metro: 'metro_rail',
    underground: 'metro_rail',
    bicycle_share: 'bicycle',
    bike_share: 'bicycle',
    bikeshare: 'bicycle',
    gondola: 'aerialway',
    cable_car: 'aerialway',
    funicular: 'aerialway',
    tourist_information: 'information',
    visitor_centre: 'information',
    visitor_center: 'information',
    tourist_info: 'information',
    visitor_information: 'information',
    toilets: 'toilet',
    restroom: 'toilet',
    restrooms: 'toilet',
    archaeological_site: 'ruins',
  };
  return aliases[key] ?? key;
}

/** Normalized slug for i18n (`map:poi.<slug>`), or null when unknown. */
export function getMapboxPoiCategoryKey(input: MapboxPoiCategoryInput): string | null {
  const props = input.properties ?? null;
  // Transit stops expose `mode` (bus / rail / bicycle) — type/class are often empty.
  const raw =
    readProp(props, 'mode') ||
    readProp(props, 'maki') ||
    input.maki ||
    readProp(props, 'type') ||
    input.type ||
    readProp(props, 'class') ||
    input.class ||
    input.category ||
    readProp(props, 'category_en') ||
    readProp(props, 'category');
  if (!raw?.trim()) return null;
  const key = raw
    .trim()
    .toLowerCase()
    .replace(/[\s-]+/g, '_')
    .replace(/_+/g, '_');
  return canonicalPoiCategoryKey(key);
}

/** Human-readable category label from Mapbox properties (best-effort English fallback). */
export function getMapboxPoiCategoryLabel(input: MapboxPoiCategoryInput): string | null {
  const key = getMapboxPoiCategoryKey(input);
  if (!key) return null;
  return key.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
}
