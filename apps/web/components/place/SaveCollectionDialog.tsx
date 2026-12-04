'use client';

import { useEffect, useState } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import * as DropdownMenu from '@radix-ui/react-dropdown-menu';
import { useTranslation } from 'react-i18next';
import { Check, FolderPlus, MoreHorizontal, Pencil, Trash2, X } from 'lucide-react';
import { CollectionStyleEditor } from '@/components/place/CollectionStyleEditor';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { iconLabelClass } from '@/components/ui/icon-label';
import { deleteCollection, updateCollectionMeta } from '@/lib/account';
import {
  resolveCollectionColor,
  resolveCollectionForeground,
  resolveCollectionIcon,
  type CollectionColorKey,
  type CollectionIconKey,
} from '@/lib/collection-style';
import {
  createCollection,
  getCachedUserCollections,
  listUserCollections,
  setPlaceInCollection,
  type UserCollection,
} from '@/lib/place-detail';
import { cn } from '@/lib/utils';

type SaveCollectionDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  placeId: string;
  onChanged?: (saved: boolean) => void;
};

type EditorState = {
  id: string | null;
  name: string;
  iconKey: CollectionIconKey;
  colorKey: CollectionColorKey;
};

const emptyEditor = (): EditorState => ({
  id: null,
  name: '',
  iconKey: 'bookmark',
  colorKey: 'forest',
});

export function SaveCollectionDialog({
  open,
  onOpenChange,
  placeId,
  onChanged,
}: SaveCollectionDialogProps) {
  const { t } = useTranslation(['places', 'common', 'auth']);
  const [collections, setCollections] = useState<UserCollection[]>([]);
  const [loading, setLoading] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [savingMeta, setSavingMeta] = useState(false);
  const [editor, setEditor] = useState<EditorState>(emptyEditor);
  const [showEditor, setShowEditor] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pendingDelete, setPendingDelete] = useState<UserCollection | null>(null);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    setError(null);
    setEditor(emptyEditor());
    setShowEditor(false);

    const cached = getCachedUserCollections(placeId);
    if (cached) {
      setCollections(cached);
      setLoading(false);
    } else {
      setLoading(true);
    }

    void listUserCollections(placeId)
      .then((cols) => {
        if (!cancelled) setCollections(cols);
      })
      .catch(() => {
        if (!cancelled) setError(t('places:saveFailed'));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [open, placeId, t]);

  function notifySaved(saved: boolean) {
    // Defer so parent setState never runs inside this component's render/updater.
    queueMicrotask(() => {
      onChanged?.(saved);
    });
  }

  function reportSaved(cols: UserCollection[]) {
    notifySaved(cols.some((c) => c.containsPlace));
  }

  async function toggle(col: UserCollection) {
    if (busyId || showEditor) return;
    setError(null);
    setBusyId(col.id);
    const include = !col.containsPlace;
    const previous = collections;
    setCollections((prev) =>
      prev.map((c) => (c.id === col.id ? { ...c, containsPlace: include } : c)),
    );
    try {
      const { saved } = await setPlaceInCollection(col.id, placeId, include);
      setCollections((prev) =>
        prev.map((c) => (c.id === col.id ? { ...c, containsPlace: include } : c)),
      );
      notifySaved(saved);
    } catch {
      setCollections(previous);
      setError(t('places:saveFailed'));
    } finally {
      setBusyId(null);
    }
  }

  function startCreate() {
    setEditor(emptyEditor());
    setShowEditor(true);
  }

  function cancelEditor() {
    setEditor(emptyEditor());
    setShowEditor(false);
  }

  function startEdit(col: UserCollection) {
    setEditor({
      id: col.id,
      name: col.isDefault ? t('places:defaultCollection') : col.name,
      iconKey: col.iconKey,
      colorKey: col.colorKey,
    });
    setShowEditor(true);
  }

  async function handleSaveEditor() {
    const name = editor.name.trim();
    if (!name || savingMeta) return;
    setError(null);
    setSavingMeta(true);
    try {
      if (editor.id) {
        const target = collections.find((c) => c.id === editor.id);
        await updateCollectionMeta(editor.id, {
          name: target?.isDefault ? undefined : name,
          iconKey: editor.iconKey,
          colorKey: editor.colorKey,
        });
        setCollections((prev) =>
          prev.map((c) =>
            c.id === editor.id
              ? {
                  ...c,
                  name: target?.isDefault ? c.name : name,
                  iconKey: editor.iconKey,
                  colorKey: editor.colorKey,
                }
              : c,
          ),
        );
        cancelEditor();
      } else {
        const created = await createCollection(name, {
          iconKey: editor.iconKey,
          colorKey: editor.colorKey,
        });
        const { saved } = await setPlaceInCollection(created.id, placeId, true);
        setCollections((prev) => [...prev, { ...created, containsPlace: true }]);
        notifySaved(saved);
        cancelEditor();
      }
    } catch {
      setError(t('places:saveFailed'));
    } finally {
      setSavingMeta(false);
    }
  }

  function requestDelete(col: UserCollection) {
    if (col.isDefault || busyId) return;
    setPendingDelete(col);
  }

  async function confirmDeleteCollection() {
    const col = pendingDelete;
    if (!col || col.isDefault || busyId) return;
    setBusyId(col.id);
    setError(null);
    const previous = collections;
    try {
      await deleteCollection(col.id);
      const next = collections.filter((c) => c.id !== col.id);
      setCollections(next);
      reportSaved(next);
      if (editor.id === col.id) cancelEditor();
      setPendingDelete(null);
    } catch {
      setCollections(previous);
      setError(t('places:saveFailed'));
    } finally {
      setBusyId(null);
    }
  }

  const selectedCount = collections.filter((c) => c.containsPlace).length;
  const editingExisting = Boolean(editor.id);
  const hasCollections = collections.length > 0;

  return (
    <>
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-[80] bg-[var(--color-overlay)]" />
        <Dialog.Content
          className={cn(
            'fixed top-1/2 left-1/2 z-[81] w-[min(100%-1rem,48rem)] -translate-x-1/2 -translate-y-1/2',
            'max-h-[min(88vh,48rem)] overflow-y-auto',
            'rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)]',
            'p-5 shadow-[var(--shadow-medium)] focus:outline-none sm:p-6',
          )}
        >
          <div className="mb-1 flex items-start justify-between gap-3">
            <div>
              <Dialog.Title className="text-base font-semibold text-[var(--color-ink)]">
                {t('places:saveToCollection')}
              </Dialog.Title>
              <Dialog.Description className="mt-1 text-sm text-[var(--color-muted)]">
                {t('places:saveToCollectionHint')}
              </Dialog.Description>
            </div>
            <Dialog.Close asChild>
              <Button
                variant="ghost"
                size="icon"
                aria-label={t('common:close')}
                className="size-9 shrink-0 aspect-square p-0"
              >
                <X className="size-4" />
              </Button>
            </Dialog.Close>
          </div>

          {loading ? (
            <p className="mt-6 text-sm text-[var(--color-muted)]">{t('common:loading')}</p>
          ) : !hasCollections && !showEditor ? (
            <div className="mt-6 rounded-[var(--radius-md)] border border-dashed border-[var(--color-border)] px-4 py-8 text-center">
              <FolderPlus className="mx-auto size-8 text-[var(--color-muted)]" aria-hidden />
              <p className="mt-3 text-sm font-medium text-[var(--color-ink)]">
                {t('places:noCollectionsYet')}
              </p>
              <p className="mt-1 text-xs text-[var(--color-muted)]">
                {t('places:createCollectionEmptyHint')}
              </p>
              <Button
                type="button"
                variant="primary"
                size="sm"
                className={cn(iconLabelClass, 'mt-4')}
                onClick={startCreate}
              >
                <FolderPlus className="size-3.5" aria-hidden />
                <span>{t('places:createCollection')}</span>
              </Button>
            </div>
          ) : (
            <>
              {hasCollections ? (
                <ul
                  className="mt-5 max-h-60 space-y-2.5 overflow-auto pr-0.5"
                  role="listbox"
                  aria-multiselectable
                >
                  {collections.map((col) => {
                    const selected = col.containsPlace;
                    const busy = busyId === col.id;
                    const editing = showEditor && editor.id === col.id;
                    const Icon = resolveCollectionIcon(col.iconKey);
                    const color = resolveCollectionColor(col.colorKey);
                    const fg = resolveCollectionForeground(col.colorKey);
                    const label = col.isDefault ? t('places:defaultCollection') : col.name;
                    return (
                      <li key={col.id}>
                        <div
                          className={cn(
                            'group flex items-center gap-1 rounded-[var(--radius-lg)] border p-1.5 transition duration-200',
                            selected
                              ? 'shadow-[var(--shadow-low)]'
                              : 'border-[var(--color-border)] bg-[var(--color-surface)] hover:border-[var(--color-border-strong)]',
                            editing && 'ring-2 ring-[var(--color-primary)]/35',
                            busy && 'opacity-70',
                          )}
                          style={
                            selected
                              ? {
                                  backgroundColor: `${color}18`,
                                  borderColor: color,
                                }
                              : undefined
                          }
                        >
                          <button
                            type="button"
                            role="option"
                            aria-selected={selected}
                            disabled={Boolean(busyId) || showEditor}
                            onClick={() => void toggle(col)}
                            className="flex shrink-0 items-center rounded-[calc(var(--radius-lg)-4px)] py-1.5 pl-2"
                          >
                            <span
                              className="inline-flex size-11 items-center justify-center rounded-[0.85rem] shadow-[var(--shadow-low)]"
                              style={{ backgroundColor: color, color: fg }}
                              aria-hidden
                            >
                              <Icon className="size-[18px]" strokeWidth={2.35} />
                            </span>
                          </button>

                          <div className="flex min-w-0 flex-1 items-center gap-0.5">
                            <button
                              type="button"
                              disabled={Boolean(busyId) || showEditor}
                              onClick={() => void toggle(col)}
                              className="min-w-0 flex-1 truncate py-1.5 pl-2 text-left text-sm font-semibold tracking-tight text-[var(--color-ink)]"
                            >
                              {label}
                            </button>

                            <DropdownMenu.Root>
                              <DropdownMenu.Trigger asChild>
                                <button
                                  type="button"
                                  aria-label={t('places:moreActions')}
                                  disabled={Boolean(busyId)}
                                  className={cn(
                                    'inline-flex size-8 shrink-0 aspect-square items-center justify-center rounded-[var(--radius-sm)] p-0 text-[var(--color-muted)] transition',
                                    'opacity-0 group-hover:opacity-100 group-focus-within:opacity-100',
                                    'focus-visible:opacity-100 focus-visible:outline-none focus-visible:shadow-[var(--focus-ring)]',
                                    'hover:bg-[var(--color-surface-muted)] hover:text-[var(--color-ink)]',
                                    'data-[state=open]:bg-[var(--color-surface-muted)] data-[state=open]:text-[var(--color-ink)] data-[state=open]:opacity-100',
                                    '[@media(hover:none)]:opacity-100',
                                    editing && 'opacity-100',
                                  )}
                                >
                                  <MoreHorizontal className="size-4" />
                                </button>
                              </DropdownMenu.Trigger>
                              <DropdownMenu.Portal>
                                <DropdownMenu.Content
                                  align="start"
                                  sideOffset={6}
                                  className="z-[90] min-w-[9.5rem] overflow-hidden rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] p-1 shadow-[var(--shadow-medium)]"
                                >
                                  <DropdownMenu.Item
                                    onSelect={() => startEdit(col)}
                                    className="flex cursor-pointer items-center gap-2 rounded-[var(--radius-sm)] px-2.5 py-2 text-sm text-[var(--color-ink)] outline-none data-[highlighted]:bg-[var(--color-surface-soft)]"
                                  >
                                    <Pencil className="size-3.5" aria-hidden />
                                    {t('common:edit')}
                                  </DropdownMenu.Item>
                                  {!col.isDefault ? (
                                    <DropdownMenu.Item
                                      onSelect={() => requestDelete(col)}
                                      className="flex cursor-pointer items-center gap-2 rounded-[var(--radius-sm)] px-2.5 py-2 text-sm text-[var(--color-danger)] outline-none data-[highlighted]:bg-[var(--color-danger-soft)]"
                                    >
                                      <Trash2 className="size-3.5" aria-hidden />
                                      {t('common:delete')}
                                    </DropdownMenu.Item>
                                  ) : null}
                                </DropdownMenu.Content>
                              </DropdownMenu.Portal>
                            </DropdownMenu.Root>
                          </div>

                          <button
                            type="button"
                            tabIndex={-1}
                            aria-hidden
                            disabled={Boolean(busyId) || showEditor}
                            onClick={() => void toggle(col)}
                            className="mr-1 inline-flex shrink-0 items-center justify-center rounded-[calc(var(--radius-lg)-4px)] p-1.5"
                          >
                            <span
                              className={cn(
                                'inline-flex size-7 items-center justify-center rounded-full transition duration-200',
                                selected
                                  ? 'bg-[var(--color-primary)] text-[var(--color-on-primary)] shadow-[var(--shadow-low)]'
                                  : 'border border-[var(--color-border-strong)] bg-[var(--color-surface)] text-transparent group-hover:border-[var(--color-primary)]/40',
                              )}
                            >
                              <Check className="size-3.5" strokeWidth={3} />
                            </span>
                          </button>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              ) : null}

              {!showEditor ? (
                <button
                  type="button"
                  onClick={startCreate}
                  className={cn(
                    iconLabelClass,
                    'mt-3 flex w-full items-center justify-start gap-2.5 rounded-[var(--radius-lg)] border border-dashed border-[var(--color-border)] px-3 py-2.5 text-sm font-semibold text-[var(--color-muted)] transition',
                    'hover:border-[var(--color-border-strong)] hover:bg-[var(--color-surface-soft)] hover:text-[var(--color-ink)]',
                  )}
                >
                  <span className="inline-flex size-11 shrink-0 items-center justify-center rounded-[0.85rem] border border-dashed border-[var(--color-border)] bg-[var(--color-canvas)]">
                    <FolderPlus className="size-4" aria-hidden />
                  </span>
                  <span>{t('places:createCollection')}</span>
                </button>
              ) : (
                <div className="mt-4 space-y-3 border-t border-[var(--color-border)] pt-4">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-semibold text-[var(--color-ink)]">
                      {editingExisting ? t('common:edit') : t('places:createCollection')}
                    </p>
                    <button
                      type="button"
                      className="text-xs font-semibold text-[var(--color-muted)] hover:text-[var(--color-ink)]"
                      onClick={cancelEditor}
                    >
                      {t('common:cancel')}
                    </button>
                  </div>

                  <CollectionStyleEditor
                    value={{
                      name: editor.name,
                      iconKey: editor.iconKey,
                      colorKey: editor.colorKey,
                    }}
                    onChange={(next) =>
                      setEditor((prev) => ({
                        ...prev,
                        name: next.name,
                        iconKey: next.iconKey,
                        colorKey: next.colorKey,
                      }))
                    }
                    namePlaceholder={t('places:newCollectionPlaceholder')}
                    nameDisabled={
                      savingMeta ||
                      (editingExisting &&
                        Boolean(collections.find((c) => c.id === editor.id)?.isDefault))
                    }
                    onNameKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        void handleSaveEditor();
                      }
                    }}
                  />

                  <Button
                    variant={editingExisting ? 'secondary' : 'primary'}
                    disabled={!editor.name.trim() || savingMeta}
                    className={cn(iconLabelClass, 'mt-3 w-full sm:w-auto')}
                    onClick={() => void handleSaveEditor()}
                  >
                    <span>
                      {savingMeta
                        ? t('common:loading')
                        : editingExisting
                          ? t('common:save')
                          : t('places:createCollection')}
                    </span>
                  </Button>
                </div>
              )}
            </>
          )}

          {error ? (
            <p className="mt-3 text-sm text-[var(--color-danger)]" role="alert">
              {error}
            </p>
          ) : null}

          <div className="mt-5 flex items-center justify-between gap-3">
            <p className="min-w-0 flex-1 text-xs text-[var(--color-muted)]">
              {selectedCount > 0
                ? t('places:collectionsSelected', { count: selectedCount })
                : t('places:notInAnyCollection')}
            </p>
            <Button
              type="button"
              variant="primary"
              className={cn(iconLabelClass, 'min-w-[6.5rem] shrink-0')}
              onClick={() => {
                reportSaved(collections);
                onOpenChange(false);
              }}
            >
              <span>{t('common:done')}</span>
            </Button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>

    <ConfirmDialog
      open={Boolean(pendingDelete)}
      onOpenChange={(nextOpen) => {
        if (!nextOpen) setPendingDelete(null);
      }}
      title={t('common:delete')}
      description={t('auth:deleteCollectionConfirm')}
      confirmLabel={t('common:delete')}
      tone="danger"
      confirming={Boolean(pendingDelete && busyId === pendingDelete.id)}
      onConfirm={() => void confirmDeleteCollection()}
    />
    </>
  );
}
