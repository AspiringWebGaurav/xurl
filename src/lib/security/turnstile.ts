/**
 * Cloudflare Turnstile Server-Side Validation Helper
 */

const CLOUDFLARE_TEST_SECRET_KEY = "1x0000000000000000000000000000000AA";
const SITEVERIFY_URL = "https://challenges.cloudflare.com/turnstile/v0/siteverify";

export interface TurnstileVerificationResult {
  success: boolean;
  error?: string;
  code?: string;
  hostname?: string;
  action?: string;
}

function isLocalHostname(hostnameHint?: string | null): boolean {
  if (!hostnameHint) return false;
  const clean = hostnameHint.toLowerCase().split(":")[0];
  return (
    clean === "localhost" ||
    clean === "127.0.0.1" ||
    clean === "0.0.0.0" ||
    clean.endsWith(".localhost") ||
    clean.endsWith(".local")
  );
}

function resolveTurnstileSecret(hostnameHint?: string | null): string {
  const configured = (
    process.env.CLOUDFLARE_TURNSTILE_SECRET_KEY ||
    process.env.TURNSTILE_SECRET_KEY ||
    process.env.TURNSTILE_SECRET ||
    ""
  ).trim();

  if (process.env.NODE_ENV !== "production" && isLocalHostname(hostnameHint)) {
    return CLOUDFLARE_TEST_SECRET_KEY;
  }

  return configured;
}

export async function verifyTurnstileToken(
  token: string | undefined | null,
  remoteIp?: string,
  hostnameHint?: string | null
): Promise<TurnstileVerificationResult> {
  if (typeof token !== "string" || token.trim().length === 0) {
    return {
      success: false,
      code: "TURNSTILE_MISSING",
      error: "Please complete the Cloudflare security check before submitting.",
    };
  }

  const cleanToken = token.trim();
  if (cleanToken.length > 2048) {
    return {
      success: false,
      code: "TURNSTILE_INVALID",
      error: "Security verification token is invalid. Please retry.",
    };
  }

  const secret = resolveTurnstileSecret(hostnameHint);
  if (!secret) {
    return {
      success: false,
      code: "TURNSTILE_UNCONFIGURED",
      error: "Security verification is not configured on the server.",
    };
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 8000);

  try {
    const form = new URLSearchParams();
    form.set("secret", secret);
    form.set("response", cleanToken);
    if (remoteIp && remoteIp !== "unknown") {
      form.set("remoteip", remoteIp);
    }

    const res = await fetch(SITEVERIFY_URL, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: form.toString(),
      signal: controller.signal,
    });

    if (!res.ok) {
      return {
        success: false,
        code: "TURNSTILE_SERVICE_ERROR",
        error: "Security verification service returned an unexpected status. Please retry.",
      };
    }

    const data = (await res.json()) as {
      success?: boolean;
      hostname?: string;
      action?: string;
      "error-codes"?: string[];
    };

    if (!data.success) {
      return {
        success: false,
        code: "TURNSTILE_FAILED",
        error: "Security check failed or expired. Please verify again.",
      };
    }

    return {
      success: true,
      hostname: data.hostname,
      action: data.action,
    };
  } catch {
    return {
      success: false,
      code: "TURNSTILE_TIMEOUT",
      error: "Security verification timed out. Please retry.",
    };
  } finally {
    clearTimeout(timeout);
  }
}
