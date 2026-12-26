"use client";

import * as React from "react";
import { ClipboardList, RefreshCw, Search } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/components/providers/AuthProvider";
import { BrandLoaderCard } from "@/components/ui/BrandLoader";
import {
  ADMIN_BTN_PRIMARY,
  ADMIN_BTN_SECONDARY,
  ADMIN_CARD,
  ADMIN_INPUT,
  adminFetch,
  formatDateTime,
} from "@/components/admin/admin-utils";

interface TransactionItem {
  id: string;
  userId?: string;
  recipientEmail?: string | null;
  planType?: string;
  action?: string;
  source?: string;
  amount?: number;
  orderId?: string;
  paymentId?: string;
  linksAllocated?: number;
  createdAt?: number;
}

export default function AdminPurchaseHistoryPage() {
  const { getIdToken } = useAuth();
  const [items, setItems] = React.useState<TransactionItem[]>([]);
  const [query, setQuery] = React.useState("");
  const [loading, setLoading] = React.useState(true);

  const loadTransactions = React.useCallback(
    async (searchTerm = "") => {
      setLoading(true);
      try {
        const qs = new URLSearchParams({ limit: "50" });
        if (searchTerm.trim()) qs.set("q", searchTerm.trim());
        const res = await adminFetch<{ items?: TransactionItem[]; transactions?: TransactionItem[] }>(
          `/api/admin/transactions?${qs.toString()}`,
          getIdToken
        );
        if (!res.ok) {
          toast.error(res.error || "Failed to load transactions");
          return;
        }
        const list = res.data.items || res.data.transactions || [];
        setItems(Array.isArray(list) ? list : []);
      } finally {
        setLoading(false);
      }
    },
    [getIdToken]
  );

  React.useEffect(() => {
    queueMicrotask(() => void loadTransactions());
  }, [loadTransactions]);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    void loadTransactions(query);
  };

  return (
    <div className="space-y-6">
      <div className={`${ADMIN_CARD} flex flex-col sm:flex-row sm:items-center justify-between gap-4`}>
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-[var(--ovs-accent)]">
            <ClipboardList className="w-4 h-4" />
            <span className="text-[11px] font-bold uppercase tracking-[0.2em]">Billing Ledger</span>
          </div>
          <h1 className="text-2xl font-semibold tracking-tight">Purchase History</h1>
          <p className="text-sm text-[var(--ovs-ink2)]">
            Search Razorpay orders, upgrades, renewals, and admin grants.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void loadTransactions(query)}
          className={ADMIN_BTN_SECONDARY}
        >
          <RefreshCw className="w-3.5 h-3.5" />
          Refresh
        </button>
      </div>

      <form onSubmit={handleSearch} className={`${ADMIN_CARD} flex flex-col sm:flex-row gap-3`}>
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-[var(--ovs-ink2)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter by email, userId, orderId, paymentId, or plan…"
            className={`${ADMIN_INPUT} pl-10`}
          />
        </div>
        <button type="submit" className={ADMIN_BTN_PRIMARY}>
          Search
        </button>
      </form>

      {loading ? (
        <BrandLoaderCard label="Loading transactions…" />
      ) : items.length === 0 ? (
        <div className={`${ADMIN_CARD} text-center text-sm text-[var(--ovs-ink2)]`}>
          No transactions matched your query.
        </div>
      ) : (
        <div className={`${ADMIN_CARD} p-0 sm:p-0 overflow-hidden`}>
          {/* Mobile card view */}
          <div className="md:hidden divide-y divide-[var(--ovs-line)]">
            {items.map((tx) => (
              <div key={tx.id} className="p-4 space-y-2.5">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold text-[var(--ovs-ink)] truncate">
                      {tx.recipientEmail || tx.userId || "—"}
                    </p>
                    <p className="text-[11px] font-mono text-[var(--ovs-ink2)] mt-0.5">
                      {formatDateTime(tx.createdAt)}
                    </p>
                  </div>
                  <span className="shrink-0 font-mono text-sm font-semibold text-[var(--ovs-accent)] tabular-nums">
                    ₹{tx.amount ?? 0}
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                  <span className="rounded-full border border-[var(--ovs-line)] bg-[var(--ovs-paper)] px-2.5 py-0.5 font-mono uppercase text-[var(--ovs-ink)]">
                    {tx.planType || "—"}
                  </span>
                  <span className="rounded-full bg-[var(--ovs-ink)]/5 px-2.5 py-0.5 capitalize text-[var(--ovs-ink2)]">
                    {(tx.action || "—").replace(/_/g, " ")}
                  </span>
                  {tx.source ? (
                    <span className="font-mono text-[10px] text-[var(--ovs-ink2)] opacity-75">
                      {tx.source}
                    </span>
                  ) : null}
                </div>
                {tx.orderId || tx.paymentId ? (
                  <div className="rounded-xl bg-[var(--ovs-paper)]/70 px-3 py-2 font-mono text-[10px] text-[var(--ovs-ink2)] space-y-0.5 break-all">
                    {tx.orderId ? <div>Order: {tx.orderId}</div> : null}
                    {tx.paymentId ? <div className="opacity-75">Payment: {tx.paymentId}</div> : null}
                  </div>
                ) : null}
              </div>
            ))}
          </div>

          {/* Desktop/tablet table view */}
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[var(--ovs-line)] bg-[var(--ovs-paper)]/70 text-[10px] uppercase tracking-wider text-[var(--ovs-ink2)]">
                <tr>
                  <th className="px-4 py-3 font-semibold">Recipient</th>
                  <th className="px-4 py-3 font-semibold">Plan</th>
                  <th className="px-4 py-3 font-semibold">Action / Source</th>
                  <th className="px-4 py-3 font-semibold">Amount</th>
                  <th className="px-4 py-3 font-semibold">Order / Payment</th>
                  <th className="px-4 py-3 font-semibold">Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--ovs-line)]">
                {items.map((tx) => (
                  <tr key={tx.id} className="hover:bg-[var(--ovs-ink)]/[0.02]">
                    <td className="px-4 py-3 font-medium text-[var(--ovs-ink)]">
                      {tx.recipientEmail || tx.userId || "—"}
                    </td>
                    <td className="px-4 py-3 font-mono uppercase">{tx.planType || "—"}</td>
                    <td className="px-4 py-3 text-[var(--ovs-ink2)]">
                      <span className="capitalize">{(tx.action || "—").replace(/_/g, " ")}</span>
                      {tx.source ? (
                        <span className="block text-[10px] font-mono opacity-75">{tx.source}</span>
                      ) : null}
                    </td>
                    <td className="px-4 py-3 font-mono font-semibold text-[var(--ovs-accent)]">
                      ₹{tx.amount ?? 0}
                    </td>
                    <td className="px-4 py-3 font-mono text-[10px] text-[var(--ovs-ink2)]">
                      <div>{tx.orderId || "—"}</div>
                      <div className="opacity-70">{tx.paymentId || ""}</div>
                    </td>
                    <td className="px-4 py-3 font-mono text-[var(--ovs-ink2)] whitespace-nowrap">
                      {formatDateTime(tx.createdAt)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
