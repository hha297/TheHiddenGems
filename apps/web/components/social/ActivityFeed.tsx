'use client';

import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityFeedItem } from '@/components/social/ActivityFeedItem';
import { SuggestedPeople } from '@/components/social/SuggestedPeople';
import { Button } from '@/components/ui/button';
import { createClient } from '@/lib/supabase/client';
import { fetchFollowingFeed } from '@/lib/social/feed';
import type { ActivityFeedItem as ActivityFeedItemType } from '@/lib/social/types';

const PAGE_SIZE = 20;

export function ActivityFeed() {
  const { t } = useTranslation(['social', 'common']);
  const [items, setItems] = useState<ActivityFeedItemType[]>([]);
  const [total, setTotal] = useState(0);
  const [offset, setOffset] = useState(0);
  const [followingCount, setFollowingCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);

  const load = useCallback(async (append: boolean) => {
    if (append) setLoadingMore(true);
    else setLoading(true);
    try {
      const nextOffset = append ? offset : 0;
      const result = await fetchFollowingFeed({ limit: PAGE_SIZE, offset: nextOffset });
      setTotal(result.total);
      setOffset(nextOffset + result.items.length);
      setItems((prev) => (append ? [...prev, ...result.items] : result.items));
    } finally {
      setLoading(false);
      setLoadingMore(false);
    }
  }, [offset]);

  useEffect(() => {
    void load(false);
    void (async () => {
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) {
        setFollowingCount(0);
        return;
      }
      const { count } = await supabase
        .from('user_follows')
        .select('*', { count: 'exact', head: true })
        .eq('follower_id', user.id);
      setFollowingCount(count ?? 0);
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- initial load only
  }, []);

  if (loading) {
    return <p className="text-sm text-[var(--color-muted)]">{t('common:loading')}</p>;
  }

  if (items.length === 0) {
    const emptyTitle =
      followingCount === 0
        ? t('social:feedEmptyNoFollowsTitle')
        : t('social:feedEmptyQuietTitle');
    const emptyBody =
      followingCount === 0
        ? t('social:feedEmptyNoFollowsBody')
        : t('social:feedEmptyQuietBody');
    return (
      <div className="space-y-10">
        <div className="rounded-[var(--radius-md)] border border-dashed border-[var(--color-border)] px-6 py-10 text-center">
          <p className="text-base font-semibold text-[var(--color-ink)]">{emptyTitle}</p>
          <p className="mx-auto mt-2 max-w-md text-sm text-[var(--color-muted)]">{emptyBody}</p>
        </div>
        <SuggestedPeople />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <ul className="space-y-4">
        {items.map((item) => (
          <li key={item.id}>
            <ActivityFeedItem item={item} />
          </li>
        ))}
      </ul>
      {items.length < total ? (
        <Button
          type="button"
          variant="outline"
          disabled={loadingMore}
          onClick={() => void load(true)}
        >
          {loadingMore ? t('common:loading') : t('social:loadMore')}
        </Button>
      ) : null}
    </div>
  );
}