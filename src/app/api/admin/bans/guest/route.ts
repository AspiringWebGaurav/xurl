import { NextRequest, NextResponse } from "next/server";
import { adminDb } from "@/lib/firebase/admin";
import { verifyAdminRequest } from "@/lib/admin-access";

const FIRESTORE_BATCH_LIMIT = 450;

async function updateGuestLinksActiveState(guestSessionId: string, isActive: boolean, docRef: FirebaseFirestore.DocumentReference, docWrite?: { op: "set"; data: Record<string, unknown> } | { op: "delete" }) {
    const guestLinksSnapshot = await adminDb
        .collection("links")
        .where("guestSessionId", "==", guestSessionId)
        .limit(FIRESTORE_BATCH_LIMIT - 1)
        .get();

    const batch = adminDb.batch();
    if (docWrite?.op === "set") {
        batch.set(docRef, docWrite.data);
    } else if (docWrite?.op === "delete") {
        batch.delete(docRef);
    }
    guestLinksSnapshot.docs.forEach((doc) => {
        batch.update(doc.ref, { isActive });
    });
    await batch.commit();
}

export async function POST(request: NextRequest) {
    try {
        const admin = await verifyAdminRequest(request);
        if (!admin.ok) {
            return NextResponse.json({ error: admin.message || "Unauthorized" }, { status: admin.status || 401 });
        }

        const { guestSessionId, action } = await request.json();

        if (!guestSessionId) {
            return NextResponse.json({ error: "Missing guestSessionId" }, { status: 400 });
        }

        const docRef = adminDb.collection("banned_guests").doc(guestSessionId);

        if (action === "ban") {
            await updateGuestLinksActiveState(guestSessionId, false, docRef, {
                op: "set",
                data: {
                    bannedAt: Date.now(),
                    bannedBy: admin.uid || admin.email || "admin",
                },
            });
        } else if (action === "unban") {
            await updateGuestLinksActiveState(guestSessionId, true, docRef, {
                op: "delete",
            });
        } else {
            return NextResponse.json({ error: "Invalid action" }, { status: 400 });
        }

        return NextResponse.json({ success: true });
    } catch (error) {
        console.error("Error in guest ban route:", error);
        return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
    }
}
