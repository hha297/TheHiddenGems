import type { ComponentType } from 'react';
import {
  BedDouble,
  Briefcase,
  Coffee,
  HeartPulse,
  Home,
  Landmark,
  MoonStar,
  Palette,
  ShoppingBag,
  Trees,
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
};

export function getCategoryIcon(iconName: string): ComponentType<LucideProps> | null {
  return CATEGORY_ICONS[iconName] ?? null;
}
