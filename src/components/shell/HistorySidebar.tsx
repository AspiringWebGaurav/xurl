"use client";

import * as React from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  Check,
  Copy,
  ExternalLink,
  History,
  Link2,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { BrandLoader } from "@/components/ui/BrandLoader";
import { useAuth } from "@/components/providers/AuthProvider";
import { fetchWithTimeout } from "@/lib/utils/fetchWithTimeout";

interface HistoryLink {
  id: string;
  slug: string;
  originalUrl: string;
  clicks?: number;
  createdAt?: number;
}

export function HistorySidebar() {
  const { user, getIdToken } = useAuth();
  const prefersReducedMotion = useReducedMotion();
  const [open, setOpen] = React.useState(false);
  const mounted = React.useSyncExternalStore(
    () => () => {},
    () => true,
    () => false
  );
  const [links, setLinks] = React.useState<HistoryLink[]>([]);
  const [loading, setLoading] = React.useState(false);
  const [copiedId, setCopiedId] = React.useState<string | null>(null);

  const loadLinks = React.useCallback(async () => {
    setLoading(true);
    try {
      if (user) {
        const token = await getIdToken();
        if (!token) return;
        const res = await fetchWithTimeout("/api/links", {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (!res.ok) return;
        const data = (await res.json()) as { links?: HistoryLink[] };
        if (Array.isArray(data?.links)) {
          setLinks(data.links.slice(0, 25));
        }
      } else if (typeof window !== "undefined") {
        const raw = localStorage.getItem("xurl_guest_links");
        if (raw) {
          const parsed = JSON.parse(raw) as HistoryLink[];
          if (Array.isArray(parsed)) setLinks(parsed.slice(0, 15));
        }
      }
    } catch {
      // Non-fatal
    } finally {
      setLoading(false);
    }
  }, [user, getIdToken]);

  React.useEffect(() => {
    if (!open) return;
    const id = window.setTimeout(() => {
      void loadLinks();
    }, 0);
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.clearTimeout(id);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [open, loadLinks]);

  const handleCopy = (slug: string, id: string) => {
    const shortUrl = `${window.location.origin}/${slug}`;
    navigator.clipboard.writeText(shortUrl);
    setCopiedId(id);
    toast.success("Short link copied");
    window.setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 1600);
  };

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label="Open link history"
        title="Link history"
        className="w-9 h-9 rounded-full inline-flex items-center justify-center border border-[var(--ovs-line)] text-[var(--ovs-ink)] hover:bg-[var(--ovs-ink)]/5 transition-colors cursor-pointer shrink-0"
      >
        <History className="w-4 h-4" aria-hidden="true" />
      </button>

      {mounted
        ? createPortal(
            <AnimatePresence>
              {open ? (
                <>
                  <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    onClick={() => setOpen(false)}
                    className="fixed inset-0 z-[90] bg-black/40 backdrop-blur-xs"
                  />
                  <motion.aside
                    role="dialog"
                    aria-modal="true"
                    aria-label="Recent link history"
                    initial={prefersReducedMotion ? false : { x: "100%" }}
                    animate={{ x: 0 }}
                    exit={prefersReducedMotion ? undefined : { x: "100%" }}
                    transition={{ type: "spring", damping: 30, stiffness: 280 }}
                    className="fixed right-0 top-0 bottom-0 z-[95] w-[340px] max-w-[92vw] bg-[var(--ovs-card)] border-l border-[var(--ovs-line)] shadow-2xl flex flex-col pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)]"
                  >
              <div className="px-5 py-4 border-b border-[var(--ovs-line)] flex items-center justify-between gap-3 shrink-0">
                <div className="flex items-center gap-2">
                  <History className="w-4 h-4 text-[var(--ovs-accent)]" aria-hidden="true" />
                  <h2 className="text-[15px] font-semibold text-[var(--ovs-ink)]">Link History</h2>
                </div>
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  aria-label="Close link history"
                  className="w-9 h-9 rounded-full border border-[var(--ovs-line)] inline-flex items-center justify-center hover:bg-[var(--ovs-ink)]/5 cursor-pointer"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto overscroll-contain p-4 space-y-2.5">
                {loading ? (
                  <div className="py-12 flex flex-col items-center gap-2 text-xs text-[var(--ovs-ink2)]">
                    <BrandLoader size="sm" decorative className="text-[var(--ovs-accent)]" />
                    <span>Loading links…</span>
                  </div>
                ) : links.length === 0 ? (
                  <div className="py-12 text-center space-y-2">
                    <Link2 className="w-7 h-7 mx-auto text-[var(--ovs-ink2)] opacity-50" aria-hidden="true" />
                    <p className="text-[13px] font-medium text-[var(--ovs-ink)]">No links yet</p>
                    <p className="text-[12px] text-[var(--ovs-ink2)]">
                      Shorten your first URL to see it appear here.
                    </p>
                  </div>
                ) : (
                  links.map((item) => (
                    <div
                      key={item.id || item.slug}
                      className="rounded-2xl border border-[var(--ovs-line)] bg-[var(--ovs-paper)]/65 p-3 space-y-1.5 hover:border-[var(--ovs-accent)]/35 transition-colors"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-[12.5px] font-semibold text-[var(--ovs-accent)] truncate">
                          /{item.slug}
                        </span>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => handleCopy(item.slug, item.id || item.slug)}
                            aria-label={`Copy /${item.slug}`}
                            className="w-9 h-9 sm:w-8 sm:h-8 rounded-full border border-[var(--ovs-line)] inline-flex items-center justify-center hover:bg-[var(--ovs-ink)]/6 cursor-pointer"
                          >
                            {copiedId === (item.id || item.slug) ? (
                              <Check className="w-3.5 h-3.5 text-[var(--ovs-accent)]" aria-hidden="true" />
                            ) : (
                              <Copy className="w-3.5 h-3.5 text-[var(--ovs-ink2)]" aria-hidden="true" />
                            )}
                          </button>
                          <a
                            href={`/${item.slug}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            aria-label={`Open /${item.slug}`}
                            className="w-9 h-9 sm:w-8 sm:h-8 rounded-full border border-[var(--ovs-line)] inline-flex items-center justify-center hover:bg-[var(--ovs-ink)]/6"
                          >
                            <ExternalLink className="w-3.5 h-3.5 text-[var(--ovs-ink2)]" aria-hidden="true" />
                          </a>
                        </div>
                      </div>
                      <p className="text-[11.5px] text-[var(--ovs-ink2)] truncate">
                        {item.originalUrl}
                      </p>
                      <div className="flex items-center justify-between text-[10.5px] text-[var(--ovs-ink2)] opacity-80">
                        <span>{item.clicks ?? 0} clicks</span>
                        <span>
                          {item.createdAt ? new Date(item.createdAt).toLocaleDateString() : "Recent"}
                        </span>
                      </div>
                    </div>
                  ))
                )}
              </div>

              <div className="p-4 border-t border-[var(--ovs-line)] shrink-0">
                <Link
                  href="/dashboard"
                  onClick={() => setOpen(false)}
                  className="w-full h-10 rounded-full bg-[var(--ovs-ink)] text-[var(--ovs-paper)] text-[13px] font-semibold inline-flex items-center justify-center hover:opacity-90 transition-opacity"
                >
                  Open full dashboard
                </Link>
              </div>
                  </motion.aside>
                </>
              ) : null}
            </AnimatePresence>,
            document.body
          )
        : null}
    </>
  );
}
