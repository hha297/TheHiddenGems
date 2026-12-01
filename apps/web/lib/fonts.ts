import { Darker_Grotesque, Tiny5 } from 'next/font/google';

/**
 * Web typefaces (swap constructors here only).
 * - primary → UI / body (`--font-sans-face`, use `font-sans`) → Darker Grotesque
 * - logo → brand wordmark (`--font-logo-face`, use `font-logo`)
 */

export const primaryFont = Darker_Grotesque({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700', '800', '900'],
  variable: '--font-sans-face',
  display: 'swap',
});

export const logoFont = Tiny5({
  weight: ['400'],
  variable: '--font-logo-face',
  display: 'swap',
});
