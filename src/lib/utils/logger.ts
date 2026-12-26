/**
 * Structured logging utility.
 * Outputs JSON-structured logs suitable for production observability.
 * Never exposes sensitive data (passwords, tokens, PII).
 */

type LogLevel = "info" | "warn" | "error" | "debug";

interface LogEntry {
    level: LogLevel;
    event: string;
    message: string;
    timestamp: string;
    data?: Record<string, unknown>;
}

const SENSITIVE_KEY_RE =
    /(?:pass(?:word|wd)?|secret|token|apikey|api_key|authorization|cookie|privatekey|private_key|signature|credential|cvv|cardnumber)/i;

function redactValue(value: unknown, depth = 0, seen = new WeakSet<object>()): unknown {
    if (value === null || value === undefined || typeof value !== "object") {
        return value;
    }
    if (depth > 4) return "[MAX_DEPTH]";
    if (seen.has(value)) return "[CIRCULAR]";
    seen.add(value);

    if (Array.isArray(value)) {
        return value.map((item) => redactValue(item, depth + 1, seen));
    }

    const sanitized: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
        if (SENSITIVE_KEY_RE.test(k)) {
            sanitized[k] = "[REDACTED]";
        } else {
            sanitized[k] = redactValue(v, depth + 1, seen);
        }
    }
    return sanitized;
}

function createLog(level: LogLevel, event: string, message: string, data?: Record<string, unknown>): LogEntry {
    return {
        level,
        event,
        message,
        timestamp: new Date().toISOString(),
        data: data ? (redactValue(data) as Record<string, unknown>) : undefined,
    };
}

function output(entry: LogEntry) {
    const method = entry.level === "error" ? console.error : entry.level === "warn" ? console.warn : console.log;
    method(JSON.stringify(entry));
}

export const logger = {
    info(event: string, message: string, data?: Record<string, unknown>) {
        output(createLog("info", event, message, data));
    },
    warn(event: string, message: string, data?: Record<string, unknown>) {
        output(createLog("warn", event, message, data));
    },
    error(event: string, message: string, data?: Record<string, unknown>) {
        output(createLog("error", event, message, data));
    },
    debug(event: string, message: string, data?: Record<string, unknown>) {
        if (process.env.NEXT_PUBLIC_ENVIRONMENT !== "production") {
            output(createLog("debug", event, message, data));
        }
    },

    // ─── Domain-Specific Loggers ─────────────────────────────────────────

    redirect(slug: string, source: string, durationMs: number) {
        output(createLog("info", "redirect", `Redirected /${slug}`, { slug, source, durationMs }));
    },

    linkCreated(slug: string, userId: string) {
        output(createLog("info", "link_created", `Link /${slug} created`, { slug, userId }));
    },

    linkDeleted(slug: string, userId: string) {
        output(createLog("info", "link_deleted", `Link /${slug} deleted`, { slug, userId }));
    },

    rateLimited(userId: string, action: string) {
        output(createLog("warn", "rate_limited", `Rate limit hit for ${action}`, { userId, action }));
    },

    /** Emit structured API latency & error-rate metric for log-based p95 monitoring. */
    apiMetric(route: string, method: string, status: number, durationMs: number) {
        const level: LogLevel = status >= 500 ? "error" : status >= 400 ? "warn" : "info";
        output(createLog(level, "api_metric", `${method} ${route} ${status} (${durationMs}ms)`, {
            route,
            method,
            status,
            durationMs,
            isError: status >= 500,
        }));
    },
};
