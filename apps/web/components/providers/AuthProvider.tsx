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

export type AuthProfile = {
  id: string;
  username: string;
  displayName: string | null;
  avatarUrl: string | null;
};

export type SignUpProfileInput = {
  fullName: string;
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
  ) => Promise<{ error: string | null }>;
  signUpWithPassword: (
    email: string,
    password: string,
    profile: SignUpProfileInput,
  ) => Promise<{ error: string | null; needsEmailConfirmation: boolean }>;
  signInWithOAuth: (
    provider: 'google' | 'github',
    nextPath?: string | null,
  ) => Promise<{ error: string | null }>;
  requestPasswordReset: (email: string) => Promise<{ error: string | null }>;
  updatePassword: (password: string) => Promise<{ error: string | null }>;
  resendVerificationEmail: (email: string) => Promise<{ error: string | null }>;
  /** Confirm signup with the email OTP (`{{ .Token }}`, typically 8 digits). */
  verifySignupOtp: (email: string, token: string) => Promise<{ error: string | null }>;
  /** Start recovery session with the email reset OTP. */
  verifyRecoveryOtp: (email: string, token: string) => Promise<{ error: string | null }>;
  signOut: () => Promise<void>;
  refreshProfile: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

const AUTH_RETURN_KEY = 'hiddengems.authReturn';

export type AuthReturnContext = {
  path: string;
  intent?: 'add-place' | 'save' | 'continue-create' | null;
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
        .select('id, username, display_name, avatar_url')
        .eq('id', userId)
        .maybeSingle();

      if (!data) {
        setProfile(null);
        return;
      }

      setProfile({
        id: data.id,
        username: data.username,
        displayName: data.display_name,
        avatarUrl: data.avatar_url,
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
          return { error: error ? mapAuthError(error, 'Sign in failed') : null };
        } catch (err) {
          return { error: err instanceof Error ? err.message : 'Sign in unavailable' };
        }
      },
      signUpWithPassword: async (email, password, profileInput) => {
        try {
          const supabase = createClient();
          const fullName = profileInput.fullName.trim();
          const { data, error } = await supabase.auth.signUp({
            email: email.trim(),
            password,
            options: {
              data: {
                full_name: fullName,
                display_name: fullName,
                phone: profileInput.phone?.trim() || null,
                address_line: profileInput.addressLine?.trim() || null,
                city: profileInput.city?.trim() || null,
                postcode: profileInput.postcode?.trim() || null,
              },
              emailRedirectTo:
                typeof window !== 'undefined'
                  ? `${window.location.origin}/auth/callback?next=${encodeURIComponent('/verify-email')}`
                  : undefined,
            },
          });
          return {
            error: error ? mapAuthError(error, 'Sign up failed') : null,
            needsEmailConfirmation: Boolean(data.user) && !data.session,
          };
        } catch (err) {
          return {
            error: err instanceof Error ? err.message : 'Sign up unavailable',
            needsEmailConfirmation: false,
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
          // Always report success to the UI for account enumeration safety —
          // callers should show a neutral message regardless.
          if (error) return { error: mapAuthError(error, 'Reset request failed') };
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
          await supabase.auth.signOut();
        } catch {
          /* ignore when auth client unavailable */
        }
        clearRememberPreference();
        setProfile(null);
      },
      refreshProfile: async () => {
        if (session?.user) await loadProfile(session.user.id);
      },
    }),
    [ready, session, profile, loadProfile],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
