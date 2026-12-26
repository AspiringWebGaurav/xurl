import { NextRequest, NextResponse } from "next/server";
import { verifyAdminRequest } from "@/lib/admin-access";
import { handleAdminError } from "@/lib/admin/api-error";
import { adminDb } from "@/lib/firebase/admin";

export async function GET(
    request: NextRequest,
    { params }: { params: Promise<{ userId: string }> }
) {
    const admin = await verifyAdminRequest(request);
    if (!admin.ok) {
        return NextResponse.json({ message: admin.message }, { status: admin.status });
    }

    try {
        const { userId } = await params;

        const snapshot = await adminDb
            .collection("links")
            .where("userId", "==", userId)
            .orderBy("createdAt", "desc")
            .limit(200)
            .get();

        const links = snapshot.docs.map(doc => {
            const data = doc.data();
            return {
                slug: data.slug,
                originalUrl: data.originalUrl,
                createdAt: data.createdAt,
                expiresAt: data.expiresAt,
                isActive: data.isActive,
                totalClicks: data.totalClicks || 0,
            };
        });

        return NextResponse.json({ success: true, links });
    } catch (error) {
        return handleAdminError(error, "Failed to fetch user links", {
            route: "/api/admin/links/user/[userId]",
            action: "GET",
        });
    }
}
