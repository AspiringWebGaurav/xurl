/**
 * Upstash Redis Daily Lazy-Cleanup Lock
 *
 * Replaces Vercel Cron (`vercel.json` has 0 crons) and requires NO QStash
 * or Firebase Blaze Cloud Functions.
 *
 * How it works:
 * - Warm instances skip Redis checks for 1 hour (near-zero Redis command burn).
 * - On check, runs an atomic `SET xurl:cleanup:daily_lock "1" EX 86400 NX`.
 * - At most ONE request every 24 hours across all serverless instances wins
 *   the lock and executes `runDatabaseCleanup()` inside Next.js `after()`.
 */

import { safeRedis } from "@/lib/redis/client";
import { logger } from "@/lib/utils/logger";

const CLEANUP_LOCK_KEY = "xurl:cleanup:daily_lock";
const CLEANUP_INTERVAL_SEC = 86_400; // 24 hours
const LOCAL_CHECK_COOLDOWN_MS = 60 * 60 * 1000; // 1 hour per warm instance

let lastLocalCheckMs = 0;

export async function maybeRunDailyCleanup(): Promise<boolean> {
    const now = Date.now();
    if (now - lastLocalCheckMs < LOCAL_CHECK_COOLDOWN_MS) {
        return false;
    }
    lastLocalCheckMs = now;

    // Atomic 24-hour lock in Upstash Redis (fail-closed: if Redis returns null, skip)
    const lockResult = await safeRedis(
        (client) =>
            client.set(CLEANUP_LOCK_KEY, String(now), {
                nx: true,
                ex: CLEANUP_INTERVAL_SEC,
            }),
        1500
    );

    if (lockResult !== "OK") {
        return false;
    }

    try {
        const { runDatabaseCleanup } = await import("@/services/cleanup");
        const results = await runDatabaseCleanup();
        logger.info("cleanup_redis_lazy", "Daily Redis-locked cleanup finished", { ...results });
        return true;
    } catch (error) {
        logger.error("cleanup_redis_lazy", "Daily Redis-locked cleanup failed", {
            error: String(error),
        });
        return false;
    }
}
