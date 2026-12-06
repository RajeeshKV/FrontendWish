import { createContext, useContext } from "react";
import type { AuthSession } from "../api/client";

export interface AuthContextValue {
  isAuthenticated: boolean;
  expiresAt: string | null;
  refreshExpiresAt: string | null;
  authenticate: (session: AuthSession) => void;
  logout: () => Promise<void>;
}

export const AuthContext = createContext<AuthContextValue | null>(null);

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used within AuthProvider");
  }
  return ctx;
}
