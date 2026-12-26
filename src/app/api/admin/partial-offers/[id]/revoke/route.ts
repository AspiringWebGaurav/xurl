import { NextRequest, NextResponse } from "next/server";
import { verifyAdminRequest } from "@/lib/admin-access";
import { revokePartialOfferAndRevertUser } from "@/services/partial-offers";
import { logger } from "@/lib/utils/logger";

export const runtime = "nodejs";

export async function POST(
    request: NextRequest,
    context: { params: Promise<{ id: string }> }
) {
    try {
        const { id } = await context.params;
        if (!id) {
            return NextResponse.json({ code: "INVALID_ID", message: "Missing offer ID" }, { status: 400 });
        }

        const admin = await verifyAdminRequest(request);
        if (!admin.ok) {
            return NextResponse.json(
                { code: admin.status === 403 ? "FORBIDDEN" : "UNAUTHORIZED", message: admin.message || "Admin privileges required" },
                { status: admin.status || 401 }
            );
        }

        const result = await revokePartialOfferAndRevertUser(id, admin.email || "admin");
        return NextResponse.json({
            success: true,
            message: `Revoked partial offer ${id} and reverted ${result.revokedCount} claimed user account(s).`,
            ...result,
        });
    } catch (error) {
        const message = error instanceof Error ? error.message : "Failed to revoke partial offer.";
        logger.error("api_admin_partial_offer_revoke", message, { error: String(error) });
        return NextResponse.json({ code: "REVOCATION_FAILED", message }, { status: 500 });
    }
}
