"use client";

import * as React from "react";
import { X } from "lucide-react";
import { AnimatePresence, motion } from "framer-motion";
import type { ActivityEvent } from "@/lib/admin/activity-events";
import { formatDateTime } from "@/components/admin/admin-utils";

const SEVERITY_BADGE: Record<string, string> = {
  INFO: "border-[var(--ovs-line)] bg-[var(--ovs-paper)] text-[var(--ovs-ink2)]",
  ADMIN: "border-[var(--ovs-accent)]/30 bg-[var(--ovs-accent)]/10 text-[var(--ovs-accent)]",
  BILLING: "border-emerald-500/30 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400",
  SECURITY: "border-amber-500/30 bg-amber-500/10 text-amber-600 dark:text-amber-400",
};

function formatMetaValue(value: unknown): string {
  if (value === null || value === undefined) return "—";
  if (typeof value === "string") return value;
  if (typeof value === "number" || typeof value === "boolean") return String(value);
  if (Array.isArray(value)) return value.map(formatMetaValue).join(", ");
  try {
    return JSON.stringify(value);
  } catch {
    return String(value);
  }
}

export function ActivityModal({
  open,
  title,
  subtitle,
  items,
  loading = false,
  onClose,
}: {
  open: boolean;
  title: string;
  subtitle?: string;
  items: ActivityEvent[];
  loading?: boolean;
  onClose: () => void;
}) {
  React.useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  React.useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [open]);

  return (
    <AnimatePresence>
      {open ? (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4"
          onClick={onClose}
          role="presentation"
        >
          <motion.div
            initial={{ opacity: 0, y: 12, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.98 }}
            transition={{ type: "spring", damping: 28, stiffness: 320 }}
            role="dialog"
            aria-modal="true"
            aria-label={title}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl rounded-3xl border border-[var(--ovs-line)] bg-[var(--ovs-card)] p-6 shadow-2xl"
          >
            <div className="flex items-start justify-between gap-4 pb-4 border-b border-[var(--ovs-line)]">
              <div>
                {subtitle ? (
                  <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[var(--ovs-ink2)]">
                    {subtitle}
                  </p>
                ) : null}
                <h2 className="mt-1 text-lg font-semibold text-[var(--ovs-ink)]">{title}</h2>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close modal"
                className="w-9 h-9 rounded-full border border-[var(--ovs-line)] inline-flex items-center justify-center text-[var(--ovs-ink2)] hover:text-[var(--ovs-ink)] hover:bg-[var(--ovs-ink)]/5 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="mt-4 max-h-[65vh] overflow-y-auto space-y-2.5 pr-1">
              {loading ? (
                <div className="rounded-2xl border border-[var(--ovs-line)] bg-[var(--ovs-paper)] p-6 text-center text-sm text-[var(--ovs-ink2)]">
                  Loading activity…
                </div>
              ) : items.length === 0 ? (
                <div className="rounded-2xl border border-[var(--ovs-line)] bg-[var(--ovs-paper)] p-6 text-center text-sm text-[var(--ovs-ink2)]">
                  No activity recorded yet.
                </div>
              ) : (
                items.map((item) => {
                  const meta = item.metadata || {};
                  const message = typeof meta.message === "string" ? meta.message : null;
                  const details = Object.entries(meta)
                    .filter(([k, v]) => k !== "message" && v !== undefined && v !== null)
                    .slice(0, 4);
                  const sev = item.severity || "INFO";

                  return (
                    <div
                      key={`${item.id}:${item.timestamp}`}
                      className="rounded-2xl border border-[var(--ovs-line)] bg-[var(--ovs-paper)]/60 px-4 py-3"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="space-y-1.5 min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="inline-flex items-center rounded-full border border-[var(--ovs-line)] bg-[var(--ovs-card)] px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-[var(--ovs-ink)]">
                              {item.type.replace(/_/g, " ")}
                            </span>
                            <span
                              className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider ${
                                SEVERITY_BADGE[sev] || SEVERITY_BADGE.INFO
                              }`}
                            >
                              {sev}
                            </span>
                            <span className="text-[10px] font-mono text-[var(--ovs-ink2)]">
                              {item.sourceCollection}
                            </span>
                          </div>
                          {message ? (
                            <p className="text-sm font-medium text-[var(--ovs-ink)] leading-snug">
                              {message}
                            </p>
                          ) : null}
                          {item.actor ? (
                            <p className="text-xs text-[var(--ovs-ink2)]">Actor: {item.actor}</p>
                          ) : null}
                          {details.length > 0 ? (
                            <div className="flex flex-wrap gap-x-4 gap-y-1 pt-1 text-[11px] text-[var(--ovs-ink2)]">
                              {details.map(([k, v]) => (
                                <span key={k} className="truncate max-w-full">
                                  <strong className="font-semibold uppercase tracking-wide text-[10px] opacity-75">
                                    {k}:
                                  </strong>{" "}
                                  {formatMetaValue(v)}
                                </span>
                              ))}
                            </div>
                          ) : null}
                        </div>
                        <span className="text-[11px] font-mono text-[var(--ovs-ink2)] shrink-0">
                          {formatDateTime(item.timestamp)}
                        </span>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </motion.div>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}
