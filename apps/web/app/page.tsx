import Image from 'next/image';
import Link from 'next/link';

export default function HomePage() {
  return (
    <main className="relative min-h-screen overflow-hidden">
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(ellipse 80% 50% at 20% 10%, rgba(168, 217, 108, 0.18), transparent 55%), radial-gradient(ellipse 60% 40% at 90% 80%, rgba(23, 76, 60, 0.12), transparent 50%), linear-gradient(180deg, var(--color-canvas) 0%, #ebe8dc 100%)',
        }}
      />

      <div className="relative mx-auto flex min-h-screen max-w-content flex-col px-5 py-6 md:px-10">
        <header className="flex items-center justify-between gap-4">
          <Link href="/" className="flex min-h-[44px] items-center gap-2.5">
            <Image
              src="/logo.jpg"
              alt=""
              width={36}
              height={36}
              className="rounded-[var(--radius-sm)]"
              priority
            />
            <span className="text-sm font-semibold tracking-wide text-[var(--color-primary)]">
              The Hidden Gems
            </span>
          </Link>
          <nav aria-label="Primary" className="flex items-center gap-3">
            <Link
              href="/explore"
              className="inline-flex min-h-[44px] items-center rounded-[var(--radius-sm)] px-4 text-sm font-semibold text-[var(--color-body)] transition hover:text-[var(--color-primary)]"
            >
              Explore
            </Link>
          </nav>
        </header>

        <section className="flex flex-1 flex-col justify-center gap-8 py-16 md:max-w-2xl">
          <h1 className="text-4xl font-bold leading-[1.12] tracking-tight text-[var(--color-ink)] md:text-5xl">
            Discover places worth knowing
          </h1>
          <p className="max-w-xl text-lg leading-relaxed text-[var(--color-body)]">
            A community map of real experiences — nature, local favorites, useful finds, and
            overlooked corners of the world.
          </p>
          <div className="flex flex-wrap gap-3">
            <Link
              href="/explore"
              className="inline-flex min-h-[44px] items-center justify-center rounded-[var(--radius-sm)] bg-[var(--color-primary)] px-5 text-sm font-semibold text-[var(--color-on-primary)] transition hover:bg-[var(--color-primary-hover)]"
            >
              Open the map
            </Link>
          </div>
        </section>
      </div>
    </main>
  );
}
