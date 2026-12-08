'use client';

import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { isUsernameValid } from '@hiddengems/core';
import { Camera, Loader2, Trash2 } from 'lucide-react';
import { AuthField, authInputClassName } from '@/components/auth/auth-field';
import { Button } from '@/components/ui/button';
import { useToast } from '@/components/ui/toast';
import { initialsFromName, UserAvatar } from '@/components/ui/user-avatar';
import { useAuth } from '@/components/providers/AuthProvider';
import { updateAccountProfile, type AccountProfile } from '@/lib/account';
import {
  assertImageFile,
  commitPendingUploads,
  destroyCloudinaryAssets,
  IMAGE_UPLOAD_ACCEPT,
  IMAGE_UPLOAD_MAX_MB,
  registerPendingUploads,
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

type Props = {
  initial: AccountProfile;
  onSaved: (next: AccountProfile) => void;
};

function revokeIfBlob(url: string | null | undefined) {
  if (url?.startsWith('blob:')) URL.revokeObjectURL(url);
}

export function SettingsProfileForm({ initial, onSaved }: Props) {
  const { t } = useTranslation(['auth', 'social', 'common']);
  const { user, refreshProfile } = useAuth();
  const { pushToast } = useToast();

  const avatarInputRef = useRef<HTMLInputElement>(null);
  const coverInputRef = useRef<HTMLInputElement>(null);
  const coverFrameRef = useRef<HTMLDivElement>(null);
  const avatarPreviewRef = useRef<string | null>(null);
  const coverPreviewRef = useRef<string | null>(null);
  const dragRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    origin: CoverFocal;
  } | null>(null);

  const parsedInitial = parseCoverFocal(initial.coverImageUrl);
  const [displayName, setDisplayName] = useState(initial.displayName ?? '');
  const [username, setUsername] = useState(initial.username);
  const [bio, setBio] = useState(initial.bio ?? '');
  const [avatarUrl, setAvatarUrl] = useState(initial.avatarUrl);
  const [coverSrc, setCoverSrc] = useState(parsedInitial.src || null);
  const [coverFocal, setCoverFocal] = useState<CoverFocal>(parsedInitial.focal);
  const [pendingAvatarFile, setPendingAvatarFile] = useState<File | null>(null);
  const [pendingCoverFile, setPendingCoverFile] = useState<File | null>(null);
  const [removeAvatar, setRemoveAvatar] = useState(false);
  const [removeCover, setRemoveCover] = useState(false);
  const [draggingCover, setDraggingCover] = useState(false);
  const [saving, setSaving] = useState(false);
  const [usernameError, setUsernameError] = useState<string | null>(null);

  useEffect(() => {
    const parsed = parseCoverFocal(initial.coverImageUrl);
    revokeIfBlob(avatarPreviewRef.current);
    revokeIfBlob(coverPreviewRef.current);
    avatarPreviewRef.current = null;
    coverPreviewRef.current = null;
    setDisplayName(initial.displayName ?? '');
    setUsername(initial.username);
    setBio(initial.bio ?? '');
    setAvatarUrl(initial.avatarUrl);
    setCoverSrc(parsed.src || null);
    setCoverFocal(parsed.focal);
    setPendingAvatarFile(null);
    setPendingCoverFile(null);
    setRemoveAvatar(false);
    setRemoveCover(false);
    setUsernameError(null);
  }, [initial]);

  useEffect(() => {
    return () => {
      revokeIfBlob(avatarPreviewRef.current);
      revokeIfBlob(coverPreviewRef.current);
    };
  }, []);

  const coverImageUrl = coverSrc ? withCoverFocal(coverSrc, coverFocal) : null;
  const initialCover = initial.coverImageUrl ?? null;
  const dirty =
    displayName !== (initial.displayName ?? '') ||
    username !== initial.username ||
    bio !== (initial.bio ?? '') ||
    Boolean(pendingAvatarFile) ||
    Boolean(pendingCoverFile) ||
    removeAvatar ||
    removeCover ||
    (!pendingCoverFile && !removeCover && coverImageUrl !== initialCover);

  function handleAvatar(file: File | undefined) {
    if (!file || !user || saving) return;
    try {
      assertImageFile(file);
    } catch {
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
    setCoverFocal({
      x: clampFocal(drag.origin.x - ((event.clientX - drag.startX) / rect.width) * 100),
      y: clampFocal(drag.origin.y - ((event.clientY - drag.startY) / rect.height) * 100),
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
    setUsernameError(null);
    if (!isUsernameValid(username)) {
      setUsernameError(t('auth:usernameInvalid'));
      return;
    }

    setSaving(true);
    const uploadedPublicIds: string[] = [];
    const previousAvatarId = extractCloudinaryPublicId(initial.avatarUrl);
    const previousCoverId = extractCloudinaryPublicId(parseCoverFocal(initial.coverImageUrl).src);
    let persisted = false;

    try {
      let nextAvatarUrl = removeAvatar ? null : initial.avatarUrl;
      let nextCoverSrc = removeCover ? null : parseCoverFocal(initial.coverImageUrl).src || null;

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
      } else if (!removeCover) {
        nextCoverSrc = coverSrc?.startsWith('blob:')
          ? parseCoverFocal(initial.coverImageUrl).src || null
          : coverSrc;
      }

      if (uploadedPublicIds.length > 0) {
        void registerPendingUploads(uploadedPublicIds);
      }

      const nextCoverImageUrl = nextCoverSrc ? withCoverFocal(nextCoverSrc, coverFocal) : null;
      const result = await updateAccountProfile({
        displayName,
        username,
        bio,
        avatarUrl: nextAvatarUrl,
        coverImageUrl: nextCoverImageUrl,
      });

      if (!result.ok) {
        await destroyCloudinaryAssets(uploadedPublicIds, { requireUnreferenced: true });
        if (result.message === 'username_taken') {
          setUsernameError(t('auth:usernameTaken'));
        } else if (result.message === 'invalid_username') {
          setUsernameError(t('auth:usernameInvalid'));
        } else {
          pushToast({ tone: 'error', title: t('auth:saveFailed') });
        }
        return;
      }

      persisted = true;
      void commitPendingUploads(uploadedPublicIds);

      const staleIds: string[] = [];
      if ((pendingAvatarFile || removeAvatar) && previousAvatarId) staleIds.push(previousAvatarId);
      if ((pendingCoverFile || removeCover) && previousCoverId) staleIds.push(previousCoverId);
      if (staleIds.length > 0) {
        void destroyCloudinaryAssets(staleIds, { requireUnreferenced: true });
      }

      await refreshProfile();
      revokeIfBlob(avatarPreviewRef.current);
      revokeIfBlob(coverPreviewRef.current);
      avatarPreviewRef.current = null;
      coverPreviewRef.current = null;
      setPendingAvatarFile(null);
      setPendingCoverFile(null);
      setRemoveAvatar(false);
      setRemoveCover(false);
      setAvatarUrl(nextAvatarUrl);
      setCoverSrc(nextCoverSrc);

      const next: AccountProfile = {
        ...initial,
        displayName: displayName.trim() || null,
        username: username.trim().toLowerCase(),
        bio: bio.trim() || null,
        avatarUrl: nextAvatarUrl,
        coverImageUrl: nextCoverImageUrl,
      };
      onSaved(next);
      pushToast({ title: t('auth:profileSaved'), tone: 'success' });
    } catch {
      if (!persisted) {
        await destroyCloudinaryAssets(uploadedPublicIds, { requireUnreferenced: true });
        pushToast({ tone: 'error', title: t('auth:saveFailed') });
      } else {
        pushToast({ title: t('auth:profileSaved'), tone: 'success' });
      }
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-5">
      <AuthField label={t('auth:fullName')} htmlFor="settings-display-name">
        <input
          id="settings-display-name"
          className={authInputClassName}
          value={displayName}
          onChange={(e) => setDisplayName(e.target.value)}
          maxLength={80}
          autoComplete="name"
          disabled={saving}
        />
      </AuthField>

      <AuthField
        label={t('auth:username')}
        htmlFor="settings-username"
        hint={t('auth:usernameHint')}
        error={usernameError}
      >
        <input
          id="settings-username"
          className={authInputClassName}
          value={username}
          onChange={(e) => setUsername(e.target.value)}
          autoComplete="username"
          disabled={saving}
          placeholder={t('auth:usernamePlaceholder')}
        />
      </AuthField>

      <AuthField label={t('auth:bio')} htmlFor="settings-bio">
        <textarea
          id="settings-bio"
          className={cn(authInputClassName, 'min-h-24 resize-y')}
          value={bio}
          onChange={(e) => setBio(e.target.value)}
          maxLength={500}
          disabled={saving}
          rows={4}
        />
      </AuthField>

      <div className="flex flex-col items-center gap-2 text-center">
        <p className="text-sm font-medium text-[var(--color-ink)]">{t('social:changeAvatar')}</p>
        <div className="group relative h-24 w-24 sm:h-28 sm:w-28">
          {avatarUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={avatarUrl}
              alt=""
              className="h-full w-full rounded-full object-cover ring-1 ring-[var(--color-border)]"
            />
          ) : (
            <UserAvatar
              name={displayName || username}
              imageUrl={null}
              size="lg"
              className="h-full w-full text-xl"
            />
          )}
          <input
            ref={avatarInputRef}
            type="file"
            accept={IMAGE_UPLOAD_ACCEPT}
            className="sr-only"
            onChange={(e) => {
              handleAvatar(e.target.files?.[0]);
              e.target.value = '';
            }}
          />
          {!saving ? (
            <div className="absolute inset-0 flex items-center justify-center rounded-full bg-black/50 opacity-0 transition-opacity group-hover:opacity-100 group-focus-within:opacity-100">
              <button
                type="button"
                disabled={saving}
                aria-label={t('social:changeAvatar')}
                className="flex h-10 w-10 items-center justify-center rounded-full text-white transition hover:bg-white/15"
                onClick={() => avatarInputRef.current?.click()}
              >
                <Camera className="h-5 w-5" aria-hidden />
              </button>
            </div>
          ) : null}
          {saving && pendingAvatarFile ? (
            <div className="absolute inset-0 flex items-center justify-center rounded-full bg-black/45">
              <Loader2 className="h-6 w-6 animate-spin text-white" aria-hidden />
            </div>
          ) : null}
          {!avatarUrl ? (
            <span className="sr-only">{initialsFromName(displayName || username)}</span>
          ) : null}
        </div>
        <p className="text-xs text-[var(--color-muted)]">
          {t('social:avatarUploadHint', { maxMb: IMAGE_UPLOAD_MAX_MB })}
        </p>
      </div>

      <div className="space-y-2">
        <p className="text-sm font-medium text-[var(--color-ink)]">{t('social:profileCover')}</p>
        <div
          ref={coverFrameRef}
          className={cn(
            'group relative aspect-[3/1] overflow-hidden rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface-soft)]',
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
                  'radial-gradient(ellipse at 20% 30%, rgba(168,217,108,0.28), transparent 55%), linear-gradient(135deg, #174C3C 0%, #242820 100%)',
              }}
              aria-hidden
            />
          )}
          <input
            ref={coverInputRef}
            type="file"
            accept={IMAGE_UPLOAD_ACCEPT}
            className="sr-only"
            onChange={(e) => {
              handleCover(e.target.files?.[0]);
              e.target.value = '';
            }}
          />
          {!saving ? (
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center gap-2 bg-black/40 opacity-0 transition-opacity group-hover:opacity-100 group-focus-within:opacity-100">
              <button
                type="button"
                disabled={saving}
                className="pointer-events-auto rounded-full bg-black/55 px-3 py-1.5 text-xs font-semibold text-white backdrop-blur-sm transition hover:bg-black/70"
                onClick={(e) => {
                  e.stopPropagation();
                  coverInputRef.current?.click();
                }}
                onPointerDown={(e) => e.stopPropagation()}
              >
                {t('social:changeCover')}
              </button>
              {coverSrc ? (
                <button
                  type="button"
                  disabled={saving}
                  aria-label={t('social:removeCover')}
                  className="pointer-events-auto flex h-8 w-8 items-center justify-center rounded-full bg-black/55 text-white backdrop-blur-sm transition hover:bg-black/70"
                  onClick={(e) => {
                    e.stopPropagation();
                    revokeIfBlob(coverPreviewRef.current);
                    coverPreviewRef.current = null;
                    setPendingCoverFile(null);
                    setCoverSrc(null);
                    setCoverFocal(defaultCoverFocal());
                    setRemoveCover(true);
                  }}
                  onPointerDown={(e) => e.stopPropagation()}
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden />
                </button>
              ) : null}
            </div>
          ) : null}
          {saving && pendingCoverFile ? (
            <div className="absolute inset-0 flex items-center justify-center bg-black/45">
              <Loader2 className="h-6 w-6 animate-spin text-white" aria-hidden />
            </div>
          ) : null}
        </div>
        {coverSrc && !saving ? (
          <p className="text-xs text-[var(--color-muted)]">{t('social:coverDragHint')}</p>
        ) : null}
      </div>

      <Button type="button" size="sm" disabled={saving || !dirty} onClick={() => void handleSave()}>
        {saving ? t('common:loading') : t('common:save')}
      </Button>
    </div>
  );
}
