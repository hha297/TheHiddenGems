import type { PublicDocContent } from '../types';
import { getPrimaryContactEmail, getPublicDocMeta } from '@/config/site-public-info';

const docMeta = getPublicDocMeta('cookies');
const contactEmail = getPrimaryContactEmail();

export const cookiesContent: PublicDocContent = {
  slug: 'cookies',
  title: 'Cookie policy',
  description:
    'Cookies and similar browser storage used by The Hidden Gems web app today — no marketing analytics SDK.',
  eyebrow: 'Legal',
  intro:
    'This policy describes cookies and comparable technologies actually used by the current web application. We do not ship third-party marketing analytics or advertising pixels in the product code audited for this version.',
  updated: docMeta.updated,
  version: docMeta.version,
  sections: [
    {
      id: 'what',
      title: 'What cookies and similar technologies are',
      blocks: [
        {
          type: 'p',
          text: 'Cookies are small text files stored by your browser. We also use localStorage and session storage for preferences and optional UX state. Together these technologies help the site function and remember choices.',
        },
      ],
    },
    {
      id: 'why',
      title: 'Why we use them',
      blocks: [
        {
          type: 'ul',
          items: [
            'Keep you signed in via Supabase authentication cookies managed by @supabase/ssr.',
            'Remember theme (light/dark) and locale selections.',
            'Store optional last-map location when you opt in.',
            'Store introductory or one-time UX flags where implemented.',
          ],
        },
      ],
    },
    {
      id: 'necessary',
      title: 'Strictly necessary',
      blocks: [
        {
          type: 'p',
          text: 'Authentication session cookies (or equivalent storage) are required to maintain a signed-in session securely over HTTPS. Without them, account features cannot work.',
        },
      ],
    },
    {
      id: 'preferences',
      title: 'Preference and functionality',
      blocks: [
        {
          type: 'p',
          text: 'Theme and language preferences are stored locally so the interface matches your choices. Optional location opt-in keys may remember a map viewport — not a server-side location history.',
        },
      ],
    },
    {
      id: 'analytics',
      title: 'Analytics and advertising',
      blocks: [
        {
          type: 'callout',
          tone: 'note',
          title: 'Not in current build',
          text: 'No marketing analytics SDK is integrated in the web app for this version. If optional analytics are introduced later, this policy and any consent UI will be updated first.',
        },
      ],
    },
    {
      id: 'third-party',
      title: 'Third-party requests',
      blocks: [
        {
          type: 'p',
          text: 'Loading Mapbox maps or Cloudinary media may cause your browser to contact those providers, which may set their own technical cookies or process IP addresses under their policies.',
        },
        {
          type: 'p',
          text: 'Google and GitHub OAuth sign-in flows use those providers’ domains during authentication.',
        },
      ],
    },
    {
      id: 'inventory',
      title: 'Storage inventory (verified categories)',
      blocks: [
        {
          type: 'table',
          headers: ['Category', 'Provider / scope', 'Purpose', 'Duration'],
          rows: [
            ['Auth session', 'Supabase (first-party cookies via app)', 'Secure sign-in', 'Session / refresh per Supabase settings'],
            ['Theme', 'Browser localStorage', 'UI theme', 'Until cleared'],
            ['Locale', 'Browser localStorage', 'Language choice', 'Until cleared'],
            ['Map location opt-in', 'Browser localStorage', 'Optional last viewport', 'Until cleared or revoked'],
            ['Intro / UX flags', 'Browser localStorage', 'One-time hints', 'Until cleared'],
            ['Map tiles & APIs', 'Mapbox', 'Render maps', 'Per Mapbox policy'],
            ['Media CDN', 'Cloudinary', 'Deliver images', 'Per Cloudinary policy'],
          ],
        },
        {
          type: 'p',
          text: 'Exact cookie names vary by Supabase release and hosting; audit production in the browser developer tools before publishing a name-level inventory.',
        },
      ],
    },
    {
      id: 'manage',
      title: 'How to manage preferences',
      blocks: [
        {
          type: 'ul',
          items: [
            'Change theme and locale from navigation controls.',
            'Sign out to end the authenticated session.',
            'Clear site data in browser settings to remove local preferences.',
            'Block third-party cookies in the browser if you wish to limit Mapbox or CDN cookies (may break maps or images).',
          ],
        },
        {
          type: 'p',
          text: 'No cookie consent banner is required solely for the essential and preference storage described here while non-essential tracking remains absent.',
        },
        ...(contactEmail
          ? [
              {
                type: 'p' as const,
                text: `Questions about cookies or similar technologies: ${contactEmail}.`,
              },
            ]
          : []),
      ],
    },
    {
      id: 'changes',
      title: 'Changes',
      blocks: [
        {
          type: 'p',
          text: 'We update this page when storage practices change. Material changes will be reflected in the updated date and version on this page.',
        },
      ],
    },
  ],
  related: [
    { href: '/privacy', label: 'Privacy policy' },
    { href: '/terms', label: 'Terms of service' },
    { href: '/contact', label: 'Contact' },
  ],
};