'use client';

import { useEffect } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { AppLoadingScreen } from '@/components/brand/AppLoadingScreen';
import { persistAuthReturn, useAuth } from '@/components/providers/AuthProvider';
import { buildAuthHref } from '@/lib/auth/redirect';

/** Public discovery + public/unlisted detail are readable without auth (RLS still applies). */
const PUBLIC_COLLECTIONS_PATHS = [/^\/collections$/, /^\/collections\/[^/]+$/];

export default function AccountSectionLayout({ children }: { children: React.ReactNode }) {
  const { ready, isAuthenticated } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const publicCollectionsPath = PUBLIC_COLLECTIONS_PATHS.some((pattern) => pattern.test(pathname));

  useEffect(() => {
    if (!ready || isAuthenticated || publicCollectionsPath) return;
    persistAuthReturn({ path: pathname });
    router.replace(buildAuthHref('/sign-in', { next: pathname }));
  }, [ready, isAuthenticated, pathname, router, publicCollectionsPath]);

  if (!ready || (!isAuthenticated && !publicCollectionsPath)) {
    return <AppLoadingScreen />;
  }

  return <>{children}</>;
}
