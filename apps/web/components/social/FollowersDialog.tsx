'use client';

import { useCallback, useEffect, useState } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { useTranslation } from 'react-i18next';
import { Search, X } from 'lucide-react';
import { useAuth } from '@/components/providers/AuthProvider';
import { UserListItem } from '@/components/social/UserListItem';
import { Button } from '@/components/ui/button';
import { listFollowUsers, listViewerFollowingAmong } from '@/lib/social/follows';
import type { FollowListKind, PublicUserSummary } from '@/lib/social/types';
import { cn } from '@/lib/utils';

const PAGE_SIZE = 24;

type FollowersDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  userId: string;
  kind: FollowListKind;
};

export function FollowersDialog({ open, onOpenChange, userId, kind }: FollowersDialogProps) {
  const { t } = useTranslation(['social', 'common', 'auth']);
  const { user: viewer } = useAuth();
  const [query, setQuery] = useState('');
  const [offset, setOffset] = useState(0);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [users, setUsers] = useState<PublicUserSummary[]>([]);
  const [followingIds, setFollowingIds] = useState<Set<string>>(() => new Set());

  const title = kind === 'followers' ? t('social:followers') : t('social:followingCount');

  const syncFollowingState = useCallback(
    async (list: PublicUserSummary[], replace: boolean) => {
      if (!viewer?.id) {
        if (replace) setFollowingIds(new Set());
        return;
      }
      // Own Following list: every row is someone the viewer follows.
      if (kind === 'following' && userId === viewer.id) {
        setFollowingIds((prev) => {
          const next = replace ? new Set<string>() : new Set(prev);
          for (const row of list) next.add(row.id);
          return next;
        });
        return;
      }
      try {
        const ids = await listViewerFollowingAmong(list.map((row) => row.id));
        setFollowingIds((prev) => {
          const next = replace ? new Set<string>() : new Set(prev);
          for (const id of ids) next.add(id);
          return next;
        });
      } catch {
        /* keep prior follow badges */
      }
    },
    [kind, userId, viewer?.id],
  );

  const load = useCallback(
    async (append: boolean) => {
      setLoading(true);
      setError(null);
      try {
        const nextOffset = append ? offset : 0;
        const result = await listFollowUsers({
          userId,
          kind,
          query: query.trim() || undefined,
          limit: PAGE_SIZE,
          offset: nextOffset,
        });
        setTotal(result.total);
        setOffset(nextOffset + result.users.length);
        setUsers((prev) => (append ? [...prev, ...result.users] : result.users));
        await syncFollowingState(result.users, !append);
      } catch {
        setError(t('auth:loadFailed'));
      } finally {
        setLoading(false);
      }
    },
    [userId, kind, query, offset, t, syncFollowingState],
  );

  useEffect(() => {
    if (!open) return;
    setUsers([]);
    setOffset(0);
    void load(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- reset when dialog opens
  }, [open, userId, kind]);

  useEffect(() => {
    if (!open) return;
    const handle = window.setTimeout(() => {
      setOffset(0);
      void load(false);
    }, 300);
    return () => window.clearTimeout(handle);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- debounced search
  }, [query]);

  const emptyTitle =
    kind === 'followers' ? t('social:emptyFollowersTitle') : t('social:emptyFollowingTitle');
  const emptyBody =
    kind === 'followers' ? t('social:emptyFollowersBody') : t('social:emptyFollowingBody');

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-[80] bg-[var(--color-overlay)]" />
        <Dialog.Content
          className={cn(
            'fixed top-1/2 left-1/2 z-[81] flex max-h-[min(85dvh,36rem)] w-[min(100%-1.5rem,28rem)] -translate-x-1/2 -translate-y-1/2 flex-col',
            'rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)] shadow-[var(--shadow-medium)]',
          )}
        >
          <div className="flex items-center justify-between gap-3 border-b border-[var(--color-border)] px-5 py-4">
            <Dialog.Title className="text-base font-semibold text-[var(--color-ink)]">{title}</Dialog.Title>
            <Dialog.Close asChild>
              <Button variant="ghost" size="icon" aria-label={t('common:close')} className="h-9 w-9">
                <X className="h-4 w-4" />
              </Button>
            </Dialog.Close>
          </div>

          <div className="border-b border-[var(--color-border)] px-5 py-3">
            <label className="relative block">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[var(--color-muted)]" />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={t('social:searchPeople')}
                className="w-full rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface-soft)] py-2 pr-3 pl-9 text-sm text-[var(--color-ink)] outline-none focus:shadow-[var(--focus-ring)]"
              />
            </label>
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto px-5">
            {error ? (
              <p className="py-6 text-sm text-[var(--color-danger)]" role="alert">
                {error}
              </p>
            ) : loading && users.length === 0 ? (
              <p className="py-6 text-sm text-[var(--color-muted)]">{t('common:loading')}</p>
            ) : users.length === 0 ? (
              <div className="py-8 text-center">
                <p className="text-sm font-semibold text-[var(--color-ink)]">{emptyTitle}</p>
                <p className="mt-2 text-sm text-[var(--color-muted)]">{emptyBody}</p>
              </div>
            ) : (
              <ul>
                {users.map((user) => (
                  <li key={user.id} className="border-b border-[var(--color-border)]/60 last:border-0">
                    <UserListItem
                      user={user}
                      initialFollowing={followingIds.has(user.id)}
                      onFollowChange={(following) => {
                        setFollowingIds((prev) => {
                          const next = new Set(prev);
                          if (following) next.add(user.id);
                          else next.delete(user.id);
                          return next;
                        });
                      }}
                    />
                  </li>
                ))}
              </ul>
            )}
          </div>

          {users.length < total ? (
            <div className="border-t border-[var(--color-border)] px-5 py-3">
              <Button
                type="button"
                variant="outline"
                className="w-full"
                disabled={loading}
                onClick={() => void load(true)}
              >
                {loading ? t('common:loading') : t('social:loadMore')}
              </Button>
            </div>
          ) : null}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}