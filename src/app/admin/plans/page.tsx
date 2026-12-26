"use client";

import * as React from "react";
import { Plus, RefreshCw, Save, SlidersHorizontal, Trash2, Zap } from "lucide-react";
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

interface CustomPlanItem {
  id: string;
  label: string;
  description: string;
  priceINR: number;
  limit: number;
  ttlMs: number;
  slugAllowed: boolean;
  apiAccess: boolean;
  apiQuotaTotal: number;
  badge?: string;
  isPopular: boolean;
  isActive: boolean;
  features?: string[];
}

interface DynamicConfig {
  plans: Record<string, PlanOverride>;
  customPlans: CustomPlanItem[];
  offers: Array<{
    id?: string;
    name: string;
    type: "percentage" | "flat";
    value: number;
    isActive: boolean;
    expiresAt: number | null;
  }>;
}

function slugifyPlanId(name: string): string {
  return name
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40);
}

export default function AdminPlansPage() {
  const { getIdToken } = useAuth();
  const [config, setConfig] = React.useState<DynamicConfig>({
    plans: {},
    customPlans: [],
    offers: [],
  });
  const [loading, setLoading] = React.useState(true);
  const [saving, setSaving] = React.useState(false);
  const [syncing, setSyncing] = React.useState(false);
  const [showNewPlanForm, setShowNewPlanForm] = React.useState(false);
  const [slugTouched, setSlugTouched] = React.useState(false);
  const [newPlanDraft, setNewPlanDraft] = React.useState({
    label: "",
    id: "",
    description: "",
    priceINR: "199",
    limit: "1500",
    apiQuotaTotal: "25000",
    ttlMs: "0",
    badge: "",
    isPopular: false,
  });

  const loadConfig = React.useCallback(async () => {
    setLoading(true);
    try {
      const res = await adminFetch<{ config?: Partial<DynamicConfig> }>("/api/admin/config", getIdToken);
      if (res.ok && res.data.config) {
        setConfig({
          plans: res.data.config.plans || {},
          customPlans: Array.isArray(res.data.config.customPlans)
            ? res.data.config.customPlans
            : [],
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

  const saveConfig = async (nextConfig: DynamicConfig = config) => {
    setSaving(true);
    try {
      const res = await adminFetch("/api/admin/config", getIdToken, {
        method: "POST",
        body: JSON.stringify({ config: nextConfig }),
      });
      if (!res.ok) {
        toast.error(res.error || "Failed to save plan configuration");
        return false;
      }
      setConfig(nextConfig);
      window.dispatchEvent(
        new CustomEvent("adminPendingCountsUpdated", { detail: { refresh: true } })
      );
      toast.success("Plan configuration saved & live pricing cache refreshed");
      return true;
    } finally {
      setSaving(false);
    }
  };

  const handleAddCustomPlan = async (e: React.FormEvent) => {
    e.preventDefault();
    const label = newPlanDraft.label.trim();
    const id = slugifyPlanId(newPlanDraft.id || label);
    const priceINR = Math.max(0, Math.round(Number(newPlanDraft.priceINR) || 0));
    const limit = Math.round(Number(newPlanDraft.limit) || 0);
    const apiQuotaTotal = Math.max(0, Math.round(Number(newPlanDraft.apiQuotaTotal) || 0));
    const ttlMs = Math.max(0, Math.round(Number(newPlanDraft.ttlMs) || 0));

    if (!label) {
      toast.error("Please enter a plan name.");
      return;
    }
    if (id.length < 2) {
      toast.error("Plan ID must be at least 2 characters (letters, numbers, hyphens).");
      return;
    }
    if (ALL_PLAN_ORDER.includes(id as (typeof ALL_PLAN_ORDER)[number])) {
      toast.error(`"${id}" is a built-in plan ID. Choose a unique name.`);
      return;
    }
    if (config.customPlans.some((p) => p.id === id)) {
      toast.error(`A custom plan with ID "${id}" already exists.`);
      return;
    }
    if (limit < 1) {
      toast.error("Link limit must be at least 1.");
      return;
    }
    if (ttlMs > 0 && ttlMs < 60000) {
      toast.error("TTL must be 0 (permanent) or at least 60000ms (1 minute).");
      return;
    }

    const newPlan: CustomPlanItem = {
      id,
      label,
      description: newPlanDraft.description.trim(),
      priceINR,
      limit,
      ttlMs,
      slugAllowed: true,
      apiAccess: apiQuotaTotal > 0,
      apiQuotaTotal,
      badge: newPlanDraft.badge.trim() || undefined,
      isPopular: newPlanDraft.isPopular,
      isActive: true,
    };

    const nextConfig: DynamicConfig = {
      ...config,
      customPlans: [...config.customPlans, newPlan],
    };

    const ok = await saveConfig(nextConfig);
    if (ok) {
      setShowNewPlanForm(false);
      setSlugTouched(false);
      setNewPlanDraft({
        label: "",
        id: "",
        description: "",
        priceINR: "199",
        limit: "1500",
        apiQuotaTotal: "25000",
        ttlMs: "0",
        badge: "",
        isPopular: false,
      });
    }
  };

  const toggleCustomPlanFlag = (id: string, field: "isActive" | "isPopular") => {
    setConfig((prev) => ({
      ...prev,
      customPlans: prev.customPlans.map((p) =>
        p.id === id ? { ...p, [field]: !p[field] } : p
      ),
    }));
  };

  const removeCustomPlan = (id: string) => {
    setConfig((prev) => ({
      ...prev,
      customPlans: prev.customPlans.filter((p) => p.id !== id),
    }));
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

      {/* Custom Dynamic Plans */}
      <section className={`${ADMIN_CARD} space-y-4`}>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold text-[var(--ovs-ink)]">Custom Pricing Cards</h2>
            <p className="text-xs text-[var(--ovs-ink2)]">
              Add brand-new plans that automatically render inside XURL&apos;s responsive pricing grid and mobile carousel.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowNewPlanForm((v) => !v)}
            className={ADMIN_BTN_PRIMARY}
          >
            <Plus className="w-3.5 h-3.5" />
            {showNewPlanForm ? "Close Creator" : "Add New Plan"}
          </button>
        </div>

        {showNewPlanForm ? (
          <form
            onSubmit={handleAddCustomPlan}
            className="rounded-2xl border border-[var(--ovs-accent)]/30 bg-[var(--ovs-paper)]/65 p-4 space-y-3"
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              <label className="space-y-1 text-xs">
                <span className="font-semibold text-[var(--ovs-ink2)]">Plan Name *</span>
                <input
                  type="text"
                  required
                  placeholder="Creator Plus"
                  value={newPlanDraft.label}
                  onChange={(e) => {
                    const label = e.target.value;
                    setNewPlanDraft((d) => ({
                      ...d,
                      label,
                      id: slugTouched ? d.id : slugifyPlanId(label),
                    }));
                  }}
                  className={ADMIN_INPUT}
                />
              </label>

              <label className="space-y-1 text-xs">
                <span className="font-semibold text-[var(--ovs-ink2)]">Slug ID *</span>
                <input
                  type="text"
                  required
                  placeholder="creator-plus"
                  value={newPlanDraft.id}
                  onChange={(e) => {
                    setSlugTouched(true);
                    setNewPlanDraft((d) => ({ ...d, id: slugifyPlanId(e.target.value) }));
                  }}
                  className={ADMIN_INPUT}
                />
              </label>

              <label className="space-y-1 text-xs">
                <span className="font-semibold text-[var(--ovs-ink2)]">Badge (optional)</span>
                <input
                  type="text"
                  placeholder="New"
                  value={newPlanDraft.badge}
                  onChange={(e) => setNewPlanDraft((d) => ({ ...d, badge: e.target.value }))}
                  className={ADMIN_INPUT}
                />
              </label>

              <label className="space-y-1 text-xs">
                <span className="font-semibold text-[var(--ovs-ink2)]">Price (INR) *</span>
                <input
                  type="number"
                  min={0}
                  required
                  value={newPlanDraft.priceINR}
                  onChange={(e) => setNewPlanDraft((d) => ({ ...d, priceINR: e.target.value }))}
                  className={ADMIN_INPUT}
                />
              </label>

              <label className="space-y-1 text-xs">
                <span className="font-semibold text-[var(--ovs-ink2)]">Link Limit *</span>
                <input
                  type="number"
                  min={1}
                  required
                  value={newPlanDraft.limit}
                  onChange={(e) => setNewPlanDraft((d) => ({ ...d, limit: e.target.value }))}
                  className={ADMIN_INPUT}
                />
              </label>

              <label className="space-y-1 text-xs">
                <span className="font-semibold text-[var(--ovs-ink2)]">API Quota</span>
                <input
                  type="number"
                  min={0}
                  value={newPlanDraft.apiQuotaTotal}
                  onChange={(e) =>
                    setNewPlanDraft((d) => ({ ...d, apiQuotaTotal: e.target.value }))
                  }
                  className={ADMIN_INPUT}
                />
              </label>
            </div>

            <label className="block space-y-1 text-xs">
              <span className="font-semibold text-[var(--ovs-ink2)]">Short Description</span>
              <input
                type="text"
                maxLength={160}
                placeholder="Ideal for growing teams needing custom links and fast API throughput."
                value={newPlanDraft.description}
                onChange={(e) =>
                  setNewPlanDraft((d) => ({ ...d, description: e.target.value }))
                }
                className={ADMIN_INPUT}
              />
            </label>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <label className="inline-flex items-center gap-2 text-xs font-medium text-[var(--ovs-ink)] cursor-pointer">
                <input
                  type="checkbox"
                  checked={newPlanDraft.isPopular}
                  onChange={(e) =>
                    setNewPlanDraft((d) => ({ ...d, isPopular: e.target.checked }))
                  }
                  className="rounded border-[var(--ovs-line)] accent-[var(--ovs-accent)]"
                />
                <span>Highlight as featured / popular card</span>
              </label>

              <button type="submit" disabled={saving} className={ADMIN_BTN_ACCENT}>
                <Save className="w-3.5 h-3.5" />
                {saving ? "Publishing…" : "Create & Publish Plan"}
              </button>
            </div>
          </form>
        ) : null}

        {config.customPlans.length === 0 ? (
          <p className="text-xs text-[var(--ovs-ink2)] rounded-xl border border-dashed border-[var(--ovs-line)] px-4 py-3">
            No custom plans added yet. Click <strong>Add New Plan</strong> above to create a dynamic pricing card.
          </p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {config.customPlans.map((plan) => (
              <div
                key={plan.id}
                className="rounded-2xl border border-[var(--ovs-line)] bg-[var(--ovs-paper)]/60 p-4 flex flex-col justify-between gap-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="text-sm font-semibold text-[var(--ovs-ink)] truncate">
                        {plan.label}
                      </h3>
                      {plan.badge ? (
                        <span className="rounded-full border border-[var(--ovs-accent)]/35 bg-[var(--ovs-accent)]/12 px-2 py-0.5 text-[10px] font-bold text-[var(--ovs-accent)]">
                          {plan.badge}
                        </span>
                      ) : null}
                      {plan.isPopular ? (
                        <span className="rounded-full bg-[var(--ovs-ink)] text-[var(--ovs-paper)] px-2 py-0.5 text-[10px] font-bold">
                          Featured
                        </span>
                      ) : null}
                    </div>
                    <p className="text-[11px] font-mono text-[var(--ovs-ink2)] mt-0.5">
                      id: {plan.id} · ₹{plan.priceINR.toLocaleString("en-IN")} · {plan.limit.toLocaleString()} links · {plan.apiQuotaTotal.toLocaleString()} API
                    </p>
                    {plan.description ? (
                      <p className="text-xs text-[var(--ovs-ink2)] mt-1 line-clamp-2">
                        {plan.description}
                      </p>
                    ) : null}
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[var(--ovs-line)] text-xs">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => toggleCustomPlanFlag(plan.id, "isActive")}
                      className={`rounded-full px-2.5 py-1 text-[11px] font-semibold border cursor-pointer ${
                        plan.isActive
                          ? "border-[var(--ovs-accent)]/35 bg-[var(--ovs-accent)]/12 text-[var(--ovs-accent)]"
                          : "border-[var(--ovs-line)] text-[var(--ovs-ink2)]"
                      }`}
                    >
                      {plan.isActive ? "Active" : "Hidden"}
                    </button>
                    <button
                      type="button"
                      onClick={() => toggleCustomPlanFlag(plan.id, "isPopular")}
                      className="rounded-full px-2.5 py-1 text-[11px] font-semibold border border-[var(--ovs-line)] text-[var(--ovs-ink2)] hover:text-[var(--ovs-ink)] cursor-pointer"
                    >
                      {plan.isPopular ? "Unfeature" : "Feature"}
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => removeCustomPlan(plan.id)}
                    className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold text-[#b91c1c] dark:text-[#fca5a5] hover:bg-[#ef4444]/10 cursor-pointer"
                  >
                    <Trash2 className="w-3 h-3" />
                    Remove
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      <div className="flex justify-end">
        <button
          type="button"
          onClick={() => void saveConfig()}
          disabled={saving}
          className={ADMIN_BTN_PRIMARY}
        >
          <Save className="w-3.5 h-3.5" />
          {saving ? "Saving…" : "Save All Changes"}
        </button>
      </div>
    </div>
  );
}
