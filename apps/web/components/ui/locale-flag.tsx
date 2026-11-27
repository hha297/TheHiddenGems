import type { ReactNode } from 'react';
import type { AppLocale } from '@hiddengems/i18n';
import { cn } from '@/lib/utils';

/**
 * Inline SVG flags — Windows often renders emoji flags as "GB"/"FI" text.
 * Natural 3:2 ratio so the full flag stays readable.
 */
export function LocaleFlag({
  locale,
  className,
  title,
}: {
  locale: AppLocale;
  className?: string;
  title?: string;
}) {
  return (
    <span
      className={cn(
        'inline-block h-[14px] w-[21px] shrink-0 overflow-hidden rounded-[2px] bg-[var(--color-surface-soft)] shadow-[inset_0_0_0_1px_rgba(0,0,0,0.08)]',
        className,
      )}
      title={title}
      aria-hidden={title ? undefined : true}
    >
      {FLAG_SVG[locale]}
    </span>
  );
}

/** Full rectangular flags — viewBox matches each flag's real aspect ratio. */
const FLAG_SVG: Record<AppLocale, ReactNode> = {
  en: (
    <svg viewBox="0 0 60 30" className="block h-full w-full" preserveAspectRatio="none" xmlns="http://www.w3.org/2000/svg">
      <rect width="60" height="30" fill="#012169" />
      <path d="M0 0 L60 30 M60 0 L0 30" stroke="#fff" strokeWidth="6" />
      <path d="M0 0 L60 30 M60 0 L0 30" stroke="#C8102E" strokeWidth="2.5" />
      <path d="M30 0 V30 M0 15 H60" stroke="#fff" strokeWidth="10" />
      <path d="M30 0 V30 M0 15 H60" stroke="#C8102E" strokeWidth="6" />
    </svg>
  ),
  fi: (
    <svg viewBox="0 0 18 11" className="block h-full w-full" preserveAspectRatio="none" xmlns="http://www.w3.org/2000/svg">
      <rect width="18" height="11" fill="#fff" />
      <rect x="5" width="3" height="11" fill="#002F6C" />
      <rect y="4" width="18" height="3" fill="#002F6C" />
    </svg>
  ),
  sv: (
    <svg viewBox="0 0 16 10" className="block h-full w-full" preserveAspectRatio="none" xmlns="http://www.w3.org/2000/svg">
      <rect width="16" height="10" fill="#006AA7" />
      <rect x="5" width="2" height="10" fill="#FECC00" />
      <rect y="4" width="16" height="2" fill="#FECC00" />
    </svg>
  ),
  vi: (
    <svg viewBox="0 0 30 20" className="block h-full w-full" preserveAspectRatio="none" xmlns="http://www.w3.org/2000/svg">
      <rect width="30" height="20" fill="#DA251D" />
      <polygon
        fill="#FFFF00"
        points="15,4 16.2,7.8 20.2,7.8 17,10.2 18.2,14 15,11.6 11.8,14 13,10.2 9.8,7.8 13.8,7.8"
      />
    </svg>
  ),
};
