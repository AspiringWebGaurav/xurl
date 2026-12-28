/**
 * Admin Email Authorization — Environment-Driven
 *
 * Configure admin access via:
 *   ADMIN_EMAIL=admin@example.com
 *   ADMIN_EMAILS=admin1@example.com,admin2@example.com
 *   ADMIN_EMAIL_HASHES=1234567890123456 (optional cyrb53 hashes)
 *
 * No personal emails are hardcoded in the repository.
 */
const cyrb53 = (str: string, seed = 0): number => {
    let h1 = 0xdeadbeef ^ seed, h2 = 0x41c6ce57 ^ seed;
    for (let i = 0, ch; i < str.length; i++) {
        ch = str.charCodeAt(i);
        h1 = Math.imul(h1 ^ ch, 2654435761);
        h2 = Math.imul(h2 ^ ch, 1597334677);
    }
    h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
    h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
    return 4294967296 * (2097151 & h2) + (h1 >>> 0);
};

const stripWrappingQuotes = (value: string): string => {
    const trimmed = value.trim();
    if (
        trimmed.length >= 2 &&
        ((trimmed.startsWith('"') && trimmed.endsWith('"')) ||
            (trimmed.startsWith("'") && trimmed.endsWith("'")))
    ) {
        return trimmed.slice(1, -1).trim();
    }
    return trimmed;
};

export function getAdminHashes(): number[] {
    const raw = stripWrappingQuotes(process.env.ADMIN_EMAIL_HASHES || "");
    if (!raw) return [];
    return raw
        .split(",")
        .map((v) => Number(stripWrappingQuotes(v)))
        .filter((n) => Number.isFinite(n) && n > 0);
}

export function isAdminEmail(email: string | null | undefined): boolean {
    if (!email) {
        return false;
    }
    const cleanEmail = stripWrappingQuotes(email).toLowerCase();

    // Dynamic environment override support (single or comma-separated emails)
    const envAdmins = [process.env.ADMIN_EMAIL, process.env.ADMIN_EMAILS]
        .filter((v): v is string => Boolean(v && v.trim()))
        .map((v) => stripWrappingQuotes(v))
        .join(",");
    if (envAdmins) {
        const allowed = envAdmins
            .toLowerCase()
            .split(",")
            .map((e) => stripWrappingQuotes(e))
            .filter(Boolean);
        if (allowed.includes(cleanEmail)) {
            return true;
        }
    }

    const hashes = getAdminHashes();
    if (hashes.length > 0) {
        const hash = cyrb53(cleanEmail);
        return hashes.includes(hash);
    }

    return false;
}

