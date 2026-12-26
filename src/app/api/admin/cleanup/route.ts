import { NextRequest, NextResponse } from "next/server";
import { verifyAdminRequest } from "@/lib/admin-access";
import { handleAdminError } from "@/lib/admin/api-error";
import { logAdminAction } from "@/services/admin-logs";
import { runDatabaseCleanup } from "@/services/cleanup";

export const runtime = "nodejs";
export const maxDuration = 60;

export async function POST(request: NextRequest) {
    const admin = await verifyAdminRequest(request);
    if (!admin.ok) {
        return NextResponse.json({ message: admin.message }, { status: admin.status });
    }

    try {
        const results = await runDatabaseCleanup();
        const totalCleaned =
            results.expiredLinksDeleted +
            results.expiredLinkAnalyticsDeleted +
            results.guestUsageDeleted +
            results.guestSessionsDeleted +
            results.idempotencyKeysDeleted +
            results.pendingGrantsDeleted +
            results.expiredPlansDowngraded +
            results.expiredGiftQuotasPruned +
            results.oldAnalyticsPruned;

        await logAdminAction(
            admin.email || admin.uid || "admin",
            "OTHER",
            `Manual DB cleanup completed (${totalCleaned} records cleaned/downgraded, ${results.clicksFlushed} clicks flushed in ${results.durationMs}ms)`
        ).catch(() => {});

        return NextResponse.json({ success: true, totalCleaned, ...results });
    } catch (error) {
        return handleAdminError(error, "Database cleanup failed", {
            route: "/api/admin/cleanup",
            action: "POST",
        });
    }
}
