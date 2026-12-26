/**
 * Cloudflare Turnstile Client Helper
 * Resolves the site key safely across localhost and production domains.
 */

export const CLOUDFLARE_TEST_SITE_KEY_PASS = "1x00000000000000000000AA";
export const CLOUDFLARE_TEST_SITE_KEY_FAIL = "2x00000000000000000000AB";

export function isLocalTurnstileHost(): boolean {
  if (typeof window === "undefined") {
    return process.env.NODE_ENV !== "production";
  }
  const hostname = window.location.hostname.toLowerCase();
  return (
    hostname === "localhost" ||
    hostname === "127.0.0.1" ||
    hostname === "0.0.0.0" ||
    hostname.endsWith(".localhost") ||
    hostname.endsWith(".local")
  );
}

export function getTurnstileSiteKey(configuredKey?: string | null): string {
  if (isLocalTurnstileHost()) {
    return CLOUDFLARE_TEST_SITE_KEY_PASS;
  }
  const resolved = (configuredKey ?? process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY ?? "").trim();
  return resolved;
}
