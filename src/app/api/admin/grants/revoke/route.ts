import { NextRequest, NextResponse } from "next/server";
import { FieldValue } from "firebase-admin/firestore";
import { verifyAdminRequest } from "@/lib/admin-access";
import { adminDb } from "@/lib/firebase/admin";
import { handleAdminError } from "@/lib/admin/api-error";
import { createTransaction } from "@/services/transactions";
import type { PlanType } from "@/lib/plans";
import type { PlanTransaction } from "@/services/transactions";

export async function POST(request: NextRequest) {
    const admin = await verifyAdminRequest(request);
    if (!admin.ok) {
        return NextResponse.json({ message: admin.message }, { status: admin.status });
    }

    try {
        const body = await request.json();
        const transactionId = String(body.transactionId || "").trim();
        if (!transactionId) {
            return NextResponse.json({ message: "Transaction id is required" }, { status: 400 });
        }

        const txRef = adminDb.collection("transactions").doc(transactionId);
        const result = await adminDb.runTransaction(async (transaction) => {
            const txSnap = await transaction.get(txRef);
            if (!txSnap.exists) {
                return { status: 404 as const, message: "Transaction not found" };
            }

            const txData = txSnap.data() as PlanTransaction & { status?: string };
            if (txData.source !== "admin_grant" || txData.action !== "admin_grant" || txData.grantType !== "plan") {
                return { status: 400 as const, message: "Only admin plan grants can be revoked" };
            }
            if (txData.status === "revoked") {
                return { status: 409 as const, message: "This grant has already been revoked." };
            }

            const userRef = adminDb.collection("users").doc(txData.userId);
            const userSnap = await transaction.get(userRef);
            if (!userSnap.exists) {
                return { status: 404 as const, message: "User not found" };
            }

            const userData = userSnap.data() as { plan?: string; planSource?: string };
            if (userData.plan && txData.planType && userData.plan !== txData.planType && userData.planSource !== "admin_grant") {
                return {
                    status: 409 as const,
                    message: "User has since moved to a different plan; refusing to overwrite it.",
                };
            }

            const now = Date.now();
            const updates: Record<string, unknown> = {
                plan: (txData.previousPlan as PlanType) || "free",
                planStatus: txData.previousPlanStatus || "active",
                planStart: txData.previousPlanStart || now,
                planExpiry: txData.previousPlanExpiry ?? null,
                planRenewals: txData.previousPlanRenewals || 1,
                planEraStart: txData.previousPlanEraStart || now,
                cumulativeQuota: txData.previousCumulativeQuota ?? 0,
                apiEnabled: txData.previousApiEnabled ?? false,
                apiQuotaTotal: txData.previousApiQuotaTotal ?? null,
                apiRequestsUsed: txData.previousApiRequestsUsed ?? 0,
                apiKeyHash: txData.previousApiKeyHash ?? null,
                apiKeyEncrypted: txData.previousApiKeyEncrypted ?? null,
                apiKeyLastRotatedAt: txData.previousApiKeyLastRotatedAt ?? null,
                isCurated: FieldValue.delete(),
                planSource: FieldValue.delete(),
                updatedAt: now,
            };

            transaction.set(userRef, updates, { merge: true });
            transaction.update(txRef, {
                status: "revoked",
                revokedAt: now,
                revokedBy: admin.email || null,
            });

            await createTransaction(
                {
                    userId: txData.userId,
                    planType: (txData.previousPlan as PlanType) || "free",
                    action: "admin_revoke",
                    linksAllocated: 0,
                    source: "admin_grant",
                    amount: 0,
                    reason: "admin_revoke",
                    recipientEmail: txData.recipientEmail ?? null,
                    adminEmail: admin.email || null,
                    restoredPlan: txData.previousPlan ?? null,
                    previousPlan: txData.planType ?? null,
                    previousPlanStatus: txData.planType ? "active" : null,
                    previousPlanExpiry: txData.expiresAt ?? null,
                },
                transaction
            );

            return { status: 200 as const, message: "Grant revoked." };
        });

        if (result.status !== 200) {
            return NextResponse.json(
                { success: false, message: result.message, error: result.message },
                { status: result.status }
            );
        }

        return NextResponse.json({ success: true, message: result.message });
    } catch (error) {
        return handleAdminError(error, "Failed to revoke grant", {
            route: "/api/admin/grants/revoke",
            action: "POST",
        });
    }
}
