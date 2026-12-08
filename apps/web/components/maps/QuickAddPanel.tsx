'use client';

import { useEffect, useId, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ChevronDown, ImagePlus, MapPin, X } from 'lucide-react';
import {
  PLACE_CATEGORIES,
  getCategoryBySlug,
  isPlaceTypeCompatibleWithCategory,
  placeTypesForCategory,
  type PlaceCategorySlug,
  type PlaceTypeSlug,
} from '@hiddengems/categories';
import type { TemporaryMapPin } from '@hiddengems/types';
import { Button } from '@/components/ui/button';
import { BottomSheet } from '@/components/ui/bottom-sheet';
import { iconLabelStartClass } from '@/components/ui/icon-label';
import { Select } from '@/components/ui/select';
import { CategoryMarkerIcon } from '@/components/maps/CategoryMarkerIcon';
import { getPlaceTypeIcon } from '@/lib/category-icons';
import { assertImageFile } from '@/lib/cloudinary-upload';
import { focusFirstInvalidField } from '@/lib/focus-invalid-field';
import { cn } from '@/lib/utils';

export type QuickAddDraft = {
  name: string;
  categorySlug: PlaceCategorySlug | '';
  placeType: PlaceTypeSlug | '';
  description: string;
  story: string;
  tip: string;
};

export type QuickAddPhoto = {
  id: string;
  file: File;
  previewUrl: string;
};

type QuickAddPanelProps = {
  open: boolean;
  pin: TemporaryMapPin | null;
  draft: QuickAddDraft;
  photos: QuickAddPhoto[];
  geocodePending?: boolean;
  saving?: boolean;
  error?: string | null;
  onDraftChange: (draft: QuickAddDraft) => void;
  onPhotosChange: (photos: QuickAddPhoto[]) => void;
  onClose: () => void;
  onPublish: () => void;
  onSaveDraft: () => void;
};

const MAX_PHOTOS = 6;
const MOBILE_STEPS = 2;

export function QuickAddPanel({
  open,
  pin,
  draft,
  photos,
  geocodePending,
  saving = false,
  error = null,
  onDraftChange,
  onPhotosChange,
  onClose,
  onPublish,
  onSaveDraft,
}: QuickAddPanelProps) {
  const { t } = useTranslation(['places', 'placeTypes', 'categories', 'forms', 'common', 'map']);
  const titleId = useId();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [nameError, setNameError] = useState<string | null>(null);
  const [categoryError, setCategoryError] = useState<string | null>(null);
  const [placeTypeError, setPlaceTypeError] = useState<string | null>(null);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [categorySheetOpen, setCategorySheetOpen] = useState(false);
  /** Mobile wizard only — desktop always shows the full form. */
  const [mobileStep, setMobileStep] = useState<1 | 2>(1);

  useEffect(() => {
    if (!open) {
      setNameError(null);
      setCategoryError(null);
      setPlaceTypeError(null);
      setPhotoError(null);
      setCategorySheetOpen(false);
      setMobileStep(1);
    }
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !saving) onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, saving, onClose]);

  if (!open || !pin) return null;

  const selectedCategory = draft.categorySlug
    ? getCategoryBySlug(draft.categorySlug)
    : undefined;
  const availablePlaceTypes = placeTypesForCategory(draft.categorySlug || null);
  const resolvedLocation =
    pin.address?.trim() ||
    [pin.featureName, pin.locality, pin.region, pin.countryCode].filter(Boolean).join(', ');
  const locationLine = resolvedLocation
    ? resolvedLocation
    : geocodePending
      ? t('common:loading')
      : t('places:unnamedArea');

  function validateStep1() {
    let ok = true;
    if (!draft.categorySlug) {
      setCategoryError(t('forms:selectCategory'));
      ok = false;
    } else setCategoryError(null);
    if (!draft.placeType) {
      setPlaceTypeError(t('forms:selectPlaceType'));
      ok = false;
    } else if (
      draft.categorySlug &&
      !isPlaceTypeCompatibleWithCategory(draft.placeType, draft.categorySlug)
    ) {
      setPlaceTypeError(t('forms:selectPlaceType'));
      ok = false;
    } else setPlaceTypeError(null);
    if (!ok) {
      focusFirstInvalidField(['quick-add-category', 'quick-add-place-type']);
    }
    return ok;
  }

  function validate() {
    let ok = true;
    let firstId: string | null = null;
    if (draft.name.trim().length < 2) {
      setNameError(t('forms:nameTooShort'));
      firstId ??= 'quick-add-name';
      ok = false;
    } else setNameError(null);
    if (!draft.categorySlug) {
      setCategoryError(t('forms:selectCategory'));
      firstId ??= 'quick-add-category';
      ok = false;
    } else setCategoryError(null);
    if (!draft.placeType) {
      setPlaceTypeError(t('forms:selectPlaceType'));
      firstId ??= 'quick-add-place-type';
      ok = false;
    } else if (
      draft.categorySlug &&
      !isPlaceTypeCompatibleWithCategory(draft.placeType, draft.categorySlug)
    ) {
      setPlaceTypeError(t('forms:selectPlaceType'));
      firstId ??= 'quick-add-place-type';
      ok = false;
    } else setPlaceTypeError(null);
    if (!ok) {
      if (firstId === 'quick-add-category' || firstId === 'quick-add-place-type') {
        setMobileStep(1);
      }
      focusFirstInvalidField([firstId]);
    }
    return ok;
  }

  function addFiles(fileList: FileList | null) {
    if (!fileList?.length) return;
    setPhotoError(null);
    const remaining = MAX_PHOTOS - photos.length;
    if (remaining <= 0) {
      setPhotoError(t('places:photosLimit', { count: MAX_PHOTOS }));
      return;
    }

    const next: QuickAddPhoto[] = [...photos];
    for (const file of Array.from(fileList).slice(0, remaining)) {
      try {
        assertImageFile(file);
      } catch (err) {
        const code = err instanceof Error ? err.message : '';
        setPhotoError(
          code === 'too_large' ? t('places:photoTooLarge') : t('places:photoUnsupported'),
        );
        continue;
      }
      next.push({
        id: `${file.name}-${file.size}-${file.lastModified}-${Math.random().toString(36).slice(2, 7)}`,
        file,
        previewUrl: URL.createObjectURL(file),
      });
    }
    onPhotosChange(next);
  }

  function removePhoto(id: string) {
    const target = photos.find((photo) => photo.id === id);
    if (target) URL.revokeObjectURL(target.previewUrl);
    onPhotosChange(photos.filter((photo) => photo.id !== id));
  }

  const mobileSubtitle =
    mobileStep === 1 ? t('places:quickAddStepPhotos') : t('places:quickAddStepDetails');

  return (
    <div className="absolute inset-0 z-[55] flex min-h-0 items-center justify-center p-3 pb-[max(1rem,env(safe-area-inset-bottom))] pt-[max(1rem,env(safe-area-inset-top))] sm:p-6">
      <button
        type="button"
        aria-label={t('common:close')}
        className="absolute inset-0 cursor-pointer bg-[var(--color-overlay)]"
        disabled={saving}
        onClick={() => {
          if (!saving) onClose();
        }}
      />

      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className={cn(
          'relative z-[1] flex max-h-[min(92dvh,52rem)] w-full max-w-[min(96vw,72rem)] flex-col overflow-hidden',
          'rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)] shadow-[var(--shadow-medium)]',
        )}
      >
        <div className="relative z-10 flex shrink-0 items-start justify-between gap-3 border-b border-[var(--color-border)] bg-[var(--color-surface)] px-4 py-3.5 sm:px-5">
          <div className="min-w-0">
            <h2 id={titleId} className="text-lg font-semibold text-[var(--color-ink)] sm:text-xl">
              {t('places:quickAddTitle')}
            </h2>
            <p className="mt-0.5 text-sm text-[var(--color-muted)] sm:hidden">
              {t('places:quickAddStepIndicator', {
                current: mobileStep,
                total: MOBILE_STEPS,
              })}
              {' · '}
              {mobileSubtitle}
            </p>
            <p className="mt-0.5 hidden text-sm text-[var(--color-muted)] sm:block">
              {t('places:quickAddSubtitle')}
            </p>
          </div>
          <Button
            variant="ghost"
            size="icon"
            aria-label={t('common:close')}
            disabled={saving}
            onClick={onClose}
          >
            <X className="h-4 w-4" />
          </Button>
        </div>

        <div className="grid min-h-0 flex-1 overflow-hidden lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)]">
          {/* Step 1 on mobile / left column on desktop — photos + category */}
          <section
            className={cn(
              'flex min-h-0 flex-col overflow-hidden border-b border-[var(--color-border)] lg:border-r lg:border-b-0',
              mobileStep !== 1 && 'max-sm:hidden',
            )}
          >
            <div className="min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain px-4 py-4 sm:px-5">
              <div>
                <div className="mb-2 flex items-center justify-between gap-2">
                  <span className="text-sm font-semibold text-[var(--color-ink)]">
                    {t('places:photos')}
                  </span>
                  <span className="text-xs text-[var(--color-muted)]">
                    {photos.length}/{MAX_PHOTOS}
                  </span>
                </div>

                {photos.length === 0 ? (
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => fileInputRef.current?.click()}
                    className="flex min-h-[9rem] w-full cursor-pointer flex-col items-center justify-center gap-2 rounded-[var(--radius-md)] border border-dashed border-[var(--color-border-strong)] bg-[var(--color-canvas)] px-4 py-6 text-[var(--color-body)] transition hover:border-[var(--color-primary)] hover:text-[var(--color-primary)] disabled:opacity-60 lg:min-h-[12rem]"
                  >
                    <ImagePlus className="h-7 w-7" aria-hidden />
                    <span className="text-sm font-semibold">{t('places:addPhotos')}</span>
                    <span className="max-w-[16rem] text-center text-xs text-[var(--color-muted)]">
                      {t('places:photosHint')}
                    </span>
                  </button>
                ) : (
                  <div className="grid grid-cols-2 gap-2">
                    {photos.map((photo, index) => (
                      <div
                        key={photo.id}
                        className={cn(
                          'relative overflow-hidden rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-canvas)]',
                          index === 0 ? 'col-span-2 aspect-[16/10]' : 'aspect-[4/3]',
                        )}
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={photo.previewUrl}
                          alt=""
                          className="h-full w-full object-cover"
                        />
                        <button
                          type="button"
                          aria-label={t('places:removePhoto')}
                          disabled={saving}
                          onClick={() => removePhoto(photo.id)}
                          className="absolute top-1.5 right-1.5 inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-full bg-[var(--color-surface-dark)]/70 text-white transition hover:bg-[var(--color-surface-dark)]"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ))}
                    {photos.length < MAX_PHOTOS ? (
                      <button
                        type="button"
                        disabled={saving}
                        onClick={() => fileInputRef.current?.click()}
                        className="flex aspect-[4/3] cursor-pointer flex-col items-center justify-center gap-1.5 rounded-[var(--radius-md)] border border-dashed border-[var(--color-border-strong)] bg-[var(--color-canvas)] text-[var(--color-body)] transition hover:border-[var(--color-primary)] hover:text-[var(--color-primary)] disabled:opacity-60"
                      >
                        <ImagePlus className="h-5 w-5" aria-hidden />
                        <span className="text-xs font-semibold">{t('places:addPhotos')}</span>
                      </button>
                    ) : null}
                  </div>
                )}

                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/gif"
                  multiple
                  className="hidden"
                  onChange={(event) => {
                    addFiles(event.target.files);
                    event.target.value = '';
                  }}
                />
                {photoError ? (
                  <p className="mt-2 text-xs text-[var(--color-danger)]">{photoError}</p>
                ) : photos.length > 0 ? (
                  <p className="mt-2 text-xs text-[var(--color-muted)]">{t('places:photosHint')}</p>
                ) : null}
              </div>

              <div>
                <span className="mb-1.5 block text-sm font-semibold text-[var(--color-ink)]">
                  {t('places:category')}
                </span>

                <div
                  id="quick-add-category"
                  tabIndex={-1}
                  className="outline-none"
                  data-invalid={categoryError ? 'true' : undefined}
                >
                  <button
                    type="button"
                    disabled={saving}
                    aria-haspopup="dialog"
                    aria-expanded={categorySheetOpen}
                    aria-invalid={Boolean(categoryError)}
                    onClick={() => setCategorySheetOpen(true)}
                    className={cn(
                      iconLabelStartClass,
                      'flex h-11 w-full cursor-pointer items-center gap-2.5 rounded-[var(--radius-sm)] border px-3 text-left text-sm font-semibold transition disabled:opacity-60 sm:hidden',
                      'focus:border-[var(--color-primary)] focus:shadow-[var(--focus-ring)] focus:outline-none',
                      categoryError
                        ? 'border-[var(--color-danger)]'
                        : 'border-[var(--color-border)] bg-[var(--color-surface)]',
                      selectedCategory ? 'text-[var(--color-ink)]' : 'text-[var(--color-muted)]',
                    )}
                  >
                    {selectedCategory ? (
                      <CategoryMarkerIcon slug={selectedCategory.slug} size={20} selected />
                    ) : null}
                    <span className="min-w-0 flex-1 truncate">
                      {selectedCategory
                        ? t(`categories:${selectedCategory.labelKey}`)
                        : t('forms:selectCategory')}
                    </span>
                    <ChevronDown className="h-4 w-4 shrink-0 opacity-70" aria-hidden />
                  </button>

                  <BottomSheet
                    open={categorySheetOpen}
                    onOpenChange={setCategorySheetOpen}
                    title={t('places:category')}
                    closeLabel={t('common:close')}
                  >
                    <ul className="space-y-1.5 pb-2">
                      {PLACE_CATEGORIES.map((category) => {
                        const active = draft.categorySlug === category.slug;
                        return (
                          <li key={category.slug}>
                            <button
                              type="button"
                              disabled={saving}
                              onClick={() => {
                                const nextType =
                                  draft.placeType &&
                                  isPlaceTypeCompatibleWithCategory(
                                    draft.placeType,
                                    category.slug,
                                  )
                                    ? draft.placeType
                                    : '';
                                onDraftChange({
                                  ...draft,
                                  categorySlug: category.slug,
                                  placeType: nextType,
                                });
                                setCategoryError(null);
                                setPlaceTypeError(null);
                                setCategorySheetOpen(false);
                              }}
                              className={cn(
                                iconLabelStartClass,
                                'flex h-12 w-full cursor-pointer items-center gap-3 rounded-[var(--radius-md)] border px-3 text-left text-sm font-semibold transition disabled:opacity-60',
                                active
                                  ? 'border-[var(--color-primary)] bg-[var(--color-primary-soft)] text-[var(--color-primary)]'
                                  : 'border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-body)] hover:border-[var(--color-border-strong)] hover:bg-[var(--color-surface-soft)]',
                              )}
                            >
                              <CategoryMarkerIcon
                                slug={category.slug}
                                size={24}
                                selected={active}
                              />
                              <span className="min-w-0 flex-1 truncate">
                                {t(`categories:${category.labelKey}`)}
                              </span>
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                  </BottomSheet>

                  <div className="hidden grid-cols-2 gap-2 rounded-[var(--radius-sm)] p-0.5 sm:grid sm:grid-cols-3">
                    {PLACE_CATEGORIES.map((category) => {
                      const active = draft.categorySlug === category.slug;
                      return (
                        <button
                          key={category.slug}
                          type="button"
                          disabled={saving}
                          onClick={() => {
                            const nextType =
                              draft.placeType &&
                              isPlaceTypeCompatibleWithCategory(draft.placeType, category.slug)
                                ? draft.placeType
                                : '';
                            onDraftChange({
                              ...draft,
                              categorySlug: category.slug,
                              placeType: nextType,
                            });
                            setCategoryError(null);
                            setPlaceTypeError(null);
                          }}
                          className={cn(
                            iconLabelStartClass,
                            'h-10 cursor-pointer gap-2 rounded-[var(--radius-sm)] border px-2.5 text-left text-xs font-semibold transition disabled:opacity-60',
                            active
                              ? 'border-[var(--color-primary)] bg-[var(--color-primary-soft)] text-[var(--color-primary)]'
                              : 'border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-body)] hover:border-[var(--color-border-strong)]',
                            categoryError && !active && 'border-[var(--color-danger)]/50',
                          )}
                        >
                          <CategoryMarkerIcon
                            slug={category.slug}
                            size={20}
                            selected={active}
                            variant="disc"
                          />
                          <span className="truncate">
                            {t(`categories:${category.labelKey}`)}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
                {categoryError ? (
                  <span className="mt-1 block text-xs text-[var(--color-danger)]">
                    {categoryError}
                  </span>
                ) : null}

                <div className="mt-3">
                  <label
                    htmlFor="quick-add-place-type"
                    className="mb-1.5 block text-xs font-semibold tracking-wide text-[var(--color-muted)] uppercase"
                  >
                    {t('places:placeType')}
                  </label>
                  <Select
                    id="quick-add-place-type"
                    disabled={saving || !draft.categorySlug}
                    aria-invalid={Boolean(placeTypeError)}
                    aria-label={t('places:placeType')}
                    value={draft.placeType}
                    placeholder={
                      draft.categorySlug
                        ? t('forms:selectPlaceType')
                        : t('forms:selectCategoryFirst')
                    }
                    onValueChange={(value) => {
                      onDraftChange({
                        ...draft,
                        placeType: (value || '') as PlaceTypeSlug | '',
                      });
                      setPlaceTypeError(null);
                    }}
                    options={availablePlaceTypes.map((type) => ({
                      value: type.slug,
                      label: t(`placeTypes:${type.labelKey}`),
                      icon: getPlaceTypeIcon(type.icon) ?? undefined,
                    }))}
                    triggerClassName={cn(
                      'font-semibold',
                      placeTypeError && 'border-[var(--color-danger)]',
                    )}
                  />
                  {placeTypeError ? (
                    <span className="mt-1 block text-xs text-[var(--color-danger)]">
                      {placeTypeError}
                    </span>
                  ) : null}
                </div>
              </div>
            </div>
          </section>

          {/* Step 2 on mobile / right column on desktop — location + details */}
          <section
            className={cn(
              'flex min-h-0 flex-col overflow-hidden',
              mobileStep !== 2 && 'max-sm:hidden',
            )}
          >
            <div className="min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain px-4 py-4 sm:px-5">
              <div className="flex gap-3 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-canvas)] p-3">
                <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-primary)]">
                  <MapPin className="h-4 w-4" aria-hidden />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-semibold tracking-wide text-[var(--color-muted)]">
                    {t('places:selectedLocation')}
                  </p>
                  <p
                    className={cn(
                      'mt-1 text-sm leading-snug',
                      resolvedLocation ? 'text-[var(--color-ink)]' : 'text-[var(--color-muted)]',
                    )}
                  >
                    {locationLine}
                  </p>
                  <p className="mt-1.5 text-xs text-[var(--color-muted)]">
                    {pin.coordinates.latitude.toFixed(5)}, {pin.coordinates.longitude.toFixed(5)}
                  </p>
                </div>
              </div>

              <label className="block">
                <span className="mb-1.5 block text-sm font-semibold text-[var(--color-ink)]">
                  {t('places:name')}
                </span>
                <input
                  id="quick-add-name"
                  value={draft.name}
                  onChange={(event) => onDraftChange({ ...draft, name: event.target.value })}
                  placeholder={t('places:namePlaceholder')}
                  disabled={saving}
                  aria-invalid={Boolean(nameError)}
                  className="h-11 w-full rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 text-sm focus:border-[var(--color-primary)] focus:shadow-[var(--focus-ring)] focus:outline-none disabled:opacity-60 aria-[invalid=true]:border-[var(--color-danger)]"
                />
                {nameError ? (
                  <span className="mt-1 block text-xs text-[var(--color-danger)]">{nameError}</span>
                ) : null}
              </label>

              <label className="block">
                <span className="mb-1.5 block text-sm font-semibold text-[var(--color-ink)]">
                  {t('places:story')}
                </span>
                <textarea
                  value={draft.story}
                  onChange={(event) => onDraftChange({ ...draft, story: event.target.value })}
                  placeholder={t('places:storyPlaceholder')}
                  rows={6}
                  disabled={saving}
                  className="min-h-[9rem] w-full rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-sm leading-relaxed focus:border-[var(--color-primary)] focus:shadow-[var(--focus-ring)] focus:outline-none disabled:opacity-60"
                />
              </label>

              <label className="block">
                <span className="mb-1.5 block text-sm font-semibold text-[var(--color-ink)]">
                  {t('places:tip')}
                </span>
                <input
                  value={draft.tip}
                  onChange={(event) => onDraftChange({ ...draft, tip: event.target.value })}
                  placeholder={t('places:tipPlaceholder')}
                  disabled={saving}
                  className="h-11 w-full rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 text-sm focus:border-[var(--color-primary)] focus:shadow-[var(--focus-ring)] focus:outline-none disabled:opacity-60"
                />
              </label>

              <label className="block">
                <span className="mb-1.5 block text-sm font-semibold text-[var(--color-ink)]">
                  {t('places:description')}
                </span>
                <textarea
                  value={draft.description}
                  onChange={(event) =>
                    onDraftChange({ ...draft, description: event.target.value })
                  }
                  placeholder={t('places:descriptionPlaceholder')}
                  rows={5}
                  disabled={saving}
                  className="min-h-[7.5rem] w-full rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-sm focus:border-[var(--color-primary)] focus:shadow-[var(--focus-ring)] focus:outline-none disabled:opacity-60"
                />
              </label>

              {error ? <p className="text-sm text-[var(--color-danger)]">{error}</p> : null}
            </div>
          </section>
        </div>

        {/* Mobile step footer */}
        <div className="relative z-10 flex shrink-0 flex-col gap-2 border-t border-[var(--color-border)] bg-[var(--color-surface)] px-4 py-3 sm:hidden">
          {mobileStep === 1 ? (
            <Button
              className="w-full"
              disabled={saving}
              onClick={() => {
                if (validateStep1()) setMobileStep(2);
              }}
            >
              {t('common:continue')}
            </Button>
          ) : (
            <>
              <div className="flex gap-2">
                <Button
                  variant="outline"
                  className="flex-1"
                  disabled={saving}
                  onClick={() => setMobileStep(1)}
                >
                  {t('common:previous')}
                </Button>
                <Button
                  className="flex-1"
                  disabled={saving}
                  onClick={() => {
                    if (validate()) onPublish();
                  }}
                >
                  {saving ? t('common:loading') : t('places:publish')}
                </Button>
              </div>
              <Button
                variant="ghost"
                className="w-full"
                disabled={saving}
                onClick={() => {
                  if (validate()) onSaveDraft();
                }}
              >
                {t('places:saveDraft')}
              </Button>
            </>
          )}
        </div>

        {/* Desktop footer */}
        <div className="relative z-10 hidden shrink-0 gap-2 border-t border-[var(--color-border)] bg-[var(--color-surface)] px-5 py-3 sm:flex">
          <Button
            variant="outline"
            className="flex-1"
            disabled={saving}
            onClick={() => {
              if (validate()) onSaveDraft();
            }}
          >
            {t('places:saveDraft')}
          </Button>
          <Button
            className="flex-1"
            disabled={saving}
            onClick={() => {
              if (validate()) onPublish();
            }}
          >
            {saving ? t('common:loading') : t('places:publish')}
          </Button>
        </div>
      </div>
    </div>
  );
}
