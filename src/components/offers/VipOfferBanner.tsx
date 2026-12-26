"use client";

import * as React from "react";
import Link from "next/link";
import {
  motion,
  useMotionTemplate,
  useMotionValue,
  useReducedMotion,
} from "framer-motion";
import { ArrowRight, Crown, Sparkles, Zap } from "lucide-react";
import { BorderBeam } from "@/components/ui/border-beam";
import type { UserSpecialOffer } from "@/lib/offers/useUserSpecialOffers";

export interface VipOfferBannerProps {
  offer: UserSpecialOffer;
  userEmail?: string | null;
  currency: "INR" | "USD";
  usdRate: number;
}

export function VipOfferBanner({
  offer,
  userEmail,
  currency,
  usdRate,
}: VipOfferBannerProps) {
  const prefersReducedMotion = useReducedMotion();
  const mouseX = useMotionValue(-320);
  const mouseY = useMotionValue(-320);
  const spotlight = useMotionTemplate`radial-gradient(460px circle at ${mouseX}px ${mouseY}px, rgba(196, 220, 82, 0.17), transparent 72%)`;

  const priceINR = Math.max(0, Number(offer.discountValue) || 0);
  const approxUsd =
    usdRate > 0 ? Math.max(0.01, priceINR * usdRate) : 0;
  const linksLabel = offer.customLinks
    ? `${offer.customLinks.toLocaleString()} permanent links`
    : "Custom permanent links";
  const apiLabel = offer.customApiQuota
    ? `${offer.customApiQuota.toLocaleString()} API calls/mo`
    : "Dedicated API quota";
  const expiryLabel = offer.expiresAt
    ? `Expires ${new Date(offer.expiresAt).toLocaleDateString("en-IN", {
        day: "numeric",
        month: "short",
      })}`
    : "Active now (No expiry)";
  const usedText =
    offer.usageLimit != null
      ? `Single-use grant (${offer.redemptionCount ?? 0}/${offer.usageLimit} used)`
      : "Admin granted offer";

  return (
    <motion.section
      aria-label="Admin granted VIP special offer"
      initial={prefersReducedMotion ? false : { opacity: 0, y: 18 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: "some" }}
      transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
      onMouseMove={(e) => {
        if (prefersReducedMotion) return;
        const rect = e.currentTarget.getBoundingClientRect();
        mouseX.set(e.clientX - rect.left);
        mouseY.set(e.clientY - rect.top);
      }}
      onMouseLeave={() => {
        mouseX.set(-320);
        mouseY.set(-320);
      }}
      className="relative w-full max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 mb-8 sm:mb-10"
    >
      <div className="relative rounded-3xl bg-[var(--ovs-forest)] text-[#edf1e6] border border-[var(--ovs-soft)]/40 shadow-[0_24px_64px_-28px_rgba(8,18,6,0.62)] overflow-hidden">
        <BorderBeam durationSec={10} />
        <motion.div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-0"
          style={{ background: spotlight }}
        />

        <div className="relative z-10 p-5 sm:p-7 lg:p-8 flex flex-col gap-5">
          {/* Top badges + title + price pill */}
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
            <div className="space-y-2.5 min-w-0">
              <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold">
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[var(--ovs-soft)]/16 border border-[var(--ovs-soft)]/40 text-[var(--ovs-soft)]">
                  <Zap className="w-3 h-3 fill-current" aria-hidden="true" />
                  Admin granted special offer
                </span>
                {userEmail ? (
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-white/8 border border-white/14 text-[#dce3d2] truncate max-w-full">
                    Account: <span className="font-mono text-white">{userEmail}</span>
                  </span>
                ) : null}
                <span className="hidden sm:inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-white/6 border border-white/12 text-[#a5b09d]">
                  {usedText}
                </span>
              </div>

              <h3 className="text-xl sm:text-2xl lg:text-[28px] font-semibold tracking-tight text-white leading-tight">
                {offer.title}
              </h3>
              <p className="text-[13px] sm:text-sm text-[#a5b09d] leading-relaxed">
                {offer.description || `Curated custom plan: ${linksLabel} & ${apiLabel}.`}
              </p>
            </div>

            {/* Unlocked price box */}
            <div className="shrink-0 rounded-2xl border border-[var(--ovs-soft)]/30 bg-white/6 backdrop-blur-sm px-5 py-3.5 text-left lg:text-right min-w-[200px]">
              <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[#a5b09d]">
                Discount unlocked
              </p>
              <p className="text-2xl sm:text-[28px] font-semibold tracking-tight text-[var(--ovs-soft)] tabular-nums mt-0.5">
                ₹{priceINR.toLocaleString("en-IN")} Fixed
                {currency === "USD" && priceINR > 0 ? (
                  <span className="block text-[11.5px] font-normal text-[#dce3d2]">
                    ≈ {approxUsd < 1 ? `$${approxUsd.toFixed(2)}` : `$${Math.round(approxUsd)}`} USD
                  </span>
                ) : null}
              </p>
              <p className="text-[11.5px] text-emerald-300 mt-0.5 font-medium">
                {expiryLabel}
              </p>
            </div>
          </div>

          {/* Bottom quick-claim deal strip */}
          <div className="pt-4 border-t border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-[12.5px] sm:text-[13px] text-[#dce3d2] min-w-0">
              <Crown className="w-4 h-4 text-[var(--ovs-soft)] shrink-0" aria-hidden="true" />
              <span className="truncate">
                <strong className="text-white">{offer.title}:</strong>{" "}
                <span className="text-[var(--ovs-soft)] font-semibold tabular-nums">
                  ₹{priceINR.toLocaleString("en-IN")}/mo
                </span>{" "}
                <span className="text-[#a5b09d] hidden sm:inline">
                  ({linksLabel} · {apiLabel})
                </span>
              </span>
            </div>

            <Link
              href="/checkout?plan=vip"
              className="group h-10 sm:h-11 px-6 rounded-full bg-[var(--ovs-soft)] text-[#10150d] text-[13.5px] font-semibold inline-flex items-center justify-center gap-2 hover:brightness-95 transition-all shrink-0 whitespace-nowrap"
            >
              <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Claim Plan</span>
              <ArrowRight
                className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-0.5"
                aria-hidden="true"
              />
            </Link>
          </div>
        </div>
      </div>
    </motion.section>
  );
}
