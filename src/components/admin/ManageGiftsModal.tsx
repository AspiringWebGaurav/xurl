"use client";

import * as React from "react";
import { CalendarDays, Clock, Gift, Loader2, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/components/providers/AuthProvider";
import {
  ADMIN_BTN_ACCENT,
  ADMIN_BTN_DANGER,
  ADMIN_BTN_SECONDARY,
  ADMIN_INPUT,
  adminFetch,
  formatDateTime,
} from "@/components/admin/admin-utils";

export interface GiftQuotaItem {
  id: string;
  amount: number;
  used?: number;
  expiresAt: number | null;
}

export function ManageGiftsModal({
  open,
  onClose,
  userId,
  userEmail,
  onUpdated,
}: {
  open: boolean;
  onClose: () => void;
  userId: string;
  userEmail: string;
  onUpdated?: () => void;
}) {
  const { getIdToken } = useAuth();
  const [gifts, setGifts] = React.useState<GiftQuotaItem[]>([]);
  const [renderedAt, setRenderedAt] = React.useState(0);
  const [giftUsageCount, setGiftUsageCount] = React.useState(0);
  const [loading, setLoading] = React.useState(false);
  const [actionLoading, setActionLoading] = React.useState<string | null>(null);
  const [error, setError] = React.useState("");
  const [confirmAction, setConfirmAction] = React.useState<{
    grantId: string;
    action: "revoke" | "update_expiry" | "custom_expiry";
    newExpiryMs?: number | null;
  } | null>(null);
  const [customDays, setCustomDays] = React.useState("30");

  const fetchGifts = React.useCallback(async () => {
    if (!userId) return;
    setLoading(true);
    setError("");
    try {
      const res = await adminFetch<{
        giftQuotas?: GiftQuotaItem[];
        giftUsageCount?: number;
      }>(`/api/admin/grants/manage?userId=${encodeURIComponent(userId)}`, getIdToken);
      if (!res.ok) {
        setError(res.error || "Failed to load gifts.");
        return;
      }
      setGifts(Array.isArray(res.data.giftQuotas) ? res.data.giftQuotas : []);
      setGiftUsageCount(typeof res.data.giftUsageCount === "number" ? res.data.giftUsageCount : 0);
      setRenderedAt(Date.now());
    } finally {
      setLoading(false);
    }
  }, [userId, getIdToken]);

  React.useEffect(() => {
    if (!open || !userId) return;
    queueMicrotask(() => void fetchGifts());
  }, [open, userId, fetchGifts]);

  const executeAction = async (
    grantId: string,
    action: "revoke" | "update_expiry",
    newExpiryMs?: number | null
  ) => {
    setActionLoading(grantId);
    setError("");
    setConfirmAction(null);
    try {
      const res = await adminFetch("/api/admin/grants/manage", getIdToken, {
        method: "POST",
        body: JSON.stringify({ userId, grantId, action, newExpiryMs }),
      });
      if (!res.ok) {
        setError(res.error || "Failed to update gift.");
        toast.error(res.error || "Failed to update gift");
        return;
      }
      toast.success(action === "revoke" ? "Gift quota revoked" : "Gift expiry updated");
      await fetchGifts();
      onUpdated?.();
    } finally {
      setActionLoading(null);
    }
  };

  if (!open) return null;

  const activeGifts = gifts.filter(
    (g) => !g.expiresAt || renderedAt === 0 || g.expiresAt > renderedAt
  );
  const totalGranted = gifts.reduce((sum, g) => sum + (g.amount || 0), 0);
  const hasPerGiftUsed = gifts.some((g) => g.used !== undefined);
  const totalUsed = hasPerGiftUsed
    ? gifts.reduce((sum, g) => sum + (g.used || 0), 0)
    : giftUsageCount;
  const totalRemaining = hasPerGiftUsed
    ? activeGifts.reduce((sum, g) => sum + Math.max(0, (g.amount || 0) - (g.used || 0)), 0)
    : Math.max(0, activeGifts.reduce((sum, g) => sum + (g.amount || 0), 0) - giftUsageCount);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl rounded-3xl border border-[var(--ovs-line)] bg-[var(--ovs-card)] p-4 sm:p-6 shadow-2xl space-y-5 max-h-[85vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 className="text-lg font-semibold text-[var(--ovs-ink)]">
              Manage Gifts for {userEmail}
            </h2>
            <p className="text-xs text-[var(--ovs-ink2)] mt-0.5">
              View, revoke, or modify expiry dates for active link gift quotas.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="w-9 h-9 rounded-full border border-[var(--ovs-line)] inline-flex items-center justify-center hover:bg-[var(--ovs-ink)]/5 cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {error ? (
          <div className="rounded-2xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-xs text-red-500">
            {error}
          </div>
        ) : null}

        {loading ? (
          <div className="flex items-center justify-center py-12 text-xs text-[var(--ovs-ink2)] gap-2">
            <Loader2 className="w-4 h-4 animate-spin" />
            Loading gift quotas…
          </div>
        ) : gifts.length === 0 ? (
          <div className="rounded-2xl border border-[var(--ovs-line)] bg-[var(--ovs-paper)] p-8 text-center text-sm text-[var(--ovs-ink2)]">
            No active gifts found for this user.
          </div>
        ) : (
          <>
            <div className="grid grid-cols-3 gap-2 sm:gap-3">
              <div className="rounded-2xl border border-[var(--ovs-line)] bg-[var(--ovs-paper)] p-2.5 sm:p-3.5 min-w-0">
                <p className="text-[9.5px] sm:text-[10px] font-bold uppercase tracking-wider text-[var(--ovs-ink2)] leading-tight">
                  Total Granted
                </p>
                <p className="mt-1 text-xl sm:text-2xl font-semibold font-mono text-[var(--ovs-ink)] tabular-nums">
                  {totalGranted}
                </p>
              </div>
              <div className="rounded-2xl border border-[var(--ovs-line)] bg-[var(--ovs-paper)] p-2.5 sm:p-3.5 min-w-0">
                <p className="text-[9.5px] sm:text-[10px] font-bold uppercase tracking-wider text-[var(--ovs-ink2)] leading-tight">
                  Total Used
                </p>
                <p className="mt-1 text-xl sm:text-2xl font-semibold font-mono text-[var(--ovs-ink)] tabular-nums">
                  {totalUsed}
                </p>
              </div>
              <div className="rounded-2xl border border-[var(--ovs-accent)]/30 bg-[var(--ovs-accent)]/10 p-2.5 sm:p-3.5 min-w-0">
                <p className="text-[9.5px] sm:text-[10px] font-bold uppercase tracking-wider text-[var(--ovs-accent)] leading-tight">
                  Remaining
                </p>
                <p className="mt-1 text-xl sm:text-2xl font-semibold font-mono text-[var(--ovs-accent)] tabular-nums">
                  {totalRemaining}
                </p>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto space-y-3 pr-1">
              {gifts.map((gift) => (
                <div
                  key={gift.id}
                  className="rounded-2xl border border-[var(--ovs-line)] bg-[var(--ovs-paper)]/70 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 text-sm font-semibold text-[var(--ovs-ink)]">
                      <Gift className="w-4 h-4 text-[var(--ovs-accent)] shrink-0" />
                      {gift.used !== undefined ? (
                        <span>
                          <span className="font-mono text-[var(--ovs-accent)]">
                            {Math.max(0, gift.amount - gift.used)}
                          </span>{" "}
                          <span className="text-[var(--ovs-ink2)] font-normal">
                            / {gift.amount} remaining
                          </span>
                        </span>
                      ) : (
                        <span className="font-mono">+{gift.amount} Links</span>
                      )}
                    </div>
                    <div className="flex items-center gap-1.5 text-xs text-[var(--ovs-ink2)]">
                      <Clock className="w-3.5 h-3.5" />
                      {gift.expiresAt ? (
                        renderedAt > 0 && gift.expiresAt <= renderedAt ? (
                          <span className="rounded-full border border-amber-500/30 bg-amber-500/10 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-amber-600 dark:text-amber-300">
                            Expired · {formatDateTime(gift.expiresAt)}
                          </span>
                        ) : (
                          <span>Expires {formatDateTime(gift.expiresAt)}</span>
                        )
                      ) : (
                        <span className="text-[var(--ovs-accent)] font-medium">Permanent</span>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {confirmAction?.grantId === gift.id ? (
                      <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-[var(--ovs-line)] bg-[var(--ovs-card)] p-2">
                        {confirmAction.action === "custom_expiry" ? (
                          <div className="flex items-center gap-1.5 px-1">
                            <span className="text-xs text-[var(--ovs-ink2)]">Days:</span>
                            <input
                              type="number"
                              min={1}
                              value={customDays}
                              onChange={(e) => setCustomDays(e.target.value)}
                              className={`${ADMIN_INPUT} h-8 w-20 px-2.5 text-xs`}
                            />
                          </div>
                        ) : (
                          <span className="text-xs font-medium text-[var(--ovs-ink2)] px-1">
                            {confirmAction.action === "revoke"
                              ? "Revoke this gift?"
                              : "Update expiry?"}
                          </span>
                        )}
                        <button
                          type="button"
                          onClick={() => setConfirmAction(null)}
                          className="h-8 rounded-full border border-[var(--ovs-line)] px-3 text-xs font-medium cursor-pointer"
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          disabled={
                            actionLoading === gift.id ||
                            (confirmAction.action === "custom_expiry" &&
                              (!customDays || Number(customDays) <= 0))
                          }
                          onClick={() => {
                            const ms =
                              confirmAction.action === "custom_expiry"
                                ? parseInt(customDays, 10) * 24 * 60 * 60 * 1000
                                : confirmAction.newExpiryMs;
                            void executeAction(
                              confirmAction.grantId,
                              confirmAction.action === "custom_expiry"
                                ? "update_expiry"
                                : confirmAction.action,
                              ms
                            );
                          }}
                          className={
                            confirmAction.action === "revoke"
                              ? ADMIN_BTN_DANGER
                              : ADMIN_BTN_ACCENT
                          }
                        >
                          {actionLoading === gift.id ? (
                            <Loader2 className="w-3 h-3 animate-spin" />
                          ) : (
                            "Confirm"
                          )}
                        </button>
                      </div>
                    ) : (
                      <>
                        {gift.expiresAt ? (
                          <button
                            type="button"
                            disabled={actionLoading === gift.id}
                            onClick={() =>
                              setConfirmAction({
                                grantId: gift.id,
                                action: "update_expiry",
                                newExpiryMs: null,
                              })
                            }
                            className={ADMIN_BTN_SECONDARY}
                          >
                            Permanent
                          </button>
                        ) : (
                          <button
                            type="button"
                            disabled={actionLoading === gift.id}
                            onClick={() =>
                              setConfirmAction({
                                grantId: gift.id,
                                action: "update_expiry",
                                newExpiryMs: 30 * 24 * 60 * 60 * 1000,
                              })
                            }
                            className={ADMIN_BTN_SECONDARY}
                          >
                            Set 30d
                          </button>
                        )}
                        <button
                          type="button"
                          title="Set custom expiry"
                          disabled={actionLoading === gift.id}
                          onClick={() =>
                            setConfirmAction({
                              grantId: gift.id,
                              action: "custom_expiry",
                            })
                          }
                          className="h-9 w-9 rounded-full border border-[var(--ovs-line)] inline-flex items-center justify-center hover:bg-[var(--ovs-ink)]/5 cursor-pointer"
                        >
                          <CalendarDays className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          title="Revoke gift"
                          disabled={actionLoading === gift.id}
                          onClick={() =>
                            setConfirmAction({
                              grantId: gift.id,
                              action: "revoke",
                            })
                          }
                          className="h-9 w-9 rounded-full border border-red-500/30 text-red-500 hover:bg-red-500/10 inline-flex items-center justify-center cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
