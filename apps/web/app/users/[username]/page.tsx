import { Suspense } from 'react';
import { ProfileView } from '@/components/profile/ProfileView';
import { SiteHeader } from '@/components/layout/SiteHeader';

type UserProfilePageProps = {
  params: Promise<{ username: string }>;
};

export default async function UserProfilePage({ params }: UserProfilePageProps) {
  const { username } = await params;

  return (
    <Suspense
      fallback={
        <>
          <SiteHeader />
          <main className="mx-auto max-w-3xl px-4 py-10">
            <div className="h-20 animate-pulse rounded-full bg-[var(--color-surface-soft)]" />
          </main>
        </>
      }
    >
      <ProfileView username={username} />
    </Suspense>
  );
}
