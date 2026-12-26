import { NextRequest, NextResponse } from "next/server";
import { adminDb } from "@/lib/firebase/admin";
import { verifyAdminRequest } from "@/lib/admin-access";

export async function GET(request: NextRequest) {
    try {
        const admin = await verifyAdminRequest(request);
        if (!admin.ok) {
            return NextResponse.json({ error: admin.message || "Unauthorized" }, { status: admin.status || 401 });
        }

        const limitParam = Number(request.nextUrl.searchParams.get("limit"));
        const limit = Number.isFinite(limitParam) && limitParam >= 1
            ? Math.min(Math.max(Math.floor(limitParam), 1), 200)
            : 50;

        const snapshot = await adminDb
            .collection("banned_guests")
            .orderBy("bannedAt", "desc")
            .limit(limit)
            .get();

        const bannedGuests = snapshot.docs.map((doc) => ({
            guestSessionId: doc.id,
            ...doc.data(),
        }));

        return NextResponse.json({ items: bannedGuests });
    } catch (error) {
        console.error("Error in guest ban list route:", error);
        return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
    }
}
