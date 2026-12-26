"use client";

import * as React from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  AnimatePresence,
  motion,
  useReducedMotion,
} from "framer-motion";
import {
  AlertTriangle,
  ArrowRight,
  ArrowUpRight,
  Check,
  Code2,
  Copy,
  CreditCard,
  ExternalLink,
  Lock,
  Moon,
  Pause,
  Play,
  RotateCcw,
  ShieldCheck,
  Sun,
} from "lucide-react";
import { BrandMark } from "@/components/ui/BrandMark";
import { StudioFooter } from "@/components/shell/StudioFooter";
import { useTheme } from "@/components/providers/ThemeProvider";

const DEFAULT_DURATION_MS = 2600;
const EMPTY_SUBSCRIBE = () => () => {};

const LEGAL_LINKS = [
  { href: "/terms", label: "Terms" },
  { href: "/privacy", label: "Privacy" },
  { href: "/policies", label: "Policies" },
];

const HANDOFF_STEPS = [
  { id: "verify", label: "Verify URL", threshold: 0 },
  { id: "route", label: "Route check", threshold: 0.35 },
  { id: "open", label: "Open link", threshold: 0.78 },
] as const;

function sanitizeDestination(raw: string): {
  valid: boolean;
  href: string;
  origin: string;
  host: string;
  pathPreview: string;
  isHttps: boolean;
} {
  if (!raw) {
    return {
      valid: false,
      href: "",
      origin: "",
      host: "External destination",
      pathPreview: "",
      isHttps: false,
    };
  }
  try {
    const parsed = new URL(raw);
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
      return {
        valid: false,
        href: "",
        origin: "",
        host: "Invalid URL",
        pathPreview: "",
        isHttps: false,
      };
    }
    const path = `${parsed.pathname === "/" ? "" : parsed.pathname}${parsed.search}`;
    return {
      valid: true,
      href: parsed.toString(),
      origin: parsed.origin,
      host: parsed.hostname.replace(/^www\./, ""),
      pathPreview: path.length > 44 ? `${path.slice(0, 44)}…` : path,
      isHttps: parsed.protocol === "https:",
    };
  } catch {
    return {
      valid: false,
      href: "",
      origin: "",
      host: "Invalid URL",
      pathPreview: "",
      isHttps: false,
    };
  }
}

export interface RedirectExperienceProps {
  /** Override destination URL (useful for server-passed props or previews). */
  dest?: string;
  /** Optional short slug shown as the origin node (e.g. "launch"). */
  slug?: string;
  /** Countdown duration in ms before handoff. */
  durationMs?: number;
  /** Preview mode prevents actual window navigation and offers Replay. */
  preview?: boolean;
}

export function RedirectExperience({
  dest: propDest,
  slug: propSlug,
  durationMs = DEFAULT_DURATION_MS,
  preview = false,
}: RedirectExperienceProps) {
  const searchParams = useSearchParams();
  const { resolvedTheme, toggleTheme } = useTheme();
  const prefersReducedMotion = useReducedMotion();
  const mounted = React.useSyncExternalStore(
    EMPTY_SUBSCRIBE,
    () => true,
    () => false,
  );

  const rawDest =
    propDest ||
    searchParams.get("dest") ||
    (preview ? "https://hdhub4u.eat/" : "");
  const slug = propSlug || searchParams.get("slug") || "";
  const target = React.useMemo(() => sanitizeDestination(rawDest), [rawDest]);

  const [paused, setPaused] = React.useState(false);
  const [phase, setPhase] = React.useState<0 | 1 | 2>(0);
  const [handoff, setHandoff] = React.useState(false);
  const [copied, setCopied] = React.useState(false);
  const [runKey, setRunKey] = React.useState(0);

  const elapsedRef = React.useRef(0);
  const lastFrameRef = React.useRef<number | null>(null);
  const lastSecTextRef = React.useRef("");
  const redirectedRef = React.useRef(false);
  const phaseRef = React.useRef<0 | 1 | 2>(0);
  const railRef = React.useRef<HTMLDivElement | null>(null);
  const countdownRef = React.useRef<HTMLSpanElement | null>(null);

  // Preconnect destination origin during countdown so final handoff feels instant
  React.useEffect(() => {
    if (!mounted || !target.valid || !target.origin || preview) return;
    const preconnect = document.createElement("link");
    preconnect.rel = "preconnect";
    preconnect.href = target.origin;
    preconnect.crossOrigin = "anonymous";

    const dns = document.createElement("link");
    dns.rel = "dns-prefetch";
    dns.href = target.origin;

    document.head.appendChild(dns);
    document.head.appendChild(preconnect);
    return () => {
      dns.remove();
      preconnect.remove();
    };
  }, [mounted, target.valid, target.origin, preview]);

  // Redirect invalid/missing destination immediately in real mode
  React.useEffect(() => {
    if (!mounted || preview) return;
    if (!target.valid) {
      window.location.replace("/expired");
    }
  }, [mounted, preview, target.valid]);

  // Zero-re-render GPU requestAnimationFrame progress loop with tab-visibility throttling
  React.useEffect(() => {
    if (!mounted || !target.valid || paused || handoff) {
      lastFrameRef.current = null;
      return;
    }

    let rafId = 0;
    let cancelled = false;

    const applyProgressDom = (nextProgress: number) => {
      if (railRef.current) {
        railRef.current.style.transform = `scaleX(${nextProgress})`;
      }
      const nextSecText = `${Math.max(0, ((1 - nextProgress) * durationMs) / 1000).toFixed(1)}s`;
      if (nextSecText !== lastSecTextRef.current) {
        lastSecTextRef.current = nextSecText;
        if (countdownRef.current) {
          countdownRef.current.textContent = nextSecText;
        }
      }
      const nextPhase: 0 | 1 | 2 = nextProgress < 0.35 ? 0 : nextProgress < 0.78 ? 1 : 2;
      if (nextPhase !== phaseRef.current) {
        phaseRef.current = nextPhase;
        setPhase(nextPhase);
      }
    };

    const tick = (now: number) => {
      if (cancelled) return;
      if (document.hidden) {
        lastFrameRef.current = null;
        return;
      }
      if (lastFrameRef.current === null) {
        lastFrameRef.current = now;
      }
      const delta = Math.min(250, now - lastFrameRef.current);
      lastFrameRef.current = now;

      elapsedRef.current = Math.min(durationMs, elapsedRef.current + delta);
      const nextProgress = elapsedRef.current / durationMs;
      applyProgressDom(nextProgress);

      if (nextProgress >= 1) {
        if (preview) {
          setHandoff(true);
          return;
        }
        if (!redirectedRef.current) {
          redirectedRef.current = true;
          setHandoff(true);
          window.setTimeout(() => {
            window.location.replace(target.href);
          }, 220);
        }
        return;
      }

      rafId = window.requestAnimationFrame(tick);
    };

    const onVisibilityChange = () => {
      if (document.hidden) {
        window.cancelAnimationFrame(rafId);
        lastFrameRef.current = null;
      } else if (!cancelled && !redirectedRef.current) {
        lastFrameRef.current = null;
        rafId = window.requestAnimationFrame(tick);
      }
    };

    applyProgressDom(elapsedRef.current / durationMs);
    document.addEventListener("visibilitychange", onVisibilityChange);
    if (!document.hidden) {
      rafId = window.requestAnimationFrame(tick);
    }

    return () => {
      cancelled = true;
      window.cancelAnimationFrame(rafId);
      document.removeEventListener("visibilitychange", onVisibilityChange);
      lastFrameRef.current = null;
    };
  }, [mounted, target.valid, target.href, paused, handoff, durationMs, preview, runKey]);

  const handleOpenNow = () => {
    if (!target.valid) return;
    if (preview) {
      elapsedRef.current = durationMs;
      phaseRef.current = 2;
      setPhase(2);
      if (railRef.current) railRef.current.style.transform = "scaleX(1)";
      if (countdownRef.current) countdownRef.current.textContent = "0.0s";
      setHandoff(true);
      return;
    }
    redirectedRef.current = true;
    setHandoff(true);
    window.setTimeout(() => {
      window.location.replace(target.href);
    }, 120);
  };

  const handleReplay = () => {
    elapsedRef.current = 0;
    lastFrameRef.current = null;
    lastSecTextRef.current = "";
    redirectedRef.current = false;
    phaseRef.current = 0;
    setPhase(0);
    if (railRef.current) railRef.current.style.transform = "scaleX(0)";
    if (countdownRef.current) {
      countdownRef.current.textContent = `${(durationMs / 1000).toFixed(1)}s`;
    }
    setHandoff(false);
    setPaused(false);
    setRunKey((k) => k + 1);
  };

  const handleCopy = async () => {
    if (!target.valid) return;
    try {
      await navigator.clipboard.writeText(target.href);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      // Ignore clipboard permission errors
    }
  };

  const initialRemainingSec = (durationMs / 1000).toFixed(1);
  const statusLabel = handoff
    ? preview
      ? "Handoff simulated"
      : "Redirecting now…"
    : paused
      ? "Redirect paused"
      : phase === 0
        ? "Verifying destination"
        : phase === 1
          ? "Preparing secure handoff"
          : "Opening destination";

  return (
    <div
      className="relative h-svh supports-[height:100dvh]:h-dvh w-full overflow-hidden flex flex-col bg-[var(--ovs-paper)] text-[var(--ovs-ink)]"
    >
      {/* Masked dot-matrix atmospheric horizon */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-0 opacity-[0.42] dark:opacity-[0.26]"
        style={{
          backgroundImage:
            "radial-gradient(color-mix(in srgb, var(--ovs-ink) 16%, transparent) 1px, transparent 1px)",
          backgroundSize: "26px 26px",
          maskImage:
            "radial-gradient(ellipse 78% 68% at 50% 48%, #000 0%, transparent 82%)",
          WebkitMaskImage:
            "radial-gradient(ellipse 78% 68% at 50% 48%, #000 0%, transparent 82%)",
        }}
      />

      {/* Slow-turning architectural BrandMark watermark (compositor-isolated) */}
      <motion.div
        aria-hidden="true"
        animate={prefersReducedMotion ? undefined : { rotate: 360 }}
        transition={{ duration: 90, repeat: Infinity, ease: "linear" }}
        style={{ contain: "layout style paint", willChange: "transform" }}
        className="pointer-events-none fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 z-0 text-[var(--ovs-accent)] opacity-[0.048] dark:opacity-[0.068] select-none"
      >
        <BrandMark className="w-[380px] h-[380px] sm:w-[560px] sm:h-[560px] lg:w-[700px] lg:h-[700px]" />
      </motion.div>

      {/* Top header — full edge-to-edge, transparent so background flows seamlessly */}
      <header className="relative z-20 w-full px-4 sm:px-6 lg:px-10 pt-3 pb-2 sm:py-3.5 flex items-center justify-between gap-2 shrink-0 border-b border-[var(--ovs-line)]/50 bg-transparent">
        <Link
          href="/"
          target="_blank"
          rel="noopener noreferrer"
          className="justify-self-start inline-flex items-center gap-2 font-semibold tracking-tight text-[16px] text-[var(--ovs-ink)] shrink-0"
        >
          <BrandMark className="w-5 h-5 text-[var(--ovs-accent)]" />
          <span>XURL</span>
        </Link>

        {/* Desktop quick links — exact viewport center across all screens */}
        <nav
          aria-label="Quick links"
          className="hidden md:flex md:absolute md:left-1/2 md:-translate-x-1/2 items-center gap-1 text-[13px] text-[var(--ovs-ink2)]"
        >
          <Link
            href="/pricing"
            target="_blank"
            rel="noopener noreferrer"
            className="px-3 py-1.5 rounded-full hover:text-[var(--ovs-ink)] hover:bg-[var(--ovs-ink)]/5 transition-colors whitespace-nowrap"
          >
            Pricing
          </Link>
          <Link
            href="/api-docs"
            target="_blank"
            rel="noopener noreferrer"
            className="px-3 py-1.5 rounded-full hover:text-[var(--ovs-ink)] hover:bg-[var(--ovs-ink)]/5 transition-colors whitespace-nowrap"
          >
            API Docs
          </Link>
          <Link
            href="/terms"
            target="_blank"
            rel="noopener noreferrer"
            className="px-3 py-1.5 rounded-full hover:text-[var(--ovs-ink)] hover:bg-[var(--ovs-ink)]/5 transition-colors whitespace-nowrap"
          >
            Terms
          </Link>
        </nav>

        <div className="justify-self-end flex items-center gap-1.5 sm:gap-2 shrink-0">
          {preview ? (
            <span className="inline-flex items-center gap-1.5 h-8 px-2.5 sm:px-3 rounded-full border border-[var(--ovs-accent)]/35 bg-[var(--ovs-accent)]/10 text-[11px] sm:text-[11.5px] font-medium text-[var(--ovs-accent)] whitespace-nowrap">
              <span className="w-1.5 h-1.5 rounded-full bg-[var(--ovs-accent)]" />
              Preview
            </span>
          ) : null}

          <button
            type="button"
            onClick={(e) => toggleTheme(e)}
            aria-label={resolvedTheme === "dark" ? "Switch to daylight" : "Switch to dusk"}
            className="w-9 h-9 rounded-full inline-flex items-center justify-center border border-[var(--ovs-line)] bg-[var(--ovs-paper)]/75 backdrop-blur-md text-[var(--ovs-ink)] hover:bg-[var(--ovs-ink)]/5 transition-colors cursor-pointer"
          >
            <span key={resolvedTheme} className="xurl-theme-icon">
              {resolvedTheme === "dark" ? (
                <Sun className="w-4 h-4" />
              ) : (
                <Moon className="w-4 h-4" />
              )}
            </span>
          </button>

          <Link
            href="/app"
            target="_blank"
            rel="noopener noreferrer"
            className="hidden sm:inline-flex items-center h-9 px-4 rounded-full bg-[var(--ovs-ink)] text-[var(--ovs-paper)] text-[12.5px] font-medium hover:opacity-90 transition-opacity whitespace-nowrap"
          >
            Create short link
          </Link>
        </div>
      </header>

      {/* Main full-bleed responsive layout (distributes vertical space purposefully on mobile) */}
      <main className="relative z-10 flex-1 min-h-0 w-full max-w-5xl mx-auto px-5 sm:px-8 flex flex-col justify-between md:justify-center gap-4 md:gap-0 py-2 md:py-0">
        {/* Upper-mid live handoff stepper (gives mobile balanced top density without a card) */}
        <div className="w-full max-w-md md:max-w-lg mx-auto shrink-0 pt-1 md:pt-0 md:mb-10">
          <div className="grid grid-cols-3 gap-2 py-2.5 border-y border-[var(--ovs-line)]/85">
            {HANDOFF_STEPS.map((step, i) => {
              const done = handoff || phase > i;
              const active = !done && phase === i;
              return (
                <div
                  key={step.id}
                  className={`flex items-center justify-center gap-1.5 text-[11px] sm:text-[12px] font-medium transition-colors ${
                    done || active
                      ? "text-[var(--ovs-ink)]"
                      : "text-[var(--ovs-ink2)] opacity-60"
                  }`}
                >
                  <span
                    className={`w-4 h-4 rounded-full inline-flex items-center justify-center text-[9.5px] font-mono shrink-0 transition-colors ${
                      done
                        ? "bg-[var(--ovs-accent)] text-[var(--ovs-paper)]"
                        : active
                          ? "border border-[var(--ovs-accent)] text-[var(--ovs-accent)] bg-[var(--ovs-accent)]/10"
                          : "border border-[var(--ovs-line)] text-[var(--ovs-ink2)]"
                    }`}
                  >
                    {done ? <Check className="w-2.5 h-2.5" strokeWidth={3} /> : i + 1}
                  </span>
                  <span className="truncate">{step.label}</span>
                </div>
              );
            })}
          </div>
          <div className="mt-2 flex items-center justify-center gap-1.5 text-[11px] sm:text-[11.5px] text-[var(--ovs-ink2)] md:hidden">
            <ShieldCheck className="w-3.5 h-3.5 text-[var(--ovs-accent)]" aria-hidden="true" />
            <span>
              {target.isHttps
                ? "Encrypted HTTPS redirect · Zero ad trackers"
                : "Unencrypted HTTP target · Review URL carefully"}
            </span>
          </div>
        </div>

        {/* Center hero handoff stage */}
        <AnimatePresence mode="wait">
          <motion.section
            key={handoff ? "handoff" : "active"}
            initial={prefersReducedMotion ? false : { opacity: 0, y: 10, scale: 0.99 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={prefersReducedMotion ? undefined : { opacity: 0, y: -8, scale: 0.99 }}
            transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
            className="w-full max-w-3xl mx-auto flex flex-col items-center text-center my-auto md:my-0"
          >
            {/* Dynamic status eyebrow */}
            <div className="inline-flex items-center gap-2 text-[12px] sm:text-[13px] font-medium text-[var(--ovs-ink2)] mb-2 sm:mb-3">
              <span
                className={`inline-flex rounded-full h-2 w-2 ${
                  paused || handoff ? "" : "animate-pulse"
                } ${
                  target.isHttps
                    ? "bg-[var(--ovs-accent)]"
                    : "bg-amber-600 dark:bg-amber-400"
                }`}
                aria-hidden="true"
              />
              <span>{statusLabel}</span>
              {!handoff ? (
                <span
                  ref={countdownRef}
                  className="font-mono text-[11.5px] tabular-nums opacity-75"
                >
                  {initialRemainingSec}s
                </span>
              ) : null}
            </div>

            {/* Monumental headline */}
            <h1 className="w-full text-[clamp(30px,8vw,58px)] font-semibold tracking-[-0.035em] leading-[1.06] text-[var(--ovs-ink)] break-words">
              {handoff && preview ? "Ready to open" : "Opening"}{" "}
              <span
                style={{
                  background:
                    "linear-gradient(180deg, var(--ovs-ink) 0%, var(--ovs-accent) 100%)",
                  WebkitBackgroundClip: "text",
                  backgroundClip: "text",
                  color: "transparent",
                }}
              >
                {target.host}
              </span>
            </h1>

            {/* Safe truncated path & protocol indicator */}
            <div className="mt-2 sm:mt-3 inline-flex items-center gap-1.5 max-w-full font-mono text-[12px] sm:text-[13px] text-[var(--ovs-ink2)]">
              {target.isHttps ? (
                <Lock className="w-3.5 h-3.5 text-[var(--ovs-accent)] shrink-0" aria-hidden="true" />
              ) : (
                <AlertTriangle className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0" aria-hidden="true" />
              )}
              <span className="truncate">
                {target.isHttps ? "https://" : "http://"}
                <strong className="font-medium text-[var(--ovs-ink)]">{target.host}</strong>
                {target.pathPreview}
              </span>
              <button
                type="button"
                onClick={handleCopy}
                aria-label="Copy destination URL"
                className="w-7 h-7 rounded-full inline-flex items-center justify-center shrink-0 hover:bg-[var(--ovs-ink)]/8 text-[var(--ovs-ink2)] hover:text-[var(--ovs-ink)] transition-colors cursor-pointer"
              >
                {copied ? (
                  <Check className="w-3.5 h-3.5 text-[var(--ovs-accent)]" />
                ) : (
                  <Copy className="w-3.5 h-3.5" />
                )}
              </button>
            </div>

            {/* Dynamic Origin -> Animated Light Conduit -> Destination visualizer */}
            <div className="w-full max-w-lg mt-6 sm:mt-9 mb-6 sm:mb-8">
              <div className="grid grid-cols-[auto_1fr_auto] items-center gap-3 sm:gap-4">
                <div className="flex flex-col items-center sm:flex-row sm:gap-2">
                  <span className="w-8 h-8 rounded-full border border-[var(--ovs-line)] bg-[var(--ovs-card)] inline-flex items-center justify-center shadow-[0_6px_18px_-12px_rgba(16,21,13,0.28)]">
                    <BrandMark className="w-4 h-4 text-[var(--ovs-accent)]" />
                  </span>
                  <span className="mt-1 sm:mt-0 font-mono text-[10.5px] sm:text-[12px] text-[var(--ovs-ink2)] max-w-[84px] sm:max-w-none truncate">
                    {slug ? `/${slug}` : "xurl.eu.cc"}
                  </span>
                </div>

                {/* Animated Progress Rail + Traveling Beam (GPU compositor-only) */}
                <div className="relative h-[2px] w-full rounded-full bg-[var(--ovs-line)] overflow-hidden self-start mt-4 sm:self-center sm:mt-0">
                  <div
                    ref={railRef}
                    className="h-full w-full origin-left bg-[var(--ovs-accent)] will-change-transform"
                    style={{ transform: handoff ? "scaleX(1)" : "scaleX(0)" }}
                  />
                  {!prefersReducedMotion && !paused && !handoff ? (
                    <motion.div
                      aria-hidden="true"
                      style={{ willChange: "transform" }}
                      className="absolute inset-y-[-1px] w-16 bg-gradient-to-r from-transparent via-[var(--ovs-soft)] to-transparent"
                      animate={{ x: ["-120%", "420%"] }}
                      transition={{
                        duration: 1.35,
                        repeat: Infinity,
                        ease: "easeInOut",
                      }}
                    />
                  ) : null}
                </div>

                <div className="flex flex-col items-center sm:flex-row-reverse sm:gap-2">
                  <span className="w-8 h-8 rounded-full border border-[var(--ovs-accent)]/35 bg-[var(--ovs-accent)]/12 text-[var(--ovs-accent)] inline-flex items-center justify-center">
                    <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                  </span>
                  <span className="mt-1 sm:mt-0 font-mono text-[10.5px] sm:text-[12px] text-[var(--ovs-ink2)] max-w-[92px] sm:max-w-[140px] truncate">
                    {target.host}
                  </span>
                </div>
              </div>
            </div>

            {/* Interactive Actions */}
            <div className="flex items-center justify-center gap-2.5 w-full sm:w-auto">
              <button
                type="button"
                onClick={handleOpenNow}
                className="flex-1 sm:flex-none h-11 px-5 sm:px-6 rounded-full bg-[var(--ovs-ink)] text-[var(--ovs-paper)] text-[14px] font-semibold inline-flex items-center justify-center gap-2 hover:opacity-90 transition-opacity cursor-pointer whitespace-nowrap"
              >
                <span>Open now</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>

              {handoff && preview ? (
                <button
                  type="button"
                  onClick={handleReplay}
                  className="flex-1 sm:flex-none h-11 px-4 sm:px-5 rounded-full border border-[var(--ovs-line)] bg-[var(--ovs-paper)]/70 text-[var(--ovs-ink)] text-[14px] font-medium inline-flex items-center justify-center gap-2 hover:bg-[var(--ovs-ink)]/5 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Replay</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setPaused((p) => !p)}
                  className="flex-1 sm:flex-none h-11 px-4 sm:px-5 rounded-full border border-[var(--ovs-line)] bg-[var(--ovs-paper)]/70 text-[var(--ovs-ink)] text-[14px] font-medium inline-flex items-center justify-center gap-2 hover:bg-[var(--ovs-ink)]/5 transition-colors cursor-pointer whitespace-nowrap"
                >
                  {paused ? (
                    <>
                      <Play className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Resume</span>
                    </>
                  ) : (
                    <>
                      <Pause className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Pause</span>
                    </>
                  )}
                </button>
              )}
            </div>

            {/* Subtle growth line on desktop */}
            <p className="hidden md:block mt-9 text-[12.5px] text-[var(--ovs-ink2)]">
              Powered by{" "}
              <Link
                href="/"
                target="_blank"
                rel="noopener noreferrer"
                className="font-semibold text-[var(--ovs-ink)] hover:text-[var(--ovs-accent)] transition-colors"
              >
                XURL
              </Link>
              <span className="mx-2 opacity-40">·</span>
              <Link
                href="/app"
                target="_blank"
                rel="noopener noreferrer"
                className="hover:text-[var(--ovs-ink)] underline underline-offset-4 decoration-[var(--ovs-line)] hover:decoration-[var(--ovs-accent)] transition-colors"
              >
                Create your own short links
              </Link>
            </p>
          </motion.section>
        </AnimatePresence>

        {/* Bottom open hairline resource strip (uses lower mobile viewport intentionally — NO card box) */}
        <section
          aria-label="Explore XURL"
          className="md:hidden w-full shrink-0 border-t border-[var(--ovs-line)] pt-2.5 pb-1"
        >
          <div className="grid grid-cols-2 divide-x divide-[var(--ovs-line)]">
            <Link
              href="/pricing"
              target="_blank"
              rel="noopener noreferrer"
              className="group pr-3 py-1.5 flex items-start justify-between gap-2 text-left"
            >
              <div className="min-w-0">
                <p className="inline-flex items-center gap-1.5 text-[12.5px] font-semibold text-[var(--ovs-ink)] group-hover:text-[var(--ovs-accent)] transition-colors">
                  <CreditCard className="w-3.5 h-3.5 text-[var(--ovs-accent)] shrink-0" />
                  <span>Pricing</span>
                </p>
                <p className="text-[11px] text-[var(--ovs-ink2)] truncate mt-0.5">
                  Permanent links & stats
                </p>
              </div>
              <ArrowUpRight className="w-3.5 h-3.5 text-[var(--ovs-ink2)] shrink-0 mt-0.5" />
            </Link>

            <Link
              href="/api-docs"
              target="_blank"
              rel="noopener noreferrer"
              className="group pl-3 py-1.5 flex items-start justify-between gap-2 text-left"
            >
              <div className="min-w-0">
                <p className="inline-flex items-center gap-1.5 text-[12.5px] font-semibold text-[var(--ovs-ink)] group-hover:text-[var(--ovs-accent)] transition-colors">
                  <Code2 className="w-3.5 h-3.5 text-[var(--ovs-accent)] shrink-0" />
                  <span>API Docs</span>
                </p>
                <p className="text-[11px] text-[var(--ovs-ink2)] truncate mt-0.5">
                  REST API v1 quickstart
                </p>
              </div>
              <ArrowUpRight className="w-3.5 h-3.5 text-[var(--ovs-ink2)] shrink-0 mt-0.5" />
            </Link>
          </div>
        </section>
      </main>

      {/* Mobile & tablet open legal footer */}
      <footer className="md:hidden relative z-10 w-full px-5 pt-2.5 pb-[max(0.875rem,env(safe-area-inset-bottom))] border-t border-[var(--ovs-line)] flex items-center justify-between gap-3 text-[11.5px] text-[var(--ovs-ink2)] shrink-0">
        <Link
          href="/"
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 text-[var(--ovs-ink)] font-semibold tracking-tight shrink-0"
        >
          <BrandMark className="w-3.5 h-3.5 text-[var(--ovs-accent)]" />
          <span>XURL</span>
        </Link>
        <nav
          aria-label="Legal policies"
          className="flex items-center gap-3.5"
        >
          {LEGAL_LINKS.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-[var(--ovs-ink)] transition-colors whitespace-nowrap"
            >
              {item.label}
            </Link>
          ))}
        </nav>
      </footer>

      {/* Desktop StudioFooter */}
      <StudioFooter fitViewport footerLinksNewTab />
    </div>
  );
}
