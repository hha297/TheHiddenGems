'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useTranslation } from 'react-i18next';
import { FilePenLine, MessageCircle } from 'lucide-react';
import { getCategoryBySlug } from '@hiddengems/categories';
import type { PlaceSummary } from '@hiddengems/types';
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
  onSaveChange?: (saved: boolean) => void;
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
  onSaveChange,
  onDeleted,
}: PlacePreviewCardProps) {
  const { t } = useTranslation(['places', 'categories', 'common']);
  const category = place.primaryCategorySlug
    ? getCategoryBySlug(place.primaryCategorySlug)
    : undefined;

  const coverUrl = details?.coverMediaUrl ?? place.coverMediaUrl;
  const { person: lastContributedBy, at: lastContributedAt } = contributorFromPosts(posts);
  const detailHref = `/places/${place.slug}`;
  const isDraft = place.status === 'draft';

  const [saved, setSaved] = useState(Boolean(details?.savedByMe));

  useEffect(() => {
    setSaved(Boolean(details?.savedByMe));
  }, [details?.savedByMe, place.id]);

  function handleSavedChange(nextSaved: boolean) {
    setSaved(nextSaved);
    onSaveChange?.(nextSaved);
  }

  return (
    <MapAnchorPopover
      anchor={anchor}
      aria-label={isDraft ? t('places:statusDraft') : t('places:preview')}
      className="w-[min(calc(100%-1rem),30rem)] overflow-visible border-0 bg-transparent p-0 shadow-none sm:w-[min(calc(100%-2.5rem),34rem)]"
      onPointerEnter={onPointerEnter}
      onPointerLeave={onPointerLeave}
    >
      <div
        className={cn(
          'relative max-h-[min(70dvh,44rem)] overflow-y-auto overflow-x-hidden rounded-[var(--radius-xl)] border bg-[var(--color-surface)] shadow-[var(--shadow-high)] sm:max-h-[min(84dvh,44rem)]',
          isDraft
            ? 'border-dashed border-[var(--color-primary)]/45'
            : 'border-[var(--color-border)]/80',
        )}
      >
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
            region: place.region,
            addressLine: details?.addressLine ?? place.addressLine ?? null,
            primaryCategorySlug: place.primaryCategorySlug,
            coverMediaUrl: coverUrl,
            likeCount: details?.likeCount ?? 0,
            likedByMe: details?.likedByMe ?? false,
            savedByMe: saved,
            status: place.status,
            verificationStatus: place.verificationStatus ?? null,
            createdBy: details?.createdBy ?? null,
            createdAt: details?.createdAt ?? null,
          }}
          onLikeChange={isDraft ? undefined : onLikeChange}
          onSaveChange={isDraft ? undefined : handleSavedChange}
          onClose={onClose}
          onDeleted={onDeleted}
          footer={
            <div className="space-y-3 border-t border-[var(--color-border)]/70 pt-3">
              {isDraft ? (
                <p className="rounded-[var(--radius-md)] border border-dashed border-[var(--color-primary)]/35 bg-[var(--color-primary-soft)]/40 px-2.5 py-2.5 text-sm leading-snug text-[var(--color-body)]">
                  {t('places:draftPreviewHint')}
                </p>
              ) : (
                <>
                  {!detailsLoading &&
                  (details?.updatedBy || lastContributedBy) ? (
                    <PlaceAttribution
                      createdBy={details?.createdBy ?? null}
                      createdAt={details?.createdAt ?? null}
                      updatedBy={details?.updatedBy ?? null}
                      updatedAt={details?.updatedAt ?? null}
                      lastContributedBy={lastContributedBy}
                      lastContributedAt={lastContributedAt}
                      hideCreatedBy
                    />
                  ) : null}

                  <section className="overflow-hidden rounded-[var(--radius-md)] border border-[var(--color-border)]/80 bg-[var(--color-canvas)]">
                    <div className="flex w-full items-center gap-1.5 border-b border-[var(--color-border)]/70 px-2.5 py-2 text-sm font-semibold tracking-wide text-[var(--color-muted)] [&_svg]:size-[1.25em] [&_svg]:shrink-0">
                      <MessageCircle aria-hidden />
                      <span>{t('places:communityNotes')}</span>
                      {!postsLoading ? (
                        <span className="text-[var(--color-muted)]">({posts.length})</span>
                      ) : null}
                    </div>

                    {postsLoading ? (
                      <div
                        className="space-y-2 px-2.5 py-2.5"
                        aria-busy
                        aria-label={t('common:loading')}
                      >
                        <div className="h-10 animate-pulse rounded-[var(--radius-sm)] bg-[var(--color-surface)]" />
                        <div className="h-10 animate-pulse rounded-[var(--radius-sm)] bg-[var(--color-surface)] opacity-70" />
                      </div>
                    ) : posts.length === 0 ? (
                      <p className="px-2.5 py-2.5 text-sm leading-snug text-[var(--color-muted)]">
                        {t('places:noNotesYet')}
                      </p>
                    ) : (
                      <ul className="max-h-36 divide-y divide-[var(--color-border)]/60 overflow-auto">
                        {posts.slice(0, 2).map((post) => (
                          <li key={post.id} className="px-2.5 py-2">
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
                  </section>
                </>
              )}

              <div className="flex flex-col gap-2">
                {isDraft ? (
                  <>
                    <Link
                      href={detailHref}
                      className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-[var(--radius-sm)] bg-[var(--color-primary)] text-sm font-semibold text-[var(--color-on-primary)] transition hover:bg-[var(--color-primary-hover)]"
                    >
                      <FilePenLine className="h-4 w-4" aria-hidden />
                      {t('places:continueEditing')}
                    </Link>
                    <Link
                      href={detailHref}
                      className="inline-flex h-11 w-full items-center justify-center rounded-[var(--radius-sm)] border border-[var(--color-border)] text-sm font-semibold text-[var(--color-ink)] transition hover:border-[var(--color-border-strong)]"
                    >
                      {t('places:publish')}
                    </Link>
                  </>
                ) : (
                  <>
                    <Link
                      href={detailHref}
                      className="inline-flex h-11 w-full items-center justify-center rounded-[var(--radius-sm)] bg-[var(--color-primary)] text-sm font-semibold text-[var(--color-on-primary)] transition hover:bg-[var(--color-primary-hover)]"
                    >
                      {t('places:openPlace')}
                    </Link>
                    <Link
                      href={`${detailHref}#contribute`}
                      className="inline-flex h-11 w-full items-center justify-center rounded-[var(--radius-sm)] border border-[var(--color-border)] text-sm font-semibold text-[var(--color-ink)] transition hover:border-[var(--color-border-strong)]"
                    >
                      {t('places:addNote')}
                    </Link>
                  </>
                )}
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
