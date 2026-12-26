import crypto from "crypto";

const API_KEY_PREFIX = "xurl_sk_live_";

function getEncryptionSecret(): string {
    const primary = process.env.API_KEY_ENCRYPTION_SECRET?.trim();
    if (primary) {
        return primary;
    }

    if (process.env.NODE_ENV === "production") {
        throw new Error(
            "API_KEY_ENCRYPTION_SECRET must be configured in production for API key encryption."
        );
    }

    const devFallback =
        process.env.RAZORPAY_WEBHOOK_SECRET ||
        process.env.RAZORPAY_KEY_SECRET ||
        process.env.CRON_SECRET ||
        process.env.CLEANUP_SECRET ||
        process.env.FIREBASE_PRIVATE_KEY;

    if (!devFallback) {
        throw new Error(
            "API_KEY_ENCRYPTION_SECRET is not configured. Set it in .env.local before encrypting or decrypting API keys."
        );
    }

    return devFallback;
}

function getEncryptionKey(): Buffer {
    return crypto.createHash("sha256").update(getEncryptionSecret()).digest();
}

export function generateApiKey(): string {
    return `${API_KEY_PREFIX}${crypto.randomBytes(24).toString("base64url")}`;
}

export function hashApiKey(apiKey: string): string {
    return crypto.createHash("sha256").update(apiKey).digest("hex");
}

export function encryptApiKey(apiKey: string): string {
    const iv = crypto.randomBytes(12);
    const cipher = crypto.createCipheriv("aes-256-gcm", getEncryptionKey(), iv);
    const encrypted = Buffer.concat([cipher.update(apiKey, "utf8"), cipher.final()]);
    const authTag = cipher.getAuthTag();

    return `${iv.toString("base64url")}.${encrypted.toString("base64url")}.${authTag.toString("base64url")}`;
}

export function decryptApiKey(payload: string): string | null {
    const [ivPart, encryptedPart, authTagPart] = payload.split(".");
    if (!ivPart || !encryptedPart || !authTagPart) {
        return null;
    }

    // Fail closed loudly if encryption secret is missing in production
    const key = getEncryptionKey();

    try {
        const decipher = crypto.createDecipheriv(
            "aes-256-gcm",
            key,
            Buffer.from(ivPart, "base64url")
        );
        decipher.setAuthTag(Buffer.from(authTagPart, "base64url"));

        const decrypted = Buffer.concat([
            decipher.update(Buffer.from(encryptedPart, "base64url")),
            decipher.final(),
        ]);

        return decrypted.toString("utf8");
    } catch {
        // Return null gracefully when auth tag verification fails or secret changed
        return null;
    }
}

