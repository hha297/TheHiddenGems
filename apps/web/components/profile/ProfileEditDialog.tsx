'use client';

import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { useTranslation } from 'react-i18next';
import { Loader2, X } from 'lucide-react';
import { AuthField, authInputClassName } from '@/components/auth/auth-field';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { initialsFromName, UserAvatar } from '@/components/ui/user-avatar';
import { useToast } from '@/components/ui/toast';
import { useAuth } from '@/components/providers/AuthProvider';
import { updateAccountProfile } from '@/lib/account';
import {
  assertImageFile,
  destroyCloudinaryAssets,
  registerPendingUploads,
  commitPendingUploads,
  uploadImageFile,
} from '@/lib/cloudinary-upload';
import { extractCloudinaryPublicId } from '@/lib/cloudinary-public-id';
import {
  clampFocal,
  coverObjectPosition,
  defaultCoverFocal,
  parseCoverFocal,
  withCoverFocal,
  type CoverFocal,
} from '@/lib/cover-focal';
import { cn } from '@/lib/utils';

type ProfileEditDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  initial: {
    displayName: string;
    username: string;
    bio: string;
    avatarUrl: string | null;
    coverImageUrl: string | null;
  };
  onSaved: (next: {
    displayName: string;
    username: string;
    bio: string;
    avatarUrl: string | null;
    coverImageUrl: string | null;
  }) => void;
};

function revokeIfBlob(url: string | null | undefined) {
  if (url?.startsWith('blob:')) URL.revokeObjectURL(url);
}

export function ProfileEditDialog({
  open,
  onOpenChange,
  initial,
  onSaved,
}: ProfileEditDialogProps) {
  const { t } = useTranslation(['social', 'auth', 'common']);
  const { user, refreshProfile } = useAuth();
  const { pushToast } = useToast();
  const fileRef = useRef<HTMLInputElement>(null);
  const coverRef = useRef<HTMLInputElement>(null);
  const coverFrameRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    origin: CoverFocal;
  } | null>(null);
  const avatarPreviewRef = useRef<string | null>(null);
  const coverPreviewRef = useRef<string | null>(null);

  const parsedInitial = parseCoverFocal(initial.coverImageUrl);
  const [displayName, setDisplayName] = useState(initial.displayName);
  const [username, setUsername] = useState(initial.username);
  const [bio, setBio] = useState(initial.bio);
  const [avatarUrl, setAvatarUrl] = useState(initial.avatarUrl);
  const [coverSrc, setCoverSrc] = useState(parsedInitial.src || null);
  const [coverFocal, setCoverFocal] = useState<CoverFocal>(parsedInitial.focal);
  const [pendingAvatarFile, setPendingAvatarFile] = useState<File | null>(null);
  const [pendingCoverFile, setPendingCoverFile] = useState<File | null>(null);
  const [removeAvatar, setRemoveAvatar] = useState(false);
  const [removeCover, setRemoveCover] = useState(false);
  const [draggingCover, setDraggingCover] = useState(false);
  const [saving, setSaving] = useState(false);
  const [errorCode, setErrorCode] = useState<string | null>(null);
  const [discardOpen, setDiscardOpen] = useState(false);

  const coverImageUrl = coverSrc ? withCoverFocal(coverSrc, coverFocal) : null;

  function clearLocalPreviews() {
    revokeIfBlob(avatarPreviewRef.current);
    revokeIfBlob(coverPreviewRef.current);
    avatarPreviewRef.current = null;
    coverPreviewRef.current = null;
  }

  useEffect(() => {
    if (!open) return;
    const parsed = parseCoverFocal(initial.coverImageUrl);
    clearLocalPreviews();
    setDisplayName(initial.displayName);
    setUsername(initial.username);
    setBio(initial.bio);
    setAvatarUrl(initial.avatarUrl);
    setCoverSrc(parsed.src || null);
    setCoverFocal(parsed.focal);
    setPendingAvatarFile(null);
    setPendingCoverFile(null);
    setRemoveAvatar(false);
    setRemoveCover(false);
    setErrorCode(null);
    setDraggingCover(false);
    dragRef.current = null;
  }, [
    open,
    initial.displayName,
    initial.username,
    initial.bio,
    initial.avatarUrl,
    initial.coverImageUrl,
  ]);

  useEffect(() => {
    return () => {
      clearLocalPreviews();
    };
  }, []);

  const initialCover = initial.coverImageUrl ?? null;
  const dirty =
    displayName !== initial.displayName ||
    username !== initial.username ||
    bio !== initial.bio ||
    Boolean(pendingAvatarFile) ||
    Boolean(pendingCoverFile) ||
    removeAvatar ||
    removeCover ||
    (!pendingCoverFile &&
      !removeCover &&
      coverImageUrl !== initialCover);

  function requestClose() {
    if (saving) return;
    if (dirty) {
      setDiscardOpen(true);
      return;
    }
    onOpenChange(false);
  }

  function handleAvatar(file: File | undefined) {
    if (!file || !user || saving) return;
    try {
      assertImageFile(file);
    } catch {
      setErrorCode('save_failed');
      pushToast({ tone: 'error', title: t('auth:saveFailed') });
      return;
    }
    revokeIfBlob(avatarPreviewRef.current);
    const preview = URL.createObjectURL(file);
    avatarPreviewRef.current = preview;
    setPendingAvatarFile(file);
    setRemoveAvatar(false);
    setAvatarUrl(preview);
  }

  function handleCover(file: File | undefined) {
    if (!file || !user || saving) return;
    try {
      assertImageFile(file);
    } catch {
      setErrorCode('save_failed');
      pushToast({ tone: 'error', title: t('auth:saveFailed') });
      return;
    }
    revokeIfBlob(coverPreviewRef.current);
    const preview = URL.createObjectURL(file);
    coverPreviewRef.current = preview;
    setPendingCoverFile(file);
    setRemoveCover(false);
    setCoverSrc(preview);
    setCoverFocal(defaultCoverFocal());
  }

  function onCoverPointerDown(event: ReactPointerEvent<HTMLDivElement>) {
    if (!coverSrc || saving || event.button !== 0) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    dragRef.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      origin: coverFocal,
    };
    setDraggingCover(true);
  }

  function onCoverPointerMove(event: ReactPointerEvent<HTMLDivElement>) {
    const drag = dragRef.current;
    const frame = coverFrameRef.current;
    if (!drag || drag.pointerId !== event.pointerId || !frame) return;
    const rect = frame.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const dx = event.clientX - drag.startX;
    const dy = event.clientY - drag.startY;
    setCoverFocal({
      x: clampFocal(drag.origin.x - (dx / rect.width) * 100),
      y: clampFocal(drag.origin.y - (dy / rect.height) * 100),
    });
  }

  function onCoverPointerUp(event: ReactPointerEvent<HTMLDivElement>) {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
    dragRef.current = null;
    setDraggingCover(false);
  }

  async function handleSave() {
    if (saving || !user) return;
    setSaving(true);
    setErrorCode(null);

    const uploadedPublicIds: string[] = [];
    const previousAvatarId = extractCloudinaryPublicId(initial.avatarUrl);
    const previousCoverId = extractCloudinaryPublicId(parseCoverFocal(initial.coverImageUrl).src);
    let persisted = false;

    try {
      let nextAvatarUrl = removeAvatar ? null : initial.avatarUrl;
      let nextCoverSrc = removeCover ? null : parseCoverFocal(initial.coverImageUrl).src || null;
      let nextFocal = coverFocal;

      if (pendingAvatarFile) {
        const uploaded = await uploadImageFile(
          pendingAvatarFile,
          `hiddengems/${user.id}/avatars`,
        );
        uploadedPublicIds.push(uploaded.publicId);
        nextAvatarUrl = uploaded.secureUrl;
      } else if (!removeAvatar) {
        nextAvatarUrl = avatarUrl?.startsWith('blob:') ? initial.avatarUrl : avatarUrl;
      }

      if (pendingCoverFile) {
        const uploaded = await uploadImageFile(
          pendingCoverFile,
          `hiddengems/${user.id}/covers`,
        );
        uploadedPublicIds.push(uploaded.publicId);
        nextCoverSrc = uploaded.secureUrl;
        nextFocal = coverFocal;
      } else if (!removeCover) {
        nextCoverSrc = coverSrc?.startsWith('blob:')
          ? parseCoverFocal(initial.coverImageUrl).src || null
          : coverSrc;
      }

      // Best-effort ledger — missing migration must not block profile save.
      if (uploadedPublicIds.length > 0) {
        void registerPendingUploads(uploadedPublicIds);
      }

      const nextCoverImageUrl = nextCoverSrc ? withCoverFocal(nextCoverSrc, nextFocal) : null;
      const result = await updateAccountProfile({
        displayName,
        username,
        bio,
        avatarUrl: nextAvatarUrl,
        coverImageUrl: nextCoverImageUrl,
      });

      if (!result.ok) {
        await destroyCloudinaryAssets(uploadedPublicIds, { requireUnreferenced: true });
        setErrorCode(result.message);
        return;
      }

      persisted = true;
      void commitPendingUploads(uploadedPublicIds);

      const staleIds: string[] = [];
      if ((pendingAvatarFile || removeAvatar) && previousAvatarId) {
        staleIds.push(previousAvatarId);
      }
      if ((pendingCoverFile || removeCover) && previousCoverId) {
        staleIds.push(previousCoverId);
      }
      if (staleIds.length > 0) {
        void destroyCloudinaryAssets(staleIds, { requireUnreferenced: true });
      }

      await refreshProfile();
      clearLocalPreviews();
      const next = {
        displayName: displayName.trim() || username.trim().toLowerCase(),
        username: username.trim().toLowerCase(),
        bio: bio.trim(),
        avatarUrl: nextAvatarUrl,
        coverImageUrl: nextCoverImageUrl,
      };
      onSaved(next);
      pushToast({ title: t('auth:profileSaved'), tone: 'success' });
      onOpenChange(false);
    } catch {
      if (!persisted) {
        await destroyCloudinaryAssets(uploadedPublicIds, { requireUnreferenced: true });
        setErrorCode('save_failed');
        pushToast({ tone: 'error', title: t('auth:saveFailed') });
      } else {
        // DB already saved — surface success even if refresh/UI follow-up failed.
        pushToast({ title: t('auth:profileSaved'), tone: 'success' });
        onOpenChange(false);
      }
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <Dialog.Root
        open={open}
        onOpenChange={(next) => {
          if (!next) requestClose();
          else onOpenChange(true);
        }}
      >
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-[80] bg-[var(--color-overlay)]" />
          <Dialog.Content
            className={cn(
              'fixed top-1/2 left-1/2 z-[81] w-[min(100%-1rem,44rem)] -translate-x-1/2 -translate-y-1/2',
              'max-h-[min(94dvh,56rem)] overflow-y-auto overscroll-contain rounded-[var(--radius-xl)] border border-[var(--color-border)]',
              'bg-[var(--color-surface)] p-5 shadow-[var(--shadow-high)] focus:outline-none sm:w-[min(100%-2rem,48rem)] sm:p-7',
            )}
            onEscapeKeyDown={(e) => {
              if (dirty) {
                e.preventDefault();
                setDiscardOpen(true);
              }
            }}
          >
            <div className="mb-5 flex items-start justify-between gap-3 sm:mb-6">
              <Dialog.Title className="text-lg font-semibold text-[var(--color-ink)] sm:text-xl">
                {t('social:editProfileTitle')}
              </Dialog.Title>
              <Dialog.Close asChild>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  aria-label={t('common:close')}
                  className="h-9 w-9"
                  onClick={(e) => {
                    e.preventDefault();
                    requestClose();
                  }}
                >
                  <X className="h-4 w-4" />
                </Button>
              </Dialog.Close>
            </div>

            <div className="mb-6 space-y-3">
              <p className="text-xs font-semibold uppercase tracking-wide text-[var(--color-muted)]">
                {t('social:profileCover')}
              </p>
              <div
                ref={coverFrameRef}
                className={cn(
                  'relative aspect-[3/1] overflow-hidden rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-soft)]',
                  coverSrc && !saving && 'touch-none select-none',
                  coverSrc && !saving && (draggingCover ? 'cursor-grabbing' : 'cursor-grab'),
                )}
                onPointerDown={onCoverPointerDown}
                onPointerMove={onCoverPointerMove}
                onPointerUp={onCoverPointerUp}
                onPointerCancel={onCoverPointerUp}
              >
                {coverSrc ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    key={coverSrc}
                    src={coverSrc}
                    alt=""
                    draggable={false}
                    className="pointer-events-none h-full w-full object-cover"
                    style={{ objectPosition: coverObjectPosition(coverFocal) }}
                  />
                ) : (
                  <div
                    className="h-full w-full"
                    style={{
                      background:
                        'radial-gradient(ellipse at 20% 30%, rgba(168,217,108,0.35), transparent 55%), linear-gradient(135deg, #174C3C 0%, #242820 100%)',
                    }}
                    aria-hidden
                  />
                )}
                {saving && (pendingCoverFile || pendingAvatarFile) ? (
                  <div className="absolute inset-0 z-[1] flex items-center justify-center bg-black/45 backdrop-blur-[1px]">
                    <Loader2
                      className="h-7 w-7 animate-spin text-white"
                      aria-label={t('social:coverUploading')}
                    />
                  </div>
                ) : null}
              </div>
              {coverSrc && !saving ? (
                <p className="text-xs text-[var(--color-muted)]">{t('social:coverDragHint')}</p>
              ) : null}
              <input
                ref={coverRef}
                type="file"
                accept="image/jpeg,image/png,image/webp,image/gif"
                className="sr-only"
                onChange={(e) => {
                  handleCover(e.target.files?.[0]);
                  e.target.value = '';
                }}
              />
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={saving}
                  onClick={() => coverRef.current?.click()}
                >
                  {t('social:changeCover')}
                </Button>
                {coverSrc ? (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    disabled={saving}
                    className="text-[var(--color-danger)] hover:bg-[var(--color-danger-soft)] hover:text-[var(--color-danger)]"
                    onClick={() => {
                      revokeIfBlob(coverPreviewRef.current);
                      coverPreviewRef.current = null;
                      setPendingCoverFile(null);
                      setCoverSrc(null);
                      setCoverFocal(defaultCoverFocal());
                      setRemoveCover(true);
                    }}
                  >
                    {t('social:removeCover')}
                  </Button>
                ) : null}
              </div>
            </div>

            <div className="mb-6 flex items-center gap-4">
              <div className="relative h-16 w-16 shrink-0 sm:h-20 sm:w-20">
                {avatarUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    key={avatarUrl}
                    src={avatarUrl}
                    alt=""
                    className="h-full w-full rounded-full object-cover ring-1 ring-[var(--color-border)]"
                  />
                ) : (
                  <UserAvatar
                    name={displayName || username}
                    imageUrl={null}
                    size="lg"
                    className="h-full w-full text-lg"
                  />
                )}
                {saving && pendingAvatarFile ? (
                  <div className="absolute inset-0 z-[1] flex items-center justify-center rounded-full bg-black/45 backdrop-blur-[1px]">
                    <Loader2
                      className="h-5 w-5 animate-spin text-white"
                      aria-label={t('social:avatarUploading')}
                    />
                  </div>
                ) : null}
                {!avatarUrl ? (
                  <span className="sr-only">{initialsFromName(displayName || username)}</span>
                ) : null}
              </div>
              <div className="min-w-0 space-y-2">
                <input
                  ref={fileRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/gif"
                  className="sr-only"
                  onChange={(e) => {
                    handleAvatar(e.target.files?.[0]);
                    e.target.value = '';
                  }}
                />
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={saving}
                  onClick={() => fileRef.current?.click()}
                >
                  {t('social:changeAvatar')}
                </Button>
              </div>
            </div>

            <form
              className="space-y-4"
              onSubmit={(e) => {
                e.preventDefault();
                void handleSave();
              }}
            >
              <AuthField label={t('auth:fullName')} htmlFor="profile-edit-name">
                <input
                  id="profile-edit-name"
                  className={authInputClassName}
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  maxLength={80}
                  autoComplete="name"
                />
              </AuthField>

              <AuthField
                label={t('auth:username')}
                htmlFor="profile-edit-username"
                hint={t('auth:usernameHint')}
                error={
                  errorCode === 'invalid_username'
                    ? t('auth:usernameInvalid')
                    : errorCode === 'username_taken'
                      ? t('auth:usernameTaken')
                      : null
                }
              >
                <input
                  id="profile-edit-username"
                  className={authInputClassName}
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  maxLength={32}
                  autoComplete="username"
                  spellCheck={false}
                />
              </AuthField>

              <AuthField label={t('auth:bio')} htmlFor="profile-edit-bio">
                <textarea
                  id="profile-edit-bio"
                  className={`${authInputClassName} min-h-28 py-2`}
                  value={bio}
                  onChange={(e) => setBio(e.target.value)}
                  maxLength={500}
                />
              </AuthField>

              {errorCode &&
              errorCode !== 'invalid_username' &&
              errorCode !== 'username_taken' ? (
                <p className="text-sm text-[var(--color-danger)]" role="alert">
                  {t('auth:saveFailed')}
                </p>
              ) : null}

              <div className="flex flex-wrap justify-end gap-2 pt-2">
                <Button type="button" variant="outline" onClick={requestClose} disabled={saving}>
                  {t('social:editProfileCancel')}
                </Button>
                <Button type="submit" disabled={saving || !dirty}>
                  {saving ? t('auth:updating') : t('social:editProfileSave')}
                </Button>
              </div>
            </form>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>

      <ConfirmDialog
        open={discardOpen}
        onOpenChange={setDiscardOpen}
        title={t('social:editProfileUnsaved')}
        tone="danger"
        confirmLabel={t('social:editProfileCancel')}
        onConfirm={() => {
          clearLocalPreviews();
          setPendingAvatarFile(null);
          setPendingCoverFile(null);
          setDiscardOpen(false);
          onOpenChange(false);
        }}
      />
    </>
  );
}
