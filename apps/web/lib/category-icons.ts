import type { ComponentType } from 'react';
import {
  BedDouble,
  Binoculars,
  Briefcase,
  Building,
  Building2,
  Bus,
  CalendarDays,
  Coffee,
  Dumbbell,
  Flower2,
  GraduationCap,
  HeartPulse,
  Home,
  Landmark,
  MapPin,
  MoonStar,
  Mountain,
  Palette,
  Route,
  Shield,
  ShoppingBag,
  Store,
  Tent,
  Ticket,
  Trees,
  Waves,
  Wrench,
  type LucideProps,
} from 'lucide-react';

/** Lucide components keyed by `@hiddengems/categories` `icon` names. */
export const CATEGORY_ICONS: Record<string, ComponentType<LucideProps>> = {
  Trees,
  Landmark,
  Coffee,
  BedDouble,
  Palette,
  HeartPulse,
  MoonStar,
  ShoppingBag,
  Wrench,
  Briefcase,
  Home,
  Mountain,
  Waves,
  Tent,
  Route,
  Binoculars,
  Flower2,
  Shield,
  Building2,
  Building,
  Ticket,
  Store,
  Dumbbell,
  GraduationCap,
  CalendarDays,
  Bus,
  MapPin,
};

export function getCategoryIcon(iconName: string): ComponentType<LucideProps> | null {
  return CATEGORY_ICONS[iconName] ?? null;
}

/** Alias for place-type icons (same Lucide name registry). */
export function getPlaceTypeIcon(iconName: string): ComponentType<LucideProps> | null {
  return getCategoryIcon(iconName);
}
