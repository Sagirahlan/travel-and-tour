import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';

import { api, setUnauthorizedHandler } from '@/src/lib/api';
import { queryClient } from '@/src/lib/query';
import type { StaffRole, User } from '@/src/types';

interface AuthContextValue {
  user: User | null;
  loading: boolean;
  signingIn: boolean;
  signIn: (email: string, password: string) => Promise<User>;
  signOut: () => Promise<void>;
  refreshUser: () => Promise<void>;
  hasRole: (...roles: StaffRole[]) => boolean;
  isManager: boolean;
  canRefund: boolean;
  canViewAudit: boolean;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [signingIn, setSigningIn] = useState(false);

  const clearSession = useCallback(() => {
    setUser(null);
    queryClient.clear();
  }, []);

  useEffect(() => {
    setUnauthorizedHandler(clearSession);
    return () => setUnauthorizedHandler(null);
  }, [clearSession]);

  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const restored = await api.restoreSession();
        if (mounted) setUser(restored);
      } finally {
        if (mounted) setLoading(false);
      }
    })();
    return () => {
      mounted = false;
    };
  }, []);

  const signIn = useCallback(async (email: string, password: string) => {
    setSigningIn(true);
    try {
      const response = await api.login(email.trim().toLowerCase(), password);
      setUser(response.user);
      queryClient.clear();
      return response.user;
    } finally {
      setSigningIn(false);
    }
  }, []);

  const signOut = useCallback(async () => {
    await api.logout();
    clearSession();
  }, [clearSession]);

  const refreshUser = useCallback(async () => {
    const fresh = await api.me();
    setUser(fresh);
  }, []);

  const hasRole = useCallback(
    (...roles: StaffRole[]) =>
      !!user && (user.role === 'admin' || roles.includes(user.role)),
    [user],
  );

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      loading,
      signingIn,
      signIn,
      signOut,
      refreshUser,
      hasRole,
      isManager: user?.role === 'manager' || user?.role === 'admin',
      canRefund:
        user?.role === 'manager' || user?.role === 'accountant' || user?.role === 'admin',
      canViewAudit:
        user?.role === 'manager' || user?.role === 'accountant' || user?.role === 'admin',
    }),
    [user, loading, signingIn, signIn, signOut, refreshUser, hasRole],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used inside AuthProvider');
  return context;
}
