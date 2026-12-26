"use client";

import * as React from "react";
import { RefreshCw, ShieldAlert } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/components/providers/AuthProvider";
import { BrandLoaderCard } from "@/components/ui/BrandLoader";
import {
  ADMIN_BTN_ACCENT,
  ADMIN_BTN_SECONDARY,
  ADMIN_CARD,
  adminFetch,
  formatDateTime,
} from "@/components/admin/admin-utils";

interface SystemBanItem {
  id: string;
  email: string;
  plan?: string;
  banReason?: string;
  updatedAt?: number | null;
}

export default function AdminSystemBansPage() {
  const { getIdToken } = useAuth();
  const [items, setItems] = React.useState<SystemBanItem[]>([]);
  const [loading, setLoading] = React.useState(true);

  const loadSystemBans = React.useCallback(async () => {
    setLoading(true);
    try {
      const res = await adminFetch<{ items?: SystemBanItem[] }>(
        "/api/admin/bans/system",
        getIdToken
      );
      if (!res.ok) {
        toast.error(res.error || "Failed to load system bans");
        return;
      }
      setItems(Array.isArray(res.data.items) ? res.data.items : []);
    } finally {
      setLoading(false);
    }
  }, [getIdToken]);

  React.useEffect(() => {
    queueMicrotask(() => void loadSystemBans());
  }, [loadSystemBans]);

  const unban = async (item: SystemBanItem) => {
    const res = await adminFetch("/api/admin/bans/action", getIdToken, {
      method: "POST",
      body: JSON.stringify({
        uid: item.id,
        email: item.email,
        action: "unban_caution",
      }),
    });
    if (!res.ok) {
      toast.error(res.error || "Failed to unban user");
      return;
    }
    toast.success(`Unbanned ${item.email} with caution`);
    await loadSystemBans();
  };

  return (
    <div className="space-y-6">
      <div className={`${ADMIN_CARD} flex flex-col sm:flex-row sm:items-center justify-between gap-4`}>
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-red-500">
            <ShieldAlert className="w-4 h-4" />
            <span className="text-[11px] font-bold uppercase tracking-[0.2em]">Automated Defense</span>
          </div>
          <h1 className="text-2xl font-semibold tracking-tight">System Bans</h1>
          <p className="text-sm text-[var(--ovs-ink2)]">
            Accounts automatically suspended by system security rules.
          </p>
        </div>
        <button type="button" onClick={() => void loadSystemBans()} className={ADMIN_BTN_SECONDARY}>
          <RefreshCw className="w-3.5 h-3.5" />
          Refresh
        </button>
      </div>

      {loading ? (
        <BrandLoaderCard label="Loading system bans…" />
      ) : items.length === 0 ? (
        <div className={`${ADMIN_CARD} text-center text-sm text-[var(--ovs-ink2)]`}>
          No automated system bans active.
        </div>
      ) : (
        <div className="space-y-3">
          {items.map((item) => (
            <div
              key={item.id}
              className={`${ADMIN_CARD} flex flex-col sm:flex-row sm:items-center justify-between gap-4`}
            >
              <div className="space-y-1">
                <p className="font-semibold text-base">{item.email}</p>
                <p className="text-xs text-[var(--ovs-ink2)]">
                  Plan: <span className="font-mono">{item.plan || "free"}</span> · Updated:{" "}
                  {formatDateTime(item.updatedAt)}
                </p>
                <p className="text-xs text-red-500">{item.banReason || "Security policy violation"}</p>
              </div>
              <button type="button" onClick={() => void unban(item)} className={ADMIN_BTN_ACCENT}>
                Unban with Caution
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
