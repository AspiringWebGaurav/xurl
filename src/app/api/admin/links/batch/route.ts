import { NextRequest, NextResponse } from "next/server";
import { verifyAdminRequest } from "@/lib/admin-access";
import { adminDeleteLink, adminUpdateLink, adminLiftGuestLock } from "@/services/links";
import { logAdminAction } from "@/services/admin-logs";

export async function PATCH(request: NextRequest) {
    const admin = await verifyAdminRequest(request);
    if (!admin.ok) {
        return NextResponse.json({ message: admin.message }, { status: admin.status });
    }

    try {
        const body = await request.json();
        const { slugs, action, newExpiry } = body;

        if (!Array.isArray(slugs) || slugs.length === 0) {
            return NextResponse.json({ message: "No links provided" }, { status: 400 });
        }

        let updates: Record<string, unknown> = {};
        let logMessage = "";
        
        switch (action) {
            case "revoke":
                updates = { isActive: false };
                logMessage = `Revoked ${slugs.length} links`;
                break;
            case "enable":
                updates = { isActive: true };
                logMessage = `Re-enabled ${slugs.length} links`;
                break;
            case "extend_expiry":
                if (!newExpiry || typeof newExpiry !== "number") {
                    return NextResponse.json({ message: "Invalid newExpiry timestamp" }, { status: 400 });
                }
                updates = { expiresAt: newExpiry, deleteAt: null };
                logMessage = `Extended expiry for ${slugs.length} links`;
                break;
            case "make_permanent":
                updates = { expiresAt: null, deleteAt: null };
                logMessage = `Made ${slugs.length} links permanent`;
                break;
            case "lift_guest_lock":
                updates = {};
                logMessage = `Lifted signup lock for ${slugs.length} guest links`;
                break;
            default:
                return NextResponse.json({ message: "Invalid action" }, { status: 400 });
        }

        // Process sequentially to avoid overwhelming the database/redis with concurrent updates
        const succeeded: string[] = [];
        const failed: Array<{ slug: string; error: string }> = [];
        for (const slug of slugs) {
            try {
                if (action === "lift_guest_lock") {
                    await adminLiftGuestLock(slug);
                } else {
                    await adminUpdateLink(slug, updates);
                }
                succeeded.push(slug);
            } catch (e) {
                const errMsg = e instanceof Error ? e.message : "Update failed";
                failed.push({ slug, error: errMsg });
                console.error(`Failed to batch update link ${slug}:`, e);
            }
        }

        const summary = failed.length > 0
            ? `${logMessage} (${succeeded.length} succeeded, ${failed.length} failed)`
            : logMessage;
        await logAdminAction(admin.email || admin.uid || "Unknown", "OTHER", summary);

        return NextResponse.json({
            success: failed.length === 0,
            partial: succeeded.length > 0 && failed.length > 0,
            succeeded,
            failed,
            message: summary,
        }, { status: succeeded.length === 0 && failed.length > 0 ? 500 : 200 });
    } catch (error: unknown) {
        console.error("Admin link batch patch error:", error);
        const msg = error instanceof Error ? error.message : "Internal server error";
        return NextResponse.json({ message: msg }, { status: 500 });
    }
}

export async function DELETE(request: NextRequest) {
    const admin = await verifyAdminRequest(request);
    if (!admin.ok) {
        return NextResponse.json({ message: admin.message }, { status: admin.status });
    }

    try {
        const body = await request.json();
        const { slugs } = body;

        if (!Array.isArray(slugs) || slugs.length === 0) {
            return NextResponse.json({ message: "No links provided" }, { status: 400 });
        }

        const succeeded: string[] = [];
        const failed: Array<{ slug: string; error: string }> = [];
        for (const slug of slugs) {
            try {
                await adminDeleteLink(slug);
                succeeded.push(slug);
            } catch (e) {
                const errMsg = e instanceof Error ? e.message : "Delete failed";
                failed.push({ slug, error: errMsg });
                console.error(`Failed to batch delete link ${slug}:`, e);
            }
        }

        const message = failed.length > 0
            ? `Deleted ${succeeded.length} of ${slugs.length} links (${failed.length} failed)`
            : `Successfully deleted ${succeeded.length} links`;
        await logAdminAction(admin.email || admin.uid || "Unknown", "OTHER", message);

        return NextResponse.json({
            success: failed.length === 0,
            partial: succeeded.length > 0 && failed.length > 0,
            succeeded,
            failed,
            message,
        }, { status: succeeded.length === 0 && failed.length > 0 ? 500 : 200 });
    } catch (error: unknown) {
        console.error("Admin link batch delete error:", error);
        const msg = error instanceof Error ? error.message : "Internal server error";
        return NextResponse.json({ message: msg }, { status: 500 });
    }
}
