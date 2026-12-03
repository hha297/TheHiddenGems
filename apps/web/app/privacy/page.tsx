import type { Metadata } from 'next';
import { privacyContent } from '@/content/public';
import { PublicDocPage } from '@/components/marketing/doc/PublicDocPage';

export const metadata: Metadata = {
  title: privacyContent.title,
  description: privacyContent.description,
};

export default function PrivacyPage() {
  return <PublicDocPage slug="privacy" />;
}
