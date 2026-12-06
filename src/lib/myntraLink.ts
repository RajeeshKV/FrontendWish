export type DevicePlatform = "android" | "ios" | "desktop";

export interface MyntraNavigationTarget {
  /** Safe normalized web/app URL suitable for <a href>. */
  href: string;
  /** URL to navigate to on click (Android uses intent:// for Myntra hosts). */
  actionHref: string;
  /** True when the link should open directly in the same context for mobile app handoff. */
  isMobileAppHandoff: boolean;
  /** Target attribute for the <a> element. */
  target: "_blank" | "_self";
  /** Rel attribute for the <a> element. */
  rel: string;
}

const MYNTRA_HOSTS = new Set(["myntra.com", "www.myntra.com", "m.myntra.com", "myntr.it"]);

export function detectDevicePlatform(
  userAgent: string = typeof navigator !== "undefined" ? navigator.userAgent : "",
  maxTouchPoints: number = typeof navigator !== "undefined" ? navigator.maxTouchPoints ?? 0 : 0,
): DevicePlatform {
  if (/android/i.test(userAgent)) {
    return "android";
  }

  if (/iphone|ipad|ipod/i.test(userAgent)) {
    return "ios";
  }

  // iPadOS 13+ reports Macintosh in the UA string while exposing touch points.
  if (/macintosh/i.test(userAgent) && maxTouchPoints > 1) {
    return "ios";
  }

  return "desktop";
}

export function isMyntraHost(hostname: string): boolean {
  const lower = hostname.toLowerCase();
  return (
    MYNTRA_HOSTS.has(lower) ||
    lower.endsWith(".myntra.com") ||
    lower === "myntra.app.link" ||
    lower.endsWith(".myntra.app.link")
  );
}

export function normalizeProductUrl(rawUrl: string): URL | null {
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;

  const candidate = /^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(trimmed) ? trimmed : `https://${trimmed}`;

  let parsed: URL;
  try {
    parsed = new URL(candidate);
  } catch {
    return null;
  }

  if (parsed.protocol === "myntra:") {
    return parsed;
  }

  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    return null;
  }

  if (isMyntraHost(parsed.hostname)) {
    parsed.protocol = "https:";
    if (parsed.hostname.toLowerCase() === "myntra.com") {
      parsed.hostname = "www.myntra.com";
    }
  }

  return parsed;
}

export function buildAndroidMyntraIntentUrl(parsed: URL): string {
  const hostAndPath = `${parsed.host}${parsed.pathname}${parsed.search}${parsed.hash}`;
  const fallback = encodeURIComponent(parsed.toString());
  return `intent://${hostAndPath}#Intent;scheme=https;package=com.myntra.android;S.browser_fallback_url=${fallback};end`;
}

export function resolveMyntraNavigation(
  rawUrl: string,
  platform: DevicePlatform = detectDevicePlatform(),
): MyntraNavigationTarget | null {
  const parsed = normalizeProductUrl(rawUrl);
  if (!parsed) return null;

  const href = parsed.toString();

  if (parsed.protocol === "myntra:") {
    return {
      href,
      actionHref: href,
      isMobileAppHandoff: true,
      target: "_self",
      rel: "noopener noreferrer",
    };
  }

  const myntraDomain = isMyntraHost(parsed.hostname);

  if (platform === "android" && myntraDomain) {
    return {
      href,
      actionHref: buildAndroidMyntraIntentUrl(parsed),
      isMobileAppHandoff: true,
      target: "_self",
      rel: "noopener noreferrer",
    };
  }

  if (platform === "ios" && myntraDomain) {
    // Universal Links on iOS trigger cleanly via cross-origin top-level navigation
    // without causing Safari's "invalid address" alert when the app isn't installed.
    return {
      href,
      actionHref: href,
      isMobileAppHandoff: true,
      target: "_self",
      rel: "noopener noreferrer",
    };
  }

  return {
    href,
    actionHref: href,
    isMobileAppHandoff: false,
    target: "_blank",
    rel: "noopener noreferrer",
  };
}
