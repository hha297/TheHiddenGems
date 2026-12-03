import type { PublicDocContent } from '../types';
import { getPublicDocMeta } from '@/config/site-public-info';

const docMeta = getPublicDocMeta('pages');

const UNRESOLVED =
  'These guidelines are platform policy — voluntary rules on top of applicable law. They do not replace the Terms of service or legal obligations.';

export const guidelinesContent: PublicDocContent = {
  slug: 'community-guidelines',
  title: 'Community guidelines',
  description:
    'Standards for honest Places, respectful Posts, residential privacy, media uploads, and reporting on The Hidden Gems.',
  eyebrow: 'Community',
  intro:
    'The Hidden Gems depends on genuine experiences, useful information, and respect for the places and people represented. These guidelines apply to everyone who browses or contributes.',
  updated: docMeta.updated,
  version: docMeta.version,
  sections: [
    {
      id: 'philosophy',
      title: 'Our community philosophy',
      blocks: [
        { type: 'p', text: 'We build a map people can trust for discovery — not for harassment, scams, or extraction of private lives. Contributors should leave the map more useful than they found it.' },
        { type: 'callout', tone: 'note', title: 'Policy vs law', text: UNRESOLVED },
      ],
    },
    {
      id: 'honest',
      title: 'Be honest and authentic',
      blocks: [
        {
          type: 'ul',
          items: [
            'Share experiences you actually had or information you reasonably verified.',
            'Label second-hand tips as such when you repeat hearsay.',
            'Do not fabricate reviews, fake visits, or astroturfed praise.',
            'Correct mistakes when you learn better information.',
            'Disclose material commercial relationships if you recommend a business you are paid to promote (platform policy).',
          ],
        },
      ],
    },
    {
      id: 'locations',
      title: 'Respect locations and local communities',
      blocks: [
        {
          type: 'ul',
          items: [
            'Respect private property, signage, and local access rules.',
            'Do not encourage trespassing, vandalism, or disturbing wildlife.',
            'Do not publish dangerous shortcuts, unmarked hazards without context, or instructions that put people at risk.',
            'Respect residents — especially in dense neighbourhoods.',
          ],
        },
      ],
    },
    {
      id: 'residential',
      title: 'Residential and personal privacy',
      blocks: [
        {
          type: 'callout',
          tone: 'warn',
          title: 'Platform policy — residential privacy',
          text: 'From our business plan: distinguish publicly accessible businesses and landmarks from private homes and individual residential units. Users must not be encouraged to publish private apartment numbers, personal residential addresses, resident identities, private access details, or information that exposes someone to harassment or unwanted visits.',
        },
        {
          type: 'ul',
          items: [
            'Publicly accessible accommodation buildings may be discussed at building level — not as a tool to target individual residents.',
            'Never share door codes, intercom tricks, or security vulnerabilities.',
            'Remove or report content that doxxes or stalks.',
          ],
        },
      ],
    },
    {
      id: 'prohibited',
      title: 'Prohibited content',
      blocks: [
        { type: 'h3', text: 'Safety and rights violations' },
        {
          type: 'ul',
          items: [
            'Illegal content, credible threats, harassment, hate, bullying, doxxing, stalking, impersonation.',
            'Sexual content involving minors, non-consensual intimate imagery, exploitative material.',
            'Content that exposes people to physical danger.',
          ],
        },
        { type: 'h3', text: 'Integrity of the map' },
        {
          type: 'ul',
          items: [
            'Spam, fake locations, misleading reviews, manipulated signals, unauthorized advertising.',
            'Fraud, scams, and commercial manipulation without disclosure.',
            'Copyright or trademark infringement — upload only what you may share.',
          ],
        },
      ],
    },
    {
      id: 'media',
      title: 'Photos and videos',
      blocks: [
        {
          type: 'ul',
          items: [
            'Upload via signed Cloudinary flows only; do not circumvent upload constraints.',
            'Respect privacy and consent — especially for recognizable people in private settings.',
            'Do not misrepresent a location through heavy manipulation.',
            'EXIF stripping is not implemented — do not rely on the platform to remove embedded GPS or device metadata from your files.',
          ],
        },
      ],
    },
    {
      id: 'reviews',
      title: 'Reviews and recommendations',
      blocks: [
        {
          type: 'p',
          text: 'Distinguish opinion (“best coffee I’ve had”) from factual claims (“they are open 24/7”) you cannot verify. Prices and hours change; note when you visited. One experience does not define a place for everyone.',
        },
      ],
    },
    {
      id: 'commercial',
      title: 'Commercial content',
      blocks: [
        {
          type: 'p',
          text: 'The product does not currently sell ads or paid placement in the audited release. If sponsorship or affiliate features launch, contributors must clearly label incentivized content. Fake independence is prohibited.',
        },
      ],
    },
    {
      id: 'reporting',
      title: 'Reporting content',
      blocks: [
        {
          type: 'ol',
          items: [
            'Open the Place, Post, or other target.',
            'Choose Report and the closest reason.',
            'Add context: what is wrong, why it matters, and links if needed.',
            'Submit; moderation reviews reports independently of public visibility.',
          ],
        },
      ],
    },
    {
      id: 'moderation',
      title: 'Moderation actions',
      blocks: [
        {
          type: 'ul',
          items: [
            'Content may be hidden or restored.',
            'Reports may be resolved or dismissed with administrative messages.',
            'Accounts may face restrictions for serious or repeated violations.',
            'Not every report results in removal — proportionate responses depend on context and law.',
          ],
        },
      ],
    },
    {
      id: 'appeals',
      title: 'Appeals and complaints',
      blocks: [
        {
          type: 'p',
          text: 'You may contact us through the Contact page when messaging is configured. We do not claim a full Digital Services Act Article 20 internal complaint system unless counsel confirms SME status and obligations. Outcomes of hide/restore actions should include moderator messages where implemented.',
        },
      ],
    },
    {
      id: 'examples',
      title: 'Enforcement examples',
      blocks: [
        {
          type: 'table',
          headers: ['Situation', 'Potential action'],
          rows: [
            ['Wrong opening hours', 'Request correction; owner update'],
            ['Duplicate Place', 'Review; hide or merge per moderator tooling'],
            ['Spam', 'Hide or remove; possible account limits'],
            ['Private residential details', 'Remove or redact exposure'],
            ['Copyright notice', 'Review rights-holder information'],
            ['Harassment', 'Remove content; account restrictions'],
            ['Repeated abuse', 'Stronger account measures'],
          ],
        },
        { type: 'p', text: 'Actual enforcement depends on severity, recurrence, and applicable law.' },
      ],
    },
    {
      id: 'useful',
      title: 'Keep the community useful',
      blocks: [
        {
          type: 'ol',
          items: [
            'Pin accurately.',
            'Write for the next visitor.',
            'Report problems instead of dogpiling.',
            'Read the Terms and Privacy policy for rights and data handling.',
          ],
        },
      ],
    },
  ],
  related: [
    { href: '/terms', label: 'Terms of service' },
    { href: '/help', label: 'Help center' },
    { href: '/contact', label: 'Contact' },
  ],
};