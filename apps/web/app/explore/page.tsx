import Image from 'next/image';
import Link from 'next/link';
import { ExploreMap } from './ExploreMap';

export const metadata = {
  title: 'Explore',
};

export default function ExplorePage() {
  return (
    <main className="flex min-h-screen flex-col bg-[var(--color-canvas)]">
      <header className="flex items-center justify-between gap-4 border-b border-[var(--color-border)] bg-[var(--color-surface)] px-5 py-3 md:px-8">
        <div className="flex items-center gap-4">
          <Link href="/" className="flex min-h-[44px] items-center gap-2.5">
            <Image
              src="/logo.jpg"
              alt=""
              width={32}
              height={32}
              className="rounded-[var(--radius-sm)]"
            />
            <span className="text-sm font-semibold text-[var(--color-primary)]">
              The Hidden Gems
            </span>
          </Link>
          <h1 className="text-sm font-medium text-[var(--color-ink)]">Explore</h1>
        </div>
      </header>

      <div className="relative min-h-0 flex-1">
        <ExploreMap />
      </div>
    </main>
  );
}
