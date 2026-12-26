import crypto from "crypto";
import type { PaymentService, CreateOrderParams, OrderResponse } from "./types";
import Razorpay from "razorpay";

export class RazorpayService implements PaymentService {
    private client: InstanceType<typeof Razorpay> | null = null;

    private getClient(): InstanceType<typeof Razorpay> {
        if (!this.client) {
            const key_id = process.env.RAZORPAY_KEY_ID || process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID;
            const key_secret = process.env.RAZORPAY_KEY_SECRET;

            if (!key_id || !key_secret) {
                throw new Error("Razorpay credentials (RAZORPAY_KEY_ID / NEXT_PUBLIC_RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET) are not configured.");
            }

            this.client = new Razorpay({
                key_id,
                key_secret,
            });
        }
        return this.client;
    }

    async createOrder(params: CreateOrderParams): Promise<OrderResponse> {
        const options = {
            amount: params.amount, // amount in smallest currency unit (e.g. paise for INR)
            currency: params.currency || "INR",
            receipt: `rcpt_${Date.now().toString(36)}_${Math.random().toString(36).substring(2, 6)}`,
            notes: {
                userId: params.userId,
                planId: params.planId,
                ...(params.notes || {}),
            }
        };

        // 10s timeout to prevent indefinite hangs from slow Razorpay API
        let timeoutId: ReturnType<typeof setTimeout> | undefined;
        const order = await Promise.race([
            this.getClient().orders.create(options),
            new Promise<never>((_, reject) => {
                timeoutId = setTimeout(
                    () => reject(new Error("Razorpay order creation timed out (10s)")),
                    10_000
                );
            }),
        ]).finally(() => {
            if (timeoutId !== undefined) clearTimeout(timeoutId);
        });

        // Map Razorpay's return type to our internal type
        return {
            id: order.id,
            amount: Number(order.amount),
            currency: order.currency || "INR",
            status: order.status
        };
    }

    verifyWebhookSignature(body: string, signature: string, secret: string): boolean {
        const expectedSignature = crypto
            .createHmac("sha256", secret)
            .update(body.toString())
            .digest("hex");

        // Timing-safe comparison to prevent timing attacks (guard against non-hex strings)
        if (typeof signature !== "string" || !/^[0-9a-f]+$/i.test(signature)) return false;
        const expectedBuf = Buffer.from(expectedSignature, "hex");
        const providedBuf = Buffer.from(signature, "hex");
        if (expectedBuf.length !== providedBuf.length) return false;
        return crypto.timingSafeEqual(expectedBuf, providedBuf);
    }
}

export const razorpayService = new RazorpayService();
