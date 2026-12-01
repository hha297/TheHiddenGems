import { Suspense } from 'react';
import { DiscoveryShell } from '@/components/discovery/DiscoveryShell';

export default function HomePage() {
  const token = process.env.NEXT_PUBLIC_MAPBOX_ACCESS_TOKEN;

  if (!token) {
    return (
      <main className="flex min-h-[100dvh] items-center justify-center bg-[var(--color-canvas)] px-6 text-center">
        <div className="max-w-md space-y-3">
          <h1 className="text-xl font-semibold text-[var(--color-ink)]">Map ready for configuration</h1>
          <p className="text-sm leading-relaxed text-[var(--color-body)]">
            Add{' '}
            <code className="rounded bg-[var(--color-surface)] px-1.5 py-0.5 text-[var(--color-primary)]">
              NEXT_PUBLIC_MAPBOX_ACCESS_TOKEN
            </code>{' '}
            to <code className="rounded bg-[var(--color-surface)] px-1.5 py-0.5">apps/web/.env.local</code> to
            open the map-first homepage.
          </p>
        </div>
      </main>
    );
  }

  return (
    <Suspense
      fallback={
        <div className="flex min-h-[100dvh] items-center justify-center bg-[var(--color-canvas)] text-sm text-[var(--color-muted)]">
          Loading…
        </div>
      }
    >
      <DiscoveryShell mapboxToken={token} />
    </Suspense>
  );
}
