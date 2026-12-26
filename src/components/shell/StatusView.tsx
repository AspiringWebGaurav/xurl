"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { motion, useReducedMotion } from "framer-motion";
import { ArrowRight, ArrowUpRight, Home } from "lucide-react";
import { AppShell } from "@/components/shell/AppShell";
import { BrandMark } from "@/components/ui/BrandMark";

export interface StatusAction {
  href: string;
  label: string;
}

export interface StatusViewProps {
  variant: "not-found" | "expired";
  code: string;
  title: string;
  description: string;
  showRequestedPath?: boolean;
  primaryAction: StatusAction;
  secondaryAction: StatusAction;
  quickLinks?: StatusAction[];
}

const LEGAL_LINKS: StatusAction[] = [
  { href: "/terms", label: "Terms" },
  { href: "/privacy", label: "Privacy" },
  { href: "/policies", label: "Policies" },
  { href: "/policies#acceptable-use", label: "Acceptable use" },
];

const emptySubscribe = () => () => {};

export function StatusView({
  variant,
  code,
  title,
  description,
  showRequestedPath = false,
  primaryAction,
  secondaryAction,
  quickLinks = [],
}: StatusViewProps) {
  const pathname = usePathname();
  const prefersReducedMotion = useReducedMotion();
  const mounted = React.useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false,
  );

  const isExpired = variant === "expired";
  const displayPath =
    mounted && pathname && pathname !== "/"
      ? pathname.length > 36
        ? `${pathname.slice(0, 36)}…`
        : pathname
      : null;

  return (
    <AppShell fitViewport maxWidth="max-w-6xl" footerLinksNewTab>
      {/* Open full-bleed webpage canvas — zero card, zero box border, zero pointer-tracking overhead */}
      <div className="relative flex-1 w-full min-h-0 flex flex-col justify-between overflow-hidden">
        {/* Subtle masked dot-matrix horizon across the full page (compositor-isolated) */}
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 z-0 opacity-[0.42] dark:opacity-[0.26]"
          style={{
            contain: "layout style paint",
            backgroundImage:
              "radial-gradient(color-mix(in srgb, var(--ovs-ink) 16%, transparent) 1px, transparent 1px)",
            backgroundSize: "28px 28px",
            maskImage:
              "radial-gradient(ellipse 72% 62% at 50% 48%, #000 0%, transparent 78%)",
            WebkitMaskImage:
              "radial-gradient(ellipse 72% 62% at 50% 48%, #000 0%, transparent 78%)",
          }}
        />

        {/* Large architectural botanical watermark in the open background (compositor-isolated) */}
        <div
          aria-hidden="true"
          style={{ contain: "layout style paint" }}
          className="pointer-events-none fixed -right-24 -top-16 md:-right-16 md:top-1/2 md:-translate-y-1/2 z-0 text-[var(--ovs-accent)] opacity-[0.06] dark:opacity-[0.08] select-none"
        >
          <BrandMark className="w-[340px] h-[340px] sm:w-[460px] sm:h-[460px] lg:w-[620px] lg:h-[620px]" />
        </div>

        {/* Main open editorial layout */}
        <motion.section
          initial={prefersReducedMotion ? false : { opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
          className="relative z-10 flex-1 w-full flex flex-col lg:flex-row lg:items-center lg:justify-between justify-center gap-5 sm:gap-8 lg:gap-16 py-2 sm:py-6"
        >
          {/* Left / Top — Monumental open display numeral */}
          <div className="shrink-0 select-none flex flex-col items-start">
            <div className="inline-flex items-center gap-2 text-[12.5px] sm:text-[13.5px] font-medium mb-1 sm:mb-2">
              <span
                className={`inline-block w-2 h-2 rounded-full ${
                  isExpired
                    ? "bg-amber-600 dark:bg-amber-400"
                    : "bg-[var(--ovs-accent)]"
                }`}
                aria-hidden="true"
              />
              <span className="text-[var(--ovs-ink2)]">
                {isExpired ? "Link expired" : "Page not found"}
              </span>
            </div>

            <div
              aria-label={`HTTP ${code}`}
              className="font-semibold tracking-[-0.065em] leading-[0.86] pr-[0.08em] pb-[0.04em] text-[clamp(88px,26vw,136px)] sm:text-[clamp(124px,22vw,176px)] lg:text-[clamp(168px,18vw,248px)]"
              style={{
                background: isExpired
                  ? "linear-gradient(180deg, var(--ovs-ink) 0%, color-mix(in srgb, #d97706 78%, var(--ovs-ink)) 62%, color-mix(in srgb, var(--ovs-paper) 55%, #d97706) 100%)"
                  : "linear-gradient(180deg, var(--ovs-ink) 0%, var(--ovs-accent) 68%, color-mix(in srgb, var(--ovs-paper) 52%, var(--ovs-accent)) 100%)",
                WebkitBackgroundClip: "text",
                backgroundClip: "text",
                color: "transparent",
              }}
            >
              {code}
            </div>
          </div>

          {/* Right / Bottom — Open editorial copy, path, actions & navigation */}
          <div className="w-full max-w-[500px] lg:pt-6 space-y-4 sm:space-y-6 text-left">
            <div className="space-y-2 sm:space-y-3">
              <h1 className="text-[26px] sm:text-[38px] lg:text-[44px] font-semibold tracking-[-0.03em] leading-[1.08] text-[var(--ovs-ink)]">
                {title}
              </h1>
              <p className="text-[14px] sm:text-[16px] leading-relaxed text-[var(--ovs-ink2)] max-w-[44ch]">
                {description}
              </p>
            </div>

            {/* Inline hairline requested-path readout (no pill box clutter) */}
            {showRequestedPath ? (
              <div className="flex items-center gap-2 py-2.5 border-y border-[var(--ovs-line)] font-mono text-[12px] sm:text-[13px] min-w-0">
                <span className="text-[var(--ovs-ink2)] opacity-75 shrink-0">
                  xurl.eu.cc
                </span>
                <span className="text-[var(--ovs-ink)] font-medium truncate">
                  {displayPath ?? "/missing-link"}
                </span>
              </div>
            ) : (
              <div className="h-px w-full bg-[var(--ovs-line)]" aria-hidden="true" />
            )}

            {/* Actions */}
            <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 sm:gap-3 pt-0.5">
              <Link
                href={primaryAction.href}
                target="_blank"
                rel="noopener noreferrer"
                className="h-11 sm:h-12 px-6 sm:px-7 rounded-full bg-[var(--ovs-ink)] text-[var(--ovs-paper)] text-[14px] font-semibold inline-flex items-center justify-center gap-2 hover:opacity-90 transition-opacity focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ovs-accent)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--ovs-paper)] whitespace-nowrap"
              >
                <span>{primaryAction.label}</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </Link>
              <Link
                href={secondaryAction.href}
                target="_blank"
                rel="noopener noreferrer"
                className="h-11 sm:h-12 px-6 sm:px-7 rounded-full border border-[var(--ovs-line)] text-[var(--ovs-ink)] text-[14px] font-medium inline-flex items-center justify-center gap-2 hover:bg-[var(--ovs-ink)]/5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ovs-accent)] whitespace-nowrap"
              >
                <Home className="w-4 h-4 opacity-75" aria-hidden="true" />
                <span>{secondaryAction.label}</span>
              </Link>
            </div>

            {/* Quiet quick links directly on canvas */}
            {quickLinks.length > 0 ? (
              <nav
                aria-label="Quick navigation"
                className="flex items-center flex-wrap gap-x-5 gap-y-2 text-[13px] text-[var(--ovs-ink2)]"
              >
                {quickLinks.map((item) => (
                  <Link
                    key={item.href}
                    href={item.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="group inline-flex items-center gap-1 hover:text-[var(--ovs-ink)] transition-colors"
                  >
                    <span>{item.label}</span>
                    <ArrowUpRight
                      className="w-3.5 h-3.5 opacity-55 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                      aria-hidden="true"
                    />
                  </Link>
                ))}
              </nav>
            ) : null}
          </div>
        </motion.section>

        {/* Responsive open legal footer strip for mobile & tablet (desktop uses StudioFooter) */}
        <footer className="md:hidden relative z-10 w-full shrink-0 pt-3 pb-4 border-t border-[var(--ovs-line)] flex items-center justify-between gap-3 text-[11.5px] text-[var(--ovs-ink2)]">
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
            className="flex items-center flex-wrap justify-end gap-x-3 gap-y-1"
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
      </div>
    </AppShell>
  );
}
