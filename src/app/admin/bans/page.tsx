"use client";

import * as React from "react";
import { Check, RefreshCw, ShieldCheck, X } from "lucide-react";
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

interface AppealItem {
  id: string;
  userId?: string;
  guestSessionId?: string;
  email?: string;
  reason?: string;
  createdAt?: number;
}

interface BannedGuestItem {
  guestSessionId: string;
  bannedAt?: number;
  bannedBy?: string;
}

export default function AdminBansPage() {
  const { getIdToken } = useAuth();
  const [appeals, setAppeals] = React.useState<AppealItem[]>([]);
  const [guests, setGuests] = React.useState<BannedGuestItem[]>([]);
  const [loading, setLoading] = React.useState(true);

  const [targetEmail, setTargetEmail] = React.useState("");
  const [banAction, setBanAction] = React.useState<"ban_instant" | "unban_instant" | "unban_caution">(
    "ban_instant"
  );
  const [reason, setReason] = React.useState("");
  const [guestIdInput, setGuestIdInput] = React.useState("");
  const [submitting, setSubmitting] = React.useState(false);

  const loadData = React.useCallback(async () => {
    setLoading(true);
    try {
      const [appealsRes, guestsRes] = await Promise.all([
        adminFetch<{ items?: AppealItem[] }>("/api/admin/bans/appeals", getIdToken),
        adminFetch<{ items?: BannedGuestItem[] }>("/api/admin/bans/guest/list", getIdToken),
      ]);
      if (appealsRes.ok) setAppeals(Array.isArray(appealsRes.data.items) ? appealsRes.data.items : []);
      if (guestsRes.ok) setGuests(Array.isArray(guestsRes.data.items) ? guestsRes.data.items : []);
    } finally {
      setLoading(false);
    }
  }, [getIdToken]);

  React.useEffect(() => {
    queueMicrotask(() => void loadData());
  }, [loadData]);

  const applyUserAction = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await adminFetch<{ message?: string }>("/api/admin/bans/action", getIdToken, {
        method: "POST",
        body: JSON.stringify({
          email: targetEmail.trim().toLowerCase(),
          action: banAction,
          reason: reason.trim() || undefined,
        }),
      });
      if (!res.ok) {
        toast.error(res.error || "Failed to apply action");
        return;
      }
      toast.success(res.data?.message || "Action applied");
      setTargetEmail("");
      setReason("");
    } finally {
      setSubmitting(false);
    }
  };

  const resolveAppeal = async (appeal: AppealItem, action: "approve" | "reject") => {
    const res = await adminFetch<{ message?: string }>("/api/admin/bans/appeals", getIdToken, {
      method: "POST",
      body: JSON.stringify({
        appealId: appeal.id,
        action,
        userId: appeal.userId,
        guestSessionId: appeal.guestSessionId,
        email: appeal.email,
      }),
    });
    if (!res.ok) {
      toast.error(res.error || "Failed to resolve appeal");
      return;
    }
    toast.success(res.data?.message || `Appeal ${action}d`);
    await loadData();
  };

  const manageGuest = async (guestSessionId: string, action: "ban" | "unban") => {
    if (!guestSessionId.trim()) return;
    const res = await adminFetch("/api/admin/bans/guest", getIdToken, {
      method: "POST",
      body: JSON.stringify({ guestSessionId: guestSessionId.trim(), action }),
    });
    if (!res.ok) {
      toast.error(res.error || `Failed to ${action} guest session`);
      return;
    }
    toast.success(`Guest session ${action === "ban" ? "banned" : "unbanned"}`);
    if (action === "ban") setGuestIdInput("");
    await loadData();
  };

  return (
    <div className="space-y-6">
      <div className={`${ADMIN_CARD} flex flex-col sm:flex-row sm:items-center justify-between gap-4`}>
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-[var(--ovs-accent)]">
            <ShieldCheck className="w-4 h-4" />
            <span className="text-[11px] font-bold uppercase tracking-[0.2em]">Moderation</span>
          </div>
          <h1 className="text-2xl font-semibold tracking-tight">Bans & Appeals</h1>
          <p className="text-sm text-[var(--ovs-ink2)]">
            Manage account bans, review pending appeals, and ban or unban guest sessions.
          </p>
        </div>
        <button type="button" onClick={() => void loadData()} className={ADMIN_BTN_SECONDARY}>
          <RefreshCw className="w-3.5 h-3.5" />
          Refresh
        </button>
      </div>

      {/* User ban form */}
      <form onSubmit={applyUserAction} className={`${ADMIN_CARD} space-y-4`}>
        <h2 className="text-base font-semibold">User / Email Moderation</h2>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <input
            type="email"
            required
            placeholder="user@example.com"
            value={targetEmail}
            onChange={(e) => setTargetEmail(e.target.value)}
            className={ADMIN_INPUT}
          />
          <select
            value={banAction}
            onChange={(e) =>
              setBanAction(e.target.value as "ban_instant" | "unban_instant" | "unban_caution")
            }
            className={ADMIN_INPUT}
          >
            <option value="ban_instant">Instant Ban</option>
            <option value="unban_instant">Instant Unban</option>
            <option value="unban_caution">Unban with Caution</option>
          </select>
          <input
            type="text"
            placeholder="Reason (optional)"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            className={ADMIN_INPUT}
          />
        </div>
        <div className="flex justify-end">
          <button
            type="submit"
            disabled={submitting}
            className={banAction === "ban_instant" ? ADMIN_BTN_DANGER : ADMIN_BTN_ACCENT}
          >
            {submitting ? "Applying…" : "Apply Action"}
          </button>
        </div>
      </form>

      {/* Pending Appeals */}
      <section className="space-y-3">
        <h2 className="text-base font-semibold">Pending Appeals ({appeals.length})</h2>
        {loading ? (
          <BrandLoaderCard label="Loading appeals…" />
        ) : appeals.length === 0 ? (
          <div className={`${ADMIN_CARD} text-center text-sm text-[var(--ovs-ink2)]`}>
            No pending ban appeals.
          </div>
        ) : (
          appeals.map((appeal) => (
            <div
              key={appeal.id}
              className={`${ADMIN_CARD} flex flex-col sm:flex-row sm:items-center justify-between gap-4`}
            >
              <div className="space-y-1">
                <p className="font-semibold text-sm">
                  {appeal.email || appeal.userId || appeal.guestSessionId || "Unknown"}
                </p>
                <p className="text-xs text-[var(--ovs-ink2)]">
                  Submitted: {formatDateTime(appeal.createdAt)}
                </p>
                {appeal.reason ? (
                  <p className="text-xs text-[var(--ovs-ink)] bg-[var(--ovs-paper)] rounded-xl p-2.5 mt-1">
                    {appeal.reason}
                  </p>
                ) : null}
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => void resolveAppeal(appeal, "reject")}
                  className={ADMIN_BTN_SECONDARY}
                >
                  <X className="w-3.5 h-3.5" />
                  Reject
                </button>
                <button
                  type="button"
                  onClick={() => void resolveAppeal(appeal, "approve")}
                  className={ADMIN_BTN_ACCENT}
                >
                  <Check className="w-3.5 h-3.5" />
                  Approve
                </button>
              </div>
            </div>
          ))
        )}
      </section>

      {/* Guest Session Bans */}
      <section className={`${ADMIN_CARD} space-y-4`}>
        <h2 className="text-base font-semibold">Banned Guest Sessions ({guests.length})</h2>
        <div className="flex flex-col sm:flex-row gap-2">
          <input
            type="text"
            placeholder="Guest session ID…"
            value={guestIdInput}
            onChange={(e) => setGuestIdInput(e.target.value)}
            className={ADMIN_INPUT}
          />
          <button
            type="button"
            onClick={() => void manageGuest(guestIdInput, "ban")}
            className={ADMIN_BTN_DANGER}
          >
            Ban Guest
          </button>
        </div>

        {guests.length > 0 ? (
          <div className="space-y-2 pt-2">
            {guests.map((g) => (
              <div
                key={g.guestSessionId}
                className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[var(--ovs-line)] bg-[var(--ovs-paper)] px-4 py-2.5 text-xs"
              >
                <div>
                  <span className="font-mono font-semibold">{g.guestSessionId}</span>
                  <span className="block text-[11px] text-[var(--ovs-ink2)]">
                    Banned: {formatDateTime(g.bannedAt)}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => void manageGuest(g.guestSessionId, "unban")}
                  className={ADMIN_BTN_SECONDARY}
                >
                  Unban
                </button>
              </div>
            ))}
          </div>
        ) : null}
      </section>
    </div>
  );
}
