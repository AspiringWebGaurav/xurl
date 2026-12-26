"use client";

import * as React from "react";
import { BarChart3, Download, Globe, MonitorSmartphone } from "lucide-react";
import { BrandLoaderCard } from "@/components/ui/BrandLoader";
import { toast } from "sonner";
import { AppShell } from "@/components/shell/AppShell";
import { AnalyticsGate } from "@/components/analytics/AnalyticsGate";
import { useAuth } from "@/components/providers/AuthProvider";
import { fetchWithTimeout } from "@/lib/utils/fetchWithTimeout";

interface AnalyticsResponse {
  plan?: string;
  hasLinks?: boolean;
  summary?: {
    totalClicks?: number;
    activeLinks?: number;
    topLinks?: { slug: string; originalUrl?: string; totalClicks?: number }[];
  };
  timeline?: { date: string; clicks: number; uniqueVisitors?: number }[];
  referrers?: Record<string, number>;
  countries?: Record<string, number>;
  devices?: Record<string, number>;
  browsers?: Record<string, number>;
  os?: Record<string, number>;
  utms?: Record<string, number>;
  bots?: number;
  humans?: number;
}

function BreakdownCard({
  title,
  icon,
  data,
}: {
  title: string;
  icon: React.ReactNode;
  data?: Record<string, number>;
}) {
  const entries = Object.entries(data || {}).sort((a, b) => b[1] - a[1]).slice(0, 6);
  const max = entries[0]?.[1] || 1;
  return (
    <div className="rounded-2xl border border-[var(--ovs-line)] bg-[var(--ovs-card)] p-5 space-y-4">
      <div className="flex items-center gap-2 font-semibold text-sm">
        {icon}
        <span>{title}</span>
      </div>
      {entries.length === 0 ? (
        <p className="text-xs text-[var(--ovs-ink2)]">No data recorded yet.</p>
      ) : (
        <div className="space-y-2.5">
          {entries.map(([key, count]) => (
            <div key={key} className="space-y-1">
              <div className="flex justify-between text-xs">
                <span className="truncate font-medium capitalize">{key}</span>
                <span className="font-mono text-[var(--ovs-ink2)]">{count.toLocaleString()}</span>
              </div>
              <div className="h-1.5 rounded-full bg-[var(--ovs-ink)]/8 overflow-hidden">
                <div
                  className="h-full rounded-full bg-[var(--ovs-accent)]"
                  style={{ width: `${Math.max(4, (count / max) * 100)}%` }}
                />
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default function AnalyticsPage() {
  const { user, loading: authLoading, getIdToken } = useAuth();
  const [data, setData] = React.useState<AnalyticsResponse | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState(false);
  const [retrying, setRetrying] = React.useState(false);

  const loadAnalytics = React.useCallback(
    async (opts?: { isRetry?: boolean; isActive?: () => boolean }) => {
      const checkActive = opts?.isActive ?? (() => true);
      if (opts?.isRetry) {
        setRetrying(true);
        setError(false);
      }

      if (!user) {
        await Promise.resolve();
        if (checkActive()) {
          setData(null);
          setError(false);
          setLoading(false);
          setRetrying(false);
        }
        return;
      }

      try {
        let token = await getIdToken();
        if (!token) {
          if (checkActive()) setError(true);
          return;
        }
        let res = await fetchWithTimeout("/api/analytics/dashboard", {
          headers: { Authorization: `Bearer ${token}` },
        });
        // Retry once with a force-refreshed ID token on 401
        if (res.status === 401) {
          const freshToken = await user.getIdToken(true);
          if (freshToken && freshToken !== token) {
            token = freshToken;
            res = await fetchWithTimeout("/api/analytics/dashboard", {
              headers: { Authorization: `Bearer ${token}` },
            });
          }
        }
        if (!checkActive()) return;
        if (res.ok) {
          setData(await res.json());
          setError(false);
        } else {
          setData(null);
          setError(true);
        }
      } catch {
        if (checkActive()) {
          setData(null);
          setError(true);
        }
      } finally {
        if (checkActive()) {
          setLoading(false);
          setRetrying(false);
        }
      }
    },
    [user, getIdToken]
  );

  React.useEffect(() => {
    if (authLoading) return;
    let active = true;
    const timer = window.setTimeout(() => {
      void loadAnalytics({ isActive: () => active });
    }, 0);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [authLoading, loadAnalytics]);

  const timeline = data?.timeline || [];
  const maxClicks = Math.max(1, ...timeline.map((t) => t.clicks || 0));

  const exportCsv = async () => {
    try {
      const token = await getIdToken();
      if (token) {
        const res = await fetchWithTimeout("/api/user/analytics/export", {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (res.ok) {
          const blob = await res.blob();
          const a = document.createElement("a");
          a.href = URL.createObjectURL(blob);
          a.download = "xurl-analytics.csv";
          a.click();
          URL.revokeObjectURL(a.href);
          toast.success("Analytics CSV exported");
          return;
        }
      }
    } catch {
      // Fall back to client-side timeline CSV below
    }
    if (!timeline.length) {
      toast.error("No analytics data available to export yet.");
      return;
    }
    const csv = [
      ["date", "clicks", "uniqueVisitors"],
      ...timeline.map((t) => [t.date, String(t.clicks), String(t.uniqueVisitors ?? 0)]),
    ]
      .map((r) => r.join(","))
      .join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "xurl-analytics.csv";
    a.click();
    URL.revokeObjectURL(a.href);
    toast.success("Analytics CSV exported");
  };

  const isSignedOut = !authLoading && !user;
  const isFreeOrGuest = data?.plan === "free" || data?.plan === "guest";
  const hasLinks =
    data?.hasLinks ??
    ((data?.summary?.activeLinks ?? 0) > 0 || (data?.summary?.topLinks?.length ?? 0) > 0);
  const hasClicks = (data?.summary?.totalClicks ?? 0) > 0 || timeline.some((t) => t.clicks > 0);

  const isNoLinks = !loading && !error && Boolean(data) && !hasLinks;
  const isUpgradeRequired = !loading && !error && isFreeOrGuest && hasLinks;
  const isNoClicks = !loading && !error && Boolean(data) && !isFreeOrGuest && hasLinks && !hasClicks;
  const isErrorState = !loading && error;
  const isSingleView =
    isSignedOut || loading || isNoLinks || isUpgradeRequired || isNoClicks || isErrorState;

  return (
    <AppShell
      fitViewport={isSingleView}
      maxWidth="max-w-6xl"
      title={isSingleView ? undefined : "Analytics"}
      subtitle={
        isSingleView
          ? undefined
          : "Hobby-quota-optimized daily click rollups, device breakdowns, referrers, and bot filtering."
      }
      action={
        isSingleView ? undefined : (
          <button
            type="button"
            onClick={exportCsv}
            disabled={!timeline.length}
            className="h-10 sm:h-9 px-4 rounded-full border border-[var(--ovs-line)] bg-[var(--ovs-card)] text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            <Download className="w-3.5 h-3.5" /> Export CSV
          </button>
        )
      }
    >
      {isSignedOut ? (
        <AnalyticsGate mode="signed-out" />
      ) : loading ? (
        <BrandLoaderCard label="Loading analytics…" />
      ) : isErrorState ? (
        <AnalyticsGate
          mode="error"
          planName={data?.plan}
          onRetry={() => void loadAnalytics({ isRetry: true })}
          retrying={retrying}
        />
      ) : isNoLinks ? (
        <AnalyticsGate mode="no-links" planName={data?.plan} />
      ) : isUpgradeRequired ? (
        <AnalyticsGate mode="upgrade" planName={data?.plan} />
      ) : isNoClicks ? (
        <AnalyticsGate mode="no-clicks" planName={data?.plan} />
      ) : (
        <div className="space-y-6">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-2.5 sm:gap-4">
            <div className="rounded-2xl border border-[var(--ovs-line)] bg-[var(--ovs-card)] p-3.5 sm:p-5 min-w-0">
              <p className="text-xs text-[var(--ovs-ink2)]">Total Clicks</p>
              <p className="text-2xl sm:text-3xl font-semibold tabular-nums mt-1 truncate">
                {(data?.summary?.totalClicks ?? 0).toLocaleString()}
              </p>
            </div>
            <div className="rounded-2xl border border-[var(--ovs-line)] bg-[var(--ovs-card)] p-3.5 sm:p-5 min-w-0">
              <p className="text-xs text-[var(--ovs-ink2)]">Active Links</p>
              <p className="text-2xl sm:text-3xl font-semibold tabular-nums mt-1 truncate">
                {(data?.summary?.activeLinks ?? 0).toLocaleString()}
              </p>
            </div>
            <div className="rounded-2xl border border-[var(--ovs-line)] bg-[var(--ovs-card)] p-3.5 sm:p-5 min-w-0">
              <p className="text-xs text-[var(--ovs-ink2)]">Human Clicks</p>
              <p className="text-2xl sm:text-3xl font-semibold tabular-nums mt-1 truncate">
                {(data?.humans ?? 0).toLocaleString()}
              </p>
            </div>
            <div className="rounded-2xl border border-[var(--ovs-line)] bg-[var(--ovs-card)] p-3.5 sm:p-5 min-w-0">
              <p className="text-xs text-[var(--ovs-ink2)]">Bot / Preview</p>
              <p className="text-2xl sm:text-3xl font-semibold tabular-nums mt-1 truncate">
                {(data?.bots ?? 0).toLocaleString()}
              </p>
            </div>
          </div>

          {/* Timeline bar chart */}
          <div className="rounded-3xl border border-[var(--ovs-line)] bg-[var(--ovs-card)] p-5 sm:p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-semibold">Click Timeline</h2>
              <span className="text-xs font-mono text-[var(--ovs-ink2)]">
                {timeline.length} day{timeline.length === 1 ? "" : "s"}
              </span>
            </div>
            {timeline.length === 0 ? (
              <p className="text-sm text-[var(--ovs-ink2)] py-8 text-center">
                No click activity recorded in this retention window yet.
              </p>
            ) : (
              <div className="h-48 flex items-end gap-1.5 overflow-x-auto pb-2">
                {timeline.map((t) => (
                  <div key={t.date} className="flex-1 min-w-[20px] flex flex-col items-center gap-1.5 group">
                    <span className="text-[10px] font-mono text-[var(--ovs-ink2)] opacity-0 group-hover:opacity-100 transition-opacity">
                      {t.clicks}
                    </span>
                    <div
                      className="w-full max-w-[32px] rounded-t-lg bg-[var(--ovs-accent)]/85 group-hover:bg-[var(--ovs-accent)] transition-colors"
                      style={{ height: `${Math.max(4, (t.clicks / maxClicks) * 140)}px` }}
                      title={`${t.date}: ${t.clicks} clicks`}
                    />
                    <span className="text-[9.5px] font-mono text-[var(--ovs-ink2)]">
                      {t.date.slice(5)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            <BreakdownCard
              title="Devices"
              icon={<MonitorSmartphone className="w-4 h-4 text-[var(--ovs-accent)]" />}
              data={data?.devices}
            />
            <BreakdownCard
              title="Countries"
              icon={<Globe className="w-4 h-4 text-[var(--ovs-accent)]" />}
              data={data?.countries}
            />
            <BreakdownCard
              title="Referrers"
              icon={<BarChart3 className="w-4 h-4 text-[var(--ovs-accent)]" />}
              data={data?.referrers}
            />
            <BreakdownCard
              title="Browsers"
              icon={<MonitorSmartphone className="w-4 h-4 text-[var(--ovs-accent)]" />}
              data={data?.browsers}
            />
            <BreakdownCard
              title="Operating Systems"
              icon={<MonitorSmartphone className="w-4 h-4 text-[var(--ovs-accent)]" />}
              data={data?.os}
            />
            {data?.utms && Object.keys(data.utms).length > 0 ? (
              <BreakdownCard
                title="UTM Campaigns"
                icon={<BarChart3 className="w-4 h-4 text-[var(--ovs-accent)]" />}
                data={data.utms}
              />
            ) : null}
          </div>
        </div>
      )}
    </AppShell>
  );
}
