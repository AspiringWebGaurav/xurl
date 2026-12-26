import { NextRequest, NextResponse } from "next/server";
import { adminDb } from "@/lib/firebase/admin";
import { razorpayService } from "@/services/payments/razorpay";
import { PLAN_CONFIGS, resolvePlanType } from "@/lib/plans";
import { applyPlanUpgrade } from "@/services/plan-upgrade";
import { recordPartialOfferRedemption } from "@/services/partial-offers";
import { logger } from "@/lib/utils/logger";

export async function POST(request: NextRequest) {
    const startTime = Date.now();
    try {
        const bodyText = await request.text();
        const signature = request.headers.get("x-razorpay-signature");

        if (!signature) {
            return NextResponse.json({ error: "Missing signature" }, { status: 400 });
        }

        const secret = process.env.RAZORPAY_WEBHOOK_SECRET;
        if (!secret) {
            logger.error("webhook", "RAZORPAY_WEBHOOK_SECRET is not configured. Rejecting webhook.");
            return NextResponse.json({ error: "Webhook endpoint not configured" }, { status: 503 });
        }

        const isVerified = razorpayService.verifyWebhookSignature(bodyText, signature, secret);

        if (!isVerified) {
            // Strictly enforce signatures
            return NextResponse.json({ error: "Invalid signature" }, { status: 400 });
        }

        const payload = JSON.parse(bodyText);

        // Security: Prevent Replay Attacks (Reject events older than 5 minutes)
        if (payload.created_at) {
            const eventTimestampMs = payload.created_at * 1000;
            if (Date.now() - eventTimestampMs > 5 * 60 * 1000) {
                 logger.warn("webhook_stale", "Received stale webhook, ignoring.");
                 return NextResponse.json({ error: "Stale event" }, { status: 400 });
            }
        }

        if (payload.event === "order.paid" || payload.event === "payment.captured") {
            const paymentEntity = payload.payload.payment.entity;
            const orderId = paymentEntity.order_id;
            const paymentId = paymentEntity.id;
            const notes = paymentEntity.notes || {};
            const userId = notes.userId;
            const rawPlanId = notes.planId;

            if (!orderId || !userId || !rawPlanId) {
                logger.error("webhook_missing_data", "Missing metadata in webhook");
                return NextResponse.json({ success: true }); // Missing critical info, just 200 to ack
            }

            // Resolve and validate planId against known plans
            const planId = resolvePlanType(rawPlanId);
            if (planId === "free" || !PLAN_CONFIGS[planId]) {
                logger.error("webhook_invalid_plan", `Invalid planId in webhook notes: ${rawPlanId}`);
                return NextResponse.json({ success: true }); // Ack but don't process
            }

            const orderSnap = await adminDb.collection("orders").doc(orderId).get();
            if (!orderSnap.exists) {
                logger.error("webhook_order_missing", `Order ${orderId} not found in Firestore`);
                return NextResponse.json({ success: true });
            }

            const orderData = orderSnap.data()!;
            if (orderData.userId !== userId || resolvePlanType(orderData.planId) !== planId) {
                logger.error("webhook_order_metadata_mismatch", `Order ${orderId} metadata does not match webhook payload`);
                return NextResponse.json({ success: true });
            }

            // Security: Validate payment amount matches expected plan price
            if (paymentEntity.amount !== undefined) {
                const expectedAmount = Number(orderData.amount);
                if (Number(paymentEntity.amount) !== expectedAmount) {
                    logger.error("webhook_amount_mismatch", `Amount ${paymentEntity.amount} does not match expected ${expectedAmount} for plan ${planId}`);
                    return NextResponse.json({ success: true }); // Ack but don't process tampered amount
                }
            }

            let preUpgradeSnapshot: Record<string, unknown> | null = null;
            if (orderData.partialOfferId) {
                const uSnap = await adminDb.collection("users").doc(userId).get();
                preUpgradeSnapshot = (uSnap.exists ? uSnap.data() : null) as Record<string, unknown> | null;
            }

            // Perform idempotent update — mark as "consumed" to prevent double-upgrade
            await applyPlanUpgrade(planId, userId, orderId, paymentId, undefined, {
                source: "razorpay",
                amountPaise: Number(orderData.amount) || undefined,
                currency: orderData.currency || "INR",
            });

            if (orderData.partialOfferId) {
                await recordPartialOfferRedemption({
                    offerId: orderData.partialOfferId,
                    userId,
                    userEmail: String((orderData as Record<string, unknown>).userEmail || ""),
                    planId,
                    orderId,
                    preUpgradeSnapshot,
                });
            }

            logger.info("webhook_processed", `Successfully upgraded user ${userId} to ${planId}`);
        }

        logger.apiMetric("/api/payments/webhook", "POST", 200, Date.now() - startTime);
        return NextResponse.json({ success: true });
    } catch (error) {
        logger.error("webhook_error", error instanceof Error ? error.message : "Webhook processing failed");
        logger.apiMetric("/api/payments/webhook", "POST", 500, Date.now() - startTime);
        return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
    }
}
