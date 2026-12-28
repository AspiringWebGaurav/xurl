"use client";

import * as React from "react";
import Link from "next/link";
import {
  AnimatePresence,
  motion,
  useMotionTemplate,
  useMotionValue,
  useReducedMotion,
} from "framer-motion";
import {
  AlertCircle,
  ArrowLeft,
  Check,
  Copy,
  Eye,
  EyeOff,
  KeyRound,
  RefreshCw,
  ShieldCheck,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { AppShell } from "@/components/shell/AppShell";
import { BrandMark } from "@/components/ui/BrandMark";
import { BrandLoaderCard } from "@/components/ui/BrandLoader";
import { useAuth } from "@/components/providers/AuthProvider";
import { fetchWithTimeout } from "@/lib/utils/fetchWithTimeout";

type SnippetLang = "curl" | "js" | "python";

interface ApiAccessPayload {
  plan?: string;
  apiEligible?: boolean;
  apiEnabled?: boolean;
  apiKey?: string | null;
  apiQuotaTotal?: number;
  apiRequestsUsed?: number;
  remainingRequests?: number;
  apiKeyLastRotatedAt?: number | null;
}

const SNIPPET_TABS: { id: SnippetLang; label: string }[] = [
  { id: "curl", label: "cURL" },
  { id: "js", label: "JavaScript" },
  { id: "python", label: "Python" },
];

function maskApiKey(key: string): string {
  if (key.length <= 16) return `${key.slice(0, 4)}${"•".repeat(Math.max(8, key.length - 4))}`;
  return `${key.slice(0, 12)}${"•".repeat(18)}${key.slice(-4)}`;
}

function formatLastRotated(ts: number | null | undefined): string {
  if (!ts) return "Not rotated yet";
  const date = new Date(ts);
  if (Number.isNaN(date.getTime())) return "Not rotated yet";
  return date.toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

export default function ApiKeysPage() {
  const { user, loading: authLoading, getIdToken } = useAuth();
  const prefersReducedMotion = useReducedMotion();
  const [data, setData] = React.useState<ApiAccessPayload | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [rotating, setRotating] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [snippetLang, setSnippetLang] = React.useState<SnippetLang>("curl");
  const [revealed, setRevealed] = React.useState(false);
  const [copiedKey, setCopiedKey] = React.useState(false);
  const [copiedSnippet, setCopiedSnippet] = React.useState(false);
  const [injectKey, setInjectKey] = React.useState(false);
  const [modalKey, setModalKey] = React.useState<{ key: string; rotated: boolean } | null>(null);
  const [copiedModalKey, setCopiedModalKey] = React.useState(false);

  // Subtle pointer-tracking spotlight for the API key surface
  const mouseX = useMotionValue(-300);
  const mouseY = useMotionValue(-300);
  const spotlightBg = useMotionTemplate`radial-gradient(260px circle at ${mouseX}px ${mouseY}px, color-mix(in srgb, var(--ovs-accent) 12%, transparent), transparent 72%)`;

  const load = React.useCallback(async () => {
    if (!user) {
      setLoading(false);
      setError(null);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const token = await getIdToken();
      if (!token) {
        setError("Session token unavailable. Please sign in again.");
        return;
      }
      const res = await fetchWithTimeout("/api/user/api-access", {
        headers: { Authorization: `Bearer ${token}` },
      });
      const json = (await res.json().catch(() => null)) as
        | (ApiAccessPayload & { message?: string })
        | null;
      if (!res.ok) {
        setError(json?.message || `Failed to load API access (HTTP ${res.status}).`);
        return;
      }
      setData(json || {});
    } catch {
      setError("Network error while loading API access. Check your connection and try again.");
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

  React.useEffect(() => {
    if (!modalKey) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setModalKey(null);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [modalKey]);

  const handleRotate = async () => {
    const hadExistingKey = Boolean(data?.apiKey);
    setRotating(true);
    setError(null);
    try {
      const token = await getIdToken();
      if (!token) {
        const msg = "Session expired. Please sign in again.";
        setError(msg);
        toast.error(msg);
        return;
      }
      const res = await fetchWithTimeout("/api/user/api-access", {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
      });
      const json = (await res.json().catch(() => null)) as
        | (ApiAccessPayload & { message?: string })
        | null;
      if (!res.ok) {
        const msg = json?.message || `Failed to generate API key (HTTP ${res.status}).`;
        setError(msg);
        toast.error(msg);
        return;
      }
      if (!json?.apiKey) {
        const msg = "Server responded without a generated API key. Please try again.";
        setError(msg);
        toast.error(msg);
        return;
      }
      setData((prev) => ({
        ...prev,
        ...json,
        apiEligible: true,
        apiEnabled: true,
      }));
      setRevealed(false);
      setCopiedModalKey(false);
      setModalKey({ key: json.apiKey, rotated: hadExistingKey });
      toast.success(hadExistingKey ? "API key rotated" : "API key generated");
    } catch {
      const msg = "Network error while generating API key. Please try again.";
      setError(msg);
      toast.error(msg);
    } finally {
      setRotating(false);
    }
  };

  const copyText = async (value: string, label: string, onDone: (v: boolean) => void) => {
    try {
      await navigator.clipboard.writeText(value);
      onDone(true);
      toast.success(`${label} copied`);
      window.setTimeout(() => onDone(false), 1600);
    } catch {
      toast.error("Copy failed — select and copy manually.");
    }
  };

  const apiKey = data?.apiKey || null;
  const snippetKey = injectKey && apiKey ? apiKey : "YOUR_API_KEY";
  const snippets: Record<SnippetLang, string> = {
    curl: `curl -X POST https://xurl.eu.cc/api/v1/links \\
  -H "Authorization: Bearer ${snippetKey}" \\
  -H "Content-Type: application/json" \\
  -d '{"originalUrl": "https://example.com"}'`,
    js: `const res = await fetch("https://xurl.eu.cc/api/v1/links", {
  method: "POST",
  headers: {
    "Authorization": "Bearer ${snippetKey}",
    "Content-Type": "application/json",
  },
  body: JSON.stringify({ originalUrl: "https://example.com" }),
});`,
    python: `import requests

res = requests.post(
    "https://xurl.eu.cc/api/v1/links",
    headers={"Authorization": "Bearer ${snippetKey}"},
    json={"originalUrl": "https://example.com"},
)`,
  };

  const used = data?.apiRequestsUsed ?? 0;
  const total = data?.apiQuotaTotal ?? 0;
  const remaining = data?.remainingRequests ?? Math.max(0, total - used);
  const pct = total > 0 ? Math.min(100, Math.round((used / total) * 100)) : 0;
  const planLabel = (data?.plan || "free").toUpperCase();
  const isDisabledForPlan = data?.apiEligible === false;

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
            transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
            className="relative z-10 w-full grid grid-cols-1 lg:grid-cols-12 lg:items-start gap-6 sm:gap-8 lg:gap-12 py-2 sm:py-6"
          >
            {/* LEFT — Vercel-style Token Row & Quota */}
            <section className="lg:col-span-6 space-y-4 sm:space-y-5 text-left min-w-0">
              <div className="flex flex-wrap items-center gap-2 text-[12px] sm:text-[13px] font-medium">
                <span
                  className={`inline-block w-2 h-2 rounded-full ${
                    apiKey ? "bg-emerald-500" : "bg-[var(--ovs-accent)]"
                  }`}
                  aria-hidden="true"
                />
                <span className="text-[var(--ovs-ink2)]">REST API v1</span>
                <span className="px-2 py-0.5 rounded-full border border-[var(--ovs-line)] text-[10.5px] font-semibold tracking-wide text-[var(--ovs-ink)]">
                  {planLabel}
                </span>
              </div>

              <div className="space-y-1.5">
                <h1
                  className="text-[clamp(28px,7.5vw,38px)] sm:text-[44px] lg:text-[50px] font-semibold tracking-[-0.038em] leading-[1.08] pb-[0.1em] -mb-[0.1em]"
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
                <p className="text-[13px] sm:text-[15px] text-[var(--ovs-ink2)] max-w-[46ch]">
                  Authenticate programmatic link creation and analytics over HTTPS with a scoped Bearer token.
                </p>
              </div>

              {/* Inline error banner */}
              <AnimatePresence initial={false}>
                {error ? (
                  <motion.div
                    key="api-error"
                    initial={prefersReducedMotion ? false : { opacity: 0, y: -4 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -4 }}
                    role="alert"
                    className="flex flex-col sm:flex-row sm:items-center gap-2.5 rounded-2xl border border-rose-500/30 bg-rose-500/8 px-3.5 py-3 text-[12.5px] sm:text-[13px] text-rose-700 dark:text-rose-300"
                  >
                    <div className="flex items-start gap-2 flex-1 min-w-0">
                      <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                      <span className="break-words">{error}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => void load()}
                      className="h-8 px-3 rounded-full border border-rose-500/30 text-[12px] font-semibold hover:bg-rose-500/10 transition-colors cursor-pointer shrink-0 self-start sm:self-center"
                    >
                      Retry
                    </button>
                  </motion.div>
                ) : null}
              </AnimatePresence>

              {/* Vercel-style Token Surface with subtle Aceternity spotlight */}
              <div
                onMouseMove={(e) => {
                  const rect = e.currentTarget.getBoundingClientRect();
                  mouseX.set(e.clientX - rect.left);
                  mouseY.set(e.clientY - rect.top);
                }}
                onMouseLeave={() => {
                  mouseX.set(-300);
                  mouseY.set(-300);
                }}
                className="relative rounded-2xl border border-[var(--ovs-line)] bg-[var(--ovs-card)]/85 backdrop-blur-sm p-4 sm:p-5 overflow-hidden"
              >
                <motion.div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0"
                  style={{ background: prefersReducedMotion ? undefined : spotlightBg }}
                />

                <div className="relative z-10 space-y-3.5">
                  <div className="flex items-start justify-between gap-3 flex-wrap min-w-0">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="w-9 h-9 rounded-xl border border-[var(--ovs-line)] bg-[var(--ovs-paper)] inline-flex items-center justify-center shrink-0">
                        {apiKey ? (
                          <ShieldCheck className="w-4 h-4 text-[var(--ovs-accent)]" aria-hidden="true" />
                        ) : (
                          <KeyRound className="w-4 h-4 text-[var(--ovs-ink2)]" aria-hidden="true" />
                        )}
                      </span>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-[13.5px] sm:text-[14px] font-semibold text-[var(--ovs-ink)]">
                            {apiKey ? "Production token" : "No active token"}
                          </span>
                          <span
                            className={`text-[10.5px] font-medium px-2 py-0.5 rounded-full border ${
                              apiKey
                                ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                                : "border-[var(--ovs-line)] text-[var(--ovs-ink2)]"
                            }`}
                          >
                            {apiKey ? "Active" : "Inactive"}
                          </span>
                        </div>
                        <p className="text-[11.5px] text-[var(--ovs-ink2)] truncate">
                          {apiKey
                            ? `Last rotated ${formatLastRotated(data?.apiKeyLastRotatedAt)}`
                            : "Create a key to authenticate REST API requests"}
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* Masked key display row */}
                  <div className="flex items-center gap-1.5 rounded-xl border border-[var(--ovs-line)] bg-[var(--ovs-paper)] px-3 py-2 min-w-0">
                    <code className="flex-1 min-w-0 font-mono text-[11.5px] sm:text-[13px] truncate text-[var(--ovs-ink)] select-all">
                      {apiKey ? (revealed ? apiKey : maskApiKey(apiKey)) : "xurl_sk_live_••••••••••••••••••••••••"}
                    </code>
                    {apiKey ? (
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => setRevealed((v) => !v)}
                          aria-label={revealed ? "Hide API key" : "Reveal API key"}
                          className="w-9 h-9 sm:w-8 sm:h-8 rounded-lg hover:bg-[var(--ovs-ink)]/6 inline-flex items-center justify-center text-[var(--ovs-ink2)] hover:text-[var(--ovs-ink)] transition-colors cursor-pointer"
                        >
                          {revealed ? (
                            <EyeOff className="w-4 h-4 sm:w-3.5 sm:h-3.5" aria-hidden="true" />
                          ) : (
                            <Eye className="w-4 h-4 sm:w-3.5 sm:h-3.5" aria-hidden="true" />
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() => void copyText(apiKey, "API key", setCopiedKey)}
                          aria-label="Copy API key"
                          className="w-9 h-9 sm:w-8 sm:h-8 rounded-lg hover:bg-[var(--ovs-ink)]/6 inline-flex items-center justify-center text-[var(--ovs-ink)] transition-colors cursor-pointer"
                        >
                          {copiedKey ? (
                            <Check className="w-4 h-4 sm:w-3.5 sm:h-3.5 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                          ) : (
                            <Copy className="w-4 h-4 sm:w-3.5 sm:h-3.5" aria-hidden="true" />
                          )}
                        </button>
                      </div>
                    ) : null}
                  </div>

                  {/* Quota stats + progress bar */}
                  <div className="space-y-2 pt-1">
                    <div className="grid grid-cols-3 gap-3 text-left">
                      <div>
                        <p className="text-[11px] text-[var(--ovs-ink2)]">Used</p>
                        <p className="text-[18px] sm:text-[21px] font-semibold tabular-nums text-[var(--ovs-ink)]">
                          {used.toLocaleString()}
                        </p>
                      </div>
                      <div>
                        <p className="text-[11px] text-[var(--ovs-ink2)]">Remaining</p>
                        <p className="text-[18px] sm:text-[21px] font-semibold tabular-nums text-[var(--ovs-accent)]">
                          {remaining.toLocaleString()}
                        </p>
                      </div>
                      <div>
                        <p className="text-[11px] text-[var(--ovs-ink2)]">Total</p>
                        <p className="text-[18px] sm:text-[21px] font-semibold tabular-nums text-[var(--ovs-ink)]">
                          {total.toLocaleString()}
                        </p>
                      </div>
                    </div>
                    <div className="h-1.5 rounded-full bg-[var(--ovs-ink)]/10 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-[var(--ovs-accent)] transition-all duration-300"
                        style={{ width: `${total > 0 ? Math.max(used > 0 ? 3 : 0, pct) : 0}%` }}
                      />
                    </div>
                  </div>
                </div>
              </div>

              {/* Actions */}
              <div className="flex flex-wrap items-center gap-2.5 sm:gap-3 pt-0.5">
                <button
                  type="button"
                  onClick={() => void handleRotate()}
                  disabled={rotating || isDisabledForPlan}
                  className="h-11 px-5 sm:px-6 rounded-full bg-[var(--ovs-ink)] text-[var(--ovs-paper)] text-[13px] sm:text-[13.5px] font-semibold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 hover:opacity-90 transition-opacity"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${rotating ? "animate-spin" : ""}`} aria-hidden="true" />
                  <span>{rotating ? "Generating…" : apiKey ? "Rotate key" : "Generate key"}</span>
                </button>
                <Link
                  href="/dashboard"
                  className="h-11 px-4 sm:px-5 rounded-full border border-[var(--ovs-line)] text-[var(--ovs-ink)] text-[13px] sm:text-[13.5px] font-medium inline-flex items-center justify-center gap-1.5 hover:bg-[var(--ovs-ink)]/5 transition-colors"
                >
                  <ArrowLeft className="w-3.5 h-3.5 opacity-75" aria-hidden="true" />
                  <span>Dashboard</span>
                </Link>
              </div>
              {isDisabledForPlan ? (
                <p className="text-[12.5px] text-[var(--ovs-ink2)]">
                  API access is not enabled on your current plan.{" "}
                  <Link href="/pricing" className="text-[var(--ovs-accent)] font-medium hover:underline">
                    View plans
                  </Link>
                </p>
              ) : null}
            </section>

            {/* RIGHT — Quick Start Code Column */}
            <section className="lg:col-span-6 pt-4 lg:pt-2 border-t lg:border-t-0 lg:border-l border-[var(--ovs-line)] lg:pl-10 space-y-3 sm:space-y-4 min-w-0">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-[15px] sm:text-[16px] font-semibold text-[var(--ovs-ink)]">
                  Quick start
                </h2>
                <div className="flex items-center gap-1 rounded-full border border-[var(--ovs-line)] p-0.5 bg-[var(--ovs-card)]/60">
                  {SNIPPET_TABS.map((tab) => {
                    const active = snippetLang === tab.id;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setSnippetLang(tab.id)}
                        className={`relative h-8 sm:h-7 px-3 rounded-full text-[11.5px] sm:text-xs font-medium transition-colors cursor-pointer ${
                          active
                            ? "text-[var(--ovs-paper)]"
                            : "text-[var(--ovs-ink2)] hover:text-[var(--ovs-ink)]"
                        }`}
                      >
                        {active ? (
                          <motion.span
                            layoutId="api-snippet-tab-pill"
                            aria-hidden="true"
                            className="absolute inset-0 rounded-full bg-[var(--ovs-ink)]"
                            transition={
                              prefersReducedMotion
                                ? { duration: 0 }
                                : { type: "spring", stiffness: 360, damping: 28 }
                            }
                          />
                        ) : null}
                        <span className="relative z-10">{tab.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="relative rounded-2xl border border-[var(--ovs-line)] bg-[var(--ovs-card)]/70 p-3.5 sm:p-4 min-w-0">
                <pre className="pr-11 text-[11px] sm:text-[12.5px] overflow-x-auto font-mono leading-relaxed text-[var(--ovs-ink)]">
                  {snippets[snippetLang]}
                </pre>
                <button
                  type="button"
                  onClick={() =>
                    void copyText(
                      snippets[snippetLang],
                      `${snippetLang.toUpperCase()} snippet`,
                      setCopiedSnippet
                    )
                  }
                  aria-label="Copy code snippet"
                  className="absolute top-3 right-3 w-9 h-9 sm:w-8 sm:h-8 rounded-full border border-[var(--ovs-line)] bg-[var(--ovs-paper)] inline-flex items-center justify-center hover:bg-[var(--ovs-ink)]/5 transition-colors cursor-pointer"
                >
                  {copiedSnippet ? (
                    <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                  )}
                </button>
              </div>

              {apiKey ? (
                <label className="flex items-center justify-between gap-3 cursor-pointer select-none py-1">
                  <span className="text-[12.5px] text-[var(--ovs-ink2)]">
                    Insert live key into code examples
                  </span>
                  <input
                    type="checkbox"
                    checked={injectKey}
                    onChange={(e) => setInjectKey(e.target.checked)}
                    className="w-4 h-4 accent-[var(--ovs-accent)] cursor-pointer shrink-0"
                  />
                </label>
              ) : null}

              <Link
                href="/api-docs"
                className="inline-block text-[12.5px] sm:text-[13px] font-medium text-[var(--ovs-accent)] hover:underline"
              >
                Read full API documentation
              </Link>
            </section>
          </motion.div>
        )}
      </div>

      {/* Vercel-style Reveal & Copy Modal */}
      <AnimatePresence>
        {modalKey ? (
          <motion.div
            key="api-key-modal-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setModalKey(null)}
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs"
          >
            <motion.div
              role="dialog"
              aria-modal="true"
              aria-labelledby="api-key-modal-title"
              initial={prefersReducedMotion ? false : { opacity: 0, scale: 0.96, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={prefersReducedMotion ? undefined : { opacity: 0, scale: 0.96, y: 10 }}
              transition={{ type: "spring", stiffness: 340, damping: 28 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-lg max-h-[90dvh] overflow-y-auto rounded-2xl border border-[var(--ovs-line)] bg-[var(--ovs-card)] p-5 sm:p-6 shadow-2xl space-y-4"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="space-y-1">
                  <div className="inline-flex items-center gap-2 text-[11.5px] font-semibold text-emerald-700 dark:text-emerald-300">
                    <ShieldCheck className="w-4 h-4" aria-hidden="true" />
                    <span>{modalKey.rotated ? "Token rotated" : "Token created"}</span>
                  </div>
                  <h2
                    id="api-key-modal-title"
                    className="text-[19px] sm:text-[21px] font-semibold tracking-[-0.02em] text-[var(--ovs-ink)]"
                  >
                    Copy your API key
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => setModalKey(null)}
                  aria-label="Close modal"
                  className="w-9 h-9 rounded-full border border-[var(--ovs-line)] inline-flex items-center justify-center text-[var(--ovs-ink2)] hover:text-[var(--ovs-ink)] hover:bg-[var(--ovs-ink)]/5 cursor-pointer shrink-0"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>

              <p className="text-[13px] leading-relaxed text-[var(--ovs-ink2)]">
                {modalKey.rotated
                  ? "Your previous key has been invalidated. Update any apps or environment variables using the old token."
                  : "Store this token securely in your server environment variables. Avoid committing it to source control."}
              </p>

              <div className="rounded-xl border border-[var(--ovs-line)] bg-[var(--ovs-paper)] p-3 flex items-center gap-2 min-w-0">
                <code className="flex-1 min-w-0 font-mono text-[12px] sm:text-[13px] break-all text-[var(--ovs-ink)] select-all">
                  {modalKey.key}
                </code>
                <button
                  type="button"
                  onClick={() => void copyText(modalKey.key, "API key", setCopiedModalKey)}
                  aria-label="Copy generated API key"
                  className="h-9 px-3 rounded-lg bg-[var(--ovs-ink)] text-[var(--ovs-paper)] text-[12px] font-semibold inline-flex items-center gap-1.5 hover:opacity-90 transition-opacity cursor-pointer shrink-0"
                >
                  {copiedModalKey ? (
                    <>
                      <Check className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Copy</span>
                    </>
                  )}
                </button>
              </div>

              <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setModalKey(null)}
                  className="h-11 sm:h-10 px-5 rounded-full border border-[var(--ovs-line)] text-[var(--ovs-ink)] text-[13px] font-semibold hover:bg-[var(--ovs-ink)]/5 transition-colors cursor-pointer"
                >
                  Done
                </button>
              </div>
            </motion.div>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </AppShell>
  );
}
