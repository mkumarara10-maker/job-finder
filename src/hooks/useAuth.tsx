import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import type { Session, User } from '@supabase/supabase-js';
import { isMissingSchemaError, isSupabaseConfigured, supabase } from '../lib/supabase';
import { fetchOrCreateProfile, updateProfile } from '../services/api';
import type { Profile } from '../types/database';

interface AuthContextValue {
  session: Session | null;
  user: User | null;
  profile: Profile | null;
  loading: boolean;
  schemaMissing: boolean;
  passwordRecovery: boolean;
  clearPasswordRecovery: () => void;
  refreshProfile: () => Promise<void>;
  saveProfile: (updates: Parameters<typeof updateProfile>[1]) => Promise<Profile>;
  signIn: (email: string, password: string) => Promise<{ error: string | null }>;
  signUp: (
    email: string,
    password: string,
    fullName: string
  ) => Promise<{ error: string | null; needsConfirmation: boolean }>;
  resendConfirmation: (email: string) => Promise<{ error: string | null }>;
  resetPassword: (email: string) => Promise<{ error: string | null }>;
  updatePassword: (newPassword: string) => Promise<{ error: string | null }>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function formatAuthError(message: string): string {
  const lower = message.toLowerCase();
  if (lower.includes('invalid login credentials')) {
    return 'Incorrect email or password. Please try again.';
  }
  if (lower.includes('email not confirmed')) {
    return 'Please confirm your email address before signing in. You can resend the confirmation link below.';
  }
  if (lower.includes('user already registered')) {
    return 'An account with this email already exists. Try signing in instead.';
  }
  if (lower.includes('database error saving new user')) {
    return 'Signup could not initialize your profile row yet. Run db/schema.sql in your Supabase SQL Editor and try again.';
  }
  return message;
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);
  const [schemaMissing, setSchemaMissing] = useState(false);
  const [passwordRecovery, setPasswordRecovery] = useState(false);

  const loadProfile = useCallback(async (activeUser: User | null) => {
    if (!activeUser || !isSupabaseConfigured) {
      setProfile(null);
      return;
    }
    try {
      const metaName =
        typeof activeUser.user_metadata?.full_name === 'string'
          ? activeUser.user_metadata.full_name
          : typeof activeUser.user_metadata?.name === 'string'
            ? activeUser.user_metadata.name
            : undefined;
      const loaded = await fetchOrCreateProfile(
        activeUser.id,
        activeUser.email ?? '',
        metaName
      );
      setProfile(loaded);
      setSchemaMissing(false);
    } catch (err) {
      if (isMissingSchemaError(err)) {
        setSchemaMissing(true);
      }
      setProfile(null);
    }
  }, []);

  useEffect(() => {
    if (!isSupabaseConfigured) {
      setLoading(false);
      return;
    }

    let mounted = true;
    supabase.auth.getSession().then(({ data }) => {
      if (!mounted) return;
      setSession(data.session);
      loadProfile(data.session?.user ?? null).finally(() => {
        if (mounted) setLoading(false);
      });
    });

    const { data: listener } = supabase.auth.onAuthStateChange((event, nextSession) => {
      if (!mounted) return;
      if (event === 'PASSWORD_RECOVERY') {
        setPasswordRecovery(true);
      }
      setSession(nextSession);
      if (event === 'SIGNED_OUT') {
        setProfile(null);
        setPasswordRecovery(false);
        return;
      }
      // Defer profile sync slightly out of the auth callback tick to prevent deadlocks
      window.setTimeout(() => {
        if (mounted) void loadProfile(nextSession?.user ?? null);
      }, 0);
    });

    return () => {
      mounted = false;
      listener.subscription.unsubscribe();
    };
  }, [loadProfile]);

  const refreshProfile = useCallback(async () => {
    await loadProfile(session?.user ?? null);
  }, [loadProfile, session?.user]);

  const saveProfile = useCallback(
    async (updates: Parameters<typeof updateProfile>[1]) => {
      if (!session?.user) throw new Error('You must be signed in to update your profile.');
      const updated = await updateProfile(session.user.id, updates);
      setProfile(updated);
      return updated;
    },
    [session?.user]
  );

  const signIn = useCallback(async (email: string, password: string) => {
    if (!isSupabaseConfigured) {
      return { error: 'Supabase environment variables are not configured yet.' };
    }
    const { data, error } = await supabase.auth.signInWithPassword({
      email: email.trim().toLowerCase(),
      password,
    });
    if (error) return { error: formatAuthError(error.message) };
    if (data.session?.user) {
      setSession(data.session);
      await loadProfile(data.session.user);
    }
    return { error: null };
  }, [loadProfile]);

  const signUp = useCallback(
    async (email: string, password: string, fullName: string) => {
      if (!isSupabaseConfigured) {
        return {
          error: 'Supabase environment variables are not configured yet.',
          needsConfirmation: false,
        };
      }
      const { data, error } = await supabase.auth.signUp({
        email: email.trim().toLowerCase(),
        password,
        options: {
          emailRedirectTo: window.location.origin,
          data: { full_name: fullName.trim() },
        },
      });
      if (error) return { error: formatAuthError(error.message), needsConfirmation: false };

      // Supabase returns empty identities when email confirmation is enabled and email already exists
      if (data.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) {
        return {
          error: 'An account with this email already exists. Try signing in instead.',
          needsConfirmation: false,
        };
      }

      if (data.session?.user) {
        setSession(data.session);
        await loadProfile(data.session.user);
        return { error: null, needsConfirmation: false };
      }

      return { error: null, needsConfirmation: true };
    },
    [loadProfile]
  );

  const resendConfirmation = useCallback(async (email: string) => {
    if (!isSupabaseConfigured) {
      return { error: 'Supabase environment variables are not configured yet.' };
    }
    const { error } = await supabase.auth.resend({
      type: 'signup',
      email: email.trim().toLowerCase(),
      options: { emailRedirectTo: window.location.origin },
    });
    return { error: error ? formatAuthError(error.message) : null };
  }, []);

  const resetPassword = useCallback(async (email: string) => {
    if (!isSupabaseConfigured) {
      return { error: 'Supabase environment variables are not configured yet.' };
    }
    const { error } = await supabase.auth.resetPasswordForEmail(
      email.trim().toLowerCase(),
      { redirectTo: window.location.origin }
    );
    return { error: error ? formatAuthError(error.message) : null };
  }, []);

  const updatePassword = useCallback(async (newPassword: string) => {
    if (!isSupabaseConfigured) {
      return { error: 'Supabase environment variables are not configured yet.' };
    }
    const { error } = await supabase.auth.updateUser({ password: newPassword });
    if (error) return { error: formatAuthError(error.message) };
    setPasswordRecovery(false);
    return { error: null };
  }, []);

  const signOut = useCallback(async () => {
    await supabase.auth.signOut();
    setProfile(null);
    setSession(null);
    setPasswordRecovery(false);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        session,
        user: session?.user ?? null,
        profile,
        loading,
        schemaMissing,
        passwordRecovery,
        clearPasswordRecovery: () => setPasswordRecovery(false),
        refreshProfile,
        saveProfile,
        signIn,
        signUp,
        resendConfirmation,
        resetPassword,
        updatePassword,
        signOut,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider.');
  return ctx;
}
