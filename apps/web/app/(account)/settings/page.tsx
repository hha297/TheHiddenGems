'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useTranslation } from 'react-i18next';
import {
  ArrowLeft,
  Bell,
  Compass,
  Download,
  HelpCircle,
  Layers3,
  LogOut,
  MapPinned,
  Palette,
  Shield,
  Trash2,
  UserRound,
  Users,
} from 'lucide-react';
import { isPasswordValid } from '@hiddengems/core';
import { AccountShell } from '@/components/account/AccountShell';
import { PasswordFields } from '@/components/auth/PasswordFields';
import { LocaleSwitcher } from '@/components/layout/LocaleSwitcher';
import { useAppChrome } from '@/components/providers/AppProviders';
import { useAuth } from '@/components/providers/AuthProvider';
import { ConnectedProvidersList } from '@/components/settings/ConnectedProvidersList';
import { DeleteAccountDialog } from '@/components/settings/DeleteAccountDialog';
import { PrefToggle } from '@/components/settings/PrefToggle';
import { SettingsHubList, type SettingsHubItem } from '@/components/settings/SettingsHubList';
import { type SettingsSectionId } from '@/components/settings/SettingsNav';
import { SettingsProfileForm } from '@/components/settings/SettingsProfileForm';
import { SettingsSection } from '@/components/settings/SettingsSection';
import { UserIdentity } from '@/components/social/UserIdentity';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { useToast } from '@/components/ui/toast';
import {
  fetchAccountProfile,
  type AccountProfile,
} from '@/lib/account';
import {
  readLocationOptIn,
  writeLocationOptIn,
} from '@/lib/map-interactions';
import {
  readDistanceUnitPreference,
  readMapStylePreference,
  writeDistanceUnitPreference,
  writeMapStylePreference,
  type DistanceUnit,
} from '@/lib/map-preferences';
import { listBlockedUsers, unblockUser } from '@/lib/social/blocks';
import {
  getNotificationPreferences,
  updateNotificationPreferences,
} from '@/lib/social/notifications';
import type { PublicUserSummary } from '@/lib/social/types';
import { clearViewportPlacesCache } from '@/lib/viewport-places-cache';
import { cn } from '@/lib/utils';
import type { MapStyleId } from '@hiddengems/types';

function SettingsLinkRow({
  href,
  title,
  description,
}: {
  href: string;
  title: string;
  description?: string;
}) {
  return (
    <Link
      href={href}
      className="flex min-h-11 items-start justify-between gap-3 rounded-[var(--radius-sm)] border border-[var(--color-border)] px-3 py-2.5 transition hover:bg-[var(--color-surface-soft)]"
    >
      <span className="min-w-0">
        <span className="block text-sm font-semibold text-[var(--color-ink)]">{title}</span>
        {description ? (
          <span className="mt-0.5 block text-xs leading-snug text-[var(--color-muted)]">
            {description}
          </span>
        ) : null}
      </span>
      <ArrowLeft className="mt-0.5 h-4 w-4 shrink-0 rotate-180 text-[var(--color-muted)]" aria-hidden />
    </Link>
  );
}

export default function SettingsPage() {
  const { t } = useTranslation(['auth', 'common', 'social']);
  const {
    updatePassword,
    linkOAuthProvider,
    unlinkOAuthProvider,
    signOutOtherSessions,
    signOut,
    user,
    refreshUser,
  } = useAuth();
  const { themePreference, setThemePreference, locale, setLocale } = useAppChrome();
  const { pushToast } = useToast();
  const router = useRouter();

  const [active, setActive] = useState<SettingsSectionId | null>(null);
  const [accountProfile, setAccountProfile] = useState<AccountProfile | null>(null);
  const [accountProfileLoading, setAccountProfileLoading] = useState(false);
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [savingPassword, setSavingPassword] = useState(false);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [providerBusy, setProviderBusy] = useState<string | null>(null);
  const [signOutOthersOpen, setSignOutOthersOpen] = useState(false);
  const [signingOutOthers, setSigningOutOthers] = useState(false);

  useEffect(() => {
    if (active !== 'account') return;
    let cancelled = false;
    setAccountProfileLoading(true);
    void fetchAccountProfile()
      .then((data) => {
        if (!cancelled) setAccountProfile(data);
      })
      .finally(() => {
        if (!cancelled) setAccountProfileLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [active]);

  const [blocked, setBlocked] = useState<PublicUserSummary[]>([]);
  const [blockedLoading, setBlockedLoading] = useState(true);
  const [unblockTarget, setUnblockTarget] = useState<PublicUserSummary | null>(null);
  const [unblocking, setUnblocking] = useState(false);

  const [prefsLoading, setPrefsLoading] = useState(true);
  const [newFollowersPref, setNewFollowersPref] = useState(true);
  const [followedActivityPref, setFollowedActivityPref] = useState(true);
  const [contributionLikesPref, setContributionLikesPref] = useState(true);
  const [contributionCommentsPref, setContributionCommentsPref] = useState(true);
  const [placeContributionsPref, setPlaceContributionsPref] = useState(true);
  const [prefsSaving, setPrefsSaving] = useState(false);

  const [locationOptIn, setLocationOptIn] = useState(false);
  const [mapStylePref, setMapStylePref] = useState<MapStyleId>('standard');
  const [distanceUnit, setDistanceUnit] = useState<DistanceUnit>('km');
  useEffect(() => {
    setLocationOptIn(readLocationOptIn());
    setMapStylePref(readMapStylePreference('standard'));
    setDistanceUnit(readDistanceUnitPreference('km'));
  }, []);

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

  const accountItems = useMemo(
    () =>
      [
        {
          id: 'account',
          label: t('auth:settingsAccount'),
          description: t('auth:settingsAccountBody'),
          icon: UserRound,
        },
        {
          id: 'security',
          label: t('auth:settingsSecurity'),
          description: t('auth:settingsSecurityBody'),
          icon: Shield,
        },
        {
          id: 'social',
          label: t('auth:settingsSocial'),
          description: t('auth:settingsSocialBody'),
          icon: Users,
        },
        {
          id: 'data',
          label: t('auth:settingsData'),
          description: t('auth:settingsDataBody'),
          icon: Download,
        },
      ] satisfies SettingsHubItem[],
    [t],
  );

  const experienceItems = useMemo(
    () =>
      [
        {
          id: 'notifications',
          label: t('auth:settingsNotifications'),
          description: t('auth:settingsNotificationsBody'),
          icon: Bell,
        },
        {
          id: 'appearance',
          label: t('auth:settingsAppearance'),
          description: t('auth:settingsAppearanceBody'),
          icon: Palette,
        },
        {
          id: 'map',
          label: t('auth:settingsMap'),
          description: t('auth:settingsMapBody'),
          icon: MapPinned,
        },
        {
          id: 'content',
          label: t('auth:settingsContent'),
          description: t('auth:settingsContentBody'),
          icon: Layers3,
        },
      ] satisfies SettingsHubItem[],
    [t],
  );

  const supportItems = useMemo(
    () =>
      [
        {
          id: 'help',
          label: t('auth:settingsHelp'),
          description: t('auth:settingsHelpBody'),
          icon: HelpCircle,
        },
      ] satisfies SettingsHubItem[],
    [t],
  );

  const allHubItems = useMemo(
    () => [...accountItems, ...experienceItems, ...supportItems],
    [accountItems, experienceItems, supportItems],
  );
  const activeMeta = active ? allHubItems.find((item) => item.id === active) : null;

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
      setContributionLikesPref(prefs.contributionLikes);
      setContributionCommentsPref(prefs.contributionComments);
      setPlaceContributionsPref(prefs.placeContributions);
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
    contributionLikes?: boolean;
    contributionComments?: boolean;
    placeContributions?: boolean;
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

  async function handleLinkProvider(provider: 'google' | 'github') {
    setProviderBusy(provider);
    const result = await linkOAuthProvider(provider);
    setProviderBusy(null);
    if (result.error) {
      pushToast({ tone: 'error', title: t('auth:linkProviderFailed') });
    }
  }

  async function handleUnlinkProvider(provider: string) {
    setProviderBusy(provider);
    const result = await unlinkOAuthProvider(provider);
    setProviderBusy(null);
    if (result.error) {
      pushToast({
        tone: 'error',
        title:
          result.code === 'last_method'
            ? t('auth:cannotUnlinkLastMethod')
            : t('auth:unlinkProviderFailed'),
      });
      return;
    }
    await refreshUser();
    pushToast({ tone: 'success', title: t('auth:unlinkProviderSuccess') });
  }

  async function handleSignOutOthers() {
    setSigningOutOthers(true);
    try {
      const result = await signOutOtherSessions();
      if (result.error) {
        pushToast({ tone: 'error', title: t('auth:settingsSignOutOthersFailed') });
        return;
      }
      setSignOutOthersOpen(false);
      pushToast({ tone: 'success', title: t('auth:settingsSignOutOthersDone') });
    } finally {
      setSigningOutOthers(false);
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

  function handleClearLocation() {
    writeLocationOptIn(false);
    setLocationOptIn(false);
    pushToast({ tone: 'success', title: t('auth:settingsClearLocationDone') });
  }

  function handleClearMapCache() {
    clearViewportPlacesCache();
    pushToast({ tone: 'success', title: t('auth:settingsClearMapCacheDone') });
  }

  function handleClearLocalData() {
    clearViewportPlacesCache();
    writeLocationOptIn(false);
    setLocationOptIn(false);
    pushToast({ tone: 'success', title: t('auth:settingsClearLocalDataDone') });
  }

  return (
    <AccountShell
      title={t('common:settings')}
      description={t('auth:settingsDescription')}
      narrow
    >
      <div className="w-full min-w-0 space-y-5">
        {active === null ? (
          <>
            <SettingsHubList
              title={t('auth:settingsGroupAccount')}
              items={accountItems}
              onSelect={setActive}
            />
            <SettingsHubList
              title={t('auth:settingsGroupExperience')}
              items={experienceItems}
              onSelect={setActive}
            />
            <SettingsHubList
              title={t('auth:settingsGroupSupport')}
              items={supportItems}
              onSelect={setActive}
            />
            <div className="w-full overflow-hidden rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)]">
              <p className="border-b border-[var(--color-border)] px-4 py-2.5 text-xs font-semibold uppercase tracking-wide text-[var(--color-muted)]">
                {t('auth:settingsAccountActions')}
              </p>
              <Button
                type="button"
                variant="ghost"
                className="h-12 w-full justify-start gap-3 rounded-none px-4 text-[var(--color-danger)] hover:bg-[var(--color-danger-soft)] hover:text-[var(--color-danger)]"
                onClick={() => setSignOutOpen(true)}
              >
                <LogOut className="h-4 w-4" aria-hidden />
                {t('common:signOut')}
              </Button>
            </div>
          </>
        ) : (
          <div className="min-w-0 space-y-5">
            <button
              type="button"
              onClick={() => setActive(null)}
              className="inline-flex min-h-10 items-center gap-2 text-sm font-medium text-[var(--color-body)] hover:text-[var(--color-primary)]"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden />
              {t('auth:settingsBack')}
            </button>

            {active === 'account' ? (
              <SettingsSection
                id="settings-account"
                title={activeMeta?.label ?? t('auth:settingsAccount')}
                description={activeMeta?.description}
              >
                <dl className="space-y-3 text-sm">
                  <div className="flex flex-wrap justify-between gap-2">
                    <dt className="text-[var(--color-muted)]">{t('auth:email')}</dt>
                    <dd className="font-medium text-[var(--color-ink)]">{user?.email ?? '—'}</dd>
                  </div>
                  <div className="flex flex-wrap justify-between gap-2">
                    <dt className="text-[var(--color-muted)]">{t('auth:settingsEmailStatus')}</dt>
                    <dd className="font-medium text-[var(--color-ink)]">
                      {user?.email_confirmed_at
                        ? t('auth:settingsEmailVerified')
                        : t('auth:settingsEmailUnverified')}
                    </dd>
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
                  <p className="text-sm font-semibold text-[var(--color-ink)]">
                    {t('auth:settingsProfileSection')}
                  </p>
                  <p className="text-xs text-[var(--color-muted)]">
                    {t('auth:settingsEditProfileHint')}
                  </p>

                  {accountProfileLoading && !accountProfile ? (
                    <p className="text-sm text-[var(--color-muted)]">{t('common:loading')}</p>
                  ) : accountProfile ? (
                    <SettingsProfileForm
                      initial={accountProfile}
                      onSaved={(next) => {
                        setAccountProfile(next);
                      }}
                    />
                  ) : (
                    <p className="text-sm text-[var(--color-muted)]">{t('auth:loadFailed')}</p>
                  )}
                </div>
              </SettingsSection>
            ) : null}

            {active === 'security' ? (
              <SettingsSection
                id="settings-security"
                title={activeMeta?.label ?? t('auth:settingsSecurity')}
                description={activeMeta?.description}
              >
                <div className="space-y-3">
                  <h3 className="text-sm font-semibold text-[var(--color-ink)]">
                    {t('auth:connectedProviders')}
                  </h3>
                  <ConnectedProvidersList
                    providers={providers}
                    busyProvider={providerBusy}
                    onLink={(provider) => handleLinkProvider(provider)}
                    onUnlink={(provider) => handleUnlinkProvider(provider)}
                  />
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

                <div className="mt-6 space-y-3 border-t border-[var(--color-border)] pt-5">
                  <h3 className="text-sm font-semibold text-[var(--color-ink)]">
                    {t('auth:settingsSignOutOthers')}
                  </h3>
                  <p className="text-sm text-[var(--color-muted)]">
                    {t('auth:settingsSignOutOthersBody')}
                  </p>
                  <p className="text-xs text-[var(--color-muted)]">{t('auth:settingsSessionNote')}</p>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => setSignOutOthersOpen(true)}
                  >
                    {t('auth:settingsSignOutOthers')}
                  </Button>
                </div>
              </SettingsSection>
            ) : null}

            {active === 'social' ? (
              <SettingsSection
                id="settings-social"
                title={activeMeta?.label ?? t('auth:settingsSocial')}
                description={activeMeta?.description}
              >
                <div className="space-y-4 rounded-[var(--radius-sm)] bg-[var(--color-surface-soft)] p-4">
                  <div>
                    <h3 className="text-sm font-semibold text-[var(--color-ink)]">
                      {t('auth:settingsPrivacyWhatOthersSee')}
                    </h3>
                    <p className="mt-1 text-sm text-[var(--color-body)]">
                      {t('auth:settingsPrivacyWhatOthersSeeBody')}
                    </p>
                  </div>
                  <div>
                    <h3 className="text-sm font-semibold text-[var(--color-ink)]">
                      {t('auth:settingsPrivacyWhatStaysPrivate')}
                    </h3>
                    <p className="mt-1 text-sm text-[var(--color-body)]">
                      {t('auth:settingsPrivacyWhatStaysPrivateBody')}
                    </p>
                  </div>
                  <div>
                    <h3 className="text-sm font-semibold text-[var(--color-ink)]">
                      {t('auth:settingsPrivacyBlocking')}
                    </h3>
                    <p className="mt-1 text-sm text-[var(--color-body)]">
                      {t('auth:settingsPrivacyBlockingBody')}
                    </p>
                  </div>
                  <p className="text-xs text-[var(--color-muted)]">
                    {t('auth:settingsPrivacyProfilesPublicNote')}
                  </p>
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
            ) : null}

            {active === 'notifications' ? (
              <SettingsSection
                id="settings-notifications"
                title={activeMeta?.label ?? t('auth:settingsNotifications')}
                description={activeMeta?.description}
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
                    <div className="py-3">
                      <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-[var(--color-muted)]">
                        {t('auth:notifCategoryContributions')}
                      </p>
                      <PrefToggle
                        id="pref-contribution-likes"
                        label={t('social:prefContributionLikes')}
                        description={t('auth:prefContributionLikesHint')}
                        checked={contributionLikesPref}
                        disabled={prefsSaving}
                        onCheckedChange={(next) => {
                          setContributionLikesPref(next);
                          void saveNotificationPrefs({ contributionLikes: next });
                        }}
                      />
                      <PrefToggle
                        id="pref-contribution-comments"
                        label={t('social:prefContributionComments')}
                        description={t('auth:prefContributionCommentsHint')}
                        checked={contributionCommentsPref}
                        disabled={prefsSaving}
                        onCheckedChange={(next) => {
                          setContributionCommentsPref(next);
                          void saveNotificationPrefs({ contributionComments: next });
                        }}
                      />
                      <PrefToggle
                        id="pref-place-contributions"
                        label={t('social:prefPlaceContributions')}
                        description={t('auth:prefPlaceContributionsHint')}
                        checked={placeContributionsPref}
                        disabled={prefsSaving}
                        onCheckedChange={(next) => {
                          setPlaceContributionsPref(next);
                          void saveNotificationPrefs({ placeContributions: next });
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
            ) : null}

            {active === 'appearance' ? (
              <SettingsSection
                id="settings-appearance"
                title={activeMeta?.label ?? t('auth:settingsAppearance')}
                description={activeMeta?.description}
              >
                <p className="mb-3 text-xs text-[var(--color-muted)]">{t('auth:settingsThemeHint')}</p>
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
                <div className="mt-6 space-y-3 border-t border-[var(--color-border)] pt-6">
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-sm text-[var(--color-body)]">{t('common:language')}</span>
                    <LocaleSwitcher
                      locale={locale}
                      onChange={setLocale}
                      label={t('common:language')}
                    />
                  </div>
                  <p className="text-xs text-[var(--color-muted)]">{t('auth:settingsLanguageHint')}</p>
                </div>
              </SettingsSection>
            ) : null}

            {active === 'map' ? (
              <SettingsSection
                id="settings-map"
                title={activeMeta?.label ?? t('auth:settingsMap')}
                description={activeMeta?.description}
              >
                <div className="space-y-3">
                  <p className="text-xs text-[var(--color-muted)]">{t('auth:settingsMapStyleHint')}</p>
                  <div className="grid gap-2 sm:grid-cols-2">
                    {(
                      [
                        ['standard', 'settingsMapStyleStandard'],
                        ['satellite', 'settingsMapStyleSatellite'],
                        ['outdoors', 'settingsMapStyleOutdoors'],
                        ['light', 'settingsMapStyleLight'],
                        ['dark', 'settingsMapStyleDark'],
                      ] as const
                    ).map(([id, labelKey]) => (
                      <button
                        key={id}
                        type="button"
                        onClick={() => {
                          writeMapStylePreference(id);
                          setMapStylePref(id);
                        }}
                        className={cn(
                          'rounded-[var(--radius-sm)] border px-3 py-2.5 text-left text-sm font-semibold transition',
                          mapStylePref === id
                            ? 'border-[var(--color-primary)] bg-[var(--color-primary-soft)] text-[var(--color-primary)]'
                            : 'border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-body)] hover:border-[var(--color-border-strong)]',
                        )}
                      >
                        {t(`auth:${labelKey}`)}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="mt-6 space-y-3 border-t border-[var(--color-border)] pt-5">
                  <p className="text-sm font-semibold text-[var(--color-ink)]">
                    {t('auth:settingsDistanceUnit')}
                  </p>
                  <p className="text-xs text-[var(--color-muted)]">{t('auth:settingsDistanceUnitHint')}</p>
                  <div className="grid gap-2 sm:grid-cols-2">
                    {(
                      [
                        ['km', 'settingsDistanceKm'],
                        ['mi', 'settingsDistanceMi'],
                      ] as const
                    ).map(([id, labelKey]) => (
                      <button
                        key={id}
                        type="button"
                        onClick={() => {
                          writeDistanceUnitPreference(id);
                          setDistanceUnit(id);
                        }}
                        className={cn(
                          'rounded-[var(--radius-sm)] border px-3 py-2.5 text-sm font-semibold transition',
                          distanceUnit === id
                            ? 'border-[var(--color-primary)] bg-[var(--color-primary-soft)] text-[var(--color-primary)]'
                            : 'border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-body)] hover:border-[var(--color-border-strong)]',
                        )}
                      >
                        {t(`auth:${labelKey}`)}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="mt-6 border-t border-[var(--color-border)] pt-5">
                  <PrefToggle
                    id="pref-location-opt-in"
                    label={t('auth:settingsLocationOptIn')}
                    description={t('auth:settingsLocationOptInHint')}
                    checked={locationOptIn}
                    onCheckedChange={(next) => {
                      writeLocationOptIn(next);
                      setLocationOptIn(next);
                    }}
                  />
                </div>
                <div className="mt-5 flex flex-wrap gap-2 border-t border-[var(--color-border)] pt-5">
                  <Button type="button" size="sm" variant="outline" onClick={handleClearLocation}>
                    {t('auth:settingsClearLocation')}
                  </Button>
                  <Button type="button" size="sm" variant="outline" onClick={handleClearMapCache}>
                    {t('auth:settingsClearMapCache')}
                  </Button>
                </div>
                <p className="mt-3 text-xs text-[var(--color-muted)]">
                  {t('auth:settingsClearMapCacheHint')}
                </p>
                <div className="mt-5">
                  <Button asChild type="button" size="sm">
                    <Link href="/explore">
                      <Compass className="h-3.5 w-3.5" aria-hidden />
                      {t('auth:settingsOpenExplore')}
                    </Link>
                  </Button>
                </div>
              </SettingsSection>
            ) : null}

            {active === 'content' ? (
              <SettingsSection
                id="settings-content"
                title={activeMeta?.label ?? t('auth:settingsContent')}
                description={activeMeta?.description}
              >
                <div className="space-y-2">
                  <SettingsLinkRow
                    href="/contributions"
                    title={t('auth:settingsContentContributions')}
                    description={t('auth:settingsContentContributionsHint')}
                  />
                  <SettingsLinkRow
                    href="/profile?tab=collections"
                    title={t('auth:settingsContentCollections')}
                    description={t('auth:settingsContentCollectionsHint')}
                  />
                  <SettingsLinkRow
                    href="/saved"
                    title={t('auth:settingsContentSaved')}
                    description={t('auth:settingsContentSavedHint')}
                  />
                  <SettingsLinkRow
                    href="/feed"
                    title={t('auth:settingsContentFeed')}
                    description={t('auth:settingsContentFeedHint')}
                  />
                  <SettingsLinkRow
                    href="/notifications"
                    title={t('auth:settingsContentNotifications')}
                    description={t('auth:settingsContentNotificationsHint')}
                  />
                </div>
              </SettingsSection>
            ) : null}

            {active === 'data' ? (
              <SettingsSection
                id="settings-data"
                title={activeMeta?.label ?? t('auth:settingsData')}
                description={activeMeta?.description}
                danger
              >
                <div className="space-y-4">
                  <div className="rounded-[var(--radius-sm)] border border-[var(--color-border)] p-4">
                    <h3 className="text-sm font-semibold text-[var(--color-ink)]">
                      {t('auth:exportData')}
                    </h3>
                    <p className="mt-1 text-sm text-[var(--color-muted)]">
                      {t('auth:exportDataBody')}
                    </p>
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

                  <div className="rounded-[var(--radius-sm)] border border-[var(--color-border)] p-4">
                    <h3 className="text-sm font-semibold text-[var(--color-ink)]">
                      {t('auth:settingsClearLocalData')}
                    </h3>
                    <p className="mt-1 text-sm text-[var(--color-muted)]">
                      {t('auth:settingsClearLocalDataBody')}
                    </p>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      className="mt-3"
                      onClick={handleClearLocalData}
                    >
                      {t('auth:settingsClearLocalData')}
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
            ) : null}

            {active === 'help' ? (
              <SettingsSection
                id="settings-help"
                title={activeMeta?.label ?? t('auth:settingsHelp')}
                description={activeMeta?.description}
              >
                <div className="space-y-2">
                  <SettingsLinkRow href="/help" title={t('auth:settingsHelpCenter')} />
                  <SettingsLinkRow href="/contact" title={t('auth:settingsHelpContact')} />
                  <SettingsLinkRow href="/how-it-works" title={t('auth:settingsHelpHow')} />
                  <SettingsLinkRow
                    href="/community-guidelines"
                    title={t('auth:settingsHelpGuidelines')}
                  />
                  <SettingsLinkRow href="/about" title={t('auth:settingsHelpAbout')} />
                  <SettingsLinkRow href="/privacy" title={t('auth:settingsHelpPrivacy')} />
                  <SettingsLinkRow href="/terms" title={t('auth:settingsHelpTerms')} />
                  <SettingsLinkRow href="/cookies" title={t('auth:settingsHelpCookies')} />
                </div>
              </SettingsSection>
            ) : null}
          </div>
        )}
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
        open={signOutOthersOpen}
        onOpenChange={setSignOutOthersOpen}
        title={t('auth:settingsSignOutOthersConfirmTitle')}
        description={t('auth:settingsSignOutOthersConfirmBody')}
        confirmLabel={t('auth:settingsSignOutOthers')}
        confirming={signingOutOthers}
        onConfirm={() => void handleSignOutOthers()}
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
