import { getConfig } from "../config/env";
import type { RefreshResponse, ValidationProblem } from "../types/wishlist";

const AUTH_STORAGE_KEY = "wl_auth";
const TOKEN_EXPIRY_SKEW_MS = 5_000;

export interface AuthSession {
  token: string;
  expiresAt: string;
  refreshToken: string;
  refreshExpiresAt: string;
}

let inMemoryAuth: AuthSession | null = null;
let refreshInFlight: Promise<string | null> | null = null;

const authListeners = new Set<(session: AuthSession | null) => void>();

const AUTH_EXEMPT_PATHS = new Set([
  "/api/admin/login",
  "/api/admin/refresh",
  "/api/admin/logout",
  "/api/admin/bootstrap",
  "/api/admin/forgot-password",
  "/api/admin/reset-password",
]);

function isExpired(isoTimestamp: string, skewMs = 0): boolean {
  const timestamp = Date.parse(isoTimestamp);
  if (Number.isNaN(timestamp)) return true;
  return timestamp - skewMs <= Date.now();
}

function hasValidSession(candidate: AuthSession): boolean {
  const accessValid = Boolean(candidate.token) && !isExpired(candidate.expiresAt);
  const refreshValid =
    Boolean(candidate.refreshToken) && !isExpired(candidate.refreshExpiresAt);
  return accessValid || refreshValid;
}

function readStoredAuth(): AuthSession | null {
  if (inMemoryAuth) {
    if (!hasValidSession(inMemoryAuth)) {
      clearAuth();
      return null;
    }
    return inMemoryAuth;
  }

  try {
    const raw = sessionStorage.getItem(AUTH_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<AuthSession>;
    const candidate: AuthSession = {
      token: parsed.token ?? "",
      expiresAt: parsed.expiresAt ?? "",
      refreshToken: parsed.refreshToken ?? "",
      refreshExpiresAt: parsed.refreshExpiresAt ?? "",
    };
    if (!hasValidSession(candidate)) {
      sessionStorage.removeItem(AUTH_STORAGE_KEY);
      return null;
    }
    inMemoryAuth = candidate;
    return inMemoryAuth;
  } catch {
    return null;
  }
}

function notifyAuthListeners(session: AuthSession | null): void {
  authListeners.forEach((listener) => listener(session));
}

export function getAuthSession(): AuthSession | null {
  return readStoredAuth();
}

export function getToken(): string | null {
  const session = readStoredAuth();
  if (!session?.token || isExpired(session.expiresAt)) {
    return null;
  }
  return session.token;
}

export function getRefreshToken(): string | null {
  const session = readStoredAuth();
  if (!session?.refreshToken || isExpired(session.refreshExpiresAt)) {
    return null;
  }
  return session.refreshToken;
}

export function setAuthSession(next: AuthSession): void {
  if (!hasValidSession(next)) {
    clearAuth();
    return;
  }
  inMemoryAuth = {
    token: next.token,
    expiresAt: next.expiresAt,
    refreshToken: next.refreshToken,
    refreshExpiresAt: next.refreshExpiresAt,
  };
  try {
    sessionStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(inMemoryAuth));
  } catch {
    // Ignore storage quota / restricted context errors; memory state remains valid.
  }
  notifyAuthListeners(inMemoryAuth);
}

export function clearAuth(): void {
  const hadAuth = Boolean(inMemoryAuth);
  inMemoryAuth = null;
  try {
    sessionStorage.removeItem(AUTH_STORAGE_KEY);
  } catch {
    // Ignore storage errors.
  }
  if (hadAuth) {
    notifyAuthListeners(null);
  }
}

export function subscribeAuthChange(
  listener: (session: AuthSession | null) => void,
): () => void {
  authListeners.add(listener);
  return () => {
    authListeners.delete(listener);
  };
}

export class ApiError extends Error {
  public readonly status: number;
  public readonly body: unknown;

  constructor(status: number, body: unknown, fallbackMessage?: string) {
    const parsed = body as { message?: string; title?: string } | null;
    super(parsed?.message ?? parsed?.title ?? fallbackMessage ?? `HTTP ${status}`);
    this.name = "ApiError";
    this.status = status;
    this.body = body;
  }

  getFieldErrors(): Record<string, string[]> {
    const problem = this.body as Partial<ValidationProblem> | null;
    if (!problem?.errors || typeof problem.errors !== "object") {
      return {};
    }

    const normalized: Record<string, string[]> = {};
    for (const [key, messages] of Object.entries(problem.errors)) {
      if (Array.isArray(messages) && messages.length > 0) {
        normalized[key.toLowerCase()] = messages;
      }
    }
    return normalized;
  }

  getRawErrors(): Record<string, string[]> {
    const problem = this.body as Partial<ValidationProblem> | null;
    if (!problem?.errors || typeof problem.errors !== "object") {
      return {};
    }

    const raw: Record<string, string[]> = {};
    for (const [key, messages] of Object.entries(problem.errors)) {
      if (Array.isArray(messages) && messages.length > 0) {
        raw[key] = messages;
      }
    }
    return raw;
  }
}

function isAuthExemptPath(path: string): boolean {
  const pathname = path.split("?")[0] ?? path;
  return AUTH_EXEMPT_PATHS.has(pathname);
}

export async function refreshAccessToken(): Promise<string | null> {
  if (refreshInFlight) {
    return refreshInFlight;
  }

  refreshInFlight = (async () => {
    const session = readStoredAuth();
    if (!session?.refreshToken || isExpired(session.refreshExpiresAt)) {
      clearAuth();
      return null;
    }

    const { apiBaseUrl } = getConfig();
    const response = await fetch(`${apiBaseUrl}/api/admin/refresh`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ refreshToken: session.refreshToken }),
    });

    if (response.status === 401 || response.status === 400 || response.status === 403) {
      clearAuth();
      return null;
    }

    if (!response.ok) {
      const body = await response.json().catch(() => null);
      throw new ApiError(response.status, body, "Failed to refresh session.");
    }

    const refreshed = (await response.json()) as RefreshResponse;
    setAuthSession({
      token: refreshed.token,
      expiresAt: refreshed.expiresAt,
      refreshToken: refreshed.refreshToken,
      refreshExpiresAt: refreshed.refreshExpiresAt,
    });
    return refreshed.token;
  })().finally(() => {
    refreshInFlight = null;
  });

  return refreshInFlight;
}

export async function api<T>(
  path: string,
  init: RequestInit = {},
  hasRetried = false,
): Promise<T> {
  const { apiBaseUrl } = getConfig();
  const exempt = isAuthExemptPath(path);
  const headers = new Headers(init.headers);

  if (init.body !== undefined && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  let token: string | null = null;
  if (!exempt && !headers.has("Authorization")) {
    const session = readStoredAuth();
    if (session) {
      if (session.token && !isExpired(session.expiresAt, TOKEN_EXPIRY_SKEW_MS)) {
        token = session.token;
      } else if (session.refreshToken && !isExpired(session.refreshExpiresAt)) {
        token = await refreshAccessToken();
      }
    }
    if (token) {
      headers.set("Authorization", `Bearer ${token}`);
    }
  }

  const response = await fetch(`${apiBaseUrl}${path}`, {
    ...init,
    headers,
  });

  if (response.status === 204 || response.status === 202) {
    return undefined as T;
  }

  if (response.status === 401) {
    if (!exempt && !hasRetried && getRefreshToken()) {
      const nextToken = await refreshAccessToken();
      if (nextToken) {
        const retryHeaders = new Headers(init.headers);
        if (init.body !== undefined && !retryHeaders.has("Content-Type")) {
          retryHeaders.set("Content-Type", "application/json");
        }
        retryHeaders.set("Authorization", `Bearer ${nextToken}`);
        return api<T>(path, { ...init, headers: retryHeaders }, true);
      }
    }

    if (!exempt) {
      clearAuth();
    }
    throw new ApiError(401, null, "Invalid credentials or session expired.");
  }

  if (!response.ok) {
    const body = await response.json().catch(() => null);
    throw new ApiError(response.status, body);
  }

  const text = await response.text();
  if (!text) {
    return undefined as T;
  }

  return JSON.parse(text) as T;
}
