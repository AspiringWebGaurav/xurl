"use client";

import * as React from "react";
import { Gift, RefreshCw, RotateCcw, Search } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/components/providers/AuthProvider";
import { BrandLoaderCard } from "@/components/ui/BrandLoader";
import { ManageGiftsModal } from "@/components/admin/ManageGiftsModal";
import {
  ADMIN_BTN_ACCENT,
  ADMIN_BTN_DANGER,
  ADMIN_BTN_SECONDARY,
  ADMIN_CARD,
  ADMIN_INPUT,
  adminFetch,
  formatDateTime,
} from "@/components/admin/admin-utils";
import { ALL_PLAN_ORDER, PLAN_CONFIGS } from "@/lib/plans";

interface GrantHistoryItem {
  id: string;
  action?: string;
  status?: string;
  planType?: string;
  linksAllocated?: number;
  recipientEmail?: string | null;
  adminEmail?: string | null;
  grantType?: string | null;
  durationOption?: string | null;
  expiresAt?: number | null;
  createdAt?: number;
}

interface UserSearchItem {
  id: string;
  email: string;
  plan?: string;
}

export default function AdminGrantPlanPage() {
  const { getIdToken } = useAuth();
  const [grantType, setGrantType] = React.useState<"plan" | "link_gift">("plan");
  const [email, setEmail] = React.useState("");
  const [plan, setPlan] = React.useState("pro");
  const [durationOption, setDurationOption] = React.useState("30d");
  const [quantity, setQuantity] = React.useState("25");
  const [expiresOption, setExpiresOption] = React.useState("30d");
  const [reason, setReason] = React.useState("admin_grant");
  const [submitting, setSubmitting] = React.useState(false);

  const [searchResults, setSearchResults] = React.useState<UserSearchItem[]>([]);
  const [history, setHistory] = React.useState<GrantHistoryItem[]>([]);
  const [loadingHistory, setLoadingHistory] = React.useState(true);
  const [manageTarget, setManageTarget] = React.useState<{ userId: string; email: string } | null>(
    null
  );

  const loadHistory = React.useCallback(async () => {
    setLoadingHistory(true);
    try {
      const res = await adminFetch<{ items?: GrantHistoryItem[] }>(
        "/api/admin/grants/history?limit=40",
        getIdToken
      );
      if (res.ok) {
        setHistory(Array.isArray(res.data.items) ? res.data.items : []);
      }
    } finally {
      setLoadingHistory(false);
    }
  }, [getIdToken]);

  React.useEffect(() => {
    queueMicrotask(() => void loadHistory());
  }, [loadHistory]);

  const searchUsers = async () => {
    if (!email.trim()) return;
    const res = await adminFetch<{ items?: UserSearchItem[]; users?: UserSearchItem[] }>(
      `/api/admin/users/search?q=${encodeURIComponent(email.trim())}`,
      getIdToken
    );
    if (!res.ok) {
      toast.error(res.error || "User search failed");
      return;
    }
    const list = res.data.items || res.data.users || [];
    setSearchResults(Array.isArray(list) ? list : []);
    if (list.length === 0) toast.info("No matching users found; grant will queue as pending.");
  };

  const handleGrant = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const payload =
        grantType === "plan"
          ? {
              type: "plan",
              email: email.trim().toLowerCase(),
              plan,
              durationOption,
              reason: reason.trim() || "admin_grant",
            }
          : {
              type: "link_gift",
              email: email.trim().toLowerCase(),
              quantity: Number(quantity),
              expiresOption,
              reason: reason.trim() || "admin_grant",
            };

      const res = await adminFetch<{ applied?: boolean }>("/api/admin/grant-plan", getIdToken, {
        method: "POST",
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        toast.error(res.error || "Failed to grant access");
        return;
      }
      toast.success(
        res.data?.applied
          ? "Grant applied immediately to user account"
          : "Grant queued as pending for next sign-in"
      );
      setSearchResults([]);
      await loadHistory();
    } finally {
      setSubmitting(false);
    }
  };

  const revokeGrant = async (transactionId: string) => {
    const res = await adminFetch("/api/admin/grants/revoke", getIdToken, {
      method: "POST",
      body: JSON.stringify({ transactionId }),
    });
    if (!res.ok) {
      toast.error(res.error || "Failed to revoke grant");
      return;
    }
    toast.success("Plan grant revoked and user restored");
    await loadHistory();
  };

  return (
    <div className="space-y-6">
      <div className={`${ADMIN_CARD} flex flex-col sm:flex-row sm:items-center justify-between gap-4`}>
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-[var(--ovs-accent)]">
            <Gift className="w-4 h-4" />
            <span className="text-[11px] font-bold uppercase tracking-[0.2em]">Entitlements</span>
          </div>
          <h1 className="text-2xl font-semibold tracking-tight">Grant Plan & Link Gifts</h1>
          <p className="text-sm text-[var(--ovs-ink2)]">
            Grant temporary or permanent plans, issue bonus link quotas, or revoke past plan grants.
          </p>
        </div>
        <button type="button" onClick={() => void loadHistory()} className={ADMIN_BTN_SECONDARY}>
          <RefreshCw className="w-3.5 h-3.5" />
          Refresh History
        </button>
      </div>

      <form onSubmit={handleGrant} className={`${ADMIN_CARD} space-y-4`}>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setGrantType("plan")}
            className={grantType === "plan" ? ADMIN_BTN_ACCENT : ADMIN_BTN_SECONDARY}
          >
            Grant Plan
          </button>
          <button
            type="button"
            onClick={() => setGrantType("link_gift")}
            className={grantType === "link_gift" ? ADMIN_BTN_ACCENT : ADMIN_BTN_SECONDARY}
          >
            Gift Extra Links
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="space-y-1 text-xs sm:col-span-2">
            <span className="font-semibold text-[var(--ovs-ink2)]">Recipient Email</span>
            <div className="flex gap-2">
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="user@example.com"
                className={ADMIN_INPUT}
              />
              <button type="button" onClick={() => void searchUsers()} className={ADMIN_BTN_SECONDARY}>
                <Search className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {grantType === "plan" ? (
            <>
              <label className="space-y-1 text-xs">
                <span className="font-semibold text-[var(--ovs-ink2)]">Plan</span>
                <select value={plan} onChange={(e) => setPlan(e.target.value)} className={ADMIN_INPUT}>
                  {ALL_PLAN_ORDER.filter((p) => p !== "guest").map((k) => (
                    <option key={k} value={k}>
                      {PLAN_CONFIGS[k].label}
                    </option>
                  ))}
                </select>
              </label>
              <label className="space-y-1 text-xs">
                <span className="font-semibold text-[var(--ovs-ink2)]">Duration</span>
                <select
                  value={durationOption}
                  onChange={(e) => setDurationOption(e.target.value)}
                  className={ADMIN_INPUT}
                >
                  <option value="1d">1 Day</option>
                  <option value="5d">5 Days</option>
                  <option value="7d">7 Days</option>
                  <option value="10d">10 Days</option>
                  <option value="30d">30 Days</option>
                  <option value="90d">90 Days</option>
                  <option value="1y">1 Year</option>
                  <option value="permanent">Permanent</option>
                </select>
              </label>
            </>
          ) : (
            <>
              <label className="space-y-1 text-xs">
                <span className="font-semibold text-[var(--ovs-ink2)]">Bonus Links</span>
                <input
                  type="number"
                  min={1}
                  required
                  value={quantity}
                  onChange={(e) => setQuantity(e.target.value)}
                  className={ADMIN_INPUT}
                />
              </label>
              <label className="space-y-1 text-xs">
                <span className="font-semibold text-[var(--ovs-ink2)]">Gift Expiry</span>
                <select
                  value={expiresOption}
                  onChange={(e) => setExpiresOption(e.target.value)}
                  className={ADMIN_INPUT}
                >
                  <option value="1d">1 Day</option>
                  <option value="5d">5 Days</option>
                  <option value="7d">7 Days</option>
                  <option value="10d">10 Days</option>
                  <option value="30d">30 Days</option>
                  <option value="90d">90 Days</option>
                  <option value="1y">1 Year</option>
                  <option value="no_expiry">No Expiry</option>
                </select>
              </label>
            </>
          )}
        </div>

        {searchResults.length > 0 ? (
          <div className="rounded-2xl border border-[var(--ovs-line)] bg-[var(--ovs-paper)] p-3 space-y-1.5">
            <p className="text-[10px] font-bold uppercase tracking-wider text-[var(--ovs-ink2)]">
              Matches
            </p>
            {searchResults.slice(0, 5).map((u) => (
              <div
                key={u.id}
                className="w-full rounded-xl px-3 py-1.5 text-xs hover:bg-[var(--ovs-card)] flex items-center justify-between gap-2"
              >
                <button
                  type="button"
                  onClick={() => {
                    setEmail(u.email);
                    setSearchResults([]);
                  }}
                  className="text-left flex-1 flex items-center justify-between gap-2 cursor-pointer"
                >
                  <span className="font-medium truncate">{u.email}</span>
                  <span className="font-mono text-[var(--ovs-ink2)]">{u.plan || "free"}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setManageTarget({ userId: u.id, email: u.email })}
                  className="rounded-full border border-[var(--ovs-line)] px-2.5 py-1 text-[10px] font-semibold text-[var(--ovs-accent)] hover:bg-[var(--ovs-accent)]/10 cursor-pointer shrink-0"
                >
                  Manage Gifts
                </button>
              </div>
            ))}
          </div>
        ) : null}

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <input
            type="text"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="Reason (optional)"
            className={`${ADMIN_INPUT} sm:max-w-xs`}
          />
          <button type="submit" disabled={submitting} className={ADMIN_BTN_ACCENT}>
            <Gift className="w-3.5 h-3.5" />
            {submitting ? "Granting…" : grantType === "plan" ? "Grant Plan" : "Send Link Gift"}
          </button>
        </div>
      </form>

      <div className="space-y-3">
        <h2 className="text-base font-semibold">Recent Grant History</h2>
        {loadingHistory ? (
          <BrandLoaderCard label="Loading grant history…" />
        ) : history.length === 0 ? (
          <div className={`${ADMIN_CARD} text-center text-sm text-[var(--ovs-ink2)]`}>
            No admin grants recorded yet.
          </div>
        ) : (
          history.map((item) => (
            <div
              key={item.id}
              className={`${ADMIN_CARD} flex flex-col sm:flex-row sm:items-center justify-between gap-4`}
            >
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-semibold text-sm">{item.recipientEmail || "Unknown user"}</span>
                  <span className="rounded-full border border-[var(--ovs-line)] bg-[var(--ovs-paper)] px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider">
                    {item.grantType === "link_gift" ? "Link Gift" : item.planType || "plan"}
                  </span>
                  {item.status === "revoked" ? (
                    <span className="rounded-full border border-red-500/30 bg-red-500/10 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-red-500">
                      Revoked
                    </span>
                  ) : item.durationOption === "permanent" || (item.grantType === "plan" && item.expiresAt === null) ? (
                    <span className="rounded-full border border-[var(--ovs-accent)]/30 bg-[var(--ovs-accent)]/10 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[var(--ovs-accent)]">
                      Permanent
                    </span>
                  ) : null}
                </div>
                <p className="text-xs text-[var(--ovs-ink2)]">
                  By: {item.adminEmail || "admin"} · Duration: {item.durationOption || "—"} ·{" "}
                  {item.expiresAt ? `Expires ${formatDateTime(item.expiresAt)} · ` : ""}
                  {formatDateTime(item.createdAt)}
                </p>
              </div>
              {item.grantType === "plan" && item.action === "admin_grant" && item.status !== "revoked" ? (
                <button
                  type="button"
                  onClick={() => void revokeGrant(item.id)}
                  className={ADMIN_BTN_DANGER}
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Revoke Grant
                </button>
              ) : null}
            </div>
          ))
        )}
      </div>
      <ManageGiftsModal
        open={Boolean(manageTarget)}
        onClose={() => setManageTarget(null)}
        userId={manageTarget?.userId || ""}
        userEmail={manageTarget?.email || ""}
        onUpdated={() => void loadHistory()}
      />
    </div>
  );
}
