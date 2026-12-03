import type { Metadata } from 'next';
import { howItWorksContent } from '@/content/public';
import { PublicDocPage } from '@/components/marketing/doc/PublicDocPage';

export const metadata: Metadata = {
  title: howItWorksContent.title,
  description: howItWorksContent.description,
};

export default function HowItWorksPage() {
  return <PublicDocPage slug="how-it-works" />;
}
