'use client';

import { useState } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { useTranslation } from 'react-i18next';
import { X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

type SuggestEditDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  placeId: string;
  initial: {
    name: string;
    description: string | null;
    addressLine: string | null;
    locality: string | null;
    region: string | null;
    countryCode: string | null;
  };
  onSubmitted?: () => void;
};

export function SuggestEditDialog({
  open,
  onOpenChange,
  placeId,
  initial,
  onSubmitted,
}: SuggestEditDialogProps) {
  const { t } = useTranslation(['places', 'common']);
  const [name, setName] = useState(initial.name);
  const [description, setDescription] = useState(initial.description ?? '');
  const [addressLine, setAddressLine] = useState(initial.addressLine ?? '');
  const [locality, setLocality] = useState(initial.locality ?? '');
  const [region, setRegion] = useState(initial.region ?? '');
  const [countryCode, setCountryCode] = useState(initial.countryCode ?? '');
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit() {
    setPending(true);
    setError(null);
    const changes: Record<string, unknown> = {};
    if (name.trim() !== initial.name) changes.name = name.trim();
    if ((description.trim() || null) !== (initial.description ?? null)) {
      changes.description = description.trim() || null;
    }
    if ((addressLine.trim() || null) !== (initial.addressLine ?? null)) {
      changes.addressLine = addressLine.trim() || null;
    }
    if ((locality.trim() || null) !== (initial.locality ?? null)) {
      changes.locality = locality.trim() || null;
    }
    if ((region.trim() || null) !== (initial.region ?? null)) {
      changes.region = region.trim() || null;
    }
    const nextCountry = countryCode.trim().toUpperCase() || null;
    if (nextCountry !== (initial.countryCode ?? null)) {
      changes.countryCode = nextCountry;
    }

    if (Object.keys(changes).length === 0) {
      setError(t('places:suggestEditFailed'));
      setPending(false);
      return;
    }

    try {
      const res = await fetch('/api/places/suggestions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ placeId, changes }),
      });
      if (res.status === 409) {
        setError(t('places:suggestEditPendingExists'));
        return;
      }
      if (res.status === 400) {
        const json = (await res.json().catch(() => ({}))) as { error?: string };
        setError(
          json.error === 'owner_cannot_suggest'
            ? t('places:suggestEditOwnerBlocked')
            : t('places:suggestEditFailed'),
        );
        return;
      }
      if (!res.ok) throw new Error('failed');
      onOpenChange(false);
      onSubmitted?.();
    } catch {
      setError(t('places:suggestEditFailed'));
    } finally {
      setPending(false);
    }
  }

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-[80] bg-[var(--color-overlay)]" />
        <Dialog.Content
          className={cn(
            'fixed top-1/2 left-1/2 z-[81] w-[min(100%-1.5rem,28rem)] max-h-[min(90dvh,40rem)] -translate-x-1/2 -translate-y-1/2 overflow-y-auto',
            'rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)]',
            'p-4 shadow-[var(--shadow-medium)] focus:outline-none sm:p-6',
          )}
        >
          <div className="mb-1 flex items-start justify-between gap-3">
            <Dialog.Title className="text-base font-semibold text-[var(--color-ink)]">
              {t('places:suggestEditTitle')}
            </Dialog.Title>
            <Dialog.Close asChild>
              <Button variant="ghost" size="icon" aria-label={t('common:close')} className="h-9 w-9">
                <X className="h-4 w-4" />
              </Button>
            </Dialog.Close>
          </div>
          <Dialog.Description className="mt-2 text-sm text-[var(--color-body)]">
            {t('places:suggestEditDescription')}
          </Dialog.Description>

          <div className="mt-4 space-y-3">
            <Field label={t('places:name')} value={name} onChange={setName} />
            <Field
              label={t('places:description')}
              value={description}
              onChange={setDescription}
              multiline
            />
            <Field label={t('places:address')} value={addressLine} onChange={setAddressLine} />
            <Field label={t('places:editLocality')} value={locality} onChange={setLocality} />
            <Field label={t('places:editRegion')} value={region} onChange={setRegion} />
            <Field label={t('places:editCountryCode')} value={countryCode} onChange={setCountryCode} />
          </div>

          {error ? <p className="mt-3 text-sm text-[var(--color-danger)]">{error}</p> : null}

          <div className="mt-5 flex justify-end gap-2">
            <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>
              {t('common:cancel')}
            </Button>
            <Button type="button" disabled={pending} onClick={() => void handleSubmit()}>
              {pending ? t('common:loading') : t('places:suggestEditSubmit')}
            </Button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

function Field({
  label,
  value,
  onChange,
  multiline,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  multiline?: boolean;
}) {
  return (
    <label className="block text-sm font-medium text-[var(--color-ink)]">
      {label}
      {multiline ? (
        <textarea
          value={value}
          onChange={(e) => onChange(e.target.value)}
          rows={3}
          className="mt-1.5 w-full resize-y rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-sm outline-none focus:border-[var(--color-border-strong)]"
        />
      ) : (
        <input
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="mt-1.5 w-full rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-sm outline-none focus:border-[var(--color-border-strong)]"
        />
      )}
    </label>
  );
}
