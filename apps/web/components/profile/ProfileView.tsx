'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useTranslation } from 'react-i18next';
import { FolderPlus } from 'lucide-react';
import { SiteHeader } from '@/components/layout/SiteHeader';
import { PlaceCard, type PlaceCardData } from '@/components/place/PlaceCard';
import { ReportDialog } from '@/components/place/ReportDialog';
import { ProfileEditDialog } from '@/components/profile/ProfileEditDialog';
import { BlockUserDialog } from '@/components/social/BlockUserDialog';
import { FollowersDialog } from '@/components/social/FollowersDialog';
import { MutualFollowers } from '@/components/social/MutualFollowers';
import { UserProfileHeader } from '@/components/social/UserProfileHeader';
import { authInputClassName } from '@/components/auth/auth-field';
import { Button } from '@/components/ui/button';
import { iconLabelClass } from '@/components/ui/icon-label';
import { useToast } from '@/components/ui/toast';
import {
  listCollectionsForUser,
  listSavedPlacesForUser,
  type AccountCollection,
  type AccountContribution,
} from '@/lib/account';
import { createCollection } from '@/lib/place-detail';
import {
  resolveCollectionColor,
  resolveCollectionForeground,
  resolveCollectionIcon,
} from '@/lib/collection-style';
import { formatRelativeTime } from '@/lib/format-relative-time';
import { blockUser, unblockUser } from '@/lib/social/blocks';
import {
  countPublicCollectionsForUser,
  fetchOwnerContributionsForUser,
  fetchPublicCollectionsForUser,
  fetchPublicContributionsForUser,
} from '@/lib/social/profile-content';
import {
  fetchPublicPlacesForUser,
  fetchPublicProfileById,
  fetchPublicProfileByUsername,
} from '@/lib/social/profile';
import type { PublicProfile } from '@/lib/social/types';
import { cn } from '@/lib/utils';

export type ProfileTab = 'places' | 'contributions' | 'saved' | 'collections';

type ProfileViewProps = {
  username?: string | null;
  /** Prefer id for own profile — avoids username lookup races. */
  userId?: string | null;
};

function isProfileTab(value: string | null): value is ProfileTab {
  return value === 'places' || value === 'contributions' || value === 'saved' || value === 'collections';
}

export function ProfileView({ username = null, userId = null }: ProfileViewProps) {
  const { t, i18n } = useTranslation(['social', 'common', 'auth', 'places']);
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const { pushToast } = useToast();

  const [profile, setProfile] = useState<PublicProfile | null | undefined>(undefined);
  const [listKind, setListKind] = useState<'followers' | 'following' | null>(null);
  const [blockOpen, setBlockOpen] = useState(false);
  const [blockPending, setBlockPending] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [publicCollectionCount, setPublicCollectionCount] = useState(0);

  const [places, setPlaces] = useState<PlaceCardData[]>([]);
  const [placesTotal, setPlacesTotal] = useState(0);
  const [placesOffset, setPlacesOffset] = useState(0);
  const [placesLoading, setPlacesLoading] = useState(false);

  const [contributions, setContributions] = useState<AccountContribution[]>([]);
  const [contributionsTotal, setContributionsTotal] = useState(0);
  const [contributionsOffset, setContributionsOffset] = useState(0);
  const [contributionsLoading, setContributionsLoading] = useState(false);

  const [saved, setSaved] = useState<PlaceCardData[]>([]);
  const [savedLoading, setSavedLoading] = useState(false);

  const [collections, setCollections] = useState<AccountCollection[]>([]);
  const [savedCollections, setSavedCollections] = useState<
    Array<AccountCollection & { ownerUsername?: string | null; ownerDisplayName?: string | null }>
  >([]);
  const [collectionsLoading, setCollectionsLoading] = useState(false);
  const [newCollectionName, setNewCollectionName] = useState('');
  const [creatingCollection, setCreatingCollection] = useState(false);
  const [showCreateCollection, setShowCreateCollection] = useState(false);
  const collectionsWarmedRef = useRef(false);

  const requestedTab = searchParams.get('tab');
  const activeTab: ProfileTab = useMemo(() => {
    if (!profile) return 'places';
    if (isProfileTab(requestedTab)) {
      if (requestedTab === 'saved' && !profile.isOwnProfile) return 'places';
      if (requestedTab === 'collections' && !profile.isOwnProfile && publicCollectionCount === 0) {
        return 'places';
      }
      return requestedTab;
    }
    return 'places';
  }, [requestedTab, profile, publicCollectionCount]);

  const setTab = useCallback(
    (tab: ProfileTab) => {
      const params = new URLSearchParams(searchParams.toString());
      if (tab === 'places') params.delete('tab');
      else params.set('tab', tab);
      const qs = params.toString();
      router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
    },
    [router, pathname, searchParams],
  );

  const loadProfile = useCallback(async () => {
    const data = userId
      ? await fetchPublicProfileById(userId)
      : username
        ? await fetchPublicProfileByUsername(username)
        : null;
    setProfile(data);
    if (data && !data.isOwnProfile) {
      setPublicCollectionCount(await countPublicCollectionsForUser(data.id));
    } else {
      setPublicCollectionCount(0);
    }
    return data;
  }, [username, userId]);

  const loadPlaces = useCallback(async (userId: string, append: boolean) => {
    setPlacesLoading(true);
    try {
      const offset = append ? placesOffset : 0;
      const result = await fetchPublicPlacesForUser(userId, { limit: 12, offset });
      setPlacesTotal(result.total);
      setPlacesOffset(offset + result.places.length);
      setPlaces((prev) => (append ? [...prev, ...result.places] : result.places));
    } finally {
      setPlacesLoading(false);
    }
  }, [placesOffset]);

  const loadContributions = useCallback(
    async (userId: string, isOwn: boolean, append: boolean) => {
      setContributionsLoading(true);
      try {
        const offset = append ? contributionsOffset : 0;
        const result = isOwn
          ? await fetchOwnerContributionsForUser({ limit: 24, offset })
          : await fetchPublicContributionsForUser(userId, { limit: 24, offset });
        setContributionsTotal(result.total);
        setContributionsOffset(offset + result.items.length);
        setContributions((prev) => (append ? [...prev, ...result.items] : result.items));
      } finally {
        setContributionsLoading(false);
      }
    },
    [contributionsOffset],
  );

  const loadSaved = useCallback(async () => {
    setSavedLoading(true);
    try {
      setSaved(await listSavedPlacesForUser());
    } finally {
      setSavedLoading(false);
    }
  }, []);

  const loadCollections = useCallback(
    async (userId: string, isOwn: boolean, options?: { silent?: boolean }) => {
      const silent = Boolean(options?.silent);
      if (!silent) setCollectionsLoading(true);
      try {
        if (isOwn) {
          const { listSavedCollections } = await import('@/lib/collections');
          const [owned, saved] = await Promise.all([
            listCollectionsForUser(),
            listSavedCollections(),
          ]);
          setCollections(owned);
          setSavedCollections(
            saved.map((col) => ({
              id: col.id,
              name: col.name,
              description: col.description,
              isDefault: col.isDefault,
              isPublic: col.isPublic,
              visibility: col.visibility,
              iconKey: col.iconKey,
              colorKey: col.colorKey,
              coverImageUrl: col.coverImageUrl,
              placeCount: col.placeCount,
              ownerUsername: col.ownerUsername,
              ownerDisplayName: col.ownerDisplayName,
            })),
          );
          for (const col of [...owned, ...saved].slice(0, 6)) {
            router.prefetch(`/collections/${col.id}`);
          }
        } else {
          const publicCols = await fetchPublicCollectionsForUser(userId);
          setCollections(publicCols);
          setSavedCollections([]);
          for (const col of publicCols.slice(0, 6)) {
            router.prefetch(`/collections/${col.id}`);
          }
        }
      } finally {
        if (!silent) setCollectionsLoading(false);
      }
    },
    [router],
  );

  useEffect(() => {
    let cancelled = false;
    void loadProfile()
      .then((data) => {
        if (cancelled || !data || data.isBlockedByMe) return;
        void loadPlaces(data.id, false);
      })
      .catch(() => {
        if (!cancelled) setProfile(null);
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- identity change
  }, [username, userId]);

  useEffect(() => {
    collectionsWarmedRef.current = false;
  }, [profile?.id]);

  useEffect(() => {
    if (!profile || profile.isBlockedByMe) return;
    if (activeTab === 'places' && places.length === 0 && !placesLoading) {
      void loadPlaces(profile.id, false);
    }
    if (activeTab === 'contributions') {
      void loadContributions(profile.id, profile.isOwnProfile, false);
    }
    if (activeTab === 'saved' && profile.isOwnProfile) {
      void loadSaved();
    }
    if (activeTab === 'collections') {
      collectionsWarmedRef.current = true;
      void loadCollections(profile.id, profile.isOwnProfile);
      return;
    }
    // Warm own collections while browsing other tabs so Collections opens warm.
    if (profile.isOwnProfile && !collectionsWarmedRef.current) {
      collectionsWarmedRef.current = true;
      void loadCollections(profile.id, true, { silent: true });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- tab-driven loads
  }, [activeTab, profile?.id, profile?.isOwnProfile, profile?.isBlockedByMe]);

  async function handleBlockToggle() {
    if (!profile || profile.isOwnProfile) return;
    if (profile.isBlockedByMe) {
      setBlockPending(true);
      try {
        await unblockUser(profile.id);
        pushToast({ tone: 'success', title: t('social:unblockSuccess') });
        const fresh = await loadProfile();
        if (fresh) void loadPlaces(fresh.id, false);
      } catch {
        pushToast({ tone: 'error', title: t('social:blockFailed') });
      } finally {
        setBlockPending(false);
      }
      return;
    }
    setBlockOpen(true);
  }

  async function confirmBlock() {
    if (!profile) return;
    setBlockPending(true);
    try {
      await blockUser(profile.id);
      pushToast({ tone: 'success', title: t('social:blockSuccess') });
      setBlockOpen(false);
      await loadProfile();
      setPlaces([]);
    } catch {
      pushToast({ tone: 'error', title: t('social:blockFailed') });
    } finally {
      setBlockPending(false);
    }
  }

  async function handleCreateCollection() {
    const name = newCollectionName.trim();
    if (!name || creatingCollection) return;
    setCreatingCollection(true);
    try {
      const created = await createCollection(name);
      setNewCollectionName('');
      setShowCreateCollection(false);
      router.push(`/collections/${created.id}`);
    } catch {
      pushToast({ tone: 'error', title: t('auth:saveFailed') });
    } finally {
      setCreatingCollection(false);
    }
  }

  const tabs = useMemo(() => {
    if (!profile) return [] as Array<{ id: ProfileTab; label: string }>;
    const items: Array<{ id: ProfileTab; label: string }> = [
      { id: 'places', label: t('social:tabPlaces') },
      { id: 'contributions', label: t('social:tabContributions') },
    ];
    if (profile.isOwnProfile) {
      items.push({ id: 'saved', label: t('social:tabSaved') });
      items.push({ id: 'collections', label: t('social:tabCollections') });
    } else if (publicCollectionCount > 0) {
      items.push({ id: 'collections', label: t('social:tabCollections') });
    }
    return items;
  }, [profile, publicCollectionCount, t]);

  if (profile === undefined) {
    return (
      <>
        <SiteHeader />
        <main className="mx-auto max-w-3xl px-4 py-10">
          <div className="animate-pulse space-y-6">
            <div className="flex gap-4">
              <div className="h-20 w-20 rounded-full bg-[var(--color-surface-soft)]" />
              <div className="flex-1 space-y-3 pt-2">
                <div className="h-6 w-48 rounded bg-[var(--color-surface-soft)]" />
                <div className="h-4 w-32 rounded bg-[var(--color-surface-soft)]" />
              </div>
            </div>
            <div className="h-10 rounded bg-[var(--color-surface-soft)]" />
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="h-48 rounded-[var(--radius-md)] bg-[var(--color-surface-soft)]" />
              <div className="h-48 rounded-[var(--radius-md)] bg-[var(--color-surface-soft)]" />
            </div>
          </div>
        </main>
      </>
    );
  }

  if (!profile) {
    return (
      <>
        <SiteHeader />
        <main className="mx-auto max-w-lg px-4 py-16 text-center">
          <h1 className="text-xl font-semibold text-[var(--color-ink)]">
            {t('social:profileNotFoundTitle')}
          </h1>
          <p className="mt-2 text-sm text-[var(--color-muted)]">{t('social:profileNotFoundBody')}</p>
          <Button type="button" className="mt-6" onClick={() => router.push('/')}>
            {t('social:discoverPeople')}
          </Button>
        </main>
      </>
    );
  }

  return (
    <>
      <SiteHeader contextLabel={`@${profile.username}`} />
      <main className="mx-auto max-w-3xl px-4 py-8 sm:px-6">
        {profile.isBlockedByMe ? (
          <div className="rounded-[var(--radius-md)] border border-[var(--color-border)] px-6 py-10 text-center">
            <h1 className="text-lg font-semibold text-[var(--color-ink)]">
              {t('social:profileBlockedTitle')}
            </h1>
            <p className="mt-2 text-sm text-[var(--color-muted)]">{t('social:profileBlockedBody')}</p>
            <Button
              type="button"
              className="mt-6"
              variant="outline"
              disabled={blockPending}
              onClick={() => void handleBlockToggle()}
            >
              {t('social:unblock')}
            </Button>
          </div>
        ) : (
          <>
            <UserProfileHeader
              profile={profile}
              onEditClick={() => setEditOpen(true)}
              onFollowersClick={() => setListKind('followers')}
              onFollowingClick={() => setListKind('following')}
              onBlockClick={() => void handleBlockToggle()}
              onReportClick={() => setReportOpen(true)}
              onFollowChange={(following) => {
                setProfile((prev) =>
                  prev
                    ? {
                        ...prev,
                        isFollowing: following,
                        followersCount: Math.max(
                          0,
                          prev.followersCount + (following ? 1 : -1),
                        ),
                      }
                    : prev,
                );
              }}
            />

            {!profile.isOwnProfile ? <MutualFollowers profileUserId={profile.id} /> : null}

            <nav
              aria-label={t('auth:myProfile')}
              className="mt-8 flex gap-1 overflow-x-auto border-b border-[var(--color-border)] pb-px"
            >
              {tabs.map((tab) => {
                const active = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setTab(tab.id)}
                    onPointerEnter={() => {
                      if (tab.id !== 'collections' || !profile) return;
                      router.prefetch('/profile?tab=collections');
                      if (!collectionsWarmedRef.current) {
                        collectionsWarmedRef.current = true;
                        void loadCollections(profile.id, profile.isOwnProfile, { silent: true });
                      }
                    }}
                    className={cn(
                      'shrink-0 rounded-t-[var(--radius-sm)] px-3 py-2.5 text-sm font-medium transition-colors',
                      'min-h-11 focus-visible:outline-none focus-visible:shadow-[var(--focus-ring)]',
                      active
                        ? 'border-b-2 border-[var(--color-primary)] text-[var(--color-ink)]'
                        : 'text-[var(--color-muted)] hover:text-[var(--color-ink)]',
                    )}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </nav>

            <section className="mt-6">
              {activeTab === 'places' ? (
                placesLoading && places.length === 0 ? (
                  <p className="text-sm text-[var(--color-muted)]">{t('common:loading')}</p>
                ) : places.length === 0 ? (
                  <EmptyState
                    title={t('social:emptyPlacesTitle')}
                    body={t('social:emptyPlacesBody')}
                  />
                ) : (
                  <>
                    <ul className="grid gap-4 sm:grid-cols-2">
                      {places.map((place) => (
                        <li key={place.id}>
                          <PlaceCard place={place} variant="discovery" />
                        </li>
                      ))}
                    </ul>
                    {places.length < placesTotal ? (
                      <Button
                        type="button"
                        variant="outline"
                        className="mt-6"
                        disabled={placesLoading}
                        onClick={() => void loadPlaces(profile.id, true)}
                      >
                        {t('social:loadMore')}
                      </Button>
                    ) : null}
                  </>
                )
              ) : null}

              {activeTab === 'contributions' ? (
                contributionsLoading && contributions.length === 0 ? (
                  <p className="text-sm text-[var(--color-muted)]">{t('common:loading')}</p>
                ) : contributions.length === 0 ? (
                  <EmptyState
                    title={t('social:emptyContributionsTitle')}
                    body={t('social:emptyContributionsBody')}
                  />
                ) : (
                  <>
                    <ul className="divide-y divide-[var(--color-border)] rounded-[var(--radius-md)] border border-[var(--color-border)]">
                      {contributions.map((item) => (
                        <li key={item.id} className="px-4 py-3">
                          <Link
                            href={item.placeSlug ? `/places/${item.placeSlug}` : '/'}
                            className="block min-w-0 hover:text-[var(--color-primary)]"
                          >
                            <p className="truncate text-sm font-semibold text-[var(--color-ink)]">
                              {item.title?.trim() ||
                                t('social:contributionAt', { place: item.placeName })}
                            </p>
                            {item.body?.trim() ? (
                              <p className="mt-1 line-clamp-2 text-sm text-[var(--color-muted)]">
                                {item.body}
                              </p>
                            ) : null}
                            <p className="mt-1 text-xs text-[var(--color-muted)]">
                              {item.placeName}
                              {formatRelativeTime(item.createdAt, i18n.language)
                                ? ` · ${formatRelativeTime(item.createdAt, i18n.language)}`
                                : ''}
                            </p>
                          </Link>
                        </li>
                      ))}
                    </ul>
                    {contributions.length < contributionsTotal ? (
                      <Button
                        type="button"
                        variant="outline"
                        className="mt-6"
                        disabled={contributionsLoading}
                        onClick={() =>
                          void loadContributions(profile.id, profile.isOwnProfile, true)
                        }
                      >
                        {t('social:loadMore')}
                      </Button>
                    ) : null}
                  </>
                )
              ) : null}

              {activeTab === 'saved' && profile.isOwnProfile ? (
                savedLoading ? (
                  <p className="text-sm text-[var(--color-muted)]">{t('common:loading')}</p>
                ) : saved.length === 0 ? (
                  <EmptyState
                    title={t('social:emptySavedTitle')}
                    body={t('social:emptySavedBody')}
                  />
                ) : (
                  <ul className="grid gap-4 sm:grid-cols-2">
                    {saved.map((place) => (
                      <li key={place.id}>
                        <PlaceCard
                          place={place}
                          variant="compact"
                          onSaveChange={(isSaved) => {
                            if (!isSaved) {
                              setSaved((prev) => prev.filter((p) => p.id !== place.id));
                            }
                          }}
                        />
                      </li>
                    ))}
                  </ul>
                )
              ) : null}

              {activeTab === 'collections' ? (
                collectionsLoading ? (
                  <p className="text-sm text-[var(--color-muted)]">{t('common:loading')}</p>
                ) : (
                  <div className="space-y-8">
                    {profile.isOwnProfile ? (
                      showCreateCollection ? (
                        <div className="rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] p-4 sm:p-5">
                          <div className="space-y-3">
                            <label
                              htmlFor="profile-new-collection"
                              className="block text-sm font-semibold text-[var(--color-ink)]"
                            >
                              {t('places:newCollectionHeading')}
                            </label>
                            <input
                              id="profile-new-collection"
                              value={newCollectionName}
                              onChange={(e) => setNewCollectionName(e.target.value)}
                              className={authInputClassName}
                              placeholder={t('places:newCollectionPlaceholder')}
                              maxLength={80}
                              autoFocus
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') {
                                  e.preventDefault();
                                  void handleCreateCollection();
                                }
                                if (e.key === 'Escape') {
                                  setShowCreateCollection(false);
                                  setNewCollectionName('');
                                }
                              }}
                            />
                            <div className="flex flex-wrap gap-2 pt-1">
                              <Button
                                type="button"
                                disabled={!newCollectionName.trim() || creatingCollection}
                                onClick={() => void handleCreateCollection()}
                                className={iconLabelClass}
                              >
                                <FolderPlus />
                                <span>
                                  {creatingCollection
                                    ? t('common:loading')
                                    : t('places:createCollection')}
                                </span>
                              </Button>
                              <Button
                                type="button"
                                variant="ghost"
                                disabled={creatingCollection}
                                onClick={() => {
                                  setShowCreateCollection(false);
                                  setNewCollectionName('');
                                }}
                              >
                                {t('common:cancel')}
                              </Button>
                            </div>
                          </div>
                        </div>
                      ) : (
                        <div className="flex flex-wrap items-center justify-between gap-3">
                          <h3 className="text-sm font-semibold text-[var(--color-ink)]">
                            {t('places:myCreatedCollections')}
                          </h3>
                          <Button
                            type="button"
                            size="sm"
                            variant="secondary"
                            className={iconLabelClass}
                            onClick={() => setShowCreateCollection(true)}
                          >
                            <FolderPlus />
                            <span>{t('places:newCollectionHeading')}</span>
                          </Button>
                        </div>
                      )
                    ) : null}

                    <div className="space-y-3">
                      {profile.isOwnProfile && showCreateCollection ? (
                        <h3 className="text-sm font-semibold text-[var(--color-ink)]">
                          {t('places:myCreatedCollections')}
                        </h3>
                      ) : null}
                      {collections.length === 0 ? (
                        <EmptyState
                          title={
                            profile.isOwnProfile
                              ? t('social:emptyCollectionsTitle')
                              : t('social:emptyPublicCollectionsTitle')
                          }
                          body={
                            profile.isOwnProfile
                              ? t('social:emptyCollectionsBody')
                              : t('social:emptyPublicCollectionsBody')
                          }
                        />
                      ) : (
                        <ul className="grid gap-3 sm:grid-cols-2">
                          {collections.map((col) => {
                            const Icon = resolveCollectionIcon(col.iconKey);
                            const bg = resolveCollectionColor(col.colorKey);
                            const fg = resolveCollectionForeground(col.colorKey);
                            return (
                              <li key={col.id}>
                                <Link
                                  href={`/collections/${col.id}`}
                                  onPointerEnter={() => router.prefetch(`/collections/${col.id}`)}
                                  onFocus={() => router.prefetch(`/collections/${col.id}`)}
                                  className="flex items-center gap-3 rounded-[var(--radius-md)] border border-[var(--color-border)] px-4 py-3 transition hover:border-[var(--color-border-strong)] hover:bg-[var(--color-surface-soft)]"
                                >
                                  <span
                                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[var(--radius-sm)]"
                                    style={{ backgroundColor: bg, color: fg }}
                                  >
                                    <Icon className="h-4 w-4" />
                                  </span>
                                  <span className="min-w-0">
                                    <span className="block truncate text-sm font-semibold text-[var(--color-ink)]">
                                      {col.isDefault
                                        ? t('places:defaultCollection')
                                        : col.name}
                                    </span>
                                    <span className="text-xs text-[var(--color-muted)]">
                                      {t('social:collectionPlacesCount', {
                                        count: col.placeCount,
                                      })}
                                      {profile.isOwnProfile && col.visibility
                                        ? ` · ${t(`places:collectionVisibility${col.visibility === 'public' ? 'Public' : col.visibility === 'unlisted' ? 'Unlisted' : 'Private'}`)}`
                                        : null}
                                    </span>
                                  </span>
                                </Link>
                              </li>
                            );
                          })}
                        </ul>
                      )}
                    </div>

                    {profile.isOwnProfile ? (
                      <div className="space-y-3 border-t border-[var(--color-border)] pt-6">
                        <h3 className="text-sm font-semibold text-[var(--color-ink)]">
                          {t('places:mySavedCollections')}
                        </h3>
                        {savedCollections.length === 0 ? (
                          <EmptyState
                            title={t('places:emptySavedCollectionsTitle')}
                            body={t('places:emptySavedCollectionsBody')}
                          />
                        ) : (
                          <ul className="grid gap-3 sm:grid-cols-2">
                            {savedCollections.map((col) => {
                              const Icon = resolveCollectionIcon(col.iconKey);
                              const bg = resolveCollectionColor(col.colorKey);
                              const fg = resolveCollectionForeground(col.colorKey);
                              return (
                                <li key={col.id}>
                                  <Link
                                    href={`/collections/${col.id}`}
                                    onPointerEnter={() => router.prefetch(`/collections/${col.id}`)}
                                    onFocus={() => router.prefetch(`/collections/${col.id}`)}
                                    className="flex items-center gap-3 rounded-[var(--radius-md)] border border-[var(--color-border)] px-4 py-3 transition hover:border-[var(--color-border-strong)] hover:bg-[var(--color-surface-soft)]"
                                  >
                                    <span
                                      className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[var(--radius-sm)]"
                                      style={{ backgroundColor: bg, color: fg }}
                                    >
                                      <Icon className="h-4 w-4" />
                                    </span>
                                    <span className="min-w-0">
                                      <span className="block truncate text-sm font-semibold text-[var(--color-ink)]">
                                        {col.name}
                                      </span>
                                      <span className="text-xs text-[var(--color-muted)]">
                                        {t('social:collectionPlacesCount', {
                                          count: col.placeCount,
                                        })}
                                        {col.ownerDisplayName || col.ownerUsername
                                          ? ` · ${col.ownerDisplayName || col.ownerUsername}`
                                          : null}
                                      </span>
                                    </span>
                                  </Link>
                                </li>
                              );
                            })}
                          </ul>
                        )}
                      </div>
                    ) : null}
                  </div>
                )
              ) : null}
            </section>
          </>
        )}
      </main>

      <FollowersDialog
        open={listKind !== null}
        onOpenChange={(open) => {
          if (!open) setListKind(null);
        }}
        userId={profile.id}
        kind={listKind ?? 'followers'}
      />

      <BlockUserDialog
        open={blockOpen}
        onOpenChange={setBlockOpen}
        confirming={blockPending}
        onConfirm={() => void confirmBlock()}
      />

      <ReportDialog
        open={reportOpen}
        onOpenChange={setReportOpen}
        targetType="user"
        targetId={profile.id}
        onSubmitted={() =>
          pushToast({
            tone: 'success',
            title: t('social:reportSubmitted'),
            description: t('social:reportSubmittedBody'),
          })
        }
      />

      {profile.isOwnProfile ? (
        <ProfileEditDialog
          open={editOpen}
          onOpenChange={setEditOpen}
          initial={{
            displayName: profile.displayName,
            username: profile.username,
            bio: profile.bio ?? '',
            avatarUrl: profile.avatarUrl,
            coverImageUrl: profile.coverImageUrl ?? null,
          }}
          onSaved={(next) => {
            const usernameChanged = next.username !== profile.username;
            setProfile((prev) =>
              prev
                ? {
                    ...prev,
                    displayName: next.displayName,
                    username: next.username,
                    bio: next.bio || null,
                    avatarUrl: next.avatarUrl,
                    coverImageUrl: next.coverImageUrl,
                  }
                : prev,
            );
            if (usernameChanged && window.location.pathname.startsWith('/users/')) {
              router.replace(`/users/${encodeURIComponent(next.username)}`);
            }
          }}
        />
      ) : null}
    </>
  );
}

function EmptyState({ title, body }: { title: string; body: string }) {
  return (
    <div className="rounded-[var(--radius-md)] border border-dashed border-[var(--color-border)] px-6 py-10 text-center">
      <p className="font-semibold text-[var(--color-ink)]">{title}</p>
      <p className="mt-2 text-sm text-[var(--color-muted)]">{body}</p>
    </div>
  );
}
