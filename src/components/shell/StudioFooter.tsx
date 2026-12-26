"use client";

import * as React from "react";
import Link from "next/link";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { ChevronUp } from "lucide-react";
import { BrandMark } from "@/components/ui/BrandMark";
import { APP_VERSION_TAG } from "@/lib/app-version";

interface FooterLinkItem {
  href: string;
  label: string;
  external?: boolean;
}

interface FooterColumn {
  label: string;
  links: FooterLinkItem[];
}

const FOOTER_COLUMNS: FooterColumn[] = [
  {
    label: "Product",
    links: [
      { href: "/app", label: "Shorten" },
      { href: "/pricing", label: "Pricing" },
      { href: "/dashboard", label: "Dashboard" },
      { href: "/analytics", label: "Analytics" },
    ],
  },
  {
    label: "Tools",
    links: [
      { href: "/custom-url-shortener", label: "Custom URL Shortener" },
      { href: "/qr-code-generator", label: "QR Code Generator" },
      { href: "/link-analytics", label: "Link Analytics" },
      { href: "/dashboard/api", label: "API Keys" },
    ],
  },
  {
    label: "Resources",
    links: [
      { href: "/api-docs", label: "API Docs" },
      { href: "/profile", label: "Profile & Plan" },
      { href: "/dashboard/purchase-history", label: "Billing History" },
      { href: "/data-export", label: "Download My Data (GDPR/CCPA/DPDP)" },
      { href: "/policies", label: "All Policies" },
      { href: "mailto:hello@gauravpatil.site", label: "Contact Support", external: true },
    ],
  },
  {
    label: "Legal",
    links: [
      { href: "/terms", label: "Terms of Service" },
      { href: "/privacy", label: "Privacy Policy" },
      { href: "/policies#acceptable-use", label: "Acceptable Use" },
      { href: "/policies#code-of-conduct", label: "Code of Conduct" },
      { href: "/policies#guest-policy", label: "Guest Policy" },
      { href: "/policies#refund", label: "Refund Policy" },
      { href: "/policies#emergency-policy", label: "Emergency Protocol" },
      { href: "/policies#open-source", label: "Open Source" },
    ],
  },
];

const COMPACT_LINKS: FooterLinkItem[] = [
  { href: "/terms", label: "Terms" },
  { href: "/privacy", label: "Privacy" },
  { href: "/policies", label: "Policies" },
];

export interface StudioFooterProps {
  fitViewport?: boolean;
  footerLinksNewTab?: boolean;
}

/**
 * Expandable bottom footer drawer adapted to the XURL Design Studio theme.
 * Keeps a calm 3-column bar always visible and reveals a rounded-top overlay
 * sheet on demand without shifting the main workspace layout.
 */
export function StudioFooter({
  fitViewport = false,
  footerLinksNewTab = true,
}: StudioFooterProps) {
  const [expanded, setExpanded] = React.useState(false);
  const footerRef = React.useRef<HTMLElement>(null);
  const prefersReducedMotion = useReducedMotion();

  React.useEffect(() => {
    if (!expanded) return;

    const handleMouseDown = (event: MouseEvent) => {
      if (footerRef.current && !footerRef.current.contains(event.target as Node)) {
        setExpanded(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setExpanded(false);
      }
    };

    document.addEventListener("mousedown", handleMouseDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleMouseDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [expanded]);

  const linkTarget = footerLinksNewTab ? "_blank" : undefined;
  const linkRel = footerLinksNewTab ? "noopener noreferrer" : undefined;

  return (
    <footer
      ref={footerRef}
      className={`hidden md:block relative shrink-0 z-30 border-t transition-colors duration-200 ${
        expanded
          ? "border-[var(--ovs-line)]/70 bg-[var(--ovs-paper)]"
          : "border-[var(--ovs-line)]/50 bg-transparent"
      }`}
    >
      {/* Compact always-visible bottom bar — full edge-to-edge */}
      <div
        className={`relative z-10 w-full px-5 sm:px-8 lg:px-10 grid grid-cols-[1fr_auto_1fr] items-center gap-4 text-[12.5px] text-[var(--ovs-ink2)] ${
          fitViewport ? "py-3.5" : "py-4"
        }`}
      >
        {/* Left — tagline */}
        <p className="whitespace-nowrap truncate">
          Fast, secure link shortening
        </p>

        {/* Center — brand mark + version */}
        <Link
          href="/"
          target={linkTarget}
          rel={linkRel}
          className="justify-self-center inline-flex items-center gap-2 text-[var(--ovs-ink)] hover:opacity-85 transition-opacity"
        >
          <BrandMark className="w-4 h-4 text-[var(--ovs-accent)]" />
          <span className="font-semibold tracking-tight text-[13.5px]">XURL</span>
          <span className="font-mono text-[11px] text-[var(--ovs-ink2)] opacity-80">
            {APP_VERSION_TAG}
          </span>
        </Link>

        {/* Right — legal links + divider + More/Less toggle */}
        <nav
          aria-label="Footer navigation"
          className="flex items-center justify-end gap-1"
        >
          {COMPACT_LINKS.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              target={linkTarget}
              rel={linkRel}
              className="rounded-full px-2.5 py-1 text-[12.5px] font-medium text-[var(--ovs-ink2)] hover:text-[var(--ovs-ink)] hover:bg-[var(--ovs-ink)]/5 transition-colors whitespace-nowrap"
            >
              {item.label}
            </Link>
          ))}

          <span
            aria-hidden="true"
            className="mx-1.5 h-3.5 w-px bg-[var(--ovs-line)] shrink-0"
          />

          <button
            type="button"
            onClick={() => setExpanded((prev) => !prev)}
            aria-expanded={expanded}
            aria-controls="studio-footer-drawer"
            aria-label={expanded ? "Collapse footer links" : "Expand footer links"}
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[12px] font-medium transition-colors cursor-pointer whitespace-nowrap border ${
              expanded
                ? "bg-[var(--ovs-ink)] text-[var(--ovs-paper)] border-[var(--ovs-ink)]"
                : "border-[var(--ovs-line)] text-[var(--ovs-ink)] hover:bg-[var(--ovs-ink)]/5"
            }`}
          >
            <ChevronUp
              className={`w-3.5 h-3.5 transition-transform duration-200 ${
                expanded ? "rotate-180" : "rotate-0"
              }`}
            />
            <span>{expanded ? "Less" : "More"}</span>
          </button>
        </nav>
      </div>

      {/* Expandable rounded-top slide-up overlay frame */}
      <AnimatePresence>
        {expanded ? (
          <motion.div
            id="studio-footer-drawer"
            role="region"
            aria-label="Expanded footer navigation"
            initial={prefersReducedMotion ? { opacity: 0 } : { y: 18, opacity: 0 }}
            animate={prefersReducedMotion ? { opacity: 1 } : { y: 0, opacity: 1 }}
            exit={prefersReducedMotion ? { opacity: 0 } : { y: 14, opacity: 0 }}
            transition={
              prefersReducedMotion
                ? { duration: 0.12 }
                : { duration: 0.28, ease: [0.16, 1, 0.3, 1] }
            }
            className="absolute bottom-full left-0 right-0 z-40 rounded-t-3xl border-t border-x border-[var(--ovs-line)] bg-[var(--ovs-paper)] shadow-[0_-24px_64px_-24px_rgba(10,20,8,0.18)] dark:shadow-[0_-24px_64px_-24px_rgba(0,0,0,0.65)]"
          >
            <div className="w-full px-5 sm:px-8 lg:px-10 pt-7 pb-5">
              {/* 4-column structured links */}
              <div className="grid grid-cols-2 md:grid-cols-4 gap-x-8 gap-y-6">
                {FOOTER_COLUMNS.map((col) => (
                  <div key={col.label} className="flex flex-col gap-2.5">
                    <span className="text-[12px] font-semibold tracking-tight text-[var(--ovs-ink)]">
                      {col.label}
                    </span>
                    <span
                      aria-hidden="true"
                      className="w-6 h-px bg-[var(--ovs-accent)]/45 -mt-0.5 mb-0.5"
                    />
                    <ul className="flex flex-col gap-2">
                      {col.links.map((link) => (
                        <li key={link.href}>
                          {link.external ? (
                            <a
                              href={link.href}
                              onClick={() => setExpanded(false)}
                              className="inline-flex w-fit text-[13px] font-medium text-[var(--ovs-ink2)] hover:text-[var(--ovs-ink)] transition-colors"
                            >
                              {link.label}
                            </a>
                          ) : (
                            <Link
                              href={link.href}
                              target={linkTarget}
                              rel={linkRel}
                              onClick={() => setExpanded(false)}
                              className="inline-flex w-fit text-[13px] font-medium text-[var(--ovs-ink2)] hover:text-[var(--ovs-ink)] transition-colors"
                            >
                              {link.label}
                            </Link>
                          )}
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>

              {/* Copyright meta row */}
              <div className="mt-7 pt-4 border-t border-[var(--ovs-line)] flex items-center justify-between text-[12px] text-[var(--ovs-ink2)]">
                <span>&copy; {new Date().getFullYear()} XURL. All rights reserved.</span>
                <span>Built for speed.</span>
              </div>
            </div>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </footer>
  );
}
