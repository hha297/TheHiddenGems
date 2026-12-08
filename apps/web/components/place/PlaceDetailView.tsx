'use client';

import dynamic from 'next/dynamic';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  ArrowLeft,
  Bookmark,
  Car,
  Flag,
  Footprints,
  Heart,
  ImagePlus,
  MapPin,
  MessageCircle,
  MoreHorizontal,
  Navigation,
  Share2,
  Trash2,
  X,
} from 'lucide-react';
import { SiGooglemaps } from 'react-icons/si';
import {
  fetchMapboxRoute,
  type MapboxRouteResult,
  type RouteTravelMode,
} from '@hiddengems/api/mapbox';
import { getCategoryBySlug, getCategoryColor } from '@hiddengems/categories';
import type { Coordinates } from '@hiddengems/types';
import { AuthRequiredDialog } from '@/components/auth/AuthRequiredDialog';
import { SiteHeader } from '@/components/layout/SiteHeader';
import { PlaceAttribution } from '@/components/maps/PlaceAttribution';
import { PlaceEditPanel } from '@/components/place/PlaceEditPanel';
import { PlaceGallery } from '@/components/place/PlaceGallery';
import { RelatedPlacesCarousel } from '@/components/place/RelatedPlacesCarousel';
import { PlaceFieldVerificationPanel } from '@/components/place/PlaceFieldVerificationPanel';
import { PlaceVerificationBadge } from '@/components/place/PlaceVerificationBadge';
import { ReportDialog } from '@/components/place/ReportDialog';
import { SaveCollectionDialog } from '@/components/place/SaveCollectionDialog';
import { SuggestEditDialog } from '@/components/place/SuggestEditDialog';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { iconLabelClass, iconLabelStartClass } from '@/components/ui/icon-label';
import { FollowButton } from '@/components/social/FollowButton';
import { UserIdentity } from '@/components/social/UserIdentity';
import { UserAvatar } from '@/components/ui/user-avatar';
import { isFollowingUser } from '@/lib/social/follows';
import { persistAuthReturn, useAuth } from '@/components/providers/AuthProvider';
import { useToast } from '@/components/ui/toast';
import { buildAuthHref } from '@/lib/auth/redirect';
import { getCategoryIcon } from '@/lib/category-icons';
import { formatPlaceLocationLine } from '@/lib/format-place-location';
import { formatRelativeTime } from '@/lib/format-relative-time';
import { prefetchCategoryMarkerImages } from '@/lib/map-category-markers';
import { ShareMenu } from '@/components/share/ShareMenu';
import { buildAbsoluteMapFocusShareUrl, buildMapFocusHref, placeDetailToMapSummary } from '@/lib/map-focus';
import {
  buildExternalMapsUrl,
  deleteOwnComment,
  deleteOwnContribution,
  fetchPostComments,
  submitComment,
  submitContribution,
  togglePlaceLike,
  togglePostLike,
  type PlaceComment,
  type PlaceContribution,
  type PlaceDetailData,
} from '@/lib/place-detail';
import { LocateUserError, resolveUserLocation } from '@/lib/map-interactions';
import {
  formatDistanceMeters,
  readDistanceUnitPreference,
} from '@/lib/map-preferences';
import { cachePlaceSummaryForMap } from '@/lib/places';
import { cn } from '@/lib/utils';

function formatRouteDistance(meters: number, locale: string) {
  return formatDistanceMeters(meters, locale, readDistanceUnitPreference('km'));
}

function formatRouteDuration(seconds: number, locale: string) {
  const minutes = Math.max(1, Math.round(seconds / 60));
  if (minutes < 60) {
    return new Intl.NumberFormat(locale, {
      style: 'unit',
      unit: 'minute',
      unitDisplay: 'short',
    }).format(minutes);
  }
  const hours = Math.floor(minutes / 60);
  const rem = minutes % 60;
  const hourPart = new Intl.NumberFormat(locale, {
    style: 'unit',
    unit: 'hour',
    unitDisplay: 'short',
  }).format(hours);
  if (!rem) return hourPart;
  const minPart = new Intl.NumberFormat(locale, {
    style: 'unit',
    unit: 'minute',
    unitDisplay: 'short',
  }).format(rem);
  return `${hourPart} ${minPart}`;
}

const PlaceDetailMap = dynamic(
  () => import('@/components/maps/PlaceDetailMap').then((mod) => mod.PlaceDetailMap),
  {
    ssr: false,
    loading: () => (
      <div className="flex aspect-[21/9] min-h-[220px] items-center justify-center rounded-[var(--radius-xl)] bg-[var(--color-surface-soft)] text-sm text-[var(--color-muted)] sm:min-h-[280px]">
        Loading map…
      </div>
    ),
  },
);

type PlaceDetailViewProps = {
  initial: PlaceDetailData;
  mapboxToken: string | null;
};

export function PlaceDetailView({ initial, mapboxToken }: PlaceDetailViewProps) {
  const { t, i18n } = useTranslation(['places', 'categories', 'common', 'auth']);
  const router = useRouter();
  const searchParams = useSearchParams();
  const { isAuthenticated, ready: authReady, user } = useAuth();
  const { pushToast } = useToast();

  const [data, setData] = useState(initial);
  const [editing, setEditing] = useState(false);
  const [authOpen, setAuthOpen] = useState(false);
  const [saveOpen, setSaveOpen] = useState(false);
  const [reportTarget, setReportTarget] = useState<null | {
    type: 'place' | 'post' | 'comment';
    id: string;
  }>(null);
  const [suggestEditOpen, setSuggestEditOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<null | {
    kind: 'contribution' | 'comment';
    postId: string;
    comment?: PlaceComment;
    contribution?: PlaceContribution;
  }>(null);
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [creatorFollowing, setCreatorFollowing] = useState(false);
  const [directionsOpen, setDirectionsOpen] = useState(false);
  const [directionsMode, setDirectionsMode] = useState<RouteTravelMode>('walking');
  const [directionsLoading, setDirectionsLoading] = useState(false);
  const [directionsRoute, setDirectionsRoute] = useState<MapboxRouteResult | null>(null);
  const [userLocation, setUserLocation] = useState<Coordinates | null>(null);
  const [navigating, setNavigating] = useState(false);
  const watchIdRef = useRef<number | null>(null);
  const directionsAbortRef = useRef<AbortController | null>(null);
  const mapSectionRef = useRef<HTMLElement | null>(null);
  const userLocationRef = useRef<Coordinates | null>(null);
  userLocationRef.current = userLocation;

  useEffect(() => {
    if (searchParams.get('edit') === '1' && data.isOwner) {
      setEditing(true);
    }
  }, [searchParams, data.isOwner]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (window.location.hash !== '#suggest-edit') return;
    if (!authReady) return;
    if (!isAuthenticated) {
      persistAuthReturn({ path: `/places/${data.slug}#suggest-edit`, intent: null });
      setAuthOpen(true);
      return;
    }
    if (data.isOwner) {
      pushToast({ tone: 'error', title: t('places:suggestEditOwnerBlocked') });
      history.replaceState(null, '', `/places/${data.slug}`);
      return;
    }
    setSuggestEditOpen(true);
  }, [
    authReady,
    isAuthenticated,
    data.isOwner,
    data.slug,
    pushToast,
    t,
  ]);

  useEffect(() => {
    return () => {
      directionsAbortRef.current?.abort();
      if (watchIdRef.current != null && navigator.geolocation) {
        navigator.geolocation.clearWatch(watchIdRef.current);
      }
    };
  }, []);

  async function loadDirections(mode: RouteTravelMode, origin: Coordinates) {
    if (!mapboxToken || !data.coordinates) return;
    directionsAbortRef.current?.abort();
    const abort = new AbortController();
    directionsAbortRef.current = abort;
    setDirectionsLoading(true);
    try {
      const route = await fetchMapboxRoute({
        config: { accessToken: mapboxToken },
        from: origin,
        to: data.coordinates,
        mode,
        language: i18n.language?.slice(0, 2),
        signal: abort.signal,
      });
      if (abort.signal.aborted) return;
      setDirectionsRoute(route);
    } catch (error) {
      if (abort.signal.aborted) return;
      pushToast({
        tone: 'error',
        title:
          error instanceof Error && /failed|No route/i.test(error.message)
            ? t('places:directionsFailed')
            : t('places:directionsFailed'),
      });
    } finally {
      if (!abort.signal.aborted) setDirectionsLoading(false);
    }
  }

  function stopWatchingLocation() {
    if (watchIdRef.current != null && navigator.geolocation) {
      navigator.geolocation.clearWatch(watchIdRef.current);
      watchIdRef.current = null;
    }
  }

  function startWatchingLocation() {
    if (!navigator.geolocation) return;
    stopWatchingLocation();
    watchIdRef.current = navigator.geolocation.watchPosition(
      (position) => {
        setUserLocation({
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
        });
      },
      () => {
        /* keep last known point */
      },
      { enableHighAccuracy: true, maximumAge: 5_000, timeout: 20_000 },
    );
  }

  async function handleGetDirections() {
    if (!data.coordinates || !mapboxToken) return;
    setDirectionsOpen(true);
    mapSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    setDirectionsLoading(true);
    try {
      const location = await resolveUserLocation();
      setUserLocation(location.coordinates);
      startWatchingLocation();
      await loadDirections(directionsMode, location.coordinates);
    } catch (error) {
      setDirectionsLoading(false);
      const needLocation =
        error instanceof LocateUserError &&
        (error.code === 'denied' || error.code === 'unsupported');
      pushToast({
        tone: 'error',
        title: needLocation ? t('places:directionsNeedLocation') : t('places:directionsFailed'),
      });
    }
  }

  function handleCloseDirections() {
    directionsAbortRef.current?.abort();
    stopWatchingLocation();
    setDirectionsOpen(false);
    setNavigating(false);
    setDirectionsRoute(null);
    setUserLocation(null);
    setDirectionsLoading(false);
  }

  async function handleDirectionsModeChange(mode: RouteTravelMode) {
    setDirectionsMode(mode);
    if (!userLocation) return;
    await loadDirections(mode, userLocation);
  }

  // While navigating, refresh the route periodically from the live position.
  useEffect(() => {
    if (!navigating || !directionsOpen) return;
    const handle = window.setInterval(() => {
      const origin = userLocationRef.current;
      if (origin) void loadDirections(directionsMode, origin);
    }, 45_000);
    return () => window.clearInterval(handle);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- stable nav loop
  }, [navigating, directionsOpen, directionsMode]);

  // Warm map focus cache + marker bitmaps while the user is still on details.
  useEffect(() => {
    const summary = placeDetailToMapSummary({
      id: data.id,
      slug: data.slug,
      name: data.name,
      coordinates: data.coordinates,
      locality: data.locality,
      region: data.region,
      countryCode: data.countryCode,
      status: data.status,
      primaryCategorySlug: data.primaryCategorySlug,
      coverMediaUrl: data.media[0]?.url ?? null,
    });
    if (summary) {
      cachePlaceSummaryForMap(summary);
      router.prefetch(buildMapFocusHref(summary.id));
    }
    prefetchCategoryMarkerImages(data.primaryCategorySlug);
  }, [
    data.id,
    data.slug,
    data.name,
    data.coordinates,
    data.locality,
    data.region,
    data.countryCode,
    data.status,
    data.primaryCategorySlug,
    data.media,
    router,
  ]);

  useEffect(() => {
    const creatorId = data.createdBy?.id;
    if (!creatorId || !authReady || !isAuthenticated) {
      setCreatorFollowing(false);
      return;
    }
    let cancelled = false;
    void isFollowingUser(creatorId)
      .then((value) => {
        if (!cancelled) setCreatorFollowing(value);
      })
      .catch(() => {
        if (!cancelled) setCreatorFollowing(false);
      });
    return () => {
      cancelled = true;
    };
  }, [data.createdBy?.id, authReady, isAuthenticated]);
  const [composer, setComposer] = useState('');
  const [composerFiles, setComposerFiles] = useState<File[]>([]);
  const [composerPreviews, setComposerPreviews] = useState<string[]>([]);
  const [publishing, setPublishing] = useState(false);
  const [likePulse, setLikePulse] = useState(false);
  const [likeBusy, setLikeBusy] = useState(false);
  const [openComments, setOpenComments] = useState<Record<string, PlaceComment[] | 'loading'>>(
    {},
  );
  const [commentDrafts, setCommentDrafts] = useState<Record<string, string>>({});

  const category = data.primaryCategorySlug
    ? getCategoryBySlug(data.primaryCategorySlug)
    : undefined;
  const CategoryIcon = category ? getCategoryIcon(category.icon) : null;
  const categoryColor = getCategoryColor(data.primaryCategorySlug);
  const locationLine = formatPlaceLocationLine(
    {
      addressLine: data.addressLine,
      locality: data.locality,
      region: data.region,
      countryCode: data.countryCode,
    },
    i18n.language,
  );

  const lastContributed = useMemo(() => {
    const latest = data.contributions.find((c) => c.author);
    return latest
      ? { person: latest.author, at: latest.createdAt }
      : { person: null, at: null };
  }, [data.contributions]);

  const contributorAvatars = useMemo(() => {
    const seen = new Set<string>();
    const people: NonNullable<PlaceContribution['author']>[] = [];
    for (const post of data.contributions) {
      if (!post.author || seen.has(post.author.id)) continue;
      seen.add(post.author.id);
      people.push(post.author);
      if (people.length >= 4) break;
    }
    return people;
  }, [data.contributions]);

  function requireAuth(): boolean {
    if (!authReady) return false;
    if (isAuthenticated) return true;
    setAuthOpen(true);
    return false;
  }

  function goAuth(mode: 'sign-in' | 'sign-up') {
    const path = `/places/${data.slug}`;
    persistAuthReturn({ path, intent: 'save' });
    router.push(buildAuthHref(mode === 'sign-in' ? '/sign-in' : '/sign-up', { next: path }));
  }

  async function handleLikePlace() {
    if (!requireAuth() || likeBusy) return;
    const prevLiked = data.likedByMe;
    const prevCount = data.likeCount;
    setLikeBusy(true);
    setData((d) => ({
      ...d,
      likedByMe: !prevLiked,
      likeCount: Math.max(0, prevCount + (prevLiked ? -1 : 1)),
    }));
    if (!prevLiked) {
      setLikePulse(true);
      window.setTimeout(() => setLikePulse(false), 320);
    }
    try {
      const next = await togglePlaceLike(data.id, prevLiked);
      setData((d) => ({ ...d, likedByMe: next }));
    } catch {
      setData((d) => ({ ...d, likedByMe: prevLiked, likeCount: prevCount }));
      pushToast({ tone: 'error', title: t('places:actionFailed') });
    } finally {
      setLikeBusy(false);
    }
  }

  function handleSavePlace() {
    if (!requireAuth()) return;
    setSaveOpen(true);
  }

  const shareUrl =
    typeof window !== 'undefined' ? buildAbsoluteMapFocusShareUrl(data.id) : '';

  function onPickPhotos(files: FileList | null) {
    if (!files) return;
    const next = [...composerFiles, ...Array.from(files)].slice(0, 8);
    setComposerFiles(next);
    setComposerPreviews(next.map((f) => URL.createObjectURL(f)));
  }

  function removeComposerPhoto(index: number) {
    setComposerFiles((prev) => prev.filter((_, i) => i !== index));
    setComposerPreviews((prev) => {
      const url = prev[index];
      if (url) URL.revokeObjectURL(url);
      return prev.filter((_, i) => i !== index);
    });
  }

  async function handlePublishContribution() {
    if (!requireAuth()) return;
    if (!composer.trim() && composerFiles.length === 0) {
      pushToast({ tone: 'error', title: t('places:contributionEmpty') });
      return;
    }
    setPublishing(true);
    try {
      const created = await submitContribution({
        placeId: data.id,
        body: composer,
        files: composerFiles,
      });
      setData((d) => ({ ...d, contributions: [created, ...d.contributions] }));
      setComposer('');
      composerPreviews.forEach((u) => URL.revokeObjectURL(u));
      setComposerFiles([]);
      setComposerPreviews([]);
      pushToast({ tone: 'success', title: t('places:contributionPublished') });
    } catch {
      pushToast({ tone: 'error', title: t('places:contributionFailed') });
    } finally {
      setPublishing(false);
    }
  }

  async function handleLikeContribution(post: PlaceContribution) {
    if (!requireAuth()) return;
    const prev = post.likedByMe;
    setData((d) => ({
      ...d,
      contributions: d.contributions.map((c) =>
        c.id === post.id
          ? {
            ...c,
            likedByMe: !prev,
            likeCount: Math.max(0, c.likeCount + (prev ? -1 : 1)),
          }
          : c,
      ),
    }));
    try {
      await togglePostLike(post.id, prev);
    } catch {
      setData((d) => ({
        ...d,
        contributions: d.contributions.map((c) =>
          c.id === post.id
            ? {
              ...c,
              likedByMe: prev,
              likeCount: Math.max(0, c.likeCount + (prev ? 1 : -1)),
            }
            : c,
        ),
      }));
    }
  }

  async function toggleComments(postId: string) {
    if (openComments[postId]) {
      setOpenComments((prev) => {
        const next = { ...prev };
        delete next[postId];
        return next;
      });
      return;
    }
    setOpenComments((prev) => ({ ...prev, [postId]: 'loading' }));
    const comments = await fetchPostComments(postId);
    setOpenComments((prev) => ({ ...prev, [postId]: comments }));
  }

  async function handleSubmitComment(postId: string) {
    if (!requireAuth()) return;
    const body = (commentDrafts[postId] ?? '').trim();
    if (!body) return;
    try {
      const created = await submitComment({ postId, body });
      setOpenComments((prev) => {
        const current = prev[postId];
        const list = Array.isArray(current) ? current : [];
        return { ...prev, [postId]: [...list, created] };
      });
      setCommentDrafts((prev) => ({ ...prev, [postId]: '' }));
      setData((d) => ({
        ...d,
        contributions: d.contributions.map((c) =>
          c.id === postId ? { ...c, commentCount: c.commentCount + 1 } : c,
        ),
      }));
    } catch {
      pushToast({ tone: 'error', title: t('places:actionFailed') });
    }
  }

  async function confirmDeleteTarget() {
    if (!deleteTarget) return;
    setDeleteBusy(true);
    try {
      if (deleteTarget.kind === 'contribution' && deleteTarget.contribution) {
        const post = deleteTarget.contribution;
        await deleteOwnContribution(post.id);
        setData((d) => ({
          ...d,
          contributions: d.contributions.filter((c) => c.id !== post.id),
        }));
        setOpenComments((prev) => {
          const next = { ...prev };
          delete next[post.id];
          return next;
        });
        pushToast({ tone: 'success', title: t('places:contributionDeleted') });
      } else if (deleteTarget.kind === 'comment' && deleteTarget.comment) {
        const comment = deleteTarget.comment;
        const postId = deleteTarget.postId;
        await deleteOwnComment(comment.id);
        setOpenComments((prev) => {
          const current = prev[postId];
          if (!Array.isArray(current)) return prev;
          return {
            ...prev,
            [postId]: current.filter((item) => item.id !== comment.id),
          };
        });
        setData((d) => ({
          ...d,
          contributions: d.contributions.map((c) =>
            c.id === postId
              ? { ...c, commentCount: Math.max(0, c.commentCount - 1) }
              : c,
          ),
        }));
      }
      setDeleteTarget(null);
    } catch {
      pushToast({ tone: 'error', title: t('places:actionFailed') });
    } finally {
      setDeleteBusy(false);
    }
  }

  return (
    <div className="min-h-screen overflow-x-clip bg-[var(--color-canvas)]">
      <SiteHeader contextLabel={data.name} />

      <main className="mx-auto w-full min-w-0 max-w-[1180px] overflow-x-clip px-4 pt-3 pb-[calc(7.5rem+env(safe-area-inset-bottom))] sm:px-6 sm:pt-5 lg:px-8 lg:pb-20">
        <div className="mb-3 sm:mb-4">
          <Link
            href="/?view=list"
            className={cn(
              iconLabelStartClass,
              'inline-flex h-9 items-center gap-1.5 rounded-[var(--radius-sm)] px-1.5 text-sm font-semibold text-[var(--color-muted)] transition hover:bg-[var(--color-surface-soft)] hover:text-[var(--color-ink)] focus-visible:outline-none focus-visible:shadow-[var(--focus-ring)]',
            )}
          >
            <ArrowLeft className="h-4 w-4" aria-hidden />
            {t('places:backToList')}
          </Link>
        </div>

        {/* Hero */}
        <section className="animate-[place-fade-up_0.4s_ease-out]">
          <PlaceGallery
            media={data.media}
            categorySlug={data.primaryCategorySlug}
            placeName={data.name}
            frameClassName="aspect-[16/10] max-h-[min(62vh,560px)] sm:aspect-[2/1]"
          />
        </section>

        {editing && data.isOwner ? (
          <div className="mt-6">
            <PlaceEditPanel
              place={data}
              onCancel={() => {
                setEditing(false);
                router.replace(`/places/${data.slug}`, { scroll: false });
              }}
              onSaved={(next) => setData((prev) => ({ ...prev, ...next }))}
            />
          </div>
        ) : null}

        {/* Identity */}
        <section className="mt-4 animate-[place-fade-up_0.45s_ease-out] sm:mt-6">
          <div className="flex flex-wrap items-center gap-2">
            {category ? (
              <span
                className={cn(
                  iconLabelClass,
                  'rounded-[var(--radius-sm)] px-2.5 py-2 text-xs font-semibold tracking-wide text-white',
                )}
                style={{ backgroundColor: categoryColor }}
              >
                {CategoryIcon ? <CategoryIcon strokeWidth={2.4} aria-hidden /> : null}
                <span>{t(`categories:${category.labelKey}`)}</span>
              </span>
            ) : null}
            {data.status === 'published' ? (
              <span className="text-xs font-semibold tracking-wide text-[var(--color-primary)]">
                {t('places:statusPublished')}
              </span>
            ) : null}
          </div>

          <div className="mt-3 flex items-start justify-between gap-4">
            <div className="min-w-0">
              <h1 className="text-2xl leading-[1.15] font-semibold tracking-tight break-words text-[var(--color-ink)] sm:text-3xl sm:leading-[1.12] lg:text-4xl">
                {data.name}
              </h1>
              <div className="mt-2">
                <PlaceVerificationBadge
                  status={data.verificationStatus}
                  lastVerifiedAt={data.lastVerifiedAt}
                />
              </div>
              {locationLine ? (
                <p className={cn(iconLabelStartClass, 'mt-2.5 text-sm text-[var(--color-muted)]')}>
                  <MapPin aria-hidden />
                  <span>{locationLine}</span>
                </p>
              ) : null}
            </div>

            <div className="relative shrink-0">
              <Button
                variant="ghost"
                size="icon"
                aria-label={t('places:moreActions')}
                className="h-9 w-9 min-h-9"
                onClick={() => setMenuOpen((v) => !v)}
              >
                <MoreHorizontal className="h-4 w-4" />
              </Button>
              {menuOpen ? (
                <div className="absolute top-full right-0 z-20 mt-1 w-44 overflow-hidden rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] shadow-[var(--shadow-medium)]">
                  {data.isOwner ? (
                    <button
                      type="button"
                      className="block w-full px-3 py-2.5 text-left text-sm text-[var(--color-ink)] hover:bg-[var(--color-surface-soft)]"
                      onClick={() => {
                        setMenuOpen(false);
                        setEditing(true);
                        router.replace(`/places/${data.slug}?edit=1`, { scroll: false });
                      }}
                    >
                      {t('places:editPlace')}
                    </button>
                  ) : (
                    <button
                      type="button"
                      className="block w-full px-3 py-2.5 text-left text-sm text-[var(--color-ink)] hover:bg-[var(--color-surface-soft)]"
                      onClick={() => {
                        setMenuOpen(false);
                        if (!requireAuth()) return;
                        setSuggestEditOpen(true);
                      }}
                    >
                      {t('places:suggestEdit')}
                    </button>
                  )}
                  <button
                    type="button"
                    className="block w-full px-3 py-2.5 text-left text-sm text-[var(--color-ink)] hover:bg-[var(--color-surface-soft)]"
                    onClick={() => {
                      setMenuOpen(false);
                      if (!requireAuth()) return;
                      setReportTarget({ type: 'place', id: data.id });
                    }}
                  >
                    {t('places:reportOutdated')}
                  </button>
                  <button
                    type="button"
                    className="flex w-full items-center gap-2 px-3 py-2.5 text-left text-sm text-[var(--color-danger)] hover:bg-[var(--color-danger-soft)]"
                    onClick={() => {
                      setMenuOpen(false);
                      if (!requireAuth()) return;
                      setReportTarget({ type: 'place', id: data.id });
                    }}
                  >
                    <Flag className="h-3.5 w-3.5" />
                    {t('places:reportPlace')}
                  </button>
                </div>
              ) : null}
            </div>
          </div>

          <div className="mt-6 flex flex-col gap-5 border-y border-[var(--color-border)]/80 py-5 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex min-w-0 flex-wrap items-center gap-x-8 gap-y-3">
              {data.createdBy ? (
                data.createdBy.username ? (
                  <UserIdentity
                    className="min-w-0"
                    username={data.createdBy.username}
                    displayName={data.createdBy.displayName}
                    avatarUrl={data.createdBy.avatarUrl}
                    subtitle={`${t('places:createdThisPlace')}${formatRelativeTime(data.createdAt, i18n.language)
                      ? ` · ${formatRelativeTime(data.createdAt, i18n.language)}`
                      : ''
                      }`}
                    size="md"
                    nameAction={
                      <FollowButton
                        userId={data.createdBy.id}
                        initialFollowing={creatorFollowing}
                        variant="text"
                        onChange={setCreatorFollowing}
                      />
                    }
                  />
                ) : (
                  <div className="flex min-w-0 items-center gap-3">
                    <UserAvatar
                      name={data.createdBy.displayName}
                      imageUrl={data.createdBy.avatarUrl}
                      size="md"
                    />
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-[var(--color-ink)]">
                        {data.createdBy.displayName}
                      </p>
                      <p className="mt-1.5 text-xs text-[var(--color-muted)]">
                        {t('places:createdThisPlace')}
                        {formatRelativeTime(data.createdAt, i18n.language)
                          ? ` · ${formatRelativeTime(data.createdAt, i18n.language)}`
                          : ''}
                      </p>
                    </div>
                  </div>
                )
              ) : null}

              {data.contributions.length > 0 ? (
                <div
                  className={cn(
                    'flex min-w-0 items-center gap-3',
                    data.createdBy && 'border-l border-[var(--color-border)] pl-8 sm:pl-10',
                  )}
                >
                  <div className="flex shrink-0 -space-x-2">
                    {(contributorAvatars.length > 0
                      ? contributorAvatars
                      : data.createdBy
                        ? [data.createdBy]
                        : []
                    ).map((person) => (
                      <span
                        key={person.id}
                        className="rounded-full ring-2 ring-[var(--color-canvas)]"
                      >
                        <UserAvatar
                          name={person.displayName}
                          imageUrl={person.avatarUrl}
                          size="md"
                        />
                      </span>
                    ))}
                  </div>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-[var(--color-ink)]">
                      {t('places:contributionCount', { count: data.contributions.length })}
                    </p>
                    <p className="mt-1.5 truncate text-xs text-[var(--color-muted)]">
                      {t('places:latestActivity')}
                      {lastContributed.at &&
                        formatRelativeTime(lastContributed.at, i18n.language)
                        ? ` · ${formatRelativeTime(lastContributed.at, i18n.language)}`
                        : ''}
                    </p>
                  </div>
                </div>
              ) : null}
            </div>

            <div className="hidden items-center gap-2 lg:flex">
              <Button
                variant={data.likedByMe ? 'primary' : 'outline'}
                size="sm"
                className={cn('h-10 px-4', likePulse && 'animate-[place-like_0.32s_ease-out]')}
                onClick={() => void handleLikePlace()}
              >
                <Heart className={cn(data.likedByMe && 'fill-current')} />
                <span>{data.likeCount > 0 ? data.likeCount : t('places:like')}</span>
              </Button>
              <Button
                variant={data.savedByMe ? 'primary' : 'outline'}
                size="sm"
                className="h-10 px-4"
                onClick={() => handleSavePlace()}
              >
                <Bookmark className={cn(data.savedByMe && 'fill-current')} />
                <span>{data.savedByMe ? t('places:saved') : t('places:save')}</span>
              </Button>
              <ShareMenu title={data.name} url={shareUrl || buildAbsoluteMapFocusShareUrl(data.id)}>
                <Button variant="outline" size="sm" className="h-10 px-4" type="button">
                  <Share2 />
                  <span>{t('places:share')}</span>
                </Button>
              </ShareMenu>
            </div>
          </div>
        </section>

        <div className="mt-10 grid gap-10 lg:grid-cols-[minmax(0,1fr)_17.5rem] lg:items-start xl:grid-cols-[minmax(0,1fr)_19rem]">
          <div className="min-w-0 space-y-12">
            {/* About */}
            <section>
              <h2 className="text-xs font-semibold tracking-[0.14em] text-[var(--color-muted)] uppercase">
                {t('places:aboutThisPlace')}
              </h2>
              {data.description ? (
                <p className="mt-3 max-w-[40rem] text-lg leading-[1.65] text-[var(--color-body)]">
                  {data.description}
                </p>
              ) : (
                <p className="mt-3 text-sm text-[var(--color-muted)]">{t('places:noDescription')}</p>
              )}
              {(data.updatedBy && data.updatedBy.id !== data.createdBy?.id) ||
                (lastContributed.person && lastContributed.person.id !== data.createdBy?.id) ? (
                <PlaceAttribution
                  className="mt-5"
                  createdBy={null}
                  createdAt={null}
                  updatedBy={
                    data.updatedBy && data.updatedBy.id !== data.createdBy?.id
                      ? data.updatedBy
                      : null
                  }
                  updatedAt={data.updatedAt}
                  lastContributedBy={
                    lastContributed.person &&
                      lastContributed.person.id !== data.createdBy?.id &&
                      lastContributed.person.id !== data.updatedBy?.id
                      ? lastContributed.person
                      : null
                  }
                  lastContributedAt={lastContributed.at}
                />
              ) : null}
            </section>

            {data.status === 'published' ? (
              <PlaceFieldVerificationPanel
                placeId={data.id}
                isOwner={data.isOwner}
                mapboxToken={mapboxToken}
                place={{
                  name: data.name,
                  description: data.description,
                  addressLine: data.addressLine,
                  locality: data.locality,
                  region: data.region,
                  countryCode: data.countryCode,
                  coordinates: data.coordinates,
                  categorySlug: data.primaryCategorySlug,
                  placeType: data.placeType,
                  verificationStatus: data.verificationStatus,
                }}
              />
            ) : null}

            {/* Community */}
            <section id="contribute" className="scroll-mt-24">
              <div className="flex flex-wrap items-end justify-between gap-3">
                <div>
                  <h2 className="text-xs font-semibold tracking-[0.14em] text-[var(--color-muted)] uppercase">
                    {t('places:communityContributions')}
                  </h2>
                  <p className="mt-2 text-2xl font-semibold tracking-tight text-[var(--color-ink)]">
                    {t('places:shareYourExperience')}
                  </p>
                </div>
                {data.contributions.length > 0 ? (
                  <span className="text-xs font-medium text-[var(--color-muted)]">
                    {t('places:contributionCount', { count: data.contributions.length })}
                  </span>
                ) : null}
              </div>

              <div className="mt-6 rounded-[var(--radius-lg)] bg-[var(--color-surface)] p-4 shadow-[var(--shadow-low)] ring-1 ring-[var(--color-border)]/60 sm:p-5">
                <textarea
                  value={composer}
                  onChange={(e) => setComposer(e.target.value)}
                  rows={3}
                  placeholder={t('places:contributionPlaceholder')}
                  className="w-full resize-y rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-canvas)] px-3.5 py-3 text-base leading-relaxed text-[var(--color-ink)] outline-none transition-[border-color,box-shadow] placeholder:text-[var(--color-muted)] focus-visible:border-[var(--color-primary)] focus-visible:shadow-[var(--focus-ring)]"
                />
                {composerPreviews.length > 0 ? (
                  <ul className="mt-3 flex flex-wrap gap-2">
                    {composerPreviews.map((src, index) => (
                      <li
                        key={src}
                        className="relative h-[4.5rem] w-[4.5rem] overflow-hidden rounded-[var(--radius-sm)]"
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={src} alt="" className="h-full w-full object-cover" />
                        <button
                          type="button"
                          className="absolute top-1 right-1 flex h-5 w-5 items-center justify-center rounded-full bg-black/65 text-xs text-white"
                          onClick={() => removeComposerPhoto(index)}
                          aria-label={t('places:removePhoto')}
                        >
                          ×
                        </button>
                      </li>
                    ))}
                  </ul>
                ) : null}
                <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-[var(--color-border)]/70 pt-3">
                  <label className="inline-flex cursor-pointer items-center gap-1.5 text-sm font-medium text-[var(--color-body)] transition hover:text-[var(--color-ink)]">
                    <ImagePlus className="h-4 w-4" aria-hidden />
                    {t('places:addPhotos')}
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp,image/gif"
                      multiple
                      className="sr-only"
                      onChange={(e) => onPickPhotos(e.target.files)}
                    />
                  </label>
                  <Button
                    size="sm"
                    className="h-9 px-4"
                    disabled={publishing}
                    onClick={() => void handlePublishContribution()}
                  >
                    {publishing ? t('common:loading') : t('places:postContribution')}
                  </Button>
                </div>
              </div>

              {data.contributions.length === 0 ? (
                <p className="mt-8 border border-dashed border-[var(--color-border)] px-5 py-12 text-center text-sm text-[var(--color-muted)] rounded-[var(--radius-lg)]">
                  {t('places:noContributionsYet')}
                </p>
              ) : (
                <ul className="mt-2 divide-y divide-[var(--color-border)]/80">
                  {data.contributions.map((post) => {
                    const relative = formatRelativeTime(post.createdAt, i18n.language);
                    const commentsState = openComments[post.id];
                    return (
                      <li key={post.id} className="py-7 first:pt-8">
                        <div className="flex items-start justify-between gap-3">
                          <div className="flex min-w-0 items-center gap-3">
                            <UserAvatar
                              name={post.author?.displayName ?? '?'}
                              imageUrl={post.author?.avatarUrl}
                              size="md"
                            />
                            <div className="min-w-0">
                              <p className="truncate text-sm font-semibold text-[var(--color-ink)]">
                                {post.author?.displayName ?? t('places:anonymousContributor')}
                              </p>
                              {relative ? (
                                <p className="text-xs text-[var(--color-muted)]">{relative}</p>
                              ) : null}
                            </div>
                          </div>
                          <div className="flex items-center gap-1">
                            {user?.id && post.author?.id === user.id ? (
                              <button
                                type="button"
                                aria-label={t('places:deleteContribution')}
                                className="inline-flex h-8 w-8 items-center justify-center rounded-[var(--radius-sm)] text-[var(--color-muted)] transition hover:bg-[var(--color-danger-soft)] hover:text-[var(--color-danger)]"
                                onClick={() =>
                                  setDeleteTarget({
                                    kind: 'contribution',
                                    postId: post.id,
                                    contribution: post,
                                  })
                                }
                              >
                                <Trash2 className="h-4 w-4" />
                              </button>
                            ) : null}
                            <button
                              type="button"
                              aria-label={t('places:moreActions')}
                              className="inline-flex h-8 w-8 items-center justify-center rounded-[var(--radius-sm)] text-[var(--color-muted)] transition hover:bg-[var(--color-surface-soft)] hover:text-[var(--color-ink)]"
                              onClick={() => {
                                if (!requireAuth()) return;
                                setReportTarget({ type: 'post', id: post.id });
                              }}
                            >
                              <MoreHorizontal className="h-4 w-4" />
                            </button>
                          </div>
                        </div>

                        {post.title && post.title !== data.name ? (
                          <p className="mt-4 text-base font-semibold text-[var(--color-ink)]">
                            {post.title}
                          </p>
                        ) : null}
                        {post.body ? (
                          <p className="mt-3 whitespace-pre-wrap text-base leading-[1.65] text-[var(--color-body)]">
                            {post.body}
                          </p>
                        ) : null}

                        {post.media.length > 0 ? (
                          <div
                            className={cn(
                              'mt-4 grid gap-2',
                              post.media.length === 1
                                ? 'grid-cols-1'
                                : 'grid-cols-2 sm:grid-cols-3',
                            )}
                          >
                            {post.media.map((m) => (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img
                                key={m.id}
                                src={m.url}
                                alt=""
                                className={cn(
                                  'w-full rounded-[var(--radius-md)] object-cover',
                                  post.media.length === 1
                                    ? 'max-h-[28rem] aspect-[16/10]'
                                    : 'aspect-[4/3]',
                                )}
                              />
                            ))}
                          </div>
                        ) : null}

                        <div className="mt-4 flex flex-wrap items-center gap-5 text-sm text-[var(--color-muted)]">
                          <button
                            type="button"
                            className={cn(
                              'inline-flex items-center gap-1.5 font-medium transition hover:text-[var(--color-ink)]',
                              post.likedByMe && 'text-[var(--color-primary)]',
                            )}
                            onClick={() => void handleLikeContribution(post)}
                          >
                            <Heart
                              className={cn('h-3.5 w-3.5', post.likedByMe && 'fill-current')}
                              aria-hidden
                            />
                            {t('places:like')}
                            {post.likeCount > 0 ? ` ${post.likeCount}` : ''}
                          </button>
                          <button
                            type="button"
                            className="inline-flex items-center gap-1.5 font-medium transition hover:text-[var(--color-ink)]"
                            onClick={() => void toggleComments(post.id)}
                          >
                            <MessageCircle className="h-3.5 w-3.5" aria-hidden />
                            {t('places:comment')}
                            {post.commentCount > 0 ? ` ${post.commentCount}` : ''}
                          </button>
                        </div>

                        {commentsState ? (
                          <div className="mt-5 ml-0 border-l-2 border-[var(--color-border)] pl-4 sm:ml-2">
                            {commentsState === 'loading' ? (
                              <p className="text-sm text-[var(--color-muted)]">
                                {t('common:loading')}
                              </p>
                            ) : (
                              <ul className="space-y-3.5">
                                {commentsState.map((comment) => (
                                  <li key={comment.id} className="flex gap-2.5">
                                    <UserAvatar
                                      name={comment.author?.displayName ?? '?'}
                                      imageUrl={comment.author?.avatarUrl}
                                    />
                                    <div className="min-w-0 flex-1">
                                      <p className="text-xs font-semibold text-[var(--color-ink)]">
                                        {comment.author?.displayName ??
                                          t('places:anonymousContributor')}
                                        <span className="ml-2 font-normal text-[var(--color-muted)]">
                                          {formatRelativeTime(comment.createdAt, i18n.language)}
                                        </span>
                                      </p>
                                      <p className="mt-0.5 text-sm leading-relaxed text-[var(--color-body)]">
                                        {comment.body}
                                      </p>
                                      <div className="mt-1 flex flex-wrap gap-3">
                                        {user?.id && comment.author?.id === user.id ? (
                                          <button
                                            type="button"
                                            className="text-xs font-medium text-[var(--color-danger)]"
                                            onClick={() =>
                                              setDeleteTarget({
                                                kind: 'comment',
                                                postId: post.id,
                                                comment,
                                              })
                                            }
                                          >
                                            {t('places:deleteComment')}
                                          </button>
                                        ) : (
                                          <button
                                            type="button"
                                            className="text-xs font-medium text-[var(--color-danger)]"
                                            onClick={() => {
                                              if (!requireAuth()) return;
                                              setReportTarget({
                                                type: 'comment',
                                                id: comment.id,
                                              });
                                            }}
                                          >
                                            {t('places:reportComment')}
                                          </button>
                                        )}
                                      </div>
                                    </div>
                                  </li>
                                ))}
                              </ul>
                            )}
                            <div className="mt-3 flex gap-2">
                              <input
                                value={commentDrafts[post.id] ?? ''}
                                onChange={(e) =>
                                  setCommentDrafts((prev) => ({
                                    ...prev,
                                    [post.id]: e.target.value,
                                  }))
                                }
                                placeholder={t('places:writeComment')}
                                className="min-w-0 flex-1 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-sm outline-none focus:border-[var(--color-border-strong)]"
                              />
                              <Button size="sm" onClick={() => void handleSubmitComment(post.id)}>
                                {t('places:postComment')}
                              </Button>
                            </div>
                          </div>
                        ) : null}
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>
          </div>

          {/* Aside — community pulse */}
          <aside className="lg:sticky lg:top-20">
            <div className="rounded-[var(--radius-lg)] bg-[var(--color-surface)] p-4 shadow-[var(--shadow-low)] ring-1 ring-[var(--color-border)]/60 sm:p-5">
              <p className="text-xs font-semibold tracking-[0.12em] text-[var(--color-muted)] uppercase">
                {t('places:latestFromCommunity')}
              </p>

              {data.contributions[0] ? (
                <div className="mt-4">
                  <div className="flex items-center gap-3">
                    <UserAvatar
                      name={data.contributions[0].author?.displayName ?? '?'}
                      imageUrl={data.contributions[0].author?.avatarUrl}
                      size="md"
                    />
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-[var(--color-ink)]">
                        {data.contributions[0].author?.displayName ??
                          t('places:anonymousContributor')}
                      </p>
                      <p className="text-xs text-[var(--color-muted)]">
                        {formatRelativeTime(data.contributions[0].createdAt, i18n.language)}
                      </p>
                    </div>
                  </div>
                  {data.contributions[0].body ? (
                    <p className="mt-3 line-clamp-4 text-sm leading-relaxed text-[var(--color-body)]">
                      {data.contributions[0].body}
                    </p>
                  ) : data.contributions[0].media.length > 0 ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={data.contributions[0].media[0]?.url}
                      alt=""
                      className="mt-3 aspect-[4/3] w-full rounded-[var(--radius-md)] object-cover"
                    />
                  ) : null}
                  <a
                    href="#contribute"
                    className="mt-4 inline-flex text-xs font-semibold text-[var(--color-primary)] transition hover:opacity-80"
                  >
                    {t('places:communityContributions')} →
                  </a>
                </div>
              ) : (
                <div className="mt-4">
                  <p className="text-sm leading-relaxed text-[var(--color-muted)]">
                    {t('places:beFirstToShare')}
                  </p>
                  <a
                    href="#contribute"
                    className="mt-4 inline-flex h-9 items-center justify-center rounded-[var(--radius-sm)] bg-[var(--color-primary)] px-3 text-xs font-semibold text-[var(--color-on-primary)] transition hover:bg-[var(--color-primary-hover)]"
                  >
                    {t('places:addYourNote')}
                  </a>
                </div>
              )}

              {(data.likeCount > 0 || data.contributions.length > 0) && (
                <div className="mt-5 flex flex-wrap gap-3 border-t border-[var(--color-border)]/70 pt-4 text-xs font-medium text-[var(--color-muted)]">
                  {data.likeCount > 0 ? (
                    <span className="inline-flex items-center gap-1">
                      <Heart className="h-3 w-3" aria-hidden />
                      {data.likeCount}
                    </span>
                  ) : null}
                  {data.contributions.length > 0 ? (
                    <span className="inline-flex items-center gap-1">
                      <MessageCircle className="h-3 w-3" aria-hidden />
                      {t('places:contributionCount', { count: data.contributions.length })}
                    </span>
                  ) : null}
                </div>
              )}
            </div>
          </aside>
        </div>

        {data.coordinates ? (
          <section
            ref={mapSectionRef}
            className="mt-14 border-t border-[var(--color-border)]/80 pt-10"
          >
            <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
              <div>
                <h2 className="text-xs font-semibold tracking-[0.14em] text-[var(--color-muted)] uppercase">
                  {t('places:findOnMap')}
                </h2>
                {(data.addressLine || locationLine) && (
                  <p className="mt-2 text-sm text-[var(--color-body)]">
                    {data.addressLine || locationLine}
                  </p>
                )}
              </div>
              {directionsOpen ? (
                <button
                  type="button"
                  onClick={handleCloseDirections}
                  className={cn(
                    iconLabelClass,
                    'cursor-pointer text-sm font-semibold text-[var(--color-muted)] transition hover:text-[var(--color-ink)]',
                  )}
                >
                  <X aria-hidden />
                  <span>{t('places:directionsStop')}</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => void handleGetDirections()}
                  disabled={!mapboxToken || directionsLoading}
                  className={cn(
                    iconLabelClass,
                    'cursor-pointer text-sm font-semibold text-[var(--color-ink)] transition hover:opacity-80 disabled:cursor-not-allowed disabled:opacity-50',
                  )}
                >
                  <Navigation aria-hidden />
                  <span>{t('places:getDirections')}</span>
                </button>
              )}
            </div>

            {directionsOpen ? (
              <div className="mb-4 space-y-3 rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)] p-4 shadow-[var(--shadow-low)]">
                <div className="flex flex-wrap gap-2">
                  <Button
                    type="button"
                    size="sm"
                    variant={directionsMode === 'walking' ? 'primary' : 'outline'}
                    className={iconLabelClass}
                    onClick={() => void handleDirectionsModeChange('walking')}
                  >
                    <Footprints className="h-4 w-4" aria-hidden />
                    {t('places:directionsWalking')}
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant={directionsMode === 'driving' ? 'primary' : 'outline'}
                    className={iconLabelClass}
                    onClick={() => void handleDirectionsModeChange('driving')}
                  >
                    <Car className="h-4 w-4" aria-hidden />
                    {t('places:directionsDriving')}
                  </Button>
                  {directionsRoute ? (
                    <Button
                      type="button"
                      size="sm"
                      variant={navigating ? 'secondary' : 'primary'}
                      className={iconLabelClass}
                      onClick={() => setNavigating((prev) => !prev)}
                    >
                      <Navigation className="h-4 w-4" aria-hidden />
                      {navigating ? t('places:directionsFollowing') : t('places:directionsStart')}
                    </Button>
                  ) : null}
                </div>

                {directionsLoading ? (
                  <p className="text-sm text-[var(--color-muted)]">{t('places:directionsLocating')}</p>
                ) : directionsRoute ? (
                  <>
                    <p className="text-sm font-semibold text-[var(--color-ink)]">
                      {t('places:directionsSummary', {
                        distance: formatRouteDistance(
                          directionsRoute.distanceMeters,
                          i18n.language,
                        ),
                        duration: formatRouteDuration(
                          directionsRoute.durationSeconds,
                          i18n.language,
                        ),
                      })}
                    </p>
                    {directionsRoute.steps.length > 0 ? (
                      <div>
                        <p className="mb-2 text-xs font-semibold tracking-wide text-[var(--color-muted)] uppercase">
                          {t('places:directionsSteps')}
                        </p>
                        <ol className="max-h-40 space-y-2 overflow-y-auto text-sm text-[var(--color-body)]">
                          {directionsRoute.steps.map((step, index) => (
                            <li key={`${index}-${step.instruction}`} className="flex gap-2">
                              <span className="w-5 shrink-0 font-semibold text-[var(--color-muted)]">
                                {index + 1}.
                              </span>
                              <span className="min-w-0">
                                {step.instruction}
                                {step.distanceMeters > 0 ? (
                                  <span className="text-[var(--color-muted)]">
                                    {' '}
                                    (
                                    {formatRouteDistance(step.distanceMeters, i18n.language)})
                                  </span>
                                ) : null}
                              </span>
                            </li>
                          ))}
                        </ol>
                      </div>
                    ) : null}
                  </>
                ) : null}

                <a
                  href={buildExternalMapsUrl(data.coordinates)}
                  target="_blank"
                  rel="noreferrer"
                  className={cn(
                    iconLabelClass,
                    'inline-flex h-10 items-center rounded-[var(--radius-sm)] border border-[#34A853]/40 bg-[#34A853]/12 px-3 text-sm font-semibold text-[var(--color-ink)] transition',
                    'hover:border-[#34A853]/70 hover:bg-[#34A853]/20 focus-visible:outline-none focus-visible:shadow-[var(--focus-ring)]',
                  )}
                >
                  <SiGooglemaps className="h-4 w-4 shrink-0 text-[#EA4335]" aria-hidden />
                  <span>{t('places:openInGoogleMaps')}</span>
                </a>
              </div>
            ) : null}

            {mapboxToken ? (
              <PlaceDetailMap
                accessToken={mapboxToken}
                coordinates={data.coordinates}
                placeName={data.name}
                routeCoordinates={directionsRoute?.coordinates ?? null}
                routeMode={directionsRoute?.mode ?? directionsMode}
                userLocation={userLocation}
                followUser={navigating}
                navigating={directionsOpen}
              />
            ) : (
              <div className="flex aspect-[21/9] min-h-[220px] items-center justify-center rounded-[var(--radius-xl)] bg-[var(--color-surface-soft)] text-sm text-[var(--color-muted)] sm:min-h-[280px]">
                <MapPin className="mr-1.5 h-4 w-4" />
                {locationLine}
              </div>
            )}
          </section>
        ) : null}

        {data.related.length > 0 ? (
          <section className="mt-8 border-t border-[var(--color-border)]/80 pt-6 sm:mt-10 sm:pt-8">
            <div className="flex flex-wrap items-end justify-between gap-2">
              <h2 className="text-xl font-semibold tracking-tight text-[var(--color-ink)] sm:text-2xl">
                {t('places:discoverMore')}
              </h2>
              <Link
                href={`/places/${data.slug}/related`}
                className="inline-flex h-9 items-center px-1 text-sm font-semibold text-[var(--color-primary)] transition hover:text-[var(--color-primary-hover)] hover:underline focus-visible:outline-none focus-visible:shadow-[var(--focus-ring)]"
              >
                {t('places:seeAll')}
              </Link>
            </div>
            <RelatedPlacesCarousel
              className="mt-3 -mx-1 sm:mt-4 sm:mx-0"
              places={data.related.map((place) => ({
                id: place.id,
                slug: place.slug,
                name: place.name,
                addressLine: place.addressLine,
                locality: place.locality,
                region: place.region,
                countryCode: place.countryCode,
                primaryCategorySlug: place.primaryCategorySlug,
                coverMediaUrl: place.coverMediaUrl,
              }))}
            />
          </section>
        ) : null}
      </main>

      <div className="fixed inset-x-0 bottom-0 z-[60] border-t border-[var(--color-border)]/80 bg-[var(--color-surface)]/95 px-3 pt-2.5 pb-[max(0.625rem,env(safe-area-inset-bottom))] backdrop-blur-md lg:hidden">
        <div className="mx-auto grid w-full max-w-lg grid-cols-3 gap-1.5 sm:gap-2">
          <Button
            variant={data.likedByMe ? 'primary' : 'outline'}
            className="h-11 min-w-0 px-2"
            onClick={() => void handleLikePlace()}
          >
            <Heart className={cn('h-4 w-4 shrink-0', data.likedByMe && 'fill-current')} />
            <span className="truncate text-xs sm:text-sm">
              {data.likeCount > 0 ? data.likeCount : t('places:like')}
            </span>
          </Button>
          <Button
            variant={data.savedByMe ? 'primary' : 'outline'}
            className="h-11 min-w-0 px-2"
            onClick={() => handleSavePlace()}
          >
            <Bookmark className={cn('h-4 w-4 shrink-0', data.savedByMe && 'fill-current')} />
            <span className="truncate text-xs sm:text-sm">
              {data.savedByMe ? t('places:saved') : t('places:save')}
            </span>
          </Button>
          <ShareMenu title={data.name} url={shareUrl || buildAbsoluteMapFocusShareUrl(data.id)}>
            <Button variant="outline" className="h-11 min-w-0 px-2" type="button">
              <Share2 className="h-4 w-4 shrink-0" />
              <span className="truncate text-xs sm:text-sm">{t('places:share')}</span>
            </Button>
          </ShareMenu>
        </div>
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
        placeId={data.id}
        onChanged={(saved) => setData((d) => ({ ...d, savedByMe: saved }))}
      />
      {reportTarget ? (
        <ReportDialog
          open
          onOpenChange={(open) => {
            if (!open) setReportTarget(null);
          }}
          targetType={reportTarget.type}
          targetId={reportTarget.id}
          onSubmitted={() =>
            pushToast({ tone: 'success', title: t('places:reportSubmitted') })
          }
        />
      ) : null}
      <SuggestEditDialog
        open={suggestEditOpen}
        onOpenChange={(open) => {
          setSuggestEditOpen(open);
          if (!open && typeof window !== 'undefined' && window.location.hash === '#suggest-edit') {
            history.replaceState(null, '', `/places/${data.slug}`);
          }
        }}
        placeId={data.id}
        initial={{
          name: data.name,
          description: data.description,
          addressLine: data.addressLine,
          locality: data.locality,
          region: data.region,
          countryCode: data.countryCode,
        }}
        onSubmitted={() =>
          pushToast({ tone: 'success', title: t('places:suggestEditSubmitted') })
        }
      />
      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => {
          if (!open && !deleteBusy) setDeleteTarget(null);
        }}
        title={
          deleteTarget?.kind === 'comment'
            ? t('places:deleteCommentConfirm')
            : t('places:deleteContributionConfirm')
        }
        tone="danger"
        confirming={deleteBusy}
        confirmLabel={t('common:delete')}
        onConfirm={() => void confirmDeleteTarget()}
      />
    </div>
  );
}
