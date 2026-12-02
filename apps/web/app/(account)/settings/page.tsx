'use client';

import Link from 'next/link';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslation } from 'react-i18next';
import { Download, Trash2 } from 'lucide-react';
import { isPasswordValid, isUsernameValid } from '@hiddengems/core';
import { AccountShell } from '@/components/account/AccountShell';
import { AuthField, authInputClassName } from '@/components/auth/auth-field';
import { PasswordFields } from '@/components/auth/PasswordFields';
import { useAppChrome } from '@/components/providers/AppProviders';
import { useAuth } from '@/components/providers/AuthProvider';
import { DeleteAccountDialog } from '@/components/settings/DeleteAccountDialog';
import { PrefToggle } from '@/components/settings/PrefToggle';
import { SettingsNav, type SettingsSectionId } from '@/components/settings/SettingsNav';
import { SettingsSection } from '@/components/settings/SettingsSection';
import { UserIdentity } from '@/components/social/UserIdentity';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { useToast } from '@/components/ui/toast';
import { updateAccountProfile } from '@/lib/account';
import { listBlockedUsers, unblockUser } from '@/lib/social/blocks';
import {
  getNotificationPreferences,
  updateNotificationPreferences,
} from '@/lib/social/notifications';
import type { PublicUserSummary } from '@/lib/social/types';
import { cn } from '@/lib/utils';

export default function SettingsPage() {
  const { t } = useTranslation(['auth', 'common', 'social']);
  const { updatePassword, signOut, user, profile, refreshProfile } = useAuth();
  const { themePreference, setThemePreference } = useAppChrome();
  const { pushToast } = useToast();
  const router = useRouter();

  const [active, setActive] = useState<SettingsSectionId>('account');
  const [usernameDraft, setUsernameDraft] = useState(profile?.username ?? '');
  const [savingUsername, setSavingUsername] = useState(false);
  const [usernameError, setUsernameError] = useState<string | null>(null);
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [savingPassword, setSavingPassword] = useState(false);
  const [passwordError, setPasswordError] = useState<string | null>(null);

  useEffect(() => {
    setUsernameDraft(profile?.username ?? '');
  }, [profile?.username]);

  const [blocked, setBlocked] = useState<PublicUserSummary[]>([]);
  const [blockedLoading, setBlockedLoading] = useState(true);
  const [unblockTarget, setUnblockTarget] = useState<PublicUserSummary | null>(null);
  const [unblocking, setUnblocking] = useState(false);

  const [prefsLoading, setPrefsLoading] = useState(true);
  const [newFollowersPref, setNewFollowersPref] = useState(true);
  const [followedActivityPref, setFollowedActivityPref] = useState(true);
  const [prefsSaving, setPrefsSaving] = useState(false);

  const [signOutOpen, setSignOutOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);

  const [exporting, setExporting] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const providers = useMemo(() => {
    const list = (user?.identities ?? []).map((identity) => identity.provider);
    return [...new Set(list)];
  }, [user]);

  const hasPasswordProvider = providers.includes('email');

  const sections = useMemo(
    () =>
      [
        { id: 'account' as const, label: t('auth:settingsAccount') },
        { id: 'security' as const, label: t('auth:settingsSecurity') },
        { id: 'social' as const, label: t('auth:settingsSocial') },
        { id: 'notifications' as const, label: t('auth:settingsNotifications') },
        { id: 'appearance' as const, label: t('auth:settingsAppearance') },
        { id: 'data' as const, label: t('auth:settingsData') },
      ] satisfies { id: SettingsSectionId; label: string }[],
    [t],
  );

  const loadSocialSettings = useCallback(async () => {
    setBlockedLoading(true);
    setPrefsLoading(true);
    try {
      const [blockedUsers, prefs] = await Promise.all([
        listBlockedUsers(),
        getNotificationPreferences(),
      ]);
      setBlocked(blockedUsers);
      setNewFollowersPref(prefs.newFollowers);
      setFollowedActivityPref(prefs.followedActivity);
    } catch {
      setBlocked([]);
    } finally {
      setBlockedLoading(false);
      setPrefsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadSocialSettings();
  }, [loadSocialSettings]);

  useEffect(() => {
    const el = document.getElementById(`settings-${active}`);
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, [active]);

  async function saveNotificationPrefs(patch: {
    newFollowers?: boolean;
    followedActivity?: boolean;
  }) {
    setPrefsSaving(true);
    try {
      await updateNotificationPreferences(patch);
      pushToast({ tone: 'success', title: t('common:saved') });
    } catch {
      pushToast({ tone: 'error', title: t('auth:loadFailed') });
      await loadSocialSettings();
    } finally {
      setPrefsSaving(false);
    }
  }

  async function handleUsernameUpdate() {
    setUsernameError(null);
    if (!isUsernameValid(usernameDraft)) {
      setUsernameError(t('auth:usernameInvalid'));
      return;
    }
    if (usernameDraft.trim().toLowerCase() === profile?.username) {
      return;
    }
    setSavingUsername(true);
    const result = await updateAccountProfile({ username: usernameDraft });
    setSavingUsername(false);
    if (!result.ok) {
      setUsernameError(
        result.message === 'username_taken'
          ? t('auth:usernameTaken')
          : result.message === 'invalid_username'
            ? t('auth:usernameInvalid')
            : t('auth:saveFailed'),
      );
      return;
    }
    await refreshProfile();
    pushToast({ tone: 'success', title: t('auth:profileSaved') });
  }

  async function handlePasswordUpdate() {
    setPasswordError(null);
    if (!isPasswordValid(password)) {
      setPasswordError(t('auth:passwordInvalid'));
      return;
    }
    if (password !== confirmPassword) {
      setPasswordError(t('auth:passwordsDoNotMatch'));
      return;
    }
    setSavingPassword(true);
    const result = await updatePassword(password);
    setSavingPassword(false);
    if (result.error) {
      setPasswordError(result.error);
      return;
    }
    setPassword('');
    setConfirmPassword('');
    pushToast({ title: t('auth:passwordUpdated'), tone: 'success' });
  }

  async function handleSignOut() {
    setSigningOut(true);
    try {
      await signOut();
      setSignOutOpen(false);
      router.replace('/');
    } finally {
      setSigningOut(false);
    }
  }

  async function handleExport() {
    setExporting(true);
    try {
      const res = await fetch('/api/account/export');
      if (!res.ok) throw new Error('export_failed');
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download =
        res.headers.get('Content-Disposition')?.match(/filename="(.+)"/)?.[1] ??
        'hiddengems-export.json';
      a.click();
      URL.revokeObjectURL(url);
      pushToast({ tone: 'success', title: t('auth:exportSuccess') });
    } catch {
      pushToast({ tone: 'error', title: t('auth:exportFailed') });
    } finally {
      setExporting(false);
    }
  }

  async function handleDeleteAccount() {
    setDeleting(true);
    try {
      const res = await fetch('/api/account/delete', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ confirmationPhrase: 'DELETE' }),
      });
      if (!res.ok) throw new Error('delete_failed');
      await signOut();
      setDeleteOpen(false);
      pushToast({ tone: 'success', title: t('auth:deleteAccountSuccess') });
      router.replace('/');
    } catch {
      pushToast({ tone: 'error', title: t('auth:deleteAccountFailed') });
    } finally {
      setDeleting(false);
    }
  }

  return (
    <AccountShell
      title={t('common:settings')}
      description={t('auth:settingsDescription')}
      wide
    >
      <div className="flex flex-col gap-6 lg:flex-row lg:gap-10">
        <SettingsNav sections={sections} active={active} onSelect={setActive} />

        <div className="min-w-0 flex-1 space-y-6">
          <SettingsSection
            id="settings-account"
            title={t('auth:settingsAccount')}
            description={t('auth:settingsAccountBody')}
          >
            <dl className="space-y-3 text-sm">
              <div className="flex flex-wrap justify-between gap-2">
                <dt className="text-[var(--color-muted)]">{t('auth:email')}</dt>
                <dd className="font-medium text-[var(--color-ink)]">{user?.email ?? '—'}</dd>
              </div>
              {user?.created_at ? (
                <div className="flex flex-wrap justify-between gap-2">
                  <dt className="text-[var(--color-muted)]">{t('auth:memberSince')}</dt>
                  <dd className="font-medium text-[var(--color-ink)]">
                    {new Date(user.created_at).toLocaleDateString()}
                  </dd>
                </div>
              ) : null}
            </dl>

            <div className="mt-5 space-y-3 border-t border-[var(--color-border)] pt-5">
              <AuthField
                label={t('auth:username')}
                htmlFor="settings-username"
                hint={t('auth:usernameHint')}
                error={usernameError}
              >
                <input
                  id="settings-username"
                  type="text"
                  autoComplete="username"
                  value={usernameDraft}
                  onChange={(e) => setUsernameDraft(e.target.value)}
                  placeholder={t('auth:usernamePlaceholder')}
                  className={authInputClassName}
                />
              </AuthField>
              <Button
                type="button"
                size="sm"
                disabled={
                  savingUsername ||
                  !isUsernameValid(usernameDraft) ||
                  usernameDraft.trim().toLowerCase() === (profile?.username ?? '')
                }
                onClick={() => void handleUsernameUpdate()}
              >
                {savingUsername ? t('auth:updating') : t('auth:updateUsername')}
              </Button>
              <p className="text-xs text-[var(--color-muted)]">{t('auth:usernameUpdateHint')}</p>
            </div>

            <div className="mt-5 flex flex-wrap gap-2">
              <Button asChild size="sm" variant="outline">
                <Link href="/profile">{t('auth:myProfile')}</Link>
              </Button>
              <Button asChild size="sm" variant="outline">
                <Link href="/profile?tab=collections">{t('auth:myCollections')}</Link>
              </Button>
            </div>
          </SettingsSection>

          <SettingsSection
            id="settings-security"
            title={t('auth:settingsSecurity')}
            description={t('auth:settingsSecurityBody')}
          >
            <div className="space-y-3">
              <h3 className="text-sm font-semibold text-[var(--color-ink)]">
                {t('auth:connectedProviders')}
              </h3>
              <ul className="flex flex-wrap gap-2">
                {providers.length === 0 ? (
                  <li className="text-sm text-[var(--color-muted)]">—</li>
                ) : (
                  providers.map((provider) => (
                    <li
                      key={provider}
                      className="rounded-full bg-[var(--color-surface-soft)] px-3 py-1 text-xs font-semibold capitalize text-[var(--color-body)]"
                    >
                      {provider}
                    </li>
                  ))
                )}
              </ul>
            </div>

            {hasPasswordProvider || providers.length === 0 ? (
              <div className="mt-6 space-y-4 border-t border-[var(--color-border)] pt-6">
                <h3 className="text-sm font-semibold text-[var(--color-ink)]">
                  {t('auth:updatePassword')}
                </h3>
                <PasswordFields
                  password={password}
                  confirmPassword={confirmPassword}
                  onPasswordChange={setPassword}
                  onConfirmChange={setConfirmPassword}
                  showConfirm
                />
                {passwordError ? (
                  <p className="text-sm text-[var(--color-danger)]" role="alert">
                    {passwordError}
                  </p>
                ) : null}
                <Button
                  type="button"
                  disabled={savingPassword || !password}
                  onClick={() => void handlePasswordUpdate()}
                >
                  {savingPassword ? t('auth:updating') : t('auth:updatePassword')}
                </Button>
              </div>
            ) : (
              <p className="mt-6 text-sm text-[var(--color-muted)]">
                {t('auth:passwordManagedByProvider')}
              </p>
            )}

            <div className="mt-6 border-t border-[var(--color-border)] pt-6">
              <Button type="button" variant="outline" onClick={() => setSignOutOpen(true)}>
                {t('common:signOut')}
              </Button>
            </div>
          </SettingsSection>

          <SettingsSection
            id="settings-social"
            title={t('auth:settingsSocial')}
            description={t('auth:settingsSocialBody')}
          >
            <div className="space-y-3 rounded-[var(--radius-sm)] bg-[var(--color-surface-soft)] p-4">
              <h3 className="text-sm font-semibold text-[var(--color-ink)]">
                {t('social:privacySettings')}
              </h3>
              <p className="text-sm text-[var(--color-body)]">{t('social:privacyProfilesPublic')}</p>
              <p className="text-sm text-[var(--color-body)]">{t('social:privacySavedPrivate')}</p>
              <p className="text-xs text-[var(--color-muted)]">{t('auth:privacyModelNote')}</p>
            </div>

            <div className="mt-6 space-y-3">
              <h3 className="text-sm font-semibold text-[var(--color-ink)]">
                {t('social:blockedUsers')}
              </h3>
              <p className="text-xs text-[var(--color-muted)]">{t('social:blockedUsersHint')}</p>
              {blockedLoading ? (
                <p className="text-sm text-[var(--color-muted)]">{t('common:loading')}</p>
              ) : blocked.length === 0 ? (
                <p className="text-sm text-[var(--color-muted)]">{t('social:blockedUsersEmpty')}</p>
              ) : (
                <ul className="divide-y divide-[var(--color-border)] overflow-hidden rounded-[var(--radius-sm)] border border-[var(--color-border)]">
                  {blocked.map((person) => (
                    <li
                      key={person.id}
                      className="flex items-center justify-between gap-3 px-3 py-3"
                    >
                      <UserIdentity
                        username={person.username}
                        displayName={person.displayName}
                        avatarUrl={person.avatarUrl}
                        size="sm"
                      />
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => setUnblockTarget(person)}
                      >
                        {t('social:unblock')}
                      </Button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </SettingsSection>

          <SettingsSection
            id="settings-notifications"
            title={t('auth:settingsNotifications')}
            description={t('auth:settingsNotificationsBody')}
          >
            {prefsLoading ? (
              <p className="text-sm text-[var(--color-muted)]">{t('common:loading')}</p>
            ) : (
              <div className="space-y-1 divide-y divide-[var(--color-border)]">
                <div className="pb-3">
                  <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-[var(--color-muted)]">
                    {t('auth:notifCategorySocial')}
                  </p>
                  <PrefToggle
                    id="pref-new-followers"
                    label={t('social:prefNewFollowers')}
                    description={t('auth:prefNewFollowersHint')}
                    checked={newFollowersPref}
                    disabled={prefsSaving}
                    onCheckedChange={(next) => {
                      setNewFollowersPref(next);
                      void saveNotificationPrefs({ newFollowers: next });
                    }}
                  />
                  <PrefToggle
                    id="pref-followed-activity"
                    label={t('social:prefFollowedActivity')}
                    description={t('auth:prefFollowedActivityHint')}
                    checked={followedActivityPref}
                    disabled={prefsSaving}
                    onCheckedChange={(next) => {
                      setFollowedActivityPref(next);
                      void saveNotificationPrefs({ followedActivity: next });
                    }}
                  />
                </div>
                <div className="pt-3">
                  <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-[var(--color-muted)]">
                    {t('auth:notifCategoryModeration')}
                  </p>
                  <p className="text-sm text-[var(--color-muted)]">
                    {t('auth:moderationNotifsAlwaysOn')}
                  </p>
                </div>
              </div>
            )}
          </SettingsSection>

          <SettingsSection
            id="settings-appearance"
            title={t('auth:settingsAppearance')}
            description={t('auth:settingsAppearanceBody')}
          >
            <div className="grid gap-2 sm:grid-cols-3">
              {(
                [
                  { id: 'light' as const, label: t('common:themeLight') },
                  { id: 'dark' as const, label: t('common:themeDark') },
                  { id: 'system' as const, label: t('common:themeSystem') },
                ] as const
              ).map((option) => (
                <button
                  key={option.id}
                  type="button"
                  onClick={() => setThemePreference(option.id)}
                  className={cn(
                    'rounded-[var(--radius-sm)] border px-3 py-3 text-sm font-semibold transition',
                    themePreference === option.id
                      ? 'border-[var(--color-primary)] bg-[var(--color-primary-soft)] text-[var(--color-primary)]'
                      : 'border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-body)] hover:border-[var(--color-border-strong)]',
                  )}
                >
                  {option.label}
                </button>
              ))}
            </div>
            <p className="mt-3 text-xs text-[var(--color-muted)]">{t('auth:languageInNavbar')}</p>
          </SettingsSection>

          <SettingsSection
            id="settings-data"
            title={t('auth:settingsData')}
            description={t('auth:settingsDataBody')}
            danger
          >
            <div className="space-y-4">
              <div className="rounded-[var(--radius-sm)] border border-[var(--color-border)] p-4">
                <h3 className="text-sm font-semibold text-[var(--color-ink)]">
                  {t('auth:exportData')}
                </h3>
                <p className="mt-1 text-sm text-[var(--color-muted)]">{t('auth:exportDataBody')}</p>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="mt-3"
                  disabled={exporting}
                  onClick={() => void handleExport()}
                >
                  <Download className="h-3.5 w-3.5" aria-hidden />
                  {exporting ? t('common:loading') : t('auth:exportData')}
                </Button>
              </div>

              <div className="rounded-[var(--radius-sm)] border border-[var(--color-danger)]/35 bg-[var(--color-danger-soft)]/40 p-4">
                <h3 className="text-sm font-semibold text-[var(--color-danger)]">
                  {t('auth:deleteAccount')}
                </h3>
                <p className="mt-1 text-sm text-[var(--color-body)]">
                  {t('auth:deleteAccountBody')}
                </p>
                <Button
                  type="button"
                  size="sm"
                  className="mt-3 bg-[var(--color-danger)] hover:bg-[var(--color-danger)]/90"
                  onClick={() => setDeleteOpen(true)}
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden />
                  {t('auth:deleteAccount')}
                </Button>
              </div>
            </div>
          </SettingsSection>
        </div>
      </div>

      <ConfirmDialog
        open={signOutOpen}
        onOpenChange={setSignOutOpen}
        title={t('auth:signOutConfirmTitle')}
        description={t('auth:signOutConfirmBody')}
        confirmLabel={t('common:signOut')}
        confirming={signingOut}
        onConfirm={() => void handleSignOut()}
      />

      <ConfirmDialog
        open={unblockTarget != null}
        onOpenChange={(open) => {
          if (!open) setUnblockTarget(null);
        }}
        title={t('social:unblock')}
        description={
          unblockTarget
            ? t('auth:unblockConfirmBody', { name: unblockTarget.displayName })
            : undefined
        }
        confirmLabel={t('social:unblock')}
        confirming={unblocking}
        onConfirm={async () => {
          if (!unblockTarget) return;
          setUnblocking(true);
          try {
            await unblockUser(unblockTarget.id);
            pushToast({ tone: 'success', title: t('social:unblockSuccess') });
            setUnblockTarget(null);
            await loadSocialSettings();
          } catch {
            pushToast({ tone: 'error', title: t('social:blockFailed') });
          } finally {
            setUnblocking(false);
          }
        }}
      />

      <DeleteAccountDialog
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        confirming={deleting}
        onConfirm={() => void handleDeleteAccount()}
      />
    </AccountShell>
  );
}
