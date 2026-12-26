"use client";

import * as React from "react";
import { Percent, Plus, RefreshCw, RotateCcw, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/components/providers/AuthProvider";
import { BrandLoaderCard } from "@/components/ui/BrandLoader";
import {
  ADMIN_BTN_ACCENT,
  ADMIN_BTN_DANGER,
  ADMIN_BTN_SECONDARY,
  ADMIN_CARD,
  ADMIN_INPUT,
  ADMIN_TEXTAREA,
  adminFetch,
  formatDateTime,
} from "@/components/admin/admin-utils";

interface PartialOfferItem {
  id: string;
  targetEmail: string;
  title: string;
  description?: string;
  discountType: "percentage" | "flat" | "custom_price";
  discountValue: number;
  plans?: string[];
  isActive: boolean;
  isRevoked?: boolean;
  redemptionCount?: number;
  usageLimit?: number | null;
  expiresAt?: number | null;
  createdAt?: number;
}

export default function AdminPartialOffersPage() {
  const { getIdToken } = useAuth();
  const [items, setItems] = React.useState<PartialOfferItem[]>([]);
  const [renderedAt, setRenderedAt] = React.useState<number>(0);
  const [loading, setLoading] = React.useState(true);
  const [submitting, setSubmitting] = React.useState(false);

  const [targetEmail, setTargetEmail] = React.useState("");
  const [title, setTitle] = React.useState("");
  const [description, setDescription] = React.useState("");
  const [discountType, setDiscountType] = React.useState<"percentage" | "flat" | "custom_price">("percentage");
  const [discountValue, setDiscountValue] = React.useState("25");
  const [plan, setPlan] = React.useState("pro");
  const [expiresAt, setExpiresAt] = React.useState("");

  const loadOffers = React.useCallback(async () => {
    setLoading(true);
    try {
      const res = await adminFetch<{ items?: PartialOfferItem[] }>("/api/admin/partial-offers", getIdToken);
      if (!res.ok) {
        toast.error(res.error || "Failed to load partial offers");
        return;
      }
      setItems(Array.isArray(res.data.items) ? res.data.items : []);
      setRenderedAt(Date.now());
    } finally {
      setLoading(false);
    }
  }, [getIdToken]);

  React.useEffect(() => {
    queueMicrotask(() => void loadOffers());
  }, [loadOffers]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await adminFetch("/api/admin/partial-offers", getIdToken, {
        method: "POST",
        body: JSON.stringify({
          targetEmail: targetEmail.trim().toLowerCase(),
          title: title.trim(),
          description: description.trim() || undefined,
          discountType,
          discountValue: Number(discountValue),
          plans: [plan],
          billingCycle: "all",
          expiresAt: expiresAt ? new Date(expiresAt).getTime() : null,
          isActive: true,
          usageLimit: 1,
          perUserLimit: 1,
        }),
      });
      if (!res.ok) {
        toast.error(res.error || "Failed to create partial offer");
        return;
      }
      toast.success("Partial offer created");
      setTargetEmail("");
      setTitle("");
      setDescription("");
      setDiscountValue("25");
      setExpiresAt("");
      await loadOffers();
    } finally {
      setSubmitting(false);
    }
  };

  const toggleActive = async (item: PartialOfferItem) => {
    const res = await adminFetch(`/api/admin/partial-offers/${item.id}`, getIdToken, {
      method: "PATCH",
      body: JSON.stringify({ isActive: !item.isActive }),
    });
    if (!res.ok) {
      toast.error(res.error || "Failed to update offer");
      return;
    }
    toast.success(item.isActive ? "Offer paused" : "Offer activated");
    await loadOffers();
  };

  const revokeAndRevert = async (item: PartialOfferItem) => {
    const res = await adminFetch<{ message?: string }>(
      `/api/admin/partial-offers/${item.id}/revoke`,
      getIdToken,
      { method: "POST" }
    );
    if (!res.ok) {
      toast.error(res.error || "Failed to revoke offer");
      return;
    }
    toast.success(res.data?.message || "Offer revoked and claimed user reverted");
    await loadOffers();
  };

  const deleteOffer = async (item: PartialOfferItem) => {
    const res = await adminFetch(`/api/admin/partial-offers/${item.id}`, getIdToken, {
      method: "DELETE",
    });
    if (!res.ok) {
      toast.error(res.error || "Failed to delete offer");
      return;
    }
    toast.success("Offer deleted");
    await loadOffers();
  };

  return (
    <div className="space-y-6">
      <div className={`${ADMIN_CARD} flex flex-col sm:flex-row sm:items-center justify-between gap-4`}>
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-[var(--ovs-accent)]">
            <Percent className="w-4 h-4" />
            <span className="text-[11px] font-bold uppercase tracking-[0.2em]">Targeted Pricing</span>
          </div>
          <h1 className="text-2xl font-semibold tracking-tight">Partial Offers</h1>
          <p className="text-sm text-[var(--ovs-ink2)]">
            Issue private discounts or custom prices targeted to a specific email, or revoke claimed offers.
          </p>
        </div>
        <button type="button" onClick={() => void loadOffers()} className={ADMIN_BTN_SECONDARY}>
          <RefreshCw className="w-3.5 h-3.5" />
          Refresh
        </button>
      </div>

      <form onSubmit={handleCreate} className={`${ADMIN_CARD} space-y-4`}>
        <h2 className="text-base font-semibold flex items-center gap-2">
          <Plus className="w-4 h-4 text-[var(--ovs-accent)]" />
          Create Targeted Offer
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          <label className="space-y-1 text-xs">
            <span className="font-semibold text-[var(--ovs-ink2)]">Target Email</span>
            <input
              type="email"
              required
              placeholder="user@example.com"
              value={targetEmail}
              onChange={(e) => setTargetEmail(e.target.value)}
              className={ADMIN_INPUT}
            />
          </label>
          <label className="space-y-1 text-xs">
            <span className="font-semibold text-[var(--ovs-ink2)]">Title</span>
            <input
              type="text"
              required
              placeholder="VIP Partner Discount"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className={ADMIN_INPUT}
            />
          </label>
          <label className="space-y-1 text-xs">
            <span className="font-semibold text-[var(--ovs-ink2)]">Plan</span>
            <select value={plan} onChange={(e) => setPlan(e.target.value)} className={ADMIN_INPUT}>
              <option value="starter">Starter</option>
              <option value="pro">Pro</option>
              <option value="business">Business</option>
              <option value="enterprise">Enterprise</option>
              <option value="vip">VIP</option>
            </select>
          </label>
          <label className="space-y-1 text-xs">
            <span className="font-semibold text-[var(--ovs-ink2)]">Discount Type</span>
            <select
              value={discountType}
              onChange={(e) => setDiscountType(e.target.value as "percentage" | "flat" | "custom_price")}
              className={ADMIN_INPUT}
            >
              <option value="percentage">Percentage (%)</option>
              <option value="flat">Flat Off (₹)</option>
              <option value="custom_price">Custom Final Price (₹)</option>
            </select>
          </label>
          <label className="space-y-1 text-xs">
            <span className="font-semibold text-[var(--ovs-ink2)]">Value</span>
            <input
              type="number"
              required
              min={0}
              value={discountValue}
              onChange={(e) => setDiscountValue(e.target.value)}
              className={ADMIN_INPUT}
            />
          </label>
          <label className="space-y-1 text-xs">
            <span className="font-semibold text-[var(--ovs-ink2)]">Expires (optional)</span>
            <input
              type="datetime-local"
              value={expiresAt}
              onChange={(e) => setExpiresAt(e.target.value)}
              className={ADMIN_INPUT}
            />
          </label>
        </div>
        <label className="block space-y-1 text-xs">
          <span className="font-semibold text-[var(--ovs-ink2)]">Description (optional)</span>
          <textarea
            rows={2}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Shown to the recipient when claiming this offer."
            className={ADMIN_TEXTAREA}
          />
        </label>
        <div className="flex justify-end">
          <button type="submit" disabled={submitting} className={ADMIN_BTN_ACCENT}>
            <Plus className="w-3.5 h-3.5" />
            {submitting ? "Creating…" : "Create Partial Offer"}
          </button>
        </div>
      </form>

      {loading ? (
        <BrandLoaderCard label="Loading partial offers…" />
      ) : items.length === 0 ? (
        <div className={`${ADMIN_CARD} text-center text-sm text-[var(--ovs-ink2)]`}>
          No partial offers found.
        </div>
      ) : (
        <div className="space-y-3">
          {items.map((item) => (
            <div
              key={item.id}
              className={`${ADMIN_CARD} flex flex-col lg:flex-row lg:items-center justify-between gap-4`}
            >
              <div className="space-y-1 min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="font-semibold text-base">{item.title}</h3>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider border ${
                      item.isRevoked
                        ? "border-red-500/30 bg-red-500/10 text-red-500"
                        : item.expiresAt && renderedAt > 0 && item.expiresAt <= renderedAt
                        ? "border-amber-500/30 bg-amber-500/10 text-amber-600 dark:text-amber-300"
                        : item.isActive
                        ? "border-[var(--ovs-accent)]/30 bg-[var(--ovs-accent)]/10 text-[var(--ovs-accent)]"
                        : "border-[var(--ovs-line)] bg-[var(--ovs-paper)] text-[var(--ovs-ink2)]"
                    }`}
                  >
                    {item.isRevoked
                      ? "Revoked"
                      : item.expiresAt && renderedAt > 0 && item.expiresAt <= renderedAt
                      ? "Expired"
                      : item.isActive
                      ? "Active"
                      : "Paused"}
                  </span>
                </div>
                <p className="text-xs text-[var(--ovs-ink2)]">
                  Target: <strong className="text-[var(--ovs-ink)]">{item.targetEmail}</strong> ·{" "}
                  Value:{" "}
                  <strong className="font-mono text-[var(--ovs-accent)]">
                    {item.discountType === "percentage"
                      ? `${item.discountValue}% off`
                      : item.discountType === "flat"
                      ? `₹${item.discountValue} off`
                      : `₹${item.discountValue} final`}
                  </strong>{" "}
                  · Plans: {(item.plans || ["all"]).join(", ")} · Uses:{" "}
                  {item.redemptionCount ?? 0}
                  {item.usageLimit != null ? `/${item.usageLimit}` : ""} · Expires:{" "}
                  {item.expiresAt ? formatDateTime(item.expiresAt) : "Never"}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                {!item.isRevoked ? (
                  <>
                    <button
                      type="button"
                      onClick={() => void toggleActive(item)}
                      className={ADMIN_BTN_SECONDARY}
                    >
                      {item.isActive ? "Pause" : "Activate"}
                    </button>
                    <button
                      type="button"
                      onClick={() => void revokeAndRevert(item)}
                      className={ADMIN_BTN_DANGER}
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      Revoke & Revert
                    </button>
                  </>
                ) : null}
                <button
                  type="button"
                  onClick={() => void deleteOffer(item)}
                  aria-label="Delete partial offer"
                  className="w-10 h-10 rounded-full border border-red-500/30 text-red-500 hover:bg-red-500/10 inline-flex items-center justify-center cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
