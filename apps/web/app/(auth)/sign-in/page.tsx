'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Eye, EyeOff } from 'lucide-react';
import { AuthShell } from '@/components/auth/AuthShell';
import { AuthField, authInputClassName } from '@/components/auth/auth-field';
import { SocialAuthButtons } from '@/components/auth/SocialAuthButtons';
import { Button } from '@/components/ui/button';
import {
  clearAuthReturn,
  persistAuthReturn,
  readAuthReturn,
  useAuth,
} from '@/components/providers/AuthProvider';
import { buildAuthHref, safeRedirectPath } from '@/lib/auth/redirect';
import { focusFormValidationTarget } from '@/lib/focus-invalid-field';
import { cn } from '@/lib/utils';

function SignInForm() {
  const { t } = useTranslation(['auth', 'common']);
  const router = useRouter();
  const searchParams = useSearchParams();
  const { ready, isAuthenticated, signInWithPassword } = useAuth();

  const nextFromQuery = safeRedirectPath(searchParams.get('next'), '/');
  const queryError = searchParams.get('error');

  const [email, setEmail] = useState(searchParams.get('email') ?? '');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [error, setError] = useState<string | null>(queryError);
  const [recoveryKind, setRecoveryKind] = useState<'invalid_credentials' | 'email_not_confirmed' | null>(
    null,
  );
  const [pending, setPending] = useState(false);

  useEffect(() => {
    const stored = readAuthReturn();
    if (stored?.path && nextFromQuery === '/') {
      // keep stored return; pages that need a specific next pass ?next=
    }
  }, [nextFromQuery]);

  useEffect(() => {
    if (!ready || !isAuthenticated) return;
    const stored = readAuthReturn();
    clearAuthReturn();
    const destination = safeRedirectPath(stored?.path ?? nextFromQuery, '/');
    router.replace(destination);
  }, [ready, isAuthenticated, nextFromQuery, router]);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setRecoveryKind(null);

    const form = event.currentTarget;
    if (!form.checkValidity()) {
      focusFormValidationTarget(form, ['sign-in-email', 'sign-in-password']);
      form.reportValidity();
      return;
    }

    setPending(true);
    persistAuthReturn({ path: nextFromQuery });
    const result = await signInWithPassword(email.trim(), password, { rememberMe });
    setPending(false);
    if (result.error) {
      if (result.failureKind === 'email_not_confirmed') {
        setError(t('auth:signInEmailNotConfirmed'));
        setRecoveryKind('email_not_confirmed');
      } else if (result.failureKind === 'invalid_credentials') {
        setError(t('auth:signInInvalidCredentials'));
        setRecoveryKind('invalid_credentials');
      } else {
        setError(result.error);
      }
      focusFormValidationTarget(form, ['sign-in-password', 'sign-in-email']);
      return;
    }
    clearAuthReturn();
    router.replace(nextFromQuery);
  }

  return (
    <AuthShell title={t('auth:signInTitle')} description={t('auth:signInBody')}>
      <SocialAuthButtons
        nextPath={nextFromQuery}
        onError={(message) => setError(message || t('auth:oauthFailed'))}
      />

      <div className="my-6 flex items-center gap-3">
        <div className="h-px flex-1 bg-[var(--color-border)]" />
        <span className="text-xs font-medium tracking-wide text-[var(--color-muted)] uppercase">
          {t('auth:orContinueWithEmail')}
        </span>
        <div className="h-px flex-1 bg-[var(--color-border)]" />
      </div>

      <form className="space-y-4" onSubmit={(event) => void onSubmit(event)}>
        <AuthField label={t('auth:email')} htmlFor="sign-in-email">
          <input
            id="sign-in-email"
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            className={authInputClassName}
          />
        </AuthField>

        <AuthField label={t('auth:password')} htmlFor="sign-in-password">
          <div className="relative">
            <input
              id="sign-in-password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="current-password"
              required
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              className={cn(authInputClassName, 'pr-11')}
            />
            <button
              type="button"
              className="absolute top-1/2 right-2 inline-flex h-8 w-8 -translate-y-1/2 cursor-pointer items-center justify-center rounded-[var(--radius-sm)] text-[var(--color-muted)] hover:bg-[var(--color-surface-soft)] hover:text-[var(--color-ink)]"
              aria-label={showPassword ? t('auth:hidePassword') : t('auth:showPassword')}
              onClick={() => setShowPassword((prev) => !prev)}
            >
              {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
        </AuthField>

        <div className="flex items-center justify-between gap-3">
          <label className="inline-flex cursor-pointer items-center gap-2 text-sm text-[var(--color-body)]">
            <input
              type="checkbox"
              checked={rememberMe}
              onChange={(event) => setRememberMe(event.target.checked)}
              className="h-4 w-4 cursor-pointer rounded border-[var(--color-border)] accent-[var(--color-primary)]"
            />
            {t('auth:rememberMe')}
          </label>
          <Link
            href={buildAuthHref('/forgot-password', { email: email.trim() || null })}
            className="cursor-pointer text-sm font-semibold text-[var(--color-primary)] hover:underline"
          >
            {t('auth:forgotPassword')}
          </Link>
        </div>

        {error ? (
          <div className="space-y-2" role="alert">
            <p className="text-sm text-[var(--color-danger)]">{error}</p>
            {recoveryKind === 'invalid_credentials' ? (
              <p className="text-sm leading-relaxed text-[var(--color-body)]">
                {t('auth:signInRecoveryHint')}
              </p>
            ) : null}
            {recoveryKind === 'email_not_confirmed' ? (
              <Link
                href={buildAuthHref('/verify-email', {
                  email: email.trim() || null,
                  next: nextFromQuery,
                })}
                className="inline-flex text-sm font-semibold text-[var(--color-primary)] hover:underline"
              >
                {t('auth:signInVerifyInstead')}
              </Link>
            ) : null}
          </div>
        ) : null}

        <Button type="submit" className="w-full" disabled={pending}>
          {pending ? t('auth:signingIn') : t('common:signIn')}
        </Button>
      </form>

      <p className="mt-6 text-center text-sm text-[var(--color-muted)]">
        {t('auth:noAccount')}{' '}
        <Link
          href={buildAuthHref('/sign-up', { email: email.trim() || null, next: nextFromQuery })}
          className="cursor-pointer font-semibold text-[var(--color-primary)] hover:underline"
        >
          {t('auth:createAccount')}
        </Link>
      </p>
    </AuthShell>
  );
}

export default function SignInPage() {
  return (
    <Suspense fallback={null}>
      <SignInForm />
    </Suspense>
  );
}
