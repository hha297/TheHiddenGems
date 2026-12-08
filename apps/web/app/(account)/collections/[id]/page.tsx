'use client';

import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type DragEvent,
} from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { useTranslation } from 'react-i18next';
import {
  ArrowLeft,
  Bookmark,
  BookmarkCheck,
  Eye,
  EyeOff,
  GripVertical,
  Map as MapIcon,
  MapPin,
  Pencil,
  Share2,
  Trash2,
} from 'lucide-react';
import { AccountShell } from '@/components/account/AccountShell';
import { AuthRequiredDialog } from '@/components/auth/AuthRequiredDialog';
import { authInputClassName } from '@/components/auth/auth-field';
import { CollectionTripPanel } from '@/components/collections/CollectionTripPanel';
import { CollectionStyleEditor } from '@/components/place/CollectionStyleEditor';
import { type PlaceCardData } from '@/components/place/PlaceCard';
import {
  persistAuthReturn,
  useAuth,
} from '@/components/providers/AuthProvider';
import { FollowButton } from '@/components/social/FollowButton';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { iconLabelClass } from '@/components/ui/icon-label';
import { useToast } from '@/components/ui/toast';
import { UserAvatar } from '@/components/ui/user-avatar';
import { track } from '@/lib/analytics';
import {
  resolveCollectionColor,
  resolveCollectionForeground,
  resolveCollectionIcon,
  type CollectionColorKey,
  type CollectionIconKey,
} from '@/lib/collection-style';
import {
  buildCollectionMapHref,
  type CollectionVisibility,
  reorderCollectionPlaces,
  toggleSavedCollection,
} from '@/lib/collections';
import { isFollowingUser } from '@/lib/social/follows';
import {
  deleteCollection,
  listPlacesInCollection,
  removePlaceFromCollection,
  updateCollectionMeta,
  type AccountCollection,
} from '@/lib/account';
import { buildAuthHref } from '@/lib/auth/redirect';
import {
  assertImageFile,
  commitPendingUploads,
  destroyCloudinaryAssets,
  registerPendingUploads,
  uploadImageFile,
} from '@/lib/cloudinary-upload';
import { extractCloudinaryPublicId } from '@/lib/cloudinary-public-id';
import { formatPlaceLocationLine } from '@/lib/format-place-location';
import { cn } from '@/lib/utils';

type CollectionState = AccountCollection & {
  isOwner: boolean;
  ownerId: string;
  savedByMe?: boolean;
  ownerUsername?: string | null;
  ownerDisplayName?: string | null;
  ownerAvatarUrl?: string | null;
};

/** Owner UI only exposes private/public (unlisted remains in the data model). */
const VISIBILITY_OPTIONS: Array<'private' | 'public'> = ['private', 'public'];

function visibilityLabelKey(visibility: CollectionVisibility) {
  if (visibility === 'public') return 'collectionVisibilityPublic' as const;
  if (visibility === 'unlisted') return 'collectionVisibilityUnlisted' as const;
  return 'collectionVisibilityPrivate' as const;
}

export default function CollectionDetailPage() {
  const { t, i18n } = useTranslation(['auth', 'common', 'places']);
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const { pushToast } = useToast();
  const { isAuthenticated, user } = useAuth();
  const collectionId = params.id;

  const [collection, setCollection] = useState<CollectionState | null>(null);
  const [places, setPlaces] = useState<PlaceCardData[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [visibility, setVisibility] = useState<CollectionVisibility>('private');
  const [iconKey, setIconKey] = useState<CollectionIconKey>('bookmark');
  const [colorKey, setColorKey] = useState<CollectionColorKey>('forest');
  const [coverImageUrl, setCoverImageUrl] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [removingId, setRemovingId] = useState<string | null>(null);
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [savingCollection, setSavingCollection] = useState(false);
  const [authGateOpen, setAuthGateOpen] = useState(false);
  const [pendingCoverFile, setPendingCoverFile] = useState<File | null>(null);
  const [coverRemoved, setCoverRemoved] = useState(false);
  const coverPreviewRef = useRef<string | null>(null);
  const [reordering, setReordering] = useState(false);
  const [dragPlaceId, setDragPlaceId] = useState<string | null>(null);
  const [visibilitySaving, setVisibilitySaving] = useState(false);
  const [followingOwner, setFollowingOwner] = useState(false);
  const placesRef = useRef(places);
  const dragSnapshotRef = useRef<PlaceCardData[] | null>(null);
  const didDropRef = useRef(false);
  const dragPlaceIdRef = useRef<string | null>(null);
  const listRef = useRef<HTMLUListElement | null>(null);
  const itemRefs = useRef(new Map<string, HTMLLIElement>());
  const flipFromRef = useRef<Map<string, number> | null>(null);
  const dragPreviewRef = useRef<HTMLElement | null>(null);
  placesRef.current = places;
  dragPlaceIdRef.current = dragPlaceId;

  useLayoutEffect(() => {
    const from = flipFromRef.current;
    if (!from || !dragPlaceId) return;
    flipFromRef.current = null;
    const ease = 'transform 220ms cubic-bezier(0.25, 0.8, 0.25, 1)';
    itemRefs.current.forEach((el, id) => {
      if (id === dragPlaceId) return;
      const prevTop = from.get(id);
      if (prevTop == null) return;
      const nextTop = el.getBoundingClientRect().top;
      const dy = prevTop - nextTop;
      if (Math.abs(dy) < 1) return;
      el.style.transition = 'none';
      el.style.transform = `translateY(${dy}px)`;
      void el.offsetHeight;
      el.style.transition = ease;
      el.style.transform = '';
      const clear = (event: TransitionEvent) => {
        if (event.propertyName !== 'transform') return;
        el.style.transition = '';
        el.style.transform = '';
        el.removeEventListener('transitionend', clear);
      };
      el.addEventListener('transitionend', clear);
    });
  }, [places, dragPlaceId]);

  function cleanupDragPreview() {
    dragPreviewRef.current?.remove();
    dragPreviewRef.current = null;
  }

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const { getCollectionById } = await import('@/lib/collections');
      const [full, placeCards] = await Promise.all([
        getCollectionById(collectionId),
        listPlacesInCollection(collectionId),
      ]);
      if (!full) {
        setCollection(null);
        setPlaces([]);
        setError(t('auth:collectionNotFound'));
        return;
      }
      const col: CollectionState = {
        id: full.id,
        name: full.name,
        description: full.description,
        isDefault: full.isDefault,
        isPublic: full.isPublic,
        visibility: full.visibility,
        iconKey: full.iconKey,
        colorKey: full.colorKey,
        coverImageUrl: full.coverImageUrl,
        placeCount: full.placeCount,
        isOwner: full.isOwner,
        ownerId: full.ownerId,
        savedByMe: full.savedByMe,
        ownerUsername: full.ownerUsername,
        ownerDisplayName: full.ownerDisplayName,
        ownerAvatarUrl: full.ownerAvatarUrl,
      };
      setCollection(col);
      setName(col.name);
      setDescription(col.description ?? '');
      setVisibility(col.visibility);
      setIconKey(col.iconKey);
      setColorKey(col.colorKey);
      setCoverImageUrl(col.coverImageUrl);
      setPlaces(placeCards);
      track('collection_opened', { collection_id: full.id, source: 'detail' });
      if (!full.isOwner && full.ownerId) {
        void isFollowingUser(full.ownerId).then(setFollowingOwner).catch(() => setFollowingOwner(false));
      } else {
        setFollowingOwner(false);
      }
    } catch {
      setError(t('auth:loadFailed'));
    } finally {
      setLoading(false);
    }
  }, [collectionId, t]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    return () => {
      if (coverPreviewRef.current?.startsWith('blob:')) {
        URL.revokeObjectURL(coverPreviewRef.current);
      }
    };
  }, []);

  function revokeCoverPreview() {
    if (coverPreviewRef.current?.startsWith('blob:')) {
      URL.revokeObjectURL(coverPreviewRef.current);
    }
    coverPreviewRef.current = null;
  }

  function resetCoverDraft(from: string | null | undefined) {
    revokeCoverPreview();
    setPendingCoverFile(null);
    setCoverRemoved(false);
    setCoverImageUrl(from ?? null);
  }

  function cancelEditing() {
    if (!collection) return;
    setName(collection.name);
    setDescription(collection.description ?? '');
    setVisibility(collection.visibility);
    setIconKey(collection.iconKey);
    setColorKey(collection.colorKey);
    resetCoverDraft(collection.coverImageUrl);
    setEditing(false);
  }

  async function handleSaveMeta() {
    if (!collection || !collection.isOwner || collection.isDefault || saving || !user) return;
    setSaving(true);
    const previousCoverId = extractCloudinaryPublicId(collection.coverImageUrl);
    const uploadedPublicIds: string[] = [];
    try {
      let nextCoverUrl = coverRemoved ? null : collection.coverImageUrl;
      if (pendingCoverFile) {
        const uploaded = await uploadImageFile(
          pendingCoverFile,
          `hiddengems/${user.id}/collections`,
        );
        uploadedPublicIds.push(uploaded.publicId);
        await registerPendingUploads(uploadedPublicIds);
        nextCoverUrl = uploaded.secureUrl;
      } else if (!coverRemoved && coverImageUrl?.startsWith('blob:')) {
        nextCoverUrl = collection.coverImageUrl;
      } else if (!coverRemoved) {
        nextCoverUrl = coverImageUrl;
      }

      await updateCollectionMeta(collection.id, {
        name,
        description,
        visibility,
        iconKey,
        colorKey,
        coverImageUrl: nextCoverUrl,
      });

      await commitPendingUploads(uploadedPublicIds);

      if ((pendingCoverFile || coverRemoved) && previousCoverId) {
        void destroyCloudinaryAssets([previousCoverId], { requireUnreferenced: true });
      }

      revokeCoverPreview();
      setPendingCoverFile(null);
      setCoverRemoved(false);
      setEditing(false);
      pushToast({ tone: 'success', title: t('places:collectionUpdated') });
      await load();
    } catch {
      await destroyCloudinaryAssets(uploadedPublicIds, { requireUnreferenced: true });
      pushToast({ tone: 'error', title: t('auth:saveFailed') });
    } finally {
      setSaving(false);
    }
  }

  async function confirmDelete() {
    if (!collection || !collection.isOwner || collection.isDefault || deleting) return;
    setDeleting(true);
    try {
      await deleteCollection(collection.id);
      setDeleteConfirmOpen(false);
      pushToast({ tone: 'success', title: t('places:collectionDeleted') });
      router.push('/profile?tab=collections');
    } catch {
      pushToast({ tone: 'error', title: t('auth:saveFailed') });
    } finally {
      setDeleting(false);
    }
  }

  async function handleRemovePlace(placeId: string) {
    if (!collection || !collection.isOwner || removingId) return;
    setRemovingId(placeId);
    const previous = places;
    setPlaces((prev) => prev.filter((p) => p.id !== placeId));
    try {
      await removePlaceFromCollection(collection.id, placeId);
      setCollection((col) =>
        col ? { ...col, placeCount: Math.max(0, col.placeCount - 1) } : col,
      );
    } catch {
      setPlaces(previous);
      pushToast({ tone: 'error', title: t('places:saveFailed') });
    } finally {
      setRemovingId(null);
    }
  }

  async function commitPlaceOrder(next: PlaceCardData[]) {
    if (!collection?.isOwner) return;
    const snapshot = dragSnapshotRef.current ?? placesRef.current;
    const sameOrder =
      snapshot.length === next.length &&
      snapshot.every((place, index) => place.id === next[index]?.id);
    if (sameOrder) return;
    setPlaces(next);
    setReordering(true);
    try {
      await reorderCollectionPlaces(
        collection.id,
        next.map((place) => place.id),
      );
    } catch {
      setPlaces(snapshot);
      pushToast({ tone: 'error', title: t('places:saveFailed') });
    } finally {
      setReordering(false);
    }
  }

  function moveDraggedToIndex(toIndex: number) {
    const dragId = dragPlaceIdRef.current;
    if (!dragId) return;
    const prev = placesRef.current;
    const from = prev.findIndex((place) => place.id === dragId);
    if (from < 0 || from === toIndex) return;

    const tops = new Map<string, number>();
    itemRefs.current.forEach((el, id) => {
      tops.set(id, el.getBoundingClientRect().top);
    });
    flipFromRef.current = tops;

    const next = [...prev];
    const [item] = next.splice(from, 1);
    if (!item) return;
    next.splice(toIndex, 0, item);
    setPlaces(next);
  }

  function handleDragStart(placeId: string, event: DragEvent) {
    if (!collection?.isOwner || reordering) return;
    dragSnapshotRef.current = placesRef.current;
    didDropRef.current = false;
    dragPlaceIdRef.current = placeId;
    setDragPlaceId(placeId);
    event.dataTransfer.effectAllowed = 'move';
    event.dataTransfer.setData('text/plain', placeId);

    // Full-row drag preview (not just the grip handle).
    const row = (event.currentTarget as HTMLElement).closest('li');
    if (row) {
      cleanupDragPreview();
      const rect = row.getBoundingClientRect();
      const clone = row.cloneNode(true) as HTMLElement;
      clone.removeAttribute('data-place-id');
      clone.classList.remove('opacity-35');
      const styles = getComputedStyle(document.documentElement);
      const surface =
        styles.getPropertyValue('--color-surface').trim() || '#ffffff';
      const surfaceSoft =
        styles.getPropertyValue('--color-surface-soft').trim() || '#e9eae1';
      const border =
        styles.getPropertyValue('--color-border-strong').trim() || '#b9bfb2';
      const primary = styles.getPropertyValue('--color-primary').trim() || '#174c3c';
      const focusRing =
        styles.getPropertyValue('--color-focus-ring').trim() ||
        'rgba(23, 76, 60, 0.28)';
      const radius = styles.getPropertyValue('--radius-md').trim() || '12px';
      const shadowHigh =
        styles.getPropertyValue('--shadow-high').trim() ||
        '0 12px 32px rgba(36, 40, 32, 0.16)';
      const shadowMed =
        styles.getPropertyValue('--shadow-medium').trim() ||
        '0 4px 12px rgba(36, 40, 32, 0.1)';
      clone.style.cssText = [
        'position:fixed',
        'top:-1000px',
        'left:0',
        `width:${rect.width}px`,
        'margin:0',
        'z-index:9999',
        'pointer-events:none',
        `background:linear-gradient(180deg, ${surface} 0%, ${surfaceSoft} 100%)`,
        `border:1px solid ${border}`,
        `border-radius:${radius}`,
        'overflow:hidden',
        `box-shadow:${shadowMed}, ${shadowHigh}, 0 0 0 3px ${focusRing}`,
        `outline:1px solid ${primary}`,
        'outline-offset:0',
        'opacity:1',
        'transform:rotate(1.25deg) scale(1.02)',
      ].join(';');
      document.body.appendChild(clone);
      dragPreviewRef.current = clone;
      const grabX = Math.min(Math.max(event.clientX - rect.left, 16), rect.width - 16);
      const grabY = Math.min(Math.max(event.clientY - rect.top, 12), rect.height - 12);
      try {
        event.dataTransfer.setDragImage(clone, grabX, grabY);
      } catch {
        cleanupDragPreview();
      }
    }
  }

  function handleListDragOver(event: DragEvent) {
    event.preventDefault();
    event.dataTransfer.dropEffect = 'move';
    const dragId = dragPlaceIdRef.current;
    if (!dragId || !listRef.current) return;

    const rows = Array.from(
      listRef.current.querySelectorAll<HTMLElement>('[data-place-id]'),
    );
    if (rows.length === 0) return;

    const from = placesRef.current.findIndex((place) => place.id === dragId);
    if (from < 0) return;

    const y = event.clientY;
    let toIndex = from;
    for (let i = 0; i < rows.length; i += 1) {
      const rect = rows[i]!.getBoundingClientRect();
      if (y < rect.top || y > rect.bottom) continue;
      if (i === from) break;
      const ratio = (y - rect.top) / Math.max(rect.height, 1);
      if (i > from && ratio >= 0.55) toIndex = i;
      if (i < from && ratio <= 0.45) toIndex = i;
      break;
    }
    if (y < rows[0]!.getBoundingClientRect().top) toIndex = 0;
    if (y > rows[rows.length - 1]!.getBoundingClientRect().bottom) {
      toIndex = rows.length - 1;
    }

    moveDraggedToIndex(toIndex);
  }

  function handleDrop(event: DragEvent) {
    event.preventDefault();
    didDropRef.current = true;
    cleanupDragPreview();
    const next = placesRef.current;
    setDragPlaceId(null);
    void commitPlaceOrder(next);
  }

  function handleDragEnd() {
    cleanupDragPreview();
    if (!didDropRef.current && dragSnapshotRef.current) {
      setPlaces(dragSnapshotRef.current);
    }
    setDragPlaceId(null);
    dragPlaceIdRef.current = null;
    dragSnapshotRef.current = null;
    didDropRef.current = false;
    flipFromRef.current = null;
  }

  async function handleVisibilityChange(next: CollectionVisibility) {
    if (!collection?.isOwner || collection.isDefault || visibilitySaving) return;
    if (next === visibility) return;
    const previous = visibility;
    setVisibility(next);
    setCollection((col) =>
      col ? { ...col, visibility: next, isPublic: next === 'public' } : col,
    );
    setVisibilitySaving(true);
    try {
      await updateCollectionMeta(collection.id, { visibility: next });
      pushToast({ tone: 'success', title: t('places:visibilityUpdated') });
    } catch {
      setVisibility(previous);
      setCollection((col) =>
        col ? { ...col, visibility: previous, isPublic: previous === 'public' } : col,
      );
      pushToast({ tone: 'error', title: t('auth:saveFailed') });
    } finally {
      setVisibilitySaving(false);
    }
  }

  async function handleShare() {
    if (!collection) return;
    const url =
      typeof window !== 'undefined'
        ? `${window.location.origin}/collections/${collection.id}`
        : `/collections/${collection.id}`;
    try {
      if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
        await navigator.share({ title: collection.name, url });
        track('collection_shared', { collection_id: collection.id, method: 'native' });
        return;
      }
      await navigator.clipboard.writeText(url);
      track('collection_shared', { collection_id: collection.id, method: 'clipboard' });
      pushToast({ tone: 'success', title: t('places:linkCopied') });
    } catch {
      try {
        await navigator.clipboard.writeText(url);
        track('collection_shared', { collection_id: collection.id, method: 'clipboard' });
        pushToast({ tone: 'success', title: t('places:linkCopied') });
      } catch {
        pushToast({ tone: 'error', title: t('places:actionFailed') });
      }
    }
  }

  async function handleToggleSave() {
    if (!collection || collection.isOwner) return;
    if (!isAuthenticated) {
      setAuthGateOpen(true);
      return;
    }
    if (collection.visibility !== 'public') return;
    setSavingCollection(true);
    const previous = Boolean(collection.savedByMe);
    setCollection((col) => (col ? { ...col, savedByMe: !previous } : col));
    try {
      const next = await toggleSavedCollection(collection.id, previous);
      setCollection((col) => (col ? { ...col, savedByMe: next } : col));
      track(next ? 'collection_saved' : 'collection_unsaved', { collection_id: collection.id });
      pushToast({
        tone: 'success',
        title: next ? t('places:collectionSaved') : t('places:collectionUnsaved'),
      });
    } catch {
      setCollection((col) => (col ? { ...col, savedByMe: previous } : col));
      pushToast({ tone: 'error', title: t('places:saveFailed') });
    } finally {
      setSavingCollection(false);
    }
  }

  function handleCoverSelect(file: File | null) {
    if (!file || !user || !collection?.isOwner) return;
    try {
      assertImageFile(file);
    } catch {
      pushToast({ tone: 'error', title: t('places:actionFailed') });
      return;
    }
    revokeCoverPreview();
    const preview = URL.createObjectURL(file);
    coverPreviewRef.current = preview;
    setPendingCoverFile(file);
    setCoverRemoved(false);
    setCoverImageUrl(preview);
  }

  const title = collection
    ? collection.isDefault
      ? t('places:defaultCollection')
      : collection.name
    : t('auth:myCollections');

  const coverFallback = places.find((place) => place.coverMediaUrl)?.coverMediaUrl ?? null;
  const heroImage = coverImageUrl || coverFallback;
  const mapboxToken = process.env.NEXT_PUBLIC_MAPBOX_ACCESS_TOKEN ?? '';

  return (
    <AccountShell
      title={title}
      wide
      leading={
        <Link
          href={collection?.isOwner ? '/profile?tab=collections' : '/collections'}
          className={`${iconLabelClass} text-sm font-semibold text-[var(--color-primary)] hover:underline`}
        >
          <ArrowLeft />
          <span>
            {collection?.isOwner
              ? t('auth:backToCollections')
              : t('places:collectionsDiscoverTitle')}
          </span>
        </Link>
      }
    >
      {loading ? (
        <p className="text-sm text-[var(--color-muted)]">{t('common:loading')}</p>
      ) : error && !collection ? (
        <p className="text-sm text-[var(--color-danger)]" role="alert">
          {error}
        </p>
      ) : collection ? (
        <div className="overflow-hidden rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)]">
          <div className="relative aspect-[21/9] min-h-[10rem] bg-[var(--color-surface-muted)]">
            {heroImage ? (
              heroImage.startsWith('blob:') ? (
                // Local deferred-upload preview — next/image does not accept blob: URLs.
                // eslint-disable-next-line @next/next/no-img-element
                <img src={heroImage} alt="" className="absolute inset-0 h-full w-full object-cover" />
              ) : (
                <Image
                  src={heroImage}
                  alt=""
                  fill
                  className="object-cover"
                  sizes="(max-width: 768px) 100vw, 960px"
                  unoptimized
                />
              )
            ) : (
              <div
                className="absolute inset-0 flex items-center justify-center"
                style={{
                  backgroundColor: resolveCollectionColor(collection.colorKey),
                  color: resolveCollectionForeground(collection.colorKey),
                }}
              >
                {(() => {
                  const Icon = resolveCollectionIcon(collection.iconKey);
                  return <Icon className="h-12 w-12 opacity-90" strokeWidth={1.75} />;
                })()}
              </div>
            )}
          </div>

          <div className="space-y-5 border-b border-[var(--color-border)] p-5 sm:p-6">
            {editing && collection.isOwner && !collection.isDefault ? (
              <div className="space-y-4">
                <CollectionStyleEditor
                  value={{ name, iconKey, colorKey }}
                  onChange={(next) => {
                    setName(next.name);
                    setIconKey(next.iconKey);
                    setColorKey(next.colorKey);
                  }}
                  namePlaceholder={t('places:collectionName')}
                />
                <div className="space-y-1.5">
                  <label
                    htmlFor="collection-description"
                    className="text-xs font-semibold text-[var(--color-ink)]"
                  >
                    {t('places:collectionDescriptionPlaceholder')}
                  </label>
                  <textarea
                    id="collection-description"
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    className={`${authInputClassName} min-h-[5rem] resize-y`}
                    maxLength={500}
                  />
                </div>
                <div className="flex flex-wrap items-center gap-3">
                  <label className="inline-flex cursor-pointer items-center gap-2 text-sm text-[var(--color-ink)]">
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp,image/gif"
                      className="sr-only"
                      disabled={saving}
                      onChange={(e) => {
                        handleCoverSelect(e.target.files?.[0] ?? null);
                        e.target.value = '';
                      }}
                    />
                    <span className="rounded-[var(--radius-sm)] border border-[var(--color-border)] px-3 py-1.5">
                      {t('places:collectionCoverUpload')}
                    </span>
                  </label>
                  {coverImageUrl ? (
                    <button
                      type="button"
                      className="cursor-pointer text-sm text-[var(--color-muted)] underline"
                      disabled={saving}
                      onClick={() => {
                        revokeCoverPreview();
                        setPendingCoverFile(null);
                        setCoverRemoved(true);
                        setCoverImageUrl(null);
                      }}
                    >
                      {t('places:collectionCoverRemove')}
                    </button>
                  ) : null}
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button
                    type="button"
                    size="sm"
                    disabled={!name.trim() || saving}
                    onClick={() => void handleSaveMeta()}
                  >
                    {saving ? t('common:loading') : t('common:save')}
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    disabled={saving}
                    onClick={cancelEditing}
                  >
                    {t('common:cancel')}
                  </Button>
                </div>
              </div>
            ) : (
              <>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0 space-y-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-2xl font-semibold text-[var(--color-ink)]">{title}</h2>
                      {!collection.isOwner || collection.isDefault ? (
                        <span className="inline-flex items-center gap-1 rounded-full border border-[var(--color-border)] px-2 py-0.5 text-xs text-[var(--color-muted)]">
                          {collection.visibility === 'private' ? (
                            <EyeOff className="h-3.5 w-3.5" />
                          ) : (
                            <Eye className="h-3.5 w-3.5" />
                          )}
                          {t(`places:${visibilityLabelKey(collection.visibility)}`)}
                        </span>
                      ) : null}
                    </div>
                    {collection.description ? (
                      <p className="max-w-2xl text-sm leading-relaxed text-[var(--color-body)]">
                        {collection.description}
                      </p>
                    ) : null}
                    <p className="text-xs text-[var(--color-muted)]">
                      {t('auth:placesCount', { count: collection.placeCount })}
                    </p>
                    {!collection.isOwner && (collection.ownerDisplayName || collection.ownerUsername) ? (
                      <div className="flex flex-wrap items-center gap-3 pt-1">
                        <Link
                          href={
                            collection.ownerUsername
                              ? `/users/${collection.ownerUsername}`
                              : '#'
                          }
                          className="inline-flex min-w-0 items-center gap-2 text-sm text-[var(--color-ink)] hover:underline"
                        >
                          <UserAvatar
                            name={
                              collection.ownerDisplayName ||
                              collection.ownerUsername ||
                              t('common:profile')
                            }
                            imageUrl={collection.ownerAvatarUrl}
                            size="sm"
                          />
                          <span className="truncate">
                            {collection.ownerUsername
                              ? `@${collection.ownerUsername}`
                              : collection.ownerDisplayName}
                          </span>
                        </Link>
                        <FollowButton
                          userId={collection.ownerId}
                          initialFollowing={followingOwner}
                          compact
                          onChange={(next) => {
                            setFollowingOwner(next);
                            if (next) {
                              track('collection_creator_followed', {
                                collection_id: collection.id,
                                creator_id: collection.ownerId,
                              });
                            }
                          }}
                        />
                        {collection.ownerUsername ? (
                          <Link
                            href={`/users/${collection.ownerUsername}?tab=collections`}
                            className="text-xs font-medium text-[var(--color-primary)] hover:underline"
                          >
                            {t('places:collectionsViewCreatorCollections')}
                          </Link>
                        ) : null}
                      </div>
                    ) : null}
                  </div>
                </div>

                {collection.isOwner && !collection.isDefault ? (
                  <div className="space-y-2">
                    <p className="text-xs font-semibold tracking-wide text-[var(--color-muted)] uppercase">
                      {t('places:collectionVisibility')}
                    </p>
                    <div
                      className="inline-flex gap-1 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-canvas)] p-1"
                      role="group"
                      aria-label={t('places:collectionVisibility')}
                    >
                      {VISIBILITY_OPTIONS.map((option) => {
                        const active =
                          option === 'public'
                            ? visibility === 'public'
                            : visibility !== 'public';
                        return (
                          <button
                            key={option}
                            type="button"
                            disabled={visibilitySaving}
                            onClick={() => void handleVisibilityChange(option)}
                            className={cn(
                              'inline-flex cursor-pointer items-center gap-1.5 rounded-[var(--radius-sm)] px-3 py-1.5 text-sm transition',
                              active
                                ? 'bg-[var(--color-primary)] text-[var(--color-on-primary)]'
                                : 'text-[var(--color-muted)] hover:bg-[var(--color-surface-soft)] hover:text-[var(--color-ink)]',
                            )}
                          >
                            {option === 'private' ? (
                              <EyeOff className="h-3.5 w-3.5" />
                            ) : (
                              <Eye className="h-3.5 w-3.5" />
                            )}
                            {t(`places:${visibilityLabelKey(option)}`)}
                          </button>
                        );
                      })}
                    </div>
                    <p className="text-xs text-[var(--color-muted)]">
                      {t(
                        `places:${visibilityLabelKey(
                          visibility === 'public' ? 'public' : 'private',
                        )}Hint`,
                      )}
                    </p>
                  </div>
                ) : null}

                <div className="flex flex-wrap gap-2">
                  <Button
                    type="button"
                    size="sm"
                    variant="secondary"
                    className={iconLabelClass}
                    onClick={() => {
                      track('collection_map_opened', { collection_id: collection.id });
                      router.push(buildCollectionMapHref(collection.id));
                    }}
                  >
                    <MapIcon />
                    <span>{t('places:openCollectionOnMap')}</span>
                  </Button>
                  {(collection.visibility === 'public' ||
                    collection.visibility === 'unlisted' ||
                    collection.isOwner) && (
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      className={iconLabelClass}
                      onClick={() => void handleShare()}
                    >
                      <Share2 />
                      <span>{t('places:shareCollection')}</span>
                    </Button>
                  )}
                  {!collection.isOwner && collection.visibility === 'public' ? (
                    <Button
                      type="button"
                      size="sm"
                      variant="secondary"
                      className={iconLabelClass}
                      disabled={savingCollection}
                      onClick={() => void handleToggleSave()}
                    >
                      {collection.savedByMe ? <BookmarkCheck /> : <Bookmark />}
                      <span>
                        {collection.savedByMe
                          ? t('places:unsaveCollection')
                          : t('places:saveCollection')}
                      </span>
                    </Button>
                  ) : null}
                  {collection.isOwner && !collection.isDefault ? (
                    <>
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        className={iconLabelClass}
                        onClick={() => setEditing(true)}
                      >
                        <Pencil />
                        <span>{t('common:edit')}</span>
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="danger"
                        className={iconLabelClass}
                        onClick={() => setDeleteConfirmOpen(true)}
                      >
                        <Trash2 />
                        <span>{t('common:delete')}</span>
                      </Button>
                    </>
                  ) : null}
                </div>
              </>
            )}
          </div>

          <div className="border-b border-[var(--color-border)] p-5 sm:p-6">
            <CollectionTripPanel
              collectionId={collection.id}
              collectionTitle={title}
              places={places.map((place) => ({ id: place.id, name: place.name }))}
              isOwner={collection.isOwner}
              mapboxToken={mapboxToken}
              onOrderApplied={(placeIds) => {
                const byId = new Map(places.map((place) => [place.id, place]));
                const next = placeIds
                  .map((id) => byId.get(id))
                  .filter(Boolean) as PlaceCardData[];
                if (next.length === places.length) setPlaces(next);
              }}
            />
          </div>

          <section className="space-y-3 p-5 sm:p-6">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h3 className="text-sm font-semibold text-[var(--color-ink)]">
                {t('places:collectionPlacesHeading')}
              </h3>
              {collection.isOwner && places.length > 1 ? (
                <p className="text-xs text-[var(--color-muted)]">{t('places:dragToReorder')}</p>
              ) : null}
            </div>

            {places.length === 0 ? (
              <div className="rounded-[var(--radius-sm)] border border-dashed border-[var(--color-border)] px-4 py-8 text-center text-sm text-[var(--color-muted)]">
                <p>{t('auth:collectionEmpty')}</p>
                {collection.isOwner ? (
                  <p className="mt-2">{t('places:collectionEmptyOwnerHint')}</p>
                ) : null}
              </div>
            ) : (
              <ul
                ref={listRef}
                className={cn(
                  'overflow-hidden rounded-[var(--radius-md)] border border-[var(--color-border)]',
                  dragPlaceId && 'select-none',
                )}
                onDragOver={handleListDragOver}
                onDrop={handleDrop}
              >
                {places.map((place, index) => {
                  const isDragging = dragPlaceId === place.id;
                  const location = formatPlaceLocationLine(place, i18n.language);
                  return (
                    <li
                      key={place.id}
                      data-place-id={place.id}
                      ref={(node) => {
                        if (node) itemRefs.current.set(place.id, node);
                        else itemRefs.current.delete(place.id);
                      }}
                      className={cn(
                        'group relative border-[var(--color-border)] will-change-transform',
                        index > 0 && 'border-t',
                        isDragging
                          ? 'bg-[var(--color-surface-muted)]/50'
                          : 'bg-[var(--color-surface)]',
                      )}
                    >
                      <div
                        className={cn(
                          'flex items-stretch gap-0',
                          // Keep row height as empty slot; hide content so it doesn't stack under the preview.
                          isDragging && 'invisible pointer-events-none',
                        )}
                      >
                        {collection.isOwner ? (
                          <button
                            type="button"
                            draggable={!reordering}
                            onDragStart={(event) => handleDragStart(place.id, event)}
                            onDragEnd={handleDragEnd}
                            className={cn(
                              'flex w-9 shrink-0 cursor-grab items-center justify-center border-r border-[var(--color-border)] text-[var(--color-muted)] transition hover:bg-[var(--color-surface-soft)] hover:text-[var(--color-ink)] active:cursor-grabbing',
                              isDragging && 'cursor-grabbing text-[var(--color-ink)]',
                            )}
                            aria-label={t('places:dragToReorder')}
                            title={t('places:dragToReorder')}
                          >
                            <GripVertical className="h-4 w-4" />
                          </button>
                        ) : null}

                        <Link
                          href={`/places/${place.slug || place.id}`}
                          className="flex min-w-0 flex-1 items-center gap-3 px-3 py-3 transition hover:bg-[var(--color-surface-soft)]"
                          draggable={false}
                          onClick={(event) => {
                            if (dragPlaceId) event.preventDefault();
                            else {
                              track('collection_place_opened', {
                                collection_id: collection.id,
                                place_id: place.id,
                              });
                            }
                          }}
                        >
                          <span className="relative h-14 w-14 shrink-0 overflow-hidden rounded-[var(--radius-sm)] bg-[var(--color-canvas)]">
                            {place.coverMediaUrl ? (
                              <Image
                                src={place.coverMediaUrl}
                                alt=""
                                fill
                                className="object-cover"
                                sizes="56px"
                                unoptimized
                              />
                            ) : (
                              <span className="flex h-full w-full items-center justify-center text-[var(--color-muted)]">
                                <MapPin className="h-4 w-4" />
                              </span>
                            )}
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-sm font-semibold text-[var(--color-ink)]">
                              {place.name}
                            </span>
                            {location ? (
                              <span className="mt-0.5 flex items-center gap-1 truncate text-xs text-[var(--color-muted)]">
                                <MapPin className="h-3 w-3 shrink-0" />
                                {location}
                              </span>
                            ) : null}
                          </span>
                        </Link>

                        {collection.isOwner ? (
                          <button
                            type="button"
                            disabled={removingId === place.id}
                            className="flex w-10 shrink-0 cursor-pointer items-center justify-center border-l border-[var(--color-border)] text-[var(--color-muted)] transition hover:bg-[var(--color-danger)]/10 hover:text-[var(--color-danger)] disabled:opacity-50"
                            aria-label={t('places:removeFromCollection')}
                            title={t('places:removeFromCollection')}
                            onClick={() => void handleRemovePlace(place.id)}
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        ) : null}
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        </div>
      ) : null}

      <ConfirmDialog
        open={deleteConfirmOpen}
        onOpenChange={setDeleteConfirmOpen}
        title={t('common:delete')}
        description={t('auth:deleteCollectionConfirm')}
        confirmLabel={t('common:delete')}
        tone="danger"
        confirming={deleting}
        onConfirm={() => void confirmDelete()}
      />

      <AuthRequiredDialog
        open={authGateOpen}
        onOpenChange={setAuthGateOpen}
        title={t('auth:signInToContinueTitle')}
        description={t('places:signInToSaveCollection')}
        onSignIn={() => {
          const path = `/collections/${collectionId}`;
          persistAuthReturn({ path });
          router.push(buildAuthHref('/sign-in', { next: path }));
        }}
        onCreateAccount={() => {
          const path = `/collections/${collectionId}`;
          persistAuthReturn({ path });
          router.push(buildAuthHref('/sign-up', { next: path }));
        }}
      />
    </AccountShell>
  );
}
