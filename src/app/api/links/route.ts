/**
 * Link CRUD API
 *
 * POST   /api/links   — Create a new link
 * GET    /api/links   — Get user's links (paginated)
 * DELETE /api/links   — Delete a link (slug in body)
 *
 * All mutating + user-scoped endpoints verify the Firebase ID token
 * server-side. Never trust a client-supplied `userId`.
 */

import { NextRequest, NextResponse } from "next/server";
import { adminDb, adminAuth } from "@/lib/firebase/admin";
import { createLink, getUserLinks, deleteLink } from "@/services/links";

export const dynamic = "force-dynamic";
import { checkGuestLimit } from "@/services/guest";
import { PLAN_CONFIGS, resolvePlanType } from "@/lib/plans";
import type { PlanType } from "@/lib/plans";
import { logger } from "@/lib/utils/logger";
import crypto from "crypto";

// Expiration policy (milliseconds)
// Guest expiration uses the centralized GUEST_TTL_MS from plan config
// AUTH_EXPIRATION_MS is no longer used here as TTL is determined by user plan inside createLink.

import { evaluateRequest } from "@/lib/redis/protection";
import { safeRedis } from "@/lib/redis/client";
import { isUserBanned } from "@/lib/auth/ban-check";
import { getComputedPlanConfig } from "@/lib/services/dynamic-config";

// ─── In-Memory Fallback for hard 10 req/min link creation cap ───────────────
const LINK_RATE_WINDOW_MS = 60_000;
const LINK_RATE_MAX = 10;
const linkFallbackLimiter = new Map<string, { count: number; windowStart: number }>();

function checkLinkFallbackLimit(identifier: string): boolean {
    const now = Date.now();
    const entry = linkFallbackLimiter.get(identifier);
    if (!entry || now - entry.windowStart >= LINK_RATE_WINDOW_MS) {
        if (linkFallbackLimiter.size > 5000) {
            for (const [k, v] of linkFallbackLimiter) {
                if (now - v.windowStart >= LINK_RATE_WINDOW_MS) linkFallbackLimiter.delete(k);
                if (linkFallbackLimiter.size < 4000) break;
            }
        }
        linkFallbackLimiter.set(identifier, { count: 1, windowStart: now });
        return true;
    }
    if (entry.count >= LINK_RATE_MAX) return false;
    entry.count++;
    return true;
}

// ─── Auth Helper ────────────────────────────────────────────────────────────

/**
 * Verify the Firebase ID token from the Authorization header.
 * Returns the user's UID on success, null on failure.
 */
async function verifyAuth(request: NextRequest): Promise<string | null> {
    const authHeader = request.headers.get("authorization");
    if (!authHeader?.startsWith("Bearer ")) return null;
    try {
        const token = authHeader.split("Bearer ")[1];
        const decoded = await adminAuth.verifyIdToken(token);
        return decoded.uid;
    } catch {
        return null;
    }
}

// ─── POST: Create Link ──────────────────────────────────────────────────────

export async function POST(request: NextRequest) {
    try {
        // Security Gateway (Redis)
        const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";

        // Determine authenticated user
        let verifiedUid = await verifyAuth(request);
        const guestSessionId = request.headers.get("x-guest-session-id") || undefined;
        const deviceType = (request.headers.get("x-device-type") || "api") as "desktop" | "mobile" | "api";

        // --- TEST BYPASS ---
        if (process.env.NODE_ENV !== "production") {
            const testHeader = request.headers.get("x-test-user-id");
            if (testHeader) verifiedUid = testHeader;
        }

        // --- BAN CHECK ---
        if (verifiedUid) {
            const banned = await isUserBanned(verifiedUid);
            if (banned) {
                return NextResponse.json({ error: "Your account is currently suspended." }, { status: 403 });
            }
        } else if (guestSessionId) {
            const guestBanDoc = await adminDb.collection("banned_guests").doc(guestSessionId).get();
            if (guestBanDoc.exists) {
                return NextResponse.json({ error: "Your access is currently suspended." }, { status: 403 });
            }
        }

        const isGuest = !verifiedUid;
        const userId = verifiedUid || "anonymous";

        // Test-only bypass headers are strictly disabled in production
        const isDev = process.env.NODE_ENV !== "production";
        const forceRedisTest = isDev && request.headers.get("x-force-redis-test") === "true";
        const fingerprint = request.headers.get("x-device-fingerprint") || undefined;
        // Generate a behavior hash off IP and User-Agent to catch programmatic abuse that evades IP rotation
        const userAgent = request.headers.get("user-agent") || "unknown";
        const behaviorHash = crypto.createHash("sha256").update(`${ip}:${userAgent}`).digest("hex");

        // Skip rate-limiting only for automated tests outside production
        const isTestUser = isDev && request.headers.get("x-test-bypass") === "true";
        if (!isTestUser || forceRedisTest) {
            // Check Redis protection layer
            // For guests, we set planDailyLimit to 1. For authenticated, we look it up or use a safe upper bound.
            // A precise plan limit is enforced strictly inside the Firebase transaction. Redis here is just an early shield.
            const { state } = await evaluateRequest(ip, userId, isGuest ? 1 : -1, fingerprint, behaviorHash);

            if (state === "BLOCK") {
                return NextResponse.json(
                    { code: "RATE_LIMITED", message: "Too many requests or abuse detected. Please try again later." },
                    { status: 429, headers: { "Retry-After": "60" } }
                );
            }

            if (state === "SLOW") {
                // Introduce an artificial delay to slow down automated abuse
                await new Promise(resolve => setTimeout(resolve, 1500));
            }

            // --- STRICT 10 REQ/MIN RATE LIMIT ---
            const identifier = isGuest ? ip : userId;
            const ratelimitKey = `ratelimit:${identifier}`;
            const currentCount = await safeRedis(async (c) => {
                const count = await c.incr(ratelimitKey);
                if (count === 1) {
                    await c.expire(ratelimitKey, 60);
                }
                return count;
            });

            if (currentCount === null) {
                if (!checkLinkFallbackLimit(identifier)) {
                    logger.warn("rate_limit_exceeded_fallback", `Hard limit exceeded (in-memory fallback) for ${identifier}`);
                    return NextResponse.json(
                        { code: "RATE_LIMITED", message: "Hard rate limit exceeded. Maximum 10 links per minute." },
                        { status: 429, headers: { "Retry-After": "60" } }
                    );
                }
            } else if (currentCount > 10) {
                logger.warn("rate_limit_exceeded", `Hard limit exceeded for ${identifier}`);
                return NextResponse.json(
                    { code: "RATE_LIMITED", message: "Hard rate limit exceeded. Maximum 10 links per minute." },
                    { status: 429, headers: { "Retry-After": "60" } }
                );
            }
        }

        const body = await request.json();
        const { originalUrl, customSlug, title, quotaPreference } = body;
        const idempotencyKey = request.headers.get("x-idempotency-key") || request.headers.get("idempotency-key") || undefined;

        if (!originalUrl) {
            return NextResponse.json(
                { code: "INVALID_INPUT", message: "originalUrl is required." },
                { status: 400 }
            );
        }

        // ── Server-side link-limit enforcement ──
        if (isGuest) {
            // Block custom alias for guests
            if (customSlug) {
                return NextResponse.json(
                    { code: "FORBIDDEN", message: "Guest users cannot create custom aliases. Please sign in." },
                    { status: 403 }
                );
            }

            const guestStatus = await checkGuestLimit(ip, fingerprint);

            if (!guestStatus.allowed) {
                return NextResponse.json(
                    {
                        error: "guest_limit_reached",
                        code: "GUEST_LIMIT",
                        message: "Guest users can only create 1 link. Sign in to create more.",
                        expiresIn: guestStatus.expiresIn,
                        slug: guestStatus.slug,
                        originalUrl: guestStatus.originalUrl,
                        createdAt: guestStatus.createdAt
                    },
                    { status: 403 }
                );
            }
        } else {
            // Check auth user maximum limit is now handled natively in createLink mega-transaction
        }

        // ── Enforce expiration policy (server is source of truth) ──
        // When ttlMs <= 0, the link is permanent (expiresAt = null).
        const now = Date.now();
        const freePlanConfig = await getComputedPlanConfig("free");
        const expiresAt = isGuest
            ? (freePlanConfig.ttlMs > 0 ? now + freePlanConfig.ttlMs : null)
            : null; // Authenticated user TTL is calculated inside createLink based on their plan

        const ipHash = crypto.createHash("sha256").update(ip).digest("hex");
        const fingerprintHash = fingerprint ? crypto.createHash("sha256").update(fingerprint).digest("hex") : undefined;

        const result = await createLink(userId, {
            originalUrl,
            customSlug,
            title,
            expiresAt,
            idempotencyKey,
            ipHash: isGuest ? ipHash : undefined,
            fingerprintHash: isGuest ? fingerprintHash : undefined,
            guestSessionId: isGuest ? guestSessionId : undefined,
            quotaPreference,
            deviceType
        });

        // Record guest usage natively inside createLink transaction closing TOCTOU

        return NextResponse.json(result, { status: 201 });
    } catch (error) {
        const message = error instanceof Error ? error.message : "Failed to create link.";
        const errorName = error instanceof Error ? error.name : "";
        logger.error("api_create_link", message);

        let status = 400;
        let code = "CREATE_FAILED";

        if (message.includes("Rate limit") || message.includes("abuse detected")) {
            status = 429;
            code = "RATE_LIMITED";
        } else if (message.includes("already taken") || message.includes("already exists")) {
            status = 409;
            code = "SLUG_TAKEN";
        } else if (errorName === "FreeCooldownActive") {
            status = 429;
            code = "FREE_COOLDOWN";
        } else if (errorName === "FreeLimitExhausted") {
            status = 403;
            code = "FREE_EXHAUSTED";
        } else if (errorName === "LimitReachedError") {
            status = 403;
            code = "PLAN_LIMIT";
        }

        return NextResponse.json({ code, message }, { status });
    }
}

// ─── GET: List User Links ───────────────────────────────────────────────────

export async function GET(request: NextRequest) {
    try {
        // Require authentication for listing links
        const verifiedUid = await verifyAuth(request);
        if (!verifiedUid) {
            return NextResponse.json(
                { code: "UNAUTHORIZED", message: "Authentication required." },
                { status: 401 }
            );
        }

        const { searchParams } = new URL(request.url);
        const rawPageSize = parseInt(searchParams.get("pageSize") || "25", 10);
        const pageSize = Math.min(Math.max(isNaN(rawPageSize) ? 25 : rawPageSize, 1), 100);
        const rawCursor = parseInt(searchParams.get("cursor") || "", 10);
        const cursor = isNaN(rawCursor) ? undefined : rawCursor;

        const [result, userDoc] = await Promise.all([
            getUserLinks(verifiedUid, pageSize, cursor),
            adminDb.collection("users").doc(verifiedUid).get()
        ]);

        const userData = userDoc.exists ? userDoc.data() : {};
        let plan: PlanType = resolvePlanType(userData?.plan);
        
        const now = Date.now();
        // Live downgrade detection: if paid plan has expired, show as free
        if (plan !== "free" && userData?.planExpiry && userData.planExpiry < now) {
            plan = "free";
        }
        
        const config = PLAN_CONFIGS[plan];
        
        const giftQuotas = Array.isArray(userData?.giftQuotas) ? userData.giftQuotas : [];
        const activeGiftQuotas = giftQuotas.filter((gift: { amount: number; expiresAt: number | null; used?: number }) => !gift.expiresAt || gift.expiresAt > now);
        const giftBonus = activeGiftQuotas.reduce((sum: number, gift: { amount: number; used?: number }) => sum + Math.max(0, (gift.amount || 0) - (gift.used || 0)), 0);

        let effectiveLimit: number;
        if (plan === "free") {
            effectiveLimit = config.limit + giftBonus;
        } else if (userData?.cumulativeQuota && userData?.planRenewals && userData.planRenewals > 1) {
            effectiveLimit = userData.cumulativeQuota + giftBonus;
        } else {
            effectiveLimit = (userData?.cumulativeQuota || config.limit) + giftBonus;
        }
        
        const planRenewals = userData?.planRenewals || 1;

        // Use user document counters instead of scanning all links
        const totalLinksEver = userData?.linksCreated || 0;
        const activeLinksFromDoc = userData?.activeLinks || 0;

        // Count free vs paid active links only from the paginated result
        // (these are approximate since we only see the current page, but the
        // exact counts are enforced server-side in createLink transactions)
        let freeLinksCreated = 0;
        let paidLinksCreated = 0;

        result.links.forEach((link) => {
            if (!link.isActive) return;
            if (link.expiresAt && link.expiresAt <= now) return;
            if (link.createdUnderPlan === "free") {
                freeLinksCreated++;
            } else if (link.createdUnderPlan !== "guest") {
                paidLinksCreated++;
            }
        });

        // Calculate TTL for the client
        const planTtlMs = config.ttlMs;
        const planTtlHours = planTtlMs / (60 * 60 * 1000);

        // Add computed status to each link for the frontend
        let expiredLinksCount = 0;
        const enrichedLinks = result.links.map((link) => {
            let status: "active" | "expired" | "deactivated" = "active";
            if (!link.isActive) {
                status = "deactivated";
            } else if (link.expiresAt && link.expiresAt <= now) {
                status = "expired";
                expiredLinksCount++;
            }
            return { ...link, status };
        });

        // Free plan specific data
        let freeUsageCount: number | undefined;
        let freeMaxUses: number | undefined;
        let cooldownRemainingMs: number | undefined;
        let canCreateFreeLink: boolean | undefined;
        let giftUsageCount: number | undefined;

        if (plan === "free") {
            const freeConfig = PLAN_CONFIGS.free;
            freeUsageCount = userData?.free_usage_count || 0;
            const freeLastUsedAt = userData?.free_last_used_at || null;
            freeMaxUses = freeConfig.maxUses || 3;
            giftUsageCount = userData?.gift_usage_count || 0;
            const freeCooldownMs = freeConfig.cooldownMs || 0;

            if (freeLastUsedAt && freeCooldownMs) {
                cooldownRemainingMs = Math.max(0, freeCooldownMs - (now - freeLastUsedAt));
            } else {
                cooldownRemainingMs = 0;
            }

            canCreateFreeLink = (freeUsageCount || 0) < (freeMaxUses || 3) && cooldownRemainingMs === 0;
        }

        return NextResponse.json({
            links: enrichedLinks,
            hasMore: result.links.length === pageSize,
            freeLinksCreated,
            paidLinksCreated,
            totalLinksEver,
            activeLinks: activeLinksFromDoc,
            expiredLinksCount,
            giftedLinksAvailable: giftBonus,
            activeGiftQuotas,
            limit: effectiveLimit,
            plan,
            isCurated: Boolean(userData?.isCurated || plan === "vip" || userData?.promoInfo?.discountType === "custom_price" || userData?.planSource === "admin_grant" || userData?.planSource === "partial_offer" || userData?.planSource === "curated_deal"),
            planExpiry: userData?.planExpiry || null,
            planRenewals,
            planTtlHours,
            // Free plan specific fields
            freeUsageCount,
            freeMaxUses,
            giftUsageCount,
            cooldownRemainingMs,
            canCreateFreeLink
        });
    } catch (error) {
        const message = error instanceof Error ? error.message : "Failed to fetch links.";
        logger.error("api_get_links", message);
        return NextResponse.json({ code: "FETCH_FAILED", message }, { status: 500 });
    }
}

// ─── DELETE: Delete Link ────────────────────────────────────────────────────

export async function DELETE(request: NextRequest) {
    try {
        // Require authentication for deletion
        const verifiedUid = await verifyAuth(request);
        if (!verifiedUid) {
            return NextResponse.json(
                { code: "UNAUTHORIZED", message: "Authentication required." },
                { status: 401 }
            );
        }
        const body = await request.json();
        const { slug } = body;

        if (!slug) {
            return NextResponse.json(
                { code: "INVALID_INPUT", message: "slug is required." },
                { status: 400 }
            );
        }

        await deleteLink(slug, verifiedUid);

        return NextResponse.json({ success: true });
    } catch (error) {
        const message = error instanceof Error ? error.message : "Failed to delete link.";
        logger.error("api_delete_link", message);

        const status = message.includes("Unauthorized") ? 403 : message.includes("not found") ? 404 : 500;
        return NextResponse.json({ code: "DELETE_FAILED", message }, { status });
    }
}
