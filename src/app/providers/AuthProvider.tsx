import { createContext, useCallback, useContext, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import {
  clearSession,
  createDemoSession,
  getStoredSession,
  requestAuthorizedAccess,
  switchSessionRole,
} from '../../services/auth/authService';
import type { AuthResult, AuthorizedAccessPayload } from '../../services/auth/authService';
import type { AuthSession, UserRole } from '../../types';

interface AuthContextValue {
  session: AuthSession | null;
  isAuthenticated: boolean;
  isSubmitting: boolean;
  signInDemo: (role: UserRole, displayName?: string) => void;
  signInAuthorized: (payload: AuthorizedAccessPayload) => Promise<AuthResult>;
  changeRole: (role: UserRole) => void;
  signOut: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<AuthSession | null>(() => getStoredSession());
  const [isSubmitting, setIsSubmitting] = useState(false);

  const signInDemo = useCallback((role: UserRole, displayName?: string) => {
    const next = createDemoSession(role, displayName);
    setSession(next);
  }, []);

  const signInAuthorized = useCallback(
    async (payload: AuthorizedAccessPayload): Promise<AuthResult> => {
      setIsSubmitting(true);
      try {
        const result = await requestAuthorizedAccess(payload);
        if (result.ok && result.session) {
          setSession(result.session);
        }
        return result;
      } finally {
        setIsSubmitting(false);
      }
    },
    []
  );

  const changeRole = useCallback((role: UserRole) => {
    setSession((current) => {
      if (!current) return null;
      if (current.mode === 'authorized') return current; // rôle décidé par la base uniquement
      return switchSessionRole(current, role);
    });
  }, []);

  const signOut = useCallback(() => {
    clearSession();
    setSession(null);
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      session,
      isAuthenticated: Boolean(session),
      isSubmitting,
      signInDemo,
      signInAuthorized,
      changeRole,
      signOut,
    }),
    [session, isSubmitting, signInDemo, signInAuthorized, changeRole, signOut]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth doit être utilisé à l’intérieur d’un AuthProvider.');
  }
  return ctx;
}
