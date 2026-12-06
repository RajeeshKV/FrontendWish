import { describe, expect, it } from "vitest";
import {
  detectDevicePlatform,
  normalizeProductUrl,
  resolveMyntraNavigation,
} from "./myntraLink";

describe("detectDevicePlatform", () => {
  it("detects Android user agents", () => {
    expect(
      detectDevicePlatform(
        "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 Chrome/120.0.0.0 Mobile Safari/537.36",
        5,
      ),
    ).toBe("android");
  });

  it("detects iPhone and iPadOS user agents", () => {
    expect(
      detectDevicePlatform(
        "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15",
        5,
      ),
    ).toBe("ios");

    expect(
      detectDevicePlatform(
        "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15",
        5,
      ),
    ).toBe("ios");
  });

  it("detects desktop user agents", () => {
    expect(
      detectDevicePlatform(
        "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36",
        0,
      ),
    ).toBe("desktop");
  });
});

describe("normalizeProductUrl", () => {
  it("upgrades bare myntra.com http links to https://www.myntra.com", () => {
    const parsed = normalizeProductUrl("http://myntra.com/kurtis/123/buy");
    expect(parsed?.toString()).toBe("https://www.myntra.com/kurtis/123/buy");
  });

  it("rejects unsafe javascript URLs", () => {
    expect(normalizeProductUrl("javascript:alert(1)")).toBeNull();
  });
});

describe("resolveMyntraNavigation", () => {
  it("builds an Android intent URI with browser fallback for Myntra URLs", () => {
    const target = resolveMyntraNavigation(
      "https://www.myntra.com/kurtis/brand/kurti-set/12345/buy",
      "android",
    );

    expect(target).not.toBeNull();
    expect(target?.href).toBe("https://www.myntra.com/kurtis/brand/kurti-set/12345/buy");
    expect(target?.actionHref).toBe(
      "intent://www.myntra.com/kurtis/brand/kurti-set/12345/buy#Intent;scheme=https;package=com.myntra.android;S.browser_fallback_url=https%3A%2F%2Fwww.myntra.com%2Fkurtis%2Fbrand%2Fkurti-set%2F12345%2Fbuy;end",
    );
    expect(target?.target).toBe("_self");
  });

  it("uses direct top-level Universal Link navigation on iOS", () => {
    const target = resolveMyntraNavigation(
      "https://www.myntra.com/kurtis/brand/kurti-set/12345/buy",
      "ios",
    );

    expect(target).toEqual({
      href: "https://www.myntra.com/kurtis/brand/kurti-set/12345/buy",
      actionHref: "https://www.myntra.com/kurtis/brand/kurti-set/12345/buy",
      isMobileAppHandoff: true,
      target: "_self",
      rel: "noopener noreferrer",
    });
  });

  it("opens in a new tab on desktop", () => {
    const target = resolveMyntraNavigation(
      "https://www.myntra.com/kurtis/brand/kurti-set/12345/buy",
      "desktop",
    );

    expect(target?.target).toBe("_blank");
    expect(target?.isMobileAppHandoff).toBe(false);
  });

  it("does not force Myntra Android package on non-Myntra shortlinks", () => {
    const target = resolveMyntraNavigation("https://bit.ly/myntra-find", "android");
    expect(target?.actionHref).toBe("https://bit.ly/myntra-find");
  });
});
