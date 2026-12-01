'use client';

import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { NotificationList } from '@/components/social/NotificationList';
import { SoftAuthGate } from '@/components/social/SoftAuthGate';
import { SiteHeader } from '@/components/layout/SiteHeader';
import { Button } from '@/components/ui/button';
import {
  listNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from '@/lib/social/notifications';
import type { NotificationItem } from '@/lib/social/types';

export default function NotificationsPage() {
  const { t } = useTranslation(['social', 'common']);

  return (
    <>
      <SiteHeader contextLabel={t('social:notifications')} />
      <main className="mx-auto max-w-lg px-4 py-8 sm:px-6">
        <h1 className="mb-6 text-2xl font-semibold text-[var(--color-ink)]">{t('social:notifications')}</h1>
        <SoftAuthGate
          title={t('social:notifications')}
          description={t('social:notificationsEmptyBody')}
        >
          <NotificationsPanel />
        </SoftAuthGate>
      </main>
    </>
  );
}

function NotificationsPanel() {
  const { t } = useTranslation(['social', 'common']);
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(() => {
    setLoading(true);
    void listNotifications({ limit: 50 })
      .then(setItems)
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function handleMarkAll() {
    await markAllNotificationsRead();
    setItems((prev) => prev.map((row) => ({ ...row, isRead: true })));
  }

  async function handleSelect(item: NotificationItem) {
    if (!item.isRead) {
      await markNotificationRead(item.id);
      setItems((prev) => prev.map((row) => (row.id === item.id ? { ...row, isRead: true } : row)));
    }
  }

  if (loading) {
    return <p className="text-sm text-[var(--color-muted)]">{t('common:loading')}</p>;
  }

  return (
    <div className="overflow-hidden rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)]">
      <div className="flex items-center justify-end border-b border-[var(--color-border)] px-4 py-3">
        <Button type="button" variant="ghost" size="sm" onClick={() => void handleMarkAll()}>
          {t('social:markAllRead')}
        </Button>
      </div>
      <NotificationList items={items} onSelect={(item) => void handleSelect(item)} />
    </div>
  );
}