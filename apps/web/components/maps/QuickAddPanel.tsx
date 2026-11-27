'use client';

import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { X } from 'lucide-react';
import { PLACE_CATEGORIES, type PlaceCategorySlug } from '@hiddengems/categories';
import type { TemporaryMapPin } from '@hiddengems/types';
import { Button } from '@/components/ui/button';
import { Select } from '@/components/ui/select';
import { cn } from '@/lib/utils';

export type QuickAddDraft = {
  name: string;
  categorySlug: PlaceCategorySlug | '';
  description: string;
};

type QuickAddPanelProps = {
  open: boolean;
  pin: TemporaryMapPin | null;
  draft: QuickAddDraft;
  geocodePending?: boolean;
  onDraftChange: (draft: QuickAddDraft) => void;
  onClose: () => void;
  onRemovePin: () => void;
  onContinue: () => void;
  onSaveDraft: () => void;
};

export function QuickAddPanel({
  open,
  pin,
  draft,
  geocodePending,
  onDraftChange,
  onClose,
  onRemovePin,
  onContinue,
  onSaveDraft,
}: QuickAddPanelProps) {
  const { t } = useTranslation(['places', 'categories', 'forms', 'common', 'map']);
  const [nameError, setNameError] = useState<string | null>(null);
  const [categoryError, setCategoryError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) {
      setNameError(null);
      setCategoryError(null);
    }
  }, [open]);

  if (!open || !pin) return null;

  const locationLine = [pin.address, pin.locality, pin.region, pin.countryCode]
    .filter(Boolean)
    .join(', ');

  function validate() {
    let ok = true;
    if (draft.name.trim().length < 2) {
      setNameError(t('forms:nameTooShort'));
      ok = false;
    } else setNameError(null);
    if (!draft.categorySlug) {
      setCategoryError(t('forms:selectCategory'));
      ok = false;
    } else setCategoryError(null);
    return ok;
  }

  return (
    <aside
      className={cn(
        'absolute right-4 bottom-4 left-4 z-[50] max-h-[70vh] overflow-auto rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)] p-4 shadow-[var(--shadow-medium)] md:top-4 md:right-4 md:bottom-auto md:left-auto md:w-[360px]',
      )}
      aria-label={t('places:quickAddTitle')}
    >
      <div className="mb-3 flex items-start justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-[var(--color-ink)]">{t('places:quickAddTitle')}</h2>
          <p className="mt-1 text-sm text-[var(--color-muted)]">{t('places:quickAddSubtitle')}</p>
        </div>
        <Button variant="ghost" size="icon" aria-label={t('common:close')} onClick={onClose}>
          <X className="h-4 w-4" />
        </Button>
      </div>

      <div className="mb-4 rounded-[var(--radius-md)] bg-[var(--color-surface-soft)] p-3 text-sm">
        <p className="font-semibold text-[var(--color-ink)]">{t('places:selectedLocation')}</p>
        <p className="mt-1 text-[var(--color-body)]">
          {pin.featureName || locationLine || t('places:unnamedArea')}
        </p>
        {geocodePending ? (
          <p className="mt-1 text-xs text-[var(--color-muted)]">{t('common:loading')}</p>
        ) : null}
        <p className="mt-2 font-mono text-xs text-[var(--color-muted)]">
          {pin.coordinates.latitude.toFixed(5)}, {pin.coordinates.longitude.toFixed(5)}
        </p>
      </div>

      <label className="mb-3 block">
        <span className="mb-1.5 block text-sm font-semibold text-[var(--color-ink)]">{t('places:name')}</span>
        <input
          value={draft.name}
          onChange={(event) => onDraftChange({ ...draft, name: event.target.value })}
          placeholder={t('places:namePlaceholder')}
          className="h-11 w-full rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 text-sm focus:border-[var(--color-primary)] focus:shadow-[var(--focus-ring)] focus:outline-none"
        />
        {nameError ? <span className="mt-1 block text-xs text-[var(--color-danger)]">{nameError}</span> : null}
      </label>

      <div className="mb-3">
        <span className="mb-1.5 block text-sm font-semibold text-[var(--color-ink)]">
          {t('places:category')}
        </span>
        <Select
          value={draft.categorySlug}
          onValueChange={(value) =>
            onDraftChange({
              ...draft,
              categorySlug: value as PlaceCategorySlug,
            })
          }
          placeholder={t('forms:selectCategory')}
          aria-label={t('places:category')}
          aria-invalid={Boolean(categoryError)}
          options={PLACE_CATEGORIES.map((category) => ({
            value: category.slug,
            label: t(`categories:${category.labelKey}`),
          }))}
        />
        {categoryError ? (
          <span className="mt-1 block text-xs text-[var(--color-danger)]">{categoryError}</span>
        ) : null}
      </div>

      <label className="mb-4 block">
        <span className="mb-1.5 block text-sm font-semibold text-[var(--color-ink)]">
          {t('places:description')}
        </span>
        <textarea
          value={draft.description}
          onChange={(event) => onDraftChange({ ...draft, description: event.target.value })}
          placeholder={t('places:descriptionPlaceholder')}
          rows={3}
          className="w-full rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-sm focus:border-[var(--color-primary)] focus:shadow-[var(--focus-ring)] focus:outline-none"
        />
      </label>

      <div className="flex flex-col gap-2">
        <Button
          onClick={() => {
            if (validate()) onContinue();
          }}
        >
          {t('places:continueFull')}
        </Button>
        <Button
          variant="secondary"
          onClick={() => {
            if (validate()) onSaveDraft();
          }}
        >
          {t('places:saveDraft')}
        </Button>
        <Button variant="ghost" onClick={onRemovePin}>
          {t('places:removePin')}
        </Button>
      </div>
    </aside>
  );
}
