import React, { createContext, useState, useEffect, ReactNode } from 'react';
import { Session, User } from '@supabase/supabase-js';
import { AppState } from 'react-native';
import { supabase } from '../services/supabase';
import { Profile } from '../types';
import { MFAService, MFAStatus } from '../services/security/MFAService';

interface AuthContextType {
  session: Session | null;
  user: User | null;
  profile: Profile | null;
  loading: boolean;
  mfaRequired: boolean;
  mfaVerified: boolean;
  mfaStatus: MFAStatus | null;
  signIn: (email: string, password: string) => Promise<{ error: string | null; mfaRequired?: boolean }>;
  signUp: (email: string, password: string, fullName: string) => Promise<{ error: string | null }>;
  signOut: () => Promise<void>;
  refreshProfile: () => Promise<void>;
  verifyMFA: (code: string, backupCode?: string) => Promise<boolean>;
  checkMFAStatus: () => Promise<void>;
  requiresMFA: () => Promise<boolean>;
}

export const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);
  const [mfaRequired, setMfaRequired] = useState(false);
  const [mfaVerified, setMfaVerified] = useState(false);
  const [mfaStatus, setMfaStatus] = useState<MFAStatus | null>(null);

  const fetchProfile = async (userId: string) => {
    try {
      const { data, error } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', userId)
        .single();

      if (error) throw error;
      setProfile(data);
    } catch (error) {
      console.error('Error fetching profile:', error);
      setProfile(null);
    }
  };

  const refreshProfile = async () => {
    if (user) {
      await fetchProfile(user.id);
    }
  };

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
      setUser(session?.user ?? null);
      if (session?.user) {
        fetchProfile(session.user.id);
      }
      setLoading(false);
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setSession(session);
      setUser(session?.user ?? null);
      if (session?.user) {
        fetchProfile(session.user.id);
      } else {
        setProfile(null);
        setMfaRequired(false);
        setMfaVerified(false);
        setMfaStatus(null);
      }
    });

    return () => subscription.unsubscribe();
  }, []);

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        supabase.auth.startAutoRefresh();
      } else {
        supabase.auth.stopAutoRefresh();
      }
    });

    return () => subscription.remove();
  }, []);

  const signIn = async (email: string, password: string) => {
    try {
      const { error } = await supabase.auth.signInWithPassword({
        email,
        password,
      });

      if (error) return { error: error.message };
      
      // Vérifier si le MFA est requis après connexion
      if (user) {
        const status = await MFAService.getMFAStatus(user.id);
        setMfaStatus(status);
        
        if (status.isEnabled) {
          setMfaRequired(true);
          setMfaVerified(false);
          return { error: null, mfaRequired: true };
        }
      }
      
      return { error: null };
    } catch (error: any) {
      return { error: error.message || 'Erreur de connexion' };
    }
  };

  const signUp = async (email: string, password: string, fullName: string) => {
    try {
      const { error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          data: {
            full_name: fullName,
          },
        },
      });

      if (error) return { error: error.message };
      return { error: null };
    } catch (error: any) {
      return { error: error.message || 'Erreur lors de la création du compte' };
    }
  };

  const signOut = async () => {
    setMfaRequired(false);
    setMfaVerified(false);
    setMfaStatus(null);
    await supabase.auth.signOut();
  };

  const verifyMFA = async (code: string, backupCode?: string): Promise<boolean> => {
    if (!user) return false;
    
    try {
      const isValid = await MFAService.verifyMFA(user.id, code, backupCode);
      if (isValid) {
        setMfaVerified(true);
        setMfaRequired(false);
      }
      return isValid;
    } catch (error) {
      console.error('Erreur vérification MFA:', error);
      return false;
    }
  };

  const checkMFAStatus = async () => {
    if (!user) return;
    
    try {
      const status = await MFAService.getMFAStatus(user.id);
      setMfaStatus(status);
      
      if (status.isEnabled) {
        setMfaRequired(true);
        setMfaVerified(false);
      }
    } catch (error) {
      console.error('Erreur vérification statut MFA:', error);
    }
  };

  const requiresMFA = async (): Promise<boolean> => {
    if (!user) return false;
    
    try {
      const status = await MFAService.getMFAStatus(user.id);
      setMfaStatus(status);
      return status.isEnabled && !mfaVerified;
    } catch (error) {
      console.error('Erreur vérification MFA requis:', error);
      return false;
    }
  };

  return (
    <AuthContext.Provider
      value={{
        session,
        user,
        profile,
        loading,
        mfaRequired,
        mfaVerified,
        mfaStatus,
        signIn,
        signUp,
        signOut,
        refreshProfile,
        verifyMFA,
        checkMFAStatus,
        requiresMFA,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}
