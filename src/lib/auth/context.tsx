'use client';

import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import type { AuthSession } from '@/types';
import * as authService from '@/lib/services/auth.service';

interface LoginOptions {
  delayRedirectMs?: number;
  onVerified?: () => void;
}

interface AuthContextType {
  session: AuthSession | null;
  isLoading: boolean;
  login: (
    accessCode: string,
    totpCode?: string,
    options?: LoginOptions,
  ) => Promise<authService.LoginResult>;
  logout: (reason?: 'idle' | 'expired') => Promise<void>;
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
    let active = true;
    (async () => {
      const current = authService.getSession();
      if (current) {
        // Verify localStorage session against the httpOnly server cookie
        const status = await authService.fetchAuthStatus();
        if (!active) return;
        if (status && !status.authenticated) {
          authService.clearLocalSession();
          setSession(null);
          setIsLoading(false);
          return;
        }
      }
      if (!active) return;
      setSession(current);
      setIsLoading(false);
    })();
    return () => {
      active = false;
    };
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

  const login = useCallback(
    async (accessCode: string, totpCode?: string, options?: LoginOptions) => {
      const res = await authService.login(accessCode, totpCode);
      if (res.success && res.session) {
        options?.onVerified?.();
        if (options?.delayRedirectMs && options.delayRedirectMs > 0) {
          await new Promise((resolve) => setTimeout(resolve, options.delayRedirectMs));
        }
        setSession(res.session);
        router.push('/dashboard');
        return res;
      }
      return res;
    },
    [router],
  );

  const logout = useCallback(
    async (reason?: 'idle' | 'expired') => {
      await authService.logout();
      setSession(null);
      router.push(reason ? `/login?reason=${reason}` : '/login');
    },
    [router],
  );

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
