import { describe, expect, it, vi } from "vitest";
import {
  ApiError,
  api,
  getAuthSession,
  setAuthSession,
  subscribeAuthChange,
} from "./client";

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

describe("api client refresh flow", () => {
  it("refreshes an expired/rejected access token once, rotates tokens, and retries", async () => {
    const futureAccess = new Date(Date.now() + 60_000).toISOString();
    const futureRefresh = new Date(Date.now() + 3_600_000).toISOString();

    setAuthSession({
      token: "old-jwt",
      expiresAt: futureAccess,
      refreshToken: "old-refresh",
      refreshExpiresAt: futureRefresh,
    });

    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(new Response(null, { status: 401 }))
      .mockResolvedValueOnce(
        jsonResponse({
          token: "new-jwt",
          expiresAt: futureAccess,
          refreshToken: "new-refresh",
          refreshExpiresAt: futureRefresh,
        }),
      )
      .mockResolvedValueOnce(jsonResponse({ items: [], page: 1, size: 20, total: 0, totalPages: 1 }));

    vi.stubGlobal("fetch", fetchMock);

    const result = await api<{ total: number }>("/api/admin/products/?page=1&size=20");

    expect(result.total).toBe(0);
    expect(fetchMock).toHaveBeenCalledTimes(3);

    const refreshCall = fetchMock.mock.calls[1]!;
    expect(refreshCall[0]).toBe("http://localhost:5080/api/admin/refresh");
    expect(refreshCall[1]?.body).toBe(JSON.stringify({ refreshToken: "old-refresh" }));

    const retryHeaders = new Headers(fetchMock.mock.calls[2]![1]?.headers);
    expect(retryHeaders.get("Authorization")).toBe("Bearer new-jwt");

    expect(getAuthSession()).toEqual({
      token: "new-jwt",
      expiresAt: futureAccess,
      refreshToken: "new-refresh",
      refreshExpiresAt: futureRefresh,
    });
  });

  it("shares a single refresh request across concurrent 401 responses", async () => {
    const futureAccess = new Date(Date.now() + 60_000).toISOString();
    const futureRefresh = new Date(Date.now() + 3_600_000).toISOString();

    setAuthSession({
      token: "stale-jwt",
      expiresAt: futureAccess,
      refreshToken: "refresh-1",
      refreshExpiresAt: futureRefresh,
    });

    let refreshCount = 0;
    const fetchMock = vi.fn<typeof fetch>(async (url, init) => {
      const target = String(url);
      if (target.endsWith("/api/admin/refresh")) {
        refreshCount += 1;
        return jsonResponse({
          token: "fresh-jwt",
          expiresAt: futureAccess,
          refreshToken: "refresh-2",
          refreshExpiresAt: futureRefresh,
        });
      }

      const authHeader = new Headers(init?.headers).get("Authorization");
      if (authHeader === "Bearer stale-jwt") {
        return new Response(null, { status: 401 });
      }
      return jsonResponse({ ok: true });
    });

    vi.stubGlobal("fetch", fetchMock);

    const [a, b] = await Promise.all([
      api<{ ok: boolean }>("/api/admin/products/?page=1"),
      api<{ ok: boolean }>("/api/admin/products/?page=2"),
    ]);

    expect(a.ok).toBe(true);
    expect(b.ok).toBe(true);
    expect(refreshCount).toBe(1);
    expect(getAuthSession()?.refreshToken).toBe("refresh-2");
  });

  it("clears session and notifies listeners when refresh fails with 401", async () => {
    const futureAccess = new Date(Date.now() + 60_000).toISOString();
    const futureRefresh = new Date(Date.now() + 3_600_000).toISOString();

    setAuthSession({
      token: "stale-jwt",
      expiresAt: futureAccess,
      refreshToken: "revoked-refresh",
      refreshExpiresAt: futureRefresh,
    });

    const listener = vi.fn();
    const unsubscribe = subscribeAuthChange(listener);

    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(new Response(null, { status: 401 }))
      .mockResolvedValueOnce(new Response(null, { status: 401 }));

    vi.stubGlobal("fetch", fetchMock);

    await expect(api("/api/admin/products/?page=1")).rejects.toBeInstanceOf(ApiError);

    expect(getAuthSession()).toBeNull();
    expect(listener).toHaveBeenCalledWith(null);
    unsubscribe();
  });

  it("does not trigger refresh when /api/admin/login returns 401", async () => {
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(new Response(null, { status: 401 }));

    vi.stubGlobal("fetch", fetchMock);

    await expect(
      api("/api/admin/login", {
        method: "POST",
        body: JSON.stringify({ username: "admin", password: "bad" }),
      }),
    ).rejects.toBeInstanceOf(ApiError);

    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});
