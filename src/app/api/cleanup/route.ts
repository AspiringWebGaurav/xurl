/**
 * Manual / External Cleanup API
 *
 * POST / GET /api/cleanup — Run full expired/stale DB & cache cleanup.
 * Protected by CRON_SECRET or CLEANUP_SECRET Bearer header.
 *
 * Automatic daily cleanup runs lazily via Upstash Redis lock
 * (`src/lib/redis/cleanup-lock.ts`) — zero Vercel crons & zero QStash.
 */

import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { logger } from "@/lib/utils/logger";
import { runDatabaseCleanup } from "@/services/cleanup";

export const runtime = "nodejs";
export const maxDuration = 60;

function timingSafeEqualStr(a: string, b: string): boolean {
    const bufA = Buffer.from(a);
    const bufB = Buffer.from(b);
    if (bufA.length !== bufB.length) return false;
    return crypto.timingSafeEqual(bufA, bufB);
}

export async function POST(request: NextRequest) {
    try {
        const expectedSecret = process.env.CRON_SECRET || process.env.CLEANUP_SECRET;
        if (!expectedSecret) {
            logger.error(
                "cleanup",
                "Neither CRON_SECRET nor CLEANUP_SECRET is configured. Rejecting request."
            );
            return NextResponse.json({ error: "Cleanup endpoint not configured" }, { status: 503 });
        }

        const authHeader = request.headers.get("authorization") || "";
        if (!timingSafeEqualStr(authHeader, `Bearer ${expectedSecret}`)) {
            return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
        }

        const results = await runDatabaseCleanup();
        return NextResponse.json({ success: true, ...results });
    } catch (error) {
        logger.error("cleanup", "Cleanup failed", { error: String(error) });
        return NextResponse.json(
            { error: "Cleanup failed", message: String(error) },
            { status: 500 }
        );
    }
}

export async function GET(request: NextRequest) {
    return POST(request);
}
