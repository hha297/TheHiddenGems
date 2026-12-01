'use client';

import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { X } from 'lucide-react';
import { Button } from '@/components/ui/button';

const INTRO_KEY = 'hiddengems.introDismissed';

export function IntroBanner() {
  const { t } = useTranslation('navigation');
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const dismissed = window.localStorage.getItem(INTRO_KEY) === '1';
    setVisible(!dismissed);
  }, []);

  if (!visible) return null;

  return (
    <div className="pointer-events-none absolute bottom-4 left-1/2 z-[30] w-[min(100%-2rem,420px)] -translate-x-1/2 md:bottom-6">
      <div className="pointer-events-auto rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)]/95 p-4 shadow-[var(--shadow-medium)] backdrop-blur-sm">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-[var(--color-ink)]">{t('introTitle')}</h2>
            <p className="mt-1 text-sm leading-relaxed text-[var(--color-body)]">{t('introBody')}</p>
          </div>
          <Button
            variant="ghost"
            size="icon"
            aria-label={t('dismissIntro')}
            onClick={() => {
              window.localStorage.setItem(INTRO_KEY, '1');
              setVisible(false);
            }}
          >
            <X className="h-4 w-4" />
          </Button>
        </div>
        <Button
          variant="secondary"
          size="sm"
          className="mt-3"
          onClick={() => {
            window.localStorage.setItem(INTRO_KEY, '1');
            setVisible(false);
          }}
        >
          {t('dismissIntro')}
        </Button>
      </div>
    </div>
  );
}
