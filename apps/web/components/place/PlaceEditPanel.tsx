'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslation } from 'react-i18next';
import {
  PLACE_CATEGORIES,
  isPlaceTypeCompatibleWithCategory,
  placeTypesForCategory,
} from '@hiddengems/categories';
import { AuthField, authInputClassName } from '@/components/auth/auth-field';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Select } from '@/components/ui/select';
import { useToast } from '@/components/ui/toast';
import { getPlaceTypeIcon } from '@/lib/category-icons';
import type { CoordinateVisibility } from '@/lib/coordinate-visibility';
import { archiveOwnPlace, updateOwnPlace } from '@/lib/place-edit';
import type { PlaceDetailData } from '@/lib/place-detail';

const CLEAR_CATEGORY = '__none__';

type PlaceEditPanelProps = {
  place: PlaceDetailData;
  onCancel: () => void;
  onSaved: (next: Partial<PlaceDetailData>) => void;
};

export function PlaceEditPanel({ place, onCancel, onSaved }: PlaceEditPanelProps) {
  const { t } = useTranslation(['places', 'placeTypes', 'common', 'categories', 'auth']);
  const { pushToast } = useToast();
  const router = useRouter();
  const [name, setName] = useState(place.name);
  const [description, setDescription] = useState(place.description ?? '');
  const [locality, setLocality] = useState(place.locality ?? '');
  const [region, setRegion] = useState(place.region ?? '');
  const [countryCode, setCountryCode] = useState(place.countryCode ?? '');
  const [addressLine, setAddressLine] = useState(place.addressLine ?? '');
  const [categorySlug, setCategorySlug] = useState(place.primaryCategorySlug ?? '');
  const [placeType, setPlaceType] = useState(place.placeType ?? '');
  const [coordinateVisibility, setCoordinateVisibility] = useState<CoordinateVisibility>(
    place.coordinateVisibility ?? 'exact',
  );
  const [approximateAreaName, setApproximateAreaName] = useState(
    place.approximateAreaName ?? '',
  );
  const [publicLocationNote, setPublicLocationNote] = useState(
    place.publicLocationNote ?? '',
  );
  const [status, setStatus] = useState<'draft' | 'published'>(
    place.status === 'draft' ? 'draft' : 'published',
  );
  const availablePlaceTypes = placeTypesForCategory(categorySlug || null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [archiveConfirmOpen, setArchiveConfirmOpen] = useState(false);

  async function handleSave() {
    if (saving) return;
    setSaving(true);
    setError(null);
    const result = await updateOwnPlace({
      placeId: place.id,
      name,
      description,
      addressLine,
      locality,
      region,
      countryCode,
      categorySlug: categorySlug || null,
      placeType: placeType || null,
      status,
      coordinates: place.coordinates,
      coordinateVisibility,
      approximateAreaName: approximateAreaName.trim() || null,
      publicLocationNote: publicLocationNote.trim() || null,
    });
    setSaving(false);
    if (!result.ok) {
      setError(t('auth:saveFailed'));
      return;
    }
    onSaved({
      name: name.trim(),
      description: description.trim() || null,
      addressLine: addressLine.trim() || null,
      locality: locality.trim() || null,
      region: region.trim() || null,
      countryCode: countryCode.trim().toUpperCase() || null,
      primaryCategorySlug: categorySlug || null,
      placeType: placeType || null,
      status,
      coordinateVisibility,
      approximateAreaName: approximateAreaName.trim() || null,
      publicLocationNote: publicLocationNote.trim() || null,
    });
    pushToast({ title: t('places:placeUpdated'), tone: 'success' });
    onCancel();
  }

  async function confirmArchive() {
    setSaving(true);
    const result = await archiveOwnPlace(place.id);
    setSaving(false);
    if (!result.ok) {
      setError(t('auth:saveFailed'));
      return;
    }
    setArchiveConfirmOpen(false);
    pushToast({ title: t('places:placeArchived'), tone: 'success' });
    router.push('/');
  }

  return (
    <>
    <section className="rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] p-4 sm:p-5">
      <h2 className="mb-4 text-lg font-semibold text-[var(--color-ink)]">{t('places:editPlace')}</h2>
      <form
        className="space-y-4"
        onSubmit={(event) => {
          event.preventDefault();
          void handleSave();
        }}
      >
        <AuthField label={t('places:name')} htmlFor="edit-place-name">
          <input
            id="edit-place-name"
            className={authInputClassName}
            value={name}
            onChange={(event) => setName(event.target.value)}
            required
            maxLength={120}
          />
        </AuthField>

        <AuthField label={t('places:description')} htmlFor="edit-place-description">
          <textarea
            id="edit-place-description"
            className={`${authInputClassName} min-h-28 py-2`}
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            maxLength={2000}
          />
        </AuthField>

        <AuthField label={t('places:category')} htmlFor="edit-place-category">
          <Select
            id="edit-place-category"
            value={categorySlug || CLEAR_CATEGORY}
            onValueChange={(value) => {
              const next = value === CLEAR_CATEGORY ? '' : value;
              setCategorySlug(next);
              if (
                placeType &&
                next &&
                !isPlaceTypeCompatibleWithCategory(placeType, next)
              ) {
                setPlaceType('');
              }
            }}
            aria-label={t('places:category')}
            options={[
              { value: CLEAR_CATEGORY, label: t('common:clear') },
              ...PLACE_CATEGORIES.map((category) => ({
                value: category.slug,
                label: t(`categories:${category.labelKey}`, { defaultValue: category.slug }),
              })),
            ]}
          />
        </AuthField>

        <AuthField label={t('places:placeType')} htmlFor="edit-place-type">
          <Select
            id="edit-place-type"
            value={placeType || CLEAR_CATEGORY}
            onValueChange={(value) =>
              setPlaceType(value === CLEAR_CATEGORY ? '' : value)
            }
            aria-label={t('places:placeType')}
            options={[
              { value: CLEAR_CATEGORY, label: t('common:clear') },
              ...availablePlaceTypes.map((type) => ({
                value: type.slug,
                label: t(`placeTypes:${type.labelKey}`, { defaultValue: type.slug }),
                icon: getPlaceTypeIcon(type.icon) ?? undefined,
              })),
            ]}
          />
        </AuthField>

        <AuthField
          label={t('places:coordinateVisibility', { defaultValue: 'Map pin visibility' })}
          htmlFor="edit-coordinate-visibility"
        >
          <Select
            id="edit-coordinate-visibility"
            value={coordinateVisibility}
            onValueChange={(value) =>
              setCoordinateVisibility(value as CoordinateVisibility)
            }
            aria-label={t('places:coordinateVisibility', {
              defaultValue: 'Map pin visibility',
            })}
            options={[
              {
                value: 'exact',
                label: t('places:coordinateVisibilityExact', { defaultValue: 'Exact pin' }),
              },
              {
                value: 'approximate',
                label: t('places:coordinateVisibilityApproximate', {
                  defaultValue: 'Approximate area (~100m)',
                }),
              },
              {
                value: 'hidden',
                label: t('places:coordinateVisibilityHidden', {
                  defaultValue: 'Hidden from public map',
                }),
              },
            ]}
          />
        </AuthField>

        {coordinateVisibility !== 'exact' ? (
          <>
            <AuthField
              label={t('places:approximateAreaName', { defaultValue: 'Approximate area name' })}
              htmlFor="edit-approximate-area"
            >
              <input
                id="edit-approximate-area"
                className={authInputClassName}
                value={approximateAreaName}
                onChange={(event) => setApproximateAreaName(event.target.value)}
                maxLength={120}
              />
            </AuthField>
            <AuthField
              label={t('places:publicLocationNote', {
                defaultValue: 'Public access / area note',
              })}
              htmlFor="edit-public-location-note"
            >
              <textarea
                id="edit-public-location-note"
                className={`${authInputClassName} min-h-20 py-2`}
                value={publicLocationNote}
                onChange={(event) => setPublicLocationNote(event.target.value)}
                maxLength={500}
              />
            </AuthField>
          </>
        ) : null}

        <div className="grid gap-4 sm:grid-cols-2">
          <AuthField label={t('places:editLocality')} htmlFor="edit-place-locality">
            <input
              id="edit-place-locality"
              className={authInputClassName}
              value={locality}
              onChange={(event) => setLocality(event.target.value)}
              maxLength={80}
            />
          </AuthField>
          <AuthField label={t('places:editRegion')} htmlFor="edit-place-region">
            <input
              id="edit-place-region"
              className={authInputClassName}
              value={region}
              onChange={(event) => setRegion(event.target.value)}
              maxLength={80}
            />
          </AuthField>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <AuthField label={t('places:address')} htmlFor="edit-place-address">
            <input
              id="edit-place-address"
              className={authInputClassName}
              value={addressLine}
              onChange={(event) => setAddressLine(event.target.value)}
              maxLength={160}
            />
          </AuthField>
          <AuthField label={t('places:editCountryCode')} htmlFor="edit-place-country">
            <input
              id="edit-place-country"
              className={authInputClassName}
              value={countryCode}
              onChange={(event) => setCountryCode(event.target.value.toUpperCase())}
              maxLength={2}
              placeholder="FI"
            />
          </AuthField>
        </div>

        <AuthField label={t('places:editVisibility')} htmlFor="edit-place-status">
          <Select
            id="edit-place-status"
            value={status}
            onValueChange={(value) => setStatus(value as 'draft' | 'published')}
            aria-label={t('places:editVisibility')}
            options={[
              { value: 'published', label: t('places:statusPublished') },
              { value: 'draft', label: t('places:statusDraft') },
            ]}
          />
        </AuthField>

        {error ? (
          <p className="text-sm text-[var(--color-danger)]" role="alert">
            {error}
          </p>
        ) : null}

        <div className="flex flex-wrap gap-2 pt-2">
          <Button type="submit" disabled={saving || name.trim().length < 2}>
            {saving ? t('common:loading') : t('common:save')}
          </Button>
          <Button type="button" variant="outline" disabled={saving} onClick={onCancel}>
            {t('common:cancel')}
          </Button>
          <Button
            type="button"
            variant="ghost"
            disabled={saving}
            className="text-[var(--color-danger)]"
            onClick={() => setArchiveConfirmOpen(true)}
          >
            {t('places:archivePlace')}
          </Button>
        </div>
      </form>
    </section>

    <ConfirmDialog
      open={archiveConfirmOpen}
      onOpenChange={setArchiveConfirmOpen}
      title={t('places:archivePlace')}
      description={t('places:archivePlaceConfirm')}
      confirmLabel={t('places:archivePlace')}
      tone="danger"
      confirming={saving}
      onConfirm={() => void confirmArchive()}
    />
    </>
  );
}
