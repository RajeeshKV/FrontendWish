import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import {
  clearAuth,
  getAuthSession,
  setAuthSession,
  subscribeUnauthorized,
} from "../api/client";
import { AuthContext, type AuthContextValue } from "./useAuth";

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState(() => getAuthSession());

  const authenticate = useCallback((token: string, expiresAt: string) => {
    setAuthSession(token, expiresAt);
    setSession(getAuthSession());
  }, []);

  const logout = useCallback(() => {
    clearAuth();
    setSession(null);
  }, []);

  useEffect(() => {
    return subscribeUnauthorized(() => {
      setSession(null);
    });
  }, []);

  useEffect(() => {
    if (!session?.expiresAt) return;
    const parsed = Date.parse(session.expiresAt);
    const msRemaining = Number.isNaN(parsed) ? 0 : Math.max(parsed - Date.now(), 0);

    const timer = window.setTimeout(() => {
      clearAuth();
      setSession(null);
    }, Math.min(msRemaining, 2_147_483_647));

    return () => window.clearTimeout(timer);
  }, [session]);

  const value = useMemo<AuthContextValue>(
    () => ({
      isAuthenticated: Boolean(session?.token),
      expiresAt: session?.expiresAt ?? null,
      authenticate,
      logout,
    }),
    [session, authenticate, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
