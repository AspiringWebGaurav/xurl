"use client";

import * as React from "react";
import Link from "next/link";
import { motion, useReducedMotion } from "framer-motion";
import {
  ArrowRight,
  Check,
  Code2,
  Copy,
  Download,
  ExternalLink,
  Link2,
  Plus,
  QrCode,
  Receipt,
  Search,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import { AppShell } from "@/components/shell/AppShell";
import { BrandMark } from "@/components/ui/BrandMark";
import { BrandLoaderCard } from "@/components/ui/BrandLoader";
import { useAuth } from "@/components/providers/AuthProvider";
import { QrModal } from "@/components/shortener/QrModal";
import { fetchWithTimeout } from "@/lib/utils/fetchWithTimeout";

interface LinkRow {
  slug: string;
  originalUrl: string;
  title?: string;
  totalClicks?: number;
  createdAt?: number;
  expiresAt?: number | null;
  isActive?: boolean;
}

export default function DashboardPage() {
  const { user, loading: authLoading, getIdToken } = useAuth();
  const prefersReducedMotion = useReducedMotion();
  const [links, setLinks] = React.useState<LinkRow[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [query, setQuery] = React.useState("");
  const [sortBy, setSortBy] = React.useState<"newest" | "clicks">("newest");
  const [copiedSlug, setCopiedSlug] = React.useState<string | null>(null);
  const [qrItem, setQrItem] = React.useState<{ url: string; slug: string } | null>(null);

  const load = React.useCallback(async () => {
    if (!user) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const token = await getIdToken();
      if (!token) return;
      const res = await fetchWithTimeout("/api/links?pageSize=100", {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) return;
      const data = await res.json();
      setLinks(Array.isArray(data.links) ? data.links : []);
    } catch {
      toast.error("Failed to load links");
    } finally {
      setLoading(false);
    }
  }, [user, getIdToken]);

  React.useEffect(() => {
    if (!authLoading) {
      queueMicrotask(() => {
        void load();
      });
    }
  }, [authLoading, load]);

  const filtered = React.useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = links.filter((l) => {
      if (!q) return true;
      return (
        l.slug.toLowerCase().includes(q) ||
        l.originalUrl.toLowerCase().includes(q) ||
        (l.title || "").toLowerCase().includes(q)
      );
    });
    return [...list].sort((a, b) =>
      sortBy === "clicks"
        ? (b.totalClicks || 0) - (a.totalClicks || 0)
        : (b.createdAt || 0) - (a.createdAt || 0)
    );
  }, [links, query, sortBy]);

  const totalClicks = React.useMemo(
    () => links.reduce((sum, l) => sum + (l.totalClicks || 0), 0),
    [links]
  );

  const handleDelete = async (slug: string) => {
    const token = await getIdToken();
    if (!token) return;
    const res = await fetchWithTimeout("/api/links", {
      method: "DELETE",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify({ slug }),
    });
    if (res.ok) {
      setLinks((prev) => prev.filter((l) => l.slug !== slug));
      toast.success(`Deleted /${slug}`);
    } else {
      toast.error("Could not delete link");
    }
  };

  const handleCopy = async (slug: string) => {
    const url = `${window.location.origin}/${slug}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopiedSlug(slug);
      toast.success("Copied");
      setTimeout(() => setCopiedSlug(null), 1600);
    } catch {
      toast.error("Copy failed");
    }
  };

  const exportCsv = () => {
    const rows = [
      ["slug", "shortUrl", "originalUrl", "title", "totalClicks", "createdAt"],
      ...filtered.map((l) => [
        l.slug,
        `${window.location.origin}/${l.slug}`,
        l.originalUrl,
        l.title || "",
        String(l.totalClicks || 0),
        l.createdAt ? new Date(l.createdAt).toISOString() : "",
      ]),
    ];
    const csv = rows.map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "xurl-links.csv";
    a.click();
    URL.revokeObjectURL(a.href);
  };

  return (
    <AppShell fitViewport maxWidth="max-w-6xl">
      <div className="relative flex-1 w-full min-h-0 flex flex-col justify-center overflow-hidden">
        {/* Masked dot-matrix horizon matching /404, /analytics, /profile & /data-export */}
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
            <Link2 className="w-8 h-8 mx-auto text-[var(--ovs-accent)]" aria-hidden="true" />
            <h1 className="text-[32px] sm:text-[46px] font-semibold tracking-[-0.036em] leading-[1.08] pb-[0.12em] -mb-[0.12em]">
              Sign in to manage your links
            </h1>
            <p className="text-sm text-[var(--ovs-ink2)]">
              Authenticated accounts unlock link history, custom aliases, QR exports, CSV downloads, and analytics.
            </p>
            <Link
              href="/login?next=/dashboard"
              className="inline-flex h-11 px-7 items-center rounded-full bg-[var(--ovs-ink)] text-[var(--ovs-paper)] text-sm font-semibold"
            >
              Sign in with Google
            </Link>
          </motion.section>
        ) : loading ? (
          <div className="relative z-10">
            <BrandLoaderCard label="Loading dashboard…" />
          </div>
        ) : links.length === 0 ? (
          /* Open editorial empty state — zero card boxes */
          <motion.div
            initial={prefersReducedMotion ? false : { opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.42, ease: [0.22, 1, 0.36, 1] }}
            className="relative z-10 w-full grid grid-cols-1 lg:grid-cols-12 lg:items-center gap-6 lg:gap-12 py-2 sm:py-4"
          >
            <section className="lg:col-span-7 space-y-3 sm:space-y-5 text-left">
              <div className="inline-flex items-center gap-2 text-[11.5px] sm:text-[13px] font-medium">
                <span className="inline-block w-1.5 h-1.5 sm:w-2 sm:h-2 rounded-full bg-[var(--ovs-accent)]" aria-hidden="true" />
                <span className="text-[var(--ovs-ink2)]">Link workspace · Ready</span>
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
                  Your link dashboard
                </h1>
                <p className="text-[12.5px] sm:text-[15px] text-[var(--ovs-ink2)] max-w-[46ch] leading-relaxed">
                  No links created yet. Shorten your first URL to track clicks, generate QR codes, and export CSV reports here.
                </p>
              </div>

              <div className="grid grid-cols-3 gap-3 py-2.5 sm:py-4 border-y border-[var(--ovs-line)] max-w-[500px]">
                <div>
                  <p className="text-[10.5px] sm:text-[11.5px] text-[var(--ovs-ink2)]">Total links</p>
                  <p className="text-[18px] sm:text-[24px] font-semibold tabular-nums">0</p>
                </div>
                <div>
                  <p className="text-[10.5px] sm:text-[11.5px] text-[var(--ovs-ink2)]">Total clicks</p>
                  <p className="text-[18px] sm:text-[24px] font-semibold tabular-nums">0</p>
                </div>
                <div>
                  <p className="text-[10.5px] sm:text-[11.5px] text-[var(--ovs-ink2)]">Avg / link</p>
                  <p className="text-[18px] sm:text-[24px] font-semibold tabular-nums">0</p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2.5 sm:gap-3 pt-0.5">
                <Link
                  href="/app"
                  className="h-10 sm:h-12 px-5 sm:px-7 rounded-full bg-[var(--ovs-ink)] text-[var(--ovs-paper)] text-[12.5px] sm:text-[14px] font-semibold inline-flex items-center gap-2 hover:opacity-90"
                >
                  <Plus className="w-4 h-4" aria-hidden="true" />
                  <span>Create First Link</span>
                </Link>
                <Link
                  href="/dashboard/api"
                  className="h-10 sm:h-12 px-4 sm:px-6 rounded-full border border-[var(--ovs-line)] text-[var(--ovs-ink)] text-[12.5px] sm:text-[14px] font-medium inline-flex items-center gap-1.5 hover:bg-[var(--ovs-ink)]/5"
                >
                  <Code2 className="w-3.5 h-3.5 opacity-75" aria-hidden="true" />
                  <span>API Keys</span>
                </Link>
              </div>
            </section>

            <nav
              aria-label="Dashboard shortcuts"
              className="lg:col-span-5 pt-2 lg:pt-0 border-t lg:border-t-0 lg:border-l border-[var(--ovs-line)] lg:pl-10 divide-y divide-[var(--ovs-line)]"
            >
              {[
                { href: "/analytics", label: "Analytics", desc: "Daily rollups & device breakdowns" },
                { href: "/dashboard/purchase-history", label: "Billing & Invoices", desc: "Receipts & upgrade history" },
                { href: "/profile", label: "Profile & Plan", desc: "Quotas, expiry & account tools" },
                { href: "/data-export", label: "Download My Data", desc: "GDPR / CCPA / DPDP export" },
              ].map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  className="group py-3 flex items-center justify-between gap-3 hover:pl-1 transition-all"
                >
                  <div className="min-w-0">
                    <p className="text-[13.5px] sm:text-[14.5px] font-semibold text-[var(--ovs-ink)]">
                      {item.label}
                    </p>
                    <p className="text-[11px] sm:text-[12px] text-[var(--ovs-ink2)]">
                      {item.desc}
                    </p>
                  </div>
                  <ArrowRight className="w-4 h-4 text-[var(--ovs-ink2)] opacity-50 group-hover:translate-x-0.5 group-hover:opacity-100 shrink-0" aria-hidden="true" />
                </Link>
              ))}
            </nav>
          </motion.div>
        ) : (
          /* Open hairline workspace when links exist */
          <motion.div
            initial={prefersReducedMotion ? false : { opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="relative z-10 w-full flex flex-col max-h-full space-y-3 sm:space-y-4 py-1 sm:py-2"
          >
            <div className="flex flex-wrap items-end justify-between gap-3 shrink-0">
              <div className="space-y-0.5">
                <h1 className="text-[26px] sm:text-[36px] font-semibold tracking-[-0.03em] leading-[1.08] pb-[0.1em] -mb-[0.1em]">
                  Dashboard
                </h1>
                <p className="text-[12px] sm:text-[13.5px] text-[var(--ovs-ink2)] tabular-nums">
                  {links.length} links · {totalClicks.toLocaleString()} clicks ·{" "}
                  {Math.round((totalClicks / links.length) * 10) / 10} avg/link
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Link
                  href="/dashboard/api"
                  className="h-9 px-3 rounded-full border border-[var(--ovs-line)] text-xs font-medium inline-flex items-center gap-1.5 hover:bg-[var(--ovs-ink)]/5"
                >
                  <Code2 className="w-3.5 h-3.5" aria-hidden="true" /> API
                </Link>
                <Link
                  href="/dashboard/purchase-history"
                  className="h-9 px-3 rounded-full border border-[var(--ovs-line)] text-xs font-medium inline-flex items-center gap-1.5 hover:bg-[var(--ovs-ink)]/5"
                >
                  <Receipt className="w-3.5 h-3.5" aria-hidden="true" /> Billing
                </Link>
                <Link
                  href="/app"
                  className="h-9 px-4 rounded-full bg-[var(--ovs-ink)] text-[var(--ovs-paper)] text-xs font-semibold inline-flex items-center gap-1.5"
                >
                  <Plus className="w-3.5 h-3.5" aria-hidden="true" /> New Link
                </Link>
              </div>
            </div>

            {/* Minimal underline search & controls */}
            <div className="flex flex-col sm:flex-row gap-2 sm:gap-3 shrink-0 pb-2 border-b border-[var(--ovs-line)]">
              <div className="flex-1 flex items-center gap-2 h-9">
                <Search className="w-4 h-4 text-[var(--ovs-ink2)] shrink-0" aria-hidden="true" />
                <input
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search slug, title, or destination URL…"
                  className="flex-1 min-w-0 bg-transparent outline-none text-base sm:text-sm"
                />
              </div>
              <div className="flex items-center gap-2">
                <select
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as "newest" | "clicks")}
                  className="h-10 sm:h-9 px-3 rounded-full border border-[var(--ovs-line)] bg-transparent text-base sm:text-xs outline-none"
                >
                  <option value="newest">Newest first</option>
                  <option value="clicks">Most clicks</option>
                </select>
                <button
                  type="button"
                  onClick={exportCsv}
                  disabled={filtered.length === 0}
                  className="h-10 sm:h-9 px-3.5 rounded-full border border-[var(--ovs-line)] text-xs font-medium inline-flex items-center gap-1.5 hover:bg-[var(--ovs-ink)]/5 cursor-pointer disabled:opacity-50"
                >
                  <Download className="w-3.5 h-3.5" aria-hidden="true" /> CSV
                </button>
              </div>
            </div>

            {/* Hairline ledger rows */}
            {filtered.length === 0 ? (
              <p className="py-10 text-center text-sm text-[var(--ovs-ink2)]">
                No matching links found.
              </p>
            ) : (
              <div className="flex-1 min-h-0 overflow-y-auto divide-y divide-[var(--ovs-line)] no-scrollbar">
                {filtered.map((item) => {
                  const shortUrl = `${typeof window !== "undefined" ? window.location.origin : "https://xurl.eu.cc"}/${item.slug}`;
                  return (
                    <div
                      key={item.slug}
                      className="py-3 flex flex-col md:flex-row md:items-center justify-between gap-2.5 hover:bg-[var(--ovs-ink)]/3 px-1 transition-colors"
                    >
                      <div className="min-w-0 flex-1 space-y-0.5">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-mono font-semibold text-sm text-[var(--ovs-accent)]">
                            /{item.slug}
                          </span>
                          {item.title ? (
                            <span className="text-[11px] text-[var(--ovs-ink2)]">
                              · {item.title}
                            </span>
                          ) : null}
                          <span className="text-[10.5px] font-mono text-[var(--ovs-ink2)] opacity-80">
                            {item.expiresAt ? `Exp ${new Date(item.expiresAt).toLocaleDateString()}` : "Permanent"}
                          </span>
                        </div>
                        <p className="text-xs text-[var(--ovs-ink2)] truncate">{item.originalUrl}</p>
                      </div>

                      <div className="flex items-center justify-between md:justify-end gap-4 shrink-0">
                        <span className="text-xs font-mono tabular-nums text-[var(--ovs-ink)]">
                          <strong>{item.totalClicks || 0}</strong>{" "}
                          <span className="text-[var(--ovs-ink2)]">clicks</span>
                        </span>
                        <div className="flex items-center gap-1.5 sm:gap-1">
                          <button
                            type="button"
                            onClick={() => handleCopy(item.slug)}
                            aria-label="Copy link"
                            className="w-10 h-10 sm:w-8 sm:h-8 rounded-full border border-[var(--ovs-line)] inline-flex items-center justify-center hover:bg-[var(--ovs-ink)]/5 cursor-pointer"
                          >
                            {copiedSlug === item.slug ? (
                              <Check className="w-3.5 h-3.5 text-[var(--ovs-accent)]" aria-hidden="true" />
                            ) : (
                              <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={() => setQrItem({ url: shortUrl, slug: item.slug })}
                            aria-label="Show QR"
                            className="w-10 h-10 sm:w-8 sm:h-8 rounded-full border border-[var(--ovs-line)] inline-flex items-center justify-center hover:bg-[var(--ovs-ink)]/5 cursor-pointer"
                          >
                            <QrCode className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>
                          <a
                            href={shortUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            aria-label="Open link"
                            className="w-10 h-10 sm:w-8 sm:h-8 rounded-full border border-[var(--ovs-line)] inline-flex items-center justify-center hover:bg-[var(--ovs-ink)]/5"
                          >
                            <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                          </a>
                          <button
                            type="button"
                            onClick={() => handleDelete(item.slug)}
                            aria-label="Delete link"
                            className="w-10 h-10 sm:w-8 sm:h-8 rounded-full border border-[var(--ovs-line)] inline-flex items-center justify-center text-red-500 hover:bg-red-500/10 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </motion.div>
        )}
      </div>

      <QrModal
        open={Boolean(qrItem)}
        onClose={() => setQrItem(null)}
        url={qrItem?.url || ""}
        slug={qrItem?.slug || ""}
      />
    </AppShell>
  );
}
