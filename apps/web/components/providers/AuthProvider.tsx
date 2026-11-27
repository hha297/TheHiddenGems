'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import type { Session, User } from '@supabase/supabase-js';
import { createClient } from '@/lib/supabase/client';

export type AuthProfile = {
  id: string;
  username: string;
  displayName: string | null;
  avatarUrl: string | null;
};

type AuthContextValue = {
  ready: boolean;
  session: Session | null;
  user: User | null;
  profile: AuthProfile | null;
  isAuthenticated: boolean;
  signInWithPassword: (email: string, password: string) => Promise<{ error: string | null }>;
  signUpWithPassword: (
    email: string,
    password: string,
  ) => Promise<{ error: string | null; needsEmailConfirmation: boolean }>;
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
  window.sessionStorage.setItem(AUTH_RETURN_KEY, JSON.stringify(ctx));
}

export function readAuthReturn(): AuthReturnContext | null {
  if (typeof window === 'undefined') return null;
  const raw = window.sessionStorage.getItem(AUTH_RETURN_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as AuthReturnContext;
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

    void supabase.auth.getSession().then(({ data }) => {
      if (!mounted) return;
      setSession(data.session);
      if (data.session?.user) {
        void loadProfile(data.session.user.id);
      }
      setReady(true);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession);
      if (nextSession?.user) {
        void loadProfile(nextSession.user.id);
      } else {
        setProfile(null);
      }
      setReady(true);
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, [loadProfile]);

  const value = useMemo<AuthContextValue>(
    () => ({
      ready,
      session,
      user: session?.user ?? null,
      profile,
      isAuthenticated: Boolean(session?.user),
      signInWithPassword: async (email, password) => {
        try {
          const supabase = createClient();
          const { error } = await supabase.auth.signInWithPassword({ email, password });
          return { error: error?.message ?? null };
        } catch (err) {
          return { error: err instanceof Error ? err.message : 'Sign in unavailable' };
        }
      },
      signUpWithPassword: async (email, password) => {
        try {
          const supabase = createClient();
          const { data, error } = await supabase.auth.signUp({ email, password });
          return {
            error: error?.message ?? null,
            needsEmailConfirmation: Boolean(data.user) && !data.session,
          };
        } catch (err) {
          return {
            error: err instanceof Error ? err.message : 'Sign up unavailable',
            needsEmailConfirmation: false,
          };
        }
      },
      signOut: async () => {
        try {
          const supabase = createClient();
          await supabase.auth.signOut();
        } catch {
          /* ignore when auth client unavailable */
        }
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
