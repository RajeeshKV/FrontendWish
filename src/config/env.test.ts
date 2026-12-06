import { describe, expect, it } from "vitest";
import { loadConfig } from "./env";

describe("loadConfig", () => {
  it("parses valid configuration and strips trailing slashes", () => {
    const config = loadConfig({
      VITE_API_BASE: "https://api.wish.example.com///",
      VITE_PAGE_SIZE: "24",
    });

    expect(config).toEqual({
      apiBaseUrl: "https://api.wish.example.com",
      pageSize: 24,
    });
  });

  it("uses default pageSize 20 when VITE_PAGE_SIZE is omitted", () => {
    const config = loadConfig({
      VITE_API_BASE: "http://localhost:5080",
    });

    expect(config.pageSize).toBe(20);
  });

  it("throws when VITE_API_BASE is missing", () => {
    expect(() => loadConfig({})).toThrow(/VITE_API_BASE/);
  });

  it("throws when VITE_API_BASE uses a non-http protocol", () => {
    expect(() => loadConfig({ VITE_API_BASE: "ftp://example.com" })).toThrow(
      /protocol/i,
    );
  });

  it("throws when VITE_PAGE_SIZE is out of range", () => {
    expect(() =>
      loadConfig({ VITE_API_BASE: "http://localhost:5080", VITE_PAGE_SIZE: "101" }),
    ).toThrow(/VITE_PAGE_SIZE/);
  });
});
