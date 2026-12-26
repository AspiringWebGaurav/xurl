"use client";

import * as React from "react";
import Link from "next/link";
import {
  CheckCircle2,
  Download,
  ExternalLink,
  Printer,
  X,
} from "lucide-react";
import {
  downloadInvoicePdf,
  type InvoiceTransaction,
  type InvoiceUser,
} from "@/lib/invoice-pdf";
import { BrandMark } from "@/components/ui/BrandMark";

export interface XurlInvoiceModalProps {
  transaction: InvoiceTransaction;
  buyer: InvoiceUser;
  onClose: () => void;
}

export function XurlInvoiceModal({
  transaction,
  buyer,
  onClose,
}: XurlInvoiceModalProps) {
  React.useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  const amount = transaction.amount ?? 0;
  const currencySymbol = transaction.currency === "USD" ? "$" : "₹";

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 backdrop-blur-xs p-3 sm:p-5"
      onClick={onClose}
      role="presentation"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Invoice receipt"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg max-h-[90svh] overflow-y-auto rounded-3xl border border-[var(--ovs-line)] bg-[var(--ovs-card)] p-5 sm:p-6 shadow-2xl space-y-5"
      >
        <div className="flex items-start justify-between gap-3 pb-4 border-b border-[var(--ovs-line)]">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <BrandMark className="w-5 h-5 text-[var(--ovs-accent)]" />
              <span className="font-semibold text-sm tracking-tight text-[var(--ovs-ink)]">
                XURL Tax Receipt
              </span>
              <span className="inline-flex items-center gap-1 rounded-full bg-[var(--ovs-accent)]/12 px-2 py-0.5 text-[10.5px] font-semibold text-[var(--ovs-accent)]">
                <CheckCircle2 className="w-3 h-3" aria-hidden="true" />
                Paid
              </span>
            </div>
            <h2 className="text-xl font-semibold capitalize text-[var(--ovs-ink)]">
              XURL {transaction.planType || "Plan"}
            </h2>
            <p className="text-xs font-mono text-[var(--ovs-ink2)]">
              {transaction.createdAt
                ? new Date(transaction.createdAt).toLocaleString()
                : "—"}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close invoice"
            className="w-9 h-9 rounded-full border border-[var(--ovs-line)] inline-flex items-center justify-center hover:bg-[var(--ovs-ink)]/5 cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <dl className="space-y-2.5 text-xs sm:text-[13px]">
          <div className="flex justify-between gap-3">
            <dt className="text-[var(--ovs-ink2)]">Invoice / Transaction ID</dt>
            <dd className="font-mono text-[var(--ovs-ink)] truncate max-w-[230px]">
              {transaction.id}
            </dd>
          </div>
          <div className="flex justify-between gap-3">
            <dt className="text-[var(--ovs-ink2)]">Billed to</dt>
            <dd className="text-[var(--ovs-ink)] text-right truncate max-w-[230px]">
              {buyer.displayName || buyer.email || "Customer"}
            </dd>
          </div>
          <div className="flex justify-between gap-3">
            <dt className="text-[var(--ovs-ink2)]">Amount paid</dt>
            <dd className="font-mono font-semibold text-[var(--ovs-ink)] tabular-nums">
              {currencySymbol}
              {amount.toLocaleString("en-IN")}
            </dd>
          </div>
          <div className="flex justify-between gap-3">
            <dt className="text-[var(--ovs-ink2)]">Action</dt>
            <dd className="capitalize text-[var(--ovs-ink)]">
              {(transaction.action || "upgrade").replace(/_/g, " ")}
            </dd>
          </div>
          <div className="flex justify-between gap-3">
            <dt className="text-[var(--ovs-ink2)]">Payment source</dt>
            <dd className="font-mono text-[var(--ovs-ink)]">
              {transaction.source || "razorpay"}
            </dd>
          </div>
          {transaction.linksAllocated ? (
            <div className="flex justify-between gap-3">
              <dt className="text-[var(--ovs-ink2)]">Links allocated</dt>
              <dd className="font-mono text-[var(--ovs-ink)] tabular-nums">
                {transaction.linksAllocated.toLocaleString()}
              </dd>
            </div>
          ) : null}
          {transaction.orderId ? (
            <div className="flex justify-between gap-3">
              <dt className="text-[var(--ovs-ink2)]">Order ID</dt>
              <dd className="font-mono text-[var(--ovs-ink)] truncate max-w-[230px]">
                {transaction.orderId}
              </dd>
            </div>
          ) : null}
          {transaction.paymentId ? (
            <div className="flex justify-between gap-3">
              <dt className="text-[var(--ovs-ink2)]">Payment ID</dt>
              <dd className="font-mono text-[var(--ovs-ink)] truncate max-w-[230px]">
                {transaction.paymentId}
              </dd>
            </div>
          ) : null}
        </dl>

        <div className="rounded-2xl border border-[var(--ovs-line)] bg-[var(--ovs-paper)]/75 px-4 py-3 text-[11.5px] text-[var(--ovs-ink2)]">
          Tax category: Freelance Services (Below GST Threshold) · Official receipt issued by XURL.
        </div>

        <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[var(--ovs-line)]">
          <button
            type="button"
            onClick={() => downloadInvoicePdf(transaction, buyer)}
            className="flex-1 h-10 px-4 rounded-full bg-[var(--ovs-ink)] text-[var(--ovs-paper)] text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer hover:opacity-90"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Download PDF</span>
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="h-10 px-4 rounded-full border border-[var(--ovs-line)] text-xs font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer hover:bg-[var(--ovs-ink)]/5"
          >
            <Printer className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Print</span>
          </button>
          <Link
            href={`/invoice/${encodeURIComponent(transaction.id)}`}
            target="_blank"
            rel="noopener noreferrer"
            className="h-10 px-4 rounded-full border border-[var(--ovs-line)] text-xs font-medium inline-flex items-center justify-center gap-1.5 hover:bg-[var(--ovs-ink)]/5"
          >
            <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
            <span>New Tab</span>
          </Link>
        </div>
      </div>
    </div>
  );
}
