import { NextRequest, NextResponse } from "next/server";
import { verifyAdminRequest } from "@/lib/admin-access";
import { logger } from "@/lib/utils/logger";

export async function POST(request: NextRequest) {
    const admin = await verifyAdminRequest(request);
    if (!admin.ok) {
        return NextResponse.json(
            { ok: false, isBanned: false, message: admin.message || "Admin access required" },
            { status: admin.status || 401 }
        );
    }

    try {
        const body = await request.json().catch(() => ({}));
        const { action, email, guestId } = body;

        logger.warn("system_bans_security_strike", "Security strike recorded by admin", {
            action,
            actor: admin.email || admin.uid || "admin",
            email: email || "anonymous",
            guestId: guestId || "unknown",
            ip: request.headers.get("x-forwarded-for") || request.headers.get("x-real-ip") || "unknown",
        });

        return NextResponse.json({
            ok: true,
            isBanned: false,
            message: "Security strike event logged.",
        });
    } catch (error) {
        logger.error("system_bans_post_error", "Failed to record security strike", { error: String(error) });
        return NextResponse.json({ ok: false, isBanned: false, message: "Failed to record security strike." }, { status: 500 });
    }
}
