/**
 * Sanitizes a `?next=` redirect target so it can only navigate to a safe
 * same-origin relative path (starts with `/`, never `//`, no backslashes,
 * no protocol schemes, no control characters).
 */
export function sanitizeNextPath(
  raw: string | null | undefined,
  fallback = "/app"
): string {
  if (!raw || typeof raw !== "string") return fallback;
  const trimmed = raw.trim();
  if (!trimmed) return fallback;

  // Reject control characters or whitespace inside path
  if (/[\u0000-\u001F\u007F]/.test(trimmed)) return fallback;

  // Must start with a single `/` and must not start with `//` or `/\`
  if (!trimmed.startsWith("/") || trimmed.startsWith("//") || trimmed.startsWith("/\\")) {
    return fallback;
  }

  // Reject backslash anywhere (some browsers normalize `\` to `/`)
  if (trimmed.includes("\\")) return fallback;

  // Parse relative to a dummy origin and verify the origin cannot be changed
  try {
    const base = new URL("https://xurl.local");
    const parsed = new URL(trimmed, base);
    if (parsed.origin !== base.origin) return fallback;
    return `${parsed.pathname}${parsed.search}${parsed.hash}`;
  } catch {
    return fallback;
  }
}
