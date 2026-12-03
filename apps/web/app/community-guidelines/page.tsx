import type { Metadata } from 'next';
import { guidelinesContent } from '@/content/public';
import { PublicDocPage } from '@/components/marketing/doc/PublicDocPage';

export const metadata: Metadata = {
  title: guidelinesContent.title,
  description: guidelinesContent.description,
};

export default function CommunityGuidelinesPage() {
  return <PublicDocPage slug="community-guidelines" />;
}
