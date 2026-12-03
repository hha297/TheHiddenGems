import type { ReactNode } from 'react';
import { PublicFooter } from '@/components/marketing/PublicFooter';
import { PublicNavbar } from '@/components/marketing/PublicNavbar';

type PublicPageLayoutProps = {
  children: ReactNode;
};

export function PublicPageLayout({ children }: PublicPageLayoutProps) {
  return (
    <div className="flex min-h-[100dvh] flex-col bg-[var(--color-canvas)] text-[var(--color-ink)]">
      <PublicNavbar />
      <div className="flex-1">{children}</div>
      <PublicFooter />
    </div>
  );
}
