"use client";

import * as React from "react";
import Link from "next/link";
import {
  motion,
  useMotionTemplate,
  useMotionValue,
  useReducedMotion,
} from "framer-motion";
import { ArrowRight, Check, Star, Tag } from "lucide-react";
import { BrandLoader } from "@/components/ui/BrandLoader";
import { BorderBeam } from "@/components/ui/border-beam";
import { fireConfettiBurst } from "@/lib/utils/confetti";
import { toast } from "sonner";
import {
  PLAN_CONFIGS,
  formatPlanTtl,
  type PlanConfig,
  type PlanType,
} from "@/lib/plans";
import { useAuth } from "@/components/providers/AuthProvider";
import { fetchWithTimeout } from "@/lib/utils/fetchWithTimeout";
import {
  findBestOfferForPlan,
  useUserSpecialOffers,
} from "@/lib/offers/useUserSpecialOffers";
import { VipOfferBanner } from "@/components/offers/VipOfferBanner";
import { CustomPricingSection } from "@/components/pricing/CustomPricingSection";
import { MobilePricingCarousel } from "./mobile-pricing-carousel";

function formatDisplayPrice(value: number, currency: "INR" | "USD"): string {
  if (value <= 0) return currency === "USD" ? "$0" : "₹0";
  return currency === "USD"
    ? `$${value.toLocaleString("en-US")}`
    : `₹${value.toLocaleString("en-IN")}`;
}

export interface PricingPlanItem {
  key: string;
  name: string;
  price: number;
  originalPrice?: number;
  discountBadge?: string;
  isSpecialOffer?: boolean;
  periodLabel: string;
  billingNote: string;
  features: string[];
  description: string;
  buttonText: string;
  href: string;
  isPopular?: boolean;
  badge?: string;
  onSelect?: () => void;
  busy?: boolean;
}

export interface PricingProps {
  plans: PricingPlanItem[];
  currency: "INR" | "USD";
  onCurrencyChange?: (c: "INR" | "USD") => void;
  title?: string;
  description?: string;
  kicker?: string;
  headerSlot?: React.ReactNode;
  highlightedPlanKey?: string | null;
  arrivalPulse?: boolean;
}

function AnimatedPrice({
  value,
  currency,
  reduced,
}: {
  value: number;
  currency: "INR" | "USD";
  reduced: boolean | null;
}) {
  const [display, setDisplay] = React.useState(value);
  const prevRef = React.useRef(value);

  React.useEffect(() => {
    const from = prevRef.current;
    prevRef.current = value;
    if (reduced || from === value) {
      setDisplay(value);
      return;
    }
    const start = performance.now();
    const duration = 420;
    let raf = 0;

    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      setDisplay(from + (value - from) * eased);
      if (t < 1) {
        raf = requestAnimationFrame(tick);
      } else {
        setDisplay(value);
      }
    };

    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value, reduced]);

  if (value <= 0) return <>Free</>;
  if (currency === "USD") {
    const formatted =
      Math.abs(display - Math.round(display)) < 0.01
        ? Math.round(display).toString()
        : display.toFixed(2);
    return <>${formatted}</>;
  }
  return <>₹{Math.round(display).toLocaleString("en-IN")}</>;
}

function buildPlanFeatures(cfg: PlanConfig): string[] {
  const features = [
    `${cfg.limit.toLocaleString()} active short links`,
    formatPlanTtl(cfg.ttlMs),
    `${(cfg.apiQuotaTotal ?? 0).toLocaleString()} developer API requests`,
    `${cfg.analyticsRetentionDays ?? 7}-day analytics retention`,
  ];
  if (cfg.hasUtmAnalytics) features.push("UTM campaign tracking");
  if (cfg.hasBotDetection) features.push("Bot vs human traffic filtering");
  if (cfg.hasCsvExport) features.push("CSV analytics export");
  return features;
}

function buildPlanDescription(key: PlanType): string {
  switch (key) {
    case "free":
      return "Try XURL permanently with custom aliases and sandbox API access.";
    case "starter":
      return "Built for solo creators and side projects needing clean branded links.";
    case "pro":
      return "Ideal for growing campaigns with 90-day analytics and CSV exports.";
    case "business":
      return "For teams running active launches with UTM tracking and bot detection.";
    case "enterprise":
      return "High-volume redirects, full-year retention, and generous API quota.";
    case "bigenterprise":
      return "Maximum scale for agencies and platforms shipping millions of clicks.";
    default:
      return "Simple, transparent one-time plan. Zero auto-renewal.";
  }
}

interface DesktopPricingCardProps {
  plan: PricingPlanItem;
  index: number;
  currency: "INR" | "USD";
  isRowOneCenter: boolean;
  isTargeted: boolean;
  arrivalPulse: boolean;
  prefersReducedMotion: boolean | null;
}

function DesktopPricingCard({
  plan,
  index,
  currency,
  isRowOneCenter,
  isTargeted,
  arrivalPulse,
  prefersReducedMotion,
}: DesktopPricingCardProps) {
  const isLeft = index === 0;
  const isRight = index === 2;
  const isCenter = index === 1;
  const featured = Boolean(plan.isPopular);
  const warmHighlight = isRowOneCenter && !featured;

  const mouseX = useMotionValue(-300);
  const mouseY = useMotionValue(-300);
  const spotlightBg = useMotionTemplate`radial-gradient(360px circle at ${mouseX}px ${mouseY}px, ${
    featured
      ? "rgba(196, 220, 82, 0.16)"
      : "rgba(111, 154, 42, 0.11)"
  }, transparent 72%)`;

  const handleMouseMove = React.useCallback(
    (event: React.MouseEvent<HTMLElement>) => {
      if (prefersReducedMotion) return;
      const rect = event.currentTarget.getBoundingClientRect();
      mouseX.set(event.clientX - rect.left);
      mouseY.set(event.clientY - rect.top);
    },
    [mouseX, mouseY, prefersReducedMotion]
  );

  const handleMouseLeave = React.useCallback(() => {
    mouseX.set(-300);
    mouseY.set(-300);
  }, [mouseX, mouseY]);

  return (
    <motion.article
      data-plan-key={plan.key}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      initial={prefersReducedMotion ? false : { y: 28, opacity: 0, scale: 0.96 }}
      whileInView={
        prefersReducedMotion
          ? { opacity: 1 }
          : {
              y: isCenter ? -12 : 0,
              opacity: 1,
              x: isLeft ? 6 : isRight ? -6 : 0,
              scale: isCenter ? 1.02 : 0.975,
              rotateY: isLeft ? 2 : isRight ? -2 : 0,
            }
      }
      whileHover={
        prefersReducedMotion
          ? undefined
          : {
              y: isCenter ? -18 : -8,
              scale: isCenter ? 1.035 : 1.0,
              rotateY: 0,
            }
      }
      viewport={{ once: true, amount: "some" }}
      transition={{
        type: "spring",
        stiffness: 180,
        damping: 24,
        delay: prefersReducedMotion ? 0 : index * 0.07,
      }}
      className={`group/card relative flex flex-col min-w-0 rounded-3xl p-6 xl:p-7 border overflow-hidden transition-[box-shadow,border-color,background-color] duration-500 ${
        isLeft
          ? "origin-right z-0"
          : isRight
            ? "origin-left z-0"
            : "z-10"
      } ${
        featured
          ? "bg-[var(--ovs-forest)] text-[#edf1e6] border-[var(--ovs-soft)]/50 shadow-[0_30px_80px_-28px_rgba(10,20,8,0.62)] ring-1 ring-[var(--ovs-soft)]/30"
          : warmHighlight
            ? "bg-gradient-to-b from-[var(--ovs-card)] via-[var(--ovs-card)] to-[#eef3e3]/85 dark:to-[#17231a] text-[var(--ovs-ink)] border-[var(--ovs-accent)]/30 shadow-[0_22px_58px_-26px_rgba(61,106,18,0.28)] hover:shadow-[0_28px_66px_-24px_rgba(61,106,18,0.36)]"
            : "bg-[var(--ovs-card)] text-[var(--ovs-ink)] border-[var(--ovs-line)] shadow-[0_14px_40px_-24px_rgba(16,21,13,0.18)] hover:border-[var(--ovs-accent)]/25 hover:shadow-[0_24px_54px_-24px_rgba(61,106,18,0.22)]"
      } ${
        isTargeted || (arrivalPulse && (featured || warmHighlight) && !isTargeted)
          ? "ring-2 ring-[var(--ovs-accent)]/70 shadow-[0_0_0_4px_rgba(196,220,82,0.18),0_28px_70px_-24px_rgba(10,20,8,0.38)]"
          : ""
      }`}
    >
      {/* Pointer-tracking warm radial spotlight */}
      {!prefersReducedMotion ? (
        <motion.div
          aria-hidden="true"
          style={{ background: spotlightBg }}
          className="pointer-events-none absolute inset-0 rounded-[inherit] opacity-0 transition-opacity duration-300 group-hover/card:opacity-100"
        />
      ) : null}

      {/* Subtle animated border beam on featured & first-row center card */}
      {featured || warmHighlight ? (
        <BorderBeam durationSec={featured ? 9 : 13} />
      ) : null}

      {featured ? (
        <div className="relative z-10 absolute top-0 right-0 bg-[var(--ovs-soft)] text-[#10150d] px-3 py-1 rounded-bl-2xl rounded-tr-3xl inline-flex items-center gap-1 text-[11px] font-semibold">
          <Star className="w-3 h-3 fill-current" />
          <span>Popular</span>
        </div>
      ) : null}

      <div className="relative z-10 flex-1 flex flex-col text-center">
        <p
          className={`text-sm font-semibold tracking-wide uppercase ${
            featured
              ? "text-[#c4dc52]"
              : warmHighlight
                ? "text-[var(--ovs-accent)]"
                : "text-[var(--ovs-ink2)]"
          }`}
        >
          {plan.name}
        </p>

        {plan.discountBadge ? (
          <div className="mt-2.5 flex justify-center">
            <span
              className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-semibold tabular-nums ${
                featured
                  ? "bg-[var(--ovs-soft)] text-[#10150d]"
                  : "bg-[var(--ovs-accent)]/12 text-[var(--ovs-accent)] border border-[var(--ovs-accent)]/30"
              }`}
            >
              {plan.discountBadge}
            </span>
          </div>
        ) : null}

        <div className="mt-5 flex items-baseline justify-center flex-wrap gap-x-2 gap-y-0.5">
          {plan.originalPrice && plan.originalPrice > plan.price ? (
            <span
              className={`text-base font-medium line-through tabular-nums opacity-65 ${
                featured ? "text-[#a5b09d]" : "text-[var(--ovs-ink2)]"
              }`}
            >
              {formatDisplayPrice(plan.originalPrice, currency)}
            </span>
          ) : null}
          <span className="text-4xl xl:text-5xl font-semibold tracking-tight tabular-nums">
            <AnimatedPrice
              value={plan.price}
              currency={currency}
              reduced={prefersReducedMotion}
            />
          </span>
          {plan.price > 0 ? (
            <span
              className={`text-sm font-medium whitespace-nowrap ${
                featured ? "text-[#a5b09d]" : "text-[var(--ovs-ink2)]"
              }`}
            >
              / {plan.periodLabel}
            </span>
          ) : null}
        </div>

        <p
          className={`mt-1.5 text-xs ${
            featured ? "text-[#a5b09d]" : "text-[var(--ovs-ink2)]"
          }`}
        >
          {plan.billingNote}
        </p>

        <ul className="mt-6 space-y-2.5 text-left text-[13.5px] flex-1">
          {plan.features.map((feature) => (
            <li key={feature} className="flex items-start gap-2.5">
              <Check
                className={`w-4 h-4 mt-0.5 shrink-0 ${
                  featured ? "text-[#c4dc52]" : "text-[var(--ovs-accent)]"
                }`}
              />
              <span
                className={
                  featured ? "text-[#edf1e6]/90" : "text-[var(--ovs-ink)]"
                }
              >
                {feature}
              </span>
            </li>
          ))}
        </ul>

        <hr
          className={`w-full my-5 border-0 border-t ${
            featured ? "border-white/15" : "border-[var(--ovs-line)]"
          }`}
        />

        {plan.onSelect ? (
          <button
            type="button"
            onClick={plan.onSelect}
            disabled={plan.busy}
            className={`group w-full h-11 rounded-full text-sm font-semibold inline-flex items-center justify-center gap-2 transition-all cursor-pointer disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ovs-accent)] ${
              featured
                ? "bg-[var(--ovs-soft)] text-[#10150d] hover:opacity-92 shadow-[0_10px_28px_-10px_rgba(196,220,82,0.5)]"
                : warmHighlight
                  ? "bg-[var(--ovs-ink)] text-[var(--ovs-paper)] hover:opacity-92 shadow-[0_10px_24px_-12px_rgba(16,21,13,0.45)]"
                  : "bg-[var(--ovs-ink)] text-[var(--ovs-paper)] hover:opacity-90"
            }`}
          >
            {plan.busy ? <BrandLoader size="xs" decorative /> : null}
            <span>{plan.busy ? "Processing…" : plan.buttonText}</span>
            {!plan.busy ? (
              <ArrowRight className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-0.5" />
            ) : null}
          </button>
        ) : (
          <Link
            href={plan.href}
            className={`group w-full h-11 rounded-full text-sm font-semibold inline-flex items-center justify-center gap-2 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ovs-accent)] ${
              featured
                ? "bg-[var(--ovs-soft)] text-[#10150d] hover:opacity-92"
                : "bg-[var(--ovs-ink)] text-[var(--ovs-paper)] hover:opacity-90"
            }`}
          >
            <span>{plan.buttonText}</span>
            <ArrowRight className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-0.5" />
          </Link>
        )}

        <p
          className={`mt-4 text-xs leading-relaxed ${
            featured ? "text-[#a5b09d]" : "text-[var(--ovs-ink2)]"
          }`}
        >
          {plan.description}
        </p>
      </div>
    </motion.article>
  );
}

export function Pricing({
  plans,
  currency,
  onCurrencyChange,
  title = "Simple, one-time pricing",
  description = "Pay once for 30 days of upgraded limits. No subscriptions, no annual lock-in, no auto-renewal.",
  kicker = "Pricing",
  headerSlot,
  highlightedPlanKey = null,
  arrivalPulse = false,
}: PricingProps) {
  const prefersReducedMotion = useReducedMotion();
  const [isDesktop, setIsDesktop] = React.useState(false);
  const [isMobile, setIsMobile] = React.useState(false);

  React.useEffect(() => {
    const mqDesktop = window.matchMedia("(min-width: 1024px)");
    const mqMobile = window.matchMedia("(max-width: 767px)");
    const sync = () => {
      setIsDesktop(mqDesktop.matches);
      setIsMobile(mqMobile.matches);
    };
    sync();
    mqDesktop.addEventListener("change", sync);
    mqMobile.addEventListener("change", sync);
    return () => {
      mqDesktop.removeEventListener("change", sync);
      mqMobile.removeEventListener("change", sync);
    };
  }, []);

  // Split into balanced 3-card rows for the desktop Codehagen angled depth layout
  const rows: PricingPlanItem[][] = [];
  for (let i = 0; i < plans.length; i += 3) {
    rows.push(plans.slice(i, i + 3));
  }

  return (
    <div className="relative w-full max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 overflow-x-clip">
      {/* Subtle warm botanical aura behind header & first row */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-12 left-1/2 -translate-x-1/2 w-[min(92vw,760px)] h-72 rounded-full opacity-55 dark:opacity-35 blur-3xl"
        style={{
          background:
            "radial-gradient(ellipse at center, rgba(196, 220, 82, 0.28) 0%, rgba(111, 154, 42, 0.1) 46%, transparent 74%)",
        }}
      />

      {/* Header */}
      <motion.div
        data-pricing-anchor=""
        initial={prefersReducedMotion ? false : { opacity: 0, y: 18 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, amount: "some" }}
        transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
        className="relative z-10 text-center max-w-2xl mx-auto space-y-2 mb-5 sm:mb-7"
      >
        {kicker ? (
          <p className="inline-flex items-center gap-2 text-[11px] sm:text-xs font-medium tracking-[0.08em] uppercase text-[var(--ovs-accent)]">
            <span>( 05 )</span>
            <span>{kicker}</span>
          </p>
        ) : null}
        <h2 className="text-[28px] sm:text-4xl lg:text-5xl font-semibold tracking-tight text-[var(--ovs-ink)] leading-[1.1]">
          {title}
        </h2>
        <p className="text-[14px] sm:text-[15.5px] lg:text-[16.5px] leading-relaxed text-[var(--ovs-ink2)]">
          {description}
        </p>
      </motion.div>

      {/* Controls: Currency Switcher + Optional Promo Bar (NO annual/recurring toggle) */}
      <motion.div
        initial={prefersReducedMotion ? false : { opacity: 0, y: 14 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, amount: "some" }}
        transition={{ duration: 0.42, delay: prefersReducedMotion ? 0 : 0.06, ease: [0.16, 1, 0.3, 1] }}
        className="relative z-10 flex flex-col sm:flex-row items-center justify-center gap-3 mb-6 sm:mb-9 w-full"
      >
        {onCurrencyChange ? (
          <div
            role="group"
            aria-label="Currency"
            className="relative inline-flex w-full max-w-[232px] sm:w-auto p-1 rounded-full border border-[var(--ovs-line)] bg-[var(--ovs-card)]/90 backdrop-blur-sm shadow-xs"
          >
            {(["INR", "USD"] as const).map((c) => {
              const active = currency === c;
              return (
                <button
                  key={c}
                  type="button"
                  onClick={() => onCurrencyChange(c)}
                  aria-pressed={active}
                  className={`relative flex-1 sm:flex-none h-9 sm:h-8 px-4 rounded-full text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                    active
                      ? "text-[var(--ovs-paper)]"
                      : "text-[var(--ovs-ink2)] hover:text-[var(--ovs-ink)]"
                  }`}
                >
                  {active ? (
                    <motion.span
                      layoutId="xurl-currency-pill"
                      transition={
                        prefersReducedMotion
                          ? { duration: 0 }
                          : { type: "spring", stiffness: 420, damping: 32 }
                      }
                      className="absolute inset-0 rounded-full bg-[var(--ovs-ink)]"
                    />
                  ) : null}
                  <span className="relative z-10">
                    {c === "INR" ? "INR (₹)" : "USD ($)"}
                  </span>
                </button>
              );
            })}
          </div>
        ) : null}
        {headerSlot}
      </motion.div>

      {/* Responsive: GSAP horizontal carousel on mobile (<768px), 2-col grid on tablet (768–1023px), 3-col angled arch on desktop (>=1024px) */}
      {isDesktop ? (
        <div className="relative z-10 space-y-10" style={{ perspective: "1200px" }}>
          {rows.map((row, rowIdx) => (
            <div
              key={rowIdx}
              className={`grid gap-4 lg:gap-5 items-stretch ${
                row.length === 1
                  ? "grid-cols-1 max-w-md mx-auto w-full"
                  : row.length === 2
                    ? "grid-cols-2 max-w-4xl mx-auto w-full"
                    : "grid-cols-3"
              }`}
            >
              {row.map((plan, index) => (
                <DesktopPricingCard
                  key={plan.key}
                  plan={plan}
                  index={index}
                  currency={currency}
                  isRowOneCenter={rowIdx === 0 && row.length === 3 && index === 1}
                  isTargeted={Boolean(highlightedPlanKey && plan.key === highlightedPlanKey)}
                  arrivalPulse={arrivalPulse}
                  prefersReducedMotion={prefersReducedMotion}
                />
              ))}
            </div>
          ))}
        </div>
      ) : isMobile ? (
        <MobilePricingCarousel
          plans={plans}
          currency={currency}
          prefersReducedMotion={prefersReducedMotion}
          renderPrice={(value, c, reduced) => (
            <AnimatedPrice value={value} currency={c} reduced={reduced} />
          )}
        />
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-5 items-stretch">
          {plans.map((plan, index) => {
            const featured = Boolean(plan.isPopular);
            const isOrphanLast = plans.length % 2 === 1 && index === plans.length - 1;
            return (
              <motion.article
                key={plan.key}
                initial={prefersReducedMotion ? false : { y: 20, opacity: 0 }}
                whileInView={{ y: 0, opacity: 1 }}
                viewport={{ once: true, amount: 0.1 }}
                transition={{
                  duration: 0.4,
                  delay: prefersReducedMotion ? 0 : Math.min(index * 0.04, 0.2),
                  ease: [0.22, 1, 0.36, 1],
                }}
                className={`relative flex flex-col min-w-0 rounded-3xl p-5 sm:p-6 border ${
                  isOrphanLast ? "sm:col-span-2 sm:max-w-md sm:mx-auto sm:w-full" : ""
                } ${
                  featured
                    ? "bg-[var(--ovs-forest)] text-[#edf1e6] border-[var(--ovs-soft)]/50 shadow-[0_20px_50px_-24px_rgba(10,20,8,0.52)] ring-1 ring-[var(--ovs-soft)]/30"
                    : "bg-[var(--ovs-card)] text-[var(--ovs-ink)] border-[var(--ovs-line)] shadow-[0_10px_28px_-20px_rgba(16,21,13,0.2)]"
                }`}
              >
                {featured ? (
                  <div className="absolute top-0 right-0 bg-[var(--ovs-soft)] text-[#10150d] px-3 py-1 rounded-bl-2xl rounded-tr-3xl inline-flex items-center gap-1 text-[11px] font-semibold">
                    <Star className="w-3 h-3 fill-current" />
                    <span>Popular</span>
                  </div>
                ) : null}

                <div className="flex-1 flex flex-col text-center">
                  <p
                    className={`text-xs sm:text-sm font-semibold tracking-wide uppercase ${
                      featured ? "text-[#c4dc52]" : "text-[var(--ovs-ink2)]"
                    }`}
                  >
                    {plan.name}
                  </p>

                  {plan.discountBadge ? (
                    <div className="mt-2 flex justify-center">
                      <span
                        className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[10.5px] font-semibold tabular-nums ${
                          featured
                            ? "bg-[var(--ovs-soft)] text-[#10150d]"
                            : "bg-[var(--ovs-accent)]/12 text-[var(--ovs-accent)] border border-[var(--ovs-accent)]/30"
                        }`}
                      >
                        {plan.discountBadge}
                      </span>
                    </div>
                  ) : null}

                  <div className="mt-4 flex items-baseline justify-center flex-wrap gap-x-1.5 gap-y-0.5">
                    {plan.originalPrice && plan.originalPrice > plan.price ? (
                      <span
                        className={`text-sm sm:text-base font-medium line-through tabular-nums opacity-65 ${
                          featured ? "text-[#a5b09d]" : "text-[var(--ovs-ink2)]"
                        }`}
                      >
                        {formatDisplayPrice(plan.originalPrice, currency)}
                      </span>
                    ) : null}
                    <span className="text-3xl sm:text-4xl font-semibold tracking-tight tabular-nums">
                      <AnimatedPrice
                        value={plan.price}
                        currency={currency}
                        reduced={prefersReducedMotion}
                      />
                    </span>
                    {plan.price > 0 ? (
                      <span
                        className={`text-xs sm:text-sm font-medium whitespace-nowrap ${
                          featured ? "text-[#a5b09d]" : "text-[var(--ovs-ink2)]"
                        }`}
                      >
                        / {plan.periodLabel}
                      </span>
                    ) : null}
                  </div>

                  <p
                    className={`mt-1 text-[11.5px] sm:text-xs ${
                      featured ? "text-[#a5b09d]" : "text-[var(--ovs-ink2)]"
                    }`}
                  >
                    {plan.billingNote}
                  </p>

                  <ul className="mt-5 space-y-2 text-left text-[13px] sm:text-[13.5px] flex-1">
                    {plan.features.map((feature) => (
                      <li key={feature} className="flex items-start gap-2.5">
                        <Check
                          className={`w-4 h-4 mt-0.5 shrink-0 ${
                            featured ? "text-[#c4dc52]" : "text-[var(--ovs-accent)]"
                          }`}
                        />
                        <span
                          className={
                            featured ? "text-[#edf1e6]/90" : "text-[var(--ovs-ink)]"
                          }
                        >
                          {feature}
                        </span>
                      </li>
                    ))}
                  </ul>

                  <hr
                    className={`w-full my-4 border-0 border-t ${
                      featured ? "border-white/15" : "border-[var(--ovs-line)]"
                    }`}
                  />

                  {plan.onSelect ? (
                    <button
                      type="button"
                      onClick={plan.onSelect}
                      disabled={plan.busy}
                      className={`group w-full min-h-[44px] h-11 rounded-full text-sm font-semibold inline-flex items-center justify-center gap-2 transition-all cursor-pointer disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ovs-accent)] ${
                        featured
                          ? "bg-[var(--ovs-soft)] text-[#10150d] hover:opacity-92"
                          : "bg-[var(--ovs-ink)] text-[var(--ovs-paper)] hover:opacity-90"
                      }`}
                    >
                      {plan.busy ? <BrandLoader size="xs" decorative /> : null}
                      <span>{plan.busy ? "Processing…" : plan.buttonText}</span>
                      {!plan.busy ? (
                        <ArrowRight className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-0.5" />
                      ) : null}
                    </button>
                  ) : (
                    <Link
                      href={plan.href}
                      className={`group w-full min-h-[44px] h-11 rounded-full text-sm font-semibold inline-flex items-center justify-center gap-2 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ovs-accent)] ${
                        featured
                          ? "bg-[var(--ovs-soft)] text-[#10150d] hover:opacity-92"
                          : "bg-[var(--ovs-ink)] text-[var(--ovs-paper)] hover:opacity-90"
                      }`}
                    >
                      <span>{plan.buttonText}</span>
                      <ArrowRight className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-0.5" />
                    </Link>
                  )}

                  <p
                    className={`mt-3.5 text-[11.5px] sm:text-xs leading-relaxed ${
                      featured ? "text-[#a5b09d]" : "text-[var(--ovs-ink2)]"
                    }`}
                  >
                    {plan.description}
                  </p>
                </div>
              </motion.article>
            );
          })}
        </div>
      )}
    </div>
  );
}

const DISPLAY_PLAN_KEYS: PlanType[] = [
  "free",
  "starter",
  "pro",
  "business",
  "enterprise",
  "bigenterprise",
];

export function XurlPricingSection() {
  const { user } = useAuth();
  const [planMap, setPlanMap] =
    React.useState<Record<PlanType, PlanConfig>>(PLAN_CONFIGS);
  const [currency, setCurrency] = React.useState<"INR" | "USD">("INR");
  const [usdRate, setUsdRate] = React.useState<number>(0.012);
  const usdRateLoadedRef = React.useRef(false);
  const [promoCode, setPromoCode] = React.useState("");
  const [appliedPromoCode, setAppliedPromoCode] = React.useState<string | null>(null);
  const [appliedPromoMeta, setAppliedPromoMeta] = React.useState<{
    discountType: string;
    discountValue: number;
    planId: PlanType;
  } | null>(null);
  const { offers: specialOffers, vipOffer } = useUserSpecialOffers();
  const [promoPlanId] = React.useState<PlanType>("business");
  const [promoBusy, setPromoBusy] = React.useState(false);
  const [promoResult, setPromoResult] = React.useState<{
    ok: boolean;
    message: string;
  } | null>(null);

  const [customPlans, setCustomPlans] = React.useState<
    Array<{
      id: string;
      label: string;
      description?: string;
      priceINR: number;
      limit: number;
      ttlMs: number;
      slugAllowed?: boolean;
      apiAccess?: boolean;
      apiQuotaTotal?: number;
      badge?: string;
      isPopular?: boolean;
      isActive?: boolean;
      features?: string[];
    }>
  >([]);

  React.useEffect(() => {
    let active = true;
    fetchWithTimeout("/api/config/public")
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!active) return;
        if (data?.computedPlans) {
          setPlanMap((prev) => ({ ...prev, ...data.computedPlans }));
        }
        if (Array.isArray(data?.config?.customPlans)) {
          setCustomPlans(data.config.customPlans);
        }
      })
      .catch(() => {
        // Keep PLAN_CONFIGS defaults
      });

    return () => {
      active = false;
    };
  }, []);

  // Lazy-load USD exchange rate only when the user actually switches to USD
  React.useEffect(() => {
    if (currency !== "USD" || usdRateLoadedRef.current) return;
    let active = true;
    usdRateLoadedRef.current = true;
    fetchWithTimeout("/api/exchange-rates")
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        const rate = data?.rates?.USD;
        if (active && typeof rate === "number" && rate > 0) {
          setUsdRate(rate);
        }
      })
      .catch(() => {
        // Keep default fallback rate
      });

    return () => {
      active = false;
    };
  }, [currency]);

  const convertPrice = React.useCallback(
    (inr: number) => {
      if (inr <= 0) return 0;
      if (currency === "USD") {
        return Math.round(inr * usdRate * 100) / 100;
      }
      return inr;
    },
    [currency, usdRate]
  );

  const plans: PricingPlanItem[] = React.useMemo(() => {
    const basePlans: PricingPlanItem[] = DISPLAY_PLAN_KEYS.map((key) => {
      const cfg = planMap[key] || PLAN_CONFIGS[key];
      const isFree = cfg.priceINR <= 0;
      let finalInr = cfg.priceINR;
      let discountBadge: string | undefined;
      let isSpecialOffer = false;

      if (!isFree) {
        // 1) Check admin-issued user-specific partial offer (special plan discount)
        const matchingOffer = findBestOfferForPlan(specialOffers, key);
        if (matchingOffer) {
          if (matchingOffer.discountType === "percentage") {
            finalInr = Math.max(
              0,
              Math.round(cfg.priceINR * (1 - matchingOffer.discountValue / 100))
            );
            discountBadge = `${matchingOffer.discountValue}% off · Special`;
            isSpecialOffer = true;
          } else if (matchingOffer.discountType === "flat") {
            finalInr = Math.max(0, cfg.priceINR - matchingOffer.discountValue);
            discountBadge = `₹${matchingOffer.discountValue} off · Special`;
            isSpecialOffer = true;
          } else if (matchingOffer.discountType === "custom_price") {
            finalInr = Math.max(0, matchingOffer.discountValue);
            discountBadge = "Special price";
            isSpecialOffer = true;
          }
        }

        // 2) Apply validated promo code preview if it beats/matches for target plan
        if (appliedPromoMeta && appliedPromoMeta.planId === key) {
          let promoInr = finalInr;
          let promoLabel: string | undefined;
          if (appliedPromoMeta.discountType === "percentage") {
            promoInr = Math.max(
              0,
              Math.round(cfg.priceINR * (1 - appliedPromoMeta.discountValue / 100))
            );
            promoLabel = `Promo ${appliedPromoMeta.discountValue}% off`;
          } else if (appliedPromoMeta.discountType === "fixed") {
            promoInr = Math.max(0, cfg.priceINR - appliedPromoMeta.discountValue);
            promoLabel = `Promo ₹${appliedPromoMeta.discountValue} off`;
          } else {
            promoInr = 0;
            promoLabel = "Promo unlocked";
          }
          if (promoInr <= finalInr) {
            finalInr = promoInr;
            discountBadge = promoLabel;
            isSpecialOffer = true;
          }
        }
      }

      const hasDiscount = !isFree && finalInr < cfg.priceINR;
      const checkoutQuery = new URLSearchParams({ plan: key });
      if (appliedPromoCode && appliedPromoMeta?.planId === key) {
        checkoutQuery.set("promo", appliedPromoCode);
      }

      return {
        key,
        name: cfg.label,
        price: convertPrice(finalInr),
        originalPrice: hasDiscount ? convertPrice(cfg.priceINR) : undefined,
        discountBadge: hasDiscount ? discountBadge : undefined,
        isSpecialOffer,
        periodLabel: isFree ? "" : "one-time",
        billingNote: isFree
          ? "Free forever · No card required"
          : hasDiscount
            ? "Special discount applied · One-time · 30 days"
            : "One-time payment · 30 days · No auto-renewal",
        features: buildPlanFeatures(cfg),
        description: buildPlanDescription(key),
        buttonText: isFree ? "Start Free" : `Get ${cfg.label}`,
        href: isFree ? "/app" : `/checkout?${checkoutQuery.toString()}`,
        isPopular: key === "business",
        badge: cfg.badge,
      };
    });

    if (vipOffer) {
      const vipInr = Math.max(0, Number(vipOffer.discountValue) || 0);
      const vipLinks = vipOffer.customLinks
        ? `${vipOffer.customLinks.toLocaleString()} permanent links (Banked)`
        : "Custom permanent links (Banked)";
      const vipApi = vipOffer.customApiQuota
        ? `${vipOffer.customApiQuota.toLocaleString()} high-speed API calls/mo`
        : "Dedicated developer API quota";
      const vipCard: PricingPlanItem = {
        key: "vip",
        name: vipOffer.title || "Curated VIP Plan",
        price: convertPrice(vipInr),
        discountBadge: "Approved for you",
        isSpecialOffer: true,
        periodLabel: "one-time",
        billingNote: "Admin approved fixed pricing · 30 days",
        features: [
          vipLinks,
          "Permanent (Never expires in DB)",
          vipApi,
          "Dedicated throughput & webhooks",
          "Custom aliases & QR codes",
          "Priority VIP SLA & support",
        ],
        description:
          vipOffer.description ||
          "Admin-curated custom quota & approved fixed rate tailored for your account.",
        buttonText: `Claim VIP Plan (₹${vipInr.toLocaleString("en-IN")})`,
        href: "/checkout?plan=vip",
        isPopular: true,
        badge: "Approved",
      };
      // Insert between Free and Starter (matching production layout)
      basePlans.splice(1, 0, vipCard);
    }

    // Append admin-created active custom plans cleanly into the responsive grid / carousel
    const activeCustom = customPlans.filter((cp) => cp && cp.isActive !== false && cp.id);
    for (const cp of activeCustom) {
      const isFree = cp.priceINR <= 0;
      const customFeatures =
        Array.isArray(cp.features) && cp.features.length > 0
          ? cp.features
          : buildPlanFeatures({
              limit: cp.limit,
              ttlMs: cp.ttlMs ?? 0,
              priceINR: cp.priceINR,
              slugAllowed: cp.slugAllowed !== false,
              label: cp.label,
              badge: cp.badge,
              apiAccess: cp.apiAccess !== false,
              apiQuotaTotal: cp.apiQuotaTotal ?? 0,
            });
      basePlans.push({
        key: cp.id,
        name: cp.label,
        price: convertPrice(cp.priceINR),
        periodLabel: isFree ? "" : "one-time",
        billingNote: isFree
          ? "Free forever · No card required"
          : "One-time payment · 30 days · No auto-renewal",
        features: customFeatures,
        description:
          cp.description?.trim() ||
          `Custom ${cp.label} plan with ${cp.limit.toLocaleString()} permanent links.`,
        buttonText: isFree ? "Start Free" : `Get ${cp.label}`,
        href: isFree ? "/app" : `/checkout?plan=${encodeURIComponent(cp.id)}`,
        isPopular: Boolean(cp.isPopular),
        badge: cp.badge,
      });
    }

    return basePlans;
  }, [planMap, customPlans, convertPrice, specialOffers, vipOffer, appliedPromoMeta, appliedPromoCode]);

  const handleValidatePromo = async (e: React.FormEvent) => {
    e.preventDefault();
    const code = promoCode.trim();
    if (!code) return;
    setPromoBusy(true);
    try {
      const res = await fetchWithTimeout("/api/promo-codes/validate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code, planId: promoPlanId }),
      });
      const data = await res.json();
      if (!res.ok || !data?.valid) {
        setAppliedPromoCode(null);
        setAppliedPromoMeta(null);
        const msg = data?.message || "Invalid or expired promo code.";
        setPromoResult({ ok: false, message: msg });
        toast.error(msg);
      } else {
        setAppliedPromoCode(code.toUpperCase());
        setAppliedPromoMeta({
          discountType: String(data.discountType || ""),
          discountValue: Number(data.discountValue || 0),
          planId: promoPlanId,
        });
        const summary =
          data.discountType === "percentage"
            ? `${data.discountValue}% off`
            : data.discountType === "fixed"
              ? `₹${data.discountValue} off`
              : "Free plan unlock";
        const msg = `Promo applied (${promoPlanId}): ${summary}`;
        setPromoResult({ ok: true, message: msg });
        toast.success(msg);
        fireConfettiBurst({ count: 52, durationMs: 1350 });
      }
    } catch {
      setAppliedPromoCode(null);
      setAppliedPromoMeta(null);
      setPromoResult({
        ok: false,
        message: "Could not validate promo code right now.",
      });
    } finally {
      setPromoBusy(false);
    }
  };

  const [highlightedPlanKey, setHighlightedPlanKey] = React.useState<string | null>(null);
  const [arrivalPulse, setArrivalPulse] = React.useState(false);

  React.useEffect(() => {
    let pulseTimer: number | null = null;
    const triggerArrival = (plan?: string | null) => {
      if (plan) setHighlightedPlanKey(plan);
      setArrivalPulse(true);
      if (pulseTimer) window.clearTimeout(pulseTimer);
      pulseTimer = window.setTimeout(() => {
        setArrivalPulse(false);
        setHighlightedPlanKey(null);
      }, 2200);
    };

    const onArrival = (e: Event) => {
      const detail = (e as CustomEvent<{ section?: string; plan?: string | null }>)?.detail;
      if (detail?.section === "pricing") {
        triggerArrival(detail.plan);
      }
    };

    window.addEventListener("xurl:section-arrival", onArrival);
    return () => {
      window.removeEventListener("xurl:section-arrival", onArrival);
      if (pulseTimer) window.clearTimeout(pulseTimer);
    };
  }, []);

  return (
    <div
      className={`space-y-4 rounded-[2rem] transition-all duration-500 ${
        arrivalPulse ? "ring-1 ring-[var(--ovs-accent)]/40" : ""
      }`}
    >
      {vipOffer ? (
        <VipOfferBanner
          offer={vipOffer}
          userEmail={user?.email}
          currency={currency}
          usdRate={usdRate}
        />
      ) : null}

      <Pricing
        plans={plans}
        currency={currency}
        onCurrencyChange={setCurrency}
        kicker="Pricing"
        title="Simple, one-time pricing"
        description="Pay once for 30 days of upgraded limits. No subscriptions, no annual lock-in, no auto-renewal."
        highlightedPlanKey={highlightedPlanKey}
        arrivalPulse={arrivalPulse}
        headerSlot={
          <form
            onSubmit={handleValidatePromo}
            className="flex w-full max-w-[300px] sm:w-auto items-center gap-2 rounded-full border border-[var(--ovs-line)] bg-[var(--ovs-card)] pl-3.5 pr-1.5 py-1 shadow-xs"
          >
            <Tag className="w-3.5 h-3.5 text-[var(--ovs-accent)] shrink-0" />
            <input
              id="landing-promo-code"
              name="promoCode"
              type="text"
              value={promoCode}
              onChange={(e) => setPromoCode(e.target.value.toUpperCase())}
              placeholder="Promo code"
              className="flex-1 min-w-0 sm:w-32 bg-transparent outline-none text-xs font-mono uppercase text-[var(--ovs-ink)] placeholder:text-[var(--ovs-ink2)]"
            />
            <button
              type="submit"
              disabled={promoBusy || !promoCode.trim()}
              className="h-9 sm:h-8 px-4 sm:px-3.5 rounded-full bg-[var(--ovs-ink)] text-[var(--ovs-paper)] text-xs font-semibold cursor-pointer disabled:opacity-45 inline-flex items-center gap-1.5 shrink-0"
            >
              {promoBusy ? <BrandLoader size="xs" decorative /> : null}
              <span>Apply</span>
            </button>
          </form>
        }
      />
      {promoResult ? (
        <p
          className={`text-center text-xs font-medium ${
            promoResult.ok ? "text-[var(--ovs-accent)]" : "text-amber-600 dark:text-amber-400"
          }`}
        >
          {promoResult.message}
        </p>
      ) : null}

      <CustomPricingSection currency={currency} usdRate={usdRate} />
    </div>
  );
}
