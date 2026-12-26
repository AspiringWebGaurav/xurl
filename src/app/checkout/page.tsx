import * as React from "react";
import type { Metadata } from "next";
import { CheckoutGateway } from "@/components/checkout/CheckoutGateway";
import { BrandLoaderScreen } from "@/components/ui/BrandLoader";

export const metadata: Metadata = {
  title: "Checkout · XURL",
  description: "Review your plan perks, apply a promo code, and complete checkout securely via Razorpay.",
  robots: {
    index: false,
    follow: false,
  },
};

export default function CheckoutPage() {
  return (
    <React.Suspense fallback={<BrandLoaderScreen label="Preparing checkout…" />}>
      <CheckoutGateway />
    </React.Suspense>
  );
}
