/**
 * Client-side 5-minute sessionStorage cache for `/api/admin/session`.
 * Prevents redundant serverless Function Invocations when navigating between
 * `/` and authenticated AppShell routes.
 */

const ADMIN_SESSION_TTL_MS = 5 * 60_000;

export async function checkIsAdminCached(
  uid: string,
  getIdToken: () => Promise<string | null>
): Promise<boolean> {
  const cacheKey = `xurl_is_admin:${uid}`;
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

  const token = await getIdToken();
  if (!token) return false;

  const res = await fetch("/api/admin/session", {
    headers: { Authorization: `Bearer ${token}` },
    cache: "no-store",
  });
  const data = (await res.json().catch(() => ({}))) as { isAdmin?: boolean };
  const ok = Boolean(res.ok && data.isAdmin);

  try {
    sessionStorage.setItem(
      cacheKey,
      JSON.stringify({ ok, exp: Date.now() + ADMIN_SESSION_TTL_MS })
    );
  } catch {
    // Ignore sessionStorage errors
  }

  return ok;
}
