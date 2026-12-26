import { NextRequest, NextResponse } from "next/server";
import { verifyAdminRequest } from "@/lib/admin-access";
import { adminDb } from "@/lib/firebase/admin";
import { handleAdminError } from "@/lib/admin/api-error";

export async function GET(request: NextRequest) {
    const admin = await verifyAdminRequest(request);
    if (!admin.ok) {
        return NextResponse.json({ message: admin.message }, { status: admin.status });
    }

    try {
        const { searchParams } = new URL(request.url);
        const q = (searchParams.get("q") || "").trim().toLowerCase();
        if (!q) {
            return NextResponse.json({ items: [] });
        }

        // Prefix search on email (lowercase) using Firestore range query
        const snap = await adminDb
            .collection("users")
            .orderBy("email")
            .startAt(q)
            .endAt(q + "\uf8ff")
            .limit(20)
            .get();

        const items = snap.docs.map((doc) => {
            const data = doc.data();
            return {
                id: doc.id,
                email: data.email || "",
                plan: data.plan || "free",
                planExpiry: data.planExpiry ?? null,
                createdAt: data.createdAt ?? null,
                activeLinks: data.activeLinks ?? null,
                linksCreated: data.linksCreated ?? null,
                cumulativeQuota: data.cumulativeQuota ?? null,
                banStatus: data.banStatus ?? "none",
                banScheduledAt: data.banScheduledAt ?? null,
                unbanScheduledAt: data.unbanScheduledAt ?? null,
            };
        });

        return NextResponse.json({ items });
    } catch (error) {
        return handleAdminError(error, "Failed to search users", {
            route: "/api/admin/users/search",
            action: "GET",
        });
    }
}
