'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import * as Dialog from '@radix-ui/react-dialog';
import { X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/components/providers/AuthProvider';

type AuthDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  initialMode?: 'sign-in' | 'sign-up';
  onSuccess?: () => void;
};

export function AuthDialog({
  open,
  onOpenChange,
  initialMode = 'sign-in',
  onSuccess,
}: AuthDialogProps) {
  const { t } = useTranslation(['auth', 'common', 'forms']);
  const { signInWithPassword, signUpWithPassword } = useAuth();
  const [mode, setMode] = useState<'sign-in' | 'sign-up'>(initialMode);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  useEffect(() => {
    if (open) {
      setMode(initialMode);
      setError(null);
      setMessage(null);
    }
  }, [open, initialMode]);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setMessage(null);
    setPending(true);

    if (mode === 'sign-in') {
      const result = await signInWithPassword(email.trim(), password);
      setPending(false);
      if (result.error) {
        setError(result.error);
        return;
      }
      onOpenChange(false);
      onSuccess?.();
      return;
    }

    const result = await signUpWithPassword(email.trim(), password);
    setPending(false);
    if (result.error) {
      setError(result.error);
      return;
    }
    if (result.needsEmailConfirmation) {
      setMessage(t('auth:checkEmail'));
      return;
    }
    onOpenChange(false);
    onSuccess?.();
  }

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-[80] bg-black/40" />
        <Dialog.Content className="fixed top-1/2 left-1/2 z-[90] w-[min(100%-2rem,420px)] -translate-x-1/2 -translate-y-1/2 rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)] p-5 shadow-[var(--shadow-medium)] focus:outline-none">
          <div className="mb-4 flex items-start justify-between gap-3">
            <div>
              <Dialog.Title className="text-lg font-semibold text-[var(--color-ink)]">
                {mode === 'sign-in' ? t('auth:signInTitle') : t('auth:createAccountTitle')}
              </Dialog.Title>
              <Dialog.Description className="mt-1 text-sm text-[var(--color-body)]">
                {mode === 'sign-in' ? t('auth:signInBody') : t('auth:createAccountBody')}
              </Dialog.Description>
            </div>
            <Dialog.Close asChild>
              <Button variant="ghost" size="icon" aria-label={t('common:close')}>
                <X className="h-4 w-4" />
              </Button>
            </Dialog.Close>
          </div>

          <form className="space-y-3" onSubmit={(event) => void onSubmit(event)}>
            <label className="block">
              <span className="mb-1.5 block text-sm font-semibold text-[var(--color-ink)]">
                {t('auth:email')}
              </span>
              <input
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                className="h-11 w-full rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 text-sm focus:border-[var(--color-primary)] focus:shadow-[var(--focus-ring)] focus:outline-none"
              />
            </label>
            <label className="block">
              <span className="mb-1.5 block text-sm font-semibold text-[var(--color-ink)]">
                {t('auth:password')}
              </span>
              <input
                type="password"
                autoComplete={mode === 'sign-in' ? 'current-password' : 'new-password'}
                required
                minLength={6}
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                className="h-11 w-full rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 text-sm focus:border-[var(--color-primary)] focus:shadow-[var(--focus-ring)] focus:outline-none"
              />
            </label>

            {error ? <p className="text-sm text-[var(--color-danger)]">{error}</p> : null}
            {message ? <p className="text-sm text-[var(--color-success)]">{message}</p> : null}

            <Button type="submit" className="w-full" disabled={pending}>
              {mode === 'sign-in' ? t('common:signIn') : t('auth:createAccount')}
            </Button>
          </form>

          <p className="mt-4 text-center text-sm text-[var(--color-muted)]">
            {mode === 'sign-in' ? t('auth:noAccount') : t('auth:hasAccount')}{' '}
            <button
              type="button"
              className="font-semibold text-[var(--color-primary)]"
              onClick={() => {
                setMode(mode === 'sign-in' ? 'sign-up' : 'sign-in');
                setError(null);
                setMessage(null);
              }}
            >
              {mode === 'sign-in' ? t('auth:createAccount') : t('common:signIn')}
            </button>
          </p>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
