'use client';

import Link from 'next/link';
import { useTranslation } from 'react-i18next';
import { SocialAuthButtons } from '@/components/auth/SocialAuthButtons';
import {
  isOAuthOnlyAccount,
  type AuthProviderKind,
} from '@/lib/auth/account-providers';
import { buildAuthHref } from '@/lib/auth/redirect';
import { cn } from '@/lib/utils';

type ExistingAccountGuidanceProps = {
  email: string;
  nextPath?: string | null;
  providers?: AuthProviderKind[];
  emailConfirmed?: boolean | null;
  onOAuthError?: (message: string) => void;
  className?: string;
};

function primaryButtonClassName() {
  return 'inline-flex h-11 w-full cursor-pointer items-center justify-center rounded-[var(--radius-sm)] bg-[var(--color-primary)] px-3 text-sm font-semibold text-[var(--color-on-primary)] transition hover:opacity-95';
}

function secondaryButtonClassName() {
  return 'inline-flex h-11 w-full cursor-pointer items-center justify-center rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 text-sm font-semibold text-[var(--color-ink)] transition hover:border-[var(--color-border-strong)]';
}

/**
 * Provider-aware recovery when signup hits an existing Auth user.
 * OAuth-only accounts never see verify/reset actions.
 */
export function ExistingAccountGuidance({
  email,
  nextPath,
  providers = [],
  emailConfirmed = null,
  onOAuthError,
  className,
}: ExistingAccountGuidanceProps) {
  const { t } = useTranslation(['auth', 'common']);
  const trimmed = email.trim();
  const unique = [...new Set(providers)];
  const hasGoogle = unique.includes('google');
  const hasGitHub = unique.includes('github');
  const hasEmail = unique.includes('email');
  const oauthOnly = isOAuthOnlyAccount(unique);
  const known = unique.length > 0;

  let title = t('auth:existingAccountKnownTitle');
  let body = t('auth:existingAccountBody');

  if (known && hasGoogle && !hasGitHub && !hasEmail) {
    body = t('auth:existingAccountGoogleBody');
  } else if (known && hasGitHub && !hasGoogle && !hasEmail) {
    body = t('auth:existingAccountGitHubBody');
  } else if (known && hasEmail && !hasGoogle && !hasGitHub) {
    body = t('auth:existingAccountEmailBody');
  } else if (known && oauthOnly && hasGoogle && hasGitHub) {
    body = t('auth:existingAccountOAuthMultiBody');
  } else if (known && hasEmail) {
    body = t('auth:existingAccountMixedBody');
  } else {
    title = t('auth:existingAccountTitle');
    body = t('auth:existingAccountBody');
  }

  const showVerify = hasEmail && emailConfirmed === false;
  const showReset = hasEmail;
  const showEmailSignIn = hasEmail || !known;
  const oauthProviders = (
    known
      ? unique.filter((p): p is 'google' | 'github' => p === 'google' || p === 'github')
      : (['google', 'github'] as const)
  ) as Array<'google' | 'github'>;

  return (
    <div
      role="status"
      className={cn(
        'space-y-4 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-soft)] p-4',
        className,
      )}
    >
      <div className="space-y-1.5">
        <p className="text-sm font-semibold text-[var(--color-ink)]">{title}</p>
        <p className="text-sm leading-relaxed text-[var(--color-body)]">{body}</p>
      </div>

      <div className="space-y-2.5">
        {oauthProviders.length > 0 ? (
          <SocialAuthButtons
            nextPath={nextPath}
            providers={oauthProviders}
            emphasis={oauthOnly}
            onError={onOAuthError}
          />
        ) : null}

        {showEmailSignIn ? (
          <Link
            href={buildAuthHref('/sign-in', { email: trimmed || null, next: nextPath })}
            className={
              oauthOnly || (known && (hasGoogle || hasGitHub) && !hasEmail)
                ? secondaryButtonClassName()
                : primaryButtonClassName()
            }
          >
            {t('auth:existingAccountSignIn')}
          </Link>
        ) : null}

        {showVerify ? (
          <Link
            href={buildAuthHref('/verify-email', { email: trimmed || null, next: nextPath })}
            className={secondaryButtonClassName()}
          >
            {t('auth:existingAccountVerify')}
          </Link>
        ) : null}

        {showReset ? (
          <Link
            href={buildAuthHref('/forgot-password', { email: trimmed || null })}
            className="inline-flex h-11 w-full cursor-pointer items-center justify-center rounded-[var(--radius-sm)] text-sm font-semibold text-[var(--color-primary)] hover:underline"
          >
            {t('auth:existingAccountReset')}
          </Link>
        ) : null}
      </div>
    </div>
  );
}
