"use client";

import * as React from "react";
import { Plus, RefreshCw, Save, Tag, Trash2 } from "lucide-react";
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
  formatDateTime,
} from "@/components/admin/admin-utils";

interface GlobalOffer {
  id?: string;
  name: string;
  type: "percentage" | "flat";
  value: number;
  isActive: boolean;
  expiresAt: number | null;
}

interface DynamicConfig {
  plans: Record<string, { priceINR?: number; limit?: number; ttlMs?: number }>;
  offers: GlobalOffer[];
}

export default function AdminOffersPage() {
  const { getIdToken } = useAuth();
  const [config, setConfig] = React.useState<DynamicConfig>({ plans: {}, offers: [] });
  const [loading, setLoading] = React.useState(true);
  const [saving, setSaving] = React.useState(false);

  const [name, setName] = React.useState("");
  const [type, setType] = React.useState<"percentage" | "flat">("percentage");
  const [value, setValue] = React.useState("10");
  const [expiryDate, setExpiryDate] = React.useState("");

  const loadConfig = React.useCallback(async () => {
    setLoading(true);
    try {
      const res = await adminFetch<{ config?: DynamicConfig }>("/api/admin/config", getIdToken);
      if (res.ok && res.data.config) {
        setConfig({
          plans: res.data.config.plans || {},
          offers: Array.isArray(res.data.config.offers) ? res.data.config.offers : [],
        });
      } else {
        toast.error(res.error || "Failed to load global offers");
      }
    } finally {
      setLoading(false);
    }
  }, [getIdToken]);

  React.useEffect(() => {
    queueMicrotask(() => void loadConfig());
  }, [loadConfig]);

  const persistOffers = async (nextOffers: GlobalOffer[], msg: string) => {
    setSaving(true);
    try {
      const nextConfig = { ...config, offers: nextOffers };
      const res = await adminFetch("/api/admin/config", getIdToken, {
        method: "POST",
        body: JSON.stringify({ config: nextConfig }),
      });
      if (!res.ok) {
        toast.error(res.error || "Failed to save global offers");
        return;
      }
      setConfig(nextConfig);
      toast.success(msg);
    } finally {
      setSaving(false);
    }
  };

  const addOffer = async (e: React.FormEvent) => {
    e.preventDefault();
    const numVal = Number(value);
    if (!name.trim() || !Number.isFinite(numVal) || numVal < 0) {
      toast.error("Provide a valid offer name and discount value");
      return;
    }
    const newOffer: GlobalOffer = {
      id: `offer_${Date.now()}`,
      name: name.trim(),
      type,
      value: numVal,
      isActive: true,
      expiresAt: expiryDate ? new Date(expiryDate).getTime() : null,
    };
    await persistOffers([newOffer, ...config.offers], "Global offer added");
    setName("");
    setValue("10");
    setExpiryDate("");
  };

  const toggleOffer = async (idx: number) => {
    const next = config.offers.map((o, i) => (i === idx ? { ...o, isActive: !o.isActive } : o));
    await persistOffers(next, "Offer status updated");
  };

  const removeOffer = async (idx: number) => {
    const next = config.offers.filter((_, i) => i !== idx);
    await persistOffers(next, "Offer deleted");
  };

  if (loading) {
    return <BrandLoaderCard label="Loading global offers…" />;
  }

  return (
    <div className="space-y-6">
      <div className={`${ADMIN_CARD} flex flex-col sm:flex-row sm:items-center justify-between gap-4`}>
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-[var(--ovs-accent)]">
            <Tag className="w-4 h-4" />
            <span className="text-[11px] font-bold uppercase tracking-[0.2em]">Sitewide Discounts</span>
          </div>
          <h1 className="text-2xl font-semibold tracking-tight">Global Offers</h1>
          <p className="text-sm text-[var(--ovs-ink2)]">
            Manage automatic percentage or flat-INR discounts applied across public pricing tiers.
          </p>
        </div>
        <button type="button" onClick={() => void loadConfig()} className={ADMIN_BTN_SECONDARY}>
          <RefreshCw className="w-3.5 h-3.5" />
          Refresh
        </button>
      </div>

      {/* Create form */}
      <form onSubmit={addOffer} className={`${ADMIN_CARD} space-y-4`}>
        <h2 className="text-base font-semibold flex items-center gap-2">
          <Plus className="w-4 h-4 text-[var(--ovs-accent)]" />
          Create Global Offer
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <label className="space-y-1 text-xs">
            <span className="font-semibold text-[var(--ovs-ink2)]">Offer Name</span>
            <input
              type="text"
              required
              placeholder="e.g. Launch Week 20%"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className={ADMIN_INPUT}
            />
          </label>
          <label className="space-y-1 text-xs">
            <span className="font-semibold text-[var(--ovs-ink2)]">Discount Type</span>
            <select
              value={type}
              onChange={(e) => setType(e.target.value as "percentage" | "flat")}
              className={ADMIN_INPUT}
            >
              <option value="percentage">Percentage (%)</option>
              <option value="flat">Flat Amount (₹)</option>
            </select>
          </label>
          <label className="space-y-1 text-xs">
            <span className="font-semibold text-[var(--ovs-ink2)]">
              Value ({type === "percentage" ? "%" : "₹"})
            </span>
            <input
              type="number"
              min={0}
              step="0.01"
              required
              value={value}
              onChange={(e) => setValue(e.target.value)}
              className={ADMIN_INPUT}
            />
          </label>
          <label className="space-y-1 text-xs">
            <span className="font-semibold text-[var(--ovs-ink2)]">Expires At (optional)</span>
            <input
              type="datetime-local"
              value={expiryDate}
              onChange={(e) => setExpiryDate(e.target.value)}
              className={ADMIN_INPUT}
            />
          </label>
        </div>
        <div className="flex justify-end">
          <button type="submit" disabled={saving} className={ADMIN_BTN_ACCENT}>
            <Save className="w-3.5 h-3.5" />
            {saving ? "Saving…" : "Add Offer"}
          </button>
        </div>
      </form>

      {/* Offers list */}
      <div className="space-y-3">
        {config.offers.length === 0 ? (
          <div className={`${ADMIN_CARD} text-center text-sm text-[var(--ovs-ink2)]`}>
            No global offers configured yet.
          </div>
        ) : (
          config.offers.map((offer, idx) => (
            <div
              key={offer.id || `${offer.name}-${idx}`}
              className={`${ADMIN_CARD} flex flex-col sm:flex-row sm:items-center justify-between gap-4`}
            >
              <div className="space-y-1 min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="font-semibold text-base text-[var(--ovs-ink)]">{offer.name}</h3>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider border ${
                      offer.isActive
                        ? "border-[var(--ovs-accent)]/30 bg-[var(--ovs-accent)]/10 text-[var(--ovs-accent)]"
                        : "border-[var(--ovs-line)] bg-[var(--ovs-paper)] text-[var(--ovs-ink2)]"
                    }`}
                  >
                    {offer.isActive ? "Active" : "Paused"}
                  </span>
                </div>
                <p className="text-xs text-[var(--ovs-ink2)]">
                  Discount:{" "}
                  <strong className="font-mono text-[var(--ovs-ink)]">
                    {offer.type === "percentage" ? `${offer.value}% off` : `₹${offer.value} off`}
                  </strong>{" "}
                  · Expires: {offer.expiresAt ? formatDateTime(offer.expiresAt) : "Never"}
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => void toggleOffer(idx)}
                  className={offer.isActive ? ADMIN_BTN_SECONDARY : ADMIN_BTN_PRIMARY}
                >
                  {offer.isActive ? "Pause" : "Activate"}
                </button>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => void removeOffer(idx)}
                  aria-label="Delete offer"
                  className="w-10 h-10 rounded-full border border-red-500/30 text-red-500 hover:bg-red-500/10 inline-flex items-center justify-center cursor-pointer disabled:opacity-50"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
