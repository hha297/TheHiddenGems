import type { PublicDocContent } from '../types';
import { getPublicDocMeta } from '@/config/site-public-info';

const docMeta = getPublicDocMeta('pages');

export const aboutContent: PublicDocContent = {
  slug: 'about',
  title: 'About The Hidden Gems',
  description:
    'What The Hidden Gems is, why community geography matters, and how Places and Posts work together on a global discovery map.',
  eyebrow: 'Our story',
  intro:
    'The Hidden Gems is a community-powered global map for discovering places worth knowing — from scenic trails and neighbourhood cafés to reliable workshops, affordable shops, and locally loved corners that rarely trend elsewhere.',
  updated: docMeta.updated,
  version: docMeta.version,
  sections: [
    {
      id: 'introduction',
      title: 'Introduction',
      blocks: [
        {
          type: 'p',
          text: 'People discover interesting, useful, beautiful, unusual, or valuable places every day. Much of that knowledge still lives in group chats, forgotten social posts, word of mouth, or outdated directories. The Hidden Gems brings those discoveries onto a map so location becomes the shared reference point.',
        },
        {
          type: 'p',
          text: 'The product is not limited to tourist attractions. A place can be worth discovering because it is beautiful, unusual, affordable, convenient, useful, reliable, interesting, or loved by local people.',
        },
        {
          type: 'ul',
          items: [
            'Map-first discovery powered by Mapbox on the web.',
            'Community Places and Posts stored in Supabase with row-level security.',
            'Signed Cloudinary uploads for photos contributors choose to share.',
            'Sign-in with email, Google, or GitHub — browsing public content works without an account.',
          ],
        },
      ],
    },
    {
      id: 'mission',
      title: 'Our mission',
      blocks: [
        {
          type: 'p',
          text: 'Our mission is to make valuable local knowledge easier to discover, share, and return to — worldwide. Useful tips are often scattered; we aim to organise them geographically so the next explorer can find them when it matters.',
        },
        {
          type: 'callout',
          tone: 'info',
          title: 'What we optimise for',
          text: 'Meaningful discovery: opening a Place, reading real context, saving it, or using it for navigation — not empty map impressions.',
        },
      ],
    },
    {
      id: 'different',
      title: 'What makes The Hidden Gems different',
      blocks: [
        {
          type: 'ul',
          items: [
            'Map-first discovery instead of account-first feeds.',
            'Community-generated experiences tied to real coordinates.',
            'Broad place categories beyond tourism.',
            'Multiple independent contributions on a single Place.',
            'Public place pages and personal collections where visibility allows.',
          ],
        },
        {
          type: 'p',
          text: 'We do not verify every recommendation or guarantee accuracy. Experiences are contributed by people; context, dates, and photos help you judge them.',
        },
      ],
    },
    {
      id: 'places-posts',
      title: 'Places and Posts',
      blocks: [
        {
          type: 'p',
          text: 'The product model separates permanent geography from individual stories.',
        },
        {
          type: 'table',
          headers: ['Concept', 'Meaning'],
          rows: [
            ['Place', 'A geographic location or point of interest on the map — the shared anchor.'],
            ['Post', 'A contribution, recommendation, or experience attached to that Place.'],
          ],
        },
        {
          type: 'p',
          text: 'One Place may have many Posts from different people. The location stays fixed while the community layer grows over time.',
        },
      ],
    },
    {
      id: 'community',
      title: 'A community built on real experiences',
      blocks: [
        {
          type: 'ul',
          items: [
            'Honest recommendations from first-hand use where possible.',
            'Respectful interaction — critique places, not people.',
            'Accurate pins, names, and descriptions.',
            'Respect for local communities, private property, and platform policy on residential privacy.',
            'Keeping information useful and current by editing or reporting outdated details.',
          ],
        },
      ],
    },
    {
      id: 'not',
      title: 'What The Hidden Gems is not',
      blocks: [
        {
          type: 'ul',
          items: [
            'A booking platform, rental marketplace, or payment intermediary.',
            'A guarantee of business quality, safety, or availability.',
            'An official source of opening hours, prices, or travel advisories.',
            'A replacement for emergency or government safety information.',
          ],
        },
        {
          type: 'callout',
          tone: 'note',
          title: 'Discovery, not commerce',
          text: 'The current product does not process bookings or payments. Recommendations reflect community opinion, not sponsored inventory.',
        },
      ],
    },
    {
      id: 'principles',
      title: 'Our principles',
      blocks: [
        {
          type: 'ol',
          items: [
            'Authenticity — share what you genuinely know.',
            'Respect — for people, places, and privacy.',
            'Transparency — distinguish experience from fact where it matters.',
            'Privacy — especially around homes and sensitive locations (platform policy).',
            'Useful discovery — accuracy and context over hype.',
            'Community contribution — many voices, one map.',
          ],
        },
      ],
    },
    {
      id: 'explore-contribute',
      title: 'Explore and contribute',
      blocks: [
        {
          type: 'p',
          text: 'Guests can open the map, search, filter by category, and read public Place pages. Creating Places, publishing Posts, saving, liking, following, and building collections requires a free account.',
        },
        {
          type: 'ul',
          items: [
            'Explore the map from the home experience.',
            'Create an account with email or supported OAuth providers.',
            'Add a Place when you have verified or experienced a location worth sharing.',
          ],
        },
      ],
    },
  ],
  related: [
    { href: '/how-it-works', label: 'How it works' },
    { href: '/community-guidelines', label: 'Community guidelines' },
    { href: '/help', label: 'Help center' },
    { href: '/contact', label: 'Contact' },
  ],
};