'use client';

import { Suspense, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ProfileView } from '@/components/profile/ProfileView';
import { SiteHeader } from '@/components/layout/SiteHeader';
import { useAuth } from '@/components/providers/AuthProvider';
import { fetchAccountProfile } from '@/lib/account';

function OwnProfileLoader() {
  const { t } = useTranslation(['common', 'auth']);
  const { ready, isAuthenticated, user, profile: authProfile } = useAuth();
  const [identity, setIdentity] = useState<{
    userId: string;
    username: string | null;
  } | null>(
    authProfile?.id
      ? { userId: authProfile.id, username: authProfile.username ?? null }
      : user?.id
        ? { userId: user.id, username: authProfile?.username ?? null }
        : null,
  );
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!ready || !isAuthenticated) return;
    if (authProfile?.id) {
      setIdentity({
        userId: authProfile.id,
        username: authProfile.username ?? null,
      });
      setFailed(false);
      return;
    }
    if (user?.id && authProfile?.username) {
      setIdentity({ userId: user.id, username: authProfile.username });
      return;
    }

    let cancelled = false;
    void fetchAccountProfile()
      .then((data) => {
        if (cancelled) return;
        if (data?.id) {
          setIdentity({ userId: data.id, username: data.username ?? null });
          setFailed(false);
        } else {
          setFailed(true);
        }
      })
      .catch(() => {
        if (!cancelled) setFailed(true);
      });
    return () => {
      cancelled = true;
    };
  }, [ready, isAuthenticated, authProfile?.id, authProfile?.username, user?.id]);

  if (!ready || !identity?.userId) {
    return (
      <>
        <SiteHeader />
        <main className="mx-auto max-w-3xl px-4 py-10 text-sm text-[var(--color-muted)]">
          {failed ? t('auth:loadFailed') : t('common:loading')}
        </main>
      </>
    );
  }

  return <ProfileView userId={identity.userId} username={identity.username} />;
}

export default function ProfilePage() {
  return (
    <Suspense
      fallback={
        <>
          <SiteHeader />
          <main className="mx-auto max-w-3xl px-4 py-10">
            <div className="animate-pulse space-y-4">
              <div className="h-20 w-20 rounded-full bg-[var(--color-surface-soft)]" />
              <div className="h-6 w-48 rounded bg-[var(--color-surface-soft)]" />
            </div>
          </main>
        </>
      }
    >
      <OwnProfileLoader />
    </Suspense>
  );
}
