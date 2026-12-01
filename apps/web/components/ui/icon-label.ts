/**
 * Shared Flexbox layout for icon + label groups (buttons, chips, badges, links).
 * Centers the group’s children on both axes; icon size tracks the local font-size.
 */
export const iconLabelClass =
  'inline-flex items-center justify-center gap-1.5 leading-none [&_svg]:size-[1em] [&_svg]:shrink-0';

/** Same as iconLabelClass but start-aligned (filters, menu rows, meta lines). */
export const iconLabelStartClass =
  'inline-flex items-center justify-start gap-1.5 leading-none [&_svg]:size-[1em] [&_svg]:shrink-0';
