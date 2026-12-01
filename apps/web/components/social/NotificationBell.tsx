'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useTranslation } from 'react-i18next';
import * as Popover from '@radix-ui/react-popover';
import { Bell } from 'lucide-react';
import { NotificationList } from '@/components/social/NotificationList';
import { useAuth } from '@/components/providers/AuthProvider';
import { Button } from '@/components/ui/button';
import {
  getUnreadNotificationCount,
  listNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from '@/lib/social/notifications';
import type { NotificationItem } from '@/lib/social/types';
import { cn } from '@/lib/utils';

export function NotificationBell() {
  const { t } = useTranslation(['social', 'common']);
  const router = useRouter();
  const { isAuthenticated, ready } = useAuth();
  const [open, setOpen] = useState(false);
  const [unread, setUnread] = useState(0);
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [loading, setLoading] = useState(false);

  const refreshCount = useCallback(() => {
    if (!isAuthenticated) {
      setUnread(0);
      return;
    }
    void getUnreadNotificationCount()
      .then(setUnread)
      .catch(() => setUnread(0));
  }, [isAuthenticated]);

  const refreshList = useCallback(() => {
    if (!isAuthenticated) {
      setItems([]);
      return;
    }
    setLoading(true);
    void listNotifications({ limit: 12 })
      .then(setItems)
      .catch(() => setItems([]))
      .finally(() => setLoading(false));
  }, [isAuthenticated]);

  useEffect(() => {
    if (!ready) return;
    refreshCount();
    const interval = window.setInterval(refreshCount, 60_000);
    return () => window.clearInterval(interval);
  }, [ready, isAuthenticated, refreshCount]);

  useEffect(() => {
    if (open) refreshList();
  }, [open, refreshList]);

  async function handleSelect(item: NotificationItem) {
    if (!item.isRead) {
      try {
        await markNotificationRead(item.id);
        setUnread((c) => Math.max(0, c - 1));
        setItems((prev) =>
          prev.map((row) => (row.id === item.id ? { ...row, isRead: true } : row)),
        );
      } catch {
        /* ignore */
      }
    }
    if (item.type === 'followed_place' || item.type === 'followed_contribution') {
      setOpen(false);
      router.push('/feed');
    }
  }

  async function handleMarkAll() {
    try {
      await markAllNotificationsRead();
      setUnread(0);
      setItems((prev) => prev.map((row) => ({ ...row, isRead: true })));
    } catch {
      /* ignore */
    }
  }

  if (!ready || !isAuthenticated) return null;

  return (
    <Popover.Root open={open} onOpenChange={setOpen}>
      <Popover.Trigger asChild>
        <Button
          variant="ghost"
          size="icon"
          aria-label={t('social:notifications')}
          className={cn('relative h-9 w-9 min-h-9', open && 'bg-[var(--color-surface-soft)]')}
        >
          <Bell className="h-4 w-4" />
          {unread > 0 ? (
            <span className="absolute top-1 right-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-[var(--color-primary)] px-1 text-[10px] font-bold text-[var(--color-on-primary)]">
              {unread > 9 ? '9+' : unread}
            </span>
          ) : null}
        </Button>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          align="end"
          sideOffset={8}
          className="z-[70] w-[min(100vw-1.5rem,22rem)] overflow-hidden rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] shadow-[var(--shadow-medium)]"
        >
          <div className="flex items-center justify-between gap-2 border-b border-[var(--color-border)] px-4 py-3">
            <p className="text-sm font-semibold text-[var(--color-ink)]">{t('social:notifications')}</p>
            {unread > 0 ? (
              <button
                type="button"
                className="text-xs font-semibold text-[var(--color-primary)] hover:underline"
                onClick={() => void handleMarkAll()}
              >
                {t('social:markAllRead')}
              </button>
            ) : null}
          </div>
          {loading ? (
            <p className="px-4 py-6 text-sm text-[var(--color-muted)]">{t('common:loading')}</p>
          ) : (
            <NotificationList items={items} compact onSelect={(item) => void handleSelect(item)} />
          )}
          <div className="border-t border-[var(--color-border)] p-2">
            <Button type="button" variant="ghost" size="sm" className="w-full" asChild>
              <Link href="/notifications" onClick={() => setOpen(false)}>
                {t('social:notifications')}
              </Link>
            </Button>
          </div>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}