"use client";

import * as React from "react";
import { Plus, RefreshCw, Tag, Trash2, Users, X } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/components/providers/AuthProvider";
import { BrandLoaderCard } from "@/components/ui/BrandLoader";
import {
  ADMIN_BTN_ACCENT,
  ADMIN_BTN_SECONDARY,
  ADMIN_CARD,
  ADMIN_INPUT,
  adminFetch,
  formatDateTime,
} from "@/components/admin/admin-utils";

interface PromoCodeItem {
  id: string;
  code: string;
  discountType: "percentage" | "fixed" | "free_plan";
  discountValue: number;
  usageCount?: number;
  usageLimit?: number | null;
  perUserLimit?: number | null;
  firstTimeOnly?: boolean;
  isActive: boolean;
  status?: string;
  expiresAt?: number | null;
}

interface RedemptionItem {
  id: string;
  userId?: string;
  userEmail?: string;
  planId?: string;
  redeemedAt?: number;
}

export default function AdminPromoCodesPage() {
  const { getIdToken } = useAuth();
  const [items, setItems] = React.useState<PromoCodeItem[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [creating, setCreating] = React.useState(false);

  const [code, setCode] = React.useState("");
  const [discountType, setDiscountType] = React.useState<"percentage" | "fixed" | "free_plan">("percentage");
  const [discountValue, setDiscountValue] = React.useState("15");
  const [usageLimit, setUsageLimit] = React.useState("");
  const [perUserLimit, setPerUserLimit] = React.useState("1");
  const [firstTimeOnly, setFirstTimeOnly] = React.useState(false);

  const [redemptionsModal, setRedemptionsModal] = React.useState<{
    code: string;
    items: RedemptionItem[];
  } | null>(null);

  const loadPromos = React.useCallback(async () => {
    setLoading(true);
    try {
      const res = await adminFetch<{ items?: PromoCodeItem[] }>("/api/admin/promo-codes", getIdToken);
      if (!res.ok) {
        toast.error(res.error || "Failed to load promo codes");
        return;
      }
      setItems(Array.isArray(res.data.items) ? res.data.items : []);
    } finally {
      setLoading(false);
    }
  }, [getIdToken]);

  React.useEffect(() => {
    queueMicrotask(() => void loadPromos());
  }, [loadPromos]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreating(true);
    try {
      const res = await adminFetch("/api/admin/promo-codes", getIdToken, {
        method: "POST",
        body: JSON.stringify({
          code: code.trim().toUpperCase(),
          discountType,
          discountValue: discountType === "free_plan" ? 100 : Number(discountValue),
          usageLimit: usageLimit ? Number(usageLimit) : null,
          perUserLimit: perUserLimit ? Number(perUserLimit) : null,
          firstTimeOnly,
          isActive: true,
        }),
      });
      if (!res.ok) {
        toast.error(res.error || "Failed to create promo code");
        return;
      }
      toast.success(`Promo code ${code.trim().toUpperCase()} created`);
      setCode("");
      setUsageLimit("");
      await loadPromos();
    } finally {
      setCreating(false);
    }
  };

  const togglePromo = async (item: PromoCodeItem) => {
    const res = await adminFetch(`/api/admin/promo-codes/${item.id}`, getIdToken, {
      method: "PATCH",
      body: JSON.stringify({ isActive: !item.isActive }),
    });
    if (!res.ok) {
      toast.error(res.error || "Failed to update promo code");
      return;
    }
    toast.success(item.isActive ? "Promo paused" : "Promo activated");
    await loadPromos();
  };

  const deletePromo = async (item: PromoCodeItem) => {
    const res = await adminFetch(`/api/admin/promo-codes/${item.id}`, getIdToken, {
      method: "DELETE",
    });
    if (!res.ok) {
      toast.error(res.error || "Failed to delete promo code");
      return;
    }
    toast.success("Promo code deleted");
    await loadPromos();
  };

  const viewRedemptions = async (item: PromoCodeItem) => {
    const res = await adminFetch<{ items?: RedemptionItem[] }>(
      `/api/admin/promo-codes/${item.id}/redemptions`,
      getIdToken
    );
    if (!res.ok) {
      toast.error(res.error || "Failed to load redemptions");
      return;
    }
    setRedemptionsModal({
      code: item.code,
      items: Array.isArray(res.data.items) ? res.data.items : [],
    });
  };

  return (
    <div className="space-y-6">
      <div className={`${ADMIN_CARD} flex flex-col sm:flex-row sm:items-center justify-between gap-4`}>
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-[var(--ovs-accent)]">
            <Tag className="w-4 h-4" />
            <span className="text-[11px] font-bold uppercase tracking-[0.2em]">Checkout Coupons</span>
          </div>
          <h1 className="text-2xl font-semibold tracking-tight">Promo Codes</h1>
          <p className="text-sm text-[var(--ovs-ink2)]">
            Create coupon codes, enforce usage caps, and inspect redemption logs.
          </p>
        </div>
        <button type="button" onClick={() => void loadPromos()} className={ADMIN_BTN_SECONDARY}>
          <RefreshCw className="w-3.5 h-3.5" />
          Refresh
        </button>
      </div>

      <form onSubmit={handleCreate} className={`${ADMIN_CARD} space-y-4`}>
        <h2 className="text-base font-semibold flex items-center gap-2">
          <Plus className="w-4 h-4 text-[var(--ovs-accent)]" />
          Create Promo Code
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <label className="space-y-1 text-xs">
            <span className="font-semibold text-[var(--ovs-ink2)]">Code</span>
            <input
              type="text"
              required
              placeholder="LAUNCH25"
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase())}
              className={`${ADMIN_INPUT} font-mono uppercase`}
            />
          </label>
          <label className="space-y-1 text-xs">
            <span className="font-semibold text-[var(--ovs-ink2)]">Type</span>
            <select
              value={discountType}
              onChange={(e) => setDiscountType(e.target.value as "percentage" | "fixed" | "free_plan")}
              className={ADMIN_INPUT}
            >
              <option value="percentage">Percentage (%)</option>
              <option value="fixed">Fixed (₹)</option>
              <option value="free_plan">Free Plan (100%)</option>
            </select>
          </label>
          <label className="space-y-1 text-xs">
            <span className="font-semibold text-[var(--ovs-ink2)]">Value</span>
            <input
              type="number"
              required={discountType !== "free_plan"}
              disabled={discountType === "free_plan"}
              min={discountType === "free_plan" ? 0 : 1}
              max={discountType === "percentage" ? 100 : undefined}
              value={discountType === "free_plan" ? "100" : discountValue}
              onChange={(e) => setDiscountValue(e.target.value)}
              className={ADMIN_INPUT}
            />
          </label>
          <label className="space-y-1 text-xs">
            <span className="font-semibold text-[var(--ovs-ink2)]">Total Limit</span>
            <input
              type="number"
              min={1}
              placeholder="Unlimited"
              value={usageLimit}
              onChange={(e) => setUsageLimit(e.target.value)}
              className={ADMIN_INPUT}
            />
          </label>
          <label className="space-y-1 text-xs">
            <span className="font-semibold text-[var(--ovs-ink2)]">Per User</span>
            <input
              type="number"
              min={1}
              value={perUserLimit}
              onChange={(e) => setPerUserLimit(e.target.value)}
              className={ADMIN_INPUT}
            />
          </label>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <label className="inline-flex items-center gap-2 text-xs font-medium text-[var(--ovs-ink2)] cursor-pointer">
            <input
              type="checkbox"
              checked={firstTimeOnly}
              onChange={(e) => setFirstTimeOnly(e.target.checked)}
              className="rounded border-[var(--ovs-line)] accent-[var(--ovs-accent)]"
            />
            First-time buyers only
          </label>
          <button type="submit" disabled={creating} className={ADMIN_BTN_ACCENT}>
            <Plus className="w-3.5 h-3.5" />
            {creating ? "Creating…" : "Create Code"}
          </button>
        </div>
      </form>

      {loading ? (
        <BrandLoaderCard label="Loading promo codes…" />
      ) : items.length === 0 ? (
        <div className={`${ADMIN_CARD} text-center text-sm text-[var(--ovs-ink2)]`}>
          No promo codes created yet.
        </div>
      ) : (
        <div className="space-y-3">
          {items.map((item) => (
            <div
              key={item.id}
              className={`${ADMIN_CARD} flex flex-col sm:flex-row sm:items-center justify-between gap-4`}
            >
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-base font-bold text-[var(--ovs-ink)]">
                    {item.code}
                  </span>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider border ${
                      item.isActive
                        ? "border-[var(--ovs-accent)]/30 bg-[var(--ovs-accent)]/10 text-[var(--ovs-accent)]"
                        : "border-[var(--ovs-line)] bg-[var(--ovs-paper)] text-[var(--ovs-ink2)]"
                    }`}
                  >
                    {item.isActive ? "Active" : "Paused"}
                  </span>
                </div>
                <p className="text-xs text-[var(--ovs-ink2)]">
                  Discount:{" "}
                  <strong className="font-mono text-[var(--ovs-ink)]">
                    {item.discountType === "free_plan"
                      ? "Free Plan (100%)"
                      : item.discountType === "percentage"
                      ? `${item.discountValue}%`
                      : `₹${item.discountValue}`}
                  </strong>{" "}
                  · Used:{" "}
                  <strong className="font-mono">
                    {item.usageCount ?? 0}
                    {item.usageLimit ? ` / ${item.usageLimit}` : ""}
                  </strong>
                  {item.firstTimeOnly ? " · First-time only" : ""}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => void viewRedemptions(item)}
                  className={ADMIN_BTN_SECONDARY}
                >
                  <Users className="w-3.5 h-3.5" />
                  Redemptions
                </button>
                <button
                  type="button"
                  onClick={() => void togglePromo(item)}
                  className={ADMIN_BTN_SECONDARY}
                >
                  {item.isActive ? "Pause" : "Activate"}
                </button>
                <button
                  type="button"
                  onClick={() => void deletePromo(item)}
                  aria-label="Delete promo code"
                  className="w-10 h-10 rounded-full border border-red-500/30 text-red-500 hover:bg-red-500/10 inline-flex items-center justify-center cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {redemptionsModal ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4"
          onClick={() => setRedemptionsModal(null)}
        >
          <div
            className="w-full max-w-lg rounded-3xl border border-[var(--ovs-line)] bg-[var(--ovs-card)] p-6 shadow-2xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h2 className="font-semibold text-base">
                Redemptions for <span className="font-mono">{redemptionsModal.code}</span>
              </h2>
              <button
                type="button"
                onClick={() => setRedemptionsModal(null)}
                className="w-8 h-8 rounded-full border border-[var(--ovs-line)] inline-flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="max-h-72 overflow-y-auto space-y-2">
              {redemptionsModal.items.length === 0 ? (
                <p className="text-xs text-[var(--ovs-ink2)]">No redemptions recorded yet.</p>
              ) : (
                redemptionsModal.items.map((r) => (
                  <div
                    key={r.id}
                    className="rounded-xl border border-[var(--ovs-line)] bg-[var(--ovs-paper)] px-3 py-2 text-xs flex justify-between gap-2"
                  >
                    <span className="truncate font-medium">
                      {r.userEmail || r.userId || "User"} · {r.planId || "plan"}
                    </span>
                    <span className="font-mono text-[var(--ovs-ink2)] shrink-0">
                      {formatDateTime(r.redeemedAt)}
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
