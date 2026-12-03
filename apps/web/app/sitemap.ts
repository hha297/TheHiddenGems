import type { MetadataRoute } from 'next';

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? 'https://thehiddengems.net';

export default function sitemap(): MetadataRoute.Sitemap {
  const routes = [
    '',
    '/about',
    '/how-it-works',
    '/help',
    '/contact',
    '/community-guidelines',
    '/terms',
    '/privacy',
    '/cookies',
    '/sign-in',
    '/sign-up',
  ];

  const lastModified = new Date();

  return routes.map((path) => ({
    url: `${siteUrl}${path}`,
    lastModified,
    changeFrequency: path === '' ? 'daily' : 'monthly',
    priority: path === '' ? 1 : 0.6,
  }));
}
