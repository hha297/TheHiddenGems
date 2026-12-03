import type { Metadata } from 'next';
import { cookiesContent } from '@/content/public';
import { PublicDocPage } from '@/components/marketing/doc/PublicDocPage';

export const metadata: Metadata = {
  title: cookiesContent.title,
  description: cookiesContent.description,
};

export default function CookiesPage() {
  return <PublicDocPage slug="cookies" />;
}
