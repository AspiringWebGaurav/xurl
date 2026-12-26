"use client";

import * as React from "react";
import Link from "next/link";
import {
  AnimatePresence,
  motion,
  useMotionTemplate,
  useMotionValue,
  useReducedMotion,
} from "framer-motion";
import {
  ArrowRight,
  BarChart3,
  Globe,
  LayoutDashboard,
  Link2,
  Lock,
  LogIn,
  MonitorSmartphone,
  RefreshCw,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { BrandMark } from "@/components/ui/BrandMark";
import { BorderBeam } from "@/components/ui/border-beam";

export interface AnalyticsGateProps {
  mode: "upgrade" | "signed-out" | "no-links" | "no-clicks" | "error";
  planName?: string;
  onRetry?: () => void;
  retrying?: boolean;
}

type PreviewTab = "timeline" | "referrers" | "devices";

interface TimelinePoint {
  day: string;
  label: string;
  clicks: number;
  unique: number;
}

interface BreakdownRow {
  name: string;
  count: number;
  share: number;
  hint: string;
}

const SAMPLE_TIMELINE: TimelinePoint[] = [
  { day: "Mon", label: "Dec 14", clicks: 184, unique: 142 },
  { day: "Tue", label: "Dec 15", clicks: 268, unique: 201 },
  { day: "Wed", label: "Dec 16", clicks: 229, unique: 176 },
  { day: "Thu", label: "Dec 17", clicks: 392, unique: 298 },
  { day: "Fri", label: "Dec 18", clicks: 468, unique: 354 },
  { day: "Sat", label: "Dec 19", clicks: 341, unique: 263 },
  { day: "Sun", label: "Dec 20", clicks: 512, unique: 389 },
  { day: "Mon", label: "Dec 21", clicks: 438, unique: 332 },
  { day: "Tue", label: "Dec 22", clicks: 604, unique: 461 },
  { day: "Wed", label: "Dec 23", clicks: 548, unique: 418 },
];

const SAMPLE_REFERRERS: BreakdownRow[] = [
  { name: "Direct / QR", count: 1624, share: 41, hint: "Short URL typed or scanned" },
  { name: "x.com", count: 952, share: 24, hint: "Social campaign posts" },
  { name: "linkedin.com", count: 674, share: 17, hint: "Founder & product updates" },
  { name: "github.com", count: 436, share: 11, hint: "README & release notes" },
  { name: "news.ycombinator.com", count: 298, share: 7, hint: "Launch discussion" },
];

const SAMPLE_DEVICES: BreakdownRow[] = [
  { name: "Mobile", count: 2310, share: 58, hint: "iOS Safari & Android Chrome" },
  { name: "Desktop", count: 1434, share: 36, hint: "macOS, Windows & Linux" },
  { name: "Tablet", count: 240, share: 6, hint: "iPadOS & Android tablets" },
];

const TABS: { id: PreviewTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: "timeline", label: "Timeline", icon: BarChart3 },
  { id: "referrers", label: "Referrers", icon: Globe },
  { id: "devices", label: "Devices", icon: MonitorSmartphone },
];

const INCLUDED_SIGNALS = [
  "Daily click rollups",
  "Referrer attribution",
  "Device & bot filtering",
];

function AnalyticsPreviewCard({
  badgeLabel = "Locked",
  showLock = true,
  subLabel = "Starter & higher",
}: {
  badgeLabel?: string;
  showLock?: boolean;
  subLabel?: string;
}) {
  const prefersReducedMotion = useReducedMotion();
  const [activeTab, setActiveTab] = React.useState<PreviewTab>("timeline");
  const [hoveredIdx, setHoveredIdx] = React.useState<number>(8);

  const mouseX = useMotionValue(-300);
  const mouseY = useMotionValue(-300);

  const spotlightBg = useMotionTemplate`radial-gradient(420px circle at ${mouseX}px ${mouseY}px, color-mix(in srgb, var(--ovs-accent) 13%, transparent), transparent 72%)`;

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (prefersReducedMotion) return;
    const rect = e.currentTarget.getBoundingClientRect();
    mouseX.set(e.clientX - rect.left);
    mouseY.set(e.clientY - rect.top);
  };

  const handleMouseLeave = () => {
    mouseX.set(-300);
    mouseY.set(-300);
  };

  const maxClicks = Math.max(...SAMPLE_TIMELINE.map((d) => d.clicks));
  const activePoint = SAMPLE_TIMELINE[hoveredIdx] ?? SAMPLE_TIMELINE[SAMPLE_TIMELINE.length - 1];

  return (
    <motion.div
      initial={prefersReducedMotion ? false : { opacity: 0, y: 18, scale: 0.985 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ duration: 0.55, delay: 0.08, ease: [0.22, 1, 0.36, 1] }}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      className="relative w-full max-w-[540px] rounded-[22px] sm:rounded-[28px] border border-[var(--ovs-line)] bg-[var(--ovs-card)]/90 backdrop-blur-xl shadow-[0_20px_54px_-26px_rgba(10,20,8,0.28)] dark:shadow-[0_28px_72px_-26px_rgba(0,0,0,0.68)] overflow-hidden"
    >
      {/* Aceternity 1px rotating border beam */}
      <BorderBeam durationSec={11} />

      {/* Pointer-tracking radial spotlight (GPU opacity/transform safe, zero React re-renders) */}
      <motion.div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-0 transition-opacity duration-300"
        style={{ background: spotlightBg }}
      />

      <div className="relative z-10 p-3.5 sm:p-5 lg:p-6 space-y-2.5 sm:space-y-4 lg:space-y-5">
        {/* Top bar: preview label + live indicator + lock icon */}
        <div className="flex items-center justify-between gap-2 sm:gap-3">
          <div className="inline-flex items-center gap-1.5 sm:gap-2 min-w-0">
            <span className="relative flex h-2 w-2 shrink-0" aria-hidden="true">
              {!prefersReducedMotion ? (
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[var(--ovs-accent)] opacity-60" />
              ) : null}
              <span className="relative inline-flex rounded-full h-2 w-2 bg-[var(--ovs-accent)]" />
            </span>
            <span className="text-[11.5px] sm:text-[12.5px] font-medium text-[var(--ovs-ink)] truncate">
              Sample preview
            </span>
            <span className="text-[12px] text-[var(--ovs-ink2)] hidden sm:inline">
              {subLabel}
            </span>
          </div>
          <span className="inline-flex items-center gap-1 sm:gap-1.5 rounded-full border border-[var(--ovs-line)] bg-[var(--ovs-paper)]/70 px-2 sm:px-2.5 py-0.5 sm:py-1 text-[10.5px] sm:text-[11px] font-medium text-[var(--ovs-ink2)] shrink-0">
            {showLock ? (
              <Lock className="w-2.5 h-2.5 sm:w-3 sm:h-3 text-[var(--ovs-accent)]" aria-hidden="true" />
            ) : (
              <Sparkles className="w-2.5 h-2.5 sm:w-3 sm:h-3 text-[var(--ovs-accent)]" aria-hidden="true" />
            )}
            {badgeLabel}
          </span>
        </div>

        {/* Segmented tab switcher with spring layoutId pill */}
        <div
          role="tablist"
          aria-label="Analytics preview sections"
          className="relative grid grid-cols-3 gap-1 rounded-full border border-[var(--ovs-line)] bg-[var(--ovs-paper)]/75 p-0.5 sm:p-1"
        >
          {TABS.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setActiveTab(tab.id)}
                className={`relative z-10 h-7.5 sm:h-8 rounded-full inline-flex items-center justify-center gap-1 sm:gap-1.5 text-[11px] sm:text-[12px] font-medium transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ovs-accent)] ${
                  active
                    ? "text-[var(--ovs-paper)]"
                    : "text-[var(--ovs-ink2)] hover:text-[var(--ovs-ink)]"
                }`}
              >
                {active ? (
                  <motion.span
                    layoutId="analytics-preview-active-tab"
                    transition={
                      prefersReducedMotion
                        ? { duration: 0 }
                        : { type: "spring", stiffness: 380, damping: 32 }
                    }
                    className="absolute inset-0 -z-10 rounded-full bg-[var(--ovs-ink)]"
                  />
                ) : null}
                <Icon className="w-3 h-3 sm:w-3.5 sm:h-3.5 shrink-0" aria-hidden="true" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* Animated preview stage */}
        <div className="min-h-[148px] sm:min-h-[208px] lg:min-h-[244px] flex flex-col justify-end">
          <AnimatePresence mode="wait">
            {activeTab === "timeline" ? (
              <motion.div
                key="timeline"
                initial={prefersReducedMotion ? false : { opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={prefersReducedMotion ? undefined : { opacity: 0, y: -6 }}
                transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                className="space-y-2 sm:space-y-3.5 lg:space-y-4"
              >
                {/* Live readout for hovered bar */}
                <div className="flex items-end justify-between gap-3">
                  <div>
                    <p className="text-[11px] sm:text-[12px] text-[var(--ovs-ink2)]">
                      {activePoint.label} · {activePoint.day}
                    </p>
                    <p className="text-[21px] sm:text-[26px] lg:text-[28px] font-semibold tracking-[-0.03em] tabular-nums leading-tight text-[var(--ovs-ink)]">
                      {activePoint.clicks.toLocaleString()}{" "}
                      <span className="text-[11.5px] sm:text-[13px] font-normal text-[var(--ovs-ink2)]">
                        clicks
                      </span>
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-[11px] sm:text-[12px] text-[var(--ovs-ink2)]">Unique visitors</p>
                    <p className="text-[14px] sm:text-[16px] font-semibold tabular-nums text-[var(--ovs-accent)]">
                      {activePoint.unique.toLocaleString()}
                    </p>
                  </div>
                </div>

                {/* Interactive bars */}
                <div
                  className="h-[88px] sm:h-[132px] lg:h-[156px] flex items-end gap-1 sm:gap-1.5 lg:gap-2 pt-1.5 border-b border-[var(--ovs-line)] pb-1.5 sm:pb-2"
                  onMouseLeave={() => setHoveredIdx(8)}
                >
                  {SAMPLE_TIMELINE.map((point, idx) => {
                    const heightPct = Math.max(12, Math.round((point.clicks / maxClicks) * 100));
                    const isActive = idx === hoveredIdx;
                    return (
                      <button
                        key={point.label}
                        type="button"
                        onMouseEnter={() => setHoveredIdx(idx)}
                        onFocus={() => setHoveredIdx(idx)}
                        onClick={() => setHoveredIdx(idx)}
                        aria-label={`${point.label}: ${point.clicks} clicks, ${point.unique} unique`}
                        className="group flex-1 h-full flex flex-col justify-end items-center gap-1 sm:gap-1.5 cursor-pointer focus-visible:outline-none"
                      >
                        <motion.span
                          initial={prefersReducedMotion ? false : { scaleY: 0.15, opacity: 0.4 }}
                          animate={{ scaleY: 1, opacity: 1 }}
                          transition={{
                            duration: 0.45,
                            delay: prefersReducedMotion ? 0 : idx * 0.03,
                            ease: [0.22, 1, 0.36, 1],
                          }}
                          style={{
                            height: `${heightPct}%`,
                            transformOrigin: "bottom",
                          }}
                          className={`w-full rounded-t-sm sm:rounded-t-md transition-colors duration-200 ${
                            isActive
                              ? "bg-[var(--ovs-accent)] shadow-[0_0_20px_-4px_var(--ovs-accent)]"
                              : "bg-[var(--ovs-ink)]/14 group-hover:bg-[var(--ovs-accent)]/60"
                          }`}
                        />
                        <span
                          className={`text-[9.5px] sm:text-[10px] tabular-nums transition-colors ${
                            isActive
                              ? "text-[var(--ovs-ink)] font-semibold"
                              : "text-[var(--ovs-ink2)] opacity-75"
                          }`}
                        >
                          {point.label.slice(4)}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </motion.div>
            ) : (
              <motion.div
                key={activeTab}
                initial={prefersReducedMotion ? false : { opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={prefersReducedMotion ? undefined : { opacity: 0, y: -6 }}
                transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                className="space-y-1.5 sm:space-y-3 lg:space-y-3.5 pt-0.5"
              >
                {(activeTab === "referrers" ? SAMPLE_REFERRERS : SAMPLE_DEVICES).map((row, idx) => (
                  <div key={row.name} className="space-y-1 sm:space-y-1.5">
                    <div className="flex items-baseline justify-between gap-2 text-[11.5px] sm:text-[13px]">
                      <div className="min-w-0 truncate">
                        <span className="font-medium text-[var(--ovs-ink)]">{row.name}</span>
                        <span className="text-[11.5px] text-[var(--ovs-ink2)] ml-2 hidden sm:inline">
                          {row.hint}
                        </span>
                      </div>
                      <span className="tabular-nums text-[var(--ovs-ink2)] shrink-0">
                        <strong className="text-[var(--ovs-ink)] font-medium">
                          {row.count.toLocaleString()}
                        </strong>{" "}
                        ({row.share}%)
                      </span>
                    </div>
                    <div className="h-1.5 sm:h-2 rounded-full bg-[var(--ovs-ink)]/8 overflow-hidden">
                      <motion.div
                        initial={prefersReducedMotion ? false : { scaleX: 0 }}
                        animate={{ scaleX: 1 }}
                        transition={{
                          duration: 0.5,
                          delay: prefersReducedMotion ? 0 : idx * 0.05,
                          ease: [0.22, 1, 0.36, 1],
                        }}
                        style={{
                          width: `${row.share}%`,
                          transformOrigin: "left",
                        }}
                        className={`h-full rounded-full ${
                          idx === 0 ? "bg-[var(--ovs-accent)]" : "bg-[var(--ovs-accent)]/60"
                        }`}
                      />
                    </div>
                  </div>
                ))}
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Quiet 3-metric rollup footer inside the frame */}
        <div className="grid grid-cols-3 gap-2 sm:gap-3 pt-2.5 sm:pt-3.5 lg:pt-4 border-t border-[var(--ovs-line)]">
          <div>
            <p className="text-[10.5px] sm:text-[11px] text-[var(--ovs-ink2)]">Total clicks</p>
            <p className="text-[15px] sm:text-[17px] lg:text-[18px] font-semibold tabular-nums text-[var(--ovs-ink)] mt-0.5">
              3,984
            </p>
          </div>
          <div>
            <p className="text-[10.5px] sm:text-[11px] text-[var(--ovs-ink2)]">Human</p>
            <p className="text-[15px] sm:text-[17px] lg:text-[18px] font-semibold tabular-nums text-[var(--ovs-accent)] mt-0.5">
              94.2%
            </p>
          </div>
          <div>
            <p className="text-[10.5px] sm:text-[11px] text-[var(--ovs-ink2)]">Bot filtered</p>
            <p className="text-[15px] sm:text-[17px] lg:text-[18px] font-semibold tabular-nums text-[var(--ovs-ink)] mt-0.5">
              231
            </p>
          </div>
        </div>
      </div>
    </motion.div>
  );
}

export function AnalyticsGate({
  mode,
  planName = "free",
  onRetry,
  retrying = false,
}: AnalyticsGateProps) {
  const prefersReducedMotion = useReducedMotion();
  const isSignedOut = mode === "signed-out";
  const isNoLinks = mode === "no-links";
  const isNoClicks = mode === "no-clicks";
  const isError = mode === "error";
  const isFreePlan = planName === "free" || planName === "guest";
  const formattedPlan = planName.charAt(0).toUpperCase() + planName.slice(1).toLowerCase();

  const statusLine = isSignedOut
    ? "Analytics locked · Sign in required"
    : isNoLinks
    ? "No links yet"
    : isNoClicks
    ? "Waiting for first click"
    : isError
    ? "Temporary issue"
    : `${formattedPlan} plan · Upgrade to unlock`;

  const headline = isSignedOut
    ? "Sign in to view analytics"
    : isNoLinks
    ? "Create your first link"
    : isNoClicks
    ? "No clicks recorded yet"
    : isError
    ? "Couldn't load analytics"
    : "Unlock full link analytics";

  const description = isSignedOut
    ? "Track daily clicks, traffic sources, devices, and bot filtering across every short link."
    : isNoLinks
    ? "Shorten your first URL to unlock daily click timelines, referrer attribution, device breakdowns, and bot filtering."
    : isNoClicks
    ? "Share one of your short links to start seeing click timelines, traffic sources, and device breakdowns here."
    : isError
    ? "We couldn't reach the analytics service right now. Your short links and redirects are unaffected."
    : `Your ${formattedPlan} plan covers fast redirects. Upgrade to Starter or higher for timeline rollups, referrers, and device breakdowns.`;

  const previewBadge = isNoLinks
    ? "Ready when you are"
    : isNoClicks
    ? "Preview"
    : isError
    ? "Sample view"
    : "Locked";

  const previewSubLabel =
    isNoLinks || isNoClicks || isError ? "Live once clicks arrive" : "Starter & higher";

  return (
    <div className="relative flex-1 w-full min-h-0 flex flex-col justify-center overflow-x-clip">
      {/* Subtle masked dot-matrix horizon matching StatusView (404 page) */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-0 opacity-[0.42] dark:opacity-[0.26]"
        style={{
          contain: "layout style paint",
          backgroundImage:
            "radial-gradient(color-mix(in srgb, var(--ovs-ink) 16%, transparent) 1px, transparent 1px)",
          backgroundSize: "28px 28px",
          maskImage:
            "radial-gradient(ellipse 74% 64% at 50% 48%, #000 0%, transparent 78%)",
          WebkitMaskImage:
            "radial-gradient(ellipse 74% 64% at 50% 48%, #000 0%, transparent 78%)",
        }}
      />

      {/* Architectural botanical watermark matching StatusView (404 page) */}
      <div
        aria-hidden="true"
        style={{ contain: "layout style paint" }}
        className="pointer-events-none fixed -right-24 -top-16 md:-right-16 md:top-1/2 md:-translate-y-1/2 z-0 text-[var(--ovs-accent)] opacity-[0.06] dark:opacity-[0.08] select-none"
      >
        <BrandMark className="w-[340px] h-[340px] sm:w-[460px] sm:h-[460px] lg:w-[620px] lg:h-[620px]" />
      </div>

      {/* Main open editorial asymmetric layout */}
      <div className="relative z-10 w-full flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3.5 sm:gap-6 lg:gap-14 py-1 sm:py-3 lg:py-4">
        {/* Left — Open editorial typography directly on the canvas (zero box/card) */}
        <motion.section
          initial={prefersReducedMotion ? false : { opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
          className="w-full max-w-[500px] space-y-2.5 sm:space-y-4 lg:space-y-6 text-left shrink-0"
        >
          {/* Quiet live status line */}
          <div className="inline-flex items-center gap-1.5 sm:gap-2 text-[11.5px] sm:text-[13px] font-medium">
            <span
              className="inline-block w-1.5 h-1.5 sm:w-2 sm:h-2 rounded-full bg-[var(--ovs-accent)]"
              aria-hidden="true"
            />
            <span className="text-[var(--ovs-ink2)]">
              {statusLine}
            </span>
          </div>

          {/* Monumental headline with subtle gradient matching 404 tone */}
          <div className="space-y-1.5 sm:space-y-3">
            <h1
              className="text-[clamp(27px,7.2vw,34px)] sm:text-[42px] lg:text-[54px] font-semibold tracking-[-0.036em] leading-[1.08] pb-[0.14em] -mb-[0.14em]"
              style={{
                background:
                  "linear-gradient(180deg, var(--ovs-ink) 0%, var(--ovs-ink) 58%, color-mix(in srgb, var(--ovs-accent) 78%, var(--ovs-ink)) 100%)",
                WebkitBackgroundClip: "text",
                backgroundClip: "text",
                color: "transparent",
              }}
            >
              {headline}
            </h1>
            <p className="text-[12.5px] sm:text-[15px] lg:text-[16px] leading-snug sm:leading-relaxed text-[var(--ovs-ink2)] max-w-[44ch]">
              {description}
            </p>
          </div>

          {/* Hairline included-signals row (hidden on narrow mobile to guarantee one-view fit) */}
          <div className="hidden sm:flex flex-wrap items-center gap-x-5 gap-y-2 py-2.5 lg:py-3 border-y border-[var(--ovs-line)] text-[12.5px] lg:text-[13px] text-[var(--ovs-ink2)]">
            {INCLUDED_SIGNALS.map((item) => (
              <span key={item} className="inline-flex items-center gap-1.5 whitespace-nowrap">
                <ShieldCheck className="w-3.5 h-3.5 text-[var(--ovs-accent)] shrink-0" aria-hidden="true" />
                <span>{item}</span>
              </span>
            ))}
          </div>

          {/* Primary & secondary CTAs — side-by-side on mobile to stay in one viewport */}
          <div className="grid grid-cols-2 sm:flex sm:flex-row sm:items-center gap-2 sm:gap-3 pt-0.5">
            {isSignedOut ? (
              <>
                <Link
                  href="/login?next=/analytics"
                  className="h-10 sm:h-11 lg:h-12 px-3 sm:px-6 lg:px-7 rounded-full bg-[var(--ovs-ink)] text-[var(--ovs-paper)] text-[12.5px] sm:text-[14px] font-semibold inline-flex items-center justify-center gap-1.5 sm:gap-2 hover:opacity-90 transition-opacity focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ovs-accent)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--ovs-paper)] whitespace-nowrap"
                >
                  <LogIn className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" aria-hidden="true" />
                  <span className="sm:hidden">Sign in</span>
                  <span className="hidden sm:inline">Sign in with Google</span>
                </Link>
                <Link
                  href="/#pricing"
                  className="h-10 sm:h-11 lg:h-12 px-3 sm:px-6 lg:px-7 rounded-full border border-[var(--ovs-line)] text-[var(--ovs-ink)] text-[12.5px] sm:text-[14px] font-medium inline-flex items-center justify-center gap-1.5 sm:gap-2 hover:bg-[var(--ovs-ink)]/5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ovs-accent)] whitespace-nowrap"
                >
                  <Sparkles className="w-3.5 h-3.5 sm:w-4 sm:h-4 opacity-75 shrink-0" aria-hidden="true" />
                  <span>View Plans</span>
                </Link>
              </>
            ) : isNoLinks ? (
              <>
                <Link
                  href="/app"
                  className="h-10 sm:h-11 lg:h-12 px-3 sm:px-6 lg:px-7 rounded-full bg-[var(--ovs-ink)] text-[var(--ovs-paper)] text-[12.5px] sm:text-[14px] font-semibold inline-flex items-center justify-center gap-1.5 sm:gap-2 hover:opacity-90 transition-opacity focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ovs-accent)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--ovs-paper)] whitespace-nowrap"
                >
                  <Link2 className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" aria-hidden="true" />
                  <span className="sm:hidden">Create link</span>
                  <span className="hidden sm:inline">Create your first link</span>
                </Link>
                {isFreePlan ? (
                  <Link
                    href="/#pricing"
                    className="h-10 sm:h-11 lg:h-12 px-3 sm:px-6 lg:px-7 rounded-full border border-[var(--ovs-line)] text-[var(--ovs-ink)] text-[12.5px] sm:text-[14px] font-medium inline-flex items-center justify-center gap-1.5 sm:gap-2 hover:bg-[var(--ovs-ink)]/5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ovs-accent)] whitespace-nowrap"
                  >
                    <Sparkles className="w-3.5 h-3.5 sm:w-4 sm:h-4 opacity-75 shrink-0" aria-hidden="true" />
                    <span>View Plans</span>
                  </Link>
                ) : (
                  <Link
                    href="/dashboard"
                    className="h-10 sm:h-11 lg:h-12 px-3 sm:px-6 lg:px-7 rounded-full border border-[var(--ovs-line)] text-[var(--ovs-ink)] text-[12.5px] sm:text-[14px] font-medium inline-flex items-center justify-center gap-1.5 sm:gap-2 hover:bg-[var(--ovs-ink)]/5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ovs-accent)] whitespace-nowrap"
                  >
                    <LayoutDashboard className="w-3.5 h-3.5 sm:w-4 sm:h-4 opacity-75 shrink-0" aria-hidden="true" />
                    <span>Dashboard</span>
                  </Link>
                )}
              </>
            ) : isNoClicks ? (
              <>
                <Link
                  href="/dashboard"
                  className="h-10 sm:h-11 lg:h-12 px-3 sm:px-6 lg:px-7 rounded-full bg-[var(--ovs-ink)] text-[var(--ovs-paper)] text-[12.5px] sm:text-[14px] font-semibold inline-flex items-center justify-center gap-1.5 sm:gap-2 hover:opacity-90 transition-opacity focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ovs-accent)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--ovs-paper)] whitespace-nowrap"
                >
                  <LayoutDashboard className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" aria-hidden="true" />
                  <span>Open Dashboard</span>
                </Link>
                <Link
                  href="/app"
                  className="h-10 sm:h-11 lg:h-12 px-3 sm:px-6 lg:px-7 rounded-full border border-[var(--ovs-line)] text-[var(--ovs-ink)] text-[12.5px] sm:text-[14px] font-medium inline-flex items-center justify-center gap-1.5 sm:gap-2 hover:bg-[var(--ovs-ink)]/5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ovs-accent)] whitespace-nowrap"
                >
                  <Link2 className="w-3.5 h-3.5 sm:w-4 sm:h-4 opacity-75 shrink-0" aria-hidden="true" />
                  <span>Create a Link</span>
                </Link>
              </>
            ) : isError ? (
              <>
                <button
                  type="button"
                  onClick={onRetry}
                  disabled={retrying}
                  className="h-10 sm:h-11 lg:h-12 px-3 sm:px-6 lg:px-7 rounded-full bg-[var(--ovs-ink)] text-[var(--ovs-paper)] text-[12.5px] sm:text-[14px] font-semibold inline-flex items-center justify-center gap-1.5 sm:gap-2 hover:opacity-90 transition-opacity cursor-pointer disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ovs-accent)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--ovs-paper)] whitespace-nowrap"
                >
                  <RefreshCw className={`w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0 ${retrying ? "animate-spin" : ""}`} aria-hidden="true" />
                  <span>{retrying ? "Retrying…" : "Try again"}</span>
                </button>
                <Link
                  href="/dashboard"
                  className="h-10 sm:h-11 lg:h-12 px-3 sm:px-6 lg:px-7 rounded-full border border-[var(--ovs-line)] text-[var(--ovs-ink)] text-[12.5px] sm:text-[14px] font-medium inline-flex items-center justify-center gap-1.5 sm:gap-2 hover:bg-[var(--ovs-ink)]/5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ovs-accent)] whitespace-nowrap"
                >
                  <LayoutDashboard className="w-3.5 h-3.5 sm:w-4 sm:h-4 opacity-75 shrink-0" aria-hidden="true" />
                  <span>Dashboard</span>
                </Link>
              </>
            ) : (
              <>
                <Link
                  href="/#pricing"
                  className="h-10 sm:h-11 lg:h-12 px-3 sm:px-6 lg:px-7 rounded-full bg-[var(--ovs-ink)] text-[var(--ovs-paper)] text-[12.5px] sm:text-[14px] font-semibold inline-flex items-center justify-center gap-1.5 sm:gap-2 hover:opacity-90 transition-opacity focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ovs-accent)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--ovs-paper)] whitespace-nowrap"
                >
                  <span>View Plans</span>
                  <ArrowRight className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" aria-hidden="true" />
                </Link>
                <Link
                  href="/dashboard"
                  className="h-10 sm:h-11 lg:h-12 px-3 sm:px-6 lg:px-7 rounded-full border border-[var(--ovs-line)] text-[var(--ovs-ink)] text-[12.5px] sm:text-[14px] font-medium inline-flex items-center justify-center gap-1.5 sm:gap-2 hover:bg-[var(--ovs-ink)]/5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ovs-accent)] whitespace-nowrap"
                >
                  <LayoutDashboard className="w-3.5 h-3.5 sm:w-4 sm:h-4 opacity-75 shrink-0" aria-hidden="true" />
                  <span className="sm:hidden">Dashboard</span>
                  <span className="hidden sm:inline">Back to Dashboard</span>
                </Link>
              </>
            )}
          </div>
        </motion.section>

        {/* Right — Interactive Aceternity preview showcase */}
        <div className="w-full lg:w-auto lg:flex-1 flex justify-center lg:justify-end">
          <AnalyticsPreviewCard
            badgeLabel={previewBadge}
            showLock={isSignedOut || mode === "upgrade"}
            subLabel={previewSubLabel}
          />
        </div>
      </div>
    </div>
  );
}
