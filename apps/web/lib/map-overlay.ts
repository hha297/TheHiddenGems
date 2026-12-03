/**
 * Shared map chrome insets so filter chips, banners, and control stacks
 * stay clear of each other across breakpoints.
 *
 * Mobile: compact category + filters triggers top-left; tools top-right.
 * md+: horizontal category rail clears the right tool column.
 */
export const MAP_OVERLAY = {
  /** Category / filter chrome */
  toolbar:
    'pointer-events-none absolute top-1.5 left-3 z-[20] md:top-2 md:left-4 md:right-16',
  /** Contribute pick-location banner */
  banner:
    'pointer-events-none absolute top-3 left-3 right-14 z-[35] md:top-4 md:left-4 md:right-16',
  /** Zoom / locate / layers / view toggle — right vertical column */
  controls:
    'pointer-events-none absolute top-3 right-3 z-[32] flex flex-col items-end gap-2 md:top-4 md:right-4',
} as const;
