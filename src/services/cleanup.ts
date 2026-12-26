/**
 * Shared Database & Cache Cleanup Engine
 *
 * Safely removes ONLY expired / stale records with bounded batches so it
 * completes reliably within Vercel Hobby Plan's 60s execution ceiling.
 *
 * Permanent safety invariants:
 * - Never deletes or modifies links where `expiresAt === null` or `deleteAt === null`.
 * - Never downgrades users where `planExpiry === null`.
 * - Never removes `giftQuotas` entries where `expiresAt === null` / missing.
 * - Never removes `pending_grants` where `expiresAt === null` / missing.
 */

import { adminDb } from "@/lib/firebase/admin";
import { cacheInvalidate, setExpiredCacheRedis } from "@/lib/redis/redirect-cache";
import { rateLimitCleanup } from "@/lib/utils/rate-limiter";
import { logger } from "@/lib/utils/logger";
import { flushRedisClicks } from "@/services/analytics";

export interface CleanupResults {
    expiredLinksDeleted: number;
    expiredLinkAnalyticsDeleted: number;
    guestUsageDeleted: number;
    guestSessionsDeleted: number;
    idempotencyKeysDeleted: number;
    pendingGrantsDeleted: number;
    expiredPlansDowngraded: number;
    expiredGiftQuotasPruned: number;
    oldAnalyticsPruned: number;
    rateLimitEntriesCleaned: boolean;
    clicksFlushed: number;
    durationMs: number;
}

const BATCH_SIZE = 200;
const MAX_PER_PHASE = 1000;
const CONSUMED_PENDING_GRANT_RETENTION_MS = 30 * 24 * 60 * 60 * 1000;

async function deleteByNumericField(
    collectionName: string,
    field: string,
    cutoff: number,
    maxTotal = MAX_PER_PHASE,
    skipNullCheck?: (data: FirebaseFirestore.DocumentData) => boolean
): Promise<number> {
    let deleted = 0;

    while (deleted < maxTotal) {
        const snap = await adminDb
            .collection(collectionName)
            .where(field, "<=", cutoff)
            .limit(BATCH_SIZE)
            .get();

        if (snap.empty) break;

        const batch = adminDb.batch();
        let inBatch = 0;
        for (const doc of snap.docs) {
            const data = doc.data();
            if (typeof data[field] !== "number") continue;
            if (skipNullCheck?.(data)) continue;
            batch.delete(doc.ref);
            inBatch++;
        }

        if (inBatch === 0) break;

        await batch.commit();
        deleted += inBatch;

        if (snap.size < BATCH_SIZE) break;
    }

    return deleted;
}

export async function runDatabaseCleanup(): Promise<CleanupResults> {
    const startTime = Date.now();
    const now = startTime;

    const results: CleanupResults = {
        expiredLinksDeleted: 0,
        expiredLinkAnalyticsDeleted: 0,
        guestUsageDeleted: 0,
        guestSessionsDeleted: 0,
        idempotencyKeysDeleted: 0,
        pendingGrantsDeleted: 0,
        expiredPlansDowngraded: 0,
        expiredGiftQuotasPruned: 0,
        oldAnalyticsPruned: 0,
        rateLimitEntriesCleaned: false,
        clicksFlushed: 0,
        durationMs: 0,
    };

    // ─── 1) Expired Links past `deleteAt` grace period (+ cascade analytics + Redis) ───
    try {
        while (results.expiredLinksDeleted < MAX_PER_PHASE) {
            const expiredLinksSnap = await adminDb
                .collection("links")
                .where("deleteAt", "<=", now)
                .limit(Math.min(BATCH_SIZE, 100))
                .get();

            if (expiredLinksSnap.empty) break;

            const toDelete: FirebaseFirestore.QueryDocumentSnapshot[] = [];
            for (const doc of expiredLinksSnap.docs) {
                const data = doc.data();
                // Strict permanent guard: never delete permanent links
                if (data.expiresAt === null || data.deleteAt === null) continue;
                if (typeof data.deleteAt !== "number" || data.deleteAt > now) continue;
                if (typeof data.expiresAt === "number" && data.expiresAt > now) continue;
                toDelete.push(doc);
            }

            if (toDelete.length === 0) break;

            // Delete associated analytics docs first (bounded per slug)
            let analyticsDeleted = 0;
            for (const doc of toDelete) {
                const slug = doc.id;
                const aSnap = await adminDb
                    .collection("analytics")
                    .where("slug", "==", slug)
                    .limit(BATCH_SIZE)
                    .get();
                if (!aSnap.empty) {
                    const aBatch = adminDb.batch();
                    aSnap.docs.forEach((aDoc) => aBatch.delete(aDoc.ref));
                    await aBatch.commit();
                    analyticsDeleted += aSnap.size;
                }
            }
            results.expiredLinkAnalyticsDeleted += analyticsDeleted;

            // Commit link deletions
            const linkBatch = adminDb.batch();
            toDelete.forEach((doc) => linkBatch.delete(doc.ref));
            await linkBatch.commit();

            // Evict from Redis ONLY after Firestore commit succeeds
            await Promise.allSettled(
                toDelete.flatMap((doc) => [
                    cacheInvalidate(doc.id),
                    setExpiredCacheRedis(doc.id, 120),
                ])
            );

            results.expiredLinksDeleted += toDelete.length;
            if (expiredLinksSnap.size < Math.min(BATCH_SIZE, 100)) break;
        }
    } catch (e) {
        logger.error("cleanup_links", "Failed to delete expired links", { error: String(e) });
    }

    // ─── 2) Stale `guest_usage` & `guest_sessions` ──────────────────────
    try {
        results.guestUsageDeleted = await deleteByNumericField(
            "guest_usage",
            "expiresAt",
            now,
            MAX_PER_PHASE,
            (d) => d.expiresAt === null
        );
        results.guestSessionsDeleted = await deleteByNumericField(
            "guest_sessions",
            "expiresAt",
            now,
            MAX_PER_PHASE,
            (d) => d.expiresAt === null
        );
    } catch (e) {
        logger.error("cleanup_guests", "Failed to prune stale guest docs", { error: String(e) });
    }

    // ─── 3) Expired `idempotency_keys` ──────────────────────────────────
    try {
        results.idempotencyKeysDeleted = await deleteByNumericField(
            "idempotency_keys",
            "expiresAt",
            now
        );
    } catch (e) {
        logger.error("cleanup_idempotency", "Failed to prune idempotency keys", { error: String(e) });
    }

    // ─── 4) Expired `pending_grants` + old consumed pending grants (>30d) ─
    try {
        const expiredPending = await deleteByNumericField(
            "pending_grants",
            "expiresAt",
            now,
            MAX_PER_PHASE,
            (d) => d.status !== "pending" || d.expiresAt === null
        );
        const oldConsumed = await deleteByNumericField(
            "pending_grants",
            "consumedAt",
            now - CONSUMED_PENDING_GRANT_RETENTION_MS,
            MAX_PER_PHASE,
            (d) => d.status !== "consumed"
        );
        results.pendingGrantsDeleted = expiredPending + oldConsumed;
    } catch (e) {
        logger.error("cleanup_pending_grants", "Failed to prune pending grants", { error: String(e) });
    }

    // ─── 5) Expired user plans (`planExpiry <= now`, never `null` permanent) ──
    try {
        const expiredUsersSnap = await adminDb
            .collection("users")
            .where("planExpiry", "<=", now)
            .limit(BATCH_SIZE)
            .get();

        if (!expiredUsersSnap.empty) {
            const batch = adminDb.batch();
            let count = 0;
            for (const doc of expiredUsersSnap.docs) {
                const data = doc.data();
                if (!data.plan || data.plan === "free") continue;
                if (typeof data.planExpiry !== "number" || data.planExpiry > now) continue;
                batch.set(
                    doc.ref,
                    {
                        plan: "free",
                        planStatus: "past_due",
                        apiEnabled: false,
                        isCurated: false,
                        planSource: null,
                        updatedAt: now,
                    },
                    { merge: true }
                );
                count++;
            }
            if (count > 0) {
                await batch.commit();
                results.expiredPlansDowngraded = count;
            }
        }
    } catch (e) {
        logger.error("cleanup_expired_plans", "Failed to downgrade expired plans", { error: String(e) });
    }

    // ─── 6) Expired `giftQuotas` entries on users (bounded scan) ─────────
    try {
        const usersSnap = await adminDb
            .collection("users")
            .limit(BATCH_SIZE)
            .get();

        if (!usersSnap.empty) {
            const batch = adminDb.batch();
            let usersUpdated = 0;
            let giftsRemoved = 0;

            for (const doc of usersSnap.docs) {
                const data = doc.data();
                if (!Array.isArray(data.giftQuotas) || data.giftQuotas.length === 0) continue;
                const kept = data.giftQuotas.filter(
                    (g: { expiresAt?: number | null }) =>
                        g?.expiresAt === null ||
                        g?.expiresAt === undefined ||
                        (typeof g.expiresAt === "number" && g.expiresAt > now)
                );
                const removed = data.giftQuotas.length - kept.length;
                if (removed > 0) {
                    batch.update(doc.ref, { giftQuotas: kept, updatedAt: now });
                    usersUpdated++;
                    giftsRemoved += removed;
                }
            }

            if (usersUpdated > 0) {
                await batch.commit();
                results.expiredGiftQuotasPruned = giftsRemoved;
            }
        }
    } catch (e) {
        logger.error("cleanup_gift_quotas", "Failed to prune expired gift quotas", { error: String(e) });
    }

    // ─── 7) Prune Old Analytics (>90 days) ──────────────────────────────
    try {
        const cutoffDate = new Date(now);
        cutoffDate.setDate(cutoffDate.getDate() - 90);
        const cutoffStr = cutoffDate.toISOString().slice(0, 10);

        let analyticsPruned = 0;
        const MAX_ANALYTICS = 2000;
        while (analyticsPruned < MAX_ANALYTICS) {
            const oldAnalyticsSnap = await adminDb
                .collection("analytics")
                .where("date", "<", cutoffStr)
                .limit(BATCH_SIZE)
                .get();

            if (oldAnalyticsSnap.empty) break;

            const batch = adminDb.batch();
            oldAnalyticsSnap.docs.forEach((d) => batch.delete(d.ref));
            await batch.commit();
            analyticsPruned += oldAnalyticsSnap.size;

            if (oldAnalyticsSnap.size < BATCH_SIZE) break;
        }
        results.oldAnalyticsPruned = analyticsPruned;
    } catch (e) {
        logger.error("cleanup_analytics", "Failed to prune old analytics", { error: String(e) });
    }

    // ─── 8) Clean Rate Limiter Memory & Flush Redis Clicks ──────────────
    rateLimitCleanup();
    results.rateLimitEntriesCleaned = true;

    try {
        results.clicksFlushed = await flushRedisClicks();
    } catch (e) {
        logger.error("cleanup_clicks", "Failed to flush clicks", { error: String(e) });
    }

    results.durationMs = Date.now() - startTime;
    logger.info("cleanup", "Cleanup completed", { ...results });
    return results;
}
