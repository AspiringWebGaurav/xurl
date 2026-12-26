"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { motion, useMotionTemplate, useMotionValue, useReducedMotion } from "framer-motion";
import {
  ArrowLeft,
  ArrowRight,
  Clock,
  Link2,
  ShieldCheck,
  Sparkles,
  Tag,
  X,
  Zap,
} from "lucide-react";
import { toast } from "sonner";
import { BrandMark } from "@/components/ui/BrandMark";
import { BrandLoader, BrandLoaderScreen } from "@/components/ui/BrandLoader";
import { BorderBeam } from "@/components/ui/border-beam";
import { triggerPostPurchaseOnboarding } from "@/components/providers/PostPurchaseOnboarding";
import { useAuth } from "@/components/providers/AuthProvider";
import { fetchWithTimeout } from "@/lib/utils/fetchWithTimeout";
import {
  PLAN_CONFIGS,
  formatPlanTtl,
  isPaidPlan,
  resolvePlanType,
  type PlanConfig,
  type PlanType,
} from "@/lib/plans";
import {
  findBestOfferForPlan,
  useUserSpecialOffers,
} from "@/lib/offers/useUserSpecialOffers";
import { fireConfettiBurst } from "@/lib/utils/confetti";

interface RazorpaySuccessResponse {
  razorpay_payment_id: string;
  razorpay_order_id: string;
  razorpay_signature: string;
}

interface RazorpayInstance {
  open: () => void;
  on: (event: string, handler: (resp: { error?: { description?: string } }) => void) => void;
}

declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => RazorpayInstance;
  }
}

function loadRazorpayScript(): Promise<boolean> {
  if (typeof window === "undefined") return Promise.resolve(false);
  if (window.Razorpay) return Promise.resolve(true);
  return new Promise((resolve) => {
    const existing = document.querySelector<HTMLScriptElement>(
      'script[src="https://checkout.razorpay.com/v1/checkout.js"]'
    );
    if (existing) {
      existing.addEventListener("load", () => resolve(Boolean(window.Razorpay)), { once: true });
      existing.addEventListener("error", () => resolve(false), { once: true });
      return;
    }
    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.async = true;
    script.onload = () => resolve(Boolean(window.Razorpay));
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

function formatINR(value: number, decimals = 2): string {
  return `₹${value.toLocaleString("en-IN", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  })}`;
}

export function CheckoutGateway() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const prefersReducedMotion = useReducedMotion();
  const { user, loading: authLoading, getIdToken, signOut } = useAuth();
  const { offers, vipOffer, loading: offersLoading } = useUserSpecialOffers();

  const rawPlan = searchParams.get("plan") || "business";
  const initialPromo = (searchParams.get("promo") || "").trim().toUpperCase();
  const resolvedPlan: PlanType = React.useMemo(() => {
    const candidate = resolvePlanType(rawPlan);
    return isPaidPlan(candidate) ? candidate : "business";
  }, [rawPlan]);

  const [planMap, setPlanMap] = React.useState<Record<PlanType, PlanConfig>>(PLAN_CONFIGS);
  const [promoInput, setPromoInput] = React.useState(initialPromo);
  const [appliedPromo, setAppliedPromo] = React.useState<{
    code: string;
    discountType: string;
    discountValue: number;
  } | null>(null);
  const [promoBusy, setPromoBusy] = React.useState(false);
  const [promoError, setPromoError] = React.useState<string | null>(null);
  const [paying, setPaying] = React.useState(false);

  const mouseX = useMotionValue(-320);
  const mouseY = useMotionValue(-320);
  const leftSpotlight = useMotionTemplate`radial-gradient(500px circle at ${mouseX}px ${mouseY}px, rgba(196, 220, 82, 0.16), transparent 72%)`;

  // Redirect to login if signed out (preserving plan + promo)
  React.useEffect(() => {
    if (authLoading) return;
    if (!user) {
      const qs = new URLSearchParams({ plan: resolvedPlan });
      if (initialPromo) qs.set("promo", initialPromo);
      router.replace(`/login?next=${encodeURIComponent(`/checkout?${qs.toString()}`)}`);
    }
  }, [authLoading, user, router, resolvedPlan, initialPromo]);

  // Live backend plan prices (adapts automatically to admin price edits)
  React.useEffect(() => {
    let active = true;
    fetchWithTimeout("/api/config/public")
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (active && data?.computedPlans) {
          setPlanMap((prev) => ({ ...prev, ...data.computedPlans }));
        }
      })
      .catch(() => {
        // Fallback to PLAN_CONFIGS
      });
    return () => {
      active = false;
    };
  }, []);

  // Validate initial ?promo= query param automatically once user is ready
  const autoValidatedRef = React.useRef(false);
  React.useEffect(() => {
    if (!user || !initialPromo || autoValidatedRef.current) return;
    autoValidatedRef.current = true;
    (async () => {
      try {
        const res = await fetchWithTimeout("/api/promo-codes/validate", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ code: initialPromo, planId: resolvedPlan }),
        });
        const data = await res.json().catch(() => ({}));
        if (res.ok && data?.valid) {
          setAppliedPromo({
            code: initialPromo,
            discountType: String(data.discountType || ""),
            discountValue: Number(data.discountValue || 0),
          });
        }
      } catch {
        // Ignore auto-validate failures
      }
    })();
  }, [user, initialPromo, resolvedPlan]);

  // Resolve active offer & exact backend-matching dynamic pricing math
  const isVip = resolvedPlan === "vip";
  const planCfg = planMap[resolvedPlan] || PLAN_CONFIGS[resolvedPlan];
  const matchedOffer = React.useMemo(() => {
    if (isVip) return vipOffer ?? findBestOfferForPlan(offers, "vip");
    return findBestOfferForPlan(offers, resolvedPlan);
  }, [isVip, vipOffer, offers, resolvedPlan]);

  const isCustomPriceDeal = isVip || matchedOffer?.discountType === "custom_price";
  const displayTitle = isVip
    ? matchedOffer?.title || "Curated VIP Plan"
    : `${planCfg.label} Plan`;
  const linksLimit = isVip && matchedOffer?.customLinks
    ? matchedOffer.customLinks
    : planCfg.limit;
  const apiQuota = isVip && matchedOffer?.customApiQuota
    ? matchedOffer.customApiQuota
    : planCfg.apiQuotaTotal ?? 0;
  const validityLabel = isVip ? "Permanent" : formatPlanTtl(planCfg.ttlMs);

  const originalPriceINR = isCustomPriceDeal && matchedOffer?.discountValue !== undefined
    ? Number(matchedOffer.discountValue)
    : planCfg.priceINR;

  let afterOfferINR = originalPriceINR;
  if (matchedOffer && !isCustomPriceDeal) {
    if (matchedOffer.discountType === "percentage") {
      afterOfferINR = Math.max(0, originalPriceINR * (1 - matchedOffer.discountValue / 100));
    } else if (matchedOffer.discountType === "flat") {
      afterOfferINR = Math.max(0, originalPriceINR - matchedOffer.discountValue);
    }
  }

  let afterPromoINR = afterOfferINR;
  if (appliedPromo) {
    if (appliedPromo.discountType === "free_plan") {
      afterPromoINR = 0;
    } else if (appliedPromo.discountType === "percentage") {
      afterPromoINR = Math.max(0, afterOfferINR * (1 - appliedPromo.discountValue / 100));
    } else if (appliedPromo.discountType === "fixed") {
      afterPromoINR = Math.max(0, afterOfferINR - appliedPromo.discountValue);
    }
  }

  // Match Razorpay backend rounding (integer paise -> INR)
  const finalPaise = Math.max(0, Math.round(afterPromoINR * 100));
  const finalINR = finalPaise / 100;
  const discountINR = Math.max(0, originalPriceINR - finalINR);
  const subtotalExclGst = finalINR / 1.18;
  const gstAmount = finalINR - subtotalExclGst;

  const handleApplyPromo = async (e: React.FormEvent) => {
    e.preventDefault();
    const code = promoInput.trim().toUpperCase();
    if (!code) return;
    setPromoBusy(true);
    setPromoError(null);
    try {
      const res = await fetchWithTimeout("/api/promo-codes/validate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code, planId: resolvedPlan }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.valid) {
        setAppliedPromo(null);
        const msg = data?.message || "Invalid or expired promo code.";
        setPromoError(msg);
        toast.error(msg);
        return;
      }
      setAppliedPromo({
        code,
        discountType: String(data.discountType || ""),
        discountValue: Number(data.discountValue || 0),
      });
      setPromoError(null);
      toast.success(`Promo ${code} applied!`);
      fireConfettiBurst({ count: 42, durationMs: 1100 });
    } catch {
      setPromoError("Could not validate promo code right now.");
      toast.error("Could not validate promo code right now.");
    } finally {
      setPromoBusy(false);
    }
  };

  const handleRemovePromo = () => {
    setAppliedPromo(null);
    setPromoInput("");
    setPromoError(null);
  };

  const handleSwitchAccount = async () => {
    try {
      await signOut();
      const qs = new URLSearchParams({ plan: resolvedPlan });
      if (appliedPromo?.code) qs.set("promo", appliedPromo.code);
      router.replace(`/login?next=${encodeURIComponent(`/checkout?${qs.toString()}`)}`);
    } catch {
      toast.error("Could not switch account. Please try again.");
    }
  };

  const handlePay = async () => {
    if (!user) return;
    setPaying(true);
    try {
      const token = await getIdToken();
      if (!token) {
        toast.error("Session expired. Please sign in again.");
        return;
      }

      const res = await fetchWithTimeout("/api/payments/create-order", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          planId: resolvedPlan,
          promoCode: appliedPromo?.code || undefined,
        }),
      });
      const orderData = await res.json().catch(() => ({}));
      if (!res.ok || !orderData?.success) {
        toast.error(orderData?.message || "Failed to initialize checkout.");
        return;
      }

      // Free fulfillment / developer mode bypass
      if (orderData.freeFulfillment || orderData.developerMode || orderData.amount === 0) {
        toast.success(`${displayTitle} unlocked!`);
        fireConfettiBurst({ count: 64, durationMs: 1600 });
        triggerPostPurchaseOnboarding({
          planId: resolvedPlan,
          planLabel: displayTitle,
          linksLimit,
          apiQuota,
          analyticsRetentionDays: planCfg.analyticsRetentionDays,
          amountINR: 0,
          orderId: orderData.orderId,
          paymentId: orderData.orderId,
          source: orderData.developerMode ? "developer" : "promo",
        });
        window.dispatchEvent(new Event("userProfileUpdated"));
        router.push("/dashboard");
        return;
      }

      const razorpayKey = process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID;
      if (!razorpayKey) {
        toast.error("Payment gateway key is not configured in this environment.");
        return;
      }

      const loaded = await loadRazorpayScript();
      if (!loaded || !window.Razorpay) {
        toast.error("Could not load Razorpay checkout. Check your connection.");
        return;
      }

      const rzp = new window.Razorpay({
        key: razorpayKey,
        amount: orderData.amount,
        currency: orderData.currency || "INR",
        name: "XURL",
        description: `${displayTitle} (${validityLabel})`,
        order_id: orderData.orderId,
        prefill: {
          name: user.displayName || undefined,
          email: user.email || undefined,
        },
        theme: { color: "#3d6a12" },
        handler: async (resp: RazorpaySuccessResponse) => {
          try {
            const verifyRes = await fetchWithTimeout("/api/payments/verify", {
              method: "POST",
              headers: {
                "Content-Type": "application/json",
                Authorization: `Bearer ${token}`,
              },
              body: JSON.stringify({
                orderId: resp.razorpay_order_id || orderData.orderId,
                paymentId: resp.razorpay_payment_id,
                signature: resp.razorpay_signature,
              }),
            });
            const verifyData = await verifyRes.json().catch(() => ({}));
            if (!verifyRes.ok || !verifyData?.success) {
              toast.error(
                verifyData?.message ||
                  "Payment received, but verification failed. Contact support."
              );
              return;
            }
            toast.success(`${displayTitle} unlocked!`);
            fireConfettiBurst({ count: 64, durationMs: 1600 });
            triggerPostPurchaseOnboarding({
              planId: resolvedPlan,
              planLabel: displayTitle,
              linksLimit,
              apiQuota,
              analyticsRetentionDays: planCfg.analyticsRetentionDays,
              amountINR: Math.round((orderData.amount || 0) / 100),
              orderId: resp.razorpay_order_id || orderData.orderId,
              paymentId: resp.razorpay_payment_id,
              source: "razorpay",
            });
            window.dispatchEvent(new Event("userProfileUpdated"));
            router.push("/dashboard");
          } catch {
            toast.error("Verification error. Refresh your dashboard to confirm status.");
          }
        },
      });

      rzp.on("payment.failed", (resp) => {
        toast.error(resp?.error?.description || "Payment cancelled or failed.");
      });
      rzp.open();
    } catch {
      toast.error("Network error starting checkout. Please try again.");
    } finally {
      setPaying(false);
    }
  };

  if (authLoading || !user) {
    return <BrandLoaderScreen label="Preparing checkout…" />;
  }

  const userInitial = (user.displayName || user.email || "U").charAt(0).toUpperCase();
  const displayPriceButton =
    finalINR <= 0
      ? "Claim Plan Free (₹0)"
      : `Pay ${
          Number.isInteger(finalINR)
            ? `₹${finalINR.toLocaleString("en-IN")}`
            : formatINR(finalINR)
        } via Razorpay`;

  return (
    <div className="h-svh supports-[height:100dvh]:h-dvh w-full overflow-hidden flex flex-col lg:grid lg:grid-cols-12 bg-[var(--ovs-paper)] text-[var(--ovs-ink)]">
      {/* LEFT PANEL — Botanical Forest Perks Showcase (Desktop full half / Mobile compact top strip) */}
      <aside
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
        className="relative lg:col-span-6 shrink-0 bg-[var(--ovs-forest)] text-[#edf1e6] px-4 py-2.5 sm:px-8 sm:py-5 lg:px-12 lg:py-8 flex flex-col justify-between overflow-hidden"
      >
        <motion.div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-0"
          style={{ background: leftSpotlight }}
        />

        {/* Subtle botanical watermark */}
        <div
          aria-hidden="true"
          className="pointer-events-none hidden lg:block absolute -right-24 -bottom-24 z-0 text-[var(--ovs-soft)] opacity-[0.06]"
        >
          <BrandMark className="w-[460px] h-[460px]" />
        </div>

        {/* Top bar: Back + XURL */}
        <div className="relative z-10 flex items-center justify-between gap-3">
          <Link
            href="/#pricing"
            className="h-9 px-3 sm:px-3.5 rounded-full border border-white/15 bg-white/6 hover:bg-white/12 text-[12px] sm:text-[13px] font-medium inline-flex items-center gap-1.5 text-[#edf1e6] transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Back</span>
          </Link>
          <Link
            href="/"
            className="inline-flex items-center gap-2 font-semibold text-[15px] sm:text-[17px] tracking-tight text-white"
          >
            <BrandMark className="w-5 h-5 sm:w-6 sm:h-6 text-[var(--ovs-soft)]" />
            <span>XURL</span>
          </Link>
        </div>

        {/* Center content */}
        <div className="relative z-10 py-1.5 sm:py-2.5 lg:py-0 lg:my-auto space-y-1.5 sm:space-y-2.5 lg:space-y-6">
          <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full border border-[var(--ovs-soft)]/35 bg-[var(--ovs-soft)]/12 text-[var(--ovs-soft)] text-[10px] sm:text-[11px] font-semibold">
            <Sparkles className="w-3 h-3" aria-hidden="true" />
            <span>{isVip ? "Admin curated VIP plan" : "One-time 30-day plan"}</span>
          </div>

          <div className="space-y-0.5 lg:space-y-2.5">
            <h1 className="text-[19px] sm:text-[32px] lg:text-[46px] font-semibold tracking-[-0.03em] leading-[1.06] text-white truncate sm:whitespace-normal">
              {displayTitle}
            </h1>
            <p className="hidden sm:block text-[13px] lg:text-[15px] text-[#a5b09d] max-w-md leading-relaxed">
              Signed in as <span className="text-[#edf1e6] font-medium">{user.displayName || user.email}</span>. Unlock{" "}
              <span className="text-[#edf1e6]">{linksLimit.toLocaleString()} links</span> &{" "}
              <span className="text-[#edf1e6]">{apiQuota.toLocaleString()} API calls/mo</span>.
            </p>
          </div>

          {/* Mobile compact inline perks chips */}
          <div className="flex flex-wrap gap-1.5 lg:hidden text-[11px] text-[#dce3d2]">
            <span className="px-2 py-0.5 rounded-full bg-white/8 border border-white/12">
              {linksLimit.toLocaleString()} links
            </span>
            <span className="px-2 py-0.5 rounded-full bg-white/8 border border-white/12">
              {apiQuota.toLocaleString()} API/mo
            </span>
            <span className="px-2 py-0.5 rounded-full bg-white/8 border border-white/12 text-[var(--ovs-soft)]">
              {validityLabel}
            </span>
          </div>

          {/* Desktop 3 curated perk cards */}
          <div className="hidden lg:grid gap-3 max-w-lg pt-1">
            <div className="rounded-2xl border border-white/12 bg-white/5 px-4 py-3.5 flex items-center justify-between gap-4">
              <div className="flex items-center gap-3 min-w-0">
                <span className="w-9 h-9 rounded-xl bg-white/10 text-[var(--ovs-soft)] flex items-center justify-center shrink-0">
                  <Link2 className="w-4 h-4" aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <p className="text-[13.5px] font-semibold text-white">Massive link capacity</p>
                  <p className="text-[12px] text-[#a5b09d] truncate">
                    Create up to {linksLimit.toLocaleString()} short links
                  </p>
                </div>
              </div>
              <span className="text-[11.5px] font-semibold px-2.5 py-1 rounded-full bg-white/8 text-[var(--ovs-soft)] whitespace-nowrap shrink-0 tabular-nums">
                {linksLimit.toLocaleString()} links
              </span>
            </div>

            <div className="rounded-2xl border border-[var(--ovs-soft)]/30 bg-[var(--ovs-soft)]/8 px-4 py-3.5 flex items-center justify-between gap-4">
              <div className="flex items-center gap-3 min-w-0">
                <span className="w-9 h-9 rounded-xl bg-[var(--ovs-soft)]/20 text-[var(--ovs-soft)] flex items-center justify-center shrink-0">
                  <Zap className="w-4 h-4" aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <p className="text-[13.5px] font-semibold text-white">Dedicated API quota</p>
                  <p className="text-[12px] text-[#a5b09d] truncate">
                    High-speed developer REST API access
                  </p>
                </div>
              </div>
              <span className="text-[11.5px] font-semibold px-2.5 py-1 rounded-full bg-[var(--ovs-soft)]/18 text-[var(--ovs-soft)] whitespace-nowrap shrink-0 tabular-nums">
                {apiQuota.toLocaleString()}/mo
              </span>
            </div>

            <div className="rounded-2xl border border-white/12 bg-white/5 px-4 py-3.5 flex items-center justify-between gap-4">
              <div className="flex items-center gap-3 min-w-0">
                <span className="w-9 h-9 rounded-xl bg-white/10 text-emerald-300 flex items-center justify-center shrink-0">
                  <Clock className="w-4 h-4" aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <p className="text-[13.5px] font-semibold text-white">Extended validity</p>
                  <p className="text-[12px] text-[#a5b09d] truncate">
                    Reliable edge redirects with zero auto-renewal
                  </p>
                </div>
              </div>
              <span className="text-[11.5px] font-semibold px-2.5 py-1 rounded-full bg-emerald-400/15 text-emerald-300 whitespace-nowrap shrink-0">
                {validityLabel}
              </span>
            </div>
          </div>
        </div>

        {/* Desktop quiet trust footer */}
        <div className="relative z-10 hidden lg:flex items-center gap-2 text-[12px] text-[#a5b09d]">
          <ShieldCheck className="w-4 h-4 text-[var(--ovs-soft)]" aria-hidden="true" />
          <span>Secured by Razorpay · Instant plan activation · Zero hidden fees</span>
        </div>
      </aside>

      {/* RIGHT PANEL — Dynamic One-View Checkout Form */}
      <main className="relative lg:col-span-6 flex-1 min-h-0 flex items-center justify-center px-3.5 py-2 sm:px-8 sm:py-6 lg:px-10 overflow-y-auto no-scrollbar">
        <motion.div
          initial={prefersReducedMotion ? false : { opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.38, ease: [0.22, 1, 0.36, 1] }}
          className="relative w-full max-w-[440px] space-y-2 sm:space-y-4"
        >
          {/* Heading */}
          <div className="space-y-0.5">
            <h2 className="text-[19px] sm:text-[26px] font-semibold tracking-tight text-[var(--ovs-ink)] leading-tight">
              {isVip ? "Curated Checkout" : "Checkout"}
            </h2>
            <p className="text-[11.5px] sm:text-[13px] text-[var(--ovs-ink2)]">
              Review your perks, apply a promo code, and activate instantly.
            </p>
          </div>

          {/* Connected Account Strip */}
          <div className="rounded-2xl border border-[var(--ovs-line)] bg-[var(--ovs-card)] px-3.5 py-2 sm:py-2.5 flex items-center justify-between gap-2.5">
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="w-8 h-8 rounded-full bg-[var(--ovs-forest)] text-[var(--ovs-soft)] text-[12px] font-semibold flex items-center justify-center shrink-0">
                {userInitial}
              </span>
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <p className="text-[12.5px] font-semibold text-[var(--ovs-ink)] truncate">
                    {user.displayName || "Account"}
                  </p>
                  <span className="hidden sm:inline-flex px-1.5 py-0.5 rounded-full bg-[var(--ovs-accent)]/12 text-[var(--ovs-accent)] text-[10px] font-semibold">
                    Connected
                  </span>
                </div>
                <p className="text-[11px] text-[var(--ovs-ink2)] truncate">{user.email}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => void handleSwitchAccount()}
              className="py-2 px-2 -mr-2 text-[12px] font-medium text-[var(--ovs-accent)] hover:underline cursor-pointer shrink-0"
            >
              Switch
            </button>
          </div>

          {/* Plan Summary Card */}
          <div className="relative rounded-2xl border border-[var(--ovs-line)] bg-[var(--ovs-card)] px-3.5 py-2 sm:py-3 overflow-hidden">
            <BorderBeam durationSec={14} />
            <div className="relative z-10 flex items-center justify-between gap-3">
              <div className="min-w-0 space-y-0.5">
                <p className="text-[10px] font-semibold uppercase tracking-[0.06em] text-[var(--ovs-ink2)]">
                  {isVip ? "Admin curated VIP plan" : "Selected plan"}
                </p>
                <p className="text-[14px] sm:text-[15px] font-semibold text-[var(--ovs-ink)] truncate">
                  {displayTitle}
                </p>
                <p className="text-[11px] text-[var(--ovs-ink2)] truncate">
                  {linksLimit.toLocaleString()} links · {apiQuota.toLocaleString()} API/mo
                </p>
              </div>
              <div className="text-right shrink-0">
                {offersLoading ? (
                  <BrandLoader size="xs" decorative className="text-[var(--ovs-accent)]" />
                ) : (
                  <p className="text-[20px] sm:text-[22px] font-semibold tabular-nums text-[var(--ovs-ink)]">
                    {Number.isInteger(originalPriceINR)
                      ? `₹${originalPriceINR.toLocaleString("en-IN")}`
                      : formatINR(originalPriceINR)}
                  </p>
                )}
              </div>
            </div>
          </div>

          {/* Applied Admin Offer Strip */}
          {matchedOffer ? (
            <div className="rounded-2xl border border-[var(--ovs-accent)]/30 bg-[var(--ovs-accent)]/8 px-3.5 py-1.5 sm:py-2.5 flex items-center justify-between gap-2.5">
              <div className="flex items-center gap-2 min-w-0">
                <Sparkles className="w-3.5 h-3.5 text-[var(--ovs-accent)] shrink-0" aria-hidden="true" />
                <div className="min-w-0">
                  <p className="text-[12px] font-semibold text-[var(--ovs-ink)] truncate">
                    Admin granted offer applied
                  </p>
                  <p className="text-[11px] text-[var(--ovs-ink2)] truncate">
                    {matchedOffer.title}
                  </p>
                </div>
              </div>
              <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-[var(--ovs-accent)]/15 text-[var(--ovs-accent)] whitespace-nowrap shrink-0 tabular-nums">
                {matchedOffer.discountType === "custom_price"
                  ? `₹${matchedOffer.discountValue.toLocaleString("en-IN")}`
                  : matchedOffer.discountType === "percentage"
                    ? `${matchedOffer.discountValue}% off`
                    : `₹${matchedOffer.discountValue} off`}
              </span>
            </div>
          ) : null}

          {/* Promo Code Input */}
          <form onSubmit={handleApplyPromo} className="space-y-1">
            <div className="flex items-center gap-1.5 text-[11.5px] font-medium text-[var(--ovs-ink)]">
              <Tag className="w-3 h-3 text-[var(--ovs-accent)]" aria-hidden="true" />
              <label htmlFor="checkout-promo-code">Promo code</label>
            </div>
            <div className="flex items-center gap-2">
              <input
                id="checkout-promo-code"
                type="text"
                value={promoInput}
                onChange={(e) => setPromoInput(e.target.value.toUpperCase())}
                placeholder="Enter code"
                className="flex-1 min-w-0 h-11 sm:h-10 px-3 rounded-xl border border-[var(--ovs-line)] bg-[var(--ovs-card)] text-base sm:text-[13px] font-mono uppercase text-[var(--ovs-ink)] placeholder:text-[var(--ovs-ink2)]/70 outline-none focus-visible:border-[var(--ovs-accent)] focus-visible:ring-2 focus-visible:ring-[var(--ovs-accent)]/20"
              />
              {appliedPromo ? (
                <button
                  type="button"
                  onClick={handleRemovePromo}
                  aria-label="Remove promo code"
                  className="h-11 sm:h-10 px-3 rounded-xl border border-[var(--ovs-line)] bg-[var(--ovs-card)] text-[12px] font-medium text-[var(--ovs-ink2)] hover:text-[var(--ovs-ink)] inline-flex items-center gap-1 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Clear</span>
                </button>
              ) : (
                <button
                  type="submit"
                  disabled={promoBusy || !promoInput.trim()}
                  className="h-11 sm:h-10 px-4 rounded-xl bg-[var(--ovs-ink)] text-[var(--ovs-paper)] text-[12.5px] font-semibold cursor-pointer disabled:opacity-45 inline-flex items-center gap-1.5 shrink-0"
                >
                  {promoBusy ? <BrandLoader size="xs" decorative /> : null}
                  <span>Apply</span>
                </button>
              )}
            </div>
            {promoError ? (
              <p className="text-[11px] text-red-600 dark:text-red-400">{promoError}</p>
            ) : appliedPromo ? (
              <p className="text-[11px] text-[var(--ovs-accent)] font-medium">
                Promo {appliedPromo.code} applied.
              </p>
            ) : null}
          </form>

          {/* Dynamic Price Breakdown (inclusive 18% GST) */}
          <div className="space-y-1 sm:space-y-1.5 pt-1.5 sm:pt-2 border-t border-[var(--ovs-line)] text-[12px] sm:text-[13px] tabular-nums">
            <div className="flex justify-between text-[var(--ovs-ink2)]">
              <span>Original price</span>
              <span>{formatINR(originalPriceINR)}</span>
            </div>
            {discountINR > 0 ? (
              <div className="flex justify-between text-[var(--ovs-accent)] font-medium">
                <span>Discount</span>
                <span>− {formatINR(discountINR)}</span>
              </div>
            ) : null}
            <div className="flex justify-between text-[var(--ovs-ink2)]">
              <span>Subtotal (excl. GST)</span>
              <span>{formatINR(subtotalExclGst)}</span>
            </div>
            <div className="flex justify-between text-[var(--ovs-ink2)]">
              <span>GST (18%)</span>
              <span>+ {formatINR(gstAmount)}</span>
            </div>
            <div className="flex justify-between items-baseline pt-2 border-t border-[var(--ovs-line)] text-[15px] sm:text-[16px] font-semibold text-[var(--ovs-ink)]">
              <span>Final price</span>
              <span>{formatINR(finalINR)}</span>
            </div>
          </div>

          {/* Primary Payment CTA */}
          <button
            type="button"
            onClick={() => void handlePay()}
            disabled={paying}
            className="group w-full h-11 sm:h-12 px-5 rounded-full bg-[var(--ovs-ink)] text-[var(--ovs-paper)] text-[13.5px] sm:text-[14px] font-semibold inline-flex items-center justify-center gap-2 hover:opacity-90 transition-opacity cursor-pointer disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ovs-accent)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--ovs-paper)]"
          >
            {paying ? (
              <>
                <BrandLoader size="xs" decorative />
                <span>Initializing payment…</span>
              </>
            ) : (
              <>
                <span>{displayPriceButton}</span>
                <ArrowRight
                  className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-0.5"
                  aria-hidden="true"
                />
              </>
            )}
          </button>

          <p className="lg:hidden text-center text-[10.5px] text-[var(--ovs-ink2)] flex items-center justify-center gap-1">
            <ShieldCheck className="w-3 h-3 text-[var(--ovs-accent)]" aria-hidden="true" />
            <span>Secured by Razorpay · Instant activation</span>
          </p>
        </motion.div>
      </main>
    </div>
  );
}
