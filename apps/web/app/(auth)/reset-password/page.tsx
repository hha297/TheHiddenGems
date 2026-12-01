'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { isPasswordValid, passwordsMatch } from '@hiddengems/core';
import { AuthShell } from '@/components/auth/AuthShell';
import { AuthField, authInputClassName } from '@/components/auth/auth-field';
import { PasswordFields } from '@/components/auth/PasswordFields';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/components/providers/AuthProvider';
import { createClient } from '@/lib/supabase/client';
import { buildAuthHref } from '@/lib/auth/redirect';

function ResetPasswordForm() {
  const { t } = useTranslation(['auth', 'common']);
  const router = useRouter();
  const searchParams = useSearchParams();
  const { updatePassword, verifyRecoveryOtp, ready } = useAuth();

  const [checking, setChecking] = useState(true);
  const [hasSession, setHasSession] = useState(false);
  const [email, setEmail] = useState(searchParams.get('email') ?? '');
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [pending, setPending] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const mounted = true;
    async function check() {
      try {
        const supabase = createClient();
        const { data } = await supabase.auth.getSession();
        if (!mounted) return;
        setHasSession(Boolean(data.session));
      } catch {
        if (mounted) setHasSession(false);
      } finally {
        if (mounted) setChecking(false);
      }
    }
    if (ready) void check();
  }, [ready]);

  async function onVerifyCode(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setPending(true);
    const result = await verifyRecoveryOtp(email.trim(), code);
    setPending(false);
    if (result.error) {
      setError(result.error);
      return;
    }
    setHasSession(true);
  }

  async function onSubmitPassword(event: FormEvent) {
    event.preventDefault();
    setError(null);
    if (!isPasswordValid(password) || !passwordsMatch(password, confirmPassword)) {
      setError(t('auth:passwordInvalid'));
      return;
    }
    setPending(true);
    const result = await updatePassword(password);
    setPending(false);
    if (result.error) {
      setError(result.error);
      return;
    }
    setDone(true);
  }

  if (checking || !ready) {
    return (
      <AuthShell title={t('auth:resetPasswordTitle')}>
        <p className="text-sm text-[var(--color-muted)]">{t('common:loading')}</p>
      </AuthShell>
    );
  }

  if (done) {
    return (
      <AuthShell title={t('auth:resetPasswordTitle')}>
        <p className="rounded-[var(--radius-md)] bg-[var(--color-primary-soft)] px-4 py-3 text-sm text-[var(--color-primary)]">
          {t('auth:passwordUpdated')}
        </p>
        <Button className="mt-4 w-full" onClick={() => router.push('/sign-in')}>
          {t('common:signIn')}
        </Button>
      </AuthShell>
    );
  }

  if (!hasSession) {
    return (
      <AuthShell title={t('auth:enterResetCodeTitle')} description={t('auth:enterResetCodeBody')}>
        <form className="space-y-4" onSubmit={(event) => void onVerifyCode(event)}>
          <AuthField label={t('auth:email')} htmlFor="reset-email">
            <input
              id="reset-email"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              className={authInputClassName}
            />
          </AuthField>
          <AuthField label={t('auth:verificationCode')} htmlFor="reset-code">
            <input
              id="reset-code"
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
          <Button
            type="submit"
            className="w-full"
            disabled={pending || !email.trim() || code.trim().length !== 8}
          >
            {pending ? t('auth:verifying') : t('auth:verifyCode')}
          </Button>
        </form>
        <p className="mt-6 text-center text-sm text-[var(--color-muted)]">
          <Link
            href={buildAuthHref('/forgot-password', { email: email.trim() || null })}
            className="cursor-pointer font-semibold text-[var(--color-primary)] hover:underline"
          >
            {t('auth:sendResetCode')}
          </Link>
        </p>
      </AuthShell>
    );
  }

  return (
    <AuthShell title={t('auth:resetPasswordTitle')} description={t('auth:resetPasswordBody')}>
      <form className="space-y-4" onSubmit={(event) => void onSubmitPassword(event)}>
        <PasswordFields
          password={password}
          confirmPassword={confirmPassword}
          onPasswordChange={setPassword}
          onConfirmChange={setConfirmPassword}
        />
        {error ? (
          <p className="text-sm text-[var(--color-danger)]" role="alert">
            {error}
          </p>
        ) : null}
        <Button
          type="submit"
          className="w-full"
          disabled={
            pending || !isPasswordValid(password) || !passwordsMatch(password, confirmPassword)
          }
        >
          {pending ? t('auth:updating') : t('auth:updatePassword')}
        </Button>
      </form>
    </AuthShell>
  );
}

export default function ResetPasswordPage() {
  return (
    <Suspense fallback={null}>
      <ResetPasswordForm />
    </Suspense>
  );
}
