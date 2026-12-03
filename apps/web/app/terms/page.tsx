import type { Metadata } from 'next';
import { termsContent } from '@/content/public';
import { PublicDocPage } from '@/components/marketing/doc/PublicDocPage';

export const metadata: Metadata = {
  title: termsContent.title,
  description: termsContent.description,
};

export default function TermsPage() {
  return <PublicDocPage slug="terms" />;
}
