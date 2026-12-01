'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { useTranslation } from 'react-i18next';
import { ArrowLeft, Trash2 } from 'lucide-react';
import { AccountShell } from '@/components/account/AccountShell';
import { CollectionStyleEditor } from '@/components/place/CollectionStyleEditor';
import { PlaceCard, type PlaceCardData } from '@/components/place/PlaceCard';
import { authInputClassName } from '@/components/auth/auth-field';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { iconLabelClass } from '@/components/ui/icon-label';
import { useToast } from '@/components/ui/toast';
import {
  resolveCollectionColor,
  resolveCollectionForeground,
  resolveCollectionIcon,
  type CollectionColorKey,
  type CollectionIconKey,
} from '@/lib/collection-style';
import {
  deleteCollection,
  getCollectionForUser,
  listPlacesInCollection,
  removePlaceFromCollection,
  updateCollectionMeta,
  type AccountCollection,
} from '@/lib/account';

export default function CollectionDetailPage() {
  const { t } = useTranslation(['auth', 'common', 'places']);
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const { pushToast } = useToast();
  const collectionId = params.id;

  const [collection, setCollection] = useState<
    (AccountCollection & { isOwner: boolean }) | null
  >(null);
  const [places, setPlaces] = useState<PlaceCardData[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [isPublic, setIsPublic] = useState(false);
  const [iconKey, setIconKey] = useState<CollectionIconKey>('bookmark');
  const [colorKey, setColorKey] = useState<CollectionColorKey>('forest');
  const [saving, setSaving] = useState(false);
  const [removingId, setRemovingId] = useState<string | null>(null);
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const col = await getCollectionForUser(collectionId);
      if (!col) {
        setCollection(null);
        setPlaces([]);
        setError(t('auth:collectionNotFound'));
        return;
      }
      setCollection(col);
      setName(col.name);
      setDescription(col.description ?? '');
      setIsPublic(col.isPublic);
      setIconKey(col.iconKey);
      setColorKey(col.colorKey);
      setPlaces(await listPlacesInCollection(collectionId));
    } catch {
      setError(t('auth:loadFailed'));
    } finally {
      setLoading(false);
    }
  }, [collectionId, t]);

  useEffect(() => {
    void load();
  }, [load]);

  async function handleSaveMeta() {
    if (!collection || !collection.isOwner || collection.isDefault || saving) return;
    setSaving(true);
    try {
      await updateCollectionMeta(collection.id, {
        name,
        description,
        isPublic,
        iconKey,
        colorKey,
      });
      setEditing(false);
      pushToast({ tone: 'success', title: t('places:collectionUpdated') });
      await load();
    } catch {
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

  const title = collection
    ? collection.isDefault
      ? t('places:defaultCollection')
      : collection.name
    : t('auth:myCollections');

  return (
    <AccountShell title={title} wide>
      <div className="mb-6">
        <Link
          href="/profile?tab=collections"
          className={`${iconLabelClass} text-sm font-semibold text-[var(--color-primary)] hover:underline`}
        >
          <ArrowLeft />
          <span>{t('auth:backToCollections')}</span>
        </Link>
      </div>

      {loading ? (
        <p className="text-sm text-[var(--color-muted)]">{t('common:loading')}</p>
      ) : error && !collection ? (
        <p className="text-sm text-[var(--color-danger)]" role="alert">
          {error}
        </p>
      ) : collection ? (
        <div className="space-y-8">
          <header className="space-y-4 border-b border-[var(--color-border)] pb-6">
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
                    maxLength={280}
                  />
                </div>
                <label className="flex items-center gap-2 text-sm text-[var(--color-ink)]">
                  <input
                    type="checkbox"
                    checked={isPublic}
                    onChange={(e) => setIsPublic(e.target.checked)}
                    className="h-4 w-4 rounded border-[var(--color-border)]"
                  />
                  {t('places:collectionPublic')}
                </label>
                <div className="flex flex-wrap gap-2">
                  <Button type="button" size="sm" disabled={!name.trim() || saving} onClick={() => void handleSaveMeta()}>
                    {saving ? t('common:loading') : t('common:save')}
                  </Button>
                  <Button type="button" size="sm" variant="ghost" onClick={() => setEditing(false)}>
                    {t('common:cancel')}
                  </Button>
                </div>
              </div>
            ) : (
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="flex min-w-0 items-start gap-3">
                  <span
                    className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-[0.6rem]"
                    style={{
                      backgroundColor: resolveCollectionColor(collection.colorKey),
                      color: resolveCollectionForeground(collection.colorKey),
                    }}
                    aria-hidden
                  >
                    {(() => {
                      const Icon = resolveCollectionIcon(collection.iconKey);
                      return <Icon className="h-4 w-4" strokeWidth={2.25} />;
                    })()}
                  </span>
                  <div className="min-w-0">
                    <h2 className="text-xl font-semibold text-[var(--color-ink)]">{title}</h2>
                    {collection.description ? (
                      <p className="mt-1 max-w-2xl text-sm text-[var(--color-muted)]">
                        {collection.description}
                      </p>
                    ) : null}
                    <p className="mt-2 text-xs text-[var(--color-muted)]">
                      {t('auth:placesCount', { count: collection.placeCount })}
                      {collection.isPublic ? ` · ${t('places:collectionPublic')}` : null}
                    </p>
                  </div>
                </div>
                {collection.isOwner ? (
                  <div className="flex flex-wrap gap-2">
                    {!collection.isDefault ? (
                      <>
                        <Button type="button" size="sm" variant="secondary" onClick={() => setEditing(true)}>
                          {t('common:edit')}
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          className={iconLabelClass}
                          onClick={() => setDeleteConfirmOpen(true)}
                        >
                          <Trash2 />
                          <span>{t('common:delete')}</span>
                        </Button>
                      </>
                    ) : null}
                  </div>
                ) : null}
              </div>
            )}
          </header>

          {places.length === 0 ? (
            <div className="space-y-3 text-sm text-[var(--color-muted)]">
              <p>{t('auth:collectionEmpty')}</p>
              <Link href="/" className="font-semibold text-[var(--color-primary)] hover:underline">
                {t('auth:backToMap')}
              </Link>
            </div>
          ) : (
            <ul className="grid gap-4 sm:grid-cols-2">
              {places.map((place) => (
                <li key={place.id} className="space-y-2">
                  <PlaceCard
                    place={place}
                    variant="compact"
                    onSaveChange={(saved) => {
                      if (!saved) {
                        setPlaces((prev) => prev.filter((item) => item.id !== place.id));
                        setCollection((col) =>
                          col ? { ...col, placeCount: Math.max(0, col.placeCount - 1) } : col,
                        );
                      }
                    }}
                  />
                  {collection.isOwner ? (
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      disabled={removingId === place.id}
                      className={iconLabelClass}
                      onClick={() => void handleRemovePlace(place.id)}
                    >
                      <Trash2 />
                      <span>{t('places:removeFromCollection')}</span>
                    </Button>
                  ) : null}
                </li>
              ))}
            </ul>
          )}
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
    </AccountShell>
  );
}
