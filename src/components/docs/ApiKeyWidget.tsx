"use client";

import * as React from "react";
import Link from "next/link";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  Check,
  Copy,
  Eye,
  EyeOff,
  Lock,
  RefreshCw,
  ShieldCheck,
  Unlock,
} from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/components/providers/AuthProvider";
import { BrandLoader } from "@/components/ui/BrandLoader";
import { fetchWithTimeout } from "@/lib/utils/fetchWithTimeout";

export interface ApiKeyAccessState {
  plan: string;
  apiEligible: boolean;
  apiEnabled: boolean;
  apiKey: string | null;
  apiRequestsUsed: number;
  apiQuotaTotal: number;
  remainingRequests: number;
}

export interface ApiKeyController {
  user: ReturnType<typeof useAuth>["user"];
  authLoading: boolean;
  configured: boolean;
  signingIn: boolean;
  loading: boolean;
  rotating: boolean;
  access: ApiKeyAccessState | null;
  error: string | null;
  handleSignIn: () => Promise<void>;
  handleRotate: () => Promise<void>;
  refresh: () => Promise<void>;
}

export function useApiKeyController(): ApiKeyController {
  const { user, loading: authLoading, configured, getIdToken, signInWithGoogle } =
    useAuth();
  const [signingIn, setSigningIn] = React.useState(false);
  const [loading, setLoading] = React.useState(false);
  const [rotating, setRotating] = React.useState(false);
  const [access, setAccess] = React.useState<ApiKeyAccessState | null>(null);
  const [error, setError] = React.useState<string | null>(null);

  const refresh = React.useCallback(async () => {
    if (!user) {
      setAccess(null);
      setError(null);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const token = await getIdToken();
      if (!token) return;
      const res = await fetchWithTimeout("/api/user/api-access", {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        setError(data?.message || "Could not load your API key right now.");
        return;
      }
      setAccess({
        plan: String(data.plan || "free"),
        apiEligible: Boolean(data.apiEligible),
        apiEnabled: Boolean(data.apiEnabled),
        apiKey: data.apiKey || null,
        apiRequestsUsed: Number(data.apiRequestsUsed || 0),
        apiQuotaTotal: Number(data.apiQuotaTotal || 0),
        remainingRequests: Number(data.remainingRequests || 0),
      });
    } catch {
      setError("Network error while loading API key.");
    } finally {
      setLoading(false);
    }
  }, [user, getIdToken]);

  React.useEffect(() => {
    if (!authLoading) {
      queueMicrotask(() => {
        void refresh();
      });
    }
  }, [authLoading, refresh]);

  const handleSignIn = React.useCallback(async () => {
    setSigningIn(true);
    setError(null);
    try {
      await signInWithGoogle();
      toast.success("Signed in — API Key unlocked");
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Sign-in cancelled or failed.";
      setError(msg);
      toast.error(msg);
    } finally {
      setSigningIn(false);
    }
  }, [signInWithGoogle]);

  const handleRotate = React.useCallback(async () => {
    if (!user) return;
    setRotating(true);
    setError(null);
    try {
      const token = await getIdToken();
      if (!token) return;
      const res = await fetchWithTimeout("/api/user/api-access", {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        const msg = data?.message || "Could not generate API key.";
        setError(msg);
        toast.error(msg);
        return;
      }
      setAccess((prev) => ({
        plan: String(data.plan || prev?.plan || "free"),
        apiEligible: true,
        apiEnabled: true,
        apiKey: data.apiKey || null,
        apiRequestsUsed: Number(data.apiRequestsUsed ?? prev?.apiRequestsUsed ?? 0),
        apiQuotaTotal: Number(data.apiQuotaTotal ?? prev?.apiQuotaTotal ?? 0),
        remainingRequests: Number(data.remainingRequests ?? prev?.remainingRequests ?? 0),
      }));
      toast.success("New API key generated");
    } catch {
      setError("Network error while generating API key.");
      toast.error("Network error while generating API key.");
    } finally {
      setRotating(false);
    }
  }, [user, getIdToken]);

  return {
    user,
    authLoading,
    configured,
    signingIn,
    loading,
    rotating,
    access,
    error,
    handleSignIn,
    handleRotate,
    refresh,
  };
}

function maskKey(key: string): string {
  if (key.length <= 14) return "•".repeat(key.length);
  return `${key.slice(0, 12)}${"•".repeat(16)}${key.slice(-4)}`;
}

export function ApiKeyWidget({
  controller,
  injectKey,
  onInjectKeyChange,
  compact = false,
}: {
  controller: ApiKeyController;
  injectKey: boolean;
  onInjectKeyChange: (next: boolean) => void;
  compact?: boolean;
}) {
  const prefersReducedMotion = useReducedMotion();
  const [revealed, setRevealed] = React.useState(false);
  const [copied, setCopied] = React.useState(false);

  const {
    user,
    authLoading,
    configured,
    signingIn,
    loading,
    rotating,
    access,
    error,
    handleSignIn,
    handleRotate,
  } = controller;

  const isLocked = !authLoading && !user;
  const keyValue = access?.apiKey || null;
  const used = access?.apiRequestsUsed ?? 0;
  const total = access?.apiQuotaTotal ?? 0;
  const pct = total > 0 ? Math.min(100, Math.round((used / total) * 100)) : 0;

  const handleCopy = async () => {
    if (!keyValue) return;
    try {
      await navigator.clipboard.writeText(keyValue);
      setCopied(true);
      toast.success("API key copied");
      setTimeout(() => setCopied(false), 1600);
    } catch {
      toast.error("Copy failed");
    }
  };

  return (
    <div
      data-api-key-widget={isLocked ? "locked" : authLoading ? "loading" : "unlocked"}
      className={`relative rounded-[14px] border overflow-hidden transition-colors ${
        isLocked
          ? "border-[#0d0d0d]/[0.12] dark:border-white/[0.14] bg-[#fafafa] dark:bg-[#151515]"
          : "border-emerald-700/20 dark:border-emerald-400/25 bg-white dark:bg-[#141414]"
      } ${compact ? "p-4" : "p-5"}`}
    >
      <AnimatePresence mode="wait" initial={false}>
        {authLoading ? (
          <motion.div
            key="loading"
            initial={prefersReducedMotion ? false : { opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="flex items-center gap-3 py-4 text-[14px] text-[#5d5d5d] dark:text-[#a3a3a3]"
          >
            <BrandLoader size="sm" decorative />
            <span>Checking sign-in status…</span>
          </motion.div>
        ) : isLocked ? (
          <motion.div
            key="locked"
            initial={prefersReducedMotion ? false : { opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.22 }}
            className="space-y-4"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-3">
                <span className="w-10 h-10 rounded-[10px] bg-[#181818] dark:bg-white text-white dark:text-[#0d0d0d] inline-flex items-center justify-center shrink-0">
                  <Lock className="w-4 h-4" />
                </span>
                <div className="space-y-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h3 className="text-[15.5px] font-semibold text-[#0d0d0d] dark:text-white">
                      API Key Locked
                    </h3>
                    <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-amber-500/12 text-amber-800 dark:text-amber-300 border border-amber-500/20">
                      Sign in required
                    </span>
                  </div>
                  <p className="text-[13.5px] leading-[1.55] text-[#4b5563] dark:text-[#b4bcc8]">
                    Sign in to unlock and generate your personal Bearer key right here inside the docs.
                  </p>
                </div>
              </div>
            </div>

            {/* Frosted locked preview bar */}
            <div className="relative rounded-[10px] border border-[#0d0d0d]/[0.08] dark:border-white/[0.1] bg-white/80 dark:bg-[#0e0e0e] px-3.5 py-2.5 flex items-center justify-between gap-2 overflow-hidden">
              <code
                style={{ fontFamily: "var(--font-docs-mono), ui-monospace, monospace" }}
                className="text-[12.5px] text-[#6b7280] dark:text-[#7c8594] blur-[2.5px] select-none truncate"
              >
                xurl_live_8f4a29c1d0b7e6f2a31c9d0e
              </code>
              <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#374151] dark:text-[#d1d5db] shrink-0">
                <Lock className="w-3 h-3" />
                Locked
              </span>
            </div>

            {error ? (
              <p className="text-[12.5px] text-red-600 dark:text-red-400">{error}</p>
            ) : null}

            <div className="flex flex-wrap items-center gap-2.5">
              {configured ? (
                <button
                  type="button"
                  onClick={handleSignIn}
                  disabled={signingIn}
                  className="h-10 px-4 rounded-full bg-[#181818] dark:bg-white text-white dark:text-[#0d0d0d] text-[13.5px] font-medium inline-flex items-center gap-2 hover:opacity-90 transition-opacity cursor-pointer disabled:opacity-55"
                >
                  {signingIn ? (
                    <>
                      <BrandLoader size="xs" decorative />
                      <span>Signing in…</span>
                    </>
                  ) : (
                    <>
                      <Unlock className="w-4 h-4" />
                      <span>Sign in to unlock API Key</span>
                    </>
                  )}
                </button>
              ) : (
                <Link
                  href="/login?next=/api-docs"
                  className="h-10 px-4 rounded-full bg-[#181818] dark:bg-white text-white dark:text-[#0d0d0d] text-[13.5px] font-medium inline-flex items-center gap-2 hover:opacity-90 transition-opacity"
                >
                  <Unlock className="w-4 h-4" />
                  <span>Go to Sign In</span>
                </Link>
              )}
              <Link
                href="/login?next=/api-docs"
                className="text-[12.5px] font-medium text-[#5d5d5d] dark:text-[#a3a3a3] hover:text-[#0d0d0d] dark:hover:text-white underline underline-offset-4"
              >
                Open login page
              </Link>
            </div>
          </motion.div>
        ) : (
          <motion.div
            key="unlocked"
            initial={prefersReducedMotion ? false : { opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.22 }}
            className="space-y-4"
          >
            <div className="flex items-start justify-between gap-3 flex-wrap min-w-0">
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="w-9 h-9 rounded-[10px] bg-emerald-600/12 text-emerald-700 dark:text-emerald-400 inline-flex items-center justify-center shrink-0">
                  <ShieldCheck className="w-4 h-4" />
                </span>
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h3 className="text-[15px] font-semibold text-[#0d0d0d] dark:text-white">
                      Your API Key
                    </h3>
                    <span className="text-[11px] font-medium uppercase tracking-wide px-2 py-0.5 rounded-full bg-emerald-600/10 text-emerald-800 dark:text-emerald-300 border border-emerald-600/20">
                      Unlocked · {access?.plan || "free"}
                    </span>
                  </div>
                  <p className="text-[12.5px] text-[#5d5d5d] dark:text-[#a3a3a3] truncate max-w-full">
                    {user?.email}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={handleRotate}
                disabled={rotating || loading || access?.apiEligible === false}
                className="h-9 px-3.5 rounded-full bg-[#181818] dark:bg-white text-white dark:text-[#0d0d0d] text-[12.5px] font-medium inline-flex items-center gap-1.5 hover:opacity-90 transition-opacity cursor-pointer disabled:opacity-50"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${rotating ? "animate-spin" : ""}`} />
                <span>{keyValue ? "Rotate Key" : "Create Key"}</span>
              </button>
            </div>

            {error ? (
              <p className="text-[12.5px] text-red-600 dark:text-red-400">{error}</p>
            ) : null}

            {loading ? (
              <div className="flex items-center gap-2 text-[13px] text-[#5d5d5d] dark:text-[#a3a3a3] py-2">
                <BrandLoader size="xs" decorative />
                <span>Loading your key…</span>
              </div>
            ) : keyValue ? (
              <>
                <div className="rounded-[10px] border border-[#0d0d0d]/[0.1] dark:border-white/[0.12] bg-[#fafafa] dark:bg-[#0e0e0e] px-3 py-2 flex items-center gap-2">
                  <code
                    style={{ fontFamily: "var(--font-docs-mono), ui-monospace, monospace" }}
                    className="flex-1 min-w-0 text-[12.5px] text-[#0d0d0d] dark:text-[#f3f4f6] truncate"
                  >
                    {revealed ? keyValue : maskKey(keyValue)}
                  </code>
                  <button
                    type="button"
                    onClick={() => setRevealed((v) => !v)}
                    aria-label={revealed ? "Hide API key" : "Reveal API key"}
                    className="w-9 h-9 rounded-[7px] hover:bg-[#0d0d0d]/[0.06] dark:hover:bg-white/10 inline-flex items-center justify-center text-[#5d5d5d] dark:text-[#a3a3a3] cursor-pointer shrink-0"
                  >
                    {revealed ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                  <button
                    type="button"
                    onClick={handleCopy}
                    aria-label="Copy API key"
                    className="w-9 h-9 rounded-[7px] hover:bg-[#0d0d0d]/[0.06] dark:hover:bg-white/10 inline-flex items-center justify-center text-[#0d0d0d] dark:text-white cursor-pointer shrink-0"
                  >
                    {copied ? (
                      <Check className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                    ) : (
                      <Copy className="w-4 h-4" />
                    )}
                  </button>
                </div>

                {/* Quota bar */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-[12px] text-[#4b5563] dark:text-[#b4bcc8]">
                    <span>API quota used</span>
                    <span
                      style={{ fontFamily: "var(--font-docs-mono), ui-monospace, monospace" }}
                      className="tabular-nums text-[#0d0d0d] dark:text-white"
                    >
                      {used.toLocaleString()} / {total.toLocaleString()}
                    </span>
                  </div>
                  <div className="h-1.5 rounded-full bg-[#0d0d0d]/[0.08] dark:bg-white/10 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-emerald-600 dark:bg-emerald-400 transition-all duration-300"
                      style={{ width: `${Math.max(used > 0 ? 3 : 0, pct)}%` }}
                    />
                  </div>
                </div>

                {/* Optional live key injection toggle (OFF by default for safety) */}
                <label className="flex items-center justify-between gap-3 pt-1 cursor-pointer select-none">
                  <span className="text-[12.5px] text-[#4b5563] dark:text-[#b4bcc8]">
                    Insert my live key into code examples
                  </span>
                  <input
                    id="inject-live-api-key"
                    type="checkbox"
                    checked={injectKey}
                    onChange={(e) => onInjectKeyChange(e.target.checked)}
                    className="w-4 h-4 accent-emerald-600 cursor-pointer shrink-0"
                  />
                </label>
              </>
            ) : (
              <p className="text-[13px] text-[#4b5563] dark:text-[#b4bcc8]">
                {access?.apiEligible === false
                  ? "Upgrade your plan to enable REST API v1 key generation."
                  : "No active key yet — click Create Key above to generate one."}
              </p>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
