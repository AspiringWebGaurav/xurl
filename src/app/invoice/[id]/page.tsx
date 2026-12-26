"use client";

import * as React from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  ArrowLeft,
  CheckCircle2,
  Download,
  Printer,
  Receipt,
} from "lucide-react";
import { BrandMark } from "@/components/ui/BrandMark";
import { BrandLoaderScreen } from "@/components/ui/BrandLoader";
import { useAuth } from "@/components/providers/AuthProvider";
import {
  downloadInvoicePdf,
  type InvoiceTransaction,
  type InvoiceUser,
} from "@/lib/invoice-pdf";
import { fetchWithTimeout } from "@/lib/utils/fetchWithTimeout";

export default function InvoiceDetailPage() {
  const params = useParams<{ id: string }>();
  const invoiceId = params?.id || "";
  const { user, loading: authLoading, getIdToken } = useAuth();
  const [tx, setTx] = React.useState<InvoiceTransaction | null>(null);
  const [buyer, setBuyer] = React.useState<InvoiceUser>({});
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (authLoading) return;
    let active = true;
    (async () => {
      if (!user || !invoiceId) {
        if (active) setLoading(false);
        return;
      }
      try {
        const token = await getIdToken();
        if (!token) return;
        const res = await fetchWithTimeout(
          `/api/user/invoice/${encodeURIComponent(invoiceId)}`,
          { headers: { Authorization: `Bearer ${token}` } }
        );
        if (!active) return;
        const data = (await res.json().catch(() => ({}))) as {
          transaction?: InvoiceTransaction;
          user?: InvoiceUser;
          message?: string;
        };
        if (!res.ok || !data.transaction) {
          setError(data.message || "Invoice not found or access denied.");
          return;
        }
        setTx(data.transaction);
        setBuyer(
          data.user || {
            displayName: user.displayName,
            email: user.email,
            uid: user.uid,
          }
        );
      } catch {
        if (active) setError("Could not load invoice right now.");
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [authLoading, user, invoiceId, getIdToken]);

  if (authLoading || loading) {
    return <BrandLoaderScreen label="Loading invoice…" />;
  }

  if (!user) {
    return (
      <div className="min-h-svh flex items-center justify-center bg-[var(--ovs-paper)] p-6">
        <div className="w-full max-w-md rounded-3xl border border-[var(--ovs-line)] bg-[var(--ovs-card)] p-8 text-center space-y-4">
          <Receipt className="w-8 h-8 mx-auto text-[var(--ovs-accent)]" aria-hidden="true" />
          <h1 className="text-xl font-semibold">Sign in to view invoice</h1>
          <Link
            href={`/login?next=${encodeURIComponent(`/invoice/${invoiceId}`)}`}
            className="inline-flex h-11 px-6 items-center rounded-full bg-[var(--ovs-ink)] text-[var(--ovs-paper)] text-sm font-medium"
          >
            Sign in with Google
          </Link>
        </div>
      </div>
    );
  }

  if (error || !tx) {
    return (
      <div className="min-h-svh flex items-center justify-center bg-[var(--ovs-paper)] p-6">
        <div className="w-full max-w-md rounded-3xl border border-[var(--ovs-line)] bg-[var(--ovs-card)] p-8 text-center space-y-4">
          <Receipt className="w-8 h-8 mx-auto text-[var(--ovs-ink2)] opacity-60" aria-hidden="true" />
          <h1 className="text-xl font-semibold">Invoice unavailable</h1>
          <p className="text-sm text-[var(--ovs-ink2)]">{error || "Receipt could not be located."}</p>
          <Link
            href="/dashboard/purchase-history"
            className="inline-flex h-10 px-5 items-center rounded-full border border-[var(--ovs-line)] text-sm font-medium"
          >
            Back to Purchase History
          </Link>
        </div>
      </div>
    );
  }

  const symbol = tx.currency === "USD" ? "$" : "₹";

  return (
    <div className="min-h-svh bg-[var(--ovs-paper)] text-[var(--ovs-ink)] py-8 sm:py-12 px-4 print:bg-white print:text-black print:p-0">
      <div className="max-w-2xl mx-auto space-y-4">
        {/* Actions toolbar (hidden when printing) */}
        <div className="flex flex-wrap items-center justify-between gap-2 print:hidden">
          <Link
            href="/dashboard/purchase-history"
            className="h-9 px-4 rounded-full border border-[var(--ovs-line)] bg-[var(--ovs-card)] text-xs font-medium inline-flex items-center gap-1.5"
          >
            <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Purchase History</span>
          </Link>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => window.print()}
              className="h-9 px-4 rounded-full border border-[var(--ovs-line)] bg-[var(--ovs-card)] text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Print</span>
            </button>
            <button
              type="button"
              onClick={() => downloadInvoicePdf(tx, buyer)}
              className="h-9 px-4 rounded-full bg-[var(--ovs-ink)] text-[var(--ovs-paper)] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Download PDF</span>
            </button>
          </div>
        </div>

        {/* Printable Invoice Sheet */}
        <article className="rounded-3xl border border-[var(--ovs-line)] bg-[var(--ovs-card)] p-4 sm:p-10 shadow-sm space-y-6 sm:space-y-8 print:border-0 print:shadow-none print:rounded-none">
          <header className="flex flex-wrap items-start justify-between gap-4 pb-6 border-b border-[var(--ovs-line)]">
            <div className="space-y-1.5">
              <div className="flex items-center gap-2">
                <BrandMark className="w-6 h-6 text-[var(--ovs-accent)]" />
                <span className="text-xl font-semibold tracking-tight">XURL</span>
              </div>
              <p className="text-xs text-[var(--ovs-ink2)]">
                Official Payment Receipt · xurl.eu.cc
              </p>
            </div>
            <div className="text-left sm:text-right space-y-1">
              <span className="inline-flex items-center gap-1 rounded-full bg-[var(--ovs-accent)]/12 px-2.5 py-0.5 text-[11px] font-semibold text-[var(--ovs-accent)]">
                <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                Paid
              </span>
              <p className="text-xs font-mono text-[var(--ovs-ink2)]">{tx.id}</p>
              <p className="text-xs text-[var(--ovs-ink2)]">
                {tx.createdAt ? new Date(tx.createdAt).toLocaleString() : "—"}
              </p>
            </div>
          </header>

          <section className="grid grid-cols-1 sm:grid-cols-2 gap-6 text-sm">
            <div className="space-y-1">
              <p className="text-xs font-semibold uppercase tracking-wider text-[var(--ovs-ink2)]">
                Billed To
              </p>
              <p className="font-semibold">{buyer.displayName || "Customer"}</p>
              <p className="text-xs text-[var(--ovs-ink2)]">{buyer.email || "—"}</p>
            </div>
            <div className="space-y-1 sm:text-right">
              <p className="text-xs font-semibold uppercase tracking-wider text-[var(--ovs-ink2)]">
                Plan Summary
              </p>
              <p className="font-semibold capitalize">{tx.planType || "Plan"}</p>
              <p className="text-xs text-[var(--ovs-ink2)]">
                {tx.linksAllocated ? `${tx.linksAllocated.toLocaleString()} links allocated` : "Subscription upgrade"}
              </p>
            </div>
          </section>

          <section className="rounded-2xl border border-[var(--ovs-line)] overflow-x-auto">
            <table className="w-full min-w-[300px] text-sm">
              <thead className="bg-[var(--ovs-paper)]/75 text-xs text-[var(--ovs-ink2)]">
                <tr>
                  <th className="text-left px-4 py-3 font-medium">Description</th>
                  <th className="text-right px-4 py-3 font-medium">Amount</th>
                </tr>
              </thead>
              <tbody>
                <tr className="border-t border-[var(--ovs-line)]">
                  <td className="px-4 py-4">
                    <p className="font-medium capitalize">
                      XURL {tx.planType || "Plan"} ({(tx.action || "upgrade").replace(/_/g, " ")})
                    </p>
                    <p className="text-xs text-[var(--ovs-ink2)] mt-0.5 break-all">
                      Source: {tx.source || "razorpay"}
                      {tx.orderId ? ` · Order ${tx.orderId}` : ""}
                      {tx.paymentId ? ` · Payment ${tx.paymentId}` : ""}
                    </p>
                  </td>
                  <td className="px-4 py-4 text-right font-mono font-semibold tabular-nums">
                    {symbol}
                    {(tx.amount ?? 0).toLocaleString("en-IN")}
                  </td>
                </tr>
              </tbody>
              <tfoot className="border-t border-[var(--ovs-line)] bg-[var(--ovs-paper)]/60">
                <tr>
                  <td className="px-4 py-3 font-semibold">Total Paid</td>
                  <td className="px-4 py-3 text-right font-mono text-base font-semibold tabular-nums">
                    {symbol}
                    {(tx.amount ?? 0).toLocaleString("en-IN")}
                  </td>
                </tr>
              </tfoot>
            </table>
          </section>

          <footer className="pt-4 border-t border-[var(--ovs-line)] text-xs text-[var(--ovs-ink2)] space-y-1">
            <p>
              <strong className="text-[var(--ovs-ink)]">Tax Category:</strong> Freelance Services (Below GST Threshold)
            </p>
            <p>This is a computer-generated receipt issued by XURL and requires no physical signature.</p>
          </footer>
        </article>
      </div>
    </div>
  );
}
