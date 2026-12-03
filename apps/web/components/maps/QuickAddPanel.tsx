'use client';

import { useEffect, useId, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ImagePlus, MapPin, X } from 'lucide-react';
import { PLACE_CATEGORIES, type PlaceCategorySlug } from '@hiddengems/categories';
import type { TemporaryMapPin } from '@hiddengems/types';
import { Button } from '@/components/ui/button';
import { iconLabelStartClass } from '@/components/ui/icon-label';
import { getCategoryIcon } from '@/lib/category-icons';
import { assertImageFile } from '@/lib/cloudinary-upload';
import { focusFirstInvalidField } from '@/lib/focus-invalid-field';
import { cn } from '@/lib/utils';

export type QuickAddDraft = {
  name: string;
  categorySlug: PlaceCategorySlug | '';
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
  const { t } = useTranslation(['places', 'categories', 'forms', 'common', 'map']);
  const titleId = useId();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [nameError, setNameError] = useState<string | null>(null);
  const [categoryError, setCategoryError] = useState<string | null>(null);
  const [photoError, setPhotoError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) {
      setNameError(null);
      setCategoryError(null);
      setPhotoError(null);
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

  const resolvedLocation =
    pin.address?.trim() ||
    [pin.featureName, pin.locality, pin.region, pin.countryCode].filter(Boolean).join(', ');
  const locationLine = resolvedLocation
    ? resolvedLocation
    : geocodePending
      ? t('common:loading')
      : t('places:unnamedArea');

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
    if (!ok) focusFirstInvalidField([firstId]);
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

  return (
    <div className="absolute inset-0 z-[55] flex items-end justify-center p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:items-center sm:p-6">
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
          'relative z-[1] flex w-full max-w-lg max-h-[min(92dvh,720px)] flex-col overflow-hidden',
          'rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)] shadow-[var(--shadow-medium)]',
        )}
      >
        <div className="flex items-start justify-between gap-3 border-b border-[var(--color-border)] px-4 py-3.5">
          <div className="min-w-0">
            <h2 id={titleId} className="text-lg font-semibold text-[var(--color-ink)]">
              {t('places:quickAddTitle')}
            </h2>
            <p className="mt-0.5 text-sm text-[var(--color-muted)]">{t('places:quickAddSubtitle')}</p>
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

        <div className="min-h-0 flex-1 space-y-4 overflow-auto px-4 py-4">
          <div>
            <div className="mb-2 flex items-center justify-between gap-2">
              <span className="text-sm font-semibold text-[var(--color-ink)]">
                {t('places:photos')}
              </span>
              <span className="text-xs text-[var(--color-muted)]">
                {photos.length}/{MAX_PHOTOS}
              </span>
            </div>
            <div className="grid grid-cols-3 gap-2">
              {photos.map((photo) => (
                <div
                  key={photo.id}
                  className="relative aspect-[4/3] overflow-hidden rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)]"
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
                  className="flex aspect-[4/3] cursor-pointer flex-col items-center justify-center gap-1.5 rounded-[var(--radius-md)] border border-dashed border-[var(--color-border-strong)] bg-[var(--color-surface)] text-[var(--color-body)] transition hover:border-[var(--color-primary)] hover:text-[var(--color-primary)] disabled:opacity-60"
                >
                  <ImagePlus className="h-5 w-5" aria-hidden />
                  <span className="text-xs font-semibold">{t('places:addPhotos')}</span>
                </button>
              ) : null}
            </div>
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
              <p className="mt-1.5 text-xs text-[var(--color-danger)]">{photoError}</p>
            ) : (
              <p className="mt-1.5 text-xs text-[var(--color-muted)]">{t('places:photosHint')}</p>
            )}
          </div>

          <div className="flex gap-3 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] p-3">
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

          <div>
            <span className="mb-1.5 block text-sm font-semibold text-[var(--color-ink)]">
              {t('places:category')}
            </span>
            <div
              id="quick-add-category"
              tabIndex={-1}
              className="grid grid-cols-2 gap-1.5 rounded-[var(--radius-sm)] outline-none sm:grid-cols-3"
              data-invalid={categoryError ? 'true' : undefined}
            >
              {PLACE_CATEGORIES.map((category) => {
                const Icon = getCategoryIcon(category.icon);
                const active = draft.categorySlug === category.slug;
                return (
                  <button
                    key={category.slug}
                    type="button"
                    disabled={saving}
                    onClick={() =>
                      onDraftChange({
                        ...draft,
                        categorySlug: category.slug,
                      })
                    }
                    className={cn(
                      iconLabelStartClass,
                      'h-10 cursor-pointer gap-2 rounded-[var(--radius-sm)] border px-2.5 text-left text-xs font-semibold transition disabled:opacity-60',
                      active
                        ? 'border-[var(--color-primary)] bg-[var(--color-primary-soft)] text-[var(--color-primary)]'
                        : 'border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-body)] hover:border-[var(--color-border-strong)]',
                      categoryError && !active && 'border-[var(--color-danger)]/50',
                    )}
                  >
                    {Icon ? <Icon aria-hidden /> : null}
                    <span className="truncate">{t(`categories:${category.labelKey}`)}</span>
                  </button>
                );
              })}
            </div>
            {categoryError ? (
              <span className="mt-1 block text-xs text-[var(--color-danger)]">{categoryError}</span>
            ) : null}
          </div>

          <label className="block">
            <span className="mb-1.5 block text-sm font-semibold text-[var(--color-ink)]">
              {t('places:story')}
            </span>
            <textarea
              value={draft.story}
              onChange={(event) => onDraftChange({ ...draft, story: event.target.value })}
              placeholder={t('places:storyPlaceholder')}
              rows={4}
              disabled={saving}
              className="w-full rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-sm leading-relaxed focus:border-[var(--color-primary)] focus:shadow-[var(--focus-ring)] focus:outline-none disabled:opacity-60"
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
              onChange={(event) => onDraftChange({ ...draft, description: event.target.value })}
              placeholder={t('places:descriptionPlaceholder')}
              rows={2}
              disabled={saving}
              className="w-full rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-sm focus:border-[var(--color-primary)] focus:shadow-[var(--focus-ring)] focus:outline-none disabled:opacity-60"
            />
          </label>

          {error ? <p className="text-sm text-[var(--color-danger)]">{error}</p> : null}
        </div>

        <div className="flex flex-col gap-2 border-t border-[var(--color-border)] bg-[var(--color-surface)] px-4 py-3 sm:flex-row">
          <Button
            className="flex-1"
            disabled={saving}
            onClick={() => {
              if (validate()) onPublish();
            }}
          >
            {saving ? t('common:loading') : t('places:publish')}
          </Button>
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
        </div>
      </div>
    </div>
  );
}
