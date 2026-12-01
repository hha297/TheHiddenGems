/**
 * Shared Flexbox layout for icon + label groups (buttons, chips, badges, links).
 * True vertical center; icon matches text size.
 * JetBrains Mono caps sit optically low — lift children 1px.
 */
export const iconLabelClass =
  'inline-flex items-center justify-center gap-1.5 leading-none [&_svg]:block [&_svg]:size-[1.25em] [&_svg]:shrink-0 [&>span]:-translate-y-px [&_svg]:-translate-y-px';

/** Same as iconLabelClass but start-aligned (filters, menu rows, meta lines). */
export const iconLabelStartClass =
  'inline-flex items-center justify-start gap-1.5 leading-none [&_svg]:block [&_svg]:size-[1.25em] [&_svg]:shrink-0 [&>span]:-translate-y-px [&_svg]:-translate-y-px';
