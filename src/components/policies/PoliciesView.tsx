"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import ReactMarkdown from "react-markdown";
import { ArrowLeft, ChevronDown, Check } from "lucide-react";
import { AppShell } from "@/components/shell/AppShell";
import type { Policy } from "@/lib/constants/defaultPolicies";

const ALL_POLICY_LINKS = [
  { id: "privacy", label: "Privacy Policy", short: "Privacy", href: "/privacy" },
  { id: "terms", label: "Terms of Service", short: "Terms", href: "/terms" },
  {
    id: "guest-policy",
    label: "Guest Usage Policy",
    short: "Guest",
    href: "/policies#guest-policy",
  },
  {
    id: "acceptable-use",
    label: "Acceptable Use Policy",
    short: "Acceptable Use",
    href: "/policies#acceptable-use",
  },
  {
    id: "code-of-conduct",
    label: "Code of Conduct",
    short: "Conduct",
    href: "/policies#code-of-conduct",
  },
  {
    id: "refund",
    label: "Refund Policy",
    short: "Refund",
    href: "/policies#refund",
  },
  {
    id: "emergency-policy",
    label: "Emergency Protocol & Incident Response",
    short: "Emergency",
    href: "/policies#emergency-policy",
  },
  {
    id: "open-source",
    label: "Open Source Policy",
    short: "Open Source",
    href: "/policies#open-source",
  },
  {
    id: "ui-governance",
    label: "UI & Navigation Governance Policy",
    short: "UI Policy",
    href: "/policies#ui-governance",
  },
] as const;

const POLICY_INTROS: Record<string, string> = {
  privacy:
    "How XURL collects, hashes, protects, and retains data, along with your rights to export or erase your account information.",
  terms:
    "These Terms of Service govern your access to XURL link shortening, custom aliases, QR codes, accounts, and developer APIs.",
  "guest-policy":
    "Rules, quotas, and ephemeral retention terms that apply when shortening links without signing in.",
  "acceptable-use":
    "Standards protecting XURL infrastructure and visitors from malware, phishing, spam, and automated abuse.",
  "code-of-conduct":
    "Expectations for respectful, safe, and constructive interactions across XURL support and community channels.",
  refund:
    "Billing finality, our 7-day technical guarantee, and how account violations or chargebacks are handled.",
  "emergency-policy":
    "How XURL activates, communicates, and recovers from global Emergency Maintenance Holds (Kill Switch mode).",
  "open-source":
    "Attribution for open-source foundations alongside proprietary XURL edge routing and abuse-prevention systems.",
  "ui-governance":
    "How XURL governs navigation behavior, strict new-tab anchor links, single-view responsiveness, link transparency, and theme accessibility.",
};

function shortLabelFor(id: string, fallback: string): string {
  return ALL_POLICY_LINKS.find((item) => item.id === id)?.short || fallback;
}

function getHeaderOffset(): number {
  if (typeof window === "undefined") return 88;
  return window.innerWidth >= 768 ? 92 : 76;
}

function smoothScrollToPolicy(id: string, behavior: ScrollBehavior = "smooth") {
  const el = document.getElementById(id);
  if (!el) return;
  const top = Math.max(
    0,
    Math.round(el.getBoundingClientRect().top + window.scrollY - getHeaderOffset())
  );
  window.scrollTo({ top, left: 0, behavior });
}

export function PoliciesView({
  policies,
  initialActiveId,
  pageTitle = "Policies & Legal Center",
  backHref = "/app",
  backLabel = "Back to Workbench",
}: {
  policies: Policy[];
  initialActiveId?: string;
  pageTitle?: string;
  pageSubtitle?: string;
  backHref?: string;
  backLabel?: string;
}) {
  const router = useRouter();
  const isSinglePolicy = policies.length === 1;
  const [activeId, setActiveId] = React.useState<string>(
    initialActiveId || policies[0]?.id || "privacy"
  );
  const [menuOpen, setMenuOpen] = React.useState(false);
  const dropdownRef = React.useRef<HTMLDivElement>(null);
  const manualScrollLockRef = React.useRef<boolean>(false);
  const lockTimerRef = React.useRef<number | null>(null);

  const lockScrollSpy = React.useCallback((ms = 800) => {
    manualScrollLockRef.current = true;
    if (lockTimerRef.current) window.clearTimeout(lockTimerRef.current);
    lockTimerRef.current = window.setTimeout(() => {
      manualScrollLockRef.current = false;
    }, ms);
  }, []);

  React.useEffect(() => {
    return () => {
      if (lockTimerRef.current) window.clearTimeout(lockTimerRef.current);
    };
  }, []);

  const activePolicy =
    policies.find((p) => p.id === activeId) || policies[0] || null;
  const activeMenuItem =
    ALL_POLICY_LINKS.find((item) => item.id === activeId) || ALL_POLICY_LINKS[0];

  // Close dropdown on outside click / Escape
  React.useEffect(() => {
    if (!menuOpen) return;
    const onPointerDown = (e: MouseEvent) => {
      if (!dropdownRef.current?.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMenuOpen(false);
    };
    document.addEventListener("mousedown", onPointerDown);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [menuOpen]);

  // Auto-scroll to #hash on initial mount and hash changes
  React.useEffect(() => {
    if (isSinglePolicy) return;
    const reduced =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const scrollFromHash = (behavior: ScrollBehavior) => {
      const hash = window.location.hash.replace(/^#/, "");
      if (!hash || !policies.some((p) => p.id === hash)) return;
      setActiveId(hash);
      lockScrollSpy(700);
      smoothScrollToPolicy(hash, behavior);
    };

    const raf = requestAnimationFrame(() =>
      scrollFromHash(reduced ? "auto" : "smooth")
    );
    const onHashChange = () => scrollFromHash(reduced ? "auto" : "smooth");
    window.addEventListener("hashchange", onHashChange);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("hashchange", onHashChange);
    };
  }, [policies, isSinglePolicy, lockScrollSpy]);

  // Scroll-spy keeps active selector synced smoothly as user reads
  React.useEffect(() => {
    if (isSinglePolicy || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (manualScrollLockRef.current) return;
        const visible = entries
          .filter((e) => e.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (visible[0]?.target?.id) {
          setActiveId(visible[0].target.id);
        }
      },
      { rootMargin: "-22% 0px -65% 0px", threshold: [0, 0.2] }
    );

    policies.forEach((p) => {
      const node = document.getElementById(p.id);
      if (node) observer.observe(node);
    });
    return () => observer.disconnect();
  }, [policies, isSinglePolicy]);

  const handleSelectPolicy = (id: string) => {
    setMenuOpen(false);
    if (isSinglePolicy) {
      const target = ALL_POLICY_LINKS.find((item) => item.id === id);
      if (target) {
        if (target.id === activeId) return;
        router.push(target.href);
      }
      return;
    }

    setActiveId(id);
    lockScrollSpy(800);
    if (typeof window !== "undefined") {
      window.history.replaceState(null, "", `#${id}`);
    }
    const reduced =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    smoothScrollToPolicy(id, reduced ? "auto" : "smooth");
  };

  return (
    <AppShell
      maxWidth="max-w-4xl"
      title=""
      subtitle=""
      action={undefined}
    >
      <div className="mx-auto w-full max-w-[720px] pt-2 pb-16 sm:pt-6 sm:pb-24">
        {/* Top utility row: Back link + compact policy switcher dropdown (OpenAI style) */}
        <div className="flex flex-col gap-4 sm:gap-5 mb-10 sm:mb-14">
          <div className="flex items-center justify-between gap-3">
            <Link
              href={backHref}
              className="inline-flex items-center gap-1.5 text-[13px] font-medium text-[var(--ovs-ink2)] hover:text-[var(--ovs-ink)] transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>{backLabel}</span>
            </Link>

            {isSinglePolicy ? (
              <Link
                href="/policies"
                className="text-[13px] font-medium text-[var(--ovs-ink2)] hover:text-[var(--ovs-ink)] underline underline-offset-4 decoration-[var(--ovs-line)] hover:decoration-[var(--ovs-ink)] transition-colors"
              >
                All policies
              </Link>
            ) : (
              <span className="text-[12px] font-mono text-[var(--ovs-ink2)]">
                {policies.length} documents
              </span>
            )}
          </div>

          {/* OpenAI-style full-width clean dropdown selector */}
          <div ref={dropdownRef} className="relative">
            <button
              type="button"
              onClick={() => setMenuOpen((o) => !o)}
              aria-haspopup="listbox"
              aria-expanded={menuOpen}
              className="w-full h-12 px-4 rounded-xl border border-[var(--ovs-line)] bg-[var(--ovs-card)] text-left flex items-center justify-between gap-3 text-[14.5px] font-medium text-[var(--ovs-ink)] hover:border-[var(--ovs-ink)]/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ovs-accent)]/40 transition-colors cursor-pointer"
            >
              <span className="truncate">
                {isSinglePolicy
                  ? activePolicy?.title || activeMenuItem.label
                  : activeMenuItem.label}
              </span>
              <ChevronDown
                className={`w-4 h-4 shrink-0 text-[var(--ovs-ink2)] transition-transform duration-200 ${
                  menuOpen ? "rotate-180" : ""
                }`}
              />
            </button>

            {menuOpen ? (
              <ul
                role="listbox"
                aria-label="Select policy document"
                className="absolute left-0 right-0 top-[calc(100%+6px)] z-40 rounded-2xl border border-[var(--ovs-line)] bg-[var(--ovs-card)] p-1.5 shadow-[0_18px_48px_-16px_rgba(16,21,13,0.28)] max-h-[340px] overflow-y-auto"
              >
                {ALL_POLICY_LINKS.map((item) => {
                  const selected = item.id === activeId;
                  return (
                    <li key={item.id}>
                      <button
                        type="button"
                        role="option"
                        aria-selected={selected}
                        onClick={() => handleSelectPolicy(item.id)}
                        className={`w-full text-left flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl text-[14px] transition-colors cursor-pointer ${
                          selected
                            ? "bg-[var(--ovs-ink)]/[0.06] text-[var(--ovs-ink)] font-semibold"
                            : "text-[var(--ovs-ink2)] hover:text-[var(--ovs-ink)] hover:bg-[var(--ovs-ink)]/[0.04]"
                        }`}
                      >
                        <span>{item.label}</span>
                        {selected ? (
                          <Check className="w-4 h-4 shrink-0 text-[var(--ovs-accent)]" />
                        ) : null}
                      </button>
                    </li>
                  );
                })}
              </ul>
            ) : null}
          </div>

          {/* Non-truncated horizontal quick-jump pills */}
          {!isSinglePolicy ? (
            <nav
              aria-label="Policy quick navigation"
              className="flex items-center gap-1.5 overflow-x-auto pb-1 -mx-1 px-1"
            >
              {policies.map((p) => {
                const isActive = p.id === activeId;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => handleSelectPolicy(p.id)}
                    className={`shrink-0 h-8 px-3 rounded-full text-[12.5px] font-medium whitespace-nowrap transition-colors cursor-pointer ${
                      isActive
                        ? "bg-[var(--ovs-ink)] text-[var(--ovs-paper)]"
                        : "text-[var(--ovs-ink2)] hover:text-[var(--ovs-ink)] hover:bg-[var(--ovs-ink)]/[0.05]"
                    }`}
                  >
                    {shortLabelFor(p.id, p.title)}
                  </button>
                );
              })}
            </nav>
          ) : null}
        </div>

        {/* Centered OpenAI-style editorial header */}
        {!isSinglePolicy ? (
          <header className="text-center mb-14 sm:mb-20 space-y-4">
            <p className="text-[13px] font-medium text-[var(--ovs-ink2)]">
              Updated: September 22, 2026
            </p>
            <h1 className="text-[36px] sm:text-[52px] font-semibold tracking-[-0.03em] leading-[1.08] text-[var(--ovs-ink)]">
              {pageTitle}
            </h1>
            <p className="mx-auto max-w-[56ch] text-[15.5px] sm:text-[16.5px] leading-relaxed text-[var(--ovs-ink2)]">
              Transparent terms, privacy protections, guest quotas, and platform policies governing your use of XURL. Select any document above to jump directly to it.
            </p>
          </header>
        ) : null}

        {/* Editorial policy documents (airy, unboxed, hairline dividers) */}
        <div className="divide-y divide-[var(--ovs-line)]">
          {policies.map((policy, pIndex) => {
            const intro = POLICY_INTROS[policy.id];
            return (
              <article
                key={policy.id}
                id={policy.id}
                className={`scroll-mt-24 ${
                  isSinglePolicy
                    ? "pt-2"
                    : pIndex === 0
                      ? "pt-10 sm:pt-12 pb-16 sm:pb-20"
                      : "py-16 sm:py-20"
                }`}
              >
                <header
                  className={
                    isSinglePolicy
                      ? "text-center mb-12 sm:mb-16 space-y-4"
                      : "mb-10 sm:mb-12 space-y-3"
                  }
                >
                  <p className="text-[13px] font-medium text-[var(--ovs-ink2)]">
                    Updated: {policy.lastUpdated}
                  </p>
                  {isSinglePolicy ? (
                    <h1 className="text-[36px] sm:text-[52px] font-semibold tracking-[-0.03em] leading-[1.08] text-[var(--ovs-ink)]">
                      {policy.title}
                    </h1>
                  ) : (
                    <h2 className="text-[28px] sm:text-[36px] font-semibold tracking-[-0.025em] leading-[1.15] text-[var(--ovs-ink)]">
                      {policy.title}
                    </h2>
                  )}
                  {intro ? (
                    <p
                      className={`text-[15.5px] sm:text-[16px] leading-[1.7] text-[var(--ovs-ink2)] ${
                        isSinglePolicy ? "mx-auto max-w-[58ch]" : "max-w-[66ch]"
                      }`}
                    >
                      {intro}
                    </p>
                  ) : null}
                </header>

                <div className="space-y-9 sm:space-y-10">
                  {policy.sections.map((sec, sIndex) => {
                    const hasLeadingNumber = /^\d+\./.test(sec.title.trim());
                    return (
                      <section key={sec.title} className="space-y-3">
                        <h3 className="text-[19px] sm:text-[21px] font-semibold tracking-[-0.015em] leading-snug text-[var(--ovs-ink)]">
                          {hasLeadingNumber
                            ? sec.title
                            : `${sIndex + 1}. ${sec.title}`}
                        </h3>
                        <div className="text-[15.5px] leading-[1.75] text-[var(--ovs-ink2)] [&_strong]:text-[var(--ovs-ink)] [&_strong]:font-semibold [&_a]:text-[var(--ovs-ink)] [&_a]:underline [&_a]:underline-offset-4">
                          <ReactMarkdown>{sec.content}</ReactMarkdown>
                        </div>
                      </section>
                    );
                  })}
                </div>
              </article>
            );
          })}
        </div>
      </div>
    </AppShell>
  );
}
