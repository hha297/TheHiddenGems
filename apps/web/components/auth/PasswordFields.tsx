'use client';

import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Check, Circle, Eye, EyeOff } from 'lucide-react';
import {
  evaluatePassword,
  passwordStrength,
  passwordsMatch,
  type PasswordRequirementId,
  type PasswordStrength,
} from '@hiddengems/core';
import { AuthField, authInputClassName } from '@/components/auth/auth-field';
import { cn } from '@/lib/utils';

type PasswordFieldsProps = {
  password: string;
  confirmPassword: string;
  onPasswordChange: (value: string) => void;
  onConfirmChange: (value: string) => void;
  autoCompletePassword?: string;
  showConfirm?: boolean;
};

const STRENGTH_WIDTH: Record<PasswordStrength, string> = {
  empty: 'w-0',
  weak: 'w-1/3',
  fair: 'w-2/3',
  strong: 'w-full',
};

const STRENGTH_COLOR: Record<PasswordStrength, string> = {
  empty: 'bg-transparent',
  weak: 'bg-[var(--color-danger)]',
  fair: 'bg-[var(--color-warning)]',
  strong: 'bg-[var(--color-success)]',
};

export function PasswordFields({
  password,
  confirmPassword,
  onPasswordChange,
  onConfirmChange,
  autoCompletePassword = 'new-password',
  showConfirm = true,
}: PasswordFieldsProps) {
  const { t } = useTranslation('auth');
  const [showPassword, setShowPassword] = useState(false);
  const [confirmVisible, setConfirmVisible] = useState(false);

  const requirements = useMemo(() => evaluatePassword(password), [password]);
  const strength = useMemo(() => passwordStrength(password), [password]);
  const match =
    confirmPassword.length > 0 ? passwordsMatch(password, confirmPassword) : null;

  return (
    <div className="space-y-4">
      <AuthField label={t('password')} htmlFor="auth-password">
        <div className="relative">
          <input
            id="auth-password"
            type={showPassword ? 'text' : 'password'}
            autoComplete={autoCompletePassword}
            required
            value={password}
            onChange={(event) => onPasswordChange(event.target.value)}
            className={cn(authInputClassName, 'pr-11')}
          />
          <button
            type="button"
            className="absolute top-1/2 right-2 inline-flex h-8 w-8 -translate-y-1/2 cursor-pointer items-center justify-center rounded-[var(--radius-sm)] text-[var(--color-muted)] hover:bg-[var(--color-surface-soft)] hover:text-[var(--color-ink)]"
            aria-label={showPassword ? t('hidePassword') : t('showPassword')}
            onClick={() => setShowPassword((prev) => !prev)}
          >
            {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
          </button>
        </div>
      </AuthField>

      <div aria-live="polite">
        <div className="mb-2 flex items-center justify-between gap-2">
          <span className="text-xs font-medium text-[var(--color-muted)]">
            {t(`passwordStrength.${strength}`)}
          </span>
        </div>
        <div className="h-1.5 overflow-hidden rounded-full bg-[var(--color-surface-muted)]">
          <div
            className={cn(
              'h-full rounded-full transition-all duration-200',
              STRENGTH_WIDTH[strength],
              STRENGTH_COLOR[strength],
            )}
          />
        </div>

        <ul className="mt-3 space-y-1.5">
          {requirements.map((item) => (
            <RequirementRow
              key={item.id}
              id={item.id}
              satisfied={item.satisfied}
              label={t(`passwordRequirements.${item.id}`)}
            />
          ))}
        </ul>
      </div>

      {showConfirm ? (
        <AuthField
          label={t('confirmPassword')}
          htmlFor="auth-confirm-password"
          error={match === false ? t('passwordsDoNotMatch') : null}
        >
          <div className="relative">
            <input
              id="auth-confirm-password"
              type={confirmVisible ? 'text' : 'password'}
              autoComplete="new-password"
              required
              value={confirmPassword}
              onChange={(event) => onConfirmChange(event.target.value)}
              aria-invalid={match === false}
              className={cn(authInputClassName, 'pr-11')}
            />
            <button
              type="button"
              className="absolute top-1/2 right-2 inline-flex h-8 w-8 -translate-y-1/2 cursor-pointer items-center justify-center rounded-[var(--radius-sm)] text-[var(--color-muted)] hover:bg-[var(--color-surface-soft)] hover:text-[var(--color-ink)]"
              aria-label={confirmVisible ? t('hidePassword') : t('showPassword')}
              onClick={() => setConfirmVisible((prev) => !prev)}
            >
              {confirmVisible ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
          {match === true ? (
            <p className="mt-1 flex items-center gap-1.5 text-xs text-[var(--color-success)]">
              <Check className="h-3.5 w-3.5" strokeWidth={2.5} aria-hidden />
              {t('passwordsMatch')}
            </p>
          ) : null}
        </AuthField>
      ) : null}
    </div>
  );
}

function RequirementRow({
  id,
  satisfied,
  label,
}: {
  id: PasswordRequirementId;
  satisfied: boolean;
  label: string;
}) {
  return (
    <li
      className={cn(
        'flex items-start gap-2 text-xs',
        satisfied ? 'text-[var(--color-success)]' : 'text-[var(--color-muted)]',
      )}
    >
      <span className="mt-0.5 shrink-0" aria-hidden>
        {satisfied ? (
          <span className="flex h-4 w-4 items-center justify-center rounded-full bg-[var(--color-success)] text-white">
            <Check className="h-2.5 w-2.5" strokeWidth={3} />
          </span>
        ) : (
          <Circle className="h-4 w-4" strokeWidth={1.75} />
        )}
      </span>
      <span>
        <span className="sr-only">{id}: </span>
        {label}
      </span>
    </li>
  );
}
