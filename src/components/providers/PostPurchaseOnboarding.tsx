"use client";

import * as React from "react";
import Link from "next/link";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  ArrowRight,
  BarChart3,
  CheckCircle2,
  Code2,
  Download,
  Link2,
  Loader2,
  Receipt,
  Sparkles,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { BorderBeam } from "@/components/ui/border-beam";
import { useAuth } from "@/components/providers/AuthProvider";
import { fireConfettiBurst } from "@/lib/utils/confetti";
import {
  downloadInvoicePdf,
  type InvoiceTransaction,
  type InvoiceUser,
} from "@/lib/invoice-pdf";
import { fetchWithTimeout } from "@/lib/utils/fetchWithTimeout";

export interface PostPurchasePayload {
  planId: string;
  planLabel: string;
  linksLimit?: number;
  apiQuota?: number;
  analyticsRetentionDays?: number;
  amountINR?: number;
  transactionId?: string;
  paymentId?: string;
  orderId?: string;
  source?: "razorpay" | "promo" | "developer" | "grant";
  ts?: number;
}

export const POST_PURCHASE_STORAGE_KEY = "xurl_post_purchase_onboarding";

/**
 * Triggers the post-purchase celebration confetti & single-view onboarding dialog
 * immediately, and persists briefly in localStorage so it also survives redirects.
 */
export function triggerPostPurchaseOnboarding(payload: PostPurchasePayload): void {
  if (typeof window === "undefined") return;
  const enriched: PostPurchasePayload = { ...payload, ts: Date.now() };
  try {
    localStorage.setItem(POST_PURCHASE_STORAGE_KEY, JSON.stringify(enriched));
  } catch {
    // Ignore storage errors
  }
  window.dispatchEvent(new CustomEvent("xurl:plan-purchased", { detail: enriched }));
  window.dispatchEvent(new Event("userProfileUpdated"));
}

/**
 * Single-view, zero-vertical-scroll post-purchase onboarding UI.
 * - Desktop (md+): Wide 2-column split card (max-w-4xl) so hero, quotas,
 *   server receipt PDF download, 3 quick steps, and CTAs all sit in one view.
 * - Mobile (<md): Compact single-column rhythm that fits 375x812 with zero scroll,
 *   and gracefully scrolls inside max-h-[92svh] on ultra-short 320x568 screens.
 */
export function PostPurchaseOnboarding() {
  const prefersReducedMotion = useReducedMotion();
  const { user, getIdToken } = useAuth();
  const [payload, setPayload] = React.useState<PostPurchasePayload | null>(null);
  const [downloadingPdf, setDownloadingPdf] = React.useState(false);
  const confettiCleanupRef = React.useRef<(() => void) | null>(null);

  const openWith = React.useCallback((next: PostPurchasePayload) => {
    setPayload(next);
    confettiCleanupRef.current?.();
    confettiCleanupRef.current = fireConfettiBurst({
      count: typeof window !== "undefined" && window.innerWidth < 640 ? 60 : 96,
      durationMs: 2000,
    });
  }, []);

  const handleClose = React.useCallback(() => {
    setPayload(null);
    try {
      localStorage.removeItem(POST_PURCHASE_STORAGE_KEY);
    } catch {
      // Ignore storage errors
    }
  }, []);

  const handleDownloadReceipt = React.useCallback(async () => {
    if (!payload || downloadingPdf) return;
    setDownloadingPdf(true);
    try {
      let tx: InvoiceTransaction | null = null;
      let buyer: InvoiceUser = {
        displayName: user?.displayName || null,
        email: user?.email || null,
        uid: user?.uid,
      };

      const token = user ? await getIdToken() : null;

      // 1) Try authoritative server invoice endpoint by transactionId
      if (token && payload.transactionId) {
        const res = await fetchWithTimeout(
          `/api/user/invoice/${encodeURIComponent(payload.transactionId)}`,
          { headers: { Authorization: `Bearer ${token}` } }
        );
        if (res.ok) {
          const data = (await res.json()) as {
            transaction?: InvoiceTransaction;
            user?: InvoiceUser;
          };
          if (data.transaction) {
            tx = data.transaction;
            if (data.user) buyer = data.user;
          }
        }
      }

      // 2) Otherwise look up matching recent transaction from server transactions list
      if (!tx && token) {
        const res = await fetchWithTimeout("/api/user/transactions", {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (res.ok) {
          const data = (await res.json()) as { transactions?: InvoiceTransaction[] };
          const list = Array.isArray(data.transactions) ? data.transactions : [];
          const match =
            list.find(
              (item) =>
                (payload.paymentId && item.paymentId === payload.paymentId) ||
                (payload.orderId && item.orderId === payload.orderId)
            ) || list[0];
          if (match?.id) {
            const invRes = await fetchWithTimeout(
              `/api/user/invoice/${encodeURIComponent(match.id)}`,
              { headers: { Authorization: `Bearer ${token}` } }
            );
            if (invRes.ok) {
              const invData = (await invRes.json()) as {
                transaction?: InvoiceTransaction;
                user?: InvoiceUser;
              };
              if (invData.transaction) {
                tx = invData.transaction;
                if (invData.user) buyer = invData.user;
              }
            }
          }
        }
      }

      // 3) Fallback receipt generated from verified checkout payload (e.g. preview / guest)
      if (!tx) {
        tx = {
          id: payload.transactionId || payload.paymentId || payload.orderId || `rcpt_${Date.now()}`,
          action: "upgrade",
          planType: payload.planId,
          linksAllocated: payload.linksLimit ?? 0,
          createdAt: payload.ts || Date.now(),
          paymentId: payload.paymentId,
          orderId: payload.orderId,
          source: payload.source || "razorpay",
          amount: Math.round((payload.amountINR ?? 0) * 100),
          currency: "INR",
          recipientEmail: user?.email || undefined,
        };
      }

      downloadInvoicePdf(tx, buyer);
      toast.success("Receipt PDF downloaded");
    } catch {
      toast.error("Could not generate receipt right now.");
    } finally {
      setDownloadingPdf(false);
    }
  }, [payload, downloadingPdf, user, getIdToken]);

  React.useEffect(() => {
    try {
      const raw = localStorage.getItem(POST_PURCHASE_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as PostPurchasePayload;
        localStorage.removeItem(POST_PURCHASE_STORAGE_KEY);
        if (parsed?.planLabel && (!parsed.ts || Date.now() - parsed.ts <= 10 * 60 * 1000)) {
          queueMicrotask(() => openWith(parsed));
        }
      }
    } catch {
      try {
        localStorage.removeItem(POST_PURCHASE_STORAGE_KEY);
      } catch {
        // Ignore storage errors
      }
    }

    const onPurchased = (event: Event) => {
      const detail = (event as CustomEvent<PostPurchasePayload>)?.detail;
      if (!detail?.planLabel) return;
      try {
        localStorage.removeItem(POST_PURCHASE_STORAGE_KEY);
      } catch {
        // Ignore storage errors
      }
      openWith(detail);
    };

    window.addEventListener("xurl:plan-purchased", onPurchased);
    return () => {
      window.removeEventListener("xurl:plan-purchased", onPurchased);
      confettiCleanupRef.current?.();
      confettiCleanupRef.current = null;
    };
  }, [openWith]);

  React.useEffect(() => {
    if (!payload) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") handleClose();
    };
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [payload, handleClose]);

  const quickSteps = React.useMemo(() => {
    const hasApi = (payload?.apiQuota ?? 0) > 0;
    return [
      {
        href: "/app",
        icon: Link2,
        title: "Create a branded short link",
        desc: "Custom alias & instant PNG QR code.",
      },
      hasApi
        ? {
            href: "/dashboard/api",
            icon: Code2,
            title: "Generate your REST API key",
            desc: "Connect scripts & webhooks to API v1.",
          }
        : {
            href: "/dashboard",
            icon: Sparkles,
            title: "Manage your link workspace",
            desc: "Search, sort, copy, and export links.",
          },
      {
        href: "/analytics",
        icon: BarChart3,
        title: "Track real-time analytics",
        desc: "Click timelines, referrers & devices.",
      },
    ];
  }, [payload?.apiQuota]);

  return (
    <AnimatePresence>
      {payload ? (
        <motion.div
          key="post-purchase-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={handleClose}
          className="fixed inset-0 z-[70] flex items-center justify-center bg-black/55 backdrop-blur-sm p-3 sm:p-5"
          role="presentation"
        >
          <motion.div
            key="post-purchase-dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="post-purchase-title"
            onClick={(e) => e.stopPropagation()}
            initial={
              prefersReducedMotion
                ? { opacity: 0 }
                : { opacity: 0, y: 16, scale: 0.96 }
            }
            animate={
              prefersReducedMotion
                ? { opacity: 1 }
                : { opacity: 1, y: 0, scale: 1 }
            }
            exit={
              prefersReducedMotion
                ? { opacity: 0 }
                : { opacity: 0, y: 10, scale: 0.97 }
            }
            transition={
              prefersReducedMotion
                ? { duration: 0.14 }
                : { type: "spring", stiffness: 330, damping: 28 }
            }
            className="relative w-full max-w-[420px] md:max-w-[820px] max-h-[92svh] overflow-y-auto md:overflow-hidden rounded-3xl border border-[var(--ovs-accent)]/35 bg-[var(--ovs-card)] shadow-[0_32px_90px_-28px_rgba(6,12,8,0.68)] grid grid-cols-1 md:grid-cols-[1.02fr_1.18fr]"
          >
            {/* Mobile close button (top-right inside forest header) */}
            <button
              type="button"
              onClick={handleClose}
              aria-label="Close onboarding dialog"
              className="md:hidden z-20 absolute top-3.5 right-3.5 flex h-8 w-8 items-center justify-center rounded-full border border-white/15 bg-white/8 text-[#edf1e6]/85 hover:text-white hover:bg-white/15 transition-colors cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>

            {/* Left panel — Forest celebration summary & Server Receipt Download */}
            <div className="relative overflow-hidden bg-[var(--ovs-forest)] text-[#edf1e6] p-4 sm:p-5 md:p-7 flex flex-col justify-between gap-4">
              {!prefersReducedMotion ? <BorderBeam durationSec={10} /> : null}

              <div className="relative z-10 space-y-2.5 md:space-y-3 pr-9 md:pr-0">
                <div className="inline-flex items-center gap-1.5 rounded-full bg-[var(--ovs-soft)] px-2.5 py-0.5 text-[10.5px] sm:text-[11px] font-semibold text-[#10150d]">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  <span>
                    {payload.source === "promo"
                      ? "Promo Unlocked"
                      : payload.source === "grant"
                        ? "Plan Granted"
                        : "Payment Verified"}
                  </span>
                </div>

                <div>
                  <h2
                    id="post-purchase-title"
                    className="text-xl sm:text-2xl md:text-[26px] font-semibold tracking-tight leading-tight text-white"
                  >
                    Welcome to XURL {payload.planLabel}
                  </h2>
                  <p className="mt-1 text-[12.5px] sm:text-[13px] text-[#c7d1be] leading-snug">
                    Your upgraded limits are live immediately — no auto-renewal.
                  </p>
                </div>

                {/* Unlocked quota strip */}
                <div className="grid grid-cols-3 gap-2 pt-1">
                  <div className="rounded-xl border border-white/12 bg-white/6 px-2.5 py-2 min-w-0">
                    <p className="text-[9.5px] sm:text-[10px] font-medium text-[#a5b09d] truncate">
                      Links
                    </p>
                    <p className="mt-0.5 text-[13px] sm:text-sm font-semibold font-mono text-[var(--ovs-soft)] tabular-nums truncate">
                      {payload.linksLimit && payload.linksLimit > 0
                        ? payload.linksLimit.toLocaleString("en-IN")
                        : "Upgraded"}
                    </p>
                  </div>
                  <div className="rounded-xl border border-white/12 bg-white/6 px-2.5 py-2 min-w-0">
                    <p className="text-[9.5px] sm:text-[10px] font-medium text-[#a5b09d] truncate">
                      Analytics
                    </p>
                    <p className="mt-0.5 text-[13px] sm:text-sm font-semibold font-mono text-white tabular-nums truncate">
                      {payload.analyticsRetentionDays
                        ? `${payload.analyticsRetentionDays}d`
                        : "Live"}
                    </p>
                  </div>
                  <div className="rounded-xl border border-white/12 bg-white/6 px-2.5 py-2 min-w-0">
                    <p className="text-[9.5px] sm:text-[10px] font-medium text-[#a5b09d] truncate">
                      API Quota
                    </p>
                    <p className="mt-0.5 text-[13px] sm:text-sm font-semibold font-mono text-white tabular-nums truncate">
                      {payload.apiQuota && payload.apiQuota > 0
                        ? payload.apiQuota.toLocaleString("en-IN")
                        : "Included"}
                    </p>
                  </div>
                </div>
              </div>

              {/* Reference + Server Receipt Download */}
              <div className="relative z-10 space-y-2.5 pt-2 border-t border-white/10">
                {payload.paymentId || payload.orderId ? (
                  <div className="flex items-center justify-between gap-2 text-[11px] font-mono text-[#c7d1be]">
                    <span className="truncate">
                      Ref: {payload.paymentId || payload.orderId}
                    </span>
                    {typeof payload.amountINR === "number" && payload.amountINR > 0 ? (
                      <span className="shrink-0 font-semibold text-white tabular-nums">
                        ₹{payload.amountINR.toLocaleString("en-IN")}
                      </span>
                    ) : null}
                  </div>
                ) : null}

                <button
                  type="button"
                  onClick={() => void handleDownloadReceipt()}
                  disabled={downloadingPdf}
                  className="w-full min-h-[40px] rounded-full border border-white/20 bg-white/10 hover:bg-white/16 text-[#edf1e6] text-xs font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-60"
                >
                  {downloadingPdf ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Download className="h-3.5 w-3.5 text-[var(--ovs-soft)]" />
                  )}
                  <span>
                    {downloadingPdf ? "Preparing PDF…" : "Download receipt (PDF)"}
                  </span>
                </button>
              </div>
            </div>

            {/* Right panel — Compact 3 quick steps & CTAs */}
            <div className="p-4 sm:p-5 md:p-7 flex flex-col justify-between gap-4">
              <div className="space-y-2.5 md:space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-semibold text-[var(--ovs-ink2)]">
                    Get started in 3 quick steps
                  </p>
                  <button
                    type="button"
                    onClick={handleClose}
                    aria-label="Close onboarding dialog"
                    className="hidden md:inline-flex h-8 w-8 items-center justify-center rounded-full border border-[var(--ovs-line)] text-[var(--ovs-ink2)] hover:text-[var(--ovs-ink)] hover:bg-[var(--ovs-ink)]/5 transition-colors cursor-pointer"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>

                <div className="grid gap-2">
                  {quickSteps.map((step, idx) => {
                    const Icon = step.icon;
                    return (
                      <Link
                        key={step.href}
                        href={step.href}
                        onClick={handleClose}
                        className="group flex items-center gap-3 rounded-2xl border border-[var(--ovs-line)] bg-[var(--ovs-paper)]/70 px-3 py-2.5 md:p-3 hover:border-[var(--ovs-accent)]/40 hover:bg-[var(--ovs-accent)]/[0.06] transition-colors"
                      >
                        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[var(--ovs-accent)]/25 bg-[var(--ovs-accent)]/10 text-[var(--ovs-accent)]">
                          <Icon className="h-4 w-4" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="text-[13px] font-semibold text-[var(--ovs-ink)] leading-snug truncate">
                            <span className="mr-1 font-mono text-[11px] text-[var(--ovs-accent)]">
                              {idx + 1}.
                            </span>
                            {step.title}
                          </p>
                          <p className="text-[11.5px] text-[var(--ovs-ink2)] leading-snug truncate">
                            {step.desc}
                          </p>
                        </div>
                        <ArrowRight className="h-4 w-4 shrink-0 text-[var(--ovs-ink2)] group-hover:text-[var(--ovs-accent)] group-hover:translate-x-0.5 transition-all" />
                      </Link>
                    );
                  })}
                </div>
              </div>

              {/* Single-row responsive CTA footer */}
              <div className="grid grid-cols-2 gap-2.5 pt-2 border-t border-[var(--ovs-line)]">
                <Link
                  href="/dashboard/purchase-history"
                  onClick={handleClose}
                  className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-full border border-[var(--ovs-line)] bg-[var(--ovs-card)] px-3 text-xs font-semibold text-[var(--ovs-ink)] hover:bg-[var(--ovs-ink)]/5 transition-colors whitespace-nowrap"
                >
                  <Receipt className="h-3.5 w-3.5 shrink-0" />
                  <span>View billing</span>
                </Link>

                <Link
                  href="/app"
                  onClick={handleClose}
                  className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-full bg-[var(--ovs-ink)] px-3 text-xs font-semibold text-[var(--ovs-paper)] hover:opacity-90 transition-opacity whitespace-nowrap"
                >
                  <span>Start shortening</span>
                  <ArrowRight className="h-3.5 w-3.5 shrink-0" />
                </Link>
              </div>
            </div>
          </motion.div>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}
