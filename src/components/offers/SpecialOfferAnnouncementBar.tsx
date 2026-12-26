"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { ArrowRight, Sparkles, X } from "lucide-react";
import {
  formatOfferBadgeText,
  isVipCuratedOffer,
  useUserSpecialOffers,
} from "@/lib/offers/useUserSpecialOffers";
import { useAuth } from "@/components/providers/AuthProvider";

const OFFER_BAR_HEIGHT_PX = 40;

export function SpecialOfferAnnouncementBar() {
  const pathname = usePathname();
  const { user } = useAuth();
  const { offers, vipOffer } = useUserSpecialOffers();
  const prefersReducedMotion = useReducedMotion();
  const [dismissedId, setDismissedId] = React.useState<string | null>(null);

  const primaryOffer = vipOffer ?? offers[0] ?? null;
  const offerKey = primaryOffer?.id || primaryOffer?.title || null;

  const isExcludedRoute =
    pathname?.startsWith("/checkout") ||
    pathname?.startsWith("/admin") ||
    pathname?.startsWith("/login") ||
    pathname?.startsWith("/expired");

  React.useEffect(() => {
    if (!offerKey || typeof window === "undefined") return;
    queueMicrotask(() => {
      try {
        const stored = sessionStorage.getItem(`xurl_offer_banner_dismissed_${offerKey}`);
        if (stored === "true") setDismissedId(offerKey);
      } catch {
        // Ignore storage errors
      }
    });
  }, [offerKey]);

  const visible = Boolean(
    user && primaryOffer && offerKey && dismissedId !== offerKey && !isExcludedRoute
  );

  // Publish live height to CSS var so fixed navbars (e.g., landing .ovs-nav) and fitViewport shells stack cleanly below it
  React.useEffect(() => {
    if (typeof document === "undefined") return;
    document.documentElement.style.setProperty(
      "--xurl-offer-bar-h",
      visible ? `${OFFER_BAR_HEIGHT_PX}px` : "0px"
    );
    return () => {
      document.documentElement.style.setProperty("--xurl-offer-bar-h", "0px");
    };
  }, [visible]);

  const handleDismiss = () => {
    if (!offerKey) return;
    setDismissedId(offerKey);
    try {
      sessionStorage.setItem(`xurl_offer_banner_dismissed_${offerKey}`, "true");
    } catch {
      // Ignore storage errors
    }
  };

  const claimHref =
    primaryOffer && isVipCuratedOffer(primaryOffer)
      ? "/checkout?plan=vip"
      : "/#pricing";

  return (
    <AnimatePresence initial={false}>
      {visible && primaryOffer ? (
        <motion.div
          role="region"
          aria-label="Special offer notification"
          initial={prefersReducedMotion ? false : { height: 0, opacity: 0 }}
          animate={{ height: OFFER_BAR_HEIGHT_PX, opacity: 1 }}
          exit={prefersReducedMotion ? undefined : { height: 0, opacity: 0 }}
          transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
          className="fixed top-0 left-0 right-0 z-[70] w-full overflow-hidden bg-[var(--ovs-forest)] text-[#edf1e6] border-b border-[var(--ovs-soft)]/30 shadow-[0_6px_22px_-12px_rgba(0,0,0,0.45)]"
        >
          <div className="max-w-7xl mx-auto px-3 sm:px-6 h-10 flex items-center justify-between gap-2 sm:gap-4 text-[11.5px] sm:text-[12.5px]">
            <div className="flex items-center gap-2 min-w-0">
              <span className="inline-flex items-center justify-center w-5 h-5 rounded-full bg-[var(--ovs-soft)]/18 text-[var(--ovs-soft)] shrink-0">
                <Sparkles className="w-3 h-3" aria-hidden="true" />
              </span>
              <p className="truncate font-medium">
                <span className="text-[var(--ovs-soft)] font-semibold">
                  Special offer unlocked:
                </span>{" "}
                <span className="text-[#edf1e6]">{primaryOffer.title}</span>
                <span className="hidden md:inline text-[#a5b09d] ml-2">
                  ({formatOfferBadgeText(primaryOffer)})
                </span>
              </p>
            </div>

            <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
              <Link
                href={claimHref}
                className="h-6.5 sm:h-7 px-3 rounded-full bg-[var(--ovs-soft)] text-[#10150d] text-[11px] sm:text-[11.5px] font-semibold inline-flex items-center gap-1 hover:brightness-95 transition-all whitespace-nowrap"
              >
                <span>Claim Offer</span>
                <ArrowRight className="w-3 h-3" aria-hidden="true" />
              </Link>
              <button
                type="button"
                onClick={handleDismiss}
                aria-label="Hide special offer bar"
                title="Hide offer bar"
                className="w-8 h-8 sm:w-7 sm:h-7 rounded-full inline-flex items-center justify-center text-[#a5b09d] hover:text-[#edf1e6] hover:bg-white/12 transition-colors cursor-pointer shrink-0"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}
