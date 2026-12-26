"use client";

import * as React from "react";
import Link from "next/link";
import { motion, useReducedMotion } from "framer-motion";
import { ArrowLeft, ArrowRight, Download, Loader2, Receipt } from "lucide-react";
import { toast } from "sonner";
import { AppShell } from "@/components/shell/AppShell";
import { BrandMark } from "@/components/ui/BrandMark";
import { BrandLoaderCard } from "@/components/ui/BrandLoader";
import { XurlInvoiceModal } from "@/components/payments/XurlInvoiceModal";
import { useAuth } from "@/components/providers/AuthProvider";
import {
  downloadInvoicePdf,
  type InvoiceTransaction,
  type InvoiceUser,
} from "@/lib/invoice-pdf";
import { fetchWithTimeout } from "@/lib/utils/fetchWithTimeout";

interface TxItem {
  id: string;
  planType?: string;
  action?: string;
  source?: string;
  amount?: number;
  currency?: string;
  orderId?: string;
  paymentId?: string;
  linksAllocated?: number;
  createdAt?: number;
}

export default function PurchaseHistoryPage() {
  const { user, loading: authLoading, getIdToken } = useAuth();
  const prefersReducedMotion = useReducedMotion();
  const [items, setItems] = React.useState<TxItem[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [selectedTx, setSelectedTx] = React.useState<TxItem | null>(null);
  const [downloadingId, setDownloadingId] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (authLoading) return;
    let active = true;
    (async () => {
      if (!user) {
        if (active) setLoading(false);
        return;
      }
      try {
        const token = await getIdToken();
        if (!token) return;
        const res = await fetchWithTimeout("/api/user/transactions", {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (active && res.ok) {
          const data = await res.json();
          setItems(Array.isArray(data.transactions) ? data.transactions : []);
        }
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [authLoading, user, getIdToken]);

  const handleDownloadInvoice = React.useCallback(
    async (tx: TxItem) => {
      if (downloadingId) return;
      setDownloadingId(tx.id);
      try {
        let serverTx: InvoiceTransaction | null = null;
        let buyer: InvoiceUser = {
          displayName: user?.displayName || null,
          email: user?.email || null,
          uid: user?.uid,
        };
        const token = await getIdToken();
        if (token) {
          const res = await fetchWithTimeout(
            `/api/user/invoice/${encodeURIComponent(tx.id)}`,
            { headers: { Authorization: `Bearer ${token}` } }
          );
          if (res.ok) {
            const data = (await res.json()) as {
              transaction?: InvoiceTransaction;
              user?: InvoiceUser;
            };
            if (data.transaction) {
              serverTx = data.transaction;
              if (data.user) buyer = data.user;
            }
          }
        }
        downloadInvoicePdf(
          serverTx || {
            id: tx.id,
            action: tx.action || "upgrade",
            planType: tx.planType || "plan",
            linksAllocated: tx.linksAllocated ?? 0,
            createdAt: tx.createdAt || 0,
            orderId: tx.orderId,
            paymentId: tx.paymentId,
            source: tx.source,
            amount: tx.amount ?? 0,
            currency: tx.currency || "INR",
          },
          buyer
        );
        toast.success("Receipt PDF downloaded");
      } catch {
        toast.error("Could not download receipt right now.");
      } finally {
        setDownloadingId(null);
      }
    },
    [downloadingId, getIdToken, user]
  );

  return (
    <AppShell fitViewport maxWidth="max-w-6xl">
      <div className="relative flex-1 w-full min-h-0 flex flex-col justify-center overflow-hidden">
        {/* Masked dot-matrix horizon */}
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 z-0 opacity-[0.42] dark:opacity-[0.26]"
          style={{
            contain: "layout style paint",
            backgroundImage:
              "radial-gradient(color-mix(in srgb, var(--ovs-ink) 16%, transparent) 1px, transparent 1px)",
            backgroundSize: "28px 28px",
            maskImage:
              "radial-gradient(ellipse 74% 64% at 50% 48%, #000 0%, transparent 78%)",
            WebkitMaskImage:
              "radial-gradient(ellipse 74% 64% at 50% 48%, #000 0%, transparent 78%)",
          }}
        />

        {/* Large botanical watermark */}
        <div
          aria-hidden="true"
          style={{ contain: "layout style paint" }}
          className="pointer-events-none fixed -right-24 -top-16 md:-right-16 md:top-1/2 md:-translate-y-1/2 z-0 text-[var(--ovs-accent)] opacity-[0.06] dark:opacity-[0.08] select-none"
        >
          <BrandMark className="w-[340px] h-[340px] sm:w-[460px] sm:h-[460px] lg:w-[620px] lg:h-[620px]" />
        </div>

        {!authLoading && !user ? (
          <motion.section
            initial={prefersReducedMotion ? false : { opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            className="relative z-10 max-w-xl mx-auto text-center space-y-4 py-6"
          >
            <Receipt className="w-8 h-8 mx-auto text-[var(--ovs-accent)]" aria-hidden="true" />
            <h1 className="text-[32px] sm:text-[46px] font-semibold tracking-[-0.036em] leading-[1.08]">
              Sign in for billing history
            </h1>
            <Link
              href="/login?next=/dashboard/purchase-history"
              className="inline-flex h-11 px-7 items-center rounded-full bg-[var(--ovs-ink)] text-[var(--ovs-paper)] text-sm font-semibold"
            >
              Sign in with Google
            </Link>
          </motion.section>
        ) : loading ? (
          <div className="relative z-10">
            <BrandLoaderCard label="Loading transactions…" />
          </div>
        ) : items.length === 0 ? (
          /* Open editorial empty state — zero card box */
          <motion.section
            initial={prefersReducedMotion ? false : { opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.42, ease: [0.22, 1, 0.36, 1] }}
            className="relative z-10 w-full max-w-2xl space-y-4 sm:space-y-5 text-left py-4"
          >
            <div className="inline-flex items-center gap-2 text-[12px] sm:text-[13px] font-medium">
              <span className="inline-block w-2 h-2 rounded-full bg-[var(--ovs-accent)]" aria-hidden="true" />
              <span className="text-[var(--ovs-ink2)]">Billing & official receipts</span>
            </div>
            <h1
              className="text-[clamp(30px,8vw,42px)] sm:text-[48px] lg:text-[56px] font-semibold tracking-[-0.038em] leading-[1.08] pb-[0.14em] -mb-[0.14em]"
              style={{
                background:
                  "linear-gradient(180deg, var(--ovs-ink) 0%, var(--ovs-ink) 58%, color-mix(in srgb, var(--ovs-accent) 78%, var(--ovs-ink)) 100%)",
                WebkitBackgroundClip: "text",
                backgroundClip: "text",
                color: "transparent",
              }}
            >
              No purchases yet
            </h1>
            <p className="text-[13.5px] sm:text-[16px] text-[var(--ovs-ink2)] max-w-[46ch] leading-relaxed">
              Completed plan upgrades, admin grants, and downloadable PDF tax receipts will appear right here.
            </p>
            <div className="pt-1 border-t border-[var(--ovs-line)] flex flex-wrap items-center gap-3 pt-4">
              <Link
                href="/#pricing"
                className="h-11 sm:h-12 px-6 sm:px-7 rounded-full bg-[var(--ovs-ink)] text-[var(--ovs-paper)] text-[13.5px] sm:text-[14px] font-semibold inline-flex items-center gap-2 hover:opacity-90"
              >
                <span>Explore Plans</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </Link>
              <Link
                href="/dashboard"
                className="h-11 sm:h-12 px-5 sm:px-6 rounded-full border border-[var(--ovs-line)] text-[var(--ovs-ink)] text-[13.5px] sm:text-[14px] font-medium inline-flex items-center gap-1.5 hover:bg-[var(--ovs-ink)]/5"
              >
                <ArrowLeft className="w-4 h-4 opacity-75" aria-hidden="true" />
                <span>Dashboard</span>
              </Link>
            </div>
          </motion.section>
        ) : (
          /* Open hairline ledger (zero rounded card boxes per row) */
          <motion.div
            initial={prefersReducedMotion ? false : { opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            className="relative z-10 w-full flex flex-col max-h-full space-y-4 py-2"
          >
            <div className="flex flex-wrap items-end justify-between gap-3 shrink-0">
              <div className="space-y-1">
                <h1 className="text-[28px] sm:text-[40px] font-semibold tracking-[-0.03em] leading-[1.08] pb-[0.1em] -mb-[0.1em]">
                  Purchase history
                </h1>
                <p className="text-[12.5px] sm:text-[14px] text-[var(--ovs-ink2)]">
                  Click any row to view your tax receipt or open it in a printable tab.
                </p>
              </div>
              <Link
                href="/dashboard"
                className="h-9 px-4 rounded-full border border-[var(--ovs-line)] text-xs font-medium inline-flex items-center gap-1.5 hover:bg-[var(--ovs-ink)]/5"
              >
                <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Dashboard</span>
              </Link>
            </div>

            <div className="flex-1 min-h-0 overflow-y-auto border-y border-[var(--ovs-line)] divide-y divide-[var(--ovs-line)] no-scrollbar">
              {items.map((tx) => {
                const busy = downloadingId === tx.id;
                return (
                  <div
                    key={tx.id}
                    className="py-3.5 flex flex-wrap items-center justify-between gap-3 hover:bg-[var(--ovs-ink)]/3 transition-colors px-1"
                  >
                    <button
                      type="button"
                      onClick={() => setSelectedTx(tx)}
                      className="min-w-0 flex-1 text-left cursor-pointer"
                    >
                      <p className="font-semibold capitalize text-[var(--ovs-ink)] text-sm">
                        {tx.planType || "Plan"} {(tx.action || "upgrade").replace(/_/g, " ")}
                      </p>
                      <p className="text-xs font-mono text-[var(--ovs-ink2)] truncate">
                        {tx.id} · {tx.createdAt ? new Date(tx.createdAt).toLocaleDateString() : "—"}
                      </p>
                    </button>

                    <div className="flex items-center gap-3 shrink-0">
                      <div className="text-right">
                        <p className="font-semibold tabular-nums text-sm">
                          {tx.currency === "USD" ? "$" : "₹"}{tx.amount ?? 0}
                        </p>
                        <p className="text-[10.5px] uppercase tracking-wider text-[var(--ovs-accent)]">
                          {(tx.source || tx.action || "system").replace(/_/g, " ")}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => void handleDownloadInvoice(tx)}
                        disabled={busy}
                        aria-label={`Download PDF receipt for ${tx.id}`}
                        className="h-8 px-3 rounded-full border border-[var(--ovs-line)] hover:bg-[var(--ovs-ink)]/5 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                      >
                        {busy ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                        ) : (
                          <Download className="w-3.5 h-3.5 text-[var(--ovs-accent)]" aria-hidden="true" />
                        )}
                        <span className="hidden sm:inline">PDF</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </motion.div>
        )}
      </div>

      {selectedTx ? (
        <XurlInvoiceModal
          transaction={{
            id: selectedTx.id,
            action: selectedTx.action || "upgrade",
            planType: selectedTx.planType || "plan",
            linksAllocated: selectedTx.linksAllocated ?? 0,
            createdAt: selectedTx.createdAt || 0,
            orderId: selectedTx.orderId,
            paymentId: selectedTx.paymentId,
            source: selectedTx.source,
            amount: selectedTx.amount ?? 0,
            currency: selectedTx.currency || "INR",
          }}
          buyer={{
            displayName: user?.displayName || null,
            email: user?.email || null,
            uid: user?.uid,
          }}
          onClose={() => setSelectedTx(null)}
        />
      ) : null}
    </AppShell>
  );
}
