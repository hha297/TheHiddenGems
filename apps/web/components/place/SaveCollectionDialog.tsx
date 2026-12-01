'use client';

import { useEffect, useState } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { useTranslation } from 'react-i18next';
import { X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  createCollection,
  listUserCollections,
  setPlaceInCollection,
  type UserCollection,
} from '@/lib/place-detail';
import { cn } from '@/lib/utils';

type SaveCollectionDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  placeId: string;
  onChanged?: () => void;
};

export function SaveCollectionDialog({
  open,
  onOpenChange,
  placeId,
  onChanged,
}: SaveCollectionDialogProps) {
  const { t } = useTranslation(['places', 'common']);
  const [collections, setCollections] = useState<UserCollection[]>([]);
  const [loading, setLoading] = useState(false);
  const [newName, setNewName] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    setLoading(true);
    void listUserCollections(placeId)
      .then((cols) => {
        if (!cancelled) setCollections(cols);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [open, placeId]);

  async function toggle(col: UserCollection) {
    setError(null);
    try {
      await setPlaceInCollection(col.id, placeId, !col.containsPlace);
      setCollections((prev) =>
        prev.map((c) =>
          c.id === col.id ? { ...c, containsPlace: !c.containsPlace } : c,
        ),
      );
      onChanged?.();
    } catch {
      setError(t('places:saveFailed'));
    }
  }

  async function handleCreate() {
    setError(null);
    try {
      const created = await createCollection(newName);
      await setPlaceInCollection(created.id, placeId, true);
      setCollections((prev) => [...prev, { ...created, containsPlace: true }]);
      setNewName('');
      onChanged?.();
    } catch {
      setError(t('places:saveFailed'));
    }
  }

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-[80] bg-[var(--color-overlay)]" />
        <Dialog.Content
          className={cn(
            'fixed top-1/2 left-1/2 z-[81] w-[min(100%-2rem,24rem)] -translate-x-1/2 -translate-y-1/2',
            'rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)]',
            'p-6 shadow-[var(--shadow-medium)] focus:outline-none',
          )}
        >
          <div className="mb-1 flex items-start justify-between gap-3">
            <Dialog.Title className="text-base font-semibold text-[var(--color-ink)]">
              {t('places:saveToCollection')}
            </Dialog.Title>
            <Dialog.Close asChild>
              <Button variant="ghost" size="icon" aria-label={t('common:close')} className="h-9 w-9">
                <X className="h-4 w-4" />
              </Button>
            </Dialog.Close>
          </div>

          {loading ? (
            <p className="mt-4 text-sm text-[var(--color-muted)]">{t('common:loading')}</p>
          ) : (
            <ul className="mt-4 max-h-56 space-y-1 overflow-auto">
              {collections.map((col) => (
                <li key={col.id}>
                  <button
                    type="button"
                    onClick={() => void toggle(col)}
                    className={cn(
                      'flex w-full items-center justify-between rounded-[var(--radius-md)] px-3 py-2.5 text-left text-sm',
                      col.containsPlace
                        ? 'bg-[var(--color-primary-soft)] text-[var(--color-primary)]'
                        : 'hover:bg-[var(--color-surface-soft)] text-[var(--color-ink)]',
                    )}
                  >
                    <span className="font-medium">
                      {col.isDefault ? t('places:defaultCollection') : col.name}
                    </span>
                    <span className="text-xs">
                      {col.containsPlace ? t('places:saved') : t('places:addToCollection')}
                    </span>
                  </button>
                </li>
              ))}
              {collections.length === 0 ? (
                <li className="px-1 text-sm text-[var(--color-muted)]">
                  {t('places:noCollectionsYet')}
                </li>
              ) : null}
            </ul>
          )}

          <div className="mt-4 flex gap-2">
            <input
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder={t('places:newCollectionPlaceholder')}
              className="min-w-0 flex-1 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-sm outline-none focus:border-[var(--color-border-strong)]"
            />
            <Button
              variant="secondary"
              disabled={!newName.trim()}
              onClick={() => void handleCreate()}
            >
              {t('places:createCollection')}
            </Button>
          </div>

          {error ? <p className="mt-2 text-sm text-[var(--color-danger)]">{error}</p> : null}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
