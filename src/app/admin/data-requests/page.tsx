"use client";

import * as React from "react";
import { Check, RefreshCw, UserX, X } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/components/providers/AuthProvider";
import { BrandLoaderCard } from "@/components/ui/BrandLoader";
import {
  ADMIN_BTN_DANGER,
  ADMIN_BTN_SECONDARY,
  ADMIN_CARD,
  ADMIN_INPUT,
  adminFetch,
  formatDateTime,
} from "@/components/admin/admin-utils";

interface DataRequestItem {
  id: string;
  userId?: string;
  email?: string;
  status: string;
  reason?: string;
  notes?: string;
  requestedAt?: number;
  linksPurged?: number;
}

export default function AdminDataRequestsPage() {
  const { getIdToken } = useAuth();
  const [requests, setRequests] = React.useState<DataRequestItem[]>([]);
  const [statusFilter, setStatusFilter] = React.useState("all");
  const [loading, setLoading] = React.useState(true);
  const [actingId, setActingId] = React.useState<string | null>(null);

  const loadRequests = React.useCallback(async () => {
    setLoading(true);
    try {
      const qs = statusFilter !== "all" ? `?status=${statusFilter}` : "";
      const res = await adminFetch<{ requests?: DataRequestItem[] }>(
        `/api/admin/data-requests${qs}`,
        getIdToken
      );
      if (!res.ok) {
        toast.error(res.error || "Failed to load data deletion requests");
        return;
      }
      setRequests(Array.isArray(res.data.requests) ? res.data.requests : []);
    } finally {
      setLoading(false);
    }
  }, [getIdToken, statusFilter]);

  React.useEffect(() => {
    queueMicrotask(() => void loadRequests());
  }, [loadRequests]);

  const handleAction = async (id: string, action: "approve" | "reject") => {
    setActingId(id);
    try {
      const res = await adminFetch<{ message?: string }>(
        `/api/admin/data-requests/${id}/action`,
        getIdToken,
        {
          method: "POST",
          body: JSON.stringify({ action }),
        }
      );
      if (!res.ok) {
        toast.error(res.error || `Failed to ${action} request`);
        return;
      }
      toast.success(res.data?.message || `Request ${action}d`);
      await loadRequests();
    } finally {
      setActingId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className={`${ADMIN_CARD} flex flex-col sm:flex-row sm:items-center justify-between gap-4`}>
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-[var(--ovs-accent)]">
            <UserX className="w-4 h-4" />
            <span className="text-[11px] font-bold uppercase tracking-[0.2em]">Privacy & GDPR</span>
          </div>
          <h1 className="text-2xl font-semibold tracking-tight">Data Deletion Requests</h1>
          <p className="text-sm text-[var(--ovs-ink2)]">
            Approving permanently cascades deletion across links, analytics, API logs, profile, and Auth.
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
            <option value="approved">Approved</option>
            <option value="rejected">Rejected</option>
          </select>
          <button type="button" onClick={() => void loadRequests()} className={ADMIN_BTN_SECONDARY}>
            <RefreshCw className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {loading ? (
        <BrandLoaderCard label="Loading deletion requests…" />
      ) : requests.length === 0 ? (
        <div className={`${ADMIN_CARD} text-center text-sm text-[var(--ovs-ink2)]`}>
          No deletion requests found.
        </div>
      ) : (
        <div className="space-y-3">
          {requests.map((req) => (
            <div
              key={req.id}
              className={`${ADMIN_CARD} flex flex-col sm:flex-row sm:items-center justify-between gap-4`}
            >
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-semibold text-base">{req.email || req.userId}</span>
                  <span className="rounded-full border border-[var(--ovs-line)] bg-[var(--ovs-paper)] px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider">
                    {req.status}
                  </span>
                </div>
                <p className="text-xs text-[var(--ovs-ink2)]">
                  Requested: {formatDateTime(req.requestedAt)}
                  {typeof req.linksPurged === "number" ? ` · Links purged: ${req.linksPurged}` : ""}
                </p>
                {req.reason ? <p className="text-xs text-[var(--ovs-ink)]">{req.reason}</p> : null}
                {req.notes ? <p className="text-xs text-[var(--ovs-ink2)] italic">{req.notes}</p> : null}
              </div>

              {req.status === "pending" ? (
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    disabled={actingId === req.id}
                    onClick={() => void handleAction(req.id, "reject")}
                    className={ADMIN_BTN_SECONDARY}
                  >
                    <X className="w-3.5 h-3.5" />
                    Reject
                  </button>
                  <button
                    type="button"
                    disabled={actingId === req.id}
                    onClick={() => void handleAction(req.id, "approve")}
                    className={ADMIN_BTN_DANGER}
                  >
                    <Check className="w-3.5 h-3.5" />
                    Approve Purge
                  </button>
                </div>
              ) : null}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
