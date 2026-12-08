'use client';

import { useEffect, useState } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { useTranslation } from 'react-i18next';
import { X } from 'lucide-react';
import {
  PLACE_CATEGORIES,
  isPlaceTypeCompatibleWithCategory,
  placeTypesForCategory,
} from '@hiddengems/categories';
import { AuthField, authInputClassName } from '@/components/auth/auth-field';
import { Button } from '@/components/ui/button';
import { Select } from '@/components/ui/select';
import { useToast } from '@/components/ui/toast';
import { getPlaceTypeIcon } from '@/lib/category-icons';
import {
  loadEditablePlace,
  updateOwnPlace,
  type EditablePlaceFields,
} from '@/lib/place-edit';
import { cn } from '@/lib/utils';

const CLEAR_CATEGORY = '__none__';

export type PlaceQuickEditPatch = {
  name: string;
  locality: string | null;
  region: string | null;
  countryCode: string | null;
  primaryCategorySlug: string | null;
  placeType?: string | null;
};

type PlaceQuickEditDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  placeId: string;
  onSaved?: (patch: PlaceQuickEditPatch) => void;
};

export function PlaceQuickEditDialog({
  open,
  onOpenChange,
  placeId,
  onSaved,
}: PlaceQuickEditDialogProps) {
  const { t } = useTranslation(['places', 'placeTypes', 'common', 'categories', 'auth']);
  const { pushToast } = useToast();

  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fields, setFields] = useState<EditablePlaceFields | null>(null);

  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [locality, setLocality] = useState('');
  const [region, setRegion] = useState('');
  const [countryCode, setCountryCode] = useState('');
  const [addressLine, setAddressLine] = useState('');
  const [categorySlug, setCategorySlug] = useState('');
  const [placeType, setPlaceType] = useState('');
  const [status, setStatus] = useState<'draft' | 'published'>('published');
  const availablePlaceTypes = placeTypesForCategory(categorySlug || null);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    setLoading(true);
    setError(null);
    setFields(null);
    void loadEditablePlace(placeId)
      .then((data) => {
        if (cancelled) return;
        if (!data) {
          setError(t('auth:saveFailed'));
          return;
        }
        setFields(data);
        setName(data.name);
        setDescription(data.description ?? '');
        setLocality(data.locality ?? '');
        setRegion(data.region ?? '');
        setCountryCode(data.countryCode ?? '');
        setAddressLine(data.addressLine ?? '');
        setCategorySlug(data.categorySlug ?? '');
        setPlaceType(data.placeType ?? '');
        setStatus(data.status);
      })
      .catch(() => {
        if (!cancelled) setError(t('auth:saveFailed'));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [open, placeId, t]);

  async function handleSave() {
    if (saving || !fields || name.trim().length < 2) return;
    setSaving(true);
    setError(null);
    const result = await updateOwnPlace({
      placeId: fields.id,
      name,
      description,
      addressLine,
      locality,
      region,
      countryCode,
      categorySlug: categorySlug || null,
      placeType: placeType || null,
      status,
    });
    setSaving(false);
    if (!result.ok) {
      setError(t('auth:saveFailed'));
      return;
    }
    const patch: PlaceQuickEditPatch = {
      name: name.trim(),
      locality: locality.trim() || null,
      region: region.trim() || null,
      countryCode: countryCode.trim().toUpperCase() || null,
      primaryCategorySlug: categorySlug || null,
      placeType: placeType || null,
    };
    onSaved?.(patch);
    pushToast({ title: t('places:placeUpdated'), tone: 'success' });
    onOpenChange(false);
  }

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-[90] bg-[var(--color-overlay)]" />
        <Dialog.Content
          className={cn(
            'fixed top-1/2 left-1/2 z-[91] flex max-h-[min(92dvh,40rem)] w-[min(100%-1.5rem,32rem)] -translate-x-1/2 -translate-y-1/2 flex-col',
            'rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)]',
            'shadow-[var(--shadow-medium)] focus:outline-none',
          )}
          onClick={(e) => e.stopPropagation()}
          onPointerDown={(e) => e.stopPropagation()}
        >
          <div className="flex shrink-0 items-start justify-between gap-3 border-b border-[var(--color-border)] px-5 py-4 sm:px-6">
            <Dialog.Title className="text-base font-semibold text-[var(--color-ink)]">
              {t('places:editPlace')}
            </Dialog.Title>
            <Dialog.Description className="sr-only">
              {t('places:editPlace')}
            </Dialog.Description>
            <Dialog.Close asChild>
              <Button
                variant="ghost"
                size="icon"
                aria-label={t('common:close')}
                className="h-9 w-9 min-h-9 shrink-0"
                disabled={saving}
              >
                <X className="h-4 w-4" />
              </Button>
            </Dialog.Close>
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4 sm:px-6">
            {loading ? (
              <p className="py-8 text-center text-sm text-[var(--color-muted)]">
                {t('common:loading')}
              </p>
            ) : (
              <form
                id="place-quick-edit-form"
                className="space-y-4"
                onSubmit={(event) => {
                  event.preventDefault();
                  void handleSave();
                }}
              >
                <AuthField label={t('places:name')} htmlFor="quick-edit-name">
                  <input
                    id="quick-edit-name"
                    className={authInputClassName}
                    value={name}
                    onChange={(event) => setName(event.target.value)}
                    required
                    maxLength={120}
                    disabled={saving}
                  />
                </AuthField>

                <AuthField label={t('places:description')} htmlFor="quick-edit-description">
                  <textarea
                    id="quick-edit-description"
                    className={`${authInputClassName} min-h-24 py-2`}
                    value={description}
                    onChange={(event) => setDescription(event.target.value)}
                    maxLength={2000}
                    disabled={saving}
                  />
                </AuthField>

                <AuthField label={t('places:category')} htmlFor="quick-edit-category">
                  <Select
                    id="quick-edit-category"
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
                    disabled={saving}
                    aria-label={t('places:category')}
                    options={[
                      { value: CLEAR_CATEGORY, label: t('common:clear') },
                      ...PLACE_CATEGORIES.map((category) => ({
                        value: category.slug,
                        label: t(`categories:${category.labelKey}`, {
                          defaultValue: category.slug,
                        }),
                      })),
                    ]}
                  />
                </AuthField>

                <AuthField label={t('places:placeType')} htmlFor="quick-edit-place-type">
                  <Select
                    id="quick-edit-place-type"
                    value={placeType || CLEAR_CATEGORY}
                    onValueChange={(value) =>
                      setPlaceType(value === CLEAR_CATEGORY ? '' : value)
                    }
                    disabled={saving}
                    aria-label={t('places:placeType')}
                    options={[
                      { value: CLEAR_CATEGORY, label: t('common:clear') },
                      ...availablePlaceTypes.map((type) => ({
                        value: type.slug,
                        label: t(`placeTypes:${type.labelKey}`, {
                          defaultValue: type.slug,
                        }),
                        icon: getPlaceTypeIcon(type.icon) ?? undefined,
                      })),
                    ]}
                  />
                </AuthField>

                <div className="grid gap-4 sm:grid-cols-2">
                  <AuthField label={t('places:editLocality')} htmlFor="quick-edit-locality">
                    <input
                      id="quick-edit-locality"
                      className={authInputClassName}
                      value={locality}
                      onChange={(event) => setLocality(event.target.value)}
                      maxLength={80}
                      disabled={saving}
                    />
                  </AuthField>
                  <AuthField label={t('places:editRegion')} htmlFor="quick-edit-region">
                    <input
                      id="quick-edit-region"
                      className={authInputClassName}
                      value={region}
                      onChange={(event) => setRegion(event.target.value)}
                      maxLength={80}
                      disabled={saving}
                    />
                  </AuthField>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <AuthField label={t('places:address')} htmlFor="quick-edit-address">
                    <input
                      id="quick-edit-address"
                      className={authInputClassName}
                      value={addressLine}
                      onChange={(event) => setAddressLine(event.target.value)}
                      maxLength={160}
                      disabled={saving}
                    />
                  </AuthField>
                  <AuthField label={t('places:editCountryCode')} htmlFor="quick-edit-country">
                    <input
                      id="quick-edit-country"
                      className={authInputClassName}
                      value={countryCode}
                      onChange={(event) => setCountryCode(event.target.value.toUpperCase())}
                      maxLength={2}
                      placeholder="FI"
                      disabled={saving}
                    />
                  </AuthField>
                </div>

                <AuthField label={t('places:editVisibility')} htmlFor="quick-edit-status">
                  <Select
                    id="quick-edit-status"
                    value={status}
                    onValueChange={(value) => setStatus(value as 'draft' | 'published')}
                    disabled={saving}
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
              </form>
            )}
          </div>

          <div className="flex shrink-0 flex-col-reverse gap-2 border-t border-[var(--color-border)] px-5 py-4 sm:flex-row sm:justify-end sm:px-6">
            <Button
              type="button"
              variant="outline"
              className="w-full sm:w-auto"
              disabled={saving}
              onClick={() => onOpenChange(false)}
            >
              {t('common:cancel')}
            </Button>
            <Button
              type="submit"
              form="place-quick-edit-form"
              className="w-full sm:w-auto"
              disabled={saving || loading || name.trim().length < 2}
            >
              {saving ? t('common:loading') : t('common:save')}
            </Button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
