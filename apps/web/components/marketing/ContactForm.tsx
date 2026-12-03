'use client';

import { useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { getPrimaryContactEmail, isLegalIdentityReady } from '@/config/site-public-info';

type Status = 'idle' | 'submitting' | 'success' | 'error' | 'unavailable';

type ContactTopic = 'general' | 'account' | 'safety' | 'partnership';

export function ContactForm() {
  const { t } = useTranslation(['marketing', 'common']);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [topic, setTopic] = useState<ContactTopic>('general');
  const [message, setMessage] = useState('');
  const [status, setStatus] = useState<Status>('idle');
  const [errorDetail, setErrorDetail] = useState<string | null>(null);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setErrorDetail(null);

    const trimmedName = name.trim();
    const trimmedEmail = email.trim();
    const trimmedMessage = message.trim();
    const emailOk = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail);

    if (!trimmedName || !emailOk || trimmedMessage.length < 20) {
      setStatus('error');
      setErrorDetail(t('marketing:contactValidation'));
      return;
    }

    setStatus('submitting');
    try {
      const res = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: trimmedName,
          email: trimmedEmail,
          topic,
          message: trimmedMessage,
        }),
      });
      const payload = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        reason?: string;
        error?: string;
      };

      if (res.status === 503 || payload.reason === 'unavailable') {
        setStatus('unavailable');
        return;
      }

      if (!res.ok || !payload.ok) {
        setStatus('error');
        setErrorDetail(payload.error || t('marketing:contactError'));
        return;
      }

      setStatus('success');
      setName('');
      setEmail('');
      setMessage('');
      setTopic('general');
    } catch {
      setStatus('error');
      setErrorDetail(t('marketing:contactError'));
    }
  }

  const fieldClass =
    'mt-1.5 w-full rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2.5 text-sm text-[var(--color-ink)] outline-none transition focus:border-[var(--color-border-strong)] focus:shadow-[var(--focus-ring)]';
  const publicEmail = isLegalIdentityReady() ? getPrimaryContactEmail() : null;

  return (
    <div className="mt-10">
      <h2 className="text-xl font-semibold text-[var(--color-ink)]">
        {t('marketing:contactFormTitle')}
      </h2>

      {status === 'success' ? (
        <p className="mt-4 rounded-[var(--radius-sm)] bg-[var(--color-success-soft)] px-4 py-3 text-sm text-[var(--color-success)]">
          {t('marketing:contactSuccess')}
        </p>
      ) : null}

      {status === 'unavailable' ? (
        <div className="mt-4 space-y-3 rounded-[var(--radius-sm)] bg-[var(--color-surface-soft)] px-4 py-3 text-sm text-[var(--color-body)]">
          <p>{t('marketing:contactUnavailable')}</p>
          {publicEmail ? (
            <p>
              {t('marketing:contactEmailFallback')}:{' '}
              <a
                href={`mailto:${publicEmail}`}
                className="font-semibold text-[var(--color-primary)] underline-offset-2 hover:underline"
              >
                {publicEmail}
              </a>
            </p>
          ) : null}
          <div className="flex flex-wrap gap-3">
            <Link href="/help" className="font-semibold text-[var(--color-primary)] underline-offset-2 hover:underline">
              {t('marketing:contactAltHelp')}
            </Link>
            <Link
              href="/community-guidelines"
              className="font-semibold text-[var(--color-primary)] underline-offset-2 hover:underline"
            >
              {t('marketing:contactAltGuidelines')}
            </Link>
          </div>
        </div>
      ) : null}

      {status === 'error' && errorDetail ? (
        <p className="mt-4 rounded-[var(--radius-sm)] bg-[var(--color-danger-soft)] px-4 py-3 text-sm text-[var(--color-danger)]">
          {errorDetail}
        </p>
      ) : null}

      <form onSubmit={onSubmit} className="mt-6 space-y-4" noValidate>
        <label className="block text-sm font-medium text-[var(--color-ink)]">
          {t('marketing:contactName')}
          <input
            className={fieldClass}
            value={name}
            onChange={(e) => setName(e.target.value)}
            autoComplete="name"
            required
          />
        </label>
        <label className="block text-sm font-medium text-[var(--color-ink)]">
          {t('marketing:contactEmail')}
          <input
            type="email"
            className={fieldClass}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            autoComplete="email"
            required
          />
        </label>
        <label className="block text-sm font-medium text-[var(--color-ink)]">
          {t('marketing:contactTopic')}
          <select
            className={fieldClass}
            value={topic}
            onChange={(e) => setTopic(e.target.value as ContactTopic)}
          >
            <option value="general">{t('marketing:contactTopicGeneral')}</option>
            <option value="account">{t('marketing:contactTopicAccount')}</option>
            <option value="safety">{t('marketing:contactTopicSafety')}</option>
            <option value="partnership">{t('marketing:contactTopicPartnership')}</option>
          </select>
        </label>
        <label className="block text-sm font-medium text-[var(--color-ink)]">
          {t('marketing:contactMessage')}
          <textarea
            className={`${fieldClass} min-h-32 resize-y`}
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            required
            minLength={20}
          />
        </label>
        <Button type="submit" disabled={status === 'submitting'}>
          {status === 'submitting' ? t('common:loading') : t('marketing:contactSubmit')}
        </Button>
      </form>
    </div>
  );
}
