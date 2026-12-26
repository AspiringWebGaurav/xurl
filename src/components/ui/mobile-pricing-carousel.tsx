"use client";

import * as React from "react";
import Link from "next/link";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { ArrowRight, Check, ChevronLeft, ChevronRight, Star } from "lucide-react";
import { BrandLoader } from "@/components/ui/BrandLoader";
import type { PricingPlanItem } from "./pricing";

if (typeof window !== "undefined") {
  gsap.registerPlugin(ScrollTrigger);
}

export interface MobilePricingCarouselProps {
  plans: PricingPlanItem[];
  currency: "INR" | "USD";
  prefersReducedMotion: boolean | null;
  renderPrice: (
    value: number,
    currency: "INR" | "USD",
    reduced: boolean | null
  ) => React.ReactNode;
}

export function MobilePricingCarousel({
  plans,
  currency,
  prefersReducedMotion,
  renderPrice,
}: MobilePricingCarouselProps) {
  const spacerRef = React.useRef<HTMLDivElement>(null);
  const stageRef = React.useRef<HTMLDivElement>(null);
  const trackRef = React.useRef<HTMLDivElement>(null);
  const stRef = React.useRef<ScrollTrigger | null>(null);
  const [activeIndex, setActiveIndex] = React.useState(0);

  const count = plans.length;

  // Measure horizontal travel distance synchronously and bind GSAP ScrollTrigger scrub
  React.useLayoutEffect(() => {
    const spacer = spacerRef.current;
    const stage = stageRef.current;
    const track = trackRef.current;
    if (!spacer || !stage || !track || count === 0) return;

    const getTravel = () =>
      Math.max(0, track.scrollWidth - stage.clientWidth);

    const syncHeight = () => {
      if (prefersReducedMotion) {
        spacer.style.height = "";
        return;
      }
      const travel = getTravel();
      const stageH = stage.offsetHeight || window.innerHeight;
      // Set height synchronously BEFORE ScrollTrigger measures start/end
      spacer.style.height = `${Math.round(stageH + travel)}px`;
    };

    const ctx = gsap.context(() => {
      syncHeight();

      if (prefersReducedMotion) {
        gsap.set(track, { x: 0 });
        return;
      }

      const tween = gsap.to(track, {
        x: () => -getTravel(),
        ease: "none",
        scrollTrigger: {
          trigger: spacer,
          start: "top top",
          end: "bottom bottom",
          scrub: 0.65,
          invalidateOnRefresh: true,
          onRefreshInit: syncHeight,
          onUpdate: (self) => {
            const idx = Math.round(self.progress * (count - 1));
            setActiveIndex((prev) => (prev === idx ? prev : idx));
          },
        },
      });

      stRef.current = tween.scrollTrigger ?? null;
    }, spacerRef);

    // Ensure ScrollTrigger picks up exact final height on mount/fonts
    const rafId = requestAnimationFrame(() => {
      syncHeight();
      ScrollTrigger.refresh();
    });

    const onResize = () => {
      syncHeight();
      ScrollTrigger.refresh();
    };
    window.addEventListener("resize", onResize);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener("resize", onResize);
      stRef.current = null;
      spacer.style.height = "";
      ctx.revert();
    };
  }, [count, prefersReducedMotion]);

  // Navigate to a specific card by scrolling directly to live DOM progress coordinates
  const goTo = React.useCallback(
    (nextIndex: number) => {
      const clamped = Math.max(0, Math.min(count - 1, nextIndex));
      setActiveIndex(clamped);

      const spacer = spacerRef.current;
      const track = trackRef.current;
      const stage = stageRef.current;
      if (!spacer || !track || !stage) return;

      const travel = Math.max(0, track.scrollWidth - stage.clientWidth);
      const progress = count <= 1 ? 0 : clamped / (count - 1);

      if (prefersReducedMotion || count <= 1) {
        gsap.to(track, {
          x: -travel * progress,
          duration: prefersReducedMotion ? 0 : 0.45,
          ease: "power3.out",
          overwrite: true,
        });
        return;
      }

      const startY = spacer.getBoundingClientRect().top + window.scrollY;
      const scrollable = Math.max(0, spacer.offsetHeight - stage.offsetHeight);
      const targetY = startY + scrollable * progress;
      window.scrollTo({
        top: Math.round(targetY),
        behavior: "smooth",
      });
    },
    [count, prefersReducedMotion]
  );

  // Subtle depth highlight on active card
  React.useEffect(() => {
    const track = trackRef.current;
    if (!track || prefersReducedMotion) return;
    Array.from(track.children).forEach((child, idx) => {
      const el = child as HTMLElement;
      const isCurrent = idx === activeIndex;
      gsap.to(el, {
        scale: isCurrent ? 1 : 0.96,
        opacity: isCurrent ? 1 : 0.85,
        duration: 0.32,
        ease: "power2.out",
        overwrite: "auto",
      });
    });
  }, [activeIndex, prefersReducedMotion]);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key === "ArrowRight") {
      e.preventDefault();
      goTo(activeIndex + 1);
    } else if (e.key === "ArrowLeft") {
      e.preventDefault();
      goTo(activeIndex - 1);
    }
  };

  const isFirst = activeIndex === 0;
  const isLast = activeIndex === count - 1;
  const progressPct = count <= 1 ? 100 : (activeIndex / (count - 1)) * 100;

  return (
    <div
      ref={spacerRef}
      className="relative w-full"
    >
      <div
        ref={stageRef}
        role="region"
        aria-roledescription="carousel"
        aria-label="Pricing plans"
        tabIndex={0}
        onKeyDown={handleKeyDown}
        className="sticky top-[4.75rem] w-full flex flex-col justify-start gap-4 pt-2 pb-[max(1.25rem,env(safe-area-inset-bottom))] overflow-x-clip focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ovs-accent)]"
      >
        {/* Horizontal GSAP ScrollTrigger track with outlined 01..06 backdrop numerals */}
        <div
          ref={trackRef}
          className="flex items-stretch gap-5 pl-1 pr-[18vw] will-change-transform"
        >
          {plans.map((plan, index) => {
            const featured = Boolean(plan.isPopular);
            const num = String(index + 1).padStart(2, "0");
            const stagger = index % 2 === 1 ? "pt-[68px]" : "pt-[54px]";

            return (
              <div
                key={plan.key}
                aria-roledescription="slide"
                aria-label={`${index + 1} of ${count}: ${plan.name}`}
                className={`relative shrink-0 w-[min(82vw,328px)] flex flex-col origin-center ${stagger}`}
              >
                {/* Signature outlined index numeral sitting cleanly above card (matches supportgaurav.cv) */}
                <span
                  aria-hidden="true"
                  className="pointer-events-none select-none absolute left-3 z-0 font-semibold leading-[0.86] tracking-[-0.04em] text-[68px] tabular-nums"
                  style={{
                    top: index % 2 === 1 ? "14px" : "0px",
                    color: "transparent",
                    WebkitTextStroke:
                      "1.5px color-mix(in oklab, var(--ovs-ink) 36%, transparent)",
                  }}
                >
                  {num}
                </span>

                <article
                  className={`relative z-10 flex flex-col h-full rounded-3xl p-5 border ${
                    featured
                      ? "bg-[var(--ovs-forest)] text-[#edf1e6] border-[var(--ovs-soft)]/50 shadow-[0_20px_50px_-24px_rgba(10,20,8,0.52)] ring-1 ring-[var(--ovs-soft)]/30"
                      : "bg-[var(--ovs-card)] text-[var(--ovs-ink)] border-[var(--ovs-line)] shadow-[0_12px_32px_-20px_rgba(16,21,13,0.22)]"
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
                      className={`text-xs font-semibold tracking-wide uppercase ${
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

                    <div className="mt-3.5 flex items-baseline justify-center flex-wrap gap-x-1.5 gap-y-0.5">
                      {plan.originalPrice && plan.originalPrice > plan.price ? (
                        <span
                          className={`text-sm font-medium line-through tabular-nums opacity-65 ${
                            featured ? "text-[#a5b09d]" : "text-[var(--ovs-ink2)]"
                          }`}
                        >
                          {currency === "USD"
                            ? `$${plan.originalPrice.toLocaleString("en-US")}`
                            : `₹${plan.originalPrice.toLocaleString("en-IN")}`}
                        </span>
                      ) : null}
                      <span className="text-3xl font-semibold tracking-tight tabular-nums">
                        {renderPrice(plan.price, currency, prefersReducedMotion)}
                      </span>
                      {plan.price > 0 ? (
                        <span
                          className={`text-xs font-medium whitespace-nowrap ${
                            featured
                              ? "text-[#a5b09d]"
                              : "text-[var(--ovs-ink2)]"
                          }`}
                        >
                          / {plan.periodLabel}
                        </span>
                      ) : null}
                    </div>

                    <p
                      className={`mt-1 text-[11.5px] ${
                        featured ? "text-[#a5b09d]" : "text-[var(--ovs-ink2)]"
                      }`}
                    >
                      {plan.billingNote}
                    </p>

                    <ul className="mt-4 space-y-2 text-left text-[13px] flex-1">
                      {plan.features.map((feature) => (
                        <li key={feature} className="flex items-start gap-2.5">
                          <Check
                            className={`w-4 h-4 mt-0.5 shrink-0 ${
                              featured
                                ? "text-[#c4dc52]"
                                : "text-[var(--ovs-accent)]"
                            }`}
                          />
                          <span
                            className={
                              featured
                                ? "text-[#edf1e6]/90"
                                : "text-[var(--ovs-ink)]"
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
                      className={`mt-3 text-[11.5px] leading-relaxed ${
                        featured ? "text-[#a5b09d]" : "text-[var(--ovs-ink2)]"
                      }`}
                    >
                      {plan.description}
                    </p>
                  </div>
                </article>
              </div>
            );
          })}
        </div>

        {/* Sticky Previous / Progress Bar + Dots / Next Controls */}
        <div className="px-1 pt-1 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => goTo(activeIndex - 1)}
            disabled={isFirst}
            aria-label="Previous plan"
            className="w-11 h-11 rounded-full border border-[var(--ovs-line)] bg-[var(--ovs-card)] text-[var(--ovs-ink)] inline-flex items-center justify-center shrink-0 transition-all hover:bg-[var(--ovs-ink)]/5 active:scale-95 disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer shadow-xs"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>

          <div className="flex-1 flex flex-col items-center gap-1.5 min-w-0">
            <div
              className="flex items-center gap-1.5"
              role="tablist"
              aria-label="Choose plan slide"
            >
              {plans.map((plan, idx) => {
                const active = idx === activeIndex;
                return (
                  <button
                    key={plan.key}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    aria-label={`View ${plan.name} plan`}
                    onClick={() => goTo(idx)}
                    className={`h-2 rounded-full transition-all duration-300 cursor-pointer ${
                      active
                        ? "w-6 bg-[var(--ovs-accent)]"
                        : "w-2 bg-[var(--ovs-ink)]/20 hover:bg-[var(--ovs-ink)]/35"
                    }`}
                  />
                );
              })}
            </div>

            <div className="w-full max-w-[140px] h-0.5 rounded-full bg-[var(--ovs-ink)]/12 overflow-hidden">
              <div
                className="h-full bg-[var(--ovs-accent)] transition-all duration-300"
                style={{ width: `${Math.max(12, progressPct)}%` }}
              />
            </div>

            <span
              aria-live="polite"
              className="text-[11px] font-mono tabular-nums text-[var(--ovs-ink2)]"
            >
              {String(activeIndex + 1).padStart(2, "0")} /{" "}
              {String(count).padStart(2, "0")} · {plans[activeIndex]?.name}
            </span>
          </div>

          <button
            type="button"
            onClick={() => goTo(activeIndex + 1)}
            disabled={isLast}
            aria-label="Next plan"
            className="w-11 h-11 rounded-full border border-[var(--ovs-line)] bg-[var(--ovs-card)] text-[var(--ovs-ink)] inline-flex items-center justify-center shrink-0 transition-all hover:bg-[var(--ovs-ink)]/5 active:scale-95 disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer shadow-xs"
          >
            <ChevronRight className="w-5 h-5" />
          </button>
        </div>
      </div>
    </div>
  );
}
