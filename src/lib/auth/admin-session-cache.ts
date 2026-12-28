/**
 * Client-side 5-minute sessionStorage cache for `/api/admin/session`.
 * Prevents redundant serverless Function Invocations when navigating between
 * `/` and authenticated AppShell routes.
 */

const ADMIN_SESSION_TTL_MS = 5 * 60_000;

export function clearAdminSessionCache(uid?: string): void {
  try {
    if (uid) {
      sessionStorage.removeItem(`xurl_is_admin:${uid}`);
      return;
    }
    const keysToRemove: string[] = [];
    for (let i = 0; i < sessionStorage.length; i++) {
      const key = sessionStorage.key(i);
      if (key?.startsWith("xurl_is_admin:")) keysToRemove.push(key);
    }
    for (const key of keysToRemove) sessionStorage.removeItem(key);
  } catch {
    // Ignore sessionStorage errors (e.g., private browsing)
  }
}

export async function checkIsAdminCached(
  uid: string,
  getIdToken: () => Promise<string | null>,
  options?: { force?: boolean }
): Promise<boolean> {
  const cacheKey = `xurl_is_admin:${uid}`;
  if (!options?.force) {
    try {
      const cached = sessionStorage.getItem(cacheKey);
      if (cached) {
        const parsed = JSON.parse(cached) as { ok?: boolean; exp?: number };
        if (typeof parsed.exp === "number" && parsed.exp > Date.now()) {
          return Boolean(parsed.ok);
        }
      }
    } catch {
      // Ignore sessionStorage errors (e.g., private browsing)
    }
  }

  const token = await getIdToken();
  if (!token) return false;

  const res = await fetch("/api/admin/session", {
    headers: { Authorization: `Bearer ${token}` },
    cache: "no-store",
  });
  const data = (await res.json().catch(() => ({}))) as { isAdmin?: boolean };
  const ok = Boolean(res.ok && data.isAdmin);

  // Only cache definitive outcomes (200 ok or 403 forbidden).
  // Never cache transient 401/500/network failures.
  if (ok || res.status === 403) {
    try {
      sessionStorage.setItem(
        cacheKey,
        JSON.stringify({ ok, exp: Date.now() + ADMIN_SESSION_TTL_MS })
      );
    } catch {
      // Ignore sessionStorage errors
    }
  }

  return ok;
}
