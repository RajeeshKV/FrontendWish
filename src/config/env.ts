export interface AppConfig {
  apiBaseUrl: string;
  pageSize: number;
}

const DEFAULT_PAGE_SIZE = 20;
const MIN_PAGE_SIZE = 1;
const MAX_PAGE_SIZE = 100;

function parseApiBaseUrl(rawValue: string | undefined): string {
  const trimmed = rawValue?.trim() ?? "";
  if (!trimmed) {
    throw new Error(
      "Missing required VITE_API_BASE environment variable. Set VITE_API_BASE in .env.local for local development or in Vercel Project Settings -> Environment Variables.",
    );
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    throw new Error(
      `Invalid VITE_API_BASE value "${trimmed}". Expected an absolute http:// or https:// URL.`,
    );
  }

  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    throw new Error(
      `Invalid VITE_API_BASE protocol "${parsed.protocol}". Expected http: or https:.`,
    );
  }

  return trimmed.replace(/\/+$/, "");
}

function parsePageSize(rawValue: string | undefined): number {
  const trimmed = rawValue?.trim();
  if (!trimmed) return DEFAULT_PAGE_SIZE;

  const parsed = Number.parseInt(trimmed, 10);
  if (!Number.isFinite(parsed) || parsed < MIN_PAGE_SIZE || parsed > MAX_PAGE_SIZE) {
    throw new Error(
      `Invalid VITE_PAGE_SIZE value "${trimmed}". Expected an integer between ${MIN_PAGE_SIZE} and ${MAX_PAGE_SIZE}.`,
    );
  }
  return parsed;
}

export function loadConfig(env: Record<string, string | undefined> = import.meta.env): AppConfig {
  return {
    apiBaseUrl: parseApiBaseUrl(env.VITE_API_BASE),
    pageSize: parsePageSize(env.VITE_PAGE_SIZE),
  };
}

let cachedConfig: AppConfig | null = null;

export function getConfig(): AppConfig {
  if (!cachedConfig) {
    cachedConfig = loadConfig();
  }
  return cachedConfig;
}
