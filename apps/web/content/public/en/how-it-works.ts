import type { PublicDocContent } from '../types';
import { getPublicDocMeta } from '@/config/site-public-info';

const docMeta = getPublicDocMeta('pages');

export const howItWorksContent: PublicDocContent = {
  slug: 'how-it-works',
  title: 'How it works',
  description:
    'From guest map browsing to creating Places, sharing Posts, saving favourites, and reporting problems — the full Hidden Gems journey.',
  eyebrow: 'Product guide',
  intro:
    'Browse freely on the global map. Sign in when you want to contribute, save places, follow people, or organise collections. Everything important stays grounded in real Places and community Posts.',
  updated: docMeta.updated,
  version: docMeta.version,
  sections: [
    {
      id: 'discover',
      title: 'Discover the map',
      blocks: [
        {
          type: 'p',
          text: 'Open Explore to pan and zoom the Mapbox map, switch between map and list views where available, search by name or area, and apply category filters from the shared place category catalog.',
        },
        {
          type: 'ul',
          items: [
            'Select a marker or list row to open a public Place detail page.',
            'Map style controls may be available depending on the current UI.',
            'Locate Me uses browser geolocation only after you grant permission — it is optional for browsing.',
          ],
        },
        {
          type: 'callout',
          tone: 'info',
          title: 'Browser location vs stored data',
          text: 'Your device location is processed in the browser for map convenience. An optional last-known viewport or location may be stored in localStorage when you opt in. Published Place coordinates are public for approved, published places.',
        },
      ],
    },
    {
      id: 'places',
      title: 'Understand Places',
      blocks: [
        {
          type: 'p',
          text: 'A Place is a point on the map with a name, category, description, and geographic coordinates. Accurate pins matter — misleading locations waste explorers’ time and can raise safety or privacy concerns.',
        },
        {
          type: 'ul',
          items: [
            'Owners can edit Places they created from place actions when signed in.',
            'Report inaccurate coordinates, duplicates, or policy violations using in-product Report.',
            'Duplicate handling depends on moderation review; there is no guaranteed automatic merge.',
          ],
        },
      ],
    },
    {
      id: 'posts',
      title: 'Read community contributions',
      blocks: [
        {
          type: 'p',
          text: 'Posts are recommendations, experiences, photos, and notes attached to a Place. Comments and likes may appear on Posts. Each contribution reflects one person’s experience and may differ from yours.',
        },
        {
          type: 'p',
          text: 'Media is delivered through Cloudinary URLs when uploads succeed via the signed upload flow.',
        },
      ],
    },
    {
      id: 'create-place',
      title: 'Create a Place',
      blocks: [
        {
          type: 'ol',
          items: [
            'Sign in with email, Google, or GitHub.',
            'Open Explore and start Contribute → Add a new place.',
            'Drop or refine the map pin to the correct location.',
            'Enter name, description, category, and locality fields.',
            'Add a cover image via signed upload when appropriate.',
            'Submit for publication according to the current place workflow.',
          ],
        },
        {
          type: 'callout',
          tone: 'warn',
          title: 'Residential privacy',
          text: 'Do not create Places that expose private homes, unit numbers, door codes, or residents. See Community guidelines for platform policy on residential locations.',
        },
      ],
    },
    {
      id: 'share-post',
      title: 'Share an experience',
      blocks: [
        {
          type: 'ol',
          items: [
            'Open an existing Place.',
            'Compose a Post with text and optional signed media uploads.',
            'Publish when ready; edit or delete your own contributions where the product supports it.',
          ],
        },
        {
          type: 'p',
          text: 'Do not upload media you do not have rights to share. EXIF metadata stripping is not implemented today — avoid uploading images that embed sensitive GPS or personal metadata.',
        },
      ],
    },
    {
      id: 'save-organize',
      title: 'Save and organize',
      blocks: [
        {
          type: 'ul',
          items: [
            'Save individual Places to revisit them from your account.',
            'Create Collections and add Places; default collection visibility is private unless you change supported controls.',
            'Likes on Places and Posts are available to signed-in users.',
          ],
        },
      ],
    },
    {
      id: 'profiles',
      title: 'Profiles and community',
      blocks: [
        {
          type: 'ul',
          items: [
            'Public profiles show contributor activity according to profile fields and visibility settings.',
            'Follow and unfollow other users; block users where blocking is implemented.',
            'Notifications inform you about relevant activity when enabled.',
          ],
        },
        {
          type: 'callout',
          tone: 'warn',
          title: 'Follower-only visibility',
          text: 'Do not assume follower-only Post visibility is fully enforced by database rules today. Treat non-public visibility as a work-in-progress privacy control until RLS coverage is complete.',
        },
      ],
    },
    {
      id: 'report',
      title: 'Report and correct information',
      blocks: [
        {
          type: 'p',
          text: 'Use Report on a Place, Post, or other target to flag illegal content, harassment, spam, copyright issues, privacy exposure, or misleading information. Moderators can hide, restore, resolve, or dismiss reports and must leave a message on administrative actions.',
        },
        {
          type: 'p',
          text: 'Factual corrections (wrong hours, renamed venue) are often best handled by owners updating content or by a clear report — not by public arguments on the place page.',
        },
      ],
    },
    {
      id: 'guest-vs-registered',
      title: 'Guest and registered experiences',
      blocks: [
        {
          type: 'table',
          headers: ['Action', 'Guest', 'Signed in'],
          rows: [
            ['Browse map and public Places', 'Yes', 'Yes'],
            ['Save, like, follow', 'No', 'Yes'],
            ['Create or edit Places and Posts', 'No', 'Yes'],
            ['Collections and account settings', 'No', 'Yes'],
            ['Export or delete account data', 'No', 'Yes (where enabled)'],
          ],
        },
      ],
    },
    {
      id: 'safety-privacy',
      title: 'Safety and privacy',
      blocks: [
        {
          type: 'p',
          text: 'Never publish access codes, private residential addresses, stalking aids, or instructions that encourage trespassing or harm. Link to Community guidelines and the Privacy policy for detail.',
        },
      ],
    },
  ],
  related: [
    { href: '/help', label: 'Help & FAQ' },
    { href: '/community-guidelines', label: 'Community guidelines' },
    { href: '/privacy', label: 'Privacy policy' },
  ],
};