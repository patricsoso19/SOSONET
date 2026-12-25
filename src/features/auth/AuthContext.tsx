"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import type { PublicUserProfile } from "@/lib/auth/types";

export interface AuthProvidersInfo {
  emailPassword: boolean;
  emailVerificationDelivery: boolean;
  google: boolean;
  apple: boolean;
  phoneOtp: boolean;
}

interface AuthContextValue {
  loading: boolean;
  authenticated: boolean;
  user: PublicUserProfile | null;
  providers: AuthProvidersInfo;
  refreshSession: () => Promise<void>;
  logout: () => Promise<void>;
}

const DEFAULT_PROVIDERS: AuthProvidersInfo = {
  emailPassword: true,
  emailVerificationDelivery: false,
  google: false,
  apple: false,
  phoneOtp: false,
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [loading, setLoading] = useState(true);
  const [user, setUser] = useState<PublicUserProfile | null>(null);
  const [providers, setProviders] = useState<AuthProvidersInfo>(DEFAULT_PROVIDERS);

  const refreshSession = useCallback(async () => {
    try {
      const res = await fetch("/api/auth/me", { cache: "no-store" });
      if (!res.ok) {
        setUser(null);
        return;
      }
      const data = (await res.json()) as {
        authenticated?: boolean;
        user?: PublicUserProfile | null;
        providers?: AuthProvidersInfo;
      };
      setUser(data.authenticated && data.user ? data.user : null);
      if (data.providers) setProviders(data.providers);
    } catch {
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/auth/me", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then(
        (
          data: {
            authenticated?: boolean;
            user?: PublicUserProfile | null;
            providers?: AuthProvidersInfo;
          } | null,
        ) => {
          if (cancelled) return;
          setUser(data?.authenticated && data.user ? data.user : null);
          if (data?.providers) setProviders(data.providers);
        },
      )
      .catch(() => {
        if (!cancelled) setUser(null);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const logout = useCallback(async () => {
    try {
      await fetch("/api/auth/logout", { method: "POST" });
    } finally {
      setUser(null);
    }
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      loading,
      authenticated: Boolean(user),
      user,
      providers,
      refreshSession,
      logout,
    }),
    [loading, user, providers, refreshSession, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used inside AuthProvider");
  }
  return ctx;
}
