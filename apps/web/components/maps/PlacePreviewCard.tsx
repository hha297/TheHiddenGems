'use client';

import Link from 'next/link';
import { useTranslation } from 'react-i18next';
import { MessageCircle, X } from 'lucide-react';
import { getCategoryBySlug } from '@hiddengems/categories';
import type { PlaceSummary } from '@hiddengems/types';
import { Button } from '@/components/ui/button';
import { iconLabelStartClass } from '@/components/ui/icon-label';
import { MapAnchorPopover, type ScreenPoint } from '@/components/maps/MapAnchorPopover';
import { PlaceAttribution } from '@/components/maps/PlaceAttribution';
import { PlaceCard } from '@/components/place/PlaceCard';
import type { PlacePerson, PlacePostPreview, PlacePreviewDetails } from '@/lib/places';
import { cn } from '@/lib/utils';

type PlacePreviewCardProps = {
  place: PlaceSummary;
  anchor: ScreenPoint | null;
  details?: PlacePreviewDetails | null;
  detailsLoading?: boolean;
  posts?: PlacePostPreview[];
  postsLoading?: boolean;
  onClose: () => void;
  onPointerEnter?: () => void;
  onPointerLeave?: () => void;
  onLikeChange?: (liked: boolean, count: number) => void;
  onDeleted?: () => void;
};

function contributorFromPosts(posts: PlacePostPreview[]): {
  person: PlacePerson | null;
  at: string | null;
} {
  const latest = posts.find((post) => post.authorId && post.authorName);
  if (!latest?.authorId || !latest.authorName) {
    return { person: null, at: null };
  }
  return {
    person: {
      id: latest.authorId,
      username: null,
      displayName: latest.authorName,
      avatarUrl: latest.authorAvatarUrl,
    },
    at: latest.createdAt,
  };
}

export function PlacePreviewCard({
  place,
  anchor,
  details = null,
  detailsLoading = false,
  posts = [],
  postsLoading = false,
  onClose,
  onPointerEnter,
  onPointerLeave,
  onLikeChange,
  onDeleted,
}: PlacePreviewCardProps) {
  const { t } = useTranslation(['places', 'categories', 'common']);
  const category = place.primaryCategorySlug
    ? getCategoryBySlug(place.primaryCategorySlug)
    : undefined;

  const coverUrl = details?.coverMediaUrl ?? place.coverMediaUrl;
  const { person: lastContributedBy, at: lastContributedAt } = contributorFromPosts(posts);

  return (
    <MapAnchorPopover
      anchor={anchor}
      aria-label={t('places:preview')}
      className="w-[min(calc(100%-4.5rem),360px)] overflow-visible border-0 bg-transparent p-0 shadow-none"
      onPointerEnter={onPointerEnter}
      onPointerLeave={onPointerLeave}
    >
      <div className="relative max-h-[min(70dvh,32rem)] overflow-y-auto overflow-x-hidden rounded-[var(--radius-xl)] border border-[var(--color-border)]/80 bg-[var(--color-surface)] shadow-[var(--shadow-high)]">
        <Button
          variant="ghost"
          size="icon"
          aria-label={t('common:close')}
          onClick={onClose}
          className="absolute top-2.5 right-2.5 z-10 h-8 w-8 min-h-8 rounded-full bg-[var(--color-surface)]/90 shadow-[var(--shadow-low)] backdrop-blur-sm"
        >
          <X className="h-3.5 w-3.5" />
        </Button>

        <PlaceCard
          variant="map"
          linkToDetail={false}
          isOwner={Boolean(details?.isOwner)}
          className="shadow-none ring-0 hover:translate-y-0 hover:shadow-none hover:ring-0"
          place={{
            id: place.id,
            slug: place.slug,
            name: place.name,
            locality: place.locality,
            countryCode: place.countryCode,
            primaryCategorySlug: place.primaryCategorySlug,
            coverMediaUrl: coverUrl,
            likeCount: details?.likeCount ?? 0,
            likedByMe: details?.likedByMe ?? false,
          }}
          onLikeChange={onLikeChange}
          onDeleted={onDeleted}
          footer={
            <div className="space-y-3 border-t border-[var(--color-border)]/70 pt-3">
              {!detailsLoading && (details?.createdBy || details?.updatedBy || lastContributedBy) ? (
                <PlaceAttribution
                  createdBy={details?.createdBy ?? null}
                  createdAt={details?.createdAt ?? null}
                  updatedBy={details?.updatedBy ?? null}
                  updatedAt={details?.updatedAt ?? null}
                  lastContributedBy={lastContributedBy}
                  lastContributedAt={lastContributedAt}
                />
              ) : null}

              <div>
                <div
                  className={cn(
                    iconLabelStartClass,
                    'mb-1.5 text-sm font-semibold tracking-wide text-[var(--color-muted)]',
                  )}
                >
                  <MessageCircle aria-hidden />
                  <span>{t('places:communityNotes')}</span>
                  {!postsLoading ? (
                    <span className="text-[var(--color-muted)]">({posts.length})</span>
                  ) : null}
                </div>

                {postsLoading ? (
                  <div className="space-y-1.5" aria-busy aria-label={t('common:loading')}>
                    <div className="h-12 animate-pulse rounded-[var(--radius-md)] bg-[var(--color-canvas)]" />
                    <div className="h-12 animate-pulse rounded-[var(--radius-md)] bg-[var(--color-canvas)] opacity-70" />
                  </div>
                ) : posts.length === 0 ? (
                  <p className="rounded-[var(--radius-md)] border border-dashed border-[var(--color-border)] px-2.5 py-2.5 text-sm leading-snug text-[var(--color-muted)]">
                    {t('places:noNotesYet')}
                  </p>
                ) : (
                  <ul className="max-h-28 space-y-1.5 overflow-auto">
                    {posts.slice(0, 2).map((post) => (
                      <li
                        key={post.id}
                        className="rounded-[var(--radius-md)] bg-[var(--color-canvas)] px-2.5 py-2"
                      >
                        {post.authorName ? (
                          <p className="text-sm font-semibold text-[var(--color-ink)]">
                            {post.authorName}
                          </p>
                        ) : null}
                        {post.body ? (
                          <p className="mt-0.5 line-clamp-2 text-sm leading-snug text-[var(--color-body)]">
                            {post.body}
                          </p>
                        ) : null}
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <div className="flex flex-col gap-2">
                <Link
                  href={`/places/${place.slug}`}
                  className="inline-flex h-11 w-full items-center justify-center rounded-[var(--radius-sm)] bg-[var(--color-primary)] text-sm font-semibold text-[var(--color-on-primary)] transition hover:bg-[var(--color-primary-hover)]"
                >
                  {t('places:openPlace')}
                </Link>
                <Link
                  href={`/places/${place.slug}#contribute`}
                  className="inline-flex h-11 w-full items-center justify-center rounded-[var(--radius-sm)] border border-[var(--color-border)] text-sm font-semibold text-[var(--color-ink)] transition hover:border-[var(--color-border-strong)]"
                >
                  {t('places:addNote')}
                </Link>
              </div>

              {category ? (
                <p className="sr-only">{t(`categories:${category.labelKey}`)}</p>
              ) : null}
            </div>
          }
        />
      </div>
    </MapAnchorPopover>
  );
}
