import { z } from "zod";

// Prevent Zod v4's lazy `Function("")` JIT feature-detection probe from
// triggering CSP `kEvalViolation` errors in client bundles.
z.config({ jitless: true });

const isProd = process.env.NODE_ENV === "production";

const envSchema = z.object({
    NEXT_PUBLIC_APP_URL: z.string().url().default("https://xurl.eu.cc"),
    NEXT_PUBLIC_SHORT_DOMAIN: z.string().default("xurl.eu.cc"),
    NEXT_PUBLIC_API_BASE: z.string().url().default("https://xurl.eu.cc/api"),
    NEXT_PUBLIC_ENVIRONMENT: z.enum(["development", "production", "test"]).default(isProd ? "production" : "development"),

    // Firebase configuration
    NEXT_PUBLIC_FIREBASE_API_KEY: z.string().min(1, "Firebase API Key is required"),
    NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN: z.string().min(1, "Firebase Auth Domain is required"),
    NEXT_PUBLIC_FIREBASE_PROJECT_ID: z.string().min(1, "Firebase Project ID is required"),
    NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET: z.string().min(1, "Firebase Storage Bucket is required"),
    NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID: z.string().min(1, "Firebase Messaging Sender ID is required"),
    NEXT_PUBLIC_FIREBASE_APP_ID: z.string().min(1, "Firebase App ID is required"),
});

const validateEnv = () => {
    try {
        const env = envSchema.parse({
            NEXT_PUBLIC_APP_URL: process.env.NEXT_PUBLIC_APP_URL,
            NEXT_PUBLIC_SHORT_DOMAIN: process.env.NEXT_PUBLIC_SHORT_DOMAIN,
            NEXT_PUBLIC_API_BASE: process.env.NEXT_PUBLIC_API_BASE,
            NEXT_PUBLIC_ENVIRONMENT: process.env.NEXT_PUBLIC_ENVIRONMENT,
            NEXT_PUBLIC_FIREBASE_API_KEY: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
            NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
            NEXT_PUBLIC_FIREBASE_PROJECT_ID: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
            NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
            NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
            NEXT_PUBLIC_FIREBASE_APP_ID: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
        });
        return env;
    } catch (error) {
        console.warn("⚠️ Invalid or missing environment variables (using failsafe defaults):", error instanceof Error ? error.message : String(error));
        return {
            NEXT_PUBLIC_APP_URL: process.env.NEXT_PUBLIC_APP_URL || "https://xurl.eu.cc",
            NEXT_PUBLIC_SHORT_DOMAIN: process.env.NEXT_PUBLIC_SHORT_DOMAIN || "xurl.eu.cc",
            NEXT_PUBLIC_API_BASE: process.env.NEXT_PUBLIC_API_BASE || "https://xurl.eu.cc/api",
            NEXT_PUBLIC_ENVIRONMENT: (isProd ? "production" : "development") as "production" | "development" | "test",
            NEXT_PUBLIC_FIREBASE_API_KEY: process.env.NEXT_PUBLIC_FIREBASE_API_KEY || "unconfigured-api-key",
            NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN || "unconfigured.firebaseapp.com",
            NEXT_PUBLIC_FIREBASE_PROJECT_ID: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID || "unconfigured-project",
            NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET || "unconfigured.appspot.com",
            NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID || "000000000000",
            NEXT_PUBLIC_FIREBASE_APP_ID: process.env.NEXT_PUBLIC_FIREBASE_APP_ID || "1:000000000000:web:0000000000000000",
        };
    }
};

export const env = validateEnv();
