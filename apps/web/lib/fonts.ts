import { JetBrains_Mono, Tiny5 } from 'next/font/google';

/**
 * Web typefaces (swap constructors here only).
 * - primary → UI / body (`--font-sans-face`, use `font-sans`) → JetBrains Mono
 * - logo → brand wordmark (`--font-logo-face`, use `font-logo`) → Tiny5
 */

export const primaryFont = JetBrains_Mono({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-sans-face',
  display: 'swap',
});

export const logoFont = Tiny5({
  subsets: ['latin'],
  weight: ['400'],
  variable: '--font-logo-face',
  display: 'swap',
});
