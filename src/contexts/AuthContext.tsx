'use client';

import React, {
  createContext,
  useContext,
  useState,
  useEffect,
  useRef,
  useCallback,
  ReactNode,
} from 'react';
import { User, Session } from '@supabase/supabase-js';
import { supabase } from '@/lib/supabase';

interface AuthContextType {
  user: User | null;
  session: Session | null;
  isLoading: boolean;
  signIn: (email: string, password: string) => Promise<{ error: Error | null }>;
  signUp: (email: string, password: string) => Promise<{ error: Error | null }>;
  signInWithGoogle: () => Promise<{ error: Error | null }>;
  signOut: () => Promise<void>;
  getAccessToken: () => Promise<string | null>;
  refreshSession: () => Promise<boolean>;
}

const defaultContext: AuthContextType = {
  user: null,
  session: null,
  isLoading: true,
  signIn: async () => ({ error: new Error('Not implemented') }),
  signUp: async () => ({ error: new Error('Not implemented') }),
  signInWithGoogle: async () => ({ error: new Error('Not implemented') }),
  signOut: async () => {},
  getAccessToken: async () => null,
  refreshSession: async () => false,
};

const AuthContext = createContext<AuthContextType>(defaultContext);

export const useAuth = () => useContext(AuthContext);

interface AuthProviderProps {
  children: ReactNode;
}

const isTokenExpiringSoon = (session: Session): boolean => {
  if (!session.expires_at) return false;
  const now = Math.floor(Date.now() / 1000);
  return session.expires_at - now < 300;
};

export const AuthProvider = ({ children }: AuthProviderProps) => {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const sessionRef = useRef<Session | null>(null);
  const refreshPromiseRef = useRef<Promise<boolean> | null>(null);

  const updateSessionState = useCallback((nextSession: Session | null) => {
    sessionRef.current = nextSession;
    setSession(nextSession);
    setUser(nextSession?.user || null);
  }, []);

  const refreshSession = useCallback(async (): Promise<boolean> => {
    if (refreshPromiseRef.current) {
      return refreshPromiseRef.current;
    }

    const promise = (async () => {
      try {
        const { data, error } = await supabase.auth.refreshSession();
        if (error) {
          console.error('Error refreshing session:', error);
          return false;
        }
        if (data.session) {
          updateSessionState(data.session);
          return true;
        }
        return false;
      } catch (error) {
        console.error('Error in refreshSession:', error);
        return false;
      } finally {
        refreshPromiseRef.current = null;
      }
    })();

    refreshPromiseRef.current = promise;
    return promise;
  }, [updateSessionState]);

  useEffect(() => {
    let mounted = true;

    const getInitialSession = async () => {
      try {
        const {
          data: { session: initialSession },
          error,
        } = await supabase.auth.getSession();

        if (error) throw error;
        if (!mounted) return;

        updateSessionState(initialSession);

        if (initialSession && initialSession.expires_at) {
          const now = Math.floor(Date.now() / 1000);
          if (initialSession.expires_at - now < 600) {
            await refreshSession();
          }
        }
      } catch (error) {
        console.error('Error getting initial session:', error);
      } finally {
        if (mounted) {
          setIsLoading(false);
        }
      }
    };

    getInitialSession();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      if (!mounted) return;
      updateSessionState(nextSession);
      setIsLoading(false);
    });

    const refreshIfNeeded = async () => {
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
      if (typeof navigator !== 'undefined' && navigator.onLine === false) return;
      const current = sessionRef.current;
      if (current?.expires_at) {
        const now = Math.floor(Date.now() / 1000);
        if (current.expires_at - now < 600) {
          await refreshSession();
        }
      }
    };

    const refreshTimer = setInterval(refreshIfNeeded, 5 * 60 * 1000);
    const onVisible = () => {
      if (document.visibilityState === 'visible') {
        void refreshIfNeeded();
      }
    };
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', onVisible);
    }

    return () => {
      mounted = false;
      subscription.unsubscribe();
      clearInterval(refreshTimer);
      if (typeof document !== 'undefined') {
        document.removeEventListener('visibilitychange', onVisible);
      }
    };
  }, [refreshSession, updateSessionState]);

  const getAccessToken = useCallback(async (): Promise<string | null> => {
    try {
      let current = sessionRef.current;
      if (!current) {
        const { data } = await supabase.auth.getSession();
        current = data.session;
        if (current) {
          updateSessionState(current);
        }
      }

      if (!current || !current.access_token) {
        return null;
      }

      if (isTokenExpiringSoon(current)) {
        const refreshed = await refreshSession();
        if (!refreshed) return null;
        current = sessionRef.current;
      }

      return current?.access_token || null;
    } catch (error) {
      console.error('Error getting access token:', error);
      return null;
    }
  }, [refreshSession, updateSessionState]);

  const signIn = useCallback(async (email: string, password: string) => {
    try {
      const { error } = await supabase.auth.signInWithPassword({
        email,
        password,
      });
      return { error };
    } catch (error: any) {
      console.error('Error signing in:', error);
      return { error };
    }
  }, []);

  const signUp = useCallback(async (email: string, password: string) => {
    try {
      const { error } = await supabase.auth.signUp({
        email,
        password,
      });
      return { error };
    } catch (error: any) {
      console.error('Error signing up:', error);
      return { error };
    }
  }, []);

  const signInWithGoogle = useCallback(async () => {
    try {
      const { error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: `${window.location.origin}/auth/callback`,
          queryParams: {
            access_type: 'offline',
            prompt: 'consent',
          },
        },
      });
      return { error };
    } catch (error: any) {
      console.error('Error signing in with Google:', error);
      return { error };
    }
  }, []);

  const signOut = useCallback(async () => {
    try {
      await supabase.auth.signOut();
      updateSessionState(null);
    } catch (error) {
      console.error('Error signing out:', error);
    }
  }, [updateSessionState]);

  return (
    <AuthContext.Provider
      value={{
        user,
        session,
        isLoading,
        signIn,
        signUp,
        signInWithGoogle,
        signOut,
        getAccessToken,
        refreshSession,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};
