"use client";

import * as React from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import {
  Activity,
  ArrowUpRight,
  ClipboardList,
  Coins,
  Gift,
  KeyRound,
  Link2,
  Percent,
  Power,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Tag,
  Trash2,
  UserX,
} from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/components/providers/AuthProvider";
import {
  getAdminBadgeToneClass,
  getAdminNavBadgeMeta,
  useAdminPendingCounts,
} from "@/components/admin/AdminShell";
import { ActivityModal } from "@/components/admin/ActivityModal";
import {
  ADMIN_BTN_SECONDARY,
  ADMIN_CARD,
  adminFetch,
  formatDateShort,
  formatDateTime,
} from "@/components/admin/admin-utils";
import { ALL_PLAN_ORDER, PLAN_CONFIGS, formatPlanTtl, type PlanConfig, type PlanType } from "@/lib/plans";
import { fetchWithTimeout } from "@/lib/utils/fetchWithTimeout";
import type { ActivityEvent } from "@/lib/admin/activity-events";

type ActivityItem = {
  id: string;
  type: string;
  message: string;
  timestamp: number;
};

type ActivitySummary = {
  promo: {
    activeCodes: number;
    recentRedemptions: number;
    limitsReached: number;
  };
  grants: {
    recentGrants: number;
    lastGrantAt?: number;
  };
  purchases: {
    recentTransactions: number;
    lastUpgradeAt?: number;
    sourceSummary: Record<string, number>;
  };
};

function mapSeverity(type: string): ActivityEvent["severity"] {
  if (type === "billing") return "BILLING";
  if (type === "grant") return "ADMIN";
  return "INFO";
}

export default function AdminDashboardPage() {
  const { getIdToken } = useAuth();
  const { counts: adminBadgeCounts } = useAdminPendingCounts();
  const [activity, setActivity] = React.useState<ActivityItem[]>([]);
  const [summary, setSummary] = React.useState<ActivitySummary | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [errorMsg, setErrorMsg] = React.useState<string | null>(null);
  const [warnings, setWarnings] = React.useState<string[]>([]);
  const [lastSyncedAt, setLastSyncedAt] = React.useState<number | null>(null);
  const [livePlans, setLivePlans] = React.useState<Record<PlanType, PlanConfig>>(PLAN_CONFIGS);
  const [activityModalOpen, setActivityModalOpen] = React.useState(false);
  const [killSwitchActive, setKillSwitchActive] = React.useState(false);
  const [togglingKs, setTogglingKs] = React.useState(false);
  const [cleaningDb, setCleaningDb] = React.useState(false);

  const loadDashboard = React.useCallback(async (isManual = false) => {
    setLoading(true);
    setErrorMsg(null);
    setWarnings([]);
    try {
      const [actRes, ksRes, cfgRes] = await Promise.all([
        adminFetch<{ items?: ActivityItem[]; summary?: ActivitySummary; warnings?: string[] }>(
          "/api/admin/activity?limit=50",
          getIdToken
        ),
        adminFetch<{ state?: { active?: boolean } }>("/api/admin/kill-switch", getIdToken),
        fetchWithTimeout("/api/config/public")
          .then((r) => (r.ok ? r.json() : null))
          .catch(() => null),
      ]);

      if (actRes.ok) {
        setActivity(Array.isArray(actRes.data.items) ? actRes.data.items : []);
        setSummary(actRes.data.summary || null);
        if (Array.isArray(actRes.data.warnings) && actRes.data.warnings.length > 0) {
          setWarnings(actRes.data.warnings);
        }
      } else {
        setActivity([]);
        setSummary(null);
        setErrorMsg(actRes.error || "Failed to load admin activity.");
      }

      if (ksRes.ok) {
        setKillSwitchActive(Boolean(ksRes.data?.state?.active));
      } else if (!actRes.ok) {
        setErrorMsg(ksRes.error || actRes.error || "Failed to load admin dashboard.");
      }

      if (cfgRes?.computedPlans) {
        setLivePlans((prev) => ({ ...prev, ...cfgRes.computedPlans }));
      }

      setLastSyncedAt(Date.now());
      if (isManual && actRes.ok) {
        toast.success("Admin dashboard refreshed");
      } else if (isManual && !actRes.ok) {
        toast.error(actRes.error || "Could not refresh activity");
      }
    } finally {
      setLoading(false);
    }
  }, [getIdToken]);

  React.useEffect(() => {
    queueMicrotask(() => void loadDashboard());
  }, [loadDashboard]);

  React.useEffect(() => {
    const onKs = (e: Event) => {
      const custom = e as CustomEvent<{ active?: boolean }>;
      if (custom?.detail && typeof custom.detail.active === "boolean") {
        setKillSwitchActive(custom.detail.active);
      }
    };
    window.addEventListener("systemKillSwitchUpdated", onKs);
    return () => window.removeEventListener("systemKillSwitchUpdated", onKs);
  }, []);

  const runCleanupNow = async () => {
    setCleaningDb(true);
    try {
      const res = await adminFetch<{ totalCleaned?: number; durationMs?: number }>(
        "/api/admin/cleanup",
        getIdToken,
        { method: "POST" }
      );
      if (!res.ok) {
        toast.error(res.error || "Cleanup failed");
        return;
      }
      const cleaned = res.data.totalCleaned ?? 0;
      toast.success(
        cleaned > 0
          ? `Cleaned ${cleaned} stale/expired record${cleaned === 1 ? "" : "s"} (${res.data.durationMs ?? 0}ms)`
          : "Database is already clean — 0 expired records found"
      );
      void loadDashboard();
    } finally {
      setCleaningDb(false);
    }
  };

  const toggleKillSwitch = async () => {
    setTogglingKs(true);
    try {
      const next = !killSwitchActive;
      const res = await adminFetch<{ state?: { active?: boolean } }>(
        "/api/admin/kill-switch",
        getIdToken,
        {
          method: "POST",
          body: JSON.stringify({
            active: next,
            reason: next
              ? "Emergency outage activated by administrator"
              : "Normal system operations restored",
          }),
        }
      );
      if (!res.ok) {
        toast.error(res.error || "Failed to update kill switch");
        return;
      }
      const confirmed = Boolean(res.data?.state?.active ?? next);
      setKillSwitchActive(confirmed);
      window.dispatchEvent(
        new CustomEvent("systemKillSwitchUpdated", {
          detail: { active: confirmed, updatedAt: Date.now() },
        })
      );
      toast.success(confirmed ? "Kill switch engaged" : "Kill switch disengaged");
    } finally {
      setTogglingKs(false);
    }
  };

  const modalEvents = React.useMemo<ActivityEvent[]>(
    () =>
      activity.map((item) => ({
        id: `admin_activity:${item.id}`,
        type: item.type.toUpperCase(),
        actor: null,
        timestamp: item.timestamp,
        sourceCollection: "admin_activity",
        metadata: { message: item.message },
        severity: mapSeverity(item.type),
      })),
    [activity]
  );

  const quickActions = [
    { href: "/admin/promo-codes", label: "Promo Codes", icon: Percent },
    { href: "/admin/grant-plan", label: "Grant Plan", icon: KeyRound },
    { href: "/admin/partial-offers", label: "Partial Offers", icon: Tag },
    { href: "/admin/custom-pricing", label: "Custom Pricing", icon: Coins },
    { href: "/admin/bans", label: "Bans & Appeals", icon: ShieldCheck },
    { href: "/admin/links", label: "Link Manager", icon: Link2 },
    { href: "/admin/data-requests", label: "Data Deletions", icon: UserX },
    { href: "/admin/purchase-history", label: "Purchases", icon: ClipboardList },
  ];

  const sourceSummary = summary?.purchases.sourceSummary || {};
  const sourceLabel = Object.keys(sourceSummary).length
    ? Object.entries(sourceSummary)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 2)
        .map(([k, v]) => `${k}: ${v}`)
        .join(" · ")
    : "No source data";

  return (
    <div className="space-y-6">
      {errorMsg ? (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-xs text-red-700 dark:text-red-300"
        >
          <div className="flex items-center gap-2 font-medium">
            <ShieldAlert className="w-4 h-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
          <button
            type="button"
            onClick={() => void loadDashboard(true)}
            disabled={loading}
            className="inline-flex h-8 items-center gap-1.5 rounded-full border border-red-500/30 bg-[var(--ovs-card)] px-3 text-xs font-semibold text-[var(--ovs-ink)] hover:bg-red-500/10 cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`w-3 h-3 ${loading ? "animate-spin" : ""}`} />
            Retry
          </button>
        </div>
      ) : warnings.length > 0 ? (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-500/30 bg-amber-500/10 px-4 py-2.5 text-xs text-amber-800 dark:text-amber-300"
        >
          <span>Partial data loaded — could not query: {warnings.join(", ")}.</span>
          <button
            type="button"
            onClick={() => void loadDashboard(true)}
            disabled={loading}
            className="underline font-semibold cursor-pointer disabled:opacity-50"
          >
            Retry
          </button>
        </div>
      ) : null}

      {/* Top Hero + Recent Events */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className={`${ADMIN_CARD} lg:col-span-8 flex flex-col justify-between gap-5`}>
          <div className="space-y-3">
            <div className="inline-flex items-center gap-2 rounded-full border border-[var(--ovs-accent)]/30 bg-[var(--ovs-accent)]/10 px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-[var(--ovs-accent)]">
              <Sparkles className="w-3.5 h-3.5" />
              <span>Admin Overview</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-[var(--ovs-ink)]">
              Operate and monitor XURL
            </h1>
            <p className="text-sm text-[var(--ovs-ink2)] max-w-2xl leading-relaxed">
              Manage plans, global and private offers, promo codes, grants, moderation, link policies, data requests, and billing from one unified control center.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center sm:justify-between gap-3 pt-4 border-t border-[var(--ovs-line)]">
            <div className="flex flex-wrap items-center gap-2 text-sm min-w-0">
              <Power
                className={`w-4 h-4 shrink-0 ${
                  killSwitchActive ? "text-red-500" : "text-[var(--ovs-accent)]"
                }`}
              />
              <span className="text-[var(--ovs-ink2)]">System Status:</span>
              <strong
                className={
                  killSwitchActive ? "text-red-500" : "text-[var(--ovs-accent)]"
                }
              >
                {killSwitchActive ? "Kill Switch ACTIVE (Paused)" : "Normal operations"}
              </strong>
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center gap-2 w-full sm:w-auto">
              {lastSyncedAt ? (
                <span className="hidden md:inline text-[11px] font-mono text-[var(--ovs-ink2)] whitespace-nowrap">
                  Synced {formatDateTime(lastSyncedAt)}
                </span>
              ) : null}
              <div className="grid grid-cols-2 sm:flex items-center gap-2 w-full sm:w-auto">
                <button
                  type="button"
                  onClick={() => void loadDashboard(true)}
                  disabled={loading}
                  className={`${ADMIN_BTN_SECONDARY} justify-center whitespace-nowrap w-full sm:w-auto`}
                >
                  <RefreshCw className={`w-3.5 h-3.5 shrink-0 ${loading ? "animate-spin" : ""}`} />
                  <span>Refresh</span>
                </button>
                <button
                  type="button"
                  onClick={() => void runCleanupNow()}
                  disabled={cleaningDb}
                  className={`${ADMIN_BTN_SECONDARY} justify-center whitespace-nowrap w-full sm:w-auto`}
                >
                  <Trash2 className="w-3.5 h-3.5 shrink-0" />
                  <span>{cleaningDb ? "Cleaning…" : "Clean Expired"}</span>
                </button>
              </div>
              <button
                type="button"
                onClick={() => void toggleKillSwitch()}
                disabled={togglingKs}
                className={`inline-flex h-10 sm:h-10 w-full sm:w-auto items-center justify-center gap-2 rounded-full px-5 text-xs font-semibold whitespace-nowrap shrink-0 transition-opacity cursor-pointer disabled:opacity-50 ${
                  killSwitchActive
                    ? "bg-[var(--ovs-accent)] text-[#10150d]"
                    : "bg-red-600 text-white hover:bg-red-700"
                }`}
              >
                <Power className="w-3.5 h-3.5 shrink-0" />
                <span>
                  {togglingKs
                    ? "Updating…"
                    : killSwitchActive
                    ? "Disengage Hold"
                    : "Engage Kill Switch"}
                </span>
              </button>
            </div>
          </div>
        </div>

        <div className={`${ADMIN_CARD} lg:col-span-4 flex flex-col`}>
          <div className="flex items-center justify-between gap-2 mb-4">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[var(--ovs-ink2)]">
                System activity
              </p>
              <h2 className="text-base font-semibold text-[var(--ovs-ink)]">
                Recent events
              </h2>
            </div>
            <button
              type="button"
              onClick={() => setActivityModalOpen(true)}
              className="inline-flex items-center gap-1 rounded-full border border-[var(--ovs-line)] px-3 py-1.5 text-xs font-semibold text-[var(--ovs-accent)] hover:bg-[var(--ovs-ink)]/5 cursor-pointer"
            >
              View all
              <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="space-y-2.5 flex-1">
            {loading ? (
              <div className="rounded-2xl border border-[var(--ovs-line)] bg-[var(--ovs-paper)] p-4 text-xs text-[var(--ovs-ink2)]">
                Loading activity…
              </div>
            ) : activity.length === 0 ? (
              <div className="rounded-2xl border border-[var(--ovs-line)] bg-[var(--ovs-paper)] p-4 text-xs text-[var(--ovs-ink2)]">
                No recent admin activity found.
              </div>
            ) : (
              activity.slice(0, 3).map((item) => (
                <div
                  key={item.id}
                  className="rounded-2xl border border-[var(--ovs-line)] bg-[var(--ovs-paper)]/60 p-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--ovs-accent)]">
                      {item.type.replace(/_/g, " ")}
                    </span>
                    <span className="text-[10px] font-mono text-[var(--ovs-ink2)]">
                      {formatDateTime(item.timestamp)}
                    </span>
                  </div>
                  <p className="mt-1 text-xs font-medium text-[var(--ovs-ink)] line-clamp-2">
                    {item.message}
                  </p>
                </div>
              ))
            )}
          </div>
        </div>
      </section>

      {/* KPI Summary Cards */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-5">
        <motion.div whileHover={{ y: -3 }} transition={{ type: "spring", stiffness: 320, damping: 26 }}>
          <Link
            href="/admin/promo-codes"
            className={`${ADMIN_CARD} flex flex-col h-full hover:border-[var(--ovs-accent)]/40 transition-colors group`}
          >
            <div className="flex items-start justify-between">
              <div className="w-10 h-10 rounded-2xl border border-[var(--ovs-line)] bg-[var(--ovs-paper)] flex items-center justify-center text-[var(--ovs-accent)]">
                <Percent className="w-5 h-5" />
              </div>
              <ArrowUpRight className="w-4 h-4 text-[var(--ovs-ink2)] group-hover:text-[var(--ovs-accent)] transition-colors" />
            </div>
            <h3 className="mt-4 text-lg font-semibold text-[var(--ovs-ink)]">Promo Codes</h3>
            <p className="text-xs text-[var(--ovs-ink2)] mt-1">
              Create discounts, toggle availability, inspect redemptions.
            </p>
            <div className="mt-4 space-y-2 text-xs">
              <div className="flex justify-between rounded-xl bg-[var(--ovs-paper)] px-3 py-2">
                <span className="text-[var(--ovs-ink2)]">Active codes</span>
                <strong className="font-mono">{summary?.promo.activeCodes ?? "—"}</strong>
              </div>
              <div className="flex justify-between rounded-xl bg-[var(--ovs-paper)] px-3 py-2">
                <span className="text-[var(--ovs-ink2)]">Recent redemptions</span>
                <strong className="font-mono">{summary?.promo.recentRedemptions ?? "—"}</strong>
              </div>
              <div className="flex justify-between rounded-xl bg-[var(--ovs-paper)] px-3 py-2">
                <span className="text-[var(--ovs-ink2)]">Limits reached</span>
                <strong className="font-mono">{summary?.promo.limitsReached ?? "—"}</strong>
              </div>
            </div>
          </Link>
        </motion.div>

        <motion.div whileHover={{ y: -3 }} transition={{ type: "spring", stiffness: 320, damping: 26 }}>
          <Link
            href="/admin/grant-plan"
            className={`${ADMIN_CARD} flex flex-col h-full hover:border-[var(--ovs-accent)]/40 transition-colors group`}
          >
            <div className="flex items-start justify-between">
              <div className="w-10 h-10 rounded-2xl border border-[var(--ovs-line)] bg-[var(--ovs-paper)] flex items-center justify-center text-[var(--ovs-accent)]">
                <Gift className="w-5 h-5" />
              </div>
              <ArrowUpRight className="w-4 h-4 text-[var(--ovs-ink2)] group-hover:text-[var(--ovs-accent)] transition-colors" />
            </div>
            <h3 className="mt-4 text-lg font-semibold text-[var(--ovs-ink)]">Grants & Gifts</h3>
            <p className="text-xs text-[var(--ovs-ink2)] mt-1">
              Grant plans or link quotas and manage active gifts.
            </p>
            <div className="mt-4 space-y-2 text-xs">
              <div className="flex justify-between rounded-xl bg-[var(--ovs-paper)] px-3 py-2">
                <span className="text-[var(--ovs-ink2)]">Grants (90d)</span>
                <strong className="font-mono">{summary?.grants.recentGrants ?? "—"}</strong>
              </div>
              <div className="flex justify-between rounded-xl bg-[var(--ovs-paper)] px-3 py-2">
                <span className="text-[var(--ovs-ink2)]">Last granted</span>
                <strong className="font-mono">
                  {formatDateShort(summary?.grants.lastGrantAt)}
                </strong>
              </div>
              <div className="flex justify-between rounded-xl bg-[var(--ovs-paper)] px-3 py-2">
                <span className="text-[var(--ovs-ink2)]">Moderation</span>
                <strong className="inline-flex items-center gap-1 text-[var(--ovs-accent)]">
                  <ShieldAlert className="w-3 h-3" /> Active
                </strong>
              </div>
            </div>
          </Link>
        </motion.div>

        <motion.div whileHover={{ y: -3 }} transition={{ type: "spring", stiffness: 320, damping: 26 }}>
          <Link
            href="/admin/purchase-history"
            className={`${ADMIN_CARD} flex flex-col h-full hover:border-[var(--ovs-accent)]/40 transition-colors group`}
          >
            <div className="flex items-start justify-between">
              <div className="w-10 h-10 rounded-2xl border border-[var(--ovs-line)] bg-[var(--ovs-paper)] flex items-center justify-center text-[var(--ovs-accent)]">
                <ClipboardList className="w-5 h-5" />
              </div>
              <ArrowUpRight className="w-4 h-4 text-[var(--ovs-ink2)] group-hover:text-[var(--ovs-accent)] transition-colors" />
            </div>
            <h3 className="mt-4 text-lg font-semibold text-[var(--ovs-ink)]">Purchases</h3>
            <p className="text-xs text-[var(--ovs-ink2)] mt-1">
              Inspect orders, Razorpay payments, and upgrades.
            </p>
            <div className="mt-4 space-y-2 text-xs">
              <div className="flex justify-between rounded-xl bg-[var(--ovs-paper)] px-3 py-2">
                <span className="text-[var(--ovs-ink2)]">Transactions (30d)</span>
                <strong className="font-mono">
                  {summary?.purchases.recentTransactions ?? "—"}
                </strong>
              </div>
              <div className="flex justify-between rounded-xl bg-[var(--ovs-paper)] px-3 py-2">
                <span className="text-[var(--ovs-ink2)]">Last upgrade</span>
                <strong className="font-mono">
                  {formatDateShort(summary?.purchases.lastUpgradeAt)}
                </strong>
              </div>
              <div className="flex justify-between rounded-xl bg-[var(--ovs-paper)] px-3 py-2 gap-2">
                <span className="text-[var(--ovs-ink2)] shrink-0">Sources</span>
                <strong className="font-mono truncate">{sourceLabel}</strong>
              </div>
            </div>
          </Link>
        </motion.div>
      </section>

      {/* Quick Actions */}
      <section className={ADMIN_CARD}>
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div className="flex items-center gap-2">
            <Activity className="w-4 h-4 text-[var(--ovs-accent)]" />
            <h2 className="text-base font-semibold text-[var(--ovs-ink)]">Quick Actions</h2>
          </div>
          <span className="text-xs text-[var(--ovs-ink2)]">Jump directly to any module</span>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          {quickActions.map((a) => {
            const Icon = a.icon;
            return (
              <Link
                key={a.href}
                href={a.href}
                className="flex items-center justify-between gap-2 rounded-2xl border border-[var(--ovs-line)] bg-[var(--ovs-paper)]/60 px-3.5 py-2.5 text-xs font-semibold text-[var(--ovs-ink)] hover:border-[var(--ovs-accent)]/40 hover:bg-[var(--ovs-accent)]/10 transition-colors"
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <Icon className="w-4 h-4 text-[var(--ovs-accent)] shrink-0" />
                  <span className="truncate">{a.label}</span>
                </span>
                {(() => {
                  const badge = getAdminNavBadgeMeta(a.href, adminBadgeCounts);
                  if (!badge) return null;
                  return (
                    <span
                      aria-label={`${badge.count} items`}
                      className={`inline-flex min-w-[20px] h-5 items-center justify-center rounded-full border px-1.5 text-[10.5px] font-bold tabular-nums shrink-0 ${getAdminBadgeToneClass(badge.tone)}`}
                    >
                      {badge.label}
                    </span>
                  );
                })()}
              </Link>
            );
          })}
        </div>
      </section>

      {/* Plan Defaults Snapshot */}
      <section className={ADMIN_CARD}>
        <div className="flex items-center justify-between gap-3 mb-4">
          <div className="flex items-center gap-2">
            <SlidersHorizontal className="w-4 h-4 text-[var(--ovs-accent)]" />
            <h2 className="text-base font-semibold text-[var(--ovs-ink)]">
              Active Plan Snapshot
            </h2>
          </div>
          <Link
            href="/admin/plans"
            className="text-xs font-semibold text-[var(--ovs-accent)] hover:underline inline-flex items-center gap-1"
          >
            Edit overrides <ArrowUpRight className="w-3.5 h-3.5" />
          </Link>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {ALL_PLAN_ORDER.map((k) => {
            const cfg = livePlans[k] || PLAN_CONFIGS[k];
            return (
              <div
                key={k}
                className="rounded-2xl border border-[var(--ovs-line)] bg-[var(--ovs-paper)]/50 p-4 space-y-1"
              >
                <div className="flex justify-between items-center">
                  <span className="font-semibold text-sm text-[var(--ovs-ink)]">{cfg.label}</span>
                  <span className="font-mono text-xs font-semibold text-[var(--ovs-accent)]">
                    ₹{cfg.priceINR}
                  </span>
                </div>
                <p className="text-xs text-[var(--ovs-ink2)]">
                  {cfg.limit.toLocaleString()} links · {formatPlanTtl(cfg.ttlMs)}
                </p>
              </div>
            );
          })}
        </div>
      </section>

      <ActivityModal
        open={activityModalOpen}
        title="Recent events"
        subtitle="System activity"
        items={modalEvents}
        loading={loading}
        onClose={() => setActivityModalOpen(false)}
      />
    </div>
  );
}
