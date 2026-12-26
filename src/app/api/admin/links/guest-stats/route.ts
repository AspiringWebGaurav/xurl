import { NextRequest, NextResponse } from "next/server";
import { verifyAdminRequest } from "@/lib/admin-access";
import { adminDb } from "@/lib/firebase/admin";

export async function GET(request: NextRequest) {
    const admin = await verifyAdminRequest(request);
    if (!admin.ok) {
        return NextResponse.json({ message: admin.message }, { status: admin.status });
    }

    try {
        const [totalCountSnap, activeCountSnap] = await Promise.all([
            adminDb.collection("links").where("userId", "==", "anonymous").count().get(),
            adminDb.collection("links").where("userId", "==", "anonymous").where("isActive", "==", true).count().get(),
        ]);

        return NextResponse.json({
            success: true,
            stats: {
                total: totalCountSnap.data().count,
                active: activeCountSnap.data().count
            }
        });
    } catch (error) {
        console.error("Failed to fetch guest link stats:", error);
        return NextResponse.json({ message: "Internal server error" }, { status: 500 });
    }
}
