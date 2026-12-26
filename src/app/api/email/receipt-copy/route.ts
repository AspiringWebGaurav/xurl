import { NextRequest, NextResponse } from "next/server";
import { adminAuth, adminDb } from "@/lib/firebase/admin";
import { sendXurlPurchaseEmails } from "@/lib/email/xurl-mail";

export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  try {
    const authHeader = request.headers.get("authorization");
    if (!authHeader?.startsWith("Bearer ")) {
      return NextResponse.json(
        { ok: false, message: "Missing authorization token." },
        { status: 401 },
      );
    }

    const token = authHeader.slice("Bearer ".length).trim();
    let decoded;
    try {
      decoded = await adminAuth.verifyIdToken(token);
    } catch {
      return NextResponse.json(
        { ok: false, message: "Invalid or expired token." },
        { status: 401 },
      );
    }

    const body = (await request.json().catch(() => ({}))) as {
      transactionId?: string;
    };
    const transactionId =
      typeof body.transactionId === "string" ? body.transactionId.trim() : "";

    if (!transactionId) {
      return NextResponse.json(
        { ok: false, message: "Missing transactionId." },
        { status: 400 },
      );
    }

    const txSnap = await adminDb
      .collection("transactions")
      .doc(transactionId)
      .get();
    if (!txSnap.exists) {
      return NextResponse.json(
        { ok: false, message: "Transaction not found." },
        { status: 404 },
      );
    }

    const tx = txSnap.data()!;
    if (tx.userId !== decoded.uid) {
      return NextResponse.json(
        { ok: false, message: "Forbidden." },
        { status: 403 },
      );
    }

    const toEmail = String(decoded.email || tx.recipientEmail || "").trim();
    if (!toEmail) {
      return NextResponse.json(
        { ok: false, message: "No email address associated with this account." },
        { status: 400 },
      );
    }

    let orderPromoCode: string | null = null;
    let baseAmountPaise: number | null = null;
    let discountAmountPaise: number | null = null;
    if (tx.orderId) {
      const orderSnap = await adminDb
        .collection("orders")
        .doc(String(tx.orderId))
        .get();
      if (orderSnap.exists) {
        const order = orderSnap.data()!;
        orderPromoCode = order.promoCode || null;
        baseAmountPaise =
          order.baseAmount !== undefined ? Number(order.baseAmount) : null;
        discountAmountPaise =
          order.discountAmount !== undefined
            ? Number(order.discountAmount)
            : null;
      }
    }

    const sent = await sendXurlPurchaseEmails({
      toEmail,
      recipientName: decoded.name || toEmail.split("@")[0],
      planId: String(tx.planType || "starter"),
      source: String(tx.source || "razorpay"),
      orderId: String(tx.orderId || transactionId),
      paymentId: tx.paymentId ? String(tx.paymentId) : null,
      baseAmountPaise,
      discountAmountPaise,
      finalAmountPaise: Number(tx.amount ?? 0),
      currency: String(tx.currency || "INR"),
      promoCode: orderPromoCode,
      paidAt: tx.createdAt || Date.now(),
      isCopy: true,
    });

    return NextResponse.json({ ok: sent, emailSent: sent });
  } catch (error) {
    return NextResponse.json(
      {
        ok: false,
        message:
          error instanceof Error ? error.message : "Failed to send receipt copy.",
      },
      { status: 500 },
    );
  }
}
