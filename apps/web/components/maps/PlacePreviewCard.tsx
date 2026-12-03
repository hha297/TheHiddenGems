'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useTranslation } from 'react-i18next';
import { Bookmark, MessageCircle } from 'lucide-react';
import { getCategoryBySlug } from '@hiddengems/categories';
import type { PlaceSummary } from '@hiddengems/types';
import { AuthRequiredDialog } from '@/components/auth/AuthRequiredDialog';
import { MapAnchorPopover, type ScreenPoint } from '@/components/maps/MapAnchorPopover';
import { PlaceAttribution } from '@/components/maps/PlaceAttribution';
import { PlaceCard } from '@/components/place/PlaceCard';
import { SaveCollectionDialog } from '@/components/place/SaveCollectionDialog';
import { persistAuthReturn, useAuth } from '@/components/providers/AuthProvider';
import { iconLabelStartClass } from '@/components/ui/icon-label';
import { buildAuthHref } from '@/lib/auth/redirect';
import { prefetchUserCollections } from '@/lib/place-detail';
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
  const { t } = useTranslation(['places', 'categories', 'common', 'auth']);
  const router = useRouter();
  const { isAuthenticated, ready } = useAuth();
  const category = place.primaryCategorySlug
    ? getCategoryBySlug(place.primaryCategorySlug)
    : undefined;

  const coverUrl = details?.coverMediaUrl ?? place.coverMediaUrl;
  const { person: lastContributedBy, at: lastContributedAt } = contributorFromPosts(posts);
  const detailHref = `/places/${place.slug}`;

  const [saved, setSaved] = useState(Boolean(details?.savedByMe));
  const [saveOpen, setSaveOpen] = useState(false);
  const [authOpen, setAuthOpen] = useState(false);

  useEffect(() => {
    setSaved(Boolean(details?.savedByMe));
  }, [details?.savedByMe, place.id]);

  useEffect(() => {
    if (!ready || !isAuthenticated) return;
    prefetchUserCollections(place.id);
  }, [ready, isAuthenticated, place.id]);

  function requireAuth(): boolean {
    if (!ready) return false;
    if (isAuthenticated) return true;
    setAuthOpen(true);
    return false;
  }

  function goAuth(mode: 'sign-in' | 'sign-up') {
    persistAuthReturn({ path: detailHref, intent: 'save' });
    router.push(buildAuthHref(mode === 'sign-in' ? '/sign-in' : '/sign-up', { next: detailHref }));
  }

  function openSaveDialog() {
    if (!requireAuth()) return;
    prefetchUserCollections(place.id);
    setSaveOpen(true);
  }

  function handleSavedChange(nextSaved: boolean) {
    setSaved(nextSaved);
    onSaveChange?.(nextSaved);
  }

  return (
    <MapAnchorPopover
      anchor={anchor}
      aria-label={t('places:preview')}
      className="w-[min(calc(100%-1.25rem),26rem)] overflow-visible border-0 bg-transparent p-0 shadow-none sm:w-[min(calc(100%-3rem),28rem)]"
      onPointerEnter={onPointerEnter}
      onPointerLeave={onPointerLeave}
    >
      <div className="relative max-h-[min(78dvh,36rem)] overflow-y-auto overflow-x-hidden rounded-[var(--radius-xl)] border border-[var(--color-border)]/80 bg-[var(--color-surface)] shadow-[var(--shadow-high)]">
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
            savedByMe: saved,
          }}
          onLikeChange={onLikeChange}
          onSaveChange={handleSavedChange}
          onClose={onClose}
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
                  href={detailHref}
                  className="inline-flex h-11 w-full items-center justify-center rounded-[var(--radius-sm)] bg-[var(--color-primary)] text-sm font-semibold text-[var(--color-on-primary)] transition hover:bg-[var(--color-primary-hover)]"
                >
                  {t('places:openPlace')}
                </Link>
                <button
                  type="button"
                  onClick={openSaveDialog}
                  onPointerEnter={() => {
                    if (ready && isAuthenticated) prefetchUserCollections(place.id);
                  }}
                  onFocus={() => {
                    if (ready && isAuthenticated) prefetchUserCollections(place.id);
                  }}
                  className={cn(
                    'inline-flex h-11 w-full items-center justify-center gap-2 rounded-[var(--radius-sm)] border text-sm font-semibold transition',
                    saved
                      ? 'border-[var(--color-primary)]/40 bg-[var(--color-primary-soft)] text-[var(--color-primary)] hover:border-[var(--color-primary)]'
                      : 'border-[var(--color-border)] text-[var(--color-ink)] hover:border-[var(--color-border-strong)]',
                  )}
                >
                  <Bookmark className={cn('h-4 w-4', saved && 'fill-current')} aria-hidden />
                  {saved ? t('places:saved') : t('places:saveToCollection')}
                </button>
                <Link
                  href={`${detailHref}#contribute`}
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

      <AuthRequiredDialog
        open={authOpen}
        onOpenChange={setAuthOpen}
        title={t('auth:signInToContinueTitle')}
        description={t('auth:signInToContinueBody')}
        onSignIn={() => goAuth('sign-in')}
        onCreateAccount={() => goAuth('sign-up')}
      />
      <SaveCollectionDialog
        open={saveOpen}
        onOpenChange={setSaveOpen}
        placeId={place.id}
        onChanged={handleSavedChange}
      />
    </MapAnchorPopover>
  );
}
