'use client';

import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Loader2 } from 'lucide-react';
import { useAuth } from '@/components/providers/AuthProvider';
import { cn } from '@/lib/utils';

type SocialProvider = 'google' | 'github';

type SocialAuthButtonsProps = {
  nextPath?: string | null;
  onError?: (message: string) => void;
  /** Limit which OAuth buttons render. Default: both. */
  providers?: SocialProvider[];
  /** Use primary CTA styling (provider-specific duplicate recovery). */
  emphasis?: boolean;
};

export function SocialAuthButtons({
  nextPath,
  onError,
  providers = ['google', 'github'],
  emphasis = false,
}: SocialAuthButtonsProps) {
  const { t } = useTranslation('auth');
  const { signInWithOAuth } = useAuth();
  const [pending, setPending] = useState<SocialProvider | null>(null);
  const showGoogle = providers.includes('google');
  const showGitHub = providers.includes('github');

  async function start(provider: SocialProvider) {
    if (pending) return;
    setPending(provider);
    const result = await signInWithOAuth(provider, nextPath);
    if (result.error) {
      onError?.(result.error);
      setPending(null);
    }
    // On success the browser navigates away to the provider.
  }

  if (!showGoogle && !showGitHub) return null;

  return (
    <div className="space-y-2.5">
      {showGoogle ? (
        <SocialButton
          label={t('continueWithGoogle')}
          pendingLabel={t('oauthRedirectingGoogle')}
          pending={pending === 'google'}
          disabled={pending != null}
          emphasis={emphasis}
          onClick={() => void start('google')}
          icon={<GoogleIcon />}
        />
      ) : null}
      {showGitHub ? (
        <SocialButton
          label={t('continueWithGitHub')}
          pendingLabel={t('oauthRedirectingGitHub')}
          pending={pending === 'github'}
          disabled={pending != null}
          emphasis={emphasis}
          onClick={() => void start('github')}
          icon={<GitHubIcon />}
        />
      ) : null}
    </div>
  );
}

function SocialButton({
  label,
  pendingLabel,
  icon,
  pending,
  disabled,
  emphasis,
  onClick,
}: {
  label: string;
  pendingLabel: string;
  icon: React.ReactNode;
  pending: boolean;
  disabled: boolean;
  emphasis?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      aria-busy={pending || undefined}
      className={cn(
        'inline-flex h-11 w-full cursor-pointer items-center justify-center gap-2.5 rounded-[var(--radius-sm)] px-3 text-sm font-semibold transition',
        'focus-visible:outline-none focus-visible:shadow-[var(--focus-ring)]',
        'disabled:cursor-not-allowed disabled:opacity-60',
        emphasis
          ? 'bg-[var(--color-primary)] text-[var(--color-on-primary)] hover:opacity-95'
          : 'border border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-ink)] hover:border-[var(--color-border-strong)] hover:bg-[var(--color-surface-soft)]',
      )}
    >
      {pending ? (
        <Loader2 className="h-[18px] w-[18px] shrink-0 animate-spin" aria-hidden />
      ) : (
        icon
      )}
      <span>{pending ? pendingLabel : label}</span>
    </button>
  );
}

function GoogleIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden>
      <path
        fill="#FFC107"
        d="M43.6 20.5H42V20H24v8h11.3C33.7 32.9 29.3 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.1 8 3l5.7-5.7C34.2 6.1 29.4 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.5-.4-3.5z"
      />
      <path
        fill="#FF3D00"
        d="M6.3 14.7l6.6 4.8C14.7 16.1 19 12 24 12c3.1 0 5.8 1.1 8 3l5.7-5.7C34.2 6.1 29.4 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"
      />
      <path
        fill="#4CAF50"
        d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.3 35.9 26.8 37 24 37c-5.3 0-9.7-3.1-11.3-7.5l-6.5 5C9.5 39.6 16.2 44 24 44z"
      />
      <path
        fill="#1976D2"
        d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.1-4.1 5.6l.1.1 6.2 5.2C39.2 37.3 44 32 44 24c0-1.3-.1-2.5-.4-3.5z"
      />
    </svg>
  );
}

function GitHubIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
      <path d="M12 .3a12 12 0 0 0-3.8 23.4c.6.1.8-.3.8-.6v-2.1c-3.3.7-4-1.6-4-1.6-.5-1.3-1.3-1.7-1.3-1.7-1-.7.1-.7.1-.7 1.1.1 1.7 1.2 1.7 1.2 1 .1.8 1.6 2.7 1.2.1-.8.4-1.3.8-1.6-2.7-.3-5.5-1.3-5.5-6a4.7 4.7 0 0 1 1.2-3.2c-.1-.3-.5-1.5.1-3.1 0 0 1-.3 3.3 1.2a11.3 11.3 0 0 1 6 0c2.3-1.5 3.3-1.2 3.3-1.2.6 1.6.2 2.8.1 3.1a4.7 4.7 0 0 1 1.2 3.2c0 4.7-2.8 5.7-5.5 6 .4.4.8 1.1.8 2.2v3.2c0 .3.2.7.8.6A12 12 0 0 0 12 .3z" />
    </svg>
  );
}
