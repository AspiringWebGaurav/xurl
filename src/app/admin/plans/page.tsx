"use client";

import * as React from "react";
import { RefreshCw, Save, SlidersHorizontal, Zap } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/components/providers/AuthProvider";
import { BrandLoaderCard } from "@/components/ui/BrandLoader";
import {
  ADMIN_BTN_ACCENT,
  ADMIN_BTN_PRIMARY,
  ADMIN_BTN_SECONDARY,
  ADMIN_CARD,
  ADMIN_INPUT,
  adminFetch,
} from "@/components/admin/admin-utils";
import { ALL_PLAN_ORDER, PLAN_CONFIGS, formatPlanTtl } from "@/lib/plans";

interface PlanOverride {
  priceINR?: number;
  limit?: number;
  ttlMs?: number;
}

interface DynamicConfig {
  plans: Record<string, PlanOverride>;
  offers: Array<{
    id?: string;
    name: string;
    type: "percentage" | "flat";
    value: number;
    isActive: boolean;
    expiresAt: number | null;
  }>;
}

export default function AdminPlansPage() {
  const { getIdToken } = useAuth();
  const [config, setConfig] = React.useState<DynamicConfig>({ plans: {}, offers: [] });
  const [loading, setLoading] = React.useState(true);
  const [saving, setSaving] = React.useState(false);
  const [syncing, setSyncing] = React.useState(false);

  const loadConfig = React.useCallback(async () => {
    setLoading(true);
    try {
      const res = await adminFetch<{ config?: DynamicConfig }>("/api/admin/config", getIdToken);
      if (res.ok && res.data.config) {
        setConfig({
          plans: res.data.config.plans || {},
          offers: res.data.config.offers || [],
        });
      } else {
        toast.error(res.error || "Failed to load dynamic plan config");
      }
    } finally {
      setLoading(false);
    }
  }, [getIdToken]);

  React.useEffect(() => {
    queueMicrotask(() => void loadConfig());
  }, [loadConfig]);

  const updateOverride = (planKey: string, field: keyof PlanOverride, raw: string) => {
    setConfig((prev) => {
      const nextPlan = { ...(prev.plans[planKey] || {}) };
      if (raw.trim() === "") {
        delete nextPlan[field];
      } else {
        const num = Number(raw);
        if (!Number.isFinite(num)) return prev;
        nextPlan[field] = num;
      }
      const nextPlans = { ...prev.plans };
      if (Object.keys(nextPlan).length === 0) {
        delete nextPlans[planKey];
      } else {
        nextPlans[planKey] = nextPlan;
      }
      return { ...prev, plans: nextPlans };
    });
  };

  const saveConfig = async () => {
    setSaving(true);
    try {
      const res = await adminFetch("/api/admin/config", getIdToken, {
        method: "POST",
        body: JSON.stringify({ config }),
      });
      if (!res.ok) {
        toast.error(res.error || "Failed to save plan configuration");
        return;
      }
      toast.success("Plan configuration saved & cache invalidated");
    } finally {
      setSaving(false);
    }
  };

  const syncTtl = async () => {
    setSyncing(true);
    try {
      const res = await adminFetch<{ message?: string }>("/api/admin/sync-ttl", getIdToken, {
        method: "POST",
      });
      if (!res.ok) {
        toast.error(res.error || "Failed to sync TTL");
        return;
      }
      toast.success(res.data?.message || "TTL synced successfully");
    } finally {
      setSyncing(false);
    }
  };

  if (loading) {
    return <BrandLoaderCard label="Loading plan configuration…" />;
  }

  return (
    <div className="space-y-6">
      <div className={`${ADMIN_CARD} flex flex-col sm:flex-row sm:items-center justify-between gap-4`}>
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-[var(--ovs-accent)]">
            <SlidersHorizontal className="w-4 h-4" />
            <span className="text-[11px] font-bold uppercase tracking-[0.2em]">Dynamic Config</span>
          </div>
          <h1 className="text-2xl font-semibold tracking-tight">Plan Configuration</h1>
          <p className="text-sm text-[var(--ovs-ink2)]">
            Override base prices, link limits, or TTL durations without redeploying. Leave a field blank to inherit from <code className="font-mono text-xs">lib/plans.ts</code>.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button type="button" onClick={() => void loadConfig()} className={ADMIN_BTN_SECONDARY}>
            <RefreshCw className="w-3.5 h-3.5" />
            Reload
          </button>
          <button
            type="button"
            onClick={() => void syncTtl()}
            disabled={syncing}
            className={ADMIN_BTN_SECONDARY}
          >
            <Zap className={`w-3.5 h-3.5 ${syncing ? "animate-pulse" : ""}`} />
            {syncing ? "Syncing…" : "Sync Existing TTL"}
          </button>
          <button
            type="button"
            onClick={() => void saveConfig()}
            disabled={saving}
            className={ADMIN_BTN_ACCENT}
          >
            <Save className="w-3.5 h-3.5" />
            {saving ? "Saving…" : "Save Changes"}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {ALL_PLAN_ORDER.map((planKey) => {
          const base = PLAN_CONFIGS[planKey];
          const ov = config.plans[planKey] || {};
          const effectiveTtl = ov.ttlMs !== undefined ? ov.ttlMs : base.ttlMs;

          return (
            <div key={planKey} className={`${ADMIN_CARD} space-y-4`}>
              <div className="flex items-center justify-between gap-2 pb-3 border-b border-[var(--ovs-line)]">
                <div>
                  <h2 className="text-base font-semibold text-[var(--ovs-ink)]">{base.label}</h2>
                  <p className="text-xs font-mono text-[var(--ovs-ink2)]">
                    id: {planKey} · default: ₹{base.priceINR} / {base.limit.toLocaleString()} links / {formatPlanTtl(base.ttlMs)}
                  </p>
                </div>
                {Object.keys(ov).length > 0 ? (
                  <span className="rounded-full border border-[var(--ovs-accent)]/30 bg-[var(--ovs-accent)]/10 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[var(--ovs-accent)]">
                    Overridden
                  </span>
                ) : null}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <label className="space-y-1 text-xs">
                  <span className="font-semibold text-[var(--ovs-ink2)]">Price (INR)</span>
                  <input
                    type="number"
                    min={0}
                    placeholder={String(base.priceINR)}
                    value={ov.priceINR ?? ""}
                    onChange={(e) => updateOverride(planKey, "priceINR", e.target.value)}
                    className={ADMIN_INPUT}
                  />
                </label>

                <label className="space-y-1 text-xs">
                  <span className="font-semibold text-[var(--ovs-ink2)]">Link Limit</span>
                  <input
                    type="number"
                    min={1}
                    placeholder={String(base.limit)}
                    value={ov.limit ?? ""}
                    onChange={(e) => updateOverride(planKey, "limit", e.target.value)}
                    className={ADMIN_INPUT}
                  />
                </label>

                <label className="space-y-1 text-xs">
                  <span className="font-semibold text-[var(--ovs-ink2)]">TTL (ms, 0=perm)</span>
                  <input
                    type="number"
                    min={0}
                    placeholder={String(base.ttlMs)}
                    value={ov.ttlMs ?? ""}
                    onChange={(e) => updateOverride(planKey, "ttlMs", e.target.value)}
                    className={ADMIN_INPUT}
                  />
                </label>
              </div>

              <p className="text-[11px] text-[var(--ovs-ink2)]">
                Effective TTL: <strong className="text-[var(--ovs-ink)]">{formatPlanTtl(effectiveTtl)}</strong>
              </p>
            </div>
          );
        })}
      </div>

      <div className="flex justify-end">
        <button
          type="button"
          onClick={() => void saveConfig()}
          disabled={saving}
          className={ADMIN_BTN_PRIMARY}
        >
          <Save className="w-3.5 h-3.5" />
          {saving ? "Saving…" : "Save All Overrides"}
        </button>
      </div>
    </div>
  );
}
