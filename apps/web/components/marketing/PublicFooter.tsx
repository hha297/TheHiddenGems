'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FaApple, FaGooglePlay } from 'react-icons/fa6';
import { BrandMark } from '@/components/brand/BrandMark';
import { LocaleSwitcher } from '@/components/layout/LocaleSwitcher';
import { useAppChrome } from '@/components/providers/AppProviders';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import {
  formatOperatorAddressInline,
  getDisplayOperatorName,
  getPrimaryContactEmail,
  isLegalIdentityReady,
  sitePublicInfo,
} from '@/config/site-public-info';

const FOOTER_COLUMNS = [
  {
    titleKey: 'footerDiscover' as const,
    links: [
      { href: '/', key: 'footerExploreMap' as const },
      { href: '/collections', key: 'navCollections' as const },
      { href: '/?view=list', key: 'footerFeaturedPlaces' as const },
      { href: '/how-it-works', key: 'navHowItWorks' as const },
      { href: '/about', key: 'navAbout' as const },
    ],
  },
  {
    titleKey: 'footerContributors' as const,
    links: [
      { href: '/places/new', key: 'navCreatePlace' as const },
      { href: '/community-guidelines', key: 'footerGuidelines' as const },
      { href: '/contact', key: 'footerReport' as const },
    ],
  },
  {
    titleKey: 'footerCommunity' as const,
    links: [
      { href: '/help', key: 'footerHelp' as const },
      { href: '/contact', key: 'footerContact' as const },
      { href: '/about', key: 'footerMission' as const },
    ],
  },
  {
    titleKey: 'footerLegal' as const,
    links: [
      { href: '/terms', key: 'footerTerms' as const },
      { href: '/privacy', key: 'footerPrivacy' as const },
      { href: '/cookies', key: 'footerCookies' as const },
    ],
  },
] as const;

const storeBtnClass =
  'inline-flex items-center gap-2.5 rounded-[10px] border border-white/15 bg-[#0b0c0b] px-3 py-2 text-left transition hover:border-white/35 hover:bg-black focus-visible:outline-none focus-visible:shadow-[var(--focus-ring)]';

export function PublicFooter() {
  const { t } = useTranslation(['marketing', 'common']);
  const router = useRouter();
  const { locale, setLocale } = useAppChrome();
  const [appModalOpen, setAppModalOpen] = useState(false);
  const [storeLabel, setStoreLabel] = useState<'Google Play' | 'App Store'>('Google Play');
  const year = new Date().getFullYear();
  const identityReady = isLegalIdentityReady();
  const operatorName = getDisplayOperatorName();
  const operatorEmail = getPrimaryContactEmail();
  const operatorAddress = formatOperatorAddressInline();
  const operatorPhone = sitePublicInfo.contacts.phone?.trim() || null;
  const copyrightHolder =
    sitePublicInfo.documents.copyrightHolder?.trim() || 'The Hidden Gems';

  function openComingSoon(store: 'Google Play' | 'App Store') {
    setStoreLabel(store);
    setAppModalOpen(true);
  }

  return (
    <footer className="border-t border-[var(--color-border)] bg-[var(--color-surface-dark)] text-[var(--color-on-dark)]">
      <div className="mx-auto max-w-[1320px] px-4 pt-10 pb-6 sm:px-6 lg:px-8">
        <div className="grid gap-10 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,2fr)]">
          <div className="max-w-md space-y-4">
            <BrandMark className="[&_span]:text-[var(--color-accent)]" wordmarkClassName="inline" />
            <p className="text-sm leading-relaxed text-white/70">{t('marketing:footerTagline')}</p>
            {identityReady ? (
              <div className="space-y-1 text-xs leading-relaxed text-white/45">
                {operatorName ? <p>{operatorName}</p> : null}
                {operatorAddress ? <p>{operatorAddress}</p> : null}
                {operatorEmail ? (
                  <p>
                    <a
                      href={`mailto:${operatorEmail}`}
                      className="transition hover:text-white focus-visible:outline-none focus-visible:shadow-[var(--focus-ring)]"
                    >
                      {operatorEmail}
                    </a>
                  </p>
                ) : null}
                {operatorPhone ? (
                  <p>
                    <a
                      href={`tel:${operatorPhone.replace(/\s+/g, '')}`}
                      className="transition hover:text-white focus-visible:outline-none focus-visible:shadow-[var(--focus-ring)]"
                    >
                      {operatorPhone}
                    </a>
                  </p>
                ) : null}
              </div>
            ) : (
              <p className="text-xs leading-relaxed text-white/45">{t('marketing:footerOperatorPending')}</p>
            )}

            <div className="pt-1">
              <p className="text-xs font-semibold tracking-[0.08em] text-[var(--color-accent)] uppercase">
                {t('marketing:footerGetTheApp')}
              </p>
              <div className="mt-2.5 flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  className={storeBtnClass}
                  onClick={() => openComingSoon('Google Play')}
                >
                  <FaGooglePlay className="size-6 shrink-0 text-[#34A853]" aria-hidden />
                  <span className="leading-tight">
                    <span className="block text-[9px] tracking-[0.04em] text-white/55 uppercase">
                      Get it on
                    </span>
                    <span className="block text-[13px] font-semibold text-white">Google Play</span>
                  </span>
                </button>
                <button
                  type="button"
                  className={storeBtnClass}
                  onClick={() => openComingSoon('App Store')}
                >
                  <FaApple className="size-6 shrink-0 text-white" aria-hidden />
                  <span className="leading-tight">
                    <span className="block text-[9px] tracking-[0.04em] text-white/55 uppercase">
                      Download on the
                    </span>
                    <span className="block text-[13px] font-semibold text-white">App Store</span>
                  </span>
                </button>
              </div>
            </div>
          </div>

          <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
            {FOOTER_COLUMNS.map((column) => (
              <div key={column.titleKey}>
                <p className="text-xs font-semibold tracking-[0.08em] text-[var(--color-accent)] uppercase">
                  {t(`marketing:${column.titleKey}`)}
                </p>
                <ul className="mt-4 space-y-2.5">
                  {column.links.map((link) => (
                    <li key={`${column.titleKey}-${link.key}-${link.href}`}>
                      <Link
                        href={link.href}
                        className="text-sm text-white/75 transition hover:text-white focus-visible:outline-none focus-visible:shadow-[var(--focus-ring)]"
                      >
                        {t(`marketing:${link.key}`)}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>

        <div className="mt-6 flex flex-col gap-3 border-t border-white/10 pt-4 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-xs text-white/55">
            {t('marketing:footerCopyright', { year, holder: copyrightHolder })}
          </p>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            <Link href="/terms" className="text-xs text-white/60 transition hover:text-white">
              {t('marketing:footerTerms')}
            </Link>
            <Link href="/privacy" className="text-xs text-white/60 transition hover:text-white">
              {t('marketing:footerPrivacy')}
            </Link>
            <Link href="/cookies" className="text-xs text-white/60 transition hover:text-white">
              {t('marketing:footerCookies')}
            </Link>
            <LocaleSwitcher
              locale={locale}
              onChange={setLocale}
              label={t('common:language')}
              size="sm"
              className="text-white/80 hover:bg-white/10 hover:text-white"
            />
          </div>
        </div>
      </div>

      <ConfirmDialog
        open={appModalOpen}
        onOpenChange={setAppModalOpen}
        title={t('marketing:footerAppComingSoonTitle')}
        description={t('marketing:footerAppComingSoonBody', { store: storeLabel })}
        cancelLabel={t('common:close')}
        confirmLabel={t('marketing:footerAppComingSoonCta')}
        onConfirm={() => {
          setAppModalOpen(false);
          router.push('/contact');
        }}
      />
    </footer>
  );
}
