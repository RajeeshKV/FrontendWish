import { getConfig } from "../config/env";
import type { ValidationProblem } from "../types/wishlist";

const AUTH_STORAGE_KEY = "wl_auth";

interface StoredAuth {
  token: string;
  expiresAt: string;
}

let inMemoryAuth: StoredAuth | null = null;
const unauthorizedListeners = new Set<() => void>();

function isExpired(expiresAt: string): boolean {
  const timestamp = Date.parse(expiresAt);
  if (Number.isNaN(timestamp)) return true;
  return timestamp <= Date.now();
}

function readStoredAuth(): StoredAuth | null {
  if (inMemoryAuth) {
    if (isExpired(inMemoryAuth.expiresAt)) {
      clearAuth();
      return null;
    }
    return inMemoryAuth;
  }

  try {
    const raw = sessionStorage.getItem(AUTH_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<StoredAuth>;
    if (!parsed.token || !parsed.expiresAt || isExpired(parsed.expiresAt)) {
      sessionStorage.removeItem(AUTH_STORAGE_KEY);
      return null;
    }
    inMemoryAuth = { token: parsed.token, expiresAt: parsed.expiresAt };
    return inMemoryAuth;
  } catch {
    return null;
  }
}

export function getAuthSession(): StoredAuth | null {
  return readStoredAuth();
}

export function getToken(): string | null {
  return readStoredAuth()?.token ?? null;
}

export function setAuthSession(token: string, expiresAt: string): void {
  if (isExpired(expiresAt)) {
    clearAuth();
    return;
  }
  inMemoryAuth = { token, expiresAt };
  try {
    sessionStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(inMemoryAuth));
  } catch {
    // Ignore storage quota / restricted context errors; memory state remains valid.
  }
}

export function clearAuth(): void {
  inMemoryAuth = null;
  try {
    sessionStorage.removeItem(AUTH_STORAGE_KEY);
  } catch {
    // Ignore storage errors.
  }
}

export function subscribeUnauthorized(listener: () => void): () => void {
  unauthorizedListeners.add(listener);
  return () => {
    unauthorizedListeners.delete(listener);
  };
}

function notifyUnauthorized(): void {
  unauthorizedListeners.forEach((listener) => listener());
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
}

export async function api<T>(path: string, init: RequestInit = {}): Promise<T> {
  const { apiBaseUrl } = getConfig();
  const headers = new Headers(init.headers);

  if (init.body !== undefined && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  const token = getToken();
  if (token && !headers.has("Authorization")) {
    headers.set("Authorization", `Bearer ${token}`);
  }

  const response = await fetch(`${apiBaseUrl}${path}`, {
    ...init,
    headers,
  });

  if (response.status === 204 || response.status === 202) {
    return undefined as T;
  }

  if (response.status === 401) {
    const hadToken = Boolean(token);
    clearAuth();
    if (hadToken) {
      notifyUnauthorized();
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
