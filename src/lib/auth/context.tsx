'use client';

import React, { createContext, useContext, useEffect, useState } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import type { AuthSession } from '@/types';
import * as authService from '@/lib/services/auth.service';

interface AuthContextType {
  session: AuthSession | null;
  isLoading: boolean;
  login: (accessCode: string) => Promise<{ success: boolean; error?: string }>;
  logout: () => Promise<void>;
  selectedOrgId: string | null;
  setSelectedOrgId: (orgId: string | null) => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<AuthSession | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [selectedOrgId, setSelectedOrgId] = useState<string | null>(null);
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    // Check session on mount
    const current = authService.getSession();
    setSession(current);
    setIsLoading(false);
  }, []);

  useEffect(() => {
    if (isLoading) return;
    // Protected route check
    if (!session && pathname !== '/login') {
      router.push('/login');
    } else if (session && pathname === '/login') {
      router.push('/dashboard');
    }
  }, [session, isLoading, pathname, router]);

  const login = async (accessCode: string) => {
    const res = await authService.login(accessCode);
    if (res.success && res.session) {
      setSession(res.session);
      router.push('/dashboard');
      return { success: true };
    }
    return { success: false, error: res.error };
  };

  const logout = async () => {
    await authService.logout();
    setSession(null);
    router.push('/login');
  };

  return (
    <AuthContext.Provider
      value={{
        session,
        isLoading,
        login,
        logout,
        selectedOrgId,
        setSelectedOrgId,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
