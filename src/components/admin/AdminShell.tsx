"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { motion } from "framer-motion";
import {
  ArrowLeft,
  ClipboardList,
  Coins,
  Gift,
  Link2,
  Loader2,
  LogOut,
  Moon,
  Percent,
  Power,
  Settings,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Sun,
  Tag,
  UserX,
} from "lucide-react";
import { toast } from "sonner";
import { BrandMark } from "@/components/ui/BrandMark";
import { BrandLoader, BrandLoaderCard } from "@/components/ui/BrandLoader";
import { useAuth } from "@/components/providers/AuthProvider";
import { useTheme } from "@/components/providers/ThemeProvider";
import { adminFetch } from "@/components/admin/admin-utils";
import { APP_VERSION_TAG } from "@/lib/app-version";

export const ADMIN_NAV_ITEMS = [
  { href: "/admin", label: "Dashboard", icon: Sparkles },
  { href: "/admin/plans", label: "Plan Config", icon: Settings },
  { href: "/admin/offers", label: "Global Offers", icon: Tag },
  { href: "/admin/partial-offers", label: "Partial Offers", icon: Percent },
  { href: "/admin/custom-pricing", label: "Custom Pricing", icon: Coins },
  { href: "/admin/promo-codes", label: "Promo Codes", icon: Tag },
  { href: "/admin/grant-plan", label: "Grant Plan", icon: Gift },
  { href: "/admin/bans", label: "Bans & Appeals", icon: ShieldCheck },
  { href: "/admin/system-bans", label: "System Bans", icon: ShieldAlert },
  { href: "/admin/links", label: "Link Manager", icon: Link2 },
  { href: "/admin/data-requests", label: "Data Deletions", icon: UserX },
  { href: "/admin/purchase-history", label: "Purchases", icon: ClipboardList },
] as const;

export type AdminBadgeTone = "amber" | "red" | "accent";

export interface AdminNavBadgeMeta {
  count: number;
  tone: AdminBadgeTone;
  label: string;
}

export interface AdminPendingCounts {
  counts: Record<string, number>;
  customPricingPending: number;
  totalActionablePending: number;
  refreshPendingCounts: () => Promise<void>;
}

const ADMIN_BADGE_TONES: Record<string, AdminBadgeTone> = {
  "/admin": "amber",
  "/admin/plans": "accent",
  "/admin/offers": "accent",
  "/admin/partial-offers": "accent",
  "/admin/custom-pricing": "amber",
  "/admin/promo-codes": "accent",
  "/admin/grant-plan": "amber",
  "/admin/bans": "amber",
  "/admin/system-bans": "red",
  "/admin/links": "accent",
  "/admin/data-requests": "amber",
  "/admin/purchase-history": "accent",
};

export function getAdminBadgeToneClass(tone: AdminBadgeTone): string {
  if (tone === "amber") {
    return "border-amber-500/35 bg-amber-500/15 text-amber-700 dark:text-amber-300";
  }
  if (tone === "red") {
    return "border-[#ef4444]/40 bg-[#ef4444]/15 text-[#b91c1c] dark:text-[#fca5a5]";
  }
  return "border-[var(--ovs-accent)]/35 bg-[var(--ovs-accent)]/12 text-[var(--ovs-accent)]";
}

export function getAdminMobileBadgeToneClass(tone: AdminBadgeTone): string {
  if (tone === "amber") return "bg-amber-500 text-white";
  if (tone === "red") return "bg-[#dc2626] text-white";
  return "bg-[var(--ovs-accent)] text-[var(--ovs-paper)]";
}

export function getAdminNavBadgeMeta(
  href: string,
  counts: Record<string, number>
): AdminNavBadgeMeta | null {
  const count = Number(counts[href] || 0);
  if (!Number.isFinite(count) || count <= 0) return null;
  const tone = ADMIN_BADGE_TONES[href] || "accent";
  return {
    count,
    tone,
    label: count > 99 ? "99+" : String(count),
  };
}

const AdminPendingCountsContext = React.createContext<AdminPendingCounts>({
  counts: {},
  customPricingPending: 0,
  totalActionablePending: 0,
  refreshPendingCounts: async () => {},
});

export function useAdminPendingCounts() {
  return React.useContext(AdminPendingCountsContext);
}

function formatBadgeCount(count: number): string {
  return count > 99 ? "99+" : String(count);
}

// Module-level session cache so switching between /admin/* tabs is instant
let cachedAdminSession: { uid: string; isAdmin: boolean; killSwitchActive: boolean; verifiedAt: number } | null = null;
let cachedPendingCounts: {
  uid: string;
  counts: Record<string, number>;
  customPricingPending: number;
  totalActionablePending: number;
  fetchedAt: number;
} | null = null;
const ADMIN_SESSION_TTL_MS = 5 * 60_000;
const PENDING_COUNTS_TTL_MS = 60_000;

export function AdminShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { user, loading: authLoading, signingOut, getIdToken, signOut } = useAuth();
  const { resolvedTheme, toggleTheme } = useTheme();

  const [checkingAdmin, setCheckingAdmin] = React.useState(true);
  const [isAdmin, setIsAdmin] = React.useState(false);
  const [countsMap, setCountsMap] = React.useState<Record<string, number>>({});
  const [customPricingPending, setCustomPricingPending] = React.useState(0);
  const [totalActionablePending, setTotalActionablePending] = React.useState(0);

  const fetchPendingCounts = React.useCallback(
    async (force = false) => {
      if (!user) {
        cachedPendingCounts = null;
        setCountsMap({});
        setCustomPricingPending(0);
        setTotalActionablePending(0);
        return;
      }
      if (
        !force &&
        cachedPendingCounts &&
        cachedPendingCounts.uid === user.uid &&
        Date.now() - cachedPendingCounts.fetchedAt < PENDING_COUNTS_TTL_MS
      ) {
        setCountsMap(cachedPendingCounts.counts);
        setCustomPricingPending(cachedPendingCounts.customPricingPending);
        setTotalActionablePending(cachedPendingCounts.totalActionablePending);
        return;
      }
      try {
        const res = await adminFetch<{
          counts?: Record<string, number>;
          customPricingPending?: number;
          totalActionablePending?: number;
        }>("/api/admin/pending-counts", getIdToken);
        if (res.ok) {
          const nextMap = res.data?.counts && typeof res.data.counts === "object" ? res.data.counts : {};
          const cpCount = Math.max(0, Number(res.data?.customPricingPending ?? nextMap["/admin/custom-pricing"] ?? 0));
          const totalCount = Math.max(0, Number(res.data?.totalActionablePending ?? nextMap["/admin"] ?? cpCount));
          cachedPendingCounts = {
            uid: user.uid,
            counts: nextMap,
            customPricingPending: cpCount,
            totalActionablePending: totalCount,
            fetchedAt: Date.now(),
          };
          setCountsMap(nextMap);
          setCustomPricingPending(cpCount);
          setTotalActionablePending(totalCount);
        }
      } catch {
        // Non-fatal: keep last known badge counts
      }
    },
    [user, getIdToken]
  );

  // Kill switch 3-second press-and-hold state
  const [killSwitchActive, setKillSwitchActive] = React.useState(false);
  const [togglingKillSwitch, setTogglingKillSwitch] = React.useState(false);
  const [holdProgress, setHoldProgress] = React.useState(0);
  const [isHolding, setIsHolding] = React.useState(false);
  const holdTimerRef = React.useRef<ReturnType<typeof setInterval> | null>(null);
  const holdProgressRef = React.useRef(0);

  React.useEffect(() => {
    let active = true;
    if (authLoading) return;

    (async () => {
      if (!user) {
        cachedAdminSession = null;
        if (active) {
          setIsAdmin(false);
          setCheckingAdmin(false);
        }
        return;
      }

      if (
        cachedAdminSession &&
        cachedAdminSession.uid === user.uid &&
        Date.now() - cachedAdminSession.verifiedAt < ADMIN_SESSION_TTL_MS
      ) {
        if (active) {
          setIsAdmin(cachedAdminSession.isAdmin);
          setKillSwitchActive(cachedAdminSession.killSwitchActive);
          setCheckingAdmin(false);
        }
        return;
      }

      if (active) setCheckingAdmin(true);
      try {
        const res = await adminFetch<{ isAdmin?: boolean }>("/api/admin/session", getIdToken);
        if (!active) return;
        const ok = res.ok && Boolean(res.data?.isAdmin);
        let ksActive = false;

        if (ok) {
          const ks = await adminFetch<{ state?: { active?: boolean } }>(
            "/api/admin/kill-switch",
            getIdToken
          );
          if (active && ks.ok) {
            ksActive = Boolean(ks.data?.state?.active);
          }
        }
        if (ok || res.status === 403) {
          cachedAdminSession = {
            uid: user.uid,
            isAdmin: ok,
            killSwitchActive: ksActive,
            verifiedAt: Date.now(),
          };
        } else {
          cachedAdminSession = null;
        }
        if (active) {
          setIsAdmin(ok);
          setKillSwitchActive(ksActive);
        }
      } catch {
        if (active) setIsAdmin(false);
      } finally {
        if (active) setCheckingAdmin(false);
      }
    })();

    return () => {
      active = false;
    };
  }, [authLoading, user, getIdToken]);

  React.useEffect(() => {
    const onKsUpdate = (e: Event) => {
      const custom = e as CustomEvent<{ active?: boolean }>;
      if (custom?.detail && typeof custom.detail.active === "boolean") {
        setKillSwitchActive(custom.detail.active);
        if (cachedAdminSession) {
          cachedAdminSession.killSwitchActive = custom.detail.active;
        }
      }
    };
    window.addEventListener("systemKillSwitchUpdated", onKsUpdate);
    return () => window.removeEventListener("systemKillSwitchUpdated", onKsUpdate);
  }, []);

  // Load pending notification counts once per admin session load (event-driven, zero polling)
  React.useEffect(() => {
    if (!isAdmin || !user) return;
    queueMicrotask(() => {
      void fetchPendingCounts(false);
    });
  }, [isAdmin, user, fetchPendingCounts]);

  // Event-driven instant badge updates (on curate/reject/reopen or manual refresh)
  React.useEffect(() => {
    const onCountsUpdated = (e: Event) => {
      const custom = e as CustomEvent<{
        customPricingPending?: number;
        counts?: Record<string, number>;
        refresh?: boolean;
      }>;
      if (typeof custom?.detail?.customPricingPending === "number") {
        const nextCp = Math.max(0, custom.detail.customPricingPending);
        setCountsMap((prev) => {
          const merged = { ...prev, "/admin/custom-pricing": nextCp };
          const nextTotal =
            (merged["/admin/custom-pricing"] || 0) +
            (merged["/admin/bans"] || 0) +
            (merged["/admin/data-requests"] || 0) +
            (merged["/admin/grant-plan"] || 0);
          merged["/admin"] = nextTotal;
          setTotalActionablePending(nextTotal);
          if (user) {
            cachedPendingCounts = {
              uid: user.uid,
              counts: merged,
              customPricingPending: nextCp,
              totalActionablePending: nextTotal,
              fetchedAt: Date.now(),
            };
          }
          return merged;
        });
        setCustomPricingPending(nextCp);
      } else {
        void fetchPendingCounts(true);
      }
    };
    window.addEventListener("adminPendingCountsUpdated", onCountsUpdated);
    return () =>
      window.removeEventListener("adminPendingCountsUpdated", onCountsUpdated);
  }, [user, fetchPendingCounts]);

  const pendingCountsValue = React.useMemo<AdminPendingCounts>(
    () => ({
      counts: countsMap,
      customPricingPending,
      totalActionablePending,
      refreshPendingCounts: () => fetchPendingCounts(true),
    }),
    [countsMap, customPricingPending, totalActionablePending, fetchPendingCounts]
  );

  React.useEffect(() => {
    return () => {
      if (holdTimerRef.current) clearInterval(holdTimerRef.current);
    };
  }, []);

  const toggleKillSwitch = async () => {
    if (togglingKillSwitch || !user || !isAdmin) return;
    setTogglingKillSwitch(true);
    try {
      const nextActive = !killSwitchActive;
      const res = await adminFetch<{ state?: { active?: boolean }; message?: string }>(
        "/api/admin/kill-switch",
        getIdToken,
        {
          method: "POST",
          body: JSON.stringify({
            active: nextActive,
            reason: nextActive
              ? "Emergency outage activated by administrator"
              : "Normal system operations restored",
          }),
        }
      );

      if (!res.ok) {
        toast.error(res.error || "Failed to update kill switch");
        return;
      }

      const confirmedActive = Boolean(res.data?.state?.active ?? nextActive);
      setKillSwitchActive(confirmedActive);
      window.dispatchEvent(
        new CustomEvent("systemKillSwitchUpdated", {
          detail: { active: confirmedActive, updatedAt: Date.now() },
        })
      );
      toast.success(
        confirmedActive
          ? "Emergency Kill Switch ENGAGED"
          : "Emergency Kill Switch DISENGAGED"
      );
    } finally {
      setTogglingKillSwitch(false);
    }
  };

  const startHold = () => {
    if (togglingKillSwitch) return;
    setIsHolding(true);
    holdProgressRef.current = 0;
    setHoldProgress(0);
    if (holdTimerRef.current) clearInterval(holdTimerRef.current);

    holdTimerRef.current = setInterval(() => {
      holdProgressRef.current += 100 / 30; // 3 seconds
      if (holdProgressRef.current >= 100) {
        setHoldProgress(100);
        if (holdTimerRef.current) {
          clearInterval(holdTimerRef.current);
          holdTimerRef.current = null;
        }
        setIsHolding(false);
        void toggleKillSwitch();
      } else {
        setHoldProgress(holdProgressRef.current);
      }
    }, 100);
  };

  const stopHold = () => {
    if (holdTimerRef.current) {
      clearInterval(holdTimerRef.current);
      holdTimerRef.current = null;
    }
    setIsHolding(false);
    setHoldProgress(0);
    holdProgressRef.current = 0;
  };

  const activeItem =
    ADMIN_NAV_ITEMS.find((item) =>
      item.href === "/admin" ? pathname === "/admin" : pathname?.startsWith(item.href)
    ) || ADMIN_NAV_ITEMS[0];

  const isLoading = authLoading || checkingAdmin;

  return (
    <AdminPendingCountsContext.Provider value={pendingCountsValue}>
    <div className="min-h-svh flex flex-col bg-[var(--ovs-paper)] text-[var(--ovs-ink)]">
      {/* Sticky glass header */}
      <header className="sticky top-0 z-40 px-3 sm:px-5 pt-2.5 pb-2 border-b border-[var(--ovs-line)] bg-[var(--ovs-paper)]/85 backdrop-blur-xl">
        <div className="mx-auto flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <Link
              href="/"
              className="inline-flex items-center gap-2 font-semibold tracking-tight text-[16px] text-[var(--ovs-ink)] shrink-0"
            >
              <BrandMark className="w-6 h-6 text-[var(--ovs-accent)]" />
              <span>XURL</span>
            </Link>
            <span className="h-4 w-px bg-[var(--ovs-line)] hidden sm:block" />
            <span className="hidden sm:inline-flex items-center gap-1.5 rounded-full border border-[var(--ovs-accent)]/30 bg-[var(--ovs-accent)]/10 px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wider text-[var(--ovs-accent)]">
              <ShieldCheck className="w-3.5 h-3.5" />
              Admin Console
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {isAdmin && totalActionablePending > 0 ? (
              <Link
                href={customPricingPending > 0 ? "/admin/custom-pricing" : "/admin"}
                aria-label={`${totalActionablePending} pending admin item${totalActionablePending === 1 ? "" : "s"}`}
                className="inline-flex h-9 items-center gap-1.5 rounded-full border border-amber-500/35 bg-amber-500/12 px-2 sm:px-3 text-xs font-semibold text-amber-700 dark:text-amber-300 hover:bg-amber-500/20 transition-colors shrink-0"
              >
                <span className="relative flex h-2 w-2 shrink-0">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-amber-500 opacity-75" />
                  <span className="relative inline-flex rounded-full h-2 w-2 bg-amber-500" />
                </span>
                <span className="tabular-nums">{formatBadgeCount(totalActionablePending)}</span>
                <span className="hidden md:inline">pending</span>
              </Link>
            ) : null}

            <Link
              href="/dashboard"
              aria-label="Back to App"
              className="inline-flex h-9 w-9 sm:w-auto items-center justify-center gap-1.5 rounded-full border border-[var(--ovs-line)] sm:px-3.5 text-xs font-medium text-[var(--ovs-ink2)] hover:text-[var(--ovs-ink)] hover:bg-[var(--ovs-ink)]/5 transition-colors shrink-0"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Back to App</span>
            </Link>

            <button
              type="button"
              onClick={(e) => toggleTheme(e)}
              aria-label={resolvedTheme === "dark" ? "Switch to daylight" : "Switch to dusk"}
              className="w-9 h-9 rounded-full inline-flex items-center justify-center border border-[var(--ovs-line)] text-[var(--ovs-ink)] hover:bg-[var(--ovs-ink)]/5 transition-colors cursor-pointer"
            >
              <span key={resolvedTheme} className="xurl-theme-icon">
                {resolvedTheme === "dark" ? (
                  <Sun className="w-4 h-4" />
                ) : (
                  <Moon className="w-4 h-4" />
                )}
              </span>
            </button>

            {user ? (
              <button
                type="button"
                onClick={() => void signOut()}
                disabled={signingOut}
                aria-busy={signingOut}
                aria-label={signingOut ? "Signing out" : "Sign out"}
                className="h-9 w-9 sm:w-auto sm:px-3 rounded-full border border-[var(--ovs-line)] inline-flex items-center justify-center gap-1.5 text-xs font-medium hover:bg-[var(--ovs-ink)]/5 transition-all cursor-pointer disabled:opacity-65 disabled:cursor-wait shrink-0"
              >
                {signingOut ? (
                  <BrandLoader size="xs" decorative className="text-[var(--ovs-accent)]" />
                ) : (
                  <LogOut className="w-3.5 h-3.5" />
                )}
                <span className="hidden sm:inline">{signingOut ? "Out…" : "Out"}</span>
              </button>
            ) : null}
          </div>
        </div>
      </header>

      {isLoading ? (
        <main className="flex-1 flex items-center justify-center p-6">
          <div className="w-full max-w-md">
            <BrandLoaderCard label="Verifying administrator session…" />
          </div>
        </main>
      ) : !user || !isAdmin ? (
        <main className="relative min-h-[calc(100svh-57px)] w-full overflow-x-clip flex flex-col justify-center px-4 sm:px-10 lg:px-16 py-8 sm:py-10">
          {/* Oversized subtle botanical brand watermark */}
          <div
            aria-hidden="true"
            style={{ contain: "layout style paint" }}
            className="pointer-events-none fixed -right-24 -top-16 md:-right-16 md:top-1/2 md:-translate-y-1/2 z-0 text-[var(--ovs-accent)] opacity-[0.06] dark:opacity-[0.08] select-none"
          >
            <BrandMark className="w-[340px] h-[340px] sm:w-[480px] sm:h-[480px] lg:w-[660px] lg:h-[660px]" />
          </div>

          <section className="relative z-10 w-full max-w-6xl mx-auto flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6 sm:gap-10 lg:gap-16">
            {/* Left typographic anchor */}
            <div className="shrink-0 select-none flex flex-col items-start">
              <div className="inline-flex items-center gap-2 text-[13px] font-medium mb-2">
                <span
                  className="inline-block w-2 h-2 rounded-full bg-[var(--ovs-accent)]"
                  aria-hidden="true"
                />
                <span className="text-[var(--ovs-ink2)]">Restricted workspace</span>
              </div>
              <div
                aria-label="HTTP 403"
                className="font-semibold tracking-[-0.065em] leading-[0.86] pr-[0.08em] pb-[0.04em] text-[clamp(80px,22vw,132px)] sm:text-[clamp(116px,18vw,172px)] lg:text-[clamp(160px,16vw,236px)]"
                style={{
                  background:
                    "linear-gradient(180deg, var(--ovs-ink) 0%, color-mix(in srgb, var(--ovs-accent) 78%, var(--ovs-ink)) 62%, color-mix(in srgb, var(--ovs-paper) 55%, var(--ovs-accent)) 100%)",
                  WebkitBackgroundClip: "text",
                  backgroundClip: "text",
                  color: "transparent",
                }}
              >
                403
              </div>
            </div>

            {/* Right content directly on canvas — zero card box */}
            <div className="w-full max-w-[520px] space-y-5 text-left">
              <div className="space-y-2.5">
                <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.16em] text-[var(--ovs-accent)]">
                  <ShieldAlert className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>Admin Authorization</span>
                </div>
                <h1 className="text-[26px] sm:text-[38px] lg:text-[44px] font-semibold tracking-[-0.03em] leading-[1.08] text-[var(--ovs-ink)]">
                  Admin access required
                </h1>
                <p className="text-[14px] sm:text-[16px] leading-relaxed text-[var(--ovs-ink2)] max-w-[46ch]">
                  This workspace is strictly restricted to accounts configured in{" "}
                  <code className="rounded bg-[var(--ovs-ink)]/6 dark:bg-white/10 px-1.5 py-0.5 font-mono text-[12px] sm:text-[13px] text-[var(--ovs-ink)]">
                    ADMIN_EMAIL
                  </code>{" "}
                  /{" "}
                  <code className="rounded bg-[var(--ovs-ink)]/6 dark:bg-white/10 px-1.5 py-0.5 font-mono text-[12px] sm:text-[13px] text-[var(--ovs-ink)]">
                    ADMIN_EMAILS
                  </code>
                  .
                </p>
              </div>

              {user?.email ? (
                <div className="flex flex-wrap items-center gap-2 py-2.5 border-y border-[var(--ovs-line)] text-[12.5px] sm:text-[13px] min-w-0">
                  <span className="text-[var(--ovs-ink2)] shrink-0">Signed in as</span>
                  <span className="font-mono font-medium text-[var(--ovs-ink)] truncate">
                    {user.email}
                  </span>
                  <span className="text-rose-600 dark:text-rose-400 font-medium shrink-0">
                    (not authorized)
                  </span>
                </div>
              ) : (
                <div className="h-px w-full bg-[var(--ovs-line)]" aria-hidden="true" />
              )}

              <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 sm:gap-3 pt-0.5">
                <Link
                  href="/login?next=/admin"
                  className="h-11 sm:h-12 px-6 sm:px-7 rounded-full bg-[var(--ovs-ink)] text-[var(--ovs-paper)] text-[14px] font-semibold inline-flex items-center justify-center gap-2 hover:opacity-90 transition-opacity whitespace-nowrap"
                >
                  Sign in with admin account
                </Link>
                <Link
                  href="/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="h-11 sm:h-12 px-6 sm:px-7 rounded-full border border-[var(--ovs-line)] text-[var(--ovs-ink)] text-[14px] font-medium inline-flex items-center justify-center gap-2 hover:bg-[var(--ovs-ink)]/5 transition-colors whitespace-nowrap"
                >
                  Go Home
                </Link>
              </div>
            </div>
          </section>
        </main>
      ) : (
        <div className="flex-1 flex flex-col lg:flex-row min-h-0">
          {/* Desktop Sidebar */}
          <aside className="hidden lg:flex lg:w-72 lg:shrink-0 flex-col border-r border-[var(--ovs-line)] bg-[var(--ovs-card)]/60 p-4 sticky top-[57px] h-[calc(100svh-57px)]">
            <div className="rounded-2xl border border-[var(--ovs-line)] bg-[var(--ovs-card)] p-4 mb-4">
              <div className="flex items-center gap-2">
                <span className="relative flex h-2 w-2">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[var(--ovs-accent)] opacity-75" />
                  <span className="relative inline-flex rounded-full h-2 w-2 bg-[var(--ovs-accent)]" />
                </span>
                <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[var(--ovs-ink2)]">
                  Operate XURL
                </p>
              </div>
              <p className="mt-1.5 text-sm font-semibold text-[var(--ovs-ink)]">
                Control Center
              </p>
              <p className="mt-0.5 text-xs text-[var(--ovs-ink2)]">
                {APP_VERSION_TAG} · Server-verified session
              </p>
            </div>

            <nav
              aria-label="Admin navigation"
              className="flex-1 overflow-y-auto no-scrollbar space-y-1 pr-0.5"
            >
              {ADMIN_NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active =
                  item.href === "/admin"
                    ? pathname === "/admin"
                    : pathname?.startsWith(item.href);

                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={`relative isolate flex items-center gap-3 rounded-2xl px-3.5 py-2.5 text-[13.5px] font-medium transition-colors ${
                      active
                        ? "text-[var(--ovs-ink)] font-semibold"
                        : "text-[var(--ovs-ink2)] hover:text-[var(--ovs-ink)] hover:bg-[var(--ovs-ink)]/5"
                    }`}
                  >
                    {active ? (
                      <motion.div
                        layoutId="admin-sidebar-pill"
                        transition={{ type: "spring", stiffness: 360, damping: 30 }}
                        className="absolute inset-0 rounded-2xl border border-[var(--ovs-accent)]/30 bg-[var(--ovs-accent)]/12 z-0"
                      />
                    ) : null}
                    <Icon
                      className={`relative z-10 w-4 h-4 shrink-0 ${
                        active ? "text-[var(--ovs-accent)]" : ""
                      }`}
                    />
                    <span className="relative z-10 truncate flex-1">{item.label}</span>
                    {(() => {
                      const badge = getAdminNavBadgeMeta(item.href, countsMap);
                      if (!badge) return null;
                      return (
                        <span
                          aria-label={`${badge.count} items`}
                          className={`relative z-10 ml-auto inline-flex min-w-[20px] h-5 items-center justify-center rounded-full border px-1.5 text-[11px] font-bold tabular-nums shrink-0 ${getAdminBadgeToneClass(badge.tone)}`}
                        >
                          {badge.label}
                        </span>
                      );
                    })()}
                  </Link>
                );
              })}
            </nav>

            {/* Bottom Admin Badge + 3s Hold Kill Switch */}
            <div className="mt-4 rounded-2xl border border-[var(--ovs-line)] bg-[var(--ovs-card)] p-3.5">
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0 flex-1">
                  <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-[var(--ovs-ink2)]">
                    Signed in
                  </p>
                  <p className="truncate text-xs font-semibold text-[var(--ovs-ink)] mt-0.5">
                    {user.email}
                  </p>
                  <p className="text-[11px] text-[var(--ovs-accent)] font-medium mt-0.5">
                    Admin verified
                  </p>
                </div>

                <div className="shrink-0 flex flex-col items-center">
                  <button
                    type="button"
                    title={
                      killSwitchActive
                        ? "Hold 3s to DISENGAGE Kill Switch"
                        : "Hold 3s to ENGAGE Emergency Kill Switch"
                    }
                    onMouseDown={startHold}
                    onMouseUp={stopHold}
                    onMouseLeave={stopHold}
                    onTouchStart={startHold}
                    onTouchEnd={stopHold}
                    onClick={(e) => e.preventDefault()}
                    aria-label="Emergency Kill Switch (hold 3 seconds)"
                    className={`relative flex h-11 w-11 items-center justify-center rounded-2xl border transition-all select-none cursor-pointer ${
                      killSwitchActive
                        ? "border-red-500 bg-red-600 text-white shadow-[0_0_16px_rgba(220,38,38,0.45)]"
                        : "border-[var(--ovs-line)] bg-[var(--ovs-paper)] text-[var(--ovs-ink2)] hover:border-red-400 hover:text-red-500"
                    }`}
                  >
                    <svg
                      className="absolute inset-0 h-full w-full -rotate-90 pointer-events-none"
                      viewBox="0 0 44 44"
                    >
                      <circle
                        cx="22"
                        cy="22"
                        r="19"
                        className="stroke-current/15 fill-none"
                        strokeWidth="3"
                      />
                      <circle
                        cx="22"
                        cy="22"
                        r="19"
                        className={`fill-none transition-all duration-75 ${
                          killSwitchActive ? "stroke-white" : "stroke-red-500"
                        }`}
                        strokeWidth="3"
                        strokeDasharray="119.38"
                        strokeDashoffset={119.38 - (119.38 * holdProgress) / 100}
                        strokeLinecap="round"
                      />
                    </svg>
                    {togglingKillSwitch ? (
                      <Loader2 className="w-4 h-4 animate-spin relative z-10" />
                    ) : (
                      <Power className="w-4 h-4 relative z-10" />
                    )}
                  </button>
                  <span className="text-[9px] font-bold uppercase tracking-wider text-[var(--ovs-ink2)] mt-1">
                    {isHolding
                      ? `${Math.max(1, Math.ceil((3000 - holdProgress * 30) / 1000))}s`
                      : killSwitchActive
                      ? "ACTIVE"
                      : "HOLD 3S"}
                  </span>
                </div>
              </div>
              {killSwitchActive ? (
                <div className="mt-2.5 pt-2 border-t border-red-500/30 flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-red-500">
                  <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
                  <span>Outage mode active</span>
                </div>
              ) : null}
            </div>
          </aside>

          {/* Mobile horizontal tabs */}
          <div className="lg:hidden border-b border-[var(--ovs-line)] bg-[var(--ovs-paper)]/95 px-3 py-3 sticky top-[57px] z-30 backdrop-blur-xl">
            <div className="flex items-center justify-between gap-2 mb-2">
              <p className="text-sm font-semibold text-[var(--ovs-ink)] truncate">
                {activeItem.label}
              </p>
              <button
                type="button"
                title={
                  killSwitchActive
                    ? "Hold 3s to DISENGAGE Kill Switch"
                    : "Hold 3s to ENGAGE Emergency Kill Switch"
                }
                onMouseDown={startHold}
                onMouseUp={stopHold}
                onMouseLeave={stopHold}
                onTouchStart={startHold}
                onTouchEnd={stopHold}
                onTouchCancel={stopHold}
                onClick={(e) => e.preventDefault()}
                disabled={togglingKillSwitch}
                aria-label="Emergency Kill Switch (hold 3 seconds)"
                className={`relative overflow-hidden inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[11px] font-semibold select-none cursor-pointer transition-colors ${
                  killSwitchActive
                    ? "bg-red-600 text-white"
                    : "border border-[var(--ovs-line)] text-[var(--ovs-ink2)]"
                }`}
              >
                {holdProgress > 0 ? (
                  <span
                    aria-hidden="true"
                    className={`pointer-events-none absolute inset-y-0 left-0 transition-[width] duration-75 ${
                      killSwitchActive ? "bg-white/25" : "bg-red-500/20"
                    }`}
                    style={{ width: `${holdProgress}%` }}
                  />
                ) : null}
                {togglingKillSwitch ? (
                  <Loader2 className="relative z-10 w-3 h-3 animate-spin" />
                ) : (
                  <Power className="relative z-10 w-3 h-3" />
                )}
                <span className="relative z-10">
                  {isHolding
                    ? `Hold ${Math.max(1, Math.ceil((3000 - holdProgress * 30) / 1000))}s`
                    : killSwitchActive
                    ? "Kill Switch ON"
                    : "Hold 3s: Kill"}
                </span>
              </button>
            </div>
            <div className="flex gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
              {ADMIN_NAV_ITEMS.map((item) => {
                const active =
                  item.href === "/admin"
                    ? pathname === "/admin"
                    : pathname?.startsWith(item.href);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-medium transition-colors ${
                      active
                        ? "bg-[var(--ovs-ink)] text-[var(--ovs-paper)]"
                        : "border border-[var(--ovs-line)] bg-[var(--ovs-card)] text-[var(--ovs-ink2)]"
                    }`}
                  >
                    <span>{item.label}</span>
                    {(() => {
                      const badge = getAdminNavBadgeMeta(item.href, countsMap);
                      if (!badge) return null;
                      return (
                        <span
                          aria-label={`${badge.count} items`}
                          className={`inline-flex min-w-[18px] h-[18px] items-center justify-center rounded-full px-1 text-[10px] font-bold tabular-nums shrink-0 ${getAdminMobileBadgeToneClass(badge.tone)}`}
                        >
                          {badge.label}
                        </span>
                      );
                    })()}
                  </Link>
                );
              })}
            </div>
          </div>

          {/* Page Content */}
          <main className="flex-1 min-w-0 p-4 sm:p-6 lg:p-8">
            <div className="mx-auto max-w-6xl space-y-6">{children}</div>
          </main>
        </div>
      )}
    </div>
    </AdminPendingCountsContext.Provider>
  );
}
