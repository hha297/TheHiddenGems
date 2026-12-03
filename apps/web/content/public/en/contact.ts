import type { PublicDocContent } from '../types';
import {
  buildOperatorIdentityParagraphs,
  formatOperatorAddressInline,
  getPrimaryContactEmail,
  getPrivacyContactEmail,
  getPublicDocMeta,
  sitePublicInfo,
} from '@/config/site-public-info';

const docMeta = getPublicDocMeta('pages');
const generalEmail = getPrimaryContactEmail();
const privacyEmail = getPrivacyContactEmail();
const phone = sitePublicInfo.contacts.phone?.trim() || null;
const address = formatOperatorAddressInline();

export const contactContent: PublicDocContent = {
  slug: 'contact',
  title: 'Contact',
  description:
    'How to reach The Hidden Gems for product help, privacy requests, safety reports, copyright notices, and partnerships.',
  eyebrow: 'Support',
  intro:
    'Use this page to understand how to get in touch. The message form on this route submits only when CONTACT_WEBHOOK_URL is configured in the server environment; otherwise use the published email address.',
  updated: docMeta.updated,
  version: docMeta.version,
  // Developer-only gap note (not rendered): street address optional in site-public-info.
  unresolvedNote: undefined,
  sections: [
    {
      id: 'introduction',
      title: 'Introduction',
      blocks: [
        {
          type: 'p',
          text: 'You may contact us about product questions, account access, technical problems, privacy and data rights, copyright or illegal content, moderation decisions, and business or partnership ideas.',
        },
        {
          type: 'p',
          text: 'For urgent physical danger, contact local emergency services. The Hidden Gems is not an emergency service.',
        },
      ],
    },
    {
      id: 'contact-details',
      title: 'Contact details',
      blocks: [
        ...buildOperatorIdentityParagraphs().map((text) => ({ type: 'p' as const, text })),
        {
          type: 'table',
          headers: ['Channel', 'Details'],
          rows: [
            ...(generalEmail ? [['General / support', generalEmail]] : []),
            ...(privacyEmail && privacyEmail !== generalEmail
              ? [['Privacy / GDPR', privacyEmail]]
              : privacyEmail
                ? [['Privacy / GDPR', privacyEmail]]
                : []),
            ...(phone ? [['Phone', phone]] : []),
            ...(address ? [['Locality / address', address]] : []),
            ...(sitePublicInfo.links.publicSiteUrl
              ? [['Website', sitePublicInfo.links.publicSiteUrl]]
              : []),
          ],
        },
      ],
    },
    {
      id: 'categories',
      title: 'Contact categories',
      blocks: [
        {
          type: 'table',
          headers: ['Topic', 'What to include'],
          rows: [
            ['General question', 'Your question, links to relevant Places, and browser/device if technical.'],
            ['Account and security', 'Username or email on the account, what you tried, and approximate time of the issue.'],
            ['Technical support', 'Steps to reproduce, screenshots if safe, browser and OS.'],
            ['Privacy and personal data', 'Request type (access, erasure, etc.), account email, and scope.'],
            ['Copyright / IP', 'Work identified, URL on our service, your relationship to the rights, and good-faith statement.'],
            ['Illegal content / safety', 'Exact URL, nature of harm, and any relevant context; use Report in-app when possible.'],
            ['Community / moderation', 'Content URL, report ID if known, and why you disagree with an outcome.'],
            ['Partnership', 'Organisation, proposal summary, and non-sensitive contact path in the form message only.'],
          ],
        },
      ],
    },
    {
      id: 'form',
      title: 'Contact form',
      blocks: [
        {
          type: 'p',
          text: 'The on-page form collects name, email, topic, and message. Submissions are sent to the server route /api/contact, which forwards JSON to CONTACT_WEBHOOK_URL when that variable is set.',
        },
        {
          type: 'ul',
          items: [
            generalEmail
              ? `If CONTACT_WEBHOOK_URL is unset, submissions are not delivered by the form — email ${generalEmail} instead.`
              : 'If CONTACT_WEBHOOK_URL is unset, submissions are not delivered — the UI shows contactUnavailable instead of a false success.',
            'Do not send passwords or full payment card numbers through the form.',
            'Include a relevant Place or Post URL when reporting content.',
          ],
        },
        {
          type: 'callout',
          tone: 'info',
          title: 'In-product reporting',
          text: 'For guideline violations on specific content, Report on that Place or Post is usually faster than a general contact message.',
        },
      ],
    },
    {
      id: 'privacy-requests',
      title: 'Privacy requests',
      blocks: [
        {
          type: 'p',
          text: privacyEmail
            ? `You can export available account data from Settings when export is enabled (JSON export exists). Account deletion removes database rows and the Supabase auth user; Cloudinary media binaries may remain until separately purged. Privacy email: ${privacyEmail}.`
            : 'You can export available account data from Settings when export is enabled (JSON export exists). Account deletion removes database rows and the Supabase auth user; Cloudinary media binaries may remain until separately purged.',
        },
        {
          type: 'ol',
          items: [
            'Access — use export where available; otherwise contact with verification details.',
            'Rectification — update profile fields in Settings.',
            'Erasure — use delete account in Settings.',
            'Restriction, portability, objection — contact with specifics; we may need identity confirmation.',
            'Withdraw consent — revoke browser location permission; sign out to clear session cookies.',
          ],
        },
      ],
    },
    {
      id: 'copyright-illegal',
      title: 'Copyright and illegal content',
      blocks: [
        {
          type: 'p',
          text: 'Identify the content precisely. We review notices and reports under applicable law and platform rules. We do not promise immediate removal or a particular legal outcome.',
        },
      ],
    },
    {
      id: 'authorities',
      title: 'Regulators and authorities',
      blocks: [
        {
          type: 'p',
          text: 'These authorities are independent of our customer support. They are relevant for rights and platform regulation in Finland / the EU:',
        },
        {
          type: 'ul',
          items: [
            `Office of the Data Protection Ombudsman (Finland): ${sitePublicInfo.links.dataProtectionOmbudsmanFi}`,
            `Finnish Transport and Communications Agency (Traficom) — Digital Services Act guidance: ${sitePublicInfo.links.traficomDsa}`,
          ],
        },
      ],
    },
  ],
  related: [
    { href: '/help', label: 'Help center' },
    { href: '/privacy', label: 'Privacy policy' },
    { href: '/community-guidelines', label: 'Community guidelines' },
  ],
};
