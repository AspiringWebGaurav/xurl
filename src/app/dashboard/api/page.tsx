"use client";

import * as React from "react";
import Link from "next/link";
import { motion, useReducedMotion } from "framer-motion";
import { ArrowLeft, Copy, KeyRound, RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { AppShell } from "@/components/shell/AppShell";
import { BrandMark } from "@/components/ui/BrandMark";
import { BrandLoaderCard } from "@/components/ui/BrandLoader";
import { useAuth } from "@/components/providers/AuthProvider";
import { fetchWithTimeout } from "@/lib/utils/fetchWithTimeout";

type SnippetLang = "curl" | "js" | "python";

const SNIPPET_TABS: { id: SnippetLang; label: string }[] = [
  { id: "curl", label: "cURL" },
  { id: "js", label: "JavaScript" },
  { id: "python", label: "Python" },
];

export default function ApiKeysPage() {
  const { user, loading: authLoading, getIdToken } = useAuth();
  const prefersReducedMotion = useReducedMotion();
  const [data, setData] = React.useState<{
    apiEnabled?: boolean;
    apiKey?: string | null;
    apiQuotaTotal?: number;
    apiRequestsUsed?: number;
  } | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [rotating, setRotating] = React.useState(false);
  const [snippetLang, setSnippetLang] = React.useState<SnippetLang>("curl");

  const load = React.useCallback(async () => {
    if (!user) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const token = await getIdToken();
      if (!token) return;
      const res = await fetchWithTimeout("/api/user/api-access", {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) setData(await res.json());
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

  const handleRotate = async () => {
    const token = await getIdToken();
    if (!token) return;
    setRotating(true);
    try {
      const res = await fetchWithTimeout("/api/user/api-access", {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
      });
      const json = await res.json();
      if (!res.ok) {
        toast.error(json?.message || "Failed to generate API key");
        return;
      }
      setData(json);
      toast.success("New API key generated");
    } finally {
      setRotating(false);
    }
  };

  const apiKeyDisplay = data?.apiKey || "YOUR_API_KEY";
  const snippets: Record<SnippetLang, string> = {
    curl: `curl -X POST https://xurl.eu.cc/api/v1/links \\
  -H "Authorization: Bearer ${apiKeyDisplay}" \\
  -H "Content-Type: application/json" \\
  -d '{"originalUrl": "https://example.com"}'`,
    js: `const res = await fetch("https://xurl.eu.cc/api/v1/links", {
  method: "POST",
  headers: {
    "Authorization": "Bearer ${apiKeyDisplay}",
    "Content-Type": "application/json",
  },
  body: JSON.stringify({ originalUrl: "https://example.com" }),
});`,
    python: `import requests

res = requests.post(
    "https://xurl.eu.cc/api/v1/links",
    headers={"Authorization": "Bearer ${apiKeyDisplay}"},
    json={"originalUrl": "https://example.com"},
)`,
  };

  const used = data?.apiRequestsUsed ?? 0;
  const total = data?.apiQuotaTotal ?? 0;
  const remaining = Math.max(0, total - used);
  const pct = total > 0 ? Math.min(100, Math.round((used / total) * 100)) : 0;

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
            <KeyRound className="w-8 h-8 mx-auto text-[var(--ovs-accent)]" aria-hidden="true" />
            <h1 className="text-[32px] sm:text-[46px] font-semibold tracking-[-0.036em] leading-[1.08]">
              Sign in to manage API keys
            </h1>
            <Link
              href="/login?next=/dashboard/api"
              className="inline-flex h-11 px-7 items-center rounded-full bg-[var(--ovs-ink)] text-[var(--ovs-paper)] text-sm font-semibold"
            >
              Sign in with Google
            </Link>
          </motion.section>
        ) : loading ? (
          <div className="relative z-10">
            <BrandLoaderCard label="Loading API access…" />
          </div>
        ) : (
          <motion.div
            initial={prefersReducedMotion ? false : { opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.42, ease: [0.22, 1, 0.36, 1] }}
            className="relative z-10 w-full grid grid-cols-1 lg:grid-cols-12 lg:items-center gap-4 sm:gap-8 lg:gap-12 py-1 sm:py-4"
          >
            {/* LEFT — Open Key & Quota Column */}
            <section className="lg:col-span-6 space-y-3 sm:space-y-5 text-left">
              <div className="inline-flex items-center gap-2 text-[11.5px] sm:text-[13px] font-medium">
                <span className="inline-block w-1.5 h-1.5 sm:w-2 sm:h-2 rounded-full bg-[var(--ovs-accent)]" aria-hidden="true" />
                <span className="text-[var(--ovs-ink2)]">REST API v1 · Developer access</span>
              </div>

              <div className="space-y-1 sm:space-y-2">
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
                  API keys
                </h1>
                <p className="text-[12.5px] sm:text-[15px] text-[var(--ovs-ink2)] max-w-[44ch]">
                  Authenticate programmatic link creation and analytics over HTTPS.
                </p>
              </div>

              {/* Hairline API key readout (no outer box) */}
              <div className="flex items-center gap-2 py-2.5 border-y border-[var(--ovs-line)] min-w-0">
                <KeyRound className="w-4 h-4 text-[var(--ovs-accent)] shrink-0" aria-hidden="true" />
                <code className="flex-1 min-w-0 font-mono text-[11.5px] sm:text-[13px] truncate text-[var(--ovs-ink)]">
                  {data?.apiKey || "No key generated yet"}
                </code>
                {data?.apiKey ? (
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard.writeText(data.apiKey || "");
                      toast.success("API key copied");
                    }}
                    aria-label="Copy API key"
                    className="w-8 h-8 rounded-full border border-[var(--ovs-line)] inline-flex items-center justify-center shrink-0 cursor-pointer hover:bg-[var(--ovs-ink)]/5"
                  >
                    <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                ) : null}
              </div>

              {/* Quota stats + progress bar */}
              <div className="space-y-2">
                <div className="grid grid-cols-3 gap-3 text-left">
                  <div>
                    <p className="text-[10.5px] sm:text-[11.5px] text-[var(--ovs-ink2)]">Used</p>
                    <p className="text-[18px] sm:text-[22px] font-semibold tabular-nums text-[var(--ovs-ink)]">
                      {used.toLocaleString()}
                    </p>
                  </div>
                  <div>
                    <p className="text-[10.5px] sm:text-[11.5px] text-[var(--ovs-ink2)]">Remaining</p>
                    <p className="text-[18px] sm:text-[22px] font-semibold tabular-nums text-[var(--ovs-accent)]">
                      {remaining.toLocaleString()}
                    </p>
                  </div>
                  <div>
                    <p className="text-[10.5px] sm:text-[11.5px] text-[var(--ovs-ink2)]">Total</p>
                    <p className="text-[18px] sm:text-[22px] font-semibold tabular-nums text-[var(--ovs-ink)]">
                      {total.toLocaleString()}
                    </p>
                  </div>
                </div>
                <div className="h-1.5 rounded-full bg-[var(--ovs-ink)]/10 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-[var(--ovs-accent)] transition-all duration-300"
                    style={{ width: `${total > 0 ? Math.max(2, pct) : 0}%` }}
                  />
                </div>
              </div>

              {/* Actions */}
              <div className="flex flex-wrap items-center gap-2.5 sm:gap-3 pt-0.5">
                <button
                  type="button"
                  onClick={() => void handleRotate()}
                  disabled={rotating}
                  className="h-10 sm:h-11 px-5 sm:px-6 rounded-full bg-[var(--ovs-ink)] text-[var(--ovs-paper)] text-[12.5px] sm:text-[13.5px] font-semibold inline-flex items-center gap-2 cursor-pointer disabled:opacity-50"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${rotating ? "animate-spin" : ""}`} aria-hidden="true" />
                  <span>{data?.apiKey ? "Rotate Key" : "Generate Key"}</span>
                </button>
                <Link
                  href="/dashboard"
                  className="h-10 sm:h-11 px-4 sm:px-5 rounded-full border border-[var(--ovs-line)] text-[var(--ovs-ink)] text-[12.5px] sm:text-[13.5px] font-medium inline-flex items-center gap-1.5 hover:bg-[var(--ovs-ink)]/5"
                >
                  <ArrowLeft className="w-3.5 h-3.5 opacity-75" aria-hidden="true" />
                  <span>Dashboard</span>
                </Link>
              </div>
            </section>

            {/* RIGHT — Open Quick-Start Code Column (hairline divider, no outer card box) */}
            <section className="lg:col-span-6 pt-3 lg:pt-0 border-t lg:border-t-0 lg:border-l border-[var(--ovs-line)] lg:pl-10 space-y-2.5 sm:space-y-3.5 min-w-0">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-[14px] sm:text-[16px] font-semibold text-[var(--ovs-ink)]">
                  Quick start
                </h2>
                <div className="flex items-center gap-1 rounded-full border border-[var(--ovs-line)] p-0.5">
                  {SNIPPET_TABS.map((tab) => {
                    const active = snippetLang === tab.id;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setSnippetLang(tab.id)}
                        className={`h-7 px-2.5 sm:px-3 rounded-full text-[11px] sm:text-xs font-medium transition-colors cursor-pointer ${
                          active
                            ? "bg-[var(--ovs-ink)] text-[var(--ovs-paper)]"
                            : "text-[var(--ovs-ink2)] hover:text-[var(--ovs-ink)]"
                        }`}
                      >
                        {tab.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="relative border-y border-[var(--ovs-line)] py-3 sm:py-4">
                <pre className="pr-10 text-[10.5px] sm:text-[12.5px] overflow-x-auto font-mono leading-relaxed text-[var(--ovs-ink)]">
                  {snippets[snippetLang]}
                </pre>
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard.writeText(snippets[snippetLang]);
                    toast.success(`${snippetLang.toUpperCase()} snippet copied`);
                  }}
                  aria-label="Copy code snippet"
                  className="absolute top-2.5 right-0 w-8 h-8 rounded-full border border-[var(--ovs-line)] inline-flex items-center justify-center hover:bg-[var(--ovs-ink)]/5 cursor-pointer"
                >
                  <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </div>

              <Link
                href="/api-docs"
                className="inline-block text-[12px] sm:text-[13px] font-medium text-[var(--ovs-accent)] hover:underline"
              >
                Read full API documentation →
              </Link>
            </section>
          </motion.div>
        )}
      </div>
    </AppShell>
  );
}
