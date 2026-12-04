'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslation } from 'react-i18next';
import { Loader2, UserCheck, UserMinus, UserPlus } from 'lucide-react';
import { AuthRequiredDialog } from '@/components/auth/AuthRequiredDialog';
import { persistAuthReturn, useAuth } from '@/components/providers/AuthProvider';
import { Button } from '@/components/ui/button';
import { iconLabelClass } from '@/components/ui/icon-label';
import { useToast } from '@/components/ui/toast';
import { buildAuthHref } from '@/lib/auth/redirect';
import { followUser, unfollowUser } from '@/lib/social/follows';
import { cn } from '@/lib/utils';

type FollowButtonProps = {
  userId: string;
  initialFollowing?: boolean;
  compact?: boolean;
  /** Icon-only control — use beside a name where a full chip is too heavy. */
  iconOnly?: boolean;
  /** Lightweight text control beside a display name (Instagram-style). */
  variant?: 'button' | 'text';
  className?: string;
  onChange?: (following: boolean) => void;
};

export function FollowButton({
  userId,
  initialFollowing = false,
  compact = false,
  iconOnly = false,
  variant = 'button',
  className,
  onChange,
}: FollowButtonProps) {
  const { t } = useTranslation(['social', 'auth', 'common']);
  const router = useRouter();
  const { user, isAuthenticated, ready } = useAuth();
  const { pushToast } = useToast();
  const [following, setFollowing] = useState(initialFollowing);
  const [hovering, setHovering] = useState(false);
  const [pending, setPending] = useState(false);
  const [authOpen, setAuthOpen] = useState(false);

  useEffect(() => {
    setFollowing(initialFollowing);
  }, [initialFollowing, userId]);

  if (user?.id && user.id === userId) return null;

  async function toggle() {
    if (!ready) return;
    if (!isAuthenticated) {
      setAuthOpen(true);
      return;
    }
    if (pending) return;

    const next = !following;
    setPending(true);
    setFollowing(next);
    onChange?.(next);
    try {
      if (next) await followUser(userId);
      else await unfollowUser(userId);
    } catch {
      setFollowing(!next);
      onChange?.(!next);
      pushToast({ tone: 'error', title: t('social:followFailed') });
    } finally {
      setPending(false);
    }
  }

  const label = following
    ? hovering
      ? t('social:unfollow')
      : t('social:following')
    : t('social:follow');

  const Icon = following ? (hovering ? UserMinus : UserCheck) : UserPlus;

  if (variant === 'text') {
    return (
      <>
        <button
          type="button"
          disabled={pending}
          aria-pressed={following}
          aria-label={label}
          title={label}
          className={cn(
            'inline-flex cursor-pointer items-center gap-1 text-sm leading-none font-semibold transition',
            following
              ? hovering
                ? 'text-[var(--color-danger)]'
                : 'text-[var(--color-muted)]'
              : 'text-[var(--color-primary)] hover:text-[var(--color-primary-hover)]',
            'disabled:cursor-not-allowed disabled:opacity-60',
            className,
          )}
          onMouseEnter={() => setHovering(true)}
          onMouseLeave={() => setHovering(false)}
          onFocus={() => setHovering(true)}
          onBlur={() => setHovering(false)}
          onClick={(event) => {
            event.preventDefault();
            event.stopPropagation();
            void toggle();
          }}
        >
          {pending ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden />
          ) : (
            <Icon className="h-3.5 w-3.5" aria-hidden />
          )}
          <span>{label}</span>
        </button>
        <AuthRequiredDialog
          open={authOpen}
          onOpenChange={setAuthOpen}
          title={t('auth:signInToContinueTitle')}
          description={t('auth:signInToContinueBody')}
          onSignIn={() => {
            persistAuthReturn({
              path: typeof window !== 'undefined' ? window.location.pathname : '/',
            });
            router.push(buildAuthHref('/sign-in', { next: window.location.pathname }));
          }}
          onCreateAccount={() => {
            persistAuthReturn({
              path: typeof window !== 'undefined' ? window.location.pathname : '/',
            });
            router.push(buildAuthHref('/sign-up', { next: window.location.pathname }));
          }}
        />
      </>
    );
  }

  return (
    <>
      <Button
        type="button"
        size={iconOnly ? 'icon' : compact ? 'sm' : 'default'}
        variant={following ? (hovering ? 'outline' : 'secondary') : 'primary'}
        disabled={pending}
        aria-pressed={following}
        aria-label={label}
        title={label}
        className={cn(
          iconOnly
            ? 'h-9 w-9 shrink-0 rounded-full'
            : cn(
                iconLabelClass,
                'h-10 min-h-10 px-3',
                compact ? 'min-w-0' : 'min-w-0 w-full sm:w-auto sm:min-w-[7.5rem]',
              ),
          following && hovering && 'border-[var(--color-danger)] text-[var(--color-danger)]',
          className,
        )}
        onMouseEnter={() => setHovering(true)}
        onMouseLeave={() => setHovering(false)}
        onFocus={() => setHovering(true)}
        onBlur={() => setHovering(false)}
        onClick={() => void toggle()}
      >
        {pending ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <Icon className="h-4 w-4" aria-hidden />}
        {iconOnly ? null : <span>{label}</span>}
      </Button>

      <AuthRequiredDialog
        open={authOpen}
        onOpenChange={setAuthOpen}
        title={t('auth:signInToContinueTitle')}
        description={t('auth:signInToContinueBody')}
        onSignIn={() => {
          persistAuthReturn({ path: typeof window !== 'undefined' ? window.location.pathname : '/' });
          router.push(buildAuthHref('/sign-in', { next: window.location.pathname }));
        }}
        onCreateAccount={() => {
          persistAuthReturn({ path: typeof window !== 'undefined' ? window.location.pathname : '/' });
          router.push(buildAuthHref('/sign-up', { next: window.location.pathname }));
        }}
      />
    </>
  );
}
