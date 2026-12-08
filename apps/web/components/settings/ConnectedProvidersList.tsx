'use client';

import { Mail } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

const LINKABLE_PROVIDERS = ['google', 'github'] as const;
type LinkableProvider = (typeof LINKABLE_PROVIDERS)[number];

type Props = {
  providers: string[];
  className?: string;
  onLink?: (provider: LinkableProvider) => Promise<void>;
  onUnlink?: (provider: string) => Promise<void>;
  busyProvider?: string | null;
};

function providerLabel(provider: string, t: (key: string) => string): string {
  if (provider === 'google') return t('auth:providerGoogle');
  if (provider === 'github') return t('auth:providerGitHub');
  if (provider === 'email') return t('auth:providerEmail');
  return provider;
}

function ProviderIcon({ provider }: { provider: string }) {
  if (provider === 'google') {
    return (
      <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden className="shrink-0">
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
  if (provider === 'github') {
    return (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden className="shrink-0">
        <path d="M12 .3a12 12 0 0 0-3.8 23.4c.6.1.8-.3.8-.6v-2.1c-3.3.7-4-1.6-4-1.6-.5-1.3-1.3-1.7-1.3-1.7-1-.7.1-.7.1-.7 1.1.1 1.7 1.2 1.7 1.2 1 .1.8 1.6 2.7 1.2.1-.8.4-1.3.8-1.6-2.7-.3-5.5-1.3-5.5-6a4.7 4.7 0 0 1 1.2-3.2c-.1-.3-.5-1.5.1-3.1 0 0 1-.3 3.3 1.2a11.3 11.3 0 0 1 6 0c2.3-1.5 3.3-1.2 3.3-1.2.6 1.6.2 2.8.1 3.1a4.7 4.7 0 0 1 1.2 3.2c0 4.7-2.8 5.7-5.5 6 .4.4.8 1.1.8 2.2v3.2c0 .3.2.7.8.6A12 12 0 0 0 12 .3z" />
      </svg>
    );
  }
  return <Mail className="h-4 w-4 shrink-0 text-[var(--color-muted)]" aria-hidden />;
}

export function ConnectedProvidersList({
  providers,
  className,
  onLink,
  onUnlink,
  busyProvider = null,
}: Props) {
  const { t } = useTranslation(['auth', 'common']);
  const [confirmUnlink, setConfirmUnlink] = useState<string | null>(null);
  const connected = new Set(providers);
  const canUnlink = providers.length > 1;
  const missingLinkable = LINKABLE_PROVIDERS.filter((provider) => !connected.has(provider));

  return (
    <div className={cn('space-y-3', className)}>
      {providers.length === 0 ? (
        <p className="text-sm text-[var(--color-muted)]">—</p>
      ) : (
        <ul className="flex flex-col gap-2">
          {providers.map((provider) => {
            const busy = busyProvider === provider;
            return (
              <li
                key={provider}
                className="flex items-center gap-3 rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface-soft)] px-3 py-2.5"
              >
                <ProviderIcon provider={provider} />
                <span className="min-w-0 flex-1 text-sm font-medium text-[var(--color-ink)]">
                  {providerLabel(provider, t)}
                </span>
                {onUnlink && canUnlink ? (
                  confirmUnlink === provider ? (
                    <span className="flex shrink-0 items-center gap-1.5">
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        disabled={busy}
                        className="border-[var(--color-danger)]/40 text-[var(--color-danger)]"
                        onClick={() => {
                          void onUnlink(provider).finally(() => setConfirmUnlink(null));
                        }}
                      >
                        {busy ? t('auth:updating') : t('auth:confirmUnlinkProvider')}
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        disabled={busy}
                        onClick={() => setConfirmUnlink(null)}
                      >
                        {t('common:cancel')}
                      </Button>
                    </span>
                  ) : (
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      disabled={busy || Boolean(busyProvider)}
                      className="shrink-0 text-[var(--color-muted)]"
                      onClick={() => setConfirmUnlink(provider)}
                    >
                      {t('auth:unlinkProvider')}
                    </Button>
                  )
                ) : onUnlink ? (
                  <span className="shrink-0 whitespace-nowrap text-right text-[10px] text-[var(--color-muted)]">
                    {t('auth:cannotUnlinkLastMethod')}
                  </span>
                ) : null}
              </li>
            );
          })}
        </ul>
      )}

      {onLink && missingLinkable.length > 0 ? (
        <div className="space-y-2">
          <p className="text-xs text-[var(--color-muted)]">{t('auth:linkProviderHint')}</p>
          <div className="flex flex-wrap gap-2">
            {missingLinkable.map((provider) => (
              <Button
                key={provider}
                type="button"
                size="sm"
                variant="outline"
                disabled={Boolean(busyProvider)}
                onClick={() => void onLink(provider)}
              >
                <ProviderIcon provider={provider} />
                {busyProvider === provider
                  ? t('auth:updating')
                  : t('auth:linkProvider', { provider: providerLabel(provider, t) })}
              </Button>
            ))}
          </div>
        </div>
      ) : null}
    </div>
  );
}
