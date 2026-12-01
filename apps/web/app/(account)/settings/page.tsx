'use client';

import { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslation } from 'react-i18next';
import { AccountShell } from '@/components/account/AccountShell';
import { PasswordFields } from '@/components/auth/PasswordFields';
import { UserIdentity } from '@/components/social/UserIdentity';
import { useAuth } from '@/components/providers/AuthProvider';
import { Button } from '@/components/ui/button';
import { useToast } from '@/components/ui/toast';
import { isPasswordValid } from '@hiddengems/core';
import { listBlockedUsers, unblockUser } from '@/lib/social/blocks';
import {
  getNotificationPreferences,
  updateNotificationPreferences,
} from '@/lib/social/notifications';
import type { PublicUserSummary } from '@/lib/social/types';

const LOCALES = [
  { code: 'en', label: 'English' },
  { code: 'fi', label: 'Suomi' },
  { code: 'sv', label: 'Svenska' },
  { code: 'vi', label: 'Tiếng Việt' },
] as const;

export default function SettingsPage() {
  const { t, i18n } = useTranslation(['auth', 'common', 'social']);
  const { updatePassword, signOut, user } = useAuth();
  const { pushToast } = useToast();
  const router = useRouter();
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [savingPassword, setSavingPassword] = useState(false);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [blocked, setBlocked] = useState<PublicUserSummary[]>([]);
  const [blockedLoading, setBlockedLoading] = useState(true);
  const [prefsLoading, setPrefsLoading] = useState(true);
  const [newFollowersPref, setNewFollowersPref] = useState(true);
  const [followedActivityPref, setFollowedActivityPref] = useState(true);
  const [prefsSaving, setPrefsSaving] = useState(false);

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

  async function saveNotificationPrefs(patch: {
    newFollowers?: boolean;
    followedActivity?: boolean;
  }) {
    setPrefsSaving(true);
    try {
      await updateNotificationPreferences(patch);
      pushToast({ tone: 'success', title: t('common:saved', { defaultValue: 'Saved' }) });
    } catch {
      pushToast({ tone: 'error', title: t('auth:loadFailed') });
    } finally {
      setPrefsSaving(false);
    }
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
    await signOut();
    router.replace('/');
  }

  return (
    <AccountShell title={t('common:settings')}>
      <div className="space-y-10">
        <section className="space-y-3">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-[var(--color-muted)]">
            {t('common:language')}
          </h2>
          <div className="flex flex-wrap gap-2">
            {LOCALES.map((locale) => (
              <Button
                key={locale.code}
                type="button"
                size="sm"
                variant={i18n.language.startsWith(locale.code) ? 'primary' : 'outline'}
                onClick={() => void i18n.changeLanguage(locale.code)}
              >
                {locale.label}
              </Button>
            ))}
          </div>
        </section>

        <section className="space-y-4">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-[var(--color-muted)]">
            {t('auth:updatePassword')}
          </h2>
          {user?.email ? (
            <p className="text-sm text-[var(--color-muted)]">{user.email}</p>
          ) : null}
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
        </section>

        <section className="space-y-4 border-t border-[var(--color-border)] pt-8">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-[var(--color-muted)]">
            {t('social:socialSettings')}
          </h2>
          <div className="space-y-3 rounded-[var(--radius-md)] border border-[var(--color-border)] p-4">
            <h3 className="text-sm font-semibold text-[var(--color-ink)]">{t('social:privacySettings')}</h3>
            <p className="text-sm text-[var(--color-muted)]">{t('social:privacyProfilesPublic')}</p>
            <p className="text-sm text-[var(--color-muted)]">{t('social:privacySavedPrivate')}</p>
          </div>

          <div className="space-y-3">
            <h3 className="text-sm font-semibold text-[var(--color-ink)]">{t('social:notificationPrefs')}</h3>
            {prefsLoading ? (
              <p className="text-sm text-[var(--color-muted)]">{t('common:loading')}</p>
            ) : (
              <div className="space-y-2">
                <label className="flex cursor-pointer items-center gap-3 text-sm text-[var(--color-body)]">
                  <input
                    type="checkbox"
                    checked={newFollowersPref}
                    disabled={prefsSaving}
                    onChange={(e) => {
                      const next = e.target.checked;
                      setNewFollowersPref(next);
                      void saveNotificationPrefs({ newFollowers: next });
                    }}
                  />
                  {t('social:prefNewFollowers')}
                </label>
                <label className="flex cursor-pointer items-center gap-3 text-sm text-[var(--color-body)]">
                  <input
                    type="checkbox"
                    checked={followedActivityPref}
                    disabled={prefsSaving}
                    onChange={(e) => {
                      const next = e.target.checked;
                      setFollowedActivityPref(next);
                      void saveNotificationPrefs({ followedActivity: next });
                    }}
                  />
                  {t('social:prefFollowedActivity')}
                </label>
              </div>
            )}
          </div>

          <div className="space-y-3">
            <h3 className="text-sm font-semibold text-[var(--color-ink)]">{t('social:blockedUsers')}</h3>
            <p className="text-xs text-[var(--color-muted)]">{t('social:blockedUsersHint')}</p>
            {blockedLoading ? (
              <p className="text-sm text-[var(--color-muted)]">{t('common:loading')}</p>
            ) : blocked.length === 0 ? (
              <p className="text-sm text-[var(--color-muted)]">{t('social:blockedUsersEmpty')}</p>
            ) : (
              <ul className="divide-y divide-[var(--color-border)] rounded-[var(--radius-md)] border border-[var(--color-border)] px-3">
                {blocked.map((person) => (
                  <li key={person.id} className="flex items-center justify-between gap-3 py-3">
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
                      onClick={() => {
                        void unblockUser(person.id)
                          .then(() => {
                            pushToast({ tone: 'success', title: t('social:unblockSuccess') });
                            void loadSocialSettings();
                          })
                          .catch(() => pushToast({ tone: 'error', title: t('social:blockFailed') }));
                      }}
                    >
                      {t('social:unblock')}
                    </Button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>

        <section className="space-y-3 border-t border-[var(--color-border)] pt-8">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-[var(--color-muted)]">
            {t('common:signOut')}
          </h2>
          <Button type="button" variant="outline" onClick={() => void handleSignOut()}>
            {t('common:signOut')}
          </Button>
        </section>
      </div>
    </AccountShell>
  );
}
