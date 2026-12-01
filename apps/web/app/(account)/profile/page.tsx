'use client';

import { Suspense, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ProfileView } from '@/components/profile/ProfileView';
import { SiteHeader } from '@/components/layout/SiteHeader';
import { useAuth } from '@/components/providers/AuthProvider';
import { fetchAccountProfile } from '@/lib/account';

function OwnProfileLoader() {
  const { t } = useTranslation(['common', 'auth']);
  const { ready, isAuthenticated, profile: authProfile } = useAuth();
  const [username, setUsername] = useState<string | null>(authProfile?.username ?? null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!ready || !isAuthenticated) return;
    if (authProfile?.username) {
      setUsername(authProfile.username);
      return;
    }
    let cancelled = false;
    void fetchAccountProfile()
      .then((data) => {
        if (cancelled) return;
        if (data?.username) setUsername(data.username);
        else setFailed(true);
      })
      .catch(() => {
        if (!cancelled) setFailed(true);
      });
    return () => {
      cancelled = true;
    };
  }, [ready, isAuthenticated, authProfile?.username]);

  if (!ready || !username) {
    return (
      <>
        <SiteHeader />
        <main className="mx-auto max-w-3xl px-4 py-10 text-sm text-[var(--color-muted)]">
          {failed ? t('auth:loadFailed') : t('common:loading')}
        </main>
      </>
    );
  }

  return <ProfileView username={username} />;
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
