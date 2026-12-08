'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import type { Provider, Session, User } from '@supabase/supabase-js';
import { createClient } from '@/lib/supabase/client';
import { resolveOAuthAvatarUrl, resolveOAuthDisplayName } from '@/lib/auth/oauth-profile';
import { safeRedirectPath } from '@/lib/auth/redirect';
import {
  clearRememberPreference,
  markRememberPreference,
  shouldClearEphemeralSession,
} from '@/lib/auth/remember';
import type { AuthProviderKind } from '@/lib/auth/account-providers';
import { classifySignInError, type SignInFailureKind } from '@/lib/auth/signup-result';

export type AuthProfile = {
  id: string;
  username: string;
  displayName: string | null;
  avatarUrl: string | null;
  /** App role from profiles.role — UI hint only; APIs re-check server-side. */
  role: 'user' | 'tester' | 'admin';
};

export type SignUpProfileInput = {
  fullName: string;
  username: string;
  phone?: string;
  addressLine?: string;
  city?: string;
  postcode?: string;
};

type AuthContextValue = {
  ready: boolean;
  session: Session | null;
  user: User | null;
  profile: AuthProfile | null;
  isAuthenticated: boolean;
  signInWithPassword: (
    email: string,
    password: string,
    options?: { rememberMe?: boolean },
  ) => Promise<{ error: string | null; failureKind: SignInFailureKind | null }>;
  signUpWithPassword: (
    email: string,
    password: string,
    profile: SignUpProfileInput,
  ) => Promise<{
    error: string | null;
    needsEmailConfirmation: boolean;
    /** True when Auth indicates the email is already registered (explicit or obfuscated). */
    existingAccount: boolean;
    /** Present when the server could resolve Auth identities for a duplicate email. */
    providers: AuthProviderKind[];
    emailConfirmed: boolean | null;
  }>;
  signInWithOAuth: (
    provider: 'google' | 'github',
    nextPath?: string | null,
  ) => Promise<{ error: string | null }>;
  requestPasswordReset: (email: string) => Promise<{ error: string | null }>;
  updatePassword: (password: string) => Promise<{ error: string | null }>;
  linkOAuthProvider: (provider: 'google' | 'github') => Promise<{ error: string | null }>;
  unlinkOAuthProvider: (
    provider: string,
  ) => Promise<{ error: string | null; code?: 'last_method' | 'not_found' }>;
  /** End sessions on other devices/browsers; keeps the current session. */
  signOutOtherSessions: () => Promise<{ error: string | null }>;
  resendVerificationEmail: (email: string) => Promise<{ error: string | null }>;
  /** Confirm signup with the email OTP (`{{ .Token }}`, typically 8 digits). */
  verifySignupOtp: (email: string, token: string) => Promise<{ error: string | null }>;
  /** Start recovery session with the email reset OTP. */
  verifyRecoveryOtp: (email: string, token: string) => Promise<{ error: string | null }>;
  signOut: () => Promise<void>;
  refreshProfile: () => Promise<void>;
  /** Refresh auth user/identities after link/unlink/email change. */
  refreshUser: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

const AUTH_RETURN_KEY = 'hiddengems.authReturn';

export type AuthReturnContext = {
  path: string;
  intent?: 'add-place' | 'save' | 'continue-create' | 'share-experience' | 'suggest-edit' | null;
};

export function persistAuthReturn(ctx: AuthReturnContext) {
  if (typeof window === 'undefined') return;
  window.sessionStorage.setItem(
    AUTH_RETURN_KEY,
    JSON.stringify({ ...ctx, path: safeRedirectPath(ctx.path) }),
  );
}

export function readAuthReturn(): AuthReturnContext | null {
  if (typeof window === 'undefined') return null;
  const raw = window.sessionStorage.getItem(AUTH_RETURN_KEY);
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as AuthReturnContext;
    return { ...parsed, path: safeRedirectPath(parsed.path) };
  } catch {
    return null;
  }
}

export function clearAuthReturn() {
  if (typeof window === 'undefined') return;
  window.sessionStorage.removeItem(AUTH_RETURN_KEY);
}

export function useAuth() {
  const value = useContext(AuthContext);
  if (!value) throw new Error('useAuth must be used within AuthProvider');
  return value;
}

function mapAuthError(error: { message?: string } | null | undefined, fallback: string) {
  return error?.message?.trim() || fallback;
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [ready, setReady] = useState(false);
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<AuthProfile | null>(null);

  const loadProfile = useCallback(async (userId: string) => {
    try {
      const supabase = createClient();
      const { data } = await supabase
        .from('profiles')
        .select('id, username, display_name, avatar_url, role')
        .eq('id', userId)
        .maybeSingle();

      if (!data) {
        setProfile(null);
        return;
      }

      const role =
        data.role === 'admin' || data.role === 'tester' ? data.role : 'user';

      setProfile({
        id: data.id,
        username: data.username,
        displayName: data.display_name,
        avatarUrl: data.avatar_url,
        role,
      });
    } catch {
      setProfile(null);
    }
  }, []);

  const maybeEnrichProfileFromOAuth = useCallback(
    async (user: User) => {
      try {
        const supabase = createClient();
        const { data: existing } = await supabase
          .from('profiles')
          .select('id, display_name, avatar_url, username')
          .eq('id', user.id)
          .maybeSingle();

        if (!existing) return;

        const providerName = resolveOAuthDisplayName(user);
        const providerAvatar = resolveOAuthAvatarUrl(user);
        const emailLocal = user.email?.split('@')[0]?.toLowerCase() ?? '';

        const updates: { display_name?: string; avatar_url?: string } = {};

        // Fill empty avatar from Google/GitHub. Never overwrite a custom URL.
        if (!existing.avatar_url && providerAvatar) {
          updates.avatar_url = providerAvatar;
        }

        // Fill empty / email-local display names from provider — do not clobber real custom names.
        const currentName = (existing.display_name ?? '').trim();
        const looksAuto =
          !currentName ||
          currentName.toLowerCase() === emailLocal ||
          currentName === existing.username;
        if (looksAuto && providerName) {
          updates.display_name = providerName;
        }

        if (Object.keys(updates).length === 0) return;
        await supabase.from('profiles').update(updates).eq('id', user.id);
        await loadProfile(user.id);
      } catch {
        /* non-blocking */
      }
    },
    [loadProfile],
  );

  useEffect(() => {
    let mounted = true;

    if (
      !process.env.NEXT_PUBLIC_SUPABASE_URL ||
      !process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
    ) {
      setReady(true);
      return;
    }

    const supabase = createClient();

    void (async () => {
      const { data } = await supabase.auth.getSession();
      if (!mounted) return;

      if (data.session && shouldClearEphemeralSession()) {
        await supabase.auth.signOut();
        clearRememberPreference();
        setSession(null);
        setProfile(null);
        setReady(true);
        return;
      }

      setSession(data.session);
      if (data.session?.user) {
        void loadProfile(data.session.user.id);
        void maybeEnrichProfileFromOAuth(data.session.user);
      }
      setReady(true);
    })();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, nextSession) => {
      setSession(nextSession);
      if (nextSession?.user) {
        void loadProfile(nextSession.user.id);
        if (event === 'SIGNED_IN' || event === 'INITIAL_SESSION' || event === 'TOKEN_REFRESHED') {
          void maybeEnrichProfileFromOAuth(nextSession.user);
        }
      } else {
        setProfile(null);
      }
      setReady(true);
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, [loadProfile, maybeEnrichProfileFromOAuth]);

  const value = useMemo<AuthContextValue>(
    () => ({
      ready,
      session,
      user: session?.user ?? null,
      profile,
      isAuthenticated: Boolean(session?.user),
      signInWithPassword: async (email, password, options) => {
        try {
          const rememberMe = options?.rememberMe !== false;
          markRememberPreference(rememberMe);
          const supabase = createClient();
          const { error } = await supabase.auth.signInWithPassword({
            email: email.trim(),
            password,
          });
          if (!error) return { error: null, failureKind: null };
          return {
            error: mapAuthError(error, 'Sign in failed'),
            failureKind: classifySignInError(error),
          };
        } catch (err) {
          return {
            error: err instanceof Error ? err.message : 'Sign in unavailable',
            failureKind: 'other',
          };
        }
      },
      signUpWithPassword: async (email, password, profileInput) => {
        const emptyProviders = {
          providers: [] as AuthProviderKind[],
          emailConfirmed: null as boolean | null,
        };
        try {
          const response = await fetch('/api/auth/sign-up', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              email: email.trim(),
              password,
              profile: {
                fullName: profileInput.fullName.trim(),
                username: profileInput.username.trim(),
                phone: profileInput.phone?.trim() || undefined,
                addressLine: profileInput.addressLine?.trim() || undefined,
                city: profileInput.city?.trim() || undefined,
                postcode: profileInput.postcode?.trim() || undefined,
              },
            }),
          });

          const payload = (await response.json()) as {
            status?: string;
            message?: string;
            providers?: AuthProviderKind[];
            emailConfirmed?: boolean | null;
          };

          if (payload.status === 'existing_account') {
            return {
              error: null,
              needsEmailConfirmation: false,
              existingAccount: true,
              providers: payload.providers ?? [],
              emailConfirmed:
                typeof payload.emailConfirmed === 'boolean' ? payload.emailConfirmed : null,
            };
          }

          if (payload.status === 'needs_confirmation') {
            return {
              error: null,
              needsEmailConfirmation: true,
              existingAccount: false,
              ...emptyProviders,
            };
          }

          if (payload.status === 'signed_in') {
            // Refresh local session from cookies set by the server signup response.
            const supabase = createClient();
            await supabase.auth.getSession();
            return {
              error: null,
              needsEmailConfirmation: false,
              existingAccount: false,
              ...emptyProviders,
            };
          }

          return {
            error: payload.message?.trim() || 'Sign up failed',
            needsEmailConfirmation: false,
            existingAccount: false,
            ...emptyProviders,
          };
        } catch (err) {
          return {
            error: err instanceof Error ? err.message : 'Sign up unavailable',
            needsEmailConfirmation: false,
            existingAccount: false,
            ...emptyProviders,
          };
        }
      },
      signInWithOAuth: async (provider, nextPath) => {
        try {
          markRememberPreference(true);
          const supabase = createClient();
          const next = safeRedirectPath(nextPath, '/');
          const redirectTo = `${window.location.origin}/auth/callback?next=${encodeURIComponent(next)}`;
          const { error } = await supabase.auth.signInWithOAuth({
            provider: provider as Provider,
            options: { redirectTo },
          });
          return { error: error ? mapAuthError(error, 'OAuth failed') : null };
        } catch (err) {
          return { error: err instanceof Error ? err.message : 'OAuth unavailable' };
        }
      },
      requestPasswordReset: async (email) => {
        try {
          const supabase = createClient();
          const redirectTo = `${window.location.origin}/auth/callback?next=${encodeURIComponent('/reset-password')}`;
          const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
            redirectTo,
          });
          // Enumeration-safe: only surface transport/rate failures to the UI.
          if (error) {
            const message = mapAuthError(error, 'Reset request failed');
            if (/rate|network|unavailable|too many/i.test(message)) {
              return { error: message };
            }
          }
          return { error: null };
        } catch (err) {
          return { error: err instanceof Error ? err.message : 'Reset unavailable' };
        }
      },
      updatePassword: async (password) => {
        try {
          const supabase = createClient();
          const { error } = await supabase.auth.updateUser({ password });
          return { error: error ? mapAuthError(error, 'Password update failed') : null };
        } catch (err) {
          return { error: err instanceof Error ? err.message : 'Password update unavailable' };
        }
      },
      linkOAuthProvider: async (provider) => {
        try {
          const supabase = createClient();
          const redirectTo = `${window.location.origin}/auth/callback?next=${encodeURIComponent('/settings')}`;
          const { error } = await supabase.auth.linkIdentity({
            provider: provider as Provider,
            options: { redirectTo },
          });
          return { error: error ? mapAuthError(error, 'Could not link provider') : null };
        } catch (err) {
          return { error: err instanceof Error ? err.message : 'Link unavailable' };
        }
      },
      unlinkOAuthProvider: async (provider) => {
        try {
          const identities = session?.user?.identities ?? [];
          if (identities.length <= 1) {
            return { error: 'Keep at least one sign-in method.', code: 'last_method' };
          }
          const identity = identities.find((item) => item.provider === provider);
          if (!identity) {
            return { error: 'Provider is not connected.', code: 'not_found' };
          }
          const supabase = createClient();
          const { error } = await supabase.auth.unlinkIdentity(identity);
          if (error) {
            return { error: mapAuthError(error, 'Could not unlink provider') };
          }
          const refreshed = await supabase.auth.getUser();
          if (refreshed.data.user) {
            setSession((prev) =>
              prev ? { ...prev, user: refreshed.data.user! } : prev,
            );
          }
          return { error: null };
        } catch (err) {
          return { error: err instanceof Error ? err.message : 'Unlink unavailable' };
        }
      },
      signOutOtherSessions: async () => {
        try {
          const supabase = createClient();
          const { error } = await supabase.auth.signOut({ scope: 'others' });
          return { error: error ? mapAuthError(error, 'Could not end other sessions') : null };
        } catch (err) {
          return { error: err instanceof Error ? err.message : 'Session action unavailable' };
        }
      },
      resendVerificationEmail: async (email) => {
        try {
          const supabase = createClient();
          const { error } = await supabase.auth.resend({
            type: 'signup',
            email: email.trim(),
            options: {
              emailRedirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent('/verify-email')}`,
            },
          });
          return { error: error ? mapAuthError(error, 'Resend failed') : null };
        } catch (err) {
          return { error: err instanceof Error ? err.message : 'Resend unavailable' };
        }
      },
      verifySignupOtp: async (email, token) => {
        try {
          const supabase = createClient();
          const { error } = await supabase.auth.verifyOtp({
            email: email.trim(),
            token: token.trim(),
            type: 'signup',
          });
          return { error: error ? mapAuthError(error, 'Invalid or expired code') : null };
        } catch (err) {
          return { error: err instanceof Error ? err.message : 'Verification unavailable' };
        }
      },
      verifyRecoveryOtp: async (email, token) => {
        try {
          const supabase = createClient();
          const { error } = await supabase.auth.verifyOtp({
            email: email.trim(),
            token: token.trim(),
            type: 'recovery',
          });
          return { error: error ? mapAuthError(error, 'Invalid or expired code') : null };
        } catch (err) {
          return { error: err instanceof Error ? err.message : 'Verification unavailable' };
        }
      },
      signOut: async () => {
        try {
          const supabase = createClient();
          // Local scope: this device/browser only. Use signOutOtherSessions for the rest.
          await supabase.auth.signOut({ scope: 'local' });
        } catch {
          /* ignore when auth client unavailable */
        }
        clearRememberPreference();
        setProfile(null);
      },
      refreshProfile: async () => {
        if (session?.user) await loadProfile(session.user.id);
      },
      refreshUser: async () => {
        try {
          const supabase = createClient();
          const { data } = await supabase.auth.getUser();
          if (data.user) {
            setSession((prev) => (prev ? { ...prev, user: data.user! } : prev));
          }
        } catch {
          /* ignore */
        }
      },
    }),
    [ready, session, profile, loadProfile],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
