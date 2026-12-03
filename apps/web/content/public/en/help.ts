import type { FaqContent } from '../types';
import { getPublicDocMeta } from '@/config/site-public-info';

const docMeta = getPublicDocMeta('pages');

export const helpContent: FaqContent = {
  slug: 'help',
  title: 'Help center',
  description:
    'Searchable FAQ for map discovery, Places, Posts, accounts, moderation, privacy, and troubleshooting on The Hidden Gems.',
  eyebrow: 'Support',
  intro:
    'Practical answers grounded in the current web product. For legal detail see Terms and Privacy; for behaviour standards see Community guidelines.',
  updated: docMeta.updated,
  version: docMeta.version,
  searchPlaceholder: 'Search help articles…',
  emptySearch: 'No questions match your search. Try different keywords or browse categories below.',
  categories: [
    {
      id: 'a-getting-started',
      title: 'A. Getting started',
      items: [
        {
          id: 'a1',
          question: 'What is The Hidden Gems?',
          answer: [
            'A community-powered map where people discover Places and read Posts (experiences, photos, recommendations) from other members.',
            'It runs on Mapbox for maps, Supabase for data and auth, and Cloudinary for signed media uploads.',
          ],
        },
        {
          id: 'a2',
          question: 'Do I need an account to explore the map?',
          answer: [
            'No. Public Places and map browsing are available to guests.',
            'An account unlocks saving, liking, following, collections, and creating Places or Posts.',
          ],
        },
        {
          id: 'a3',
          question: 'How do I create an account?',
          answer: [
            'Choose Get started or Log in, then register with email or use Google or GitHub OAuth.',
            'Email sign-up may require verification depending on auth configuration.',
          ],
        },
        {
          id: 'a4',
          question: 'Can I browse without signing in?',
          answer: ['Yes. Explore, search, filter, and open public Place pages without credentials.'],
        },
        {
          id: 'a5',
          question: 'What can I do with a free account?',
          answer: [
            'Create and edit your Places, publish Posts, save Places, like content, follow users, manage collections (default private), block users where supported, and export or delete account data when those settings are enabled.',
            'There are no paid tiers or in-app bookings in the current product.',
          ],
        },
        {
          id: 'a6',
          question: 'Which countries and locations are supported?',
          answer: [
            'The map is global. Contributors can add Places anywhere coordinates are valid.',
            'Content may be moderated for policy or legal reasons regardless of country.',
          ],
        },
        {
          id: 'a7',
          question: 'Is The Hidden Gems available on mobile devices?',
          answer: [
            'The web app is responsive in mobile browsers today.',
            'Native Android and iOS apps are in development; feature parity is not guaranteed yet.',
          ],
        },
      ],
    },
    {
      id: 'b-maps-locations',
      title: 'B. Maps and locations',
      items: [
        {
          id: 'b1',
          question: 'How do I search for a place?',
          answer: [
            'Use Explore search and map or list views to find Places by name or area.',
            'Category filters narrow results using the shared category catalog.',
          ],
        },
        {
          id: 'b2',
          question: 'How do map filters work?',
          answer: [
            'Filters apply category and related toolbar options to the current map viewport or list.',
            'Clear filters to return to the full visible set.',
          ],
        },
        {
          id: 'b3',
          question: 'How do I change map styles?',
          answer: [
            'Use map style controls in Explore when exposed in the UI.',
            'Styles come from Mapbox configuration in the app.',
          ],
        },
        {
          id: 'b4',
          question: 'How does my location get detected?',
          answer: [
            'Only when you allow browser geolocation for features such as Locate Me.',
            'The server does not continuously track your device; optional last viewport may live in localStorage when you opt in.',
          ],
        },
        {
          id: 'b5',
          question: 'Why does the map ask for location permission?',
          answer: [
            'To centre the map on your device position. Permission is optional — you can browse worldwide without it.',
          ],
        },
        {
          id: 'b6',
          question: 'Can I add a missing location?',
          answer: [
            'Yes when signed in: Contribute → Add a new place, set the pin, and publish.',
            'Do not add private homes or policy-violating residential detail.',
          ],
        },
        {
          id: 'b7',
          question: 'What should I do if a Place has the wrong coordinates?',
          answer: [
            'If you own the Place, edit the pin. Otherwise report it with a short explanation or suggest corrections via Report.',
          ],
        },
        {
          id: 'b8',
          question: 'How do I report a duplicate Place?',
          answer: [
            'Open one Place and use Report, describing the duplicate URL or name.',
            'Moderators review; automatic merging is not guaranteed.',
          ],
        },
        {
          id: 'b9',
          question: 'Why is a Place not visible on the map?',
          answer: [
            'It may be unpublished, hidden by moderation, outside your filters, or outside the current viewport.',
            'Private or draft states apply to contributor workflows — guests only see public approved content.',
          ],
        },
        {
          id: 'b10',
          question: 'Can I share a Place with someone?',
          answer: [
            'Copy the public Place page URL from your browser and share it.',
            'Recipients do not need an account to read public Places.',
          ],
        },
      ],
    },
    {
      id: 'c-places-posts',
      title: 'C. Places and Posts',
      items: [
        {
          id: 'c1',
          question: 'What is the difference between a Place and a Post?',
          answer: [
            'A Place is the location anchor on the map.',
            'A Post is a contribution (text, media, experience) attached to that Place.',
          ],
        },
        {
          id: 'c2',
          question: 'Can several people contribute to the same Place?',
          answer: ['Yes. Multiple users may publish Posts on one Place unless restricted by moderation.'],
        },
        {
          id: 'c3',
          question: 'How do I create a Place?',
          answer: [
            'Sign in → Explore → Contribute → Add a new place → set pin, details, category, optional signed image → submit.',
          ],
        },
        {
          id: 'c4',
          question: 'How do I write a recommendation?',
          answer: [
            'Open a Place → compose a Post with your experience and optional signed Cloudinary uploads.',
          ],
        },
        {
          id: 'c5',
          question: 'Can I edit my contribution?',
          answer: [
            'Place owners can edit their Places. Edit controls on Posts apply where implemented in the UI.',
          ],
        },
        {
          id: 'c6',
          question: 'Can I delete my contribution?',
          answer: [
            'Delete your Posts or Places where delete actions are exposed.',
            'Account deletion removes owned content rows from the database.',
          ],
        },
        {
          id: 'c7',
          question: 'What kinds of photos and videos can I upload?',
          answer: [
            'Images via signed Cloudinary upload parameters configured by the app.',
            'Only upload formats and sizes accepted by the current upload flow.',
          ],
        },
        {
          id: 'c8',
          question: 'Can I upload content created by someone else?',
          answer: [
            'Only if you have permission. Unauthorized copyright uploads violate guidelines and may be removed.',
          ],
        },
        {
          id: 'c9',
          question: 'How do I report inaccurate information?',
          answer: [
            'Use Report on the Place or Post and explain what is wrong.',
            'Owners should update factual errors directly when possible.',
          ],
        },
        {
          id: 'c10',
          question: 'Why was my content hidden or removed?',
          answer: [
            'Moderators may hide content that violates guidelines, law, or reports.',
            'Check notifications or admin messages where provided; contact us via Contact when webhook messaging is configured to appeal.',
          ],
        },
      ],
    },
    {
      id: 'd-profiles-social',
      title: 'D. Profiles and social features',
      items: [
        {
          id: 'd1',
          question: 'How do I edit my profile?',
          answer: ['Open your profile or Settings and update display name, bio, image, and other offered fields.'],
        },
        {
          id: 'd2',
          question: 'Which profile information is public?',
          answer: [
            'Fields you expose on your public profile page are visible to visitors.',
            'Email and security settings are not shown on public profiles.',
          ],
        },
        {
          id: 'd3',
          question: 'How do I follow someone?',
          answer: ['Use Follow on their profile when signed in.'],
        },
        {
          id: 'd4',
          question: 'How do I unfollow someone?',
          answer: ['Use Unfollow on their profile or your following list where available.'],
        },
        {
          id: 'd5',
          question: 'How do I block or unblock someone?',
          answer: [
            'Blocking is implemented in the product — use block controls on profiles or interactions where shown.',
            'Blocked users should not interact with you per product rules.',
          ],
        },
        {
          id: 'd6',
          question: 'How do I manage my Collections?',
          answer: [
            'Create collections from account flows, add saved Places, and adjust visibility when supported (default private).',
          ],
        },
        {
          id: 'd7',
          question: 'How do I control visibility?',
          answer: [
            'Collections default private. Post visibility controls may not be fully enforced by RLS — do not rely on follower-only modes for sensitive content until coverage is complete.',
          ],
        },
        {
          id: 'd8',
          question: 'Why can I not access a profile?',
          answer: [
            'The user may not exist, may have restricted interaction, or you may be blocked.',
            'Some pages require sign-in for social features.',
          ],
        },
      ],
    },
    {
      id: 'e-account-security',
      title: 'E. Account and security',
      items: [
        {
          id: 'e1',
          question: 'How do I reset my password?',
          answer: ['Use the password reset flow on the login page for email accounts. OAuth users sign in through Google or GitHub.'],
        },
        {
          id: 'e2',
          question: 'How does Google sign-in work?',
          answer: [
            'Choose Google on login; you are redirected to Google OAuth and returned with a Supabase session.',
            'GitHub sign-in works the same way for supported deployments.',
          ],
        },
        {
          id: 'e3',
          question: 'How do I change my account information?',
          answer: ['Update profile and email fields in Settings where exposed. Some identifier changes may require re-verification.'],
        },
        {
          id: 'e4',
          question: 'How can I secure my account?',
          answer: [
            'Use a strong unique password for email auth, avoid sharing credentials, and sign out on shared devices.',
            'Revoke OAuth access from Google or GitHub account security settings if needed.',
          ],
        },
        {
          id: 'e5',
          question: 'How do I delete my account?',
          answer: [
            'Settings → delete account flow removes database rows and the Supabase auth user.',
            'Cloudinary binaries may remain until separately purged.',
          ],
        },
        {
          id: 'e6',
          question: 'What happens to my Places and Posts when I delete my account?',
          answer: [
            'Owned Places and Posts tied to your account are removed with account deletion per the implemented cascade.',
            'Copies in caches or CDN may lag.',
          ],
        },
        {
          id: 'e7',
          question: 'Can I export my data?',
          answer: [
            'JSON account export exists when enabled in Settings.',
            'It supports portability for fields included in the export schema.',
          ],
        },
        {
          id: 'e8',
          question: 'What should I do if I suspect unauthorized account access?',
          answer: [
            'Change password or revoke OAuth sessions, sign out other devices if offered, and contact us via Contact when configured.',
          ],
        },
      ],
    },
    {
      id: 'f-reports-moderation',
      title: 'F. Reports and moderation',
      items: [
        {
          id: 'f1',
          question: 'How do I report a Place?',
          answer: ['Open the Place → Report → choose a reason and add context.'],
        },
        {
          id: 'f2',
          question: 'How do I report a Post or comment?',
          answer: ['Use Report on the Post or comment target where the control is shown.'],
        },
        {
          id: 'f3',
          question: 'What happens after I submit a report?',
          answer: [
            'Reports enter a moderation queue. Admins may hide, restore, resolve, or dismiss with mandatory messages.',
          ],
        },
        {
          id: 'f4',
          question: 'Can I report copyright infringement?',
          answer: [
            'Yes — use Report with detail and/or Contact with rights-holder information when webhook delivery is configured.',
          ],
        },
        {
          id: 'f5',
          question: 'Will the person I report know my identity?',
          answer: [
            'Reports are handled by moderators; we do not promise anonymity in all dispute scenarios required by law.',
          ],
        },
        {
          id: 'f6',
          question: 'How will I receive the outcome?',
          answer: [
            'Through in-product notifications or moderation messages where implemented.',
            'We do not guarantee email follow-up unless configured.',
          ],
        },
        {
          id: 'f7',
          question: 'Can I challenge a moderation decision?',
          answer: [
            'Contact us when messaging is configured with the content URL and report context.',
            'A full DSA Article 20 internal complaint system is not claimed unless legal classification confirms it applies.',
          ],
        },
        {
          id: 'f8',
          question: 'What happens if my content is removed?',
          answer: [
            'It may no longer appear publicly; repeated violations can lead to account restrictions.',
            'Restoration is possible if moderators restore content after review.',
          ],
        },
      ],
    },
    {
      id: 'g-privacy-data',
      title: 'G. Privacy and data',
      items: [
        {
          id: 'g1',
          question: 'What information does The Hidden Gems collect?',
          answer: [
            'Account fields, content you submit, social graph actions, reports, technical logs, and browser storage described in the Privacy policy.',
          ],
        },
        {
          id: 'g2',
          question: 'Is my precise location stored?',
          answer: [
            'Browser geolocation is used only with permission and is not described as a persistent server-side trail.',
            'Published Place coordinates are public for published places.',
          ],
        },
        {
          id: 'g3',
          question: 'Who can see my profile?',
          answer: [
            'Public profile fields are visible to visitors; account email is not.',
            'Blocks affect interaction per product rules.',
          ],
        },
        {
          id: 'g4',
          question: 'How do I request my personal data?',
          answer: ['Use export JSON in Settings when enabled, or Contact for additional access requests with verification.'],
        },
        {
          id: 'g5',
          question: 'How do I request deletion?',
          answer: ['Delete account in Settings; for partial erasure contact us with specifics.'],
        },
        {
          id: 'g6',
          question: 'How long is data retained?',
          answer: [
            'Until you delete it or we remove it; exact log retention periods are not fully published — see Privacy policy.',
          ],
        },
        {
          id: 'g7',
          question: 'How do I withdraw consent?',
          answer: [
            'Revoke browser location permission; sign out to clear session cookies; clear localStorage for theme/locale/location opt-in keys.',
          ],
        },
        {
          id: 'g8',
          question: 'How can I contact the privacy team?',
          answer: [
            'Use Contact (form when CONTACT_WEBHOOK_URL is configured) or the published privacy email in the Privacy policy / Contact page.',
            'You may complain to the Finnish DPA: https://tietosuoja.fi/en',
          ],
        },
      ],
    },
    {
      id: 'h-technical-support',
      title: 'H. Technical support',
      items: [
        {
          id: 'h1',
          question: 'The map does not load',
          answer: [
            'Check internet connection, disable aggressive blockers for Mapbox domains, and hard-refresh.',
            'If the issue persists, note your browser and time and contact us when messaging is configured.',
          ],
        },
        {
          id: 'h2',
          question: 'Location permission problems',
          answer: [
            'Confirm the site is allowed in browser location settings and HTTPS is used.',
            'You can browse without granting permission.',
          ],
        },
        {
          id: 'h3',
          question: 'Login problems',
          answer: [
            'Clear cookies for the site, try email vs OAuth method, and ensure email verification completed if required.',
          ],
        },
        {
          id: 'h4',
          question: 'Email verification problems',
          answer: [
            'Check spam folders and resend verification if the UI offers it.',
            'Confirm the email on the account matches your inbox.',
          ],
        },
        {
          id: 'h5',
          question: 'Password reset problems',
          answer: [
            'Request a new reset link; links expire per Supabase settings.',
            'OAuth-only accounts should use Google or GitHub sign-in instead.',
          ],
        },
        {
          id: 'h6',
          question: 'Image upload failures',
          answer: [
            'Ensure signed upload parameters are current, file size is within limits, and you are signed in.',
            'EXIF is not stripped server-side — very large or unusual files may fail.',
          ],
        },
        {
          id: 'h7',
          question: 'Broken links',
          answer: ['Report the URL via Contact or Help us improve with the page path you expected.'],
        },
        {
          id: 'h8',
          question: 'Browser compatibility',
          answer: [
            'Use a current evergreen browser (Chrome, Firefox, Safari, Edge).',
            'Enable JavaScript; the app is a modern Next.js client.',
          ],
        },
        {
          id: 'h9',
          question: 'Slow performance',
          answer: [
            'Reduce open tabs, check network speed, and try list view if map rendering is heavy on your device.',
          ],
        },
        {
          id: 'h10',
          question: 'Unexpected errors',
          answer: [
            'Note what you clicked, the time, and any error text; contact support when webhook messaging is configured.',
          ],
        },
      ],
    },
  ],
  related: [
    { href: '/how-it-works', label: 'How it works' },
    { href: '/contact', label: 'Contact' },
    { href: '/privacy', label: 'Privacy policy' },
  ],
};