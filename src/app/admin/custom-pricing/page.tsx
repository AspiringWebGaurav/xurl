"use client";

import * as React from "react";
import { Check, Coins, RefreshCw, RotateCcw, X } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/components/providers/AuthProvider";
import { BrandLoaderCard } from "@/components/ui/BrandLoader";
import {
  ADMIN_BTN_ACCENT,
  ADMIN_BTN_DANGER,
  ADMIN_BTN_SECONDARY,
  ADMIN_CARD,
  ADMIN_INPUT,
  adminFetch,
  formatDateTime,
} from "@/components/admin/admin-utils";

interface CustomPricingRequest {
  id: string;
  email: string;
  name?: string;
  company?: string;
  status: string;
  linksNeeded?: number;
  apiQuotaNeeded?: number;
  budgetINR?: number;
  notes?: string;
  adminNotes?: string;
  curatedPriceINR?: number;
  curatedLinks?: number;
  curatedApiQuota?: number;
  createdAt?: number;
}

export default function AdminCustomPricingPage() {
  const { getIdToken } = useAuth();
  const [requests, setRequests] = React.useState<CustomPricingRequest[]>([]);
  const [statusFilter, setStatusFilter] = React.useState("all");
  const [loading, setLoading] = React.useState(true);
  const [activeId, setActiveId] = React.useState<string | null>(null);
  const [priceDraft, setPriceDraft] = React.useState("");
  const [linksDraft, setLinksDraft] = React.useState("");
  const [quotaDraft, setQuotaDraft] = React.useState("");
  const [notesDraft, setNotesDraft] = React.useState("");
  const [submitting, setSubmitting] = React.useState(false);

  const loadRequests = React.useCallback(async () => {
    setLoading(true);
    try {
      const qs = statusFilter !== "all" ? `?status=${statusFilter}` : "";
      const res = await adminFetch<{ requests?: CustomPricingRequest[] }>(
        `/api/admin/custom-pricing${qs}`,
        getIdToken
      );
      if (!res.ok) {
        toast.error(res.error || "Failed to load custom pricing requests");
        return;
      }
      const nextList = Array.isArray(res.data.requests) ? res.data.requests : [];
      setRequests(nextList);
      if (statusFilter === "pending" || statusFilter === "all") {
        const pendingCount = nextList.filter(
          (item) => String(item.status || "").toLowerCase() === "pending"
        ).length;
        window.dispatchEvent(
          new CustomEvent("adminPendingCountsUpdated", {
            detail: { customPricingPending: pendingCount },
          })
        );
      }
    } finally {
      setLoading(false);
    }
  }, [getIdToken, statusFilter]);

  React.useEffect(() => {
    queueMicrotask(() => void loadRequests());
  }, [loadRequests]);

  const openCurate = (req: CustomPricingRequest) => {
    setActiveId(req.id);
    setPriceDraft(String(req.curatedPriceINR || req.budgetINR || 999));
    setLinksDraft(String(req.curatedLinks || req.linksNeeded || 50000));
    setQuotaDraft(String(req.curatedApiQuota || req.apiQuotaNeeded || 100000));
    setNotesDraft(req.adminNotes || "");
  };

  const act = async (req: CustomPricingRequest, action: "curate" | "reject" | "reopen") => {
    setSubmitting(true);
    try {
      const res = await adminFetch<{ message?: string }>(
        `/api/admin/custom-pricing/${req.id}/curate`,
        getIdToken,
        {
          method: "POST",
          body: JSON.stringify(
            action === "curate"
              ? {
                  action,
                  approvedPriceINR: Number(priceDraft),
                  approvedLinks: Number(linksDraft),
                  approvedApiQuota: Number(quotaDraft),
                  notes: notesDraft,
                }
              : { action, notes: notesDraft || undefined }
          ),
        }
      );
      if (!res.ok) {
        toast.error(res.error || `Failed to ${action} proposal`);
        return;
      }
      toast.success(res.data?.message || `Proposal ${action}d`);
      setActiveId(null);
      await loadRequests();
      window.dispatchEvent(
        new CustomEvent("adminPendingCountsUpdated", { detail: { refresh: true } })
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className={`${ADMIN_CARD} flex flex-col sm:flex-row sm:items-center justify-between gap-4`}>
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-[var(--ovs-accent)]">
            <Coins className="w-4 h-4" />
            <span className="text-[11px] font-bold uppercase tracking-[0.2em]">Enterprise Intake</span>
          </div>
          <h1 className="text-2xl font-semibold tracking-tight">Custom Pricing Requests</h1>
          <p className="text-sm text-[var(--ovs-ink2)]">
            Review incoming proposals, curate private VIP offers, reject, or reopen requests.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className={`${ADMIN_INPUT} w-36`}
          >
            <option value="all">All Status</option>
            <option value="pending">Pending</option>
            <option value="curated">Curated</option>
            <option value="rejected">Rejected</option>
          </select>
          <button type="button" onClick={() => void loadRequests()} className={ADMIN_BTN_SECONDARY}>
            <RefreshCw className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {loading ? (
        <BrandLoaderCard label="Loading proposals…" />
      ) : requests.length === 0 ? (
        <div className={`${ADMIN_CARD} text-center text-sm text-[var(--ovs-ink2)]`}>
          No custom pricing requests found for this filter.
        </div>
      ) : (
        <div className="space-y-4">
          {requests.map((req) => (
            <div key={req.id} className={`${ADMIN_CARD} space-y-4`}>
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="font-semibold text-base">{req.email}</h3>
                    <span className="rounded-full border border-[var(--ovs-line)] bg-[var(--ovs-paper)] px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider">
                      {req.status}
                    </span>
                  </div>
                  <p className="text-xs text-[var(--ovs-ink2)]">
                    Links: <strong className="font-mono">{(req.linksNeeded || 0).toLocaleString()}</strong> · API Quota:{" "}
                    <strong className="font-mono">{(req.apiQuotaNeeded || 0).toLocaleString()}</strong> · Submitted:{" "}
                    {formatDateTime(req.createdAt)}
                  </p>
                  {req.notes ? (
                    <p className="text-xs text-[var(--ovs-ink)] bg-[var(--ovs-paper)] rounded-xl p-3 mt-2">
                      {req.notes}
                    </p>
                  ) : null}
                </div>

                <div className="flex flex-wrap gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => openCurate(req)}
                    className={ADMIN_BTN_ACCENT}
                  >
                    <Check className="w-3.5 h-3.5" />
                    Curate
                  </button>
                  {req.status !== "rejected" ? (
                    <button
                      type="button"
                      disabled={submitting}
                      onClick={() => void act(req, "reject")}
                      className={ADMIN_BTN_DANGER}
                    >
                      <X className="w-3.5 h-3.5" />
                      Reject
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={submitting}
                      onClick={() => void act(req, "reopen")}
                      className={ADMIN_BTN_SECONDARY}
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      Reopen
                    </button>
                  )}
                </div>
              </div>

              {activeId === req.id ? (
                <div className="pt-4 border-t border-[var(--ovs-line)] space-y-3">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <label className="space-y-1 text-xs">
                      <span className="font-semibold text-[var(--ovs-ink2)]">Approved Price (₹/mo)</span>
                      <input
                        type="number"
                        value={priceDraft}
                        onChange={(e) => setPriceDraft(e.target.value)}
                        className={ADMIN_INPUT}
                      />
                    </label>
                    <label className="space-y-1 text-xs">
                      <span className="font-semibold text-[var(--ovs-ink2)]">Approved Links</span>
                      <input
                        type="number"
                        value={linksDraft}
                        onChange={(e) => setLinksDraft(e.target.value)}
                        className={ADMIN_INPUT}
                      />
                    </label>
                    <label className="space-y-1 text-xs">
                      <span className="font-semibold text-[var(--ovs-ink2)]">Approved API Quota</span>
                      <input
                        type="number"
                        value={quotaDraft}
                        onChange={(e) => setQuotaDraft(e.target.value)}
                        className={ADMIN_INPUT}
                      />
                    </label>
                  </div>
                  <label className="block space-y-1 text-xs">
                    <span className="font-semibold text-[var(--ovs-ink2)]">Admin Notes</span>
                    <input
                      type="text"
                      value={notesDraft}
                      onChange={(e) => setNotesDraft(e.target.value)}
                      placeholder="Optional note shown in curated offer"
                      className={ADMIN_INPUT}
                    />
                  </label>
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setActiveId(null)}
                      className={ADMIN_BTN_SECONDARY}
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      disabled={submitting}
                      onClick={() => void act(req, "curate")}
                      className={ADMIN_BTN_ACCENT}
                    >
                      {submitting ? "Saving…" : "Confirm Curated Offer"}
                    </button>
                  </div>
                </div>
              ) : null}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
