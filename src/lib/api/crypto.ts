import crypto from "crypto";

const API_KEY_PREFIX = "xurl_sk_live_";

let warnedMissingEncryptionSecret = false;

function getEncryptionSecret(): string {
    const primary = process.env.API_KEY_ENCRYPTION_SECRET?.trim();
    if (primary) {
        return primary;
    }

    const fallback =
        process.env.RAZORPAY_WEBHOOK_SECRET?.trim() ||
        process.env.RAZORPAY_KEY_SECRET?.trim() ||
        process.env.CRON_SECRET?.trim() ||
        process.env.CLEANUP_SECRET?.trim() ||
        process.env.FIREBASE_PRIVATE_KEY?.trim();

    if (!fallback) {
        throw new Error(
            "API_KEY_ENCRYPTION_SECRET is not configured and no server secret fallback is available."
        );
    }

    if (!warnedMissingEncryptionSecret && process.env.NODE_ENV === "production") {
        warnedMissingEncryptionSecret = true;
        console.warn(
            "[api-crypto] API_KEY_ENCRYPTION_SECRET is not set; deriving encryption key from existing server-only secret fallback. Set API_KEY_ENCRYPTION_SECRET in Vercel for dedicated key isolation."
        );
    }

    return `xurl_api_key_v1:${fallback}`;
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

