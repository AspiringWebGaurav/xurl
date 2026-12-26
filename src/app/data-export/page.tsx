"use client";

import * as React from "react";
import Link from "next/link";
import { motion, useReducedMotion } from "framer-motion";
import {
  AlertTriangle,
  Archive,
  ArrowLeft,
  CheckCircle2,
  Download,
  ShieldCheck,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import { AppShell } from "@/components/shell/AppShell";
import { BrandMark } from "@/components/ui/BrandMark";
import { BrandLoader, BrandLoaderCard } from "@/components/ui/BrandLoader";
import { useAuth } from "@/components/providers/AuthProvider";
import { fetchWithTimeout } from "@/lib/utils/fetchWithTimeout";

interface DeletionRequest {
  id: string;
  status?: string;
  reason?: string;
  requestedAt?: number;
}

const ARCHIVE_ITEMS = [
  "Short links & click totals",
  "High-res QR PNGs",
  "Profile & billing history",
  "3 exports / hour",
];

export default function DataExportPage() {
  const { user, loading: authLoading, getIdToken } = useAuth();
  const prefersReducedMotion = useReducedMotion();
  const [exporting, setExporting] = React.useState(false);
  const [loadingReq, setLoadingReq] = React.useState(true);
  const [deletionReq, setDeletionReq] = React.useState<DeletionRequest | null>(null);
  const [reason, setReason] = React.useState("");
  const [submittingDelete, setSubmittingDelete] = React.useState(false);
  const [confirmOpen, setConfirmOpen] = React.useState(false);

  React.useEffect(() => {
    if (authLoading) return;
    let active = true;
    (async () => {
      if (!user) {
        if (active) setLoadingReq(false);
        return;
      }
      try {
        const token = await getIdToken();
        if (!token) return;
        const res = await fetchWithTimeout("/api/user/data-deletion-request", {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (active && res.ok) {
          const data = (await res.json()) as { request?: DeletionRequest | null };
          setDeletionReq(data.request ?? null);
        }
      } catch {
        // Non-fatal
      } finally {
        if (active) setLoadingReq(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [authLoading, user, getIdToken]);

  const handleExport = async () => {
    const token = await getIdToken();
    if (!token) {
      toast.error("Please sign in again to export your data.");
      return;
    }
    setExporting(true);
    try {
      const res = await fetchWithTimeout("/api/user/data-export", {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) {
        const json = await res.json().catch(() => ({}));
        toast.error(json?.message || "Export failed. Please try again shortly.");
        return;
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      const disposition = res.headers.get("content-disposition") || "";
      const match = disposition.match(/filename="?([^"]+)"?/i);
      a.download = match?.[1] || `xurl-data-export-${new Date().toISOString().slice(0, 10)}.zip`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      toast.success("Data archive downloaded!");
    } catch {
      toast.error("Network error while exporting data.");
    } finally {
      setExporting(false);
    }
  };

  const handleDeletionRequest = async () => {
    const token = await getIdToken();
    if (!token) return;
    setSubmittingDelete(true);
    try {
      const res = await fetchWithTimeout("/api/user/data-deletion-request", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          reason: reason.trim() || "User requested account and data deletion",
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast.error(json?.message || "Could not submit deletion request.");
        return;
      }
      setDeletionReq({
        id: json.requestId || "pending",
        status: "pending",
        reason: reason.trim() || "User requested account and data deletion",
        requestedAt: Date.now(),
      });
      setConfirmOpen(false);
      setReason("");
      toast.success("Deletion request submitted for review.");
    } catch {
      toast.error("Network error submitting deletion request.");
    } finally {
      setSubmittingDelete(false);
    }
  };

  return (
    <AppShell fitViewport maxWidth="max-w-6xl">
      <div className="relative flex-1 w-full min-h-0 flex flex-col justify-center overflow-hidden">
        {/* Subtle masked dot-matrix horizon matching 404 & Analytics */}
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

        {/* Large botanical watermark matching 404 & Analytics */}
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
            transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
            className="relative z-10 w-full max-w-xl mx-auto text-center space-y-4 sm:space-y-5 py-6"
          >
            <div className="inline-flex items-center gap-2 text-[12.5px] font-medium text-[var(--ovs-ink2)]">
              <span className="inline-block w-2 h-2 rounded-full bg-[var(--ovs-accent)]" aria-hidden="true" />
              <span>GDPR · CCPA · DPDP compliant</span>
            </div>
            <h1 className="text-[32px] sm:text-[46px] font-semibold tracking-[-0.036em] leading-[1.08] pb-[0.1em] -mb-[0.1em] text-[var(--ovs-ink)]">
              Sign in to export your data
            </h1>
            <p className="text-[14px] sm:text-[15.5px] text-[var(--ovs-ink2)] max-w-md mx-auto leading-relaxed">
              Download your complete account archive (links, QR PNGs, billing history) or manage deletion requests securely.
            </p>
            <div className="pt-1">
              <Link
                href="/login?next=/data-export"
                className="inline-flex h-11 sm:h-12 px-7 items-center gap-2 rounded-full bg-[var(--ovs-ink)] text-[var(--ovs-paper)] text-[14px] font-semibold hover:opacity-90 transition-opacity"
              >
                <Archive className="w-4 h-4" aria-hidden="true" />
                <span>Sign in with Google</span>
              </Link>
            </div>
          </motion.section>
        ) : loadingReq ? (
          <div className="relative z-10">
            <BrandLoaderCard label="Checking data status…" />
          </div>
        ) : (
          /* Open full-bleed asymmetric webpage layout — ZERO card boxes */
          <motion.div
            initial={prefersReducedMotion ? false : { opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.42, ease: [0.22, 1, 0.36, 1] }}
            className="relative z-10 w-full grid grid-cols-1 lg:grid-cols-12 lg:items-center gap-5 sm:gap-8 lg:gap-12 py-1 sm:py-4"
          >
            {/* LEFT — Primary Export Section (open on canvas) */}
            <section className="lg:col-span-7 space-y-3 sm:space-y-5 text-left">
              <div className="inline-flex items-center gap-2 text-[11.5px] sm:text-[13px] font-medium">
                <span
                  className="inline-block w-1.5 h-1.5 sm:w-2 sm:h-2 rounded-full bg-[var(--ovs-accent)]"
                  aria-hidden="true"
                />
                <span className="text-[var(--ovs-ink2)]">
                  GDPR · CCPA · DPDP compliant
                </span>
              </div>

              <div className="space-y-1.5 sm:space-y-2.5">
                <h1
                  className="text-[clamp(28px,7.5vw,38px)] sm:text-[46px] lg:text-[54px] font-semibold tracking-[-0.038em] leading-[1.08] pb-[0.14em] -mb-[0.14em]"
                  style={{
                    background:
                      "linear-gradient(180deg, var(--ovs-ink) 0%, var(--ovs-ink) 58%, color-mix(in srgb, var(--ovs-accent) 78%, var(--ovs-ink)) 100%)",
                    WebkitBackgroundClip: "text",
                    backgroundClip: "text",
                    color: "transparent",
                  }}
                >
                  Download my data
                </h1>
                <p className="text-[12.5px] sm:text-[15px] lg:text-[16px] leading-snug sm:leading-relaxed text-[var(--ovs-ink2)] max-w-[46ch]">
                  Export a portable ZIP archive of your profile, short links (CSV & JSON), high-res QR codes, and official billing receipts.
                </p>
              </div>

              {/* Open hairline archive contents grid (zero box borders) */}
              <ul className="grid grid-cols-2 gap-x-4 gap-y-2 py-2.5 sm:py-4 border-y border-[var(--ovs-line)] text-[11.5px] sm:text-[13.5px] text-[var(--ovs-ink)] max-w-[520px]">
                {ARCHIVE_ITEMS.map((item) => (
                  <li key={item} className="flex items-center gap-1.5 sm:gap-2 min-w-0">
                    <ShieldCheck
                      className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[var(--ovs-accent)] shrink-0"
                      aria-hidden="true"
                    />
                    <span className="truncate">{item}</span>
                  </li>
                ))}
              </ul>

              {/* Actions */}
              <div className="flex flex-wrap items-center gap-2.5 sm:gap-3 pt-0.5">
                <button
                  type="button"
                  onClick={() => void handleExport()}
                  disabled={exporting}
                  className="h-10 sm:h-12 px-5 sm:px-7 rounded-full bg-[var(--ovs-ink)] text-[var(--ovs-paper)] text-[12.5px] sm:text-[14px] font-semibold inline-flex items-center justify-center gap-2 hover:opacity-90 transition-opacity cursor-pointer disabled:opacity-60 whitespace-nowrap"
                >
                  {exporting ? (
                    <>
                      <BrandLoader size="xs" decorative />
                      <span>Preparing archive…</span>
                    </>
                  ) : (
                    <>
                      <Download className="w-3.5 h-3.5 sm:w-4 sm:h-4" aria-hidden="true" />
                      <span>Download ZIP Archive</span>
                    </>
                  )}
                </button>

                <Link
                  href="/profile"
                  className="h-10 sm:h-12 px-4 sm:px-6 rounded-full border border-[var(--ovs-line)] text-[var(--ovs-ink)] text-[12.5px] sm:text-[14px] font-medium inline-flex items-center justify-center gap-1.5 hover:bg-[var(--ovs-ink)]/5 transition-colors whitespace-nowrap"
                >
                  <ArrowLeft className="w-3.5 h-3.5 sm:w-4 sm:h-4 opacity-75" aria-hidden="true" />
                  <span>Back to Profile</span>
                </Link>
              </div>
            </section>

            {/* RIGHT — Secondary Deletion Request Section (open, separated only by hairline) */}
            <section className="lg:col-span-5 pt-4 lg:pt-0 border-t lg:border-t-0 lg:border-l border-[var(--ovs-line)] lg:pl-10 space-y-2.5 sm:space-y-4">
              <div className="flex items-center gap-2 text-red-600 dark:text-red-400">
                <Trash2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                <h2 className="text-[15px] sm:text-[18px] font-semibold tracking-tight text-[var(--ovs-ink)]">
                  Request data deletion
                </h2>
              </div>

              <p className="text-[12px] sm:text-[13.5px] leading-snug sm:leading-relaxed text-[var(--ovs-ink2)] max-w-[38ch]">
                Queue your account (<span className="font-mono text-[var(--ovs-ink)]">{user?.email}</span>) for administrator review and permanent removal.
              </p>

              {deletionReq ? (
                <div className="py-3 border-y border-[var(--ovs-line)] space-y-1 text-[12px] sm:text-[13px]">
                  <div className="flex items-center gap-1.5 font-semibold text-[var(--ovs-ink)]">
                    <CheckCircle2 className="w-4 h-4 text-[var(--ovs-accent)]" aria-hidden="true" />
                    <span className="capitalize">Status: {deletionReq.status || "pending"}</span>
                  </div>
                  {deletionReq.reason ? (
                    <p className="text-[var(--ovs-ink2)]">{deletionReq.reason}</p>
                  ) : null}
                  {deletionReq.requestedAt ? (
                    <p className="text-[11px] text-[var(--ovs-ink2)] opacity-80">
                      Submitted {new Date(deletionReq.requestedAt).toLocaleString()}
                    </p>
                  ) : null}
                </div>
              ) : (
                <div className="space-y-2.5 sm:space-y-3">
                  <div className="space-y-1">
                    <label
                      htmlFor="deletion-reason"
                      className="block text-[11.5px] sm:text-[12px] font-medium text-[var(--ovs-ink2)]"
                    >
                      Reason (optional)
                    </label>
                    <input
                      id="deletion-reason"
                      type="text"
                      value={reason}
                      onChange={(e) => setReason(e.target.value)}
                      placeholder="Why are you requesting deletion?"
                      className="w-full h-9 sm:h-10 bg-transparent border-0 border-b border-[var(--ovs-line)] focus:border-red-500 outline-none text-[12.5px] sm:text-[13.5px] text-[var(--ovs-ink)] placeholder:text-[var(--ovs-ink2)]/70 transition-colors"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => setConfirmOpen(true)}
                    className="h-9 sm:h-11 px-5 rounded-full border border-red-500/40 text-red-600 dark:text-red-400 hover:bg-red-500/10 text-[12px] sm:text-[13.5px] font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap"
                  >
                    <AlertTriangle className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Submit Deletion Request</span>
                  </button>
                </div>
              )}
            </section>
          </motion.div>
        )}
      </div>

      {/* Confirmation Modal */}
      {confirmOpen ? (
        <div
          className="fixed inset-0 z-[90] flex items-center justify-center bg-black/55 backdrop-blur-xs p-4"
          onClick={() => setConfirmOpen(false)}
          role="presentation"
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Confirm data deletion request"
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-3xl border border-[var(--ovs-line)] bg-[var(--ovs-card)] p-6 shadow-2xl space-y-4"
          >
            <h3 className="text-lg font-semibold text-[var(--ovs-ink)]">
              Confirm deletion request
            </h3>
            <p className="text-xs sm:text-sm text-[var(--ovs-ink2)] leading-relaxed">
              This will queue your account (<span className="font-mono text-[var(--ovs-ink)]">{user?.email}</span>) for administrator review and permanent data removal. Download your ZIP archive first if needed.
            </p>
            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setConfirmOpen(false)}
                className="h-9 px-4 rounded-full border border-[var(--ovs-line)] text-xs font-medium cursor-pointer hover:bg-[var(--ovs-ink)]/5"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void handleDeletionRequest()}
                disabled={submittingDelete}
                className="h-9 px-4 rounded-full bg-red-600 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
              >
                {submittingDelete ? <BrandLoader size="xs" decorative /> : null}
                <span>Confirm Request</span>
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </AppShell>
  );
}
