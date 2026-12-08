'use client';

import { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { BadgeCheck, Check } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { AuthRequiredDialog } from '@/components/auth/AuthRequiredDialog';
import {
  VerifyPlaceDialog,
  type VerifyPlaceSnapshot,
} from '@/components/place/VerifyPlaceDialog';
import { Button } from '@/components/ui/button';
import { useToast } from '@/components/ui/toast';
import { persistAuthReturn, useAuth } from '@/components/providers/AuthProvider';
import { buildAuthHref } from '@/lib/auth/redirect';
import type { FieldVerificationPublic } from '@/lib/place-field-verification';
import { cn } from '@/lib/utils';

type Props = {
  placeId: string;
  place: VerifyPlaceSnapshot;
  isOwner?: boolean;
  mapboxToken?: string | null;
  className?: string;
};

/**
 * Single Place Detail entry point for community verification.
 * Per-field confirm buttons live inside the modal, not on the page.
 */
export function PlaceFieldVerificationPanel({
  placeId,
  place,
  isOwner = false,
  mapboxToken = null,
  className,
}: Props) {
  const { t } = useTranslation(['places', 'auth', 'common']);
  const router = useRouter();
  const { isAuthenticated, ready } = useAuth();
  const { pushToast } = useToast();
  const [open, setOpen] = useState(false);
  const [authOpen, setAuthOpen] = useState(false);
  const [alreadyVerified, setAlreadyVerified] = useState(false);
  const [statusReady, setStatusReady] = useState(false);

  const refreshContributionStatus = useCallback(async () => {
    if (!isAuthenticated) {
      setAlreadyVerified(false);
      setStatusReady(true);
      return;
    }
    try {
      const res = await fetch(`/api/places/${placeId}/confirmations`);
      if (!res.ok) {
        setAlreadyVerified(false);
        return;
      }
      const json = (await res.json()) as {
        verification?: { fields?: FieldVerificationPublic[] };
      };
      const fields = json.verification?.fields ?? [];
      setAlreadyVerified(fields.some((f) => f.myStance === 'confirm'));
    } catch {
      setAlreadyVerified(false);
    } finally {
      setStatusReady(true);
    }
  }, [isAuthenticated, placeId]);

  useEffect(() => {
    if (!ready) return;
    setStatusReady(false);
    void refreshContributionStatus();
  }, [ready, refreshContributionStatus]);

  function openVerify() {
    if (!ready) return;
    if (!isAuthenticated) {
      persistAuthReturn({
        path: typeof window !== 'undefined' ? window.location.pathname : '/',
      });
      setAuthOpen(true);
      return;
    }
    setOpen(true);
  }

  const showAlreadyVerified = isAuthenticated && statusReady && alreadyVerified && !isOwner;

  return (
    <section
      className={cn(
        'rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] p-4',
        className,
      )}
      aria-label={t('places:verifyPlaceTitle')}
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-sm font-semibold text-[var(--color-ink)]">
            {showAlreadyVerified
              ? t('places:verifyAlreadyTitle')
              : t('places:verifyPlaceTitle')}
          </h2>
          <p className="mt-1 text-xs text-[var(--color-muted)]">
            {showAlreadyVerified
              ? t('places:verifyAlreadyTeaser')
              : isOwner
                ? t('places:verificationOwnerHint')
                : t('places:verifyPlaceTeaser')}
          </p>
        </div>

        {showAlreadyVerified ? (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--color-primary-soft)] px-3 py-1.5 text-xs font-semibold text-[var(--color-primary)]">
            <Check className="size-3.5" strokeWidth={3} aria-hidden />
            {t('places:verifyAlreadyBadge')}
          </span>
        ) : isOwner ? null : (
          <Button type="button" onClick={openVerify} disabled={!statusReady && isAuthenticated}>
            <BadgeCheck className="size-4" aria-hidden />
            {t('places:verifyThisPlace')}
          </Button>
        )}
      </div>

      <VerifyPlaceDialog
        open={open}
        onOpenChange={setOpen}
        placeId={placeId}
        place={place}
        isOwner={isOwner}
        mapboxToken={mapboxToken}
        onConfirmed={() => {
          setAlreadyVerified(true);
          pushToast({ tone: 'success', title: t('places:verificationConfirmThanks') });
        }}
        onReported={() =>
          pushToast({ tone: 'success', title: t('places:suggestEditSubmitted') })
        }
      />

      <AuthRequiredDialog
        open={authOpen}
        onOpenChange={setAuthOpen}
        title={t('auth:signInToContinueTitle')}
        description={t('auth:signInToContinueBody')}
        onSignIn={() => {
          const next =
            typeof window !== 'undefined' ? window.location.pathname : '/';
          router.push(buildAuthHref('/sign-in', { next }));
        }}
        onCreateAccount={() => {
          const next =
            typeof window !== 'undefined' ? window.location.pathname : '/';
          router.push(buildAuthHref('/sign-up', { next }));
        }}
      />
    </section>
  );
}
