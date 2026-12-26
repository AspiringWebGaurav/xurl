"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { ArrowRight, Gift, Sparkles, X } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/components/providers/AuthProvider";
import { BorderBeam } from "@/components/ui/border-beam";
import { PostPurchaseOnboarding } from "@/components/providers/PostPurchaseOnboarding";
import { fireConfettiBurst } from "@/lib/utils/confetti";
import { fetchWithTimeout } from "@/lib/utils/fetchWithTimeout";

interface AppliedGrantItem {
  id?: string;
  type: string;
  planId?: string;
  quantity?: number;
  expiresAt?: number | null;
}

interface ActivePartialOffer {
  id?: string;
  title: string;
  description?: string;
  discountType: "percentage" | "flat" | "custom_price";
  discountValue: number;
  plans: string[];
  expiresAt?: number | null;
}

function formatOfferBadge(offer: ActivePartialOffer): string {
  if (offer.discountType === "percentage") {
    return `${offer.discountValue}% off`;
  }
  if (offer.discountType === "flat") {
    return `₹${offer.discountValue} off`;
  }
  return `₹${offer.discountValue} special`;
}

function notifyGrantsWithConfetti(items: AppliedGrantItem[]): () => void {
  for (const item of items) {
    if (item.type === "plan" && item.planId) {
      const label = item.planId.toUpperCase();
      toast.success(
        `Admin granted your ${label} plan${item.expiresAt === null ? " permanently" : ""}.`,
        { duration: 6000 }
      );
    } else if (item.type === "link_gift" && item.quantity) {
      toast.success(
        `Admin gifted ${item.quantity} extra link${item.quantity === 1 ? "" : "s"}${
          item.expiresAt ? ` until ${new Date(item.expiresAt).toLocaleDateString()}` : ""
        }.`,
        { duration: 6000 }
      );
    }
  }
  return fireConfettiBurst();
}

/**
 * Global non-shifting celebration & special discount layer:
 * 1) Automatically applies & celebrates pending admin plan/link grants with confetti + toasts.
 * 2) Displays a responsive, theme-harmonized floating Special Offer card when the
 *    signed-in user has an active partial offer (zero layout shift on desktop or mobile).
 */
export function CelebrationLayer() {
  const pathname = usePathname();
  const { user, loading: authLoading, getIdToken } = useAuth();
  const prefersReducedMotion = useReducedMotion();

  const [activeOffer, setActiveOffer] = React.useState<ActivePartialOffer | null>(null);
  const [, setDismissedId] = React.useState<string | null>(null);
  const checkedGrantsForRef = React.useRef<string | null>(null);
  const cleanupConfettiRef = React.useRef<(() => void) | null>(null);

  React.useEffect(() => {
    return () => {
      cleanupConfettiRef.current?.();
      cleanupConfettiRef.current = null;
    };
  }, []);

  // 1) Check localStorage pending grant notice & call /api/user/apply-grants once per signed-in user
  React.useEffect(() => {
    if (authLoading || !user) {
      checkedGrantsForRef.current = null;
      return;
    }

    let cancelled = false;

    const checkGrants = async (forceRemote = false) => {
      // First handle any pending client-side grant payload left by login/sync
      try {
        const raw = localStorage.getItem("xurl_pending_grants_applied");
        if (raw) {
          const parsed = JSON.parse(raw) as { items?: AppliedGrantItem[]; ts?: number };
          localStorage.removeItem("xurl_pending_grants_applied");
          if (
            Array.isArray(parsed.items) &&
            parsed.items.length > 0 &&
            (!parsed.ts || Date.now() - parsed.ts <= 10 * 60 * 1000)
          ) {
            cleanupConfettiRef.current?.();
            cleanupConfettiRef.current = notifyGrantsWithConfetti(parsed.items);
            window.dispatchEvent(new Event("userProfileUpdated"));
            return;
          }
        }
      } catch {
        try {
          localStorage.removeItem("xurl_pending_grants_applied");
        } catch {
          // Ignore storage errors
        }
      }

      if (!forceRemote && checkedGrantsForRef.current === user.uid) return;
      checkedGrantsForRef.current = user.uid;

      try {
        const token = await getIdToken();
        if (!token || cancelled) return;
        const res = await fetchWithTimeout("/api/user/apply-grants", {
          method: "POST",
          headers: { Authorization: `Bearer ${token}` },
        });
        if (!res.ok || cancelled) return;
        const data = (await res.json()) as { applied?: AppliedGrantItem[] };
        if (Array.isArray(data.applied) && data.applied.length > 0 && !cancelled) {
          cleanupConfettiRef.current?.();
          cleanupConfettiRef.current = notifyGrantsWithConfetti(data.applied);
          window.dispatchEvent(new Event("userProfileUpdated"));
        }
      } catch {
        // Non-fatal background check
      }
    };

    void checkGrants(false);

    const onProfileUpdated = () => {
      void checkGrants(false);
    };
    window.addEventListener("userProfileUpdated", onProfileUpdated);
    return () => {
      cancelled = true;
      window.removeEventListener("userProfileUpdated", onProfileUpdated);
    };
  }, [authLoading, user, getIdToken]);

  // 2) Fetch active user-specific partial offers (special plan discounts)
  React.useEffect(() => {
    if (authLoading || !user || !user.email) {
      queueMicrotask(() => setActiveOffer(null));
      return;
    }

    let cancelled = false;

    const fetchOffer = async () => {
      try {
        const token = await getIdToken();
        if (!token || cancelled) return;
        const res = await fetchWithTimeout("/api/user/partial-offers", {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (!res.ok || cancelled) return;
        const data = (await res.json()) as { offers?: ActivePartialOffer[] };
        if (!cancelled) {
          setActiveOffer(
            Array.isArray(data.offers) && data.offers.length > 0
              ? data.offers[0]
              : null
          );
        }
      } catch {
        if (!cancelled) setActiveOffer(null);
      }
    };

    void fetchOffer();

    const onRefresh = () => {
      void fetchOffer();
    };
    window.addEventListener("userProfileUpdated", onRefresh);
    window.addEventListener("linkGenerated", onRefresh);

    return () => {
      cancelled = true;
      window.removeEventListener("userProfileUpdated", onRefresh);
      window.removeEventListener("linkGenerated", onRefresh);
    };
  }, [authLoading, user, getIdToken]);

  const offerKey = activeOffer ? activeOffer.id || activeOffer.title : null;
  // Right-bottom floating offer modal intentionally disabled in favor of the global top announcement bar + pricing section banner.
  const showBanner = false;
  const targetPlan = activeOffer?.plans?.[0] || "";
  const claimHref = targetPlan ? `/#pricing?plan=${encodeURIComponent(targetPlan)}` : "/#pricing";
  const hasBottomNav =
    pathname === "/app" ||
    pathname?.startsWith("/dashboard") ||
    pathname === "/analytics";

  const handleClaimClick = (e: React.MouseEvent<HTMLAnchorElement>) => {
    if (pathname === "/" && typeof document !== "undefined") {
      const el =
        document.querySelector<HTMLElement>('[data-sec="pricing"]') ||
        document.getElementById("pricing");
      if (el) {
        e.preventDefault();
        el.scrollIntoView({ behavior: "smooth", block: "start" });
        window.dispatchEvent(
          new CustomEvent("xurl:section-arrival", {
            detail: { section: "pricing", plan: targetPlan || null },
          })
        );
      }
    }
  };

  return (
    <>
      <PostPurchaseOnboarding />
      <AnimatePresence>
      {showBanner && activeOffer ? (
        <motion.aside
          key={offerKey}
          role="region"
          aria-label="Special plan discount unlocked"
          initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 20, scale: 0.97 }}
          animate={prefersReducedMotion ? { opacity: 1 } : { opacity: 1, y: 0, scale: 1 }}
          exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 16, scale: 0.97 }}
          transition={
            prefersReducedMotion
              ? { duration: 0.14 }
              : { type: "spring", stiffness: 320, damping: 28 }
          }
          className={`fixed left-3 right-3 sm:left-auto sm:right-6 z-40 sm:w-[400px] sm:max-w-[calc(100vw-3rem)] pointer-events-auto ${
            hasBottomNav
              ? "bottom-[max(5.5rem,calc(env(safe-area-inset-bottom)+4.75rem))] md:bottom-6"
              : "bottom-[max(1rem,env(safe-area-inset-bottom))] md:bottom-6"
          }`}
        >
          <div className="relative overflow-hidden rounded-3xl border border-[var(--ovs-accent)]/35 bg-[var(--ovs-forest)] text-[#edf1e6] shadow-[0_24px_60px_-20px_rgba(6,12,8,0.62)] backdrop-blur-xl p-4 sm:p-4.5">
            {!prefersReducedMotion ? <BorderBeam durationSec={9} /> : null}

            <div className="relative z-10 flex items-start gap-3">
              <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl bg-[var(--ovs-soft)]/18 border border-[var(--ovs-soft)]/35 text-[var(--ovs-soft)]">
                {activeOffer.discountType === "custom_price" ? (
                  <Gift className="h-4 w-4" />
                ) : (
                  <Sparkles className="h-4 w-4" />
                )}
              </div>

              <div className="min-w-0 flex-1 space-y-1.5">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="inline-flex items-center rounded-full bg-[var(--ovs-soft)] px-2.5 py-0.5 text-[10.5px] font-semibold text-[#10150d] tabular-nums">
                    {formatOfferBadge(activeOffer)}
                  </span>
                  <span className="text-[11px] font-medium text-[#c4dc52]/90">
                    Special discount unlocked
                  </span>
                </div>

                <p className="text-[13.5px] font-semibold leading-snug text-[#edf1e6] truncate">
                  {activeOffer.title}
                </p>

                <div className="flex items-center justify-between gap-2 pt-1">
                  <span className="text-[11px] text-[#a5b09d] truncate">
                    {activeOffer.plans.length
                      ? `Plans: ${activeOffer.plans.map((p) => p.toUpperCase()).join(", ")}`
                      : "Limited-time offer"}
                    {activeOffer.expiresAt
                      ? ` · Ends ${new Date(activeOffer.expiresAt).toLocaleDateString()}`
                      : ""}
                  </span>

                  <Link
                    href={claimHref}
                    onClick={handleClaimClick}
                    className="shrink-0 inline-flex min-h-[36px] items-center gap-1 rounded-full bg-[var(--ovs-soft)] px-3.5 py-1.5 text-xs font-semibold text-[#10150d] hover:opacity-90 active:scale-95 transition-all"
                  >
                    <span>Claim</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setDismissedId(offerKey)}
                aria-label="Dismiss special offer"
                className="shrink-0 -mr-1 -mt-1 flex h-8 w-8 items-center justify-center rounded-full text-[#a5b09d] hover:text-[#edf1e6] hover:bg-white/10 transition-colors cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>
        </motion.aside>
      ) : null}
      </AnimatePresence>
    </>
  );
}
