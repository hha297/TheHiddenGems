import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import type { Session, User } from '@supabase/supabase-js';
import * as Linking from 'expo-linking';
import * as WebBrowser from 'expo-web-browser';
import { getMobileSupabaseClient } from '@/lib/supabase';

WebBrowser.maybeCompleteAuthSession();

function getOAuthRedirectTo(): string {
  return Linking.createURL('auth/callback');
}

export type AuthProfile = {
  id: string;
  username: string;
  displayName: string | null;
  avatarUrl: string | null;
  role: 'user' | 'tester' | 'admin';
};

export type OAuthProvider = 'google' | 'github';

type AuthContextValue = {
  ready: boolean;
  session: Session | null;
  user: User | null;
  profile: AuthProfile | null;
  isAuthenticated: boolean;
  signInWithPassword: (
    email: string,
    password: string,
  ) => Promise<{ error: string | null }>;
  signUpWithPassword: (
    email: string,
    password: string,
    meta: { fullName: string; username: string },
  ) => Promise<{ error: string | null; needsEmailConfirmation: boolean }>;
  signInWithOAuth: (
    provider: OAuthProvider,
  ) => Promise<{ error: string | null; completed: boolean }>;
  requestPasswordReset: (email: string) => Promise<{ error: string | null }>;
  signOut: () => Promise<void>;
  refreshProfile: () => Promise<void>;
};

function extractParamsFromUrl(url: string): Record<string, string> {
  const parsed = Linking.parse(url);
  const query = (parsed.queryParams ?? {}) as Record<string, string | string[] | undefined>;
  const hash = url.includes('#') ? url.split('#')[1] : '';
  const hashParams = new URLSearchParams(hash);
  const out: Record<string, string> = {};
  for (const [key, value] of Object.entries(query)) {
    if (typeof value === 'string') out[key] = value;
    else if (Array.isArray(value) && typeof value[0] === 'string') out[key] = value[0];
  }
  hashParams.forEach((value, key) => {
    out[key] = value;
  });
  return out;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function useAuth() {
  const value = useContext(AuthContext);
  if (!value) throw new Error('useAuth must be used within AuthProvider');
  return value;
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [ready, setReady] = useState(false);
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<AuthProfile | null>(null);

  const loadProfile = useCallback(async (userId: string) => {
    try {
      const supabase = getMobileSupabaseClient();
      const { data } = await supabase
        .from('profiles')
        .select('id, username, display_name, avatar_url, role')
        .eq('id', userId)
        .maybeSingle();

      if (!data) {
        setProfile(null);
        return;
      }

      const role = data.role === 'admin' || data.role === 'tester' ? data.role : 'user';
      setProfile({
        id: data.id as string,
        username: data.username as string,
        displayName: (data.display_name as string | null) ?? null,
        avatarUrl: (data.avatar_url as string | null) ?? null,
        role,
      });
    } catch {
      setProfile(null);
    }
  }, []);

  useEffect(() => {
    let mounted = true;
    const supabase = getMobileSupabaseClient();

    void (async () => {
      try {
        const { data } = await supabase.auth.getSession();
        if (!mounted) return;
        setSession(data.session);
        if (data.session?.user) {
          await loadProfile(data.session.user.id);
        }
      } catch {
        if (mounted) setSession(null);
      } finally {
        if (mounted) setReady(true);
      }
    })();

    const { data: sub } = supabase.auth.onAuthStateChange((_event, next) => {
      setSession(next);
      if (next?.user) {
        void loadProfile(next.user.id);
      } else {
        setProfile(null);
      }
    });

    return () => {
      mounted = false;
      sub.subscription.unsubscribe();
    };
  }, [loadProfile]);

  const value = useMemo<AuthContextValue>(
    () => ({
      ready,
      session,
      user: session?.user ?? null,
      profile,
      isAuthenticated: !!session?.user,
      signInWithPassword: async (email, password) => {
        const supabase = getMobileSupabaseClient();
        const { error } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });
        return { error: error?.message ?? null };
      },
      signUpWithPassword: async (email, password, meta) => {
        const supabase = getMobileSupabaseClient();
        const { data, error } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: {
            data: {
              full_name: meta.fullName.trim(),
              username: meta.username.trim().toLowerCase(),
            },
          },
        });
        if (error) {
          return { error: error.message, needsEmailConfirmation: false };
        }
        const needsEmailConfirmation = !data.session;
        return { error: null, needsEmailConfirmation };
      },
      signInWithOAuth: async (provider) => {
        try {
          const supabase = getMobileSupabaseClient();
          const redirectTo = getOAuthRedirectTo();
          const { data, error } = await supabase.auth.signInWithOAuth({
            provider,
            options: {
              redirectTo,
              skipBrowserRedirect: true,
            },
          });
          if (error) return { error: error.message, completed: false };
          if (!data.url) return { error: 'OAuth URL missing', completed: false };

          const result = await WebBrowser.openAuthSessionAsync(data.url, redirectTo);
          if (result.type !== 'success' || !('url' in result) || !result.url) {
            return { error: null, completed: false };
          }

          const params = extractParamsFromUrl(result.url);
          if (params.error) {
            return { error: params.error_description || params.error, completed: false };
          }

          if (params.code) {
            const { error: exchangeError } = await supabase.auth.exchangeCodeForSession(params.code);
            return {
              error: exchangeError?.message ?? null,
              completed: !exchangeError,
            };
          }

          if (params.access_token && params.refresh_token) {
            const { error: sessionError } = await supabase.auth.setSession({
              access_token: params.access_token,
              refresh_token: params.refresh_token,
            });
            return {
              error: sessionError?.message ?? null,
              completed: !sessionError,
            };
          }

          return { error: 'OAuth callback missing tokens', completed: false };
        } catch (err) {
          return {
            error: err instanceof Error ? err.message : 'OAuth unavailable',
            completed: false,
          };
        }
      },
      requestPasswordReset: async (email) => {
        const supabase = getMobileSupabaseClient();
        const { error } = await supabase.auth.resetPasswordForEmail(email.trim());
        return { error: error?.message ?? null };
      },
      signOut: async () => {
        const supabase = getMobileSupabaseClient();
        await supabase.auth.signOut({ scope: 'local' });
        setSession(null);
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
