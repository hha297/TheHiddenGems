import localFont from 'next/font/local';

/**
 * Web typefaces (swap constructors here only).
 * - primary → UI / body (`--font-sans-face`, use `font-sans`) → JetBrains Mono
 * - logo → brand wordmark (`--font-logo-face`, use `font-logo`) → Tiny5
 *
 * Hosted under `public/fonts/` (OFL) so production builds do not fetch Google Fonts.
 */

export const primaryFont = localFont({
  src: [
    {
      path: '../public/fonts/JetBrainsMono-Regular.woff2',
      weight: '400',
      style: 'normal',
    },
    {
      path: '../public/fonts/JetBrainsMono-Medium.woff2',
      weight: '500',
      style: 'normal',
    },
    {
      path: '../public/fonts/JetBrainsMono-SemiBold.woff2',
      weight: '600',
      style: 'normal',
    },
    {
      path: '../public/fonts/JetBrainsMono-Bold.woff2',
      weight: '700',
      style: 'normal',
    },
  ],
  variable: '--font-sans-face',
  display: 'swap',
  fallback: ['ui-monospace', 'SFMono-Regular', 'Menlo', 'Monaco', 'Consolas', 'monospace'],
});

export const logoFont = localFont({
  src: [
    {
      path: '../public/fonts/Tiny5-Regular.woff2',
      weight: '400',
      style: 'normal',
    },
  ],
  variable: '--font-logo-face',
  display: 'swap',
  fallback: ['ui-sans-serif', 'system-ui', 'sans-serif'],
});
