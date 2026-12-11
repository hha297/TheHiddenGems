'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState, type MouseEvent, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import {
  BadgeCheck,
  Bookmark,
  ChevronLeft,
  ChevronRight,
  Flag,
  Heart,
  MapPin,
  MoreHorizontal,
  Pencil,
  PenLine,
  Share2,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { getCategoryBySlug, getCategoryColor } from '@hiddengems/categories';
import { AuthRequiredDialog } from '@/components/auth/AuthRequiredDialog';
import { CategoryVisual } from '@/components/place/CategoryVisual';
import { PlaceQuickEditDialog, type PlaceQuickEditPatch } from '@/components/place/PlaceQuickEditDialog';
import { ReportDialog } from '@/components/place/ReportDialog';
import { SaveCollectionDialog } from '@/components/place/SaveCollectionDialog';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { iconLabelStartClass } from '@/components/ui/icon-label';
import { UserIdentity } from '@/components/social/UserIdentity';
import { UserAvatar } from '@/components/ui/user-avatar';
import { persistAuthReturn, useAuth } from '@/components/providers/AuthProvider';
import { useToast } from '@/components/ui/toast';
import { buildAuthHref } from '@/lib/auth/redirect';
import { getCategoryIcon } from '@/lib/category-icons';
import { formatPlaceLocationLine } from '@/lib/format-place-location';
import { formatRelativeTime } from '@/lib/format-relative-time';
import { prefetchUserCollections, togglePlaceLike } from '@/lib/place-detail';
import {
  announcePlaceCardMenuOpen,
  subscribePlaceCardMenuOpen,
} from '@/lib/place-card-menu';
import { ShareSheet } from '@/components/share/ShareMenu';
import { deleteOwnedPlace, type PlacePerson } from '@/lib/places';
import { buildAbsoluteMapFocusShareUrl } from '@/lib/map-focus';
import { cn } from '@/lib/utils';

export type PlaceCardData = {
  id: string;
  slug: string;
  name: string;
  locality: string | null;
  countryCode: string | null;
  region?: string | null;
  addressLine?: string | null;
  primaryCategorySlug: string | null;
  coverMediaUrl: string | null;
  /** Ordered image URLs for media carousel. Falls back to coverMediaUrl. */
  mediaUrls?: string[];
  createdBy?: PlacePerson | null;
  createdAt?: string | null;
  contributionCount?: number;
  likeCount?: number;
  likedByMe?: boolean;
  savedByMe?: boolean;
  status?: 'draft' | 'published' | 'archived' | 'hidden' | null;
  verificationStatus?: 'unverified' | 'verified' | 'needs_review' | null;
  /** True when a community edit suggestion is awaiting review. */
  hasPendingSuggestion?: boolean;
};

type PlaceCardProps = {
  place: PlaceCardData;
  variant?: 'discovery' | 'compact' | 'map';
  href?: string;
  className?: string;
  /** When false, render as non-link shell (map popup owns navigation). */
  linkToDetail?: boolean;
  isOwner?: boolean;
  onLikeChange?: (liked: boolean, count: number) => void;
  onSaveChange?: (saved: boolean) => void;
  onUpdated?: (patch: PlaceQuickEditPatch) => void;
  onDeleted?: () => void;
  /** Map preview close control — rendered beside like/save so it does not cover bookmark. */
  onClose?: () => void;
  footer?: ReactNode;
};

export function PlaceCard({
  place,
  variant = 'discovery',
  href,
  className,
  linkToDetail = true,
  isOwner = false,
  onLikeChange,
  onSaveChange,
  onUpdated,
  onDeleted,
  onClose,
  footer,
}: PlaceCardProps) {
  const { t, i18n } = useTranslation(['places', 'categories', 'common', 'auth']);
  const router = useRouter();
  const { isAuthenticated, ready } = useAuth();
  const { pushToast } = useToast();

  const [liked, setLiked] = useState(Boolean(place.likedByMe));
  const [likeCount, setLikeCount] = useState(place.likeCount ?? 0);
  const [saved, setSaved] = useState(Boolean(place.savedByMe));
  const [likePulse, setLikePulse] = useState(false);
  const [authOpen, setAuthOpen] = useState(false);
  const [saveOpen, setSaveOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const [likeBusy, setLikeBusy] = useState(false);
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const [photoIndex, setPhotoIndex] = useState(0);
  const menuRef = useRef<HTMLDivElement>(null);

  const mediaUrls = (
    place.mediaUrls?.length
      ? place.mediaUrls
      : place.coverMediaUrl
        ? [place.coverMediaUrl]
        : []
  )
    .map((u) => u.trim())
    .filter(Boolean);
  const safePhotoIndex =
    mediaUrls.length === 0 ? 0 : Math.min(photoIndex, mediaUrls.length - 1);
  const activePhotoUrl = mediaUrls[safePhotoIndex] ?? null;
  const multiPhoto = mediaUrls.length > 1;

  useEffect(() => {
    setLiked(Boolean(place.likedByMe));
    setLikeCount(place.likeCount ?? 0);
    setSaved(Boolean(place.savedByMe));
    setPhotoIndex(0);
  }, [place.id, place.likedByMe, place.likeCount, place.savedByMe, place.coverMediaUrl, place.mediaUrls]);

  useEffect(() => subscribePlaceCardMenuOpen(place.id, () => setMenuOpen(false)), [place.id]);

  useEffect(() => {
    if (!menuOpen) return;
    announcePlaceCardMenuOpen(place.id);

    function onPointerDown(event: PointerEvent) {
      const target = event.target as Node | null;
      if (target && menuRef.current?.contains(target)) return;
      setMenuOpen(false);
    }

    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') setMenuOpen(false);
    }

    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [menuOpen, place.id]);

  const category = place.primaryCategorySlug
    ? getCategoryBySlug(place.primaryCategorySlug)
    : undefined;
  const CategoryIcon = category ? getCategoryIcon(category.icon) : null;
  const categoryColor = getCategoryColor(place.primaryCategorySlug);
  const location = formatPlaceLocationLine(place, i18n.language);
  const detailHref = href ?? `/places/${place.slug}`;
  const isCompact = variant === 'compact';
  const isMap = variant === 'map';
  const isDraft = place.status === 'draft';
  const showAttribution = Boolean(place.createdBy) && !isCompact;
  const showContributions =
    typeof place.contributionCount === 'number' && place.contributionCount > 0 && !isMap;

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

  async function handleLike(e: MouseEvent) {
    e.preventDefault();
    e.stopPropagation();
    if (!requireAuth() || likeBusy) return;
    const prev = liked;
    const prevCount = likeCount;
    const next = !prev;
    setLikeBusy(true);
    setLiked(next);
    setLikeCount(Math.max(0, prevCount + (next ? 1 : -1)));
    if (next) {
      setLikePulse(true);
      window.setTimeout(() => setLikePulse(false), 320);
    }
    try {
      const result = await togglePlaceLike(place.id, prev);
      setLiked(result);
      onLikeChange?.(result, Math.max(0, prevCount + (result ? 1 : -1)));
    } catch {
      setLiked(prev);
      setLikeCount(prevCount);
      pushToast({ tone: 'error', title: t('places:actionFailed') });
    } finally {
      setLikeBusy(false);
    }
  }

  function warmSaveCollections() {
    if (!ready || !isAuthenticated) return;
    prefetchUserCollections(place.id);
  }

  function handleSave(e: MouseEvent) {
    e.preventDefault();
    e.stopPropagation();
    if (!requireAuth()) return;
    prefetchUserCollections(place.id);
    setSaveOpen(true);
  }

  const shareUrl =
    typeof window !== 'undefined' ? buildAbsoluteMapFocusShareUrl(place.id) : '';

  function handleEdit(e: MouseEvent) {
    e.preventDefault();
    e.stopPropagation();
    if (!isOwner) return;
    setMenuOpen(false);
    setEditOpen(true);
  }

  function requestDelete(e: MouseEvent) {
    e.preventDefault();
    e.stopPropagation();
    if (!isOwner || deleteBusy) return;
    setMenuOpen(false);
    setDeleteConfirmOpen(true);
  }

  async function confirmDelete() {
    if (!isOwner || deleteBusy) return;
    setDeleteBusy(true);
    try {
      await deleteOwnedPlace(place.id);
      setDeleteConfirmOpen(false);
      pushToast({ tone: 'success', title: t('places:placeDeleted') });
      onDeleted?.();
    } catch {
      pushToast({ tone: 'error', title: t('places:actionFailed') });
    } finally {
      setDeleteBusy(false);
    }
  }

  const media = (
    <div
      className={cn(
        'relative overflow-hidden bg-[var(--color-surface-soft)]',
        isCompact ? 'aspect-[3/2]' : isMap ? 'aspect-[16/9]' : 'aspect-[4/3]',
      )}
    >
      {activePhotoUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={activePhotoUrl}
          alt=""
          className="h-full w-full object-cover transition duration-700 ease-out group-hover:scale-[1.04]"
        />
      ) : (
        <CategoryVisual
          categorySlug={place.primaryCategorySlug}
          size={isCompact ? 'sm' : 'md'}
          // Compact cards already show a category chip — avoid a second “Nature” label.
          showLabel={!isCompact}
          className="h-full"
        />
      )}

      <div className="pointer-events-none absolute inset-x-0 top-0 h-20 bg-gradient-to-b from-black/25 to-transparent" />

      <div
        className={cn(
          'absolute inset-x-0 top-0 flex items-center justify-between gap-1.5',
          isCompact ? 'p-1.5' : 'gap-2 p-2.5 sm:p-3',
        )}
      >
        <div className="flex min-w-0 flex-1 flex-wrap items-center gap-1.5 pr-1">
          {category ? (
            <span
              className={cn(
                'pointer-events-none inline-flex max-w-full items-center gap-1 rounded-[var(--radius-sm)] font-semibold leading-none tracking-wide text-white shadow-[var(--shadow-low)] ring-1 ring-white/20 backdrop-blur-sm',
                isCompact
                  ? 'h-7 px-1.5 text-[0.65rem] [&_svg]:size-3.5'
                  : 'h-7 gap-1 px-2 text-xs [&_svg]:size-3.5 [&_svg]:shrink-0',
              )}
              style={{ backgroundColor: categoryColor }}
              title={t(`categories:${category.labelKey}`)}
            >
              {CategoryIcon ? <CategoryIcon strokeWidth={2.2} aria-hidden /> : null}
              {!isCompact ? (
                <span className="leading-none whitespace-nowrap">
                  {t(`categories:${category.labelKey}`)}
                </span>
              ) : (
                <span className="max-w-[4.5rem] truncate leading-none">
                  {t(`categories:${category.labelKey}`)}
                </span>
              )}
            </span>
          ) : null}
          {isDraft ? (
            <span className="pointer-events-none inline-flex h-7 items-center rounded-[var(--radius-sm)] border border-dashed border-white/55 bg-black/45 px-2 text-[0.65rem] font-bold uppercase tracking-wider text-white shadow-[var(--shadow-low)] backdrop-blur-sm">
              {t('places:statusDraft')}
            </span>
          ) : null}
          {place.hasPendingSuggestion ? (
            <span
              className="pointer-events-none inline-flex size-7 items-center justify-center rounded-full bg-black/55 text-white shadow-[var(--shadow-low)] ring-1 ring-white/25 backdrop-blur-sm"
              title={t('places:pendingSuggestionBadge')}
              aria-label={t('places:pendingSuggestionBadge')}
            >
              <PenLine className="size-3.5" aria-hidden />
            </span>
          ) : null}
        </div>
        {/* Compact rail cards: keep media clean — actions live on the place page. */}
        {!isCompact ? (
          <div className="flex h-7 shrink-0 items-center gap-1.5">
            {!isDraft ? (
              <>
                <button
                  type="button"
                  aria-label={`${t('places:like')}: ${likeCount}`}
                  onClick={handleLike}
                  className={cn(
                    'inline-flex h-7 shrink-0 items-center gap-1 rounded-full px-2',
                    'bg-[var(--color-surface)]/94 text-[var(--color-ink)] shadow-[var(--shadow-low)] backdrop-blur-sm transition',
                    'hover:scale-105 hover:bg-[var(--color-surface)]',
                    liked && 'text-[var(--color-primary)]',
                    likePulse && 'animate-[place-like_0.32s_ease-out]',
                  )}
                >
                  <Heart className={cn('size-3.5', liked && 'fill-current')} aria-hidden />
                  <span className="min-w-[0.75rem] text-xs font-semibold tabular-nums leading-none">
                    {likeCount}
                  </span>
                </button>
                <ActionIcon
                  label={saved ? t('places:saved') : t('places:save')}
                  active={saved}
                  onClick={handleSave}
                  onPointerEnter={warmSaveCollections}
                  onFocus={warmSaveCollections}
                >
                  <Bookmark className={cn('size-3.5', saved && 'fill-current')} />
                </ActionIcon>
              </>
            ) : null}
            {onClose ? (
              <ActionIcon
                label={t('common:close')}
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  onClose();
                }}
              >
                <X className="size-3.5" />
              </ActionIcon>
            ) : null}
          </div>
        ) : null}
      </div>

      {activePhotoUrl && multiPhoto && !isCompact ? (
        <>
          <button
            type="button"
            aria-label={t('common:previous')}
            className={cn(
              'absolute top-1/2 left-2.5 z-[2] flex size-8 -translate-y-1/2 items-center justify-center rounded-full',
              'bg-[var(--color-surface)]/94 text-[var(--color-ink)] shadow-[var(--shadow-low)] backdrop-blur-sm transition',
              'hover:scale-105 hover:bg-[var(--color-surface)]',
            )}
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              setPhotoIndex((i) => (i - 1 + mediaUrls.length) % mediaUrls.length);
            }}
          >
            <ChevronLeft className="size-4" aria-hidden />
          </button>
          <button
            type="button"
            aria-label={t('common:next')}
            className={cn(
              'absolute top-1/2 right-2.5 z-[2] flex size-8 -translate-y-1/2 items-center justify-center rounded-full',
              'bg-[var(--color-surface)]/94 text-[var(--color-ink)] shadow-[var(--shadow-low)] backdrop-blur-sm transition',
              'hover:scale-105 hover:bg-[var(--color-surface)]',
            )}
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              setPhotoIndex((i) => (i + 1) % mediaUrls.length);
            }}
          >
            <ChevronRight className="size-4" aria-hidden />
          </button>
          <div
            className="pointer-events-none absolute inset-x-0 bottom-2.5 z-[2] flex items-center justify-center gap-1.5"
            aria-hidden
          >
            {mediaUrls.map((url, i) => (
              <span
                key={url}
                className={cn(
                  'size-1.5 rounded-full',
                  i === safePhotoIndex ? 'bg-white' : 'bg-white/45',
                )}
              />
            ))}
          </div>
        </>
      ) : null}
    </div>
  );

  const moreMenu = !isCompact ? (
    <div ref={menuRef} className="relative shrink-0">
      <button
        type="button"
        aria-label={t('places:moreActions')}
        aria-expanded={menuOpen}
        className="inline-flex h-7 w-7 items-center justify-center rounded-[var(--radius-sm)] text-[var(--color-muted)] transition hover:bg-[var(--color-surface-soft)] hover:text-[var(--color-ink)]"
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          // Announce only via the menuOpen effect — never inside a setState updater
          // (that would setState on sibling PlaceCards during render).
          setMenuOpen((v) => !v);
        }}
      >
        <MoreHorizontal className="h-4 w-4" />
      </button>
      {menuOpen ? (
        <div className="absolute top-full right-0 z-30 mt-1 w-44 overflow-hidden rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] py-1 shadow-[var(--shadow-medium)]">
          {isOwner ? (
            <>
              <button
                type="button"
                className="flex w-full items-center gap-2 px-3 py-2 text-left text-xs font-medium text-[var(--color-ink)] hover:bg-[var(--color-surface-soft)]"
                onClick={handleEdit}
              >
                <Pencil className="h-3.5 w-3.5" />
                {t('places:editPlace')}
              </button>
              <button
                type="button"
                disabled={deleteBusy}
                className="flex w-full items-center gap-2 px-3 py-2 text-left text-xs font-medium text-[var(--color-danger)] hover:bg-[var(--color-danger-soft)] disabled:opacity-60"
                onClick={requestDelete}
              >
                <Trash2 className="h-3.5 w-3.5" />
                {t('places:deletePlace')}
              </button>
              <div className="my-1 border-t border-[var(--color-border)]" />
            </>
          ) : null}
          <button
            type="button"
            className="flex w-full items-center gap-2 px-3 py-2 text-left text-xs font-medium text-[var(--color-ink)] hover:bg-[var(--color-surface-soft)]"
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              setMenuOpen(false);
              setShareOpen(true);
            }}
          >
            <Share2 className="h-3.5 w-3.5" />
            {t('places:share')}
          </button>
          {!isOwner ? (
            <button
              type="button"
              className="flex w-full items-center gap-2 px-3 py-2 text-left text-xs font-medium text-[var(--color-danger)] hover:bg-[var(--color-danger-soft)]"
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                setMenuOpen(false);
                if (!requireAuth()) return;
                setReportOpen(true);
              }}
            >
              <Flag className="h-3.5 w-3.5" />
              {t('places:reportPlace')}
            </button>
          ) : null}
        </div>
      ) : null}
    </div>
  ) : null;

  const body = (
    <div
      className={cn(
        'flex flex-1 flex-col',
        isCompact ? 'gap-1 p-3' : isMap ? 'gap-1.5 p-3.5' : 'gap-2.5 p-4',
      )}
    >
      <div className="min-w-0">
        {/* Fixed title band (2 lines) keeps address rows level across the grid. */}
        <div
          className={cn(
            'flex items-start gap-2',
            isCompact ? 'h-5' : 'h-[2.75rem]',
          )}
        >
          <h3
            className={cn(
              'min-w-0 flex-1 font-semibold tracking-tight text-[var(--color-ink)]',
              isCompact
                ? 'truncate text-sm leading-5'
                : 'line-clamp-2 text-base leading-[1.375rem]',
            )}
          >
            <span className="inline">
              {place.name}
              {place.verificationStatus === 'verified' ? (
                <span
                  className="ml-1 inline-flex translate-y-[0.1em] align-baseline text-[var(--color-primary)]"
                  title={t('places:verificationVerified')}
                  aria-label={t('places:verificationVerified')}
                >
                  <BadgeCheck
                    className={cn(isCompact ? 'size-3.5' : 'size-4')}
                    aria-hidden
                  />
                </span>
              ) : null}
            </span>
          </h3>
          {moreMenu}
        </div>
        {!isCompact || location ? (
          isCompact ? (
            <div className="mt-1.5 flex h-5 items-center gap-1.5">
              {location ? (
                <p
                  className={cn(
                    iconLabelStartClass,
                    'min-w-0 flex-1 gap-1 truncate text-sm text-[var(--color-muted)]',
                  )}
                  title={location}
                >
                  <MapPin className="opacity-70" aria-hidden />
                  <span className="truncate">{location}</span>
                </p>
              ) : null}
            </div>
          ) : (
            <div className="mt-1.5 grid h-10 grid-cols-[1rem_minmax(0,1fr)] items-start gap-x-1.5">
              {location ? (
                <>
                  <MapPin
                    className="mt-0.5 size-3.5 shrink-0 text-[var(--color-muted)] opacity-70"
                    aria-hidden
                  />
                  <p
                    className="line-clamp-2 text-sm leading-5 text-[var(--color-muted)]"
                    title={location}
                  >
                    {location}
                  </p>
                </>
              ) : null}
            </div>
          )
        ) : null}
      </div>

      {!isCompact && (showAttribution || showContributions) ? (
        <div className="mt-auto flex items-center justify-between gap-2 border-t border-[var(--color-border)]/60 pt-3">
          {showAttribution && place.createdBy ? (
            place.createdBy.username ? (
              <UserIdentity
                username={place.createdBy.username}
                displayName={place.createdBy.displayName}
                avatarUrl={place.createdBy.avatarUrl}
                subtitle={
                  formatRelativeTime(place.createdAt, i18n.language) ??
                  t('places:createdThisPlace')
                }
                size="md"
                // Nested <a> inside the place Link causes hydration errors.
                asLink={!linkToDetail}
              />
            ) : (
              <div className="flex min-w-0 items-center gap-2.5">
                <UserAvatar
                  name={place.createdBy.displayName}
                  imageUrl={place.createdBy.avatarUrl}
                  size="md"
                />
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold leading-5 text-[var(--color-ink)]">
                    {place.createdBy.displayName}
                  </p>
                  <p className="truncate text-xs leading-4 text-[var(--color-muted)]">
                    {formatRelativeTime(place.createdAt, i18n.language) ??
                      t('places:createdThisPlace')}
                  </p>
                </div>
              </div>
            )
          ) : showContributions ? (
            <span className="inline-flex items-center gap-1 text-xs font-medium text-[var(--color-muted)]">
              <Users className="h-3.5 w-3.5" aria-hidden />
              {t('places:contributionCount', { count: place.contributionCount })}
            </span>
          ) : (
            <span className="min-w-0 flex-1" aria-hidden />
          )}

          {showContributions && showAttribution ? (
            <span className="inline-flex shrink-0 items-center gap-1 text-xs font-medium text-[var(--color-muted)]">
              <Users className="h-3 w-3" aria-hidden />
              {place.contributionCount}
            </span>
          ) : null}
        </div>
      ) : null}

      {footer ? <div className="mt-auto">{footer}</div> : null}
    </div>
  );

  const shellClass = cn(
    'group relative flex flex-col overflow-hidden bg-[var(--color-surface)] transition duration-300',
    'shadow-[var(--shadow-low)] ring-1 ring-[var(--color-border)]/70',
    'hover:-translate-y-0.5 hover:shadow-[var(--shadow-medium)] hover:ring-[var(--color-border-strong)]/80',
    isMap ? 'rounded-[var(--radius-lg)]' : 'rounded-[var(--radius-lg)] sm:rounded-[var(--radius-xl)]',
    className,
  );

  const content = (
    <>
      {media}
      {body}
    </>
  );

  return (
    <>
      {linkToDetail ? (
        <Link href={detailHref} className={shellClass}>
          {content}
        </Link>
      ) : (
        <article className={shellClass}>{content}</article>
      )}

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
        onChanged={(nextSaved) => {
          setSaved(nextSaved);
          onSaveChange?.(nextSaved);
        }}
      />
      <ShareSheet
        open={shareOpen}
        onOpenChange={setShareOpen}
        title={place.name}
        url={shareUrl || buildAbsoluteMapFocusShareUrl(place.id)}
      />
      <PlaceQuickEditDialog
        open={editOpen}
        onOpenChange={setEditOpen}
        placeId={place.id}
        onSaved={(patch) => onUpdated?.(patch)}
      />
      <ReportDialog
        open={reportOpen}
        onOpenChange={setReportOpen}
        targetType="place"
        targetId={place.id}
        onSubmitted={() => pushToast({ tone: 'success', title: t('places:reportSubmitted') })}
      />
      <ConfirmDialog
        open={deleteConfirmOpen}
        onOpenChange={setDeleteConfirmOpen}
        title={t('places:deletePlace')}
        description={t('places:deletePlaceConfirm')}
        confirmLabel={t('common:delete')}
        tone="danger"
        confirming={deleteBusy}
        onConfirm={() => void confirmDelete()}
      />
    </>
  );
}

function ActionIcon({
  children,
  label,
  active,
  pulse,
  onClick,
  onPointerEnter,
  onFocus,
}: {
  children: ReactNode;
  label: string;
  active?: boolean;
  pulse?: boolean;
  onClick: (e: MouseEvent) => void;
  onPointerEnter?: () => void;
  onFocus?: () => void;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onClick}
      onPointerEnter={onPointerEnter}
      onFocus={onFocus}
      className={cn(
        'inline-flex size-7 shrink-0 aspect-square items-center justify-center rounded-full p-0',
        'bg-[var(--color-surface)]/94 text-[var(--color-ink)] shadow-[var(--shadow-low)] backdrop-blur-sm transition',
        'hover:scale-105 hover:bg-[var(--color-surface)]',
        active && 'text-[var(--color-primary)]',
        pulse && 'animate-[place-like_0.32s_ease-out]',
      )}
    >
      {children}
    </button>
  );
}
