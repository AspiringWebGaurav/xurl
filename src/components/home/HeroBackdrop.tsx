"use client";

import * as React from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Check } from "lucide-react";
import { TiltedCarousel } from "@/components/content/tilted-carousel";
import { PLAN_CONFIGS, formatPlanTtl, type PlanConfig } from "@/lib/plans";

const CURRENCIES = [
  { code: "INR", symbol: "₹", rate: 1 },
  { code: "USD", symbol: "$", rate: 0.012 },
  { code: "EUR", symbol: "€", rate: 0.011 },
] as const;

function CarouselPlanCard({
  plan,
  activeCurrency,
}: {
  plan: PlanConfig;
  activeCurrency: (typeof CURRENCIES)[number];
}) {
  const price = Math.round(plan.priceINR * activeCurrency.rate);
  const ttlText = formatPlanTtl(plan.ttlMs);

  return (
    <div className="w-full h-full bg-white/95 dark:bg-[#0b1310]/95 p-5 md:p-7 flex flex-col relative overflow-hidden">
      <div className="absolute -top-6 -right-6 w-28 h-28 rounded-full bg-emerald-400/18 dark:bg-emerald-400/12 blur-2xl" />
      <div className="flex items-center justify-between mb-1.5 relative z-10">
        <p className="text-lg md:text-2xl font-bold tracking-tight text-slate-900 dark:text-emerald-50 capitalize">
          {plan.label}
        </p>
        <span className="text-[10px] font-mono uppercase tracking-wider px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border border-emerald-500/20">
          xurl
        </span>
      </div>

      <AnimatePresence mode="wait">
        <motion.div
          key={activeCurrency.code}
          initial={{ opacity: 0, y: 4 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -4 }}
          transition={{ duration: 0.22 }}
          className="flex items-baseline gap-1 mb-4 md:mb-5 relative z-10"
        >
          <span className="text-2xl md:text-4xl font-black text-emerald-600 dark:text-emerald-400">
            {activeCurrency.symbol}
            {price}
          </span>
          <span className="text-slate-500 dark:text-slate-400 text-xs md:text-sm font-medium">
            one-time
          </span>
        </motion.div>
      </AnimatePresence>

      <div className="flex-1 flex flex-col gap-2 relative z-10">
        <div className="flex items-center gap-2 text-xs md:text-sm text-slate-700 dark:text-slate-200">
          <Check className="w-3.5 h-3.5 md:w-4 md:h-4 text-emerald-500 shrink-0" />
          <span>{plan.limit.toLocaleString()} Links</span>
        </div>
        <div className="flex items-center gap-2 text-xs md:text-sm text-slate-700 dark:text-slate-200">
          <Check className="w-3.5 h-3.5 md:w-4 md:h-4 text-emerald-500 shrink-0" />
          <span className="truncate">{ttlText}</span>
        </div>
        {plan.apiAccess ? (
          <div className="flex items-center gap-2 text-xs md:text-sm text-slate-700 dark:text-slate-200">
            <Check className="w-3.5 h-3.5 md:w-4 md:h-4 text-emerald-500 shrink-0" />
            <span>Developer API Access</span>
          </div>
        ) : null}
      </div>

      <div className="mt-3 pt-3 border-t border-slate-100 dark:border-white/10 relative z-10">
        <div className="w-full py-1.5 bg-slate-50 dark:bg-white/[0.04] rounded-md flex items-center justify-center text-xs font-semibold text-slate-400 dark:text-slate-500">
          Select Plan
        </div>
      </div>
    </div>
  );
}

/**
 * Hero backdrop combining:
 * - The signature 3D isometric TiltedCarousel ribbon from xurl.eu.cc
 *   (with "Permanent (Never expires)" fixed via formatPlanTtl — zero "0 hours expiry")
 * - Subtle emerald/teal/cyan & indigo/purple drifting ambient orbs underneath
 * - Balanced readability fade overlay for both daylight and dusk modes
 */
export function HeroBackdrop() {
  const prefersReduced = useReducedMotion();
  const [isMobile, setIsMobile] = React.useState(false);
  const [currencyIndex, setCurrencyIndex] = React.useState(0);

  React.useEffect(() => {
    const check = () => setIsMobile(window.innerWidth < 768);
    check();
    window.addEventListener("resize", check);
    return () => window.removeEventListener("resize", check);
  }, []);

  React.useEffect(() => {
    if (prefersReduced) return;
    const id = window.setInterval(() => {
      if (document.hidden) return;
      setCurrencyIndex((i) => (i + 1) % CURRENCIES.length);
    }, 3400);
    return () => window.clearInterval(id);
  }, [prefersReduced]);

  const activeCurrency = CURRENCIES[currencyIndex];

  const items = React.useMemo(() => {
    const ordered = [
      PLAN_CONFIGS.starter,
      PLAN_CONFIGS.pro,
      PLAN_CONFIGS.business,
      PLAN_CONFIGS.enterprise,
    ].filter(Boolean);
    return ordered.map((plan) => (
      <CarouselPlanCard
        key={plan.label}
        plan={plan}
        activeCurrency={activeCurrency}
      />
    ));
  }, [activeCurrency]);

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 z-0 overflow-hidden bg-[#f7faf8] dark:bg-[#060c0a] transition-colors duration-500"
    >
      {/* Subtle drifting emerald/teal/cyan ambient orb */}
      <motion.div
        animate={
          prefersReduced
            ? undefined
            : {
                x: [0, 42, -28, 0],
                y: [0, -32, 26, 0],
                scale: [1, 1.12, 0.92, 1],
              }
        }
        transition={{ repeat: Infinity, duration: 16, ease: "easeInOut" }}
        className="absolute -top-24 -left-24 w-[360px] sm:w-[520px] h-[360px] sm:h-[520px] rounded-full bg-gradient-to-br from-emerald-400/28 via-teal-400/18 to-cyan-400/18 dark:from-emerald-500/22 dark:via-teal-400/14 dark:to-cyan-400/14 blur-[85px] sm:blur-[110px] will-change-transform"
      />

      {/* Subtle drifting indigo/purple/emerald ambient orb */}
      <motion.div
        animate={
          prefersReduced
            ? undefined
            : {
                x: [0, -44, 34, 0],
                y: [0, 38, -28, 0],
                scale: [1, 0.88, 1.1, 1],
              }
        }
        transition={{ repeat: Infinity, duration: 20, ease: "easeInOut" }}
        className="absolute -bottom-24 -right-24 w-[380px] sm:w-[540px] h-[380px] sm:h-[540px] rounded-full bg-gradient-to-tr from-indigo-400/22 via-purple-400/16 to-emerald-400/18 dark:from-indigo-500/18 dark:via-purple-500/12 dark:to-emerald-400/12 blur-[90px] sm:blur-[120px] will-change-transform"
      />

      {/* 3D isometric drifting TiltedCarousel from xurl.eu.cc */}
      <div className="absolute inset-0 flex items-center justify-center opacity-35 sm:opacity-65 dark:opacity-38 dark:sm:opacity-55 transition-opacity duration-500">
        <TiltedCarousel
          className="bg-transparent"
          items={items}
          pauseOnHover={false}
          speed={48}
          preset="isometric"
          multiplier={isMobile ? 4 : 7}
          rows={isMobile ? 3 : 4}
        />
      </div>

      {/* Balanced radial & vertical fade so hero headline + shortener stay razor-sharp */}
      <div
        className="absolute inset-0"
        style={{
          background:
            "radial-gradient(ellipse 62% 58% at 50% 48%, rgba(247,250,248,0.82) 0%, rgba(247,250,248,0.42) 55%, rgba(247,250,248,0.18) 100%)",
        }}
      />
      <div
        className="absolute inset-0 hidden dark:block"
        style={{
          background:
            "radial-gradient(ellipse 64% 60% at 50% 48%, rgba(6,12,10,0.82) 0%, rgba(6,12,10,0.48) 58%, rgba(6,12,10,0.28) 100%)",
        }}
      />

      {/* Soft top/bottom edge blend into page canvas */}
      <div className="absolute inset-x-0 bottom-0 h-36 bg-gradient-to-t from-[var(--ovs-paper)] via-[var(--ovs-paper)]/75 to-transparent" />
      <div className="absolute inset-x-0 top-0 h-28 bg-gradient-to-b from-[#f7faf8]/80 dark:from-[#060c0a]/80 to-transparent" />
    </div>
  );
}
