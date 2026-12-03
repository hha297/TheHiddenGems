import type { Metadata } from 'next';
import { helpContent } from '@/content/public';

export const metadata: Metadata = {
  title: helpContent.title,
  description: helpContent.description,
};

export default function HelpLayout({ children }: { children: React.ReactNode }) {
  return children;
}
