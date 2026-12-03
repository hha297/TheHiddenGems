import type { FaqContent, PublicDocContent } from './types';
import { aboutContent } from './en/about';
import { howItWorksContent } from './en/how-it-works';
import { guidelinesContent } from './en/community-guidelines';
import { termsContent } from './en/terms';
import { privacyContent } from './en/privacy';
import { cookiesContent } from './en/cookies';
import { contactContent } from './en/contact';
import { helpContent } from './en/help';

export type PublicDocSlug =
  | 'about'
  | 'how-it-works'
  | 'community-guidelines'
  | 'terms'
  | 'privacy'
  | 'cookies'
  | 'contact';

const EN_DOCS: Record<PublicDocSlug, PublicDocContent> = {
  about: aboutContent,
  'how-it-works': howItWorksContent,
  'community-guidelines': guidelinesContent,
  terms: termsContent,
  privacy: privacyContent,
  cookies: cookiesContent,
  contact: contactContent,
};

/**
 * Canonical public document content. Non-English locales receive English until
 * translated masters exist.
 */
export function getDoc(_locale: string, slug: PublicDocSlug): PublicDocContent {
  return EN_DOCS[slug];
}

export function getFaq(_locale: string): FaqContent {
  return helpContent;
}

export {
  aboutContent,
  howItWorksContent,
  guidelinesContent,
  termsContent,
  privacyContent,
  cookiesContent,
  contactContent,
  helpContent,
};