import type { MetadataRoute } from 'next';

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? 'https://thehiddengems.net';

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: '*',
      allow: '/',
      disallow: ['/admin', '/api/', '/settings', '/notifications', '/feed'],
    },
    sitemap: `${siteUrl}/sitemap.xml`,
  };
}
