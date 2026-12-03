'use client';

import { useTranslation } from 'react-i18next';
import type { AppLocale } from '@hiddengems/i18n';
import { getDoc, type PublicDocSlug } from '@/content/public';
import { useAppChrome } from '@/components/providers/AppProviders';
import { PublicDocShell } from '@/components/marketing/doc/PublicDocShell';

type PublicDocPageProps = {
  slug: PublicDocSlug;
  children?: React.ReactNode;
};

export function PublicDocPage({ slug, children }: PublicDocPageProps) {
  const { locale } = useAppChrome();
  const { t } = useTranslation(['marketing']);
  const content = getDoc(locale as AppLocale, slug);
  const notice = locale === 'en' ? null : t('marketing:legalEnglishCanonical');

  return (
    <PublicDocShell content={content} translationNotice={notice}>
      {children}
    </PublicDocShell>
  );
}
