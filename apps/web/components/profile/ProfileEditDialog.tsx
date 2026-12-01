'use client';

import { useEffect, useRef, useState } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { useTranslation } from 'react-i18next';
import { X } from 'lucide-react';
import { AuthField, authInputClassName } from '@/components/auth/auth-field';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { UserAvatar } from '@/components/ui/user-avatar';
import { useToast } from '@/components/ui/toast';
import { useAuth } from '@/components/providers/AuthProvider';
import { updateAccountProfile } from '@/lib/account';
import { uploadImageFile } from '@/lib/cloudinary-upload';
import { cn } from '@/lib/utils';

type ProfileEditDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  initial: {
    displayName: string;
    username: string;
    bio: string;
    avatarUrl: string | null;
  };
  onSaved: (next: {
    displayName: string;
    username: string;
    bio: string;
    avatarUrl: string | null;
  }) => void;
};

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

  const [displayName, setDisplayName] = useState(initial.displayName);
  const [username, setUsername] = useState(initial.username);
  const [bio, setBio] = useState(initial.bio);
  const [avatarUrl, setAvatarUrl] = useState(initial.avatarUrl);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [errorCode, setErrorCode] = useState<string | null>(null);
  const [discardOpen, setDiscardOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    setDisplayName(initial.displayName);
    setUsername(initial.username);
    setBio(initial.bio);
    setAvatarUrl(initial.avatarUrl);
    setErrorCode(null);
  }, [open, initial.displayName, initial.username, initial.bio, initial.avatarUrl]);

  const dirty =
    displayName !== initial.displayName ||
    username !== initial.username ||
    bio !== initial.bio ||
    avatarUrl !== initial.avatarUrl;

  function requestClose() {
    if (dirty && !saving) {
      setDiscardOpen(true);
      return;
    }
    onOpenChange(false);
  }

  async function handleAvatar(file: File | undefined) {
    if (!file || !user) return;
    setUploading(true);
    setErrorCode(null);
    try {
      const uploaded = await uploadImageFile(file, `hiddengems/${user.id}/avatars`);
      setAvatarUrl(uploaded.secureUrl);
    } catch {
      setErrorCode('save_failed');
    } finally {
      setUploading(false);
    }
  }

  async function handleSave() {
    if (saving) return;
    setSaving(true);
    setErrorCode(null);
    const result = await updateAccountProfile({
      displayName,
      username,
      bio,
      avatarUrl,
    });
    setSaving(false);
    if (!result.ok) {
      setErrorCode(result.message);
      return;
    }
    await refreshProfile();
    const next = {
      displayName: displayName.trim() || username.trim().toLowerCase(),
      username: username.trim().toLowerCase(),
      bio: bio.trim(),
      avatarUrl,
    };
    onSaved(next);
    pushToast({ title: t('auth:profileSaved'), tone: 'success' });
    onOpenChange(false);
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
              'fixed top-1/2 left-1/2 z-[81] w-[min(100%-1.5rem,28rem)] -translate-x-1/2 -translate-y-1/2',
              'max-h-[min(90vh,40rem)] overflow-y-auto rounded-[var(--radius-lg)] border border-[var(--color-border)]',
              'bg-[var(--color-surface)] p-5 shadow-[var(--shadow-medium)] focus:outline-none sm:p-6',
            )}
            onEscapeKeyDown={(e) => {
              if (dirty) {
                e.preventDefault();
                setDiscardOpen(true);
              }
            }}
          >
            <div className="mb-5 flex items-start justify-between gap-3">
              <Dialog.Title className="text-base font-semibold text-[var(--color-ink)]">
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

            <div className="mb-6 flex items-center gap-4">
              <UserAvatar
                name={displayName || username}
                imageUrl={avatarUrl}
                size="lg"
                className="h-16 w-16 text-lg"
              />
              <div className="min-w-0 space-y-2">
                <input
                  ref={fileRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/gif"
                  className="sr-only"
                  onChange={(e) => void handleAvatar(e.target.files?.[0])}
                />
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={uploading || saving}
                  onClick={() => fileRef.current?.click()}
                >
                  {uploading ? t('social:avatarUploading') : t('social:changeAvatar')}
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
                <Button type="submit" disabled={saving || uploading || !dirty}>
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
          setDiscardOpen(false);
          onOpenChange(false);
        }}
      />
    </>
  );
}
