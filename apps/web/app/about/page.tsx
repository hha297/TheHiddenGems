import type { Metadata } from 'next';
import { aboutContent } from '@/content/public';
import { PublicDocPage } from '@/components/marketing/doc/PublicDocPage';

export const metadata: Metadata = {
  title: aboutContent.title,
  description: aboutContent.description,
};

export default function AboutPage() {
  return <PublicDocPage slug="about" />;
}
