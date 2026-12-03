'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';

/**
 * Legacy create route — quick-add now happens as a map modal.
 * Keep the URL so old bookmarks / auth return paths still land on Explore.
 */
export default function NewPlacePage() {
  const router = useRouter();

  useEffect(() => {
    router.replace('/');
  }, [router]);

  return (
    <main className="flex min-h-[100dvh] items-center justify-center bg-[var(--color-canvas)] px-4">
      <p className="text-sm text-[var(--color-muted)]">…</p>
    </main>
  );
}
