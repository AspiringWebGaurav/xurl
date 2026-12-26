import type { Metadata } from "next";
import {
  buildXurlReceiptEmailHtml,
  buildXurlThankYouEmailHtml,
} from "@/lib/email/xurl-mail";

export const dynamic = "force-static";

export const metadata: Metadata = {
  title: "Email Preview Studio",
  description: "Preview automated XURL Thank-You and Receipt emails.",
  robots: { index: false, follow: false },
};

export default function EmailPreviewPage() {
  const paidThankYou = buildXurlThankYouEmailHtml({
    recipientName: "Gaurav",
    planName: "Pro",
    finalAmountFormatted: "₹299",
    isFreePromo: false,
    noReplyEmail: "no-reply@gauravpatil.site",
  });

  const paidReceipt = buildXurlReceiptEmailHtml({
    recipientName: "Gaurav Patil",
    planName: "Pro",
    orderId: "order_Q9kX7mP2sL4vN1",
    paymentId: "pay_Q9kX9aB3cD5eF2",
    source: "razorpay",
    baseAmountPaise: 39900,
    discountAmountPaise: 10000,
    finalAmountPaise: 29900,
    currency: "INR",
    promoCode: "LAUNCH100",
    paidAt: "2026-12-26T05:15:00.000Z",
    senderEmail: "receipts@gauravpatil.site",
  });

  const freePromoReceipt = buildXurlReceiptEmailHtml({
    recipientName: "Gaurav Patil",
    planName: "Starter",
    orderId: "free-uid123-1798261000",
    paymentId: "free-1798261000",
    source: "promo_free",
    baseAmountPaise: 19900,
    discountAmountPaise: 19900,
    finalAmountPaise: 0,
    currency: "INR",
    promoCode: "XURL100FREE",
    paidAt: "2026-12-26T05:15:00.000Z",
    senderEmail: "receipts@gauravpatil.site",
    isCopy: true,
  });

  return (
    <main className="min-h-svh bg-[var(--ovs-paper)] text-[var(--ovs-ink)] px-4 sm:px-8 py-8 sm:py-12">
      <div className="max-w-6xl mx-auto space-y-8">
        <header className="space-y-2 border-b border-[var(--ovs-line)] pb-6">
          <p className="font-mono text-xs uppercase tracking-widest text-[var(--ovs-accent)]">
            XURL · Email Studio Preview
          </p>
          <h1 className="text-2xl sm:text-4xl font-semibold tracking-tight">
            Automated Purchase &amp; Promo Emails
          </h1>
          <p className="text-sm sm:text-base text-[var(--ovs-ink2)] max-w-2xl">
            Immediate warm Thank-You email from{" "}
            <code className="font-mono">no-reply@gauravpatil.site</code>{" "}
            followed ~2 minutes later by the verified JetBrains Mono receipt from{" "}
            <code className="font-mono">receipts@gauravpatil.site</code>.
          </p>
        </header>

        <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="space-y-3">
            <h2 className="text-sm font-semibold">
              1. Immediate Thank-You (Paid Plan)
            </h2>
            <iframe
              title="Paid Thank-You Email Preview"
              srcDoc={paidThankYou}
              className="w-full h-[540px] rounded-2xl border border-[var(--ovs-line)] bg-white"
            />
          </div>

          <div className="space-y-3">
            <h2 className="text-sm font-semibold">
              2. +2 Min Receipt (Paid Plan + Promo Discount)
            </h2>
            <iframe
              title="Paid Receipt Email Preview"
              srcDoc={paidReceipt}
              className="w-full h-[640px] rounded-2xl border border-[var(--ovs-line)] bg-white"
            />
          </div>
        </section>

        <section className="space-y-3">
          <h2 className="text-sm font-semibold">
            3. 100%-Free Promo Redemption (Receipt Copy Variant)
          </h2>
          <iframe
            title="Free Promo Receipt Copy Preview"
            srcDoc={freePromoReceipt}
            className="w-full max-w-[560px] h-[680px] rounded-2xl border border-[var(--ovs-line)] bg-white"
          />
        </section>
      </div>
    </main>
  );
}
