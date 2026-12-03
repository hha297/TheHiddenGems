'use client';

import { useTranslation } from 'react-i18next';
import type { AppLocale } from '@hiddengems/i18n';
import { getFaq } from '@/content/public';
import { FaqHelpPage } from '@/components/marketing/doc/FaqHelpPage';
import { useAppChrome } from '@/components/providers/AppProviders';

export default function HelpPage() {
  const { locale } = useAppChrome();
  const { t } = useTranslation(['marketing']);
  const content = getFaq(locale as AppLocale);
  const notice = locale === 'en' ? null : t('marketing:legalEnglishCanonical');
  return <FaqHelpPage content={content} translationNotice={notice} />;
}
