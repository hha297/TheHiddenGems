'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { AuthShell } from '@/components/auth/AuthShell';
import { AuthField, authInputClassName } from '@/components/auth/auth-field';
import { Button } from '@/components/ui/button';
import { useToast } from '@/components/ui/toast';
import { useAuth } from '@/components/providers/AuthProvider';
import { buildAuthHref, safeRedirectPath } from '@/lib/auth/redirect';

const RESEND_COOLDOWN_SEC = 60;

function VerifyEmailContent() {
  const { t } = useTranslation(['auth', 'common']);
  const router = useRouter();
  const searchParams = useSearchParams();
  const { pushToast } = useToast();
  const { user, ready, isAuthenticated, resendVerificationEmail, verifySignupOtp } = useAuth();

  const emailFromQuery = searchParams.get('email') ?? '';
  const nextPath = safeRedirectPath(searchParams.get('next'), '/');
  const email = emailFromQuery || user?.email || '';

  const [code, setCode] = useState('');
  const [cooldown, setCooldown] = useState(0);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const verified = Boolean(user?.email_confirmed_at);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = window.setTimeout(() => setCooldown((value) => value - 1), 1000);
    return () => window.clearTimeout(timer);
  }, [cooldown]);

  useEffect(() => {
    if (!ready) return;
    if (isAuthenticated && verified) {
      // Confirmed — allow continue without looping.
    }
  }, [ready, isAuthenticated, verified]);

  async function onVerify(event: FormEvent) {
    event.preventDefault();
    if (!email || pending) return;
    setError(null);
    setPending(true);
    const result = await verifySignupOtp(email, code);
    setPending(false);
    if (result.error) {
      setError(result.error);
      return;
    }
    pushToast({ title: t('auth:verifiedTitle'), tone: 'success' });
    router.replace(nextPath);
  }

  async function onResend() {
    if (!email || pending || cooldown > 0) return;
    setPending(true);
    const result = await resendVerificationEmail(email);
    setPending(false);
    if (result.error) {
      pushToast({ title: result.error, tone: 'error' });
      return;
    }
    setCooldown(RESEND_COOLDOWN_SEC);
    // Neutral copy — Auth may silently no-op for already-verified or unknown addresses.
    pushToast({ title: t('auth:resendNeutral'), tone: 'success' });
  }

  if (verified) {
    return (
      <AuthShell title={t('auth:verifiedTitle')} description={t('auth:verifiedBody')}>
        <Button className="w-full" onClick={() => router.replace(nextPath)}>
          {t('common:continue')}
        </Button>
      </AuthShell>
    );
  }

  return (
    <AuthShell
      title={t('auth:verifyEmailTitle')}
      description={
        email ? t('auth:verifyEmailBody', { email }) : t('auth:checkEmail')
      }
    >
      <p className="text-sm text-[var(--color-body)]">{t('auth:verifyEmailHint')}</p>

      {email ? (
        <p className="mt-4 rounded-[var(--radius-md)] bg-[var(--color-surface-soft)] px-4 py-3 text-sm font-medium text-[var(--color-ink)]">
          {email}
        </p>
      ) : null}

      <form className="mt-6 space-y-4" onSubmit={(event) => void onVerify(event)}>
        <AuthField label={t('auth:verificationCode')} htmlFor="verify-code">
          <input
            id="verify-code"
            inputMode="numeric"
            autoComplete="one-time-code"
            pattern="[0-9]*"
            maxLength={8}
            required
            value={code}
            onChange={(event) => setCode(event.target.value.replace(/\D/g, '').slice(0, 8))}
            placeholder={t('auth:verificationCodePlaceholder')}
            className={`${authInputClassName} tracking-[0.2em]`}
          />
        </AuthField>
        {error ? (
          <p className="text-sm text-[var(--color-danger)]" role="alert">
            {error}
          </p>
        ) : null}
        <Button type="submit" className="w-full" disabled={!email || pending || code.trim().length !== 8}>
          {pending ? t('auth:verifying') : t('auth:verifyCode')}
        </Button>
      </form>

      <div className="mt-4 space-y-3">
        <Button
          className="w-full"
          variant="secondary"
          disabled={!email || pending || cooldown > 0}
          onClick={() => void onResend()}
        >
          {cooldown > 0
            ? t('auth:resendCooldown', { seconds: cooldown })
            : pending
              ? t('auth:sending')
              : t('auth:resendVerification')}
        </Button>

        <Link
          href={buildAuthHref('/sign-up', { email: email || null, next: nextPath })}
          className="inline-flex h-11 w-full cursor-pointer items-center justify-center rounded-[var(--radius-sm)] text-sm font-semibold text-[var(--color-primary)] hover:underline"
        >
          {t('auth:changeEmail')}
        </Link>

        <Link
          href={buildAuthHref('/sign-in', { email: email || null, next: nextPath })}
          className="inline-flex h-11 w-full cursor-pointer items-center justify-center rounded-[var(--radius-sm)] border border-[var(--color-border)] text-sm font-semibold text-[var(--color-ink)]"
        >
          {t('common:signIn')}
        </Link>
      </div>
    </AuthShell>
  );
}

export default function VerifyEmailPage() {
  return (
    <Suspense fallback={null}>
      <VerifyEmailContent />
    </Suspense>
  );
}
