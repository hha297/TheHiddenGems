import type { PublicDocContent } from '../types';
import {
  buildOperatorIdentityParagraphs,
  formatPublicDocDate,
  getPublicDocMeta,
  sitePublicInfo,
} from '@/config/site-public-info';

const docs = sitePublicInfo.documents;
const docMeta = getPublicDocMeta('terms');
const minAge = sitePublicInfo.privacy.minimumAge ?? 13;
const ageGate = sitePublicInfo.privacy.ageVerificationImplemented;
const lawCountry = sitePublicInfo.legal.governingLawCountry ?? 'Finland';

export const termsContent: PublicDocContent = {
  slug: 'terms',
  title: 'Terms of service',
  description:
    'Terms for using The Hidden Gems community map, Places, Posts, collections, and moderation tools on the web.',
  eyebrow: 'Legal',
  intro:
    'These Terms govern your use of The Hidden Gems web application and related community features. They reflect current product behaviour as of the effective date below. They are not a substitute for advice from a qualified Finnish/EU lawyer.',
  updated: docMeta.updated,
  version: docMeta.version,
  // Developer-only gap note (not rendered): street address still optional in site-public-info.
  unresolvedNote: undefined,
  sections: [
    {
      id: '1-acceptance',
      title: '1. Introduction and acceptance',
      blocks: [
        {
          type: 'p',
          text: 'By accessing the service, creating an account, or contributing content, you agree to these Terms, the Community guidelines, and the Privacy and Cookie policies. If you disagree, do not use the service.',
        },
        {
          type: 'p',
          text: 'The Community guidelines are platform policy; they supplement these Terms but do not replace mandatory law.',
        },
      ],
    },
    {
      id: '2-definitions',
      title: '2. Definitions',
      blocks: [
        {
          type: 'table',
          headers: ['Term', 'Meaning'],
          rows: [
            ['Platform / service', 'The Hidden Gems web application and its APIs backed by Supabase.'],
            ['User', 'Any person using the service.'],
            ['Account', 'Your registered profile and credentials.'],
            ['Place', 'A geographic point of interest on the map.'],
            ['Post', 'A contribution attached to a Place.'],
            ['User Content', 'Places, Posts, comments, media, and related material you submit.'],
            ['Collection', 'A user-curated list of Places; default private visibility.'],
            ['Third-party Services', 'Mapbox, Cloudinary, OAuth providers, and infrastructure processors.'],
          ],
        },
      ],
    },
    {
      id: '3-eligibility',
      title: '3. Eligibility and age',
      blocks: [
        {
          type: 'p',
          text: `You must be old enough to use online services under the law of your country. Our product policy uses a minimum age of ${minAge}. For information society services offered in Finland where processing is based on consent, Finnish Data Protection Act practice commonly recognises age 13. ${
            ageGate
              ? 'Age verification or parental consent flows may apply where implemented.'
              : 'The product does not currently implement an age gate or parental consent workflow.'
          }`,
        },
        {
          type: 'callout',
          tone: 'warn',
          text: 'Parents and guardians remain responsible for minors’ use where applicable.',
        },
      ],
    },
    {
      id: '4-accounts',
      title: '4. Account registration and security',
      blocks: [
        {
          type: 'ul',
          items: [
            'Provide accurate registration information and keep credentials confidential.',
            'Authentication methods include email/password, Google OAuth, and GitHub OAuth.',
            'You are responsible for activity under your account unless applicable law requires otherwise.',
            'Notify us via Contact when webhook messaging is configured if you suspect unauthorised access.',
          ],
        },
      ],
    },
    {
      id: '5-services',
      title: '5. Platform services',
      blocks: [
        {
          type: 'p',
          text: 'The service provides map discovery, Place pages, Posts, profiles, saves, likes, follows, blocks, collections, notifications, reporting, and administrative moderation. Features may change; material reductions will be communicated where required.',
        },
        {
          type: 'callout',
          tone: 'note',
          text: 'There is no booking, ticketing, or payment processing in the current product.',
        },
      ],
    },
    {
      id: '6-content',
      title: '6. User content, ownership, and licence',
      tocTitle: '6. User content & licence',
      blocks: [
        {
          type: 'p',
          text: 'You retain ownership of original content you create, subject to applicable copyright law. You must have rights and permissions to upload content and must not infringe privacy, copyright, or other rights.',
        },
        {
          type: 'p',
          text: 'You grant The Hidden Gems a non-exclusive, worldwide licence to host, store, reproduce, display, distribute, and technically adapt (resize, compress, transcode) User Content solely to operate, secure, and improve the service through our processors (including Cloudinary delivery). This licence does not transfer ownership and does not grant an independent commercial exploitation right beyond operating the service.',
        },
      ],
    },
    {
      id: '7-visibility',
      title: '7. Public and private content',
      tocTitle: '7. Public & private content',
      blocks: [
        {
          type: 'p',
          text: 'Published Places expose coordinates and content to visitors and search engines. Collections default to private. Visibility controls for Posts may not be fully enforced by database rules — do not upload sensitive material expecting follower-only protection until RLS coverage is complete.',
        },
        {
          type: 'p',
          text: 'Deleted content may persist in caches, backups, or third-party copies outside our control.',
        },
      ],
    },
    {
      id: '8-acceptable-use',
      title: '8. Acceptable use',
      blocks: [
        {
          type: 'p',
          text: 'You must comply with law and Community guidelines. Prohibited behaviour includes harassment, doxxing, spam, fake Places, misleading reviews, unauthorised scraping that harms availability, security circumvention, and publishing sensitive residential information.',
        },
      ],
    },
    {
      id: '9-accuracy',
      title: '9. Place and review accuracy',
      tocTitle: '9. Place & review accuracy',
      blocks: [
        {
          type: 'p',
          text: 'Place data is user-generated. Hours, prices, and conditions change. The platform does not warrant independent verification of every contribution.',
        },
      ],
    },
    {
      id: '10-moderation',
      title: '10. Reporting, moderation, and removal',
      tocTitle: '10. Reporting & moderation',
      blocks: [
        {
          type: 'ul',
          items: [
            'Users may report content in-product.',
            'Administrators may hide, restore, resolve, or dismiss reports and must leave messages on those actions where implemented.',
            'We do not claim a full DSA Article 20 complaint system unless legal classification and SME status are confirmed.',
          ],
        },
      ],
    },
    {
      id: '11-ip',
      title: '11. Platform intellectual property',
      tocTitle: '11. Platform IP',
      blocks: [
        {
          type: 'p',
          text: 'The brand, software, interface design, and platform-owned materials remain our property or our licensors’. These Terms do not grant you ownership of the platform.',
        },
      ],
    },
    {
      id: '12-third-parties',
      title: '12. Third-party services',
      tocTitle: '12. Third parties',
      blocks: [
        {
          type: 'p',
          text: 'Supabase provides database and authentication; Mapbox provides maps; Cloudinary provides signed media hosting. OAuth sign-in is subject to Google and GitHub terms. Each processor has its own privacy policy.',
        },
      ],
    },
    {
      id: '13-disclaimers',
      title: '13. Availability, disclaimers, and liability',
      tocTitle: '13. Disclaimers & liability',
      blocks: [
        {
          type: 'p',
          text: 'Maintenance, outages, and third-party dependencies may interrupt service. We do not guarantee uninterrupted or error-free operation.',
        },
        {
          type: 'ul',
          items: [
            'No guarantee of location accuracy, safety, suitability, or business quality.',
            'Not an emergency service or official travel authority.',
            'Community opinions are not ours unless clearly labelled.',
          ],
        },
        {
          type: 'p',
          text: 'To the extent permitted by mandatory law, The Hidden Gems is not liable for indirect losses arising from user-generated content or third-party services. Liability for intentional misconduct and mandatory statutory rights remains unaffected. Nothing here limits mandatory consumer rights that cannot be waived under Finnish or EU law.',
        },
      ],
    },
    {
      id: '14-termination',
      title: '14. Account suspension and termination',
      tocTitle: '14. Suspension & termination',
      blocks: [
        {
          type: 'p',
          text: 'You may delete your account in Settings. Deletion removes database rows and the Supabase auth user; Cloudinary binaries may remain until separately addressed. We may suspend or restrict accounts for serious or repeated violations.',
        },
      ],
    },
    {
      id: '15-changes',
      title: '15. Changes and version history',
      tocTitle: '15. Changes & versions',
      blocks: [
        {
          type: 'p',
          text: 'We may update these Terms. The effective date and version at the top of this page identify the current text. Continued use after material changes may constitute acceptance where law allows.',
        },
        {
          type: 'table',
          headers: ['Version', 'Date', 'Summary'],
          rows: [
            [
              docs.termsVersion ?? '1.0',
              formatPublicDocDate(docs.termsEffectiveDate) ?? 'pending',
              'Published draft aligned to the implemented web product and operator contact details on file.',
            ],
          ],
        },
      ],
    },
    {
      id: '16-law',
      title: '16. Governing law, disputes, and severability',
      tocTitle: '16. Law & severability',
      blocks: [
        {
          type: 'p',
          text: sitePublicInfo.legal.disputeVenueNote
            ? sitePublicInfo.legal.disputeVenueNote
            : `These Terms are drafted for a ${lawCountry}/EU framing. Mandatory consumer protection rules in your country of residence may apply alongside ${lawCountry} law. No arbitration provider is designated here.`,
        },
        {
          type: 'p',
          text: 'If a provision is unenforceable, the remainder stays in effect. These Terms together with referenced policies form the agreement regarding the service.',
        },
      ],
    },
    {
      id: '17-contact',
      title: '17. Contact and legal information',
      tocTitle: '17. Contact',
      blocks: [
        ...buildOperatorIdentityParagraphs().map((text) => ({ type: 'p' as const, text })),
        {
          type: 'p',
          text: `You can also use the Contact page (${sitePublicInfo.contacts.contactPagePath}). Form delivery requires CONTACT_WEBHOOK_URL in the server environment; otherwise email the published address directly.`,
        },
      ],
    },
  ],
  related: [
    { href: '/privacy', label: 'Privacy policy' },
    { href: '/community-guidelines', label: 'Community guidelines' },
    { href: '/cookies', label: 'Cookie policy' },
  ],
};