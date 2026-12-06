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
  getRefreshToken,
  setAuthSession,
  subscribeAuthChange,
  type AuthSession,
} from "../api/client";
import { logout as revokeRefreshToken } from "../api/wishlist";
import { AuthContext, type AuthContextValue } from "./useAuth";

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<AuthSession | null>(() => getAuthSession());

  const authenticate = useCallback((next: AuthSession) => {
    setAuthSession(next);
  }, []);

  const logout = useCallback(async () => {
    const refreshToken = getRefreshToken();
    clearAuth();
    if (refreshToken) {
      await revokeRefreshToken(refreshToken).catch(() => undefined);
    }
  }, []);

  useEffect(() => {
    return subscribeAuthChange((nextSession) => {
      setSession(nextSession);
    });
  }, []);

  useEffect(() => {
    const expiryIso = session?.refreshExpiresAt || session?.expiresAt;
    if (!expiryIso) return;

    const parsed = Date.parse(expiryIso);
    const msRemaining = Number.isNaN(parsed) ? 0 : Math.max(parsed - Date.now(), 0);

    const timer = window.setTimeout(() => {
      clearAuth();
    }, Math.min(msRemaining, 2_147_483_647));

    return () => window.clearTimeout(timer);
  }, [session]);

  const value = useMemo<AuthContextValue>(
    () => ({
      isAuthenticated: Boolean(session),
      expiresAt: session?.expiresAt ?? null,
      refreshExpiresAt: session?.refreshExpiresAt ?? null,
      authenticate,
      logout,
    }),
    [session, authenticate, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
