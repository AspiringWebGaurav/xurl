"use client";

import * as React from "react";
import Link from "next/link";
import { motion, useReducedMotion } from "framer-motion";
import {
  ArrowRight,
  BarChart3,
  Crown,
  Download,
  KeyRound,
  LayoutDashboard,
  Receipt,
  ShieldCheck,
  User,
} from "lucide-react";
import { AppShell } from "@/components/shell/AppShell";
import { BrandMark } from "@/components/ui/BrandMark";
import { BrandLoaderCard } from "@/components/ui/BrandLoader";
import { useAuth } from "@/components/providers/AuthProvider";
import { fetchWithTimeout } from "@/lib/utils/fetchWithTimeout";

interface ProfilePayload {
  displayName?: string;
  plan?: string;
  planStatus?: string;
  planExpiry?: number | null;
  isCurated?: boolean;
  planSource?: string | null;
}

interface QuotaPayload {
  apiQuotaTotal?: number;
  apiRequestsUsed?: number;
  apiEnabled?: boolean;
}

const ACCOUNT_LINKS = [
  { href: "/dashboard", label: "Link Dashboard", desc: "Slugs, aliases & QR codes", icon: LayoutDashboard },
  { href: "/analytics", label: "Analytics", desc: "Click rollups, referrers & devices", icon: BarChart3 },
  { href: "/dashboard/api", label: "API Keys", desc: "REST API v1 & code snippets", icon: KeyRound },
  { href: "/dashboard/purchase-history", label: "Billing & Invoices", desc: "Upgrades, grants & PDF receipts", icon: Receipt },
  { href: "/data-export", label: "Download My Data", desc: "GDPR / CCPA / DPDP export", icon: Download },
];

export default function ProfilePage() {
  const { user, loading: authLoading, getIdToken } = useAuth();
  const prefersReducedMotion = useReducedMotion();
  const [profile, setProfile] = React.useState<ProfilePayload | null>(null);
  const [apiInfo, setApiInfo] = React.useState<QuotaPayload | null>(null);
  const [linkCount, setLinkCount] = React.useState<number>(0);
  const [loading, setLoading] = React.useState(true);

  React.useEffect(() => {
    if (authLoading) return;
    let active = true;
    (async () => {
      if (!user) {
        if (active) setLoading(false);
        return;
      }
      try {
        const token = await getIdToken();
        if (!token) return;
        const headers = { Authorization: `Bearer ${token}` };
        const [pRes, aRes, lRes] = await Promise.all([
          fetchWithTimeout("/api/user/profile", { headers }).catch(() => null),
          fetchWithTimeout("/api/user/api-access", { headers }).catch(() => null),
          fetchWithTimeout("/api/links", { headers }).catch(() => null),
        ]);
        if (!active) return;
        if (pRes?.ok) setProfile((await pRes.json()) as ProfilePayload);
        if (aRes?.ok) setApiInfo((await aRes.json()) as QuotaPayload);
        if (lRes?.ok) {
          const linksData = (await lRes.json()) as { links?: unknown[] };
          if (Array.isArray(linksData?.links)) setLinkCount(linksData.links.length);
        }
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [authLoading, user, getIdToken]);

  const plan = (profile?.plan || "free").toUpperCase();
  const apiUsed = apiInfo?.apiRequestsUsed ?? 0;
  const apiTotal = apiInfo?.apiQuotaTotal ?? 0;
  const apiPct = apiTotal > 0 ? Math.min(100, Math.round((apiUsed / apiTotal) * 100)) : 0;
  const displayName = profile?.displayName || user?.displayName || "Account";

  return (
    <AppShell fitViewport maxWidth="max-w-6xl">
      <div className="relative flex-1 w-full min-h-0 flex flex-col justify-center overflow-hidden">
        {/* Masked dot-matrix horizon matching /404, /analytics & /data-export */}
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

        {/* Large botanical watermark */}
        <div
          aria-hidden="true"
          style={{ contain: "layout style paint" }}
          className="pointer-events-none fixed -right-24 -top-16 md:-right-16 md:top-1/2 md:-translate-y-1/2 z-0 text-[var(--ovs-accent)] opacity-[0.06] dark:opacity-[0.08] select-none"
        >
          <BrandMark className="w-[340px] h-[340px] sm:w-[460px] sm:h-[460px] lg:w-[620px] lg:h-[620px]" />
        </div>

        {!authLoading && !user ? (
          <motion.section
            initial={prefersReducedMotion ? false : { opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            className="relative z-10 max-w-xl mx-auto text-center space-y-4 py-6"
          >
            <User className="w-8 h-8 mx-auto text-[var(--ovs-accent)]" aria-hidden="true" />
            <h1 className="text-[32px] sm:text-[46px] font-semibold tracking-[-0.036em] leading-[1.08]">
              Sign in to view your profile
            </h1>
            <p className="text-sm text-[var(--ovs-ink2)]">
              Access your active plan, API usage quotas, billing receipts, and data exports.
            </p>
            <Link
              href="/login?next=/profile"
              className="inline-flex h-11 px-7 items-center rounded-full bg-[var(--ovs-ink)] text-[var(--ovs-paper)] text-sm font-semibold"
            >
              Sign in with Google
            </Link>
          </motion.section>
        ) : loading ? (
          <div className="relative z-10">
            <BrandLoaderCard label="Loading profile…" />
          </div>
        ) : (
          <motion.div
            initial={prefersReducedMotion ? false : { opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.42, ease: [0.22, 1, 0.36, 1] }}
            className="relative z-10 w-full grid grid-cols-1 lg:grid-cols-12 lg:items-center gap-4 sm:gap-8 lg:gap-12 py-1 sm:py-4"
          >
            {/* LEFT — Open Identity, Plan & Quotas */}
            <section className="lg:col-span-7 space-y-3 sm:space-y-5 text-left">
              <div className="inline-flex items-center gap-2 text-[11.5px] sm:text-[13px] font-medium">
                <span className="inline-block w-1.5 h-1.5 sm:w-2 sm:h-2 rounded-full bg-[var(--ovs-accent)]" aria-hidden="true" />
                <span className="text-[var(--ovs-ink2)] inline-flex items-center gap-1.5">
                  <Crown className="w-3.5 h-3.5 text-[var(--ovs-accent)]" aria-hidden="true" />
                  {profile?.isCurated ? "Curated VIP Plan" : `${plan} Plan`} ·{" "}
                  {profile?.planStatus === "expired" ? "Expired" : "Active"}
                </span>
              </div>

              <div className="space-y-1 sm:space-y-2">
                <h1
                  className="text-[clamp(28px,7.5vw,38px)] sm:text-[46px] lg:text-[54px] font-semibold tracking-[-0.038em] leading-[1.08] pb-[0.14em] -mb-[0.14em] truncate"
                  style={{
                    background:
                      "linear-gradient(180deg, var(--ovs-ink) 0%, var(--ovs-ink) 58%, color-mix(in srgb, var(--ovs-accent) 78%, var(--ovs-ink)) 100%)",
                    WebkitBackgroundClip: "text",
                    backgroundClip: "text",
                    color: "transparent",
                  }}
                >
                  {displayName}
                </h1>
                <p className="text-[12.5px] sm:text-[15px] text-[var(--ovs-ink2)] truncate">
                  {user?.email} · Google OAuth
                </p>
              </div>

              {/* Open hairline metrics row */}
              <div className="grid grid-cols-3 gap-3 py-2.5 sm:py-4 border-y border-[var(--ovs-line)] max-w-[540px]">
                <div>
                  <p className="text-[10.5px] sm:text-[11.5px] text-[var(--ovs-ink2)]">Links stored</p>
                  <p className="text-[18px] sm:text-[24px] font-semibold tabular-nums text-[var(--ovs-ink)]">
                    {linkCount.toLocaleString()}
                  </p>
                </div>
                <div>
                  <p className="text-[10.5px] sm:text-[11.5px] text-[var(--ovs-ink2)]">API used</p>
                  <p className="text-[18px] sm:text-[24px] font-semibold tabular-nums text-[var(--ovs-accent)]">
                    {apiUsed.toLocaleString()}
                    <span className="text-[11px] sm:text-[12px] font-normal text-[var(--ovs-ink2)]">
                      /{apiTotal.toLocaleString()}
                    </span>
                  </p>
                </div>
                <div>
                  <p className="text-[10.5px] sm:text-[11.5px] text-[var(--ovs-ink2)]">Expiry</p>
                  <p className="text-[13px] sm:text-[16px] font-semibold text-[var(--ovs-ink)] mt-0.5 sm:mt-1 truncate">
                    {profile?.planExpiry
                      ? new Date(profile.planExpiry).toLocaleDateString("en-IN", {
                          day: "numeric",
                          month: "short",
                        })
                      : "Permanent"}
                  </p>
                </div>
              </div>

              {/* Hairline quota bar */}
              <div className="space-y-1.5 max-w-[540px]">
                <div className="flex items-center justify-between text-[11px] sm:text-[12px] text-[var(--ovs-ink2)]">
                  <span className="inline-flex items-center gap-1.5">
                    <ShieldCheck className="w-3.5 h-3.5 text-[var(--ovs-accent)]" aria-hidden="true" />
                    Monthly API quota
                  </span>
                  <span className="font-mono tabular-nums">{apiPct}% used</span>
                </div>
                <div className="h-1.5 rounded-full bg-[var(--ovs-ink)]/10 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-[var(--ovs-accent)] transition-all duration-300"
                    style={{ width: `${apiTotal > 0 ? Math.max(2, apiPct) : 0}%` }}
                  />
                </div>
              </div>

              {/* Primary CTA */}
              <div className="flex flex-wrap items-center gap-2.5 sm:gap-3 pt-0.5">
                <Link
                  href="/#pricing"
                  className="h-10 sm:h-12 px-5 sm:px-7 rounded-full bg-[var(--ovs-ink)] text-[var(--ovs-paper)] text-[12.5px] sm:text-[14px] font-semibold inline-flex items-center justify-center gap-2 hover:opacity-90 transition-opacity whitespace-nowrap"
                >
                  <span>Upgrade Plan</span>
                  <ArrowRight className="w-3.5 h-3.5 sm:w-4 sm:h-4" aria-hidden="true" />
                </Link>
                <Link
                  href="/dashboard"
                  className="h-10 sm:h-12 px-4 sm:px-6 rounded-full border border-[var(--ovs-line)] text-[var(--ovs-ink)] text-[12.5px] sm:text-[14px] font-medium inline-flex items-center justify-center gap-1.5 hover:bg-[var(--ovs-ink)]/5 transition-colors whitespace-nowrap"
                >
                  <span>Open Dashboard</span>
                </Link>
              </div>
            </section>

            {/* RIGHT — Open Hairline Account Navigation (zero card boxes) */}
            <nav
              aria-label="Account sections"
              className="lg:col-span-5 pt-2 lg:pt-0 border-t lg:border-t-0 lg:border-l border-[var(--ovs-line)] lg:pl-10 divide-y divide-[var(--ovs-line)]"
            >
              {ACCOUNT_LINKS.map((item) => {
                const Icon = item.icon;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className="group py-2.5 sm:py-3.5 flex items-center justify-between gap-3 hover:pl-1 transition-all"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <Icon className="w-4 h-4 text-[var(--ovs-accent)] shrink-0" aria-hidden="true" />
                      <div className="min-w-0">
                        <p className="text-[13.5px] sm:text-[14.5px] font-semibold text-[var(--ovs-ink)] leading-tight">
                          {item.label}
                        </p>
                        <p className="text-[11px] sm:text-[12px] text-[var(--ovs-ink2)] truncate">
                          {item.desc}
                        </p>
                      </div>
                    </div>
                    <ArrowRight
                      className="w-4 h-4 text-[var(--ovs-ink2)] opacity-50 transition-transform group-hover:translate-x-0.5 group-hover:opacity-100 shrink-0"
                      aria-hidden="true"
                    />
                  </Link>
                );
              })}
            </nav>
          </motion.div>
        )}
      </div>
    </AppShell>
  );
}
