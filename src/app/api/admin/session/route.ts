import { NextRequest, NextResponse } from "next/server";
import { verifyAdminRequest } from "@/lib/admin-access";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
    const admin = await verifyAdminRequest(request);
    if (!admin.ok) {
        return NextResponse.json(
            { isAdmin: false, message: admin.message || "Unauthorized" },
            { status: admin.status || 401 }
        );
    }

    return NextResponse.json({
        isAdmin: true,
        uid: admin.uid ?? null,
        email: admin.email ?? null,
    });
}
