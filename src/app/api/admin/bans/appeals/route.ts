import { NextRequest, NextResponse } from "next/server";
import { verifyAdminRequest } from "@/lib/admin-access";
import { adminDb } from "@/lib/firebase/admin";
import { createNotificationForUser } from "@/services/notifications";

export async function GET(request: NextRequest) {
    try {
        const admin = await verifyAdminRequest(request);
        if (!admin.ok) {
            return NextResponse.json({ message: admin.message }, { status: admin.status });
        }

        const snap = await adminDb
            .collection("ban_appeals")
            .where("status", "==", "pending")
            .orderBy("createdAt", "desc")
            .limit(50)
            .get();

        const items = snap.docs.map(doc => ({ id: doc.id, ...doc.data() }));

        return NextResponse.json({ items });
    } catch (error: unknown) {
        console.error("Error fetching appeals:", error);
        return NextResponse.json({ message: "Internal server error" }, { status: 500 });
    }
}

export async function POST(request: NextRequest) {
    try {
        const admin = await verifyAdminRequest(request);
        if (!admin.ok) {
            return NextResponse.json({ message: admin.message }, { status: admin.status });
        }

        const { appealId, action, userId, guestSessionId, email } = await request.json();

        if (!appealId || !["approve", "reject"].includes(action)) {
            return NextResponse.json({ message: "Invalid payload" }, { status: 400 });
        }

        const appealRef = adminDb.collection("ban_appeals").doc(appealId);
        
        const updates: Record<string, unknown> = {
            status: action === "approve" ? "approved" : "rejected",
            reviewedAt: Date.now()
        };

        const batch = adminDb.batch();
        batch.update(appealRef, updates);

        if (action === "approve") {
            if (userId) {
                batch.update(adminDb.collection("users").doc(userId), {
                    banStatus: "none",
                    banScheduledAt: null,
                    unbanScheduledAt: null,
                    updatedAt: Date.now()
                });
            }
            if (guestSessionId) {
                batch.delete(adminDb.collection("banned_guests").doc(guestSessionId));
            }
            if (email) {
                batch.delete(adminDb.collection("banned_emails").doc(email.toLowerCase().trim()));
            }
        }

        await batch.commit();

        if (action === "approve") {
            if (userId) {
                await createNotificationForUser({
                    userId,
                    type: "SYSTEM",
                    title: "Appeal Approved",
                    message: "Your ban has been lifted by appeal. You may now access the platform.",
                }).catch(() => {});
            }
            if (guestSessionId) {
                const guestLinksSnapshot = await adminDb
                    .collection("links")
                    .where("guestSessionId", "==", guestSessionId)
                    .limit(450)
                    .get();
                if (!guestLinksSnapshot.empty) {
                    const linkBatch = adminDb.batch();
                    guestLinksSnapshot.docs.forEach((doc) => {
                        linkBatch.update(doc.ref, { isActive: true });
                    });
                    await linkBatch.commit();
                }
            }
        }

        return NextResponse.json({ success: true, message: `Appeal ${action}d successfully` });
    } catch (error: unknown) {
        console.error("Error resolving appeal:", error);
        return NextResponse.json({ message: "Internal server error" }, { status: 500 });
    }
}

