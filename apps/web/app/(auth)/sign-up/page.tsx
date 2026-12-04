'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { isPasswordValid, isUsernameValid, passwordsMatch } from '@hiddengems/core';
import { AuthShell } from '@/components/auth/AuthShell';
import { AuthField, authInputClassName } from '@/components/auth/auth-field';
import { ExistingAccountGuidance } from '@/components/auth/ExistingAccountGuidance';
import { PasswordFields } from '@/components/auth/PasswordFields';
import { SocialAuthButtons } from '@/components/auth/SocialAuthButtons';
import { Button } from '@/components/ui/button';
import { persistAuthReturn, useAuth } from '@/components/providers/AuthProvider';
import type { AuthProviderKind } from '@/lib/auth/account-providers';
import { buildAuthHref, safeRedirectPath } from '@/lib/auth/redirect';
import { focusFirstInvalidField } from '@/lib/focus-invalid-field';

function SignUpForm() {
  const { t } = useTranslation(['auth', 'common']);
  const router = useRouter();
  const searchParams = useSearchParams();
  const { signUpWithPassword } = useAuth();
  const nextPath = safeRedirectPath(searchParams.get('next'), '/');

  const [fullName, setFullName] = useState('');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState(searchParams.get('email') ?? '');
  const [phone, setPhone] = useState('');
  const [addressLine, setAddressLine] = useState('');
  const [city, setCity] = useState('');
  const [postcode, setPostcode] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [existingAccount, setExistingAccount] = useState(false);
  const [existingProviders, setExistingProviders] = useState<AuthProviderKind[]>([]);
  const [existingEmailConfirmed, setExistingEmailConfirmed] = useState<boolean | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [pending, setPending] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  function usernameErrorMessage(value: string): string | null {
    if (!value.trim()) return t('auth:usernameInvalid');
    if (!isUsernameValid(value)) return t('auth:usernameInvalid');
    return null;
  }

  function validate(values?: {
    fullName?: string;
    username?: string;
    email?: string;
    password?: string;
    confirmPassword?: string;
  }): { ok: boolean; firstId: string | null; errors: Record<string, string> } {
    const nextFullName = values?.fullName ?? fullName;
    const nextUsername = values?.username ?? username;
    const nextEmail = values?.email ?? email;
    const nextPassword = values?.password ?? password;
    const nextConfirm = values?.confirmPassword ?? confirmPassword;

    const next: Record<string, string> = {};
    let firstId: string | null = null;
    if (!nextFullName.trim()) {
      next.fullName = t('auth:fullNameRequired');
      firstId ??= 'sign-up-name';
    }
    const usernameMsg = usernameErrorMessage(nextUsername);
    if (usernameMsg) {
      next.username = usernameMsg;
      firstId ??= 'sign-up-username';
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(nextEmail.trim())) {
      next.email = t('auth:emailRequired');
      firstId ??= 'sign-up-email';
    }
    if (!isPasswordValid(nextPassword)) {
      next.password = t('auth:passwordInvalid');
      firstId ??= 'auth-password';
    }
    if (!passwordsMatch(nextPassword, nextConfirm)) {
      next.confirm = t('auth:passwordsDoNotMatch');
      firstId ??= 'auth-confirm-password';
    }
    setFieldErrors(next);
    return { ok: Object.keys(next).length === 0, firstId, errors: next };
  }

  /** Autofill often paints the DOM without firing React onChange — sync from the event target. */
  function readInput(event: FormEvent<HTMLInputElement>): string {
    return event.currentTarget.value;
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitted(true);
    setError(null);
    setExistingAccount(false);
    setExistingProviders([]);
    setExistingEmailConfirmed(null);

    // Re-read controlled fields from the DOM in case autofill skipped onChange.
    const readById = (id: string, fallback: string) =>
      (document.getElementById(id) as HTMLInputElement | null)?.value ?? fallback;
    const synced = {
      fullName: readById('sign-up-name', fullName),
      username: readById('sign-up-username', username),
      email: readById('sign-up-email', email),
      password: readById('auth-password', password),
      confirmPassword: readById('auth-confirm-password', confirmPassword),
    };
    setFullName(synced.fullName);
    setUsername(synced.username);
    setEmail(synced.email);
    setPassword(synced.password);
    setConfirmPassword(synced.confirmPassword);

    const { ok, firstId } = validate(synced);
    if (!ok) {
      focusFirstInvalidField([firstId]);
      return;
    }
    setPending(true);
    persistAuthReturn({ path: nextPath });

    const result = await signUpWithPassword(synced.email.trim(), synced.password, {
      fullName: synced.fullName.trim(),
      username: synced.username.trim(),
      phone: phone.trim() || undefined,
      addressLine: addressLine.trim() || undefined,
      city: city.trim() || undefined,
      postcode: postcode.trim() || undefined,
    });
    setPending(false);

    if (result.existingAccount) {
      setExistingAccount(true);
      setExistingProviders(result.providers);
      setExistingEmailConfirmed(result.emailConfirmed);
      return;
    }

    if (result.error) {
      setError(result.error);
      return;
    }

    if (result.needsEmailConfirmation) {
      router.push(
        buildAuthHref('/verify-email', {
          email: synced.email.trim(),
          next: nextPath,
        }),
      );
      return;
    }

    router.replace(nextPath);
  }

  const usernameLiveError =
    submitted || username.trim().length > 0 ? usernameErrorMessage(username) : null;

  return (
    <AuthShell title={t('auth:createAccountTitle')} description={t('auth:createAccountBody')}>
      <SocialAuthButtons
        nextPath={nextPath}
        onError={(message) => setError(message || t('auth:oauthFailed'))}
      />

      <div className="my-6 flex items-center gap-3">
        <div className="h-px flex-1 bg-[var(--color-border)]" />
        <span className="text-xs font-medium tracking-wide text-[var(--color-muted)] uppercase">
          {t('auth:orContinueWithEmail')}
        </span>
        <div className="h-px flex-1 bg-[var(--color-border)]" />
      </div>

      <form className="space-y-4" onSubmit={(event) => void onSubmit(event)} noValidate>
        <AuthField
          label={t('auth:fullName')}
          htmlFor="sign-up-name"
          error={fieldErrors.fullName}
        >
          <input
            id="sign-up-name"
            name="sign-up-name"
            type="text"
            autoComplete="name"
            required
            value={fullName}
            onChange={(event) => setFullName(event.target.value)}
            onInput={(event) => setFullName(readInput(event))}
            placeholder={t('auth:fullNamePlaceholder')}
            aria-invalid={Boolean(fieldErrors.fullName)}
            className={authInputClassName}
          />
        </AuthField>

        <AuthField
          label={t('auth:username')}
          htmlFor="sign-up-username"
          hint={t('auth:usernameHint')}
          error={fieldErrors.username ?? usernameLiveError}
        >
          <input
            id="sign-up-username"
            name="sign-up-username"
            type="text"
            autoComplete="username"
            required
            value={username}
            onChange={(event) => {
              const value = event.target.value;
              setUsername(value);
              if (submitted || value.trim().length > 0) {
                setFieldErrors((prev) => {
                  const msg = usernameErrorMessage(value);
                  if (!msg) {
                    const { username: _removed, ...rest } = prev;
                    return rest;
                  }
                  return { ...prev, username: msg };
                });
              }
            }}
            onInput={(event) => setUsername(readInput(event))}
            placeholder={t('auth:usernamePlaceholder')}
            aria-invalid={Boolean(fieldErrors.username ?? usernameLiveError)}
            className={authInputClassName}
          />
        </AuthField>

        <AuthField label={t('auth:email')} htmlFor="sign-up-email" error={fieldErrors.email}>
          <input
            id="sign-up-email"
            name="sign-up-email"
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            onInput={(event) => setEmail(readInput(event))}
            aria-invalid={Boolean(fieldErrors.email)}
            className={authInputClassName}
          />
        </AuthField>

        <AuthField label={t('auth:phoneOptional')} htmlFor="sign-up-phone">
          <input
            id="sign-up-phone"
            type="tel"
            autoComplete="tel"
            value={phone}
            onChange={(event) => setPhone(event.target.value)}
            placeholder={t('auth:phonePlaceholder')}
            className={authInputClassName}
          />
        </AuthField>

        <fieldset className="space-y-3 rounded-[var(--radius-md)] border border-[var(--color-border)] p-3">
          <legend className="px-1 text-sm font-semibold text-[var(--color-ink)]">
            {t('auth:addressOptional')}
          </legend>
          <p className="text-xs leading-relaxed text-[var(--color-muted)]">{t('auth:addressHint')}</p>
          <AuthField label={t('auth:addressLine')} htmlFor="sign-up-address-line">
            <input
              id="sign-up-address-line"
              type="text"
              autoComplete="street-address"
              value={addressLine}
              onChange={(event) => setAddressLine(event.target.value)}
              placeholder={t('auth:addressLinePlaceholder')}
              className={authInputClassName}
            />
          </AuthField>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-[1fr_8rem]">
            <AuthField label={t('auth:city')} htmlFor="sign-up-city">
              <input
                id="sign-up-city"
                type="text"
                autoComplete="address-level2"
                value={city}
                onChange={(event) => setCity(event.target.value)}
                placeholder={t('auth:cityPlaceholder')}
                className={authInputClassName}
              />
            </AuthField>
            <AuthField label={t('auth:postcode')} htmlFor="sign-up-postcode">
              <input
                id="sign-up-postcode"
                type="text"
                autoComplete="postal-code"
                value={postcode}
                onChange={(event) => setPostcode(event.target.value)}
                placeholder={t('auth:postcodePlaceholder')}
                className={authInputClassName}
              />
            </AuthField>
          </div>
        </fieldset>

        <PasswordFields
          password={password}
          confirmPassword={confirmPassword}
          onPasswordChange={setPassword}
          onConfirmChange={setConfirmPassword}
        />
        {fieldErrors.password ? (
          <p className="text-xs text-[var(--color-danger)]">{fieldErrors.password}</p>
        ) : null}
        {fieldErrors.confirm ? (
          <p className="text-xs text-[var(--color-danger)]">{fieldErrors.confirm}</p>
        ) : null}

        {error ? (
          <p className="text-sm text-[var(--color-danger)]" role="alert">
            {error}
          </p>
        ) : null}

        {existingAccount ? (
          <ExistingAccountGuidance
            email={email}
            nextPath={nextPath}
            providers={existingProviders}
            emailConfirmed={existingEmailConfirmed}
            onOAuthError={(message) => setError(message || t('auth:oauthFailed'))}
          />
        ) : null}

        <Button type="submit" className="w-full" disabled={pending}>
          {pending ? t('auth:creatingAccount') : t('auth:createAccount')}
        </Button>
      </form>

      <p className="mt-6 text-center text-sm text-[var(--color-muted)]">
        {t('auth:hasAccount')}{' '}
        <Link
          href={buildAuthHref('/sign-in', { email: email.trim() || null, next: nextPath })}
          className="cursor-pointer font-semibold text-[var(--color-primary)] hover:underline"
        >
          {t('common:signIn')}
        </Link>
      </p>
    </AuthShell>
  );
}

export default function SignUpPage() {
  return (
    <Suspense fallback={null}>
      <SignUpForm />
    </Suspense>
  );
}
