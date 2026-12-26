"use client";

import * as React from "react";
import {
  CalendarPlus,
  CheckSquare,
  Infinity as InfinityIcon,
  Link2,
  RefreshCw,
  Square,
  Trash2,
  Unlock,
} from "lucide-react";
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

interface LinkUserItem {
  id: string;
  email: string;
  name?: string;
  linksCreated: number;
  activeLinks: number;
}

interface UserLinkItem {
  slug: string;
  originalUrl?: string;
  totalClicks?: number;
  isActive?: boolean;
  expiresAt?: number | null;
  createdAt?: number;
}

type BatchAction =
  | "revoke"
  | "enable"
  | "make_permanent"
  | "lift_guest_lock"
  | "extend_expiry"
  | "delete";

export default function AdminLinksPage() {
  const { getIdToken } = useAuth();
  const [guestStats, setGuestStats] = React.useState<{ total: number; active: number } | null>(null);
  const [users, setUsers] = React.useState<LinkUserItem[]>([]);
  const [selectedUser, setSelectedUser] = React.useState<LinkUserItem | null>(null);
  const [links, setLinks] = React.useState<UserLinkItem[]>([]);
  const [selectedSlugs, setSelectedSlugs] = React.useState<Set<string>>(new Set());
  const [extendDays, setExtendDays] = React.useState("30");
  const [loadingUsers, setLoadingUsers] = React.useState(true);
  const [loadingLinks, setLoadingLinks] = React.useState(false);
  const [busyBatch, setBusyBatch] = React.useState(false);

  const loadOverview = React.useCallback(async () => {
    setLoadingUsers(true);
    try {
      const [statsRes, usersRes] = await Promise.all([
        adminFetch<{ stats?: { total: number; active: number } }>(
          "/api/admin/links/guest-stats",
          getIdToken
        ),
        adminFetch<{ users?: LinkUserItem[] }>("/api/admin/links/users", getIdToken),
      ]);
      if (statsRes.ok && statsRes.data.stats) setGuestStats(statsRes.data.stats);
      if (usersRes.ok && Array.isArray(usersRes.data.users)) setUsers(usersRes.data.users);
    } finally {
      setLoadingUsers(false);
    }
  }, [getIdToken]);

  React.useEffect(() => {
    queueMicrotask(() => void loadOverview());
  }, [loadOverview]);

  const loadUserLinks = async (user: LinkUserItem) => {
    setSelectedUser(user);
    setSelectedSlugs(new Set());
    setLoadingLinks(true);
    try {
      const res = await adminFetch<{ links?: UserLinkItem[] }>(
        `/api/admin/links/user/${encodeURIComponent(user.id)}`,
        getIdToken
      );
      if (!res.ok) {
        toast.error(res.error || "Failed to load user links");
        return;
      }
      setLinks(Array.isArray(res.data.links) ? res.data.links : []);
    } finally {
      setLoadingLinks(false);
    }
  };

  const toggleSlug = (slug: string) => {
    setSelectedSlugs((prev) => {
      const next = new Set(prev);
      if (next.has(slug)) next.delete(slug);
      else next.add(slug);
      return next;
    });
  };

  const toggleAll = () => {
    if (selectedSlugs.size === links.length && links.length > 0) {
      setSelectedSlugs(new Set());
    } else {
      setSelectedSlugs(new Set(links.map((l) => l.slug)));
    }
  };

  const runBatchAction = async (slugs: string[], action: BatchAction) => {
    if (slugs.length === 0) return;
    setBusyBatch(true);
    try {
      let res;
      if (action === "delete") {
        res = await adminFetch("/api/admin/links/batch", getIdToken, {
          method: "DELETE",
          body: JSON.stringify({ slugs }),
        });
      } else if (action === "extend_expiry") {
        const days = parseInt(extendDays, 10);
        if (!Number.isFinite(days) || days <= 0) {
          toast.error("Enter a valid number of days to extend");
          return;
        }
        res = await adminFetch("/api/admin/links/batch", getIdToken, {
          method: "PATCH",
          body: JSON.stringify({
            slugs,
            action: "extend_expiry",
            newExpiry: Date.now() + days * 24 * 60 * 60 * 1000,
          }),
        });
      } else {
        res = await adminFetch("/api/admin/links/batch", getIdToken, {
          method: "PATCH",
          body: JSON.stringify({ slugs, action }),
        });
      }

      if (!res.ok) {
        toast.error(res.error || `Failed to ${action.replace(/_/g, " ")}`);
        return;
      }
      toast.success(
        `${action.replace(/_/g, " ")} completed for ${slugs.length} link${slugs.length === 1 ? "" : "s"}`
      );
      setSelectedSlugs(new Set());
      if (selectedUser) await loadUserLinks(selectedUser);
    } finally {
      setBusyBatch(false);
    }
  };

  const allSelected = links.length > 0 && selectedSlugs.size === links.length;

  return (
    <div className="space-y-6">
      <div className={`${ADMIN_CARD} flex flex-col sm:flex-row sm:items-center justify-between gap-4`}>
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-[var(--ovs-accent)]">
            <Link2 className="w-4 h-4" />
            <span className="text-[11px] font-bold uppercase tracking-[0.2em]">Link Operations</span>
          </div>
          <h1 className="text-2xl font-semibold tracking-tight">Link Manager</h1>
          <p className="text-sm text-[var(--ovs-ink2)]">
            Monitor guest link counts, inspect user links, and run bulk actions including expiry extension and guest-lock lifts.
          </p>
        </div>
        <button type="button" onClick={() => void loadOverview()} className={ADMIN_BTN_SECONDARY}>
          <RefreshCw className="w-3.5 h-3.5" />
          Refresh
        </button>
      </div>

      {/* Guest Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className={ADMIN_CARD}>
          <p className="text-xs font-semibold uppercase tracking-wider text-[var(--ovs-ink2)]">
            Total Guest Links
          </p>
          <p className="mt-2 text-3xl font-semibold font-mono text-[var(--ovs-ink)]">
            {guestStats?.total ?? "—"}
          </p>
        </div>
        <div className={ADMIN_CARD}>
          <p className="text-xs font-semibold uppercase tracking-wider text-[var(--ovs-ink2)]">
            Active Guest Links
          </p>
          <p className="mt-2 text-3xl font-semibold font-mono text-[var(--ovs-accent)]">
            {guestStats?.active ?? "—"}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Users list */}
        <div className={`${ADMIN_CARD} lg:col-span-5 space-y-3`}>
          <h2 className="text-base font-semibold">Users with Links ({users.length})</h2>
          {loadingUsers ? (
            <BrandLoaderCard label="Loading users…" />
          ) : users.length === 0 ? (
            <p className="text-xs text-[var(--ovs-ink2)]">No users with links found.</p>
          ) : (
            <div className="max-h-[540px] overflow-y-auto space-y-2 pr-1">
              {users.map((u) => (
                <button
                  key={u.id}
                  type="button"
                  onClick={() => void loadUserLinks(u)}
                  className={`w-full text-left rounded-2xl border p-3 transition-colors cursor-pointer ${
                    selectedUser?.id === u.id
                      ? "border-[var(--ovs-accent)] bg-[var(--ovs-accent)]/10"
                      : "border-[var(--ovs-line)] bg-[var(--ovs-paper)]/60 hover:bg-[var(--ovs-ink)]/5"
                  }`}
                >
                  <p className="text-sm font-semibold truncate">{u.email}</p>
                  <p className="text-xs text-[var(--ovs-ink2)] font-mono mt-0.5">
                    {u.linksCreated} created · {u.activeLinks} active
                  </p>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Links inspector */}
        <div className={`${ADMIN_CARD} lg:col-span-7 space-y-3`}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-semibold truncate">
              {selectedUser ? `Links for ${selectedUser.email}` : "Select a user to inspect links"}
            </h2>
            {selectedUser && links.length > 0 ? (
              <button type="button" onClick={toggleAll} className={ADMIN_BTN_SECONDARY}>
                {allSelected ? (
                  <CheckSquare className="w-3.5 h-3.5 text-[var(--ovs-accent)]" />
                ) : (
                  <Square className="w-3.5 h-3.5" />
                )}
                {allSelected ? "Deselect all" : `Select all (${links.length})`}
              </button>
            ) : null}
          </div>

          {selectedSlugs.size > 0 ? (
            <div className="rounded-2xl border border-[var(--ovs-accent)]/30 bg-[var(--ovs-accent)]/10 p-3 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-semibold text-[var(--ovs-ink)]">
                  {selectedSlugs.size} selected
                </span>
                <div className="flex items-center gap-1.5">
                  <span className="text-[var(--ovs-ink2)]">Extend days:</span>
                  <input
                    type="number"
                    min={1}
                    value={extendDays}
                    onChange={(e) => setExtendDays(e.target.value)}
                    className={`${ADMIN_INPUT} h-8 w-20 px-2.5 text-xs`}
                  />
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={busyBatch}
                  onClick={() => void runBatchAction(Array.from(selectedSlugs), "enable")}
                  className={ADMIN_BTN_SECONDARY}
                >
                  Enable
                </button>
                <button
                  type="button"
                  disabled={busyBatch}
                  onClick={() => void runBatchAction(Array.from(selectedSlugs), "revoke")}
                  className={ADMIN_BTN_SECONDARY}
                >
                  Pause
                </button>
                <button
                  type="button"
                  disabled={busyBatch}
                  onClick={() => void runBatchAction(Array.from(selectedSlugs), "extend_expiry")}
                  className={ADMIN_BTN_SECONDARY}
                >
                  <CalendarPlus className="w-3.5 h-3.5" />
                  Extend +{extendDays}d
                </button>
                <button
                  type="button"
                  disabled={busyBatch}
                  onClick={() => void runBatchAction(Array.from(selectedSlugs), "make_permanent")}
                  className={ADMIN_BTN_SECONDARY}
                >
                  <InfinityIcon className="w-3.5 h-3.5" />
                  Permanent
                </button>
                <button
                  type="button"
                  disabled={busyBatch}
                  onClick={() => void runBatchAction(Array.from(selectedSlugs), "lift_guest_lock")}
                  className={ADMIN_BTN_SECONDARY}
                >
                  <Unlock className="w-3.5 h-3.5" />
                  Lift Lock
                </button>
                <button
                  type="button"
                  disabled={busyBatch}
                  onClick={() => void runBatchAction(Array.from(selectedSlugs), "delete")}
                  className={ADMIN_BTN_DANGER}
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Delete Selected
                </button>
              </div>
            </div>
          ) : null}

          {loadingLinks ? (
            <BrandLoaderCard label="Loading links…" />
          ) : !selectedUser ? (
            <p className="text-xs text-[var(--ovs-ink2)]">
              Choose an account from the list to manage its shortened links.
            </p>
          ) : links.length === 0 ? (
            <p className="text-xs text-[var(--ovs-ink2)]">No links found for this user.</p>
          ) : (
            <div className="space-y-2.5 max-h-[500px] overflow-y-auto pr-1">
              {links.map((link) => {
                const checked = selectedSlugs.has(link.slug);
                return (
                  <div
                    key={link.slug}
                    className={`rounded-2xl border p-3.5 space-y-2 transition-colors ${
                      checked
                        ? "border-[var(--ovs-accent)]/50 bg-[var(--ovs-accent)]/5"
                        : "border-[var(--ovs-line)] bg-[var(--ovs-paper)]/60"
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <label className="inline-flex items-center gap-2 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleSlug(link.slug)}
                          className="accent-[var(--ovs-accent)] rounded"
                        />
                        <span className="font-mono text-sm font-bold text-[var(--ovs-accent)]">
                          /{link.slug}
                        </span>
                      </label>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider border ${
                          link.isActive === false
                            ? "border-red-500/30 bg-red-500/10 text-red-500"
                            : "border-[var(--ovs-accent)]/30 bg-[var(--ovs-accent)]/10 text-[var(--ovs-accent)]"
                        }`}
                      >
                        {link.isActive === false ? "Paused" : "Active"}
                      </span>
                    </div>
                    <p className="text-xs text-[var(--ovs-ink2)] truncate">
                      {link.originalUrl || "—"}
                    </p>
                    <p className="text-[11px] font-mono text-[var(--ovs-ink2)]">
                      Clicks: {link.totalClicks ?? 0} · Expires:{" "}
                      {link.expiresAt ? formatDateTime(link.expiresAt) : "Permanent"}
                    </p>
                    <div className="flex flex-wrap gap-2 pt-1">
                      <button
                        type="button"
                        disabled={busyBatch}
                        onClick={() =>
                          void runBatchAction(
                            [link.slug],
                            link.isActive === false ? "enable" : "revoke"
                          )
                        }
                        className={ADMIN_BTN_SECONDARY}
                      >
                        {link.isActive === false ? "Enable" : "Pause"}
                      </button>
                      <button
                        type="button"
                        disabled={busyBatch}
                        onClick={() => void runBatchAction([link.slug], "make_permanent")}
                        className={ADMIN_BTN_SECONDARY}
                      >
                        <InfinityIcon className="w-3.5 h-3.5" />
                        Permanent
                      </button>
                      <button
                        type="button"
                        disabled={busyBatch}
                        onClick={() => void runBatchAction([link.slug], "lift_guest_lock")}
                        className={ADMIN_BTN_SECONDARY}
                      >
                        <Unlock className="w-3.5 h-3.5" />
                        Lift Lock
                      </button>
                      <button
                        type="button"
                        disabled={busyBatch}
                        onClick={() => void runBatchAction([link.slug], "delete")}
                        className={ADMIN_BTN_DANGER}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        Delete
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
