import { Bookmark, icons, type LucideIcon } from 'lucide-react';

function pascalToKebab(name: string): string {
  return name
    .replace(/([a-z0-9])([A-Z])/g, '$1-$2')
    .replace(/([A-Z]+)([A-Z][a-z])/g, '$1-$2')
    .toLowerCase();
}

function kebabToPascal(key: string): string {
  return key
    .split('-')
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join('');
}

/** Every Lucide icon, keyed as kebab-case (`map-pin`, `heart`, …). */
export const COLLECTION_ICONS: Record<string, LucideIcon> = Object.fromEntries(
  Object.entries(icons)
    .filter(([name]) => !name.endsWith('Icon'))
    .map(([name, icon]) => [pascalToKebab(name), icon as LucideIcon]),
);

export const COLLECTION_ICON_KEYS = Object.freeze(
  Object.keys(COLLECTION_ICONS).sort((a, b) => a.localeCompare(b)),
);

export type CollectionIconKey = string;

export type CollectionIconCategoryId =
  | 'all'
  | 'essentials'
  | 'places'
  | 'travel'
  | 'nature'
  | 'food'
  | 'culture'
  | 'social'
  | 'lifestyle'
  | 'objects'
  | 'more'
  | 'weather';

export type CollectionIconCategory = {
  id: CollectionIconCategoryId;
  tabIcon: CollectionIconKey;
  icons: readonly CollectionIconKey[];
};

function pickExisting(keys: readonly string[]): CollectionIconKey[] {
  return keys.filter((key) => key in COLLECTION_ICONS);
}

export const COLLECTION_ICON_CATEGORIES: readonly CollectionIconCategory[] = [
  { id: 'all', tabIcon: 'layout-grid', icons: [] },
  {
    id: 'essentials',
    tabIcon: 'sparkles',
    icons: pickExisting([
      'bookmark', 'heart', 'star', 'sparkles', 'gem', 'award', 'trophy', 'medal', 'crown', 'gift',
      'hand-heart', 'heart-handshake', 'flag', 'target', 'zap', 'puzzle', 'ribbon', 'badge-check', 'thumbs-up',
    ]),
  },
  {
    id: 'places',
    tabIcon: 'map-pin',
    icons: pickExisting([
      'map-pin', 'map-pinned', 'map', 'compass', 'globe', 'route', 'landmark', 'building-2', 'home', 'hotel',
      'church', 'castle', 'library', 'school', 'university', 'store', 'factory', 'parking-circle', 'hospital',
      'house', 'warehouse', 'tent',
    ]),
  },
  {
    id: 'travel',
    tabIcon: 'plane',
    icons: pickExisting([
      'plane', 'plane-takeoff', 'plane-landing', 'train-front', 'tram-front', 'bus-front', 'car', 'truck', 'bike',
      'ship', 'sailboat', 'anchor', 'backpack', 'binoculars', 'footprints', 'key-round', 'ticket', 'telescope',
      'tractor', 'luggage', 'navigation',
    ]),
  },
  {
    id: 'nature',
    tabIcon: 'trees',
    icons: pickExisting([
      'trees', 'tree-pine', 'tree-deciduous', 'tree-palm', 'shrub', 'leaf', 'sprout', 'flower-2', 'wheat', 'mountain',
      'mountain-snow', 'waves', 'droplets', 'flame', 'bird', 'fish', 'shell', 'paw-print', 'cat', 'dog', 'feather',
      'rabbit', 'squirrel', 'bug', 'clover',
    ]),
  },
  {
    id: 'food',
    tabIcon: 'coffee',
    icons: pickExisting([
      'coffee', 'utensils-crossed', 'cooking-pot', 'pizza', 'sandwich', 'soup', 'croissant', 'cake', 'cookie', 'candy',
      'ice-cream-cone', 'apple', 'cherry', 'citrus', 'grape', 'egg', 'milk', 'beer', 'wine', 'martini', 'cup-soda',
      'popcorn', 'salad', 'beef', 'carrot', 'banana', 'donut', 'dessert',
    ]),
  },
  {
    id: 'culture',
    tabIcon: 'camera',
    icons: pickExisting([
      'camera', 'images', 'aperture', 'palette', 'film', 'clapperboard', 'music-2', 'mic-2', 'headphones', 'speaker',
      'guitar', 'piano', 'drum', 'theater', 'ferris-wheel', 'roller-coaster', 'balloon', 'party-popper', 'gamepad-2',
      'joystick', 'book-open', 'notebook', 'newspaper', 'lightbulb', 'drama', 'swatch-book', 'ticket',
    ]),
  },
  {
    id: 'social',
    tabIcon: 'share-2',
    icons: pickExisting([
      'share-2', 'send', 'send-horizontal', 'message-circle', 'message-circle-heart', 'message-square', 'messages-square',
      'megaphone', 'at-sign', 'hash', 'link-2', 'mail', 'mail-open', 'inbox', 'bell', 'bell-ring', 'phone-call',
      'voicemail', 'video', 'podcast', 'rss', 'qr-code', 'signal', 'bluetooth', 'cast', 'smartphone', 'tablet', 'bot',
      'users', 'users-round', 'user-round', 'user-plus', 'circle-user', 'contact', 'thumbs-up', 'thumbs-down', 'reply',
      'fingerprint', 'heart', 'hand-heart',
    ]),
  },
  {
    id: 'lifestyle',
    tabIcon: 'dumbbell',
    icons: pickExisting([
      'dumbbell', 'volleyball', 'person-standing', 'eye', 'glasses', 'shirt', 'shopping-bag', 'shopping-cart', 'lamp',
      'sofa', 'hammer', 'wrench', 'pill', 'wifi', 'recycle', 'radio', 'rocket', 'watch', 'bath', 'bed', 'briefcase',
      'stethoscope',
    ]),
  },
  {
    id: 'objects',
    tabIcon: 'package',
    icons: pickExisting([
      'package', 'box', 'archive', 'battery', 'calculator', 'calendar', 'clipboard', 'cog', 'coins', 'credit-card',
      'database', 'diamond', 'dice-5', 'flashlight', 'folder', 'gauge', 'ghost', 'hourglass', 'key-round', 'keyboard',
      'layers', 'lock', 'magnet', 'monitor', 'mouse', 'paperclip', 'pen', 'pencil', 'printer', 'receipt', 'ruler',
      'scissors', 'shield', 'tag', 'timer', 'toy-brick', 'usb', 'wand-sparkles', 'webcam',
    ]),
  },
  {
    id: 'more',
    tabIcon: 'shapes',
    icons: COLLECTION_ICON_KEYS.filter(
      (key) =>
        ![
          'layout-grid', 'sparkles', 'map-pin', 'plane', 'trees', 'coffee', 'camera', 'share-2', 'dumbbell', 'package',
          'shapes', 'sun',
        ].includes(key),
    ),
  },
  {
    id: 'weather',
    tabIcon: 'sun',
    icons: pickExisting([
      'sun', 'sunrise', 'sunset', 'moon-star', 'cloud-sun', 'cloud-rain', 'cloud-snow', 'cloud-drizzle', 'cloud-lightning',
      'cloud-fog', 'cloud-moon', 'snowflake', 'wind', 'umbrella', 'rainbow', 'tornado', 'thermometer',
    ]),
  },
] as const;

export const ALL_COLLECTION_ICONS: readonly CollectionIconKey[] = COLLECTION_ICON_KEYS;

export const COLLECTION_COLOR_KEYS = [
  'forest', 'lime', 'mint', 'sky', 'ocean', 'violet', 'lavender', 'pink', 'rose', 'terracotta', 'coral', 'amber',
  'gold', 'slate', 'charcoal', 'cream', 'white',
] as const;

export type CollectionColorKey = (typeof COLLECTION_COLOR_KEYS)[number];

export const COLLECTION_COLORS: Record<CollectionColorKey, string> = {
  forest: '#174C3C',
  lime: '#7BA83A',
  mint: '#3D9B84',
  sky: '#286B8A',
  ocean: '#1F4E79',
  violet: '#6B5B95',
  lavender: '#8B7CB5',
  pink: '#D4729B',
  rose: '#B83E36',
  terracotta: '#C9784E',
  coral: '#E08A6A',
  amber: '#A86616',
  gold: '#C4A035',
  slate: '#525A4C',
  charcoal: '#2A2F27',
  cream: '#F3F2EA',
  white: '#FFFFFF',
};

const LIGHT_BACKGROUNDS = new Set<CollectionColorKey>([
  'lime', 'mint', 'lavender', 'pink', 'coral', 'gold', 'cream', 'white',
]);

export function isCollectionIconKey(value: string | null | undefined): value is CollectionIconKey {
  return Boolean(value && value in COLLECTION_ICONS);
}

export function isCollectionColorKey(value: string | null | undefined): value is CollectionColorKey {
  return Boolean(value && (COLLECTION_COLOR_KEYS as readonly string[]).includes(value));
}

export function resolveCollectionIcon(key: string | null | undefined): LucideIcon {
  if (key && key in COLLECTION_ICONS) return COLLECTION_ICONS[key]!;
  const pascal = key ? kebabToPascal(key) : '';
  if (pascal && pascal in icons) return icons[pascal as keyof typeof icons] as LucideIcon;
  return Bookmark;
}

export function resolveCollectionColor(key: string | null | undefined): string {
  return isCollectionColorKey(key) ? COLLECTION_COLORS[key] : COLLECTION_COLORS.forest;
}

export function resolveCollectionForeground(key: string | null | undefined): string {
  if (isCollectionColorKey(key) && LIGHT_BACKGROUNDS.has(key)) return '#174C3C';
  return '#FFFFFF';
}

export function iconsForCategory(categoryId: CollectionIconCategoryId): readonly CollectionIconKey[] {
  if (categoryId === 'all') return ALL_COLLECTION_ICONS;
  return COLLECTION_ICON_CATEGORIES.find((c) => c.id === categoryId)?.icons ?? ALL_COLLECTION_ICONS;
}
