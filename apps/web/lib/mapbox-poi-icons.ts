import type { ComponentType } from 'react';
import {
  Beer,
  Building2,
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
  Trees,
  UtensilsCrossed,
  Wine,
  type LucideProps,
} from 'lucide-react';

/**
 * Map Mapbox / OSM POI class, type, or maki icon names to Lucide icons.
 * Falls back to MapPin for unknown categories.
 */
const POI_ICON_BY_KEY: Record<string, ComponentType<LucideProps>> = {
  // Food & drink
  restaurant: UtensilsCrossed,
  food: UtensilsCrossed,
  fast_food: UtensilsCrossed,
  sushi: UtensilsCrossed,
  pizza: UtensilsCrossed,
  cafe: Coffee,
  coffee: Coffee,
  bar: Beer,
  pub: Beer,
  nightlife: Wine,
  // Lodging
  hotel: Hotel,
  lodging: Hotel,
  hostel: Hotel,
  motel: Hotel,
  // Fitness / health
  fitness_centre: Dumbbell,
  fitness: Dumbbell,
  gym: Dumbbell,
  sports: Dumbbell,
  pitch: Dumbbell,
  hospital: Pill,
  clinic: Pill,
  pharmacy: Pill,
  dentist: Pill,
  doctors: Pill,
  // Shopping
  shop: ShoppingBag,
  shopping: ShoppingBag,
  supermarket: ShoppingBag,
  mall: ShoppingBag,
  clothing_store: ShoppingBag,
  marketplace: ShoppingBag,
  // Culture
  museum: Landmark,
  gallery: Landmark,
  art: Landmark,
  theatre: Landmark,
  cinema: Landmark,
  landmark: Landmark,
  monument: Landmark,
  historic: Landmark,
  castle: Landmark,
  place_of_worship: Landmark,
  church: Landmark,
  // Nature
  park: Trees,
  garden: Trees,
  nature: Trees,
  picnic_site: Trees,
  viewpoint: Mountain,
  mountain: Mountain,
  // Education / civic
  school: School,
  university: School,
  college: School,
  library: School,
  townhall: Building2,
  government: Building2,
  // Transport / services
  parking: ParkingCircle,
  fuel: Fuel,
  gas: Fuel,
  bank: Building2,
  atm: Building2,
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

/**
 * Resolve a Lucide icon for an external Mapbox POI.
 */
export function getMapboxPoiIcon(
  input: MapboxPoiCategoryInput,
): ComponentType<LucideProps> {
  const props = input.properties ?? null;
  const candidates = [
    input.maki,
    input.class,
    input.type,
    input.category,
    readProp(props, 'maki'),
    readProp(props, 'class'),
    readProp(props, 'type'),
    readProp(props, 'category'),
    readProp(props, 'category_en'),
    readProp(props, 'filter'),
    readProp(props, 'mode'),
  ];

  for (const raw of candidates) {
    const key = normalizeKey(raw);
    if (key && POI_ICON_BY_KEY[key]) return POI_ICON_BY_KEY[key]!;
    // Partial matches e.g. "fast_food_restaurant"
    if (key.includes('restaurant') || key.includes('food') || key.includes('sushi')) {
      return UtensilsCrossed;
    }
    if (key.includes('cafe') || key.includes('coffee')) return Coffee;
    if (key.includes('hotel') || key.includes('lodging')) return Hotel;
    if (key.includes('museum')) return Landmark;
    if (key.includes('park') || key.includes('garden')) return Trees;
    if (key.includes('shop') || key.includes('store') || key.includes('supermarket')) {
      return ShoppingBag;
    }
    if (key.includes('gym') || key.includes('fitness')) return Dumbbell;
    if (key.includes('book') || key.includes('library')) return School;
    if (key.includes('beauty') || key.includes('nail') || key.includes('salon')) return ShoppingBag;
    if (key.includes('parking')) return ParkingCircle;
  }

  return MapPin;
}

/** Human-readable category label from Mapbox properties (best-effort). */
export function getMapboxPoiCategoryLabel(input: MapboxPoiCategoryInput): string | null {
  const props = input.properties ?? null;
  const raw =
    input.category ||
    input.type ||
    input.class ||
    input.maki ||
    readProp(props, 'category_en') ||
    readProp(props, 'category') ||
    readProp(props, 'type') ||
    readProp(props, 'class') ||
    readProp(props, 'maki');
  if (!raw?.trim()) return null;
  return raw
    .trim()
    .replace(/[_-]+/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase());
}
