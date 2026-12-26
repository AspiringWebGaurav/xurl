import { NextRequest, NextResponse } from "next/server";
import { verifyAdminRequest } from "@/lib/admin-access";
import { handleAdminError } from "@/lib/admin/api-error";
import { listPromoRedemptions } from "@/services/promo-codes";

export async function GET(
    request: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    const admin = await verifyAdminRequest(request);
    if (!admin.ok) {
        return NextResponse.json({ message: admin.message }, { status: admin.status });
    }

    try {
        const { id } = await params;
        const items = await listPromoRedemptions(id);
        return NextResponse.json({ items });
    } catch (error) {
        return handleAdminError(error, "Failed to list promo redemptions", {
            route: "/api/admin/promo-codes/[id]/redemptions",
            action: "GET",
        });
    }
}
