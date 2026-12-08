import type { Metadata } from 'next';
import { Suspense } from 'react';
import { ProfileView } from '@/components/profile/ProfileView';
import { SiteHeader } from '@/components/layout/SiteHeader';
import { fetchProfileSeoByUsername, profileSeoDescription } from '@/lib/seo-content';
import { buildSocialMetadata, noIndexMetadata } from '@/lib/seo';

type UserProfilePageProps = {
  params: Promise<{ username: string }>;
};

export async function generateMetadata({
  params,
}: UserProfilePageProps): Promise<Metadata> {
  const { username } = await params;
  if (
    !process.env.NEXT_PUBLIC_SUPABASE_URL ||
    !process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
  ) {
    return { title: 'Profile' };
  }

  try {
    const profile = await fetchProfileSeoByUsername(username);
    if (!profile) return noIndexMetadata('Profile');

    const title = profile.display_name?.trim() || profile.username;
    return buildSocialMetadata({
      title,
      description: profileSeoDescription(profile),
      path: `/users/${encodeURIComponent(profile.username)}`,
      imageUrl: profile.avatar_url,
      type: 'website',
      indexable: true,
    });
  } catch {
    return { title: 'Profile' };
  }
}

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
