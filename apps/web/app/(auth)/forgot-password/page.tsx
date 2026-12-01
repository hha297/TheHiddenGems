'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { AuthShell } from '@/components/auth/AuthShell';
import { AuthField, authInputClassName } from '@/components/auth/auth-field';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/components/providers/AuthProvider';
import { buildAuthHref } from '@/lib/auth/redirect';

function ForgotPasswordForm() {
  const { t } = useTranslation(['auth', 'common']);
  const router = useRouter();
  const searchParams = useSearchParams();
  const { requestPasswordReset } = useAuth();
  const [email, setEmail] = useState(searchParams.get('email') ?? '');
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setPending(true);
    const trimmed = email.trim();
    const result = await requestPasswordReset(trimmed);
    setPending(false);
    if (result.error && /rate|network|unavailable/i.test(result.error)) {
      setError(result.error);
      return;
    }
    router.push(buildAuthHref('/reset-password', { email: trimmed }));
  }

  return (
    <AuthShell title={t('auth:forgotPasswordTitle')} description={t('auth:forgotPasswordBody')}>
      <form className="space-y-4" onSubmit={(event) => void onSubmit(event)}>
        <AuthField label={t('auth:email')} htmlFor="forgot-email">
          <input
            id="forgot-email"
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            className={authInputClassName}
          />
        </AuthField>
        {error ? (
          <p className="text-sm text-[var(--color-danger)]" role="alert">
            {error}
          </p>
        ) : null}
        <Button type="submit" className="w-full" disabled={pending}>
          {pending ? t('auth:sending') : t('auth:sendResetCode')}
        </Button>
      </form>

      <p className="mt-6 text-center text-sm text-[var(--color-muted)]">
        <Link
          href={buildAuthHref('/sign-in')}
          className="cursor-pointer font-semibold text-[var(--color-primary)] hover:underline"
        >
          {t('common:signIn')}
        </Link>
      </p>
    </AuthShell>
  );
}

export default function ForgotPasswordPage() {
  return (
    <Suspense fallback={null}>
      <ForgotPasswordForm />
    </Suspense>
  );
}
