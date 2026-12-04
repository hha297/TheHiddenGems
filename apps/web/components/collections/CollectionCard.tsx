'use client';

import Link from 'next/link';
import { useState, type MouseEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Bookmark, BookmarkCheck, MapPin } from 'lucide-react';
import { AuthRequiredDialog } from '@/components/auth/AuthRequiredDialog';
import { persistAuthReturn, useAuth } from '@/components/providers/AuthProvider';
import { UserAvatar } from '@/components/ui/user-avatar';
import { useToast } from '@/components/ui/toast';
import { buildAuthHref } from '@/lib/auth/redirect';
import { track } from '@/lib/analytics';
import { type CollectionDiscoveryCard } from '@/lib/browse-collections';
import { formatCollectionGeoLine } from '@/lib/collection-discovery-themes';
import {
  resolveCollectionColor,
  resolveCollectionForeground,
  resolveCollectionIcon,
} from '@/lib/collection-style';
import { toggleSavedCollection } from '@/lib/collections';
import { cn } from '@/lib/utils';

type CollectionCardProps = {
  collection: CollectionDiscoveryCard;
  featured?: boolean;
  onSavedChange?: (collectionId: string, saved: boolean) => void;
  className?: string;
};

function CollectionCover({
  collection,
  featured,
}: {
  collection: CollectionDiscoveryCard;
  featured?: boolean;
}) {
  const Icon = resolveCollectionIcon(collection.iconKey);
  const bg = resolveCollectionColor(collection.colorKey);
  const fg = resolveCollectionForeground(collection.colorKey);
  const images = [
    collection.coverImageUrl,
    ...collection.collageUrls.filter((url) => url !== collection.coverImageUrl),
  ].filter((url): url is string => Boolean(url));

  if (images.length === 0) {
    return (
      <div
        className={cn(
          'relative flex h-full w-full items-center justify-center',
          featured ? 'min-h-[220px] md:min-h-[280px]' : 'min-h-[160px]',
        )}
        style={{ backgroundColor: bg, color: fg }}
        aria-hidden
      >
        <Icon className={featured ? 'h-14 w-14 opacity-90' : 'h-10 w-10 opacity-90'} />
      </div>
    );
  }

  if (images.length === 1 || featured) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={images[0]}
        alt=""
        loading="lazy"
        className={cn(
          'h-full w-full object-cover',
          featured ? 'min-h-[220px] md:min-h-[280px]' : 'min-h-[160px]',
        )}
      />
    );
  }

  const grid = images.slice(0, 4);
  return (
    <div
      className={cn(
        'grid h-full min-h-[160px] w-full gap-0.5 overflow-hidden bg-[var(--color-border)]',
        grid.length === 2 ? 'grid-cols-2' : 'grid-cols-2 grid-rows-2',
      )}
    >
      {grid.map((url, index) => (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          key={`${url}-${index}`}
          src={url}
          alt=""
          loading="lazy"
          className={cn(
            'h-full w-full object-cover',
            grid.length === 3 && index === 0 ? 'row-span-2' : null,
          )}
        />
      ))}
    </div>
  );
}

export function CollectionCard({
  collection,
  featured = false,
  onSavedChange,
  className,
}: CollectionCardProps) {
  const { t } = useTranslation(['places', 'auth', 'common']);
  const { isAuthenticated, ready, user } = useAuth();
  const { pushToast } = useToast();
  const [saved, setSaved] = useState(collection.savedByMe);
  const [pending, setPending] = useState(false);
  const [authOpen, setAuthOpen] = useState(false);

  const geo = formatCollectionGeoLine(collection);
  const creatorName =
    collection.ownerDisplayName?.trim() ||
    (collection.ownerUsername ? `@${collection.ownerUsername}` : t('common:profile'));
  const isOwn = Boolean(user?.id && user.id === collection.ownerId);

  async function handleSave(event: MouseEvent) {
    event.preventDefault();
    event.stopPropagation();
    if (!ready || pending || isOwn) return;
    if (!isAuthenticated) {
      setAuthOpen(true);
      return;
    }

    const next = !saved;
    setPending(true);
    setSaved(next);
    onSavedChange?.(collection.id, next);
    try {
      await toggleSavedCollection(collection.id, saved);
      track(next ? 'collection_saved' : 'collection_unsaved', {
        collection_id: collection.id,
      });
      pushToast({
        tone: 'success',
        title: next ? t('places:collectionSaved') : t('places:collectionUnsaved'),
      });
    } catch {
      setSaved(!next);
      onSavedChange?.(collection.id, !next);
      pushToast({ tone: 'error', title: t('places:actionFailed') });
    } finally {
      setPending(false);
    }
  }

  return (
    <>
      <article
        className={cn(
          'group relative overflow-hidden rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)] shadow-[var(--shadow-soft)] transition hover:border-[var(--color-border-strong)] hover:shadow-[var(--shadow-medium)]',
          featured ? 'md:grid md:grid-cols-[1.15fr_1fr]' : 'flex flex-col',
          className,
        )}
      >
        <Link
          href={`/collections/${collection.id}`}
          className="absolute inset-0 z-0"
          aria-label={collection.name}
          onClick={() => track('collection_opened', { collection_id: collection.id, source: 'card' })}
        />

        <div className={cn('relative overflow-hidden', featured ? 'md:min-h-full' : null)}>
          <CollectionCover collection={collection} featured={featured} />
        </div>

        <div className={cn('relative z-[1] flex flex-1 flex-col gap-3 p-4', featured ? 'md:p-6' : null)}>
          <div className="space-y-1.5">
            <h3
              className={cn(
                'font-semibold text-[var(--color-ink)]',
                featured ? 'text-xl md:text-2xl' : 'text-base',
              )}
            >
              <Link
                href={`/collections/${collection.id}`}
                className="relative z-[1] hover:underline"
                onClick={() =>
                  track('collection_opened', { collection_id: collection.id, source: 'card_title' })
                }
              >
                {collection.name}
              </Link>
            </h3>
            {collection.description ? (
              <p
                className={cn(
                  'text-[var(--color-muted)]',
                  featured ? 'line-clamp-3 text-sm leading-relaxed' : 'line-clamp-2 text-sm',
                )}
              >
                {collection.description}
              </p>
            ) : null}
          </div>

          <div className="mt-auto flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[var(--color-muted)]">
            <span>
              {t('places:collectionPlaceCount', { count: collection.placeCount })}
            </span>
            {geo ? (
              <span className="inline-flex items-center gap-1">
                <MapPin className="h-3 w-3" aria-hidden />
                {geo}
              </span>
            ) : null}
          </div>

          <div className="flex items-center justify-between gap-3 border-t border-[var(--color-border)]/70 pt-3">
            {collection.ownerUsername ? (
              <Link
                href={`/users/${collection.ownerUsername}`}
                className="relative z-[1] flex min-w-0 items-center gap-2 text-sm text-[var(--color-ink)] hover:underline"
                onClick={(event) => event.stopPropagation()}
              >
                <UserAvatar name={creatorName} imageUrl={collection.ownerAvatarUrl} size="xs" />
                <span className="truncate">
                  {collection.ownerUsername.startsWith('@')
                    ? collection.ownerUsername
                    : `@${collection.ownerUsername}`}
                </span>
              </Link>
            ) : (
              <div className="flex min-w-0 items-center gap-2 text-sm text-[var(--color-muted)]">
                <UserAvatar name={creatorName} imageUrl={collection.ownerAvatarUrl} size="xs" />
                <span className="truncate">{creatorName}</span>
              </div>
            )}

            {!isOwn ? (
              <button
                type="button"
                className="relative z-[1] inline-flex h-9 items-center gap-1.5 rounded-[var(--radius-sm)] px-2.5 text-sm text-[var(--color-ink)] transition hover:bg-[var(--color-surface-muted)]"
                aria-label={saved ? t('places:unsaveCollection') : t('places:saveCollection')}
                aria-pressed={saved}
                disabled={pending}
                onClick={handleSave}
              >
                {saved ? (
                  <BookmarkCheck className="h-4 w-4 text-[var(--color-primary)]" />
                ) : (
                  <Bookmark className="h-4 w-4" />
                )}
                <span className="hidden sm:inline">
                  {saved ? t('places:unsaveCollection') : t('places:saveCollection')}
                </span>
              </button>
            ) : null}
          </div>
        </div>
      </article>

      <AuthRequiredDialog
        open={authOpen}
        onOpenChange={setAuthOpen}
        title={t('auth:signInToContinueTitle')}
        description={t('places:signInToSaveCollection')}
        onSignIn={() => {
          persistAuthReturn({ path: `/collections/${collection.id}` });
          window.location.assign(
            buildAuthHref('/sign-in', { next: `/collections/${collection.id}` }),
          );
        }}
        onCreateAccount={() => {
          persistAuthReturn({ path: `/collections/${collection.id}` });
          window.location.assign(
            buildAuthHref('/sign-up', { next: `/collections/${collection.id}` }),
          );
        }}
      />
    </>
  );
}
