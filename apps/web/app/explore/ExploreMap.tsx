'use client';

import dynamic from 'next/dynamic';

const MapCanvas = dynamic(
  () => import('@/components/maps/MapCanvas').then((mod) => mod.MapCanvas),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-[calc(100vh-57px)] items-center justify-center bg-[var(--color-surface-soft)] text-sm text-[var(--color-muted)]">
        Loading map…
      </div>
    ),
  },
);

/**
 * Map foundation shell.
 * Requires NEXT_PUBLIC_MAPBOX_ACCESS_TOKEN — shows a calm placeholder when unset.
 */
export function ExploreMap() {
  const token = process.env.NEXT_PUBLIC_MAPBOX_ACCESS_TOKEN;

  if (!token) {
    return (
      <div className="flex h-[calc(100vh-57px)] items-center justify-center bg-[var(--color-surface-soft)] px-6 text-center">
        <div className="max-w-md space-y-3">
          <p className="text-lg font-semibold text-[var(--color-ink)]">Map ready for configuration</p>
          <p className="text-sm leading-relaxed text-[var(--color-body)]">
            Add{' '}
            <code className="rounded bg-[var(--color-surface)] px-1.5 py-0.5 text-[var(--color-primary)]">
              NEXT_PUBLIC_MAPBOX_ACCESS_TOKEN
            </code>{' '}
            to <code className="rounded bg-[var(--color-surface)] px-1.5 py-0.5">apps/web/.env.local</code> to
            enable the Mapbox map foundation.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="relative h-[calc(100vh-57px)] w-full">
      <MapCanvas accessToken={token} className="absolute inset-0 h-full w-full rounded-none" />
    </div>
  );
}
